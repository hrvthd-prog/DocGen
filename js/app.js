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

const tabContents = document.querySelectorAll('.tab-content');
let aktivTab = null;

function switchTab(id) {
  // Ismeretlen vagy a szinttel nem elérhető fül üres képernyőt adna — ezért
  // mindig a látható listához igazítjuk.
  const vis = visibleTabs();
  if (!vis.includes(id)) id = vis[0] || TABS[0];
  aktivTab = id;
  tabContents.forEach(c => c.classList.toggle('active', c.id === 'tab-' + id));
  Settings.setUser('last_tab', id);
  // Az eszköztár gombjait a modul rakja ki a rajzoláskor (eszkoztar()); a régi nézetéi lekerülnek
  document.getElementById('tb-slot').innerHTML = '';
  document.getElementById('tb-al').textContent = '';
  window.dispatchEvent(new CustomEvent('docgenTabActivated', { detail: id }));
  rajzNav();
}

// ── Oldalsáv (TERV-ux-d-asztali.md D1) ─────────────────────────────────────
// Az elemek mély linkek a meglévő fülek nézetállapotaira (DocgenKeret.NAV).
function navSzakaszok() {
  let tipusok = [];
  try {
    const db = new Map(), celVan = new Set();
    for (const c of CaseRepo.all()) if (CaseRepo.urgency(c) !== 'lezart') {
      db.set(c.type, (db.get(c.type) || 0) + 1);
      celVan.add(`${c.type}:${c.purpose || '-'}`);
    }
    // R16: fajta szerint két szakasz; a célt kérő típus alatt az előforduló engedélytípusok
    const celok = key => !CaseTypes.needsPurpose(key) ? [] : [...CaseTypes.purposes().map(p => p.key), '-']
      .filter(p => celVan.has(`${key}:${p}`))
      .map(p => ({ key: p, label: p === '-' ? `${CaseTypes.label(key)} — engedélytípus nélkül` : CaseTypes.title({ type: key, purpose: p }) }));
    tipusok = [...db.keys()].map(key => ({ key, label: CaseTypes.label(key), kind: (CaseTypes.byKey(key) || {}).kind, celok: celok(key) }))
      .sort((a, b) => db.get(b.key) - db.get(a.key));
  } catch { /* nincs adat még */ }
  return DocgenKeret.lathatoNav({ lathatoTab: visibleTabs(), can: a => Auth.can(a), tipusok });
}

/** Számláló az elem mellett; `alert`: van lejárt tétel (piros), `cim`: a súgója (mit számol). */
function navSzam(e) {
  const safe = fn => { try { return fn(); } catch { return { n: 0 }; } };
  return safe(() => {
    switch (e.id) {
      // Ugyanaz a lista, amit a Teendők mutat; piros, ha van köztük lejárt
      case 'teendok':  { const l = CasesDashboard.teendoLista(CasesDashboard.adatok()), late = l.filter(x => x.jobbCls === 'late').length;
                         return { n: l.length, alert: late > 0, cim: `${l.length} teendő${late ? `, ebből ${late} lejárt` : ''}` }; }
      case 'ugyek':    return { n: CaseRepo.summary().nyitott };
      case 'tomeges':  return { n: BulkCase.kotegek().filter(k => k.nyitott).length };
      case 'atutal':   return CasesModule.atutalasDb();
      case 'dolgozok': return { n: Auth.can('registry.read') ? EmployeeRepo.count() : 0 };
      case 'lejaro':   return { n: Auth.can('registry.read') ? EmployeeRepo.lejarok(EmployeeRepo.all(), Auth.today(), 90).length : 0 };
      case 'kilepett': return { n: Auth.can('registry.read') ? EmployeeRepo.count({ includeExited: true }) - EmployeeRepo.count() : 0 };
      case 'hossz':    return HosszabbitasModule.varDb();
      default:
        if (e.tipus) return { n: CaseRepo.all().filter(c => c.type === e.tipus && (!e.cel || (c.purpose || '-') === e.cel)
          && CaseRepo.urgency(c) !== 'lezart').length };
        return { n: 0 };
    }
  });
}

/** A modul mostani nézete → a kiemelt oldalsáv-elem. */
function aktivNavId(szakaszok) {
  const all = { cases: () => CasesModule.nezetAllapot(), registry: () => RegistryModule.nezetAllapot() }[aktivTab];
  let a = {};
  try { a = all ? all() : {}; } catch {}
  return DocgenKeret.aktivElem(szakaszok, aktivTab, a.nezet, a.tipus, a.cel);
}

let navKeres = 0;
function rajzNav() {
  cancelAnimationFrame(navKeres);
  navKeres = requestAnimationFrame(() => {
    const nav = document.getElementById('nav');
    if (!nav) return;
    const sz = navSzakaszok();
    const aktiv = aktivNavId(sz);
    const el = DocgenKeret.elem(sz, aktiv);
    // R16: a cél-alelemek csak a kinyitott (aktív) típus alatt látszanak
    const nyitott = el && (el.szulo || el.id);
    const fokusz = fokuszJegy(nav);   // Enter után is a gombon maradjon (átnézés 26.)
    nav.innerHTML = sz.map(s => `<h3>${escHtml(s.szakasz)}</h3>` + s.elemek.filter(e => !e.szulo || e.szulo === nyitott).map(e => {
      const { n, alert, cim } = navSzam(e);
      return `<button type="button" class="nav-i${e.szulo ? ' nav-al' : ''}" data-nav="${escHtml(e.id)}"${e.id === aktiv ? ' aria-current="page"' : ''}${
        e.teljes ? ` title="${escHtml(e.teljes)}"` : ''}${e.kinyithato ? ` aria-expanded="${e.id === nyitott}"` : ''}>
        ${e.ikon ? `<svg class="i"><use href="#i-${e.ikon}"/></svg>` : ''}<span>${escHtml(e.cim)}</span>
        <span class="c${alert ? ' alert' : ''}"${cim && n ? ` title="${escHtml(cim)}"` : ''}>${n || ''}</span></button>`;
    }).join('')).join('');
    fokusz();
    helyRogzit(aktiv);
    document.getElementById('tb-iratok').hidden = !visibleTabs().includes('docgen');
    document.getElementById('gk').hidden = !Kereso.elerheto();
    const g = document.getElementById('nav-beall');
    g.hidden = !visibleTabs().includes('settings');
    g.setAttribute('aria-pressed', String(aktiv === 'beall'));
    document.getElementById('tb-cim').textContent = el ? el.teljes || el.cim : '';
    document.title = el ? `${el.teljes || el.cim} — DocGen` : 'DocGen — Dokumentumkezelő';
  });
}

/** Egy oldalsáv-elem megnyitása: a modul nézetállapota, aztán a fül. */
function navValt(id) {
  const e = DocgenKeret.elem(navSzakaszok(), id);
  if (!e) return;
  try {
    if (e.tab === 'cases') CasesModule.mutat({ nezet: e.nezet, tipus: e.tipus || null, cel: e.cel || null });
    if (e.tab === 'registry') RegistryModule.mutat({ nezet: e.nezet });
  } catch (err) { BevLogger.error('NAV', 'Nézetváltás', err.message, ''); }
  Settings.setUser('last_nav', id);
  if (window.matchMedia('(max-width: 999px)').matches) sbAllit(false);
  switchTab(e.tab);
}

/**
 * Az eszköztár jobb oldala a modulé (D1): gombok, keresés. Csak az aktív fül
 * írhatja — a háttérben újrarajzoló modul nem veheti el a látható gombjait.
 * @returns {HTMLElement|null} a hely, ha a fül aktív (a hívó ide köt eseményt)
 */
window.eszkoztar = function(tab, { al = '', html = '' } = {}) {
  if (tab !== aktivTab) return null;
  document.getElementById('tb-al').textContent = al;
  const slot = document.getElementById('tb-slot');
  slot.innerHTML = html;
  return slot;
};

document.getElementById('nav').addEventListener('click', e => {
  const b = e.target.closest('[data-nav]');
  if (b) navValt(b.dataset.nav);
});
document.getElementById('nav-beall').addEventListener('click', () => navValt('beall'));
/**
 * Oldalsáv ki/be (átnézés 25.). Széles ablakban az `sb-alt` elrejti, keskenyben
 * előhozza. A rejtett sáv `inert` (nincs a Tab-sorrendben), a gomb mondja az állapotát.
 * @param {boolean} [alt]  elhagyva: vált
 */
function sbAllit(alt = !document.body.classList.contains('sb-alt')) {
  document.body.classList.toggle('sb-alt', alt);
  const lathato = alt === window.matchMedia('(max-width: 999px)').matches;
  document.getElementById('side').inert = !lathato;
  document.getElementById('sb-btn').setAttribute('aria-expanded', String(lathato));
}
window.matchMedia('(max-width: 999px)').addEventListener('change', () => sbAllit(document.body.classList.contains('sb-alt')));
sbAllit(false);
document.getElementById('sb-btn').addEventListener('click', () => sbAllit());
document.getElementById('side-scrim').addEventListener('click', () => sbAllit(false));
window.addEventListener('docgenNav', e => { if (e.detail && e.detail.elozoUgy) elozoUgy = e.detail.elozoUgy; rajzNav(); });

// ── Vissza (U7, TERV-ui-fejlesztesek.md 8/8) ────────────────────────────────
// Egy hely: az oldalsáv eleme, és ha ügyre ugrottunk, az előző ügy. Rögzül minden oldalsáv-
// váltás (bármi okozza) és a `CasesModule.megnyit` ügyváltása.
// ponytail: a Hosszabbítások és az Ügyállás listáján belüli kijelölésváltás nem rögzül, és az
// adatlap-ablak nem nyílik újra. Ha hiányzik: a modul `nezetAllapot()`-ja adja a kijelölést is.
const visszaLista = [];
let helyNav = null, elozoUgy = null, visszaMegy = false;
function helyRogzit(aktiv) {
  const ugy = elozoUgy;
  elozoUgy = null;
  if (visszaMegy) visszaMegy = false;
  else if (helyNav && aktiv && (helyNav !== aktiv || ugy)) {
    visszaLista.push({ nav: helyNav, ugy });
    if (visszaLista.length > 30) visszaLista.shift();
  }
  if (aktiv) helyNav = aktiv;
  document.getElementById('tb-vissza').disabled = !visszaLista.length;
}
function visszaLep() {
  while (visszaLista.length) {
    const h = visszaLista.pop();
    if (!DocgenKeret.elem(navSzakaszok(), h.nav)) continue;   // azóta eltűnt (pl. nincs már ilyen típusú ügy)
    visszaMegy = true;
    navValt(h.nav);
    if (h.ugy && CaseRepo.get(h.ugy)) CasesModule.megnyit(h.ugy);
    break;
  }
  document.getElementById('tb-vissza').disabled = !visszaLista.length;
}
document.getElementById('tb-vissza').addEventListener('click', visszaLep);

/** Iratok készítése (Ctrl+I, eszköztár): az Iratok-lap, a kontextus dolgozóival (D5). */
function iratok() {
  // Az Ügyekben a kijelölt ügy(ek) iratai (D3: „Iratok a kijelöltekhez” = Ctrl+I)
  if (aktivTab === 'cases' && CasesModule.iratokKijeloltre()) return;
  const kontextus = aktivTab === 'hosszabbitas' ? HosszabbitasModule.iratokhoz()
    : aktivTab === 'cases' ? CasesModule.iratokhoz()
    : aktivTab === 'registry' ? RegistryModule.iratokhoz() : null;
  // A Hosszabbításokban a hosszabbítás iratai akkor is, ha még nincs nyitott ügy
  DocgenModule.lap(kontextus, { tipusok: aktivTab === 'hosszabbitas' ? ['rp_hosszabbitas'] : [] });
}
document.getElementById('tb-iratok').addEventListener('click', iratok);

// ── Globális kereső (TERV-ui-fejlesztesek.md 2., G2; vezetőnek G5) ─────────
// A mező minden nézetben ugyanott áll, a Ctrl+K odaugrik. Dolgozó → az adatlap (vezetőnek az
// Ügyállás); alatta alsorként a futó ügyei és a döntésre váró hosszabbítás. A jog ugyanaz, mint
// máshol: a dolgozó `Auth.ownsEmployee`, az ügy-csoport `cases.read`, a hosszabbítás a modulé.
const Kereso = (() => {
  const q = document.getElementById('gk-q');
  const lista = document.getElementById('gk-lista');
  const MAX = 6;
  let sorok = [], akt = -1, idozito = 0;

  const lat = t => visibleTabs().includes(t);
  /** Annak van, aki dolgozót nyithat meg: adatlapot (`registry.read`) vagy Ügyállást (vezető). */
  const elerheto = () => lat('registry') || lat('allapot');
  const nevOf = e => [e.fields.surname, e.fields.forename].filter(Boolean).join(' ') || '(névtelen)';
  const napRovid = n => n == null ? '' : n < 0 ? `${-n} napja lejárt` : n === 0 ? 'ma' : `${n} nap`;
  const tonus = n => n == null ? '' : n < 0 ? 'late' : n <= 14 ? 'soon' : '';

  function dolgozoNyit(id) { if (lat('registry')) EmployeeSummary.open(id); else AllapotModule.nyit(id); }
  function ugyNyit(c) { if (lat('cases')) CasesModule.megnyit(c.id); else AllapotModule.nyit(c.employeeId, c.id); }

  function empSor(e, s = '') {
    const lejar = e.fields.expiration_of_rp;
    const n = lejar ? Hosszabbitas.napokIg(lejar) : null;
    let miert = null;
    if (s) {
      const mezok = Object.entries(e.fields).filter(([k]) => !['surname', 'forename', 'personnel_reg_number'].includes(k))
        .map(([k, v]) => { const f = SchemaStore.field(k); return [f ? f.label.hu : k, f ? SchemaStore.renderValue(f, v, 'hu') || v : v]; })
        .concat(e.identifiers.map(i => [EmployeeRepo.idTypeLabel(i.type), i.value]));
      miert = DocgenKeret.keresoMiert(s, { nev: nevOf(e), torzsszam: e.fields.personnel_reg_number }, mezok, EmployeeRepo.keresoForma);
    }
    return { t: 'emp', id: e.id, cim: nevOf(e), mono: true, jel: e.exited ? 'kilépett' : '',
      al: [e.fields.personnel_reg_number, e.fields.citizenship, miert && `${miert[0]}: ${miert[1]}`].filter(Boolean).join(' · '),
      r: n != null && n <= 90 ? (n < 0 ? 'engedélye lejárt' : `engedélye ${napRovid(n)} múlva lejár`) : '', rc: tonus(n),
      fn: () => dolgozoNyit(e.id) };
  }
  function ugySor(c, al = false) {
    const n = CaseRepo.daysLeft(c);
    const emp = EmployeeRepo.get(c.employeeId);
    return { t: 'ugy', id: c.id, al_: al, cim: al ? CaseTypes.title(c) : (c.ehNumber || c.fileNumber || CaseTypes.title(c)),
      al: al ? CaseRepo.allapotSzoveg(c) : [CaseTypes.title(c), emp && nevOf(emp), CaseRepo.allapotSzoveg(c)].filter(Boolean).join(' · '),
      r: c.closedAt ? 'lezárva' : napRovid(n), rc: tonus(n), fn: () => ugyNyit(c) };
  }

  /** A találatok csoportonként: [{ csop } | sor]. Üres mezőnél a legutóbb keresettek. */
  function talalatok(s) {
    const out = [];
    const forma = EmployeeRepo.keresoForma;
    if (!s.trim()) {
      const leg = (Settings.getUser('kereso_legutobb', []) || []).map(x => {
        if (x.t === 'emp') { const e = EmployeeRepo.get(x.id); return e && Auth.ownsEmployee(e) ? empSor(e) : null; }
        const c = CaseRepo.get(x.id), e = c && EmployeeRepo.get(c.employeeId);
        return c && e && Auth.ownsEmployee(e) && (lat('cases') || lat('allapot')) ? ugySor(c) : null;
      }).filter(Boolean);
      return leg.length ? [{ csop: 'Legutóbb keresett' }, ...leg] : [];
    }
    // Dolgozók: a vezető a saját aktív dolgozóit látja (mint az Ügyállásban), más a kilépetteket is
    const vezeto = !lat('registry');
    const emps = EmployeeRepo.search(s, { includeExited: !vezeto }).filter(e => Auth.ownsEmployee(e))
      .map(e => ({ e, nev: nevOf(e), torzsszam: e.fields.personnel_reg_number, kilepett: e.exited }));
    const rendezett = DocgenKeret.keresoRangsor(s, emps, forma);
    const mutatott = new Set();
    if (rendezett.length) out.push({ csop: 'Dolgozók' });
    for (const { e } of rendezett.slice(0, MAX)) {
      out.push(empSor(e, s));
      if (lat('cases') || lat('allapot')) {
        const nyitott = CaseRepo.forEmployee(e.id, { includeClosed: false })
          .sort((a, b) => String(a.dueAt || '9999').localeCompare(String(b.dueAt || '9999'))).slice(0, 2);
        for (const c of nyitott) { mutatott.add(c.id); out.push(ugySor(c, true)); }
      }
      const h = lat('hosszabbitas') && HosszabbitasModule.keresoSor(e);
      if (h) out.push({ t: 'hossz', al_: true, cim: h.cim, al: h.al, r: h.r, rc: h.rc, fn: () => HosszabbitasModule.nyit(e.id) });
    }
    if (rendezett.length > MAX) out.push({ csop: `és még ${rendezett.length - MAX} dolgozó — írj többet a pontosításhoz`, megj: true });
    // Ügyek EH szám, iktatószám, megjegyzés szerint — ami nem jött már alsorként
    if (lat('cases')) {
      const ugyek = CaseRepo.search(s).filter(c => !mutatott.has(c.id)).slice(0, 5);
      if (ugyek.length) out.push({ csop: 'Ügyek' }, ...ugyek.map(c => ugySor(c)));
    }
    const ugras = DocgenKeret.keresoUgras(s, navSzakaszok().flatMap(sz => sz.elemek)
      .concat(lat('settings') ? [DocgenKeret.BEALLITAS] : []), forma).slice(0, 3);
    if (ugras.length) out.push({ csop: 'Ugrás' }, ...ugras.map(e => ({ t: 'nav', cim: e.teljes || e.cim, al: '', fn: () => navValt(e.id) })));
    return out;
  }

  function rajzol() {
    clearTimeout(idozito);
    idozito = 0;
    const elemek = talalatok(q.value);
    sorok = elemek.filter(x => !x.csop);
    akt = sorok.length && q.value.trim() ? 0 : -1;
    let i = -1;
    lista.innerHTML = elemek.map(x => x.csop
      ? `<div class="gk-csop${x.megj ? ' gk-megj' : ''}" role="presentation">${escHtml(x.csop)}</div>`
      : (i++, `<div class="gk-sor${x.al_ ? ' gk-al' : ''}" role="option" id="gk-o-${i}" data-i="${i}" aria-selected="${i === akt}">
          ${x.mono ? `<span class="mono" aria-hidden="true">${escHtml(DocgenKeret.monogram(x.cim))}</span>` : ''}
          <span class="gk-t"><b>${escHtml(x.cim)}</b>${x.jel ? ` <span class="gk-jel">${escHtml(x.jel)}</span>` : ''}${
            x.al ? `<small>${escHtml(x.al)}</small>` : ''}</span>
          ${x.r ? `<span class="gk-r ${x.rc || ''}">${escHtml(x.r)}</span>` : ''}</div>`)).join('')
      || (q.value.trim() ? '<div class="gk-csop gk-megj" role="presentation">Nincs találat.</div>' : '');
    if (lista.innerHTML) nyit(); else zar();
    jelol(akt);
  }

  function jelol(i) {
    akt = i;
    lista.querySelectorAll('.gk-sor').forEach(el => el.setAttribute('aria-selected', String(+el.dataset.i === i)));
    const el = lista.querySelector(`#gk-o-${i}`);
    if (el) { q.setAttribute('aria-activedescendant', el.id); el.scrollIntoView({ block: 'nearest' }); }
    else q.removeAttribute('aria-activedescendant');
  }

  function nyit() {
    const r = q.getBoundingClientRect();
    const w = Math.min(460, window.innerWidth - 24);
    lista.style.top = `${r.bottom + 6}px`;
    lista.style.left = `${Math.max(12, Math.min(r.right - w, window.innerWidth - w - 12))}px`;
    lista.style.width = `${w}px`;
    if (!lista.matches(':popover-open')) lista.showPopover();
    q.setAttribute('aria-expanded', 'true');
  }
  function zar() {
    if (lista.matches(':popover-open')) lista.hidePopover();
    q.setAttribute('aria-expanded', 'false');
    q.removeAttribute('aria-activedescendant');
  }

  function valaszt(i) {
    const s = sorok[i];
    if (!s) return;
    if (s.t === 'emp' || s.t === 'ugy') {
      const leg = (Settings.getUser('kereso_legutobb', []) || []).filter(x => !(x.t === s.t && x.id === s.id));
      Settings.setUser('kereso_legutobb', [{ t: s.t, id: s.id }, ...leg].slice(0, 5));
    }
    q.value = '';
    zar();
    q.blur();
    try { s.fn(); } catch (err) { BevLogger.error('KERESO', 'Megnyitás a keresőből', err.message, ''); toast(err.message, 'error'); }
  }

  q.addEventListener('input', () => { clearTimeout(idozito); idozito = setTimeout(rajzol, 80); });
  q.addEventListener('focus', rajzol);
  q.addEventListener('blur', () => { clearTimeout(idozito); idozito = 0; zar(); });
  q.addEventListener('keydown', e => {
    const n = sorok.length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!lista.matches(':popover-open')) rajzol();
      if (n) jelol(e.key === 'ArrowDown' ? (akt + 1) % n : (akt - 1 + n) % n);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (idozito) rajzol();   // a késleltetett rajzolás előtt is a friss szöveg találata nyíljon
      valaszt(akt < 0 ? 0 : akt);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (q.value) { q.value = ''; rajzol(); } else { zar(); q.blur(); }
    }
  });
  // A sorra kattintás ne vegye el a fókuszt a mezőtől (különben a blur előbb bezárná)
  lista.addEventListener('mousedown', e => e.preventDefault());
  lista.addEventListener('click', e => { const el = e.target.closest('.gk-sor'); if (el) valaszt(+el.dataset.i); });
  window.addEventListener('resize', () => { if (lista.matches(':popover-open')) nyit(); });

  return {
    elerheto,
    /** Ctrl+K: a mező, a régi szöveg kijelölve. */
    fokusz() { if (!elerheto()) return false; q.focus(); q.select(); return true; },
  };
})();

/**
 * A billentyűparancsok egy helyen (U5): a `?` és a fiókmenü ezt mutatja. Új parancsnál
 * ide is kerüljön egy sor — a lenti `keydown`-kezelő mellett.
 */
const PARANCSOK = [
  ['Ctrl+K', 'Keresés mindenben: dolgozó, ügy, EH szám'],
  ['/', 'A lista szűrője'],
  ['Alt+1 … 9', 'Az oldalsáv első kilenc eleme'],
  ['Alt+←', 'Vissza az előző helyre (a nézet, és ha ügyre ugrottál, az előző ügy)'],
  ['Ctrl+I', 'Iratok készítése (a kijelölt dolgozóknak, ügyeknek)'],
  ['Ctrl+Enter', 'Az akta fő gombja (például a következő lépés rögzítése)'],
  ['Ctrl+B', 'Oldalsáv elrejtése, előhozása'],
  ['↑ ↓, Enter', 'Lépés a listában, megnyitás'],
  ['Esc', 'Bezárás, mégse'],
  ['?', 'Ez a lista'],
];
function parancsok() {
  document.getElementById('fiok-menu')?.hidePopover?.();
  showDialog({
    title: 'Billentyűparancsok',
    body: `<table class="parancsok">${PARANCSOK.map(([k, m]) =>
      `<tr><td>${k.split(', ').map(x => `<kbd>${escHtml(x)}</kbd>`).join(', ')}</td><td>${escHtml(m)}</td></tr>`).join('')}</table>`,
    footer: '<button class="btn btn-primary btn-sm" data-zar>Bezárás</button>',
  });
}
document.getElementById('parancsok-btn').addEventListener('click', parancsok);

/** Gépelés közben a billentyűparancsok nem futnak (a `/` betű, nem parancs). */
const gepel = el => el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable);

document.addEventListener('keydown', e => {
  // Alt+←/→: a böngésző lapozna, és elhagyná az appot — mindig elkapjuk. A ← a Vissza (U7).
  if (e.altKey && !e.ctrlKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    e.preventDefault();
    if (e.key === 'ArrowLeft' && !document.querySelector('dialog[open]')) visszaLep();
    return;
  }
  // Nyitott lap (ablak, Iratok-lap) alatt a fő terület parancsai nem futnak
  if (document.querySelector('dialog[open]')) return;
  // Alt+1…9: a LÁTHATÓ oldalsáv n-edik eleme. AltGr (= Ctrl+Alt a Windowson)
  // mellett nem reagál: a magyar billentyűzeten az AltGr+1…4 jelet ír a mezőbe.
  if (e.altKey && !e.ctrlKey && !e.metaKey) {
    const cel = DocgenKeret.altFul(e.key, navSzakaszok().flatMap(s => s.elemek.filter(x => !x.szulo).map(x => x.id)));
    if (cel) { e.preventDefault(); navValt(cel); }
    return;
  }
  // Ctrl+Enter: az akta fő gombja (mezőből is — a mező épp a gomb adata; D3–D4)
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.altKey) {
    const fo = document.querySelector('.tab-content.active .cv-akta [data-fo]');
    if (fo && !fo.disabled) { e.preventDefault(); fo.click(); }
    return;
  }
  // Ctrl+K: a globális kereső (mezőből is: a mezőben a Ctrl+K nem ír semmit)
  if (e.ctrlKey && !e.altKey && !e.shiftKey && (e.key === 'k' || e.key === 'K')) {
    if (Kereso.fokusz()) e.preventDefault();
    return;
  }
  // Ctrl+B: oldalsáv (a Ctrl+\ magyar billentyűzeten AltGr-rel jönne — átnézés 18.)
  if (e.ctrlKey && !e.altKey && !e.shiftKey && (e.key === 'b' || e.key === 'B')) { e.preventDefault(); sbAllit(); return; }
  // Ctrl+I: Iratok-lap
  if (e.ctrlKey && !e.altKey && !e.shiftKey && (e.key === 'i' || e.key === 'I')) {
    if (!visibleTabs().includes('docgen')) return;
    e.preventDefault();
    iratok();
    return;
  }
  if (e.key === 'Escape' && document.body.classList.contains('sb-alt')
      && window.matchMedia('(max-width: 999px)').matches) { sbAllit(false); return; }
  // `?`: a billentyűparancsok listája (U5)
  if (e.key === '?' && !e.ctrlKey && !e.altKey && !gepel(document.activeElement)) { e.preventDefault(); parancsok(); return; }
  // `/`: keresés — az eszköztár keresője, vagy a fül első keresőmezője
  if (e.key === '/' && !e.ctrlKey && !e.altKey && !gepel(document.activeElement)) {
    const q = document.querySelector('#tb-slot .tsearch input')
           || document.querySelector('.tab-content.active input[type="search"], .tab-content.active input[id$="search"], .tab-content.active input[placeholder^="Keres"]');
    if (q) { e.preventDefault(); q.focus(); q.select?.(); }
  }
});

// ── Toast ─────────────────────────────────────────────────────────────────
// Állapotsor (TERV-ux-felulvizsgalat.md 3.2, A2d). A hívás a régi —
// toast(msg, type) — plusz opcionálisan: toast(msg, type, { action: { label, fn }, ms }).
// - siker/info: 6 s, egérre vagy fókuszra megáll;
// - hiba: role="alert", megmarad, amíg be nem zárják;
// - legfeljebb 3 egyszerre; a ✓/⚠ előtag nem kell (a szín és a felirat mondja).
// HUD (D2): ugyanez a hívás, sötét lebegő sáv alul középen. `opts.undo`: egy
// „Visszavonás” gomb 8 s-ig (TERV-ux-d-asztali.md 1.3: alapértelmezés + visszavonás).
// `opts.open`: egy második gomb (pl. „Megnyitás” a díj kötegére).
window.toast = function(msg, type = '', opts = {}) {
  const c = document.getElementById('toast-container');
  const hiba = type === 'error';
  if (opts.undo && !opts.action) opts = Object.assign({ ms: 8000 }, opts, { action: { label: 'Visszavonás', fn: opts.undo } });
  // Hibánál egy kattintással menthető hibajelentés (TERV-felulet-es-kimenet.md 4.6)
  if (hiba && !opts.action) opts = Object.assign({}, opts, { action: { label: 'Hibajelentés mentése', fn: () => hibajelentes(msg) } });
  const t = document.createElement('div');
  t.className = 'toast' + (type ? ' ' + type : '');
  t.setAttribute('role', hiba ? 'alert' : 'status');
  const szoveg = document.createElement('span');
  szoveg.className = 'toast__msg';
  szoveg.textContent = String(msg).replace(/^\s*[✓✔⚠]\uFE0F?\s*/u, '');
  t.appendChild(szoveg);
  for (const a of [opts.open, opts.action].filter(Boolean)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'toast__act';
    b.textContent = a.label;
    b.addEventListener('click', () => { t.remove(); a.fn(); });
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

// ── Generált fájl megnyitása (R13) ──────────────────────────────────────────
// Nem kell érte a dolgozó mappájába menni. PDF: új lapon, a böngésző
// PDF-nézőjében. Word-irat: a Word az EREDETIT nyitja (`ms-word:ofe|u|file:///…`),
// ha ezen a gépen meg van adva a kimeneti mappa helye — a böngésző abszolút utat
// nem ad, ezért egyszer be kell írni; különben másolat letöltése.
// `rel`: a fájl útja a kimeneti mappán belül (perjellel); `fajl`: a tartalom, ha
// már a memóriában van (Blob) — különben a kimeneti mappából olvassuk.
// Ékezetes útnál nem: a Chrome az ékezetet %XX-ként adja át, a Word pedig a
// fájl-URL-ből csak az ASCII-kódot fejti vissza („Érvénytelen a könyvtárnév”;
// Word 16-tal kipróbálva). Ezért ékezet nélküli a mentett név; ha a mappa útja
// mégis ékezetes (dolgozó neve, mentés helye), másolat.
window.fajlMegnyit = async function({ nev, rel = '', fajl = null }) {
  const docx = /\.docx?$/i.test(nev);
  const word = docx && rel && !/[^\x00-\x7f]/.test(FsService.kimenetUt() + rel);
  if (word && FsService.kimenetUt()) { wordbenNyit(nev, rel); return; }
  if (word) { wordUtKerdes(nev, rel); return; }
  try {
    const blob = fajl || await kimenetbol(rel);
    if (/\.pdf$/i.test(nev)) {
      const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      if (window.open(url, '_blank')) return;
    }
    saveAs(blob, nev);
    if (docx) toast('Másolat letöltve: ékezetes útvonalú fájlt a Word a böngészőből nem tud megnyitni.');
  } catch (e) {
    toast(`A fájl nem nyitható meg: ${e.message}`, 'error');
  }
};

/** A fájl a kimeneti mappából (kattintásban: az engedély felhasználói gesztushoz kötött). */
async function kimenetbol(rel) {
  const h = await FsService.loadHandle('output_dir').catch(() => null);
  if (!h || !await FsService.verifyPermission(h)) throw new Error('a mentés helye nincs megnyitva');
  return (await FsService.fileAt(h, rel)).getFile();
}

function wordbenNyit(nev, rel) {
  location.href = 'ms-word:ofe|u|' + FsService.fileUrl(FsService.kimenetUt(), rel);
  toast(`Megnyitás a Wordben: ${nev}`, '', { action: { label: 'Mappa helye…', fn: () => wordUtKerdes(nev, rel) } });
}

function wordUtKerdes(nev, rel) {
  showDialog({
    title: 'Word-irat megnyitása',
    body: `<p style="margin:0 0 10px">A Word az eredeti iratot nyitja meg, ha megadod, hol van ezen a gépen
        a mentés helye (a mappa, amelyben a dolgozók mappái vannak). A böngésző ezt nem látja, ezért egyszer kell beírni.</p>
      <input type="text" class="field-input" id="fm-ut" style="width:100%" autocomplete="off" spellcheck="false"
        aria-label="A mentés helye ezen a gépen" placeholder="pl. C:\\Users\\…\\09_OIF_kerelmek"
        value="${escHtml(FsService.kimenetUt())}">`,
    footer: `<button type="button" class="btn btn-primary" id="fm-ok">Megnyitás a Wordben</button>
      <button type="button" class="btn" id="fm-masolat">Másolat letöltése</button>
      <button type="button" class="btn" id="fm-megse">Mégse</button>`,
  });
  const be = document.getElementById('fm-ut');
  const ok = () => {
    if (!be.value.trim()) { be.focus(); return; }
    FsService.kimenetUt(be.value);
    closeDialog();
    fajlMegnyit({ nev, rel });  // az új út is lehet ékezetes
  };
  document.getElementById('fm-ok').addEventListener('click', ok);
  // preventDefault: különben az Enter a bezárás után a fókuszba visszakerülő
  // megnyitó gombot is aktiválja, és a Word kétszer indul
  be.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ok(); } });
  document.getElementById('fm-megse').addEventListener('click', closeDialog);
  document.getElementById('fm-masolat').addEventListener('click', async () => {
    closeDialog();
    try { saveAs(await kimenetbol(rel), nev); }
    catch (e) { toast(`A fájl nem tölthető le: ${e.message}`, 'error'); }
  });
  be.focus();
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
  const friss = !dialogEl.open;
  if (friss) dialogEl.showModal();
  if (friss) kinoves(dialogEl.querySelector('.dialog-box'));
  // Fókusz az első mezőre; mező nélkül magára az ablakra (nem egy gombra —
  // egy véletlen Enter ne indítson el semmit)
  const box = dialogEl.querySelector('.dialog-box');
  const mezo = box.querySelector('.dialog-body :is(input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea):not([disabled]):not([readonly])');
  (mezo || box).focus();
};

// ── Lap (D2): a nyitó gombból nő ki, rugóval ───────────────────────────────
// A nyitó gomb az utolsó lenyomott (egér) vagy Enterrel/Szóközzel indított gomb.
// Ha nincs (billentyűparancs, belépéskori ablak), felülről csúszik be.
let nyitoGomb = null;
document.addEventListener('pointerdown', e => { nyitoGomb = e.target.closest('button, a, [role="button"], .nav-i, label'); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') nyitoGomb = document.activeElement; }, true);

window.kinoves = kinoves;
function kinoves(box) {
  if (!box) return;
  const cel = box.getBoundingClientRect();
  const g = nyitoGomb && nyitoGomb.isConnected && !dialogEl.contains(nyitoGomb) ? nyitoGomb.getBoundingClientRect() : null;
  nyitoGomb = null;
  const dx = g && g.width ? (g.left + g.width / 2) - (cel.left + cel.width / 2) : 0;
  const dy = g && g.width ? (g.top + g.height / 2) - (cel.top + cel.height / 2) : -24;
  const s0 = g && g.width ? Math.max(.2, Math.min(1, g.width / cel.width)) : .96;
  const rugo = DocgenKeret.Spring(0, (p, kesz) => {
    if (kesz) { box.style.transform = ''; box.style.opacity = ''; return; }
    const q = 1 - p;
    box.style.transform = `translateX(-50%) translate(${dx * q}px, ${dy * q}px) scale(${s0 + (1 - s0) * p})`;
    box.style.opacity = String(Math.min(1, .2 + p * 1.6));
  }, { response: .34, damping: .86 });
  rugo.to(1);
}

/**
 * Menü egy gomb alatt (D2): `elemek` = [{ label, fn, danger, disabled, k }] vagy '-'.
 * Natív popover: kívül kattintás és Esc zár; ↑↓ lépked, a fókusz az első elemen.
 */
window.nyitMenu = function(gomb, elemek) {
  let m = document.getElementById('menu-pop');
  if (!m) {
    m = document.createElement('div');
    m.id = 'menu-pop'; m.className = 'menu'; m.setAttribute('popover', ''); m.setAttribute('role', 'menu');
    m.addEventListener('keydown', e => {
      if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return;
      e.preventDefault();
      const bs = [...m.querySelectorAll('button:not([disabled])')];
      const i = bs.indexOf(document.activeElement);
      bs[(i + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length]?.focus();
    });
    // Mikor és melyik gombé zárult be (a bezárás szinkron, a kattintás előtt fut)
    m.addEventListener('beforetoggle', e => { if (e.newState === 'closed') m._zarva = { gomb: m._gomb, t: performance.now() }; });
    // A gombot tartalmazó ablakban maradjon (top layer), különben a body-ban
    document.body.appendChild(m);
  }
  if (m.matches(':popover-open')) m.hidePopover();
  // Saját gombja zárja (átnézés 17.): a gomb lenyomásakor a popover magától
  // bezárul (light dismiss), mire a kattintás ideér — ilyenkor ne nyíljon újra.
  if (m._zarva && m._zarva.gomb === gomb && performance.now() - m._zarva.t < 400) return;
  m._gomb = gomb;
  m.innerHTML = '';
  for (const e of elemek) {
    if (e === '-') { m.appendChild(document.createElement('hr')); continue; }
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'menuitem');
    b.disabled = !!e.disabled;
    if (e.danger) b.className = 'danger';
    b.innerHTML = `${escHtml(e.label)}${e.k ? `<span class="k">${escHtml(e.k)}</span>` : ''}`;
    if (e.title) b.title = e.title;
    b.addEventListener('click', () => { m.hidePopover(); e.fn(); });
    m.appendChild(b);
  }
  const dlg = gomb.closest('dialog');
  (dlg || document.body).appendChild(m);
  m.showPopover();
  // A gomb alatti vagy — ha ott kevés a hely — a fölötti nagyobb helyre kerül,
  // legfeljebb akkora magasan; ami így sem fér ki, görgethető (overflow-y: auto:
  // a görgetősáv csak akkor jelenik meg, ha tényleg kell).
  const r = gomb.getBoundingClientRect();
  m.style.maxHeight = '';
  const lent = innerHeight - r.bottom - 12, fent = r.top - 12;
  const alatta = m.getBoundingClientRect().height <= lent || lent >= fent;
  m.style.maxHeight = Math.max(80, Math.floor(alatta ? lent : fent)) + 'px';
  const mr = m.getBoundingClientRect();
  m.style.left = Math.max(8, Math.min(innerWidth - mr.width - 8, r.right - mr.width)) + 'px';
  m.style.top = Math.max(8, alatta ? r.bottom + 4 : r.top - mr.height - 4) + 'px';
  m.querySelector('button:not([disabled])')?.focus();
};

/**
 * Csoportosított lista sorai (D3–D7: Ügyek, Hosszabbítások, Ügyállás).
 * `sorok`: [{ id, csop, gc?, t, r, rc, s (kész HTML) }]; `jelolt`: a kijelölt id-k.
 * `gc`: a csoportfejléc saját osztálya (pl. a hosszabbítási sáv színe).
 * Csoportonként saját doboz: így a ragadó fejlécet a következő kitolja, nem takarja.
 */
window.listaSorokHtml = function(sorok, jelolt) {
  let html = '', utolso = null;
  const db = new Map();
  for (const s of sorok) db.set(s.csop, (db.get(s.csop) || 0) + 1);
  for (const s of sorok) {
    if (s.csop != null && s.csop !== utolso) {
      html += `${utolso != null ? '</div>' : ''}<div role="group" aria-label="${escHtml(s.csop)}"><div class="gh${s.gc ? ' ' + s.gc : ''}" role="presentation">${escHtml(s.csop)}<span>${db.get(s.csop)}</span></div>`;
      utolso = s.csop;
    }
    html += `<div class="row" role="option" id="r-${escHtml(s.id)}" data-sel="${escHtml(s.id)}"
      aria-selected="${jelolt.has(s.id)}"><span class="t">${escHtml(s.t)}</span><span class="r ${s.rc || ''}">${escHtml(s.r || '')}</span><span class="s"${s.s ? ` title="${s.s.replace(/<[^>]*>/g, '')}"` : ''}>${s.s || ''}</span></div>`;
  }
  return utolso != null ? html + '</div>' : html;
};

/**
 * Újrarajzolás előtt (átnézés 26.): a `gyoker`-en belül fókuszban lévő elem jegye
 * (id vagy a data-* attribútumai). A visszaadott függvény a rajzolás után az új
 * DOM-ban ugyanazt fókuszálja, ha közben más nem vitte el a fókuszt.
 */
window.fokuszJegy = function(gyoker) {
  const f = document.activeElement;
  if (!f || f === gyoker || !gyoker.contains(f)) return () => {};
  const adat = [...f.attributes].filter(a => a.name.startsWith('data-')).map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join('');
  const sel = f.id ? `#${CSS.escape(f.id)}` : adat && f.tagName.toLowerCase() + adat;
  return () => { if (sel && !gyoker.contains(document.activeElement)) gyoker.querySelector(sel)?.focus({ preventScroll: true }); };
};

/**
 * A lista kattintása és billentyűi: ↑↓ Home End léptet (Shift: tartomány),
 * Enter az akta első mezőjére/gombjára visz. `valaszt(id, {ctrlKey, shiftKey})`.
 * `torol` (V6, ahol kijelölés nélkül összesítő látszik): a kijelölt sorra újra
 * kattintva vagy Esc-re megszűnik a kijelölés.
 */
window.listaKezel = function(lst, valaszt, torol = null) {
  if (!lst) return;
  lst.addEventListener('click', e => {
    const r = e.target.closest('.row[data-sel]');
    if (!r) return;
    if (torol && r.getAttribute('aria-selected') === 'true' && !e.ctrlKey && !e.metaKey && !e.shiftKey) torol();
    else valaszt(r.dataset.sel, e);
  });
  lst.addEventListener('keydown', e => {
    if (torol && e.key === 'Escape' && lst.querySelector('.row[aria-selected="true"]')) { e.preventDefault(); torol(); return; }
    const sorok = [...lst.querySelectorAll('.row[data-sel]')];
    if (!sorok.length) return;
    const most = lst.querySelector('.row[aria-selected="true"]');
    const i = sorok.indexOf(most);
    const lep = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: sorok.length - 1 }[e.key];
    if (lep != null) {
      e.preventDefault();
      const cel = sorok[Math.max(0, Math.min(sorok.length - 1, lep))];
      if (cel && cel !== most) valaszt(cel.dataset.sel, { shiftKey: e.shiftKey });
      return;
    }
    if (e.key === 'Enter' && !e.ctrlKey && most) {
      e.preventDefault();
      valaszt(most.dataset.sel, { enter: true });
      // A választás újrarajzolhat: a friss aktát keressük, nem a régi DOM-ot
      const akta = document.querySelector('.tab-content.active .cv-akta');
      // Az első LÁTHATÓ vezérlő (a Beállításokban a rejtett szakaszoké nem)
      [...(akta?.querySelectorAll('input:not([type=hidden]), select, textarea, [data-fo], button:not(.akta-back)') || [])]
        .find(el => el.offsetParent !== null)?.focus();
    }
  });
};

/**
 * Összesítő (V6) az akta helyén, ha nincs kijelölt sor: KPI-csempék és
 * vízszintes sávok. Egy szín (accent); a szám és a felirat szöveg-tinta.
 * `cs`: [[felirat, szám, 'late'?]]; `sorok`: [{ l, n }].
 */
window.dashCsempek = cs => `<div class="ds-tiles">${cs.map(([l, n, cls = '']) =>
  `<div class="ds-tile"><span class="ds-n ${cls}">${n}</span><span class="ds-l">${escHtml(l)}</span></div>`).join('')}</div>`;

window.dashSavok = function(cim, sorok, ures = 'Nincs adat.') {
  const max = Math.max(1, ...sorok.map(s => s.n));
  return `<div class="grp-t">${escHtml(cim)}</div><div class="ds-card">${sorok.length ? sorok.map(s =>
    `<div class="ds-bar"><span class="ds-bl" title="${escHtml(s.l)}">${escHtml(s.l)}</span><span class="ds-bt"><i style="width:${s.n / max * 100}%"></i></span><span class="ds-bn">${s.n}</span></div>`).join('')
    : `<p class="ds-ures">${escHtml(ures)}</p>`}</div>`;
};

/** Darabszám kulcsonként, az első előfordulás sorrendjében; `rang`: csökkenő, a 8. helytől „Többi”. */
window.dashSzamol = function(lista, kulcs, rang = false) {
  const m = new Map();
  for (const x of lista) { const k = kulcs(x); m.set(k, (m.get(k) || 0) + 1); }
  const s = [...m].map(([l, n]) => ({ l, n }));
  if (!rang) return s;
  s.sort((a, b) => b.n - a.n);
  return s.length > 8 ? [...s.slice(0, 7), { l: `Többi (${s.length - 7})`, n: s.slice(7).reduce((t, x) => t + x.n, 0) }] : s;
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
// hívó akkor is megkapja a Mégse-választ. A `close` aszinkron érkezik: ha
// közben új ablak nyílt (closeDialog → showDialog lánc), az már nem erre szól
// — enélkül az új ablak Mégse-je nyomódott meg (Új ügy, adatlap → szerkesztés).
dialogEl.addEventListener('close', () => {
  if (dialogEl.open || dialogEl.classList.contains('hidden')) return;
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
  el.textContent = `Verzió ${v.verzio} · ${v.datum}`;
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
  rajzNav();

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
      + '„proba” jelzést kapnak.';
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
    document.getElementById('fiok-mono').textContent = Auth.isProba() ? 'P' : DocgenKeret.monogram(nev);
    fb.title = szint ? `${nev} · ${szint}` : nev;
  }

  // Helyettesítés (D7): a vezető fiókmenüjében
  const hb = document.getElementById('helyettes-btn');
  if (hb) {
    let vez = false;
    try { const v = Auth.viewer(); vez = !!v && Auth.isLeader(v); } catch { vez = false; }
    hb.hidden = !vez;
    hb.onclick = () => { document.getElementById('fiok-menu')?.hidePopover?.(); AllapotModule.helyettesAblak(); };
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
  SettingsModule.render();   // a kártyái szintfüggők, és csak induláskor rajzolódnak (átnézés 19.)
  switchTab(aktivTab || 'docgen');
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
  // Indulás: a legutóbb használt oldalsáv-elem; ha nincs (vagy már nem látható), az első
  const lathato = navSzakaszok().flatMap(sz => sz.elemek.map(e => e.id));
  const utolso = Settings.getUser('last_nav', '');
  if (lathato.includes(utolso) || (utolso === 'beall' && visibleTabs().includes('settings'))) navValt(utolso);
  else if (lathato.length) navValt(lathato[0]);
  else switchTab(Settings.getUser('last_tab', 'docgen'));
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
