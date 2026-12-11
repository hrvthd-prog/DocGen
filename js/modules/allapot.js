'use strict';

/**
 * „Ügyállás" fül — a `megtekinto` szint egyetlen nézete. Terv: `TERV-fiokok.md` 3.4.
 *
 * Miért külön, kicsi nézet, és nem a lecsupaszított Ügyek fül: az Ügyek fül gazdag
 * (űrlap, idővonal, dashboard, átutalások), és minden jövőbeni bővítésénél újra át
 * kellene gondolni, mit rejtsünk el. Egy elfelejtett elem ott adatot szivárogtatna.
 * Itt a nézet azt a öt adatot rajzolja ki, amit szabad — ami nincs a kódban, az
 * nem is jelenhet meg.
 *
 * ── Amit ez a nézet NEM ad ─────────────────────────────────────────────────
 * Ez felületi szűkítés. A `megtekinto` ugyanabból a fájlból olvas, mint a többi
 * szint, tehát aki a fájlhoz hozzáfér, mindent lát. A valódi adatminimalizálás a
 * 2. fázis: az admin kiír egy állapot-kivonatot, és a megtekintő NTFS-szinten is
 * csak azt olvashatja. Amíg az nincs, ez kényelem és rendezettség, nem védelem.
 */
const AllapotModule = (() => {

  let container = null;

  /** Ennyi napig látszik még a lezárt ügy, a kimenetelével (10.3 V6). */
  const LEZART_NAPOK = 30;

  const OSZLOPOK = ['Dolgozó', 'Közvetlen vezető', 'Ügy', 'Állás', 'Határidő',
                    'Következő lépés', 'Lezárva', 'Eredmény'];

  function init(el) {
    container = el;
    render();
    window.addEventListener('docgenTabActivated', e => {
      if (e.detail === 'allapot') render();
    });
    EmployeeRepo.onChange(() => frissit());
    // Az ügy állása a CaseRepo-ban változik — eddig erre nem rajzolt újra.
    try { CaseRepo.onChange(() => frissit()); } catch { /* betöltés előtt */ }
  }

  /** A saját dolgozók — a séma `hr_direct_leader` mezője a kapocs. */
  function sajatok() {
    let all = [];
    try { all = EmployeeRepo.all(); } catch { return []; }
    return all.filter(e => Auth.ownsEmployee(e));
  }

  function nev(emp) {
    const f = emp.fields || {};
    return [f.surname, f.forename].filter(Boolean).join(' ').trim()
        || [f['Vezetéknév'], f['Keresztnév']].filter(Boolean).join(' ').trim()
        || '(névtelen)';
  }

  function safe(fn) { try { return fn(); } catch { return ''; } }

  function ugyekOf(empId) {
    try { return CaseRepo.forEmployee(empId, { includeClosed: false }); }
    catch { return []; }
  }

  /** Nyitott ügyek + az utolsó `LEZART_NAPOK` napban lezártak. */
  function lathatoUgyek(empId, ma) {
    let lista = [];
    try { lista = CaseRepo.forEmployee(empId, { includeClosed: true }); } catch { return []; }
    const hatar = new Date(ma);
    hatar.setUTCDate(hatar.getUTCDate() - LEZART_NAPOK);   // UTC-ben, mint a dátum: a helyi léptetés óraátállításkor napot csúszna
    const hatarIso = hatar.toISOString().slice(0, 10);
    return lista.filter(u => !u.closedAt || String(u.closedAt).slice(0, 10) >= hatarIso);
  }

  /**
   * A tábla sorai. Ügyenként egy sor; akinek nincs látható ügye, az is kap egyet,
   * hogy a vezető lássa: nála nincs folyamatban semmi. `ma` csak a teszteknek.
   */
  function sorok(ma = null) {
    const nap = ma || Auth.today();
    const out = [];
    for (const emp of sajatok()) {
      const alap = { 'Dolgozó': nev(emp), 'Közvetlen vezető': Leaders.leaderOf(emp) };
      const ugyek = lathatoUgyek(emp.id, nap);
      if (!ugyek.length) {
        out.push(Object.assign({ __id: 'd:' + emp.id, __case: null }, alap, {
          'Ügy': '—', 'Állás': 'nincs folyamatban lévő ügy', 'Határidő': '',
          'Következő lépés': '', 'Lezárva': '', 'Eredmény': '' }));
        continue;
      }
      for (const u of ugyek) {
        out.push(Object.assign({ __id: u.id, __case: u.id, __emp: emp.id }, alap, {
          'Ügy':      safe(() => CaseTypes.label(u.type)) || u.type || '—',
          'Állás':    safe(() => CaseTypes.statusLabel(u.type, u.status)) || u.status || '—',
          'Határidő': u.closedAt ? '' : safe(() => CaseRepo.deadlineText(u, null, { vezetonek: true })) || '',
          // „Mi hiányzik” helyett a KÖVETKEZŐ LÉPÉS: a tervben szereplő
          // „mi hiányzik” adatnak nincs forrása a DocGen-ben (azt a PDF Műhely
          // Áttekintője számolja az iratokból), és nem találunk ki egyet. A
          // határidő kezdő napja viszont valódi, meglévő jel.
          'Következő lépés': u.dueAt || u.closedAt ? '' : 'Az ügyintéző beadja; a hatóság dönt',
          'Lezárva':  u.closedAt ? String(u.closedAt).slice(0, 10) : '',
          'Eredmény': u.closedAt ? safe(() => CaseTypes.outcomeLabel(u.outcome, u.type)) || '' : '',
        }));
      }
    }
    return out;
  }

  function sajatFiok() {
    try { return Auth.viewer(); } catch { return null; }
  }

  // ── D7: lista + akta ───────────────────────────────────────────────────────
  // Az akta azonnal mutatja az ügy idővonalát („Részletek” kattintás nélkül).
  // A lista ugyanazokat a sorokat (és mezőket) mutatja, mint eddig a tábla:
  // ami nincs a `sorok()`-ban, az itt sem jelenhet meg (A2a).
  let sel = null, nyitva = false, kereses = '';

  const CSOP = ['Folyamatban lévő ügy', `Lezárva (${LEZART_NAPOK} napig látszik)`, 'Nincs folyamatban lévő ügy'];

  function listaSor(r) {
    const u = r.__case ? safe(() => CaseRepo.get(r.__case)) : null;
    const napok = u && !u.closedAt ? safe(() => CaseRepo.daysLeft(u)) : '';
    const n = typeof napok === 'number' ? napok : null;
    return {
      id: r.__id, t: r['Dolgozó'], n: n == null ? Infinity : n,
      csop: !r.__case ? CSOP[2] : r['Lezárva'] ? CSOP[1] : CSOP[0],
      r: r['Lezárva'] ? CaseTypes.huDatum(r['Lezárva']) : n == null ? '' : n < 0 ? `${-n} napja lejárt` : n === 0 ? 'ma' : `${n} nap`,
      rc: n != null && n < 0 ? 'late' : n != null && n <= 7 ? 'soon' : '',
      s: escHtml(r.__case ? `${r['Lezárva'] ? r['Eredmény'] || 'lezárva' : r['Állás']} — ${r['Ügy']}` : r['Állás']),
    };
  }

  function render() {
    if (!container) return;
    if (!Auth.can('cases.read.own') && !Auth.can('cases.read')) {
      container.innerHTML = '';
      return;
    }
    const emps = sajatok();
    const mind = sorok();
    const q = EmployeeRepo.keresoForma(kereses.trim());
    const rows = q ? mind.filter(r => EmployeeRepo.keresoForma(r['Dolgozó']).includes(q)) : mind;
    // Csoportonként, azon belül a legsürgősebb elöl (a lejárt a lista tetején)
    const lista = rows.map(listaSor).sort((a, b) => CSOP.indexOf(a.csop) - CSOP.indexOf(b.csop) || a.n - b.n);
    // Kijelölés nélkül az összesítő látszik (V6): az üres kijelölést nem töltjük ki
    if (sel != null && !lista.some(s => s.id === sel)) sel = lista.length ? lista[0].id : null;
    const r = rows.find(x => x.__id === sel);
    const ae = document.activeElement;
    const fokusz = ae && ['al-lista', 'al-search'].includes(ae.id) ? ae.id : null;
    eszkoztarRajz(`${emps.length} dolgozó · ${mind.length} sor`);

    container.innerHTML = `<div class="cv-split${nyitva ? ' open' : ''}">
      <div class="cv-lcol">
        <div class="cv-lkereso"><input type="search" id="al-search" class="field-input" placeholder="Szűrés: név"
          aria-label="A lista szűrése név szerint" value="${escHtml(kereses)}" autocomplete="off"></div>
        <div class="cv-lista" id="al-lista" role="listbox" tabindex="0" aria-label="Ügyállás"
             ${r ? `aria-activedescendant="r-${escHtml(r.__id)}"` : ''}>
          ${listaSorokHtml(lista, new Set([sel])) || `<div class="empty-l">${mind.length ? 'Nincs találat.' : uresSzoveg(emps.length)}</div>`}
        </div>
        <p class="al-note">A hozzád tartozó dolgozók — a beosztott vezetőkéi és akiket épp helyettesítesz,
          azokéi is. A hozzárendelés a nyilvántartás „Közvetlen vezető” mezőjéből jön.</p>
      </div>
      <div class="cv-akta"><div class="akta">${r ? aktaHtml(r) : osszesitoHtml(mind, emps)}</div></div>
    </div>`;

    const lst = container.querySelector('#al-lista');
    listaKezel(lst, id => { sel = id; nyitva = true; render(); }, () => { sel = null; nyitva = false; render(); });
    container.querySelector('#al-back')?.addEventListener('click', () => { nyitva = false; render(); container.querySelector('#al-lista')?.focus(); });
    container.querySelector('[data-al-emp]')?.addEventListener('click', e => EmployeeSummary.open(e.currentTarget.dataset.alEmp));
    const s = container.querySelector('#al-search');
    s.addEventListener('input', () => { kereses = s.value; render(); });
    if (fokusz === 'al-search') { const e = container.querySelector('#al-search'); e.focus(); e.setSelectionRange(e.value.length, e.value.length); }
    if (fokusz === 'al-lista') { lst.focus({ preventScroll: true }); lst.querySelector('.row[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }
  }

  /**
   * Összesítő az akta helyén, ha nincs kijelölt sor (V6). Csak a `sorok()`
   * mezőiből számol (A2a): ami a listában nincs, az itt sem jelenhet meg.
   */
  function osszesitoHtml(mind, emps) {
    const nyitott = mind.filter(r => r.__case && !r['Lezárva']);
    const lezart = mind.filter(r => r['Lezárva']);
    const l = nyitott.map(listaSor);
    const lejart = l.filter(s => s.rc === 'late').length;
    const vezetok = dashSzamol(nyitott, r => r['Közvetlen vezető'] || 'Nincs megadva', true);
    const ures = 'Nincs folyamatban lévő ügy.';
    return `${dashCsempek([['Dolgozó', emps.length], ['Folyamatban lévő ügy', nyitott.length],
        ['Lejárt határidő', lejart, lejart ? 'late' : ''], ['7 napon belül lejár', l.filter(s => s.rc === 'soon').length]])}
      ${dashSavok('Folyamatban lévő ügyek állás szerint', dashSzamol(nyitott, r => r['Állás'], true), ures)}
      ${dashSavok('Folyamatban lévő ügyek típus szerint', dashSzamol(nyitott, r => r['Ügy'], true), ures)}
      ${vezetok.length > 1 ? dashSavok('Folyamatban lévő ügyek közvetlen vezetőnként', vezetok) : ''}
      ${lezart.length ? dashSavok(`Lezárva az utolsó ${LEZART_NAPOK} napban`, dashSzamol(lezart, r => r['Eredmény'] || 'lezárva', true)) : ''}`;
  }

  /** A név az adatlapra visz — csak annak, aki a Nyilvántartást látja (U1; a vezető nem: A2a). */
  function nevGomb(r) {
    const empId = r.__emp || String(r.__id).replace(/^d:/, '');
    return typeof visibleTabs === 'function' && visibleTabs().includes('registry')
      ? `<button type="button" class="akta-nev" data-al-emp="${escHtml(empId)}" title="A dolgozó adatlapja">${escHtml(r['Dolgozó'])}</button>`
      : escHtml(r['Dolgozó']);
  }

  /** Az akta: a sor mezői, és nyitott/lezárt ügynél az idővonal (csak olvasható). */
  function aktaHtml(r) {
    const kv = (k, v) => v ? `<div class="kv"><span class="lab">${k}</span><span class="v">${escHtml(v)}</span></div>` : '';
    const fej = `<button type="button" class="ib akta-back" id="al-back"><svg class="i"><use href="#i-back"/></svg>Lista</button>
      <div class="akta-fej"><span class="mono">${escHtml(DocgenKeret.monogram(r['Dolgozó']))}</span><div>
        <h2>${nevGomb(r)}</h2><p>${escHtml([r.__case ? r['Ügy'] : '', r['Közvetlen vezető'] ? `vezető: ${r['Közvetlen vezető']}` : ''].filter(Boolean).join(' · '))}</p></div></div>`;
    if (!r.__case) return fej + `<div style="height:18px"></div><div class="group">${kv('Folyamatban lévő ügy', 'nincs')}</div>`;
    const u = safe(() => CaseRepo.get(r.__case));
    const emp = u && safe(() => EmployeeRepo.get(u.employeeId));
    const tl = emp && Auth.ownsEmployee(emp) ? safe(() => CaseTimeline.render(u, emp.fields || {})) : '';
    return fej + `<div style="height:18px"></div><div class="group">${kv('Állás', r['Állás'])}${kv('Határidő', r['Határidő'])}
        ${kv('Következő lépés', r['Következő lépés'])}${kv('Lezárva', CaseTypes.huDatum(r['Lezárva']))}${kv('Eredmény', r['Eredmény'])}</div>`
      + (tl ? `${safe(() => CaseTimeline.teendokHtml(u))}<div class="grp-t"><span>Előzmények</span></div><div class="group akta-tl">${tl}</div>` : '');
  }

  /** Adatváltozáskor újrarajzol; a kijelölés és a keresés megmarad. */
  function frissit() {
    if (container && container.classList.contains('active')) render();
  }

  /** Az eszköztár: Letöltés (Excel), Nyomtatás — a lista (keresés szerinti) egésze. */
  function eszkoztarRajz(al) {
    const slot = eszkoztar('allapot', { al, html:
      '<button class="ib" id="al-more" type="button" aria-label="További műveletek" title="További műveletek"><svg class="i"><use href="#i-more"/></svg></button>' });
    if (!slot) return;
    slot.querySelector('#al-more').addEventListener('click', e => nyitMenu(e.currentTarget, [
      { label: 'Letöltés (Excel)', fn: () => xlsx(kimenet()).catch(err => toast(`Az xlsx nem készült el: ${err.message}`, 'error')) },
      { label: 'Nyomtatás', fn: () => nyomtat(kimenet()) },
    ]));
  }

  /** A kimenet sorai: a keresésnek megfelelők, mind a nyolc oszloppal. */
  function kimenet() {
    const q = EmployeeRepo.keresoForma(kereses.trim());
    return { columns: OSZLOPOK, rows: sorok().filter(r => !q || EmployeeRepo.keresoForma(r['Dolgozó']).includes(q)) };
  }

  /**
   * Helyettesítés (D7: a fiókmenüből): a vezető a saját helyettesét maga állítja
   * be (pl. szabadság előtt); a megadott időszakban ő is látja az ügyállást.
   */
  function helyettesAblak() {
    const fiok = sajatFiok();
    if (!fiok || !Auth.isLeader(fiok)) return;
    const friss = Auth.get(fiok.id) || fiok;
    showDialog({
      title: 'Helyettesítés',
      body: `<p class="sv-intro">Távollétedre kijelölhetsz helyettest: a megadott időszakban ő is
          látja a dolgozóid ügyállását.</p>${LeadersUI.deputyListHtml(friss)}`,
      footer: `<button class="btn btn-ghost btn-sm" id="al-dep-add">Helyettes kijelölése…</button>
        <button class="btn btn-primary btn-sm" data-zar>Bezárás</button>`,
    });
    const doboz = document.querySelector('#dialog-overlay .dialog-box');
    document.getElementById('al-dep-add').addEventListener('click', () => LeadersUI.openDeputyDialog(fiok.id, () => { helyettesAblak(); render(); }));
    LeadersUI.bindDeputyDelete(doboz, () => { helyettesAblak(); render(); });
  }

  async function xlsx({ columns, rows }) {
    if (typeof ExcelJS === 'undefined') throw new Error('Az ExcelJS könyvtár nem érhető el.');
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Ügyállás');
    ws.columns = columns.map(c => ({ header: c, key: c, width: c === 'Dolgozó' ? 26 : 20 }));
    ws.getRow(1).font = { bold: true };
    // Minden érték szövegként: a dátumot és az azonosítót az Excel ne alakítsa át.
    for (const r of rows) ws.addRow(columns.map(c => String(r[c] == null ? '' : r[c])));
    ws.views = [{ state: 'frozen', ySplit: 1 }];
    const buf = await wb.xlsx.writeBuffer();
    const nap = Auth.today();
    const blob = new Blob([buf], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    saveAs(blob, `Ugyallas_${nap}.xlsx`);
    toast(`${rows.length} sor letöltve (Excel)`, 'success');
  }

  /** Nyomtatás egy rejtett keretből: nem nyit új ablakot, a felugró-tiltó sem zavar. */
  function nyomtat({ columns, rows }) {
    const fr = document.createElement('iframe');
    fr.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
    document.body.appendChild(fr);
    const d = fr.contentDocument;
    d.open();
    d.write(`<!doctype html><html lang="hu"><head><meta charset="utf-8">
      <title>Ügyállás — ${escHtml(CaseTypes.huDatum(Auth.today()))}</title>
      <style>
        body { font: 11px Calibri, Arial, sans-serif; margin: 12mm; }
        h1 { font-size: 15px; margin: 0 0 4px; }
        p { margin: 0 0 10px; color: #555; }
        table { border-collapse: collapse; width: 100%; }
        th, td { border: 1px solid #999; padding: 3px 5px; text-align: left; vertical-align: top; }
        th { background: #eee; }
        tr { page-break-inside: avoid; }
      </style></head><body>
      <h1>Ügyállás</h1>
      <p>${escHtml(Auth.currentUser())} · ${escHtml(CaseTypes.huDatum(Auth.today()))} · ${rows.length} sor</p>
      <table><thead><tr>${columns.map(c => `<th>${escHtml(c)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(r => `<tr>${columns.map(c =>
        `<td>${escHtml(CaseTypes.huDatum(r[c]))}</td>`).join('')}</tr>`).join('')}</tbody>
      </table></body></html>`);
    d.close();
    setTimeout(() => {
      fr.contentWindow.focus();
      fr.contentWindow.print();
      setTimeout(() => fr.remove(), 1000);
    }, 100);
  }

  function uresSzoveg(empDb) {
    return empDb === 0
      ? 'Nincs hozzád rendelt dolgozó. Ha ez tévedés, a HR a „Közvetlen vezető” mezőben tudja beállítani.'
      : 'A dolgozóidhoz nincs rögzített ügy.';
  }

  // ── Állapot-kivonat kiírása (TERV-fiokok.md 3.4, 2. fázis) ────────────────
  /**
   * A valódi adatminimalizálás: a megtekintő ne a teljes nyilvántartást olvassa.
   *
   * **Vezetőnként EGY fájl**, nem egy közös: csak így lehet később NTFS-szinten
   * szűkíteni (vagy egyszerűen elküldeni azt az egy fájlt). Egy közös fájlban
   * minden műszakvezető látná a többiek dolgozóit is — az nem minimalizálás.
   *
   * A kivonatban CSAK az az öt adat van, amit a megtekintő láthat. Amit nem írunk
   * bele, az nem is szivároghat: okmányszám, adóazonosító, bér, bankszámla, anyja
   * neve egyáltalán nem kerül a fájlba.
   */
  const KIVONAT_DIR = 'allapot';

  function kivonatSorok() {
    let emps = [];
    try { emps = EmployeeRepo.all(); } catch { return new Map(); }
    const perVezeto = new Map();
    for (const emp of emps) {
      const vez = String((emp.fields || {}).hr_direct_leader || '').trim();
      if (!vez) continue;                       // vezető nélkül nincs kinek kiírni
      const ugyek = ugyekOf(emp.id);
      const sorok = ugyek.length ? ugyek.map(u => ({
        nev:       nev(emp),
        ugy:       safe(() => CaseTypes.label(u.type)) || u.type || '',
        allapot:   safe(() => CaseTypes.statusLabel(u.type, u.status)) || u.status || '',
        hatarido:  safe(() => CaseRepo.deadlineText(u, null, { vezetonek: true })) || '',
        kovetkezo: u.dueAt ? '' : 'Az ügyintéző beadja; a hatóság dönt',
      })) : [{ nev: nev(emp), ugy: '', allapot: 'nincs folyamatban lévő ügy',
               hatarido: '', kovetkezo: '' }];
      if (!perVezeto.has(vez)) perVezeto.set(vez, []);
      perVezeto.get(vez).push(...sorok);
    }
    return perVezeto;
  }

  /** Fájlnévbe illő alak — a vezető nevéből. */
  function fajlNev(vez) {
    const t = String(vez).replace(/[<>:"/\\|?*\x00-\x1f]/g, '').trim();
    return `${t || 'ismeretlen'}.json`;
  }

  async function kivonatKiir(dirHandle) {
    if (!dirHandle) throw new Error('Nincs beállított adatmappa.');
    const perVezeto = kivonatSorok();
    if (!perVezeto.size) {
      throw new Error('Egyetlen dolgozónál sincs kitöltve a „Közvetlen vezető” mező — '
                    + 'nincs kinek kivonatot írni.');
    }
    const dir = await FsService.getSubDir(dirHandle, KIVONAT_DIR, true);
    let db = 0;
    for (const [vez, sorok] of perVezeto) {
      await FsService.writeTextToDir(dir, fajlNev(vez), JSON.stringify({
        vezeto: vez,
        keszult: new Date().toISOString(),
        keszitette: Settings.currentUser(),
        // Szándékosan CSAK ez az öt mező. Bővítés előtt gondold át: amit
        // beírunk, azt a műszakvezető látja.
        sorok,
      }, null, 2));
      db++;
    }
    return { fajlok: db, sorok: [...perVezeto.values()].reduce((a, b) => a + b.length, 0) };
  }

  /**
   * A globális kereső (TERV-ui-fejlesztesek.md G5): a dolgozó sora — ha `caseId` van, az az ügy —
   * kijelölve. Csak a `sorok()` sorai közül választ, így ami itt nem látszik, az ott sem (A2a).
   */
  function nyit(empId, caseId = null) {
    const r = sorok().find(x => caseId ? x.__case === caseId : (x.__emp === empId || x.__id === 'd:' + empId));
    if (!r) return;
    sel = r.__id;
    kereses = '';
    nyitva = true;
    if (container && !container.classList.contains('active') && typeof switchTab === 'function') switchTab('allapot');
    else render();
  }

  return { init, render, sorok, kivonatKiir, helyettesAblak, nyit, KIVONAT_DIR, LEZART_NAPOK };
})();
