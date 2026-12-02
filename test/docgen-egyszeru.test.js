'use strict';

// A Dokumentumok egyszerű nézetének tiszta logikája (js/modules/docgen/egyszeru.js).
// Futtatás: node test/docgen-egyszeru.test.js

const fs = require('fs');
const path = require('path');
const vm = require('vm');

let passed = 0, failed = 0;
const failures = [];
function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (e) {
    console.log(`  ✗ ${name}`); console.log(`    ${e.message}`);
    failed++; failures.push({ name, error: e.message });
  }
}
function assertEq(a, b, m) {
  const [x, y] = [JSON.stringify(a), JSON.stringify(b)];
  if (x !== y) throw new Error(`${m || 'assertEq'}: várt ${y}, kapott ${x}`);
}
function section(n) { console.log(`\n[${n}]`); }

const sb = { console };
sb.globalThis = sb;
vm.createContext(sb);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/modules/docgen/egyszeru.js'), 'utf8'), sb);
const E = sb.DocgenEgyszeru;

section('Hiányzó feltételek az „Iratok elkészítése” előtt');

test('üres állapot: dolgozó és sablonmappa', () => {
  const h = E.hianyzik({ selectedClients: [], chosenTemplates: new Set(), templatesDir: null });
  assertEq(h.map(x => x.mi), ['legalább egy dolgozó', 'a sablonok mappája']);
  assertEq(E.hianySzoveg(h), 'Hiányzik: legalább egy dolgozó és a sablonok mappája.');
});

test('van mappa, nincs kijelölt sablon', () => {
  const h = E.hianyzik({ selectedClients: ['a'], chosenTemplates: new Set(), templatesDir: {} });
  assertEq(h.map(x => x.hova), ['#dg-tpl-search']);
});

test('minden megvan: üres lista, üres szöveg', () => {
  const h = E.hianyzik({ selectedClients: ['a'], chosenTemplates: new Set(['x']), templatesDir: {} });
  assertEq(h, []);
  assertEq(E.hianySzoveg(h), '');
});

console.log(`\n${'='.repeat(60)}`);
console.log(`Eredmény: ${passed} sikeres / ${failed} hibás (összesen ${passed + failed})`);
if (failed) {
  failures.forEach(f => console.log(`  ✗ ${f.name}: ${f.error}`));
  process.exit(1);
}
console.log('Mind sikeres ✓');
