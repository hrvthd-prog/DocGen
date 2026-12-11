# DocGen — rövid útmutató

*Az egyszerű nézethez: ügyintézőknek, HR-eseknek és vezetőknek. A képeken
kitalált adatok vannak. A fejlesztői leírás a `README.md`.*

## 1. Belépés

![Belépés](utmutato/01-belepes.webp)

1. Indításkor a böngésző engedélyt kér a közös adatmappához: **Hozzáférés
   megadása**, majd a böngésző ablakában **Engedélyezés**. Ezt minden
   indításkor újra kéri — ez a böngésző szabálya, nem hiba.
2. Az ezen a gépen utoljára használt fiók elöl áll és ki van jelölve: írd be
   a PIN-kódodat, és nyomj **Entert**. Más fiókhoz kattints a nevére.

**15 perc tétlenség után** a program kilép (közös irodában nyitva hagyott
gépre). Előtte minden módosítást elment.

A jobb felső sarokban a **neved** alatt van a **Kilépés**. A **csengő**
jelzi az új értesítéseket (hosszabbítási döntések).

## 2. Iratok egy dolgozónak — Dokumentumok

![Dokumentumok: három lépés és a művelet-sáv](utmutato/02-dokumentumok.webp)

1. **Kinek?** — Írd be a dolgozó nevét vagy törzsszámát, és nyomj
   **Entert**. Több dolgozóhoz: **Több dolgozó kiválasztása…** Rossz nevet a
   sor végén a **Kivétel** vesz ki.
2. **Milyen iratot?** — Jelöld be a sablont. Ha a dolgozónak van nyitott
   ügye, az ügytípushoz beállított iratok már be vannak jelölve.
3. **Hova és milyen dátummal?** — Az irat a dolgozó mappájába kerül, a mai
   dátummal. Más dátumhoz: **Másik dátum**.

Alul mindig látszik, mi készül („2 irat: 1 dolgozó × 2 sablon”), és az
**Iratok elkészítése** gomb. Ha valami hiányzik, a gomb melletti sor megmondja,
mi („Hiányzik: legalább egy sablon.”), és a gomb odaviszi a hiányzó lépéshez.

Ha a program nem tudja, melyik mappa a dolgozóé, megkérdezi. Ha nem tudod,
nyomj **Esc**-et: ez az irat kimarad, a többi elkészül.

## 3. A napi teendők — Ügyek

![Ügyek: Teendők](utmutato/03-teendok.webp)

A **Teendők** nézet sürgősség szerint sorol: **Most** (lejárt vagy ezen a
héten jár le), **Később**, **Tájékoztató**. A sorra kattintva megnyílik az
ügy. A részletezőben egy kiemelt gomb van: a következő lépés (**Státusz
rögzítése**). A ritka műveletek a **…** menüben vannak.

A felső sorban lévő számok (nyitott, lejárt, sürgős) a listát szűrik.

## 4. Lejáró engedélyek — Nyilvántartás

![Nyilvántartás: Lejár 90 napon belül](utmutato/04-nyilvantartas-lejarok.webp)

Jelöld be a **Lejár 90 napon belül** szűrőt: a listában csak azok maradnak,
akiknek az engedélye 90 napon belül lejár vagy már lejárt. A **A lista
letöltése (Excel)** pontosan ezt a szűrt listát menti.

Az adatlapon a szürke, „(csak olvasható)” mezőket az ügyintéző tölti. A HR a
**Csak HR tölti** szakaszt szerkesztheti.

## 5. Vezetőknek: döntés a hosszabbításról

![Hosszabbítások a vezető nézetében](utmutato/05-hosszabbitasok-vezeto.webp)

1. **Hosszabbítások** fül (vagy **Alt+2**).
2. Kattints duplán a dolgozó sorára (vagy jelöld ki, és **Döntés…**).
3. Válaszd ki a döntést, és **Rögzítés**.

A **Sáv** oszlop mondja meg, mennyi idő van még („Döntés esedékes”,
„Utolsó lehetőség”…). A döntés naplózva van, és később módosítható.
Az **Ügyállás** fülön a dolgozóid ügyeinek állását látod.

## 6. Ha valami nem sikerül

- **A hibaüzenet nem tűnik el magától.** A bal alsó sarokban marad, amíg be
  nem zárod (×). Mellette **Hibajelentés mentése**: egy szövegfájl, amit
  elküldhetsz a legfőbb adminnak.
- **„A mentés nem sikerült”** a fejlécben: a közös fájlt közben más is
  módosította. A módosításod még a képernyőn van. Töltsd újra az oldalt
  (F5), és írd be újra.
- **Egy ablak bezárása:** Esc vagy **Mégse**. Ha már gépeltél benne, előbb
  rákérdez, hogy elveted-e.
- **Visszavonás:** egyes műveletek után (pl. jog elvétele) a bal alsó üzenetben
  10 másodpercig ott a **Visszavonás**.

## 7. Keresés mindenben (Ctrl+K)

A jobb felső sarokban, minden nézetben ugyanott ott a **Keresés mindenben** mező
(vagy **Ctrl+K**). Írd be egy dolgozó nevét (ékezet és sorrend nélkül is jó:
„thi nguyen”), törzsszámát, útlevélszámát, vagy egy ügy EH számát vagy
iktatószámát.

- A dolgozó alatt külön sorban ott a **futó ügye** és a döntésre váró
  **hosszabbítás**. A nyilakkal lépsz, az **Enter** megnyitja: a dolgozó sora az
  adatlapot, az ügy sora az ügyet.
- Az **adatlapon** egy helyen: az engedély és az útlevél lejárata, a futó ügyek,
  a hosszabbítás állapota (K2), az utolsó változások, és az **Iratok…**, **Új
  ügy…** gomb. Ha az engedély 90 napon belül lejár, és még nincs ügye, a gomb
  **Hosszabbítás indítása…**.
- Üres mezőnél a **legutóbb keresett** dolgozók és ügyek jönnek.
- A vezető a saját dolgozóit találja meg; a találat az Ügyállást nyitja.
- Ugrás után a **‹** gomb (vagy **Alt+←**) visz vissza oda, ahol voltál.

A listák fölötti **Szűrés** mező csak az adott listát szűri (**/** billentyű).

## Billentyűk

A teljes lista a programban: **?** billentyű, vagy a fiókmenü
**Billentyűparancsok** pontja.

| Billentyű | Mit tesz |
|---|---|
| Ctrl+K | keresés mindenben: dolgozó, ügy, EH szám |
| / | a lista szűrője |
| Alt+← | vissza az előző helyre |
| ? | a billentyűparancsok listája |
| Alt+1 … Alt+6 | a fülsor első … hatodik füle (ahogy látod) |
| Enter | a Kinek? mezőben: a dolgozó hozzáadása; a PIN-mezőben: belépés |
| Esc | ablak bezárása (Mégse) |
| Tab / Shift+Tab | lépés a gombok és mezők között |
