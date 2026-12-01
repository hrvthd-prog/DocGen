> **Melléklet a [TERV-ux-felulvizsgalat.md](../TERV-ux-felulvizsgalat.md)-hez** (2026-12-01, `v10.121`). Részletes leltár, amelyet
> egy segéd-ügynök (sonnet) készített a kód **olvasásával**; a fájl:sor hivatkozások a v10.120-as kódra
> vonatkoznak. A „?”-lel jelölt pontok nem ellenőrzöttek. A tervbe emelt fő állításokat a fő session
> böngészőben is igazolta — azok a terv 4. fejezetében „igazolva” jelzést kapnak. Ez nem terv, hanem bizonyítékgyűjtemény.

# UI-leltár — Dokumentumok fül (DocGen)

Állapot: csak olvasás, a repó nem módosult. Fájlhivatkozások a `C:\dev\munka\aumovio\docgen` alatt, rövidítve:
`D` = `js/modules/docgen.js`, `M` = `js/modules/docgen/merge.js`, `L` = `js/modules/docgen/missing-log.js`,
`N` = `js/modules/docgen/naming.js`, `G` = `js/modules/docgen/groups.js`, `C` = `js/modules/docgen/celmappa.js`,
`P` = `js/modules/docgen/pdf-chain.js`, `A` = `js/app.js`, `CP` = `vendor/client-picker.js`, `CSS` = `css/app.css`.
„?” = a kódból nem dönthető el.

---

## 1. Képernyő-szerkezet

A fül kétoszlopos: bal **oldalsáv** (`#dg-sidebar`, D:307) + jobb **munkaterület** (`#dg-workspace`, D:308). A munkaterület két módban van (D:459-462, `renderWorkspace`):

1. **Onboarding-nézet** (amíg a nyilvántartás üres VAGY nincs sablonmappa): 3 lépéses kártyasor (D:470-502).
2. **Teljes munkaterület** két oszloppal, köztük húzható elválasztóval (D:559): bal oszlop = **Sablonok** kártya; jobb oszlop fentről lefelé: **Mai nap**, **Összesítő**, **PDF összefűzés** (csak szakértői módban), **Generálás** (gomb, eredménykártya, hiányzó-mező panel, folyamatsáv).

Oldalsáv fentről: 1. Személyek, 2. Sablonok, 3. Kimenet, majd a „Hiányzó adatok naplója” gomb (D:368-401). Az oldalsáv fölé (a `.sidebar-section` elé) szúródnak be az engedély-visszaállító sárga bannerek (D:262, 293). A fejlécben a morzsamenü (`A:128-151`) mutatja a forrást és a kijelölt személyek számát (D:1011).

**Fő munkafolyamat** (mappák már megvannak): Személyek kiválasztása (oldalsáv gomb → táblázatos választó) → sablon(ok) pipálása → „Iratok elkészítése”.
- Minimum **5 kattintás**: Személyek kiválasztása (1) + egy sor (1) + „Kiválasztás” (1) + egy sablon (1) + „Iratok elkészítése” (1). A kimeneti mappa (09_OIF_kerelmek) szerkezetétől függően a generálás közben **további kérdő ablak** jöhet dolgozónként (D:1340).
- **Nincs megerősítő/előnézeti lépés** a generálás előtt: a „Generálás előnézete” ablak (D:1669) definiálva van, de sehol nincs meghívva (`showGenConfirmDialog` csak a saját definíciójánál szerepel).
- Indulásonként (file:// miatt) +2 kattintás: sablonmappa- és kimenet-engedély visszakérése (D:239, 277), különben a gomb/lista üres marad.
- Az eredmény a Generálás kártyán jelenik meg (D:2208-2319); a „következő lépés” (PDF) szöveges útmutató, nem gomb (kivéve szakértői módban).

---

## 2. Elemtáblázat régiónként

Közös kapu: maga a fül `docgen.generate` (A:13). Alább „Kapu: —” = a fül kapuján túl nincs külön ellenőrzés. „Mód” = egyszerű / szakértő.

### 2.1 Fejléc morzsamenü (a fülhöz kötött, `A`-ban él)

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotok |
|---|---|---|---|---|---|---|
| 1 | „Nyilvántartás (N személy)” gomb | A:136, D:1012 | forrás megnevezése; **onSourceClick nincs átadva** → kattintásra semmi nem történik | — | mindkettő | üres: „Nincs adat betöltve” (A:141); letiltás nincs; gombnak látszik, de néma |
| 2 | „N személy kijelölve” gomb | A:138, D:1014 | megnyitja a személyválasztót | — | mindkettő | 0 db esetén is látszik; nincs kezelve a „sok” eset |

### 2.2 Oldalsáv

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotok |
|---|---|---|---|---|---|---|
| 3 | „1” lépésjelvény (`#dg-step-1`) | D:369 | haladásjelző | — | mindkettő | done = van kijelölt személy; csak szín, nincs szöveges állapot |
| 4 | Info-sor „Nyilvántartás – N személy” / „A nyilvántartás üres” | D:370-372 | forrás állapota; title: „Az adatok a Nyilvántartás fülön kezelhetők” | — | mindkettő | üres: szöveg, de **nincs link/gomb** a Nyilvántartás fülre (az onboarding-lépés viszont átvisz, D:661) |
| 5 | „Személyek kiválasztása” + zöld/szürke számjelvény | D:373-376 | megnyitja a `ClientPicker` ablakot | — | mindkettő | **szándékosan sosem tiltott** (D:1007-1009); üres nyilvántartásnál csak 2,8 mp-es toast: „A nyilvántartás üres — vidd fel…” (D:1503); sok adat: lásd 2.12 |
| 6 | „2” lépésjelvény | D:380 | jelzés | — | mindkettő | done = van sablonmappa |
| 7 | „Sablonmappa beállítása” / „🔄 Másik sablonmappa választása” / „🔒 Sablonmappa (hozzáférés szükséges)” | D:381-383, 196, 1468, 1472 | mappaválasztó vagy váltás-megerősítés | — | mindkettő | 3 állapot felirattal; hiba: `console`/toast (D:252-256); `FsService.getOrRequestDir` mégse = néma (D:1026) |
| 8 | Info-sor: sablonmappa neve (title = név) | D:384 | aktuális mappa | — | mindkettő | „Nincs beállítva”; hosszú név: CSS-levágás? (`.info-row` stílus nem vizsgálva) |
| 9 | „Csoportok kezelése” | D:385, G:27 | sablon-csoport szerkesztő ablak | — | mindkettő | sablonmappa nélkül is megnyitható; ekkor „Töltsd be a sablonmappát először.” (G:65) |
| 10 | „3” lépésjelvény | D:389 | jelzés | — | mindkettő | done csak ha `outputDir` ÉS írható (D:365) |
| 11 | „Kimenet mappa beállítása” / „🔄 Másik kimenet mappa választása” / „🔒 Kimeneti mappa (hozzáférés szükséges)” | D:390-392, 1489-1495 | mappaválasztó / engedély-visszakérés / váltás | — | mindkettő | 3 állapot; mégse = néma (AbortError nyelve, D:1427); hiba toast (D:1429) |
| 12 | Info-sor: kimeneti mappa neve | D:393-395 | aktuális mappa | — | mindkettő | „Nincs beállítva”; nincs title a hosszú névhez |
| 13 | „📋 Hiányzó adatok naplója” | D:399 → L:144 | napló-ablak | — (ablakon belül: admin = minden fiók) | mindkettő | üres: „Még nincs naplóbejegyzés…” (L:203) |
| — | `.sidebar-section--pending` kiemelés | D:368, 379, 388, CSS:654 | a soron következő lépés kiemelve | — | mindkettő | csak vizuális |

### 2.3 Engedély-visszaállító bannerek (dinamikusan szúrva be)

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotok |
|---|---|---|---|---|---|---|
| 14 | „Kattints ide a sablonmappa-hozzáférés visszaállításához (név)” — `div`, kattintható | D:231-261 | engedélykérés a tárolt handle-re | — | mindkettő | siker: toast; elutasítva: toast „Hozzáférés megtagadva”; hiba: toast+e.message; a banner **kattintáskor azonnal eltűnik** (D:240), elutasításnál nem tér vissza (?) |
| 15 | „Kattints ide a kimenet mappa (név) hozzáférés visszaállításához” — `div` | D:266-294 | ugyanez a kimenetre | — | mindkettő | idempotens (D:268); elutasításnál marad; keresztezés: ha az oldalsáv újrarajzolódik, a banner marad (a sáv fölött él) |

### 2.4 Onboarding-nézet (a munkaterület helyén)

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotok |
|---|---|---|---|---|---|---|
| 16 | „Az első generáláshoz kövesd a lépéseket:” | D:472 | magyarázat | — | mindkettő | — |
| 17 | 1. lépés „Személyek felvitele” (div) | D:474-483, 660 | átvált a Nyilvántartás fülre | — (a Nyilvántartás fül külön kapuja `registry.read`) | mindkettő | van személy: „N személy a nyilvántartásban”, `done`; ha nincs `registry.read`, a kattintás célja nem létezik (`?` — a `.tab-btn` rejtett) |
| 18 | 2. lépés „Sablonmappa beállítása” | D:484-491, 664 | mappaválasztó | — | mindkettő | `disabled` = `pointer-events:none` + 45% opacitás (CSS:734-738), **az alszöveg magyarázza**: „A nyilvántartás feltöltése után érhető el” |
| 19 | 3. lépés „Személyek kiválasztása” | D:492-499, 666 | személyválasztó | — | mindkettő | ugyanúgy; a lépés sosem kap `done`-t (a kiválasztás nem frissíti, D:150-180) |
| 20 | „›” nyíl a lépéseken | D:482 | dísz | — | mindkettő | — |

### 2.5 Sablonok kártya (bal oszlop)

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotok |
|---|---|---|---|---|---|---|
| 21 | „⠿” fogantyú, title „Húzd át a pozíció megváltoztatásához” | D:526 | a kártya áthúzása | — | mindkettő | csak egérrel (`mousedown`→`draggable`, D:801); billentyűs megfelelő nincs; `span`, nem fókuszálható |
| 22 | Cím „Sablonok” | D:527 | — | — | mindkettő | — |
| 23 | Figyelmeztetés „Nincs kiválasztva” (háromszög-SVG) | D:528-534 | látszik, ha 0 sablon kijelölt | — | mindkettő | `opacity`-váltás (CSS:633); az ügyfél-oldali párja (`#dg-client-warn`) **nem létezik** a DOM-ban (D:1629) |
| 24 | „Mind” (span) | D:536, 712 | a **szűrt** sablonok kijelölése | — | mindkettő | nem fókuszálható; a keresőmező szövegét **nem** veszi figyelembe, csak a csoportszűrőt (D:1220) |
| 25 | „Egyik sem” (span) | D:537, 717 | a szűrtek kijelölésének törlése | — | mindkettő | ugyanaz |
| 26 | Számláló „N kiválasztva” / „— nincs —” | D:538-540 | állapot | — | mindkettő | — |
| 27 | Kereső „Sablon keresése…” | D:549-550 | szűrés a névre | — | mindkettő | nincs `label`, nincs `aria-label`; a lista újrarajzolása (`refreshTemplateList`) a szűrést **feloldja**, a beírt szöveg marad (D:1238 vs 670-675); nincs „nincs találat” üzenet |
| 28 | Csoportszűrő-gombok („Összes”, csoportnevek) | D:440-442, 679-698 | többszörös csoport-szűrés | — | mindkettő | `active` osztály; nincs `aria-pressed`; mélység szerint „▼ 1. szint” összecsukható sorok (D:446-447) |
| 29 | Sablonsor: jelölőnégyzet + név + „PDF”/„PDF → 02” címke + almappa-név | D:1239-1246 | sablon kiválasztása | — | mindkettő | **sok adat:** a lista `max-height:200px` + görgetés (CSS:289-295), 50+ sablonnál is minden sor a DOM-ban, virtualizálás nincs; a „PDF → 02” címke titka csak a tooltip |
| 30 | Üres állapot „Nincs sablon. Állítsd be a sablonmappát.” | D:520, 1235 | útmutató | — | mindkettő | nincs gomb a szövegben; a `bevEmptyState` 2. paramétere (`'shield-mark'`) figyelmen kívül marad (utils.js:26) |
| 31 | Helyi menü (jobb gomb a soron): „🏷️ Generált dokumentum elnevezése” | D:1249-1259 | névminta-szerkesztő | — | mindkettő | **csak jobb kattintással** érhető el; nincs látható jel rá; billentyűvel nem |
| 32 | Helyi menü: „☑/☐ Aláírás nélkül kész (→ 02_Feltoltheto)” | D:1261-1265 | PDF-sablon célmappája | — | mindkettő | csak PDF-sablonnál; a kapcsoló állapota csak az ikonból (☑/☐) és a „→ 02” címkéből látszik |

### 2.6 Mai nap kártya

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotok |
|---|---|---|---|---|---|---|
| 33 | „⠿” fogantyú | D:564 | áthúzás | — | mindkettő | lásd 21 |
| 34 | „Ma” gomb, title „Visszaállítás mai dátumra” | D:566 | `{{mai nap}}` = ma | — | mindkettő | inline stílusú, nem `.btn` |
| 35 | Dátummező (`dateFieldHtml`) | D:569, 726-735 | a sablonba kerülő „mai nap” kézi felülírása | — | mindkettő | félbehagyott gépelés → ma (D:731); a felülírás **csak aznapig él** (D:113) — ezt a felület nem mondja |
| 36 | „Sablonban: {{mai nap}}” | D:570 | jelölő-név | — | mindkettő | szakszó |

### 2.7 Összesítő kártya

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotok |
|---|---|---|---|---|---|---|
| 37 | Cím + „N × M = K dokumentum” | D:577-578, 1566 | mennyiség | — | mindkettő | üres: ""; generálás közben „x / y”, végén „✓ N dokumentum kész” / „⚠ N hiba · M kész” 5 mp-ig (D:1817-1823), utána visszaáll |
| 38 | Üres szöveg „Válassz ügyfeleket és sablonokat a generáláshoz.” | D:582, 1559 | útmutató | — | mindkettő | — |
| 39 | Személysorok: név + EH szám-címke („⚠” több ügynél) + minden kijelölt sablon chip | D:1568-1587 | ellenőrzés generálás előtt | — | mindkettő | `max-height:320px` + görgetés (D:581); **sok adat:** 200 személy × 10 sablon = 200 sor × 10 chip a DOM-ban, korlát nincs |
| 40 | Folyamatsorok: ○ ▶ ✓ ✕ ↑ ⟳ + „generálás…/kész/hiba/mentés…/PDF…” | D:1760-1786 | élő haladás | — | mindkettő | hibánál csak „hiba” címke, az okot a Generálás kártya „Hibák megtekintése” adja; sorok = személy × sablon (pl. 2000 sor), `scrollIntoView` smooth minden lépésnél (D:1810) |

### 2.8 PDF összefűzés kártya

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotok |
|---|---|---|---|---|---|---|
| 41 | A teljes kártya | D:587 | — | `ui.expert` (CSS-kapu, csak elrejtés: `display:none !important`, login.css:121) | **csak szakértő** | egyszerű módban a DOM-ban marad és frissül |
| 42 | Billenőkapcsoló „PDF összefűzés be/ki” + „Aktív” felirat | D:591-605 | összefűzés be/ki | ua. | szakértő | a jelölőnégyzet `display:none` (D:593), így **billentyűvel nem érhető el**; kikapcsolva a felirat üres |
| 43 | „PDF-előállítás állapota” + „Ellenőrzés” (span) | M:66-76 | a mappa tényleges PDF-állapota | ua. | szakértő | alap: „Az „Ellenőrzés” megmutatja…”; betöltés: „Ellenőrzés…” (M:87); nincs kimenet: borostyán szöveg (M:84); siker/részleges/hiány: zöld/borostyán/piros (M:91) |
| 44 | „PDF-készítés indítása innen” | M:105-109, 149 | `docgenpdf://futtat` protokoll | ua. | szakértő | hibát nem lehet elkapni (M:145-148); toast „Ha nem történik semmi, futtasd egyszer a tools/telepit-protokoll.vbs fájlt” |
| 45 | „Hiányzó PDF-ek (N)” (`details`) | M:110-116 | lista | ua. | szakértő | 50 sor után „… és még N” |
| 46 | „tools/docx-pdf.vbs kiválasztása (egyszer)” | M:123-127, 157 | szkript másolása a mappába | ua. | szakértő | mégse: toast „A szkript kiválasztása elmaradt” |
| 47 | „Összefűzés módja”: 2 rádió | M:191-200 | csomagolás módja | ua. | szakértő | — |
| 48 | „Beleértett sablonok”: jelölők + „Mind”/„Egyik sem” (span) | M:203-213 | mi kerül a csomagba | ua. | szakértő | nincs sablon: „Nincs kiválasztott sablon.” |
| 49 | „Elkészülő összefűzött fájlok” előnézet | M:215-219, 241-290 | fájlnév-előnézet | ua. | szakértő | `max-height:140px`; üres: „Válassz ügyfeleket és sablonokat.”; minden fájlnév kirajzolva |
| 50 | „Összefűzés a kimeneti mappából” | M:222-225, 368 | PDF-ek összefűzése | ua. | szakértő | futás közben: letiltva + „Összefűzés…”; **kimenet nélkül nem tiltott**, csak toast (M:467); hiba toastok M:485, 501, 515, 523 |
| 51 | „⚙ Elnevezési minta szerkesztése (admin)” | M:231-237 | névminta-ablak | `Settings.isAdmin()` (nem `can()`) | szakértő | máskülönben **rejtett, magyarázat nélkül** |

### 2.9 Generálás kártya

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotok |
|---|---|---|---|---|---|---|
| 52 | „⠿” fogantyú | D:614 | áthúzás | — | mindkettő | lásd 21 |
| 53 | Összegző chip-sor (max. 3 személy + max. 2 sablon + „+N”) | D:618-620, 1590-1612 | gyors összegzés | — | mindkettő | üres: „Nincs kijelölve ügyfél vagy sablon” |
| 54 | **„Iratok elkészítése”** (fő gomb, kitöltő sáv) | D:622-625, 724 | indítás | — (a PDF-ág sosem hívódik: `pdf:false`) | mindkettő | **letiltva** ha nincs személy, sablon vagy sablonmappa (D:1620); **nincs `title`, nincs felirat arról, MIÉRT tiltott** (közvetett: „Nincs kiválasztva” figyelmeztetés csak a sablonokra); generálás közben felirat „Generálás… N%”, majd „✓ Kész”; kimeneti mappa nélkül **nem tiltott**: böngészős letöltés megy (D:2022) |
| 55 | Eredménykártya (`#dg-result-card`): cím „✓ N dokumentum sikeresen generálva” / „Kész — N hiba, M dokumentum generálva” | D:627-631, 2211-2216 | eredmény | — | mindkettő | siker (zöld) / hiba (piros); **nem marad meg**: a fül újraaktiválása / nyilvántartás-változás újrarajzolja a munkaterületet (D:70-75, 85-93) |
| 56 | Szöveges „következő lépés”: „Következő lépés a PDF-hez: nyisd meg a <mappa> mappát, és kattints duplán a PDF-keszites.vbs fájlra…” / borostyán figyelmeztetések | D:2225-2240 | útmutató | — (csak ha `pdf:true`, ami a gombból sosem jön) | — | a jelenlegi egyszerű gombbal elérhetetlen ág (?) |
| 57 | „PDF készítése a kész iratokból…” | D:2243-2255 | a szkript kimásolása + útmutató | `ui.expert` (`Auth.can`, JS-szintű) | **csak szakértő** | kattintás után letiltva, majd eltűnik |
| 58 | „Hibák megtekintése” | D:2257-2269 | hibalista ablak | — | mindkettő | csak hibánál |
| 59 | Hiányzó-mező panel: „Minden mező átemelésre került” (zöld ikon) vagy „N mező nem kerültek átemelésre (nem volt adat)” + chipek, ▼/▶ összecsukás (div) | D:2271-2319 | hiány jelzése | — | mindkettő | összecsukó `div`, nem fókuszálható; a chip-lista nem korlátozott; a részletes tábla a naplóban van |
| 60 | Folyamatsáv + „Készen áll” + százalék | D:632-638, 1643-1659 | élő állapot | — | mindkettő | állapotsor minden lépésnél más szöveg; `aria-live` nincs |

### 2.10 Elrendezés-vezérlők

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotok |
|---|---|---|---|---|---|---|
| 61 | Oszlop-elválasztó (title „Húzd az oszlopok átméretezéséhez”) | D:559, 760-788 | oszlopszélesség | — | mindkettő | csak egér; min. 180 px; `div`, nincs szerep/fókusz |
| 62 | Kártya-magasság (CSS-átméretezés a sarokban) | D:817 | kézi magasság | — | mindkettő | felület nem jelzi, hogy létezik |
| 63 | Elrendezés visszaállítása | D:326-345 | mentett pozíciók | — | mindkettő | **csak `render()`-ben fut** (D:317); `renderAll()` nem hívja (D:85-93) → fülváltás után az elrendezés visszaállhat az alapra (kódból; futás közben nem ellenőriztem) |

### 2.11 Párbeszédek (`showDialog`) és kérdések

| # | Ablak | Hely | Tartalom / gombok | Kapu | Mód | Megjegyzés |
|---|---|---|---|---|---|---|
| 64 | „Másik sablonmappa választása” | D:1038-1055 | „Igen, váltok” / „Mégse” | — | mindkettő | a szöveg szerint a kijelölt sablonok elvesznek; a váltás előbb törli az állapotot, majd kér mappát — a **mappaválasztó mégse-je után a régi mappa már elveszett** (D:1059-1066, 1026) |
| 65 | „Másik kimenet mappa választása” | D:1437-1455 | „Igen, váltok” / „Mégse” | — | mindkettő | `state.outputDir = null` a picker előtt (D:1452) → mégse után nincs kimenet |
| 66 | „⚠ Ez nem a 09_OIF_kerelmek mappának tűnik” | D:1413-1421 | „Értem” | — | mindkettő | a mappa **el van mentve** akkor is, ha rossz; a generálás később „megáll” |
| 67 | „Melyik dolgozói mappába?” | D:1344-1361 | opciógombok (📁 meglévő / „Új mappa: …”), „Kihagyás — ez az irat ne készüljön el” | — | mindkettő | **a háttérre kattintás bezárja az ablakot, de a Promise nem teljesül** (A:112-114 vs D:1363) → a generálás tovább vár, a fő gomb letiltva marad; nincs „mégse az egész generálás” |
| 68 | „Generálási hibák” | D:2262-2267 | `<ul>` a nyers hibaüzenetekkel; „Bezárás” | — | mindkettő | nyers `e.message` |
| 69 | „Generálás előnézete” | D:1696-1724 | „Mégse” / „▶ Generálás indítása (N fájl)” | — | — | **halott kód**, sosem nyílik meg |
| 70 | „Sablon-csoportok — <fiók>” | G:33-83 | csoportonként: ▶/▼ összecsukás, névmező (placeholder „Csoport neve”), „Törlés”, sablon-jelölők, „Húzz ide sablont másik csoportból”, „+ Új csoport”, „Mégse” / „Mentés” | — | mindkettő | **a módosítások azonnal a memóriás állapotba mennek** (G:127-129, 137, 160), a „Mégse” nem von vissza; bármely későbbi `saveSettings()` (pl. sablon pipálása, D:123) el is menti; „Törlés” megerősítés nélkül; az újrarajzolás (összecsukás, törlés, húzás) **eldobja a beírt, nem mentett neveket** (G:90, 131, 139, 162); 50+ sablonnál minden csoport mind az 50 sablont kirajzolja |
| 71 | „Generált dokumentum elnevezése — <sablon>” | N:64-113 | token-chipek (húzás/dupla kattintás), mintamező, „Példa kimenet:”, „Visszaállítás defaultra”, „Mentés: globálisan” (admin), „Mentés: fiókszintűen”, „Mégse” | admin: `Settings.isAdmin()` | mindkettő | a chipek csak egérrel (`span draggable`); a „Mentés” után nincs kijelezve a hatókör-ütközés |
| 72 | „PDF összefűzés — elnevezési minta” | M:386-421 | két szövegmező, „Mentés”, „Visszaállítás alapértelmezettre”, „Mégse” | admin | szakértő | a sorokban megjegyzés „Excel fájl neve” (elavult fogalom) |
| 73 | „Hiányzó adatok naplója — <fiók / összes fiók>” | L:207-241 | magyarázó szöveg; lapozó „‹ Újabbak”/„Régebbiek ›”; táblázat: Dátum, (Fiók), Ügyfél, Sablon, Hiányzó mezők, Fordítatlan, [Javítás / „✓ pótolva” / „—”]; „Napló törlése” (admin, piros), „Bezárás” | megtekintés: —; „Javítás”: `registry.write` vagy `registry.write.hr`; törlés: `Settings.isAdmin()` | mindkettő | **sok adat:** 50 sor/lap, max. 2000 tárolt (L:22-23); üres: „Még nincs naplóbejegyzés…”; jog nélkül a „Javítás” helyén „—” + `title` (csak hover) „Nincs írási jogod a nyilvántartáshoz.”; „Napló törlése” **megerősítés nélkül** (L:264-268) |
| 74 | Személyválasztó (`ClientPicker.open`, vendor) | D:1525-1537, CP:925 | keresés, oszlopok, nézetek, „Csak kijelölt”, „Szűrők törlése”, súgó, „Mégse” / „Kiválasztás”, lábléc „N kijelölve · N látszik · N összes” | — | mindkettő | `role="dialog" aria-modal="true"` (CP:925), Esc bezár (CP:843); üres: „Nincs találat / Módosíts a szűrőkön vagy a keresőn.” (CP:379-381); **virtualizálás nincs**: minden szűrt sor egy `innerHTML`-ben épül (CP:387-409) |

### 2.12 Toastok

Közös viselkedés (A:61-68): nincs `aria-live`/`role`, 2,8 mp (hiba: 4 mp) után eltűnik, nem zárható, nem gyűlik napló. A `docgen.js`-ben:
D:248, 252, 256, 283, 286, 290, 896, 1029, 1107, 1127, 1385, 1407, 1429, 1503, 2142, 2143, 2144, 2321, 2331; `M`: 152, 161, 163, 375, 431, 438, 467, 485, 501, 515, 523, 527; `L`: 127, 131, 267; `N`: 169, 175; `G`: 154. Szövegek a 3. részben.

---

## 3. Szövegek (szakszó, nyers kivétel, emoji/ikon-karakter)

| szöveg | fájl:sor |
|---|---|
| „🔒 Sablonmappa (hozzáférés szükséges)” | D:196 |
| „🔒 Kimeneti mappa (hozzáférés szükséges)” | D:1492 |
| „Kattints ide a sablonmappa-hozzáférés visszaállításához (…)” | D:237-238 |
| „Kattints ide a kimenet mappa (…) hozzáférés visszaállításához” | D:276 |
| „✓ Sablonmappa: …”, „✓ Kimenet mappa-hozzáférés visszaállítva: …”, „✓ Kimeneti mappa: …” | D:248, 283, 1385, 1407, 1029 |
| „Hozzáférés megtagadva” | D:252, 286 |
| „Visszaállítás sikertelen: ” + nyers `e.message` | D:256, 290 |
| „Hiba a mappa kiválasztásakor: ” + `e.message` | D:1429 |
| „🔄 Másik sablonmappa választása” / „🔄 Másik kimenet mappa választása” | D:382, 391, 1468, 1489 |
| „📋 Hiányzó adatok naplója” | D:399 |
| „A .docx sablonokat tartalmazó mappa” | D:466 |
| „A nyilvántartás feltöltése után érhető el” | D:467, 469 |
| „⠿” (fogantyú) | D:526, 564, 576, 589, 614 |
| „Sablonban: `{{mai nap}}`” | D:570 |
| „PDF összefűzés be/ki”, „Aktív” | D:591, 603 |
| „Válassz ügyfeleket és sablonokat a generáláshoz.” (ügyfél vs. személy/dolgozó) | D:583, 1560 |
| „Nincs kijelölve ügyfél vagy sablon” | D:619, 1597 |
| „Nincs kiválasztott ügyfél”, „Nincs kiválasztott sablon”, „Nincs sablonmappa beállítva” (toast) | D:2142-2144 |
| „… kijelölt személy már nem elérhető” | D:896 |
| „Új sablonmappára váltva … fájl-engedélyek továbbra is megmaradnak, csak a kiválasztás kerül törlésre” | D:1045-1051 |
| „… sablon eltűnt vagy átnevezésre került — kiválasztás frissítve” | D:1107 |
| „Sablonmappa nem olvasható — kiválasztás megőrizve” | D:1127 |
| „Kitölthető PDF-sablon — aláírás nélkül kész, a 02_Feltoltheto-ba kerül”, „PDF → 02” | D:1244 |
| „Aláírás nélkül kész (→ 02_Feltoltheto)”, ☑ / ☐, „🏷️ Generált dokumentum elnevezése” | D:1259-1263 |
| „📁 …”, „Új mappa: …”, „01_Hosszabbitasok\ÉÉÉÉ.HH”, „…nincs nyitott kiadási vagy meghosszabbítási ügye…” | D:1342-1356 |
| „Kihagyás — ez az irat ne készüljön el” | D:1360 |
| „⚠ Ez nem a 09_OIF_kerelmek mappának tűnik”; „01_Hosszabbitasok, 02_Kiadasok, 03_Bejelentesek … a program nem hozza létre” | D:1414-1418 |
| „A nyitott ügy EH száma – ez megy a {{EH szám}} jelölőbe”; „⚠” | D:1578-1580 |
| „N × M = K dokumentum” | D:1566 |
| „Generálás… N%”, „✓ Kész” | D:1654-1656 |
| „Generálás előnézete”, „DOCX + PDF / Csak DOCX / Csak PDF”, „⬇ Letöltés (böngésző)” (halott) | D:1671-1676, 1697 |
| „○ ▶ ✓ ✕ ↑ ⟳”, „generálás…/kész/hiba/mentés…/PDF…” | D:1780-1785 |
| „⚠ N hiba · M kész”, „✓ N dokumentum kész” | D:1819-1820 |
| „Hibás PDF-sablon: …”, „Sablon hiányzik: …”, „Mentés: …” | D:1894, 1909, 2001 |
| „kihagyva — nem lett dolgozói mappa kiválasztva”, „a mentés nem sikerült — …” | D:2005, 2018 |
| „Kész (N hiba)”, „✓ Kész” | D:2207 |
| „Kész — N hiba, M dokumentum generálva”, „✓ N dokumentum sikeresen generálva” | D:2214-2215 |
| „Nincs kimeneti mappa, ezért a PDF-lánc nem készíthető elő — a dokumentumok letöltésként érkeztek.” | D:2229-2230 |
| „Következő lépés a PDF-hez: … PDF-keszites.vbs … a PDF összefűzés kártyán az Ellenőrzés” | D:2232-2235 |
| „A konvertáló szkript nincs beállítva … a PDF összefűzés kártyán állítható be (egyszer kell)” | D:2236-2237 |
| „PDF készítése a kész iratokból…”, „Hibák megtekintése”, „Generálási hibák” | D:2247, 2260, 2263 |
| „Minden mező átemelésre került”, „N mező nem kerültek átemelésre (nem volt adat)” (nyelvtan), ▼ ▶ | D:2283, 2297, 2299, 2316 |
| „N fájl kapott (n) suffix-et név-ütközés miatt” | D:2331 |
| „PDF-előállítás állapota”, „Az „Ellenőrzés” megmutatja, hány DOCX-hez készült már PDF.” | M:69, 74 |
| „N DOCX · N PDF a mappában · legutóbbi PDF: …” | M:94 |
| „Futtasd a PDF-keszites.vbs fájlt a kimeneti mappában (duplakattintás)…” | M:101-103 |
| title: „Csak akkor működik, ha egyszer lefuttattad a tools/telepit-protokoll.vbs fájlt…” | M:107 |
| „PDF-készítés indítása innen”, „tools/docx-pdf.vbs kiválasztása (egyszer)”, „A konvertáló szkript nincs beállítva…” | M:108, 125, 122 |
| „Ha nem történik semmi, futtasd egyszer a tools/telepit-protokoll.vbs fájlt” | M:152 |
| „Ügyfelenként — 1 csomag / ügyfél”, „Dokumentumtípusonként (ügyfelek ABC sorrendben)” | M:194, 199 |
| „Előbb generálj, majd futtasd a docx-pdf.vbs fájlt…” | M:227-228 |
| „⚙ Elnevezési minta szerkesztése (admin)” | M:235 |
| „Elérhető tokenek: [Vezetéknév] … [adatlap neve] (= Excel fájl neve kiterjesztés nélkül)” | M:390-393 |
| „Nincs beállított kimeneti mappa — állítsd be, vagy adj rá hozzáférést (3. lépés).” | M:451-452 |
| „Ebben a mappában nincs nyilvántartott generálás…”, „Nincs egyetlen PDF sem… futtasd a PDF-keszites.vbs fájlt” | M:485, 501 |
| „Nem készült összefűzött PDF: …”, „pdf-lib könyvtár nem elérhető” | M:514, 544 |
| „✓ N csomag összefűzve — N PDF hiányzott” | M:523 |
| „Hiányzó mezők / Fordítatlan … szótári pár … MAGYAR szöveg … Beállítások → Szótár … Javítás … zölddel áthúzott” | L:211-217 |
| „✓ pótolva”, „‹ Újabbak”, „Régebbiek ›” | L:194, 161, 163 |
| „⚠ A módosítás NEM került a tárolóba — ellenőrizd az adatmappát!”, „✓ Mentve, és visszaolvasva a nyilvántartásból” | L:128-129 |
| „A dolgozó nem azonosítható (törölt, vagy több azonos nevű van).” | L:199 |
| „Admin nézetként az összes fiók bejegyzése látható.” | L:217 |
| „Vonszolható tokenek (dupla-kattintásra is beilleszthetők)”, „chip-eket”, „default”, „Visszaállítás defaultra”, „hatókör”, „fiók-szintű/globális/default (alapértelmezett)”, „VEZNEV KERNEV” | N:54, 69-70, 75, 102, 108 |
| „Mentés: globálisan / fiókszintűen”, „A minta nem lehet üres — adj meg legalább 1 tokent vagy szöveget” | N:109-110, 169 |
| „▶ / ▼”, „Húzz ide sablont másik csoportból”, „+ Új csoport”, „Töltsd be a sablonmappát először.” | G:45, 70, 76, 65 |

---

## 4. Beágyazott stílusok

Számlálás (sorok, amelyek `style="`, `style.` vagy `cssText`-et tartalmaznak; `<style>` blokk egyik fájlban sincs):

| Fájl | Sorok |
|---|---|
| `docgen.js` | 99 (71× `style="`, 28× `style.`, ebből 6× `cssText`) |
| `merge.js` | 50 |
| `groups.js` | 20 |
| `missing-log.js` | 17 |
| `naming.js` | 12 |
| `celmappa.js`, `pdf-chain.js` | 0 |
| **Összesen** | **~198 sor** |

Jellemző kódolt értékek:
- **Betűméretek:** 10px (kb. 16×), 11px (12×), 12px (11×), 13px (8×) — D:517, 536, 1575, 1582, 2282; M:68, 189.
- **Hex színek:** `#fff` D:233, 273, 597, 1702; G:57, 100; N:79, 82. `#c90` (tartalék érték) L:189. A többi szín `var(--c-*)`-tel megy.
- **rgba:** D:1781-1785 (haladás-sorok háttere: `rgba(90,111,214,.09)`, `rgba(217,85,85,.06)`, `rgba(194,120,34,.07)`, `rgba(138,98,204,.07)`).
- **border-radius:** 4px (D:1243, 1576, 1583, 2305; G:58), 6px (D:234, 274; L), 8px (G:40; menü D:847), 9px (D:594, kapcsoló), 12px (N:79), 50% (D:597).
- **box-shadow:** D:600 (`0 1px 3px rgba(0,0,0,.25)`), D:848 (helyi menü: `0 4px 16px rgba(0,0,0,.14)`).
- **Rögzített méretek:** D:581 `max-height:320px`; D:1717 `max-height:300px`; D:1727 `maxWidth='580px'`; D:594 `width:32px;height:17px`; G:36 `max-height:520px`; L:220 `max-height:480px`; M:112 `max-height:110px`, M:289 `max-height:140px`.
- **Szövegszín-ismétlés:** `font-size:11px;color:var(--c-muted)` (D:538, 570, 578, 1711; M:226, 288).
- **Egész komponens inline:** a kapcsoló (D:591-605), a helyi menü (D:846-865), a haladás-sorok (D:1760-1777), a bannerek (D:233, 273), a névmintaszerkesztő chipjei (N:78-83), a csoportszerkesztő sorai (G:40-72).
- **JS-ből beállított stílus:** `style.display` (D:674, 2315), `style.flex/width/height` (D:331-343, 774-777), `style.background/color` (G:99-100, D:860-861), `style.width` a folyamatsávon (D:1625, 1646, 1651).

---

## 5. Megfigyelések (súlyosság szerint, javaslat nélkül)

**Súlyos**

1. **Bezárható „Melyik dolgozói mappába?” ablak lefagyasztja a generálást.** Az overlay-ra kattintás bezárja az ablakot (A:112-114), de a `kerdezDolgozoMappa` Promise-a csak a gombokra teljesül (D:1363-1368). A generálás (`celFor` → `await`) örökre vár, a fő gomb letiltva marad (D:1661), a felhasználó nem tudja, mi történt. Billentyű-bezárás (Esc) a közös ablaknál nincs (A:99-110), így a háttérkattintás a fő útvonal.
2. **A fő gomb indoklás nélkül tiltott** (D:1621): nincs `title`, nincs mellette felirat. A „Nincs kiválasztva” figyelmeztetés csak a sablonokra van (D:528-533); a személy-oldali `#dg-client-warn` nincs a DOM-ban (D:1629), tehát a „nincs személy” esetét csak az Összesítő „Válassz ügyfeleket…” szövege és a morzsamenü „0 személy kijelölve” jelzi közvetve. Ha a sablonmappa nincs (de az onboarding már elmúlt), ez is ugyanígy néma.
3. **Generálás megerősítés nélkül, és kimeneti mappa nélkül is elindul** (D:1620, 2022): a „Generálás előnézete” ablak halott kód (D:1669, nincs hívó). Kimeneti mappa hiányában (vagy nem írható mappánál) a felület nem figyelmeztet a gombnál; N dokumentum = N böngészős letöltés. Nem írható mappánál a mentés hibázik és nincs letöltés-tartalék (D:2019).
4. **A csoport-szerkesztő „Mégse” nem von vissza**: az ablak a `ctx.state.templateGroups`-ot azonnal módosítja (G:127-129, 137, 160), a „Törlés” megerősítés nélkül töröl; bármely későbbi `saveSettings()` (sablon pipálás, D:706) ezt véglegesíti. Az ablak újrarajzolása (▶/▼, Törlés, húzás) az **el nem mentett névszerkesztést** is eldobja (G:90, 131, 139, 162). Háttérkattintás szintén némán eldob mindent.
5. **Az eredménykártya és a „következő lépés” elvész újrarajzoláskor**: `docgenTabActivated` és `EmployeeRepo.onChange` mindig `renderAll()`-t hív (D:70-75, 85-93), ami a munkaterületet újraépíti — az eredmény, a hiányzó-mező panel és a PDF-útmutató eltűnik. Ráadásul `renderAll()` nem hívja az `elrendezesVisszaallit()`-ot (D:317 vs 85-93), tehát a kártyák helye és az oszlopszélesség fülváltás után visszaállhat (kódból, nem futtatva).

**Közepes**

6. **Billentyűvel nem elérhető kattintható elemek**: „Mind”/„Egyik sem” (`span`, D:536-537; M:207, 209), „Ellenőrzés” (M:70), onboarding-lépések (`div`, D:474-498), bannerek (`div`, D:231, 271), hiányzó-mező összecsukó (`div`, D:2290), oszlop-elválasztó (D:559), „⠿” fogantyú (D:526). A PDF-kapcsoló jelölőnégyzete `display:none` (D:593).
7. **A névminta-szerkesztő és az „Aláírás nélkül kész” kapcsoló csak jobb kattintásra érhető el** (D:1249-1267); sehol nincs jelzés róla, billentyűs elérés nincs. A menü gombjai `button`-ök, de a megnyitás csak `contextmenu`; a menü sosem kap fókuszt.
8. **Közös ablak: nincs `role="dialog"`/`aria-modal`, fókuszcsapda, Esc, fókusz-visszaadás** (A:99-110). A vendor `ClientPicker` viszont igen (CP:925, 843) — két eltérő modális modell ugyanazon a fülön.
9. **„Mind”/„Egyik sem” a csoportszűrőre hat, nem a keresőmezőre** (D:713, 718 → D:1220). Keresés után a „Mind” a **nem látható** sablonokat is kijelöli. A lista újrarajzolása (D:1238) pedig a keresés szűrését visszavonja, miközben a beírt szöveg a mezőben marad (D:670-675).
10. **Kettős mappa-váltás: az állapot előbb törlődik, a választó csak utána jön**: sablonmappa (D:1059-1066) és kimenet (D:1452-1454). A választó „Mégse”-je után a korábbi mappa elveszett, a sablonválasztás is törlődött; a megerősítő ablak ezt csak sablonoknál írja le, kimenetnél nem.
11. **Szakszavak a felületen**: „DOCX”, „PDF-lánc”, „konvertáló szkript”, „.vbs”, „protokoll”, „jelölő”, „token”, „default”, „{{mai nap}}”, „tárolóba”, „adatmappa”, „09_OIF_kerelmek”, „02_Feltoltheto” (3. rész). A „PDF-keszites.vbs” ékezet nélküli fájlnév kétféle névvel szerepel (`docx-pdf.vbs` M:228, 125; `PDF-keszites.vbs` D:2234, M:102).
12. **Következetlen fogalmak**: „Személyek” (oldalsáv, D:369), „ügyfél” (D:583, 619, 1705, 2142), „dolgozó” (D:1346, G), „fiók”/„felhasználó”; „kimenet mappa” (D:390) vs. „kimeneti mappa” (D:1492, 1385).
13. **Folyamatjelzés közben a vezérlők élnek**: csak a fő gomb tiltódik (D:1661); sablonpipálás, oldalsáv, „Mai nap” módosítható. Az újrarajzolás (5. pont) a futó jelzőt is lerombolhatja (D:70, 89) (?).
14. **Jogosultság hiánya főleg rejtéssel/némán**: PDF-kártya és PDF-gomb `ui.expert` nélkül nem látszik, magyarázat nélkül (CSS:login.css:121; D:2243); „Elnevezési minta (admin)” és „Napló törlése” `isAdmin()` mögött rejtett (M:231, L:238); „Javítás” helyén „—” csak `title`-lel (L:198). Az `isAdmin()` nem `can()`-művelet, így a jogosultság-listában nem szerepel.
15. **Veszélyes gomb megerősítés nélkül**: „Napló törlése” (L:238, 264-268) — piros gomb a „Bezárás” mellett, egy kattintás, a napló minden fiókra elvész.
16. **A morzsamenü „Nyilvántartás (N személy)” gombja nem csinál semmit** (`onSourceClick` nincs átadva, D:1011-1015; A:148-149).
17. **Néma / csak rövid ideig látható kritikus toastok**: „Hozzáférés megtagadva”, „A nyilvántartás üres…” (D:1503), a „… sablon eltűnt…” (D:1107) 2,8–4 mp-ig látszik, nem zárható, nincs `aria-live` (A:61-68, tokens.css:207-226). A hosszú szövegű „A nyilvántartás üres — vidd fel a személyeket a Nyilvántartás fülön.” 2,8 mp alatt alig olvasható.
18. **Nincs „nincs találat” a sablonlistában keresés után** (D:670-675): a lista egyszerűen üres, a „Nincs sablon. Állítsd be a sablonmappát.” (D:520) más helyzetre szól, és csak akkor jelenik meg, ha az egész lista üres.
19. **Sok adat**: Összesítő: személyenként minden sablon-chip kirajzolva (D:1568-1587); folyamatsorok = személy × sablon, `scrollIntoView` minden lépésnél (D:1760, 1810); ClientPicker nem virtualizál (CP:387-409); csoport-ablak minden csoporthoz mind az összes sablont (G:53-64); hiányzó-mező panel és „Elkészülő összefűzött fájlok” korlát nélkül (D:2303, M:280). Sablonlista: 200 px magas görgetős doboz (CSS:289-295), a keresés a vállalt eszköz.
20. **Szín = egyetlen jelzés**: a „kész”, „hiba”, „aktív” sorok ikon + szín (D:1780-1785) — az ikon (✓/✕/▶) megvan; viszont a lépésjelvények (D:369-389), a csoportszűrő „active” és a kapcsoló (D:594) csak színnel különböznek.

**Alacsony**

21. A **„Hiányzó mezők” és az „Összesítő” EH-címke** a „⚠” jelet kizárólag tooltipben magyarázza (D:1578-1580).
22. **A „Mai nap” felülírása csak aznap él** (D:113) — a mezőnél erről nincs szöveg; másnap a dátum „magától” visszaáll.
23. **Elavult fogalom** a minta-ablakban: „adatlap neve (= Excel fájl neve kiterjesztés nélkül)” (M:393); az `excelBase` mindig üres (M:254).
24. **Halott/üres hivatkozások a kódban**: `#dg-client-count` (D:1000), `#dg-template-display` (D:1287), `#dg-client-warn` (D:1629) nem létező elemek; `_ST.pdf`/`setPdf` sosem hívódik; a `bevEmptyState` 2. argumentuma nem használt (D:520, G:75).
25. **Gomb-sorrend nem egységes** a láblécekben: „Igen, váltok” + „Mégse” (D:1053-1054), „Mégse” + „Mentés” (G:80-81), „Visszaállítás…” + „Mentés…” + „Mégse” (N:108-111), „Mentés” + „Visszaállítás…” + „Mégse” (M:417-419); elsődleges és másodlagos gomb helye változik.
26. **Kimeneti mappa elfogadása hibás szerkezetnél is**: a „⚠ Ez nem a 09_OIF_kerelmek…” ablak után a mappa mentve marad, a lépésjelvény `done` (D:1405-1421).
27. **Sötét/világos kontraszt**: sárga (borostyán) banner fehér szöveggel `font-size:12px` (D:233-234) — az `--c-amber` értéke és a kontraszt nem mért (?).
28. **A PDF „következő lépés” szöveg elérhetetlen ág** (D:2225-2240): a fő gomb `pdf:false`-t ad át (D:724), tehát a `pdf && …` ág (D:2241) csak a tömeges ügy hívásából futhat (?).
29. **Hosszú fájl-/mappanevek**: `info-row` levágása és tooltip hiánya a kimeneti mappa soránál (D:393-395, a sablonmappánál van `title`, D:384).
30. **`Mégse` a sablonmappa-választóban némán** végződik (D:1026, 1427), nem jelez; a felület az előző állapotot mutatja (a váltásnál viszont az már törölt, 10. pont).
