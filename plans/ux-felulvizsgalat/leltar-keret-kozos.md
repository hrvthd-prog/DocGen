> **Melléklet a [TERV-ux-felulvizsgalat.md](../TERV-ux-felulvizsgalat.md)-hez** (2026-12-01, `v10.121`). Részletes leltár, amelyet
> egy segéd-ügynök (sonnet) készített a kód **olvasásával**; a fájl:sor hivatkozások a v10.120-as kódra
> vonatkoznak. A „?”-lel jelölt pontok nem ellenőrzöttek. A tervbe emelt fő állításokat a fő session
> böngészőben is igazolta — azok a terv 4. fejezetében „igazolva” jelzést kapnak. Ez nem terv, hanem bizonyítékgyűjtemény.

# DocGen UI-leltár — az app KERETE és a KÖZÖS elemek

Állapot: `C:\dev\munka\aumovio\docgen`, kiadás-verzió a `index.html` szerint `10.120`. Csak olvasás, a repóban semmi nem változott. A „?” azt jelzi: a kódból nem dönthető el, vagy nem futtattam.
Hivatkozás-formátum: `fájl:sor` a `docgen\` gyökeréhez képest.

---

## 1. Képernyő-szerkezet (keret + belépés)

```
BELÉPŐKÉPERNYŐ  (#login-overlay, z-index 9000, teljes képernyős overlay — index.html:130, css/login.css:6)
 ├─ „Adatmappa és fiókok betöltése…"  (login.js:35, app.js:303)
 └─ renderGate() döntési sorrend (login.js:93-99):
      1. pendingDir()   → „Az adatmappa hozzáférésre vár"  [Hozzáférés megadása] [Folytatás próba módban]   (login.js:113)
      2. !Auth.loaded() → „Az adatmappa még nincs beállítva" [Adatmappa kiválasztása] [Mégis ez: új, üres adatmappa] [Folytatás próba módban]  (login.js:175)
      3. Auth.isEmpty() → „Első indulás — az első admin létrehozása" (név + PIN + PIN újra)  (login.js:235)
      4. egyébként      → „Válassz fiókot a belépéshez": fiókkártyák + PIN + [Belépés]  (login.js:287)
   Kapu előtt kihagyja a képernyőt: próba mód (login.js:72) VAGY érvényes sessionStorage-munkamenet, ha nincs függő mappa (login.js:79)

APP-KERET  (index.html:53-126)
 ├─ FEJLÉC (index.html:56-83): logó+„Dokumentumkezelő" │ morzsamenü │ verzió │ csengő │ mentés-állapot │ név · szint │ [Megnézem úgy, mint…] │ [Kilépés]
 ├─ PRÓBA-SÁV  #proba-bar   (index.html:85, app.js:211-217)   — amber, csak próba módban
 ├─ NÉZET-SÁV  #viewas-bar  (index.html:86, app.js:224-235)   — lila, csak „Megnézem úgy…" alatt
 ├─ FÜLSOR (index.html:89-117): Dokumentumok · Nyilvántartás · Ügyek · Beállítások · Ügyállás · Hosszabbítások (a láthatóságot visibleTabs() szabja: app.js:23-34)
 ├─ 6 fül-tartalom (index.html:120-125)
 └─ KÖZÖS RÉTEGEK a body végén:  #toast-container (z 9999, tokens.css:207) · #dialog-overlay (z 1000, tokens.css:143) · ClientPicker-overlay (z 1000, vendor/client-picker.css:30)
```

Indítási sorrend (app.js:302-323): belépőképernyő azonnal → `RegistryModule.init` (adatmappa, fiókok) → `LoginModule.gate()` → a többi modul → `applyRole()` → `switchTab(last_tab)` → `HosszabbitasModule.indulaskor()` (olvasatlan tételnél **automatikusan megnyitja az Összesítő dialógust**, hosszabbitas-view.js:77-80).

Fül-láthatóság szintenként (roles.js:74-93 + app.js:12-34, a kódból levezetve):

| Szint | Látható fülek | Alt+1..4 hatása (TABS[0..3] = docgen, registry, cases, settings) |
|---|---|---|
| admin (összes jog) | mind a 6 | 1..4 jó; Alt+5/6 csak natív accesskey |
| ügyintéző | Dok., Nyilv., Ügyek, Beáll. (EH-elérhetőség), Hosszabbítások (5 fül) | 1..4 jó; a „Hosszabbítások” az 5. látható fül, de Alt+6 |
| HRBP | Nyilv., Ügyek, Beáll. (vezetői kapcsolatok), Hosszabbítások | Alt+1 → docgen nem látható → az első látható fülre (Nyilv.) ugrik; Alt+2 is Nyilv. |
| Vezető (`megtekinto`) | Ügyállás, Hosszabbítások | Alt+1, 2, 3, 4 **mind** az Ügyállásra ugrik (app.js:45 fallback) |

---

## 2. Elemtáblázat

Rövidítés: „SZ” = szakértő felület (`ui.expert`; csak az admin szintnek van meg a beépítettek közül, roles.js:76-93).

| # | Elem | Hely (fájl:sor) | Mire jó | Kapu | Egyszerű/Szakértő | Állapotai |
|---|---|---|---|---|---|---|
| 1 | Logó + „Dokumentumkezelő” | index.html:57-65 | márkajel; nem kattintható | — | azonos | — |
| 2 | Morzsamenü | index.html:66-68; app.js:131-149 | a Dokumentumok fül forrása és kijelölt személyek száma; a „N személy kijelölve” gombra kattintva a kiválasztó nyílik | nincs | azonos | „Nincs adat betöltve” (muted) · „Nyilvántartás (N személy) › M személy kijelölve”. Egyetlen hívó: docgen.js:1011; `onSourceClick` sehol nincs átadva → a forrás-gomb kattintható kinézetű, de nem csinál semmit |
| 3 | Verzió | index.html:70; app.js:155-161 | „v10.120”, tooltip: kiadás dátuma | nincs | azonos | üres, ha nincs `APP_VERZIO` |
| 4 | Csengő + számláló | index.html:72-75; hosszabbitas-view.js:62-75, 562-575 | az Összesítő (offline értesítések) megnyitása | `lathat()` (renewals.read/.own) VAGY `cases.write` (hosszabbitas-view.js:37, 566) | azonos | rejtett · nincs új (title: „Összesítő — nincs új tétel”) · N olvasatlan (szám-jelvény) · `is-erős` (nyugtázandó) |
| 5 | Mentés-állapot | index.html:76; app.js:165-195 | a három tároló (nyilvántartás, ügyek, átutalások) mentési állapota | nincs; próba módban rejtett (app.js:172) | azonos | kezdetben rejtett (az első eseményig) · „Mentés…” · „Mentve ✓ HH:MM” (title: „Minden módosítás a közös fájlban van.”) · „⚠ A mentés nem sikerült” (piros-rózsaszín; részletek és teendő CSAK a title-ben) |
| 6 | Felhasználónév · szint | index.html:77; app.js:202-209 | ki van belépve, melyik szinten | nincs | azonos | „próba mód” · „Név · Szint” (a valódi szint, nézet közben is) |
| 7 | Megnézem úgy, mint… | index.html:78-79; app.js:222-223, 259-296 | az admin kilépés nélkül más szint felületét nézi | `Auth.canViewAs()` = nem próba + valódi szint `ui.expert` (auth-service.js:487) | csak SZ | rejtett · látható; a dialógus 2 select (szint, „Kinek a dolgozóit” csak `.own` szintnél) |
| 8 | Kilépés | index.html:80-81; app.js:238-241; login.js:349-353 | munkamenet törlése + `location.reload()` | `Auth.currentRole()` (próba módban nincs) | azonos | rejtett · látható; megerősítés nincs |
| 9 | Próba-sáv | index.html:85; app.js:211-217 | amber sáv: „Próba mód — nincs beállított adatmappa: …” | `Auth.isProba()` | azonos | rejtett · látható |
| 10 | Nézet-sáv | index.html:86; app.js:224-235 | lila sáv + [Vissza a saját nézetemhez] | `Auth.viewingAs()` | csak SZ-ben érhető el | rejtett · látható |
| 11 | Fül: Dokumentumok | index.html:90-93 | iratgenerálás | `docgen.generate` | azonos | aktív · inaktív · rejtett; accesskey=1 |
| 12 | Fül: Nyilvántartás | index.html:94-97 | dolgozók | `registry.read` | azonos | accesskey=2 |
| 13 | Fül: Ügyek | index.html:98-101 | ügykövetés | `cases.read` | azonos | accesskey=3 |
| 14 | Fül: Beállítások | index.html:102-105 | séma, fiókok, EH, vezetők | `settings.schema` VAGY `settings.ehcontact` VAGY `leaders.manage` | azonos | accesskey=4 |
| 15 | Fül: Ügyállás | index.html:108-111 | a vezető saját ügyei | `cases.read.own` | azonos | accesskey=5; **ugyanaz az ikon, mint az Ügyek** (`#ic-tab-cases`, :109) |
| 16 | Fül: Hosszabbítások | index.html:113-116 | K2-döntések | `renewals.read` / `.own` | azonos | accesskey=6 |
| 17 | Toast | app.js:61-68; tokens.css:207-226 | rövid visszajelzés | nincs | azonos | `''` (sötét) · `success` (zöld) · `error` (piros) · `warn` (borostyán); 2,8 s, error 4 s; halmozódik jobb alul |
| 18 | Dialógus (`showDialog`/`closeDialog`) | app.js:99-114; tokens.css:143-186 | modális ablak: cím + törzs + lábléc, húzható cím, `resize:both` | nincs | azonos | `.hidden` · látható; mindig csak EGY (újraírja az `innerHTML`-t) |
| 19 | Háttér-kattintás zárás | app.js:116-123 | mousedown ÉS click a háttéren → `closeDialog()` | nincs | azonos | — |
| 20 | Belépő: állapot | login.js:35-39 | „Adatmappa és fiókok betöltése…” | nincs | — | — |
| 21 | Belépő: hozzáférés-kérés | login.js:113-155 | mentett mappa újra-engedélyezése | `pendingDir()` | — | gomb tiltva a kérés alatt · hiba: „A hozzáférés nem lett megadva.” |
| 22 | Belépő: nincs adatmappa | login.js:175-229 | mappa kiválasztása / próba mód | `!Auth.loaded()` | — | nincs FS-API → szöveg · üres mappa → hiba + „Mégis ez: új, üres adatmappa” gomb |
| 23 | Belépő: első indulás | login.js:235-284 | első admin létrehozása | `Auth.isEmpty()` | — | hibák: „Adj meg egy nevet.” / „A két PIN nem egyezik.” / PIN-szabály |
| 24 | Belépő: fiókválasztás + PIN | login.js:287-345 | belépés | fiókfájl betöltve, van fiók | — | PIN-mező és gomb tiltva fiókválasztásig · „Hibás PIN.” · „Válassz fiókot.” |
| 25 | Üres állapot | utils.js:26-28 | `bevEmptyState(msg)` | — | azonos | — |
| 26 | Dátummező | utils.js:45-83 | maszkolt szöveg + natív naptár | — | azonos | — |
| 27 | Vágólapra másolás | utils.js:85-91 | `copyText` + toast | — | azonos | „✓ Vágólapra másolva” / „Nem sikerült a másolás” |
| 28 | Fájlválasztó | utils.js:4 | `pickFile(accept)` | — | azonos | — |
| 29 | Naplózó | logger.js | nem ír a felületre (nincs `toast`/`document` hívás) | — | — | — |
| 30 | ClientPicker (modal és `inline`) | vendor/client-picker.js:1-43, 835-969 | közös szűrhető, többszörösen kijelölhető táblázat; használja: docgen.js:1525, bulk-case.js:425, leaders-ui.js:136 (modal); allapot.js:149, hosszabbitas-view.js:260, registry-view.js:533 (inline) | nincs | azonos | lásd lent |

**ClientPicker — mit tud** (client-picker.js): keresés mindenben (Ctrl+F) · oszlop-választó · mentett Nézetek (`storageKey`, fiókonként: `ns@fiók`) · oszloponkénti szűrők + „Szűrők törlése” · „Csak kijelölt” · súgó-gomb „Billentyűparancsok” · Ctrl+A (összes szűrt), Ctrl+I (invertálás), Szóköz (váltás), ↑/↓ (kurzor), Shift+↑/↓ (kijelöl) · modalban Esc = Mégse, Enter = Kiválasztás (:843-875) · `onRowOpen` dupla kattintásra · lábléc-statisztika · a modal `role="dialog" aria-modal="true"` (:925), `Bezárás (Esc)` title (:900) · inline módban a billentyűk csak akkor aktívak, ha a fókusz benne van (:838-842). Nincs `aria-labelledby`, nincs fókuszcsapda (? nem vizsgáltam a `mount()`-ot).

---

## 3. Grep-gyűjtések

### 3.1 `showDialog(` hívások

63 valódi hívás (a nyers találat 65; ebből 2 a `DocgenMissingLog.showDialog()` delegálás: bulk-case.js:405, case-docs.js:389). A „Mégse/Esc” oszlop: **Esc egyiknél sem zár** (a `app.js`-ben nincs Escape-kezelő; egyetlen kivétel a settings-view.js:595 `promptDialog`, ami nem `showDialog` címke szerint külön listázott, 581-es sor). „Mégse” = van Mégse/Később/Most nem gomb. „Veszélyes” = visszafordíthatatlan vagy tömeges írás/törlés.

| fájl:sor | cím | Mégse | fő gomb felirata | veszélyes |
|---|---|---|---|---|
| js/app.js:267 | Megnézem úgy, mint… | nincs (csak „Saját nézetem”) | Megnézem | nem |
| js/modules/allapot.js:237 | {dolgozó} — {ügytípus} | nincs (Bezárás) | Bezárás | nem |
| js/modules/cases/bulk-case.js:449 | Összesítő — N dolgozó | Mégse | Jóváhagyom és rögzítem | igen (tömeges írás) |
| js/modules/cases/bulk-case.js:554 | Ügytípus-sablonok | Mégse | Mentés / Sablonmappa engedélyezése | nem |
| js/modules/cases/case-docs.js:149 | Iratok elkészítése / Iratok a kijelölt ügyekhez | Bezárás | Iratok elkészítése | nem |
| js/modules/cases/case-form.js:40 | Ügy adatai / Új ügy | Mégse (:106) | (Mentés, ? nem olvastam végig) | nem |
| js/modules/cases/case-form.js:206 | Státusz rögzítése — {ügy} | Mégse | Rögzítés | közepes |
| js/modules/cases/case-form.js:309 | Engedélyezve — a teendők | nincs | Rendben | nem |
| js/modules/cases/case-form.js:341 | Megérkezett az okmány — sorozatszám | Később | Rögzítés | nem |
| js/modules/cases/case-form.js:402 | Következő meghosszabbítás előjegyzése | Most nem | Előjegyzem | nem |
| js/modules/cases/case-form.js:469 | SAP-táblázat a back office-nak | Mégse | Táblázat mentése | nem |
| js/modules/cases/case-form.js:537 | Bejegyzés javítása | Mégse | Mentés | közepes |
| js/modules/cases/case-form.js:621 | Engedélytípus pótlása — N ügy | Mégse | Mentés | közepes |
| js/modules/cases/cases-view.js:765 | Ügy végleges törlése | Mégse | Végleges törlés (btn-danger) | **igen** |
| js/modules/cases/cases-view.js:818 | Tömeges ügyek törlése | Mégse | Végleges törlés (N ügy) (btn-danger) | **igen** |
| js/modules/cases/cases-view.js:896 | Új ügy | Mégse | (csempék) | nem |
| js/modules/cases/transfers-view.js:256 | Tétel törlése | Mégse | Törlés (**btn-primary**) | **igen** |
| js/modules/cases/transfers-view.js:274 | Köteg törlése | Mégse | Törlés (**btn-primary**) | **igen** (kifizetett köteg is) |
| js/modules/cases/transfers-view.js:296 | Kifizetettnek jelölés | Mégse | Rögzítés | közepes |
| js/modules/cases/transfers-view.js:339 | Ügy hozzáadása a köteghez | Mégse | Hozzáadás | nem |
| js/modules/cases/transfers-view.js:386 | Napló — {köteg} | nincs (Bezárás) | Bezárás | nem |
| js/modules/cases/transfers-view.js:445 | (cím paraméter) — `megerosit()` | Mégse | Folytatom | változó |
| js/modules/docgen/groups.js:33 | Sablon-csoportok — {fiók} | Mégse | Mentés | nem (bent „Törlés” danger, azonnali a dialóguson belül, :50) |
| js/modules/docgen/merge.js:386 | PDF összefűzés — elnevezési minta | Mégse | Mentés / Visszaállítás alapértelmezettre | nem |
| js/modules/docgen/missing-log.js:207 | Hiányzó adatok naplója | nincs (Bezárás) | Napló törlése (btn-danger, **megerősítés nélkül**, :260-267) / Bezárás | **igen** |
| js/modules/docgen/naming.js:64 | Generált dokumentum elnevezése — {sablon} | Mégse | Mentés: globálisan / Mentés: fiókszintűen | közepes (globális hatás) |
| js/modules/docgen.js:1038 | Másik sablonmappa választása | Mégse | Igen, váltok | közepes |
| js/modules/docgen.js:1344 | Melyik dolgozói mappába? | **nincs** (csak „Kihagyás”) | mappa-gombok / Kihagyás — ez az irat ne készüljön el | nem |
| js/modules/docgen.js:1413 | ⚠ Ez nem a 09_OIF_kerelmek mappának tűnik | nincs | Értem | nem |
| js/modules/docgen.js:1437 | Másik kimenet mappa választása | Mégse | Igen, váltok | közepes |
| js/modules/docgen.js:1696 | Generálás előnézete | Mégse | ▶ Generálás indítása (N fájl) | közepes (fájlokat ír) |
| js/modules/docgen.js:2262 | Generálási hibák | nincs (Bezárás) | Bezárás | nem |
| js/modules/hosszabbitas-view.js:422 | Döntés a hosszabbításról / Döntés módosítása | Mégse | Rögzítés | **igen** (jogi/ügyintézési döntés) |
| js/modules/hosszabbitas-view.js:478 | Jegyzet | Mégse | Mentés | nem |
| js/modules/hosszabbitas-view.js:517 | Előzmény — {dolgozó} | nincs (Bezárás) | Döntés… / Jegyzet… | nem |
| js/modules/hosszabbitas-view.js:588 | Összesítő | nincs (Bezárás) | Mind olvasott / Bezárás | nem |
| js/modules/leaders-ui.js:66 | Helyettesítés — {fiók} | Mégse | Mentés | közepes |
| js/modules/leaders-ui.js:162 | Átvétel másik vezetőtől | Mégse | Átvétel | közepes (tömeges) |
| js/modules/registry/bulk-edit.js:122 | Tömeges szerkesztés — N dolgozó | Mégse | Mi fog változni? — összesítő… | nem (előkészítő) |
| js/modules/registry/bulk-edit.js:192 | Összesítő — N dolgozó | ‹ Vissza | Jóváhagyom és rögzítem | **igen** |
| js/modules/registry/bulk-edit.js:234 | A tömeges szerkesztés részben sikerült | nincs | Rendben | nem |
| js/modules/registry/employee-form.js:37 | Munkavállaló szerkesztése / Új munkavállaló / Hiányzó adatok pótlása | Mégse (vagy `cancelLabel`) | Mentés | közepes |
| js/modules/registry/employee-history.js:100 | Előzmények — {név} | nincs (Bezárás) | Bezárás | nem |
| js/modules/registry/employee-history.js:143 | Legutóbbi változások | nincs (Bezárás) | Bezárás | nem |
| js/modules/registry/employee-summary.js:50 | Dolgozói adatlap | nincs (Bezárás) | Szerkesztés / Előzmények | nem |
| js/modules/registry/registry-view.js:252 | ⚠ A mentés elmaradt — valaki más közben írt | Később | Újratöltés (`location.reload()`) | **igen** (a képernyőn lévő módosítás elvész) |
| js/modules/registry/registry-view.js:704 | Közvetlen vezető | Mégse | Beállítás | közepes (tömeges) |
| js/modules/registry/registry-view.js:766 | Kilépettnek jelölés | Mégse | Kilépettnek jelölés | közepes |
| js/modules/registry/registry-view.js:842 | Bejelentési kötelezettség | nincs | Bejelentési ügy megnyitása (N) / Rendben | nem |
| js/modules/registry/registry-view.js:904 | Végleges törlés | Mégse | Végleges törlés (btn-danger) | **igen** |
| js/modules/registry/registry-view.js:1049 | Visszaállítás mentésből (nincs mentés) | nincs (Bezárás) | Bezárás | nem |
| js/modules/registry/registry-view.js:1071 | Visszaállítás mentésből | Mégse | Visszaállítás (btn-primary) | **igen** (az utána rögzített változások eltűnnek) |
| js/modules/registry/xlsx-io.js:121 | Import előnézete | Mégse | Import végrehajtása | **igen** |
| js/modules/registry/xlsx-io.js:256 | Frissítés törzsszám alapján — előnézet | Mégse | Kijelöltek rögzítése | **igen** |
| js/modules/registry/xlsx-io.js:330 | A frissítés részben sikerült | nincs | Rendben | nem |
| js/modules/settings/settings-view.js:458 | Fiók törlése | Mégse | Törlés (btn-danger) | **igen** |
| js/modules/settings/settings-view.js:490 | (cím) — `megerosit()` | Mégse | (paraméter) | változó |
| js/modules/settings/settings-view.js:581 | (címke) — `promptDialog` | Mégse (**Esc is zár**, :595) | Mentés | közepes (PIN-csere) |
| js/modules/settings/settings-view.js:882 | Hiányzó szótári párok — N érték | nincs | Másolás vágólapra / Bezárás | nem |
| js/modules/settings/settings-view.js:1033 | Új mező / Mező szerkesztése | Mégse (:1105) | Mentés; Törlés (btn-danger, :1104) | közepes |
| js/modules/settings/settings-view.js:1297 | Mező törlése | Mégse | Törlés (btn-danger) | **igen** |
| js/modules/settings/settings-view.js:1344 | Séma összevetése | nincs (Bezárás) | Bezárás | nem |
| js/modules/settings/settings-view.js:1405 | Séma összevetése adatbekérővel | Mégse | Kijelöltek alkalmazása | **igen** |

Összesítés: 63 dialógus, ebből **Mégse/Később/Most nem gombbal 42, csak Bezárás/Rendben/Értem/Kihagyás gombbal 21**; **Esc-kel zárható 0** (a `promptDialog` kivételével, ami külön függvény); `btn-danger`-es végrehajtó gomb 8 helyen (cases-view.js:789, 839; docgen/groups.js:50; missing-log.js:238; registry-view.js:924; settings-view.js:466, 1104, 1310); a ~17 „veszélyes” dialógusból danger-stílusú fő gombbal 6.

### 3.2 Megerősítő függvények és visszavonás

| Megoldás | Hely | Megjegyzés |
|---|---|---|
| `megerosit(cim, torzs)` → Promise | transfers-view.js:443-452 (hívja: :415) | Folytatom / Mégse; háttér-kattintásra a Promise **nem oldódik fel** |
| `megerosit(cim, torzs, gomb, onOk, onCancel)` | settings-view.js:489-500 (hívják: :417, :439) | Mégse / {gomb}; Mégse esetén `onCancel` |
| `promptDialog(címke, érték, onOk)` | settings-view.js:579-595 | az egyetlen, ami Esc-re és Enterre is reagál |
| saját `showDialog` + `onclick="closeDialog()"` | cases-view.js:765, 818; registry-view.js:904; transfers-view.js:256, 274, 296; settings-view.js:458 stb. | megerősítés ≥ 4 külön megvalósításban |
| `kerdezDolgozoMappa()` (Promise) | docgen.js:1339-1366 | háttér-kattintásra `resolve` nélkül bezárul |
| Kétlépéses „Mi fog változni? — összesítő…” → „Jóváhagyom és rögzítem” | bulk-edit.js:122/192; bulk-case.js:449 | előnézet + jóváhagyás minta |
| Előnézet végrehajtás előtt | xlsx-io.js:121, 256; docgen.js:1696 | |
| **Undo/Visszavonás** | **nincs** toast-akció, nincs `undo` kód | visszafordítás csak: „Visszaállítás mentésből” (registry-view.js:391, 1032-1100; a visszaállítás előtt mentés készül) · „Visszavétel” (kilépett, registry-view.js:583) · „Mégis hosszabbítjuk” (:585) · „A köteg visszanyitva” (transfers-view.js:217) · törléskor a `data/backup/` mappára hivatkozó szöveg (cases-view.js:835, registry-view.js:919) |
| Megerősítés NÉLKÜL végrehajtott | missing-log.js:262-267 „Napló törlése” (admin); Kilépés (login.js:349-353); docgen/groups.js:50 „Törlés” (csak a dialóguson belül, Mentésig nem végleges) | |

### 3.3 `toast(` hívások fájlonként

197 hívás összesen (a `window.toast` definíció nélkül). A típus a hívás sorából/3 soros ablakból olvasva; „típus nélküli” = nincs 2. paraméter vagy változó/ternary (? nem mind dönthető el). **A figyelmeztetés típusa `'warn'`** (tokens.css:225), nem `'warning'`.

| fájl | error | success | warn | típus nélküli/? | össz. |
|---|---|---|---|---|---|
| app.js | 1 | 0 | 0 | 0 | 1 |
| utils.js | 2 | 1 | 0 | 0 | 3 |
| allapot.js | 3 | 1 | 0 | 0 | 4 |
| cases/bulk-case.js | 5 | 0 | 2 | 2 | 9 |
| cases/case-docs.js | 3 | 1 | 3 | 1 | 8 |
| cases/case-eh.js | 2 | 2 | 0 | 0 | 4 |
| cases/case-form.js | 10 | 8 | 4 | 0 | 22 |
| cases/cases-view.js | 7 | 5 | 1 | 0 | 13 |
| cases/transfers-view.js | 2 | 4 | 1 | 3 | 10 |
| docgen/groups.js | 0 | 1 | 0 | 0 | 1 |
| docgen/merge.js | 3 | 3 | 4 | 2 | 12 |
| docgen/missing-log.js | 1 | 1 | 0 | 1 | 3 |
| docgen/naming.js | 0 | 1 | 1 | 0 | 2 |
| docgen.js | 5 | 6 | 8 | 0 | 19 |
| hosszabbitas-view.js | 10 | 6 | 1 | 0 | 17 |
| leaders-ui.js | 2 | 2 | 1 | 1 | 6 |
| registry/bulk-edit.js | 1 | 1 | 0 | 0 | 2 |
| registry/employee-form.js | 0 | 1 | 0 | 0 | 1 |
| registry/employee-summary.js | 1 | 0 | 0 | 0 | 1 |
| registry/registry-view.js | 15 | 8 | 5 | 1 | 29 |
| registry/xlsx-io.js | 9 | 4 | 0 | 0 | 13 |
| settings/settings-view.js | 7 | 7 | 2 | 1 | 17 |
| **összesen** | **89** | **63** | **33** | **12** | **197** |

(`login.js`, `logger.js`, `case-timeline.js`, `docgen/celmappa.js`, `pdf-chain.js`, `naming.js` kivételével a services/schema mappák nem hívnak `toast`-ot.)

Jellemző szövegek (15):

| szöveg | típus | fájl:sor |
|---|---|---|
| `✓ Ügy mentve` / `✓ Ügy megnyitva` | success | cases/case-form.js:188 |
| `✓ Státusz rögzítve` | success | cases/case-form.js:291 |
| `✓ Hosszabbítási adata mentve` (`✓ N dolgozó hosszabbítási adata mentve`) | success | cases/case-docs.js:464 |
| `✓ Nyugtázva` | success | hosszabbitas-view.js:535 |
| `✓ Vágólapra másolva` | success | utils.js:86 |
| `✓ Mentve, és visszaolvasva a nyilvántartásból` (hiba esetén: `⚠ A módosítás NEM került a tárolóba — ellenőrizd az adatmappát!`, error) | success/error | docgen/missing-log.js:128-129 |
| `✓ N csomag összefűzve — M PDF hiányzott` | **warn** (✓-vel!) | docgen/merge.js:523 |
| `N fájl kapott (n) suffix-et név-ütközés miatt` | warn | docgen.js:2331 |
| `Nincs kiválasztott ügyfél` / `Nincs kiválasztott sablon` / `Nincs sablonmappa beállítva` | warn | docgen.js:2142-2144 |
| `A minta nem lehet üres — adj meg legalább 1 tokent vagy szöveget` | warn | docgen/naming.js:169 |
| `Tétel törölve` / `Köteg törölve` | típus nélküli | cases/transfers-view.js:268, 289 |
| `A mentés nem sikerült: {üzenet}` | error | registry/registry-view.js:265 (`kezel`, a `hookSaveErrors` ága) |
| `A hozzáférés nem lett megadva.` | error | registry/registry-view.js:1109 |
| `A séma még nem töltődött be.` | error | settings/settings-view.js:809, 854, 1330 |
| `Az Új belépés még nincs megadva: a SAP-táblázat párbeszédében add meg — …` | típus nélküli | cases/cases-view.js:884 |

### 3.4 `title=` — a tooltipre épülő súgás

- `title=` attribútum a `js/` mappában: **119 sor, 23 fájlban** (legtöbb: cases-view.js 26, docgen.js 22, registry-view.js 10, settings-view.js 10, case-eh.js 7, employee-form.js 6, case-timeline.js 5); `index.html`: 3 (csengő, Megnézem úgy, Kilépés), a fülgomboknak nincs.
- Mellette beágyazott szöveges súgó: `ef-hint` 32, `bk-hint` 22, `login-note` 9, `sv-warn-list` 5 előfordulás (a js-ben).
- A tooltip-tartalom három fajtája: (a) gomb magyarázata („Egy kijelölt ügy idővonala”, allapot.js:206), (b) billentyű-súgó (case-eh.js:179: „Tab: következő másolható mező · Enter: másol és továbblép · F2: szerkesztés · Esc: elvet”), (c) hosszú teendő-szöveg (docgen/merge.js:107: „Csak akkor működik, ha egyszer lefuttattad a tools/telepit-protokoll.vbs fájlt, és a kimeneti mappában már jártál a PDF-keszites.vbs-sel.”).
- A mentés-hiba részletei és a teendő csak tooltipben van (app.js:176-177).
- Aria: a teljes `js/` + `index.html` összesen 12 `aria-hidden`, 3 `aria-pressed`, 3 `aria-label`; `role=` csak a ClientPicker modalban (client-picker.js:925).

### 3.5 `disabled` — indoklás nélküli tiltások

~45 hely, ahol a tiltás a sablonba van írva (a `.disabled = true` „fut a művelet” jellegű átmeneti tiltásokat nem számoltam). Becslés a kódolvasásból (+/- néhány):

| Csoport | db | Minta |
|---|---|---|
| **Tényleges indoklás a tiltott állapotban** | 4 | hosszabbitas-view.js:293-294 (title: „Jelölj ki egy dolgozót, akiről dönthetsz” ha tiltott) · cases-view.js:905 („Ehhez az ügyek és a nyilvántartás írása is kell.”) · settings-view.js:548 („A „Közvetlen vezető” mezőt a mostani szinttel nem írhatod.”) · case-form.js:458 („Ebből az ügyből nyitottad”) |
| **Csak a művelet leírása a title-ben** (nem az ok) | ~12 | registry-view.js:574-592 (Összesítő, Előzmények, Szerkesztés „Egy kijelölt…”, Tömeges szerkesztés, Nem hosszabbítjuk, Közvetlen vezető, Törlés — az `egy`/`n` feltétel az ok, de nem szerepel) · cases-view.js:447 („A kijelölt ügyek iratai…”), :637, :641 (‹ ›) · allapot.js:205 |
| **Semmi magyarázat** | ~29 | allapot.js:209, hosszabbitas-view.js:296, 299 („Kijelölés törlése”, „Előzmény”) · bulk-case.js:246 (csak a lépés-kártya halvány állapota), :332 („Iratok elkészítése (N fájl)” — négy különböző feltétel: nincs fájl, hiányzik a mappa, fut) · case-docs.js:154, :267, :290 (Iratok elkészítése tiltva hiányos adatnál, FS-API/kimeneti mappa nélkül — a hiányt a lista mutatja, de a gomb mellett nincs szöveg) · case-eh.js:151 · transfers-view.js:108, 111 („PDF”, „Kifizetettnek jelöl” üres kötegnél) · transfers-view.js:348 (a már másik kötegben lévő ügy pipája) · bulk-edit.js:151, 218 · xlsx-io.js:247, 291 · hosszabbitas-view.js:437 (az előző döntés rádiógombja) · login.js:306-307 (PIN-mező és Belépés fiókválasztásig — a fejléc szövege „Válassz fiókot a belépéshez” utal rá) · registry-view.js:582, 591, 594 |
| Globális útmutató a tiltás helyett | 3 | registry-view.js:572 („Jelölj ki sorokat a művelethez”) · allapot.js:203 / hosszabbitas-view.js:291 („Kijelölés nélkül a lista (szűrt) egésze megy ki”) |

---

## 4. Szövegek szakszóval / emojival

| szöveg | fájl:sor |
|---|---|
| `⚠ A mentés nem sikerült` (fejléc) | app.js:175 |
| `Mentve ✓ HH:MM` (fejléc) | app.js:182 |
| `A generált iratok „proba" jelzést kapnak.` (vegyes idézőjel, ékezetmentes szó) | app.js:216 |
| `Hozzáférés megadása` / `A böngésző a hozzáférést minden indulásnál újra kéri` (a „mappa-handle” fogalom körülírva, jó) | login.js:115-120 |
| `Mégis ez: új, üres adatmappa` | login.js:190 |
| `A PIN nem titkosít semmit: … A fájlok védelme a megosztott meghajtó jogosultságain áll.` | login.js:259-262 |
| `⚠ Ez nem a 09_OIF_kerelmek mappának tűnik` | docgen.js:1414 |
| `🔒 Sablonmappa (hozzáférés szükséges)` / `🔒 Kimeneti mappa (hozzáférés szükséges)` | docgen.js:196, 1492 |
| `📁 {mappa}` (több helyen) | docgen.js:1342, 1675; bulk-case.js:323; case-docs.js:360 |
| `▶ Generálás indítása (N fájl)` | docgen.js:1696 |
| `N fájl kapott (n) suffix-et név-ütközés miatt` | docgen.js:2331 |
| `adj meg legalább 1 tokent vagy szöveget` | docgen/naming.js:169 |
| `Ha nem történik semmi, futtasd egyszer a tools/telepit-protokoll.vbs fájlt` | docgen/merge.js:152 |
| `Csak akkor működik, ha egyszer lefuttattad a tools/telepit-protokoll.vbs … PDF-keszites.vbs-sel.` | docgen/merge.js:107 |
| `A módosítás NEM került a tárolóba — ellenőrizd az adatmappát!` | docgen/missing-log.js:128 |
| `A törlés a data/backup/ mappából állítható vissza, ha adatmappát használsz.` | cases-view.js:784, 835; registry-view.js:919 |
| `⚠ Visszaolvasáskor eltérés — ezek NEM kerültek a …` | bulk-case.js:285; bulk-edit.js:239 |
| `✓ N dolgozó adata mentve, és visszaolvasva a nyilvántartásból.` | bulk-case.js:280; bulk-edit.js:231 |
| `SAP-táblázat a back office-nak` / `Az Új belépés még nincs megadva: a SAP-táblázat párbeszédében…` | case-form.js:470; cases-view.js:884 |
| `⚠ A mentés elmaradt — valaki más közben írt` | registry-view.js:253 |
| `A séma még nem töltődött be.` / `N ellentmondás a szótárban` / `Hiányzó szótári párok` / `séma v…` | settings-view.js:809, 841, 883, 924 |
| `Szint` / `Kinek a dolgozóit` / `Pontosan azt látod, amit ez a szint.` | app.js:270-277 |
| `✓ ` előtag ≥ 45 success-toastban és a `✓ Kész`, `✔ Hosszabbít` / `✖` a döntésnél | cases/case-form.js:188-652; hosszabbitas-view.js:121, 438 |
| `✓ … PDF hiányzott` a **warn** toastban | docgen/merge.js:523 |
| `⚠ ` a legördülő opcióban és a dialógus címében | employee-form.js:193; docgen.js:1414; registry-view.js:253 |
| `▶ / ▼` szövegkarakterként (lenyitó) | docgen.js:2316; docgen/groups.js:45 |
| `Kilépés — a lap újratöltődik` (title) | index.html:81 |

---

## 5. Megfigyelések (javaslat nélkül; súly szerint)

**Súlyos**

1. **Esc nem zárja a dialógusokat.** A 63 `showDialog` egyikét sem; az `app.js` csak Alt-billentyűt figyel (app.js:54-58), a háttér-kattintás az egyetlen billentyűmentes-zárás (:116-123). Egyetlen helyi kivétel a `promptDialog` (settings-view.js:594-595). A ClientPicker modal viszont zár Esc-re (client-picker.js:843) → az app két modális mintája eltérően viselkedik.
2. **Háttér-kattintásra két Promise-alapú dialógus „lóg”.** `kerdezDolgozoMappa` (docgen.js:1339-1366: csak „Kihagyás” van, a háttér-kattintás `closeDialog()`-ot hív `resolve` nélkül) és a transfers-view `megerosit` (:443-452). A hívó `await`-je ezután soha nem tér vissza (a generálás / a művelet ? ilyenkor megáll vagy várakozik — futtatva nem próbáltam).
3. **Háttér-kattintás adatvesztés-veszély:** űrlap-dialógusok (Munkavállaló szerkesztése, Ügy adatai, Döntés, Tömeges összesítők, Import előnézet) egyetlen véletlen kattintással bezárulnak, módosítás-figyelés vagy „Biztosan eldobod?” nincs. A mousedown+click védelem csak a szövegkijelölés-húzást szűri (app.js:116-123).
4. **A kilépés és a lapbezárás elveszítheti a függő mentést.** A mentés 800 ms késleltetésű (employee-repo.js:327-333); a Kilépés azonnal `location.reload()` (login.js:349-353), megerősítés és mentés-megvárás nélkül; `beforeunload`/`pagehide` kezelő a teljes `js/`-ben nincs. A fejléc „Mentés…” állapota ezt jelzi, de a Kilépés nem veszi figyelembe.
5. **Alt+1..4 nem követi a látható fülsorrendet.** Fix `TABS[idx]` (app.js:54-58); a Vezető szintnél Alt+1..4 mind az Ügyállásra, HRBP-nél Alt+1 és Alt+2 is a Nyilvántartásra visz; az Alt+5/6 csak a natív `accesskey`. A fülgomb „(Alt+N)” felirata csak `:focus-visible` alatt látszik (css/app.css:795-803), egérrel nem felfedezhető.
6. **Alt+szám ütközhet a magyar AltGr-gépeléssel (?).** A kezelő csak `e.altKey`-t néz, `ctrlKey`-t nem (app.js:55-57); Windowson az AltGr `ctrl+alt`-ként érkezik, és a magyar kiosztásban az AltGr+1/2/3/4 jelek (~ ˇ ^ ˘) — `preventDefault` miatt a karakter nem íródik be, és fület vált. Nem próbáltam; a kódból ez következik.
7. **Nincs Visszavonás sehol.** A toast csak szöveg (`textContent`, app.js:65), nincs benne gomb; a végleges törlések (ügy, dolgozó, köteg, fiók, mező) megerősítés után visszafordíthatatlanok az app felületén; a javítás a `data/backup/` mappa kézi kezelése vagy „Visszaállítás mentésből” (az összes változást egyszerre visszaviszi).
8. **„Napló törlése” megerősítés nélkül** (admin, btn-danger): `Settings.set(MISSING_LOG_KEY, [])` azonnal (docgen/missing-log.js:260-267).
9. **A dialógus nem kezel fókuszt.** `showDialog` nem fókuszál bele, nem rejti/`inert`-eli a hátteret, nem ad vissza fókuszt zárásnál; nincs `role="dialog"`/`aria-modal`/`aria-labelledby` (app.js:99-110; a teljes js-ben 0 `role=`); Tab a háttérbe lép. Képernyőolvasóval és billentyűzettel használhatatlan; a ClientPicker modal részben jobb (`role="dialog" aria-modal`, client-picker.js:925).
10. **A toast nem `aria-live`**, a hibák is 4 s után eltűnnek, a figyelmeztetések és sikerek 2,8 s után (app.js:67); nincs szünet hover-re, nincs bezáró gomb, halmozódik. Hosszú, tartalmas szövegek is így tűnnek el (docgen/merge.js:523 „… M PDF hiányzott”, docgen.js:2331, cases-view.js:884 „Az Új belépés még nincs megadva: …”), és a `A mentés nem sikerült: …` (registry-view.js:265) is.

**Közepes**

11. **Veszélyes gombok stílusa következetlen:** a törlések 6/17 helyen kapnak `btn-danger`-t; a transfers-view „Tétel törlése” és „Köteg törlése” `btn-primary`, ráadásul a „Törlés” gomb ELŐL, a „Mégse” hátul (transfers-view.js:262-263, 282-283); a „Visszaállítás mentésből” (az utána rögzítettek eltűnnek) is `btn-primary` (registry-view.js:1085-1086).
12. **Két ellentétes gombsorrend:** Mégse | fő gomb (cases-view.js:789, registry-view.js:923, settings-view.js:465-466, case-form.js, bulk-case.js) és fő | Mégse (transfers-view.js:262-263, 309-310, 357-358, 447-448; docgen.js:1038, 1437 „Igen, váltok / Mégse”; hosszabbitas-view.js:422, 478; docgen/naming.js:64; docgen/merge.js:386).
13. **A megerősítés ≥ 4 külön megvalósításban** (settings `megerosit`, transfers `megerosit`, saját `showDialog`+`onclick`, `promptDialog`), eltérő feliratokkal („Törlés”, „Végleges törlés”, „Folytatom”, „Igen, váltok”), a lehető legsúlyosabb törlésnél sincs beírás-alapú megerősítés (pl. N ügy tömeges törlése: csak „Végleges törlés (N ügy)” gomb, cases-view.js:839).
14. **Napi belépés = 4 kattintás + PIN-gépelés** új böngészőmunkamenetben: [Hozzáférés megadása] (login.js:122) → a Chrome saját engedély-promptja (? böngészőfüggő) → fiókkártya (login.js:313-323) → PIN → Enter/[Belépés] (:343-344). Nincs „utoljára használt fiók” (a teljes js-ben 0 találat `last_user`-re), a PIN-mező tiltott a fiókválasztásig (login.js:306).
15. **Újratöltés = újra-belépés (?):** a gate az előzetes `restoreSession()` csak akkor engedi át, ha nincs függő mappa-engedély (login.js:79); ha van, a hozzáférés-megadás után `renderGate()` a fiókválasztást adja (login.js:148, 95-98) a már meglévő munkamenet ellenére. Futtatva nem próbáltam.
16. **A „Folytatás próba módban” egyenrangú gomb** az engedélykérés mellett (login.js:132-134, 197-199): az egy kattintásra elérhető próba mód a közös adat nélküli munkát jelenti; a következmény a gomb fölötti 11,5 px-es szürke szövegben áll (login.css:44-49). A próba-sáv a belépés után látszik (app.js:211-217).
17. **A morzsamenü csak a Dokumentumok-fül állapotát tükrözi, mindenhol:** egyetlen hívója a docgen.js:1011; fülváltáskor nem frissül; a forrás-gomb (`#hbc-source-btn`) kattintható kinézetű, de az `onSourceClick` sehol nincs átadva (app.js:136, 146).
18. **Szakértő/egyszerű mód gyakorlatilag egyetlen kártyára és két feltételre korlátozódik:** `expert-only` osztály 1 elemen (docgen.js:587), `Auth.can('ui.expert')` 2 helyen (bulk-case.js:354; docgen.js:2243); `ui.expert` jog csak az admin szintnek van meg (roles.js:76-93); nincs felhasználói kapcsoló. A „Megnézem úgy, mint…” is ehhez kötött (auth-service.js:487), így az ügyintéző és a HRBP nem tudja megnézni a vezetői nézetet.
19. **Letiltott gombok ~29 helyen magyarázat nélkül**, ~12 helyen a title csak a művelet leírása (3.5). A „Iratok elkészítése” gombnak négy különböző tiltási feltétele van egyetlen indoklás nélkül (bulk-case.js:332, case-docs.js:290).
20. **Az Összesítő dialógus magától megnyílik a belépés után** olvasatlan tételnél (hosszabbitas-view.js:77-80), Esc nélkül; a „Mind olvasott” gomb a lábléc elején, a „Bezárás” a végén áll (:588).
21. **Az Ügyek és az Ügyállás fül ugyanazt az ikont használja** (`#ic-tab-cases`, index.html:99, 109); az admin mindkettőt látja (a `cases.read.own` az admin összes-jog listájában benne van — ? nem futtattam); a HTML-komment szerint az Ügyállás „csak a megtekintő szint” felülete (index.html:106).
22. **A mentés-hiba részletei csak tooltipben** (app.js:176-177), kattintható elem nincs; a hiba-állapot visszavonásához új módosítás kell („A következő módosítás újra megpróbálja”).
23. **A mentés-ütközés dialógus** (registry-view.js:252-267) közli, hogy a módosítás csak a képernyőn van; az „Újratöltés” ezt el is dobja, a „Később” bezárja, és ezután csak a fejlécben marad ⚠.
24. **A dialógus mindig lecseréli az előzőt** (egyetlen `#dialog-overlay`, `innerHTML` felülírása, app.js:101-107): nincs verem; a „‹ Vissza” (bulk-edit.js:192) egy újranyitás. `closeDialog` csak elrejti, a régi tartalom a DOM-ban marad a következő nyitásig (app.js:112-114) — duplikált `id`-k lehetnek elméletileg.
25. **A ClientPicker és a dialógus overlay z-indexe azonos (1000):** ha picker nyitva van és közben `showDialog` hívódik, a sorrend a DOM-sorrendtől függ (a picker a `<body>` végére kerül, így feljebb) (? nem próbáltam).
26. **Ugyanaz a hiba kétszer:** a belépőn a `#lg-err` sor és a toast egyszerre mondja „A hozzáférés nem lett megadva.” (login.js:145 és registry-view.js:1109; a toast z-indexe 9999 > 9000).
27. **Belépő-űrlapok címke nélkül:** a név/PIN mezőknek csak `placeholder`-e van (login.js:243-251, 305); a hibasor nem `role="alert"`/`aria-live` (login.js:126, 188, 258, 309); az első indulás űrlapon Enter nem küld (csak `click` van, login.js:266-283).
28. **PIN: nincs próbálkozás-korlát, és nincs „elfelejtett PIN” útmutatás** a belépőn; a hibaszöveg „Hibás PIN.” (login.js:337); a PIN-csere admin dolga (settings-view.js:368, 449). A kód maga is jelzi: a PIN nem titkosít (login.js:259-262).
29. **A fülsor nem jelöl szemantikát:** nincs `role="tablist"`/`aria-selected`/`aria-current`, az aktív fül csak CSS-osztály (app.js:46); a csengő gomb neve csak `title` (index.html:72).
30. **Próba-sáv szövege:** `„proba"` — vegyes idézőjel és ékezet nélküli szó (app.js:216); a mentés-állapot próba módban rejtett (app.js:172), a „munka nem a közös adatra megy” viszont a sávból derül ki.

**Kisebb**

31. **A ✓ előtag redundáns** a zöld `success` háttér mellett (≥ 45 helyen), és a **warn** toastban ellentmond (docgen/merge.js:523 „✓ … PDF hiányzott”). Emoji/szimbólum 📁 🔒 ⚠ ▶ ✔ ✖ a felületi szövegekben; az ikonok nem a fülsor SVG-készletéből jönnek.
32. **Szakszó a felhasználói szövegben:** `suffix`, `tokent` (naming.js:169), `tároló`, `séma`, `szótár`, `data/backup/`, `.vbs`, `09_OIF_kerelmek`, „Visszaolvasáskor eltérés” — a 15-20 fős ügyintéző-kör egy része számára magyarázat nélkül (3. táblázat: 4. fejezet).
33. **A „Megnézem úgy, mint…” dialógusban nincs Mégse**, a másodlagos gomb felirata („Saját nézetem”, app.js:279) eltér a sávon lévőtől („Vissza a saját nézetemhez”, app.js:231); ha a kiválasztott szinten nincs fiók, az `(ezen a szinten nincs fiók)` opció üres értékkel mégis alkalmazható (app.js:289, 294) — a következmény (üres lista) ? nem próbáltam.
34. **A dialóguscím húzható, a doboz `resize:both`**, de a húzás nincs a képernyőre korlátozva (app.js:83-87); a cím `cursor:grab` csak a címen jelzi (tokens.css:172-179). Érintés nincs támogatva (csak mouse események).
35. **A mentés-állapot a „Mentve ✓” szövegben az utolsó állapotváltás idejét írja** (`new Date()` a rajzoláskor, app.js:182): bármelyik tároló állapotváltása frissíti, nem a konkrét mentés ideje (? ha két tároló vált egymás után, a két idő eltér az utolsó módosítástól); az elem az első eseményig üres/rejtett (index.html:76).
36. **Az elemtáblázatban a „verzió” csak tooltipben ad dátumot** (app.js:160), a lap `min-width: 920px` (css/app.css:16) — ennél keskenyebb ablakban vízszintes görgetés (? nem próbáltam).
37. **A fejléc „Kilépés” gombra a `title` figyelmeztet, hogy a lap újratöltődik**, de nem említi, hogy a függő mentést ez nem várja meg (index.html:81).
38. **A letiltott fiókválasztó-gomb a PIN-sor mellett** nincs jelölve, hogy a fiókot előbb ki kell választani; a „Válassz fiókot a belépéshez” cím és a kártyák ezt csak implicit mondják (login.js:293-309).
39. **A `bevEmptyState(message)` az üzenetet nyers HTML-ként illeszti be** (utils.js:27) — a hívóknak kell escape-elniük (nem UX-hiba, de szöveg-feldolgozási kockázat, ha felhasználói adat kerül bele).
40. **A `closeDialog` nem állítja le a nyitott `Promise`-okat** (lásd 2.), és nincs közös `dialog.close`-esemény, amire a hívók feliratkozhatnának.
