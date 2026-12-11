# Session-napló és folytonossági protokoll

> **Mire jó ez a fájl?** Hogy egy AI-asszisztens (Claude Code) vagy bárki más
> **bármikor folytatni tudjon egy korábbi munkamenetet** anélkül, hogy a
> kontextust nulláról kellene újra felderíteni. Ez a fájl a projekt „rövid távú
> memóriája": mi történt, miért, mi a következő lépés.

---

## A rendszer

Három rétegből áll, és mindegyik a repóban van (verziózva, gépfüggetlen):

| Réteg | Fájl | Szerep |
|---|---|---|
| **Belépő** | `CLAUDE.md` | Minden session elején ez töltődik be először. Ide-mutat: „olvasd el a SESSIONS.md-t". |
| **Napló** | `SESSIONS.md` (ez a fájl) | Fordított időrendű bejegyzések: mit csináltunk, mi maradt hátra. |
| **Terv** | `TERV*.md` | A *miért* — a döntések tartós indoklása. Ritkán változik. |

Az AI-asszisztens gépi memóriája (ha van) ettől **független** és nem a repóban
él; a repó-oldali igazság mindig ez a három réteg.

## Protokoll — session ELEJÉN

1. Olvasd el a `CLAUDE.md`-t (automatikusan betöltődik).
2. Olvasd el a `SESSIONS.md` legfelső 1–2 bejegyzését → ez a friss állapot.
3. Ha a feladat egy adott területet érint, olvasd a hozzá tartozó `TERV*.md`-t.
4. Futtasd a teszteket kiindulási alapként: `node test/run-all.js`.

## Protokoll — session VÉGÉN

Szúrj be **egy új bejegyzést a napló tetejére** (legfrissebb elöl) az alábbi
sablonnal. Röviden, de úgy, hogy a *következő* session ebből folytatni tudjon.

```markdown
## YYYY-MM-DD — <rövid cím>

**Cél:** mit kértek / mi volt a feladat.
**Változás:** mit csináltunk (fájlok, `v<verzió>`).
**Miért / döntés:** a nem magától értetődő döntések és okuk.
**Tesztek:** mi fut, mi az eredmény.
**Utólag, az első éles használat után:** a bal sáv összecsukható lett
(`‹`/`›` gomb a részletező fejlécsávjában, **Alt+L**, az állapot
`Settings: cases_side_collapsed`-ben őrződik). Két ok:
- **A 780 px-es töréspont elkapta a dokkolt nézetet.** 1920×1080-on fele-fele
  ~960 *eszköz*pixel, de **125%-os Windows-skálázással ~756 CSS pixel** — a
  sáv a tartalom FÖLÉ csúszott, és elvette a magasság 45%-át. A töréspont
  600 px-re szűkült. (A TERV 6.6 K1 pontja a DPI-t kockázatként említette —
  a töréspontra viszont nem gondoltunk.)
- 300 px-es sáv mellett a panel 756 px-en 456 px; csukva **756 px** (+66%).
A sáv `display: none`-t kap, nem `width: 0`-t: így a Tab-láncból is kiesik,
és az EH-panelen a Tab továbbra is a másolás útját járja.

**Nyitott / következő:** mi maradt hátra, mire figyeljen a következő session.
```

**Elvek:**
- A tetejére kerül az új bejegyzés (fordított időrend).
- A **verziószám** köti a naplót a git-történethez — mindig írd bele. Nem a
  commit-hasht: az a saját commitjába nem írható bele (körkörös), ezért a régi
  bejegyzésekben ott maradt a „még nincs commitolva". A verzió viszont a
  commit-számból ELŐRE kiszámolható (`git rev-list --count HEAD` + 1), és a
  `post-commit` hook `v<verzió>` néven tagelt commitra mutat.
- Ne írd át a régi bejegyzéseket utólag „simára"; a tévedés is tanulság.
- Egy bejegyzés legyen tömör (nem jegyzőkönyv) — a *folytathatóság* a cél.

---

# Napló

## 2026-12-11 (4) — UI-fejlesztések, 2. kör: mért bejárás, F1–F5 (`ux-felulvizsgalat` ág)

**Cél:** a felhasználó kérte: keressek UI fejlesztési lehetőségeket, vegyem őket egy tervbe. A
kérdéseimre adott válaszai után a terv ellenőrzése a kódon, aztán a megvalósítás. Merge nincs.

**Változás** (öt commit, és a napló, terv `v10.209`-ben; pusholva; a részletek a `plans/TERV-ui-fejlesztesek-2.md` 8. fejezetében):
- `v10.204` — a terv, és az F1:
  - **Értesítések:** a „Tudomásul vettem” gomb kicsúszott az ablakból, így a nyugtázandó tételt nem
    lehetett nyugtázni. Az ok egy hiányzó `min-width: 0` volt;
  - kontraszt: a Kilépettek sorai, a kijelölt oldalsáv-elem számlálója, a kereső monogramja;
  - „Lejárt · < 0 nap” → „Lejárt”;
- `v10.205` — F2: az ügysorban az „EH, ikt. hiányzik” a második sor elejére került. Minden lista
  csonkolt második sora súgót kap (`listaSorokHtml`);
- `v10.206` — F3: a dolgozói tábla „Hosszabbítás” oszlopa a K2-döntést mutatja: hosszabbít / nem
  hosszabbít / döntésre vár. Ugyanez a szó áll az adatlap csempéjén (`HosszabbitasModule.dontesCimke`);
- `v10.207` — F4: az Új ügy ablakban a dolgozó kereshető: ékezet nélkül, szórendtől függetlenül,
  törzsszámra is. A feloldás szabálya a `DocgenEgyszeru.egyDolgozo`-ba került, az Iratok „Kinek?”
  mezője is ezt használja;
- `v10.208` — F5: a Teendőkben a tömeges ügy tagjai „· tömeges (N dolgozó)” jelet kapnak.

**Miért / döntés:**
- A felmérés mért adatokra épül. Az új `_ux-audit/harness/bejaras2.js` minden oldalsáv-elemen és a fő
  ablakokon végigmegy, két méretben (1536, 1093 px): kép, axe (WCAG 2.2 AA), csonkolás, célterület. A
  hibát a `meres2.js` erősítette meg.
- A felhasználó döntései (a terv 6. fejezete): kereshető mező; a tömeges sorok jelet kapnak, de nem
  vonódnak össze, mert a köteg tagjai más-más lépésnél tarthatnak; a K2-oszlop sáv nélkül, mert a
  sürgősséget a lejárat színe már mutatja.
- A már eldöntött dolgokat nem nyitottam újra: az ISO beviteli dátumot, a fejléc tördelését és a
  gombsorrendet.
- F3: a jogkapu (a fül láthatósága is) az `allapotFor`-ba költözött, így a csempe és az oszlop
  ugyanazt használja. Kilépettnél az oszlop a régi értéket kapja.

**Tesztek:** a `node test/run-all.js` minden szelet után zöld. A `docgen-egyszeru.test.js` +1 teszt
(`egyDolgozo`). A `verify-f.js` 29 pontja mind jó (szeletenként a terv 8. fejezetében). A
`bejaras2.js` utána egyik nézetben sem talál axe-hibát. JS-hiba nincs, csak az ismert favicon-404.

**Nyitott / következő:**
0. Merge a `main`-be a céges próba után, a felhasználó szavára (az előző bejegyzésekkel együtt).
1. Céges próba:
   - egy valódi nyugtázandó értesítés → Tudomásul vettem (az ablakon belül van-e, és lefut-e);
   - Aktív dolgozók → a „Hosszabbítás” oszlop szűrője: „döntésre vár”, „hosszabbít” stb.;
   - Új ügy → a dolgozó neve ékezet nélkül vagy a törzsszáma → a datalist legördülője a céges
     Chrome-ban, és a sebessége a valódi létszámmal.
2. A korábbi céges próbapontok: az előző bejegyzés (2026-12-11 (3)) „Nyitott” pontjai.

## 2026-12-11 (3) — Globális kereső (Ctrl+K), személyközpont, Vissza (`ux-felulvizsgalat` ág)

**Cél:** a felhasználó kérte: gyűjtsem össze a UI fejlesztési lehetőségeit egy tervbe. Példája: egy
globális kereső mindenhol ugyanott, amely egy személy nevére a futó ügyét, adatlapját és előzményeit
adja. A döntései után: a terv ellenőrzése a kódon, aztán a megvalósítás. Merge nincs.

**Változás** (öt commit, és a napló, terv, útmutató `v10.203`-ban; pusholva; a részletek a `plans/TERV-ui-fejlesztesek.md` 9. fejezetében):
- `v10.198` — a terv (9 megfigyelés, kereső, személyközpont, U1–U7, döntések, ellenőrzés), és a G1:
  `DocgenKeret.keresoRangsor` / `keresoMiert` / `keresoUgras`, tesztekkel;
- `v10.199` — a kereső az eszköztár jobb szélén (`Kereso` az `app.js`-ben):
  - Ctrl+K, a dolgozó alatt alsorként a futó ügyei és a döntésre váró hosszabbítás;
  - ügyek EH szám / iktatószám szerint, ugrás az oldalsáv elemeire, legutóbb keresettek;
  - vezetőnek csak a saját dolgozói, a találat az Ügyállást nyitja (`AllapotModule.nyit`);
  - a listák szűrője egységesen „Szűrés: …”, a dolgozói szűrő a tábla fölé került (U2);
- `v10.200` — az adatlap személyközpont:
  - Hosszabbítás (K2) csempe (`HosszabbitasModule.allapotFor` / `nyit`);
  - a futó ügyek a csempék alatt, a lezártak összecsukva, az utolsó 5 változás az ablakban
    (`EmployeeHistory.utolsoHtml`);
  - a láblécben Iratok… és Új ügy… (lejáró engedélynél, ügy nélkül: Hosszabbítás indítása…);
  - a Hosszabbítások és az Ügyállás aktájában a név link, csak a Nyilvántartást látónak (U1);
- `v10.201` — lejárati színek a dolgozói táblában (U3), az Iratok-lap lábléce (U4), `?` =
  billentyűparancsok (U5), az Átutalások azonosító-oszlopa (U6);
- `v10.202` — Vissza: gomb és Alt+← (U7); az Alt+←/→ mindig elkapva.

A `docs/UTMUTATO.md` új 7. pontja a kereső; a Billentyűk táblázat bővült.

**Miért / döntés:**
- A felhasználó döntései (a terv 7. fejezete): eszköztár jobb széle; Enter = adatlap, az ügy az
  alsoron; kilépettek a végén, jelvénnyel; a vezetői változat és a Vissza is most.
- Nincs új nézet: a kereső a meglévő `EmployeeRepo.search` / `CaseRepo` / `Auth.ownsEmployee` /
  `EmployeeSummary` / `CasesModule.megnyit` hívásokra épül.
- A `/` marad a nézet saját szűrője, az új kereső a Ctrl+K.
- Az ellenőrzés kilenc ponton pontosított, például: az Átutalások neve szerkeszthető mező, ezért ott
  nincs link; a vezető nem nyithat adatlapot (A2a). Lásd a terv 8. fejezetét.
- A Vissza határa szándékos (ponytail-megjegyzés az `app.js`-ben). A Hosszabbítások és az Ügyállás
  listáján belüli kijelölésváltás nem rögzül, és az adatlap-ablak nem nyílik újra.

**Tesztek:** a `node test/run-all.js` minden szelet után zöld; `keret.test.js` +6. A próbakörnyezetben,
új szkriptekkel a `_ux-audit/harness` alatt:

| Szkript | Pont |
|---|---|
| `verify-kereso.js` | 23 |
| `verify-adatlap.js` | 14 |
| `verify-g4.js` | 5 |
| `verify-vissza.js` | 9 |

Mind jó. A `proba-ellenor.js` öt szinttel hibátlanul lefut, csak az ismert favicon-404 jelenik meg. A
böngészős ellenőrzés egy valódi hibát fogott meg: a Vissza a háttérben kijelölt ügyre vitt. Javítva
a `v10.202`-ben.

**Nyitott / következő:**
0. Merge a `main`-be a céges próba után, a felhasználó szavára.
1. Céges próba, a kereső:
   - Ctrl+K bárhonnan → „név” → Enter → adatlap; ↓ az ügy alsorára → Enter → az ügy aktája;
   - a keresés sebessége a valódi létszámmal;
   - egy ablak nyitva → Alt+← → az app a helyén marad;
   - vezetői fiókkal: csak a saját dolgozók, a találat az Ügyállást nyitja.
2. A korábbi céges próbapontok: a (4) és az (5) bejegyzésé.

## 2026-12-11 (2) — A napra bontás is helyi idő szerint (`ux-felulvizsgalat` ág)

**Cél:** az előző bejegyzés 2. nyitott pontja, a felhasználó kérésére. Merge nincs.

**Változás** (`v10.197`, pusholva): új `CaseTypes.helyiNap()`, amely az UTC-időbélyeg napját helyi idő
szerint adja; a sima dátum változatlan marad. Ezt használja:
- az ügy idővonala:
  - a történés napja, ha nincs megadva;
  - a rögzítés napja;
  - az „utólag rögzítve” jelzés, amely eddig éjfél után a rögzítés napján is bekapcsolt;
- a Hosszabbítás: a friss értesítések és a lezárt körök 30 napos szűrése;
- a lezárt kör határa, ha nincs záró bejegyzés: a zárónap vége helyi idő szerint, UTC-időbélyegként.
  Eddig hajnali 1-ig a következő nap eseményei is a lezárt körbe kerültek.

Két Hosszabbítás-értesítésben („a K2 jóváhagyta (…)”, „átvétel: … (…)”) a döntés napja magyar alakú lett.

**Miért / döntés:**
- Átnéztem minden `slice(0, 10)`-et. A felhasználó által megadott napot vágók maradtak (`closedAt`,
  `openedAt`, `occurredAt`, helyettesítés, lejárat), ezek helyi napok.
- A `toISOString().slice(0, 10)` mind az öt helyen tiszta UTC-dátumszámítás (`Date.UTC`,
  `T00:00:00Z`), az jó.
- A körhatár-javítás csak olyan lezárt ügynél számít, amelynek nincs záró bejegyzése (pl. régi vagy kézzel
  javított adat). Külön teszt erre nincs.

**Tesztek:** a `node test/run-all.js` zöld. Új teszt: `helyiNap` és az „utólag rögzítve” éjfél után; ezen
a gépen (CET) a régi kóddal elbukna. A próbakörnyezetben:
- minden nézet rajzol;
- az „utólag rögzítve” jelzések száma változatlan (46/46; a próbaadat reggel készül);
- a konzol tiszta.

A próbaadatot visszaállítottam.

**Nyitott / következő:**
0. Merge a `main`-be a céges próba után, a felhasználó szavára.
1. Céges próbapontok: a (4) és az (5) bejegyzésé.

## 2026-12-11 — A két kis rés javítva; a 22. pont maradékai (`ux-felulvizsgalat` ág)

**Cél:** az (5) bejegyzés 2. nyitott pontja, a felhasználó kérésére: az UTC-ben mutatott időpontok és
az ı/đ/ł a „Kinek” keresőben. Merge nincs.

**Változás** (két commit, pusholva):
- `v10.194` — időpontok és a dátumformátum:
  - a tárolt eseményidő (UTC, `toISOString`) helyi időben jelenik meg. A `CaseTypes.huDatum` a „…Z”
    időbélyeget helyi időre váltja, percre; ha csak a nap kell: `huDatum(x).slice(0, 11)`;
  - érintett: a Hosszabbítás naplója (lista és táblázat), aktája és döntéslistája; az átutalás
    naplója; a Beállítások jogosultsági naplója (eddig ISO, másodperccel); az ügy idővonala; a
    döntések dátuma;
  - a 22. pont kimaradt helyei: a Hosszabbítás táblázatainak „Lejárat” oszlopa, az „Ügy állása”, két
    értesítés, a „K2 nélkül” lista, a dolgozói űrlapon az azonosító érvényessége;
  - toldalék előtt a nap pontja elmarad („2028.11.30-ig”), ahogy a `cases-view` egyik helye eddig is
    írta;
  - a döntéslista dátumáról a `v10.191` óta lemaradt a záró pont: javítva.
- `v10.195` — az Iratok egyszerű keresője (`DocgenEgyszeru.keres`) a nyilvántartás ékezetlenítőjét
  használja (`EmployeeRepo.keresoForma`): a „yilmaz” megtalálja „Yılmaz Mehmet”-et.

**Miért / döntés:**
- A közös táblázat (`vendor/client-picker.js`) nem formáz és nem ismer fel dátumot (csak szám,
  kategória, szöveg). Ezért a sorok értéke lett magyar alakú. Az „ÉÉÉÉ.HH.NN.” ugyanúgy időrendben
  rendeződik, és az export „ahogy a képernyőn”.
- A `korHatarok` mesterséges `…T23:59:59.999Z` időbélyege csak a körhatárok összehasonlítására kell,
  sehol nem jelenik meg, így a helyi átváltás nem érinti.
- A napra bontó **logika** UTC-napot használ: a `case-repo` „utólag rögzítve” jelzése
  (`occurredAt !== String(e.at).slice(0, 10)`), a `hosszabbitas.js` `friss` szűrője és napi csoportja.
  Éjfél és hajnali 1 (nyáron 2) között rögzített eseménynél ez eltérhet a kijelzett naptól. Nem
  javítottam: több logikai hely és tárolt adat, külön kör.

**Tesztek:** a `node test/run-all.js` zöld. Új teszt: UTC → helyi idő, a gép időzónájától független
elvárással; ı/đ/ł. A próbakörnyezetben:
- a Hosszabbítás három nézete és aktája, az átutalás napló-ablaka, a jogosultsági napló, a dolgozói
  űrlap, a „Kinek” ügyintézői nézetben. A nyers 05:56Z mindenhol 06:56-ként látszik;
- teljes bejárás: ISO csak a köteg-azonosítóban és a banki közleményben maradt.

A konzol hibamentes; a próbaadatot visszaállítottam.

**Nyitott / következő:**
0. Merge a `main`-be a céges próba után, a felhasználó szavára.
1. Céges próbapontok: az (5) és a (4) bejegyzésé.
2. Ismert kis rés: a napra bontó logika UTC-napja (lásd fent).

## 2026-12-10 (5) — A három döntéses pont (22., 23., 31.) is kész (`ux-felulvizsgalat` ág)

**Cél:** a (4) bejegyzés 1. nyitott pontja. A felhasználó döntött a 22., 23. és 31. pontról
(`plans/ATNEZES-2026-12-10.md` „Döntések”). Merge nincs.

**Változás** (két commit, pusholva):
- `v10.191` — 22. és 23.:
  - egy dátumformátum a felületen: „2026.11.10.”, időponttal „2026.11.10. 14:30” (`CaseTypes.huDatum`).
    A tárolt adat, a beviteli mezők és az xlsx-export ISO marad;
  - szándékosan maradt: a köteg-azonosító („2026-12-10/3”) és a banki közlemény;
  - az Átutalások jelvénye a ki nem fizetett kötegeket számolja, súgó: „N köteg nincs kifizetve
    (M tétel)”. A jelvény-súgó már nem csak lejártnál jelenik meg;
  - Ügyállás: 0 napnál „ma”.
- `v10.192` — 31.: ha a generált iratok közül bármelyik már ott van a célmappában, mentés előtt egy
  kérdés az egész körre: Felülírom / Új néven („(2)” utótag, `FsService.szabadNev`) / Mégse (az Esc is).
  Mégsénél semmi sem mentődik. A célmappa-választás a kérdés elé került, iratonként egyszer.

**Miért / döntés:**
- 31.: csak a generált iratokra (`saveDocs`) vonatkozik. A dolgozónak mentés, az egyesítés, a PDF-lánc
  és az átutalási PDF kérdés nélkül ír, mint eddig.
- „Új néven”-nél a `g.name` is átíródik, így a `docgen-generalas.json` és a PDF-lánc az új nevet látja.
- A dolgozói mappa választóján az Esc a „Kihagyás” gombot nyomja meg (`MEGSE_RE`), tehát nem akad el.

**Tesztek:** a `node test/run-all.js` zöld (új: `huDatum`, `szabadNev`). A próbakörnyezetben:
- minden nézet dátumbejárása: ISO csak az azonosítóban és a közleményben maradt;
- a jelvény és a súgó;
- a felülírás-kérdés OPFS-mappán, mind a négy úton: első mentés kérdés nélkül; Új néven → „(2)”;
  Mégse és Esc → semmi; Felülírom.

A próbaadatot és az OPFS-t visszaállítottam.

**Nyitott / következő:**
0. Merge a `main`-be a céges próba után, a felhasználó szavára.
1. Céges próbapontok: a (4) bejegyzés 2. pontja, és:
   - **Felülírás-kérdés valódi mappán:** újragenerálás egy már meglévő irattal. Látszik-e a „(2)”-es
     irat a PDF Műhelyben.
2. Ismert kis rések:
   - a Hosszabbítás naplójának ideje és az átutalás története UTC-ben mutatja az órát (régi);
   - a `DocgenEgyszeru.keres` ékezetlenítője nem ismeri az ı/đ/ł betűket (a (4)-ből).

## 2026-12-10 (4) — Az átnézés 31 pontja javítva (`ux-felulvizsgalat` ág)

**Cél:** a (3) bejegyzés 2. nyitott pontja: az átnézés javítása a merge előtt, a felhasználó döntései
szerint (1–21., 24–34.; `plans/ATNEZES-2026-12-10.md` „Döntések”). Merge nincs.

**Változás** (nyolc commit, mind pusholva):
- `v10.182` — Hosszabbítás: a K2 félkész döntése túléli az újrarajzolást (`piszkozat`); napszövegek
  („ma jár le”, „N napja lejárt”); a „soon” szín a beállított sávhatárból jön (1., 11., 16., 24., 34.).
- `v10.183` — Keresés: ékezet- és sorrendfüggetlen, több szóra is (`EmployeeRepo.keresoForma`, ı/đ/ł/ø/ß
  is); Ügyek, Hosszabbítás, Ügyállás (2.). **A commit üzenete tévesen a `v10.182`-é** (a commit egy
  közben elbukott üzenetírással futott párhuzamosan). A tartalom helyes; a történetet nem írtam át.
- `v10.184` — Teendők: új „Engedélyezés utáni teendő” csoport (minden nyitott teendő, a lejárt piros). A
  hatósági csúszás csak „A hatóság csúszik” csoportban van; a „Lejárt határidő” csempe és a `summary()`
  csak a mi határidőnket számolja. Az ismétlődő sorazonosító utótagot kap (3., 21., 28., 33.).
- `v10.185` — Iratok: a lap (Ctrl+I) is újrarajzol; a mappa-visszaállítás bannerei; a Kinek mezőben
  Enterre névrokonoknál kérdez; dátumfelirat; „dolgozó” a szövegekben (4., 5., 12., 13., 14., 32.).
- `v10.186` — Nyilvántartás, átutalás, tömeges ügy (6., 7., 8., 10., 15., 26., 30.):
  - a hibás mező összecsukott szakasza kinyílik;
  - a köteg sorszáma a legnagyobb aznapi + 1;
  - akinek az adata nem mentődött el, annak nem készül irat;
  - „Szálláshely · Benyújtva”;
  - az üres azonosító üzenete;
  - aria-labelek.
- `v10.187` — Helyi dátum az UTC helyett; éjfél után 1–2 óráig eddig a tegnapi nap volt a „ma” (9.).
- `v10.188` — Keret (17.–20., 25., 26.):
  - a menü a saját gombjára bezárul;
  - Ctrl+B;
  - az oldalsáv `inert` és `aria-expanded`;
  - nézetváltás után a Beállítások is újrarajzol;
  - újrarajzoláskor marad a görgetés, a szakasz, a fókusz és a mentetlen szótár;
  - `fokuszJegy` (`app.js`): fókusz-visszaállítás újrarajzolás után.
- `v10.189` — Apróságok (27., 29., 33., 34.):
  - az EH ablakfigyelője egyszer kötődik;
  - a „nem hosszabbítjuk” `registry.write` jogot kér;
  - halott CSS törölve;
  - a fázis neve „záródik”;
  - „0 nap” helyett „ma”;
  - a 38 kódbeli „…" záró idézőjele „…” lett.

**Miért / döntés:**
- 33. pont, eltérés: a `surgetoAblak`, az `ugyekSzama` és a `vanTeendo` maradt. 19 tesztállítás rögzíti,
  hogy a korai fázis és a tájékoztató blokk nem teendő. Ez szabály, nem halott kód.
- 34. pont: a `siess` fázis neve mindenhol „záródik” lett. A „Sürgős” ütközött az Ügyek „Sürgős — 14 napon
  belül” szűrőjével. A megjegyzésekben lévő 154 „…" maradt.

**Tesztek:** a `node test/run-all.js` minden commit előtt zöld. Minden lépést a próbakörnyezetben is
ellenőriztem: a menüt valódi kattintással, a többit szkripttel. A konzol hibamentes; a próbaadatot a végén
visszaállítottam.

**Nyitott / következő:**
0. Merge a `main`-be a céges próba után, a felhasználó szavára.
1. Döntés kell: 22. (egy dátumformátum), 23. (az Átutalások jelvénye), 31. (újragenerálásnál a felülírás).
2. Céges próbapontok, élő adattal:
   - **Teendők, „Engedélyezés utáni teendő”:** a régi, már engedélyezett kérelmeknek minden teendője
     nyitott. Ellenőrizni kell, nem árasztják-e el a listát; ha igen, határnap kell.
   - **Iratok, egyszerű nézet (32.):** induláskor rögtön látszanak-e a visszaállított mappák. A
     próbakörnyezetben ez nem tesztelhető.
   - **Hosszabbítás (1.):** a félkész K2-döntés valódi ablakváltás után is megmarad-e.
   - **Ctrl+B:** működik-e magyar billentyűzeten.
   - **Névrokonok:** a Kinek mezőben Enterre kérdez-e.
3. Ismert kis rés: a `DocgenEgyszeru.keres` saját ékezetlenítője nem ismeri az ı/đ/ł betűket.

## 2026-12-10 (3) — A jelvény súgója javítva; kód- és UI-átnézés (`ux-felulvizsgalat` ág)

**Cél:** a felhasználó két dolgot kért: javítsam a (2) bejegyzés 2. nyitott pontját, és keressek további
javítandókat kód- és UI-szinten. Merge továbbra sincs, a céges próba még nem ért véget.

**Változás:**
- **`v10.179` — az oldalsáv-jelvény súgója:** most azt mondja, amit a szám valóban számol: „47 teendő,
  ebből 11 lejárt”, illetve „41 dolgozó vár döntésre, ebből 3 engedélye már lejárt”. Hely: `app.js`
  `navSzam` → `cim`, `hosszabbitas-view.js` `varDb`.
- **`v10.180` — az átnézés listája:** `plans/ATNEZES-2026-12-10.md`, 34 pont rangsorolva, mindegyiknél a
  hely, a kiváltó helyzet és a javítás iránya. Ez a commit kódot nem változtat.
  - Módszer: három átnéző területenként, a felület bejárása a próbakörnyezetben, a súlyosabb állítások
    egyenkénti ellenőrzése.
  - A legsúlyosabb: ablakváltáskor elvész a K2 félkész döntése (1.), ékezetérzékeny keresés (2.), és az
    engedélyezés utáni teendők, köztük egy lejárt munkaviszony-bejelentés, hiányoznak a Teendők listáról
    (3.).

**Miért:** a merge előtt látsszon, mi javítandó még. A 3. csoport pontjai a felhasználó döntésére várnak.

**Tesztek:** a `node test/run-all.js` zöld. A próbakörnyezetben mindkét jelvény súgója a fenti szöveget
mutatja. A füstpróba (`proba-ellenor.js`) mind az öt szinttel lefutott JS-hiba nélkül; egyedül a
favicon-404 jelent meg.

**Nyitott / következő:**
0. Merge a `main`-be a céges próba után, a felhasználó szavára.
1. A (2) bejegyzés céges próbapontjai érvényesek.
2. Az átnézés pontjainak javítása a merge előtt. A felhasználó döntött: minden pont javítandó, a 4. csoport
   is. A döntések részletei a lista „Döntések” szakaszában vannak. A 22. és a 23. ponthoz még döntés kell.

## 2026-12-10 (2) — A 2026-12-09-i döntések megvalósítva (`ux-felulvizsgalat` ág)

**Cél:** a 2026-12-09 (4) bejegyzés 1., 2. és 4. döntése, és a Teendők „Mai teendő” csempéje a TERV V6
szerint. A felhasználó: a V6-összesítőkhöz most nincs több megjegyzése; merge még nincs, a céges próbát
nem tudta végigvinni.
**Változás:**
- **`v10.175` — hosszabbítási adat (2. döntés):** a nem kötelező sor adata is mentődik, ha kitöltik és rendben
  van (`case-docs.js` `mentendo`). Kitöltve: eltér a nyitáskori értéktől (`kezdo`); a lejáratból számolt
  kezdet magában nem kitöltés, így nem íródik be észrevétlenül. Rendben: a `hosszEllenoriz` hibátlan, a
  gyanús megerősítve, mint a kötelező sornál. Hibás adatnál a generálás megy, az adat kimarad, és felugró
  üzenet nevezi meg a dolgozót. Az állapotsor a kitöltött nem kötelező sornál is mutatja a hibát.
- **`v10.176` — ékezet nélküli új dolgozói mappa (1. döntés):** kód nem kellett hozzá, a `v10.171` óta így van.
  A `celFor` (`docgen.js`) a `DocxService.fileSafe`-fel tisztított nevet adja a `celmappa`-nak, a `fileSafe`
  pedig a `v10.171` óta az ékezetet is leveszi. A 2026-12-09 (3) bejegyzés „Nem változott: a dolgozói mappa
  neve” mondata tehát téves volt. Most csak megjegyzés került a `celFor`-ba, hogy ez szándékos.
  Mellékhatás: a „Melyik dolgozói mappába?” kérdés is ékezet nélkül írja a nevet („Hova kerüljön Demir Ayse
  irata?”).
- **`v10.177` — külön ügytípus: munkaviszony meg nem kezdése (4. döntés):** `munkaviszony_meg_nem_kezdes`, a
  Bejelentések közt („Munkaviszony meg nem kezdésének bejelentése”, oldalsávon „Meg nem kezdés”). A megszűnés
  szabályai: 5 nap tájékoztató határidő a kezdő naptól („Munkaviszony meg nem kezdése”), nincs iktatószám, két
  kimenetel. Az 5 nap a megszűnéséből jön, jogszabállyal nincs megerősítve. EH: a megszűnés űrlapja
  (`MEG_NEM_KEZDES_ROWS`), csak a dátumsor megjegyzése más. Mappa: a típus sablonjai is a
  `03_Bejelentesek\01_Munkaviszony_megszunes`-be (`celmappa.szabaly` + `celFor`). Saját sablonjai az
  Ügytípus-sablonokban rendelhetők hozzá; a seedben üres. A kilépésnél felajánlott ügy marad a megszűnés.
- **`v10.178` — „Mai teendő” csempe a TERV V6 szerint:** a lejárt és a ma lejáró határidő (`sz.lejart` + a
  „ma” oszlop), nem az összes teendő; a próbaadatokon 6 a korábbi 47 helyett. A lista fejléce („N tétel,
  M lejárt”) maradt: a lista piros sorait számolja, a lejárt engedélyt, a hatósági csúszást és az ütközést is,
  ezért nagyobb, mint a „Lejárt határidő” csempe.

**Tesztek:** `node test/run-all.js` zöld (case-docs +3, cases +1, eh-forms +1, celmappa +1). Böngészőben (próbakörnyezet, `09_OIF_kerelmek`):
kitöltve elmentette (Demir Ayşe: kezdet 2027-03-16, vége 2028-03-16); hibás bérnél nem, üzenettel
(Çelik Emre), a nyilvántartás változatlan. Új mappa: a kérdésben „Új mappa: 01_Hosszabbitasok\2027.03\Demir
Ayse”, ezt választva így jött létre (a meglévő „Ayşe Demir” mellett, hasonlóként felajánlva), benne
„Demir Ayse TAJ-igenylolap (NYT.53).pdf”. Meg nem kezdés: az „Új ügy” listájában a megszűnés után, a kezdő
nap felirata jó; az ügy határideje a kezdő nap +5; az oldalsávon „Meg nem kezdés 1”; az EH-lap a megszűnésé,
jogcímválasztó nélkül; a típushoz rendelt sablon („Munkáltatói igazolás”, csak memóriában) kérdés nélkül a
`03_Bejelentesek\01_Munkaviszony_megszunes`-be került; az Ügytípus-sablonok ablakban választható. „Mai
teendő”: 6 (6 lejárt, 0 ma lejáró); egy ma lejáró ügy felvétele után 7, a „ma” oszlopban 1.

**Nyitott / következő:**
0. Merge a `main`-be a céges próba után, a felhasználó szavára.
1. Céges gépen, ebből a bejegyzésből: a meg nem kezdés saját sablonjainak hozzárendelése (Ügytípus-sablonok),
   és egy generálás vele; egy nem kötelező hosszabbítási adat kitöltése → a nyilvántartásban megvan; egy új
   dolgozói mappa ékezet nélkül jön létre. A korábbi próbapontok (2026-12-09 (3), 2026-12-10 ITI) állnak.
2. Feltűnt, nem javítva: az oldalsáv számjelvényének címe („48 lejárt határidejű ügy”, `app.js` 120. sor) az
   összes tételt lejártnak mondja, ha van köztük lejárt.

## 2026-12-10 — ITI-adatlap: szkenből vektoros nyomtatvány + PDF-sablon (`ux-felulvizsgalat` ág)

**Cél:** a felhasználónak csak egy nyomtatott, majd szkennelt példánya volt az ITI-adatlapról
(„Adatlap az Ideiglenes Tartózkodásra Jogosító Igazolás kiadásához/cseréjéhez”). Kérte: nézzen ki
úgy, mint az eredeti vektoros PDF, és legyen belőle DocGen PDF-sablon a megfelelő jelölőkkel.
**Változás (`v10.174`):** új `pdf-sablonok/ITI-adatlap.pdf` (24 mező); `test/form-pdf.test.js` +1
körbe-teszt (Milan-adatokkal: értékek, 24 kirajzolt szöveg, kilógás nincs); README-bekezdés.
**Hogyan:** a 300 dpi-s szken ferde ÉS nyírt volt (vízszintes ~1,13°, függőleges ~0,45°), ezért
affin korrekció, utána vonal- és tintamérés → reportlab-rajz Times New Romannal (beágyazva, részhalmaz).
Léptéke 1:1 (a cím 16 pt-ra jön ki pontosan); a mérés újra lefuttatva a saját renderen: minden
szövegsor ≤ ~1 pt eltérésen belül. A mezőket PyMuPDF teszi rá (név = jelölő, DA 10 pt). A generátor
és a mérőszkriptek a repón KÍVÜL: `C:\dev\munka\aumovio\_iti-munka\` (`iti_rajz.py` → `ki/`, a
mezők listája a `MEZOK`-ban; `atfedes.py` piros/kék rávetítés, `osszevet.py` számszerű eltérés).
A mezők nélküli, üres vektoros példány is ott van: `ki/ITI-adatlap (vektoros).pdf`.
**Döntések:**
- **Üresen marad** a „hatóság tölti ki” doboz, a fénykép, az aláírások, és az alsó átvételi
  nyilatkozat (ITI száma, érvényessége, „Budapest, …” kelt) — ezt az átadáskor töltik.
- A nem: `sex` (magyarul: Férfi/Nő); az útlevél lejárata három mező (`pp_validity_year/_month/_day`)
  a címkék alapvonalán; állampolgárság: `citizenship` (mint a TAJ-sablonokon).
- Hűség az eredetihez: a „Streetjnumber” elírás és a hatósági doboz vékony jobb széle is a szken szerint.
**Tesztek:** `node test/run-all.js` zöld (form-pdf 30/30).
**Nyitott / következő:** a céges gépen: a sablon bemásolása a sablonmappába → a listában PDF-jelvény
→ egy dolgozóra generálás → a `01`-be kerül, a lap a szkennel egyezik. Ha a „Budapest, …” kelt
mégis a mai nap legyen, egy `mai nap` mező kell a pontsorra (`MEZOK`, `iti_rajz.py`).

## 2026-12-09 (4) — Az ág nyitott kérdései: döntések (`ux-felulvizsgalat` ág)

**Cél:** a `ux-felulvizsgalat` ág naplójában gyűlt kérdések a felhasználónak (Ask), a döntések rögzítése.
**Változás:** csak `SESSIONS.md` (`v10.172`). A V6-összesítők képei: `_ux-audit/kepek/V6/` (új szkript:
`_ux-audit/harness/kep-osszesitok.js` — a repón kívül; 1920×1080 @125%, a `-teljes` a teljes panel).
**Döntések (felhasználó):**
1. **Az új dolgozói mappa neve ékezet nélküli** („Kovacs Bela”). Csak új mappánál; a meglévő ékezetes mappák
   maradnak, ott továbbra is másolat jön. Előtte ellenőrizve: a PDF Műhely `resolve_worker`-e ékezet- és
   kisbetűfüggetlen, és csak meglévő mappán dolgozik → párhuzamos mappa nem lesz. Mellékhatás: a PDF Műhely
   fájlneveibe a mappanév kerül (`target_name` → `dolgozo_nev(dir_name)`), ott is ékezet nélkül.
2. **A nem kötelező hosszabbítási adat is mentődjön, ha kitöltik** és a `hosszEllenoriz` hibátlan
   (`case-docs.js` `hosszMentes`: a ponytail-megjegyzés szerinti út). Hibás adatot nem ír be.
3. **Hiánypótlás a folyamatjelzőn:** marad a V3 (csak akkor lépés, ha épp abban áll), kérelemnél is.
4. **Külön ügytípus a munkaviszony meg nem kezdésére** — ugyanaz az EH-űrlap és mappa
   (`03_Bejelentesek\01_Munkaviszony_megszunes`), saját név a Bejelentések közt, saját sablonok.
   A `TERV-visszajelzesek-2026-12.md` V3 „[d] Meg nem kezdés” pontját ez felülírja.
5. **V6-összesítők:** képeken nézi át, a visszajelzése még nincs meg. Feltűnt: a Teendők fejléce
   „47 tétel, 11 lejárt”, a csempe „6 Lejárt határidő”; a „Mai teendő” csempe az összes teendő (47).
   Több ponton eltér a TERV V6 szövegétől (pl. Hosszabbítások: „lejárt engedély” / „45 napon belül” helyett
   „Késésben lévő döntés” / „Hosszabbít” / „Nem hosszabbít”).
6. **Merge a `main`-be:** a céges próba után, a felhasználó szavára.
**Tesztek:** kód nem változott; a képszkript JS-hiba nélkül futott.

**Utólag, az első képes visszajelzés (V6):** a Teendők határidő-oszlopdiagramján a nem nulla oszlopok
alapvonala lejjebb volt (a 17. Cs-nél szembetűnő). Ok: a számsor (`.ds-cn`) szöveggel a betűtípus
sormagasságát kapta (18 px), üresen a 15 px-es `min-height`-ot, és a 90 px-es oszlop ez alatt kezdődik.
Javítás: `.ds-cn { height: 18px; line-height: 18px }` (`css/keret.css`) — `v10.173`. Böngészőben mérve:
előtte két alapvonal (3 px eltérés), utána mind a 15 oszlopé egy.

**Nyitott / következő:**
0. Merge a `main`-be a céges próba után (a felhasználó szavára); az előző bejegyzés céges próbapontjai állnak.
1. Megvalósítandó: az 1., 2. és 4. döntés.
2. A V6-összesítők a felhasználó képes visszajelzése szerint.

## 2026-12-09 (3) — 20 visszajelzés feldolgozva: V1–V10 (`ux-felulvizsgalat` ág)

**Cél:** a felhasználó 20 fejlesztési/javítási kérése (R1–R20) terv → ellenőrzés (Chrome) → kivitelezés,
szeletenként egy commit. Terv: `plans/TERV-visszajelzesek-2026-12.md`. Push az ágra; **main-be NEM**.
Próbakörnyezet: `_ux-audit/harness` (`proba-szerver.js` + `/__proba/reset.html`, teljes anonim adatkészlet
minden adattípusra, sablonokkal) — a repón kívül.
**Változás:** `v10.159`–`v10.168`:
- **`v10.159` (V1):** az új egyéni ügy és az adatlap → szerkesztés nem nyílt meg (a késve érkező `close`
  esemény a már új ablak Mégse-jét nyomta); az Új ügy választóból nyitott űrlap „Vissza”-ja a választóra visz.
- **`v10.160` (V2):** a Minden ügy szűrője a lista fejlécében, a Tömeges ügyeknek is van szűrő; a menü
  görgethető, ha nem fér ki; fogaskerék-ikon; az azonosító-időszak „?” helyett csak az ismert dátum; az
  engedélyezés utáni teendők saját aktacsoport; Iratok-ablak: a pipálás nem ugrik a lista tetejére.
- **`v10.161` (V3):** bejelentés lezárása: Tudomásul véve / Technikailag lezárva (törölve); ritka hiánypótlás
  halk gombbal; munkaviszony kezdete/vége bejelentésnél nincs iktatószám (nem kéri, nem jelzi hiánynak).
- **`v10.162` (V4):** Nyilvántartás táblái teljes magasságban, oszlop áthelyezése húzással, „+” új oszlophoz.
- **`v10.163` (V5):** Átutalások: az „N sor ellenőrzendő” soronként/egyben elrejthető (naplózva, visszavonható);
  Iratok: a hosszabbítási adat (tervezett kezdet/vége, bruttó bér) csak akkor kötelező, ha egy kijelölt sablon
  jelölője használja (a sablonokat a háttérben egyszer beolvassa).
- **`v10.164` (V6):** Teendők, Hosszabbítások, Ügyállás: kapcsolós kijelölés (újrakattintás / Esc), kijelölés
  nélkül összesítő (óra, KPI-csempék, sávok, 14 napos határidő-oszlopok; közös `dashCsempek`/`dashSavok`/
  `dashSzamol` az app.js-ben). Hosszabbítások: kereső, a sávok fejléce elválik és színes.
- **`v10.165` (V7):** az Ügytípusok helyett Kérelmek és Bejelentések szakasz rövid nevekkel (`DocgenKeret`
  `ROVID`); a Kiadás/Hosszabbítás kinyílik az előforduló engedélytípusokra (`CasesModule.mutat({cel})`).
- **`v10.166` (V8):** dolgozói adatlap és szerkesztő a D-irányban; az adatlap ügysora az ügy aktáját nyitja.
- **`v10.167` (V9):** Iratok (szakértői, egyszerű nézet, Iratok-lap) a D-irányban, funkcióvesztés nélkül.
- **`v10.168` (V10):** generált fájl megnyitása a programból (`fajlMegnyit`, app.js): Iratok eredménykártya,
  akta kész iratai (`CaseRepo.iratKesz(…, ut)` → ügyön `iratUt`), Átutalások PDF (üzenet + köteg fejléce,
  `pdfNev`).
**Miért / döntés:**
- R13: böngészőből helyi fájl nem nyitható „alapértelmezett alkalmazással”, és a mappaválasztó abszolút utat sem
  ad. PDF → `blob:` új lapon; Word-irat → `ms-word:ofe|u|file:///…` (az EREDETIT nyitja), ehhez a mentés
  helyét egyszer be kell írni (fiókonként, gépenként: `localStorage docgen_<fiók>_kimenet_ut`,
  `FsService.kimenetUt`); enélkül vagy helyette „Másolat letöltése”.
- V8: a szerkesztő stílusa `.ef-dialog` alá szűkítve, mert az `ef-*` osztályokat a tömeges szerkesztő és a
  tömeges ügy is használja. V9: CSS-első, `#tab-docgen` / `.ilap` alá szűkítve; inline stílus csak a látható
  helyeken cserélődött osztályra (a generálás előnézete és élő követője marad).
- Ügyállás összesítője csak a lista mezőiből számol (A2a: a vezető ennyit lát).
- A „Beadva” (kérelem) és a „Benyújtva” (bejelentés) külön állapotfelirat — szándékos (V3), az Ügyállás
  sávjain is külön látszik.
**Tesztek:** `node test/run-all.js` zöld (új többek közt: `keret.test.js` R16, `fs-service.test.js`
`fileUrl` R13). Böngészőben (harness, Claude in Chrome) szeletenként: V10-nél valódi kattintással az
eredménykártya, az akta és az Átutalások PDF-je (új lapon nyílik), a Word-útvonal kérdése (egyszer fut,
UNC-út is) — a Word indítását itt elfogtuk, nem futott.

**Utólag, az első céges próba után (R13):** ékezetes fájlnévnél a Word nem nyit („Érvénytelen a
könyvtárnév”). Ezen a gépen (Word 16, ANSI-kódlap 1250) reprodukálva, `Start-Process`-szel, a Chrome-éval
azonos URL-lel:
- A Chrome a külső programnak ASCII-ra kódolva adja az URL-t (`á` → `%C3%A1`, `|` → `%7C`). Ezen a kód nem
  változtathat.
- A protocolhandler a biztonsági kérdésben jól mutatja az utat, de a Wordnek a kódolt URL-t adja tovább
  (`WINWORD.EXE /n /cid … "file:///…"`).
- A Word a fájl-URL-ben csak a 0x80 alatti `%XX`-et fejti vissza. Az UTF-8 (`%C3%A1`) és az 1250-es
  (`%E1`) kód is szó szerint marad. Nyers ékezettel megnyitja, de nyers ékezetet a Chrome nem ad át.
  Windows-út és `ms-word:file:` alak sem segít.
→ Böngészőből ékezetes útvonalú fájl nem nyitható meg a Wordben. **Döntés kell:** ékezet nélküli mentett
fájlnév / helyi megnyitó segéd (HKCU-protokoll, egyszeri telepítés) / ékezetes útnál másolat letöltése.
**Döntés (felhasználó): ékezet nélküli mentett fájlnév — `v10.171`.**
- A `DocxService.fileSafe` a latin betűkről leveszi az ékezetet („Kovács … Meghatalmazás” → „Kovacs …
  Meghatalmazas”). A gondolatjelből kötőjel lesz, a „”-ből ', a nem törő szóközből szóköz. A cirill és a
  nem bontható betű (Đ) marad. A sablon neve a programban nem változik, csak a mentett fájlé.
- Ha az út mégsem ASCII (ékezetes dolgozói mappa vagy mentés helye), a `fajlMegnyit` Word helyett másolatot
  tölt le, és felugró üzenetben mondja meg, miért.
- Kipróbálva: Word 16-tal végig, a Chrome-éval azonos URL-lel; a harnessben a három ág (Word / másolat /
  kérdés).
- Nem változott: a dolgozói mappa neve. A mappa egyeztetése már most is ékezetfüggetlen (`celmappa.fold`).
  Az összefűzött PDF neve is maradt, mert az böngészőben nyílik.

**Nyitott / következő:**
0. **A felhasználó döntése:** merge a `main`-be (csak az ő szavára), előtte céges gépes próba.
1. **Kérdés a felhasználónak:** az új dolgozói mappa neve is legyen-e ékezet nélküli (ékezetes latin nevű
   dolgozónál most másolat jön)? Előtte meg kell nézni, hogy a PDF Műhely is ékezetfüggetlenül egyeztet-e,
   különben párhuzamos mappa keletkezne.
1. **Céges gépen (R13):** a Word-irat megnyitása `file://`-ról futó DocGenből: kérdez-e a Chrome („Megnyitja
   a Microsoft Wordöt?”), megnyitja-e a Word a helyi és a hálózati (UNC) utat `ofe|u|file:///…` alakban. Ha
   nem, a „Másolat letöltése” marad. A PDF `blob:` új lapja `file://` alól (itt csak http-n próbáltuk) —
   ha a böngésző letiltja, a kód letöltésre esik vissza.
2. Céges gépen: a mappaengedély kérése az akta / köteg „Megnyitás”-ánál (olvasási engedély, ha nincs meg);
   a V5 kötelezőség-szűrése a valódi sablonok jelölőivel.
3. A felhasználóval átnézendő: a három összesítő (V6) tartalma; kell-e a „munkaviszony meg nem kezdése”
   külön típusnak (most a `munkaviszony_kijelentes` fedi); a hiánypótlás folyamatjelző-változása (V3) a
   kérelemre is vonatkozik; ha a kijelölt sablonok nem használják a hosszabbítási adatot, a lap nem kéri,
   így nem is menti (V5).

## 2026-12-09 (2) — A D1–D8 eltérései pótolva, régi UI és halott CSS törölve (`ux-felulvizsgalat` ág)

**Cél:** az előző bejegyzés „Ismert eltérések” listája, és hogy a régi felületből semmi ne maradjon
az ágon (a nem használt CSS-sel együtt). Push az ágra; **main-be NEM**.
**Változás:** `v10.153`–`v10.157`:
- **`v10.153` — Átutalások:** a `TransfersView` lista + akta lett (Előkészítés alatt / Utalásra kiadva /
  Kifizetve); a fő gomb PDF vagy Kifizetve, Visszavonással; mezőnként menti a sort újrarajzolás nélkül
  (`TransfersView.csendes()`, különben a gépelés közbeni change elvitte a fókuszt).
- **`v10.154` — Tömeges ügy lapként:** `BulkCase.open({batchId, ids, onClose})` saját `dialog.ilap`-ban;
  a Nyilvántartás többes kijelölésének menüjében „Új tömeges ügy (N dolgozó)…” (`CasesModule.tomegesNyit`).
  A `ClientPicker` nem-inline választója `<dialog>` lett (`showModal`), mert a modális lap alatt inert volt —
  ez a D5 Iratok-lap „Több dolgozó…”-ját is javította; Esc csak a választót zárja.
- **`v10.155` — Visszavonás:** Lezárás az aktából → HUD Visszavonással (az ügy és a dolgozóra átírt lejárat
  is visszaáll), a tájékoztató ablak helyett a HUD mondja a bejelentés határidejét, „Előjegyzés…” gombbal.
  K2-döntés → Visszavonás: új `VISSZAVONAS` esemény a naplóban (`Hosszabbitas.visszavon`, `visszavontIdk`),
  csak a saját, még utolsó döntés vonható vissza. Teendők nav-száma = a Teendők lista hossza.
  Lejáró engedélyek: saját oszlopkészlet és mentés (`docgen-registry-lejaro`), legkorábban lejáró elöl.
- **`v10.156` — Iratok:** a generálás a mentett iratot feljegyzi a dolgozó nyitott ügyeire
  (`CaseRepo.iratKesz`, ügyön `iratok: {sablon: idő}`); az akta soronként kész/hiányzik, és
  „N hiányzó elkészítése…” (az Iratok lap csak a hiányzókkal bejelölve, `CaseDocs.open(ids, {csak})`).
  A Hosszabbításokból nyitott Iratok-lap a `rp_hosszabbitas` sablonjait is előjelöli (`lap(ids, {tipusok})`).
- **`v10.157` — takarítás:** ~390 sor halott CSS (régi Ügyek-tábla, részletező fejléc/fülek/lépkedő,
  irányítópult-blokkok, szűrősor, `hs-legend`/`hs-chip`/`hs-szakasz`, `.sv-nav`, `btn-blue/purple/amber/lg/full`,
  `section-label` stb.); a cases-view render üres blokkja feloldva.
**Miért / döntés:**
- Az „N hiányzó” nem mappalistázásból jön (az engedélyhez kötött és lassú), hanem a generálás feljegyzéséből.
  Ami a DocGenen kívül készült, „hiányzik”-nak látszik — ez vállalt korlát.
- A „N hiányzó elkészítése…” a lapot nyitja (előjelölve), nem generál vakon: a lap kérdezi a mappát és
  ellenőrzi a hosszabbítás adatait.
- Halott CSS-nek az számított, aminek az osztályneve a kiszolgált JS/HTML-ben (js/, vendor/, index.html)
  sehol nem szerepel; a dinamikusan képzett nevek (`hs-sav--*`, `ct-item--*`, `bk-step--*`, `dialog-box--*`,
  `ct-window__*--*`, `hs-opt--*`, `hs-tetel--*`) maradtak. A docs/plans makett-HTML-jei nem számítanak.
**Tesztek:** `node test/run-all.js` zöld (új: K2-visszavonás, `iratKesz`/`hianyzoIratok`). Böngészőben
(`_ux-audit/harness`): `verify-tv.js`, `verify-bulk.js`, `verify-undo.js`, `verify-iratok.js`,
`verify-kilepett.js`, plusz a D-próbák regressziója — oldalhiba nincs.

**Nyitott / következő:**
0. **A felhasználó döntése:** merge a `main`-be (csak az ő szavára), előtte céges gépes próba.
1. Céges gépen érdemes megnézni: Iratok-lap előjelölése a Hosszabbításokból és a „N hiányzó” (itt nincs
   sablonmappa, így a lap jelölését nem lehetett kipróbálni); a feljegyzés csak az ág óta generált iratokra él.
2. A Kilépettek nézet a seedben üres (nincs kilépett dolgozó); kipróbálva kilépettnek jelöléssel — működik.

## 2026-12-09 — A végleges asztali felület (D1–D8) elkészült (`ux-felulvizsgalat` ág)

**Cél:** a `plans/TERV-ux-d-asztali.md` D1–D8 szeletei a `plans/mockup-e/E-asztali.html` mintájára;
a mérce: a terv 2. fejezetének minden sora működjön az új helyen. Szeletenként egy commit, zöld tesztekkel.
**Változás:** `v10.144`–`v10.151`, szeletenként:
- **D1 `v10.144` — keret:** oldalsáv mély linkekkel (`DocgenKeret.NAV`, `keret.js`), eszköztár
  (`eszkoztar(tab, {al, html})`), fiók és csengő az oldalsáv alján; `css/keret.css`.
- **D2 `v10.145` — közös elemek:** HUD Visszavonással a `toast(msg, type, {undo, open, action, ms})`
  mögött, nyitó gombból kinövő lap (`showDialog`), rugós mozgás, popover menü (`nyitMenu`), csoportosított sorok.
- **D3 `v10.146` — Ügyek:** lista + akta (Teendők, Minden ügy, ügytípusok, Tömeges), a fő gomb
  Visszavonással; a `cases-dashboard.js` nagy része kiesett.
- **D4 `v10.147` — Hosszabbítások:** lista + akta; a közös `listaSorokHtml` / `listaKezel` (app.js) és
  a `.cv-split/.cv-lista/.cv-akta/.akta` stílus a `keret.css`-be költözött; Átutalás-HUD „Megnyitás”.
- **D5 `v10.148` — Iratok-lap (Ctrl+I) bárhonnan:** `DocgenModule.lap(empIds)` saját `<dialog class="ilap">`-ban,
  a hívó fül kontextusával előtöltve (`iratokhoz()` a Hosszabbításokban, Ügyekben, Nyilvántartásban);
  „Szakértői nézet…” az Iratok fülre visz. A fül egyszerű nézete a lap idejére kiürül (duplikált ID-k ellen).
- **D6 `v10.149` — Nyilvántartás:** sávos tábla (`ClientPicker` `egyKattintas` módja: kattintás = egy sor,
  Ctrl kapcsol, Shift tartomány), jobbra adatlap (`#rg-insp`) helyben szerkesztéssel (séma-validáció,
  `source:'adatlap'`, toast-visszavonás), többes kijelölés menüje; a „Lejáró engedélyek” a NAV-ból
  (`nezet:'lejaro'`). Az Ügyek régi „Dolgozók” nézete megszűnt (mentett állapot → `attekintes`).
- **D7 `v10.150` — Ügyállás:** lista + akta (Folyamatban / Lezárva 30 napig / Nincs ügy, a legsürgősebb
  elöl), Előzmények `CaseTimeline`-nal; „…” Letöltés (Excel)/Nyomtatás; a helyettesítés a fiókmenübe került
  (`#helyettes-btn`).
- **D8 `v10.151` — Beállítások:** bal oldalt a szakaszok listája (a kártyacímekből), jobbra egy szakasz
  (`beall_szakasz`; csak a `hidden` vált, a mentetlen szótár megmarad); új **Adatmappa** szakasz (másik
  mappa, kivonat) — a Nyilvántartás „…” menüje ide visz; Új fiók Enterrel.
**Miért / döntés:**
- A modulok belseje a régi maradt, ahol nem kellett hozzányúlni (pl. Átutalások = a meglévő `TransfersView`,
  a Tömeges 5 lépése teljes oldal) — a cél a funkció-azonosság volt, nem újraírás.
- A böngészős próbák a repón kívül vannak: `_ux-audit/harness/verify-d.js`, `verify-d3.js`…`verify-d8.js`,
  `verify-d6b.js`, `verify-csp.js` (fiókok: Kiss Anna admin, Szabó Éva ügyintéző, Tóth Gábor HRBP,
  Varga Péter vezető; 1536×729 és 911×377), képek: `_ux-audit/kepek/D*`.
**Tesztek:** `node test/run-all.js` minden szelet után zöld (a D6-ban az `auto-tests.js` nyilvántartás-tesztje
átírva, az `indulas.test.js` fakeEl-je `contains`-t kapott). Böngészőben: oldalhiba nincs, CSP-sértés nincs
(`file://` is), vízszintes görgetés nincs; a vezetőnél nincs szivárgás (registry-sor 0, érzékeny mező a DOM-ban nincs).

**Nyitott / következő:**
0. **A felhasználó döntése:** merge a `main`-be (csak az ő szavára), előtte céges gépes próba.
1. **Ismert eltérések a TERV-től** (döntésre vagy következő szeletre):
   - Az Iratok csoport csak sablonokat listáz, a „N hiányzó” jelzés nincs (mappalistázás kellene).
   - A Tömeges 5 lépése teljes oldal maradt; az Átutalások a régi `TransfersView`.
   - A Lezárásnak és a K2-döntésnek nincs visszavonása.
   - A Teendők nav-száma még `CaseRepo.summary().lejart`.
   - A D6-ban a többes „Új tömeges ügy” nincs (a `BulkCase` nem fogad előre kijelölt dolgozót).
   - A Lejáró nézetben a mentett oszlopbeállítás miatt a lejárat-oszlop nem mindig látszik.
   - Az Iratok-lap a Hosszabbításokból nem jelöl elő sablont (ott nincs nyitott ügy).
   - A Kilépettek nézet a seedben 0 sor — valós adaton nincs kipróbálva.
2. **Halott CSS** maradt (jelezve, nem törölve): `cv-filter`, `hs-legend`, a Beállítások régi `.sv-nav`-ja;
   a `cases-view.js`-ben egy üres `{ … }` blokk a régi Dolgozók-ág helyén.

## 2026-12-02 — Redesign: C és D mockup, a D irány elfogadva, terv (`ux-felulvizsgalat` ág)

**Cél:** a felhasználó nem volt elégedett az A2a–A6 eredményével („AI-slop szerű megoldások”);
új, a mostani elrendezéstől elrugaszkodó felület, a hatékony használat irányában, az apple-design
(Emil Kowalski) és az impeccable (Paul Bakaus) skill alapján.
**Változás:** `v10.138`–`v10.142`, csak `plans/` (+ `plans/mockup-e/E-asztali.html`: a terv szerinti teljes mockup):
- `plans/mockup-c/C-munkalap.html` — egy sáv + lista/akta. Az első változatot „túl zsúfolt”-nak
  találta, a ritkított változatot is elvetette („nem az, amire gondoltam”).
- `plans/mockup-d/D-apple.html` — **elfogadva** („nagyon jó az irány”): oldalsáv (helyek +
  szűrt listák) | lista | akta, áttetsző eszköztár, rugós mozgás, nyitó gombból kinövő Iratok-lap,
  HUD visszavonással.
- `plans/TERV-ux-d-asztali.md` — funkció-leltár → új hely, kattintások most → cél, szeletek D1–D8.
**Miért / döntés:**
- A skilleket **nem telepítettük** (D10 marad): a nyers markdownjuk a repón kívül,
  `_ux-audit/skillek/` alatt van, mércének.
- A felhasználó feltétele: **minden mostani funkció működjön**, és ahol lehet, kevesebb kattintás.
  Ezért a D1 először csak a keretet cseréli, a modulok változatlanul költöznek; a belsők
  szeletenként jönnek.
- A D irány a felülvizsgálati terv D5 döntését (A irány, osztott nézet nélkül) felülírja.
- A mockup-képek a `_ux-audit/kepek/mockup-C|D/` alatt vannak; a szkriptek:
  `_ux-audit/harness/mock-c.js`, `mock-d.js` és `mock-d-check.js`. Ezek a repón kívül, a
  fejlesztőgépen vannak.
**Tesztek:** a mockupok önállóak, az app kódja nem változott. `mock-d-check.js`: rögzítés,
Visszavonás, ↑↓, Ctrl+Enter, oldalsáv, menü, lap, keresés hiba nélkül; 1093×479, 1536×729,
911×377 — vízszintes görgetés nincs.

**Nyitott / következő:**
0. **A felhasználó döntése (2026-12-08):** nincs több mockup. A **végleges felület** készüljön el
   **teljesen (D1–D8)** az `ux-felulvizsgalat` ágon, külön ág nélkül, egy **új sessionben**. Az
   E mockup a minta, de nem kötelező pixelre: „az elkészített új UI-t majd hozzáigazítjuk, ha megvan
   minden”. Amit az E nem dolgozott ki (Új munkavállaló űrlap, Új köteg, Csoportok kezelése,
   Tömeges szerkesztés, import ablakai, belépés), azt a mai ablakok átvételével kell megoldani, az új
   stílusban. Elfogadási mérce: a terv 2. fejezetének minden sora működik.
1. **D1 (keret)** a `TERV-ux-d-asztali.md` 4. fejezete szerint, a `plans/mockup-e/E-asztali.html`
   mockup alapján (a felhasználó kérte az E-t a terv után; a folyamatpróba: `_ux-audit/harness/mock-e.js`).
   A céges böngésző mindig a legfrissebb (a felhasználó szerint), a 117+ feltétel teljesül. Korábban: a céges Chrome/Edge
   verziója (117+ kell: popover, `@starting-style`).
2. A korábbi bejegyzés nyitott pontjai (céges gépes próba, CSP a valódi `file://`-on, D4 próba)
   továbbra is állnak. A `main`-be merge csak a D-szeletek után vagy a felhasználó döntésére.

## 2026-12-02 — UX-felülvizsgálat megvalósítva: A2a–A6 (`ux-felulvizsgalat` ág)

**Cél:** a `plans/TERV-ux-felulvizsgalat.md` teljes kivitelezése, külön ágon
(a végén merge a `main`-be). Döntések az elején: D5 = A irány, D7 = csak admin,
D12 = húzás megszűnik, a többi a javaslat szerint; CI csak Node-tesztek;
automatikus kilépés 15 perc.
**Változás:** `v10.122`–`v10.136`, szeletenként egy commit (A5c és A6 több
részben). Részletek a terv új **9. fejezetében** (eltérések). Röviden:
- A2a jogok a felületen (EH-panel F2, Átutalások `transfers.use`, olvasó szintek
  írógombjai, Vezető DOM-ja üres), A2b natív `<dialog>` (Esc = Mégse, mentetlen-
  kérdés, Kilépés megvárja a mentést), A2c tokenek (axe kontraszt 925 → 0),
  A2d állapotsor + „Hiányzik: …”.
- A3 Dokumentumok egyszerű nézete (3 lépés + művelet-sáv; egy irat 2 kattintás),
  A3b egy 44 px-es sáv, fiókmenü, Alt+szám a látható fülekre, gyorsabb belépés, D13.
- A5a Teendők, A5b vezetői felület, A5c `records.delete` + Beállítások,
  A5d Nyilvántartás, A5e szótár.
- A6 SheetJS 0.20.3, CI (`.github/workflows/tesztek.yml`), CSP, hibajelentés,
  15 perces kilépés, `tools/ui-kepek.js`, `docs/UTMUTATO.md`.
**Miért / döntés:**
- Az Esc a hívó **saját Mégse-gombját** nyomja meg — így egyik választ váró
  ablak sem akad meg, és nem kellett 60+ hívást átírni.
- A régi tokennevek álnevek az új értékekre.
- A `records.delete` viselkedésváltozás: az ügyintéző és a saját szintek nem
  törölhetnek, amíg az admin nem adja meg.
- A CSP miatt nincs inline `onclick` (`data-zar` lett helyette).
**Tesztek:** `node test/run-all.js` zöld. Új készletek: `login`, `tokens`,
`docgen-egyszeru`, `keret`, `szotar`; bővült a `roles`, `eh-forms`,
`hosszabbitas`, `cases`, `cases-dashboard`, `employee-repo`.

Böngészőben igazolva a repón kívüli próbán (`_ux-audit/harness/verify-*.js`):
- A2a jogok;
- A2b ablakok;
- A3 1093×479-en 2 kattintás;
- A3b 911 px-en nincs vízszintes görgetés, Alt+1/2, PIN + Enter;
- A5a, A5c Visszavonás;
- CSP alatt `http`-n és `file://`-on a generálás, a PDF és az xlsx.

**Nyitott / következő** (a céges gépen, kézzel — a terv 4.2.5 is):
1. Merge a `main`-be: `git switch main && git merge --ff-only ux-felulvizsgalat`.
2. **CSP a valódi `file://`-on**, a valódi mappaválasztóval és sablonokkal:
   generálás, PDF-készítés (a Word-es `.vbs` lánc a szakértői nézetben), xlsx-import.
   Ha valami nem indul: a konzolban „Content Security Policy” hiba → jelezd.
3. Egyszerű nézet (ügyintéző): egy irat egy dolgozónak a valódi `09_OIF_kerelmek`
   szerkezettel; az ügytípus-sablonok előjelölése valódi Ügytípus-sablonokkal.
4. Az admin első belépése után megjelenik-e az „Új jog: Végleges törlés”
   üzenet. Kell-e az ügyintézőnek törlési jog (D7) — a jográcson adható.
5. Az automatikus kilépés (15 perc) és a Z:-n „mező átírása → azonnal Kilépés → megvan”.
6. A D4 próba három felhasználóval (protokoll: terv 6. fejezet).
7. Nem készült el (lásd 9. fejezet):
   - „Új fiók…” ablak;
   - kártyánkénti újrarajzolás a Beállításokban;
   - a HRBP írási útjának tesztje — a mentés a teljes mezőkészletet viszi.

## 2026-12-01 — UI/UX-felülvizsgálat: terv (kód nélkül)

**Cél:** teljes UI/UX-felülvizsgálati **terv**, alkalmazáskód nélkül. Tartalma: skill-felderítés,
leltár minden modulról, szerepkör-mátrix, képernyőképes audit, AI-slop-mérce, két irány,
design-rendszer, mikroszöveg, szeletek, döntések. A `TERV-felulet-es-kimenet.md`-re épül.

**Változás (`v10.121`):**
- új: `plans/TERV-ux-felulvizsgalat.md`;
- új: `plans/ux-felulvizsgalat/` — 6 leltár + skill-kutatás (segéd-ügynökök, kódolvasásból),
  27 kép (WebP, 1,3 MB);
- új: `plans/mockup/A-ugyirat-dokumentumok.html`, `B-munkapult-teendok.html` (statikus);
- a `TERV-felulet-es-kimenet.md` tetején egy sor az átadásról;
- CLAUDE.md: az új terv a listában; a `TERV-fiokok.md` mellől kikerült az elavult „még nincs
  megvalósítva” (`v10.66` óta él).
- JS és CSS nem változott.

**Miért / döntés:**
- A képernyőképekhez a `test/` alatt nincs Playwright. Eldobható próba készült a repón kívül
  (`C:\dev\munka\aumovio\_ux-audit\`, csak ezen a gépen):
  - `playwright-core` és a gép Chrome-ja, OPFS a mappaválasztó helyett;
  - valódi fiókok és PIN, 8 nézet × 4 ablakméret (125% és 150%);
  - axe-core és Tab-séta.
- **Böngészőben igazolt hibák** (D6, A2a — a következő menetben javítandók):
  - a **HRBP az EH-panelen F2-vel nyilvántartási mezőt ír** („✓ Mentve”);
  - a Vezető DOM-jában mind a 60 dolgozó sora ott van a rejtett Nyilvántartás-fülben;
  - az olvasó szinteken látszik az „Új munkavállaló” és az „Import” gomb;
  - a „Melyik dolgozói mappába?” ablakot háttérkattintással bezárva a generálás „Generálás…”
    állapotban megakad;
  - a fő gomb 8 ablakméretből 5-ben a hajtás alatt van;
  - 911 px-en vízszintes görgetés;
  - a személyválasztó fejlécei nyers sémakulcsok.
- **Kódból:** a `transfers.use` jognak nincs hívási helye.
- Ajánlott irány: **A — Ügyirat** (evolúció, egy 44 px-es sáv, mindig látható művelet-sáv,
  egy hangsúlyszín `#0B6B5E`).

**Tesztek:** `node test/run-all.js` zöld (kód nem változott).

**Nyitott / következő:**
- **Döntések** a terv 8. fejezetében: D1, D4–D13.
- Javasolt első lépés: **A2a** (jogosultsági hibák), utána A2b–A2d; ezek az irány-döntés (D5)
  előtt is indulhatnak.
- Céges gépen (terv 4.2.5): Chrome/Edge-verzió; a valódi ablakméret 125% és 150% mellett;
  azonnali Kilépés egy mező átírása után a Z:-n; AltGr+1…4 egy mezőben.
- A `SESSIONS.md` sablonjában (35–55. sor) egy régi bejegyzés szövege maradt — nem javítottam.

## 2026-12-01 — Vége-javaslat: az évforduló napja

**Cél:** a felhasználó döntése az előző bejegyzés nyitott pontjára: a
+N éves javaslat az évforduló napja legyen, ne az előtte lévő nap.
**Változás (`v10.120`):** `CaseDocs.vegJavaslatok`: 2027-01-01 → +1 év:
2028-01-01. Szökőnapból (02-29) nem szökőévben 02-28 (a hónap utolsó napja,
nem csúszik márciusba). TERV 7.1 frissítve.
**Tesztek:** `node test/run-all.js` zöld; `case-docs.test.js` (24, a
szökőnapos sor négy évre). Headless Chrome + CDP: 31/31.
**Nyitott / következő:** ld. az előző bejegyzést (éles próba).

## 2026-12-01 — Hosszabbítás adatai: kezdet a lejáratból, vége-javaslat, bér-kérdés

**Cél:** a tervezett kezdet mindig az engedély lejáratát követő nap; a végére
+1…+4 éves javaslat legördülőből; tárolt bérnél kérdezzen rá, hogy ugyanaz-e,
és érintés nélkül maradjon a tárolt. Terv: `TERV-egyedi-iratgeneralas.md` 7.1.
**Változás (`v10.119`):** `case-docs.js`: `kezdetLejaratbol`, `vegJavaslatok`
(tiszta); a `terv` `tarolt` + `lejarat` mezőt ad, az `adat` kezdete a
lejáratból jön; az ablakban csak olvasható kezdet (lejárat nélkül kézi +
megjegyzés), vége-legördülő (a választás a dátummezőbe kerül, a kezdet
változásakor az opciók frissülnek), bér „Ugyanaz / Módosult” rádiógomb. A
mentés a `tarolt`-hoz képesti eltérést írja. A dolgozó oszlop 26%, tördelve.
**Miért / döntés:** a vége az évforduló előtti nap (pontosan N év) — ha a
gyakorlat az évforduló napja, a `vegJavaslatok`-ban egy sor. A kezdet nem
írható át, ha van lejárat (a kérés: „mindig”).
**Tesztek:** `node test/run-all.js` zöld; `case-docs.test.js` +4 (24).
Headless Chrome + CDP, próba mód: 31/31 — kezdet 2027-01-01 csak olvasható,
+1…+4 év opciók, a javaslat a mezőbe kerül, „Ugyanaz: 400 000 Ft” alapból,
„Módosult” üresen tilt, visszaváltva a tárolt; mentés után a bér nincs a
változásnaplóban, a kezdet és vége igen.
**Nyitott / következő (az éles gépen):** egy valódi hosszabbításnál a
lejáratból számolt kezdet, a vége-javaslat és a bér-kérdés; a nyomtatott
iratban a három érték.

## 2026-12-01 — Hosszabbítás adatai az iratok ablakában

**Cél:** a munkaviszony tervezett kezdete, vége és a bruttó bér
hosszabbításonként változik; generálás előtt az ügyből lehessen megadni, ne
az adatlapon. Döntések (AskUserQuestion): a dolgozó adataiba íródik; generálás
előtt kötelező; előtöltés a mostani értékkel, figyelmeztetés, ha elavult
(kezdet > 180 napja, vége elmúlt). Terv: `TERV-egyedi-iratgeneralas.md` 7.
**Változás (`v10.118`):** `case-docs.js`: `HOSSZ_MEZOK`, `hosszEllenoriz`
(tiszta), a `terv` sorai `hosszabbitas` + `adat` mezőt kapnak; az ablakban
„Munkaviszony és bér” blokk (dátummező maszkkal, bér), állapotsor, megerősítő
jelölő, a gomb „Hiányzó hosszabbítási adat (N dolgozó)”; `hosszMentes()` a
generálás előtt (`update` → `verifyStored`, hiba esetén nincs generálás).
`employee-history.js`: `hosszabbitas` forráscímke. `cases.css`: `.cd-hossz`.
**Miért / döntés:** a dolgozó adataiba írás miatt a motor, az EH-panel és az
export változatlanul jó; a régi érték a változásnaplóban marad. A mezők
`change`-re csak az állapotsort frissítik (delegált figyelő a `#cd-body`-n),
különben a Tab a következő mezőről elvinné a fókuszt. A bérnél nincs
„elavult” szabály: nincs mihez mérni (`ponytail:` megjegyzés a kódban).
**Tesztek:** `node test/run-all.js` zöld; `case-docs.test.js` +7 (20).
Headless Chrome + CDP, próba mód: 27/27 — csak a hosszabbításnál van blokk,
üresen tiltott gomb, régi kezdet → figyelmeztetés + megerősítés, a fókusz
marad, mentés a nyilvántartásba (bér szóköz nélkül, napló forrása
`hosszabbitas`), a render-sor az új bért viszi, a fájlok a helyükön.
**Nyitott / következő (az éles gépen):** egy valódi hosszabbítási ügynél az
ablakban a három mező előtöltése és a figyelmeztetés; generálás után a
dolgozó adatlapján és változásnaplójában az új érték; a nyomtatott iratban a
kezdet, vége és bér.

## 2026-12-01 — Mappa-kérdés: meghosszabbítás lejárat nélkül

**Cél:** az előző bejegyzés megfigyelésének javítása. Meghosszabbítási ügynél
lejárat (`expiration_of_rp`) nélkül a „Melyik dolgozói mappába?” kérdés azt írta,
hogy nincs nyitott ügye, és egyedül `02_Kiadasok`-at ajánlott.
**Változás (`v10.117`):** `celmappa.js`: új `javaslatok()` — ilyenkor a
`01_Hosszabbitasok` meglévő, mostani vagy későbbi hónapmappái közül lehet
választani, kiadási mappát nem ajánl; a kérdés `nincsLejarat` jelzést kap, a
`docgen.js` párbeszéde ennek megfelelő szöveget mutat (töltsd ki a lejáratot,
generáld újra). A munkamenetre megjegyzett válasz kulcsa `empId|lejárat`.
**Miért / döntés:** a hónapot nem találjuk ki (pl. a mai hónap): az a lejárattól
függ, ezért csak meglévő hónapmappát lehet választani, vagy kihagyni. A kulcsba
került lejárat miatt egy „kihagyás” után kitöltött lejárattal az irat már a
helyes hónapba megy, nem hagyódik ki csendben; egy menetben továbbra is egyszer
kérdez. Ügy nélküli és kiadási esetben a javaslatok változatlanok.
**Tesztek:** `node test/run-all.js` zöld; `celmappa.test.js` +4 eset (18).
Headless Chrome + CDP (az előző próbaszkript, `2026.12` hónapmappával): a
kérdés szövege és egyetlen javaslata (`01_Hosszabbitasok\2026.12\Kis Anna`)
helyes, az iratok oda kerültek; 18/18.
**Nyitott / következő:** az éles gépen egy lejárat nélküli meghosszabbítási
ügy generálásakor a kérdés szövege és a felkínált hónapok.

## 2026-12-01 — Egyedi ügyek iratai az Ügyek listából

**Cél:** egyedi (nem tömeges) ügyeknél ne kelljen a Dokumentumok fülön
dolgozónként keresni és sablont válogatni: az Ügyek listán sorok kijelölése →
a beállított lista szerinti iratok. Döntések (AskUserQuestion): belépő a lista
kijelölése ÉS a részletező gombja; lista kulcsa ügytípus + engedélytípus;
összesítő ablak megerősítéssel. Terv: `plans/TERV-egyedi-iratgeneralas.md`.
**Változás (`v10.116`):**
- `CaseTypes`: `purposeTemplates` (kiadás/meghosszabbítás célonként saját
  lista), `templatesFor` / `setTemplatesFor` / `hasOwnTemplates` /
  `templateLists`. Saját lista nélkül a típus alaplistája öröklődik — a régi
  config változatlanul működik.
- `BulkCase.openTemplates`: a legördülő a típus × cél listákat is kínálja;
  „Nincs saját listája — …” jelzés, az első módosítás saját listát csinál,
  „Vissza az alaplistához”.
- `docgen.js`: `renderDocs(..., csak)` szűrő és `generateFor({ sablonokDolgozonkent })`
  — dolgozónként más sablonlista. Paraméter nélkül minden pár, mint eddig.
- Új `js/modules/cases/case-docs.js` (`CaseDocs.terv`, `CaseDocs.open`):
  összesítő ablak, dolgozónként az ügye(i) listájának uniója előre bejelölve,
  „+ sablon hozzáadása…”, figyelmeztetés (nincs engedélytípus, üres lista,
  nem található sablon), eredmény + hiánynapló gomb.
- `cases-view.js`: jelölőnégyzet-oszlop az Ügyek listán (`docgen.generate`
  joggal), „Iratok a kijelöltekhez (N)”, részletezőben „Iratok elkészítése”.
**Miért / döntés:**
- A kijelölés minden rajzoláskor a **látható** listára szűkül (mint a
  kötegjelölés): a szűrő mögé került ügy ne generálódjon észrevétlenül.
- A „Melyik dolgozói mappába?” kérdés ugyanazt a párbeszéd-réteget használja,
  és lecseréli az összesítőt. Ezért a generálás végén, ha az ablak eltűnt,
  újranyílik az eredménnyel (`keret()`). Böngészőben próbálva.
- Nincs PDF gomb az ablakban (A1: DOCX a fő út), és nincs köteg (`batchId`):
  az ügyek egyediek maradnak.
**Tesztek:** `node test/run-all.js` zöld; új `test/case-docs.test.js` (13
eset: öröklés, saját üres lista, null-visszaállítás, mentés–visszatöltés,
régi config, `templateLists`, a `terv` uniója/figyelmeztetései). Headless
Chrome + CDP, próba mód, OPFS sablon- és kimeneti mappával (eldobható
szkript): 18/18 — jelölőnégyzet nem nyitja az ügyet, előbejelölés célonként
és alaplistából, átjelölés + hozzáadás, 3 docx a `02_Kiadasok\<név>\01_Elokeszitett`
alá, a mappa-kérdés után újranyíló eredmény, részletező gomb, sablon-párbeszéd
örökölt → saját lista, `generateFor` szűrő nélkül 2×2.
**Megfigyelés (nem javítva, régebbi):** meghosszabbítási ügynél lejárat
(`expiration_of_rp`) nélkül a `celFor` kérdez, és a szövege „nincs nyitott
kiadási vagy meghosszabbítási ügye” — van, csak a lejárat hiányzik; az
egyetlen javaslat `02_Kiadasok`.
**Nyitott / következő (az éles gépen):**
1. Ügyek → Áttekintés → *Ügytípus-sablonok…*: a legördülőben a „… kiadása —
   alaplista” és a célonkénti sorok; egy célnál módosítás → mentés → újranyitva
   „Saját lista”.
2. Ügyek lista: két kérelem kijelölése → *Iratok a kijelöltekhez (2)* → az
   előbejelölés a beállított lista szerint → generálás → a fájlok a dolgozók
   `01_Elokeszitett` mappájában. Indulás után az engedélykérés (sablonmappa,
   kimeneti mappa) a gombra rendben jön-e.
3. Egy ügy részletezőjéből *Iratok elkészítése*.

## 2026-11-17 — PR #4 és #3 be; Felület és kimenet: A1, A2, A4

**Cél:** a PR #4 beolvasztása és tagelése; a PR #3 tervének átnézése, majd az
implementáció kezdete (a döntések: A1 + A2 + A4, PDF elrejtve, nézetváltás
szint + személy, #3 squash a `main`-re).
**Változás:**
- PR #4 rebase and merge → `v10.111` (a javítás) és `v10.112` taggel.
- PR #3: helyben squash-olva a `main`-re (`v10.113`), hogy a hook léptessen; a PR
  lezárva megjegyzéssel. A `belso-szerver` ág megmaradt (a felülírását nem engedtük).
- `v10.114`: **A1** — a fő gomb „Iratok elkészítése” (DOCX), a PDF a Szakértő
  módban utólagos gomb (`docgen.js`, `bulk-case.js`), a PDF-összefűzés kártya
  `expert-only`. **A2** — `ui.expert` jog (`roles.js`), `Auth` nézetváltás
  (`setViewAs`, `viewingAs`, `viewer`, `realRole`, `canViewAs`), fejlécgomb +
  lila sáv (`app.js`, `index.html`, `login.css`), `body.ui-simple`. **A4** —
  `onSaveState` a három tárolóban, „Mentve ✓ óó:pp” a fejlécben.
**Miért / döntés:** a részletek a `plans/TERV-felulet-es-kimenet.md` 7. fejezet
végén („Ahogy megépült”). A legfontosabb: a nézetben a szerző a valódi fiók, a
Hosszabbítások rögzítése tiltott, és csak memóriában él (nincs újratöltés).
**Tesztek:** `node test/run-all.js` zöld. Új: `auth.test.js` (nézetváltás, 9 eset;
`ui.expert` a mátrixban), `roles.test.js` (az élő config csak az adminnak adja),
`employee-repo.test.js` (mentés-állapot a mentés alatti módosításnál),
`auto-tests.js` (a fő gomb `pdf: false`, nincs PDF-es generálás gombon).
Böngészőben (headless Chromium, próba mód + memóriabeli fiókok) kipróbálva: a
nézetváltás, a sáv, a fülek szűkülése, a visszalépés és a mentés-jelző. **Nem
próbált:** a Dokumentumok munkaterülete (sablonmappa kell hozzá) — a fő gomb
felirata és a „PDF készítése…” gomb csak forrásszinten ellenőrzött.
**Nyitott / következő:**
- Céges gépen: (1) egy irat generálása → csak .docx, szkript nem kerül a
  mappába; adminnal a „PDF készítése a kész iratokból…” odamásolja. (2) Megnézem
  úgy, mint → Ügyintéző: a PDF-összefűzés kártya eltűnik. (3) A fejlécben a
  „Mentve ✓” egy mező átírása után.
- D1 (az egyszerű mód köre) és D4 (a próbázó kollégák) — az A3 előtt.
- A `showGenConfirmDialog` (`docgen.js`) halott kód, senki nem hívja — nem töröltem.
- A tervben a hamis ütközés javítása (A0) céges gépen még ellenőrizendő.

## 2026-11-14 — A hamis „valaki más közben írt” gyökéroka és javítása

**Cél:** a figyelmeztetés egyedül dolgozva is megjelent — gyökérok és javítás.
(A belső szerverre költözés fejlesztési terve a `belso-szerver` ágon van:
két terv: `plans/TERV-belso-szerver.md` és `plans/TERV-felulet-es-kimenet.md`, draft PR #3.)
**Változás:** `v10.111` — `employee-repo.js` (`createFileBackend.save`),
`case-repo.js`, `transfer-repo.js`, `test/employee-repo.test.js` (+4).
**Miért / döntés:**
- **A gyökérok:** a fájl-háttér az írás UTÁN, az élő gyorsítótárból vette a
  „mit láttam utoljára” lenyomatot. Ha az írás alatt (Z:-n lassú) a felhasználó
  tovább szerkesztett, a lenyomat olyat írt le, ami nem került a fájlba → a
  következő mentés a saját előző írását vette ütközésnek, és újratöltésig minden
  mentés elbukott. 300 ms-os hamis írással reprodukálva.
- Javítás: szöveg + lenyomat egy pillanatban, az írás előtt; a háttér a
  mentéseket sorba állítja; a repók változás-számlálója őrzi a `dirty`-t (a
  `flush()` eddig kihagyhatta a mentés alatt jött módosítást).
- A felhasználó döntése (D1): a javítás a `main`-re is menjen, ne várjon az ágra.
**Tesztek:** `node test/run-all.js` zöld. Az új 4 tesztből a régi kódon 3 bukik.
Böngészőben, hálózati meghajtón nincs ellenőrizve.
**Nyitott / következő:**
- **Céges gépen:** Nyilvántartás → két-három dolgozónál 5–6 mező gyors egymás
  utáni átírása → nem jöhet „valaki más közben írt”. Ha mégis jön: a napló
  `REPO_UTKOZES` sora kell (kinek a nevét írja ki).
- A terv 8. fejezetének D2–D6 döntései nyitottak (a `belso-szerver` ágon).

**Utólag (csak a `belso-szerver` ágon):** a terv **kettévált** —
`plans/TERV-felulet-es-kimenet.md` (felület, DOCX, a hamis ütközés javítása,
szervertől független javaslatok; a `main`-re szánt munka, A0–A6) és
`plans/TERV-belso-szerver.md` (párhuzamos mentés a szerveren, S1–S5). Mindkettő
saját D1–D4 döntéslistával, jóváhagyásra vár. A PR #4 2026-11-17-én beolvadt
(`v10.112`, taggel); az ág erre a `main`-re van húzva. Az ágon nincs
verziólépés és tag (a hookok kikapcsolva).

## 2026-11-12 (3.) — Munkaviszony megszűnése: EH-űrlap; engedélytípus az ügy nevében

**Cél:** (1) a megszűnés-bejelentés EH-fülén a tartózkodási kérelem adatlapja
állt — explorer.py-jal felmérni és lecserélni (a menedékes változat NEM kell);
(2) az Ügyek listában a tartózkodási engedélyes ügyek nevében az engedély
típusa is látszódjon.
**Változás:** `v10.107` — `eh-forms.js` (`MEGSZUNES_ROWS`, `fallbackCase`),
`case-eh.js` (`fromCase: 'trigger'`, tartalék jelzéssel), teszt, README, TERV-enterhungary 14.
`v10.108` — `case-types.js` (`Nemzeti Kártya tartózkodási engedély`, új
`foglalkoztatasi` cél), `cases-view.js` + `cases.css` („típus?” jelvény a cél
nélküli engedélyes ügyön), `case-form.js` súgószöveg, TERV-kimenet 4.4.
A PyDS-ben `explorer.py` új profil: `--case-type munkaviszony_megszunes`.
**Miért / döntés:**
- Az explorer szerint a megszűnés két lapja (`bejelentes`, `bejelentes-foglmegszunes`)
  **mezőnévre azonos** a megkezdésével; a dátum-rovat neve is `fogalkoztataskezdete`
  maradt, csak a címkéje „Foglalkoztatás megszűnése”, és nem kötelező. Ezért a sorok
  a megkezdéséből képződnek (`map`), nem másolatként.
- Engedélyszám: az EH mintája `106-x-...` (iktatószám), de a felhasználó javítása
  szerint megszűnéskor többnyire **már van engedély, annak száma kell** →
  `number_of_rp`, és csak ha üres, a legutóbb engedélyezett kérelem iktatószáma.
- Az ügy neve már 10-29 óta a célból jön (`CaseTypes.title`), de **csak ha a cél
  meg van adva** — a régebbi ügyeken nincs, és semmiből nem következtethető ki
  (az EH-panel jogcímválasztója nem mentődik). Ezért jelvény jelzi, hogy
  szerkesztésben pótolható. Az utótag marad „kiadása / meghosszabbítása”
  (a többi ügynév nyelvtanához igazodva).
**Tesztek:** `node test/run-all.js` zöld (`eh-forms` +2, `cases` +1 állítás).
Felület böngészőben nincs ellenőrizve.
**Nyitott / következő:**
- **Céges gépen:** egy *Munkaviszony megszűnésének bejelentése* ügy → Enter Hungary
  fül: két lap (Bejelentés / Foglalkoztatás megszűnése), az engedélyszám a
  nyilvántartásból, a dátum a kilépés napja. Ügyek lista: a régi engedélyes
  ügyeken „típus?” jelvény → Szerkesztés → tartózkodási cél → a név frissül.
- Az EH-n maradt piszkozat (**20178893**, explorer-futás) kézzel törlendő.
- Magyar Kártya cél nincs felvéve (nem kérték); egy sor a `CASE_PURPOSES`-ben.

**Utólag, ugyanaznap (`v10.109`):** a felhasználó javítása — a Nemzeti Kártya
címkéje marad „Nemzeti Kártya” (mint az EU Kék Kártyáé, „tartózkodási engedély”
nélkül). A bejelentésnél az előnév (2×), az előző családi és utónév ne adjon
adatot: ezek a megkezdés űrlapjában sem voltak, a megszűnésében sincsenek —
most teszt is őrzi mindkettőt. Az útlevél szerinti utónév (EH-n kötelező) marad.

**Utólag 2. (`v10.110`):** visszamenőleges típus-pótlás — `CaseForm.openPurposes`:
minden cél nélküli kiadási/hosszabbítási ügy egy ablakban, soronként legördülővel
(„később” = marad). Nyitja a „típus?” jelvény (a sort nem) és az eszközsor
**Típus pótlása (N)** gombja. `CaseRepo.update(id, { purpose })` a lezárt ügyön is
megy, a határidőhöz/lezáráshoz nem nyúl (`cases` +1 teszt). Fej nélküli Chromium,
`tools/ui-proba.html`: 3 ügy → 2 kiválasztva → nevük frissül, gomb (1), JS-hiba nincs.
Céges gépen: Ügyek → Típus pótlása → régi ügyek típusa.

## 2026-11-12 — Új gép: adatmappa választása a belépőképernyőn (R1)

**Cél:** a `TERV-szerver-es-audit.md` R1-e: új gépen ne kelljen a próba mód →
Nyilvántartás → mappa → újratöltés → engedély kerülő.
**Változás (`v10.106`):** `registry-view.js` (`restore()` mappa nélkül nem lép
próba módba; `valasztMappa` / `vanAdat` / `useDataDir` kiexportálva),
`login.js` (`renderNoFolder`: mappaválasztó gomb, várt útvonal, üres mappa
elleni védelem; `gate()` munkamenet csak betöltött fiókfájllal),
`test/indulas.test.js` (+3 eset), README „Első használat”, a terv 7. fejezete.
**Miért / döntés:** a kártya új gépen meg sem jelent, mert a `restore()`
csendben próba módot kapcsolt, és a kapu próba módnál azonnal elenged. Üres
mappán az app „Első indulás”-t mutatott volna (párhuzamos, üres
nyilvántartás) — 15–20 gépen a `data` szülőjének kijelölése várható hiba, ezért
csak kifejezett gombra kezd újat. A felhasználó: kb. 15–20 fő, a szerver
időpontja ismeretlen, a gyökér `Z:\23_HARMADIK_ORSZAGBELI_MUNKAVALLALOK\`.
**Tesztek:** `node test/run-all.js` zöld. Fej nélküli Edge-ben a kapu a
„betöltés…” állapotban marad — a régi kóddal is, tehát a mérési környezet
korlátja; a felület böngészőben nincs ellenőrizve.
**Nyitott / következő:** céges gépen, **új böngészőprofillal** (vagy InPrivate
helyett egy másik Edge-profillal): indulás → „Az adatmappa még nincs beállítva”
kártya, a kiírt útvonal `…\08_DocGen\DocGen-main\data` → *Adatmappa
kiválasztása* → a `data` mappa → engedély → a fiókválasztó jön, újratöltés
nélkül. Próbaként a `23_HARMADIK_…` gyökeret választva hibaüzenet jöjjön, ne
„Első indulás”. Utána: R2 (egy gyökér, 1 engedély 3 helyett) döntése; SheetJS-frissítés.

## 2026-11-12 — Hosszabbítások: olvasható hover; terv: új gép, IT-audit, szerver

**Cél:** (1) a Hosszabbítások listában a már nem hosszabbítható (sötét) sorok
hoverkor olvashatatlanok; (2) terv arra, hogy új gépen nehéz az adatmappa
beállítása, az IT-nak be kell mutatni az appot (audit), és szerverre kerül.
**Változás:** `css/hosszabbitas.css` — hover-szabály a sávos sorokra;
új `plans/TERV-szerver-es-audit.md`; CLAUDE.md tervlista. (`v10.105`)
**Miért / döntés:** a `vendor/client-picker.css` a `hosszabbitas.css` UTÁN
töltődik, azonos specificitással, így hoverkor a világos háttere nyert, a
sáv fehér betűje maradt. Hoverkor a szöveg sötétre vált (mint a kijelölt
soron). A terv lényege: a `file://`-os nehézség a böngésző engedélymodelljéből
jön, a szerver megszünteti — ezért most csak az olcsó R1 (mappaválasztó a
belépőképernyőn) javasolt, az auditot a célállapotra kérjük. Audit-lelet:
`vendor/xlsx.full.min.js` = SheetJS 0.18.5, CVE-2023-30533 és CVE-2024-22363.
**Tesztek:** `node test/run-all.js` zöld. A hover csak böngészőben látszik.
**Nyitott / következő:** céges gépen: Hosszabbítások fül → egy „Nem adható”
vagy „Lejárt” sorra húzott egér mellett a szöveg olvasható-e. A terv 6.
fejezetének kérdései (K1–K3 a felhasználónak, K4–K8 az IT-nak); SheetJS-frissítés.

## 2026-11-10 — „Mai nap” nem ragad be többé (TAJ-meghatalmazás dátuma)

**Cél:** a TAJ-meghatalmazás PDF-en mindig 2026.08.17 volt a dátum.
**Változás:** `js/modules/docgen.js` — a `global_mai_nap` beállítás most
`{ ertek, nap }`; betöltéskor csak akkor él, ha a beállítás napja ma van,
különben a mai dátum. (`v10.104`)
**Miért / döntés:** a hiba nem a PDF-sablonban volt: a „Mai nap” kártya
kézi értékét (vagy a „Ma” gombot) az app örökre elmentette, és minden
indításkor visszatöltötte — így minden `{{mai nap}}` / `mai nap` mező
(docx is, PDF is) a 2026.08.17-én rögzített dátumot kapta. A régi,
szövegként mentett érték automatikusan érvénytelen (nincs `nap`-ja).
**Tesztek:** `node test/run-all.js` zöld. A felületi viselkedés Node-ból
nem ellenőrizhető.
**Nyitott / következő:** céges gépen frissítés után: DocGen fül → a „Mai nap”
kártyán a mai dátum látszik-e, és a generált TAJ-meghatalmazáson is az.

## 2026-11-05 — K2-döntések az engedély-hosszabbításról: terv és megvalósítás

**Cél:** a hosszabbításról szóló vezetői döntés (ma: HRBP → K2 → HRBP →
ügyintéző, e-mailben és Excelben) a DocGen-be kerüljön: a K2 dönt, a
közvetlen vezető olvas, a HRBP mindent lát és helyettesíthet, sávos lista,
napló és offline értesítés. Előbb terv (két Ask-kör), aztán „ellenőrizd
aprólékosan, majd egy run-ban implementáld”.
**Változás (`v10.103`):** `plans/TERV-hosszabbitasi-dontesek.md` (terv + 9.
fejezet: ellenőrzési javítások és eltérések). Új: `js/services/hosszabbitas.js`
(sávok, csak hozzáfűzéses napló `data/docgen-hosszabbitas.json`, kör, ki
dönthet, listák, ügyintézői teendők, `ertesitesek()`),
`js/modules/hosszabbitas-view.js` („Hosszabbítások” fül, döntési ablak,
előzmény, fejléc-csengő + Összesítő, Beállítások-kártya), `css/hosszabbitas.css`,
`test/hosszabbitas.test.js`. Módosult: `roles.js` (4 új jog, a `megtekinto`
seed-neve „Vezető”), `leaders.js` (`FIELDS` = közvetlen vezető + K2, az
átnevezés mindkettőt viszi), `case-types.js` (ablak −90/−45/−15),
`case-repo.js` feliratai, `cases-dashboard.js` + `cases-view.js` (Indítható /
K2-döntés teendő / „Nincs még ügye — K2 döntésre vár”), `case-form.js`
(`note` előtöltés), `registry-view.js` (napló- és config-háttér, költöztetés),
`employee-form.js` + `xlsx-io.js` (K2 lenyíló lista, import-jelzés), `app.js`,
`index.html`, README (új szakasz + vezetői útmutató), `TERV-fiokok.md` 4.
(NTFS-sor).
**Miért / döntés:** a felhasználó két kérdéskörben döntött (terv 2.): a
`hr_k2` mező kötődik fiókhoz (a `Leaders` mintájára); közös mappa, később
NTFS; a sávok 179–120 (a „179–20” elírás volt), és az `rp_hosszabbitas`
ablaka **-90/-45/-15**-re áll (a 90/45/15 egy forrásból jön); a döntés
bármikor módosítható, de futó ügynél erős, nyugtázandó jelzés jár hozzá;
Igen/Nem + opcionális indoklás, a mezők adatként; a közvetlen vezető csak
olvas; a K2 helyettese dönthet; az ügyintézőnél teendő + egy kattintás.
Saját tervezői döntések: **külön, csak hozzáfűzéses
`docgen-hosszabbitas.json`** (sok író; NTFS-ben ez az egyetlen fájl, amit a
vezetők írnak). Párhuzamos írásnál **összefésül**, ami a TERV-adatbiztonsag 7.
alól tudatos kivétel, mert eseménynaplónál nincs ütközés. A **kör** az utolsó
lezárt hosszabbítási ügy óta tart, új azonosító nem kell. Az értesítéseket
kiszámoljuk, nem tároljuk. A „Nem” döntést az ügyintéző veszi át `noRenewal`-ba,
mert a K2 nem ír a dolgozói fájlba.
A nyitott kérdések egy második körben lezárultak (terv 2., második
táblázat): 10–50 vezető lesz, és mind eléri a mappát (ezért bevezető
útmutató kell); a HRBP a saját dolgozóiról kap értesítést, egy kapcsolóval
mindenkiéről; a jegyzet közös; az átvételt a legfőbb admin végzi (a januári
lejárók döntései már megvannak); a napló megőrzése egyelőre korlátlan; 14
napon belül és lejárt engedélynél csak listás jelzés van; a tartózkodási cél
korlátja nem kell; a HRBP forrása és a tényleges nap nem kötelező.
Az ellenőrzéskor javítva (terv 9.): az ablak-migráció felesleges (a beépített
ügytípus ablaka mindig a seedből jön); a lezárt kör döntése 30 napig a 2.
listán marad, különben az „Engedélyezve …-ig” sosem látszana; az
eseményértesítések 30 napig élnek (különben másik gépen évek eseményei jönnek
újként); az „új dolgozó került hozzád” csak K2-csere, nem első kitöltés.
**Tesztek:** `node test/run-all.js` — minden készlet zöld (új: 37 teszt a
`hosszabbitas.test.js`-ben; a `cases.test.js` az új ablakra frissült). Böngészőben
(próba mód, memóriabeli adat, `.claude/launch.json` `docgen` szerver): fül,
sávok, döntés, módosítás futó ügynél (indoklás nélkül elutasítja), nyugtázás,
Összesítő, Áttekintés-blokkok, átvétel, Beállítások-kártya, K2-fiók szűkített
nézete — konzolhiba nélkül.

**Nyitott / következő:**
- **Céges gépen, kézzel** (terv 6. vége): belépés K2-ként → Összesítő → döntés
  → HRBP-ként az értesítés → K2-módosítás futó ügynél → nyugtázás →
  ügyintézőként „Indítható” → ügy lezárása → K2-ként „Engedélyezve …-ig”; két
  böngészőablakban egyszerre két döntés, mindkettő megmarad.
- Az élő configban az admin nevezze át a „Csak megtekintő” szintet „Vezető”-re
  (a seed-név csak új telepítésre hat), és ellenőrizze a szintek rácsán az új
  jogokat (a beépített szintek frissítéskor megkapják).
- Bevezetéskor: a HR töltse ki a `hr_k2` mezőt (Frissítés törzsszám alapján),
  az admin rögzítse a már meghozott (januári) döntéseket forrással.
- Nem épült meg (javaslat volt): 7.4 mutató, 7.5 kapacitás-előrejelzés, 7.8
  egységes sávszínek, 7.9 horizont; a 2. fázis vezetői kivonata.

## 2026-11-04 (4.) — Ügy → dolgozó adatlapja; az adatlap újratervezése

**Cél:** (1) az Ügyek fülön az ügyből a dolgozó nevére kattintva az adatlapja
nyíljon; (2) a dolgozói adatlap (a szerkesztés előtti, csak olvasható
összesítő) „átláthatatlan, nehezen értelmezhető, nem áll kézre” — újratervezés.
**Változás:** (1) `v10.101`: `cases-view.js` — a fejléc neve gomb (`#cv-emp`),
`EmployeeSummary.open`-t hív (párbeszéd, az ügy nyitva marad). (2) `v10.102`:
`employee-summary.js` újraírva, `registry.css` `es-*` blokk; README „Összesítő lap”.
**Miért / döntés (2):** a régi lap 3 oszlopos rácsa soronként keverte az össze
nem tartozó mezőket; az „Azonosítók” blokk üres „Azonosító —” sort mutatott,
alatta külön „Hatósági azonosítók” (az ismert azonosítók értéke a saját
mezőjükben is áll → csak az ismeretlen típus marad külön); a lényeg (lejáratok,
nyitott ügy) görgetés után jött; a lakcím 5–10 sor. Most: fejléc (név +
tények) → 3 csempe (engedély, útlevél: piros lejárt / borostyán ≤ 90 nap — a
hosszabbítási ablak; legsürgősebb nyitott ügy) → témakártyák `columns: 2`-ben,
rögzített olvasási sorrenddel (`SORREND`, ismeretlen csoport a végére) → ügyek.
A címek a számított mezőből egy sorban (`CIM`); a „Minden mező” (a régi
`emp_summary_empty` beállítás) az üreseket és a darabokat is mutatja. A
párbeszéd max. 1000 px (`.es-dialog`). A relatív napszám csak közeli/lejárt
dátumnál.
**Tesztek:** `node test/run-all.js` zöld (az adatlapnak nincs Node-tesztje — DOM).
Headless Chrome + CDP, próba mód, 1100 és 760 px: 10/10 — név-gomb, adatlap az
ügy fölött, fejléc, csempék színe, kártyasorrend, egysoros cím, nincs üres
azonosító-sor, „Minden mező”, sorra / csempére kattintva a szerkesztő a mezőnél.

**Nyitott / következő:**
- **Céges gépen:** valódi dolgozókon megnézni (hosszú nevek, sok kitöltött
  HR-mező, kilépett dolgozó); a felhasználó visszajelzése a csoportsorrendre.
- Lehetséges folytatás, ha kérik: az adatlap ügy-soraiból vissza az ügyre.

## 2026-11-04 (3.) — Javítás: a bejelentés a kérelem SAP-adataiból indul

**Cél:** a felhasználó javította az előző bejegyzés három feltevését: (1) a
munkaviszony kezdetét a SAP-táblázatnál adja meg (Új belépés), nem a
bejelentésnél; (2) a bejelentés határideje a döntés kiadásától fut; (3) a
bejelentés nem kap iktatószámot — az új ügy űrlapjának iktatószám-mezője
megtévesztő volt. Kérdése: a több kolléga SAP-dátumai visszamennek-e a DB-be?
**Válasz a kérdésre:** **nem mentek** — csak az xlsx-be. Most igen.
**Változás (`v10.100`):** `CaseRepo.setSap` (`c.sap = { kilepes, belepes }` a
kérelemre, csak érvényes nap), a SAP-párbeszéd ezekkel nyílik, mentéskor előbb a
DB-be ír. `CaseRepo.bejelentesInditasa`: kérdés nélkül, `kerelemId`-vel,
`triggerDate` = döntés napja → határidő +5 nap; a gomb nem nyit űrlapot.
`munkaviszony_bejelentes` kezdő napja: „Döntés kiadásának napja”. EH-panel: a
`kezdet` a kötött kérelem `sap.belepes`-e (nincs `employment_start`-tartalék), a
`hatarozat` a kötött kérelem iktatószáma. README, TERV-enterhungary 13.1,
TERV-kimenet 6.3.
**Miért / döntés:**
- A „döntés kiadásának napja” = a kérelem `closedAt`-je (a lezáráskor megadott
  nap, a SAP-táblázat „Dokumentum dátuma”). A SAP-párbeszéd nem kérdezi külön.
- Új belépés nélkül is elindul a bejelentés (a határidő fut), de figyelmeztet.
- Az általános ügyűrlap iktatószám-mezője bejelentésnél is megmaradt („elvileg”
  nem kap számot) — csak a bejelentés indítása nem kérdezi.
**Tesztek:** `node test/run-all.js` zöld (`cases` +2: `setSap`, `bejelentesInditasa`;
`eh-forms`: kötött / kézi kérelem, nincs tartalék). CDP, próba mód: két kolléga
SAP-dátumai mindkét kérelemre visszaírva, újranyitáskor előtöltve; a bejelentés
párbeszéd nélkül, határidő 11-09 (döntés 11-04 + 5), kezdet = a kolléga Új
belépése, engedélyszám = a kérelme iktatószáma; SAP nélkül figyelmeztet. 11/11.

**Nyitott / következő:**
- **Céges gépen:** egy valódi napon (több döntés) SAP-táblázat → bejelentések.
- A régi (11-04 délelőtti) változattal esetleg kézzel nyitott bejelentés-ügyek
  `triggerDate`-je a munkaviszony kezdete — az új címke alatt a döntés napja
  kellene oda; ha van ilyen, kézzel javítandó.

## 2026-11-04 (2.) — Munkaviszony-bejelentés az EH-panelen, EH-szám visszaírása

**Cél:** a munkaviszony megkezdésének bejelentéséhez kellő EH-rovatok legyenek a
programban (a felhasználó két mentett EH-lapja alapján), és a bejelentés
EH-száma legyen visszaírható. Előnév (2×) és előző családi/utónév nem kell.
**Változás (`v10.99`):** `eh-forms.js`: `BEJELENTES_ROWS` (39 rovat, két lap) +
`rowsFor(tipus, jogcim)`, `cegforma` / `cegjegyzekszam` az `EH_EMPLOYER`-ben.
`case-eh.js`: a `munkaviszony_bejelentes` ügy EH-fülén a bejelentés űrlapja
(jogcímválasztó nélkül); új `fromCase`: `hatarozat`, `kezdet`; **EH-szám mező a
panel fejlécében** minden ügynél (EH-oldal címe is beilleszthető → `EH<szám>`).
Kérelem teendőlistája: „Bejelentés az EH-n…” gomb (`CaseRepo.bejelentesUgye`).
README, TERV-enterhungary 13.
**Miért / döntés:**
- A bejelentés **külön ügy** (a meglévő típus): saját EH-szám egyediség-
  ellenőrzéssel, kereséssel. A kérelemre írt második szám mindezt megkerülte volna.
- A „tartózkodásra jogosító engedély száma” (EH-minta `106-…`) = az engedélyezett
  kérelem **iktatószáma**: a bejelentéskor még nincs kártya, csak határozat.
- Az EH-szám `EH` előtagja: az EH saját súgó-levelének tárgya a mentett oldalon
  `EH20122102`, az új ügy űrlapjának mintája is `EH…`.
- A nemzetiség is kimaradt (nem kötelező, kézi lista, a képernyőn nem látszott).
**Tesztek:** `node test/run-all.js` zöld (`eh-forms` +6: kötelező rovatok
forrással, kihagyott mezők, `rowsFor`, cégjegyzékszám, URL → EH-szám, ügyből jövő
értékek; `cases` +1: `bejelentesUgye`). Headless Chrome + CDP, próba mód
(eldobható): teendő-gomb → új ügy űrlap a típussal → EH-fül 39 rovattal,
határozat/kezdet/cégadat helyes, URL-ből `EH20122004`, ütköző szám visszadobva,
második kattintás a meglévőt nyitja; kérelemnél a jogcímválasztó marad. JS-hiba nincs.

**Nyitott / következő:**
- **Céges gépen:** egy valódi bejelentésen végigmenni — a `cégforma` (`Kft.`)
  elfogadható-e, és a „tartózkodásra jogosító engedély száma” tényleg a
  határozat iktatószáma-e (az EH-minta erre utal, megerősítés nincs).
- Ha kérik: a `bejelentes` teendő pipálása a bejelentés-ügy beküldésekor.

## 2026-11-04 — SAP-táblázat: több ügy egy táblázatban

**Cél:** egy nap az OIF 7 egyedi ügyben döntött — ezek egy SAP-ticket
táblázatába kerülhessenek (nem tömeges ügyintézés).
**Változás (`v10.98`):** a SAP-párbeszéd (`CaseForm.openSap`) soronként egy ügy,
saját Kilépés / Új belépés: a nyitó ügy, alatta kijelölve az aznap döntött,
nyitott `sap` teendős engedélyezett ügyek; a más napiak lenyitható részben,
kijelöletlenül. `CaseXlsx.sap` tételtömböt kap (`[{ c, kilepes, belepes }]`),
a `hianyzik` soronként `{ nev, oszlopok }`; `sapFilename(ugyek)`. README: új
alfejezet (Ügyek → SAP-táblázat); TERV-kimenet 6.3 + 8. fejezet.
**Miért / döntés:**
- Nincs új belépési pont (lista-kijelölés, tömeges panel): a meglévő gombból
  egy kattintás, az aznapiak előre kijelölve — ez a 7 döntéses eset.
- Több ügy → **letöltés**, nem dolgozói mappa: az a személyi anyagba kerül, a
  többiek adatai nem lehetnek benne. Egy ügy → változatlanul `01_Elokeszitett`.
- A más napiak azért vannak csukva: a teendőlista előtti régi engedélyezett
  ügyek `sap` teendője mind nyitott, a fő listát elárasztanák.
- Nem készült: „dátum mindenkinek” gomb, a `sap` teendő automatikus pipálása.
**Tesztek:** `node test/run-all.js` zöld (`case-xlsx` +1: két sor, saját
dátumok, hiány név szerint, „2 fő” fájlnév). Headless Chrome + CDP, próba mód
(eldobható, nincs a repóban): 9/9 — aznapiak kijelölve, nyitó ügy tiltva, kész
SAP-os nincs a listán, más napos külön, 3 fős letöltés helyes sorokkal, egy ügy
a régi néven; JS-hiba nélkül.

**Nyitott / következő:**
- **Céges gépen:** egy engedélyezett ügy → SAP-táblázat → látszanak-e az aznap
  döntött ügyek kijelölve; a „Más napon döntött…” rész hossza (ha sok régi ügy
  van benne, azokon érdemes a „SAP-ticket leadva”-t kipipálni).
- Ha a felhasználó kéri: közös dátum gomb, vagy a `sap` teendő pipálása az összes
  kijelölt ügyben egy lépésben.

## 2026-11-03 (3.) — HRBP-hozzárendelés a törzsszámos frissítéssel

**Cél:** a dolgozók HRBP-je is táblázatból jöjjön, a vezetőével azonos
módszerrel: fiók nélküli névnél jelzés, de az adat ne vesszen el.
**Változás (`v10.97`):** új seed-mező `hr_hrbp` („HRBP”, `hr_belso`, a Közvetlen
vezető után; az adatbekérőből kizárva, mint a `hr_time_admin`/`hr_k2`). A
`planUpdate` vezetős különesete általános lett: `fiokMezok` paraméter (mező →
`canonical` + figyelmeztetés); az `updateFile` adja a vezetőét (`Leaders.canonical`)
és a HRBP-ét (`hrbpFiok`: a beépített `hrbp` szintű fiókok). Teszt-mezőlisták
(`schema`, `schema-from-xlsx`) bővítve; README.
**Miért / döntés:**
- Mező kellett: a HRBP eddig csak szint volt, dolgozóhoz semmi nem kötötte. A
  seedbe került, mert az `addMissingSeedFields` a mentett sémába is felhozza.
- HRBP-fiók = `role === 'hrbp'` (ponytail-megjegyzéssel): ha saját HRBP-szint is
  lesz, a szintek listája kell oda.
- A HRBP-mező a dolgozói űrlapon sima szövegmező (a vezetőé fiókválasztó) — nem
  kérték; a láthatóságot sem köti (a HRBP amúgy is mindent olvas).
**Tesztek:** `node test/run-all.js` zöld. CDP-próba +4 lépés memóriabeli fiók-
háttérrel (HRBP- és vezetői fiók): „HARBE PIROSKA” → „Hárbé Piroska”, „vezeto
peter” → „Vezető Péter”, nem fiók → jelzés + beírás — 21/21, JS-hiba nélkül.

**Nyitott / következő:**
- Ha a céges gépen már van **kézzel felvett HRBP-mező**, a frissítés után kettő
  lesz (a kézi kulcsát nem ismerjük) — az adatot át kell vinni a `hr_hrbp`-be
  (`SchemaStore.renameFieldKey`), és a kézit törölni.
- Lásd az első mai bejegyzést (éles próba SAP-exporttal).

## 2026-11-03 (2.) — Frissítés törzsszám alapján: közvetlen vezető, placeholder-oszlopnevek

**Cél:** a közvetlen vezető is jöjjön a táblázatból; oszlopnévnek a sablonjelölő
(placeholder) legyen használható.
**Változás (`v10.96`):** `XlsxRead.readRows` a `{{kulcs}}` / `{{kulcs_en}}`
fejlécet is elfogadja (a meglévő import is). `planUpdate`: a `Leaders.FIELD`
értéke `Leaders.canonical` szerint a fiók pontos neve; nem fiók → bekerül,
tétel-megjegyzéssel (`megj`). `updateFile`: a vezető a mezőkörbe kerül, ha a
csoportja írható. README frissítve.
**Miért / döntés:** a jelölő a gépi kulcs — a Beállítások chipjéről másolható,
egyértelmű, és a mező átnevezése nem rontja el (a magyar név igen). A név
szerinti felismerés is marad. A nem-fiók vezető nem tiltott: a TERV-fiokok 10.2
az importnál így döntött, és a fiókok még nincsenek mind felvéve.
**Tesztek:** `node test/run-all.js` zöld (`xlsx` +2); a CDP-próba +3 lépés
(placeholderes vezető-oszlop, figyelmeztetés, beírás) — 18/18, JS-hiba nélkül.

**Nyitott / következő:** lásd az előző bejegyzést (éles próba SAP-exporttal).

## 2026-11-03 — Frissítés törzsszám alapján (SAP-export → meglévő dolgozók)

**Cél:** tömeges adatfeltöltés meglévő dolgozókhoz egy táblázatból (SAP-export),
törzsszám szerinti párosítással; a táblázatnak nem minden oszlopa kell.
**Változás (`v10.95`):** Nyilvántartás → új **Frissítés törzsszám alapján…** gomb.
`XlsxRead.planUpdate` (a párosítás, semmit nem ír) + `RegistryXlsxIO.updateFile`
(előnézet tételenkénti pipával); az írás a `BulkEdit.alkalmaz` (visszaolvasással),
naplóforrás `import_frissites`. README: új alfejezet a Tömeges szerkesztés után.
**Miért / döntés:**
- A meglévő import erre nem jó: az üres cella törölt volna, a hiányzó név miatt
  „hiányos” sorként kidobta volna, ismeretlen számmal új dolgozót hozhatott volna
  létre, és az adatot a 4. sortól olvassa (az adatbekérő profilja). Ezért külön
  út: fejléc az 1. sorban, adat a 2.-tól.
- A felhasználó döntései: az oszlopneveket ő igazítja (nincs oszlop → mező
  párosító felület; a felismerés a meglévő `matchByLabel`: kulcs, HU/EN név,
  jelölők); a felülírásról **tételenként** dönt → a kitöltés alapból kijelölt, a
  felülírás nem; új mező a Beállításokban vehető fel (ehhez nem kellett kód).
- A mezőkör a tömeges szerkesztésé (`BulkEdit.szerkesztheto`: név, szül. dátum,
  azonosítók, közvetlen vezető nem; jogosultság szerint). Ha az azonosítókat
  (TAJ, adószám…) is így kellene tölteni, az `addIdentifier` útján lehetne — nem
  kérték.
- A név-oszlop csak ellenőriz: eltérő név → figyelmeztetés (ékezet nélkül
  hasonlít), az elírt törzsszám ellen. Ugyanaz a dolgozó többször → csak az első
  sora számít.
**Tesztek:** `node test/run-all.js` zöld (`xlsx` +3). Headless Chrome + CDP, próba
mód (eldobható, nincs a repóban): 15 lépés — gomb, előnézet, alapértelmezett
pipák, nem található / ismétlődő / eltérő név / hibás érték, írás, napló, „mind”
pipa a felülírásra; JS-hiba nélkül.

**Nyitott / következő:**
- **Éles próba a céges gépen** egy valódi SAP-exporttal: ha minden sor „nem
  található”, a törzsszám alakja eltér (pl. a számként tárolt cellából elvesznek
  a vezető nullák) — ezt most nem kezeljük, mert nem tudjuk, előfordul-e.
- A DocGen-exportot (3 fejlécsor) is el lehet itt olvasni, de a 2–3. sora „nem
  található” sorként jelenik meg; erre a mostani adatbekérő-import való.

## 2026-10-29 (3.) — SAP-táblázat: a Kilépés és az Új belépés nincs előtöltve

**Cél:** a felhasználó javítása: a Kilépés NEM a döntés napja; mindkét dátum
szabadon szerkeszthető kell legyen.
**Változás (`v10.94`):** `case-form.js` `openSap`: a két mező üresen nyílik (eddig
a döntés napjával és a másnappal töltöttük elő); terv 6.3 javítva.
**Miért / döntés:** a mintában a dátumok egybeesése véletlen volt, nem szabály —
téves levezetés volt tőlem. Üres mezőnél a táblázat elkészül, és a program jelzi,
hogy a Kilépés / Új belépés üresen maradt.
**Tesztek:** `node test/run-all.js` zöld; headless Chrome: a két mező üres, és
beírható (`20261103` → `2026-11-03`).

**Nyitott / következő:** lásd az előző bejegyzést.

## 2026-10-29 (2.) — A terv megvalósítása: F0–F4 és a PDF Műhely igazítása

**Cél:** a `plans/TERV-kimenet-es-ugyek.md` megvalósítása a felhasználó döntései
szerint (9. fejezet; SAP-minta: `Ticket_SAP_TR.xlsx`).
**Változás:**
- `v10.89` F0: `print.html` + mammoth + gyorsnyomtatás törölve (a pre-commit hook
  sem verziózza); új `FsService.mentesElotte` (minden adatfájl mentés előtti
  másolata egy helyen); a `docgen-config.json` sérült/olvashatatlan állapotban
  nem íródik felül `{}`-ből, és mentés előtt másolat készül.
- `v10.90` F2–F3: „Tömeges” kapcsoló, ügytípus-szűrő (`<details>`); tartózkodási
  cél (`purpose`, `CaseTypes.title`); „Engedélyezve”; `CaseRepo.allapotSzoveg`;
  a típusok címkéje a seedből (a configból csak a sablonok); lezárt ügy idővonala
  határidők és sáv nélkül.
- `v10.91` F1: új `js/modules/docgen/celmappa.js` — a 09_OIF_kerelmek szabálya,
  dolgozói mappa bejárással, hasonló névnél kérdés, új mappa a nyitott ügy
  szerint; a tömeges ügy saját mappaválasztója törölve; a PDF-lánc relatív utat
  tárol (`docx-pdf.vbs` és összefűzés).
- `v10.92` F4: érvényesség a lezáráskor, sorozatszám később; teendőlista,
  „Teendő” szűrő; `CaseXlsx.sap`; új mezők `hr_time_admin`, `hr_k2`.
- PDF Műhely `v1.39`–`v1.40`: `worker_dirs` / `dolgozo_nev`, a 03/04 kimarad.
**Miért / döntés:**
- A dolgozói mappát pontos (NFD-s) egyezéssel keressük; ha csak hasonló van
  (más sorrend, rész-egyezés), kérdez és nem hoz létre újat — a párhuzamos mappa
  ellen. Nincs mappa és van nyitott kiadási/hosszabbítási ügy → létrehozza.
- A munkaviszony-bejelentés teendője minden engedélyezésnél megjelenik — a
  felhasználó erre nem válaszolt; munkahipotézis a SAP-sor alapján (terv 9.7).
- Talált régi hiba, javítva: a sorozatszám-bejegyzés a záró státuszt hordozta
  kimenetel nélkül, és egy későbbi bejegyzés-javítás elvette a lezárt ügy
  kimenetelét (`ujraszamolAllapot`). Most státusz nélküli „Feljegyzés”.
- A README két helyén és a docgen.js egy kommentjében `\x01` vezérlőkarakter
  ült a `\01_Elokeszitett` helyén (régi szerkesztési hiba) — kicserélve.
**Tesztek:** `node test/run-all.js` zöld (új: `celmappa.test.js` 14; `cases` +14,
`case-xlsx` +2, `fs-service`, `adatmappa`, `docx-pdf` almappás eset valódi
cscript-tel). Headless Chrome, próba mód, CDP-vel: 18 lépés, JS-hiba nélkül.
Műhely: önteszt 369/369, GUI 307/307.

**Nyitott / következő:**
- **Éles próba a céges gépen** (a terv 7. fejezete): adatmappa-költöztetés a 2.1
  szerint; generálás meglévő / új hosszabbítási dolgozónak, TAJ → `04_TAJ`,
  szálláshely-köteg → `03_Bejelentesek\02_Szallashelyvaltozasok\2026.10`; rossz
  kimeneti mappa → hiba; „DOCX + PDF” → `PDF-keszites.vbs` az almappás DOCX-ből is
  PDF-et készít; engedélyezés → teendők, SAP-táblázat a dolgozó `01_Elokeszitett`
  mappájában; Műhely munkamappa = `09_OIF_kerelmek`.
- Ügytípus-sablonok: a „Munkaviszony megszűnésének bejelentése” típushoz hozzá kell
  rendelni a `Munkavállalói nyilatkozat foglalkoztatóváltásról` sablont, a
  szálláshelyváltozáshoz a sajátjait — enélkül a dolgozó mappájába mennek.
- A HR-mezők (`Időrögzítési ügyintéző`, `K2`) feltöltése (Nyilvántartás → Tömeges
  szerkesztés).
- Nyitva: a munkaviszony-bejelentés hosszabbításnál is kell-e (terv 9.7); az
  összefűzött csomag helye.

## 2026-10-29 — Terv: új kimeneti mappaszerkezet, adatmappa, ügylista, engedélyezés utáni teendők; `plans/` mappa

**Cél:** terv (kód nélkül) a felhasználó kéréseire: a `09_OIF_kerelmek` új
szerkezete (01_Hosszabbitasok/<hónap>/<Név>, 02_Kiadasok/<Név>, 04_TAJ,
03_Bejelentesek), az adatfájlok és mentések helye, ügylista-szűrők (Tömeges,
ügytípus), tartózkodási cél, „Engedélyezve”, lezárt ügy idővonala, teendőlista,
SAP-táblázat. Plusz ponytail-audit a teljes repóra.
**Változás (`v10.88`):** új `plans/TERV-kimenet-es-ugyek.md`; a 11 `TERV*.md`
`git mv`-vel a `plans/` mappába (a felhasználó a céges gépen már így tartja);
`CLAUDE.md` és `README.md` hivatkozásai átírva. Kód nem változott.
**Miért / döntés:** a terv 9. fejezetében 10 nyitott kérdés vár a felhasználóra
(adatmappa: `DocGen-main\data\` javasolt; `print.html` törlése javasolt;
szálláshely-hónapmappa; családi együttélés neve; Felettes = Közvetlen vezető?;
SAP-minta nem érkezett meg; PDF Műhely igazítása). Indexet nem építünk a
dolgozói mappákhoz (kézzel mozognak, elavulna) — bejárás + pontos egyezés.
**Felmérés közben talált hibák (a tervben, még javítatlanul):**
- a PDF-lánc kísérőfájllal csak a kimeneti mappa GYÖKERÉBEN keres
  (`docx-pdf.vbs` `GyujtMunkat`, `merge.js` `runFromOutputDir`), a generálás
  viszont dolgozói almappába ír → „DOCX + PDF” valószínűleg most sem készít PDF-et;
- `makeConfigBackend.save` nem ment másolatot, és sikertelen olvasásnál `{}`-ből
  írva törli a config többi szakaszát.
**Tesztek:** `node test/run-all.js` zöld (kiinduláskor és a fájlmozgatás után is).

**Nyitott / következő:**
- A felhasználó válaszai a terv 9. fejezetére, utána F0 → F1 → F2 → F3 → F4.
- **Éles próba (a mostani verzióval):** dolgozói mappás generálás „DOCX + PDF”
  → `PDF-keszites.vbs` → készül-e PDF? (a terv szerint nem)

## 2026-10-27 (3.) — Kötegek tömeges törlése, tömeges szerkesztés a Nyilvántartásból

**Cél:** a tömeges ügyek legyenek tömegesen törölhetők; a Nyilvántartásból
lehessen tömegesen adatot szerkeszteni a tömeges ügy metodikájával, ügy nélkül.
**Változás (`v10.87`):** részletek: `TERV-tomeges-ugyintezes.md` 12.
- Új `js/modules/registry/bulk-edit.js` (`BulkEdit`: `szerkesztheto`, `terv`,
  `alkalmaz`, `mezoHtml`, `open`); Nyilvántartás → „Tömeges szerkesztés…”
  (a kijelöltekre); napló-forrás: `tomeges_szerk`.
- `bulk-case.js`: a `terv` / `rogzit` a `BulkEdit` közös magjára épül; új
  `torol(batchIds)`. `cases-view.js`: a Tömeges ügyek nézetben jelölőnégyzetek,
  „Kijelöltek törlése” megerősítéssel (`kotegTorlesMegerosites`).
**Miért / döntés:** a kötegtörlés NEM állítja vissza a nyilvántartást (a napló
megőrzi a régit, a visszaírás azóta módosított adatot írhatna felül). A tömeges
szerkesztésből kimarad a név, a születési dátum, az azonosítók és a közvetlen vezető.
**Tesztek:** `node test/run-all.js` zöld; `bulk-case.test.js` +5 (32). Headless
Chrome-ban: 6 dolgozó két mezője egy lépésben (`tomeges_szerk`, ügy nem
keletkezett); a köteg jelölőnégyzete nem nyitja meg a köteget; törlés után 0 köteg.

**Nyitott / következő:**
- **Éles próba:** Nyilvántartás → 2-3 dolgozó → Tömeges szerkesztés → egy mező →
  összesítő → jóváhagyás → Legutóbbi változások: „tömeges szerkesztés”. Ügyek →
  Tömeges ügyek → egy próbaköteg törlése.

## 2026-10-27 (2.) — Javítások: hiánynapló-fagyás, szótárvesztés, szálláshely jogcíme, tömeges ügy finomítások

**Cél:** nyolc pontos visszajelzés a `v10.85` után (lásd `TERV-tomeges-ugyintezes.md` 11.).
**Változás (`v10.86`):**
- `missing-log.js`: 50 soros lapok, névindex, csak a látható lap értékelődik ki;
  tárolás max. 2000 bejegyzés, tele `localStorage`-nál vágás kivétel nélkül.
- `schema-store.js`: `save()` előtt `szotarAtvetel()` — a máshol közben mentett
  párok megmaradnak; `settings-view.js`: a szótármentés megvárja az írást;
  a tájékoztató és az előnézet `_hun`/`_eng`-et is mutat.
- `seed-schema.js`: új `legal_title_of_accommodation` (enum, `lakcim`);
  `export-profiles.js`: kimarad az adatbekérőből; `eh-forms.js`: a
  „tartózkodás jogcíme” sor rá mutat; `docx-service.js`: az üres
  jelölőnégyzet-csoport a hiánynaplóba kerül (`processCheckboxes` `onCol`).
- `employee-history.js` / `registry-view.js`: Legutóbbi változások → szerkesztő,
  vissza ugyanoda; `employee-summary.js`: görgetés megmarad;
  `employee-form.js`: `cancelLabel`.
- `cases-view.js`: egyforma csempék emoji nélkül; új **Tömeges ügyek** nézet;
  `bulk-case.js`: `kotegek()`, görgetés megtartása, kötegenként megjegyzett mappa.
**Miért / döntés:** a szótárnál nem fájlzár, hanem átvétel: a máshol felvett
pár sosem vész el, a máshol törölt legfeljebb visszajön (az ártalmatlanabb hiba).
A jogcím HR-mező, mint az egyéb jogcím — ezért nincs az adatbekérőben.
**Tesztek:** `node test/run-all.js` zöld; szándékosan frissítve: `schema.test.js`
(mezőszám/sorrend/enumok), `schema-from-xlsx.test.js`, `eh-forms.test.js` (11
listás sor). Új esetek: `bulk-case.test.js` (+6: szótár-átvétel, naplókorlát,
kötegek), `sdt-checkbox.test.js` (+5: jogcím-négyzetek). Headless Chrome-ban:
1500 bejegyzéses napló 14–33 ms alatt nyílik; görgetés megmarad (tömeges oldal,
Legutóbbi változások mentés után); a köteg mappája újranyitáskor megvan.

**Nyitott / következő:**
- **Az elveszett szótárpárok** nem állíthatók vissza a kódból (a config-mentés
  nem készít biztonsági másolatot). Ha próba módban kerültek be, a böngészőtárban
  lehetnek: DevTools-konzolban `(await FsService.loadHandle('config_schema'))?.dictionary`.
- **Éles próba:** Beállítások → Szótár: egy pár mentése, újraindítás után is ott
  van-e; 06-os sablon generálása egy jogcímmel kitöltött dolgozóra (a megfelelő
  négyzet jelölődik-e); az EH-panel „tartózkodás jogcíme” sorának értéke egyezik-e
  az EH legördülőjének feliratával (ha nem, a séma magyar címkéje átírható).
- A config-mentésnél a MEZŐK ütközése (két ablak egyszerre szerkeszti a sémát)
  továbbra is „utolsó nyer” — ritka, a szótárral azonos mintával javítható.

## 2026-10-27 — Tömeges ügyintézés (szálláshely-változás), ügytípus-sablonok, hiánypótló szerkesztő, legutóbbi változások

**Cél:** szálláshely-változás több dolgozónál egy helyen (eddig export → Excel →
import → Dokumentumok); sablonok ügytípushoz kötése felületről; a legutóbb
módosított adatok visszakereshetősége; a hiányzó-adat naplóból javítható adatlap,
bizonyítottan a DB-be mentve, frissülő nézettel.
**Változás (`v10.85`):** terv és döntések: `TERV-tomeges-ugyintezes.md` (két
kérdéskör a felhasználóval, kód elleni ellenőrzés, 10. fejezet: menet közbeni döntések).
- Új `js/modules/cases/bulk-case.js` (`BulkCase`): `terv` / `rogzit` / `koteg`
  tiszta logika + lépéses oldal + `openTemplates` (ügytípus ↔ sablon párbeszéd).
- `cases-view.js`: „Új ügy” → két csempe (egy dolgozó / tömeges, nagyobb);
  `state.tomeges` alatt nincs újrarajzolás; „Tömeges” jelölés a listán; a
  részletezőből „Tömeges ügy (N dolgozó)” → köteg újranyitása; Áttekintés →
  „Ügytípus-sablonok…”.
- `case-repo.js`: `batchId` (migráció: null), `batch()`, `newId` export.
- `employee-repo.js`: `verifyStored(ids)` — flush + visszaolvasás + összevetés;
  a fájl-háttér `peek()`-je nem állítja át a frissesség-ellenőrzés alapját.
- `docgen.js`: a `runGenerate` magja kiemelve (`renderDocs`, `saveDocs`, csak
  mozgatás); új export `generateFor`, `templateNames`, `templatesReady`,
  `requestTemplatesDir`; `resolveWorkerTarget` gyökér-paraméterrel (a választás
  gyökerenként jegyződik), `ujatKerdesNelkul`; a hiánynapló bejegyzés `employeeId`-t kap.
- `missing-log.js`: soronként „Javítás”, `mezokreBont` (számított jelölő → üres
  forrásmezők), `potolva` (élő újraértékelés), `dolgozoja` (régi bejegyzésnél
  egyértelmű név). `employee-form.js`: `hianyzo` mód (ragadós sáv, kiemelés,
  „Csak a hiányzó mezők”), `source`, `onCancel`.
- `employee-history.js`: `openRecent` + új forrás-címkék (`tomeges_ugy`,
  `hianynaplo`, `eh-panel`); Nyilvántartás → „Legutóbbi változások”.
**Miért / döntés:** dolgozónként egy ügy közös kötegben (nem egy közös ügy — a
saját EH szám, státusz megmarad); az üresen hagyott címmező törlődik; a költözés
napja nem kötelező; a tömeges „külön mappa” a nem létező dolgozói mappát kérdés
nélkül hozza létre (a kapcsoló a beleegyezés), hasonló neveknél kérdez.
**Tesztek:** `node test/run-all.js` zöld; új `test/bulk-case.test.js` (21).
Headless Chrome + CDP (eldobható, nincs a repóban; OPFS a mappaválasztó
helyett) a teljes folyamatra, és a Dokumentumok fül generálására regresszióként.
Ott derült ki és javult: a dátummaszk utáni olvasás (beillesztett „20261020”),
a dolgozónkénti mappakérdés, a PDF-szkript ígérete, a kigördülő hiánypótló sáv.

**Nyitott / következő:**
- **Kézi próba az éles gépen:** Ügyek → Új ügy → Tömeges → 2-3 dolgozó → új cím →
  összesítő → rögzítés: a zöld sáv „mentve, és visszaolvasva” legyen; Nyilvántartás →
  Legutóbbi változások: forrás „tömeges ügyintézés”. Generálás valódi mappába
  Tallózással, egyszer gyökérbe, egyszer „Külön mappa” kapcsolóval (a meglévő
  PDF Műhely-es dolgozói mappát találja-e meg). Áttekintés → Ügytípus-sablonok:
  hozzárendelés, majd a tömeges generálásnál előre kijelölve jön-e.
- **Hiánynapló → Javítás** egy valódi bejegyzésen; a régi (azonosító nélküli)
  bejegyzéseknél azonos nevű dolgozóknál a gomb szándékosan tiltott.
- Próba módban a narancs sáv miatt az Ügyek fül alsó gombsora ~28 px-szel kilóg
  (meglévő elrendezés, nem ehhez a változáshoz tartozik) — érdemes megnézni.

## 2026-10-21 — Felület-csomag: client picker, összesítő, EH fókusz, kártyák

**Cél:** tizenegy pontos kérés: Azonosító ezres tagolás nélkül; kijelölhető
cellák; „nem hosszabbítjuk” jelölés (ki az Áttekintés piros blokkjából);
dolgozói összesítő → szerkesztő a kért mezőn; tördelő, szűkíthető fejléc;
feltűnőbb nézetváltó és Idővonal/EH fülek; EH nagyítva kitakart → pop-over;
EH görgetés ne ugorjon; Dolgozók nézetre javaslat; sidebar-fogantyú törlése;
működő kártya-áthelyezés + felhasználónkénti UI-mentés.
**Változás (`v10.84`):**
- `vendor/client-picker.js/.css`: csak valódi `number` kap tagolást (a
  számjegy-SZÖVEG azonosító); cella `user-select: text`, kijelölés/dupla
  kattintás nem vált sort, Shift+katt nem jelöl szöveget; `onRowOpen`
  (dupla katt); fejléc tördel, az ikonok a címke alá kerülnek, a szűkített
  oszlop cellái `max-width`-et kapnak; a MENTETT oszlopválasztás nyer a
  paraméter felett (eddig minden hívó felülírta); a szélesség, rendezés, szűrők
  minden rajzoláskor mentődnek; `ns@fiók` kulcs, a régi kulcs a tartalék.
- `Settings.userKey/getUser/setUser` — fiókonkénti UI-kulcsok, régi közös
  kulcs tartalékként. Átállítva: utolsó fül, Ügyek nézet/rendezés, EH kézi
  mezők + fókusz, Nyilvántartás-tábla, Dokumentumok elrendezés.
- `EmployeeRepo.setNoRenewal` + `noRenewal` jelző (napló: `nem_hosszabbit` /
  `hosszabbit`); Nyilvántartás: „Nem hosszabbítjuk / Mégis hosszabbítjuk”
  tömeges gomb, „Hosszabbítás” oszlop, borostyán csík; `CasesDashboard`
  `hianyzo` kihagyja; Dolgozók nézet „nem hosszabbítjuk”.
- Új `js/modules/registry/employee-summary.js` (csak olvasható, üres mezők
  kapcsolóval); `EmployeeForm.open({ focus })` görget, kiemel, fókuszál (tükrözött
  mező / azonosító → az azonosító-blokk, típussal).
- `cases-view.js`: görgetés-megőrzés ugyanazon nézeten (`GORGETOK`); Esc
  fókuszban előbb csak abból lép ki; **meglévő hiba javítva**: a szűrő-kötés
  `.cv-filter` szelektora az EH „Kézi mezők” gombját is elkapta → `undefined`
  szűrő, kidobott az ügyből és kivételt dobott.
- `case-eh.js` + `cases.css`: **Fókusz nézet** (`.eh-wrap.is-fokusz`, `:has()`-
  szal rejti a fejlécet, fülsort, nézetváltót, `cv-dhead`-et, `cv-tabs`-ot; a név
  a panel fejlécébe kerül). Nézetváltó: kitöltött gombsor (#21474f); EH/Idővonal:
  mappa-fülek színes felső csíkkal.
- `docgen.js`: sidebar-fogantyú + JS + CSS törölve, `.sidebar` `max-height` =
  látható magasság. Kártyák: mind az öt, oszlopon belül/közt élő beszúrással,
  csak a fogantyútól húzható (eddig a kártya `draggable="true"` volt: a mezőkben
  kijelölni és a magasságot állítani sem lehetett); sorrend + magasság +
  oszloparány mentve (`docgen_layout`, `docgen_ws_split`), az arány %-ban áll
  vissza (rejtett fülön a régi px-es számítás 0 szélességet kapott).
**Miért / döntés:** a „nem hosszabbítjuk” rekordjelző (mint a kilépés), nem
sémamező — nem kell az adatbekérőbe/sablonba. A Dolgozók nézethez csak javaslat
készült (lásd lent), kód nem.
**Tesztek:** `node test/run-all.js` zöld; `employee-repo` +1, `cases-dashboard`
+1. Headless Chrome + CDP (eldobható, nincs a repóban): tábla (tagolás, 60 px-es
oszlop, kijelölés, mentés/visszatöltés, régi kulcs), Ügyek (piros blokk,
görgetés jogcímváltás és mentés után 700 → 700, fókusz rejt/Esc), teljes app
próba módban (tömeges jelölés, összesítő → `ef-f-email` fókusz, kártya áthúzás →
mentés → újrarajzolás után is ott).

**Nyitott / következő:**
- **Kézi próba az éles gépen:** kártya húzása a fogantyúnál; kártya magasság
  állítása, újraindítás után megmarad-e; EH fókusz 150–175%-os nagyításon; a
  Nyilvántartás oszlopszélessége újraindítás után.
- **Dolgozók nézet — javaslat (döntésre vár):** (1) `max-width` + rögzített
  oszlopszélességek, mint az ügylistán; (2) új oszlopok: állampolgárság,
  munkakör/egység, közvetlen vezető, legutóbbi ügy + állapot, a dolgozó EH száma;
  (3) a „nincs lejárat” félrevezető annál, akinek nyitott meghosszabbítása van
  (a `suggestRenewals` kihagyja, a sor `expiresAt: null`-lal kerül vissza) —
  a lejárat akkor is látsszon; (4) dupla katt a néven → Összesítő.

## 2026-10-15 (5.) — Megtekintő felület, vezetői kapcsolatok

**Cél:** a megtekintő csak az Ügyállást lássa, ott client picker-szerű tábla
legyen; a közvetlen vezetők rögzítése választéklistával; „mire nem gondoltam?"
**Változás (`v10.83`):** terv és döntések: `TERV-fiokok.md` 10. (a kérdés–válasz
táblával és a kód elleni ellenőrzéssel).
- **A panasz oka CSS volt:** `.tab-btn { display: inline-flex }` felülírta a
  `hidden`-t — a megtekintő minden fület látott. Globális `[hidden]` szabály.
- `Auth`: `supervisorId`, `deputies[]` (azonosítóval), `setSupervisor` (körkörös
  tilos), `addDeputy`/`removeDeputy` (időszakos; a vezető a SAJÁTJÁT is),
  `visibleLeaderNames` (önmaga + ma helyettesítettek + többszintű ág) →
  `ownsEmployee`. Új jog: `leaders.manage` (admin + HRBP).
- Új `js/services/leaders.js` (választék, tömeges hozzárendelés, átnevezés-
  kaszkád, árvák) és `js/modules/leaders-ui.js` (helyettes-párbeszéd, csapat-
  választó `ClientPicker.open`-nel).
- Felület: űrlapon lenyíló lista; Nyilvántartás tömeges „Közvetlen vezető…";
  Beállítások „Vezetők és csapatok" kártya; átnevezés/törlés/szintváltás
  megerősítéssel; import-jelzés; Áttekintés „Vezető nélkül" (tájékoztató).
- Ügyállás: `ClientPicker.inline` (keresés, szűrés, rendezés, oszlopok),
  Részletek (csak olvasható idővonal), Xlsx, Nyomtatás, 30 napon belül lezártak,
  Helyettesítés kártya. `client-picker.js` új `view()` metódus.
**Miért / döntés:** a 10.2 táblája; „vezetői fiók" = `cases.read.own` és NEM
`cases.read` (különben az admin is a listában lenne).
**Tesztek:** `node test/run-all.js` zöld; új `leaders.test.js` (12),
`auth.test.js` +13.

**Nyitott / következő:**
- **Kézi próba az éles gépen** (a VPS-en nincs böngésző): megtekintő fiókkal csak
  az Ügyállás fül látszik; a tábla szűrése, Részletek, Xlsx, Nyomtatás;
  helyettes kijelölése a megtekintő saját fülén; Nyilvántartás → Közvetlen
  vezető…; Beállítások → Vezetők és csapatok (HRBP-vel is: neki ott csak ez a
  kártya); fiók átnevezése → a dolgozók mezője követi.
- A megtekintő önkiszolgáló helyettesítése a fiókfájlt **írja** — ha az NTFS
  2. fázisa ezt tiltja, a gomb hibát ad (TERV-fiokok.md 10.4).
- Az állapot-kivonat továbbra is a KÖZVETLEN vezető szerint készül; a felettes
  ágat nem kap.

## 2026-10-15 (4.) — Az EH szám és az iktatószám egyedisége

**Cél:** „az iktatószámok és az EH számok mind egyediek — van-e ellenőrző
szkript? Ha nincs: terv, ellenőrzés, implementáció."
**Változás (`v10.82`):** nem volt semmilyen ellenőrzés. Terv:
`TERV-esemenyek.md` 10. (a kód elleni ellenőrzéssel együtt). `case-repo.js`:
`numberOwner()`, `numberConflicts()`, és a négy írási út (`create`, `update`,
`setStatus`, `addEvent`) írás ELŐTT ütközést keres — hibát dob, ami megnevezi a
másik ügyet. `cases-dashboard.js`: „Ütköző számok” piros blokk az Áttekintésen
(a régi adatra), és ilyenkor nincs „Nincs teendő”. README: „Egy szám — egy ügy”.
**Miért / döntés:** normalizált összevetés (betű, szóköz, gondolatjel); a lezárt
ügy száma is foglalt; csak a VÁLTOZÁS ellenőrződik, hogy a régi ütközés ne
akassza meg a megjegyzés/státusz mentését (az űrlapok a számot mindig
visszaküldik). A régi „egy szám két nyitott ügyön” teszt (a `docIdentifiers`
kétértelműség-jelzése) betöltött régi adattal áll elő, mert `create`-tel már nem
lehet.
**Tesztek:** `node test/run-all.js` zöld; `cases.test.js` +7, `cases-dashboard`
+2.

**Nyitott / következő:**
- Az éles gépen: **Ügyek → Áttekintés** — ha megjelenik az „Ütköző számok”
  blokk, a régi adatban van kettőzött szám; a sorokból megnyitva javítható.
- A felület (blokk, hibaüzenet) csak ott nézhető meg; Node csak az adatréteget
  fedi.

## 2026-10-15 (3.) — Díj a kötegbe: PDF-es kötegbe nem gyűjt

**Cél:** „egy már legenerált PDF-fel rendelkező kötegbe ne dobja bele az ügyet,
hanem automatikusan új köteget kezdjen; ha mégis oda kell, kézzel adom hozzá".
**Változás (`v10.81`):** `transfer-repo.js` — új `pdfAt` mező (betöltéskor
`null`-ra pótolva), `markPdf()` (`pdf.export` naplósor; a címke eddig is megvolt,
de semmi nem írta), az `openBatch()` csak PDF nélküli nyitott köteget választ.
`transfers-view.js` — sikeres PDF után `markPdf` + újrarajzolás; „PDF kész —
dátum" címke a köteg fejlécén, „PDF kész" a listasorban; a gyors út üzenete
megmondja, ha a PDF miatt kezdett új köteget.
**Miért / döntés:** `TERV-dijatutalas.md` 3. — a „csak egy kosár" a gyűjtő
kötegre vonatkozik; a PDF-es köteg az utalásig nyitott, de nem gyűjt.
**Tesztek:** `node test/run-all.js` zöld; `transfers.test.js` +3 (PDF után új
gyűjtő, `pdfAt` mentés–betöltés után, régi rekord gyűjtő marad).

**Nyitott / következő:**
- **A frissítés előtt készült PDF-eket a program nem ismeri** (akkor nem
  rögzült). Ha az éles gépen van nyitott köteg, amelyből már PDF ment ki, abból
  nyomd meg egyszer újra a PDF gombot — onnantól „PDF kész", és nem gyűjt.
- A felületet (címke, üzenet) csak az éles gépen lehet megnézni: Ügyek → egy
  ügynél „Díj a kötegbe" egy PDF-es nyitott köteg mellett → új köteg jön létre,
  és a toast ezt mondja.

## 2026-10-15 (2.) — PDF Műhely: MD → DOCX konvertáló

**Cél:** „a PDF Műhelybe építs egy konvertálót .md-ről .docx-re”.
**Változás:** csak a Műhely (`pdf-muhely v1.37`); ebben a repóban csak ez a
bejegyzés (`v10.80`). Új **Eszközök → MD → DOCX** alfül. Átkerül: címsor,
bekezdés, félkövér/dőlt/áthúzott, kód, beágyazott lista, táblázat, idézet,
vonal, link. A Word saját stílusait kapja, A4-es lapon, magyar nyelvvel.
**Miért / döntés:** a felhasználó választása: vegyes Markdown kép nélkül, alfül,
**jöhet a python-docx**. A Markdownt saját elemző olvassa (nem kell második
függőség). Részletek: `pdf-muhely/szerkeszto-terv.md` 24.
**Tesztek:** Műhely `run-all` — csak az ismert linuxos bukások (Calibri,
`windll`); új önteszt- és GUI-ellenőrzések zöldek. A két repó 18 `.md`
fájlja átalakul, a kimenet az OOXML-sémán átmegy.

**Nyitott / következő:**
- A céges gépen: `pip install python-docx` (nélküle az alfül szól, a többi megy),
  majd a Műhely frissítése.
- **A Wordben megnyitott eredményt még senki nem nézte meg** (a VPS-en nincs
  Word/LibreOffice): az első konvertálásnál a listák behúzását, a táblázatot és a
  kódblokkot szemrevételezni.

## 2026-10-15 — Átállás VPS-es fejlesztésre

**Cél:** a fejlesztés ma a VPS-en (`root@62.171.147.97`, `/root/DocGen`)
folytatódik, a Windows-gép fájljai nélkül — legyen zökkenőmentes a váltás.
**Változás (`v10.78`, `v10.79`):** `CLAUDE.md` új „Hol fut?” szakasza (éles
gép vs. fejlesztőgépek, Linux-klón beállítása). Repón kívül, a VPS-en: a
`/root/DocGen` augusztus 11-i, elágazott klón volt (8 előre / 55 hátra; a 8
commit patch-id szerint mind megvolt az originen) → `reset --hard
origin/main`; beállítva `core.hooksPath tools/hooks`, `push.followTags`,
`user.name`/`user.email`. Új `/root/.claude/CLAUDE.md`: a globális
utasítások gépfüggetlen része (magyar válasz, kódolási elvek).
**Miért / döntés:** hookok nélkül a VPS-commitok verzióléptetés és tag
nélkül, „root” szerzővel mentek volna (augusztusban így történt).
**Tesztek:** `node test/run-all.js` zöld helyben és a VPS-en (Node 22; a
Windows-only készletek kihagyják magukat). Hookpróba eldobható VPS-klónban:
verzió lép, tag létrejön.

**Nyitott / következő:** — (a korábbi nyitott szálak változatlanok, lásd
lejjebb). Visszatérve a Windows-gépen: `git pull`.

## 2026-10-13 — Nyilvántartás: rögzített táblázatfejléc

**Cél:** „a táblázat fejléce nincs rögzítve, csak a # marad meg".

**Változás (`v10.77`):** `vendor/client-picker.js` `_renderHead()` — az
adatoszlopok `<th>`-járól lekerült az inline `position:relative`.
**Miért / döntés:** az inline stílus felülírta a CSS `position: sticky`-t, így
görgetéskor csak a jelölő- és a `#` oszlop (ezeken nincs inline stílus) fejléce
maradt a helyén. A sticky elem maga is pozicionált, ezért a `.cp-th-resize`
fogantyú `relative` nélkül is a saját `<th>`-jához igazodik. A közös komponensben
javítva, tehát a DocGen fül modális választója is rendbe jött.
**Tesztek:** `node test/run-all.js` zöld. Headless Chrome-mérés (eldobható lap,
nincs a repóban): 600 px görgetés után előtte az adatfejlécek −600 px-en
(`relative`), utána mind 0 px-en (`sticky`).

**Nyitott / következő:** —

## 2026-10-08 — Ügyek: oldalsáv helyett négy teljes szélességű nézet

**Cél:** „az oldalsávos megoldás nem hatékony, túl kis hely marad az ügyeknek,
nehéz a navigáció; az iktatószám nélküli ügyeket nehéz megnézni; nem áll kézre
a dashboard".

**Változás (`v10.76`):** `cases-view.js` héja átírva, `cases.css` elrendezés-
része kicserélve. A `CasesDashboard` / `CaseTimeline` / `CaseEh` / `CaseForm` /
`TransfersView` modulokhoz nem nyúltunk.
- A kétoszlopos master–detail megszűnt. A már meglévő `.cv-viewbar` négy
  nézetre bővült: **Áttekintés · Ügyek · Dolgozók · Átutalások**; egyszerre egy
  látszik, teljes szélességben.
- Az ügylista **táblázat** (`.data-table` újrahasznosítva): Név + ügytípus |
  Állapot | Azonosítók | Határidő. A Név / Állapot / Határidő fejléc rendez,
  az irány a `Settings`-ben őrződik. Új szűrő: **„Azonosító nélkül"**.
- A részletező teljes lapot kap: fejlécében `‹ Vissza`, a dolgozó neve, és egy
  alcím a típussal, állapottal, mindkét azonosítóval és a határidővel; jobbra
  `‹ n/m ›` lépkedés a szűrt listában.
- Elmaradt: `cv-wrap` / `cv-side` / `cv-row*` / `cv-suggest*` / `cv-bar` /
  `cv-sidetoggle`, az **Alt+L** összecsukás és a `cases_side_collapsed` +
  `cases_suggest_sort` beállítás.

**Miért / döntés:**
- A panasz oka nem a sáv szélessége volt, hanem hogy egy 300 px-es hasáb vitt
  négy dolgot (kereső, két szűrősor, teljes dolgozólista, ügylista). Hat mező
  egy sorban ott nem fér el — ezért nem lehetett VÉGIGFUTNI azon, kinél
  hiányzik az iktatószám. Táblázatban a hiány oszlopba rendeződik.
- Az áttekintő eddig a részletező ÜRES ÁLLAPOTA volt (`reszletHtml()` első
  sora): az első megnyitott üggyel eltűnt. Most saját nézet, egy kattintásra.
- A két azonosító EGY cellába került, egymás alá — két oszlop dokkolt ablakban
  nem férne el, a hiányok pásztázhatósága viszont így is megvan.
- A lépkedés (`‹ ›`) tudatos csere: a sáv egyetlen valódi haszna az volt, hogy
  a szomszéd ügy egy kattintás. Ezt 24 px-ből megkapjuk 300 helyett. Csak az
  Ügyek nézetben jelenik meg: az áttekintőről nyitott ügynek nincs szomszédja.
- A `.data-table` (app.css) `nowrap` + `max-width: 180px` + ellipszist ad a
  Nyilvántartás rácsáért; itt felülírva, mert a határidő egész mondat lehet.
- A sor végi „Megnyitás" `color: transparent`, nem `opacity: 0` — az áttetsző
  cella a zebracsíkot is elvinné, és a táblázat jobb széle megtörne.

**Tesztek:** `node test/run-all.js` — mind zöld (a fül felületét Node nem fedi).
Szemrevételezés a `tools/ui-proba.html`-lel, headless Chrome-mal, **1600×1000**
és **760×1000** méretben (ez utóbbi a dokkolt, 125%-os skálázású éles méret),
mind a négy nézetre és a részletezőre. A próbalap `?nezet=` paramétere most
mind a négy nézetet érti, az `?ugy=1` a `.cv-tr`-re kattint.

**Nyitott / következő:**
- Az **Átutalások** nézetnek saját belső oldalsávja van (`.tv-side`) — azt ez a
  menet nem érintette, de ugyanaz a szűk-hasáb probléma vonatkozik rá.
- Az `index.html`-ben az Ügyek fül `accesskey="3"`; a nézetek közt nincs
  billentyűs váltás (az Alt+L megszűnt, újat nem vezettünk be).
- Az `allapot.js` („Ügyállás" fül, megtekintő szint) a régi mintát követi,
  nem lett egységesítve.

## 2026-10-08 — Az iktatószám ADJA a határidő kezdő napját

**Cél:** „megadtam az OIF ügyszámokat, a program mégis azt írja: nincs határidő –
add meg: OIF érkeztetés napja (iktatószám megkapása)".

**Változás (`v10.75`):** `case-repo.js` új, közös `hataridotIktatoszambol(c, nap)` —
ha van iktatószám, de nincs sem `triggerDate`, sem `dueAt`, a kezdő nap annak a
bejegyzésnek a `occurredAt`-ja, amelyiken a szám ELŐSZÖR felbukkan, és ebből
számolódik a 70 nap. Minden írási úton meghívva: `create`, `update` (csak
üresről felvitt számnál), `setStatus`, `addEvent`, és `migrate` — ez utóbbi a
MÁR rögzített ügyeket is felhozza betöltéskor.

**Miért / döntés:** a hiba nem a számításban volt, hanem egy hiányzó kapcsolatban.
A kérelem `triggerLabel`-je maga mondja ki, hogy a kezdő nap *az iktatószám
megkapása* — a `triggerDate`-et viszont KIZÁRÓLAG az Ügy-űrlap dátummezője írta,
miközben a számot a felhasználó jellemzően a státusz- vagy eseményrögzítőben
viszi fel („megjött az iktatószám"). Így a szám bekerült, a határidő üresen
maradt, és a felület továbbra is azt kérte, amit az ember épp megadott.
A következtetés csak HIÁNYT pótol: meglévő `triggerDate`/`dueAt` érintetlen
(a kézi felülírás erősebb). Bejelentésnél nem fut — ott a határidő a tény
napjától (költözés, munkakezdés) megy, abból az iktatószám nem következik.
A `migrate`-beli kitöltés nem jelöl `dirty`-t: idempotens, minden betöltéskor
újraszámolódik, és a következő mentéssel amúgy is lemegy.

**Tesztek:** `node test/run-all.js` — mind zöld. `test/cases.test.js` 82 → 87:
státuszváltáskor / eseményként felvitt szám határidőt ad, a kézi értékeket nem
írja felül, bejelentésnél nem fut, és a régi (szám megvan, határidő üres) ügy
betöltéskor visszamenőleg megkapja.

**Nyitott / következő:** az Ügy-űrlapon a számot és a dátumot egyszerre felvivő
úton a tartaléknap `today()` — ha valaki napokkal később viszi fel a számot ÉS a
dátummezőt üresen hagyja, a kezdő nap pár napot csúszhat. Mindkét mező
szerkeszthető az űrlapon, de egy figyelmeztető jelzés ott még hiányzik.

## 2026-10-07 — Ügyek: státusz-javítás és őszinte idővonal

**Cél:** három hiba az Ügyek modulban. (1) Tévesen rögzített státuszt (hiánypótlás
az elbírálás alatt helyett) nem lehetett javítani. (2) Beadás után az idővonal azt
írta, „az ablak már nem releváns" — pedig csak a benyújtási határnapok évültek el,
az idő nem. (3) A sáv vizuálisan hazudott.

**Változás (`v10.74`):**
- `CaseRepo.updateEvent()` már `status` és `outcome` paramétert is fogad.
  Minden ellenőrzés a írás ELŐTT fut (félig javított bejegyzés ne maradjon),
  utána az új `ujraszamolAllapot()` az UTOLSÓ státuszos bejegyzésből képezi
  újra az ügy `status` / `outcome` / `closedAt` mezőit. Ez egyben kiváltotta a
  korábbi ad-hoc `if (e.outcome && c.closedAt)` sort.
- `CaseForm.openEvent()` párbeszéde kapott státusz- és (lezárásnál) kimenetel-
  választót.
- `CaseRepo.submissionStatus()` beadás után a hátralévő időt mondja:
  „Folyamatban · a jelenlegi engedély még N napig érvényes · ügyintézési
  határidő: M nap". Új mezők a visszatérési értéken: `submittedAt`, `dueAt`,
  `daysLeft`. `CaseRepo.timeline()` beadás után kiveszi a három BENYÚJTÁSI
  mérföldkövet (azok tényleg elévültek), az engedély lejáratát viszont nem.
- `CaseTimeline`: új, tiszta `barModel(st, maIso)` (HTML nélkül, ezért
  tesztelhető) adja a sáv geometriáját, a `renderWindowBar` már csak rajzol.
  Beadás után a sáv a beadás napjától az engedély lejáratáig / az ügyintézési
  határidőig tart. 30 naponként rovátka került a sávra (`title`-ben a dátum).
- A `javít` gomb és a `cv-actions` gombsor `Auth.can('cases.write')`-hoz kötve
  (admin + ügyintéző). Eddig a csak-olvasó szintek is látták őket.

**Miért / döntés:** a sáv címkéi eddig flexbox-szal, EGYENLETESEN oszlottak el,
miközben a „ma" vonal a valódi arányánál állt — 90 napos ablaknál az „ajánlott"
a 55.6%-nál van, a flexbox viszont 37.5%-ra tette. A két jelölés egymáshoz
képest értelmezhetetlen volt. Most minden jelölő abszolút pozíciót kap a saját
arányánál, két sorban váltakozva (sakktábla), a szélsők befelé igazodnak.
A sáv alatti tartóvonalak (`__anchor`) kötik a címkét a pozíciójához.

**Tesztek:** `node test/run-all.js` — mind zöld. `test/cases.test.js` 74 → 82
teszt: státusz-javítás (javítás, lezárás/visszanyitás, kimenetel nélküli
lezárás elutasítása), a beadás utáni szövegek, és egy új
„Benyújtási sáv geometriája" szakasz a `barModel`-re. A `case-timeline.js`
innentől a teszt-sandboxban is betöltődik.

**Ugyanebben a menetben, második kör:**
- `CaseRepo.authorityDelay(c, ma)` — mennyit csúszik a HATÓSÁG. `null`, ha a
  kérdés nem értelmes: lezárt ügy, nincs határidő, vagy csak tájékoztató
  határidő van (bejelentésnél a dátumot mi írtuk be, abból hatósági mulasztás
  nem következik). A 70 nap (`DEFAULT_APPLICATION_DAYS`) az OIF érkeztetésétől
  fut, ez eddig is megvolt — új az, hogy a lejárat UTÁN is mond valamit.
- A beadás utáni szöveg és az idővonal határidő-pontja is ezt mondja:
  „a hatóság N napja csúszik (nincs döntés)". Határidő nélküli nyitott ügynél
  pedig kiírja, melyik dátumot kell megadni.
- Áttekintő: új **„A hatóság csúszik — N"** blokk (piros, csúszás szerint
  rendezve), és új **„Azonosító hiányzik — N"** blokk.
- Az azonosító-hiány eddig csak SZÁM volt az állapot-csempén („5 iktatószám
  nélkül"), amiből nem derült ki, kinél hiányzik — és az sem, hogy a felvitt
  szám melyik mezőbe került. A felhasználó ezért azt látta, hogy „nem érzékeli
  az iktatószámokat". A számolás jó volt (a tesztek igazolják), a VISSZAJELZÉS
  volt ellenőrizhetetlen. Az új blokk nevesíti a dolgozót, kiírja, ami MEGVAN
  (`EH …` / `ikt. …`) és ami hiányzik, és megnyitja az ügyet.

**Nyitott / következő:** a `barModel` címke-ütközést csak sakktábla-elrendezéssel
kezeli; nagyon rövid (< ~20 napos) sávnál két szomszédos címke még takarhatja
egymást. Ha előjön, a megoldás a pct-különbség alapján harmadik sor vagy
elrejtés. Az `ajanljKovetkezot()` dialógusa kézzel épített `st` objektumot ad a
`renderWindowBar`-nak (`done: false`) — ha a sáv bemenete tovább bővül, azt is
igazítani kell. **Visszajelzést kérni:** az „Azonosító hiányzik" blokkban
tényleg ott van-e a felhasználó által felvitt 5 iktatószám — ha igen, akkor az
eredeti panasz tisztán a visszajelzés hibája volt; ha nem, akkor kiderül,
melyik mezőbe került a szám, és ott kell javítani.


## 2026-10-05 (2.) — A TAJ-igénylés másik két irata: NYT.53 és meghatalmazás

**Cél:** a felhasználó kérdése: milyen irat kell még a TAJ-igényléshez — és készüljön
el, mint a NYT.52.
**Változás (`v10.73`):** a kormányhivatal foglalkoztatói tájékoztatója szerint a
megrendelő mellé igénylőlap (NEAK NYT.53) és a foglalkoztatott meghatalmazása kell
(+ okmánymásolatok). Új sablonok: `pdf-sablonok/TAJ-igénylőlap (NYT.53).pdf` (a NEAK
nyomtatványtárából letöltve, 34 mező, nagybetűs) és `pdf-sablonok/TAJ-meghatalmazás.pdf`
(saját, kétnyelvű, két tanúval). `FormPdf`: nagybetűs kitöltés a `docgen-nagybetu`
kulcsszóra. README-táblázat, `TERV-pdf-nyomtatvany.md` 12.
**Miért / döntés:** a NYT.53 maga kéri a nyomtatott nagybetűt — sablonszintű
kapcsoló lett, nem mezőnkénti. A meghatalmazás PDF-sablon, a céget hatalmazza meg
(a felhasználó döntése); kétnyelvű, hogy a dolgozó értse; tanúkkal, mert teljes
bizonyító erejű magánokirat kell.
**Tesztek:** `node test/run-all.js` — mind zöld (form-pdf 29). A kitöltött lapok
szemrevételezve.
**Nyitott / következő:** a meghatalmazás szövegét jogásszal átnézetni; a két új
sablont az éles gépen a sablonmappába másolni (az „Aláírás nélkül kész” jelölőt
ezeken NE kapcsold be — aláírandók).

## 2026-10-05 — Kitölthető PDF-sablonok (példa: NEAK NYT.52 TAJ-megrendelő)

**Cél:** egy csak PDF-ben létező nyomtatványt (NYT.52) több dolgozónak kell
kitölteni. Az igény a PDF Műhelyben indult, átkerült ide; a nap végére a felhasználó
kérésére **általános** lett: bármely kitölthető PDF sablon, a NYT.52 egy példa.
**Változás (nincs commitolva; a következő commit `v10.72`):** új
`js/services/form-pdf.js` (kitölthető PDF kitöltése: mezőnév = jelölő),
`PdfService.loadDocument`, `FsService.listDocxFilesDeep(dir, exts)`,
`DocxService.makeParser`: `{{mai nap_year}}`-féle dátumrész + `docgenMark`/`CHECKED`
export; `docgen.js`: PDF-sablon a listában (jelvény), „Aláírás nélkül kész” helyi
menü → `02`, generálási ág; `pdf-sablonok/TAJ-megrendelő (NYT.52).pdf` (a Műhely
szerkesztőjével készült sablon, `.gitignore`-kivétel); `test/form-pdf.test.js` (26),
`test/fs-service.test.js` +1; README-szakasz; `TERV-pdf-nyomtatvany.md` 9–11.
A közben készült, NYT.52-re beégetett `js/schema/pdf-forms.js` törölve (11.4).
**Miért / döntés:** kitölthető PDF a sablonformátum (szabványos, bármi elkészíti,
a mezőnév a Word-sablonok jelölője), de a pdf-lib mezőkitöltését nem használjuk
(WinAnsi, nincs ő/ű): a mező téglalapjába Carlitóval rajzolunk, és a mezőket
eltávolítjuk. **Buktató:** a `02`-es kimenetre nem kerülhet DocGen-bélyeg (a
Producerbe sem) — a Műhely abból „még nem aláírt”-at olvas; a `01`-es igen.
**Tesztek:** `node test/run-all.js` — mind zöld. Böngészőben a valódi felületen
(OPFS-mappával, kitalált dolgozóval) végig: lista, jelölő, generálás `02`/`01`-be.
**Nyitott / következő:** az első éles generálásnál ránézni; a NYT.52-sablont a
sablonmappába másolni és bekapcsolni rajta az „Aláírás nélkül kész” jelölőt. A
Műhely-oldal (általános szerkesztő): `pdf-muhely/szerkeszto-terv.md` 16.

## 2026-10-02 (2.) — Minden indulás próba módban + ügyállapot a dolgozó-listában

**Cél:** (1) a DocGen minden indulásnál próba módba esett, pedig az adatmappa
be volt állítva; (2) az Ügyek bal sávjában a „nyitott ügy" semmit nem mondott —
látszódjon az ügy állapota (Beadva, Hiánypótlás, Elbírálás alatt…).

**Változás (`v10.71`):**
- `js/modules/login.js` — új **engedélykérő kártya** a kapuban (`renderGrant`),
  és a kapu-döntés külön (`renderGate`), hogy az engedély megadása után
  magától a fiókválasztásra lépjen. Az engedélykérés MEGELŐZI a
  `restoreSession()`-t.
- `js/modules/registry/registry-view.js` — új `pendingDir()` / `probaMode()`,
  a `grantAccess()` mostantól igaz/hamisat ad; a `restore()` engedélyre váró
  ága `backendKind`-ot is nullára állít.
- `js/modules/cases/cases-view.js` — `javaslatMeta()`: nyitott ügynél az ügy
  ÁLLAPOTA áll a sor jobb szélén, nem a „nyitott ügy" (új `ugyAllapot()`,
  ugyanaz a `CaseTypes.statusLabel`, amit az ügy sora és az idővonal használ).
- **Új teszt:** `test/indulas.test.js` (6 eset), felvéve a `run-all.js`-be.

**Miért / döntés:**
- **A gyökér: a Chromium a mappa-handle-t megtartja, a HOZZÁFÉRÉST nem.**
  Minden lapbetöltésnél újra kell kérni, és kérni csak felhasználói kattintásra
  lehet. A `restore()` ezt helyesen kezelte (nem kér engedélyt indulásnál,
  csak jelez), és a Nyilvántartás oldalsávján ott is volt a „Hozzáférés
  megadása" gomb — **csak épp a belépő-overlay takarta**. A kapu ilyenkor a
  „Nincs beállított adatmappa" kártyát adta, amin egyetlen gomb volt:
  „Folytatás próba módban". Tehát nem logikai hiba volt, hanem egy elérhetetlen
  gomb — és pont ez vitte a böngészőtárba a munkát (lásd az előző bejegyzést).
- **Az engedélykérés a `restoreSession()` ELŐTT.** A munkamenet a
  sessionStorage-ból él, az adatmappa viszont ilyenkor nincs betöltve: a kapun
  átengedve az app háttér nélkül, néma próba módként indult volna.
- **Mellékesen javult egy néma hiba:** a „Folytatás próba módban" gomb eddig
  csak `Auth.setProba(true)`-t hívott. Ha volt mentett (engedélyre váró) mappa,
  a `restore()` nem állított be hátteret — a próba módba lépő app minden
  repónál „nincs betöltve" hibát kapott. Ezért van a `probaMode()`. Betöltött
  fájl-hátteret viszont NEM cserél böngészőtárra: a már látható adatot nem
  rejtjük el egy üres tár mögé (az lenne a következő adatvesztés).
- **Az ügylista sora nem változott** — ott már eddig is a státusz és az
  azonosítók álltak. Csak a dolgozó-lista (`cv-suggest`) mondta a semmitmondó
  „nyitott ügy"-et.

**Tesztek:** `node test/run-all.js` — minden készlet zöld (az új `indulas`
6/6). A natív engedélykérő ablakot és az overlay-t automata teszt nem fedi:
azt a `pendingDir()` / `grantAccess()` / `probaMode()` szinten mérjük.

**Nyitott / következő:**
- **Böngészőben ellenőrizni:** indulás → „Az adatmappa hozzáférésre vár" kártya
  → egy kattintás → fiókválasztás. Ha a kártya helyett „Nincs beállított
  adatmappa" jön, akkor a handle tényleg nincs mentve (pl. a `<fiók>_data_dir`
  kulcson ragadt) — akkor egyszer újra ki kell választani a mappát.
- A dolgozó-lista állapota csak a nyitott **meghosszabbítási** ügyet mutatja
  (`nyitottHosszabbitas`), mert ehhez van kötve a sor kattintása is (a meglévő
  ügy nyílik meg, nem új). Ha más típusú nyitott ügynél is kell az állapot, az
  a kattintás jelentését is érinti — egyeztetésre vár.
- „Iktatva" nem önálló státusz: az iktatószám mező. Az ügy SORÁBAN látszik
  (`ikt. …`), a dolgozó-listában nem — ha oda is kell jelzés, az külön lépés.

## 2026-10-02 — Adatvesztés: a mappaválasztás csak a dolgozókat vitte át

**Cél:** a felhasználónak (másik gépen) elveszett egy csomó ügye. Ok:
próba módban (böngészőtár) dolgozott, majd adatmappát választott — az ügyek
a böngészőben ragadtak. A DevTools-ban megvan a `helyi_db_cases` 19 üggyel.

**Változás (`v10.70`):**
- `registry-view.js`: `hatterek(dir)` — a tárolók EGY listája; ebből tölt a
  `useFileBackend` / `useIdbBackend`, és ebből költöztet az új `atkoltoztet()`.
  A `migrateInto` kikerült.
- `fs-service.js`: `saveMachineHandle` / `loadMachineHandle` — fióktól
  független `helyi_` kulcs; az adatmappa ezt használja.
- **Új:** `tools/ugyek-bongeszotarbol.js` — DevTools-konzolos mentőszkript a
  már így járt telepítésekhez (próba futás + nyers JSON-letöltés, utána
  `MEHET = true`). **Új teszt:** `test/adatmappa.test.js` (6), fs-service +1.

**Miért / döntés:**
- **Három hiba egy helyen.** A költöztetés (1) csak a dolgozókat vitte, mert
  külön kézzel sorolta fel a tárolókat — az ügyek és az átutalások később
  jöttek, és kimaradtak; (2) a dolgozókat `create()`-tel vitte, vagyis új
  belső azonosítóval, üres változásnaplóval, a kilépetteket aktívként — az
  ügyek tehát akkor sem találták volna a dolgozójukat; (3) a `data_dir`
  kulcs a belépett fiók nevét kapta előtagnak, induláskor (belépés előtt)
  viszont a `helyi_` kulcsot olvassuk — belépve választott mappát a
  következő indulás nem talált, csendben a régire állt vissza.
- **Nyers másolás, csak üres célba.** Üres célnál nincs mit párosítani, a
  rekord azonosítóstul megy. Nem üres célba nem írunk (azt az import fésüli
  össze). Beállításnál már a létezés is „nem üres": egy előre beállított
  mappa szintjeit a böngészőtár nem írhatja felül.
- A `helyi_` előtag maradt (nem lett új kulcs), mert a meglévő telepítések
  ezen tárolják a mappájukat — új kulccsal mindenki próba módba esett volna.

**Tesztek:** `node test/run-all.js` — minden készlet zöld; klón-próba zöld.
Visszarontás-próba: a régi viselkedésre (csak dolgozó / védelem nélkül /
fiókos kulcs) az új tesztek elbuknak. Böngészőben (localhost, OPFS-mappával)
a valódi `FsService`-szel is lefutott a költöztetés.

**Nyitott / következő:** a felhasználó gépén a 19 ügyet a mentőszkript hozza
át — ha a próba futás „KIMARAD" sort mutat, előbb a dolgozót kell felvenni.
Akinek belépve választott mappája a `<fiók>_data_dir` kulcson ragadt, annak
egyszer újra ki kell választania. A mappaválasztó dialógust (natív ablak)
automata teszt nem fedi.

## 2026-10-01 — PDF Műhely v1.14: egyszerűbb felület, arckép-körülvágás, emlékezet

**Cél (másik repó: `../pdf-muhely`):** a felület legyen hatékonyabb, kelljen egy
minimális képszerkesztő az arcképek körülvágásához, jegyezze meg az utoljára
használt útvonalakat, az Összeállító dolgozó-legördülője kiválasztás után is
adja mind a nevet, és a fotó nélküli formanyomtatvány NE a feltölthetőbe menjen.

**Változás (`pdf-muhely` v1.14):**
- `attekinto-szabalyok.json` + `load_settings`: a hiányzó `arckep` kulcs a
  beépített alapértelmezésből pótlódik (id szerint).
- Fülszerkezet: `1 · Összeállító`, `2 · Iktató`, `3 · Áttekintő` + `Eszközök`
  alfülekkel; `App.show()`, `active_tab()` lemegy az alfülre.
- `CropDialog` + `open_image_pdf(path, crop)` — a vágás a kép egylapos PDF-jének
  cropboxa, a fájl nem módosul.
- `emlekezet.json` (`recall`/`remember`): munkamappa, mellékletek, doktípus.
- `_fill_who`: feloldott névnél mind a dolgozói mappa a legördülőben.

**Miért / döntés:** a célmappa-hiba nem a logikában volt, hanem a szállított
szabályfájlban (még az `arckep` mező előtt készült) — a GUI-teszt ideiglenes
mappában, szabályfájl nélkül fut, ezért a jó alapértelmezést látta. Tanulság:
új `Rule`-mezőnél a `get(..., False)` néma adatvesztés a már kint lévő
fájlokban. Részletek: `pdf-muhely/kepek-pdf-terv.md` 13., `szetvago-terv.md` 16.

**Tesztek:** önteszt 116 → **124**, GUI 71 → **79**, verzió/frissítő/klón-próba
zöld (`python test/run-all.py`, `python tools/klon-proba.py`).

**Nyitott / következő:** a DocGen-oldalt ez a session nem érintette.

## 2026-10-01 — Ügyállapot láthatóvá tétele + xlsx-kimutatás

**Cél:** a „nyitott" önmagában nem mond semmit — látszódjon, hogy be van-e
adva, megvan-e már az EH szám / iktatószám. Áttekintőben is, ügylistában is.
Plusz: külön modul, ami az ügyszámokat, iktatószámokat és a dolgozói adatokat
xlsx-be menti.

**Változás:**
- `cases-dashboard.js`: `allapotBontas()` — nyitott ügyek állapot szerint,
  és azon belül hány hiányol EH számot / iktatószámot. Új blokk az
  áttekintőben („Nyitott ügyek állapota"), a csempe a listát szűri.
- `cases-view.js`: `st:<kulcs>` alakú szűrő (ugyanaz az egy `state.szuro`,
  nem új dimenzió), állapot-chipek a szűrősor alatt, a sorban az
  azonosítók (`EH … · ikt. …`), beadott ügynél hiány esetén
  „azonosító nélkül". Új „Mentés xlsx-be" gomb a nézetváltó sávban.
- **Új:** `js/services/case-xlsx.js` — két lapos munkafüzet („Ügyek",
  „Dolgozók"), minden cella szöveg-formátummal.
- CSS: `cases.css` (chipek, sor-azonosítók, `dash-stats--sub`),
  `transfers.css` (`.cv-export`).
- **Új teszt:** `test/case-xlsx.test.js` (7 eset), bővült
  `test/cases-dashboard.test.js` (5 új eset).

**Miért / döntés:**
- **A bontás a státusz KULCSA szerint csoportosít, saját címkével.** Ugyanaz a
  kulcs ügytípusonként más szót kap („Beadva" kérelemnél, „Benyújtva"
  bejelentésnél); egy csoportnak egy neve lehet, ezért van az
  `ALLAPOT_CIMKE` térkép. Ismeretlen kulcsnál marad a típus saját címkéje.
- **Előkészítés alatt az azonosító hiánya nem hiány** — ott még nem is
  lehetne meg. Csak beadás után számolunk hiányt, különben minden új ügy
  azonnal „hiányosnak" látszana, és a jelzés elértéktelenedne.
- **Egy szűrődimenzió.** Az állapot-szűrő ugyanabba a `state.szuro`-ba ír
  (`st:` előtaggal), mint a sürgősségi gombok. Két párhuzamos szűrő
  kombinációit kellene magyarázni, és üres listákat termelne.
- **A kimutatás NEM az adatbekérő (`XlsxWrite`).** Az adatbekérő kitöltendő
  űrlap, amit vissza is olvasunk; ez pillanatkép, amit kézzel néznek. Két cél,
  két alak.
- **Cellánkénti írás `addRow([...])` helyett.** Az ExcelJS `instanceof Array`-jel
  ismeri fel a tömböt, ami a Node-tesztek vm-sandboxában (más realm) hamis —
  ott az `addRow` néma, üres sorokat hagyott. Ez derült ki a tesztírás közben,
  és pontosan ezért íródott a teszt.
- **Minden cella `numFmt: '@'`.** A `106-1-1234/5/2026-H` és a `20260918`
  alakú azonosítót az Excel szívesen alakítaná számmá vagy dátummá — a nyers
  alak az egyetlen, ami hatóság előtt használható.

**Tesztek:** `node test/run-all.js` — minden készlet sikeres.

**Nyitott / következő:** az xlsx a böngésző letöltési mappájába megy
(`saveAs`), nem az `fs-service` adatmappájába — ha kell, az egy külön lépés.
A Dolgozók lap az aktív export-profil oszlopait veszi; profilonként más lesz.

## 2026-09-30 (5.) — Az implementáció lezárása: sablon-láthatóság ki, állapot-kivonat, kimenet-kapu

**Cél:** a felhasználó megkérdezte, mi maradt hátra. Végigellenőriztem a kódot, három tételt találtam — mind megvan.

**Változás** (`v10.68`):
- **Sablon-láthatóság KIVEZETVE** (a felhasználó döntése): `isTemplateVisible`, `getTemplateAccounts`, `setTemplateVisibility`, `addTemplateToAccount`, `getAllUsers`, az `openVisibilityDialog` és a „Sablon-hozzárendelés" gomb törölve. A sablon-**csoportok** maradtak.
- `js/modules/allapot.js` — `kivonatKiir()`: **vezetőnként egy** szűkített JSON az `allapot\` mappába. Gomb a Nyilvántartás oldalsávján (`registry.write` joggal).
- `js/services/fs-service.js` — `looksLikeWorkFolder()`: a Műhely `is_worker_folder`-ének párja, jelzésre. `js/modules/docgen.js` — a kimeneti mappa beállításakor szól, ha nem munkamappának tűnik.
- `test/fs-service.test.js` +5 teszt. `TERV-fiokok.md` 9. fejezet, `README.md`.

**Miért / döntés:**
- **A sablon-láthatóság két okból volt rossz, és a második döntött:** (1) a beállítása `localStorage`-ban élt, tehát böngészőprofilonként — megosztott mappán minden gépen más lett volna, ki melyik sablont látja; ez ugyanaz a hibaosztály, mint amit a fióklistán már javítottunk. (2) **A funkció nem tudott működni:** a hozzárendelő párbeszéd a `Settings.getAllUsers()`-t hívta, ami a `docgen_users` kulcsot olvasta — amit **soha, senki nem írt**, tehát a lista mindig üres volt. Egy nem működő, gépenként eltérő, a naplón kívüli ötödik jogosultsági dimenzió: a kivezetés a helyes válasz, nem a megjavítás.
- **A kivonat vezetőnként külön fájl, nem egy közös.** Csak így lehet később NTFS-szinten szűkíteni, vagy elküldeni azt az egy fájlt — egy közösben minden műszakvezető látná a többiek dolgozóit is, ami nem minimalizálás. A fájlba **csak** az öt megengedett adat kerül: amit nem írunk be, az nem is szivároghat.
- **A kimenet-kapu jelez, nem tilt.** Az első beállításnál a mappa üres is lehet. Egy részletet teszt fog be: ha valaki egy DOLGOZÓ mappáját adja meg kimenetnek, a gyökérben lévő 01/02 nem számít almappának — a mappa üresnek látszik, tehát nem zavarunk feleslegesen.

**Tesztek:** `node test/run-all.js` — 25 készlet zöld (`fs-service.test.js` 19 → 24). `node tools/klon-proba.js` zöld.

**Nyitott / következő — a KÓDBAN nincs több nyitott elem:**
- **A felület kézi végigpróbálása mind a négy szinttel** — a Node-tesztek a DOM-ot és a File System Access API-t nem fedik. Ez a legfontosabb hátralévő lépés, és csak éles gépen végezhető.
- **Az NTFS-mátrix átadása az IT-nak** (`TERV-fiokok.md` 4.).
- **Kódba égetett adatkönyvtár** — a felhasználó jelezte, hogy később jön.
- A régi szálak: `docgenpdf://` éles gépen nem próbált, `merge.js:139` clientRows, PDF 566 kB, engedély (a)/(b) mérése.

## 2026-09-30 (4.) — A jogosultsági mátrix ADATTÁ tétele (a felhasználó kritikájából)

**Cél:** a felhasználó megkérdezte, miért nincs központi admin felület a jogosultság adására/vételére: *„Hardcode-olni ilyen jellegű dolgot soha nem tanácsos."* Igaza volt — és a projekt SAJÁT elvét sértettem meg.

**Változás** (`v10.67`):
- **új:** `js/schema/roles.js` — a szintek adatként, a `case-types.js` mintájára: `SEED_ROLES` a kódban, élő definíció a `docgen-config.json` `roles` kulcsában, szerkesztés a felületről. Teljes szintkezelés: felvétel, átnevezés, törlés, „Alapra".
- **új:** `test/roles.test.js` — 31 teszt, felvéve a `run-all.js`-be.
- `js/services/auth-service.js` — a bedrótozott `CAN` mátrix és a fix `ROLES` lista **kikerült**; `can()` már csak `Roles.can()`-t hív. Új: tartós `audit()` napló + `auditLog()`.
- `js/modules/settings/settings-view.js` — „Szintek és jogosultságok" rács (szint × művelet jelölőkkel), szintkezelés, és „Jogosultsági napló" kártya.
- `js/modules/registry/registry-view.js` — `Roles` háttér a közös configban; a **szintek a fiókok ELŐTT** töltődnek.
- `test/auth.test.js` — a mátrix-ellenőrzés a `Roles`-on megy; +5 regressziós teszt.
- `TERV-fiokok.md` 8. fejezet, `README.md`.

**Miért / döntés:**
- **A projekt elve:** a `case-types.js` fejkommentje szó szerint azt írja, hogy *„ha egy eljárás megváltozik, típust szerkesztünk, nem kódot írunk"*. A séma, az ügytípusok, az export profilok és a szótár mind seed→config→felület. A jogosultsági mátrix nem volt az. Most már az.
- **Ami NEM lehet adat, és miért:** a MŰVELETEK listája. Minden művelet egy ellenőrzési pont, amit a kód hív; egy felületről kitalált új műveletnek nincs hívási helye, tehát nem tenne semmit — csak a beállítottság látszatát adná. Pontosan úgy, mint a sémánál: a mezőlista adat, de egy új mező TÍPUSA kódot igényel. A művelet címkéje és magyarázata viszont adat, hogy a rács olvasható legyen.
- **A szerkeszthetőség behozta a kizárás kockázatát**, ezért négy védőkorlát: a saját szintből nem vehető el a kulcsjog; az utolsó birtokostól sem; használatban lévő (és a saját) szint nem törölhető; sérült confignál a SEED a tartalék — **nem** „nincs korlátozás".
- **Az `adminCount()` már nem az „admin" nevű szintet számolja**, hanem azt, kinek VAN `accounts.manage` joga: a jogosultság adat, tehát a szint neve nem jelenthet semmit.
- **Frissítéskori összefésülés** a felhasználó döntése szerint: a beépített szintek a seed szerint kapják az új műveletet, a saját szintek nem. Ehhez a config tárolja a `knownActions` listát — enélkül nem lehetne megkülönböztetni az „új műveletet" a **tudatosan elvett jogtól**, és egy frissítés visszaadná, amit az admin szándékosan elvett.

**Két hibát a tesztek fogtak el, és mindkettő súlyos lett volna:**
1. **A napló `action` mezőjét felülírta a művelet kulcsa** (`_log('JOG_ADAS', { role, action })`), így a naplóból eltűnt volna, hogy adás vagy vétel történt. A payload kulcsa `muvelet` lett.
2. **A betöltési sorrend minden fiókot lefokozott volna.** Az `Auth.migrate()` a szinteket kérdezi (`isKnownRole`); betöltetlen `Roles` mellett minden fiók a legszűkebb szintre esik, és a következő mentés kiírja. A `Roles` most a fiókok előtt töltődik, a napló pedig pufferel, hogy a sorrend egy naplósort se dönthessen el.

**Tesztek:** `node test/run-all.js` — 25 készlet, mind zöld: `roles.test.js` 31, `auth.test.js` 104 (99 → +5 regresszió). `node tools/klon-proba.js` zöld.

**Nyitott / következő:**
- **A felület kézi végigpróbálása mind a négy szinttel** — változatlanul ez a legfontosabb hátralévő lépés; most már a szint-szerkesztő ráccsal és a naplóval együtt.
- A 2. fázis (NTFS-mátrix, `allapot-kivonat.json`) és a korábbi szálak változatlanul nyitva.

## 2026-09-30 (3.) — FF1–FF6: a fiókkeretrendszer megvalósítva

**Cél:** a `TERV-fiokok.md` FF1–FF6 fázisainak megépítése. A felhasználó a terv-ellenőrzésen négy dolgot eldöntött: **PIN kell**, adatmappa nélkül **próba mód**, a megtekintő **egyetlen új kicsi „Ügyállás" fület** kap, és a Beállításokban a **Séma+Szótár adminnak, az EH elérhetőség az ügyintézőnek is**. Az IT külön lekorlátozza majd a közös meghajtót, de a keretrendszert ettől függetlenül meg kell építeni.

**Változás** (`v10.66`):
- **új:** `js/services/auth-service.js` (FF1, külön commitban: `v10.65`), `js/modules/login.js`, `js/modules/allapot.js`, `css/login.css`, `test/auth.test.js`.
- `index.html` — belépő-overlay, próba sáv, Kilépés gomb, „Ügyállás" fül és tartalma, az új scriptek.
- `js/app.js` — a boot **async** lett: a belépőképernyő azonnal felmegy, a Nyilvántartás betölti a mappát és a fiókokat, és a többi modul csak a belépés UTÁN indul. Új `visibleTabs()` és `applyRole()`.
- `js/modules/registry/registry-view.js` — `Auth` háttér a közös mappára; adatmappa nélkül `Auth.setProba(true)`.
- `js/modules/settings/settings-view.js` — kártyánkénti kapu + **fiókkezelő kártya** (felvétel, szint, átnevezés, új PIN, törlés).
- `js/modules/registry/employee-form.js` — mezőcsoport-kapu: a HRBP-nél a nem HR-mező `readonly disabled` és 🔒 jelet kap.
- `js/services/settings-service.js` — `currentUser()` és `isAdmin()` az `Auth`-ra épül.
- `js/services/docx-service.js` — próba módban a bélyeg `;proba` jelzést kap.
- `js/modules/docgen{.js,/merge.js,/naming.js,/groups.js,/missing-log.js}` — a fiók befagyasztása megszűnt (lásd lent).
- `README.md`, `TERV-fiokok.md` 7. fejezet.

**Miért / döntés:**
- **A terv nem vette észre, hogy a kapu kijátszható volt.** Adatmappa nélkül az app böngészőtárból indul — ott nincs fiókfájl, tehát egy „Mégsem" kattintással bármelyik szint kikerülhető lett volna. Most ez próba mód: végig sáv jelzi, és a `can()` mindent engedélyez **kivéve** a fiókkezelést (fiókfájl nélkül az csak a beállítottság látszatát adná).
- **A modulok fiókja a script betöltésekor fagyott be.** Hat helyen `const currentUser = Settings.currentUser();` állt a modul törzsében, ami a bejelentkezés ELŐTT fut. **Ez az igazi ok, amiért a BEVapp két HTML-fájlt használ** (`index.html` = belépés, `app.html` = app). Nekünk egy belépési pontunk van, amire a `frissit.vbs`, a README és a `kiadas.js` `?v=` léptetése is épül — ezért a belépés overlay, és a fiók `init()`-ben dől el: `let` + értékadás, 10 sor, a 44 használati hely érintetlen.
- **„Mi hiányzik" helyett „Következő lépés".** A terv öt mezőt ígért az Ügyállás nézetbe, de a „mi hiányzik" adatnak **nincs forrása a DocGen-ben** (azt a PDF Műhely Áttekintője számolja az iratokból). Nem találtunk ki egyet: a `CaseTypes.triggerLabel` valódi, meglévő jel.
- **A HRBP-nél a nem írható mező LÁTSZIK**, csak zárolt: a HRBP-nek olvasnia kell, az elrejtés rossz irány lenne.
- **Az admin figyelmeztetést kap**, ha egy `megtekinto` fiók nevére egyetlen dolgozó „Közvetlen vezető" mezője sem illeszkedik — az a fiók üres listát látna. Jobb itt kiderülnie, mint a műszakvezetővel felderíttetni.
- **Fiókkezelés KIZÁRÓLAG belépett adminnál, a Beállításokban.** Kivétel az első admin a belépőképernyőn: valahonnan létre kell hozni, különben a rendszer kizárja magát. Aki a mappához hozzáfér, amúgy is írhatja az adatot — ez nem újabb kaput nyit.

**Tesztek:** `node test/run-all.js` — 24 készlet, mind zöld; `test/auth.test.js` **99 teszt** (mátrix mind a 4 szintre × 13 művelet, PIN, fiókkezelés, munkamenet, HRBP-csoportkapu, megtekintő-szűrés, próba mód, fájlkör). A mátrix-tesztet szándékos hibával ellenőriztem: a HRBP-nek adott teljes írási jog három ponton pirosra vált. `node tools/klon-proba.js` zöld.

**Nyitott / következő:**
- **A felületet kézzel végig kell próbálni mind a négy szinttel** — a Node-tesztek a DOM-ot és a File System Access API-t nem fedik. Ez a legfontosabb hátralévő lépés.
- **A 2. fázis:** az NTFS-mátrix átadása az IT-nak, és az `allapot-kivonat.json` — amíg nincs, az Ügyállás fül felületi szűkítés, nem adatvédelem.
- **Kódba égetett adatkönyvtár** (a felhasználó jelezte, hogy később jön): ezzel a próba mód nagyrészt feleslegessé válik.
- A korábbi szálak változatlanul nyitva.

## 2026-09-30 (2.) — Fiókok és négy jogosultsági szint: terv (kód nincs)

**Cél:** a felhasználó rákérdezett a felhasználói fiókokra, és a BEVapp-web hasonló megoldására mutatott („onnan át lehet venni"). Elvárás: legalább 4 szint — legfőbb admin, user, HR Business Partner, csak megtekintő (sorvezető/műszakvezető, aki az ügyek állását nézi). Megvizsgáltam a BEVapp-ot, és megírtam a tervet. **Kód nem változott.**

**Változás** (`v10.64`, csak dokumentáció):
- **új:** `TERV-fiokok.md` — mi vehető át a BEVapp-ból és mi nem, a négy szint mátrixa, a fiókfájl helye, a megtekintő szűkített nézete, NTFS-terv a 2. fázishoz, FF1–FF6 fázisok.
- `CLAUDE.md` — a tervfájl felvéve, „még nincs megvalósítva" jelzéssel.

**Miért / döntés:**
- **A BEVapp fiókmegoldása fiókválasztó, nem hitelesítés**, és **két** szintje van, nem négy: `isAdmin() { return currentUser() === 'Horváth Dániel'; }` — bedrótozott név. Ezt a `TERV.md` 249–255 egyszer már **hibaként** megnevezte és kivezette; nem hozzuk vissza.
- **A legsúlyosabb szerkezeti gond, amit NEM veszünk át:** a BEVapp belépőképernyőjén bárki hozzáadhat, átnevezhet és törölhet fiókot. Egy megtekintő egy kattintással admin fiókot csinál magának — ezzel bármelyik szint üres marad. Nálunk fiókkezelés csak belépett adminnál, a Beállításokban.
- **A fióklista nem mehet `localStorage`-ba** (a BEVapp ott tartja): az böngészőprofilonként külön, tehát megosztott mappán minden gépen más a lista és más a szint. Új `data/docgen-accounts.json` kell — és NEM a `docgen-config.json`, mert arról a README azt írja, hogy személyes adat nélküli és gépek közt vihető, a fióknevek viszont személyes adatok.
- **Két szerencsés találat, amitől ez jóval kevesebb munka:**
  - A HRBP írási köréhez **nem kell új mezőjelölő**: a sémában már van `hr_belso` csoport, címkéje „Csak HR tölti" (bankszámla, bank, költséghely, közvetlen vezető, SG kategória), a mezők hintje `FILLED BY HR — please leave empty`. A szabályozás csoportszinten megy; ha bővül a kör, egy mezőt át kell tenni, és kód nem változik.
  - A „csak a saját dolgozóit" szűréshez **létezik a mező**: `hr_direct_leader` („Közvetlen vezető"). Nem kell újat felvenni.
- **Amit ki kell mondani, és a README-be is bekerül:** `file://` + megosztott mappa mellett ez **nem** hozzáférés-védelem. A `sessionStorage` a kliensen van, a `docgen-employees.json` pedig a mappában — aki olvasási joggal eléri, Jegyzettömbbel megnyitja. A felületi szint véletlen ellen véd; a valódi határ az NTFS (4. fejezet) vagy kiszolgáló. A „csak megtekintő" név védelmet sugall, ami az 1. fázisban nincs meg.
- **A megtekintő adatvédelmi része csak a 2. fázisban valódi:** a nyilvántartás útlevélszámot, TAJ-t, adóazonosítót, anyja nevét tárol. Ha a sorvezető ugyanabból a fájlból olvas, mindent lát. Ezért a 2. fázis egy külön `allapot-kivonat.json`-t ír (öt mező), amire a megtekintő NTFS-szinten is csak olvasást kap.

**Tesztek:** nem futtak — kódváltozás nincs.

**Nyitott / következő:**
- **Az FF1–FF6 megvalósítása még nem indult el** — jóváhagyásra vár.
- **Egy nyitott döntés a tervben:** kérünk-e fiókonkénti PIN-t? Javaslat: ne — látszatvédelem, a hash is a kliensen van.
- Az NTFS-mátrix (4. fejezet) **átadásra vár az IT-nak**; ezt kód nem tudja elvégezni.
- A korábbi szálak változatlanul nyitva (kézi FS-próba, engedély (a)/(b), kimeneti mappa ellenőrzése).

## 2026-09-30 — A terv maradékai: force, holt kód, README, frissítő-fixture

**Cél:** a felhasználó rákérdezett, minden megvalósult-e a tervből. Végigellenőriztem a terveket a kóddal szemben, és négy valódi hiányt találtam — mind be lett fejezve.

**Változás** (`v10.63`):
- `js/modules/docgen/pdf-chain.js` — az `onPickScript` útján `copyScript` most `{ force: true }`-val kéri a fájlt. **A paraméter eddig hatástalan volt:** senki nem használta, tehát a „Szkript kiválasztása" gomb továbbra is a régi, még érvényes engedélyű fájlt adta vissza, és a fájlválasztó fel sem jött — pontosan az a hiba, amit az F4.5/7 megnevezett.
- `js/services/fs-service.js` — `getSubDirOrNull` **törölve**: exportáltam, de egyetlen hívója sem lett. Ahol a toleráns viselkedés kellene (`scanDir`, `findTemplate`), ott a `NotFoundError → null` már elég, az engedélyhibának meg kell látszania.
- `test/fs-service.test.js` — valódi IndexedDB-utánzat a sandboxba (a handle-tár nélkül a `force` nem mérhető), és két teszt a szkriptváltásra. **Ellenőriztem, hogy tud bukni:** a `force` alapértékét szándékosan elrontva pirosra vált.
- `README.md` — „Első használat" 3. pontja (a kimeneti mappa = a Műhely munkamappája), a `🔒` engedélyállapot, a sablonmappa-szétválasztás, a `01_Elokeszitett` célmappa, a bélyeg, és új szakasz: „Ha többen dolgoznak ugyanabban a mappában".

**Miért / döntés:**
- **Az első tesztem hamis volt, és eldobtam.** A `sandbox.FsService.loadHandle` felülírása az *exportált* mezőt cseréli, a `getOrRequestFile` viszont a belső zárványt hívja — a számláló mindig 0 maradt, a teszt nem tudott bukni. Ezért kellett a működő IndexedDB-utánzat: egy ellenőrzés, ami nem tud bukni, semmit nem ér.
- **A `getSubDir` viselkedésváltását (most dob) végigauditáltam.** Mind a 8 hívó megfelelően védett: a `scanDir` strukturált hibát ad, a `findTemplate` az iratonkénti `catch`-ben van, a `listBackups`/`restoreBackup` `try`-ban toast-tal, az `employee-repo` mentés-mentése warn-nal. Nincs csendes regresszió — ezért nem is kellett a `getSubDirOrNull`.

**Tesztek:** `node test/run-all.js` — mind zöld (fs-service 18 → 19). `node tools/klon-proba.js` zöld. PDF Műhely oldalon a `test/frissit.py` fixture-je megkapta a 01/02 szerkezetet (13/13).

**Nyitott / következő:**
- **A kézi, éles próba továbbra is hátravan** — a Node-tesztek a File System Access API-t nem fedik. A lista a 2026-09-29 (2.) bejegyzés végén; most egy ponttal több: a „Szkript kiválasztása" gomb feljön-e a fájlválasztóval.
- **Felajánlva, de nem eldöntve:** a kimeneti mappa ellenőrzése (a Műhelyben a munkamappa-kapu megépült, itt nincs párja). A kár kisebb, mert a `matchWorkerDir` bizonytalanságnál kérdez és mappát sosem hoz létre magától.
- Az engedély (a)/(b) döntése és a korábbi szálak változatlanul nyitva.

## 2026-09-29 (2.) — fs-service felújítás, 01_Elokeszitett célmappa, DocGen-bélyeg, ütközésvédelem

**Cél:** az előző bejegyzés tervének megvalósítása (F4.5 → F5 → ütközésvédelem). Ugyanaz a munkamenet, ugyanaz a commit (`v10.62`); az előző bejegyzés a tervezési fázist írja le, ez a megvalósítást.

**Változás** (`v10.62`):
- `js/services/fs-service.js` — `getSubDir` már csak `NotFoundError`-nál ad `null`-t, minden mást dob (+ `getSubDirOrNull` a tudatosan elnyelő változat); `getOrRequestDir` **readwrite** engedélyt igazol; `writeToDir` `try/finally` + `abort()` + méret-visszaolvasás, a `writeTextToDir` erre épül; `fileExists`/`deleteFromDir` engedélyhibát dob; `_scanRecursive` mélységi korlát (4) + pont-szűrés + a 01/02 kihagyása; `getOrRequestFile` megkapta a `force` opciót. Új: `DIR_PREP`/`DIR_UP`, `foldName`, `listSubDirs`, `matchWorkerDir`.
- `js/modules/docgen.js` — `state.outputWritable`; `rerenderSidebarSettings` harmadik állapota (`🔒 Kimeneti mappa (hozzáférés szükséges)`, a 3. lépés nem „kész”); `onSetOutput` a tárolt handle-re **kér engedélyt** picker helyett; `resolveWorkerTarget` + `askWorkerDir` (dolgozói mappa feloldása, rákérdezéssel); a DOCX-mentés a dolgozó `01_Elokeszitett`-jébe megy, és a hibát **jelenti**, nem esik némán letöltésre.
- `js/services/docx-service.js` — `stampDocGen()`: DocGen-bélyeg a `docProps/core.xml` Keywords-be; a `generateDocx` ezen át ad vissza.
- `js/modules/docgen/merge.js` — `_savePdfBuffer` nem nyeli el az írási hibát; az összefűzött csomag `setProducer`/`setKeywords` bélyeget kap.
- `js/services/employee-repo.js` — frissesség-ellenőrzés a `createFileBackend`-ben (`fingerprint`, `sameAsSeen`, `whoLast`, `StaleWriteError`), `onSaveError`, `isStaleWriteError`.
- `js/services/case-repo.js`, `js/services/transfer-repo.js` — `onSaveError` ugyanígy (saját `scheduleSave`-ük van).
- `js/modules/registry/registry-view.js` — `hookSaveErrors()`: ütközésnél párbeszéd Újratöltés gombbal, egyébként toast.
- **új:** `test/fs-service.test.js` (18 teszt), felvéve a `run-all.js`-be. `test/employee-repo.test.js` +5, `test/sdt-checkbox.test.js` +3.
- `TERV-mappaszerkezet.md`, `TERV-adatbiztonsag.md` — a megvalósítás eltérései beírva.

**Miért / döntés:**
- **A bélyeg a docx-be került, nem a PDF-be** — és ez nem ízlés kérdése volt. A generált irat PDF-jét a Word készíti (`tools/docx-pdf.vbs`), ami a docxet **ReadOnly** nyitja: a konverzió pillanatában nem tudunk tulajdonságot beállítani. A Word viszont a `Keywords`-öt **átviszi** a PDF metaadatába, tehát a docx `core.xml`-je a hordozó. A `docx-pdf.vbs`-hez így egy sort sem kellett nyúlni (és a ReadOnly-nyitás megmaradt, ami szándékos volt).
- **A dolgozói mappát SOSEM hozzuk létre magától.** `matchWorkerDir` ékezet- és kisbetű-függetlenül párosít, és bizonytalanságnál `null`-t ad → `askWorkerDir` kérdez. Enélkül eltérő névformátumból (nagybetűs vezetéknév, EH-szám, más sorrend) párhuzamos mappák keletkeznének, és a Műhely Áttekintője két fél dolgozót látna. A válasz munkamenetre megjegyzésre kerül, hogy kötegelt generálásnál ne kérdezzen ismételten.
- **A frissesség-lenyomat MINDEN felső szintű tömböt figyel**, nem az `employees` kulcsot. Ugyanez a háttér szolgálja a `cases`-t és a `batches`/`audit`-ot is: egy kulcsra szűkítve a `docgen-cases.json` **némán védelem nélkül** maradt volna — pont az a fajta csendes hiba, amit javítunk. Külön teszt fedi.
- **Menet közbeni találat: az automata mentés hibája eddig CSAK a naplóba ment.** A `scheduleSave` `catch`-e `BevLogger.error`-t hívott, és kész — a felhasználó azt hitte, mentve van. Ütközésnél ez visszahozta volna az elveszett munkát (az adat nem íródik felül, de a módosítás akkor is elvész). Ezért kellett az `onSaveError` hook mindhárom repóba és a párbeszéd a felületre. **Ez a javítás legalább annyira fontos, mint maga a frissesség-ellenőrzés.**
- **A `saveAs` visszaesés csak `!hasFsApi` esetén marad.** Ha a böngésző tudja a mappaírást, de az elbukott, az hiba: a csendes letöltés a Letöltések mappába szórja a fájlokat, ahol a PDF Műhely nem is látja őket — és ez pont az a bizonytalanság, amit a két alkönyvtárral megszüntetünk.

**Tesztek:** `node test/run-all.js` — **22 készlet, mind zöld** (a `fs-service.test.js` az új). `node tools/klon-proba.js` — „A friss klón önmagában is teljes." A PDF Műhely oldalán `python test/run-all.py`: önteszt 109/109, GUI 68/68, verzió és frissítő zöld.

**Nyitott / következő:**
- **A File System Access API-t a Node-tesztek nem fedik.** A mappaműveleteket **kézzel kell végigpróbálni éles gépen**, engedély megtagadásával is: (1) indulás után a kimeneti gomb `🔒`-t mutat-e, (2) rákattintva feljön-e az engedélykérés **mappaválasztó nélkül**, (3) generálás után a `01_Elokeszitett`-ben van-e az irat, (4) ismeretlen dolgozónévnél kérdez-e.
- **Az engedély (a)/(b) döntése szándékosan nyitva** (`TERV-dijatutalas.md` 4., `TERV-mappaszerkezet.md` 1.): előbb mérjük egy-két hét használaton, elég-e a 10 soros javítás.
- A korábbi szálak érvényben: `docgenpdf://` éles gépen nem próbált; `merge.js:139` a `clientRows` elemeit `row['Vezetéknév']`-ként olvassa; a PDF 566 kB a hibás részhalmazoló miatt.


## 2026-09-29 — Közös mappaszerkezet a PDF Műhellyel + az fs-service felmérése (csak terv)

**Cél:** a PDF Műhely dolgozónként két alkönyvtárra vált (`01_Elokeszitett` / `02_Feltoltheto`), és ehhez a DocGen-nek a `01_Elokeszitett`-be kell generálnia. A felhasználó jelezte, hogy előtte „a file access API-t nagyon át kell nézni, mert nem működik tökéletesen”. Ebben a körben **kód nem változott** — a felhasználó kérése az volt, hogy előbb a tervek kerüljenek írásba.

**Változás** (`v10.62`, csak dokumentáció):
- **új:** `TERV-mappaszerkezet.md` — az engedély-ergonómia gyökere, hat mért `fs-service.js` hiba, a célmappa és a PDF-bélyeg, fázisok (F4.5 → F5).
- `TERV-adatbiztonsag.md` — új **7. fejezet**: egyidejű szerkesztés közös mappán. A 6. pont első sora („egyfelhasználós használatnál nem sürgős”) megjelölve: a premissza megdőlt.

**Miért / döntés:**
- **Az engedély-tünet nem hat bug, hanem egy aszimmetria.** A `restoreHandles` az engedély nélküli handle-t is beteszi `state.outputDir`-be, a `rerenderSidebarSettings` pedig csak azt kérdezi, *van-e* handle → a sidebar „kész”-nek jelöli a 3. lépést. A sablonmappa ugyanekkor `🔒 … (hozzáférés szükséges)` feliratot kap. Utána `onSetOutput` a `queryPermissionOnly` false ágán **mappaválasztót** nyit, holott a **bannerek már ma helyesen** `verifyPermission(handle, true)`-t hívnak a tárolt handle-re — és a gombnyomás maga a user gesture, tehát ott is szabályos a `requestPermission`. **A kód eldobja a jó handle-t, és újraválasztást kér helyette.** A javítás ~10 sor; a bannerekhez nem kell nyúlni.
- **A felújítás blokkoló előfeltétel, nem takarítás.** A `getSubDir` minden kivételt `null`-ra fordít, a `getOrRequestDir` pedig csak `read` engedélyt igazol egy `readwrite` handle-re. A `01_Elokeszitett` létrehozása épp ezen az úton menne → engedélyhiba esetén a DocGen **csendben a gyökérbe írna**, a Műhely mátrixában besorolatlan lesz, és a hiba a migrációra tolódna. A két alkönyvtár egész célja, hogy a néma állapot látszódjon; néma hibákra épülve értelmetlen.
- **Új követelmény a sablonmappára:** a felhasználó a Műhely munkamappáját szánja kimeneti mappának. A `_scanRecursive` mélységi korlát és pont-szűrés nélkül rekurzív, tehát a sablonkeresés bejárná az összes dolgozói mappát és a `.eredeti\`-t is. A Műhely `walk_files` mindenhol kihagyja a ponttal kezdődőt — itt is kell.
- **Bélyeg csak a generált PDF-en**, docx-en nem: a docx-ből papír lesz, a metaadat a nyomtatás–aláírás–szkennelés kört nem éli túl. A bélyeg **egyetlen dolgot** dönt el (generált vagy szkennelt), és a **hiánya** a jel a szkenneltre. Iktatáskori bélyegzés kizárva: az a Műhely bájtazonos másolás-garanciáját törné.
- **A tartós engedély (a)/(b) döntése nyitva marad**, szándékosan: előbb a 10 soros javítás, utána egy-két hét használat, és csak azután mérjük, kell-e még az egyesített „Hozzáférés megadása” képernyő vagy a `localhost` + telepítés. A 01/02 nem tesz hozzá új engedélykérdést (a kimeneti handle alatt vannak), tehát nem blokkol.
- **Prioritásváltás:** a felhasználó megadta, hogy **2-5 fő, közös mappa, gyakran egyszerre** lesz a használat. Ezzel a `docgen-employees.json` zárolás nélküli read-modify-write mintája **nagyobb tétel, mint a mappaszerkezet** — néma adatvesztés, nem kényelmi kérdés. Ezért nem a mappaszerkezet-tervbe került, hanem a `TERV-adatbiztonsag.md` 7. fejezetébe, és **a többfelhasználós használat megkezdése előtt** kell rendezni. A választott irány a frissesség-ellenőrzés (visszaolvasás + `updatedAt`-összevetés), nem zárolás-fájl: a lockfájl elárvul, és 2-5 fősnél több kód, mint haszon. Az `updatedBy` már ma ki van töltve, tehát az ütközési üzenet meg tudja nevezni, ki írt közben.

**Tesztek:** nem futtak — kódváltozás nincs. A tervek ellenőrzési pontjai le vannak írva; az F4.5-nél külön rögzítve, hogy **a Node-tesztek a File System Access API-t nem fedik**, ezért a mappaműveleteket kézzel kell végigpróbálni, engedély megtagadásával is.

**Nyitott / következő:**
- **F4.5** — `fs-service.js` felújítás a `TERV-mappaszerkezet.md` 4. fejezetének sorrendjében. Az 1) engedély-ergonómia önmagában is megéri, a 2)–3) blokkolja a 01/02-t.
- **`TERV-adatbiztonsag.md` 7.** — a frissesség-ellenőrzés; időben a többfelhasználós indulás előtt.
- **F5** — célmappa + bélyeg; a Műhely migrációs lépése (F2) **erre épül**, tehát az F5 előbb.
- A korábbi nyitott szálak érvényben: `docgenpdf://` éles gépen nem próbált; `merge.js:139` a `clientRows` elemeit `row['Vezetéknév']`-ként olvassa; a PDF 566 kB a hibás részhalmazoló miatt.


## 2026-09-18 (3.) — Áttekintő az Ügyek fülön

**Cél:** dashboard az aktuális ügyek számáról és állapotáról, plusz visszaút,
mert eddig ügyet kellett választani ahhoz, hogy az oldalsávon kívül bármi
megjelenjen.

**Változás** (`v10.60`):
- `js/modules/cases/cases-dashboard.js` — négy blokk: számlálók, hiányzó ügyek,
  benyújtási ablak, határidő nélküli ügyek.
- `js/modules/cases/cases-view.js` — az áttekintő a részletező panel
  alapállapota; „⌂ Áttekintés" gomb a felső sávban; Esc; a számláló-csempék a
  meglévő szűrő-kötésre csatlakoznak.
- `css/cases.css`, `test/cases-dashboard.test.js` (20 teszt), `README.md`.

**Miért / döntés:**
- **Nem harmadik nézet a váltóban, hanem a részletező panel alapállapota.**
  Ott addig egy „Válassz ki egy ügyet" felirat állt: a felület legdrágább
  helye, épp a legfontosabb pillanatban üresen. Így a lista mellette marad, és
  nem kell külön helyre navigálni.
- **A legfontosabb blokk az, ami NINCS.** A lejárt ügy már látszik (piros
  pötty, szűrő, listasor); a nem létező ügy viszont láthatatlan. A
  `suggestRenewals()` ezt már számolta, csak nem volt hol megjelennie.
- **A 90 napos horizont nem ízlés kérdése:** a benyújtási ablak pontosan
  ennyivel a lejárat előtt nyílik (`SUBMISSION_WINDOW_DEFAULT.earliestDays`).
  Korábban felvetni zaj — még beadni sem lehetne.
- **Minden elemnek van kattintása és következő lépése.** A csempék a lista
  szűrőjét állítják, a sorok `data-new-for` / `data-open-case` attribútumot
  visznek, amiket a `cases-view` MEGLÉVŐ kötései kapnak el — nem kellett új
  eseménykezelő.
- **A „határidő nélküli" blokk definíciója menet közben szűkült.** Először
  minden `dueAt` nélküli nyitott ügy belekerült, de a meghosszabbításnak
  jellemzően nincs is határideje — viszont VAN benyújtási ablaka, amit a fenti
  blokk már mutat. Kétszer jelentettük volna ugyanazt. Most csak az kerül ide,
  amit sem határidő, sem ablak nem időz. A tesztek fogták meg.
- **Kimaradt: elakadt ügyek, diagramok, teljesítmény-statisztika.** Az „X napja
  nem történt semmi" küszöbe önkényes lenne; a kördiagram pár tucat ügynél
  semmit nem mond, amit a lista ne mondana jobban; a havi statisztika pedig
  vezetői riport egy egyszemélyes operatív eszközben.

**Tesztek:** `node test/run-all.js` → 19 készlet, mind zöld.

**Utólag, az első szemrevételezés után:** készült egy `tools/ui-proba.html`
próbalap (memória-háttér, valós alakú adat), és a Chrome fejnélküli
`--screenshot` módjával ránéztünk a felületre. Két dolog derült ki, amit
vakon nem lehetett volna:
- A benyújtási ablak blokkja kiírta, hogy „1 most beadható", de azt nem,
  hogy KI. Pedig az is cselekvés — sőt az az ideális pillanat. Most a
  lekésett és a záródó után az ideálisak is listázódnak.
- A „Határidő nélkül" blokk jobb oszlopa mezőnevet mondott („Költözés
  napja"), miközben mindenhol máshol cselekvés áll ott. A szem cselekvést
  keres. Most: meta = „hiányzik: …", a jobb oszlop = „Megnyitás".

**Nyitott / következő:**
- A felület KATTINTÁSAI továbbra sincsenek végigpróbálva — a próbalap
  állóképet ad, nem interakciót.
- Ha a lista tovább nő, a `dash-list` 260 px-es maximuma kevés lehet; ma
  görget, de lehet, hogy inkább „+ még N" kellene.

## 2026-09-18 (2.) — A PDF-átalakító csak a legutóbbi generálást viszi

**Cél:** hibajelentés éles próbából: „a VBS nem csak a kiválasztott docx-ekből
készít PDF-et, hanem minden egyes docx-ből, ami a kimenet mappában van."

**Változás** (`v10.59`):
- `tools/docx-pdf.vbs` — ha a mappában ott a `docgen-generalas.json`
  kísérőfájl, CSAK az abban felsorolt dokumentumokat alakítja át. Enélkül
  marad az eredeti, rekurzív viselkedés.
- Új `/lista` kapcsoló: szárazfutás, kiírja a munkalistát, és nem nyúl a Wordhöz.
- `test/docx-pdf.test.js` — 10 teszt, Word nélkül, a `/lista`-ra épülve.
- `README.md` — a PDF szakasz pontosítva.

**Miért / döntés:**
- **A szkript nem volt hibás, a szerepe változott meg.** Eredetileg önálló,
  „húzd rá a mappát" eszköznek készült, ahol épp az a hasznos, hogy mindent
  visz. Amióta az app a kimeneti mappába másolja, ott már a *legutóbbi
  generálás* a kérdés. Ezért nem cseréltük le a viselkedést, hanem kísérőfájl
  jelenlétéhez kötöttük — a ráhúzós használat változatlan marad.
- **Almappákba kísérőfájlos módban nem megyünk le.** Az app mindig a kimeneti
  mappa gyökerébe ír (`FsService.writeToDir`), tehát az almappa tartalma
  definíció szerint nem a mostani generálásé.
- **JSON-elemzés helyett soronkénti kiolvasás.** A fájlt gép írja, ismert
  alakban; a fájlnevekben nem lehet idézőjel vagy visszaper (a `fileSafe()`
  kiszedi), ezért escape-eléssel sem kell számolni. A ScriptControl-os
  JSON-elemzés 32 bites és házirenddel tiltható — nem ér annyit.
- **A kísérőfájl UTF-8, a szkript UTF-16.** Az FSO csak ANSI-t és UTF-16-ot
  olvas, ezért ADODB.Stream `Charset = "utf-8"`. Enélkül az ékezetes fájlnév
  nem talált volna rá a lemezen lévő fájlra, és NÉMÁN kimaradt volna — külön
  teszt őrzi.
- **A `/lista` nem kényelmi funkció, hanem a tesztelhetőség feltétele.** A
  szkript Wordöt vezérel, vakon nem futtatható; a munkalista összeállítása
  viszont pont az a rész, ahol a hiba volt.

**Tesztek:** `node test/run-all.js` → 18 készlet, mind zöld. A `docx-pdf`
készlet nem Windowson magát kihagyja (nincs cscript).

**Nyitott / következő:**
- **A kimeneti mappában lévő `PDF-keszites.vbs` másolat régi marad**, amíg egy
  „DOCX + PDF" generálás felül nem írja. Aki most a régivel fut neki, továbbra
  is mindent átalakít. Egy generálás megoldja.
- A böngészős felület továbbra sincs végigkattintva.

## 2026-09-18 — Díjátutalási napló; a PDF-lánc helyreállítása

**Cél:** (1) A `Procedural-Fee-Transfer-Log.xlsm` beépítése az Ügyek fülre,
helyi JSON-nel, CRUD-dal és naplózással, PDF-kimenettel. (2) Menet közben
kiderült: „nem működik a PDF összefűzés és a PDF generálás" — a kettő ugyanaz
a probléma, ezért a terv elé került.

**Változás** (`v10.57` — a commit `v10.52`-ként született, a mainbe fésülve lett 10.57):
- `js/services/pdf-service.js` + `vendor/fontkit.umd.min.js` + `vendor/fonts/Carlito-*`
  + `vendor/carlito-fonts.js` (generált, `tools/font-bundle.js`) — az app első
  Word-független PDF-rétege.
- `js/modules/docgen/pdf-chain.js` — kísérőfájl, szkriptmásolás, lánc-állapot.
- `js/modules/docgen/merge.js` — állapotsáv, lemezről dolgozó összefűzés,
  néma siker megszüntetése, csoportosítás a generálás listájából.
- `js/services/transfer-repo.js`, `transfer-pdf.js`, `js/modules/cases/transfers-view.js`,
  `css/transfers.css` — a díjátutalási napló.
- `tools/docx-pdf.vbs` (mappa megjegyzése + protokollhívás), új `tools/telepit-protokoll.vbs`.
- Tesztek: `pdf-service` (16), `pdf-chain` (12), `transfers` (34), `transfer-pdf` (12).

**Miért / döntés:** részletesen a [TERV-dijatutalas.md](TERV-dijatutalas.md)-ben.
A három, mérésből jött fordulat:
- **A `subset: true` tönkreteszi a betűket.** 34 glifából 13 olvashatatlan, 4
  üres — a lapon a szöveg fele hiányzott, miközben a PDF *szövegrétege*
  hibátlan maradt, tehát minden szöveges ellenőrzés átengedte volna.
- **A Carlito `liga` táblája „ti"/„fi" ligatúrát tartalmaz.** „Nationality" →
  „Nati onality", a szövegrétegben U+08A2. A `font-bundle.js` kiveszi a GSUB-ot.
- **A `lastGenerated` NEM mehet localStorage-ba** — a `docgen.js:20` explicit
  adatvédelmi döntést rögzít. A kísérőfájl ezért a kimeneti mappába kerül, ahol
  ugyanazok a nevek már fájlnévként ott vannak.

Két önálló, korábbi hiba is kiderült és javult: az összefűzés minden csomagnak
ugyanazt a nevet adta (a nyers rekordból olvasott név-token mindig üres volt),
és üres eredményre is „✓ összefűzve" üzenetet adott.

**Tesztek:** `node test/run-all.js` → 17 készlet, mind zöld — a merge után is.

**Merge:** közben három commit érkezett a mainre (EH szám a generálásba, ezres
tagolás, hazautazás módja). Az `index.html` / `print.html` / `js/version.js`
ütközése csak a gépi verziószám volt — a hivatkozások halmaza és sorrendje
azonos —, a `SESSIONS.md`-ben mindkét ág bejegyzései megmaradtak. A verzió
merge közben nem lépett (a hook ott kihagyja magát), ezért külön commit
rendezte 10.57-re.

**Tag-ütközés (rendezve):** ez az ág a 10.51-ről indult, ezért a helyi hook
a saját commitját is `v10.52`-nek számolta, és a `git push --follow-tags` ezt
fel is tette a távolira. A `v10.52` viszont a `7c2cb75`-é (EH szám) — annak a
`js/version.js`-e is 10.52, és a `v10.53` / `v10.54` is hiányzott a távoliról.
Utólag rendezve: a `v10.52` áthelyezve a `7c2cb75`-re
(`--force-with-lease`), a `v10.53` és `v10.54` felküldve. Ennek az ágnak a
végleges tagje a `v10.57`; a `9eec706` szándékosan tag nélkül maradt.

**Tanulság:** ha az ág nem a legfrissebb `main`-ről indul, a helyi hook a
commit-számból olyan verziót számol, amit a távolin már más commit visel.
Push előtt érdemes `git fetch` + `git log origin/main..HEAD`, és csak utána
`--follow-tags`.

**Nyitott / következő:**
- A `docgenpdf://` protokoll **nincs éles gépen kipróbálva** — a két `.vbs`
  nyelvtana ellenőrzött (azonnal kilépő másolattal parsoltatva), a
  registry-bejegyzés nem. Futtasd egyszer a `tools/telepit-protokoll.vbs`-t.
- A böngészős felület sincs végigkattintva: a Node-tesztek a tárolót, az
  ellenőrzést és a PDF-et fedik, a nézetet nem.
- A File System Access engedély minden indításnál újra kell (`file://` a
  gyökere). Két lehetséges irány a TERV 4. pontjában — döntést igényel.
- A PDF 566 kB a hibás részhalmazoló miatt. Ha zavaró, megbízható subsetter kell.
## 2026-09-09 — Hazautazás módja: az ukrán dolgozó repülőt kapott

**Cél:** hibabejelentés. „Az ukrán munkavállalók busszal, a Fülöp-szigetekiek
repülővel utaznak" — a program mást mondott, és a Beállításokban nem lehetett
kalibrálni.

**A hiba gyökere:** a `transport_type` szabály listája **csak a magyar
ORSZÁGNEVET** ismerte (`Ukrajna`), az `Állampolgárság` rovatba viszont a
melléknév (`ukrán`) és az angol alak (`Ukraine`, `Ukrainian`) is érkezik. Az
illesztés nem tippel, tehát nem talált — és a dolgozó **némán** a `default`-ot,
vagyis repülőt kapott. Lemérve: `Ukrajna` → busz, `ukrán` / `Ukraine` /
`Ukrainian` → repülő.

**Változás** (`v10.54`):
- `js/schema/seed-schema.js` — a `bus` lista országonként négy-öt alakot ismer
  (magyar országnév, magyar melléknév, angol országnév, angol melléknév).
- `js/schema/schema-store.js` — `computeLookup` a **szótári párt** is elfogadja
  forrásként; új `refreshComputedRules()` migráció + `REGI_SZABALYOK`.
- `js/modules/registry/registry-view.js` — a migráció beindul a séma-felhozatal
  során (`migrateLegacyKeys`).
- `js/modules/settings/settings-view.js` + `css/registry.css` — a számított mező
  szabálya **szerkeszthető** a Séma lapon (kimenet + elfogadott értékek sorok,
  alapértelmezés), az enum értéklista mintájára.
- `README.md` „Amit nem kérdezünk meg, mert kiszámolható" átírva.

**Miért / döntés:**
- **A kódban javított lista magától SOHA nem érte volna el a gépedet.** A
  `load()` a mentett `docgen-config.json`-t használja, ha van, és az
  `addMissingSeedFields` csak hiányzó MEZŐT pótol — a meglévő mező szabályához
  nem nyúl. Enélkül a javítás csak friss telepítésen működne: pontosan az a
  fajta „megcsináltam, mégsem változott" hiba, amit a legnehezebb észrevenni.
- **A migráció csak az ÉRINTETLEN szabályt cseréli.** Ujjlenyomatot vesz a
  mentett listáról, és csak akkor ír, ha az betűre a régi alak (vagy egyáltalán
  nincs lookup). Aki a saját küldő országaihoz igazította, annak a listája
  marad — különben a következő frissítés csendben eltörölné a munkáját.
- **A szerkesztő azért kellett, mert a felület ígérte, de nem tudta.** A seed
  kommentje és a README is azt írta, hogy „a lista a Beállítások → Séma lapon
  bővíthető" — a mezőszerkesztő viszont csak annyit mondott a számított mezőre,
  hogy „a típusa nem módosítható itt". Az ígéret most igaz.
- **Nem tippelünk tövet.** Kézenfekvő lett volna „ukr" előtagra illeszteni, de
  a `szlovák`/`szlovén` pár mutatja, hova vezet: a tévedés itt csendes, és egy
  hatósági iratra megy ki. Marad a felsorolás — és mellette a szótár, ami már
  amúgy is ismeri az `Ukraine = Ukrajna` párt.

**Tesztek:** `node test/run-all.js` zöld. `schema.test.js` 72 → 79: a
melléknévi és angol alakok mind buszt adnak, a Fülöp-szigetekiek minden
alakban repülőt, a szótári pár is illeszkedik; a migrációra négy ellenőrzés
(a régi lista felfrissül, másodszorra már nincs mit tenni, a saját kalibrálás
sértetlen marad, a lookup nélküli régi mező is megkapja a listát).

**Nyitott / következő:**
- A **szabály-szerkesztő böngészőben nincs kipróbálva** (a `file://`-s app itt
  nem futtatható) — az első nyitáskor érdemes ránézni: Beállítások → Séma →
  „Hazautazás módja" → Szerkesztés.
- A javítás a következő indításkor fut le magától (a napló `SEMA_MIGRACIO`
  sorral jelzi); érdemes utána egy dolgozón ellenőrizni a `{{Közlekedési
  eszköz}}` jelölőt.
- Nettó bér mező továbbra sincs a sémában (lásd az előző bejegyzést).

## 2026-09-09 — A bér ezres tagolással megy az iratra

**Cél:** a bér-jelölők értéke legyen olvasható a dokumentumban: háromjegyű
csoportonként egy ezres elválasztó (450000 → 450 000).

**Változás** (`v10.53`):
- `js/schema/schema-store.js` — `formatNumber()`, és a `renderValue` a
  `number` típusú mezőket ezen engedi át (a `formatDate` mintájára).
  Exportálva `_formatNumber` néven, hogy közvetlenül is mérhető legyen.
- `js/modules/cases/case-eh.js` — az EH-panel a `number` mezőt is NYERSEN
  másolja, ahogy eddig a dátumot.
- `README.md` „Szám: ezres tagolás".

**Miért / döntés:**
- **A típus dönt, nem a mező neve.** Egy kulcslista (`gross_salary`, …) kódban
  élne és minden új mezőnél karbantartást kérne; a `number` típust ember
  állítja be a séma-szerkesztőben, és ott a „szám" mennyiséget jelent. Aminek
  a tagolás rossz volna (évszám, azonosító), az ma is `text` vagy `date` — az
  irányítószám, a házszám és a FEOR mind szöveg. Egy teszt őrzi, hogy ezek ne
  csússzanak át számmá.
- **A séma-attribútum (`format: 'ezres'`) elvérzett volna.** A `normalize()`
  csak az ismert mezőkulcsokat engedi át, és a MENTETT séma (`docgen-config
  .json`) nem frissül a seedből: a meglévő telepítésen a jelző soha nem
  jelenne meg. Csendben nem működő beállítás helyett inkább a típus.
- **Tárolni tagolatlanul tárolunk.** A tagolás megjelenítés, mint a dátumnál:
  az export, az adatbekérő és az EH-másolás a nyers alakot viszi. Az EH űrlap
  tagolatlan számot vár — a panel ezért kapta meg ugyanazt a kivételt, amit a
  dátum már használt.
- **Nem törő szóköz.** A magyar helyesírás szóközzel tagol, egy iraton viszont
  a szám nem törhet ketté a sor végén. (Ezt adja a `toLocaleString('hu-HU')`
  is, csak az a böngésző területi adataitól függ — itt kiszámítható alak kell.)
- **Amit nem ismerünk fel tiszta számként, nem írjuk át** („450000 Ft/hó",
  „megbeszélés szerint") — ugyanaz az elv, mint a csonka dátumnál. A kézzel
  beírt tagolást viszont újratagoljuk, hogy a kimenet ne függjön a gépeléstől.

**Tesztek:** `node test/run-all.js` zöld. `schema.test.js` 63 → 72 (tagolás,
nem törő szóköz, érintetlen tárolt érték, újratagolás, nem-szám érintetlen,
tizedes/előjel, típushoz kötöttség). `docgen-resolve.test.js` 42 → 44: a
jelölő a VALÓDI úton megy végig, és külön ellenőrzés őrzi, hogy a
`DocxService.formatValue` nem alakítja vissza számmá a tagolt értéket —
ott némán tűnne el a tagolás.

**Nyitott / következő:**
- **Nettó bér mező nincs a sémában** — csak `gross_salary` van, `net_salary`
  (vagy bármilyen nettó) sehol. A kérésben szerepelt, de nem lehetett mit
  formázni: amint felveszed a **Beállítások → Séma** lapon `number` típussal,
  a tagolást magától megkapja.
- Böngészőben nem próbáltam ki (a `file://`-s app itt nem futtatható) — az
  első generálásnál érdemes ránézni egy bér-jelölőre.
- Az előző munkamenet ága (`claude/eh-szamok-…`) **merge-elve** a `main`-be
  (PR #2), a `v10.52` tag helyben megvan, de a tag-push ebből a környezetből
  nem megy át — az első helyi push (`git push --follow-tags`) pótolja.

## 2026-09-09 — Az ügy EH száma átjön a dokumentumgenerálásba

**Cél:** néhány iraton fel kell tüntetni az EH számot. A munkavállalónak nincs
ilyen mezője a sémában, az adat viszont ott van kézzel felvive a **nyitott
ügyeken**. Kérdés volt, hogyan lehet ezt jelölőként áthúzni a generálásba.

**Változás** (`v10.52`):
- `js/services/case-repo.js` — `docIdentifiers(employeeId)` (melyik ügy száma
  megy ki és miért) + `docTags(employeeId)` (ugyanaz jelölőnevekre bontva) +
  `DOC_TAGS` (a jelölőnevek listája, egy helyen).
- `js/modules/docgen.js` — a `buildRenderRow` hozzáfűzi az ügy-jelölőket
  (`ugyJelolok`); a személyválasztó és a Generálás fül összesítője mutatja az
  EH számot (`ugyAzonositok`); több nyitott ügynél `CASE_EH_AMBIGUOUS` napló.
- `js/services/docx-service.js` — a `makeParser` mostantól exportált, hogy a
  jelölő-feloldás Node-ból is mérhető legyen (mint a `processCheckboxes`).
- `README.md` „Ügyszám a dokumentumon", `TERV-esemenyek.md` 5. szakasz.

**Miért / döntés:**
- **Nem séma-mező.** Egy `eh_number` mező a dolgozón rossz kérdésre válaszolna:
  az azonosító nem a személyé, hanem az ÜGYÉ, és egy dolgozónak több ügye
  futhat egyszerre — az első kettős ügynél összecsúszna. Az adat marad ott,
  ahol keletkezik; a generálás kéri el.
- **Csak NYITOTT ügyből.** Egy lezárt ügy száma egy most készülő beadványon nem
  hiányos adat, hanem téves: rossz ügyre hivatkozna. Üresen hagyva a *Hiányzó
  adatok naplója* kiírja — az üres mező javítható, a rossz szám észrevétlen.
- **A két szám ugyanabból az ügyből.** Nem a legfrissebb EH szám a legfrissebb
  iktatószámmal párosítva: a hatóság a kettő párosából azonosítja az ügyet, egy
  kevert páros sehová nem mutat. Ezért van EGY forrásügy (a legutóbb megnyitott,
  amelyiknek már van száma), és mindkét szám onnan jön.
- **A választás nem néma.** Ha több nyitott ügy is hordoz számot, az összesítőn
  `⚠` kerül a szám mellé, a generálás pedig naplózza, melyiket választotta —
  utólag meg kell tudni mondani, melyik ügy száma ment ki az iratra.
- **Több írásmód.** `{{EH szám}}`, `{{EH-szám}}`, `{{EH_szám}}`, `{{ehNumber}}`,
  `{{eh_number}}` … mind ugyanaz. A sablonokat emberek írják; egy kötőjel nem
  lehet az a részlet, amin egy beadvány elcsúszik.
- **Az előjegyzett ügy nem takar el semmit.** Az `openNextCase` a JÖVŐBE nyitja
  a következő ügyet, tehát a sorrendben elöl áll — de mivel még nincs száma,
  a szűrés átlép rajta, és a folyamatban lévő ügy száma megy ki.

**Tesztek:** `node test/run-all.js` zöld. `cases.test.js` 64 → 74 (a választás
szabályai: lezárt ügy kimarad, a két szám egy ügyből jön, kétértelműség
jelzése, más dolgozó ügye nem szivárog át, törölt szám eltűnik).
`docgen-resolve.test.js` 34 → 42: az ügyszám-jelölőket már a **valódi**
feloldó (`DocxService.makeParser`) oldja fel, nem a normalizálási szabály
másolata, és a jelölőnevek a `CaseRepo.DOC_TAGS`-ből jönnek — egy alak
törlése elbuktatja a tesztet (lemérve). Külön teszt őrzi, hogy a sémának
NINCS ilyen nevű mezője: ha lenne, a feloldó nyerne a sor előtt, és az ügy
száma helyett egy soha ki nem töltött mező menne ki.

**Nyitott / következő:** böngészőben nem próbáltam ki (a `file://`-s app itt
nem futtatható) — első nyitáskor érdemes ránézni a Generálás fül összesítőjére
(ott az EH szám a sablonchipek előtt), és egy próbagenerálásra `{{EH szám}}`
jelölővel. Ami felmerült, de nem lett megcsinálva: a **fájlnév-minta** még nem
ismeri az ügyszámot (`[EH szám]` token a `DocxService.NAME_TOKENS`-ben) — ha az
iratokat ügyszám szerint kell mappázni, ez a következő lépés.

## 2026-09-07 — Ügy törlése; a szám-javítás átmegy az idővonalra; teljes dolgozólista

**Cél:** három kérés. (1) A megnyitott ügy legyen törölhető úgy, hogy a
dolgozó visszakerüljön a lejárók közé. (2) Hibajelentés: „egy ügyben
EH-számot töröltem, mentettem, de mégis megmaradt az adat." (3) A bal sávban
minden dolgozó jelenjen meg, ne csak a 90 napon belül lejárók.

**Változás** (`v10.51`):
- `js/services/case-repo.js` — `javitEsemenyeken()`; az `update()` a javítást
  visszamenőleg átvezeti az esemény-pillanatképeken. A `destroy()` már megvolt,
  nem kellett hozzányúlni.
- `js/modules/cases/cases-view.js` — „Ügy törlése" gomb + megerősítő
  párbeszéd (`torlesMegerosites`); a javaslatlistából teljes dolgozólista
  (`nyitottHosszabbitas`, `javaslatMeta`), a kereső erre is hat.
- `css/cases.css` — `.cv-del` (jobb szélre húzott, piros ghost gomb).
- `TERV-esemenyek.md` 3. — a szám-javítás szemantikája.

**A hiba gyökere (2):** nem a mentés romlott el. **Minden esemény eltárolja,
mi volt a szám a rögzítés pillanatában, és az idővonal EZT mutatja**, nem az
ügy mezőjét. A törlés a mezőt kiürítette (ellenőrizve: `case.ehNumber` `""`
lett és mentődött), a bejegyzések viszont hordozták tovább a régi értéket —
így a képernyőn minden maradt a régiben. Az `update()` ezért mostantól átírja
azokat a bejegyzéseket, amelyek a **korábbi értéket** mutatták. Amihez nem
nyúl:
- **üresről felvitt szám** — az tényleg később keletkezett (megjött az
  iktatószám); visszamenőleg odaírva azt állítanánk, hogy már az ügy
  megnyitásakor is megvolt. Az ilyen eset amúgy is új bejegyzést kap.
- **eltérő értékű bejegyzés** — valódi történeti adat (két külön szám volt),
  nem elírás.

**Miért / döntés:**
- **A törléshez nem kellett „visszaállítás" (1).** A bal sáv listája élőben a
  nyitott ügyekből számol, ezért az ügy eltűnésével a dolgozó magától
  visszakapja a napszámát — lemérve teszttel. Ami NEM áll vissza: a lezáráskor
  rögzített azonosító a dolgozónál marad, ezt a párbeszéd ki is írja.
- **A teljes lista a fül belépője (3).** Aki nem volt a 90 napos ablakban,
  ahhoz erről a fülről nem lehetett hozzáférni — sem ügyet nyitni, sem az
  EH-panelt megnyitni rá. A napszámot továbbra is a `suggestRenewals` adja
  (`belul: Infinity`), akit az kihagy — nincs lejárata, vagy már van nyitott
  meghosszabbítása —, azt utána fűzzük hozzá: így a sürgősség a lista elején
  marad. A cím `Közelgő lejárat, nyitott ügy nélkül` → **`Dolgozók`**.
- **Nyitott ügyű dolgozóra kattintva az ÜGY nyílik meg**, nem egy új —
  különben egy kattintással duplán nyitnánk ugyanazt.
- **A kereső mostantól a dolgozólistára is hat.** Teljes névsor mellett egy
  keresőmező, ami csak az alatta lévő ügylistát szűkíti, félrevezető.

**Tesztek:** `node test/run-all.js` zöld (`cases.test.js` 58 → 64). Hat új
ellenőrzés: a törölt szám eltűnik az idővonalról, az elgépelt javítása átmegy
a korábbi bejegyzéseken, az üresről felvitt NEM megy vissza, az eltérő értékű
bejegyzés érintetlen, a törölt ügy dolgozója visszakerül a javaslatok közé,
és nem létező ügy törlése nem hiba.

**Nyitott / következő:** böngészőben nem próbáltam ki (a `file://`-s app itt
nem futtatható). Első nyitáskor érdemes ránézni: a bal sáv listája most
mindenkit hoz — ha sok a dolgozó, lehet, hogy a `.cv-suggest__list` 30vh-s
korlátja szűk lesz, és érdemes megosztani a helyet az ügylistával.

## 2026-09-07 — Javaslatlista névsorban; a kézi EH-sorok elrejthetők

**Cél:** két kérés az első éles használat után. (1) A „Közelgő lejárat,
nyitott ügy nélkül" lista ne csak a hátralévő napok szerint rendezzen, hanem
névsorban is, mindkét irányban. (2) A kézzel töltendő EH-mezők legyenek egy
gombbal teljesen eltüntethetők — így zavaróak.

**Változás** (`v10.50`):
- `js/modules/cases/cases-view.js` — `RENDEZESEK` (nap / A→Z / Z→A), a
  javaslatlista fejlécébe egy körbeforgó pirula gomb. Az állapot
  `Settings: cases_suggest_sort`.
- `js/modules/cases/case-eh.js` — `lathatoSorok()`, a fejlécben kapcsoló;
  állapot `Settings: eh_hide_manual`.
- `css/cases.css` — a `.cv-suggest__title` flex sor lett (cím + gomb), a
  `.cv-suggest__sort` visszaveszi a nagybetűsítést, az `.eh-kezi` a fejléc
  jobb szélére húz. Új gombstílus nincs: mindkettő a meglévő `.cv-filter`.
- `TERV-enterhungary.md` 12.5 — a rejtés indoklása és a mért számok.

**Miért / döntés:**
- **A rendezés a megjelenítés dolga, nem a `CaseRepo`-é.** A
  `suggestRenewals` továbbra is nap szerint rendezve ad; a névsort a nézet
  teszi rá. Egy körbeforgó gomb, nem három: három állapotnak egy vezérlő is
  elég, és a felirat mindig megmondja, hol tartunk.
- **A kézi sor ≡ `manual:` sor.** Lemértük: a 77 forrás nélküli sor pontosan
  a `manual`-lel jelölt 77 — nincs olyan sor, ami véletlenül maradt forrás
  nélkül, tehát a szűrés nem takar el hibát.
- **Az üresen maradó panelcímek is kimaradnak** (c7: 36 → 21 panel). A szűrés
  hátulról előre megy, mert így az „üres-e a panel" egy lépésben eldönthető.
- A rejtés **tisztán megjelenítés**: a kézi sorok eleve nem voltak sem
  másolhatók, sem a Tab-láncban, ezért a „N másolható mező" számláló nem
  változik (mérve: 31 mindkét állapotban).
- Mindkét beállítás **megjegyződik** — a `cases_side_collapsed` mintájára:
  aki egyszer beállítja, annak holnap is úgy induljon.

**Tesztek:** `node test/run-all.js` zöld. A `test/eh-forms.test.js` mostantól
a `case-eh.js`-t is betölti (DOM nélkül is betölthető), és három ellenőrzés
őrzi a `_lathatoSorok`-ot: nem marad kézi sor, nem marad üres panelcím, és
kézi sor nélküli listán semmit nem vesz el. Fejléc nélküli füst-próba: a
c7 220 → 129 sorra, a fő űrlap 84 → 48 sorra rövidül.

**Nyitott / következő:** böngészőben egyik sem lett kipróbálva (a `file://`-s
app itt nem futtatható) — az első nyitáskor érdemes ránézni a két gombra:
a javaslatlista fejlécében a rendezés-pirulára, az EH-fejléc jobb szélén a
„Kézi mezők elrejtése" gombra.

## 2026-09-07 — Az okmány átvétele: elérhetőség a Beállításokból

**Cél:** az EH-panel „Az okmány átvétele" szekciójában az e-mail cím és a
telefonszám ne munkavállalónként jöjjön a nyilvántartásból, hanem egy helyen,
a Beállítások fülön legyen megadható.

**Változás** (`v10.49`):
- `js/services/settings-service.js` — `ehContact()` / `setEhContact()`,
  `eh_contact` kulcson. Alapértelmezett: `daniel.horvath@aumovio.com` és
  `+36205799979`.
- `js/schema/eh-forms.js` — új sorkulcs: `setting`. Az `email` és a `telefon`
  sor `key: 'email'` / `key: 'telephone'` helyett `setting`-ből jön.
- `js/modules/cases/case-eh.js` — `ertekOf` feloldja a `setting` sorokat
  (`fajta: 'beallitas'`); a fejléc „N másolható mező" számlálója is ismeri.
- `js/modules/settings/settings-view.js` — új kártya („Enter Hungary — okmány
  átvétele") két mezővel és mentés gombbal. Nincs új CSS: a meglévő
  `sv-form` / `ef-field` osztályok.

**Miért / döntés:**
- **Az ügyintézőé, nem a munkavállalóé.** Az okmányról szóló értesítést az
  ügyet vivő kapja, ezért adatkörileg sem a nyilvántartásba való — külön
  sorkulcs (`setting`) tisztább, mint egy munkavállalói mező felülírása.
- **Üresre törölt mező üres marad**; csak a soha nem mentett esik vissza az
  alapértelmezettre. A szándékos törlést nem írjuk felül.
- Az `email` sor címkéje eddig egy elrontott scrape-maradék volt
  (`div class="ub col-sm-6…"`), most `e-mail cím`. Csak a látható címke
  változott, az `eh` horgony nem.

**Tesztek:** `node test/run-all.js` zöld. A `test/eh-forms.test.js` sandboxa
mostantól a `settings-service.js`-t is betölti (localStorage-pótlékkal), és
őrzi, hogy minden `setting:` név feloldható; a másolható DB-s mezők száma
31 → 29 (a két sor kikerült a nyilvántartásból).

**Nyitott / következő:** a Beállítások fülön böngészőben nem próbáltam ki
(a `file://`-s app nem futtatható itt) — az első élesben nyitáskor érdemes
ránézni a kártyára és egy mentésre.

## 2026-09-04 — Enter Hungary kitöltés-segéd: terv + megvalósítás

**Cél:** az EH űrlap kitöltése ma két ablak közti fejből-másolás. Kérés: az
Ügyek fülön, megnyitott ügynél egy modul, ami a munkavállaló adatait az **EH
sorrendjében** mutatja, egy kattintással vágólapra teszi, és helyben
szerkeszthető (a DB-be visszaírva). Playwright/automatizáció most nem cél.
Ezen felül két javítás az Ügyek fül bal sávján.

**Változás** (`v10.47`, terv: [TERV-enterhungary.md](TERV-enterhungary.md)):
- `js/schema/eh-forms.js` — **ÚJ**. Az EH űrlap adatként: fő űrlap 83 sor,
  betétlap 103 sor (a három jogcím közös listában, `only:` jelöléssel),
  plusz az `EH_EMPLOYER` cégadat-blokk. A vázat eldobható szkript nyerte ki a
  négy mentett HTML-ből, a `key`/`employer` hozzárendelés kézi.
- `js/modules/cases/case-eh.js` — **ÚJ**. A panel: értékfeloldás, másolás,
  helyben szerkesztés, billentyűkezelés, eltérés- és hosszjelzés.
- `js/modules/cases/cases-view.js` — két fül a részletezőn (Idővonal /
  Enter Hungary); a javaslatlista `slice(0,5)`-je törölve, darabszám a címben;
  `EmployeeRepo.onChange` nem rajzol újra, ha az EH-panelen áll a fókusz.
- `js/utils.js` — a `copyText`/`execCopy` ide költözött a
  `settings-view.js`-ből (−20 sor ott, +0 új logika).
- `css/cases.css` — `.eh-*` panel, `.cv-tabs`, a `.cv-row` kétsorossá tétele,
  `.cv-suggest__list` görgetése, `@media (max-width:1200px)` → 300 px-es bal
  sáv, és a `#tab-cases.active` fix magassága.
- `test/eh-forms.test.js` — **ÚJ**, 20 állítás; `test/run-all.js` bejegyzés.
- `index.html` — két script-sor.

**A négy mentett EH űrlap** (a felhasználótól, 2026-09-01 és 09-04):
fő űrlap (`tipus=tartcelharm`, 90 mező + 8×19 hozzátartozó),
Vendégmunkás (`-c7`, 103), EU Kék Kártya (`-c9`, 95), Nemzeti Kártya
(`-c12`, 99). A mentések a `Downloads` mappában és a pyds-explorer
`explorer-output`-jában vannak — **nem kerültek be a repóba**.

**Miért / döntés:**
- **A funkció lényege a MÁSOLÁS** — ez a terv gerince, a felhasználó
  középen mondta ki, és átírta a felét. Az EH mezői két csoportra bomlanak:
  **másolható** (`<input type=text>`) és **listás** (`<select>`, rádió,
  checkbox). Legördülőbe a vágólapról nem lehet értéket tenni, tehát oda
  **nem építünk átalakító logikát**. Ez törölt a tervből egy
  formazó-függvénytáblát (`kozterulet_kicsi`/`emelet`/`utlevel_tipus`, ~60
  sor), a tesztkészletét és egy megfeleltetési táblát. Számokban: fő űrlap
  40 DB-s mezőjéből 30 másolható / 10 listás.
- **A három munkavállalási lap 93 mezője azonos**, csak 10 / 2 / 6 az eltérés.
  Ezért **egyetlen sorlista** `only: ['c7']` jelöléssel, nem háromszor másolt
  tömb.
- **A fő űrlap minden jogcímnél ugyanaz** — a rejtett mezők mutatják
  (`tipus=tartcelharm` generikus, a jogcímet egy `tartcel` hidden hordozza).
  A felhasználó elfogadta a következtetést, nem kérünk újabb mentést.
- **A c7 lap 103 mezőjéből ~46 állandó cégadat.** Döntés: `EH_EMPLOYER`
  **adatblokk** az `eh-forms.js`-ben — nem beállítás-felület (egy cég van),
  és nem az EH saját „adatok beemelése" gombja (az egyszerre egy céget jegyez
  meg, a böngészőben). Az értékek a cégkivonatból megvannak (hatályos
  2026-08-30): `AUMOVIO Hungary Kft.`, adószám `10518869-2-19`, KSH-szám
  `10518869 2611 113 19`, TEÁOR'25 `2611`, székhely `8200 Veszprém,
  Házgyári út 6-8.`
- **A blokkban EH-alak áll, nem a cégkivonaté** — ez a session konkrét
  felfedezése. Az EH `pattern` attribútummal validál: a KSH-szám mintája
  `\d{8} \d{4} \d{3} [012]\d`, tehát **szóközös**, míg a cégkivonat
  kötőjellel írja — lemérve: a kötőjeles alak elbukik, a szóközös átmegy.
  Az adószám viszont marad kötőjeles (`\d{10}|\d{8}-\d-\d\d`). Nincs
  futásidejű átalakítás: egy adat, egy helyes alak, és egy teszt-állítás rá.
- **A munkavégzés helye egyelőre mindig `1106 Budapest, Napmátka utca 6.`**
  (a cégkivonat 7/2. fióktelepe) — egy érték, tehát a cégadat-blokkba való,
  nem választóba. Az EH `munkavegzeshelye…` blokkjában **nincs `kerulet`
  mező** (a székhely- és levelezési blokkban van), és nincs hossz-korlát sem.
- **Billentyűkezelés** (TERV 6.7) — a felhasználó Alt+Tab-bal vált ablakot,
  tehát a kéz a billentyűzeten van; ha a másoláshoz egérrel egy 28 px-es
  gombra kell célozni, az ablakváltás nyeresége elvész. Egy teljes kérelem
  (fő + c7) **~71 másolható mező**. Kiosztás: `Tab` csak a **másolható**
  sorokat járja (a listások `tabindex="-1"`), `Enter` = **másol + továbblép**
  (ez a kulcs: visszatéréskor már a következő mezőn állsz), `Ctrl+C` natívan
  megy, `F2` nyitja a szerkesztést, `Esc` elveti.
- **A mező `readonly` alapból.** Fókuszáláskor kijelöljük a tartalmát (ettől
  működik a `Ctrl+C` saját kód nélkül) — egy kijelölt, szerkeszthető
  mezőben viszont **egy véletlen leütés törli az egész értéket**, és 71
  mezőn Tab-bal végighaladva ez nem elméleti kockázat. ~18 sor pluszkód,
  cserébe a gyakori művelet (másolás) egy billentyű, a ritka (javítás)
  kettő.
- **Üzemi méret: 960 px széles ablak** (1920×1080, fele-fele dokkolva a
  DocGen és az EH között) — a másolás csak így gyors. Három akadály
  (TERV 6.6): az `.app-root { min-width: 920px }` mindössze 25 px tartalékot
  hagy egy 945 px-es viewporton; a `.cv-side` fix 380 px-e a hely 40 %-a; és
  a sorelrendezés nem volt megtervezve. Megoldás: a min-width feloldása az
  Ügyek fülre, `@media (max-width:1200px)` → 300 px-es bal sáv, és
  háromoszlopos rács (címke / érték / `⧉`) **tördelő, nem csonkoló**
  címkével — az EH-n a címke alapján keresed a rovatot.
- **A DB alakja nem változik.** Két helyen merült fel sémabővítés —
  szálláshely jogcíme és részletes iskolai végzettség — mindkettő **listás
  mező**, tehát a tárolt érték sem spórolna kattintást. Marad a jelzés.
- Az iskolai végzettség **négy különböző listával** szerepel (fő űrlap 4,
  c7 8, c9 11, c12 10 érték), a közterület jellege kettővel (fő űrlap 42
  kisbetűs, betétlap 184 nagybetűs). Mind listás — a panel csak szűkítő
  javaslatot ír ki, statikus szövegként.
- A `copyText`/`execCopy` **nem íródik újra**: a `settings-view.js`-ből a
  `js/utils.js`-be költözik (`file://` alatt kell az `execCommand`-tartalék).
- Az Ügyek fül két hibája **egy ok két tünete**: a `cv-suggest` `slice(0,5)`-je
  levágja a lejárat-listát, a `.cv-row__meta` `flex: 0 0 auto`-ja pedig a
  hosszú `deadlineText` („Nincs határidő – add meg: …") miatt a névre tolódik.
  Mindkettő CSS + egy sor törlés; a `sorHtml()` markupja marad.

**Tesztek:** `node test/run-all.js` — minden készlet zöld (a függvénykönyvtár
366 állítás + az új 20). Az `eh-forms.test.js` a cégadatokat az EH SAJÁT
`pattern`-jein méri, ellenpróbával együtt (a kötőjeles KSH-szám helyesen
bukik). Böngészőben, **945 × 950 px viewporton** végigpróbálva: Tab-lánc
(70 fókuszalható elem, mind másolható mező), Enter = másol + továbblép,
F2/Esc, readonly-védelem, cégadat-sor védettsége, mentés history-val
(`source: eh-panel`), kötelező mező üresre törlésének elutasítása, rossz
dátumformátum elutasítása, és hogy nincs vízszintes görgetősáv.

**Három felfedezés a megvalósításból** (TERV 12. pont) — mindhárom némán
rontott volna:
1. **A dátumot nyersen kell adni.** A `resolveValues` magyar alakra formáz
   (`1988.04.12.`), az EH viszont `ÉÉÉÉ-HH-NN`-t vár. A panel a `date`
   mezőknél a tárolt értéket használja. Teszt rögzíti, hogy a kettő eltér.
2. **Az `EmployeeRepo.update` nem őrzi a séma-szabályokat** — csak az
   azonosítókat nézi. Az első próbán egy kötelező mező üresre törlése
   némán átment. A panel ezért mentés előtt külön hívja a
   `SchemaStore.validateValues()`-t. **Ez bármelyik jövőbeli szerkesztő
   felületre igaz** — három teszt rögzíti a munkamegosztást.
3. **Az egész oldal görgött, nem a panelek.** A `.tab-content.active` csak
   `min-height`-ot kap, így 15 üggyel az oldal 3700 px, az EH-panellel 7300 px
   lett, és a fejléc kicsúszott. A kérés így nem teljesült volna. Javítás:
   `#tab-cases.active` fix magasság + `overflow: hidden`.

**Nyitott / következő:**
- **Ellenőrizendő élesben:** az EH irányítószám-mezői
  `role="iranyitoszam" telepules="…" kerulet="…" megye="…"` attribútumokat
  viselnek — alighanem **maguk töltik ki a települést**. Ha ez beillesztésre
  is lefut (nem csak gépelésre), a `település` sor másolása kihagyható. A
  mentett HTML-ből nem dönthető el.
- Az űrlapleírás vázát eldobható szkript nyerje ki a mentett HTML-ekből
  (`tools/eh-scrape.js`); a kimenet megy verziókövetésbe, nem a futtatás.
- Ismert plafonok: hozzátartozók (`hr_children` szabad szöveg vs. 8 × 19
  rovat), külföldi cím bontása, állampolgárság melléknévi alakja.

## 2026-08-19 (6.) — Szótár: kétirányúság kimondva, néma hibák láthatóvá téve

**Cél:** a felhasználó nem tudta kitalálni, milyen jelölővel hivatkozzon
ugyanarra az adatra magyarul és angolul (konkrét eset: „EU Kék Kártya" a DB-ben,
„EU Blue Card" a szótárban). Kiderült, hogy **a funkció eddig is működött** — a
dokumentáció tanított rossz modellt.

**Változás** (`v10.46`, terv: [TERV-szotar.md](TERV-szotar.md)):
- `js/schema/schema-store.js` — `normalize()`: az enum-érték angol alakja a
  MAGYARRA esik vissza, nem a gépi `id`-re. Új `isUntranslated(tag, values)`:
  angol alakot kérő jelölő szabad szöveges mezőn, adattal, szótári pár nélkül.
  Új `validateDictionary(dict)`, a `validateSchema` is meghívja.
- `js/schema/seed-schema.js` — `plane = repülő` törölve (ütközött az
  `airplane = repülő`-vel, a HU→EN irány „első nyer" alapon dőlt el).
- `js/modules/docgen.js` — `makeSchemaResolver(emp, forditatlan)` opcionális
  Setbe gyűjti a fordítatlan jelölőket; a generálás átadja a naplónak.
- `js/modules/docgen/missing-log.js` — új „Fordítatlan" oszlop.
- `js/modules/settings/settings-view.js` — a séma-sorokon másolható jelölő
  (`{{kulcs}}` + `+_en` chip) és a fordítás forrása (`szöveg → szótár` /
  `választható → értéklista`); a szótár-kártyán oszlopfelirat, élő előnézet,
  ellentmondás-számláló, „Hiányzó párok keresése" gomb, `copyText` segéd.
- `css/registry.css` — `.sv-tag`, `.sv-dict-head`, `.sv-dict-preview`; a
  `.sv-row` rács szélesebb (150px a típusoszlopnak).
- `README.md` — a „Szótár" szakasz újraírva; új „Melyik mezőnél mi fordít".

**Miért / döntés:**
- **A szótár PÁR, nem irány.** A `translate()` mindkét oldalon illeszkedik,
  tehát mindegy, melyik nyelven van az adat. A doksi viszont azt írta, hogy
  `{{x_eng}}` „ahogy a táblázatban érkezett" — ebből egyirányú szótárra lehetett
  következtetni. Ez volt a hiba gyökere, nem a kód.
- **A sorrend viszont számít, és semmi nem védett ellene.** Nyelvfelismerés
  nincs, csak pozíció: fordítva felvéve némán felcserélődik a két kimenet.
  Ezért lett heurisztikus figyelmeztetés (magyar betű az „angol" oldalon, a
  magyaron meg nem) — figyelmeztetés, nem hiba, mert heurisztika.
- Az enum `en` fallbackje azért a magyar és nem az `id`: „EU Kék Kártya" egy
  angol rovatban rossz, de olvasható; `eu_blue_card` hibásnak látszó gépi
  szemét egy hatósági iraton.
- A „Hiányzó párok" lista **mezőnként** csoportosít, mert a szkennelés a
  személy- és utcaneveket is fordítatlannak látja (azok is `text` mezők).
  A csoportosítás így zajszűrő — mezőnkénti konfiguráció és új sémafogalom
  nélkül. Mindkét oldalra az eredeti érték kerül: nem találgatjuk, melyik
  nyelvű az adat.
- A séma-soron az `_en` jelölő rövidítve (`+_en`) jelenik meg: kiírva a két
  teljes jelölő 72 mezőből mindnél új sorba tört, és megduplázta a lista
  magasságát. Így 16 sor tördel, nem mind.

**Tesztek:** `node test/run-all.js` — minden készlet zöld.
`test/docgen-resolve.test.js` 21 → 34 eset (szótár mindkét irányban,
normalizálás, fordítatlan-felismerés, enum-fallback, szótár-validáció).
Böngészőben localhostról végigpróbálva: a jelölő-chipek másolása, a
`+_en` hiánya dátum/szám mezőn, az élő előnézet a kurzor alatti sorra (fordított
párnál látványosan felcserélt kimenet), a mentés utáni figyelmeztetés, és a
„Hiányzó párok keresése" 8 értékkel 5 mezőben (a szótárban meglévő `welder`
helyesen kimaradt).

**Nyitott / következő:**
- Az **angol címke jelölőként magyar értéket ad** (`{{Purpose of Residence}}` →
  „EU Kék Kártya"), mert a közvetlen mezőtalálat mindig `lang='hu'`. Szándékosan
  NEM nyúltunk hozzá: viselkedésváltozás, ami a már kiadott sablonokat érinti.
  Indoklás és a 3 soros javítás: `TERV-szotar.md` 5. pont.
- A szótár globális, mezőfüggetlen — `position="car"` → „autó". Ismert plafon,
  felvezető út (opcionális harmadik oszlop) a tervben, G6.
- A `merge.js:139` (`row['Vezetéknév']` a `{id, fields}` alakú rekordon)
  továbbra is nyitott.

## 2026-08-19 (5.) — Visszavont mezők kiejtése; kommentdoboz pontban méretezve

**Cél:** (1) a friss telepítésen letöltött üres adatbekérő BM/BN oszlopában
megjelent az „Identity Card Number" és a „Professional Background" — a
fejlesztői gépen nem; (2) a cellakomment doboza a korábbi kérés ellenére nagy
maradt.

**Változás** (`v10.45`):
- `js/schema/schema-store.js` — új `removeRetiredFields()` a `RETIRED_KEYS`
  listával (`hr_id_number`, `hr_professional_background`). Az
  `addMissingSeedFields` párja: az csak hozzáad.
- `js/modules/registry/registry-view.js` — a séma-felhozatal ezt is futtatja.
- `js/services/xlsx-write.js` — a kommentdoboz szélessége mostantól PONTBAN van
  megadva (`NOTE_WIDTH_PT = 200`), és a záró oszlopot a tényleges
  oszlopszélességekből keressük (`noteEndColumn`). A `toBuffer` átadja a lap
  oszlopszélességeit az `enlargeNoteBoxes`-nak.
- `test/schema.test.js`, `test/xlsx.test.js` — regressziós tesztek mindkettőre.

**Miért / döntés:**
- A BM/BN nem seed-hiba: a két mező a 2026-08-18-i sémaátrendezéskor ki lett
  véve a `SEED_SCHEMA`-ból, de a `load()` a MENTETT configot használja, és eddig
  csak hozzáadni tudtunk hozzá. Ezért látszott csak régi telepítésen. A
  visszavonás CSAK a nevezett kulcsokra vonatkozik, tehát a felhasználó saját
  mezői nem eshetnek áldozatul; a rekordokban levő értékeket szándékosan
  meghagyjuk (a sémából kiesett kulcsot senki nem olvassa, viszont
  visszahozható).
- A kommentdoboz azert maradt nagy, mert a méret FIX 5 OSZLOP volt, az oszlopok
  viszont 10 és 38 karakter között váltakoznak: ugyanaz az „5 oszlop" hol 200,
  hol 700 pontot jelentett. A 2026-08-19-i „kisebb kommentdoboz" csak a
  MAGASSÁGOT vitte 9-ről 6 sorra — a szélességhez nem nyúlt. Most a cél 200 pt,
  és ott állunk meg, ahol a doboz a legközelebb van hozzá (nem „amíg el nem
  éri": egy 38 karakteres oszlop önmagában 229 pt).

**Tesztek:** `node test/run-all.js` — minden készlet zöld. Böngészőben, régi
mentett sémát szimulálva: betöltéskor kiesik a két mező, az export 64 oszlop
(utolsó komment BL3, nincs BM/BN). A kommentdobozok 109–286 pt, átlag 200 pt,
egységesen 6 sor magasak.

**Nyitott / következő:** ha a jövőben újabb seed-mezőt vonunk vissza, azt fel
kell venni a `RETIRED_KEYS` listára — különben a régi telepítésekben marad.
A `merge.js:139` (`row['Vezetéknév']` a `{id, fields}` alakú rekordon) továbbra
is nyitott.

## 2026-08-19 (4.) — Import a 4. sortól; kijelölhető nyilvántartás-tábla

**Cél:** (1) az adatbekérő-import a címkesort is személyként olvasta be;
(2) a munkavállaló-táblázatban nem lehetett sorokat kijelölni, így nem volt
tömeges adminisztráció; (3) szűk ablakban a sorbéli gombok levágódtak;
(4) az oszlopok nem voltak átrendezhetők — a BEVapp táblázatát kérték vissza.

**Változás** (`v10.44`):
- `js/modules/registry/xlsx-io.js` — az import a profil `keyRow`/`firstDataRow`
  értékeivel olvas (1: kulcsok, 2: szakaszcímek, 3: angol címkék, 4: első adatsor).
- `vendor/client-picker.js` + `.css` — `ClientPicker.inline({ container, … })`:
  ugyanaz a komponens, csak nem modal. Új: `setRows()` (kijelölés kulcs szerint
  marad meg), `selectedKeys()`, `clearSelection()`, `onSelectionChange`, `rowClass`,
  `search: false`. Inline módban nincs fejléc/Mentés-Mégse, és a billentyűk csak
  akkor az övéi, ha a fókusz a táblában van.
- `js/modules/registry/registry-view.js` — a `#rg-list` tábla erre állt át:
  jelölőnégyzetek, Shift-tartomány, oszlopválasztó (74 sémamező), rendezés,
  Excel-stílusú szűrők, mentett nézetek. A rekord-műveletek EGY helyen, a tábla
  alatti sávban (Előzmények / Szerkesztés → 1 kijelöltnél; Kilépettnek jelölés ↔
  Visszavétel / Export / Törlés → bármennyinél). `openExitDialog` és
  `confirmDestroy` mostantól tömböt kap. A `toggleExit` és a `renderRow` kiesett.
- `css/app.css` — `.workspace { min-width: 0 }`: e nélkül a széles tábla az egész
  oldalt kitolta vízszintesen a saját görgetője helyett.

**Miért / döntés:**
- Az import gyökéroka nem az olvasóban volt: `XlsxRead.readRows` beépített
  alapértelmezése `firstDataRow: 3`, az élő sablon viszont 2026-08-18 óta
  szakaszcím-sort is tartalmaz. A `tools/adatbekero.js` már helyesen a profilból
  vette a sorszámokat — az UI-import maradt le róla.
- Új tábla helyett a már vendorolt (és a BEVapp-példánnyal bitre azonos)
  ClientPickert bővítettük beágyazott móddal. Egy komponens, két használat.
- Előbb ragadós akció-oszlop készült (adat csúszik ki, gomb marad), de a
  soronkénti négy gomb ~380px-et vitt el minden sorból. A kijelölés-alapú sáv
  ezt kiváltja, így az akció-oszlop támogatása kikerült a komponensből.

**Tesztek:** `node test/run-all.js` — minden készlet zöld (új: az üres sablon
csak a profil szerinti első adatsortól olvas; a tábla kijelölhető és a műveletek
alatta vannak). Böngészőben végigpróbálva localhost-ról (`.claude/launch.json`,
python http.server): kijelölés, gomb-tiltottsg, tömeges kiléptetés, visszavétel,
előzmények, szerkesztés, oszlopválasztó, és hogy 1100px szélességnél az oldal
nem tágul túl.

**Nyitott / következő:**
- `js/modules/docgen/merge.js:139` továbbra is `row['Vezetéknév']`-ként olvassa a
  `clientRows` elemeit, pedig azok `{id, fields}` alakúak — a per-client
  merge-előnézet fájlnevei valószínűleg üresek. Nem ehhez a kéréshez tartozik.
- Az Ügyek fül táblázata még a régi `data-table` — ha kell, ugyanezzel a
  `ClientPicker.inline` mintával átállítható.

## 2026-08-19 (3.) — Sablonmappa-váltás javítása + UUID-k elrejtése

**Cél:** a „Másik sablonmappa választása” gomb megnyitja a megerősítő párbeszédet, de az
„Igen, váltok” nem csinált semmit — csak az app újratöltése + engedély-megtagadás után
lehetett másik mappát választani. Emellett az összesítő kártya a személyek belső
azonosítóját (UUID) írta ki név helyett.

**Változás** (`v10.43`):
- `js/services/fs-service.js` — `getOrRequestDir(key, description, { force })`. `force: true`
  esetén átugorja az IndexedDB-ben tárolt handle-t, így mindig feljön a mappaválasztó.
- `js/modules/docgen.js` — `onSetTemplatesDir({ force })`; a váltás megerősítése
  `force: true`-val hívja. Új `clientLabel(id)` helper; az összesítő kártya és a chip-sor
  ezen keresztül névvel dolgozik. `loadFromRegistry()` az első `render()` ELŐTT fut,
  hogy a névfeloldáshoz legyen `clientRows`.
- `test/auto-tests.js` — két regressziós teszt mindkét hibára.

**Miért / döntés:** a gyökérok nem a dialog-handler volt, hanem a `getOrRequestDir`
„cache-first” viselkedése: a törlött `state.templatesDir` után a függvény a még érvényes
engedélyű RÉGI handle-t adta vissza, tehát ugyanaz a mappa állt vissza. A kimeneti
mappánál ez már meg volt oldva (`_pickAndSaveOutputDir` közvetlen picker) — itt nem
másoltuk le a mintát, hanem a közös függvényt bővítettük, hogy egy helyen legyen.
A `clientLabel` hiányzó rekordnál `(ismeretlen személy)`-t ad, nem az azonosítót — UUID
semmilyen úton ne szivárogjon a felületre.

**Tesztek:** `node test/run-all.js` — minden készlet zöld.

**Nyitott / következő:** `js/modules/docgen/merge.js:139` a `clientRows` elemeit
`row['Vezetéknév']`-ként olvassa, pedig azok `{id, fields}` alakúak — a per-client
merge-előnézet fájlnevei valószínűleg üresek. Nem ehhez a hibához tartozik, nem
nyúltunk hozzá.

## 2026-08-19 (2.) — Sürgősségi kontakt: Information for HR → Contacts

**Cél:** A felhasználó egy újabb referenciafájlt küldött (`adatbekero (1).
xlsx`), amiben a `hr_emergency_contact_name`/`hr_emergency_contact_phone`
mezőt átrakta az „Information for HR" szakaszból a „Contacts" szakasz
végére (email, telephone után).

**Változás:** (a commit után várhatóan `v42`)
- `js/schema/export-profiles.js` — a két kulcs átkerült az „Information for
  HR" `sections`-bejegyzés kulcslistájából a „Contacts"-éba (a végére).
- `test/xlsx.test.js` — `ADATBEKERO_SORREND` frissítve.
- `README.md` — a szakasz-összefoglaló és a HR-oszlopok leírása frissítve.

**Miért / döntés:** Egyszerű, egyértelmű átrendezés, a kapott fájl oszlopkulcs-
sorrendjével (`row 1`) automatikus szkripttel összevetve — pontos egyezés,
nem kézzel ellenőriztem.

**Tesztek:** `node test/run-all.js` → mind a 14 készlet zöld. A generált
`adatbekero.xlsx` fejlécsora (kulcsok) szkripttel összevetve a kapott
referenciafájléval: pontos egyezés.

**Nyitott / következő:** —

**Cél:** Az előző session (2026-08-18 (2.)) után a felhasználó egy
szemléltető fájlt küldött: az általa kézzel megformázott adatbekérő 1-2-3.
sorát a mi generált fájlunk 1-2-3. sora ALÁ másolta (4-5-6. sor), hogy
összehasonlítható legyen. Két eltérést jelzett: (1) az eredeti fájlban a
cellaszín ÉS a szegélyek is a csoportosításhoz (nálunk: szakaszhoz) tartoztak,
nálunk nem stimmelt; (2) a kommentdoboz magasságát („szélességét") túl nagyra
(9-re) állítottuk, csökkentsük legalább 3-mal.

**Változás:** (a commit után várhatóan `v41`)
- `js/schema/export-profiles.js` — minden `sections[i]`-hez `fill` szín (a
  szemléltető fájlból kiolvasva, cellánként ellenőrizve: Personal Data
  `FFC00000`, Documents `FF7030A0`, Identification Numbers / Information for
  HR `FF1F3864` (a kettő UGYANAZ), Hungarian Address `FF806000`, Employment
  `FFC55A11`, Skills `FF1F6B5C`, Address Abroad `FFA6761D`, Contacts
  `FF2E75B6`); a `style`-ból törölve a mostantól használaton kívüli
  `requiredFill`/`labelFill`/`sectionFill`.
- `js/services/xlsx-write.js` — `sectionFillOf()`: kulcs → szakaszszín térkép;
  `writeHeader()` és `writeSectionRow()` ezt használja mind a 3 fejlécsoron,
  a `required`-alapú piros felülírás és az „új csoport = vastag bal szegély"
  logika törölve (a szemléltető fájlban a szakaszhatárt PUSZTÁN a színváltás
  jelzi, nincs külön szegély) — a szegély mostantól egységesen vékony,
  vízszintes vonal a sorok között; `NOTE_ROW_SPAN`: 9 → 6 (a szélesség/
  `NOTE_COL_SPAN` maradt 5), a VML style-hint magassága 160pt → 110pt.

**Miért / döntés:**
- A színt és a szegélyt NEM feltételezésből, hanem a szemléltető fájl nyers
  cella-formázásából (openpyxl: `fill.fgColor`, `border.left/top/bottom.
  style`) olvastam ki, oszloponként végigmenve mindhárom sorban — ez adta ki
  pontosan az „egy szín/szakasz, se szegély, se kötelezőség-kiemelés" mintát.
- A **kötelezőség fejléc-szín szerinti jelzése megszűnt** — a 4 kötelező mező
  (surname, forename, date_of_birth, citizenship) mind a „Personal Data"
  szakaszban van, aminek a színe véletlenül piros, DE a szakaszon belül a nem
  kötelező surname_at_birth is ugyanolyan piros. A `REQUIRED` jelzés mostantól
  kizárólag a cellakommentben van. Ezt nem kérdeztem vissza — a szemléltető
  fájl egyértelmű volt, és a felhasználó a „mehet a commit push" utasítással
  gyors végrehajtást kért.
- A kommentdoboz „szélesség 9→csökkentés" kérését a `NOTE_ROW_SPAN`
  (magasság-span) csökkentéseként értelmeztem, mert a kódban/dokumentációban
  kizárólag ott szerepelt a „9" szám (a `NOTE_COL_SPAN` mindig 5 volt) — a
  felhasználó valószínűleg ezt a számot idézte vissza, nem a pt-értéket.

**Tesztek:** `node test/run-all.js` → mind a 14 készlet zöld. A generált fájlt
oszloponként, mindhárom fejlécsoron összevetettem a szemléltető fájllal
(script, nem kézzel) — pontos egyezés. A kommentdoboz-anchor span 6 sorra
csökkent (nyers VML-ből ellenőrizve).

**Nyitott / következő:**
- Az `Útmutató` lap „Csoport" oszlopa TOVÁBBRA IS a régi, `group`-alapú színt
  viseli (`style.groupFill`), nem a szakaszszínt — ezt a felhasználó nem
  jelezte problémának, szándékosan nem nyúltam hozzá.

**Cél:** A felhasználó egy kézzel átszerkesztett adatbekérőt (`adatbekero (2).
xlsx`) adott át mint a végleges, kiküldendő verziót, és kérte, hogy az app
generátora ezt állítsa elő ezután — oszlopsorrend, egy új, kitöltést segítő
2. sor, kikapcsolt lapvédelem — valamint hogy a kommentablakok mérete miatt
(a legtöbb komment 6–9 soros szöveg volt, a doboz 2 oszlop × 4 sorra futotta)
a szövegek látszódjanak feltöltés előtt.

**Változás:** (a commit után várhatóan `v40`)
- `js/schema/export-profiles.js` — az `adatbekero` profilban: `sections`
  tömb (9 szakasz, téma szerint: Personal Data → … → Contacts) adja az
  oszlopsorrendet ÉS a 2. sori szakaszcímeket; `excludeColumns` zárja ki a
  `topographical_number`/`other_accommodation` mezőt az exportból (a sémában
  maradnak); `sectionRow: 2`, `labelRow: 3`, `firstDataRow: 4`;
  `protection.enabled: false` (a `Data` lapon); a `printSheet`-nek önálló
  `protected: true` jelzője (a „HR adatlap" a képletei miatt véve marad);
  `columnsOf()` a `sections`-ban még be nem sorolt mezőket a lista végére
  illeszti, hogy egy új séma-mező sose vesszen el.
- `js/schema/seed-schema.js` — új mező: `hr_bank_name` (a korábbi, egybe írt
  „Bank Account Number and Name of Bank" szétvált `hr_bank_account` +
  `hr_bank_name`-re); `version: 2`.
- `js/services/xlsx-write.js` — `writeSectionRow()`: a 2. sor összevont
  szakaszcímei; `enlargeNoteBoxes()`: a kiírt fájl `vmlDrawing*.vml`-jét
  utólag, nyers XML-ben nagyítja (5 oszlop × 9 sorra), mert az ExcelJS minden
  kommentnek ugyanazt az apró, fix méretű VML-dobozt írja, és ezt a publikus
  API nem teszi állíthatóvá; `addPrintSheet()` mostantól `profile.printSheet.
  protected`-et nézi a Data-lap védelme helyett.
- `tools/adatbekero.js` — a Node-sandboxba bekerült a `pizzip.min.js`
  (`enlargeNoteBoxes`-hoz kell).
- `test/xlsx.test.js`, `test/schema.test.js`, `test/schema-from-xlsx.test.js`,
  `test/e2e.test.js`, `test/fixtures/adatbekero-hints.json` — a sor- és
  oszlopeltolódás miatt frissültek (a `HATOSAGI_SORREND` teszt mostantól CSAK
  a séma belső, változatlan sorrendjét őrzi; az export-sorrend új szerződését
  `ADATBEKERO_SORREND` őrzi `xlsx.test.js`-ben); új tesztek: a két kizárt
  mező tényleg a sémában marad, a szakaszcím-sor összevonása, a
  kommentdoboz-nagyítás.
- `README.md` — az „Az adatbekérő táblázat" szakasz átírva az új sorrendre,
  szakaszcím-sorra, lapvédelem-állapotra és a kommentméret-javításra.

**Miért / döntés:**
- **A séma belső sorrendje NEM változott** — csak az EXPORT (a `columns`
  helyett `sections`-ból számolt) sorrendje. Ezt a felhasználó kérdésemre
  külön megerősítette: a téma szerinti sorrend legyen a végleges kontraktus,
  a `HATOSAGI_SORREND` (2026-08-17-i döntés) lecserélve.
- **`topographical_number` és `other_accommodation`** hiányzott az új
  fájlból, és pont a lakcím-blokk két szélén ült — tipikus jele egy véletlen
  kiesésnek kézi átrendezésnél. Rákérdeztem: a felhasználó válasza szerint
  **szándékos** kihagyás, de a DB-sémából NEM törlendő (a HR viszi fel őket
  kézzel) — innen az `excludeColumns` mechanizmus, nem törlés.
- **Az 1. sor (gépi kulcsok) az új fájlban látható volt**, a korábbi rejtett
  állapottal szemben. Rákérdezve: ez nem szándékos, csak szerkesztési
  melléktermék — az app generálásakor továbbra is rejtett marad.
- **A `Data` lap lapvédelme kikapcsolva, de a „HR adatlap" NEM** — ez nem
  feltételezés, hanem az átadott fájl tényleges állapotából derült ki
  (`ws.protection.sheet`: Data=False, HR adatlap=True). A két védelem ezért
  szétválasztott kapcsoló lett (`profile.protection` vs. `profile.printSheet.
  protected`), nem egy közös flag.
- **A kommentdoboz-méretet nem lehet az ExcelJS `note` API-ján keresztül
  állítani** — a könyvtár forrásában (`vendor/exceljs.min.js`,
  `V_SHAPE_ATTRIBUTES`) hardcodeolt `width:97.8pt;height:59.1pt`. A tényleges
  méretet Excelben nem ez a stílus, hanem a VML `<x:Anchor>` cellatartománya
  szabja meg — ezt igazoltuk is: a stílus-pt átírása önmagában NEM változtatta
  meg a visszaolvasott méretet, az `<x:Anchor>` átírása igen. Ezért a
  `toBuffer()` a kiírt zip-et PizZip-pel újranyitja és a nyers VML-t igazítja
  — ugyanaz a minta, mint a `SchemaFromXlsx` legördülő-olvasása.

**Tesztek:** `node test/run-all.js` → mind a 14 készlet zöld (354 teszt).
`node tools/adatbekero.js` → 64 oszlop, ellenőrzés zöld, a kiírt fájlban a
kommentdoboz-anchorok 5×9-re nagyítva (kézzel is ellenőrizve nyers XML-lel és
ExcelJS-szel visszaolvasva).

**Nyitott / következő:**
- A felhasználó `adatbekero (2).xlsx` fájlját magát NEM módosítottuk — az app
  a schema/export-profiles.js alapján ÚJRAGENERÁLTA a sablont (`adatbekero.
  xlsx`, gitignore-olt, ezért nincs a repóban), ami tartalmazza az összes
  kért változtatást ÉS a nagyított kommenteket is. Ha a felhasználó mégis a
  KÉZZEL szerkesztett fájlt akarja tovább használni (pl. a benne lévő
  megjegyzés-szövegek miatt), azt még nem hasonlítottuk össze mezőnként az
  új sémával.
- Commit még nem történt — a munka a working tree-ben van.

**Cél:** Követhető legyen az UI-n, ha egy dolgozó bármely adata átíródik –
ki, mikor, honnan és mit változtatott.

**Változás:** `v10.39`
- `js/services/employee-repo.js` — a napló a rekordon belül él
  (`emp.history[]`), nem külön fájlban, így a meglévő biztonsági mentés és
  visszaállítás automatikusan viszi. Mind az öt mutátor (`create`, `update`,
  `addIdentifier`, `removeIdentifier`, `setExited`) naplóz; `source` jelzi,
  honnan jött a változás (`urlap` | `import` | `ugy`).
- `js/modules/registry/employee-history.js` — új modul, a napló dialógusban:
  legfrissebb elöl, mezőnkénti előtte→utána párral, nyers érték helyett
  megjelenítéskor fordítva a sémán át.
- `js/modules/registry/registry-view.js` — „Előzmények (N)" gomb minden
  sorban; a darabszám csak akkor látszik, ha van bejegyzés.
- `js/services/xlsx-read.js`, `js/services/case-repo.js` — a `source` most
  már `'import'`, illetve `'ugy'` értékkel hívja a mutátorokat.
- `css/registry.css`, `README.md`, `index.html` — stílus, dokumentáció,
  bekötés.

**Miért / döntés:**
- **A rekordon belül, nem külön fájlban.** Nincs új tároló-háttér, nincs
  második sérülés-kezelés és visszaállító párbeszéd ugyanazért a funkcióért –
  a meglévő 20 biztonsági mentés automatikusan viszi. Következmény: a
  végleges törlés a történetet is törli (ez GDPR-szempontból helyes).
- **Nyers értéket tárolunk, nem megjelenítettet.** A kanonikus enum-azonosító
  és az ISO-dátum megy a naplóba; a fordítás (magyar címke, dátumformátum)
  megjelenítéskor történik a sémán át. Így a napló nem hazudik, ha később
  átnevezik egy séma-érték címkéjét.
- **Valódi eltérés nélkül nincs bejegyzés.** Enélkül egy újraimportált
  táblázat minden érintetlen sora zajt ütne a naplóba. A létrehozás, a
  kilépés és a visszavétel viszont önmagában is tény – azok mezőváltozás
  nélkül is bekerülnek.
- **`removeIdentifier` a mezőt szándékosan nem üríti** (lásd
  `syncIdentifierFields`), ezért a törölt azonosítót a bejegyzés `extra`
  mezőn viszi be, nem a diffen.
- **`MAX_HISTORY = 200`, fix korlát.** Ha kevés lesz, a következő lépés külön
  `docgen-audit.json`, nem nagyobb szám.

**Tesztek:** `node test/run-all.js` mind a 14 csomag zöld; 9 új teszt a
`test/employee-repo.test.js`-ben (diff, no-op szűrés, azonosító-csere,
kilépés/visszavétel, régi rekord migrációja, 200-as korlát). Böngészőben
végigvíve: létrehozás → „Előzmények (1)", mezőmódosítás → helyes
`Vezetéknév: Teszt → Tesztelt` diff, konzolhiba nélkül.

**Nyitott / következő:** Globális (nem személyhez kötött) változásnapló a
Beállítások fülön nincs megépítve – szándékosan, nem volt rá kérés; a
per-személy adatból utólag összeállítható, ha kell.

## 2026-08-17 (4.) — Frissítés ZIP-ből a céges gépen, törlés nélkül

**Cél:** A GitHubról letöltött ZIP-pel lehessen frissíteni az izolált céges
gépen — kicsomagolás nélkül, és úgy, hogy a lényeges fájlok ne tűnjenek el.

**Változás:** `v10.38`
- `tools/frissit.vbs` — a ZIP-et ideiglenes mappába bontja, bájtra összeveti a
  helyi fájlokkal, megmutatja mi változna, **rákérdez**, és csak utána másol.
  `/csendes` kapcsolóval dialógus nélkül fut.
- `test/frissit.test.js` — felépít egy hamis „céges gépet" éles adattal, és
  ellenőrzi, mi maradt meg.
- `README.md` — új szakasz a használat helyén végzett frissítésről.

**Miért / döntés:**
- **VBScript, nem PowerShell.** A munkaállomáson a WSH bizonyítottan fut
  (`tools/pdf-proba/EREDMENY.md`, 2026-08-06), a PowerShell futtatási
  házirendjéről viszont nincs mérésünk. Ahol van adat, arra építünk.
- **A szkript soha nem töröl.** A kód és az éles adat ugyanabban a mappában
  él; egy „tükröző" frissítés (`robocopy /MIR`) a `data/`-t és a `backup/`-ot
  is letörölné. Az ár: a repóból kikerült fájl ottmarad — ez ártalmatlan,
  mert az `index.html` névre hivatkozik, nem mappát olvas.
- A védett mappák (`data`, `Sablonok`, `Kimenet`, `Kész fájlok`, `logs`) nem
  csak azért maradnak ki, mert a ZIP-ben nincsenek benne (`.gitignore`),
  hanem külön névre szóló tiltás is van rájuk — a teszt ezt úgy méri, hogy a
  próba-ZIP-be szándékosan tesz `data/` fájlt.
- Bájtra hasonlít (ADODB.Stream, `iso-8859-1` — az egyetlen kódolás, amiben
  mind a 256 bájtnak van saját karaktere), nem dátumra: a ZIP időbélyegei nem
  megbízhatóak, a méret-egyezés pedig nem elég.
- A másolt fájlokról letörli a `Zone.Identifier` bejegyzést, különben a
  letöltésből származó `.vbs` indításkor figyelmeztetést kap.

**Tesztek:** `node test/run-all.js` → minden készlet zöld, benne 8 új teszt.
A `vbs-encoding` készlet automatikusan az új szkriptre is kiterjed.

**Nyitott / következő:**
- Névütközés-csapda: a VBScript nem különbözteti meg a kis- és nagybetűt, így
  a `Vedett()` függvény és a `VEDETT` tömb ütközött („újradefiniált név").
  Ez fordítási hiba volt, nem néma — de VBS-ben érdemes rá figyelni.
- Ha egyszer tényleg zavaró lesz az elárvult fájlok gyűlése, a ZIP
  fájllistájából kiszámolható, mi tűnt el — de csak a kód-mappákon belül.

## 2026-08-17 (3.) — „HR adatlap" nyomtatási lapfül, makró nélkül

**Cél:** A HR kapjon nyomtatható/PDF-be menthető adatlapot a kitöltött
táblázatból, a saját „Personal Data Sheet" elrendezésében.

**Változás:**
- `js/schema/export-profiles.js` — új `printSheet` leírás: szakaszok, soronként
  egy címke és a mögötte álló mezőkulcsok. Az ELRENDEZÉS ADAT.
- `js/services/xlsx-write.js` — `addPrintSheet()`: a harmadik lapfül (A4, álló,
  egy oldal szélesség), egyetlen írható vezérlőcellával (B2 = a személy sora a
  `Data` lapon). Minden érték `INDEX`-képlet.
- `test/xlsx.test.js` — 5 új teszt, köztük a lényegi: mezőnként visszafejti a
  képletek oszlopbetűit és összeveti a `Data` lap tényleges oszlopaival.
- `README.md` — új szakasz a nyomtatási lapról.

**Miért / döntés:**
- **Nem VBA.** A makrós munkafüzet `.xlsm`, azt a céges makróvédelem és a
  levélszűrők blokkolhatják, ráadásul az ExcelJS nem tud VBA-projektet írni —
  a sablon így nem lenne generálható. A képletes megoldás ugyanazt adja, és a
  fájl `.xlsx` marad. (A felhasználó ezt választotta három felvetett út közül.)
- A lap védett, a vezérlőcella kivételével minden zárolt: egy elgépelés
  különben némán kitörölné az adatlap felét.
- Összefűzésnél szóköz + `TRIM`, nem vessző: üres mezőnél a vessző lógva
  maradna („Szerbia, ”). Ez a lap a HR-nek szól, nem hatósági irat.
- A képletek oszlopbetűi a séma sorrendjéből jönnek, ezért egy átrendezés
  NÉMÁN elcsúsztathatná őket (az útlevélszám helyén a TAJ). Ezért van rá teszt.
- Az „ID number” rovatba az útlevélszám kerül (a felhasználó döntése): a
  külföldi munkavállalónak nincs magyar személyi igazolványa.

**Tesztek:** `node test/run-all.js` → 322/322 zöld.
`node tools/kiadas.js --csak-ellenoriz` → zöld. `node tools/adatbekero.js` → 3
lapfül, 65 oszlop.

**Nyitott / következő:**
- **A `Personal_data_sheet_2023.xlsx` NEM olvasható.** A fájl Microsoft
  IRM/Purview-védett (a CFB-ben `DRMEncryptedTransform` + `Primary`,
  `EncryptionInfo` nélkül); sem a SheetJS, sem az `msoffcrypto-tool` nem nyitja,
  és nincs jelszó, amit meg lehetne adni — a kulcs az Azure RMS-nél van. A
  nyomtatási lap ezért a KORÁBBI `Date_sheet.xlsx` elrendezését követi.
  Ha megjön a 2023-as változat védelem nélkül (Fájl → Információ → Hozzáférés
  korlátozása → Korlátlan hozzáférés, majd Mentés másként), a `printSheet`
  felsorolását kell hozzáigazítani — kódot nem.
- A nyelvtudás és a gyerekek egy-egy szabad szöveges cella, nem alrács.
- Verzió: **v10.35** (a két mai bejegyzés közös commitban).


## 2026-08-17 (2.) — Oszlopsorrend a hatósági nyomtatvány szerint

**Cél:** Az adatbekérő oszlopai olyan sorrendben álljanak, ahogy a 9. sz.
tartózkodási engedély iránti kérelemben és a betétlapokban (9.7. Vendégmunkás,
9.9. EU Kék Kártya) vannak — hogy az átvezetés fentről lefelé menjen. Emellett:
a HR-mezők a saját hatósági rovatuk mellé kerüljenek, ne egy blokkba a végén.

**Változás:**
- `js/schema/seed-schema.js` — a `fields` tömb átrendezve a nyomtatvány
  rovatsorrendjére, szakaszonkénti kommentekkel (fejrész / 1. / 2. / 3. / 6. /
  7. pont / betétlap / nem-hatósági). A HR-mezők `group`-ja tematikus lett; a
  `hr` gyűjtőcsoport helyett `csalad` és `hr_belso` van. 65 oszlop.
- **Törölve:** `hr_id_number` (az útlevélszám viszi) és
  `hr_professional_background` (erre az `occupation_before_arrival` van).
- **Javítva:** `pp_issuance_place` a `pp_issuance_date` MÖGÉ került — a
  nyomtatványon egyetlen rovat: „kiállításának ideje, helye".
- `js/schema/export-profiles.js` — `groupFill` az új csoportokra,
  `freezeColumns: 3 → 7` (a névvel bezárólag; a hatósági sorrendben a név csak
  a 6–7. oszlop).
- `test/schema.test.js` — új `HATOSAGI_SORREND` lista: EZ az oszlopsorrend
  szerződése. Plusz teszt a pp_issuance_place helyére és a törölt mezőkre.
- `test/xlsx.test.js` — új `oszlop(ws, kulcs)` segéd; minden fix oszlopindex
  kulcs szerinti keresésre cserélve.
- `test/schema-from-xlsx.test.js` — az `orderChanged` mostantól `true`, külön
  teszttel és indoklással.
- `../adatbekero.xlsx` újragenerálva.

**Miért / döntés:**
- Az „eredeti 44 oszlop sorrendje" szerződést tudatosan váltottuk le a hatósági
  sorrendre. A régi oszlopok MEGLÉTÉT továbbra is mérjük (nehogy egy korábban
  kiküldött adatbekérő importja csendben adatot dobjon el), a sorrendjüket nem.
- A fix oszlopindexek helyett kulcs szerinti keresés: az átrendezéstől 16 teszt
  bukott el úgy, hogy közben semmi nem romlott el. Így a következő átrendezés
  nem jár ezzel.
- A vészhelyzeti kapcsolattartó a telefonszám mellől a tábla végére került: a
  kérelem borítóján nincs ilyen rovat, és elöl a fagyasztott sávot szélesítette
  volna 145 → 219 karakterre.
- A munkáltató adatai (név, székhely, adószám, KSH, TEÁOR) szándékosan NEM
  mezők: minden dolgozónál ugyanazok, a sablon írja be őket.

**Tesztek:** `node test/run-all.js` → 317/317 zöld.
`node tools/kiadas.js --csak-ellenoriz` → zöld.
`node tools/adatbekero.js` → 65 oszlop, önellenőrzés rendben.

**Nyitott / következő:**
- **Excel-makró ötlet.** Felmerült, hogy a 2. lapfülön egy gomb generálja le a
  HR-nek a nyomtatható/PDF dokumentumot. Nem épült meg, mert döntést igényel:
  a makrós fájl `.xlsm`, azt a levelezés és az Excel makróvédelme blokkolhatja,
  és a DocGen már tud dokumentumot generálni `.docx` sablonból (+ `docx-pdf.vbs`).
  Kérdés a felhasználó felé: legyen VBA a táblázatban, vagy inkább egy
  „HR-adatlap" `.docx` sablon a meglévő pipeline-ban.
- A `fillableRows` továbbra is 30.
- Verzió: **v10.35** (a két mai bejegyzés közös commitban).


## 2026-08-17 — Kilépés: az archiválás helyére munkaviszony-megszűnés

**Cél:** Az „archiválás" fogalmilag rossz volt: nem irattározunk, hanem
kilépett dolgozót jelölünk – amihez dátum és bejelentési kötelezettség tartozik.

**Változás:** `v10.34`
- `js/services/employee-repo.js` — `archived` → `exited` + új `exitDate`;
  `setArchived` → `setExited(id, exited, exitDate)`, a dátum **kötelező** és a
  `EXIT_DATE_FIELD` (`employment_end`) séma-mezőbe is bemásolódik. A régi
  `archived` kulcs betöltéskor egyszer átfordul és eltűnik.
- `js/modules/registry/registry-view.js` — kilépés-párbeszéd dátummal, majd
  figyelmeztető párbeszéd az OIF felé teendő bejelentésről (határidő, hátralévő
  napok), és egy kattintásos ügynyitás a `munkaviszony_kijelentes` típusra.
- `css/registry.css`, `js/modules/docgen.js`, `TERV.md`, `README.md` — a
  fogalom átvezetése; `test/employee-repo.test.js` — új tesztek.

**Miért / döntés:**
- A dátum a **tárolóban** kötelező, nem a felületen: így importból vagy bármely
  más útról érkező jelölés sem csúszhat át dátum nélkül.
- A dátum a séma-mezőbe is bemásolódik, mert az adatbekérő „Kilépés dátuma"
  oszlopa a felvételkor TERVEZETT utolsó munkanap – enélkül az export és a
  sablonok a tervezett napot vinnék a tényleges helyett.
- Visszavételkor az `exitDate` törlődik, de a séma-mező értéke marad: az a
  felhasználó adata, nem a mi jelölésünk.
- A figyelmeztetésből ügyet lehet nyitni: egy figyelmeztetés, amit nem lehet
  elintézni, pár nap múlva zaj. A határidő-napszám az ügytípusból jön (ma 5),
  nem itteni konstans – a Beállításokban átírható.

**Tesztek:** `node test/run-all.js` → 13/13 készlet zöld.
Külső függések ellenőrizve: `munkaviszony_kijelentes` ügytípus,
`employment_end` séma-mező, `CaseRepo.hasOpenCaseOfType` / `daysLeft` /
`create({triggerDate})` — mind létezik. `archived` maradvány sehol nincs a
migrációs kódon és a rá vonatkozó teszten kívül.

**Nyitott / következő:**
- Téves kilépési dátumot csak visszavétel + újbóli jelölés útján lehet
  javítani. Ha ez zavaró lesz, a kilépés dátuma szerkeszthetővé tehető.
- A kilépés-párbeszédre nincs gépi teszt (böngészős UI); a tároló-oldali
  szabály (kötelező dátum, séma-mező írása) viszont tesztelt.

## 2026-08-17 — Commitonkénti alverzió, tag és a felületen látható verzió

**Cél:** Minden commit kapjon új alverziót, ami a felületen és a GitHubon is
követhető.

**Változás:** `v10.31`, `v10.32`, `v10.33`
- `tools/verzio.js` + `tools/hooks/{pre,post}-commit` — az alverzió a
  commit-számból jön (nincs tárolt számláló), a `pre-commit` írja a `?v=`-t és
  a `js/version.js`-t, a `post-commit` **annotált** taget készít.
- `tools/kiadas.js` a saját verziólogikája helyett a `verzio.js`-t hívja;
  `test/verzio.test.js` új; a fejlécben és a Beállítások fülön látszik a verzió.

**Miért / döntés:**
- Commit-szám, nem külön számláló: az állapot elcsúszik és merge-nél ütközik.
- A commit SHA-ja a saját commitjába nem írható (körkörös) — ezért a
  verzió→commit megfeleltetést a git tag adja.
- **Annotált** tag kell: a `git push --follow-tags` a könnyűsúlyút nem viszi
  fel (ez lemért eset volt, a v10.31 a gépen ragadt).
- A felületen nincs GitHub-link: az app a használat helyén izolált, hálózat
  nélküli gépen fut, ott csak üres fület nyitna.

**Tesztek:** `node test/run-all.js` → zöld; `node tools/verzio.js --ellenoriz`.
Mellékesen kiderült, hogy a `print.html` `?v=5`-ön állt az `index.html` 10-e
mellett – a teszt ezt már géppel őrzi.

**Nyitott / következő:**
- Rebase/merge közben a hook kihagyja magát (különben minden újrajátszott
  commit ütközne az `index.html`-en), ezért utána a verzió elmarad. Ilyenkor
  `git reset --soft HEAD~1` + újracommit rakja helyre.
- `--amend`-nél a verzió eggyel túllép (a hook a következő sorszámot számolja).
- Új gépen egyszeri: `git config core.hooksPath tools/hooks` és
  `git config push.followTags true`.

## 2026-08-17 — Adatbekérő: a HR-adatlap és a DocGen-tábla egyesítése

**Cél:** Eddig két adatbekérő ment a külföldi munkavállalóhoz: a HR álló
„Personal Data Sheet" űrlapja és a DocGen fekvő táblája. Egy fájl menjen ki,
úgy, hogy a DocGen importja se sérüljön, és a kitöltés is könnyebb legyen.

**Változás:**
- `js/schema/seed-schema.js` — új `hr` csoport és 18 `hr_` előtagú mező: a
  HR-lap azon rovatai, amiknek nincs párja az idegenrendészeti adatkörben.
  A tábla 49 → 67 oszlop.
- `js/schema/export-profiles.js` — `style.groupFill` (fejlécszín csoportonként)
  és `style.freezeColumns: 3`.
- `js/services/xlsx-write.js` — csoportszín + színváltásnál vastag vonal a
  fejlécen, oszlopfagyasztás, és kétnyelvű `Útmutató` lap: angol szabályok,
  `English label` és `Guidance` oszlop, bizalmassági blokk.
- `js/schema/schema-store.js` + `js/modules/registry/registry-view.js` —
  `addMissingSeedFields()`: a mentett sémából hiányzó seed-mezők pótlása
  betöltéskor.
- `tools/adatbekero.js` — új: üres sablon generálása böngésző nélkül,
  visszaolvasó önellenőrzéssel.
- `../adatbekero.xlsx` — a kiküldhető, egyesített fájl újragenerálva (a
  korábbi, 44 oszlopos, 2026-08-07-i példány helyére).

**Miért / döntés:**
- *Fekvő tábla, HR-extrák jobbra* (nem álló űrlap + rejtett sor). Az importáló
  az ismeretlen fejlécet eldobja, nem hibázik (`xlsx-read.js`), így a HR-kör
  nulla kockázattal befér, és egy fájlban marad a 30 ember.
- A `hr_` előtag az ütközés elleni valódi védelem: a `matchByLabel` a
  magyar/angol CÍMKÉRE is illeszt, ezért egy „Tax number" fejlécű HR-rovat az
  adóazonosítóba költözött volna. Új teszt méri (kulcs, mindkét címke, jelölő),
  és azt is, hogy számított mező nem épít `hr_` adatra.
- A címkesor szövegét NEM bántottam (nincs `*` a kötelezőn): a
  „az angol címkék megegyeznek az eredetivel" teszt szándékos szerződés. A
  kötelezőség nem-színes jelzése a cellakommentben és az Útmutató lapon van.
- A csoportszínek nem adnak egybefüggő blokkokat, mert az oszlopsorrend az
  eredeti fájlé (teszt védi). Jelmagyarázatként működnek, az Útmutató lap
  *Csoport* oszlopa ugyanazt a színt viseli.
- Nyelvvizsgák és gyerekek: ismétlődő blokk egy sorba nem tárolható, ezért
  egy-egy szabad szöveges cella (a felhasználó döntése). Gépi feldolgozásra nem
  alkalmas — ha kell, fix rekeszekre kell bontani.
- Bankszámlaszám bekerült (a HR-lapon eddig is így volt), ezért az Útmutató
  lapra bizalmassági blokk került.

**Tesztek:** `node test/run-all.js` → 312/312 zöld (a séma-készlet 4 új
teszttel). `node tools/kiadas.js --csak-ellenoriz` → zöld.
Két várakozás-teszt frissült szándékosan (`schema.test.js`,
`schema-from-xlsx.test.js`): a bővülés listája bennük van felsorolva.
A `test/fixtures/adatbekero-hints.json` 18 új bejegyzést kapott.

**Nyitott / következő:**
- A `test/fixtures/adatbekero-minta.xlsx` továbbra is a régi 44 oszlopos fájl —
  szándékosan, az mérné a sorrend-elcsúszást. Ha egyszer lecseréljük, a
  `FORMANYOMTATVANY_MEZOK` listát is nullázni kell.
- `addMissingSeedFields` visszahozza a szándékosan törölt seed-mezőt is
  (`ponytail:` megjegyzés a kódban jelzi). Ha ez zavaró lesz, „törölt
  seed-kulcsok" lista kell a configba.
- Tisztázatlan maradt: a HR-lap `Home address` vs `Place of residence`
  megkettőzése. Feltevés szerint a magyarországi lakcím bontása a tartózkodási
  hely, az állandó (külföldi) cím pedig a `previous_*` mezők — ha ez nem igaz,
  új mező kell.
- Verzió: **v10.34** (a kilépés-funkcióval közös commitban – lásd a fenti
  bejegyzést; a kettő ugyanabban a munkafában készült, a `registry-view.js`-t
  mindkettő érinti, ezért nem volt tisztán szétvágható).


## 2026-08-11 — schema-from-xlsx: dátumoszlopok felismerése (a hiba forrásának végleges lezárása)

**Cél:** Hogy a sablonból épített séma se hozza vissza a dátum-hibát: a
dátumoszlopok `date` típusúak legyenek, ne `text`.

**Változás:**
- `js/schema/schema-from-xlsx.js` — az `analyze` felismeri a dátumoszlopokat
  (`isDate`): valódi Excel-dátumcella (szám + dátum-számformátum,
  `XLSX.SSF.is_date`), vagy szövegben tárolt EGYÉRTELMŰ év-elöl alak. Puszta
  szám (azonosító) és nap/hó-sorrendű szöveg NEM az. Egy oszlop akkor dátum, ha
  minden kitöltött cellája az. Az `analyze` mostantól `cellNF:true`-val olvas
  (kell a `cell.z` formátum). Új mező → `type:'date'`. Új `typeChanged` diff-
  kategória: meglévő szöveg-mező, amit a fájl dátumnak mutat → dátumra javasol.
- `js/modules/settings/settings-view.js` — „Dátumként ismert mező" szekció a
  séma-összevető párbeszédben + a választás begyűjtése; az új dátummezők
  „(dátum)" jelzést kapnak.
- Teszt: `test/schema-from-xlsx-date.test.js` (11 eset), felvéve a run-all-ba.

**Használat a felhasználónak:** Beállítások → „Séma összevetése adatbekérővel";
a dátumoszlopok most `date`-ként jönnek be, a szövegként tárolt dátummezőket a
„Dátumként ismert mező" szekcióban egy pipával dátumra lehet váltani.

**Tesztek:** teljes `node test/run-all.js` zöld (a `schema-from-xlsx.test.js`
külső mintafájl híján kihagyva — ez korábbi viselkedés).

## 2026-08-11 — Dátum kimenet: miért jött mm/dd/yy a HU forrás ellenére

**Cél:** A `bb8ddbd` „magyar dátum a dokumentumokban" javítás ellenére a
generált iratban `mm/dd/yy` jelent meg, pedig a forrás Excel magyar
(`ÉÉÉÉ.HH.NN`, év elöl).

**Diagnózis (valódi kódon igazolva):**
- A `formatDate` (`schema-store.js`) csak `type:'date'` mezőre fut, és eddig
  csak a kötőjeles ISO-t (`1988-04-12`) formázta.
- A `schema-from-xlsx.js` (204. sor) sablonfájlból **soha nem gyárt `date`
  mezőt** — csak `enum`/`text`. Ha a séma sablonból készült, a dátumoszlopok
  `text` típusúak.
- `text` mezőnél az import a *megjelenített* cellaszöveget tárolja
  (`xlsx-read.js` else-ág). A szabvány Excel-dátumcellát (formátumkód 14)
  a SheetJS **`m/d/yy` amerikai alakban** rendereli, függetlenül a HU locale-tól
  → így lett `mm/dd/yy`, és a formázó rá se nézett.
- Valódi `date` mezőnél az import a cella *sorszámát* olvassa
  (`serialToIso`) → ISO → helyes. Végponttól végpontig igazolva: valódi
  dátumcella ÉS magyar szöveg (`1988.04.12.`, `1988.4.12`) is `1988.04.12.`-t ad.

**Változás:** `js/schema/schema-store.js` — `formatDate` mostantól minden
EGYÉRTELMŰ **év-elöl** alakot elfogad és egységesít
(`1988-04-12`, `1988.04.12`, `1988.4.12`, `1988/04/12` → `1988.04.12.`); az
ambivalens nap/hó vs hó/nap alakot (`04/12/88`) szándékosan **nem** alakítja.
Tesztek: `test/schema.test.js` bővítve. Commit: `9af334c`.

**A felhasználó teendője (a tényleges javítás nála):** a séma dátummezőinek
(`Beállítások → séma`: Születési idő, útlevél kiállítás/érvényesség, engedély
lejárata, munkaviszony kezdet/vég stb.) típusa legyen **Dátum**, ne Szöveg.
A felhasználó a rossz rekordokat törölte, újra felviszi.

**Nyitott / következő:**
- Kód-hardening lehetőség: a `schema-from-xlsx.apply` ismerje fel a
  dátumoszlopokat és tegye `type:'date'`-re (heurisztika: dátum-számformátumú
  vagy év-elöl mintás cellák), hogy a sablonból épített séma se hozza vissza a
  hibát. Egyeztetésre vár.
- Ellenőrizni a felhasználó ÉLŐ sémáján, hogy a dátummezők tényleg `date`
  típusúak-e (a böngésző tárolójában van, kódból nem látható).

## 2026-08-11 — SDT (tartalomvezérlős) jelölőnégyzetek kitöltése

**Cél:** A hatósági `.docx` sablonok Word-tartalomvezérlős (content control)
checkboxait a generálás **egyet sem** töltötte ki. A tag `mező:érték` alakú
(pl. `marital_status:unmarried`, `sex:female`), angol azonosítókkal.

**Változás:** `js/services/docx-service.js` — a `processSdt`/`processCheckboxes`
javítása; új teszt `test/sdt-checkbox.test.js`, felvéve a `test/run-all.js`-be.
Commit: `9acf9fb`, pusholva `main`-re.

**Miért / döntés — két külön hiba volt:**
1. **Rossz összehasonlítás.** A `buildRenderRow` (docgen.js) a *megjelenített
   magyar címkét* adja át (`marital_status` → „Nőtlen/hajadon"), a `processSdt`
   viszont ezt nyers string-egyenlőséggel hasonlította az angol `unmarried`
   célértékhez → sosem egyezett. A séma-egyeztető (`SchemaStore.tagEquals`),
   ami ismeri az enum-írásmódokat (`unmarried ≡ Nőtlen/hajadon`), csak a
   szöveges `{{CHECK:}}` úthoz jutott el. **Fontos tudnivaló:** a checkboxnak
   *két, független* mechanizmusa van — a `{{CHECK:mező=érték}}` szöveges
   placeholder (docxtemplater, a `makeParser`-ben) és az SDT content control
   (`processSdt`). Ezek külön kódutak. Most az `opts.equals` az SDT-ághoz is
   átmegy, és elsőként azzal dönt; ismeretlen mezőnél esik vissza a heurisztikára.
2. **A látható glyph nem frissült.** A régi kód csak a `w14:checked` flaget
   állította, a tartalomban lévő ☐/☒ karaktert nem → a doboz üresnek *látszott*
   akkor is, ha a flag stimmelt. A `processSdt` most a glyphet is beírja
   (a `w14:checkedState`/`uncheckedState` kódpontja alapján), és csak valódi
   `w14:checkbox` vezérlőkhöz nyúl.

**Tesztek:** `node test/run-all.js` → mind zöld. Az új `sdt-testben` a valódi
kódon (PizZip + `processCheckboxes`) igazolva: régi kód 0 dobozt, új kód
pontosan a helyes 4-et jelöli be (mezőnként egyet, túl-egyezés nélkül), flag+glyph.

**Nyitott / következő:**
- A Style-2 esetet (csupasz tartalomvezérlő, `{{CHECK}}` nélkül) a `06`-os
  fixture-ből *szimulálva* teszteltük. **Érdemes a felhasználó valódi
  sablonjával is validálni.**
- A fix `w14:checkbox` content controlt feltételez. Ha egy sablon **régi
  űrlapmezős** checkboxot használ (`w:ffData`/`w:checkBox`), az más szerkezet,
  és külön kezelést igényel — jelenleg NEM támogatott.
- A tag-azonosítóknak egyezniük kell a séma kulcsaival vagy elfogadott
  alakjaival (`js/schema/seed-schema.js`).
