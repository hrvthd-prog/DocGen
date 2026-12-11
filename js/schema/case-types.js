'use strict';

/**
 * Ügytípusok – adatként, nem kódban.
 *
 * Ugyanaz az elv, mint a mezősémánál: a típusokat, státuszokat és határidőket
 * a felületről lehet szerkeszteni, a kód csak értelmezi őket. Ha egy eljárás
 * megváltozik, típust szerkesztünk, nem kódot írunk.
 *
 * A típusok a KÓDBÓL jönnek (ez a lista): címke, státuszok, határnapok.
 * A docgen-config.json-ból csak a felületen szerkeszthető rész, a típushoz
 * rendelt sablonok (`templates`) töltődnek rá. Korábban a teljes típus a
 * configba íródott, és onnan olvasódott — így egy átnevezés a kódban sosem ért
 * el a már mentett configig (plans/TERV-kimenet-es-ugyek.md 4.3).
 */

/** Az ügy kimenete – ez zárja le, és ezt kell tudni visszakeresni. */
const CASE_OUTCOMES = [
  { key: 'megadva',        label: 'Engedélyezve',                     positive: true },
  { key: 'elutasitva',     label: 'Elutasítva' },
  // Az eljárás lezárul anélkül, hogy a hatóság a kérelem tartalmát vizsgálta
  // volna (pl. a kérelmező visszavonta, vagy okafogyottá vált).
  { key: 'megszuntetve',   label: 'Megszüntetve' },
  // Formai okból elutasított kérelem – nem a tartalma miatt bukott el, ezért
  // gyakran ismételten benyújtható. Külön kell látszania az elutasítástól.
  { key: 'elutasitva_ervn', label: 'Elutasítva érdemi vizsgálat nélkül' },
  { key: 'visszavonva',    label: 'Visszavonva (általunk)' },
];

/**
 * Bejelentésnél nincs alakszerű döntés: az OIF vagy tudomásul veszi (rögzíti a
 * hatósági nyilvántartásban), vagy technikailag lezárja, törli (a felhasználó
 * leírása, 2026-12-09). A régi, kérelem-kimenetellel („megadva”) lezárt
 * bejelentés tudomásulvételnek számít (outcomeLabel).
 */
const NOTIFICATION_OUTCOMES = [
  { key: 'tudomasul_veve', label: 'Tudomásul véve', positive: true },
  { key: 'torolve',        label: 'Technikailag lezárva (törölve)' },
];

/**
 * Tartózkodási cél — kiadási és meghosszabbítási kérelemnél ez adja az ügy
 * nevét („Nemzeti Kártya meghosszabbítása”). Csak a jellemzően intézett célok;
 * bővíteni egy sorral lehet (plans/TERV-kimenet-es-ugyek.md 4.4).
 */
const CASE_PURPOSES = [
  { key: 'vendegmunkas',   label: 'Vendégmunkás-tartózkodási engedély' },
  { key: 'nemzeti_kartya', label: 'Nemzeti Kártya' },
  { key: 'foglalkoztatasi', label: 'Foglalkoztatási célú tartózkodási engedély' },
  { key: 'eu_kek_kartya',  label: 'EU Kék Kártya' },
  { key: 'csaladi',        label: 'Családi együttélés biztosítása céljából kiadott tartózkodási engedély' },
];

/** Mely típusnál kell cél, és mi kerül a cél neve után.
 *  ponytail: két kulccsal megadva, nem típus-tulajdonsággal — ha több típus kér
 *  célt, ez a tábla bővül. */
const PURPOSE_SUFFIX = { rp_elso: 'kiadása', rp_hosszabbitas: 'meghosszabbítása' };

/**
 * Kérelmek ügyintézési határideje: az összevont kérelmezési eljárásban
 * előterjesztett kérelmekben az idegenrendészeti hatóságnak 70 napon belül
 * kell döntést hoznia.
 *
 * Kiinduló érték: ügyenként felülírható, mert a hatóság az eljárást
 * felfüggesztheti vagy meghosszabbíthatja.
 */
const DEFAULT_APPLICATION_DAYS = 70;

/**
 * MINDEN határidő egy kézzel rögzített naptól fut – egy sincs, amit a program
 * magától tudna.
 *
 *   kérelem     → az OIF általi érkeztetés napja (amikor az iktatószám
 *                 megérkezik). A 70 nap az érkeztetés napját KÖVETŐ naptól
 *                 indul, ezért a lejárat az érkeztetés + 70. nap: az első nap
 *                 az érkeztetés + 1, és a hetvenedik így az érkeztetés + 70.
 *   bejelentés  → a tény bekövetkezésének napja (költözés, munkaviszony
 *                 kezdete vagy megszűnése).
 *
 * Ebből következik a legfontosabb szabály: kezdő dátum nélkül NINCS határidő.
 * Kitalálni egyet az ügy megnyitásából félrevezetés lenne – a program nem
 * tudja, mikor érkeztette az OIF a kérelmet, sem azt, mikor költözött a
 * dolgozó.
 */

/**
 * Mennyire megbízható a határidő:
 *
 *   'hatosagi'   – a hatóság saját ügyintézési határideje, dokumentált naptól
 *                  (az érkeztetés napja az iktatószámmal igazolható). Erre
 *                  lehet hivatkozni.
 *
 *   'tajekoztato' – olyan tényből számol, amit sem a program, sem irat nem
 *                  igazol (mikor költözött a dolgozó). Annyit ér, amennyit a
 *                  beírt dátum, ezért a felület nem állíthatja, hogy mulasztás
 *                  történt – csak azt, hogy a megadott nap szerint mennyi
 *                  van hátra.
 */
const DEADLINE_KIND = { AUTHORITY: 'hatosagi', ADVISORY: 'tajekoztato' };

/**
 * Benyújtási ablak – a 70 napos ügyintézési határidőtől FÜGGETLEN dolog.
 *
 *   70 nap            → mennyi idő alatt kell a hatóságnak döntenie
 *   benyújtási ablak  → mikor nyújthatjuk be egyáltalán a kérelmet
 *
 * Ez az egyetlen határidő, amit a program KI TUD SZÁMOLNI, mert a meglévő
 * engedély érvényességi ideje a nyilvántartásban van. Nem kell kézzel
 * rögzíteni – de a felhasználó felül tudja írni.
 *
 * Meghosszabbításnál három mérföldkő van, mindegyik az engedély lejáratához
 * képest:
 *   legkorábbi  −90 nap  ennél előbb nem fogadják be
 *   határidő    −45 nap  a jogszabályi beadási határidő
 *   legvégső    −15 nap  utána már nem nyújtható be (−44…−15: csak vis maior)
 *
 * A K2-döntések sávjai (js/services/hosszabbitas.js) ugyanezt a hármat
 * használják határnak — egy forrás, ne írd át máshol.
 */
const SUBMISSION_WINDOW_DEFAULT = {
  field:       'expiration_of_rp',
  earliestDays: -90,
  latestDays:   -45,
  finalDays:    -15,
};

/** Kérelmekre közös státuszsor – a kimenet a lezáráskor derül ki. */
function applicationStatuses() {
  return [
    { key: 'elokeszites', label: 'Előkészítés' },
    { key: 'beadva',      label: 'Beadva' },
    { key: 'hianypotlas', label: 'Hiánypótlás', alert: true },
    { key: 'elbiralas',   label: 'Elbírálás alatt' },
    { key: 'lezarva',     label: 'Lezárva', terminal: true },
  ];
}

/**
 * Bejelentéseknél nincs elbírálás: a lezárás kimenetele mondja meg, mi lett
 * (NOTIFICATION_OUTCOMES). Hiánypótlás ritkán van — mellékág, mint a kérelemnél
 * (`alert`: másodlagos gomb, a folyamatjelzőben csak akkor lépés, ha épp abban áll).
 */
function notificationStatuses() {
  return [
    { key: 'elokeszites', label: 'Előkészítés' },
    { key: 'beadva',      label: 'Benyújtva' },
    { key: 'hianypotlas', label: 'Hiánypótlás', alert: true },
    { key: 'lezarva',     label: 'Lezárva', terminal: true },
  ];
}

const SEED_CASE_TYPES = {
  version: 1,
  types: [
    // ── Kérelmek ────────────────────────────────────────────────────────────
    {
      key: 'rp_elso',
      kind: 'kerelem',
      label: { hu: 'Tartózkodási engedély kiadása', en: 'Residence permit – first application' },
      triggerLabel: 'OIF érkeztetés napja (iktatószám megkapása)',
      statuses: applicationStatuses(),
      defaultDurationDays: DEFAULT_APPLICATION_DAYS,
      deadlineKind: DEADLINE_KIND.AUTHORITY,
      producesIdentifier: 'residence_permit',
      templates: [],
    },
    {
      key: 'rp_hosszabbitas',
      kind: 'kerelem',
      label: { hu: 'Tartózkodási engedély meghosszabbítása', en: 'Residence permit extension' },
      triggerLabel: 'OIF érkeztetés napja (iktatószám megkapása)',
      statuses: applicationStatuses(),
      defaultDurationDays: DEFAULT_APPLICATION_DAYS,
      deadlineKind: DEADLINE_KIND.AUTHORITY,
      // A meglévő engedély lejáratából számolható – nem kell kézzel megadni
      submissionWindow: SUBMISSION_WINDOW_DEFAULT,
      producesIdentifier: 'residence_permit',
      templates: [],
    },
    {
      key: 'letelepedes',
      kind: 'kerelem',
      label: { hu: 'Letelepedési engedély', en: 'Settlement permit' },
      triggerLabel: 'OIF érkeztetés napja (iktatószám megkapása)',
      statuses: applicationStatuses(),
      defaultDurationDays: DEFAULT_APPLICATION_DAYS,
      deadlineKind: DEADLINE_KIND.AUTHORITY,
      producesIdentifier: 'residence_permit',
      templates: [],
    },

    // ── Bejelentések ────────────────────────────────────────────────────────
    // A határidő a TÉNY BEKÖVETKEZÉSÉTŐL fut, nem az ügy megnyitásától.
    {
      key: 'szallashely_valtozas',
      kind: 'bejelentes',
      label: { hu: 'Szálláshelyváltozás bejelentése', en: 'Change of accommodation' },
      triggerLabel: 'Költözés napja',
      statuses: notificationStatuses(),
      defaultDurationDays: 3,
      deadlineKind: DEADLINE_KIND.ADVISORY,
      templates: [],
    },
    {
      key: 'munkaviszony_bejelentes',
      kind: 'bejelentes',
      label: { hu: 'Munkaviszony megkezdésének bejelentése', en: 'Registration of employment' },
      // A határidő a döntés kiadásától fut, nem a munkaviszony kezdetétől
      // (a felhasználó javítása, 2026-11-04). A kezdet a kérelem SAP-adataiban él.
      triggerLabel: 'Döntés kiadásának napja',
      statuses: notificationStatuses(),
      defaultDurationDays: 5,
      deadlineKind: DEADLINE_KIND.ADVISORY,
      // Munkaviszony megkezdéséhez, megszűnéséhez (és meg nem kezdéséhez) az
      // Enter Hungary iktatószámot nem ad — legfeljebb opcionális (2026-12-09).
      noFileNumber: true,
      templates: [],
    },
    {
      key: 'munkaviszony_kijelentes',
      kind: 'bejelentes',
      label: { hu: 'Munkaviszony megszűnésének bejelentése', en: 'Deregistration of employment' },
      triggerLabel: 'Munkaviszony megszűnése',
      statuses: notificationStatuses(),
      defaultDurationDays: 5,
      deadlineKind: DEADLINE_KIND.ADVISORY,
      noFileNumber: true,
      templates: [],
    },
    {
      // Külön típus saját sablonokkal, de ugyanaz az EH-űrlap és mappa, mint a
      // megszűnésnél (a felhasználó döntése, 2026-12-09). Az 5 nap a megszűnéséből
      // jön, jogszabállyal nincs megerősítve.
      key: 'munkaviszony_meg_nem_kezdes',
      kind: 'bejelentes',
      label: { hu: 'Munkaviszony meg nem kezdésének bejelentése', en: 'Notification of employment not commenced' },
      triggerLabel: 'Munkaviszony meg nem kezdése',
      statuses: notificationStatuses(),
      defaultDurationDays: 5,
      deadlineKind: DEADLINE_KIND.ADVISORY,
      noFileNumber: true,
      templates: [],
    },
    {
      key: 'adatvaltozas',
      kind: 'bejelentes',
      label: { hu: 'Adatváltozás bejelentése', en: 'Notification of data change' },
      triggerLabel: 'Változás napja',
      statuses: notificationStatuses(),
      // FIGYELEM: ez a nap-szám nincs megerősítve jogszabállyal – a 3 és az 5
      // napot igen. A Beállításokban átírható, ha kiderül a pontos érték.
      defaultDurationDays: 5,
      deadlineKind: DEADLINE_KIND.ADVISORY,
      templates: [],
    },
  ],
};

const CaseTypes = (() => {

  let backend = null;
  let data = null;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function useBackend(b) { backend = b; data = null; }

  function loadFrom(raw) {
    data = normalize(raw && raw.types ? raw : SEED_CASE_TYPES);
    return data;
  }

  async function load() {
    let raw = null;
    if (backend) { try { raw = await backend.load(); } catch { raw = null; } }
    return loadFrom(raw);
  }

  async function save() {
    if (!backend) return false;
    await backend.save(clone(get()));
    return true;
  }

  /**
   * Hiányzó rész sosem hiba: a típus akkor is használható marad, ha egy régebbi
   * konfigurációból tölt be, és még nem ismer valamely új mezőt.
   */
  function normalize(raw) {
    const out = { version: Number(raw.version) || 1, types: [] };
    const latott = new Set();

    // A seed-típusok mindig a seedből, a mentett configból csak a sablonjuk; a
    // seedben nem szereplő (régi, kézzel felvett) típus változatlanul marad.
    const tarolt = new Map((raw.types || []).filter(t => t && t.key).map(t => [t.key, t]));
    const forras = SEED_CASE_TYPES.types.map(s => tarolt.has(s.key)
      ? Object.assign({}, s, { templates: tarolt.get(s.key).templates || s.templates,
                               purposeTemplates: tarolt.get(s.key).purposeTemplates })
      : s)
      .concat((raw.types || []).filter(t => t && !SEED_CASE_TYPES.types.some(s => s.key === t.key)));

    for (const t of forras) {
      if (!t || !t.key || latott.has(t.key)) continue;
      latott.add(t.key);

      const kind = t.kind === 'bejelentes' ? 'bejelentes' : 'kerelem';
      const statuses = (Array.isArray(t.statuses) && t.statuses.length)
        ? t.statuses.map(s => ({
            key:      String(s.key),
            label:    s.label || String(s.key),
            alert:    !!s.alert,
            terminal: !!s.terminal,
          }))
        : (kind === 'bejelentes' ? notificationStatuses() : applicationStatuses());

      // Záró státusz nélkül az ügy sosem lenne lezárható – az utolsót tesszük azzá.
      if (!statuses.some(s => s.terminal)) statuses[statuses.length - 1].terminal = true;

      out.types.push({
        key:   String(t.key),
        kind,
        label: { hu: (t.label && t.label.hu) || String(t.key),
                 en: (t.label && t.label.en) || '' },
        // Mit kérdezzen a felület a határidő kezdő napjánál – típusonként más
        // („OIF érkeztetés napja", „Költözés napja")
        triggerLabel: t.triggerLabel ||
          (kind === 'kerelem' ? 'OIF érkeztetés napja (iktatószám megkapása)'
                              : 'A tény bekövetkezésének napja'),
        statuses,
        defaultDurationDays: Number(t.defaultDurationDays) > 0
          ? Number(t.defaultDurationDays)
          : (kind === 'kerelem' ? DEFAULT_APPLICATION_DAYS : 5),
        deadlineKind: t.deadlineKind === DEADLINE_KIND.ADVISORY
          ? DEADLINE_KIND.ADVISORY
          : (t.deadlineKind === DEADLINE_KIND.AUTHORITY
              ? DEADLINE_KIND.AUTHORITY
              : (kind === 'bejelentes' ? DEADLINE_KIND.ADVISORY : DEADLINE_KIND.AUTHORITY)),
        submissionWindow: (t.submissionWindow && t.submissionWindow.field)
          ? {
              field:        String(t.submissionWindow.field),
              earliestDays: Number(t.submissionWindow.earliestDays) || 0,
              latestDays:   Number(t.submissionWindow.latestDays)   || 0,
              finalDays:    Number(t.submissionWindow.finalDays)    || 0,
            }
          : null,
        producesIdentifier: t.producesIdentifier || null,
        noFileNumber: !!t.noFileNumber,
        templates: Array.isArray(t.templates) ? t.templates.slice() : [],
        // Engedélytípusonkénti SAJÁT lista (kiadás, meghosszabbítás); ami nincs
        // benne, az a `templates` alaplistát örökli (TERV-egyedi-iratgeneralas.md 3.1)
        purposeTemplates: Object.fromEntries(Object.entries(t.purposeTemplates || {})
          .filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v.slice()])),
      });
    }
    return out;
  }

  function get() {
    if (!data) loadFrom(null);
    return data;
  }

  function all()       { return get().types.slice(); }
  function version()   { return get().version; }
  function byKey(key)  { return get().types.find(t => t.key === key) || null; }
  function label(key)  { const t = byKey(key); return t ? t.label.hu : key; }

  function statusesOf(typeKey) {
    const t = byKey(typeKey);
    return t ? t.statuses.slice() : [];
  }

  function statusLabel(typeKey, statusKey) {
    const s = statusesOf(typeKey).find(x => x.key === statusKey);
    return s ? s.label : statusKey;
  }

  function isTerminal(typeKey, statusKey) {
    const s = statusesOf(typeKey).find(x => x.key === statusKey);
    return !!(s && s.terminal);
  }

  function firstStatus(typeKey) {
    const s = statusesOf(typeKey);
    return s.length ? s[0].key : 'elokeszites';
  }

  /**
   * Az akta fő gombja (D3): a következő státusz. A riasztó (`alert`) állapot —
   * a hiánypótlás — nem a fő út: mellékgomb lesz, a fő gomb átugorja. Ha épp
   * abban állunk, a következő a fő út folytatása.
   * → { fo, mellek } (státusz-objektumok vagy null); lezárt ügynél mindkettő null.
   */
  function kovetkezoLepes(typeKey, statusKey) {
    const s = statusesOf(typeKey);
    const i = s.findIndex(x => x.key === statusKey);
    if (i === -1 || s[i].terminal) return { fo: null, mellek: null };
    const kov = s[i + 1] || null;
    if (kov && kov.alert) return { fo: s[i + 2] || null, mellek: kov };
    return { fo: kov, mellek: null };
  }

  const bejelentes = typeKey => !!typeKey && (byKey(typeKey) || {}).kind === 'bejelentes';

  /** A lezárás választható kimenetelei — bejelentésnél a kettő, egyébként a kérelmeké. */
  function outcomes(typeKey = null) { return (bejelentes(typeKey) ? NOTIFICATION_OUTCOMES : CASE_OUTCOMES).slice(); }

  /** Ismert kimenetel-e (bármelyik listából — a régi bejelentés-lezárás is érvényes marad). */
  function isOutcome(key) { return CASE_OUTCOMES.concat(NOTIFICATION_OUTCOMES).some(o => o.key === key); }

  /** Ad-e az Enter Hungary iktatószámot ennél a típusnál? */
  function hasFileNumber(typeKey) { return !(byKey(typeKey) || {}).noFileNumber; }

  function purposes() { return CASE_PURPOSES.slice(); }
  function needsPurpose(typeKey) { return Object.prototype.hasOwnProperty.call(PURPOSE_SUFFIX, typeKey); }

  /** Az ügy neve: célnál „<cél> meghosszabbítása / kiadása”, egyébként a típus. */
  function title(c) {
    if (!c) return '';
    const cel = CASE_PURPOSES.find(p => p.key === c.purpose);
    return cel && needsPurpose(c.type) ? `${cel.label} ${PURPOSE_SUFFIX[c.type]}` : label(c.type);
  }

  /** Van-e saját listája a típus × cél kombinációnak (vagy az alaplistát örökli)? */
  function hasOwnTemplates(typeKey, purpose) {
    const t = byKey(typeKey);
    return !!(t && purpose && needsPurpose(typeKey) && Array.isArray(t.purposeTemplates[purpose]));
  }

  /** Az ügy iratlistája: a cél saját listája, ha van, különben a típusé. */
  function templatesFor(typeKey, purpose = null) {
    const t = byKey(typeKey);
    if (!t) return [];
    return (hasOwnTemplates(typeKey, purpose) ? t.purposeTemplates[purpose] : t.templates).slice();
  }

  /** `list === null` a cél saját listáját törli (vissza az alaplistához). */
  function setTemplatesFor(typeKey, purpose, list) {
    const t = byKey(typeKey);
    if (!t) return;
    if (!purpose || !needsPurpose(typeKey)) { t.templates = (list || []).slice(); return; }
    if (list === null) delete t.purposeTemplates[purpose];
    else t.purposeTemplates[purpose] = list.slice();
  }

  /** A beállítható listák: minden típus, a célt kérőknél célonként is. */
  function templateLists() {
    return all().flatMap(t => [{ typeKey: t.key, purpose: null,
        label: needsPurpose(t.key) ? `${t.label.hu} — alaplista` : t.label.hu }]
      .concat(needsPurpose(t.key)
        ? CASE_PURPOSES.map(p => ({ typeKey: t.key, purpose: p.key, label: title({ type: t.key, purpose: p.key }) }))
        : []));
  }

  function outcomeLabel(key, typeKey = null) {
    // A régi bejelentés-lezárás a kérelmek listájából kapott kimenetelt
    // („Engedélyezve”) — az tudomásulvétel volt.
    if (key === 'megadva' && bejelentes(typeKey)) return NOTIFICATION_OUTCOMES[0].label;
    const o = CASE_OUTCOMES.concat(NOTIFICATION_OUTCOMES).find(x => x.key === key);
    return o ? o.label : (key || '');
  }

  /**
   * Javasolt határidő egy új ügyhöz.
   *
   * Bejelentésnél (deadlineFrom = 'trigger') a KIVÁLTÓ TÉNY napjától számol:
   * a költözéstől 3 nap, a munkaviszony megkezdésétől/megszűnésétől 5 nap.
   * Ha a tény két hete történt, a határidő már lejárt – a program ezt mutassa
   * is, ne azt, hogy még van időnk.
   *
   * A visszaadott érték JAVASLAT: az ügynél felülírható.
   */
  /**
   * Javasolt határidő a kezdő dátumból.
   *
   * Kezdő dátum nélkül `null` – nincs mit számolni. Ez nem hiba: a kérelem
   * érkeztetési napja csak az iktatószám megérkezésekor derül ki, addig
   * egyszerűen nem tudjuk, mikor jár le a 70 nap.
   *
   * A számítás mindkét esetben kezdő dátum + N nap. Kérelemnél a törvényi
   * szöveg szerint a határidő az érkeztetés napját KÖVETŐ naptól indul: az
   * első nap tehát az érkeztetés + 1, és a hetvenedik nap így pontosan az
   * érkeztetés + 70. A két eltolás kiejti egymást.
   *
   * A visszaadott érték JAVASLAT: ügyenként felülírható, mert a hatóság az
   * eljárást felfüggesztheti vagy meghosszabbíthatja.
   */
  function suggestDueDate(typeKey, triggerDate = null) {
    const t = byKey(typeKey);
    if (!t || !triggerDate) return null;
    const d = new Date(triggerDate);
    if (isNaN(d.getTime())) return null;
    d.setDate(d.getDate() + t.defaultDurationDays);
    return isoDate(d);
  }

  /** A határidő kezdő napjának megnevezése ennél a típusnál. */
  function triggerLabel(typeKey) {
    const t = byKey(typeKey);
    return t ? t.triggerLabel : 'A határidő kezdő napja';
  }

  /**
   * Benyújtási ablak kiszámítása a dolgozó adataiból.
   *
   * Ez az egyetlen határidő, amit a program magától tud: a meglévő engedély
   * érvényessége a nyilvántartásban van. Ha nincs kitöltve, `null` – nem
   * találunk ki dátumot.
   *
   * @returns { basis, earliest, latest, final } vagy null
   */
  function submissionWindow(typeKey, employeeFields = {}) {
    const t = byKey(typeKey);
    if (!t || !t.submissionWindow) return null;

    const alap = employeeFields[t.submissionWindow.field];
    if (!alap) return null;
    const d = new Date(alap);
    if (isNaN(d.getTime())) return null;

    const eltol = nap => {
      const x = new Date(d);
      x.setDate(x.getDate() + nap);
      return isoDate(x);
    };

    return {
      basis:    isoDate(d),                              // az engedély lejárata
      earliest: eltol(t.submissionWindow.earliestDays),  // ennél előbb nem fogadják be
      latest:   eltol(t.submissionWindow.latestDays),    // eddig érdemes beadni
      final:    eltol(t.submissionWindow.finalDays),     // utolsó nap
    };
  }

  /**
   * Hol tartunk a benyújtási ablakban?
   *
   *   'korai'    – még nem fogadják be
   *   'idealis'  – a legkorábbi és a legkésőbbi között: nyugodtan beadható
   *   'siess'    – a legkésőbbi már elmúlt, de a legvégső még nem
   *   'lekesve'  – a legvégső nap is elmúlt
   */
  function windowPhase(ablak, ma = null) {
    if (!ablak) return null;
    const m = (ma ? new Date(ma) : new Date());
    const most = isoDate(m);
    if (most < ablak.earliest) return 'korai';
    if (most <= ablak.latest)  return 'idealis';
    if (most <= ablak.final)   return 'siess';
    return 'lekesve';
  }

  /**
   * Tájékoztató-e a határidő?
   *
   * Igen, ha külső, a program által nem ismert tényből számol. Ilyenkor a
   * felület nem állíthatja, hogy mulasztás történt – csak annyit mutathat,
   * hogy a megadott dátum alapján ennyi idő van hátra.
   */
  function isAdvisoryDeadline(typeKey) {
    const t = byKey(typeKey);
    return !!(t && t.deadlineKind === DEADLINE_KIND.ADVISORY);
  }

  function isoDate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const n = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${n}`;
  }

  /** A tárolt időbélyeg (`toISOString`: „…Z”, vagy eltolással) → Date; más (sima dátum) → null. */
  function idobelyeg(s) {
    return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}.*(Z|[+-]\d{2}:\d{2})$/.test(s) && !isNaN(new Date(s)) ? new Date(s) : null;
  }

  /**
   * A nap (ÉÉÉÉ-HH-NN) helyi idő szerint — az UTC-időbélyegé is. A `slice(0, 10)`
   * éjfél és hajnali 1 (nyáron 2) között még a tegnapi napot adná. A sima dátum marad.
   */
  function helyiNap(s) {
    s = String(s ?? '');
    const d = idobelyeg(s);
    return d ? isoDate(d) : s.slice(0, 10);
  }

  /**
   * Dátum a felületen (átnézés 22.): „2026-11-10” → „2026.11.10.”. Ha idő is jön
   * („2026-11-10T14:33” vagy szóközzel), az utána marad: „2026.11.10. 14:33”.
   * Ami nem ÉÉÉÉ-HH-NN kezdetű (üres, „—”), változatlanul jön vissza.
   * A tárolt időbélyeg UTC (`toISOString`, „…Z”): az helyi időre vált, percre
   * („2026-12-10T21:49:56.819Z” → „2026.12.10. 22:49”). Csak a nap kell:
   * `huDatum(x).slice(0, 11)` — így éjfél után is a helyi nap.
   */
  function huDatum(s) {
    s = String(s ?? '');
    const d = idobelyeg(s), k = n => String(n).padStart(2, '0');
    if (d) s = `${isoDate(d)}T${k(d.getHours())}:${k(d.getMinutes())}`;
    return s.replace(/^(\d{4})-(\d{2})-(\d{2})T?/, (m, y, h, n) => `${y}.${h}.${n}.${m.endsWith('T') ? ' ' : ''}`);
  }

  return {
    SEED: SEED_CASE_TYPES,
    DEFAULT_APPLICATION_DAYS, DEADLINE_KIND,
    useBackend, load, loadFrom, save, get,
    all, version, byKey, label,
    statusesOf, statusLabel, isTerminal, firstStatus, kovetkezoLepes,
    outcomes, outcomeLabel, isOutcome, hasFileNumber, purposes, needsPurpose, title,
    templatesFor, setTemplatesFor, hasOwnTemplates, templateLists,
    suggestDueDate, triggerLabel, isAdvisoryDeadline, isoDate, helyiNap, huDatum,
    submissionWindow, windowPhase, SUBMISSION_WINDOW_DEFAULT,
  };
})();
