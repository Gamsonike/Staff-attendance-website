#!/usr/bin/env node
// Builds the homepage hero slider from ../data/hero-slides.json into ../index.html, between the hero-slider markers.
//
//   cd tools && npm run hero        rewrite the slider in index.html
//   node build-hero.js --check      exit 1 if index.html is out of date (npm run check runs this too)
//
// All slides are written into the HTML, so the hero keeps one stable height from the first paint (no layout shift) and slide 1
// works without JavaScript. Only slide 1's images load with the page; the others carry data-src / data-srcset, and hero-slider.js
// fills them in just before their slide comes up. Their explicit aspect-ratio keeps the placeholder at the real image's shape. Behaviour and timing (SLIDE_DURATION_MS) live in ../hero-slider.js.
'use strict';
const fs = require('fs'), path = require('path');
const SITE = path.join(__dirname, '..'), DATA = path.join(SITE, 'data', 'hero-slides.json'), INDEX = path.join(SITE, 'index.html');
const START = '<!-- hero-slider:start', END = '<!-- hero-slider:end -->';
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const FALLBACK = { laptop: 'dashboard', phone: 'phone-confirm' };
const SIZES = { laptop: '(max-width: 900px) calc(100vw - 4rem), 640px', phone: '170px', phoneLarge: '(max-width: 900px) 34vw, 220px' };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function render() {
  const { slides } = JSON.parse(fs.readFileSync(DATA, 'utf8'));
  const { images } = JSON.parse(fs.readFileSync(path.join(SITE, 'images', 'screens', 'manifest.json'), 'utf8'));
  const missing = [], problems = [];
  if (!Array.isArray(slides) || slides.length < 1) throw new Error('data/hero-slides.json: "slides" must be a non-empty list');
  slides.forEach((s, i) => { for (const k of ['id', 'eyebrow', 'headline', 'text']) if (!s[k]) problems.push(`slide ${i + 1}: "${k}" is missing`); });
  if (problems.length) throw new Error('data/hero-slides.json: ' + problems.join('; '));
  const n = slides.length;

  // one screenshot in both themes; only the one for the current theme is shown (styles.css .shot-light / .shot-dark)
  function shot(kind, name, sizes, first, slideNo) {
    let use = name, todo = '';
    if (!images[name + '-light'] || !images[name + '-dark']) {
      use = FALLBACK[kind];
      missing.push({ slide: slideNo, name, kind });
      todo = `<!-- TODO: placeholder. Capture "${name}-light" and "${name}-dark" (${kind === 'phone' ? '390x844 at 2x' : '1440x900'}) into images/screens/ with npm run capture, then run npm run hero. -->`;
    }
    return todo + ['light', 'dark'].map(theme => {
      const m = images[`${use}-${theme}`];
      const srcset = m.webp.map(v => `${v.src} ${v.w}w`).join(', ');
      if (first) {
        const load = theme === 'light' ? (kind === 'laptop' ? ' fetchpriority="high" loading="eager"' : ' loading="eager"') : ' loading="lazy"';
        return `<picture class="shot-${theme}"><source type="image/webp" srcset="${srcset}" sizes="${sizes}"><img src="${m.png}" width="${m.width}" height="${m.height}" alt="${esc(m.alt)}"${load} decoding="async"></picture>`;
      }
      return `<picture class="shot-${theme}"><source type="image/webp" data-srcset="${srcset}" sizes="${sizes}"><img src="${BLANK}" data-src="${m.png}" width="${m.width}" height="${m.height}" style="aspect-ratio: ${m.width} / ${m.height}" alt="${esc(m.alt)}" loading="lazy" decoding="async"></picture>`;
    }).join('');
  }

  const out = [];
  slides.forEach((s, i) => {
    const first = i === 0, v = s.visual || {}, layout = ['pair', 'phone', 'laptop'].includes(v.layout) ? v.layout : 'pair';
    const title = first ? `<h1 id="hero-title" class="hero-title">` : `<h2 class="hero-title">`;
    out.push(`        <div class="hero-grid hero-slide${first ? ' is-active' : ''}" id="hero-slide-${i + 1}" data-slide-id="${esc(s.id)}" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${n}"${first ? '' : ' aria-hidden="true" inert'}>`);
    out.push('          <div class="hero-copy">');
    out.push(`            <span class="kicker">${esc(s.eyebrow)}</span>`);
    out.push(`            ${title}${esc(s.headline)}${s.accent ? ` <em>${esc(s.accent)}</em>` : ''}</h${first ? 1 : 2}>`);
    out.push(`            <p class="lead">${esc(s.text)}</p>`);
    out.push(`            <div class="hero-actions"><a class="button button-primary" href="#contact" data-hero-cta>Request a demo</a>${s.link ? `<a class="hero-link" href="${esc(s.link.href)}">${esc(s.link.label)}</a>` : ''}</div>`);
    if (s.note) out.push(`            <p class="hero-note">${esc(s.note)}</p>`);
    out.push('          </div>');
    out.push(`          <div class="hero-visual hero-visual-${layout}">`);
    out.push(`            <div class="device device-laptop"><div class="screen">${shot('laptop', v.laptop || FALLBACK.laptop, SIZES.laptop, first, i + 1)}</div></div>`);
    if (layout !== 'laptop') out.push(`            <div class="device device-phone"><div class="screen">${shot('phone', v.phone || FALLBACK.phone, layout === 'phone' ? SIZES.phoneLarge : SIZES.phone, first, i + 1)}</div></div>`);
    out.push('          </div>');
    out.push('        </div>');
  });

  const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const html = [
    `${START} (generated from data/hero-slides.json by tools/build-hero.js: edit the JSON, then run "cd tools && npm run hero") -->`,
    '      <div class="wrap hero-slider" id="hero-slider" role="region" aria-roledescription="carousel" aria-label="Product features">',
    '      <div class="hero-slides" id="hero-slides" aria-live="off">',
    ...out,
    '      </div>',
    '      <div class="hero-controls">',
    `        <button class="hero-btn hero-pause" type="button" aria-label="Pause slides">${icon('<path class="i-pause" d="M9 6v12M15 6v12"/><path class="i-play" d="M8 5.5v13l11-6.5z" fill="currentColor"/>')}</button>`,
    '        <div class="hero-dots" role="group" aria-label="Choose a slide">',
    ...slides.map((s, i) => `          <button class="hero-dot" type="button" aria-controls="hero-slide-${i + 1}" aria-label="Slide ${i + 1} of ${n}: ${esc(s.eyebrow)}"${i === 0 ? ' aria-current="true"' : ' tabindex="-1"'}><span></span></button>`),
    '        </div>',
    `        <button class="hero-btn hero-prev" type="button" aria-controls="hero-slides" aria-label="Previous slide">${icon('<path d="M15 5l-7 7 7 7"/>')}</button>`,
    `        <button class="hero-btn hero-next" type="button" aria-controls="hero-slides" aria-label="Next slide">${icon('<path d="M9 5l7 7-7 7"/>')}</button>`,
    '      </div>',
    '      </div>',
    `      ${END}`
  ].join('\n');

  for (const m of html.matchAll(/(?:data-src|src)="(images\/[^"]+)"/g)) if (!fs.existsSync(path.join(SITE, m[1]))) problems.push('missing file ' + m[1]);
  for (const m of html.matchAll(/(?:data-srcset|srcset)="([^"]+)"/g)) for (const p of m[1].split(',')) { const f = p.trim().split(/\s+/)[0]; if (!fs.existsSync(path.join(SITE, f))) problems.push('missing file ' + f); }
  if (problems.length) throw new Error(problems.join('; '));
  return { html, missing };
}

function splice(index, html) {
  const a = index.indexOf(START), b = index.indexOf(END);
  if (a < 0 || b < 0) throw new Error('index.html: the hero-slider markers are missing');
  return index.slice(0, a) + html + index.slice(b + END.length);
}

function check() {
  const { html } = render(), index = fs.readFileSync(INDEX, 'utf8');
  return splice(index, html) === index;
}

if (require.main === module) {
  try {
    if (process.argv.includes('--check')) { if (!check()) { console.error('index.html hero is out of date: cd tools && npm run hero'); process.exit(1); } console.log('Hero slider is up to date.'); }
    else {
      const { html, missing } = render(), index = fs.readFileSync(INDEX, 'utf8'), next = splice(index, html);
      if (next !== index) fs.writeFileSync(INDEX, next);
      console.log(next === index ? 'Hero slider already up to date.' : 'Wrote the hero slider into index.html.');
      for (const m of missing) console.log(`  Slide ${m.slide}: screenshot "${m.name}" not found, using a placeholder (${m.kind}).`);
    }
  } catch (e) { console.error(e.message); process.exit(1); }
}
module.exports = { render, check };
