'use strict';

// Ügykövetés tesztjei. Futtatás: node test/cases.test.js
//
// A hangsúly azon van, amit hatósági ügyintézésnél utólag meg kell tudni
// mondani: mikor mi történt, milyen kimenettel zárult, és melyik kérelemből
// származik egy engedélyszám.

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
  if (a !== b) throw new Error(`${m || 'assertEq'}: várt ${JSON.stringify(b)}, kapott ${JSON.stringify(a)}`);
}
async function assertThrows(fn, minta, m) {
  let dobott = null;
  try { await fn(); } catch (e) { dobott = e; }
  assert(dobott, m || 'nem dobott hibát');
  if (minta) assert(minta.test(dobott.message), `váratlan hibaüzenet: ${dobott.message}`);
}

// ── Sandbox ─────────────────────────────────────────────────────────────────
const sandbox = {
  console, Date, Math, JSON, Set, Map, Object, Array, String, Number, Boolean,
  Error, RegExp, Promise, isNaN, parseInt, parseFloat, crypto, setTimeout, clearTimeout,
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

for (const [rel, name] of [
  ['../js/services/employee-repo.js', 'EmployeeRepo'],
  ['../js/schema/case-types.js',      'CaseTypes'],
  ['../js/services/case-repo.js',     'CaseRepo'],
  ['../js/modules/cases/case-timeline.js', 'CaseTimeline'],
]) {
  let code = fs.readFileSync(path.join(__dirname, rel), 'utf8');
  code += `\nglobalThis.${name} = ${name};`;
  vm.runInContext(code, sandbox, { filename: rel });
}
const { EmployeeRepo, CaseTypes, CaseRepo, CaseTimeline } = sandbox;
CaseTypes.loadFrom(null);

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

// ════════════════════════════════════════════════════════════════════════════
asection('Ügytípusok és határidők');

atest('huDatum: egy dátumformátum a felületen (átnézés 22.)', async () => {
  assertEq(CaseTypes.huDatum('2026-11-10'), '2026.11.10.');
  assertEq(CaseTypes.huDatum('2026-11-10T14:33'), '2026.11.10. 14:33');
  assertEq(CaseTypes.huDatum('2026-11-10 14:33'), '2026.11.10. 14:33');
  assertEq(CaseTypes.huDatum(''), '');
  assertEq(CaseTypes.huDatum(null), '');
  assertEq(CaseTypes.huDatum('—'), '—');
});

atest('huDatum: a tárolt UTC-időbélyeg helyi időben, percre', async () => {
  const ts = '2026-12-10T21:49:56.819Z';
  const d = new Date(ts);
  // Az elvárás a gép időzónájától független, és más úton számolt: eltolás + toISOString
  const helyi = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  assertEq(CaseTypes.huDatum(ts), CaseTypes.huDatum(helyi));
  assert(/^\d{4}\.\d{2}\.\d{2}\. \d{2}:\d{2}$/.test(CaseTypes.huDatum(ts)), 'nem maradhat „Z” és másodperc');
  assertEq(CaseTypes.huDatum(ts).slice(0, 11), CaseTypes.huDatum(helyi.slice(0, 10)), 'csak a nap: a helyi nap');
});

atest('helyiNap: az UTC-időbélyeg napja helyi idő szerint, éjfél után sem a tegnapi', async () => {
  const at = '2026-12-10T23:30:00.000Z';   // Budapesten már december 11., 0:30
  const d = new Date(at);
  const vart = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  assertEq(CaseTypes.helyiNap(at), vart);
  assertEq(CaseTypes.helyiNap('2026-12-10'), '2026-12-10', 'a sima dátum marad');
  assertEq(CaseTypes.helyiNap(null), '');
  assert(!CaseRepo.isBackdated({ occurredAt: vart, at }), 'a rögzítés napján történt esemény nem „utólag rögzített”');
});

atest('a kérelmek alapértelmezett határideje 70 nap', async () => {
  assertEq(CaseTypes.DEFAULT_APPLICATION_DAYS, 70);
  for (const t of CaseTypes.all().filter(x => x.kind === 'kerelem')) {
    assertEq(t.defaultDurationDays, 70, `${t.key} határideje nem 70 nap`);
  }
});

atest('a 70 nap az OIF-érkeztetéstől számol', async () => {
  // A határidő az érkeztetés napját KÖVETŐ naptól indul, ezért a hetvenedik
  // nap pontosan az érkeztetés + 70.
  assertEq(CaseTypes.suggestDueDate('rp_elso', '2026-01-01'), '2026-03-12');
  assertEq(CaseTypes.suggestDueDate('rp_hosszabbitas', '2026-01-01'), '2026-03-12');
  assertEq(CaseTypes.suggestDueDate('letelepedes', '2026-01-01'), '2026-03-12');
});

atest('a kérelem kezdő napja az OIF-érkeztetés, nem az ügy megnyitása', async () => {
  // A program nem tudja, mikor érkeztette az OIF a kérelmet – ezt kézzel
  // kell rögzíteni, amikor megjön az iktatószám.
  assert(/érkeztet/i.test(CaseTypes.triggerLabel('rp_elso')),
    `nem az érkeztetést kéri: ${CaseTypes.triggerLabel('rp_elso')}`);
  assert(/iktatószám/i.test(CaseTypes.triggerLabel('rp_elso')));
  assert(/költözés/i.test(CaseTypes.triggerLabel('szallashely_valtozas')));
});

atest('a bejelentések határideje a TÉNY napjától fut, nem az ügy megnyitásától', async () => {
  // Szálláshely: költözéstől 3 nap
  assertEq(CaseTypes.suggestDueDate('szallashely_valtozas', '2026-08-10'),
    '2026-08-13', 'a szálláshely-bejelentés nem a költözéstől számol');
  // Munkaviszony megkezdése / megszűnése: a ténytől 5 nap
  assertEq(CaseTypes.suggestDueDate('munkaviszony_bejelentes', '2026-08-10'),
    '2026-08-15');
  assertEq(CaseTypes.suggestDueDate('munkaviszony_kijelentes', '2026-08-10'),
    '2026-08-15');
});

atest('két hete megtörtént költözésnél a határidő MÁR LEJÁRT', async () => {
  // Ha a megnyitástól számolnánk, a program azt mutatná, hogy még van időnk –
  // pedig a bejelentés elmulasztása jogszabálysértés.
  await tisztaAllapot();
  const emp = ujDolgozo();
  const MA = '2026-08-24';
  const ugy = CaseRepo.create({
    employeeId: emp.id, type: 'szallashely_valtozas',
    openedAt: MA, triggerDate: '2026-08-10',
  });
  assertEq(ugy.dueAt, '2026-08-13');
  assertEq(CaseRepo.urgency(ugy, MA), 'lejart', 'nem jelzi lejártnak');
  assertEq(CaseRepo.daysLeft(ugy, MA), -11);
});

atest('a kiváltó dátum javítása újraszámolja a határidőt', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({
    employeeId: emp.id, type: 'szallashely_valtozas', triggerDate: '2026-08-10',
  });
  assertEq(ugy.dueAt, '2026-08-13');

  // Elgépelt költözési dátum javítása
  CaseRepo.update(ugy.id, { triggerDate: '2026-08-18' });
  assertEq(CaseRepo.get(ugy.id).dueAt, '2026-08-21', 'a határidő a régi értéken maradt');
});

atest('a kézzel megadott határidőt a kiváltó dátum nem írja felül', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({
    employeeId: emp.id, type: 'szallashely_valtozas', triggerDate: '2026-08-10',
  });
  CaseRepo.update(ugy.id, { triggerDate: '2026-08-18', dueAt: '2026-09-01' });
  assertEq(CaseRepo.get(ugy.id).dueAt, '2026-09-01');
});

atest('a kérelemnek sincs határideje, amíg nem tudjuk az érkeztetés napját', async () => {
  // Beadás után, de az iktatószám megérkezése előtt egyszerűen nem tudjuk,
  // mikor jár le a 70 nap. Ilyenkor ne mutassunk kitalált dátumot.
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });

  assertEq(ugy.dueAt, null, 'kitalált egy határidőt az érkeztetés ismerete nélkül');
  assertEq(CaseRepo.urgency(ugy, '2026-08-07'), 'nyitott');
  assert(/érkeztet/i.test(CaseRepo.deadlineText(ugy)),
    `nem az érkeztetést kéri: ${CaseRepo.deadlineText(ugy)}`);
  // A vezető (Ügyállás) állapotot kap, nem utasítást: ő nem tud „megadni” semmit
  const vez = CaseRepo.deadlineText(ugy, null, { vezetonek: true });
  assert(!/add meg|érkeztet/i.test(vez), `utasítás vagy szakszó a vezetőnek: ${vez}`);
});

atest('az érkeztetés rögzítésekor magától megjelenik a határidő', async () => {
  // Tipikus menet: beadjuk, majd megjön az iktatószám az érkeztetés napjával.
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });
  assertEq(ugy.dueAt, null);

  CaseRepo.update(ugy.id, { triggerDate: '2026-01-01', fileNumber: 'IKT-42/2026' });
  const u = CaseRepo.get(ugy.id);
  assertEq(u.dueAt, '2026-03-12', 'nem számolta ki a 70 napot');
  assertEq(u.triggerDate, '2026-01-01');
  assertEq(u.fileNumber, 'IKT-42/2026');
});

atest('a bejelentés határideje tájékoztató, a kérelemé nem', async () => {
  // A bejelentés határideje egy külső tényből számol, amit a program nem
  // ismer és nem tud ellenőrizni – annyit ér, amennyit a beírt dátum.
  // A kérelem 70 napja az ügy megnyitásából számol, amit a program maga tud.
  assertEq(CaseTypes.isAdvisoryDeadline('szallashely_valtozas'), true);
  assertEq(CaseTypes.isAdvisoryDeadline('munkaviszony_kijelentes'), true);
  assertEq(CaseTypes.isAdvisoryDeadline('rp_elso'), false);
});

atest('kezdő dátum nélkül SEMMILYEN típusnál nincs határidő', async () => {
  // Egyetlen határidő sincs, amit a program magától tudna – mindegyik egy
  // kézzel rögzített naptól fut. Kitalált határidő rosszabb, mint a hiányzó.
  for (const t of CaseTypes.all()) {
    assertEq(CaseTypes.suggestDueDate(t.key, null), null, `${t.key}: kitalált egy határidőt`);
  }
});

atest('határidő nélküli ügy nem számít hiányosnak', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'szallashely_valtozas' });

  assertEq(ugy.dueAt, null, 'kitalált egy határidőt');
  assertEq(CaseRepo.urgency(ugy, '2026-08-07'), 'nyitott', 'lejártnak vagy sürgősnek jelöli');
  assert(/Költözés napja/.test(CaseRepo.deadlineText(ugy)),
    `nem mondja meg, mit kell megadni: ${CaseRepo.deadlineText(ugy)}`);
});

atest('a tájékoztató határidő szövege nem állít mulasztást', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const MA = '2026-08-24';

  const bejelentes = CaseRepo.create({
    employeeId: emp.id, type: 'szallashely_valtozas', triggerDate: '2026-08-10',
  });
  const kerelem = CaseRepo.create({
    employeeId: emp.id, type: 'rp_elso', dueAt: '2026-08-13',
  });

  const bSzoveg = CaseRepo.deadlineText(bejelentes, MA);
  const kSzoveg = CaseRepo.deadlineText(kerelem, MA);

  assert(/megadott nap szerint/.test(bSzoveg), `nem jelzi tájékoztatónak: ${bSzoveg}`);
  assert(!/megadott nap szerint/.test(kSzoveg), `a kérelmet is tájékoztatónak jelzi: ${kSzoveg}`);
  assert(/11 napja lejárt/.test(bSzoveg) && /11 napja lejárt/.test(kSzoveg),
    'a napszám hibás');
});

atest('mind a négy elutasítás-fajta rögzíthető', async () => {
  const kulcsok = CaseTypes.outcomes().map(o => o.key);
  for (const k of ['megadva', 'elutasitva', 'megszuntetve', 'elutasitva_ervn', 'visszavonva']) {
    assert(kulcsok.includes(k), `hiányzó kimenetel: ${k}`);
  }
  assert(/érdemi vizsgálat nélkül/i.test(CaseTypes.outcomeLabel('elutasitva_ervn')));
});

atest('minden ügytípusnak van záró státusza – különben lezárhatatlan lenne', async () => {
  for (const t of CaseTypes.all()) {
    assert(t.statuses.some(s => s.terminal), `${t.key}: nincs záró státusz`);
  }
});

// ════════════════════════════════════════════════════════════════════════════
asection('Benyújtási ablak (számított)');

atest('a három mérföldkő az engedély lejáratából számol', async () => {
  const a = CaseTypes.submissionWindow('rp_hosszabbitas', { expiration_of_rp: '2026-12-31' });
  assertEq(a.basis,    '2026-12-31');
  assertEq(a.earliest, '2026-10-02');   // −90 nap
  assertEq(a.latest,   '2026-11-16');   // −45 nap
  assertEq(a.final,    '2026-12-16');   // −15 nap
});

atest('engedély lejárata nélkül nincs ablak – nem talál ki dátumot', async () => {
  assertEq(CaseTypes.submissionWindow('rp_hosszabbitas', {}), null);
  assertEq(CaseTypes.submissionWindow('rp_hosszabbitas', { expiration_of_rp: '' }), null);
});

atest('első kérelemnél és bejelentésnél nincs ablak', async () => {
  // Az első kérelemhez nincs meglévő engedély, amiből számolni lehetne
  assertEq(CaseTypes.submissionWindow('rp_elso', { expiration_of_rp: '2026-12-31' }), null);
  assertEq(CaseTypes.submissionWindow('szallashely_valtozas', { expiration_of_rp: '2026-12-31' }), null);
});

atest('a négy szakasz helyesen különül el', async () => {
  const a = CaseTypes.submissionWindow('rp_hosszabbitas', { expiration_of_rp: '2026-12-31' });
  assertEq(CaseTypes.windowPhase(a, '2026-09-01'), 'korai',   'még nem nyílt meg');
  assertEq(CaseTypes.windowPhase(a, '2026-10-02'), 'idealis', 'a nyitónap már beadható');
  assertEq(CaseTypes.windowPhase(a, '2026-11-16'), 'idealis', 'a határidő napja még ideális');
  assertEq(CaseTypes.windowPhase(a, '2026-11-17'), 'siess');
  assertEq(CaseTypes.windowPhase(a, '2026-12-16'), 'siess',   'a legvégső nap még beadható');
  assertEq(CaseTypes.windowPhase(a, '2026-12-17'), 'lekesve');
});

atest('az összefoglaló szöveg megmondja, mit kell tenni', async () => {
  await tisztaAllapot();
  const emp = EmployeeRepo.create({
    fields: { surname: 'Kis', forename: 'Éva', expiration_of_rp: '2026-12-31' },
  });
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas' });
  const F = emp.fields;

  assert(/nem adható be/.test(CaseRepo.submissionStatus(ugy, F, '2026-09-01').text));
  assert(/Beadható/.test(CaseRepo.submissionStatus(ugy, F, '2026-10-15').text));
  assert(/vis maior/.test(CaseRepo.submissionStatus(ugy, F, '2026-12-01').text));
  assert(/lejárt/.test(CaseRepo.submissionStatus(ugy, F, '2026-12-25').text));
});

atest('beadás után nem sürget, hanem a hátralévő időt mondja', async () => {
  await tisztaAllapot();
  const emp = EmployeeRepo.create({
    fields: { surname: 'Kis', forename: 'Éva', expiration_of_rp: '2026-12-31' },
  });
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas' });
  CaseRepo.setStatus(ugy.id, 'beadva', { note: 'beadva' });

  const st = CaseRepo.submissionStatus(CaseRepo.get(ugy.id), emp.fields, '2026-12-25');
  assertEq(st.done, true);
  assert(!/releváns/.test(st.text), `még mindig „nem releváns": ${st.text}`);
  assert(/még 6 napig érvényes/.test(st.text), `nem mondja a hátralévő időt: ${st.text}`);
  assertEq(st.daysLeft, 6);
});

atest('a lejárt engedély sem „nem releváns" – a kérelem folyamatban van', async () => {
  await tisztaAllapot();
  const emp = EmployeeRepo.create({
    fields: { surname: 'Kis', forename: 'Éva', expiration_of_rp: '2026-08-31' },
  });
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas' });
  CaseRepo.setStatus(ugy.id, 'beadva', { occurredAt: '2026-08-01' });

  const st = CaseRepo.submissionStatus(CaseRepo.get(ugy.id), emp.fields, '2026-09-10');
  assert(/10 napja lejárt/.test(st.text), st.text);
  assertEq(st.submittedAt, '2026-08-01');
});

atest('beadás után a benyújtási mérföldkövek lekerülnek az idővonalról', async () => {
  await tisztaAllapot();
  const emp = EmployeeRepo.create({
    fields: { surname: 'Kis', forename: 'Éva', expiration_of_rp: '2026-12-31' },
  });
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas' });

  const elotte = CaseRepo.timeline(ugy.id, emp.fields, '2026-09-01')
    .filter(p => p.kind === 'ablak').map(p => p.windowRole);
  assertEq(elotte.join(','), 'earliest,latest,final,basis');

  CaseRepo.setStatus(ugy.id, 'beadva', { occurredAt: '2026-09-01' });
  const utana = CaseRepo.timeline(ugy.id, emp.fields, '2026-09-02')
    .filter(p => p.kind === 'ablak').map(p => p.windowRole);
  assertEq(utana.join(','), 'basis', 'az ajánlott/legvégső nap beadás után is ott maradt');
});

// ════════════════════════════════════════════════════════════════════════════
asection('Idővonal');

atest('az idővonal időrendben adja az eseményeket és a mérföldköveket', async () => {
  await tisztaAllapot();
  const emp = EmployeeRepo.create({
    fields: { surname: 'Kis', forename: 'Éva', expiration_of_rp: '2026-12-31' },
  });
  const ugy = CaseRepo.create({
    employeeId: emp.id, type: 'rp_hosszabbitas',
    openedAt: '2026-10-05', triggerDate: '2026-10-10',
  });

  const tl = CaseRepo.timeline(ugy, emp.fields, '2026-11-01');
  const datumok = tl.map(p => p.date);
  assertEq(datumok.join(','), [...datumok].sort().join(','), 'nincs időrendben');

  const fajtak = tl.map(p => p.kind);
  assert(fajtak.includes('esemeny'),  'nincs esemény');
  assert(fajtak.includes('ablak'),    'nincs benyújtási mérföldkő');
  assert(fajtak.includes('hatarido'), 'nincs határidő');
  assert(fajtak.includes('ma'),       'nincs mai nap');
});

atest('a számított pontok megkülönböztethetők a rögzített tényektől', async () => {
  await tisztaAllapot();
  const emp = EmployeeRepo.create({
    fields: { surname: 'Kis', forename: 'Éva', expiration_of_rp: '2026-12-31' },
  });
  const ugy = CaseRepo.create({
    employeeId: emp.id, type: 'rp_hosszabbitas', triggerDate: '2026-10-10',
  });
  const tl = CaseRepo.timeline(ugy, emp.fields, '2026-11-01');

  // Az esemény tény, az ablak és a határidő következtetés
  assertEq(tl.filter(p => p.kind === 'esemeny').every(p => !p.computed), true);
  assertEq(tl.filter(p => p.kind === 'ablak').every(p => p.computed), true);
  assertEq(tl.find(p => p.kind === 'hatarido').computed, true);
});

atest('minden pont tudja, hogy múltbeli, mai vagy jövőbeli', async () => {
  await tisztaAllapot();
  const emp = EmployeeRepo.create({
    fields: { surname: 'Kis', forename: 'Éva', expiration_of_rp: '2026-12-31' },
  });
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas' });
  const MA = '2026-11-01';
  const tl = CaseRepo.timeline(ugy, emp.fields, MA);

  for (const p of tl) {
    const vart = p.date < MA ? 'mult' : (p.date === MA ? 'ma' : 'jovo');
    assertEq(p.state, vart, `${p.label} (${p.date}) besorolása hibás`);
  }
  assertEq(tl.filter(p => p.kind === 'ma').length, 1, 'nincs vagy több a mai pont');
});

atest('lezárt ügy idővonalán nincs mai pont', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });
  CaseRepo.setStatus(ugy.id, 'lezarva', { outcome: 'megadva' });

  const tl = CaseRepo.timeline(CaseRepo.get(ugy.id), emp.fields, '2026-11-01');
  assertEq(tl.filter(p => p.kind === 'ma').length, 0, 'lezárt ügyön is ott a mai nap');
});

atest('az esemény megőrzi az iktatószámot és a kimenetelt', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });
  CaseRepo.setStatus(ugy.id, 'beadva', { fileNumber: 'IKT-5/2026', note: 'beadva' });
  CaseRepo.setStatus(ugy.id, 'lezarva', { outcome: 'elutasitva_ervn', note: 'formai hiba' });

  const tl = CaseRepo.timeline(CaseRepo.get(ugy.id), {}, '2026-11-01');
  const esemenyek = tl.filter(p => p.kind === 'esemeny');
  assert(esemenyek.some(e => e.fileNumber === 'IKT-5/2026'), 'elveszett az iktatószám');
  assert(esemenyek.some(e => e.outcome === 'elutasitva_ervn'), 'elveszett a kimenetel');
});

// ════════════════════════════════════════════════════════════════════════════
asection('Ügy életciklusa');

atest('új ügy a típus első státuszával indul', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', openedAt: '2026-01-01' });

  assertEq(ugy.status, 'elokeszites');
  assertEq(ugy.closedAt, null);
  assertEq(ugy.events.length, 1, 'a megnyitás nem került a történetbe');
});

atest('megadott érkeztetéssel a határidő azonnal megvan', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({
    employeeId: emp.id, type: 'rp_elso',
    openedAt: '2026-01-05', triggerDate: '2026-01-01',
  });
  assertEq(ugy.dueAt, '2026-03-12', 'nem az érkeztetéstől számolt');
});

atest('a javasolt határidő kézzel felülírható', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({
    employeeId: emp.id, type: 'rp_elso', openedAt: '2026-01-01', dueAt: '2026-02-15',
  });
  assertEq(ugy.dueAt, '2026-02-15');

  CaseRepo.update(ugy.id, { dueAt: '2026-04-01' });
  assertEq(CaseRepo.get(ugy.id).dueAt, '2026-04-01', 'a módosított határidő nem rögzült');
});

atest('a státuszváltás bekerül az esemény-történetbe', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });

  CaseRepo.setStatus(ugy.id, 'beadva', { note: 'Személyesen benyújtva' });
  CaseRepo.setStatus(ugy.id, 'hianypotlas', { note: 'Hiányzik a szálláshely-igazolás' });

  const u = CaseRepo.get(ugy.id);
  assertEq(u.status, 'hianypotlas');
  assertEq(u.events.length, 3, 'nem minden lépés került a történetbe');
  assertEq(u.events[1].status, 'beadva');
  assert(/szálláshely/i.test(u.events[2].note), 'a megjegyzés elveszett');
});

atest('idegen státusz nem fogadható el', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'szallashely_valtozas' });
  await assertThrows(() => CaseRepo.setStatus(ugy.id, 'elbiralas'),
    /nem tartozik ehhez az ügytípushoz/, 'elfogadott egy másik típus státuszát');
});

// ════════════════════════════════════════════════════════════════════════════
asection('Lezárás és kimenetel');

atest('lezáráshoz kötelező a kimenetel megadása', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });
  // Kimenetel nélkül utólag nem lehetne megmondani, mi lett az ügy vége
  await assertThrows(() => CaseRepo.setStatus(ugy.id, 'lezarva'),
    /kimenetelt/, 'kimenetel nélkül is lezárta');
});

atest('mind a négy negatív kimenetel rögzíthető és visszaolvasható', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  for (const kimenet of ['elutasitva', 'megszuntetve', 'elutasitva_ervn', 'visszavonva']) {
    const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });
    CaseRepo.setStatus(ugy.id, 'lezarva', { outcome: kimenet, note: 'teszt' });
    const u = CaseRepo.get(ugy.id);
    assertEq(u.outcome, kimenet);
    assert(u.closedAt, `${kimenet}: nincs lezárási időpont`);
    assertEq(u.events[u.events.length - 1].outcome, kimenet, 'a kimenetel nincs a történetben');
  }
});

atest('ismeretlen kimenetelt nem fogad el', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });
  await assertThrows(() => CaseRepo.setStatus(ugy.id, 'lezarva', { outcome: 'talan' }),
    /Ismeretlen kimenetel/);
});

atest('lezárt ügynél a határidő már nem számít lejártnak', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', dueAt: '2020-01-01' });
  assertEq(CaseRepo.urgency(ugy, '2026-08-07'), 'lejart');

  CaseRepo.setStatus(ugy.id, 'lezarva', { outcome: 'megadva' });
  assertEq(CaseRepo.urgency(CaseRepo.get(ugy.id), '2026-08-07'), 'lezart');
  assertEq(CaseRepo.daysLeft(CaseRepo.get(ugy.id), '2026-08-07'), null);
});

// ════════════════════════════════════════════════════════════════════════════
asection('EH szám és iktatószám');

atest('mindkettő megadható létrehozáskor és módosításkor', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({
    employeeId: emp.id, type: 'rp_elso',
    ehNumber: 'EH-2026-001', fileNumber: 'IKT-12345/2026',
  });
  assertEq(ugy.ehNumber, 'EH-2026-001');
  assertEq(ugy.fileNumber, 'IKT-12345/2026');

  CaseRepo.update(ugy.id, { ehNumber: 'EH-2026-002' });
  assertEq(CaseRepo.get(ugy.id).ehNumber, 'EH-2026-002');
});

atest('státuszváltáskor is megadható – gyakran ekkor derül ki', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });

  // Az iktatószám a beadáskor keletkezik
  CaseRepo.setStatus(ugy.id, 'beadva', { fileNumber: 'IKT-999/2026', note: 'beadva' });
  const u = CaseRepo.get(ugy.id);
  assertEq(u.fileNumber, 'IKT-999/2026');
  assertEq(u.events[1].fileNumber, 'IKT-999/2026', 'az esemény nem őrizte meg');
});

// Miért itt: minden esemény ELTÁROLJA, mi volt a szám a rögzítés pillanatában,
// és az idővonal EZT mutatja — nem az ügy mezőjét. Javítás után tehát a mező
// már jó, a képernyőn mégis a régi érték maradna („töröltem, mentettem, mégis
// megmaradt"). Ezek a tesztek a javítás visszamenőleges hatását őrzik.
atest('a törölt EH szám az idővonalról is eltűnik', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', ehNumber: 'EH18506859' });
  CaseRepo.setStatus(ugy.id, 'beadva', { note: 'beadva' });

  CaseRepo.update(ugy.id, { ehNumber: '' });
  const u = CaseRepo.get(ugy.id);
  assertEq(u.ehNumber, '');
  assertEq(u.events.filter(e => e.ehNumber).length, 0, 'esemény-pillanatkép őrzi a törölt számot');
  assertEq(CaseRepo.timeline(u, {}).filter(p => p.ehNumber).length, 0, 'az idővonalon még látszik');
});

atest('az elgépelt szám javítása a korábbi bejegyzéseken is átmegy', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', fileNumber: 'IKT-9999/2026' });
  CaseRepo.setStatus(ugy.id, 'beadva', { note: 'beadva' });

  CaseRepo.update(ugy.id, { fileNumber: 'IKT-1234/2026' });
  const u = CaseRepo.get(ugy.id);
  assert(u.events.every(e => e.fileNumber === 'IKT-1234/2026'), 'maradt régi értékű bejegyzés');
});

atest('az ÜRESRŐL felvitt szám NEM kerül vissza a régi bejegyzésekre', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });

  // Az iktatószám a beadáskor keletkezik: visszamenőleg odaírva azt állítanánk,
  // hogy már az ügy megnyitásakor is megvolt.
  CaseRepo.update(ugy.id, { fileNumber: 'IKT-1234/2026' });
  const u = CaseRepo.get(ugy.id);
  assertEq(u.fileNumber, 'IKT-1234/2026');
  assertEq(u.events[0].fileNumber, '', 'visszamenőleg odaírta a később keletkezett számot');
});

atest('a más értékű korábbi bejegyzéshez nem nyúl', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', ehNumber: 'EH-REGI' });
  // A státuszváltás ÚJ számot rögzít: innentől ez az ügy aktuális száma, a
  // megnyitáskori „EH-REGI" pedig valódi történeti adat.
  CaseRepo.setStatus(ugy.id, 'beadva', { note: 'x', ehNumber: 'EH-MASIK' });

  CaseRepo.update(ugy.id, { ehNumber: 'EH-UJ' });
  const u = CaseRepo.get(ugy.id);
  assertEq(u.events[0].ehNumber, 'EH-REGI', 'valódi történeti értéket írt felül');
  assertEq(u.events[1].ehNumber, 'EH-UJ',   'az aktuális értékű bejegyzés nem követte a javítást');
});

atest('EH számra és iktatószámra lehet keresni', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', ehNumber: 'EH-AAA-111' });
  CaseRepo.create({ employeeId: emp.id, type: 'letelepedes', fileNumber: 'IKT-BBB-222' });

  assertEq(CaseRepo.search('aaa-111').length, 1);
  assertEq(CaseRepo.search('bbb-222').length, 1);
  assertEq(CaseRepo.search('nincsilyen').length, 0);
});

// Az iktatószám megjelenése ADJA a kezdő napot – a típus `triggerLabel`-je
// maga mondja: „OIF érkeztetés napja (iktatószám megkapása)". Eddig csak az
// Ügy-űrlap dátummezője írta a `triggerDate`-et, így aki a státuszrögzítőben
// vitte fel a számot, annál a határidő üresen maradt, és a felület továbbra is
// azt kérte, amit épp megadott.
atest('a státuszváltáskor felvitt iktatószám magától ad határidőt', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });
  assertEq(ugy.dueAt, null);

  CaseRepo.setStatus(ugy.id, 'beadva', { fileNumber: 'IKT-999/2026', occurredAt: '2026-01-01' });
  const u = CaseRepo.get(ugy.id);
  assertEq(u.triggerDate, '2026-01-01', 'nem az érkeztetés napját vette alapul');
  assertEq(u.dueAt, '2026-03-12', 'nem számolta ki a 70 napot');
  assert(!/add meg/.test(CaseRepo.deadlineText(u, '2026-01-10')),
    `még mindig a dátumot kéri: ${CaseRepo.deadlineText(u, '2026-01-10')}`);
});

atest('eseményként (státuszváltás nélkül) felvitt szám is ad határidőt', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });

  CaseRepo.addEvent(ugy.id, { note: 'megjött az iktatószám', fileNumber: 'IKT-7/2026',
                              occurredAt: '2026-02-03' });
  assertEq(CaseRepo.get(ugy.id).dueAt, '2026-04-14');
});

atest('a már megadott kezdő napot és a kézi határidőt nem írja felül', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso',
                                triggerDate: '2026-01-01', dueAt: '2026-05-05' });
  CaseRepo.setStatus(ugy.id, 'beadva', { fileNumber: 'IKT-1/2026', occurredAt: '2026-02-02' });
  const u = CaseRepo.get(ugy.id);
  assertEq(u.triggerDate, '2026-01-01', 'elmozdította a kezdő napot');
  assertEq(u.dueAt, '2026-05-05', 'felülírta a kézi határidőt');
});

atest('bejelentésnél az iktatószám NEM ad határidőt – ott a tény napja kell', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'szallashely_valtozas' });
  CaseRepo.setStatus(ugy.id, 'beadva', { fileNumber: 'IKT-5/2026', occurredAt: '2026-02-02' });
  const u = CaseRepo.get(ugy.id);
  assertEq(u.triggerDate, null, 'a költözés napját az iktatószámból találta ki');
  assertEq(u.dueAt, null);
});

atest('a korábban felvitt iktatószámok betöltéskor visszamenőleg kapnak határidőt', async () => {
  // Ez a felhasználó tényleges helyzete: a számok már bent voltak, a határidő
  // mégis üres maradt. A `migrate` tölti ki, a szám első felbukkanása szerint.
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });
  CaseRepo.setStatus(ugy.id, 'beadva', { fileNumber: 'IKT-42/2026', occurredAt: '2026-01-01' });
  // A régi hiba előállítása: a határidő üres, a szám megvan
  const nyers = CaseRepo.get(ugy.id);
  nyers.triggerDate = null;
  nyers.dueAt = null;
  await CaseRepo.save();
  await CaseRepo.load();

  const u = CaseRepo.get(ugy.id);
  assertEq(u.triggerDate, '2026-01-01');
  assertEq(u.dueAt, '2026-03-12');
});

// ════════════════════════════════════════════════════════════════════════════
asection('Az EH szám és az iktatószám egyedi');

atest('másik ügy EH számával nem nyitható ügy — a hiba megnevezi a gazdáját', async () => {
  await tisztaAllapot();
  const a = ujDolgozo();
  const b = ujDolgozo({ surname: 'Kiss', forename: 'Anna' });
  CaseRepo.create({ employeeId: a.id, type: 'rp_elso', ehNumber: 'EH16262629' });
  await assertThrows(() => CaseRepo.create({ employeeId: b.id, type: 'rp_elso',
    ehNumber: 'EH16262629' }), /EH szám már egy másik ügyé: EH16262629 — Nagy Béla/);
  assertEq(CaseRepo.all().length, 1, 'a hibás ügy mégis létrejött');
});

atest('az összevetés nem nézi a kis-/nagybetűt, a szóközt és a gondolatjelet', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', ehNumber: 'EH16262629',
    fileNumber: '106-2-12545/2025-T' });
  await assertThrows(() => CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas',
    ehNumber: 'eh 1626 2629' }), /EH szám/);
  await assertThrows(() => CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas',
    fileNumber: '106–2–12545/2025-t' }), /iktatószám/);
});

atest('mind a négy írási út ellenőriz, és hiba esetén semmit nem ír', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', ehNumber: 'EH11111111',
    fileNumber: '106-2-1/2026-T' });
  const masik = CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas' });
  const esemenyek = masik.events.length;

  await assertThrows(() => CaseRepo.update(masik.id, { ehNumber: 'EH11111111' }), /EH szám/);
  await assertThrows(() => CaseRepo.setStatus(masik.id, 'beadva',
    { fileNumber: '106-2-1/2026-T' }), /iktatószám/);
  await assertThrows(() => CaseRepo.addEvent(masik.id,
    { ehNumber: 'EH11111111', note: 'x' }), /EH szám/);

  const u = CaseRepo.get(masik.id);
  assertEq(u.ehNumber, '');
  assertEq(u.fileNumber, '');
  assertEq(u.status, CaseTypes.firstStatus('rp_hosszabbitas'), 'a státusz mégis átállt');
  assertEq(u.events.length, esemenyek, 'félig írt bejegyzés maradt');
});

atest('a lezárt ügy száma is foglalt', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const regi = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', ehNumber: 'EH22222222' });
  CaseRepo.setStatus(regi.id, 'lezarva', { outcome: 'megadva' });
  assert(CaseRepo.get(regi.id).closedAt, 'a próbaügy nem zárult le');
  await assertThrows(() => CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas',
    ehNumber: 'EH22222222' }), /\(lezárt\)/);
});

atest('a saját szám megtartása, cseréje és törlése szabad; az üres sosem ütközik', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const u = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', ehNumber: 'EH33333333' });
  CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas' });       // üres + üres
  CaseRepo.update(u.id, { ehNumber: 'EH33333333', note: 'csak megjegyzés' });
  CaseRepo.setStatus(u.id, 'beadva', { ehNumber: 'eh33333333' });
  CaseRepo.update(u.id, { ehNumber: 'EH44444444' });
  CaseRepo.create({ employeeId: emp.id, type: 'szallashely_valtozas', ehNumber: 'EH33333333' });
  CaseRepo.update(u.id, { ehNumber: '' });
  assertEq(CaseRepo.all().length, 3);
});

atest('régi ütköző adat nem akasztja meg a nem számot érintő mentést', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = id => ({ id, employeeId: emp.id, type: 'rp_elso', openedAt: '2026-01-10',
    status: 'elokeszites', ehNumber: 'EH55555555', events: [] });
  CaseRepo.useBackend(CaseRepo.createMemoryBackend({ version: 1, cases: [ugy('u1'), ugy('u2')] }));
  await CaseRepo.load();
  // Az űrlapok a számot is visszaküldik — változatlanul.
  CaseRepo.update('u1', { ehNumber: 'EH55555555', note: 'javított megjegyzés' });
  CaseRepo.setStatus('u1', 'beadva', { ehNumber: 'EH55555555', note: 'beadva' });
  assertEq(CaseRepo.get('u1').note, 'javított megjegyzés');
});

atest('a meglévő adat ütközéseit csoportosítva adja', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = (id, eh, ikt) => ({ id, employeeId: emp.id, type: 'rp_elso', openedAt: '2026-01-10',
    status: 'elokeszites', ehNumber: eh, fileNumber: ikt, events: [] });
  CaseRepo.useBackend(CaseRepo.createMemoryBackend({ version: 1, cases: [
    ugy('u1', 'EH1', '106-2-1/2026-T'), ugy('u2', 'eh 1', ''), ugy('u3', 'EH2', '106-2-1/2026-t'),
    ugy('u4', 'EH3', '')] }));
  await CaseRepo.load();
  const ut = CaseRepo.numberConflicts();
  assertEq(ut.length, 2, 'nem két csoport');
  const eh = ut.find(x => x.field === 'ehNumber');
  assertEq(eh.cases.map(c => c.id).join(','), 'u1,u2');
  assertEq(ut.find(x => x.field === 'fileNumber').cases.length, 2);
  assertEq(CaseRepo.numberOwner('ehNumber', 'EH3', 'u1').id, 'u4');
  assertEq(CaseRepo.numberOwner('ehNumber', 'EH3', 'u4'), null, 'saját magát ütközőnek látta');
});

// ════════════════════════════════════════════════════════════════════════════
asection('Ügy törlése');

atest('a törölt ügy eltűnik, a dolgozó visszakerül a lejárók közé', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo({ expiration_of_rp: '2027-03-01' });
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas' });

  // Nyitott meghosszabbítással a dolgozó KIMARAD a javaslatokból…
  assertEq(CaseRepo.suggestRenewals([emp], { belul: 400, ma: '2027-01-01' }).length, 0);

  assertEq(CaseRepo.destroy(ugy.id), true);
  assertEq(CaseRepo.get(ugy.id), null, 'az ügy megmaradt');
  // …a törléssel viszont magától visszakerül – nincs mit külön visszaállítani.
  assertEq(CaseRepo.suggestRenewals([emp], { belul: 400, ma: '2027-01-01' }).length, 1,
    'a dolgozó nem került vissza a lejárók közé');
});

atest('nem létező ügy törlése nem hiba, csak nem csinál semmit', async () => {
  await tisztaAllapot();
  assertEq(CaseRepo.destroy('nincs-ilyen'), false);
});

// ════════════════════════════════════════════════════════════════════════════
asection('Kapcsolat az azonosító-történettel');

atest('a lezárt kérelem új engedélyszáma a dolgozóhoz kerül, a régi lezárul', async () => {
  await tisztaAllapot();
  const emp = EmployeeRepo.create({
    fields: { surname: 'Nagy', forename: 'Béla', number_of_rp: 'RP-REGI' },
    identifiers: [{ type: 'residence_permit', value: 'RP-REGI' }],
  });
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas' });
  CaseRepo.setStatus(ugy.id, 'lezarva', { outcome: 'megadva' });
  CaseRepo.recordProducedIdentifier(ugy.id, { value: 'RP-UJ-2026' });

  const u = EmployeeRepo.get(emp.id);
  assertEq(EmployeeRepo.currentIdentifier(u, 'residence_permit').value, 'RP-UJ-2026');
  assertEq(u.identifiers.filter(i => !i.current)[0].value, 'RP-REGI', 'a régi nem záródott le');
  // A tükrözött mező is követi – ezen múlik az xlsx-export helyessége
  assertEq(u.fields.number_of_rp, 'RP-UJ-2026', 'az xlsx-mező a régi számot őrzi');
});

atest('visszakereshető, MELYIK ügy hozta az azonosítót', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', ehNumber: 'EH-777' });
  CaseRepo.setStatus(ugy.id, 'lezarva', { outcome: 'megadva' });
  CaseRepo.recordProducedIdentifier(ugy.id, { value: 'RP-ELSO-1' });

  const u = CaseRepo.get(ugy.id);
  assertEq(u.producedId.value, 'RP-ELSO-1');
  assertEq(u.producedId.type, 'residence_permit');
  assertEq(u.ehNumber, 'EH-777', 'az EH szám elveszett');
});

atest('bejelentésnél nem lehet azonosítót rögzíteni', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'szallashely_valtozas' });
  await assertThrows(() => CaseRepo.recordProducedIdentifier(ugy.id, { value: 'X' }),
    /nem hoz azonosítót/);
});

// ════════════════════════════════════════════════════════════════════════════
asection('Határidő-figyelés');

atest('lejárt / sürgős / nyitott besorolás', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const MA = '2026-08-07';
  const lejart  = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', dueAt: '2026-08-01' });
  const surgos  = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', dueAt: '2026-08-15' });
  const nyugodt = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', dueAt: '2026-12-01' });

  assertEq(CaseRepo.urgency(lejart, MA),  'lejart');
  assertEq(CaseRepo.urgency(surgos, MA),  'surgos');
  assertEq(CaseRepo.urgency(nyugodt, MA), 'nyitott');
  assertEq(CaseRepo.daysLeft(lejart, MA), -6);
});

atest('a nyitott ügyek listája a legégetőbbel kezd', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const MA = '2026-08-07';
  CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', dueAt: '2026-12-01' });
  CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', dueAt: '2026-07-01' });
  CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', dueAt: '2026-08-10' });

  const sorrend = CaseRepo.openCases(MA).map(c => c.dueAt);
  assertEq(sorrend.join(','), '2026-07-01,2026-08-10,2026-12-01');
});

atest('a közelgő lejáratot felveti, de csak ha nincs rá nyitott ügy', async () => {
  await tisztaAllapot();
  const emp = EmployeeRepo.create({
    fields: { surname: 'Kis', forename: 'Éva', expiration_of_rp: '2026-08-20' },
  });
  const MA = '2026-08-07';

  let javaslat = CaseRepo.suggestRenewals(EmployeeRepo.all(), { ma: MA });
  assertEq(javaslat.length, 1, 'nem vetette fel a közelgő lejáratot');
  assertEq(javaslat[0].daysLeft, 13);

  CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas' });
  javaslat = CaseRepo.suggestRenewals(EmployeeRepo.all(), { ma: MA });
  assertEq(javaslat.length, 0, 'nyitott ügy mellett is felvetette');
});

// ════════════════════════════════════════════════════════════════════════════
asection('Tárolás és sértetlenség');

atest('az ügyek mentés-betöltés után változatlanok', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({
    employeeId: emp.id, type: 'rp_elso', ehNumber: 'EH-1', fileNumber: 'IKT-1',
  });
  CaseRepo.setStatus(ugy.id, 'beadva', { note: 'beadva' });
  CaseRepo.setStatus(ugy.id, 'lezarva', { outcome: 'elutasitva_ervn', note: 'formai hiba' });
  await CaseRepo.flush();

  await CaseRepo.load();
  const u = CaseRepo.get(ugy.id);
  assertEq(u.outcome, 'elutasitva_ervn');
  assertEq(u.ehNumber, 'EH-1');
  assertEq(u.events.length, 3);
  assert(/formai hiba/.test(u.events[2].note));
});

atest('a dolgozó törlésekor az ügyei sem maradnak árván', async () => {
  await tisztaAllapot();
  const a = ujDolgozo();
  const b = EmployeeRepo.create({ fields: { surname: 'Kis', forename: 'Éva' } });
  CaseRepo.create({ employeeId: a.id, type: 'rp_elso' });
  CaseRepo.create({ employeeId: a.id, type: 'letelepedes' });
  CaseRepo.create({ employeeId: b.id, type: 'rp_elso' });

  assertEq(CaseRepo.destroyForEmployee(a.id), 2);
  assertEq(CaseRepo.all().length, 1);
  assertEq(CaseRepo.forEmployee(b.id).length, 1);
});

atest('ügytípus nélkül nem hozható létre ügy', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  await assertThrows(() => CaseRepo.create({ employeeId: emp.id, type: 'nincs_ilyen' }),
    /Ismeretlen ügytípus/);
  await assertThrows(() => CaseRepo.create({ type: 'rp_elso' }),
    /nincs dolgozóhoz rendelve/);
});

// ════════════════════════════════════════════════════════════════════════════
asection('Visszamenőleges rögzítés');

atest('a történés napja megadható, a rögzítésé megmarad audit-nyomnak', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });

  // „Múlt kedden megjött a hiánypótlási felhívás"
  CaseRepo.setStatus(ugy.id, 'beadva', { occurredAt: '2026-07-20', note: 'beadva' });

  const e = CaseRepo.get(ugy.id).events[1];
  assertEq(e.occurredAt, '2026-07-20', 'a történés napja nem rögzült');
  assert(e.at.startsWith(new Date().toISOString().slice(0, 10)), 'a rögzítés ideje nem a mai');
  assertEq(CaseRepo.isBackdated(e), true, 'nem jelzi utólagosnak');
});

atest('az idővonal a TÖRTÉNÉS szerint rendez, nem a rögzítés szerint', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', openedAt: '2026-07-01' });

  // Fordított sorrendben visszük fel őket
  CaseRepo.setStatus(ugy.id, 'elbiralas',   { occurredAt: '2026-07-25', note: 'késői' });
  CaseRepo.setStatus(ugy.id, 'beadva',      { occurredAt: '2026-07-10', note: 'korábbi' });

  const esemenyek = CaseRepo.timeline(CaseRepo.get(ugy.id), {}, '2026-08-01')
    .filter(p => p.kind === 'esemeny');
  const napok = esemenyek.map(e => e.date);
  assertEq(napok.join(','), '2026-07-01,2026-07-10,2026-07-25',
    'a rögzítés sorrendjét mutatja a történés helyett');
});

atest('a lezárás dátuma is a történés napja', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });
  CaseRepo.setStatus(ugy.id, 'lezarva', { outcome: 'megadva', occurredAt: '2026-07-15' });

  assertEq(CaseRepo.get(ugy.id).closedAt, '2026-07-15',
    'a döntés napja helyett a rögzítés napját írta be');
});

atest('jövőbeli történés nem fogadható el', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });
  await assertThrows(() => CaseRepo.setStatus(ugy.id, 'beadva', { occurredAt: '2099-01-01' }),
    /nem lehet a jövőben/);
});

atest('elgépelt dátum utólag javítható, az audit-nyom viszont nem', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });
  CaseRepo.setStatus(ugy.id, 'beadva', { occurredAt: '2026-07-02', note: 'beadva' });

  const eredetiAt = CaseRepo.get(ugy.id).events[1].at;
  CaseRepo.updateEvent(ugy.id, 1, { occurredAt: '2026-07-20', note: 'beadva (javított dátum)' });

  const e = CaseRepo.get(ugy.id).events[1];
  assertEq(e.occurredAt, '2026-07-20');
  assertEq(e.at, eredetiAt, 'a rögzítés ideje megváltozott – az audit-nyom sérült');
  assert(/javított/.test(e.note));
});

atest('a lezáró bejegyzés javítása a lezárás dátumát is viszi', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });
  CaseRepo.setStatus(ugy.id, 'lezarva', { outcome: 'megadva', occurredAt: '2026-07-15' });
  CaseRepo.updateEvent(ugy.id, 1, { occurredAt: '2026-07-18' });

  assertEq(CaseRepo.get(ugy.id).closedAt, '2026-07-18');
});

atest('tévesen választott státusz utólag javítható', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });
  CaseRepo.setStatus(ugy.id, 'hianypotlas', { occurredAt: '2026-07-02' });

  CaseRepo.updateEvent(ugy.id, 1, { status: 'elbiralas' });

  const c = CaseRepo.get(ugy.id);
  assertEq(c.events[1].status, 'elbiralas', 'a bejegyzés státusza nem változott');
  assertEq(c.status, 'elbiralas', 'az ügy a régi, hibás státuszon ragadt');
});

atest('a státuszjavítás lezárhat és vissza is nyithat egy ügyet', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });
  CaseRepo.setStatus(ugy.id, 'elbiralas', { occurredAt: '2026-07-02' });

  CaseRepo.updateEvent(ugy.id, 1, { status: 'lezarva', outcome: 'megadva' });
  assertEq(CaseRepo.get(ugy.id).closedAt, '2026-07-02', 'a lezárás a történés napjára kerül');
  assertEq(CaseRepo.get(ugy.id).outcome, 'megadva');

  CaseRepo.updateEvent(ugy.id, 1, { status: 'elbiralas' });
  assertEq(CaseRepo.get(ugy.id).closedAt, null, 'a visszanyitás nem törölte a lezárást');
  assertEq(CaseRepo.get(ugy.id).outcome, null);
});

atest('kimenetel nélküli lezárásra javítás nem megy át – és nem is ír félig', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });
  CaseRepo.setStatus(ugy.id, 'beadva', { occurredAt: '2026-07-02' });

  await assertThrows(() => CaseRepo.updateEvent(ugy.id, 1, { status: 'lezarva' }),
    /kimenetel/);
  assertEq(CaseRepo.get(ugy.id).events[1].status, 'beadva', 'félig átírta a bejegyzést');

  await assertThrows(() => CaseRepo.updateEvent(ugy.id, 1, { status: 'nincs_ilyen' }),
    /nem tartozik/);
});

// ════════════════════════════════════════════════════════════════════════════
asection('Benyújtási sáv geometriája');

atest('a mérföldkövek a VALÓDI arányuknál állnak, nem egyenletesen', async () => {
  const ablak = CaseTypes.submissionWindow('rp_hosszabbitas', { expiration_of_rp: '2026-12-31' });
  const m = CaseTimeline.barModel(
    { window: ablak, phase: 'idealis', text: '', done: false }, '2026-11-01');

  assertEq(m.from, '2026-10-02');            // lejárat − 90 nap
  assertEq(m.to,   '2026-12-31');
  assertEq(m.days, 90);

  const p = Object.fromEntries(m.marks.map(k => [k.label, Math.round(k.pct * 10) / 10]));
  assertEq(p['legkorábbi'], 0);
  assertEq(p['határidő'],  Math.round((45 / 90) * 1000) / 10);   // −45 nap → 50%
  assertEq(p['legvégső'],  Math.round((75 / 90) * 1000) / 10);   // −15 nap → 83.3%
  assertEq(p['engedély lejár'], 100);

  // a mai nap ugyanazon a skálán: 2026-11-01 a 30. nap
  assertEq(Math.round(m.now.pct * 10) / 10, Math.round((30 / 90) * 1000) / 10);
  assertEq(m.now.out, false);

  // a szélső címkék befelé igazodnak, különben kilógnának a sávból
  assertEq(m.marks[0].shift, '0');
  assertEq(m.marks[m.marks.length - 1].shift, '-100%');
});

atest('30 naponként rovátka kerül a sávra', async () => {
  const ablak = CaseTypes.submissionWindow('rp_hosszabbitas', { expiration_of_rp: '2026-12-31' });
  const m = CaseTimeline.barModel(
    { window: ablak, phase: 'korai', text: '', done: false }, '2026-09-01');

  assertEq(m.ticks.map(t => t.iso).join(','), '2026-11-01,2026-12-01');
  assertEq(m.now.out, true, 'a sávon kívüli mai nap nincs megjelölve kívülállóként');
});

atest('beadás után a sáv a beadástól a hátralévő időig tart', async () => {
  const ablak = CaseTypes.submissionWindow('rp_hosszabbitas', { expiration_of_rp: '2026-12-31' });
  const m = CaseTimeline.barModel({
    window: ablak, phase: 'idealis', text: '', done: true,
    submittedAt: '2026-11-01', dueAt: '2027-01-20',
  }, '2026-12-01');

  assertEq(m.from, '2026-11-01', 'nem a beadás napjától indul');
  assertEq(m.to,   '2027-01-20', 'a határidő kilóg a sávból');
  assertEq(m.marks.map(k => k.label).join(','), 'beadva,engedély lejár,ügyintézési határidő');
  assertEq(m.segments.length, 1, 'beadás után nincs több sürgető szakasz');
});

// ════════════════════════════════════════════════════════════════════════════
asection('Ügyek láncolása');

atest('az új engedély lejárata a dolgozó adatai közé is bekerül', async () => {
  await tisztaAllapot();
  const emp = EmployeeRepo.create({
    fields: { surname: 'Nagy', forename: 'Béla', expiration_of_rp: '2026-10-15' },
    identifiers: [{ type: 'residence_permit', value: 'RP-REGI' }],
  });
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas' });
  CaseRepo.setStatus(ugy.id, 'lezarva', { outcome: 'megadva' });
  CaseRepo.recordProducedIdentifier(ugy.id, { value: 'RP-UJ', expiresAt: '2028-10-15' });

  const u = EmployeeRepo.get(emp.id);
  assertEq(u.fields.expiration_of_rp, '2028-10-15', 'a régi lejárat maradt');
  assertEq(u.fields.number_of_rp, 'RP-UJ');
  assertEq(EmployeeRepo.currentIdentifier(u, 'residence_permit').validTo, '2028-10-15');
});

atest('a következő ügy az ÚJ engedély ablakából indul', async () => {
  await tisztaAllapot();
  const emp = EmployeeRepo.create({
    fields: { surname: 'Nagy', forename: 'Béla', expiration_of_rp: '2026-10-15' },
  });
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas' });
  CaseRepo.setStatus(ugy.id, 'lezarva', { outcome: 'megadva' });
  CaseRepo.recordProducedIdentifier(ugy.id, { value: 'RP-UJ', expiresAt: '2028-10-15' });

  const uj = CaseRepo.openNextCase(ugy.id);
  assertEq(uj.type, 'rp_hosszabbitas');
  // 2028-10-15 − 90 nap
  assertEq(uj.openedAt, '2028-07-17', 'nem az új ablak nyitónapjától indul');
  assertEq(uj.closedAt, null);

  const ablak = CaseTypes.submissionWindow('rp_hosszabbitas', EmployeeRepo.get(emp.id).fields);
  assertEq(ablak.final, '2028-09-30');   // −15 nap
});

atest('lejárat ismerete nélkül nem lehet láncolni', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas' });
  CaseRepo.setStatus(ugy.id, 'lezarva', { outcome: 'megadva' });
  CaseRepo.recordProducedIdentifier(ugy.id, { value: 'RP-UJ' });   // lejárat nélkül

  await assertThrows(() => CaseRepo.openNextCase(ugy.id), /Nem ismert az új engedély lejárata/);
});

atest('a kétszeri előjegyzés felismerhető', async () => {
  await tisztaAllapot();
  const emp = EmployeeRepo.create({
    fields: { surname: 'Nagy', forename: 'Béla', expiration_of_rp: '2028-10-15' },
  });
  assertEq(CaseRepo.hasOpenCaseOfType(emp.id, 'rp_hosszabbitas'), false);
  CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas' });
  assertEq(CaseRepo.hasOpenCaseOfType(emp.id, 'rp_hosszabbitas'), true);
});

// ════════════════════════════════════════════════════════════════════════════
asection('Napi összefoglaló');

atest('a lejárt, sürgős és nyitott ügyek megszámolása', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const MA = '2026-08-08';
  CaseRepo.create({ employeeId: emp.id, type: 'szallashely_valtozas', dueAt: '2026-08-01' }); // lejárt (a mi határidőnk)
  CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', dueAt: '2026-08-01' }); // a hatóság csúszik — nem a mi mulasztásunk
  CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', dueAt: '2026-08-15' }); // sürgős
  CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', dueAt: '2026-12-01' }); // nyugodt
  const z = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', dueAt: '2026-08-01' });
  CaseRepo.setStatus(z.id, 'lezarva', { outcome: 'megadva' });

  const s = CaseRepo.summary(MA);
  assertEq(s.lejart, 1, 'a hatóság csúszása is lejártnak számított');
  assertEq(s.surgos, 1);
  assertEq(s.nyitott, 4, 'a lezárt is beleszámított');
});

// ════════════════════════════════════════════════════════════════════════════
asection('Azonosítók a dokumentumokba');

atest('a nyitott ügy EH száma és iktatószáma jelölőként elérhető', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas',
    ehNumber: 'EH18506859', fileNumber: '106-1-12345-2/2026-T' });

  const t = CaseRepo.docTags(emp.id);
  assertEq(t['EH szám'],    'EH18506859');
  assertEq(t['Iktatószám'], '106-1-12345-2/2026-T');
  // Ugyanaz több néven – a DocxService a `_`-t szóközre cseréli, ezért az
  // {{EH_szám}} és az {{eh_number}} is ide talál.
  for (const nev of ['EH-szám', 'EH szam', 'EH number', 'ehNumber']) {
    assertEq(t[nev], 'EH18506859', nev);
  }
});

atest('ügy nélküli dolgozónál üres, nem hiba', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const t = CaseRepo.docTags(emp.id);
  assertEq(t['EH szám'], '');
  assertEq(t['Iktatószám'], '');
  assertEq(CaseRepo.docIdentifiers(emp.id).caseId, null);
});

atest('LEZÁRT ügy száma nem kerül dokumentumra', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', ehNumber: 'EH-LEZART' });
  CaseRepo.setStatus(ugy.id, 'lezarva', { outcome: 'megadva' });
  // Egy most készülő beadványon a lezárt ügy száma nem hiányos adat, hanem
  // téves: rossz ügyre hivatkozna.
  assertEq(CaseRepo.docTags(emp.id)['EH szám'], '');
});

atest('több nyitott ügyből a legutóbb megnyitott nyer, és jelzi a többit', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  CaseRepo.create({ employeeId: emp.id, type: 'rp_elso',
    openedAt: '2026-01-10', ehNumber: 'EH-REGI' });
  CaseRepo.create({ employeeId: emp.id, type: 'szallashely_valtozas',
    openedAt: '2026-05-20', ehNumber: 'EH-UJ' });

  const a = CaseRepo.docIdentifiers(emp.id);
  assertEq(a.ehNumber, 'EH-UJ');
  assertEq(a.caseType, 'szallashely_valtozas');
  assert(a.ambiguous, 'nem jelezte, hogy több nyitott ügynek is van száma');
  assertEq(a.ehNumbers.length, 2);
});

// Ugyanaz a szám két ügyön az egyediség-ellenőrzés (10.) óta csak RÉGI adatból
// jöhet — ezért betöltéssel áll elő, nem `create`-tel.
atest('egy szám két nyitott ügyön nem kétértelmű (régi adat)', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = (id, type, openedAt) => ({ id, employeeId: emp.id, type, openedAt,
    status: CaseTypes.firstStatus(type), ehNumber: 'EH-AZONOS', events: [] });
  CaseRepo.useBackend(CaseRepo.createMemoryBackend({ version: 1, cases: [
    ugy('u1', 'rp_elso', '2026-01-10'), ugy('u2', 'szallashely_valtozas', '2026-05-20')] }));
  await CaseRepo.load();
  assert(!CaseRepo.docIdentifiers(emp.id).ambiguous, 'ugyanarra a számra figyelmeztetett');
});

atest('a szám nélküli (előjegyzett) ügy nem takarja el a számot hordozót', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas',
    openedAt: '2026-02-01', ehNumber: 'EH-ELO' });
  // Az openNextCase a JÖVŐBE jegyzi elő a következő ügyet – az sorrendben
  // elöl áll, de még nincs száma; nem hallgattathatja el a folyamatban lévőt.
  CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas', openedAt: '2027-09-01' });
  assertEq(CaseRepo.docIdentifiers(emp.id).ehNumber, 'EH-ELO');
});

atest('a két szám ugyanabból az ügyből jön', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', openedAt: '2026-01-10',
    ehNumber: 'EH-REGI', fileNumber: 'IKT-REGI' });
  CaseRepo.create({ employeeId: emp.id, type: 'szallashely_valtozas', openedAt: '2026-05-20',
    ehNumber: 'EH-UJ' });

  // A hatóság az EH szám és az iktatószám párosából azonosítja az ügyet: a
  // frissebb EH szám a régebbi ügy iktatószámával együtt hamis párost adna.
  const a = CaseRepo.docIdentifiers(emp.id);
  assertEq(a.ehNumber, 'EH-UJ');
  assertEq(a.fileNumber, '', 'másik ügy iktatószámát húzta be');
});

atest('csak iktatószám is elég forrásnak', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', fileNumber: 'IKT-EGYEDUL' });
  const a = CaseRepo.docIdentifiers(emp.id);
  assertEq(a.ehNumber, '');
  assertEq(a.fileNumber, 'IKT-EGYEDUL');
});

atest('másik dolgozó ügye nem szivárog át', async () => {
  await tisztaAllapot();
  const a = ujDolgozo({ surname: 'Egyik' });
  const b = ujDolgozo({ surname: 'Másik' });
  CaseRepo.create({ employeeId: a.id, type: 'rp_elso', ehNumber: 'EH-EGYIK' });
  assertEq(CaseRepo.docTags(b.id)['EH szám'], '');
});

atest('a törölt EH szám a dokumentumból is eltűnik', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const ugy = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', ehNumber: 'EH-TORLENDO' });
  CaseRepo.update(ugy.id, { ehNumber: '' });
  assertEq(CaseRepo.docTags(emp.id)['EH szám'], '');
});

// ════════════════════════════════════════════════════════════════════════════
asection('Ügynév, tartózkodási cél, Állapot (plans/TERV-kimenet-es-ugyek.md 4–5.)');

atest('az ügy neve a célból: „<cél> meghosszabbítása / kiadása”', async () => {
  assertEq(CaseTypes.title({ type: 'rp_hosszabbitas', purpose: 'vendegmunkas' }),
           'Vendégmunkás-tartózkodási engedély meghosszabbítása');
  assertEq(CaseTypes.title({ type: 'rp_hosszabbitas', purpose: 'nemzeti_kartya' }),
           'Nemzeti Kártya meghosszabbítása');
  assertEq(CaseTypes.title({ type: 'rp_elso', purpose: 'foglalkoztatasi' }),
           'Foglalkoztatási célú tartózkodási engedély kiadása');
  assertEq(CaseTypes.title({ type: 'rp_elso', purpose: 'eu_kek_kartya' }), 'EU Kék Kártya kiadása');
  assertEq(CaseTypes.title({ type: 'rp_elso' }), 'Tartózkodási engedély kiadása', 'cél nélkül a típus neve');
  assertEq(CaseTypes.title({ type: 'szallashely_valtozas', purpose: 'vendegmunkas' }),
           'Szálláshelyváltozás bejelentése', 'bejelentésnek nincs célja');
});

atest('a régi configban tárolt címke helyett a kódbeli, a sablonok megmaradnak', async () => {
  try {
    CaseTypes.loadFrom({ version: 1, types: [
      { key: 'szallashely_valtozas', label: { hu: 'Szálláshely-változás bejelentése' }, templates: ['lakcim.docx'] },
      { key: 'rp_elso', label: { hu: 'Tartózkodási engedély – első kérelem' } },
    ] });
    assertEq(CaseTypes.label('szallashely_valtozas'), 'Szálláshelyváltozás bejelentése');
    assertEq(CaseTypes.label('rp_elso'), 'Tartózkodási engedély kiadása');
    assertEq(CaseTypes.byKey('szallashely_valtozas').templates.join(), 'lakcim.docx');
    assert(CaseTypes.byKey('munkaviszony_kijelentes'), 'a configból hiányzó seed-típus is megvan');
  } finally { CaseTypes.loadFrom(null); }
});

atest('a cél tárolódik, ismeretlen célt nem fogad el, bejelentésnél nincs', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const u = CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas', purpose: 'nemzeti_kartya' });
  assertEq(CaseRepo.get(u.id).purpose, 'nemzeti_kartya');
  await assertThrows(() => CaseRepo.update(u.id, { purpose: 'nincs_ilyen' }), /tartózkodási cél/);
  const b = CaseRepo.create({ employeeId: emp.id, type: 'szallashely_valtozas', purpose: 'vendegmunkas' });
  assertEq(CaseRepo.get(b.id).purpose, null);
});

atest('régi, cél nélküli lezárt ügy utólag célt kap — a lezárás és a határidő marad', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const u = CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas', triggerDate: '2026-01-10' });
  CaseRepo.setStatus(u.id, 'lezarva', { outcome: 'megadva' });
  const elotte = JSON.stringify([CaseRepo.get(u.id).closedAt, CaseRepo.get(u.id).dueAt, CaseRepo.get(u.id).outcome]);
  CaseRepo.update(u.id, { purpose: 'foglalkoztatasi' });
  const c = CaseRepo.get(u.id);
  assertEq(c.purpose, 'foglalkoztatasi');
  assertEq(JSON.stringify([c.closedAt, c.dueAt, c.outcome]), elotte);
  assertEq(CaseTypes.title(c), 'Foglalkoztatási célú tartózkodási engedély meghosszabbítása');
});

atest('a következő hosszabbítás előjegyzése átveszi a célt', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo({ expiration_of_rp: '2027-12-01' });
  const u = CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas', purpose: 'eu_kek_kartya' });
  CaseRepo.setStatus(u.id, 'lezarva', { outcome: 'megadva' });
  const uj = CaseRepo.openNextCase(u.id);
  assertEq(uj.purpose, 'eu_kek_kartya');
});

atest('Állapot: lezárt kérelemnél a kimenetel, bejelentésnél a záró státusz', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const k = CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas', purpose: 'vendegmunkas' });
  assertEq(CaseRepo.allapotSzoveg(k), 'Előkészítés');
  CaseRepo.setStatus(k.id, 'lezarva', { outcome: 'megadva' });
  assertEq(CaseRepo.allapotSzoveg(CaseRepo.get(k.id)), 'Engedélyezve');
  const b = CaseRepo.create({ employeeId: emp.id, type: 'szallashely_valtozas' });
  CaseRepo.setStatus(b.id, 'lezarva', { outcome: 'megadva' });
  assertEq(CaseRepo.allapotSzoveg(CaseRepo.get(b.id)), 'Tudomásul véve');
});

atest('bejelentés: két kimenetel, ritka hiánypótlás, munkaviszonynál nincs iktatószám (2026-12-09)', async () => {
  await tisztaAllapot();
  const kulcsok = t => CaseTypes.outcomes(t).map(o => o.key).join(',');
  assertEq(kulcsok('munkaviszony_bejelentes'), 'tudomasul_veve,torolve');
  assert(kulcsok('rp_hosszabbitas').includes('megadva'), 'a kérelem kimenetelei maradnak');
  assertEq(CaseTypes.hasFileNumber('munkaviszony_bejelentes'), false);
  assertEq(CaseTypes.hasFileNumber('munkaviszony_kijelentes'), false);
  assertEq(CaseTypes.hasFileNumber('szallashely_valtozas'), true);
  const k = CaseTypes.kovetkezoLepes('munkaviszony_bejelentes', 'beadva');
  assertEq(JSON.stringify([k.fo.key, k.mellek.key]), '["lezarva","hianypotlas"]');
  const emp = ujDolgozo();
  const b = CaseRepo.create({ employeeId: emp.id, type: 'munkaviszony_kijelentes' });
  CaseRepo.setStatus(b.id, 'lezarva', { outcome: 'torolve' });
  assertEq(CaseRepo.allapotSzoveg(CaseRepo.get(b.id)), 'Technikailag lezárva (törölve)');
  const zaro = CaseRepo.timeline(CaseRepo.get(b.id), {}, '2026-12-09').find(p => p.outcome);
  assertEq(zaro.label, 'Technikailag lezárva (törölve)');
});

atest('a munkaviszony meg nem kezdése külön bejelentés, a megszűnés szabályaival (2026-12-09)', async () => {
  await tisztaAllapot();
  const t = CaseTypes.byKey('munkaviszony_meg_nem_kezdes');
  assert(t, 'a seedben van');
  assertEq(t.kind, 'bejelentes');
  assertEq(t.label.hu, 'Munkaviszony meg nem kezdésének bejelentése');
  assertEq(CaseTypes.hasFileNumber('munkaviszony_meg_nem_kezdes'), false);
  assertEq(CaseTypes.isAdvisoryDeadline('munkaviszony_meg_nem_kezdes'), true);
  assertEq(CaseTypes.suggestDueDate('munkaviszony_meg_nem_kezdes', '2026-08-10'),
    CaseTypes.suggestDueDate('munkaviszony_kijelentes', '2026-08-10'));
  assertEq(CaseTypes.outcomes('munkaviszony_meg_nem_kezdes').map(o => o.key).join(','), 'tudomasul_veve,torolve');
});

atest('lezárt ügy idővonala: nincs határidő, nincs benyújtási pont, a záró bejegyzés neve a kimenetel', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo({ expiration_of_rp: '2026-12-31' });
  const u = CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas', purpose: 'vendegmunkas' });
  CaseRepo.setStatus(u.id, 'beadva', { occurredAt: '2026-09-29' });
  CaseRepo.update(u.id, { triggerDate: '2026-10-05' });
  const nyitott = CaseRepo.timeline(CaseRepo.get(u.id), emp.fields, '2026-10-20');
  assert(nyitott.some(p => p.kind === 'hatarido'), 'nyitott ügynél van határidő');
  CaseRepo.setStatus(u.id, 'lezarva', { outcome: 'megadva', occurredAt: '2026-10-19' });
  const tl = CaseRepo.timeline(CaseRepo.get(u.id), emp.fields, '2026-10-20');
  assertEq(tl.filter(p => p.kind === 'hatarido' || p.kind === 'ablak').length, 0,
    'döntés után a határidő és a régi engedély lejárata értelmetlen');
  assertEq(tl.find(p => p.outcome).label, 'Engedélyezve');
  sandbox.escHtml = sandbox.escHtml || (s => String(s ?? ''));   // a render a utils.js-ét hívná
  const html = CaseTimeline.render(CaseRepo.get(u.id), emp.fields, '2026-10-20');
  assert(!/Lezárva/.test(html), 'a fejlécben és az idővonalon ne legyen „Lezárva”');
  assert(!/ct-window/.test(html), 'lezárt ügynél nincs benyújtási sáv');
  assert(/Vendégmunkás-tartózkodási engedély meghosszabbítása/.test(html), 'a fejléc az ügy neve');
});

// ════════════════════════════════════════════════════════════════════════════
asection('Engedélyezés után (plans/TERV-kimenet-es-ugyek.md 6.)');

async function engedelyezettUgy() {
  await tisztaAllapot();
  const emp = ujDolgozo({ expiration_of_rp: '2026-12-01' });
  const u = CaseRepo.create({ employeeId: emp.id, type: 'rp_hosszabbitas', purpose: 'vendegmunkas' });
  CaseRepo.setStatus(u.id, 'lezarva', { outcome: 'megadva', occurredAt: '2026-10-27', validUntil: '2027-12-01' });
  return { emp, u: CaseRepo.get(u.id) };
}

atest('engedélyezés sorozatszám nélkül: az érvényesség az ügyre és a dolgozóhoz kerül', async () => {
  const { emp, u } = await engedelyezettUgy();
  assertEq(u.validUntil, '2027-12-01');
  assertEq(u.producedId, null, 'sorozatszám még nincs — nem is kell');
  assertEq(EmployeeRepo.get(emp.id).fields.expiration_of_rp, '2027-12-01',
    'a következő hosszabbítás ablaka és a hónapmappa ebből számol');
});

atest('a teendők: öt tétel, a bejelentés határideje a döntés + 5 nap', async () => {
  const { u } = await engedelyezettUgy();
  const l = CaseRepo.teendok(u);
  assertEq(l.map(t => t.key).join(), 'bejelentes,sap,okmany,masolat,taj');
  assertEq(l[0].hatarido, '2026-11-01');
  assertEq(CaseRepo.nyitottTeendok(u), 5);
  assertEq(CaseRepo.teendoLejart(u, '2026-11-01'), false, 'az utolsó napon még nem késik');
  assertEq(CaseRepo.teendoLejart(u, '2026-11-02'), true);
});

atest('pipálás: kész-nap és idővonal-bejegyzés; az okmányt csak a sorozatszám teszi késszé', async () => {
  const { u } = await engedelyezettUgy();
  const elotte = u.events.length;
  CaseRepo.setTeendo(u.id, 'bejelentes', true);
  const c = CaseRepo.get(u.id);
  assert(c.teendok.bejelentes, 'nincs kész-nap');
  assertEq(c.events.length, elotte + 1);
  assertEq(CaseRepo.teendoLejart(c, '2026-12-31'), false, 'kész teendő nem késik');
  await assertThrows(() => CaseRepo.setTeendo(u.id, 'okmany', true), /sorozatszám/);
  CaseRepo.setTeendo(u.id, 'bejelentes', false);
  assertEq(CaseRepo.get(u.id).teendok.bejelentes, undefined, 'visszavonható');
});

atest('bejelentés-ügy: a dolgozóé, a döntés után nyitott; a régi és a másé nem', async () => {
  const { emp, u } = await engedelyezettUgy();
  assertEq(CaseRepo.bejelentesUgye(u), null, 'még nincs');
  const regi = CaseRepo.create({ employeeId: emp.id, type: 'munkaviszony_bejelentes' });
  CaseRepo.get(regi.id).openedAt = '2026-01-05';      // az előző engedély bejelentése
  const masik = ujDolgozo({});
  CaseRepo.create({ employeeId: masik.id, type: 'munkaviszony_bejelentes' });
  assertEq(CaseRepo.bejelentesUgye(u), null, 'a régi és a más dolgozóé nem számít');
  const uj = CaseRepo.create({ employeeId: emp.id, type: 'munkaviszony_bejelentes', ehNumber: 'EH20122004' });
  assertEq(CaseRepo.bejelentesUgye(u).id, uj.id);
});

atest('SAP-dátumok a kérelemre: csak érvényes nap, csak engedélyezett ügyre', async () => {
  const { emp, u } = await engedelyezettUgy();
  const nyitott = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso', purpose: 'vendegmunkas' });
  CaseRepo.setSap([{ id: u.id, kilepes: '2026-11-30', belepes: '2026-12-01' },
                   { id: nyitott.id, kilepes: '2026-11-30' }]);
  assertEq(JSON.stringify(CaseRepo.get(u.id).sap), JSON.stringify({ kilepes: '2026-11-30', belepes: '2026-12-01' }));
  assertEq(CaseRepo.get(nyitott.id).sap, undefined, 'nem engedélyezett ügyre nem ír');
  CaseRepo.setSap([{ id: u.id, kilepes: '2026-1', belepes: '' }]);
  assertEq(JSON.stringify(CaseRepo.get(u.id).sap), JSON.stringify({ kilepes: null, belepes: null }),
    'félbehagyott / törölt dátum: üres, nem szemét');
});

atest('bejelentés indítása: kérdés nélkül, határidő a döntéstől, a kérelemhez kötve', async () => {
  const { u } = await engedelyezettUgy();                // döntés: 2026-10-27
  const b = CaseRepo.bejelentesInditasa(u.id);
  assertEq(b.type, 'munkaviszony_bejelentes');
  assertEq(b.kerelemId, u.id);
  assertEq(b.triggerDate, '2026-10-27', 'a kezdő nap a döntés kiadása');
  assertEq(b.dueAt, '2026-11-01', 'döntés + 5 nap — egyezik a teendő határidejével');
  assertEq(b.dueAt, CaseRepo.teendok(u).find(t => t.key === 'bejelentes').hatarido);
  assertEq(b.fileNumber, '', 'a bejelentés nem kap iktatószámot');
  assertEq(CaseRepo.bejelentesInditasa(u.id).id, b.id, 'másodszor a meglévőt adja');
  assertEq(CaseRepo.all().filter(c => c.type === 'munkaviszony_bejelentes').length, 1);
  await assertThrows(() => CaseRepo.bejelentesInditasa(b.id), /engedélyezett/);
});

atest('sorozatszám: a lejárat a határozatból, az okmány-teendő kész', async () => {
  const { emp, u } = await engedelyezettUgy();
  CaseRepo.recordProducedIdentifier(u.id, { value: 'RP123456' });
  const c = CaseRepo.get(u.id);
  assertEq(c.producedId.expiresAt, '2027-12-01');
  assert(c.teendok.okmany, 'az okmány-teendő nem lett kész');
  assertEq(EmployeeRepo.get(emp.id).fields.number_of_rp, 'RP123456');
});

atest('sorozatszám után a bejegyzés-javítás nem veszi el a kimenetelt', async () => {
  // Régi hiba: a sorozatszám-bejegyzés a záró státuszt hordozta kimenetel nélkül,
  // és az ujraszamolAllapot ebből olvasta vissza az ügy állapotát.
  const { u } = await engedelyezettUgy();
  CaseRepo.recordProducedIdentifier(u.id, { value: 'RP1' });
  CaseRepo.updateEvent(u.id, 0, { note: 'javított megjegyzés' });
  const c = CaseRepo.get(u.id);
  assertEq(c.outcome, 'megadva');
  assertEq(CaseRepo.allapotSzoveg(c), 'Engedélyezve');
});

atest('az érvényesség javítása a dolgozónál is javít', async () => {
  const { emp, u } = await engedelyezettUgy();
  CaseRepo.update(u.id, { validUntil: '2027-11-30' });
  assertEq(EmployeeRepo.get(emp.id).fields.expiration_of_rp, '2027-11-30');
});

atest('nincs teendő: elutasításnál, bejelentésnél, nyitott ügynél', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const e = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });
  assertEq(CaseRepo.teendok(e), null, 'nyitott');
  CaseRepo.setStatus(e.id, 'lezarva', { outcome: 'elutasitva' });
  assertEq(CaseRepo.teendok(CaseRepo.get(e.id)), null, 'elutasítva');
  const b = CaseRepo.create({ employeeId: emp.id, type: 'szallashely_valtozas' });
  CaseRepo.setStatus(b.id, 'lezarva', { outcome: 'megadva' });
  assertEq(CaseRepo.teendok(CaseRepo.get(b.id)), null, 'bejelentés');
});

atest('az idővonal: teendőlista, érvényesség a fejlécben és a záró bejegyzésen', async () => {
  const { emp, u } = await engedelyezettUgy();
  sandbox.escHtml = sandbox.escHtml || (s => String(s ?? ''));
  const html = CaseTimeline.render(u, EmployeeRepo.get(emp.id).fields, '2026-10-29');
  // A teendőlista saját aktacsoport (2026-12-09): nem az idővonal dobozában
  assert(!/data-teendo=/.test(html), 'a teendőlista nem az idővonal része');
  const teendok = CaseTimeline.teendokHtml(u, '2026-10-29');
  assert(/Teendők az engedélyezés után[\s\S]*0\/5 kész/.test(teendok), 'nincs teendőlista');
  assert(/data-teendo="bejelentes"/.test(teendok));
  assert(/új engedély: 2027\.12\.01-ig/.test(html), 'a fejlécben nincs az érvényesség');
  const zaro = CaseRepo.timeline(u, {}, '2026-10-29').find(p => p.outcome);
  assertEq(zaro.validUntil, '2027-12-01');
});

asection('Akta: fő gomb és Visszavonás (TERV-ux-d-asztali.md D3)');

atest('a következő lépés: a hiánypótlás mellékút, nem fő gomb', () => {
  const k = (t, s) => { const r = CaseTypes.kovetkezoLepes(t, s); return [r.fo && r.fo.key, r.mellek && r.mellek.key]; };
  assertEq(JSON.stringify(k('rp_elso', 'elokeszites')), '["beadva",null]');
  assertEq(JSON.stringify(k('rp_elso', 'beadva')), '["elbiralas","hianypotlas"]');
  assertEq(JSON.stringify(k('rp_elso', 'hianypotlas')), '["elbiralas",null]');
  assertEq(JSON.stringify(k('rp_elso', 'elbiralas')), '["lezarva",null]');
  assertEq(JSON.stringify(k('rp_elso', 'lezarva')), '[null,null]');
  // Bejelentésnél is lehet (ritkán) hiánypótlás — mellékút (2026-12-09)
  assertEq(JSON.stringify(k('szallashely_valtozas', 'beadva')), '["lezarva","hianypotlas"]');
});

atest('restore: a státuszváltás előtti másolat visszaáll', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const u = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });
  const elotte = JSON.parse(JSON.stringify(CaseRepo.get(u.id)));
  CaseRepo.setStatus(u.id, 'beadva', { ehNumber: 'EH1' });
  assertEq(CaseRepo.get(u.id).status, 'beadva');
  CaseRepo.restore(elotte);
  assertEq(CaseRepo.get(u.id).status, 'elokeszites');
  assertEq(CaseRepo.get(u.id).ehNumber || '', '');
  assertEq(CaseRepo.get(u.id).events.length, elotte.events.length);
});

atest('restore: törölt ügyre hibát ad', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const u = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });
  const m = JSON.parse(JSON.stringify(u));
  CaseRepo.destroy(u.id);
  await assertThrows(() => CaseRepo.restore(m), /törlődött/);
});

atest('iratKesz: a nyitott ügy sablonlistájából feljegyzi, a hiányzó fogy', async () => {
  await tisztaAllapot();
  const emp = ujDolgozo();
  const u = CaseRepo.create({ employeeId: emp.id, type: 'rp_elso' });
  const regi = CaseTypes.templatesFor(u.type, u.purpose);
  await CaseTypes.setTemplatesFor(u.type, u.purpose, ['A-kerelem', 'B-nyilatkozat']);
  const lista = CaseTypes.templatesFor(u.type, u.purpose);
  assertEq(lista.length, 2);
  assertEq(CaseRepo.hianyzoIratok(CaseRepo.get(u.id)).length, lista.length);
  assertEq(CaseRepo.iratKesz(emp.id, lista[0]), 1);
  assertEq(CaseRepo.iratKesz(emp.id, 'nem-ehhez-valo-sablon'), 0);
  assertEq(CaseRepo.hianyzoIratok(CaseRepo.get(u.id)).join('|'), lista.slice(1).join('|'));
  await CaseTypes.setTemplatesFor(u.type, u.purpose, regi);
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
