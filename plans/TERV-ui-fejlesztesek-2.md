# UI-fejlesztések, 2. kör — terv

**Állapot:** **kész** `v10.204`–`v10.208`-ban (8. fejezet); a döntések a 6., az ellenőrzés a 7. fejezetben. Hátravan a céges próba. 2026-12-11, `v10.203`, `ux-felulvizsgalat` ág.
**Kiinduló kérés (a felhasználó):** „Keress UI fejlesztési lehetőségeket a DocGen repóban, vedd őket
egy tervbe.”

**Forrás:** a próbakörnyezet (`_ux-audit/harness`) bejárása Kiss Anna (admin) fiókjával, két
ablakméretben: 1536×760 és 1093×479 (1366 px, 125%). Az új szkript, a `bejaras2.js` minden
oldalsáv-elemet és a fő ablakokat végigjárja, nézetenként:
- képet készít (`_ux-audit/kepek/bejaras2/`);
- lefuttatja az axe-ot (WCAG 2.2 AA);
- saját mérést végez: csonkolt szöveg súgó nélkül, 24 px alatti célterület, vízszintes görgetés.

A célzott méréseket a `meres2.js` végzi. JS-hiba nincs, vízszintes görgetés egyik nézetben sincs.
Előzmény: [TERV-ui-fejlesztesek.md](TERV-ui-fejlesztesek.md) (G1–G5, U1–U7, mind kész). Ez a terv
az azóta is megmaradt réseket gyűjti. Az ott már eldöntött dolgokat nem nyitja újra. Ilyenek:
- a dátum a beviteli mezőkben ISO marad (átnézés 22.);
- a fejléc tördelése szándékos (`client-picker.css`);
- a gombsorrend: a fő művelet, aztán a Mégse.

## 1. Mit találtam

| # | Megfigyelés | Hol | Mérés |
|---|---|---|---|
| H1 | **A nyugtázandó értesítés nem nyugtázható.** Az Értesítések ablakban a „Tudomásul vettem” gomb kicsúszik az ablakból: a hosszú szöveg kitolja. | `hosszabbitas.css` 66: `.hs-tetel .dash-row { flex: 1 }`, a `min-width: 0` hiányzik | a gomb jobb széle 1364 px, az ablaké 1248 px |
| M1 | **A dolgozói tábla „Hosszabbítás” oszlopa mást mond, mint az adatlap.** Az oszlop csak a régi „nem hosszabbítjuk” jelzőt mutatja (`registry-view.js` 454). Phạm Thu Trang sora üres, az adatlapja csempéje szerint „Döntésre vár · Már nem adható be”. A K2-döntés a táblából sehol nem látszik, és szűrni sem lehet rá. | Aktív dolgozók, Lejáró engedélyek | a próbán 41 dolgozó vár döntésre, az oszlop mind a 41-nél üres |
| M2 | **Az ügylisták második sora levágja a figyelmeztetést.** A „EH, ikt. hiányzik”, az „N teendő” és a „típus?” a sor végére kerül (`cases-view.js` `ugySorok`). A csonkolás pont ezt vágja le, és súgó sincs (`app.js` `listaSorokHtml`). | Minden ügy, típuslisták, Ügyállás, Hosszabbítások, Tömeges | 1536 px-en 6, 1093 px-en is 6 csonkolt sor a Minden ügyben; az Ügyállásban 10 |
| M3 | **A Kilépettek nézet kontrasztja nem elég:** minden sor `opacity: .55` és dőlt. A nézetben eleve csak kilépett van, így a halványítás semmit nem különböztet meg. | `registry.css` 27 | axe color-contrast ×20 |
| M4 | **A kijelölt oldalsáv-elem számlálója kontraszthibás** (`.nav-i .c` a `--c-accent-soft` háttéren). Ugyanígy a kereső kijelölt sorának monogramja. | `keret.css` 32 | axe color-contrast ×1 nézetenként |
| M5 | **Új ügy: a dolgozót egy natív legördülőből kell kiválasztani,** minden aktív dolgozóval, ábécérendben. A gépeléses ugrás csak a név elejére talál, és csak ékezetpontosan: a „pham” nem találja a „Phạm”-ot, és törzsszámra sem keres. Az Iratok lap „Kinek?” mezője ezt már tudja (`input` + `datalist` + `DocgenEgyszeru.keres`). | `case-form.js` 48 | — |
| M6 | **Teendők: a tömeges ügy tagjai külön sorok, jel nélkül.** A próbán a „Lejárt határidő” csoport 5 sorából 4 ugyanaz a szálláshely-köteg. A Minden ügy sora ezt „· tömeges” jellel mutatja, a Teendők sora nem (`cases-dashboard.js` `teendoLista`, `al: tip(c)`). | Teendők | 4/5 sor |
| M7 | **„Lejárt · < 0 nap”** a Hosszabbítások csoportfejlécében: a „< 0 nap” zaj. | `hosszabbitas-view.js` 109 | — |

Kimaradt, mert apró, vagy mert a mostani viselkedés szándékos:
- Az Átutalások tételtáblája (1049 px) a 900 px-es aktában vízszintesen görget, a Közlemény levágva.
  A tábla `overflow-x: auto`, így olvasható.
- A tömeges akta „5” avatarja.

## 2. Javaslatok

### 2.1 H1 — a nyugtázó gomb (hiba)

A `.hs-tetel .dash-row` kap egy `min-width: 0`-t. A szöveg így a saját dobozában csonkol (ez ma is
így van: `…`), és a gomb az ablakon belül marad. A csonkolt értesítés teljes szövege a sor
`title`-jébe kerül.

### 2.2 M1 — a „Hosszabbítás” oszlop = az adatlap csempéje

Egy forrás: a csempe szövegét adó logika a `HosszabbitasModule`-ba költözik (`allapotCimke(emp)` →
`{ ertek, meta, tonus } | null`). Ezt használja a csempe (`employee-summary.js`) és a tábla
(`registry-view.js` `tableRow`). Az oszlop értéke (kategória, szűrhető):

| Állapot | Oszlop |
|---|---|
| `emp.noRenewal` | „nem hosszabbítjuk” (a mai érték, változatlan) |
| a K2 döntött: igen | „hosszabbít” |
| a K2 döntött: nem (az átvétel még nincs meg) | „nem hosszabbít” |
| döntésre vár (van sáv) | „döntésre vár” |
| még nincs döntési időszakban | üres |

**Jogkapu:** ugyanaz, mint a csempénél: a `HosszabbitasModule.allapotFor`, vagyis a
`Hosszabbitas.lathato(fiok, emp)`. Akinek nincs joga, annál marad a mai érték.
**Sebesség:** a Hosszabbítások lista ma is minden dolgozóra ezt hívja, új költség nincs.

### 2.3 M2 — a figyelmeztetés elöl, a teljes szöveg súgóban

- Az `ugySorok` a jeleket (hiányzó azonosító, teendő, „típus?”) a sor **elejére** teszi:
  „**EH, ikt. hiányzik** · Szálláshelyváltozás bejelentése · Benyújtva”. A „tömeges” jel a végén
  marad, mert az csak tájékoztat.
- A közös `listaSorokHtml` a `.s` sor szövegét (HTML nélkül) `title`-be teszi. Így a csonkolt sor
  minden listában olvasható: Ügyek, Teendők, Ügyállás, Hosszabbítások, Tömeges ügyek.

### 2.4 M3, M4 — kontraszt

- `.rg-exited td { color: var(--c-label-2); font-style: italic; }`, az `opacity` nélkül. A
  `--c-label-2` kontrasztja 5,6:1. A dőlt betű marad a kilépett jeleként, az Aktív listában is.
- `.nav-i[aria-current="page"] .c { color: var(--c-label); }`. A kereső kijelölt monogramja
  ugyanígy.

### 2.5 M5 — kereshető dolgozó az Új ügy ablakban *(döntés: 6/1)*

A `<select id="cf-emp">` helyére ugyanaz a minta kerül, mint az Iratok „Kinek?” mezőjében:
- `<input list>` + `<datalist>`, az elemek alakja „Név (törzsszám)”;
- a feloldást a `DocgenEgyszeru.keres` végzi: ékezet nélkül, szórendtől függetlenül, törzsszámra
  is;
- egy találat → az a dolgozó; nulla vagy több → a mező alatti hibasor (`cf-emp-hiba`): „Nincs
  ilyen dolgozó.” / „N dolgozó illik rá — írd be a törzsszámát is.”

Ha a dolgozó adott (`employeeId`: az adatlapról, a Lejáró engedélyekből), a mező ki van töltve.
Szerkesztésnél a mező csak olvasható, mint ma. Az elv („a program semmit nem tölt ki magától”)
nem sérül.

### 2.6 M6 — tömeges ügy a Teendőkben *(döntés: 6/2)*

**Javaslat:** a sor második sorába kerüljön „· tömeges (N)”, ahogy a Minden ügyben. Az összevonás
egy sorrá azért rosszabb, mert a köteg tagjai más-más lépésnél tarthatnak (a próbán Akter Shirin
„Benyújtva”, a többi „Előkészítés”). A Teendők sora pedig egy teendő, nem egy köteg.

### 2.7 M7 — a „Lejárt” csoportfejléc

A `savTart().lejart` üres lesz, és a fejléc „Lejárt” marad, a „· < 0 nap” nélkül.

## 3. Szeletek

Minden szeletnél: a `node test/run-all.js` zöld, és a `bejaras2.js` előtte és utána is lefut.
Szeletenként egy commit.

| # | Szelet | Elfogadás |
|---|---|---|
| **F1** | H1, M3, M4, M7 (CSS és felirat) | `meres2.js`: a nyugtázó gomb az ablakon belül van, és kattintható; axe: a Kilépettek és az oldalsáv color-contrast hibái 0-ra mennek |
| **F2** | M2 | a Minden ügy csonkolt sorainál `title` van; az „EH, ikt. hiányzik” 1093 px-en is látszik a sor elején |
| **F3** | M1 | `test`: az `allapotCimke` a négy állapotra; a próbán Phạm Thu Trang sora „döntésre vár”, a szűrő kategóriái között ott a „döntésre vár”; vezetői nézetben a tábla nem látszik (változatlan) |
| **F4** | M5 *(ha igen)* | a próbán: Új ügy → „pham” → Phạm Thu Trang → Ügy megnyitása → az ügy az ő nevén nyílik; „nguyen” → hibasor (több találat); az adatlapról nyitva ki van töltve |
| **F5** | M6 *(a döntés szerint)* | a próbán a Teendők szálláshely-sorai „· tömeges (5)” jellel |

## 4. Kockázatok

- **F3, a szűrők:** a tábla mentett szűrője (`storageKey`) a „Hosszabbítás” oszlopra eddig csak
  a „nem hosszabbítjuk”-ot ismerte. Az új kategóriák mellett a régi szűrő továbbra is működik,
  mert az érték változatlan.
- **F3, az export:** a tábla exportja „ahogy a képernyőn”, így az új oszlopérték az exportba is
  bekerül. Ez szándékos.
- **F4:** a `harness/verify-a5a.js` a `#cf-emp`-et `select`-ként kezeli, ezért frissíteni kell.
  A `datalist` legördülője a céges Chrome-ban más lehet (céges próba).
- **F2:** a `title` csak egérrel ad súgót. A képernyőolvasó a sor teljes szövegét eddig is
  felolvasta (`role="option"`).

## 5. Céges próba (a SESSIONS „Nyitott” pontjába)

- egy valódi nyugtázandó értesítés: Tudomásul vettem;
- Aktív dolgozók: a Hosszabbítás oszlop szűrője;
- Új ügy: a dolgozó keresése a valódi létszámmal *(ha F4)*.

## 6. Döntések

A felhasználó döntései (2026-12-11):
1. **Új ügy, dolgozó:** kereshető mező, az Iratok „Kinek?” mintájára (F4 készül).
2. **Teendők, tömeges:** jel a sorban, „· tömeges (N)” (F5 készül; nincs összevonás).
3. **„Hosszabbítás” oszlop:** a döntés röviden, sáv nélkül (2.2 táblázata szerint).

## 7. Ellenőrzés a kódon (2026-12-11, a döntések után)

A terv állításait a kódon egyenként ellenőriztem. A tesztek kiinduláskor zöldek. Ezekben pontosít
a megvalósítás (ahol eltér, ez az irányadó):

1. **H1:** a `.dash-row__main` már csonkol (`min-width: 0`, `…`); csak a `.hs-tetel .dash-row`-ról
   hiányzik a `min-width: 0`. A `title` a sor gombjára kerül.
2. **M4, a kereső:** a kijelölt sor (`.gk-sor[aria-selected="true"]`) háttere akcentszínű, a
   monogramé `--c-fill-2`, a betűje sötét. A kijelölt sorban a monogram fehér hátteret és
   akcentszínű betűt kap.
3. **M7:** a „· < 0 nap” a csoportfejléc összefűzéséből jön (`hosszabbitas-view.js` 174). Üres
   tartománynál a „· … nap” rész elmarad.
4. **F2:** minden `listaSorokHtml`-hívó `s`-e escape-elt (Ügyek, Ügyállás, Átutalások,
   Hosszabbítások, Beállítások). A címkék lehántása után így biztonságos `title`. Üres `s`-nél nincs
   `title`.
5. **F3, egyszerűbben a tervnél:** nem a teljes csempe-logika költözik, csak az érték szava, a
   `HosszabbitasModule.dontesCimke(a)` → „Hosszabbít” | „Nem hosszabbít” | „Döntésre vár” | ''. Ezt
   használja a csempe és az oszlop is; az oszlop kisbetűvel, a „nem hosszabbítjuk” mellé. A
   kilépettnél az oszlop a mai értéket kapja: a döntésre várók listája is csak aktív dolgozót ad
   (`dontesreVar` → `aktivDolgozok`).
6. **F4:** a feloldás szabálya ma a `docgen.js`-ben él (pontos névegyezés, több találat, nincs
   találat). Kiemelem a `DocgenEgyszeru.egyDolgozo(sorok, q)` → `{ id } | { hiba }` függvénybe, és
   mindkét hely ezt használja, a mai hibaszövegekkel. Az Új ügy mezője gépelés közben csendben
   old fel (a benyújtási ablak előnézete így frissül), a hibát a mentés mondja ki. A kilépett
   dolgozóra nyitott Új ügy esetét megnéztem: egyik „Új ügy…” gomb sem jelenik meg kilépettnél
   (`employee-summary.js` 59, `registry-view.js` 629), így ez nem kérdés.
7. **F5:** a jel a `teendoLista` `tip()`-jébe kerül, így minden ügysorban megjelenik (lejárt és
   sürgős, ütközés, utólagos teendő, csúszás). Alakja ugyanaz, mint az akta alcíméé: „tömeges (5
   dolgozó)” (`cases-view.js` 448). A `cases-dashboard.test.js` az `al`-ra `includes`-szal vizsgál,
   a toldalék nem töri.

## 8. Megvalósítás (2026-12-11)

| Szelet | Verzió | Böngészős ellenőrzés (`_ux-audit/harness/verify-f.js`, a próbaadatokon) |
|---|---|---|
| terv + F1 | `v10.204` | 7 pont: a nyugtázó gomb az ablakon belül, kattintható; a Kilépettek, az oldalsáv és a kereső kontraszthibája 0; „Lejárt” |
| F2 | `v10.205` | 4 pont, 1536 és 1093 px-en: 13/13 csonkolt sornak súgó; a hiányjelzés elöl, levágás nélkül |
| F3 | `v10.206` | 8 pont: az oszlop négy értéke = az adatlap csempéje (négy dolgozóval); ügyintéző látja, a vezetőnek nincs táblája |
| F4 | `v10.207` | 8 pont: „pham” → Phạm Thu Trang; „an” → hibasor; törzsszám; előtöltés; 59/59 a listában; szerkesztésnél tiltva; az Iratok „Kinek?” mezője is |
| F5 | `v10.208` | 2 pont: „· tömeges (5 dolgozó)” a köteg tagjainál, a többi sor jel nélkül |

A `bejaras2.js` utána (1536 px, 21 nézet): **az axe egyik nézetben sem talál hibát** (előtte: a Kilépettek
×20, az oldalsáv ×1 három nézetben, a kereső ×2). JS-hiba nincs, csak az ismert favicon-404.

Eltérés a fentiektől:
- **F3:** a `dontesCimke` háromágú függvény egy DOM-modulban, amelyet egyik Node-teszt sem tölt be. A
  tervezett Node-teszt helyett a böngészős ellenőrzés hasonlítja össze a cellát a csempével.
- **F4:** a `verify-a5a.js`-hez nem kellett nyúlni, mert csak kiírja a `#cf-emp` értékét (üresen is
  üres). Mellékes javítás: egy kilépett dolgozó ügyének szerkesztésekor a tiltott legördülő az első
  aktív dolgozó nevét mutatta, mert a kilépett nem volt a listában. A mező most a saját nevét mutatja.
- **F5:** a jel alakja „tömeges (N dolgozó)”, ahogy az akta alcíme (a 2.6 „tömeges (N)”-je helyett).
