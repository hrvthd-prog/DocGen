'use strict';

// Design-tokenek: kontraszt és a nyers színek kilincse (TERV-ux-felulvizsgalat.md 3.1, A2c).
// Futtatás: node test/tokens.test.js
//
// Amit fog:
//   1. egy token-érték módosítása, amitől a szöveg (4,5:1) vagy a felületi elem
//      — mezőhatár, fókuszgyűrű — (3:1) a WCAG AA alá esik;
//   2. új nyers szín a CSS-ben a tokenek helyett. A számláló csak csökkenhet:
//      ha kevesebb lett, írd át a KORLAT-ot az új számra.

const fs = require('fs');
const path = require('path');

let passed = 0, failed = 0;
const failures = [];
function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (e) {
    console.log(`  ✗ ${name}`); console.log(`    ${e.message}`);
    failed++; failures.push({ name, error: e.message });
  }
}
function assert(c, m) { if (!c) throw new Error(m || 'assertion failed'); }

const CSS = path.join(__dirname, '..', 'css');
const tokensCss = fs.readFileSync(path.join(CSS, 'tokens.css'), 'utf8');
const root = tokensCss.slice(tokensCss.indexOf(':root {'), tokensCss.indexOf('*, *::before, *::after'));

const tok = {};
for (const m of root.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\b/g)) tok[m[1]] = m[2];
tok.white = '#FFFFFF';

function lum(hex) {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function arany(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

console.log('\n[Szöveg: legalább 4,5:1]');
for (const [elo, hatter] of [
  ['c-ink', 'c-page'], ['c-ink', 'c-surface'], ['c-ink-2', 'c-page'], ['c-ink-2', 'c-surface'],
  ['white', 'c-accent'], ['white', 'c-accent-hover'], ['white', 'c-danger'], ['white', 'c-chrome'],
  ['c-chrome-ink-2', 'c-chrome'], ['c-accent', 'c-surface'], ['c-accent', 'c-accent-tint'],
  ['c-ok-ink', 'c-ok-bg'], ['c-warn-ink', 'c-warn-bg'], ['c-err-ink', 'c-err-bg'], ['c-info-ink', 'c-info-bg'],
  ['c-proba-ink', 'c-proba-bg'], ['white', 'c-viewas-bg'], ['white', 'c-ink'], ['white', 'c-warn-ink'],
  // Asztali keret (D1–D2)
  ['c-label', 'c-side'], ['c-label-2', 'c-side'], ['c-label-2', 'c-grouped'], ['c-label-2', 'c-surface'],
  ['c-orange', 'c-surface'], ['c-green-ink', 'c-surface'], ['c-danger', 'c-surface'], ['c-accent', 'c-side'],
]) {
  test(`${elo} / ${hatter}`, () => {
    assert(tok[elo] && tok[hatter], `hiányzó token: ${!tok[elo] ? elo : hatter}`);
    const r = arany(tok[elo], tok[hatter]);
    assert(r >= 4.5, `${r.toFixed(2)}:1 < 4,5:1`);
  });
}

console.log('\n[Felületi elem: legalább 3:1 (WCAG 1.4.11)]');
for (const [elo, hatter] of [
  ['c-field', 'c-surface'], ['c-field', 'c-page'], ['c-accent', 'c-page'], ['white', 'c-chrome'],
]) {
  test(`${elo} / ${hatter}`, () => {
    const r = arany(tok[elo], tok[hatter]);
    assert(r >= 3, `${r.toFixed(2)}:1 < 3:1`);
  });
}

console.log('\n[Nyers színek kilincse]');
// A :root a tokenek helye; azon kívül minden #hex nyers szín. A #fff marad
// (fehér felirat a kitöltött gombon) — azt nem számoljuk.
const KORLAT = 55;
test(`a nyers #hex színek száma legfeljebb ${KORLAT} (csak csökkenhet)`, () => {
  const fajlok = fs.readdirSync(CSS).filter(f => f.endsWith('.css')).map(f => path.join(CSS, f))
    .concat(path.join(__dirname, '..', 'vendor', 'client-picker.css'));
  let db = 0;
  const hol = {};
  for (const f of fajlok) {
    let s = fs.readFileSync(f, 'utf8');
    if (f.endsWith('tokens.css')) s = s.replace(root, '');
    const n = (s.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g) || [])
      .filter(h => !/^#fff(fff)?$/i.test(h)).length;
    if (n) hol[path.basename(f)] = n;
    db += n;
  }
  assert(db <= KORLAT, `${db} nyers szín (${JSON.stringify(hol)}) — használd a tokens.css változóit`);
  if (db < KORLAT) console.log(`    (most ${db}: a KORLAT lejjebb vehető)`);
});

console.log(`\n${'='.repeat(60)}`);
console.log(`Eredmény: ${passed} sikeres / ${failed} hibás (összesen ${passed + failed})`);
if (failed) {
  failures.forEach(f => console.log(`  ✗ ${f.name}: ${f.error}`));
  process.exit(1);
}
console.log('Mind sikeres ✓');
