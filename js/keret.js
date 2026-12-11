'use strict';

/**
 * A keret (oldalsáv, eszköztár, belépés) tiszta logikája — TERV-ux-d-asztali.md
 * 2. fejezet, D1. DOM nélkül, Node alatt tesztelhető.
 */
const DocgenKeret = (() => {

  /**
   * Az oldalsáv elemei. Minden elem egy meglévő fülre (`tab`) és annak egy
   * nézetállapotára (`nezet`) mutat — a fülek modulja változatlan, az oldalsáv
   * csak mély link. `kell`: a fül láthatóságán felül ez a jog is kell.
   * A Kérelmek és a Bejelentések elemei futásidőben jönnek (a nyitott ügyek
   * típusai, fajta szerint — R16).
   */
  const NAV = [
    { szakasz: 'Munka', elemek: [
      { id: 'teendok',  cim: 'Teendők',           ikon: 'check',  tab: 'cases', nezet: 'attekintes' },
      { id: 'ugyek',    cim: 'Minden ügy',        ikon: 'case',   tab: 'cases', nezet: 'ugyek' },
      { id: 'tomeges',  cim: 'Tömeges ügyek',     ikon: 'stack',  tab: 'cases', nezet: 'tomeges' },
      { id: 'atutal',   cim: 'Átutalások',        ikon: 'bank',   tab: 'cases', nezet: 'atutalasok', kell: 'transfers.use' },
      { id: 'hossz',    cim: 'Hosszabbítások',    ikon: 'cal',    tab: 'hosszabbitas' },
    ] },
    { szakasz: 'Nyilvántartás', elemek: [
      { id: 'dolgozok', cim: 'Aktív dolgozók',    ikon: 'people', tab: 'registry', nezet: 'aktiv' },
      { id: 'lejaro',   cim: 'Lejáró engedélyek', ikon: 'clock',  tab: 'registry', nezet: 'lejaro' },
      { id: 'kilepett', cim: 'Kilépettek',        ikon: 'exit',   tab: 'registry', nezet: 'kilepett' },
    ] },
    { szakasz: 'Kérelmek', tipusok: 'kerelem', elemek: [] },
    { szakasz: 'Bejelentések', tipusok: 'bejelentes', elemek: [] },
    { szakasz: 'Vezetőknek', elemek: [
      { id: 'allapot',  cim: 'Ügyállás',          ikon: 'eye',    tab: 'allapot' },
    ] },
    { szakasz: 'Eszközök', elemek: [
      { id: 'iratok',   cim: 'Iratok',            ikon: 'doc',    tab: 'docgen', kell: 'ui.expert' },
    ] },
  ];
  /** A Beállítások nem szakasz: a fogaskerék az oldalsáv alján. */
  const BEALLITAS = { id: 'beall', cim: 'Beállítások', ikon: 'gear', tab: 'settings' };

  /**
   * Rövid nevek az oldalsávban (R16): típus- és célkulcsok. A teljes név a
   * tooltipben és a fejlécben marad; a saját típus a teljes nevét kapja (kipontozva).
   */
  const ROVID = {
    rp_elso: 'Kiadás', rp_hosszabbitas: 'Hosszabbítás', letelepedes: 'Letelepedés',
    szallashely_valtozas: 'Szálláshely', munkaviszony_bejelentes: 'Munkaviszony kezdete',
    munkaviszony_kijelentes: 'Munkaviszony vége', munkaviszony_meg_nem_kezdes: 'Meg nem kezdés',
    adatvaltozas: 'Adatváltozás',
    vendegmunkas: 'Vendégmunkás', nemzeti_kartya: 'Nemzeti Kártya', foglalkoztatasi: 'Foglalkoztatási',
    eu_kek_kartya: 'EU Kék Kártya', csaladi: 'Családi', '-': 'Nincs megadva',
  };

  /**
   * A látható szakaszok a jogok szerint.
   * @param {{lathatoTab: string[], can: (a: string) => boolean,
   *          tipusok?: {key: string, label: string, kind?: string,
   *                     celok?: {key: string, label: string}[]}[]}} o
   *   tipusok: a nyitott ügyek típusai; `kind` szerint a Kérelmek vagy a
   *   Bejelentések alá kerülnek (alapból kérelem). A `celok` (engedélytípusok,
   *   '-' = nincs megadva) a típus alelemei (`szulo`): az oldalsáv csak a
   *   kinyitott típus alatt mutatja őket.
   */
  function lathatoNav({ lathatoTab, can, tipusok = [] }) {
    const lat = e => lathatoTab.includes(e.tab) && (!e.kell || can(e.kell));
    const tipusElemek = fajta => tipusok.filter(t => (t.kind || 'kerelem') === fajta).flatMap(t => {
      const id = 'tipus:' + t.key, alap = { tab: 'cases', nezet: 'ugyek', tipus: t.key };
      const celok = t.celok || [];
      return [Object.assign({ id, cim: ROVID[t.key] || t.label, teljes: t.label, ikon: 'tag', kinyithato: !!celok.length }, alap),
        ...celok.map(c => Object.assign({ id: `${id}:${c.key}`, cim: ROVID[c.key] || c.label, teljes: c.label, cel: c.key, szulo: id }, alap))];
    });
    return NAV.map(sz => ({
      szakasz: sz.szakasz,
      elemek: (sz.tipusok ? tipusElemek(sz.tipusok) : sz.elemek).filter(lat),
    })).filter(sz => sz.elemek.length);
  }

  /** Az elem a látható listában, azonosító szerint (a Beállításokkal együtt). */
  function elem(szakaszok, id) {
    if (id === BEALLITAS.id) return BEALLITAS;
    for (const sz of szakaszok) for (const e of sz.elemek) if (e.id === id) return e;
    return null;
  }

  /**
   * Melyik oldalsáv-elem felel meg egy fül mostani nézetének? A típusszűrős
   * ügylista a típus (céllal a cél) elemét kapja; ha nincs pontos egyezés, a
   * típusé, aztán a nézeté, végül a fül első eleme.
   */
  function aktivElem(szakaszok, tab, nezet, tipus, cel = null) {
    if (tab === 'settings') return BEALLITAS.id;
    const mind = szakaszok.flatMap(sz => sz.elemek).filter(e => e.tab === tab);
    const ny = e => (e.nezet || null) === (nezet || null);
    const pont = mind.find(e => ny(e) && (e.tipus || null) === (tipus || null) && (e.cel || null) === (cel || null))
              || mind.find(e => ny(e) && tipus && e.tipus === tipus && !e.cel)
              || mind.find(e => ny(e) && !e.tipus);
    return (pont || mind[0] || {}).id || null;
  }

  /** Alt+1…9 → a látható oldalsáv n-edik eleme (a Vezetőnél Alt+1 = az első elem). */
  function altFul(key, lathatoElemek) {
    const i = '123456789'.indexOf(String(key));
    return i >= 0 && key.length === 1 && i < lathatoElemek.length ? lathatoElemek[i] : null;
  }

  /** A belépő fióklistája: az ezen a gépen utoljára használt elöl, a többi ábécében. */
  function rendezettFiokok(fiokok, utolso) {
    const r = fiokok.slice().sort((a, b) => a.name.localeCompare(b.name, 'hu'));
    const i = r.findIndex(a => a.name === utolso);
    if (i > 0) r.unshift(r.splice(i, 1)[0]);
    return r;
  }

  /** Monogram a névből (oldalsáv alja, akta fejléce): „Kiss Anna” → „KA”. */
  function monogram(nev) {
    return String(nev || '').trim().split(/\s+/).filter(Boolean).slice(0, 2)
      .map(w => w[0]).join('').toUpperCase();
  }

  /**
   * Rugó (D2, apple-design 3–4.): az állapota az érték + a sebesség, ezért
   * mozgás közben is kaphat új célt, és onnan folytatja — nincs ugrás.
   * `apply(x, kesz)` rajzol; csökkentett mozgásnál azonnal a célra áll.
   * `ido` (raf, now, reduced) csak a tesztnek.
   */
  function Spring(x, apply, { response = .35, damping = 1 } = {}, ido = null) {
    const raf = ido ? ido.raf : (f => requestAnimationFrame(f));
    const caf = ido ? ido.caf : (h => cancelAnimationFrame(h));
    const now = ido ? ido.now : (() => performance.now());
    const reduced = () => ido ? ido.reduced : !!(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
    let v = 0, target = x, h = 0, last = 0;
    const k = (2 * Math.PI / response) ** 2, c = 4 * Math.PI * damping / response;
    const step = t => {
      const dt = Math.min(.05, (t - last) / 1000); last = t;
      for (let i = 0; i < 4; i++) { const hh = dt / 4, a = -k * (x - target) - c * v; v += a * hh; x += v * hh; }
      if (Math.abs(x - target) < .001 && Math.abs(v) < .01) { x = target; v = 0; h = 0; apply(x, true); return; }
      apply(x, false); h = raf(step);
    };
    return {
      get value() { return x; },
      get target() { return target; },
      to(t) {
        target = t;
        if (reduced()) { caf(h); h = 0; x = t; v = 0; apply(x, true); return; }
        if (!h) { last = now(); h = raf(step); }
      },
      set(val) { caf(h); h = 0; x = target = val; v = 0; apply(x, true); },
    };
  }

  // ── Globális kereső (TERV-ui-fejlesztesek.md 2.2, G1) ─────────────────────
  // `forma`: az ékezetlenítő (EmployeeRepo.keresoForma) — a hívó adja, itt nincs függőség.
  const szavai = (q, forma) => forma(q).split(/\s+/).filter(Boolean);

  /**
   * A már szűrt dolgozók sorrendje: elöl, akinek a nevében minden szó egy névrész eleje
   * („pham thu” → Phạm Thu Trang), aztán a törzsszám eleje, aztán a név belseje, végül az
   * egyéb mezőben talált. A kilépettek a végén; azonos szinten ábécében.
   * @param {{nev: string, torzsszam?: string, kilepett?: boolean}[]} dolgozok
   */
  function keresoRangsor(q, dolgozok, forma) {
    const w = szavai(q, forma);
    const rang = d => {
      const nev = forma(d.nev || ''), reszek = nev.split(/\s+/);
      const r = w.every(x => reszek.some(p => p.startsWith(x))) ? 0
        : w.length === 1 && d.torzsszam && forma(String(d.torzsszam)).startsWith(w[0]) ? 1
        : w.every(x => nev.includes(x)) ? 2 : 3;
      return r + (d.kilepett ? 10 : 0);
    };
    return dolgozok.map(d => [rang(d), d])
      .sort((a, b) => a[0] - b[0] || String(a[1].nev).localeCompare(String(b[1].nev), 'hu'))
      .map(x => x[1]);
  }

  /**
   * Miért jött a találat, ha nem a név vagy a törzsszám miatt: az első mező, amelyben a
   * névben nem szereplő szó benne van. `mezok`: [[címke, érték], …] (a név és a törzsszám nélkül).
   * @returns {[string, string]|null}
   */
  function keresoMiert(q, { nev = '', torzsszam = '' }, mezok, forma) {
    const hol = forma(`${nev} ${torzsszam}`);
    const kint = szavai(q, forma).filter(x => !hol.includes(x));
    if (!kint.length) return null;
    return mezok.find(([, v]) => v != null && v !== '' && kint.some(x => forma(String(v)).includes(x))) || null;
  }

  /** Ugrás: az oldalsáv elemei, amelyek nevében minden szó egy szó eleje („lejár” → Lejáró engedélyek). */
  function keresoUgras(q, elemek, forma) {
    const w = szavai(q, forma);
    if (!w.length) return [];
    return elemek.filter(e => [e.cim, e.teljes].filter(Boolean).some(c => {
      const reszek = forma(c).split(/[\s—–-]+/);
      return w.every(x => reszek.some(p => p.startsWith(x)));
    }));
  }

  return { NAV, BEALLITAS, ROVID, lathatoNav, elem, aktivElem, altFul, rendezettFiokok, monogram, Spring,
           keresoRangsor, keresoMiert, keresoUgras };
})();

if (typeof globalThis !== 'undefined') globalThis.DocgenKeret = DocgenKeret;
