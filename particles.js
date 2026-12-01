/* Presently: particle ribbon background for the dark forest bands (hero, CTA band, footer). No dependencies, no requests.

   Markup (first child of a dark section; styles.css gives it the gradient, halftone, glow, vignette and grain, which is also the no-JS fallback):
     <div class="pbg pbg-hero" data-particle-bg="hero" data-preset="balanced" aria-hidden="true"></div>
   Attributes / options:
     variant    "hero" | "cta" | "band" | "footer"   (band: short page header; footer is drawn once, never animated)
     preset     "subtle" | "balanced" | "dramatic"
     intensity  0..1      overrides the preset's (layer opacity 0.25 to 0.45, glow particles)
     density    0.3..1.2  particle count multiplier (overrides the preset's)
     colors     { ice, tint, deep, warm }  overrides the --pbg-* variables in styles.css
   From script: ParticleBackground.mount(el, { variant: 'cta', preset: 'subtle' }) returns { update(opts), destroy() }.

   Behaviour: starts after the page has loaded (never delays first paint); pauses when off-screen or the tab is hidden;
   one still frame and no parallax when the device asks for reduced motion; lowers the particle count by itself if frames run slow. */
(function () {
  'use strict';
  var canvasOk = !!document.createElement('canvas').getContext;
  if (!canvasOk || !window.requestAnimationFrame) return;

  var TAU = Math.PI * 2, CYCLE = 36, OMEGA = TAU / CYCLE;   // one full undulation every 36 s
  var Q = 6;                                                 // alpha levels per colour (draw batches)
  var FOCAL = 800;                                           // perspective focal length, px

  var PRESETS = {
    subtle:   { intensity: 0.35, density: 0.75, warm: 0.15, parallax: 8 },
    balanced: { intensity: 0.6,  density: 1,    warm: 0.17, parallax: 12 },
    dramatic: { intensity: 0.9,  density: 1.12, warm: 0.2,  parallax: 12 }
  };
  var VARIANTS = {
    hero:   { animate: true,  parallax: true,  density: 1,    dust: 40 },
    cta:    { animate: true,  parallax: true,  density: 0.6,  dust: 24 },
    band:   { animate: true,  parallax: true,  density: 0.42, dust: 18 },
    footer: { animate: false, parallax: false, density: 0.32, dust: 14 }
  };
  var COLOR_KEYS = ['ice', 'tint', 'deep', 'warm'];
  var DEFAULT_COLORS = { ice: '#EAF2EC', tint: '#B6C8BC', deep: '#7FA88F', warm: '#D4D47A' };

  // Ribbons. cx, cy: centre (fraction of width / height). len: length (fraction of width). wid: half-width, amp: wave height (fraction of height).
  // twist: turns along the length. tilt: rotation on screen (rad). z: depth (px, larger = further). share: part of the particles.
  // clear: [cx, cy, rx, ry] ellipse (fractions) kept mostly empty, behind the headline.
  function layout(variant, w) {
    if (variant === 'footer') return { clear: [0.24, 0.45, 0.3, 0.6], ribbons: [
      { cx: 0.76, cy: 0.34, len: 0.72, wid: 0.16, amp: 0.12, twist: 0.9, tilt: -0.2, z: 120, share: 0.72, alpha: 1 },
      { cx: 0.5, cy: 0.9, len: 1.1, wid: 0.05, amp: 0.07, twist: 0.7, tilt: 0.05, z: 260, share: 0.28, alpha: 0.8 }] };
    if (variant === 'band') return w < 900                                     // short page header, text on the left
      ? { clear: [0.4, 0.42, 0.75, 0.55], ribbons: [
        { cx: 0.78, cy: 0.78, len: 1.2, wid: 0.18, amp: 0.1, twist: 1, tilt: -0.22, z: 60, share: 0.7, alpha: 1 },
        { cx: 0.4, cy: 0.97, len: 1.2, wid: 0.05, amp: 0.05, twist: 1.2, tilt: 0.05, z: 120, share: 0.3, alpha: 0.85 }] }
      : { clear: [0.27, 0.5, 0.3, 0.6], ribbons: [
        { cx: 0.74, cy: 0.5, len: 0.78, wid: 0.28, amp: 0.15, twist: 1, tilt: -0.2, z: 40, share: 0.72, alpha: 1 },
        { cx: 0.5, cy: 0.9, len: 1.1, wid: 0.07, amp: 0.08, twist: 1.2, tilt: 0.05, z: 100, share: 0.28, alpha: 0.85 }] };
    if (variant === 'cta') return { clear: [0.5, 0.5, 0.34, 0.42], ribbons: [
      { cx: 0.74, cy: 0.48, len: 0.8, wid: 0.22, amp: 0.12, twist: 0.9, tilt: -0.28, z: 40, share: 0.7, alpha: 1 },
      { cx: 0.24, cy: 0.82, len: 0.8, wid: 0.06, amp: 0.06, twist: 1.1, tilt: 0.1, z: 160, share: 0.3, alpha: 0.85 }] };
    if (w < 900) return { clear: [0.5, 0.25, 0.8, 0.3], ribbons: [            // text on top, screenshots below
      { cx: 0.62, cy: 0.72, len: 1.3, wid: 0.11, amp: 0.06, twist: 0.9, tilt: -0.3, z: 0, share: 0.64, alpha: 1 },
      { cx: 0.3, cy: 0.95, len: 1.2, wid: 0.03, amp: 0.025, twist: 1.1, tilt: 0.1, z: 140, share: 0.22, alpha: 0.85 },
      { cx: 0.72, cy: 0.32, len: 1.5, wid: 0.13, amp: 0.05, twist: 0.5, tilt: -0.2, z: 650, share: 0.14, alpha: 0.6 }] };
    return { clear: [0.24, 0.47, 0.27, 0.4], ribbons: [                        // headline left, ribbon right and behind
      { cx: 0.7, cy: 0.44, len: 0.9, wid: 0.24, amp: 0.12, twist: 1.1, tilt: -0.36, z: 0, share: 0.62, alpha: 1 },
      { cx: 0.3, cy: 0.9, len: 0.95, wid: 0.05, amp: 0.05, twist: 1.3, tilt: 0.08, z: 60, share: 0.23, alpha: 1 },
      { cx: 0.62, cy: 0.28, len: 1.3, wid: 0.26, amp: 0.07, twist: 0.5, tilt: -0.16, z: 650, share: 0.15, alpha: 0.6 }] };
  }

  function countFor(w, density) {   // about 2.5k on phones, 7.2k on desktop (balanced), never above 8k
    var base = w >= 1280 ? 7200 : w <= 480 ? 2500 : 2500 + (w - 480) / 800 * 4700;
    return Math.max(300, Math.min(8000, Math.round(base * density)));
  }

  var TW = new Float32Array(256);   // twinkle table: opacity 0.6 to 1
  for (var k = 0; k < 256; k++) TW[k] = 0.8 + 0.2 * Math.sin(k / 256 * TAU);

  function rnd(seed) { return function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
  function smooth(a, b, x) { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
  function num(v, fallback) { v = parseFloat(v); return isFinite(v) ? v : fallback; }
  var mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var mqHover = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : null;

  function sprite(color) {   // soft glow for the few 3px particles
    var c = document.createElement('canvas'), g; c.width = c.height = 32;
    g = c.getContext('2d').createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, color); g.addColorStop(0.18, color); g.addColorStop(0.4, hexA(color, 0.3)); g.addColorStop(1, hexA(color, 0));
    var x = c.getContext('2d'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return c;
  }
  function hexA(hex, a) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim()); if (!m) return 'rgba(234,242,236,' + a + ')';
    var n = parseInt(m[1], 16); return 'rgba(' + (n >> 16) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function mount(host, opts) {
    opts = opts || {};
    var canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    if (!ctx) return null;
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);

    var cfg, V, colors, sprites, W = 0, H = 0, dpr = 1, maxDpr = 2;
    var P = null, total = 0, active = 0, dust = [], cols = null, ribbons = [], clear = null;
    var time = 7, last = 0, raf = 0, inView = false, alive = true, drawnOnce = false, dirty = true, keep = 1;
    var par = { x: 0, y: 0, tx: 0, ty: 0 }, perf = { n: 0, dt: 0, draw: 0, slow: 0 };
    var NB = COLOR_KEYS.length * Q, counts = new Int32Array(NB), fillPos = new Int32Array(NB), starts = new Int32Array(NB + 1);
    var sx, sy, ss, sa, bk, order, glowList;

    function configure(o) {
      for (var key in o) if (Object.prototype.hasOwnProperty.call(o, key)) opts[key] = o[key];
      var variant = opts.variant || host.getAttribute('data-particle-bg') || 'hero';
      var preset = PRESETS[opts.preset || host.getAttribute('data-preset')] || PRESETS.balanced;
      V = VARIANTS[variant] || VARIANTS.hero;
      cfg = {
        variant: variant,
        intensity: Math.max(0, Math.min(1, num(opts.intensity != null ? opts.intensity : host.getAttribute('data-intensity'), preset.intensity))),
        density: num(opts.density != null ? opts.density : host.getAttribute('data-density'), preset.density),
        warm: num(opts.warm, preset.warm),
        parallax: Math.min(12, num(opts.parallax, preset.parallax))
      };
      var css = getComputedStyle(host); colors = {}; sprites = {};
      COLOR_KEYS.forEach(function (key) {
        colors[key] = (opts.colors && opts.colors[key]) || css.getPropertyValue('--pbg-' + key).trim() || DEFAULT_COLORS[key];
        sprites[key] = sprite(colors[key]);
      });
      host.style.setProperty('--pbg-opacity', (0.25 + 0.2 * cfg.intensity).toFixed(3));
    }

    function still() { return !V.animate || (mqReduce && mqReduce.matches); }

    function build() {
      var r = rnd(0x9e3779b9), L = layout(cfg.variant, W), list = [], colList = [];
      clear = L.clear; ribbons = [];
      total = countFor(W, V.density * cfg.density);
      L.ribbons.forEach(function (R, ri) {
        var n = Math.round(total * R.share), lenPx = R.len * W, widPx = R.wid * H;
        var nu = Math.max(8, Math.round(Math.sqrt(n * lenPx / (1.6 * widPx)))), nv = Math.max(2, Math.ceil(n / nu));
        var rib = { def: R, c0: colList.length, nu: nu, lenPx: lenPx, widPx: widPx, ampPx: R.amp * H, ph: r() * TAU };
        for (var iu = 0; iu < nu; iu++) colList.push((iu + 0.5) / nu);
        ribbons.push(rib);
        for (var iv = 0; iv < nv; iv++) for (var ju = 0; ju < nu; ju++) {
          if (list.length >= total) break;
          var v = -1 + 2 * (iv + 0.5 + (r() - 0.5) * 0.16) / nv, edge = Math.abs(v) > 0.7, c;
          if (r() < (edge ? cfg.warm * 3 : cfg.warm * 0.35)) c = 3;          // warm accents, mostly on the edges (about 15-20%)
          else { var q = r(); c = q < 0.4 ? 0 : q < 0.8 ? 1 : 2; }
          var g = r() < 0.003 + 0.006 * cfg.intensity;                       // a few larger glowing particles
          list.push({ rib: ri, col: rib.c0 + ju, du: (r() - 0.5) * 0.22 / nu, v: v, c: c,
            s: g ? 3 : (r() < 0.55 ? 1.1 : r() < 0.55 ? 1.5 : 2), g: g, ph: (r() * 256) | 0, sp: 10 + r() * 30 });
        }
      });
      for (var i = list.length - 1; i > 0; i--) { var j = (r() * (i + 1)) | 0, t = list[i]; list[i] = list[j]; list[j] = t; }   // so a lower count keeps an even spread
      total = list.length; active = Math.max(1, Math.round(total * keep));
      P = {
        rib: new Uint8Array(total), col: new Uint16Array(total), du: new Float32Array(total), v: new Float32Array(total), c: new Uint8Array(total),
        s: new Float32Array(total), g: new Uint8Array(total), ph: new Uint8Array(total), sp: new Float32Array(total)
      };
      list.forEach(function (p, i) { P.rib[i] = p.rib; P.col[i] = p.col; P.du[i] = p.du; P.v[i] = p.v; P.c[i] = p.c; P.s[i] = p.s; P.g[i] = p.g ? 1 : 0; P.ph[i] = p.ph; P.sp[i] = p.sp; });
      var nc = colList.length;
      cols = { u: Float32Array.from(colList), x: new Float32Array(nc), y: new Float32Array(nc), z: new Float32Array(nc), cs: new Float32Array(nc), sn: new Float32Array(nc), w: new Float32Array(nc), f: new Float32Array(nc) };
      var m = total + 64;
      sx = new Float32Array(m); sy = new Float32Array(m); ss = new Float32Array(m); sa = new Float32Array(m); bk = new Int16Array(m); order = new Uint16Array(m); glowList = new Uint16Array(m);
      dust = [];
      for (var d = 0; d < V.dust; d++) dust.push({ x: r() * W, y: r() * H, vx: (r() - 0.5) * 6, vy: -1 - r() * 3, s: 0.8 + r() * 1.1, c: r() < 0.25 ? 3 : r() < 0.6 ? 0 : 1, ph: (r() * 256) | 0, sp: 6 + r() * 14 });
    }

    function resize() {
      var w = host.clientWidth, h = host.clientHeight;
      if (!w || !h) return false;
      var d = Math.min(maxDpr, window.devicePixelRatio || 1);
      dirty = false;
      if (w === W && h === H && d === dpr && P) return true;
      W = w; H = h; dpr = d;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      build(); return true;
    }

    function frame(t) {
      // columns: everything that only depends on the position along the ribbon is computed once per column
      for (var ri = 0; ri < ribbons.length; ri++) {
        var R = ribbons[ri], D = R.def, a = t * OMEGA + R.ph, end = R.c0 + R.nu;
        for (var ci = R.c0; ci < end; ci++) {
          var u = cols.u[ci], s = (u - 0.5) * TAU, taper = Math.sin(Math.PI * u);
          cols.x[ci] = (u - 0.5) * R.lenPx;
          cols.y[ci] = R.ampPx * (Math.sin(s + a) + 0.35 * Math.sin(s * 2.3 - 2 * a + 1.7));
          cols.z[ci] = R.ampPx * 1.3 * Math.cos(s * 0.8 + a + 0.6);
          var th = s * D.twist + a + 0.6 * Math.sin(s * 0.5 - a);
          cols.cs[ci] = Math.cos(th); cols.sn[ci] = Math.sin(th);
          cols.w[ci] = R.widPx * (0.3 + 0.7 * taper);
          cols.f[ci] = Math.pow(taper, 0.7);
        }
        R.yawC = Math.cos(0.22 * Math.sin(t * OMEGA + R.ph)); R.yawS = Math.sin(0.22 * Math.sin(t * OMEGA + R.ph));
        R.tc = Math.cos(D.tilt); R.ts = Math.sin(D.tilt); R.cx = D.cx * W; R.cy = D.cy * H;
      }
      var ecx = clear[0] * W, ecy = clear[1] * H, erx = 1 / (clear[2] * W), ery = 1 / (clear[3] * H);
      var n = 0, ng = 0, tw = t; counts.fill(0);
      for (var i = 0; i < active; i++) {
        var Rb = ribbons[P.rib[i]], c = P.col[i], v = P.v[i], wv = cols.w[c] * v;
        var x = cols.x[c] + P.du[i] * Rb.lenPx;
        var py = cols.y[c] + cols.cs[c] * wv, pz = cols.z[c] + cols.sn[c] * wv;
        var xx = x * Rb.yawC + pz * Rb.yawS, zz = -x * Rb.yawS + pz * Rb.yawC + Rb.def.z;
        if (zz < -FOCAL * 0.6) zz = -FOCAL * 0.6;
        var sc = FOCAL / (FOCAL + zz), X = xx * Rb.tc - py * Rb.ts, Y = xx * Rb.ts + py * Rb.tc;
        var pk = sc < 1.4 ? sc / 1.4 : 1;
        var px = Rb.cx + X * sc + par.x * pk, py2 = Rb.cy + Y * sc + par.y * pk;
        if (px < -6 || px > W + 6 || py2 < -6 || py2 > H + 6) continue;
        var depth = (sc - 0.55) / 0.85; depth = depth < 0 ? 0 : depth > 1 ? 1 : depth;
        var ex = (px - ecx) * erx, ey = (py2 - ecy) * ery;
        var al = Rb.def.alpha * cols.f[c] * (0.3 + 0.7 * depth) * TW[(P.ph[i] + tw * P.sp[i]) & 255] * (0.12 + 0.88 * smooth(0.35, 1.3, ex * ex + ey * ey));
        if (al < 0.04) continue;
        sx[n] = px; sy[n] = py2; var sz = P.s[i] * (0.6 + 0.6 * depth); ss[n] = sz < 0.9 ? 0.9 : sz; sa[n] = al;
        if (P.g[i] && depth > 0.35) { bk[n] = -1 - P.c[i]; glowList[ng++] = n; }
        else { var b = P.c[i] * Q + Math.min(Q - 1, (al * Q) | 0); bk[n] = b; counts[b]++; }
        n++;
      }
      for (var di = 0; di < dust.length; di++) {
        var p = dust[di], dx = (p.x - ecx) * erx, dy = (p.y - ecy) * ery;
        var da = (0.3 + 0.35 * cfg.intensity) * TW[(p.ph + tw * p.sp) & 255] * (0.35 + 0.65 * smooth(0.35, 1.3, dx * dx + dy * dy));
        sx[n] = p.x + par.x * 0.4; sy[n] = p.y + par.y * 0.4; ss[n] = p.s; sa[n] = da;
        var db = p.c * Q + Math.min(Q - 1, (da * Q) | 0); bk[n] = db; counts[db]++; n++;
      }
      // counting sort into draw batches: one fill per colour and alpha level
      starts[0] = 0; for (var bi = 0; bi < counts.length; bi++) starts[bi + 1] = starts[bi] + counts[bi];
      fillPos.set(starts.subarray(0, NB));
      for (var k2 = 0; k2 < n; k2++) if (bk[k2] >= 0) order[fillPos[bk[k2]]++] = k2;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      for (var b2 = 0; b2 < counts.length; b2++) {
        if (!counts[b2]) continue;
        ctx.globalAlpha = ((b2 % Q) + 0.5) / Q;
        ctx.fillStyle = colors[COLOR_KEYS[(b2 / Q) | 0]];
        ctx.beginPath();
        for (var o = starts[b2], oe = starts[b2 + 1]; o < oe; o++) { var id = order[o], z = ss[id]; ctx.rect(sx[id] - z / 2, sy[id] - z / 2, z, z); }
        ctx.fill();
      }
      for (var gi = 0; gi < ng; gi++) {
        var gid = glowList[gi], gr = ss[gid] * 2.6;
        ctx.globalAlpha = sa[gid] * 0.75;
        ctx.drawImage(sprites[COLOR_KEYS[-1 - bk[gid]]], sx[gid] - gr, sy[gid] - gr, gr * 2, gr * 2);
      }
      ctx.globalAlpha = 1;
    }

    function render() {
      if (!alive || ((dirty || !P) && !resize())) return;
      frame(time);
      if (!drawnOnce) { drawnOnce = true; host.classList.add('is-ready'); }
    }

    function tick(now) {
      raf = 0;
      if (!alive || !inView || document.hidden || still()) return;
      var dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60; last = now;
      time += dt;
      for (var i = 0; i < dust.length; i++) {
        var p = dust[i]; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.y < -4) { p.y = H + 4; p.x = Math.random() * W; } if (p.x < -4) p.x = W + 4; else if (p.x > W + 4) p.x = -4;
      }
      var k = 1 - Math.pow(0.94, dt * 60); par.x += (par.tx - par.x) * k; par.y += (par.ty - par.y) * k;
      var t0 = performance.now();
      render();
      adapt(dt, performance.now() - t0);
      raf = requestAnimationFrame(tick);
    }

    function adapt(dt, drawMs) {   // slow device: draw fewer particles (75% each time), then drop to 1x pixels
      perf.n++; perf.dt += dt; perf.draw += drawMs;
      if (perf.n < 90) return;
      var slow = perf.dt / perf.n > 1 / 48 || perf.draw / perf.n > 9;
      perf.slow = slow ? perf.slow + 1 : 0;
      perf.n = perf.dt = perf.draw = 0;
      if (perf.slow < 2) return;
      perf.slow = 0;
      if (active > 900) { keep *= 0.75; active = Math.max(900, Math.round(total * keep)); }
      else if (maxDpr > 1) { maxDpr = 1; dirty = true; }
    }

    function start() {
      if (still()) { render(); return; }
      if (!raf && inView && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); }
    }
    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

    function onPointer(e) {
      if (!V.parallax || still() || !inView) return;
      par.tx = (e.clientX / window.innerWidth - 0.5) * 2 * cfg.parallax;
      par.ty = (e.clientY / window.innerHeight - 0.5) * 2 * cfg.parallax;
    }
    function onVisibility() { if (document.hidden) stop(); else start(); }
    function onMotionPref() { stop(); par.x = par.y = par.tx = par.ty = 0; start(); if (still()) render(); }
    var timer = 0;
    function onResize() { clearTimeout(timer); timer = setTimeout(function () { dirty = true; if (still() || !raf) render(); }, 150); }

    configure({});
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
      inView = entries[entries.length - 1].isIntersecting;
      if (inView) { if (!drawnOnce || still()) render(); start(); } else stop();
    }, { rootMargin: '120px 0px' }) : null;
    if (io) io.observe(host); else { inView = true; render(); start(); }
    var ro = 'ResizeObserver' in window ? new ResizeObserver(onResize) : null;
    if (ro) ro.observe(host); else window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);
    if (mqHover && mqHover.matches) window.addEventListener('pointermove', onPointer, { passive: true });
    if (mqReduce && mqReduce.addEventListener) mqReduce.addEventListener('change', onMotionPref);

    return {
      update: function (o) { configure(o || {}); W = 0; dirty = true; render(); start(); },
      render: render,
      destroy: function () {
        alive = false; stop(); clearTimeout(timer);
        if (io) io.disconnect(); if (ro) ro.disconnect(); else window.removeEventListener('resize', onResize);
        document.removeEventListener('visibilitychange', onVisibility);
        window.removeEventListener('pointermove', onPointer);
        if (mqReduce && mqReduce.removeEventListener) mqReduce.removeEventListener('change', onMotionPref);
        host.classList.remove('is-ready'); canvas.remove();
      }
    };
  }

  var instances = [];
  function autoMount() {
    var els = document.querySelectorAll('[data-particle-bg]');
    for (var i = 0; i < els.length; i++) if (!els[i].__pbg) { els[i].__pbg = mount(els[i]); if (els[i].__pbg) instances.push(els[i].__pbg); }
  }
  // wait for the page to finish loading and the main thread to go quiet, so the background never delays the content
  function whenIdle(fn) {
    var go = function () { if ('requestIdleCallback' in window) requestIdleCallback(fn, { timeout: 1500 }); else setTimeout(fn, 200); };
    if (document.readyState === 'complete') go(); else window.addEventListener('load', go, { once: true });
  }
  window.ParticleBackground = { mount: mount, presets: PRESETS, variants: VARIANTS, instances: instances };
  whenIdle(autoMount);
})();
