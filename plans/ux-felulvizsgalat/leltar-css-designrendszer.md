> **Melléklet a [TERV-ux-felulvizsgalat.md](../TERV-ux-felulvizsgalat.md)-hez** (2026-12-01, `v10.121`). Részletes leltár, amelyet
> egy segéd-ügynök (sonnet) készített a kód **olvasásával**; a fájl:sor hivatkozások a v10.120-as kódra
> vonatkoznak. A „?”-lel jelölt pontok nem ellenőrzöttek. A tervbe emelt fő állításokat a fő session
> böngészőben is igazolta — azok a terv 4. fejezetében „igazolva” jelzést kapnak. Ez nem terv, hanem bizonyítékgyűjtemény.

# DocGen — CSS / design-rendszer leltár (UX-felülvizsgálathoz)

Készült: 2026-12-01. Csak olvasás; a repóban nem módosult semmi. Forrás: `C:\dev\munka\aumovio\docgen` (`css/*.css`, `vendor/client-picker.css`, `js/**`, `index.html`).
Módszer: Grep/regex-szkript a CSS-, JS- és HTML-fájlokon (eldobható szkriptekkel, nem a repóban). A „?” = nem ellenőrizhető statikusan (nincs renderelés, böngészőben nem futtattam).
Hatókör: a 7 CSS-fájl + `vendor/client-picker.css` + a JS-be ágyazott stílusok. A `pdf-service.js:186` és `transfer-pdf.js:188` `rgb()` hívása pdf-lib szín, nem UI, kihagytam.

## 0. Hogyan kerül be a CSS

| Tény | Hely |
|---|---|
| `index.html` linkeli: `app.css`, `login.css`, `registry.css`, `cases.css`, `transfers.css`, `hosszabbitas.css`, `vendor/client-picker.css` (mind `?v=10.120`) | `index.html:13-19` |
| `tokens.css` NEM közvetlen link; `@import "tokens.css";` az `app.css` első sorában (CSS-@import-lánc, `file://`-n is megy, de egy extra, szekvenciális kérés) | `css/app.css:1` |
| A `tokens.css` nem csak token: reset (`*`), `body`, `button`, `.btn*`, `.card`, `.badge*`, `.dialog-*`, `.toast`, `.field-input/.field-select`, `.date-field`, scrollbar, `.check-row`, `.progress-*`, `.section-label` komponensek is benne vannak | `css/tokens.css:40-270` |
| Betöltési sorrend: app → login → registry → cases → transfers → hosszabbitas → client-picker. A client-picker a legutolsó, ezért azonos specificitásnál nyer (`hosszabbitas.css:20-23` komment is ezt kerüli meg) | `index.html:13-19` |
| JS-be ágyazott stílus: **273** `style="…"` attribútum a JS-ben (+1 az `index.html`-ben), **54** `.style.x=`/`cssText`/`setProperty`, **2** `<style>` blokk (nyomtatási ablak: `allapot.js:270`, `hosszabbitas-view.js:344`). Legnagyobb: `docgen.js` 72+25, `merge.js` 48, `settings-view.js` 25, `transfers-view.js` 19, `missing-log.js` 17, `case-form.js` 17 | JS |
| `tools/ui-proba.html` külön, saját `<style>` blokkal (nem része az appnak) | `tools/ui-proba.html:30` |

## 1. Tokenek (`tokens.css`, 30 db)

Használat = `var(--név)` találat a `css/`+`vendor/client-picker.css` alatt, a `tokens.css`-en KÍVÜL (CSS), ill. említés a `js/`+`index.html` alatt (JS). „tokens.css-ben” = a `tokens.css` saját használata.

### 1.1 Szín (13)

| Token | Érték | CSS | JS | tokens.css-ben | Megjegyzés |
|---|---|---|---|---|---|
| `--c-bg` | #F2F8F7 | 38 | 13 | 2 | oldalháttér, zebra, chip-háttér |
| `--c-sidebar` | #E4EFED | 4 | 0 | 0 | csak sáv-háttér (app 187, cases 343, transfers 14, 55) |
| `--c-card` | #FFFFFF | 17 | 2 | 2 | a nyers `#fff` 70 helyen szerepel (lásd 2.1) |
| `--c-border` | #C6DFDB | 83 | 32 | 7 | UI-határ és „halvány háttér” (13 bg-használat) |
| `--c-blue` | #5A6FD6 | 7 | 4 | 1 | link, bejelentkező kártya |
| `--c-green` | #3DA68C | 38 | 15 | 10 | fő hangsúly + siker + fókusz |
| `--c-amber` | #C27822 | 24 | 15 | 2 | figyelmeztetés, próba-sáv |
| `--c-red` | #D95555 | 43 | 8 | 2 | hiba/lejárt/veszély |
| `--c-purple` | #8A62CC | 1 | 3 | 1 | nézet-sáv, PDF-állapot |
| `--c-teal` | #2BAAAA | 32 | 3 | 1 | az Ügyek fül második hangsúlya |
| `--c-slate` | #6478A8 | 3 | 6 | 1 | `.btn-secondary`, semleges |
| `--c-text` | #1A3238 | 55 | 8 | 4 | |
| `--c-muted` | #6E9298 | 145 | 59 | 3 | a LEGTÖBBET használt token (204 db szövegszín) |

### 1.2 Tipográfia (3 token + nincs méret-token)

| Token | Érték | CSS | JS | tokens.css-ben |
|---|---|---|---|---|
| `--font-sans` | "Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, Arial, sans-serif | 2 | 0 | 1 |
| `--font-serif` | Georgia, "Times New Roman", serif | 1 | 0 | 0 |
| `--font-mono` | "Cascadia Mono", Consolas, "Courier New", monospace | 5 | 0 | 0 |
| font-size / line-height / font-weight token | **nincs** (a `body` 13px / 1.5 hardkódolt) | – | – | – |

### 1.3 Térköz (6), sugár (3), árnyék (2), elrendezés (3)

| Token | Érték | CSS | JS | tokens.css-ben |
|---|---|---|---|---|
| `--sp-1` | 4px | 2 | 0 | 0 |
| `--sp-2` | 8px | 23 | 0 | 6 |
| `--sp-3` | 12px | 18 | 0 | 0 |
| `--sp-4` | 16px | 12 | 0 | 2 |
| `--sp-5` | 20px | 3 | 0 | 0 |
| `--sp-6` | 24px | 1 | 0 | 1 |
| `--radius-sm` | 6px | 10 | 0 | 4 |
| `--radius-md` | 10px | 5 | 0 | 2 |
| `--radius-lg` | 14px | 3 | 0 | 1 |
| `--shadow-sm` | 0 1px 3px rgba(33,71,79,.08) | 1 | 0 | 1 |
| `--shadow-md` | 0 3px 10px rgba(33,71,79,.12) | **0** | 0 | 1 (csak `.toast`) |
| `--sidebar-w` | 228px | 1 | 0 | 0 |
| `--header-h` | 52px | 6 | 0 | 0 |
| `--tabnav-h` | 48px | 4 | 0 | 0 |

### 1.4 Nem is létező token-kategóriák

| Kategória | Állapot |
|---|---|
| z-index | nincs token; 11 különböző érték (lásd 2.6) |
| mozgás (duration/easing) | nincs token; 6 időtartam, 4 féle easing-jelleg (lásd 3.5) |
| fókusz | nincs token; a gyűrű `2px solid var(--c-green)` szövegesen ismétlődik (app.css:807, 811, 817) |
| sötét mód, `prefers-color-scheme`, `color-scheme` | **0** találat |
| `prefers-reduced-motion` | **0** találat |
| `forced-colors` | **0** találat |
| `@media print` | 1 (`hosszabbitas.css:104`) |

### 1.5 Halott / szinte halott tokenek, hibás hivatkozások

- **Teljesen halott (0 használat mindenhol): nincs** a 30-ból.
- **Csak a `tokens.css`-en belül használt:** `--shadow-md` (csak `.toast`, tokens.css:219).
- **Közel halott (≤1 külső használat):** `--sp-6` (1), `--sp-1` (2), `--c-purple` (CSS 1 + JS 3), `--sidebar-w` (1), `--font-serif` (1), `--shadow-sm` (CSS 1 + `.card`).
- **Halott komponens-osztályok** (CSS-ben definiált, JS/HTML-ben 0 találat): `.btn-blue`, `.btn-purple`, `.btn-amber` (tokens.css:81-83), `.section-label` (tokens.css:101). `.btn-lg` 1, `.btn-full` 1, `.btn-teal` 2 használat. (Dinamikusan összefűzött osztálynevek kimaradhatnak: ?)
- **NEM létező token hivatkozások (undefined, csak fallbackkel élnek):**
  - `--c-surface` ×3 (`login.css:31, 38, 68`; fallback `#fff` – a login-kártya így sosem a `--c-card`-ot kapja)
  - `--c-amber-bg` ×1 (`js/modules/cases/transfers-view.js:300`, fallback `#fdf6e3`)
  - `--c-warn` ×1 (`js/modules/docgen/missing-log.js:189`, fallback `#c90`)
  - `--bg` ×1 (`index.html:61`, SVG kitöltés, fallback `#fff`)
- **Halott fallback-értékek:** `login.css` a létező tokenekhez is ad fallbackot (`var(--c-blue, #1e6fd9)` ×4, `var(--c-muted, #6b7280)` ×6, `var(--c-border, #dde1e6)` ×3) – a fallback sosem fut, de eltérő szín (`#1e6fd9` ≠ `#5A6FD6`). Összes `var()` fallbackkel: 40 / 926 (4,3%).
- **Párhuzamos tokenrendszer:** `vendor/client-picker.css:8-20` saját `--cp-*` készletet definiál (`--cp-blue`, `--cp-green`, `--cp-amber`, `--cp-red`, `--cp-text`, `--cp-muted`, `--cp-bg`, `--cp-card`, `--cp-border`, `--cp-radius`, `--cp-radius-lg`) a `--c-*`-ra képezve. **`--cp-blue` = `var(--c-green)`** (client-picker.css:9): a „kék” név zöldet jelent.
- Lokális változók: `--hs-bg/--hs-fg/--hs-jel` (hosszabbitas.css:5-12, 8 sáv × 3), `--sort/--static/--off` (cases.css:227, 604, 660; ?: lehet, hogy komment, nem változó), `--igen/--nem` (hosszabbitas.css:65-66; ?: ugyanez).

### 1.6 Tokenizáltság összesítő

| Tulajdonság | Token-használat | Összes deklaráció/érték | Arány |
|---|---|---|---|
| Szín (`var(--c-*)` vs nyers hex/rgba) | 699 | 699 + 280 nyers | **~71%** (a 70 db `#fff` nélkül ~77%) |
| Térköz (padding/margin/gap deklaráció `var(--sp-*)`-szel) | 63 decl | 658 decl | **~10%** |
| border-radius | 25 | 154 | **~16%** (129 nyers) |
| box-shadow | 3 | 35 | ~9% |
| font-size | 0 | 411 | **0%** |
| z-index | 0 | 17 | 0% |
| transition/animation időtartam | 0 | 32 transition + 3 animáció | 0% |

## 2. Kódolt (nyers) értékek tokenek helyett

### 2.1 Nyers színek — 280 előfordulás, 124 különböző érték

Megoszlás: 213 hex + 67 rgba(); `css/`: 210, `vendor/client-picker.css`: 47, JS/HTML: 23. A 124-ből 84 értéket csak EGYSZER használnak. 69 különböző hex nem felel meg egyik tokennek sem (a #fff nélkül).
82 nyers hex pontosan egy token értéke (70× `#ffffff`=`--c-card`, 5× `#3da68c`, 2× `#1a3238`, 1-1× amber/red/muted/bg/border) — ezek tokenre cserélhetők lennének, de a `#fff` 70-ből többnyire „fehér szöveg színes háttéren”.

Top 40 (normalizálva; minta fájl:sor):

| # | Érték | Db | Minta | Jelentés |
|---|---|---|---|---|
| 1 | `#fff` / `#ffffff` | 70 | app.css:43, app.css:112, app.css:130 | fehér szöveg gombon/jelvényen; input-háttér; `--c-card` ikertestvére |
| 2 | `#21474f` | 10 | app.css:22, cases.css:356, cases.css:388 | márka-sötét: fejléc-háttér, aktív nézetgomb, fül-szöveg — NINCS tokenje |
| 3 | `#fdf3dd` | 7 | cases.css:587, cases.css:679, cases.css:691 | figyelmeztető háttér-tint |
| 4 | `#fbe9e9` | 6 | cases.css:588, hosszabbitas.css:27, hosszabbitas.css:43 | hiba háttér-tint |
| 5 | `#7a4a0e` | 6 | cases.css:679, cases.css:691, cases.css:712 | figyelmeztető szöveg (barna) |
| 6 | `#6b7280` | 6 | login.css:35, :49, :54 | halott fallback (muted) |
| 7 | `#e3f3e7` | 5 | cases.css:586, hosszabbitas.css:42, hosszabbitas.css:65 | siker háttér-tint |
| 8 | `#3da68c` | 5 (+def.) | vendor/client-picker.css:9, :10, :241 | = `--c-green` |
| 9 | `rgba(255,255,255,.18)` | 4 | app.css:124, :129, :536 | fehér-átfedés a sötét fejlécen |
| 10 | `#1f6b36` | 4 | cases.css:586, hosszabbitas.css:42, registry.css:434 | siker szöveg (sötétzöld) |
| 11 | `#8a6410` | 4 | cases.css:587, registry.css:436, transfers.css:94 | figyelmeztető szöveg (sárgabarna) |
| 12 | `#8c2020` | 4 | cases.css:588, hosszabbitas.css:43, :48 | hiba szöveg (sötétvörös) |
| 13 | `#1e6fd9` | 4 | login.css:74, :75, :76 | halott fallback (kék, eltér a `--c-blue`-tól) |
| 14 | `rgba(255,255,255,.75)` | 3 | app.css:104, :123, transfers.css:28 | fejléc szöveg |
| 15 | `rgba(61,166,140,.06)` | 3 | app.css:613, :730, vendor/client-picker.css:193 | zöld tint |
| 16 | `#e9f5f2` | 3 | cases.css:649, :678, :690 | zöldes-szürke tint (`.bk-ok`, `.bk-tag`, `.cv-batch`) |
| 17 | `#000000` | 3 | hosszabbitas.css:11, :12, :105 | „nem adható/lejárt” sáv-jel, nyomtatás |
| 18 | `#dde1e6` | 3 | login.css:32, :39, :66 | halott fallback (border) |
| 19 | `rgba(61,166,140,.08)` | 3 | registry.css:160, :471, :533 | zöld tint |
| 20 | `rgba(61,166,140,.12)` | 3 | tokens.css:238, client-picker.css:283, :329 | zöld tint / fókusz-glória |
| 21 | `rgba(255,255,255,.6)` | 2 | app.css:98, login.css:118 | |
| 22 | `rgba(255,255,255,.10)` | 2 | app.css:122, :784 | |
| 23 | `#1a3238` | 2 | app.css:239, client-picker.css:13 | = `--c-text` |
| 24 | `rgba(61,166,140,.07)` | 2 | app.css:405, :676 | |
| 25 | `rgba(61,166,140,.3)` | 2 | app.css:677, :731 | |
| 26 | `rgba(217,85,85,.06)` | 2 | app.css:680, docgen.js:1783 | |
| 27 | `rgba(255,255,255,.5)` | 2 | app.css:769, :794 | |
| 28 | `rgba(61,166,140,.15)` | 2 | app.css:813, client-picker.css:93 | |
| 29 | `#8a4a0c` | 2 | hosszabbitas.css:8, :92 | |
| 30 | `#2b2b2b` | 2 | hosszabbitas.css:11, :12 | |
| 31 | `#e5f4f0` | 2 | hosszabbitas.css:19, client-picker.css:236 | kijelölt sor |
| 32 | `#fdf6f6` | 2 | hosszabbitas.css:73, transfers.css:127 | |
| 33 | `#f0d9a6` | 2 | registry.css:436, :496 | |
| 34 | `rgba(26,50,56,.45)` | 2 | tokens.css:145, client-picker.css:25 | overlay-függöny |
| 35 | `rgba(26,50,56,.18)` | 2 | client-picker.css:41, :309 | |
| 36 | `#dbf0ea` | 2 | client-picker.css:240, :243 | |
| 37 | `#cfeae3` | 2 | client-picker.css:248, :251 | |
| 38 | `#555` | 2 | allapot.js:273, hosszabbitas-view.js:346 | nyomtatási ablak |
| 39 | `#999` | 2 | allapot.js:275, hosszabbitas-view.js:347 | nyomtatási ablak |
| 40 | `#eee` | 2 | allapot.js:276, hosszabbitas-view.js:347 | nyomtatási ablak |

Alfa-családok: `rgba(255,255,255,…)` 23, `rgba(61,166,140,…)` (= zöld, 7 különböző alfa: .06/.07/.08/.10/.12/.15/.18/.3/.45) 19, `rgba(26,50,56,…)` 8, `rgba(217,85,85,…)` 6, `rgba(33,71,79,…)` 3, `rgba(0,0,0,…)` 3.

Figyelemre méltó „közel-ikrek”: 6 féle sötét borostyán/barna szöveg (`#8a6410`, `#7a4a0e`, `#8a4a0c`, `#8a5a12`, `#7a5a00`, `#7a4b00`), 4 sötétvörös (`#8c2020`, `#a33a3a`, `#8c1f1f`, `#5e0d0d`), 6 világos borostyán háttér (`#fdf3dd`, `#fff6d6`, `#fff6e5`, `#fdf6e8`, `#fde9d3`, `#fdf6e3`), 5 világos vörös háttér (`#fbe9e9`, `#fdf6f6`, `#fceded`, `#fbe4e4`, `#fbdcdc`). Státusz-tint (`bg`/`fg` pár) token egyáltalán nincs.

JS-ben nyers szín (23): docgen.js (10: 233, 273, 597, 600, 848, 1702, 1781-1785), allapot.js (3), hosszabbitas-view.js (3), groups.js (2), naming.js (2), transfers-view.js:300, missing-log.js:189 (`#c90`), index.html:61.

### 2.2 font-size — 411 deklaráció (276 CSS, 135 JS/HTML), 18 különböző érték, mind `px`

| Érték | Db | Minta |
|---|---|---|
| 12px | 103 | app.css:88, :103, :366 |
| 11px | 97 (+2 `!important`) | app.css:66, :75, :93 |
| 10px | 55 | app.css:113, :279, :623 |
| 13px | 48 | app.css:152, :309, :414 |
| 11.5px | 30 | cases.css:251, :252, :253 |
| 12.5px | 25 | app.css:230, cases.css:249, :465 |
| 10.5px | 13 | cases.css:179, :201, :466 |
| 14px | 8 | app.css:498, cases.css:7, :319 |
| 15px | 8 | login.css:97, registry.css:453, :543 |
| 9px | 7 | app.css:211, :642, :799 |
| 13.5px | 4 | cases.css:292, :388, :565 |
| 16px | 3 | app.css:756, cases.css:642, registry.css:180 |
| 22px | 2 | app.css:41, cases.css:540 |
| 19px | 2 | login.css:34, registry.css:425 |
| 9.5px | 2 | registry.css:167, :391 |
| 28px | 1 | app.css:427 |
| 17px | 1 | cases.css:555 |

Következmények: **64 deklaráció ≤10px** (9–10px, 15,6%), további 13× 10.5px. A **félpixeles** méretek (9.5/10.5/11.5/12.5/13.5) 74 deklaráció (18%). Nincs `rem`/`em`: a böngésző alapméret-beállítása nem hat az UI-ra (a 125%/150% Windows-skálázás igen). `font-weight`: csak 400 (6), 500 (25), 600 (61), 700 (34).

### 2.3 padding / margin / gap — 658 deklaráció, 895 érték (140 nulla)

A 755 nem-nulla px-érték térköz-skála szerint (skála = `--sp-1..6` = 4/8/12/16/20/24):

| Érték | Db | Skálán? | Minta |
|---|---|---|---|
| 8px | 125 | igen | app.css:59, :150 |
| 10px | 116 | nem | app.css:37, :87 |
| 6px | 92 | nem | app.css:301, :384 |
| 4px | 90 | igen | app.css:315, :322 |
| 12px | 56 | igen | app.css:120, :665 |
| 3px | 48 | nem (páratlan) | app.css:332, :468 |
| 14px | 44 | nem | app.css:206, :584 |
| 2px | 44 | nem | app.css:327, cases.css:8 |
| 5px | 43 | nem (páratlan) | app.css:120, :396 |
| 7px | 16 | nem (páratlan) | app.css:225, :775 |
| 16px | 14 | igen | app.css:716, cases.css:523 |
| 18px | 13 | nem | cases.css:11, :348 |
| 20px | 12 | igen | app.css:26, :138 |
| 1px | 11 | nem | app.css:235, :292 |
| 9px | 10 | nem (páratlan) | app.css:592, cases.css:76 |
| 11px | 6 | nem (páratlan) | app.css:270, cases.css:305 |
| 24px | 5 | igen | app.css:700, cases.css:165 |
| 30 / 13 / 48 / 32 / 22 / 28 / 60 px | 2/1/1/1/1/1/1 | nem (48, 32, 28, 60 a 4-es rácson, de nincs token) | tokens.css:245; app.css:151, :701; cases.css:634, :656; client-picker.css:265 |
| -4px | 2 | nem | registry.css:120, :329 |

Összegzés: skálán **302 / 755 = 40%**; a 4-es rács további tagjai (28/32/48/60) +4; páros-de-nem-4-többszörös (2/6/10/14/18/22/30) **312 (41%)**; páratlan (1/3/5/7/9/11/13) **135 (18%)**. Az `10px` és `6px` összesen 208 érték (28%) – ezekhez nincs token.

### 2.4 border-radius — 154 deklaráció

| Érték | Db | Minta |
|---|---|---|
| 4px | 26 | cases.css:37, :317, :419 |
| 6px | 23 | cases.css:460, :596, :678 |
| 8px | 20 (+1 `!important`) | cases.css:211, :648, :657; app.css:125 |
| `var(--radius-sm)` (6px) | 14 | app.css:226, :302, :435 |
| 50% | 11 | app.css:110, :641, :741 |
| 10px | 11 | app.css:593, cases.css:32, :535 |
| 5px | 10 | app.css:776, cases.css:306, transfers.css:134 |
| 3px | 9 | app.css:518, cases.css:114, :695 |
| 12px | 6 | app.css:333, cases.css:194, login.css:40 |
| `var(--radius-md)` (10px) | 6 | app.css:374, :666, :717 |
| 9px | 4 | app.css:52, cases.css:511, login.css:67 |
| `var(--radius-lg)` (14px) | 2 | app.css:264, tokens.css:156 |
| 11px | 2 | cases.css:583, hosszabbitas.css:33 |
| 7px | 2 | registry.css:446, client-picker.css:84 |
| összetett (4px 0 0 4px; 0 4px 4px 0; 8px 8px 0 0) | 4 | cases.css:41, :43, :45, :350 |
| `var(--radius-lg, 10px)` | 1 | cases.css:634 (a fallback hibás: lg=14px) |
| `var(--cp-radius[-lg])` | 2 | client-picker.css:40, :448 |

Különböző px-érték: **3, 4, 5, 6, 7, 8, 9, 10, 11, 12 (+14 csak tokenként)** = 10 nyers radius a 3 tokenes mellé.

### 2.5 box-shadow — 35 deklaráció, 31 különböző

- Tokenes: `var(--shadow-sm)` 2 (app.css:726, tokens.css:97), `var(--shadow-md)` 1 (tokens.css:219).
- „Státusz-csík” inset: `inset 3px 0 0 <szín>` 7× (cases.css:241, 242, 449; registry.css:412; transfers.css:72; client-picker.css:241, 249), `inset 4px 0 0` 3× (hosszabbitas.css:16, 26, 28), `inset 0 3px 0 var(--c-teal)` (cases.css:357).
- Fókusz-glória: `0 0 0 3px rgba(61,166,140,.12)` (tokens.css:238), `.10` (app.css:575), `.15` (client-picker.css:93), `0 0 0 4px … .15` (app.css:813), `0 0 0 2px … .18` (registry.css:451), `… .15`/`… .12` (app.css:116, 53 — logó/avatar gyűrű).
- Lebegő rétegek (mind különböző): `0 8px 40px rgba(26,50,56,.22)` dialog (tokens.css:158); `0 1px 3px … , 0 12px 40px … .18` cp-dialog (client-picker.css:41); `0 4px 24px … .18` cp-popup (client-picker.css:309); `0 4px 14px rgba(0,0,0,.12)` típusszűrő (cases.css:212); `0 4px 16px rgba(0,0,0,.14)` JS-kontextmenü (docgen.js:848); `0 4px 10px … .08` (registry.css:498); `0 2px 12px … .12` nu-tile (cases.css:639).
- Kártya: `0 1px 4px rgba(33,71,79,.06)` `.ws-card` (app.css:265) ≠ `--shadow-sm` `0 1px 3px … .08` (`.card`).

### 2.6 z-index — 17 deklaráció, 11 különböző érték, 0 token

| Érték | Hely |
|---|---|
| 0 | app.css:539 |
| 1 | app.css:393, :543, cases.css:102 |
| 2 | cases.css:367, registry.css:495, client-picker.css:169 |
| 3 | client-picker.css:201 |
| 9 / 10 | app.css:144 (tab-nav) / app.css:31 (fejléc) |
| 20 | cases.css:209 (típusszűrő lista) |
| 1000 | tokens.css:147 (dialog-overlay), client-picker.css:30 (cp-overlay) |
| 1500 | client-picker.css:305 (cp-popup) |
| 9000 | login.css:9 (login-overlay) |
| 9999 | tokens.css:211 (toast-konténer), docgen.js:846 (JS kontextmenü) |

## 3. Színhasználat jelentése

### 3.1 Szín → jelentés → hol (token-használat szerint)

| Szín | Szándékolt jelentés | Ténylegesen (példák) | Több jelentés? |
|---|---|---|---|
| **zöld** #3DA68C | fő hangsúly, „Generálás” | fő gomb (tokens.css:79), aktív fül (app.css:170-172), fókuszgyűrű (app.css:807), kijelölt sor-tint (cases.css:246), siker-toast (tokens.css:223), folyamatjelző (tokens.css:136), kész lépés (app.css:650), szűrőgomb-aktív (app.css:344), checkbox-accent, `.dash-block--green`, „Igen” opció (hosszabbitas.css:65) | **IGEN: ≥5 jelentés** (márka + siker + fókusz + kijelölés + folyamat) |
| **teal** #2BAAAA | az Ügyek fül hangsúlya | fókuszgyűrű (cases.css:247, 423), kijelölt sor (transfers.css:72), rendezett fejléc (cases.css:228), aktív lépés (cases.css:665), link-hover (cases.css:298), `.cv-viewbtn__badge`, `.nu-tile` hover (cases.css:639) | **IGEN:** a zöld párhuzamos „második márkaszíne”; a modul határán két hangsúly-rendszer |
| **borostyán** #C27822 | figyelmeztetés | próba-sáv (login.css:109), warn-toast (tokens.css:225), sürgős sor-csík (cases.css:242), hiányzó mező (registry.css:509-510), függő szakasz (app.css:655), `.btn-amber` (halott) | részben: állapot + üzemmód (próba) + hiányzó-adat |
| **piros** #D95555 | hiba / lejárt / veszély | hiba-toast, `.btn-danger`, lejárt-csík (cases.css:241), hiba-mező, fül-jelvény (cases.css:511), sorszín, törlés (cases.css:701) | állapot + művelet-veszély (nem baj, de a jelvény szám „piros” = lejárt) |
| **lila** #8A62CC | „megnézem úgy, mint…” nézet-sáv | `.viewas-bar` (login.css:117), PDF-állapot ikon (docgen.js:1785), `.btn-purple` (halott) | nem (egyértelmű) — 3 használat |
| **kék** #5A6FD6 | link / információ | bejelentkező kártya (login.css:74-83), `.bk-link` (cases.css:686), docgen aktív állapot (docgen.js:1782), „ma” tétel (cases.css:130) | enyhén: link + aktív + azonosító-szín |
| **pala** #6478A8 | semleges / másodlagos | `.btn-secondary` (tokens.css:80), semleges számláló (cases.css:545), `.hs-alert--soft` | nem |
| **#21474f** (márka-sötét, nincs token) | szerkezet | fejléc, aktív nézetgomb + keret (transfers.css:11, 31-35), aktív fül-szöveg (cases.css:355), `.nu-tile__cim` | 10 nyers használat; nincs token |
| **muted** #6E9298 | másodlagos szöveg | 204 szövegszín-használat + tiltott állapot, placeholder, ikon, címke | az aktív/inaktív megkülönböztetésben is (inaktív fül) |

**Próba-sáv** (`.proba-bar`, login.css:108-115): `background: var(--c-amber)`, fehér 12px szöveg, `padding 5px 12px`. **Nézet-sáv** (`.viewas-bar`, login.css:117): ugyanaz a komponens, `background: var(--c-purple)`. Nem sticky (fejléc alatt folyó elem, index.html:85-86), a fejléc `z-index:10`, a tab-nav 9.

**Állapotszín dekorációként:** a zöld egyszerre a „Generálás” fő gomb ÉS a siker színe (`.toast.success`, `.badge`, progress) ⇒ egy fő gomb „sikeresnek” látszik; a teal a nem-hibás fókusz/kijelölés/hover is. A `--c-border`-t halvány háttérként (13×) és szövegszínként (3×) is használják.

### 3.2 Státusz-tint párok (token nélkül, ismétlődnek)

| Jelentés | bg / fg | Hol (azonos pár!) |
|---|---|---|
| siker | `#E3F3E7` / `#1F6B36` | `.dash-pill--green` (cases.css:586), `.es-chip.is-on` (registry.css:434), `.tv-chip--paid` (transfers.css:95), `.hs-szakasz--igen` (hosszabbitas.css:42), „Igen” opció (hosszabbitas.css:65) |
| figyelmeztetés | `#FDF3DD` / `#8A6410` vagy `#7A4A0E` | `.dash-pill--amber` (cases.css:587), `.es-chip.is-warn` (registry.css:436), `.tv-chip--open` (transfers.css:94), `.bk-warn`, `.bk-tag.is-warn`, `.cv-teendo` (cases.css:679, 691, 732) |
| hiba | `#FBE9E9` / `#8C2020` | `.dash-pill--red` (cases.css:588), `.hs-szakasz--nem`, `.hs-alert` (hosszabbitas.css:43, 48), `.hs-opt--nem`, `.hs-eros` |
| info/jóváhagyva | `#E9F5F2` / `#21474f` vagy `#1F6B57` | `.bk-ok` (cases.css:678), `.bk-tag` (cases.css:690), `.cv-batch` (cases.css:649) |

### 3.3 Gradiens, glassmorphism, dekoratív animáció

| Tény | Hely |
|---|---|
| Gradiens: **1** (avatar `linear-gradient(135deg,#3BBFA6,#2B8A76)`, két nyers szín) | app.css:109 |
| `backdrop-filter: blur(3px)`: **2** (dialog-overlay, cp-overlay) | tokens.css:146, client-picker.css:26 |
| `filter: brightness()` hover/active gombokon: tokens.css:75-76, client-picker.css:295, 385 | |
| `@keyframes`: `toast-in` (tokens.css:226, `.2s`), `dialog-pop` (app.css:852, `.18s cubic-bezier(.22,.68,0,1.2)` — túllövéses „rugó”), `ef-focus-pulse` (registry.css:490, `1.4s` háttér-pulzus mezőfókuszra) | |
| Dekoratív hover-mozgás: `.dg-onboard-step:hover { translateX(2px) }` (app.css:727); ikon-forgatás `rotate(-90deg)` (app.css:847) | |
| `animation:` használat: app.css:672 (`toast-in` a `.dg-result-card`-on), app.css:857 (dialog), registry.css:488 | |

### 3.4 Disabled-állapot (8 különböző átlátszóság)

`.btn:disabled` .45 (tokens.css:77), `.sidebar-btn:disabled` .4 (app.css:242), `.rg-bulk .btn[disabled]` .4 (registry.css:42), `.cv-stepbtn:disabled` .35 (cases.css:322), `.nu-tile[disabled]` .5 (cases.css:641), `.bk-step--off` .5 (cases.css:659), `.cv-export:disabled` .6 (transfers.css:45), `.hs-opt:has(input:disabled)` .45 (hosszabbitas.css:67), `.dg-onboard-step.disabled` .45 (app.css:735). Értékek: .35 / .4 / .45 / .5 / .6.

### 3.5 Transition-lista (32 deklaráció)

Időtartam: `.12s` ×20, `.15s` ×18, `.2s` ×5, `.1s` ×2, `.3s` ×1, `.35s` ×1. Tulajdonság: background 14, border-color 8, color 7, opacity 4, box-shadow 4, width 3, transform 2, filter 2. Nincs `transition: all`. Layout-tulajdonság: `width` (progress, app.css:537, tokens.css:139, cases.css:696) és `left` (docgen.js kapcsoló). `prefers-reduced-motion` nincs.

## 4. Kontraszt (WCAG 2.2, sRGB relatív luminancia)

Képlet: L = 0,2126·R + 0,7152·G + 0,0722·B (lineárisra alakított csatornákkal), arány = (L1+0,05)/(L2+0,05). Küszöb: 4,5:1 normál szöveg; 3:1 nagy szöveg (≥18,66px félkövér / ≥24px), UI-komponens határ és fókuszjelző. Az app UI-szövege 9–15px ⇒ gyakorlatilag mind „normál szöveg”, a 3:1 küszöb csak ikonra/határra/fókuszra érvényes. Rgba/opacity értékeket a tényleges háttérre kevertem. **91 mért pár, ebből 62 bukik.** (A mérés a tokens.css-beli értékekből történt, kódszámítás, nem képernyőmérés.)

### 4.1 A kért párok

| Pár | Előtér / háttér | Arány | Küszöb | Eredmény |
|---|---|---|---|---|
| Fő szöveg / oldalháttér | #1A3238 / #F2F8F7 | 12,55 | 4,5 | OK |
| Fő szöveg / kártya | #1A3238 / #FFF | 13,49 | 4,5 | OK |
| **Muted / oldalháttér** | #6E9298 / #F2F8F7 | **3,14** | 4,5 | **BUKIK** |
| **Muted / kártya (fehér)** | #6E9298 / #FFF | **3,37** | 4,5 | **BUKIK** |
| **Muted / oldalsáv** | #6E9298 / #E4EFED | **2,87** | 4,5 | **BUKIK** |
| Muted / `--c-border` háttér (`.badge-muted`, `.sidebar-step-badge`) | #6E9298 / #C6DFDB | 2,41 | 4,5 | BUKIK |
| Muted ×0,7 opacity oldalsáv-cím (9px) | #91AEB2 / #E4EFED | 2,01 | 4,5 | BUKIK |
| Üres állapot (`.empty-state` opacity .7, 13px dőlt) | #9AB3B7 / #FFF | 2,21 | 4,5 | BUKIK |
| **Fő gomb felirat** (`.btn-primary`) | #FFF / #3DA68C | **2,99** | 4,5 | **BUKIK** |
| Fő gomb hover (brightness 1,07) | #FFF / #41B296 | 2,61 | 4,5 | BUKIK |
| Fő gomb active (.94) | #FFF / #399C84 | 3,35 | 4,5 | BUKIK |
| `.btn-ghost` felirat (zöld) / kártya | #3DA68C / #FFF | 2,99 | 4,5 | BUKIK |
| `.btn-ghost` felirat / oldalháttér | #3DA68C / #F2F8F7 | 2,78 | 4,5 | BUKIK |
| `.btn-ghost` határ / kártya (UI 3:1) | #C6DFDB / #FFF | 1,40 | 3 | BUKIK |
| **Letiltott fő gomb** (opacity .45) | #FFF → #A8D7CB | 1,59 | – | WCAG 1.4.3 kivétel (inaktív komponens); csak tájékoztató |
| **Próba-sáv** (12px) | #FFF / #C27822 | **3,50** | 4,5 | **BUKIK** |
| **Nézet-sáv, lila** (12px) | #FFF / #8A62CC | **4,47** | 4,5 | **BUKIK (0,03-mal)** |
| Toast alap | #FFF / #1A3238 | 13,49 | 4,5 | OK |
| **Toast siker** | #FFF / #3DA68C | 2,99 | 4,5 | **BUKIK** |
| **Toast hiba** | #FFF / #D95555 | 3,90 | 4,5 | **BUKIK** |
| **Toast figyelmeztetés** | #FFF / #C27822 | 3,50 | 4,5 | **BUKIK** |
| **Fókuszgyűrű zöld** / kártya | #3DA68C / #FFF | **2,99** | 3 | **BUKIK (0,01-gyel)** |
| Fókuszgyűrű zöld / oldalháttér | #3DA68C / #F2F8F7 | 2,78 | 3 | BUKIK |
| Fókuszgyűrű zöld / oldalsáv | #3DA68C / #E4EFED | 2,54 | 3 | BUKIK |
| Fókuszgyűrű teal (cases) / kártya | #2BAAAA / #FFF | 2,83 | 3 | BUKIK |
| Fókuszgyűrű teal / oldalháttér | #2BAAAA / #F2F8F7 | 2,63 | 3 | BUKIK |
| Fókuszgyűrű kék (`.user-card`) / fehér | #5A6FD6 / #FFF | 4,49 | 3 | OK |
| **Input határ** `.field-input` / kártya (UI 3:1) | #C6DFDB / #FFF | **1,40** | 3 | **BUKIK** |
| Input `:focus` határ zöld / fehér | #3DA68C / #FFF | 2,99 | 3 | BUKIK (a gyűrű kikapcsolva, lásd 5.) |
| **Fül inaktív** (`.tab-btn`) | #6E9298 / #FFF | **3,37** | 4,5 | **BUKIK** |
| **Fül aktív** (`.tab-btn.active`, 13px/600) | #3DA68C / #FFF | **2,99** | 4,5 | **BUKIK** |
| Aktív fül aláhúzás (UI 3:1) | #3DA68C / #FFF | 2,99 | 3 | BUKIK |
| `.cv-tab` inaktív | #6E9298 / #F2F8F7 | 3,14 | 4,5 | BUKIK |
| `.cv-tab.is-active` | #21474F / #FFF | 10,10 | 4,5 | OK |
| `.cv-viewbtn.is-active` | #FFF / #21474F | 10,10 | 4,5 | OK |
| `.cv-viewbtn` inaktív | #1A3238 / #FFF | 13,49 | 4,5 | OK |

### 4.2 Egyéb mért párok (bukók és figyelemre méltók)

| Pár | Arány | Eredmény |
|---|---|---|
| Fehér / teal gomb, jelvény (10px `.cv-viewbtn__badge`) #2BAAAA | 2,83 | BUKIK |
| Fehér / piros `.btn-danger`, `.tab-btn__badge` (10px) #D95555 | 3,90 | BUKIK |
| Fehér / pala `.btn-secondary` #6478A8 | 4,38 | BUKIK |
| Fehér / kék `.btn-blue`, avatar #5A6FD6 | 4,49 | BUKIK (0,01-gyel) |
| Fehér / lila `.btn-purple` #8A62CC | 4,47 | BUKIK |
| Fehér / zöld `.badge` (10px) | 2,99 | BUKIK |
| Hiba-szöveg piros / fehér (12px: `.bk-err`, `.ef-field-error`, `.is-late`) | 3,90 | BUKIK |
| Hiba-szöveg piros / oldalháttér | 3,63 | BUKIK |
| Piros / `#FBE4E4` (`.cv-teendo.is-late`, cases.css:734) | 3,22 | BUKIK |
| Borostyán szöveg / fehér (`.dash-stat__hint` 10px, `.ws-card-warning` 10px) | 3,50 | BUKIK |
| Teal szöveg / fehér (`.dash-row__go` 10,5px, rendezett fejléc) | 2,83 | BUKIK |
| Kék link `.bk-link` / fehér | 4,49 | BUKIK (0,01-gyel) |
| Zöld szöveg / fehér (`.dg-summary-chip--tpl`, `.ef-id-row.is-current`) | 2,99 | BUKIK |
| Placeholder (muted) / fehér | 3,37 | BUKIK |
| Táblázat-fejléc (`.data-table th` 11px muted) / c-bg | 3,14 | BUKIK |
| `.ws-card-title` (10px muted) / #FAFDFD | 3,30 | BUKIK |
| Fejléc sötét #21474F alatt: `.app-logo__sub` fehér .40 / `.header-excel-path` .38 / `.header-verzio` .45 / `.header-bc-item` .5 | 3,04 / 2,88 / 3,42 / 3,84 | BUKIK (mind 11px) |
| Fejléc: `.header-mentes` .6 / `.header-user` .65 / `#header-username`, `#logout-btn` .75 | 4,78 / 5,34 / 6,50 | OK |
| `#ffb4a8` mentési hiba a fejlécen | 5,94 | OK |
| Kártya/ keret `#C6DFDB` a `#F2F8F7`-en, ill. `#FFF`-en (`.ws-card`, `.tab-nav`) | 1,30 / 1,40 | dekoratív határ; BUKIK, ha a komponens azonosítását szolgálja (WCAG 1.4.11) |
| Státusz-tintek: `#1F6B36/#E3F3E7` 5,67; `#8A6410/#FDF3DD` 4,87; `#8C2020/#FBE9E9` 7,66; `#7A4A0E/#FDF3DD` 6,77; `#1F6B57/#E9F5F2` 5,70; `#21474F/#E9F5F2` 9,05; `#8A5A12/#FDF6E8` 5,50; `#A33A3A/#FCEDED` 5,73; hosszabbítás-sávok (`#3E5068`, `#7A5A00`, `#8A4A0C`, `#8C1F1F`, `#5E0D0D`, `#FFF/#2B2B2B`) 5,80–14,16 | | mind OK |

Jó hír: a státusz-tint (sötét szöveg világos tinten) rendszer és a hosszabbítás-sáv mind átmegy; a bukás a **tokenekből** ered: muted szöveg + fehér szöveg telített állapotszínen + zöld fókusz.
Egyetlen szó a számokról: a „muted” szöveg (145 CSS + 59 JS használat, tipikusan 10–12px) a leggyakoribb bukás, a fő gomb/toast 2,99:1 a legszembetűnőbb.

## 5. Fókusz

### 5.1 Szabályok

| Szabály | Hely | Hatás |
|---|---|---|
| Globális `:focus-visible { outline: 2px solid var(--c-green); outline-offset: 2px; }` | app.css:806-809 | minden elemre; zöld #3DA68C (2,54–2,99:1, lásd 4.) |
| `.btn:focus-visible` + `box-shadow 0 0 0 4px rgba(61,166,140,.15)` | app.css:810-814 | |
| `.sidebar-btn`, `.tab-btn` `:focus-visible` offset −2px | app.css:815-820 | |
| `.field-input:focus-visible, .field-select:focus-visible { outline: none }` | app.css:821-824 | a globális gyűrű KIKAPCSOLVA |
| `.field-input:focus { border-color: green; box-shadow: 0 0 0 3px rgba(61,166,140,.12) }` | tokens.css:238 | 1px határszín-csere + 12%-os glória |
| `.field-select:focus { border-color: green }` | tokens.css:270 | **csak** 1px határszín-csere (#C6DFDB → #3DA68C), nincs glória |
| `.dg-tpl-search:focus` (outline none: app.css:569) | app.css:573-576 | zöld határ + .10 glória |
| `.cv-tr:focus-visible` teal 2px, offset −2px | cases.css:247 | |
| `.eh-input:focus` teal 2px, offset −1px | cases.css:423 | `:focus`, nem `:focus-visible` |
| `.nu-tile` `outline: none` + border teal + shadow | cases.css:638-640 | |
| `.user-card:focus` kék 2px (offset 1px) | login.css:75 | `:focus`, egérkattintásra is látszik |
| `.tv-input:focus { border-color teal; background bg; outline: none }` | transfers.css:138 | 1px teal határ (2,63:1) |
| `.cv-dhead__link:focus-visible` | cases.css:298 | szín (teal) + aláhúzás |
| `.tab-btn[accesskey]:focus-visible::after` gyorsbillentyű-felirat | app.css:797-803 | fókuszkor megjelenik az „(Alt+n)” |
| `button { outline: none }` (globális reset) | tokens.css:55 | a globális `:focus-visible` (specificitás 0,1,0 > 0,0,1) felülírja, és ténylegesen ez menti meg a gombokat |
| client-picker: `.cp-search:focus-within` (határ+glória), de saját `:focus-visible` nincs; a `.cp-btn`, `.cp-tb-btn`, `.cp-icon-btn`, táblasor a globális szabályra támaszkodik | client-picker.css:91, 97 | |

### 5.2 `outline: none` / `outline: 0` — 12 előfordulás

app.css:569 (`.dg-tpl-search`), app.css:823 (`.field-input/.field-select :focus-visible`), cases.css:639 (`.nu-tile` hover/focus), registry.css:533 (`.eh-recent-row:hover,:focus`), tokens.css:55 (`button`), tokens.css:235 (`.field-input`), tokens.css:267 (`.field-select`), transfers.css:138 (`.tv-input:focus`), client-picker.css:97 (`.cp-search input`), :338 (`.cp-popup-filter-row` select/input), :349 (`.cp-popup-value-search input`), :405 (`.cp-views-save input`).

### 5.3 Hol tűnik el (vagy gyengül) a fókusz

| Elem | Fájl:sor | Pótlás | Értékelés |
|---|---|---|---|
| `.eh-recent-row:focus` | registry.css:533 | csak `background: rgba(61,166,140,.08)` | **gyakorlatilag nincs** (8% zöld tint ≈ 1,0:1); a `:focus` (0,2,0) a globális `:focus-visible`-t is elnyomja |
| `.field-select:focus` | tokens.css:270, app.css:821-824 | 1px határszín-csere, nincs glória | gyenge (2,99:1 határ; billentyűs gyűrű kikapcsolva) |
| `.field-input:focus-visible` | app.css:821-824, tokens.css:238 | 1px zöld határ + 12% glória | gyenge (a glória ≈ nem érzékelhető; határ 2,99:1) |
| `.dg-tpl-search:focus` | app.css:569-576 | zöld határ + .10 glória | gyenge |
| `.tv-input:focus` | transfers.css:138 | teal 1px határ (átlátszó helyett) + bg-csere | gyenge (2,63:1) |
| client-picker inputok (szűrő-popup, érték-keresés, nézetmentés) | client-picker.css:338-352, 405-408 | `border-color: var(--cp-blue)` (=zöld) | gyenge |
| `.nu-tile` | cases.css:638-640 | 2px teal határ + árnyék | közepes (teal 2,83:1) |
| `.user-card:focus` | login.css:75 | kék gyűrű | jó (4,49:1), de `:focus` nem `:focus-visible` |
| Gombok, fülek, sidebar, táblasorok | app.css:806-820 | zöld 2px gyűrű | van, de 2,54–2,99:1 (bukik a 3:1-en) |

Konklúzió: **nincs olyan elem, ahol minden fókuszjel eltűnne**, kivéve az `.eh-recent-row`-t (tint). A mezők fókuszjele ~1px határszín-csere, ami az egyetlen jel gyenge kontraszttal; a gyűrű zöldje a 3:1 alatt van (2,99:1 fehéren, 2,78:1 az oldalháttéren).

Egyéb, a fókuszhoz kapcsolódó tény: a megosztott dialógus (`showDialog`, app.js:99) nem tesz `role="dialog"`/`aria-modal`-t (a `grep` ezeket csak a `vendor/client-picker.js:925`-ben találta), és `Escape`-kezelést a `grep` csak a `client-picker.js:843` és `docgen.js:868` (kontextmenü) alatt talál (? — más billentyű-kezelés máshol lehet); fókuszcsapda nincs a kódban (?). A toast konténer (`index.html:132`) nem `aria-live` (0 találat az egész repóban).

## 6. Komponensek

### 6.1 Gombok

| Komponens | Definíció | Változatok / használat |
|---|---|---|
| `.btn` + változatok | tokens.css:65-89 | `-primary` (zöld) 76 használat, `-ghost` 120, `-sm` 195, `-secondary` 9, `-danger` 8, `-teal` 2, `-lg` 1, `-full` 1, **`-blue`/`-purple`/`-amber` 0 (halott)** |
| `.btn` állapot | tokens.css:75-77 | hover: `filter: brightness(1.07)`, active `.94`, disabled `opacity .45`; **nincs `:focus`-specifikus bg** |
| `#logout-btn` (felülbírálja `.btn.btn-ghost.btn-sm`-et) | app.css:119-132 | 10× `!important`: egy külön „halvány fejléc-gomb” |
| Fül-gomb `.tab-btn` | app.css:147-178 | aláhúzásos, zöld aktív |
| `.sidebar-btn` | app.css:220-244 | átlátszó listagomb |
| `.group-filter-btn` | app.css:331-344 | pirula (radius 12), aktív=zöld |
| `.cv-viewbtn` | transfers.css:15-35 | kitöltött aktív (#21474F) |
| `.cv-tab` | cases.css:347-357 | „mappafül”, teal aktív csík |
| `.cv-stepbtn` | cases.css:316-322 | 24×24 négyzetes |
| `.cv-export` | transfers.css:38-45 | halvány szegélyes gomb |
| `.cv-filter` (+ `--allapot`, `--kapcsolo`) | cases.css:~180-203 | szűrő-pirula, szaggatott keret az állapot-szűrőn |
| `.dash-stat` (gomb) | cases.css:531 | számláló-csempe gomb |
| `.nu-tile` | cases.css:631 | nagy csempegomb |
| `.header-bell` | hosszabbitas.css:76 | kerek ikon-gomb, 30px |
| **`.cp-btn`** (+`-ghost`, `-primary`), **`.cp-tb-btn`**, **`.cp-icon-btn`**, `.cp-popup-actions button`, `.cp-views-save button` | client-picker.css:61, 108, 288-301, 371, 409 | **a `.btn`-nek külön, párhuzamos gombrendszere** (12px, radius 5–6, `filter:brightness`) |

**Duplikátum:** két teljes gomb-család (`.btn` tokens.css:65 vs `.cp-btn` client-picker.css:288) azonos funkcióra; legalább 9 további „gomb-szerű” osztály saját méretezéssel; a `.btn-sm` (4px 10px, 11px) ≈ 22–25px magas (?; a `line-height` a UA stíluslaptól függ), a 24×24 px-es minimum (WCAG 2.5.8) határán.

### 6.2 Táblázatok

| Komponens | Definíció | Megjegyzés |
|---|---|---|
| `.data-table` | app.css:377-405 | `border-collapse: collapse`, font 12px, th 11px muted `#F2F8F7`, td `nowrap` + `max-width:180px`, zebra `nth-child(even)`, hover `rgba(61,166,140,.07)`; 16 használat |
| `.cv-table` | cases.css:219-224 | a `.data-table`-ra épül, de felülírja a td-t (white-space normal, max-width none) |
| `.cp-table` | client-picker.css:162 | `border-collapse: separate`, `table-layout: fixed`, saját fejléc `#fff` (nem `--c-bg`), saját hover (`#EEF7F5`), kijelölés (`#E5F4F0`, `#DBF0EA`, `#D9EDE8`, `#CFEAE3`); saját checkbox és sor-sorszám oszlop |
| `.tv-table` | transfers.css:~125 | szerkeszthető cellák (`.tv-input`) |
| `.bk-dlg-table`, `.hs-elozmeny`, regisztry tábla-stílusok | cases.css:699, hosszabbitas.css:71, registry.css | |
| Sorállapot-jelzés | cases.css:241-243, hosszabbitas.css:15-28 | inset-box-shadow csík + szövegszín; zebra + hover + selected + cursor összefésülve (`:nth-child(even)` specificitás-háború, cases.css:244-246) |

**Duplikátum:** 4 külön táblázat-stílus (`.data-table`, `.cv-table`, `.cp-table`, `.tv-table`), eltérő fejléc-háttérrel, zebrával, hover-/kijelölés-színnel; `font-variant-numeric: tabular-nums` csak 9 cellán (lásd 9.).

### 6.3 Űrlapmezők

| Komponens | Definíció | Jellemzők |
|---|---|---|
| `.field-input` | tokens.css:229 | padding 7px 10px, radius `--radius-sm`, border `--c-border`, bg `#fff`, outline none; 70 használat |
| `.field-select` | tokens.css:261 | ugyanaz, fókusz csak szín; 15 használat |
| `.date-field` (+`__cal`) | tokens.css:244-258 | maszkolt szöveg + natív naptár-ikon |
| `.eh-input` | cases.css:417 | 12px, padding 3px 6px, teal fókusz (outline) |
| `.tv-input` | transfers.css:131 | 12px, 4px 6px, radius 5, átlátszó határ |
| `.dg-tpl-search` | app.css:565 | 12px, 6px 10px 6px 30px (ikon), radius `--radius-sm` |
| `.cp-search input`, `.cp-popup-filter-row select/input`, `.cp-popup-value-search input`, `.cp-views-save input` | client-picker.css:96, 333, 345, 402 | radius 5px, 12px, 5px 8px, `--cp-blue` fókusz |
| `.login-pin-row input` | login.css:94 | `.field-input` + 15px, betűköz |
| `.cf-field`, `.ef-field` (felirat+mező) | cases.css:456, registry.css:130 | két külön felirat-mező csomag (`span` vs `.ef-label`, 11px muted) |
| Checkbox/radio | tokens.css:203 (15px), app.css:308 (14px), client-picker.css:260 (14px), :358 (13px) | `accent-color` zöld (`--cp-blue` = zöld) — 4 méret |

**Duplikátum:** 6 szöveges input-definíció 6 különböző méret/radius/fókusz-kombinációval (padding 7×10 / 3×6 / 4×6 / 6×10 / 5×8; radius 6 / 5; fókusz outline / border / border+glória); `.ef-field--locked .field-input` (login.css:125) és `.ef-field--mirrored .field-input` (registry.css:212) két külön „csak olvasható” stílus; tiltott input szürke `#f3f4f6` (login.css:126, nyers szín).

### 6.4 Kártyák / panelek / csempék

| Komponens | Definíció | Radius | Árnyék | Háttér / szegély |
|---|---|---|---|---|
| `.card` | tokens.css:92 | 10 (`--radius-md`) | `--shadow-sm` | #fff, 1px border (≈15 JS-használat) |
| `.ws-card` | app.css:261 (+488 felülírás) | 14 (`--radius-lg`) | `0 1px 4px …06` | #fff |
| `.dash-block` | cases.css:570 | 10 | – | `--c-bg`, bal 3px szín |
| `.dash-stat` | cases.css:531 | 10 | – | `--c-bg`, bal 3px szín |
| `.dash-ok` | cases.css:560 | 10 | – | `--c-bg`, bal 3px zöld |
| `.es-tile` | registry.css:443 | ? (az 1 sor nem látszott) | – | bal 4px szín |
| `.es-card` | registry.css:460 | 8 | – | |
| `.nu-tile` | cases.css:631 | `var(--radius-lg, 10px)` | hover `0 2px 12px` | 2px border |
| `.login-card` | login.css:37 | 12 | – | `--c-surface` (nem létezik) |
| `.user-card` | login.css:63 | 9 | – | |
| `.bk-step` | cases.css:657 | 8 | aktív: teal glória | |
| `.ct-todo` | cases.css:720 | 8 | – | `--c-card` |
| `.cd-hossz` | cases.css:706 | 6 | – | |
| `.dg-result-card` | app.css:663 | 10 (`--radius-md`) | – | állapot-tint |
| `.dg-onboard-step` | app.css:712 | 10 | hover `--shadow-sm` | #fff |

**Duplikátum:** legalább 14 kártya-szerű komponens, 6 különböző sugárral (6, 8, 9, 10, 12, 14), 3 féle „kiemelő csík” (bal 3px `border-left` + `box-shadow inset 3px` + `box-shadow inset 4px`), kártya-árnyék 2 különböző (a token ≠ a `.ws-card` árnyéka). `.sidebar-section-title` (app.css:210, 657), `.workspace-col` (258, 480), `.ws-card` (261, 488) **kétszer definiált ugyanabban a fájlban**.

### 6.5 Jelvények / címkék / pirulák (badge/chip/pill/tag)

| Komponens | Definíció | Radius | Méret | Szín |
|---|---|---|---|---|
| `.badge` (+`-green`, `-muted`) | tokens.css:111 | 10 | 20px mag., 10px bold | zöld / `--c-border` |
| `.tab-btn__badge` | cases.css:508 | 9 | 17px mag., 10px | piros |
| `.cv-viewbtn__badge` | transfers.css:29 | 8 | 16px, 10px | teal |
| `.header-bell__n` | hosszabbitas.css:83 | 8 | 16px, 10px | piros |
| `.hs-uj` | hosszabbitas.css:96 | 8 | 10px | zöld |
| `.sidebar-step-badge` | app.css:636 | 50% | 16px, 9px | border / zöld |
| `.dg-summary-chip` | app.css:588 | 10 | 11px, 3px 9px | `--c-bg` + border |
| `.dash-pill` | cases.css:582 | 11 | 11px, 3px 9px, 600 | státusz-tint |
| `.hs-chip` | hosszabbitas.css:31 | 11 | 11px, 3px 9px, 600 | sáv-szín |
| `.es-chip` | registry.css:430 | 10 | 11px, 2px 9px, 600 | státusz-tint |
| `.tv-chip` | transfers.css:90 | 10 | 10,5px, 2px 8px | státusz-tint |
| `.bk-chip` | cases.css:675 | 10 | 11,5px, 1px 8px | `--c-bg` |
| `.bk-tag` | cases.css:690 | 6 | 10px, 0 5px | tint |
| `.cv-batch` | cases.css:647 | 8 | 10px, 0 6px | tint+zöld keret |
| `.cv-teendo` | cases.css:730 | 8 | 10,5px | tint |
| `.sv-tag`, `.ml-tag` | registry.css:278, 517 | 3 | 10px mono | `--c-bg` |
| `.group-filter-btn` | app.css:331 | 12 | 11px, 3px 10px | `--c-border`/zöld |
| `.cp-chip` | client-picker.css:135 | ? | | fehér + zöld keret |

**Duplikátum:** ≥17 jelvény-/pirula-definíció, radius 3/6/8/9/10/11/12/50%; a „státusz-pirula” (zöld/borostyán/piros tint) 4-szer külön írva (`.dash-pill`, `.es-chip`, `.tv-chip`, `.hs-chip`) közel azonos, de nem azonos méretekkel (padding 3px 9px / 2px 9px / 2px 8px; font 11 / 11 / 10,5px; radius 11 / 10 / 10).

### 6.6 Modál / dialógus / lebegő rétegek

| Komponens | Definíció | Radius | Árnyék | z-index | Overlay |
|---|---|---|---|---|---|
| `.dialog-overlay` + `.dialog-box` | tokens.css:143-170 (+ app.css:856 animáció) | 14 | `0 8px 40px …22` | 1000 | `rgba(26,50,56,.45)` + blur(3px) |
| `.cp-overlay` + `.cp-dialog` | client-picker.css:23-50 | 14 (`--cp-radius-lg`) | `0 1px 3px, 0 12px 40px …18` | 1000 | **azonos** `rgba(26,50,56,.45)` + blur(3px) |
| `.login-overlay` | login.css:6 | 12 (`.login-card`) | – | 9000 | `--c-bg` (nem függöny) |
| `.cp-popup` | client-picker.css:304 | 10 | `0 4px 24px …18` | 1500 | – |
| `.cv-tipusszuro__lista` (`<details>`) | cases.css:208 | 8 | `0 4px 14px rgba(0,0,0,.12)` | 20 | – |
| JS kontextmenü `.bev-ctx-menu` | docgen.js:845-848 (inline) | 8 | `0 4px 16px rgba(0,0,0,.14)` | 9999 | – |

A `.dialog-box`: fejléc `border-top: 3px solid zöld`, `resize: both`, húzható (`makeDraggable`, app.js:111), `min-width 340px`, `max-height 88vh`. Nincs `<dialog>`, `showModal`, `popover`, `::backdrop` (0 találat). **Duplikátum:** 2 teljes overlay+doboz család, 5 külön lebegő-felület stílus, 3 különböző árnyék-alapszín (`rgba(26,50,56)`, `rgba(33,71,79)`, `rgba(0,0,0)`).

### 6.7 Toast

Egy definíció: `#toast-container` + `.toast` (tokens.css:207-226): alap `--c-text` háttér; `.success` zöld, `.error` piros, `.warn` borostyán; `max-width 340px`; fehér szöveg. JS: `window.toast` (app.js:61-68): 2,8 s (4 s hiba), automatikus eltűnés, nincs bezárógomb, nincs `aria-live`/`role` (0 találat). A mellette élő **inline üzenet-komponensek**: `.dg-result-card` (success/error, app.css:663-682), `.bk-ok` / `.bk-warn` (cases.css:678-679), `.hs-alert` (hosszabbitas.css:46-50), `.dash-ok`, `.ef-field-error` (registry.css:137), `.bk-err` (cases.css:672) — **≥7 különböző inline-üzenet stílus**, egyik sem a toast színeit használja (a toast telített háttér + fehér szöveg; az inline: halvány tint + sötét szöveg).

### 6.8 Üres állapot (11 definíció)

`.empty-state` (app.css:408; dőlt, `opacity:.7`, 13px), `.dg-summary-empty` (app.css:615), `.ct-empty` (cases.css:10), `.cv-empty` (cases.css:275), `.eh-empty` (**cases.css:438 ÉS registry.css:374 — két eltérő definíció ugyanarra az osztálynévre**), `.ef-empty` (registry.css:143), `.es-none` (registry.css:475), `.tv-empty` (transfers.css:129), `.login-empty` (login.css:100; ikonos), `.cp-empty` (client-picker.css:265; 60px padding, cím+alcím). Betűméret 11 / 11,5 / 12 / 13px; a legtöbb dőlt + muted (kontraszt: 3,1–3,4:1, a `.empty-state` opacity .7-tel 2,1–2,2:1). Egyetlen közös üres-állapot komponens nincs.

### 6.9 Sávok

| Komponens | Hely | Jellemző |
|---|---|---|
| `.proba-bar` | login.css:108 | amber, fehér, 12px, közép, nem sticky |
| `.viewas-bar` | login.css:117 | ugyanaz lila háttérrel + `.btn` fehér keret |
| `.cv-viewbar` | transfers.css:9 | `--c-sidebar` háttér, alul 2px #21474F |
| `.tab-nav` | app.css:135 | sticky `top: var(--header-h)`, z 9 |
| `.app-header` | app.css:20 | #21474F, sticky, z 10, 52px |
| `.cv-tabs` | cases.css:342 | `--c-sidebar`, mappafül |
| `.cp-header`, `.cp-footer…` | client-picker.css:53 | |

### 6.10 Fülek — 3 + 1 különböző minta

| Minta | Definíció | Aktív jelzés |
|---|---|---|
| `.tab-btn` | app.css:147 | zöld szöveg + 2px zöld aláhúzás (fent) |
| `.cv-tab` | cases.css:347 | mappafül, 3px teal inset felső csík, szöveg #21474F 700 |
| `.cv-viewbtn` | transfers.css:15 | kitöltött #21474F gomb |
| `.cv-filter`, `.group-filter-btn` | cases.css, app.css:331 | pirula-kapcsoló |

Három, egymásba ágyazott navigációs szint (`.tab-btn` → `.cv-viewbar` → `.cv-tabs`) három különböző aktív-jelölési nyelvvel (zöld aláhúzás / sötét kitöltés / teal felső csík).

## 7. Modern CSS

| Funkció | Használat | Hely |
|---|---|---|
| `:has()` | **igen, 7 sor** | cases.css:146, 382, 383, 384; hosszabbitas.css:65, 66, 67 |
| `:is()` | igen, 4 sor | cases.css:382, 383, 660, 668 |
| `:where()` | nem | – |
| `:not()`, `:focus-visible`, `:focus-within` | igen (focus-visible 10 sor, focus-within 1) | app.css:803-822, cases.css:247, 298, 638; client-picker.css:91 |
| CSS nesting | **nem** (0) | – |
| `@layer` | **nem** (0) | – |
| container query (`@container`) | **nem** (0) | – |
| `color-mix()` | **nem** (0) | – |
| `clamp()` | **nem** (0) | – |
| `min()` / `max()` | `min()` 2 sor | registry.css:417, 418 |
| logikai tulajdonságok (`margin-inline`, `inline-size`, `padding-block`…) | **nem** (0) — de `inset` shorthand van | tokens.css:144 stb. |
| `<dialog>` / `::backdrop` / `popover` | **nem** (0) | – |
| `@supports` | nem | – |
| `dvh`/`svh` | nem (csak `vh`) | |
| `accent-color` | igen, 6 | app.css:308, tokens.css:204, client-picker.css:260, 261, 358 |
| `aspect-ratio`, `text-wrap`, `scroll-snap` | nem | – |
| CSS grid / `minmax` / `auto-fill` | igen | registry.css:124-126 stb. |
| `<details>`/`<summary>` natív lenyíló | igen | cases.css:204-207 |
| `@media (prefers-*)`, `forced-colors` | **nem** (0) | – |

Kézenfekvő helyek (csak tény): a `:has()`-t használják, tehát a célböngésző támogatja; az `rgba(61,166,140,.xx)` zöld-tint 19-szer van kézzel kevert alfával (a `color-mix(in srgb, var(--c-green) N%, transparent)` itt kézenfekvő lenne); az 17 `!important` (főleg `#logout-btn`, app.css:119-131) rétegezéssel (`@layer`) kiváltható; a `.cv-table` ↔ `.data-table` felülírása (cases.css:224), a `hosszabbitas.css` ↔ `client-picker.css` sorrendi harc (hosszabbitas.css:20-23) rétegezésért „kiált”; a 2 overlay-t (`.dialog-overlay`, `.cp-overlay`) `<dialog>` + `::backdrop` lefedné; a `.cp-popup`/`.cv-tipusszuro__lista` popover/anchor jellegű; az `.ef-grid` / `.cf-grid` / `.nu-grid` már konténer-szélességfüggők (a „dokkolt ablak” szöveg a cases.css-ben többször szerepel, de `@media`-val kezelik: container query nincs).

## 8. Töréspontok

### 8.1 Minden szélesség-függő szabály

| Szélesség | Fájl:sor | Hatás |
|---|---|---|
| `max-width: 700px` | cases.css:137 | `.ct-window__marks` 9px |
| `max-width: 1000px` | cases.css:476 | `.cv-search` teljes sor; `.cv-table` th/td padding 8px; oszlopszélességek 34% / 20%; `.cv-t__nev` 12px |
| `max-width: 700px` | cases.css:486 | `.cv-step__num` eltűnik |
| `max-width: 780px` | cases.css:490 | `.cf-grid` 1 oszlop |
| `max-width: 760px` | cases.css:624 | `.dash-row__go` eltűnik; `.dash-stat` flex-basis 100px |
| `max-width: 640px` | cases.css:644 | `.nu-grid` 1 oszlop |
| `max-width: 760px` | cases.css:682 | `.bk-gen` 1 oszlop |
| `max-width: 760px` | transfers.css:165 | `.tv-side` 180px, `.tv-ref` 140px |
| `print` | hosszabbitas.css:104 | sáv-színek nyomtatáshoz |
| **`min-width: 920px`** (nem media) | app.css:16 | `.app-root` — az Ügyek fülön `:has()`-szal feloldva (cases.css:146) |
| `min-width: 620px` | registry.css:102 (`.ef-wrap`), :332 (`.xio-wrap`) | |
| `min-width: 560px` | registry.css:300, 323, 408 | |
| `min-height: 560px` + `height: calc(100vh − 48px)` | client-picker.css:46-47 | `.cp-dialog` |

Nincs `min-width` típusú `@media`, nincs 1000 px fölötti töréspont, nincs magasság-alapú (`max-height`) media query. Az app.css-ben (858 sor) **egyetlen** `@media` sincs.

### 8.2 Mi történik a négy szélességen (kódból következtetve, nem renderelve: ?)

Megfelelések: 911 px = 1366 px @150%; 1093 px = 1366 px @125%; 1280 px = 1920 px @150%; 1536 px = 1920 px @125%. Böngészőablak-magasság (a böngésző saját sávja nélkül): 1366×768 @150% ≈ 512 − ~70 (? böngésző-felület) ≈ 440 CSS px; @125% ≈ 614 − ~85 ≈ 530 px; 1920×1080 @150% ≈ 720 − 70 ≈ 650; @125% ≈ 864 − 85 ≈ 780 px.

| CSS-szélesség | Elrendezés a CSS alapján |
|---|---|
| **911 px** | `max-width: 1000px` aktív (csak az Ügyek fülön releváns: `.cv-search` külön sor, szűkebb cellák). A 780/760/700/640 szabályok NEM aktívak. **`.app-root { min-width: 920px }` (app.css:16) érvényes a Dokumentumok és Nyilvántartás fülön ⇒ 9 px vízszintes görgetés (`html, body { overflow: auto }`, app.css:3)**; az Ügyek fülön feloldva (cases.css:146). Oldalsáv 228 → munkaterület 683 px (padding 20×2 ⇒ 643 px), `.ef-wrap { min-width: 620 }` éppen belefér. Magasság ≈440 px: `--header-h` 52 + `--tabnav-h` 48 = 100 px sticky ⇒ a fennmaradó ≈340 px; `.rg-table-wrap max-height: calc(100vh − 260px)` ≈180 px (~5 sor), `#rg-list .cp-table-wrap calc(100vh − 330px)` ≈110 px (~3-4 sor); `.cp-dialog min-height: 560px` > viewport-magasság ⇒ függőlegesen kilóg (? az overlay görgethetősége nincs ellenőrizve). |
| **1093 px** | semmilyen `@media` nem aktív (a legnagyobb 1000). Oldalsáv 228 → munkaterület 865 px. Magasság ≈530 px: a sticky fejléc+fülsor 100 px = a viewport ~19%-a. |
| **1280 px** | mint 1093 px, munkaterület 1052 px. `.dash` `max-width: 1150px`, `.bk-body` 1100px még nem korlátoz. Magasság ≈650 px. |
| **1536 px** | mint fent; munkaterület 1308 px; `.dash` (1150) és `.bk-body` (1100) **bal-igazítva marad**, jobbra üres sáv (~158–208 px); `.cp-dialog max-width 1280px` ⇒ a gyűjtő-ablak kisebb a viewportnál. Magasság ≈780 px. |

Összefoglalva: a szélesség-érzékeny tervezés kizárólag az Ügyek fülre (cases.css/transfers.css) koncentrálódik; a Dokumentumok, Nyilvántartás és Beállítások fül egyetlen töréspont nélkül, fix 228 px oldalsávval és `min-width`-ekkel készült.

## 9. Betűtípus

| Tény | Hely |
|---|---|
| `body { font-family: var(--font-sans); font-size: 13px; line-height: 1.5 }` | tokens.css:42-48 |
| `--font-sans`: "Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, Arial, sans-serif — csak rendszerbetű; komment: „az app hálózat nélkül, céges gépen is helyesen jelenik meg” | tokens.css:34-35 |
| `--font-serif`: Georgia — kizárólag a logóhoz (`.app-logo`, dőlt 22px) | app.css:39 |
| `--font-mono`: Cascadia Mono, Consolas — fejléc-útvonal, kód-címkék (`.sv-key`, `.sv-tag`) | app.css:81; registry.css:234, 251, 273, 279 |
| **Webfont: nincs.** `@font-face` 0, `<link>` betűtípusra 0. A `vendor/carlito-fonts.js` PDF-gyártáshoz (pdf-lib/fontkit), nem a UI-hoz | |
| **`vendor/client-picker.css` `'DM Sans', "Segoe UI", …`** — a DM Sans nincs betöltve (a céges gépen valószínűleg nincs telepítve) ⇒ de ha telepítve van, a ClientPicker overlay más betűvel jelenik meg, mint az app | client-picker.css:32, 313 |
| Nem tokenes betűtípus-hivatkozások: `Consolas, monospace` (registry.css:367), `ui-monospace, Consolas, monospace` (client-picker.css:102, 422), `monospace` / `Consolas,monospace` inline (docgen.js:570, naming.js:98), nyomtatási ablak `Calibri, Arial` (allapot.js:271, hosszabbitas-view.js:344) | |
| **`font-variant-numeric: tabular-nums`: 9 deklaráció** — cases.css:252 (`.cv-td--date`), :271 (`.cv-id b`), :323 (`.cv-step__num`); registry.css:88 (`.rg-stat b`), :164 (`.ef-id-period`), :337 (`.xio-summary b`), :388 (`.eh-date`); transfers.css:159 (`.tv-log__at`); client-picker.css:361 (`.cp-count`) | |
| NINCS tabular-nums: `.data-table td`, `.cp-table td` (a fő nyilvántartás-tábla számoszlopai, dátumok), `.dash-stat__num` (22px), `.badge`/`.tab-btn__badge` számlálók, `.tv-no`, `.dash-row__meta` (dátumok) | ? (a fő ClientPicker-táblában a számjegy-szélesség a Segoe UI Variable alapértelmezése, ami arányos) |
| `font-weight` használat: 400 / 500 / 600 / 700 (126 deklaráció; 61× 600, 34× 700) | |
| `letter-spacing` + `text-transform: uppercase` + 9–11px kombináció: 20+ címke (`.section-label`, `.sidebar-section-title`, `.ws-card-title`, `.bk-subtitle`, `.eh-panel`, `.es-tile__k`…) | tokens.css:101; app.css:210, 278; cases.css:393; registry.css:452 |

## 10. Számokban (a válasz összefoglalójához)

| Mutató | Érték |
|---|---|
| Tokenek száma / halott (0 használat) | 30 / 0 (1 csak a tokens.css-ben él: `--shadow-md`; 4 halott komponens-osztály) |
| Nem létező token hivatkozás | 4 (`--c-surface` ×3, `--c-amber-bg`, `--c-warn`, `--bg`) |
| Szín tokenizáltság | ~71% (699 `var(--c-*)` : 280 nyers) |
| Nyers szín előfordulás / különböző | 280 / 124 (84 csak 1×); 69 hex nem tokenérték (a #fff nélkül) |
| Térköz tokenizáltság | ~10% (63 / 658 deklaráció); skálán 302/755 = 40% |
| Sugár / árnyék / font-size / z-index tokenizáltság | 16% / 9% / 0% / 0% |
| Különböző font-size / radius / z-index | 18 / 10 nyers + 3 token / 11 |
| ≤10px font-size deklaráció | 64 (15,6%) |
| Inline stílus a JS-ben | 273 attribútum + 54 `.style.` + 2 `<style>` |
| `!important` | 17 (app.css 11) |
| Sötét mód / reduced-motion / forced-colors | 0 / 0 / 0 |
| `@media` | 9 szélesség-alapú (mind `max-width` ≤1000px) + 1 print; app.css-ben 0 |
| Kontraszt: mért pár / AA-bukás | 91 / 62 (fő gomb 2,99; toast siker 2,99, hiba 3,90, warn 3,50; muted 3,14–3,37; próba-sáv 3,50; nézet-sáv 4,47; fókuszgyűrű 2,54–2,99) |
| Komponens-duplikátumok | gomb 2 család (+9 gomb-szerű), tábla 4, input 6, kártya ≥14 (6 sugár), jelvény/pirula ≥17, modál 2 család + 5 lebegő stílus, üres állapot 11, inline-üzenet ≥7, navigációs aktív-jelölés 3 nyelv; ugyanaz a selector 2× definiálva: 7 (`.sidebar-section-title`, `.workspace-col`, `.ws-card`, `.dialog-box`, `.cv-view`, `.eh-head`, `.eh-empty`) |
| Modern CSS | `:has()` 7, `:is()` 4, `min()` 2; nesting/@layer/container/color-mix/clamp/logikai/`<dialog>` 0 |
