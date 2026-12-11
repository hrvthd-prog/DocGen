'use strict';

/**
 * Munkavállalói űrlap – teljes egészében a sémából épül.
 *
 * Nincs benne egyetlen bedrótozott mezőnév sem: a csoportok, a mezők, a
 * beviteli típusok és a legördülők értékei mind a `SchemaStore`-ból jönnek.
 * Új adatkör felvétele a sémában automatikusan megjelenik itt is.
 */
const EmployeeForm = (() => {

  let editingId = null;      // null → új felvitel
  let draftIdentifiers = []; // az azonosítók a mentésig itt élnek
  let onSaved = null;
  let forras = 'urlap';      // a változásnapló `source`-a

  // ── Megnyitás ──────────────────────────────────────────────────────────────

  /**
   * @param focus    opcionális mezőkulcs: az űrlap ott nyílik (az összesítő lapról
   *                 érkezve). `EmployeeSummary.AZONOSITO`: az azonosító-blokk.
   * @param hianyzo  { mezok, egyeb, sablon, forditatlan } — a HIÁNYPÓTLÓ változat:
   *                 a generáláskor hiányzó mezők kijelölve. Csak a hiányzó-adat
   *                 napló adja át (DocgenMissingLog.javit), máshonnan nem nyílik.
   * @param source   a változásnapló forrása (alap: 'urlap')
   * @param onCancel Mégse után (a hívó lista így visszanyílik); a gomb felirata `cancelLabel`
   */
  function open({ id = null, onSave, focus = null, hianyzo = null,
                  source = 'urlap', onCancel = null, cancelLabel = 'Vissza' } = {}) {
    editingId = id;
    onSaved   = onSave;
    forras    = source;
    const emp = id ? EmployeeRepo.get(id) : null;
    draftIdentifiers = emp ? JSON.parse(JSON.stringify(emp.identifiers)) : [];

    const values = emp ? emp.fields : {};
    showDialog({
      title: hianyzo ? 'Hiányzó adatok pótlása' : emp ? 'Munkavállaló szerkesztése' : 'Új munkavállaló',
      body: (hianyzo ? hianySavHtml(hianyzo) : '') + renderBody(values),
      footer: `
        <span id="ef-error" class="ef-error"></span>
        <button class="btn btn-ghost btn-sm" id="ef-cancel">${onCancel ? escHtml(cancelLabel) : 'Mégse'}</button>
        <button class="btn btn-primary btn-sm" id="ef-save">Mentés</button>
      `,
    });
    // V8 (R8b): a D-irányú megjelenés csak ennek a párbeszédnek (registry.css)
    document.querySelector('#dialog-overlay .dialog-box').classList.add('ef-dialog');
    bind();
    document.getElementById('ef-cancel').addEventListener('click', () => {
      closeDialog();
      if (onCancel) onCancel();
    });
    if (hianyzo) hianyJelol(hianyzo);
    else if (focus) fokuszal(focus);
  }

  // ── Hiánypótló változat ────────────────────────────────────────────────────

  function hianySavHtml({ mezok = [], egyeb = [], sablon = '', forditatlan = [] }) {
    const cimke = k => { const f = SchemaStore.field(k); return f ? f.label.hu : k; };
    const jelolok = l => l.map(t => `<code>${escHtml(t)}</code>`).join(' ');
    return `
      <div class="ef-hiany">
        <div class="ef-hiany__cim">${sablon
          ? `A(z) <b>${escHtml(sablon)}</b> generálásakor ezek hiányoztak:`
          : 'A generáláskor ezek hiányoztak:'}</div>
        ${mezok.length ? `
          <div class="ef-hiany__lista">
            ${mezok.map(k => `<button type="button" class="ef-hiany__mezo" data-hiany-mezo="${escHtml(k)}"
                 title="Ugrás a mezőhöz">${escHtml(cimke(k))}</button>`).join('')}
          </div>
          <label class="check-row ef-hiany__szuro">
            <input type="checkbox" id="ef-csak-hiany"> <span>Csak a hiányzó mezők</span>
          </label>`
        : '<div class="ef-hiany__nincs">Ebből semmi nem a nyilvántartásban pótolható.</div>'}
        ${egyeb.length ? `<div class="ef-hiany__egyeb">Nem sémamező — az ügyből (EH szám, iktatószám),
          az Azonosítók blokkból, a generálásból (mai nap) jön, vagy ismeretlen jelölő:
          ${jelolok(egyeb)}</div>` : ''}
        ${forditatlan.length ? `<div class="ef-hiany__egyeb">Fordítatlan (van adat, de nincs szótári
          pár — Beállítások → Szótár): ${jelolok(forditatlan)}</div>` : ''}
      </div>`;
  }

  /** A hiányzó mezők kijelölése; a „Csak a hiányzó mezők” a többit elrejti. */
  function hianyJelol({ mezok = [] }) {
    const wrap = document.querySelector('.ef-wrap');
    for (const k of mezok) {
      const el = document.getElementById('ef-f-' + k);
      const doboz = el && el.closest('.ef-field');
      if (!doboz) continue;
      doboz.classList.add('ef-field--hianyzo');
      doboz.closest('.ef-group')?.classList.add('has-hiany');
      // Az azonosítóból tükrözött mező forrása az azonosító-blokk: annak is látszania kell
      if (el.dataset.mirror) document.getElementById('ef-id-list')?.closest('.ef-group')?.classList.add('has-hiany');
    }
    // A számított mezők előnézete (pl. a teljes lakcím) a szűrt nézetben is látsszon
    document.getElementById('ef-computed')?.closest('.ef-group')?.classList.add('has-hiany');

    document.querySelectorAll('[data-hiany-mezo]').forEach(b =>
      b.addEventListener('click', () => fokuszal(b.dataset.hianyMezo)));
    const szuro = document.getElementById('ef-csak-hiany');
    if (szuro && wrap) szuro.addEventListener('change', () => wrap.classList.toggle('csak-hiany', szuro.checked));
    if (mezok.length) fokuszal(mezok[0]);
  }

  /** A kért mezőhöz görget, kiemeli és bele is teszi a kurzort. */
  function fokuszal(kulcs) {
    let el = document.getElementById('ef-f-' + kulcs);
    // Az azonosítóból tükrözött mező nem írható: annak a forrása az
    // azonosító-blokk, ott a típus is előre kiválasztva.
    const tukor = el && el.dataset.mirror;
    if (!el || tukor) {
      el = document.getElementById('ef-id-value') || el;
      const tipus = document.getElementById('ef-id-type');
      if (tukor && tipus) tipus.value = tukor;
    }
    if (!el) return;
    el.closest('details')?.setAttribute('open', '');   // összecsukott szakaszban se vesszen el
    const doboz = el.closest('.ef-field') || el.closest('.ef-id-add') || el;
    doboz.scrollIntoView({ block: 'center' });
    doboz.classList.add('ef-focus');
    if (!el.disabled) { el.focus(); if (el.select) el.select(); }
  }

  // ── Megjelenítés ───────────────────────────────────────────────────────────

  function renderBody(values) {
    const groups = SchemaStore.byGroup({ includeComputed: false });
    return `
      <div class="ef-wrap">
        ${Auth.can('registry.write') ? '' : `<p class="ef-csak-hr">A „csak olvasható” mezőket az ügyintéző
          tölti. Te a <b>Csak HR tölti</b> szakaszt szerkesztheted.</p>`}
        <nav class="ef-ugras" aria-label="Az űrlap szakaszai">
          ${groups.map((g, i) => `<a class="btn-link" href="#ef-g-${i}">${escHtml(g.group.label)}</a>`).join('')}
        </nav>
        ${renderIdentifiers()}
        ${groups.map((g, i) => renderGroup(g, values, i)).join('')}
        ${renderComputedPreview(values)}
      </div>
    `;
  }

  /** A séma magyar súgója súgósorként (az angol az adatbekérőé, itt nem jelenik meg). */
  function sugo(f) { return typeof f.hint === 'object' ? (f.hint && f.hint.hu) || '' : (f.hint || ''); }

  /** A séma csoportja összecsukható szakasz (A5d); a kötelező mezőt tartalmazó nyitva indul. */
  function renderGroup(g, values, i = 0) {
    const kotelezo = g.fields.filter(f => f.required).length;
    return `
      <details class="ef-group" id="ef-g-${i}" ${kotelezo || i < 2 ? 'open' : ''}>
        <summary class="ef-group-title">${escHtml(g.group.label)}${kotelezo
          ? ` <span class="ef-group-req">(${kotelezo} kötelező)</span>` : ''}</summary>
        <div class="ef-grid">
          ${g.fields.map(f => renderField(f, values[f.key])).join('')}
        </div>
      </details>
    `;
  }

  /** Azonosítóból töltött mezők: a fenti azonosító-blokk a forrásuk. */
  function mirroredType(key) {
    return Object.entries(EmployeeRepo.IDENTIFIER_FIELD_MAP)
      .find(([, k]) => k === key)?.[0] || null;
  }

  function renderField(f, value) {
    const id  = 'ef-f-' + f.key;
    const req = f.required ? '<span class="ef-req" title="Kötelező mező">*</span>' : '';
    const val = value == null ? '' : String(value);

    // A duplán bekérhető azonosító-mezők nem szerkeszthetők közvetlenül
    const mType = mirroredType(f.key);
    if (mType) {
      const cur = draftIdentifiers.find(i => i.type === mType && i.current);
      return `
        <label class="ef-field ef-field--mirrored" for="${id}">
          <span class="ef-label">${escHtml(f.label.hu)}</span>
          <input type="text" class="field-input" id="${id}" data-mirror="${escHtml(mType)}"
                 value="${escHtml(cur ? cur.value : '')}" readonly
                 title="Az Azonosítók blokkból töltődik">
          <span class="ef-mirror-note">az Azonosítók blokkból</span>
        </label>`;
    }

    let input;

    if (f.type === 'enum') {
      const opts = ValueCodec.options(f, 'hu');
      // Ismeretlen (a sémában nem szereplő) érték ne vesszen el némán
      const unknown = val && !opts.find(o => o.id === val);
      input = `
        <select class="field-select" id="${id}" data-key="${escHtml(f.key)}">
          <option value=""${val ? '' : ' selected'}>—</option>
          ${opts.map(o => `<option value="${escHtml(o.id)}"${o.id === val ? ' selected' : ''}>${escHtml(o.label)}</option>`).join('')}
          ${unknown ? `<option value="${escHtml(val)}" selected>${escHtml(val)} (ismeretlen)</option>` : ''}
        </select>`;
    } else if (typeof Leaders !== 'undefined' && Leaders.FIELDS.includes(f.key)) {
      // Közvetlen vezető és K2: csak vezetői fiók választható (TERV-fiokok.md
      // 10.3 V5, TERV-hosszabbitasi-dontesek.md 3.1).
      // A fiókkal nem egyező régi/importált érték nem vész el: jelölve megmarad.
      const nevek = Leaders.candidates();
      const egyezik = Leaders.canonical(val);
      input = `
        <select class="field-select" id="${id}" data-key="${escHtml(f.key)}">
          <option value=""${val ? '' : ' selected'}>—</option>
          ${nevek.map(n => `<option value="${escHtml(n)}"${n === egyezik ? ' selected' : ''}>${escHtml(n)}</option>`).join('')}
          ${val && !egyezik ? `<option value="${escHtml(val)}" selected>⚠ ${escHtml(val)} (nincs ilyen fiók)</option>` : ''}
        </select>`;
    } else if (f.type === 'date') {
      input = dateFieldHtml({ id, key: f.key, value: val });
    } else if (f.type === 'number') {
      input = `<input type="text" inputmode="decimal" class="field-input" id="${id}" data-key="${escHtml(f.key)}" value="${escHtml(val)}">`;
    } else {
      input = `<input type="text" class="field-input" id="${id}" data-key="${escHtml(f.key)}" value="${escHtml(val)}">`;
    }

    // Szintkapu MEZŐCSOPORTONKÉNT: a HRBP mindent olvas, de csak a séma
    // „Csak HR tölti" csoportját írja (TERV-fiokok.md 3.1). A tiltás a
    // megjelenített vezérlőn történik, nem a mező elrejtésével: a HRBP-nek
    // LÁTNIA kell az adatot, csak nem szerkesztheti.
    const irhato = Auth.canWriteGroup(f.group);
    const zar = irhato ? '' : ' readonly disabled';
    const zarCim = irhato ? '' :
      ' title="Csak olvasható — ezt a mezőt az ügyintéző tölti."';
    if (!irhato) {
      // Minden `<input`: a dátummező naptárja is a zár alá esik
      input = input
        .replace(/<input /g, '<input' + zar + zarCim + ' ')
        .replace('<select ', '<select' + zar + zarCim + ' ')
        .replace('<textarea ', '<textarea' + zar + zarCim + ' ');
    }

    return `
      <label class="ef-field${irhato ? '' : ' ef-field--locked'}" for="${id}">
        <span class="ef-label">${escHtml(f.label.hu)}${req}</span>
        ${input}
        ${sugo(f) ? `<span class="ef-hint-sor">${escHtml(sugo(f))}</span>` : ''}
        <span class="ef-field-error" data-error-for="${escHtml(f.key)}"></span>
      </label>`;
  }

  /** Az azonosítók külön kezelendők: nem sémamezők, hanem saját történettel bírnak. */
  function renderIdentifiers() {
    const types = EmployeeRepo.ID_TYPES;
    const sorted = draftIdentifiers.slice().sort((a, b) =>
      (b.current === true) - (a.current === true) || String(a.type).localeCompare(String(b.type)));

    return `
      <section class="ef-group">
        <h4 class="ef-group-title">Azonosítók és történetük</h4>
        <p class="ef-hint">
          A SAP-törzsszám minden új tartózkodási engedéllyel változik. Új szám
          rögzítésekor a korábbi automatikusan lezárul, de megmarad – így a régi
          számra hivatkozó iratok is visszakereshetők.
        </p>
        <div id="ef-id-list" class="ef-id-list">
          ${sorted.length ? sorted.map(renderIdentifierRow).join('')
                          : '<p class="ef-empty">Még nincs rögzített azonosító.</p>'}
        </div>
        ${Auth.can('registry.write') ? `<div class="ef-id-add">
          <select class="field-select" id="ef-id-type">
            ${Object.entries(types).map(([k, v]) => `<option value="${k}">${escHtml(v)}</option>`).join('')}
          </select>
          <input type="text" class="field-input" id="ef-id-value" placeholder="Azonosító értéke">
          ${dateFieldHtml({ id: 'ef-id-from', attrs: 'title="Érvényesség kezdete"' })}
          <button type="button" class="btn btn-ghost btn-sm" id="ef-id-add">Hozzáadás</button>
        </div>` : ''}
      </section>`;
  }

  /**
   * Az azonosító érvényessége szövegben — csak ami ismert (a régi „?” azt jelezte, hogy a kezdet
   * nincs rögzítve, és félreérthető volt). Az aktuális útlevél és engedély dátumai a dolgozó
   * mezőiben is állnak: ha az azonosítónál nincsenek, onnan. A SAP-törzsszámnak nincs lejárata.
   */
  function idoszakSzoveg(i) {
    const f = (editingId && (EmployeeRepo.get(editingId) || {}).fields) || {};
    const tartalek = (i.current && { passport: [f.pp_issuance_date, f.pp_validity],
                                     residence_permit: ['', f.expiration_of_rp] }[i.type]) || [];
    const tol = CaseTypes.huDatum(i.validFrom || tartalek[0]), ig = CaseTypes.huDatum(i.validTo || tartalek[1]);
    return tol && ig ? `${tol} – ${ig}` : tol ? `kezdete: ${tol}` : ig ? `lejárat: ${ig}` : '';
  }

  function renderIdentifierRow(i) {
    const label = EmployeeRepo.idTypeLabel(i.type);
    const idoszak = idoszakSzoveg(i);
    return `
      <div class="ef-id-row${i.current ? ' is-current' : ''}">
        <span class="ef-id-type">${escHtml(label)}</span>
        <span class="ef-id-value">${escHtml(i.value)}</span>
        <span class="ef-id-period">${escHtml(idoszak)}</span>
        <span class="ef-id-badge">${i.current ? 'aktuális' : 'lejárt'}</span>
        ${Auth.can('registry.write') ? `<button type="button" class="ef-id-del" data-del-value="${escHtml(i.value)}"
                data-del-type="${escHtml(i.type)}" title="Azonosító törlése">&times;</button>` : ''}
      </div>`;
  }

  function renderComputedPreview(values) {
    const computed = SchemaStore.fields().filter(f => f.type === 'computed');
    if (!computed.length) return '';
    return `
      <section class="ef-group">
        <h4 class="ef-group-title">Számított mezők</h4>
        <p class="ef-hint">Ezek a fenti adatokból állnak elő, és a dokumentum-sablonokban is használhatók.</p>
        <div class="ef-computed" id="ef-computed">${computedRows(values)}</div>
      </section>`;
  }

  function computedRows(values) {
    return SchemaStore.fields().filter(f => f.type === 'computed').map(f => {
      const v = SchemaStore.computeField(f, values, 'hu');
      return `<div class="ef-computed-row">
                <span class="ef-computed-label">${escHtml(f.label.hu)}</span>
                <span class="ef-computed-value">${v ? escHtml(v) : '<i>—</i>'}</span>
              </div>`;
    }).join('');
  }

  // ── Eseménykezelés ─────────────────────────────────────────────────────────

  function bind() {
    document.getElementById('ef-save').addEventListener('click', save);
    document.getElementById('ef-id-add')?.addEventListener('click', addIdentifier);
    bindIdentifierDeletes();

    // A számított mezők előnézete élőben követi a beírást
    document.querySelectorAll('.ef-wrap [data-key]').forEach(el => {
      el.addEventListener('input', refreshComputed);
      el.addEventListener('change', refreshComputed);
    });
  }

  function bindIdentifierDeletes() {
    document.querySelectorAll('[data-del-value]').forEach(btn => {
      btn.addEventListener('click', () => {
        const v = btn.dataset.delValue, t = btn.dataset.delType;
        draftIdentifiers = draftIdentifiers.filter(
          i => !(i.value === v && i.type === t));
        rerenderIdentifiers();
      });
    });
  }

  function rerenderIdentifiers() {
    const list = document.getElementById('ef-id-list');
    const sorted = draftIdentifiers.slice().sort((a, b) =>
      (b.current === true) - (a.current === true) || String(a.type).localeCompare(String(b.type)));
    list.innerHTML = sorted.length ? sorted.map(renderIdentifierRow).join('')
                                   : '<p class="ef-empty">Még nincs rögzített azonosító.</p>';
    bindIdentifierDeletes();
    syncMirroredFields();
    refreshComputed();
  }

  /** A tükrözött (csak olvasható) mezők követik az aktuális azonosítót. */
  function syncMirroredFields() {
    document.querySelectorAll('[data-mirror]').forEach(el => {
      const cur = draftIdentifiers.find(i => i.type === el.dataset.mirror && i.current);
      el.value = cur ? cur.value : '';
    });
  }

  function addIdentifier() {
    const type  = document.getElementById('ef-id-type').value;
    const value = document.getElementById('ef-id-value').value.trim();
    const from  = document.getElementById('ef-id-from').value;
    if (!value) { setError('Az azonosító értéke nem lehet üres.'); return; }

    // Nem tartozhat már máshoz
    const owner = EmployeeRepo.findByIdentifier(value, type);
    if (owner && owner.id !== editingId) {
      setError(`Ez az azonosító már egy másik személyhez tartozik: ${nameOf(owner)}.`);
      return;
    }
    if (draftIdentifiers.some(i => i.type === type && i.value === value)) {
      setError('Ez az azonosító már szerepel a listában.');
      return;
    }

    // Az azonos típusú korábbi lezárul – ez az „új engedély" egylépéses útja
    const kezdet = from || Auth.today();
    for (const i of draftIdentifiers) {
      if (i.type === type && i.current) { i.current = false; if (!i.validTo) i.validTo = kezdet; }
    }
    draftIdentifiers.push({ type, value, validFrom: kezdet, validTo: null, current: true });

    document.getElementById('ef-id-value').value = '';
    document.getElementById('ef-id-from').value  = '';
    setError('');
    rerenderIdentifiers();
  }

  function collectValues() {
    const values = {};
    document.querySelectorAll('.ef-wrap [data-key]').forEach(el => {
      values[el.dataset.key] = el.value.trim();
    });
    // Az azonosító-történetből töltött mezők mindig az aktuális azonosítót kapják
    return EmployeeRepo.applyIdentifiersToFields(draftIdentifiers, values);
  }

  function refreshComputed() {
    const box = document.getElementById('ef-computed');
    if (box) box.innerHTML = computedRows(collectValues());
  }

  function save() {
    const values = collectValues();

    // Mezőszintű hibák törlése
    document.querySelectorAll('.ef-field-error').forEach(e => { e.textContent = ''; });
    document.querySelectorAll('.ef-field').forEach(e => e.classList.remove('has-error'));

    const problems = SchemaStore.validateValues(values);
    if (problems.length) {
      // A „csak a hiányzók” szűrő elrejthetné a hibás mezőt — hibánál minden látsszon
      document.querySelector('.ef-wrap')?.classList.remove('csak-hiany');
      const szuro = document.getElementById('ef-csak-hiany');
      if (szuro) szuro.checked = false;
      for (const p of problems) {
        const el = document.querySelector(`[data-error-for="${CSS.escape(p.key)}"]`);
        if (el) {
          el.textContent = p.message;
          el.closest('.ef-field')?.classList.add('has-error');
        }
      }
      setError(`${problems.length} mező javításra vár.`);
      // A hibás mező összecsukott szakaszban is lehet: kinyitjuk, különben a fókusz sem jut be (átnézés 6.)
      document.querySelectorAll('.ef-field.has-error').forEach(f => { const d = f.closest('details'); if (d) d.open = true; });
      const first = document.querySelector('.ef-field.has-error input, .ef-field.has-error select');
      if (first) first.focus();
      return;
    }

    try {
      if (editingId) {
        EmployeeRepo.update(editingId, {
          fields: values, identifiers: draftIdentifiers, schemaVersion: SchemaStore.version(),
          source: forras,
        });
      } else {
        EmployeeRepo.create({
          fields: values, identifiers: draftIdentifiers, schemaVersion: SchemaStore.version(),
        });
      }
    } catch (e) {
      setError(e.message);
      return;
    }

    closeDialog();
    toast(editingId ? 'Módosítás mentve' : 'Munkavállaló felvéve', 'success');
    if (onSaved) onSaved();
  }

  function setError(msg) {
    const el = document.getElementById('ef-error');
    if (el) el.textContent = msg || '';
  }

  function nameOf(emp) {
    const v = SchemaStore.resolveValues(emp.fields, 'hu');
    return v.full_name || v.surname || '(névtelen)';
  }

  return { open };
})();
