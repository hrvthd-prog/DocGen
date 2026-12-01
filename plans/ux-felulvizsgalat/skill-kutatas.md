> **Melléklet a [TERV-ux-felulvizsgalat.md](../TERV-ux-felulvizsgalat.md)-hez** (2026-12-01, `v10.121`). Részletes leltár, amelyet
> egy segéd-ügynök (sonnet) készített a kód **olvasásával**; a fájl:sor hivatkozások a v10.120-as kódra
> vonatkoznak. A „?”-lel jelölt pontok nem ellenőrzöttek. A tervbe emelt fő állításokat a fő session
> böngészőben is igazolta — azok a terv 4. fejezetében „igazolva” jelzést kapnak. Ez nem terv, hanem bizonyítékgyűjtemény.

# Claude Code „anti-slop" frontend-skillek – kutatás (2026-12-01)

Módszer: GitHub API (licenc, csillag, `pushed_at`), nyers fájlok és a hivatalos oldalak olvasása WebFetch-csel. Semmi nem lett telepítve vagy klónozva. Megjegyzések:
- A „utolsó commit" oszlop a GitHub `pushed_at` mezője (az utolsó push ideje, nem feltétlenül az utolsó commit dátuma a főágon).
- A WebFetch egy kis modellen futtat összefoglalást, nem ad nyers fájlt. Az idézőjeles szabályok így „közel szó szerintiek", nem garantáltan karakterre pontosak. Az Anthropic `frontend-design` és a Vercel szabályai saját szavas összefoglalóként jöttek vissza, ezeket parafrázisnak kell tekinteni.
- Az Impeccable fő SKILL.src.md-jét a fetch-modell prompt-injekciónak minősítette, ezért onnan csak szerkezeti összefoglalót kaptam. A tiltások a `reference/` fájlokból valók (craft-floor, mode-operate, typeset, audit).
- Az Impeccable detektorának 62 szabályát nem sikerült kilistázni (az oldal nem sorolja fel, a `--list-rules` futtatását nem tettem, mert nem telepítek). Csak a hivatalos oldalon név szerint említett szabályok szerepelnek.

## Összefoglaló táblázat

| skill | URL | licenc | fajta | illeszkedés 1–5 | ajánlás |
|---|---|---|---|---|---|
| impeccable | https://github.com/pbakaus/impeccable (oldal: https://impeccable.style) | Apache-2.0 (+NOTICE.md) | md + kód (npm CLI, Rust/Bun motor, böngészős overlay, 62 szabályos detektor) | 3 (a `reference/` md-k 4, a telepítő/futtatható rész 1) | csak mércének (a markdown `craft-floor`, `mode-operate`, `typeset`, `audit` kézzel kimásolva: telepíthető, a CLI nem) |
| taste-skill | https://github.com/Leonxlnx/taste-skill | MIT | md + sok kód (Node 22 + Chrome kapu, JS/CSS asset-ek) | 1 | ne (csak mércének a „Never" lista) |
| web-interface-guidelines (Vercel) | https://github.com/vercel-labs/web-interface-guidelines + skill: https://github.com/vercel-labs/agent-skills (web-design-guidelines) | MIT | md (a skill futásidőben tölti le a szabályokat) | 4 | csak mércének (a szabályfájl tartalmát másoljuk be, a futásidejű letöltés nélkül) |
| emil-design-eng (Emil Kowalski) | https://github.com/emilkowalski/skills (+ https://emilkowal.ski/skill) | MIT | csak md | 3 (mozgás és állapotok: jó, a React/Motion példák nem) | telepítsük vagy mércének (mozgás-szakasz) |
| ui-ux-pro-max | https://github.com/nextlevelbuilder/ui-ux-pro-max-skill (oldal: https://uupm.cc) | MIT | md + Python (`scripts/search.py`, adatbázis) | 2 | ne (csak a rövid szabálylista mércének) |
| frontend-design (Anthropic) | https://github.com/anthropics/skills/tree/main/skills/frontend-design | Apache-2.0 (a skill LICENSE.txt-je; a repó gyökerén nincs licenc-metaadat) | csak md | 3 | már telepítve, összevetéshez |

Telepítési ajánlás: **nem ajánlok teljes skill-telepítést a docgen repóba.** Mérceként a `craft-floor.md` + `mode-operate.md` + `typeset.md` (impeccable), a Vercel `command.md` és az Emil-féle mozgásszabályok elegendők, ezeket a fenti „Összevont tiltólista" tartalmazza. Ha mégis skill kell: az `emilkowalski/skills` (csak md, MIT) a legkockázatmentesebb, utána a kézzel kimásolt impeccable `reference/*.md` (Apache-2.0, a NOTICE.md-t is át kell vinni).

---

## 1. impeccable (Paul Bakaus)

- **Forrás:** https://github.com/pbakaus/impeccable, oldal: https://impeccable.style. Szerző: Paul Bakaus. Licenc: Apache-2.0 (LICENSE + NOTICE.md; a README szerint Anthropic frontend-design skilljéből indult). Csillag ~120k (120 282), fork ~7,2k. `pushed_at`: 2026-12-01 (aktív). 4143 commit.
- **Fajta:** markdown + sok futtatható kód. Fő skillfájl: `skill/SKILL.src.md` (13,7 KB, sablon `{{scripts_path}}`, `{{command_prefix}}` helyőrzőkkel), 45 fájl a `skill/reference/`-ben (pl. `craft-floor.md` 7 KB, `critique.md` 32 KB, `new-work.md` 36 KB, `live.md` 42 KB, `audit.md` 12 KB, `typeset.md` 7 KB, `mode-operate.md` 4,7 KB), `skill/scripts/` (futtatható `impeccable`/`impeccable.cmd`, `live-browser.js` 567 KB, `modern-screenshot.umd.js`, `engine-checksums.txt`), `cli/`, `crates/` (Rust), `extension/` (Chrome), `vscode/`.
- **Parancsok (24):** steer: `bolder, quieter, distill, colorize, typeset, layout, animate, delight, overdrive`; review: `critique` (pontozott UX-review), `audit` (műszaki jelentés, 5 dimenzió 0–4, összesen /20); finish: `polish, harden, clarify, adapt, optimize, onboard`; iterate: `live` (böngészős overlay), `generate`; plan: `shape, init` (PRODUCT.md), `document` (DESIGN.md), `extract`. Módok: Persuade (marketing), **Operate** (appok, dashboardok, beállítások: olvashatóság és konzisztencia), Read, Experience. A mi appunk az **Operate** mód.
- **Telepítés / kockázat:** hivatalosan `npx impeccable install` (Node/npm kell), Claude plugin marketplace, git submodule (`npx impeccable link`) vagy kézi másolás (a README szerint ez kihagyja a design-hookot). **Kockázatos elemek:** a skill önálló motor-binárist tölt le egyszer a `~/.impeccable/bin/` alá; van `telemetry off` parancs (tehát alapból lehet telemetria; az oldal nem ír róla, a Privacy oldalt nem olvastam); hook-ként futó detektor, Chrome-bővítmény, fut szkript. Kézi másolásnál csak a `reference/*.md` + SKILL.md az ártalmatlan rész.
- **Szabályok (fetch-ből, parafrázis/közel szó szerinti; forrás: `skill/reference/*`):**

| # | szabály | terület |
|---|---|---|
| 1 | `[impeccable]` Kontraszt: törzsszöveg és placeholder ≥4,5:1, nagy szöveg ≥3:1; a másodlagos szöveg a háttér árnyalatából legyen tintázva, ne szürke (craft-floor) | szín |
| 2 | Zéró eltolású színes „halo" dekoráció, nem mélység; az árnyéknak legyen eltolása és lágy elmosása (craft-floor) | felület |
| 3 | Csoportok szorosak, elválasztás bőkezű; címsor fölött több hely, mint alatta (craft-floor) | térköz |
| 4 | Törzsszöveg 65–75 ch, display max 6rem, tracking alsó határ -0,04em (-0,02…-0,03 jobban olvasható), kiegyensúlyozott címsorok; valós szöveggel minden töréspontban tesztelni (craft-floor) | tipó |
| 5 | Mozgás: egy szerzői pillanat, nem szétszórt effektek vagy azonos belépők; exponenciális ease-out (craft-floor) | mozgás |
| 6 | Állapotok: hover, disabled, loading, error, empty, valós tartalom, működő vezérlők, billentyűs fókusz (craft-floor) | komponens |
| 7 | A böngésző-felületeket (kijelölés, caret, görgetősáv, fókuszgyűrű) a palettából kell témázni (craft-floor) | szín/komp. |
| 8 | Vezérlők a műveletüket nevezik meg; a hibaüzenet megnevezi a problémát és a javítást (craft-floor) | szöveg |
| 9 | **Tiltás:** azonos kártyarács; „a kártya a lusta konténer, a beágyazott kártya mindig rossz" (craft-floor) | komponens |
| 10 | **Tiltás:** hero-metrika sablon (nagy szám, kis címke, támogató statok, akcentus) (craft-floor) | komponens |
| 11 | **Tiltás:** „eyebrow" (kicsi címke a címsor fölött): „Delete the label and let the heading speak" (craft-floor) | szöveg |
| 12 | Szekciószámozás kerülendő, kivéve ha a sorrend információt hordoz (craft-floor) | szöveg |
| 13 | Modal csak ha a feladat megszakítást/védett fókuszt igényel (craft-floor) | komponens |
| 14 | **Tiltás:** gradiens-szöveg; a hangsúly súlyból/méretből jöjjön (craft-floor) | tipó |
| 15 | Üveg/blur csak konkrét effektként, nem díszként (craft-floor) | felület |
| 16 | **Tiltás:** oldalsáv-csík („side-stripe") border; helyette teljes keret, tónus vagy ikon (craft-floor; a weboldal „Side-tab" néven is említi) | komponens |
| 17 | Kemény, elmosás nélküli blokk-árnyék „jelmez, nem mélységrendszer" (kivéve neobrutalista világ) (craft-floor) | felület |
| 18 | Sparkline, progress-gyűrű, lágy árnyékú dobozok ne helyettesítsék a tartalmat (craft-floor) | komponens |
| 19 | Monospace csak kódra, adatra, mérésre; ne a „technikai" jelzése legyen (craft-floor) | tipó |
| 20 | Ikonok rajzoltak, valódi könyvtárból vagy SVG-ből, egységes vonalvastagsággal; glifikonok tilosak (craft-floor) | komponens |
| 21 | Radius/elevation: egyszer deklarált (keret VAGY árnyék), kártya-radius 12–16 px, pill csak kis vezérlőn (craft-floor, Codex-kiegészítés) | felület |
| 22 | „Valódi illusztráció vagy semmi", nincs vázlat-stílusú SVG vagy szemcsefilter; a háttér csak a téma világából textúrázott (craft-floor) | felület |
| 23 | Állítások és konfiguráció valódi adatból jöjjenek, illusztratív értéket őszintén jelölni (craft-floor) | szöveg |
| 24 | Operate-mód: a világ csak típust, palettát, sűrűséget és egy „signature move"-ot adhat, elrendezést/navigációt/vezérlőket nem; „szürke képernyő egy akcentussal" a kategória-alapértelmezés, nem visszafogottság; csak ismert, szabványos vezérlők (mode-operate) | elrendezés |
| 25 | Törzs-bekezdés ritmus: térköz VAGY első soros behúzás, a kettő együtt dupla jelölés; azonos szerepű elemek következetesek képernyők közt (typeset) | tipó |
| 26 | Tiltás: kemény sortörés, ami telefonon félsorban landol, rosszabb az alapértelmezett törésnél (typeset, Butterick nyomán) | tipó |
| 27 | Weboldalon név szerint említett slop-szabályok: italic serif display, „GPT thin border + wide shadow", side-tab, hero eyebrow chip, nested cards, icon tile stack, numbered section labels, section motion („AI is thinking"); további tells: AI beige, AI kicker, status-chip soup, everything equal, cards in cards, generic CTA, vague headline, too many fields, pulsing dot (impeccable.style) | vegyes |

- **Illeszkedés:** a `craft-floor`/`mode-operate`/`typeset` szabályai nagyrészt framework-függetlenek (kontraszt, állapotok, nincs kártya-rács, nincs eyebrow/gradiens-szöveg, 65–75 ch) és az Operate-mód pont a mi helyzetünk. Ütközés: a „system display faces: a legközelebbi telepített font hiba, nem fallback" és a „világ-típus" gondolkodás offline gépen nem tartható (rendszerfont a kényszer), a 65–75 ch törzsmérték táblázatra nem releváns. A `live`/`generate`/`new-work`/`overdrive` marketingoldal- és böngészőfüggő, `npx` kell hozzá.

## 2. taste-skill (Leonxlnx)

- **Forrás:** https://github.com/Leonxlnx/taste-skill (az eredeti; mirrorok: badgids, mbdev3, suboss87, 1lI1IlI11Il, gitee-tükrök, mind az eredetire mutatnak). Szerző: Leonxlnx. Licenc: MIT. Csillag: 124k (a 124 126 az API-ból; a keresőoldalak 1,7k–79k közötti, elavult számokat mutatnak). `pushed_at`: 2026-11-26. Fő skill: `skills/taste-skill/SKILL.md` (~31 KB, a Tessl szerint ~1200 sor), név a frontmatterben: `design-taste-frontend`. Más skillek a repóban: `taste-skill-v1` (régi), `stitch-skill`, képgeneráló skillek.
- **Fajta:** markdown + jelentős kód: `assets/backgrounds`, `components`, `diagrams` (`diagram.js` 91 KB), `effects` (`fx.js` 41 KB), `icons/demo.html` (486 KB), `check.mjs`, `pick.mjs`, `gate.mjs`; `install.sh`.
- **Kockázat:** a frontmatterben **Stop hook** fut (`gate.mjs --hook claude`, 600 s időkorláttal), Node 22+ és Chrome/Edge kell, headless Chrome-ot hajt 127.0.0.1-ről, `photos.mjs` **élő hálózati képkeresést** végez, márkanév-kereséseket indít. Ez a legtöbb mellékhatással járó jelölt; nem telepíthető „csak md" módon.
- **Szabályok (a „Never" szekció és a házszabályok, közel szó szerint):**

| # | szabály | terület |
|---|---|---|
| 1 | `[taste]` „Violet or lavender in the page's own design": akcentus, háttér, gradiens, effekt, tónus egyaránt tilos | szín |
| 2 | Termék/szolgáltatás oldalon nincs gradiens, szemcse, shader, jelenet; sík háttér | szín/felület |
| 3 | Valódi harmadik fél logója megtartja a színeit, nem színezhető át | szín |
| 4 | Heading scale: oldalanként egy fejléc-skála; a címsor-betűtípusok legyenek betöltve | tipó |
| 5 | Lista-szöveg minimum 16 px | tipó |
| 6 | Címsor szürke fele külön mondat legyen, nincs „run-on" címsor | tipó/szöveg |
| 7 | Nem lehet kártya/sor/csempe, ami scrollra beúszik; nincs fade-in minden szekción | mozgás |
| 8 | Nincs parallax szövegen, nincs scroll-jacking, nincs véletlen villogás | mozgás |
| 9 | Nincs tilt, carousel, időzített tab | mozgás/komp. |
| 10 | 5 s-nál tovább futó mozgáshoz szünet-vezérlő kell; reduced-motion alatt semmi nem maradhat rejtve | mozgás |
| 11 | Nincs „drawn" ikon; a valódi termék-ikon legyen valódi | komponens |
| 12 | Beágyazás legfeljebb két doboz mély | komponens |
| 13 | Nincs közepes szürke lekerekített panel szürke háttéren termékkép körül | komponens |
| 14 | Nincs `tabindex` > 0; a fókuszgyűrű nem kerülhet a fejléc alá | komponens/a11y |
| 15 | Nincs kép alatti felirat/leírás; nincs magyarázó/mentegető képaláírás | szöveg |
| 16 | Nincs kitalált vélemény, idézet, ügyfél vagy szám; feltételezett adat `data-assumed` jelölést kap | szöveg |
| 17 | Nincs „slop szó", sablonmondat, tic-ként használt fordulat; max. 2 hero-gomb; akció nem ismétlődik egy képernyőn belül egynél többször | szöveg |
| 18 | Nincs placeholder szöveg vagy „.example" cím látható; visszaigazolás csak valódi küldés után | szöveg |
| 19 | Egyenlő bal/jobb tartalom-szél; nincs vízszintes görgetés; nincs egymást fedő elem fix sáv alatt | térköz |
| 20 | Nincs ferde, lépcsőzetes, vágott vagy átfedő elrendezés | térköz |
| 21 | Nincs ismétlődő kép, szerkezet vagy tény szekciók közt | komponens/szöveg |

- **Illeszkedés (1/5):** az érdemi szabályok (violet tilalom, scroll-fade tilalom, nincs kitalált adat, max. 2 beágyazás) tőle függetlenül is használhatók, de a skill egésze marketingoldalra szól (hero, szekció/képernyő, fotók, shader-jelenetek), futtatható kaput, Chrome-ot és hálózatot feltételez. Tilos telepíteni.

## 3. web-interface-guidelines / web-design-guidelines (Vercel)

- **Forrás:** szabályok: https://github.com/vercel-labs/web-interface-guidelines (`command.md`); skill: `web-design-guidelines` a https://github.com/vercel-labs/agent-skills repóban (telepítés `npx skills add`). Szerző: Vercel. Licenc: MIT (a web-interface-guidelines repón ellenőrizve). Csillag ~1,3k. `pushed_at`: 2026-10-05. Az agent-skills repó licencét/dátumát nem ellenőriztem külön.
- **Fajta:** csak markdown. A skill törzse rövid; a keresési eredmények szerint a szabályokat **futásidőben tölti le** a `raw.githubusercontent.com/.../command.md`-ből (hálózati hívás; ezt a skill-oldalról nem én olvastam, harmadik fél leírásokra támaszkodom). Kimenet: tömör `fájl:sor` formátum. Nincs futtatható kód.
- **Szabályok (a `command.md` saját szavas összefoglalása, mert a fetch nem adott szó szerintit):**

| # | szabály | terület |
|---|---|---|
| 1 | `[vercel-wig]` Csak ikonos gombnak hozzáférhető címke kell; űrlapvezérlőnek társított label | komponens/a11y |
| 2 | Művelet = `<button>`, navigáció = `<a>`; nincs kattintható `div`/`span` | komponens |
| 3 | Minden interaktív elemen látható fókusz; kimenet-eltávolítás csak pótlással; `:focus-visible`, összetett vezérlőn `:focus-within` | komponens |
| 4 | Fix/átfedő UI ne takarja a fókuszált elemet; sorrendben haladó címsorok, skip-link | komponens |
| 5 | Űrlap: `autocomplete`, értelmes `name`, helyes `type` és `inputmode` | komponens |
| 6 | Tilos a beillesztés blokkolása; label kattintható; checkbox/radio label+vezérlő egy találati felület | komponens |
| 7 | Beküldés gomb ne legyen előre letiltva; hiba soron belül, első hibára fókusz; mentetlen módosítás elhagyása előtt figyelmeztetés | komponens |
| 8 | Placeholder „…"-ra végződik és mintát mutat; spellcheck ki e-mailnél, kódnál, felhasználónévnél | komponens |
| 9 | Animáció: `prefers-reduced-motion` tisztelete; csak `transform` és `opacity`; **tilos `transition: all`**, a tulajdonságokat fel kell sorolni | mozgás |
| 10 | Animáció legyen megszakítható/inputra reagáló; hosszú autoplay mozgáshoz szünet; dekoratív ciklus reduced-motion alatt áll | mozgás |
| 11 | Tipó: valódi `…` karakter, görbe idézőjel, nem törhető szóköz; **táblázatos számokhoz tabular-nums**; kiegyensúlyozott címsor-tördelés | tipó |
| 12 | Szövegtartály kezelje a hosszú tartalmat (truncation, line-clamp, szótörés); flex gyerek `min-width: 0`; üres állapot kezelése; rövid/átlagos/nagyon hosszú bemenet | komponens |
| 13 | Képeknek explicit méret (layout shift ellen); 50 elem fölötti lista virtualizált | teljesítmény |
| 14 | Állapot (szűrő, tab, lapozás) tükröződjön az URL-ben; valódi linkek; destruktív műveletnél megerősítés vagy visszavonás | navigáció |
| 15 | `touch-action: manipulation`; gesztusnak legyen kattintás/billentyű alternatívája; autofocus csak ritkán, asztali gépen | érintés |
| 16 | `Intl.DateTimeFormat`/`Intl.NumberFormat` a kézzel írt formátum helyett | nyelv |
| 17 | Sötét téma: `color-scheme` a gyökéren; natív `select`-nek explicit szín | szín |
| 18 | Hover/active/focus legyen feltűnőbb a nyugalmi állapotnál | komponens |
| 19 | Szöveg: aktív szerkezet, konkrét gombfeliratok, a hibaüzenet tartalmazza a következő lépést | szöveg |
| 20 | Anti-pattern-lista: letiltott zoom, blokkolt paste, `transition: all`, outline nélkül, kattintható div, kép méret nélkül, felcímkézetlen input, hardcode-olt dátum/szám, indokolatlan autofocus, animált GIF, csak-gesztus művelet | vegyes |

- **Illeszkedés (4/5):** keretrendszer-független nagy része (a11y, űrlap, fókusz, `transition: all`, tabular-nums, Intl, üres állapotok) tökéletesen illik egy vanilla JS, táblázatos appra. Nem releváns: hidratálás/React-szakasz, `theme-color`, preload/preconnect, safe-area, animált GIF. Angol Title Case szabály magyarra nem érvényes; `Intl` használata viszont `hu-HU`-val kifejezetten jó.

## 4. emil-design-eng (Emil Kowalski)

- **Forrás:** https://github.com/emilkowalski/skills, fájl: `skills/emil-design-eng/SKILL.md` (~670–685 sor). Oldal: https://emilkowal.ski/skill. Szerző: Emil Kowalski. Licenc: MIT. Csillag ~62k (61 879). `pushed_at`: 2026-11-29. További skillek a repóban: `review-animations`, `improve-animations`, `apple-design` (a keresési források darabszáma ellentmondó).
- **Fajta:** csak markdown (a kódblokkok olvasandó CSS/JS/JSX példák; nincs futtatott szkript, nincs hálózati hívás; csak külső hivatkozások: easing.dev, easings.co). A telepítési parancs a forrásokban eltér (`emilkowalski/skill` vs. `emilkowalski/skills`), a GitHub URL a mérvadó.
- **Szabályok (a SKILL.md összefoglalója, számokkal):**

| # | szabály | terület |
|---|---|---|
| 1 | `[emil]` Billentyűvel kezdeményezett, naponta 100+ művelet: nincs animáció | mozgás |
| 2 | Gyakori műveletek (hover, listanavigáció): animáció elhagyása/csökkentése | mozgás |
| 3 | Minden animációnak célja legyen (térbeli konzisztencia, állapotjelzés, magyarázat, visszajelzés) | mozgás |
| 4 | Belépés/kilépés `ease-out`; hover/szín `ease`; állandó mozgás `linear`; **UI-ban sosem `ease-in`** | mozgás |
| 5 | Időtartamok: gombnyomás 100–160 ms; tooltip 125–200 ms; legördülő 150–250 ms; modal/drawer 200–500 ms; minden más UI < 300 ms; kilépés gyorsabb, mint belépés | mozgás |
| 6 | Gomb `:active` `scale(0.97)` (0,95–0,98), 160 ms `ease-out` | komponens |
| 7 | Soha nem `scale(0)`-ból animálni; ~`scale(0.95)` + `opacity:0`-ból | mozgás |
| 8 | Popover `transform-origin` a kiváltóhoz; modal középen marad | komponens |
| 9 | Tooltip: az első késleltetett, a szomszédos azonnal (0 ms) nyílik | komponens |
| 10 | Gyakran kiváltott UI-hoz CSS transition, nem keyframe (megszakítható) | mozgás |
| 11 | Hover-animáció `@media (hover: hover) and (pointer: fine)` mögött | mozgás |
| 12 | Csak `transform` és `opacity` animálása; ne frissítsünk CSS-változót szülőn gyakori változásnál | teljesítmény |
| 13 | Reduced motion: opacitás/szín marad, transzformmozgás megy | mozgás/a11y |
| 14 | Stagger 30–80 ms elemek közt, nem blokkolja az interakciót | mozgás |
| 15 | Rugó (spring) csak húzás/gesztus/dekoratív mozgáshoz, bounce 0,1–0,3 | mozgás |
| 16 | Animáció lassítva és kockánként felülvizsgálandó, másnap újra megnézni | folyamat |

- **Illeszkedés (3/5):** a számok (időtartamok, easing, `scale(0.97)`, `ease-out`, reduced motion) közvetlenül használhatók CSS-ben, sűrű munkaeszközben az 1–2. szabály kifejezetten fontos (gyakori műveleteken ne legyen animáció). Nem releváns: Motion/Sonner/Vaul React-könyvtárak, drawer-gesztusok.

## 5. ui-ux-pro-max (nextlevelbuilder)

- **Forrás:** https://github.com/nextlevelbuilder/ui-ux-pro-max-skill, oldal: https://uupm.cc. Licenc: MIT. Csillag ~157k (156 926), fork ~16,5k. `pushed_at`: 2026-12-01. SKILL.md ~659 sor (Tessl-adat); `references/quick-reference.md`, `references/pro-rules.md`.
- **Fajta:** markdown + **Python** (`scripts/search.py`, keresőadatbázis: 80 stílus, 194 paletta, 74 fontpár, 141 UX-irányelv, 25 chart, 23 stack). Csak Python 3 szükséges, külső csomag nincs; `--force` felülír fájlokat, `--persist` fájlt ír. Telepítés CLI-vel (`ui-ux-pro-max-cli`).
- **Szabályok (közel szó szerint a SKILL.md-ből):** `[uupm]` kontraszt ≥4,5:1; alt-szöveg; minden interaktív elem billentyűvel kezelhető; ikon-gombon aria-label; ne vedd el a fókuszgyűrűt; érintőcél ≥44×44 px, ≥8 px köz; mutass visszajelzést hosszabb műveletnél; ne csak hoverre épüljön a funkció; ne legyen azonnali (0 ms) állapotváltás; CLS <0,1; **emoji helyett SVG-ikon**; ne keverd véletlenszerűen a lapos és skeuomorf stílust; 16 px alapméret, 1,5 sormagasság, törzs ne legyen 12 px alatt; szemantikus színtokenek nyers hex helyett; kerüld a szürke szöveget szürke háttéren; vizuális stílus illeszkedjen a terméktípushoz; űrlap: látható label (ne csak placeholder), hiba a mező mellett; diagram: jelmagyarázat, tooltip, jelentés ne csak színnel.
- **Illeszkedés (2/5):** a szabálylista általános és hasznos mérce, de a skill lényege (stílus-/paletta-/fontpár-ajánló adatbázis, Python-szkript, mobil-first, GSAP, marketing-termék stílusok) idegen a mi terünktől. Az „ajánlott font-párok" webfontot feltételeznek (offline géppel ütközik).

## 6. frontend-design (Anthropic, összevetésre)

- **Forrás:** https://github.com/anthropics/skills/tree/main/skills/frontend-design, Anthropic. Licenc: Apache-2.0 (a skill `LICENSE.txt` első sora: „Apache License Version 2.0"); a repó gyökerén a GitHub nem jelez licencet. Csillag ~203k (egész repó). `pushed_at`: 2026-12-01 (egész repó; a skillfájl saját dátumát nem néztem). Csak markdown.
- **Anti-pattern lista (saját szavas összefoglaló a fetch-ből):** `[anthropic-fd]` hangsúlyozott egy-szó/frázis a címsorban; csupa nagybetűs címkék; felesleges címke a tartalom fölött; **generikus AI-klaszterek:** krém háttér + kontrasztos serif + terrakotta akcentus; közel-fekete háttér + egy élénk akcentus (savzöld/cinóber); újságoldal hajszálvonalakkal, 0 radiusszal, sűrű oszlopokkal; „SaaS-kártyakészlet" (azonos lekerekített kártyák, egy radius mindenre, ugyanaz a puha szürke árnyék, gradiens-mosás); sablon-chrome (szétritkított nagybetűs eyebrow, középpontos meta-stringek, „SZÓ — töredék" címkék szóközös gondolatjellel, színezett közel-fekete a valódi fekete helyett, monospace adatcímkék, nyilak a linkek/gombok végén). Egyéb: hero a téma legjellemzőbb elemével (ne alapértelmezett nagy szám + kis címke + gradiens), számozás csak valódi sorrendhez, mozgás: egy összehangolt pillanat, sor ≤~80 karakter, hibák: mi történt és mit tegyen; üres állapot hívjon cselekvésre; minőségi alap: reszponzív, látható fókusz, reduced-motion, hozzáférhetőség. A fájl maga hangsúlyozza: ezek a jegyek bizonyos briefeknél jogosak, a hiba az alapértelmezésként használat.
- Az Impeccable, a taste és a Vercel is ebből vagy ehhez hasonló alapból merít; az átfedések (eyebrow, gradiens-szöveg, SaaS-kártyák, egy-akcentus-sablon) a legerősebb közös tiltások.

---

## Összevont tiltólista (a mi helyzetünkre: vanilla JS, file://, offline, sűrű táblázatos hivatali eszköz, magyar)

Jelölések: `[impeccable]`, `[taste]`, `[vercel-wig]`, `[emil]`, `[uupm]`, `[anthropic-fd]`. A szabályok közel szó szerinti/saját szavas átvételek, lásd a fenti fejlécet.

### Tipográfia
- Rendszerfont-verem használható; a „legközelebbi telepített font = hiba" `[impeccable]` offline géppel NEM tartható, ezt elvetjük.
- Nincs gradiens-szöveg; hangsúly súlyból/méretből `[impeccable]`.
- Nincs „eyebrow" (kis címke a címsor fölött) `[impeccable]` `[anthropic-fd]`; nincs csupa nagybetűs szétritkított címke `[anthropic-fd]`; nincs hangsúlyozott egy-szó a címsorban `[anthropic-fd]`.
- Monospace csak kódra/adatra/mérésre `[impeccable]` (azonosítók, iktatószámok, összegek ide tartozhatnak: ez táblázatnál jogos).
- Tracking nem megy -0,04em alá `[impeccable]`; törzs 16 px alap, 1,5 sormagasság, törzs ≥12 px `[uupm]`.
- Táblázatos számoknál `font-variant-numeric: tabular-nums` `[vercel-wig]`; valódi `…`, görbe idézőjel, nem törhető szóköz `[vercel-wig]` (magyar „..." idézőjelhez: „…" formátum).
- Törzsszöveg-sorhossz 65–75 ch `[impeccable]` / ≤80 `[anthropic-fd]`: nem táblázatokra, csak hosszabb szövegblokkra (súgó, leírás).
- Ne legyen kemény sortörés, ami telefonon félsorban landol `[impeccable]` (a mi gépünkre kevésbé releváns).
- Minden szerepnek (elsődleges, másodlagos, törzs, metaadat) felismerhetőnek kell lennie szöveg olvasása nélkül `[impeccable]`.

### Szín
- Kontraszt: törzs és placeholder ≥4,5:1, nagy szöveg ≥3:1 `[impeccable]` `[uupm]`; ne legyen szürke szöveg szürke háttéren `[uupm]`.
- Másodlagos szöveg a háttér árnyalatából tintázva, ne tiszta szürke `[impeccable]`.
- Nincs lila/levendula a saját designban `[taste]` (taste-specifikus, de a „lila-kék gradiens" közös AI-tell).
- Nincs gradiens-mosás háttérként/kártyán `[anthropic-fd]` `[taste]`.
- „Szürke képernyő egy akcentus színnel" nem visszafogottság, hanem kategória-alapértelmezés: a színnek munkát kell végeznie (állapot, adat) `[impeccable]`.
- Szemantikus tokenek nyers hex helyett `[uupm]`.
- Az „AI beige" (krém + serif + terrakotta) és a „közel-fekete + egy neon akcentus" kerülendő alapértelmezésként `[anthropic-fd]` `[impeccable]`.
- Jelentés ne csak színnel jelenjen meg (diagram, státusz) `[uupm]`.

### Térköz és elrendezés
- Csoportok szorosak, csoportok közti távolság bőkezű; címsor fölött nagyobb hely, mint alatta `[impeccable]`.
- Nincs vízszintes görgetés (kivéve szándékos táblázat-konténer), egyenlő bal/jobb szél `[taste]` `[vercel-wig]`.
- Beágyazás legfeljebb két doboz mély `[taste]`; beágyazott kártya mindig rossz `[impeccable]`.
- Nincs azonos kártyarács a tartalom konténereként `[impeccable]` `[anthropic-fd]`: táblázat és lista előnyben.
- Operate-mód: a navigációt és a vezérlőket nem adja a „világ"; csak szabványos, ismert vezérlők `[impeccable]`.
- Fix/átfedő sáv ne takarja a fókuszált elemet `[vercel-wig]` `[taste]`.
- Érintőcél ≥44 px és ≥8 px köz `[uupm]` (egérre kevésbé szigorú; WCAG 2.5.8 minimum 24×24 px `[impeccable]` audit).

### Mozgás
- Billentyűs, gyakori műveleteken nincs animáció `[emil]`; mozgás csak célzottan `[emil]`.
- UI-ban soha nem `ease-in`; belépés `ease-out` `[emil]`; időtartamok: gomb 100–160 ms, tooltip 125–200 ms, legördülő 150–250 ms, egyéb < 300 ms `[emil]`.
- Csak `transform` és `opacity` animálandó `[emil]` `[vercel-wig]` `[uupm]`; **nincs `transition: all`** `[vercel-wig]`.
- `prefers-reduced-motion` tisztelete; ne legyen globális `0.01ms` kill, ami a hasznos visszajelzést is elviszi `[vercel-wig]` `[emil]` `[impeccable]`.
- Nem scale(0)-ból animálni `[emil]`; hover-animáció `@media (hover:hover) and (pointer:fine)` mögött `[emil]`.
- Nincs fade-in minden szekción, nincs scrollra beúszó kártya/sor, nincs parallax szövegen, nincs scroll-jacking, nincs véletlen villogás, nincs carousel/időzített tab `[taste]`; egy szerzői pillanat, nem szétszórt effektek `[impeccable]` `[anthropic-fd]`.
- Nincs „pulsing dot" és „AI is thinking" szekció-mozgás `[impeccable]` (weboldalon név szerint).

### Komponensek és felület
- Nincs oldalsáv-csík („side-stripe") border, nincs „GPT thin border + wide shadow" `[impeccable]`.
- Nincs zéró-eltolású színes halo, nincs kemény blokk-árnyék `[impeccable]`; az elevation egyszer deklarált (keret VAGY árnyék) `[impeccable]`; egy radius mindenre + ugyanaz a puha szürke árnyék = SaaS-sablon `[anthropic-fd]`.
- Glass/blur csak konkrét effektként `[impeccable]`.
- Nincs sparkline/progress-gyűrű/soft-shadow doboz tartalom helyett `[impeccable]`; nincs „status-chip soup", „icon tile stack", „hero-metric template" (nagy szám, kis címke, támogató stat) `[impeccable]` `[anthropic-fd]`.
- Ikonok: valódi könyvtárból/SVG-ből, egységes vonalvastagsággal; nincs emoji-ikon, nincs glifikon `[impeccable]` `[uupm]`.
- Modal csak ha megszakítás vagy védett fókusz kell `[impeccable]`.
- Művelet = `<button>`, navigáció = `<a>`; nincs kattintható `div`/`span` `[vercel-wig]`.
- Minden interaktív elemen látható `:focus-visible`; outline csak pótlással törölhető; nincs `tabindex` > 0 `[vercel-wig]` `[taste]` `[uupm]`.
- Icon-only gombnak aria-label; minden vezérlőnek label `[vercel-wig]` `[uupm]`.
- Állapotok kötelezően: hover, disabled, loading, error, empty, fókusz `[impeccable]`; hover/active/focus feltűnőbb a nyugalminál `[vercel-wig]`.
- Űrlap: ne blokkold a beillesztést; label kattintható; hiba soron belül, az első hibára fókusz; mentetlen változás elhagyása előtt figyelmeztetés; destruktív művelet megerősítéssel/visszavonással `[vercel-wig]`.
- Hosszú tartalom kezelése (truncation, line-clamp, `min-width:0` flex gyereken); üres állapot; rövid/átlagos/nagyon hosszú bemenet `[vercel-wig]`.
- Állapot (szűrő, tab) tükröződjön az URL-ben `[vercel-wig]` (file://-nál `location.hash` megoldás lehet).
- Ne reveal-oljon funkciót csak hover `[uupm]`; hosszú műveletnél visszajelzés `[uupm]`.
- A böngészős felületek (kijelölés, görgetősáv, fókuszgyűrű) palettából témázva `[impeccable]`.
- Dátum/szám `Intl` (`hu-HU`) kézi formázás helyett `[vercel-wig]`.

### Szöveg (magyar tartalomra átfogalmazva)
- Vezérlők a műveletüket nevezik meg (nem „OK", „Küldés" helyett konkrét: „Kimutatás mentése"); hibaüzenet megnevezi a problémát ÉS a javítást `[impeccable]` `[vercel-wig]` `[anthropic-fd]`.
- Üres állapot cselekvésre hívjon `[anthropic-fd]`; nincs „vague headline", „generic CTA" `[impeccable]`.
- Nincs kitalált adat, vélemény, szám; illusztratív érték jelölve `[taste]` `[impeccable]`.
- Nincs számozott szekciócímke, kivéve valódi sorrendnél `[impeccable]` `[anthropic-fd]`.
- Nincs „WORD — fragment" címke szóközös gondolatjellel, nincs nyíl a link/gomb végén sablonként `[anthropic-fd]`.
- Nincs kép alatti magyarázó felirat `[taste]` (marketing-szabály, hivatali eszközre nem releváns).

### Kihagyandó, mert a mi helyzetünkkel ütközik
- Egyedi display-font betöltése/„forrásolása" (`[impeccable]` craft-floor, `[uupm]` font-párok, `[taste]` font-load): offline gépen nem lehetséges.
- Hero, landing, szekciónként egy képernyő, fotók, shader/jelenetek `[taste]`; Persuade/Experience mód `[impeccable]`.
- Hidratálás, `theme-color`, preload/preconnect, safe-area, Next.js/Tailwind/React-specifikus szabályok `[vercel-wig]` `[taste]` `[emil]`.
- Mobil-first mint alapelv, 44 px érintőcél kötelezően `[uupm]`: a mi appunk asztali, egér + billentyű.
