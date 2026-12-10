'use strict';

/**
 * Beállítások fül – jelenleg a séma-szerkesztő.
 *
 * Itt válik kézzelfoghatóvá, hogy a séma adat és nem kód: mező felvehető,
 * átnevezhető, törölhető, enum-érték bővíthető – mindez kódmódosítás nélkül.
 * A veszélyes műveleteket védőkorlátok kísérik, mert enélkül a szabad
 * szerkeszthetőség adatvesztéssé válna.
 */
const SettingsModule = (() => {

  let container = null;
  let szakasz = null;   // a kiválasztott szakasz címe (D8: bal szakaszlista)

  function init(el) {
    container = el;
    render();
    SchemaStore.onChange(() => {
      if (!Auth.can('settings.schema')) return;
      renderFieldList();
      renderDictionary();
    });
    // A csapatok a Nyilvántartásban is változnak: fülváltáskor csak ez a kártya
    // rajzolódik újra — az egész fül a mentetlen szótár-szerkesztést is vinné.
    window.addEventListener('docgenTabActivated', e => {
      if (e.detail !== 'settings') return;
      frissitVezetoKartya();
      // Máshonnan kért szakasz (pl. Nyilvántartás › Adatmappa és kivonat…)
      const kert = Settings.getUser('beall_szakasz', '');
      if (svCimek.includes(kert)) szakasz = kert;
      szakaszMutat();
    });
  }

  function frissitVezetoKartya() {
    const box = document.getElementById('sv-leaders');
    if (!box || !Auth.can('leaders.manage')) return;
    box.innerHTML = vezetoKartya();
    bindVezetoKartya();
    szakaszMutat();   // az új kártya is a kiválasztás szerint rejtett/látszik
  }

  // ── Váz ────────────────────────────────────────────────────────────────────

  function render() {
    // Újrarajzolás (jog, fiók, nézetváltás) után marad a görgetés, a nyitott
    // szakasz, a fókusz és a mentetlen szótár — eddig a lap a tetejére ugrott (átnézés 20.)
    const regiTa = document.getElementById('sv-dict');
    const szotar = regiTa && regiTa.dataset.alap !== undefined && regiTa.value !== regiTa.dataset.alap ? regiTa.value : null;
    const gorget = container.querySelector('.cv-akta')?.scrollTop || 0;
    const nyitva = !!container.querySelector('.sv-split.open');
    const fokusz = fokuszJegy(container);
    // A séma és a szótár rendszerszintű: csak admin. Az EH elérhetőség viszont
    // napi munkaeszköz, azt az ügyintéző is állítja (TERV-fiokok.md 3.).
    const sema = Auth.can('settings.schema');
    container.innerHTML = `
      <div class="cv-split sv-split">
        <div class="cv-lcol"><div class="cv-lista" id="sv-lista" role="listbox" tabindex="0" aria-label="Beállítások szakaszai"></div></div>
        <div class="cv-akta"><div class="akta sv-akta">
          <button type="button" class="ib akta-back" id="sv-back"><svg class="i"><use href="#i-back"/></svg>Szakaszok</button>
          ${sema ? szintKartya() : ''}
          ${sema ? fiokKartya() : ''}
          ${Auth.can('leaders.manage') ? `<div id="sv-leaders">${vezetoKartya()}</div>` : ''}
          ${sema ? naploKartya() : ''}
          ${!sema ? '' : `
          <div class="ws-card">
            <div class="ws-card-header">
              <span class="ws-card-title">Adatmezők</span>
              <span id="sv-schema-info" class="rg-count"></span>
            </div>
            <div class="ws-card-body">
              <p class="sv-intro">
                Az adatkör itt bővíthető és módosítható. A mezők sorrendje egyben
                az xlsx-export oszlopsorrendje is.
              </p>
              <div class="sv-toolbar">
                <button class="btn btn-primary btn-sm" id="sv-add">Új mező</button>
                <label class="btn btn-ghost btn-sm sv-file-btn">
                  Séma összevetése adatbekérővel…
                  <input type="file" id="sv-xlsx" accept=".xlsx,.xlsm" hidden>
                </label>
                <span id="sv-problems" class="sv-problems"></span>
              </div>
              <div id="sv-fields"></div>
            </div>
          </div>

          <div class="ws-card">
            <div class="ws-card-header">
              <span class="ws-card-title">Szótár</span>
              <span id="sv-dict-info" class="rg-count"></span>
              <span id="sv-dict-problems" class="sv-problems"></span>
            </div>
            <div class="ws-card-body">
              <p class="sv-intro">
                Ez a szótár <b>globális</b>: minden <b>szabad szöveges</b> mezőre
                egyszerre hat, és <b>az ÉRTÉK szövegére illeszkedik, nem mezőre</b>.
                Ezért nem kell (és nem is lehet) megadni benne, melyik mezőre vagy
                melyik jelölőre vonatkozik a pár — a „Serbia = Szerbia" mindenhol
                ugyanazt jelenti. A <b>választható (enum)</b> mezőket nem érinti:
                azoknak saját értéklistájuk van a sémában.
              </p>
              <p class="ef-hint">
                Soronként egy pár. Tabulátor és pontosvessző is elválasztó, így két
                Excel-oszlop közvetlenül beilleszthető.
                <b>A szoftver nem ismeri fel a nyelvet, csak a sorrendet nézi:</b>
                fordítva felvéve nem hibázik — felcseréli a két kimenetet.
                Az adat a nyilvántartásban bármelyik nyelven állhat, a párt mindkét
                oldalról megtalálja; a nyelvet a jelölő végződése választja
                (<code>{{mező}}</code> vagy <code>{{mező_hun}}</code> magyarul,
                <code>{{mező_en}}</code> vagy <code>{{mező_eng}}</code> angolul;
                a <code>_hu</code> is jó). Pár nélkül az érték változatlanul megy ki.
              </p>
              <p class="ef-hint">
                A szótár a közös adatmappába kerül (<code>docgen-config.json</code>). Ha
                közben más ablakban vagy gépen is mentettek párt, mentéskor az is
                megmarad. Próba módban csak ebben a böngészőben tárolódik.
              </p>
              <div class="sv-dict-head">
                <span>← BAL OLDAL: ANGOL</span>
                <span>JOBB OLDAL: MAGYAR →</span>
              </div>
              <textarea id="sv-dict" class="field-input sv-dict" rows="12" spellcheck="false"
                        placeholder="Serbia = Szerbia&#10;Ukraine = Ukrajna&#10;welder = hegesztő"></textarea>
              <div id="sv-dict-preview" class="sv-dict-preview"></div>
              <div class="sv-toolbar">
                <button class="btn btn-primary btn-sm" id="sv-dict-save">Szótár mentése</button>
                <button class="btn btn-ghost btn-sm" id="sv-dict-scan">Hiányzó párok keresése…</button>
                <span id="sv-dict-state" class="sv-problems"></span>
              </div>
            </div>
          </div>
          `}

          ${Auth.can('settings.ehcontact') ? ehKapcsolatKartya() : ''}

          ${sema ? HosszabbitasModule.beallitasKartya() : ''}

          ${adatmappaKartya()}

          ${verzioKartya()}
        </div></div>
      </div>`;

    // A kártyák szintenként eltűnhetnek — ezért minden kötés előtt ellenőrzünk.
    const on = (id, ev, fn) => {
      const e = document.getElementById(id);
      if (e) e.addEventListener(ev, fn);
    };
    on('sv-add', 'click', () => openFieldDialog(null));
    on('sv-xlsx', 'change', onXlsxPicked);
    on('sv-dict-save', 'click', saveDictionary);
    on('sv-dict-scan', 'click', showMissingPairs);
    on('sv-eh-save', 'click', mentEhKapcsolat);
    on('sv-back', 'click', () => { container.querySelector('.sv-split').classList.remove('open'); container.querySelector('#sv-lista').focus(); });
    on('sv-adat-mappa', 'click', () => RegistryModule.valasztMappaUj());
    on('sv-adat-kivonat', 'click', () => RegistryModule.kivonatKiir());
    // A kurzor helye kattintásra és nyilazásra is változik, nem csak gépelésre
    ['input', 'click', 'keyup'].forEach(ev => on('sv-dict', ev, renderDictPreview));
    if (Auth.can('leaders.manage')) bindVezetoKartya();
    if (sema) {
      renderFieldList();
      renderDictionary();
      bindSzintKartya();
      bindFiokKartya();
      HosszabbitasModule.bindBeallitas();
    }
    szakaszNav();
    container.querySelector('.sv-split').classList.toggle('open', nyitva);
    container.querySelector('.cv-akta').scrollTop = gorget;
    const ta = document.getElementById('sv-dict');
    if (ta && szotar !== null) { ta.value = szotar; renderDictPreview(); }
    fokusz();
  }

  /**
   * Szakaszlista (D8): bal oldalon a kártyák címei, jobbra mindig egy szakasz.
   * A váltás nem rajzol újra — a mentetlen szótár-szerkesztés így megmarad.
   */
  let svCimek = [];
  function szakaszNav() {
    const kartyak = () => [...container.querySelectorAll('.sv-akta .ws-card')];
    svCimek = kartyak().map((k, i) => ((k.querySelector('.ws-card-title') || {}).textContent || `Szakasz ${i + 1}`).trim());
    const lst = container.querySelector('#sv-lista');
    if (!svCimek.includes(szakasz)) szakasz = Settings.getUser('beall_szakasz', '');
    if (!svCimek.includes(szakasz)) szakasz = svCimek[0] || null;
    lst.innerHTML = listaSorokHtml(svCimek.map((c, i) => ({ id: String(i), t: c, r: '', s: '' })), new Set([String(svCimek.indexOf(szakasz))]));
    listaKezel(lst, id => {
      szakasz = svCimek[+id];
      Settings.setUser('beall_szakasz', szakasz);
      container.querySelector('.sv-split').classList.add('open');
      szakaszMutat();
      container.querySelector('.cv-akta').scrollTop = 0;
    });
    szakaszMutat();
  }

  /** A kiválasztott szakasz látszik, a többi rejtve (a kötéseik élnek). */
  function szakaszMutat() {
    const i = svCimek.indexOf(szakasz);
    container.querySelectorAll('.sv-akta .ws-card').forEach((k, j) => { k.hidden = j !== i; });
    const lst = container.querySelector('#sv-lista');
    lst.querySelectorAll('.row').forEach(r => r.setAttribute('aria-selected', String(r.dataset.sel === String(i))));
    lst.setAttribute('aria-activedescendant', `r-${i}`);
    eszkoztar('settings', { al: szakasz || '' });
  }

  /** Adatmappa (D8): az adatok helye, a kivonat és a számlálók — a Nyilvántartásból ide költözött. */
  function adatmappaKartya() {
    if (!Auth.can('registry.read')) return '';
    let a = {};
    try { a = RegistryModule.adatmappa(); } catch { a = {}; }
    const szam = fn => { try { return fn(); } catch { return '–'; } };
    const sor = (k, v) => `<div class="kv"><span class="lab">${k}</span><span class="v">${v}</span></div>`;
    return `
      <div class="ws-card">
        <div class="ws-card-header"><span class="ws-card-title">Adatmappa</span></div>
        <div class="ws-card-body">
          <div class="group">
            ${sor('Az adatok helye', a.kind === 'file' ? `<b>${escHtml(a.nev || '')}</b> mappa` : a.kind ? 'böngésző-tároló (nincs adatmappa)' : 'betöltés…')}
            ${sor('Aktív dolgozó', szam(() => EmployeeRepo.count()))}
            ${sor('Kilépett', szam(() => EmployeeRepo.count({ includeExited: true }) - EmployeeRepo.count()))}
            ${sor('Séma verzió', szam(() => SchemaStore.version()))}
          </div>
          <div class="sv-toolbar">
            ${Auth.can('settings.schema') || a.kind !== 'file' ? `<button class="btn btn-ghost btn-sm" id="sv-adat-mappa">${a.kind === 'file' ? 'Másik adatmappa…' : 'Adatmappa kiválasztása…'}</button>` : ''}
            ${Auth.can('registry.write') && a.kind === 'file' ? `<button class="btn btn-ghost btn-sm" id="sv-adat-kivonat"
              title="Vezetőnként egy szűkített fájl az ${escHtml(AllapotModule.KIVONAT_DIR)}\\ mappába: név, ügy, állás, határidő, következő lépés — személyes adat nélkül">Állapot-kivonat kiírása</button>` : ''}
          </div>
          ${Auth.can('registry.write') && a.kind === 'file' ? `<p class="ef-hint">Az állapot-kivonat vezetőnként egy szűkített fájl az
            <code>${escHtml(AllapotModule.KIVONAT_DIR)}\\</code> mappába — ezt kaphatja meg a műszakvezető.</p>` : ''}
        </div>
      </div>`;
  }

  // ── Szintek és jogosultságok (csak admin) ─────────────────────────────────
  /**
   * A jogosultsági mátrix szerkesztője.
   *
   * A szintek ADATOK, nem kód — ugyanaz az elv, mint a mezősémánál és az
   * ügytípusoknál: „ha a munkamegosztás megváltozik, szintet szerkesztünk, nem
   * kódot írunk". A műveletek listája viszont kódban van: mindegyik egy
   * ellenőrzési pont, amit a kód hív, tehát felületről nem lehet újat kitalálni.
   */
  function szintKartya() {
    if (!Auth.can('accounts.manage') || !Roles.loaded()) return '';
    const szintek = Roles.all();
    const muveletek = Roles.actions();
    const sajat = Auth.currentRole();

    // Ki használja melyik szintet — a törléshez és a figyelmeztetéshez
    let fiokok = [];
    try { fiokok = Auth.accounts(); } catch {}
    const hasznal = (k) => fiokok.filter(a => a.role === k).map(a => a.name);

    const fej = szintek.map(r => `
      <th style="text-align:center;min-width:92px">
        ${escHtml(r.label)}
        ${r.builtin ? '' : '<br><span class="rg-count">saját</span>'}
        <br><span class="rg-count">${hasznal(r.key).length} fiók</span>
      </th>`).join('');

    // Csoportok (A5c): a 20 művelet tagolva, a kód sorrendjét megtartva
    const CSOPORT = [['Nyilvántartás', /^registry\./], ['Iratok', /^docgen\./],
      ['Ügyek', /^(cases|transfers)\./], ['Hosszabbítás', /^renewals\./], ['Rendszer', /./]];
    const csoportja = m => CSOPORT.find(([, re]) => re.test(m.key))[0];
    const kulcsTartok = szintek.filter(r => r.can.includes(Roles.KEY_ACTION)).length;
    const kulcsZarva = (r, m) => m.key === Roles.KEY_ACTION && r.can.includes(m.key)
      && (kulcsTartok <= 1 || r.key === sajat);
    const sorok = CSOPORT.map(([cs]) => {
      const ms = muveletek.filter(m => csoportja(m) === cs);
      if (!ms.length) return '';
      return `<tr class="jog-csoport"><th colspan="${szintek.length + 1}" scope="rowgroup">${cs}</th></tr>`
        + ms.map(m => `
      <tr>
        <td title="${escHtml(m.hint)}">
          ${escHtml(m.label)}
          ${m.key === Roles.KEY_ACTION
            ? '<br><span class="sv-problems">kulcsjog — legalább egy szintnél maradnia kell</span>'
            : `<br><span class="rg-count">${escHtml(m.hint)}</span>`}
        </td>
        ${szintek.map(r => `
          <td style="text-align:center">
            <input type="checkbox" class="jog-cb"
                   data-role="${escHtml(r.key)}" data-act="${escHtml(m.key)}"
                   aria-label="${escHtml(r.label)} — ${escHtml(m.label)}"
                   ${r.can.includes(m.key) ? 'checked' : ''}
                   ${kulcsZarva(r, m) ? `disabled title="${r.key === sajat
                     ? 'A saját szintedtől nem veheted el: kizárnád magad.'
                     : 'Az utolsó szint, amelyik fiókokat kezel: legalább egynél maradnia kell.'}"` : ''}>
          </td>`).join('')}
      </tr>`).join('');
    }).join('');

    const muvOpts = muveletek.map(m =>
      `<label class="template-radio-item" style="font-size:12px">
         <input type="checkbox" class="uj-jog" value="${escHtml(m.key)}">
         ${escHtml(m.label)}
       </label>`).join('');

    return `
      <div class="ws-card">
        <div class="ws-card-header">
          <span class="ws-card-title">Szintek és jogosultságok</span>
          <span class="rg-count">${szintek.length} szint · ${muveletek.length} művelet</span>
        </div>
        <div class="ws-card-body">
          <p class="sv-intro">
            A szintek és a jogaik <b>adatok</b>, nem kód: itt szerkeszthetők, és a
            közös <code>docgen-config.json</code>-ban élnek — így minden gépen
            ugyanazok. A <b>műveletek</b> listája viszont a kódból jön: mindegyik
            egy ellenőrzési pont, amit a program hív, tehát újat innen nem lehet
            kitalálni (ahogy a sémánál sem lehet új mező<i>típust</i>).
            Minden változás <b>naplósort</b> kap: mikor, ki, mit adott vagy vett el.
          </p>
          <div style="overflow-x:auto">
            <table class="data-table">
              <thead><tr><th style="min-width:220px">Művelet</th>${fej}</tr></thead>
              <tbody>${sorok}</tbody>
            </table>
          </div>
          <div class="sv-toolbar" style="margin-top:8px">
            <span id="jog-state" class="sv-problems"></span>
          </div>

          <details style="margin-top:10px">
            <summary style="cursor:pointer;font-size:12px">Szint felvétele, átnevezése, törlése</summary>
            <div class="sv-form" style="margin-top:8px">
              <label class="ef-field">
                <span class="ef-label">Új szint neve</span>
                <input type="text" class="field-input" id="szint-nev" maxlength="40"
                       placeholder="pl. Bérszámfejtő">
              </label>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:4px 14px;margin:6px 0">${muvOpts}</div>
            <div class="sv-toolbar">
              <button class="btn btn-primary btn-sm" id="szint-add">Szint felvétele</button>
            </div>
            <table class="data-table" style="margin-top:8px">
              <thead><tr><th>Szint</th><th>Használja</th><th></th></tr></thead>
              <tbody>
                ${szintek.map(r => `
                  <tr>
                    <td>${escHtml(r.label)}${r.key === sajat ? ' <b>(a te szinted)</b>' : ''}</td>
                    <td>${hasznal(r.key).length
                          ? escHtml(hasznal(r.key).slice(0, 3).join(', '))
                            + (hasznal(r.key).length > 3 ? '…' : '')
                          : '<span class="rg-count">senki</span>'}</td>
                    <td style="white-space:nowrap">
                      <button class="btn btn-ghost btn-sm szint-ren" data-key="${escHtml(r.key)}">Átnevezés</button>
                      ${r.builtin ? `<button class="btn btn-ghost btn-sm szint-seed"
                          data-key="${escHtml(r.key)}"
                          title="Vissza a kiadás szerinti jogokra">Alapra</button>` : ''}
                      <button class="btn btn-ghost btn-sm szint-del" data-key="${escHtml(r.key)}">Törlés</button>
                    </td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </details>
        </div>
      </div>`;
  }

  function bindSzintKartya() {
    if (!Auth.can('accounts.manage') || !Roles.loaded()) return;
    const sajat = Auth.currentRole();
    const state = (m, hiba) => {
      const e = document.getElementById('jog-state');
      if (e) { e.textContent = m || ''; e.style.color = hiba ? 'var(--c-red)' : 'var(--c-green)'; }
    };
    const fut = async (fn, ok) => {
      try { await fn(); state(ok || '✓ Mentve'); render(); }
      catch (e) { state(e.message, true); render(); state(e.message, true); }
    };

    // A jog adása/elvétele visszavonható (3.3, D8): az állapotsorban 10 s-ig
    const jogValt = async (role, act, ertek, visszavonas = false) => {
      try {
        await Roles.setAction(role, act, ertek, { sajatRole: sajat });
        render();
        const cim = `${Roles.label(role)} — ${(Roles.actions().find(a => a.key === act) || {}).label || act}`;
        toast(`${visszavonas ? 'Visszavonva: ' : ''}${ertek ? 'Jog megadva' : 'Jog elvéve'}: ${cim}`, 'success',
          visszavonas ? {} : { ms: 10000, action: { label: 'Visszavonás', fn: () => jogValt(role, act, !ertek, true) } });
      } catch (e) { render(); toast(e.message, 'error'); }
    };
    document.querySelectorAll('.jog-cb').forEach(cb => {
      cb.addEventListener('change', () => jogValt(cb.dataset.role, cb.dataset.act, cb.checked));
    });
    document.querySelectorAll('.szint-ren').forEach(b => {
      b.addEventListener('click', () => promptDialog('A szint új neve:',
        Roles.label(b.dataset.key), (v) => fut(() => Roles.rename(b.dataset.key, v))));
    });
    document.querySelectorAll('.szint-seed').forEach(b => {
      b.addEventListener('click', () => {
        const most = (Roles.get(b.dataset.key) || { can: [] }).can;
        const seed = ((Roles.SEED.roles.find(r => r.key === b.dataset.key)) || { can: [] }).can;
        const nev = k => (Roles.actions().find(a => a.key === k) || {}).label || k;
        const kap = seed.filter(k => !most.includes(k)).map(nev);
        const veszit = most.filter(k => !seed.includes(k)).map(nev);
        if (!kap.length && !veszit.length) { toast('A szint már a kiadás szerinti jogokkal él.', ''); return; }
        megerosit(`Visszaállítod „${Roles.label(b.dataset.key)}” jogait a kiadás szerintire?`,
          `${kap.length ? `<p><b>Megkapja:</b> ${kap.map(escHtml).join(', ')}</p>` : ''}
           ${veszit.length ? `<p><b>Elveszíti:</b> ${veszit.map(escHtml).join(', ')}</p>` : ''}
           <p>A szint minden fiókjára azonnal érvényes, és naplózódik.</p>`,
          `Visszaállítás (${kap.length + veszit.length} változás)`,
          () => fut(() => Roles.resetToSeed(b.dataset.key), 'Visszaállítva a kiadás szerinti jogokra'));
      });
    });
    document.querySelectorAll('.szint-del').forEach(b => {
      b.addEventListener('click', () => {
        let usedBy = [];
        try { usedBy = Auth.accounts().filter(a => a.role === b.dataset.key).map(a => a.name); }
        catch {}
        megerosit(`Törlöd a(z) „${Roles.label(b.dataset.key)}” szintet?`,
          usedBy.length
            ? `<p>${usedBy.length} fiók használja (${usedBy.slice(0, 3).map(escHtml).join(', ')}${usedBy.length > 3 ? '…' : ''}) — előbb tedd át őket másik szintre.</p>`
            : '<p>A szintet egy fiók sem használja. A törlés naplózódik.</p>',
          'Szint törlése', () => fut(() => Roles.remove(b.dataset.key, { usedBy, sajatRole: sajat })));
      });
    });
    const add = document.getElementById('szint-add');
    if (add) add.addEventListener('click', () => {
      const label = document.getElementById('szint-nev').value.trim();
      const can = [...document.querySelectorAll('.uj-jog:checked')].map(x => x.value);
      fut(() => Roles.create({ label, can }));
    });
  }

  // ── Fiókok és szintek (csak admin) ────────────────────────────────────────
  /**
   * Fiókkezelés KIZÁRÓLAG itt, belépett adminnál.
   *
   * A BEVapp-ban a belépőképernyőn bárki hozzáadhat, átnevezhet és törölhet
   * fiókot — egy megtekintő egy kattintással admin fiókot csinál magának, és
   * ezzel bármelyik szint üres marad. Ezt szándékosan nem vettük át.
   */
  function fiokKartya() {
    if (!Auth.can('accounts.manage')) {
      // Próba módban nincs fiókfájl: ott ez csak a beállítottság látszatát adná.
      return Auth.isProba() ? `
        <div class="ws-card">
          <div class="ws-card-header"><span class="ws-card-title">Fiókok</span></div>
          <div class="ws-card-body">
            <p class="sv-intro">Próba módban nincs fiókkezelés: a fiókok a közös
              adatmappában élnek. Válassz adatmappát a Nyilvántartás fülön.</p>
          </div>
        </div>` : '';
    }
    const lista = Auth.accounts().slice()
      .sort((a, b) => a.name.localeCompare(b.name, 'hu'));
    // A szintlista a Roles-ból jön: a saját, felületen felvett szintek is
    // választhatók, kódváltozás nélkül.
    const opts = (sel) => Roles.all()
      .map(r => `<option value="${escHtml(r.key)}"${r.key === sel ? ' selected' : ''}>`
              + `${escHtml(r.label)}</option>`)
      .join('');

    // Figyelmeztetés: a vezetői fiók a „Közvetlen vezető" mezőn át kapja a
    // dolgozóit. Ha nincs egyetlen találat sem, a fiók egy üres listát látna —
    // ezt jobb itt megmutatni, mint a műszakvezetővel felderíttetni.
    let emps = [];
    try { emps = EmployeeRepo.all(); } catch {}
    const nincsDolgozo = (a) => Auth.isLeader(a) && emps.length && !csapatMeret(a.name);

    return `
      <div class="ws-card">
        <div class="ws-card-header">
          <span class="ws-card-title">Fiókok és szintek</span>
          <span class="rg-count">${lista.length} fiók</span>
        </div>
        <div class="ws-card-body">
          <p class="sv-intro">
            A fiókok a <b>közös adatmappában</b> élnek (<code>docgen-accounts.json</code>),
            így minden gépen ugyanaz a lista és ugyanaz a szint.
            A szintek a <b>felületet</b> szabályozzák: ki mit lát és mit tud
            elrontani. A fájlok védelme a megosztott meghajtó jogosultságain áll —
            aki a mappát eléri, a nyilvántartást közvetlenül is megnyithatja.
          </p>
          <table class="data-table">
            <thead><tr><th>Név</th><th>Szint</th><th></th></tr></thead>
            <tbody>
              ${lista.map(a => `
                <tr data-id="${escHtml(a.id)}">
                  <td>
                    ${escHtml(a.name)}
                    ${nincsDolgozo(a) ? '<br><span class="sv-problems">⚠ egyetlen dolgozó '
                      + '„Közvetlen vezető” mezője sem erre a névre szól — üres listát látna</span>' : ''}
                  </td>
                  <td>
                    <select class="field-input fk-role" data-id="${escHtml(a.id)}"
                            aria-label="${escHtml(a.name)} szintje">${opts(a.role)}</select>
                  </td>
                  <td style="white-space:nowrap">
                    <button class="btn btn-ghost btn-sm fk-ren"  data-id="${escHtml(a.id)}">Átnevezés</button>
                    <button class="btn btn-ghost btn-sm fk-pin"  data-id="${escHtml(a.id)}">Új PIN</button>
                    <button class="btn btn-ghost btn-sm fk-del"  data-id="${escHtml(a.id)}">Törlés</button>
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
          <div class="sv-form" style="margin-top:10px">
            <label class="ef-field">
              <span class="ef-label">Új fiók neve</span>
              <input type="text" class="field-input" id="fk-name" maxlength="40">
            </label>
            <label class="ef-field">
              <span class="ef-label">Szint</span>
              <select class="field-input" id="fk-new-role">${opts('ugyintezo')}</select>
            </label>
            <label class="ef-field">
              <span class="ef-label">PIN (${Auth.PIN_MIN}-${Auth.PIN_MAX} jegy)</span>
              <input type="password" class="field-input" id="fk-new-pin"
                     inputmode="numeric" maxlength="${Auth.PIN_MAX}">
            </label>
          </div>
          <div class="sv-toolbar">
            <button class="btn btn-primary btn-sm" id="fk-add">Fiók felvétele</button>
            <span id="fk-state" class="sv-problems"></span>
          </div>
        </div>
      </div>`;
  }

  function bindFiokKartya() {
    if (!Auth.can('accounts.manage')) return;
    const state = (m, hiba) => {
      const e = document.getElementById('fk-state');
      if (e) { e.textContent = m || ''; e.style.color = hiba ? 'var(--c-red)' : ''; }
    };
    const ujra = () => { render(); };

    const fut = async (fn) => {
      try { await fn(); toast('✓ Mentve', 'success'); ujra(); }
      catch (e) { state(e.message, true); }
    };

    document.querySelectorAll('.fk-role').forEach(sel => {
      sel.addEventListener('change', () => {
        const a = Auth.get(sel.dataset.id);
        const n = a && Auth.isLeader(a) && !Auth.isLeader({ role: sel.value })
          ? csapatMeret(a.name) : 0;
        // Jogot ad a váltás? Akkor megerősítés a kapott jogok listájával (A5c)
        const regiJog = (Roles.get(a && a.role) || { can: [] }).can;
        const ujJog = ((Roles.get(sel.value) || { can: [] }).can).filter(k => !regiJog.includes(k))
          .map(k => (Roles.actions().find(x => x.key === k) || {}).label || k);
        if (!n && ujJog.length) {
          megerosit(`${a.name} szintje: ${Roles.label(sel.value)}?`,
            `<p><b>Új jogai:</b> ${ujJog.map(escHtml).join(', ')}.</p>`,
            'Szintváltás', () => fut(() => Auth.setRole(sel.dataset.id, sel.value)), ujra);
          return;
        }
        if (!n) { fut(() => Auth.setRole(sel.dataset.id, sel.value)); return; }
        // Árva dolgozók (10.3 V7): a nem vezetői szint nem látja a csapatát.
        megerosit('Szintváltás',
          `<b>${escHtml(a.name)}</b> új szintje nem vezetői: <b>${n} dolgozó</b>
           ügyállását többé nem látja. A dolgozók mezőjében a neve megmarad, de
           vezetőként nem lesz választható.`,
          'Szintváltás', () => fut(() => Auth.setRole(sel.dataset.id, sel.value)), ujra);
      });
    });
    document.querySelectorAll('.fk-ren').forEach(b => {
      b.addEventListener('click', () => {
        const a = Auth.get(b.dataset.id);
        if (!a) return;
        promptDialog('A fiók új neve:', a.name, (v) => {
          const regi = a.name;
          let n = 0;
          try { n = Leaders.cascadeCount(regi); } catch { n = 0; }
          // A dolgozók mezője a vezető NEVÉT hordozza: átnevezéskor követi (10.2).
          const atnevez = () => fut(async () => {
            const r = await Auth.rename(b.dataset.id, v);
            const c = Leaders.renameCascade(regi, r.name);
            if (c.hibak.length) toast(`${c.hibak.length} dolgozónál nem sikerült: ${c.hibak[0].uzenet}`, 'warn');
          });
          if (!n || Auth.fold(regi) === Auth.fold(v)) { atnevez(); return; }
          megerosit('Átnevezés',
            `<b>${n} dolgozó</b> „Közvetlen vezető” / „K2” mezője is átíródik
             <b>${escHtml(regi)}</b> → <b>${escHtml(v)}</b> (a kilépetteké is). A
             változás a dolgozók előzményeiben megjelenik.`,
            'Átnevezés', atnevez);
        });
      });
    });
    document.querySelectorAll('.fk-pin').forEach(b => {
      b.addEventListener('click', () => {
        promptDialog(`Új PIN (${Auth.PIN_MIN}-${Auth.PIN_MAX} jegy):`, '', (v) =>
          fut(() => Auth.setPin(b.dataset.id, v)), { tipus: 'password' });
      });
    });
    document.querySelectorAll('.fk-del').forEach(b => {
      b.addEventListener('click', () => {
        const a = Auth.get(b.dataset.id);
        if (!a) return;
        const n = Auth.isLeader(a) ? csapatMeret(a.name) : 0;
        showDialog({
          title: 'Fiók törlése',
          body: `<p>Törlöd ezt a fiókot: <b>${escHtml(a.name)}</b>?</p>
                 ${n ? `<p class="sv-problems">⚠ <b>${n} dolgozó</b> vezető nélkül marad:
                   a mezőjükben a név megmarad, de már nem fiók. A felettesi és
                   helyettesi kapcsolatai is megszűnnek.</p>` : ''}
                 <p class="login-note">A fiók naplóbejegyzései megmaradnak.</p>`,
          footer: `<button class="btn" id="fk-no">Mégse</button>
                   <button class="btn btn-danger" id="fk-yes">Törlés</button>`,
        });
        document.getElementById('fk-no').addEventListener('click', closeDialog);
        document.getElementById('fk-yes').addEventListener('click', () => {
          closeDialog();
          fut(() => Auth.remove(b.dataset.id));
        });
      });
    });
    const add = document.getElementById('fk-add');
    // Enter a név, a szint vagy a PIN mezőben = Fiók felvétele (D8)
    ['fk-name', 'fk-new-role', 'fk-new-pin'].forEach(id => document.getElementById(id)?.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); add?.click(); }
    }));
    if (add) add.addEventListener('click', () => {
      const name = document.getElementById('fk-name').value.trim();
      const role = document.getElementById('fk-new-role').value;
      const pin  = document.getElementById('fk-new-pin').value;
      fut(() => Auth.create({ name, role, pin }));
    });
  }

  /** Hány dolgozó tartozik ehhez a vezetőnévhez (aktív, vagy a kilépettekkel). */
  function csapatMeret(nev, includeExited = false) {
    try { return Leaders.teamOf(nev, { includeExited }).length; } catch { return 0; }
  }

  function megerosit(cim, torzs, gomb, onOk, onCancel = null) {
    showDialog({
      title: cim,
      body: `<p style="font-size:13px">${torzs}</p>`,
      footer: `<button class="btn" id="mg-no">Mégse</button>
               <button class="btn btn-primary" id="mg-yes">${escHtml(gomb)}</button>`,
    });
    document.getElementById('mg-no').addEventListener('click', () => {
      closeDialog();
      if (onCancel) onCancel();
    });
    document.getElementById('mg-yes').addEventListener('click', () => { closeDialog(); onOk(); });
  }

  // ── Vezetők és csapatok (TERV-fiokok.md 10.3) ─────────────────────────────
  /**
   * A vezetői kapcsolatok egy helyen: ki kinek a felettese, ki helyettesít, és
   * a csapat összeállítása a vezető felől. A dolgozó felől ugyanez a
   * Nyilvántartás tömeges „Közvetlen vezető…" műveletével megy.
   */
  function vezetoKartya() {
    const vezetok = Auth.accounts().filter(Auth.isLeader)
      .sort((a, b) => a.name.localeCompare(b.name, 'hu'));
    let mezoIrhato = false;
    try { mezoIrhato = Auth.canWriteGroup(SchemaStore.field(Leaders.FIELD).group); } catch {}
    let arvak = 0;
    try { arvak = Leaders.orphans().length; } catch {}

    const felettesOpts = (a) => `<option value="">—</option>` + vezetok
      .filter(x => x.id !== a.id)
      .map(x => `<option value="${escHtml(x.id)}"${x.id === a.supervisorId ? ' selected' : ''}>`
              + `${escHtml(x.name)}</option>`).join('');

    return `
      <div class="ws-card">
        <div class="ws-card-header">
          <span class="ws-card-title">Vezetők és csapatok</span>
          <span class="rg-count">${vezetok.length} vezető${arvak ? ` · ${arvak} dolgozó vezető nélkül` : ''}</span>
        </div>
        <div class="ws-card-body">
          <p class="sv-intro">
            Vezetői fiók az, amelyik csak a saját dolgozói ügyállását látja (pl. „Vezető”,
            korábban „Csak megtekintő”). Ugyanezek közül választható a dolgozó <b>K2</b>-je
            is, aki a hosszabbításról dönt. A <b>felettes</b> a beosztott vezetők teljes ágát is látja; a
            <b>helyettes</b> a megadott időszakban a helyettesített vezetőét. A dolgozók
            felől ugyanez: Nyilvántartás → sorok kijelölése → <b>Közvetlen vezető…</b>
          </p>
          ${vezetok.length ? `
          <table class="data-table ld-table">
            <thead><tr><th>Vezető</th><th>Dolgozók</th><th>Felettes</th><th>Helyettesítés</th><th></th></tr></thead>
            <tbody>
              ${vezetok.map(a => `
                <tr>
                  <td>${escHtml(a.name)}</td>
                  <td>${csapatMeret(a.name)}</td>
                  <td><select class="field-input ld-sup" data-id="${escHtml(a.id)}">${felettesOpts(a)}</select></td>
                  <td>${LeadersUI.deputyListHtml(a)}</td>
                  <td style="white-space:nowrap">
                    <button class="btn btn-ghost btn-sm ld-team" data-id="${escHtml(a.id)}"
                      ${mezoIrhato ? '' : 'disabled title="A „Közvetlen vezető” mezőt a mostani szinttel nem írhatod."'}>Dolgozók…</button>
                    <button class="btn btn-ghost btn-sm ld-dep" data-id="${escHtml(a.id)}">Helyettes…</button>
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>` : `<p class="sv-intro">Még nincs vezetői fiók.</p>`}
          <span id="ld-state" class="sv-problems"></span>
        </div>
      </div>`;
  }

  function bindVezetoKartya() {
    const ujra = () => frissitVezetoKartya();
    const box = document.getElementById('sv-leaders');
    if (!box) return;
    box.querySelectorAll('.ld-sup').forEach(sel => sel.addEventListener('change', async () => {
      try {
        await Auth.setSupervisor(sel.dataset.id, sel.value || null);
        toast('✓ Mentve', 'success');
      } catch (e) {
        toast(e.message, 'error');
      }
      ujra();
    }));
    box.querySelectorAll('.ld-team').forEach(b => b.addEventListener('click',
      () => LeadersUI.openTeamPicker(b.dataset.id, ujra)));
    box.querySelectorAll('.ld-dep').forEach(b => b.addEventListener('click',
      () => LeadersUI.openDeputyDialog(b.dataset.id, ujra)));
    LeadersUI.bindDeputyDelete(box, ujra);
  }

  /** Egyszerű beviteli párbeszéd — a fiókkezelés átnevezéséhez és PIN-jéhez. */
  function promptDialog(label, defaultVal, onOk, { tipus = 'text' } = {}) {
    showDialog({
      title: label,
      size: 'S',
      body: `<input id="pd-input" class="field-input" style="width:100%" type="${tipus}"
                    ${tipus === 'password' ? 'inputmode="numeric" autocomplete="new-password"' : ''}
                    aria-label="${escHtml(label)}"
                    value="${escHtml(defaultVal || '')}" maxlength="40">`,
      footer: `<button class="btn" id="pd-cancel">Mégse</button>
               <button class="btn btn-primary" id="pd-ok">Mentés</button>`,
    });
    const inp = document.getElementById('pd-input');
    inp.focus(); inp.select();
    const ok = () => { const v = inp.value.trim(); closeDialog(); if (v) onOk(v); };
    document.getElementById('pd-ok').addEventListener('click', ok);
    document.getElementById('pd-cancel').addEventListener('click', closeDialog);
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') ok();
      if (e.key === 'Escape') closeDialog();
    });
  }

  // ── Jogosultsági napló (csak admin) ───────────────────────────────────────
  /**
   * A jogosultság adásának és vételének tartós nyoma.
   *
   * A `BevLogger` csak memóriában él, az ablak bezárásával elvész — egy
   * jogosultság-változásnál ez kevés: a „ki adta ezt a jogot és mikor?" kérdésre
   * nem lenne válasz. Ezért a fiókfájl `audit` tömbjébe írunk, csak hozzáfűzve.
   */
  const AUDIT_LABEL = {
    JOG_ADAS:         'jog megadva',
    JOG_VETEL:        'jog elvéve',
    JOG_UJ_MUVELET:   'új művelet a kiadásból',
    SZINT_UJ:         'szint felvéve',
    SZINT_ATNEVEZES:  'szint átnevezve',
    SZINT_TORLES:     'szint törölve',
    SZINT_ALAPRA:     'szint visszaállítva alapra',
    FIOK_UJ:          'fiók felvéve',
    FIOK_SZINT:       'fiók szintje módosult',
    FIOK_ATNEVEZES:   'fiók átnevezve',
    FIOK_PIN:         'PIN csere',
    FIOK_TORLES:      'fiók törölve',
    VEZETO_FELETTES:  'felettes módosult',
    VEZETO_HELYETTES: 'helyettesítés felvéve',
    VEZETO_HELYETTES_TORLES: 'helyettesítés törölve',
  };

  function naploKartya() {
    if (!Auth.can('accounts.manage')) return '';
    let sorok = [];
    try { sorok = Auth.auditLog({ limit: 100 }); } catch {}
    if (!sorok.length) {
      return `
        <div class="ws-card">
          <div class="ws-card-header"><span class="ws-card-title">Jogosultsági napló</span></div>
          <div class="ws-card-body">
            <p class="sv-intro">Még nincs bejegyzés. Minden szint- és
              fiókváltozás ide kerül, a közös fiókfájlba.</p>
          </div>
        </div>`;
    }
    const cel = (r) => [r.target, r.role && Roles.label(r.role), r.muvelet, r.muveletek,
                        r.deputy && `helyettes: ${r.deputy}`,
                        r.from && `← ${r.from}`, r.to && `→ ${r.to}`]
      .filter(Boolean).join(' · ');
    return `
      <div class="ws-card">
        <div class="ws-card-header">
          <span class="ws-card-title">Jogosultsági napló</span>
          <span class="rg-count">${sorok.length} bejegyzés (legfrissebb elöl)</span>
        </div>
        <div class="ws-card-body">
          <p class="sv-intro">
            Minden jogosultság-változás nyomot hagy a közös fiókfájlban.
            <b>Ez nem kriptográfiai bizonyíték</b>: aki a fájlhoz hozzáfér,
            átírhatja — jóhiszemű használat melletti visszakövetésre szolgál.
          </p>
          <div style="max-height:260px;overflow-y:auto">
            <table class="data-table">
              <thead><tr><th>Mikor</th><th>Ki</th><th>Mi történt</th><th>Mire</th></tr></thead>
              <tbody>
                ${sorok.map(r => `
                  <tr>
                    <td style="white-space:nowrap">${escHtml(String(r.at || '').replace('T', ' ').slice(0, 19))}</td>
                    <td>${escHtml(r.user || '')}</td>
                    <td>${escHtml(AUDIT_LABEL[r.action] || r.action || '')}</td>
                    <td>${escHtml(cel(r))}</td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;
  }

  // ── Enter Hungary: okmány átvétele ─────────────────────────────────────────

  /**
   * Az EH „Az okmány átvétele" panelján az ÜGYINTÉZŐ elérhetősége megy fel,
   * nem a munkavállalóé — ezért nem a nyilvántartásból jön, hanem innen, egy
   * helyről. Az Ügyek fül kitöltés-segédje ezt az értéket teszi másolhatóvá.
   */
  function ehKapcsolatKartya() {
    const c = Settings.ehContact();
    return `
      <div class="ws-card">
        <div class="ws-card-header">
          <span class="ws-card-title">Enter Hungary — okmány átvétele</span>
        </div>
        <div class="ws-card-body">
          <p class="sv-intro">
            Az EH „Az okmány átvétele" panelján minden kérelemnél ez az e-mail cím
            és telefonszám megy fel: az ügyintézőé, nem a munkavállalóé. Az Ügyek
            fül kitöltés-segédje innen veszi a másolható értéket.
          </p>
          <div class="sv-form">
            <label class="ef-field">
              <span class="ef-label">E-mail cím</span>
              <input type="text" class="field-input" id="sv-eh-email" value="${escHtml(c.email)}">
            </label>
            <label class="ef-field">
              <span class="ef-label">Telefonszám</span>
              <input type="text" class="field-input" id="sv-eh-tel" value="${escHtml(c.telefon)}">
            </label>
          </div>
          <div class="sv-toolbar">
            <button class="btn btn-primary btn-sm" id="sv-eh-save">Elérhetőség mentése</button>
          </div>
        </div>
      </div>`;
  }

  function mentEhKapcsolat() {
    Settings.setEhContact({
      email:   document.getElementById('sv-eh-email').value,
      telefon: document.getElementById('sv-eh-tel').value,
    });
    toast('✓ Elérhetőség mentve', 'success');
  }

  /**
   * Verzió-kártya. Ha valaki azt mondja, hogy „nálam másképp működik", itt
   * derül ki egy pillanat alatt, hogy melyik kódot futtatja.
   *
   * Az app a használat helyén egy izolált gépen, hálózat nélkül fut – ezért
   * itt nincs link és nincs git-fogalom: a szám és a dátum önmagában elég
   * ahhoz, hogy a fejlesztői oldalon egyértelmű legyen, melyik kiadásról van
   * szó. A visszakeresést a repóban a `v<szám>` tag adja.
   */
  function verzioKartya() {
    const v = window.APP_VERZIO;
    if (!v) return '';
    return `
      <div class="ws-card">
        <div class="ws-card-header">
          <span class="ws-card-title">Verzió</span>
          <span class="rg-count">${escHtml(v.datum)}</span>
        </div>
        <div class="ws-card-body">
          <p class="sv-intro">
            Ez a gép a <b>${escHtml(v.verzio)}</b> verziót futtatja,
            kiadva ${escHtml(v.datum)}.
          </p>
          <p class="ef-hint">
            Hibajelentésnél add meg ezt a számot – ebből derül ki, hogy a
            hiba a jelenlegi kiadásban van-e, vagy egy régebbi másolatban.
          </p>
        </div>
      </div>`;
  }

  // ── Szótár ─────────────────────────────────────────────────────────────────

  /** @param {boolean} [eros]  a saját mentés után: a mentetlen szerkesztést is felülírja */
  function renderDictionary(eros = false) {
    const ta = document.getElementById('sv-dict');
    if (!ta || !schemaReady()) return;
    const parok = SchemaStore.dictionary();
    const szoveg = parok.map(e => `${e.en} = ${e.hu}`).join('\n');
    // Más szakasz mentése ne vigye el a mentetlen szótár-szerkesztést (átnézés 20.)
    if (eros || ta.dataset.alap === undefined || ta.value === ta.dataset.alap) ta.value = szoveg;
    ta.dataset.alap = szoveg;
    const info = document.getElementById('sv-dict-info');
    if (info) info.textContent = `${parok.length} pár`;

    // Ugyanaz a figyelmeztetés-csatorna, mint a Séma kártyán
    const gondok = SchemaStore.validateDictionary(parok);
    const pEl = document.getElementById('sv-dict-problems');
    if (pEl) {
      pEl.textContent = gondok.length ? `${gondok.length} ellentmondás` : '';
      pEl.title = gondok.join('\n');
    }
    renderDictPreview();
  }

  /**
   * Élő előnézet a kurzor alatti sorra: mit fog adni a két jelölő.
   *
   * Ez erősebb minden súgószövegnél, mert MEGMUTATJA a sorrend következményét
   * ahelyett, hogy leírná – és logika sem kell hozzá: a két oldal maga az
   * eredmény.
   */
  function renderDictPreview() {
    const ta  = document.getElementById('sv-dict');
    const box = document.getElementById('sv-dict-preview');
    if (!ta || !box) return;

    const sorok = ta.value.split(/\r?\n/);
    const i     = ta.value.slice(0, ta.selectionStart || 0).split(/\r?\n/).length - 1;
    const sor   = (sorok[i] || '').trim() || (sorok.find(s => s.trim()) || '').trim();
    const m     = sor ? /^([^=\t;]+)[=\t;](.*)$/.exec(sor) : null;

    if (!m || !m[1].trim() || !m[2].trim()) { box.innerHTML = ''; box.title = ''; return; }
    box.title = 'A kurzor alatti sor eredménye';
    box.innerHTML = `
      <div><code>{{mező}}</code> · <code>{{mező_hun}}</code> → <b>${escHtml(m[2].trim())}</b></div>
      <div><code>{{mező_en}}</code> · <code>{{mező_eng}}</code> → <b>${escHtml(m[1].trim())}</b></div>`;
  }

  /** „Serbia = Szerbia", „Serbia<TAB>Szerbia" és „Serbia;Szerbia" is jó. */
  function parseDictionary(text) {
    const parok = [];
    const hibas = [];
    text.split(/\r?\n/).forEach((sor, i) => {
      if (!sor.trim()) return;
      const m = /^([^=\t;]+)[=\t;](.*)$/.exec(sor);
      const en = m ? m[1].trim() : '';
      const hu = m ? m[2].trim() : '';
      if (!en || !hu) { hibas.push(i + 1); return; }
      parok.push({ en, hu });
    });
    return { parok, hibas };
  }

  async function saveDictionary() {
    if (!schemaReady()) { toast('A séma még nem töltődött be.', 'error'); return; }
    const { parok, hibas } = parseDictionary(document.getElementById('sv-dict').value);
    const allapot = document.getElementById('sv-dict-state');

    if (hibas.length) {
      allapot.textContent = `${hibas.length} értelmezhetetlen sor (${hibas.slice(0, 5).join(', ')}${hibas.length > 5 ? '…' : ''}) – nem mentettem`;
      return;
    }

    const sajat = SchemaStore.setDictionary(parok).length;
    // Megvárjuk: eddig a mentés hibája némán elveszett, a „mentve” üzenet pedig
    // akkor is megjelent — újraindítás után a párok nem voltak sehol.
    try {
      await SchemaStore.save();
    } catch (e) {
      allapot.textContent = 'A mentés NEM sikerült: ' + e.message;
      toast('A szótár mentése nem sikerült: ' + e.message, 'error');
      return;
    }
    const mentett = SchemaStore.dictionary();
    const eldobott = parok.length - sajat;
    const atvett = mentett.length - sajat;
    allapot.textContent = [
      eldobott ? `${eldobott} ismétlődő angol alak kimaradt` : '',
      atvett ? `${atvett} pár közben máshol (más ablakban/gépen) került be — megtartva` : '',
    ].filter(Boolean).join(' · ');
    renderDictionary(true);
    toast(`Szótár mentve – ${mentett.length} pár`, 'success');

    // A mentés sikerült, de lehet benne ellentmondás – erről külön szólunk,
    // mert némán rossz oldalt adna vissza (pl. fordítva felvitt pár)
    const gondok = SchemaStore.validateDictionary(mentett);
    if (gondok.length) toast(`${gondok.length} ellentmondás a szótárban – nézd meg a kártya fejlécét`, 'warn');
  }

  /**
   * „Hiányzó párok keresése": az összes rekord összes SZABAD SZÖVEGES mezőjén
   * végigmegy, és kigyűjti azokat az értékeket, amikhez nincs szótári pár.
   *
   * MEZŐNKÉNT csoportosítva, mert a szkennelés a személyneveket, utcaneveket és
   * irányítószámokat is „hiányzó fordításnak" látja – azok is `text` mezők.
   * Csoportosítva a `locality` blokk egy pillanat átugrani, a `position` blokkot
   * meg végigcsinálni; mezőnkénti konfiguráció (és új sémafogalom) nélkül.
   */
  function showMissingPairs() {
    if (!schemaReady()) { toast('A séma még nem töltődött be.', 'error'); return; }
    let emps;
    try { emps = EmployeeRepo.all({ includeExited: true }); }
    catch {
      toast('A nyilvántartás még nincs betöltve. Nyisd meg egyszer a Nyilvántartás fület.', 'error');
      return;
    }

    const blokkok = [];
    for (const f of SchemaStore.fields().filter(x => x.type === 'text')) {
      const db = new Map();                       // normalizált alak → { ertek, n }
      for (const e of emps) {
        const s = String((e.fields && e.fields[f.key]) ?? '').trim();
        if (!s || SchemaStore.translate(s, 'en') !== null) continue;
        const k = ValueCodec.normalize(s);
        const v = db.get(k);
        if (v) v.n++; else db.set(k, { ertek: s, n: 1 });
      }
      if (db.size) blokkok.push({ f, ertekek: [...db.values()].sort((a, b) => b.n - a.n) });
    }

    const szoveg = blokkok.map(b =>
      `# ${b.f.label.hu} (${b.f.key}) — ${b.ertekek.length} érték\n` +
      b.ertekek.map(v => `${v.ertek} = ${v.ertek}`).join('\n')
    ).join('\n\n');

    const osszes = blokkok.reduce((n, b) => n + b.ertekek.length, 0);

    showDialog({
      title: `Hiányzó szótári párok — ${osszes} érték ${blokkok.length} mezőben`,
      body: osszes ? `
        <p class="ef-hint" style="margin-top:0">
          Ezekhez az értékekhez nincs szótári pár, tehát angol alakot kérő jelölőn
          <b>változatlanul</b> mennek ki. <b>Mindkét oldalra az eredeti érték került</b> —
          írd át azt az oldalt, amelyik a másik nyelv: <b>balra angol, jobbra magyar</b>.
          A <code>#</code> kezdetű sorok csak tájékoztatók, ne másold be őket.
        </p>
        <p class="ef-hint">
          A listában a személynevek, utcanevek és számok is megjelennek — azok is
          szabad szöveges mezők. A nem fordítandó mezőblokkokat egyszerűen hagyd ki.
        </p>
        <textarea class="field-input sv-dict" rows="14" spellcheck="false" readonly
                  id="sv-scan-out">${escHtml(szoveg)}</textarea>`
        : `<p class="ef-hint" style="margin:0">
             Minden szabad szöveges értékhez van szótári pár. Nincs teendő.
           </p>`,
      footer: `
        ${osszes ? `<button class="btn btn-primary btn-sm" id="sv-scan-copy">Másolás vágólapra</button>` : ''}
        <button class="btn btn-ghost btn-sm" data-zar>Bezárás</button>`,
    });

    const copyBtn = document.getElementById('sv-scan-copy');
    if (copyBtn) copyBtn.addEventListener('click', () => copyText(szoveg));
  }

  // A `copyText` a js/utils.js-ben él – az EH-panel is használja.

  function schemaReady() {
    try { SchemaStore.get(); return true; } catch { return false; }
  }

  function renderFieldList() {
    const box = document.getElementById('sv-fields');
    if (!box) return;
    if (!schemaReady()) {
      box.innerHTML = bevEmptyState('A séma még nem töltődött be. Nyisd meg egyszer a Nyilvántartás fület.');
      return;
    }

    const info = document.getElementById('sv-schema-info');
    if (info) info.textContent = `${SchemaStore.storedFields().length} mező · séma v${SchemaStore.version()}`;

    const problems = SchemaStore.validateSchema();
    const pEl = document.getElementById('sv-problems');
    if (pEl) {
      pEl.textContent = problems.length ? `${problems.length} ellentmondás` : '';
      pEl.title = problems.join('\n');
    }

    const groups = SchemaStore.byGroup({ includeComputed: true });
    box.innerHTML = groups.map(g => `
      <section class="sv-group">
        <h4 class="sv-group-title">${escHtml(g.group.label)}</h4>
        <div class="sv-list">
          ${g.fields.map(renderFieldRow).join('')}
        </div>
      </section>`).join('');

    box.querySelectorAll('[data-copy]').forEach(b =>
      b.addEventListener('click', () => copyText(b.dataset.copy)));
    box.querySelectorAll('[data-edit]').forEach(b =>
      b.addEventListener('click', () => openFieldDialog(b.dataset.edit)));
    box.querySelectorAll('[data-up]').forEach(b =>
      b.addEventListener('click', () => moveField(b.dataset.up, -1)));
    box.querySelectorAll('[data-down]').forEach(b =>
      b.addEventListener('click', () => moveField(b.dataset.down, 1)));
  }

  /**
   * Melyik mezőtípusnál MI fordít. Ez a séma-lapon eddig sehol nem látszott,
   * pedig ez dönti el, hogy a szótárba felvett pár hat-e egyáltalán.
   */
  const FORDITAS = {
    text:     { rovid: 'szöveg → szótár',
                teljes: 'Szabad szöveg. Az angol alakot a globális szótár adja (Beállítások → Szótár).' },
    enum:     { rovid: 'választható → értéklista',
                teljes: 'Választható érték. A fordítás a mező SAJÁT értéklistájából jön, a szótár NEM hat rá.' },
    computed: { rovid: 'számított → szótár',
                teljes: 'Számított mező. A forrásmezőkből áll össze, a kimenet a szótáron megy át.' },
    date:     { rovid: 'dátum',  teljes: 'Dátum. Nem fordul, csak formázódik (1988.04.12.).' },
    number:   { rovid: 'szám',   teljes: 'Szám. Nem fordul.' },
  };

  /**
   * A mező kész dokumentum-jelölői, kattintásra másolható chipként.
   *
   * Az angol változat rövidítve (`+_en`) jelenik meg: kiírva a két teljes
   * jelölő új sorba törte a nevet, és 72 mezőnél ez megduplázta a lista
   * magasságát. A chip felirata így egyben a szabályt is tanítja, a teljes
   * alakot a tooltip és a vágólap adja. Ami nem fordul, annak nincs `_en`-je.
   */
  function fieldTags(f) {
    const alap = { copy: `{{${f.key}}}`, felirat: `{{${f.key}}}`, cim: 'Másolás vágólapra' };
    if (f.type === 'date' || f.type === 'number') return [alap];
    return [alap, { copy: `{{${f.key}_en}}`, felirat: '+_en',
                    cim: `{{${f.key}_en}} — másolás vágólapra` }];
  }

  /** A származtatási szabály forrásmezőjének magyar neve – a szerkesztő súgójához. */
  function forrasCimke(f) {
    const kulcs = ((f.computed || {}).from || [])[0] || '';
    const forras = kulcs ? SchemaStore.field(kulcs) : null;
    return forras ? forras.label.hu : kulcs;
  }

  function renderFieldRow(f) {
    const ford = FORDITAS[f.type] || { rovid: f.type, teljes: '' };

    const reszlet = f.type === 'enum'
      ? f.values.map(v => escHtml(v.hu)).join(' · ')
      : f.type === 'computed'
        ? f.computed.from.join(' + ')
        : '';

    return `
      <div class="sv-row">
        <span class="sv-row-label">
          ${escHtml(f.label.hu)}${f.required ? '<span class="ef-req">*</span>' : ''}
          ${fieldTags(f).map(t =>
            `<button type="button" class="sv-tag" data-copy="${escHtml(t.copy)}"
                     title="${escHtml(t.cim)}">${escHtml(t.felirat)}</button>`).join('')}
        </span>
        <span class="sv-type" title="${escHtml(ford.teljes)}">${escHtml(ford.rovid)}</span>
        <span class="sv-detail" title="${escHtml(reszlet)}">${escHtml(reszlet)}</span>
        <span class="sv-row-actions">
          <button class="sv-move" data-up="${escHtml(f.key)}" title="Előrébb">↑</button>
          <button class="sv-move" data-down="${escHtml(f.key)}" title="Hátrébb">↓</button>
          <button class="btn btn-ghost btn-sm" data-edit="${escHtml(f.key)}">Szerkesztés</button>
        </span>
      </div>`;
  }

  function moveField(key, dir) {
    const s = SchemaStore.get();
    const i = s.fields.findIndex(f => f.key === key);
    const j = i + dir;
    if (i === -1 || j < 0 || j >= s.fields.length) return;
    [s.fields[i], s.fields[j]] = [s.fields[j], s.fields[i]];
    SchemaStore.save();
    renderFieldList();
  }

  // ── Mezőszerkesztő ─────────────────────────────────────────────────────────

  function openFieldDialog(key) {
    const f = key ? SchemaStore.field(key) : null;
    const groups = SchemaStore.groups();
    const uj = !f;

    showDialog({
      title: uj ? 'Új mező' : `Mező szerkesztése – ${f.label.hu}`,
      body: `
        <div class="sv-form">
          <label class="ef-field">
            <span class="ef-label">Megnevezés (magyar)</span>
            <input type="text" class="field-input" id="fd-hu" value="${escHtml(f ? f.label.hu : '')}">
          </label>
          <label class="ef-field">
            <span class="ef-label">Megnevezés (angol)</span>
            <input type="text" class="field-input" id="fd-en" value="${escHtml(f ? f.label.en : '')}">
          </label>
          <label class="ef-field">
            <span class="ef-label">Kulcs${uj ? '' : ' (átnevezés a rekordokat is átmozgatja)'}</span>
            <input type="text" class="field-input" id="fd-key" value="${escHtml(f ? f.key : '')}">
          </label>
          <label class="ef-field">
            <span class="ef-label">Csoport</span>
            <select class="field-select" id="fd-group">
              ${groups.map(g => `<option value="${escHtml(g.key)}"${f && f.group === g.key ? ' selected' : ''}>${escHtml(g.label)}</option>`).join('')}
            </select>
          </label>
          <label class="ef-field">
            <span class="ef-label">Típus</span>
            <select class="field-select" id="fd-type">
              ${['text', 'date', 'number', 'enum'].map(t =>
                `<option value="${t}"${f && f.type === t ? ' selected' : ''}>${
                  { text: 'szöveg', date: 'dátum', number: 'szám', enum: 'választható' }[t]}</option>`).join('')}
            </select>
          </label>
          <label class="check-row sv-req-row">
            <input type="checkbox" id="fd-req"${f && f.required ? ' checked' : ''}>
            <span>Kötelező mező</span>
          </label>
          <label class="ef-field sv-wide">
            <span class="ef-label">Dokumentum-jelölők (vesszővel elválasztva)</span>
            <input type="text" class="field-input" id="fd-tags" value="${escHtml(f ? (f.tags || []).join(', ') : '')}">
          </label>
          <div class="sv-wide" id="fd-enum-wrap" style="display:${f && f.type === 'enum' ? '' : 'none'}">
            <span class="ef-label">Választható értékek</span>
            <p class="ef-hint">
              Az „elfogadott írásmódok" azt sorolja, ahogyan az érték egy importált
              táblázatban szerepelhet – így a magyar és az angol változat is felismerhető.
            </p>
            <div id="fd-enum-list"></div>
            <button type="button" class="btn btn-ghost btn-sm" id="fd-enum-add">Érték hozzáadása</button>
          </div>
          ${f && f.type === 'computed' ? `
            <p class="ef-hint sv-wide">Ez egy számított mező (${escHtml(f.computed.from.join(' + '))}),
               a típusa nem módosítható itt.</p>` : ''}
          ${f && f.type === 'computed' && f.computed.lookup ? `
            <div class="sv-wide" id="fd-rule-wrap">
              <span class="ef-label">Szabály — melyik kimenethez mely értékek tartoznak</span>
              <p class="ef-hint">
                Balra a KIMENET (ez kerül a dokumentumba, a szótáron át magyarul),
                jobbra a(z) „${escHtml(forrasCimke(f))}" elfogadott értékei vesszővel.
                Írj be minden alakot, ahogyan érkezhet — országnevet és melléknevet,
                magyarul és angolul is (Ukrajna, ukrán, Ukraine, Ukrainian):
                az illesztés nem tippel, csak azt ismeri fel, ami itt szerepel.
              </p>
              <div id="fd-rule-list"></div>
              <button type="button" class="btn btn-ghost btn-sm" id="fd-rule-add">Kimenet hozzáadása</button>
              <label class="ef-field" style="margin-top:8px">
                <span class="ef-label">Alapértelmezés — amire egyik sor sem illeszkedik</span>
                <input type="text" class="field-input" id="fd-rule-default"
                       value="${escHtml(f.computed.default || '')}">
              </label>
            </div>` : ''}
        </div>`,
      footer: `
        <span id="fd-error" class="ef-error"></span>
        ${uj ? '' : '<button class="btn btn-danger btn-sm" id="fd-delete">Törlés</button>'}
        <button class="btn btn-ghost btn-sm" data-zar>Mégse</button>
        <button class="btn btn-primary btn-sm" id="fd-save">Mentés</button>`,
    });

    let enumValues = f && f.type === 'enum'
      ? JSON.parse(JSON.stringify(f.values))
      : [];

    // A szabály sorai: kimenet + a hozzá tartozó elfogadott értékek.
    let ruleRows = f && f.type === 'computed' && f.computed.lookup
      ? Object.keys(f.computed.lookup).map(k =>
          ({ ertek: k, forrasok: (f.computed.lookup[k] || []).slice() }))
      : [];

    renderEnumList();
    renderRuleList();

    document.getElementById('fd-type').addEventListener('change', e => {
      const wrap = document.getElementById('fd-enum-wrap');
      wrap.style.display = e.target.value === 'enum' ? '' : 'none';
    });
    document.getElementById('fd-enum-add').addEventListener('click', () => {
      enumValues.push({ id: '', hu: '', en: '', accepts: [] });
      renderEnumList();
    });
    document.getElementById('fd-rule-add')?.addEventListener('click', () => {
      ruleRows.push({ ertek: '', forrasok: [] });
      renderRuleList();
    });
    document.getElementById('fd-save').addEventListener('click', () => saveField(f));
    document.getElementById('fd-delete')?.addEventListener('click', () => deleteField(f));

    function renderEnumList() {
      const box = document.getElementById('fd-enum-list');
      if (!box) return;
      box.innerHTML = enumValues.map((v, i) => `
        <div class="sv-enum-row">
          <input type="text" class="field-input" data-ev="id"      data-i="${i}" value="${escHtml(v.id)}"  placeholder="tárolt érték">
          <input type="text" class="field-input" data-ev="hu"      data-i="${i}" value="${escHtml(v.hu)}"  placeholder="magyar">
          <input type="text" class="field-input" data-ev="en"      data-i="${i}" value="${escHtml(v.en)}"  placeholder="angol">
          <input type="text" class="field-input" data-ev="accepts" data-i="${i}" value="${escHtml((v.accepts || []).join(', '))}" placeholder="elfogadott írásmódok">
          <button type="button" class="ef-id-del" data-ev-del="${i}" title="Sor törlése">&times;</button>
        </div>`).join('');

      box.querySelectorAll('[data-ev]').forEach(inp => {
        inp.addEventListener('input', () => {
          const i = Number(inp.dataset.i), k = inp.dataset.ev;
          if (k === 'accepts') {
            enumValues[i].accepts = inp.value.split(',').map(s => s.trim()).filter(Boolean);
          } else {
            enumValues[i][k] = inp.value;
          }
        });
      });
      box.querySelectorAll('[data-ev-del]').forEach(b => {
        b.addEventListener('click', () => {
          enumValues.splice(Number(b.dataset.evDel), 1);
          renderEnumList();
        });
      });
    }

    /**
     * A származtatási szabály szerkesztője (számított mező `lookup`-ja).
     *
     * Eddig ez csak kódból volt állítható, a felület viszont azt ígérte, hogy
     * a lista a Séma lapon bővíthető — az ígéret nem volt igaz. Aki új küldő
     * országot vesz fel, itt megteheti; a szerkesztő az `enum` értéklista
     * mintáját követi.
     */
    function renderRuleList() {
      const box = document.getElementById('fd-rule-list');
      if (!box) return;
      box.innerHTML = ruleRows.map((r, i) => `
        <div class="sv-rule-row">
          <input type="text" class="field-input" data-rv="ertek" data-i="${i}"
                 value="${escHtml(r.ertek)}" placeholder="kimenet (pl. bus)">
          <input type="text" class="field-input" data-rv="forrasok" data-i="${i}"
                 value="${escHtml(r.forrasok.join(', '))}"
                 placeholder="elfogadott értékek, vesszővel">
          <button type="button" class="ef-id-del" data-rv-del="${i}" title="Sor törlése">&times;</button>
        </div>`).join('');

      box.querySelectorAll('[data-rv]').forEach(inp => {
        inp.addEventListener('input', () => {
          const i = Number(inp.dataset.i);
          if (inp.dataset.rv === 'forrasok') {
            ruleRows[i].forrasok = inp.value.split(',').map(x => x.trim()).filter(Boolean);
          } else {
            ruleRows[i].ertek = inp.value.trim();
          }
        });
      });
      box.querySelectorAll('[data-rv-del]').forEach(b => {
        b.addEventListener('click', () => {
          ruleRows.splice(Number(b.dataset.rvDel), 1);
          renderRuleList();
        });
      });
    }

    function saveField(orig) {
      const hu   = document.getElementById('fd-hu').value.trim();
      const en   = document.getElementById('fd-en').value.trim();
      const key  = document.getElementById('fd-key').value.trim();
      const grp  = document.getElementById('fd-group').value;
      const type = document.getElementById('fd-type').value;
      const req  = document.getElementById('fd-req').checked;
      const tags = document.getElementById('fd-tags').value.split(',').map(s => s.trim()).filter(Boolean);

      if (!hu)  return setErr('A magyar megnevezés kötelező.');
      if (!key) return setErr('A kulcs kötelező.');
      if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(key)) {
        return setErr('A kulcs betűvel kezdődjön, és csak betűt, számot vagy aláhúzást tartalmazzon.');
      }

      const s = SchemaStore.get();
      const utkozo = s.fields.find(x => x.key === key && x !== orig);
      if (utkozo) return setErr(`Már létezik mező ezzel a kulccsal: ${key}`);

      if (type === 'enum') {
        if (!enumValues.length) return setErr('Választható típushoz legalább egy érték kell.');
        for (const v of enumValues) {
          if (!v.id.trim()) return setErr('Minden értékhez kell tárolt érték.');
          if (!v.hu.trim()) v.hu = v.id;
          if (!v.en.trim()) v.en = v.id;
        }
      }

      if (orig) {
        if (orig.key !== key) {
          // Az adatok együtt mozognak a kulccsal
          try {
            const emps = EmployeeRepo.hasBackend() ? EmployeeRepo.all({ includeExited: true }) : [];
            const moved = SchemaStore.renameFieldKey(orig.key, key, emps);
            if (moved) EmployeeRepo.scheduleSave();
          } catch (e) { return setErr(e.message); }
        }
        const f2 = SchemaStore.field(key);
        f2.label = { hu, en };
        f2.group = grp;
        f2.required = req;
        f2.tags = tags;
        if (f2.type !== 'computed') {
          f2.type = type;
          if (type === 'enum') f2.values = enumValues;
          else delete f2.values;
        } else if (f2.computed && f2.computed.lookup) {
          const lookup = {};
          for (const r of ruleRows) {
            if (!r.ertek) return setErr('A szabály minden sorához kell kimenet.');
            if (lookup[r.ertek]) return setErr(`Ugyanaz a kimenet kétszer szerepel: ${r.ertek}`);
            lookup[r.ertek] = r.forrasok.slice();
          }
          f2.computed = Object.assign({}, f2.computed, {
            lookup,
            default: document.getElementById('fd-rule-default').value.trim(),
          });
        }
      } else {
        const nf = { key, group: grp, type, required: req, label: { hu, en }, tags };
        if (type === 'enum') nf.values = enumValues;
        s.fields.push(nf);
      }

      s.version = (s.version || 1) + 1;
      const gondok = SchemaStore.validateSchema();
      if (gondok.length) return setErr(gondok[0]);

      SchemaStore.save();
      closeDialog();
      toast(orig ? 'Mező módosítva' : 'Mező felvéve', 'success');
      renderFieldList();
    }

    function setErr(msg) {
      document.getElementById('fd-error').textContent = msg;
      return false;
    }
  }

  /** Törlés csak azután, hogy látszik, mi veszne el. */
  function deleteField(f) {
    const emps = EmployeeRepo.hasBackend() ? EmployeeRepo.all({ includeExited: true }) : [];
    const u = SchemaStore.usageOf(f.key, emps);

    const figyelmeztetes = [];
    if (u.withData) figyelmeztetes.push(`<li><b>${u.withData}</b> rekordban van kitöltve ez a mező.</li>`);
    if (u.computedBy.length) {
      figyelmeztetes.push(`<li>Számított mező hivatkozik rá: <b>${u.computedBy.map(escHtml).join(', ')}</b>.</li>`);
    }

    showDialog({
      title: 'Mező törlése',
      body: `
        <p style="font-size:13px;margin-bottom:10px">
          Biztosan törlöd a(z) <b>${escHtml(f.label.hu)}</b> mezőt?
        </p>
        ${figyelmeztetes.length ? `<ul class="sv-warn-list">${figyelmeztetes.join('')}</ul>` : ''}
        <p class="ef-hint">
          A rekordokban lévő érték nem törlődik azonnal: megmarad, és ha a mezőt
          ugyanezzel a kulccsal visszaveszed, az adat is visszatér.
        </p>`,
      footer: `
        <button class="btn btn-ghost btn-sm" data-zar>Mégse</button>
        <button class="btn btn-danger btn-sm" id="fd-del-confirm">Törlés</button>`,
    });

    document.getElementById('fd-del-confirm').addEventListener('click', () => {
      const s = SchemaStore.get();
      s.fields = s.fields.filter(x => x.key !== f.key);
      s.version = (s.version || 1) + 1;
      SchemaStore.save();
      closeDialog();
      toast('Mező törölve', 'success');
      renderFieldList();
    });
  }

  // ── Séma összevetése adatbekérővel ─────────────────────────────────────────

  function onXlsxPicked(ev) {
    const file = ev.target.files[0];
    ev.target.value = '';
    if (!file) return;
    if (!schemaReady()) { toast('A séma még nem töltődött be.', 'error'); return; }

    file.arrayBuffer().then(buf => {
      let analysis;
      try { analysis = SchemaFromXlsx.analyze(buf); }
      catch (e) { toast('A fájl nem olvasható: ' + e.message, 'error'); return; }

      const d = SchemaFromXlsx.diff(analysis, SchemaStore.get());
      showDiffDialog(analysis, d);
    });
  }

  function showDiffDialog(analysis, d) {
    if (!d.hasChanges) {
      showDialog({
        title: 'Séma összevetése',
        body: `<p style="font-size:13px">A(z) <b>${escHtml(analysis.sheetName)}</b> munkalap
               szerkezete megegyezik az aktuális sémával. Nincs teendő.</p>`,
        footer: '<button class="btn btn-primary btn-sm" data-zar>Bezárás</button>',
      });
      return;
    }

    const szakasz = (cim, elemek, tipus, leiras) => elemek.length ? `
      <section class="sv-diff-sec">
        <h4 class="sv-group-title">${cim} (${elemek.length})</h4>
        ${leiras ? `<p class="ef-hint">${leiras}</p>` : ''}
        ${elemek.map(e => `
          <label class="check-row">
            <input type="checkbox" data-diff="${tipus}" value="${escHtml(e.key)}"
                   ${tipus === 'removed' ? 'disabled' : 'checked'}>
            <span>${e.html}</span>
          </label>`).join('')}
      </section>` : '';

    const body = `
      <div class="sv-diff">
        <p class="ef-hint">
          Az alábbi eltérések a(z) <b>${escHtml(analysis.sheetName)}</b> munkalap és az
          aktuális séma között. Válaszd ki, mit fogadsz el – az app magától semmit nem ír át.
        </p>
        ${szakasz('Új mező a fájlban', d.added.map(a => ({
          key: a.key,
          html: `<b>${escHtml(a.key)}</b>${a.labelEn ? ' – ' + escHtml(a.labelEn) : ''}${
            a.dropdown ? ` <i>(választható: ${escHtml(a.dropdown.join(', '))})</i>`
                       : a.isDate ? ' <i>(dátum)</i>' : ''}`,
        })), 'added')}
        ${szakasz('Dátumként ismert mező', (d.typeChanged || []).map(t => ({
          key: t.key,
          html: `<b>${escHtml(t.label)}</b> (${escHtml(t.key)}): ${escHtml(t.from)} → dátum`,
        })), 'typeChanged', 'A fájlban dátum, a séma szövegként tárolja – enélkül a dokumentumban nyersen (akár m/d/yy) jelenne meg.')}
        ${szakasz('Megváltozott választható értékek', d.enumChanged.map(e => ({
          key: e.key,
          html: `<b>${escHtml(e.label)}</b>: ${
            e.newValues.length ? 'új – ' + escHtml(e.newValues.join(', ')) + ' ' : ''}${
            e.goneValues.length ? 'megszűnt – ' + escHtml(e.goneValues.join(', ')) : ''}`,
        })), 'enumChanged', 'A meglévő magyar/angol fordítások és írásmódok megmaradnak.')}
        ${szakasz('Megváltozott angol címke', d.labelChanged.map(l => ({
          key: l.key,
          html: `<b>${escHtml(l.label)}</b>: „${escHtml(l.from)}" → „${escHtml(l.to)}"`,
        })), 'labelChanged')}
        ${szakasz('A fájlból hiányzó mező', d.removed.map(r => ({
          key: r.key,
          html: `<b>${escHtml(r.label)}</b> (${escHtml(r.key)})`,
        })), 'removed', 'Ezeket az app nem törli – ha tényleg feleslegesek, a mezőszerkesztőben töröld őket egyenként.')}
        ${d.orderChanged ? `
          <section class="sv-diff-sec">
            <h4 class="sv-group-title">Oszlopsorrend</h4>
            <label class="check-row">
              <input type="checkbox" id="sv-diff-order" checked>
              <span>A mezők sorrendjének igazítása a fájlhoz (ez az xlsx-export sorrendje)</span>
            </label>
          </section>` : ''}
      </div>`;

    showDialog({
      title: 'Séma összevetése adatbekérővel',
      body,
      footer: `
        <button class="btn btn-ghost btn-sm" data-zar>Mégse</button>
        <button class="btn btn-primary btn-sm" id="sv-diff-apply">Kijelöltek alkalmazása</button>`,
    });

    document.getElementById('sv-diff-apply').addEventListener('click', () => {
      const gyujt = tipus => [...document.querySelectorAll(`[data-diff="${tipus}"]:checked`)]
        .map(c => c.value);
      const choices = {
        added: gyujt('added'),
        enumChanged: gyujt('enumChanged'),
        labelChanged: gyujt('labelChanged'),
        typeChanged: gyujt('typeChanged'),
        order: !!document.getElementById('sv-diff-order')?.checked,
      };
      const { schema, changes } = SchemaFromXlsx.apply(SchemaStore.get(), d, choices);
      if (!changes.length) { closeDialog(); toast('Nem volt kijelölt változás.'); return; }

      SchemaStore.loadFrom(schema);
      SchemaStore.save();
      closeDialog();
      toast(`${changes.length} változás alkalmazva`, 'success');
      renderFieldList();
    });
  }

  return { init, render };
})();
