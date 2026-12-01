/* Presently: homepage hero feature slider. No dependencies, no tracking.
   Slide content: data/hero-slides.json, written into index.html by tools/build-hero.js (cd tools && npm run hero).
   This file only adds the behaviour; without it, slide 1 shows on its own and the controls stay hidden. */
(function () {
  'use strict';
  var SLIDE_DURATION_MS = 9000;   // how long each slide stays up while playing

  var SWIPE_PX = 45;
  var root = document.getElementById('hero-slider');
  if (!root || !window.requestAnimationFrame) return;
  var track = root.querySelector('.hero-slides');
  var slides = [].slice.call(root.querySelectorAll('.hero-slide'));
  var dots = [].slice.call(root.querySelectorAll('.hero-dot'));
  var pauseBtn = root.querySelector('.hero-pause'), prevBtn = root.querySelector('.hero-prev'), nextBtn = root.querySelector('.hero-next');
  var n = slides.length;
  if (n < 2) return;

  var mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var current = 0, elapsed = 0, last = 0, raf = 0, liveTimer = 0;
  var userPaused = mqReduce.matches;       // reduced motion: no autoplay (the Play button can still start it)
  var holds = { hover: false, focus: false, touch: false, hidden: document.hidden, offscreen: false };
  var cleanups = [];
  function on(el, type, fn, opt) { el.addEventListener(type, fn, opt); cleanups.push(function () { el.removeEventListener(type, fn, opt); }); }

  // images of slides 2+ are filled in just before they are needed (the next slide is always ready)
  function hydrate(i) {
    var s = slides[(i + n) % n];
    if (s.getAttribute('data-ready')) return;
    s.setAttribute('data-ready', '1');
    [].forEach.call(s.querySelectorAll('source[data-srcset]'), function (el) { el.srcset = el.getAttribute('data-srcset'); el.removeAttribute('data-srcset'); });
    [].forEach.call(s.querySelectorAll('img[data-src]'), function (el) { el.src = el.getAttribute('data-src'); el.removeAttribute('data-src'); });
  }
  slides[0].setAttribute('data-ready', '1');

  function playing() {
    if (userPaused) return false;
    for (var k in holds) if (holds[k]) return false;
    return true;
  }
  function setLive(manual) {
    clearTimeout(liveTimer);
    if (manual || !playing()) {
      track.setAttribute('aria-live', 'polite');
      if (manual && playing()) liveTimer = setTimeout(function () { if (playing()) track.setAttribute('aria-live', 'off'); }, 1500);
    } else track.setAttribute('aria-live', 'off');
  }
  function paint() {
    var p = Math.min(1, elapsed / SLIDE_DURATION_MS);
    dots[current] && dots[current].style.setProperty('--p', p.toFixed(4));
  }
  function syncDots() {
    dots.forEach(function (d, i) {
      d.classList.toggle('is-done', i < current);
      d.style.setProperty('--p', i < current ? '1' : '0');
      if (i === current) { d.setAttribute('aria-current', 'true'); d.removeAttribute('tabindex'); }
      else { d.removeAttribute('aria-current'); d.setAttribute('tabindex', '-1'); }
    });
  }
  function syncPause() {
    var paused = userPaused;
    pauseBtn.classList.toggle('is-paused', paused);
    pauseBtn.setAttribute('aria-label', paused ? 'Play slides' : 'Pause slides');
  }

  function go(i, manual) {
    i = (i + n) % n;
    if (manual) setLive(true);
    if (i !== current) {
      var from = slides[current], to = slides[i];
      hydrate(i);
      from.classList.remove('is-active'); from.setAttribute('aria-hidden', 'true'); from.setAttribute('inert', '');
      to.removeAttribute('aria-hidden'); to.removeAttribute('inert'); to.classList.add('is-active');
      current = i;
      hydrate(i + 1);
    }
    elapsed = 0; last = 0;
    syncDots(); paint();
    start();
  }

  function tick(t) {
    raf = 0;
    if (!playing()) { last = 0; return; }
    if (last) elapsed += Math.min(t - last, 100);   // a long gap (tab switch, slow frame) never skips ahead
    last = t;
    if (elapsed >= SLIDE_DURATION_MS) { go(current + 1); return; }
    paint();
    raf = requestAnimationFrame(tick);
  }
  function start() { if (playing() && !raf) { last = 0; raf = requestAnimationFrame(tick); } }
  function update() { setLive(false); syncPause(); if (playing()) start(); else if (raf) { cancelAnimationFrame(raf); raf = 0; last = 0; } }
  function hold(key, value) { if (holds[key] !== value) { holds[key] = value; update(); } }

  // controls
  on(pauseBtn, 'click', function () { userPaused = !userPaused; update(); });
  on(prevBtn, 'click', function () { go(current - 1, true); });
  on(nextBtn, 'click', function () { go(current + 1, true); });
  dots.forEach(function (d, i) { on(d, 'click', function () { go(i, true); }); });
  on(root, 'keydown', function (e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    go(current + (e.key === 'ArrowRight' ? 1 : -1), true);
    if (e.target.classList && e.target.classList.contains('hero-dot')) dots[current].focus();   // arrows move along the slide buttons
  });

  // pause while the visitor is reading or using it: mouse over, keyboard focus inside, finger held down
  on(root, 'pointerenter', function (e) { if (e.pointerType === 'mouse') hold('hover', true); });
  on(root, 'pointerleave', function (e) { if (e.pointerType === 'mouse') hold('hover', false); });
  on(root, 'focusin', function (e) { var fv = true; try { fv = e.target.matches(':focus-visible'); } catch (x) { /* old browser */ } if (fv) hold('focus', true); });
  on(root, 'focusout', function (e) { if (!e.relatedTarget || !root.contains(e.relatedTarget)) hold('focus', false); });

  // swipe on touch screens (vertical scrolling still works: touch-action: pan-y)
  var sx = 0, sy = 0, sid = null;
  on(track, 'pointerdown', function (e) { if (e.pointerType === 'mouse') return; sid = e.pointerId; sx = e.clientX; sy = e.clientY; hold('touch', true); });
  function endTouch(e) {
    if (e.pointerId !== sid) return;
    sid = null; hold('touch', false);
    var dx = e.clientX - sx, dy = e.clientY - sy;
    if (e.type === 'pointerup' && Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) go(current + (dx < 0 ? 1 : -1), true);
  }
  on(track, 'pointerup', endTouch);
  on(track, 'pointercancel', endTouch);

  // pause when the tab is hidden or the hero is scrolled out of view
  on(document, 'visibilitychange', function () { hold('hidden', document.hidden); });
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) { hold('offscreen', !entries[entries.length - 1].isIntersecting); }, { threshold: 0.2 }) : null;
  if (io) io.observe(root);
  function onMotionPref() { if (mqReduce.matches) userPaused = true; update(); }
  if (mqReduce.addEventListener) { mqReduce.addEventListener('change', onMotionPref); cleanups.push(function () { mqReduce.removeEventListener('change', onMotionPref); }); }

  // the next slide's images load once the page has finished loading
  function warm() { if ('requestIdleCallback' in window) requestIdleCallback(function () { hydrate(1); }, { timeout: 2000 }); else setTimeout(function () { hydrate(1); }, 300); }
  if (document.readyState === 'complete') warm(); else on(window, 'load', warm, { once: true });

  root.classList.add('is-ready');
  syncDots(); update();

  window.HeroSlider = {
    go: function (i) { go(i, true); },
    pause: function () { userPaused = true; update(); },
    play: function () { userPaused = false; update(); },
    destroy: function () {
      if (raf) cancelAnimationFrame(raf); raf = 0; clearTimeout(liveTimer);
      if (io) io.disconnect();
      cleanups.forEach(function (f) { f(); }); cleanups = [];
    }
  };
})();
