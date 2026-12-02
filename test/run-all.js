'use strict';

// Minden teszt futtatása: node test/run-all.js

const { spawnSync } = require('child_process');
const path = require('path');

const suites = ['auto-tests.js', 'employee-repo.test.js', 'schema.test.js', 'schema-from-xlsx.test.js', 'schema-from-xlsx-date.test.js', 'xlsx.test.js', 'docgen-resolve.test.js', 'fs-service.test.js', 'celmappa.test.js', 'adatmappa.test.js', 'indulas.test.js', 'roles.test.js', 'auth.test.js', 'login.test.js', 'tokens.test.js', 'docgen-egyszeru.test.js', 'keret.test.js', 'szotar.test.js', 'leaders.test.js', 'hosszabbitas.test.js', 'logger.test.js', 'vbs-encoding.test.js', 'docx-pdf.test.js', 'cases.test.js', 'cases-dashboard.test.js', 'bulk-case.test.js', 'case-docs.test.js', 'case-xlsx.test.js', 'eh-forms.test.js', 'e2e.test.js', 'sdt-checkbox.test.js', 'pdf-service.test.js', 'pdf-chain.test.js', 'transfers.test.js', 'transfer-pdf.test.js', 'form-pdf.test.js', 'verzio.test.js', 'frissit.test.js'];
let failedSuites = 0;

for (const s of suites) {
  console.log(`\n${'═'.repeat(60)}\n▶ ${s}\n${'═'.repeat(60)}`);
  const r = spawnSync(process.execPath, [path.join(__dirname, s)], { stdio: 'inherit' });
  if (r.status !== 0) failedSuites++;
}

console.log(`\n${'═'.repeat(60)}`);
if (failedSuites) {
  console.log(`${failedSuites} tesztkészlet hibás.`);
  process.exit(1);
}
console.log('Minden tesztkészlet sikeres ✓');
