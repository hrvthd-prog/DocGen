'use strict';

// A keret tiszta logikája (js/keret.js): Alt+szám, a belépő fióksorrendje, a globális kereső.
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

console.log('\n[Oldalsáv: a jogok szerint látható elemek (D1)]');
const ids = sz => sz.flatMap(s => s.elemek.map(e => e.id));
const MIND_TAB = ['docgen', 'registry', 'cases', 'settings', 'allapot', 'hosszabbitas'];
test('admin szakértő: minden elem, az Ügytípusok a nyitott ügyek típusaival', () => {
  const sz = K.lathatoNav({ lathatoTab: MIND_TAB, can: () => true, tipusok: [{ key: 'th', label: 'Hosszabbítás' }] });
  assertEq(ids(sz), ['teendok', 'ugyek', 'tomeges', 'atutal', 'hossz', 'dolgozok', 'lejaro', 'kilepett',
                     'tipus:th', 'allapot', 'iratok']);
  assertEq(sz.map(s => s.szakasz).join(), 'Munka,Nyilvántartás,Kérelmek,Vezetőknek,Eszközök');
});
test('Átutalások csak transfers.use-zal, Iratok (szakértő) csak ui.expert-tel', () => {
  const sz = K.lathatoNav({ lathatoTab: MIND_TAB, can: a => !['transfers.use', 'ui.expert'].includes(a) });
  assertEq(ids(sz).includes('atutal'), false);
  assertEq(ids(sz).includes('iratok'), false);
  assertEq(sz.some(s => ['Kérelmek', 'Bejelentések'].includes(s.szakasz)), false, 'üres szakasz nem látszik');
});
test('vezető: csak az Ügyállás és a Hosszabbítások', () => {
  const sz = K.lathatoNav({ lathatoTab: ['allapot', 'hosszabbitas'], can: () => false });
  assertEq(ids(sz), ['hossz', 'allapot']);
});
test('aktív elem: típusszűrős lista a típusé, különben a nézeté; Beállítások külön', () => {
  const sz = K.lathatoNav({ lathatoTab: MIND_TAB, can: () => true, tipusok: [{ key: 'th', label: 'H' }] });
  assertEq(K.aktivElem(sz, 'cases', 'ugyek', 'th'), 'tipus:th');
  assertEq(K.aktivElem(sz, 'cases', 'ugyek', 'xx'), 'ugyek');
  assertEq(K.aktivElem(sz, 'cases', 'tomeges', null), 'tomeges');
  assertEq(K.aktivElem(sz, 'registry', 'ismeretlen', null), 'dolgozok');
  assertEq(K.aktivElem(sz, 'settings'), 'beall');
  assertEq(K.elem(sz, 'beall').tab, 'settings');
});
test('Kérelmek és Bejelentések rövid névvel; a cél a típus alatt, saját azonosítóval (R16)', () => {
  const sz = K.lathatoNav({ lathatoTab: MIND_TAB, can: () => true, tipusok: [
    { key: 'rp_elso', label: 'Tartózkodási engedély kiadása', kind: 'kerelem',
      celok: [{ key: 'nemzeti_kartya', label: 'Nemzeti Kártya kiadása' }, { key: '-', label: 'Kiadás, engedélytípus nélkül' }] },
    { key: 'szallashely_valtozas', label: 'Szálláshelyváltozás bejelentése', kind: 'bejelentes' },
    { key: 'sajat', label: 'Saját, nagyon hosszú nevű ügytípus' }] });
  assertEq(sz.map(s => s.szakasz).join(), 'Munka,Nyilvántartás,Kérelmek,Bejelentések,Vezetőknek,Eszközök');
  const k = sz.find(s => s.szakasz === 'Kérelmek').elemek;
  assertEq(k.map(e => e.cim).join('|'), 'Kiadás|Nemzeti Kártya|Nincs megadva|Saját, nagyon hosszú nevű ügytípus');
  assertEq(k[0].teljes, 'Tartózkodási engedély kiadása');
  assertEq(k[0].kinyithato, true);
  assertEq(k[1].id, 'tipus:rp_elso:nemzeti_kartya');
  assertEq(k[1].szulo, 'tipus:rp_elso');
  assertEq(sz.find(s => s.szakasz === 'Bejelentések').elemek[0].cim, 'Szálláshely');
  assertEq(K.aktivElem(sz, 'cases', 'ugyek', 'rp_elso', 'nemzeti_kartya'), 'tipus:rp_elso:nemzeti_kartya');
  assertEq(K.aktivElem(sz, 'cases', 'ugyek', 'rp_elso', 'eu_kek_kartya'), 'tipus:rp_elso', 'nem látható cél: a típusé');
  assertEq(K.aktivElem(sz, 'cases', 'ugyek', 'rp_elso'), 'tipus:rp_elso');
});
test('monogram', () => {
  assertEq(K.monogram('Kiss Anna'), 'KA');
  assertEq(K.monogram('  dela Cruz Angelica '), 'DC');
  assertEq(K.monogram(''), '');
});

console.log('\n[Rugó (D2)]');
function idoGep(reduced = false) {
  let t = 0, sor = [];
  return { reduced, raf: f => { sor.push(f); return sor.length; }, caf: () => { sor = []; }, now: () => t,
    fut(ms) { while (sor.length && t < ms) { t += 16; const f = sor.shift(); f(t); } } };
}
test('a célra áll be, és a végén kész jelzést ad', () => {
  const g = idoGep(); let utolso = null, kesz = false;
  const s = K.Spring(0, (x, k) => { utolso = x; kesz = k; }, {}, g);
  s.to(1); g.fut(3000);
  assertEq([utolso, kesz], [1, true]);
});
test('mozgás közben új cél: onnan folytatja, nem ugrik', () => {
  const g = idoGep(); const xs = [];
  const s = K.Spring(0, x => xs.push(x), {}, g);
  s.to(1); g.fut(100);
  const kozben = s.value;
  s.to(0); g.fut(116);
  if (!(kozben > 0 && Math.abs(xs[xs.length - 1] - kozben) < .2)) throw new Error(`ugrás: ${kozben} → ${xs[xs.length - 1]}`);
  g.fut(4000);
  assertEq(s.value, 0);
});
test('csökkentett mozgás: azonnal a célon', () => {
  const g = idoGep(true); let utolso = null;
  const s = K.Spring(0, x => { utolso = x; }, {}, g);
  s.to(5);
  assertEq(utolso, 5);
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

console.log('\n[Globális kereső (TERV-ui-fejlesztesek.md G1)]');
// Az EmployeeRepo.keresoForma mása a teszthez: ékezet nélkül, kisbetűvel, ı → i
const forma = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ı/g, 'i');
const D = [
  { id: 'a', nev: 'Yılmaz Mehmet', torzsszam: '40184' },
  { id: 'b', nev: 'Nguyễn Thị Hạnh', torzsszam: '40100' },
  { id: 'c', nev: 'Phạm Thu Trang', torzsszam: '40121' },
  { id: 'd', nev: 'Kovács Pham', torzsszam: '40999', kilepett: true },
  { id: 'e', nev: 'Ampham Béla', torzsszam: '41000' },
  { id: 'f', nev: 'Szabó Ödön', torzsszam: '42000' },   // csak egy egyéb mezőben talált
];
const rs = (q, l = D) => K.keresoRangsor(q, l, forma).map(d => d.id);
test('névkezdet elöl, ékezet nélkül is: „pham” → Phạm, aztán a név belseje, a kilépett a végén', () => {
  assertEq(rs('pham', [D[3], D[4], D[2]]), ['c', 'e', 'd']);
});
test('szórend mindegy: „thi nguyen” és „yilmaz”', () => {
  assertEq(rs('thi nguyen', [D[0], D[1]]), ['b', 'a']);
  assertEq(rs('yilmaz', [D[2], D[0]]), ['a', 'c']);
});
test('törzsszám: a névtalálat után, az egyéb mező előtt', () => {
  assertEq(rs('401', [D[5], D[2]]), ['c', 'f']);
});
test('azonos szinten ábécében', () => {
  assertEq(rs('t', [D[2], D[1]]), ['b', 'c']);
});
test('miért: a nem névben talált szó mezője; névnél és törzsszámnál nincs', () => {
  const mezok = [['Munkakör', 'gépkezelő'], ['Útlevélszám', 'P7100111']];
  assertEq(K.keresoMiert('p71', D[2], mezok, forma), ['Útlevélszám', 'P7100111']);
  assertEq(K.keresoMiert('pham', D[2], mezok, forma), null);
  assertEq(K.keresoMiert('40121', D[2], mezok, forma), null);
  assertEq(K.keresoMiert('gepkez pham', D[2], mezok, forma), ['Munkakör', 'gépkezelő']);
  assertEq(K.keresoMiert('xyz', D[2], mezok, forma), null);
});
test('ugrás: az oldalsáv elemei szókezdetre („lejár” → Lejáró engedélyek; üres → semmi)', () => {
  const el = [{ id: 'lejaro', cim: 'Lejáró engedélyek' }, { id: 'hossz', cim: 'Hosszabbítások' },
              { id: 'tipus:x', cim: 'Hosszabbítás', teljes: 'Tartózkodási engedély — meghosszabbítás' }];
  assertEq(K.keresoUgras('lejar', el, forma).map(e => e.id), ['lejaro']);
  assertEq(K.keresoUgras('hossz', el, forma).map(e => e.id), ['hossz', 'tipus:x']);
  assertEq(K.keresoUgras('engedely', el, forma).map(e => e.id), ['lejaro', 'tipus:x']);
  assertEq(K.keresoUgras('  ', el, forma), []);
});

console.log(`\n${'='.repeat(60)}`);
console.log(`Eredmény: ${passed} sikeres / ${failed} hibás (összesen ${passed + failed})`);
if (failed) {
  failures.forEach(f => console.log(`  ✗ ${f.name}: ${f.error}`));
  process.exit(1);
}
console.log('Mind sikeres ✓');
