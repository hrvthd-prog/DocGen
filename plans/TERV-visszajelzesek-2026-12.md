# Visszajelzések, 2026-12-09 — 20 kérés terve (`ux-felulvizsgalat` ág)

A felhasználó 20 fejlesztési/javítási kérése az új (D) asztali felületről. Ág: `ux-felulvizsgalat`
(a kért elemek — `#menu-pop`, `nu-tile`, `ct-todo` — csak itt vannak). A `main`-be csak a felhasználó
szavára. Mérce: minden szelet után `node test/run-all.js` zöld, és a szelet a próbakörnyezetben
(`_ux-audit/harness/proba-szerver.js`, anonim adatok) Chrome-ban is ki van próbálva.

Az „apple-design” skill ebben a környezetben nincs telepítve: a redesign a repó saját D-irányát
követi (`plans/mockup-d/D-apple.html`, `TERV-ux-d-asztali.md`, `css/tokens.css`) — ugyanazok az elvek.

## 1. Kérések → gyökérok → megoldás

Jelölés: **[ok]** = a kódban/Chrome-ban igazolt gyökérok; **[d]** = döntés, a választott út és az alternatíva.

### V1 — Kritikus: párbeszéd-lánc és visszalépés
- **R3 Új egyéni ügy nem nyílik** **[ok]**: `closeDialog()` → `dialog.close()` a `close` eseményt
  *aszinkron* küldi. A csempe kattintása bezár, majd azonnal megnyitja az ügyűrlapot; a késve érkező
  `close`-figyelő (app.js) addigra már az ÚJ ablakot látja nyitva és nem rejtettnek, ezért „natív
  zárásnak” veszi, és megnyomja az új ablak Mégse gombját. A tömeges ügy saját `dialog.ilap`-ot használ,
  ezért ott nem jön elő.
  Megoldás: a `close`-figyelő ne tegyen semmit, ha a párbeszéd közben újra nyitva van (`dialogEl.open`).
  Egy helyen javít minden `closeDialog(); showDialog(…)` láncot.
- **R8a Adatlap → Szerkesztés nem visz át** **[ok]**: ugyanez a gyökérok (`EmployeeSummary.szerkeszt`).
- **R4 Visszalépés az „Új ügy” választóra**: az egyéni űrlap Mégse-je és a tömeges lap Bezárás-a
  (rögzítés előtt) a választót nyitja újra. Rögzített köteg után a Bezárás marad a régi (a köteg a
  Tömeges ügyek listában). Az űrlap gombja ilyenkor „Vissza” feliratú.

### V2 — Gyors javítások
- **R5 Szűrőmenü kilóg** **[ok]**: 23 elem, 670 px, `max-height` nincs. A `nyitMenu` a gomb alatti vagy
  feletti nagyobb helyre teszi, és `max-height`-ot ad; a görgetősáv natívan csak akkor jelenik meg, ha
  nem fér ki (`overflow-y: auto`) — ez az „automatikus felismerés”.
- **R10 Minden ügy szűrőgombja az akta fölött** **[ok]**: az eszköztár jobb szélén ül (x≈2240, a lista
  232–572 között). A gomb a lista fejlécébe kerül, a kereső mellé.
- **R11 Tömeges ügyek: nincs szűrés**: ugyanilyen gomb a lista fejlécében: Folyamatban / Lezárva / Mind,
  és ügytípus.
- **R19 Beállítások ikon napnak látszik** **[ok]**: az `#i-gear` kör + 8 sugár. Fogaskerék-rajz
  (SF Symbols „gearshape” mintájára, ugyanazzal a vonalvastagsággal).
- **R9 Kérdőjel az azonosítóknál** **[ok]**: `validFrom || '?'` — a „?” azt jelenti, hogy nem ismert a
  kezdet. Helyette: „2024.03.01 – 2027.05.01”, „…-tól”, „…-ig”, vagy semmi. Az aktuális útlevél és
  engedély dátumai a dolgozó mezőiből jönnek, ha az azonosítónál nincsenek (`pp_issuance_date`,
  `pp_validity`, `expiration_of_rp`). A SAP-törzsszámnak nincs lejárata: csak a kezdete látszik, ha ismert.
- **R6 „Teendők az engedélyezés után” keretes doboz**: a keret helyett a többi aktacsoport mintája
  (`grp-t` cím + `group`), tagolás vonallal.
- **R20a Iratok-ablak: pipálásra a tetejére ugrik** **[ok]**: minden pipa a teljes ablaktörzset
  újrarajzolja (`rajzol()` → `innerHTML`). A pipa csak az állapotot és a gombot frissíti; ahol
  újrarajzolás kell (sablon hozzáadása), a görgetés megmarad.

### V3 — Bejelentések (R1)
- Munkaviszony-bejelentésnél (megkezdés, megszűnés) az EH nem ad iktatószámot → az ügytípus kap egy
  `noFileNumber` jelzőt. Ennél a típusnál az iktatószám hiánya nem hiány: nincs „ikt. hiányzik” a soron,
  nincs a Teendők „Azonosító hiányzik” csoportjában, nincs az „Azonosító nélkül” szűrőben; a gyors
  lépésben nincs iktatószám-mező (a teljes űrlapon opcionálisan megadható).
- A note-box szövege típusfüggő: kérelemnél a mostani; munkaviszony-bejelentésnél „Benyújtott
  bejelentés, amihez még nincs EH szám. Az EH szám a benyújtáskor keletkezik; munkaviszony-bejelentéshez
  az Enter Hungary iktatószámot nem ad.”
- Bejelentésnél nincs alakszerű döntés: a lezárás kimenetele **Tudomásul véve** vagy **Technikailag
  lezárva (törölve)** (a kérelmek öt kimenetele helyett). A záró állapot neve „Lezárva”, a sor a
  kimenetelt mutatja. A régi, „Engedélyezve” kimenetellel lezárt bejelentés „Tudomásul véve”-ként látszik.
- Hiánypótlás bejelentésnél: választható mellékágként (mint a kérelemnél: másodlagos gomb, Státusz-ablak),
  a folyamatjelzőben csak akkor látszik lépésként, ha az ügy épp abban áll.
- **[d] „Meg nem kezdés”**: nincs rá külön ügytípus. Javaslat: a „Munkaviszony megszűnésének bejelentése”
  fedi (ugyanaz az EH-űrlap); ha külön kell, egy sorral felvehető. Most nem változik.
  **Felülírva (a felhasználó döntése, 2026-12-09):** külön típus lett — `munkaviszony_meg_nem_kezdes`, `v10.177`.

### V4 — Nyilvántartási táblák (R15)
- **Túl rövid tábla** **[ok]**: a `client-picker.css` a `registry.css` UTÁN töltődik, így a
  `.cp-inline .cp-table-wrap { max-height: 58vh }` felülírja a nyilvántartás `max-height: none`-ját
  (azonos specifitás). Erősebb szelektor → a tábla kitölti az ablakot.
- **Oszlop áthelyezése** **[ok]**: nincs ilyen funkció; az oszlopválasztó „Alkalmaz”-a ráadásul mindig a
  séma sorrendjére állítja vissza. Megoldás: fejléc fogd-és-vidd (natív drag & drop a `th`-n), a
  választó megtartja a sorrendet, az új oszlop a végére kerül; mentődik (nézetenként, fiókonként).
- **„Új adattípus-szűrő”**: a fejléc-szűrők működnek, de csak a látható oszlopokon, és az oszlopválasztó
  el van rejtve a „…” menüben. A fejléc végén „+” gomb: oszlop hozzáadása → utána szűrhető.

### V5 — Átutalás és generálás
- **R12 „N sor ellenőrzendő” elrejthető**: a figyelmeztetés soronként nyugtázható („Rendben”), és egy
  gombbal mind. A nyugta a sorban tárolódik a figyelmeztetés szövegével: ha a sor hibája megváltozik
  (pl. új hiba), újra megjelenik. A még kiadás előtti dolgozó SAP-hiánya így egyszer nyugtázva eltűnik.
- **R20b A hosszabbítási adat csak ott kötelező, ahol a sablon használja**: a kijelölt sablonok
  szövegében (DOCX: a `w:t` szövegek összefűzve, így a tördelt jelölő is látszik) keresi a három mező
  jelölőjét (és a belőlük számított mezőkét). Ha egyik kijelölt sablon sem használja, a panel nem
  kötelező (és összecsukva jelenik meg); ha csak a bért használja, csak a bér kell.
  PDF-sablonnál a mezőnév-hozzárendelés dönt (pdf-chain).

### V6 — Összesítők (R2, R14, R17)
- **Kijelölés kapcsolóként**: a Teendők, a Hosszabbítások és az Ügyállás listáján a sorra kattintás
  kijelöl, ugyanarra újra kattintva (vagy Esc) a kijelölés megszűnik. Nincs automatikus első sor.
- **Kijelölés nélkül összesítő az akta helyén** (közös, könnyű építőelemek: KPI-csempe, vízszintes
  oszlopsor, napi oszlopdiagram; CSS-sel, könyvtár nélkül):
  - *Teendők:* dátum és óra (percenként frissül); KPI: folyamatban lévő ügyek, mai teendő (lejárt + ma
    lejáró), 7 napon belül lejár, a hatóság csúszik; teendők csoportonként (kattintásra a lista oda
    görget); határidők a következő 14 napban (napi oszlopok); nyitott ügyek állapot szerint.
  - *Hosszabbítások:* KPI: döntésre vár, lejárt engedély, 45 napon belül, döntések ebben a körben
    (hosszabbít / nem); sávonkénti eloszlás időrendben (sávszínekkel); HR-nek: K2-nként váró döntések.
  - *Ügyállás (vezető):* csak a nézet öt adatából: dolgozóim, folyamatban, határidő 14 napon belül,
    lezárva 30 napon belül (kimenetel szerint); ügyek állás szerint; a legközelebbi határidők.
- **R14 további**: a sávok vizuálisan elkülönülnek (színes sávjelölő a csoportfejlécen és a soron,
  térköz a csoportok között); kereső a lista tetején (név, K2, lejárat).

### V7 — Ügytípusok az oldalsávban (R16) [d]
- **[ok]** a feliratok 255–265 px szélesek, a sáv 212 px.
- Javaslat (ezt valósítom meg): két címsor, „Kérelmek” és „Bejelentések”, rövid nevekkel (Kiadás,
  Hosszabbítás, Letelepedés; Szálláshely, Munkaviszony kezdete, Munkaviszony vége, Adatváltozás). A
  célt kérő típusok (Kiadás, Hosszabbítás) kinyithatók: alattuk az engedélytípusok (Vendégmunkás,
  Nemzeti Kártya, EU Kék Kártya, Foglalkoztatási, Családi, „típus nélkül”), csak a ténylegesen
  előfordulók, darabszámmal. A cél kiválasztása a Minden ügy listát típus + cél szerint szűri.
  A teljes név a tooltipben és a lista fejlécében marad. Biztonsági háló: kipontozás (`…`).
- Alternatíva: cél szerinti első szint (Vendégmunkás ▸ Kiadás/Hosszabbítás) — elvetve, mert a
  bejelentéseknél nincs cél, és a felhasználó a típuson belül akar tovább bontani.

### V8 — Dolgozói adatlap és szerkesztő (R7, R8b)
- Adatlap: egységes térköz-ritmus (8 px-es rács), csoportosított „inset” kártyák egyforma belső
  margóval, a kártyák közti és az Ügyek kártya előtti térköz azonos; fejléc (monogram, név, tények,
  címkék), csempék egy sorban; címkeoszlop fix szélességgel; az Ügyek kártya sorai kattinthatók.
- Szerkesztő: ugyanaz a kártyás tagolás, mezőcímkék a mező fölött, két hasáb széles ablakban;
  azonosítók táblázatos sora a fenti R9-cel; a mentés/mégse a láblécben marad.

### V9 — Iratok (R18)
- A funkciók maradnak (dolgozók, sablonok, csoportszűrő, kimenet, generálás, hiánynapló); a felület a
  D-irány elemeit kapja: lista + akta tagolás, `grp-t`/`group` csoportok, eszköztárgombok, a régi
  kártyás/színes blokkok helyett. Részletes leltár a szelet elején.

### V10 — Generált fájlok közvetlen megnyitása (R13) [d]
- Böngészőből a helyi fájl nem nyitható meg „alapértelmezett alkalmazással” (nincs ilyen API, és a
  mappaválasztó API abszolút utat sem ad). Ami működik:
  - **PDF** (pl. Átutalások): új lapon, a Chrome PDF-nézőjében — megbízható.
  - **DOCX**: a Word saját protokollja (`ms-word:ofe|u|file:///…`) az EREDETI fájlt nyitja szerkesztésre;
    ehhez egyszer meg kell adni a `09_OIF_kerelmek` mappa helyét ezen a gépen (Beállítások). Ha nincs
    megadva vagy nem működik: letöltés másolatként (a Chrome „mindig nyissa meg” beállításával egy
    kattintás).
- Hol: a generálás eredménysorai (Iratok, Iratok-ablak), az akta „kész” iratai, az Átutalások PDF-je.
- A DOCX-út a céges gépen ellenőrizendő (Word-verzió, a Chrome protokoll-kérdése) → SESSIONS „Nyitott”.

## 2. Ellenőrzés
- Node: `node test/run-all.js` minden szelet után; tisztán logikai részhez (pl. bejelentés-kimenetel,
  `noFileNumber`, oszlopsorrend) új teszt.
- Böngésző: `_ux-audit/harness/proba-szerver.js` + `/__proba/reset.html` (minden adattípus, sablonok);
  Chrome-ban (Claude in Chrome) a viselkedés, headless képernyőképek a céges ablakméretekben
  (1536×729, 1280×585, 1093×479).
- Ami csak a céges gépen dönthető el (R13 DOCX, mappaengedélyek), az a SESSIONS „Nyitott” pontjába.

## 3. Sorrend
V1 → V2 → V3 → V4 → V5 → V6 → V7 → V8 → V9 → V10; szeletenként egy commit (verzióval), push az ágra.
