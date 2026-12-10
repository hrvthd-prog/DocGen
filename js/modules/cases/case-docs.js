'use strict';

/**
 * CaseDocs — egyedi ügyek iratai az Ügyek listából (plans/TERV-egyedi-iratgeneralas.md).
 *
 * Kijelölt ügyek → dolgozónként az ügy(ek) iratlistája (`CaseTypes.templatesFor`:
 * ügytípus, kérelemnél engedélytípus szerint) → összesítő ablak, ahol helyben
 * átjelölhető → `DocgenModule.generateFor` dolgozónkénti sablonlistával. A fájlok
 * ugyanoda kerülnek, mint a Dokumentumok fülön (09_OIF_kerelmek, `celFor`).
 */
const CaseDocs = (() => {

  function nevOf(emp) {
    if (!emp) return '(törölt személy)';
    const v = SchemaStore.resolveValues(emp.fields, 'hu');
    return [v.surname, v.forename].filter(Boolean).join(' ') || '(névtelen)';
  }

  // ── Hosszabbítás adatai (TERV-egyedi-iratgeneralas.md 7.) ───────────────────
  // Hosszabbításonként változnak, és az iratok ezekből készülnek: generálás előtt
  // itt kell megadni (a dolgozó adataiba íródnak), nem az adatlapon.
  const HOSSZ_MEZOK = [
    { key: 'employment_start', label: 'Munkaviszony tervezett kezdete' },
    { key: 'employment_end',   label: 'Munkaviszony tervezett vége' },
    { key: 'gross_salary',     label: 'Bruttó bér (Ft/hó)' },
  ];
  // ponytail: az „elavult” csak a kezdet korára és a lejárt végre néz; a bérnél
  // nincs mihez mérni. Ha kell, a változásnapló dátumából bővíthető.
  const REGI_NAP = 180;

  // A három adat próbaértéke: egy jelölő akkor függ tőlük, ha velük más az értéke,
  // mint nélkülük — így a címke, a dátumrész és a számított mező is számít.
  const PROBA = { employment_start: '2031-02-03', employment_end: '2032-04-05', gross_salary: '777777' };

  /** Használja-e a sablon jelölői közül valamelyik a hosszabbítás adatait? */
  function hosszJelolo(jelolok) {
    return jelolok.some(j => SchemaStore.renderTag(j, {}) !== SchemaStore.renderTag(j, PROBA));
  }

  function napEltol(iso, nap) {
    const d = new Date(iso + 'T00:00:00');
    d.setDate(d.getDate() + nap);
    return CaseTypes.isoDate(d);
  }

  const ISO_NAP = /^\d{4}-\d{2}-\d{2}$/;

  /** Hosszabbításnál a tervezett kezdet: az engedély lejáratát követő nap ('' ha nincs lejárat). */
  function kezdetLejaratbol(lejarat) {
    return ISO_NAP.test(String(lejarat || '')) ? napEltol(lejarat, 1) : '';
  }

  /**
   * A tervezett vége javaslatai: a kezdettől +1…+4 év, az évforduló NAPJA
   * (2027-01-01 → +1 év: 2028-01-01). Szökőnapnál, ha a célévben nincs 02-29,
   * a hónap utolsó napja (02-28) — nem csúszik át márciusba.
   */
  function vegJavaslatok(kezd) {
    if (!ISO_NAP.test(String(kezd || ''))) return [];
    return [1, 2, 3, 4].map(ev => {
      const d = new Date(kezd + 'T00:00:00');
      const honap = d.getMonth();
      d.setFullYear(d.getFullYear() + ev);
      if (d.getMonth() !== honap) d.setDate(0);
      return { ev, datum: CaseTypes.isoDate(d) };
    });
  }

  /**
   * A három érték ellenőrzése. → { hibak: {kulcs: üzenet}, figyelem: {kulcs: üzenet} }
   * hiba: generálás nem indulhat; figyelem: elavultnak tűnik — megerősítés kell.
   */
  function hosszEllenoriz(ertekek, ma) {
    const hibak = {}, figyelem = {};
    for (const m of HOSSZ_MEZOK) {
      const v = String(ertekek[m.key] || '').trim();
      if (!v) { hibak[m.key] = `${m.label}: add meg.`; continue; }
      const gond = SchemaStore.validateValues({ [m.key]: v }).find(p => p.key === m.key);
      if (gond) hibak[m.key] = gond.message;
    }
    const kezd = String(ertekek.employment_start || '').trim();
    const veg  = String(ertekek.employment_end || '').trim();
    if (!hibak.employment_start && !hibak.employment_end && veg < kezd) {
      hibak.employment_end = 'A tervezett vége korábbi, mint a kezdete.';
    }
    if (!hibak.employment_start && kezd < napEltol(ma, -REGI_NAP)) {
      figyelem.employment_start = `A tervezett kezdet (${kezd}) több mint ${REGI_NAP} napja volt — ez a mostani hosszabbítás adata?`;
    }
    if (!hibak.employment_end && veg < ma) {
      figyelem.employment_end = `A tervezett vége (${veg}) már elmúlt.`;
    }
    return { hibak, figyelem };
  }

  /**
   * Dolgozónként mi készülne: a kijelölt ügyek listáinak uniója, a sablonmappa
   * szerint szétválogatva. Tiszta függvény (tesztelhető).
   * → [{ employeeId, nev, ugyek, sablonok, hianyzo, figyelmeztetes, typeKey, purpose,
   *      hosszabbitas, adat, tarolt, lejarat }]
   * `tarolt`: a nyilvántartás mostani értékei; `adat`: amivel az ablak indul —
   * hosszabbításnál a kezdet a lejáratot követő nap (ha a lejárat ismert).
   */
  function terv(caseIds, elerheto) {
    const van = new Set(elerheto);
    const dolgozok = new Map();
    for (const id of caseIds) {
      const c = CaseRepo.get(id);
      if (!c) continue;
      const emp = EmployeeRepo.get(c.employeeId);
      if (!emp) continue;   // törölt dolgozónak nincs miből iratot készíteni
      let d = dolgozok.get(c.employeeId);
      if (!d) {
        d = { employeeId: c.employeeId, nev: nevOf(emp), ugyek: [], lista: [], figyelmeztetes: [],
              typeKey: c.type, purpose: c.purpose || null, hosszabbitas: false,
              tarolt: Object.fromEntries(HOSSZ_MEZOK.map(m => [m.key, String(emp.fields[m.key] ?? '')])),
              lejarat: String(emp.fields.expiration_of_rp || '') };
        dolgozok.set(c.employeeId, d);
      }
      if (c.type === 'rp_hosszabbitas') d.hosszabbitas = true;
      const cim = CaseTypes.title(c);
      d.ugyek.push(cim);
      const lista = CaseTypes.templatesFor(c.type, c.purpose);
      if (CaseTypes.needsPurpose(c.type) && !c.purpose) {
        d.figyelmeztetes.push(`${cim}: nincs megadva az engedélytípus — a típus alaplistája él`);
      }
      if (!lista.length) d.figyelmeztetes.push(`${cim}: ehhez még nincs sablonlista`);
      for (const n of lista) if (!d.lista.includes(n)) d.lista.push(n);
    }
    return [...dolgozok.values()].map(d => {
      const adat = Object.assign({}, d.tarolt);
      if (d.hosszabbitas && kezdetLejaratbol(d.lejarat)) adat.employment_start = kezdetLejaratbol(d.lejarat);
      return Object.assign(d, {
        adat,
        sablonok: d.lista.filter(n => van.has(n)),
        hianyzo:  d.lista.filter(n => !van.has(n)),
      });
    });
  }

  // ── Felület ────────────────────────────────────────────────────────────────

  const jog = k => typeof Auth === 'undefined' || Auth.can(k);

  let st = null;   // { caseIds, sorok, fut, eredmeny }

  /** Az összesítő ablak a megadott ügyekre (egy ügy a részletezőből, több a listából). */
  // `csak`: csak ezek a sablonok induljanak bejelölve (pl. az ügy még hiányzó iratai)
  function open(caseIds, { csak = null } = {}) {
    if (!jog('docgen.generate')) { toast('Dokumentumot generálni a mostani szinttel nem lehet.', 'warn'); return; }
    if (!caseIds.length) { toast('Nincs kijelölt ügy.', 'warn'); return; }
    // hasznal: sablonnév → használja-e a hosszabbítás adatait (null: még nem tudni → kell)
    st = { caseIds: caseIds.slice(), sorok: null, fut: false, eredmeny: null, csak, hasznal: new Map() };
    keret();
  }

  /** Az ablak váza. Újranyitható: a „Melyik dolgozói mappába?” kérdés ugyanazt
   *  a párbeszéd-réteget használja, és lecseréli — az eredmény ilyenkor is látsszon. */
  function keret() {
    const caseIds = st.caseIds;
    showDialog({
      title: caseIds.length === 1 ? 'Iratok elkészítése' : `Iratok a kijelölt ügyekhez (${caseIds.length})`,
      body: '<div id="cd-body"></div>',
      footer: `
        <button class="btn btn-ghost btn-sm" id="cd-close">Bezárás</button>
        <button class="btn btn-primary btn-sm" id="cd-gen" disabled>Iratok elkészítése</button>`,
    });
    document.querySelector('#dialog-overlay .dialog-box').classList.add('es-dialog');
    document.getElementById('cd-close').addEventListener('click', () => {
      if (st && st.fut) { toast('A generálás még fut — várd meg a végét.', 'warn'); return; }
      closeDialog();
    });
    document.getElementById('cd-gen').addEventListener('click', general);
    // A hosszabbítás mezői: delegált figyelő, és csak az állapotsor frissül —
    // a teljes újrarajzolás elvenné a fókuszt a következő mezőről (Tab).
    // Mikrotaszkban olvasunk: a dátummaszk (utils.js) a mi figyelőnk UTÁN fut.
    const body = document.getElementById('cd-body');
    body.addEventListener('change', e => {
      const el = e.target;
      if (el.dataset.cdOk != null) {
        st.sorok[Number(el.dataset.cdOk)].ellenorizve = el.checked;
        return frissit();
      }
      if (!adatIrhato()) return;
      // A vége javaslata (+N év): a dátummezőbe kerül, mintha beírták volna
      if (el.dataset.cdVeg != null) {
        if (!el.value) return;
        const i = Number(el.dataset.cdVeg), s = st.sorok[i];
        s.adat.employment_end = el.value;
        const mezo = body.querySelector(`[data-cd-h="${i}"][data-key="employment_end"]`);
        if (mezo) {
          mezo.value = el.value;
          const cal = mezo.parentElement.querySelector('.date-field__cal');
          if (cal) cal.value = el.value;
        }
        s.ellenorizve = false;
        return frissit();
      }
      // Bér: „Ugyanaz” = a tárolt érték marad; „Módosult” = az új mező él
      if (el.dataset.cdBer != null) {
        const i = Number(el.dataset.cdBer), s = st.sorok[i];
        s.berValtozott = el.value === 'modosult';
        const mezo = body.querySelector(`[data-cd-h="${i}"][data-key="gross_salary"]`);
        mezo.disabled = !s.berValtozott;
        if (s.berValtozott) { s.adat.gross_salary = mezo.value.replace(/\s/g, ''); mezo.focus(); }
        else { mezo.value = ''; s.adat.gross_salary = s.tarolt.gross_salary; }
        s.ellenorizve = false;
        return frissit();
      }
      if (el.dataset.cdH == null || !el.dataset.key) return;
      queueMicrotask(() => {
        const s = st.sorok[Number(el.dataset.cdH)];
        s.adat[el.dataset.key] = el.dataset.key === 'gross_salary'
          ? el.value.replace(/\s/g, '') : el.value.trim();
        s.ellenorizve = false;
        frissit();
      });
    });
    rajzol();
  }

  function fajlDb() {
    return st.sorok ? st.sorok.reduce((n, s) => n + s.jelolt.size, 0) : 0;
  }

  /** Írhatja-e a szint a foglalkoztatás mezőit (ide íródik a három adat)? */
  function adatIrhato() {
    return typeof Auth === 'undefined' || (Auth.can('registry.write') && Auth.canWriteGroup('foglalkoztatas'));
  }

  /** A három adat rendben: hibátlan, és ha gyanús, a felhasználó megerősítette. */
  function adatRendben(s, ma = CaseTypes.isoDate(new Date())) {
    const { hibak, figyelem } = hosszEllenoriz(s.adat, ma);
    return !Object.keys(hibak).length && (!Object.keys(figyelem).length || s.ellenorizve);
  }

  /** Generálható-e a sor: ha kell a hosszabbítás adata, az rendben van. */
  function sorRendben(s) {
    return !hosszKell(s) || adatRendben(s);
  }

  /** Hozzányúlt-e a felhasználó a sor adataihoz (a nyitáskori `kezdo` értékekhez képest)? */
  const kitoltve = s => HOSSZ_MEZOK.some(m => s.adat[m.key] !== s.kezdo[m.key]);

  /**
   * Mit ír a sorból a nyilvántartásba a generálás: a tárolttól (`eredeti`) eltérő mezőket.
   * Kötelező sornál mindig — a generálás gombja addig tilt, amíg nincs rendben. A nem
   * kötelező sor is mentődik, ha kitöltötték és rendben van; hibásat nem írunk be
   * (a felhasználó döntése, 2026-12-09). → { valtozas } | { hibas: true } | null
   */
  function mentendo(s, kell, ma) {
    if (!kell && !kitoltve(s)) return null;
    if (!kell && !adatRendben(s, ma)) return { hibas: true };
    const valtozas = {};
    for (const m of HOSSZ_MEZOK) if (s.adat[m.key] !== s.eredeti[m.key]) valtozas[m.key] = s.adat[m.key];
    return Object.keys(valtozas).length ? { valtozas } : null;
  }

  /**
   * Kell-e a sornak a hosszabbítás adata: csak ha egy kijelölt sablonja használja —
   * eddig a TAJ-meghatalmazás is a bér megadására várt (2026-12-09). Amíg a sablon
   * nincs beolvasva, vagy nem olvasható: kell (a régi, biztonságos út).
   */
  function hosszKell(s) {
    return s.hosszabbitas && [...s.jelolt].some(n => st.hasznal.get(n) !== false);
  }

  /** A hosszabbítási sorok sablonjainak felmérése a háttérben, sablononként egyszer. */
  async function hasznalatFelmer() {
    const a = st;
    const ujak = [...new Set(a.sorok.filter(s => s.hosszabbitas).flatMap(s => s.sablonok.concat(s.plusz)))]
      .filter(n => !a.hasznal.has(n));
    if (!ujak.length) return;
    ujak.forEach(n => a.hasznal.set(n, null));
    for (const n of ujak) {
      try {
        const jelolok = await DocgenModule.templateMarkers(n);
        a.hasznal.set(n, jelolok ? hosszJelolo(jelolok) : null);
      } catch { a.hasznal.set(n, null); }
    }
    if (st === a && document.getElementById('cd-body')) frissit();
  }

  function hosszAllapotHtml(s, i) {
    const kell = hosszKell(s);
    if (!kell && !kitoltve(s)) {
      return `<div class="bk-hint">A kijelölt iratok nem használják ezeket az adatokat — most nem kötelező.${
        adatIrhato() ? ' Ha kitöltöd, generáláskor elmentem.' : ''}</div>`;
    }
    // A kitöltött, nem kötelező sor ugyanúgy ellenőrződik, csak a generálást nem állítja meg
    const nemKell = kell ? '' : '<div class="bk-hint">Nem kötelező: generáláskor elmentem, ha rendben van — hibásan nem.</div>';
    const { hibak, figyelem } = hosszEllenoriz(s.adat, CaseTypes.isoDate(new Date()));
    const h = Object.values(hibak), f = Object.values(figyelem);
    if (!h.length && !f.length) return '<div class="bk-ok">✓ Az adatok rendben.</div>' + nemKell;
    return h.map(x => `<div class="bk-err">${escHtml(x)}</div>`).join('')
      + (h.length || !f.length ? '' : `<div class="bk-warn">${f.map(escHtml).join('<br>')}
          <label class="check-row"><input type="checkbox" data-cd-ok="${i}" ${s.ellenorizve ? 'checked' : ''}>
            <span>Ellenőriztem, ez a mostani adat</span></label></div>`)
      + (h.length && !adatIrhato() ? '<div class="bk-hint">A mostani szint nem írhatja ezeket a mezőket.</div>' : '')
      + nemKell;
  }

  const ftOf = v => `${Number(String(v).replace(/\s/g, '').replace(',', '.')).toLocaleString('hu-HU')} Ft`;

  function vegOpciok(s) {
    const j = vegJavaslatok(s.adat.employment_start);
    return `<option value="">${j.length ? 'Javaslat: +1…+4 év' : 'Javaslathoz kell a kezdet'}</option>`
      + j.map(x => `<option value="${x.datum}" ${x.datum === s.adat.employment_end ? 'selected' : ''}>+${x.ev} év — ${x.datum}</option>`).join('');
  }

  function hosszHtml(s, i) {
    if (!s.hosszabbitas) return '';
    const irhato = adatIrhato();
    const ro = irhato ? '' : 'readonly';
    const tilt = irhato ? '' : 'disabled';
    // Kezdet: a lejáratot követő nap, nem írható át; lejárat nélkül kézzel.
    const kezdet = kezdetLejaratbol(s.lejarat)
      ? `<input type="text" class="field-input" value="${escHtml(s.adat.employment_start)}" readonly
               title="Az engedély lejárata (${escHtml(CaseTypes.huDatum(s.lejarat))}) utáni nap">
         <span class="cd-hossz__note">a lejárat (${escHtml(CaseTypes.huDatum(s.lejarat))}) utáni nap</span>`
      : `${dateFieldHtml({ key: 'employment_start', value: s.adat.employment_start, attrs: `data-cd-h="${i}" ${ro}` })}
         <span class="cd-hossz__note is-warn">nincs engedély-lejárat a nyilvántartásban — add meg kézzel</span>`;
    const veg = `${dateFieldHtml({ key: 'employment_end', value: s.adat.employment_end, attrs: `data-cd-h="${i}" ${ro}` })}
      <select class="field-select" id="cd-veg-${i}" data-cd-veg="${i}" ${tilt}>${vegOpciok(s)}</select>`;
    // Bér: ha van tárolt, rákérdez (alapból „Ugyanaz” — érintés nélkül az marad)
    const ber = s.tarolt.gross_salary ? `
        <label class="check-row"><input type="radio" name="cd-ber-${i}" data-cd-ber="${i}" value="ugyanaz"
          ${s.berValtozott ? '' : 'checked'} ${tilt}><span>Ugyanaz: <b>${escHtml(ftOf(s.tarolt.gross_salary))}</b></span></label>
        <label class="check-row"><input type="radio" name="cd-ber-${i}" data-cd-ber="${i}" value="modosult"
          ${s.berValtozott ? 'checked' : ''} ${tilt}><span>Módosult:</span></label>
        <input type="text" class="field-input" inputmode="numeric" data-cd-h="${i}" data-key="gross_salary"
          value="${escHtml(s.berValtozott ? s.adat.gross_salary : '')}" placeholder="új bruttó bér"
          ${s.berValtozott && irhato ? '' : 'disabled'}>`
      : `<input type="text" class="field-input" inputmode="numeric" data-cd-h="${i}" data-key="gross_salary"
           value="${escHtml(s.adat.gross_salary)}" placeholder="pl. 450000" ${ro}>`;
    return `
      <div class="cd-hossz">
        <div class="bk-subtitle">Munkaviszony és bér — a dolgozó adataiba íródnak</div>
        <div class="cd-hossz__grid">
          <div class="cd-hossz__col"><span>Tervezett kezdet</span>${kezdet}</div>
          <div class="cd-hossz__col"><span>Tervezett vége</span>${veg}</div>
          <div class="cd-hossz__col"><span>Bruttó bér (Ft/hó)${s.tarolt.gross_salary ? ' — változott?' : ''}</span>${ber}</div>
        </div>
        <div id="cd-h-allapot-${i}">${hosszAllapotHtml(s, i)}</div>
      </div>`;
  }

  /** A generálás gombja: fájl, mappa, és minden hosszabbítási sor rendben. */
  function gombAllapot() {
    const gomb = document.getElementById('cd-gen');
    if (!gomb || !st.sorok) return;
    const db = fajlDb();
    const hianyos = st.sorok.filter(s => !sorRendben(s)).length;
    gomb.textContent = hianyos ? `Hiányzó hosszabbítási adat (${hianyos} dolgozó)`
                               : `Iratok elkészítése (${db} fájl)`;
    gomb.disabled = !db || hianyos > 0 || (FsService.hasFsApi && !DocgenModule.outputDirName()) || st.fut;
  }

  function frissit() {
    st.sorok.forEach((s, i) => {
      const el = document.getElementById(`cd-h-allapot-${i}`);
      if (el) el.innerHTML = hosszAllapotHtml(s, i);
      const veg = document.getElementById(`cd-veg-${i}`);   // a javaslat a kezdettől függ
      if (veg) veg.innerHTML = vegOpciok(s);
    });
    gombAllapot();
  }

  function rajzol() {
    const body = document.getElementById('cd-body');
    const gomb = document.getElementById('cd-gen');
    if (!body || !st) return;

    if (!DocgenModule.templatesReady()) {
      body.innerHTML = `<div class="bk-hint">A sablonmappához nincs hozzáférés (a böngésző indulásonként elveszi).</div>
        <button type="button" class="btn btn-secondary btn-sm" id="cd-tpl-dir">A sablonok mappájának megnyitása</button>`;
      document.getElementById('cd-tpl-dir').addEventListener('click', async () => {
        try { await DocgenModule.requestTemplatesDir(); } catch (e) { toast(e.message, 'error'); }
        rajzol();
      });
      gomb.disabled = true;
      return;
    }

    const elerheto = DocgenModule.templateNames().slice().sort((a, b) => a.localeCompare(b, 'hu'));
    if (!st.sorok) {
      st.sorok = terv(st.caseIds, elerheto).map(s => Object.assign(s, {
        jelolt: new Set(st.csak ? s.sablonok.filter(n => st.csak.includes(n)) : s.sablonok), plusz: [],
        eredeti: Object.assign({}, s.tarolt), kezdo: Object.assign({}, s.adat), ellenorizve: false, berValtozott: false,
      }));
    }
    const kimenet = DocgenModule.outputDirName();
    const kellMappa = FsService.hasFsApi;
    // Az újrarajzolás (pl. sablon hozzáadása) ne ugorjon a lista tetejére
    const gorgetok = () => [body.querySelector('.data-table-wrap'), body.closest('.dialog-body')];
    const gorgetes = gorgetok().map(g => (g ? g.scrollTop : 0));

    body.innerHTML = `
      <p class="ef-hint">Dolgozónként az ügy iratlistája előre bejelölve
        (<a href="#" class="bk-link" id="cd-map">lista beállítása…</a>). Itt helyben
        átjelölheted; a lista ettől nem változik.</p>
      ${st.sorok.length ? '' : '<div class="bk-warn">A kijelölt ügyekhez nem tartozik létező dolgozó.</div>'}
      <div class="data-table-wrap" style="max-height:52vh">
        <table class="data-table bk-dlg-table">
          <thead><tr><th style="width:26%">Dolgozó</th><th>Iratok</th></tr></thead>
          <tbody>${st.sorok.map((s, i) => `
            <tr>
              <td style="white-space:normal"><b>${escHtml(s.nev)}</b>
                ${s.ugyek.map(u => `<div class="bk-muted">${escHtml(u)}</div>`).join('')}</td>
              <td>
                ${hosszHtml(s, i)}
                ${s.figyelmeztetes.map(f => `<div class="bk-warn">${escHtml(f)}</div>`).join('')}
                ${s.sablonok.concat(s.plusz).map(n => `
                  <label class="check-row bk-tpl">
                    <input type="checkbox" data-cd-row="${i}" data-cd-tpl="${escHtml(n)}" ${s.jelolt.has(n) ? 'checked' : ''}>
                    <span>${escHtml(n)}</span>${s.plusz.includes(n) ? '<span class="bk-tag">hozzáadva</span>' : ''}
                  </label>`).join('')}
                ${s.hianyzo.map(n => `<div class="bk-tpl is-missing" title="A listában van, de nincs a sablonmappában">
                  ${escHtml(n)} — nem található, nem készül el</div>`).join('')}
                <select class="field-select" data-cd-add="${i}" style="max-width:320px;margin-top:4px">
                  <option value="">+ sablon hozzáadása…</option>
                  ${elerheto.filter(n => !s.sablonok.includes(n) && !s.plusz.includes(n))
                    .map(n => `<option value="${escHtml(n)}">${escHtml(n)}</option>`).join('')}
                </select>
              </td>
            </tr>`).join('')}</tbody>
        </table>
      </div>
      <div class="bk-hint" style="margin-top:8px">Kimeneti mappa: <b>${kimenet ? '📁 ' + escHtml(kimenet)
        : (kellMappa ? 'nincs beállítva — a Dokumentumok fülön állítható be' : 'letöltésként érkeznek')}</b>
        — a kérelmek iratai a dolgozó <code>01_Elokeszitett</code> mappájába kerülnek, mint a Dokumentumok fülön.</div>
      <div class="bk-progress" id="cd-progress" ${st.fut ? '' : 'hidden'}><div id="cd-progress-bar"></div></div>
      <div class="bk-status" id="cd-status"></div>
      <div id="cd-result">${eredmenyHtml()}</div>`;

    gorgetok().forEach((g, i) => { if (g && gorgetes[i]) g.scrollTop = gorgetes[i]; });
    gombAllapot();

    // A pipa csak az állapotot és a gombot frissíti — az újrarajzolás a lista
    // tetejére ugrott minden kattintásnál (a felhasználó jelzése, 2026-12-09).
    body.querySelectorAll('[data-cd-tpl]').forEach(cb => cb.addEventListener('change', () => {
      const s = st.sorok[Number(cb.dataset.cdRow)];
      if (cb.checked) s.jelolt.add(cb.dataset.cdTpl); else s.jelolt.delete(cb.dataset.cdTpl);
      frissit();
    }));
    body.querySelectorAll('[data-cd-add]').forEach(sel => sel.addEventListener('change', () => {
      if (!sel.value) return;
      const s = st.sorok[Number(sel.dataset.cdAdd)];
      s.plusz.push(sel.value);
      s.jelolt.add(sel.value);
      rajzol();
    }));
    document.getElementById('cd-map').addEventListener('click', e => {
      e.preventDefault();
      const elso = st.sorok[0];
      const ids = st.caseIds;
      // Az ügytípus-sablonok saját párbeszéd: mentés után ez az ablak újranyílik.
      BulkCase.openTemplates({ typeKey: elso && elso.typeKey, purpose: elso && elso.purpose,
                               onSaved: () => open(ids) });
    });
    document.getElementById('cd-missing')?.addEventListener('click', () => DocgenMissingLog.showDialog());
    hasznalatFelmer();
  }

  function eredmenyHtml() {
    const e = st.eredmeny;
    if (!e) return '';
    return `
      <div class="${e.errors.length ? 'bk-warn' : 'bk-ok'}">
        ${e.errors.length ? `Kész — ${e.errors.length} hiba, ` : '✓ '}${e.count} dokumentum
        ${e.outName ? `a <b>${escHtml(e.outName)}</b> mappában` : 'letöltve'}.
      </div>
      ${e.errors.length ? `<ul class="bk-errlist">${e.errors.map(x => `<li>${escHtml(x)}</li>`).join('')}</ul>` : ''}
      ${e.missing ? `<div class="bk-hint">${e.missing} dokumentumban maradt üres mező.
          <button type="button" class="btn btn-ghost btn-sm" id="cd-missing">Hiányzó adatok naplója</button></div>` : ''}`;
  }

  async function general() {
    if (!st || st.fut) return;
    // A kimeneti mappa engedélye: a kattintás a felhasználói gesztus.
    let outDir = null;
    if (FsService.hasFsApi) {
      try { outDir = await DocgenModule.requestOutputDir(); } catch { outDir = null; }
      if (!outDir) { toast('A kimeneti mappához nincs engedély — a Dokumentumok fülön állítsd be.', 'error'); return; }
    }
    if (st.sorok.some(s => !sorRendben(s))) { gombAllapot(); return; }
    // A hosszabbítás adatai a generálás ELŐTT a nyilvántartásba, visszaolvasva:
    // az iratok ezekből készülnek, és ne a régi értékkel nyomtatódjanak.
    try { await hosszMentes(); } catch (e) {
      toast('A hosszabbítás adatainak mentése nem sikerült — nem generáltam: ' + e.message, 'error');
      return;
    }
    const sablonokDolgozonkent = {};
    for (const s of st.sorok) if (s.jelolt.size) sablonokDolgozonkent[s.employeeId] = [...s.jelolt];
    st.fut = true;
    st.eredmeny = null;
    rajzol();
    const bar = document.getElementById('cd-progress-bar'), allapot = document.getElementById('cd-status');
    const status = (msg, pct) => {
      if (allapot) allapot.textContent = msg;
      if (bar && pct != null) bar.style.width = pct + '%';
    };
    try {
      const r = await DocgenModule.generateFor({
        sablonokDolgozonkent, outputDir: outDir, docx: true, pdf: false, ui: { status },
      });
      st.eredmeny = Object.assign(r, { outName: outDir ? outDir.name : '' });
      toast(r.errors.length ? `Kész — ${r.errors.length} hiba` : `✓ ${r.count} irat elkészült`,
        r.errors.length ? 'warn' : 'success');
    } catch (e) {
      st.eredmeny = { count: 0, missing: 0, errors: [e.message], outName: '' };
    } finally {
      st.fut = false;
      const dlg = document.getElementById('dialog-overlay');
      if (!document.getElementById('cd-body') || dlg.classList.contains('hidden')) keret();
      else rajzol();
    }
  }

  /** A megváltozott hosszabbítási adatok mentése (`source: 'hosszabbitas'`) + visszaolvasás. */
  async function hosszMentes() {
    const irt = [], kimarad = [];
    const ma = CaseTypes.isoDate(new Date());
    for (const s of st.sorok) {
      const m = mentendo(s, hosszKell(s), ma);
      if (!m) continue;
      if (m.hibas) { kimarad.push(s.nev); continue; }
      EmployeeRepo.update(s.employeeId, { fields: m.valtozas, source: 'hosszabbitas' });
      irt.push(s);
    }
    if (kimarad.length) toast(`Nem mentettem a hibás vagy meg nem erősített hosszabbítási adatot: ${kimarad.join(', ')}`, 'warn');
    if (!irt.length) return;
    const elteres = await EmployeeRepo.verifyStored(irt.map(s => s.employeeId));
    if (elteres.length) {
      throw new Error('a tárolóban nem ez áll: ' + irt.filter(s => elteres.includes(s.employeeId)).map(s => s.nev).join(', '));
    }
    for (const s of irt) s.eredeti = Object.assign({}, s.adat);
    toast(`✓ ${irt.length} dolgozó hosszabbítási adata mentve`, 'success');
  }

  return { terv, open, hosszEllenoriz, hosszJelolo, kezdetLejaratbol, vegJavaslatok, mentendo, HOSSZ_MEZOK };
})();
