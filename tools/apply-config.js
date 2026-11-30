#!/usr/bin/env node
// Applies site.config.json (app name, site address, contact email) to every page and file of the site.
//
//   1. edit ../site.config.json      e.g. "appName": "Clockwise"
//   2. cd tools && npm run config     (replaces the old values everywhere, then regenerates the share image and icons)
//
// tools/applied-config.json remembers which values are currently in the files, so the script always knows what to replace.
// It replaces exact text only, in .html, .js, .css, .xml, .txt, .webmanifest and .md files at the top of the site (not tools/).
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const SITE = path.join(__dirname, '..'), CFG = path.join(SITE, 'site.config.json'), APPLIED = path.join(__dirname, 'applied-config.json');
const want = JSON.parse(fs.readFileSync(CFG, 'utf8')), have = JSON.parse(fs.readFileSync(APPLIED, 'utf8'));
for (const k of Object.keys(want)) if (typeof want[k] === 'string') want[k] = want[k].trim();   // a stray space would otherwise end up on every page

const problems = [];
if (!String(want.appName || '').trim()) problems.push('appName is empty');
if (!/^https:\/\/[^/\s]+$/.test(want.siteUrl || '')) problems.push('siteUrl must look like https://www.yourdomain.com (no trailing slash)');
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(want.contactEmail || '')) problems.push('contactEmail is not an email address');
if (problems.length) { console.error('site.config.json: ' + problems.join('; ')); process.exit(1); }

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pairs = [];
for (const k of ['siteUrl', 'contactEmail', 'appName']) if (have[k] !== want[k]) {
  pairs.push([have[k], want[k]]);
  if (esc(have[k]) !== have[k] || esc(want[k]) !== want[k]) pairs.push([esc(have[k]), esc(want[k])]);   // the name as written inside HTML
}
if (!pairs.length) { console.log('Nothing to change: the files already use these values.'); }
else {
  const exts = new Set(['.html', '.js', '.css', '.xml', '.txt', '.webmanifest', '.md']), changed = {};
  for (const f of fs.readdirSync(SITE)) {
    const p = path.join(SITE, f); if (!fs.statSync(p).isFile() || !exts.has(path.extname(f))) continue;
    let t = fs.readFileSync(p, 'utf8'), n = 0;
    for (const [a, b] of pairs) { const parts = t.split(a); n += parts.length - 1; t = parts.join(b); }
    if (n) { fs.writeFileSync(p, t); changed[f] = n; }
  }
  fs.writeFileSync(APPLIED, JSON.stringify(want, null, 2) + '\n');
  console.log('Replaced:', changed);
}
try { execFileSync(process.execPath, [path.join(__dirname, 'make-assets.js')], { stdio: 'inherit' }); }
catch (e) { console.error('The share image and icons were not regenerated (run: npm run assets).'); }
