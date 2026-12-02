'use strict';

/**
 * A keret (fejléc, fülsor, belépés) tiszta logikája — TERV-ux-felulvizsgalat.md
 * 4.3, A3b. DOM nélkül, Node alatt tesztelhető.
 */
const DocgenKeret = (() => {

  /** Alt+1…9 → a LÁTHATÓ fülsor n-edik füle (a Vezetőnél Alt+1 = Ügyállás). */
  function altFul(key, lathatoFulek) {
    const i = '123456789'.indexOf(String(key));
    return i >= 0 && key.length === 1 && i < lathatoFulek.length ? lathatoFulek[i] : null;
  }

  /** A belépő fióklistája: az ezen a gépen utoljára használt elöl, a többi ábécében. */
  function rendezettFiokok(fiokok, utolso) {
    const r = fiokok.slice().sort((a, b) => a.name.localeCompare(b.name, 'hu'));
    const i = r.findIndex(a => a.name === utolso);
    if (i > 0) r.unshift(r.splice(i, 1)[0]);
    return r;
  }

  return { altFul, rendezettFiokok };
})();

if (typeof globalThis !== 'undefined') globalThis.DocgenKeret = DocgenKeret;
