'use strict';

/**
 * A Dokumentumok egyszerű nézetének tiszta logikája (TERV-ux-felulvizsgalat.md
 * 3.3, 4.4 — A2d, A3). DOM nélkül, Node alatt tesztelhető.
 */
const DocgenEgyszeru = (() => {

  /**
   * Mi hiányzik az „Iratok elkészítése” előtt? Sorrendben, ahogy a lépések
   * jönnek. Üres lista = indítható. A gomb ezért nem letiltott: kattintásra a
   * hiányzó lépésre ugrik, mellette „Hiányzik: …” (a letiltott gomb nem kap
   * fókuszt, a `title`-je nem elég).
   * @returns {{mi: string, hova: string}[]}  `hova`: a lépés vezérlőjének szelektora
   */
  function hianyzik(st) {
    const h = [];
    if (!st.selectedClients || !st.selectedClients.length) {
      h.push({ mi: 'legalább egy kiválasztott dolgozó', hova: '#dg-choose-clients' });
    }
    if (!st.templatesDir) {
      h.push({ mi: 'a sablonok mappája', hova: '#dg-set-dir' });
    } else if (!st.chosenTemplates || !st.chosenTemplates.size) {
      h.push({ mi: 'legalább egy sablon', hova: '#dg-tpl-search' });
    }
    return h;
  }

  /** „Hiányzik: legalább egy kiválasztott dolgozó és legalább egy sablon.” — vagy üres. */
  function hianySzoveg(lista) {
    if (!lista.length) return '';
    const mik = lista.map(x => x.mi);
    const osszefuzve = mik.length > 1 ? `${mik.slice(0, -1).join(', ')} és ${mik[mik.length - 1]}` : mik[0];
    return `Hiányzik: ${osszefuzve}.`;
  }

  /** A művelet-sáv összegzése: „6 irat: 3 dolgozó × 2 sablon”. Üres, ha nincs mit készíteni. */
  function osszegzes(dolgozoDb, sablonDb) {
    if (!dolgozoDb || !sablonDb) return '';
    return `${dolgozoDb * sablonDb} irat: ${dolgozoDb} dolgozó × ${sablonDb} sablon`;
  }

  // A nyilv\u00e1ntart\u00e1s keres\u0151j\u00e9vel azonos: \u00e9kezet n\u00e9lk\u00fcl, \u00e9s az \u0131/\u0111/\u0142/\u00f8/\u00df is (Y\u0131lmaz, \u0110or\u0111evi\u0107)
  const fold = s => EmployeeRepo.keresoForma(s);

  /**
   * „Kinek?” kereső: név vagy törzsszám. A datalist-ből választott „Név (12345)”
   * alakot is érti. Pontos törzsszám-egyezés elöl, utána a név minden szava.
   * @param {{id, nev, torzsszam}[]} sorok
   */
  function keres(sorok, q) {
    const zarojel = /\(([^()]+)\)\s*$/.exec(String(q || ''));
    const szam = zarojel ? zarojel[1].trim() : String(q || '').trim();
    const pontos = sorok.filter(s => s.torzsszam && String(s.torzsszam) === szam);
    if (pontos.length) return pontos;
    const szavak = fold(zarojel ? String(q).slice(0, zarojel.index) : q).split(/\s+/).filter(Boolean);
    if (!szavak.length) return [];
    return sorok.filter(s => { const n = fold(s.nev); return szavak.every(w => n.includes(w)); });
  }

  /**
   * Egy dolgozó a „Kinek?”-alakú mezőből: `{ id }`, hibánál `{ hiba }`, üres mezőnél `{}`.
   * Azonos nevűek közül nem választ találomra (átnézés 5.): a törzsszám dönt.
   * Az Iratok „Kinek?” mezője és az Új ügy ablak is ezt használja.
   */
  function egyDolgozo(sorok, q) {
    const szoveg = String(q || '').trim();
    if (!szoveg) return {};
    const talalat = keres(sorok, szoveg);
    if (!talalat.length) return { hiba: `Nincs ilyen dolgozó: „${szoveg}”. Próbáld a törzsszámmal.` };
    const pontos = talalat.filter(t => t.nev === szoveg);
    if (pontos.length > 1) return { hiba: `${pontos.length} dolgozónak ez a neve — válassz a listából, vagy írd be a törzsszámát.` };
    if (talalat.length > 1 && !pontos.length) return { hiba: `${talalat.length} dolgozó illik rá — írj többet a nevéből, vagy válassz a listából.` };
    return { id: (pontos[0] || talalat[0]).id };
  }

  /**
   * Az ügytípus listája előjelölve (4.4): a kiválasztott dolgozók nyitott
   * ügyeinek típusaihoz rendelt sablonok — csak a mappában meglévők.
   * @param {string[]} tipusok  a nyitott ügyek típuskulcsai
   * @param {(t: string) => string[]} tipusSablonok
   * @param {string[]} meglevok  a sablonmappa sablonjainak neve
   */
  function elojelolendo(tipusok, tipusSablonok, meglevok) {
    const van = new Set(meglevok);
    const ki = new Set();
    for (const t of new Set(tipusok)) for (const n of (tipusSablonok(t) || [])) if (van.has(n)) ki.add(n);
    return [...ki];
  }

  /**
   * Személyválasztó sor a séma CÍMKÉIVEL, nem nyers kulccsal (4.4, 5.1): elöl
   * Név, Törzsszám, Nyitott ügy, Engedély lejárata; utána a többi mező címkével.
   * A Dokumentumok és a Tömeges ügy választója is ezt használja.
   */
  function valasztoSor({ id, nev, torzsszam = '', nyitottUgy = '', lejarat = '', ertekek = {}, mezok = [], extra = {} }) {
    const sor = { __id: id, 'Név': nev, 'Törzsszám': torzsszam, 'Nyitott ügy': nyitottUgy, 'Engedély lejárata': lejarat };
    for (const f of mezok) {
      const c = (f.label && f.label.hu) || f.key;
      if (!(c in sor)) sor[c] = ertekek[f.key] == null ? '' : ertekek[f.key];
    }
    return Object.assign(sor, extra);
  }
  const VALASZTO_ELSO = ['Név', 'Törzsszám', 'Nyitott ügy', 'Engedély lejárata'];

  return { hianyzik, hianySzoveg, osszegzes, keres, egyDolgozo, elojelolendo, valasztoSor, VALASZTO_ELSO };
})();

if (typeof globalThis !== 'undefined') globalThis.DocgenEgyszeru = DocgenEgyszeru;
