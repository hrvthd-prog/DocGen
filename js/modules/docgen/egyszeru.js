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
      h.push({ mi: 'legalább egy dolgozó', hova: '#dg-choose-clients' });
    }
    if (!st.templatesDir) {
      h.push({ mi: 'a sablonok mappája', hova: '#dg-set-dir' });
    } else if (!st.chosenTemplates || !st.chosenTemplates.size) {
      h.push({ mi: 'legalább egy sablon', hova: '#dg-tpl-search' });
    }
    return h;
  }

  /** „Hiányzik: legalább egy dolgozó és legalább egy sablon.” — vagy üres. */
  function hianySzoveg(lista) {
    if (!lista.length) return '';
    const mik = lista.map(x => x.mi);
    const osszefuzve = mik.length > 1 ? `${mik.slice(0, -1).join(', ')} és ${mik[mik.length - 1]}` : mik[0];
    return `Hiányzik: ${osszefuzve}.`;
  }

  return { hianyzik, hianySzoveg };
})();

if (typeof globalThis !== 'undefined') globalThis.DocgenEgyszeru = DocgenEgyszeru;
