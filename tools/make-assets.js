#!/usr/bin/env node
// Generates the favicon set and the social share image from site.config.json and the screenshots.
//   cd tools && npm run assets
// Writes ../favicon.svg, ../favicon-32.png, ../apple-touch-icon.png, ../icon-192.png, ../icon-512.png and ../images/og-image.jpg (1200x630).
'use strict';
const fs = require('fs'), path = require('path');
const SITE = path.join(__dirname, '..'), cfg = JSON.parse(fs.readFileSync(path.join(SITE, 'site.config.json'), 'utf8'));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const MARK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#0F3D2A"/><path d="M14 14h12v4h-8v8h-4zM50 14v12h-4v-8h-8v-4zM14 50V38h4v8h8v4zM50 50H38v-4h8v-8h4z" fill="#B3B349"/><path d="M22 33l7 7 13-15" stroke="#EAF2EC" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';

(async () => {
  fs.writeFileSync(path.join(SITE, 'favicon.svg'), MARK + '\n');
  const { chromium } = require('playwright-core');
  let browser; for (const channel of ['msedge', 'chrome']) { try { browser = await chromium.launch({ channel }); break; } catch (e) { /* next */ } }
  if (!browser) throw new Error('Microsoft Edge or Google Chrome is needed.');
  const page = await browser.newPage();

  for (const [file, size, pad] of [['favicon-32.png', 32, 0], ['apple-touch-icon.png', 180, 0], ['icon-192.png', 192, 0], ['icon-512.png', 512, 0]]) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<html><body style="margin:0;background:transparent">${MARK.replace('<svg ', `<svg width="${size}" height="${size}" style="display:block;padding:${pad}px" `)}</body></html>`);
    await page.screenshot({ path: path.join(SITE, file), omitBackground: file !== 'apple-touch-icon.png' });
  }

  // inlined as data: URLs, because a page built from a string may not load local files
  const data = (p, type) => `data:${type};base64,` + fs.readFileSync(p).toString('base64');
  const img = n => data(path.join(SITE, 'images', 'screens', n), 'image/webp');
  const font = data(path.join(SITE, 'fonts', 'inter-latin-wght-normal.woff2'), 'font/woff2');
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.setContent(`<!doctype html><html><head><style>
    @font-face{font-family:Inter;src:url("${font}") format("woff2");font-weight:100 900}
    body{margin:0;width:1200px;height:630px;overflow:hidden;font-family:Inter,sans-serif;color:#EAF2EC;
      background:radial-gradient(900px 420px at 85% -10%,#1D5A3E 0%,transparent 60%),linear-gradient(160deg,#0F3D2A,#0A2219)}
    .copy{position:absolute;left:64px;top:70px;width:430px}
    .brand{display:flex;align-items:center;gap:14px;font-weight:800;font-size:30px}
    .brand svg{width:56px;height:56px}
    h1{font-size:50px;line-height:1.08;letter-spacing:-.02em;margin:44px 0 20px;color:#fff}
    h1 em{font-style:normal;color:#B3B349}
    p{font-size:22px;line-height:1.4;color:#B6C8BC;margin:0}
    .laptop{position:absolute;left:540px;top:92px;width:620px}
    .laptop .s{border:12px solid #0E1512;border-bottom-width:18px;border-radius:16px 16px 4px 4px;overflow:hidden;box-shadow:0 30px 70px rgba(0,0,0,.45)}
    .laptop .b{height:16px;margin:0 -36px;border-radius:0 0 22px 22px/0 0 14px 14px;background:linear-gradient(#D7DDD5,#9AA39A)}
    .phone{position:absolute;left:1020px;top:268px;width:150px;border:7px solid #0E1512;border-radius:26px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.5)}
    img{display:block;width:100%}
    .note{position:absolute;left:64px;bottom:40px;font-size:15px;color:#B6C8BC}
  </style></head><body>
    <div class="copy"><div class="brand">${MARK}<span>${esc(cfg.appName)}</span></div>
      <h1>Know who is in, and when, <em>without the paper register.</em></h1>
      <p>Staff attendance by QR code, on your own server.</p></div>
    <div class="laptop"><div class="s"><img src="${img('dashboard-dark-1440.webp')}"></div><div class="b"></div></div>
    <div class="phone"><img src="${img('phone-confirm-light-780.webp')}"></div>
    <div class="note">Fictional demo data</div>
  </body></html>`);
  await page.evaluate(() => Promise.all([...document.images].map(i => i.decode())).then(() => document.fonts.ready));
  const png = await page.screenshot();
  const jpg = await page.evaluate(async src => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = 1200; c.height = 630; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/jpeg', 0.86); }, 'data:image/png;base64,' + png.toString('base64'));
  fs.writeFileSync(path.join(SITE, 'images', 'og-image.jpg'), Buffer.from(jpg.split(',')[1], 'base64'));
  await browser.close();
  console.log('Icons and share image written.');
})().catch(e => { console.error(e); process.exit(1); });
