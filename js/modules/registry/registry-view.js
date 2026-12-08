'use strict';

/**
 * Nyilvántartás fül.
 *
 * Bal oldalon az adatmappa és az állapot, jobb oldalon a munkavállalók listája
 * kereséssel. A lista oszlopai is a sémából jönnek – nincs bedrótozott mezőnév.
 */
const RegistryModule = (() => {

  const DATA_DIR_KEY = 'data_dir';
  // Az engedély lejárata alapból látszik (A5d): a napi kérdés „kié jár le?”
  const LIST_COLUMNS = ['surname', 'forename', 'expiration_of_rp', 'date_of_birth', 'citizenship', 'position'];

  // A kilépéskor esedékes bejelentés ügytípusa – a határidejét (ma 5 nap) ez
  // adja, nem itteni konstans, mert a Beállításokban átírható.
  const KILEPES_UGYTIPUS = 'munkaviszony_kijelentes';

  // A „nem kerül meghosszabbításra" jelölés oszlopa a táblában
  const HOSSZABBITAS = 'Hosszabbítás';

  let container = null;
  let picker    = null;   // a beágyazott ClientPicker-tábla példánya
  let byId      = new Map();
  let state = {
    ready:           false,
    dirHandle:       null,
    backendKind:     null,      // 'file' | 'idb'
    query:           '',
    showExited:      false,
    nezet:           'aktiv',   // az oldalsáv eleme: aktiv | lejaro | kilepett
    selectedId:      null,
    selectedIds:     [],        // tömeges műveletekhez kijelölt rekordok
    // Sérült adatfájl esetén ide kerül a hiba – ilyenkor NEM indulunk üresen
    corruptError:    null,
    // Van mentett adatmappa, de a hozzáférés engedélyre vár (lásd restore())
    engedelyKell:    false,
  };

  // ── Indítás ────────────────────────────────────────────────────────────────

  async function init(el) {
    container = el;
    render();
    bind();
    await restore();
    window.addEventListener('docgenTabActivated', e => {
      if (e.detail === 'registry' && state.ready) renderList();
    });
    EmployeeRepo.onChange(() => { if (state.ready) renderList(); });
  }

  /**
   * Visszatérés a korábbi adatmappához. Ha nincs (vagy nincs fájlrendszer-API),
   * a böngésző tárolójával indulunk, hogy az app azonnal használható legyen.
   */
  async function restore() {
    let handle = null;
    try { handle = await FsService.loadMachineHandle(DATA_DIR_KEY); } catch {}

    if (handle && await FsService.queryPermissionOnly(handle, true)) {
      await useFileBackend(handle);
      return;
    }
    if (handle) {
      // Van mentett mappa, de engedélyre vár – egy kattintással feloldható.
      // A gombot a BELÉPŐKÉPERNYŐ is kiteszi (login.js): ez a sáv az overlay
      // alatt van, oda indulásnál nem lehet eljutni.
      state.dirHandle    = handle;
      state.backendKind  = null;   // hozzáférés nélkül nincs háttér sem
      state.engedelyKell = true;
      renderSidebar();
      return;
    }
    // Nincs mentett mappa (új gép / új böngészőprofil): NEM lépünk magunktól
    // próba módba. A belépőképernyő mappaválasztót ad, a próba mód ott külön
    // gomb. Korábban itt csendben próba mód indult, és új gépen a felhasználó
    // csak próba mód → Nyilvántartás → mappa → újratöltés → engedély kerülővel
    // jutott a közös adathoz (TERV-szerver-es-audit.md 1., R1).
    if (FsService.hasFsApi) { renderSidebar(); return; }
    // Mappaválasztó nélküli böngészőben nincs más út: próba mód (TERV-fiokok.md 2.).
    Auth.setProba(true);
    await useIdbBackend();
  }

  async function useFileBackend(dirHandle) {
    state.dirHandle    = dirHandle;
    state.backendKind  = 'file';
    state.engedelyKell = false;
    const h = hatterek(dirHandle);
    SchemaStore.useBackend(h.schema);
    ExportProfiles.useBackend(h.profiles);
    CaseTypes.useBackend(h.caseTypes);
    // A jogosultsági szintek is ADATOK: a közös configban élnek, mint a séma és
    // az ügytípusok — nem beégetve a kódba (TERV-fiokok.md 3.5).
    Roles.useBackend(h.roles);
    EmployeeRepo.useBackend(h.employees);
    CaseRepo.useBackend(h.cases);
    TransferRepo.useBackend(h.transfers);
    Hosszabbitas.useBackend(h.hosszNaplo);
    Hosszabbitas.useConfigBackend(h.hosszCfg);
    // A fiókok és a szintek a KÖZÖS mappában élnek, külön fájlban — nem
    // localStorage-ban, mert az böngészőprofilonként külön (TERV-fiokok.md 3.2).
    Auth.useBackend(Auth.createFileBackend(dirHandle));
    // A SZINTEK a fiókok ELŐTT töltődnek: az Auth.migrate() a szinteket kérdezi
    // meg (`isKnownRole`), és üres Roles mellett minden fiók a legszűkebb szintre
    // esett volna vissza. A napló pufferelt, tehát a sorrend a naplót nem érinti.
    try {
      const ujJogok = await Roles.load();
      if (ujJogok) {
        BevLogger.info('JOG', `${ujJogok} szint kapott új műveletet a kiadásból`, '', '');
      }
    } catch (e) {
      BevLogger.error('JOG', 'A szintek nem olvashatók — a kiadás szerinti alap jön',
                      e.message, '');
      Roles.loadFrom(null);
    }
    try {
      await Auth.load();
    } catch (e) {
      BevLogger.error('AUTH', 'A fiókfájl nem olvasható', e.message, '');
    }
    hookSaveErrors();
    await SchemaStore.load();
    await ExportProfiles.load();
    await CaseTypes.load();
    await Hosszabbitas.loadConfig();

    /**
     * Sérült adatfájlnál NEM indulunk el üresen.
     *
     * (A mentési hibák felületre hozása a hookSaveErrors()-ban van — közös mappán
     * dolgozva az ütközés a leggyakoribb mentési hiba, és némán nem maradhat.)
     *
     * Ha üres nyilvántartással indulnánk, a felhasználó azt látná, hogy „nincs
     * adat" – és az első módosítás felülírná a még menthető tartalmat. Ehelyett
     * megállunk, kimondjuk, mi történt, és felajánljuk a visszaállítást.
     */
    try {
      await EmployeeRepo.load();
      await CaseRepo.load();
      await TransferRepo.load();
    } catch (e) {
      if (EmployeeRepo.isCorruptError(e)) {
        state.ready = false;
        state.corruptError = e;
        BevLogger.error('ADATFAJL_SERULT', 'Sérült adatfájl', e.message, `fajl=${e.filename}`);
        renderSidebar();
        renderList();
        return;
      }
      throw e;
    }

    state.corruptError = null;
    state.ready = true;
    await hosszabbitasNaplo();
    await migrateLegacyKeys();
    renderSidebar();
    renderList();
  }

  /**
   * A K2-döntésnapló betöltése. Sérült naplónál nem állunk meg (a nyilvántartás
   * attól még használható), de a modul nem ír bele — felülírná
   * (TERV-hosszabbitasi-dontesek.md 3.4).
   */
  async function hosszabbitasNaplo() {
    try { await Hosszabbitas.load(); }
    catch (e) { toast('A hosszabbítási döntésnapló nem olvasható: ' + e.message, 'error'); }
  }

  async function useIdbBackend() {
    state.backendKind = 'idb';
    const h = hatterek(null);
    SchemaStore.useBackend(h.schema);
    ExportProfiles.useBackend(h.profiles);
    CaseTypes.useBackend(h.caseTypes);
    Roles.useBackend(h.roles);
    EmployeeRepo.useBackend(h.employees);
    CaseRepo.useBackend(h.cases);
    TransferRepo.useBackend(h.transfers);
    Hosszabbitas.useBackend(h.hosszNaplo);
    Hosszabbitas.useConfigBackend(h.hosszCfg);
    await SchemaStore.load();
    await ExportProfiles.load();
    await CaseTypes.load();
    await Hosszabbitas.loadConfig();
    try { await Roles.load(); } catch { Roles.loadFrom(null); }
    await EmployeeRepo.load();
    await CaseRepo.load();
    await TransferRepo.load();
    await hosszabbitasNaplo();
    state.ready = true;
    await migrateLegacyKeys();
    renderSidebar();
    renderList();
  }

  /**
   * Egyszeri séma-felhozatal: a `_hun` végű mezőkulcsok rövidítése, a kódba
   * felvett új mezők pótlása, a szándékosan visszavontak kiejtése, és a
   * javított származtatási szabályok átvezetése. A rekordok adatai a kulccsal
   * együtt mozognak, ezért a nyilvántartás betöltése UTÁN fut.
   *
   * A pótlás nélkül a mentett séma sosem kapná meg az új adatkört (a `load()`
   * a mentett configot használja, ha van), és az adatbekérőből is kimaradna.
   * Ugyanez áll a szabályokra: egy kódban javított `lookup` lista a meglévő
   * telepítést csak így éri el – lásd `refreshComputedRules`.
   */
  async function migrateLegacyKeys() {
    try {
      const emps = EmployeeRepo.all({ includeExited: true });
      const rovidult = SchemaStore.migrateLegacyKeys(emps);
      const uj = SchemaStore.addMissingSeedFields();
      const kiesett = SchemaStore.removeRetiredFields();
      const szabaly = SchemaStore.refreshComputedRules();
      if (!rovidult && !uj && !kiesett && !szabaly) return;
      await SchemaStore.save();
      await EmployeeRepo.flush();
      if (rovidult) BevLogger.info('SEMA_MIGRACIO', 'A _hun mezőkulcsok rövidültek', '', '');
      if (uj) BevLogger.info('SEMA_MIGRACIO', `${uj} új mező került a sémába`, '', '');
      if (kiesett) BevLogger.info('SEMA_MIGRACIO',
        `${kiesett} visszavont mező kikerült a sémából`, '', '');
      if (szabaly) BevLogger.info('SEMA_MIGRACIO',
        `${szabaly} származtatási szabály frissült`, '', '');
    } catch (e) {
      BevLogger.warn('SEMA_MIGRACIO', 'A séma-felhozatal nem futott le', e.message, '');
    }
  }

  /**
   * A séma és az export profilok egy közös config fájlban – személyes adat
   * nélkül, így gépek között szabadon vihető.
   */
  /**
   * A mentési hibák felületre hozása.
   *
   * Az automata mentés hibája eddig csak a naplóba ment, a felhasználó pedig azt
   * hitte, mentve van. Közös mappán (2-5 fő, gyakran egyszerre) a leggyakoribb
   * mentési hiba az ÜTKÖZÉS: valaki más közben írt. Ezt nem elég naplózni —
   * enélkül a frissesség-ellenőrzés csak annyit ér, hogy az adat most már nem
   * íródik felül, de a felhasználó ugyanúgy elveszíti a munkáját.
   */
  let _saveErrorHooked = false;

  function hookSaveErrors() {
    if (_saveErrorHooked) return;
    _saveErrorHooked = true;
    const kezel = (repoNev) => (err) => {
      if (EmployeeRepo.isStaleWriteError(err)) {
        BevLogger.warn('REPO_UTKOZES', 'Egyidejű szerkesztés — a mentés elmaradt',
                       `${repoNev}: ${err.message}`, Settings.currentUser() || '');
        showDialog({
          title: '⚠ A mentés elmaradt — valaki más közben írt',
          body: `<p>${escHtml(err.message)}</p>
                 <p class="muted">A módosításod még a képernyőn van, de NEM került
                    a fájlba. Írd fel, amit most változtattál, töltsd újra az
                    oldalt, és vidd be ismét — így nem írjátok felül egymást.</p>`,
          footer: `<button type="button" class="btn btn-primary" id="rg-utkozes-reload">Újratöltés</button>
                   <button type="button" class="btn" data-zar>
                     Később</button>`,
        });
        document.getElementById('rg-utkozes-reload').addEventListener('click', () => location.reload());
        return;
      }
      toast('A mentés nem sikerült: ' + err.message, 'error');
    };
    EmployeeRepo.onSaveError(kezel('nyilvántartás'));
    CaseRepo.onSaveError?.(kezel('ügyek'));
    TransferRepo.onSaveError?.(kezel('átutalások'));
  }

  function makeConfigBackend(dirHandle, key) {
    const FILE = 'docgen-config.json';
    return {
      describe: () => `${dirHandle.name}/${FILE}`,
      async load() {
        try {
          const cfg = JSON.parse(await FsService.readTextFromDir(dirHandle, FILE));
          return cfg[key] || null;
        } catch { return null; }
      },
      async save(data) {
        // Csak a „nincs még fájl” jogos üres kiindulás. Olvasási vagy JSON-hibánál
        // NEM írunk: {}-ből írva a többi szakaszt (séma, szótár, szintek,
        // ügytípusok) törölnénk — így veszhettek el korábban szótárpárok.
        let cfg = {};
        try { cfg = JSON.parse(await FsService.readTextFromDir(dirHandle, FILE)); }
        catch (e) { if (!e || e.name !== 'NotFoundError') throw e; }
        cfg[key] = data;
        cfg.savedAt = new Date().toISOString();
        try { await FsService.mentesElotte(dirHandle, FILE); }
        catch (e) {
          // A másolat hibája ne akadályozza a mentést (mint a nyilvántartásnál)
          if (typeof BevLogger !== 'undefined') {
            BevLogger.warn('CONFIG_BACKUP', 'A config biztonsági másolata nem készült', e.message, '');
          }
        }
        await FsService.writeTextToDir(dirHandle, FILE, JSON.stringify(cfg, null, 2));
      },
    };
  }

  function makeIdbConfigBackend(key) {
    const k = 'config_' + key;
    return {
      describe: () => 'böngésző tároló',
      async load() { try { return (await FsService.loadHandle(k)) || null; } catch { return null; } },
      async save(data) { await FsService.saveHandle(k, JSON.parse(JSON.stringify(data))); },
    };
  }

  /**
   * Az adatmappa (dir = null: a böngészőtár) minden tárolója EGY listában.
   * Ebből tölt be az app, és ebből költöztet a mappaválasztás is. Amíg a kettő
   * külön volt felsorolva, a később jött ügyek és átutalások kimaradtak a
   * költöztetésből, és a böngészőben ragadtak.
   */
  function hatterek(dir) {
    return {
      schema:    dir ? makeConfigBackend(dir, 'schema')    : makeIdbConfigBackend('schema'),
      profiles:  dir ? makeConfigBackend(dir, 'profiles')  : makeIdbConfigBackend('profiles'),
      caseTypes: dir ? makeConfigBackend(dir, 'caseTypes') : makeIdbConfigBackend('caseTypes'),
      roles:     dir ? makeConfigBackend(dir, 'roles')     : makeIdbConfigBackend('roles'),
      employees: dir ? EmployeeRepo.createFileBackend(dir) : EmployeeRepo.createIdbBackend(),
      cases:     dir ? CaseRepo.createFileBackend(dir)     : CaseRepo.createIdbBackend(),
      transfers: dir ? TransferRepo.createFileBackend(dir) : TransferRepo.createIdbBackend(),
      // K2-döntések: a napló külön fájl (sok író, NTFS), a sávhatárok a configban
      hosszNaplo: dir ? Hosszabbitas.createFileBackend(dir) : CaseRepo.createIdbBackend('hosszabbitas'),
      hosszCfg:   dir ? makeConfigBackend(dir, 'hosszabbitas') : makeIdbConfigBackend('hosszabbitas'),
    };
  }

  // ── Megjelenítés ───────────────────────────────────────────────────────────

  /**
   * Belépés és nézetváltás után: a jogfüggő vezérlők (`data-jog="a|b"`: bármelyik
   * jog elég), az oldalsáv és a tábla a mostani szint szerint. Az init a belépés
   * ELŐTT rajzol, ezért ez nélkülözhetetlen.
   */
  function applyRole() {
    if (!container) return;
    container.querySelectorAll('[data-jog]').forEach(el => {
      el.hidden = !el.dataset.jog.split('|').some(a => Auth.can(a));
    });
    renderSidebar();
    renderList();
  }

  function render() {
    container.innerHTML = `
      <div class="sidebar" id="rg-sidebar"></div>
      <div class="workspace">
        <div class="workspace-col">
          <div class="ws-card">
            <div class="ws-card-header">
              <span class="ws-card-title">Munkavállalók</span>
              <span id="rg-count" class="rg-count"></span>
            </div>
            <div class="ws-card-body">
              <div class="rg-toolbar">
                <input type="text" class="field-input rg-search" id="rg-search"
                       placeholder="Keresés név, cím vagy azonosító szerint…">
                <label class="check-row rg-arch-toggle">
                  <input type="checkbox" id="rg-show-exited">
                  <span>Kilépettek is</span>
                </label>
                <label class="check-row rg-arch-toggle">
                  <input type="checkbox" id="rg-lejaro">
                  <span>Lejár 90 napon belül</span>
                </label>
                <button class="btn btn-primary btn-sm" id="rg-new" data-jog="registry.write" hidden>Új munkavállaló</button>
              </div>
              <div class="rg-toolbar rg-toolbar--io">
                <label class="btn btn-ghost btn-sm sv-file-btn" data-jog="registry.write" hidden>
                  Import adatbekérőből…
                  <input type="file" id="rg-import" accept=".xlsx,.xlsm" hidden>
                </label>
                <label class="btn btn-ghost btn-sm sv-file-btn" data-jog="registry.write|registry.write.hr" hidden
                       title="Meglévő dolgozók adatai egy táblázatból (pl. SAP-export): a törzsszám párosít, a felismert nevű oszlopok frissülnek — tételenként jóváhagyva">
                  Frissítés törzsszám alapján…
                  <input type="file" id="rg-update" accept=".xlsx,.xlsm" hidden>
                </label>
                <button class="btn btn-ghost btn-sm" id="rg-export-data">A lista letöltése (Excel)</button>
                <button class="btn btn-ghost btn-sm" id="rg-export-template" data-jog="registry.write" hidden>Üres sablon letöltése</button>
                <button class="btn btn-ghost btn-sm" id="rg-recent"
                        title="Minden dolgozó változásai időrendben, legfrissebb elöl — import, űrlap, tömeges ügy…">Legutóbbi változások</button>
                <span class="rg-io-note" id="rg-export-note"></span>
              </div>
              <div id="rg-list"></div>
              <div class="rg-bulk" id="rg-bulk"></div>
            </div>
          </div>
        </div>
      </div>`;
    renderSidebar();
  }

  function renderSidebar() {
    const sb = document.getElementById('rg-sidebar');
    if (!sb) return;

    let tarolo;
    if (state.corruptError) {
      tarolo = `
        <div class="info-row rg-error">Az adatfájl sérült</div>
        <div class="rg-corrupt">
          ${escHtml(state.corruptError.message)}
        </div>
        <button class="sidebar-btn sidebar-btn--primary" id="rg-restore">Visszaállítás mentésből</button>
        <button class="sidebar-btn" id="rg-pick-dir">Másik adatmappa</button>`;
    } else if (!state.ready && state.dirHandle) {
      tarolo = `
        <div class="info-row rg-warn">Az adatmappa engedélyre vár: ${escHtml(state.dirHandle.name)}</div>
        <button class="sidebar-btn" id="rg-grant">Hozzáférés megadása</button>`;
    } else if (state.backendKind === 'file') {
      // A mappacsere mindenkit érint: rendszerszintű beállítás (settings.schema)
      tarolo = `<div class="info-row" title="${escHtml(state.dirHandle.name)}">${escHtml(state.dirHandle.name)}</div>
                ${Auth.can('settings.schema') ? '<button class="sidebar-btn" id="rg-pick-dir">Másik adatmappa</button>' : ''}`;
    } else {
      tarolo = `
        <div class="info-row rg-warn">Böngésző tároló</div>
        <p class="rg-note">
          Az adatok jelenleg a böngészőben vannak. Válassz adatmappát, hogy
          fájlban is meglegyenek – így menthetők és nem tűnnek el a böngésző
          adatainak törlésével.
        </p>
        <button class="sidebar-btn" id="rg-pick-dir">Adatmappa kiválasztása</button>`;
    }

    sb.innerHTML = `
      <div class="sidebar-section">
        <div class="sidebar-section-title">Adatok helye</div>
        ${tarolo}
      </div>
      ${Auth.can('registry.write') && state.backendKind === 'file' ? `
      <div class="sidebar-section">
        <div class="sidebar-section-title">Állapot-kivonat</div>
        <p class="rg-note">
          Vezetőnként egy szűkített fájl a <code>${escHtml(AllapotModule.KIVONAT_DIR)}\</code>
          mappába: név, ügy, állás, határidő, következő lépés — személyes adat nélkül.
          Ezt kaphatja meg a műszakvezető.
        </p>
        <button class="sidebar-btn" id="rg-kivonat">Kivonat kiírása</button>
      </div>` : ''}
      <div class="sidebar-section">
        <div class="sidebar-section-title">Állapot</div>
        <div class="rg-stat"><span>Aktív</span><b id="rg-stat-active">–</b></div>
        <div class="rg-stat"><span>Kilépett</span><b id="rg-stat-exited">–</b></div>
        <div class="rg-stat"><span>Séma verzió</span><b id="rg-stat-schema">–</b></div>
      </div>`;

    document.getElementById('rg-kivonat')?.addEventListener('click', async () => {
      try {
        const r = await AllapotModule.kivonatKiir(state.dirHandle);
        toast(`✓ ${r.fajlok} kivonat (${r.sorok} sor) a ${AllapotModule.KIVONAT_DIR}\ mappában`,
              'success');
        BevLogger.info('KIVONAT', 'Állapot-kivonat kiírva',
                       `${r.fajlok} fájl, ${r.sorok} sor`, Settings.currentUser());
      } catch (e) {
        toast(e.message, 'error');
      }
    });
    document.getElementById('rg-pick-dir')?.addEventListener('click', () => pickDataDir());
    document.getElementById('rg-grant')?.addEventListener('click', grantAccess);
    document.getElementById('rg-restore')?.addEventListener('click', openRestoreDialog);
    refreshStats();
  }

  function refreshStats() {
    if (!state.ready) return;
    const a = document.getElementById('rg-stat-active');
    const r = document.getElementById('rg-stat-exited');
    const s = document.getElementById('rg-stat-schema');
    if (a) a.textContent = EmployeeRepo.count();
    if (r) r.textContent = EmployeeRepo.count({ includeExited: true }) - EmployeeRepo.count();
    if (s) s.textContent = SchemaStore.version();
  }

  /**
   * A tábla oszlopnevei: a séma magyar címkéi. Ütköző címkét a gépi kulcs
   * választ szét — az oszlopnév a ClientPickerben egyben az objektumkulcs is,
   * tehát egyedinek kell lennie.
   */
  function columnLabels() {
    const map = new Map();      // fieldKey -> oszlopnév
    const foglalt = new Set();
    for (const f of SchemaStore.fields()) {
      let nev = f.label.hu || f.key;
      if (foglalt.has(nev)) nev = `${nev} (${f.key})`;
      foglalt.add(nev);
      map.set(f.key, nev);
    }
    return map;
  }

  /** Egy rekord a táblának: címke szerinti értékek + azonosító + állapot. */
  function tableRow(emp, labels) {
    const v = SchemaStore.resolveValues(emp.fields, 'hu');
    const sap = EmployeeRepo.currentIdentifier(emp, 'sap');
    const rp  = EmployeeRepo.currentIdentifier(emp, 'residence_permit');
    const idf = sap || rp || (emp.identifiers.find(i => i.current) || null);
    const row = { __id: emp.id };
    for (const [key, nev] of labels) row[nev] = v[key] || '';
    row['Azonosító'] = idf ? idf.value : '';
    row['Állapot']   = emp.exited ? 'kilépett' : 'aktív';
    row[HOSSZABBITAS] = emp.noRenewal ? 'nem hosszabbítjuk' : '';
    return row;
  }

  /** Amit a felhasználó épp lát: keresés, kilépettek, lejárók (az export is ezt viszi). */
  function lathatoSorok() {
    const kilepett = state.nezet === 'kilepett';
    let rows = EmployeeRepo.search(state.query, { includeExited: state.showExited || kilepett });
    if (kilepett) rows = rows.filter(e => e.exited);
    if (state.lejaro) rows = EmployeeRepo.lejarok(rows, new Date().toISOString().slice(0, 10), 90);
    return rows;
  }

  /** Mély link az oldalsávról (D1): aktiv | lejaro | kilepett. A fül aktiválása rajzol. */
  function mutat({ nezet }) {
    state.nezet = nezet;
    state.lejaro = nezet === 'lejaro';
    if (nezet !== 'kilepett') state.showExited = false;
    const ki = document.getElementById('rg-show-exited');
    const le = document.getElementById('rg-lejaro');
    if (ki) { ki.checked = state.showExited; ki.closest('label').hidden = nezet === 'kilepett'; }
    if (le) le.checked = state.lejaro;
  }

  function renderList() {
    const box = document.getElementById('rg-list');
    if (!box || !state.ready) return;
    // Olvasási jog nélkül (és a belépés előtt) a tábla fel sem épül: a rejtett
    // fül DOM-ja sem hordozhat személyes adatot (TERV-ux-felulvizsgalat.md 4.1.3)
    if (!Auth.can('registry.read')) { box.innerHTML = ''; picker = null; return; }

    const rows = lathatoSorok();
    const cnt = document.getElementById('rg-count');
    if (cnt) cnt.textContent = `${rows.length} személy`;
    refreshStats();

    // Az export mindig azt viszi, amit a felhasználó épp lát
    const note = document.getElementById('rg-export-note');
    if (note) {
      note.textContent = (state.query || state.showExited || state.lejaro)
        ? `az export a ${rows.length} látható rekordot viszi`
        : '';
    }

    // Teljesen üres nyilvántartás: ide táblázat helyett útba igazítás kell
    if (!rows.length && !state.query && !EmployeeRepo.count({ includeExited: true })) {
      picker = null;
      state.selectedIds = [];
      renderBulkBar();
      box.innerHTML = bevEmptyState(
        'Még nincs felvett munkavállaló. Kezdd az „Új munkavállaló" gombbal, vagy importálj egy adatbekérő táblázatot.');
      return;
    }

    const labels   = columnLabels();
    const oszlopok = [...labels.values()].concat(['Azonosító', 'Állapot', HOSSZABBITAS]);
    byId = new Map(rows.map(e => [e.id, e]));
    const tRows = rows.map(e => tableRow(e, labels));

    // A tábla életben marad két rajzolás között: a rendezés, a szűrők, az
    // oszlopbeállítás és a kijelölés csak így éli túl egy mentést vagy importot.
    // A fiók is része a kulcsnak: a tábla a belépés ELŐTT készül, a mentett
    // oszlopbeállítás viszont felhasználónkénti.
    const alairas = oszlopok.join('|') + '#' + Settings.currentUser();
    if (picker && picker._oszlopok === alairas) {
      picker.setRows(tRows);
      return;
    }

    picker = ClientPicker.inline({
      container:  box,
      rows:       tRows,
      columns:    oszlopok,
      visibleColumns: LIST_COLUMNS.map(k => labels.get(k)).filter(Boolean)
                        .concat(['Azonosító', HOSSZABBITAS]),
      rowKey:     r => r.__id,
      storageKey: Settings.userKey('docgen-registry'),
      search:     false,          // a fenti rg-search a tárolóban keres, ez csak zavarna
      rowClass:   r => {
        const e = byId.get(r.__id);
        return !e ? '' : [e.exited ? 'rg-exited' : '', e.noRenewal ? 'rg-norenewal' : '']
          .filter(Boolean).join(' ');
      },
      onSelectionChange: keys => { state.selectedIds = keys; renderBulkBar(); },
      onRowOpen:  r => openSummary(r.__id),
    });
    picker._oszlopok = alairas;
  }

  /**
   * Műveleti sáv a táblázat alatt.
   *
   * A gombok nem soronként ismétlődnek, hanem a kijelölésre vonatkoznak: egy
   * soronkénti gombsor négy oszlopnyi helyet vitt el minden sorban, és tömeges
   * munkára használhatatlan volt. Ami egyszerre csak egy rekordra értelmes
   * (előzmények, szerkesztés), az egy kijelöltnél él, a többi bármennyinél.
   */
  function renderBulkBar() {
    const bar = document.getElementById('rg-bulk');
    if (!bar) return;
    const emps = selectedEmployees();
    const n    = emps.length;
    const egy  = n === 1;
    const mind = n > 0 && emps.every(e => e.exited);
    const nemHossz = n > 0 && emps.every(e => e.noRenewal);
    const irhat = Auth.can('registry.write') || Auth.can('registry.write.hr');
    const teljes = Auth.can('registry.write');

    bar.innerHTML = `
      <span class="rg-bulk-count">${
        n ? `<b>${n}</b> kijelölve` : 'Jelölj ki sorokat a művelethez'}</span>
      <button class="btn btn-ghost btn-sm" data-bulk="summary" ${egy ? '' : 'disabled'}
              title="Egy kijelölt dolgozó adatai egy lapon (dupla kattintás a soron)">Adatlap</button>
      <button class="btn btn-ghost btn-sm" data-bulk="history" ${egy ? '' : 'disabled'}
              title="Egy kijelölt rekord előzményei">Előzmények</button>
      <button class="btn btn-ghost btn-sm" data-bulk="edit" ${egy ? '' : 'disabled'}
              title="Egy kijelölt rekord szerkesztése">Szerkesztés</button>
      ${irhat ? `<button class="btn btn-ghost btn-sm" data-bulk="bulkedit" ${n ? '' : 'disabled'}
              title="Ugyanaz az érték minden kijelöltnél — összesítő és jóváhagyás után">Tömeges szerkesztés…</button>` : ''}
      ${teljes ? `<button class="btn btn-ghost btn-sm" data-bulk="exit" ${n ? '' : 'disabled'}>${
        mind ? 'Visszavétel' : 'Kilépettnek jelölés'}</button>
      <button class="btn btn-ghost btn-sm" data-bulk="norenewal" ${n ? '' : 'disabled'}
              title="${nemHossz
                ? 'A jelölés törlése: a lejáró engedély újra teendőként jelenik meg'
                : 'Az engedélye nem kerül meghosszabbításra — kimarad a „Nincs még ügye” listából'}">${
        nemHossz ? 'Mégis hosszabbítjuk' : 'Nem hosszabbítjuk'}</button>` : ''}
      ${vezetotIrhat() ? `<button class="btn btn-ghost btn-sm" data-bulk="leader" ${n ? '' : 'disabled'}
              title="A kijelölt dolgozók közvetlen vezetője — a vezetői fiókok közül">Közvetlen vezető…</button>` : ''}
      <button class="btn btn-ghost btn-sm" data-bulk="export" ${n ? '' : 'disabled'}>A kijelöltek letöltése (Excel)</button>
      ${Auth.can('records.delete') ? `<button class="btn btn-ghost btn-sm rg-del" data-bulk="destroy" ${n ? '' : 'disabled'}
              title="Végleges törlés – téves felvitel javítására">Törlés</button>` : ''}
      <button class="btn btn-ghost btn-sm" data-bulk="clear" ${n ? '' : 'disabled'}>Kijelölés törlése</button>`;
  }

  /** A kijelölt (és még létező) rekordok. */
  function selectedEmployees() {
    return state.selectedIds.map(id => EmployeeRepo.get(id)).filter(Boolean);
  }

  // ── Műveletek ──────────────────────────────────────────────────────────────

  function bind() {
    const search = document.getElementById('rg-search');
    let t = null;
    search.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(() => { state.query = search.value; renderList(); }, 150);
    });
    document.getElementById('rg-show-exited').addEventListener('change', e => {
      state.showExited = e.target.checked;
      renderList();
    });
    document.getElementById('rg-lejaro').addEventListener('change', e => {
      state.lejaro = e.target.checked;
      renderList();
    });
    document.getElementById('rg-new').addEventListener('click', () => openForm(null));

    document.getElementById('rg-import').addEventListener('change', ev => {
      const file = ev.target.files[0];
      ev.target.value = '';
      if (!file) return;
      if (!state.ready) { toast('A nyilvántartás még nem töltődött be.', 'error'); return; }
      RegistryXlsxIO.importFile(file, renderList);
    });
    document.getElementById('rg-update').addEventListener('change', ev => {
      const file = ev.target.files[0];
      ev.target.value = '';
      if (!file) return;
      if (!state.ready) { toast('A nyilvántartás még nem töltődött be.', 'error'); return; }
      RegistryXlsxIO.updateFile(file, renderList);
    });
    document.getElementById('rg-export-data').addEventListener('click', () => {
      // A szűrt (látható) halmazt exportáljuk – amit a felhasználó épp lát
      RegistryXlsxIO.exportData(lathatoSorok());
    });
    document.getElementById('rg-export-template').addEventListener('click',
      () => RegistryXlsxIO.exportTemplate());
    document.getElementById('rg-recent').addEventListener('click', () => {
      if (!state.ready) { toast('A nyilvántartás még nem töltődött be.', 'error'); return; }
      // Egyenesen a szerkesztő (mint a hiánynaplóból); mentés vagy Mégse után
      // vissza a listára, ugyanott.
      EmployeeHistory.openRecent({
        onOpen: (id, vissza) => EmployeeForm.open({ id, onSave: vissza, onCancel: vissza,
                                                     cancelLabel: 'Vissza a listához' }),
      });
    });

    // Minden rekord-művelet a kijelölésre vonatkozik, egy helyről
    document.getElementById('rg-bulk').addEventListener('click', ev => {
      const b = ev.target.closest('[data-bulk]:not([disabled])');
      if (!b) return;
      if (b.dataset.bulk === 'clear') { if (picker) picker.clearSelection(); return; }
      const emps = selectedEmployees();
      if (!emps.length) { toast('Nincs kijelölt rekord.', 'warn'); return; }
      switch (b.dataset.bulk) {
        case 'summary': openSummary(emps[0].id); break;
        case 'history': EmployeeHistory.open(emps[0]); break;
        case 'norenewal': {
          const ertek = !emps.every(e => e.noRenewal);
          emps.forEach(e => EmployeeRepo.setNoRenewal(e.id, ertek, { source: 'tomeges' }));
          toast(ertek ? `${emps.length} dolgozó: az engedélye nem kerül meghosszabbításra`
                      : `${emps.length} dolgozó: a jelölés törölve`, 'success');
          break;
        }
        case 'edit':    openForm(emps[0].id); break;
        case 'bulkedit': BulkEdit.open(emps.map(e => e.id)); break;
        case 'export':  RegistryXlsxIO.exportData(emps); break;
        case 'leader':  openLeaderDialog(emps); break;
        case 'destroy': confirmDestroy(emps.map(e => e.id)); break;
        case 'exit':
          // Csupa kilépett kijelölés → visszavétel; különben a még aktívak jelölése
          if (emps.every(e => e.exited)) {
            emps.forEach(e => EmployeeRepo.setExited(e.id, false));
            toast(`${emps.length} rekord visszavéve az aktív állományba`, 'success');
            renderList();
          } else {
            openExitDialog(emps.filter(e => !e.exited));
          }
          break;
      }
    });
  }

  /**
   * Írhatja-e a mostani szint a „Közvetlen vezető" mezőt. A mező AKTUÁLIS
   * csoportját nézzük, nem a `hr_belso` konstanst: a séma szerkeszthető, a mező
   * áttehető másik csoportba (TERV-fiokok.md 10.4).
   */
  function vezetotIrhat() {
    let f = null;
    try { f = SchemaStore.field(Leaders.FIELD); } catch { f = null; }
    return !!f && Auth.canWriteGroup(f.group);
  }

  /** Közvetlen vezető több dolgozóra egyszerre (TERV-fiokok.md 10.3 V5). */
  function openLeaderDialog(emps) {
    const nevek = Leaders.candidates();
    if (!nevek.length) {
      toast('Nincs vezetői fiók. Előbb a Beállítások → Fiókok alatt vegyél fel egyet '
        + '(„Csak megtekintő” szinttel).', 'warn');
      return;
    }
    const tobb = emps.length > 1;
    showDialog({
      title: 'Közvetlen vezető',
      body: `
        <p style="font-size:13px;margin-bottom:10px">
          ${tobb ? `<b>${emps.length} dolgozó</b>` : `<b>${escHtml(nevOf(emps[0]))}</b>`}
          közvetlen vezetője:
        </p>
        <select class="field-select" id="rg-leader-sel" style="max-width:320px">
          ${nevek.map(n => `<option value="${escHtml(n)}">${escHtml(n)}</option>`).join('')}
          <option value="">(vezető törlése)</option>
        </select>
        <p class="ef-hint" style="margin-top:10px">
          A lista a vezetői fiókokat mutatja. A vezető az Ügyállás fülön ezeknek a
          dolgozóknak az ügyeit látja. A változás a dolgozók előzményeiben is megjelenik.
        </p>`,
      footer: `
        <button class="btn btn-ghost btn-sm" data-zar>Mégse</button>
        <button class="btn btn-primary btn-sm" id="rg-leader-save">Beállítás</button>`,
    });
    document.getElementById('rg-leader-save').addEventListener('click', () => {
      const nev = document.getElementById('rg-leader-sel').value;
      try {
        const r = Leaders.assign(emps.map(e => e.id), nev);
        closeDialog();
        toast(r.hibak.length
          ? `${r.valtozott} dolgozónál beállítva, ${r.hibak.length} rekord hibás: ${r.hibak[0].uzenet}`
          : `✓ ${r.valtozott} dolgozónál beállítva`, r.hibak.length ? 'warn' : 'success');
        renderList();
      } catch (e) {
        toast(e.message, 'error');
      }
    });
  }

  function openForm(id) {
    if (!state.ready) { toast('A nyilvántartás még nem töltődött be.', 'error'); return; }
    EmployeeForm.open({ id, onSave: renderList });
  }

  function openSummary(id) {
    if (!state.ready) { toast('A nyilvántartás még nem töltődött be.', 'error'); return; }
    EmployeeSummary.open(id);
  }

  /**
   * Kilépettnek jelölés — egy vagy több rekordra.
   *
   * A kilépés napját a program nem tudja kitalálni, viszont ebből fut a
   * bejelentési határidő – ezért kötelező, és ezért kérjük külön párbeszédben
   * ahelyett, hogy egy kattintással megtörténne a jelölés.
   *
   * Kiinduló érték a séma „Kilépés dátuma" mezője (a felvételkor tervezett
   * utolsó munkanap), ha van; különben a mai nap. Több rekordnál egy közös nap
   * megy mindenkire – aki más napon lépett ki, azt egyesével kell jelölni.
   */
  function openExitDialog(emps) {
    const lista = [].concat(emps).filter(Boolean);
    if (!lista.length) { toast('Minden kijelölt rekord már kilépett.', 'warn'); return; }
    const tobb = lista.length > 1;
    const alap = (!tobb && lista[0].fields[EmployeeRepo.EXIT_DATE_FIELD])
      || CaseTypes.isoDate(new Date());

    showDialog({
      title: 'Kilépettnek jelölés',
      body: `
        <p style="font-size:13px;margin-bottom:10px">
          ${tobb
            ? `<b>${lista.length} munkavállaló</b> munkaviszonya megszűnt.`
            : `<b>${escHtml(nevOf(lista[0]))}</b> munkaviszonya megszűnt.`}
        </p>
        <div class="ef-field" style="max-width:200px">
          <span class="ef-label">Kilépés dátuma<span class="ef-req">*</span></span>
          ${dateFieldHtml({ id: 'rg-exit-date', value: alap })}
          <span class="ef-field-error" id="rg-exit-error"></span>
        </div>
        <p class="ef-hint" style="margin-top:10px">
          A rekord megmarad és bármikor visszavehető – csak kikerül az aktív
          listákból és a dokumentum-generálásból. A megadott nap a
          <b>Kilépés dátuma</b> mezőbe is bekerül, hogy az export a tényleges
          napot vigye.${tobb ? ' A megadott nap <b>mindegyik</b> kijelölt rekordra érvényes.' : ''}
        </p>`,
      footer: `
        <button class="btn btn-ghost btn-sm" data-zar>Mégse</button>
        <button class="btn btn-primary btn-sm" id="rg-exit-save">Kilépettnek jelölés</button>`,
    });

    document.getElementById('rg-exit-save').addEventListener('click', () => {
      const nap = document.getElementById('rg-exit-date').value.trim();
      const kesz = [];
      for (const emp of lista) {
        try {
          EmployeeRepo.setExited(emp.id, true, nap);
          kesz.push(emp);
        } catch (e) {
          // Az első hibás dátum megállít: a többi rekordon sem lenne értelmesebb
          document.getElementById('rg-exit-error').textContent = e.message;
          if (!kesz.length) return;
          break;
        }
      }
      BevLogger.info('KILEPES', `Kilépettnek jelölve: ${kesz.map(nevOf).join(', ')}`, '', `nap=${nap}`);
      renderList();
      showExitWarning(kesz, nap);
    });
  }

  /**
   * A bejelentési kötelezettség – ez a lépés marad ki a leggyakrabban.
   *
   * A határidőt nem itt drótozzuk be: az ügytípusból jön (Beállítások →
   * Ügytípusok), a hátralévő napokat pedig a CaseRepo számolja – az az egy
   * hely, ahol a naptári napok számítása le van tesztelve. A `daysLeft` csak
   * a határidőt és a lezárást nézi, ezért adható át neki nyers dátum.
   */
  function showExitWarning(emps, nap) {
    const lista = [].concat(emps).filter(Boolean);
    if (!lista.length) return;
    const tobb     = lista.length > 1;
    const tipus    = CaseTypes.byKey(KILEPES_UGYTIPUS);
    const napszam  = tipus ? tipus.defaultDurationDays : 5;
    const hatarido = CaseTypes.suggestDueDate(KILEPES_UGYTIPUS, nap);
    const hatra    = hatarido ? CaseRepo.daysLeft({ dueAt: hatarido, closedAt: null }) : null;
    const lejart   = hatra !== null && hatra < 0;

    const allapot = hatra === null
      ? ''
      : lejart
        ? `<b>Ezt már be kellett volna jelenteni.</b> A határidő
           (<b>${escHtml(hatarido)}</b>) ${-hatra} napja lejárt.`
        : hatra === 0
          ? `A határidő <b>ma (${escHtml(hatarido)})</b> jár le.`
          : `Határidő: <b>${escHtml(hatarido)}</b> – ${hatra} nap van hátra.`;

    // Akinek már van nyitott kijelentési ügye, arra ne nyíljon másodszor
    const ugyNelkul = lista.filter(e => {
      try { return !CaseRepo.hasOpenCaseOfType(e.id, KILEPES_UGYTIPUS); } catch { return false; }
    });

    showDialog({
      title: 'Bejelentési kötelezettség',
      body: `
        <div class="rg-exit-warn${lejart ? ' is-late' : ''}">
          <p>
            ${tobb
              ? `<b>${lista.length} munkavállaló</b> munkaviszonya`
              : `<b>${escHtml(nevOf(lista[0]))}</b> munkaviszonya`}
            <b>${escHtml(nap)}</b> napján szűnt meg. A megszűnést
            <b>be kell jelenteni az OIF-nak a megszűnéstől számított
            ${napszam} napon belül.</b>
          </p>
          ${allapot ? `<p class="rg-exit-deadline">${allapot}</p>` : ''}
        </div>
        <p class="ef-hint">
          A határidő a megadott naptól számol – ha a dátum téves, javítsd a
          kilépés dátumát.
        </p>`,
      footer: `
        ${ugyNelkul.length
          ? `<button class="btn btn-ghost btn-sm" id="rg-exit-case">Bejelentési ügy megnyitása${
               ugyNelkul.length > 1 ? ` (${ugyNelkul.length})` : ''}</button>`
          : ''}
        <button class="btn btn-primary btn-sm" data-zar>Rendben</button>`,
    });

    // Egy figyelmeztetés, amit nem lehet elintézni, pár nap múlva zaj lesz:
    // innen egy kattintással bekerül az Ügyek fülre, a saját határidejével.
    document.getElementById('rg-exit-case')?.addEventListener('click', () => {
      let db = 0;
      for (const emp of ugyNelkul) {
        try {
          CaseRepo.create({ employeeId: emp.id, type: KILEPES_UGYTIPUS, triggerDate: nap });
          db++;
        } catch (e) {
          toast('Az ügy megnyitása nem sikerült: ' + e.message, 'error');
        }
      }
      closeDialog();
      if (db) toast(`${db} bejelentési ügy megnyitva – az Ügyek fülön követhető`, 'success');
    });
  }

  /**
   * Végleges törlés – téves felvitel javítására.
   *
   * A kilépettnek jelölés a normál út: az adat megmarad, csak kikerül a listákból. Ez
   * viszont valóban töröl, ezért előbb kiírjuk, mi tűnik el: a személy neve, az
   * azonosító-története és az ügyei. A visszaút a `data/backup/` mappa – a
   * mentés a törlés ELŐTTI állapotról készül, tehát visszaállítható.
   */
  function confirmDestroy(ids) {
    const lista = [].concat(ids).map(id => EmployeeRepo.get(id)).filter(Boolean);
    if (!lista.length) return;
    const tobb  = lista.length > 1;
    const nevek = lista.map(nevOf);
    const azon  = lista.reduce((n, e) => n + e.identifiers.length, 0);
    let ugyek = 0;
    for (const e of lista) {
      try { ugyek += CaseRepo.forEmployee(e.id).length; } catch {}
    }

    showDialog({
      title: 'Végleges törlés',
      body: `
        <p style="font-size:13px;margin-bottom:10px">
          Biztosan véglegesen törlöd:
          <b>${escHtml(tobb ? `${lista.length} munkavállaló` : nevek[0])}</b>?
        </p>
        ${tobb ? `<p class="ef-hint" style="margin-bottom:10px">${escHtml(
          nevek.slice(0, 8).join(', ') + (nevek.length > 8 ? ` … (+${nevek.length - 8})` : ''))}</p>` : ''}
        <ul class="sv-warn-list">
          <li><b>${azon}</b> azonosító a történetével együtt elvész.</li>
          ${ugyek ? `<li><b>${ugyek}</b> ügy is törlődik, az idővonalukkal együtt.</li>` : ''}
        </ul>
        <p class="ef-hint">
          Ha csak ki akarod venni a listákból, jelöld inkább <b>kilépettnek</b> –
          az visszafordítható. A törlés a <code>data/backup/</code> mappából
          állítható vissza, ha adatmappát használsz.
        </p>`,
      footer: `
        <button class="btn btn-ghost btn-sm" data-zar>Mégse</button>
        <button class="btn btn-danger btn-sm" id="rg-destroy-confirm">Végleges törlés</button>`,
    });

    document.getElementById('rg-destroy-confirm').addEventListener('click', async () => {
      try {
        for (const emp of lista) {
          try { CaseRepo.destroyForEmployee(emp.id); } catch {}
          EmployeeRepo.destroy(emp.id);
        }
        await EmployeeRepo.flush();
        closeDialog();
        BevLogger.info('SZEMELY_TORLES', `Végleges törlés: ${nevek.join(', ')}`, '', `ugyek=${ugyek}`);
        toast(tobb ? `${lista.length} rekord véglegesen törölve` : 'Véglegesen törölve', 'success');
        if (picker) picker.clearSelection();
        renderList();
      } catch (e) {
        toast('A törlés nem sikerült: ' + e.message, 'error');
      }
    });
  }

  function nevOf(emp) {
    const v = SchemaStore.resolveValues(emp.fields, 'hu');
    return [v.surname, v.forename].filter(Boolean).join(' ') || '(névtelen)';
  }

  async function pickDataDir() {
    const dir = await valasztMappa();
    if (dir) await useDataDir(dir);
  }

  /** A natív mappaválasztó; megszakításnál null. Kattintásból kell hívni. */
  async function valasztMappa() {
    if (!FsService.hasFsApi) {
      toast('Ez a böngésző nem támogatja a mappaválasztást.', 'error');
      return null;
    }
    try {
      return await window.showDirectoryPicker({ id: 'docgen-data', mode: 'readwrite' });
    } catch { return null; }   // megszakítva
  }

  // A belépőképernyő ebből látja, hogy rossz (üres) mappát választottak-e: 15-20
  // gépen könnyű a `data` helyett a szülőjét kijelölni, és üres mappán az app
  // „Első indulás”-t mutatna — egy második, üres nyilvántartást kezdene.
  const ADATFAJLOK = ['docgen-accounts.json', 'docgen-employees.json', 'docgen-config.json'];
  async function vanAdat(dir) {
    for (const f of ADATFAJLOK) if (await FsService.fileExists(dir, f)) return true;
    return false;
  }

  async function useDataDir(dir) {
    // Ha volt már adat (a böngészőtárban vagy az eddigi mappában), ne vesszen el
    let atvitt = [];
    if (state.ready) {
      try {
        await EmployeeRepo.flush();
        await CaseRepo.flush();
        await TransferRepo.flush();
        atvitt = await atkoltoztet(
          hatterek(state.backendKind === 'file' ? state.dirHandle : null), hatterek(dir));
      } catch (e) {
        // Pl. sérült célfájl: azt a useFileBackend mondja ki, költöztetés nincs
        BevLogger.warn('ATKOLTOZTETES', 'Az átköltöztetés elmaradt', e.message, '');
      }
    }
    await FsService.saveMachineHandle(DATA_DIR_KEY, dir);
    await useFileBackend(dir);

    if (atvitt.length && state.ready) {
      toast(`Átvéve az adatmappába: ${EmployeeRepo.count({ includeExited: true })} dolgozó, `
          + `${CaseRepo.all().length} ügy, ${TransferRepo.all().length} átutalási köteg`, 'success');
    }
    toast('Adatmappa beállítva', 'success');
    return true;
  }

  /**
   * Üres adatmappába NYERS másolás: minden rekord az azonosítójával együtt megy.
   *
   * Korábban a dolgozók egyenként, create()-tel kerültek át: új belső
   * azonosítóval, üres változásnaplóval, a kilépettek aktívként. Az ügyek és az
   * átutalások a régi azonosítóra mutatnak, ezért át sem kerültek.
   *
   * Csak ÜRES célba: meglévő adatot nem írunk felül és nem fésülünk össze (az
   * az import dolga, párosítással). A tárolóknál a rekord számít, a
   * beállításoknál már a létezés is: egy előre beállított, de még üres mappa
   * szintjeit vagy sémáját nem írja felül a böngészőtár.
   *
   * Visszaadja az átvitt tárolók kulcsait.
   */
  async function atkoltoztet(forras, cel) {
    const rekord = d => !!d && Object.values(d).some(v => Array.isArray(v) && v.length);
    if (rekord(await cel.employees.load())) return [];

    const vitt = [];
    for (const [kulcs, h] of Object.entries(forras)) {
      const adat = await h.load();
      const meglevo = await cel[kulcs].load();
      const tarolo = ['employees', 'cases', 'transfers', 'hosszNaplo'].includes(kulcs);
      if (!adat || (tarolo ? !rekord(adat) || rekord(meglevo) : meglevo)) continue;
      await cel[kulcs].save(adat);
      vitt.push(kulcs);
    }
    return vitt;
  }

  /**
   * Visszaállítás biztonsági másolatból.
   *
   * Húsz mentés készül automatikusan, de eddig egyiket sem lehetett
   * visszatölteni – egy mentés, amit nem tudsz visszatenni, nem mentés.
   *
   * A listában a rekordszám a fontos, nem a fájlnév: abból lehet eldönteni,
   * melyik állapotra érdemes visszaállni.
   */
  async function openRestoreDialog() {
    if (!state.dirHandle) { toast('Nincs kiválasztott adatmappa', 'warn'); return; }

    const backend = EmployeeRepo.createFileBackend(state.dirHandle);
    let mentesek = [];
    try { mentesek = await backend.listBackups(); }
    catch (e) { toast(`A mentések nem olvashatók: ${e.message}`, 'error'); return; }

    if (!mentesek.length) {
      showDialog({
        title: 'Visszaállítás mentésből',
        body: `<p style="font-size:12px;color:var(--c-muted)">
                 Nincs biztonsági mentés ebben az adatmappában.<br><br>
                 Mentés minden módosításkor készül, a <code>backup</code> almappába.
                 Ha most először használod az appot ezzel a mappával, még nincs mit visszaállítani.
               </p>`,
        footer: '<button class="btn btn-ghost btn-sm" data-zar>Bezárás</button>',
      });
      return;
    }

    const sorok = mentesek.map((m, i) => `
      <label class="rg-backup ${m.serult ? 'is-broken' : ''}">
        <input type="radio" name="rg-bk" value="${escHtml(m.name)}" ${i === 0 && !m.serult ? 'checked' : ''}
               ${m.serult ? 'disabled' : ''}>
        <span class="rg-backup__when">${escHtml(m.when)}</span>
        <span class="rg-backup__count">${
          m.serult ? '<em>olvashatatlan</em>' : `${m.count} személy`
        }</span>
      </label>`).join('');

    showDialog({
      title: 'Visszaállítás mentésből',
      body: `
        <p style="font-size:12px;color:var(--c-text);margin-bottom:10px">
          Válaszd ki, melyik állapotra állunk vissza. A <strong>jelenlegi</strong>
          tartalomról előbb mentés készül, tehát a lépés visszafordítható.
        </p>
        <div class="rg-backups">${sorok}</div>
        <p style="font-size:11px;color:var(--c-muted);margin-top:10px">
          A visszaállítás után az azóta rögzített változások eltűnnek.
        </p>`,
      footer: `
        <button class="btn btn-ghost btn-sm" data-zar>Mégse</button>
        <button class="btn btn-primary btn-sm" id="rg-do-restore">Visszaállítás</button>`,
    });

    document.getElementById('rg-do-restore').addEventListener('click', async () => {
      const valasztott = document.querySelector('input[name="rg-bk"]:checked');
      if (!valasztott) { toast('Válassz egy mentést', 'warn'); return; }
      try {
        await backend.restoreBackup(valasztott.value);
        closeDialog();
        toast('✓ Visszaállítva – újratöltés…', 'success');
        BevLogger.info('REPO_RESTORE', `Visszaállítás mentésből: ${valasztott.value}`, '', '');
        state.corruptError = null;
        await useFileBackend(state.dirHandle);
      } catch (e) {
        toast(`A visszaállítás nem sikerült: ${e.message}`, 'error');
      }
    });
  }

  /** Igaz, ha a hozzáférés megvan (és az adatmappa be is töltött). A
   *  belépőképernyő ebből tudja, hogy újrarajzolhatja a kaput. */
  async function grantAccess() {
    if (!state.dirHandle) return false;
    const ok = await FsService.verifyPermission(state.dirHandle, true);
    if (ok) await useFileBackend(state.dirHandle);
    else toast('A hozzáférés nem lett megadva.', 'error');
    return ok;
  }

  /**
   * Próba mód a belépőképernyőről: a böngészőtárral indulunk.
   *
   * A tárolók háttere eddig ezen az úton BEÁLLÍTATLAN maradt (a `restore()`
   * csak akkor hívott `useIdbBackend`-et, ha mentett mappa sem volt) — a próba
   * módba lépő app minden repónál „nincs betöltve" hibát kapott.
   *
   * Ha már fájl-hátteren vagyunk (pl. csak a fiókfájl nem olvasható), azt NEM
   * cseréljük el: a betöltött adatot nem rejtjük egy üres böngészőtár mögé.
   */
  async function probaMode() {
    Auth.setProba(true);
    if (state.backendKind !== 'file') await useIdbBackend();
  }

  return {
    init,
    /** A mentett adatmappa, ami engedélyre vár – egyébként null. */
    pendingDir: () => (state.engedelyKell ? state.dirHandle : null),
    applyRole,
    mutat,
    nezetAllapot: () => ({ nezet: state.lejaro && state.nezet !== 'kilepett' ? 'lejaro' : state.nezet }),
    grantAccess,
    probaMode,
    valasztMappa,
    vanAdat,
    useDataDir,
    _hatterek: hatterek, _atkoltoztet: atkoltoztet,
  };
})();
