/* [AppName] marketing site: theme button, mobile menu and the demo request form. No tracking, no cookies, no outside requests.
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

  var y = document.getElementById('year'); if (y) y.textContent = String(new Date().getFullYear());
})();
