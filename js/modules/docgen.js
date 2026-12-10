'use strict';

const DocgenModule = (() => {

  // A fiókot a bejelentkezés adja meg, a script betöltése UTÁN — ezért az
  // init()-ben vesszük fel, nem a modul törzsében (TERV-fiokok.md 3.2).
  let currentUser = '';

  // ── Hiányzó-adat napló ────────────────────────────────────────────────────

  // ── Állapot ──────────────────────────────────────────────────────────────
  let state = {
    clientRows:       [],
    selectedClients:  [],
    clientFilterCols: [],
    templatesDir:     null,
    // [{name, subdir}] — fiókra szűrve
    allTemplates:     [],
    chosenTemplates:  new Set(),
    templateGroups:   [],
    activeGroups:     new Set(),
    outputDir:        null,
    // Van-e ÍRÁSI engedély a kimeneti mappára. A handle megléte nem jelenti, hogy
    // írni is tudunk: a file:// engedély indulásonként elveszik.
    outputWritable:   false,
    maiNap:           '',
    // A legutóbbi generálás fájljai [{name, clientName, templateName}].
    // Ebből találja meg az összefűzés a lemezre került PDF-eket.
    // Szándékosan csak memóriában él: a fájlnevek személyneveket tartalmaznak,
    // ezért nem tesszük a böngésző tárolójába.
    lastGenerated:    [],
    // ── PDF összefűzés ──────────────────────────────────────────────────────
    mergeEnabled:    false,
    mergeMode:       'per_client',   // 'per_client' | 'per_template'
    mergeTemplates:  null,           // null = mind; Set = csak ezek kerülnek bele
  };

  // ── Dátum helpers ─────────────────────────────────────────────────────────
  function _todayDot() {
    const d = new Date();
    return `${d.getFullYear()}.${String(d.getMonth()+1).padStart(2,'0')}.${String(d.getDate()).padStart(2,'0')}`;
  }
  function _dotToInput(dot) { return dot ? dot.replace(/\./g, '-') : ''; }
  function _inputToDot(inp) { return inp ? inp.replace(/-/g, '.') : ''; }
  /** A „Dátum az iraton” felirata: a választott nap, vagy a mai „(ma)” jelöléssel. */
  function datumSzoveg() {
    const ma = _todayDot();
    return state.maiNap && state.maiNap !== ma ? state.maiNap : `${ma} (ma)`;
  }

  let container;

  // ── Init ──────────────────────────────────────────────────────────────────
  function init(el) {
    currentUser = Settings.currentUser();
    container = el;
    loadSettings();

    // Az alegységek a magtól csak azt kapják meg, amire tényleg szükségük van.
    DocgenNaming.init({
      buildRenderRow,
      firstEmployee: () => state.clientRows[0] || null,
    });
    DocgenMerge.init({ state, q, employeeName, nameTokens });
    DocgenGroups.init({ state, refreshTemplates, rebuildGroupFilterBtns, saveSettings });

    // A nyilvántartás betöltése az első render ELŐTT: az összesítő a belső
    // azonosítókból nevet old fel, ahhoz kell a clientRows.
    loadFromRegistry({ silent: true });
    render();
    restoreHandles();

    // A nyilvántartás bármely változása (felvitel, import, kilépés) azonnal
    // látszódjon itt is – így nem lehet elavult listából generálni.
    EmployeeRepo.onChange(() => { loadFromRegistry({ silent: true }); renderAll(); });

    window.addEventListener('docgenTabActivated', e => {
      if (e.detail !== 'docgen') return;
      loadFromRegistry({ silent: true });
      renderAll();
      // P4: tab-aktiváción re-scan a sablonmappa esetén — frissíti, ha közben módosult
      if (state.templatesDir) {
        refreshTemplates({ silent: true }).catch(err =>
          BevLogger.warn('TEMPLATE_RESCAN', 'Tab-aktiváción re-scan sikertelen', err.message, ''));
      }
    });
  }

  /** Oldalsáv és munkaterület újrarajzolása a jelenlegi állapotból. */
  function renderAll() {
    // Az egyszerű nézet egy lapon van; módváltáskor (Megnézem úgy…) is teljes rajz
    if (rajzoltMod !== 'szakerto' || egyszeruMod()) { render(); return; }
    const sb = q('#dg-sidebar');
    if (sb) { sb.innerHTML = renderSidebar(); bindSidebar(); }
    const ws = q('#dg-workspace');
    if (ws) { ws.innerHTML = renderWorkspace(); bindWorkspace(); refreshTemplateList(); }
    updateClientCount();
    updateGenButtons();
    updateGenSummary();
  }

  // Per-user settings kulcs — minden fióknak saját mentése van
  function _docgenKey() {
    const u = (currentUser || '').replace(/[^a-zA-Z0-9]/g, '_');
    return u ? 'docgen_u_' + u : 'docgen';
  }

  function loadSettings() {
    const s = Settings.get(_docgenKey(), {});
    state.selectedClients  = s.selectedClients  || [];
    state.clientFilterCols = s.clientFilterCols || [];
    // backward compat: migrate old single chosenTemplate string
    const savedTpls = s.chosenTemplates || (s.chosenTemplate ? [s.chosenTemplate] : []);
    state.chosenTemplates  = new Set(savedTpls);
    state.templateGroups   = Settings.getAccountGroups(currentUser);
    state.activeGroups     = new Set();
    // Mai nap: globális, minden fiókra érvényes; alapértelmezett = mai dátum.
    // A kézi felülírás csak a beállítás napján él — korábban örökre megmaradt,
    // és minden irat (pl. TAJ-meghatalmazás) a régen beállított dátumot kapta.
    const mn = Settings.get('global_mai_nap', null);
    state.maiNap = (mn && mn.nap === _todayDot() && mn.ertek) || _todayDot();
    // PDF összefűzés — per-user beállítások
    const ms = Settings.get(DocgenMerge.MERGE_KEY(), {});
    state.mergeEnabled   = ms.enabled  ?? false;
    state.mergeMode      = ms.mode     ?? 'per_client';
    const rawTpls        = ms.mergeTemplates;
    state.mergeTemplates = Array.isArray(rawTpls) ? new Set(rawTpls) : null;
  }

  function saveSettings() {
    Settings.set(_docgenKey(), {
      selectedClients:  state.selectedClients,
      chosenTemplates:  [...state.chosenTemplates],
      clientFilterCols: state.clientFilterCols,
    });
    Settings.setAccountGroups(currentUser, state.templateGroups);
  }

  // ── PDF kimenet ───────────────────────────────────────────────────────────
  // A PDF-előállítás tudatosan le van választva a generálásról: az app dolga ott
  // ér véget, hogy helyes nevű DOCX-ek vannak a kimeneti mappában.
  //
  // A konverziót a tools/docx-pdf.vbs végzi (Word COM) – a környezet-próba
  // szerint ez az út járható, és teljes Word-hűséget ad. Böngészőből nem lehet
  // Wordöt vezérelni, ezért itt nincs és nem is lehet beépített konverzió.

  // Mappát Intézőben megnyitni böngészőből NEM lehet: a File System Access API
  // handle-t ad, nem elérési utat, és nincs API a fájlkezelő indítására. Ezt
  // korábban egy helyi kiszolgáló végezte – az kikerült a pipeline-ból, ezért a
  // „megnyitás" gombok is. Ami maradt: a mappa NEVE látszik a sidebarban.

  // Progresszív onboarding frissítés:
  //  - Ha a workspace az onboard nézetet mutatja, frissíti a lépések állapotát
  //    (done / aktív / disabled) az aktuális state alapján.
  //  - Ha mind a két kötelező lépés (excel + sablonmappa) kész → kilép az onboardból.
  // Hívd meg minden handle-változás után (restore + interaktív kiválasztás egyaránt).
  function _refreshOnboardSteps() {
    const ws = q('#dg-workspace');
    if (!ws || !ws.querySelector('.dg-onboarding')) return; // nem onboard nézetben vagyunk

    const hasExcel = state.clientRows.length > 0;
    const hasDir   = !!state.templatesDir;

    // Mind a kettő kész → teljes workspace re-render, onboard elhagyása
    if (hasExcel && hasDir) {
      ws.innerHTML = renderWorkspace();
      bindWorkspace();
      refreshTemplateList();
      updateGenButtons();
      updateGenSummary();
      return;
    }

    // Progresszív lépés-frissítés a meglévő DOM-on
    const step1 = q('#dg-ob-registry');
    const step2 = q('#dg-ob-dir');
    const step3 = q('#dg-ob-clients');

    if (step1 && hasExcel) step1.classList.add('done');
    if (step2 && hasDir) {
      step2.classList.remove('disabled'); // mindig távolítsd el, mielőtt 'done'-t adsz
      step2.classList.add('done');
    } else if (step2 && hasExcel) {
      step2.classList.remove('disabled'); // excel kész → step 2 megnyílik
    }
    if (step3 && hasExcel) step3.classList.remove('disabled');
  }

  async function restoreHandles() {
    let needsBanner = false;
    try {
      const h = await FsService.loadHandle('templates_dir');
      if (h && await FsService.queryPermissionOnly(h)) {
        state.templatesDir = h;
        // render() fut a restoreHandles() előtt → teljes sidebar UI szinkronizálás
        _rerenderTemplatesDirUI();
      } else if (h) {
        // Handle ismert, de engedély nélkül — mutatjuk a nevet, banner kéri vissza a hozzáférést
        needsBanner = h;
        const dirInfo = q('#dg-dir-info');
        if (dirInfo) { dirInfo.title = h.name; dirInfo.innerHTML = _folderSVG + escHtml(h.name); }
        const setBtn = q('#dg-set-dir');
        if (setBtn) setBtn.innerHTML = 'A sablonok mappájának megnyitása (engedély kell)';
      }
    } catch {}

    if (state.templatesDir) {
      await refreshTemplates();
      _refreshOnboardSteps(); // sablonmappa visszaállítva → kilépés onboardingból
    }

    // ── Output mappa restore — engedély nélkül is tárolva, banner-rel ─────────
    let outputBanner = false;
    try {
      const h = await FsService.loadHandle('output_dir');
      if (h) {
        if (await FsService.queryPermissionOnly(h, true)) {
          state.outputDir = h;
          state.outputWritable = true;
          rerenderSidebarSettings();
        } else {
          // Handle ismert, de engedély nélkül — megőrizzük state-ben, banner kéri vissza az engedélyt
          state.outputDir = h;
          state.outputWritable = false;   // a gomb 🔒-t mutat, a 3. lépés nem „kész”
          rerenderSidebarSettings();
          outputBanner = true;
        }
      }
    } catch (e) {
      BevLogger.warn('OUTPUT_DIR_RESTORE', 'Output mappa restore sikertelen', e.message, '');
    }

    // Az egyszerű nézet és a lap a mappákat rajzoláskor írja ki: a visszaállítás után újra kell
    // rajzolni, különben a következő fülváltásig „Nincs beállítva” marad (átnézés 32.). A
    // bannerek csak ezután jönnek, mert a rajzolás eltüntetné őket.
    if (rajzoltMod !== 'szakerto') render();
    if (!state.templatesDir && needsBanner) showDirRestoreBanner(needsBanner);  // needsBanner = a handle
    if (outputBanner) showOutputDirRestoreBanner();
  }

  function showDirRestoreBanner(knownHandle) {
    const sec = q('.sidebar-section');
    if (!sec) return;
    const banner = document.createElement('div');
    banner.id = 'dg-restore-banner';
    banner.style.cssText = 'background:var(--c-amber);color:#fff;font-size:12px;' +
      'padding:8px 10px;border-radius:6px;margin:6px 0;cursor:pointer;text-align:center';
    const dirName = knownHandle?.name;
    banner.textContent = dirName
      ? `A sablonok mappájának megnyitása (${dirName}) — a böngésző minden indításkor újra kéri`
      : 'A sablonok mappájának megnyitása — a böngésző minden indításkor újra kéri';
    banner.addEventListener('click', async () => {
      banner.remove();
      if (knownHandle) {
        // Van tárolt handle → közvetlenül engedélyt kérünk (nem új picker)
        try {
          const granted = await FsService.verifyPermission(knownHandle);
          if (granted) {
            state.templatesDir = knownHandle;
            _rerenderTemplatesDirUI();
            toast(`A sablonok mappája: ${knownHandle.name}`, 'success');
            await refreshTemplates();
            _refreshOnboardSteps();
          } else {
            toast('Hozzáférés megtagadva', 'error');
          }
        } catch (e) {
          BevLogger.error('TEMPLATE_DIR_RESTORE', 'Sablonmappa engedély visszakérés sikertelen', e.message, '');
          toast('Visszaállítás sikertelen: ' + e.message, 'error');
        }
      } else {
        await onSetTemplatesDir();
      }
    });
    sec.parentElement.insertBefore(banner, sec);
  }

  // P2: Output mappa restore banner (zavarmentes, NEM automatikus permission prompt)
  function showOutputDirRestoreBanner() {
    // Idempotens: ne dupla-banner
    if (q('#dg-output-restore-banner')) return;
    const sec = q('.sidebar-section');
    if (!sec) return;
    const banner = document.createElement('div');
    banner.id = 'dg-output-restore-banner';
    banner.style.cssText = 'background:var(--c-amber);color:#fff;font-size:12px;' +
      'padding:8px 10px;border-radius:6px;margin:6px 0;cursor:pointer;text-align:center';
    const dirName = state.outputDir?.name || 'kimenet';
    banner.textContent = `A mentés helyének megnyitása (${dirName}) — a böngésző minden indításkor újra kéri`;
    banner.addEventListener('click', async () => {
      try {
        if (state.outputDir && await FsService.verifyPermission(state.outputDir, true)) {
          state.outputWritable = true;
          banner.remove();
          rerenderSidebarSettings();
          toast(`A mentés helye megnyitva: ${state.outputDir.name}`, 'success');
          BevLogger.info('OUTPUT_DIR_RESTORE', 'Output mappa-engedély visszaállítva', '', state.outputDir.name);
        } else {
          toast('Hozzáférés megtagadva', 'error');
        }
      } catch (e) {
        BevLogger.error('OUTPUT_DIR_RESTORE', 'Permission visszakérés sikertelen', e.message, state.outputDir?.name || '');
        toast('Visszaállítás sikertelen: ' + e.message, 'error');
      }
    });
    sec.parentElement.insertBefore(banner, sec);
  }

  // user-prefixed localStorage helper (getter: 1 arg, setter: 2 args)
  function _userPref(key, value) {
    const u = (currentUser || '').replace(/[^a-zA-Z0-9]/g, '_');
    const k = u ? key + '_' + u : key;
    if (arguments.length === 1) return Settings.get(k, '');
    Settings.set(k, value);
  }

  // ── Render ────────────────────────────────────────────────────────────────
  /** Egyszerű mód: `ui.expert` nélkül (TERV-felulet-es-kimenet.md 1.2, TERV-ux-felulvizsgalat.md 4.1.5). */
  function egyszeruMod() { return typeof Auth !== 'undefined' && !Auth.can('ui.expert'); }
  let rajzoltMod = null;

  function render() {
    rajzoltMod = lapEl && container === lapEl ? 'lap' : egyszeruMod() ? 'egyszeru' : 'szakerto';
    container.innerHTML = rajzoltMod === 'lap' ? renderLap() : rajzoltMod === 'egyszeru' ? renderEgyszeru() : `
      <div class="sidebar" id="dg-sidebar">${renderSidebar()}</div>
      <div class="workspace" id="dg-workspace">${renderWorkspace()}</div>
      ${actionbarHtml()}
    `;
    bindSidebar();
    bindWorkspace();
    if (rajzoltMod !== 'szakerto') bindEgyszeru();
    if (rajzoltMod === 'lap') bindLap();
    bindActionbar();
    refreshTemplateList();
    const srch = q('#dg-tpl-search');
    if (srch) srch.value = '';
    updateGenButtons();
    updateGenSummary();
  }

  // ── Művelet-sáv: a fő gomb mindig látszik (A3, 2.2) ──────────────────────
  function actionbarHtml(elotte = '') {
    return `
      <div class="dg-actionbar" role="region" aria-label="Iratok elkészítése">
        <span class="dg-actionbar__sum" id="dg-e-osszeg"></span>
        <span class="hiany-sor" id="dg-gen-hiany" aria-live="polite"></span>
        ${elotte}<button id="dg-gen-both" class="btn btn-primary dg-primary-btn" aria-describedby="dg-gen-hiany">
          <span class="dg-btn-fill" id="dg-btn-fill"></span>
          <span class="dg-btn-label" id="dg-btn-label">Iratok elkészítése</span>
        </button>
      </div>`;
  }

  function bindActionbar() {
    const genBoth = q('#dg-gen-both');
    // Word-irat; a PDF a Szakértő mód kézi lépése (TERV-felulet-es-kimenet.md 2.)
    if (genBoth) genBoth.addEventListener('click', () => runGenerate({ docx: true,  pdf: false }));
  }

  // ── Egyszerű nézet: három lépés + művelet-sáv (A3, mockup A) ────────────
  function torzsszam(emp) {
    const sap = emp && EmployeeRepo.currentIdentifier(emp, 'sap');
    return sap ? sap.value : '';
  }

  function nyitottUgyek(empId) {
    try { return CaseRepo.forEmployee(empId, { includeClosed: false }); } catch { return []; }
  }

  function nyitottUgySzoveg(empId) {
    const n = nyitottUgyek(empId);
    if (!n.length) return 'Nincs — a mappát a készítéskor kérdezzük';
    const c = n[0];
    return [CaseTypes.label(c.type), c.ehNumber ? 'EH ' + c.ehNumber : '']
      .filter(Boolean).join(', ') + (n.length > 1 ? ` (+${n.length - 1})` : '');
  }

  function renderEgyszeru(lap = false) {
    const vanSzemely = state.clientRows.length > 0;
    const kivalasztott = state.selectedClients
      .map(id => state.clientRows.find(e => e.id === id)).filter(Boolean);
    const kinek = kivalasztott.length ? `
      <table class="data-table dg-e-kinek">
        <thead><tr><th>Dolgozó</th><th>Törzsszám</th><th>Nyitott ügy</th><th><span class="sr-only">Művelet</span></th></tr></thead>
        <tbody>${kivalasztott.map(e => `
          <tr><td>${escHtml(employeeName(e))}</td><td>${escHtml(torzsszam(e))}</td>
              <td>${escHtml(nyitottUgySzoveg(e.id))}</td>
              <td class="dg-e-act"><button type="button" class="btn-link" data-kivesz="${escHtml(e.id)}"
                  aria-label="Kivétel: ${escHtml(employeeName(e))}">Kivétel</button></td></tr>`).join('')}
        </tbody>
      </table>` : `<p class="dg-e-ures">${vanSzemely
        ? 'Még nincs kiválasztott dolgozó. Írd be a nevét vagy a törzsszámát, és nyomj Entert.'
        : 'A nyilvántartás üres. A dolgozókat a <b>Nyilvántartás</b> fülön lehet felvinni.'}</p>`;

    const sablonok = state.templatesDir ? `
        <p class="dg-e-hint" id="dg-elojeloles"></p>
        <input type="search" class="field-input dg-tpl-search" id="dg-tpl-search"
               placeholder="Sablon keresése…" aria-label="Sablon keresése" autocomplete="off">
        <div class="template-radio-list" id="dg-template-list"></div>` : `
        <p class="dg-e-ures">A sablonok mappája nincs beállítva ezen a gépen.</p>
        <button type="button" class="btn btn-secondary" id="dg-set-dir">A sablonok mappájának megnyitása…</button>`;

    const datum = datumSzoveg();
    return `
      <div class="dg-egyszeru">
        <div class="sidebar-section dg-slot"></div>
        ${lap ? '' : '<p class="dg-e-lead">Válaszd ki, kinek és milyen iratot készítünk. Word-irat készül, a dolgozó mappájába.</p>'}

        <section class="dg-step${kivalasztott.length ? ' is-kesz' : ''}" aria-labelledby="dg-s1">
          <span class="dg-step__num" aria-hidden="true">1</span>
          <div class="dg-step__body">
            <h2 id="dg-s1">Kinek?</h2>
            <div class="dg-e-grp">
            ${kinek}
            <div class="dg-e-row">
              <input type="search" class="field-input" id="dg-kinek" list="dg-kinek-lista" autocomplete="off"
                     placeholder="Név vagy törzsszám, majd Enter…" aria-label="Dolgozó hozzáadása név vagy törzsszám alapján"
                     aria-describedby="dg-kinek-hiba">
              <datalist id="dg-kinek-lista">${state.clientRows.map(e =>
                `<option value="${escHtml(employeeName(e) + (torzsszam(e) ? ` (${torzsszam(e)})` : ''))}"></option>`).join('')}</datalist>
              <button type="button" class="btn btn-secondary" id="dg-choose-clients">Több dolgozó kiválasztása…</button>
            </div>
            <div class="hiany-sor" id="dg-kinek-hiba" aria-live="polite"></div>
            </div>
          </div>
        </section>

        <section class="dg-step${state.chosenTemplates.size ? ' is-kesz' : ''}" aria-labelledby="dg-s2">
          <span class="dg-step__num" aria-hidden="true">2</span>
          <div class="dg-step__body">
            <h2 id="dg-s2">Milyen iratot?</h2>
            <div class="dg-e-grp">${sablonok}</div>
          </div>
        </section>

        <section class="dg-step" aria-labelledby="dg-s3">
          <span class="dg-step__num" aria-hidden="true">3</span>
          <div class="dg-step__body">
            <h2 id="dg-s3">Hova és milyen dátummal?</h2>
            <div class="dg-e-grp">
            <dl class="dg-e-dl">
              <dt>Mentés helye</dt>
              <dd>${state.outputDir
                ? `A dolgozó mappája a <b>${escHtml(state.outputDir.name)}</b> mappán belül`
                : `Nincs beállítva <button type="button" class="btn btn-secondary btn-sm" id="dg-set-output">A mentés helyének megnyitása…</button>`}</dd>
              <dt>Dátum az iraton</dt>
              <dd><span id="dg-e-datum">${escHtml(datum)}</span>
                <button type="button" class="btn-link" id="dg-datum-mas" aria-expanded="false">Másik dátum</button>
                <span class="dg-e-datummezo" id="dg-e-datummezo" hidden>
                  ${dateFieldHtml({ id: 'dg-mai-nap-input', value: _dotToInput(state.maiNap), attrs: 'aria-label="Dátum az iraton"' })}
                </span></dd>
            </dl>
            <details class="dg-e-mi" id="dg-sum-wrap">
              <summary>Mi készül? <span id="dg-sum-count"></span></summary>
              <div id="dg-sum-body"></div>
            </details>
            <button type="button" class="btn-link" id="dg-show-missing-log">Hiányzó adatok naplója</button>
            </div>
          </div>
        </section>

        <div class="dg-result-card" id="dg-result-card">
          <div class="dg-result-title" id="dg-result-title"></div>
          <div class="dg-result-actions" id="dg-result-actions"></div>
          <div id="dg-missing-panel"></div>
        </div>
        <div class="status-section dg-e-status">
          <div class="progress-wrap"><div class="progress-bar" id="dg-progress"></div></div>
          <div class="dg-e-status__row">
            <div class="status-text" id="dg-status" role="status"></div>
            <div class="progress-pct" id="dg-pct"></div>
          </div>
        </div>
      </div>
      ${lap ? '' : actionbarHtml()}`;
  }

  // ── Iratok-lap (D5): az egyszerű nézet lapként, bárhonnan (Ctrl+I) ──────
  // Ugyanaz az állapot, kötés és runGenerate: a `container` a lap idejére a
  // <dialog>, a q() így a lapban keres; bezáráskor visszaáll a fülre.
  let lapEl = null, fulContainer = null;

  function renderLap() {
    const szakerto = typeof Auth !== 'undefined' && Auth.can('ui.expert')
      ? '<button type="button" class="btn-link" id="ilap-szakerto">Szakértői nézet…</button>' : '';
    return `
      <header class="ilap-fej"><h2 id="ilap-cim">Iratok készítése</h2>
        <p>Word-irat készül, a dolgozó mappájába.</p></header>
      <div class="ilap-test">${renderEgyszeru(true)}</div>
      ${actionbarHtml(`${szakerto}<button type="button" class="btn" id="ilap-zar">Bezárás</button>`)}`;
  }

  function bindLap() {
    q('#ilap-zar')?.addEventListener('click', () => lapEl.close());
    q('#ilap-szakerto')?.addEventListener('click', () => {
      lapEl.close();
      document.querySelector('.nav-i[data-nav="iratok"]')?.click();
    });
  }

  /** A lap megnyitása; `empIds`: a kontextus dolgozói (előtölt, a sablon az ügytípusból). */
  function lap(empIds = null, { tipusok = [] } = {}) {
    if (!lapEl) {
      lapEl = document.createElement('dialog');
      lapEl.className = 'ilap';
      lapEl.setAttribute('aria-labelledby', 'ilap-cim');
      document.body.appendChild(lapEl);
      // Generálás közben nem zárható (a folyamatjelző a lapon fut)
      lapEl.addEventListener('cancel', e => { if (q('#dg-gen-both')?.disabled) e.preventDefault(); });
      lapEl.addEventListener('keydown', e => {
        if (e.ctrlKey && e.key === 'Enter') { e.preventDefault(); q('#dg-gen-both')?.click(); }
      });
      lapEl.addEventListener('close', () => { container = fulContainer; lapEl.innerHTML = ''; render(); });
    }
    if (lapEl.open) return;
    loadFromRegistry({ silent: true });
    if (empIds && empIds.length) {
      const van = new Set(state.clientRows.map(r => r.id));
      state.selectedClients = empIds.filter(id => van.has(id));
      state.chosenTemplates.clear();
      state.elojelolesSzoveg = '';
      elojelol(tipusok);
      saveSettings();
    }
    fulContainer = container;
    fulContainer.innerHTML = '';   // ugyanazok az azonosítók: egyszerre csak egy példány
    container = lapEl;
    render();
    lapEl.showModal();
    if (typeof window.kinoves === 'function') window.kinoves(lapEl);
    q('#dg-kinek')?.focus();
  }

  /** Nyitott ügyek típusa szerint előjelöl, ha még nincs kijelölt sablon. */
  /** `extra`: ügytípusok a nyitott ügyeken felül (pl. a Hosszabbításokból: rp_hosszabbitas). */
  function elojelol(extra = []) {
    if (state.chosenTemplates.size) return;
    const tipusok = state.selectedClients.flatMap(id => nyitottUgyek(id).map(c => c.type)).concat(extra);
    const nevek = DocgenEgyszeru.elojelolendo(tipusok,
      t => (CaseTypes.byKey(t) || {}).templates || [], state.allTemplates.map(t => t.name));
    if (!nevek.length) return;
    nevek.forEach(n => state.chosenTemplates.add(n));
    state.elojelolesSzoveg = 'Az ügytípushoz beállított iratok be vannak jelölve.';
  }

  function bindEgyszeru() {
    const kinek = q('#dg-kinek');
    const hiba = q('#dg-kinek-hiba');
    if (kinek) kinek.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const sorok = state.clientRows.map(emp => ({ id: emp.id, nev: employeeName(emp), torzsszam: torzsszam(emp) }));
      const talalat = DocgenEgyszeru.keres(sorok, kinek.value);
      if (!kinek.value.trim()) return;
      if (!talalat.length) { hiba.textContent = `Nincs ilyen dolgozó: „${kinek.value.trim()}”. Próbáld a törzsszámmal.`; return; }
      // Azonos nevű dolgozók közül nem választunk találomra (átnézés 5.): a törzsszám dönt
      const pontos = talalat.filter(t => t.nev === kinek.value.trim());
      if (pontos.length > 1) {
        hiba.textContent = `${pontos.length} dolgozónak ez a neve — válassz a listából, vagy írd be a törzsszámát.`;
        return;
      }
      if (talalat.length > 1 && !pontos.length) {
        hiba.textContent = `${talalat.length} dolgozó illik rá — írj többet a nevéből, vagy válassz a listából.`;
        return;
      }
      const id = (pontos[0] || talalat[0]).id;
      if (!state.selectedClients.includes(id)) state.selectedClients = [...state.selectedClients, id];
      elojelol();
      saveSettings();
      render();
      q('#dg-kinek')?.focus();
    });
    container.querySelectorAll('[data-kivesz]').forEach(b => b.addEventListener('click', () => {
      state.selectedClients = state.selectedClients.filter(id => id !== b.dataset.kivesz);
      saveSettings();
      render();
      q('#dg-kinek')?.focus();
    }));
    const mas = q('#dg-datum-mas');
    if (mas) mas.addEventListener('click', () => {
      const m = q('#dg-e-datummezo');
      m.hidden = !m.hidden;
      mas.setAttribute('aria-expanded', String(!m.hidden));
      if (!m.hidden) q('#dg-mai-nap-input')?.focus();
    });
    const elo = q('#dg-elojeloles');
    if (elo) elo.textContent = state.elojelolesSzoveg || '';
  }

  // A munkaterület elrendezése fix (D12, WCAG 2.5.7): a korábban mentett
  // kártya-sorrend és oszlop-arány figyelmen kívül marad.

  function renderSidebar() {
    const cnt      = state.selectedClients.length;
    const dirName  = state.templatesDir ? state.templatesDir.name : 'Nincs beállítva';
    const osszes   = state.clientRows.length;
    const isAdmin  = Settings.isAdmin();
    const step1done = cnt > 0;
    const step2done = !!state.templatesDir;
    const step3done = !!state.outputDir && state.outputWritable;
    const pendingStep = !step1done ? 1 : !step2done ? 2 : !step3done ? 3 : 0;
    return `
      <div class="sidebar-section ${pendingStep === 1 ? 'sidebar-section--pending' : ''}">
        <div class="sidebar-section-title"><span class="sidebar-step-badge ${step1done ? 'done' : ''}" id="dg-step-1">1</span>Személyek</div>
        <div class="info-row" id="dg-source-info" title="Az adatok a Nyilvántartás fülön kezelhetők">
          ${_folderSVG}${osszes ? `Nyilvántartás – ${osszes} személy` : 'A nyilvántartás üres'}
        </div>
        <button class="sidebar-btn" id="dg-choose-clients">
          Személyek kiválasztása
          <span class="badge ${cnt ? 'badge-green' : 'badge-muted'}" style="margin-left:auto">${cnt}</span>
        </button>
      </div>

      <div class="sidebar-section ${pendingStep === 2 ? 'sidebar-section--pending' : ''}">
        <div class="sidebar-section-title"><span class="sidebar-step-badge ${step2done ? 'done' : ''}" id="dg-step-2">2</span>Sablonok</div>
        <button class="sidebar-btn" id="dg-set-dir">
          ${state.templatesDir ? 'A sablonok mappájának cseréje…' : 'A sablonok mappájának megnyitása…'}
        </button>
        <div class="info-row" id="dg-dir-info" title="${escHtml(dirName)}">${_folderSVG}${escHtml(dirName)}</div>
        <button class="sidebar-btn" id="dg-manage-groups">Csoportok kezelése</button>
      </div>

      <div class="sidebar-section ${pendingStep === 3 ? 'sidebar-section--pending' : ''}">
        <div class="sidebar-section-title"><span class="sidebar-step-badge ${step3done ? 'done' : ''}" id="dg-step-3">3</span>Kimenet</div>
        <button class="sidebar-btn" id="dg-set-output">
          ${state.outputDir ? 'A mentés helyének cseréje…' : 'A mentés helyének megnyitása…'}
        </button>
        <div class="info-row" id="dg-output-info">
          ${_folderSVG}${escHtml(state.outputDir ? state.outputDir.name : 'Nincs beállítva')}
        </div>
      </div>

      <div class="sidebar-section" style="padding-top:4px;padding-bottom:4px">
        <button class="sidebar-btn" id="dg-show-missing-log">Hiányzó adatok naplója</button>
      </div>
    `;
  }

  // P6: csoport-szint védekező mélység-számítás
  // Edge case-ek: leading/trailing slash, dupla slash, üres path-szegmens
  function _groupDepth(g) {
    if (!g || typeof g !== 'string') return 0;
    // Trim slashes és normalizáljuk a többszörös slash-eket
    const normalized = g.replace(/^\/+|\/+$/g, '').replace(/\/+/g, '/');
    if (!normalized) return 0;
    return normalized.split('/').length;
  }

  function _groupLeafName(g) {
    if (!g) return 'Összes';
    const normalized = g.replace(/^\/+|\/+$/g, '').replace(/\/+/g, '/');
    if (!normalized) return 'Összes';
    return normalized.split('/').pop();
  }

  function buildGroupFilterHTML(allGroups, activeGroups) {
    const byDepth = {};
    const treeForLog = [];
    allGroups.forEach(g => {
      const depth = _groupDepth(g);
      (byDepth[depth] = byDepth[depth] || []).push(g);
      treeForLog.push({ name: g, depth, leaf: _groupLeafName(g) });
    });

    // P6 diagnosztikai log a fa-állapotról
    BevLogger.debug('GROUP_TREE',
      `Csoport-fa render (${allGroups.length} elem)`,
      BevLogger.snapshot(treeForLog),
      `user=${currentUser}, activeGroups=${[...(activeGroups || [])].join('|')}`);

    return Object.keys(byDepth).sort((a, b) => Number(a) - Number(b)).map(depth => {
      const d = Number(depth);
      const chips = byDepth[d].map(g => {
        const isActive = g === '' ? activeGroups.size === 0 : activeGroups.has(g);
        return `<button class="group-filter-btn ${isActive ? 'active' : ''}" data-group="${escHtml(g)}"
          title="${escHtml(g || 'Összes')}">${escHtml(_groupLeafName(g))}</button>`;
      }).join('');
      if (d === 0) return `<div class="group-filter-row"><div class="group-filter-chips">${chips}</div></div>`;
      return `
        <div class="group-filter-row group-filter-row--collapsible" data-depth="${d}">
          <button class="group-filter-row-toggle" data-depth-toggle="${d}">
            <span class="toggle-arrow">▼</span>${d}. szint
          </button>
          <div class="group-filter-chips">${chips}</div>
        </div>`;
    }).join('');
  }

  function renderWorkspace() {
    // Onboard mindaddig látható, amíg mind a két kötelező lépés nem teljesül.
    // (&&-ról ||-ra változott: ha csak az egyik van meg, még onboardon maradunk
    // és a progresszív lépésfrissítő aktiválja a következő gombot.)
    // Onboard mindaddig látható, amíg a nyilvántartás üres vagy nincs sablonmappa.
    const vanSzemely = state.clientRows.length > 0;
    const hasDir     = !!state.templatesDir;
    const onboardMode = !vanSzemely || !hasDir;
    if (onboardMode) {
      const step1Cls = vanSzemely ? 'done' : '';
      const step2Cls = hasDir ? 'done' : vanSzemely ? '' : 'disabled';
      const step3Cls = vanSzemely ? '' : 'disabled';
      const step2Sub = vanSzemely ? 'A .docx sablonokat tartalmazó mappa'
                                  : 'A nyilvántartás feltöltése után érhető el';
      const step3Sub = vanSzemely ? 'Válaszd ki, kinek generáljunk dokumentumot'
                                  : 'A nyilvántartás feltöltése után érhető el';
      return `
        <div class="dg-onboarding">
          <div style="font-size:13px;color:var(--c-muted)">Az első generáláshoz kövesd a lépéseket:</div>
          <div class="dg-onboard-steps">
            <div class="dg-onboard-step ${step1Cls}" id="dg-ob-registry">
              <div class="dg-onboard-num">1</div>
              <div>
                <div class="dg-onboard-label">Személyek felvitele</div>
                <div class="dg-onboard-sub">${vanSzemely
                  ? state.clientRows.length + ' személy a nyilvántartásban'
                  : 'Ugrás a Nyilvántartás fülre'}</div>
              </div>
              <span class="dg-onboard-arrow">›</span>
            </div>
            <div class="dg-onboard-step ${step2Cls}" id="dg-ob-dir">
              <div class="dg-onboard-num">2</div>
              <div>
                <div class="dg-onboard-label">A sablonok mappájának megnyitása</div>
                <div class="dg-onboard-sub">${step2Sub}</div>
              </div>
              <span class="dg-onboard-arrow">›</span>
            </div>
            <div class="dg-onboard-step ${step3Cls}" id="dg-ob-clients">
              <div class="dg-onboard-num">3</div>
              <div>
                <div class="dg-onboard-label">Személyek kiválasztása</div>
                <div class="dg-onboard-sub">${step3Sub}</div>
              </div>
              <span class="dg-onboard-arrow">›</span>
            </div>
          </div>
        </div>
      `;
    }

    const groups   = state.templateGroups;
    const filtered = filteredTemplates();

    const groupBtns = buildGroupFilterHTML(['', ...groups.map(g => g.name)], state.activeGroups);

    const tplCnt = state.chosenTemplates.size;
    const checkItems = filtered.length
      ? filtered.map(t => `
            <label class="template-radio-item">
              <input type="checkbox" name="dg-template" value="${escHtml(t.name)}"
                ${state.chosenTemplates.has(t.name) ? 'checked' : ''}>
              <span>${escHtml(t.name)}</span>
              ${t.subdir ? `<span class="dg-tpl-csop" title="${escHtml(t.subdir)}">${escHtml(t.subdir.split('/').pop())}</span>` : ''}
            </label>
          `).join('')
      : bevEmptyState('Nincs sablon. Állítsd be a sablonmappát.', 'shield-mark');

    return `
      <div class="workspace-col" id="dg-col-templates">
        <div class="ws-card" id="dg-card-templates">
          <div class="ws-card-header">
                        <div class="ws-card-title">Sablonok</div>
            <span class="ws-card-warning" id="dg-tpl-warn">
              <svg width="11" height="11" viewBox="0 0 16 16" fill="none">
                <path d="M8 2L1.5 14h13L8 2z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>
                <path d="M8 6v3.5M8 11.5v.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
              </svg>
              Nincs kiválasztva
            </span>
            <div style="display:flex;align-items:center;gap:10px">
              <button type="button" class="btn-link checklist-action-link" id="dg-tpl-all">Mind</button>
              <button type="button" class="btn-link checklist-action-link" id="dg-tpl-none">Egyik sem</button>
              <span class="grp-n" id="dg-template-state">
                ${tplCnt ? tplCnt + ' kiválasztva' : '— nincs —'}
              </span>
            </div>
          </div>
          <div class="ws-card-body">
            <div class="dg-tpl-search-wrap">
              <svg viewBox="0 0 16 16" fill="none">
                <circle cx="7" cy="7" r="4.5" stroke="currentColor" stroke-width="1.4"/>
                <path d="M10.5 10.5l2.5 2.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
              </svg>
              <input type="text" class="dg-tpl-search" id="dg-tpl-search"
                     placeholder="Sablon keresése…" autocomplete="off">
            </div>
            <div class="group-filters" id="dg-group-filters">${groupBtns}</div>
            <div class="template-radio-list" id="dg-template-list">${checkItems}</div>
          </div>
        </div>

      </div>


      <div class="workspace-col" id="dg-col-gen">
        <div class="ws-card" id="dg-card-mai-nap">
          <div class="ws-card-header">
                        <div class="ws-card-title">Mai nap</div>
            <button type="button" id="dg-mai-nap-today" class="btn-link" title="Visszaállítás mai dátumra">Ma</button>
          </div>
          <div class="ws-card-body" style="padding:10px 12px">
            ${dateFieldHtml({ id: 'dg-mai-nap-input', value: _dotToInput(state.maiNap) })}
            <p class="dg-e-hint" style="margin-top:6px">Sablonban: <code style="font-family:monospace">{{mai nap}}</code></p>
          </div>
        </div>

        <div class="ws-card" id="dg-card-summary">
          <div class="ws-card-header">
                        <div class="ws-card-title">Összesítő</div>
            <span id="dg-sum-count" class="grp-n"></span>
          </div>
          <div class="ws-card-body" id="dg-sum-body"
              style="padding:6px 12px 10px;max-height:320px;overflow-y:auto">
            <div style="color:var(--c-muted);font-size:12px;font-style:italic">
              Válassz dolgozókat és sablonokat a generáláshoz.</div>
          </div>
        </div>

        <div class="ws-card expert-only" id="dg-card-merge">
          <div class="ws-card-header">
                        <div class="ws-card-title">PDF összefűzés</div>
            <label style="display:flex;align-items:center;gap:5px;margin-left:auto;cursor:pointer;user-select:none" title="PDF összefűzés be/ki">
              <input type="checkbox" id="dg-merge-enabled" ${state.mergeEnabled ? 'checked' : ''}
                style="display:none">
              <div id="dg-merge-toggle-track" style="width:32px;height:17px;border-radius:9px;
                background:${state.mergeEnabled ? 'var(--c-green)' : 'var(--c-border)'};
                position:relative;transition:background .15s;flex-shrink:0">
                <div style="width:13px;height:13px;border-radius:50%;background:#fff;
                  position:absolute;top:2px;
                  left:${state.mergeEnabled ? '17px' : '2px'};
                  transition:left .15s;box-shadow:0 1px 3px rgba(0,0,0,.25)"></div>
              </div>
              <span id="dg-merge-toggle-label" class="grp-n">
                ${state.mergeEnabled ? 'Aktív' : ''}
              </span>
            </label>
          </div>
          <div class="ws-card-body" id="dg-merge-body" style="padding:0">
            ${DocgenMerge.renderCardBody()}
          </div>
        </div>

        <div class="ws-card" id="dg-card-gen">
          <div class="ws-card-header">
                        <div class="ws-card-title">Generálás</div>
          </div>
          <div class="ws-card-body">
            <div id="dg-gen-summary" class="dg-summary">
              <span class="dg-summary-empty">Nincs kijelölve dolgozó vagy sablon</span>
            </div>
            <div class="dg-result-card" id="dg-result-card">
              <div class="dg-result-title" id="dg-result-title"></div>
              <div class="dg-result-actions" id="dg-result-actions"></div>
              <div id="dg-missing-panel"></div>
            </div>
            <div class="status-section" style="margin-top:16px">
              <div class="progress-wrap"><div class="progress-bar" id="dg-progress"></div></div>
              <div style="display:flex;justify-content:space-between">
                <div class="status-text" id="dg-status">Készen áll</div>
                <div class="progress-pct" id="dg-pct"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ── Eseménykötések ────────────────────────────────────────────────────────
  function bindSidebar() {
    const missingLogBtn = q('#dg-show-missing-log');
    if (missingLogBtn) missingLogBtn.addEventListener('click', DocgenMissingLog.showDialog);
    // Az 1. lépés gombja: enélkül a „Személyek kiválasztása" néma volt
    q('#dg-choose-clients')?.addEventListener('click', openClientDialog);
    q('#dg-set-dir')?.addEventListener('click', onTemplatesDirBtn);
    q('#dg-manage-groups')?.addEventListener('click', DocgenGroups.openGroupsDialog);
    q('#dg-set-output')?.addEventListener('click', onSetOutput);
  }

  function bindWorkspace() {
    // Onboarding gombok — pointer-events:none CSS védi a 'disabled' lépéseket,
    // így a handlert mindig hozzácsatoljuk; a klick csak aktív lépésen sül el.
    const obRegistry = q('#dg-ob-registry');
    if (obRegistry) obRegistry.addEventListener('click', () => {
      navValt('dolgozok');
    });
    const obDir = q('#dg-ob-dir');
    if (obDir) obDir.addEventListener('click', onSetTemplatesDir);
    const obClients = q('#dg-ob-clients');
    if (obClients) obClients.addEventListener('click', openClientDialog);

    const srchInput = q('#dg-tpl-search');
    if (srchInput) {
      srchInput.addEventListener('input', e => {
        const q2 = e.target.value.trim().toLowerCase();
        q('#dg-template-list').querySelectorAll('.template-radio-item').forEach(item => {
          const name = (item.querySelector('span') || item).textContent.toLowerCase();
          item.style.display = name.includes(q2) ? '' : 'none';
        });
      });
    }

    const groupFilters = q('#dg-group-filters');
    if (groupFilters) groupFilters.addEventListener('click', e => {
      const depthToggle = e.target.closest('[data-depth-toggle]');
      if (depthToggle) {
        const row = depthToggle.closest('.group-filter-row--collapsible');
        if (row) row.classList.toggle('group-filter-row--collapsed');
        return;
      }
      const btn = e.target.closest('.group-filter-btn');
      if (!btn) return;
      const g = btn.dataset.group;
      if (g === '') {
        state.activeGroups.clear();
      } else if (state.activeGroups.has(g)) {
        state.activeGroups.delete(g);
      } else {
        state.activeGroups.add(g);
      }
      updateGroupFilterBtns();
    });
    const tplList = q('#dg-template-list');
    if (tplList) tplList.addEventListener('change', e => {
      if (e.target.name !== 'dg-template') return;
      const name = e.target.value;
      if (e.target.checked) state.chosenTemplates.add(name);
      else state.chosenTemplates.delete(name);
      updateTemplateState();
      saveSettings();
      updateGenButtons();
      updateGenSummary();
    });
    const applyTplSelect = () => { refreshTemplateList(); updateTemplateState(); saveSettings(); updateGenButtons(); updateGenSummary(); };
    const tplAll = q('#dg-tpl-all');
    // A „Mind” és az „Egyik sem” a LÁTHATÓ sablonokra hat: a csoport- és a szöveges szűrés után
    const lathatok = () => [...(q('#dg-template-list')?.querySelectorAll('.template-radio-item') || [])]
      .filter(i => i.style.display !== 'none').map(i => i.dataset.tplName).filter(Boolean);
    if (tplAll) tplAll.addEventListener('click', () => {
      lathatok().forEach(n => state.chosenTemplates.add(n));
      applyTplSelect();
    });
    const tplNone = q('#dg-tpl-none');
    if (tplNone) tplNone.addEventListener('click', () => {
      lathatok().forEach(n => state.chosenTemplates.delete(n));
      applyTplSelect();
    });
    // ── Mai nap kártya ────────────────────────────────────────────────────────
    const maiNapInput = q('#dg-mai-nap-input');
    if (maiNapInput) {
      // Félbehagyott gépelés („2026-03") ne kerüljön a sablonokba dátumként
      maiNapInput.addEventListener('change', e => {
        const v = e.target.value.trim();
        state.maiNap = /^\d{4}-\d{2}-\d{2}$/.test(v) ? _inputToDot(v) : _todayDot();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) e.target.value = _dotToInput(state.maiNap);
        Settings.set('global_mai_nap', { ertek: state.maiNap, nap: _todayDot() });
        const felirat = q('#dg-e-datum');   // az egyszerű nézet „Dátum az iraton” sora (átnézés 12.)
        if (felirat) felirat.textContent = datumSzoveg();
      });
    }
    const maiNapToday = q('#dg-mai-nap-today');
    if (maiNapToday) {
      maiNapToday.addEventListener('click', () => {
        state.maiNap = _todayDot();
        Settings.set('global_mai_nap', { ertek: state.maiNap, nap: _todayDot() });
        if (maiNapInput) {
          maiNapInput.value = _dotToInput(state.maiNap);
          maiNapInput.dispatchEvent(new Event('input', { bubbles: true }));  // a naptár is kövesse
        }
      });
    }

    // ── PDF összefűzés kártya ─────────────────────────────────────────────────
    const mergeToggle = q('#dg-merge-enabled');
    if (mergeToggle) {
      mergeToggle.addEventListener('change', () => {
        state.mergeEnabled = mergeToggle.checked;
        DocgenMerge.saveSettings();
        DocgenMerge.updateCard();
      });
    }
    DocgenMerge.bindCardBody();
  }

  function q(sel) { return container.querySelector(sel); }

  // Mappa ikon — info-row-okban használt inline SVG
  const _folderSVG = '<svg class="info-row__icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">' +
    '<path d="M2 4.5A1.5 1.5 0 013.5 3h3l1.5 2H13A1.5 1.5 0 0114.5 6.5v6A1.5 1.5 0 0113 14H3' +
    'a1.5 1.5 0 01-1.5-1.5v-8z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>';

  // ── Kontextus-menü sablonokhoz ────────────────────────────────────────────
  let _ctxMenu = null;
  function _showCtxMenu(x, y, items) {
    _hideCtxMenu();
    _ctxMenu = document.createElement('div');
    _ctxMenu.className = 'bev-ctx-menu';
    _ctxMenu.style.cssText = `position:fixed;left:${x}px;top:${y}px;z-index:9999;
      background:var(--c-card);border:1px solid var(--c-border);border-radius:8px;
      box-shadow:0 4px 16px rgba(0,0,0,.14);padding:4px 0;min-width:200px;`;
    items.forEach(item => {
      if (!item) {
        const sep = document.createElement('div');
        sep.style.cssText = 'height:1px;background:var(--c-border);margin:3px 0';
        _ctxMenu.appendChild(sep);
        return;
      }
      const btn = document.createElement('button');
      btn.style.cssText = 'display:flex;align-items:center;gap:8px;width:100%;padding:7px 14px;' +
        'background:none;border:none;font-size:13px;color:var(--c-text);cursor:pointer;text-align:left;' +
        'transition:background .1s';
      btn.onmouseenter = () => { btn.style.background = 'var(--c-bg)'; };
      btn.onmouseleave = () => { btn.style.background = 'none'; };
      btn.innerHTML = `<span style="font-size:15px">${item.icon || ''}</span>${escHtml(item.label)}`;
      btn.addEventListener('click', () => { _hideCtxMenu(); item.action(); });
      _ctxMenu.appendChild(btn);
    });
    document.body.appendChild(_ctxMenu);
    document.addEventListener('click', _hideCtxMenu, { once: true });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') _hideCtxMenu(); }, { once: true });
  }
  function _hideCtxMenu() {
    if (_ctxMenu) { _ctxMenu.remove(); _ctxMenu = null; }
  }

  // ── Import-táblázat betöltés ───────────────────────────────────────────────
  /**
   * Az adatforrás a nyilvántartás. A sorok mindig frissen állnak elő, hogy a
   * Nyilvántartás fülön végzett módosítás azonnal látszódjon itt is.
   *
   * A kiválasztás kulcsa a rekord állandó belső azonosítója – korábban a
   * megjelenített név volt, amitől két azonos nevű ember egybeolvadt.
   */
  function loadFromRegistry({ silent = false } = {}) {
    if (!EmployeeRepo.hasBackend()) return;
    try {
      state.clientRows = EmployeeRepo.all();
    } catch {
      state.clientRows = [];   // a nyilvántartás még nincs betöltve
      return;
    }

    // Időközben törölt/kilépett személyek kiesnek a kijelölésből
    const letezo = new Set(state.clientRows.map(e => e.id));
    const elotte = state.selectedClients.length;
    state.selectedClients = state.selectedClients.filter(id => letezo.has(id));
    if (!silent && elotte !== state.selectedClients.length) {
      toast(`${elotte - state.selectedClients.length} kijelölt személy már nem elérhető`, 'warn');
    }

    updateClientCount();
    saveSettings();
  }

  /** Egy rekord megjelenítendő neve a listákban és a fájlnevekben. */
  function employeeName(emp) {
    const v = SchemaStore.resolveValues(emp.fields, 'hu');
    return v.full_name || v.surname || v.forename || '(névtelen)';
  }

  /**
   * A fájlnév-minták két név-tokenje, a sémából feloldva.
   *
   * A `clientRows` elemei `fields`-alapú rekordok, nem magyar címkés sorok:
   * a közvetlen `emp['Vezetéknév']` mindig undefined. Az összefűzés korábban
   * pont ezt csinálta, ezért kapta minden csomag ugyanazt a nevet.
   */
  function nameTokens(emp) {
    const v = SchemaStore.resolveValues((emp && emp.fields) || {}, 'hu');
    return { 'Vezetéknév': v.surname || '', 'Keresztnév': v.forename || '' };
  }

  /** Belső azonosítóból megjelenítendő név — a UUID sosem kerül a felületre. */
  function clientLabel(id) {
    const emp = state.clientRows.find(e => e.id === id);
    return emp ? employeeName(emp) : '(ismeretlen személy)';
  }

  /**
   * A sablonokba kerülő értékkészlet: a séma szerint magyarra renderelve,
   * a számított mezőkkel együtt, plusz a nem sémabeli extra jelölők.
   */
  function buildRenderRow(emp) {
    const v = SchemaStore.resolveValues(emp.fields, 'hu');

    // A gépi kulcsok mellé a magyar címkék is bekerülnek kulcsként. Így a
    // fájlnév-minták ([Vezetéknév]) és a magyar nevű sablon-jelölők a
    // séma-feloldó nélkül, egyszerű kulcskereséssel is működnek.
    for (const f of SchemaStore.fields()) {
      const cimke = f.label.hu;
      if (cimke && v[cimke] === undefined) v[cimke] = v[f.key];
    }

    v['mai nap'] = state.maiNap;
    const sap = EmployeeRepo.currentIdentifier(emp, 'sap');
    if (sap) v['Azonosító'] = sap.value;

    // Az ügyből jövő hatósági azonosítók ({{EH szám}}, {{Iktatószám}}). Ezek
    // NEM a nyilvántartás mezői – a séma nem ismeri őket –, ezért ugyanúgy sima
    // kulcsként kerülnek a sorba, mint a {{mai nap}}. Ha az ügyek nincsenek
    // betöltve (nincs adatmappa), a generálás emiatt nem állhat meg: a jelölő
    // üresen marad, és a hiányzó adatok naplója kiírja.
    Object.assign(v, ugyJelolok(emp.id));
    return v;
  }

  /** Az ügyekből jövő azonosítók, ha az ügyek egyáltalán be vannak töltve. */
  function ugyAzonositok(empId) {
    try { return CaseRepo.docIdentifiers(empId); } catch { return null; }
  }

  /** Ugyanaz sablon-jelölőkre bontva; ügyek nélkül üres, nem hiba. */
  function ugyJelolok(empId) {
    try { return CaseRepo.docTags(empId); } catch { return {}; }
  }

  /**
   * Séma-alapú jelölő-feloldó egy rekordhoz.
   *
   * Ez teszi lehetővé a kétnyelvű sablonokat: `{{Neme}}` → „Férfi",
   * `{{Neme_EN}}` → „Male" – ugyanabból a mezőből, a séma fordításai alapján.
   * A magyar címke, a gépi kulcs és a jelölő-aliasok mind működnek, ahogy a
   * dátum-részek (`{{date_of_birth_year}}`) és a szótár is.
   *
   * Egy sablon ugyanazt a jelölőt többször is tartalmazza, ezért gyorsítótár.
   *
   * `fordItatlan` (opcionális Set): ide gyűlnek azok az ANGOL alakot kérő
   * jelölők, amikhez van adat, de nincs szótári pár – vagyis a magyar szöveg
   * megy ki az angol rovatba. Ez eddig némán történt.
   */
  function makeSchemaResolver(emp, forditatlan) {
    const gyorsito = new Map();
    return (name) => {
      if (!gyorsito.has(name)) {
        gyorsito.set(name, SchemaStore.renderTag(name, emp.fields));
        if (forditatlan && SchemaStore.isUntranslated(name, emp.fields)) forditatlan.add(name);
      }
      return gyorsito.get(name);
    };
  }

  /**
   * Séma-alapú összehasonlító a `{{CHECK:Neme=male}}` alakú jelölőkhöz.
   * Enum mezőnél a kanonikus id-t veti össze, tehát a sablon írhat magyar,
   * angol vagy gépi alakot is.
   */
  function makeSchemaMatcher(emp) {
    return (name, vart) => SchemaStore.tagEquals(name, vart, emp.fields);
  }

  function updateClientCount() {
    const el = q('#dg-client-count');
    if (el) el.textContent = state.selectedClients.length;
    const badge = q('#dg-choose-clients .badge');
    if (badge) {
      badge.textContent = state.selectedClients.length;
      badge.className = 'badge ' + (state.selectedClients.length ? 'badge-green' : 'badge-muted');
    }
    // A gomb szándékosan NEM tiltódik le üres nyilvántartásnál: a letiltott
    // állapot elavulhat (és el is avult), a párbeszéd viszont frissen olvassa
    // a nyilvántartást, és üres listánál megmondja, hova kell menni.
    updateGenSummary();
    window.updateHeaderBreadcrumb?.({
      sourceName: state.clientRows.length ? `Nyilvántartás (${state.clientRows.length} személy)` : null,
      clientCount: state.selectedClients.length,
      onClientClick: openClientDialog,
    });
  }

  // ── Sablonmappa ───────────────────────────────────────────────────────────
  /** A sidebar gombja: ha még nincs mappa, kér egyet; ha van, váltásra kérdez. */
  function onTemplatesDirBtn() {
    return state.templatesDir ? onSwitchTemplatesDir() : onSetTemplatesDir();
  }

  async function onSetTemplatesDir({ force = false } = {}) {
    const h = await FsService.getOrRequestDir('templates_dir', 'Sablonmappa', { force });
    if (!h) return;
    state.templatesDir = h;
    _rerenderTemplatesDirUI();
    toast(`A sablonok mappája: ${h.name}`, 'success');
    await refreshTemplates();
    _refreshOnboardSteps(); // ha onboardon vagyunk: aktiválja step 2 done állapotát / kilép onboardból
  }

  // ── Másik sablonmappa választása (megerősítéssel) ─────────────────────────
  async function onSwitchTemplatesDir() {
    const chosenCount = state.chosenTemplates.size;
    const oldName = state.templatesDir?.name || '?';
    showDialog({
      title: 'A sablonok mappájának cseréje',
      body: `
        <p style="margin:0 0 12px;font-size:13px">
          A sablonok mappája most: <strong>${escHtml(oldName)}</strong>
        </p>
        <p style="margin:0 0 12px;font-size:13px">
          Új sablonmappára váltva a jelenleg kiválasztott
          <strong>${chosenCount}</strong> sablon kiválasztása elveszik.
        </p>
        <p style="margin:0;font-size:12px;color:var(--c-muted)">
          A meglévő mappához rögzített fájl-engedélyek továbbra is megmaradnak,
          csak a kiválasztás kerül törlésre. Folytatod?
        </p>`,
      footer: `
        <button class="btn btn-primary btn-sm" id="dg-switch-confirm">Igen, váltok</button>
        <button class="btn btn-ghost btn-sm" data-zar>Mégse</button>`,
    });
    document.getElementById('dg-switch-confirm').addEventListener('click', async () => {
      closeDialog();
      // State reset
      state.templatesDir = null;
      state.allTemplates = [];
      state.chosenTemplates.clear();
      state.activeGroups.clear();
      saveSettings();
      BevLogger.info('TEMPLATE_DIR_SWITCH', `Sablonmappa-váltás indítva: ${oldName}`, '', '');
      // Új mappa kérése — force: a tárolt handle-t átugorva jöjjön fel a picker
      await onSetTemplatesDir({ force: true });
      // Sidebar újrarajzolása, hogy a switch gomb is frissüljön
      const sidebar = q('#dg-sidebar');
      if (sidebar) {
        sidebar.innerHTML = renderSidebar();
        bindSidebar();
      }
      updateGenButtons();
      updateGenSummary();
    });
  }

  // ── Template-szkennelés ───────────────────────────────────────────────────
  // opts.silent: ne mutasson toast-ot, csak változás esetén
  async function refreshTemplates(opts = {}) {
    const silent     = !!opts.silent;
    const prevNames  = state.allTemplates.map(t => t.name);
    const prevChosen = [...state.chosenTemplates];

    state.allTemplates = [];
    const scanResult = await scanDir(state.templatesDir);
    autoEnsureSubdirGroups();

    // P4 / M1: reconcile csak akkor, ha a szkennelés SIKERES volt
    // (legalább 1 sablon jött vissza, VAGY a mappa biztosan üres és a scan nem hibára futott)
    if (scanResult.ok) {
      const currentNames = new Set(state.allTemplates.map(t => t.name));
      const removed = prevChosen.filter(name => !currentNames.has(name));
      const added   = state.allTemplates
        .map(t => t.name)
        .filter(name => !prevNames.includes(name));

      if (removed.length > 0) {
        // Csak akkor töröljük chosenTemplates-ből, ha sikeres a scan
        removed.forEach(name => state.chosenTemplates.delete(name));
        saveSettings();
        BevLogger.warn('TEMPLATE_RECONCILE',
          `${removed.length} kiválasztott sablon eltűnt vagy átnevezésre került`,
          `removed=${removed.join('|')}\nremaining_chosen=${[...state.chosenTemplates].join('|')}\ntotal_templates=${state.allTemplates.length}`,
          `user=${currentUser}`);
        if (!silent) {
          toast(`${removed.length} sablon eltűnt vagy átnevezésre került — kiválasztás frissítve`, 'warn');
        }
      }

      // Z3: csak akkor jelezzünk vizuálisan, ha tényleges változás történt
      if ((removed.length > 0 || added.length > 0) && !silent) {
        BevLogger.info('TEMPLATE_RESCAN_CHANGE',
          `Sablon-változás észlelve`,
          `removed=${removed.length} (${removed.slice(0,5).join('|')})\nadded=${added.length} (${added.slice(0,5).join('|')})`,
          `user=${currentUser}`);
      } else if (silent) {
        BevLogger.debug('TEMPLATE_RESCAN', 'Silent re-scan: nincs változás',
          `templates=${state.allTemplates.length}`, `user=${currentUser}`);
      }
    } else {
      // Scan hibára futott vagy nem olvasható a mappa → MEGŐRIZZÜK a chosenTemplates-et!
      BevLogger.warn('TEMPLATE_SCAN_FAIL',
        'Sablonmappa olvasási hiba — kiválasztás megőrizve',
        `scanError=${scanResult.error || 'ismeretlen'}`,
        `user=${currentUser}, templatesDir=${state.templatesDir?.name || 'null'}`);
      if (!silent) toast('A sablonok mappája nem olvasható — a kijelölés megmaradt', 'warn');
      // Az allTemplates-et újratöltjük a régiből, hogy a UI ne ürítse ki
      state.allTemplates = prevNames.map(name => ({ name, subdir: '' }));
    }

    refreshTemplateList();
    rebuildGroupFilterBtns();
  }

  // scanDir most struktúrált eredményt ad: { ok, error } — M1 mitigációhoz
  async function scanDir(dirHandle) {
    if (!dirHandle) return { ok: false, error: 'no dirHandle' };
    try {
      const accountDir = await FsService.getSubDir(dirHandle, currentUser);
      const baseDir    = accountDir || dirHandle;
      const files = await FsService.listDocxFilesDeep(baseDir, ['.docx', '.pdf']);
      files.forEach(({ name, subdir }) => addTemplate(name, subdir));
      return { ok: true, count: files.length };
    } catch (e) {
      return { ok: false, error: e.message || String(e) };
    }
  }

  function addTemplate(filename, subdir) {
    const tplName = filename.replace(/\.(docx|pdf)$/i, '');
    if (!state.allTemplates.find(t => t.name === tplName))
      state.allTemplates.push({ name: tplName, subdir, pdf: /\.pdf$/i.test(filename) });
  }

  // Almappa-útvonalakból csoportot hoz létre minden szinthez
  // pl. "Telephely/Alcsoport/nyomtatványok" → 3 csoport: minden közbülső szintnek
  function autoEnsureSubdirGroups() {
    // P6: subdir normalizálás — leading/trailing slash + dupla slash kiszedése
    function normalizeSubdir(s) {
      if (!s) return '';
      return String(s).replace(/^\/+|\/+$/g, '').replace(/\/+/g, '/');
    }

    // Minden létező teljes útvonal
    const allLeafPaths = [...new Set(
      state.allTemplates
        .filter(t => t.subdir)
        .map(t => normalizeSubdir(t.subdir))
        .filter(Boolean)
    )];

    // Minden szinthez útvonalat gyűjtünk (pl. "A/B/C" → "A", "A/B", "A/B/C")
    const allGroupPaths = new Set();
    allLeafPaths.forEach(p => {
      const parts = p.split('/').filter(Boolean); // üres szegmensek kihagyása
      for (let i = 1; i <= parts.length; i++) {
        allGroupPaths.add(parts.slice(0, i).join('/'));
      }
    });

    let changed = false;
    const created = [], updated = [];
    allGroupPaths.forEach(groupPath => {
      // Egy csoport azokat a sablonokat tartalmazza, amelyek ebben a mappában vagy almappájában vannak
      const matching = state.allTemplates
        .filter(t => {
          const sub = normalizeSubdir(t.subdir);
          return sub && (sub === groupPath || sub.startsWith(groupPath + '/'));
        })
        .map(t => t.name);

      const existing = state.templateGroups.find(g => g.name === groupPath);
      if (!existing) {
        state.templateGroups.push({ name: groupPath, templates: matching });
        created.push(groupPath);
        changed = true;
      } else {
        matching.forEach(tName => {
          if (!existing.templates.includes(tName)) {
            existing.templates.push(tName);
            if (!updated.includes(groupPath)) updated.push(groupPath);
            changed = true;
          }
        });
      }
    });

    // P6 diagnosztikai log
    if (created.length || updated.length) {
      BevLogger.debug('GROUP_AUTOSYNC',
        `Csoportok szinkronizálva (${created.length} új, ${updated.length} frissített)`,
        `created=${created.join('|')}\nupdated=${updated.join('|')}\nleafPaths=${allLeafPaths.join('|')}`,
        `user=${currentUser}, totalGroups=${state.templateGroups.length}`);
    }

    if (changed) saveSettings();
  }

  function filteredTemplates() {
    if (!state.activeGroups.size) return state.allTemplates;
    const allowed = new Set();
    state.activeGroups.forEach(name => {
      const group = state.templateGroups.find(g => g.name === name);
      if (group) group.templates.forEach(t => allowed.add(t));
    });
    return state.allTemplates.filter(t => allowed.has(t.name));
  }

  function refreshTemplateList() {
    const el = q('#dg-template-list');
    if (!el) return;
    const filtered = filteredTemplates();
    if (!filtered.length) {
      el.innerHTML = bevEmptyState('Nincs sablon. Állítsd be a sablonmappát.', 'shield-mark');
      return;
    }
    el.innerHTML = filtered.map(t => `
        <label class="template-radio-item" data-tpl-name="${escHtml(t.name)}" data-tpl-subdir="${escHtml(t.subdir || '')}">
          <input type="checkbox" name="dg-template" value="${escHtml(t.name)}"
            ${state.chosenTemplates.has(t.name) ? 'checked' : ''}>
          <span>${escHtml(t.name)}</span>
          ${t.pdf ? `<span class="dg-tpl-pdf"
              title="Kitölthető PDF-sablon${pdfKesz(t.name) ? ' — aláírás nélkül kész, a 02_Feltoltheto-ba kerül' : ''}">PDF${pdfKesz(t.name) ? ' → 02' : ''}</span>` : ''}
          ${t.subdir ? `<span class="dg-tpl-csop" title="${escHtml(t.subdir)}">${escHtml(t.subdir.split('/').pop())}</span>` : ''}
          ${rajzoltMod === 'szakerto' ? `<button type="button" class="dg-tpl-more" data-tpl-more="${escHtml(t.name)}"
              aria-label="További beállítások: ${escHtml(t.name)}" title="Elnevezés, PDF-beállítás">…</button>` : ''}
        </label>
      `).join('');

    // A lista eleme megmarad, csak a tartalma cserélődik: a figyelő egyszer kerül rá
    if (el.dataset.menuKotve) return;
    el.dataset.menuKotve = '1';
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-tpl-more]');
      if (!b) return;
      e.preventDefault();
      const r = b.getBoundingClientRect();
      sablonMenu(b.closest('[data-tpl-name]'), r.left, r.bottom);
    });
    el.addEventListener('contextmenu', e => {
      const lbl = e.target.closest('[data-tpl-name]');
      if (!lbl || rajzoltMod !== 'szakerto') return;
      e.preventDefault();
      sablonMenu(lbl, e.clientX, e.clientY);
    }, { passive: false });
  }

  function sablonMenu(lbl, x, y) {
      const nev = lbl.dataset.tplName;
      const pdfSablon = state.allTemplates.find(t => t.name === nev)?.pdf;
      _showCtxMenu(x, y, [
        {
          icon: '🏷️',
          label: 'Generált dokumentum elnevezése',
          action: () => DocgenNaming.openDialog(nev),
        },
        ...(pdfSablon ? [{
          icon: pdfKesz(nev) ? '☑' : '☐',
          label: 'Aláírás nélkül kész (→ 02_Feltoltheto)',
          action: () => { setPdfKesz(nev, !pdfKesz(nev)); refreshTemplateList(); },
        }] : []),
      ]);
  }

  // ── Kitölthető PDF-sablon: aláírás nélkül kész-e ───────────────────────────
  // Sablononként állítható (a sablonlista helyi menüje). Bekapcsolva a kimenet a
  // 02_Feltoltheto-ba megy, a PDF Műhely bélyegével; alapból — mint a Word-sablon
  // irata — a 01_Elokeszitett-be, aláírásra várva (TERV-pdf-nyomtatvany.md 11.).
  const PDF_KESZ_KEY = 'pdfSablonKesz';
  function pdfKesz(nev) { return !!(Settings.get(PDF_KESZ_KEY, {}) || {})[nev]; }
  function setPdfKesz(nev, be) {
    const m = Settings.get(PDF_KESZ_KEY, {}) || {};
    if (be) m[nev] = true; else delete m[nev];
    Settings.set(PDF_KESZ_KEY, m);
    BevLogger.info('PDF_TPL_KESZ', `PDF-sablon: ${be ? 'aláírás nélkül kész' : 'aláírásra vár'}`,
      nev, `user=${currentUser}`);
  }

  function updateTemplateState() {
    const cnt = state.chosenTemplates.size;
    const st = q('#dg-template-state');
    const dp = q('#dg-template-display');
    if (st) st.textContent = cnt ? cnt + ' kiválasztva' : '— nincs —';
    if (dp) dp.textContent = cnt ? cnt + ' db' : '—';
    updateGenSummary();
  }

  function updateGroupFilterBtns() {
    q('#dg-group-filters').querySelectorAll('.group-filter-btn').forEach(b => {
      const g = b.dataset.group;
      const isActive = g === '' ? state.activeGroups.size === 0 : state.activeGroups.has(g);
      b.classList.toggle('active', isActive);
    });
    refreshTemplateList();
  }

  function rebuildGroupFilterBtns() {
    const el = q('#dg-group-filters');
    if (!el) return;
    el.innerHTML = buildGroupFilterHTML(
      ['', ...state.templateGroups.map(g => g.name)],
      state.activeGroups
    );
  }

  // ── Az irat helye a kimeneti mappában (09_OIF_kerelmek) ────────────────────
  // A szabály és a dolgozói mappa keresése a DocgenCelmappa-ban; itt csak az
  // kerül össze, amit az a dolgozóról tudni akar, és a kérdés párbeszéde.
  // (plans/TERV-kimenet-es-ugyek.md 3.)

  /** A generált irat célmappája → { dir, ut } vagy null (a kérdésre: kihagyás). */
  function celFor(root, g) {
    const emp = state.clientRows.find(r => r.id === g.employeeId) || { fields: {} };
    const t = nameTokens(emp);
    // A fileSafe az ékezetet is leveszi (R13), így az ÚJ dolgozói mappa neve ékezet nélküli
    // (a felhasználó döntése, 2026-12-09). A meglévő ékezetes mappát az egyeztetés (fold) megtalálja.
    const nev = DocxService.fileSafe(`${t['Vezetéknév']} ${t['Keresztnév']}`.replace(/\s+/g, ' '));
    // A nyitott kérelem dönti el, hol jön létre az új dolgozói mappa.
    let ugyTipus = null;
    try {
      const nyitott = CaseRepo.forEmployee(g.employeeId, { includeClosed: false });
      ugyTipus = (nyitott.find(c => c.type === 'rp_hosszabbitas' || c.type === 'rp_elso') || {}).type || null;
    } catch { /* ügyek nélkül is generálható: akkor kérdez */ }
    const tipusSablonok = {};
    for (const k of ['munkaviszony_kijelentes', 'munkaviszony_meg_nem_kezdes', 'szallashely_valtozas']) {
      tipusSablonok[k] = (CaseTypes.byKey(k) || {}).templates || [];
    }
    return DocgenCelmappa.cel(root, {
      empId: g.employeeId, nev, sablon: g.templateName, kesz: g.cel === 'up',
      tipusSablonok, ugyTipus, lejarat: (emp.fields || {}).expiration_of_rp || null,
      ma: CaseTypes.isoDate(new Date()), kerdez: kerdezDolgozoMappa,
    });
  }

  /** Nem egyértelmű a dolgozó mappája: melyik meglévő, vagy hol legyen új?
   *  → út (szegmensek), vagy null = kihagyás (az irat nem készül el). */
  function kerdezDolgozoMappa({ nev, hasonlo, javaslatok, nincsLejarat = false }) {
    return new Promise(resolve => {
      const opciok = hasonlo.map(h => ({ ut: h.ut, felirat: '📁 ' + h.ut.join('\\'), meglevo: true }))
        .concat(javaslatok.map(u => ({ ut: u, felirat: 'Új mappa: ' + u.join('\\') })));
      showDialog({
        title: 'Melyik dolgozói mappába?',
        body: `<p>Hova kerüljön <b>${escHtml(nev)}</b> irata?</p>
               ${hasonlo.length
                 ? `<p class="muted">Hasonló nevű meglévő mappák — ha valamelyik ő, azt válaszd:</p>`
                 : nincsLejarat
                 ? `<p class="muted">Meghosszabbítási ügye van, de a nyilvántartásban nincs kitöltve
                      az engedély lejárata — ebből derülne ki a hónapmappa
                      (01_Hosszabbitasok\\ÉÉÉÉ.HH). ${javaslatok.length
                        ? 'Válassz egy meglévő hónapot, vagy hagyd ki,'
                        : 'Nincs választható hónapmappa: hagyd ki,'} töltsd ki a lejáratot, és generáld újra.</p>`
                 : `<p class="muted">Nincs mappája, és nincs nyitott kiadási vagy meghosszabbítási
                      ügye, amiből a helye kiderülne.</p>`}
               ${opciok.map((o, i) => `
                 <button type="button" class="btn ${o.meglevo ? '' : 'btn-ghost'} dg-wd-opt" data-i="${i}"
                         style="display:block;width:100%;text-align:left;margin:2px 0">${escHtml(o.felirat)}</button>`).join('')}`,
        footer: `<button type="button" class="btn" id="dg-wd-skip">Kihagyás — ez az irat ne készüljön el</button>`,
      });
      let kesz = false;
      const done = val => { if (kesz) return; kesz = true; closeDialog(); resolve(val); };
      // A párbeszéd a #dialog-overlay-ben él, nem a fül containerében.
      document.querySelectorAll('.dg-wd-opt').forEach(b =>
        b.addEventListener('click', () => done(opciok[Number(b.dataset.i)].ut)));
      document.getElementById('dg-wd-skip').addEventListener('click', () => done(null));
    });
  }

  // ── Kimenet mappa ─────────────────────────────────────────────────────────
  /** A sidebar gombja: ha még nincs mappa, kér egyet; ha van, váltásra kérdez. */
  async function onSetOutput() {
    if (!state.outputDir) return _pickAndSaveOutputDir();
    const hasPerm = await FsService.queryPermissionOnly(state.outputDir, true);
    if (hasPerm) return onSwitchOutputDir();
    // Van tárolt handle, csak engedély nincs: a KATTINTÁS a user gesture, tehát
    // kérhetjük rá az engedélyt — mappaválasztó nélkül. Eddig a kód eldobta a jó
    // handle-t, és teljes újraválasztást kért helyette.
    try {
      if (await FsService.verifyPermission(state.outputDir, true)) {
        state.outputWritable = true;
        q('#dg-output-restore-banner')?.remove();
        rerenderSidebarSettings();
        toast('✓ Kimeneti mappa: ' + state.outputDir.name, 'success');
        BevLogger.info('OUTPUT_DIR_RESTORE', 'Output mappa-engedély visszaállítva',
                       state.outputDir.name, currentUser);
        return;
      }
    } catch (e) {
      BevLogger.warn('OUTPUT_DIR_RESTORE', 'Engedély visszakérés sikertelen',
                     e.message, currentUser);
    }
    // Megtagadta (vagy a handle már érvénytelen) — ekkor kell új mappa.
    return _pickAndSaveOutputDir();
  }

  // Közvetlen mappa-picker: nem használja az IndexedDB-ben tárolt handle-t,
  // ezért mindig megjelenik a rendszer mappakiválasztó párbeszéd.
  async function _pickAndSaveOutputDir() {
    if (!FsService.hasFsApi) return;
    try {
      const h = await window.showDirectoryPicker({ id: 'output_dir', mode: 'readwrite', startIn: 'documents' });
      await FsService.saveHandle('output_dir', h);
      state.outputDir = h;
      state.outputWritable = true;
      toast('✓ Kimeneti mappa: ' + h.name, 'success');
      // Jelzés, ha nem a 09_OIF_kerelmek: a generálás úgyis megállna, de jobb
      // most szólni, mint az első iratnál.
      try { await DocgenCelmappa.ellenoriz(h); }
      catch (e) {
        BevLogger.warn('OUTPUT_DIR_SET', 'A kimeneti mappa nem a 09_OIF_kerelmek', e.message, currentUser);
        showDialog({
          title: '⚠ Ez nem a 09_OIF_kerelmek mappának tűnik',
          body: `<p>${escHtml(e.message)}</p>
                 <p class="muted">A generált iratok a 09_OIF_kerelmek szerkezetébe kerülnek
                   (01_Hosszabbitasok, 02_Kiadasok, 03_Bejelentesek). Ezeket a program nem
                   hozza létre — amíg hiányoznak, a generálás megáll.</p>`,
          footer: `<button type="button" class="btn btn-primary" data-zar>Értem</button>`,
        });
      }
      BevLogger.info('OUTPUT_DIR_SET', 'Kimenet mappa beállítva', h.name, currentUser);
      // Sidebar teljes újrarajzolás (váltó gomb megjelenítéséhez)
      const sidebar = q('#dg-sidebar');
      if (sidebar) { sidebar.innerHTML = renderSidebar(); bindSidebar(); }
    } catch (e) {
      if (e.name !== 'AbortError') {
        BevLogger.error('OUTPUT_DIR_SET', 'Kimenet mappa beállítás sikertelen', e.message, currentUser);
        toast('Hiba a mappa kiválasztásakor: ' + e.message, 'error');
      }
    }
  }

  // Másik kimenet mappa választása (megerősítéssel, közvetlen picker)
  async function onSwitchOutputDir() {
    const oldName = state.outputDir?.name || '?';
    showDialog({
      title: 'A mentés helyének cseréje',
      body: `
        <p style="margin:0 0 12px;font-size:13px">
          A mentés helye most: <strong>${escHtml(oldName)}</strong>
        </p>
        <p style="margin:0;font-size:12px;color:var(--c-muted)">
          Új mappát választva a generált dokumentumok a továbbiakban oda kerülnek. Folytatod?
        </p>`,
      footer: `
        <button class="btn btn-primary btn-sm" id="dg-output-switch-confirm">Igen, váltok</button>
        <button class="btn btn-ghost btn-sm" data-zar>Mégse</button>`,
    });
    document.getElementById('dg-output-switch-confirm').addEventListener('click', async () => {
      closeDialog();
      state.outputDir = null;
      BevLogger.info('OUTPUT_DIR_SWITCH', `Kimenet mappa-váltás indítva: ${oldName}`, '', currentUser);
      await _pickAndSaveOutputDir();
    });
  }

  // ── Sablonmappa sidebar UI szinkronizálása ────────────────────────────────
  // Hívd meg minden alkalommal, amikor state.templatesDir változik.
  // Kezeli: info-sor, gomb-felirat, step-badge, 🔄 váltó-gomb megjelenése/eltűnése.
  function _rerenderTemplatesDirUI() {
    const dirInfo = q('#dg-dir-info');
    const setBtn  = q('#dg-set-dir');
    const badge   = q('#dg-step-2');

    if (state.templatesDir) {
      if (dirInfo) { dirInfo.title = state.templatesDir.name; dirInfo.innerHTML = _folderSVG + escHtml(state.templatesDir.name); }
      if (setBtn)  setBtn.textContent = 'A sablonok mappájának cseréje…';
      if (badge)   badge.classList.add('done');
    } else {
      if (dirInfo) { dirInfo.title = ''; dirInfo.innerHTML = _folderSVG + 'Nincs beállítva'; }
      if (setBtn)  setBtn.textContent = 'A sablonok mappájának megnyitása…';
      if (badge)   badge.classList.remove('done');
    }
  }

  // A harmadik állapot a lényeg: van tárolt handle, de NINCS írási engedély. Eddig
  // ez „kész”-nek látszott (a badge done-t kapott, a gomb „Másik mappa”-t írt),
  // pedig írni nem tudott — a sablonmappa ugyanekkor 🔒-t mutat. Ez az aszimmetria
  // volt a napi súrlódás. (TERV-mappaszerkezet.md 1.)
  function rerenderSidebarSettings() {
    const el = q('#dg-output-info');
    if (el) el.innerHTML = _folderSVG + escHtml(state.outputDir ? state.outputDir.name : 'Nincs beállítva');

    const setBtn = q('#dg-set-output');
    const badge  = q('#dg-step-3');
    if (state.outputDir && state.outputWritable) {
      if (badge)  badge.classList.add('done');
      if (setBtn) setBtn.textContent = 'A mentés helyének cseréje…';
    } else if (state.outputDir) {
      if (badge)  badge.classList.remove('done');
      if (setBtn) setBtn.textContent = '🔒 Kimeneti mappa (hozzáférés szükséges)';
    } else {
      if (badge)  badge.classList.remove('done');
      if (setBtn) setBtn.textContent = 'A mentés helyének megnyitása…';
    }
  }

  // ── Személy-választó ───────────────────────────────────────────────────────
  async function openClientDialog() {
    loadFromRegistry({ silent: true });
    if (!state.clientRows.length) {
      toast('A nyilvántartás üres — vidd fel a személyeket a Nyilvántartás fülön.', 'warn');
      return;
    }

    // A választóban a séma szerinti, magyarra fordított értékek jelennek meg,
    // de a kiválasztás kulcsa az állandó belső azonosító marad.
    // Az EH szám és az iktatószám azért van itt, mert a választó oszlopra tud
    // szűrni: egy ügyszámra rákeresve kijelölhető mindenki, aki abban érintett.
    // (Alapból nem látszik – a választó az első hat oszlopot mutatja –, de az
    // oszlopválasztóból bekapcsolható.)
    const mezok = SchemaStore.fields();
    const megjelenites = state.clientRows.map(emp => {
      const ugy = ugyAzonositok(emp.id);
      return DocgenEgyszeru.valasztoSor({
        id: emp.id, nev: employeeName(emp), torzsszam: torzsszam(emp),
        nyitottUgy: nyitottUgyek(emp.id).length ? nyitottUgySzoveg(emp.id) : '',
        lejarat: (emp.fields || {}).expiration_of_rp || '',
        ertekek: SchemaStore.resolveValues(emp.fields, 'hu'), mezok,
        extra: { 'EH szám': ugy ? ugy.ehNumber : '', 'Iktatószám': ugy ? ugy.fileNumber : '' },
      });
    });

    ClientPicker.open({
      title:      'Dolgozók kiválasztása',
      rows:       megjelenites,
      visibleColumns: DocgenEgyszeru.VALASZTO_ELSO,
      storageKey: 'docgen-dolgozok',   // új kulcs: a régi mentett oszlopok nyers kulcsok voltak
      selected:   state.selectedClients,
      rowKey:     r => r.__id,
      onSave: (rows, keys) => {
        state.selectedClients = keys;
        // A lap (Ctrl+I) is egyszerű nézet: ott is újra kell rajzolni (átnézés 4.)
        if (rajzoltMod !== 'szakerto') { elojelol(); saveSettings(); render(); return; }
        updateClientCount();
        saveSettings();
        updateGenButtons();
      },
    });
  }

  // ── Generálás ─────────────────────────────────────────────────────────────

  // Összesítő kártya — statikus nézet (ügyfél × sablon, ügyfelenként csoportosítva)
  function _updateSummaryCard() {
    const body  = q('#dg-sum-body');
    const count = q('#dg-sum-count');
    if (!body) return;

    // Az EH szám azért látszik itt, mert a sablon `{{EH szám}}` jelölőjébe EZ az
    // érték megy: a listán még a generálás előtt kiderül, ha valakinél üres,
    // vagy ha nem az az ügy adja, amelyikre az ügyintéző gondolt.
    const clients = state.selectedClients.map(id => {
      const ugy = ugyAzonositok(id);
      return { name: clientLabel(id), eh: ugy ? ugy.ehNumber : '',
               tobbEh: !!(ugy && ugy.ambiguous) };
    });
    const tpls = [...state.chosenTemplates];

    if (!clients.length || !tpls.length) {
      body.innerHTML = `<div style="color:var(--c-muted);font-size:12px;font-style:italic;padding:4px 0">
        Válassz dolgozókat és sablonokat a generáláshoz.</div>`;
      if (count) count.textContent = '';
      return;
    }

    const total = clients.length * tpls.length;
    if (count) count.textContent = `${clients.length} × ${tpls.length} = ${total} dokumentum`;

    body.innerHTML = clients.map(({ name, eh, tobbEh }) => `
      <div class="dg-sum-sor">
        <span class="dg-sum-nev" title="${escHtml(name)}">${escHtml(name)}</span>
        <div class="dg-sum-chipek">
          ${eh ? `<span class="dg-chip dg-chip--eh"
                title="A nyitott ügy EH száma – ez megy a {{EH szám}} jelölőbe${
                  tobbEh ? '. Több nyitott ügynek is van száma, a legutóbb megnyitotté került ide.' : ''}"
                >${escHtml(eh)}${tobbEh ? ' ⚠' : ''}</span>` : ''}
          ${tpls.map(t =>
            `<span class="dg-chip" title="${escHtml(t)}">${escHtml(t)}</span>`
          ).join('')}
        </div>
      </div>`).join('');
  }

  function updateGenSummary() {
    // Kompakt chip-sor a Generálás kártyában
    const el = q('#dg-gen-summary');
    if (el) {
      const clients = state.selectedClients.map(clientLabel);
      const tpls    = [...state.chosenTemplates];
      if (!clients.length && !tpls.length) {
        el.innerHTML = '<span class="dg-summary-empty">Nincs kijelölve dolgozó vagy sablon</span>';
      } else {
        const MAX_C = 3, MAX_T = 2;
        const cChips = clients.slice(0, MAX_C).map(n =>
          `<span class="dg-summary-chip" title="${escHtml(n)}">${escHtml(n)}</span>`).join('');
        const cMore  = clients.length > MAX_C
          ? `<span class="dg-summary-chip dg-summary-chip--more">+${clients.length - MAX_C}</span>` : '';
        const sep = clients.length && tpls.length
          ? '<span style="color:var(--c-muted);font-size:13px;padding:0 2px">×</span>' : '';
        const tChips = tpls.slice(0, MAX_T).map(t =>
          `<span class="dg-summary-chip dg-summary-chip--tpl" title="${escHtml(t)}">${escHtml(t)}</span>`).join('');
        const tMore  = tpls.length > MAX_T
          ? `<span class="dg-summary-chip dg-summary-chip--more">+${tpls.length - MAX_T}</span>` : '';
        el.innerHTML = cChips + cMore + sep + tChips + tMore;
      }
    }
    // Teljes összesítő kártya
    _updateSummaryCard();
    // Merge kártya előnézet szinkronizálása
    DocgenMerge.updateCard();
  }

  function updateGenButtons() {
    // A gomb nem letiltott: kattintásra a hiányzó lépésre ugrik (3.3)
    const hiany = DocgenEgyszeru.hianyzik(state);
    const gen = q('#dg-gen-both');
    if (gen) { gen.disabled = false; gen.classList.toggle('is-hianyos', hiany.length > 0); }
    const hs = q('#dg-gen-hiany'); if (hs) hs.textContent = DocgenEgyszeru.hianySzoveg(hiany);
    const osz = q('#dg-e-osszeg');
    if (osz) osz.textContent = DocgenEgyszeru.osszegzes(state.selectedClients.length, state.chosenTemplates.size);
    // Primer gomb visszaállítása alapállapotra
    const fill  = q('#dg-btn-fill');
    const label = q('#dg-btn-label');
    if (fill)  fill.style.width = '0%';
    if (label && label.textContent !== 'Iratok elkészítése') label.textContent = 'Iratok elkészítése';
    const tplWarn = q('#dg-tpl-warn');
    if (tplWarn) tplWarn.classList.toggle('visible', state.chosenTemplates.size === 0);
    const clientWarn = q('#dg-client-warn');
    if (clientWarn) clientWarn.classList.toggle('visible', state.selectedClients.length === 0);
  }

  // Visszaadja a vezérlést a böngészőnek (event loop), hogy a setStatus()
  // által végrehajtott DOM-frissítések ténylegesen megjelenhessenek a képernyőn,
  // mielőtt a következő (szinkron) generálási iteráció elkezdődik.
  // Nélkülözhetetlen, mert a DocxService.generateDocx() bár async-nak van deklarálva,
  // belül teljesen szinkron fut (PizZip + Docxtemplater + zip.generate) → a fő JS
  // szál le van blokkolva, a böngésző nem tud repaintolni await nélkül.
  function _yieldFrame() {
    return new Promise(r => setTimeout(r, 0));
  }

  function setStatus(msg, pct) {
    const st = q('#dg-status'), pr = q('#dg-progress'), pc = q('#dg-pct');
    if (st) st.textContent = msg;
    if (pr) pr.style.width = (pct ?? 0) + '%';
    if (pc) pc.textContent = pct != null ? pct + '%' : '';
    // Primer gomb progress fill + felirat frissítése
    const fill  = q('#dg-btn-fill');
    const label = q('#dg-btn-label');
    if (fill) fill.style.width = (pct ?? 0) + '%';
    if (label) {
      if (pct != null && pct >= 0 && pct < 100) {
        label.textContent = pct > 0 ? 'Készül… ' + pct + '%' : 'Készül…';
      } else if (pct === 100) {
        label.textContent = '✓ Kész';
      }
    }
  }

  /** Ha hiányzik valami, a fókusz a hiányzó lépésre kerül; igazzal tér vissza. */
  function ugrasHianyzora() {
    const h = DocgenEgyszeru.hianyzik(state);
    if (!h.length) return false;
    const cel = q(h[0].hova);
    if (cel) {
      cel.scrollIntoView({ block: 'center' });
      cel.focus();
      cel.classList.add('ef-focus');
      setTimeout(() => cel.classList.remove('ef-focus'), 1600);
    }
    const hs = q('#dg-gen-hiany'); if (hs) hs.textContent = DocgenEgyszeru.hianySzoveg(h);
    return true;
  }

  function setGenButtons(enabled) {
    const gen = q('#dg-gen-both'); if (gen) gen.disabled = !enabled;
    if (!enabled) q('#dg-sum-wrap')?.setAttribute('open', '');
  }

  // ── Generálás előnézet dialog ─────────────────────────────────────────────
  // Megmutatja, ki kap milyen sablont, majd resolve(true/false)-val tér vissza.
  // A dialog NEM záródik be "Generálás indítása"-ra — in-place átváltódik
  // a progress-nézetre (_openProgressDialog hívja).
  function showGenConfirmDialog(clients, templates, docx, pdf) {
    return new Promise(resolve => {
      const typeLabel = docx && pdf ? 'Word + PDF' : docx ? 'Word-irat' : 'PDF';
      const typeBg    = docx && pdf ? 'var(--c-green)' : docx ? 'var(--c-slate)' : 'var(--c-purple)';
      const total     = clients.length * templates.length;
      const outLabel  = state.outputDir
        ? `📁 ${escHtml(state.outputDir.name)}`
        : '⬇ Letöltés (böngésző)';

      const rows = clients.map(client => {
        const name = employeeName(client);
        return `
          <div style="display:flex;align-items:flex-start;gap:8px;padding:5px 8px;
              border-radius:6px;background:var(--c-bg);margin-bottom:3px">
            <span style="font-size:12px;font-weight:500;min-width:130px;flex-shrink:0;
                overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-top:2px"
                title="${escHtml(name)}">${escHtml(name)}</span>
            <div style="display:flex;flex-wrap:wrap;gap:3px">
              ${templates.map(t =>
                `<span style="font-size:10px;padding:2px 7px;border-radius:4px;
                    background:var(--c-card);border:1px solid var(--c-border);white-space:nowrap"
                    title="${escHtml(t)}">${escHtml(t)}</span>`
              ).join('')}
            </div>
          </div>`;
      }).join('');

      showDialog({
        title: 'Generálás előnézete',
        body: `
          <div>
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;
                padding:9px 12px;background:var(--c-bg);border-radius:8px;margin-bottom:12px">
              <span style="background:${typeBg};color:#fff;font-size:11px;font-weight:600;
                  padding:2px 9px;border-radius:4px;flex-shrink:0">${typeLabel}</span>
              <span style="font-size:13px">
                <strong>${clients.length}</strong> dolgozó
                <span style="color:var(--c-muted);margin:0 4px">×</span>
                <strong>${templates.length}</strong> sablon
                <span style="color:var(--c-muted);margin:0 6px">=</span>
                <strong style="color:var(--c-green)">${total} dokumentum</strong>
              </span>
              <span style="font-size:11px;color:var(--c-muted);margin-left:auto;
                  white-space:nowrap">${outLabel}</span>
            </div>
            <div class="dg-alcim" style="margin-bottom:6px">Dolgozók és sablonok</div>
            <div style="max-height:300px;overflow-y:auto;padding-right:2px">${rows}</div>
          </div>`,
        footer: `
          <button class="btn btn-ghost btn-sm" id="dg-confirm-cancel">Mégse</button>
          <button class="btn btn-primary btn-sm" id="dg-confirm-start">
            Iratok elkészítése (${total} irat)
          </button>`,
      });

      const box = document.querySelector('#dialog-overlay .dialog-box');
      if (box) box.style.maxWidth = '580px';

      document.getElementById('dg-confirm-cancel')?.addEventListener('click', () => {
        closeDialog(); resolve(false);
      });
      document.getElementById('dg-confirm-start')?.addEventListener('click', () => {
        // A dialog NEM záródik be — átváltódik progress-nézetre
        resolve(true);
      });
    });
  }

  // ── Generálás folyamat — összesítő kártyán belüli live tracker ──────────
  // Az összesítő kártya tartalmát cseréli le kétosztatú haladásjelzőre.
  // Visszaad egy vezérlő objektumot (setActive / setDone / setError / …).
  // A "két vízszintes vonal" az aktív elem körüli border-top és border-bottom.
  function _openProgressDialog(clients, templates) {
    const body  = q('#dg-sum-body');
    const count = q('#dg-sum-count');
    if (!body) return _nullProgress();

    // items generálási sorrendben: ti * clients.length + ci
    const items = [];
    for (let ti = 0; ti < templates.length; ti++)
      for (let ci = 0; ci < clients.length; ci++)
        items.push({ clientName: employeeName(clients[ci]), templateName: templates[ti], status: 'waiting' });

    const total = items.length;
    let doneCount = 0;

    if (count) count.textContent = `0 / ${total}`;

    // Flat item lista — minden sor = 1 dokumentum
    body.innerHTML = items.map((it, i) => `
      <div id="dg-pi-${i}"
        style="display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:4px;
               font-size:12px;transition:background .12s,border-top-color .12s,border-bottom-color .12s;
               border-top:2px solid transparent;border-bottom:2px solid transparent">
        <span id="dg-pi-ic-${i}"
          style="width:14px;text-align:center;flex-shrink:0;color:var(--c-border);
                 font-size:11px;line-height:1">○</span>
        <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"
            title="${escHtml(it.clientName)} — ${escHtml(it.templateName)}">
          <span style="font-weight:500">${escHtml(it.clientName)}</span>
          <span style="color:var(--c-border);margin:0 5px">·</span>
          <span style="color:var(--c-muted)">${escHtml(it.templateName)}</span>
        </span>
        <span id="dg-pi-tag-${i}"
          style="font-size:10px;flex-shrink:0;min-width:52px;text-align:right;
                 color:var(--c-muted)"></span>
      </div>`).join('');

    const _ST = {
      waiting: { ic:'○', icC:'var(--c-border)', bg:'transparent',          bdr:'transparent', tag:''          },
      active:  { ic:'▶', icC:'var(--c-blue)',   bg:'rgba(90,111,214,.09)', bdr:'var(--c-border)', tag:'generálás…' },
      done:    { ic:'✓', icC:'var(--c-green)',  bg:'transparent',          bdr:'transparent', tag:'kész'       },
      error:   { ic:'✕', icC:'var(--c-red)',    bg:'rgba(217,85,85,.06)', bdr:'transparent', tag:'hiba'       },
      saving:  { ic:'↑', icC:'var(--c-amber)',  bg:'rgba(194,120,34,.07)',bdr:'var(--c-border)', tag:'mentés…'    },
      pdf:     { ic:'⟳', icC:'var(--c-purple)', bg:'rgba(138,98,204,.07)',bdr:'var(--c-border)', tag:'PDF…'       },
    };

    function _apply(i, key) {
      const s = _ST[key] || _ST.waiting;
      const row = document.getElementById(`dg-pi-${i}`);
      const ic  = document.getElementById(`dg-pi-ic-${i}`);
      const tag = document.getElementById(`dg-pi-tag-${i}`);
      if (row) {
        row.style.background      = s.bg;
        row.style.borderTopColor  = s.bdr;
        row.style.borderBottomColor = s.bdr;
      }
      if (ic)  { ic.textContent = s.ic; ic.style.color = s.icC; }
      if (tag) { tag.textContent = s.tag; tag.style.color = s.icC; }
      items[i].status = key;
    }

    function _tick() {
      if (count) count.textContent = `${doneCount} / ${total}`;
    }

    return {
      setActive(i) {
        _apply(i, 'active');
        document.getElementById(`dg-pi-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      },
      setDone(i)   { _apply(i, 'done');  doneCount++; _tick(); },
      setError(i)  { _apply(i, 'error'); doneCount++; _tick(); },
      setSaving(i) { _apply(i, 'saving'); },
      setPdf(i)    { _apply(i, 'pdf'); },
      setPhase(msg){ /* fázisváltás csak a státuszsávon jelenik meg */ },
      finish(errCount) {
        if (count) count.textContent = errCount
          ? `⚠ ${errCount} hiba · ${doneCount} kész`
          : `✓ ${doneCount} dokumentum kész`;
        // Statikus nézet visszaállítása 5 mp után
        setTimeout(() => _updateSummaryCard(), 5000);
      },
    };
  }

  function _nullProgress() {
    return { setActive(){}, setDone(){}, setError(){},
             setSaving(){}, setPdf(){}, setPhase(){}, finish(){} };
  }

  /**
   * A generálás magja, felület nélkül: dolgozó × sablon → memóriabeli fájlok.
   * A Dokumentumok fül (`runGenerate`) és a tömeges ügy (`generateFor`) is ezt
   * hívja; a `ui` a haladásjelző (`progress`) és az állapotsor (`status`).
   */
  async function renderDocs(clients, templates, ui, csak = null) {
    // `csak`: dolgozónként más sablonlista (Map: employeeId → Set). Nélküle
    // minden dolgozó × minden sablon, mint eddig (TERV-egyedi-iratgeneralas.md).
    const kell = (row, t) => !csak || !!(csak.get(row.id) && csak.get(row.id).has(t));
    const total = csak
      ? clients.reduce((n, r) => n + templates.filter(t => kell(r, t)).length, 0)
      : clients.length * templates.length;
    let done = 0;
    const errors = [], generated = [];
    const allEmptyTags      = new Set();   // összegyűjtött hiányzó mezők az összes dokumentumból
    const missingLogEntries = [];          // naplóba kerülő bejegyzések

    // Ha egy dolgozónak több nyitott ügye is hordoz EH számot, a dokumentumra a
    // legutóbb megnyitotté kerül. Ez választás, nem tény – ezért naplózzuk, hogy
    // utólag meg lehessen mondani, melyik ügy száma ment ki az iratra.
    for (const emp of clients) {
      const azon = ugyAzonositok(emp.id);
      if (azon && azon.ambiguous) {
        BevLogger.warn('CASE_EH_AMBIGUOUS',
          `Több nyitott ügynek is van EH száma: ${employeeName(emp)}`,
          `valasztott=${azon.ehNumber} (ugy=${azon.caseType}), mind=[${azon.ehNumbers.join('|')}]`,
          `user=${currentUser}`);
      }
    }

    // P5: filename uniqueness tracker az egész batch-re
    const generatedNames = new Set();
    let suffixed = 0;

    for (let ti = 0; ti < templates.length; ti++) {
      const templateName = templates[ti];
      // P5: per-sablon név-minta lookup
      const np = DocgenNaming.getNamePattern(templateName);
      const pattern = np.pattern;
      // Word-sablon, vagy kitölthető PDF-sablon (FormPdf) — a fájl dönti el.
      let tmplBuf = await findTemplate(state.templatesDir, templateName + '.docx');
      let pdfSablon = false;
      if (!tmplBuf) {
        tmplBuf = await findTemplate(state.templatesDir, templateName + '.pdf');
        pdfSablon = !!tmplBuf;
      }
      const pdfCel = pdfSablon && pdfKesz(templateName) ? 'up' : 'prep';
      // A PDF-sablont egyszer nézzük meg, nem dolgozónként: mező nélküli PDF-nél
      // egy hiba legyen, ne annyi, ahány dolgozó.
      let formHiba = null;
      if (pdfSablon) {
        try { await FormPdf.check(tmplBuf); } catch (e) { formHiba = e.message; }
      }
      if (formHiba) {
        BevLogger.error('PDF_TPL_NOFIELDS', `A PDF-sablon nem használható: ${templateName}`,
          formHiba, `user=${currentUser}`);
        for (let ci = 0; ci < clients.length; ci++) {
          if (!kell(clients[ci], templateName)) continue;
          ui.progress.setError(ti * clients.length + ci);
          done++;
        }
        errors.push(`${templateName}: ${formHiba}`);
        ui.status(`Hibás PDF-sablon: ${templateName}`, Math.round(done / total * 100));
        await _yieldFrame();
        continue;
      }
      if (!tmplBuf) {
        BevLogger.warn('TEMPLATE_MISSING', `Sablon nem található: ${templateName}`,
          `templateName=${templateName}, templatesDir=${state.templatesDir?.name}, allTemplates(${state.allTemplates.length})=[${state.allTemplates.slice(0,8).map(t=>t.name).join('|')}${state.allTemplates.length>8?'…':''}]`,
          state.templatesDir?.name || '');
        for (let ci = 0; ci < clients.length; ci++) {
          if (!kell(clients[ci], templateName)) continue;
          const itemIdx = ti * clients.length + ci;
          ui.progress.setError(itemIdx);
          errors.push(`${employeeName(clients[ci])} / ${templateName}: sablon nem található`);
          done++;
        }
        ui.status(`Sablon hiányzik: ${templateName}`, Math.round(done / total * 100));
        await _yieldFrame();
        continue;
      }
      for (let ci = 0; ci < clients.length; ci++) {
        const row = clients[ci];
        if (!kell(row, templateName)) continue;
        const itemIdx = ti * clients.length + ci;
        const clientName = employeeName(row);
        const pct = Math.round(done / total * 100);
        ui.progress.setActive(itemIdx);
        ui.status(`${clientName} / ${templateName}  (${done + 1}/${total})`, pct);
        await _yieldFrame();   // ← böngésző repaint engedélyezése ELŐTTE, hogy a státusz látszódjon
        try {
          const enrichedRow = buildRenderRow(row);
          const forditatlan = new Set();
          let outBuf, emptyTags;
          if (pdfSablon) {
            // Ugyanaz a jelölő-feloldó, mint a Word-sablonnál: a mezőnév a jelölő.
            const ures = new Set();
            const parser = DocxService.makeParser(enrichedRow, ures,
              makeSchemaResolver(row, forditatlan), makeSchemaMatcher(row));
            const kesz = await FormPdf.fill(tmplBuf, {
              text:    n => parser(n).get(),
              checked: kif => parser('CHECK:' + kif).get() === DocxService.CHECKED,
              keywords: FormPdf.stampFor(pdfCel,
                { who: clientName, tipus: templateName, docgenMark: DocxService.docgenMark() }),
            });
            outBuf = kesz.bytes;
            // A kilógó (legkisebb betűvel sem férő) érték ki van írva, de jelezzük.
            emptyTags = [...ures].concat(kesz.overflow.map(n => `${n} (nem fér el)`));
          } else {
            ({ buffer: outBuf, emptyTags } = await DocxService.generateDocx(
              tmplBuf, enrichedRow,
              { resolve: makeSchemaResolver(row, forditatlan), equals: makeSchemaMatcher(row) }));
          }
          emptyTags.forEach(t => allEmptyTags.add(t));
          if (emptyTags.length > 0 || forditatlan.size > 0) {
            missingLogEntries.push({
              ts:        new Date().toISOString(),
              user:      currentUser || '',
              // A hiánypótló szerkesztő ebből nyitja a dolgozót (a név nem egyedi)
              employeeId: row.id,
              client:    clientName,
              template:  templateName,
              emptyTags: emptyTags,
              // Van adat, de nincs szótári pár → magyar szöveg az angol rovatban
              untranslatedTags: [...forditatlan],
            });
          }
          let baseName = DocxService.outputFilename(templateName, enrichedRow, pattern);
          if (pdfSablon) baseName = baseName.replace(/\.docx$/i, '.pdf');
          const name = DocxService.uniqueFilename(baseName, generatedNames);
          if (name !== baseName) {
            suffixed++;
            BevLogger.info('FILENAME_SUFFIX',
              `Filename ütközés — suffix hozzáadva: ${baseName} → ${name}`,
              `template=${templateName}, pattern=${pattern || '(default)'}`,
              `client=${clientName}, user=${currentUser}`);
          }
          ui.progress.setDone(itemIdx);
          const tokenek = nameTokens(row);
          generated.push({ buf: outBuf, name, itemIdx, templateName, clientName,
            employeeId: row.id, pdf: pdfSablon, cel: pdfCel,
            vezeteknev: tokenek['Vezetéknév'], keresztnev: tokenek['Keresztnév'] });
          done++;
        } catch (e) {
          BevLogger.error('DOCGEN', `Generálási hiba: ${clientName} / ${templateName}`,
            `error=${e.message}\nstack=${e.stack || '(no stack)'}\nrowKeys=${Object.keys(row).slice(0,10).join(',')}`,
            `client=${clientName}, template=${templateName}, user=${currentUser}`);
          ui.progress.setError(itemIdx);
          errors.push(`${clientName} / ${templateName}: ${e.message}`);
          done++;
        }
      }
    }
    return { generated, errors, missingLogEntries, allEmptyTags, suffixed };
  }

  /**
   * A mentési fázis: a kimeneti mappában a `celFor` szerinti helyre (az irat
   * `ut`-at kap, a PDF-lánc kísérőfájljához). Kimeneti mappa nélkül böngészős
   * letöltés. → hibák
   */
  async function saveDocs(generated, { docx, root, ui }) {
    const errors = [];
    // Felülírás előtt egy kérdés az egész körre (átnézés 31.): a célmappák előre,
    // hogy kiderüljön, melyik irat van már ott — akár kézzel javítva.
    const celok = new Map();
    let mod = 'felulir';
    if (root) {
      const letezo = [];
      for (const g of generated) {
        if (!(docx || g.pdf)) continue;
        try {
          const cel = await celFor(root, g);
          celok.set(g, cel);
          if (cel && await FsService.fileExists(cel.dir, g.name)) letezo.push(g.name);
        } catch { /* a mentési körben hibaként jön elő */ }
      }
      if (letezo.length) mod = await kerdezFelulirast(letezo);
      if (mod === 'megse') {
        generated.length = 0;   // semmi sem mentődött: a PDF-lánc és az összesítő se számoljon velük
        return ['A mentés elmaradt: a meglévő iratokat nem írtam felül, és újat sem mentettem.'];
      }
    }
    let wi = 0;
    for (const g of generated) {
      const { buf, name, itemIdx, pdf: kitoltott } = g;
      if (docx || kitoltott) {
        ui.progress.setSaving(itemIdx);
        if (root) {
          ui.status(`Mentés: ${name}`, Math.round(wi / generated.length * 100));
          try {
            const cel = celok.has(g) ? celok.get(g) : await celFor(root, g);
            if (!cel) {
              errors.push(`${name}: kihagyva — nem lett dolgozói mappa kiválasztva`);
              wi++;
              continue;
            }
            if (mod === 'ujnev' && await FsService.fileExists(cel.dir, name)) g.name = await FsService.szabadNev(cel.dir, name);
            await FsService.writeToDir(cel.dir, g.name, buf);
            g.ut = cel.ut.join('/');
            iratFeljegyez(g);
            wi++;
            continue;
          } catch (e) {
            // Néma letöltésre esés helyett HIBA: a csendben máshova került
            // fájlt a PDF Műhely nem látja (TERV-mappaszerkezet.md 2.g).
            BevLogger.error('DOCX_SAVE', 'Mentés a mappába sikertelen',
                            `${name}: ${e.message}`, currentUser);
            errors.push(`${name}: a mentés nem sikerült — ${e.message}`);
            if (FsService.hasFsApi) { wi++; continue; }
          }
        }
        saveAs(new Blob([buf], {
          type: kitoltott ? 'application/pdf'
                     : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        }), name);
        iratFeljegyez(g);
      }
      wi++;
    }
    return errors;
  }

  /** Már ott lévő iratok (átnézés 31.): egy kérdés a mentési körre. → 'felulir' | 'ujnev' | 'megse' */
  function kerdezFelulirast(nevek) {
    return new Promise(resolve => {
      showDialog({
        title: 'Már létező iratok',
        mentetlen: false,
        body: `<p><b>${nevek.length} irat</b> már ott van a célmappában. Ha kézzel javították, felülírással a javítás elvész.</p>
               <ul class="muted">${nevek.slice(0, 8).map(n => `<li>${escHtml(n)}</li>`).join('')}${
                 nevek.length > 8 ? `<li>… és még ${nevek.length - 8}</li>` : ''}</ul>
               <p class="muted">Új néven: a régi marad, az új „(2)” utótagot kap.</p>`,
        footer: `<button type="button" class="btn btn-danger" id="dg-fi-felulir">Felülírom</button>
                 <button type="button" class="btn btn-primary" id="dg-fi-uj">Új néven</button>
                 <button type="button" class="btn btn-ghost" data-megse>Mégse</button>`,
      });
      let kesz = false;
      const done = val => { if (kesz) return; kesz = true; closeDialog(); resolve(val); };
      document.getElementById('dg-fi-felulir').addEventListener('click', () => done('felulir'));
      document.getElementById('dg-fi-uj').addEventListener('click', () => done('ujnev'));
      // Az Esc is ezt nyomja meg (app.js: dialogMegse)
      document.querySelector('#dialog-overlay [data-megse]').addEventListener('click', () => done('megse'));
    });
  }

  /** A mentett irat az ügy(ek)re: az akta ebből tudja, mi hiányzik még (CaseRepo.iratKesz). */
  function iratFeljegyez(g) {
    try { if (g.employeeId && typeof CaseRepo !== 'undefined') CaseRepo.iratKesz(g.employeeId, g.templateName, relNev(g)); }
    catch { /* ügyek nélkül (próba) nincs mit feljegyezni */ }
  }

  /** A fájl útja a kimeneti mappához képest, perjellel — a PDF-lánc kísérőfájlja
   *  ezzel találja meg az almappába mentett DOCX-et (és a mellé készült PDF-et). */
  function relNev(g) { return g.ut ? `${g.ut}/${g.name}` : g.name; }

  // ── Kívülről hívható generálás (tömeges ügy) ─────────────────────────────

  /** A sablonmappa sablonjai (fiókra szűrve) — ugyanaz, amit a Sablonok kártya lát. */
  function templateNames() { return state.allTemplates.map(t => t.name); }
  function templatesReady() { return !!state.templatesDir; }

  /**
   * Sablonmappa-hozzáférés egy kattintásból: a böngésző csak felhasználói
   * gesztusra ad engedélyt, és indulásonként elveszi. Tárolt mappánál csak
   * engedélyt kér (mint a Dokumentumok fül bannere), különben választót nyit.
   */
  async function requestTemplatesDir() {
    if (state.templatesDir) return true;
    const h = await FsService.loadHandle('templates_dir').catch(() => null);
    if (!h) { await onSetTemplatesDir(); return !!state.templatesDir; }
    if (!await FsService.verifyPermission(h)) return false;
    state.templatesDir = h;
    _rerenderTemplatesDirUI();
    q('#dg-restore-banner')?.remove();
    await refreshTemplates({ silent: true });
    _refreshOnboardSteps();
    return true;
  }

  /**
   * A kimeneti mappa (09_OIF_kerelmek) írási engedéllyel, egy kattintásból — a
   * tömeges ügy is ide generál. Tárolt mappánál csak engedélyt kér; ha nincs
   * beállítva, null (azt a Dokumentumok fülön kell megtenni).
   */
  async function requestOutputDir() {
    if (!state.outputDir) return null;
    if (state.outputWritable) return state.outputDir;
    if (!await FsService.verifyPermission(state.outputDir, true)) return null;
    state.outputWritable = true;
    q('#dg-output-restore-banner')?.remove();
    rerenderSidebarSettings();
    return state.outputDir;
  }
  function outputDirName() { return state.outputDir ? state.outputDir.name : ''; }

  /**
   * Kész fájl (pl. SAP-táblázat) a dolgozó mappájába, ugyanazzal a szabállyal,
   * mint a generált irat (01_Elokeszitett). `root`: a requestOutputDir() eredménye
   * — azt a hívó a kattintásban kéri el, mert az engedély felhasználói gesztushoz
   * kötött. Mappa nélkül letöltés. → a relatív út, vagy '' (letöltve)
   */
  async function mentesDolgozonak({ root, employeeId, name, buf }) {
    if (!root) { saveAs(new Blob([buf]), name); return ''; }
    loadFromRegistry({ silent: true });
    const cel = await celFor(root, { employeeId, templateName: name, cel: 'prep' });
    if (!cel) throw new Error('nem lett dolgozói mappa kiválasztva');
    await FsService.writeToDir(cel.dir, name, buf);
    return cel.ut.join('/');
  }

  /**
   * Generálás a Dokumentumok fül kijelölésétől függetlenül. Ugyanaz a motor
   * (sablonkeresés, jelölők, névminta, hiánynapló, PDF-lánc), csak a dolgozók,
   * a sablonok és a kimeneti mappa paraméter.
   *
   * A fájlok helye ugyanaz a szabály, mint a Dokumentumok fülön (celFor).
   * → { count, docxCount, szkript (a PDF-készítő a mappába került), errors, missing }
   */
  async function generateFor({ employeeIds, templates, outputDir = null,
                               docx = true, pdf = false, ui = {}, sablonokDolgozonkent = null }) {
    if (!state.templatesDir) throw new Error('A sablonok mappája nincs megnyitva — előbb nyisd meg.');
    // Dolgozónként más lista ({ employeeId: [sablon…] }): a dolgozók és a
    // sablonok ebből jönnek, a `renderDocs` csak a párokat készíti el.
    let csak = null;
    if (sablonokDolgozonkent) {
      csak = new Map(Object.entries(sablonokDolgozonkent).map(([id, l]) => [id, new Set(l)]));
      employeeIds = [...csak.keys()];
      templates = [...new Set([].concat(...Object.values(sablonokDolgozonkent)))];
    }
    loadFromRegistry({ silent: true });
    const clients = state.clientRows.filter(r => employeeIds.includes(r.id));
    const u = {
      progress: Object.assign(_nullProgress(), ui.progress || {}),
      status:   ui.status || (() => {}),
    };
    BevLogger.info('DOCGEN_START', `Tömeges generálás (${pdf ? 'DOCX+PDF' : 'DOCX'})`,
      `clients=${clients.length}, templates=${templates.length}`,
      `user=${currentUser}, outputDir=${outputDir ? outputDir.name : '(letöltés)'}`);

    const r = await renderDocs(clients, templates, u, csak);
    DocgenMissingLog.append(r.missingLogEntries);
    r.errors.push(...await saveDocs(r.generated, { docx, root: outputDir, ui: u }));

    // A PDF-lánc ugyanúgy, mint a Dokumentumok fülön: a kísérőfájl a relatív
    // utat tárolja, a konvertáló szkript és az összefűzés onnan találja meg.
    const docxGen = r.generated.filter(g => !g.pdf);
    let szkript = false;
    if (outputDir && docxGen.length) {
      await DocgenPdfChain.writeManifest(outputDir, docxGen.map(g => ({
        name: relNev(g), clientName: g.clientName, templateName: g.templateName,
        vezeteknev: g.vezeteknev, keresztnev: g.keresztnev,
      })));
      if (pdf) szkript = await DocgenPdfChain.copyScript(outputDir);
    }
    BevLogger.info('DOCGEN_END', `Tömeges generálás kész (${r.generated.length} dokumentum)`,
      `errors=${r.errors.length}, missingLogEntries=${r.missingLogEntries.length}`, `user=${currentUser}`);
    return { count: r.generated.length, docxCount: docxGen.length, szkript,
             errors: r.errors, missing: r.missingLogEntries.length };
  }

  async function runGenerate({ docx, pdf }) {
    // Hiányzó feltétel: a hiányzó lépés vezérlőjére ugrunk, nem toastolunk
    if (ugrasHianyzora()) return;

    const clients   = state.clientRows.filter(r => state.selectedClients.includes(r.id));
    const templates = [...state.chosenTemplates];
    const total     = clients.length * templates.length;

    // ── Live progress az összesítő kártyán ───────────────────────────────────
    const progress = _openProgressDialog(clients, templates);

    // P3: részletes start-log
    BevLogger.info('DOCGEN_START', `Generálás indítva (${docx?'DOCX':''}${docx&&pdf?'+':''}${pdf?'PDF':''})`,
      BevLogger.snapshot({ clients: clients.length, templates: templates.length, total,
        outputDir: state.outputDir?.name || null,
        templatesDir: state.templatesDir?.name || null }),
      `user=${currentUser}, clients=[${clients.slice(0,5).map(employeeName).join('|')}${clients.length>5?'…':''}], templates=[${templates.slice(0,5).join('|')}${templates.length>5?'…':''}]`);

    setStatus('Készül…', 0);
    setGenButtons(false);

    try {
      const { generated, errors, missingLogEntries, allEmptyTags, suffixed } =
        await renderDocs(clients, templates, { progress, status: setStatus });
      const suffixedCount = { v: suffixed };

      DocgenMissingLog.append(missingLogEntries);

      // ── DOCX mentési fázis ────────────────────────────────────────────────────
      // A 09_OIF_kerelmek szerkezetébe (celFor): kérelem irata a dolgozó
      // 01_Elokeszitett mappájába, TAJ a 04_TAJ-ba, bejelentés a 03_Bejelentesek
      // alá. Ha a dolgozó mappája nem egyértelmű, kérdez; „kihagyás” → nem készül.
      progress.setPhase('Word-iratok mentése…');
      errors.push(...await saveDocs(generated, {
        docx, root: state.outputDir, ui: { progress, status: setStatus },
      }));

      // A PDF-fé alakítás szándékosan NEM része a generálásnak: böngészőből nem
      // lehet Wordöt vezérelni, szervert pedig nem telepíthetünk. Az app itt
      // befejezi a dolgát – helyes nevű DOCX-ek vannak a kimeneti mappában –,
      // a konverziót a tools/docx-pdf.vbs végzi (Word COM, teljes hűséggel).
      //
      // Ezt jegyezzük meg, hogy az összefűzés utólag megtalálja a PDF-eket:
      // A PDF-sablon irata nem kerül a láncba: nincs mit Wordből konvertálni.
      // ponytail: így az összefűzésből is kimarad; ha csomagba kell, a lánc
      // kísérőfájljába a kész PDF nevét is fel kell venni.
      const docxGenerated = generated.filter(g => !g.pdf);
      state.lastGenerated = docxGenerated.map(g => ({
        name: relNev(g), clientName: g.clientName, templateName: g.templateName,
        vezeteknev: g.vezeteknev, keresztnev: g.keresztnev,
      }));

      // ── A PDF-lánc előkészítése ───────────────────────────────────────────
      // A memóriabeli lista az ablak bezárásáig él; a kísérőfájl viszont a
      // kimeneti mappában marad, így az összefűzés holnap is folytatható.
      // A konvertáló szkript a DOCX-ek MELLÉ kerül: eddig a repó tools/
      // mappájában lapult, és kézzel kellett rátalálni — ez volt a lánc
      // leggyakoribb szakadási pontja.
      if (state.outputDir && docxGenerated.length) {
        await DocgenPdfChain.writeManifest(state.outputDir, state.lastGenerated);
        if (pdf) await DocgenPdfChain.copyScript(state.outputDir);
      }

      progress.finish(errors.length);

      setStatus(errors.length ? `Kész (${errors.length} hiba)` : '✓ Kész', 100);
      const rc = q('#dg-result-card');
      const rt = q('#dg-result-title');
      const ra = q('#dg-result-actions');
      if (rc && rt && ra) {
        rc.className = 'dg-result-card visible ' + (errors.length ? 'error' : 'success');
        rt.textContent = errors.length
          ? `Kész — ${errors.length} hiba, ${generated.length} dokumentum generálva`
          : `✓ ${generated.length} dokumentum sikeresen generálva`;
        // Az eredmény mindig látsszon (a lapon a lista alja alatt lenne)
        rc.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        ra.innerHTML = '';

        // R13: a mappába mentett iratok innen megnyithatók
        const mentett = generated.filter(g => g.ut != null);
        if (state.outputDir && mentett.length) {
          const nyit = document.createElement('div');
          nyit.className = 'dg-nyit';
          nyit.innerHTML = `<span>Megnyitás:</span>${mentett.slice(0, 10).map((g, i) =>
            `<button type="button" class="btn-link" data-nyit="${i}" title="${escHtml(relNev(g))}">${escHtml(g.name)}</button>`).join('')
            }${mentett.length > 10 ? `<span>… és még ${mentett.length - 10} a mappában</span>` : ''}`;
          nyit.addEventListener('click', e => {
            const g = mentett[e.target.closest('[data-nyit]')?.dataset.nyit];
            if (g) fajlMegnyit({ nev: g.name, rel: relNev(g) });
          });
          ra.appendChild(nyit);
        }

        // ── A következő lépés kimondása ───────────────────────────────────
        // Eddig itt a böngészős nyomtatás dialógusa nyílt meg. Az mammothon
        // keresztül HTML-lé alakít, vagyis a fejlécet, láblécet, szakaszokat
        // és a tördelést eldobja – hivatalos nyomtatványnál használhatatlan.
        // A formahű PDF-et a Word adja, ezért itt már csak az van, hogy mi a
        // teendő: egy duplakattintás a kimeneti mappában.
        const pdfLepes = (szkript) => {
          const lepes = document.createElement('div');
          lepes.style.cssText = 'font-size:11.5px;line-height:1.5;margin:6px 0 2px';
          lepes.innerHTML = !state.outputDir
            ? `<span style="color:var(--c-amber)">Nincs kimeneti mappa, ezért a PDF-lánc nem
               készíthető elő — a dokumentumok letöltésként érkeztek.</span>`
            : szkript
            ? `<b>Következő lépés a PDF-hez:</b> nyisd meg a
               <code>${escHtml(state.outputDir.name)}</code> mappát, és kattints duplán a
               <code>${escHtml(DocgenPdfChain.SCRIPT_OUT)}</code> fájlra.
               Utána a PDF összefűzés kártyán az <i>Ellenőrzés</i> mutatja az eredményt.`
            : `<span style="color:var(--c-amber)">A konvertáló szkript nincs beállítva, ezért nem
               került a mappába — a PDF összefűzés kártyán állítható be (egyszer kell).</span>`;
          ra.appendChild(lepes);
          DocgenMerge.refreshChainPanel();
        };
        if (pdf && docxGenerated.length) {
          pdfLepes(true);
        } else if (docxGenerated.length && state.outputDir && Auth.can('ui.expert')) {
          // Szakértő mód: a PDF utólagos, kézi lépés a már kész iratokból.
          const pdfBtn = document.createElement('button');
          pdfBtn.className = 'btn btn-ghost btn-sm';
          pdfBtn.textContent = 'PDF készítése a kész iratokból…';
          pdfBtn.addEventListener('click', async () => {
            pdfBtn.disabled = true;
            const szkript = await DocgenPdfChain.copyScript(state.outputDir);
            pdfBtn.remove();
            pdfLepes(szkript);
          });
          ra.appendChild(pdfBtn);
        }

        if (errors.length) {
          const errBtn = document.createElement('button');
          errBtn.className = 'btn btn-ghost btn-sm';
          errBtn.textContent = 'Hibák megtekintése';
          errBtn.addEventListener('click', () => {
            showDialog({
              title: 'Generálási hibák',
              body: `<ul style="margin:0;padding-left:18px">${errors.map(e => `<li>${escHtml(e)}</li>`).join('')}</ul>`,
              footer: `<button class="btn btn-ghost" data-zar>Bezárás</button>`,
            });
          });
          ra.appendChild(errBtn);
        }

        // ── Hiányzó adatok info panel (minden generálásnál frissül) ──────────
        const missingPanel = q('#dg-missing-panel');
        if (missingPanel) {
          if (allEmptyTags.size === 0) {
            missingPanel.innerHTML = `
              <div style="display:flex;align-items:center;gap:6px;margin-top:10px;
                  border-top:1px solid var(--c-border);padding-top:10px">
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" style="flex-shrink:0;color:var(--c-green)">
                  <circle cx="8" cy="8" r="6.5" stroke="currentColor" stroke-width="1.4"/>
                  <path d="M5 8l2 2 4-4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
                <span style="font-size:11px;color:var(--c-green);font-weight:600">
                  Minden mező átemelésre került
                </span>
              </div>`;
          } else {
            const sorted = [...allEmptyTags].sort();
            missingPanel.innerHTML = `
              <div style="margin-top:10px;border-top:1px solid var(--c-border);padding-top:10px">
                <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;cursor:pointer"
                     id="dg-missing-toggle">
                  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" style="flex-shrink:0;color:var(--c-amber)">
                    <circle cx="8" cy="8" r="6.5" stroke="currentColor" stroke-width="1.4"/>
                    <path d="M8 5v3.5M8 10.5v.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
                  </svg>
                  <span style="font-size:11px;font-weight:600;color:var(--c-amber)">
                    ${sorted.length} mező nem kerültek átemelésre (nem volt adat)
                  </span>
                  <span id="dg-missing-arrow" style="font-size:10px;color:var(--c-muted);margin-left:auto">▼</span>
                </div>
                <div id="dg-missing-list" style="font-size:11px;color:var(--c-muted);
                    display:flex;flex-wrap:wrap;gap:4px;padding-left:2px">
                  ${sorted.map(t =>
                    `<span style="background:var(--c-bg);border:1px solid var(--c-border);
                        border-radius:4px;padding:1px 6px">${escHtml(t)}</span>`
                  ).join('')}
                </div>
              </div>`;
            // Összecsukható panel
            const toggle = missingPanel.querySelector('#dg-missing-toggle');
            if (toggle) toggle.addEventListener('click', () => {
              const list  = missingPanel.querySelector('#dg-missing-list');
              const arrow = missingPanel.querySelector('#dg-missing-arrow');
              const open  = list.style.display !== 'none';
              list.style.display = open ? 'none' : 'flex';
              arrow.textContent  = open ? '▶' : '▼';
            });
          }
        }
      } else if (!errors.length) {
        toast(`✓ ${generated.length} dokumentum generálva`, 'success');
      }

      // P3: részletes end-log
      BevLogger.info('DOCGEN_END',
        errors.length ? `Generálás kész (${errors.length} hiba, ${generated.length} dokumentum)`
                      : `Generálás sikeresen kész (${generated.length} dokumentum)`,
        `errors=${errors.length}, generated=${generated.length}, missingFields=${allEmptyTags.size}, missingLogEntries=${missingLogEntries.length}, suffixedFiles=${suffixedCount.v}`,
        `user=${currentUser}`);
      if (suffixedCount.v > 0) {
        toast(`${suffixedCount.v} fájl kapott (n) suffix-et név-ütközés miatt`, 'warn');
      }
    } finally {
      updateGenButtons();
    }
  }

  // Sablon keresése: fiókalmappa → rekurzív keresés
  async function findTemplate(dirHandle, filename) {
    const accountDir = await FsService.getSubDir(dirHandle, currentUser);
    return _findFileRecursive(accountDir || dirHandle, filename);
  }

  async function _findFileRecursive(dirHandle, filename) {
    for await (const [name, entry] of dirHandle.entries()) {
      if (entry.kind === 'file' && name === filename) {
        try { return await FsService.readFromDir(dirHandle, filename); } catch {}
      } else if (entry.kind === 'directory') {
        try {
          const result = await _findFileRecursive(entry, filename);
          if (result) return result;
        } catch {}
      }
    }
    return null;
  }

  /**
   * A sablon jelölői: DOCX-ben a {{…}} belseje (a futamokra tört szöveg egyben),
   * PDF-ben a mezőnevek jelölői (a `{a} {b}` és a `név#2` alakból is a név). Az
   * iratablak ebből dönti el, kell-e a hosszabbítás adata (2026-12-09).
   * Hiányzó vagy olvashatatlan sablonra null.
   */
  async function templateMarkers(templateName) {
    try {
      const docx = await findTemplate(state.templatesDir, templateName + '.docx');
      if (docx) {
        const zip = new PizZip(docx);
        const szoveg = Object.keys(zip.files)
          .filter(f => /^word\/(document|header\d*|footer\d*)\.xml$/.test(f))
          .map(f => zip.file(f).asText().replace(/<[^>]+>/g, '')).join('\n');
        return [...szoveg.matchAll(/\{\{([^{}]+)\}\}/g)]
          .map(m => m[1].trim().replace(/^CHECK:/i, '').split('=')[0].trim());
      }
      const pdf = await findTemplate(state.templatesDir, templateName + '.pdf');
      if (!pdf) return null;
      const doc = await PDFLib.PDFDocument.load(pdf, { ignoreEncryption: true, updateMetadata: false });
      return doc.getForm().getFields().flatMap(f => {
        const nev = f.getName();
        const tobb = [...nev.matchAll(/\{([^{}]+)\}/g)].map(m => m[1]);
        return (tobb.length ? tobb : [nev]).map(x => x.replace(/#\d+$/, '').split('=')[0].trim());
      });
    } catch { return null; }
  }

  return {
    init,
    templateMarkers,
    // A sablonokba kerülő értékkészlet és a jelölő-feloldó: előnézethez és
    // ellenőrzéshez kívülről is használható.
    buildRenderRow,
    makeSchemaResolver,
    // A tömeges ügy generálása (TERV-tomeges-ugyintezes.md 4.4)
    templateNames, templatesReady, requestTemplatesDir, generateFor,
    requestOutputDir, outputDirName, mentesDolgozonak,
    lap,
  };
})();
