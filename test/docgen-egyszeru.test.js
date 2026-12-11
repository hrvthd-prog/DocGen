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
// A kereső a nyilvántartás ékezetlenítőjét használja (EmployeeRepo.keresoForma)
vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/services/employee-repo.js'), 'utf8')
  + '\nglobalThis.EmployeeRepo = EmployeeRepo;', sb);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/modules/docgen/egyszeru.js'), 'utf8'), sb);
const E = sb.DocgenEgyszeru;

section('Hiányzó feltételek az „Iratok elkészítése” előtt');

test('üres állapot: dolgozó és sablonmappa', () => {
  const h = E.hianyzik({ selectedClients: [], chosenTemplates: new Set(), templatesDir: null });
  assertEq(h.map(x => x.mi), ['legalább egy kiválasztott dolgozó', 'a sablonok mappája']);
  assertEq(E.hianySzoveg(h), 'Hiányzik: legalább egy kiválasztott dolgozó és a sablonok mappája.');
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

section('Összegzés, kereső, előjelölés');

test('összegzés: N × M = K irat', () => {
  assertEq(E.osszegzes(3, 2), '6 irat: 3 dolgozó × 2 sablon');
  assertEq(E.osszegzes(0, 2), '');
});

const SOROK = [
  { id: 'a', nev: 'Nguyễn Thị Hạnh', torzsszam: '40100' },
  { id: 'b', nev: 'Trần Văn Minh', torzsszam: '40107' },
  { id: 'c', nev: 'Kovács Anna', torzsszam: '40142' },
];
test('kereső: ékezet nélkül, a név szavai bármely sorrendben', () => {
  assertEq(E.keres(SOROK, 'hanh nguyen').map(s => s.id), ['a']);
  assertEq(E.keres(SOROK, 'kovacs').map(s => s.id), ['c']);
});
test('kereső: a dekomponálhatatlan betűk is (ı, đ, ł)', () => {
  const sorok = [{ id: 'y', nev: 'Yılmaz Mehmet' }, { id: 'd', nev: 'Đorđević Milan' }, { id: 'l', nev: 'Łukasz Nowak' }];
  assertEq(E.keres(sorok, 'yilmaz').map(s => s.id), ['y']);
  assertEq(E.keres(sorok, 'dordevic').map(s => s.id), ['d']);
  assertEq(E.keres(sorok, 'lukasz').map(s => s.id), ['l']);
});
test('kereső: törzsszám és a datalist „Név (szám)” alakja', () => {
  assertEq(E.keres(SOROK, '40107').map(s => s.id), ['b']);
  assertEq(E.keres(SOROK, 'Trần Văn Minh (40107)').map(s => s.id), ['b']);
  assertEq(E.keres(SOROK, 'nincs ilyen'), []);
});
test('egy dolgozó: egyértelmű találat, több találat, azonos név, nincs, üres', () => {
  assertEq(E.egyDolgozo(SOROK, 'hanh'), { id: 'a' });
  assertEq(E.egyDolgozo(SOROK, 'Trần Văn Minh (40107)'), { id: 'b' });
  assertEq(E.egyDolgozo(SOROK, '  '), {});
  assertEq(/Nincs ilyen dolgozó/.test(E.egyDolgozo(SOROK, 'zzz').hiba), true);
  assertEq(/3 dolgozó illik rá/.test(E.egyDolgozo(SOROK, 'n').hiba), true, E.egyDolgozo(SOROK, 'n').hiba);
  const ketto = SOROK.concat([{ id: 'd', nev: 'Kovács Anna', torzsszam: '40999' }]);
  assertEq(/2 dolgozónak ez a neve/.test(E.egyDolgozo(ketto, 'Kovács Anna').hiba), true);
  assertEq(E.egyDolgozo(ketto, 'Kovács Anna (40999)'), { id: 'd' });
});
test('előjelölés: a nyitott ügyek típusainak sablonjai, csak a meglévők', () => {
  const ts = t => ({ rp_hosszabbitas: ['kerelem', 'igazolas', 'regi-torolt'], rp_elso: ['kerelem'] })[t] || [];
  assertEq(E.elojelolendo(['rp_hosszabbitas', 'rp_elso'], ts, ['kerelem', 'igazolas', 'mas']).sort(), ['igazolas', 'kerelem']);
  assertEq(E.elojelolendo([], ts, ['kerelem']), []);
});

section('A személyválasztó oszlopai');

test('a választó sorában nincs nyers sémakulcs, a négy fő oszlop elöl', () => {
  // A seed séma minden mezője, ahogy a docgen és a Tömeges ügy átadja
  const seed = fs.readFileSync(path.join(__dirname, '../js/schema/seed-schema.js'), 'utf8');
  const ctx = { console };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(seed + '\n;globalThis.SEED_SCHEMA = SEED_SCHEMA;', ctx);
  const mezok = ctx.SEED_SCHEMA.fields;
  const sor = E.valasztoSor({ id: 'x', nev: 'Teszt Elek', mezok, ertekek: {} });
  const kulcsok = new Set(mezok.map(f => f.key));
  const nyers = Object.keys(sor).filter(k => k !== '__id' && kulcsok.has(k));
  assertEq(nyers, [], 'nyers sémakulcs a fejlécben');
  assertEq(Object.keys(sor).slice(1, 5), [...E.VALASZTO_ELSO]);
});

console.log(`\n${'='.repeat(60)}`);
console.log(`Eredmény: ${passed} sikeres / ${failed} hibás (összesen ${passed + failed})`);
if (failed) {
  failures.forEach(f => console.log(`  ✗ ${f.name}: ${f.error}`));
  process.exit(1);
}
console.log('Mind sikeres ✓');
