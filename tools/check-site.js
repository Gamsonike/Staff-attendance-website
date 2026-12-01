#!/usr/bin/env node
// Site checks:  cd tools && npm run check
//  - every local link, image, srcset entry and #anchor exists
//  - no requests to other websites (third parties) except mailto: and the site's own address
//  - WCAG contrast of the colour pairs the stylesheet uses (text 4.5:1, large text and UI parts 3:1)
//  - no "Nova" anywhere; where the app name placeholder appears
//  - each page in a real browser at 320, 390, 768, 1024, 1440 and 1920 px, light and dark: no sideways scrolling,
//    nothing fails to load, no console errors, and the Tab order reaches the main links
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const SITE = path.join(__dirname, '..'), cfg = JSON.parse(fs.readFileSync(path.join(SITE, 'site.config.json'), 'utf8'));
const pages = fs.readdirSync(SITE).filter(f => f.endsWith('.html'));
let fails = 0; const bad = m => { fails++; console.log('  FAIL ' + m); };

// ---------- links ----------
console.log('Links and resources');
const ids = {}; for (const p of pages) ids[p] = new Set([...fs.readFileSync(path.join(SITE, p), 'utf8').matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
const external = new Set();
for (const p of pages) {
  const html = fs.readFileSync(path.join(SITE, p), 'utf8'), refs = [];
  for (const m of html.matchAll(/\s(?:href|src|action)="([^"]+)"/g)) refs.push(m[1]);
  for (const m of html.matchAll(/\scontent="(https?:[^"]+)"/g)) refs.push(m[1]);
  for (const m of html.matchAll(/\ssrcset="([^"]+)"/g)) for (const s of m[1].split(',')) refs.push(s.trim().split(/\s+/)[0]);
  for (const r of refs) {
    if (/^(mailto|data):/.test(r)) continue;
    if (/^https?:\/\//.test(r)) { if (!r.startsWith(cfg.siteUrl) && !r.startsWith('https://schema.org')) external.add(p + ' -> ' + r); continue; }
    if (!/^[#./a-z0-9_-]/i.test(r) || r.includes(' ') || /^\d/.test(r) || !/[./#]/.test(r)) continue;   // meta content values etc.
    if (r.startsWith('0;')) continue;
    const [file, hash] = r.split('#'), target = file || p;
    if (file && !fs.existsSync(path.join(SITE, file))) bad(`${p}: missing ${r}`);
    else if (hash && target.endsWith('.html') && !ids[target].has(hash)) bad(`${p}: no #${hash} in ${target}`);
  }
}
try { if (!require('./build-hero').check()) bad('index.html hero is out of date with data/hero-slides.json: cd tools && npm run hero'); else console.log('  Hero slider matches data/hero-slides.json.'); } catch (e) { bad('hero slider: ' + e.message); }
if (external.size) { console.log('  Requests to other websites:'); for (const e of external) console.log('   ', e); fails++; } else console.log('  No requests to other websites.');

// ---------- contrast ----------
console.log('Contrast');
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const pairs = [
  // light theme
  ['light text on page', '#12211A', '#F4F6F0', 4.5], ['light text on card', '#12211A', '#FFFFFF', 4.5], ['light text on panel', '#12211A', '#E9EEE6', 4.5],
  ['light muted on page', '#45574C', '#F4F6F0', 4.5], ['light muted on card', '#45574C', '#FFFFFF', 4.5], ['light muted on panel', '#45574C', '#E9EEE6', 4.5],
  ['light link on page', '#1A5632', '#F4F6F0', 4.5], ['light link on panel', '#1A5632', '#E9EEE6', 4.5], ['light button text', '#FFFFFF', '#1A5632', 4.5],
  ['light kicker (olive) on page', '#5E5E10', '#F4F6F0', 4.5], ['light kicker on panel', '#5E5E10', '#E9EEE6', 4.5],
  ['light warning text', '#5C4300', '#FFF4D6', 4.5], ['light input border on card', '#6E7F73', '#FFFFFF', 3], ['light focus ring on page', '#1A5632', '#F4F6F0', 3],
  ['tag text on panel (light)', '#45574C', '#E9EEE6', 4.5],
  // dark theme
  ['dark text on page', '#EAF2EC', '#07140E', 4.5], ['dark text on card', '#EAF2EC', '#0C1D15', 4.5], ['dark text on panel', '#EAF2EC', '#12281D', 4.5],
  ['dark muted on page', '#A8BCAF', '#07140E', 4.5], ['dark muted on card', '#A8BCAF', '#0C1D15', 4.5], ['dark muted on panel', '#A8BCAF', '#12281D', 4.5],
  ['dark link on page', '#D4D47A', '#07140E', 4.5], ['dark link on panel', '#D4D47A', '#12281D', 4.5], ['dark button text', '#0B1A12', '#B3B349', 4.5],
  ['dark warning text', '#F1DC9A', '#2A2410', 4.5], ['dark input border on card', '#5E7D6A', '#0C1D15', 3], ['dark focus ring on page', '#D4D47A', '#07140E', 3],
  // forest bands (hero, footer, step numbers, "Available" badge): same in both themes
  ['hero heading', '#FFFFFF', '#0F3D2A', 4.5], ['hero text (muted)', '#B6C8BC', '#0F3D2A', 4.5], ['hero text on darkest', '#B6C8BC', '#0A2219', 4.5],
  ['hero kicker / accent', '#B3B349', '#0F3D2A', 4.5], ['hero button text', '#0B1A12', '#B3B349', 4.5], ['footer link', '#EAF2EC', '#0A2219', 4.5], ['badge text', '#EAF2EC', '#0F3D2A', 4.5],
  // particle background (styles.css .pbg): averaged worst case under text = base or glow + a full halftone dot + grain + 2% particles, scrim not counted
  ['hero heading over particles', '#FFFFFF', '#1F4938', 4.5], ['hero text over particles', '#B6C8BC', '#1F4938', 4.5], ['hero kicker over particles', '#B3B349', '#1F4938', 4.5],
  ['footer text over particles', '#B6C8BC', '#234B39', 4.5], ['footer link over particles', '#EAF2EC', '#234B39', 4.5],
  // light-section texture (styles.css .section::before): worst point = corner glow peak with a halftone dot on top
  ['light muted on textured panel', '#45574C', '#D6DECC', 4.5], ['light link on textured panel', '#1A5632', '#D6DECC', 4.5], ['light kicker on textured panel', '#5E5E10', '#D6DECC', 4.5],
  ['dark muted on textured panel', '#A8BCAF', '#213626', 4.5], ['dark link on textured panel', '#D4D47A', '#213626', 4.5],
];
for (const [name, fg, bg, min] of pairs) { const r = ratio(fg, bg); if (r < min) bad(`${name}: ${r.toFixed(2)}:1 (needs ${min}:1)`); else console.log(`  ok ${r.toFixed(2).padStart(5)}:1  ${name}`); }

// ---------- words ----------
console.log('Words');
const all = fs.readdirSync(SITE).filter(f => /\.(html|js|css|xml|txt|webmanifest|json|md)$/.test(f));
for (const f of all) if (/nova|wellness/i.test(fs.readFileSync(path.join(SITE, f), 'utf8'))) bad(`"Nova"/"Wellness" found in ${f}`);
const where = {}; for (const f of all) { const n = fs.readFileSync(path.join(SITE, f), 'utf8').split(cfg.appName).length - 1; if (n) where[f] = n; }
console.log(`  "${cfg.appName}" appears in:`, where);

// ---------- browser ----------
(async () => {
  const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml', '.txt': 'text/plain' };
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(SITE, p); if (!f.startsWith(SITE) || !fs.existsSync(f) || f.includes(path.sep + 'tools' + path.sep)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const { chromium } = require('playwright-core');
  let browser; for (const channel of ['msedge', 'chrome']) { try { browser = await chromium.launch({ channel }); break; } catch (e) { /* next */ } }
  console.log('Browser (' + pages.length + ' pages)');
  const shots = path.join(__dirname, '.out', 'site'); fs.mkdirSync(shots, { recursive: true });
  for (const theme of ['light', 'dark']) for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'reduce' });
    for (const p of pages.filter(x => x !== 'demo.html')) {
      const page = await ctx.newPage(), errors = [];
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('requestfailed', r => errors.push('failed ' + r.url()));
      page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
      await page.goto(base + p, { waitUntil: 'networkidle' });
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); } window.scrollTo(0, 0); });
      await page.waitForLoadState('networkidle');
      const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth, broken: [...document.images].filter(i => i.complete && i.offsetParent && !i.naturalWidth).map(i => i.currentSrc) }));
      if (o.sw > o.w) bad(`${p} ${width}px ${theme}: page is ${o.sw}px wide (scrolls sideways)`);
      if (o.broken.length) bad(`${p} ${width}px ${theme}: broken images ${o.broken.join(', ')}`);
      if (errors.length) bad(`${p} ${width}px ${theme}: ${errors.join(' | ')}`);
      if (p === 'index.html' && (width === 390 || width === 1440)) await page.screenshot({ path: path.join(shots, `index-${width}-${theme}.png`), fullPage: true });
      await page.close();
    }
    await ctx.close();
  }
  // keyboard: the skip link comes first, and the menu and theme buttons are reachable
  for (const width of [390, 1440]) {
    const page = await (await browser.newContext({ viewport: { width, height: 900 } })).newPage();
    await page.goto(base + 'index.html');
    const order = [];
    for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); order.push(await page.evaluate(() => { const e = document.activeElement; return (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 30); })); }
    if (!/skip/i.test(order[0])) bad(`keyboard ${width}px: first Tab stop is "${order[0]}", not the skip link`);
    console.log(`  Tab order at ${width}px: ` + order.join(' > '));
    if (width === 390) {
      await page.focus('.menu-toggle'); await page.keyboard.press('Enter');
      if (!(await page.isVisible('#nav-links'))) bad('the mobile menu does not open from the keyboard');
      await page.keyboard.press('Escape');
      if (await page.isVisible('#nav-links')) bad('Escape does not close the mobile menu');
    }
  }
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} problem(s).` : '\nAll checks passed.');
  process.exit(fails ? 1 : 0);
})();
