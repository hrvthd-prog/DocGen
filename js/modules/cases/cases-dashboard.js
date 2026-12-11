'use strict';

/**
 * Ügyek — áttekintő.
 *
 * Az Ügyek fül részletező panelje eddig üresen állt, amíg valaki ki nem
 * választott egy ügyet. Ez tölti ki: az a nézet, ami reggel megnyitva
 * megmondja, mi a teendő.
 *
 * ── A vezérelv ────────────────────────────────────────────────────────────
 * A legfontosabb, amit egy ilyen felület mutathat, az az ügy, ami MÉG NINCS.
 * A lejárt ügy már látszik: piros pötty a fül címkéjén, saját szűrő a listán,
 * ott van a sorban. A nem létező ügy viszont láthatatlan, egészen addig, amíg
 * baj nem lesz belőle — ezért áll az első blokkban.
 *
 * Minden elemnek van kattintása és következő lépése. Ami csak számot mutat,
 * azt két hét után senki nem nézi.
 *
 * A számítás (`adatok`) szándékosan külön van a megjelenítéstől: a felületet
 * böngésző nélkül nem lehet mérni, a számokat viszont igen — lásd
 * test/cases-dashboard.test.js.
 */
const CasesDashboard = (() => {

  /**
   * Meddig előre nézünk a hiányzó ügyeknél?
   *
   * 90 nap — mert a benyújtási ablak pontosan ennyivel a lejárat előtt nyílik
   * (`SUBMISSION_WINDOW_DEFAULT.earliestDays: -90`). Ennél korábban felvetni
   * zaj: még beadni sem lehetne. A szám tehát nem ízlés kérdése, hanem a
   * jogszabályi ablaké — ha az változik, a case-types.js-ből kell követni.
   */
  const HORIZONT = 90;

  /**
   * A benyújtási ablak fázisai, amikhez TEENDŐ tartozik.
   * A `korai` kimarad: ott épp az a helyes, ha nem csinálunk semmit.
   */
  const SURGETO_FAZIS = ['siess', 'lekesve'];

  /**
   * A nyitott ügyek állapot szerinti bontásának címkéi.
   *
   * Miért saját címke, és nem `CaseTypes.statusLabel`? Ugyanaz a státuszkulcs
   * ügytípusonként más szót kap („Beadva" kérelemnél, „Benyújtva"
   * bejelentésnél), a bontás viszont típusokon ÁT csoportosít. Egy csoportnak
   * egy neve lehet — ezért a közös szó. Ismeretlen kulcsnál marad a típus
   * saját címkéje.
   */
  const ALLAPOT_CIMKE = {
    elokeszites: 'Előkészítés',
    beadva:      'Beadva',
    hianypotlas: 'Hiánypótlás',
    elbiralas:   'Elbírálás alatt',
  };
  const ALLAPOT_SORREND = Object.keys(ALLAPOT_CIMKE);

  /**
   * Nyitott ügyek állapot szerint, és azon belül: hol hiányzik még az
   * azonosító.
   *
   * „Nyitott" önmagában semmit nem mond arról, hogy hol tart az ügy. Ez a
   * bontás az, ami megmondja: még nálunk van, vagy már a hatóságnál — és ha
   * már beadtuk, megjött-e az iktatószám. Előkészítés alatt az azonosító
   * hiánya nem hiány, ott még nem is lehetne meg; ezért ott nem számoljuk.
   */
  function allapotBontas(ugyek = null) {
    const lista = ugyek || CaseRepo.openCases();
    const map = new Map();
    for (const c of lista) {
      const kulcs = c.status || 'elokeszites';
      if (!map.has(kulcs)) {
        map.set(kulcs, {
          key: kulcs,
          label: ALLAPOT_CIMKE[kulcs] || CaseTypes.statusLabel(c.type, kulcs) || kulcs,
          db: 0, iktatoNelkul: 0, ehNelkul: 0,
        });
      }
      const a = map.get(kulcs);
      a.db++;
      if (kulcs !== 'elokeszites') {
        if (!c.fileNumber) a.iktatoNelkul++;
        if (!c.ehNumber)   a.ehNelkul++;
      }
    }
    const rang = k => {
      const i = ALLAPOT_SORREND.indexOf(k);
      return i === -1 ? ALLAPOT_SORREND.length : i;
    };
    return [...map.values()].sort((a, b) =>
      rang(a.key) - rang(b.key) || a.label.localeCompare(b.label, 'hu'));
  }

  let ctx = null;
  function init(context) { ctx = context; }

  // ── Számítás ───────────────────────────────────────────────────────────────

  /**
   * Minden szám és lista, amit az áttekintő mutat.
   * `ma` csak a teszteknek — élesben a mai nap.
   */
  function adatok({ ma = null } = {}) {
    const ugyek = CaseRepo.openCases(ma);

    let dolgozok = [];
    try { dolgozok = EmployeeRepo.all(); } catch { dolgozok = []; }

    // 1. Hiányzó ügyek: lejáró engedély nyitott meghosszabbítás nélkül. Akinél
    //    jelölve van, hogy NEM hosszabbítjuk (Nyilvántartás), az nem teendő.
    let hianyzo = [];
    try {
      hianyzo = CaseRepo.suggestRenewals(dolgozok.filter(e => !e.noRenewal),
                                         { belul: HORIZONT, ma });
    } catch { hianyzo = []; }

    // 1/b. A K2-döntések teendői (TERV-hosszabbitasi-dontesek.md 3.8). Akiről a
    //      K2 már döntött, az nem „hiányzó ügy”: az Igen külön blokkban
    //      indítható (a horizonttól függetlenül), a Nem átvételre vár.
    let k2 = { indithato: [], atvetel: [], visszavetel: [], visszavonas: [] };
    if (typeof Hosszabbitas !== 'undefined') {
      try { k2 = Hosszabbitas.teendok(ma || undefined); } catch { /* marad üres */ }
    }
    const dontott = new Set([...k2.indithato, ...k2.atvetel, ...k2.visszavetel]
      .map(a => a.emp.id));
    hianyzo = hianyzo.filter(j => !dontott.has(j.employee.id));

    // 2. Benyújtási ablak a nyitott ügyeken.
    const ablak = { korai: [], idealis: [], siess: [], lekesve: [] };
    const vanAblaka = new Set();
    for (const c of ugyek) {
      let st = null;
      try { st = CaseRepo.submissionStatus(c, mezok(c.employeeId), ma); } catch { st = null; }
      if (!st) continue;
      vanAblaka.add(c.id);
      if (st.done || !ablak[st.phase]) continue;
      ablak[st.phase].push({ ugy: c, allapot: st });
    }

    // 3. Amit semmi nem időzít.
    //
    //    Határidő híján a `daysLeft` null-t ad, az `urgency` ezért mindig
    //    'nyitott' — az ilyen ügy sosem pirosodik ki magától.
    //
    //    DE: a meghosszabbításnak jellemzően nincs is `dueAt`-je, viszont van
    //    benyújtási ablaka, ami pontosan megmondja, mikor kell cselekedni.
    //    Azt a fenti blokk mutatja, tehát ide nem való — kétszer jelentenénk
    //    ugyanazt. Ide csak az kerül, amit SEM határidő, SEM ablak nem időzít.
    const hataridoNelkul = ugyek.filter(c => !c.dueAt && !vanAblaka.has(c.id));

    // 4. A hatóság csúszása: letelt a 70 napos ügyintézési határidő, döntés
    //    viszont nincs. Ez más tétel, mint a mi mulasztásunk — a teendő itt
    //    nem beadás, hanem sürgetés, és erre hivatkozni is lehet.
    const csuszas = ugyek
      .map(c => ({ ugy: c, nap: CaseRepo.authorityDelay(c, ma) }))
      .filter(x => x.nap)
      .sort((a, b) => b.nap - a.nap);

    // 5. Beadott ügy azonosító nélkül — NEVESÍTVE.
    //
    //    Eddig csak egy szám állt az állapot-csempén („5 iktatószám nélkül"),
    //    amiből nem derült ki, kinél és mi hiányzik — így azt sem lehetett
    //    ellenőrizni, hogy a program érzékelte-e a felvitt számot. A sor
    //    kiírja azt is, ami MEGVAN, tehát egy pillantással látszik, melyik
    //    mezőbe került a szám.
    // Munkaviszony-bejelentéshez az Enter Hungary nem ad iktatószámot (2026-12-09)
    const iktHianyzik = c => !c.fileNumber && (typeof CaseTypes === 'undefined' || CaseTypes.hasFileNumber(c.type));
    const azonositoHiany = ugyek
      .filter(c => (c.status || 'elokeszites') !== 'elokeszites' && (iktHianyzik(c) || !c.ehNumber))
      .map(c => ({
        ugy: c,
        hianyzik: [!c.ehNumber ? 'EH szám' : '', iktHianyzik(c) ? 'iktatószám' : ''].filter(Boolean),
        megvan:   [c.ehNumber ? `EH ${c.ehNumber}` : '',
                   c.fileNumber ? `ikt. ${c.fileNumber}` : ''].filter(Boolean),
      }));

    // 6. Ütköző EH szám / iktatószám (TERV-esemenyek.md 10.). Íráskor a tároló
    //    már tilt; ez a régi adatban maradtakat mutatja — a lezárt ügyekét is.
    let utkozes = [];
    try { utkozes = CaseRepo.numberConflicts(); } catch { utkozes = []; }

    // 7. Vezető nélküli aktív dolgozók (TERV-fiokok.md 10.3 V7). Tájékoztató, nem
    //    teendő; és csak ha van egyáltalán vezetői fiók — vezetőket nem használó
    //    telepítésen ez minden dolgozót felsorolna.
    let vezetoNelkul = [];
    try { if (Leaders.candidates().length) vezetoNelkul = Leaders.orphans(); }
    catch { vezetoNelkul = []; }

    // 8. Az engedélyezés utáni teendők (átnézés 3.): a lezárt, engedélyezett
    //    kérelmek nyitott tételei, a határidő nélküliek is. `hat`: a határidős
    //    tétel (a munkaviszony-bejelentés), ha még nyitott; `napok`: hány nap van hátra.
    let utoTeendok = [];
    try {
      utoTeendok = CaseRepo.all()
        .map(c => ({ ugy: c, nyitott: (CaseRepo.teendok(c) || []).filter(t => !t.kesz) }))
        .filter(x => x.nyitott.length)
        .map(x => {
          const hat = x.nyitott.find(t => t.hatarido) || null;
          return Object.assign(x, { hat, napok: hat ? CaseRepo.daysLeft({ dueAt: hat.hatarido }, ma) : null });
        })
        .sort((a, b) => (a.napok ?? Infinity) - (b.napok ?? Infinity));
    } catch { utoTeendok = []; }

    let szamok = { lejart: 0, surgos: 0, nyitott: 0 };
    try { szamok = CaseRepo.summary(ma); } catch { /* marad a nulla */ }

    // A „Most” csoport: lejárt vagy ezen a héten lejáró nyitott ügyek. A hatóság
    // csúszása nem a mi mulasztásunk: az csak a 4. blokkban szerepel (átnézés 21.).
    const surgosUgyek = ugyek
      .filter(c => !CaseRepo.authorityDelay(c, ma))
      .map(c => ({ c, napok: CaseRepo.daysLeft(c, ma) }))
      .filter(x => ['lejart', 'het'].includes(surgosseg(x.napok)))
      .sort((a, b) => a.napok - b.napok);

    return {
      szamok,
      surgosUgyek,
      allapotok: allapotBontas(ugyek),
      hianyzo,
      ablak,
      surgetoAblak: SURGETO_FAZIS.flatMap(f => ablak[f]),
      hataridoNelkul,
      csuszas,
      azonositoHiany,
      utkozes,
      vezetoNelkul,
      utoTeendok,
      k2,
      ugyekSzama: ugyek.length,
      // Van-e egyáltalán teendő? Ebből lesz a „minden rendben" állapot.
      vanTeendo: !!(szamok.lejart || hianyzo.length || csuszas.length || utkozes.length ||
                    SURGETO_FAZIS.some(f => ablak[f].length) || hataridoNelkul.length ||
                    utoTeendok.length || Object.values(k2).some(l => l.length)),
    };
  }

  function mezok(employeeId) {
    try { return (EmployeeRepo.get(employeeId) || {}).fields || {}; } catch { return {}; }
  }

  function nev(employeeId) {
    return ctx && ctx.dolgozoNeve ? ctx.dolgozoNeve(employeeId) : '';
  }

  // ── Teendők lista (TERV-ux-d-asztali.md D3) ────────────────────────────────

  /**
   * Sürgősségi csoport a hátralévő napok szerint (A5a). `null` = nincs
   * határidő → tájékoztató.
   * @returns {'lejart'|'het'|'kesobb'|'info'}
   */
  function surgosseg(napok) {
    if (napok == null || Number.isNaN(napok)) return 'info';
    if (napok < 0) return 'lejart';
    if (napok <= 7) return 'het';
    return 'kesobb';
  }

  /** Rövid napszöveg a sor jobb oldalára. */
  function napRovid(n) {
    if (n == null) return '';
    if (n < 0) return `${-n} napja lejárt`;
    return n === 0 ? 'ma' : `${n} nap`;
  }
  const napCls = (n, kozel = 7) => n == null ? '' : n < 0 ? 'late' : n <= kozel ? 'soon' : '';
  /** Ez alatt a lejáró engedély már csak vis maiorral adható be (a benyújtási ablak a típusból). */
  const visMaior = () => { try { return Hosszabbitas.hatarok().utolso - 1; } catch { return 44; } };

  /** A csoportok sorrendje és címe: előbb ami ég, a végén a tájékoztató. */
  const CSOPORT = ['Ütköző számok', 'Lejárt határidő', 'Ezen a héten', 'K2-döntés — teendő',
    'Indítható — a K2 jóváhagyta', 'Nincs még ügye', 'Engedélyezés utáni teendő', 'A hatóság csúszik',
    'Benyújtási ablak', 'Azonosító hiányzik', 'Határidő nélkül', 'Vezető nélkül'];

  /**
   * Az áttekintő blokkjai egy listában (a Teendők nézet sorai). Tiszta: az
   * `adatok()` eredményéből dolgozik. Egy ügy több csoportban is lehet (pl.
   * lejárt ÉS azonosító hiányzik) — a sor azonosítója ezért csoport + ügy.
   * → [{ id, csop, csopCim, nev, jobb, jobbCls, al, fajta, caseId?, empId?, ok? }]
   *   fajta: ugy | uj | k2start | k2nr | k2nroff | vez; `ok`: miért van itt (az akta mondja)
   */
  function teendoLista(d) {
    const out = [], volt = new Map();
    // Egy ügy egy csoporton belül is kétszer lehet (az EH-szám ÉS az iktatószám ütközik): a
    // második sor azonosítója sorszámot kap, különben a nyílbillentyű körbe járna (átnézés 28.).
    const tesz = (csop, x) => {
      const id = `${csop}:${x.caseId || x.empId}`, n = (volt.get(id) || 0) + 1;
      volt.set(id, n);
      out.push(Object.assign({ csop, csopCim: CSOPORT[csop], id: n > 1 ? `${id}:${n}` : id, jobb: '', jobbCls: '', al: '' }, x));
    };
    // A tömeges ügy tagja jelet kap, mint az akta alcíme (F5) — a köteg tagjai külön sorok maradnak
    const koteg = c => c.batchId && typeof CaseRepo !== 'undefined' ? ` · tömeges (${CaseRepo.batch(c.batchId).length} dolgozó)` : '';
    const tip = c => (typeof CaseTypes !== 'undefined' ? CaseTypes.title(c) || CaseTypes.label(c.type) : c.type) + koteg(c);
    const dnap = a => `${a.dontes.rogzitette}, ${CaseTypes.huDatum(a.dontes.at).slice(0, 11)}`;

    for (const u of d.utkozes) for (const c of u.cases) tesz(0, { fajta: 'ugy', caseId: c.id, nev: nev(c.employeeId),
      jobb: 'ütközik', jobbCls: 'late', al: `${u.label}: ${u.value} · ${tip(c)}${c.closedAt ? ' · lezárt' : ''}`,
      ok: `A(z) ${u.label} (${u.value}) egy másik ügynél is szerepel — legalább az egyik elírás. Javítsd az Adatok szerkesztésében.` });
    for (const { c, napok } of d.surgosUgyek) tesz(napok < 0 ? 1 : 2, { fajta: 'ugy', caseId: c.id, nev: nev(c.employeeId),
      jobb: napRovid(napok), jobbCls: napCls(napok), al: tip(c) });
    for (const a of d.k2.visszavonas) tesz(3, { fajta: 'ugy', caseId: a.ugy.id, nev: nev(a.emp.id), jobb: 'visszavonta',
      al: `A K2 visszavonta (${dnap(a)})`, ok: `A K2 visszavonta a hosszabbítást (${dnap(a)}) — a kérelem visszavonása?` });
    for (const a of d.k2.visszavetel) tesz(3, { fajta: 'k2nroff', empId: a.emp.id, nev: nev(a.emp.id),
      al: `A K2 Igenre módosított (${dnap(a)})`,
      ok: 'A K2 mégis hosszabbít: a „nem hosszabbítjuk” jelölést vissza kell venni.' });
    for (const a of d.k2.atvetel) tesz(3, { fajta: 'k2nr', empId: a.emp.id, nev: nev(a.emp.id),
      al: `Nem hosszabbít (${dnap(a)})`,
      ok: 'A K2 nem hosszabbít. A „nem hosszabbítjuk” jelölés veszi át (innen indulnak a kilépés teendői); a K2 nem ír a nyilvántartásba, ezért ez a te kattintásod.' });
    for (const a of d.k2.indithato) tesz(4, { fajta: 'k2start', empId: a.emp.id, nev: nev(a.emp.id),
      jobb: napRovid(a.napok), jobbCls: napCls(a.napok, visMaior()), al: `Jóváhagyta: ${dnap(a)}`,
      ok: 'A K2 a hosszabbítás mellett döntött, ügy még nincs. Az ügy a döntésre hivatkozva nyílik.' });
    const sav = n => (typeof Hosszabbitas !== 'undefined' && Hosszabbitas.sav(n))
      ? ` · ${Hosszabbitas.savLabel(Hosszabbitas.sav(n))}` : '';
    for (const j of d.hianyzo) tesz(5, { fajta: 'uj', empId: j.employee.id, nev: nev(j.employee.id),
      jobb: napRovid(j.daysLeft), jobbCls: napCls(j.daysLeft, visMaior()), al: `Lejár: ${CaseTypes.huDatum(j.expiresAt)}${sav(j.daysLeft)}`,
      ok: `Lejáró tartózkodási engedély, és még nincs meghosszabbítási ügye; a K2 sem döntött. A benyújtási ablak ${HORIZONT} nappal a lejárat előtt nyílik.` });
    for (const { ugy: c, nyitott, hat, napok } of d.utoTeendok) tesz(6, { fajta: 'ugy', caseId: c.id, nev: nev(c.employeeId),
      jobb: napok != null ? napRovid(napok) : `${nyitott.length} teendő`, jobbCls: napCls(napok),
      al: `${tip(c)} · ${nyitott.map(t => t.rovid).join(', ')}`,
      ok: `Engedélyezve: ${CaseTypes.huDatum(String(c.closedAt).slice(0, 10))}; ${nyitott.length} teendő nyitott.` +
        (hat ? ` Határidő: ${CaseTypes.huDatum(hat.hatarido)} (${hat.rovid}).` : '') + ' A lenti listában pipálható.' });
    for (const t of d.csuszas) tesz(7, { fajta: 'ugy', caseId: t.ugy.id, nev: nev(t.ugy.employeeId),
      jobb: `${t.nap} napja`, jobbCls: 'late', al: tip(t.ugy),
      ok: `Letelt az ügyintézési határidő (${CaseTypes.huDatum(t.ugy.dueAt)}), döntés viszont nincs — ${t.nap} napja csúszik. A hatóságot kell sürgetni.` });
    const FAZIS = { lekesve: ['lekésve', 'late'], siess: ['záródik', 'soon'], idealis: ['beadható', 'ok'] };
    for (const f of ['lekesve', 'siess', 'idealis']) for (const t of d.ablak[f]) tesz(8, { fajta: 'ugy', caseId: t.ugy.id,
      nev: nev(t.ugy.employeeId), jobb: FAZIS[f][0], jobbCls: FAZIS[f][1], al: t.allapot.text, ok: t.allapot.text });
    for (const t of d.azonositoHiany) tesz(9, { fajta: 'ugy', caseId: t.ugy.id, nev: nev(t.ugy.employeeId),
      al: `${t.megvan.length ? t.megvan.join(' · ') + ' — ' : ''}hiányzik: ${t.hianyzik.join(', ')}`,
      ok: 'Beadott ügy, amihez még nem jött meg a hatósági azonosító. ' + {
        'EH szám,iktatószám': 'Az EH szám a benyújtáskor, az iktatószám az OIF érkeztetésekor keletkezik.',
        'EH szám': 'Az EH szám a benyújtáskor keletkezik.',
        'iktatószám': 'Az iktatószám az OIF érkeztetésekor keletkezik.' }[t.hianyzik.join()] });
    for (const c of d.hataridoNelkul) tesz(10, { fajta: 'ugy', caseId: c.id, nev: nev(c.employeeId),
      al: `hiányzik: ${typeof CaseTypes !== 'undefined' ? CaseTypes.triggerLabel(c.type) || CaseTypes.label(c.type) : ''}`,
      ok: 'Se határideje, se benyújtási ablaka — sosem jelez magától. Add meg a kiváltó napot (Adatok szerkesztése).' });
    for (const e of d.vezetoNelkul) {
      const vez = typeof Leaders !== 'undefined' ? Leaders.leaderOf(e) : '';
      tesz(11, { fajta: 'vez', empId: e.id, nev: nev(e.id), al: vez ? `„${vez}” — nem vezetői fiók` : 'nincs megadva',
        ok: 'Az ügyállását egyetlen vezető sem látja. Beállítás: Nyilvántartás → a sor → Közvetlen vezető…, vagy Beállítások → Vezetők és csapatok.' });
    }
    return out;
  }

  return { init, adatok, allapotBontas, surgosseg, teendoLista, napRovid, HORIZONT };
})();
