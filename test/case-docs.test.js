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
