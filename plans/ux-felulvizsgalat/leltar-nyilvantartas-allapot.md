> **Melléklet a [TERV-ux-felulvizsgalat.md](../TERV-ux-felulvizsgalat.md)-hez** (2026-12-01, `v10.121`). Részletes leltár, amelyet
> egy segéd-ügynök (sonnet) készített a kód **olvasásával**; a fájl:sor hivatkozások a v10.120-as kódra
> vonatkoznak. A „?”-lel jelölt pontok nem ellenőrzöttek. A tervbe emelt fő állításokat a fő session
> böngészőben is igazolta — azok a terv 4. fejezetében „igazolva” jelzést kapnak. Ez nem terv, hanem bizonyítékgyűjtemény.

# UI-leltár: Nyilvántartás és Ügyállás fül

Készült: 2026-12-01, csak olvasással (a repóban nem módosítottam semmit, nem futtattam az appot — ami futtatás nélkül nem dönthető el, azt „?" jelöli).
Repó: `C:\dev\munka\aumovio\docgen`. Fájl:sor hivatkozások a `docgen` gyökerétől értendők.

Rövidítések: RV = `js/modules/registry/registry-view.js`, EF = `employee-form.js`, ES = `employee-summary.js`, EH = `employee-history.js`, BE = `bulk-edit.js` (mind `js/modules/registry/`), XIO = `xlsx-io.js`, AL = `js/modules/allapot.js`, LU = `js/modules/leaders-ui.js`, CP = `vendor/client-picker.js`, CT = `js/modules/cases/case-timeline.js`.

**Mód-oszlop általános megjegyzés:** ebben a két fülben (és a használt párbeszédekben) NINCS `expert-only` osztály (a rendszerben összesen egy van: `js/modules/docgen.js:587`). Ezért minden elem „mindkettőben" látszik. A `ui.expert` csak az `admin` szinthez tartozik (`js/schema/roles.js:78`, `ROLE_ACTIONS` mind) — a többi szint (ügyintéző, HRBP, Vezető) mindig az egyszerű módot kapja.

---

## 1. Képernyő-szerkezet

### Nyilvántartás fül (`#tab-registry`, `registry`, kapu: `registry.read`)
Régiók balról jobbra, fentről lefelé (RV:335-378):
1. **Oldalsáv** (RV:411-431): „Adatok helye" (adatmappa neve / sérült / engedélyre vár / böngésző tároló), „Állapot-kivonat" (csak `registry.write` + fájl-háttér), „Állapot" (Aktív / Kilépett / Séma verzió számlálók).
2. **Kártya fejléc**: „Munkavállalók" + „N személy" számláló.
3. **Eszköztár 1**: keresőmező, „Kilépettek is" pipa, „Új munkavállaló".
4. **Eszköztár 2** (import/export): Import adatbekérőből…, Frissítés törzsszám alapján…, Export xlsx-be, Üres sablon letöltése, Legutóbbi változások, export-megjegyzés.
5. **Táblázat** (`ClientPicker.inline`, CP): saját eszköztár (Oszlopok, Nézetek, Csak kijelölt, Szűrők törlése, súgó), szűrősáv, fejléc rendezéssel/szűréssel, sorok jelölőnégyzettel, lábléc (kijelölve / látszik / összes).
6. **Műveleti sáv** a táblázat alatt (RV:561-595): a kijelölésre vonatkozó 10-11 gomb.
7. **Párbeszédek** (egyetlen közös `#dialog-overlay`, egyszerre egy): adatlap (Összesítő), szerkesztő űrlap, előzmények, tömeges szerkesztés (2 lépés), import előnézet, frissítés-előnézet, kilépés, bejelentési figyelmeztetés, végleges törlés, közvetlen vezető, visszaállítás, mentési ütközés.

Fő munkafolyamatok (kattintásszám a fül megnyitásától, gépelés nélkül):
- **Új dolgozó felvétele:** Új munkavállaló (1) → űrlap, 4 kötelező mező (vezetéknév, keresztnév, születési dátum, állampolgárság; seed-schema.js:101/106/157/172) + 84 egyéb mező 11 csoportban → Mentés (2). Minimum 2 kattintás + gépelés; nincs lépésekre bontás. Alternatíva: Import adatbekérőből… (fájlválasztó + előnézet + „Import végrehajtása" = 3).
- **Egy mező javítása:** keresőbe gépelés → sor dupla kattintása (2 kattintás, Összesítő) → az adatra kattintás (szerkesztő a mezőnél nyílik, ES:77-84) → módosítás → Mentés → vissza az adatlapra. ≈ 4 kattintás + gépelés. Egyszeri kattintás a soron csak kijelöl (CP:466-481); a „Szerkesztés" gomb a kijelölés után 2 kattintás (sor + gomb).
- **Lejáró engedélyek megtalálása:** nincs erre külön szűrő vagy figyelmeztetés a listán. Út: Oszlopok (1) → „Tartózkodási engedély lejárata" pipa (2) → Alkalmaz (3) → fejléc rendezés (4) ≈ 4-5 kattintás; a nézet fiókonként megmarad (RV:540, CP:266-273) és Nézetként is menthető. A lejárat színezése csak személyenként, az adatlap csempéjén van (ES:128-144).
- **Vezető (megtekintő) szint:** ez a fül nem látszik neki (`registry.read` hiányzik; a szintnek csak `registry.read.own` van, roles.js:93) — lásd Ügyállás.

### Ügyállás fül (`#tab-allapot`, `allapot`, kapu: `cases.read.own`)
Régiók (AL:124-146):
1. **Kártya fejléc**: „Ügyállás" + „N dolgozó · M sor".
2. **Bevezető szöveg** (`sv-intro`): kire vonatkozik a lista, honnan jön a hozzárendelés, 30 napos lezárt-láthatóság.
3. **Táblázat** (`ClientPicker.inline`, a teljes eszköztárral) 8 oszloppal; vagy üres-állapot szöveg.
4. **Műveleti sáv**: kijelölve-számláló, Részletek, Xlsx, Nyomtatás, Kijelölés törlése.
5. **Helyettesítés kártya** (csak ha a fiók vezetői fiók): helyettesek listája + „Helyettes kijelölése…".
6. **Párbeszédek**: Részletek (ügy-idővonal), Helyettesítés (LU:66-93).

Fő munkafolyamat (Vezető): belépés után a látható fülek közül az első nyílik (app.js:45 `vis[0]`; a Vezetőnek `docgen` nem látszik, így az Ügyállás vagy a fülsorrend szerinti első). **Saját dolgozó ügyének állása: 0 kattintás** (a táblázatban azonnal ott van), a részletekhez sor kijelölése + „Részletek" = 2 kattintás.

---

## 2. Elemtáblázatok

Jelölések: „Mód" = Egyszerű / Szakértő módban látszik (minden elem: mindkettő, lásd fent). „Kapu": a fül maga `registry.read`; „—" = a fülön belül nincs külön ellenőrzés.

### 2.1 Nyilvántartás — Oldalsáv

| # | Elem (felirat) | Hely | Mire jó | Kapu | Mód | Állapotai |
|---|---|---|---|---|---|---|
| 1 | „Adatok helye" (szakasz) | RV:412-414 | az adatok tárolójának megjelenítése | — | mindkettő | négy változat: sérült (RV:385-392), engedélyre vár (393-396), fájl (397-399), böngésző tároló (400-409) |
| 2 | „Az adatfájl sérült" + a hibaüzenet nyers szövege (`corruptError.message`) | RV:387-390 | sérült adatfájl jelzése | — | mindkettő | hiba: igen; a fő területen magyarázat nincs (lásd megfigyelés 14) |
| 3 | „Visszaállítás mentésből" | RV:391 | mentés visszatöltése | — | mindkettő | csak sérült állapotban látszik |
| 4 | „Másik adatmappa" | RV:392, 399 | adatmappa cseréje, költöztetéssel (RV:975-999) | **—** (bármely belépett felhasználó) | mindkettő | letiltás nincs; megerősítés nincs; sikernél toast (RV:994, 997) |
| 5 | „Az adatmappa engedélyre vár: <név>" + „Hozzáférés megadása" | RV:395-396 | mappa-engedély kérése | — | mindkettő | elérhető állapot csak próba módból (a belépőképernyő előtte kéri: login.js:113-155); sikertelennél toast „A hozzáférés nem lett megadva." (RV:1109) |
| 6 | „Böngésző tároló" + magyarázó szöveg + „Adatmappa kiválasztása" | RV:402-408 | próba/IDB üzem jelzése | — | mindkettő | szöveg: „Az adatok jelenleg a böngészőben vannak…" |
| 7 | „Állapot-kivonat" szakasz + „Kivonat kiírása" | RV:416-425, kezelő 433-443 | vezetőnként 1 szűkített JSON a `allapot\` mappába | `registry.write` + fájl-háttér | mindkettő | tiltott állapotban a szakasz **elrejtve**, indoklás nincs. **? Valószínűleg soha nem jelenik meg normál belépés után:** a `renderSidebar()` a belépés ELŐTT fut (app.js:305 → RV:41,157), ekkor `Auth.can()` hamis; belépés után nincs újrarajzolás (a fülaktiváló csak `renderList()`-et hív, RV:45-47) |
| 8 | „Állapot": „Aktív", „Kilépett", „Séma verzió" | RV:426-431, 450-458 | számlálók | — | mindkettő | betöltés előtt „–" |
| 9 | toast „✓ N kivonat (M sor) a allapot\ mappában" | RV:436 | sikerjelzés | `registry.write` | mindkettő | hiba: `toast(e.message,'error')` (RV:441); üres kivonatnál: „Egyetlen dolgozónál sincs kitöltve a „Közvetlen vezető" mező…" (AL:346-347) |

### 2.2 Nyilvántartás — Eszköztárak

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotai |
|---|---|---|---|---|---|---|
| 10 | „Munkavállalók" + „N személy" | RV:342-343, 497 | cím + találatszám | — | mindkettő | üres: számláló „0 személy" |
| 11 | Kereső, placeholder „Keresés név, cím vagy azonosító szerint…" | RV:347-348, 605-610 | szabad szavas keresés (150 ms késleltetés) | — | mindkettő | nincs `label`/`aria-label`; **minden mezőben keres, a rejtett oszlopokban is** (employee-repo.js:442-449) |
| 12 | „Kilépettek is" (pipa) | RV:349-352, 611-614 | kilépettek megjelenítése | — | mindkettő | — |
| 13 | „Új munkavállaló" | RV:353, 615, 738-741 | űrlap megnyitása | **—** (HRBP-nek is) | mindkettő | betöltés előtt toast „A nyilvántartás még nem töltődött be." (RV:739) |
| 14 | „Import adatbekérőből…" | RV:356-359, 617-623 | xlsx beolvasása, előnézettel | **—** | mindkettő | `hidden` fájlmező a címkében → billentyűvel nem nyitható; betöltés előtt toast (RV:621) |
| 15 | „Frissítés törzsszám alapján…" (tooltip: „Meglévő dolgozók adatai egy táblázatból (pl. SAP-export): a törzsszám párosít, a felismert nevű oszlopok frissülnek — tételenként jóváhagyva") | RV:360-364, 624-630 | meglévők mezőinek frissítése | — (de a frissíthető mezők a `canWriteGroup`-ot követik, XIO:209-214) | mindkettő | mint fent |
| 16 | „Export xlsx-be" (felső) | RV:365, 631-635 | a SZŰRT, látható halmaz exportja | **—** | mindkettő | üres halmaznál toast „Nincs exportálandó rekord." (XIO:47); betöltés előtt **nincs védve** (a `search()` kivételt dob, employee-repo.js:149-151) |
| 17 | „Üres sablon letöltése" | RV:366, 636-637 | üres adatbekérő | — | mindkettő | siker/hiba toast (XIO:37, 40) |
| 18 | „Legutóbbi változások" (tooltip: „Minden dolgozó változásai időrendben, legfrissebb elöl — import, űrlap, tömeges ügy…") | RV:367-368, 638-646 | globális naplónézet | — | mindkettő | betöltés előtt toast (RV:639) |
| 19 | export-megjegyzés (`#rg-export-note`): „az export a N látható rekordot viszi" | RV:369, 503-505 | magyarázat az exporthoz | — | mindkettő | csak szűrésnél/kilépettekkel látszik, egyébként üres |

### 2.3 Nyilvántartás — Táblázat (CP)

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotai |
|---|---|---|---|---|---|---|
| 20 | Alapértelmezett oszlopok: a séma „Vezetéknév", „Keresztnév", „Születési dátum", „Állampolgárság", „Beosztás" címkéi + „Azonosító" + „Hosszabbítás" (az „Állapot" oszlop létezik, de alapból rejtett) | RV:12, 518-519, 537-538; tableRow 478-489 | a lista oszlopai (88 sémamezőből a címkékkel) | — | mindkettő | oszlopválasztás fiókonként mentve (RV:540) |
| 21 | „Oszlopok" gomb + popup „Látható oszlopok", „Keresés oszlopok közt…", „Mind kikapcsolása", „Alkalmaz" | CP:929-936, 699-743 | oszlopok be/ki (minden sémamező elérhető, pl. TAJ, bankszámla) | — | mindkettő | — |
| 22 | „Nézetek" + „Mentett nézetek", „Új nézet neve…", „Mentés", „Még nincs mentett nézet" | CP:937-942, 745-800 | oszlop+rendezés+szűrő mentése | — | mindkettő | üres lista szöveggel (CP:757) |
| 23 | „Csak kijelölt" / „Szűrők törlése" | CP:944-945, 219-228 | kijelöltek mutatása / szűrők nullázása | — | mindkettő | nincs tiltott állapot |
| 24 | Súgó gomb (kérdőjel-ikon, `title="Billentyűparancsok"`) + popup | CP:946-952, 802-827 | gyorsbillentyűk | — | mindkettő | a lista „Mentés — Enter", „Bezárás / popup elvet — Esc" a beágyazott módban nem releváns (CP:855) |
| 25 | Szűrősáv „Aktív szűrők", chipek, „Rendezve · oszlop ↑/↓", „Mind törlése" | CP:412-450 | az aktív szűrők mindig látszanak | — | mindkettő | sáv rejtve, ha nincs szűrő |
| 26 | Fejléc: oszlopnév, rendezés-ikon, szűrő-ikon; húzható szélesség | CP:340-373, 506-528 | rendezés, szűrőpopup (Rendezés / Feltétel / Értékek, „(Mindenki)", „Szűrő törlése", „Alkalmaz") | — | mindkettő | `th` nem fókuszálható, egérre épül |
| 27 | Sorok: jelölőnégyzet, „#" sorszám, cellák (`title` = érték) | CP:375-410 | kijelölés (kattintás, Shift+kattintás, Ctrl+A, Ctrl+I, Space, ↑↓); **dupla kattintás: Összesítő** (RV:548, CP:237-240) | — | mindkettő | kilépett: dőlt+halvány (RV:542-545, registry.css:48); „nem hosszabbítjuk": borostyán csík (registry.css:412) |
| 28 | Üres találat: „Nincs találat / Módosíts a szűrőkön vagy a keresőn." | CP:376-384 | üres szűrt lista | — | mindkettő | szöveg van |
| 29 | Üres nyilvántartás: „Még nincs felvett munkavállaló. Kezdd az „Új munkavállaló" gombbal, vagy importálj egy adatbekérő táblázatot." | RV:509-515 | első használat útmutatója | — | mindkettő | útmutató van |
| 30 | Lábléc: „N kijelölve · N látszik · N összes" | CP:452-463 | számlálók, a „kijelölve" kattintható (csak kijelöltek) | — | mindkettő | — |
| 31 | Sok adat (300+) | CP:324-337, 375-410, 266-273 | — | — | — | **nincs kezelve**: nincs lapozás/virtualizálás; a magasság `calc(100vh - 330px)` görgetés (registry.css:23); minden kijelölés/szűrés a TELJES `tbody`-t újraépíti és `localStorage`-ba ír; az adatváltozás minden dolgozó sorát újraszámolja (RV:521) |
| 32 | Betöltésjelző | RV:40-49, app.js:303 | — | — | — | csak a belépőképernyő „Adatmappa és fiókok betöltése…" szövege; a táblában nincs |

### 2.4 Nyilvántartás — Műveleti sáv (a kijelölésre, RV:561-595)

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotai |
|---|---|---|---|---|---|---|
| 33 | „Jelölj ki sorokat a művelethez" / „N kijelölve" | RV:572-573 | állapotjelző | — | mindkettő | — |
| 34 | „Összesítő" (tooltip „Egy kijelölt dolgozó adatai egy lapon (dupla kattintás a soron)") | RV:574-575, 656 | adatlap | — | mindkettő | letiltva, ha nincs pontosan 1 kijelölt; **a tooltip mondja, mikor aktív** |
| 35 | „Előzmények" (tooltip „Egy kijelölt rekord előzményei") | RV:576-577 | változásnapló | — | mindkettő | mint fent |
| 36 | „Szerkesztés" (tooltip „Egy kijelölt rekord szerkesztése") | RV:578-579 | űrlap | **—** (HRBP-nek is) | mindkettő | mint fent |
| 37 | „Tömeges szerkesztés…" | RV:580-581 | ugyanaz az érték több dolgozónál | `registry.write` vagy `registry.write.hr` (RV:569) | mindkettő | a tiltott szintnek **rejtve**; 0 kijelölésnél letiltva, tooltip nem mondja meg miért |
| 38 | „Kilépettnek jelölés" / „Visszavétel" | RV:582-583 | kilépés rögzítése dátummal | **—** | mindkettő | 0 kijelölésnél letiltva, tooltip nincs |
| 39 | „Nem hosszabbítjuk" / „Mégis hosszabbítjuk" (tooltipek RV:585-587) | RV:584-588, 658-664 | a lejáró engedély kikerül a teendők közül | **—** | mindkettő | **azonnal végrehajtódik**, megerősítés nincs, csak 2,8 s-os toast (RV:661-662) |
| 40 | „Közvetlen vezető…" | RV:589-590 | vezető hozzárendelése | `canWriteGroup(a mező csoportja)` (RV:689-693) | mindkettő | a tiltott szintnek rejtve |
| 41 | „Export xlsx-be" (alsó) | RV:591, 667 | a KIJELÖLTEK exportja | **—** | mindkettő | azonos felirat a felső gombbal, más hatókör |
| 42 | „Törlés" (piros; tooltip „Végleges törlés – téves felvitel javítására") | RV:592-593 | végleges törlés | **—** (HRBP-nek is) | mindkettő | 0 kijelölésnél letiltva; megerősítő párbeszéd (RV:893-943) |
| 43 | „Kijelölés törlése" | RV:594, 652 | kijelölés nullázása | — | mindkettő | 0-nál letiltva |
| 44 | toast „Nincs kijelölt rekord." | RV:654 | védőháló | — | mindkettő | `warn` |

### 2.5 Nyilvántartás — Adatlap („Dolgozói adatlap", ES:39-91)

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotai |
|---|---|---|---|---|---|---|
| 45 | Fej: név, tények (törzsszám, állampolgárság, szül., beosztás), „aktív"/„kilépett · dátum"/„nem hosszabbítjuk" címkék, „Kattints egy adatra a szerkesztéshez" | ES:103-126 | áttekintés | — | mindkettő | a „Kattints…" felirat a HRBP-nek is megjelenik, pedig a mezők nagy része zárolt lesz |
| 46 | Csempék: „Tartózkodási engedély", „Útlevél", „Nyitott ügy (N)" | ES:128-162 | lejáratok, legsürgősebb ügy | — | mindkettő | „nincs lejárat megadva", „lejárt/lejár …", „nincs nyitott ügye", színes (lejárt / ≤90 nap) |
| 47 | Kártyák témánként (`ef-group-title`), sorok (`es-row`, kattintás → szerkesztő a mezőnél) | ES:166-190 | adatok olvasása | — | mindkettő | üres mezők rejtve; üres kártya rejtve |
| 48 | „Egyéb azonosítók" | ES:197-205 | ismeretlen típusú azonosítók | — | mindkettő | — |
| 49 | „Ügyek (N)" | ES:207-223 | ügylista | — | mindkettő | nincs ügy → szakasz rejtve |
| 50 | Lábléc: „Minden mező (N üres)" pipa, „Előzmények", „Szerkesztés", „Bezárás" | ES:62-70 | — | — | mindkettő | a pipa állapota fiókonként megmarad (`emp_summary_empty`) |

### 2.6 Nyilvántartás — Szerkesztő űrlap („Új munkavállaló" / „Munkavállaló szerkesztése" / „Hiányzó adatok pótlása", EF:28-53)

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotai |
|---|---|---|---|---|---|---|
| 51 | „Azonosítók és történetük": magyarázat, lista (típus, érték, időszak, „aktuális"/„lejárt", `×`), új sor: típus-választó, „Azonosító értéke", kezdet („Érvényesség kezdete"), „Hozzáadás" | EF:227-267, 334-362 | SAP, engedély, útlevél, adó, TAJ azonosítók története | **— (a HRBP is módosíthatja)** | mindkettő | üres: „Még nincs rögzített azonosító."; hibák a lábléc-sávban („Ez az azonosító már egy másik személyhez tartozik…", EF:343) |
| 52 | Csoportok a sémából: Hatósági azonosítók, Kapcsolat, Alapadatok, Születési adatok, Végzettség és nyelv, Okmányok, Magyarországi szálláshely, Eltartott hozzátartozók, Korábbi (külföldi) lakcím, Foglalkoztatás, Csak HR tölti (seed-schema.js:53-65); 88 mező / 4 kötelező (`*`, `title="Kötelező mező"`) | EF:124-144, 152-224 | adatbevitel | `canWriteGroup(csoport)` mezőnként | mindkettő | betöltés: n/a; hiba: mező alatti hibaszöveg + „N mező javításra vár." (EF:398); hosszú űrlap, csoport-navigáció nincs |
| 53 | Azonosítóból tükrözött mezők: „az Azonosítók blokkból", `readonly`, `title="Az Azonosítók blokkból töltődik"` | EF:158-169 | duplikált mezők kiszolgálása | — | mindkettő | letiltott, a **miért** látszik (jegyzet + tooltip) |
| 54 | Közvetlen vezető / K2 választó: „—", fiók-nevek, „⚠ <érték> (nincs ilyen fiók)" | EF:183-194 | csak vezetői fiók választható | `canWriteGroup` | mindkettő | ismeretlen érték megmarad jelölve |
| 55 | **Zárolt mező** (HRBP: a nem „Csak HR tölti" csoportok): `readonly disabled`, `title="Ezt a mezőt a mostani szinttel nem szerkesztheted."`, `ef-field--locked`: szürke háttér + „🔒" a címke után (CSS) | EF:203-224; login.css:125-133 | HRBP olvashatja, nem írhatja | `canWriteGroup` | mindkettő | **indoklás:** csak tooltip, nem mondja meg, KI szerkesztheti és hol; a 🔒 szöveg nélküli; a szürkítés csak `.field-input`-ra szól, a zárolt legördülőre nem (login.css:125) |
| 56 | „Számított mezők" előnézet | EF:269-288 | képletek élő előnézete | — | mindkettő | „—" ha üres |
| 57 | Hiánypótló sáv: „A(z) <sablon> generálásakor ezek hiányoztak:", mező-gombok (`title="Ugrás a mezőhöz"`), „Csak a hiányzó mezők", „Ebből semmi nem a nyilvántartásban pótolható.", „Nem sémamező — …", „Fordítatlan (… Beállítások → Szótár)" | EF:57-80, 83-102 | a DocGen hiánynaplójából érkező javítás | — | mindkettő | — |
| 58 | Lábléc: hibasáv (`#ef-error`), „Mégse"/„Vissza a listához", „Mentés" | EF:40-44 | — | — | mindkettő | **a Mégse megerősítés nélkül elveti a változást**; háttérkattintás is bezárja |

### 2.7 Nyilvántartás — Előzmények, Legutóbbi változások, Tömeges szerkesztés, Import

| # | Elem | Hely | Mire jó | Kapu | Mód | Állapotai |
|---|---|---|---|---|---|---|
| 59 | „Előzmények — <név>": bejegyzések (művelet, dátum, ki, forrás-címke, előtte → utána tábla) | EH:98-105, 67-88 | változásnapló | — | mindkettő | üres: „Ehhez a személyhez még nincs rögzített változás." (EH:93) |
| 60 | „Legutóbbi változások": „Szűrés névre", „Minden forrás", „N bejegyzés", táblázat (Időpont, Dolgozó, Művelet, Forrás, Ki, Változás) | EH:139-200 | globális napló; sorra kattintás/Enter → szerkesztő | — | mindkettő | sorok fókuszálhatók (`tabindex=0`, EH:175); sok adat: legfeljebb 500 sor + „a legutóbbi 500 / N bejegyzés" (EH:109,171); üres: „Nincs a szűrésnek megfelelő bejegyzés." |
| 61 | „Tömeges szerkesztés — N dolgozó": csip-lista (max 30), „+ Mező hozzáadása…", mezők `×`-szel, „Mi fog változni? — összesítő…" | BE:122-152 | mezők tömeges írása | `registry.write`/`.hr` | mindkettő | a nem írható mezők **ki sem kerülnek a listából**, indoklás nélkül (BE:41-42); gomb letiltva, amíg nincs mező; hibák a `#be-err`-ben |
| 62 | „Összesítő — N dolgozó": régi → új, „(törlődik)", „‹ Vissza", „Jóváhagyom és rögzítem" | BE:192-219 | jóváhagyás előtti áttekintés | — | mindkettő | „Rögzítés…" gombfelirat (BE:224); részleges siker külön párbeszéd (BE:234-242) |
| 63 | „Import előnézete": munkalap, számlálók (új / frissítés / duplikátum / hiányos / ismeretlen érték / vezetőnév nem fiók), tábla (Sor, Név, Művelet, Megjegyzés), „A hiányos sorok kihagyása…", „Import végrehajtása" | XIO:87-181 | importelőnézet | **—** | mindkettő | sok adat: a tábla magassága 320 px görgethető (registry.css:340), lapozás nincs |
| 64 | „Frissítés törzsszám alapján — előnézet": tételenként pipa, „Mind / egyik sem", „Kijelöltek rögzítése" | XIO:231-340 | tételes jóváhagyás | a mezők `canWriteGroup` szerint | mindkettő | üres: „Nincs mit frissíteni…" (XIO:287), gomb letiltva |

### 2.8 Nyilvántartás — Modális ablakok és megerősítések

| # | Elem | Hely | Kapu | Állapot / megjegyzés |
|---|---|---|---|---|
| 65 | „Kilépettnek jelölés": „Kilépés dátuma*", „Mégse", „Kilépettnek jelölés" | RV:759-808 | — | hiba a mező alatt (RV:799); vegyes kijelölésnél csak az aktívakat jelöli (RV:677) |
| 66 | „Bejelentési kötelezettség": figyelmeztetés + határidő, „Bejelentési ügy megnyitása (N)", „Rendben" | RV:818-883 | — | sikernél toast (RV:881) |
| 67 | „Végleges törlés": felsorolja, mi vész el, „Mégse", „Végleges törlés" (`btn-danger`) | RV:893-943 | — | jó példa: következmény + visszaút megnevezve |
| 68 | „Közvetlen vezető": legördülő, „(vezető törlése)", „Mégse", „Beállítás" | RV:696-736 | `canWriteGroup` | nincs vezetői fiók → toast (RV:699-700) |
| 69 | „Visszaállítás mentésből": rádiólista (időpont, „N személy" / „olvashatatlan" letiltva), „Visszaállítás" | RV:1040-1101 | — | üres: „Nincs biztonsági mentés ebben az adatmappában…" — az olvashatatlan elem letiltása **meg van magyarázva** („olvashatatlan") |
| 70 | „⚠ A mentés elmaradt — valaki más közben írt": „Újratöltés", „Később" | RV:252-262 | — | ütközés-kezelés, magyarázó szöveggel |
| 71 | Toastok (összes, ebben a két fülben) | RV:168, 436, 621, 628, 639, 654, 661-662, 674, 699, 729, 739, 745, 881, 936, 958, 994, 997, 1041, 1089, 1093, 1109; EF:421; XIO:37-79, 168, 178, 309, 321, 327; BE:231, 246; AL:226, 236, 258; LU:51-52, 63, 102, 153 | — | tartam 2,8 s / hiba 4 s (app.js:67); nincs `aria-live` (app.js:61-68) |

### 2.9 Ügyállás

| # | Elem (felirat) | Hely | Mire jó | Kapu | Mód | Állapotai |
|---|---|---|---|---|---|---|
| 72 | „Ügyállás" + „N dolgozó · M sor" | AL:128-131, 170-178 | cím, számláló | `cases.read.own` | mindkettő | frissül adatváltozáskor |
| 73 | Bevezető: „A hozzád tartozó dolgozók ügyeinek állása — a beosztott vezetők és akiket épp helyettesítesz, azokéi is. A hozzárendelés a nyilvántartás „Közvetlen vezető" mezőjéből jön; ha valaki hiányzik, a HR-nél kell pontosítani. A lezárt ügyek 30 napig látszanak." | AL:133-138 | magyarázat | — | mindkettő | — |
| 74 | Táblázat, oszlopok: „Dolgozó", „Közvetlen vezető", „Ügy", „Állás", „Határidő", „Következő lépés", „Lezárva", „Eredmény" | AL:27-28, 76-104, 149-157 | ügyenként 1 sor; ügy nélküli dolgozó: „— / nincs folyamatban lévő ügy" | — | mindkettő | az összes oszlop alapból látszik; a CP teljes eszköztára (Oszlopok, Nézetek, Csak kijelölt, Szűrők törlése, súgó, kereső „Keresés mindenben…" `Ctrl+F`) is elérhető; sok adat: mint 2.3/31 (a tárgyalt vezetőnél ritkán nagy) |
| 75 | Kereső „Keresés mindenben…" `Ctrl+F` | CP:905-913 | a látható oszlopokban keres (CP:286-287) | — | mindkettő | nincs `label` |
| 76 | „N kijelölve" / „Kijelölés nélkül a lista (szűrt) egésze megy ki" | AL:203-204 | mi lesz az exportban/nyomtatásban | — | mindkettő | — |
| 77 | „Részletek" (tooltip „Egy kijelölt ügy idővonala") | AL:205-206, 232-242 | az ügy idővonala (Részletek-ablak) | — | mindkettő | letiltva 0 vagy több kijelöltnél, vagy ügy nélküli dolgozónál (`d:`-sor, AL:201); **miért tiltott: a tooltip nem mondja** |
| 78 | „Xlsx" | AL:207, 226, 244-259 | a látható oszlopok kimenete, `Ugyallas_<nap>.xlsx` | — | mindkettő | siker: toast „✓ N sor xlsx-be mentve"; hiba: „Az xlsx nem készült el: …" |
| 79 | „Nyomtatás" | AL:208, 227, 262-291 | rejtett iframe-ből nyomtatás (fej: „Ügyállás", fiók neve · nap · N sor) | — | mindkettő | — |
| 80 | „Kijelölés törlése" | AL:209 | — | — | mindkettő | letiltva 0-nál, tooltip nincs |
| 81 | Üres állapot: „Nincs hozzád rendelt dolgozó. Ha ez tévedés, a HR a „Közvetlen vezető" mezőben tudja beállítani." / „A dolgozóidhoz nincs rögzített ügy." | AL:293-298 | útmutató | — | mindkettő | van |
| 82 | „Részletek" ablak: `<dolgozó> — <ügytípus>`, ügy-idővonal (CT:285-314: fejléc, „Teendők az engedélyezés után (k/n kész)", benyújtási sáv, idővonal), „Bezárás" | AL:237-241; CT | olvasható idővonal | — | mindkettő | a szerkesztőgombok („javít", teendő-gombok) rejtve, a teendő-jelölők `disabled` (CT:34-36, 219-221, 255-266) — indoklás nincs |
| 83 | „Helyettesítés" kártya: „Távollétedre kijelölhetsz helyettest…", lista (név, időszak, „most érvényes"/„később kezdődik"/„lejárt", `✕` „Helyettesítés törlése"), „Helyettes kijelölése…" | AL:182-195; LU:29-54 | helyettesítés kezelése | csak ha `Auth.isLeader(fiok)` (AL:122) | mindkettő | üres lista: „—"; törlés megerősítés nélkül |
| 84 | „Helyettesítés — <név>" ablak: „Helyettes", „Kezdete", „Vége (üres = visszavonásig)", „Mégse", „Mentés" | LU:66-93 | — | — | mindkettő | nincs másik vezető → toast (LU:63); hiba a mező alatt (LU:106) |
| 85 | Betöltés | AL:30-39, 41-46 | — | — | — | nincs; az adat a belépés előtt betöltött közös repóból jön |

---

## 3. Adatszivárgás-vizsgálat

Megtekintő (Vezető) szint = `registry.read.own`, `cases.read.own`, `renewals.*.own` (roles.js:91-93). A TERV szerint engedélyezett öt adat: név, ügy típusa, ügy állása, határidő, következő lépés (AL:312-363).

### 3.1 Amit a felület a Vezetőnek kiad (Ügyállás)

| Csatorna | Kap-e az ötön túl valamit? | Bizonyíték |
|---|---|---|
| Táblázat (DOM) | **igen, 3 plusz oszlop:** „Közvetlen vezető" (a vezető neve), „Lezárva" (dátum), „Eredmény" (az ügy kimenetele) | AL:27-28, 80, 98-99 |
| `td title` tooltip | nem (csak a megjelenített érték) | CP:400 |
| Kereső / szűrő-popup értéklista | nem: csak a látható oszlopok sorai, csak a saját dolgozók | CP:286-287, 596-600; AL:42-46, 76-103 |
| xlsx | a látható oszlopok, nincs rejtett | AL:213-218, 244-259 |
| Nyomtatás | ugyanaz + a fiók neve | AL:262-291 |
| **„Részletek" ablak** | **igen: több, mint az öt adat** — „iktatószám: …" és „EH: …" (a fejlécben és az eseményeken), „új engedély: …-ig", **„A jelenlegi engedély lejár" dátum** (a dolgozó engedély-lejárata), a rögzítő ügyintéző neve (`ct-user`), az események szabad szövegű **megjegyzése** (`note`), „Teendők az engedélyezés után" (SAP-táblázat, „Okmány megérkezett, sorozatszám rögzítve" állapot), benyújtási ablak-dátumok | AL:239 → CT:200-208, 266-272, 296-300; case-repo.js:437-457, 478-479, 1058-1063 |
| Előzmények / Legutóbbi változások | nem elérhető a Vezetőnek (a gombok a rejtett Nyilvántartás fülön vannak) — lásd alább | RV:367-368 |
| Okmányszám, TAJ, adóazonosító, anyja neve, bér, bankszámla | **a megjelenített nézetben nincs**; a megtekintő Ügyállás kódja nem hivatkozik ezekre | AL (egész fájl) |

### 3.2 Rejtett elem / memória — a lényegi szivárgás

1. **A teljes Nyilvántartás-tábla a Vezető DOM-jában is felépül, belépés előtt.** `RegistryModule.init()` a belépőképernyő MÖGÖTT, a belépés előtt fut (app.js:302-310), betölti az adatmappát (RV:84-159), és meghívja a `renderList()`-et (RV:158), ami minden dolgozóra felépíti a táblát (RV:491-551) a `#tab-registry`-be. A szerepkör-ellenőrzés csak a fülgombot rejti (`applyRole`, app.js:198-200; a fül `display:none`, app.css:181) — a DOM-ot nem. A tábla alapból látható oszlopai: vezetéknév, keresztnév, születési dátum, állampolgárság, beosztás, **„Azonosító" (SAP-szám vagy tartózkodásiengedély-szám)**, „Hosszabbítás" (RV:12, 487, 537-538). Ugyanott: a teljes oldalsáv (Aktív/Kilépett számláló), a műveleti sáv gombjai (törlés, export stb.). Belépés után a tábla újrarajzolása csak adatváltozásnál vagy a (Vezetőnek nem elérhető) fül aktiválásakor történik (RV:45-48), így a pre-login állapot a DOM-ban marad. Elérés: fejlesztői eszközök / elem-vizsgálat; Ctrl+F nem találja (display:none). ? — futtatással nem ellenőriztem, de a kódút egyértelmű.
2. **A `picker.rows` minden dolgozó MINDEN sémamezőjét tartalmazza** (TAJ, adóazonosító, bankszámla, bér, anyja neve mind benne van: `tableRow`, RV:478-489, `tRows` RV:521, `ClientPicker.inline` rows). Ez nem DOM, de a böngésző memóriájában elérhető (konzol).
3. **A Vezető saját Ügyállás-adata is a teljes repóból szűrődik:** `EmployeeRepo.all()` az összes dolgozót betölti, a szűrés csak a megjelenítésnél történik (`Auth.ownsEmployee`, AL:42-46; auth-service.js:539-544). Ezt az AL:12-16 fejléc-kommentje is vállalja („felületi szűkítés… nem védelem"). Az állapot-kivonat (AL:312-363) NEM kerül felhasználásra az Ügyállás nézetben: sehol nem olvassa be a kód (a `KIVONAT_DIR` csak RV:420, 436 és AL:312 helyeken szerepel).
4. **Az Ügyállás tábla mentett beállításai nem fiókonként tárolódnak:** `storageKey: 'docgen-allapot'` (AL:155) fiók-utótag nélkül, míg a Nyilvántartásé `Settings.userKey(...)` (RV:540). A mentett szűrők (értéklisták a „Dolgozó" oszlopra, szűrő-chipek: CP:412-431) és nézetek ezért ugyanazon a böngészőprofilon belépő másik vezetőnek is megjelenhetnek — a chip a kiválasztott értékeket (pl. dolgozónevet) kiírja (CP:419-420). ?: csak közös gépen/profilon valószínű.
5. **A kivonat-fájl** (Kivonat kiírása): csak az öt mező + `vezeto`, `keszult`, `keszitette` kerül bele (AL:352-359); okmányszám/TAJ/adó/bér/bank nincs.

### 3.3 HRBP

- A HRBP **mindent olvas** (roles.js:84-87: `registry.read`, `cases.read`); a TERV-beli szűkítés rá nem vonatkozik, ez szándékos („A HRBP-nek LÁTNIA kell az adatot", EF:203-206). Ide tartozik a TAJ, adóazonosító, bankszámla, bér is a táblázat oszlopválasztójában (CP:710-715), az Összesítőn (ES:174-190), az xlsx-exportban és a keresőben (employee-repo.js:442-449).
- **A „csak HR tölti" zár megkerülhető** (írási szivárgás, nem olvasási):
  - Az „Azonosítók és történetük" blokk semmilyen `canWriteGroup`-ellenőrzést nem kap (EF:227-267, 334-362): a HRBP új SAP-/útlevél-/TAJ-/adóazonosítót rögzíthet vagy törölhet, ami a tükrözött (zárolt) mezőket átírja (EF:370, 327-332).
  - Zárolt **dátum**mezőnél a `.replace('<input ', …)` (EF:211-216) csak az ELSŐ `<input>`-ot tiltja, a `dateFieldHtml` mellé tett naptár-input (`.date-field__cal`, utils.js:52) engedélyezett marad, és a választás visszaíródik a tiltott szövegmezőbe (utils.js:69-77), amit a mentés beolvas (EF:364-371). ? — futtatással nem ellenőriztem.
  - Az „Import adatbekérőből…" (RV:356-359, XIO:62-181), „Kilépettnek jelölés", „Nem hosszabbítjuk", „Törlés" és „Új munkavállaló" gombok nincsenek kapuzva (RV:353, 574-594); az `EmployeeRepo` maga sem ellenőriz jogot (employee-repo.js: nincs `Auth.` hivatkozás).

---

## 4. Szövegek (szakszó, emoji / ikonként használt Unicode)

### 4.1 Szakszavas, felhasználónak szóló szöveg

| szöveg | fájl:sor |
|---|---|
| „Export xlsx-be" (kétszer) | RV:365, 591 |
| „Xlsx" (gomb) | AL:207 |
| „Az xlsx nem készült el: …", „✓ N sor xlsx-be mentve" | AL:226, 258 |
| „Séma verzió" | RV:430 |
| „Böngésző tároló" / „Az adatok jelenleg a böngészőben vannak. Válassz adatmappát, hogy fájlban is meglegyenek – így menthetők és nem tűnnek el a böngésző adatainak törlésével." | RV:402-407 |
| „Az adatfájl sérült" + nyers `corruptError.message` | RV:387-390 |
| „Az adatmappa engedélyre vár" / „Hozzáférés megadása" | RV:395-396 |
| „Adatmappa" (feliratokban, többször) | RV:394, 398-399, 408, 997 |
| „Állapot-kivonat … Vezetőnként egy szűkített fájl a `allapot\` mappába … személyes adat nélkül. Ezt kaphatja meg a műszakvezető." | RV:418-423 |
| „Kivonat kiírása" | RV:424 |
| „✓ N kivonat (M sor) a allapot\ mappában" | RV:436 |
| „Import adatbekérőből…", „adatbekérő táblázat" | RV:357, 514 |
| „Frissítés törzsszám alapján…" + „SAP-export", „tételenként jóváhagyva" | RV:361-362 |
| „Üres sablon letöltése" | RV:366 |
| „A hosszabbítási döntésnapló nem olvasható: …" | RV:168 |
| „A mentés elmaradt — valaki más közben írt", „NEM került a fájlba" | RV:253-257 |
| „az azonosító-története … elvész", „A törlés a `data/backup/` mappából állítható vissza" | RV:914, 919-920 |
| „Mentés minden módosításkor készül, a `backup` almappába." | RV:1053 |
| „Közvetlen vezető… A lista a vezetői fiókokat mutatja… a vezető az Ügyállás fülön…" | RV:715-717 |
| „Csak megtekintő" szint (a régi név) a hibaüzenetben | RV:700 |
| „Kijelölés nélkül a lista (szűrt) egésze megy ki" | AL:204 |
| „N dolgozó · M sor" | AL:130 |
| „Munkalap", „Ismeretlen oszlop (kimarad)", „duplikátum", „hiányos", „ismeretlen érték", „vezetőnév nem fiók", „Nem vezetői fiók", „K2", „HRBP-fiók" | XIO:126-138, 217-221, 101-104 |
| „Az Azonosítók blokkból töltődik", „az Azonosítók blokkból" | EF:166-167 |
| „Nem sémamező — … jelölő", „Fordítatlan (… nincs szótári pár — Beállítások → Szótár)" | EF:74-78 |
| „Ezek a fenti adatokból állnak elő, és a dokumentum-sablonokban is használhatók." | EF:275 |
| Forrás-címkék: „EH-panel", „import törzsszám alapján", „hiányzó-adat napló", „hosszabbítási ügy (iratok)", „tömeges ügyintézés" | EH:27-35 |
| „Honnan történt a változás" | EH:75, 149 |
| „…visszaolvassa a tárolóból", „NEM kerültek a tárolóba", „Visszaolvasáskor eltérés", „a változásnaplóban „tömeges szerkesztés" forrással" | BE:214-215, 239-240 |
| „rekord" (több helyen: „Nincs kijelölt rekord.", „N rekord visszavéve az aktív állományba", „Egy kijelölt rekord előzményei") | RV:577, 654, 674 |
| Picker: „Ügyfelek kiválasztása" (alapcím), „Keresés mindenben…", „(Mindenki)" a szűrő-értéklistában, „Aktuális sor toggle", „Kijelölés invertálása", „Bezárás / popup elvet" | CP:124, 911, 642, 808-812 |
| „Határidő: Nincs határidő – add meg: <…>" (a Vezetőnek, aki nem tud megadni) | case-repo.js:279 (AL:92) |
| Részletek: „iktatószám", „EH", „számított", „Teendők az engedélyezés után" | CT:206-207, 230, 259 |

### 4.2 Emoji / ikonként használt Unicode-jel

| szöveg | fájl:sor |
|---|---|
| „⚠" (figyelmeztető ikon a címben és a szövegben) | RV:253; EF:193; XIO:249, 253, 335; BE:239 |
| „✓" (sikertoast előtag) | RV:436, 730, 1093; XIO:327; BE:231; AL:258; LU:52, 102; utils.js:86 |
| „🔒" (zárolt mező, CSS `content`) | login.css:131 |
| „✕" (helyettesítés törlése) | LU:40 |
| „×" / `&times;` (törlés/eltávolítás gombok) | EF:265; BE:141; CP:430, 437, 755 |
| „→" (régi → új) | BE:207; EH:84, 124 |
| „‹" (Vissza) | BE:217 |
| „↑ ↓" (rendezés, navigáció) | CP:436, 812 |
| „◆ ● ▲ ○" (idővonal-pontok ikonként; a Vezető „Részletek" ablakában) | CT:175-180 |
| „…" (három pont a gombfeliratokban: „Import adatbekérőből…", „Tömeges szerkesztés…", „Közvetlen vezető…", „Helyettes kijelölése…") | RV:357, 361, 581, 590; AL:193 |

---

## 5. Beágyazott stílusok

Összesen a két fül fájljaiban: **26 `style="` sor** + **7 `.style.`/`cssText` hivatkozás** (+ a közös `showDialog` `style="flex:1;overflow-y:auto;"`, app.js:104, és 7 sor a Részletek ablakot rajzoló `case-timeline.js`-ben, CT:144-167, 226).

| fájl | `style="` db | `.style.` db | jellemző kódolt érték | minta (fájl:sor) |
|---|---|---|---|---|
| registry-view.js | 11 | 0 | `font-size:11/12/13px`, `margin-bottom/top:10px`, `max-width:200/320px`, `color:var(--c-muted)` | RV:707, 711, 774, 1051, 1074, 1079 |
| leaders-ui.js | 6 | 0 | `font-size:13px;margin-bottom:10px`, `max-width:200/320px`, `display:flex;gap:12px;flex-wrap:wrap` | LU:69, 73, 79, 80, 84, 164 |
| client-picker.js | 7 | 6 | `width:${w}px` / `max-width:${w}px` (oszlopszélesség), `border-color:var(--cp-amber)`, `margin-left:auto`, `padding:8px 12px;font-size:11px`; JS: `style.width`, `style.left/top`, `style.display` | CP:351, 400, 435-436, 757, 946; 518, 587-588, 672, 679, 730 |
| bulk-edit.js | 1 | 0 | `max-height:56vh` | BE:197 |
| employee-history.js | 1 | 0 | `white-space:nowrap` | EH:176 |
| allapot.js | 0 | 1 (`cssText`) | `position:fixed;width:0;height:0;border:0;right:0;bottom:0` (nyomtató-iframe) + a nyomtatott oldal beágyazott `<style>`-ja (font 11px Calibri, 12mm margó, #999/#eee) | AL:264, 270-277 |
| employee-form.js, employee-summary.js, xlsx-io.js | 0 | 0 | — | — |

---

## 6. Megfigyelések (javaslat nélkül, súlyosság szerint)

**Súlyos**

1. Az egész Nyilvántartás-tábla (név, szül. dátum, állampolgárság, beosztás, SAP-/engedélyszám) belépés előtt felépül a rejtett fülben minden szint számára, a Vezetőnek is; a DOM-ból nem tűnik el (app.js:305, RV:158, 491-551; app.css:181). A JS-memóriában a sorok minden sémamezőt tartalmaznak (RV:478-489). Lásd 3.2.
2. A közös párbeszédablak háttérkattintásra bezárul, és semmit nem kérdez: a 88 mezős szerkesztő űrlap beírt tartalma elvész (app.js:116-123; EF:37-45). Ilyenkor az `onCancel`/`vissza` sem fut le (az Összesítőből indított szerkesztés után nincs visszatérés). A „Mégse" gomb is megerősítés nélkül elvet (EF:47-50).
3. HRBP-nél a „csak HR tölti" zár lyukas: azonosító-blokk, naptár-input, import, kilépés/törlés/„Nem hosszabbítjuk", Új munkavállaló mind kapuzatlan (EF:227-267, 211-216; RV:353, 356, 574-594; utils.js:69-77).
4. A Vezető „Részletek" ablaka az öt engedélyezett adaton túl iktatószámot, EH-számot, az engedély lejárati dátumát, a rögzítő ügyintéző nevét, szabad szöveges megjegyzéseket és az „okmány sorozatszám rögzítve" állapotot is mutat (CT:200-208, 266-272, 296-300; case-repo.js:478-479).
5. Az Ügyállás mentett tábla-beállításai (szűrők, nézetek) nincsenek fiókhoz kötve (AL:155), így közös profilon az egyik vezető szűrő-chipjében a másik vezető dolgozói jelenhetnek meg (CP:419-420). ? — közös profil esetén.
6. HRBP új dolgozót nem tud felvenni: a kötelező mezők (név, szül. dátum, állampolgárság) zároltak, a mentés hibával áll meg („N mező javításra vár"), a felület nem mondja meg, miért nem írhatók (EF:203-216, 385-402; seed-schema.js:101-172).
7. A „Másik adatmappa" gomb minden belépett felhasználónak elérhető, megerősítés nélkül váltja a közös adatmappát és költöztet (RV:392, 399, 408, 444, 950-999).

**Közepes**

8. Zárolt mező magyarázata: csak `title` („Ezt a mezőt a mostani szinttel nem szerkesztheted."), és szöveg nélküli „🔒" a címke után; nem mondja meg, ki szerkesztheti, a letiltott legördülő nem is szürkül (EF:209-210; login.css:125-133). A tooltip letiltott elemen böngészőfüggő ?.
9. A tiltott funkciókat a felület háromféleképpen kezeli, következetlenül: **rejtve** (Tömeges szerkesztés, Közvetlen vezető…, Állapot-kivonat — RV:416, 580, 589; BE:41-42 a nem írható mezőket csendben kihagyja), **letiltva** (zárolt űrlapmező EF:208), **kapuzatlan, de a repó hibával megállítja vagy nem is áll meg** (Törlés, Import, Kilépés) — felhasználói magyarázat sehol.
10. Az „Állapot-kivonat" szakasz valószínűleg a normál belépési úton soha nem jelenik meg, mert a jogot a belépés előtti oldalsáv-rajzoláskor ellenőrzi és később nem rajzol újra (RV:416, 41, 157; app.js:305-310). ? — futtatással nem ellenőriztem.
11. Billentyűzet: a táblázat sorai nem fókuszálhatók (az Összesítő egér-dupla-kattintásra vagy a gombra), a fejléc-rendezés/szűrés `th`/`span` kattintásra épül, a sorok kijelölése csak a jelölőnégyzettel vagy egérrel (CP:237-240, 340-373, 402-407); az adatlap sorai/csempéi kattintható `div`-ek (ES:139, 168); az import/frissítés `hidden` fájlmezős címkék (RV:358, 362) billentyűvel nem nyithatók.
12. Párbeszéd-hozzáférhetőség: a `#dialog-overlay` nem `role="dialog"`/`aria-modal`, nincs fókuszcsapda, nincs kezdő fókusz és nincs Esc-bezárás (az ablak a fókuszálható háttérrel együtt marad); a toast-tároló nem `aria-live` (app.js:61-68, 99-114; index.html:132-133). A picker `role="dialog"` csak a modális változaton van (CP:925).
13. Hiányzó címkék: a kereső mezőknek csak placeholderük van (RV:347-348; CP:911; EH:147), a sorok jelölőnégyzeteinek és a fejléc „mind" pipájának nincs `aria-label` (CP:366, 404), a „×"/„✕" gomboknak csak `title` (EF:264-265; BE:141; LU:38-40), a „Mind / egyik sem" pipának is (XIO:280).
14. Sérült / engedélyre váró állapotban a fő terület üres marad (a `renderList` kilép, RV:493), az eszköztár gombjai aktívak, és csak toast mondja, hogy „még nem töltődött be" (RV:621, 628, 639, 739); az „Export xlsx-be" ilyenkor kezeletlen kivételt dob (RV:631-635 ← employee-repo.js:149-151).
15. A keresés minden mezőben keres, a nem látható oszlopokban (TAJ, bankszámla, anyja neve) is, a placeholder viszont csak „név, cím vagy azonosító"-t ígér; a találat okát a felület nem mutatja (employee-repo.js:442-449; RV:348).
16. Két „Export xlsx-be" gomb azonos felirattal, eltérő hatókörrel (felső: a szűrt lista, alsó: a kijelöltek); a hatókör-magyarázat csak szűréskor látszik (RV:365, 591, 503-505).
17. „Nem hosszabbítjuk" és „Visszavétel" egy kattintásra, megerősítés nélkül, tömegesen végrehajtódik; a visszajelzés 2,8 s-os toast (RV:658-664, 672-676; app.js:67). Vegyes (aktív + kilépett) kijelölésnél a „Kilépettnek jelölés" csendben csak az aktívakat érinti (RV:677).
18. Lejáró engedélyek keresése: nincs szűrő, jelzés vagy rendezés alapból; az oszlop alapból rejtett, csak 4-5 lépéssel kapcsolható be (RV:12, 537-538). A lejárat-színezés csak az egyes dolgozó Összesítőjén van (ES:128-144).
19. Sok adat (300+ dolgozó): nincs lapozás/virtualizálás; minden kijelölés, szűrés, oszlopátméretezés a teljes táblát újraépíti és `localStorage`-ba ír (CP:324-337, 375-410, 266-273); az „Import előnézete" és a „Frissítés" táblája teljes soronkénti lista 320 px magasságban (XIO:98-150, 245-284; registry.css:340).
20. Az Összesítő → „Előzmények" és „Szerkesztés" lecseréli az egyetlen közös ablakot; az Előzmények „Bezárás" után a lista látszik, nem az adatlap (ES:89-90; EH:98-105). A párbeszédek között nincs „Vissza".
21. Az Ügyállás „Részletek" gomb letiltásának oka nincs kimondva (0 vagy több kijelölés, vagy ügy nélküli dolgozó sorja), csak a gomb „Egy kijelölt ügy idővonala" tooltipje utal rá (AL:201, 205-206).
22. Az Ügyállás a teljes munkafüzet-szerű eszköztárat kapja (Oszlopok, Nézetek, szűrő-popup operátorokkal, súgó, „Csak kijelölt"), egy megtekintő számára nehézkes; a súgó „Mentés — Enter" és „Bezárás — Esc" sorai ebben a beágyazott módban nem működnek (CP:927-953, 811-812, 855).
23. Az Ügyállás „Határidő" oszlopa a Vezetőnek is „Nincs határidő – add meg: …" szöveget adhat, holott ő nem adhat meg semmit (case-repo.js:279 ← AL:92).
24. Az Ügyállás „Lezárva" és „Eredmény" oszlopai nyitott ügyeknél üresek, a „Következő lépés" lezártnál üres: sok üres cella (AL:97-99); az „Ügy" cella ügy nélkül „—", az „Állás": „nincs folyamatban lévő ügy" (AL:84).
25. A kilépett dolgozó jele csak halványítás + dőlt betű (`rg-exited`), a „kilépett" szöveget az alapból rejtett „Állapot" oszlop hordozza (RV:486, 519, 537-538, 542-545; registry.css:48) — színre/stílusra épülő jelzés.
26. A toast 2,8 s (hiba 4 s) után eltűnik, hosszú, tennivalót mondó szövegekkel is (pl. „Nincs vezetői fiók. Előbb a Beállítások → Fiókok alatt vegyél fel egyet („Csak megtekintő" szinttel)." RV:699-700; `r.hibak[0].uzenet`, RV:729) (app.js:67).
27. Hosszú űrlap: 88 mező, 11 csoport, + azonosító-blokk, csoport-navigáció / összecsukás nélkül; a séma `hint` (mező-leírás) nem jelenik meg; a validáció csak mentéskor fut (EF:124-144, 385-402; seed-schema.js).
28. A zárolt „Azonosítók és történetük" blokk fent áll, mielőtt a név mezői jönnének; az Összesítő olvasási sorrendje (alap → születés → okmány …, ES:27-28) és az űrlap sorrendje (séma-sorrend: Hatósági azonosítók, Kapcsolat, Alapadatok …) eltér (EF:124-133, seed-schema.js:53-65).
29. A „Visszaállítás mentésből" gomb csak sérült fájlnál jelenik meg; egyébként (pl. téves tömeges módosítás után) a felületről nem elérhető, a törlés megerősítője mégis erre a mappára utal (RV:391, 919-920).
30. A „Közvetlen vezető" kapocs hiánya csak a „Beállítás"/üres lista szövegében derül ki a Vezetőnek („Nincs hozzád rendelt dolgozó…", AL:293-296); az importnál a nem-fiók vezetőnév csak figyelmeztetés, a dolgozó láthatatlan marad a vezetőnek (XIO:140-144).

**Kisebb**

31. A picker mind a három kódolt szövege angol/idegen: „(Mindenki)" az értéklistában bármely oszlopnál (pl. Állampolgárság), „Aktuális sor toggle", „popup elvet", alapcím „Ügyfelek kiválasztása" (CP:642, 808, 812, 124).
32. Az Ügyállás fül ikonja azonos az Ügyek fülével (`#ic-tab-cases`), index.html:99, 109.
33. Az Összesítő és adatlap szövegei közt kettős név: „Összesítő" gomb (RV:574) / „Dolgozói adatlap" ablakcím (ES:51) / BE-ben „Összesítő — N dolgozó" egészen más (jóváhagyó) ablak (BE:193).
34. A Frissítés-előnézetben a felülírások alapból nincsenek kijelölve, ami jó, de a „Kijelöltek rögzítése" gomb 0 kijelölésnél is aktív; a hibát toast jelzi (XIO:291, 309).
35. A „Hozzáférés megadása" az oldalsávban gyakorlatilag elérhetetlen állapot a belépés után (a belépőképernyő kéri), mégis ott van a kód és a szöveg (RV:393-396, 63-70; login.js:113-155).
36. Betöltésjelző csak a belépőképernyőn van („Adatmappa és fiókok betöltése…", app.js:303); az import beolvasása (`file.arrayBuffer()`) és az xlsx-generálás alatt nincs jelzés (XIO:62-85, 45-58).
37. Nyomtatásnál a felhasználó neve is szerepel a fejlécben (AL:280); a „Nyomtatás" a rejtett iframe miatt nem mutat előnézetet vagy hibát, ha a nyomtatás nem indul (AL:261-291). ?
