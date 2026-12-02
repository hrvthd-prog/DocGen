'use strict';

// Mikroszöveg-szótár (TERV-ux-felulvizsgalat.md 5.1, A5e): szakszó a felhasználói
// szövegekben. Futtatás: node test/szotar.test.js
//
// Kilincs: a tiltott szavak száma a kódsorokban (megjegyzés, naplósor és
// azonosító nélkül) csak csökkenhet. Ha átírsz egy helyet, vedd lejjebb a
// KORLAT-ot. Szakértői nézetben maradhat szakszó — az a kivétellista dolga.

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

const TILTOTT = {
  // szó → helyette (5.1)
  'ügyfél':        { re: /[üÜ]gyfél/g,                    helyette: 'dolgozó' },
  'DOCX':          { re: /\bDOCX\b/g,                      helyette: 'Word-irat' },
  'suffix':        { re: /suffix/gi,                       helyette: '„(2)” végződés' },
  'sablonmappa':   { re: /[sS]ablonmappa/g,                helyette: 'a sablonok mappája' },
  'kimenet mappa': { re: /[kK]imenet(i)? mappa/g,          helyette: 'a mentés helye' },
  'xlsx-be':       { re: /xlsx-be/g,                       helyette: 'Táblázat letöltése (Excel)' },
};
// A kilincs: a mostani szám. Csak csökkenhet.
const KORLAT = { 'ügyfél': 0, 'DOCX': 4, 'suffix': 12, 'sablonmappa': 3, 'kimenet mappa': 8, 'xlsx-be': 0 };

// Kódsor, amely a felhasználó elé kerülhet: nem megjegyzés, nem naplósor
const ROOT = path.join(__dirname, '..');
function fajlok(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(d =>
    d.isDirectory() ? fajlok(path.join(dir, d.name)) : d.name.endsWith('.js') ? [path.join(dir, d.name)] : []);
}
const sorok = fajlok(path.join(ROOT, 'js')).concat(path.join(ROOT, 'index.html')).flatMap(f =>
  fs.readFileSync(f, 'utf8').split('\n').map((l, i) => ({ f: path.relative(ROOT, f), i: i + 1, l })))
  .filter(({ l }) => !/^\s*(\/\/|\*|\/\*|<!--)/.test(l) && !/BevLogger\.|console\.|throw new Error\(`?'?[A-Z_]+/.test(l));

console.log('\n[Tiltott szakszó a felhasználói szövegekben — kilincs]');
for (const [szo, { re, helyette }] of Object.entries(TILTOTT)) {
  test(`„${szo}” legfeljebb ${KORLAT[szo]} helyen (helyette: ${helyette})`, () => {
    const hol = sorok.filter(s => s.l.match(re)).map(s => `${s.f}:${s.i}`);
    if (hol.length > KORLAT[szo]) throw new Error(`${hol.length} hely: ${hol.slice(0, 6).join(', ')}`);
    if (hol.length < KORLAT[szo]) console.log(`    (most ${hol.length}: a KORLAT lejjebb vehető)`);
  });
}

console.log(`\n${'='.repeat(60)}`);
console.log(`Eredmény: ${passed} sikeres / ${failed} hibás (összesen ${passed + failed})`);
if (failed) {
  failures.forEach(f => console.log(`  ✗ ${f.name}: ${f.error}`));
  process.exit(1);
}
console.log('Mind sikeres ✓');
