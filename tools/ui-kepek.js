#!/usr/bin/env node
'use strict';

/**
 * Képernyőkép- és akadálymentesség-próba (TERV-ux-felulvizsgalat.md D11, A6).
 * Függőség nélkül: a gépen lévő Chrome/Edge + a Node 24 beépített WebSocketje
 * (Chrome DevTools Protocol). Próba módban (adatmappa nélkül) bejárja a
 * látható füleket négy ablakméretben, és PNG-t ment — így egy szelet előtt
 * és után összevethető a felület.
 *
 *   node tools/ui-kepek.js [--ki <mappa>] [--chrome <exe>] [--axe <axe.min.js>]
 *
 * --axe: ha megadod az axe-core szkriptjét (pl. egy npm-ből letöltött
 * axe.min.js), fülenként kiírja a WCAG 2.2 A/AA-sértések számát is.
 * Az alap kimeneti mappa: ui-kepek/ (a .gitignore kizárja).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');
const arg = (nev, alap) => { const i = process.argv.indexOf(nev); return i > 0 ? process.argv[i + 1] : alap; };
const KI = path.resolve(arg('--ki', path.join(ROOT, 'ui-kepek')));
const AXE = arg('--axe', null);
const CHROME = arg('--chrome', process.env.CHROME || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/opt/pw-browsers/chromium',
].find(p => fs.existsSync(p)));

// Maximalizált ablak a tálca és a böngészőkeret nélkül, CSS pixelben (a terv 0.3 pontja)
const MERETEK = [
  { nev: '1366-125', w: 1093, h: 479 }, { nev: '1366-150', w: 911, h: 377 },
  { nev: '1920-125', w: 1536, h: 729 }, { nev: '1920-150', w: 1280, h: 585 },
];
const PORT_HTTP = 8771, PORT_CDP = 9333;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };

const varj = ms => new Promise(r => setTimeout(r, ms));

function kiszolgalo() {
  const srv = http.createServer((req, res) => {
    const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
    if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    fs.readFile(f, (err, buf) => {
      if (err) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
      res.end(buf);
    });
  });
  return new Promise(r => srv.listen(PORT_HTTP, '127.0.0.1', () => r(srv)));
}

async function cdpKapcsolat() {
  for (let i = 0; i < 50; i++) {
    try {
      const lista = await (await fetch(`http://127.0.0.1:${PORT_CDP}/json/list`)).json();
      const lap = lista.find(t => t.type === 'page');
      if (lap) return lap.webSocketDebuggerUrl;
    } catch { /* a Chrome még indul */ }
    await varj(200);
  }
  throw new Error('A Chrome nem nyitott hibakereső portot.');
}

function cdp(url) {
  const ws = new WebSocket(url);
  let id = 0;
  const varo = new Map();
  const esemenyek = [];
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id && varo.has(d.id)) { const { ok, hiba } = varo.get(d.id); varo.delete(d.id); d.error ? hiba(new Error(d.error.message)) : ok(d.result); }
    else if (d.method) esemenyek.push(d.method);
  };
  const hiv = (method, params = {}) => new Promise((ok, hiba) => { varo.set(++id, { ok, hiba }); ws.send(JSON.stringify({ id, method, params })); });
  const kiertekel = async expr => {
    const r = await hiv('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + ((r.exceptionDetails.exception || {}).description || ''));
    return r.result.value;
  };
  return new Promise(r => { ws.onopen = () => r({ hiv, kiertekel, esemenyek, zar: () => ws.close() }); });
}

(async () => {
  if (!CHROME) throw new Error('Nem találok Chrome-ot vagy Edge-et: add meg a --chrome kapcsolóval.');
  fs.mkdirSync(KI, { recursive: true });
  const srv = await kiszolgalo();
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'docgen-ui-'));
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT_CDP}`, `--user-data-dir=${profil}`,
    '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
  const axeKod = AXE ? fs.readFileSync(AXE, 'utf8') : null;
  const osszesites = [];
  try {
    const c = await cdp(await cdpKapcsolat());
    await c.hiv('Page.enable');
    for (const m of MERETEK) {
      await c.hiv('Emulation.setDeviceMetricsOverride', { width: m.w, height: m.h, deviceScaleFactor: 1, mobile: false });
      await c.hiv('Page.navigate', { url: `http://127.0.0.1:${PORT_HTTP}/index.html` });
      await varj(1500);
      // Próba mód: a belépőképernyő gombja (adatmappa nélkül)
      await c.kiertekel(`(async () => { for (let i = 0; i < 40 && !document.querySelector('#lg-proba'); i++) await new Promise(r => setTimeout(r, 100));
        document.querySelector('#lg-proba')?.click(); await new Promise(r => setTimeout(r, 800)); window.closeDialog && closeDialog(); })()`);
      const fulek = await c.kiertekel(`[...document.querySelectorAll('.tab-btn:not([hidden])')].map(b => b.dataset.tab)`);
      for (const ful of fulek) {
        await c.kiertekel(`document.querySelector('.tab-btn[data-tab="${ful}"]').click()`);
        await varj(500);
        const kep = await c.hiv('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(KI, `${m.nev}-${ful}.png`), Buffer.from(kep.data, 'base64'));
        const sor = { meret: m.nev, ful,
          vizszintesGorgetes: await c.kiertekel('document.documentElement.scrollWidth > innerWidth') };
        if (axeKod && m.nev === '1920-125') {
          await c.kiertekel(`if (!window.axe) { ${axeKod}\n }`);
          sor.axe = await c.kiertekel(`axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] } })
            .then(r => Object.fromEntries(r.violations.map(v => [v.id, v.nodes.length])))`);
        }
        osszesites.push(sor);
      }
    }
    c.zar();
  } finally {
    chrome.kill();
    srv.close();
  }
  fs.writeFileSync(path.join(KI, 'osszesites.json'), JSON.stringify(osszesites, null, 1));
  for (const s of osszesites) {
    console.log(`${s.meret.padEnd(9)} ${s.ful.padEnd(13)} ${s.vizszintesGorgetes ? 'VÍZSZINTES GÖRGETÉS' : 'ok'}${s.axe ? '  axe: ' + JSON.stringify(s.axe) : ''}`);
  }
  console.log(`\n${osszesites.length} kép: ${KI}`);
})().catch(e => { console.error('Hiba:', e.message); process.exit(1); });
