'use strict';

/**
 * Ügy létrehozása / szerkesztése és státusz-léptetés.
 *
 * Két párbeszéd:
 *   open()       – új ügy vagy a törzsadatok módosítása
 *   openStatus() – státuszváltás, lezáráskor kötelező kimenetellel
 *
 * Mindkettőben megadható EH szám és iktatószám: az iktatószám gyakran csak
 * beadáskor keletkezik, ezért a státuszváltásnál is kérjük.
 */
const CaseForm = (() => {

  function dolgozo(e) {
    const v = SchemaStore.resolveValues(e.fields, 'hu');
    const sap = EmployeeRepo.currentIdentifier(e, 'sap');
    return { id: e.id, nev: [v.surname, v.forename].filter(Boolean).join(' ') || '(névtelen)', torzsszam: sap ? sap.value : '' };
  }

  function dolgozok() {
    try {
      return EmployeeRepo.all().map(dolgozo).sort((a, b) => a.nev.localeCompare(b.nev, 'hu'));
    } catch { return []; }
  }

  /** „Név (törzsszám)” — a datalist eleme; a `DocgenEgyszeru.keres` ezt az alakot is érti. */
  const cimke = d => d.nev + (d.torzsszam ? ` (${d.torzsszam})` : '');

  function mezoi(employeeId) {
    try { return (EmployeeRepo.get(employeeId) || {}).fields || {}; }
    catch { return {}; }
  }

  // ── Új ügy / szerkesztés ───────────────────────────────────────────────────

  /** `onCancel`: a Mégse helyett „Vissza” — bezárás után ez fut (az Új ügy választó). */
  function open({ caseId = null, employeeId = null, type = null, note = '', onSaved = null, onCancel = null } = {}) {
    const szerkesztes = !!caseId;
    const c = szerkesztes ? CaseRepo.get(caseId) : null;
    if (szerkesztes && !c) { toast('Az ügy nem található', 'error'); return; }

    const emberek = dolgozok();
    // A program semmit nem tölt ki magától: új ügynél a dolgozó üresen indul
    const valasztottEmber = c ? c.employeeId : (employeeId || '');
    const elotolt = valasztottEmber && EmployeeRepo.get(valasztottEmber);
    const valasztottTipus = c ? c.type : (type || (CaseTypes.all()[0] || {}).key || '');

    showDialog({
      title: szerkesztes ? 'Ügy adatai' : 'Új ügy',
      body: `
        <div class="cf-grid">
          <label class="cf-field">
            <span>Munkavállaló</span>
            <input type="text" id="cf-emp" class="field-input" autocomplete="off" spellcheck="false"
                   placeholder="Név vagy törzsszám" value="${escHtml(elotolt ? cimke(dolgozo(elotolt)) : '')}"
                   ${szerkesztes ? 'disabled' : 'list="cf-emp-lista"'}>
            ${szerkesztes ? '' : `<datalist id="cf-emp-lista">${emberek.map(e => `<option value="${escHtml(cimke(e))}"></option>`).join('')}</datalist>`}
            <span class="hiany-sor" id="cf-emp-hiba" aria-live="polite"></span>
          </label>

          <label class="cf-field">
            <span>Ügytípus</span>
            <select id="cf-type" class="field-input">
              ${CaseTypes.all().map(t => `<option value="${escHtml(t.key)}" ${t.key === valasztottTipus ? 'selected' : ''}>${escHtml(t.label.hu)}</option>`).join('')}
            </select>
          </label>

          <label class="cf-field" id="cf-purpose-wrap">
            <span>Tartózkodási cél${szerkesztes ? '' : ' <strong>(kötelező)</strong>'}</span>
            <select id="cf-purpose" class="field-input">
              <option value="">— válassz —</option>
              ${CaseTypes.purposes().map(p => `<option value="${escHtml(p.key)}" ${c && c.purpose === p.key ? 'selected' : ''}>${escHtml(p.label)}</option>`).join('')}
            </select>
            <small>Ebből lesz az ügy neve, pl. „Nemzeti Kártya meghosszabbítása”.</small>
          </label>

          <label class="cf-field">
            <span id="cf-trigger-label">${escHtml(CaseTypes.triggerLabel(valasztottTipus))}</span>
            ${dateFieldHtml({ id: 'cf-trigger', value: c && c.triggerDate || '' })}
            <small id="cf-trigger-hint">Ebből számoljuk a határidőt. Amíg üres, nincs határidő.</small>
          </label>

          <label class="cf-field">
            <span>Határidő</span>
            ${dateFieldHtml({ id: 'cf-due', value: c && c.dueAt || '' })}
            <small id="cf-due-hint"></small>
          </label>

          <label class="cf-field">
            <span>EH szám</span>
            <input type="text" id="cf-eh" class="field-input" value="${escHtml(c && c.ehNumber || '')}"
                   placeholder="pl. EH18506859">
          </label>

          <label class="cf-field">
            <span>Iktatószám</span>
            <input type="text" id="cf-file" class="field-input" value="${escHtml(c && c.fileNumber || '')}"
                   placeholder="pl. 106-1-12345-2/2026-T">
          </label>

          ${c && CaseRepo.teendok(c) ? `
          <label class="cf-field">
            <span>Engedély érvényes (a határozat szerint)</span>
            ${dateFieldHtml({ id: 'cf-valid', value: c.validUntil || '' })}
          </label>` : ''}

          <label class="cf-field cf-field--wide">
            <span>Megjegyzés</span>
            <textarea id="cf-note" class="field-input" rows="2">${escHtml(c ? c.note || '' : note)}</textarea>
          </label>
        </div>

        <div id="cf-window" class="cf-window"></div>
      `,
      footer: `
        <button class="btn btn-ghost btn-sm" ${onCancel ? 'data-megse id="cf-vissza"' : 'data-zar'}>${onCancel ? 'Vissza' : 'Mégse'}</button>
        <button class="btn btn-primary btn-sm" id="cf-save">${szerkesztes ? 'Mentés' : 'Ügy megnyitása'}</button>
      `,
    });

    const q = s => document.getElementById(s);
    // A kiválasztott dolgozó: gépelés közben csendben old fel, a hibát a mentés mondja ki
    let empId = valasztottEmber;
    q('cf-vissza')?.addEventListener('click', () => { closeDialog(); onCancel(); });
    const tipusEl = q('cf-type'), triggerEl = q('cf-trigger'), dueEl = q('cf-due');
    let dueKezzel = !!(c && c.dueAt);

    dueEl.addEventListener('input', () => { dueKezzel = true; frissit(); });
    // A maszkolt dátummező `input`-ot ad gépelés közben – a `change` csak
    // fókuszvesztéskor jönne, addig a határidő-előnézet elavult maradna.
    triggerEl.addEventListener('input', () => { dueKezzel = false; frissit(); });

    function frissit() {
      const tk = tipusEl.value;
      q('cf-trigger-label').textContent = CaseTypes.triggerLabel(tk);
      q('cf-purpose-wrap').style.display = CaseTypes.needsPurpose(tk) ? '' : 'none';

      // A határidő a kezdő dátumból számolódik, ha nem írták felül kézzel
      if (!dueKezzel) {
        dueEl.value = CaseTypes.suggestDueDate(tk, triggerEl.value || null) || '';
      }
      q('cf-due-hint').textContent = dueEl.value
        ? (CaseTypes.isAdvisoryDeadline(tk)
            ? 'Tájékoztató – a megadott naptól számolva'
            : 'A hatóság ügyintézési határideje')
        : 'Add meg a kezdő dátumot, vagy írd be kézzel';

      // Benyújtási ablak előnézete
      const ablak = CaseTypes.submissionWindow(tk, mezoi(empId));
      q('cf-window').innerHTML = ablak
        ? CaseTimeline.renderWindowBar(
            { window: ablak, phase: CaseTypes.windowPhase(ablak),
              text: benyujtasSzoveg(ablak), done: false },
            CaseTypes.isoDate(new Date()))
        : '';
    }

    function benyujtasSzoveg(a) {
      const f = CaseTypes.windowPhase(a);
      return {
        korai:   'Még nem adható be',
        idealis: 'Beadható',
        siess:   'Határidőn túl – csak vis maior, közeleg a legvégső nap',
        lekesve: 'A benyújtási határidő lejárt',
      }[f] || '';
    }

    tipusEl.addEventListener('change', () => { dueKezzel = false; frissit(); });
    triggerEl.addEventListener('change', () => { dueKezzel = false; frissit(); });
    q('cf-emp').addEventListener('input', () => {
      empId = DocgenEgyszeru.egyDolgozo(emberek, q('cf-emp').value).id || '';
      q('cf-emp-hiba').textContent = '';
      frissit();
    });
    frissit();

    q('cf-save').addEventListener('click', () => {
      const celKell = CaseTypes.needsPurpose(tipusEl.value);
      // Új ügynél kötelező; a régi, cél nélküli ügy szerkesztése nem akad meg rajta.
      if (celKell && !szerkesztes && !q('cf-purpose').value) {
        toast('Add meg a tartózkodási célt', 'warn');
        q('cf-purpose').focus();
        return;
      }
      const adat = {
        type:        tipusEl.value,
        purpose:     celKell ? (q('cf-purpose').value || null) : null,
        ...(q('cf-valid') ? { validUntil: q('cf-valid').value || null } : {}),
        triggerDate: triggerEl.value || null,
        dueAt:       dueEl.value || null,
        ehNumber:    q('cf-eh').value,
        fileNumber:  q('cf-file').value,
        note:        q('cf-note').value,
      };
      try {
        let id;
        if (szerkesztes) {
          CaseRepo.update(caseId, adat);
          id = caseId;
        } else {
          if (!empId) {
            q('cf-emp-hiba').textContent = DocgenEgyszeru.egyDolgozo(emberek, q('cf-emp').value).hiba
              || 'Válaszd ki, kinek nyitod az ügyet.';
            q('cf-emp').focus();
            return;
          }
          id = CaseRepo.create(Object.assign({ employeeId: empId }, adat)).id;
        }
        closeDialog();
        toast(szerkesztes ? '✓ Ügy mentve' : '✓ Ügy megnyitva', 'success');
        if (onSaved) onSaved(id);
      } catch (e) {
        toast(e.message, 'error');
      }
    });
  }

  // ── Státusz-léptetés ───────────────────────────────────────────────────────

  function openStatus({ caseId, onSaved = null } = {}) {
    const c = CaseRepo.get(caseId);
    if (!c) { toast('Az ügy nem található', 'error'); return; }

    const statuszok = CaseTypes.statusesOf(c.type);
    const jelenlegi = statuszok.findIndex(s => s.key === c.status);
    const kovetkezo = statuszok[Math.min(jelenlegi + 1, statuszok.length - 1)];

    showDialog({
      title: `Státusz rögzítése — ${CaseTypes.title(c)}`,
      body: `
        <div class="cf-grid">
          <label class="cf-field">
            <span>Új státusz</span>
            <select id="cs-status" class="field-input">
              ${statuszok.map(s => `<option value="${escHtml(s.key)}" ${s.key === kovetkezo.key ? 'selected' : ''}>${escHtml(s.label)}${s.terminal ? ' (lezárás)' : ''}</option>`).join('')}
            </select>
          </label>

          <label class="cf-field">
            <span>Mikor történt?</span>
            ${dateFieldHtml({ id: 'cs-occurred', value: CaseTypes.isoDate(new Date()) })}
            <small>Ha napokkal később viszed fel, állítsd a tényleges napra.</small>
          </label>

          <label class="cf-field cf-field--wide" id="cs-outcome-wrap" style="display:none">
            <span>Kimenetel <strong>(lezáráshoz kötelező)</strong></span>
            <select id="cs-outcome" class="field-input">
              <option value="">— válassz —</option>
              ${CaseTypes.outcomes(c.type).map(o => `<option value="${escHtml(o.key)}">${escHtml(o.label)}</option>`).join('')}
            </select>
          </label>

          <label class="cf-field" id="cs-valid-wrap" style="display:none">
            <span>Engedély érvényes <strong>(a határozat szerint)</strong></span>
            ${dateFieldHtml({ id: 'cs-valid' })}
            <small>A sorozatszám az okmánnyal jön — az később, a teendők között.</small>
          </label>

          <label class="cf-field">
            <span>EH szám</span>
            <input type="text" id="cs-eh" class="field-input" value="${escHtml(c.ehNumber || '')}">
          </label>

          <label class="cf-field">
            <span>Iktatószám</span>
            <input type="text" id="cs-file" class="field-input" value="${escHtml(c.fileNumber || '')}">
          </label>

          <label class="cf-field cf-field--wide">
            <span>Megjegyzés</span>
            <textarea id="cs-note" class="field-input" rows="2"
                      placeholder="Mi történt? Ez kerül az idővonalra."></textarea>
          </label>
        </div>
      `,
      footer: `
        <button class="btn btn-ghost btn-sm" data-zar>Mégse</button>
        <button class="btn btn-primary btn-sm" id="cs-save">Rögzítés</button>
      `,
    });

    const q = s => document.getElementById(s);
    const statusEl = q('cs-status');

    const azonositot = !!(CaseTypes.byKey(c.type) || {}).producesIdentifier;
    const ervenyesKell = () => azonositot && CaseTypes.isTerminal(c.type, statusEl.value) &&
                               q('cs-outcome').value === 'megadva';
    function frissit() {
      const zaro = CaseTypes.isTerminal(c.type, statusEl.value);
      q('cs-outcome-wrap').style.display = zaro ? '' : 'none';
      q('cs-valid-wrap').style.display = ervenyesKell() ? '' : 'none';
    }
    statusEl.addEventListener('change', frissit);
    q('cs-outcome').addEventListener('change', frissit);
    frissit();

    q('cs-save').addEventListener('click', () => {
      if (ervenyesKell() && !q('cs-valid').value) {
        toast('Add meg, meddig érvényes az új engedély (a határozatban áll)', 'warn');
        q('cs-valid').focus();
        return;
      }
      try {
        CaseRepo.setStatus(caseId, statusEl.value, {
          note:       q('cs-note').value,
          outcome:    q('cs-outcome').value || null,
          validUntil: ervenyesKell() ? q('cs-valid').value : null,
          ehNumber:   q('cs-eh').value,
          fileNumber: q('cs-file').value,
          occurredAt: q('cs-occurred').value || null,
        });
        closeDialog();
        toast('✓ Státusz rögzítve', 'success');
        if (onSaved) onSaved(caseId);
        tajekoztat(caseId);
      } catch (e) {
        toast(e.message, 'error');
      }
    });
  }

  /**
   * Engedélyezés után: mi a teendő, és mikorra. A munkaviszony megkezdését a
   * döntéstől számított 5 napon belül be kell jelenteni — ezt mondjuk ki elsőként.
   * Utána a következő meghosszabbítás előjegyzése (ha az ügy hozott lejáratot).
   */
  function tajekoztat(caseId) {
    const lista = CaseRepo.teendok(CaseRepo.get(caseId));
    if (!lista) return;
    const bej = lista.find(t => t.key === 'bejelentes');
    showDialog({
      title: 'Engedélyezve — a teendők',
      body: `
        <p style="font-size:12.5px;margin-bottom:8px">
          A munkaviszony megkezdését <strong>${escHtml(CaseTimeline.huDatum(bej.hatarido).replace(/\.$/, ''))}</strong>-ig
          be kell jelenteni (a döntéstől számított 5 nap).
        </p>
        <ul style="font-size:12px;margin:0 0 8px 18px">
          ${lista.map(t => `<li>${escHtml(t.label)}</li>`).join('')}
        </ul>
        <p style="font-size:11.5px;color:var(--c-muted)">A lista az ügy idővonalának tetején
          van; ott pipálható, és ott készül a SAP-táblázat is.</p>`,
      footer: `<button class="btn btn-primary btn-sm" id="ct-info-ok">Rendben</button>`,
    });
    document.getElementById('ct-info-ok').addEventListener('click', () => {
      closeDialog();
      ajanljKovetkezot(caseId);
    });
  }

  /**
   * Az okmány megjött: a sorozatszám rögzítése. Enélkül a dolgozó azonosító-
   * történetéből kimaradna, és az xlsx-export a régi engedélyszámot vinné tovább.
   * A lejárat a határozatból rögzített érvényességgel előtöltve — ha a kártyán
   * más áll, az nyer (ez az „érvényességi idő ellenőrzése”).
   */
  function openSorozatszam({ caseId } = {}) {
    const c = CaseRepo.get(caseId);
    if (!c || c.producedId) return;
    const t = CaseTypes.byKey(c.type);
    if (!t || !t.producesIdentifier) return;

    showDialog({
      title: 'Megérkezett az okmány — sorozatszám',
      body: `
        <p style="font-size:12px;color:var(--c-muted);margin-bottom:10px">
          Írd be az új okmány számát – a korábbi automatikusan lezárul, és az
          adatbekérő is ezt fogja tartalmazni. Ellenőrizd az érvényességet a kártyán.
        </p>
        <div class="cf-grid">
          <label class="cf-field">
            <span>${escHtml(EmployeeRepo.idTypeLabel(t.producesIdentifier))}</span>
            <input type="text" id="ci-value" class="field-input" autofocus>
          </label>
          <label class="cf-field">
            <span>Érvényes (a kártyán)</span>
            ${dateFieldHtml({ id: 'ci-expires', value: c.validUntil || '' })}
            <small id="ci-hint">${c.validUntil
              ? `A határozat szerint: ${escHtml(CaseTimeline.huDatum(c.validUntil))}`
              : 'Ebből számoljuk a következő benyújtási ablakot.'}</small>
          </label>
        </div>`,
      footer: `
        <button class="btn btn-ghost btn-sm" data-zar>Később</button>
        <button class="btn btn-primary btn-sm" id="ci-save">Rögzítés</button>`,
    });

    const lejarEl = document.getElementById('ci-expires');
    lejarEl.addEventListener('input', () => {
      if (c.validUntil && lejarEl.value && lejarEl.value !== c.validUntil) {
        document.getElementById('ci-hint').innerHTML =
          `<strong>Eltér a határozattól</strong> (${escHtml(CaseTimeline.huDatum(c.validUntil))}) — a kártya nyer.`;
      }
    });

    document.getElementById('ci-save').addEventListener('click', () => {
      const ertek = document.getElementById('ci-value').value.trim();
      const lejar = lejarEl.value || null;
      if (!ertek) { toast('Az azonosító nem lehet üres', 'warn'); return; }
      try {
        CaseRepo.recordProducedIdentifier(caseId, { value: ertek, expiresAt: lejar });
        closeDialog();
        toast('✓ Azonosító rögzítve', 'success');
        if (lejar) ajanljKovetkezot(caseId);
      } catch (e) { toast(e.message, 'error'); }
    });
  }

  /**
   * A meghosszabbítás nem egyszeri esemény, hanem ciklus: amint megvan az új
   * engedély lejárata, azonnal tudható, mikor nyílik a következő ablak.
   * Egy kattintással láncba fűzhető, hogy ne kelljen évek múlva emlékezni rá.
   */
  function ajanljKovetkezot(caseId) {
    const c = CaseRepo.get(caseId);
    if (!c) return;
    const emp = EmployeeRepo.get(c.employeeId);
    if (!emp) return;

    if (CaseRepo.hasOpenCaseOfType(emp.id, 'rp_hosszabbitas')) return;   // már van
    const ablak = CaseTypes.submissionWindow('rp_hosszabbitas', emp.fields);
    if (!ablak) return;

    showDialog({
      title: 'Következő meghosszabbítás előjegyzése',
      body: `
        <p style="font-size:12px;color:var(--c-text);margin-bottom:10px">
          Az új engedély <strong>${escHtml(CaseTimeline.huDatum(ablak.basis).replace(/\.$/, ''))}</strong>-ig érvényes.
          A következő meghosszabbítási kérelem benyújtási ablaka:
        </p>
        <div style="border:1px solid var(--c-border);border-radius:6px">
          ${CaseTimeline.renderWindowBar(
            { window: ablak, phase: CaseTypes.windowPhase(ablak),
              text: 'A következő ciklus ablaka', done: false },
            CaseTypes.isoDate(new Date()))}
        </div>
        <p style="font-size:11px;color:var(--c-muted);margin-top:10px">
          Előjegyezve az ügy már most megjelenik az Ügyek listában, és időben
          figyelmeztet. Bármikor törölhető.
        </p>`,
      footer: `
        <button class="btn btn-ghost btn-sm" data-zar>Most nem</button>
        <button class="btn btn-primary btn-sm" id="cn-save">Előjegyzem</button>`,
    });

    document.getElementById('cn-save').addEventListener('click', () => {
      try {
        CaseRepo.openNextCase(caseId);
        closeDialog();
        toast('✓ Következő meghosszabbítás előjegyezve', 'success');
      } catch (e) { toast(e.message, 'error'); }
    });
  }

  /**
   * A SAP-ticket táblázata (plans/TERV-kimenet-es-ugyek.md 6.3). A Kilépés és az
   * Új belépés szabadon megadandó: egyik sem vezethető le a döntésből. Mentéskor
   * ügyenként a kérelemre íródnak (`CaseRepo.setSap`), és legközelebb azokkal
   * nyílik a párbeszéd; a munkaviszony-bejelentés innen veszi a foglalkoztatás
   * kezdetét. A táblázat a dolgozó 01_Elokeszitett mappájába kerül.
   *
   * Egy táblázatba több ügy is felvehető (egy nap több döntése): a többi
   * engedélyezett, még le nem adott SAP-teendős ügy; az aznap döntöttek kijelölve.
   * A több dolgozós táblázat letöltődik — egyik dolgozó mappájába sem való, mert
   * az a személyi anyagba kerül, a többiek adataival együtt.
   */
  function openSap({ caseId } = {}) {
    const c = CaseRepo.get(caseId);
    if (!c || !c.closedAt) return;
    const nap = c.closedAt.slice(0, 10);
    const tobbi = CaseRepo.all()
      .filter(x => x.id !== c.id && (CaseRepo.teendok(x) || []).some(t => t.key === 'sap' && !t.kesz))
      .sort((a, b) => b.closedAt.localeCompare(a.closedAt));
    const aznap = tobbi.filter(x => x.closedAt.slice(0, 10) === nap);
    const masnap = tobbi.filter(x => x.closedAt.slice(0, 10) !== nap);
    const nevek = new Map(dolgozok().map(d => [d.id, d.nev]));
    const sor = (x, pipa) => `
      <tr>
        <td><input type="checkbox" data-sap-ugy="${escHtml(x.id)}" ${pipa ? 'checked' : ''}
                   ${x === c ? 'disabled title="Ebből az ügyből nyitottad"' : ''}></td>
        <td>${escHtml(nevek.get(x.employeeId) || '(törölt személy)')}
          <small>döntés: ${escHtml(CaseTimeline.huDatum(x.closedAt))}${x.fileNumber ? ' · ' + escHtml(x.fileNumber) : ''}</small></td>
        <td>${dateFieldHtml({ value: (x.sap || {}).kilepes, attrs: 'data-sap-ki aria-label="Kilépés"' })}</td>
        <td>${dateFieldHtml({ value: (x.sap || {}).belepes, attrs: 'data-sap-be aria-label="Új belépés"' })}</td>
      </tr>`;
    const tabla = (ugyek, pipa, fej = '') => `
      <table class="sap-tabla">
        <colgroup><col style="width:28px"><col><col style="width:150px"><col style="width:150px"></colgroup>
        ${fej}<tbody>${ugyek.map(x => sor(x, pipa)).join('')}</tbody>
      </table>`;
    showDialog({
      title: 'SAP-táblázat a back office-nak',
      body: `
        ${tabla([c, ...aznap], true,
          '<thead><tr><th></th><th>Dolgozó</th><th>Kilépés</th><th>Új belépés</th></tr></thead>')}
        ${masnap.length ? `
          <details class="sap-masnap">
            <summary>Más napon döntött, SAP-ra váró ügyek (${masnap.length})</summary>
            ${tabla(masnap, false)}
          </details>` : ''}
        <p style="font-size:11.5px;color:var(--c-muted);margin-top:8px">
          A többi oszlop a nyilvántartásból és az ügyből jön (törzsszám, közvetlen vezető,
          időrögzítési ügyintéző, K2, érvényesség, iktatószám, döntés napja). A Kilépés és
          az Új belépés ügyenként megmarad; a munkaviszony-bejelentés az Új belépést veszi
          át foglalkoztatás-kezdetnek.
          ${tobbi.length ? `A listán az engedélyezett ügyek közül azok vannak, amelyeknél a
          „SAP-ticket leadva” még nincs kipipálva. Ha egynél több ügy van kijelölve, a
          táblázat letöltődik (egy dolgozó mappájába sem kerül, mert mindenki adata benne van).` : ''}</p>`,
      footer: `
        <button class="btn btn-ghost btn-sm" data-zar>Mégse</button>
        <button class="btn btn-primary btn-sm" id="sap-save">Táblázat mentése</button>`,
    });
    document.getElementById('sap-save').addEventListener('click', async () => {
      const tetelek = [...document.querySelectorAll('.sap-tabla tbody tr')]
        .filter(tr => tr.querySelector('[data-sap-ugy]').checked)
        .map(tr => ({
          c: CaseRepo.get(tr.querySelector('[data-sap-ugy]').dataset.sapUgy),
          kilepes: tr.querySelector('[data-sap-ki]').value || null,
          belepes: tr.querySelector('[data-sap-be]').value || null,
        }));
      const egy = tetelek.length === 1;
      // Az engedélykérés a kattintás része kell legyen: előbb kérjük, csak utána építünk.
      const rootP = egy ? DocgenModule.requestOutputDir().catch(() => null) : null;
      try {
        // Előbb a DB: a beírt dátum akkor se vesszen el, ha a fájl mentése elakad.
        CaseRepo.setSap(tetelek.map(t => ({ id: t.c.id, kilepes: t.kilepes, belepes: t.belepes })));
        const { buffer, hianyzik } = await CaseXlsx.sap(tetelek);
        const name = CaseXlsx.sapFilename(tetelek.map(t => t.c));
        let ut = '';
        if (egy) ut = await DocgenModule.mentesDolgozonak({ root: await rootP, employeeId: c.employeeId, name, buf: buffer });
        else saveAs(new Blob([buffer]), name);
        closeDialog();
        toast(`✓ SAP-táblázat ${ut ? 'mentve: ' + ut : 'letöltve'}${egy ? '' : ` (${tetelek.length} ügy)`}`, 'success');
        if (hianyzik.length) {
          toast(`Üresen maradt — ${hianyzik.map(h => `${h.nev}: ${h.oszlopok.join(', ')}`).join('; ')}`, 'warn');
        }
      } catch (e) {
        BevLogger.error('SAP_XLSX', 'A SAP-táblázat nem készült el', e.message, '');
        toast('A SAP-táblázat nem készült el: ' + e.message, 'error');
      }
    });
  }

  // ── Bejegyzés utólagos javítása ────────────────────────────────────────────

  /**
   * Elgépelt dátum, megjegyzés vagy ROSSZ STÁTUSZ javítása egy meglévő
   * idővonal-bejegyzésen.
   *
   * A státusz azért szerkeszthető, mert mellényúlni a legördülőben egy
   * pillanat (hiánypótlás vs. elbírálás alatt), és eddig nem volt rá visszaút.
   */
  function openEvent({ caseId, index, onSaved = null } = {}) {
    const c = CaseRepo.get(caseId);
    if (!c || !c.events[index]) { toast('A bejegyzés nem található', 'error'); return; }
    const e = c.events[index];
    const statuszok = e.status ? CaseTypes.statusesOf(c.type) : [];

    showDialog({
      title: 'Bejegyzés javítása',
      body: `
        <div class="cf-grid">
          ${statuszok.length ? `
          <label class="cf-field">
            <span>Státusz</span>
            <select id="ce-status" class="field-input">
              ${statuszok.map(st => `<option value="${escHtml(st.key)}" ${st.key === e.status ? 'selected' : ''}>${escHtml(st.label)}${st.terminal ? ' (lezárás)' : ''}</option>`).join('')}
            </select>
            <small>Rossz státuszt választottál? Itt javítható.</small>
          </label>

          <label class="cf-field" id="ce-outcome-wrap" style="display:none">
            <span>Kimenetel <strong>(lezáráshoz kötelező)</strong></span>
            <select id="ce-outcome" class="field-input">
              <option value="">— válassz —</option>
              ${CaseTypes.outcomes(c.type).map(o => `<option value="${escHtml(o.key)}" ${o.label === CaseTypes.outcomeLabel(e.outcome, c.type) ? 'selected' : ''}>${escHtml(o.label)}</option>`).join('')}
            </select>
          </label>` : ''}

          <label class="cf-field">
            <span>Mikor történt?</span>
            ${dateFieldHtml({ id: 'ce-occurred', value: e.occurredAt || '' })}
          </label>
          <div class="cf-field">
            <span>Rögzítve</span>
            <div style="font-size:12px;padding-top:6px;color:var(--c-muted)">
              ${escHtml(CaseTimeline.huDatum(e.at))}
              ${e.user ? ` · ${escHtml(e.user)}` : ''}
            </div>
            <small>Ez az audit-nyom, nem módosítható.</small>
          </div>
          <label class="cf-field cf-field--wide">
            <span>Megjegyzés</span>
            <textarea id="ce-note" class="field-input" rows="2">${escHtml(e.note || '')}</textarea>
          </label>
        </div>`,
      footer: `
        <button class="btn btn-ghost btn-sm" data-zar>Mégse</button>
        <button class="btn btn-primary btn-sm" id="ce-save">Mentés</button>`,
    });

    const statusEl = document.getElementById('ce-status');
    if (statusEl) {
      const frissit = () => {
        document.getElementById('ce-outcome-wrap').style.display =
          CaseTypes.isTerminal(c.type, statusEl.value) ? '' : 'none';
      };
      statusEl.addEventListener('change', frissit);
      frissit();
    }

    document.getElementById('ce-save').addEventListener('click', () => {
      try {
        CaseRepo.updateEvent(caseId, index, Object.assign({
          occurredAt: document.getElementById('ce-occurred').value,
          note:       document.getElementById('ce-note').value,
        }, statusEl ? {
          status:  statusEl.value,
          outcome: document.getElementById('ce-outcome').value || null,
        } : {}));
        closeDialog();
        toast('✓ Bejegyzés javítva', 'success');
        if (onSaved) onSaved();
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  /**
   * A régi, cél nélküli kiadási/hosszabbítási ügyek tartózkodási célja egy
   * ablakban (a cél 2026-10-29 óta kötelező; a korábbi ügyeken nincs, és
   * semmiből nem következtethető ki). Csak a kiválasztott sorok mentődnek.
   */
  function openPurposes({ onSaved = null } = {}) {
    const nevek = new Map(dolgozok().map(d => [d.id, d.nev]));
    const ugyek = CaseRepo.all()
      .filter(c => CaseTypes.needsPurpose(c.type) && !c.purpose)
      .map(c => ({ c, nev: nevek.get(c.employeeId) || '(törölt személy)' }))
      .sort((a, b) => a.nev.localeCompare(b.nev, 'hu') || String(b.c.openedAt).localeCompare(String(a.c.openedAt)));
    if (!ugyek.length) { toast('Minden kiadási és hosszabbítási ügynek van típusa', 'success'); return; }

    const opciok = '<option value="">— később —</option>' + CaseTypes.purposes()
      .map(p => `<option value="${escHtml(p.key)}">${escHtml(p.label)}</option>`).join('');
    showDialog({
      title: `Engedélytípus pótlása — ${ugyek.length} ügy`,
      body: `
        <table class="sap-tabla">
          <colgroup><col><col style="width:290px"></colgroup>
          <thead><tr><th>Dolgozó és ügy</th><th>Tartózkodási cél</th></tr></thead>
          <tbody>${ugyek.map(({ c, nev }) => `
            <tr>
              <td>${escHtml(nev)}
                <small>${escHtml([CaseTypes.label(c.type), 'nyitva: ' + CaseTimeline.huDatum(c.openedAt),
                  c.fileNumber, c.closedAt ? 'lezárt' : ''].filter(Boolean).join(' · '))}</small></td>
              <td><select class="field-input" data-cel-ugy="${escHtml(c.id)}">${opciok}</select></td>
            </tr>`).join('')}</tbody>
        </table>
        <p style="font-size:11.5px;color:var(--c-muted);margin-top:8px">
          Ebből lesz az ügy neve, pl. „Nemzeti Kártya meghosszabbítása”. A „később” sor
          változatlan marad; egy ügy célja az ügy adatainak szerkesztésében is megadható.</p>`,
      footer: `
        <button class="btn btn-ghost btn-sm" data-zar>Mégse</button>
        <button class="btn btn-primary btn-sm" id="cel-save">Mentés</button>`,
    });
    document.getElementById('cel-save').addEventListener('click', () => {
      const valasztott = [...document.querySelectorAll('[data-cel-ugy]')].filter(s => s.value);
      const hibak = [];
      for (const s of valasztott) {
        try { CaseRepo.update(s.dataset.celUgy, { purpose: s.value }); }
        catch (e) { hibak.push(e.message); }
      }
      closeDialog();
      const db = valasztott.length - hibak.length;
      if (hibak.length) toast(`${db} ügy mentve, ${hibak.length} nem: ${hibak[0]}`, 'error');
      else if (db) toast(`✓ ${db} ügy típusa rögzítve`, 'success');
      if (onSaved) onSaved();
    });
  }

  return { open, openStatus, openEvent, openSorozatszam, openSap, openPurposes, ajanljKovetkezot };
})();
