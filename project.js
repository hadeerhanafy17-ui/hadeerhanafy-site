/* Behaviour for case-study pages (/projects/*, /ar/projects/*): scroll reveals, the scrolled nav,
   the before / after comparison, film hover previews and one lightbox for films and images.
   No libraries, no innerHTML: every string goes through textContent or attributes. */
(function () {
  'use strict';
  var AR = document.documentElement.lang === 'ar';
  var T = AR
    ? { before: 'قبل', after: 'بعد', close: 'إغلاق', compare: 'اسحب لتقارن قبل وبعد' }
    : { before: 'Before', after: 'After', close: 'Close', compare: 'Drag to compare before and after' };
  var $ = function (id) { return document.getElementById(id); };
  var REDUCE = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var CAN_HOVER = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);

  /* ---------- reveals ---------- */
  var anim = Array.prototype.slice.call(document.querySelectorAll('.reveal, .mask, .rule'));
  if ('IntersectionObserver' in window && !REDUCE) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    anim.forEach(function (el) { io.observe(el); });
  } else {
    anim.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- nav ---------- */
  var nav = $('hh-nav');
  function onScroll() {
    if (nav) nav.classList.toggle('scrolled', window.scrollY > 40);
    var bar = $('hh-progress');
    if (bar) {
      var total = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      bar.style.transform = 'scaleX(' + Math.min(1, window.scrollY / total).toFixed(4) + ')';
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- before / after: one large comparison, a list of pieces to switch between ---------- */
  var cmp = $('pj-cmp');
  if (cmp) {
    var imgB = cmp.querySelector('.cmp-before'), imgA = cmp.querySelector('.cmp-after');
    var range = cmp.querySelector('.cmp-range');
    var caption = $('pj-cmp-cap');
    function setPos(p) {
      p = Math.max(0, Math.min(100, p));
      cmp.style.setProperty('--pos', p.toFixed(1) + '%');
      if (range) range.value = String(Math.round(p));
    }
    function fromPointer(e) {
      var r = cmp.getBoundingClientRect();
      setPos((e.clientX - r.left) / Math.max(1, r.width) * 100);
    }
    var dragging = false;
    cmp.addEventListener('pointerdown', function (e) {
      dragging = true; fromPointer(e);
      if (cmp.setPointerCapture) { try { cmp.setPointerCapture(e.pointerId); } catch (err) {} }
    });
    cmp.addEventListener('pointermove', function (e) { if (dragging) fromPointer(e); });
    function stop() { dragging = false; }
    cmp.addEventListener('pointerup', stop); cmp.addEventListener('pointercancel', stop);
    if (range) {
      range.setAttribute('aria-label', T.compare);
      range.addEventListener('input', function () { setPos(parseFloat(range.value) || 50); });
    }
    setPos(50);

    var pieces = Array.prototype.slice.call(document.querySelectorAll('.cmp-piece'));
    function choose(btn) {
      pieces.forEach(function (b) { b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
      imgB.src = btn.getAttribute('data-before'); imgB.alt = btn.getAttribute('data-before-alt') || T.before;
      imgA.src = btn.getAttribute('data-after'); imgA.alt = btn.getAttribute('data-after-alt') || T.after;
      if (caption) caption.textContent = btn.getAttribute('data-caption') || '';
      setPos(50);
    }
    pieces.forEach(function (b) { b.addEventListener('click', function () { choose(b); }); });
    // a first hint that the line moves: sweep once when the comparison comes into view
    if ('IntersectionObserver' in window && !REDUCE) {
      var hinted = false;
      var seen = new IntersectionObserver(function (en) {
        en.forEach(function (x) {
          if (!x.isIntersecting || hinted) return;
          hinted = true; seen.disconnect();
          var t0 = performance.now();
          (function step(now) {
            if (dragging) return;
            var k = Math.min(1, (now - t0) / 1600);
            setPos(50 + Math.sin(k * Math.PI * 2) * 28);
            if (k < 1) requestAnimationFrame(step); else setPos(50);
          })(t0);
        });
      }, { threshold: 0.6 });
      seen.observe(cmp);
    }
  }

  /* ---------- lightbox for films and images ---------- */
  var lb = $('pj-lightbox'), player = $('pj-player'), image = $('pj-image'), cap = $('pj-cap');
  var back = null;
  function open(kind, src, title, poster, opener) {
    back = opener || document.activeElement;
    lb.setAttribute('aria-label', title || '');
    cap.textContent = title || '';
    if (kind === 'film') {
      image.hidden = true; image.removeAttribute('src');
      player.hidden = false; player.poster = poster || ''; player.src = src; player.currentTime = 0; player.muted = false;
      var pr = player.play();
      if (pr && pr.catch) pr.catch(function () { player.muted = true; player.play().catch(function () {}); });
    } else {
      player.hidden = true; try { player.pause(); } catch (e) {} player.removeAttribute('src');
      image.hidden = false; image.src = src; image.alt = title || '';
    }
    lb.hidden = false;
    document.body.style.overflow = 'hidden';
    lb.focus();
  }
  function close() {
    if (!lb || lb.hidden) return;
    try { player.pause(); } catch (e) {}
    player.removeAttribute('src'); player.load();
    image.removeAttribute('src');
    lb.hidden = true;
    document.body.style.overflow = '';
    if (back && back.focus) { try { back.focus(); } catch (e) {} }
  }
  if (lb) {
    $('pj-lb-close').setAttribute('aria-label', T.close);
    $('pj-lb-close').addEventListener('click', close);
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    document.addEventListener('focusin', function (e) { if (!lb.hidden && !lb.contains(e.target)) lb.focus(); });
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-film]'), function (btn) {
    btn.addEventListener('click', function () {
      open('film', btn.getAttribute('data-film'), btn.getAttribute('data-title'), btn.getAttribute('data-poster'), btn);
    });
    // desktop: the film itself plays, muted, while the cursor is on the card
    var media = btn.parentNode;
    if (!CAN_HOVER || REDUCE || !media) return;
    var v = null;
    media.addEventListener('pointerenter', function () {
      if (v) return;
      v = document.createElement('video');
      v.className = 'card-video'; v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
      v.setAttribute('muted', ''); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
      v.src = btn.getAttribute('data-film');
      media.insertBefore(v, btn);
      v.addEventListener('playing', function () { if (v) v.classList.add('on'); }, { once: true });
      var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
    });
    media.addEventListener('pointerleave', function () {
      if (!v) return; v.pause(); if (v.parentNode) v.parentNode.removeChild(v); v = null;
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-image]'), function (btn) {
    btn.addEventListener('click', function () { open('image', btn.getAttribute('data-image'), btn.getAttribute('data-title'), null, btn); });
  });
})();
