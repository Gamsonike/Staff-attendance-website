/* Presently marketing site: theme button, mobile menu and the demo request form. No tracking, no cookies, no outside requests.
   The theme choice is kept in this browser only (localStorage). The page works without this file. */
(function () {
  'use strict';
  var root = document.documentElement;

  // ---- theme: follows the device until the visitor picks one ----
  var toggle = document.querySelector('.theme-toggle');
  function effective() {
    var t = root.getAttribute('data-theme');
    if (t) return t;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function label() { if (toggle) toggle.setAttribute('aria-label', 'Colour theme: ' + effective() + '. Switch to ' + (effective() === 'dark' ? 'light' : 'dark') + '.'); }
  if (toggle) {
    label();
    toggle.addEventListener('click', function () {
      var next = effective() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) { /* private mode: lasts until the page closes */ }
      label();
    });
    if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', label);
  }

  // ---- mobile menu ----
  var menu = document.querySelector('.menu-toggle'), links = document.getElementById('nav-links');
  if (menu && links) {
    var close = function () { links.classList.remove('open'); menu.setAttribute('aria-expanded', 'false'); };
    menu.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      menu.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    links.addEventListener('click', function (e) { if (e.target.closest('a')) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && links.classList.contains('open')) { close(); menu.focus(); } });
  }

  // ---- demo request: opens the visitor's own email app with the details filled in. Nothing is sent or stored by this website. ----
  var form = document.getElementById('demo-form');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = document.getElementById('form-message');
      if (!form.checkValidity()) { form.reportValidity(); return; }
      var f = new FormData(form), lines = [];
      [['name', 'Name'], ['email', 'Work email'], ['phone', 'Phone'], ['organisation', 'Organisation'], ['staff', 'Number of staff'], ['message', 'Message']].forEach(function (p) {
        var v = String(f.get(p[0]) || '').trim(); if (v) lines.push(p[1] + ': ' + v);
      });
      var to = form.getAttribute('data-to'), subject = 'Demo request: ' + (String(f.get('organisation') || '').trim() || 'new enquiry');
      window.location.href = 'mailto:' + to + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(lines.join('\n'));
      if (msg) msg.textContent = 'Your email app should open with your request ready to send. If it does not, email us at ' + to + '.';
    });
  }

  // ---- pricing: monthly or annual (10 payments for 12 months), GHS or USD (illustrative GHS 12 = USD 1) ----
  var controls = document.querySelector('.price-controls');
  if (controls) {
    var state = { billing: 'monthly', currency: 'GHS' }, RATE = 12;
    var fmt = function (v, cur) { var r = Math.round(v * 100) / 100; return cur === 'USD' || r % 1 ? r.toFixed(2) : String(r); };
    var render = function () {
      document.querySelectorAll('.plans .amount').forEach(function (el) {
        var v = +el.getAttribute('data-ghs'); if (state.billing === 'annual') v = v * 10 / 12; if (state.currency === 'USD') v = v / RATE;
        el.textContent = fmt(v, state.currency);
      });
      document.querySelectorAll('.plans .cur').forEach(function (el) { el.textContent = state.currency; });
      document.querySelectorAll('.plans .billed').forEach(function (el) { el.hidden = state.billing !== 'annual'; });
      controls.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-billing') === state.billing || b.getAttribute('data-currency') === state.currency)); });
    };
    controls.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-billing')) state.billing = b.getAttribute('data-billing');
      if (b.hasAttribute('data-currency')) state.currency = b.getAttribute('data-currency');
      render();
    });
  }

  // ---- scroll reveal: cards and section headings fade and rise in once as they come into view.
  //      Nothing is hidden without this script, for reduced motion, or for anything already on screen when the page opens. ----
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!still && 'IntersectionObserver' in window) {
    var SEL = 'main .section .center, .step, .audience, .grid-2 > *, .grid-3 > *, .plan, .check-list.card, .faq details, .contact-grid > *, .table-scroll, .addon, .price-footnote';
    var items = [].slice.call(document.querySelectorAll(SEL)).filter(function (el) { return !el.closest('.legal, .page-hero'); });
    var vh = window.innerHeight, tops = items.map(function (el) { return el.getBoundingClientRect().top; });   // read everything first, then write
    var seen = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target, done = function () { el.classList.remove('reveal', 'is-in'); el.style.removeProperty('--i'); };
        seen.unobserve(el);
        el.classList.add('is-in');
        setTimeout(done, 1400);   // after the transition: back to plain styles, so hover effects apply normally
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    items.forEach(function (el, i) {
      if (tops[i] < vh) return;
      el.style.setProperty('--i', String(Math.min([].indexOf.call(el.parentElement.children, el), 4)));
      el.classList.add('reveal');
      seen.observe(el);
    });
  }

  var y = document.getElementById('year'); if (y) y.textContent = String(new Date().getFullYear());
})();
