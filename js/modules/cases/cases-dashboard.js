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
    const azonositoHiany = ugyek
      .filter(c => (c.status || 'elokeszites') !== 'elokeszites' &&
                   (!c.fileNumber || !c.ehNumber))
      .map(c => ({
        ugy: c,
        hianyzik: [!c.ehNumber ? 'EH szám' : '', !c.fileNumber ? 'iktatószám' : ''].filter(Boolean),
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

    let szamok = { lejart: 0, surgos: 0, nyitott: 0 };
    try { szamok = CaseRepo.summary(ma); } catch { /* marad a nulla */ }

    // A „Most” csoport: lejárt vagy ezen a héten lejáró nyitott ügyek
    const surgosUgyek = ugyek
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
      k2,
      ugyekSzama: ugyek.length,
      // Van-e egyáltalán teendő? Ebből lesz a „minden rendben" állapot.
      vanTeendo: !!(szamok.lejart || hianyzo.length || csuszas.length || utkozes.length ||
                    SURGETO_FAZIS.some(f => ablak[f].length) || hataridoNelkul.length ||
                    Object.values(k2).some(l => l.length)),
    };
  }

  function mezok(employeeId) {
    try { return (EmployeeRepo.get(employeeId) || {}).fields || {}; } catch { return {}; }
  }

  function nev(employeeId) {
    return ctx && ctx.dolgozoNeve ? ctx.dolgozoNeve(employeeId) : '';
  }

  function napSzoveg(n) {
    if (n == null) return '';
    if (n < 0)  return `${-n} napja lejárt`;
    if (n === 0) return 'ma jár le';
    return `${n} nap múlva`;
  }

  // ── Megjelenítés ───────────────────────────────────────────────────────────

  let irhatMost = true;

  /**
   * Műveletes sor. Írási jog nélkül csak olvasható sor — a néma gomb rosszabb,
   * mint a hiányzó (TERV-ux-felulvizsgalat.md 3.3).
   */
  function muveletSor(attr, title, belso, go) {
    if (!irhatMost) return `<div class="dash-row dash-row--static">${belso}</div>`;
    return `<button class="dash-row" ${attr} type="button"${title ? ` title="${title}"` : ''}>
            ${belso}<span class="dash-row__go">${go}</span></button>`;
  }

  /** @param {{irhat?: boolean}} [opts] — `irhat: false`: a teendő-sorok nem kattinthatók. */
  function render(opts = {}) {
    irhatMost = opts.irhat !== false;
    const d = adatok();
    // Teendők (TERV-ux-felulvizsgalat.md A5a): a nagy számok egy összefoglaló
    // sorban, utána sürgősség szerint — a legsürgősebb az első sor.
    const most = [utkozesHtml(d), surgosUgyekHtml(d), k2TeendoHtml(d)].join('');
    const kesobb = [indithatoHtml(d), hianyzoHtml(d), csuszasHtml(d), ablakHtml(d)].join('');
    const info = [azonositoHtml(d), hataridoNelkulHtml(d), vezetoNelkulHtml(d)].join('');
    const csoport = (cim, tartalom) => tartalom.trim()
      ? `<h2 class="dash-csoport">${cim}</h2>${tartalom}` : '';

    return `
      <div class="dash">
        ${szamlalokHtml(d)}
        ${d.vanTeendo ? '' : rendbenHtml(d)}
        ${csoport('Most — lejárt vagy ezen a héten', most)}
        ${csoport('Később', kesobb)}
        ${csoport('Tájékoztató', info)}
      </div>`;
  }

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

  /** A lejárt és az ezen a héten lejáró nyitott ügyek, a legsürgősebb elöl. */
  function surgosUgyekHtml(d) {
    const l = d.surgosUgyek || [];
    if (!l.length) return '';
    return blokk(
      `Határidő — ${l.length}`,
      'A lejárt és a hét napon belül lejáró nyitott ügyek. A sorra kattintva megnyílik az ügy.',
      `<div class="dash-list">${l.map(({ c, napok }) => `
        <button class="dash-row" data-open-case="${escHtml(c.id)}" type="button">
          <span class="dash-row__main">${escHtml(nev(c.employeeId))}</span>
          <span class="dash-row__meta ${napok < 0 ? 'is-late' : ''}">${escHtml(
            [(typeof CaseTypes !== 'undefined' ? CaseTypes.label(c.type) : ''), napSzoveg(napok)]
              .filter(Boolean).join(' · '))}</span>
          <span class="dash-row__go">Megnyitás</span>
        </button>`).join('')}</div>`);
  }

  function rendbenHtml(d) {
    return `
      <div class="dash-ok">
        <div class="dash-ok__title">Nincs teendő</div>
        <div class="dash-ok__sub">
          ${d.ugyekSzama
            ? `${d.ugyekSzama} nyitott ügy, mind határidőn belül, és nincs olyan lejáró
               engedély, amihez ne indult volna el az ügy.`
            : 'Nincs nyitott ügy.'}
        </div>
      </div>`;
  }

  /** A három szám a lista szűrőjét állítja — enélkül csak dísz lenne. */
  /** Összefoglaló sor (a korábbi nagy számok helyett); mindegyik a listát szűri. */
  function szamlalokHtml(d) {
    const link = (kulcs, cimke, ertek) => `<button class="btn-link dash-osszeg__elem${ertek ? '' : ' is-zero'}"
        data-filter="${kulcs}" type="button">${ertek} ${escHtml(cimke)}</button>`;
    return `
      <p class="dash-osszeg">
        ${link('nyitott', 'nyitott ügy', d.szamok.nyitott)},
        ${link('lejart', 'lejárt határidejű', d.szamok.lejart)},
        ${link('surgos', 'sürgős (14 napon belül)', d.szamok.surgos)}.
      </p>`;
  }

  function blokk(cim, leiras, tartalom, stilus = '') {
    return `
      <section class="dash-block ${stilus}">
        <div class="dash-block__title">${cim}</div>
        ${leiras ? `<div class="dash-block__sub">${leiras}</div>` : ''}
        ${tartalom}
      </section>`;
  }

  function utkozesHtml(d) {
    if (!d.utkozes.length) return '';
    return blokk(
      `Ütköző számok — ${d.utkozes.length}`,
      `Minden EH szám és iktatószám csak egy ügyé lehet. Ezek közül legalább az
       egyik elírás vagy rossz ügyhöz került — nyisd meg, és javítsd.`,
      d.utkozes.map(u => `
        <div class="dash-block__sub"><strong>${escHtml(u.label)}: ${escHtml(u.value)}</strong></div>
        <div class="dash-list">
          ${u.cases.map(c => `
            <button class="dash-row" data-open-case="${escHtml(c.id)}" type="button">
              <span class="dash-row__main">${escHtml(nev(c.employeeId))}</span>
              <span class="dash-row__meta">${escHtml(CaseTypes.title(c) || c.type)}${c.closedAt ? ' · lezárt' : ''}</span>
              <span class="dash-row__go">Megnyitás</span>
            </button>`).join('')}
        </div>`).join(''),
      'dash-block--red');
  }

  function vezetoNelkulHtml(d) {
    if (!d.vezetoNelkul.length) return '';
    const MAX = 40;
    const sor = e => {
      const vez = Leaders.leaderOf(e);
      return `<div class="dash-row dash-row--static">
        <span class="dash-row__main">${escHtml(nev(e.id))}</span>
        <span class="dash-row__meta">${vez ? `„${escHtml(vez)}” — nem vezetői fiók` : 'nincs megadva'}</span>
      </div>`;
    };
    return blokk(
      `Vezető nélkül — ${d.vezetoNelkul.length}`,
      `Ezeknek az aktív dolgozóknak az ügyállását egyetlen vezető sem látja.
       Beállítás: Nyilvántartás → sorok kijelölése → <b>Közvetlen vezető…</b>,
       vagy Beállítások → Vezetők és csapatok.`,
      `<div class="dash-list">${d.vezetoNelkul.slice(0, MAX).map(sor).join('')}</div>
       ${d.vezetoNelkul.length > MAX ? `<div class="dash-block__sub">… és még
         ${d.vezetoNelkul.length - MAX}</div>` : ''}`);
  }

  function hianyzoHtml(d) {
    if (!d.hianyzo.length) return '';
    const sav = n => (typeof Hosszabbitas !== 'undefined' && Hosszabbitas.sav(n))
      ? ` · ${Hosszabbitas.savLabel(Hosszabbitas.sav(n))}` : '';
    return blokk(
      `Nincs még ügye — K2 döntésre vár — ${d.hianyzo.length}`,
      `Lejáró tartózkodási engedély, amihez nem indult meghosszabbítás, és a K2
       még nem döntött (Hosszabbítások fül). A benyújtási ablak ${HORIZONT} nappal
       a lejárat előtt nyílik.`,
      `<div class="dash-list">
        ${d.hianyzo.map(j => muveletSor(`data-new-for="${escHtml(j.employee.id)}"`,
          'Meghosszabbítási ügy nyitása', `
            <span class="dash-row__main">${escHtml(nev(j.employee.id))}</span>
            <span class="dash-row__meta ${j.daysLeft < 0 ? 'is-late' : ''}">
              ${escHtml(napSzoveg(j.daysLeft) + sav(j.daysLeft))}
            </span>`, 'Ügy nyitása')).join('')}
      </div>`,
      'dash-block--red');
  }

  /** „Indítható — a K2 jóváhagyta”: a horizonttól függetlenül, mert az Igen
   *  általában ~120 napnál születik, és az előkészítés heteket vesz igénybe. */
  function indithatoHtml(d) {
    const l = d.k2.indithato;
    if (!l.length) return '';
    return blokk(
      `Indítható — a K2 jóváhagyta — ${l.length}`,
      `A K2 a hosszabbítás mellett döntött, ügy még nincs. Egy kattintással megnyílik
       a hosszabbítási ügy, a döntésre hivatkozva.`,
      `<div class="dash-list">
        ${l.map(a => muveletSor(`data-k2-start="${escHtml(a.emp.id)}"`,
          'Meghosszabbítási ügy nyitása a döntés alapján', `
            <span class="dash-row__main">${escHtml(nev(a.emp.id))}</span>
            <span class="dash-row__meta ${a.napok < 0 ? 'is-late' : ''}">
              ${escHtml(`${napSzoveg(a.napok)} · jóváhagyta: ${a.dontes.rogzitette}, ${String(a.dontes.at).slice(0, 10)}`)}
            </span>`, 'Ügy nyitása')).join('')}
      </div>`,
      'dash-block--green');
  }

  /** A „Nem” döntések átvétele és a módosítások következményei. */
  function k2TeendoHtml(d) {
    const { atvetel, visszavetel, visszavonas } = d.k2;
    const n = atvetel.length + visszavetel.length + visszavonas.length;
    if (!n) return '';
    const belso = (a, meta) => `
        <span class="dash-row__main">${escHtml(nev(a.emp.id))}</span>
        <span class="dash-row__meta">${escHtml(meta)}</span>`;
    const sor = (a, attr, meta, go) => muveletSor(attr, '', belso(a, meta), go);
    // Az ügy megnyitása olvasás: jog nélkül is kattintható marad
    const nyitSor = (a, attr, meta, go) => `
      <button class="dash-row" ${attr} type="button">${belso(a, meta)}
        <span class="dash-row__go">${go}</span>
      </button>`;
    const nap = a => `${a.dontes.rogzitette}, ${String(a.dontes.at).slice(0, 10)}`;
    return blokk(
      `K2-döntés — teendő — ${n}`,
      `A „Nem hosszabbít” döntést a „nem hosszabbítjuk” jelölés veszi át (innen
       indulnak a kilépés teendői). A K2 nem ír a nyilvántartásba, ezért ez a te
       kattintásod.`,
      `<div class="dash-list">
        ${visszavonas.map(a => nyitSor(a, `data-open-case="${escHtml(a.ugy.id)}"`,
          `A K2 visszavonta (${nap(a)}) — a kérelem visszavonása?`, 'Ügy megnyitása')).join('')}
        ${visszavetel.map(a => sor(a, `data-k2-nr-off="${escHtml(a.emp.id)}"`,
          `A K2 Igenre módosított (${nap(a)}) — a jelölés visszavétele`, 'Visszavétel')).join('')}
        ${atvetel.map(a => sor(a, `data-k2-nr="${escHtml(a.emp.id)}"`,
          `Nem hosszabbít (${nap(a)})`, 'Átvétel')).join('')}
      </div>`,
      'dash-block--amber');
  }

  function ablakHtml(d) {
    const surgeto = d.surgetoAblak;
    const beadhato = d.ablak.idealis.length;
    if (!surgeto.length && !beadhato) return '';

    // A sürgetők elöl, de a „most beadható" is listázódik: az is cselekvés, és
    // a pill önmagában csak annyit mondana, HOGY van ilyen — azt nem, hogy ki.
    const listazando = [...d.ablak.lekesve, ...d.ablak.siess, ...d.ablak.idealis];

    const fej = [];
    if (beadhato) fej.push(`<span class="dash-pill dash-pill--green">${beadhato} most beadható</span>`);
    if (d.ablak.siess.length)   fej.push(`<span class="dash-pill dash-pill--amber">${d.ablak.siess.length} ablak záródik</span>`);
    if (d.ablak.lekesve.length) fej.push(`<span class="dash-pill dash-pill--red">${d.ablak.lekesve.length} lekésve</span>`);

    return blokk(
      'Benyújtási ablak',
      `Meghosszabbításnál nem a határidő a kérdés, hanem hogy mikor lehet
       egyáltalán beadni.`,
      `<div class="dash-pills">${fej.join('')}</div>
       ${listazando.length ? `<div class="dash-list">
         ${listazando.map(t => `
           <button class="dash-row" data-open-case="${escHtml(t.ugy.id)}" type="button">
             <span class="dash-row__main">${escHtml(nev(t.ugy.employeeId))}</span>
             <span class="dash-row__meta ${t.allapot.phase === 'lekesve' ? 'is-late' : ''}">
               ${escHtml(t.allapot.text)}
             </span>
             <span class="dash-row__go">Megnyitás</span>
           </button>`).join('')}
       </div>` : ''}`,
      surgeto.length ? 'dash-block--amber' : '');
  }

  /**
   * A hatóság csúszása. Külön blokk, mert a teendő is más: itt nem nekünk
   * van dolgunk a kérelemmel, hanem a hatóságot kell sürgetni — és a napok
   * száma az, amire hivatkozni lehet.
   */
  function csuszasHtml(d) {
    if (!d.csuszas.length) return '';
    return blokk(
      `A hatóság csúszik — ${d.csuszas.length}`,
      `Letelt az ügyintézési határidő (kérelmeknél alapértelmezés szerint
       ${CaseTypes.DEFAULT_APPLICATION_DAYS} nap az OIF érkeztetésétől), döntés
       viszont nincs. A napok száma a lejárat óta telt el.`,
      `<div class="dash-list">
        ${d.csuszas.map(t => `
          <button class="dash-row" data-open-case="${escHtml(t.ugy.id)}" type="button">
            <span class="dash-row__main">${escHtml(nev(t.ugy.employeeId))}</span>
            <span class="dash-row__meta is-late">
              ${t.nap} napja csúszik · határidő volt: ${escHtml(t.ugy.dueAt)}
            </span>
            <span class="dash-row__go">Megnyitás</span>
          </button>`).join('')}
      </div>`,
      'dash-block--red');
  }

  /**
   * Beadott ügy hiányzó azonosítóval — nevesítve.
   *
   * A puszta szám nem volt ellenőrizhető: nem derült ki, kinél hiányzik, és
   * az sem, hogy a felvitt szám melyik mezőbe került. Ez a lista mindkettőt
   * megmutatja.
   */
  function azonositoHtml(d) {
    if (!d.azonositoHiany.length) return '';
    return blokk(
      `Azonosító hiányzik — ${d.azonositoHiany.length}`,
      `Beadott ügy, amihez még nem jött meg a hatósági azonosító. Az EH szám a
       benyújtáskor keletkezik, az iktatószám az OIF érkeztetésekor — addig a
       hiány nem hiba, csak nyitott szál.`,
      `<div class="dash-list">
        ${d.azonositoHiany.map(t => `
          <button class="dash-row" data-open-case="${escHtml(t.ugy.id)}" type="button">
            <span class="dash-row__main">${escHtml(nev(t.ugy.employeeId))}</span>
            <span class="dash-row__meta">
              ${t.megvan.length ? `${escHtml(t.megvan.join(' · '))} — ` : ''}hiányzik: ${escHtml(t.hianyzik.join(', '))}
            </span>
            <span class="dash-row__go">Megnyitás</span>
          </button>`).join('')}
      </div>`);
  }

  function hataridoNelkulHtml(d) {
    if (!d.hataridoNelkul.length) return '';
    return blokk(
      `Határidő nélkül — ${d.hataridoNelkul.length}`,
      `Sem határidejük, sem benyújtási ablakuk nincs, ezért sosem jeleznek
       maguktól. Add meg a kiváltó napot.`,
      `<div class="dash-list">
        ${d.hataridoNelkul.map(c => `
          <button class="dash-row" data-open-case="${escHtml(c.id)}" type="button">
            <span class="dash-row__main">${escHtml(nev(c.employeeId))}</span>
            <span class="dash-row__meta">hiányzik: ${escHtml(CaseTypes.triggerLabel(c.type) || CaseTypes.label(c.type))}</span>
            <span class="dash-row__go">Megnyitás</span>
          </button>`).join('')}
      </div>`);
  }

  return { init, render, adatok, allapotBontas, surgosseg, HORIZONT };
})();
