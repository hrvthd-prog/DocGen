# DocGen

Munkavállalói nyilvántartás és dokumentumgenerálás idegenrendészeti ügyintézéshez.

Az alkalmazás **kiegészíti az SAP-t**, nem váltja ki: azt az adatkört és
sablonkezelést viszi, amit az SAP nem tárol. Telepítést nem igényel — nincs
szerver, nincs futtatókörnyezet, nincs rendszergazdai jog.

---

## Indítás

Nyisd meg az `index.html`-t egy Chromium-alapú böngészővel (Chrome vagy Edge).
Duplakattintás is elég, ha az alapértelmezett böngésző ilyen.

A `file://` protokollról a mappaválasztás és a helyi tárolás is működik —
ez le van mérve, nem feltételezés. Firefox és Safari **nem alkalmas**: nem
ismerik a mappaválasztó API-t, ami a sablonok beolvasásához kell.

## A fülek

| Fül | Mire való |
|---|---|
| **Dokumentumok** | Sablon kiválasztása, személyek kijelölése, generálás |
| **Nyilvántartás** | Személyek felvitele, keresés, xlsx be- és kivitel |
| **Ügyek** | Kérelmek és bejelentések követése, határidők, idővonal; díjátutalások |
| **Beállítások** | Séma, szótár, EH elérhetőség, fiókok és szintek |
| **Ügyállás** | csak a „megtekintő" szintnek: a hozzá tartozó dolgozók ügyei |

Az **Ügyek** fül címkéjén piros pötty jelzi, hány ügy határideje járt le.
Csak a lejártak kapnak jelzést — ha minden szám ott lenne, pár nap alatt
megszoknánk, és a jelzés semmit nem jelentene.

**A felület megjegyzi magát — fiókonként.** Az utolsó fül, az Ügyek nézete és
rendezése, a táblák oszlopai/szélességei/rendezése/szűrői, az EH-panel
kapcsolói a belépett fiókhoz mentődik (a Dokumentumok elrendezése v10.126 óta
fix — D12, WCAG 2.5.7 —, a korábban mentett kártyahely figyelmen kívül marad) (a böngésző tárolójában). Amíg egy fióknak nincs saját
beállítása, a korábbi, közös érték az induló.

### Első használat

1. **Adatmappa** — a belépőképernyő új gépen magától kéri: *Adatmappa
   kiválasztása* → a `08_DocGen\DocGen-main\data` mappa (a kártya kiírja a pontos
   útvonalat). Utána rögtön a belépés jön, újratöltés nélkül. Ha üres mappát
   választasz (pl. a `data` helyett a szülőjét), a program nem kezd új
   nyilvántartást, hanem szól — új, üres adatmappát csak a *Mégis ez* gombbal.
2. **Dokumentumok** → *Sablonmappa* — a `.docx` sablonok helye.
3. **Dokumentumok** → *Kimeneti mappa* — a `09_OIF_kerelmek` (a **PDF Műhely
   munkamappája**, a dolgozói mappák szülője).

A közös gyökér: `Z:\23_HARMADIK_ORSZAGBELI_MUNKAVALLALOK\`.

A választott mappákat a böngésző megjegyzi, de a **hozzáférési engedélyt** a
`file://` protokollon **minden indításnál újra meg kell adni** — a Chrome tartós
engedélye telepített webalkalmazáshoz kötött, és `file://`-nak nincs telepíthető
origin-je. A sidebarban a mappa gombja ilyenkor `🔒 … (hozzáférés szükséges)`
feliratot kap, és **egy kattintás elég**: a böngésző engedélyt kér, mappát nem
kell újraválasztani.

> **A sablonmappa ne a kimeneti mappa legyen, és ne is annak almappája.** A
> sablonkeresés rekurzív; ha egybeesnek, a dolgozói mappák `.docx` fájljai is
> sablonként jelennének meg. (A keresés kihagyja a ponttal kezdődő mappákat és a
> dolgozói mappák `01_Elokeszitett` … `04_TAJ` alkönyvtárait, de a szétválasztás
> így is tisztább.)

### Hova készülnek az iratok

A kimeneti mappa a **`09_OIF_kerelmek`**. Az irat helye
(`plans/TERV-kimenet-es-ugyek.md` 3.):

```
09_OIF_kerelmek\
  01_Hosszabbitasok\<ÉÉÉÉ.HH>\<Vezetéknév Keresztnév>\   meghosszabbítás (a lejárat hónapja)
  02_Kiadasok\<Vezetéknév Keresztnév>\                    kiadás
      01_Elokeszitett   a generált kérelem-iratok (nyomtatásra, aláírásra várnak)
      02_Feltoltheto    az aláírás nélkül kész PDF-nyomtatvány; a szkennelt, aláírt példány
      03_Beerkezett     döntések, szálláshely-igazolás — csak kézzel
      04_TAJ            a TAJ-sablonok (a név „TAJ-” kezdetű) irata
  03_Bejelentesek\
      01_Munkaviszony_megszunes\              a Munkaviszony megszűnése ügytípus sablonjai
      02_Szallashelyvaltozasok\<ÉÉÉÉ.HH>\     a Szálláshelyváltozás ügytípus sablonjai (a generálás hónapja)
```

A két bejelentéshez a sablonokat az **Ügyek → Áttekintés → Ügytípus-sablonok…**
hozzárendelése jelöli ki — ami ott nincs hozzárendelve, az a dolgozó mappájába megy.

**A dolgozó megtalálása:** minden generáláskor a program bejárja a
`01_Hosszabbitasok\*\*` és a `02_Kiadasok\*` mappákat, és a nevet ékezet-, kis-
és nagybetű-függetlenül, **pontosan** párosítja. Indexet nem tart: a mappák kézzel
mozognak, egy tárolt lista elavulna.
- Van pontos találat → oda ír.
- Nincs mappa → a dolgozó **nyitott ügye** szerint létrehozza (meghosszabbítás:
  a jelenlegi engedély lejáratának hónapjában; kiadás: a `02_Kiadasok` alatt), mind
  a négy almappával.
- Hasonló nevű mappa van (más sorrend, rész-egyezés), vagy nincs ügy, amiből a hely
  kiderülne → **rákérdez**; a „Kihagyás” válaszra az irat nem készül el. Így nem
  keletkezik párhuzamos mappa ugyanarra a dolgozóra.

A felső szintű mappákat (`01_Hosszabbitasok`, `02_Kiadasok`, `03_Bejelentesek` és a
két almappája) a program **sosem hozza létre**: ha hiányoznak, nem a
`09_OIF_kerelmek` a kimeneti mappa, és a generálás megáll.

A generált `.docx` egy **DocGen-bélyeget** kap (a `Keywords` tulajdonságba), amit
a Word átvisz a PDF metaadatába a konverziónál. A Műhely ebből tudja, hogy az
irat generált — tehát még nem aláírt —, és a bélyeg hiányából, hogy szkennerből
jött. Erre épül a Műhely *Rendezés…* funkciója.

Ha a mappába írás bármiért nem sikerül, az app **szól** — nem esik csendben
letöltésre, mert a Letöltések mappában landolt iratot a Műhely nem is látja.

> A mappákat az app **nem tudja megnyitni az Intézőben**: a böngésző csak
> hozzáférési fogantyút ad, elérési utat nem, és nincs API a fájlkezelő
> indítására. A sidebar ezért a mappa nevét mutatja, gomb pedig csak a
> váltáshoz van. (Ezt korábban egy helyi kiszolgáló végezte; az kikerült a
> pipeline-ból.)

### Hiányzó adatok naplója → Javítás

A Dokumentumok fül **Hiányzó adatok naplója** soronként **Javítás** gombot
kap: a dolgozó adatlapja egy külön változatban nyílik (csak innen érhető el),
a generáláskor hiányzó mezők kijelölve, *Csak a hiányzó mezők* szűrővel.
Mentés után a program visszaolvassa az adatot a tárolóból, és a napló
**frissítve** nyílik újra (ugyanazon a lapon): az azóta pótolt mező zölden
áthúzva. A napló **50 soros lapokra** bomlik (*Újabbak / Régebbiek*), és a
legújabb 2000 bejegyzést őrzi — korlát nélkül a megnyitás befagyott. Az üres
jelölőnégyzet-csoport (pl. a szálláshely jogcíme) is bekerül.

## Sablonok

A sablon sima `.docx`, a behelyettesítendő helyekre `{{Mezőnév}}` kerül:

```
Alulírott {{Teljes név}}, született {{Születési helye}}, {{Születési idő}},
anyja neve {{Anyja neve}}…
```

**Kétnyelvű sablonhoz** tedd ki az `_EN` végződést ugyanarra a mezőre:
`{{Neme}}` → „Férfi", `{{Neme_EN}}` → „Male". Ugyanaz az adat, két nyelven.

**Jelölőnégyzet:** `{{CHECK:Beszél magyarul}}` → ☒ vagy ☐.

### Több négyzet egy mezőre

A hatósági űrlapok az értéket nem kiírják, hanem bejelölik: „sex: ☐ male ☒
female". Ilyenkor a jelölőhöz oda kell írni, melyik értékre néz:

```
sex: {{CHECK:Neme=male}} male  {{CHECK:Neme=female}} female
educational attainment: {{CHECK:Iskolai végzettség=primary}} primary
```

A várt érték bármelyik elfogadott alakban írható — `Neme=male`, `Neme=Férfi`
és `Neme=ffi` ugyanazt jelenti, mert az összehasonlítás a mező kanonikus
értékén történik. Amire nincs adat, az üresen marad: **fel nem ismert értékre
egyetlen négyzet sem jelölődik be**, nem találgatunk.

### Dátum három rovatban

A hatósági formanyomtatványok a dátumot szétszedve kérik. A jelölőhöz fűzött
végződés kiveszi a kért részt — a nyilvántartásban egyetlen dátum marad:

```
date of birth: {{date_of_birth_year}} year {{date_of_birth_month}} month {{date_of_birth_day}} day
kiállítva:     {{pp_validity_év}} év {{pp_validity_hónap}} hó {{pp_validity_nap}} nap
```

Végződés nélkül (`{{date_of_birth}}`) a teljes dátum jön, **magyar alakban:**
`1988.04.12.` Tárolni ÉÉÉÉ-HH-NN alakban tárolunk — az megy az adatbekérőbe és
az exportba is —, a magyar alakra csak a dokumentumba íráskor vált.

Ha az adat nem ÉÉÉÉ-HH-NN alakú, a rész **üresen marad** — csonka dátumból nem
találgatunk, és a teljes dátumot sem írjuk át szebbnek látszó, de hamis alakra.

> Az üres adatbekérő dátumoszlopai `yyyy-mm-dd` formátumot kapnak. Enélkül az
> Excel a beírt dátumot a kitöltő gépének területi beállítása szerint mutatná
> (angol rendszeren `3/15/1990`), és a kitöltő azt hinné, elrontotta.

### Szám: ezres tagolás

A **szám (`number`) típusú** mezők — ma a `Bruttó bér` — háromjegyű
csoportokra tagolva kerülnek a dokumentumba:

```
Bruttó bér: {{Bruttó bér}} Ft   →   Bruttó bér: 450 000 Ft
```

**Tárolni tagolatlanul tárolunk** (`450000`) — ahogy az adatbekérő útmutatója
is kéri („digits only, without currency sign or spaces") —, és az **export, az
adatbekérő és az Enter Hungary-másolás is a nyers alakot viszi**. A tagolás
csak a megjelenítés: pontosan úgy, mint a dátumnál (tárolva `1988-04-12`,
iratban `1988.04.12.`).

Az elválasztó **nem törő szóköz**: a magyar helyesírás szóközzel tagol, egy
iraton viszont a szám nem törhet ketté a sor végén.

Ami nem tiszta szám (`450000 Ft/hó`, `megbeszélés szerint`), az **változatlanul
megy tovább** — mértékegységes vagy hiányos értéket nem írunk át. A kézzel
beírt tagolást viszont újratagoljuk, hogy a kimenet ne függjön attól, ki hogyan
gépelte be.

> A tagolás a **típushoz** kötődik, nem a mező nevéhez: ha egy új mezőnek
> (pl. nettó bér) ezres tagolás kell, `number` típussal kell felvenni a
> **Beállítások → Séma** lapon. Aminek a tagolás rossz volna — évszám,
> azonosító —, az `text` vagy `date`; az irányítószám, a házszám és a FEOR
> ezért ma is szöveg.

### Ügyszám a dokumentumon

Néhány iraton fel kell tüntetni a hatósági **EH számot**, esetleg az
iktatószámot is. Ezek nem a munkavállaló adatai — az **ügyé** —, ezért nem is
kell (és nem is lehet) a nyilvántartásba felvinni őket: a jelölő az **Ügyek
fülön, a nyitott ügyön** rögzített számot hozza.

```
Ügyszám: {{EH szám}}     Iktatószám: {{Iktatószám}}
```

Ugyanaz több néven is írható, hogy egy kötőjel ne csússzon el:
`{{EH szám}}`, `{{EH-szám}}`, `{{EH_szám}}`, `{{EH szam}}`, `{{ehNumber}}`,
`{{eh_number}}` — mind ugyanaz. Az iktatószámnál: `{{Iktatószám}}`,
`{{Iktatoszam}}`, `{{fileNumber}}`, `{{file_number}}`.

**Egy szám — egy ügy.** Minden EH szám és iktatószám egyedi: ha a beírt szám
már egy másik ügyé (a lezártaké is), a mentés nem megy át, és az üzenet
megmondja, kinek melyik ügyén áll. A kis-/nagybetű, a szóköz és a gondolatjel
nem számít (`eh 1626 2629` = `EH16262629`). A régi adatban maradt ütközéseket az
**Ügyek → Áttekintés** „Ütköző számok” blokkja listázza, ügyenként megnyithatóan.

**Melyik ügyé, ha több van?** A legutóbb megnyitott **nyitott** ügyé,
amelyiknek már van száma. Az EH szám és az iktatószám mindig **ugyanabból** az
ügyből jön — a hatóság a kettő párosából azonosítja az ügyet.

**Lezárt ügy száma sosem kerül dokumentumra.** Egy most készülő beadványon az
nem hiányos adat, hanem téves: rossz ügyre hivatkozna. Akinek nincs nyitott
ügye, annál a jelölő üresen marad, és a *Hiányzó adatok naplója* kiírja, melyik
dokumentumból maradt ki.

> A **Generálás** fül összesítőjében ott van, melyik szám megy ki kire. Ha egy
> dolgozónak több nyitott ügye is hordoz EH számot, a szám mellett `⚠` jelenik
> meg (a napló is rögzíti, melyiket választotta) — ilyenkor érdemi döntés, hogy
> melyik ügyről szól az irat.

### Szótár: ugyanaz az adat két nyelven

Az ország, a munkakör vagy a szakképesítés az egyik iratba magyarul, a másikba
angolul kell. Ezt **nem** két oszloppal oldjuk meg: egy érték van tárolva, a
másik nyelvet a **Beállítások → Szótár** adja.

**Egy adat = egy tárolt érték. A nyelvet a JELÖLŐ választja, sosem az adat.**

| Végződés | Mit ad |
|---|---|
| `{{previous_country}}` | magyarul (ez az alapértelmezés) |
| `{{previous_country_hu}}`, `{{previous_country_hun}}` | magyarul |
| `{{previous_country_en}}`, `{{previous_country_eng}}` | angolul |

**A szótár PÁR, nem irány.** A keresés mindkét oldalon illeszkedik, tehát
**mindegy, melyik nyelven van az adat a nyilvántartásban** — ugyanaz az egy pár
mindkét irányban működik. Ez nem véletlen: a mezők vegyesen várnak magyar és
angol bevitelt (az `Állampolgárság` magyarul, a `Születési hely ország` angolul).

```
Szótár:  EU Blue Card = EU Kék Kártya
Tárolva: "EU Kék Kártya"          Tárolva: "EU Blue Card"
  {{residence_purpose}}    → EU Kék Kártya      → EU Kék Kártya
  {{residence_purpose_en}} → EU Blue Card       → EU Blue Card
```

Soronként egy pár: **balra ANGOL, jobbra MAGYAR.** Tabulátor és pontosvessző is
elválasztó, így két Excel-oszlop közvetlenül beilleszthető.

> **A szoftver nem ismeri fel a nyelvet, csak a sorrendet nézi.** Fordítva
> felvéve nem hibázik — felcseréli a két kimenetet. A szerkesztő ezért
> figyelmeztet, ha egy sor gyanúsan fordítva áll, és a beviteli mező alatt élőben
> mutatja, mit ad majd a két jelölő.

Az illesztés az **érték szövegére** történik, nem mezőre: a szótárban nem kell
(és nem is lehet) megadni, melyik mezőre vonatkozik a pár — egy
„Serbia = Szerbia" mindenhol ugyanazt jelenti.

### Melyik mezőnél mi fordít

Ez dönti el, hogy a szótárba felvett pár hat-e egyáltalán. A **Beállítások →
Séma** lapon minden soron ott van, melyik eset melyik:

| Mezőtípus | Mi fordít | Hol szerkeszted |
|---|---|---|
| választható (enum) | a mező **saját értéklistája** | Beállítások → Séma → az adott mező |
| szabad szöveg | a **globális szótár** | Beállítások → Szótár |
| számított | a forrásmezők, a kimenet a szótáron megy át | mindkettő |
| dátum, szám | semmi, csak formázás | — |

Egy **választható** mezőhöz tehát hiába veszed fel a párt a szótárba: annak
saját értéklistája van. Ha egy értékéhez nincs angol alak, a **magyar** kerül
az angol rovatba (sosem a gépi azonosító), és a séma-szerkesztő jelzi a hiányt.

### Amire nincs pár

Amire nincs szótári pár, az **változatlanul** megy tovább — a hiányzó fordítás
nem állítja meg a generálást. De nem is marad titok: a *Hiányzó adatok naplója*
külön „Fordítatlan" rovatban mutatja, hol ment ki magyar szöveg angol rovatba.
Előre is kideríthető: **Beállítások → Szótár → „Hiányzó párok keresése"**
végigmegy az összes rekordon, és mezőnként kigyűjti, mihez nincs még pár.

> A `_hun` végű mezőkulcsok (`previous_country_hun` stb.) emiatt lerövidültek.
> A régi kulcs jelölőként megmarad, ezért a korábban kiküldött adatbekérők
> importja változatlanul működik; a meglévő adat a séma betöltésekor magától
> átköltözik az új kulcsra.

### Amit nem kérdezünk meg, mert kiszámolható

Van adat, ami egy másikból következik — azt nem kérjük be még egyszer. A
hazautazás módja ilyen: a szomszédos országokból busszal, távolabbról repülővel
megy haza az ember, tehát az **állampolgárság** eldönti. A séma ezt szabályként
írja le, nem kódként:

```js
{ key: 'transport_type', type: 'computed',
  computed: {
    from: ['citizenship'],
    lookup: { bus: ['Ukrajna', 'ukrán', 'Ukraine', 'Ukrainian',
                    'Szlovákia', 'szlovák', 'Slovakia', 'Slovak', …] },
    default: 'airplane',
  } }
```

Az ilyen mező **nem kerül ki az adatbekérőbe** (nincs értelme megkérdezni), a
kimenete pedig a szótáron megy át, mint bármelyik szabad szöveg. Ha nincs
forrásadat, üres marad — nem találgatunk.

**A listában minden alaknak szerepelnie kell, ahogyan az adat érkezhet** —
országnév és melléknév, magyarul és angolul is. Az illesztés nem tippel:
korábban csak a magyar országnév (`Ukrajna`) szerepelt, ezért az „ukrán"
állampolgárságú dolgozó némán a `default`-ot, vagyis **repülőt** kapott.
Amit a lista nem ismer, az nem hiba, hanem csendben az alapértelmezés.

> A **szótári pár is illeszkedik**: aki „Ukraine"-t írt, ugyanoda tartozik,
> mint aki „Ukrajná"-t — így egy szótárbővítés a szabályon is segít.

**Kalibrálás:** a lista a **Beállítások → Séma → az adott mező „Szerkesztés"**
gombjánál bővíthető (Szabály — melyik kimenethez mely értékek tartoznak), ha új
küldő ország jön. A saját kalibrálást a program frissítése nem írja felül: a
kódból csak azt a szabályt hozza fel, amihez senki nem nyúlt hozzá.

Hogy egy mezőnek pontosan mi a jelölője, a **Beállítások → Séma** fülön látszik.
Amire nem volt adat, azt a *Hiányzó adatok naplója* utólag is megmutatja.

## Adatok helye és biztonsága

Minden adat a **te gépeden marad**, semmi nem megy ki hálózatra.

Az adatmappa a program mappájának **`data\`** almappája — élesben
`Z:\23_HARMADIK_ORSZAGBELI_MUNKAVALLALOK\08_DocGen\DocGen-main\data\`, nem a
kimeneti `09_OIF_kerelmek` (`plans/TERV-kimenet-es-ugyek.md` 2.1). A frissítő ezt
a mappát védi, sosem ír bele.

```
data/docgen-accounts.json    ← a fiókok (PIN-lenyomattal)
data/docgen-employees.json   ← a személyek (érzékeny adat!)
data/docgen-cases.json       ← az ügyek és eseménytörténetük (érzékeny adat!)
data/docgen-transfers.json   ← a díjátutalási kötegek
data/docgen-config.json      ← séma, export profilok, ügytípus-sablonok, szótár
                               (személyes adat nélkül)
data/backup/                 ← időbélyeges mentések minden fájlról, fájlonként utolsó 20
data/allapot/                ← a vezetői kivonatok (Ügyállás)
```

Áthelyezés: a fájlokat és a `backup\`, `allapot\` mappát Intézőben másold át, utána
**Nyilvántartás → Másik adatmappa** — a nem üres célba az app nem ír, csak betölt.
Ezt minden gépen / böngészőprofilban meg kell tenni.

A `data/` mappát a `.gitignore` kizárja — **éles adat soha nem kerül
verziókezelésbe**. A `docgen-config.json` viszont nem tartalmaz személyes
adatot, így gépek közt szabadon vihető.

> A nyilvántartás útlevélszámot, TAJ-t, adóazonosítót és anyja nevét tárol.
> Ez GDPR-értelemben érzékeny kör — a tárolás helyét (helyi gép vagy céges
> meghajtó) érdemes az adatvédelemért felelőssel egyeztetni, mielőtt éles
> adat kerül bele.

### Ha többen dolgoznak ugyanabban a mappában

A nyilvántartás **egyetlen fájl**, és a mentés a teljes tartalmat írja. Ha ketten
egyszerre szerkesztenek, a később mentő felülírná a másik munkáját — ezért az app
**mentés előtt visszaolvas**: ha a fájl közben megváltozott, **nem ír**, hanem
szól, és megnevezi, ki írt közben.

```
⚠ A mentés elmaradt — valaki más közben írt
   A módosításod még a képernyőn van, de NEM került a fájlba.
```

Ilyenkor jegyezd fel, mit változtattál, töltsd újra az oldalt, és vidd be ismét.

Ez **nem zárolás**: nem előzi meg az ütközést, hanem láthatóvá teszi. A korábbi
viselkedés az volt, hogy a mentés némán elveszett — a lockfájl viszont elárvul
(összeomlás, bezárt fül, hálózati szakadás), és több hibalehetőséget hozna, mint
amennyi hasznot egy 2-5 fős csapatnál. Automatikus összefésülés szándékosan nincs:
a döntés, hogy melyik változat a helyes, nem gépi kérdés.

## Fiókok és jogosultsági szintek

Az app indulásakor **fiókot kell választani és PIN-t megadni**. A fiókok a
**közös adatmappában** élnek (`data/docgen-accounts.json`), így minden gépen
ugyanaz a lista és ugyanaz a szint.

| Szint | Mit tehet |
|---|---|
| **Legfőbb admin** | mindent, és ő kezeli a fiókokat és a szinteket |
| **Ügyintéző** | nyilvántartás, dokumentumok, ügyek, átutalások |
| **HR Business Partner** | mindent **olvas**, de csak a „Csak HR tölti" mezőket írja; a K2 nevében dönthet a hosszabbításról |
| **Vezető** (korábban „Csak megtekintő”) | „Ügyállás” és „Hosszabbítások” fül: a hozzá tartozó dolgozók; K2-ként dönt a hosszabbításról |

> A szint kulcsa továbbra is `megtekinto`. Egy meglévő telepítésben a név adat: a
> Beállítások → Szintek kártyán az admin nevezi át „Vezető”-re.

A megtekintőhöz a dolgozókat a nyilvántartás **„Közvetlen vezető"** mezője
rendeli: a fiók nevére illeszkedő dolgozók látszanak (ékezet- és
kisbetű-függetlenül). Ha egy megtekintő fiók egyetlen dolgozóra sem illeszkedik,
az admin figyelmeztetést lát a Beállításokban.

### Ügyállás és vezetők

**Az Ügyállás fül** (a megtekintő egyetlen füle — a többit nem is látja) kereshető,
oszloponként szűrhető és rendezhető táblázat: dolgozó, közvetlen vezető, ügy,
állás, határidő, következő lépés, és a **30 napon belül lezárt** ügyek
eredménye. A kijelölt sorokra:

- **Részletek** — az ügy idővonala csak olvasásra (megjegyzésekkel, EH számmal,
  iktatószámmal);
- **Xlsx** és **Nyomtatás** — a kijelölt sorok, kijelölés nélkül a szűrt lista, a
  látható oszlopokkal.

A vezető a **saját helyettesét** is itt jelöli ki, időszakra (pl. szabadság).

**Vezetői fiók** az, amelyik csak a saját dolgozói ügyállását látja (pl. „Vezető”,
korábban „Csak megtekintő”). A **„Közvetlen vezető”** és a **„K2”** mezőbe csak ilyen
fiók választható,
lenyíló listából — három úton:

- **Dolgozói űrlap** — a mező lenyíló lista.
- **Nyilvántartás** — sorok kijelölése → **Közvetlen vezető…** (sok dolgozóra
  egyszerre).
- **Beállítások → Vezetők és csapatok** — vezetőnként **Dolgozók…** (kereshető
  táblában pipálod a csapatot), **felettes** (a felettes a beosztott vezetők
  teljes ágát látja, többszintűen) és **helyettes** (kezdő–záró nappal; a záró
  üresen = visszavonásig).

Ezt a kártyát a **„Vezetői kapcsolatok kezelése”** jog nyitja (alapból admin és
HRBP). A fiók **átnevezésekor** a dolgozók mezője is az új nevet kapja
(megerősítés után, az előzményekben naplózva); törléskor és nem vezetői szintre
állításkor a program szól, hány dolgozó marad vezető nélkül. Az xlsx-import a
fiókkal nem egyező vezetőnevet betölti, de jelzi. Az **Ügyek → Áttekintés**
„Vezető nélkül” blokkja listázza az aktív dolgozókat, akiknek az ügyállását senki
nem látja.

Fiókot **csak belépett admin** vehet fel, nevezhet át és törölhet, a
Beállítások fülön. Kivétel az első indulás: ha az adatmappában még nincs fiók, a
belépőképernyő létrehozza az első admint — enélkül a rendszer kizárná magát.

### A szintek szerkeszthetők — nincsenek beégetve

A **Beállítások → Szintek és jogosultságok** rácson minden jog átállítható, és
**új szint is felvehető** (pl. „Bérszámfejtő"). A szintek a közös
`docgen-config.json`-ban élnek, ugyanúgy, mint a séma és az ügytípusok: *ha a
munkamegosztás megváltozik, szintet szerkesztünk, nem kódot írunk.*

A **műveletek** listája viszont a kódból jön: mindegyik egy ellenőrzési pont,
amit a program hív — újat a felületről nem lehet kitalálni, mert nem lenne hol
érvényesülnie. (Ahogy a sémánál sem lehet új mező*típust* felvenni.)

**Védőkorlátok**, hogy az admin ne zárhassa ki magát: a saját szintjéből nem
vehető el a fiókkezelés joga, az utolsó birtokostól sem, használatban lévő szint
nem törölhető, és sérült beállításnál a kiadás szerinti alap jön — nem
„nincs korlátozás".

**Frissítéskor** egy új művelet a beépített szinteknek a kiadás szándéka szerint
jár; a saját szintek nem kapják meg automatikusan. A tudatosan elvett jog nem
éled újra.

### Állapot-kivonat a műszakvezetőknek

A **Nyilvántartás** oldalsávján a *Kivonat kiírása* gomb **vezetőnként egy
szűkített fájlt** ír az `allapot\` mappába: név, ügy, állás, határidő, következő
lépés — és **semmi más**. Okmányszám, adóazonosító, bér, bankszámla, anyja neve
nem kerül bele.

Vezetőnként külön fájl, hogy elküldhető legyen, és hogy az IT később
fájl-szinten is szűkíthesse: egy közös fájlban minden műszakvezető látná a
többiek dolgozóit is.

### Jogosultsági napló

Minden szint- és fiókváltozás sort kap a közös fiókfájlban: **mikor, ki, mit
adott vagy vett el.** A Beállítások fülön visszakereshető. Ez nem kriptográfiai
bizonyíték — aki a fájlhoz hozzáfér, átírhatja —, hanem jóhiszemű használat
melletti visszakövetés.

### Amit ez véd, és amit NEM

> **Ez munkafolyamat-korlát, nem hozzáférés-védelem.**
>
> Az app `file://` protokollról fut, kiszolgáló nélkül. A munkamenet a saját
> gépeden van, és a `docgen-employees.json` ott van az adatmappában — **aki a
> mappához olvasási joggal hozzáfér, Jegyzettömbbel megnyithatja**, akármit rejt
> el a felület.
>
> A szintek arra jók, hogy **ki mit lát és mit tud elrontani**: rendezik a napi
> munkát, és megakadályozzák a véletlen elírást. A tényleges hozzáférést a
> **megosztott meghajtó jogosultságai** (NTFS) szabályozzák — azt az IT állítja
> be. A mátrix a `TERV-fiokok.md` 4. fejezetében van.
>
> Ugyanez a PIN-re: azt akadályozza meg, hogy más fiókjával dolgozzanak — így a
> naplóbejegyzések ahhoz tartoznak, aki tényleg dolgozott. **Nem titkosít.**
>
> Ebből következik, hogy a **„Vezető” (korábban „Csak megtekintő”) szint egyelőre
> nem adatvédelmi korlát**: ugyanabból a fájlból olvas, mint a többi — a
> Hosszabbítások fülön is. A valódi adatminimalizálás
> a következő lépés (külön állapot-kivonat fájl, amire a megtekintő NTFS-szinten
> is csak olvasást kap).

### Próba mód

Ha nincs beállított adatmappa, az app **próba módban** indul: böngészőtárral
dolgozik, nincs közös adat és nincs szint sem. Ilyenkor a fejléc alatt végig
sáv jelzi, és a generált iratok bélyege **`proba`** jelzést kap, hogy egy
próbafájl ne keveredjen az élessel.

Ha utána **üres** adatmappát választasz, a böngészőtár teljes tartalma átkerül
— dolgozók, ügyek, átutalások és beállítások, az azonosítójukkal együtt. Nem
üres mappába semmi nem íródik: két nyilvántartást az import fésül össze.
A v10.70 előtti verziók csak a dolgozókat vitték át; az ott maradt ügyeket a
`tools/ugyek-bongeszotarbol.js` hozza át (használat a fájl elején).

## Azonosítók

A SAP-szám minden új tartózkodási engedéllyel változik, és a régit nem adják ki
újra — ezért **nem lehet kulcs**. Az app belső, soha nem változó azonosítót
használ, mellette pedig **megőrzi az összes korábbi külső azonosítót**.

Ennek a gyakorlati haszna: a két éve lejárt engedélyszámra is megtalálod az
embert, és az ismételt import nem hoz létre duplikátumot.

Új engedély rögzítése egy lépés: *Új azonosító* — a régi automatikusan lezárul.

## Változásnapló

Minden munkavállalónál az **Előzmények** gomb megmutatja, ki mit írt át, mikor
és honnan: mezőnként az előző és az új érték, időbélyeggel, felhasználóval és
azzal, hogy a változás űrlapról, xlsx-importból vagy egy ügy lezárásából jött.

A napló a rekordon belül él (nem külön fájlban), ezért a meglévő biztonsági
mentés és visszaállítás automatikusan viszi. **Valódi eltérés nélkül nincs
bejegyzés** — egy változatlan adatokkal újramentett sor nem zajosítja a
naplót; a létrehozás, a kilépés és a visszavétel viszont önmagában is
esemény, mezőváltozás nélkül is bekerül.

### Tömeges szerkesztés

Nyilvántartás → sorok kijelölése → **Tömeges szerkesztés…**: ugyanaz az érték
minden kijelöltnél, ügy nélkül. A *Mező hozzáadása* listából egyes mezők vagy
egy egész csoport vehető fel; **csak a felvett mezők változnak**, a felvett, de
üresen hagyott mező törlődik. Utána összesítő (dolgozónként régi → új), majd
jóváhagyás: a változásnaplóba „tömeges szerkesztés” forrással kerül, és a
program visszaolvassa a tárolóból. Nem szerkeszthető így a név, a születési
dátum, az azonosítók (az Azonosítók blokkból jönnek) és a közvetlen vezető
(arra a *Közvetlen vezető…* gomb való).

### Frissítés törzsszám alapján (pl. SAP-exportból)

Nyilvántartás → **Frissítés törzsszám alapján…**: **meglévő** dolgozók adatai
egy táblázatból, dolgozónként más-más értékkel. A táblázat felépítése:

- **1. sor: oszlopnevek, a 2. sortól adat.** Kell egy törzsszám-oszlop
  (`{{personnel_reg_number}}`, „Személyügyi törzsszám” vagy „Törzsszám”); a
  régi, lezárt törzsszám is ráismer a dolgozóra.
- **Csak a felismert nevű oszlopok számítanak.** Legjobb oszlopnév a mező
  **sablonjelölője**, pl. `{{hr_direct_leader}}` — Beállításokban a mező
  melletti chipre kattintva vágólapra kerül, és a mező átnevezése sem rontja el.
  Jó még a mező magyar vagy angol neve és a dokumentum-jelölői is. Ami nem kell,
  azt nevezd másként — kimarad. Új mezőt előbb a Beállításokban kell felvenni.
- Ugyanaz a mezőkör frissíthető, mint a tömeges szerkesztésben, **plusz a
  közvetlen vezető** (név, születési dátum, azonosítók nem). A név-oszlop is
  hasznos: ha eltér a nyilvántartásétól, a tétel figyelmeztetést kap (elírt
  törzsszám ellen).
- **Fiókhoz kötött mezők — közvetlen vezető (`{{hr_direct_leader}}`) és HRBP
  (`{{hr_hrbp}}`):** a fiók pontos neve kerül be (ékezet- és
  kisbetű-függetlenül ráismer: vezetőnél vezetői, HRBP-nél „HR Business
  Partner” szintű fiók). Ami nem fiók, az **is bekerül**, csak figyelmeztetést
  kap — a táblázat adata nem vész el, a fiók utólag is felvehető. (Nem fiók
  vezetőnél: amíg nincs ilyen nevű fiók, a vezető nem látja a dolgozót.)

Az előnézet tételenként mutatja: dolgozó, mező, jelenlegi → új érték. Az **üres
mező kitöltése alapból kijelölt, a felülírás nem** — azt pipáld be, amelyiket
kéred (a fejléc pipája mindet). Az üres cella semmit nem töröl, új dolgozó nem
jön létre, a nem található törzsszámok és a hibás értékek listázva kimaradnak.
Jóváhagyás után a változásnaplóba „import törzsszám alapján” forrással kerül,
és a program visszaolvassa a tárolóból.

### Legutóbbi változások

Nyilvántartás → **Legutóbbi változások**: az összes dolgozó naplója egy
listában, **legfrissebb elöl** (a felvitel is benne van). Szűrhető névre és
forrásra (űrlap, import, tömeges ügyintézés, hiányzó-adat napló…); egy sorra
kattintva **egyenesen a szerkesztő** nyílik, mentés (vagy *Vissza a listához*)
után a lista ugyanazzal a szűrővel, ugyanott áll. Erre való: egy rossz import vagy
elgépelés több száz dolgozó között is visszakereshető.

## Összesítő lap (dolgozói adatlap)

Egy dolgozó adatai egy csak olvasható lapon: Nyilvántartás → **dupla kattintás
a soron**, vagy egy kijelölt sor → **Adatlap**; az **Ügyek** fülön az ügy
fejlécében a **dolgozó nevére kattintva** is (az ügy a háttérben nyitva marad).

- **Fejléc:** név, törzsszám, állampolgárság, születési idő, munkakör; aktív /
  kilépett, „nem hosszabbítjuk”.
- **Három csempe:** tartózkodási engedély és útlevél (szám, lejárat — **piros**,
  ha lejárt, **borostyán**, ha 90 napon belül lejár: ekkor nyílik a hosszabbítás
  benyújtási ablaka is), és a legsürgősebb nyitott ügy.
- **Kártyák témánként**, olvasási sorrendben (alapadatok, születési adatok,
  okmányok, azonosítók, foglalkoztatás, HR, szálláshely, kapcsolat…); a címek
  egy sorban. Alul az ügyek.

A szöveg kijelölhető és másolható; egy adatra (vagy csempére) kattintva a
szerkesztő **pont annál a mezőnél** nyílik meg (azonosítónál az
azonosító-blokknál), mentés után vissza az adatlapra. Az üres mezők alapból
rejtve; a lábléc **Minden mező** kapcsolója az üreseket és a cím darabjait is
mutatja.

A Nyilvántartás táblájában a cellák szövege is kijelölhető: húzás vagy dupla
kattintás nem vált sort, csak a sima kattintás.

## „Nem hosszabbítjuk”

Ha egy dolgozó engedélye nem kerül meghosszabbításra: sor(ok) kijelölése →
**Nem hosszabbítjuk**. A jelölés a *Hosszabbítás* oszlopban és a sor elején egy
borostyán csíkkal látszik, az Előzményekbe is bekerül, és a dolgozó **kimarad az
Ügyek → Áttekintés „Nincs még ügye” listájából**. Visszavonás ugyanott:
**Mégis hosszabbítjuk**.

## Hosszabbítások — K2-döntések

A külföldi munkavállaló engedélyének hosszabbításáról a **K2 vezető** dönt, a
DocGen-be belépve — e-mail és Excel helyett. A döntés naplózva van; a HRBP és az
ügyintéző mindent lát, és mindenki személyre szabott **Összesítőt** kap.
Terv: `plans/TERV-hosszabbitasi-dontesek.md`.

**Ki a K2?** A dolgozó **„K2”** mezője (Csak HR tölti), ugyanúgy fiókhoz kötve,
mint a Közvetlen vezető: az űrlapon lenyíló lista, a fiók átnevezése a mezőt is
átírja, a „Frissítés törzsszám alapján” jelzi a nem fiók nevet.

| Ki | Lát | Rögzít |
|---|---|---|
| K2 (és a helyettese a helyettesítés idején) | akiknek ő a K2-je | **döntést** |
| Közvetlen vezető | a saját dolgozóit | semmit, csak olvas |
| HRBP | mindenkit | döntést a K2 nevében (opcionálisan forrással) |
| Ügyintéző, admin | mindenkit | az ügyintéző nem dönt; ő intézi az ügyet |

A jogok a szintek rácsán: **Hosszabbítások: mindenki / a saját dolgozói**,
**Döntés K2-ként**, **Döntés bárki nevében**.

**A fül.** *Döntésre vár*: akinek az engedélye 365 napon belül lejár (a lejártak
is), és az aktuális körben nincs döntése — színes sávokkal, mindig felirattal:

| Nap a lejáratig | Sáv |
|---|---|
| 365–180 | Tájékoztató |
| 179–120 | Közeleg |
| 119–90 | **Döntés esedékes** |
| 89–60 | Késésben |
| 59–45 | Utolsó lehetőség |
| 44–15 | Csak vis maior |
| 14–0 | Már nem adható be |
| < 0 | Lejárt |

A 90 / 45 / 15 a benyújtási ablakból jön; a többi négy határ a Beállítások →
**Hosszabbítások — sávhatárok** kártyán állítható. *Döntések*: két külön
szakasz, **✔ Hosszabbít** és **✖ Nem hosszabbít**, a döntés idejével, azzal,
hogy ki rögzítette (K2 / helyettes / HRBP, kinek a nevében), a „Módosítva”
jelzéssel és az **ügy állásával** (Nincs még ügy / Előkészítés / … /
Engedélyezve ÉÉÉÉ-HH-NN-ig). A lezárt kör döntése még 30 napig látszik; a
*Korábbi körök is* jelölővel mind. HRBP-nek és ügyintézőnek ezen felül:
**Adatminőség** (lejárat nélkül, K2 nélkül, a K2 nem fiók — ők némán kimaradnának)
és **Teljes napló**.

**A kör.** A döntés egy engedélyről szól: amikor az ügyintéző lezárja a
hosszabbítási ügyet, új kör nyílik, és a dolgozó újra „Döntésre vár” lesz, ha az
új lejárata 365 napon belül van.

**Módosítás.** Bármikor, új sorként (a régi megmarad). Ha a hosszabbítási ügy
már fut, **indoklás kell**, és a HRBP meg az ügyintéző **piros, nyugtázandó**
figyelmeztetést kap, ami addig marad, amíg valaki „Tudomásul vettem”-mel le nem
zárja (ez is naplózva).

**Az ügyintézőnél** (Ügyek → Áttekintés): *Indítható — a K2 jóváhagyta* (egy
kattintás, és megnyílik az ügy a döntésre hivatkozva, a 90 napos horizonttól
függetlenül), *K2-döntés — teendő* („Nem” → **Átvétel**: a „nem hosszabbítjuk”
jelölés, `k2` forrással; Igenre módosítás után **Visszavétel**; futó ügynél a
kérelem visszavonása), és *Nincs még ügye — K2 döntésre vár*.

**Az Értesítések** (fejléc: csengő; korábban „Összesítő”). Push és e-mail nincs;
belépéskor csak nyugtázandó vagy sürgős új tételnél nyílik meg magától (D13), a
többi a csengő számában. A tételek a naplóból, az ügyekből és a sávokból
számolódnak: K2-nek a sávváltás (sávonként egyszer, 90 naptól), a nevében hozott
döntés, az átszervezéssel kapott dolgozó és a lezárt ügy („…-ig
meghosszabbították”); HRBP-nek a döntések, a módosítás és a 90 napon belüli
döntéshiány — alapból a saját dolgozóiról (`HRBP` mező), kapcsolóval
mindenkiéről; ügyintézőnek a teendők. ≤ 14 napnál és lejártnál értesítés nincs,
csak a listában jelzés. Az „olvasott” jelölés a böngészőben él: másik gépen a
tételek újra újnak látszanak.

**A napló.** `data/docgen-hosszabbitas.json`, **csak hozzáfűzés** — nem
törölhető. Ha két gép egyszerre ír, a program újraolvas és egyesít, mindkét
esemény megmarad. Az idő a gép órája. A jegyzet és az indoklás **közös**: a HR is
látja.

### Útmutató vezetőknek (K2) — két perc

1. Nyisd meg a DocGen-t Chrome-ban vagy Edge-ben, válaszd a neved, add meg a
   PIN-ed.
2. Ha van sürgős vagy nyugtázandó tétel, megnyílnak az **Értesítések**: mi vált sürgőssé, ki döntött a
   nevedben, kinek lett meg az engedélye. Egy tételre kattintva a dolgozó
   előzménye nyílik meg. Később a fejléc **csengőjén** éred el.
3. **Hosszabbítások** fül → *Döntésre vár*. A szín a sürgősség: a **sárga**
   („Döntés esedékes”, 119–90 nap) a döntés ideje; a narancs és a piros már
   késés.
4. Jelöld ki a dolgozót → **Döntés…** (vagy dupla kattintás) → *Hosszabbít* vagy
   *Nem hosszabbít*. Az indoklás nem kötelező; a HR is látja, és nem törölhető.
5. A döntés a *Döntések* listára kerül; ott követed, hol tart az ügy, és
   meddig kapta meg a dolgozó az engedélyt.
6. Meggondoltad magad? Ugyanott **Döntés…** — ha az ügy már fut, indoklás kell,
   és a HR azonnal látja.
7. Szabadság előtt az **Ügyállás** fülön jelölj ki **helyettest**: a megadott
   időszakban ő dönt helyetted (a naplóban „X helyetteseként” áll).

> **Mit véd ez, és mit nem.** Mint az Ügyállás: felületi szűkítés. A vezetők a
> közös mappát használják, tehát aki a fájlhoz fér, mindent lát. A valódi határ
> az NTFS 2. fázis (`TERV-fiokok.md` 4.): a vezetők a döntésnaplóra kapnak írási
> jogot, a nyilvántartás helyett egy kivonatot olvasnak.

## Kilépés és törlés

**Kilépettnek jelölés** a normál út: az adat megmarad, csak kikerül a listákból
és a generálásból — bármikor visszavehető. (Ez volt korábban az „archiválás";
az adatfájlban is `exited` a neve, nem `archived` — a régi kulcs betöltéskor
egyszer átfordul.)

A **kilépés dátuma kötelező**, mert ebből fut a bejelentési határidő. A
megadott nap a séma *Kilépés dátuma* mezőjébe is bekerül, hogy az xlsx-export a
tényleges — ne a felvételkor tervezett — utolsó munkanapot vigye.

Rögzítés után az app kiírja, hogy a munkaviszony megszűnését **be kell jelenteni
az OIF-nak 5 napon belül**, kiszámolja a határnapot, és megmondja, hány nap van
hátra — vagy hogy hány napja lejárt. Egy kattintással meg is nyitható rá a
*Munkaviszony megszűnésének bejelentése* ügy, hogy a határidő az **Ügyek** fülön
is látszódjon, ne csak egy elkattintott ablakban.

**Törlés** téves felvitelre való, és valóban töröl: a személyt, az
azonosító-történetét és az ügyeit. A párbeszéd előbb kiírja, mi tűnik el. A
visszaút a `data/backup/` mappa — a mentés a törlés *előtti* állapotról készül.

## Az adatbekérő táblázat

A **Nyilvántartás** fülön két xlsx tölthető le:

- **üres sablon** → `adatbekero.xlsx` — ezt küldöd ki kitöltésre
- **feltöltött export** → `adatbekero-adatok-ÉÉÉÉHHNN.xlsx` — pillanatkép az adatokról

Az üres sablonban az **1. sor rejtett**: az a gépi kulcsokat tartalmazza, ami az
importhoz kell, a kitöltőnek nem. A **2. sor** összevont szakaszcímeket mutat
(Personal Data, Contacts…), hogy a kitöltő lássa, hol tart a táblázatban. A
**3. sor** az angol címkéké, és minden cellán ott a kitöltést segítő komment —
angolul, példákkal, kellően nagy kommentablakban (l. lejjebb).

Böngésző nélkül, a parancssorból is legenerálható — ugyanaz a séma és ugyanaz a
kód fut, mint a gomb mögött:

```bash
node tools/adatbekero.js            # ide: adatbekero.xlsx
node tools/adatbekero.js ../ki.xlsx
```

A szkript a kiírás után **visszaolvassa** a fájlt az éles importálóval, és csak
akkor írja ki, ha minden oszlop mezőhöz kötődik és nincs címke-ütközés.

> Az ExcelJS minden kommentnek ugyanazt az apró, kb. 2 oszlop × 4 sor VML-dobozt
> írja, ezt a publikus API-ból nem lehet állítani. A `toBuffer()` ezért a kiírt
> fájl nyers XML-jét utólag igazítja (`enlargeNoteBoxes` a
> `js/services/xlsx-write.js`-ben) — 5 oszlop × 6 sorra, hogy a 6–9 soros
> kommentek olvashatók legyenek felnyitás nélkül is.

### Tájékozódás 64 oszlopban

A fejléc színe a mező **szakaszát** jelöli (lakcím, okmányok, foglalkoztatás…),
egyformán mind a 3 fejlécsoron (gépi kulcs, szakaszcím, angol címke). Nincs
külön szín a kötelező mezőnek — azt a cellakomment „REQUIRED" szövege jelzi —,
és nincs vastag oszlophatár-szegély sem: a szakaszhatárt a színváltás önmagában
mutatja. Az első két oszlop (vezeték- és keresztnév) görgetéskor is állva marad.

> A színséma egy valódi, a felhasználó által kézzel megformázott mintafájlból
> származik (2026-08-19), nem tetszőleges választás — l. `PROFILE.sections[i].
> fill` a `js/schema/export-profiles.js`-ben.

Az `Útmutató` lap *Csoport* oszlopa ettől függetlenül a séma belső `group`
színét viseli (`style.groupFill`) — az néha finomabb felbontású, mint a
szakasz: pl. a „Personal Data" szakasz a személyes adatok és a születési
adatok csoportját is összefogja.

### Az oszlopsorrend TÉMA szerinti, nem hatósági

```
Personal Data                          — név, születés, állampolgárság, nem, családi állapot
Data of Travel and Residence Documents — útlevél, tartózkodási engedély
Identification Numbers                 — törzsszám, adóazonosító, TAJ
Hungarian Address                      — magyarországi lakcím
Data of Employment                     — munkakör, FEOR, bér, kezdés/vég
Skills and Experience                  — végzettség, szakképzettség, nyelvtudás
Address Abroad                         — korábbi (külföldi) lakcím
Information for HR                     — bankszámla, gyerekek, HR belső rovatai
Contacts                               — e-mail, telefon, sürgősségi kontakt
```

**2026-08-18-ig** a sorrend a **9. sz. tartózkodási engedély iránti kérelem** és
betétlapjai rovatsorrendje volt, hogy az ügyintéző fentről lefelé haladva tudja
átvezetni az adatokat a nyomtatványra. Ezt tudatosan váltottuk le a fenti, téma
szerinti sorrendre — a kitöltőnek ez könnyebben áttekinthető. A sorrend
**szerződés**: a `js/schema/export-profiles.js` `PROFILE.sections` tömbje adja,
a `test/xlsx.test.js`-ben egy felsorolás (`ADATBEKERO_SORREND`) őrzi, és a
teszt bukik, ha elcsúszik.

> A `topographical_number` (Helyrajzi szám) és az `other_accommodation` (Egyéb
> jogcím a szálláson) mező a SÉMÁBAN megvan, de az adatbekérőből szándékosan
> kimaradt (`profile.excludeColumns`) — ezt a két rovatot a HR viszi fel
> kézzel, a kitöltő nem adja meg.
>
> Egy séma-mező, ami még nincs besorolva egyik `sections` szakaszba sem, NEM
> vész el: a `columnsOf` a lista VÉGÉRE illeszti, hogy egy új mező felvétele
> után az export magától kövesse, külön beállítás nélkül.

### HR-oszlopok: egy táblázat menjen ki, ne kettő

A HR korábban külön, álló „Personal Data Sheet" űrlapon kérte be a maga
adatait. Azok a rovatok, amiknek **nincs párja** az idegenrendészeti adatkörben,
`hr_` előtagú oszlopként vannak benne — jórészt az „Information for HR"
szakaszban, de van, ami a hozzá tartozó témánál szerepel: a kettős
állampolgárság a személyes adatoknál, az iskola és az oklevél adatai a
végzettségnél, a sürgősségi kontakt (`hr_emergency_contact_name` /
`hr_emergency_contact_phone`) pedig a `Contacts` szakaszban, az e-mail és a
telefon mellett. A bankszámlaszám és a bank neve **külön** rovat
(`hr_bank_account` / `hr_bank_name`), a HR által kitöltendő három rovattal
együtt az „Information for HR" szakaszban.

**Egyetlen dokumentum-jelölő és számított mező sem hivatkozik rájuk** — a DocGen
tárolja és visszaexportálja őket, de iratba nem kerülnek. Amit a HR-lap és az
idegenrendészeti kör egyaránt kér (adóazonosító, TAJ, munkakör, FEOR, bér,
belépés dátuma), az **nincs megkettőzve**: a meglévő mező viszi. Két HR-rovat
ezért ki is maradt: az „Identity Card Number" az útlevélszám (`pp_number`), a
„Professional Background" pedig az `occupation_before_arrival`.

> A `hr_` előtag nem kozmetika. Az importáló a fejlécet kulcs, majd
> magyar/angol **címke** és jelölő szerint próbálja mezőhöz kötni, ezért egy
> „Tax number" fejlécű HR-rovat egyenesen az adóazonosítóba költözne. Új
> HR-mezőnél a szabály: egyedi kulcs, egyedi magyar ÉS angol címke, jelölő
> nélkül. A `schema.test.js` ezt géppel is méri.

Ami a HR-lapon egy cellában volt, de a DocGen többől számol (`Name`,
`Mother's name`, `Place of birth`, `Home address`), az **bontva** szerepel —
számított mezőbe importálni nem lehet. A HR-lap ismétlődő blokkjai (nyelvvizsgák,
gyerekek) egy „egy sor = egy ember" táblába nem férnek: egy-egy szabad szöveges
cellába kerültek, gépi feldolgozásra nem alkalmasak. Ha a hatósági kitöltéshez
ez kevés lesz, fix rekeszekre kell bontani őket (`hr_child_1_name`, …).

A `Data` lap **2026-08-18 óta NEM védett** — korábban jelszóval védtük, hogy a
rejtett kulcssor véletlenül se kerüljön elő, de ez inkább akadályozta a
kitöltőt, mint segített (az xlsx-lapvédelem amúgy sem biztonsági eszköz, percek
alatt megkerülhető). Ha valaha mégis kellene, a `protectSheet()` kód megvan —
csak a `js/schema/export-profiles.js`-ben a `protection.enabled`-et kell
igazra állítani (a `protection.password` és `protection.fillableRows` a
struktúra megtartása végett ott maradt).

A legördülők ettől függetlenül csak `style.validationRows` (200) sorig
terjednek, tehát 200 munkavállalónál többet egy fájlban nem érdemes kitölteni.

A **„HR adatlap"** (nyomtatási lapfül, lásd lejjebb) VÉDETT MARADT — az a
képletcellákat óvja a véletlen felülírástól, ehhez nincs köze a `Data` lap
védelmének (`profile.printSheet.protected`).

### „HR adatlap" — nyomtatható lap makró nélkül

A munkafüzet harmadik lapja a HR korábbi *Personal Data Sheet* elrendezését
hozza, álló A4-en. A tetején **egyetlen írható cella** van: a személy sorszáma a
`Data` lapon. Minden érték `INDEX`-képlettel onnan jön, tehát átíráskor magától
frissül — nyomtatás és PDF a szokásos Ctrl+P, illetve *Mentés PDF-ként*.

```
B2 = 1        → az első kitöltött sor adatlapja
B2 = 7        → a hetediké
```

**Miért képlet és nem makró:** a makrós munkafüzet `.xlsm`, azt a céges
makróvédelem és a levélszűrők blokkolhatják, ráadásul az ExcelJS nem tud
VBA-projektet írni — a sablon így nem lenne generálható. A képlet ugyanazt adja,
üzemeltetési kockázat nélkül. A lap védett, a vezérlőcella kivételével minden
zárolt: egy elgépelés különben némán kitörölné az adatlap felét.

Az **elrendezés adat**, a `printSheet` a `js/schema/export-profiles.js`-ben:
szakaszok, soronként egy címke és a mögötte álló mezőkulcsok. Több kulcs egy
cellába fűződik (szóközzel, `TRIM`-mel — üres mező így nem hagy lyukat vagy lógó
elválasztót). Ismeretlen kulcsú sor kimarad, nem hibázik.

> A képletek oszlopbetűi a séma sorrendjéből származnak, ezért egy átrendezés
> némán elcsúsztathatná őket — az útlevélszám helyén a TAJ jelenne meg,
> hibaüzenet nélkül. Az `xlsx.test.js` ezért mezőnként visszafejti a képleteket
> és összeveti a `Data` lap tényleges oszlopaival.

Két rovat nem 1:1 az eredetivel: a **nyelvtudás** (a HR-lapon háromoszlopos
alrács volt) és a **gyerekek** egy-egy szabad szöveges cella, mert a táblázatban
is az. Az „ID number" rovatba az **útlevélszám** kerül — a külföldi
munkavállalónak nincs magyar személyi igazolványa.

## Ügyek és határidők

### Áttekintő

Az **Ügyek** fül jobb oldala alapból az áttekintőt mutatja — amíg nem
választasz ügyet. Négy blokk, mindegyik kattintható:

| Blokk | Mire való |
|---|---|
| **Számlálók** | Lejárt / sürgős / nyitott. Kattintásra a lista szűrődik. |
| **Nincs még ügye** | Lejáró engedély, amihez nem indult meghosszabbítás. Egy kattintással nyitható rá ügy. |
| **Benyújtási ablak** | Kinél lehet most beadni, kinél záródik, ki késte le. |
| **Határidő nélkül** | Amit sem határidő, sem ablak nem időz — ezek sosem jeleznek maguktól. |

A legfontosabb a **„Nincs még ügye"**: a lejárt ügy már látszik (piros pötty
a fül címkéjén, szűrő a listán), a *nem létező* ügy viszont láthatatlan, amíg
baj nem lesz belőle. A 90 napos előretekintés nem önkényes: a benyújtási
ablak pontosan ennyivel a lejárat előtt nyílik.

Egy ügy megnyitása után a felső sáv **„⌂ Áttekintés"** gombja (vagy az
**Esc**) hozza vissza ezt a nézetet.

A „Nincs még ügye” listából kimarad, akinél a Nyilvántartásban jelölve van:
**Nem hosszabbítjuk**.

### Új ügy: egy dolgozó vagy tömeges

Az **Új ügy** gomb két csempét kínál: **Egy dolgozó ügyintézése** (a
megszokott űrlap) és **Tömeges ügyintézés**. Egyelőre egy tömeges típus van, a
**szálláshelyváltozás** — ugyanaz az új cím több dolgozónál:

1. **Dolgozók** — ugyanaz a választó, mint a Dokumentumok fülön.
2. **Új szálláshely** — a séma „Magyarországi szálláshely” csoportjának mezői +
   költözés napja (nem kötelező; ebből jön a 3 napos, tájékoztató határidő).
   **Az üresen hagyott mező törlődik** (az új cím teljes csere).
3. **Összesítő** — dolgozónként a régi cím és minden változó mező, a
   törlődők pirossal; jóváhagyás után írunk.
4. **Rögzítés** — a címek a nyilvántartásba (napló: „tömeges ügyintézés”),
   dolgozónként egy ügy közös kötegben, majd **visszaolvasás a tárolóból**:
   a modul kiírja, ha valakinél a mentés nem ért célba.
5. **Generálás** — az ügytípushoz rendelt sablonok előre kijelölve; a kimeneti
   mappa és a szabály ugyanaz, mint a Dokumentumok fülön (a szálláshely-sablonok a
   `03_Bejelentesek\02_Szallashelyvaltozasok\<hónap>` mappába); újraindítás után
   a generálás gombja kéri vissza a mappa-engedélyt.

A kötegek az Ügyek fül **Tömeges ügyek** nézetében közvetlenül elérhetők
(megnyitás napja, ügytípus, dolgozók, állapot). Jelölőnégyzettel több köteg is
kijelölhető, és a **Kijelöltek törlése** minden ügyükkel együtt törli őket — a
nyilvántartásba rögzített adat (pl. az új cím) marad. A köteg ügyei a listán
**„Tömeges”** jelölést kapnak; bármelyik ügy részletezőjéből a **Tömeges ügy
(N dolgozó)** gomb is újranyitja a köteget a generálási lépésnél.

**Engedélytípus (tartózkodási cél):** kiadási és hosszabbítási ügynél ebből
lesz az ügy neve („Nemzeti Kártya meghosszabbítása”, „Foglalkoztatási célú
tartózkodási engedély kiadása”). Új ügynél kötelező. A régi, típus nélküli
ügyek a listán **„típus?”** jelvényt kapnak; a jelvényre vagy az eszközsor
**Típus pótlása (N)** gombjára kattintva egy ablakban, soronként pótolható (a
„később” sor változatlan marad). Egy ügyé az *Adatok szerkesztése* alatt is.

**Ügytípus-sablonok:** Ügyek → Áttekintés → **Ügytípus-sablonok…** — melyik
sablon kell egy ügytípushoz. A közös configba kerül, nincs beégetve.

### Enter Hungary panel: fókusz nézet

Az ügy **Enter Hungary** fülén a **⤢ Fókusz nézet** gomb elrejti az app
fejlécét, a fülsort, a nézetváltót, az ügy fejlécét és az Idővonal/EH füleket —
nagyítva ezek a magasság felét vitték el. A dolgozó neve ilyenkor a panel saját
fejlécében áll. Kilépés: ugyanaz a gomb, vagy **Esc** (mezőn kívül). A választás
felhasználónként megmarad. Mentés és jogcímváltás után a nézet ott marad, ahol
volt — nem ugrik a lap tetejére.

**EH-szám a panel fejlécében.** Az ügy EH-száma kitöltés közben itt is
beírható, nem kell érte az Idővonalra visszalépni. Az EH-oldal címe is
beilleszthető egészben (`…/eh/cases/edit/20122004/…`) — a mező `EH20122004`-et
ment belőle. Más ügy számát nem veszi át: hibát ír, és visszaáll.

### Munkaviszony megkezdésének bejelentése

Engedélyezés után 5 napon belül be kell jelenteni a munkaviszony megkezdését.
A bejelentés **külön ügy** (Munkaviszony megkezdésének bejelentése), saját
EH-számmal; az **Enter Hungary** fülén a bejelentés két EH-lapja áll, az EH
sorrendjében:

1. **Bejelentés** — személyes adatok (előnév és előző név nélkül: nem kellenek).
2. **Foglalkoztatás megkezdése** — munkáltató (név, székhely, telephely,
   cégforma, cégjegyzékszám), a tartózkodásra jogosító engedély száma (a
   döntés **iktatószáma** a kérelemből — ugyanaz, mint a SAP-táblázat
   „Dokumentum száma”), a foglalkoztatás kezdete (a SAP-táblázatnál megadott
   **Új belépés**), FEOR, szálláshely irányítószáma és települése.

**Indítás:** az engedélyezett kérelem teendőlistáján a **Bejelentés az EH-n**
gomb. Nem kérdez semmit — ami kell, a kérelemben van: létrehozza a
bejelentés-ügyet (a kérelemhez kötve, iktatószám nélkül, mert a bejelentés nem
kap újat), a **határidő a döntés kiadásától** fut (+5 nap, mint a teendőé), és
az Enter Hungary fülön nyitja meg. Ha az Új belépés még nincs megadva, szól:
előbb a SAP-táblázat párbeszédében add meg. Ha már van bejelentés-ügy, a gomb
azt nyitja, és a felirata az EH-számát mutatja. A teendőt a beküldés után
továbbra is kézzel kell kipipálni.

### Munkaviszony megszűnésének bejelentése

A *Munkaviszony megszűnésének bejelentése* ügy Enter Hungary fülén a
megszűnés két EH-lapja áll (EH: Bejelentés → *Foglalkoztatás megszűnése*; **nem**
a menedékes foglalkoztatottakra vonatkozó változat). A rovatok ugyanazok, mint a
megkezdésnél, két eltéréssel:

- **tartózkodásra jogosító engedély száma** — a dolgozó *Tartózkodási engedély
  száma* a nyilvántartásból. Ha az üres, a legutóbbi engedélyezett kérelem
  iktatószáma jelenik meg, jelzéssel; F2-vel átírva a nyilvántartásba ment.
- **Foglalkoztatás megszűnése** — az ügy kezdő napja (a kilépés dátuma). Az
  EH-n nem kötelező.


Az idegenrendészeti ügyintézés nem állapot, hanem folyamat: a kérelmek egymás
után következnek, és közben be- meg kijelentéseket is határidőre kell tenni.
Az **Ügyek** fül ezt követi.

### Kétféle határidő, és egyik sem magától értetődő

| | Honnan fut | Mennyi | Ki adja meg |
|---|---|---|---|
| **Ügyintézési határidő** | OIF-érkeztetés napja | 70 nap | te, az iktatószámmal együtt |
| **Bejelentési határidő** | a tény bekövetkezése | 3 vagy 5 nap | te |

**Egyetlen határidőt sem tud a program magától.** Az érkeztetés napját az
iktatószámmal kapod meg; a költözés vagy a munkakezdés napját szintén csak te
tudod. Ezért amíg nincs megadva a kezdő nap, **nincs határidő** — és ez nem
hiányosság. Kitalálni egyet félrevezetés lenne.

A bejelentési határidők **tájékoztató** jelöléssel jelennek meg (*„a megadott
nap szerint 3 napja lejárt"*), mert egy be nem írt vagy elgépelt dátum esetén
a program téved, nem te. Az érkeztetéstől futó 70 nap ezzel szemben
iktatószámmal igazolható — arra lehet hivatkozni.

| Bejelentés | Határidő |
|---|---|
| Szálláshelyváltozás | a költözéstől 3 nap |
| Munkaviszony megkezdése | a ténytől 5 nap |
| Munkaviszony megszűnése | a ténytől 5 nap |

### Benyújtási ablak

Ez az **egyetlen** dolog, amit a program ki tud számolni — a meglévő engedély
lejárata a nyilvántartásban van. Meghosszabbításnál három mérföldkő:

```
─────●━━━━━━━━━━━●━━━━━━━━━━━━━●───────●
   −90         −45           −15    lejárat
  korai      ideális   csak vis maior  lekésve
```

A −45 a jogszabályi beadási határidő, utána csak vis maior esetén adható be;
−15 után már nem. Ugyanezt a hármat használják a K2-döntések sávjai
(„Hosszabbítások” fül) — egy forrás.

Ez **nem** a 70 nap: az a hatóság döntési ideje, ez a mi benyújtási ablakunk.
A kettő külön ponton jelenik meg az idővonalon.

### Idővonal

Minden ügynek van idővonala: a megtörtént események, a számított mérföldkövek,
a határidő és a mai nap. A **számított** pontok láthatóan el vannak különítve
a rögzített tényektől — az egyik következtetés, a másik megtörtént dolog.

**Utólag is rögzíthetsz.** Ha ma viszed fel a múlt keddi hiánypótlási
felhívást, állítsd a *Mikor történt?* mezőt a valós napra — az idővonal a
történés szerint rendez, nem a gépelés szerint. A rögzítés ideje külön
megmarad audit-nyomnak, és **nem módosítható**; az utólag felvitt bejegyzések
ezt ki is írják.

### A ciklus zárása

Ha egy meghosszabbítás megadással zárul, az app bekéri az új engedélyszámot
**és a lejáratát**. A lejárat a dolgozó adatai közé is bekerül — enélkül a
következő ablak a régi, már lejárt engedélyből számolna. Utána egy kattintással
előjegyezhető a következő ciklus, a saját ablakával.

### SAP-táblázat — egy vagy több ügy

Az engedélyezett ügy teendőlistáján a **SAP-táblázat** gomb a back office
ticketjéhez készít xlsx-et. A párbeszéd soronként egy ügyet mutat, mindegyiknél
saját **Kilépés** és **Új belépés** mezővel (a többi oszlop a nyilvántartásból
és az ügyből jön). A két dátum mentéskor **ügyenként a kérelemre íródik**: a
párbeszéd legközelebb ezekkel nyílik, és a munkaviszony-bejelentés innen veszi
a foglalkoztatás kezdetét.

- Felül az az ügy, amelyikből nyitottad, alatta — **kijelölve** — az ugyanazon a
  napon döntött ügyek, amelyeknél a „SAP-ticket leadva” még nincs kipipálva.
- A más napon döntött, még SAP-ra váró ügyek a lenyitható **„Más napon
  döntött…”** sorban vannak, kijelöletlenül.
- Ami nem kell, vedd ki a pipát; a kijelölt ügyek egy táblázatba kerülnek.
- **Egy ügy** → a dolgozó `01_Elokeszitett` mappájába (`SAP-ticket — Név.xlsx`).
  **Több ügy** → letöltés (`SAP-ticket — 7 fő, ÉÉÉÉ-HH-NN.xlsx`): egy dolgozó
  mappájába sem kerül, mert az a személyi anyagba megy, a többiek adataival együtt.
- Ha valamelyik sorban üres maradt egy oszlop, a táblázat elkészül, és név
  szerint kiírja, kinél mi hiányzik.
- A „SAP-ticket leadva” teendőt a leadás után ügyenként kell kipipálni.

## Átutalások

Az **Ügyek → Átutalások** nézet váltja ki a `Procedural-Fee-Transfer-Log.xlsm`
munkafüzetet: az eljárási díjak (26 000 / 47 000 Ft) utalásának előkészítése,
nyilvántartása és bizonyítása.

### Köteg

Egy köteg egy utalási adag. Két állapota van:

| Állapot | Mit jelent |
|---|---|
| **előkészítés** | Még gyűlnek a tételek, bármi szerkeszthető. Egyszerre egy ilyen van. |
| **kifizetve** | A pénz elindult, rögzítve a dátummal. Javítható, de minden javítás naplózódik. |

A munkafüzetben ez két külön munkalap volt (beviteli lap + archívum). Itt egy
mező, mert a kettő között nem szerkezeti a különbség — így nem is térhet el
egymástól ugyanaz a sor két helyen.

### Tétel felvétele

- **Ügylista → egy ügy kiválasztva → „Díj a kötegbe"** — a gyors út.
- **Átutalások → „Ügy hozzáadása"** — több ügy egyszerre; ami már szerepel
  valamelyik kötegben, az jelölve és nem választható.

A tétel a felvételkor **pillanatképet** készít a névről, születési dátumról,
állampolgárságról és az azonosítóról. Ha később javul a dolgozó adata vagy
törlődik az ügy, a már elutalt tétel nem változik visszamenőleg — ez bizonyítja,
mi szerepelt a banki közleményben. Az előkészítés alatti kötegnél a sor bármikor
átírható kézzel.

**Az összeget felvételkor meg kell adni** a táblázatban: 26 000 vagy 47 000 Ft.

### Közlemény

A `Név ÉÉÉÉ-HH-NN AZONOSÍTÓ` alakú banki közlemény a sor adataiból áll össze,
nem szerkeszthető külön — így sosem mondhat mást, mint ami a sorban van.
96 karakter fölött pirosra vált (ennyi fér a belföldi átutalás közlemény-rovatába).

### Ellenőrzés

A felület folyamatosan jelzi, ami hiányos vagy gyanús: hiányzó adat, rossz
azonosító-formátum, nem szabályos összeg, **ugyanaz az azonosító kétszer a
kötegben**, és ami a legfontosabb — **az azonosító egy korábbi kifizetett
kötegben már szerepelt** (dupla utalás).

Ezek figyelmeztetések, nem tiltások: a PDF hiányos sorral is elkészíthető,
mert a javításhoz gyakran épp a kinyomtatott kép kell.

### Napló

Minden művelet bekerül: köteg létrehozása és törlése, tétel hozzáadása,
mezőnkénti módosítás (előtte–utána értékkel), tétel törlése, kifizetés.
A napló a **törlést is túléli** — külön, csak hozzáfűzhető listában él, nem a
törölt soron belül. A *Napló* gombbal nézhető meg kötegenként.

> Ez egy JSON az adatmappában: aki a fájlhoz fér, átírhatja. Jóhiszemű
> használat melletti visszakövetésre való, nem kriptografikus bizonyíték.

### PDF

A *PDF* gomb a munkafüzet nyomtatási képét adja vissza, A4 fekvőben, angol
nyelven (a bank és az OIF ezt látja). Több tételnél lapokra tördel, és
minden lapon megismétli a fejlécsort. A fájl a kimeneti mappába kerül
`Fee-transfers_ÉÉÉÉ-HH-NN_óópp.pdf` néven, vagy letöltésként, ha nincs
kimeneti mappa.

Ehhez **nem kell Word és nem kell külső lépés** — az app maga rajzolja.

### Adatfájl

`docgen-transfers.json` az adatmappában, ugyanazzal a mentési és
visszaállítási védelemmel, mint a nyilvántartás és az ügyek.


## PDF

Két, élesen különböző PDF van az appban, és érdemes tudni, melyik melyik.

### Sablonból generált irat — a Word készíti

Hivatalos nyomtatvány tördelését egyedül a Word ismeri. Böngészőből nem lehet
Wordöt vezérelni, ezért ez **külön lépés** marad — de már nem kell hozzá
keresgélni:

1. **Generálj** — a `.docx` fájlok a kimeneti mappába kerülnek, és melléjük
   kerül a **`PDF-keszites.vbs`** (a `tools/docx-pdf.vbs` másolata) meg egy
   `docgen-generalas.json` kísérőfájl.
2. **Kattints duplán a `PDF-keszites.vbs`-re** a kimeneti mappában — a
   `docgen-generalas.json` kísérőfájl alapján **csak a legutóbbi generálás**
   dokumentumaiból készül PDF. A mappában maradt korábbi iratokhoz nem nyúl.
3. **Dokumentumok → PDF összefűzés → Ellenőrzés** — megmutatja, hány DOCX-hez
   készült már PDF, és mi hiányzik. Innen indítható az összefűzés is.

A szkript első alkalommal még nem másolódik ki magától: az *Ellenőrzés* alatti
gombbal kell egyszer kiválasztani a `tools/docx-pdf.vbs` fájlt. Utána minden
generálás automatikusan viszi.

A konverzió a Wordöt használja, ezért a PDF **teljesen hű** az eredetihez.
Ha már fut a Word, a szkript ahhoz csatlakozik és nem zárja be a végén.

> **Kísérőfájl nélkül** (pl. ha a `tools/docx-pdf.vbs`-re ráhúzol egy mappát) a
> szkript az eredeti módján dolgozik: a mappa és almappái **minden** `.docx`
> fájlját átalakítja. Ez az önálló használat, és ott épp ez a hasznos.
>
> Mit csinálna? `cscript //Nologo tools\docx-pdf.vbs <mappa> /lista` — kiírja a
> munkalistát, és nem indítja el a Wordöt.

#### Indítás a böngészőből (nem kötelező)

Ha nem akarsz a kimeneti mappáig navigálni, a konverzió elindítható az appból is:

1. Futtasd egyszer a **`tools/telepit-protokoll.vbs`** fájlt — bejegyzi a
   `docgenpdf://` protokollt a **saját felhasználódhoz** (`HKEY_CURRENT_USER`,
   nem kell rendszergazda). Ugyanez a fájl kapcsolja ki, ha újra futtatod.
2. Kattints egyszer a kimeneti mappában a `PDF-keszites.vbs`-re — ebből tudja
   meg a szkript, melyik mappával dolgozzon.
3. Onnantól a *PDF-készítés indítása innen* gomb elindítja a konverziót.

A böngésző elsőre rákérdez, hogy megnyithatja-e — ott pipáld be a „mindig
engedélyezze" lehetőséget. Ha a céges házirend tiltja, a duplakattintásos út
változatlanul működik.

### Díjátutalási lap — az app rajzolja

Az **Ügyek → Átutalások** nézetben készülő lap nem sablonból jön: az app
közvetlenül rajzolja (pdf-lib + beágyazott Carlito betűkészlet). Nincs hozzá
Word, nincs külső lépés, egy gombnyomás. Lásd az [Átutalások](#átutalások)
szakaszt.

### Kitölthető PDF-sablon — az app tölti ki

Van nyomtatvány, ami csak PDF-ben létezik, Word-sablon nem készülhet belőle.
Ilyenkor a **PDF maga a sablon**: űrlapmezők vannak rajta, és **a mező neve a
DocGen-jelölő** — ugyanaz, amit a Word-sablonba `{{…}}` közé írnál. A DocGen a
mezők helyére írja az adatot a saját, ékezetbiztos betűjével, a mezőket pedig
eltávolítja: a kimenet kész irat, nem kitölthető űrlap.

**Sablon készítése:** a PDF Műhely *Eszközök → Szerkesztés* fülén (Űrlapmező
eszköz) kattints a cellába, és add meg a jelölőt — a mező a cellához igazodik.
Más eszköz (pl. Acrobat) is jó, és a hatóság eleve kitölthető PDF-jeinél elég a
mezőket átnevezni.

| mezőnév | mit ír a DocGen |
|---|---|
| `surname` | a jelölő értéke (bármely Word-sablonbeli jelölő: `{{mai nap}}`, `{{EH szám}}` is) |
| `{postal_code} {locality}` | több jelölő és szöveg egy mezőben; az üres darab elválasztója elmarad |
| `date_of_birth_year#2` | az érték 2. betűje — egyenetlen, betűnkénti cellákhoz |
| betűnkénti (comb) mező | betűnként egy egyenletes cella |
| jelölőnégyzet `Neme=male` | X, ha a mező értéke a megadott (mint a `{{CHECK:Neme=male}}`) |
| választógomb-csoport `Neme` | X annál a gombnál, amelyiknek az értéke egyezik |
| `mai nap_year` | a nem sémabeli dátum darabja (`_month`, `_day`; Word-sablonban is működik) |

Ha a nyomtatvány **nagybetűs kitöltést** kér („nyomtatott nagybetűkkel kell
kitölteni”), a Műhely Szerkesztés fülén kapcsold be a sablonon „A DocGen
nagybetűvel töltse ki” jelölőt (a sablon kulcsszava: `docgen-nagybetu`) — akkor
minden érték nagybetűvel kerül ki, ékezettel együtt (ő → Ő).

**Használat:** a PDF-et másold a sablonmappába — a sablonlistában **PDF**
jelvénnyel jelenik meg, és ugyanúgy választható, mint egy Word-sablon. A kész
irat alapból a dolgozó `01_Elokeszitett` mappájába kerül (aláírásra vár); ha a
nyomtatványt nem kell aláírni, a sablon helyi menüjében (jobb klikk) kapcsold be
az **Aláírás nélkül kész** jelölőt: akkor a `02_Feltoltheto`-ba megy (a jelvény:
**PDF → 02**). A jelölő böngészőnként tárolódik, mint a fájlnév-minta.

**Kész sablonok a repóban** (`pdf-sablonok/`) — a TAJ-igénylés foglalkoztatói
csomagja. A kormányhivatal tájékoztatója szerint a kérelemhez kell: a foglalkoztató
megrendelője, az igénylőlap, **a foglalkoztatott meghatalmazása**, és másolatban a
személyazonosító okmány (tartózkodási engedély / útlevél), a szálláshely igazolása
és a munkaszerződés — az utóbbiak meglévő iratok, sablon nem kell hozzájuk.

| sablon | mi | célmappa |
|---|---|---|
| `TAJ-megrendelő (NYT.52).pdf` | NEAK NYT.52; a cégadatok, a „Budapest” és a három „nem” fix | **Aláírás nélkül kész** → `02` |
| `TAJ-igénylőlap (NYT.53).pdf` | NEAK NYT.53; „első kiadás”, az igényt a cég terjeszti elő (fix); **nagybetűs** | `01` — a meghatalmazott aláírja |
| `TAJ-meghatalmazás.pdf` | saját, kétnyelvű (magyar–angol): a munkavállaló meghatalmazza a céget; két tanúval (teljes bizonyító erejű magánokirat) | `01` — a dolgozó, a cég és a tanúk aláírják |

Mindhárom sablonon a magyarországi szálláshely a *Lakóhely* rovatba kerül, a kelt
Budapest és a „mai nap”. **A meghatalmazás szövegét érdemes jogásszal átnézetni**
— nem hatósági nyomtatvány.

**`ITI-adatlap.pdf`** — adatlap az ideiglenes tartózkodásra jogosító igazolás (ITI)
kiadásához/cseréjéhez. Az eredeti nem volt meg: egy nyomtatott-szkennelt példányról
rajzoltuk újra vektorosan (Times New Roman, a szkenhez 1 pt-on belül). Kitöltve: a
kérelmező személyes adatai, az útlevél érvényessége (év/hó/nap), a szálláshely.
**Üresen marad:** a „hatóság tölti ki” doboz, a fénykép, az aláírások és az alsó
átvételi nyilatkozat a kelttel (az ITI számát és a dátumot az átadáskor írják).
Célmappa: `01` (a dolgozó aláírja, fénykép kell rá).

Amit a nyilvántartásban üres, az a hiányzó-adat panelen jelenik meg; ami a
legkisebb betűvel sem fér a mezőbe, az „(nem fér el)” jelzéssel. Mező nélküli
PDF-re a generálás egyetlen érthető hibát ad. A döntések:
[TERV-pdf-nyomtatvany.md](plans/TERV-pdf-nyomtatvany.md), 11. fejezet.

### Ha szerkeszted a `.vbs` fájlokat

UTF-16 LE kódolással, BOM-mal mentsd. A Windows Script Host különben ANSI-ként
olvassa, és minden ékezet elromlik — nemcsak az üzenetekben, hanem a PDF-ben is.
(UTF-8 BOM-mal el sem indul.) A `test/vbs-encoding.test.js` ezt ellenőrzi.

A környezet felmérésének csomagja: [`tools/pdf-proba/`](tools/pdf-proba/OLVASD-EL.md),
az eredménye: [`EREDMENY.md`](tools/pdf-proba/EREDMENY.md).

## Frissítés

```bash
node tools/kiadas.js
```

Lefuttatja a teszteket, ellenőrzi, hogy a repó önmagában is teljes, majd lépteti
a gyorsítótár-verziót. Ha bármi bukik, **megáll** — hibás kódot nem ad ki.
Utána már csak a fájlokat kell átmásolni a megosztott mappába.

A verziólépés nem formalitás: enélkül a böngésző a gyorsítótárból veszi a régi
JS-t, és a felhasználók a frissítés után is a régi kódot futtatják — ez a
fejlesztés során **háromszor** megtörtént.

Csak nézni, változtatás nélkül: `node tools/kiadas.js --csak-ellenoriz`

## Verziószámok

A verzió `fő.al` alakú, például **10.27**:

| rész | mit jelent | ki lépteti |
|---|---|---|
| fő | kiadás | `node tools/kiadas.js` |
| al | a commit sorszáma (`git rev-list --count HEAD`) | a `pre-commit` hook, minden commitnál |

Az alverziót nem tárolja semmi, a commit-számból számoljuk — így nem tud
elcsúszni, és merge-nél sincs mit ütköztetni.

A verzió három helyen látszik: a **fejlécben**, a **Beállítások** fül Verzió
kártyáján, és a repóban **git tagként** (`v10.27`), amit a `post-commit` hook
készít. A GitHub *Tags* oldala így a teljes verzió-idővonal: a felületen látott
számról egy kattintással a pontos commitra lehet jutni.

> **A használat helyén nincs teendő, és nem is kell git.** Az app egy izolált
> gépen, hálózat nélkül fut; a `js/version.js` sima statikus fájl, a program
> soha nem hív gitet. A verzió a másolt fájlokkal együtt utazik. A felületen
> ezért nincs GitHub-hivatkozás sem – az ott csak egy üres fület nyitna.

**A fejlesztői gépen** viszont egyszer be kell állítani, különben nincs
verzióléptetés (a git a configot szándékosan nem klónozza):

```bash
git config core.hooksPath tools/hooks
git config push.followTags true    # hogy a tagek is felmenjenek
```

Az állapot ellenőrzése: `node tools/verzio.js --ellenoriz`

Rebase és merge közben a hook kihagyja magát — ott minden újrajátszott commit
átírná az `index.html`-t, ami garantált ütközés.

## Frissítés a használat helyén (ZIP-ből)

Az izolált gépen nincs git és nincs hálózat, ezért a kód GitHubról letöltött
ZIP-ben érkezik (*Code → Download ZIP*). Kicsomagolni nem kell:

1. Húzd rá a letöltött ZIP-et a `tools\frissit.vbs` fájlra.
   (Vagy kattints rá duplán: magától megkeresi a legfrissebb *DocGen* ZIP-et
   a Letöltések és az Asztal mappában.)
2. A szkript megmutatja, mi változna — **utána kérdez rá**, hogy csinálja-e.

**Amit garantál:** soha nem töröl semmit. Csak azokat a fájlokat írja felül,
amelyek a ZIP-ben is szerepelnek és tényleg különböznek (bájtra hasonlít
össze). Az adatmappa, a sablonok, a kimenet és a mentések a
verziókezelésben sincsenek benne, tehát a ZIP-ben sem — ezen felül a `data`,
`Sablonok`, `Kimenet`, `Kész fájlok` és `logs` mappa külön, névre szóló
tiltás alatt áll.

Ez nem ígéret, hanem mért tulajdonság: a `test/frissit.test.js` felépít egy
hamis „céges gépet" éles adattal, ráengedi a szkriptet egy olyan ZIP-pel,
amiben szándékosan `data/` is van, és ellenőrzi, hogy az éles fájl megmaradt.
Egy „tükröző" frissítő (`robocopy /MIR`, mappa-felülmásolás) pont ezt törölné
le — a `data/backup/` mentésekkel együtt.

> **VBScript**, mert ezen a munkaállomáson a Windows Script Host bizonyítottan
> fut (`tools/pdf-proba/EREDMENY.md`), a PowerShell futtatási házirendjéről
> viszont nincs mérésünk. Rendszergazdai, kérdés nélküli futtatáshoz:
> `cscript //nologo tools\frissit.vbs <zip> /csendes`

Frissítés után a fejlécben látszik az új verziószám — ebből derül ki, hogy
tényleg megérkezett-e.

## Ha megsérül az adatfájl

Az app ilyenkor **nem indul el üresen** — kiírja, mi történt, és felajánlja a
visszaállítást.

Ez korábban másképp volt: a program összemosta a „még nincs adatfájl" és a
„van fájl, de olvashatatlan" esetet, ezért egy sérült fájl után üresen indult,
minden jelzés nélkül. A felhasználó azt látta, hogy nincs adat — és az első
módosítás felülírta a még menthető tartalmat.

A `data/backup/` mappában az utolsó 20 mentés van. A visszaállító párbeszéd
mindegyiknél kiírja, **hány személyt tartalmaz** — ez alapján lehet választani,
nem a fájlnév alapján. A lépés **visszafordítható**: a jelenlegi (akár sérült)
állapotról is mentés készül előtte.

> A böngésző tárolójával — adatmappa kiválasztása nélkül — **nincs mentés**.
> Éles adathoz mindig válassz adatmappát a Nyilvántartás fülön.

## Fejlesztés

### A felület szemrevételezése

A Node-tesztek a számításokat fedik, a megjelenítést nem. Az `index.html`
viszont üres kezdőállapotot mutat, mert adatmappát kér — ahhoz pedig
felhasználói gesztus kell. Erre való a próbalap:

```bash
# duplakattintás, vagy képernyőkép parancssorból:
chrome.exe --headless=new --disable-gpu --hide-scrollbars \
  --virtual-time-budget=6000 --window-size=1600,1000 \
  --screenshot=ki.png "file:///<teljes út>/tools/ui-proba.html"
```

Memória-háttérrel tölti fel az appot valós alakú adattal (magyar, vietnámi,
cirill, török, román nevekkel), **éles adathoz nem nyúl**. Paraméterek:
`?ugy=1` kiválaszt egy ügyet, `?nezet=atutalasok` az Átutalások nézetre vált.

Nem kell hozzá npm-függőség: a fejnélküli képernyőkép a Chrome beépített
képessége.

```bash
node test/run-all.js
```

Tizenkét tesztcsomag, 322 teszt. Böngészőt nem igényel.

| Csomag | Mit őriz |
|---|---|
| `auto-tests.js` | fájlnév-minták, naplózó API, docgen-szerkezet |
| `employee-repo.test.js` | azonosító-történet, tükrözés a mezőkbe |
| `schema.test.js` | séma mint adat, migráció, átnevezés |
| `schema-from-xlsx.test.js` | séma-javaslat új sablonból |
| `xlsx.test.js` | adatbekérő oda-vissza, lapvédelem, kiírás-időkorlát |
| `docgen-resolve.test.js` | kétnyelvű jelölők, dátum-részek, szótár, számított mezők |
| `logger.test.js` | a napló nem hagyhatja el a gépet |
| `vbs-encoding.test.js` | a `.vbs` UTF-16 LE marad |
| `cases.test.js` | határidők, kimenetelek, idővonal, láncolás, ügyszám a dokumentumra |
| `e2e.test.js` | **körbe-teszt:** táblázat → nyilvántartás → export |

### Próbaanyag

A `test/fixtures/` mappában kitalált emberekkel dolgozó próbafájlok vannak:

- **`proba-import.xlsx`** — 7 sor, mindegyik más esetet állít: kanonikus
  értékek, szinonimák (`ffi`, `Hajadon`, `Igen`), vegyes dátumalakok, lejárt
  azonosítós visszatérő, fájlon belüli duplikátum, hiányzó kötelező mező,
  kétértelmű dátum
- **`sablonok/`** — öt `.docx` próbasablon minden jelölő-fajtára

A negyedik sablon (`04-tordelt-jelolok.docx`) magyarázatra szorul: benne a
jelölők **több futamra vannak szétvágva**, ahogy a Word teszi gépelés közben
(`{{` + `Ne` + `me` + `}}`). Ez a leggyakoribb valós hiba dokumentumsablonoknál.

Az ötödik (`05-datum-reszek.docx`) a hatósági formanyomtatvány esetét állítja:
dátum három rovatban, és szótárból fordított ország/munkakör.

Újragenerálás a séma változása után:

```bash
node tools/tesztanyag-keszito.js
```

### Dokumentum-renderelés tesztje

A docxtemplater `DOMParser`-t igényel, ami Node-ban nincs — ezért a
dokumentumok tényleges kitöltése böngészőben fut. Indíts egy kiszolgálót,
nyisd meg az appot, majd a konzolba illeszd be a `test/e2e-browser.js`
tartalmát. 31 ellenőrzés fut le: számított mezők, kétnyelvű párok,
jelölőnégyzetek, tördelt jelölők, dátum-részek, szótár, hiányzó-adat napló.

Ugyanígy futtatható a `test/formanyomtatvany-check.js`, ami a valódi hatósági
űrlapot (`test/fixtures/sablonok/06-tartozkodasi-engedely-kerelem.docx`) méri:
felismeri-e a séma mind az 55 jelölőt, jó helyre kerül-e a 11 jelölőnégyzet, és
mi marad üresen adathiány miatt. A próbaszemélyek a `proba-szemelyek.json`-ból
jönnek, ami a kitöltött adatbekérő importjából állt elő.

Nincs build-lépés és nincs csomagkezelő: a `js/` fájljai közvetlenül töltődnek
be, a sorrendjük az `index.html`-ben számít. Új modul a saját rétegének végére
kerül (service → séma → modul).

```
js/services/   tárolók és fájlműveletek (employee-repo, case-repo, xlsx, docx)
js/schema/     séma, ügytípusok, export profilok – mind ADAT, nem kód
js/modules/    felület: docgen/, registry/, cases/, settings/
```

**Ami adat, azt ne kódba írd.** A mezőséma, az ügytípusok, a státuszok, a
határidők és az export profilok mind szerkeszthető adatok — ha egy eljárás
változik, azokat módosítjuk, nem a JavaScriptet.

## Tervek

- [TERV.md](plans/TERV.md) — az alapok: nyilvántartás, séma, xlsx, docgen, PDF
- [TERV-esemenyek.md](plans/TERV-esemenyek.md) — ügykövetés és státusz-betekintő
- [TERV-tesztanyag.md](plans/TERV-tesztanyag.md) — próbasablonok és körbe-teszt
- [TERV-adatbiztonsag.md](plans/TERV-adatbiztonsag.md) — sérült fájl, visszaállítás, kiadás
- [TERV-pdf-nyomtatvany.md](plans/TERV-pdf-nyomtatvany.md) — kitölthető PDF-sablonok (példa: NEAK NYT.52)
