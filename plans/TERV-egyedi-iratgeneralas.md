# TERV — Egyedi ügyek iratai az Ügyek listából (kijelölés + ügytípus-lista)

> Állapot: **megvalósítva, 2026-12-01** (a döntések a 2. fejezetben).
> Épít rá: `TERV-tomeges-ugyintezes.md` 4.3 (ügytípus-sablonok párbeszéd) és
> 4.4 (`generateFor`), `TERV-kimenet-es-ugyek.md` 3. (09_OIF_kerelmek, `celFor`).

## 1. A probléma

Egyedi (nem tömeges) ügyeknél az iratokhoz ma ez kell: Dokumentumok fül →
dolgozónként kikeresni → sablonokat kézzel összeválogatni → generálás. A
kérelmeknél nincs rögzített lista arról, mely mellékletek kellenek, és az
Ügyek listán nincs sor-kijelölés.

A sablon ↔ ügytípus hozzárendelés (`CaseTypes.templates`) már létezik, de csak
típusonként. A kiadás és a meghosszabbítás irata viszont engedélytípusonként
(vendégmunkás, Nemzeti Kártya, foglalkoztatási, EU Kék Kártya, családi) eltér.

## 2. Döntések (a felhasználó válaszai, 2026-12-01)

| Kérdés | Döntés |
|---|---|
| Belépő | **Mindkettő:** jelölőnégyzet az Ügyek lista soraiban + „Iratok a kijelöltekhez (N)” gomb, ÉS „Iratok elkészítése” gomb az ügy részletezőjében (egy ügyre). |
| A lista kulcsa | **Ügytípus + engedélytípus** a kiadásnál és a meghosszabbításnál (2 × 5 lista); a többi típus marad egy listával. |
| Megerősítés | **Összesítő ablak:** dolgozónként a sablonok előre bejelölve, helyben átjelölhetők, egy gomb generál. |

## 3. Architektúra — mi a meglévő, mi az új

**Nincs új adatfájl, nincs új tároló, nincs új generálómotor.**

| Igény | Meglévő | Új |
|---|---|---|
| Lista engedélytípusonként | `CaseTypes` típus-objektum, `docgen-config.json` `caseTypes` | `purposeTemplates: { <cél>: [sablon…] }` a típuson; `templatesFor(type, purpose)` |
| Beállítás | `BulkCase.openTemplates` („Ügytípus-sablonok…”) | a legördülő a típus × cél kombinációkat is kínálja |
| Generálás | `DocgenModule.generateFor` → `renderDocs` → `saveDocs` (`celFor`) | `sablonokDolgozonkent` opció: dolgozónként más sablonlista |
| Kijelölés | a Tömeges ügyek nézet kötegjelölése (minta) | `state.ugyJelolt` az Ügyek nézetben |
| Összesítő ablak | `showDialog`, a tömeges modul generálási lépése (minta) | új `js/modules/cases/case-docs.js` (`CaseDocs`) |

### 3.1 Öröklés (visszafelé kompatibilitás)

`templatesFor(type, purpose)`:
1. ha a típus célt kér, és az ügynek van célja, és ahhoz van **saját** lista
   (`purposeTemplates[cél]` tömb, akár üres) → az;
2. különben a típus alaplistája (`templates`).

A már mentett, típusonkénti listák így nem vesznek el, és amíg egy kombinációt
nem állítanak be, a típus listája érvényes. Az „Ügytípus-sablonok” párbeszéd
egy örökölt kombinációnál ezt kiírja; az első módosítás saját listát csinál
belőle; „Vissza az alaplistához” törli a saját listát.

### 3.2 Az összesítő ablak (`CaseDocs.open(caseIds)`)

- Dolgozónként egy sor (ha egy dolgozónak több kijelölt ügye van, a listák
  uniója): név, az ügy(ek) neve, a sablonok jelölőnégyzettel előre bejelölve,
  „+ sablon…” legördülő a listán kívüli sablonhoz.
- Figyelmeztetések soronként: nincs megadva az engedélytípus (az alaplista
  él); üres a lista; a listában van olyan sablon, ami nincs a sablonmappában
  (ez nem generálódik).
- Sablonmappa nélkül gomb az engedélyezésre (mint a tömeges modulban).
- Kimeneti mappa: ugyanaz, mint a Dokumentumok fülön és a tömeges modulban
  (`requestOutputDir`, a 09_OIF_kerelmek szabálya, `celFor`).
- „Iratok elkészítése (N fájl)” → `generateFor({ sablonokDolgozonkent })` →
  eredmény az ablakban (darabszám, hibák, „Hiányzó adatok naplója”).
- „Lista beállítása…” link → `BulkCase.openTemplates` az első ügy kulcsára;
  mentés után az ablak újranyílik ugyanazokkal az ügyekkel.
- Jog: `docgen.generate`.

### 3.3 Kijelölés az Ügyek listán

- Jelölőnégyzet-oszlop (csak `docgen.generate` joggal), fejlécben „mind a
  látható”. A jelölőnégyzet nem nyitja meg az ügyet.
- A kijelölés a **látható** listára szűkül minden rajzoláskor (ugyanúgy, mint a
  kötegjelölés): amit a szűrő elrejt, az nem generálódik észrevétlenül.
- Lábléc: „Iratok a kijelöltekhez (N)”.

## 4. Lépések és ellenőrzés

| # | Lépés | Ellenőrzés |
|---|---|---|
| 1 | `CaseTypes`: `purposeTemplates` normalizálás, `templatesFor`, `setTemplatesFor`, `templateLists` | új `test/case-docs.test.js`: öröklés, saját üres lista, mentés–visszatöltés túléli |
| 2 | `renderDocs` szűrő + `generateFor({ sablonokDolgozonkent })` | a Dokumentumok fül és a tömeges hívás változatlan (paraméter nélkül nincs szűrés); böngészős próba |
| 3 | `CaseDocs.terv` (tiszta függvény) | teszt: dolgozónkénti unió, több ügy egy dolgozónál, cél nélküli ügy, hiányzó sablon |
| 4 | `CaseDocs.open` ablak, `openTemplates` bővítése, Ügyek kijelölés + részletező gomb | headless Chrome a `tools/ui-proba.html`-en |
| 5 | `node test/run-all.js` zöld → SESSIONS.md → commit + push `main`-re | |

## 5. Amit szándékosan NEM csinálunk

- **Nincs „közös + eltérés” modell** (célonként csak plusz/mínusz) — a
  felhasználó a teljes, kombinációnkénti listát választotta.
- **Nem nyit köteget** (`batchId`) a kijelölésből: az ügyek egyediek maradnak.
- **Nincs PDF gomb** az ablakban: a fő út DOCX (TERV-felulet-es-kimenet.md A1);
  a PDF a Dokumentumok fül / tömeges modul szakértői lépése marad.
- A kijelölés nem mentődik (a szűrők sem).

## 7. Bővítés: a hosszabbítás változó adatai (2026-12-01, `v10.118`)

**Kérés:** a munkaviszony tervezett kezdete és vége, valamint a bruttó bér
hosszabbításonként változik; ne kelljen miattuk a dolgozó adatlapjára menni.

| Kérdés | Döntés |
|---|---|
| Hova íródik? | **A dolgozó adataiba** (`employment_start`, `employment_end`, `gross_salary`), a változásnaplóban `hosszabbitas` forrással. Így az iratok, az EH-panel és az export is az új értéket látja; a generálómotorhoz nem kell nyúlni. |
| Hol adható meg? | **Generálás előtt, az iratok összesítő ablakában**, meghosszabbítási ügynél: enélkül hibás irat nyomtatódna. |
| Előtöltés | A nyilvántartás mostani értéke, de **figyelmeztet, ha elavultnak tűnik**: a tervezett kezdet 180 napnál régebbi, vagy a tervezett vége elmúlt. |

**Működés:**
- A sorban „Munkaviszony és bér” blokk a három mezővel. Hiba (üres, rossz forma,
  a vége a kezdet előtt) → a generálás gombja tiltva, felirata
  „Hiányzó hosszabbítási adat (N dolgozó)”. Figyelmeztetés → „Ellenőriztem, ez a
  mostani adat” jelölő kell; a mező módosítása a megerősítést törli.
- A mezők változása csak az állapotsort frissíti, nem az egész ablakot (a Tab
  ne veszítse el a fókuszt).
- A generálás gombja ELŐBB menti a megváltozott értékeket (`EmployeeRepo.update`
  → `verifyStored`), és csak siker után generál. A bér szóköz nélkül tárolódik.
- Írási jog nélkül (`registry.write` + a `foglalkoztatas` csoport) a mezők csak
  olvashatók; hiányos adattal ilyenkor nem generálható.
- Csak a `CaseDocs` útján (Ügyek lista / részletező). A Dokumentumok fül és a
  tömeges modul nem kérdezi — ott nincs hosszabbítási ügy a kontextusban.

### 7.1 Pontosítás (2026-12-01, `v10.119`)

| Mező | Szabály |
|---|---|
| Tervezett kezdet | **Mindig az engedély lejáratát (`expiration_of_rp`) követő nap**, csak olvasható. Lejárat nélkül kézzel, figyelmeztető megjegyzéssel. A nyilvántartás régi értékét felülírja (a mentés naplózza). |
| Tervezett vége | Dátummező + **legördülő javaslat: +1…+4 év** a kezdettől, **az évforduló napja** (2027-01-01 → +1 év: 2028-01-01; a felhasználó döntése, `v10.120`). Szökőnap (02-29) nem szökőévben: a hónap utolsó napja, 02-28. |
| Bruttó bér | Ha van tárolt bér: **„Ugyanaz: 400 000 Ft” / „Módosult:”** választó, alapból „Ugyanaz” — érintés nélkül a tárolt érték marad (nem íródik, nincs naplóbejegyzés). „Módosult” → üres mezővel nem generál. Tárolt bér nélkül sima mező. |

A `terv` sorai `tarolt` (a nyilvántartás értékei) és `adat` (amivel az ablak
indul) mezőt kapnak; a mentés a kettő különbségét írja.

## 6. Kockázatok

- A `renderDocs` élő kód: a szűrő csak akkor hat, ha a paramétert megkapja.
- Böngészős viselkedés (mappaválasztó, engedély) csak az éles gépen
  ellenőrizhető → SESSIONS.md „Nyitott”.
