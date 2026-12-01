> **Melléklet a [TERV-ux-felulvizsgalat.md](../TERV-ux-felulvizsgalat.md)-hez** (2026-12-01, `v10.121`). Részletes leltár, amelyet
> egy segéd-ügynök (sonnet) készített a kód **olvasásával**; a fájl:sor hivatkozások a v10.120-as kódra
> vonatkoznak. A „?”-lel jelölt pontok nem ellenőrzöttek. A tervbe emelt fő állításokat a fő session
> böngészőben is igazolta — azok a terv 4. fejezetében „igazolva” jelzést kapnak. Ez nem terv, hanem bizonyítékgyűjtemény.

# UI-leltár — Ügyek fül (DocGen)

Készült: 2026-12-01, csak olvasással. Repó: `C:\dev\munka\aumovio\docgen`. A fájl:sor hivatkozások a `js/modules/cases/` mappára vonatkoznak, ha nincs más megadva (`cases-view.js` = CV, `cases-dashboard.js` = CD, `case-timeline.js` = CT, `case-form.js` = CF, `case-eh.js` = EH, `transfers-view.js` = TV, `bulk-case.js` = BK, `case-docs.js` = DOC). A „?" azt jelzi, hogy a kódból nem dönthető el.

**Fontos eltérés a megbízástól:** a bal sáv és az Alt+L összecsukás **már nincs a kódban**. Csak egy magyarázó kommentben szerepel (CV:6-27, 20. sor). A fül ma nézetváltós, egyszerre egy teljes szélességű nézettel. Az `app.js:54-58` Alt+1..4 csak fület vált. A fülön belül nincs Alt+L.

---

## 1. Képernyő-szerkezet

Az `#tab-cases` gyökér fentről lefelé:

1. **Nézetváltó sáv** `.cv-viewbar` (CV:279-287): `Áttekintés | Ügyek | Tömeges ügyek | Dolgozók | Átutalások` és jobbra a `Mentés xlsx-be` gomb. A nézet felhasználónként megmarad (`Settings 'cases_view'`, CV:860). Az alapértelmezett és új fiókon az első nézet az Áttekintés (CV:56, 87).
2. **Egyszerre egy nézet** (`#cv-view`, CV:951), teljes szélességben:
   - **Áttekintés** (CV:968-973 + CD:228-246): 3 számláló csempe, állapot-csempék, majd feltételes blokkok. Sorrend: Nincs teendő / Ütköző számok / K2-döntés teendő / Indítható / Nincs még ügye / A hatóság csúszik / Benyújtási ablak / Azonosító hiányzik / Határidő nélkül / Vezető nélkül.
   - **Ügyek** (CV:404-452): eszköztár (kereső, 6 + változó számú szűrő, Tömeges kapcsoló, Ügytípus legördülő, Típus pótlása), ügytáblázat (jelölőnégyzet, Név és ügytípus, Állapot, Azonosítók, Határidő) és lábléc (Új ügy, Iratok a kijelöltekhez, `N ügy`).
   - **Tömeges ügyek** (CV:457-508): kötegtáblázat és lábléc (Új tömeges ügy, Kijelöltek törlése).
   - **Dolgozók** (CV:594-621): kereső, táblázat (Név, Engedély lejárata, Hátralévő idő, Meghosszabbítás), lábléc.
   - **Átutalások** (TV:38-66): bal oldalon 250 px-es kötegek sáv (`.tv-side`, transfers.css:54), jobbra a köteg részletei (fejléc, műveletsor, hibapanel, szerkeszthető táblázat).
3. **Részletező** (CV:646-711): ha van kiválasztott ügy, **bármelyik nézet fölé kerül**. Fejléc (‹ Vissza, dolgozó neve gomb, alcím, ‹ N / M › lépkedés), fülek (`Idővonal | Enter Hungary`), törzs (`.cv-dbody`) és alul a műveletsor (`.cv-actions`). Az Esc visszavisz (CV:101-113).
4. **Tömeges oldal** (BK:206-272): a fül teljes területét átveszi (`state.tomeges`, CV:924-930). 5 lépés egy görgethető oldalon.
5. **Modális ablakok** (`showDialog`, app.js:99): Új ügy-választó, Ügy adatai / Új ügy, Státusz rögzítése, Bejegyzés javítása, SAP-táblázat, Engedélytípus pótlása, Iratok elkészítése, Ügytípus-sablonok, Összesítő, törlési megerősítések, átutalás-ablakok.
6. **Fókusz nézet** (EH:171-189, cases.css:382-384): elrejti az app fejlécét, a fülsort, a nézetváltót, az ügy fejlécét és a részletező füleit. Kilépés csak az Esc vagy a panel saját gombja.

### Fő munkafolyamatok kattintásszáma (az alapértelmezett utat számolva, gépelés/dátum nélkül)

| Munkafolyamat | Min. kattintás | Út |
|---|---|---|
| **Új egyedi ügy nyitása** (lejáró engedély, Dolgozók nézetből) | **5** | Dolgozók (1) → a dolgozó sora (2) → a form előtöltve (dolgozó, rp_hosszabbitas) → *Tartózkodási cél* legördülő (3-4, kötelező) → `Ügy megnyitása` (5). Határidő/kezdő dátum plusz gépelés. |
| Ugyanez az Ügyek nézetből | **~8** | Ügyek (1) → `Új ügy` (2) → `Egy dolgozó ügyintézése` csempe (3) → *Munkavállaló* legördülő (4-5; alapból az ABC-ben első dolgozó áll benne, CF:37) → *Ügytípus* (6-7) → *Cél* (8-9) → `Ügy megnyitása` (10). Tehát valójában **8-10**. |
| **Ügy státuszának léptetése egy eseménnyel** | **3** | Az ügy sora a listában vagy áttekintő-sor (1) → `Státusz rögzítése` (2) → a következő státusz előre ki van választva → `Rögzítés` (3). Lezárásnál plusz: Kimenetel (2) + érvényesség (gépelés). Ha az **Enter Hungary** lap van nyitva, a gomb nincs ott (CV:679): előbb `Idővonal` fül (+1). Engedélyezés után plusz 2 kattintás: `Rendben` (CF:321) és az előjegyző ablak `Előjegyzem` / `Most nem` (CF:420-421). |
| **Tömeges ügy 3 dolgozóra** | **~10** | Tömeges ügyek (1) → `Új tömeges ügy` (2) → `Dolgozók kiválasztása…` (3) → 3 jelölőnégyzet (4-6) + mentés a választóban (7) → cím mezők gépelése → `Mi fog változni? — összesítő…` (8) → `Jóváhagyom és rögzítem` (9) → `Iratok elkészítése (N fájl)` (10) → böngészőhöz tartozó mappa-engedély kérés (BK:508). Az `Új ügy` → tömeges csempe úton +1. |
| **Egy ügy iratainak elkészítése** | **3** | Az ügy sora (1) → `Iratok elkészítése` (2) → ablakban `Iratok elkészítése` (3). Listából jelölve: jelölőnégyzet (1) → `Iratok a kijelöltekhez (1)` (2) → (3). Hosszabbításnál az ablakban 3 kötelező mező + bér-választó, és a gomb addig `Hiányzó hosszabbítási adat` (DOC:288). Ha nincs kimeneti mappa, a gomb tiltva marad, és a mappát **másik fülön** kell megadni. |
| **Átutalási köteg** | **~8** | Gyors út: az ügy sora (1) → `Díj a kötegbe` (2) → Átutalások (3) → *Összeg* legördülő (4-5) → `PDF` (6) → (`Folytatom`, ha hibás sor) → `Kifizetettnek jelöl` (7) → `Rögzítés` (8). Kézi út: Átutalások (1) → `Új köteg` (2) → `Ügy hozzáadása` (3) → jelölő(k) → `Hozzáadás` (5) → összeg → PDF → kifizetve → ≥ 9. |

---

## 2. Elemtáblázat

Kapu oszlop: `—` = nincs külön kapu (a fül maga `cases.read`, app.js:15). `irhat()` = `cases.write` (CV:134), `generalhat()` = `docgen.generate` (CV:129). Mód oszlop: az **Ügyek fülön egyetlen elem sem `expert-only`** (CSS-osztályt a cases mappa nem használ). Egyetlen `ui.expert`-függő elem van: BK:354 (`PDF készítése a kész iratokból…`, JS-ben rejtve). Ha nincs külön jelölés, az elem mindkét módban látszik.

### 2.1 Nézetváltó és fül-szint

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotok |
|---|---|---|---|---|---|---|
| 1 | `Áttekintés`, `Ügyek`, `Tömeges ügyek`, `Dolgozók`, `Átutalások` | CV:280-284 | nézetváltás | — | mindkettő | Aktív: `.is-active`. Mellette szám (`.cv-viewbtn__db`, CV:284) csak ha >0. Az Átutalások gombon kötegre váró tételek jelvénye (CV:283). A jelvények jelentése nincs kimondva (a `title` hiányzik). |
| 2 | `Mentés xlsx-be` (title: „Ügyszámok, iktatószámok és a dolgozói adatok mentése xlsx-be") | CV:285-286, 720-745 | kimutatás letöltése | — (nincs `registry.read`/`irhat` ellenőrzés) | mindkettő | Letiltott futás közben, felirat `Mentés…` (723). Siker: toast. Hiba: toast + napló. Üres adatnál „0 ügy és 0 dolgozó mentve" ?. Nagy adatnál csak a „Mentés…" felirat; nincs folyamatjelző. |
| 3 | Piros szám a fül címkéjén (`.tab-btn__badge`) | CV:145-162 | lejárt ügyek száma | — | mindkettő | `99+` felett; csak `title` mondja, mit jelent (161). |
| 4 | „Előbb válaszd ki az adatmappát a **Nyilvántartás** fülön." | CV:937-940, TV:41-42 | üres/nincs adatmappa | — | mindkettő | Nincs gomb vagy link a Nyilvántartás fülre. |
| 5 | Esc billentyű | CV:101-113 | vissza a listához / kilépés a fókusz nézetből | — | mindkettő | Nem működik, ha mező vagy párbeszéd fókuszban van. A párbeszédek maguk **nem zárhatók Esc-szel** (app.js:99-123, nincs Escape-kezelő). |

### 2.2 Áttekintés

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotok |
|---|---|---|---|---|---|---|
| 6 | `Ügytípus-sablonok…` | CV:969-973 | sablon-hozzárendelés ablak | `cases.write` | mindkettő | HRBP-nak rejtve. |
| 7 | Csempék: `lejárt határidő`, `sürgős (14 nap)`, `nyitott ügy` | CD:262-277 | szűrő beállítása + ugrás az Ügyek nézetre | — | mindkettő | 0 értéknél `.is-zero`. Nincs ismertető szöveg. |
| 8 | „Nyitott ügyek állapota" csempék (`Előkészítés`, `Beadva`, `Hiánypótlás`, `Elbírálás alatt`) + hint („N EH szám nélkül · N iktatószám nélkül") | CD:284-302 | szűrés állapotra | — | mindkettő | Üres: a blokk nem jelenik meg. |
| 9 | „Nincs teendő" kártya | CD:248-259 | üres/minden rendben | — | mindkettő | Csak ha nincs teendő. Üres adatnál: „Nincs nyitott ügy." |
| 10 | `Ütköző számok — N` + soronként `Megnyitás` | CD:313-330 | duplikált EH/iktatószám | — | mindkettő | Piros blokk. |
| 11 | `K2-döntés — teendő — N`: sorok `Ügy megnyitása`, `Visszavétel`, `Átvétel` | CD:399-424; kötés CV:1119-1143 | K2 döntések átvétele | **gomb látszik mindenkinek; a kattintás `irhat()`-hez kötött (CV:1122, 1133, 1141, 1143)** | mindkettő | HRBP-nál a gomb látszik, a kattintás **némán nem csinál semmit**. |
| 12 | `Indítható — a K2 jóváhagyta — N`: sor `Ügy nyitása` | CD:377-396; CV:1120-1131 | meghosszabbítási ügy a döntésre hivatkozva | ugyanaz, mint fent | mindkettő | HRBP-nál néma. |
| 13 | `Nincs még ügye — K2 döntésre vár — N`: sor `Ügy nyitása` | CD:352-373; CV:1111-1118 | ügy nyitása | ugyanaz | mindkettő | HRBP-nál néma. Sok adatnál a lista korlátlan (nincs lapozás). |
| 14 | `A hatóság csúszik — N` | CD:463-481 | sürgetendő ügyek | — | mindkettő | Korlátlan lista. |
| 15 | `Benyújtási ablak`: pill-ek (`N most beadható`, `N ablak záródik`, `N lekésve`) + sorok | CD:426-456 | meghosszabbítás ablak-állapot | — | mindkettő | Színes pill szöveggel. |
| 16 | `Azonosító hiányzik — N` | CD:490-507 | beadott ügyek hiányzó azonosítója | — | mindkettő | Korlátlan lista. |
| 17 | `Határidő nélkül — N` | CD:509-523 | kiváltó nap hiánya | — | mindkettő | Korlátlan lista. |
| 18 | `Vezető nélkül — N` | CD:332-350 | vezető nélküli dolgozók | — | mindkettő | Legfeljebb 40 sor + „… és még N" (334, 348). |

### 2.3 Ügyek nézet

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotok |
|---|---|---|---|---|---|---|
| 19 | Kereső (placeholder „Keresés: név, EH szám, iktatószám") | CV:414-416; kötés 991-999 | szöveges szűrés | — | mindkettő | Nincs `label`/`aria-label`. Minden leütésre teljes újrarajzolás (994-998). A `state.kereses` közös a Dolgozók nézettel. Sok adat: ld. 5. rész. |
| 20 | Szűrők: `Nyitott`, `Lejárt`, `Sürgős`, `Azonosító nélkül`, `Lezárt`, `Mind` | CV:418-420 (SZUROK CV:42-51) | sürgősség-szűrő | — | mindkettő | Aktív: `.is-active`. Nem mentődik (CV:75). Alapértelmezett: `Nyitott` (CV:57). Nincs darabszám a gombokon. |
| 21 | Állapot-szűrők (`Beadva 3` stb.) | CV:296-304 | állapot szerinti szűrés | — | mindkettő | Csak ha ≥2 állapot van (299). Szaggatott keret = „másik dimenzió" (cases.css:201), de ezt nem mondja ki a felirat. |
| 22 | `Teendő N` szűrő | CV:351-358 | engedély utáni teendők | — | mindkettő | Csak ha db>0 vagy aktív (354). |
| 23 | `Tömeges` kapcsoló (`aria-pressed`) | CV:423-425 | kötegek ügyeinek mutatása/elrejtése | — | mindkettő | Alapból bekapcsolt. Felirata nem mondja, hogy kikapcsolt állapotban elrejt. |
| 24 | `Ügytípus: mind` / `Ügytípus: N kiválasztva` (details/summary) | CV:390-402 | több típus szűrése | — | mindkettő | Nyitott lista a rajzolások közt megmarad (393). Nincs „kattintás a lista mellett bezár". `Mind` gomb csak ha van kijelölés (399). |
| 25 | `Típus pótlása (N)` | CV:361-368, 1091-1092 | régi ügyek célja | `cases.write` (rejtve ha nincs) | mindkettő | Csak ha van cél nélküli ügy. |
| 26 | Táblázatfejlécek `Név és ügytípus`, `Állapot`, `Határidő` (rendezhető), `Azonosítók` (nem) | CV:306-312, 436-439 | rendezés | — | mindkettő | `title`: „Rendezés: …". Nyíl ▲/▼ az aktívon. Fókuszolhatatlan, nincs `aria-sort`. A rendezés mentődik (1042). |
| 27 | Fejléc jelölőnégyzet (title „A látható ügyek kijelölése") | CV:434-435 | mindet kijelöl | `docgen.generate` (a jelölő rejtett nélküle) | mindkettő | Nincs „részben kijelölt" állapot. |
| 28 | Ügysor (tabindex=0, kattintás/Enter/Szóköz) | CV:370-387, 1059-1071 | ügy megnyitása | — | mindkettő | Lezárt: `opacity:.6` (cases.css:238). Kiválasztott: `.is-selected`. Lejárt/sürgős: bal csík (237-238). |
| 29 | Sorjelölő (title „Kijelölés iratgeneráláshoz") | CV:375-376, 1072-1075 | iratokhoz kijelölés | `docgen.generate` | mindkettő | A kijelölés teljes újrarajzolást okoz (fókuszvesztés). A szűrő elrejtette ügyek kijelölése eldobódik (409). |
| 30 | `típus?` jelvény (title „Régi ügy, nincs megadva az engedély típusa — kattints a pótláshoz") | CV:379-380, 1087-1090 | típus pótlása | kattintás `cases.write` | mindkettő | **Nem fókuszolható** (span). `stopPropagation`: HRBP-nál a kattintás se nem pótol, se nem nyitja az ügyet. |
| 31 | `Tömeges` kis jelvény (title „Tömeges ügyintézés része") | CV:381 | köteg-tagság | — | mindkettő | |
| 32 | Állapot-cella + `N teendő` jelvény (title: „Lejárt a munkaviszony-bejelentés határideje" / „Engedélyezés utáni teendő") | CV:383, 342-348 | állapot, teendő | — | mindkettő | Késés: `.is-late` (piros). |
| 33 | Azonosító-cella: `EH <szám>`, `ikt. <szám>`, `EH hiányzik`, `ikt. hiányzik`, `—` | CV:322-331 | hiány szűrhetősége | — | mindkettő | A „hiányzik" borostyán, dőlt. Előkészítésnél nem jelez. |
| 34 | Határidő-cella (`CaseRepo.deadlineText`) | CV:385 | határidő szöveg | — | mindkettő | Szöveg a `case-repo.js`-ből (nem olvastam végig: ?). |
| 35 | `Új ügy` | CV:446; kötés 1166-1167 | ügyválasztó ablak | `cases.write` | mindkettő | HRBP-nak rejtve. |
| 36 | `Iratok a kijelöltekhez` / `(N)` (title „A kijelölt ügyek iratai az ügytípus listája szerint") | CV:447-448; 1081-1082 | iratgenerálás | `docgen.generate` | mindkettő | Letiltva, ha nincs kijelölés — **a title nem mondja meg, miért**. |
| 37 | `N ügy` számláló | CV:449 | találat-szám | — | mindkettő | |
| 38 | Üres állapot „Nincs a szűrésnek megfelelő ügy." | CV:443 | üres lista | — | mindkettő | Nincs útmutató: se „Új ügy", se „szűrők törlése". Teljesen új telepítésnél (nincs ügy) ugyanez a szöveg áll. |

### 2.4 Tömeges ügyek nézet

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotok |
|---|---|---|---|---|---|---|
| 39 | Kötegtábla: `Megnyitva`, `Ügytípus`, `Dolgozók`, `Állapot`, üres fejléc | CV:473-482 | kötegek | — | mindkettő | Sor: tabindex 0, title „A köteg megnyitása". „Megnyitás" felirat csak hover/fókuszra látszik (cases.css:262-265). Állapot: `N nyitott · N lezárt` / `mind lezárva`. |
| 40 | Sorjelölő + fejléc-jelölő (title „Kijelölés törléshez", „Mind kijelölése") | CV:475-476, 486-487 | törlésre jelölés | `cases.write` | mindkettő | HRBP-nak rejtve. |
| 41 | `Új tömeges ügy` | CV:501-502 | BulkCase megnyitása | `cases.write` ÉS `registry.write` | mindkettő | Egyébként rejtve; nincs magyarázat. |
| 42 | `Kijelöltek törlése (N)` | CV:503-504 | köteg-törlés | `cases.write` | mindkettő | Letiltva kijelölés nélkül, ok nincs megadva. Veszélyes (piros). |
| 43 | `N köteg` | CV:505 | | — | mindkettő | |
| 44 | Üres: „Még nincs tömeges ügy — Új ügy → Tömeges ügyintézés." | CV:498 | üres lista | — | mindkettő | A szöveg egy útvonalat nevez meg, de a **lent látható `Új tömeges ügy` gombról** nem szól. HRBP-nak a gomb nincs, az útmutató mégis kéri az `Új ügy`-et, ami nincs. |

### 2.5 Dolgozók nézet

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotok |
|---|---|---|---|---|---|---|
| 45 | Kereső „Keresés név szerint" | CV:599-600 | szűrés névre | — | mindkettő | Ugyanaz a `state.kereses`; az Ügyek nézetben beírt szöveg itt is él. |
| 46 | Tábla: `Név` (rendezhető), `Engedély lejárata`, `Hátralévő idő` (rendezhető), `Meghosszabbítás` | CV:604-612 | belépő új ügyhöz | — | mindkettő | Értékek: „nincs lejárat" / „N napja lejárt" / „ma jár le" / „N nap" (558-561). Lejárt: piros. |
| 47 | Sor: `Megnyitás` vagy `Ügy nyitása` (title „Új ügy nyitása" / „Nyitott meghosszabbítási ügy — megnyitás") | CV:578-591, 1109-1118 | ügy nyitása/megnyitása | `cases.write` az új ügyhöz | mindkettő | **HRBP-nál: a sor kurzoros, tabindex=0, title „Új ügy nyitása", de a kattintás néma (1113); a gomb-oszlop üres (590).** Cella: `nem hosszabbítjuk` / `nincs nyitott ügy`. |
| 48 | `Új ügy`, `N dolgozó` | CV:617-618 | | `cases.write` | mindkettő | |
| 49 | Üres: „Nincs a keresésnek megfelelő dolgozó." | CV:614 | | — | mindkettő | Ha a nyilvántartás üres, ugyanez áll („nincs dolgozó" helyett). |

### 2.6 Részletező (ügy megnyitva)

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotok |
|---|---|---|---|---|---|---|
| 50 | `‹ Vissza` (title „Vissza a listához (Esc)") | CV:694-695 | | — | mindkettő | |
| 51 | Dolgozó neve (gomb, title „A dolgozó adatlapja") | CV:697-698, 1147-1151 | adatlap párbeszéd | — (nincs `registry.read` ellenőrzés) | mindkettő | Ha nincs dolgozó-rekord: sima szöveg (699). |
| 52 | Alcím: típus · tömeges (N dolgozó) · állapot · EH · ikt. · határidő | CV:662-669, 700 | összefoglaló | — | mindkettő | |
| 53 | `‹` `N / M` `›` (title „Előző/Következő ügy a listában") | CV:630-644 | lépkedés a szűrt listában | — | mindkettő | Csak az Ügyek nézetből nyitott ügynél (631). Végén `disabled`, ok nincs megadva. 700 px alatt a `N / M` eltűnik (cases.css:486-488). |
| 54 | Fülek `Idővonal`, `Enter Hungary` | CV:705-706 | | — | mindkettő | A fül EH-nál elrejti a műveletsort (679). Ügyváltáskor megmarad (CV:63). |
| 55 | Törzs: `Az ügy már nem létezik.` | CV:653 | | — | mindkettő | |
| 56 | `Adatok szerkesztése` | CV:681, 1184-1187 | ügy űrlap | `cases.write` | mindkettő | Műveletsor **teljesen** rejtve HRBP-nál és EH-fülön (679). |
| 57 | `Státusz rögzítése` | CV:682, 1192-1195 | státuszléptetés | `cases.write`; lezárt ügyen rejtve | mindkettő | Lezárt ügynél a gomb eltűnik, de a miértet nem mondja ki. |
| 58 | `Iratok elkészítése` (title „Az ügy iratai az ügytípus listája szerint") | CV:683-684, 1083-1084 | | `docgen.generate` ÉS `cases.write` (a műveletsor miatt) | mindkettő | |
| 59 | `Díj a kötegbe` | CV:685, 1178-1182; TV:461-476 | díj átutalási kötegbe | `cases.write` (a `transfers.use`-t **nem** nézi) | mindkettő | Ha már kötegben: warn toast „Ez az ügy már a(z) … kötegben van" (TV:464). Siker: toast. A gomb után a felhasználó **nem kerül át** az Átutalások nézetre. |
| 60 | `Tömeges ügy (N dolgozó)` (title „A köteg dolgozói együtt — dokumentumok generálása") | CV:686-687, 1169-1173 | köteg megnyitása | `cases.write` | mindkettő | Csak kötegnél. |
| 61 | `Ügy törlése` (piros, jobbra) | CV:688, 1189-1190; CSS cases.css:232-233 | | `cases.write` | mindkettő | A `Díj a kötegbe` / `Iratok elkészítése` közelében, de jobbra tolva. |

### 2.7 Idővonal (CT)

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotok |
|---|---|---|---|---|---|---|
| 62 | Fejléc (típus, állapot, „új engedély: …-ig", „iktatószám", „EH") | CT:293-302 | | — | mindkettő | |
| 63 | Teendők-blokk „Teendők az engedélyezés után (N/M kész)" + jelölők | CT:251-276; kötés CV:1014-1017 | pipálható teendők | `cases.write` (különben `disabled`) | mindkettő | A `okmany` jelölő **mindig** tiltott (266); a többi tiltott ír nélkül; **ok nincs írva**. Késés: `.is-late`. |
| 64 | Gombok: `Bejelentés az EH-n` / `Bejelentés: <EH>` / `Bejelentés megnyitása`, `SAP-táblázat`, `Sorozatszám rögzítése` | CT:243-248, 270-272; CV:1018-1022 | | `cases.write` (írásnál rejtve, 256) | mindkettő | |
| 65 | Benyújtási sáv: jelvény (`Még nem nyílt meg`, `Beadható`, `Sürgős`, `Lekésve`, `Beadva`), sáv, rovátkák (title: dátum), „Ma" jelző, dátumcímkék | CT:136-171 | | — | mindkettő | Csak meghosszabbításnál, nyitott ügynél (291). Szín + szöveg. |
| 66 | Idővonal-pontok (`●` megtörtént, `▲` határidő, `○` számított, `◆` ma) + `számított` jelvény + „utólag rögzítve: dátum" | CT:175-241 | | — | mindkettő | Üres: „Ehhez az ügyhöz még nincs esemény." (305). Sok esemény (100+): **mind kirajzolódik**, nincs lapozás/összecsukás. |
| 67 | `javít` | CT:219-222; kötés CV:1198-1204 | bejegyzés szerkesztése | `cases.write` | mindkettő | 10 px, **alapból átlátszó** (`opacity:0`, cases.css:498-503), csak hover/fókusz mutatja. |

### 2.8 Enter Hungary panel (EH)

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotok |
|---|---|---|---|---|---|---|
| 68 | Név, `Jogcím` legördülő (`— válassz jogcímet —`) | EH:154-162 | | — | mindkettő | A jogcím **nem mentődik** (csak memória, EH:24, 265), de ezt nem írja ki. Saját űrlapú típusnál nincs. |
| 69 | `EH-szám` mező (placeholder „szám vagy az EH-oldal címe") | EH:146-152, 271-282 | EH-szám rögzítés | `cases.write` (különben `disabled`) | mindkettő | HRBP-nál tiltott, ok nélkül. Ütközésnél error toast + visszaállítás (279-280). |
| 70 | Súgó „N másolható mező · Tab / Enter" (title: „Tab: következő másolható mező · Enter: másol és továbblép · F2: szerkesztés · Esc: elvet") | EH:179-180 | | — | mindkettő | A billentyűk csak hover-title-ben, 10 px (cases.css:371). |
| 71 | `Kézi mezők elrejtése` / `N kézi mező rejtve` (`aria-pressed`) | EH:181-184, 284-289 | zaj csökkentés | — | mindkettő | Mentődik (`eh_hide_manual`). |
| 72 | `⤢ Fókusz nézet` / `⤡ Kilépés a fókuszból` | EH:185-189, 291-295 | | — | mindkettő | A fókusz nézet elrejti a navigációt (css 382-384). |
| 73 | Sorok: címke (+ `*` kötelező, title „Az EH-n kötelező"), csak olvasható `input`, `⧉` másoló gomb (title „Vágólapra", `tabindex=-1`), megjegyzés-sor | EH:195-250 | másolás Enterrel | — (a másolás); **F2/dblclick szerkesztés: nincs kapu** | mindkettő | Állapotok: `is-copied` (zöld bal csík, csak szín, cases.css:449), `is-missing` (piros címke, `placeholder="hiányzik"`), listás sor (`▾`, „kézzel" / „hiányzik"), kézi sor. Szerkesztés (F2/dupla kattintás): a nyilvántartásba ír (EH:386-388) **jogosultság-ellenőrzés nélkül**. |
| 74 | Panelcímek (`.eh-panel`) | EH:164-166 | csoportcím | — | mindkettő | |

### 2.9 Átutalások (TV)

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotok |
|---|---|---|---|---|---|---|
| 75 | „Kötegek" sáv, sorok (cím, `N tétel · X Ft`, `kifizetve` / `PDF kész` / `előkészítés`, pont) | TV:49-60, 74-85 | köteg választó | **semmi** (`transfers.use` sehol nincs ellenőrizve; `grep` a js/ alatt csak a roles.js-ben van) | mindkettő | Üres: „Még nincs köteg." (56). Sok köteg: korlátlan lista, sáv-görgetés ?. |
| 76 | `Új köteg` | TV:59, 187-191 | | — | mindkettő | |
| 77 | Üres törzs: „Nincs köteg. Hozz létre egyet, vagy az ügylistán egy ügynél nyomd meg a **Díj a kötegbe** gombot." | TV:68-72 | | — | mindkettő | HRBP-nak ez a gomb nincs. |
| 78 | Köteg fejléc: cím, chip (`előkészítés alatt` / `kifizetve — <dátum>`), `PDF kész — <dátum>` chip (title magyarázat), `N tétel · X Ft` | TV:93-104 | | — | mindkettő | |
| 79 | `Ügy hozzáadása` | TV:107, 210, 323-371 | ügyválasztó | — | mindkettő | Az ablakban **nincs kereső**, csak név szerinti ABC-lista (max-height 330 px); az eleve kötegben lévők tiltva és „már a(z) … kötegben" (352). Üres: „Nincs nyitott ügy." |
| 80 | `PDF` | TV:108, 211, 412-441 | | — | mindkettő | `disabled` ha nincs tétel — ok nincs megadva. Futás közben **nincs** jelzés, nincs tiltás. Hibás sornál megerősítő: `Ellenőrizd a PDF előtt` / `Folytatom` / `Mégse` (415-423, 447-448). Mappa-engedély: nincs kérdés, csendben letöltésre vált (428-431). |
| 81 | `Kifizetettnek jelöl` / `Visszanyitás` | TV:109-111, 214-219, 294-320 | | — | mindkettő | `disabled` tétel nélkül, ok nélkül. Dátum: natív `input type=date` (305). |
| 82 | `Napló` | TV:112, 373-410 | | — | mindkettő | Üres: „Üres." (406). Hossz: scroll, nincs szűrés. |
| 83 | `Köteg törlése` (piros) | TV:113, 273-292 | | — | mindkettő | Megerősítő ablak; a `Törlés` gomb **elsődleges** (nem veszélyes) stílusú és **elöl** áll (282-283). |
| 84 | Hibapanel „N sor ellenőrzendő" + max 12 felsorolt, „A hiányos sor nem akadályozza a PDF-et — …" | TV:135-149 | | — | mindkettő | |
| 85 | Tábla: `#`, `Név`, `Szem. sz.`, `Születés` (placeholder ÉÉÉÉ-HH-NN), `Állampolg.`, `Azonosító`, `Összeg` (legördülő, `— válassz —`), `Ügyintéző`, `Közlemény`, `×` | TV:119-177 | szerkesztés helyben | — | mindkettő | A szerkesztés `change`-re ment (198-205). A `Közlemény` hover-title tartalmazza az egészet; hossz > `MAX_REF_LEN`: piros (csak szín, nincs szöveg). Üres: „Nincs tétel a kötegben." (129). Hibás sor: halvány háttér (`.is-bad`). **Nincs `label`/`aria-label` a mezőkön**, a fejléc a táblázat első sorában. |
| 86 | `×` (title „Tétel törlése") | TV:175, 207-208, 253-271 | | — | mindkettő | 22×22 px (transfers.css:149). Megerősítő ablak. |

### 2.10 Tömeges ügy (BulkCase oldal)

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotok |
|---|---|---|---|---|---|---|
| 87 | Fejléc `‹ Vissza`, „Tömeges ügyintézés — Szálláshelyváltozás", alcím | BK:259-267 | | — | mindkettő | Fut generálás közben a Vissza warn toastot ad (187). |
| 88 | 1. lépés „Ügytípus" (legördülő) | BK:218-222 | | — | mindkettő | Rögzítés után `disabled` (ok: a lépés `done`). Egyetlen választható típus. |
| 89 | 2. lépés „Dolgozók (N)": `Dolgozók kiválasztása…` / `Kiválasztás módosítása…`, névcsipek (max 40 + „+N") | BK:224-228, 214-216 | | — | mindkettő | Üres: „Még nincs kiválasztott dolgozó." Üres nyilvántartás: warn toast „A nyilvántartás üres." (412). |
| 90 | Dolgozóválasztó (`ClientPicker`, „Érintett dolgozók kiválasztása") | BK:425-432 | | — | mindkettő | Külső modul (nem leltároztam). |
| 91 | 3. lépés „Új szálláshely": cím mezők, kiváltó nap, hint („az új cím teljes csere … **törlődik**") | BK:230-242 | | — | mindkettő | Hiba: `#bk-err` szöveg („Add meg az új szálláshely adatait.", „A dátum alakja: ÉÉÉÉ-HH-NN."). |
| 92 | 4. lépés `Mi fog változni? — összesítő…` | BK:244-248, 382, 435-477 | | — | mindkettő | Tiltott dolgozó nélkül (246), ok a 2. lépésnél. |
| 93 | Összesítő ablak (`Mégse` / `Jóváhagyom és rögzítem`; `Rögzítés…`) | BK:449-500 | | — | mindkettő | Hiba: error toast + a gomb visszaáll (494-498). Warn: „N dolgozónak már van nyitott … ügye". |
| 94 | Rögzítés-eredmény (`✓ N dolgozó adata mentve, és visszaolvasva…`, `⚠ Visszaolvasáskor eltérés…`) | BK:274-287 | | — | mindkettő | |
| 95 | 5. lépés „Dokumentumok generálása": sablonlista (jelölők, `ügytípus` címke), `Hozzárendelés az ügytípushoz…` link, `Kimeneti mappa` (📁 név), `Iratok elkészítése (N fájl)`, folyamatsáv, állapotsor | BK:289-339 | | `docgen.generate`; különben szöveg „Dokumentumot generálni a mostani szinttel nem lehet." (290) | mindkettő | Nincs sablonmappa: `Sablonmappa engedélyezése` (292-293). Gomb tiltva: nincs fájl / nincs kimeneti mappa / fut; **okot csak a mappa-sor szövege adja részben** (323-324). |
| 96 | Eredmény (`✓ N dokumentum a <mappa> mappában`, hibalista, `Hiányzó adatok naplója`, PDF-hint) | BK:341-358 | | `ui.expert` csak a `PDF készítése a kész iratokból…` gombnál (354) | Szakértő | Egyszerű módban a PDF-útmutató szövege látszik („a mappában kattints duplán a … fájlra", 350-353), a gomb nem. |
| 97 | `Ügytípus-sablonok` ablak (`Mentés`) | BK:542-636 | | — (az Áttekintésen `cases.write`, a CaseDocs-ból `docgen.generate`) | mindkettő | Nincs sablonmappa: `Sablonmappa engedélyezése`. Mentés: `✓` / warn „Mentve erre a munkamenetre (nincs adatmappa)" (630). |

### 2.11 Modális ablakok és megerősítések

| # | Ablak | Hely | Veszélyes gomb | Megjegyzés |
|---|---|---|---|---|
| 98 | `Új ügy` (két csempe: `Egy dolgozó ügyintézése`, `Tömeges ügyintézés`) | CV:894-921 | — | A második tiltva, ha nincs `cases.write`+`registry.write`; title magyaráz (904-905). |
| 99 | `Új ügy` / `Ügy adatai` űrlap (Munkavállaló, Ügytípus, Tartózkodási cél, kiváltó nap, Határidő, EH szám, Iktatószám, Engedély érvényes, Megjegyzés, benyújtási-ablak előnézet) | CF:31-194 | — | Hiba: toast (`Add meg a tartózkodási célt`). Mezőszintű hibajelzés nincs (csak toast + fókusz, 166). |
| 100 | `Státusz rögzítése — <ügy>` | CF:198-298 | — | Kimenetel lezáráshoz kötelező, `(lezárás)` a státusznévben. |
| 101 | `Engedélyezve — a teendők`, `Következő meghosszabbítás előjegyzése`, `Megérkezett az okmány — sorozatszám` | CF:305-327, 392-431, 335-385 | — | Automatikusan nyílnak státusz után (293, 325). |
| 102 | `SAP-táblázat a back office-nak` | CF:445-520 | — | Több ügy egy táblázatba; mentés letöltéssel vagy dolgozói mappába. |
| 103 | `Bejegyzés javítása` | CF:531-604 | — | Az „Rögzítve" mező nem szerkeszthető, szöveg magyaráz (568). |
| 104 | `Engedélytípus pótlása — N ügy` | CF:611-655 | — | |
| 105 | `Ügy végleges törlése` | CV:757-808 | `Végleges törlés` (`btn-danger`) | Sorolja a következményeket. Mégse **elöl**. |
| 106 | `Tömeges ügyek törlése` | CV:814-853 | `Végleges törlés (N ügy)` | Ugyanígy. |
| 107 | `Tétel törlése`, `Köteg törlése` | TV:253-292 | `Törlés` **primary** stílusban, előbb mint a `Mégse` | Ellentétes a CV két ablakával. |
| 108 | `Kifizetettnek jelölés` | TV:294-320 | — | |
| 109 | `Iratok elkészítése` / `Iratok a kijelölt ügyekhez (N)` | DOC:147-208, 303-390 | — | Lásd 3. fejezet és 5. rész. |
| 110 | `Napló — <köteg>` | TV:373-410 | — | |

### 2.12 Toastok (teljes lista)

Kinézet: `app.js:61-68`, `tokens.css:213-225`. Időtartam: **error 4 s, minden más 2,8 s** (67). Nincs kézi bezárás, nincs `role`/`aria-live`. Max szélesség 340 px.

| Típus | Szöveg | Hely |
|---|---|---|
| success | `${N} ügy és ${M} dolgozó mentve` | CV:737 |
| error | `A mentés nem sikerült: …` | CV:740 |
| error | `Az ügy nem található` | CV:759, CF:34, 200 |
| success | `✓ Ügy törölve` | CV:802 |
| error | `A törlés nem sikerült: …` | CV:805, 850 |
| success | `✓ N köteg törölve (M ügy)` | CV:847 |
| success | `✓ Bejelentés megnyitva — határidő: …` | CV:882 |
| warn | `Az Új belépés még nincs megadva: a SAP-táblázat párbeszédében add meg — a „Foglalkoztatás megkezdése" onnan jön.` (hosszú, 2,8 s) | CV:884-885 |
| success | `✓ Jelölve: nem hosszabbítjuk` / `✓ A jelölés visszavéve` | CV:1136 |
| error | `e.message` (nyers hibaüzenet) | CV:882-887, 1016, 1137; CF:191, 602, 383, 429 |
| warn | `Add meg a tartózkodási célt` | CF:166 |
| success | `✓ Ügy mentve` / `✓ Ügy megnyitva` | CF:188 |
| warn | `Add meg, meddig érvényes az új engedély (a határozatban áll)` | CF:277 |
| success | `✓ Státusz rögzítve` | CF:291 |
| warn | `Az azonosító nem lehet üres` | CF:377 |
| success | `✓ Azonosító rögzítve`, `✓ Következő meghosszabbítás előjegyezve`, `✓ Bejegyzés javítva` | CF:381, 428, 600 |
| success/warn/error | `✓ SAP-táblázat mentve: …` / `letöltve`; warn `Üresen maradt — <név>: <oszlopok>` (2,8 s); error `A SAP-táblázat nem készült el: …` | CF:511-517 |
| success/error | `Minden kiadási és hosszabbítási ügynek van típusa`; `✓ N ügy típusa rögzítve`; `N ügy mentve, M nem: …` | CF:617, 651-652 |
| warn | `A generálás még fut — várd meg a végét.` | BK:187, DOC:158 |
| warn | `A nyilvántartás üres.` | BK:412 |
| error/success | `A mentés nem sikerült: …`; `✓ N dolgozó rögzítve, M ügy megnyitva`; `⚠ A rögzítés részben sikerült — nézd meg a részleteket` | BK:489-498 |
| error | `A kimeneti mappához nincs engedély — a Dokumentumok fülön állítsd be.` | BK:509, DOC:411 |
| warn | `Dokumentumot generálni a mostani szinttel nem lehet.`; `Nincs kijelölt ügy.` | DOC:139-140 |
| success/warn | `✓ N irat elkészült` / `Kész — N hiba` | DOC:435 |
| error | `A hosszabbítás adatainak mentése nem sikerült — nem generáltam: …` | DOC:417 |
| success | `✓ N dolgozó hosszabbítási adata mentve` | DOC:464 |
| success/error | `✓ EH-szám mentve: …` / `✓ EH-szám törölve`; `✓ Mentve: <mező>`; hibánál `e.message` | EH:277-280, 389-400 |
| semleges (`''`) | `A köteg visszanyitva`, `Tétel törölve`, `Köteg törölve` | TV:217, 268, 289 |
| success | `N tétel hozzáadva`, `✓ Kifizetettként rögzítve`, `✓ <PDF> — <hova>` | TV:369, 316, 434 |
| warn | `Ez az ügy már a(z) … kötegben van` | TV:464-465 |
| success | `✓ Új köteg: … — a(z) … kötegből már PDF készült` / `✓ Hozzáadva a(z) … köteghez` | TV:472-474 |
| error | `A PDF nem készült el: …` | TV:438 |
| success | `✓ Ügytípus-sablonok mentve` / warn `Mentve erre a munkamenetre (nincs adatmappa)`; error | BK:629-633 |

### 2.13 Betöltésjelzők, mappa-kérdések

| Elem | Hely | Állapot |
|---|---|---|
| `Mentés…` (xlsx) | CV:723 | van |
| `Rögzítés…` (tömeges) | BK:495 | van |
| Folyamatsáv + állapotsor (tömeges generálás) | BK:334-336, 516-519 | van |
| Folyamatsáv + állapotsor (CaseDocs) | DOC:363-364, 425-429 | van |
| PDF-készítés (átutalás) | TV:412-441 | **nincs kezelve** (nincs jelzés, nincs tiltás) |
| Fül első rajzolása, nagy adat | CV:932-984 | **nincs kezelve** (szinkron `innerHTML`, nincs jelzés) |
| Kimeneti mappa-engedély (böngésző kérdése) | BK:508, DOC:410, CF:501 | A felhasználó a kattintásra kapja a böngésző-ablakot; elutasításnál error toast a Dokumentumok fülre irányít |
| Sablonmappa-engedély | BK:292-293, 577-580; DOC:309-317 | `Sablonmappa engedélyezése` gomb (technikai magyarázat: „a böngésző indulásonként elveszi") |
| Átutalás-PDF mappa | TV:428-431 | **némán** letöltésre vált, ha nincs engedély |
| Adatmappa (a teljes fülhöz) | CV:937-940 | szöveges kérés, gomb/link nélkül |

---

## 3. Szövegek

### 3.1 Szakszó a felhasználónak szóló szövegben

Jelölés: **Sz** = szakmai és elkerülhetetlen (hatósági/folyamat-fogalom), **T** = technikai, eltávolítható/átfogalmazható.

| Szöveg | Fájl:sor | Besorolás |
|---|---|---|
| „Mentés xlsx-be" és title „…mentése xlsx-be" | CV:285-286 | T (fájlformátum) |
| „EH szám", „EH", „Enter Hungary", „EH-szám", „Bejelentés az EH-n" | CV:326, 706; CT:246, 300; EH:148 | Sz (hatósági portál) |
| „iktatószám", „ikt." | CV:329, 667 | Sz |
| „OIF érkeztetésétől" | CD:468 | Sz (hatóság) |
| „K2", „K2-döntés — teendő", „Nincs még ügye — K2 döntésre vár" | CD:118, 358, 411 | Sz (belső szerepkör; új felhasználónak nem világos) |
| „SAP-táblázat", „SAP-ticket leadva", „SAP-táblázat a back office-nak" | CT:271; CF:470, 485 | Sz (belső folyamat) |
| „Ügytípus-sablonok…", „sablon", „Sablonmappa engedélyezése", „A sablonmappához nincs hozzáférés (a böngésző indulásonként elveszi)" | CV:971; BK:292-293, 557 | T |
| „Kimeneti mappa", „<code>03_Bejelentesek\\02_Szallashelyvaltozasok\\<hónap></code>", „01_Elokeszitett mappájába" | BK:321, 328; DOC:362 | T (mappaszerkezet) |
| „PDF", „PDF készítése a kész iratokból…", „konvertáló szkript … nincs beállítva … a Dokumentumok fül „PDF összefűzés" kártyáján", `<code>SCRIPT_OUT</code>` | TV:108; BK:350-355 | T (a PDF maga Sz) |
| „A törlés a `data/backup/` mappából állítható vissza, ha adatmappát használsz." | CV:783-786, 835-836 | T |
| „visszaolvasva a nyilvántartásból", „Visszaolvasáskor eltérés — ezek NEM kerültek a tárolóba … Ellenőrizd az adatmappát" | BK:280, 285-286 | T |
| „a változásnaplóban „tömeges ügyintézés" forrással" | BK:472-473 | T |
| „nincs szótári pár — az EH magyar alakot kér" | EH:77 | T |
| „<N> karakter → az EH <M>-re vágja" | EH:80 | T/Sz |
| „Ez az audit-nyom, nem módosítható." | CF:568 | T |
| „Hiányzó adatok naplója", „N dokumentumban maradt üres mező" | BK:356-357; DOC:401-402 | T |
| „Szem. sz.", „Állampolg.", „Azonosító", „Ügyintéző" (= `handler`), „Közlemény" | TV:122-123 | rövidítések; Sz |
| „Díj a kötegbe", „köteg" (tömeges kötegek ÉS átutalási kötegek ugyanígy) | CV:685, 975; TV:49-60 | Sz/belső szó, kétértelmű |
| „Kifizetettnek jelöl", „Visszanyitás" | TV:110-111 | Sz |
| „vis maior" | CF:151 | Sz |
| „sorozatszám", „okmány" | CF:272, 342 | Sz |
| „Tartózkodási cél", „Kimenetel", „Engedély érvényes (a határozat szerint)" | CF:59, 224, 232 | Sz |
| „Jogcím", „kézi mezők", „kézzel", „Fókusz nézet" | EH:156-157, 184-189, 229 | Sz/T |
| „Dokumentumok generálása" (lépéscím) | BK:250 | T („generálás"); a gomb „Iratok elkészítése" — **két szókincs** |
| „handle", „DOCX", „JSON", „OIF"-on kívül: **nem látható felhasználói szövegként** a cases mappában (a `loadHandle`, `docx` csak kód és id) | — | — |

### 3.2 Emoji és ikonként használt Unicode-jelek

| Jel | Hely | Funkció |
|---|---|---|
| ✓ | CV:802, 847, 882, 1136; CF:188, 291 stb.; BK:197, 280-281, 346, 491; DOC:229, 435, 464; TV:316, 369, 434, 472-474 | siker (toast, lépés-készre, eredmény) |
| ⚠ | BK:285, 490 | figyelmeztetés (szövegben + toastban) |
| 📁 | BK:323; DOC:360 | mappa-ikon a mappanév előtt (emoji) |
| ⤢ / ⤡ | EH:189 | fókusz nézet be/ki |
| ⧉ | EH:247 | másolás (a gombnak `title="Vágólapra"`, nincs `aria-label`) |
| ▾ | EH:216 (`aria-hidden`), cases.css:`.cv-tipusszuro > summary::after` | legördülő jelzés |
| ‹ › | CV:639, 642, 651, 694; BK:260 | vissza / lépkedés |
| ▲ ▼ | CV:311, 575 | rendezési irány |
| ● ▲ ○ ◆ | CT:176-179 | idővonal-pontok típusa (a `▲` kétszeres jelentés: rendezés nyíl és határidő) |
| × | TV:175 | tétel törlése (title „Tétel törlése", nincs `aria-label`) |
| → | BK:466; EH:80 | változás nyíl |
| · | több helyen | elválasztó |
| — | több helyen | tagolás és „nincs adat" |
| „ ” | több helyen | idézőjel |

---

## 4. Beágyazott stílusok

Összesen (js/modules/cases/*.js): **`style="` 49 sor**, **`.style.` 6 sor**. CSS-ben (`cases.css`, `transfers.css`) nincs `style=`, mert ott szabályok vannak. Az `app.js:104` a `showDialog` törzsére is `style="flex:1;overflow-y:auto;"`-ot tesz.

Megoszlás (`style="` sorok): TV 19, CF 15, CT 7, DOC 5, CV 2, BK 1, EH 0, CD 0.

| Minta | Fájl:sor | Jelleg |
|---|---|---|
| `style="font-size:13px;margin-bottom:10px"` | CV:768, 821 | kódolt betűméret a párbeszéd-szövegen |
| `style="font-size:13px;margin:0 0 8px"` / `font-size:12px;color:var(--c-muted);margin:0` | TV:258-260, 276-278, 304-306, 342, 389 | kódolt betűméret + margó |
| `style="font-size:12.5px;margin-bottom:8px"`, `font-size:11.5px;color:var(--c-muted)`, `font-size:11px;…` | CF:312-319, 344, 405, 415, 479, 635 | 11-12,5 px kódolt, 11 px kis szöveg |
| `style="background:var(--c-amber-bg,#fdf6e3);border:1px solid var(--c-amber);border-radius:8px;padding:8px 10px;…"` | TV:300-301 | kódolt hex tartalék és méret |
| `style="max-height:52vh"` | BK:458; DOC:334 | kódolt magasság |
| `style="max-height:330px"` / `360px` | TV:344, 391 | kódolt px magasság |
| `style="max-height:180px;overflow-y:auto"` | TV:418 | |
| `style="min-height:30px; opacity:.6"` (feltételes) | TV:346-347 | tiltott sor halványítása |
| `style="width:26%"`, `white-space:normal`, `max-width:320px;margin-top:4px` | DOC:336, 339, 351 | |
| `<col style="width:28px">…<col style="width:150px">`, `width:290px` | CF:466, 625 | |
| `style="display:none"` (kezdeti elrejtés) + `.style.display = …` | CF:223, 231, 550; JS: CF:123, 268-269, 583 | állapot-váltás stílussal (nem osztállyal) |
| `style="left:${…}%;width:${…}%"`, `style="left:…%;transform:translateX(…)"` | CT:153-167 | **dinamikus pozíció** — indokolt |
| `style="background:${szin}"`, `style="color:${pontSzin(p)}"` | CT:144, 226 | dinamikus szín — indokolt |
| `bar.style.width = pct + '%'` | BK:518; DOC:428 | dinamikus folyamatsáv — indokolt |
| `style="font-size:12px;padding-top:6px;color:var(--c-muted)"` | CF:564 | |

---

## 5. Megfigyelések (javaslat nélkül, súlyosság szerint)

### Magas

1. **Írás nélküli szinten néma gombok és sorok.** HRBP-nál (`cases.read`, nincs `cases.write`) a Dolgozók-sor (CV:581-583, kurzoros, tabindex 0, title „Új ügy nyitása") és az Áttekintés `Ügy nyitása` / `Átvétel` / `Visszavétel` gombjai (CD:363, 386, 418-421) látszanak, a kattintás viszont **csendben visszatér** (CV:1113, 1122, 1133, 1141, 1143). A felhasználó nem kap sem hibát, sem magyarázatot.
2. **Az Átutalások nézetnek nincs kapuja.** A `transfers.use` művelet csak a `roles.js`-ben él (36-42, 82), a UI sehol nem nézi. Aki látja a fület (HRBP is), szerkesztheti a tételeket (TV:154, 166), törölhet tételt/köteget (TV:113, 175), PDF-et készít és kifizetettnek jelöl (TV:108, 111). A `Díj a kötegbe` gomb viszont `cases.write`-hoz kötött (CV:679-685), tehát a két helyen eltérő a szabály. Az adatréteg (`transfer-repo.js`) sem ellenőriz jogot.
3. **Az EH-panel F2/dupla kattintásos szerkesztése nyilvántartási adatot ír jogosultság-ellenőrzés nélkül** (EH:312, 350-357, 386-388): a `cases.write`-ra csak az EH-szám mező van letiltva (EH:151). Az `EmployeeRepo.update` sem hív `Auth`-ot. A szerkeszthetőséget semmi nem jelzi vizuálisan az olvasó szinten.
4. **A párbeszédek nem hozzáférhetők billentyűzettel/képernyőolvasóval.** `showDialog` (app.js:99-110): nincs `role="dialog"`, `aria-modal`, `aria-labelledby`, fókuszcsapda, fókusz-áthelyezés a megnyitáskor, fókusz-visszaadás zárásakor; **nincs Esc-bezárás** (a cases mappa Esc-kezelője csak a részletezőt viszi vissza, CV:101-113, de nyitott párbeszédnél kifejezetten kilép, 104-105). A cím egyszerű `div` (103). Az ablak húzható, de a fogópont nem billentyűzetről elérhető (71-96).
5. **Törlő gomb elsődleges stílusban, a Mégse mögött/előtt eltérően.** Átutalásban a `Törlés` a `btn-primary` (TV:262, 282) és a `Mégse` előtt áll, míg az ügy-/kötegtörlésnél `btn-danger` + `Mégse` elöl (CV:788-789, 838-839). A kifizetett köteg törlése (a bizonyíték elvesztése, TV:279-281) a gyengébben jelölt változat.
6. **A „Díj a kötegbe" és az „Ügy törlése" ugyanabban a sorban, azonos méretű gombként** (CV:679-689). A törlés csak jobbra tolva és piros színű (cases.css:232-233); a sor az egyetlen hely, ahol az ügy összes művelete van, 6-7 gombbal.
7. **`Mentés xlsx-be` mindig látható, kapu nélkül és az Átutalások/Tömeges oldalon is** (CV:285-286, 720-745). A felirat nem mondja meg, mi kerül bele; a title igen („Ügyszámok, iktatószámok és a dolgozói adatok"). A dolgozói adatok exportja `registry.read` ellenőrzés nélkül indul ?.

### Közepes

8. **Letiltott gombok ok nélkül:** `Iratok a kijelöltekhez` (CV:447-448: a title ugyanaz, tiltva is), `Kijelöltek törlése` (CV:503), `‹`/`›` (CV:637, 640), `PDF` és `Kifizetettnek jelöl` tétel nélkül (TV:108, 111), `EH-szám` mező olvasó szinten (EH:151), `Teendők` jelölői (CT:266), `Munkavállaló` szerkesztéskor (CF:46), `Mi fog változni?` (BK:246), `Iratok elkészítése` (BK:332, DOC:290; részben szövegek).
9. **Rejtett írógombok magyarázat nélkül; üres lista útmutatója a rejtett gombra mutat.** Az üres Tömeges lista „Új ügy → Tömeges ügyintézés" (CV:498), az üres Átutalások „**Díj a kötegbe** gombot" (TV:70-71) olyan gombot nevez meg, ami HRBP-nak nincs; az Ügyek nézet üres szövege („Nincs a szűrésnek megfelelő ügy.", CV:443) sem mond semmit az új ügy nyitásáról vagy a szűrők törléséről.
10. **Az Ügyek nézet minden jelölésnél, kereséskor és szűrőváltáskor a teljes táblát újrarajzolja** (CV:994-998, 1072-1075, 1077-1080). A jelölőnégyzet fókusza elvész; a kereső a rajzolás után kapja vissza a fókuszt (996-997). A `szurtLista` a kereséskor az összes ügyre külön lekéri a dolgozó nevét (CV:207-210), a rendezés is (251). 500+ ügynél lapozás/virtualizálás **nincs**; hatása mérés nélkül ?.
11. **Teljes oldalas újrarajzolás minden adatváltozásra** (CV:115-119: `CaseRepo.onChange`, `EmployeeRepo.onChange`): a nézeten belüli félkész állapot (például a „típus" legördülő nyitott állapota, jelölések) csak részben marad meg; a görgetés megmarad (944-983), de a fókusz nem.
12. **Toast: `warn` típus is csak 2,8 s** (app.js:67), pedig hosszú és fontos szöveget hordoz (CV:884-885, CF:513 „Üresen maradt — <nevek>: <oszlopok>"). Nincs bezárás gomb, nincs `aria-live`/`role` (index.html:132), nyers `e.message` több helyen (pl. CV:882-887).
13. **Szín mint egyetlen jelző:** sorkiemelés lejárt/sürgős (bal csík, cases.css:237-238; a határidő-szöveg `CaseRepo.deadlineText` tartalma ?), `Tömeges` szűrő be/ki (csak szín + `aria-pressed`, CV:423-425), EH `is-copied` (zöld csík, cases.css:449), `Közlemény` hossza (piros, TV:173; a hosszt nem írja ki), `is-bad` sor (TV:158; a panel viszont felsorolja), `tv-row__dot` (TV:78; mellette szöveg van), idővonal-pontok színe (CT:182-196; ikon alakja is megkülönböztet).
14. **A `Megnyitás` / `Ügy nyitása` felirat átlátszó, amíg nincs hover/fókusz** (cases.css:259-265; CV:495, 590). Érintőképernyőn és az egyszerű módban nem látszik, hogy a sor kattintható.
15. **A rendezhető fejlécek (`th`) csak egérrel használhatók**: nincs tabindex, `role`, `aria-sort`, billentyűkezelés (CV:309-311, 573-575, 1038-1055).
16. **A `típus?` jelvény nem fókuszolható** (span, CV:380, 1087-1090) és ír nélküli szinten a kattintás se a pótlást, se a sort nem nyitja.
17. **Címkézetlen mezők:** kereső (CV:414, 599), `Jogcím` select (EH:156, van `<label>`, rendben), átutalás-táblázat mezői (TV:154, 166), `⧉` és `×` gombok (EH:247; TV:175: csak `title`), sorjelölők (CV:375, 434: csak `title`).
18. **Az Ügyek nézet szűrő-állapota nem mentődik** (CV:75), a keresés a Dolgozók nézettel közös (CV:545-548, 200), tehát a nézetváltás átviszi a keresőszöveget. A keresőt a `valt` nem üríti (CV:857-862).
19. **Az `Új ügy` gomb csak az Ügyek és Dolgozók nézetben van** (CV:446, 617). Az Áttekintésen, a Tömeges és az Átutalások nézetben nincs; az Új ügy űrlapban a *Munkavállaló* alapja az ABC-ben első dolgozó (CF:37), nem üres, ezért elfelejthető kiválasztani.
20. **A „Státusz rögzítése" a lap- és állapotfüggő** (CV:679, 682): az Enter Hungary fülön a teljes műveletsor eltűnik, lezárt ügynél a státuszgomb tűnik el — egyik esetben sincs szöveg, ami megmondja, miért.
21. **Két szókincs ugyanarra:** „Iratok elkészítése" (CV:684, 447; BK:332; DOC:154) és „Dokumentumok generálása" (BK:250), „generálás" (BK:187 toast); „irat" / „dokumentum" / „fájl" (BK:332 „N fájl"). A „köteg" egyszerre tömeges ügy-csoport (CV:975) és átutalási köteg (TV:50-60); a „Kötegek" nézetnév kontextus nélkül kétértelmű, a `Tömeges ügyek` fül „köteg" oszlopneveket használ a lábléc számlálójában („N köteg", CV:505).
22. **Lezárt ügyek `opacity:.6` a teljes soron** (cases.css:238), a szöveg kontrasztja ezzel csökken (a `--c-muted` 11 px szöveg is halványul). Pontos kontrasztarány nem mérve ?.
23. **`.cv-id.is-none` (a „—" azonosító-hiány) színe `var(--c-border)`** (cases.css:273), tehát alig látható (CV:330); a „semmi nincs" és a „hiányzik" között így csak a borostyán szín különbözik, nem a szöveg.
24. **Sok 9-11 px-es szöveg:** `.cv-th__arrow` 9 px, `.ct-line2` 11, `.eh-hint` 10 (itt van a billentyű-súgó), `.cf-field > small` 10, `.ct-edit` 10, `.bk-tag` 10, `.tv-row__status` 10, `.tv-table th` 10, `.dash-stat__hint` 10 (cases.css:112, 117, 371, 459, 496-503, 556, 690; transfers.css:79, 123). 1366 px-en a sűrű táblázatok (Átutalások 10 oszlop + 250 px sáv, `.tv-table` 12 px) ezzel együtt olvashatóbb szélesre (a `.tv-tablewrap` vízszintesen görget, transfers.css:118); a ténylegesen megjelenő törés 1366-on ?.
25. **Eszköztár 1366 px-en:** a kereső (`flex:0 1 320px`) mellett a szűrők legfeljebb 6 + 4 állapot + Teendő + Tömeges + Ügytípus + Típus pótlása = 14 elem lehet egy `flex-wrap` sorban (cases.css:187-190); a tényleges sortörések száma ?.
26. **A Tömeges ügy oldalon a „Vissza" és a lezárás:** a félig kitöltött oldalról a `Vissza` (BK:187, 363) **nem kérdez**: a beírt adat elvész, ha még nem volt rögzítés; ugyanígy az Esc-nek nincs hatása (CV:102 `state.tomeges`).

### Alacsony

27. **A részletező címsora a nézet nevét nem mutatja**, és nincs breadcrumb: honnan jött a felhasználó (Áttekintés/Ügyek/Dolgozók), csak a `‹ Vissza` mondja (CV:694); a `‹ N / M ›` csak az Ügyek nézetben (630-632).
28. **Az Idővonal 100+ eseménynél végig kirajzolódik** (CT:311-313, nincs lapozás/összecsukás), a javító gomb (10 px, `opacity:0`) soronként ott van (CT:219-222).
29. **Az Áttekintés listái korlátlanok** (CD:362, 446, 471, 498, 516; csak a „Vezető nélkül" 40-nél vág, CD:334). 100+ tételnél a lap nagyon hosszú, nincs „mutass többet".
30. **Átutalás ügyválasztó keresés nélkül** (TV:323-371): 500+ nyitott ügynél csak görgethető ABC-lista, 330 px magas; a már kötegben lévők tiltva (352).
31. **Az Új ügy űrlap hibái csak toastban** (CF:166, 190-192): nincs mezőszintű jelölés; a `Tartózkodási cél` kötelező jelzése csak a címkében (CF:59).
32. **A „Mégse" és „Rendben" gombok sorrendje nem egységes** (CV:788 Mégse elöl; TV:262 az elsődleges elöl; CF:106 Mégse elöl).
33. **Mappa-engedély kérése másik fülre utal** („a Dokumentumok fülön állítsd be", BK:509, DOC:411), miközben a felhasználó egy félig kitöltött ablakban áll.
34. **Az `Alt+L`/bal sáv a feladatleírásban szerepel, a kódban nincs** (CV:6-27); ha a felhasználói dokumentáció vagy súgó említi, eltér a valóságtól ?.
35. **Dupla `id` két nézetben** (`cv-search`, `cv-new`: CV:414, 599, 446, 617): egyszerre csak egy nézet él, ezért ma nem ütközik.
36. **A `Kimeneti mappa` sor 📁 emojit használ** (BK:323; DOC:360) — az egyetlen emoji a mappában, a többi jelző szöveges Unicode.
37. **A Tömeges kötegsorban az „Állapot" szöveg a „Megnyitás" mellett csak hover-re egészül ki** (CV:492-495), a sor `title` „A köteg megnyitása" nem ad új információt.
38. **Az EH-panel billentyű-útmutatója csak `title`-ben és 10 px-en áll** (EH:179-180), pedig a teljes munkafolyamat (Tab, Enter, F2, Esc) erre épül; a `Fókusz nézet` állapot Esc-vel zárul (CV:110), de ezt csak a gomb `title`-je mondja (EH:187).
39. **A `Tömeges` szűrőkapcsoló nem mondja, hogy ha kikapcsolod, elrejt** (CV:423-425); a title csak a bekapcsolt állapotot írja le.
40. **Előjegyző és tájékoztató ablakok automatikusan nyílnak a státusz rögzítése után** (CF:293, 325), két egymás utáni modális ablak (`Engedélyezve — a teendők`, majd `Következő meghosszabbítás előjegyzése`) kétlépéses `Rendben` → `Előjegyzem` sorozatot követel.
