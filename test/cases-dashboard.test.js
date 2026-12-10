'use strict';

// Az Ügyek-áttekintő számításainak tesztjei.
// Futtatás: node test/cases-dashboard.test.js
//
// A felületet böngésző nélkül nem lehet mérni, a mögötte álló számokat viszont
// igen — ezért van a `CasesDashboard.adatok()` elválasztva a `render()`-től.
// A súlypont azon van, amiért az áttekintő egyáltalán készült: hogy meglássa
// azt, ami NINCS (a még el sem indított ügyet), és azt, ami sosem jelez
// magától (a határidő nélküli ügyet).

const fs = require('fs');
const path = require('path');
const vm = require('vm');

let passed = 0, failed = 0;
const failures = [];

async function test(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (e) {
    console.log(`  ✗ ${name}`);
    console.log(`    ${e.message}`);
    failed++; failures.push({ name, error: e.message });
  }
}
function assert(c, m) { if (!c) throw new Error(m || 'assertion failed'); }
function assertEq(a, b, m) {
  if (a !== b) throw new Error(`${m || 'assertEq'}: várt ${JSON.stringify(b)}, kapott ${JSON.stringify(a)}`);
}
function section(n) { console.log(`\n[${n}]`); }

// ── Sandbox ─────────────────────────────────────────────────────────────────
const sandbox = {
  console, Date, Math, JSON, Set, Map, Object, Array, String, Number, Boolean,
  Error, RegExp, Promise, isNaN, parseInt, parseFloat, crypto, setTimeout, clearTimeout,
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

for (const [rel, name] of [
  ['../js/services/employee-repo.js',        'EmployeeRepo'],
  ['../js/schema/case-types.js',             'CaseTypes'],
  ['../js/services/case-repo.js',            'CaseRepo'],
  ['../js/modules/cases/cases-dashboard.js', 'CasesDashboard'],
]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, rel), 'utf8') +
    `\nglobalThis.${name} = ${name};`, sandbox, { filename: rel });
}
const { EmployeeRepo, CaseTypes, CaseRepo, CasesDashboard } = sandbox;
CaseTypes.loadFrom(null);
CasesDashboard.init({ dolgozoNeve: id => id });

const MA = '2026-09-18';

/** Napokkal eltolt ISO dátum a rögzített „mai" naphoz képest. */
function nap(n) {
  const d = new Date(MA);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

async function tisztaAllapot() {
  EmployeeRepo.useBackend(EmployeeRepo.createMemoryBackend());
  CaseRepo.useBackend(CaseRepo.createMemoryBackend());
  await EmployeeRepo.load();
  await CaseRepo.load();
}

function ujDolgozo(fields = {}) {
  return EmployeeRepo.create({
    fields: Object.assign({ surname: 'Nagy', forename: 'Béla' }, fields),
  });
}

function d(extra = {}) { return CasesDashboard.adatok(Object.assign({ ma: MA }, extra)); }

(async () => {

  section('Üres állapot');

  await test('Nyilvántartás nélkül nem hasal el, és nincs teendő', async () => {
    await tisztaAllapot();
    const a = d();
    assertEq(a.ugyekSzama, 0);
    assertEq(a.hianyzo.length, 0);
    assertEq(a.hataridoNelkul.length, 0);
    assertEq(a.vanTeendo, false);
  });

  section('Hiányzó ügyek — ez az áttekintő lényege');

  await test('Lejáró engedély nyitott ügy nélkül megjelenik', async () => {
    await tisztaAllapot();
    ujDolgozo({ expiration_of_rp: nap(40) });
    const a = d();
    assertEq(a.hianyzo.length, 1, 'nem vette észre a lejáró engedélyt');
    assertEq(a.hianyzo[0].daysLeft, 40);
    assertEq(a.vanTeendo, true);
  });

  await test('Ha van nyitott meghosszabbítás, NEM kerül a listára', async () => {
    await tisztaAllapot();
    const e = ujDolgozo({ expiration_of_rp: nap(40) });
    CaseRepo.create({ employeeId: e.id, type: 'rp_hosszabbitas' });
    assertEq(d().hianyzo.length, 0, 'a már elindított ügyet is felvetette');
  });

  await test('A 90 napos horizonton túli lejárat még nem teendő', async () => {
    await tisztaAllapot();
    ujDolgozo({ expiration_of_rp: nap(120) });
    assertEq(d().hianyzo.length, 0, '120 nappal előre is jelzett — ez zaj lenne');
  });

  await test('A horizont széle pontosan a benyújtási ablak nyílása', async () => {
    await tisztaAllapot();
    ujDolgozo({ expiration_of_rp: nap(CasesDashboard.HORIZONT) });
    assertEq(d().hianyzo.length, 1, 'a 90. napon már látszania kell — ekkor nyílik az ablak');
  });

  await test('A MÁR LEJÁRT engedély is bent van, nem esik ki a horizontból', async () => {
    await tisztaAllapot();
    ujDolgozo({ expiration_of_rp: nap(-10) });
    const a = d();
    assertEq(a.hianyzo.length, 1, 'a lejárt engedély kiesett — pont ez a legsúlyosabb eset');
    assert(a.hianyzo[0].daysLeft < 0, `pozitív napszám lejárt engedélynél: ${a.hianyzo[0].daysLeft}`);
  });

  await test('Lejárat nélküli dolgozó nem kerül a listára', async () => {
    await tisztaAllapot();
    ujDolgozo({});
    assertEq(d().hianyzo.length, 0);
  });

  await test('„Nem hosszabbítjuk" jelölésű dolgozó nem teendő', async () => {
    await tisztaAllapot();
    const e = ujDolgozo({ expiration_of_rp: nap(20) });
    ujDolgozo({ forename: 'Anna', expiration_of_rp: nap(30) });
    EmployeeRepo.setNoRenewal(e.id, true);
    const a = d();
    assertEq(a.hianyzo.length, 1, 'a jelölt dolgozó is a listán maradt');
    assert(a.hianyzo[0].employee.id !== e.id, 'épp a jelölt maradt bent');
    EmployeeRepo.setNoRenewal(e.id, false);
    assertEq(d().hianyzo.length, 2, 'a jelölés törlése után nem jött vissza');
  });

  section('Határidő nélküli ügyek — a csendes lyuk');

  await test('A határidő nélküli nyitott ügy külön megjelenik', async () => {
    await tisztaAllapot();
    const e = ujDolgozo();
    const c = CaseRepo.create({ employeeId: e.id, type: 'szallashely_valtozas' });
    assertEq(c.dueAt, null, 'a próbaügy határidőt kapott – más esetet mér a teszt');
    const a = d();
    assertEq(a.hataridoNelkul.length, 1);
    assertEq(a.vanTeendo, true);
  });

  await test('Ez az ügy a sürgősségi számlálókban NEM jelez — ezért kell külön', async () => {
    // A daysLeft null → az urgency 'nyitott' → sosem pirosodik ki. Ha ez a
    // teszt egyszer elbukik, az azt jelenti, hogy a jelzés máshol megoldódott,
    // és ez a blokk feleslegessé vált.
    await tisztaAllapot();
    const e = ujDolgozo();
    CaseRepo.create({ employeeId: e.id, type: 'szallashely_valtozas' });
    const a = d();
    assertEq(a.szamok.lejart, 0);
    assertEq(a.szamok.surgos, 0);
    assertEq(a.hataridoNelkul.length, 1, 'a határidő nélküli ügy sehol nem jelenne meg');
  });

  await test('Határidővel rendelkező ügy nem kerül ide', async () => {
    await tisztaAllapot();
    const e = ujDolgozo();
    CaseRepo.create({ employeeId: e.id, type: 'rp_hosszabbitas', dueAt: nap(30) });
    assertEq(d().hataridoNelkul.length, 0);
  });

  await test('A lezárt ügy nem számít, akkor sem ha nincs határideje', async () => {
    await tisztaAllapot();
    const e = ujDolgozo();
    const c = CaseRepo.create({ employeeId: e.id, type: 'szallashely_valtozas' });
    CaseRepo.setStatus(c.id, CaseTypes.statusesOf('szallashely_valtozas').slice(-1)[0].key,
      { outcome: 'megadva' });
    const a = d();
    assertEq(a.hataridoNelkul.length, 0, 'lezárt ügy is teendőként jelent meg');
  });

  section('Nyitott ügyek állapot szerint');

  await test('Az állapot-bontás ügytípusokon ÁT csoportosít, közös címkével', async () => {
    await tisztaAllapot();
    const e = ujDolgozo();
    // Kérelem és bejelentés: a 'beadva' kulcs címkéje típusonként más
    // („Beadva" / „Benyújtva"), a bontásnak mégis EGY sorba kell tennie.
    const a1 = CaseRepo.create({ employeeId: e.id, type: 'rp_hosszabbitas' });
    const a2 = CaseRepo.create({ employeeId: e.id, type: 'szallashely_valtozas' });
    CaseRepo.setStatus(a1.id, 'beadva');
    CaseRepo.setStatus(a2.id, 'beadva');
    const b = d().allapotok;
    assertEq(b.length, 1, JSON.stringify(b.map(x => [x.key, x.db])));
    assertEq(b[0].key, 'beadva');
    assertEq(b[0].label, 'Beadva');
    assertEq(b[0].db, 2);
  });

  await test('Előkészítés alatt az azonosító hiánya nem hiány', async () => {
    await tisztaAllapot();
    const e = ujDolgozo();
    CaseRepo.create({ employeeId: e.id, type: 'rp_hosszabbitas' });
    const b = d().allapotok;
    assertEq(b[0].key, 'elokeszites');
    assertEq(b[0].iktatoNelkul, 0, 'előkészítés alatt is hiányt jelzett');
    assertEq(b[0].ehNelkul, 0);
  });

  await test('Beadás után viszont számolja, mi hiányzik', async () => {
    await tisztaAllapot();
    const e = ujDolgozo();
    const van = CaseRepo.create({ employeeId: e.id, type: 'rp_hosszabbitas' });
    const nincs = CaseRepo.create({ employeeId: e.id, type: 'rp_hosszabbitas' });
    CaseRepo.update(van.id, { ehNumber: 'EH-1', fileNumber: '106-1-1/2026' });
    CaseRepo.setStatus(van.id, 'beadva');
    CaseRepo.setStatus(nincs.id, 'beadva');
    const b = d().allapotok;
    assertEq(b.length, 1);
    assertEq(b[0].db, 2);
    assertEq(b[0].iktatoNelkul, 1, 'nem pont egy ügynél hiányzik az iktatószám');
    assertEq(b[0].ehNelkul, 1);
  });

  await test('A sorrend a folyamat sorrendje, nem a véletlené', async () => {
    await tisztaAllapot();
    const e = ujDolgozo();
    const k = CaseRepo.create({ employeeId: e.id, type: 'rp_hosszabbitas' });
    CaseRepo.setStatus(k.id, 'elbiralas');
    CaseRepo.create({ employeeId: e.id, type: 'rp_hosszabbitas' });
    assertEq(d().allapotok.map(a => a.key).join(','), 'elokeszites,elbiralas');
  });

  await test('A lezárt ügy nincs benne a bontásban', async () => {
    await tisztaAllapot();
    const e = ujDolgozo();
    const c = CaseRepo.create({ employeeId: e.id, type: 'szallashely_valtozas' });
    CaseRepo.setStatus(c.id, CaseTypes.statusesOf('szallashely_valtozas').slice(-1)[0].key,
      { outcome: 'megadva' });
    assertEq(d().allapotok.length, 0, 'a lezárt ügy is bekerült a nyitottak bontásába');
  });

  section('Benyújtási ablak');

  await test('A nyitott ablakban álló ügy „beadható"-ként számít', async () => {
    await tisztaAllapot();
    // A lejárat 60 nap múlva: az ablak −90..−40 között ideális.
    const e = ujDolgozo({ expiration_of_rp: nap(60) });
    CaseRepo.create({ employeeId: e.id, type: 'rp_hosszabbitas' });
    const a = d();
    assertEq(a.ablak.idealis.length, 1, JSON.stringify(Object.keys(a.ablak).map(k => [k, a.ablak[k].length])));
    assertEq(a.surgetoAblak.length, 0, 'az ideális fázis teendőként jelent meg');
  });

  await test('A záródó ablak sürgető teendő', async () => {
    await tisztaAllapot();
    // 20 nap múlva jár le: a −40 már elmúlt, a −10 még nem → „siess"
    const e = ujDolgozo({ expiration_of_rp: nap(20) });
    CaseRepo.create({ employeeId: e.id, type: 'rp_hosszabbitas' });
    const a = d();
    assertEq(a.ablak.siess.length, 1);
    assertEq(a.surgetoAblak.length, 1);
    assertEq(a.vanTeendo, true);
  });

  await test('A lekésett ablak is sürgető', async () => {
    await tisztaAllapot();
    const e = ujDolgozo({ expiration_of_rp: nap(5) });   // a −10 nap már elmúlt
    CaseRepo.create({ employeeId: e.id, type: 'rp_hosszabbitas' });
    const a = d();
    assertEq(a.ablak.lekesve.length, 1);
    assertEq(a.surgetoAblak.length, 1);
  });

  await test('A korai fázis NEM teendő — ott a helyes a semmittevés', async () => {
    await tisztaAllapot();
    const e = ujDolgozo({ expiration_of_rp: nap(200) });
    CaseRepo.create({ employeeId: e.id, type: 'rp_hosszabbitas' });
    const a = d();
    assertEq(a.ablak.korai.length, 1);
    assertEq(a.surgetoAblak.length, 0);
    assertEq(a.vanTeendo, false, 'a korai fázis teendőként jelent meg');
  });

  await test('Ablak nélküli ügytípus kimarad a bontásból', async () => {
    await tisztaAllapot();
    const e = ujDolgozo({ expiration_of_rp: nap(60) });
    CaseRepo.create({ employeeId: e.id, type: 'szallashely_valtozas' });
    const a = d();
    const ossz = Object.values(a.ablak).reduce((n, x) => n + x.length, 0);
    assertEq(ossz, 0, 'bejelentésre is számolt benyújtási ablakot');
  });

  section('A hatóság csúszása');

  await test('Letelt a 70 napos határidő döntés nélkül — a hatóság csúszik', async () => {
    await tisztaAllapot();
    const e = ujDolgozo();
    // Az érkeztetés 80 napja volt, a határidő tehát 10 napja letelt.
    const c = CaseRepo.create({ employeeId: e.id, type: 'rp_elso', triggerDate: nap(-80) });
    CaseRepo.setStatus(c.id, 'elbiralas', { occurredAt: nap(-75) });

    assertEq(CaseRepo.authorityDelay(CaseRepo.get(c.id), MA), 10);
    const x = d();
    assertEq(x.csuszas.length, 1);
    assertEq(x.csuszas[0].nap, 10);
    assertEq(x.vanTeendo, true, 'a csúszás nem számított teendőnek');
  });

  await test('Határidőn belül, lezárva és határidő nélkül nem csúszás', async () => {
    await tisztaAllapot();
    const e = ujDolgozo();
    const belul = CaseRepo.create({ employeeId: e.id, type: 'rp_elso', triggerDate: nap(-10) });
    const lezart = CaseRepo.create({ employeeId: e.id, type: 'rp_elso', triggerDate: nap(-80) });
    CaseRepo.setStatus(lezart.id, 'lezarva', { outcome: 'megadva', occurredAt: nap(-1) });
    CaseRepo.create({ employeeId: e.id, type: 'rp_elso' });          // nincs határidő

    assertEq(CaseRepo.authorityDelay(CaseRepo.get(belul.id), MA), null);
    assertEq(CaseRepo.authorityDelay(CaseRepo.get(lezart.id), MA), null);
    assertEq(d().csuszas.length, 0);
  });

  await test('Tájékoztató határidő lejárata nem a hatóság csúszása', async () => {
    await tisztaAllapot();
    const e = ujDolgozo();
    // Bejelentés: a dátumot MI írtuk be, hatósági mulasztás nem következik belőle.
    const c = CaseRepo.create({ employeeId: e.id, type: 'szallashely_valtozas',
                                triggerDate: nap(-60) });
    CaseRepo.setStatus(c.id, 'beadva', { occurredAt: nap(-59) });
    assert(CaseRepo.get(c.id).dueAt, 'a bejelentésnek sincs határideje – rossz a fixture');
    assertEq(CaseRepo.authorityDelay(CaseRepo.get(c.id), MA), null);
  });

  section('Hiányzó azonosító — nevesítve');

  await test('Megmondja, kinél és MI hiányzik, és azt is, ami megvan', async () => {
    await tisztaAllapot();
    const e = ujDolgozo();
    const csakEh = CaseRepo.create({ employeeId: e.id, type: 'rp_elso', ehNumber: 'EH18506859' });
    CaseRepo.setStatus(csakEh.id, 'beadva');

    const x = d().azonositoHiany;
    assertEq(x.length, 1);
    assertEq(x[0].hianyzik.join(','), 'iktatószám');
    assertEq(x[0].megvan.join(','), 'EH EH18506859', 'nem érzékelte a felvitt EH számot');
  });

  await test('Ha mindkét szám megvan, nem jelez — és előkészítés alatt sem', async () => {
    await tisztaAllapot();
    const e = ujDolgozo();
    const kesz = CaseRepo.create({ employeeId: e.id, type: 'rp_elso',
      ehNumber: 'EH1', fileNumber: '106-1-12345-2/2026-T' });
    CaseRepo.setStatus(kesz.id, 'elbiralas');
    CaseRepo.create({ employeeId: e.id, type: 'rp_elso' });          // előkészítés

    assertEq(d().azonositoHiany.length, 0,
      'a felvitt iktatószám ellenére hiányt jelzett');
  });

  section('Számlálók');

  await test('A lejárt és a sürgős ügy a megfelelő számlálóba kerül', async () => {
    await tisztaAllapot();
    const e = ujDolgozo();
    // Lejárt: a mi (bejelentési) határidőnk; a kérelem lejárt határideje a hatóság csúszása (átnézés 21.)
    CaseRepo.create({ employeeId: e.id, type: 'szallashely_valtozas', dueAt: nap(-3) });
    CaseRepo.create({ employeeId: e.id, type: 'rp_elso',         dueAt: nap(7) });
    CaseRepo.create({ employeeId: e.id, type: 'letelepedes',     dueAt: nap(120) });
    const a = d();
    assertEq(a.szamok.lejart, 1);
    assertEq(a.szamok.surgos, 1);
    assertEq(a.szamok.nyitott, 3, 'a nyitott szám nem az összes nyitottat adja');
  });

  await test('Lejárt ügy esetén van teendő', async () => {
    await tisztaAllapot();
    const e = ujDolgozo();
    CaseRepo.create({ employeeId: e.id, type: 'rp_hosszabbitas', dueAt: nap(-3) });
    assertEq(d().vanTeendo, true);
  });

  section('Együtt');

  await test('Több teendő egyszerre, keveredés nélkül', async () => {
    await tisztaAllapot();
    const a1 = ujDolgozo({ expiration_of_rp: nap(30) });               // hiányzó ügy
    const a2 = ujDolgozo({ expiration_of_rp: nap(20) });               // záródó ablak
    CaseRepo.create({ employeeId: a2.id, type: 'rp_hosszabbitas' });
    const a3 = ujDolgozo();
    CaseRepo.create({ employeeId: a3.id, type: 'szallashely_valtozas' }); // határidő nélkül

    const a = d();
    assertEq(a.hianyzo.length, 1, 'hiányzó ügyek');
    assertEq(a.hianyzo[0].employee.id, a1.id);
    assertEq(a.surgetoAblak.length, 1, 'sürgető ablak');
    assertEq(a.surgetoAblak[0].ugy.employeeId, a2.id);
    assertEq(a.hataridoNelkul.length, 1, 'határidő nélkül');
    assertEq(a.hataridoNelkul[0].employeeId, a3.id);
    assertEq(a.vanTeendo, true);
  });

  await test('Minden rendben állapot: nyitott ügy van, teendő nincs', async () => {
    await tisztaAllapot();
    const e = ujDolgozo({ expiration_of_rp: nap(200) });
    CaseRepo.create({ employeeId: e.id, type: 'rp_hosszabbitas', dueAt: nap(150) });
    const a = d();
    assertEq(a.ugyekSzama, 1);
    assertEq(a.vanTeendo, false, 'teendőt jelzett, pedig minden rendben van');
  });

  section('Ütköző EH szám / iktatószám');

  await test('a régi adat ütközése teendő, a lezárt ügyé is', async () => {
    await tisztaAllapot();
    const e = ujDolgozo({ expiration_of_rp: nap(200) });
    const ugy = (id, extra) => Object.assign({ id, employeeId: e.id, type: 'rp_hosszabbitas',
      openedAt: nap(-30), dueAt: nap(150), status: 'elokeszites', events: [] }, extra);
    CaseRepo.useBackend(CaseRepo.createMemoryBackend({ version: 1, cases: [
      ugy('u1', { ehNumber: 'EH12345678' }),
      ugy('u2', { ehNumber: 'EH12345678', status: 'lezarva', outcome: 'megadva',
                  closedAt: nap(-5) })] }));
    await CaseRepo.load();
    const a = d();
    assertEq(a.utkozes.length, 1);
    assertEq(a.utkozes[0].cases.length, 2, 'a lezárt ügy kimaradt');
    assertEq(a.vanTeendo, true, 'az ütközés nem számított teendőnek');
  });

  await test('ütközés nélkül nincs blokk', async () => {
    await tisztaAllapot();
    const e = ujDolgozo();
    CaseRepo.create({ employeeId: e.id, type: 'rp_elso', ehNumber: 'EH1' });
    CaseRepo.create({ employeeId: e.id, type: 'rp_hosszabbitas', ehNumber: 'EH2' });
    assertEq(d().utkozes.length, 0);
  });

  section('Teendők: sürgősségi csoportok (TERV-ux-felulvizsgalat.md A5a)');
  await test('lejárt / ezen a héten / később / tájékoztató', () => {
    assertEq(CasesDashboard.surgosseg(-1), 'lejart');
    assertEq(CasesDashboard.surgosseg(0), 'het');
    assertEq(CasesDashboard.surgosseg(7), 'het');
    assertEq(CasesDashboard.surgosseg(8), 'kesobb');
    assertEq(CasesDashboard.surgosseg(null), 'info');
  });

  section('Teendők lista (TERV-ux-d-asztali.md D3)');
  await test('a blokkok egy listában, a sürgős elöl, soronként egy fajta', async () => {
    await tisztaAllapot();
    const e1 = ujDolgozo({ expiration_of_rp: nap(30) });               // nincs ügye
    const e2 = ujDolgozo({ surname: 'Kiss' });
    CaseRepo.create({ employeeId: e2.id, type: 'szallashely_valtozas', dueAt: nap(-2) });   // lejárt
    const l = CasesDashboard.teendoLista(d());
    const csop = l.map(x => x.csopCim);
    assert(csop.indexOf('Lejárt határidő') < csop.indexOf('Nincs még ügye'), csop.join(' | '));
    const uj = l.find(x => x.fajta === 'uj');
    assertEq(uj.empId, e1.id);
    assertEq(uj.jobb, '30 nap');
    const lej = l.find(x => x.csopCim === 'Lejárt határidő');
    assertEq([lej.fajta, lej.jobb, lej.jobbCls].join(','), 'ugy,2 napja lejárt,late');
    assertEq(new Set(l.map(x => x.id)).size, l.length, 'ismétlődő sorazonosító');
  });
  await test('a hatóság csúszása csak a saját csoportjában; a lejárt-csempe sem számolja (átnézés 21.)', async () => {
    await tisztaAllapot();
    const e = ujDolgozo();
    CaseRepo.create({ employeeId: e.id, type: 'rp_elso', dueAt: nap(-3) });   // letelt a 70 nap, döntés nincs
    const a = d();
    const csop = CasesDashboard.teendoLista(a).map(x => x.csopCim);
    assert(csop.includes('A hatóság csúszik') && !csop.includes('Lejárt határidő'), csop.join(' | '));
    assertEq(a.szamok.lejart, 0, 'a csempe a hatóság csúszását is lejártnak számolta');
  });
  await test('az engedélyezés utáni nyitott teendők külön csoportban; a lejárt bejelentés piros (átnézés 3.)', async () => {
    await tisztaAllapot();
    const e = ujDolgozo();
    const u = CaseRepo.create({ employeeId: e.id, type: 'rp_elso' });
    CaseRepo.setStatus(u.id, 'lezarva', { outcome: 'megadva', occurredAt: nap(-10) });   // a bejelentés határideje: nap(-5)
    const sor = () => CasesDashboard.teendoLista(d()).find(x => x.csopCim === 'Engedélyezés utáni teendő');
    assertEq([sor().caseId, sor().jobb, sor().jobbCls].join(','), `${u.id},5 napja lejárt,late`);
    assert(sor().al.includes('bejelentés, SAP-ticket, okmány, másolat, TAJ'), sor().al);
    CaseRepo.setTeendo(u.id, 'bejelentes', true);   // a többi tételnek nincs határideje: marad, de nem piros
    assertEq([sor().jobb, sor().jobbCls].join(','), '4 teendő,');
  });
  await test('ha az EH-szám és az iktatószám is ütközik, a sorazonosító akkor is egyedi (átnézés 28.)', async () => {
    await tisztaAllapot();
    const e = ujDolgozo({ expiration_of_rp: nap(200) });
    const ugy = id => ({ id, employeeId: e.id, type: 'rp_hosszabbitas', openedAt: nap(-30), dueAt: nap(150),
      status: 'elokeszites', events: [], ehNumber: 'EH12345678', fileNumber: '106-1-12345/2026-T' });
    CaseRepo.useBackend(CaseRepo.createMemoryBackend({ version: 1, cases: [ugy('u1'), ugy('u2')] }));
    await CaseRepo.load();
    const l = CasesDashboard.teendoLista(d()).filter(x => x.csopCim === 'Ütköző számok');
    assertEq(l.length, 4, l.map(x => x.al).join(' | '));
    assertEq(new Set(l.map(x => x.id)).size, 4, 'ismétlődő sorazonosító');
  });
  await test('üres állapotban üres lista', async () => {
    await tisztaAllapot();
    assertEq(CasesDashboard.teendoLista(d()).length, 0);
  });

  // ── Összegzés ─────────────────────────────────────────────────────────────
  console.log(`\n${'─'.repeat(60)}`);
  console.log(`${passed} sikeres, ${failed} hibás`);
  if (failed) {
    console.log('\nHibák:');
    failures.forEach(f => console.log(`  • ${f.name}: ${f.error}`));
    process.exit(1);
  }
})().catch(e => {
  console.error('\nA tesztkészlet elszállt:', e && e.stack || e);
  process.exit(1);
});
