/* Presently: winter theme for the dark forest bands, plus a light page-wide snowfall. No dependencies, no requests.

   Seasonal: active from 1 December to 6 January (visitor's clock). Outside that window this file does nothing and
   particles.js draws the usual particle ribbon. Preview any time with ?winter=1, or switch it off with ?winter=0.

   It must load BEFORE particles.js (both defer): it claims every [data-particle-bg] host so the ribbon is not drawn there.

   Bands (hero, CTA, page header, footer): northern lights over the forest gradient, twinkling stars, snowy hills with
   pines (the tallest is a Christmas tree with a gold star and fairy lights) and falling snow in two depths.
   Page: a few six-armed flakes drift over the light sections (not over the bands); a small button (bottom-left) turns the snow off and remembers it.

   Behaviour: starts after the page has loaded; pauses when off-screen or the tab is hidden; one still frame and no
   page snow when the device asks for reduced motion. */
(function () {
  'use strict';
  var q = /[?&]winter=([01])/.exec(location.search);
  var now = new Date(), month = now.getMonth(), day = now.getDate();
  var inSeason = month === 11 || (month === 0 && day <= 6);
  if (q) inSeason = q[1] === '1';
  if (!inSeason || !document.createElement('canvas').getContext || !window.requestAnimationFrame) return;

  var TAU = Math.PI * 2;
  var STORE = 'presently-snow';
  var mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduce = function () { return !!(mqReduce && mqReduce.matches); };
  var snowOn = true;
  try { snowOn = localStorage.getItem(STORE) !== 'off'; } catch (e) {}
  var listeners = [];

  document.documentElement.classList.add('is-winter');

  // claim the band hosts now, before particles.js mounts at idle
  var hosts = document.querySelectorAll('[data-particle-bg]');
  for (var h = 0; h < hosts.length; h++) { hosts[h].__pbg = { pending: true }; hosts[h].classList.add('pbg-winter'); }

  function rnd(seed) { return function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
  function smooth(a, b, x) { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }

  function flakeSprite(outline) {   // soft white flake; the outlined one stays visible on light sections
    var c = document.createElement('canvas'); c.width = c.height = 32;
    var x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    if (outline) {
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.62, 'rgba(90,125,105,0.45)'); g.addColorStop(1, 'rgba(90,125,105,0)');
    } else {
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(240,248,244,0.75)'); g.addColorStop(1, 'rgba(240,248,244,0)');
    }
    x.fillStyle = g; x.fillRect(0, 0, 32, 32); return c;
  }
  function glowSprite(rgb) {
    var c = document.createElement('canvas'); c.width = c.height = 32;
    var x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(' + rgb + ',1)'); g.addColorStop(0.25, 'rgba(' + rgb + ',0.8)'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    x.fillStyle = g; x.fillRect(0, 0, 32, 32); return c;
  }
  function curtainSprite(rgb) {   // one aurora column: faint at the top, brightest near the lower edge
    var c = document.createElement('canvas'); c.width = 2; c.height = 256;
    var x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, 'rgba(' + rgb + ',0)'); g.addColorStop(0.55, 'rgba(' + rgb + ',0.35)');
    g.addColorStop(0.9, 'rgba(' + rgb + ',1)'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    x.fillStyle = g; x.fillRect(0, 0, 2, 256); return c;
  }
  function crystalSprite() {   // six-armed flake: white with a sage outline, so it reads as snow on light sections too
    var c = document.createElement('canvas'); c.width = c.height = 48;
    var x = c.getContext('2d'); x.translate(24, 24); x.lineCap = 'round';
    function arms(w, col) {
      x.strokeStyle = col; x.lineWidth = w;
      for (var k = 0; k < 6; k++) {
        x.save(); x.rotate(k * Math.PI / 3); x.beginPath();
        x.moveTo(0, 0); x.lineTo(0, -18);
        x.moveTo(0, -10); x.lineTo(-5, -15); x.moveTo(0, -10); x.lineTo(5, -15);
        x.stroke(); x.restore();
      }
    }
    arms(5, 'rgba(110,145,125,0.45)'); arms(2.2, 'rgba(255,255,255,1)');
    return c;
  }
  var FLAKE = flakeSprite(false), CRYSTAL = crystalSprite();
  var LIGHT_COLORS = [glowSprite('244,228,140'), glowSprite('255,120,110'), glowSprite('170,240,200'), glowSprite('255,255,255')];
  var STAR_GOLD = glowSprite('230,220,120');

  // per variant: how much of each layer, where the aurora stays clear of the text (fade: [from, to] as width fractions)
  var VARIANTS = {
    hero:   { snow: 1,    aurora: 1.3,  hill: 0.17, fade: [0.18, 0.62], tree: 0.965 },
    cta:    { snow: 0.75, aurora: 1.05, hill: 0.2,  fade: null,         tree: 0.88 },
    band:   { snow: 0.65, aurora: 1,    hill: 0.24, fade: [0.2, 0.65],  tree: 0.88 },
    footer: { snow: 0.5,  aurora: 0.6,  hill: 0.22, fade: [0.25, 0.7],  tree: 0.9 }
  };
  var CURTAINS = [
    { rgb: '120,230,170', y: 0.3,  amp: 0.07, len: 0.34, a: 0.3,  f1: 2.1, f2: 5.3, s1: 0.11, s2: 0.07, ph: 0.3 },
    { rgb: '90,200,195',  y: 0.2,  amp: 0.06, len: 0.28, a: 0.22, f1: 1.6, f2: 4.1, s1: -0.08, s2: 0.05, ph: 2.1 },
    { rgb: '212,212,122', y: 0.38, amp: 0.05, len: 0.18, a: 0.12, f1: 2.7, f2: 6.2, s1: 0.06, s2: -0.09, ph: 4.4 }
  ].map(function (c) { c.sprite = curtainSprite(c.rgb); return c; });

  function mountBand(host) {
    var variant = host.getAttribute('data-particle-bg') || 'hero', V = VARIANTS[variant] || VARIANTS.hero;
    var canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    if (!ctx) return null;
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);
    host.style.setProperty('--pbg-opacity', '1');

    var W = 0, H = 0, dpr = 1, land = null, stars = [], flakes = [], lights = [], topStar = null;
    var t = 12, last = 0, raf = 0, inView = false, dirty = true;

    function build() {
      var r = rnd(0x2545f491 + variant.length * 977);
      W = host.clientWidth; H = host.clientHeight; dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);

      stars = [];
      var ns = Math.min(170, Math.round(W * H / 9000));
      for (var i = 0; i < ns; i++) stars.push({ x: r() * W, y: r() * H * 0.7, s: r() < 0.12 ? 1.6 : 0.9, ph: r() * TAU, sp: 0.6 + r() * 1.6 });

      flakes = [];
      var nf = Math.min(520, Math.round(W * H / 2600 * V.snow));
      for (i = 0; i < nf; i++) {
        var z = Math.pow(r(), 1.6);                       // most flakes far and small
        flakes.push({ x: r() * W, y: r() * H, z: z, r: 0.7 + z * 2.6, vy: 14 + z * 46, sw: 6 + r() * 18, ph: r() * TAU, fr: 0.3 + r() * 0.8 });
      }
      buildLand(r);
      dirty = false;
    }

    function ridge(x, base, amp, seed) {
      return base - amp * (0.55 * Math.sin(x * 0.0042 + seed) + 0.3 * Math.sin(x * 0.011 + seed * 2.3) + 0.15 * Math.sin(x * 0.027 + seed * 4.1));
    }

    function pine(c, x, ground, ht, body, snow, r) {   // stacked tiers with snow on the left-hand tips
      var tiers = 4, w = ht * 0.42;
      c.fillStyle = body;
      c.fillRect(x - ht * 0.025, ground - ht * 0.12, ht * 0.05, ht * 0.14);
      for (var k = 0; k < tiers; k++) {
        var top = ground - ht + k * ht * 0.2, bot = top + ht * 0.36, half = w * (0.35 + 0.65 * (k + 1) / tiers) / 2;
        c.fillStyle = body;
        c.beginPath(); c.moveTo(x, top); c.lineTo(x + half, bot); c.lineTo(x - half, bot); c.closePath(); c.fill();
        c.fillStyle = snow;
        c.beginPath(); c.moveTo(x, top); c.lineTo(x - half * (0.75 + r() * 0.15), bot - ht * 0.02);
        c.lineTo(x - half * 0.3, bot - ht * 0.07); c.lineTo(x + half * 0.15, top + (bot - top) * 0.45); c.closePath(); c.fill();
      }
    }

    function buildLand(r) {
      land = document.createElement('canvas'); land.width = canvas.width; land.height = canvas.height;
      var c = land.getContext('2d'); c.scale(dpr, dpr);
      var hillH = H * V.hill, x, step = 6;
      var layers = [
        { base: H - hillH * 0.55, amp: hillH * 0.35, seed: 1.7, body: '#0B2C1F', snow: 'rgba(214,232,222,0.28)', trees: 0.035, th: [0.25, 0.45] },
        { base: H - hillH * 0.18, amp: hillH * 0.3,  seed: 4.2, body: '#051209', snow: 'rgba(236,246,240,0.8)',  trees: 0.02,  th: [0.45, 0.85] }
      ];
      lights = []; topStar = null;
      layers.forEach(function (L, li) {
        // hill with a snow crest
        c.fillStyle = L.body; c.beginPath(); c.moveTo(0, H);
        for (x = 0; x <= W + step; x += step) c.lineTo(x, ridge(x, L.base, L.amp, L.seed));
        c.lineTo(W, H); c.closePath(); c.fill();
        c.strokeStyle = L.snow; c.lineWidth = li ? 3 : 2; c.beginPath();
        for (x = 0; x <= W + step; x += step) { var y = ridge(x, L.base, L.amp, L.seed) + 1; if (x) c.lineTo(x, y); else c.moveTo(x, y); }
        c.stroke();
        // pines along the ridge
        var n = Math.round(W * L.trees / 10 * (li ? 1 : 1.4));
        for (var k = 0; k < n; k++) {
          var tx = r() * W, g = ridge(tx, L.base, L.amp, L.seed) + 3, ht = hillH * (L.th[0] + r() * (L.th[1] - L.th[0]));
          pine(c, tx, g, ht, L.body, L.snow, r);
        }
      });
      // the Christmas tree: tallest pine on the near ridge, with a star and fairy lights (animated in frame())
      var near = layers[1], cx = W * V.tree, gy = ridge(cx, near.base, near.amp, near.seed) + 4, cht = Math.min(hillH * 1.25, H * 0.3);
      pine(c, cx, gy, cht, near.body, near.snow, r);
      topStar = { x: cx, y: gy - cht - 2, s: Math.max(10, cht * 0.14) };
      var rows = 5;
      for (var row = 0; row < rows; row++) {
        var fy = gy - cht * (0.78 - row * 0.15), half = cht * 0.42 * (0.25 + 0.75 * (row + 1) / rows) / 2;
        var per = 3 + row * 2;
        for (var j = 0; j < per; j++) {
          var fx = cx - half * 0.9 + (half * 1.8) * (j + 0.5) / per + (row % 2 ? -half * 0.08 : half * 0.08);
          lights.push({ x: fx, y: fy + Math.sin(j / per * Math.PI) * cht * 0.04, c: (j + row) % 4, ph: r() * TAU, sp: 1 + r() * 2 });
        }
      }
    }

    function drawFlakes(minZ, maxZ, dt, move) {
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        if (f.z < minZ || f.z >= maxZ) continue;
        if (move) {
          f.y += f.vy * dt; f.x += (Math.sin(t * f.fr + f.ph) * f.sw + 8 * Math.sin(t * 0.13)) * dt * (0.4 + f.z);
          if (f.y > H + 6) { f.y = -6; f.x = Math.random() * W; }
          if (f.x > W + 6) f.x = -6; else if (f.x < -6) f.x = W + 6;
        }
        var s = f.r * 3.2;
        ctx.globalAlpha = 0.35 + 0.6 * f.z;
        ctx.drawImage(FLAKE, f.x - s / 2, f.y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
    }

    function frame(dt, move) {
      if (dirty || host.clientWidth !== W || host.clientHeight !== H) build();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      // stars
      ctx.fillStyle = '#EAF2EC';
      for (var i = 0; i < stars.length; i++) {
        var st = stars[i];
        ctx.globalAlpha = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * st.sp + st.ph));
        ctx.fillRect(st.x, st.y, st.s, st.s);
      }

      // northern lights
      ctx.globalCompositeOperation = 'lighter';
      var stepX = W < 700 ? 4 : 3;
      for (var ci = 0; ci < CURTAINS.length; ci++) {
        var C = CURTAINS[ci];
        for (var x = 0; x < W; x += stepX) {
          var u = x / W;
          var y = H * (C.y + C.amp * Math.sin(u * TAU * C.f1 * 0.5 + t * C.s1 + C.ph) + C.amp * 0.5 * Math.sin(u * TAU * C.f2 * 0.5 - t * C.s2));
          var a = C.a * V.aurora * (0.55 + 0.45 * Math.sin(u * 23 + t * 0.35 + C.ph)) * (0.6 + 0.4 * Math.sin(u * 7.3 - t * 0.21));
          if (W < 700) a *= 0.6; else if (V.fade) a *= smooth(V.fade[0], V.fade[1], u);
          if (a <= 0.004) continue;
          var len = H * C.len * (0.75 + 0.25 * Math.sin(u * 11 + t * 0.4 + C.ph));
          ctx.globalAlpha = a;
          ctx.drawImage(C.sprite, x, y - len, stepX + 1, len);
        }
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;

      if (snowOn) drawFlakes(0, 0.45, dt, move);
      ctx.drawImage(land, 0, 0, W, H);

      // star and fairy lights on the Christmas tree
      if (topStar) {
        var ts = topStar.s * (1.6 + 0.25 * Math.sin(t * 1.3));
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.9; ctx.drawImage(STAR_GOLD, topStar.x - ts, topStar.y - ts, ts * 2, ts * 2);
        for (i = 0; i < lights.length; i++) {
          var L = lights[i], s = 7 + 3 * Math.sin(t * L.sp + L.ph);
          ctx.globalAlpha = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * L.sp * 1.3 + L.ph));
          ctx.drawImage(LIGHT_COLORS[L.c], L.x - s / 2, L.y - s / 2, s, s);
        }
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        ctx.fillStyle = '#F1E7A0'; drawStar(topStar.x, topStar.y, topStar.s * 0.5);
      }

      if (snowOn) drawFlakes(0.45, 1.01, dt, move);
      host.classList.add('is-ready');
    }

    function drawStar(x, y, rad) {
      ctx.beginPath();
      for (var k = 0; k < 10; k++) {
        var a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? rad * 0.45 : rad;
        ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      ctx.closePath(); ctx.fill();
    }

    function tick(ts) {
      raf = 0;
      var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016; last = ts; t += dt;
      frame(dt, true);
      if (inView && !document.hidden && !reduce()) raf = requestAnimationFrame(tick);
    }
    function start() {
      if (reduce()) { frame(0, false); return; }
      if (!raf && inView && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); }
    }
    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (e) {
      inView = e[e.length - 1].isIntersecting;
      if (inView) { frame(0, false); start(); } else stop();
    }, { rootMargin: '120px 0px' }) : null;
    if (io) io.observe(host); else { inView = true; start(); }
    var timer = 0;
    window.addEventListener('resize', function () { clearTimeout(timer); timer = setTimeout(function () { dirty = true; if (!raf) frame(0, false); }, 150); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
    if (mqReduce && mqReduce.addEventListener) mqReduce.addEventListener('change', function () { stop(); start(); });
    listeners.push(function () { if (!raf) frame(0, false); });
    return { render: function () { frame(0, false); }, destroy: function () { stop(); if (io) io.disconnect(); canvas.remove(); } };
  }

  // light snowfall over the whole page
  function pageSnow() {
    var canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    canvas.className = 'winter-snow'; canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    var W = 0, H = 0, dpr = 1, flakes = [], raf = 0, last = 0, t = 0;
    function build() {
      W = window.innerWidth; H = window.innerHeight; dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      var n = Math.min(40, Math.round(W * H / 28000)), r = rnd(77);
      flakes = [];
      for (var i = 0; i < n; i++) { var z = r(); flakes.push({ x: r() * W, y: r() * H, z: z, s: 9 + z * 9, vy: 16 + z * 26, sw: 10 + r() * 20, ph: r() * TAU, fr: 0.3 + r() * 0.6, rot: r() * TAU, vr: (r() - 0.5) * 0.8 }); }
    }
    function tick(ts) {
      raf = 0;
      var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016; last = ts; t += dt;
      if (window.innerWidth !== W || window.innerHeight !== H) build();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      var bands = [];   // the dark bands already have their own snow
      for (var b = 0; b < hosts.length; b++) { var rc = hosts[b].getBoundingClientRect(); if (rc.bottom > 0 && rc.top < H) bands.push(rc); }
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.y += f.vy * dt; f.x += Math.sin(t * f.fr + f.ph) * f.sw * dt; f.rot += f.vr * dt;
        if (f.y > H + 12) { f.y = -12; f.x = Math.random() * W; }
        var over = false;
        for (b = 0; b < bands.length; b++) if (f.y > bands[b].top && f.y < bands[b].bottom && f.x > bands[b].left && f.x < bands[b].right) { over = true; break; }
        if (over) continue;
        ctx.globalAlpha = 0.6 + 0.4 * f.z;
        ctx.setTransform(dpr, 0, 0, dpr, f.x * dpr, f.y * dpr); ctx.rotate(f.rot);
        ctx.drawImage(CRYSTAL, -f.s / 2, -f.s / 2, f.s, f.s);
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
      if (snowOn && !document.hidden && !reduce()) raf = requestAnimationFrame(tick);
    }
    function start() { if (!raf && snowOn && !document.hidden && !reduce()) { last = 0; raf = requestAnimationFrame(tick); } }
    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); }
    build(); start();
    document.addEventListener('visibilitychange', function () { if (document.hidden) { if (raf) cancelAnimationFrame(raf); raf = 0; } else start(); });
    if (mqReduce && mqReduce.addEventListener) mqReduce.addEventListener('change', function () { stop(); start(); });
    listeners.push(function () { if (snowOn) start(); else stop(); });
  }

  function toggleButton() {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'winter-toggle';
    function label() {
      b.setAttribute('aria-pressed', snowOn ? 'true' : 'false');
      b.innerHTML = '<span aria-hidden="true">❄</span> ' + (snowOn ? 'Snow on' : 'Snow off');
    }
    b.addEventListener('click', function () {
      snowOn = !snowOn; label();
      try { localStorage.setItem(STORE, snowOn ? 'on' : 'off'); } catch (e) {}
      listeners.forEach(function (fn) { fn(); });
    });
    label(); document.body.appendChild(b);
  }

  function init() {
    for (var i = 0; i < hosts.length; i++) {
      var m = mountBand(hosts[i]);
      hosts[i].__pbg = m || null;
    }
    pageSnow();
    if (!reduce()) toggleButton();
  }
  function whenIdle(fn) {
    var go = function () { if ('requestIdleCallback' in window) requestIdleCallback(fn, { timeout: 1500 }); else setTimeout(fn, 200); };
    if (document.readyState === 'complete') go(); else window.addEventListener('load', go, { once: true });
  }
  window.WinterTheme = { active: true };
  whenIdle(init);
})();
