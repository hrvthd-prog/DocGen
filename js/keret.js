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
   * Az Ügytípusok szakasz elemei futásidőben jönnek (a nyitott ügyek típusai).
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
      // ponytail: D1-ben az Ügyek › Dolgozók nézetre mutat (lejárat + „Új ügy”); D6-ban a Nyilvántartásra költözik
      { id: 'lejaro',   cim: 'Lejáró engedélyek', ikon: 'clock',  tab: 'cases', nezet: 'dolgozok' },
      { id: 'kilepett', cim: 'Kilépettek',        ikon: 'exit',   tab: 'registry', nezet: 'kilepett' },
    ] },
    { szakasz: 'Ügytípusok', tipusok: true, elemek: [] },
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
   * A látható szakaszok a jogok szerint.
   * @param {{lathatoTab: string[], can: (a: string) => boolean,
   *          tipusok?: {key: string, label: string}[]}} o
   *   tipusok: az Ügytípusok szakasz elemei (a nyitott ügyek típusai)
   */
  function lathatoNav({ lathatoTab, can, tipusok = [] }) {
    const lat = e => lathatoTab.includes(e.tab) && (!e.kell || can(e.kell));
    return NAV.map(sz => ({
      szakasz: sz.szakasz,
      elemek: (sz.tipusok
        ? tipusok.map(t => ({ id: 'tipus:' + t.key, cim: t.label, ikon: 'tag', tab: 'cases', nezet: 'ugyek', tipus: t.key }))
        : sz.elemek).filter(lat),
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
   * ügylista a típus elemét kapja; ha nincs pontos egyezés, a fül első eleme.
   */
  function aktivElem(szakaszok, tab, nezet, tipus) {
    if (tab === 'settings') return BEALLITAS.id;
    const mind = szakaszok.flatMap(sz => sz.elemek).filter(e => e.tab === tab);
    const pont = mind.find(e => (e.nezet || null) === (nezet || null) && (e.tipus || null) === (tipus || null))
              || mind.find(e => (e.nezet || null) === (nezet || null) && !e.tipus);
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

  return { NAV, BEALLITAS, lathatoNav, elem, aktivElem, altFul, rendezettFiokok, monogram };
})();

if (typeof globalThis !== 'undefined') globalThis.DocgenKeret = DocgenKeret;
