'use strict';

/**
 * CaseDocs — egyedi ügyek iratai az Ügyek listából (plans/TERV-egyedi-iratgeneralas.md).
 *
 * Kijelölt ügyek → dolgozónként az ügy(ek) iratlistája (`CaseTypes.templatesFor`:
 * ügytípus, kérelemnél engedélytípus szerint) → összesítő ablak, ahol helyben
 * átjelölhető → `DocgenModule.generateFor` dolgozónkénti sablonlistával. A fájlok
 * ugyanoda kerülnek, mint a Dokumentumok fülön (09_OIF_kerelmek, `celFor`).
 */
const CaseDocs = (() => {

  function nevOf(emp) {
    if (!emp) return '(törölt személy)';
    const v = SchemaStore.resolveValues(emp.fields, 'hu');
    return [v.surname, v.forename].filter(Boolean).join(' ') || '(névtelen)';
  }

  /**
   * Dolgozónként mi készülne: a kijelölt ügyek listáinak uniója, a sablonmappa
   * szerint szétválogatva. Tiszta függvény (tesztelhető).
   * → [{ employeeId, nev, ugyek, sablonok, hianyzo, figyelmeztetes, typeKey, purpose }]
   */
  function terv(caseIds, elerheto) {
    const van = new Set(elerheto);
    const dolgozok = new Map();
    for (const id of caseIds) {
      const c = CaseRepo.get(id);
      if (!c) continue;
      const emp = EmployeeRepo.get(c.employeeId);
      if (!emp) continue;   // törölt dolgozónak nincs miből iratot készíteni
      let d = dolgozok.get(c.employeeId);
      if (!d) {
        d = { employeeId: c.employeeId, nev: nevOf(emp), ugyek: [], lista: [], figyelmeztetes: [],
              typeKey: c.type, purpose: c.purpose || null };
        dolgozok.set(c.employeeId, d);
      }
      const cim = CaseTypes.title(c);
      d.ugyek.push(cim);
      const lista = CaseTypes.templatesFor(c.type, c.purpose);
      if (CaseTypes.needsPurpose(c.type) && !c.purpose) {
        d.figyelmeztetes.push(`${cim}: nincs megadva az engedélytípus — a típus alaplistája él`);
      }
      if (!lista.length) d.figyelmeztetes.push(`${cim}: ehhez még nincs sablonlista`);
      for (const n of lista) if (!d.lista.includes(n)) d.lista.push(n);
    }
    return [...dolgozok.values()].map(d => Object.assign(d, {
      sablonok: d.lista.filter(n => van.has(n)),
      hianyzo:  d.lista.filter(n => !van.has(n)),
    }));
  }

  // ── Felület ────────────────────────────────────────────────────────────────

  const jog = k => typeof Auth === 'undefined' || Auth.can(k);

  let st = null;   // { caseIds, sorok, fut, eredmeny }

  /** Az összesítő ablak a megadott ügyekre (egy ügy a részletezőből, több a listából). */
  function open(caseIds) {
    if (!jog('docgen.generate')) { toast('Dokumentumot generálni a mostani szinttel nem lehet.', 'warn'); return; }
    if (!caseIds.length) { toast('Nincs kijelölt ügy.', 'warn'); return; }
    st = { caseIds: caseIds.slice(), sorok: null, fut: false, eredmeny: null };
    keret();
  }

  /** Az ablak váza. Újranyitható: a „Melyik dolgozói mappába?” kérdés ugyanazt
   *  a párbeszéd-réteget használja, és lecseréli — az eredmény ilyenkor is látsszon. */
  function keret() {
    const caseIds = st.caseIds;
    showDialog({
      title: caseIds.length === 1 ? 'Iratok elkészítése' : `Iratok a kijelölt ügyekhez (${caseIds.length})`,
      body: '<div id="cd-body"></div>',
      footer: `
        <button class="btn btn-ghost btn-sm" id="cd-close">Bezárás</button>
        <button class="btn btn-primary btn-sm" id="cd-gen" disabled>Iratok elkészítése</button>`,
    });
    document.querySelector('#dialog-overlay .dialog-box').classList.add('es-dialog');
    document.getElementById('cd-close').addEventListener('click', () => {
      if (st && st.fut) { toast('A generálás még fut — várd meg a végét.', 'warn'); return; }
      closeDialog();
    });
    document.getElementById('cd-gen').addEventListener('click', general);
    rajzol();
  }

  function fajlDb() {
    return st.sorok ? st.sorok.reduce((n, s) => n + s.jelolt.size, 0) : 0;
  }

  function rajzol() {
    const body = document.getElementById('cd-body');
    const gomb = document.getElementById('cd-gen');
    if (!body || !st) return;

    if (!DocgenModule.templatesReady()) {
      body.innerHTML = `<div class="bk-hint">A sablonmappához nincs hozzáférés (a böngésző indulásonként elveszi).</div>
        <button type="button" class="btn btn-secondary btn-sm" id="cd-tpl-dir">Sablonmappa engedélyezése</button>`;
      document.getElementById('cd-tpl-dir').addEventListener('click', async () => {
        try { await DocgenModule.requestTemplatesDir(); } catch (e) { toast(e.message, 'error'); }
        rajzol();
      });
      gomb.disabled = true;
      return;
    }

    const elerheto = DocgenModule.templateNames().slice().sort((a, b) => a.localeCompare(b, 'hu'));
    if (!st.sorok) {
      st.sorok = terv(st.caseIds, elerheto).map(s => Object.assign(s, {
        jelolt: new Set(s.sablonok), plusz: [],
      }));
    }
    const kimenet = DocgenModule.outputDirName();
    const kellMappa = FsService.hasFsApi;
    const db = fajlDb();

    body.innerHTML = `
      <p class="ef-hint">Dolgozónként az ügy iratlistája előre bejelölve
        (<a href="#" class="bk-link" id="cd-map">lista beállítása…</a>). Itt helyben
        átjelölheted; a lista ettől nem változik.</p>
      ${st.sorok.length ? '' : '<div class="bk-warn">A kijelölt ügyekhez nem tartozik létező dolgozó.</div>'}
      <div class="data-table-wrap" style="max-height:52vh">
        <table class="data-table bk-dlg-table">
          <thead><tr><th>Dolgozó</th><th>Iratok</th></tr></thead>
          <tbody>${st.sorok.map((s, i) => `
            <tr>
              <td><b>${escHtml(s.nev)}</b>
                ${s.ugyek.map(u => `<div class="bk-muted">${escHtml(u)}</div>`).join('')}</td>
              <td>
                ${s.figyelmeztetes.map(f => `<div class="bk-warn">${escHtml(f)}</div>`).join('')}
                ${s.sablonok.concat(s.plusz).map(n => `
                  <label class="check-row bk-tpl">
                    <input type="checkbox" data-cd-row="${i}" data-cd-tpl="${escHtml(n)}" ${s.jelolt.has(n) ? 'checked' : ''}>
                    <span>${escHtml(n)}</span>${s.plusz.includes(n) ? '<span class="bk-tag">hozzáadva</span>' : ''}
                  </label>`).join('')}
                ${s.hianyzo.map(n => `<div class="bk-tpl is-missing" title="A listában van, de nincs a sablonmappában">
                  ${escHtml(n)} — nem található, nem készül el</div>`).join('')}
                <select class="field-select" data-cd-add="${i}" style="max-width:320px;margin-top:4px">
                  <option value="">+ sablon hozzáadása…</option>
                  ${elerheto.filter(n => !s.sablonok.includes(n) && !s.plusz.includes(n))
                    .map(n => `<option value="${escHtml(n)}">${escHtml(n)}</option>`).join('')}
                </select>
              </td>
            </tr>`).join('')}</tbody>
        </table>
      </div>
      <div class="bk-hint" style="margin-top:8px">Kimeneti mappa: <b>${kimenet ? '📁 ' + escHtml(kimenet)
        : (kellMappa ? 'nincs beállítva — a Dokumentumok fülön állítható be' : 'letöltésként érkeznek')}</b>
        — a kérelmek iratai a dolgozó <code>01_Elokeszitett</code> mappájába kerülnek, mint a Dokumentumok fülön.</div>
      <div class="bk-progress" id="cd-progress" ${st.fut ? '' : 'hidden'}><div id="cd-progress-bar"></div></div>
      <div class="bk-status" id="cd-status"></div>
      <div id="cd-result">${eredmenyHtml()}</div>`;

    gomb.textContent = `Iratok elkészítése (${db} fájl)`;
    gomb.disabled = !db || (kellMappa && !kimenet) || st.fut;

    body.querySelectorAll('[data-cd-tpl]').forEach(cb => cb.addEventListener('change', () => {
      const s = st.sorok[Number(cb.dataset.cdRow)];
      if (cb.checked) s.jelolt.add(cb.dataset.cdTpl); else s.jelolt.delete(cb.dataset.cdTpl);
      rajzol();
    }));
    body.querySelectorAll('[data-cd-add]').forEach(sel => sel.addEventListener('change', () => {
      if (!sel.value) return;
      const s = st.sorok[Number(sel.dataset.cdAdd)];
      s.plusz.push(sel.value);
      s.jelolt.add(sel.value);
      rajzol();
    }));
    document.getElementById('cd-map').addEventListener('click', e => {
      e.preventDefault();
      const elso = st.sorok[0];
      const ids = st.caseIds;
      // Az ügytípus-sablonok saját párbeszéd: mentés után ez az ablak újranyílik.
      BulkCase.openTemplates({ typeKey: elso && elso.typeKey, purpose: elso && elso.purpose,
                               onSaved: () => open(ids) });
    });
    document.getElementById('cd-missing')?.addEventListener('click', () => DocgenMissingLog.showDialog());
  }

  function eredmenyHtml() {
    const e = st.eredmeny;
    if (!e) return '';
    return `
      <div class="${e.errors.length ? 'bk-warn' : 'bk-ok'}">
        ${e.errors.length ? `Kész — ${e.errors.length} hiba, ` : '✓ '}${e.count} dokumentum
        ${e.outName ? `a <b>${escHtml(e.outName)}</b> mappában` : 'letöltve'}.
      </div>
      ${e.errors.length ? `<ul class="bk-errlist">${e.errors.map(x => `<li>${escHtml(x)}</li>`).join('')}</ul>` : ''}
      ${e.missing ? `<div class="bk-hint">${e.missing} dokumentumban maradt üres mező.
          <button type="button" class="btn btn-ghost btn-sm" id="cd-missing">Hiányzó adatok naplója</button></div>` : ''}`;
  }

  async function general() {
    if (!st || st.fut) return;
    // A kimeneti mappa engedélye: a kattintás a felhasználói gesztus.
    let outDir = null;
    if (FsService.hasFsApi) {
      try { outDir = await DocgenModule.requestOutputDir(); } catch { outDir = null; }
      if (!outDir) { toast('A kimeneti mappához nincs engedély — a Dokumentumok fülön állítsd be.', 'error'); return; }
    }
    const sablonokDolgozonkent = {};
    for (const s of st.sorok) if (s.jelolt.size) sablonokDolgozonkent[s.employeeId] = [...s.jelolt];
    st.fut = true;
    st.eredmeny = null;
    rajzol();
    const bar = document.getElementById('cd-progress-bar'), allapot = document.getElementById('cd-status');
    const status = (msg, pct) => {
      if (allapot) allapot.textContent = msg;
      if (bar && pct != null) bar.style.width = pct + '%';
    };
    try {
      const r = await DocgenModule.generateFor({
        sablonokDolgozonkent, outputDir: outDir, docx: true, pdf: false, ui: { status },
      });
      st.eredmeny = Object.assign(r, { outName: outDir ? outDir.name : '' });
      toast(r.errors.length ? `Kész — ${r.errors.length} hiba` : `✓ ${r.count} irat elkészült`,
        r.errors.length ? 'warn' : 'success');
    } catch (e) {
      st.eredmeny = { count: 0, missing: 0, errors: [e.message], outName: '' };
    } finally {
      st.fut = false;
      const dlg = document.getElementById('dialog-overlay');
      if (!document.getElementById('cd-body') || dlg.classList.contains('hidden')) keret();
      else rajzol();
    }
  }

  return { terv, open };
})();
