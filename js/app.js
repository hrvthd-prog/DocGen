'use strict';

// A fiók a bejelentkezésből jön, ami a boot() közepén dől el — ezért itt még
// nincs név, és a naplót utólag inicializáljuk újra (TERV-fiokok.md 3.2).
BevLogger.init('');
BevLogger.initGlobalHandlers();

// ── Fülek ─────────────────────────────────────────────────────────────────
const TABS = ['docgen', 'registry', 'cases', 'settings', 'allapot', 'hosszabbitas'];

// Melyik fülhöz milyen jog kell. Ami nincs itt, azt mindenki látja.
const TAB_NEEDS = {
  docgen:   'docgen.generate',
  registry: 'registry.read',
  cases:    'cases.read',
  settings: null,            // a fülön belül kártyánként megy a kapu
  allapot:  'cases.read.own',
};

/** A látható fülek a mostani szinttel. A Beállítások csak akkor, ha van benne
 *  valami: séma (admin), EH elérhetőség (ügyintéző) vagy vezetői kapcsolatok
 *  (HRBP). */
function visibleTabs() {
  return TABS.filter(id => {
    if (id === 'settings') {
      return Auth.can('settings.schema') || Auth.can('settings.ehcontact')
          || Auth.can('leaders.manage');
    }
    // K2-döntések: mindenkire vagy a saját dolgozókra (TERV-hosszabbitasi-dontesek.md 3.10)
    if (id === 'hosszabbitas') return Auth.can('renewals.read') || Auth.can('renewals.read.own');
    const need = TAB_NEEDS[id];
    return !need || Auth.can(need);
  });
}

const tabBtns     = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');

function switchTab(id) {
  // Ismeretlen fülnév (pl. korábbi verzióból megmaradt beállítás) üres
  // képernyőt okozna – ezért mindig a listához igazítjuk.
  // Ismeretlen vagy a szinttel nem elérhető fül üres képernyőt adna — ezért
  // mindig a látható listához igazítjuk.
  const vis = visibleTabs();
  if (!vis.includes(id)) id = vis[0] || TABS[0];
  tabBtns.forEach(b => {
    b.classList.toggle('active', b.dataset.tab === id);
    b.setAttribute('aria-selected', String(b.dataset.tab === id));
  });
  tabContents.forEach(c => c.classList.toggle('active', c.id === 'tab-' + id));
  Settings.setUser('last_tab', id);
  window.dispatchEvent(new CustomEvent('docgenTabActivated', { detail: id }));
}

tabBtns.forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));

// Alt+1…9: a LÁTHATÓ fülsor n-edik füle. AltGr (= Ctrl+Alt a Windowson) mellett
// nem reagál: a magyar billentyűzeten az AltGr+1…4 jelet ír a mezőbe.
document.addEventListener('keydown', e => {
  if (!e.altKey || e.ctrlKey || e.metaKey) return;
  const cel = DocgenKeret.altFul(e.key, visibleTabs());
  if (cel) { e.preventDefault(); switchTab(cel); }
});

// ── Toast ─────────────────────────────────────────────────────────────────
// Állapotsor (TERV-ux-felulvizsgalat.md 3.2, A2d). A hívás a régi —
// toast(msg, type) — plusz opcionálisan: toast(msg, type, { action: { label, fn }, ms }).
// - siker/info: 6 s, egérre vagy fókuszra megáll;
// - hiba: role="alert", megmarad, amíg be nem zárják;
// - legfeljebb 3 egyszerre; a ✓/⚠ előtag nem kell (a szín és a felirat mondja).
window.toast = function(msg, type = '', opts = {}) {
  const c = document.getElementById('toast-container');
  const hiba = type === 'error';
  // Hibánál egy kattintással menthető hibajelentés (TERV-felulet-es-kimenet.md 4.6)
  if (hiba && !opts.action) opts = Object.assign({}, opts, { action: { label: 'Hibajelentés mentése', fn: () => hibajelentes(msg) } });
  const t = document.createElement('div');
  t.className = 'toast' + (type ? ' ' + type : '');
  t.setAttribute('role', hiba ? 'alert' : 'status');
  const szoveg = document.createElement('span');
  szoveg.className = 'toast__msg';
  szoveg.textContent = String(msg).replace(/^\s*[✓✔⚠]\uFE0F?\s*/u, '');
  t.appendChild(szoveg);
  if (opts.action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'toast__act';
    b.textContent = opts.action.label;
    b.addEventListener('click', () => { t.remove(); opts.action.fn(); });
    t.appendChild(b);
  }
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'toast__close';
  x.setAttribute('aria-label', 'Bezárás');
  x.textContent = '×';
  x.addEventListener('click', () => t.remove());
  t.appendChild(x);
  c.appendChild(t);
  while (c.children.length > 3) c.firstElementChild.remove();
  // A nyitott <dialog> a top layerben van: a toast csak popoverként látszik fölötte
  if (c.showPopover) { try { if (c.matches(':popover-open')) c.hidePopover(); c.showPopover(); } catch {} }
  if (hiba) return;
  let ido = null;
  const indit = () => { clearTimeout(ido); ido = setTimeout(() => t.remove(), opts.ms || 6000); };
  const all = () => clearTimeout(ido);
  t.addEventListener('mouseenter', all);
  t.addEventListener('mouseleave', indit);
  t.addEventListener('focusin', all);
  t.addEventListener('focusout', indit);
  indit();
};

/**
 * Hibajelentés egy fájlban: a hibaüzenet, a verzió, a böngésző és a napló utolsó
 * bejegyzései. A felhasználó elküldi a legfőbb adminnak (a szerveren ez
 * automatikus gyűjtés lesz). A napló a munka közbeni üzeneteket tartalmazza —
 * belső használatra készül, kifelé nem megy.
 */
function hibajelentes(uzenet) {
  const v = window.APP_VERZIO || {};
  const most = new Date();
  const szoveg = [
    'DocGen hibajelentés',
    `Időpont: ${most.toLocaleString('hu-HU')}`,
    `Verzió: ${v.verzio || '?'} (${v.datum || '?'})`,
    `Fiók: ${(typeof Auth !== 'undefined' && Auth.currentUser && Auth.currentUser()) || '—'}`,
    `Böngésző: ${navigator.userAgent}`,
    `Hiba: ${uzenet}`,
    '', '── A napló utolsó bejegyzései ──',
    (typeof BevLogger !== 'undefined' ? BevLogger.dump() : '').split('\n').slice(-300).join('\n'),
  ].join('\n');
  const pad = n => String(n).padStart(2, '0');
  const nev = `docgen-hibajelentes-${most.getFullYear()}${pad(most.getMonth() + 1)}${pad(most.getDate())}-${pad(most.getHours())}${pad(most.getMinutes())}.txt`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([szoveg], { type: 'text/plain;charset=utf-8' }));
  a.download = nev;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast(`A hibajelentés mentve: ${nev}. Küldd el a legfőbb adminnak.`, 'success', { ms: 10000 });
}

// ── Dialógus (TERV-ux-felulvizsgalat.md 3.3, A2b) ──────────────────────────
// Natív <dialog> + showModal(): fókuszcsapda, top layer, ::backdrop. A hívási
// felület a régi: showDialog({ title, body, footer }) + closeDialog().
// - Esc = Mégse: a hívó SAJÁT Mégse-gombja fut le, így a választ váró ablak
//   (mappakérdés, megerősítés) is felel, és semmi nem akad meg.
// - A háttérre kattintás nem zár.
// - Ha az ablakban gépeltek, a Mégse és az Esc előbb rákérdez.
// - Gombsorrend: [Fő művelet] [Mégse], jobbra (a Mégse a sor végére kerül).
// - Húzás és átméretezés nincs (D12, WCAG 2.5.7); szélesség: S / M / L.
// ponytail: a Mégse-gombot a felirata vagy a `data-megse` jelöli. Új ablaknál
// elég a `data-megse`; a 60+ régi hívás így átírás nélkül igazodik.
const MEGSE_RE = /^(Mégse|Mégsem|Bezárás|Kihagyás)(?!\p{L})/u;
const dialogEl = document.getElementById('dialog-overlay');
let dialogPiszkos = false;
let dialogMentetlen = true;

function dialogMegseGomb() {
  const f = dialogEl.querySelector('.dialog-footer');
  if (!f) return null;
  return f.querySelector('[data-megse]')
      || [...f.querySelectorAll('button')].find(b => MEGSE_RE.test(b.textContent.trim())) || null;
}

/** Mentetlen beírásnál: „Elveted a beírtakat?” a gombsor helyén. */
function dialogElvetesKerdes() {
  const box = dialogEl.querySelector('.dialog-box');
  const f = box && box.querySelector('.dialog-footer');
  if (!f || box.querySelector('.dialog-discard')) return;
  const sor = document.createElement('div');
  sor.className = 'dialog-footer dialog-discard';
  sor.innerHTML = `<span class="dialog-discard__text">Elveted a beírtakat?</span>
    <button type="button" class="btn btn-danger" data-elvet>Elvetem</button>
    <button type="button" class="btn btn-ghost" data-vissza>Vissza a szerkesztéshez</button>`;
  f.hidden = true;
  f.after(sor);
  const vissza = () => { sor.remove(); f.hidden = false; };
  sor.querySelector('[data-vissza]').addEventListener('click', vissza);
  sor.querySelector('[data-elvet]').addEventListener('click', () => {
    vissza();
    dialogPiszkos = false;
    dialogMegse();
  });
  sor.querySelector('[data-vissza]').focus();
}

/** Esc, natív zárás, vagy a Mégse megnyomása kérdés után. */
function dialogMegse() {
  if (dialogPiszkos && dialogMentetlen) { dialogElvetesKerdes(); return; }
  const b = dialogMegseGomb();
  if (b && !b.disabled) b.click(); else closeDialog();
}

window.showDialog = function({ title, body, footer, size = 'L', mentetlen = true }) {
  dialogEl.innerHTML = `
    <div class="dialog-box dialog-box--${String(size).toLowerCase()}" tabindex="-1"
         role="document" aria-labelledby="dialog-title">
      <h2 class="dialog-title" id="dialog-title">${escHtml(title)}</h2>
      <div class="dialog-body">${body}</div>
      <div class="dialog-footer">${footer || ''}</div>
    </div>
  `;
  dialogPiszkos = false;
  dialogMentetlen = mentetlen;
  const megse = dialogMegseGomb();
  if (megse) megse.parentElement.appendChild(megse);
  dialogEl.classList.remove('hidden');
  if (!dialogEl.open) dialogEl.showModal();
  // Fókusz az első mezőre; mező nélkül magára az ablakra (nem egy gombra —
  // egy véletlen Enter ne indítson el semmit)
  const box = dialogEl.querySelector('.dialog-box');
  const mezo = box.querySelector('.dialog-body :is(input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea):not([disabled]):not([readonly])');
  (mezo || box).focus();
};

window.closeDialog = function() {
  dialogEl.classList.add('hidden');
  dialogPiszkos = false;
  if (dialogEl.open) dialogEl.close();
};

dialogEl.addEventListener('input',  () => { dialogPiszkos = true; });
dialogEl.addEventListener('change', e => { if (!e.target.closest('.dialog-discard')) dialogPiszkos = true; });
// Esc: a böngésző zárná — helyette a Mégse útja
dialogEl.addEventListener('cancel', e => { e.preventDefault(); dialogMegse(); });
// Ha a böngésző mégis bezárta (ismételt Esc felhasználói művelet nélkül), a
// hívó akkor is megkapja a Mégse-választ
dialogEl.addEventListener('close', () => {
  if (dialogEl.classList.contains('hidden')) return;
  dialogEl.classList.add('hidden');
  dialogPiszkos = false;
  const b = dialogMegseGomb();
  if (b && !b.disabled) b.click();
});
// `data-zar`: egyszerű bezáró gomb (az inline onclick helyett — CSP, A6)
dialogEl.addEventListener('click', e => { if (e.target.closest('[data-zar]')) closeDialog(); });
// A Mégse-gomb mentetlen beírásnál előbb kérdez (a hívó figyelője előtt fut)
dialogEl.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || !dialogPiszkos || !dialogMentetlen || b !== dialogMegseGomb()) return;
  e.stopImmediatePropagation();
  e.preventDefault();
  dialogElvetesKerdes();
}, true);

function escHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
window.escHtml = escHtml;

// A morzsamenü megszűnt (A3b): a Dokumentumok összegzése a művelet-sávon van.
window.updateHeaderBreadcrumb = () => {};

// ── Verzió a fejlécben ────────────────────────────────────────────────────
// Szöveg, nem link: az app a használat helyén hálózat nélküli gépen fut, ott
// egy GitHub-hivatkozás csak egy üres fület nyitna. A visszakereséshez a
// fejlesztői oldalon a `v<szám>` git tag van.
(function showVersion() {
  const el = document.getElementById('header-verzio');
  const v  = window.APP_VERZIO;
  if (!el || !v) return;
  el.textContent = 'v' + v.verzio;
  el.title = `Verzió ${v.verzio} — kiadva ${v.datum}`;
})();

// ── Mentés-állapot a fejlécben (plans/TERV-felulet-es-kimenet.md 3.2) ──────
// Eddig csak a hiba adott hírt a mentésről; most a rendben lévő állapot is látszik.
(function mentesAllapot() {
  const el = document.getElementById('header-mentes');
  if (!el) return;
  const fuggo = new Set();
  const hibak = new Map();          // tároló neve → üzenet
  const ora = d => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  function rajzol() {
    el.hidden = Auth.isProba();
    el.classList.toggle('header-mentes--hiba', hibak.size > 0);
    if (hibak.size) {
      el.textContent = '⚠ A mentés nem sikerült';
      el.title = [...hibak].map(([nev, msg]) => `${nev}: ${msg}`).join('\n')
        + '\nA következő módosítás újra megpróbálja; ütközésnél töltsd újra az oldalt.';
    } else if (fuggo.size) {
      el.textContent = 'Mentés…';
      el.title = '';
    } else {
      el.textContent = `Mentve ✓ ${ora(new Date())}`;
      el.title = 'Minden módosítás a közös fájlban van.';
    }
  }
  [['nyilvántartás', EmployeeRepo], ['ügyek', CaseRepo], ['átutalások', TransferRepo]]
    .forEach(([nev, repo]) => {
      repo.onSaveState?.(s => {
        if (s === 'pending') fuggo.add(nev);
        else { fuggo.delete(nev); hibak.delete(nev); }
        rajzol();
      });
      repo.onSaveError?.(err => { fuggo.delete(nev); hibak.set(nev, err.message); rajzol(); });
    });
  // A lap bezárása vagy újratöltése függő mentés mellett: a böngésző rákérdez
  // (a 800 ms-os időzítő közben lefut, ha a felhasználó maradást választ)
  window.addEventListener('beforeunload', e => {
    if (!fuggo.size && !hibak.size) return;
    e.preventDefault();
    e.returnValue = '';
  });
})();

// ── A szint érvényesítése a felületen ─────────────────────────────────────
function applyRole() {
  const vis = visibleTabs();
  tabBtns.forEach(b => { b.hidden = !vis.includes(b.dataset.tab); });

  const nev  = Auth.isProba() ? 'próba mód' : Settings.currentUser();
  // A fejléc a SAJÁT szintet mutatja; a nézetet a lila sáv.
  const szint = Auth.isProba() ? '' : (Auth.realRole() ? Auth.roleLabel(Auth.realRole()) : '');
  const un = document.getElementById('header-username');
  if (un) {
    un.textContent = szint ? `${nev} · ${szint}` : nev;
    un.title = szint ? `Belépve: ${nev} (${szint})` : '';
  }

  const bar = document.getElementById('proba-bar');
  if (bar) {
    bar.hidden = !Auth.isProba();
    bar.innerHTML = '<b>Próba mód</b> — nincs beállított adatmappa: a munka nem a '
      + 'közös adatra megy, és nincs jogosultsági szint. A generált iratok '
      + '„proba" jelzést kapnak.';
  }

  // Egyszerű vagy szakértő felület: a szakértői vezérlők `expert-only` osztályt kapnak
  document.body.classList.toggle('ui-simple', !Auth.can('ui.expert'));

  const vb = document.getElementById('viewas-btn');
  if (vb) { vb.hidden = !Auth.canViewAs(); vb.onclick = openViewAs; }
  const va = Auth.viewingAs();
  const vbar = document.getElementById('viewas-bar');
  if (vbar) {
    vbar.hidden = !va;
    vbar.innerHTML = va
      ? `<b>Nézet: ${escHtml(Auth.roleLabel(va.role))}${va.name ? ' — ' + escHtml(va.name) : ''}.</b>
         Amit itt módosítasz, a te neveden mentődik; döntést nem rögzíthetsz.
         <button type="button" class="btn btn-ghost btn-sm" id="viewas-off">Vissza a saját nézetemhez</button>`
      : '';
    const off = document.getElementById('viewas-off');
    if (off) off.onclick = () => valtNezet(null);
  }

  // A Nyilvántartás a belépés előtt indul: a jogfüggő részei most rajzolódnak
  if (typeof RegistryModule !== 'undefined' && RegistryModule.applyRole) RegistryModule.applyRole();

  // Fiókmenü: a név a sávon, a többi a popoverben
  const fb = document.getElementById('fiok-btn');
  if (fb) {
    fb.hidden = !Auth.currentRole() && !Auth.isProba();
    document.getElementById('fiok-nev').textContent = nev;
  }

  // Kilépés gomb: csak belépett fióknál van értelme
  const lo = document.getElementById('logout-btn');
  if (lo) {
    lo.hidden = !Auth.currentRole();
    lo.onclick = () => { document.getElementById('fiok-menu')?.hidePopover?.(); LoginModule.logout(); };
  }
}

// ── „Megnézem úgy, mint…” (plans/TERV-felulet-es-kimenet.md 1.2) ───────────
// Élőben vált, újratöltés nélkül: az újratöltés a mappa-engedélyt és a PIN-t is
// újra kérné. A fülek az aktiváláskor rajzolnak, ezért elég az aktívat újranyitni.
function valtNezet(v) {
  try { Auth.setViewAs(v); }
  catch (e) { toast(e.message, 'error'); return; }
  BevLogger.info('AUTH', v ? 'Nézet: ' + Auth.roleLabel(v.role) + (v.name ? ' — ' + v.name : '')
                           : 'Vissza a saját nézetbe', '', Settings.currentUser());
  closeDialog();
  applyRole();
  const aktiv = document.querySelector('.tab-btn.active');
  switchTab(aktiv ? aktiv.dataset.tab : 'docgen');
}

function openViewAs() {
  document.getElementById('fiok-menu')?.hidePopover?.();
  const szintek = Roles.all();
  let fiokok = [];
  try { fiokok = Auth.accounts(); } catch {}
  const most = Auth.viewingAs() || { role: Auth.realRole(), name: '' };
  // Személy csak a „saját dolgozók” szinteknél számít: ott a látókör a névhez kötött.
  const nevhezKotott = key => ((Roles.get(key) || {}).can || []).some(a => a.endsWith('.own'));

  showDialog({
    title: 'Megnézem úgy, mint…',
    body: `
      <label class="cf-field"><span>Szint</span>
        <select id="va-role" class="field-input">${szintek.map(r =>
          `<option value="${escHtml(r.key)}"${r.key === most.role ? ' selected' : ''}>${escHtml(r.label)}</option>`).join('')}
        </select></label>
      <label class="cf-field" id="va-name-wrap"><span>Kinek a dolgozóit</span>
        <select id="va-name" class="field-input"></select></label>
      <p class="ef-hint">Pontosan azt látod, amit ez a szint. Újratöltés vagy kilépés után a
        saját nézeted jön vissza.</p>`,
    footer: `<button class="btn btn-primary" id="va-ok">Megnézem</button>
             <button class="btn" id="va-off">Saját nézetem</button>`,
  });
  const role = document.getElementById('va-role');
  const nev  = document.getElementById('va-name');
  const frissit = () => {
    const kell = nevhezKotott(role.value);
    document.getElementById('va-name-wrap').hidden = !kell;
    const lista = fiokok.filter(a => a.role === role.value);
    nev.innerHTML = lista.length
      ? lista.map(a => `<option${a.name === most.name ? ' selected' : ''}>${escHtml(a.name)}</option>`).join('')
      : '<option value="">(ezen a szinten nincs fiók)</option>';
  };
  role.addEventListener('change', frissit);
  frissit();
  document.getElementById('va-ok').addEventListener('click', () =>
    valtNezet({ role: role.value, name: nevhezKotott(role.value) ? nev.value : '' }));
  document.getElementById('va-off').addEventListener('click', () => valtNezet(null));
}

// ── Indítás ───────────────────────────────────────────────────────────────
// A sorrend kötött: a belépőképernyő AZONNAL felmegy (ne villanjon az adat), a
// Nyilvántartás állítja be az adatmappát és tölti be a fiókokat, és a többi
// modul csak a belépés UTÁN indul — így mindegyik a helyes fiókot látja.
(async function boot() {
  LoginModule.show('Adatmappa és fiókok betöltése…');
  try {
    await RegistryModule.init(document.getElementById('tab-registry'));
  } catch (e) {
    BevLogger.error('BOOT', 'A Nyilvántartás indítása megszakadt', e.message, '');
  }

  await LoginModule.gate();

  BevLogger.init(Settings.currentUser());
  DocgenModule.init(document.getElementById('tab-docgen'));
  CasesModule.init(document.getElementById('tab-cases'));
  SettingsModule.init(document.getElementById('tab-settings'));
  AllapotModule.init(document.getElementById('tab-allapot'));
  HosszabbitasModule.init(document.getElementById('tab-hosszabbitas'));

  applyRole();
  switchTab(Settings.getUser('last_tab', 'docgen'));
  // Új jog a kiadásban: aki a szinteket kezeli, egyszer értesül (TERV-ux-felulvizsgalat.md 4.1.4).
  // ponytail: az értesítés annál jelenik meg, akinek a gépén a frissítés először betöltődik;
  // ha az nem admin, a nyomát a jogosultsági napló (JOG_UJ_MUVELET) őrzi.
  if (Auth.can('accounts.manage') && Roles.ujMuveletek().length) {
    const nevek = Roles.ujMuveletek().map(k => (Roles.actions().find(a => a.key === k) || {}).label || k);
    toast(`Új jog: ${nevek.join(', ')}. A beépített szintek a kiadás szerint kapták meg, a saját szintek nem — a Beállítások jográcsán adható.`, 'warn', { ms: 20000 });
  }
  // Offline értesítés: belépéskor, ha van új tétel, megnyílik az Összesítő (3.9)
  HosszabbitasModule.indulaskor();
  figyelTetlenseg();
})();

// ── Automatikus kilépés tétlenség után (TERV-felulet-es-kimenet.md 4.5) ──────
// Közös irodában nyitva hagyott gépre. A Kilépés a függő mentést megvárja (A2b);
// ha az nem sikerül, nem lép ki, és szól.
const TETLEN_PERC = 15;
function figyelTetlenseg() {
  if (Auth.isProba() || !Auth.currentRole()) return;
  let utolso = Date.now();
  const friss = () => { utolso = Date.now(); };
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev =>
    document.addEventListener(ev, friss, { passive: true, capture: true }));
  const ido = setInterval(async () => {
    if (Date.now() - utolso < TETLEN_PERC * 60 * 1000) return;
    clearInterval(ido);
    BevLogger.info('AUTH', `Automatikus kilépés ${TETLEN_PERC} perc tétlenség után`, '', Auth.currentUser());
    const ok = await LoginModule.logout();
    if (!ok) { utolso = Date.now(); figyelTetlenseg(); }
  }, 30 * 1000);
}
