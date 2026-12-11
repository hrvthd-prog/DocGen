# CLAUDE.md — DocGen

Útmutató AI-asszisztensnek (Claude Code) ehhez a repóhoz. Ez a fájl minden
munkamenet elején automatikusan betöltődik.

## ELŐSZÖR: folytonosság

**Minden session elején olvasd el a [SESSIONS.md](SESSIONS.md) legfelső
bejegyzését** — ez adja a friss állapotot és a nyitott szálakat. A session
**végén szúrj be új bejegyzést** a naplóba (a protokoll a SESSIONS.md-ben van).

## A projekt

Munkavállalói nyilvántartás + `.docx` dokumentumgenerálás idegenrendészeti
ügyintézéshez. Kliensoldali, telepítést nem igénylő app: **vanilla JS,
`file://` protokollról fut**, Chromium-alapú böngésző kell (Firefox/Safari
nem jó — hiányzik a mappaválasztó API). SAP-kiegészítő, nem kiváltó.

A *miért*-et a tervdokumentumok őrzik, mind a `plans/` mappában: `TERV.md` (alapterv),
`TERV-esemenyek.md` (ügykövetés), `TERV-tesztanyag.md`, `TERV-adatbiztonsag.md`,
`TERV-mappaszerkezet.md` (a PDF Műhellyel közös mappaszerkezet + `fs-service`),
`TERV-fiokok.md` (felhasználói fiókok, jogosultsági szintek adatként — megvalósítva
`v10.66` / `v10.83`),
`TERV-pdf-nyomtatvany.md` (kitölthető PDF-sablonok; példa: NEAK NYT.52),
`TERV-tomeges-ugyintezes.md` (tömeges ügy, ügytípus-sablonok, hiánypótló
szerkesztő, legutóbbi változások),
`TERV-egyedi-iratgeneralas.md` (egyedi ügyek iratai az Ügyek listából:
kijelölés, engedélytípusonkénti sablonlista, összesítő ablak),
`TERV-kimenet-es-ugyek.md` (09_OIF_kerelmek mappaszerkezet, adatmappa helye,
ügylista-szűrők, engedélyezés utáni teendők, SAP-táblázat),
`TERV-hosszabbitasi-dontesek.md` (K2-döntések az engedély-hosszabbításról,
sávok, döntésnapló, értesítések — megvalósítva v10.103-ban, az eltérések a 9.
fejezetben),
`TERV-szerver-es-audit.md` (új gép beállítása, IT-audit, szerverre költözés —
**terv, döntésre vár**),
`TERV-belso-szerver.md` (a szerverre költözés **fejlesztési terve**: párhuzamos
mentés a szerveren, fázisok — **jóváhagyásra vár**),
`TERV-felulet-es-kimenet.md` (egyszerű/szakértő felület, DOCX alapértelmezés,
a hamis ütközés javítása — szervertől független; **A1, A2, A4 kész** v10.114-ben,
A3, A5, A6 a `TERV-ux-felulvizsgalat.md` szerint kész),
`TERV-ux-felulvizsgalat.md` (teljes UI/UX-felülvizsgálat: szerepkör-mátrix, képernyőképes
audit, két vizuális irány, design-rendszer, mikroszöveg-szótár, szeletek A2a–A6 — a felület-terv
folytatása; a döntések rögzítve (8. fejezet), **A2a–A6 kész v10.122–v10.136-ban**,
hátravan a céges gépen a kézi próba és a D4 felhasználói próba; mellékletei a
`plans/ux-felulvizsgalat/`, mockupjai a `plans/mockup/` alatt),
`TERV-ux-d-asztali.md` (**D irány, elfogadva**: a DocGen asztali alkalmazásként —
oldalsáv | lista | akta, az apple-design elvei szerint; funkció-leltár → új hely, kattintások
most → cél, szeletek D1–D8; mockup: `plans/mockup-d/D-apple.html`),
`TERV-visszajelzesek-2026-12.md` (a felhasználó 20 visszajelzése, R1–R20 → szeletek V1–V10,
**kész v10.159–v10.168-ban**; a céges gépes próbák a SESSIONS „Nyitott” pontjában),
`TERV-ui-fejlesztesek.md` (globális kereső Ctrl+K-val, az adatlap mint személyközpont, kisebb
UI-rések; szeletek G1–G5, U1–U7 — **kész v10.198–v10.202-ben**, a céges próba hátravan),
`TERV-ui-fejlesztesek-2.md` (2. kör, mért bejárással: nyugtázó gomb, K2-oszlop, kereshető dolgozó az
Új ügyben, kontraszt; szeletek F1–F5 — **kész v10.204–v10.208-ban**, a céges próba hátravan). Felhasználói útmutató:
`docs/UTMUTATO.md`; képernyőkép-próba: `node tools/ui-kepek.js`.
A használat: `README.md`.

## Hol fut?

- **Éles használat és éles adat csak a felhasználó céges gépén** van
  (adatmappa, IndexedDB `docgen_fs`). Fejlesztőgépen (otthoni Windows, VPS
  `/root/DocGen`, felhős session) ne keress éles adatot — ha kell, DevTools-
  konzolos szkriptet adj (mint a `tools/ugyek-bongeszotarbol.js`).
- Böngészős viselkedést (mappaválasztó, File System Access engedély, felület)
  csak ott lehet ellenőrizni: ami a Node-teszteken túl van, azt konkrét, nála
  elvégezhető lépésként írd a SESSIONS.md „Nyitott” pontjába, és ne állítsd,
  hogy működik.
- Linuxon a Windows-only készletek (`docx-pdf`, `frissit`) kihagyják magukat.
  Friss klónban: `git config core.hooksPath tools/hooks` és
  `git config push.followTags true` — enélkül nem lép a verzió, nincs tag.

## Tesztek

```bash
node test/run-all.js          # minden Node-teszt
node test/<név>.test.js       # egy készlet
```

A böngésző-mentes tesztek `vm`-sandboxban töltik be a `vendor/` és `js/`
modulokat (a `window`/`globalThis` mockolva). A docxtemplater-render
DOMParser-t kér, ezért az böngészős tesztben fut (`test/e2e-browser.js`,
`test/formanyomtatvany-check.js`), nem Node alatt. A PizZip Node-ban is
betölthető.

## Git

Commit és push **közvetlenül `main`-re** — ebben a projektben **nincs külön ág
/ PR**. (Egyszemélyes projekt, a branch csak felesleges kerülő.)

**Hibajavítás után a commit és a push automatikus**, ha `node test/run-all.js`
mindent zöldre futtat — nem kell rá rákérdezni. (A javítás a repóban van, nem a
munkakönyvtárban: egy elmaradt commit a következő sessionnek láthatatlan.)
Kivétel: ha a felhasználó az adott menetben kifejezetten kéri, hogy ne legyen.
Piros teszt mellett nincs commit.
