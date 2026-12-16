/* fx.js — the quiet motion layer: the 3D parallax of the hero headline and of the character in About, and the card tilt.
   Everything is inert under prefers-reduced-motion. */
(function () {
  'use strict';

  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var TOUCH = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  var $ = function (id) { return document.getElementById(id); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  /* ---------- shared pointer ---------- */
  var ptr = { x: 0, y: 0, tx: 0, ty: 0, rx: 0, ry: 0, last: -1e9, tl: -1e9 };   // x/y: smoothed (also idle sway); rx/ry: where the cursor really is
  window.addEventListener('pointermove', function (e) {
    ptr.tx = (e.clientX / (window.innerWidth || 1) - 0.5) * 2;
    ptr.ty = (e.clientY / (window.innerHeight || 1) - 0.5) * 2;
    ptr.last = performance.now(); ptr.rx = ptr.tx; ptr.ry = ptr.ty;
  }, { passive: true });

  /* ---------- phones: tilt the device to look around ---------- */
  if (TOUCH && !reduce && window.DeviceOrientationEvent && typeof window.DeviceOrientationEvent.requestPermission !== 'function') {
    var o0 = null, og = 0, ob = 0;
    window.addEventListener('deviceorientation', function (e) {
      if (e.gamma == null || e.beta == null) return;
      if (!o0) { o0 = { g: e.gamma, b: e.beta }; og = e.gamma; ob = e.beta; }      // the pose you first hold it in is the centre
      ptr.tx = clamp((e.gamma - o0.g) / 20, -1, 1); ptr.ty = clamp((e.beta - o0.b) / 20, -1, 1);
      if (Math.abs(e.gamma - og) + Math.abs(e.beta - ob) > 1.5) { ptr.tl = performance.now(); og = e.gamma; ob = e.beta; }   // only real movement counts
    }, { passive: true });
  }

  /* ---------- hero: the screen and the character parallax in 3D ---------- */
  // --px / --py live on the hero (the headline reads them) and on the 3D character's frame in About
  var stages = [$('home'), $('hero-char')].filter(Boolean);
  function updateStage() {
    if (reduce) return;
    var vh = window.innerHeight || 800;
    for (var i = 0; i < stages.length; i++) {
      var r = stages[i].getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) continue;
      stages[i].style.setProperty('--px', ptr.x.toFixed(3));
      var sy = TOUCH ? clamp((vh * 0.5 - (r.top + r.height * 0.5)) / vh, -1, 1) * 0.9 : 0;   // on phones, scrolling tips the stage
      stages[i].style.setProperty('--py', (ptr.y + sy).toFixed(3));
    }
  }

  /* ---------- loop ---------- */
  var raf = 0;
  function tick(now) {
    raf = 0;
    if (now - Math.max(ptr.last, ptr.tl) > 2600) {                                                // idle sway, wider on a phone where there is no cursor
      ptr.tx = Math.sin(now / (TOUCH ? 2000 : 2600)) * (TOUCH ? 0.95 : 0.4); ptr.ty = Math.cos(now / (TOUCH ? 2600 : 3300)) * (TOUCH ? 0.4 : 0.18);
    }
    ptr.x += (ptr.tx - ptr.x) * 0.06; ptr.y += (ptr.ty - ptr.y) * 0.06;
    updateStage();
    if (!document.hidden) raf = requestAnimationFrame(tick);
  }
  function start() { if (!raf && !reduce) raf = requestAnimationFrame(tick); }

  document.addEventListener('visibilitychange', function () { if (!document.hidden) start(); });

  start();

  /* ---------- cards tilt in 3D under the cursor (the CSS reads --rx --ry --gx --gy) ---------- */
  if (!reduce && window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    var cur = null;
    var clear = function () {
      if (!cur) return;
      ['--rx', '--ry', '--gx', '--gy'].forEach(function (p) { cur.style.removeProperty(p); });
      cur = null;
    };
    document.addEventListener('pointermove', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('.card-media, .tilt') : null;
      if (el !== cur) { clear(); cur = el; }
      if (!el) return;
      var r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.style.setProperty('--ry', ((x - 0.5) * 14).toFixed(2) + 'deg');
      el.style.setProperty('--rx', ((0.5 - y) * 12).toFixed(2) + 'deg');
      el.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
      el.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
    }, { passive: true });
    document.documentElement.addEventListener('mouseleave', clear);
  }
})();
