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
 * Az Átutalások ugyanígy lista + akta, a saját moduljában (TransfersView).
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
  // Tömeges ügyek szűrője: [kulcs, címke, feltétel a kötegre]
  const KOTEG_SZUROK = [['mind', 'Mind', () => true], ['folyamatban', 'Folyamatban', k => k.nyitott > 0],
                        ['lezarva', 'Lezárva', k => !k.nyitott]];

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
    kotegJelolt: new Set(),   // Tömeges ügyek: Ctrl/Shift-kattintással kijelölt kötegek (törléshez)
    ugyJelolt: new Set(),     // Minden ügy: Ctrl/Shift-kattintással kijelölt ügyek (iratok)
    tomegesLatszik: true,     // a „Tömeges” kapcsoló: látszanak-e a kötegek ügyei
    tipusok: new Set(),       // ügytípus-szűrő; üres = mind
    cel:     null,            // R16: { tipus, cel } — az oldalsáv engedélytípusa egy típuson belül
    kSzuro:  'mind',          // Tömeges ügyek: KOTEG_SZUROK kulcsa
    kTipusok: new Set(),      // Tömeges ügyek: ügytípus-szűrő; üres = mind
  };

  /** A görgető dobozok — újrarajzoláskor ezek helyzete marad meg. */
  const GORGETOK = '.cv-lista, .cv-akta';
  let utolsoNezet = null;

  const keskeny = () => window.matchMedia && window.matchMedia('(max-width: 759px)').matches;

  function init(el) {
    container = el;
    state.nezet  = Settings.getUser('cases_view', 'attekintes');
    // A régi Dolgozók nézet a Nyilvántartás › Lejáró engedélyek lett (D6)
    if (state.nezet === 'dolgozok') state.nezet = 'attekintes';
    state.rend   = Settings.getUser('cases_sort', 'hatarido');
    state.irany  = Settings.getUser('cases_sort_dir', 1);
    CasesDashboard.init({ dolgozoNeve });
    render();
    frissitJelzo();
    oraLep();
    window.addEventListener('docgenTabActivated', e => {
      if (e.detail === 'cases') render();
    });

    // Esc: az EH-lapról vissza az aktára; keskeny ablakban az aktáról a listára.
    // Csak ha nincs nyitott párbeszéd és nem egy mezőben gépel valaki.
    document.addEventListener('keydown', e => {
      if (!container.classList.contains('active')) return;
      const dlg = document.getElementById('dialog-overlay');
      if (dlg && dlg.open) return;
      const a = document.activeElement;
      const gepel = a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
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
    // A tétel-mező mentésekor nem rajzolunk újra (a TransfersView a sort magát
    // frissíti): a Tabbal elért következő mező elvesztené a fókuszt.
    TransferRepo.onChange(() => { if (state.nezet === 'atutalasok' && !TransfersView.csendes()) render(); });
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

  /**
   * Az oldalsáv számlálója: a ki nem fizetett kötegek száma, mint a fejlécben
   * („3 köteg · 2 nincs kifizetve”); a tételszám a súgóba kerül (átnézés 23.).
   */
  function atutalasDb() {
    try {
      const k = TransferRepo.all().filter(TransferRepo.isOpen);
      return { n: k.length, cim: `${k.length} köteg nincs kifizetve (${k.reduce((n, b) => n + b.rows.length, 0)} tétel)` };
    } catch { return { n: 0 }; }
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

  /** Hiányzik-e az iktatószám — munkaviszony-bejelentéshez az Enter Hungary nem ad. */
  const iktHianyzik = c => !c.fileNumber && CaseTypes.hasFileNumber(c.type);

  /** Beadott ügy, amihez még nem jött meg valamelyik hatósági azonosító. */
  function azonositoHianyos(c) {
    return !c.closedAt && (c.status || 'elokeszites') !== 'elokeszites' &&
           (iktHianyzik(c) || !c.ehNumber);
  }

  function szurtLista() {
    let lista = state.kereses ? CaseRepo.search(state.kereses) : CaseRepo.all();

    // Név szerinti kereséshez a dolgozó nevét is nézzük: a CaseRepo.search
    // csak az ügy saját mezőiben keres.
    if (state.kereses) {
      const talalt = new Set(lista.map(c => c.id));
      const needle = EmployeeRepo.keresoForma(state.kereses);
      for (const c of CaseRepo.all()) {
        if (talalt.has(c.id)) continue;
        if (EmployeeRepo.keresoForma(dolgozoNeve(c.employeeId)).includes(needle)) lista.push(c);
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
    if (state.cel && state.tipusok.size === 1 && state.tipusok.has(state.cel.tipus)) {
      lista = lista.filter(c => (c.purpose || '-') === state.cel.cel);
    }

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
    // A Szűrő a lista fejlécében van (a kereső mellett), nem itt: az akta fölött
    // nem látszott, hogy a listát szűri (a felhasználó jelzése, 2026-12-09).
    const html = [
      irhat() && ['attekintes', 'ugyek'].includes(n) ? ikonGomb('cv-new', 'Új ügy', 'Új ügy', 'plus') : '',
      irhat() && n === 'tomeges' && BulkCase.hasznalhato() ? ikonGomb('cv-new-bulk', 'Új tömeges ügy', 'Új tömeges ügy', 'plus') : '',
      listas ? '<button class="ib" id="cv-more" type="button" aria-label="További műveletek" title="További műveletek"><svg class="i"><use href="#i-more"/></svg></button>' : '',
    ].join('');
    const slot = eszkoztar('cases', { al, html });
    if (!slot) return;
    const q = s => slot.querySelector(s);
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
      { label: pipa(!state.tipusok.size, 'Minden ügytípus'), fn: () => { state.tipusok.clear(); state.cel = null; render(); } },
      ...tipusok.map(t => ({ label: pipa(state.tipusok.has(t.key), t.label.hu), fn: () => {
        if (state.tipusok.has(t.key)) state.tipusok.delete(t.key); else state.tipusok.add(t.key);
        state.cel = null;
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

  /** Tömeges ügyek: állapot (Folyamatban / Lezárva) és ügytípus szerint. */
  function kotegSzuroMenu() {
    const pipa = (b, t) => (b ? '✓ ' : '  ') + t;
    let mind = [];
    try { mind = BulkCase.kotegek(); } catch { mind = []; }
    const db = f => mind.filter(f).length;
    const tipusok = [...new Set(mind.map(k => k.tipus))];
    return [
      ...KOTEG_SZUROK.map(([k, l, f]) => ({ label: pipa(state.kSzuro === k, `${l} (${db(f)})`), fn: () => { state.kSzuro = k; render(); } })),
      ...(tipusok.length > 1 ? ['-',
        { label: pipa(!state.kTipusok.size, 'Minden ügytípus'), fn: () => { state.kTipusok.clear(); render(); } },
        ...tipusok.map(t => ({ label: pipa(state.kTipusok.has(t), `${CaseTypes.label(t)} (${db(k => k.tipus === t)})`), fn: () => {
          if (state.kTipusok.has(t)) state.kTipusok.delete(t); else state.kTipusok.add(t);
          render();
        } }))] : []),
    ];
  }

  function kotegSzuroCimke() {
    const l = KOTEG_SZUROK.find(([k]) => k === state.kSzuro)[1];
    return state.kTipusok.size ? `${l} · ${state.kTipusok.size} típus` : l;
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
    const html = listaSorokHtml(sorok, jelolt);
    const tomeges = state.nezet === 'tomeges';
    const szuro = tomeges || state.nezet === 'ugyek';
    const szukit = tomeges ? state.kSzuro !== 'mind' || state.kTipusok.size : state.szuro !== 'nyitott' || state.tipusok.size;
    return `
      <div class="cv-lcol">
        <div class="cv-lkereso"><input type="search" id="cv-search" class="field-input"
             placeholder="${escHtml(tomeges ? 'Szűrés: dolgozó, ügytípus' : 'Szűrés: név, EH szám, iktatószám')}"
             value="${escHtml(state.kereses)}" aria-label="A lista szűrése">
          ${szuro ? `<button class="ib cv-lszuro${szukit ? ' is-on' : ''}" id="cv-szuro" type="button" aria-haspopup="menu"
             title="A lista szűrése és rendezése"><svg class="i"><use href="#i-filter"/></svg><span class="lbl">${
             escHtml(tomeges ? kotegSzuroCimke() : szuroCimke())}</span></button>` : ''}</div>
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
      if (azonositoHianyos(c)) jel.push(`<b class="miss">${[!c.ehNumber && 'EH', iktHianyzik(c) && 'ikt.'].filter(Boolean).join(', ')} hiányzik</b>`);
      const td = CaseRepo.nyitottTeendok(c);
      if (td) jel.push(`<b class="${CaseRepo.teendoLejart(c) ? 'late' : ''}">${td} teendő</b>`);
      if (CaseTypes.needsPurpose(c.type) && !c.purpose) jel.push('<b class="miss">típus?</b>');
      return {
        id: c.id, csop: csoportos ? CSOP[u] : null,
        t: dolgozoNeve(c.employeeId),
        r: c.closedAt ? (CaseTypes.outcomeLabel(c.outcome, c.type) || 'Lezárva') : napRovid(napok),
        rc: c.closedAt ? 'ok' : napCls(napok),
        s: [...jel, escHtml(`${CaseTypes.title(c)} · ${CaseRepo.allapotSzoveg(c)}`), c.batchId ? 'tömeges' : ''].filter(Boolean).join(' · '),
      };
    });
  }

  function teendoSorok() {
    let l = [];
    try { l = CasesDashboard.teendoLista(CasesDashboard.adatok()); } catch { l = []; }
    if (state.kereses) {
      const q = EmployeeRepo.keresoForma(state.kereses);
      l = l.filter(x => EmployeeRepo.keresoForma(x.nev + ' ' + x.al).includes(q));
    }
    return l;
  }

  function kotegek() {
    let l = [];
    try { l = BulkCase.kotegek(); } catch { l = []; }
    l = l.filter(KOTEG_SZUROK.find(([k]) => k === state.kSzuro)[2]);
    if (state.kTipusok.size) l = l.filter(k => state.kTipusok.has(k.tipus));
    if (state.kereses) {
      const q = EmployeeRepo.keresoForma(state.kereses);
      l = l.filter(k => EmployeeRepo.keresoForma(CaseTypes.label(k.tipus) + ' ' + k.ugyek.map(c => dolgozoNeve(c.employeeId)).join(' ')).includes(q));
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
    const allapotKulcs = c.status || CaseTypes.firstStatus(c.type);
    // A hiánypótlás (riasztó állapot) mellékág: csak akkor lépés, ha épp abban áll
    const statuszok = CaseTypes.statusesOf(c.type).filter(s => !s.alert || s.key === allapotKulcs);
    const i = statuszok.findIndex(s => s.key === allapotKulcs);
    const kotegDb = c.batchId ? CaseRepo.batch(c.batchId).length : 0;
    const napok = c.closedAt ? null : CaseRepo.daysLeft(c);
    const iratok = CaseTypes.templatesFor(c.type, c.purpose);
    const hiany = c.closedAt ? [] : CaseRepo.hianyzoIratok(c);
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
         ${c.fileNumber || CaseTypes.hasFileNumber(c.type) ? kv('Iktatószám', escHtml(c.fileNumber || (c.status === 'elokeszites' ? 'a beadás után' : 'még nincs')), c.fileNumber ? '' : 'miss') : ''}
         ${c.validUntil ? kv('Új engedély érvényes', escHtml(CaseTimeline.huDatum(c.validUntil))) : ''}
         ${kotegDb ? `<div class="kv click" id="cv-batch" tabindex="0" role="button"><span>Tömeges ügy</span><span class="v">${kotegDb} dolgozó ›</span></div>` : ''}
       </div>
       <div class="grp-t"><span>Iratok</span>${generalhat() && hiany.length
         ? `<button type="button" data-hianyzo title="Az Iratok lap csak a még el nem készült iratokkal bejelölve">${hiany.length} hiányzó elkészítése…</button>` : ''}</div>
       <div class="group">${iratok.length ? iratok.map(n => { const kesz = (c.iratok || {})[n];
         const ut = kesz && (c.iratUt || {})[n];
         return kv(escHtml(n), kesz ? `kész · ${escHtml(CaseTimeline.huDatum(String(kesz).slice(0, 10)))}${ut
           ? ` <button type="button" class="nyit" data-nyit-irat="${escHtml(ut)}" title="${escHtml(ut)}">Megnyitás</button>` : ''}`
           : c.closedAt ? '—' : 'hiányzik', kesz ? 'ok' : c.closedAt ? '' : 'miss'); }).join('')
         : `<div class="kv"><span class="v miss">Ehhez az ügytípushoz nincs sablonlista${irhat() ? ' — „…” › Ügytípus-sablonok' : ''}</span></div>`}</div>
       ${CaseTimeline.teendokHtml(c)}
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
    const tipus = CaseTypes.byKey(c.type) || {};
    const azonosit = !!tipus.producesIdentifier;
    // Bejelentésnél a hiánypótlás ritka (a felhasználó leírása): halkabb gomb
    const halk = tipus.kind === 'bejelentes';
    const mezok = [
      elso && !c.ehNumber ? `<div class="kv"><label class="lab" for="cv-f-eh">EH szám <small>(ha már megvan)</small></label><input class="in" id="cv-f-eh" placeholder="EH…" autocomplete="off"></div>` : '',
      !elso && iktHianyzik(c) ? `<div class="kv"><label class="lab" for="cv-f-ikt">Iktatószám <small>(ha már megvan)</small></label><input class="in" id="cv-f-ikt" autocomplete="off"></div>` : '',
      fo.terminal ? `<div class="kv"><label class="lab" for="cv-f-ki">Kimenetel</label><select class="in" id="cv-f-ki">${CaseTypes.outcomes(c.type).map(o => `<option value="${escHtml(o.key)}">${escHtml(o.label)}</option>`).join('')}</select></div>` : '',
      fo.terminal && azonosit ? `<div class="kv" id="cv-f-erv-sor"><label class="lab" for="cv-f-erv">Új engedély érvényes <small>(a határozat szerint)</small></label><input class="in" type="date" id="cv-f-erv"></div>` : '',
      `<div class="kv"><label class="lab" for="cv-f-nap">Mikor történt?</label><input class="in" type="date" id="cv-f-nap" value="${ma()}" max="${ma()}"></div>`,
      `<div class="kv"><label class="lab" for="cv-f-note">Megjegyzés</label><input class="in" id="cv-f-note" placeholder="nem kötelező" autocomplete="off"></div>`,
    ].join('');
    return `<div class="grp-t"><span>${fo.terminal ? 'Lezárás' : `Következő lépés: ${escHtml(fo.label)}`}</span></div>
      <div class="group">${mezok}</div>
      <div class="acts" style="margin-top:-10px">
        <button class="btn btn-primary" type="button" data-fo="${escHtml(fo.key)}" title="Ctrl+Enter">${fo.terminal ? 'Lezárás' : `${escHtml(fo.label)} rögzítése`}</button>
        ${mellek ? `<button class="btn${halk ? ' btn-ghost' : ''}" type="button" data-mellek="${escHtml(mellek.key)}">${escHtml(mellek.label)} rögzítése</button>` : ''}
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
    // A „nem hosszabbítjuk” jelölés a nyilvántartásba ír, nem ügyet nyit (átnézés 29.)
    const nyilv = x.fajta === 'k2nr' || x.fajta === 'k2nroff';
    const szabad = nyilv ? jog('registry.write') : irhat();
    const fo = szabad && FO[x.fajta] ? `<button class="btn btn-primary" type="button" data-fo="${x.fajta}" title="Ctrl+Enter">${FO[x.fajta]}</button>` : '';
    return fej(DocgenKeret.monogram(x.nev), x.nev, escHtml(x.csopCim), emp ? x.empId : null) +
      `<div style="height:18px"></div>
       <div class="note-box">${escHtml(x.ok)}</div>
       <div class="group">${kv('Teendő', escHtml(x.al))}${lejar ? kv('Engedély lejár', escHtml(CaseTypes.huDatum(lejar))) : ''}
         ${['uj', 'k2start'].includes(x.fajta) ? kv('Ügytípus', escHtml(CaseTypes.label('rp_hosszabbitas'))) : ''}</div>
       <div class="acts">${fo}${emp ? '<button class="btn" type="button" data-emp-adatlap>Adatlap</button>' : ''}</div>
       ${!szabad && FO[x.fajta] ? `<p class="hint" style="margin-top:-14px">A művelethez ${nyilv ? 'nyilvántartás-írási' : 'ügyírási'} jog kell.</p>` : ''}`;
  }

  /** Tömeges ügyek: a köteg aktája. */
  function kotegAktaHtml(k) {
    const nevek = k.ugyek.map(c => ({ c, n: dolgozoNeve(c.employeeId) })).sort((a, b) => a.n.localeCompare(b.n, 'hu'));
    return fej(String(k.ugyek.length), CaseTypes.label(k.tipus), escHtml(`Tömeges ügy · megnyitva: ${CaseTypes.huDatum(k.openedAt) || '—'}`)) +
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
          „${escHtml(CaseTypes.title(c))}” ügyét?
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
                 (${escHtml(CaseTypes.huDatum(lejar))}), és újra nyitható rá ügy.</li>` : ''}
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
          ${kotegek.map(k => `<li>${escHtml(CaseTypes.huDatum(k.openedAt))} · ${escHtml(CaseTypes.label(k.tipus))} ·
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
   * a fül aktiválása rajzol. A `tipus` nélküli „Minden ügy” a típusszűrőt törli;
   * `cel` (R16): az engedélytípus a típuson belül ('-' = nincs megadva).
   */
  function mutat({ nezet, tipus = null, cel = null }) {
    if (nezet !== state.nezet) state.kereses = '';
    state.nezet = nezet;
    state.nyitva = false;
    if (nezet === 'ugyek') {
      state.tipusok = new Set(tipus ? [tipus] : []);
      state.cel = tipus && cel ? { tipus, cel } : null;
    }
    Settings.setUser('cases_view', nezet);
  }

  /** Az oldalsáv kiemeléséhez: melyik nézet, (egy) típus és cél látszik most. */
  function nezetAllapot() {
    const tipus = state.nezet === 'ugyek' && state.tipusok.size === 1 ? [...state.tipusok][0] : null;
    return { nezet: state.nezet, tipus, cel: tipus && state.cel && state.cel.tipus === tipus ? state.cel.cel : null };
  }

  /**
   * Ügy megnyitása bárhonnan (új ügy után, a Lejáró engedélyekből, a
   * bejelentésből): a Minden ügy lista, az ügy aktájával. Ha a mostani szűrő
   * elrejtené, a szűrő „Mind”-re vált — különben az akta üres lenne.
   */
  function megnyit(id) {
    const c = CaseRepo.get(id);
    if (!c) return;
    // A Vissza (U7) ide tér vissza: az az ügy, amelyről most elugrunk — csak ha az látszott is
    // (más fülről jövet a háttérben kijelölt ügy nem „előző hely”)
    const elozoUgy = container.classList.contains('active') && state.nezet === 'ugyek' && state.kivalasztott !== id
      ? state.kivalasztott : null;
    if (state.nezet !== 'ugyek') state.kereses = '';
    state.nezet = 'ugyek';
    Settings.setUser('cases_view', 'ugyek');
    if (!szurtLista().some(x => x.id === id)) { state.szuro = 'mind'; state.kereses = ''; state.tipusok.clear(); state.tomegesLatszik = true; }
    state.kivalasztott = id;
    state.ugyJelolt.clear();
    state.nyitva = true;
    if (typeof switchTab === 'function' && !container.classList.contains('active')) switchTab('cases');
    render();
    window.dispatchEvent(new CustomEvent('docgenNav', { detail: { elozoUgy } }));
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
    // Mindkét útról a „Vissza” ide hoz vissza (a felhasználó kérése, 2026-12-09)
    document.getElementById('nu-egy').addEventListener('click', () => {
      closeDialog();
      CaseForm.open({ onSaved: id => megnyit(id), onCancel: ujUgyValaszto });
    });
    document.getElementById('nu-tomeges').addEventListener('click', () => {
      closeDialog();
      tomegesNyit(null, null, ujUgyValaszto);
    });
  }

  /**
   * A tömeges ügy lapja (BulkCase). `ids`: előre kijelölt dolgozók. Bezárás
   * után a rögzített köteg a Tömeges ügyek listában, kijelölve. `vissza`:
   * rögzítés nélküli bezáráskor ez fut (az Új ügy választó).
   */
  function tomegesNyit(batchId = null, ids = null, vissza = null) {
    BulkCase.open({ batchId, ids, vissza: !!vissza, onClose: bid => {
      if (bid && !batchId) kotegMutat(bid);
      else if (!bid && vissza) vissza();
      else render();
    } });
  }

  /** A Tömeges ügyek nézet egy köteggel (bárhonnan: az oldalsáv eleme rajzol). */
  function kotegMutat(bid) {
    state.kSel = bid;
    state.kotegJelolt.clear();
    state.nyitva = true;
    const nav = document.querySelector('.nav-i[data-nav="tomeges"]');
    if (nav) nav.click(); else render();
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

  /** Az Iratok-lap kontextusa (D5): ügy nélküli Teendő-sor dolgozója. */
  function iratokhoz() {
    if (state.nezet !== 'attekintes') return null;
    const x = teendoSorok().find(s => s.id === state.tSel);
    return x && x.empId ? [x.empId] : null;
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

  // ── Összesítő (V6): a Teendők aktája, ha nincs kijelölt sor ─────────────────
  const napSzoveg = () => new Date().toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
  const oraSzoveg = () => new Date().toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' });
  /** Az óra a perc elején lép: egy időzítő, a látható órát frissíti. */
  function oraLep() {
    document.querySelectorAll('[data-ora]').forEach(el => { el.textContent = oraSzoveg(); });
    document.querySelectorAll('[data-nap]').forEach(el => { el.textContent = napSzoveg(); });
    setTimeout(oraLep, 60000 - Date.now() % 60000 + 50);
  }

  function teendoDashHtml() {
    let d = null, t = [], nyitott = [];
    try { d = CasesDashboard.adatok(); t = CasesDashboard.teendoLista(d); nyitott = CaseRepo.openCases(); } catch { /* üres összesítő */ }
    const sz = (d && d.szamok) || {};
    // Ma és a következő 14 nap: hány nyitott ügy határideje esik az egyes napokra
    const napok = Array(15).fill(0);
    for (const c of nyitott) {
      const n = CaseRepo.daysLeft(c);
      if (n != null && n >= 0 && n <= 14) napok[n]++;
    }
    const max = Math.max(1, ...napok), ma = new Date();
    const oszlopok = napok.map((n, i) => {
      const nap = new Date(ma.getFullYear(), ma.getMonth(), ma.getDate() + i);
      return `<div class="ds-col" title="${nap.toLocaleDateString('hu-HU', { month: 'long', day: 'numeric', weekday: 'long' })}: ${n} határidő">
        <span class="ds-cn">${n || ''}</span><span class="ds-cb"><i style="height:${Math.round(n / max * 90)}px"></i></span>
        <span class="ds-cl">${i ? `${nap.getDate()}.` : 'ma'}<br>${nap.toLocaleDateString('hu-HU', { weekday: 'short' })}</span></div>`;
    }).join('');
    return `<div class="ds-ora"><span class="ds-ido" data-ora>${oraSzoveg()}</span><span class="ds-nap" data-nap>${napSzoveg()}</span></div>
      ${dashCsempek([['Folyamatban lévő ügy', sz.nyitott || 0], ['Mai teendő', (sz.lejart || 0) + napok[0]],   // lejárt + ma lejáró (TERV V6)
        ['Lejárt határidő', sz.lejart || 0, sz.lejart ? 'late' : ''], ['14 napon belül lejár', sz.surgos || 0]])}
      ${dashSavok('Teendők csoportonként', dashSzamol(t, x => x.csopCim), 'Nincs teendő.')}
      <div class="grp-t">Határidők: ma és a következő 14 nap</div><div class="ds-card ds-cols">${oszlopok}</div>
      ${dashSavok('Nyitott ügyek állapot szerint', ((d && d.allapotok) || []).filter(a => a.db).map(a => ({ l: a.label, n: a.db })), 'Nincs nyitott ügy.')}`;
  }

  function render() {
    if (!container) return;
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
    const fokusz = gorgetes ? fokuszJegy(container) : () => {};   // az akta gombja is (átnézés 26.)
    utolsoNezet = nezetKulcs;

    container.innerHTML = '<div class="cv-view" id="cv-view"></div>';
    const el = container.querySelector('#cv-view');

    if (state.nezet === 'atutalasok') {
      TransfersView.render(el);
      return;
    }

    let lista = '', akta = '', al = '';
    if (state.nezet === 'attekintes') {
      const l = teendoSorok();
      // Kijelölés nélkül az összesítő látszik (V6): az üres kijelölést nem töltjük ki
      if (state.tSel != null) igazit(l, 'tSel');
      const lejart = l.filter(x => x.jobbCls === 'late').length;
      al = `${l.length} tétel${lejart ? `, ${lejart} lejárt` : ''}`;
      lista = listaHtml(l.map(x => ({ id: x.id, csop: x.csopCim, t: x.nev, r: x.jobb, rc: x.jobbCls, s: escHtml(x.al) })),
        new Set([state.tSel]), state.kereses ? `Nincs találat erre: „${escHtml(state.kereses)}”.`
          : 'Nincs teendő: minden nyitott ügy határidőn belül, és minden lejáró engedélyhez elindult az ügy.', 'Teendők');
      const x = l.find(s => s.id === state.tSel);
      akta = x ? teendoAktaHtml(x) : teendoDashHtml();
    } else if (state.nezet === 'tomeges') {
      const l = kotegek();
      igazit(l.map(k => ({ id: k.batchId })), 'kSel');
      for (const id of state.kotegJelolt) if (!l.some(k => k.batchId === id)) state.kotegJelolt.delete(id);
      al = `${l.length} köteg`;
      lista = listaHtml(l.map(k => ({ id: k.batchId, csop: k.nyitott ? 'Folyamatban' : 'Lezárva',
          t: CaseTypes.label(k.tipus), r: CaseTypes.huDatum(k.openedAt), rc: '',
          s: escHtml(`${k.ugyek.length} dolgozó: ${k.ugyek.map(c => dolgozoNeve(c.employeeId)).slice(0, 4).join(', ')}${k.ugyek.length > 4 ? ' …' : ''}`) })),
        state.kotegJelolt.size > 1 ? state.kotegJelolt : new Set([state.kSel]),
        state.kereses || state.kSzuro !== 'mind' || state.kTipusok.size ? 'Nincs a szűrésnek megfelelő köteg.'
          : 'Még nincs tömeges ügy — Új tömeges ügy.', 'Tömeges ügyek');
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
    fokusz();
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
      if (halmaz && !e.enter) halmaz.clear();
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
    listaKezel(q('#cv-lista'), valaszt, state.nezet === 'attekintes'
      ? () => { state.tSel = null; state.nyitva = false; render(); } : null);
    q('#cv-szuro')?.addEventListener('click', e =>
      nyitMenu(e.currentTarget, state.nezet === 'tomeges' ? kotegSzuroMenu() : szuroMenu()));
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
    qa('[data-nyit-irat]', b => b.addEventListener('click', () =>
      fajlMegnyit({ nev: b.dataset.nyitIrat.split('/').pop(), rel: b.dataset.nyitIrat })));
    qa('[data-hianyzo]', b => b.addEventListener('click', () => {
      const c = CaseRepo.get(state.kivalasztott);
      if (c) CaseDocs.open([c.id], { csak: CaseRepo.hianyzoIratok(c) });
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
            ? ` (${Hosszabbitas.MINOSEG[d.minoseg]}, ${d.k2} nevében)` : ''}, ${CaseTypes.huDatum(d.at).slice(0, 11)}` : '',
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
   * A következő (vagy a mellék-) lépés rögzítése az akta mezőiből, azonnal,
   * Visszavonással a HUD-ban: az ügy előző másolata áll vissza, lezárásnál a
   * dolgozóra átírt mezők (az új lejárat) is. A lezárás után a teendők az akta
   * idővonalán vannak; a HUD a bejelentés határidejét mondja, és felajánlja a
   * következő hosszabbítás előjegyzését.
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
      opts.outcome = q('#cv-f-ki')?.value || CaseTypes.outcomes(c.type)[0].key;
      const erv = q('#cv-f-erv');
      if (erv && opts.outcome === 'megadva') {
        if (!erv.value) { toast('Add meg, meddig érvényes az új engedély (a határozatban áll).', 'warn'); erv.focus(); return; }
        opts.validUntil = erv.value;
      }
    }
    const elotte = masolat(c);
    const nev = dolgozoNeve(c.employeeId);
    const mezokElotte = Object.assign({}, dolgozoMezoi(c.employeeId));
    try {
      CaseRepo.setStatus(c.id, statusz, opts);
    } catch (e) { toast(e.message, 'error'); return; }
    const undo = () => {
      try {
        CaseRepo.restore(elotte);
        // A lezárás a dolgozóra is írhatott (új lejárat): az is visszaáll
        const most = dolgozoMezoi(c.employeeId), vissza = {};
        for (const k of new Set([...Object.keys(most), ...Object.keys(mezokElotte)])) {
          if (most[k] !== mezokElotte[k]) vissza[k] = mezokElotte[k] == null ? '' : mezokElotte[k];
        }
        if (Object.keys(vissza).length) EmployeeRepo.update(c.employeeId, { fields: vissza, source: 'ugy' });
        toast('Visszavonva', 'info', { ms: 2500 });
      } catch (e) { toast(e.message, 'error'); }
    };
    if (zaro) {
      const bej = (CaseRepo.teendok(CaseRepo.get(c.id)) || []).find(t => t.key === 'bejelentes');
      toast(`Lezárva: ${nev} — ${CaseTypes.outcomeLabel(opts.outcome, c.type)}${bej
        ? `. A munkaviszony bejelentése: ${CaseTimeline.huDatum(bej.hatarido).replace(/\.$/, '')}-ig` : ''}`, 'success', {
        undo, ms: bej ? 12000 : 8000,
        open: opts.validUntil ? { label: 'Előjegyzés…', fn: () => CaseForm.ajanljKovetkezot(c.id) } : null,
      });
    } else {
      toast(`${CaseTypes.statusLabel(c.type, statusz)} rögzítve: ${nev}`, 'success', { undo });
    }
  }

  return { init, mutat, nezetAllapot, atutalasDb, iratokKijeloltre, iratokhoz, megnyit, tomegesNyit, _render: render, _badge: frissitJelzo };
})();
