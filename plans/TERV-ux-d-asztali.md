# D irány — DocGen asztali alkalmazásként (apple-design) — terv

**Állapot:** az irány elfogadva 2026-12-02-án („nagyon jó az irány”). Feltétel a felhasználótól:
**minden mostani funkció működjön**, és **ahol lehet, kevesebb kattintás** legyen.
Mockup: **[mockup-e/E-asztali.html](mockup-e/E-asztali.html) — a referencia** (a teljes funkciókör, 3 szerepkör,
kattintásszámláló a fiókmenüben); az irányt a [mockup-d/D-apple.html](mockup-d/D-apple.html) mutatta be. Előzmény:
[TERV-ux-felulvizsgalat.md](TERV-ux-felulvizsgalat.md) — a tokenek, a jogkezelés (A2a), a natív
`<dialog>` (A2b), az állapotsor (A2d), a CSP és a mikroszöveg-szótár (A5e) **marad**; ez a terv a
**keretet és az elrendezést** cseréli. A C mockup ([mockup-c/](mockup-c/)) elvetett köztes lépés.

## 1. Elvek

1. **Előbb a keret, aztán a belsők.** Az első szelet az új keretbe (oldalsáv + eszköztár) a mostani
   modulokat **változatlanul** költözteti át. Így egyetlen funkció sem esik ki; utána modulonként
   cseréljük a belsőt, mindegyik után zöld tesztekkel.
2. **A jog nem változik.** Minden oldalsáv-elem, gomb és lap ugyanazon a `can()` kapun áll, mint ma.
   Szintnévre nincs hivatkozás.
3. **Kattintás helyett alapértelmezés + visszavonás.** Ahol ma egy megerősítő ablak csak a mai
   dátumot és a „következő” állapotot kérdezi, ott a gomb azonnal rögzít, és a HUD-ban **Visszavonás**
   van (a TERV-ux-felulvizsgalat 3.3 listája szerint). Veszélyes műveletnél marad a megerősítés.
4. **A kontextus előtölt.** Ami ki van jelölve (ügy, dolgozó), az kerül a lapba; üres mező csak ott
   van, ahol tényleg nincs kontextus (az 1.3/5. szabály továbbra is: nincs ABC-első dolgozó).
5. **Platform-elemek, nincs függőség:** `<dialog>`, popover, `:has()`, `backdrop-filter`
   (`prefers-reduced-transparency` alatt tömör), a mockup `Spring` segédje (~25 sor). CSP: nincs inline
   eseménykezelő (a mockup `onsubmit`-je az appban `addEventListener` lesz).

## 2. Funkció-leltár → új hely

Forrás: `_ux-audit/leltar-*.md` (v10.120-as állapot) + az A-szeletek változásai (9. fejezet a
felülvizsgálati tervben). **Minden sor szelet-elfogadási pont:** a szelet akkor kész, ha a sor
funkciója az új helyen működik.

| Mai hely | Funkció | Új hely (D) | Szelet |
|---|---|---|---|
| Fejléc | logó, fülsor, verzió, csengő, mentés-jelzés, fiókmenü (Megnézem úgy…, Kilépés) | oldalsáv: név fent; csengő + fiók + „Mentve” az oldalsáv alján; verzió a fiókmenüben | D1 |
| Fejléc alatti sávok | próba mód, „Megnézem úgy” lila sáv, hibasáv | a fő terület tetején, az eszköztár alatt (egy komponens) | D1 |
| Fülek (6) | Dokumentumok, Nyilvántartás, Ügyek, Beállítások, Ügyállás, Hosszabbítások | oldalsáv-szakaszok: **Munka** (Teendők, Minden ügy, Tömeges ügyek, Átutalások, Hosszabbítások), **Nyilvántartás** (Aktív dolgozók, Lejáró engedélyek, Kilépettek), **Ügytípusok** (szűrt listák), **Iratok** (szakértői Dokumentumok, `ui.expert`), **Ügyállás** (csak akinek van), Beállítások (alul) | D1 |
| Alt+szám | fülváltás | oldalsáv-elemek sorrendje szerint; + `/` keresés, Ctrl+I Iratok, Ctrl+\ oldalsáv | D1 |
| Ügyek / Teendők | csoportosított teendő-blokkok (Most / Később / Tájékoztató, ütköző számok, K2-teendő, indítható, nincs ügye, csúszó hatóság, benyújtási ablak, azonosító hiányzik, határidő nélkül, vezető nélkül) | **Teendők** lista határidő-csoportokkal; a nem ügyhöz kötött blokkok („nincs még ügye”, „vezető nélkül”, „ütköző számok”) a lista végén saját csoportként, soronként egy művelettel | D3 |
| Ügyek / Ügyek | kereső, szűrők (nyitott/lejárt/sürgős/azonosító nélkül/lezárt/mind/állapotok), Tömeges kapcsoló, Ügytípus, Típus pótlása, táblázat, Új ügy, Iratok a kijelöltekhez, `N ügy` | **Minden ügy** lista + akta; a szűrők az eszköztár „Szűrő” menüjében és az oldalsáv szűrt listáiban; Típus pótlása a Szűrő menüben; Iratok a kijelöltekhez = Ctrl+I a kijelöléssel | D3 |
| Ügyek / Tömeges ügyek | kötegtábla, Új tömeges ügy, Kijelöltek törlése; a tömeges oldal 5 lépése | **Tömeges ügyek** oldalsáv-elem; a listában a köteg egy sor; az akta a köteg dolgozóival; az 5 lépés lapként | D3 |
| Ügyek / Dolgozók | kereső, lejárat, hátralévő idő, meghosszabbítás → új ügy | megszűnik mint nézet: **Lejáró engedélyek** (Nyilvántartás) sora → „Új ügy…” előtöltve | D3, D6 |
| Ügyek / Átutalások | kötegek sáv, köteg részletei, összeg, PDF, kifizetettnek jelölés, hibapanel | **Átutalások** oldalsáv-elem (kapu: `transfers.use`); lista (kötegek) + akta (köteg) | D3 |
| Ügy részletező | Vissza, lépkedés, Idővonal / Enter Hungary fül, Adatok szerkesztése, Státusz rögzítése, Iratok elkészítése, Díj a kötegbe, Ügy törlése, Esc | **akta** a lista mellett: lépéssáv, fő gomb (következő lépés), Iratok…, „…” menü (Adatok szerkesztése, Enter Hungary, Díj a kötegbe, Ügy törlése); Idővonal = Előzmények csoport; Enter Hungary = az akta szakasza vagy fókusz-lap (F2 marad) | D3 |
| EH panel | másolás-út Tab-bal, F2 szerkesztés, fókusz nézet | változatlan logika, lapként nyílik az aktából | D3 |
| Ablakok (Ügyek) | Új ügy-választó, Ügy adatai, Státusz rögzítése, Bejegyzés javítása, SAP-táblázat, Engedélytípus pótlása, Ügytípus-sablonok, Összesítő, törlések | mind `<dialog>` lapként (a `showDialog` hívási felülete marad); a Státusz rögzítése csak ott nyílik, ahol adat kell (lezárás kimenetele, EH szám, hiánypótlás határideje) | D2, D3 |
| Hosszabbítások | Döntésre vár (sávok, tábla), Döntés… ablak (rádió, indoklás, forrás, HRBP a K2 nevében), Jegyzet, Előzmény, Döntések (korábbi körök), Adatminőség, Teljes napló, Összesítő + csengő, sávhatárok | **Hosszabbítások** lista (sáv = csoportfejléc) + akta benne a döntéssel (kapcsoló, indoklás — kötelező, ha az ügy fut —, forrás, HRBP-sáv); eszköztár-szegmens: Döntésre vár / Döntések / Adatminőség / Napló | D4 |
| Dokumentumok (egyszerű) | Kinek? (név + Enter, Több dolgozó…, Kivétel), Milyen iratot? (kereső, előjelölés ügytípus szerint), Iratok elkészítése, hiányzik-sor | **Iratok-lap** (Ctrl+I, bárhonnan): a `js/modules/docgen/egyszeru.js` logikája és ugyanaz a `runGenerate` | D5 |
| Dokumentumok (szakértő) | sablonmappa, csoportok, kimenet, Mai nap, PDF összefűzés, hiányzó adatok naplója, mappa-engedélyek visszakérése | **Iratok** oldalsáv-elem `ui.expert`-tel: a mai szakértői nézet a fő területen, az új keretben; a lapon „Beállítások…” link ide | D1 (költözik), D5 (lap) |
| Nyilvántartás | adatok helye, állapot-kivonat, számlálók; kereső, Kilépettek is, Új munkavállaló; import/export (5 gomb); táblázat (Oszlopok, Nézetek, Csak kijelölt, Szűrők törlése); műveleti sáv (Adatlap, Előzmények, Szerkesztés, Tömeges szerkesztés, Kilépettnek jelölés, Nem hosszabbítjuk, Közvetlen vezető, Excel, Végleges törlés, Kijelölés törlése); adatlap, űrlap, ablakok | **Aktív dolgozók / Lejáró engedélyek / Kilépettek**: sávos tábla, eszköztárban kereső + Új + „…” (import/export, Oszlopok és nézetek, Legutóbbi változások); a kijelölés-műveletek az eszköztárban kijelöléskor; **egy kattintás a soron = jobb oldali adatlap** (inspector), mezőre kattintva szerkeszt; adatok helye + kivonat → Beállítások › Adatmappa | D6 |
| Ügyállás (vezető) | 8 oszlopos tábla, Részletek, Xlsx, Nyomtatás, helyettesítés | **Ügyállás** oldalsáv-elem: lista + akta (az ügy idővonala azonnal, „Részletek” kattintás nélkül); Xlsx, Nyomtatás az eszköztárban; helyettesítés a fiókmenüben | D7 |
| Beállítások | 9 kártya egy oszlopban: Szintek és jogok, Fiókok, Vezetők, Jogosultsági napló, Adatmezők, Szótár, EH-elérhetőség, Sávhatárok, Verzió | rendszerbeállítás-szerű: bal szakaszlista, jobb csoportosított sorok; Enter küld (Új fiók); a jogrács marad rácsnak | D8 |
| Közös | toast (197 hívás), `showDialog` (63 ablak), Esc = Mégse, mentetlen-kérdés, kilépés 15 perc után, hibajelentés | HUD (a `toast()` felülete változatlan), lap-stílusú `<dialog>` a nyitó gombból kinövő mozgással (a `showDialog` felülete változatlan) | D2 |

## 3. Kattintások: most → cél

„Most” = a leltár mérése, az A-szeletek javításaival frissítve, ahol ismert. Gépelés nélkül.

| Munkafolyamat | Most | Cél | Hogyan |
|---|---|---|---|
| Lejáró engedélyek megtalálása | 4–5 | **1** | oldalsáv: Lejáró engedélyek |
| Teendők megnyitása | 2 (fül + nézet) | **1** (belépéskor 0, ha az az első elem) | oldalsáv; az első látható elem nyílik |
| Ügy státuszának léptetése | 3 (+2 engedélyezéskor) | **2** (+1 engedélyezéskor) | sor → fő gomb „Beadva rögzítése” azonnal, Visszavonással; ahol adat kell, az akta mezőt kér a gomb fölött; az engedélyezés két ablaka egy lappá |
| Egy ügy hiányzó iratai | 3 | **2** | sor → „N hiányzó elkészítése” az aktában (a lap kihagyható, mert a sablonok az ügytípusból ismertek) |
| Irat egy dolgozónak | 2 + gépelés (A3 óta) | **2 + gépelés** bárhonnan | Ctrl+I vagy „Iratok” → név + Enter → Elkészítés (eddig csak a Dokumentumok fülről) |
| Irat kijelölt dolgozóknak (Nyilvántartásból) | ~5 (fülváltás, újraválasztás) | **3** | sorok → Iratok (N) → Elkészítés |
| Új egyedi ügy | 5 (Dolgozók nézet) / 8–10 (Ügyek) | **3** | dolgozó kijelölve (Lejáró engedélyek vagy ugrás-keresés) → „Új ügy…” (ügytípus a lejáratból előjelölve) → Megnyitás |
| K2-döntés | 5 (4 gesztus) | **2–3** | Hosszabbítások → (az első sor már nyitva) → kapcsoló (alap: Igen) → Rögzítés; utána a következő dolgozó jön |
| Mező javítása egy dolgozónál | ≈4 | **2** | sor → adatlap (inspector) → mező → Enter |
| Díj a kötegbe → köteg | 8 | **6** | „Díj a kötegbe” után a HUD-ban „Megnyitás” → Átutalások a köteggel |
| Vezető: saját dolgozó ügyének részletei | 2 | **1** | lista + akta: a sor kattintása elég |
| Új fiók (admin) | 5–6 | **4** | Beállítások › Fiókok közvetlenül; Enter küld |
| EH-elérhetőség átírása (ügyintéző) | 4 | **3** | Beállítások › EH a szakaszlistában, Enter ment |

## 4. Szeletek

Minden szelet: `node test/run-all.js` zöld; `node tools/ui-kepek.js` előtte/utána; a 2. fejezet
érintett sorai egyenként kipipálva; egy commit szeletenként (vagy részenként), a SESSIONS.md-ben.

| # | Szelet | Elfogadás |
|---|---|---|
| **D1** | **Keret.** Oldalsáv (szakaszok, számlálók, mély linkek a meglévő nézetállapotokra), egybefüggő eszköztár (cím + alcím + a modul gombjai), sávok, csengő/fiók/mentés az oldalsáv alján, keskeny ablakban lebegő oldalsáv, billentyűk. A `switchTab` marad, a fülsor megszűnik. | mind a 8 nézet (admin szakértő/egyszerű, ügyintéző, HRBP, vezető, saját szint, próba, Megnézem úgy) a régi funkciókat eléri; `keret.test.js`, `roles.test.js` frissítve; 911 px-en nincs vízszintes görgetés |
| **D2** | **Közös elemek.** HUD (a `toast()` mögé), lap-stílus és nyitó gombból kinövő mozgás a `showDialog`-hoz, `Spring` segéd, menük, csoportosított sorok (`group`/`kv`), `prefers-reduced-*`. | a 197 toast-hívás és a 63 ablak átírás nélkül megy; Esc, mentetlen-kérdés, fókusz-visszaadás változatlan |
| **D3** | **Ügyek.** Lista + akta (Teendők, Minden ügy, ügytípus-listák, Tömeges, Átutalások), fő gomb a következő lépéssel, Visszavonás, akta-menü, EH lapként. | a 2. fejezet Ügyek-sorai; a 3. fejezet státusz-, irat-, új ügy-, átutalás-sorai mérve; `cases*.test.js` zöld |
| **D4** | **Hosszabbítások.** Lista sávokkal + döntés az aktában, következőre lépés, Döntések / Adatminőség / Napló szegmens. | K2, HRBP (K2 nevében), vezető (saját) próbával; `hosszabbitas.test.js` zöld |
| **D5** | **Iratok-lap.** Az egyszerű nézet lapként, kontextusból előtöltve, bárhonnan; a szakértői Dokumentumok az „Iratok” oldalsáv-elemen. | `docgen-egyszeru.test.js` zöld; e2e generálás a böngészős próbán; CSP alatt `file://` |
| **D6** | **Nyilvántartás.** Sávos tábla, kijelölés-eszköztár, inspector-adatlap, mezőre kattintó szerkesztés; Lejáró engedélyek / Kilépettek nézet. | import/export, tömeges szerkesztés, végleges törlés (megerősítéssel), közvetlen vezető, előzmények működik; `employee-repo`, `xlsx` tesztek zöldek |
| **D7** | **Ügyállás** lista + akta, helyettesítés a fiókmenüben. | vezető és „Megnézem úgy” próba; nincs szivárgás (A2a) |
| **D8** | **Beállítások** szakaszlistával. | minden kártya funkciója elérhető; jogrács-mentés, Új fiók Enterrel |

## 5. Kockázatok

- **Méret:** ~15 500 sor JS; a `docgen.js` (2477 sor) szakértői nézetét nem írjuk át (7. fejezet a
  felülvizsgálati tervben), csak az új keretbe kerül.
- **`backdrop-filter` a céges gépen:** ha lassú, a `prefers-reduced-transparency` ágat tesszük
  alapértelmezetté (tömör felületek, a kinézet ugyanaz marad).
- **Böngészőverzió:** popover, `@starting-style`, `transition-behavior: allow-discrete` → Chromium 117+;
  a céges Chrome/Edge verzióját a D1 előtt ellenőrizni kell (felülvizsgálati terv 4.2.5).
- **A „gomb azonnal rögzít” viselkedésváltozás:** a felhasználók megszokták a Státusz-ablakot. A
  HUD Visszavonása 8 s-ig él, és a D4 próbán (3 felhasználó) külön kérdés.
- **A DOM-azonosítókra épülő tesztek és a `_ux-audit/harness` szkriptjei** a D1-ben eltörnek; a
  keret-szeletben frissülnek.
