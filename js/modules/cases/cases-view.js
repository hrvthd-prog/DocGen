'use strict';

/**
 * Ügyek fül – az összes dolgozó összes ügye egy helyen.
 *
 * ── Miért NÉGY NÉZET, és miért nincs oldalsáv? ────────────────────────────
 * Korábban egy kétoszlopos master–detail volt: bal oldalt egy 380 px-es
 * (dokkolt ablakban 300 px-es) sávban kereső + sürgősségi szűrők + állapot-
 * szűrők + a teljes dolgozólista + az ügylista, jobb oldalt a részletező.
 * Négy dolog osztozott egy hasábon, és mindegyik rosszul járt:
 *
 * - Az ügysor hat adatot hordoz (név, típus, állapot, EH szám, iktatószám,
 *   határidő). Egy 300 px-es hasábban ez két-három tördelt sor, és nem lehet
 *   végigfutni rajta — pont azt nem, hogy KINÉL hiányzik az iktatószám,
 *   mert a hiányok nem kerülnek egymás alá.
 * - Az áttekintő nem nézet volt, hanem a részletező ÜRES ÁLLAPOTA: az első
 *   megnyitott üggyel eltűnt, és csak Esc-cel jött vissza. A legfontosabb
 *   képernyő volt a legnehezebben elérhető.
 * - A részletező (főleg az EH-panel) a maradék helyen szorongott; ezt
 *   foltozta az Alt+L-es összecsukás és a 600 px-es töréspont.
 *
 * Ezért: EGY nézet látszik egyszerre, teljes szélességben, és a váltás
 * lapozás. Az ügylista táblázat lett (a hiányzó azonosító így oszlopba
 * kerül és szűrhető), az áttekintő önálló nézet, a dolgozólista is.
 * Ami a sávval elveszett — hogy a lista a részletező mellett is látszik —,
 * azt a részletező fejlécében a ‹ › lépkedés pótolja.
 */
const CasesModule = (() => {

  let container = null;

  /** A fül nézetei. A sorrend a belépés sorrendje: a nap az áttekintővel kezd. */
  const NEZETEK = [
    { key: 'attekintes', label: 'Teendők' },
    { key: 'ugyek',      label: 'Ügyek' },
    // A tömeges kötegek közvetlenül — eddig csak egy köteges ügy részletezőjéből
    { key: 'tomeges',    label: 'Tömeges ügyek' },
    { key: 'dolgozok',   label: 'Dolgozók' },
    { key: 'atutalasok', label: 'Átutalások' },
  ];

  const SZUROK = [
    { key: 'nyitott', label: 'Nyitott' },
    { key: 'lejart',  label: 'Lejárt' },
    { key: 'surgos',  label: 'Sürgős' },
    // Saját szűrő, mert ez a kérdés önállóan is felmerül: mely beadott ügyhöz
    // nem jött még meg a hatósági azonosító. Eddig csak az áttekintőn látszott.
    { key: 'hiany',   label: 'Azonosító nélkül' },
    { key: 'lezart',  label: 'Lezárt' },
    { key: 'mind',    label: 'Mind' },
  ];

  // A mentett nézet és rendezés felhasználónkénti — az `init()` tölti be,
  // mert a modul a belépés előtt töltődik, akkor még nincs fiók.
  const state = {
    nezet:   'attekintes',
    szuro:   'nyitott',
    kereses: '',
    // Ha van kiválasztott ügy, a részletező a NÉZET FÖLÉ kerül (bármelyikről
    // nyitható), és a „Vissza" egyszerűen leveszi. Nem kell külön megjegyezni,
    // honnan jöttünk: a nézet maga az, ahol állunk.
    kivalasztott: null,
    lap:     'idovonal',   // idovonal | eh – ügyváltáskor NEM áll vissza:
                           // aki EH-t tölt, sorra veszi a dolgozókat
    rend:    'hatarido',   // hatarido | nev | allapot
    irany:   1,
    dRend:   'nap',        // nap | nev
    dIrany:  1,
    // Nyitva a tömeges ügyintézés oldala (BulkCase)? Amíg igen, a fül nem
    // rajzol újra: az `onChange`-ek nem tüntethetik el a félig kitöltött lépést.
    tomeges: false,
    kotegJelolt: new Set(),   // a Tömeges ügyek nézet kijelölt kötegei (törléshez)
    ugyJelolt: new Set(),     // az Ügyek lista kijelölt ügyei (iratgenerálás, CaseDocs)
    // Az Ügyek lista két további szűrője, a fenti szűrővel együtt hatnak.
    // Nem mentődnek (a többi szűrő sem).
    tomegesLatszik: true,     // a „Tömeges” kapcsoló: látszanak-e a kötegek ügyei
    tipusok: new Set(),       // ügytípus-szűrő; üres = mind
    tipusNyitva: false,       // a legördülő nyitva marad az újrarajzolás után
  };

  /** A görgető dobozok — újrarajzoláskor ezek helyzete marad meg. */
  const GORGETOK = '.cv-dbody, .cv-table-wrap, .cv-page--scroll';
  let utolsoNezet = null;

  function init(el) {
    container = el;
    state.nezet  = Settings.getUser('cases_view', 'attekintes');
    state.rend   = Settings.getUser('cases_sort', 'hatarido');
    state.irany  = Settings.getUser('cases_sort_dir', 1);
    state.dRend  = Settings.getUser('cases_emp_sort', 'nap');
    state.dIrany = Settings.getUser('cases_emp_sort_dir', 1);
    CasesDashboard.init({ dolgozoNeve });
    render();
    frissitJelzo();
    window.addEventListener('docgenTabActivated', e => {
      if (e.detail === 'cases') render();
    });

    // Esc: vissza a listához. Csak akkor, ha nincs nyitott párbeszéd és nem
    // egy mezőben gépel valaki – ott az Esc mást jelent.
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !state.kivalasztott || state.tomeges) return;
      if (!container.classList.contains('active')) return;
      const dlg = document.getElementById('dialog-overlay');
      if (dlg && !dlg.classList.contains('hidden')) return;
      const a = document.activeElement;
      if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
      e.preventDefault();
      // Fókusz nézetből az Esc előbb csak a fókuszból lép ki
      if (state.lap === 'eh' && CaseEh.fokuszban()) CaseEh.setFokusz(false);
      else state.kivalasztott = null;
      render();
    });

    CaseRepo.onChange(() => { render(); frissitJelzo(); });
    TransferRepo.onChange(() => { if (state.nezet === 'atutalasok') render(); });
    // Az EH-panelen a mentés is ezt hívná, és a teljes újrarajzolás elvenné a
    // fókuszt a mezőről, ami épp aktív. Ott a sor magát frissíti.
    EmployeeRepo.onChange(() => { if (!ehPanelenDolgozunk()) render(); frissitJelzo(); });
  }

  /** Az EH-panel egyik mezőjén áll a fókusz? Akkor nem rajzolunk újra. */
  function ehPanelenDolgozunk() {
    const a = document.activeElement;
    return !!(a && a.closest && a.closest('.eh-wrap'));
  }

  /** Generálhat-e iratot? (Ügyek lista kijelölés, részletező gomb.) */
  function generalhat() {
    return typeof Auth === 'undefined' || Auth.can('docgen.generate');
  }

  /** Írhat-e a felhasználó? A próbalapon nincs Auth – ott mindent szabad. */
  function irhat() {
    return typeof Auth === 'undefined' || Auth.can('cases.write');
  }

  /** Végleges törlés: külön jog (records.delete, D7) — az írási jog nem elég. */
  function torolhetMost() {
    return typeof Auth === 'undefined' || Auth.can('records.delete');
  }

  /** Átutalási kötegek: külön jog (a díjat más is kezelheti, mint az ügyet). */
  function atutalhat() {
    return typeof Auth === 'undefined' || Auth.can('transfers.use');
  }

  /** Az ügyek kivitele dolgozói adatot is visz: a nyilvántartás olvasásához kötött. */
  function exportalhat() {
    return typeof Auth === 'undefined' || Auth.can('registry.read');
  }

  /**
   * Lejárt ügyek száma a fül címkéjén.
   *
   * Csak a LEJÁRT ügyek kapnak jelzést. Ha minden számot kiírnánk, a jelzés
   * állandóan ott lenne, és pár nap alatt megszoknánk – így viszont a piros
   * pötty megjelenése tényleg jelent valamit.
   */
  function frissitJelzo() {
    const gomb = document.querySelector('.tab-btn[data-tab="cases"]');
    if (!gomb) return;

    let db = 0;
    try { db = CaseRepo.summary().lejart; } catch { db = 0; }

    let jelzo = gomb.querySelector('.tab-btn__badge');
    if (!db) { if (jelzo) jelzo.remove(); return; }

    if (!jelzo) {
      jelzo = document.createElement('span');
      jelzo.className = 'tab-btn__badge';
      gomb.appendChild(jelzo);
    }
    jelzo.textContent = db > 99 ? '99+' : String(db);
    jelzo.title = `${db} lejárt határidejű ügy`;
  }

  /** Hány tétel vár az előkészítés alatti átutalási kötegben? */
  function atutalasDb() {
    try {
      return TransferRepo.all().filter(TransferRepo.isOpen)
        .reduce((n, b) => n + b.rows.length, 0);
    } catch { return 0; }
  }

  function keszAll() {
    try { CaseRepo.all(); EmployeeRepo.all(); return true; }
    catch { return false; }
  }

  function dolgozoNeve(employeeId) {
    try {
      const e = EmployeeRepo.get(employeeId);
      if (!e) return '(törölt személy)';
      const v = SchemaStore.resolveValues(e.fields, 'hu');
      return [v.surname, v.forename].filter(Boolean).join(' ') || '(névtelen)';
    } catch { return '(ismeretlen)'; }
  }

  function dolgozoMezoi(employeeId) {
    try { return (EmployeeRepo.get(employeeId) || {}).fields || {}; }
    catch { return {}; }
  }

  // ── Szűrés és rendezés ─────────────────────────────────────────────────────

  /** Beadott ügy, amihez még nem jött meg valamelyik hatósági azonosító. */
  function azonositoHianyos(c) {
    return !c.closedAt && (c.status || 'elokeszites') !== 'elokeszites' &&
           (!c.fileNumber || !c.ehNumber);
  }

  function szurtLista() {
    let lista = state.kereses ? CaseRepo.search(state.kereses) : CaseRepo.all();

    // Név szerinti kereséshez a dolgozó nevét is nézzük: a CaseRepo.search
    // csak az ügy saját mezőiben keres.
    if (state.kereses) {
      const talalt = new Set(lista.map(c => c.id));
      const needle = state.kereses.toLowerCase();
      for (const c of CaseRepo.all()) {
        if (talalt.has(c.id)) continue;
        if (dolgozoNeve(c.employeeId).toLowerCase().includes(needle)) lista.push(c);
      }
    }

    // A `st:<kulcs>` alakú szűrő az áttekintő állapot-csempéiről jön: nyitott
    // ügyek egyetlen szakaszban. Ugyanaz az egy szűrő-állapot vezérli, mint a
    // sürgősségi gombokat — két párhuzamos szűrődimenzió csak zavarna.
    if (state.szuro.startsWith('st:')) {
      const kulcs = state.szuro.slice(3);
      lista = lista.filter(c => CaseRepo.urgency(c) !== 'lezart' &&
                                (c.status || 'elokeszites') === kulcs);
    } else if (state.szuro === 'hiany') {
      lista = lista.filter(azonositoHianyos);
    } else if (state.szuro === 'teendo') {
      lista = lista.filter(c => CaseRepo.nyitottTeendok(c) > 0);
    } else if (state.szuro !== 'mind') {
      lista = lista.filter(c => {
        const s = CaseRepo.urgency(c);
        if (state.szuro === 'nyitott') return s !== 'lezart';
        return s === state.szuro;
      });
    }
    if (!state.tomegesLatszik) lista = lista.filter(c => !c.batchId);
    if (state.tipusok.size)    lista = lista.filter(c => state.tipusok.has(c.type));

    return rendez(lista);
  }

  /**
   * Rendezés. Az alapértelmezés a sürgősség: lejárt, sürgős, nyitott, lezárt,
   * azon belül határidő szerint — ez a „mi ég" sorrend, és ez a `hatarido`
   * oszlop növekvő iránya. A név és az állapot az oszlopfejlécről kapcsolható.
   */
  function rendez(lista) {
    const rang = { lejart: 0, surgos: 1, nyitott: 2, lezart: 3 };
    const ALLAPOTOK = ['elokeszites', 'beadva', 'hianypotlas', 'elbiralas'];
    const allapotRang = c => {
      const i = ALLAPOTOK.indexOf(c.status || 'elokeszites');
      return i === -1 ? ALLAPOTOK.length : i;
    };
    // A nevet egyszer kérjük el: a `dolgozoNeve` rekordot olvas és értéket old
    // fel, összehasonlításonként újra megtenni pazarlás.
    const nev = new Map(lista.map(c => [c.id, dolgozoNeve(c.employeeId)]));

    const alap = (a, b) => {
      const ra = rang[CaseRepo.urgency(a)], rb = rang[CaseRepo.urgency(b)];
      if (ra !== rb) return ra - rb;
      return String(a.dueAt || '9999').localeCompare(String(b.dueAt || '9999'));
    };

    const osszehasonlit =
        state.rend === 'nev'     ? (a, b) => nev.get(a.id).localeCompare(nev.get(b.id), 'hu')
      : state.rend === 'allapot' ? (a, b) => allapotRang(a) - allapotRang(b) || alap(a, b)
      :                            alap;

    return lista.slice().sort((a, b) => state.irany * osszehasonlit(a, b));
  }

  // ── Nézetváltó sáv ─────────────────────────────────────────────────────────

  function navHtml() {
    let ugyDb = 0, dolgozoDb = 0;
    try { ugyDb = CaseRepo.summary().nyitott; } catch { /* marad 0 */ }
    try { dolgozoDb = EmployeeRepo.all().length; } catch { /* marad 0 */ }
    let kotegDb = 0;
    try { kotegDb = BulkCase.kotegek().filter(k => k.nyitott).length; } catch { /* marad 0 */ }
    const atDb = atutalasDb();
    const szam = { ugyek: ugyDb, dolgozok: dolgozoDb, tomeges: kotegDb };

    return `
      <div class="cv-viewbar">
        ${NEZETEK.filter(n => n.key !== 'atutalasok' || atutalhat()).map(n => `
          <button class="cv-viewbtn ${state.nezet === n.key ? 'is-active' : ''}"
                  data-nezet="${n.key}" type="button">${n.label}${
            n.key === 'atutalasok' && atDb ? `<span class="cv-viewbtn__badge">${atDb}</span>` : ''}${
            szam[n.key] ? `<span class="cv-viewbtn__db">${szam[n.key]}</span>` : ''}</button>`).join('')}
        ${exportalhat() ? `<button class="cv-export" id="cv-export" type="button"
                title="Ügyszámok, iktatószámok és a dolgozói adatok egy Excel-táblázatban">Táblázat letöltése (Excel)</button>` : ''}
      </div>`;
  }

  // ── Ügylista (táblázat) ────────────────────────────────────────────────────

  /**
   * Állapot-szűrők: csak azok a szakaszok, amikben tényleg van nyitott ügy.
   * A bontás a dashboardból jön, hogy a csempe és a chip ugyanazt számolja.
   */
  function allapotSzurokHtml() {
    let bontas = [];
    try { bontas = CasesDashboard.allapotBontas(); } catch { return ''; }
    if (bontas.length < 2) return '';
    return bontas.map(a => `
      <button class="cv-filter cv-filter--allapot ${state.szuro === 'st:' + a.key ? 'is-active' : ''}"
              data-filter="st:${escHtml(a.key)}"
              title="${escHtml(a.label)} — ${a.db} nyitott ügy">${escHtml(a.label)} ${a.db}</button>`).join('');
  }

  function fejlecHtml(oszlop, cimke, extra = '') {
    const aktiv = state.rend === oszlop;
    return `
      <th class="cv-th cv-th--sort ${aktiv ? 'is-sorted' : ''} ${extra}"
          aria-sort="${aktiv ? (state.irany > 0 ? 'ascending' : 'descending') : 'none'}"><button
          type="button" class="cv-th__btn" data-sort="${oszlop}">${escHtml(cimke)}<span
          class="cv-th__arrow" aria-hidden="true">${aktiv ? (state.irany > 0 ? '▲' : '▼') : ''}</span></button></th>`;
  }

  /**
   * Az azonosító-cella: mindkét szám egymás alá.
   *
   * Nem két oszlop, mert dokkolt ablakban nem férne el — és így is teljesül,
   * ami a lényeg: a hiányok egy hasábban, egymás alatt futnak, tehát végig
   * lehet pásztázni rajtuk. Előkészítés alatt (és lezárt ügynél) a hiány nem
   * hiány: ott az azonosító még nem is létezhetne, úgyhogy nem jelzünk.
   */
  function azonositoCella(c) {
    const beadva = !c.closedAt && (c.status || 'elokeszites') !== 'elokeszites';
    const sor = (cimke, ertek) => {
      if (!ertek) return beadva ? `<span class="cv-id is-missing">${cimke} hiányzik</span>` : '';
      return `<span class="cv-id">${onCimkezett(cimke, ertek) ? '' : cimke + ' '
        }<b>${escHtml(ertek)}</b></span>`;
    };
    return sor('EH', c.ehNumber) + sor('ikt.', c.fileNumber) ||
           '<span class="cv-id is-none">—</span>';
  }

  /**
   * Az EH szám maga is „EH"-val kezdődik, a címke elé írása tehát
   * „EH EH16262640"-et adna. Ilyenkor az érték magát jelöli.
   */
  function onCimkezett(cimke, ertek) {
    return cimke === 'EH' && /^EH/i.test(String(ertek));
  }

  /** Engedélyezett ügy el nem végzett teendői — piros, ha a bejelentés késik. */
  function teendoJelHtml(c) {
    const n = CaseRepo.nyitottTeendok(c);
    if (!n) return '';
    const kesik = CaseRepo.teendoLejart(c);
    return ` <span class="cv-teendo ${kesik ? 'is-late' : ''}"
               title="${kesik ? 'Lejárt a munkaviszony-bejelentés határideje' : 'Engedélyezés utáni teendő'}">${n} teendő</span>`;
  }

  /** „Teendő” szűrő: csak ha van engedélyezett ügy el nem végzett teendővel. */
  function teendoSzuroHtml() {
    let db = 0;
    try { db = CaseRepo.all().filter(c => CaseRepo.nyitottTeendok(c)).length; } catch { return ''; }
    if (!db && state.szuro !== 'teendo') return '';
    return `
      <button class="cv-filter ${state.szuro === 'teendo' ? 'is-active' : ''}" data-filter="teendo"
              title="Engedélyezett ügyek, ahol van még teendő">Teendő ${db}</button>`;
  }

  /** Csak ha van cél nélküli (régi) kiadási/hosszabbítási ügy. */
  function celPotlasGombHtml() {
    if (!irhat()) return '';
    let db = 0;
    try { db = CaseRepo.all().filter(c => CaseTypes.needsPurpose(c.type) && !c.purpose).length; } catch { return ''; }
    return db ? `
      <button type="button" class="btn btn-ghost btn-sm" id="cv-celpotlas"
              title="A régi ügyek engedélytípusa egy ablakban">Típus pótlása (${db})</button>` : '';
  }

  function sorHtml(c) {
    const s = CaseRepo.urgency(c);
    return `
      <tr class="cv-tr cv-tr--${s} ${state.kivalasztott === c.id ? 'is-selected' : ''}"
          data-id="${escHtml(c.id)}" tabindex="0">
        ${generalhat() ? `<td class="cv-td--cb"><input type="checkbox" data-case-cb="${escHtml(c.id)}"
            ${state.ugyJelolt.has(c.id) ? 'checked' : ''} title="Kijelölés iratgeneráláshoz"></td>` : ''}
        <td class="cv-td--nev">
          <span class="cv-t__nev">${escHtml(dolgozoNeve(c.employeeId))}</span>
          <span class="cv-t__tip">${escHtml(CaseTypes.title(c))}${CaseTypes.needsPurpose(c.type) && !c.purpose
            ? ' <span class="cv-batch cv-batch--warn" data-celpotlas title="Régi ügy, nincs megadva az engedély típusa — kattints a pótláshoz">típus?</span>' : ''}${c.batchId
            ? ' <span class="cv-batch" title="Tömeges ügyintézés része">Tömeges</span>' : ''}</span>
        </td>
        <td class="cv-td--allapot">${escHtml(CaseRepo.allapotSzoveg(c))}${teendoJelHtml(c)}</td>
        <td class="cv-td--id">${azonositoCella(c)}</td>
        <td class="cv-td--due">${escHtml(CaseRepo.deadlineText(c))}</td>
      </tr>`;
  }

  /** Többválasztós ügytípus-szűrő: natív <details> + jelölőnégyzetek. */
  function tipusSzuroHtml() {
    const db = state.tipusok.size;
    return `
      <details class="cv-tipusszuro" id="cv-tipusszuro" ${state.tipusNyitva ? 'open' : ''}>
        <summary class="cv-filter ${db ? 'is-active' : ''}">Ügytípus: ${db ? db + ' kiválasztva' : 'mind'}</summary>
        <div class="cv-tipusszuro__lista">
          ${CaseTypes.all().map(t => `
            <label><input type="checkbox" data-tipus="${escHtml(t.key)}"
                          ${state.tipusok.has(t.key) ? 'checked' : ''}> ${escHtml(t.label.hu)}</label>`).join('')}
          ${db ? '<button type="button" class="btn btn-ghost btn-sm" id="cv-tipus-mind">Mind</button>' : ''}
        </div>
      </details>`;
  }

  function ugyekHtml() {
    const lista = szurtLista();
    // Csak a látható ügy maradhat kijelölve: amit a szűrő elrejt, az ne
    // generálódjon észrevétlenül (TERV-egyedi-iratgeneralas.md 3.3).
    const lathato = new Set(lista.map(c => c.id));
    for (const id of state.ugyJelolt) if (!lathato.has(id)) state.ugyJelolt.delete(id);
    const jeloltDb = state.ugyJelolt.size;
    return `
      <div class="cv-page">
        <div class="cv-toolbar">
          <input type="search" id="cv-search" class="field-input cv-search"
                 placeholder="Keresés: név, EH szám, iktatószám"
                 value="${escHtml(state.kereses)}">
          <div class="cv-filters">
            ${SZUROK.map(f => `
              <button class="cv-filter ${state.szuro === f.key ? 'is-active' : ''}"
                      data-filter="${f.key}">${f.label}</button>`).join('')}
            ${allapotSzurokHtml()}
            ${teendoSzuroHtml()}
            <button type="button" class="cv-filter cv-filter--kapcsolo ${state.tomegesLatszik ? 'is-active' : ''}"
                    id="cv-tomeges-kapcs" aria-pressed="${state.tomegesLatszik}"
                    title="Bekapcsolva a tömeges ügyek is látszanak">Tömeges</button>
            ${tipusSzuroHtml()}
            ${celPotlasGombHtml()}
          </div>
        </div>
        <div class="cv-table-wrap">
          ${lista.length ? `
            <table class="data-table cv-table">
              <thead><tr>
                ${generalhat() ? `<th class="cv-th cv-th--cb"><input type="checkbox" id="cv-case-all"
                    title="A látható ügyek kijelölése" ${jeloltDb && jeloltDb === lista.length ? 'checked' : ''}></th>` : ''}
                ${fejlecHtml('nev', 'Név és ügytípus', 'cv-th--nev')}
                ${fejlecHtml('allapot', 'Állapot', 'cv-th--allapot')}
                <th class="cv-th cv-th--azon">Azonosítók</th>
                ${fejlecHtml('hatarido', 'Határidő', 'cv-th--hatarido')}
              </tr></thead>
              <tbody>${lista.map(sorHtml).join('')}</tbody>
            </table>`
          : uresListaHtml()}
        </div>
        <div class="cv-foot">
          ${irhat() ? '<button class="btn btn-primary btn-sm" id="cv-new">Új ügy</button>' : ''}
          ${generalhat() ? `<button class="btn btn-secondary btn-sm${jeloltDb ? '' : ' is-hianyos'}" id="cv-case-docs"
              aria-describedby="cv-case-docs-hiany"
              title="A kijelölt ügyek iratai az ügytípus listája szerint">Iratok a kijelöltekhez${jeloltDb ? ` (${jeloltDb})` : ''}</button>
              <span class="hiany-sor" id="cv-case-docs-hiany" aria-live="polite"></span>` : ''}
          <span class="cv-count">${lista.length} ügy</span>
        </div>
      </div>`;
  }

  /** Üres ügylista: szűrés miatt (→ Szűrők törlése) vagy mert még nincs ügy. */
  function uresListaHtml() {
    if (state.kereses || state.szuro !== 'nyitott') {
      return bevEmptyState('Nincs a szűrésnek megfelelő ügy.',
        { gomb: { id: 'cv-empty-reset', label: 'Szűrők törlése' } });
    }
    return bevEmptyState(irhat()
      ? 'Még nincs nyitott ügy. Új ügyet a dolgozó soráról (Dolgozók nézet) vagy az <b>Új ügy</b> gombbal nyithatsz.'
      : 'Még nincs nyitott ügy. Ügyet az ügyintéző nyit.');
  }

  // ── Tömeges ügyek ──────────────────────────────────────────────────────────

  /** A kötegek listája; soronként a köteg nyílik (dolgozók + generálás). */
  function tomegesHtml() {
    let lista = [];
    try { lista = BulkCase.kotegek(); } catch { lista = []; }
    // Ami közben eltűnt, ne maradjon kijelölve
    const van = new Set(lista.map(k => k.batchId));
    for (const id of state.kotegJelolt) if (!van.has(id)) state.kotegJelolt.delete(id);
    const jeloltDb = state.kotegJelolt.size;
    const torolhet = torolhetMost();
    const nevek = k => {
      const n = k.ugyek.map(c => dolgozoNeve(c.employeeId));
      return n.slice(0, 4).join(', ') + (n.length > 4 ? ` és még ${n.length - 4}` : '');
    };
    return `
      <div class="cv-page">
        <div class="cv-table-wrap">
          ${lista.length ? `
            <table class="data-table cv-table">
              <thead><tr>
                ${torolhet ? `<th class="cv-th cv-th--cb"><input type="checkbox" id="cv-batch-all"
                    title="Mind kijelölése" ${jeloltDb && jeloltDb === lista.length ? 'checked' : ''}></th>` : ''}
                <th class="cv-th">Megnyitva</th>
                <th class="cv-th">Ügytípus</th>
                <th class="cv-th">Dolgozók</th>
                <th class="cv-th">Állapot</th>
                <th class="cv-th cv-th--go"></th>
              </tr></thead>
              <tbody>${lista.map(k => `
                <tr class="cv-tr ${state.kotegJelolt.has(k.batchId) ? 'is-selected' : ''}"
                    data-batch="${escHtml(k.batchId)}" tabindex="0" title="A köteg megnyitása">
                  ${torolhet ? `<td class="cv-td--cb"><input type="checkbox" data-batch-cb="${escHtml(k.batchId)}"
                      ${state.kotegJelolt.has(k.batchId) ? 'checked' : ''} title="Kijelölés törléshez"></td>` : ''}
                  <td class="cv-td--date">${escHtml(k.openedAt || '')}</td>
                  <td>${escHtml(CaseTypes.label(k.tipus))}</td>
                  <td><span class="cv-t__nev">${k.ugyek.length} dolgozó</span>
                      <span class="cv-t__tip">${escHtml(nevek(k))}</span></td>
                  <td class="cv-td--allapot">${k.nyitott
                    ? `${k.nyitott} nyitott${k.ugyek.length - k.nyitott ? ` · ${k.ugyek.length - k.nyitott} lezárt` : ''}`
                    : 'mind lezárva'}</td>
                  <td class="cv-td--go">Megnyitás</td>
                </tr>`).join('')}</tbody>
            </table>`
          : '<div class="cv-empty">Még nincs tömeges ügy — Új ügy → Tömeges ügyintézés.</div>'}
        </div>
        <div class="cv-foot">
          ${irhat() && BulkCase.hasznalhato()
            ? '<button class="btn btn-primary btn-sm" id="cv-new-bulk">Új tömeges ügy</button>' : ''}
          ${torolhet ? `<button class="btn btn-ghost btn-sm cv-del" id="cv-batch-del" ${jeloltDb ? '' : 'disabled'}
              >Kijelöltek törlése${jeloltDb ? ` (${jeloltDb})` : ''}</button>` : ''}
          <span class="cv-count">${lista.length} köteg</span>
        </div>
      </div>`;
  }

  // ── Dolgozók ───────────────────────────────────────────────────────────────

  /** A dolgozó nyitott meghosszabbítási ügye, ha van. */
  function nyitottHosszabbitas(employeeId) {
    try {
      return CaseRepo.forEmployee(employeeId)
        .find(c => !c.closedAt && c.type === 'rp_hosszabbitas') || null;
    } catch { return null; }
  }

  /**
   * MINDEN dolgozó, nem csak a 90 napon belül lejárók — ez a nézet a belépő
   * ahhoz, hogy valakire egyáltalán ügyet lehessen nyitni. A napszámot a
   * `suggestRenewals` adja (ugyanaz a dátumszámítás, mint az áttekintőn);
   * akit az kihagy — nincs lejárata, vagy már van nyitott meghosszabbítása —,
   * azt utána fűzzük hozzá. Nyitott ügyű dolgozóra kattintva az ÜGY nyílik
   * meg, nem egy új: különben egy kattintással duplán nyitnánk ugyanazt.
   */
  function dolgozoLista() {
    let mind = [];
    try { mind = EmployeeRepo.all(); } catch { return []; }

    let sorok = [];
    try { sorok = CaseRepo.suggestRenewals(mind, { belul: Infinity }); }
    catch { sorok = []; }

    // A hozzáfűzés sorrendje adja a nap szerinti rendezést: a `suggestRenewals`
    // lejárat szerint rendezve ad, a napszám nélküliek utánuk kerülnek.
    const megvan = new Set(sorok.map(j => j.employee.id));
    for (const emp of mind) {
      if (megvan.has(emp.id)) continue;
      sorok.push({ employee: emp, expiresAt: null, daysLeft: null });
    }
    for (const j of sorok) j.nyitottUgy = nyitottHosszabbitas(j.employee.id);

    if (state.kereses) {
      const needle = state.kereses.toLowerCase();
      sorok = sorok.filter(j => dolgozoNeve(j.employee.id).toLowerCase().includes(needle));
    }

    if (state.dRend === 'nev') {
      const nev = new Map(sorok.map(j => [j.employee.id, dolgozoNeve(j.employee.id)]));
      sorok.sort((a, b) => nev.get(a.employee.id).localeCompare(nev.get(b.employee.id), 'hu'));
    }
    return state.dIrany > 0 ? sorok : sorok.reverse();
  }

  function napSzoveg(n) {
    if (n == null)  return 'nincs lejárat';
    if (n < 0)      return `${-n} napja lejárt`;
    if (n === 0)    return 'ma jár le';
    return `${n} nap`;
  }

  function ugyAllapot(c) {
    try {
      return CaseTypes.statusLabel(c.type, c.status || CaseTypes.firstStatus(c.type));
    } catch { return 'nyitott ügy'; }
  }

  function dFejlecHtml(oszlop, cimke) {
    const aktiv = state.dRend === oszlop;
    return `
      <th class="cv-th cv-th--sort ${aktiv ? 'is-sorted' : ''}"
          aria-sort="${aktiv ? (state.dIrany > 0 ? 'ascending' : 'descending') : 'none'}"><button
          type="button" class="cv-th__btn" data-dsort="${oszlop}">${escHtml(cimke)}<span
          class="cv-th__arrow" aria-hidden="true">${aktiv ? (state.dIrany > 0 ? '▲' : '▼') : ''}</span></button></th>`;
  }

  function dolgozoSorHtml(j) {
    const lejart = j.daysLeft != null && j.daysLeft < 0;
    return `
      <tr class="cv-tr ${lejart ? 'cv-tr--lejart' : ''}" tabindex="0"
          ${j.nyitottUgy ? `data-open-case="${escHtml(j.nyitottUgy.id)}" title="Nyitott meghosszabbítási ügy — megnyitás"`
                         : `data-new-for="${escHtml(j.employee.id)}" title="Új ügy nyitása"`}>
        <td class="cv-td--nev"><span class="cv-t__nev">${escHtml(dolgozoNeve(j.employee.id))}</span></td>
        <td class="cv-td--date">${escHtml(j.expiresAt || '—')}</td>
        <td class="cv-td--due ${lejart ? 'is-late' : ''}">${escHtml(napSzoveg(j.daysLeft))}</td>
        <td>${j.nyitottUgy ? escHtml(ugyAllapot(j.nyitottUgy))
             : j.employee.noRenewal ? '<span class="cv-id">nem hosszabbítjuk</span>'
             : '<span class="cv-id is-none">nincs nyitott ügy</span>'}</td>
        <td class="cv-td--go">${j.nyitottUgy ? 'Megnyitás' : (irhat() ? 'Ügy nyitása' : '')}</td>
      </tr>`;
  }

  function dolgozokHtml() {
    const sorok = dolgozoLista();
    return `
      <div class="cv-page">
        <div class="cv-toolbar">
          <input type="search" id="cv-search" class="field-input cv-search"
                 placeholder="Keresés név szerint" value="${escHtml(state.kereses)}">
        </div>
        <div class="cv-table-wrap">
          ${sorok.length ? `
            <table class="data-table cv-table cv-table--emp">
              <thead><tr>
                ${dFejlecHtml('nev', 'Név')}
                <th class="cv-th">Engedély lejárata</th>
                ${dFejlecHtml('nap', 'Hátralévő idő')}
                <th class="cv-th">Meghosszabbítás</th>
                <th class="cv-th cv-th--go"></th>
              </tr></thead>
              <tbody>${sorok.map(dolgozoSorHtml).join('')}</tbody>
            </table>`
          : '<div class="cv-empty">Nincs a keresésnek megfelelő dolgozó.</div>'}
        </div>
        <div class="cv-foot">
          ${irhat() ? '<button class="btn btn-primary btn-sm" id="cv-new">Új ügy</button>' : ''}
          <span class="cv-count">${sorok.length} dolgozó</span>
        </div>
      </div>`;
  }

  // ── Részletező ─────────────────────────────────────────────────────────────

  /**
   * A fejléc ‹ › lépkedése. Csak az Ügyek nézetben van értelme: ott a
   * „következő ügy" a szűrt lista következő sora. Az áttekintőről nyitott
   * ügynek nincs ilyen szomszédja — ott a Vissza az egyetlen kiút.
   */
  function lepkedesHtml() {
    if (state.nezet !== 'ugyek') return '';
    const lista = szurtLista();
    const i = lista.findIndex(c => c.id === state.kivalasztott);
    if (i === -1) return '';
    return `
      <div class="cv-step">
        <button class="cv-stepbtn" id="cv-prev" type="button" ${i === 0 ? 'disabled' : ''}
                title="Előző ügy a listában">‹</button>
        <span class="cv-step__num">${i + 1} / ${lista.length}</span>
        <button class="cv-stepbtn" id="cv-next" type="button"
                ${i === lista.length - 1 ? 'disabled' : ''}
                title="Következő ügy a listában">›</button>
      </div>`;
  }

  function reszletHtml() {
    const c = CaseRepo.get(state.kivalasztott);
    if (!c) return `
      <div class="cv-page">
        <div class="cv-dhead">
          <button class="cv-backbtn" id="cv-back" type="button">‹ Vissza</button>
        </div>
        <div class="ct-empty">Az ügy már nem létezik.</div>
      </div>`;

    const emp = EmployeeRepo.get(c.employeeId);

    // A fejléc alcíme összefogja, amit eddig a sor és az idővonal külön mondott:
    // típus, állapot, a két azonosító és a határidő. Ez az a négy-öt adat, ami
    // miatt eddig vissza kellett lépni a listára.
    const kotegDb = c.batchId ? CaseRepo.batch(c.batchId).length : 0;
    const alcim = [
      CaseTypes.title(c),
      kotegDb ? `tömeges (${kotegDb} dolgozó)` : '',
      CaseRepo.allapotSzoveg(c),
      c.ehNumber   ? (onCimkezett('EH', c.ehNumber) ? c.ehNumber : `EH ${c.ehNumber}`) : '',
      c.fileNumber ? `ikt. ${c.fileNumber}` : '',
      c.closedAt ? '' : CaseRepo.deadlineText(c),
    ].filter(Boolean).join(' · ');

    const torzs = state.lap === 'eh'
      ? (emp ? CaseEh.render(c, emp)
             : '<div class="ct-empty">A dolgozó rekordja nem található.</div>')
      : CaseTimeline.render(c, dolgozoMezoi(c.employeeId));

    // Az EH-panel a teljes magasságot kapja: kitöltés közben az idővonal alatt
    // sosem látszana a lényeg, és pont ez a munkamenet a cél. Ezért a műveleti
    // sor csak az idővonal mellett jelenik meg.
    const muveletek = (state.lap === 'eh' || !irhat()) ? '' : `
      <div class="cv-actions">
        <button class="btn btn-ghost btn-sm" id="cv-edit">Adatok szerkesztése</button>
        ${c.closedAt ? '' : '<button class="btn btn-primary btn-sm" id="cv-advance">Státusz rögzítése</button>'}
        ${generalhat() ? `<button class="btn btn-secondary btn-sm" id="cv-docs"
            title="Az ügy iratai az ügytípus listája szerint">Iratok elkészítése</button>` : ''}
        ${atutalhat() ? '<button class="btn btn-secondary btn-sm" id="cv-fee">Díj a kötegbe</button>' : ''}
        ${kotegDb ? `<button class="btn btn-secondary btn-sm" id="cv-batch"
            title="A köteg dolgozói együtt — dokumentumok generálása">Tömeges ügy (${kotegDb} dolgozó)</button>` : ''}
        ${torolhetMost() ? `<details class="cv-more">
          <summary class="btn btn-ghost btn-sm" aria-label="További műveletek">…</summary>
          <div class="cv-more__menu">
            <button class="btn-link cv-del" id="cv-delete" type="button">Ügy végleges törlése…</button>
          </div>
        </details>` : ''}
      </div>`;

    return `
      <div class="cv-page cv-page--detail">
        <div class="cv-dhead">
          <button class="cv-backbtn" id="cv-back" type="button"
                  title="Vissza a listához (Esc)">‹ Vissza</button>
          <div class="cv-dhead__who">
            ${emp ? `<button type="button" class="cv-dhead__nev cv-dhead__link" id="cv-emp"
                       title="A dolgozó adatlapja">${escHtml(dolgozoNeve(c.employeeId))}</button>`
                  : `<span class="cv-dhead__nev">${escHtml(dolgozoNeve(c.employeeId))}</span>`}
            <span class="cv-dhead__sub">${escHtml(alcim)}</span>
          </div>
          ${lepkedesHtml()}
        </div>
        <div class="cv-tabs">
          <button class="cv-tab ${state.lap === 'idovonal' ? 'is-active' : ''}" data-lap="idovonal">Idővonal</button>
          <button class="cv-tab ${state.lap === 'eh' ? 'is-active' : ''}" data-lap="eh">Enter Hungary</button>
        </div>
        <div class="cv-dbody">${torzs}</div>
        ${muveletek}
      </div>`;
  }

  // ── Kimutatás ──────────────────────────────────────────────────────────────

  /**
   * Ügy- és dolgozói kimutatás xlsx-be. A gomb a kiírás idejére letilt: a
   * munkafüzet felépítése pár száz ügynél is érezhető, és a dupla kattintás
   * két letöltést indítana.
   */
  async function exportXlsx(gomb) {
    const eredeti = gomb.textContent;
    gomb.disabled = true;
    gomb.textContent = 'Mentés…';
    try {
      const { buffer, ugyekSzama, dolgozokSzama } = await CaseXlsx.toBuffer();
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      if (typeof saveAs === 'function') saveAs(blob, CaseXlsx.suggestFilename());
      else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = CaseXlsx.suggestFilename();
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      }
      toast(`${ugyekSzama} ügy és ${dolgozokSzama} dolgozó mentve`, 'success');
    } catch (e) {
      BevLogger.error('CASE_XLSX', 'Ügykimutatás mentése sikertelen', e.message, '');
      toast('A mentés nem sikerült: ' + e.message, 'error');
    } finally {
      gomb.disabled = false;
      gomb.textContent = eredeti;
    }
  }

  // ── Törlés ─────────────────────────────────────────────────────────────────

  /**
   * Ügy végleges törlése.
   *
   * A dolgozót nem kell külön „visszaállítani" a lejárók közé: a Dolgozók
   * nézet a NYITOTT ügyekből számol élőben, ezért az ügy eltűnésével a
   * dolgozó magától visszakapja a napszámát. Ami viszont NEM áll vissza, azt
   * ki kell írni — a lezáráskor rögzített új azonosító a dolgozónál marad.
   */
  function torlesMegerosites(caseId) {
    const c = CaseRepo.get(caseId);
    if (!c) { toast('Az ügy nem található', 'error'); return; }

    const nev  = dolgozoNeve(c.employeeId);
    const db   = (c.events || []).length;
    const lejar = (dolgozoMezoi(c.employeeId) || {}).expiration_of_rp;

    showDialog({
      title: 'Ügy végleges törlése',
      body: `
        <p style="font-size:13px;margin-bottom:10px">
          Biztosan véglegesen törlöd <b>${escHtml(nev)}</b>
          „${escHtml(CaseTypes.title(c))}" ügyét?
        </p>
        <ul class="sv-warn-list">
          <li><b>${db}</b> idővonal-bejegyzés elvész — köztük a rögzített
              státuszváltások és a hozzájuk fűzött megjegyzések.</li>
          ${c.producedId ? `<li>A lezáráskor rögzített azonosító
              (<b>${escHtml(c.producedId.value)}</b>) <b>a dolgozónál marad</b> —
              a törlés nem vonja vissza. Ha az is hibás, a Nyilvántartás fülön
              javítsd.</li>` : ''}
          ${lejar && !c.closedAt && c.type === 'rp_hosszabbitas'
            ? `<li>${escHtml(nev)} visszakerül a lejáró engedélyesek közé
                 (${escHtml(lejar)}), és újra nyitható rá ügy.</li>` : ''}
        </ul>
        <p class="ef-hint">
          A törlés a <code>data/backup/</code> mappából állítható vissza,
          ha adatmappát használsz.
        </p>`,
      footer: `
        <button class="btn btn-ghost btn-sm" onclick="closeDialog()">Mégse</button>
        <button class="btn btn-danger btn-sm" id="cv-delete-confirm">Végleges törlés</button>`,
    });

    document.getElementById('cv-delete-confirm').addEventListener('click', async () => {
      try {
        CaseRepo.destroy(caseId);
        await CaseRepo.flush();
        closeDialog();
        BevLogger.info('UGY_TORLES', `Ügy törölve: ${nev} – ${CaseTypes.label(c.type)}`,
                       '', `esemenyek=${db}`);
        // A kijelölés a törölt ügyre mutatna: a részletező „már nem létezik"-et
        // írna ki, ami zavaróbb, mint maga a lista.
        state.kivalasztott = null;
        toast('✓ Ügy törölve', 'success');
        render();
      } catch (e) {
        toast('A törlés nem sikerült: ' + e.message, 'error');
      }
    });
  }

  /**
   * Kijelölt kötegek végleges törlése, minden ügyükkel. A nyilvántartásba írt
   * cím marad — ezt ki kell mondani, különben a törlést visszavonásnak hinnék.
   */
  function kotegTorlesMegerosites() {
    const kotegek = BulkCase.kotegek().filter(k => state.kotegJelolt.has(k.batchId));
    if (!kotegek.length) return;
    const ugyDb = kotegek.reduce((n, k) => n + k.ugyek.length, 0);
    showDialog({
      title: 'Tömeges ügyek törlése',
      body: `
        <p style="font-size:13px;margin-bottom:10px">
          Biztosan véglegesen törlöd a kijelölt <b>${kotegek.length}</b> köteget?
          Összesen <b>${ugyDb}</b> ügy törlődik.
        </p>
        <ul class="sv-warn-list">
          ${kotegek.map(k => `<li>${escHtml(k.openedAt || '')} · ${escHtml(CaseTypes.label(k.tipus))} ·
             ${k.ugyek.length} dolgozó${k.nyitott < k.ugyek.length ? ` (${k.ugyek.length - k.nyitott} lezárt ügy is)` : ''}</li>`).join('')}
        </ul>
        <ul class="sv-warn-list">
          <li>Az ügyek idővonala (státuszok, megjegyzések, EH szám, iktatószám) elvész.</li>
          <li>A nyilvántartásba rögzített adatok (pl. az új cím) <b>maradnak</b> — a törlés nem
              állítja vissza őket. A régi érték a Nyilvántartás → Legutóbbi változások listában látszik.</li>
          <li>A már legenerált fájlok a mappában maradnak.</li>
        </ul>
        <p class="ef-hint">A törlés a <code>data/backup/</code> mappából állítható vissza,
          ha adatmappát használsz.</p>`,
      footer: `
        <button class="btn btn-ghost btn-sm" onclick="closeDialog()">Mégse</button>
        <button class="btn btn-danger btn-sm" id="cv-batch-del-confirm">Végleges törlés (${ugyDb} ügy)</button>`,
    });
    document.getElementById('cv-batch-del-confirm').addEventListener('click', async () => {
      try {
        const db = await BulkCase.torol(kotegek.map(k => k.batchId));
        closeDialog();
        BevLogger.info('UGY_TORLES', `${kotegek.length} tömeges köteg törölve (${db} ügy)`, '', '');
        state.kotegJelolt.clear();
        toast(`✓ ${kotegek.length} köteg törölve (${db} ügy)`, 'success');
        render();
      } catch (e) {
        toast('A törlés nem sikerült: ' + e.message, 'error');
      }
    });
  }

  // ── Megjelenítés ───────────────────────────────────────────────────────────

  function valt(nezet) {
    state.nezet = nezet;
    state.kivalasztott = null;
    Settings.setUser('cases_view', nezet);
    render();
  }

  /** Ügy megnyitása — a nézet marad, a részletező kerül fölé. */
  function megnyit(id) {
    state.kivalasztott = id;
    render();
  }

  /**
   * Engedélyezett kérelem → a munkaviszony-bejelentés ügye az Enter Hungary
   * fülön (ott az EH sorrendjében másolható minden adata). Nem kérdez: ami
   * kell, az a kérelemben van (döntés napja, iktatószám, a SAP-nál megadott
   * Új belépés). Ha még nincs bejelentés-ügy, most jön létre.
   */
  function bejelentesNyit(c) {
    try {
      const uj = !CaseRepo.bejelentesUgye(c);
      const b = CaseRepo.bejelentesInditasa(c.id);
      state.lap = 'eh';
      megnyit(b.id);
      if (uj) toast('✓ Bejelentés megnyitva — határidő: ' + CaseTimeline.huDatum(b.dueAt), 'success');
      if (!(c.sap && c.sap.belepes)) {
        toast('Az Új belépés még nincs megadva: a SAP-táblázat párbeszédében add meg — '
            + 'a „Foglalkoztatás megkezdése” onnan jön.', 'warn');
      }
    } catch (e) { toast(e.message, 'error'); }
  }

  /**
   * „Új ügy” → két út: egy dolgozó (a megszokott űrlap) vagy tömeges
   * ügyintézés. A két csempe egyforma (2026-10-27: a felhasználó kérte).
   */
  function ujUgyValaszto() {
    const tomegesOk = BulkCase.hasznalhato();
    showDialog({
      title: 'Új ügy',
      body: `
        <div class="nu-grid">
          <button type="button" class="nu-tile" id="nu-egy">
            <span class="nu-tile__cim">Egy dolgozó ügyintézése</span>
            <span class="nu-tile__sub">Egy ügy egy dolgozóra — a megszokott űrlap.</span>
          </button>
          <button type="button" class="nu-tile" id="nu-tomeges" ${tomegesOk ? '' :
            'disabled title="Ehhez az ügyek és a nyilvántartás írása is kell."'}>
            <span class="nu-tile__cim">Tömeges ügyintézés</span>
            <span class="nu-tile__sub">Több dolgozó egyszerre — pl. közös új szálláshely:
              az adatok frissítése, dolgozónként egy ügy és az iratok generálása egy helyen.</span>
          </button>
        </div>`,
      footer: '<button class="btn btn-ghost btn-sm" onclick="closeDialog()">Mégse</button>',
    });
    document.getElementById('nu-egy').addEventListener('click', () => {
      closeDialog();
      CaseForm.open({ onSaved: id => megnyit(id) });
    });
    document.getElementById('nu-tomeges').addEventListener('click', () => {
      closeDialog();
      tomegesNyit();
    });
  }

  /** A tömeges oldal a fül teljes területét kapja; Vissza → ahonnan jöttünk. */
  function tomegesNyit(batchId = null) {
    state.tomeges = true;
    BulkCase.open(container, {
      batchId,
      onClose: () => { state.tomeges = false; render(); },
    });
  }

  function render() {
    if (!container) return;
    if (state.tomeges) return;   // a tömeges oldal magát rajzolja (BulkCase)
    // Jog nélkül a mentett „Átutalások” nézet sem nyílik meg (a gombja nem látszik)
    if (state.nezet === 'atutalasok' && !atutalhat()) state.nezet = 'attekintes';

    if (!keszAll()) {
      container.innerHTML = `
        <div class="cv-notready">
          Előbb válaszd ki az adatmappát a <strong>Nyilvántartás</strong> fülön.
        </div>`;
      return;
    }

    // Ugyanazon a nézeten (pl. mentés vagy jogcímváltás után) a görgetés a
    // helyén marad — a teljes újrarajzolás eddig a lap tetejére dobott.
    const nezetKulcs = `${state.nezet}|${state.kivalasztott}|${state.lap}`;
    const gorgetes = nezetKulcs === utolsoNezet
      ? [...container.querySelectorAll(GORGETOK)].map(g => g.scrollTop) : null;
    utolsoNezet = nezetKulcs;

    container.innerHTML = `${navHtml()}<div class="cv-view" id="cv-view"></div>`;

    container.querySelectorAll('.cv-viewbtn').forEach(gomb => {
      gomb.addEventListener('click', () => valt(gomb.dataset.nezet));
    });
    const exportGomb = container.querySelector('#cv-export');
    if (exportGomb) exportGomb.addEventListener('click', () => exportXlsx(exportGomb));

    const el = container.querySelector('#cv-view');

    // Az Átutalások saját modul, és saját gyökeret kap – ott nincs mit kötni.
    if (!state.kivalasztott && state.nezet === 'atutalasok') {
      TransfersView.render(el);
      return;
    }

    if (state.kivalasztott)                el.innerHTML = reszletHtml();
    else if (state.nezet === 'attekintes') el.innerHTML =
      `<div class="cv-page cv-page--scroll">${irhat() ? `
        <div class="cv-dash-tools">
          <button class="btn btn-ghost btn-sm" id="cv-case-tpl" type="button"
                  title="Mely sablonok kellenek egy ügytípushoz — a tömeges generálás ezeket jelöli ki előre">Ügytípus-sablonok…</button>
        </div>` : ''}${CasesDashboard.render({ irhat: irhat() })}</div>`;
    else if (state.nezet === 'dolgozok')   el.innerHTML = dolgozokHtml();
    else if (state.nezet === 'tomeges')    el.innerHTML = tomegesHtml();
    else                                   el.innerHTML = ugyekHtml();

    bind();
    if (gorgetes) {
      container.querySelectorAll(GORGETOK).forEach((g, i) => {
        if (gorgetes[i]) g.scrollTop = gorgetes[i];
      });
    }
  }

  // ── Események ──────────────────────────────────────────────────────────────

  function bind() {
    const q = s => container.querySelector(s);

    const kereso = q('#cv-search');
    if (kereso) {
      kereso.addEventListener('input', () => {
        state.kereses = kereso.value;
        render();
        const uj = container.querySelector('#cv-search');
        if (uj) { uj.focus(); uj.setSelectionRange(uj.value.length, uj.value.length); }
      });
    }

    // Az áttekintő számláló-csempéi ugyanazt csinálják, mint a szűrőgombok —
    // de át is visznek az Ügyek nézetre: enélkül egy olyan listát szűrnének,
    // ami épp nem látszik.
    // Csak a valódi szűrőgombok: az EH-panel gombjai is `.cv-filter` stílusúak
    // (kézi mezők, fókusz), és a szűrő nélküli kattintás kivitt az ügyből.
    container.querySelectorAll('.cv-filter[data-filter], .dash-osszeg__elem[data-filter]').forEach(b => {
      b.addEventListener('click', () => {
        state.szuro = b.dataset.filter;
        if (state.nezet === 'ugyek') { state.kivalasztott = null; render(); }
        else valt('ugyek');
      });
    });

    container.querySelectorAll('[data-teendo]').forEach(cb => cb.addEventListener('change', () => {
      try { CaseRepo.setTeendo(state.kivalasztott, cb.dataset.teendo, cb.checked); }
      catch (e) { toast(e.message, 'error'); render(); }
    }));
    container.querySelectorAll('[data-teendo-gomb]').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.teendoGomb === 'sap') CaseForm.openSap({ caseId: state.kivalasztott });
      else if (b.dataset.teendoGomb === 'bejelentes') bejelentesNyit(CaseRepo.get(state.kivalasztott));
      else CaseForm.openSorozatszam({ caseId: state.kivalasztott });
    }));

    const tomegesKapcs = q('#cv-tomeges-kapcs');
    if (tomegesKapcs) tomegesKapcs.addEventListener('click', () => {
      state.tomegesLatszik = !state.tomegesLatszik;
      render();
    });
    const tipusSzuro = q('#cv-tipusszuro');
    if (tipusSzuro) tipusSzuro.addEventListener('toggle', () => { state.tipusNyitva = tipusSzuro.open; });
    container.querySelectorAll('[data-tipus]').forEach(cb => cb.addEventListener('change', () => {
      if (cb.checked) state.tipusok.add(cb.dataset.tipus); else state.tipusok.delete(cb.dataset.tipus);
      render();
    }));
    const tipusMind = q('#cv-tipus-mind');
    if (tipusMind) tipusMind.addEventListener('click', () => { state.tipusok.clear(); render(); });

    container.querySelectorAll('[data-sort]').forEach(th => {
      th.addEventListener('click', () => {
        if (state.rend === th.dataset.sort) state.irany = -state.irany;
        else { state.rend = th.dataset.sort; state.irany = 1; }
        Settings.setUser('cases_sort', state.rend);
        Settings.setUser('cases_sort_dir', state.irany);
        render();
      });
    });
    container.querySelectorAll('[data-dsort]').forEach(th => {
      th.addEventListener('click', () => {
        if (state.dRend === th.dataset.dsort) state.dIrany = -state.dIrany;
        else { state.dRend = th.dataset.dsort; state.dIrany = 1; }
        Settings.setUser('cases_emp_sort', state.dRend);
        Settings.setUser('cases_emp_sort_dir', state.dIrany);
        render();
      });
    });

    // A `<tr>` nem gomb, ezért a billentyűkezelés a miénk – enélkül a táblázat
    // csak egérrel lenne járható.
    const sorAktival = (el, fn) => {
      el.addEventListener('click', fn);
      el.addEventListener('keydown', e => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        if (e.target.closest && e.target.closest('input')) return;   // a jelölőnégyzet szóköze
        e.preventDefault();
        fn();
      });
    };

    // A jelölőnégyzet nem nyitja meg az ügyet
    container.querySelectorAll('.cv-tr[data-id]').forEach(tr =>
      sorAktival(tr, e => { if (!(e && e.target.closest('.cv-td--cb'))) megnyit(tr.dataset.id); }));
    container.querySelectorAll('[data-case-cb]').forEach(cb => cb.addEventListener('change', () => {
      if (cb.checked) state.ugyJelolt.add(cb.dataset.caseCb); else state.ugyJelolt.delete(cb.dataset.caseCb);
      render();
    }));
    const mindUgy = q('#cv-case-all');
    if (mindUgy) mindUgy.addEventListener('change', () => {
      state.ugyJelolt = new Set(mindUgy.checked ? szurtLista().map(c => c.id) : []);
      render();
    });
    const ugyIratok = q('#cv-case-docs');
    if (ugyIratok) ugyIratok.addEventListener('click', () => {
      // Hiányzó feltétel: a gomb nem néma — megmondja, mi kell, és odaviszi a fókuszt
      if (!state.ugyJelolt.size) {
        const h = q('#cv-case-docs-hiany');
        if (h) h.textContent = 'Hiányzik: legalább egy kijelölt ügy (a sor elején).';
        const cb = q('[data-case-cb]'); if (cb) cb.focus();
        return;
      }
      CaseDocs.open([...state.ugyJelolt]);
    });
    const uresReset = q('#cv-empty-reset');
    if (uresReset) uresReset.addEventListener('click', () => {
      state.szuro = 'nyitott'; state.kereses = '';
      render();
    });
    const egyIrat = q('#cv-docs');
    if (egyIrat) egyIrat.addEventListener('click', () => CaseDocs.open([state.kivalasztott]));
    // A „típus?” jelvény és a gomb a pótló ablakot nyitja (a jelvénynél nem a sort)
    const celPotlas = () => { if (irhat()) CaseForm.openPurposes({ onSaved: () => render() }); };
    container.querySelectorAll('[data-celpotlas]').forEach(el => el.addEventListener('click', e => {
      e.stopPropagation();
      celPotlas();
    }));
    const celGomb = q('#cv-celpotlas');
    if (celGomb) celGomb.addEventListener('click', celPotlas);
    // A jelölőnégyzet nem nyitja meg a köteget
    container.querySelectorAll('[data-batch]').forEach(el =>
      sorAktival(el, e => { if (!(e && e.target.closest('.cv-td--cb'))) tomegesNyit(el.dataset.batch); }));
    container.querySelectorAll('[data-batch-cb]').forEach(cb => cb.addEventListener('change', () => {
      if (cb.checked) state.kotegJelolt.add(cb.dataset.batchCb); else state.kotegJelolt.delete(cb.dataset.batchCb);
      render();
    }));
    const mind = q('#cv-batch-all');
    if (mind) mind.addEventListener('change', () => {
      state.kotegJelolt = new Set(mind.checked ? BulkCase.kotegek().map(k => k.batchId) : []);
      render();
    });
    const kotegTorles = q('#cv-batch-del');
    if (kotegTorles) kotegTorles.addEventListener('click', kotegTorlesMegerosites);
    const ujKoteg = q('#cv-new-bulk');
    if (ujKoteg) ujKoteg.addEventListener('click', () => tomegesNyit());
    container.querySelectorAll('[data-open-case]').forEach(el =>
      sorAktival(el, () => megnyit(el.dataset.openCase)));
    container.querySelectorAll('[data-new-for]').forEach(el =>
      sorAktival(el, () => {
        if (!irhat()) return;
        CaseForm.open({
          employeeId: el.dataset.newFor, type: 'rp_hosszabbitas',
          onSaved: id => megnyit(id),
        });
      }));
    // K2-döntések (TERV-hosszabbitasi-dontesek.md 3.8): az ügy a döntésre hivatkozik
    container.querySelectorAll('[data-k2-start]').forEach(el =>
      sorAktival(el, () => {
        if (!irhat()) return;
        const emp = EmployeeRepo.get(el.dataset.k2Start);
        const d = emp && Hosszabbitas.allapot(emp).dontes;
        CaseForm.open({
          employeeId: el.dataset.k2Start, type: 'rp_hosszabbitas',
          note: d ? `K2-döntés: hosszabbít — ${d.rogzitette}${d.minoseg !== 'k2'
            ? ` (${Hosszabbitas.MINOSEG[d.minoseg]}, ${d.k2} nevében)` : ''}, ${String(d.at).slice(0, 10)}.` : '',
          onSaved: id => megnyit(id),
        });
      }));
    const jeloles = (id, ertek) => {
      if (!irhat()) return;
      try {
        EmployeeRepo.setNoRenewal(id, ertek, { source: 'k2' });
        toast(ertek ? '✓ Jelölve: nem hosszabbítjuk' : '✓ A jelölés visszavéve', 'success');
      } catch (e) { toast(e.message, 'error'); }
      render();
    };
    container.querySelectorAll('[data-k2-nr]').forEach(el =>
      sorAktival(el, () => jeloles(el.dataset.k2Nr, true)));
    container.querySelectorAll('[data-k2-nr-off]').forEach(el =>
      sorAktival(el, () => jeloles(el.dataset.k2NrOff, false)));

    // A dolgozó neve az ügy fejlécében → az adatlapja (ugyanaz az összesítő,
    // mint a Nyilvántartásban; párbeszéd, így az ügy a háttérben marad).
    const dolgozo = q('#cv-emp');
    if (dolgozo) dolgozo.addEventListener('click', () => {
      const c = CaseRepo.get(state.kivalasztott);
      if (c) EmployeeSummary.open(c.employeeId);
    });

    const vissza = q('#cv-back');
    if (vissza) vissza.addEventListener('click', () => { state.kivalasztott = null; render(); });

    const lep = irany => {
      const lista = szurtLista();
      const cel = lista[lista.findIndex(c => c.id === state.kivalasztott) + irany];
      if (cel) megnyit(cel.id);
    };
    const elozo = q('#cv-prev');
    if (elozo) elozo.addEventListener('click', () => lep(-1));
    const kovetkezo = q('#cv-next');
    if (kovetkezo) kovetkezo.addEventListener('click', () => lep(1));

    const uj = q('#cv-new');
    if (uj) uj.addEventListener('click', ujUgyValaszto);

    const koteg = q('#cv-batch');
    if (koteg) koteg.addEventListener('click', () => {
      const c = CaseRepo.get(state.kivalasztott);
      if (c && c.batchId) tomegesNyit(c.batchId);
    });

    const sablonok = q('#cv-case-tpl');
    if (sablonok) sablonok.addEventListener('click', () => BulkCase.openTemplates());

    const dij = q('#cv-fee');
    if (dij) dij.addEventListener('click', () => {
      const c = CaseRepo.get(state.kivalasztott);
      if (c && TransfersView.addFromCase(c)) render();
    });

    const szerk = q('#cv-edit');
    if (szerk) szerk.addEventListener('click', () => CaseForm.open({
      caseId: state.kivalasztott, onSaved: () => render(),
    }));

    const torol = q('#cv-delete');
    if (torol) torol.addEventListener('click', () => torlesMegerosites(state.kivalasztott));

    const statusz = q('#cv-advance');
    if (statusz) statusz.addEventListener('click', () => CaseForm.openStatus({
      caseId: state.kivalasztott, onSaved: () => render(),
    }));

    // Idővonal-bejegyzés javítása (elgépelt dátum, megjegyzés)
    container.querySelectorAll('.ct-edit').forEach(b => {
      b.addEventListener('click', () => CaseForm.openEvent({
        caseId: state.kivalasztott,
        index: Number(b.dataset.eventIndex),
        onSaved: () => render(),
      }));
    });

    container.querySelectorAll('.cv-tab').forEach(b => {
      b.addEventListener('click', () => { state.lap = b.dataset.lap; render(); });
    });

    if (state.lap === 'eh' && state.kivalasztott) {
      const c = CaseRepo.get(state.kivalasztott);
      const emp = c && EmployeeRepo.get(c.employeeId);
      if (emp) CaseEh.bind(container, c, emp, render);
    }
  }

  return { init, _render: render, _badge: frissitJelzo };
})();
