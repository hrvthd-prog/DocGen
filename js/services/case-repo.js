'use strict';

/**
 * Ügyek – tároló réteg.
 *
 * Az ügy alakja:
 *   {
 *     id           belső UUID
 *     employeeId   melyik dolgozóhoz tartozik
 *     type         ügytípus kulcsa (CaseTypes)
 *     purpose      tartózkodási cél kulcsa (CaseTypes.purposes()) — kiadásnál és
 *                  meghosszabbításnál; ebből lesz az ügy neve, egyébként null
 *     status       az ügytípus által megengedett státuszok egyike
 *     ehNumber     EH szám (hatósági ügyszám)
 *     fileNumber   iktatószám
 *     openedAt     indulás (ISO dátum)
 *     triggerDate  a kiváltó tény napja (költözés, munkaviszony kezdete) – ebből
 *                  fut a bejelentési határidő
 *     dueAt        határidő (ISO dátum) – javasolt, de kézzel felülírható
 *     closedAt     lezárás ideje, amíg nyitott: null
 *     outcome      a lezárás eredménye (CaseTypes.outcomes(típus))
 *     producedId   ha az ügy azonosítót hozott: { type, value }
 *     validUntil   engedélyezésnél: az új engedély érvényessége a határozat szerint
 *                  (a sorozatszám csak az okmánnyal jön, hetekkel később)
 *     teendok      engedélyezés utáni teendők: { kulcs: kész-nap } (lásd TEENDOK)
 *     iratok       az ügy sablonlistájából elkészült iratok: { sablonnév: ISO idő }
 *                  (a generálás jegyzi fel; ebből az akta „N hiányzó” jelzése)
 *     iratUt       az elkészült irat útja a kimeneti mappán belül: { sablonnév: út }
 *                  (R13: az aktából megnyitható)
 *     note         szabad szöveg
 *     batchId      tömeges ügyintézésnél a közös kötegazonosító, egyébként null
 *                  (a köteg = az azonos batchId-jú ügyek; TERV-tomeges-ugyintezes.md)
 *     events[]     { at, occurredAt, status, outcome, note, user, ehNumber, fileNumber }
 *                  at = mikor rögzítettük (audit), occurredAt = mikor történt
 *     createdAt / updatedAt / updatedBy
 *   }
 *
 * Miért külön fájlban, nem a dolgozó rekordjában?
 *   Egy dolgozónak évek alatt sok ügye lesz, mindegyik saját eseménytörténettel.
 *   A dolgozó rekordja így korlátlanul hízna, és minden mentés az egészet
 *   újraírná. Külön tárolva az ügyek önállóan is listázhatók (Ügyek fül).
 *
 * Az `events[]` a teljes állapotváltozás-történet: hatósági ügyintézésnél
 * utólag is meg kell tudni mondani, mikor mi történt és ki rögzítette.
 */
const CaseRepo = (() => {

  /**
   * Azonosító-típus → az a séma-mező, ami az érvényességét tárolja.
   *
   * Az EmployeeRepo.IDENTIFIER_FIELD_MAP a SZÁMOT tükrözi a mezőbe; ez a
   * lejáratot. A kettő külön oszlop az adatbekérőben, és a benyújtási ablak
   * ez utóbbiból számol.
   */
  const EXPIRY_FIELD_MAP = {
    residence_permit: 'expiration_of_rp',
    passport:         'pp_validity',
  };

  let backend = null;
  let cache   = null;          // { version, savedAt, cases: [] }
  let dirty   = false;
  let valtozasSzam = 0;      // minden scheduleSave lépteti (lásd save)
  let saveTimer = null;
  const saveErrorListeners = new Set();
  // A fejléc mentés-jelzőjének: 'pending' (vár kiírásra) | 'saved' (TERV-felulet-es-kimenet.md 3.2)
  const saveStateListeners = new Set();
  function _saveState(s) { for (const fn of saveStateListeners) { try { fn(s); } catch {} } }
  const listeners = new Set();

  // ── Segédfüggvények ────────────────────────────────────────────────────────

  function newId() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    return 'ugy-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function nowIso()  { return new Date().toISOString(); }
  function today()   { return CaseTypes.isoDate(new Date()); }   // helyi nap: éjfél után az UTC még tegnap (átnézés 9.)

  function currentUserName() {
    try { return (typeof Settings !== 'undefined' && Settings.currentUser()) || 'helyi'; }
    catch { return 'helyi'; }
  }

  function emit() {
    for (const fn of listeners) {
      try { fn(); } catch { /* egy hibás figyelő ne akassza meg a többit */ }
    }
  }

  function ensureLoaded() {
    if (!cache) throw new Error('Az ügyek nincsenek betöltve (CaseRepo.load()).');
  }

  function normText(s) {
    return String(s == null ? '' : s)
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().trim();
  }

  // ── Betöltés / mentés ──────────────────────────────────────────────────────

  function emptyDb() { return { version: 1, savedAt: null, cases: [] }; }

  async function load() {
    if (!backend) throw new Error('Nincs beállított tároló háttér.');
    const raw = await backend.load();
    cache = raw && Array.isArray(raw.cases) ? raw : emptyDb();
    cache.cases = cache.cases.map(migrate);
    dirty = false;
    emit();
    return cache.cases.length;
  }

  /** Régebbi alakú ügyek felhozatala – hiányzó mező soha nem hiba. */
  function migrate(c) {
    const o = Object.assign({}, c);
    if (!o.id) o.id = newId();
    o.employeeId = o.employeeId || '';
    o.type       = o.type   || '';
    o.purpose    = o.purpose || null;
    o.status     = o.status || (o.type ? CaseTypes.firstStatus(o.type) : 'elokeszites');
    o.ehNumber   = o.ehNumber   || '';
    o.fileNumber = o.fileNumber || '';
    o.openedAt   = o.openedAt || today();
    o.triggerDate = o.triggerDate || null;
    o.dueAt      = o.dueAt    || null;
    o.closedAt   = o.closedAt || null;
    o.outcome    = o.outcome  || null;
    o.producedId = o.producedId || null;
    o.validUntil = o.validUntil || null;
    o.teendok    = o.teendok || {};
    o.iratok     = o.iratok || {};
    o.note       = o.note || '';
    o.batchId    = o.batchId || null;
    o.events     = Array.isArray(o.events) ? o.events.map(normalizeEvent) : [];
    o.createdAt  = o.createdAt || nowIso();
    o.updatedAt  = o.updatedAt || o.createdAt;
    o.updatedBy  = o.updatedBy || '';
    // A korábban felvitt iktatószámokhoz visszamenőleg is kiszámoljuk a
    // határidőt – különben a már rögzített ügyek örökre határidő nélkül
    // maradnának.
    hataridotIktatoszambol(o, o.openedAt);
    return o;
  }

  /**
   * Két időpont, és ez nem szőrszálhasogatás:
   *
   *   at         – mikor RÖGZÍTETTÜK. Audit-adat: sosem írjuk felül, ebből
   *                derül ki, hogy egy bejegyzés utólag került-e be.
   *   occurredAt – mikor TÖRTÉNT. Ezt adja meg a felhasználó, és az idővonal
   *                ez szerint rendez.
   *
   * A kettő gyakran eltér: a hiánypótlási felhívás múlt kedden érkezett, de
   * csak ma jutunk hozzá, hogy felvigyük. Ha csak a rögzítés ideje lenne meg,
   * az idővonal a gépelés sorrendjét mutatná a történések helyett – vagyis
   * pont azt nem tudná, amiért az egészet építjük.
   */
  function normalizeEvent(e) {
    const at = e.at || nowIso();
    return {
      at,
      occurredAt: CaseTypes.helyiNap(e.occurredAt || at),
      status:     e.status || '',
      outcome:    e.outcome || null,
      note:       e.note || '',
      user:       e.user || '',
      ehNumber:   e.ehNumber   || '',
      fileNumber: e.fileNumber || '',
    };
  }

  /** Utólag rögzített-e a bejegyzés? (a történés és a rögzítés napja eltér) */
  function isBackdated(e) {
    return !!(e.occurredAt && e.at && e.occurredAt !== CaseTypes.helyiNap(e.at));
  }

  async function save() {
    ensureLoaded();
    if (!backend) throw new Error('Nincs beállított tároló háttér.');
    cache.savedAt = nowIso();
    // Ha a mentés ALATT újabb módosítás jön, a `dirty` maradjon igaz: különben
    // a `flush()` (pl. újratöltés előtt) azt hinné, nincs mit kiírni.
    const ekkor = valtozasSzam;
    await backend.save(cache);
    if (ekkor === valtozasSzam) dirty = false;
    _saveState(dirty ? 'pending' : 'saved');
    return true;
  }

  function scheduleSave(delayMs = 800) {
    dirty = true;
    valtozasSzam++;
    _saveState('pending');
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      save().catch(err => {
        if (typeof BevLogger !== 'undefined') {
          BevLogger.error('CASE_SAVE', 'Az ügyek mentése nem sikerült', err.message, '');
        }
        // A néma naplózás önmagában nem elég: közös mappán az ütközés gyakori, és
        // a felhasználó azt hinné, mentve van (TERV-adatbiztonsag.md 7.).
        for (const fn of saveErrorListeners) {
          try { fn(err); } catch {}
        }
      });
    }, delayMs);
  }

  async function flush() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    if (dirty) await save();
  }

  // ── Lekérdezés ─────────────────────────────────────────────────────────────

  function all() { ensureLoaded(); return cache.cases.slice(); }
  function get(id) { ensureLoaded(); return cache.cases.find(c => c.id === id) || null; }

  /** Egy dolgozó ügyei, legfrissebb elöl. */
  function forEmployee(employeeId, { includeClosed = true } = {}) {
    ensureLoaded();
    return cache.cases
      .filter(c => c.employeeId === employeeId && (includeClosed || !c.closedAt))
      .sort((a, b) => String(b.openedAt).localeCompare(String(a.openedAt)));
  }

  function isOpen(c) { return !c.closedAt; }

  /**
   * Hány nap van a határidőig? Negatív = ennyi napja lejárt.
   * Lezárt ügynél null – ott a határidőnek már nincs jelentése.
   */
  function daysLeft(c, ma = null) {
    if (!c.dueAt || c.closedAt) return null;
    const most = ma ? new Date(ma) : new Date();
    const hat  = new Date(c.dueAt);
    if (isNaN(hat.getTime())) return null;
    // Naptári napokban számolunk, hogy a napszak ne befolyásolja
    const a = Date.UTC(most.getFullYear(), most.getMonth(), most.getDate());
    const b = Date.UTC(hat.getFullYear(), hat.getMonth(), hat.getDate());
    return Math.round((b - a) / 86400000);
  }

  /**
   * Sürgősségi besorolás – ez rendezi az Ügyek fül listáját.
   *
   * Határidő nélküli ügy is teljesen rendben van: bejelentésnél a határidő
   * csak akkor számolható, ha meg van adva a kiváltó tény napja, amit egyedül
   * a felhasználó tud. Ilyenkor 'nyitott' – nem hiányosság, nem hiba.
   */
  function urgency(c, ma = null, surgosNap = 14) {
    if (c.closedAt) return 'lezart';
    const n = daysLeft(c, ma);
    if (n === null) return 'nyitott';
    if (n < 0) return 'lejart';
    if (n <= surgosNap) return 'surgos';
    return 'nyitott';
  }

  /**
   * Tájékoztató-e ennek az ügynek a határideje?
   *
   * A bejelentések határideje egy külső tényből számol (költözés, munkakezdés),
   * amit a program nem ismer és nem tud ellenőrizni – annyit ér, amennyit a
   * beírt dátum. A felület ezért nem állíthatja, hogy mulasztás történt: csak
   * annyit mutathat, hogy a megadott nap szerint ennyi idő van hátra.
   *
   * A kérelmek 70 napos határideje ezzel szemben az ügy megnyitásából számol,
   * amit a program maga tud – arra lehet hivatkozni.
   */
  function isAdvisory(c) {
    return CaseTypes.isAdvisoryDeadline(c.type);
  }

  /**
   * Emberi szöveg a határidőhöz – a felület ezt írja ki.
   * `vezetonek`: az Ügyállás nézete — állapot, nem utasítás (a vezető nem tud
   * „megadni” semmit; TERV-ux-felulvizsgalat.md 4.7).
   */
  function deadlineText(c, ma = null, { vezetonek = false } = {}) {
    if (c.closedAt) return 'Lezárva';
    // Határidő nélküli ügy nem hiányos: a kezdő nap csak akkor derül ki,
    // amikor megjön az iktatószám, illetve amikor tudjuk a tény napját.
    if (!c.dueAt) return vezetonek
      ? 'Még nincs határidő — a hatósági átvétellel indul'
      : `Nincs határidő – add meg: ${CaseTypes.triggerLabel(c.type)}`;
    const n = daysLeft(c, ma);
    const elozetes = isAdvisory(c) ? 'a megadott nap szerint ' : '';
    if (n === null)  return c.dueAt;
    if (n < 0)       return `${elozetes}${-n} napja lejárt`;
    if (n === 0)     return `${elozetes}ma jár le`;
    return `${elozetes}${n} nap van hátra`;
  }

  /**
   * Az Állapot oszlop szövege. Lezárt ügynél a kimenetel (Engedélyezve,
   * Elutasítva…; bejelentésnél Tudomásul véve vagy Technikailag lezárva) — a
   * „Lezárva” önmagában nem mond semmit.
   */
  function allapotSzoveg(c) {
    if (c.closedAt && c.outcome) return CaseTypes.outcomeLabel(c.outcome, c.type);
    return CaseTypes.statusLabel(c.type, c.status || CaseTypes.firstStatus(c.type));
  }

  /**
   * Mennyit csúszik a HATÓSÁG ezen az ügyön?
   *
   * `null`, ha a kérdés nem értelmes: lezárt ügy (megjött a döntés), nincs
   * határidő (az érkeztetés napja nincs rögzítve, lásd `triggerDate`), vagy
   * csak tájékoztató határidő van (bejelentésnél a dátumot mi írtuk be, abból
   * hatósági mulasztás nem következik). Egyébként a lejárat óta eltelt napok
   * száma — a 70 napos ügyintézési határidő az érkeztetéstől fut, és ha az
   * letelt döntés nélkül, az már a hatóságon csúszik, nem rajtunk.
   *
   * Pozitív szám = ennyi napja tartozik döntéssel. 0 vagy negatív esetén
   * `null`: még határidőn belül van, azt a `deadlineText` mondja el.
   */
  function authorityDelay(c, ma = null) {
    if (!c || c.closedAt || !c.dueAt || isAdvisory(c)) return null;
    const n = daysLeft(c, ma);
    return (n !== null && n < 0) ? -n : null;
  }

  /** Nyitott ügyek sürgősség szerint, a legégetőbb elöl. */
  function openCases(ma = null) {
    const rang = { lejart: 0, surgos: 1, nyitott: 2 };
    return all()
      .filter(isOpen)
      .sort((a, b) => {
        const ra = rang[urgency(a, ma)], rb = rang[urgency(b, ma)];
        if (ra !== rb) return ra - rb;
        return String(a.dueAt || '9999').localeCompare(String(b.dueAt || '9999'));
      });
  }

  /** Keresés EH számra, iktatószámra és megjegyzésre. */
  function search(text) {
    const needle = normText(text);
    if (!needle) return all();
    return all().filter(c =>
      normText(c.ehNumber).includes(needle) ||
      normText(c.fileNumber).includes(needle) ||
      normText(c.note).includes(needle) ||
      c.events.some(e => normText(e.ehNumber).includes(needle) ||
                         normText(e.fileNumber).includes(needle))
    );
  }

  // ── Azonosítók a dokumentumokba ────────────────────────────────────────────

  /**
   * Sablon-jelölő → melyik mezőből jön. A sablonokat emberek írják, ezért egy
   * mező több néven is elérhető: az „EH szám" / „EH-szám" / „ehNumber" közti
   * különbség nem lehet hibaforrás. A DocxService a jelölő nevét kisbetűsíti és
   * az aláhúzást szóközre cseréli, ezért ez a lista ennél több alakot lefed
   * (`{{EH_szám}}`, `{{eh_number}}` is ide talál).
   */
  const DOC_TAGS = {
    ehNumber:   ['EH szám', 'EH-szám', 'EH szam', 'EH number', 'ehNumber'],
    fileNumber: ['Iktatószám', 'Iktatoszam', 'File number', 'fileNumber'],
  };

  /**
   * A dokumentumra kerülő hatósági azonosítók egy dolgozóhoz.
   *
   * A munkavállalónak nincs — és nem is lehet — „EH szám" mezője: az azonosítót
   * az ÜGY kapja a hatóságtól, egy dolgozónak pedig több ügye futhat egyszerre.
   * A sablonnak viszont egyetlen érték kell, ezért itt választunk:
   *
   *   1. csak NYITOTT ügy jöhet szóba,
   *   2. a legutóbb megnyitott, amelyiknek már van száma,
   *   3. a két szám UGYANABBÓL az ügyből — nem a legfrissebb EH szám a
   *      legfrissebb iktatószámmal párosítva.
   *
   * Miért csak nyitott: egy lezárt ügy száma egy most készülő beadványon nem
   * hiányos adat, hanem téves — rossz ügyre hivatkozna. Ha nincs nyitott ügy,
   * a mező üres marad, és a hiányzó adatok naplója kiírja, melyik dokumentumból
   * maradt ki.
   *
   * A (3) azért kötelező, mert az iraton a két számnak egymásra kell mutatnia:
   * a hatóság az EH szám és az iktatószám párosából azonosítja az ügyet.
   *
   * Ha több nyitott ügy is hordoz számot, a választás nem lehet néma: az
   * `ambiguous` ezt jelzi, a hívó pedig naplózza.
   */
  function docIdentifiers(employeeId) {
    ensureLoaded();
    const nyitott = cache.cases
      .filter(c => c.employeeId === employeeId && !c.closedAt)
      .sort((a, b) => String(b.openedAt).localeCompare(String(a.openedAt)) ||
                      String(b.createdAt).localeCompare(String(a.createdAt)));

    const forras = nyitott.find(c => c.ehNumber) || nyitott.find(c => c.fileNumber) || null;
    const ehSzamok = [...new Set(nyitott.map(c => c.ehNumber).filter(Boolean))];

    return {
      ehNumber:   forras ? forras.ehNumber   : '',
      fileNumber: forras ? forras.fileNumber : '',
      caseId:     forras ? forras.id   : null,
      caseType:   forras ? forras.type : '',
      openCases:  nyitott.length,
      ehNumbers:  ehSzamok,
      ambiguous:  ehSzamok.length > 1,
    };
  }

  /** Ugyanez sablon-jelölőkre bontva – ez kerül a generálandó sorba. */
  function docTags(employeeId) {
    const azon = docIdentifiers(employeeId);
    const out = {};
    for (const mezo of Object.keys(DOC_TAGS)) {
      for (const nev of DOC_TAGS[mezo]) out[nev] = azon[mezo];
    }
    return out;
  }

  // ── Idővonal ───────────────────────────────────────────────────────────────

  /**
   * Egy ügy teljes idővonala: ami megtörtént, és ami még hátravan.
   *
   * Négyféle pont kerül rá:
   *   'esemeny'    – ami ténylegesen megtörtént (az events[]-ből)
   *   'ablak'      – a benyújtási ablak három mérföldköve (számított)
   *   'hatarido'   – az ügyintézési határidő
   *   'ma'         – a mai nap, hogy legyen viszonyítási pont
   *
   * Minden pont megkapja, hogy múltbeli, mai vagy jövőbeli – a felület ebből
   * színez. Számított (nem rögzített) pontnál `computed: true`, mert azok nem
   * tények, hanem következtetések: a felhasználónak látnia kell a különbséget.
   */
  function timeline(caseOrId, employeeFields = {}, ma = null) {
    const c = typeof caseOrId === 'string' ? get(caseOrId) : caseOrId;
    if (!c) return [];

    const maNap = (ma ? new Date(ma) : new Date());
    const maIso = CaseTypes.isoDate(maNap);
    const pontok = [];
    const kerelem = (CaseTypes.byKey(c.type) || {}).kind === 'kerelem';

    // 1. Ami megtörtént. A záró bejegyzés a kimenetel nevét viseli
    //    („Engedélyezve”, „Tudomásul véve”), nem a semmitmondó „Lezárva”-t.
    for (const e of c.events) {
      const nap = e.occurredAt || CaseTypes.helyiNap(e.at);
      pontok.push({
        kind: 'esemeny',
        date: nap,
        at: e.at,
        recordedAt: CaseTypes.helyiNap(e.at),
        backdated: isBackdated(e),
        eventIndex: c.events.indexOf(e),
        label: e.outcome ? CaseTypes.outcomeLabel(e.outcome, c.type)
             : e.status ? (CaseTypes.statusLabel(c.type, e.status) || e.status)
             : 'Feljegyzés',
        validUntil: (kerelem && e.outcome === 'megadva') ? c.validUntil : null,
        note: e.note || '',
        user: e.user || '',
        outcome: e.outcome || null,
        ehNumber: e.ehNumber || '',
        fileNumber: e.fileNumber || '',
        computed: false,
      });
    }

    // 2. Benyújtási ablak – csak ha az engedély lejárata ismert.
    //    Beadás után a HÁROM BENYÚJTÁSI mérföldkő tényleg nem mond semmit (a
    //    kérelem bent van), az engedély lejárata viszont annál inkább: addig
    //    tart a jelenlegi jogállás. Ezért csak azt a hármat vesszük ki.
    //    Lezárt ügynél egyik sem: a döntés megszületett, a régi engedély
    //    lejárata és a határidők már nem mondanak semmit.
    const ablak = c.closedAt ? null : CaseTypes.submissionWindow(c.type, employeeFields);
    if (ablak) {
      if (!beadottE(c)) {
        pontok.push({ kind: 'ablak', date: ablak.earliest, computed: true,
          label: 'Benyújtás legkorábban', windowRole: 'earliest',
          note: 'Ennél korábban nem fogadják be' });
        pontok.push({ kind: 'ablak', date: ablak.latest, computed: true,
          label: 'Benyújtási határidő', windowRole: 'latest',
          note: 'A jogszabályi határidő — utána csak vis maior esetén' });
        pontok.push({ kind: 'ablak', date: ablak.final, computed: true,
          label: 'Benyújtás legvégső napja', windowRole: 'final',
          note: 'Utána már nem nyújtható be' });
      }
      pontok.push({ kind: 'ablak', date: ablak.basis, computed: true,
        label: 'A jelenlegi engedély lejár', windowRole: 'basis' });
    }

    // 3. Ügyintézési határidő — csak amíg nincs döntés
    if (c.dueAt && !c.closedAt) {
      pontok.push({
        kind: 'hatarido', date: c.dueAt, computed: true,
        label: isAdvisory(c) ? 'Határidő (tájékoztató)' : 'Ügyintézési határidő',
        note: [
          c.triggerDate ? `${CaseTypes.triggerLabel(c.type)}: ${CaseTypes.huDatum(c.triggerDate)}` : '',
          authorityDelay(c, maIso) ? `a hatóság ${authorityDelay(c, maIso)} napja csúszik` : '',
        ].filter(Boolean).join(' · '),
        advisory: isAdvisory(c),
        delay: authorityDelay(c, maIso),
      });
    }

    // 4. A mai nap – csak nyitott ügynél, viszonyítási pontnak
    if (!c.closedAt) {
      pontok.push({ kind: 'ma', date: maIso, computed: false, label: 'Ma' });
    }

    // Időrend; azonos napon az esemény előbb, mint a számított pont
    const rang = { esemeny: 0, ma: 1, hatarido: 2, ablak: 3 };
    pontok.sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return (rang[a.kind] ?? 9) - (rang[b.kind] ?? 9);
    });

    for (const p of pontok) {
      p.state = p.date < maIso ? 'mult' : (p.date === maIso ? 'ma' : 'jovo');
    }
    return pontok;
  }

  /**
   * A benyújtási ablak összefoglalója – ez kerül a kártya tetejére.
   * `null`, ha az ügytípusnak nincs ablaka vagy az engedély lejárata hiányzik.
   */
  function submissionStatus(caseOrId, employeeFields = {}, ma = null) {
    const c = typeof caseOrId === 'string' ? get(caseOrId) : caseOrId;
    if (!c) return null;
    const ablak = CaseTypes.submissionWindow(c.type, employeeFields);
    if (!ablak) return null;

    const fazis = CaseTypes.windowPhase(ablak, ma);
    const maIso = CaseTypes.isoDate(ma ? new Date(ma) : new Date());
    const napokig = d => {
      const a = new Date(maIso), b = new Date(d);
      return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) -
                         Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
    };

    const beadva = beadottE(c);
    const beadasEsemeny = c.events.find(e => e.status && e.status !== 'elokeszites');

    const szoveg = {
      korai:   () => `Még nem adható be – ${napokig(ablak.earliest)} nap múlva nyílik`,
      // „0 nap” helyett „ma”; a siess fázis neve mindenhol „záródik” (átnézés 34.)
      idealis: () => napokig(ablak.latest) === 0 ? 'Beadható – ma van a határidő'
        : `Beadható – a határidőig ${napokig(ablak.latest)} nap`,
      siess:   () => `Záródik – határidőn túl, csak vis maior; ${napokig(ablak.final) === 0 ? 'ma az utolsó nap'
        : `még ${napokig(ablak.final)} nap`}, utána nem adható be`,
      lekesve: () => `A benyújtási határidő ${-napokig(ablak.final)} napja lejárt`,
    }[fazis];

    return {
      window: ablak,
      phase: fazis,
      text: beadva ? folyamatbanSzoveg(c, ablak, napokig) : szoveg(),
      done: beadva,
      submittedAt: beadasEsemeny ? beadasEsemeny.occurredAt : null,
      dueAt: c.dueAt || null,
      daysLeft: napokig(ablak.basis),
    };
  }

  /** Beadott-e már a kérelem? (az előkészítés még nem beadás) */
  function beadottE(c) {
    return c.events.some(e => e.status && e.status !== 'elokeszites');
  }

  /**
   * Beadás utáni összefoglaló.
   *
   * Korábban itt „az ablak már nem releváns" állt — ami félrevezető volt: a
   * benyújtási határnapok valóban elévültek, de az IDŐ nem lett lényegtelen.
   * Folyamatban lévő ügynél épp az a kérdés, meddig tart a jelenlegi engedély
   * és mikor jár le az ügyintézési határidő — most ezt mondjuk meg.
   */
  function folyamatbanSzoveg(c, ablak, napokig) {
    const n = napokig(ablak.basis);
    const reszek = [c.closedAt ? 'Lezárva' : 'Folyamatban'];
    reszek.push(n > 0 ? `a jelenlegi engedély még ${n} napig érvényes`
      : n === 0 ? 'a jelenlegi engedély ma jár le'
      : `a jelenlegi engedély ${-n} napja lejárt (elbírálásig a tartózkodás jogszerű)`);
    if (c.dueAt && !c.closedAt) {
      const d = napokig(c.dueAt);
      reszek.push(d > 0 ? `ügyintézési határidő: ${d} nap`
        : d === 0 ? 'az ügyintézési határidő ma jár le'
        : (isAdvisory(c)
            ? `az ügyintézési határidő ${-d} napja lejárt`
            : `a hatóság ${-d} napja csúszik (nincs döntés)`));
    } else if (!c.dueAt && !c.closedAt) {
      // Határidő nélkül nincs mihez képest csúszni – ez a legfontosabb hiány.
      reszek.push(`nincs határidő – add meg: ${CaseTypes.triggerLabel(c.type)}`);
    }
    return reszek.join(' · ');
  }

  // ── Módosítás ──────────────────────────────────────────────────────────────

  function validate(c) {
    const gondok = [];
    if (!c.employeeId) gondok.push('Az ügy nincs dolgozóhoz rendelve.');
    if (c.purpose && !CaseTypes.purposes().some(p => p.key === c.purpose)) {
      gondok.push(`Ismeretlen tartózkodási cél: ${c.purpose}.`);
    }
    if (!c.type) gondok.push('Nincs megadva ügytípus.');
    else if (!CaseTypes.byKey(c.type)) gondok.push(`Ismeretlen ügytípus: ${c.type}.`);
    else if (!CaseTypes.statusesOf(c.type).some(s => s.key === c.status)) {
      gondok.push(`A(z) „${c.status}” státusz nem tartozik ehhez az ügytípushoz.`);
    }
    return gondok;
  }

  // ── Az EH szám és az iktatószám egyedisége (TERV-esemenyek.md 10.) ─────────

  const SZAM_NEV = { ehNumber: 'EH szám', fileNumber: 'iktatószám' };

  /**
   * Összevetési alak: kis-/nagybetű, szóköz és a gondolatjel/kötőjel nem
   * számít. Kézzel gépelt számoknál épp ezek a „majdnem ugyanaz" eltérések.
   */
  function szamKulcs(v) {
    return String(v == null ? '' : v).toUpperCase().replace(/\s+/g, '').replace(/[\u2010-\u2015\u2212]/g, '-');
  }

  /** Melyik MÁSIK ügyé már ez a szám (a lezártak is számítanak)? */
  function numberOwner(mezo, ertek, kiveveId = null) {
    ensureLoaded();
    const k = szamKulcs(ertek);
    if (!k) return null;
    return cache.cases.find(c => c.id !== kiveveId && szamKulcs(c[mezo]) === k) || null;
  }

  function ugyLeiras(c) {
    let nev = '';
    try {
      const f = (EmployeeRepo.get(c.employeeId) || {}).fields || {};
      let v = f;
      if (typeof SchemaStore !== 'undefined') {
        try { v = SchemaStore.resolveValues(f, 'hu'); } catch { v = f; }
      }
      nev = [v.surname, v.forename].filter(Boolean).join(' ');
    } catch { nev = ''; }
    return [nev || '(ismeretlen dolgozó)', CaseTypes.label(c.type) || c.type]
      .join(', ') + (c.closedAt ? ' (lezárt)' : '');
  }

  /**
   * Írás ELŐTT hívandó. Csak a változás ellenőrződik: a régi adatban már
   * ütköző szám ne akassza meg a megjegyzés vagy a státusz mentését (az
   * űrlapok a számot is mindig visszaküldik).
   */
  function szamokEllenor(c, { ehNumber, fileNumber } = {}) {
    for (const [mezo, uj] of [['ehNumber', ehNumber], ['fileNumber', fileNumber]]) {
      if (uj === undefined || szamKulcs(uj) === szamKulcs(c && c[mezo])) continue;
      const masik = numberOwner(mezo, uj, c && c.id);
      if (masik) {
        throw new Error(`Ez a(z) ${SZAM_NEV[mezo]} már egy másik ügyé: ${String(uj).trim()} — ` +
                        `${ugyLeiras(masik)}. Minden ${SZAM_NEV[mezo]} csak egy ügyhöz tartozhat.`);
      }
    }
  }

  /** A meglévő adat ütközései: `[{ field, value, cases: [ügy, …] }]`. */
  function numberConflicts() {
    ensureLoaded();
    const out = [];
    for (const mezo of Object.keys(SZAM_NEV)) {
      const csoport = new Map();
      for (const c of cache.cases) {
        const k = szamKulcs(c[mezo]);
        if (!k) continue;
        if (!csoport.has(k)) csoport.set(k, []);
        csoport.get(k).push(c);
      }
      for (const lista of csoport.values()) {
        if (lista.length > 1) out.push({ field: mezo, label: SZAM_NEV[mezo], value: lista[0][mezo], cases: lista });
      }
    }
    return out;
  }

  /**
   * Új ügy. A határidő javaslata a típusból és a dolgozó adataiból jön
   * (kérelmeknél alapból 70 nap), de a hívó felülírhatja.
   */
  function create({ employeeId, type, purpose = null, dueAt, ehNumber = '', fileNumber = '',
                    note = '', openedAt = null,
                    triggerDate = null, batchId = null, kerelemId = null } = {}) {
    ensureLoaded();
    const indul = openedAt || today();
    const c = {
      id: newId(),
      employeeId,
      type,
      purpose: CaseTypes.needsPurpose(type) ? (purpose || null) : null,
      status: type ? CaseTypes.firstStatus(type) : 'elokeszites',
      ehNumber: String(ehNumber || '').trim(),
      fileNumber: String(fileNumber || '').trim(),
      openedAt: indul,
      triggerDate: triggerDate || null,
      dueAt: dueAt !== undefined && dueAt !== null
        ? dueAt
        : CaseTypes.suggestDueDate(type, triggerDate),
      closedAt: null,
      outcome: null,
      producedId: null,
      iratok: {},
      note: String(note || ''),
      batchId: batchId || null,
      ...(kerelemId ? { kerelemId } : {}),   // bejelentésnél: melyik kérelem döntése indította
      events: [],
      createdAt: nowIso(),
      updatedAt: nowIso(),
      updatedBy: currentUserName(),
    };

    const gondok = validate(c);
    if (gondok.length) throw new Error(gondok.join(' '));
    szamokEllenor(null, c);

    c.events.push(normalizeEvent({
      at: nowIso(), occurredAt: indul, status: c.status, note: 'Ügy megnyitva',
      user: c.updatedBy, ehNumber: c.ehNumber, fileNumber: c.fileNumber,
    }));

    hataridotIktatoszambol(c, indul);

    cache.cases.push(c);
    scheduleSave();
    emit();
    return c;
  }

  /**
   * Az ügy törzsadatainak módosítása (határidő, EH szám, iktatószám, megjegyzés,
   * kiváltó dátum).
   *
   * Ha a kiváltó dátum változik és a határidőt nem írták felül kézzel, a
   * határidő magától újraszámolódik – különben egy elgépelt költözési dátum
   * javítása után a határidő a régi, hibás értéken maradna.
   *
   * Ugyanez az EH számra és az iktatószámra is áll, csak ott az esemény-
   * pillanatképeken keresztül: minden bejegyzés eltárolja, mi volt a szám a
   * rögzítés pillanatában, és az idővonal EZT mutatja. Javítás után tehát a
   * mező már az új értéken állna, a képernyőn viszont továbbra is a régi
   * látszana – „mentettem, mégis megmaradt". Lásd `javitEsemenyeken`.
   */
  function update(id, { dueAt, ehNumber, fileNumber, note, type, triggerDate, purpose,
                        validUntil } = {}) {
    ensureLoaded();
    const c = get(id);
    if (!c) throw new Error('Nincs ilyen ügy.');
    const regiEh  = c.ehNumber;
    const regiIkt = c.fileNumber;

    const next = Object.assign({}, c);
    if (triggerDate !== undefined) {
      next.triggerDate = triggerDate || null;
      // A kezdő nap rögzítésekor (pl. megjött az iktatószám) magától
      // kiszámoljuk a határidőt – kivéve ha azt kézzel felülírták.
      if (dueAt === undefined) {
        next.dueAt = CaseTypes.suggestDueDate(next.type, next.triggerDate);
      }
    }
    if (dueAt !== undefined)      next.dueAt = dueAt || null;
    if (ehNumber !== undefined)   next.ehNumber = String(ehNumber || '').trim();
    if (fileNumber !== undefined) next.fileNumber = String(fileNumber || '').trim();
    if (note !== undefined)       next.note = String(note || '');
    if (purpose !== undefined)    next.purpose = purpose || null;
    if (validUntil !== undefined) next.validUntil = validUntil || null;
    if (type !== undefined && type !== c.type) {
      next.type = type;
      // Típusváltáskor a régi státusz értelmetlenné válhat
      if (!CaseTypes.statusesOf(type).some(s => s.key === next.status)) {
        next.status = CaseTypes.firstStatus(type);
      }
    }

    if (!CaseTypes.needsPurpose(next.type)) next.purpose = null;

    const gondok = validate(next);
    if (gondok.length) throw new Error(gondok.join(' '));
    szamokEllenor(c, { ehNumber, fileNumber });

    const regiLejarat = c.validUntil;
    Object.assign(c, next, { updatedAt: nowIso(), updatedBy: currentUserName() });
    if (c.validUntil && c.validUntil !== regiLejarat) lejaratADolgozohoz(c);
    javitEsemenyeken(c, 'ehNumber',   regiEh,  c.ehNumber);
    javitEsemenyeken(c, 'fileNumber', regiIkt, c.fileNumber);
    // Üresről felvitt iktatószám = most kaptuk meg. (Javításnál nem: ott a
    // kezdő nap nem változott.)
    if (!regiIkt) hataridotIktatoszambol(c, today());
    scheduleSave();
    emit();
    return c;
  }

  /**
   * Egy szám JAVÍTÁSA visszamenőleg hat az esemény-pillanatképekre, a
   * FELVITELE nem.
   *
   * A különbség nem formai. Ha egy elgépelt (vagy törölt) EH szám csak az ügy
   * mezőjében változna, az idővonalon örökre ott maradna a régi érték —
   * pontosan ez okozta a „töröltem, mentettem, mégis megmaradt" hibát. Ezért
   * a korábbi értéket hordozó bejegyzések követik a javítást.
   *
   * Üresről indulva viszont NEM írunk vissza: ott a szám tényleg később
   * keletkezett (megjött az iktatószám), és visszamenőleg odastemplizve azt
   * állítanánk, hogy már az ügy megnyitásakor is megvolt. Az ilyen „most
   * érkezett meg" eset amúgy is új bejegyzést kap a `setStatus`/`addEvent`-től.
   *
   * Az ELTÉRŐ régi értékű bejegyzésekhez sem nyúlunk: az valódi történeti adat
   * (két külön szám volt), nem elírás.
   */
  function javitEsemenyeken(c, mezo, regi, uj) {
    if (!regi || regi === uj) return;
    for (const e of c.events) if (e[mezo] === regi) e[mezo] = uj;
  }

  /**
   * Az iktatószám MEGJELENÉSE adja a határidő kezdő napját.
   *
   * A kérelmek `triggerLabel`-je maga mondja ki: „OIF érkeztetés napja
   * (iktatószám megkapása)". A kezdő napot viszont eddig KIZÁRÓLAG az Ügy
   * űrlap dátummezője írta – miközben az iktatószám jellemzően a státusz-
   * vagy eseményrögzítőben kerül fel („megjött az iktatószám"). Így a szám
   * bekerült, a `triggerDate` üres maradt, és a felület továbbra is azt kérte,
   * amit a felhasználó épp megadott: „nincs határidő – add meg: OIF érkeztetés
   * napja (iktatószám megkapása)".
   *
   * Ezért itt, egy helyen következtetjük ki, minden írási úton (`create`,
   * `update`, `setStatus`, `addEvent`) és a régi adatokon is (`migrate`).
   * A kezdő nap annak a bejegyzésnek a TÖRTÉNÉS-napja, amelyiken a szám
   * először felbukkan – ott áll, mikor kaptuk meg. Ha nincs ilyen bejegyzés
   * (az űrlapon vitték fel), a hívó adja a tartaléknapot.
   *
   * Csak hiányt pótol: ha van `triggerDate` vagy `dueAt`, nem nyúl hozzá —
   * a kézi felülírás erősebb. Bejelentésnél nem fut: ott a határidő a TÉNY
   * napjától (költözés, munkakezdés) megy, abból az iktatószám nem következik.
   */
  function hataridotIktatoszambol(c, tartalekNap) {
    if (c.triggerDate || c.dueAt || !c.fileNumber || isAdvisory(c)) return false;
    const e = c.events.find(x => x.fileNumber);
    c.triggerDate = (e && e.occurredAt) || tartalekNap || today();
    c.dueAt = CaseTypes.suggestDueDate(c.type, c.triggerDate);
    return !!c.dueAt;
  }


  /**
   * Státuszváltás – ez a fő művelet.
   *
   * Záró státuszba lépéshez KELL kimenetel: enélkül utólag nem lehetne
   * megmondani, hogy az ügy megadással vagy elutasítással zárult. A hatósági
   * ügyintézésnél pont ez a legfontosabb adat.
   */
  function setStatus(id, status, { note = '', outcome = null, validUntil = null,
                                   ehNumber, fileNumber, occurredAt = null } = {}) {
    ensureLoaded();
    const c = get(id);
    if (!c) throw new Error('Nincs ilyen ügy.');
    if (occurredAt && occurredAt > today()) {
      throw new Error('A történés napja nem lehet a jövőben.');
    }

    const megengedett = CaseTypes.statusesOf(c.type).map(s => s.key);
    if (!megengedett.includes(status)) {
      throw new Error(`A(z) „${status}” státusz nem tartozik ehhez az ügytípushoz.`);
    }

    const zaro = CaseTypes.isTerminal(c.type, status);
    if (zaro && !outcome) {
      throw new Error('Lezáráshoz meg kell adni a kimenetelt (megadva, elutasítva, megszüntetve…).');
    }
    if (outcome && !CaseTypes.isOutcome(outcome)) {
      throw new Error(`Ismeretlen kimenetel: ${outcome}.`);
    }
    szamokEllenor(c, { ehNumber, fileNumber });

    if (ehNumber !== undefined)   c.ehNumber = String(ehNumber || '').trim();
    if (fileNumber !== undefined) c.fileNumber = String(fileNumber || '').trim();

    c.status   = status;
    c.outcome  = zaro ? outcome : null;
    // A lezárás dátuma is a TÖRTÉNÉS napja: ha a döntés múlt héten érkezett,
    // az ügy akkor zárult le, nem ma.
    c.closedAt = zaro ? (occurredAt || today()) : null;
    c.updatedAt = nowIso();
    c.updatedBy = currentUserName();
    if (zaro && outcome === 'megadva' && validUntil) {
      c.validUntil = validUntil;
      lejaratADolgozohoz(c);
    }

    c.events.push(normalizeEvent({
      at: nowIso(), occurredAt, status, outcome: c.outcome, note,
      user: c.updatedBy, ehNumber: c.ehNumber, fileNumber: c.fileNumber,
    }));
    hataridotIktatoszambol(c, occurredAt);

    scheduleSave();
    emit();
    return c;
  }

  /** Esemény rögzítése státuszváltás nélkül (pl. „telefonon érdeklődtem"). */
  function addEvent(id, { note = '', ehNumber, fileNumber, occurredAt = null } = {}) {
    ensureLoaded();
    const c = get(id);
    if (!c) throw new Error('Nincs ilyen ügy.');
    if (!String(note).trim() && ehNumber === undefined && fileNumber === undefined) {
      throw new Error('Üres eseményt nem rögzítünk.');
    }
    if (occurredAt && occurredAt > today()) {
      throw new Error('A történés napja nem lehet a jövőben.');
    }
    szamokEllenor(c, { ehNumber, fileNumber });
    if (ehNumber !== undefined)   c.ehNumber = String(ehNumber || '').trim();
    if (fileNumber !== undefined) c.fileNumber = String(fileNumber || '').trim();

    c.events.push(normalizeEvent({
      at: nowIso(), occurredAt, status: c.status, note,
      user: currentUserName(), ehNumber: c.ehNumber, fileNumber: c.fileNumber,
    }));
    hataridotIktatoszambol(c, occurredAt);
    c.updatedAt = nowIso();
    c.updatedBy = currentUserName();
    scheduleSave();
    emit();
    return c;
  }

  /**
   * Az ügy állapota mindig az UTOLSÓ státuszos bejegyzésből következik.
   * Bejegyzés-javítás után ezt újra kell képezni, különben az ügy a hibás
   * státuszon ragadna: a felhasználó kijavítja az idővonalat, a kártya mégis
   * a régit mutatja.
   */
  function ujraszamolAllapot(c) {
    const utolso = c.events.slice().reverse().find(e => e.status);
    if (!utolso) return;
    const zaro = CaseTypes.isTerminal(c.type, utolso.status);
    c.status   = utolso.status;
    c.outcome  = zaro ? (utolso.outcome || null) : null;
    c.closedAt = zaro ? utolso.occurredAt : null;
  }

  /**
   * Meglévő bejegyzés javítása – elgépelt dátum, megjegyzés vagy ROSSZ STÁTUSZ.
   *
   * A státusz azért javítható, mert a leggyakoribb elírás épp ez: a
   * legördülőből egy sorral feljebb/lejjebb választani (hiánypótlás vs.
   * elbírálás alatt) pillanat műve, és eddig nem volt rá visszaút — új
   * bejegyzést kellett rögzíteni, amitől az idővonal hazudott.
   *
   * A rögzítés ideje (`at`) és a rögzítő szándékosan NEM módosítható: az az
   * audit-nyom. Csak azt írjuk át, amit a felhasználó eredetileg is megadott.
   */
  function updateEvent(id, index, { occurredAt, note, status, outcome } = {}) {
    ensureLoaded();
    const c = get(id);
    if (!c) throw new Error('Nincs ilyen ügy.');
    const e = c.events[index];
    if (!e) throw new Error('Nincs ilyen bejegyzés.');

    // Előbb minden ellenőrzés, csak utána írunk: félig javított bejegyzés ne
    // maradjon a naplóban, ha pl. a kimenetel hiányzik.
    let ujStatus = null, ujKimenetel = null;
    if (status !== undefined || outcome !== undefined) {
      if (!e.status) {
        throw new Error('Ez a bejegyzés nem státuszváltás, a státusza nem módosítható.');
      }
      ujStatus = status === undefined ? e.status : String(status);
      if (!CaseTypes.statusesOf(c.type).some(s => s.key === ujStatus)) {
        throw new Error(`A(z) „${ujStatus}” státusz nem tartozik ehhez az ügytípushoz.`);
      }
      const zaro = CaseTypes.isTerminal(c.type, ujStatus);
      ujKimenetel = zaro ? ((outcome === undefined ? e.outcome : outcome) || null) : null;
      if (zaro && !ujKimenetel) {
        throw new Error('Lezáráshoz meg kell adni a kimenetelt (megadva, elutasítva, megszüntetve…).');
      }
      if (ujKimenetel && !CaseTypes.isOutcome(ujKimenetel)) {
        throw new Error(`Ismeretlen kimenetel: ${ujKimenetel}.`);
      }
    }

    if (occurredAt !== undefined) {
      const nap = String(occurredAt || '').slice(0, 10);
      if (!nap) throw new Error('A történés napja nem lehet üres.');
      if (nap > today()) throw new Error('A történés napja nem lehet a jövőben.');
      e.occurredAt = nap;
    }
    if (note !== undefined) e.note = String(note || '');
    if (ujStatus) { e.status = ujStatus; e.outcome = ujKimenetel; }

    // A dátum- és a státuszjavítás is hathat az ügy állapotára (a lezáró
    // bejegyzés napja = a lezárás napja), ezért egy helyen képezzük újra.
    ujraszamolAllapot(c);

    c.updatedAt = nowIso();
    c.updatedBy = currentUserName();
    scheduleSave();
    emit();
    return c;
  }

  /**
   * A lezárt ügy által hozott azonosító rögzítése.
   *
   * Itt zárul be a kör az azonosító-történettel: az új engedélyszám bekerül a
   * dolgozóhoz (a régi automatikusan lezárul), az ügy pedig megjegyzi, hogy ő
   * hozta. Így utólag megválaszolható, melyik kérelemből származik egy szám.
   */
  function recordProducedIdentifier(id, { type, value, validFrom = null,
                                          expiresAt = null } = {}) {
    ensureLoaded();
    const c = get(id);
    if (!c) throw new Error('Nincs ilyen ügy.');
    const ertek = String(value || '').trim();
    if (!ertek) throw new Error('Az azonosító értéke nem lehet üres.');

    const tipus = type || (CaseTypes.byKey(c.type) || {}).producesIdentifier;
    if (!tipus) throw new Error('Ez az ügytípus nem hoz azonosítót.');
    // A lejárat alapból a határozatból rögzített érvényesség; ha a kártyán más
    // áll, a beírt érték nyer (azt látjuk a kezünkben).
    expiresAt = expiresAt || c.validUntil || null;

    EmployeeRepo.addIdentifier(c.employeeId, {
      type: tipus, value: ertek, validFrom: validFrom || today(),
      validTo: expiresAt || null, current: true,
    }, { source: 'ugy' });

    // Az ÚJ engedély lejárata a dolgozó adatai közé is bekerül – enélkül a
    // következő meghosszabbítás benyújtási ablaka a RÉGI, már lejárt engedély
    // dátumából számolna, és azonnal „lekésve" állapotot mutatna.
    if (expiresAt && EXPIRY_FIELD_MAP[tipus]) {
      EmployeeRepo.update(c.employeeId, {
        fields: { [EXPIRY_FIELD_MAP[tipus]]: expiresAt },
        source: 'ugy',
      });
    }

    c.producedId = { type: tipus, value: ertek, expiresAt: expiresAt || null };
    c.teendok    = Object.assign({}, c.teendok, { okmany: validFrom || today() });
    c.updatedAt  = nowIso();
    c.updatedBy  = currentUserName();
    // Státusz nélküli feljegyzés: ha a záró státuszt hordozná kimenetel nélkül,
    // egy későbbi bejegyzés-javítás (ujraszamolAllapot) ebből olvasná vissza
    // az állapotot, és a lezárt ügy elvesztené a kimenetelét.
    c.events.push(normalizeEvent({
      at: nowIso(), occurredAt: validFrom || today(), status: '',
      note: `Új azonosító rögzítve: ${ertek}` + (expiresAt ? ` (érvényes: ${expiresAt})` : ''),
      user: c.updatedBy, ehNumber: c.ehNumber, fileNumber: c.fileNumber,
    }));
    scheduleSave();
    emit();
    return c;
  }

  /** Az engedélyezett ügy új lejárata a dolgozó adatai közé is: ebből számol a
   *  következő meghosszabbítás ablaka és az új hónapmappa. */
  function lejaratADolgozohoz(c) {
    const mezo = EXPIRY_FIELD_MAP[(CaseTypes.byKey(c.type) || {}).producesIdentifier];
    if (mezo && c.validUntil) {
      EmployeeRepo.update(c.employeeId, { fields: { [mezo]: c.validUntil }, source: 'ugy' });
    }
  }

  // ── Az engedélyezés utáni teendők (plans/TERV-kimenet-es-ugyek.md 6.2) ────
  // ponytail: fix lista; ha az eljárás változik, ez a tömb változik. Az `okmany`
  // nem pipálható: a sorozatszám rögzítése teszi késszé.
  // A `rovid` a Teendők lista sorába (ott a teljes címke nem fér ki).
  const TEENDOK = [
    { key: 'bejelentes', rovid: 'bejelentés', label: 'Munkaviszony megkezdésének bejelentése beküldve', napok: 5 },
    { key: 'sap',        rovid: 'SAP-ticket', label: 'SAP-ticket leadva a back office-nak' },
    { key: 'okmany',     rovid: 'okmány',     label: 'Okmány megérkezett, sorozatszám rögzítve' },
    { key: 'masolat',    rovid: 'másolat',    label: 'Másolat a digitális és a fizikai személyi anyagban' },
    { key: 'taj',        rovid: 'TAJ',        label: 'TAJ-hosszabbítás intézve' },
  ];

  /** Engedélyezett, azonosítót hozó kérelem — csak ennek vannak teendői. */
  function engedelyezett(c) {
    const t = CaseTypes.byKey(c.type);
    return !!(c && c.closedAt && c.outcome === 'megadva' && t && t.kind === 'kerelem' && t.producesIdentifier);
  }

  /** → [{ key, rovid, label, kesz (nap | null), hatarido (nap | null) }], vagy null */
  function teendok(c) {
    if (!engedelyezett(c)) return null;
    return TEENDOK.map(t => ({
      key: t.key, rovid: t.rovid, label: t.label,
      kesz: (c.teendok || {})[t.key] || null,
      hatarido: t.napok ? CaseTypes.isoDate(new Date(Date.parse(c.closedAt) + t.napok * 86400000)) : null,
    }));
  }

  function nyitottTeendok(c) {
    const l = teendok(c);
    return l ? l.filter(t => !t.kesz).length : 0;
  }

  /**
   * Az engedélyezés utáni munkaviszony-bejelentés ügye: ami ebből a kérelemből
   * indult (`kerelemId`), vagy — kézzel nyitott, kötés nélküli ügynél — a
   * dolgozó döntés napján vagy utána nyitott bejelentése.
   */
  function bejelentesUgye(c) {
    const nap = String(c.closedAt || '').slice(0, 10);
    return forEmployee(c.employeeId).find(x => x.type === 'munkaviszony_bejelentes' &&
      (x.kerelemId ? x.kerelemId === c.id : String(x.openedAt).slice(0, 10) >= nap)) || null;
  }

  /**
   * A bejelentés indítása az engedélyezett kérelemből, kérdés nélkül: a
   * határidő a döntés kiadásától fut (kezdő nap = a döntés napja, +5 nap), a
   * foglalkoztatás kezdete a kérelem SAP-adataiból jön (`c.sap.belepes`), az
   * iktatószám a kérelemé marad — a bejelentés nem kap újat. Ha már van, azt adja.
   */
  function bejelentesInditasa(kerelemId) {
    const c = get(kerelemId);
    if (!c || !engedelyezett(c)) throw new Error('Bejelentés csak engedélyezett kérelemből indítható.');
    return bejelentesUgye(c) || create({
      employeeId: c.employeeId, type: 'munkaviszony_bejelentes',
      triggerDate: String(c.closedAt).slice(0, 10), kerelemId: c.id,
    });
  }

  /**
   * A SAP-táblázat párbeszédében megadott Kilépés / Új belépés ügyenként a
   * kérelemre (`c.sap`): a párbeszéd legközelebb ezekkel nyílik, és a
   * munkaviszony-bejelentés innen veszi a foglalkoztatás kezdetét.
   * tetelek: [{ id, kilepes, belepes }] — egy mentés, egy változás-jelzés.
   */
  function setSap(tetelek) {
    ensureLoaded();
    const nap = v => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : null);
    for (const { id, kilepes, belepes } of tetelek) {
      const c = get(id);
      if (!c || !engedelyezett(c)) continue;
      c.sap = { kilepes: nap(kilepes), belepes: nap(belepes) };
      c.updatedAt = nowIso();
      c.updatedBy = currentUserName();
    }
    scheduleSave();
    emit();
  }

  /** Van-e lejárt határidejű, el nem végzett teendő? (a munkaviszony-bejelentés) */
  function teendoLejart(c, ma = null) {
    const l = teendok(c);
    const m = ma || today();
    return !!l && l.some(t => !t.kesz && t.hatarido && t.hatarido < m);
  }

  function setTeendo(id, key, kesz) {
    ensureLoaded();
    const c = get(id);
    if (!c) throw new Error('Nincs ilyen ügy.');
    const t = TEENDOK.find(x => x.key === key);
    if (!t) throw new Error(`Ismeretlen teendő: ${key}.`);
    if (key === 'okmany') throw new Error('Ez a sorozatszám rögzítésével lesz kész.');
    if (!engedelyezett(c)) throw new Error('Teendő csak engedélyezett ügynél van.');
    c.teendok = Object.assign({}, c.teendok);
    if (kesz) c.teendok[key] = today(); else delete c.teendok[key];
    c.updatedAt = nowIso();
    c.updatedBy = currentUserName();
    c.events.push(normalizeEvent({
      at: nowIso(), status: '', note: `${kesz ? 'Kész' : 'Visszavonva'}: ${t.label}`,
      user: c.updatedBy, ehNumber: c.ehNumber, fileNumber: c.fileNumber,
    }));
    scheduleSave();
    emit();
    return c;
  }

  /**
   * A következő ügy előjegyzése a most lezárult alapján.
   *
   * A meghosszabbítás nem egyszeri esemény, hanem ciklus: amint megvan az új
   * engedély, azonnal ismert, mikor nyílik a következő benyújtási ablak.
   * Ezt egy kattintással láncba fűzzük, hogy ne kelljen évek múlva emlékezni rá.
   *
   * Az új ügy `openedAt`-je a következő ablak legkorábbi napja – nem a mai –,
   * mert az ügy valójában akkor kezdődik.
   */
  function openNextCase(id, { type = 'rp_hosszabbitas' } = {}) {
    ensureLoaded();
    const c = get(id);
    if (!c) throw new Error('Nincs ilyen ügy.');

    const mezok = (EmployeeRepo.get(c.employeeId) || {}).fields || {};
    const ablak = CaseTypes.submissionWindow(type, mezok);
    if (!ablak) {
      throw new Error('Nem ismert az új engedély lejárata – előbb rögzítsd azt.');
    }

    const uj = create({
      employeeId: c.employeeId,
      type,
      purpose: c.purpose,
      openedAt: ablak.earliest,
      note: `Előjegyezve a(z) ${CaseTypes.label(c.type)} lezárása után.`,
    });
    return uj;
  }

  /**
   * Napi összefoglaló – ez kerül a fül címkéjére.
   *
   * Csak a lejárt ügyek számítanak jelzésnek: ha minden számot kiírnánk, a
   * jelzés zajjá válna, és pár nap alatt megszoknánk, hogy mindig ott van.
   * A `lejart` a mi mulasztásunk: a hatóság csúszása (letelt a 70 napos
   * ügyintézési határidő, lásd `authorityDelay`) nem számít bele (átnézés 21.).
   */
  function summary(ma = null) {
    ensureLoaded();
    let lejart = 0, surgos = 0, nyitott = 0;
    for (const c of cache.cases) {
      const s = urgency(c, ma);
      if (s === 'lejart' && !authorityDelay(c, ma)) lejart++;
      if (s === 'surgos')  surgos++;
      if (s !== 'lezart')  nyitott++;
    }
    return { lejart, surgos, nyitott };
  }

  /** Van-e már előjegyezve következő ügy ehhez a dolgozóhoz? */
  /** Egy tömeges köteg ügyei (azonos `batchId`). */
  function batch(batchId) {
    ensureLoaded();
    return batchId ? cache.cases.filter(c => c.batchId === batchId) : [];
  }

  function hasOpenCaseOfType(employeeId, type) {
    ensureLoaded();
    return cache.cases.some(c => c.employeeId === employeeId && c.type === type && !c.closedAt);
  }

  function destroy(id) {
    ensureLoaded();
    const i = cache.cases.findIndex(c => c.id === id);
    if (i === -1) return false;
    cache.cases.splice(i, 1);
    scheduleSave();
    emit();
    return true;
  }

  /**
   * Visszavonás (D3, HUD): az ügy egy korábbi másolatát teszi vissza. A hívó
   * a művelet ELŐTT vett másolatot adja (`JSON.parse(JSON.stringify(get(id)))`).
   * Csak az ügyet állítja vissza — a dolgozóra átírt adatot (lejárat) a hívó
   * írja vissza (cases-view, lepesRogzit).
   */
  function restore(masolat) {
    ensureLoaded();
    const i = cache.cases.findIndex(c => c.id === masolat.id);
    if (i === -1) throw new Error('Az ügy közben törlődött.');
    cache.cases[i] = JSON.parse(JSON.stringify(masolat));
    scheduleSave();
    emit();
    return cache.cases[i];
  }

  /**
   * Elkészült irat feljegyzése a dolgozó minden nyitott ügyén, amelynek a
   * sablonlistájában szerepel. → hány ügyre került fel
   */
  function iratKesz(employeeId, sablon, ut = '') {
    ensureLoaded();
    let db = 0;
    for (const c of cache.cases) {
      if (c.employeeId !== employeeId || c.closedAt) continue;
      if (!CaseTypes.templatesFor(c.type, c.purpose).includes(sablon)) continue;
      c.iratok = Object.assign({}, c.iratok, { [sablon]: nowIso() });
      if (ut) c.iratUt = Object.assign({}, c.iratUt, { [sablon]: ut });
      db++;
    }
    if (db) { scheduleSave(); emit(); }
    return db;
  }

  /** Az ügy sablonlistájából, ami még nem készült el. */
  function hianyzoIratok(c) {
    return CaseTypes.templatesFor(c.type, c.purpose).filter(n => !(c.iratok || {})[n]);
  }

  /** Egy dolgozó törlésekor az ügyei is mennek – ne maradjanak árván. */
  function destroyForEmployee(employeeId) {
    ensureLoaded();
    const elotte = cache.cases.length;
    cache.cases = cache.cases.filter(c => c.employeeId !== employeeId);
    const torolt = elotte - cache.cases.length;
    if (torolt) { scheduleSave(); emit(); }
    return torolt;
  }

  /**
   * Javaslat: kinek jár le hamarosan az engedélye anélkül, hogy nyitott
   * meghosszabbítási ügye lenne. Nem hoz létre semmit – felvet.
   */
  function suggestRenewals(employees, { belul = 30, ma = null } = {}) {
    ensureLoaded();
    const most = ma ? new Date(ma) : new Date();
    const out = [];
    for (const emp of employees) {
      const lejar = emp.fields && emp.fields.expiration_of_rp;
      if (!lejar) continue;
      const d = new Date(lejar);
      if (isNaN(d.getTime())) continue;
      const nap = Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) -
                              Date.UTC(most.getFullYear(), most.getMonth(), most.getDate())) / 86400000);
      if (nap > belul) continue;
      const vanNyitott = cache.cases.some(c =>
        c.employeeId === emp.id && !c.closedAt && c.type === 'rp_hosszabbitas');
      if (!vanNyitott) out.push({ employee: emp, expiresAt: lejar, daysLeft: nap });
    }
    return out.sort((a, b) => a.daysLeft - b.daysLeft);
  }

  // ── Tároló háttér ──────────────────────────────────────────────────────────

  function useBackend(b) { backend = b; cache = null; }
  function hasBackend()  { return !!backend; }
  function onChange(fn)  { listeners.add(fn); return () => listeners.delete(fn); }

  function createFileBackend(dirHandle, opts = {}) {
    return EmployeeRepo.createFileBackend(dirHandle,
      Object.assign({ filename: 'docgen-cases.json' }, opts));
  }

  /** Tartalék háttér, ha nincs kiválasztott adatmappa (ez az indulási alapeset). */
  function createIdbBackend(key = 'cases') {
    return {
      describe: () => 'böngésző tároló (IndexedDB)',
      async load() {
        try { return (await FsService.loadHandle('db_' + key)) || null; }
        catch { return null; }
      },
      async save(data) {
        await FsService.saveHandle('db_' + key, JSON.parse(JSON.stringify(data)));
      },
    };
  }

  function createMemoryBackend(initial = null) {
    let store = initial;
    return {
      describe: () => 'memória',
      async load() { return store ? JSON.parse(JSON.stringify(store)) : null; },
      async save(data) { store = JSON.parse(JSON.stringify(data)); },
      _peek: () => store,
    };
  }

  return {
    useBackend, hasBackend, onChange, createFileBackend, createIdbBackend, createMemoryBackend,
    onSaveError: (fn) => { saveErrorListeners.add(fn); return () => saveErrorListeners.delete(fn); },
    onSaveState: (fn) => { saveStateListeners.add(fn); return () => saveStateListeners.delete(fn); },
    load, save, scheduleSave, flush,
    all, get, forEmployee, isOpen, daysLeft, urgency, isAdvisory, deadlineText, allapotSzoveg,
    openCases, search,
    docIdentifiers, docTags, DOC_TAGS, numberOwner, numberConflicts,
    timeline, submissionStatus, authorityDelay,
    create, update, setStatus, addEvent, updateEvent, recordProducedIdentifier,
    teendok, nyitottTeendok, teendoLejart, setTeendo, bejelentesUgye, bejelentesInditasa, setSap,
    openNextCase, hasOpenCaseOfType, batch, newId, isBackdated, summary, EXPIRY_FIELD_MAP,
    destroy, destroyForEmployee, suggestRenewals, restore, iratKesz, hianyzoIratok,
    _validate: validate,
  };
})();
