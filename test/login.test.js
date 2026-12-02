'use strict';

// Kilépés és függő mentés (TERV-ux-felulvizsgalat.md 3.3, A2b).
// Futtatás: node test/login.test.js
//
// A hiba, amit fog: a tárolók 800 ms-ra időzítve mentenek. Ha a Kilépés
// azonnal újratölti a lapot, egy épp átírt mező elveszik — közös Z: meghajtón
// ez a leggyakoribb „eltűnt a módosításom” eset.

const fs = require('fs');
const path = require('path');
const vm = require('vm');

let passed = 0, failed = 0;
const failures = [];
async function test(name, fn) {
  try { await fn(); console.log(`  ✓ ${name}`); passed++; }
  catch (e) {
    console.log(`  ✗ ${name}`); console.log(`    ${e.message}`);
    failed++; failures.push({ name, error: e.message });
  }
}
function assert(c, m) { if (!c) throw new Error(m || 'assertion failed'); }
function assertEq(a, b, m) {
  if (a !== b) throw new Error(`${m || 'assertEq'}: várt ${JSON.stringify(b)}, kapott ${JSON.stringify(a)}`);
}

function betolt({ flushHiba = null } = {}) {
  const naplo = [];
  const tarolo = nev => ({
    flush: () => new Promise((res, rej) => setTimeout(() => {
      if (flushHiba === nev) return rej(new Error('ütközés'));
      naplo.push('flush:' + nev); res();
    }, 20)),
  });
  const sb = {
    console, setTimeout, Promise,
    EmployeeRepo: tarolo('emp'), CaseRepo: tarolo('case'), TransferRepo: tarolo('tr'),
    Auth: { currentUser: () => 'Kiss Anna', logout: () => naplo.push('auth.logout') },
    BevLogger: { info() {}, warn() {}, error() {} },
    toast: (msg, t) => naplo.push('toast:' + t),
    location: { reload: () => naplo.push('reload') },
  };
  sb.globalThis = sb;
  vm.createContext(sb);
  // A `const` modulok a kontextus lexikai környezetében élnek: ugyanígy, mint a böngészőben
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/modules/login.js'), 'utf8')
    + '\n;globalThis.LoginModule = LoginModule;', sb);
  return { L: sb.LoginModule, naplo };
}

(async () => {
  console.log('\n[Kilépés]');

  await test('a kilépés megvárja mind a három tároló mentését, és csak utána tölt újra', async () => {
    const { L, naplo } = betolt();
    const ok = await L.logout();
    assertEq(ok, true);
    const reload = naplo.indexOf('reload');
    assert(reload > -1, 'nem töltött újra');
    for (const t of ['flush:emp', 'flush:case', 'flush:tr']) {
      const i = naplo.indexOf(t);
      assert(i > -1 && i < reload, `${t} nem az újratöltés előtt futott: ${naplo.join(', ')}`);
    }
  });

  await test('sikertelen mentésnél nem lép ki, és hibát mutat', async () => {
    const { L, naplo } = betolt({ flushHiba: 'case' });
    const ok = await L.logout();
    assertEq(ok, false);
    assert(!naplo.includes('reload'), 'újratöltött, pedig a mentés elbukott');
    assert(!naplo.includes('auth.logout'), 'kiléptetett, pedig a mentés elbukott');
    assert(naplo.includes('toast:error'), 'nincs hibaüzenet');
  });

  console.log(`\n${'='.repeat(60)}`);
  console.log(`Eredmény: ${passed} sikeres / ${failed} hibás (összesen ${passed + failed})`);
  if (failed) {
    failures.forEach(f => console.log(`  ✗ ${f.name}: ${f.error}`));
    process.exit(1);
  }
  console.log('Mind sikeres ✓');
})();
