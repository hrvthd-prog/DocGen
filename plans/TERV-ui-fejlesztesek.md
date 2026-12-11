# UI-fejlesztések: globális kereső és személyközpont — terv

**Állapot:** **kész** `v10.198`–`v10.202`-ben (9. fejezet); a döntések a 7., az ellenőrzés a 8. fejezetben. Hátravan a céges próba. 2026-12-11, `v10.197`, `ux-felulvizsgalat` ág.
**Kiinduló kérés (a felhasználó):** „hasznos lenne egy globális kereső, amely minden oldalon helyet
kapna ugyanott, és így nem kell átmenni a dolgozói nyilvántartásra. Egy személy neve esetén fel
kellene dobnia a folyamatban lévő ügyét, meg az adatlapját, előzményeit stb.”

**Forrás:** a kód, és a próbakörnyezet (`_ux-audit/harness`) bejárása Kiss Anna (admin) fiókjával,
1536 px széles ablakban. A képek a `_ux-audit/kepek/bejaras/` alatt, készítőjük a `node kep-bejaras.js`.
Előzmények: [TERV-ux-d-asztali.md](TERV-ux-d-asztali.md) (keret, lista + akta) és
[ATNEZES-2026-12-10.md](ATNEZES-2026-12-10.md) (a 34 pont mind kész). Ez a terv az ezek után
megmaradt réseket gyűjti.

## 1. Mit találtam

| # | Megfigyelés | Hol |
|---|---|---|
| M1 | **Nincs nézeteken átívelő keresés.** A `/` a mostani nézet saját szűrőjébe ugrik (`app.js` 225). Egy dolgozó futó ügyéhez a mostani nézetből előbb át kell menni az Aktív dolgozók vagy a Minden ügy listába. | keret |
| M2 | **A kereső három helyen van, háromféle felirattal:** a lista fölött „Keresés: név, EH szám, iktatószám” (Teendők, Minden ügy), szintén ott „Keresés név vagy K2 szerint” (Hosszabbítások), az eszköztárban „Keresés” (Aktív dolgozók). | Ügyek, Hosszabbítások, Nyilvántartás |
| M3 | **A dolgozó neve csak az ügy aktájában link** (`akta-nev` → adatlap). A Hosszabbítások, az Ügyállás és az Átutalások aktájából nem vezet út a dolgozó adatlapjára vagy a futó ügyére. A Hosszabbítások aktájából a futó hosszabbítási ügy sem nyitható meg. | `hosszabbitas-view.js`, `allapot.js`, `transfers-view.js` |
| M4 | **Az adatlapról hiányzik a hosszabbítás állapota** (K2-döntés, sáv). Egy példa: Phạm Thu Trang engedélye 5 nap múlva lejár, a csempe szerint „nincs nyitott ügye”. Az adatlapról nem indítható ügy és nem készíthető irat. Az előzmények külön ablakban nyílnak. | `employee-summary.js` |
| M5 | **Az Aktív dolgozók táblában a lejárt engedély nem látszik.** Nguyễn Thị Hạnh engedélye 2026.11.11-én lejárt, mégis sima szövegként áll; a Hosszabbítások szerint „30 napja lejárt”. A név két oszlopban van. | `registry-view.js` |
| M6 | **Az Iratok-lap fő gombja külön sorba törik** 1536 px-en: az „Iratok elkészítése” a lábléc alá, a bal szélre csúszik, messze a „Bezárás”-tól (valószínűleg a hosszú „Hiányzik: …” szöveg tolja ki; a CSS-t még nem néztem). | `docgen.js` `lap()`, `.dialog-footer` |
| M7 | **A billentyűparancsok sehol nincsenek összegyűjtve.** Ilyenek: Alt+1…9, `/`, Ctrl+I, Ctrl+B, Ctrl+Enter, Esc. Csak a gombok súgójából derülnek ki. | keret |
| M8 | **Az Átutalások tételtáblájában az Azonosító oszlop csonkol**, például „EH26240”. | `transfers-view.js` |
| M9 | **Ugrás után nincs vissza.** Az adatlapról nyitott ügy, az értesítésből vagy a „Megnyitás” HUD-gombból nyitott köteg után a korábbi nézet és kijelölés elveszik. | keret |

## 2. A globális kereső (fő javaslat)

### 2.1 Hely és működés

- **Mindig ugyanott, az eszköztár jobb szélén**, az Iratok gomb előtt, minden nézetben. Ez az
  apple-design szokása is (a D irány alapja). Az oldalsáv teteje azért rossz, mert Ctrl+B-vel és
  keskeny ablakban eltűnik.
- Felirata: „Keresés mindenben”, mellette a `Ctrl+K` jelzés. **Ctrl+K** bárhonnan oda ugrik.
  Nyitott lap (`dialog[open]`) alatt nem, ahogy a többi parancs sem (`app.js` 199). A **`/`
  marad a nézet saját szűrője**: két külön dolog, egy a nézeten belüli szűrés, egy az ugrás
  máshová.
- A legördülő natív `popover` a mező alatt. Szerepe `combobox` + `listbox`, a nyilak lépnek, az
  Enter nyit, az Esc előbb a szöveget törli, aztán bezár.
- **Üres mezőnél a legutóbbiak:** az utolsó 5 megnyitott dolgozó vagy ügy
  (`Settings.setUser('kereso_legutobb', …)`). Ez a folytatást segíti: „akin az előbb dolgoztam”.

```
┌ Keresés mindenben: yilmaz                                   Ctrl+K ┐
│ DOLGOZÓK                                                           │
│ ▸ YM  Yılmaz Mehmet            40184 · török   TE lejár 2027.03.06. │
│        ↳ Hosszabbítás · Hiánypótlás            határidő N nap      │
│ ▸ ..  (további találat, ha van)                                    │
│ ÜGYEK — csak EH-szám / iktatószám találatnál                       │
│ UGRÁS — csak ha egy oldalsáv-elem neve egyezik                     │
└────────────────────────────────────────────────────────────────────┘
```

### 2.2 Találati csoportok

1. **Dolgozók.** Alapja a `EmployeeRepo.search` (szavanként, ékezetlenítve, minden mezőben és
   azonosítóban): így a „thi nguyen”, a „yilmaz”, a törzsszám és az útlevélszám is talál.
   - **Sorrend:** névkezdet, aztán törzsszám, aztán egyéb mező. A kilépettek a végére kerülnek,
     „kilépett” jelvénnyel.
   - Legfeljebb 6 sor, utána „N további → Aktív dolgozók, szűrve”.
   - Ha nem a név talált, a sor alatt kis betűvel a mező is ott áll, például „útlevélszám:
     P7100111”. Így látszik, miért jött a találat.
   - **Minden dolgozó alatt a futó ügyei külön alsorként** (`CaseRepo.forEmployee(id, {
     includeClosed: false })`): típus, állapot és határidő (`deadlineText`, `urgency` színnel).
     Legfeljebb 2 ügy, sürgősség szerint. Ha van döntésre váró hosszabbítási köre, az is egy alsor.
     A nyilak az alsorokon is lépnek, az Enter azt nyitja meg, amin a kijelölés áll. Így „a
     folyamatban lévő ügye” egy lépés, külön billentyű nélkül.
2. **Ügyek.** EH-szám, iktatószám, megjegyzés alapján (`CaseRepo.search`). Ide csak az kerül,
   ami nem jött már alsorként egy dolgozó alatt.
3. **Ugrás.** Az oldalsáv elemei név szerint (`DocgenKeret.lathatoNav`), például „lejáró”,
   „hossz”, „átut”. Ezt a már látható lista adja, új jogkapu nem kell.

### 2.3 Mit nyit meg

| Kijelölt sor | Cél | Meglévő hívás |
|---|---|---|
| dolgozó | **adatlap = személyközpont** (3. fejezet) | `EmployeeSummary.open(id)` |
| futó ügy alsora, ügytalálat | az ügy aktája a Minden ügy listában | `CasesModule.megnyit(id)` |
| hosszabbítási alsor | Hosszabbítások, a dolgozó aktájával | új, kicsi: `HosszabbitasModule.nyit(empId)` |
| ugrás | az oldalsáv eleme | `navValt(id)` |

### 2.4 Jogok (A2a: nincs szivárgás)

- **Dolgozó:** csak ha `Auth.ownsEmployee(emp)`. Ez ugyanaz a kapocs, amit a `registry.read.own`
  is használ.
- **Ügy (csoport és alsor):** csak `cases.read` mellett.
- **Hosszabbítási alsor:** csak ha `Hosszabbitas.lathato(fiok, emp)`.
- **Ugrás:** csak a látható oldalsáv-elemek.
- **Az első körben** csak annál a szintnél jelenik meg a mező, amelynek van `registry.read`
  joga (admin, ügyintéző, HRBP). A vezetői változat (a találat az Ügyállásra visz) a G5 szelet,
  döntés kell róla (7/4).
- A „Megnézem úgy” nézetben a mező a megnézett szint jogaival keres. Ezt az `Auth.can` most is
  így adja.

### 2.5 Kattintások: most → cél

| Feladat (egy másik nézetből indulva) | Most | Cél (billentyűvel / egérrel) |
|---|---|---|
| Egy dolgozó futó ügye | 3–4 + gépelés (lista → mező → sor → ügy) | Ctrl+K, gépelés, ↓, Enter / 2 kattintás |
| Egy dolgozó adatlapja | 3 + gépelés (Aktív dolgozók → mező → dupla katt.) | Ctrl+K, gépelés, Enter / 2 kattintás |
| A dolgozó előzményei | az adatlap + „Előzmények” = 4 + gépelés | az adatlap része (3.) / 2 kattintás |
| K2-állapot egy dolgozónál | 2–3 + gépelés (Hosszabbítások → mező → sor) | az adatlap csempéje / 2 kattintás |
| Ügy EH-szám alapján | 3 + gépelés (Minden ügy → mező; a szűrő miatt esetleg „Mind”) | Ctrl+K, szám, Enter / 2 kattintás |

## 3. Az adatlap mint személyközpont

Nem lesz új nézet: a meglévő `EmployeeSummary` ablak bővül, mert már most is ez a dolgozó
„otthona” (fejléc, csempék, kártyák, ügyek). Ezt kell rajta módosítani:

1. **Csempék:** a „Nyitott ügy” mellé egy **Hosszabbítás** csempe kerül. Tartalma a K2-döntés és
   a sáv (`Hosszabbitas.allapot(emp)`), vagy „döntésre vár · sáv”. Kattintásra a Hosszabbítások
   nyílik ennél a dolgozónál. Csak `Hosszabbitas.lathato` mellett jelenik meg.
2. **A futó ügyek feljebb kerülnek**, közvetlenül a csempék alá (ma a kártyák után, az alján
   vannak). A lezártak egy összecsukott „Lezárt ügyek (N)” sorba kerülnek.
3. **Az előzmények az ablak részei lesznek:** az utolsó 5 változás (`EmployeeHistory`
   bejegyzései), és egy „Mind…” gomb, amely a mostani teljes ablakot nyitja.
4. **Műveletek a fejlécben,** jogkapuval: **Új ügy…** (`cases.write`; ügytípus a lejáratból
   előjelölve, mint a Lejáró engedélyeknél), **Iratok…** (`DocgenModule.lap([id])`), Szerkesztés.
   Ha az engedély 90 napon belül lejár, és nincs nyitott hosszabbítási ügy, a „Nyitott ügy” csempe
   ezt mondja: „Hosszabbítás indítása…”. Ez az M4 példájára válasz.

## 4. Kisebb fejlesztések

| # | Mit | Miért (1. fejezet) | Méret |
|---|---|---|---|
| U1 | **A dolgozó neve mindenhol link az adatlapra** (az `akta-nev` mintájára): a Hosszabbítások aktája, az Ügyállás aktája, az Átutalások tételsora. A Hosszabbítások aktájában a futó hosszabbítási ügy is link legyen (`CasesModule.megnyit`). | M3 | kicsi |
| U2 | **Egy hely, egy felirat a nézet szűrőjének:** a lista fölött, a felirat „Szűrés: …” (mit szűr). Az Aktív dolgozók szűrője az eszköztárból a tábla fölé költözik, az eszköztár jobb széle így a globális keresőé. | M2, 2.1 | kicsi |
| U3 | **Lejárt vagy lejáró engedély jelzése a dolgozói táblában:** a sor színe (a `client-picker` `rowClass`-a már tudja), vagy egy „Engedély” állapotoszlop („lejárt”, „N nap”). A küszöb ugyanaz a 90 nap, mint az adatlapon (`HAMAROSAN`). | M5 | kicsi |
| U4 | **Az Iratok-lap lábléce:** a fő gomb jobbra, a „Bezárás” mellé; a hiányüzenet balra, és szükség esetén ez törjön, ne a gomb. | M6 | apró |
| U5 | **Billentyűparancs-súgó:** a `?` (vagy a fiókmenü egy pontja) egy lapot nyit a parancsok listájával. A lista a `keydown`-kezelő mellett él, egy helyen. | M7 | kicsi |
| U6 | **Az Átutalások Azonosító oszlopa:** a teljes érték a súgóban, és szélesebb oszlop. | M8 | apró |
| U7 | **„‹ Vissza” ugrás után** (Alt+←): az előző oldalsáv-elem és kijelölés. **Csak akkor**, ha a G-szeletek próbája után még hiányzik: a kereső és az adatlap-linkek a legtöbb oda-vissza utat kiváltják. | M9 | közepes |

## 5. Szeletek

Minden szeletnél: `node test/run-all.js` zöld; a próbakörnyezetben a `kep-bejaras.js` előtte és
utána lefut; egy commit szeletenként; bejegyzés a SESSIONS-ba.

| # | Szelet | Elfogadás |
|---|---|---|
| **G1** | **Kereső-mag** (tiszta logika a `keret.js`-ben, DOM nélkül): `keresTalalatok(q, { emps, cases, can, owns, nav })` → a csoportok, a sorrend, az alsorok és a „miért talált” mező. | `keret.test.js`: „yilmaz” → Yılmaz; „thi nguyen” szórend; törzsszám; EH-szám → ügy; `owns` hamis → nincs a listában; `cases.read` nélkül nincs ügy és alsor; a kilépett a végén |
| **G2** | **Mező + legördülő** az eszköztárban, Ctrl+K, nyilak, Enter, Esc, legutóbbiak; a célok a 2.3 szerint. Az **U2** ezzel együtt megy (a dolgozói szűrő átköltözik). | a próbán minden nézetből: Ctrl+K → „pham” → Enter → Phạm Thu Trang adatlapja; ↓ az alsorra → Enter → az ügy aktája; ügyintézői nézetben (`valtNezet`) ugyanez; 911 px-en a mező összecsukva ikon, és nincs vízszintes görgetés |
| **G3** | **Személyközpont** (3. fejezet) + **U1** (név-linkek). | a próbán a Hosszabbítás csempe K2-döntéssel és anélkül; „Hosszabbítás indítása…” egy lejáró, ügy nélküli dolgozónál; a beágyazott előzmények; a Hosszabbítások, az Ügyállás és az Átutalások nevéről az adatlap nyílik |
| **G4** | **Apróságok:** U3, U4, U5, U6. | képpel a próbán |
| G5 | *(döntés után)* vezetői változat: a találat az Ügyállásra visz, csak a saját dolgozókkal. | vezető és „Megnézem úgy” próba; idegen dolgozó nem jelenik meg |

**Céges próba** (a SESSIONS „Nyitott” pontjába): Ctrl+K a céges Chrome-ban (nem veszi-e el a
böngésző vagy egy bővítmény); a keresés sebessége a valódi létszámmal.

## 6. Kockázatok

- **Sebesség:** a `search` minden leütésre minden mezőt ékezetlenít. A próba 62 dolgozójával ez
  elhanyagolható; a valódi létszámmal a céges próba dönt. ~80 ms-os késleltetés elég, index csak
  akkor kell, ha ott lassú.
- **Ctrl+K:** a Chrome-ban az oldal elveheti (`preventDefault`), a címsor keresése Ctrl+E-n
  marad. Ha a céges gépen ütközik, a tartalék a `Ctrl+Shift+F`.
- **Két kereső egy eszköztárban:** az U2 nélkül az Aktív dolgozóknál két mező állna egymás
  mellett. Ezért megy az U2 a G2-vel együtt.
- **A tesztek és a harness DOM-azonosítói:** a dolgozói szűrő áthelyezése érinti a
  `registry`-teszteket és a `_ux-audit/harness` szkriptjeit. A G2-ben ezeket is frissíteni kell.

## 7. Döntések (a felhasználó, 2026-12-11)

1. **Hely:** az eszköztár jobb széle.
2. **Enter egy dolgozón:** az adatlap; a futó ügy az alsoron.
3. **Kilépettek:** a találatok végén, jelvénnyel.
4. **Vezetők:** igen, a G5 is most készül.
5. **U7 (Vissza):** most készül, nem a próba után.

## 8. Ellenőrzés a kódon (2026-12-11, a döntések után)

A terv állításait a kódon egyenként ellenőriztem; ezek stimmelnek. A tesztek kiinduláskor zöldek.
Ezekben pontosít a megvalósítás (ahol eltér, ez az irányadó):

1. **U1, Átutalások:** kimarad. A tételsor neve szerkeszthető mező (`transfers-view.js`
   `sorHtml`), így nem lehet link; a dolgozót a globális kereső hozza.
2. **U1, Ügyállás:** a név csak annak link, aki a Nyilvántartást látja (`registry.read`). A
   vezető nem nyithatja meg az adatlapot, mert az minden mezőt mutat (A2a).
3. **3/4. pont:** a műveletek az adatlap **láblécébe** kerülnek (ott vannak most is a gombjai),
   nem a fejlécbe: Iratok…, Új ügy…, Szerkesztés, Bezárás. Az „Előzmények” gomb helyett az ablakban
   egy szakasz áll, a végén „Minden változás…”.
4. **„Hosszabbítás indítása…”:** ugyanaz a hívás, mint a Lejáró engedélyek „Új ügy…”-e
   (`CaseForm.open({ employeeId, type: 'rp_hosszabbitas' })`). Feltétele: `cases.write`, aktív
   dolgozó, nincs „nem hosszabbítjuk” jelölés, nincs nyitott hosszabbítási ügy, és az engedély 90
   napon belül lejár. Nem a „Nyitott ügy” csempén, hanem a lábléc „Új ügy…” gombjának
   felirataként jelenik meg (a csempén egy másik futó ügy is állhat). A „Nyitott ügy” csempe az
   ügy aktáját nyitja.
5. **Hosszabbítási alsor a keresőben:** csak a döntésre váró kör, mert ez a teendő. A meghozott
   döntés az adatlap csempéjén látszik.
6. **Legutóbbiak:** a keresőből megnyitott dolgozók és ügyek. A felirat ezért „Legutóbb
   keresett”, mert máshonnan nyitott elemet nem rögzít.
7. **G5, vezető:** a dolgozók köre a `Auth.ownsEmployee`, kilépettek nélkül (mint az Ügyállásban).
   A dolgozó és az ügy alsora is az Ügyállást nyitja, a sorral kijelölve
   (`AllapotModule.nyit`). Ügy-csoport (EH-szám) és adatlap nincs.
8. **U7, Vissza:** egy hely = az oldalsáv eleme, és ha ügyre ugrottunk, az előző ügy. Rögzül az
   oldalsáv-váltás (bármi okozza) és a `CasesModule.megnyit` ügyváltása. **Határa:** a
   Hosszabbítások és az Ügyállás listáján belüli kijelölésváltás nem rögzül, és a Vissza az
   adatlap-ablakot nem nyitja újra (az akta nevére kattintva ez egy lépés). Az **Alt+←**-t mindig
   el kell fogni, különben a böngésző visszalép, és elhagyja az appot.
9. **U3:** az oszlop címkéje a sémából jön (átírható), ezért a lejárat cellájának színét egy
   futásidőben írt CSS-szabály adja (`td[data-col="…"]`); a sor a `rowClass`-ból kapja az
   osztályt. **U4:** az ok megvan, a `.ilap .dg-actionbar { flex-wrap: wrap }` és a fő gomb
   `margin-left: 0`-ja.

## 9. Megvalósítás (2026-12-11)

| Szelet | Verzió | Böngészős ellenőrzés (`_ux-audit/harness`, a próbaadatokon) |
|---|---|---|
| terv + G1 | `v10.198` | — (`keret.test.js`, 6 új teszt) |
| G2, G5, U2 | `v10.199` | `verify-kereso.js` — 23 pont: admin, ügyintéző, vezető, 911 px |
| G3, U1 | `v10.200` | `verify-adatlap.js` — 14 pont |
| G4 (U3–U6) | `v10.201` | `verify-g4.js` — 5 pont |
| U7 | `v10.202` | `verify-vissza.js` — 9 pont |

Eltérés a fentiektől:
- **U6:** a 12 karakteres oszlop az iktatószámhoz („106-2-1025/2026-T”) kevés volt, ezért 19 lett.
- **U7:** a `megnyit` csak akkor jegyez fel előző ügyet, ha az Ügyek fül látszott. Másképp a háttérben
  kijelölt ügyre vitt volna vissza (a böngészős ellenőrzés fogta meg).

**Céges próba** (a SESSIONS „Nyitott” pontjában is):
- a Ctrl+K a céges Chrome-ban;
- a keresés sebessége a valódi létszámmal;
- az Alt+← nem lapoz el.