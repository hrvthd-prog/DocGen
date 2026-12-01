> **Melléklet a [TERV-ux-felulvizsgalat.md](../TERV-ux-felulvizsgalat.md)-hez** (2026-12-01, `v10.121`). Részletes leltár, amelyet
> egy segéd-ügynök (sonnet) készített a kód **olvasásával**; a fájl:sor hivatkozások a v10.120-as kódra
> vonatkoznak. A „?”-lel jelölt pontok nem ellenőrzöttek. A tervbe emelt fő állításokat a fő session
> böngészőben is igazolta — azok a terv 4. fejezetében „igazolva” jelzést kapnak. Ez nem terv, hanem bizonyítékgyűjtemény.

# UI-leltár: Hosszabbítások és Beállítások fül

Készült: 2026-12-01, csak olvasással. Repó: `C:\dev\munka\aumovio\docgen`.
Forrás: `js/modules/hosszabbitas-view.js` (HV), `js/modules/settings/settings-view.js` (SV),
`js/modules/leaders-ui.js` (LU), `js/services/hosszabbitas.js` (HS), `js/schema/roles.js` (RO),
`js/app.js` (APP), `css/hosszabbitas.css`, `css/app.css`, `index.html`.
A „?” azt jelöli, hogy a kódból nem dönthető el (böngészőben kell megnézni).

Általános megjegyzések, amelyek az összes táblára igazak:

- **Egyszerű / szakértő mód:** a két fájlban (HV, SV, LU) **nincs egyetlen `expert-only` osztály sem**
  (a repóban csak `docgen.js:587` használja). Minden elem mindkét módban látszik; a mód csak a
  `ui.expert` jogtól függ (`APP:220`), és ezeket a füleket nem érinti. Az elemtáblák „Mód” oszlopa
  ezért mindenütt: **mindkettő**.
- **Toast:** `APP:61-68`. Hiba 4 s, minden más (siker, figyelmeztetés) 2,8 s; kézzel nem zárható, nincs sorban állás.
- **Dialógus (`showDialog`):** `APP:99-114`. Esc-kezelés nincs (az `APP`-ban és a `js/*.js` fájlokban nincs `Escape`);
  az overlay-ra kattintás bezárja (`APP:121-123`). Csak a `promptDialog` (SV:593-596) kezeli az Esc-et, és csak fókuszban lévő beviteli mezőnél.
- **Tábla-komponens:** a Hosszabbítások listái `ClientPicker.inline` (`vendor/client-picker.*`), belső görgetéssel
  (`.cp-inline .cp-table-wrap { max-height: 58vh }`, `client-picker.css:451`). Van keresés (`client-picker.js:911`),
  szűrők törlése (`:945`), oszloplista, mentett nézet (`storageKey`). Üres szűrési eredmény: „Nincs találat” (`:380`).
  Lapozás/virtualizálás a kódban nem látszik (`?` 300 sornál a renderelési sebesség).
- A Beállítások fül a fülkapun át akkor látszik, ha `settings.schema` VAGY `settings.ehcontact` VAGY `leaders.manage` (`APP:25-28`).
  A Hosszabbítások fül: `renewals.read` VAGY `renewals.read.own` (`APP:30`).

---

## 1. Képernyő-szerkezet

### Hosszabbítások fül (`HV:83-155`)

Fentről lefelé, egyetlen oszlop (`.workspace-col`):

1. (feltételes) piros `hs-alert` sáv, ha a döntésnapló sérült/nem olvasható (`HV:99-101`).
2. Kártya **Döntésre vár**: darabszám, bevezető szöveg (szintenként más), 8 színes sáv jelmagyarázata, tábla, eszköztár (`HV:102-113`).
3. Kártya **Döntések**: „Korábbi körök is” jelölő; két szakasz (✔ Hosszabbít / ✖ Nem hosszabbít), mindkettő saját tábla és eszköztár (`HV:114-128`).
4. Kártya **Adatminőség** (csak `renewals.read`; `HV:129`, `359-388`).
5. Kártya **Teljes napló** (csak `renewals.read`; `HV:130-142`).
6. Fejléc: csengő (`#header-bell`, `index.html:72`) → **Összesítő** ablak; belépéskor magától megnyílik, ha van olvasatlan tétel (`HV:77-80`).
7. Ablakok: Döntés (414), Jegyzet (475), Előzmény (497), Összesítő (577).

Fő munkafolyamat kattintásszáma:

- **K2-döntés egy dolgozóra:** fül (1) → sor kijelölése (1) → „Döntés…” (1) → rádió „Hosszabbít/Nem hosszabbít” (1) → „Rögzítés” (1) = **5 kattintás**.
  Dupla kattintás a soron (`onRowOpen`, `HV:268-269`) megnyitja a döntésablakot: fül + 2 (dupla) + rádió + Rögzítés = 5 kattintás, de 4 gesztus. Indoklás csak akkor kötelező, ha az ügy már fut (`HV:422`, `440`).
  Egyszeri kattintás a soron: kijelölés (`?` — a picker alapműködése).
- **HRBP a K2 nevében:** ugyanaz az 5 lépés; a dolgozót a teljes listából kell megtalálni (keresés: +1–2), plusz opcionális „Forrás” legördülő és megjegyzés (`HV:442-447`). A HRBP-t az ablak felső sávja jelzi: „HRBP-ként <K2> nevében rögzítesz. A K2 értesítést kap róla.” (`HV:434`).

### Beállítások fül (`SV:39-148`)

Kártyasorrend egy teljes jogú adminnál (mind egy oszlopban, nincs belső navigáció/horgony/összecsukás):

1. Szintek és jogosultságok (`SV:159-260`) — `accounts.manage`
2. Fiókok és szintek (`SV:311-395`) — `settings.schema` + `accounts.manage`
3. Vezetők és csapatok (`SV:509-557`) — `leaders.manage`
4. Jogosultsági napló (`SV:625-671`) — `settings.schema` + `accounts.manage`
5. Adatmezők (`SV:51-71`, lista `915-1014`) — `settings.schema`
6. Szótár (`SV:73-117`) — `settings.schema`
7. Enter Hungary — okmány átvétele (`SV:680-708`) — `settings.ehcontact`
8. Hosszabbítások — sávhatárok (`HV:627-649`, hívás `SV:122`) — `settings.schema`
9. Verzió (`SV:727-747`) — nincs kapu, ha az `APP_VERZIO` megvan

Fő munkafolyamatok kattintásszáma (admin):

- **Új fiók szinttel és PIN-nel:** Beállítások fül (1) → görgetés a „Fiókok” kártya aljára (a lista alá, `SV:374`) → név mező (1 + gépelés) → „Szint” legördülő (alapértelmezett: Ügyintéző, `SV:381`; váltás 1–2) → PIN mező (1 + gépelés) → „Fiók felvétele” (1) = **5–6 kattintás + 2 gépelés**; Enter nem küld (csak `click` kötés, `SV:476`).
- **Egy jog elvétele egy szinttől:** fül (1) → a rács megkeresése a 19 sorban/több oszlopban → a jelölőnégyzet (1) = **2 kattintás**, megerősítés nélkül, azonnali mentés (`SV:274-278`).
- **Új saját szint:** fül (1) → „Szint felvétele, átnevezése, törlése” lenyitása (1, `SV:225`) → név (1 + gépelés) → jogok (n × 1 a 19 jelölő közül, `SV:193-197`) → „Szint felvétele” (1) = **4 + n kattintás**; mentés után az egész fül újrarajzolódik és a `<details>` visszacsukódik.
- **EH elérhetőség átírása:** fül (1) → e-mail (1 + gépelés) → telefon (1 + gépelés) → „Elérhetőség mentése” (1) = **4 kattintás**. Ügyintézőnél a kártya a fül tetején van (csak ez + Verzió látszik); adminnál a 7. helyen, az Adatmezők (kb. 150 sor) és a Szótár után.

---

## 2. Elemtáblázat

Jelölések: „Mód” = egyszerű / szakértő módban látszik? Minden sor: **mindkettő** (lásd fent), ezért nem ismétlem; ahol eltér, jelzem.

### 2.1 Hosszabbítások fül — keret és Döntésre vár

| # | Elem (felirat szó szerint) | Hely | Mire jó | Kapu | Mód | Állapotai |
|---|---|---|---|---|---|---|
| H1 | Fülgomb „Hosszabbítások” (ikon `ic-tab-hossz`, accesskey 6) | `index.html:113-116` | Fülváltás | `renewals.read` vagy `renewals.read.own` (`APP:30`) | mindkettő | Rejtett, ha nincs jog. Üres/betöltés/hiba: a fül tartalmától függ |
| H2 | Piros sáv: „A döntésnapló (`<fájlnév>`) nem olvasható: <üzenet>. Amíg ez fennáll, döntést nem lehet rögzíteni — szólj az adminnak.” | `HV:99-101` | Sérült napló jelzése | — (mindenki, aki látja a fület) | mindkettő | Hiba: igen. A „Döntés…” gomb ettől **nem** tiltódik le (`HV:293`); a hiba csak a Rögzítésnél derül ki (`?` a szolgáltatás dob) |
| H3 | Kártya „Döntésre vár” + számláló „N dolgozó” | `HV:102-106` | A még döntés nélküli lejáró engedélyek | `renewals.read`/`.read.own` | mindkettő | Üres: „Nincs döntésre váró dolgozó.” (`HV:111`). Betöltés: nincs kezelve (a `render()` a betöltés előtt is lefut, `HV:66`, így hamis üres állapot lehetséges, `?`). Hiba: H2. Sok adat: a picker 58vh-s belső görgetése, a számláló nem korlátoz |
| H4 | Bevezető szöveg (két változat) | `HV:157-165`, kirajzolás `108` | Szint-specifikus magyarázat | — | mindkettő | `mindent()` esetén „Minden dolgozó, akinek az engedélye N napon belül lejár…”, különben „Azok a dolgozók, akiknek K2-je vagy közvetlen vezetője vagy…” |
| H5 | Sáv-jelmagyarázat: 8 chip (Tájékoztató, Közeleg, Döntés esedékes, Késésben, Utolsó lehetőség, Csak vis maior, Már nem adható be, Lejárt), mindegyikben nap-tartomány (pl. „365–180”) | `HV:167-176`, címkék `HS:117-126`, szín `hosszabbitas.css:5-12` | A sorszínek értelmezése | — | mindkettő | A szín mindig felirattal együtt (css 1-3. sor). `title` = „<tartomány> nap”. Üres/hiba: n/a |
| H6 | Táblázat (10 oszlop: Dolgozó, Törzsszám, Közvetlen vezető, K2, HRBP, Lejárat, Hátralévő nap, Sáv, Jelzés, Utolsó jegyzet) | `HV:179-180`, `194-205`, `257-274` | A döntésre váró lista; sor = sáv színe | mint H3 | mindkettő | Nem `mindent()`: a Törzsszám, K2, HRBP oszlop rejtve (`HV:146`). Sorrend: picker-rendezés (alapértelmezett sorrend `?`). Sok adat (300 sor): `?`. Szűrés: picker. Kijelölés: több sor is |
| H7 | Eszköztár (bulk-sáv): „Kijelölés nélkül a lista (szűrt) egésze megy ki” / „N kijelölve”; gombok: „Döntés…”, „Jegyzet…”, „Előzmény”, „Xlsx”, „Nyomtatás”, „Kijelölés törlése” | `HV:283-300` | Műveletek a kijelölésen | „Döntés…”/„Jegyzet…”: `Hosszabbitas.minoseg()` (`HS:368-376`: `renewals.decide.own` + K2/helyettes kapcsolat, vagy `renewals.decide`); többi: — | mindkettő | **Letiltott:** „Döntés…” és „Jegyzet…” disabled, ha nem pontosan 1 sor van kijelölve vagy nem dönthet róla. „Döntés…” `title`: „Jelölj ki egy dolgozót, akiről dönthetsz” (`HV:294`) — az ok csak mouseover-rel látszik. „Jegyzet…”, „Előzmény”, „Kijelölés törlése”: **nincs `title`, az ok nincs megmondva** (`HV:295-299`). A „kijelölés nélkül egésze megy ki” szöveg csak az Xlsx-re/Nyomtatásra igaz, de a Döntés… gombok mellett áll |
| H8 | „Xlsx” gomb → fájl `Hosszabbitas_<cím>_<dátum>.xlsx`, toast „✓ N sor xlsx-be mentve” | `HV:324-336` | Export | — | mindkettő | Hiba: toast „Az xlsx nem készült el: …” (`HV:319`), vagy „Az ExcelJS könyvtár nem érhető el.” (`325`). A toast nem mondja meg, hová került a fájl. Fájlnévben ékezet marad („Döntésre_vár”, `HV:334`) |
| H9 | „Nyomtatás” gomb → rejtett iframe, nyomtatási párbeszéd, címsor „Hosszabbítások — <cím>” | `HV:338-356` | Papír/PDF | — | mindkettő | Hiba: nincs kezelve. Beágyazott nyomtatási CSS (`HV:345-348`) |

### 2.2 Hosszabbítások fül — Döntések, Adatminőség, Teljes napló

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotai |
|---|---|---|---|---|---|---|
| H10 | Kártya „Döntések” + jelölő „Korábbi körök is” | `HV:114-119`, kötés `151-152` | Lezárt körök megjelenítése | mint H3 | mindkettő | A jelölő állapota csak memóriában él (`korabbiak`, `HV:22`), fülváltás/újratöltés után alaphelyzet; váltáskor az egész fül újrarajzolódik (`HV:152`) |
| H11 | Szakasz-fejléc „✔ Hosszabbít — N” | `HV:121` | Igen-döntések | mint H3 | mindkettő | Üres: „Nincs ilyen döntés.” (`HV:123`) |
| H12 | Szakasz-fejléc „✖ Nem hosszabbít — N” | `HV:124` | Nem-döntések | mint H3 | mindkettő | Üres: „Nincs ilyen döntés.” (`HV:126`) |
| H13 | Döntés-táblák (12 oszlop: Dolgozó, Törzsszám, K2, HRBP, Döntés ideje, Ki rögzítette, Módosítva, Ügy állása, Indoklás, Lejárat, Sáv a döntéskor, Jelzés) + saját eszköztár | `HV:181-182`, `216-233`; `122`, `125` | A rögzített döntések | mint H3 | mindkettő | Narancs/piros jel az első adatoszlopon: módosított / nyugtázandó (`hosszabbitas.css:26-28`); „Módosítva (N×)”; Jelzés: „lezárt kör”, „❗ nyugtázandó módosítás”, „⚠ a lejárat a döntés óta módosult: …”, „HR: nem hosszabbítjuk”, „párhuzamos rögzítés” (`HV:186-192`, `221`). A „Döntés…” gomb itt is megjelenik (módosításra), `onRowOpen` ebben a táblában az Előzményt nyitja (`HV:268-269`) |
| H14 | Kártya „Adatminőség” + „N dolgozó kimaradna” / „rendben” | `HV:359-388` | A lejárat/K2 hiány miatt kimaradók | `renewals.read` (`HV:129`) | mindkettő | Üres (rendben): „Minden lejáró engedélyű dolgozónál van K2-fiók és lejárat.” (`385`). Sok adat: soronként max 40, utána „… és még N” — a többi **nem érhető el** (`HV:362`, `371`) |
| H15 | Alblokkok: „Aktív dolgozó lejárat nélkül — N”, „K2 nélkül — N”, „A K2 nem fiók — N”; soronként gomb a névvel + meta + „Előzmény” | `HV:363-371`, `382-384` | Hiányzó adat feltárása | `renewals.read` | mindkettő | Soronként az „Előzmény” az előzmény-ablakot nyitja; a bevezető szerint a javítás: „Nyilvántartás → a dolgozó adatlapja” (`HV:381`) — oda nincs link |
| H16 | Kártya „Teljes napló” + „N esemény” + szöveg „Minden esemény, csak hozzáfűzve: ki, mikor, milyen minőségben, miről mire, melyik lejáratra és melyik sávban döntött. Nem törölhető.” | `HV:130-142` | Teljes auditnapló | `renewals.read` | mindkettő | Üres: „Még nincs bejegyzés.” (`139-140`). Tábla 15 oszlop (`HV:183-184`), legújabb elöl (`150`). Sok adat: picker-görgetés, `?` teljesítmény |

### 2.3 Hosszabbítások fül — ablakok, csengő, toastok

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotai |
|---|---|---|---|---|---|---|
| H17 | Ablak „Döntés a hosszabbításról” / „Döntés módosítása” | `HV:414-473` | Döntés rögzítése | `minoseg()` (lásd H7) | mindkettő | Tartalom: fejléc-doboz (név, törzsszám, lejárat, nap, sáv, K2, közvetlen vezető; `HV:391-399`), „Jelenlegi döntés: …” sáv, figyelmeztetés futó ügynél („A hosszabbítási ügy már fut (…). A módosításhoz indoklás kell, és a HRBP meg az ügyintéző nyugtázandó figyelmeztetést kap.”), „… helyetteseként döntesz.”, két nagy rádió „✔ Hosszabbít” / „✖ Nem hosszabbít”, mezők (alap: „Indoklás (opcionális)”, kötelezővé válhat), súgó „A HR is látja. Röviden, tényszerűen — a napló nem törölhető.”, HRBP-nél „Forrás” + „A forrás megjegyzése”. Gombok: „Rögzítés”, „Mégse”. **Letiltott:** a jelenlegi döntés rádiója disabled, halványítva (`HV:437`, css `67`), ok nincs kiírva az opciónál; a „Rögzítés” a küldés alatt disabled (`HV:463`), töltésjelző nincs. Hiba: csak toast (`HV:470`); kötelező mező hiánya: csak toast „Válaszd ki: hosszabbít vagy nem hosszabbít.” (`HV:453`, `warn`) |
| H18 | Ablak „Jegyzet” (mező „Jegyzet”, súgó „A jegyzet nem döntés: a dolgozó a „Döntésre vár” listán marad.”; „Mentés”, „Mégse”) | `HV:475-494` | Szabad szöveges megjegyzés | `minoseg()` | mindkettő | Hiba: toast. Üres jegyzet kezelése a szolgáltatásban (`?`) |
| H19 | Ablak „Előzmény — <név>” (fejléc-doboz, körönként „Aktuális kör” / „Lezárt kör — …” cím, tábla: Időpont, Esemény, Tartalom, Rögzítette, Lejárat / sáv, (nyugta); gombok „Döntés…”, „Jegyzet…”, „Bezárás”) | `HV:497-538` | Egy dolgozó teljes története | `Hosszabbitas.lathato()`; nyugtázás: `renewals.decide` vagy `cases.write` (`HV:503`) | mindkettő | „… nincs döntés” szöveg a körcímben (`522`). Nyugtázásnál „Tudomásul vettem” / „nyugtázta: <név>” / „nyugtázásra vár”. Hiba: toast „Ez a dolgozó nem látható neked.” (`500`). Sok adat: az ablak törzse görget, a `.data-table td` 180 px-nél vág (`app.css:395-402`) |
| H20 | Csengő gomb (harang ikon, számláló) `title`: „Összesítő — N olvasatlan tétel” / „Összesítő — nincs új tétel” | `index.html:72-75`, `HV:561-573`, `css:76-87` | Értesítések belépője | `renewals.read`/`.read.own` vagy `cases.write` (`HV:565`) | mindkettő | Rejtett, ha nincs szint/jog. Szám elrejtve, ha 0 (`HV:570`). Erős tételnél a harang színe halványpirosra vált (`css:82`). Felső korlát („99+”) nincs. `aria-label` nincs, csak `title` |
| H21 | Ablak „Összesítő” (csoportok: Nyugtázandó, Teendők, Döntésre vár, Döntések, Ügyek; sor: „új” jelvény + szöveg + dátum; „Tudomásul vettem” gomb; HRBP-jelölő „HRBP: mindenki dolgozóiról (alapból csak akiknek te vagy a HRBP-je)”; gombok „Mind olvasott”, „Bezárás”) | `HV:575-624` | Teendők/értesítések egy helyen | tétel-szintű (`HS:572-…`); jelölő: `renewals.decide` (`HV:587`) | mindkettő | Üres: „Nincs új tétel. Minden rendben.” (`603`). Magától megnyílik belépéskor, ha van olvasatlan (`HV:77-80`). Sok adat (300 tétel): egyetlen görgetős ablak, lapozás/szűrés nincs. A „Mind olvasott” a nyugtázandó tételeket nem érinti (`HV:558`) |
| H22 | Toastok (Hosszabbítások) | `HV:71`, `319`, `335`, `418`, `453`, `467`, `477`, `491`, `492`, `500`, `535`, `621` | Visszajelzés | — | mindkettő | Szövegek: „A döntésnapló nem olvasható: …”, „✓ N sor xlsx-be mentve”, „Erről a dolgozóról nem dönthetsz.”, „Válaszd ki: hosszabbít vagy nem hosszabbít.”, „✓ Rögzítve: Hosszabbít/Nem hosszabbít”, „Ehhez a dolgozóhoz nem írhatsz jegyzetet.”, „✓ Jegyzet mentve”, „Ez a dolgozó nem látható neked.”, „✓ Nyugtázva”, „Nézet módban nem rögzíthetsz — előbb lépj vissza a saját nézetedbe.” (`HV:34`) |
| H23 | Megerősítő ablak | — | — | — | — | A Hosszabbítások fülön **nincs** megerősítő kérdés (a döntés és a nyugtázás is azonnal ment) |

### 2.4 Beállítások — Szintek és jogosultságok

Részletes leírás: 3. szakasz.

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotai |
|---|---|---|---|---|---|---|
| S1 | Kártya „Szintek és jogosultságok” + „N szint · 19 művelet” | `SV:199-205` | Jogosultsági rács | `accounts.manage` (`SV:160`) **és** `settings.schema` (`SV:46`) | mindkettő | Üres: ha a `Roles` nincs betöltve, a kártya **egyáltalán nem jelenik meg**, üzenet nélkül (`SV:160`). Próba módban sincs (nincs `accounts.manage`) |
| S2 | Bevezető: „A szintek és a jogaik adatok, nem kód: itt szerkeszthetők, és a közös `docgen-config.json`-ban élnek… Minden változás naplósort kap…” | `SV:206-213` | Magyarázat | — | mindkettő | — |
| S3 | Jogosultsági rács (`<table class="data-table">`, vízszintes görgetés) | `SV:214-219` | Jog adása/elvétele | `accounts.manage` | mindkettő | Lásd 3. szakasz. Sok adat (10 szint): 220 + 10×92 px ≈ 1140 px, vízszintes görgetés (`SV:214`, `216`, `171`); a fejléc nem ragad lapgörgetéskor (`?` — a `th` `sticky`, de a `<div style="overflow-x:auto">` görgetési tárolóvá teszi, `app.css:388-391`) |
| S4 | Állapotsor `#jog-state` (a rács alatt) | `SV:221`, `265-268` | Mentés/hiba visszajelzés | — | mindkettő | A siker üzenet **elvész** (`SV:270`: `state()` majd `render()`, a sor újra létrejön üresen); a hiba megmarad (`271`) |
| S5 | `<details>` „Szint felvétele, átnevezése, törlése” | `SV:224-257` | Szintkezelés | `accounts.manage` | mindkettő | Alapból csukott; minden mentés után újra csukott (`render()`) |
| S6 | Mező „Új szint neve” (placeholder „pl. Bérszámfejtő”, max 40) | `SV:227-231` | Új szint | `accounts.manage` | mindkettő | Hiba: üres név → „A szint neve nem lehet üres.”, duplikált → „Ez a név már szerepel: …” (RO:260-263), az `#jog-state`-ben, a csukott `<details>` fölött |
| S7 | 19 jelölő (`.uj-jog`), felirat = művelet neve, 12 px | `SV:193-197`, `233` | Az új szint jogai | `accounts.manage` | mindkettő | Nincs csoportosítás, nincs „másolás meglévő szintből”; a súgó (`hint`) nem látszik, csak a rácsban |
| S8 | Gomb „Szint felvétele” | `SV:235` | Létrehozás | `accounts.manage` | mindkettő | Siker: nincs külön üzenet (S4 miatt elvész) |
| S9 | Szint-tábla: „Szint”, „Használja”, gombok „Átnevezés”, „Alapra”, „Törlés”; „(a te szinted)” jelzés | `SV:237-256` | Szint-műveletek | `accounts.manage` | mindkettő | „Használja”: az első 3 név + „…”, vagy „senki” (`SV:243-246`). „Alapra” csak beépítetteknél, `title` „Vissza a kiadás szerinti jogokra”. „Törlés” minden szintnél látszik, beépítettnél is; **megerősítés egyiknél sincs**. Letiltás helyett hibaüzenet: „Ezt a szintet N fiók használja (A, B, C…) — előbb rendeld át őket másik szintre.” (RO:297-300), „A saját szintedet nem törölheted.” (RO:301), „Ez az utolsó szint, amelyik a fiókokat kezelheti — nem törölhető.” (RO:303) |
| S10 | „Átnevezés” → `promptDialog` „A szint új neve:” | `SV:279-282`, `580-597` | Átnevezés | `accounts.manage` | mindkettő | Hiba: az `#jog-state`-ben (a dialógus bezárása után) |

### 2.5 Beállítások — Fiókok, Vezetők, Napló

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotai |
|---|---|---|---|---|---|---|
| S11 | Kártya „Fiókok és szintek” + „N fiók” | `SV:339-345` | Fiókkezelés | `accounts.manage` (+ `settings.schema`) | mindkettő | Próba módban helyette kártya „Fiókok”: „Próba módban nincs fiókkezelés: a fiókok a közös adatmappában élnek. Válassz adatmappát a Nyilvántartás fülön.” (`SV:314-321`). Üres lista: nincs üres-állapot szöveg (üres tábla, `?`) |
| S12 | Bevezető „A fiókok a közös adatmappában élnek (`docgen-accounts.json`)… A fájlok védelme a megosztott meghajtó jogosultságain áll — aki a mappát eléri, a nyilvántartást közvetlenül is megnyithatja.” | `SV:346-352` | Magyarázat | — | mindkettő | — |
| S13 | Fióktábla: „Név”, „Szint”, (gombok) | `SV:353-373` | Fiókok listája (név szerint rendezve, `SV:323-324`) | `accounts.manage` | mindkettő | Figyelmeztetés a névnél: „⚠ egyetlen dolgozó „Közvetlen vezető” mezője sem erre a névre szól — üres listát látna” (`SV:360-361`). Sok adat (30 fiók): mind kirajzolódik, **nincs keresés/szűrés/lapozás**, a belső görgetés nincs (a tábla a lap része) |
| S14 | Legördülő „Szint” soronként (`.fk-role`) | `SV:363-365`, `410-423` | Szintváltás | `accounts.manage` | mindkettő | **Azonnal ment** (`change`). Megerősítés csak vezetői → nem vezetői váltásnál: „Szintváltás: <név> új szintje nem vezetői: N dolgozó ügyállását többé nem látja…” (`SV:417-421`) |
| S15 | „Átnevezés”, „Új PIN”, „Törlés” soronként | `SV:367-369` | Fiókműveletek | `accounts.manage` | mindkettő | Átnevezés: megerősítés, ha dolgozók mezője is átíródik (`SV:439-443`); „Új PIN”: `promptDialog` „Új PIN (4-12 jegy):”; Törlés: ablak „Fiók törlése” (`SV:458-466`), figyelmeztetés „⚠ N dolgozó vezető nélkül marad…”, „A fiók naplóbejegyzései megmaradnak.”, gombok „Mégse”/„Törlés” (`btn-danger`) |
| S16 | Űrlap „Új fiók neve”, „Szint”, „PIN (4-12 jegy)” (password mező), „Fiók felvétele” | `SV:374-391` | Új fiók | `accounts.manage` | mindkettő | Hiba az `#fk-state`-ben a gomb mellett (`SV:391`, `399-402`); siker: toast „✓ Mentve” (nem nevezi meg a fiókot), majd az űrlap kiürül (újrarajzolás). PIN megerősítő mező nincs |
| S17 | Kártya „Vezetők és csapatok” + „N vezető · N dolgozó vezető nélkül” | `SV:522-527` | Felettes/helyettes/csapat | `leaders.manage` | mindkettő | Üres: „Még nincs vezetői fiók.” (`SV:553`). Sok adat: 30 sor, nincs szűrés |
| S18 | Tábla: „Vezető”, „Dolgozók” (szám), „Felettes” (legördülő), „Helyettesítés” (lista), „Dolgozók…”, „Helyettes…” | `SV:537-552` | Vezetői kapcsolatok | `leaders.manage` | mindkettő | „Dolgozók…” **letiltva**, ha a „Közvetlen vezető” mező nem írható: `title` „A „Közvetlen vezető” mezőt a mostani szinttel nem írhatod.” (`SV:548`) — az ok meg van mondva. „Felettes” azonnal ment; hiba: toast |
| S19 | Helyettesek listája soronként: név, időszak, „most érvényes/később kezdődik/lejárt”, „✕” gomb | `LU:29-43` | Helyettesítések | `leaders.manage` | mindkettő | Üres: „—”. A „✕” `title`: „Helyettesítés törlése”; **megerősítés nincs**, toast „✓ Helyettesítés törölve” (`LU:50`). Lejárt: halvány |
| S20 | Ablak „Helyettesítés — <név>” („Helyettes”, „Kezdete”, „Vége (üres = visszavonásig)”, „Mentés”, „Mégse”) | `LU:57-108` | Új helyettesítés | `leaders.manage` | mindkettő | Nincs másik vezető: csak toast „Nincs másik vezetői fiók, aki helyettesíthetne.” (`LU:63`); hiba a mező alatt (`LU:106`, `ef-field-error`) |
| S21 | Csapat-választó (`ClientPicker.open`, cím „<név> dolgozói”, oszlopok Név, Közvetlen vezető, Szervezeti egység) + átvétel-megerősítés „Átvétel másik vezetőtől” | `LU:123-175` | Csapat összeállítása | `leaders.manage` + a mező írhatósága | mindkettő | Siker toast „✓ <név>: +N / −N dolgozó”; részleges hiba `warn` toast |
| S22 | Kártya „Jogosultsági napló” + „N bejegyzés (legfrissebb elöl)” | `SV:625-671` | Jogváltozások nyoma | `accounts.manage` (+ `settings.schema`) | mindkettő | Üres: „Még nincs bejegyzés. Minden szint- és fiókváltozás ide kerül, a közös fiókfájlba.” (`SV:634-635`). Sok adat: **utolsó 100 bejegyzés**, 260 px magas görgetős terület (`SV:628`, `655`), régebbi nem érhető el; nincs szűrés. A „Mire” cella 180 px-nél levágódik (`app.css:395-402`), `title` nincs |

### 2.6 Beállítások — Adatmezők, Szótár, EH, Sávhatár, Verzió

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotai |
|---|---|---|---|---|---|---|
| S23 | Kártya „Adatmezők” + „N mező · séma vN” | `SV:51-56`, `924` | Séma-szerkesztő | `settings.schema` | mindkettő | Betöltés: „A séma még nem töltődött be. Nyisd meg egyszer a Nyilvántartás fület.” (`SV:919`). Sok adat (150 mező): csoportonként mind kirajzolódik, nincs keresés/összecsukás |
| S24 | Gombok „Új mező”, „Séma összevetése adatbekérővel…” (fájlválasztó `.xlsx/.xlsm`), `#sv-problems` „N ellentmondás” | `SV:61-68` | Mezőfelvétel, összevetés | `settings.schema` | mindkettő | Az ellentmondás részletei csak az elem `title`-jében (`SV:929-930`) |
| S25 | Mezősorok: név (+ `*`), két másoló gomb (`{{kulcs}}`, „+_en”), típus-felirat („szöveg → szótár” stb.), részlet, „↑”, „↓”, „Szerkesztés” | `SV:989-1014` | Mező kezelése | `settings.schema` | mindkettő | A „↑/↓” egy lépés a teljes sémalistában, a csoporthatáron látszólag semmit sem csinál (`SV:1016-1024`). Mentés `await` nélkül (`SV:1022`) |
| S26 | Ablak „Új mező” / „Mező szerkesztése – <név>” (Megnevezés magyar/angol, Kulcs, Csoport, Típus, „Kötelező mező”, „Dokumentum-jelölők (vesszővel elválasztva)”, „Választható értékek” sorok: tárolt érték / magyar / angol / elfogadott írásmódok, „Szabály” szerkesztő számított mezőnél; „Törlés”, „Mégse”, „Mentés”) | `SV:1028-1284` | Mező szerkesztése | `settings.schema` | mindkettő | Hiba: `#fd-error` (`SV:1103`, `1280-1283`), pl. „A kulcs betűvel kezdődjön, és csak betűt, számot vagy aláhúzást tartalmazzon.” Siker: toast „Mező módosítva/felvéve” — a mentés eredményét nem várja meg (`SV:1274-1276`) |
| S27 | Ablak „Mező törlése” (figyelmeztető lista „N rekordban van kitöltve…”) | `SV:1287-1322` | Törlés | `settings.schema` | mindkettő | Megerősítés van; „Törlés” `btn-danger` |
| S28 | Ablak „Séma összevetése adatbekérővel” (szakaszok jelölőnégyzetekkel, „Kijelöltek alkalmazása”) | `SV:1342-1432` | Séma szinkron xlsx-ből | `settings.schema` | mindkettő | Nincs eltérés: „A(z) <lap> munkalap szerkezete megegyezik az aktuális sémával. Nincs teendő.”; hiba: toast „A fájl nem olvasható: …” |
| S29 | Kártya „Szótár” + „N pár” + `#sv-dict-problems` „N ellentmondás” | `SV:73-78`, `751-767` | Angol–magyar fordítópárok | `settings.schema` | mindkettő | Három bekezdés magyarázat (`SV:80-103`); fejléc „← BAL OLDAL: ANGOL” / „JOBB OLDAL: MAGYAR →”; textarea (12 sor); élő előnézet (`SV:776-791`); „Szótár mentése”, „Hiányzó párok keresése…”; `#sv-dict-state` állapotsor. Hiba: „A mentés NEM sikerült: …” + toast; „N értelmezhetetlen sor (…) – nem mentettem”. Sok adat: egy textarea, belső keresés nincs |
| S30 | Ablak „Hiányzó szótári párok — N érték M mezőben” („Másolás vágólapra”, „Bezárás”) | `SV:882-903` | Lista a hiányzókról | `settings.schema` | mindkettő | Üres: „Minden szabad szöveges értékhez van szótári pár. Nincs teendő.”; nincs betöltött nyilvántartás: toast (`SV:858`) |
| S31 | Kártya „Enter Hungary — okmány átvétele”: „E-mail cím”, „Telefonszám”, „Elérhetőség mentése” | `SV:680-708`, `710-716` | Az ügyintéző elérhetősége az EH-panelhez | `settings.ehcontact` | mindkettő | Siker: toast „✓ Elérhetőség mentve”. Formátum-ellenőrzés, mentetlen-jelzés, hibakezelés: nincs kezelve |
| S32 | Kártya „Hosszabbítások — sávhatárok”: 4 szám mező („A listára kerül: ennyi nappal a lejárat előtt”, „„Tájékoztató” alsó határa (nap)”, „„Közeleg” alsó határa (nap)”, „„Késésben” alsó határa (nap)”), „Mentés” | `HV:627-649`, kötés `651-660`, hívás `SV:122`, `146` | A K2-lista sávhatárai | `settings.schema` | mindkettő | Siker: „✓ Sávhatárok mentve”; hiba: toast (HS:92-100), pl. „A sorrend: lista ≥ tájékoztató > közeleg > 90 (az ablak nyitása).” Az „esedékes/utolsó/vismaior” határ a kártyán csak szövegben szerepel (nem átírható, `HV:636-639`) |
| S33 | Kártya „Verzió” + dátum; „Ez a gép a <verzió> verziót futtatja, kiadva <dátum>.”; „Hibajelentésnél add meg ezt a számot…” | `SV:727-747` | Hibakereséshez | — | mindkettő | Ha az `APP_VERZIO` hiányzik: a kártya nem jelenik meg |
| S34 | Toastok (Beállítások) | `SV:406`, `425`, `436`, `566`, `568`, `715`, `809`, `825`, `836`, `841`, `1276`, `1319`, `1424`, `1429`; `LU:50`, `63`, `102`, `153` | Visszajelzés | — | mindkettő | Pl. „✓ Mentve”, „Szótár mentve – N pár”, „N ellentmondás a szótárban – nézd meg a kártya fejlécét”, „Mező módosítva”, „Mező törölve”, „N változás alkalmazva” |

### Szint szerinti nézet a Beállításoknál

| Jog | Mit lát |
|---|---|
| csak `settings.ehcontact` | Csak a „Enter Hungary — okmány átvétele” kártya és a Verzió. Semmi más (nincs szintek, fiókok, séma, sávhatár) |
| csak `leaders.manage` | Csak „Vezetők és csapatok” és Verzió; a `#sv-leaders` konténer önállóan frissül fülváltáskor (`SV:30-35`) |
| `settings.schema` accounts.manage nélkül | Adatmezők, Szótár, Sávhatárok, Verzió (+EH/Vezetők, ha az is megvan); a Szintek, Fiókok, Napló kártya **hiányzik, magyarázat nélkül** |
| Próba mód (mindent szabad, kivéve `accounts.manage`) | Mint az előző + „Fiókok” tájékoztató kártya (`SV:314`) |

---

## 3. Jogosultsági rács — „Szintek és jogosultságok”

**Szerkezet** (`SV:159-260`):

- **Oszlopok:** az első „Művelet” (a `th` min-width 220 px); utána **egy oszlop szintenként**, a `Roles.all()` sorrendjében
  (alap: Legfőbb admin, Ügyintéző, HR Business Partner, Vezető, utánuk a saját szintek). Fejléccella: szint neve; saját szintnél új sorban a „saját” felirat (`rg-count`); alatta „N fiók”.
  Oszlopszélesség min. 92 px, középre igazítva (`SV:171`). 4 szintnél kb. 590 px, 10 szintnél kb. 1140 px (vízszintes görgetés a rács körül, `SV:214`).
- **Sorok:** 19 művelet, a `ROLE_ACTIONS` kódbeli sorrendjében (`RO:25-66`), **csoportfejlécek nélkül**: Nyilvántartás ×4, Dokumentumgenerálás, Ügyek ×3, Átutalások, Séma és szótár, EH elérhetőség, Vezetői kapcsolatok, Fiókok és szintek, Napló minden fiókra, Hosszabbítások ×4, Szakértő felület.
  Első cella: a művelet neve + új sorban a magyarázat (`hint`, `rg-count`), a cella `title`-je is a magyarázat. Néhány felirat önmagában értelmetlen a rácsban: „Csak a saját dolgozói”, „Csak a saját ügyei”, „Csak a HR-mezők írása” (`RO:28`, `38`, `32`).
  A `accounts.manage` soránál a magyarázat helyett amber szöveg: „kulcsjog — legalább egy szintnél maradnia kell” (`SV:181-182`).
- **Cella:** egy jelölőnégyzet (`.jog-cb`, `data-role`, `data-act`), kipipálva, ha a szint joga tartalmazza (`SV:187-189`). Nincs `aria-label`/`title` a jelölőn (`SV:187`).
  Nincs „letiltott”, „öröklött” vagy „csak olvasható” cellaállapot: a saját szint kulcsjog-cellája is normál, bekapcsolt jelölő.
- **Mentés:** a jelölő `change` eseménye azonnal ment (`Roles.setAction`, `SV:274-278`); nincs „Mentés” gomb, nincs megerősítés, nincs visszavonás. Az egész Beállítások fül újrarajzolódik (`SV:270`).
  Siker: „✓ Jog megadva” / „✓ Jog elvéve” az `#jog-state`-ben, de azt a `render()` azonnal törli (`SV:270`), így **nem látszik**.
- **Beépített vs. saját szint:** egyetlen vizuális különbség a fejlécben a „saját” felirat (`SV:173`). A „beépített” ténye a `<details>`-ben jelenik meg: csak a beépítettnél van „Alapra” gomb (`SV:249-251`). A szint magyarázata (`hint`, pl. „Mindent lát és állít, ő kezeli a fiókokat.”, `RO:77`) a rácsban és a létrehozó űrlapon sehol nem látszik.
- **„Alapra” gomb:** a csukott `<details>` szint-táblájában, soronként; `title`: „Vissza a kiadás szerinti jogokra”; megerősítés és a változások előzetes listája nélkül azonnal visszaállítja az összes jogot (`SV:283-286`, `RO:312-320`); siker: „✓ Visszaállítva a kiadás szerinti jogokra” (ugyanaz az elvesző `#jog-state`). Saját szinten nincs. A beépített szint törlése után nincs visszaállítás (`?`: a `RO:117` csak üres lista esetén tér vissza a seedre).
- **Kizárás elleni védelem:** nem előzetes (nincs letiltott cella), hanem utólagos hibaüzenet (`RO:220-230`):
  - a saját szintről nem vehető el az `accounts.manage`: „A saját szintedből nem vehető el a fiókkezelés joga — különben nem tudnád visszaadni.”
  - az utolsó birtokostól sem: „Ez az utolsó szint, amelyik a fiókokat kezelheti — előbb adj jogot egy másiknak.”
  - törlésnél: saját szint, használatban lévő szint (fiókok neveivel), utolsó kulcsjogú szint nem törölhető (`RO:293-303`).
  A hiba piros az `#jog-state`-ben a rács **alatt**, miután a jelölő visszaugrott (`SV:271`); 19 soros rácsnál a képernyőn kívülre eshet (`?`). Más jogoknál (pl. `ui.expert` az adminnál, `settings.schema`) semmilyen védelem/figyelmeztetés nincs.

**Mit lát az a szint, akinek csak `settings.ehcontact` vagy csak `leaders.manage` joga van:** lásd az elemtáblák alatti „Szint szerinti nézet” táblát. Röviden: a rácsot, a fiókokat és a naplót egyáltalán nem látja, és semmi jelzés nem mondja, hogy ilyen kártyák léteznek. A Beállítások fül nála 1 kártya + Verzió.

---

## 4. Szövegek

### 4.1 Szakszavas szövegek

Jelölés: **Sz** = szakmai/elkerülhetetlen (idegenrendészeti vagy üzleti fogalom a felhasználóknak ismerős), **T** = technikai (fejlesztői szó, a felhasználónak nem kell tudnia).

| Szöveg | Fájl:sor | Besorolás |
|---|---|---|
| „A döntésnapló (`<fájlnév>`) nem olvasható: …” (fájlnév és rendszerüzenet) | `HV:99-101` | T |
| „A K2 a „K2” mezőből jön.” / „K2-ként”, „HRBP-ként <K2> nevében” | `HV:160`, `163`, `434` | Sz |
| „sávok”, „Sáv” oszlop, „Sáv a döntéskor” | `HV:179-184`, `HS:117-126` | Sz (belső, de a felület következetesen használja) |
| „Minden esemény, csak hozzáfűzve …” | `HV:137` | T (append-only) |
| „A lista csak annyira jó, amennyire a lejárat és a K2 mező. Aki itt áll, az a „Döntésre vár” listából némán kimarad…” | `HV:379-381` | Sz/T vegyes |
| „A K2 nem fiók” / „nincs ilyen vezetői fiók” | `HV:384` | T |
| „párhuzamos rögzítés” | `HV:190` | T |
| „Az ExcelJS könyvtár nem érhető el.” | `HV:325` | T |
| „Xlsx” (gomb) | `HV:297` | T |
| „Forrás” (e-mail/telefon/személyesen/egyéb) | `HV:445`, `HS:187` | Sz |
| „HRBP: mindenki dolgozóiról (alapból csak akiknek te vagy a HRBP-je)” | `HV:592` | Sz |
| „Hosszabbítások — sávhatárok”, „a meghosszabbítási ügytípus benyújtási ablakából jön … egy forrás” | `HV:634-639` | Sz/T |
| „A sávhatár egész szám kell legyen.” | `HS:92` | T |
| „Szintek és jogosultságok”: „a szintek és a jogaik adatok, nem kód … a közös `docgen-config.json`-ban élnek … a műveletek listája a kódból jön: mindegyik egy ellenőrzési pont…” | `SV:206-213` | T |
| „kulcsjog — legalább egy szintnél maradnia kell” | `SV:182` | T |
| „Alapra”, „Vissza a kiadás szerinti jogokra”, „új művelet a kiadásból”, „szint visszaállítva alapra” | `SV:251`, `285`, `608-614` | T (kiadás, seed fogalom) |
| „A fiókok a közös adatmappában élnek (`docgen-accounts.json`) … a megosztott meghajtó jogosultságain áll” | `SV:347-351` | T |
| „⚠ egyetlen dolgozó „Közvetlen vezető” mezője sem erre a névre szól — üres listát látna” | `SV:360-361` | Sz/T |
| „Vezetői fiók az, amelyik csak a saját dolgozói ügyállását látja … a K2-je, aki a hosszabbításról dönt … felettes … helyettes” | `SV:530-535` | Sz |
| „Ez nem kriptográfiai bizonyíték: aki a fájlhoz hozzáfér, átírhatja” | `SV:652-653` | T |
| „Az EH „Az okmány átvétele” panelján …”, „Enter Hungary” | `SV:689-691` | Sz |
| „Adatmezők”, „Az adatkör itt bővíthető … a mezők sorrendje egyben az xlsx-export oszlopsorrendje” | `SV:57-60` | T |
| „Séma összevetése adatbekérővel…”, „séma vN”, „Az adatbekérő munkalap” | `SV:65`, `924`, `1368` | T |
| „Szótár”: „globális … szabad szöveges … az ÉRTÉK szövegére illeszkedik, nem mezőre … választható (enum) mezőket nem érinti” | `SV:81-86` | T |
| „`{{mező}}` · `{{mező_hun}}` / `{{mező_en}}` · `{{mező_eng}}`”, „_hu” | `SV:95-97`, `789-790` | T (sablon-jelölő) |
| „A szótár a közös adatmappába kerül (`docgen-config.json`)” | `SV:100` | T |
| „← BAL OLDAL: ANGOL” / „JOBB OLDAL: MAGYAR →” | `SV:105-106` | T |
| „szöveg → szótár”, „választható → értéklista”, „számított → szótár” | `SV:957-962` | T |
| „Kulcs (átnevezés a rekordokat is átmozgatja)”, „Dokumentum-jelölők”, „tárolt érték”, „elfogadott írásmódok” | `SV:1046`, `1068`, `1142-1145` | T |
| „Szabály — melyik kimenethez mely értékek tartoznak … Kimenet hozzáadása … Alapértelmezés” | `SV:1085-1096` | T |
| „Számított mező hivatkozik rá: …” (a mező törlő ablakában) | `SV:1293-1294` | T |
| „A kulcs betűvel kezdődjön, és csak betűt, számot vagy aláhúzást tartalmazzon.” | `SV:1218` | T |
| „Hibajelentésnél add meg ezt a számot…” | `SV:742` | Sz |
| „Átvétel másik vezetőtől” (ablakcím) | `LU:163` | Sz |

### 4.2 Emoji és ikonként használt Unicode-jelek

| Jel és szöveg | Fájl:sor |
|---|---|
| „✔ Hosszabbít — N” | `HV:121` |
| „✖ Nem hosszabbít — N” | `HV:124` |
| „✔” / „✖” a döntés-rádión | `HV:438` |
| „❗ nyugtázandó módosítás” | `HV:221` |
| „⚠ a lejárat a döntés óta módosult: … → …” | `HV:189` |
| „✓ N sor xlsx-be mentve”, „✓ Rögzítve: …”, „✓ Jegyzet mentve”, „✓ Nyugtázva” | `HV:335`, `467`, `491`, `535`, `621` |
| „✓ Sávhatárok mentve” | `HV:657` |
| „≥”, „>” a sávhatár hibaüzenetben | `HS:97` |
| „✓ Mentve”, „✓ Jog megadva”, „✓ Jog elvéve”, „✓ Visszaállítva…” | `SV:270`, `277`, `284-285`, `406`, `566` |
| „✓ Elérhetőség mentve” | `SV:715` |
| „⚠ egyetlen dolgozó …”, „⚠ N dolgozó vezető nélkül marad…” | `SV:360`, `461` |
| „↑”, „↓” (mezősorrend-gombok, `title` „Előrébb”/„Hátrébb”) | `SV:1009-1010` |
| „&times;” (törlés a sorokban, `title` „Sor törlése”) | `SV:1146`, `1185` |
| „← BAL OLDAL”, „JOBB OLDAL →” | `SV:105-106` |
| „← <régi>”, „→ <új>” a naplóban | `SV:641` |
| „✕” (helyettesítés törlése, `title` „Helyettesítés törlése”) | `LU:40` |
| „✓ Helyettesítés törölve/rögzítve”, „✓ <név>: +N / −N dolgozó” | `LU:50`, `102`, `155` |
| Harang SVG (`#ic-bell`, `aria-hidden`) | `index.html:73` |
| „…” (három pont) gombfeliratokon: „Döntés…”, „Jegyzet…”, „Dolgozók…”, „Helyettes…”, „Séma összevetése adatbekérővel…”, „Hiányzó párok keresése…” | `HV:294-295`, `SV:548-549`, `65`, `113` |

---

## 5. Beágyazott stílusok

Összesen: **`style="`: 31 sor** (SV 25, LU 6, HV 0 a markupban), **`.style.` / `style.cssText`: 4 sor** (HV 1, SV 3). A CSS-ben a Hosszabbítások fájl 35 kódolt hex színt és 20 `var(--c-…)` hivatkozást tartalmaz (`css/hosszabbitas.css`).

Jellemző kódolt értékek:

| Érték | Fájl:sor |
|---|---|
| `text-align:center;min-width:92px` (szintoszlop-fejléc) | `SV:171` |
| `text-align:center` (rácscella) | `SV:186` |
| `min-width:220px` (Művelet oszlop) | `SV:216` |
| `overflow-x:auto` (a rács burkolója) | `SV:214` |
| `font-size:12px` (jelölő-felirat, `<summary>`) | `SV:194`, `225` |
| `display:flex;flex-wrap:wrap;gap:4px 14px;margin:6px 0` (19 jelölő sora) | `SV:233` |
| `margin-top:8px`, `margin-top:10px` (térköz) | `SV:220`, `224`, `226`, `237`, `374`, `1095` |
| `white-space:nowrap` (gombsorok, időpont) | `SV:247`, `366`, `546`, `661` |
| `max-height:260px;overflow-y:auto` (napló) | `SV:655` |
| `font-size:13px` (dialógus-szöveg) | `SV:492`, `1300`, `1346`; `LU:69`, `164` |
| `width:100%` (PIN/átnevezés mező) | `SV:583` |
| `display:${…?'':'none'}` / `wrap.style.display` (típusfüggő blokk) | `SV:1071`, `1124` |
| `e.style.color = … 'var(--c-red)' / 'var(--c-green)'` (állapotsor színe) | `SV:267`, `401` |
| `max-width:320px`, `max-width:200px` (dátum/legördülő) | `LU:73`, `80`, `84` |
| `display:flex;gap:12px;flex-wrap:wrap` | `LU:79` |
| `fr.style.cssText = 'position:fixed;width:0;height:0;…'` (nyomtató-iframe) | `HV:340` |
| Beágyazott `<style>` a nyomtatáshoz: `font:11px Calibri…`, `#999`, `#eee`, `#555` | `HV:345-348` |

---

## 6. Megfigyelések (súlyosság szerint, javaslat nélkül)

### Súlyos

1. **A jogrács sikerüzenete soha nem látszik.** `state('✓ Jog megadva')` után a `render()` lecseréli az egész kártyát, az `#jog-state` újra üres (`SV:270`, `39-43`). Jogváltoztatás után semmilyen visszajelzés nincs, csak a jelölő állapota.
2. **A jogok azonnal mentődnek, megerősítés és visszavonás nélkül** egy 19 × N-es rácson, jelölő-kattintásra (`SV:274-278`). Az `ui.expert`, `settings.schema`, `accounts.manage`, `renewals.*` elvétele egy véletlen kattintás.
3. **A kizárás elleni védelem nem látszik előre.** A saját szint `accounts.manage` cellája szokásos, bekapcsolt jelölő; a tiltásról csak a kattintás utáni hiba tájékoztat (`RO:223-228`), a rács alatt, 19 sor után (`SV:221`, `271`).
4. **„Törlés” és „Alapra” megerősítés nélkül** (`SV:283-294`). A „Törlés” beépített szintnél is megjelenik (`SV:252`, nincs `builtin` feltétel); az „Alapra” a szint összes jogát cseréli, a változás listázása nélkül (`RO:312-320`).
5. **Fiók-szint azonnal vált a legördülőből** (`SV:410-415`); megerősítés csak vezetői → nem vezetői irányban (`417-421`). Admin szintre emelés egy elkattintható select.
6. **Minden mentés az egész Beállítások fület újrarajzolja** (`SV:39-148`; hívók: `270`, `403`). A kód saját kommentje szerint ez a mentetlen szótár-szerkesztést is vinné (`SV:23-24`); ugyanígy elvész az EH-mezők mentetlen tartalma, a lenyitott `<details>` bezárul (`SV:224`), a görgetési pozíció `?`.
7. **A séma mentése nincs megvárva, a „Mező módosítva/felvéve” akkor is megjelenik, ha a mentés elbukik** (`SV:1274-1276`, `1022`, `1317-1319`), szemben a szótárral, ahol a kód saját megjegyzése szerint ez hiba volt (`SV:819-826`).
8. **Döntés nézet módban:** a „Döntés…” és „Jegyzet…” gomb aktív, az ablak teljes kitöltése után derül ki a „Nézet módban nem rögzíthetsz” hiba, toastként (`HV:33-35`, `465`, `470`; a lila sáv szövege: `APP:229-230`). Ugyanez a nyugtázásnál (`HV:535`, `621`).
9. **A kitöltött döntésablak elveszhet:** az overlay-kattintás bezárja (`APP:121-123`), Esc-kezelés nincs; az indoklás (kötelező, ha az ügy fut, `HV:429-440`) nincs megőrizve.
10. **Az Összesítő „Mind olvasott” gombja nem nullázza a számlálót**, mert a nyugtázandó tétel mindig olvasatlan (`HV:556-559`, `612`); és belépéskor az ablak minden alkalommal magától megnyílik, amíg ilyen tétel van (`HV:77-80`).

### Közepes

11. **Hibák csak toastban, a döntésablakban:** „Válaszd ki: hosszabbít vagy nem hosszabbít.” 2,8 s-ig látszik (`HV:453`, `APP:67`), a mezők közelében nincs beágyazott hiba (a Beállítások mezőszerkesztője `ef-error`-t használ, `SV:1103`) — következetlen.
12. **Az Összesítő „Teendők” tételére kattintva az ügyintéző a Hosszabbítások fülre és az Előzmény-ablakba jut, nem az Ügyek fülre** (`HV:613-619`: a `switchTab('cases')` ág csak empId nélküli tételnél fut); pl. „Indítható: <név> — a K2 jóváhagyta” (`HS:637`).
13. **Az Adatminőség korlátja:** soronként max. 40, a többi elérhetetlen (`HV:362`, `371`); a soron „Előzmény” gomb van, a javítás viszont a Nyilvántartásban történik (`HV:369`, `381`), link nincs.
14. **A Hosszabbítások kártyája a Beállítások alján van** (`SV:122`), 150 mezős lista és a szótár után; a napi használatú EH elérhetőség adminnál szintén ott (`SV:120`), miközben a kód saját megjegyzése szerint „napi munkaeszköz” (`SV:40-41`). Belső navigáció/horgony nincs.
15. **A fiók-, vezető-, mező-lista nem skálázódik:** 30 fiók / 30 vezető / 150 mező mind kirajzolódik keresés és összecsukás nélkül (`SV:356-371`, `540-551`, `934-940`); az új fiók űrlapja a lista alatt van (`SV:374`).
16. **A „↑/↓” egy lépés a teljes mezőlistában, a csoporthatáron látszólag semmit nem csinál** (a lista csoportonként jelenik meg, a csere a teljes `s.fields` tömbben, `SV:933-940`, `1016-1024`); mentési visszajelzés nincs, `version` nem nő.
17. **PIN-bevitel:** az „Új PIN” a `promptDialog`-ban sima szövegmező (nem `password`, `SV:583`), `maxlength=40` miközben a PIN legfeljebb 12 jegy (`Auth.PIN_MAX`); a felvételnél nincs megerősítő mező (`SV:385`).
18. **Hibaüzenet távol a hibaokozótól:** a `promptDialog` az `onOk` előtt bezárul (`SV:590`), így az Új PIN / Átnevezés hibája a kártya `#fk-state`-jében jelenik meg (`SV:401`), a 30 soros lista alatt.
19. **Letiltott gombok ok nélkül:** „Jegyzet…”, „Előzmény”, „Kijelölés törlése” disabled `title` nélkül (`HV:295-299`); a „Döntés…” `title`-je általános (`HV:294`) és nem különbözteti meg a „több sor van kijelölve” és a „nem dönthetsz róla” esetet.
20. **Félrevezető eszköztár-szöveg** a „Döntés…” mellett: „Kijelölés nélkül a lista (szűrt) egésze megy ki” (`HV:290-291`) — ez csak az Xlsx-re és a Nyomtatásra igaz.
21. **A jelenlegi döntés rádiója letiltott**, csak halványítva, ok nélkül az opciónál (`HV:437`, css `67`).
22. **Sérült napló esetén a „Döntés…” gomb aktív marad**; a piros sáv szerint a rögzítés nem lehetséges (`HV:99-101`, `293`).
23. **Betöltésjelző nincs, hamis üres állapot lehetséges:** az `init` a betöltés előtt rendereli a fület (`HV:66`), a `ujratolt` aszinkron (`69-74`); „Nincs döntésre váró dolgozó.” megjelenhet adat helyett (`?`).
24. **Jogosultsági napló:** 100 bejegyzés / 260 px (`SV:628`, `655`), nincs szűrés, régebbi nem érhető el; a „Mire” cella 180 px-nél levágódik (`css/app.css:395-402`), `title` nélkül (`SV:664`).
25. **A rács első oszlopában a hosszú magyarázatok levágódhatnak** (`.data-table td { max-width:180px; overflow:hidden; text-overflow:ellipsis }`, `app.css:395-402`, `SV:179-184`) `?`; a teljes szöveg csak a `title`-ben.
26. **A rács jelölői nem kaptak hozzáférhető nevet** (`SV:187-189`: nincs `aria-label`/`title` a szint+művelet párosra); a csengő sem (`index.html:72`, csak `title`).
27. **A szintek magyarázata (`hint`) a felületen sehol nem szerkeszthető és nem látszik** (`RO:77-92`; létrehozás: `hint = ''`, `RO:257`; a rácsfejlécben nincs, `SV:170-175`).
28. **Az „Összesítő” név félrevezető:** valójában értesítéslista (`HV:589`, `575-624`), a fejlécben „Összesítő — nincs új tétel” (`HV:572`); a számláló nincs felső korláthoz kötve (`HV:570`).
29. **A szótár és a séma „ellentmondás” részletei csak `title`-ben** vannak (`SV:763-764`, `929-930`), a toast mégis így küld oda: „nézd meg a kártya fejlécét” (`SV:841`).

### Alacsony

30. **A sorjelölő csík a 3. oszlopra van kötve** (`td:nth-child(3)`, `hosszabbitas.css:16`, `18`, `26`, `28`); ha a picker oszlopsorrendje/oszlopai változnak (oszlopválasztó, mentett nézet), a jel máshová kerül (`?`).
31. **Az Xlsx fájlnévben ékezet** („Hosszabbitas_Döntésre_vár_…”, `HV:334`); a toast nem mondja meg, hová mentett (`HV:335`).
32. **A nyomtatás hibakezelés nélküli**, popup-/nyomtató-hiba nem jelenik meg (`HV:338-356`).
33. **Rendszeres szakszó a felületen** (K2, HRBP, séma, enum, kulcs, JSON/config fájlnevek, `{{…}}` jelölők) az egyszerű módban is látszik, mert ezekben a fájlokban nincs `expert-only` (lásd bevezető; `SV:81-103`, `206-213`).
34. **Kettős terminológia:** „Hosszabbít / Nem hosszabbít” (`HV:24`) kontra az értesítésben „Igenre módosított” (`HS:634`); a „Vezető” szintnév (`RO:91`), a „Közvetlen vezető” mező és a „Vezetői fiók” (`SV:530`) ugyanarra a szóra épül.
35. **Dátum a döntési ablak egyedi mezőjénél natív `<input type="date">`** (`HV:406`), miközben az app saját `dateFieldHtml`-t használ a hatjegyű évszám hiba miatt (`LU:82`, `utils.js` megjegyzés) — csak akkor érvényesül, ha a konfigurációban lenne `date` típusú mező (jelenleg csak az „Indoklás”, `HS:52`); szerkesztő a felületen nincs hozzá.
36. **A harang szín-jelzése** (erős tétel = halványpiros) csak színnel különbözik (`hosszabbitas.css:82`).
37. **Új szint létrehozása**: nincs „másolás meglévőből”, a 19 jogot egyenként kell kipipálni egy nem csoportosított, tördelt listában (`SV:193-197`, `233`).
38. **A Hosszabbítások fül állapota** (a „Korábbi körök is” jelölő) nincs megőrizve (`HV:22`, `152`), míg a táblák oszlopnézete igen (`HV:265`).
39. **EH elérhetőség:** nincs formátumellenőrzés, mentetlen-jelzés vagy hibakezelés (`SV:710-716`); a „✓ Elérhetőség mentve” akkor is megjelenik, ha a háttér-mentés elbukna (`?`).
