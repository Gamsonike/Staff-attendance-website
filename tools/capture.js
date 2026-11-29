#!/usr/bin/env node
// Re-runnable screenshot capture for the marketing site.
//
//   cd tools && npm install && npm run capture
//
// 1. Snapshots the app's last commit (APP_DIR, default C:\attendance; APP_REF, default HEAD). The app folder is only read.
// 2. Builds the FICTIONAL demo database (demo-db.js) in a temp folder.
// 3. Starts the app on DEMO_PORT (default 3107; 3000 is refused) against that database, with no .env file.
// 4. Drives the installed Microsoft Edge (or Chrome) with playwright-core and captures every screen in light and dark.
// 5. Writes optimised WebP (two widths, for srcset) and a PNG fallback to ../images/screens/, plus manifest.json
//    with the width, height and alt text of every image. Raw captures stay in tools/.out/raw for review.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawn, execFileSync } = require('child_process');
const { snapshot, OUT } = require('./lib/app-snapshot');
const OFFSET = require('./lib/demo-clock').computeOffset();   // demo app and browser both run at 10:52 on the latest weekday
const demoNow = () => Date.now() + OFFSET;

const PORT = +(process.env.DEMO_PORT || 3107);
if (PORT === 3000) { console.error('Port 3000 is the real app. Choose another DEMO_PORT.'); process.exit(1); }
const BASE = `http://127.0.0.1:${PORT}`;
const DEST = path.join(__dirname, '..', 'images', 'screens'), RAW = path.join(OUT, 'raw');

// Every capture: name, viewport, device scale, who is signed in, what to do, and the alt text used on the site.
const DESKTOP = { width: 1440, height: 900 }, PHONE = { width: 390, height: 844 }, TABLET = { width: 1180, height: 820 };
const SHOTS = [
  { name: 'phone-signin', vp: PHONE, dsf: 2, as: null, alt: 'Phone sign-in screen asking for a Staff ID or phone number and a PIN' },
  { name: 'phone-confirm', vp: PHONE, dsf: 2, as: 'staff', scan: true, alt: 'Phone screen confirming a successful sign-in with the time' },
  { name: 'entrance', vp: TABLET, dsf: 1, kiosk: true, alt: 'Entrance display showing the rotating QR code and the 6-digit code that changes every 45 seconds' },
  { name: 'dashboard', vp: DESKTOP, dsf: 1, as: 'admin', tab: 'dash', full: false, alt: 'Live attendance dashboard for a fictional company: present, absent, late and working-now counts, attendance ledger and charts' },
  { name: 'monthly', vp: DESKTOP, dsf: 1, as: 'admin', tab: 'mon', alt: 'Monthly report with days present, hours, late days, overtime and attendance percentage per person, with CSV, Excel and PDF download buttons' },
  { name: 'staff', vp: DESKTOP, dsf: 1, as: 'admin', tab: 'staff', scrollTo: 'input[placeholder^="Search by name"]', alt: 'Staff screen: add a person with Staff ID, role, department and shift, and the list of staff' },
  { name: 'departments', vp: DESKTOP, dsf: 1, as: 'admin', tab: 'dept', alt: 'Departments screen with optional working hours per department' },
  { name: 'roster', vp: DESKTOP, dsf: 1, as: 'admin', tab: 'roster', alt: 'Weekly roster showing who works which shift' },
  { name: 'corrections', vp: DESKTOP, dsf: 1, as: 'admin', tab: 'corr', scrollTo: 'h2:has-text("Waiting for your decision")', alt: 'Corrections waiting for a decision, with the requested times and the reason' },
  { name: 'audit', vp: DESKTOP, dsf: 1, as: 'admin', tab: 'audit', alt: 'Audit log listing who changed what and when, with filters' },
  { name: 'messages', vp: DESKTOP, dsf: 1, as: 'admin', tab: 'msgs', alt: 'Messages screen where an admin manages the daily quotes, reflection questions and birthday wishes' },
];
const THEMES = ['light', 'dark'];

const wait = ms => new Promise(r => setTimeout(r, ms));
const hotp = (key, counter) => { const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(counter)); const h = crypto.createHmac('sha1', key).update(b).digest(), o = h[19] & 15; return String((((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, '0'); };
const b32dec = s => { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = ''; for (const c of s) bits += A.indexOf(c).toString(2).padStart(5, '0'); const o = []; for (let i = 0; i + 8 <= bits.length; i += 8) o.push(parseInt(bits.slice(i, i + 8), 2)); return Buffer.from(o); };

async function portFree(port) { return new Promise(res => { const s = require('net').createServer().once('error', () => res(false)).once('listening', () => s.close(() => res(true))).listen(port, '127.0.0.1'); }); }

async function main() {
  if (!(await portFree(PORT))) throw new Error(`Port ${PORT} is busy. Set DEMO_PORT to a free port.`);
  const snap = snapshot();
  execFileSync(process.execPath, [path.join(__dirname, 'demo-db.js')], { stdio: 'inherit', env: { ...process.env, DEMO_OFFSET_MS: String(OFFSET) } });
  const creds = JSON.parse(fs.readFileSync(path.join(OUT, 'demo-credentials.json'), 'utf8'));

  const env = { ...process.env, PORT: String(PORT), DB_FILE: creds.db_file, TZ_NAME: 'Africa/Accra', ENV_FILE: path.join(OUT, 'no-such.env'), TRUST_PROXY: 'false', NODE_ENV: 'development', DEMO_OFFSET_MS: String(OFFSET) };
  for (const k of ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'MAIL_FROM', 'APP_MODE', 'SIM_DATE']) delete env[k];
  env.APP_URL = 'https://attendance.example.com';   // what the entrance QR encodes: a reserved example domain, never this machine
  const server = spawn(process.execPath, ['--require', path.join(__dirname, 'lib', 'demo-clock.js'), 'server.js'], { cwd: snap.dir, env, stdio: ['ignore', 'pipe', 'pipe'] });
  server.stderr.on('data', d => process.stderr.write('[app] ' + d));
  const stop = () => { try { server.kill(); } catch (e) { /* gone */ } };
  process.on('exit', stop);
  for (let i = 0; ; i++) { try { if ((await fetch(BASE + '/healthz')).ok) break; } catch (e) { /* starting */ } if (i > 60) throw new Error('The demo app did not start.'); await wait(250); }
  console.log(`Demo app (commit ${snap.sha}) on ${BASE}`);

  const { chromium } = require('playwright-core');
  let browser; for (const channel of ['msedge', 'chrome']) { try { browser = await chromium.launch({ channel }); break; } catch (e) { /* try the next */ } }
  if (!browser) throw new Error('Neither Microsoft Edge nor Google Chrome could be started.');
  fs.mkdirSync(RAW, { recursive: true }); fs.mkdirSync(DEST, { recursive: true });

  let step = Math.floor(demoNow() / 30e3);   // a two-step code works once, so each admin sign-in uses a fresh 30-second step
  async function signIn(ctx, who) {
    const id = who === 'admin' ? creds.admin : creds.scan_demo;
    const r = await (await ctx.request.post(BASE + '/api/login', { data: { id, pin: creds.pin } })).json();
    if (r.need_totp) {
      while (Math.floor(demoNow() / 30e3) <= step) await wait(1000);
      step = Math.floor(demoNow() / 30e3);
      const res = await ctx.request.post(BASE + '/api/login/totp', { data: { ticket: r.ticket, code: hotp(b32dec(creds.totp_secret), step) } });
      if (!res.ok()) throw new Error('Two-step sign-in failed: ' + (await res.text()));
    } else if (r.error) throw new Error(r.error);
  }

  const raw = [];
  for (const theme of THEMES) {
    const ctxs = {};
    const ctxFor = async (vp, dsf, who) => {
      const key = vp.width + 'x' + dsf + (who || '');
      if (ctxs[key]) return ctxs[key];
      const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: dsf, reducedMotion: 'reduce', colorScheme: theme, locale: 'en-GB', timezoneId: 'Africa/Accra' });
      await ctx.clock.install({ time: new Date(demoNow()) });
      await ctx.addInitScript(t => { try { localStorage.setItem('theme', t); } catch (e) { /* ignore */ } }, theme);
      if (who) await signIn(ctx, who);
      return (ctxs[key] = ctx);
    };
    for (const s of SHOTS) {
      if (s.scan && theme === 'dark') { /* the sign-in happens once (one per day); the dark confirmation re-uses the same record */ }
      const ctx = await ctxFor(s.vp, s.dsf, s.as), page = await ctx.newPage();
      if (s.kiosk) { await page.goto(`${BASE}/kiosk.html?key=${creds.kiosk_key}`); await page.waitForSelector('#img svg'); }
      else {
        await page.goto(BASE + '/');
        await page.waitForLoadState('networkidle');
        if (s.tab) { await page.click(`[data-t="${s.tab}"]`); await page.waitForLoadState('networkidle'); }
        if (s.scan) {
          const already = await page.evaluate(async () => (await (await fetch('/api/my')).json()).some(r => r.time_in && r.date === new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Accra' }).format(new Date())));
          if (!already) {
            const code = (await (await ctx.request.get(`${BASE}/api/kiosk?key=${creds.kiosk_key}`)).json()).code;
            await page.fill('#c', code); await page.click('#go'); await page.waitForSelector('#m:not([hidden])');
          } else {
            await page.evaluate(() => { const m = document.querySelector('#m'); if (m) { m.hidden = false; m.className = 'msg ok'; } });
            const t = await page.evaluate(async () => (await (await fetch('/api/my')).json())[0].in_local);
            await page.evaluate(t => { document.querySelector('#m').textContent = 'Signed in at ' + t + '. Have a great day!'; }, t);
          }
        }
      }
      await page.evaluate(() => { if (document.activeElement) document.activeElement.blur(); window.scrollTo(0, 0); return document.fonts && document.fonts.ready; });
      if (s.scrollTo) await page.locator(s.scrollTo).first().evaluate(el => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 140));
      await wait(1200);
      const file = path.join(RAW, `${s.name}-${theme}.png`);
      await page.screenshot({ path: file, fullPage: false, animations: 'disabled', caret: 'hide' });
      raw.push({ ...s, theme, file }); console.log('captured', path.basename(file));
      await page.close();
    }
    for (const c of Object.values(ctxs)) await c.close();
  }

  // ---- optimise in the browser itself: WebP at two widths + one PNG fallback (no image library needed) ----
  const conv = await (await browser.newContext()).newPage();
  const manifest = {};
  for (const r of raw) {
    const src = 'data:image/png;base64,' + fs.readFileSync(r.file).toString('base64');
    const cssW = r.vp.width, widths = [...new Set([cssW * r.dsf, Math.round(cssW * r.dsf / 2)])].sort((a, b) => a - b);
    const out = await conv.evaluate(async ({ src, widths, fallbackW }) => {
      const img = new Image(); img.src = src; await img.decode();
      const enc = (w, type, q) => { const h = Math.round(img.naturalHeight * w / img.naturalWidth), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h); return { w, h, data: c.toDataURL(type, q) }; };
      return { webp: widths.map(w => enc(w, 'image/webp', 0.82)), png: enc(fallbackW, 'image/png') };
    }, { src, widths, fallbackW: Math.min(...widths) });
    const base = `${r.name}-${r.theme}`, entry = { alt: r.alt, theme: r.theme, width: out.png.w, height: out.png.h, webp: [], png: `images/screens/${base}.png` };
    for (const v of out.webp) { const f = `${base}-${v.w}.webp`; fs.writeFileSync(path.join(DEST, f), Buffer.from(v.data.split(',')[1], 'base64')); entry.webp.push({ src: `images/screens/${f}`, w: v.w, h: v.h }); }
    fs.writeFileSync(path.join(DEST, base + '.png'), Buffer.from(out.png.data.split(',')[1], 'base64'));
    manifest[base] = entry;
  }
  fs.writeFileSync(path.join(DEST, 'manifest.json'), JSON.stringify({ app_commit: snap.sha, captured: new Date().toISOString(), note: 'Fictional demo data (tools/demo-db.js). Re-run: cd tools && npm run capture', images: manifest }, null, 2));
  await browser.close(); stop();
  console.log(`Wrote ${Object.keys(manifest).length} images to images/screens/`);
}
main().catch(e => { console.error(e); process.exit(1); });
