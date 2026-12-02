'use strict';

// A keret tiszta logikája (js/keret.js): Alt+szám és a belépő fióksorrendje.
// Futtatás: node test/keret.test.js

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

const sb = { console };
sb.globalThis = sb;
vm.createContext(sb);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/keret.js'), 'utf8'), sb);
const K = sb.DocgenKeret;

console.log('\n[Alt+szám a látható fülsort követi]');
test('Vezető: Alt+1 = Ügyállás, Alt+2 = Hosszabbítások, Alt+3 = semmi', () => {
  const vez = ['allapot', 'hosszabbitas'];
  assertEq(K.altFul('1', vez), 'allapot');
  assertEq(K.altFul('2', vez), 'hosszabbitas');
  assertEq(K.altFul('3', vez), null);
});
test('admin: Alt+6 a hatodik fül; nem számjegy nem vált', () => {
  const mind = ['docgen', 'registry', 'cases', 'settings', 'allapot', 'hosszabbitas'];
  assertEq(K.altFul('6', mind), 'hosszabbitas');
  assertEq(K.altFul('a', mind), null);
  assertEq(K.altFul('0', mind), null);
});

console.log('\n[A belépő fióksorrendje]');
const F = [{ name: 'Szabó Éva' }, { name: 'Ábel Tamás' }, { name: 'Kiss Anna' }];
test('az utoljára használt elöl, a többi ábécében', () => {
  assertEq(K.rendezettFiokok(F, 'Szabó Éva').map(a => a.name), ['Szabó Éva', 'Ábel Tamás', 'Kiss Anna']);
});
test('ismeretlen vagy üres utolsó: tiszta ábécé', () => {
  assertEq(K.rendezettFiokok(F, '').map(a => a.name), ['Ábel Tamás', 'Kiss Anna', 'Szabó Éva']);
  assertEq(K.rendezettFiokok(F, 'Nincs Ilyen').map(a => a.name), ['Ábel Tamás', 'Kiss Anna', 'Szabó Éva']);
});

console.log(`\n${'='.repeat(60)}`);
console.log(`Eredmény: ${passed} sikeres / ${failed} hibás (összesen ${passed + failed})`);
if (failed) {
  failures.forEach(f => console.log(`  ✗ ${f.name}: ${f.error}`));
  process.exit(1);
}
console.log('Mind sikeres ✓');
