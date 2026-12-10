'use strict';

// Egyedi ügyek iratai az Ügyek listából — a böngésző nélkül mérhető rész.
// Futtatás: node test/case-docs.test.js
//
// A kérdések (plans/TERV-egyedi-iratgeneralas.md):
//   - a kérelem iratlistája engedélytípus szerint jön-e, és ha annak nincs
//     saját listája, a típus alaplistáját örökli-e;
//   - a mentett config (régi, purposeTemplates nélküli is) túléli-e a betöltést;
//   - az összesítő terve dolgozónként a helyes sablonokat adja-e.

const fs = require('fs');
const path = require('path');
const vm = require('vm');

let passed = 0, failed = 0;
const failures = [];
const queue = [];

function atest(name, fn) { queue.push({ name, fn }); }
function asection(name) { queue.push({ section: name }); }
function assert(c, m) { if (!c) throw new Error(m || 'assertion failed'); }
function assertEq(a, b, m) {
  const ja = JSON.stringify(a), jb = JSON.stringify(b);
  if (ja !== jb) throw new Error(`${m || 'assertEq'}: várt ${jb}, kapott ${ja}`);
}

const sandbox = {
  console, Date, Math, JSON, Set, Map, Object, Array, String, Number, Boolean,
  Error, RegExp, Promise, isNaN, parseInt, parseFloat, crypto, setTimeout, clearTimeout,
};
sandbox.globalThis = sandbox;
sandbox.window = sandbox;
vm.createContext(sandbox);

for (const [rel, name] of [
  ['../js/services/employee-repo.js',  'EmployeeRepo'],
  ['../js/schema/value-codec.js',      'ValueCodec'],
  ['../js/schema/seed-schema.js',      'SEED_SCHEMA'],
  ['../js/schema/schema-store.js',     'SchemaStore'],
  ['../js/schema/case-types.js',       'CaseTypes'],
  ['../js/services/case-repo.js',      'CaseRepo'],
  ['../js/modules/cases/case-docs.js', 'CaseDocs'],
]) {
  let code = fs.readFileSync(path.join(__dirname, rel), 'utf8');
  code += `\nglobalThis.${name} = ${name};`;
  vm.runInContext(code, sandbox, { filename: rel });
}
const { EmployeeRepo, SchemaStore, SEED_SCHEMA, CaseTypes, CaseRepo, CaseDocs } = sandbox;
SchemaStore.loadFrom(SEED_SCHEMA);

async function tisztaAllapot() {
  CaseTypes.loadFrom(null);
  EmployeeRepo.useBackend(EmployeeRepo.createMemoryBackend());
  CaseRepo.useBackend(CaseRepo.createMemoryBackend());
  await EmployeeRepo.load();
  await CaseRepo.load();
}
function ujDolgozo(nev) {
  const [surname, forename] = nev.split(' ');
  return EmployeeRepo.create({ fields: { surname, forename } });
}
// A Set/Array a sandboxból jön: összevetés előtt sima tömbbé.
const t = x => JSON.parse(JSON.stringify(x));

// ── CaseTypes ───────────────────────────────────────────────────────────────
asection('Iratlista ügytípus és engedélytípus szerint');

atest('saját lista nélkül a cél az alaplistát örökli', async () => {
  await tisztaAllapot();
  CaseTypes.setTemplatesFor('rp_elso', null, ['Kérelem', 'Meghatalmazás']);
  assertEq(t(CaseTypes.templatesFor('rp_elso', 'nemzeti_kartya')), ['Kérelem', 'Meghatalmazás']);
  assert(!CaseTypes.hasOwnTemplates('rp_elso', 'nemzeti_kartya'));
});

atest('a cél saját listája felülírja az alaplistát, a többi cél örököl', async () => {
  await tisztaAllapot();
  CaseTypes.setTemplatesFor('rp_elso', null, ['Kérelem']);
  CaseTypes.setTemplatesFor('rp_elso', 'vendegmunkas', ['VMT kérelem', 'Kezesség']);
  assertEq(t(CaseTypes.templatesFor('rp_elso', 'vendegmunkas')), ['VMT kérelem', 'Kezesség']);
  assertEq(t(CaseTypes.templatesFor('rp_elso', 'csaladi')), ['Kérelem']);
  assertEq(t(CaseTypes.templatesFor('rp_elso')), ['Kérelem'], 'cél nélkül az alaplista');
});

atest('az üres saját lista is saját (nem örököl)', async () => {
  await tisztaAllapot();
  CaseTypes.setTemplatesFor('rp_hosszabbitas', null, ['Kérelem']);
  CaseTypes.setTemplatesFor('rp_hosszabbitas', 'eu_kek_kartya', []);
  assertEq(t(CaseTypes.templatesFor('rp_hosszabbitas', 'eu_kek_kartya')), []);
});

atest('null → vissza az alaplistához', async () => {
  await tisztaAllapot();
  CaseTypes.setTemplatesFor('rp_elso', null, ['Kérelem']);
  CaseTypes.setTemplatesFor('rp_elso', 'vendegmunkas', ['VMT kérelem']);
  CaseTypes.setTemplatesFor('rp_elso', 'vendegmunkas', null);
  assertEq(t(CaseTypes.templatesFor('rp_elso', 'vendegmunkas')), ['Kérelem']);
});

atest('célt nem kérő típusnál a cél figyelmen kívül marad', async () => {
  await tisztaAllapot();
  CaseTypes.setTemplatesFor('szallashely_valtozas', 'vendegmunkas', ['Bejelentő']);
  assertEq(t(CaseTypes.templatesFor('szallashely_valtozas')), ['Bejelentő']);
  assertEq(t(CaseTypes.byKey('szallashely_valtozas').purposeTemplates), {});
});

atest('a mentett config visszatöltve megtartja a célonkénti listákat', async () => {
  await tisztaAllapot();
  CaseTypes.setTemplatesFor('rp_elso', null, ['Kérelem']);
  CaseTypes.setTemplatesFor('rp_elso', 'nemzeti_kartya', ['NK kérelem']);
  const mentett = JSON.parse(JSON.stringify(CaseTypes.get()));
  CaseTypes.loadFrom(mentett);
  assertEq(t(CaseTypes.templatesFor('rp_elso', 'nemzeti_kartya')), ['NK kérelem']);
  assertEq(t(CaseTypes.templatesFor('rp_elso', 'vendegmunkas')), ['Kérelem']);
});

atest('régi config (purposeTemplates nélkül) → üres, az alaplista él', async () => {
  CaseTypes.loadFrom({ version: 1, types: [{ key: 'rp_elso', templates: ['Régi kérelem'] }] });
  assertEq(t(CaseTypes.byKey('rp_elso').purposeTemplates), {});
  assertEq(t(CaseTypes.templatesFor('rp_elso', 'csaladi')), ['Régi kérelem']);
});

atest('templateLists: kiadás/hosszabbítás célonként, a többi egyszer', async () => {
  await tisztaAllapot();
  const l = CaseTypes.templateLists();
  assertEq(l.filter(x => x.typeKey === 'rp_elso').length, 1 + CaseTypes.purposes().length);
  assertEq(l.filter(x => x.typeKey === 'szallashely_valtozas').length, 1);
  const nk = l.find(x => x.typeKey === 'rp_hosszabbitas' && x.purpose === 'nemzeti_kartya');
  assertEq(nk.label, 'Nemzeti Kártya meghosszabbítása');
});

// ── CaseDocs.terv ───────────────────────────────────────────────────────────
asection('Összesítő terv');

atest('dolgozónként az ügye listája; a mappában nem lévő sablon külön', async () => {
  await tisztaAllapot();
  CaseTypes.setTemplatesFor('rp_elso', 'vendegmunkas', ['VMT kérelem', 'Kezesség']);
  CaseTypes.setTemplatesFor('rp_hosszabbitas', 'nemzeti_kartya', ['NK kérelem']);
  const a = ujDolgozo('Nagy Béla'), b = ujDolgozo('Kis Anna');
  const c1 = CaseRepo.create({ employeeId: a.id, type: 'rp_elso', purpose: 'vendegmunkas' });
  const c2 = CaseRepo.create({ employeeId: b.id, type: 'rp_hosszabbitas', purpose: 'nemzeti_kartya' });
  const r = CaseDocs.terv([c1.id, c2.id], ['VMT kérelem', 'NK kérelem', 'Egyéb']);
  assertEq(r.length, 2);
  const ra = r.find(x => x.employeeId === a.id);
  assertEq(ra.nev, 'Nagy Béla');
  assertEq(t(ra.sablonok), ['VMT kérelem']);
  assertEq(t(ra.hianyzo), ['Kezesség']);
  assertEq(t(r.find(x => x.employeeId === b.id).sablonok), ['NK kérelem']);
});

atest('egy dolgozó két ügye → egy sor, a listák uniója (ismétlés nélkül)', async () => {
  await tisztaAllapot();
  CaseTypes.setTemplatesFor('rp_elso', 'vendegmunkas', ['Kérelem', 'Meghatalmazás']);
  CaseTypes.setTemplatesFor('szallashely_valtozas', null, ['Bejelentő', 'Meghatalmazás']);
  const a = ujDolgozo('Nagy Béla');
  const c1 = CaseRepo.create({ employeeId: a.id, type: 'rp_elso', purpose: 'vendegmunkas' });
  const c2 = CaseRepo.create({ employeeId: a.id, type: 'szallashely_valtozas' });
  const r = CaseDocs.terv([c1.id, c2.id], ['Kérelem', 'Meghatalmazás', 'Bejelentő']);
  assertEq(r.length, 1);
  assertEq(t(r[0].sablonok), ['Kérelem', 'Meghatalmazás', 'Bejelentő']);
  assertEq(r[0].ugyek.length, 2);
});

atest('cél nélküli kérelem: figyelmeztetés, az alaplista él', async () => {
  await tisztaAllapot();
  CaseTypes.setTemplatesFor('rp_elso', null, ['Kérelem']);
  const a = ujDolgozo('Nagy Béla');
  const c = CaseRepo.create({ employeeId: a.id, type: 'rp_elso' });
  const r = CaseDocs.terv([c.id], ['Kérelem']);
  assertEq(t(r[0].sablonok), ['Kérelem']);
  assert(r[0].figyelmeztetes.some(f => f.includes('engedélytípus')), 'figyelmeztet');
});

atest('üres lista: figyelmeztetés, nincs sablon', async () => {
  await tisztaAllapot();
  const a = ujDolgozo('Nagy Béla');
  const c = CaseRepo.create({ employeeId: a.id, type: 'adatvaltozas' });
  const r = CaseDocs.terv([c.id], ['Kérelem']);
  assertEq(t(r[0].sablonok), []);
  assert(r[0].figyelmeztetes.some(f => f.includes('nincs sablonlista')), 'figyelmeztet');
});

atest('nem létező ügy és törölt dolgozó kimarad', async () => {
  await tisztaAllapot();
  const c = CaseRepo.create({ employeeId: 'nincs-ilyen', type: 'adatvaltozas' });
  assertEq(CaseDocs.terv([c.id, 'nincs-ugy'], []).length, 0);
});

// ── Hosszabbítás adatai ─────────────────────────────────────────────────────
asection('Hosszabbítás adatai (kezdet, vége, bruttó bér)');

const MA = '2026-12-01';
const jo = { employment_start: '2027-01-01', employment_end: '2028-12-31', gross_salary: '450000' };
const kulcsok = o => Object.keys(t(o)).sort().join(',');

atest('mind rendben → se hiba, se figyelmeztetés', async () => {
  const r = CaseDocs.hosszEllenoriz(jo, MA);
  assertEq(kulcsok(r.hibak), ''); assertEq(kulcsok(r.figyelem), '');
});

atest('üres mező → hiba mindháromnál', async () => {
  assertEq(kulcsok(CaseDocs.hosszEllenoriz({}, MA).hibak), 'employment_end,employment_start,gross_salary');
});

atest('rossz dátumforma és nem szám bér → hiba', async () => {
  const r = CaseDocs.hosszEllenoriz(Object.assign({}, jo, { employment_start: '2027.01.01', gross_salary: 'sok' }), MA);
  assertEq(kulcsok(r.hibak), 'employment_start,gross_salary');
});

atest('a sablon csak akkor kéri a három adatot, ha a jelölői használják (2026-12-09)', async () => {
  assert(CaseDocs.hosszJelolo(['Bruttó bér']), 'magyar címke');
  assert(CaseDocs.hosszJelolo(['surname', 'employment_end']), 'gépi kulcs');
  assert(CaseDocs.hosszJelolo(['employment_start_year']), 'dátumrész');
  assert(!CaseDocs.hosszJelolo(['surname', 'Vezetéknév', 'TAJ', 'mai nap']), 'TAJ-meghatalmazás jellegű sablon');
  assert(!CaseDocs.hosszJelolo([]), 'jelölő nélküli sablon');
});

atest('a vége korábbi a kezdetnél → hiba', async () => {
  const r = CaseDocs.hosszEllenoriz(Object.assign({}, jo, { employment_end: '2026-12-31' }), MA);
  assert(r.hibak.employment_end, 'hiba a végnél');
});

atest('180 napnál régebbi kezdet → figyelmeztetés; 180 napon belüli nem', async () => {
  const regi = CaseDocs.hosszEllenoriz(Object.assign({}, jo, { employment_start: '2026-06-03' }), MA);
  assert(regi.figyelem.employment_start, '181 napja → figyel');
  const friss = CaseDocs.hosszEllenoriz(Object.assign({}, jo, { employment_start: '2026-06-04' }), MA);
  assert(!friss.figyelem.employment_start, '180 napja → még nem');
});

atest('elmúlt tervezett vége → figyelmeztetés', async () => {
  const r = CaseDocs.hosszEllenoriz({ employment_start: '2026-10-01', employment_end: '2026-11-30', gross_salary: '1' }, MA);
  assert(r.figyelem.employment_end, 'figyel');
  assertEq(kulcsok(r.hibak), '');
});

atest('kezdet = az engedély lejáratát követő nap (hónap- és évváltáson át)', async () => {
  assertEq(CaseDocs.kezdetLejaratbol('2026-12-31'), '2027-01-01');
  assertEq(CaseDocs.kezdetLejaratbol('2028-02-28'), '2028-02-29');
  assertEq(CaseDocs.kezdetLejaratbol(''), '');
  assertEq(CaseDocs.kezdetLejaratbol('2026.12.31'), '');
});

atest('vége javaslat: +1…+4 év, az évforduló napja', async () => {
  assertEq(t(CaseDocs.vegJavaslatok('2027-01-01').map(x => x.datum)),
    ['2028-01-01', '2029-01-01', '2030-01-01', '2031-01-01']);
  assertEq(t(CaseDocs.vegJavaslatok('2028-02-29').map(x => x.datum)),
    ['2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29'], 'szökőnap: a hónap utolsó napja');
  assertEq(CaseDocs.vegJavaslatok('').length, 0);
});

atest('terv: hosszabbításnál a kezdet a lejáratból, a tárolt érték külön marad', async () => {
  await tisztaAllapot();
  const a = EmployeeRepo.create({ fields: { surname: 'Nagy', forename: 'Béla', expiration_of_rp: '2027-03-15',
    employment_start: '2024-01-01', gross_salary: '400000' } });
  const c = CaseRepo.create({ employeeId: a.id, type: 'rp_hosszabbitas', purpose: 'vendegmunkas' });
  const [r] = CaseDocs.terv([c.id], []);
  assertEq(r.adat.employment_start, '2027-03-16');
  assertEq(r.tarolt.employment_start, '2024-01-01', 'a változás a mentésnél derül ki');
  assertEq(r.adat.gross_salary, '400000', 'a bér alapból ugyanaz');
});

atest('terv: kiadásnál a kezdet nem számolódik a lejáratból', async () => {
  await tisztaAllapot();
  const a = EmployeeRepo.create({ fields: { surname: 'Kis', forename: 'Anna', expiration_of_rp: '2027-03-15' } });
  const c = CaseRepo.create({ employeeId: a.id, type: 'rp_elso', purpose: 'vendegmunkas' });
  assertEq(CaseDocs.terv([c.id], [])[0].adat.employment_start, '');
});

atest('terv: hosszabbításnál jelzés + a nyilvántartás mostani értékei', async () => {
  await tisztaAllapot();
  const a = EmployeeRepo.create({ fields: { surname: 'Nagy', forename: 'Béla',
    employment_start: '2025-01-01', gross_salary: '400000' } });
  const b = ujDolgozo('Kis Anna');
  const c1 = CaseRepo.create({ employeeId: a.id, type: 'rp_hosszabbitas', purpose: 'vendegmunkas' });
  const c2 = CaseRepo.create({ employeeId: b.id, type: 'rp_elso', purpose: 'vendegmunkas' });
  const r = CaseDocs.terv([c1.id, c2.id], []);
  const ra = r.find(x => x.employeeId === a.id), rb = r.find(x => x.employeeId === b.id);
  assert(ra.hosszabbitas, 'a hosszabbítás jelölt');
  assert(!rb.hosszabbitas, 'a kiadás nem');
  assertEq(t(ra.adat), { employment_start: '2025-01-01', employment_end: '', gross_salary: '400000' });
});

// A generálás ezt írja a nyilvántartásba. A nem kötelező sor is mentődik, ha
// kitöltötték és rendben van; hibásat nem ír be (a felhasználó döntése, 2026-12-09).
atest('mentendo: kötelező sor → a tárolttól eltérő mezők', async () => {
  const tarolt = { employment_start: '2024-01-01', employment_end: '', gross_salary: '400000' };
  const kezdo = Object.assign({}, tarolt, { employment_start: '2027-03-16' });   // a lejáratból
  const s = { eredeti: tarolt, kezdo, adat: Object.assign({}, kezdo, { employment_end: '2029-03-15' }) };
  assertEq(t(CaseDocs.mentendo(s, true, MA)),
    { valtozas: { employment_start: '2027-03-16', employment_end: '2029-03-15' } });
  assertEq(CaseDocs.mentendo({ eredeti: tarolt, kezdo: tarolt, adat: tarolt }, true, MA), null, 'nincs változás');
});

atest('mentendo: nem kötelező sor — érintetlenül semmit, kitöltve és rendben menti', async () => {
  const tarolt = { employment_start: '2024-01-01', employment_end: '', gross_salary: '400000' };
  const kezdo = Object.assign({}, tarolt, { employment_start: '2027-03-16' });
  // A lejáratból számolt kezdet magában nem kitöltés: ne íródjon be észrevétlenül
  assertEq(CaseDocs.mentendo({ eredeti: tarolt, kezdo, adat: Object.assign({}, kezdo) }, false, MA), null);
  const s = { eredeti: tarolt, kezdo, adat: Object.assign({}, kezdo, { employment_end: '2029-03-15' }) };
  assertEq(t(CaseDocs.mentendo(s, false, MA)),
    { valtozas: { employment_start: '2027-03-16', employment_end: '2029-03-15' } }, 'a kezdet is, együtt ellenőrizve');
});

atest('mentendo: nem kötelező sor — hibásat nem, gyanúsat csak megerősítve', async () => {
  const tarolt = { employment_start: '2026-10-01', employment_end: '', gross_salary: '400000' };
  const hibas = { eredeti: tarolt, kezdo: tarolt, adat: Object.assign({}, tarolt, { employment_end: '2028-01-01', gross_salary: 'sok' }) };
  assertEq(t(CaseDocs.mentendo(hibas, false, MA)), { hibas: true });
  // Elmúlt tervezett vége: figyelmeztetés — megerősítés nélkül nem, vele igen
  const gyanus = { eredeti: tarolt, kezdo: tarolt, adat: Object.assign({}, tarolt, { employment_end: '2026-11-30' }) };
  assertEq(t(CaseDocs.mentendo(gyanus, false, MA)), { hibas: true });
  gyanus.ellenorizve = true;
  assertEq(t(CaseDocs.mentendo(gyanus, false, MA)), { valtozas: { employment_end: '2026-11-30' } });
});

// ── Futtatás ────────────────────────────────────────────────────────────────
(async () => {
  for (const item of queue) {
    if (item.section) { console.log(`\n[${item.section}]`); continue; }
    try { await item.fn(); console.log(`  ✓ ${item.name}`); passed++; }
    catch (e) {
      console.log(`  ✗ ${item.name}`);
      console.log(`    ${e.message}`);
      failed++; failures.push({ name: item.name, error: e.message });
    }
  }
  console.log('\n' + '='.repeat(60));
  console.log(`Eredmény: ${passed} sikeres / ${failed} hibás (összesen ${passed + failed})`);
  if (failed > 0) {
    console.log('\nHibás tesztek:');
    failures.forEach(f => console.log(`  - ${f.name}: ${f.error}`));
    process.exit(1);
  }
  console.log('Mind sikeres ✓');
  process.exit(0);
})();
