'use strict';

/**
 * Tömeges ügyintézés — egy lépésben több dolgozó (TERV-tomeges-ugyintezes.md).
 *
 * Az első (és egyelőre egyetlen) típus a szálláshelyváltozás: ugyanaz az új
 * cím több dolgozónál. Eddig ez export → Excel → import → Dokumentumok fül volt.
 *
 * Lépések egy lapon: típus → dolgozók → új adatok → összesítő és jóváhagyás →
 * rögzítés (nyilvántartás + dolgozónként egy ügy, közös `batchId`-vel) →
 * dokumentumgenerálás a modulon belül.
 *
 * A logika (`terv`, `rogzit`, `koteg`) böngésző nélkül tesztelhető
 * (test/bulk-case.test.js); a felület csak ezeket hívja. Itt van az ügytípus ↔
 * sablon hozzárendelés párbeszéde is (`openTemplates`), mert a generálás ebből
 * választ elő.
 */
const BulkCase = (() => {

  /**
   * A tömeges típusok KÓDBAN: mindegyikhez más mezőcsoport és ügytípus tartozik.
   * A mezők viszont a sémából jönnek — ha a csoport bővül, az űrlap is.
   */
  const TIPUSOK = [
    { key: 'szallashely', label: 'Szálláshelyváltozás',
      caseType: 'szallashely_valtozas', group: 'lakcim' },
  ];

  const SOURCE = 'tomeges_ugy';

  function tipus(key) { return TIPUSOK.find(t => t.key === key) || null; }

  /** A típus szerkeszthető mezői a sémából (számított mező nélkül). */
  function mezoi(t) {
    return SchemaStore.fields({ includeComputed: false }).filter(f => f.group === t.group);
  }

  function nevOf(emp) {
    if (!emp) return '(törölt személy)';
    const v = SchemaStore.resolveValues(emp.fields, 'hu');
    return [v.surname, v.forename].filter(Boolean).join(' ') || '(névtelen)';
  }

  /** Egysoros cím: a számított lakcím, ha a séma ismeri, különben a mezők sorban. */
  function cim(t, fields) {
    const v = SchemaStore.resolveValues(fields || {}, 'hu');
    if (v.address) return v.address;
    return mezoi(t).map(f => SchemaStore.renderValue(f, fields[f.key], 'hu')).filter(Boolean).join(' ');
  }

  const str = x => String(x == null ? '' : x).trim();

  // ── Logika ─────────────────────────────────────────────────────────────────

  /**
   * Mi fog változni? Semmit nem módosít. A tömeges szerkesztés (BulkEdit.terv)
   * a típus mezőcsoportjára, plusz a régi/új cím és a nyitott ügy jelzése.
   *
   * Az új cím TELJES CSERE: az üresen hagyott mező (emelet, ajtó…) törlődik,
   * különben a régi címből bent ragadna (döntés: TERV 9.).
   *
   * → [{ emp, nev, uj, valtozasok: [{key, label, from, to}], hibak, regiCim, ujCim, nyitottUgy }]
   */
  function terv(t, employeeIds, ujErtekek = {}) {
    return BulkEdit.terv(mezoi(t).map(f => f.key), employeeIds, ujErtekek).map(s => {
      let nyitottUgy = false;
      try { nyitottUgy = CaseRepo.hasOpenCaseOfType(s.emp.id, t.caseType); } catch { /* ügyek nélkül */ }
      return Object.assign(s, { regiCim: cim(t, s.emp.fields), ujCim: cim(t, s.utana), nyitottUgy });
    });
  }

  /**
   * A jóváhagyott terv végrehajtása: a nyilvántartás és a visszaolvasás a
   * tömeges szerkesztéssel közös (BulkEdit.alkalmaz), utána dolgozónként egy
   * ügy közös köteggel — annál, akinél az írás sikerült.
   *
   * → { batchId, ugyek: [id], hibak: [{id, nev, uzenet}], nemMentett: [nev], elteres: [id] }
   */
  async function rogzit(t, sorok, { triggerDate = null } = {}) {
    const batchId = CaseRepo.newId();
    const { hibak, nemMentett, elteres } = await BulkEdit.alkalmaz(sorok, SOURCE);
    const hibas = new Set(hibak.map(h => h.id));
    const ugyek = [];
    for (const s of sorok) {
      if (hibas.has(s.emp.id)) continue;
      try {
        ugyek.push(CaseRepo.create({
          employeeId: s.emp.id, type: t.caseType, triggerDate: triggerDate || null, batchId,
          note: `Tömeges ügyintézés — ${sorok.length} dolgozó`,
        }).id);
      } catch (e) {
        hibak.push({ id: s.emp.id, nev: s.nev, uzenet: e.message });
      }
    }
    await CaseRepo.flush();
    return { batchId, ugyek, hibak, nemMentett, elteres };
  }

  /**
   * Kötegek végleges törlése, minden ügyükkel. A nyilvántartásba írt adat
   * MARAD (a változásnapló mutatja a régit) — visszaállítani nem lehet
   * biztonságosan, mert azóta más is módosíthatta. → a törölt ügyek száma
   */
  async function torol(batchIds) {
    let db = 0;
    for (const id of batchIds) {
      for (const c of CaseRepo.batch(id)) { if (CaseRepo.destroy(c.id)) db++; }
    }
    await CaseRepo.flush();
    return db;
  }

  /** Egy köteg: az ügyei, a dolgozói és a típusa (a köteg újranyitásához). */
  function koteg(batchId) {
    const ugyek = CaseRepo.batch(batchId);
    if (!ugyek.length) return null;
    const t = TIPUSOK.find(x => x.caseType === ugyek[0].type) || null;
    return { ugyek, t, ids: [...new Set(ugyek.map(c => c.employeeId))],
             openedAt: ugyek[0].openedAt };
  }

  /** Az összes köteg, legújabb elöl — az Ügyek „Tömeges ügyek” nézetéhez. */
  function kotegek() {
    const csop = new Map();
    for (const c of CaseRepo.all()) {
      if (!c.batchId) continue;
      if (!csop.has(c.batchId)) csop.set(c.batchId, []);
      csop.get(c.batchId).push(c);
    }
    return [...csop].map(([batchId, ugyek]) => ({
      batchId, ugyek,
      tipus:     ugyek[0].type,
      openedAt:  ugyek.map(c => c.openedAt).sort()[0],
      createdAt: ugyek.map(c => c.createdAt).sort()[0],
      nyitott:   ugyek.filter(c => !c.closedAt).length,
    })).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }

  /** A generáláshoz előre kijelölt sablonok: az ügytípushoz rendeltek, amik meg is vannak. */
  function elovalasztott(caseType, elerheto) {
    const t = CaseTypes.byKey(caseType);
    const van = new Set(elerheto);
    return ((t && t.templates) || []).filter(n => van.has(n));
  }

  // ── Felület ────────────────────────────────────────────────────────────────

  const jog = k => typeof Auth === 'undefined' || Auth.can(k);

  /** Írhat-e tömegesen? Ügy ÉS nyilvántartás is változik. */
  function hasznalhato() { return jog('cases.write') && jog('registry.write'); }

  let gyoker = null, bezaras = null;   // gyoker: a lap (<dialog>)
  let st = null;

  function ujAllapot() {
    return {
      tipus: TIPUSOK[0].key, ids: [], ertekek: {}, triggerDate: '',
      batchId: null, rogzites: null,     // rögzítés után: a `rogzit` eredménye
      sablonok: null,                    // Set; null = az ügytípus hozzárendelése
      fut: false, eredmeny: null,
    };
  }

  /**
   * Az öt lépés lapként (TERV-ux-d-asztali.md 2.: „az 5 lépés lapként”), az
   * Iratok-lap mintájára. `batchId`: meglévő köteg — a rögzítés már megtörtént,
   * a generálási lépésnél nyílik. `ids`: előre kijelölt dolgozók (a
   * Nyilvántartás kijelöléséből). `onClose(batchId)`: bezáráskor, a rögzített
   * köteg azonosítójával (ha volt rögzítés).
   */
  // `vissza`: az Új ügy választóból jött — rögzítés előtt a gomb „Vissza” (oda visz az onClose)
  function open({ batchId = null, ids = null, onClose = null, vissza = false } = {}) {
    if (!gyoker) {
      gyoker = document.createElement('dialog');
      gyoker.className = 'ilap bk-lap';
      gyoker.setAttribute('aria-labelledby', 'bk-cim');
      document.body.appendChild(gyoker);
      // Generálás közben nem zárható (a folyamatjelző a lapon fut)
      gyoker.addEventListener('cancel', e => { if (st && st.fut) { e.preventDefault(); toast('A generálás még fut — várd meg a végét.', 'warn'); } });
      gyoker.addEventListener('keydown', e => {
        if (!(e.ctrlKey && e.key === 'Enter')) return;
        e.preventDefault();
        (q('#bk-gen-docx') || q('#bk-review'))?.click();
      });
      gyoker.addEventListener('close', () => {
        const bid = st && st.batchId;
        gyoker.innerHTML = '';
        st = null;
        if (bezaras) bezaras(bid);
      });
    }
    if (gyoker.open) return;
    bezaras = onClose;
    st = ujAllapot();
    st.vissza = vissza;
    if (ids && ids.length) st.ids = ids.filter(id => EmployeeRepo.get(id));
    if (batchId) {
      const k = koteg(batchId);
      if (k && k.t) {
        st.tipus = k.t.key;
        st.ids = k.ids.filter(id => EmployeeRepo.get(id));
        st.batchId = batchId;
        st.triggerDate = k.ugyek[0].triggerDate || '';
        st.rogzites = { batchId, ugyek: k.ugyek.map(c => c.id), hibak: [], nemMentett: [], korabbi: k.openedAt };
      }
    }
    rajzol();
    gyoker.showModal();
    if (typeof window.kinoves === 'function') window.kinoves(gyoker);
    (q('#bk-pick') || q('#bk-gen-docx') || q('#bk-zar'))?.focus();
  }

  function bezar() {
    if (st && st.fut) { toast('A generálás még fut — várd meg a végét.', 'warn'); return; }
    gyoker.close();
  }

  function q(sel) { return gyoker.querySelector(sel); }

  function lepesHtml(n, cim, allapot, tartalom) {
    return `
      <section class="bk-step bk-step--${allapot}">
        <div class="bk-num">${allapot === 'done' ? '✓' : n}</div>
        <div class="bk-main">
          <h3 class="bk-title">${escHtml(cim)}</h3>
          ${tartalom}
        </div>
      </section>`;
  }

  const mezoHtml = f => BulkEdit.mezoHtml(f, st.ertekek[f.key], 'bk-f-');

  function rajzol() {
    if (!gyoker || !st) return;
    const t = tipus(st.tipus);
    const kesz = !!st.rogzites;
    const vanDolgozo = st.ids.length > 0;

    const nevek = st.ids.map(id => nevOf(EmployeeRepo.get(id)));
    const dolgozoLista = vanDolgozo
      ? `<div class="bk-chips">${nevek.slice(0, 40).map(n => `<span class="bk-chip">${escHtml(n)}</span>`).join('')}${
          nevek.length > 40 ? `<span class="bk-chip is-more">+${nevek.length - 40}</span>` : ''}</div>`
      : '<div class="bk-hint">Még nincs kiválasztott dolgozó.</div>';

    const l1 = lepesHtml(1, 'Ügytípus', kesz ? 'done' : 'active', `
      <select class="field-select bk-type" id="bk-type" ${kesz ? 'disabled' : ''}>
        ${TIPUSOK.map(x => `<option value="${x.key}" ${x.key === st.tipus ? 'selected' : ''}>${escHtml(x.label)}</option>`).join('')}
      </select>
      <div class="bk-hint">Dolgozónként egy „${escHtml(CaseTypes.label(t.caseType))}” ügy nyílik, közös kötegben.</div>`);

    const l2 = lepesHtml(2, `Dolgozók${vanDolgozo ? ` (${st.ids.length})` : ''}`,
      kesz ? 'done' : (vanDolgozo ? 'done' : 'active'), `
      ${kesz ? '' : `<button type="button" class="btn btn-secondary btn-sm" id="bk-pick">${
        vanDolgozo ? 'Kiválasztás módosítása…' : 'Dolgozók kiválasztása…'}</button>`}
      ${dolgozoLista}`);

    const l3 = lepesHtml(3, 'Új szálláshely', kesz ? 'done' : (vanDolgozo ? 'active' : 'off'), kesz
      ? `<div class="bk-summary">${escHtml(cim(t, Object.assign({}, (EmployeeRepo.get(st.ids[0]) || {}).fields)) || '—')}${
          st.triggerDate ? ` · költözés: ${escHtml(CaseTypes.huDatum(st.triggerDate))}` : ''}</div>`
      : `<div class="ef-grid bk-grid">${mezoi(t).map(mezoHtml).join('')}
           <label class="ef-field" for="bk-trigger">
             <span class="ef-label">${escHtml(CaseTypes.triggerLabel(t.caseType))}</span>
             ${dateFieldHtml({ id: 'bk-trigger', value: st.triggerDate })}
           </label>
         </div>
         <div class="bk-hint">Az üresen hagyott mező a dolgozóknál <b>törlődik</b> — az új cím
           teljes csere. A ${escHtml(CaseTypes.triggerLabel(t.caseType)).toLowerCase()} nem kötelező:
           ebből jön az ügy határideje.</div>
         <div class="bk-err" id="bk-err"></div>`);

    const l4 = lepesHtml(4, 'Összesítő és rögzítés', kesz ? 'done' : (vanDolgozo ? 'active' : 'off'), kesz
      ? rogzitesEredmenyHtml()
      : `<button type="button" class="btn btn-primary btn-sm" id="bk-review" ${vanDolgozo ? '' : 'disabled'}>
           Mi fog változni? — összesítő…</button>
         <div class="bk-hint">Az összesítő után, jóváhagyással írunk a nyilvántartásba.</div>`);

    const l5 = lepesHtml(5, 'Dokumentumok generálása', kesz ? 'active' : 'off',
      kesz ? generalasHtml(t) : '<div class="bk-hint">A rögzítés után nyílik meg.</div>');

    // A görgetés marad: eddig minden gomb (generálás, „Külön mappa”, sablon-
    // jelölő) után a lap tetejére ugrott az újrarajzolás.
    const regi = gyoker.querySelector('.ilap-test');
    const gorgetes = regi ? regi.scrollTop : 0;
    gyoker.innerHTML = `
      <header class="ilap-fej"><h2 id="bk-cim">Tömeges ügy — ${escHtml(t.label)}</h2>
        <p>${kesz
          ? `Rögzítve · ${st.ids.length} dolgozó · ${st.rogzites.ugyek.length} ügy a kötegben`
          : 'Több dolgozó egyszerre: adatfrissítés, ügyek és iratok egy helyen'}</p></header>
      <div class="ilap-test"><div class="bk-body">${l1}${l2}${l3}${l4}${l5}</div></div>
      <div class="ilap-lab"><button type="button" class="btn" id="bk-zar">${st.vissza && !kesz ? 'Vissza' : 'Bezárás'}</button></div>`;
    if (gorgetes) gyoker.querySelector('.ilap-test').scrollTop = gorgetes;
    kot(t);
  }

  function rogzitesEredmenyHtml() {
    const r = st.rogzites;
    if (r.korabbi) return `<div class="bk-ok">Rögzítve ${escHtml(r.korabbi)}-n — ${r.ugyek.length} ügy a kötegben.</div>`;
    const gond = r.hibak.length || r.nemMentett.length;
    return `
      <div class="${gond ? 'bk-warn' : 'bk-ok'}">
        ${r.nemMentett.length ? '' : `✓ ${st.ids.length - r.hibak.length} dolgozó adata mentve, és visszaolvasva a nyilvántartásból.`}
        ✓ ${r.ugyek.length} ügy megnyitva (Ügyek → „Tömeges” jelölés).
      </div>
      ${r.hibak.length ? `<ul class="bk-errlist">${r.hibak.map(h =>
          `<li><b>${escHtml(h.nev)}</b>: ${escHtml(h.uzenet)}</li>`).join('')}</ul>` : ''}
      ${r.nemMentett.length ? `<div class="bk-warn">⚠ Visszaolvasáskor eltérés — ezek NEM kerültek a
          tárolóba: ${r.nemMentett.map(escHtml).join(', ')}. Ellenőrizd az adatmappát, és töltsd újra.</div>` : ''}`;
  }

  function generalasHtml(t) {
    if (!jog('docgen.generate')) return '<div class="bk-hint">Dokumentumot generálni a mostani szinttel nem lehet.</div>';
    if (!DocgenModule.templatesReady()) {
      return `<div class="bk-hint">A sablonmappához nincs hozzáférés (a böngésző indulásonként elveszi).</div>
              <button type="button" class="btn btn-secondary btn-sm" id="bk-tpl-dir">A sablonok mappájának megnyitása</button>`;
    }
    const elerheto = DocgenModule.templateNames().slice().sort((a, b) => a.localeCompare(b, 'hu'));
    if (!st.sablonok) st.sablonok = new Set(elovalasztott(t.caseType, elerheto));
    const hozzarendelt = new Set((CaseTypes.byKey(t.caseType) || {}).templates || []);
    const hianyzo = [...hozzarendelt].filter(n => !elerheto.includes(n));
    const db = st.sablonok.size * st.ids.length;
    const kellMappa = FsService.hasFsApi;
    const kimenet = DocgenModule.outputDirName();

    return `
      <div class="bk-gen">
        <div class="bk-gen__col">
          <div class="bk-subtitle">Sablonok
            <a href="#" class="bk-link" id="bk-tpl-map">Hozzárendelés az ügytípushoz…</a></div>
          ${hozzarendelt.size ? '' : `<div class="bk-hint">Ehhez az ügytípushoz még nincs sablon rendelve —
            jelöld ki itt, vagy rendeld hozzá, hogy legközelebb előre ki legyenek választva.</div>`}
          <div class="bk-tpls">
            ${elerheto.map(n => `
              <label class="check-row bk-tpl">
                <input type="checkbox" data-tpl="${escHtml(n)}" ${st.sablonok.has(n) ? 'checked' : ''}>
                <span>${escHtml(n)}</span>${hozzarendelt.has(n) ? '<span class="bk-tag">ügytípus</span>' : ''}
              </label>`).join('') || '<div class="bk-hint">A sablonmappában nincs sablon.</div>'}
            ${hianyzo.map(n => `<div class="bk-tpl is-missing" title="Hozzárendelve, de nincs a sablonmappában">
              ${escHtml(n)} — nem található</div>`).join('')}
          </div>
        </div>
        <div class="bk-gen__col">
          <div class="bk-subtitle">Kimeneti mappa</div>
          <div class="bk-out">
            <span class="bk-outname">${kimenet ? '📁 ' + escHtml(kimenet)
              : (kellMappa ? 'nincs beállítva — a Dokumentumok fülön állítható be' : 'letöltésként érkeznek')}</span>
          </div>
          <div class="bk-hint">Ugyanaz a mappa és szabály, mint a Dokumentumok fülön: a
            Szálláshelyváltozás ügytípushoz rendelt sablonok a
            <code>03_Bejelentesek\\02_Szallashelyvaltozasok\\&lt;hónap&gt;</code> mappába, a többi a
            dolgozó saját mappájába kerül.</div>
          <div class="bk-actions">
            <button type="button" class="btn btn-primary" id="bk-gen-docx"
                    ${(!db || (kellMappa && !kimenet) || st.fut) ? 'disabled' : ''}>Iratok elkészítése (${db} fájl)</button>
          </div>
          <div class="bk-progress" id="bk-progress" ${st.fut ? '' : 'hidden'}><div id="bk-progress-bar"></div></div>
          <div class="bk-status" id="bk-status"></div>
          <div id="bk-result">${eredmenyHtml()}</div>
        </div>
      </div>`;
  }

  function eredmenyHtml() {
    const e = st.eredmeny;
    if (!e) return '';
    return `
      <div class="${e.errors.length ? 'bk-warn' : 'bk-ok'}">
        ${e.errors.length ? `Kész — ${e.errors.length} hiba, ` : '✓ '}${e.count} dokumentum
        ${e.outName ? `a <b>${escHtml(e.outName)}</b> mappában` : 'letöltve'}.
      </div>
      ${e.kimaradt ? `<div class="bk-warn">${e.kimaradt} dolgozónak nem készült irat: az adata nem mentődött el (lásd fent).</div>` : ''}
      ${e.errors.length ? `<ul class="bk-errlist">${e.errors.map(x => `<li>${escHtml(x)}</li>`).join('')}</ul>` : ''}
      ${e.pdf && e.docxCount && e.outName ? `<div class="bk-hint"><b>A PDF-hez:</b> ${e.szkript
          ? `a mappában kattints duplán a <code>${escHtml(DocgenPdfChain.SCRIPT_OUT)}</code> fájlra.`
          : `a konvertáló szkript nincs beállítva, ezért nem került a mappába — a Dokumentumok fül
             „PDF összefűzés” kártyáján állítható be (egyszer kell).`}</div>` : ''}
      ${!e.pdf && e.docxCount && e.outDir && jog('ui.expert') ? `<div class="bk-hint">
          <button type="button" class="btn btn-ghost btn-sm" id="bk-pdf">PDF készítése a kész iratokból…</button></div>` : ''}
      ${e.missing ? `<div class="bk-hint">${e.missing} dokumentumban maradt üres mező.
          <button type="button" class="btn btn-ghost btn-sm" id="bk-missing">Hiányzó adatok naplója</button></div>` : ''}`;
  }

  // ── Események ──────────────────────────────────────────────────────────────

  function kot(t) {
    q('#bk-zar').addEventListener('click', bezar);
    q('#bk-type')?.addEventListener('change', e => {
      st.tipus = e.target.value; st.ertekek = {}; rajzol();
    });
    q('#bk-pick')?.addEventListener('click', dolgozoValaszto);

    // A beírt érték azonnal az állapotba kerül: egy közbejött újrarajzolás
    // (pl. dolgozóválasztás után) így nem viszi el. Mikrotaszkban olvasunk: a
    // dátummaszk (utils.js) a dokumentum szintjén, a mi figyelőnk UTÁN alakítja
    // a „20261020”-at „2026-10-20”-ra.
    gyoker.querySelectorAll('.bk-grid [data-key]').forEach(el => {
      const ment = () => queueMicrotask(() => { st.ertekek[el.dataset.key] = el.value; });
      el.addEventListener('input', ment);
      el.addEventListener('change', ment);
    });
    const tr = q('#bk-trigger');
    if (tr) ['input', 'change'].forEach(ev =>
      tr.addEventListener(ev, () => queueMicrotask(() => { st.triggerDate = tr.value; })));

    q('#bk-review')?.addEventListener('click', () => osszesito(t));

    q('#bk-tpl-dir')?.addEventListener('click', async () => {
      try { await DocgenModule.requestTemplatesDir(); } catch (e) { toast(e.message, 'error'); }
      rajzol();
    });
    q('#bk-tpl-map')?.addEventListener('click', e => {
      e.preventDefault();
      openTemplates({ typeKey: t.caseType, onSaved: () => { st.sablonok = null; rajzol(); } });
    });
    gyoker.querySelectorAll('[data-tpl]').forEach(cb => cb.addEventListener('change', () => {
      if (cb.checked) st.sablonok.add(cb.dataset.tpl); else st.sablonok.delete(cb.dataset.tpl);
      rajzol();
      // A rajzolás új elemeket ad: a fókusz a most kattintott jelölőre tér vissza (átnézés 26.)
      gyoker.querySelector(`[data-tpl="${CSS.escape(cb.dataset.tpl)}"]`)?.focus();
    }));
    // A fő gomb Word-iratot ad; a PDF a Szakértő módban utólagos, kézi lépés
    // (plans/TERV-felulet-es-kimenet.md 2.).
    q('#bk-gen-docx')?.addEventListener('click', () => general(false));
    q('#bk-pdf')?.addEventListener('click', async () => {
      const e = st.eredmeny;
      e.szkript = await DocgenPdfChain.copyScript(e.outDir);
      e.pdf = true;
      rajzol();
    });
    q('#bk-missing')?.addEventListener('click', () => DocgenMissingLog.showDialog());
  }

  /** Ugyanaz a választó és ugyanazok az oszlopok, mint a Dokumentumok fülön. */
  function dolgozoValaszto() {
    let emberek = [];
    try { emberek = EmployeeRepo.all(); } catch { emberek = []; }
    if (!emberek.length) { toast('A nyilvántartás üres.', 'warn'); return; }
    const mezok = SchemaStore.fields();
    const sorok = emberek.map(emp => {
      const sap = EmployeeRepo.currentIdentifier(emp, 'sap');
      let ugy = null, nyitott = [];
      try { ugy = CaseRepo.docIdentifiers(emp.id); nyitott = CaseRepo.forEmployee(emp.id, { includeClosed: false }); } catch { ugy = null; }
      return DocgenEgyszeru.valasztoSor({
        id: emp.id, nev: nevOf(emp), torzsszam: sap ? sap.value : '',
        nyitottUgy: nyitott.map(c => CaseTypes.label(c.type)).join(', '),
        lejarat: (emp.fields || {}).expiration_of_rp || '',
        ertekek: SchemaStore.resolveValues(emp.fields, 'hu'), mezok,
        extra: { 'EH szám': ugy ? ugy.ehNumber : '', 'Iktatószám': ugy ? ugy.fileNumber : '' },
      });
    });
    ClientPicker.open({
      title:      'Érintett dolgozók kiválasztása',
      rows:       sorok,
      visibleColumns: DocgenEgyszeru.VALASZTO_ELSO,
      // Új kulcs: a régi mentett oszlopkészlet nyers sémakulcsokra hivatkozott
      storageKey: 'docgen-dolgozok',
      selected:   st.ids,
      rowKey:     r => r.__id,
      onSave: (rows, keys) => { st.ids = keys; rajzol(); },
    });
  }

  function osszesito(t) {
    const err = q('#bk-err');
    const vanErtek = mezoi(t).some(f => str(st.ertekek[f.key]));
    if (!vanErtek) { if (err) err.textContent = 'Add meg az új szálláshely adatait.'; return; }
    if (st.triggerDate && !/^\d{4}-\d{2}-\d{2}$/.test(st.triggerDate)) {
      if (err) err.textContent = 'A dátum alakja: ÉÉÉÉ-HH-NN.'; return;
    }
    const sorok = terv(t, st.ids, st.ertekek);
    const hibak = [...new Set(sorok.flatMap(s => s.hibak))];
    if (hibak.length) { if (err) err.innerHTML = hibak.map(escHtml).join('<br>'); return; }
    if (err) err.textContent = '';

    const ujCim = sorok[0] ? sorok[0].ujCim : '';
    const nyitott = sorok.filter(s => s.nyitottUgy).length;
    showDialog({
      title: `Összesítő — ${sorok.length} dolgozó`,
      body: `
        <div class="bk-dlg-head">
          Új szálláshely: <b>${escHtml(ujCim || '—')}</b>
          ${st.triggerDate ? ` · ${escHtml(CaseTypes.triggerLabel(t.caseType))}: <b>${escHtml(CaseTypes.huDatum(st.triggerDate))}</b>` : ''}
        </div>
        ${nyitott ? `<div class="bk-warn">${nyitott} dolgozónak már van nyitott
          „${escHtml(CaseTypes.label(t.caseType))}” ügye — új ügy nyílik mellé.</div>` : ''}
        <div class="data-table-wrap" style="max-height:52vh">
          <table class="data-table bk-dlg-table">
            <thead><tr><th>Dolgozó</th><th>Jelenlegi cím</th><th>Változás</th></tr></thead>
            <tbody>${sorok.map(s => `
              <tr>
                <td><b>${escHtml(s.nev)}</b>${s.nyitottUgy ? ' <span class="bk-tag is-warn">van nyitott ügye</span>' : ''}</td>
                <td>${escHtml(s.regiCim || '—')}</td>
                <td>${s.valtozasok.length ? s.valtozasok.map(v => `
                  <div><span class="bk-muted">${escHtml(v.label)}:</span> ${escHtml(v.from || '—')} →
                    ${v.to ? `<b>${escHtml(v.to)}</b>` : '<b class="bk-del">(törlődik)</b>'}</div>`).join('')
                  : '<span class="bk-muted">nincs változás — a cím már ez</span>'}</td>
              </tr>`).join('')}</tbody>
          </table>
        </div>
        <p class="ef-hint">Jóváhagyás után: a címek a nyilvántartásba íródnak (a változásnaplóban
          „tömeges ügyintézés” forrással), és dolgozónként megnyílik egy ügy közös kötegben.</p>`,
      footer: `
        <button class="btn btn-ghost btn-sm" data-zar>Mégse</button>
        <button class="btn btn-primary btn-sm" id="bk-confirm">Jóváhagyom és rögzítem</button>`,
    });
    const gomb = document.getElementById('bk-confirm');
    gomb.addEventListener('click', async () => {
      gomb.disabled = true;
      gomb.textContent = 'Rögzítés…';
      try {
        st.rogzites = await rogzit(t, sorok, { triggerDate: st.triggerDate || null });
        st.batchId = st.rogzites.batchId;
        closeDialog();
        BevLogger.info('TOMEGES_UGY', `Tömeges ${t.label}: ${sorok.length} dolgozó`,
          `ugyek=${st.rogzites.ugyek.length}, hibak=${st.rogzites.hibak.length}, nemMentett=${st.rogzites.nemMentett.length}`,
          `batch=${st.batchId}`);
        toast(st.rogzites.nemMentett.length || st.rogzites.hibak.length
          ? '⚠ A rögzítés részben sikerült — nézd meg a részleteket'
          : `✓ ${sorok.length} dolgozó rögzítve, ${st.rogzites.ugyek.length} ügy megnyitva`,
          st.rogzites.nemMentett.length || st.rogzites.hibak.length ? 'error' : 'success');
        rajzol();
      } catch (e) {
        gomb.disabled = false;
        gomb.textContent = 'Jóváhagyom és rögzítem';
        BevLogger.error('TOMEGES_UGY', 'A tömeges rögzítés nem sikerült', e.message, '');
        toast('A mentés nem sikerült: ' + e.message, 'error');
      }
    });
  }

  async function general(pdf) {
    if (st.fut) return;
    // Akinek az adata nem mentődött el (írási hiba vagy visszaolvasási eltérés), annak a régi
    // adattal készülne irat: kimarad, és az eredmény megmondja (átnézés 8.).
    const rg = st.rogzites || {};
    const kimarad = new Set([...(rg.hibak || []).map(h => h.id), ...(rg.elteres || [])]);
    const ids = st.ids.filter(id => !kimarad.has(id));
    if (!ids.length) { toast('Egyik dolgozó adata sem mentődött el, ezért irat sem készül.', 'error'); return; }
    // A kimeneti mappa engedélye: a kattintás a felhasználói gesztus.
    let outDir = null;
    if (FsService.hasFsApi) {
      try { outDir = await DocgenModule.requestOutputDir(); } catch { outDir = null; }
      if (!outDir) { toast('A kimeneti mappához nincs engedély — a Dokumentumok fülön állítsd be.', 'error'); return; }
    }
    const sablonok = [...st.sablonok];
    st.fut = true;
    st.eredmeny = null;
    rajzol();
    const bar = q('#bk-progress-bar'), allapot = q('#bk-status');
    const status = (msg, pct) => {
      if (allapot) allapot.textContent = msg;
      if (bar && pct != null) bar.style.width = pct + '%';
    };
    try {
      const r = await DocgenModule.generateFor({
        employeeIds: ids, templates: sablonok, outputDir: outDir,
        docx: true, pdf, ui: { status },
      });
      st.eredmeny = Object.assign(r, { pdf, outDir, outName: outDir ? outDir.name : '', kimaradt: st.ids.length - ids.length });
    } catch (e) {
      st.eredmeny = { count: 0, docxCount: 0, missing: 0, errors: [e.message], pdf, outName: '' };
    } finally {
      st.fut = false;
      rajzol();
    }
  }

  // ── Ügytípus ↔ sablon hozzárendelés ────────────────────────────────────────

  /**
   * A sablonmappa sablonjai jelölőnégyzettel, ügytípusonként. A hozzárendelés a
   * közös configba kerül (`CaseTypes` → docgen-config.json), és a tömeges
   * generálás ebből választ elő. Ami hozzá van rendelve, de most nincs a
   * mappában, megmarad — egy átmeneti mappahiba ne törölje.
   */
  function openTemplates({ typeKey = null, purpose = null, onSaved = null } = {}) {
    // Kérelemnél engedélytípusonként is van lista (TERV-egyedi-iratgeneralas.md 3.1)
    const listak = CaseTypes.templateLists();
    if (!listak.length) return;
    const kulcs = l => `${l.typeKey}|${l.purpose || ''}`;
    // A munkapéldány: kulcs → Set; egy cél listájánál null = az alaplistát örökli
    const munka = new Map(listak.map(l => [kulcs(l), !l.purpose || CaseTypes.hasOwnTemplates(l.typeKey, l.purpose)
      ? new Set(CaseTypes.templatesFor(l.typeKey, l.purpose)) : null]));
    let aktiv = munka.has(`${typeKey}|${purpose || ''}`) ? `${typeKey}|${purpose || ''}`
      : (munka.has(`${typeKey}|`) ? `${typeKey}|` : kulcs(listak[0]));
    let szuro = '';

    showDialog({
      title: 'Ügytípus-sablonok',
      body: `
        <p class="ef-hint">Mely sablonok kellenek egy ügytípushoz? A tömeges ügyintézésnél és
          az Ügyek listából indított generálásnál ezek lesznek előre kijelölve.</p>
        <div class="bk-map-bar">
          <select class="field-select" id="ct-type">
            ${listak.map(l => `<option value="${escHtml(kulcs(l))}" ${kulcs(l) === aktiv ? 'selected' : ''}>${escHtml(l.label)}</option>`).join('')}
          </select>
          <input type="search" class="field-input" id="ct-q" placeholder="Sablon keresése…">
        </div>
        <div id="ct-info"></div>
        <div id="ct-body" class="bk-map-list"></div>`,
      footer: `
        <button class="btn btn-ghost btn-sm" data-zar>Mégse</button>
        <button class="btn btn-primary btn-sm" id="ct-save">Mentés</button>`,
    });

    const body = document.getElementById('ct-body');
    const info = document.getElementById('ct-info');
    const lista = () => {
      if (!DocgenModule.templatesReady()) {
        info.innerHTML = '';
        body.innerHTML = `<div class="bk-hint">A sablonmappához nincs hozzáférés.</div>
          <button type="button" class="btn btn-secondary btn-sm" id="ct-dir">A sablonok mappájának megnyitása</button>`;
        document.getElementById('ct-dir').addEventListener('click', async () => {
          try { await DocgenModule.requestTemplatesDir(); } catch (e) { toast(e.message, 'error'); }
          lista();
        });
        return;
      }
      const l = listak.find(x => kulcs(x) === aktiv);
      const alapKulcs = `${l.typeKey}|`;
      const sajat = munka.get(aktiv);
      const jelolt = sajat || munka.get(alapKulcs);
      const alapNev = (listak.find(x => kulcs(x) === alapKulcs) || {}).label || '';
      info.innerHTML = !l.purpose ? '' : sajat
        ? '<div class="bk-hint">Saját lista. <a href="#" class="bk-link" id="ct-reset">Vissza az alaplistához</a></div>'
        : `<div class="bk-hint">Nincs saját listája — a „${escHtml(alapNev)}” érvényes. Ha itt módosítasz, saját listát kap.</div>`;
      document.getElementById('ct-reset')?.addEventListener('click', e => {
        e.preventDefault(); munka.set(aktiv, null); lista();
      });
      const elerheto = DocgenModule.templateNames().slice().sort((a, b) => a.localeCompare(b, 'hu'));
      const nincs = [...jelolt].filter(n => !elerheto.includes(n));
      const lathato = elerheto.filter(n => !szuro || n.toLowerCase().includes(szuro));
      body.innerHTML = lathato.map(n => `
          <label class="check-row bk-tpl">
            <input type="checkbox" data-ct="${escHtml(n)}" ${jelolt.has(n) ? 'checked' : ''}>
            <span>${escHtml(n)}</span>
          </label>`).join('')
        + nincs.map(n => `
          <label class="check-row bk-tpl is-missing" title="Nincs a sablonmappában">
            <input type="checkbox" data-ct="${escHtml(n)}" checked>
            <span>${escHtml(n)} — nem található</span>
          </label>`).join('')
        || '<div class="bk-hint">Nincs sablon.</div>';
      body.querySelectorAll('[data-ct]').forEach(cb => cb.addEventListener('change', () => {
        // Az örökölt lista első módosítása saját listát csinál belőle
        if (!munka.get(aktiv)) munka.set(aktiv, new Set(jelolt));
        if (cb.checked) munka.get(aktiv).add(cb.dataset.ct); else munka.get(aktiv).delete(cb.dataset.ct);
        if (!sajat) lista();
      }));
    };
    document.getElementById('ct-type').addEventListener('change', e => { aktiv = e.target.value; lista(); });
    document.getElementById('ct-q').addEventListener('input', e => { szuro = e.target.value.trim().toLowerCase(); lista(); });
    lista();

    document.getElementById('ct-save').addEventListener('click', async () => {
      for (const l of listak) {
        const set = munka.get(kulcs(l));
        CaseTypes.setTemplatesFor(l.typeKey, l.purpose, set ? [...set] : null);
      }
      try {
        const tarolva = await CaseTypes.save();
        closeDialog();
        toast(tarolva ? '✓ Ügytípus-sablonok mentve'
                      : 'Mentve erre a munkamenetre (nincs adatmappa)', tarolva ? 'success' : 'warn');
        if (onSaved) onSaved();
      } catch (e) {
        toast('A mentés nem sikerült: ' + e.message, 'error');
      }
    });
  }

  return {
    TIPUSOK, tipus, mezoi, terv, rogzit, torol, koteg, kotegek, elovalasztott,
    hasznalhato, open, openTemplates,
  };
})();
