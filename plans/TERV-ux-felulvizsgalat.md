# UX-felülvizsgálat — terv

*2026-12-01. Állapot (2026-12-02): **megvalósítva, A2a–A6, v10.122–v10.136** — a döntések a
8. fejezetben, az eltérések a 9. fejezetben. Hátravan: a 4.2.5 kézi lépései és a D4 próba a
céges gépen. A terv a `v10.120`-as felületet vizsgálta. Mellékletek: [`ux-felulvizsgalat/`](ux-felulvizsgalat/),
mockupok: [`mockup/`](mockup/).*

**Röviden.** A felület ma **egy szakértőnek készült, sűrű eszköz, amelyet mindenki ugyanúgy kap**.
Az egyszerű mód a gyakorlatban egyetlen kártyát rejt el. A legsúlyosabb gondok nem esztétikaiak:
adatvesztéssel fenyegető párbeszédablakok, a felületen át megkerülhető jogosultságok és a
felolvashatatlan kontraszt. Javaslat: előbb négy kicsi, alapozó szelet (A2a–A2d), utána a már
tervezett A3 és A5, felbontva szállítható darabokra, az „A — Ügyirat” vizuális irányban.

## 0. Kiindulás, módszer, viszony a meglévő tervekhez

### 0.1 Ez a terv mit vesz át, mit módosít, mit vet el

Ez a terv a [TERV-felulet-es-kimenet.md](TERV-felulet-es-kimenet.md) folytatása, nem egy
második felület-terv. Annak A1, A2, A4 lépése kész; az A3, A5 és A6 itt kap részletes tartalmat.

| A TERV-felulet-es-kimenet pontja | Itt | Hogyan |
|---|---|---|
| 1.2 két mód (`ui.expert`), „Megnézem úgy, mint…” | **átveszi** | kész (A2); a 4.1.5 pont pontosítja az egyszerű mód körét (D1) |
| 1.2 táblázat: „Beállítások: csak Saját fiókom” | **módosítja** | ellentmond a `TERV-fiokok.md` 7.1 döntésének, mert az ügyintéző az EH-elérhetőséget is kezeli. Az marad; „Saját fiókom” kártya ma nincs is |
| 1.2 táblázat: „Végleges törlés … egyszerű módban nincs” | **módosítja** | a törlés „mit szabad” kérdés, nem „mennyit lát”: új jog, `records.delete` (4.1.4, D7) |
| 1.2 táblázat: „Hibaüzenet: Szólj a legfőbb adminnak” | **módosítja** | hibaüzenet-minta mindenkinek (5.2), a technikai részlet lenyitható |
| 1.2 táblázat: szakértő Dokumentumok „húzható kártyákkal” | **módosítja** | a húzás megszűnik (WCAG 2.5.7, D12) |
| 1.3 az egyszerű mód nyolc szabálya | **átveszi mércének** | a 4.2.4 pont lemérte; ma hat szabály bukik |
| 1.3/4. „Visszavonás a megerősítő ablak helyett” | **pontosítja** | mely műveletnél visszavonás, melyiknél megerősítés (3.3, D8) |
| 1.4 próba három felhasználóval | **átveszi** | protokoll a 6. fejezet A5e szeletében (D4) |
| 1.4 „az egyszerű nézet külön, kis modul” | **átveszi** | A3 |
| Ügyek „Teendőim nézet elöl” | **módosítja** | nem új nézet: az Áttekintés alakul át teendőlistává (A5a) |
| 2. DOCX alapértelmezés, 3. mentés-állapot | **átveszi** | kész (A1, A4), változatlan |
| 4. fejezet (SheetJS, CI, útmutató, CSP, kilépés tétlenségnél, hibajelentés) | **átveszi** | A6, változatlanul; egy tétellel bővül (D11) |
| 6. sorrend: A3, A5, A6 | **kiegészíti** | elé kerül négy alapozó szelet (A2a–A2d), az A5 öt részre bomlik |

**Ellentmondások más tervekkel és a repóval:** felsorolom, egyiket sem írom felül csendben.

- **CLAUDE.md:** a `TERV-fiokok.md` mellett „még nincs megvalósítva” állt, de a fiókok `v10.66`
  óta élnek. Ezt a commitban kijavítottam, és a SESSIONS-bejegyzés is jelzi.
- **TERV-fiokok 3.4 és 10.2:** a 3.4 szerint a vezető öt adatot lát. A későbbi 10.2 döntés a
  „Részletek” ablakba megjegyzést, EH-számot és iktatószámot is kért. A felület a 10.2-t
  követi; ez nem szivárgás, de a 3.4 szövege elavult.
- **TERV-fiokok 9.2:** az „Állapot-kivonat” gombja a Nyilvántartás oldalsávján soha nem jelenik
  meg. Képen igazolva: az admin oldalsávján csak „Adatok helye” és „Állapot” van. A kód a jogot
  a belépés előtti rajzoláskor nézi. Javítás: A5d.
- **TERV-fiokok 8.2:** „új művelet csak új hívási hellyel” — a `transfers.use`-nak **nincs**
  hívási helye a kódban. Javítás: A2a, tesztelve.
- **TERV-hosszabbitasi-dontesek 3.9:** az Összesítő minden belépéskor magától megnyílik, ha van
  új tétel. Az adminnál is így van, és a „Mind olvasott” a nyugtázandó tételt nem nullázza (D13).
- **SESSIONS.md:** a bejegyzés-sablonban (35–55. sor) egy régi bejegyzés szövege maradt („Utólag,
  az első éles használat után…”, Alt+L). Az Alt+L és a bal sáv már nincs a kódban. Nem javítom,
  csak jelzem.

### 0.2 Skillek és mércék (felderítés, az értékelés előtt)

**Telepítve és használva:**

| Skill | Mire használtam |
|---|---|
| `design:design-critique` | a modulonkénti szerkezet: első benyomás → használhatóság → hierarchia → következetesség → akadálymentesség |
| `design:accessibility-review` | WCAG-szempontok. A skill 2.1-et ír, és a 2.5.5-öt (44 px) AA-nak veszi, pedig az AAA. A 2.2-es új AA-kritériumokat magam tettem hozzá: 2.4.11, 2.5.7, 2.5.8, 3.2.6, 3.3.7, 3.3.8 |
| `design:ux-copy` | hibaüzenet-, megerősítés- és üresállapot-minták (5. fejezet) |
| `design:design-system` | token-lefedettség, komponens-teljesség (3. fejezet) |
| `design:user-research` | a D4 próba protokollja (A5e) |
| `frontend-design` | a két irány; a „generált kinézet” kalibrációja (2.1) |
| `agent-skills:frontend-ui-engineering` | állapotok, akadálymentesség, az „AI-esztétika” táblája |

**Nem telepítve, csak felmérve.** Telepíteni csak a jóváhagyásoddal lehet (D10). A licenceket
2026-12-01-én a GitHub API-n magam is ellenőriztem. Részletek: [skill-kutatas.md](ux-felulvizsgalat/skill-kutatas.md).

| Skill | Forrás | Licenc | Fajta | Illeszkedés (1–5) | Javaslat |
|---|---|---|---|---|---|
| impeccable (Paul Bakaus) | github.com/pbakaus/impeccable | Apache-2.0 | md + futtatható kód (npm CLI, letöltött motor, hook, telemetria-kapcsoló) | 3 (a `reference/*.md` 4) | csak mérce; ha kell, a `craft-floor`, `mode-operate`, `typeset` md kézi másolása a NOTICE-szal |
| taste-skill (Leonxlnx) | github.com/Leonxlnx/taste-skill | MIT | md + kód (Stop hook, Node 22, Chrome, hálózati képkeresés) | 1 | **ne**; csak a „Never” lista mérce |
| web-interface-guidelines (Vercel) | github.com/vercel-labs/web-interface-guidelines | MIT | md (a skill futásidőben tölti le) | 4 | csak mérce, a szabályfájl tartalma |
| emil-design-eng (Emil Kowalski) | github.com/emilkowalski/skills | MIT | csak md | 3 (mozgás) | ha valamit telepítünk, ezt |
| ui-ux-pro-max | github.com/nextlevelbuilder/ui-ux-pro-max-skill | MIT | md + Python | 2 | ne |
| frontend-design (Anthropic) | github.com/anthropics/skills | Apache-2.0 | md | 3 | már telepítve |

**Korlát, amit a felmérés kiderített:** a `.gitignore` a teljes `.claude/` mappát kizárja. Egy
`.claude/skills/` alá telepített skill tehát **nem kerülne verzió alá**, és a VPS-en vagy a
felhős sessionben nem lenne meg. Ha telepítünk, `!.claude/skills/` kivétel kell (D10).

A szabályokat forrásjelöléssel használom mércének: `[impeccable]`, `[taste]`, `[vercel-wig]`,
`[emil]`, `[uupm]`, `[anthropic-fd]` (2.1).

### 0.3 Módszer és lefedettség

- **Leltár:** hat segéd-ügynök (sonnet) olvasta végig a kódot, fülenként és a közös elemekre,
  plusz egy CSS-/design-rendszer leltár. Az eredmény 7 melléklet, kb. 2000 sor,
  fájl:sor hivatkozásokkal ([ux-felulvizsgalat/](ux-felulvizsgalat/)). A tervbe emelt fő
  állításokat **böngészőben magam igazoltam**; a táblázatokban ezek „igazolva” jelzést kapnak.
  A csak kódból levezetett pontok jelzése „kódból”.
- **Képernyőképek:** a `test/` alatt nincs Playwright-infrastruktúra (az `e2e-browser.js`
  DevTools-konzolba illesztendő szkript). Ezért a korábbi menetek mintájára eldobható próbát
  építettem a repón kívül (`C:\dev\munka\aumovio\_ux-audit\`):
  - helyi kiszolgáló, a gépen lévő Chrome 158 és `playwright-core`;
  - a mappaválasztó helyett OPFS-mappák;
  - **valódi belépés valódi fiókokkal és PIN-nel**, nem csak próba mód.

  Eredmény: 8 nézet × a látható fülek × 4 ablakméret, ez 168 kép, plus 40 állapotkép
  (modális ablakok, generálás, hibák). A tervbe 27 kép került, WebP-ben
  ([ux-felulvizsgalat/kepek/](ux-felulvizsgalat/kepek/), 1,3 MB).
- **Mérés:**
  - axe-core 4.14 (WCAG 2.0–2.2, A és AA) fülenként, admin, ügyintéző és vezető nézetben;
  - 45 lépéses Tab-séta fülenként;
  - a fő gomb helyzete ablakméretenként;
  - a vízszintes görgetés vizsgálata.
- **Adatok:** 60 kitalált dolgozó, vietnámi, cirill, török, szerb és egyéb nevekkel; 28 ügy
  többféle állásban; 7 fiók; 5 K2-döntés; egy átutalási és egy tömeges köteg. Valós személyes
  adat nincs a képeken.

**Feltételezések** (kimondva, mert mindegyik befolyásolja az eredményt):

1. **Ablakméret:** maximalizált Chrome-ablak, tálca (48 px) és böngészőkeret (87 px,
   könyvjelzősáv nélkül) nélkül. CSS-pixelben:

   | Képernyő | Skálázás | Ablak (CSS px) |
   |---|---|---|
   | 1366×768 | 125% | **1093×479** |
   | 1366×768 | 150% | **911×377** |
   | 1920×1080 | 125% | **1536×729** |
   | 1920×1080 | 150% | **1280×585** |

   A céges gépen ez ±40 px is lehet (könyvjelzősáv, Edge).
2. **„Admin egyszerű”** = a Legfőbb admin jogai `ui.expert` nélkül. Ezt böngészőben szimuláltam
   (`Auth.can('ui.expert')` hamis), a configot nem módosítottam.
3. **„Saját szint”** = egy kitalált „Asszisztens”: `registry.read`, `docgen.generate`,
   `cases.read`, `renewals.read`. Olvas és iratot készít, de nem ír.
4. **„Megnézem úgy, mint…”** = admin → Vezető (Varga Péter). Próba módban ez a funkció nem
   érhető el (`canViewAs` próba módban hamis).
5. **Próba mód** = friss böngészőprofil, adatmappa nélkül, tehát üres adat. Ez a nézet egyben
   az üres állapotok próbája.
6. **Felhasználók:** 15–20 HR-es naponta, és **10–50 vezető ritkán** (`TERV-hosszabbitasi-dontesek.md`
   2.: „10–50 fő, mind eléri”). A tervezés mindkét csoportra szól, és a vezetői csoport a nagyobb.

## 1. Vezetői összefoglaló: a 10 legnagyobb súrlódás

Rangsor: **hatás × (6 − ráfordítás)**. A hatás 1–5; a ráfordítás 1–5, ahol 1 a kicsi.
Az azonos pontszámúaknál a nagyobb hatás áll elöl.

| # | Súrlódás | Bizonyíték | H | R | Pont | Szelet |
|---|---|---|---|---|---|---|
| 1 | **A párbeszédablak és a kilépés adatot veszít, és a generálás megakad.** A 63 közös ablak háttérkattintásra bezárul, Esc-re nem. A „Melyik dolgozói mappába?” ablakot a háttérre kattintva bezárva a generálás „Generálás…” felirattal, tiltott gombbal örökre áll. A Kilépés nem várja meg a 800 ms-os késleltetett mentést. | **igazolva** (megakadás, 9. kép); kódból (63 ablak, Esc, Kilépés) | 5 | 2 | 20 | A2b |
| 2 | **A jogosultságot a felület kerülőúton megengedi.** A HRBP az EH-panelen F2-vel nyilvántartási mezőt ír (15. kép). Az Átutalások nézetnek nincs kapuja (`transfers.use`: 0 hívás). Az olvasó szinteken látszanak a „Új munkavállaló” és „Import” gombok (12. kép). A Vezető böngészőjében a rejtett fülön mind a 60 dolgozó sora ott van. | **igazolva** (EH, gombok, 60 sor); kódból (Átutalások) | 5 | 2 | 20 | A2a |
| 3 | **Kontraszt és színjelentés.** 925 kontraszthibás csomópont. A fő gomb felirata 2,99:1, a másodlagos szöveg 3,14:1, a hiba-toast 3,90:1. A zöld öt dolgot jelent (márka, siker, fókusz, kijelölés, folyamat), és mellette hat további gombszín van. | **igazolva** (axe); CSS-leltár (91 párból 62 bukik) | 4 | 1 | 20 | A2c |
| 4 | **Tiltás indoklás nélkül, néma gombok.** Kb. 29 letiltott gomb nem mondja meg, miért. Az „Iratok elkészítése” gombnak négy tiltási oka van, és egyiket sem írja ki. A HRBP-nél az „Ügy nyitása” és az „Átvétel” látszik, de kattintásra csendben nem történik semmi. | kódból; a fő gomb **igazolva** | 4 | 2 | 16 | A2d |
| 5 | **Veszélyes műveletek.** A jogrács egy kattintásra, megerősítés nélkül ment, és a sikerüzenet sosem látszik. A „Törlés”, az „Alapra” és a „Napló törlése” megerősítés nélkül fut. Az átutalásnál a „Törlés” fő gombként áll elöl. Kétféle gombsorrend él. | kódból | 4 | 2 | 16 | A2b, A5c |
| 6 | **Belépés és indulási Összesítő.** Napi 4 kattintás + PIN. A fióklista kereső nélküli (70 fióknál 70 kártya). Az Összesítő az adminnál is minden belépéskor felugrik. Az első admin névmezője PIN-stílusú, ritkított betűkkel (1. kép). | **igazolva** (1–3. kép) | 3 | 1 | 15 | A3b |
| 7 | **Kis ablak.** 911 px-en (1366×768, 150%) az egész oldal vízszintesen görget, a 6. fül lelóg, a táblafejlécek betűnként törnek. A fő gomb 8 beállításból 5-ben a képernyő alatt van. | **igazolva** (20–21. kép, mérés) | 4 | 3 | 12 | A3b, A3 |
| 8 | **A toast nem elég.** 197 hívás, 2,8 s (hiba: 4 s), nem `aria-live`, nem zárható, művelet nincs benne. Hosszú teendő-szöveg is így tűnik el; a Visszavonás sehol nincs. | kódból; 23. kép | 3 | 2 | 12 | A2d |
| 9 | **Szakszó és kettős fogalom.** A személyválasztó oszlopfejlécei nyers sémakulcsok (`personnel_reg_number`, `expiration_of_rp`), a név csak a 6. oszlop (5. kép). Ugyanarra a dologra több szó él: „ügyfél / személy / dolgozó”, „generálás / iratok elkészítése”, „köteg / köteg”. A vezetőnek ilyen szöveg jut: „add meg: OIF érkeztetés napja”. | **igazolva** (5., 18. kép) | 3 | 2 | 12 | A3, A5e |
| 10 | **A Dokumentumok egyszerű nézete nincs meg.** Ügyintézőként ugyanaz a négy húzható kártya látszik, mint az adminnak, egy kártya híján. Csoportkezelés, sablonmappa-csere, `{{mai nap}}`, ⠿ fogantyúk. | **igazolva** (6–7. kép) | 5 | 4 | 10 | A3 |

**Ami jól működik** (ezt megtartjuk):

- a fejléc „Mentve ✓ 14:02” jelzése;
- a Dokumentumok első lépéseket vezető kártyái üres adatnál (4. kép);
- a K2-döntés ablaka: név, lejárat, sáv, kötelező indoklás futó ügynél (17. kép);
- a nézetek mentése a táblákban;
- a HRBP-nél a zárolt mező látszik, nem tűnik el;
- a rendszerbetű-elv;
- a „Megnézem úgy, mint…” lila sávja.

## 2. Tervezési irány

### 2.1 Mérce: mi számít „generált kinézetnek” ebben az appban

Ez egy napi, sűrű, hivatali munkaeszköz. Az alábbi a konkrét definíció, a mai előfordulásokkal.

| Tilos | Ma az appban | Forrás |
|---|---|---|
| Dekoratív gradiens | 1 helyen: avatár (`app.css:109`) | `[anthropic-fd]` `[taste]` |
| Üveg-hatás (glassmorphism) | `backdrop-filter: blur(3px)` a párbeszédablak és a választó hátterén (`tokens.css:146`, `client-picker.css:26`) | `[impeccable]` |
| Emoji ikonként | 🔄 📋 📁 🔒 🏷️ ⚙ ☑ a gombokon és a feliratokban (`docgen.js`, `bulk-case.js`, `employee-form.js`) | `[impeccable]` `[uupm]` |
| Minden egy kártyában | a Dokumentumok 5 kártya ⠿ fogantyúval; az Ügyek Áttekintésén 3 nagy szám + állapotcsempék (13. kép) | `[impeccable]` „hero-metric”, `[anthropic-fd]` |
| Indokolatlan animáció | `dialog-pop` túllövéses rugó (`app.css:852`), 1,4 s-os mező-pulzus (`registry.css:490`), hover-elmozdulás | `[emil]` `[impeccable]` |
| Generikus többszínű paletta | 7 gombszín (zöld, pala, kék, lila, borostyán, teal, piros) | `[taste]` `[uupm]` |
| Csupa nagybetűs, ritkított címke | „SZEMÉLYEK”, „MUNKAVÁLLALÓK”, „DÖNTÉSRE VÁR”, „MAI NAP” | `[anthropic-fd]` `[impeccable]` „eyebrow” |
| Pontokkal összefűzött meta-szöveg | „Kiss Anna · Legfőbb admin”, „5 szint · 19 művelet”, „37 dolgozó · 37 sor” | `[anthropic-fd]` |
| Színes oldalcsík | bal csík a dashboard-blokkokon és a lejárt sorokon (`cases.css:237-242`) | `[impeccable]` „side-stripe” |
| Állapotszín díszként | a Hosszabbításokban teljes sorok fekete és piros kitöltéssel (16. kép); a zöld egyszerre márka és siker | feladatleírás |
| Egyforma lekerekített dobozok hierarchia nélkül | ≥ 14 kártya-változat, 6 különböző sugár | `[anthropic-fd]` |
| ✓-előtag minden sikerüzenetben | 45+ toast; a figyelmeztetésben ellentmond („✓ … PDF hiányzott”) | `[uupm]` |

**Elvárt:**

- tipográfiai hierarchia öt fokozattal (3.1);
- sűrűségtudatos táblázat: 32 px-es sor, táblázatos számjegyek, számok jobbra;
- **egy hangsúlyszín egy jelentéssel**: „ez a művelet / ez van kijelölve”;
- állapotszín csak állapotra, mindig felirattal;
- térköz-skála a `tokens.css`-ből (ma a nem nulla értékek 40%-a esik rá).

**Modern = a natív platform**, és nincs új függőség, nincs build:

| Elem | Hova |
|---|---|
| `<dialog>` + `showModal()` | a közös ablak: fókuszcsapda, Esc, `::backdrop`, top layer |
| popover API | fiókmenü, a „…” műveletmenü (a jobb kattintásos menü helyett), a fülsor túlcsordulása |
| `:has()` | a kijelölt sor, a kitöltött ablak („van mentetlen?”) |
| container query | a Dokumentumok lépései, a Beállítások szakaszai |
| CSS nesting | a modulonkénti CSS rendezése |
| `color-mix()` | a hover-árnyalatok, új token nélkül |
| View Transitions | **csak** a lista → részletező váltásnál, opcionálisan, `prefers-reduced-motion` alatt nincs |

Böngészőigény: Chromium 120+ (a nesting miatt). A `<dialog closedby>` 134-es verziótól él;
alatta a `cancel` esemény a tartalék. **A céges gép Chrome- és Edge-verzióját ellenőrizni kell**
(4.2.5).

### 2.2 „A” irány — Ügyirat: csendes, sűrű, egy hangsúly (ajánlott)

![Mockup A, 1920×1080 125%](ux-felulvizsgalat/kepek/24-mockup-A-1920-125.webp)
![Mockup A, 1366×768 125%](ux-felulvizsgalat/kepek/25-mockup-A-1366-125.webp)

Statikus vázlat: [mockup/A-ugyirat-dokumentumok.html](mockup/A-ugyirat-dokumentumok.html) —
a Dokumentumok egyszerű nézete, ügyintézőként.

- **Paletta:**
  - lap `#F5F7F7`, felület `#FFFFFF`, keret-sáv `#1E3F45` (ma nyers `#21474f`, 10 helyen);
  - szöveg `#16262A`, másodlagos szöveg `#4A5E63` (6,84:1);
  - elválasztó `#D4DDDE`, mezőhatár `#7C9094` (3,35:1);
  - **az egyetlen hangsúly:** `#0B6B5E` (fehér felirattal 6,40:1);
  - az állapotpárok a mostani, kódolt, AA-n átmenő párokból lesznek tokenek.
- **Tipográfia:** rendszerbetű (Segoe UI Variable Text, Win10-en Segoe UI). Alap 14 px (ma 13),
  a lépcsők 12 / 13 / 14 / 16 / 20, súly 400 és 600. Nagybetűs címke nincs; a táblában
  táblázatos számjegyek.
- **Sűrűség:** 32 px-es tábla- és mezősor (ma ~39 px), így 1366×768-on 20%-kal több sor fér ki.
- **Interakció:**
  - **egyetlen 44 px-es felső sáv** a mai 52 + 48 px helyett: logó, fülek, mentés-állapot, csengő, fiók;
  - **mindig látható művelet-sáv** alul a fő gombbal;
  - a három lépés valódi sorrend, ezért számozott;
  - a kijelölés a `:has()`-szal kap hangsúlyt;
  - állapotsor Visszavonással.
- **Mérve:** a fő gomb 1093×479-en a 467. px-nél ér véget, tehát látszik. Ma ugyanebben az
  ablakban az ügyintézőnél az 501., az adminnál a 786. px-nél kezdődik, vagyis görgetni kell.
  Vízszintes görgetés nincs.

### 2.3 „B” irány — Munkapult: feladat-központú, osztott nézet

![Mockup B, 1920×1080 125%](ux-felulvizsgalat/kepek/26-mockup-B-1920-125.webp)
![Mockup B, 1366×768 125%](ux-felulvizsgalat/kepek/27-mockup-B-1366-125.webp)

Statikus vázlat: [mockup/B-munkapult-teendok.html](mockup/B-munkapult-teendok.html) — egy
modulokon átívelő „Teendők” kezdőoldal.

- **Paletta:** grafit sín `#1C2326` (fehér 15,94:1, inaktív `#AEB8BB` 7,87:1), lap `#F3F4F4`,
  szöveg `#15191B`, másodlagos `#5A6468` (6,07:1). A hangsúly ugyanaz: `#0B6B5E`.
- **Tipográfia:** Segoe UI Variable Display a címekhez (22 / 20 px, 600), Text a törzshöz (14 px).
- **Sűrűség:** kényelmes, 40–48 px-es listaelemek, több levegő a részletezőben.
- **Interakció:**
  - **bal oldali sín** a fülsor helyett;
  - kezdőoldal: **Teendők** (lejárt / ezen a héten / később), szűrővel (Ügyek / Hosszabbítás / Hiányzó adat);
  - **osztott nézet:** balra a lista, jobbra a részletek a következő lépéssel és egy fő gombbal.

### 2.4 Ajánlás: az A irány, a B két ötletével

**Az A-t ajánlom.** Az indokok:

1. **Evolúció.** A 10–50, ritkán belépő vezető ugyanott találja a füleket. Ők a
   legtöbben, és nekik a legdrágább az újratanulás.
2. **A szűkös erőforrás a függőleges hely.** 1366×768/125%-on 479 px a teljes ablak, ebből ma
   100 px a fejléc és a fülsor. Az A ezt 44 px-re csökkenti. A B sínje viszont a 911–1093 px-es
   szélességből venne el: ott ikonokra szűkül, és a felirat eltűnik (27. kép).
3. **Az osztott nézet 1280 px alatt nem igazán osztott.** A legtöbb céges ablakban egy oszlop lenne.
4. **Illik a vékony szeletekhez.** Az A modulonként szállítható; a B navigáció-csere, ami egyben
   érinti az összes fület.

**Amit a B-ből átveszünk:**

- a **Teendők** gondolatát: az Ügyek Áttekintése csempék helyett sürgősség szerint csoportosított
  lista lesz (A5a);
- **a részletezőben egy fő gombot**, a következő lépés szerint.

A döntés a tiéd: D5.

## 3. Design-rendszer

### 3.1 Tokenek (a mostani `tokens.css`-ből kiindulva)

| Csoport | Ma | Javaslat | Indok / mérés |
|---|---|---|---|
| Lap / felület | `--c-bg #F2F8F7`, `--c-sidebar #E4EFED`, `--c-card #FFF` | `--c-page #F5F7F7`, `--c-surface #FFF`; a `--c-sidebar` megszűnik | a zöldes lap-tint a muted szövegnek csak 2,87:1-et hagyott |
| Keret-sáv | nyers `#21474f` (10×) | `--c-chrome #1E3F45` | fehér 11,34:1, inaktív fül `#C9D8DA` 7,73:1 |
| Szöveg | `--c-text #1A3238`, `--c-muted #6E9298` (3,14–3,37) | `--c-ink #16262A`, `--c-ink-2 #4A5E63` (6,36–6,84) | a 204 muted-használat mind AA lesz |
| Vonal | `--c-border #C6DFDB` (mezőhatárként is: 1,40) | `--c-line #D4DDDE` (csak díszítő elválasztó), **`--c-field #7C9094`** (mezőhatár, 3,35) | WCAG 1.4.11 |
| Hangsúly | 7 szín: green, slate, blue, purple, amber, teal, red | **egy:** `--c-accent #0B6B5E` (+`-hover #08574D`, `-tint #E6F2EF`) | fő gomb 2,99 → 6,40; fókusz 2,54–2,99 → 6,40 |
| Veszély | `--c-red #D95555` (fehér 3,90) | `--c-danger #B42318` (6,57) | csak veszélyes műveletre |
| Állapot | 4 kódolt pár, többször ismételve | `--c-ok-*` `#1F6B36/#E3F3E7`, `--c-warn-*` `#7A4A0E/#FDF3DD`, `--c-err-*` `#8C2020/#FBE9E9`, `--c-info-*` `#21474F/#E9F5F2` | mind AA (5,67–9,05); a mostani párok, csak névvel |
| Sávok | próba: fehér `#C27822`-n (3,50); nézet: fehér `#8A62CC`-n (4,47) | próba: `#5B3A00` `#FCE7B2`-n (8,40); nézet: fehér `#5B3F8C`-n (8,29) | mindkettő bukott |
| Betűméret | nincs token; 411 deklaráció, 18 érték, 64 ≤ 10 px | `--fs-meta 12px`, `--fs-small 13px`, `--fs-body 14px`, `--fs-section 16px`, `--fs-title 20px` | 12 px alatti szöveg nincs |
| Súly | vegyes | `--fw-normal 400`, `--fw-strong 600` | két súly elég |
| Térköz | `--sp-1…6` (4–24); a `10px` 116×, a `6px` 92× | `--sp-1…6` marad + `--sp-8 32px`; a 6 és 10 px a 4/8/12-re | következetes ritmus |
| Sugár | 3 token + 10 nyers érték (4–14 px és 50%) | `--r-control 4px`, `--r-surface 6px`, `--r-pill 999px` (csak címkén) | a sugár ne a „barátságos” jele legyen |
| Árnyék | 2 token + 31 különböző nyers | **egy:** `--shadow-overlay` csak a lebegő rétegre (ablak, popover, menü); a felület árnyék nélküli, vonallal határolt | `[impeccable]`: keret VAGY árnyék |
| Fókusz | zöld 1px határ + halvány gyűrű; 12× `outline: none` | `:focus-visible { outline: 2px solid var(--c-accent); outline-offset: 2px }` mindenhol | 6,40:1 |
| Mozgás | 32 transition, 3 keyframe, `prefers-reduced-motion` nincs | `--dur-fast 120ms`, `--dur 180ms`, ease-out; csak a nyitás/zárás animál; reduced-motion alatt nincs elmozdulás | `[emil]` |
| Rétegek | 11 különböző z-index | a `<dialog>` és a popover top layerben; a többi: `--z-bar 10`, `--z-toast 1100` | |
| Magasság | változó | `--control-h 32px`, `--row-h 32px` | sűrűség |

Szabály: új nyers szín, méret vagy árnyék nem kerülhet a CSS-be. Ezt teszt őrzi, csak csökkenhet (A2c).

### 3.2 Komponensek: mi marad, mi olvad össze, mi törlődik

| Komponens | Ma | Javaslat |
|---|---|---|
| **Gomb** | `.btn` + 7 színváltozat + `.btn-sm` (11 px) + `.cp-btn` család + kb. 9 gombszerű osztály | **négy szerep:** *elsődleges* (képernyőnként egy, kitöltött hangsúly), *másodlagos* (keretes), *szöveges* (link-kinézet a soron belüli műveletre), *veszélyes* (kitöltött veszély, csak a megerősítő ablakban; listában szöveges, piros). Egy méret: 32 px, a művelet-sávban 36 px. A `.cp-btn` beolvad. **Törlődik:** `.btn-blue`, `.btn-purple`, `.btn-amber` (halottak), `.btn-teal`, `.btn-secondary`, `.btn-sm` |
| **Táblázat** | 4 féle | a `ClientPicker` az egyetlen adattábla (a `--cp-*` tokenek az app tokenjeire mutatnak; a nem létező `'DM Sans'` kikerül), plus egy egyszerű `.data-table` a kis listákhoz. Számoszlop jobbra; kijelölt sor `--c-accent-tint`; az állapot címke a saját cellájában, **nem az egész sor színe** |
| **Űrlapmező** | 6 féle beviteli mező | egy `.field` (input, select, textarea): 32 px, `--c-field` határ, **látható `<label>`** (a placeholder nem címke), a hiba a mező alatt (`aria-describedby`), a kötelező jelölés szöveggel |
| **Modális ablak** | `div` overlay, húzható, `resize: both`, nincs `role` / Esc / fókusz; mellette a `ClientPicker` saját modellje | egy közös `showDialog` natív `<dialog>`-gal, **ugyanazzal a hívási felülettel**, plus `{ onCancel, mentetlen }`. Három szélesség (S 420, M 640, L 960 px) a mai „majdnem teljes szélesség” helyett. Húzás nincs |
| **Toast → állapotsor** | 197 hívás, 2,8 s, nem `aria-live` | bal alsó állapotsor: `role="status"`, 6 s, egérre / fókuszra megáll; **a hiba `role="alert"`, és megmarad, amíg be nem zárják**; opcionális egy művelet („Visszavonás”, „Megnyitás”); legfeljebb 3 egyszerre. A `toast(msg, type)` hívás változatlan marad, a 197 hely nem változik |
| **Üres állapot** | 11 definíció | egy: *mi ez* + *miért üres* + *mit tegyél* (gomb). Ha a lépés másnak a dolga: *kihez fordulj* |
| **Letiltás indoklással** | kb. 29 hely szó nélkül | 3.3 szerint |
| **Címke** (badge, chip, pill, tag) | ≥ 17 féle | egy komponens négy állapottal (semleges, siker, figyelem, hiba), **mindig felirattal**. A fül-jelvény piros helyett semleges, a jelentését kiírja („6 lejárt”) |
| **Kártya** | ≥ 14 változat, 6 sugár | „kártya” nincs mint alap-konténer. A munkaterület **szakaszokból** áll (cím + vonal); a *panel* (felület + vonal) csak külön csoportnak jár |
| **Navigáció** | 3 aktív-jelölési nyelv | felső sáv aláhúzással; a modulon belüli nézetváltó szegmentált vezérlő (a mai `.cv-viewbtn`) |
| **Sávok** | próba, nézet, hiba — három külön | egy komponens három változattal, a felső sáv alatt rögzítve |
| **Művelet-sáv** | nincs | új: a képernyő alján rögzített sáv a fő művelettel és az összegzéssel (Dokumentumok, tömeges ügy, iratok ablaka) |
| **Beágyazott stílus** | 273 `style="…"` és 54 `.style.x=` (ebből 198 a Dokumentumok almodulokban) | a dinamikus érték (szélesség, pozíció) maradhat; a többi a szeletek során osztállyá alakul, ahol amúgy is hozzányúlunk. Külön szelet erre nincs |

### 3.3 Interakciós minták

- **Párbeszédablak.**
  - Megnyitáskor a fókusz az első mezőre kerül, záráskor visszatér a nyitó gombra.
  - **Az Esc = Mégse.**
  - A háttérre kattintás **nem zár**. Ha az ablakban mentetlen változás van, a Mégse vagy az Esc
    rákérdez: „Elveted a beírtakat?”
  - A választ váró ablak (a `kerdezDolgozoMappa`, a `megerosit`) zárásra is választ ad: „mégse”.
- **Gombsorrend.** A Windows-szokás szerint jobbra igazítva: **[Fő művelet] [Mégse]**. Ma két
  ellentétes sorrend él; az ügy-, a nyilvántartás- és a beállítás-ablakok fordítva állnak, ezek igazodnak.
- **Letiltás indoklással.**
  - *Nincs rá jogod* → a gomb **nem látszik**. Ha a felhasználó joggal várná, az üres állapot
    vagy a súgósor megmondja, kinek a dolga („Új ügyet az ügyintéző nyit”).
  - *Van jogod, de hiányzik egy feltétel* → a gomb **látszik és kattintható**; kattintásra a hiányzó
    lépésre ugrik, és mellette ez áll: „Hiányzik: legalább egy sablon” `[vercel-wig]` 7. A
    letiltott gomb `title`-je nem elég, mert a letiltott elem nem kap fókuszt.
  - *Futó művelet* → a gomb letiltva, a feliratában a haladás („Készül… 3/6”).
- **Visszavonás vagy megerősítés** (D8).
  - *Visszavonható* (10 s, az állapotsorban): státusz rögzítése, „nem hosszabbítjuk” és
    „kilépett” jelölés, jog adása vagy elvétele, tétel kivétele kötegből, vezető-hozzárendelés.
  - *Megerősítés kell, következménnyel és a darabszámmal a gombon* („12 ügy végleges törlése”):
    végleges törlés, mappacsere, „Alapra”, visszaállítás mentésből, a napló törlése.
- **Mentés-biztonság.** A Kilépés és a lap bezárása **megvárja a függő mentést**, és szól, ha nem
  sikerült.

## 4. Szerepkör-mátrix, audit és modulonkénti javaslatok

### 4.1 A gerinc: szerepkör-mátrix

A szintek **adatok**. A javaslatok ezért sehol nem hivatkoznak szintnévre, csak `can()`-műveletre
vagy az `ui.expert`-re. Az alábbi nevek a kiinduló szinteket jelölik, a mérés kedvéért.

#### 4.1.1 Mit lát (mérve, 1920×1080/125%)

| Képernyő | Admin szakértő | Admin egyszerű | Ügyintéző | HRBP | Vezető | Próba | Saját szint („Asszisztens”) | Megnézem úgy (admin → Vezető) |
|---|---|---|---|---|---|---|---|---|
| **Fülek** | mind a 6 | mind a 6 | 5 (Ügyállás nélkül) | 4: Nyilv., Ügyek, Beáll., Hossz. | 2: Ügyállás, Hossz. | mind a 6 | 4: Dok., Nyilv., Ügyek, Hossz. | 2 + lila sáv |
| **Belépéskor** | Összesítő felugrik | Összesítő | Összesítő | Összesítő | Összesítő (15 tétel) | — | — | — |
| **Dokumentumok** | teljes, 5 kártya | teljes, a PDF-kártya nélkül | = admin egyszerű | — | — | teljes, üres (első lépések) | = ügyintéző | — |
| **Nyilvántartás** | teljes, ír | teljes, ír | teljes, ír | olvas; a HR-mezőket írja (🔒); **az írógombok látszanak** | — (**de a DOM-ban mind a 60 sor**) | üres | olvas; **az írógombok látszanak** (12. kép) | — |
| **Ügyek** | teljes | teljes | teljes | olvas; **néma írógombok; az Átutalások szerkeszthető; az EH-panel ír** | — | üres | olvas; mint a HRBP | — |
| **Hosszabbítások** | mindenki + döntés bárki nevében | ua. | mindenki, döntés nélkül | mindenki + döntés a K2 nevében | a saját dolgozói + K2-döntés | üres | mindenki, olvas | a vezető nézete; **a „Döntés…” aktív, a végén hiba** (kódból) |
| **Ügyállás** | látszik (felesleges: mindent lát) | ua. | — | — | a saját dolgozói (37) | üres | — | Varga Péter dolgozói |
| **Beállítások** | 9 kártya, egy oszlopban | ua. | EH-elérhetőség + Verzió | Vezetők és csapatok + Verzió | — | minden, kivéve a fiókokat (tájékoztató) | — | — |
| **Fejléc** | név · szint, Megnézem…, csengő, Mentve | ua. Megnézem nélkül | csengő, Mentve | ua. | ua. + **„Nyilvántartás (60 személy)”** a morzsában | „próba mód”, borostyán sáv | ua. | az admin neve + lila sáv |

#### 4.1.2 A 3 leggyakoribb feladat, kattintásra és döntésre

| Nézet | Feladat | Ma | Cél | Szelet |
|---|---|---|---|---|
| Ügyintéző | Irat egy dolgozónak (Dokumentumok) | 5 kattintás, 3 döntés (kinek, mit, hova); napi első alkalommal +2 mappaengedély; ügy nélküli dolgozónál +1 mappakérdés; a fő gomb 1366-on görgetés után | név beírása → Enter, sablon előjelölve, **1 kattintás**; a fő gomb mindig látszik | A3 |
| | Ügy státuszának léptetése | 3 kattintás, 1 döntés; engedélyezéskor +2 automatikus ablak | 3; a következő lépés a fő gomb; egy záró ablak | A5a |
| | Új ügy egy dolgozónak | 5 (Dolgozók nézetből) vagy 8–10 (Ügyek nézetből); a „Munkavállaló” mező az ABC-első dolgozóval indul | 4 mindkét helyről; a mező **üresen** indul (1.3/5. szabály) | A5a |
| HRBP | HR-mezők kitöltése | kb. 4 + gépelés; közben kapuzatlan gombok | ua., csak az írható mezők szerkeszthetők | A2a, A5d |
| | Döntés a K2 nevében | 5–7 (keresés, kinek nevében, forrás) | 5 | A5b |
| | Vezető hozzárendelése | 4 (kijelölés → „Közvetlen vezető…” → választás → OK) | 4 | — |
| Vezető | K2-döntés | 6: Összesítő bezárása + fül + sor + „Döntés…” + rádió + Rögzítés | **4**: az Összesítő csak sürgős tételnél nyílik; „Döntés…” a soron | A5b |
| | A dolgozói ügyállása | 0 (+2 a részletekhez) | 0 | — |
| | Helyettes kijelölése | kb. 4 | 4 | — |
| Admin | Új fiók | 5–6 + gépelés; az űrlap a lista alatt, görgetni kell | 3: felül „Új fiók…” → ablak | A5c |
| | Jog módosítása | 2; megerősítés és **látható visszajelzés nélkül** | 2 + állapotsor + Visszavonás | A5c |
| | Megnézem úgy, mint… | 4 | 4 | — |
| Próba | Kipróbálás | 1 a belépőn; üres adat, az első lépések vezetnek | ua.; a sáv olvasható (3,50 → 8,40) | A2c |
| Saját szint | Irat; keresés; egy ügy állása | 5 / 1 + gépelés / 2 | mint az ügyintézőnél | A3 |
| Minden szint | Napi belépés | 4 kattintás + PIN (engedély, a böngésző kérdése, fiók, Belépés) | 2 + PIN: az utoljára használt fiók elöl, a PIN-mező azonnal aktív | A3b |

#### 4.1.3 Amit valaki NEM tehet: rejtve, letiltva vagy magyarázva — és mi szivárog

**Ma négyféle kezelés él egymás mellett, következetlenül.**

1. **Rejtve.** Fül- és kártyaszinten jó.
2. **Látszik, de néma.** Ilyen a HRBP Dolgozók-sora, az „Ügy nyitása” és az „Átvétel”.
3. **Látszik és működik, pedig nem kellene.** Az EH-panel F2 (igazolva). Az Átutalások
   szerkesztése, törlése és kifizetése `transfers.use` nélkül (kódból). Az „Új munkavállaló”,
   „Import”, „Frissítés”, „Kilépettnek jelölés”, „Törlés” és „Másik adatmappa” az olvasó
   szinteken (a gombok **igazolva**; hogy a mentés meddig jut, az kódból következik).
4. **Letiltva, indoklás nélkül.** Kb. 29 hely.

A nézet módban a „Döntés…” csak a kitöltés után dob hibát.

**Javaslat** (A2a, A2d): a 3.3 „Letiltás indoklással” szabálya. A hívási pontok egységesek:
**írni csak `can('…write…')` vagy `canWriteGroup()` mellett lehet, a gomb is ettől függ**, nem a
CSS-től. A kód 8.2-es elve a felületre is érvényes: minden `ROLE_ACTIONS`-elemnek legyen hívási
helye (teszt).

**Szivárgás a Vezető (megtekintő) felé:**

| Mi | Hogyan | Állapot | Javaslat |
|---|---|---|---|
| A teljes Nyilvántartás-tábla: név, születési idő, állampolgárság, munkakör, azonosító | belépés előtt felépül a rejtett fülben (`display:none`), és ott marad | **igazolva**: 60 sor a Vezető DOM-jában | `registry.read` nélkül nincs táblarajzolás (A2a) |
| Minden dolgozó minden sémamezője a memóriában (TAJ, bér, bankszámla) | a `ClientPicker` sorai és az `EmployeeRepo.all()` | kódból; az 1. fázis vállaltan „felületi szűkítés” (`TERV-fiokok.md` 3.4, 7.4) | a tábla nem épül fel (A2a); a valódi megoldás az NTFS / kivonat, a 2. fázis |
| A teljes létszám | a morzsamenü: „Nyilvántartás (60 személy)” | **igazolva** | a morzsamenü csak a Dokumentumok fülön, és csak `docgen.generate` mellett |
| A Részletek ablak: iktatószám, EH, megjegyzések | `case-timeline` | **döntés szerinti** (`TERV-fiokok.md` 10.2) | nem változik |
| A mentett szűrők másik vezetőnél | az Ügyállás `storageKey`-e nem fiókonkénti | kódból; közös profilnál | fiókonkénti kulcs (A2a) |
| Okmányszám, TAJ, adóazonosító, anyja neve, bér, bankszámla a megjelenített felületen | — | **nincs** (leltár) | — |

#### 4.1.4 Új jog: `records.delete` — „Végleges törlés”

Ma a törlést az írási jog adja. A `TERV-felulet-es-kimenet.md` az egyszerű módhoz kötötte volna,
de a mód a „mennyit lát” kérdése, a törlés a „mit szabad” kérdése.

- **Hívási helyek:** dolgozó, ügy, tömeges köteg, átutalási köteg és tétel, a hiányzó-adat
  napló törlése, fiók törlése (az utóbbi marad `accounts.manage`).
- **A seed:** `admin`, és D7 szerint esetleg az `ugyintezo` is.
- **Frissítéskor (`TERV-fiokok.md` 8.4):**
  - a **beépített** szintek a seed szerint kapják meg, a `knownActions` mechanizmussal;
  - a **saját** szintek **nem kapják meg**. Ez viselkedésváltozás: egy saját szint, amely ma az
    írási jog miatt törölhet, a frissítés után nem törölhet. Az admin a rácson visszaadhatja.
  - A frissítés naplósora (`JOG_UJ_MUVELET`) már létezik. Mellé kell egy egyszeri admin-értesítés
    is az Összesítőbe: „Új jog: Végleges törlés. A saját szintek nem kapták meg.”
- **Teszt:** a `roles.test.js` 8.4-es esete az új művelettel.

Más új jog nem kell:

- az Átutalások a meglévő `transfers.use`-t kapja meg;
- a „Másik adatmappa” a `settings.schema`-t, mert rendszerszintű beállítás;
- az Ügyek „Mentés xlsx-be” a `registry.read`-et, mert dolgozói adatot visz ki.

#### 4.1.5 Az egyszerű és a szakértő mód köre (D1)

Egyszerű módban **a napi munka mind megmarad**: a tömeges ügy és az xlsx-export is. Csak a
rendszerbeállítás jellegű vezérlők tűnnek el.

| Vezérlő | Egyszerű (`ui.expert` nélkül) | Szakértő |
|---|---|---|
| Dokumentumok | három lépés + művelet-sáv (A3) | a mai munkaterület, húzás nélkül (D12) |
| Mappacsere (sablon, kimenet) | a név látszik; csere nincs, a hozzáférés megadása van | igen |
| Névminta, sablon-csoportok, „Mai nap” felülírása, PDF-összefűzés, PDF-készítés | nem | igen |
| Nyilvántartás: oszlopok, nézetek, tömeges szerkesztés, xlsx be/ki | **igen** (napi munka) | igen |
| Ügyek: minden nézet, tömeges ügy, iratok | **igen** | igen + ügytípus-sablonok, típus-pótlás |
| Hibaüzenet | a minta (5.2), a technikai részlet lenyitható | ua. |

### 4.2 Képernyőképes audit

#### 4.2.1 Mérések

| Mérés | Eredmény |
|---|---|
| axe-core, 3 nézet × fülek | `color-contrast` 925 csomópont (súlyos); `label` 462 (kritikus: a táblák jelölőnégyzetei, a jogrács cellái); `target-size` 156 (WCAG 2.5.8, főleg a Beállításokban); `select-name` 9 (a fiók-szint legördülők) |
| Fő gomb („Iratok elkészítése”) a hajtás felett? | admin: csak 1920/125-ön; ügyintéző: csak 1920-on. **8 beállításból 5-ben a képernyő alatt van** |
| Vízszintes görgetés | 911 px-en igen (20. kép; az `.app-root { min-width: 920px }` és a fülsor) |
| Tab-séta (45 lépés) | a fókusz a legtöbb helyen látszik, de 3:1 alatti (2,54–2,99). A `ClientPicker` keresőmezőjén nem látszik. A dialógusba nem lép be a fókusz (kódból) |
| JS-hiba a 8 nézet bejárásakor | 0 |

#### 4.2.2 Nielsen-heurisztikák

| Heurisztika | Fő lelet | Hol |
|---|---|---|
| 1. A rendszer állapota látszik | ✔ „Mentve ✓”; ✖ a megakadó generálás; a jogrács visszajelzése sosem látszik; 2,8 s-os toast | A2b, A2d, A5c |
| 2. A valós világ nyelve | nyers sémakulcs a választóban; „ügyfél” vs. „dolgozó”; `{{mai nap}}`; OIF és K2 a vezetőnek | A3, A5e |
| 3. Kontroll és szabadság | nincs Visszavonás; a háttérkattintás zár; az Esc nem zár | A2b, A2d |
| 4. Következetesség | 4 megerősítő minta, 2 gombsorrend, 3 aktív-fül nyelv, 14 kártya, 2 modális modell | A2b, A2c |
| 5. Hibamegelőzés | a jogrács azonnal ment; törlés megerősítés nélkül; az átutalásnál a „Törlés” a fő gomb; az új ügy egy kitalált dolgozóval indul | A5a, A5c |
| 6. Felismerés felidézés helyett | jobb kattintásos névminta; az F2 csak súgóban; a lejárat oszlopa alapból rejtett | A3, A5d |
| 7. Rugalmasság | az Alt+szám nem a látható fülsort követi; nincs „lejár 90 napon belül” szűrő | A3b, A5d |
| 8. Minimalista dizájn | 5 kártya + fogantyúk; KPI-csempék; teljes sorok színezve; nagybetűs címkék | A3, A5a, A5b |
| 9. Hibák felismerése és javítása | nyers `e.message`; a hibák toastban; az ablak hibája a kártya alján | A2d, 5.2 |
| 10. Súgó | a README fejlesztőnek szól; felhasználói útmutató nincs | A6 |

#### 4.2.3 WCAG 2.2 AA

| Kritérium | Állapot | Bizonyíték | Szelet |
|---|---|---|---|
| 1.3.1 Szerkezet | ✖ az ablak nem `dialog`; a fülsor nem `tablist`; az ablakcím egy `div` | kódból | A2b, A3b |
| 1.4.3 Szövegkontraszt | ✖ | 925 csomópont; fő gomb 2,99, muted 3,14, toastok 2,99–3,90 | A2c |
| 1.4.10 Újratördelés | ✖ | `min-width: 920px`, vízszintes görgetés 911 px-en | A3b |
| 1.4.11 Nem szöveges kontraszt | ✖ | mezőhatár 1,40, fókuszgyűrű 2,54–2,99 | A2c |
| 2.1.1 Billentyűzet | ✖ | kattintható `span`/`div` („Mind”, „Egyik sem”, első lépések, bannerek), jobb kattintásos menü, rendezhető fejlécek, húzás | A3, A5 |
| 2.4.3 Fókuszsorrend | ✖ | az ablak megnyílásakor a fókusz kint marad, a Tab a háttérbe megy | A2b |
| 2.4.7 Látható fókusz | részben | látszik, de gyenge; a választó keresőjén nincs | A2c |
| 2.4.11 A fókusz nincs eltakarva | nem mért | a rögzített művelet-sáv bevezetésekor figyelni kell | A3 |
| 2.5.7 Húzó mozdulatok | ✖ | kártyahúzás, oszlop-elválasztó, ablakhúzás, a névminta tokenjei — alternatíva nélkül | D12, A3 |
| 2.5.8 Célméret (24 px) | ✖ | 156 csomópont (`.btn-sm`, ↑/↓ gombok) | A2c, A5c |
| 3.3.1 Hiba azonosítása | részben | sok hiba csak toastban | A2d |
| 3.3.2 Címkék | ✖ | 462 címke nélküli vezérlő; a belépő mezőinek csak placeholderük van | A2c, A3b |
| 3.3.7 Ismételt bevitel | ✔ | — | — |
| 3.3.8 Hozzáférhető azonosítás | ✔ | a PIN beilleszthető | — |
| 4.1.2 Név, szerep, érték | ✖ | a jogrács jelölői, a csengő, 9 legördülő | A5c, A3b |
| 4.1.3 Állapotüzenetek | ✖ | a toast nem `aria-live` | A2d |

#### 4.2.4 A TERV-felulet-es-kimenet 1.3 nyolc szabálya

| # | Szabály | Ma | Bizonyíték |
|---|---|---|---|
| 1 | Egy képernyő, egy feladat, egy fő gomb | ✖ | az ügy részletezőjében 3 kitöltött, színes gomb (14. kép); a Dokumentumok fő gombja a hajtás alatt |
| 2 | Nincs szakszó | ✖ | nyers kulcsok, DOCX, `{{mai nap}}`, `.vbs`, 09_OIF_kerelmek az ablakszövegben (10. kép) |
| 3 | A letiltott gomb megmondja, miért | ✖ | kb. 29 hely; a fő gomb |
| 4 | Visszavonás a megerősítés helyett | ✖ | sehol |
| 5 | A program semmit nem tölt ki magától | részben | az Új ügy „Munkavállaló” mezője az ABC-első dolgozóval indul (`case-form.js:37`) |
| 6 | Mindig látszik, mi történt | részben | „Mentve ✓” igen; a megakadt generálás és a jogrács nem |
| 7 | Az üres állapot útmutató | részben | a Dokumentumok első lépései jók; az Ügyek „Nincs a szűrésnek megfelelő ügy.” gomb nélkül; az üres Átutalások egy rejtett gombra utal |
| 8 | Nagyítás és billentyűzet | ✖ | 911 px-en vízszintes görgetés; Esc; Alt+szám |

#### 4.2.5 Kézi lépések a céges gépen

Ezek itt nem futtathatók; **nem állítom, hogy ellenőriztem őket.**

1. `file://` indulás a valódi mappaválasztóval: a „Hozzáférés megadása” után hány kattintás és
   böngészőkérdés a napi belépés (a 4 + PIN becslés).
2. Z: meghajtó: egy mező átírása után **azonnal Kilépés** → újranyitáskor megvan-e (800 ms-os
   késleltetés).
3. A valódi Chrome- vagy Edge-ablak belső mérete 125% és 150% mellett (könyvjelzősáv?), és a
   böngésző verziója (120+ kell a nestinghez, 134+ a `closedby`-hoz).
4. Windows 10-en (Segoe UI) és 11-en (Segoe UI Variable) ugyanaz a képernyő: tördelés, sormagasság.
5. Magyar billentyűzet: AltGr+1…4 egy mezőben a `~ ˇ ^ ˘` jelet írja, vagy fület vált?
6. Valódi sablonok és a valódi `09_OIF_kerelmek` szerkezet a Dokumentumok új nézetével (A3).
7. A belépő fióklistája a valódi 30–70 fiókkal.
8. Az Ügyállás nyomtatása.

### 4.3 Keret és belépés

![Első indulás: PIN-stílusú névmező](ux-felulvizsgalat/kepek/01-belepes-elso-inditas.webp)
![Fiókválasztó](ux-felulvizsgalat/kepek/02-belepes-fiokvalaszto.webp)
![Indulási Összesítő az adminnál](ux-felulvizsgalat/kepek/03-osszesito-belepeskor.webp)

- **Ma:**
  - 52 px fejléc + 48 px fülsor; 1366×768/125%-on ez a 479 px-es ablak 21%-a.
  - Az első admin névmezője PIN-stílusú (középre zárt, ritkított placeholder).
  - A fióklista kereső nélküli; a kék avatárok egy harmadik hangsúlyszínt hoznak.
  - A PIN-mező a fiók kiválasztásáig tiltott.
  - Az Összesítő felugrik, a „Mind olvasott” nem nulláz (kódból).
  - Az Alt+1…4 rögzített fülre ugrik, a Vezetőnél mind az Ügyállásra (kódból).
  - A morzsamenü minden fülön a Dokumentumok állapotát mutatja, a forrásgombja nem csinál semmit.
  - Próba módban a sáv kontrasztja 3,50:1 (22. kép).
- **Probléma:** a napi belépés és az első 100 px elveszi a helyet; a vezetőnek a csengő és az
  Összesítő zaj.
- **Javaslat:**
  - egy 44 px-es sáv (A irány);
  - a fiókmenü popover (név, szint, „Megnézem úgy…”, Kilépés);
  - a belépőn kereső 10 fiók fölött, az utoljára használt fiók elöl (gépenként `localStorage`),
    a PIN-mező azonnal aktív, Enter küld;
  - a névmező normál szövegmező;
  - az Összesítő csak nyugtázandó vagy sürgős tételnél nyílik magától (D13);
  - az Alt+szám a látható fülsort követi, AltGr (`ctrlKey`) mellett nem reagál;
  - a fülsor `role="tablist"`;
  - 1000 px alatt a túlcsorduló fülek egy „Továbbiak” popoverbe kerülnek;
  - a morzsamenü megszűnik; a Dokumentumok összegzése a művelet-sávba kerül.
- **Érintett:** mindenki. A „Megnézem úgy…” `ui.expert`; a „Másik adatmappa” `settings.schema`.
- **Elfogadás:**
  - 911×377-en nincs vízszintes görgetés, mind a 6 fül elérhető;
  - napi belépés 2 kattintás + PIN, a böngésző engedélykérésével együtt (ma 4 + PIN);
  - Vezető fiókkal Alt+1 = Ügyállás, Alt+2 = Hosszabbítások;
  - nyugtázandó tétel nélkül az Összesítő nem nyílik meg.

### 4.4 Dokumentumok

![Első lépések (üres állapot) — jó minta](ux-felulvizsgalat/kepek/04-dok-elso-lepesek.webp)
![Személyválasztó: nyers sémakulcsok a fejlécben](ux-felulvizsgalat/kepek/05-dok-szemelyvalaszto-nyers-kulcsok.webp)
![Szakértői munkaterület](ux-felulvizsgalat/kepek/06-dok-munkaterulet-szakerto.webp)
![Ügyintéző „egyszerű” nézete 1366×768/125%-on: ugyanaz, a fő gomb a hajtás alatt](ux-felulvizsgalat/kepek/07-dok-egyszeru-1366-125.webp)
![Mappakérdés](ux-felulvizsgalat/kepek/08-dok-mappakerdes.webp)
![A háttérkattintás után: „Generálás…”, tiltott gomb, az ablak eltűnt](ux-felulvizsgalat/kepek/09-dok-hatterkattintas-utan.webp)
![Szakszavas figyelmeztetés a kimeneti mappáról](ux-felulvizsgalat/kepek/10-dok-rossz-kimeneti-mappa.webp)

- **Ma:**
  - Az oldalsáv 1-2-3 lépése mellett öt húzható kártya (Sablonok, Mai nap, Összesítő,
    PDF-összefűzés, Generálás), nagybetűs, középre zárt címekkel.
  - A személyválasztó oszlopai nyers kulcsok, a név a 6. oszlop.
  - A fő gomb indoklás nélkül tiltott; 5/8 ablakméretben a hajtás alatt van.
  - A mappakérdés háttérkattintásra megakasztja a generálást (igazolva).
  - A névminta csak jobb kattintással érhető el.
  - A „Csoportok kezelése” Mégse gombja nem von vissza (kódból).
  - Az eredménykártya fülváltáskor eltűnik (kódból).
  - A „Mind” a keresés szűrését figyelmen kívül hagyja.
  - Kb. 198 sor beágyazott stílus.
- **Probléma:** a legtöbbet használt képernyő a legsűrűbb, és az egyszerű mód nem egyszerűbb.
- **Javaslat (A3):**
  - **új, kis modul** az egyszerű nézetnek, a meglévő `generateFor` és `DocgenCelmappa`
    szolgáltatásokra, a mockup A szerint:
    - **1 Kinek?** — táblázat; névre vagy törzsszámra kereső mező (Enter hozzáad); „Több dolgozó
      kiválasztása…”;
    - **2 Milyen iratot?** — az ügytípus listája előjelölve, csoportosítva, keresővel, a
      PDF-nyomtatvány felirattal;
    - **3 Hova és milyen dátummal?** — csak olvasható összegzés, a dátum módosítása egy link;
    - **művelet-sáv**: „6 Word-irat: 3 dolgozó × 2 sablon” + „Iratok elkészítése”.
  - A személyválasztó oszlopai **a séma címkéiből** jönnek: Név, Törzsszám, Nyitott ügy,
    Engedély lejárata. Ez a Tömeges ügyre és az Átutalásokra is érvényes.
  - A szakértői nézet marad, de: fix elrendezés (D12); a jobb kattintásos menü helyett látható
    „…” gomb popoverrel; ugyanaz a művelet-sáv.
- **Érintett:** `docgen.generate`; a szakértői rész `ui.expert`.
- **Elfogadás:**
  - ügyintéző fiókkal 1093×479-en egy dolgozónak egy irat **legfeljebb 3 kattintás**, görgetés nélkül;
  - a választóban nincs nyers sémakulcs (teszt);
  - a mappakérdés Esc-re „kihagyva” állapottal befejeződik;
  - axe: 0 `label`- és 0 `color-contrast`-hiba a fülön.

### 4.5 Nyilvántartás

![Lista (admin)](ux-felulvizsgalat/kepek/11-nyilv-lista-admin.webp)
![Olvasó saját szint: az írógombok látszanak](ux-felulvizsgalat/kepek/12-nyilv-sajat-szint-irogombok.webp)

- **Ma:**
  - két eszköztár (5 zöld keretes gomb + a választó 4 fekete gombja), két gombcsalád;
  - **olvasó szinten is ott van** az „Új munkavállaló”, az „Import” és a „Frissítés”;
  - a lejárat oszlopa alapból rejtett, lejáró-szűrő nincs (4–5 kattintás);
  - a 88 mezős űrlap egy görgetés, szakaszok nélkül;
  - a HRBP zárja lyukas: az azonosító-blokk és a naptár (kódból);
  - két „Export xlsx-be” gomb, más hatókörrel;
  - az Állapot-kivonat gombja nem jelenik meg.
- **Javaslat (A2a + A5d):**
  - az írógombok `can()`-hoz kötve;
  - **„Lejár 90 napon belül”** gyorsszűrő, és alapból látható „Engedély lejárata” oszlop;
  - az űrlap szakaszai ugrással (a kötelezők elöl, a séma csoportjai összecsukhatók, a
    séma-`hint` súgósorként);
  - a HRBP-nél a 🔒 helyett ez a szöveg: „Csak olvasható — az ügyintéző tölti”;
  - két egyértelmű export: „A lista letöltése (Excel)” és „A kijelöltek letöltése (Excel)”;
  - az Állapot-kivonat a jog szerint újrarajzolva.
- **Érintett:** `registry.read`, `registry.write`, `registry.write.hr` (`canWriteGroup`).
- **Elfogadás:**
  - a lejáró engedélyek 1 kattintással;
  - olvasó szinten egyetlen írógomb sem látszik;
  - a HRBP csak a „Csak HR tölti” csoportot tudja menteni (teszt az írási útra).

### 4.6 Ügyek (Áttekintés, lista, részletező, EH-panel, tömeges ügy, átutalások, iratok)

![Áttekintés: nagy számok és csempék](ux-felulvizsgalat/kepek/13-ugyek-attekintes.webp)
![Részletező: három kitöltött színes gomb](ux-felulvizsgalat/kepek/14-ugyek-reszletezo.webp)
![HRBP az EH-panelen: F2-vel átírt nyilvántartási mező, „✓ Mentve”](ux-felulvizsgalat/kepek/15-ugyek-eh-panel-hrbp-ir.webp)

- **Ma:**
  - az Áttekintés 3 nagy számmal és állapotcsempékkel indul; a teendő-blokkok (K2, Indítható,
    Nincs még ügye) lejjebb, színes bal csíkkal;
  - a részletező műveletsora: zöld keretes, zöld, lila és lila gomb, plus a piros „Ügy törlése”;
  - az EH-panel írási jog nélkül ír (igazolva);
  - az Átutalások nézet kapu nélküli (kódból);
  - a HRBP-nél néma gombok;
  - az új ügy a lista nézetből 8–10 kattintás;
  - a rendezhető fejlécek csak egérrel működnek;
  - minden kattintás a teljes táblát rajzolja újra, a fókusz elvész (kódból).
- **Javaslat:**
  - **A2a:** az EH-panel szerkesztése csak `canWriteGroup(a mező csoportja)` mellett; az
    Átutalások `transfers.use`; a HRBP és az olvasó szint nem látja az írógombokat.
  - **A5a:**
    - az Áttekintés helyén **Teendők**: sürgősség szerint csoportosított lista (lejárt / ezen a
      héten / később / tájékoztató), soronként egy művelettel; a nagy számok egy összefoglaló
      sorba kerülnek;
    - a részletezőben **egy** fő gomb (a következő lépés), a többi másodlagos, az „Ügy törlése”
      a „…” menüben (`records.delete`);
    - az új ügy űrlapja üres dolgozóval indul;
    - az átutalásnál a „Törlés” veszélyes gomb, megerősítéssel;
    - billentyűvel rendezhető fejléc (`aria-sort`);
    - opcionálisan View Transition a lista és a részletező között.
- **Érintett:** `cases.read`, `cases.write`, `transfers.use`, `docgen.generate`,
  `records.delete` (új).
- **Elfogadás:**
  - ügyintéző: belépés → Ügyek → a legsürgősebb teendő az első sor, a részletező 1 kattintás;
  - HRBP: F2 nem nyit szerkesztést, az Átutalások nem látszik;
  - a részletezőben egy kitöltött gomb van.

### 4.7 Hosszabbítások és Ügyállás (a vezetői felület)

![Vezető: teljes sorok fekete és piros kitöltéssel](ux-felulvizsgalat/kepek/16-hossz-vezeto.webp)
![Döntés ablaka — jó tartalom](ux-felulvizsgalat/kepek/17-hossz-dontes-ablak.webp)
![Ügyállás a vezetőnek: „add meg: OIF érkeztetés napja”](ux-felulvizsgalat/kepek/18-ugyallas-vezeto.webp)

- **Ma:**
  - a sávok nyolc színes jelmagyarázattal; a sorok teljes szélességben fekete, piros vagy
    rózsaszín kitöltéssel; a lejártak áthúzva;
  - a vezető a teljes táblázat-eszköztárat kapja (Oszlopok, Nézetek, szűrő-popup, súgó);
  - a „Döntés…” csak kijelölés után; nézet módban aktív, a végén hibát ad;
  - az ablak hibái toastban;
  - az Ügyállás Határidő-oszlopa utasítást ad a vezetőnek, aki nem tud mit kezdeni vele;
  - az Összesítő-tétel az ügyintézőt nem az Ügyek fülre viszi (kódból).
- **Javaslat (A5b):**
  - a sor semleges; a **Sáv** címke (szöveg + szín) a saját cellájában, a hátralévő napok
    félkövérrel ≤ 44 napnál;
  - a jelmagyarázat egy sorban, csak a látott sávokkal;
  - egyszerű módban az eszköztár csak kereső + „Csak a döntésre várók”;
  - a K2-nek a soron „Döntés…” gomb (a lista egykattintásos Igen/Nem tilalma marad, 3.7);
  - nézet módban a gomb letiltva, indoklással;
  - az ablak hibái a mezőnél;
  - az Ügyállásban a vezetőnek állapot jár, nem utasítás („Beadásra vár”, „A hatóság dönt”);
  - a „Mind olvasott” nullázza a nem nyugtázandót.
- **Érintett:** `renewals.read`, `renewals.read.own`, `renewals.decide.own`, `renewals.decide`,
  `cases.read.own`.
- **Elfogadás:**
  - Vezető fiókkal a döntés 4 kattintás;
  - a lista axe-kontraszt hibája 0 (ma 37–84);
  - a sávot képernyőolvasó és fekete-fehér nyomtatás is visszaadja (szöveg).

### 4.8 Beállítások

![Jogrács](ux-felulvizsgalat/kepek/19-beall-jogracs.webp)

- **Ma:**
  - kilenc kártya egy hosszú oszlopban (az EH-elérhetőség az admin 7. kártyája, a 150 mezős lista után);
  - a jogrács 19 sorból áll, csoportosítás nélkül; a cellák jelölői név nélküliek; azonnal ment;
    a sikerüzenet sosem látszik;
  - a kulcsjog cellája normál jelölő, a hibát utólag adja;
  - a „Törlés” és az „Alapra” megerősítés nélküli;
  - a fiók szintje egy legördülővel, azonnal vált;
  - az új fiók űrlapja a lista alatt van;
  - a PIN-csere szövegmezőben (nem `password`);
  - minden mentés az egész fület újrarajzolja (a mentetlen szótár elvész).
- **Javaslat (A5c):**
  - szakaszos navigáció a fül bal oldalán: Fiókok és jogok · Adatmezők és fordítások ·
    Hosszabbítás · EH-elérhetőség · Verzió — container queryvel, keskeny ablakban felül;
  - a jogrács csoportosított (Nyilvántartás / Iratok / Ügyek / Hosszabbítás / Rendszer), a
    cellák `aria-label`-je „Ügyintéző — Ügyek írása”;
  - változtatás után az állapotsorban: „Jog elvéve … Visszavonás”;
  - a kulcsjog cellája előre letiltva, indoklással;
  - az „Alapra” a változások listájával kér megerősítést;
  - a fióklista keresővel, „Új fiók…” felül, ablakban;
  - a szintváltás megerősítéssel, ha jogot ad;
  - egy kártya mentése csak azt a kártyát rajzolja újra.
- **Érintett:** `accounts.manage`, `settings.schema`, `settings.ehcontact`, `leaders.manage`.
- **Elfogadás:**
  - egy jog elvétele 2 kattintás + látható visszajelzés + 10 s Visszavonás;
  - axe `target-size` és `label` 0 a fülön;
  - a mentetlen szótár-szerkesztés túléli egy másik kártya mentését.

### 4.9 Közös: toast, kis ablak, próba mód

![Toastok: siker 2,99:1, hiba 3,90:1, figyelmeztetés 3,50:1](ux-felulvizsgalat/kepek/23-toastok.webp)
![911 px: vízszintes görgetés, betűnként törő fejlécek](ux-felulvizsgalat/kepek/20-kicsi-911px-hossz.webp)
![911 px: a 6. fül lelóg, a morzsamenü csonka](ux-felulvizsgalat/kepek/21-kicsi-911px-dok.webp)
![Próba mód: borostyán sáv fehér szöveggel (3,50:1)](ux-felulvizsgalat/kepek/22-proba-mod.webp)

A javaslatok a 3. fejezetben, a szeletek a 6. fejezetben.

## 5. Mikroszöveg-szótár

### 5.1 Szakszó → köznapi szó

| Ma | Helyette | Megjegyzés |
|---|---|---|
| DOCX, .docx | **Word-irat** | a szakértő nézetben maradhat |
| generálás, „Dokumentumok generálása” | **elkészítés**, „Iratok elkészítése” | a gomb és a lépéscím ugyanazt mondja |
| ügyfél (Dokumentumok), személy, munkavállaló | **dolgozó** | „munkavállaló” csak hivatalos iratban |
| séma, sémamező | **adatmezők** | |
| szótár | **fordítások** (magyar–angol értékpárok) | |
| export profil | **táblázat-elrendezés** | |
| `personnel_reg_number`, `expiration_of_rp` stb. a fejlécben | a mező **címkéje** (Törzsszám, Engedély lejárata) | teszt őrzi |
| `{{mai nap}}`, jelölő, token | „a sablon *mai nap* mezője” | csak a szakértő nézetben jelenik meg |
| sablonmappa / kimenet mappa / kimeneti mappa | **sablonok mappája**, **mentés helye** | egy alak |
| hozzáférés megadása, engedély | „**A mappa megnyitása** — a böngésző minden indításkor újra kéri” | |
| PDF-lánc, konvertáló szkript, `.vbs`, protokoll | „PDF készítése Worddel” | csak a szakértő nézetben |
| `data/backup/`, tároló, „visszaolvasva a tárolóból” | **biztonsági másolat**, „a közös fájlban, ellenőrizve” | |
| köteg (tömeges ügy) / köteg (átutalás) | **tömeges ügy** / **átutalási lista** | ma ugyanaz a szó két dolgot jelent |
| Összesítő (értesítések) / Összesítő (adatlap gomb) | **Értesítések** / **Adatlap** | |
| Mentés xlsx-be, xlsx | **Táblázat letöltése (Excel)** | |
| suffix, „(n) suffix” | „(2)” végződés | |
| OIF érkeztetés napja (a vezetőnek) | „a hatóság átvette” | az ügyintézőnél marad |
| K2, HRBP | marad (a cég saját szerepnevei) — első előfordulásnál magyarázattal: „K2 (a hosszabbításról döntő vezető)” | |
| EH, Enter Hungary, iktatószám, EH-szám | marad (hatósági fogalom) | |
| „proba” jelzés | „PRÓBA” felirat az iraton | |
| 🔄 Másik sablonmappa választása | „Sablonok mappájának cseréje…” | emoji nélkül |
| ✓ / ⚠ előtag a toastban | nincs; az állapot színe és ikonja mondja | |
| „Biztosan?” | a művelet és a következmény (5.3) | |

### 5.2 Hibaüzenet-minta: mi történt → miért → mit tegyél

| Helyzet | Szöveg |
|---|---|
| Mentési ütközés | „**A mentés nem sikerült:** a közös fájlt közben valaki más is módosította. A te módosításod még itt van a képernyőn. **Töltsd újra az oldalt**, és írd be újra — vagy szólj annak, aki most dolgozik vele.” [Újratöltés] |
| A mappához nincs hozzáférés | „**A sablonok mappája nem nyitható meg.** A böngésző minden indításkor újra engedélyt kér hozzá.” [A mappa megnyitása] |
| Kötelező mező | a mező alatt: „Add meg a születési dátumot (ÉÉÉÉ.HH.NN.).” — és a fókusz az első hibás mezőre kerül |
| Nincs jog (ritka, hiszen a gomb nem látszik) | „Ezt a műveletet a te szinted nem végezheti. **Kérd meg az ügyintézőt** vagy a legfőbb admint.” |
| Generálási hiba | „**2 irat nem készült el:** a *Munkáltatói igazolás* sablon nem található a sablonok mappájában. A többi 4 irat elkészült.” [Részletek] |
| Nem olvasható fájl | „**Az adatfájl sérült:** a docgen-employees.json nem olvasható. Semmi nem veszett el: a program a legutóbbi biztonsági másolatot ajánlja.” [Visszaállítás…] + lenyitható technikai részlet |

### 5.3 Megerősítés, üres állapot, letiltás

- **Megerősítés:**
  - cím = a kérdés („Törlöd a 3 ügyet?”);
  - törzs = a következmény („Az ügyek és az eseményeik végleg törlődnek. A dolgozók adatai megmaradnak.”);
  - gombok: **„3 ügy törlése”** (veszélyes) | **„Mégse”**.
- **Üres állapot:**
  - „Még nincs ügy. Új ügyet a dolgozó soráról vagy az **Új ügy** gombbal nyithatsz.” [Új ügy];
  - jog nélkül: „Még nincs ügy. Ügyet az ügyintéző nyit.”
- **Szűrt üres:** „Nincs a szűrésnek megfelelő ügy.” [Szűrők törlése]
- **Hiányzó feltétel a fő gomb mellett:** „Hiányzik: legalább egy sablon.”
- **Futó művelet:** „Készül… 3/6”.

## 6. Ütemezés: vékony, egyenként szállítható szeletek

A sorrend kötött: az A2a–A2d alapoz, és **mindkét iránnyal működik**, ezért a D5 előtt is
indulhat. Minden szelet a `main`-re megy, zöld tesztekkel, SESSIONS-bejegyzéssel.

| Szelet | Tartalom | Érintett fájlok | Node-teszt | Kézi próba a céges gépen |
|---|---|---|---|---|
| **A2a** Jogosultság a felületen (hibajavítás) | EH-panel `canWriteGroup`; Átutalások `transfers.use`; a HRBP és az olvasó szintek írógombjai; nincs Nyilvántartás-tábla `registry.read` nélkül; morzsamenü; Ügyállás `storageKey` fiókonként; „Másik adatmappa” `settings.schema`; azonosító-blokk és naptár zárolása | `case-eh.js`, `cases-view.js`, `cases-dashboard.js`, `transfers-view.js`, `registry-view.js`, `employee-form.js`, `xlsx-io.js`, `utils.js`, `allapot.js`, `app.js` | **új:** `roles.test.js` — minden `ROLE_ACTIONS` kulcsnak van `Auth.can('…')` hívása a `js/`-ben (elkapja a `transfers.use`-t); a kiemelt tiszta predikátumok (pl. `CaseEh.szerkesztheto`) a jogokkal | HRBP: EH-panel F2 nem nyit; nincs Átutalások; Vezető: DevTools `#tab-registry tbody tr` = 0 |
| **A2b** Párbeszédablak és adatvesztés | `showDialog` → natív `<dialog>` (ugyanaz a hívás); Esc = Mégse; háttér nem zár; mentetlen-kérdés; fókusz be és vissza; a választ váró ablakok zárásra is felelnek; húzás és `resize` megszűnik; a Kilépés megvárja a `flush()`-t; `beforeunload` függő mentésnél; egységes gombsorrend; „Napló törlése” megerősítéssel | `app.js`, `tokens.css`, `docgen.js` (1339–1366), `transfers-view.js` (443), `login.js` (349), `missing-log.js` | `login`: a kilépés megvárja a tárolók `flush()`-át (vm, mock repókkal); `kerdezDolgozoMappa`: a zárás `null`-t ad (mock `showDialog`) | generálás → mappakérdés → Esc → „kihagyva”; Új munkavállaló → gépelés → háttérkattintás → nem zár; Z:-n mező átírása → azonnal Kilépés → megvan |
| **A2c** Tokenek: kontraszt, egy hangsúly | a 3.1 tokenjei; nyers szín → token (első kör: a 10 leggyakoribb, az állapotpárok, `#21474f`); `:focus-visible`; alapbetű 14 px, sor 32 px (D9); a blur, a gradiens és a rugó-animáció törlődik; `prefers-reduced-motion` | `css/*.css`, `vendor/client-picker.css` | **új:** `tokens.test.js` — a `tokens.css` szöveg- és háttérpárjai ≥ 4,5:1, a UI-párok ≥ 3:1; a nyers hex-számláló csak csökkenhet (kilincs) | 125%-on a fő gomb, a próba-sáv és a toastok olvashatók; Win10 és Win11 |
| **A2d** Állapotsor, üres állapot, tiltás-indoklás | `toast()` → állapotsor (a hívás ugyanaz + opcionális művelet); egy üres-állapot komponens; a „Hiányzik: …” minta az első három helyen (Dokumentumok fő gomb, „Iratok a kijelöltekhez”, Hosszabbítások gombjai) | `app.js`, `utils.js`, `tokens.css`, `docgen.js`, `cases-view.js`, `hosszabbitas-view.js` | a hiányzó feltételek listája tiszta függvény (pl. `DocgenModule.hianyzik(state)`) | egy hiba megmarad, amíg be nem zárják; a sikerüzenetre egérrel rámutatva nem tűnik el |
| **A3** Dokumentumok egyszerű nézete | 4.4: új modul, három lépés + művelet-sáv; személyválasztó a séma címkéivel; szakértő nézet: fix elrendezés, „…” menü | **új:** `js/modules/docgen/egyszeru.js`; `docgen.js` (a választó oszlopai, a művelet-sáv); `app.css` | **új:** `docgen-egyszeru.test.js` — összegzés („N × M = K Word-irat”), hiányzó feltételek, a választó oszlopai között nincs nyers kulcs | ügyintéző, 1366×768/125%: egy irat legfeljebb 3 kattintás, görgetés nélkül, a helyes mappában |
| **A3b** Keret, belépés, kis ablak | 4.3: 44 px-es sáv, fiókmenü, „Továbbiak”, `min-width` megszűnik; Alt+szám; belépő-kereső és utolsó fiók; Összesítő (D13) | `index.html`, `app.js`, `app.css`, `login.js`, `login.css`, `hosszabbitas-view.js` | `lathatoFulek()` + Alt-hozzárendelés; `rendezettFiokok(accounts, utolso)` | 911×377: nincs vízszintes görgetés; Vezető Alt+1/2; AltGr+1 a mezőbe ír; belépés 2 kattintás + PIN |
| **A5a** Ügyek: Teendők | 4.6 | `cases-dashboard.js`, `cases-view.js`, `case-form.js`, `transfers-view.js`, `cases.css` | `cases-dashboard.test.js`: a csoportosítás (lejárt / hét / később) | belépés → Ügyek → a legsürgősebb az első sor |
| **A5b** Vezetői felület | 4.7 | `hosszabbitas-view.js`, `hosszabbitas.css`, `allapot.js`, `case-repo.js` (a vezetői határidő-szöveg), `vendor/client-picker.js` (egyszerű eszköztár opció) | `hosszabbitas.test.js`: olvasott és nyugtázandó; `case-repo`: a vezetői szöveg nem utasítás | Vezető: döntés 4 kattintással; nincs automatikus Összesítő |
| **A5c** Beállítások | 4.8, plus `records.delete` (D7) | `settings-view.js`, `leaders-ui.js`, `roles.js`, `app.css` | `roles.test.js`: `records.delete` 8.4 (beépített kapja, saját nem); az „Alapra” különbséglistája | jog elvétele → állapotsor → Visszavonás |
| **A5d** Nyilvántartás | 4.5 | `registry-view.js`, `employee-form.js`, `registry.css` | a lejáró-szűrő tiszta függvény | lejárók 1 kattintással; HRBP űrlap |
| **A5e** Szótár és próba (D4) | az 5. fejezet bevezetése; próba három felhasználóval | szövegek mindenhol | **új:** `szotar.test.js` — tiltott szavak a felhasználói szövegekben (DOCX, séma, suffix, nyers kulcsok…), kivétellistával | 30 perces, segítség nélküli próba, öt feladat (lent) |
| **A6** | a `TERV-felulet-es-kimenet.md` 4. fejezete, változatlanul; + a képernyőkép-próba a repóba (D11) | `tools/` | — | — |

**A D4 próba protokollja** (`design:user-research`):

- **Kik:** egy ügyintéző (napi), egy HRBP, egy vezető (K2, ritka). A céges gépen, a saját fiókjukkal.
- **Öt feladat**, hangosan gondolkodva:
  1. irat egy dolgozónak;
  2. új dolgozó felvétele;
  3. egy ügy státuszának léptetése;
  4. a 90 napon belül lejárók megkeresése;
  5. egy elrontott adat javítása.

  A vezetőnél a 2–5. helyett: K2-döntés és helyettes kijelölése.
- **Mérés:** siker (igen / segítséggel / nem), idő, kattintás, az elakadás helye szó szerint.
- **Kész, ha** mindhárman segítség nélkül végigérnek (1.4). Az elakadás a hibalista.

## 7. Amit szándékosan nem csinálunk

- **Keretrendszer, build, npm a futásidőben, webfont, ikonkönyvtár.** A beágyazott SVG-készlet marad.
- **A B irány sínje és osztott nézete** (ha az A-t választod). A „Teendők” gondolata átjön.
- **Sötét mód, mobil- és érintésoptimalizálás, a nyomtatási kép újratervezése.**
- **A `docgen.js` újraírása.** Az egyszerű nézet külön modul; a szakértői nézet csak a közös
  komponenseket kapja meg.
- **Új jogosultsági rendszer.** Egy új jog (`records.delete`) kerül a meglévő rácsra.
- **Animáció a visszajelzésen túl.** Csak az ablak nyitása (≤ 180 ms) és az állapotsor animál;
  View Transition legfeljebb egy helyen.
- **Parancspaletta, sűrűség- és témaválasztó.**
- **Adatvédelmi szűkítés fájlszinten** (NTFS, kivonat): a `TERV-fiokok.md` 2. fázisa. Ez a terv
  csak a felületi szivárgást zárja be.
- **Teljes képernyőolvasós megfelelés.** A szerkezetet rendbe tesszük (`dialog`, `label`,
  élő régió), de NVDA-val nem tesztelünk.
- **Skill-telepítés jóváhagyás nélkül** (D10).
- **Automatikus ütközésfeloldás:** szerverterv (`TERV-belso-szerver.md`).

## 8. Döntések, amik rád várnak

| # | Kérdés | Javaslat |
|---|---|---|
| **D1** | Az egyszerű mód köre: mi tűnik el `ui.expert` nélkül? (A `TERV-felulet-es-kimenet.md`-ből nyitva) | A 4.1.5 táblázat: **a napi munka marad** (tömeges ügy, xlsx, oszlopok, nézetek); csak a rendszerbeállítás jellegű vezérlők tűnnek el. Az ügyintéző EH-elérhetősége marad |
| **D4** | Kik a próbázók? (nyitva) | Egy ügyintéző (napi használó), egy HRBP, egy **K2-vezető** (ritka használó — ők vannak a legtöbben); a 6. fejezet protokolljával |
| **D5** | Melyik irány? | **A — Ügyirat**, a B „Teendők” lista és „egy fő gomb a részletezőben” ötletével (2.4) |
| **D6** | A jogosultsági hibákat (A2a) javítsam-e rögtön, a felület-munkától függetlenül? | **Igen, elsőként.** Ezek hibák, nem ízlés: a HRBP írni tud ott, ahol nem szabadna (igazolva) |
| **D7** | Új jog: `records.delete` („Végleges törlés”). Ki kapja a seedben? | **Csak az admin.** A duplikált ügyet a létrehozás utáni Visszavonás fedi. Alternatíva: admin + ügyintéző, ha a gyakorlatban sok a törlés. Saját szint frissítéskor nem kapja meg (4.1.4) |
| **D8** | Visszavonás vagy megerősítés: a 3.3 listája rendben? | **Igen.** |
| **D9** | Alapbetű 13 → 14 px, sor ~39 → 32 px (A2c) | **Igen.** A nagyobb betű és a sűrűbb sor együtt 20%-kal több sort ad 1366×768-on |
| **D10** | Telepítsünk-e skillt? | **Most ne.** A mérce a 2.1 tiltólistájában él. Ha mégis: `emilkowalski/skills` (MIT, csak md), és a `.gitignore`-ba `!.claude/skills/` kivétel |
| **D11** | A képernyőkép- és akadálymentesség-próba kerüljön-e a repóba (A6)? | **Igen**, függőség nélkül: a rendszer-Chrome + a Node 24 beépített WebSocketje (CDP), `tools/ui-kepek.js`. Így minden szelet előtt és után összevethető a kép és az axe-szám |
| **D12** | A Dokumentumok húzható elrendezése (kártyák, oszlop-elválasztó) és az ablakok húzása szűnjön meg? | **Igen** (WCAG 2.5.7, és a szakértőn kívül senki nem használja); a mentett elrendezés figyelmen kívül marad |
| **D13** | Az Összesítő csak nyugtázandó vagy sürgős tételnél nyíljon magától (a `TERV-hosszabbitasi-dontesek.md` 3.9 módosítása)? | **Igen**; a többi tétel a csengő számában. A „Mind olvasott” nullázza a nem nyugtázandót |

*Korábban döntve (`TERV-felulet-es-kimenet.md` 7.): D2 — a PDF-készítés elrejtve marad; D3 — A1 + A2 + A4 kész.*

**Döntve 2026-12-02-án:** D5 = **A — Ügyirat**; D7 = **csak az admin**; D12 = **igen, a húzás
megszűnik**; D1, D4, D8, D9, D10 (nincs telepítés), D11, D13 = a javaslat szerint. A6-hoz: a CI
csak a Node-teszteket futtatja; az automatikus kilépés **15 perc** tétlenség után.

## 9. Megvalósítás — eltérések a tervtől

| Szelet | Verzió | Eltérés / megjegyzés |
|---|---|---|
| A2a | v10.122 | a dashboard teendő-sorai írási jog nélkül csak olvasható sorok; a „Másik adatmappa” normál állapotban `settings.schema` |
| A2b | v10.123 | az Esc és a natív zárás a hívó **saját Mégse-gombját** nyomja meg (felirat vagy `data-megse`) — így a 60+ ablak átírás nélkül igazodott; a toast popoverként a `<dialog>` fölé kerül |
| A2c | v10.124 | a régi tokennevek álnevek az új értékekre (a 204 használat nem változott); a csupa nagybetűs címkék is kikerültek |
| A2d | v10.125 | a hiányzó-feltétel logikája a `js/modules/docgen/egyszeru.js`-ben él (az A3 magja) |
| A3 | v10.126 | az egyszerű nézet **ugyanazt a `runGenerate`-et** használja, csak a felület új; a művelet-sáv `position: fixed`, mindkét módban |
| A3b | v10.127 | „Továbbiak” popover helyett **a fülsor maga görget** keskeny ablakban (ponytail; 911 px-en mind a 6 fül kifér, oldalgörgetés nincs) |
| A5a | v10.128 | a Teendők a meglévő blokkokat csoportosítja (Most / Később / Tájékoztató) + új „Határidő” blokk; View Transition nincs |
| A5b | v10.129 | „Csak a döntésre várók” szűrő nincs (a lista már az); a vezető döntése: dupla kattintás a soron |
| A5c | v10.130–131 | az új jog értesítése állapotsor-üzenet, nem Összesítő-tétel (annál jelenik meg, akinél a frissítés először betöltődik); „Új fiók…” ablak és kártyánkénti újrarajzolás **nem készült** |
| A5d | v10.132 | a lejárat-oszlop alapból látszik, de a már mentett saját oszlopkészlet felülírja; a HRBP írási útjának tesztje nem készült (a mentés a teljes mezőkészletet viszi — külön átgondolandó) |
| A5e | v10.133 | kilincses teszt (`szotar.test.js`); a D4 próba a céges gépen |
| A6 | v10.134–136 | SheetJS 0.20.3, CI, CSP (az 53 inline `onclick` kiváltva), hibajelentés, 15 perces kilépés, `tools/ui-kepek.js`, `docs/UTMUTATO.md`; innerHTML-átnézés: ~164 hely, valódi hiba nincs |

## Mellékletek

| Fájl | Tartalom |
|---|---|
| [ux-felulvizsgalat/leltar-dokumentumok.md](ux-felulvizsgalat/leltar-dokumentumok.md) | 74 elem, 11 ablak, 30 megfigyelés |
| [ux-felulvizsgalat/leltar-nyilvantartas-allapot.md](ux-felulvizsgalat/leltar-nyilvantartas-allapot.md) | 85 elem, szivárgás-vizsgálat, 37 megfigyelés |
| [ux-felulvizsgalat/leltar-ugyek.md](ux-felulvizsgalat/leltar-ugyek.md) | alnézetek, munkafolyamatok kattintásszáma, 40 megfigyelés |
| [ux-felulvizsgalat/leltar-hosszabbitas-beallitasok.md](ux-felulvizsgalat/leltar-hosszabbitas-beallitasok.md) | a jogrács leírása, szintenkénti nézet, 39 megfigyelés |
| [ux-felulvizsgalat/leltar-keret-kozos.md](ux-felulvizsgalat/leltar-keret-kozos.md) | belépés, fejléc, 63 ablak, 197 toast, tiltások, 40 megfigyelés |
| [ux-felulvizsgalat/leltar-css-designrendszer.md](ux-felulvizsgalat/leltar-css-designrendszer.md) | tokenek, nyers értékek, kontraszt (91 pár), komponens-duplikátumok |
| [ux-felulvizsgalat/skill-kutatas.md](ux-felulvizsgalat/skill-kutatas.md) | a hat skill részletei, összevont tiltólista |
| [ux-felulvizsgalat/kepek/](ux-felulvizsgalat/kepek/) | 27 kép (WebP); a teljes, ~210 képes sorozat csak a fejlesztőgépen van |
| [mockup/](mockup/) | a két irány statikus vázlata |
