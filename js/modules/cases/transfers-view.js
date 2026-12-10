'use strict';

/**
 * Átutalások — lista + akta (TERV-ux-d-asztali.md 2.: „lista (kötegek) + akta (köteg)”).
 *
 * Miért nem az ügy alatt: egy köteg sok ügyet fog át, gyakran különböző
 * dolgozókét. A gyors út megmarad az ügy felől is: az akta „…” menüjében a
 * „Díj a kötegbe”, utána a HUD „Megnyitás” gombja ide hoz.
 *
 * Az akta fő gombja a köteg következő lépése: PDF, utána „Kifizetettnek
 * jelölés” (a mai nappal, a mező a gomb fölött) — azonnal, Visszavonással.
 */
const TransfersView = (() => {

  let gyoker = null;
  let csend = false;            // a tétel-mező saját mentése: nincs újrarajzolás

  const state = {
    kivalasztott: null,           // köteg id
    nyitva: false,                // keskeny ablakban az akta látszik a lista helyett
  };

  function keszAll() {
    try { TransferRepo.all(); return true; } catch { return false; }
  }

  function ft(n) { return Number(n || 0).toLocaleString('hu-HU') + ' Ft'; }
  const kifizetett = b => b.status === TransferRepo.STATUS.KIFIZETVE;
  const allapot = b => kifizetett(b) ? 'Kifizetve' : b.pdfAt ? 'Utalásra kiadva (PDF kész)' : 'Előkészítés alatt';
  const ma = () => new Date().toISOString().slice(0, 10);

  /** A kötegek a lista sorrendjében: előkészítés, kiadva, kifizetve; azon belül a legújabb elöl. */
  function kotegek() {
    const rang = b => kifizetett(b) ? 2 : b.pdfAt ? 1 : 0;
    return TransferRepo.all().slice().reverse().sort((a, b) => rang(a) - rang(b));
  }

  // ── Megjelenítés ───────────────────────────────────────────────────────────

  function render(el) {
    gyoker = el;
    if (!keszAll()) {
      eszkoztar('cases', { al: '', html: '' });
      gyoker.innerHTML = `<div class="cv-notready">
        Előbb válaszd ki az adatmappát a <strong>Nyilvántartás</strong> fülön.</div>`;
      return;
    }
    const lista = kotegek();
    if (!lista.some(b => b.id === state.kivalasztott)) state.kivalasztott = lista.length ? lista[0].id : null;
    const b = TransferRepo.get(state.kivalasztott);
    const listaFokusz = document.activeElement && document.activeElement.id === 'tv-lista';

    const nyitottDb = lista.filter(TransferRepo.isOpen).length;
    const slot = eszkoztar('cases', {
      al: `${lista.length} köteg${nyitottDb ? ` · ${nyitottDb} nincs kifizetve` : ''}`,
      html: '<button class="ib" id="tv-new" type="button" title="Új köteg"><svg class="i"><use href="#i-plus"/></svg><span class="lbl">Új köteg</span></button>',
    });
    slot?.querySelector('#tv-new')?.addEventListener('click', () => {
      state.kivalasztott = TransferRepo.createBatch().id;
      state.nyitva = true;
      render(gyoker);
    });

    const sorok = lista.map(k => ({
      id: k.id, csop: allapot(k), t: k.label, r: ft(TransferRepo.total(k)),
      rc: kifizetett(k) ? 'ok' : '',
      s: escHtml(`${k.rows.length} tétel${kifizetett(k) ? ` · kifizetve: ${k.paidOn}` : ''}`)
        + (TransferRepo.batchIssues(k.id).length ? ' · <b class="miss">ellenőrzendő</b>' : ''),
    }));
    gyoker.innerHTML = `<div class="cv-split${state.nyitva ? ' open' : ''}">
      <div class="cv-lcol">
        <div class="cv-lista" id="tv-lista" role="listbox" tabindex="0" aria-label="Átutalási kötegek"
             ${b ? `aria-activedescendant="r-${escHtml(b.id)}"` : ''}>
          ${listaSorokHtml(sorok, new Set([state.kivalasztott])) || `<div class="empty-l">Még nincs köteg. Az ügy aktájának „…” menüjében
            a <b>Díj a kötegbe</b> tesz ide ügyet, vagy kezdj egyet az <b>Új köteg</b> gombbal.</div>`}
        </div>
      </div>
      <div class="cv-akta" id="tv-akta"><div class="akta tv-akta">${b ? aktaHtml(b) : '<p class="empty-l">Válassz a listából.</p>'}</div></div>
    </div>`;

    bind(b);
    const lst = gyoker.querySelector('#tv-lista');
    listaKezel(lst, id => { state.kivalasztott = id; state.nyitva = true; render(gyoker); });
    if (listaFokusz && lst) { lst.focus({ preventScroll: true }); lst.querySelector('.row[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }
  }

  function aktaHtml(b) {
    const fizetve = kifizetett(b);
    const hibak = TransferRepo.batchIssues(b.id);
    const hibasSorok = new Set(hibak.map(h => h.rowId));
    const ures = !b.rows.length;
    // A fő gomb a következő lépés: előbb a PDF, utána a kifizetés
    const pdfFo = !fizetve && !b.pdfAt;
    return `<button type="button" class="ib akta-back" id="tv-back"><svg class="i"><use href="#i-back"/></svg>Lista</button>
      <div class="akta-fej"><span class="mono">${b.rows.length}</span><div>
        <h2>${escHtml(b.label)}</h2>
        <p>${escHtml(allapot(b))}${b.pdfAt ? ` · PDF: ${escHtml(new Date(b.pdfAt).toLocaleDateString('hu-HU'))}` : ''}${
          b.pdfNev ? ' <button type="button" class="btn-link" id="tv-pdf-nyit">Megnyitás</button>' : ''}</p></div></div>
      <div class="due" style="margin-top:16px"><b>${escHtml(ft(TransferRepo.total(b)))}</b>· ${b.rows.length} tétel</div>
      <div style="height:18px"></div>
      <div id="tv-issues-slot">${hibak.length ? hibaPanelHtml(hibak) : ''}</div>
      ${!fizetve && !pdfFo && !ures ? `<div class="grp-t"><span>Kifizetés</span></div>
        <div class="group"><div class="kv"><label class="lab" for="tv-paid-date">Az utalás napja</label>
          <input class="in" type="date" id="tv-paid-date" value="${ma()}" max="${ma()}"></div></div>` : ''}
      <div class="acts"${!fizetve && !pdfFo && !ures ? ' style="margin-top:-10px"' : ''}>
        ${fizetve ? '' : pdfFo
          ? `<button class="btn btn-primary" type="button" data-fo="pdf" title="Ctrl+Enter" ${ures ? 'disabled' : ''}>PDF készítése</button>`
          : `<button class="btn btn-primary" type="button" data-fo="paid" title="Ctrl+Enter" ${ures ? 'disabled' : ''}>Kifizetettnek jelölés</button>
             <button class="btn" type="button" id="tv-pdf">PDF újra</button>`}
        ${fizetve ? `<button class="btn" type="button" id="tv-pdf" ${ures ? 'disabled' : ''}>PDF</button>` : ''}
        <button class="btn" type="button" id="tv-add">Ügy hozzáadása…</button>
        <button class="ib" id="tv-menu" type="button" aria-label="További műveletek" title="További műveletek"><svg class="i"><use href="#i-more"/></svg></button>
      </div>
      ${fizetve ? '<p class="hint" style="margin-top:-14px">Az azonosítói „már kifizetve” jelzést kapnak, ha egy másik kötegbe is bekerülnének.</p>' : ''}
      <div class="grp-t"><span>Tételek</span></div>
      <div class="group tv-tablewrap">
        <table class="tv-table">
          <thead><tr>
            <th>#</th><th>Név</th><th>Szem. sz.</th><th>Születés</th><th>Állampolg.</th>
            <th>Azonosító</th><th>Összeg</th><th>Ügyintéző</th><th>Közlemény</th><th></th>
          </tr></thead>
          <tbody>
            ${ures ? '<tr><td colspan="10" class="tv-empty">Nincs tétel a kötegben — Ügy hozzáadása…</td></tr>'
              : b.rows.map((r, i) => sorHtml(r, i, hibasSorok.has(r.id))).join('')}
          </tbody>
        </table>
      </div>`;
  }

  /** Figyelmeztetés, nem tiltás: a hiányos sor a PDF-et sem akadályozza meg. */
  function hibaPanelHtml(hibak) {
    return `<div class="note-box warn"><b>${hibak.length} sor ellenőrzendő</b>
      <ul class="tv-hibak">${hibak.slice(0, 12).map(h =>
        `<li><b>${h.sorszam}. ${escHtml(h.name || '(névtelen)')}</b> — ${escHtml(h.hibak.join('; '))}
           <button type="button" class="tv-elrejt" data-elrejt="${escHtml(h.rowId)}"
                   title="Tudomásul vettem: ennél a sornál ez többé nem jelenik meg">Elrejtés</button></li>`).join('')}
        ${hibak.length > 12 ? `<li>… és még ${hibak.length - 12} sor</li>` : ''}</ul>
      A hiányos sor nem akadályozza a PDF-et — a nyomtatott kép kell a javításhoz is.
      <button type="button" class="tv-elrejt" data-elrejt="*">Mind elrejtése</button></div>`;
  }

  function sorHtml(r, i, hibas) {
    const kozl = TransferRepo.reference(r);
    // Akadálymentes név: az oszlop és a tétel sorszáma (átnézés 30.)
    const mezo = (nev, cimke, ertek, extra = '') =>
      `<td><input class="tv-input" data-row="${escHtml(r.id)}" data-field="${nev}" aria-label="${cimke}, ${i + 1}. tétel"
         value="${escHtml(ertek == null ? '' : ertek)}" ${extra}></td>`;
    return `
      <tr class="${hibas ? 'is-bad' : ''}">
        <td class="tv-no">${i + 1}</td>
        ${mezo('name', 'Név', r.name)}
        ${mezo('personnelNo', 'Személyi szám', r.personnelNo)}
        ${mezo('dob', 'Születési dátum', r.dob, 'placeholder="ÉÉÉÉ-HH-NN"')}
        ${mezo('nationality', 'Állampolgárság', r.nationality)}
        ${mezo('identifier', 'Azonosító', r.identifier)}
        <td>
          <select class="tv-input" data-row="${escHtml(r.id)}" data-field="amount" aria-label="Összeg, ${i + 1}. tétel">
            <option value="0" ${!TransferRepo.AMOUNTS.includes(r.amount) ? 'selected' : ''}>— válassz —</option>
            ${TransferRepo.AMOUNTS.map(a =>
              `<option value="${a}" ${r.amount === a ? 'selected' : ''}>${a.toLocaleString('hu-HU')}</option>`).join('')}
          </select>
        </td>
        ${mezo('handler', 'Ügyintéző', r.handler)}
        <td class="tv-ref ${kozl.length > TransferRepo.MAX_REF_LEN ? 'is-long' : ''}"
            title="${escHtml(kozl)}">${escHtml(kozl) || '<span class="muted">hiányos</span>'}</td>
        <td>${torolhet() ? `<button class="tv-x" type="button" data-del="${escHtml(r.id)}" aria-label="Tétel törlése: ${escHtml(r.name)}">×</button>` : ''}</td>
      </tr>`;
  }

  // ── Események ──────────────────────────────────────────────────────────────

  function bind(b) {
    const q = sel => gyoker.querySelector(sel);
    q('#tv-back')?.addEventListener('click', () => { state.nyitva = false; render(gyoker); q('#tv-lista')?.focus(); });
    q('.cv-split').addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !state.nyitva || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (document.querySelector('dialog[open]')) return;
      e.preventDefault();
      state.nyitva = false; render(gyoker); gyoker.querySelector('#tv-lista')?.focus();
    });
    if (!b) return;

    // A mezőszerkesztés `change`-re megy, nem `input`-ra: minden leütés külön
    // naplóbejegyzés lenne. Újrarajzolás nincs (a Tabbal elért következő mező
    // elvesztené a fókuszt): a cases-view a `csendes()` alatt kihagyja.
    gyoker.querySelectorAll('.tv-input').forEach(el =>
      el.addEventListener('change', () => {
        csend = true;
        try { TransferRepo.updateRow(b.id, el.dataset.row, { [el.dataset.field]: el.value }); }
        finally { csend = false; }
        frissitSor(b, el.dataset.row);
      }));

    gyoker.querySelectorAll('[data-del]').forEach(el =>
      el.addEventListener('click', () => torolTetel(b, el.dataset.del)));

    // Figyelmeztetés elrejtése soronként vagy mind: megmarad, de ha a sornak később
    // MÁS gondja lesz, az újra látszik. A panel újrarajzolódik, ezért delegálva.
    q('#tv-issues-slot')?.addEventListener('click', e => {
      const g = e.target.closest('[data-elrejt]');
      if (!g) return;
      const elotte = {}, uj = {};
      for (const h of TransferRepo.batchIssues(b.id)) {
        if (g.dataset.elrejt !== '*' && h.rowId !== g.dataset.elrejt) continue;
        elotte[h.rowId] = TransferRepo.getRow(b.id, h.rowId).dismissedIssues || [];
        uj[h.rowId] = elotte[h.rowId].concat(h.hibak);
      }
      TransferRepo.setDismissedIssues(b.id, uj);
      toast('Figyelmeztetés elrejtve', 'info', { undo: () => TransferRepo.setDismissedIssues(b.id, elotte) });
    });

    q('#tv-add')?.addEventListener('click', () => ugyValaszto(b));
    q('#tv-pdf')?.addEventListener('click', () => pdfKeszit(b));
    q('#tv-pdf-nyit')?.addEventListener('click', () => fajlMegnyit({ nev: b.pdfNev, rel: b.pdfNev }));
    q('[data-fo="pdf"]')?.addEventListener('click', () => pdfKeszit(b));
    q('[data-fo="paid"]')?.addEventListener('click', () => kifizet(b));
    q('#tv-menu')?.addEventListener('click', e => nyitMenu(e.currentTarget, [
      { label: 'Napló', fn: () => naploDialogus(b) },
      ...(kifizetett(b) ? [{ label: 'Visszanyitás', fn: () => visszanyit(b),
        title: 'A köteg újra előkészítés alatti lesz (a napló megőrzi)' }] : []),
      ...(torolhet() ? ['-', { label: 'Köteg törlése…', danger: true, fn: () => torolKoteg(b) }] : []),
    ]));
  }

  /**
   * Egy sor és a köteg-összegzők frissítése újraépítés nélkül: a közlemény,
   * a hibajelölés, a végösszeg és a hibalista.
   */
  function frissitSor(b, rowId) {
    const inp = gyoker.querySelector(`.tv-input[data-row="${rowId}"]`);
    const tr  = inp && inp.closest('tr');
    const r   = TransferRepo.getRow(b.id, rowId);
    if (tr && r) {
      const kozl = TransferRepo.reference(r);
      const cella = tr.querySelector('.tv-ref');
      if (cella) {
        cella.innerHTML = kozl ? escHtml(kozl) : '<span class="muted">hiányos</span>';
        cella.title = kozl;
        cella.classList.toggle('is-long', kozl.length > TransferRepo.MAX_REF_LEN);
      }
      tr.classList.toggle('is-bad', TransferRepo.batchIssues(b.id).some(h => h.rowId === rowId));
    }
    const sum = gyoker.querySelector('.akta .due');
    if (sum) sum.innerHTML = `<b>${escHtml(ft(TransferRepo.total(b)))}</b>· ${b.rows.length} tétel`;
    const listaR = gyoker.querySelector(`#tv-lista .row[data-sel="${b.id}"] .r`);
    if (listaR) listaR.textContent = ft(TransferRepo.total(b));
    const slot = gyoker.querySelector('#tv-issues-slot');
    if (slot) {
      const hibak = TransferRepo.batchIssues(b.id);
      slot.innerHTML = hibak.length ? hibaPanelHtml(hibak) : '';
    }
  }

  /** Végleges törlés: records.delete (D7). */
  function torolhet() { return typeof Auth === 'undefined' || Auth.can('records.delete'); }

  function torolTetel(b, rowId) {
    const r = TransferRepo.getRow(b.id, rowId);
    if (!r) return;
    showDialog({
      title: 'Tétel törlése',
      body: `<p style="font-size:13px;margin:0 0 8px">
               Törlöd ezt a tételt? <strong>${escHtml(r.name)}</strong> — ${escHtml(r.identifier)}</p>
             <p style="font-size:12px;color:var(--c-muted);margin:0">
               A törlés bekerül a naplóba, tehát utólag is visszakereshető.</p>`,
      footer: `<button class="btn btn-danger btn-sm" id="tv-del-ok">Tétel törlése</button>
               <button class="btn btn-ghost btn-sm" data-zar>Mégse</button>`,
    });
    document.getElementById('tv-del-ok').addEventListener('click', () => {
      TransferRepo.removeRow(b.id, rowId);
      closeDialog();
      toast('Tétel törölve', '');
      render(gyoker);
    });
  }

  function torolKoteg(b) {
    showDialog({
      title: 'Köteg törlése',
      body: `<p style="font-size:13px;margin:0 0 8px">
               Törlöd a(z) <strong>${escHtml(b.label)}</strong> köteget ${b.rows.length} tétellel?</p>
             <p style="font-size:12px;color:var(--c-muted);margin:0">
               ${kifizetett(b)
                 ? 'Ez a köteg KIFIZETETT — a törlésével elvész a bizonyítéka annak, mi lett utalva. A napló megmarad.'
                 : 'A törlés bekerül a naplóba.'}</p>`,
      footer: `<button class="btn btn-danger btn-sm" id="tv-delb-ok">Köteg törlése (${b.rows.length} tétel)</button>
               <button class="btn btn-ghost btn-sm" data-zar>Mégse</button>`,
    });
    document.getElementById('tv-delb-ok').addEventListener('click', () => {
      TransferRepo.destroyBatch(b.id);
      state.kivalasztott = null;
      closeDialog();
      toast('Köteg törölve', '');
      render(gyoker);
    });
  }

  /**
   * Kifizetettnek jelölés az akta dátumával, azonnal; a HUD-ban Visszavonás
   * (= visszanyitás, a napló mindkettőt megőrzi). A hiányos sor nem akadály.
   */
  function kifizet(b) {
    const nap = gyoker.querySelector('#tv-paid-date')?.value || ma();
    try {
      TransferRepo.markPaid(b.id, nap);
    } catch (e) { toast(e.message, 'error'); return; }
    toast(`Kifizetve: ${b.label} — ${ft(TransferRepo.total(b))}`, 'success', {
      undo: () => { try { TransferRepo.reopen(b.id); toast('Visszavonva', 'info', { ms: 2500 }); } catch (e) { toast(e.message, 'error'); } },
    });
    render(gyoker);
  }

  function visszanyit(b) {
    const nap = b.paidOn;
    TransferRepo.reopen(b.id);
    toast('A köteg visszanyitva', '', {
      undo: () => { try { TransferRepo.markPaid(b.id, nap); } catch (e) { toast(e.message, 'error'); } },
    });
    render(gyoker);
  }

  /** Ügyválasztó: a nyitott ügyek, jelölve, ami már szerepel valamelyik kötegben. */
  function ugyValaszto(b) {
    let ugyek = [];
    try { ugyek = CaseRepo.all().filter(c => !c.closedAt); } catch { ugyek = []; }

    const tetelek = ugyek.map(c => {
      const hol = TransferRepo.caseInAnyBatch(c.id);
      const emp = EmployeeRepo.get(c.employeeId);
      let nev = '(törölt személy)';
      if (emp) {
        const v = SchemaStore.resolveValues(emp.fields, 'hu');
        nev = [v.surname, v.forename].filter(Boolean).join(' ') || '(névtelen)';
      }
      const az = c.ehNumber || c.fileNumber || '';
      return { c, nev, az, hol };
    }).sort((a, b2) => a.nev.localeCompare(b2.nev, 'hu'));

    showDialog({
      title: 'Ügy hozzáadása a köteghez',
      body: `
        <p style="font-size:12px;color:var(--c-muted);margin:0 0 10px">
          Az összeget a felvétel után a táblázatban kell megadni (26 000 vagy 47 000 Ft).</p>
        <div class="checklist-scroll" style="max-height:330px">
          ${tetelek.length ? tetelek.map((t, i) => `
            <label class="template-radio-item" style="font-size:12.5px;min-height:30px;
                ${t.hol ? 'opacity:.6' : ''}">
              <input type="checkbox" name="tv-pick" value="${i}" ${t.hol ? 'disabled' : ''}>
              <span>
                <strong>${escHtml(t.nev)}</strong>
                <span style="color:var(--c-muted)"> · ${escHtml(t.az || 'nincs azonosító')}</span>
                ${t.hol ? `<span style="color:var(--c-amber)"> · már a(z) ${escHtml(t.hol.label)} kötegben</span>` : ''}
              </span>
            </label>`).join('')
          : '<div style="font-size:12px;color:var(--c-muted)">Nincs nyitott ügy.</div>'}
        </div>`,
      footer: `<button class="btn btn-primary btn-sm" id="tv-pick-ok">Hozzáadás</button>
               <button class="btn btn-ghost btn-sm" data-zar>Mégse</button>`,
    });

    document.getElementById('tv-pick-ok').addEventListener('click', () => {
      let db = 0;
      document.querySelectorAll('input[name="tv-pick"]:checked').forEach(cb => {
        const t = tetelek[Number(cb.value)];
        TransferRepo.addRow(b.id, TransferRepo.rowFromCase(t.c, EmployeeRepo.get(t.c.employeeId)));
        db++;
      });
      closeDialog();
      if (db) { toast(`${db} tétel hozzáadva`, 'success'); render(gyoker); }
    });
  }

  function naploDialogus(b) {
    const napló = TransferRepo.audit({ batchId: b.id });
    const cimke = {
      'batch.create':  'köteg létrehozva',
      'batch.destroy': 'köteg törölve',
      'batch.paid':    'kifizetettnek jelölve',
      'batch.reopen':  'visszanyitva',
      'row.add':       'tétel hozzáadva',
      'row.update':    'tétel módosítva',
      'row.remove':    'tétel törölve',
      'row.dismiss':   'figyelmeztetés elrejtve',
      'pdf.export':    'PDF készült',
    };

    showDialog({
      title: `Napló — ${b.label}`,
      body: `
        <p style="font-size:12px;color:var(--c-muted);margin:0 0 10px">
          Minden művelet bekerül, a törlés is. A napló a kötegek törlését is túléli.</p>
        <div class="checklist-scroll" style="max-height:360px">
          ${napló.length ? `<table class="tv-log">
            ${napló.map(a => `
              <tr>
                <td class="tv-log__at">${escHtml(String(a.at).replace('T', ' ').slice(0, 16))}</td>
                <td class="tv-log__who">${escHtml(a.user)}</td>
                <td>${escHtml(cimke[a.action] || a.action)}
                  ${a.field ? `<span class="muted"> · ${escHtml(a.field)}</span>` : ''}
                </td>
                <td class="tv-log__val">
                  ${a.before != null ? `<s>${escHtml(String(a.before))}</s>` : ''}
                  ${a.before != null && a.after != null ? ' → ' : ''}
                  ${a.after != null ? escHtml(String(a.after)) : ''}
                </td>
              </tr>`).join('')}
          </table>` : '<div style="font-size:12px;color:var(--c-muted)">Üres.</div>'}
        </div>`,
      footer: `<button class="btn btn-ghost btn-sm" data-zar>Bezárás</button>`,
    });
  }

  async function pdfKeszit(b) {
    const hibak = TransferRepo.batchIssues(b.id);
    if (hibak.length) {
      const folytat = await megerosit(
        'Ellenőrizd a PDF előtt',
        `<p style="font-size:13px;margin:0 0 8px">${hibak.length} sorral van gond:</p>
         <ul style="font-size:12px;margin:0 0 10px;padding-left:18px;max-height:180px;overflow-y:auto">
           ${hibak.slice(0, 12).map(h =>
             `<li><strong>${h.sorszam}.</strong> ${escHtml(h.hibak.join('; '))}</li>`).join('')}
         </ul>
         <p style="font-size:12px;color:var(--c-muted);margin:0">Elkészítsem így is?</p>`);
      if (!folytat) return;
    }

    try {
      let kimenet = null;
      try { kimenet = await FsService.loadHandle('output_dir'); } catch {}
      if (kimenet && !(await FsService.queryPermissionOnly(kimenet, true))) kimenet = null;

      const { nev, hova, bytes } = await TransferPdf.save(b, kimenet);
      TransferRepo.markPdf(b.id, hova ? nev : '');
      render(gyoker);
      toast(hova ? `✓ ${nev} — ${hova}` : `✓ ${nev} letöltve`, 'success', { open: { label: 'Megnyitás',
        fn: () => fajlMegnyit({ nev, fajl: new Blob([bytes], { type: 'application/pdf' }) }) } });
      BevLogger.info('TRANSFER_PDF', `Díjátutalási lap: ${nev}`,
        `koteg=${b.label}, tetel=${b.rows.length}`, '');
    } catch (e) {
      toast(`A PDF nem készült el: ${e.message}`, 'error');
      BevLogger.error('TRANSFER_PDF', 'A díjátutalási lap nem készült el', e.message, '');
    }
  }

  function megerosit(cim, torzs) {
    return new Promise(res => {
      showDialog({
        title: cim, body: torzs,
        footer: `<button class="btn btn-primary btn-sm" id="tv-conf-ok">Folytatom</button>
                 <button class="btn btn-ghost btn-sm" id="tv-conf-no">Mégse</button>`,
      });
      document.getElementById('tv-conf-ok').addEventListener('click', () => { closeDialog(); res(true); });
      document.getElementById('tv-conf-no').addEventListener('click', () => { closeDialog(); res(false); });
    });
  }

  /**
   * Az ügy aktájából hívott gyors út: a gyűjtő kötegbe teszi az ügyet.
   * Ha nincs ilyen, létrehoz egyet. A már PDF-es (utalásra kiadott) köteg nem
   * gyűjtő: oda csak a köteg saját „Ügy hozzáadása” gombja tesz ügyet.
   */
  function addFromCase(caseObj) {
    const megvan = TransferRepo.caseInAnyBatch(caseObj.id);
    if (megvan) {
      toast(`Ez az ügy már a(z) ${megvan.label} kötegben van`, 'warn');
      return null;
    }
    const pdfes = TransferRepo.all().find(x => TransferRepo.isOpen(x) && x.pdfAt);
    const db = TransferRepo.all().length;
    const b = TransferRepo.openBatch();
    TransferRepo.addRow(b.id, TransferRepo.rowFromCase(caseObj, EmployeeRepo.get(caseObj.employeeId)));
    state.kivalasztott = b.id;
    state.nyitva = true;
    toast(pdfes && TransferRepo.all().length > db
      ? `✓ Új köteg: ${b.label} — a(z) ${pdfes.label} kötegből már PDF készült`
      : `✓ Hozzáadva a(z) ${b.label} köteghez`, 'success',
      // Egy kattintással a köteghez (TERV-ux-d-asztali.md 3.: „Díj a kötegbe → köteg”)
      { open: { label: 'Megnyitás', fn: () => document.querySelector('.nav-i[data-nav="atutal"]')?.click() } });
    return b;
  }

  return { render, addFromCase, csendes: () => csend };
})();
