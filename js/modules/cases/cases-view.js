'use strict';

/**
 * Ügyek fül – az összes dolgozó összes ügye egy helyen.
 *
 * ── Lista + akta (TERV-ux-d-asztali.md D3) ──────────────────────────────────
 * A nézeteket az oldalsáv váltja (Teendők, Minden ügy, ügytípusok, Tömeges
 * ügyek, Átutalások, Lejáró engedélyek). A Teendők, a Minden ügy és a Tömeges
 * ügyek kéthasábos: balra egy sűrű, csoportosított lista, jobbra a kijelölt
 * tétel AKTÁJA — a lista nem tűnik el a megnyitással, és ↑↓-val lehet
 * végigmenni rajta. Az akta fő gombja a következő lépést rögzíti AZONNAL
 * (ahol adat kell, a mező a gomb fölött van), és a HUD-ban Visszavonás jön;
 * a régi, mindenre képes Státusz-ablak a „…” menüben maradt.
 *
 * A korábbi egyhasábos változat oka (keskeny hasábban a hat adat nem fért
 * el) a sorokban él tovább: egy sor = név + határidő, alatta a típus és a
 * hiányok; minden más az aktában van, ahol bőven elfér.
 *
 * A Lejáró engedélyek (D6-ig) és az Átutalások még a régi teljes szélességű
 * nézet; onnan egy ügy megnyitása a Minden ügy listára visz, az ügy aktájával.
 */
const CasesModule = (() => {

  let container = null;

  const SZUROK = [
    { key: 'nyitott', label: 'Nyitott' },
    { key: 'lejart',  label: 'Lejárt' },
    { key: 'surgos',  label: 'Sürgős' },
    // Saját szűrő, mert ez a kérdés önállóan is felmerül: mely beadott ügyhöz
    // nem jött még meg a hatósági azonosító.
    { key: 'hiany',   label: 'Azonosító nélkül' },
    { key: 'lezart',  label: 'Lezárt' },
    { key: 'mind',    label: 'Mind' },
  ];
  const RENDEZES = [['hatarido', 'Határidő (a sürgős elöl)'], ['nev', 'Név'], ['allapot', 'Állapot']];

  // A mentett nézet és rendezés felhasználónkénti — az `init()` tölti be,
  // mert a modul a belépés előtt töltődik, akkor még nincs fiók.
  const state = {
    nezet:   'attekintes',
    szuro:   'nyitott',
    kereses: '',
    kivalasztott: null,    // Minden ügy: a kijelölt ügy (az akta ezt mutatja)
    tSel:    null,         // Teendők: a kijelölt sor (`CasesDashboard.teendoLista` id)
    kSel:    null,         // Tömeges ügyek: a kijelölt köteg
    nyitva:  false,        // keskeny ablakban az akta látszik a lista helyett
    lap:     'akta',       // akta | eh — ügyváltáskor NEM áll vissza:
                           // aki EH-t tölt, sorra veszi a dolgozókat
    rend:    'hatarido',   // hatarido | nev | allapot
    irany:   1,
    dRend:   'nap',        // nap | nev
    dIrany:  1,
    // Nyitva a tömeges ügyintézés oldala (BulkCase)? Amíg igen, a fül nem
    // rajzol újra: az `onChange`-ek nem tüntethetik el a félig kitöltött lépést.
    tomeges: false,
    kotegJelolt: new Set(),   // Tömeges ügyek: Ctrl/Shift-kattintással kijelölt kötegek (törléshez)
    ugyJelolt: new Set(),     // Minden ügy: Ctrl/Shift-kattintással kijelölt ügyek (iratok)
    tomegesLatszik: true,     // a „Tömeges” kapcsoló: látszanak-e a kötegek ügyei
    tipusok: new Set(),       // ügytípus-szűrő; üres = mind
  };

  /** A görgető dobozok — újrarajzoláskor ezek helyzete marad meg. */
  const GORGETOK = '.cv-lista, .cv-akta, .cv-table-wrap, .cv-page--scroll';
  let utolsoNezet = null;

  const keskeny = () => window.matchMedia && window.matchMedia('(max-width: 759px)').matches;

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

    // Esc: az EH-lapról vissza az aktára; keskeny ablakban az aktáról a listára.
    // Csak ha nincs nyitott párbeszéd és nem egy mezőben gépel valaki.
    document.addEventListener('keydown', e => {
      if (!container.classList.contains('active') || state.tomeges) return;
      const dlg = document.getElementById('dialog-overlay');
      if (dlg && dlg.open) return;
      const a = document.activeElement;
      const gepel = a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
      // Ctrl+Enter: az akta fő gombja (mezőből is — a mező épp a gomb adata)
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        const fo = container.querySelector('.cv-akta [data-fo]');
        if (fo && !fo.disabled) { e.preventDefault(); fo.click(); }
        return;
      }
      if (e.key !== 'Escape' || gepel) return;
      if (state.lap === 'eh' && aktaUgy()) {
        e.preventDefault();
        // Fókusz nézetből az Esc előbb csak a fókuszból lép ki
        if (CaseEh.fokuszban()) CaseEh.setFokusz(false); else state.lap = 'akta';
        render();
      } else if (state.nyitva) {
        e.preventDefault();
        state.nyitva = false;
        render();
        container.querySelector('#cv-lista')?.focus();
      }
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

  const jog = k => typeof Auth === 'undefined' || Auth.can(k);
  /** Generálhat-e iratot? */
  const generalhat = () => jog('docgen.generate');
  /** Írhat-e a felhasználó? A próbalapon nincs Auth – ott mindent szabad. */
  const irhat = () => jog('cases.write');
  /** Végleges törlés: külön jog (records.delete, D7) — az írási jog nem elég. */
  const torolhetMost = () => jog('records.delete');
  /** Átutalási kötegek: külön jog (a díjat más is kezelheti, mint az ügyet). */
  const atutalhat = () => jog('transfers.use');
  /** Az ügyek kivitele dolgozói adatot is visz: a nyilvántartás olvasásához kötött. */
  const exportalhat = () => jog('registry.read');

  /** A számlálót az oldalsáv rajzolja (app.js, rajzNav): itt csak szólunk neki. */
  function frissitJelzo() {
    window.dispatchEvent(new Event('docgenNav'));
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

  const ma = () => CaseTypes.isoDate(new Date());
  const masolat = c => JSON.parse(JSON.stringify(c));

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

    // `st:<kulcs>`: nyitott ügyek egyetlen állapotban (a Szűrő menüből)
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
   * azon belül határidő szerint — ez a „mi ég" sorrend.
   */
  function rendez(lista) {
    const rang = { lejart: 0, surgos: 1, nyitott: 2, lezart: 3 };
    const ALLAPOTOK = ['elokeszites', 'beadva', 'hianypotlas', 'elbiralas'];
    const allapotRang = c => {
      const i = ALLAPOTOK.indexOf(c.status || 'elokeszites');
      return i === -1 ? ALLAPOTOK.length : i;
    };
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

  /** A Szűrő gomb felirata és az alcím: mi szűr most. */
  function szuroCimke() {
    if (state.szuro.startsWith('st:')) return CaseTypes.statusLabel('rp_elso', state.szuro.slice(3));
    if (state.szuro === 'teendo') return 'Teendő';
    return (SZUROK.find(f => f.key === state.szuro) || SZUROK[0]).label;
  }

  // ── Eszköztár ──────────────────────────────────────────────────────────────

  const ikonGomb = (id, cim, lbl, svg) => `<button class="ib" id="${id}" type="button" title="${escHtml(cim)}">${svg
    ? `<svg class="i"><use href="#i-${svg}"/></svg>` : ''}<span class="lbl">${escHtml(lbl)}</span></button>`;

  /** A nézet gombjai az eszköztárban (D1): Szűrő, Új …, „…” menü. */
  function eszkoztarRajz(al) {
    const n = state.nezet;
    const listas = ['attekintes', 'ugyek', 'tomeges'].includes(n);
    const html = [
      n === 'ugyek' ? ikonGomb('cv-szuro', 'Szűrés és rendezés', `Szűrő: ${szuroCimke()}`, 'filter') : '',
      irhat() && ['attekintes', 'ugyek', 'dolgozok'].includes(n) ? ikonGomb('cv-new', 'Új ügy', 'Új ügy', 'plus') : '',
      irhat() && n === 'tomeges' && BulkCase.hasznalhato() ? ikonGomb('cv-new-bulk', 'Új tömeges ügy', 'Új tömeges ügy', 'plus') : '',
      listas || n === 'dolgozok' ? '<button class="ib" id="cv-more" type="button" aria-label="További műveletek" title="További műveletek"><svg class="i"><use href="#i-more"/></svg></button>' : '',
    ].join('');
    const slot = eszkoztar('cases', { al, html });
    if (!slot) return;
    const q = s => slot.querySelector(s);
    q('#cv-szuro')?.addEventListener('click', e => nyitMenu(e.currentTarget, szuroMenu()));
    q('#cv-new')?.addEventListener('click', ujUgyValaszto);
    q('#cv-new-bulk')?.addEventListener('click', () => tomegesNyit());
    q('#cv-more')?.addEventListener('click', e => nyitMenu(e.currentTarget, tobbMenu()));
  }

  function szuroMenu() {
    const pipa = (b, t) => (b ? '✓ ' : '  ') + t;
    const valaszt = kulcs => () => { state.szuro = kulcs; state.kivalasztott = null; render(); };
    let bontas = [];
    try { bontas = CasesDashboard.allapotBontas(); } catch { bontas = []; }
    let teendoDb = 0;
    try { teendoDb = CaseRepo.all().filter(c => CaseRepo.nyitottTeendok(c)).length; } catch { /* 0 */ }
    const tipusok = CaseTypes.all();
    return [
      ...SZUROK.map(f => ({ label: pipa(state.szuro === f.key, f.label), fn: valaszt(f.key) })),
      ...(bontas.length > 1 ? ['-', ...bontas.map(a => ({ label: pipa(state.szuro === 'st:' + a.key, `${a.label} (${a.db})`), fn: valaszt('st:' + a.key) }))] : []),
      ...(teendoDb ? [{ label: pipa(state.szuro === 'teendo', `Engedélyezés utáni teendő (${teendoDb})`), fn: valaszt('teendo') }] : []),
      '-',
      { label: pipa(state.tomegesLatszik, 'A tömeges ügyek is'), fn: () => { state.tomegesLatszik = !state.tomegesLatszik; render(); } },
      '-',
      { label: pipa(!state.tipusok.size, 'Minden ügytípus'), fn: () => { state.tipusok.clear(); render(); } },
      ...tipusok.map(t => ({ label: pipa(state.tipusok.has(t.key), t.label.hu), fn: () => {
        if (state.tipusok.has(t.key)) state.tipusok.delete(t.key); else state.tipusok.add(t.key);
        render(); window.dispatchEvent(new Event('docgenNav'));
      } })),
      '-',
      ...RENDEZES.map(([k, l]) => ({ label: pipa(state.rend === k, `Rendezés: ${l}${state.rend === k && state.irany < 0 ? ' ↓' : ''}`), fn: () => {
        if (state.rend === k) state.irany = -state.irany; else { state.rend = k; state.irany = 1; }
        Settings.setUser('cases_sort', state.rend); Settings.setUser('cases_sort_dir', state.irany);
        render();
      } })),
    ];
  }

  function tobbMenu() {
    let celDb = 0;
    try { celDb = CaseRepo.all().filter(c => CaseTypes.needsPurpose(c.type) && !c.purpose).length; } catch { /* 0 */ }
    const m = [];
    if (irhat()) m.push({ label: 'Ügytípus-sablonok…', fn: () => BulkCase.openTemplates(),
      title: 'Mely sablonok kellenek egy ügytípushoz — a generálás ezeket jelöli ki előre' });
    if (irhat() && celDb) m.push({ label: `Engedélytípus pótlása (${celDb})…`, fn: celPotlas });
    if (exportalhat()) m.push({ label: 'Ügyek letöltése (Excel)', fn: () => exportXlsx(),
      title: 'Ügyszámok, iktatószámok és a dolgozói adatok egy Excel-táblázatban' });
    if (!m.length) m.push({ label: 'Nincs további művelet', fn: () => {}, disabled: true });
    return m;
  }

  function celPotlas() { if (irhat()) CaseForm.openPurposes({ onSaved: () => render() }); }

  // ── Lista ──────────────────────────────────────────────────────────────────

  const napRovid = n => CasesDashboard.napRovid(n);
  const napCls = (n, kozel = 7) => n == null ? '' : n < 0 ? 'late' : n <= kozel ? 'soon' : '';

  /**
   * Csoportosított lista: [{ id, csop, sorHtml }] → fejlécek + sorok. A
   * `jelolt` a kijelölt sorok halmaza (a többes kijelölés is ide tartozik).
   */
  function listaHtml(sorok, jelolt, ures, cimke) {
    let html = '', utolso = null;
    const db = new Map();
    for (const s of sorok) db.set(s.csop, (db.get(s.csop) || 0) + 1);
    // Csoportonként saját doboz: így a ragadó fejlécet a következő kitolja, nem takarja
    for (const s of sorok) {
      if (s.csop != null && s.csop !== utolso) {
        html += `${utolso != null ? '</div>' : ''}<div role="group" aria-label="${escHtml(s.csop)}"><div class="gh" role="presentation">${escHtml(s.csop)}<span>${db.get(s.csop)}</span></div>`;
        utolso = s.csop;
      }
      html += `<div class="row${s.cls ? ' ' + s.cls : ''}" role="option" id="r-${escHtml(s.id)}" data-sel="${escHtml(s.id)}"
        aria-selected="${jelolt.has(s.id)}"><span class="t">${escHtml(s.t)}</span><span class="r ${s.rc || ''}">${escHtml(s.r || '')}</span><span class="s">${s.s || ''}</span></div>`;
    }
    if (utolso != null) html += '</div>';
    return `
      <div class="cv-lcol">
        <div class="cv-lkereso"><input type="search" id="cv-search" class="field-input"
             placeholder="${escHtml(state.nezet === 'tomeges' ? 'Keresés: dolgozó, ügytípus' : 'Keresés: név, EH szám, iktatószám')}"
             value="${escHtml(state.kereses)}" aria-label="Keresés a listában"></div>
        <div class="cv-lista" id="cv-lista" role="listbox" tabindex="0" aria-label="${escHtml(cimke)}"
             ${sorok.length ? `aria-activedescendant="r-${escHtml([...jelolt][0] || '')}"` : ''}>
          ${html || `<div class="empty-l">${ures}</div>`}
        </div>
      </div>`;
  }

  /** Minden ügy (és az ügytípus-listák) sorai. */
  function ugySorok() {
    const lista = szurtLista();
    const CSOP = { lejart: 'Lejárt határidő', surgos: 'Sürgős — 14 napon belül', nyitott: 'Nyitott', lezart: 'Lezárva' };
    const csoportos = state.rend === 'hatarido';
    return lista.map(c => {
      const u = CaseRepo.urgency(c);
      const napok = c.closedAt ? null : CaseRepo.daysLeft(c);
      const jel = [];
      if (azonositoHianyos(c)) jel.push(`<b class="miss">${[!c.ehNumber && 'EH', !c.fileNumber && 'ikt.'].filter(Boolean).join(', ')} hiányzik</b>`);
      const td = CaseRepo.nyitottTeendok(c);
      if (td) jel.push(`<b class="${CaseRepo.teendoLejart(c) ? 'late' : ''}">${td} teendő</b>`);
      if (CaseTypes.needsPurpose(c.type) && !c.purpose) jel.push('<b class="miss">típus?</b>');
      if (c.batchId) jel.push('tömeges');
      return {
        id: c.id, csop: csoportos ? CSOP[u] : null,
        t: dolgozoNeve(c.employeeId),
        r: c.closedAt ? (CaseTypes.outcomeLabel(c.outcome) || 'Lezárva') : napRovid(napok),
        rc: c.closedAt ? 'ok' : napCls(napok),
        s: [escHtml(`${CaseTypes.title(c)} · ${CaseRepo.allapotSzoveg(c)}`), ...jel].join(' · '),
      };
    });
  }

  function teendoSorok() {
    let l = [];
    try { l = CasesDashboard.teendoLista(CasesDashboard.adatok()); } catch { l = []; }
    if (state.kereses) {
      const q = state.kereses.toLowerCase();
      l = l.filter(x => (x.nev + ' ' + x.al).toLowerCase().includes(q));
    }
    return l;
  }

  function kotegek() {
    let l = [];
    try { l = BulkCase.kotegek(); } catch { l = []; }
    if (state.kereses) {
      const q = state.kereses.toLowerCase();
      l = l.filter(k => (CaseTypes.label(k.tipus) + ' ' + k.ugyek.map(c => dolgozoNeve(c.employeeId)).join(' ')).toLowerCase().includes(q));
    }
    return l.sort((a, b) => (b.nyitott ? 1 : 0) - (a.nyitott ? 1 : 0) || String(b.openedAt).localeCompare(String(a.openedAt)));
  }

  /** A kijelölés érvényes marad-e: ha a tétel eltűnt a listából, az első jön. */
  function igazit(sorok, kulcs) {
    if (!sorok.some(s => s.id === state[kulcs])) state[kulcs] = sorok.length ? sorok[0].id : null;
  }

  // ── Akta ───────────────────────────────────────────────────────────────────

  const kv = (k, v, cls = '') => `<div class="kv"><span class="lab">${k}</span><span class="v ${cls}">${v}</span></div>`;
  const menuGomb = id => `<button class="ib" id="${id}" type="button" aria-label="További műveletek" title="További műveletek"><svg class="i"><use href="#i-more"/></svg></button>`;
  const vissza = () => `<button type="button" class="ib akta-back" id="cv-back"><svg class="i"><use href="#i-back"/></svg>Lista</button>`;
  function fej(mono, cim, al, empId = null) {
    return `${vissza()}
      <div class="akta-fej"><span class="mono">${escHtml(mono)}</span><div>
        <h2>${empId ? `<button type="button" class="akta-nev" data-emp="${escHtml(empId)}" title="A dolgozó adatlapja">${escHtml(cim)}</button>` : escHtml(cim)}</h2>
        <p>${al}</p></div></div>`;
  }

  /** Az ügy aktája. `ok`: miért van a Teendők között (note-box a fejléc alatt). */
  function ugyAktaHtml(c, ok = '') {
    const emp = EmployeeRepo.get(c.employeeId);
    const statuszok = CaseTypes.statusesOf(c.type);
    const i = statuszok.findIndex(s => s.key === (c.status || CaseTypes.firstStatus(c.type)));
    const kotegDb = c.batchId ? CaseRepo.batch(c.batchId).length : 0;
    const napok = c.closedAt ? null : CaseRepo.daysLeft(c);
    const iratok = CaseTypes.templatesFor(c.type, c.purpose);
    return fej(DocgenKeret.monogram(dolgozoNeve(c.employeeId)), dolgozoNeve(c.employeeId),
        escHtml([CaseTypes.title(c), kotegDb ? `tömeges (${kotegDb} dolgozó)` : ''].filter(Boolean).join(' · ')), emp ? c.employeeId : null) +
      `<div class="prog" aria-hidden="true">${statuszok.map((s, j) => `<span class="${j < i || c.closedAt ? 'done' : j === i ? 'now' : ''}"></span>`).join('')}</div>
       <div class="prog-l"><span><b>${escHtml(CaseRepo.allapotSzoveg(c))}</b>${c.closedAt ? '' : ` — ${i + 1}. lépés a ${statuszok.length}-ből`}</span></div>
       ${c.closedAt ? '' : `<div class="due ${napCls(napok)}"><svg class="i"><use href="#i-${napok != null && napok < 0 ? 'alert' : 'clock'}"/></svg><b>${escHtml(CaseRepo.deadlineText(c))}</b></div>`}
       <div style="height:18px"></div>
       ${ok ? `<div class="note-box warn">${escHtml(ok)}</div>` : ''}
       ${lepesHtml(c)}
       <div class="grp-t"><span>Azonosítók</span>${irhat() ? '<button type="button" id="cv-edit">Szerkesztés</button>' : ''}</div>
       <div class="group">
         ${kv('EH szám', escHtml(c.ehNumber || 'még nincs'), c.ehNumber ? '' : 'miss')}
         ${kv('Iktatószám', escHtml(c.fileNumber || (c.status === 'elokeszites' ? 'a beadás után' : 'még nincs')), c.fileNumber ? '' : 'miss')}
         ${c.validUntil ? kv('Új engedély érvényes', escHtml(CaseTimeline.huDatum(c.validUntil))) : ''}
         ${kotegDb ? `<div class="kv click" id="cv-batch" tabindex="0" role="button"><span>Tömeges ügy</span><span class="v">${kotegDb} dolgozó ›</span></div>` : ''}
       </div>
       <div class="grp-t"><span>Iratok</span>${generalhat() ? '<button type="button" data-iratok>Iratok elkészítése…</button>' : ''}</div>
       <div class="group">${iratok.length ? iratok.map(n => `<div class="kv"><span>${escHtml(n)}</span></div>`).join('')
         : `<div class="kv"><span class="v miss">Ehhez az ügytípushoz nincs sablonlista${irhat() ? ' — „…” › Ügytípus-sablonok' : ''}</span></div>`}</div>
       <div class="grp-t"><span>Idővonal</span></div>
       <div class="group akta-tl">${CaseTimeline.render(c, dolgozoMezoi(c.employeeId))}</div>`;
  }

  /**
   * A következő lépés: ahol adat kell, a mező a fő gomb fölött van — nincs
   * külön ablak (TERV-ux-d-asztali.md 3.: „Ügy státuszának léptetése”).
   */
  function lepesHtml(c) {
    const muvelet = `${generalhat() ? '<button class="btn" type="button" data-iratok>Iratok…</button>' : ''}${menuGomb('cv-akta-menu')}`;
    if (!irhat() || c.closedAt) return `<div class="acts">${muvelet}</div>`;
    const { fo, mellek } = CaseTypes.kovetkezoLepes(c.type, c.status || CaseTypes.firstStatus(c.type));
    if (!fo) return `<div class="acts">${muvelet}</div>`;
    const elso = (c.status || 'elokeszites') === 'elokeszites';
    const azonosit = !!(CaseTypes.byKey(c.type) || {}).producesIdentifier;
    const mezok = [
      elso && !c.ehNumber ? `<div class="kv"><label class="lab" for="cv-f-eh">EH szám <small>(ha már megvan)</small></label><input class="in" id="cv-f-eh" placeholder="EH…" autocomplete="off"></div>` : '',
      !elso && !c.fileNumber ? `<div class="kv"><label class="lab" for="cv-f-ikt">Iktatószám <small>(ha már megvan)</small></label><input class="in" id="cv-f-ikt" autocomplete="off"></div>` : '',
      fo.terminal ? `<div class="kv"><label class="lab" for="cv-f-ki">Kimenetel</label><select class="in" id="cv-f-ki">${CaseTypes.outcomes().map(o => `<option value="${escHtml(o.key)}">${escHtml(o.label)}</option>`).join('')}</select></div>` : '',
      fo.terminal && azonosit ? `<div class="kv" id="cv-f-erv-sor"><label class="lab" for="cv-f-erv">Új engedély érvényes <small>(a határozat szerint)</small></label><input class="in" type="date" id="cv-f-erv"></div>` : '',
      `<div class="kv"><label class="lab" for="cv-f-nap">Mikor történt?</label><input class="in" type="date" id="cv-f-nap" value="${ma()}" max="${ma()}"></div>`,
      `<div class="kv"><label class="lab" for="cv-f-note">Megjegyzés</label><input class="in" id="cv-f-note" placeholder="nem kötelező" autocomplete="off"></div>`,
    ].join('');
    return `<div class="grp-t"><span>${fo.terminal ? 'Lezárás' : `Következő lépés: ${escHtml(fo.label)}`}</span></div>
      <div class="group">${mezok}</div>
      <div class="acts" style="margin-top:-10px">
        <button class="btn btn-primary" type="button" data-fo="${escHtml(fo.key)}" title="Ctrl+Enter">${fo.terminal ? 'Lezárás' : `${escHtml(fo.label)} rögzítése`}</button>
        ${mellek ? `<button class="btn" type="button" data-mellek="${escHtml(mellek.key)}">${escHtml(mellek.label)} rögzítése</button>` : ''}
        ${muvelet}
      </div>`;
  }

  /** Az akta „…” menüje: a ritkább műveletek és a régi, teljes Státusz-ablak. */
  function aktaMenu(c) {
    const m = [];
    if (irhat()) {
      m.push({ label: 'Státusz rögzítése…', fn: () => CaseForm.openStatus({ caseId: c.id, onSaved: () => render() }),
        title: 'Bármelyik állapot, régebbi dátummal is' });
      m.push({ label: 'Adatok szerkesztése…', fn: () => CaseForm.open({ caseId: c.id, onSaved: () => render() }) });
    }
    if (EmployeeRepo.get(c.employeeId)) {
      m.push({ label: 'Enter Hungary adatai', k: 'F2 a mezőn', fn: () => { state.lap = 'eh'; render(); } });
      m.push({ label: 'A dolgozó adatlapja', fn: () => EmployeeSummary.open(c.employeeId) });
    }
    if (atutalhat()) m.push({ label: 'Díj a kötegbe', fn: () => { if (TransfersView.addFromCase(c)) render(); } });
    if (c.batchId) m.push({ label: `Tömeges ügy (${CaseRepo.batch(c.batchId).length} dolgozó)`, fn: () => tomegesNyit(c.batchId) });
    if (torolhetMost()) m.push('-', { label: 'Ügy végleges törlése…', danger: true, fn: () => torlesMegerosites(c.id) });
    return m;
  }

  /** Teendők: a nem ügyhöz kötött sorok aktája (soronként egy művelettel). */
  function teendoAktaHtml(x) {
    if (x.fajta === 'ugy') {
      const c = CaseRepo.get(x.caseId);
      return c ? ugyAktaHtml(c, x.ok) : '<p class="empty-l">Az ügy már nem létezik.</p>';
    }
    const emp = EmployeeRepo.get(x.empId);
    const lejar = emp ? (emp.fields || {}).expiration_of_rp : '';
    const FO = { uj: 'Ügy megnyitása…', k2start: 'Ügy megnyitása…', k2nr: 'Átvétel: nem hosszabbítjuk', k2nroff: 'A jelölés visszavétele' };
    const fo = irhat() && FO[x.fajta] ? `<button class="btn btn-primary" type="button" data-fo="${x.fajta}" title="Ctrl+Enter">${FO[x.fajta]}</button>` : '';
    return fej(DocgenKeret.monogram(x.nev), x.nev, escHtml(x.csopCim), emp ? x.empId : null) +
      `<div style="height:18px"></div>
       <div class="note-box">${escHtml(x.ok)}</div>
       <div class="group">${kv('Teendő', escHtml(x.al))}${lejar ? kv('Engedély lejár', escHtml(lejar)) : ''}
         ${['uj', 'k2start'].includes(x.fajta) ? kv('Ügytípus', escHtml(CaseTypes.label('rp_hosszabbitas'))) : ''}</div>
       <div class="acts">${fo}${emp ? '<button class="btn" type="button" data-emp-adatlap>Adatlap</button>' : ''}</div>
       ${!irhat() && FO[x.fajta] ? '<p class="hint" style="margin-top:-14px">A művelethez ügyírási jog kell.</p>' : ''}`;
  }

  /** Tömeges ügyek: a köteg aktája. */
  function kotegAktaHtml(k) {
    const nevek = k.ugyek.map(c => ({ c, n: dolgozoNeve(c.employeeId) })).sort((a, b) => a.n.localeCompare(b.n, 'hu'));
    return fej(String(k.ugyek.length), CaseTypes.label(k.tipus), escHtml(`Tömeges ügy · megnyitva: ${k.openedAt || '—'}`)) +
      `<div class="prog-l" style="margin-top:14px"><span><b>${k.nyitott ? `${k.nyitott} nyitott ügy` : 'Mind lezárva'}</b>${k.ugyek.length - k.nyitott && k.nyitott ? ` · ${k.ugyek.length - k.nyitott} lezárt` : ''}</span></div>
       <div class="acts">
         <button class="btn btn-primary" type="button" data-fo="koteg" title="A köteg öt lépése: adatok, ügyek, iratok (Ctrl+Enter)">Köteg megnyitása</button>
         ${generalhat() ? '<button class="btn" type="button" data-iratok>Iratok…</button>' : ''}
         ${torolhetMost() ? menuGomb('cv-koteg-menu') : ''}
       </div>
       <div class="grp-t"><span>Dolgozók</span></div>
       <div class="group">${nevek.map(({ c, n }) => `<div class="kv click" tabindex="0" role="button" data-ugy="${escHtml(c.id)}"
         title="Az ügy aktája"><span>${escHtml(n)}</span><span class="v">${escHtml(CaseRepo.allapotSzoveg(c))} ›</span></div>`).join('')}</div>`;
  }

  /** Többes kijelölés aktája (Ctrl/Shift-kattintás a listán). */
  function tobbesAktaHtml(cim, nevek, gombok) {
    return fej(String(nevek.length), cim, escHtml(nevek.slice(0, 6).join(', ') + (nevek.length > 6 ? ` és még ${nevek.length - 6}` : ''))) +
      `<div class="acts">${gombok}<button class="btn" type="button" id="cv-jeloles-torol">Kijelölés megszüntetése</button></div>
       <p class="hint" style="margin-top:-14px">Ctrl+kattintás: egy sor hozzáadása vagy elvétele · Shift+kattintás: tartomány.</p>`;
  }

  // ── Dolgozók (Lejáró engedélyek, D6-ig) ────────────────────────────────────

  /** A dolgozó nyitott meghosszabbítási ügye, ha van. */
  function nyitottHosszabbitas(employeeId) {
    try {
      return CaseRepo.forEmployee(employeeId)
        .find(c => !c.closedAt && c.type === 'rp_hosszabbitas') || null;
    } catch { return null; }
  }

  /**
   * MINDEN dolgozó, nem csak a 90 napon belül lejárók — ez a nézet a belépő
   * ahhoz, hogy valakire egyáltalán ügyet lehessen nyitni. Nyitott ügyű
   * dolgozóra kattintva az ÜGY nyílik meg, nem egy új.
   */
  function dolgozoLista() {
    let mind = [];
    try { mind = EmployeeRepo.all(); } catch { return []; }
    let sorok = [];
    try { sorok = CaseRepo.suggestRenewals(mind, { belul: Infinity }); }
    catch { sorok = []; }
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

  function dolgozokHtml(sorok) {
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
      </div>`;
  }

  // ── Kimutatás ──────────────────────────────────────────────────────────────

  /** Ügy- és dolgozói kimutatás xlsx-be. */
  async function exportXlsx() {
    toast('Az ügyek táblázata készül…', 'info', { ms: 2000 });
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
    }
  }

  // ── Törlés ─────────────────────────────────────────────────────────────────

  /**
   * Ügy végleges törlése. A dolgozó magától visszakerül a lejárók közé (a
   * nyitott ügyekből számolunk); ami NEM áll vissza, azt ki kell írni.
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
              a törlés nem vonja vissza. Ha az is hibás, a Nyilvántartásban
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
        <button class="btn btn-ghost btn-sm" data-zar>Mégse</button>
        <button class="btn btn-danger btn-sm" id="cv-delete-confirm">Végleges törlés</button>`,
    });

    document.getElementById('cv-delete-confirm').addEventListener('click', async () => {
      try {
        CaseRepo.destroy(caseId);
        await CaseRepo.flush();
        closeDialog();
        BevLogger.info('UGY_TORLES', `Ügy törölve: ${nev} – ${CaseTypes.label(c.type)}`,
                       '', `esemenyek=${db}`);
        state.kivalasztott = null;
        toast('✓ Ügy törölve', 'success');
        render();
      } catch (e) {
        toast('A törlés nem sikerült: ' + e.message, 'error');
      }
    });
  }

  /**
   * Kötegek végleges törlése, minden ügyükkel. A nyilvántartásba írt cím
   * marad — ezt ki kell mondani, különben a törlést visszavonásnak hinnék.
   */
  function kotegTorlesMegerosites(ids) {
    const kotegek = BulkCase.kotegek().filter(k => ids.includes(k.batchId));
    if (!kotegek.length) return;
    const ugyDb = kotegek.reduce((n, k) => n + k.ugyek.length, 0);
    showDialog({
      title: kotegek.length === 1 ? 'Tömeges ügy törlése' : 'Tömeges ügyek törlése',
      body: `
        <p style="font-size:13px;margin-bottom:10px">
          Biztosan véglegesen törlöd ${kotegek.length === 1 ? 'ezt a köteget' : `a kijelölt <b>${kotegek.length}</b> köteget`}?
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
        <button class="btn btn-ghost btn-sm" data-zar>Mégse</button>
        <button class="btn btn-danger btn-sm" id="cv-batch-del-confirm">Végleges törlés (${ugyDb} ügy)</button>`,
    });
    document.getElementById('cv-batch-del-confirm').addEventListener('click', async () => {
      try {
        const db = await BulkCase.torol(kotegek.map(k => k.batchId));
        closeDialog();
        BevLogger.info('UGY_TORLES', `${kotegek.length} tömeges köteg törölve (${db} ügy)`, '', '');
        state.kotegJelolt.clear();
        state.kSel = null;
        toast(`✓ ${kotegek.length} köteg törölve (${db} ügy)`, 'success');
        render();
      } catch (e) {
        toast('A törlés nem sikerült: ' + e.message, 'error');
      }
    });
  }

  // ── Megjelenítés ───────────────────────────────────────────────────────────

  /**
   * Mély link az oldalsávról (D1): nézet és ügytípus-szűrő, rajzolás nélkül —
   * a fül aktiválása rajzol. A `tipus` nélküli „Minden ügy” a típusszűrőt törli.
   */
  function mutat({ nezet, tipus = null }) {
    if (nezet !== state.nezet) state.kereses = '';
    state.nezet = nezet;
    state.nyitva = false;
    if (state.tomeges) { state.tomeges = false; }
    if (nezet === 'ugyek') state.tipusok = new Set(tipus ? [tipus] : []);
    Settings.setUser('cases_view', nezet);
  }

  /** Az oldalsáv kiemeléséhez: melyik nézet és (egy) típus látszik most. */
  function nezetAllapot() {
    return { nezet: state.nezet, tipus: state.nezet === 'ugyek' && state.tipusok.size === 1 ? [...state.tipusok][0] : null };
  }

  /**
   * Ügy megnyitása bárhonnan (új ügy után, a Lejáró engedélyekből, a
   * bejelentésből): a Minden ügy lista, az ügy aktájával. Ha a mostani szűrő
   * elrejtené, a szűrő „Mind”-re vált — különben az akta üres lenne.
   */
  function megnyit(id) {
    const c = CaseRepo.get(id);
    if (!c) return;
    if (state.nezet !== 'ugyek') state.kereses = '';
    state.nezet = 'ugyek';
    Settings.setUser('cases_view', 'ugyek');
    if (!szurtLista().some(x => x.id === id)) { state.szuro = 'mind'; state.kereses = ''; state.tipusok.clear(); state.tomegesLatszik = true; }
    state.kivalasztott = id;
    state.ugyJelolt.clear();
    state.nyitva = true;
    if (typeof switchTab === 'function' && !container.classList.contains('active')) switchTab('cases');
    render();
    window.dispatchEvent(new Event('docgenNav'));
  }

  /**
   * Engedélyezett kérelem → a munkaviszony-bejelentés ügye az Enter Hungary
   * lapon. Nem kérdez: ami kell, az a kérelemben van.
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
      footer: '<button class="btn btn-ghost btn-sm" data-zar>Mégse</button>',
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

  /**
   * Iratok a kijelöltekhez (Ctrl+I, eszköztár — app.js): a Minden ügy
   * kijelölt ügyei, vagy a Teendők/Tömeges aktájának ügyei.
   * @returns {boolean} kezelte-e (ha nem, a hívó a saját Iratok-útját járja)
   */
  function iratokKijeloltre() {
    if (!container || !container.classList.contains('active') || !generalhat()) return false;
    const ids = aktaUgyIdk();
    if (!ids.length) return false;
    CaseDocs.open(ids);
    return true;
  }

  /** Az akta mögötti ügyek (iratokhoz). */
  function aktaUgyIdk() {
    if (state.nezet === 'ugyek') return state.ugyJelolt.size > 1 ? [...state.ugyJelolt] : state.kivalasztott ? [state.kivalasztott] : [];
    if (state.nezet === 'attekintes') { const c = aktaUgy(); return c ? [c.id] : []; }
    if (state.nezet === 'tomeges') {
      const k = BulkCase.kotegek().find(x => x.batchId === state.kSel);
      return k ? k.ugyek.filter(c => !c.closedAt).map(c => c.id) : [];
    }
    return [];
  }

  /** Az aktában most látszó ügy (Minden ügy vagy egy ügyes Teendő-sor). */
  function aktaUgy() {
    if (state.nezet === 'ugyek' && state.ugyJelolt.size < 2) return CaseRepo.get(state.kivalasztott) || null;
    if (state.nezet === 'attekintes') {
      const x = teendoSorok().find(s => s.id === state.tSel);
      return x && x.fajta === 'ugy' ? CaseRepo.get(x.caseId) || null : null;
    }
    return null;
  }

  function render() {
    if (!container) return;
    if (state.tomeges) return;   // a tömeges oldal magát rajzolja (BulkCase)
    // Jog nélkül a mentett „Átutalások” nézet sem nyílik meg
    if (state.nezet === 'atutalasok' && !atutalhat()) state.nezet = 'attekintes';

    if (!keszAll()) {
      container.innerHTML = `
        <div class="cv-notready">
          Előbb válaszd ki az adatmappát a <strong>Nyilvántartás</strong> fülön.
        </div>`;
      return;
    }

    // Ugyanazon a nézeten (pl. mentés után) a görgetés és a lista fókusza a helyén marad
    const nezetKulcs = state.nezet;
    const gorgetes = nezetKulcs === utolsoNezet
      ? [...container.querySelectorAll(GORGETOK)].map(g => g.scrollTop) : null;
    const listaFokusz = document.activeElement && document.activeElement.id === 'cv-lista';
    utolsoNezet = nezetKulcs;

    container.innerHTML = '<div class="cv-view" id="cv-view"></div>';
    const el = container.querySelector('#cv-view');

    if (state.nezet === 'atutalasok') {
      eszkoztarRajz('');
      TransfersView.render(el);
      return;
    }

    let lista = '', akta = '', al = '';
    if (state.nezet === 'dolgozok') {
      const sorok = dolgozoLista();
      eszkoztarRajz(`${sorok.length} dolgozó`);
      el.innerHTML = dolgozokHtml(sorok);
    } else {
      if (state.nezet === 'attekintes') {
        const l = teendoSorok();
        igazit(l, 'tSel');
        const lejart = l.filter(x => x.jobbCls === 'late').length;
        al = `${l.length} tétel${lejart ? `, ${lejart} lejárt` : ''}`;
        lista = listaHtml(l.map(x => ({ id: x.id, csop: x.csopCim, t: x.nev, r: x.jobb, rc: x.jobbCls, s: escHtml(x.al) })),
          new Set([state.tSel]), state.kereses ? `Nincs találat erre: „${escHtml(state.kereses)}”.`
            : 'Nincs teendő: minden nyitott ügy határidőn belül, és minden lejáró engedélyhez elindult az ügy.', 'Teendők');
        const x = l.find(s => s.id === state.tSel);
        akta = x ? teendoAktaHtml(x) : '';
      } else if (state.nezet === 'tomeges') {
        const l = kotegek();
        igazit(l.map(k => ({ id: k.batchId })), 'kSel');
        for (const id of state.kotegJelolt) if (!l.some(k => k.batchId === id)) state.kotegJelolt.delete(id);
        al = `${l.length} köteg`;
        lista = listaHtml(l.map(k => ({ id: k.batchId, csop: k.nyitott ? 'Folyamatban' : 'Lezárva',
            t: CaseTypes.label(k.tipus), r: k.openedAt || '', rc: '',
            s: escHtml(`${k.ugyek.length} dolgozó: ${k.ugyek.map(c => dolgozoNeve(c.employeeId)).slice(0, 4).join(', ')}${k.ugyek.length > 4 ? ' …' : ''}`) })),
          state.kotegJelolt.size > 1 ? state.kotegJelolt : new Set([state.kSel]),
          state.kereses ? 'Nincs találat.' : 'Még nincs tömeges ügy — Új tömeges ügy.', 'Tömeges ügyek');
        if (state.kotegJelolt.size > 1) {
          const jk = l.filter(k => state.kotegJelolt.has(k.batchId));
          akta = tobbesAktaHtml(`${jk.length} köteg kijelölve`, jk.map(k => `${CaseTypes.label(k.tipus)} (${k.openedAt || ''})`),
            torolhetMost() ? `<button class="btn btn-danger" type="button" id="cv-batch-del">Kijelöltek törlése (${jk.length})…</button>` : '');
        } else {
          const k = l.find(x => x.batchId === state.kSel);
          akta = k ? kotegAktaHtml(k) : '';
        }
      } else {
        const sorok = ugySorok();
        igazit(sorok, 'kivalasztott');
        for (const id of state.ugyJelolt) if (!sorok.some(s => s.id === id)) state.ugyJelolt.delete(id);
        const lejart = sorok.filter(s => s.rc === 'late').length;
        al = `${sorok.length} ügy · ${szuroCimke()}${lejart ? ` · ${lejart} lejárt` : ''}`;
        lista = listaHtml(sorok, state.ugyJelolt.size > 1 ? state.ugyJelolt : new Set([state.kivalasztott]),
          state.kereses || state.szuro !== 'nyitott' || state.tipusok.size
            ? 'Nincs a szűrésnek megfelelő ügy. <button type="button" class="btn-link" id="cv-empty-reset">Szűrők törlése</button>'
            : (irhat() ? 'Még nincs nyitott ügy. Új ügyet az <b>Új ügy</b> gombbal nyithatsz.' : 'Még nincs nyitott ügy. Ügyet az ügyintéző nyit.'),
          'Ügyek');
        if (state.ugyJelolt.size > 1) {
          const ids = [...state.ugyJelolt];
          akta = tobbesAktaHtml(`${ids.length} ügy kijelölve`, ids.map(id => dolgozoNeve((CaseRepo.get(id) || {}).employeeId)),
            generalhat() ? `<button class="btn btn-primary" type="button" data-iratok>Iratok (${ids.length})…</button>` : '');
        } else {
          const c = CaseRepo.get(state.kivalasztott);
          akta = c ? ugyAktaHtml(c) : '';
        }
      }
      eszkoztarRajz(al);

      // Az EH-lap az akta helyén (TERV-ux-d-asztali.md 2.: „lapként nyílik az aktából”)
      const ehUgy = state.lap === 'eh' ? aktaUgy() : null;
      const ehEmp = ehUgy && EmployeeRepo.get(ehUgy.employeeId);
      if (ehEmp) akta = `<button type="button" class="ib" id="cv-eh-vissza" title="Vissza az aktához (Esc)"><svg class="i"><use href="#i-back"/></svg>Akta</button>
        <div class="akta-eh-cim"><b>${escHtml(dolgozoNeve(ehUgy.employeeId))}</b> — ${escHtml(CaseTypes.title(ehUgy))} · Enter Hungary</div>
        ${CaseEh.render(ehUgy, ehEmp)}`;

      el.innerHTML = `<div class="cv-split${state.nyitva ? ' open' : ''}${ehEmp ? ' is-eh' : ''}">${lista}
        <div class="cv-akta" id="cv-akta"><div class="akta">${akta || '<p class="empty-l">Válassz a listából.</p>'}</div></div></div>`;
    }

    bind();
    if (gorgetes) {
      container.querySelectorAll(GORGETOK).forEach((g, i) => {
        if (gorgetes[i]) g.scrollTop = gorgetes[i];
      });
    }
    const lst = container.querySelector('#cv-lista');
    if (lst) {
      const sel = lst.querySelector('.row[aria-selected="true"]');
      if (sel && listaFokusz) sel.scrollIntoView({ block: 'nearest' });
      if (listaFokusz) lst.focus({ preventScroll: true });
    }
  }

  // ── Események ──────────────────────────────────────────────────────────────

  /** Sorválasztás: sima kattintás = egy; Ctrl = hozzáad/elvesz; Shift = tartomány. */
  function valaszt(id, e = {}) {
    const n = state.nezet;
    const kulcs = n === 'attekintes' ? 'tSel' : n === 'tomeges' ? 'kSel' : 'kivalasztott';
    const halmaz = n === 'ugyek' ? state.ugyJelolt : n === 'tomeges' ? state.kotegJelolt : null;
    if (halmaz && (e.ctrlKey || e.metaKey)) {
      if (!halmaz.size && state[kulcs]) halmaz.add(state[kulcs]);
      if (halmaz.has(id)) halmaz.delete(id); else halmaz.add(id);
      state[kulcs] = halmaz.size ? (halmaz.has(id) ? id : [...halmaz][0]) : id;
      if (halmaz.size === 1) { state[kulcs] = [...halmaz][0]; halmaz.clear(); }
    } else if (halmaz && e.shiftKey && state[kulcs]) {
      const ids = [...container.querySelectorAll('.cv-lista .row')].map(r => r.dataset.sel);
      const [a, b] = [ids.indexOf(state[kulcs]), ids.indexOf(id)].sort((x, y) => x - y);
      if (a >= 0) { halmaz.clear(); ids.slice(a, b + 1).forEach(i => halmaz.add(i)); }
    } else {
      if (halmaz) halmaz.clear();
      if (state[kulcs] === id && !state.nyitva) { state.nyitva = true; render(); return; }
      state[kulcs] = id;
      state.nyitva = true;
    }
    render();
  }

  function bind() {
    const q = s => container.querySelector(s);
    const qa = (s, fn) => container.querySelectorAll(s).forEach(fn);

    const kereso = q('#cv-search');
    if (kereso) {
      kereso.addEventListener('input', () => {
        state.kereses = kereso.value;
        render();
        const uj = container.querySelector('#cv-search');
        if (uj) { uj.focus(); uj.setSelectionRange(uj.value.length, uj.value.length); }
      });
      // ↓ a keresőből a listára
      kereso.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { e.preventDefault(); q('#cv-lista')?.focus(); } });
    }

    // ── Lista: kattintás és billentyűk
    const lst = q('#cv-lista');
    if (lst) {
      lst.addEventListener('click', e => {
        const r = e.target.closest('.row[data-sel]');
        if (r) valaszt(r.dataset.sel, e);
      });
      lst.addEventListener('keydown', e => {
        const sorok = [...lst.querySelectorAll('.row[data-sel]')];
        if (!sorok.length) return;
        const most = lst.querySelector('.row[aria-selected="true"]');
        const i = sorok.indexOf(most);
        const lep = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: sorok.length - 1 }[e.key];
        if (lep != null) {
          e.preventDefault();
          const cel = sorok[Math.max(0, Math.min(sorok.length - 1, lep))];
          if (cel && cel !== most) valaszt(cel.dataset.sel, { shiftKey: e.shiftKey && state.nezet !== 'attekintes' });
          return;
        }
        if (e.key === 'Enter' && !e.ctrlKey) {
          e.preventDefault();
          state.nyitva = true;
          render();
          const cel = container.querySelector('.cv-akta input:not([type=hidden]), .cv-akta [data-fo], .cv-akta button');
          cel?.focus();
        }
      });
    }
    q('#cv-empty-reset')?.addEventListener('click', () => {
      state.szuro = 'nyitott'; state.kereses = ''; state.tipusok.clear();
      render(); window.dispatchEvent(new Event('docgenNav'));
    });

    // ── Akta
    q('#cv-back')?.addEventListener('click', () => { state.nyitva = false; render(); q('#cv-lista')?.focus(); });
    q('#cv-eh-vissza')?.addEventListener('click', () => { state.lap = 'akta'; render(); });
    qa('[data-emp]', b => b.addEventListener('click', () => EmployeeSummary.open(b.dataset.emp)));
    qa('[data-emp-adatlap]', b => b.addEventListener('click', () => {
      const x = teendoSorok().find(s => s.id === state.tSel);
      if (x && x.empId) EmployeeSummary.open(x.empId);
    }));
    qa('[data-iratok]', b => b.addEventListener('click', () => {
      const ids = aktaUgyIdk();
      if (ids.length) CaseDocs.open(ids); else toast('Ebben a kötegben nincs nyitott ügy.', 'warn');
    }));
    q('#cv-jeloles-torol')?.addEventListener('click', () => { state.ugyJelolt.clear(); state.kotegJelolt.clear(); render(); });
    q('#cv-batch-del')?.addEventListener('click', () => kotegTorlesMegerosites([...state.kotegJelolt]));
    q('#cv-koteg-menu')?.addEventListener('click', e => nyitMenu(e.currentTarget, [
      { label: 'Tömeges ügy törlése…', danger: true, fn: () => kotegTorlesMegerosites([state.kSel]) }]));
    const aktaMenuGomb = q('#cv-akta-menu');
    if (aktaMenuGomb) aktaMenuGomb.addEventListener('click', () => { const c = aktaUgy(); if (c) nyitMenu(aktaMenuGomb, aktaMenu(c)); });
    q('#cv-edit')?.addEventListener('click', () => { const c = aktaUgy(); if (c) CaseForm.open({ caseId: c.id, onSaved: () => render() }); });
    const koteg = q('#cv-batch');
    if (koteg) {
      const nyit = () => { const c = aktaUgy(); if (c && c.batchId) tomegesNyit(c.batchId); };
      koteg.addEventListener('click', nyit);
      koteg.addEventListener('keydown', e => { if (e.key === 'Enter') nyit(); });
    }
    qa('[data-ugy]', el => {
      el.addEventListener('click', () => megnyit(el.dataset.ugy));
      el.addEventListener('keydown', e => { if (e.key === 'Enter') megnyit(el.dataset.ugy); });
    });

    // Lezárásnál a „Érvényes” csak engedélyezéskor kell
    const ki = q('#cv-f-ki'), ervSor = q('#cv-f-erv-sor');
    if (ki && ervSor) { const f = () => { ervSor.hidden = ki.value !== 'megadva'; }; ki.addEventListener('change', f); f(); }

    qa('[data-fo]', b => b.addEventListener('click', () => foGomb(b.dataset.fo)));
    qa('[data-mellek]', b => b.addEventListener('click', () => lepesRogzit(b.dataset.mellek)));

    // Az idővonal teendői és bejegyzés-javítása (CaseTimeline)
    qa('[data-teendo]', cb => cb.addEventListener('change', () => {
      const c = aktaUgy();
      try { CaseRepo.setTeendo(c.id, cb.dataset.teendo, cb.checked); }
      catch (e) { toast(e.message, 'error'); render(); }
    }));
    qa('[data-teendo-gomb]', b => b.addEventListener('click', () => {
      const c = aktaUgy();
      if (b.dataset.teendoGomb === 'sap') CaseForm.openSap({ caseId: c.id });
      else if (b.dataset.teendoGomb === 'bejelentes') bejelentesNyit(c);
      else CaseForm.openSorozatszam({ caseId: c.id });
    }));
    qa('.ct-edit', b => b.addEventListener('click', () => {
      const c = aktaUgy();
      CaseForm.openEvent({ caseId: c.id, index: Number(b.dataset.eventIndex), onSaved: () => render() });
    }));

    // ── Lejáró engedélyek (táblázat)
    qa('[data-dsort]', th => th.addEventListener('click', () => {
      if (state.dRend === th.dataset.dsort) state.dIrany = -state.dIrany;
      else { state.dRend = th.dataset.dsort; state.dIrany = 1; }
      Settings.setUser('cases_emp_sort', state.dRend);
      Settings.setUser('cases_emp_sort_dir', state.dIrany);
      render();
    }));
    // A `<tr>` nem gomb, ezért a billentyűkezelés a miénk
    const sorAktival = (el, fn) => {
      el.addEventListener('click', fn);
      el.addEventListener('keydown', e => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        fn();
      });
    };
    qa('[data-open-case]', el => sorAktival(el, () => megnyit(el.dataset.openCase)));
    qa('[data-new-for]', el => sorAktival(el, () => {
      if (!irhat()) return;
      CaseForm.open({ employeeId: el.dataset.newFor, type: 'rp_hosszabbitas', onSaved: id => megnyit(id) });
    }));

    if (state.lap === 'eh') {
      const c = aktaUgy();
      const emp = c && EmployeeRepo.get(c.employeeId);
      if (emp) CaseEh.bind(container, c, emp, render);
    }
  }

  /** Az akta fő gombja — a fajtától függ, mit rögzít. */
  function foGomb(fajta) {
    if (fajta === 'koteg') { if (state.kSel) tomegesNyit(state.kSel); return; }
    if (!irhat()) return;
    const x = state.nezet === 'attekintes' ? teendoSorok().find(s => s.id === state.tSel) : null;
    if (x && x.fajta !== 'ugy') {
      const emp = EmployeeRepo.get(x.empId);
      if (fajta === 'uj') {
        CaseForm.open({ employeeId: x.empId, type: 'rp_hosszabbitas', onSaved: id => megnyit(id) });
      } else if (fajta === 'k2start') {
        // K2-döntések (TERV-hosszabbitasi-dontesek.md 3.8): az ügy a döntésre hivatkozik
        const d = emp && Hosszabbitas.allapot(emp).dontes;
        CaseForm.open({
          employeeId: x.empId, type: 'rp_hosszabbitas',
          note: d ? `K2-döntés: hosszabbít — ${d.rogzitette}${d.minoseg !== 'k2'
            ? ` (${Hosszabbitas.MINOSEG[d.minoseg]}, ${d.k2} nevében)` : ''}, ${String(d.at).slice(0, 10)}.` : '',
          onSaved: id => megnyit(id),
        });
      } else if (fajta === 'k2nr' || fajta === 'k2nroff') {
        const ertek = fajta === 'k2nr';
        try {
          EmployeeRepo.setNoRenewal(x.empId, ertek, { source: 'k2' });
          toast(ertek ? `Jelölve: ${x.nev} — nem hosszabbítjuk` : `A jelölés visszavéve: ${x.nev}`, 'success', {
            undo: () => { try { EmployeeRepo.setNoRenewal(x.empId, !ertek, { source: 'k2' }); render(); } catch (e) { toast(e.message, 'error'); } },
          });
        } catch (e) { toast(e.message, 'error'); }
        render();
      }
      return;
    }
    lepesRogzit(fajta);
  }

  /**
   * A következő (vagy a mellék-) lépés rögzítése az akta mezőiből, azonnal.
   * Nem záró lépésnél Visszavonás a HUD-ban (az ügy előző másolata áll vissza);
   * a lezárás a dolgozó lejáratát is átírhatja, ezért ott nincs — helyette a
   * megszokott tájékoztató és előjegyzés jön.
   */
  function lepesRogzit(statusz) {
    const c = aktaUgy();
    if (!c || !irhat()) return;
    const q = s => container.querySelector(s);
    const zaro = CaseTypes.isTerminal(c.type, statusz);
    const opts = { note: q('#cv-f-note')?.value || '', occurredAt: q('#cv-f-nap')?.value || null };
    if (q('#cv-f-eh')?.value.trim()) opts.ehNumber = q('#cv-f-eh').value.trim();
    if (q('#cv-f-ikt')?.value.trim()) opts.fileNumber = q('#cv-f-ikt').value.trim();
    if (zaro) {
      opts.outcome = q('#cv-f-ki')?.value || 'megadva';
      const erv = q('#cv-f-erv');
      if (erv && opts.outcome === 'megadva') {
        if (!erv.value) { toast('Add meg, meddig érvényes az új engedély (a határozatban áll).', 'warn'); erv.focus(); return; }
        opts.validUntil = erv.value;
      }
    }
    const elotte = masolat(c);
    const nev = dolgozoNeve(c.employeeId);
    try {
      CaseRepo.setStatus(c.id, statusz, opts);
    } catch (e) { toast(e.message, 'error'); return; }
    const cimke = CaseTypes.statusLabel(c.type, statusz);
    if (zaro) {
      toast(`Lezárva: ${nev} — ${CaseTypes.outcomeLabel(opts.outcome)}`, 'success');
      CaseForm.tajekoztat(c.id);
    } else {
      toast(`${cimke} rögzítve: ${nev}`, 'success', {
        undo: () => { try { CaseRepo.restore(elotte); toast('Visszavonva', 'info', { ms: 2500 }); } catch (e) { toast(e.message, 'error'); } },
      });
    }
  }

  return { init, mutat, nezetAllapot, atutalasDb, iratokKijeloltre, _render: render, _badge: frissitJelzo };
})();
