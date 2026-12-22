/* Copyright (C) 2026 dan1eIDT */
(function () {
  var KEY = 'mayas-snow';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Зимний сезон: 1 декабря — конец февраля (по часам посетителя)
  var month = new Date().getMonth();
  if (month !== 11 && month > 1) return;
  var enabled = !reduce;
  try {
    var saved = localStorage.getItem(KEY);
    if (saved) enabled = saved === 'on';
  } catch (_) {}
  var canvas = null, ctx = null, flakes = [], raf = 0, last = 0, w = 0, h = 0, dpr = 1, resizeTimer = 0;
  var root = document.documentElement;

  function targetCount() {
    var n = Math.floor((w * h) / 13000);
    return Math.max(30, Math.min(w < 700 ? 60 : 130, n));
  }

  function makeFlake(spawnTop) {
    var r = 1 + Math.random() * 2.6;
    return {
      x: Math.random() * w,
      y: spawnTop ? -r - Math.random() * 40 : Math.random() * h,
      r: r,
      vy: 22 + r * 14 + Math.random() * 18,
      amp: 8 + Math.random() * 22,
      freq: 0.4 + Math.random() * 0.9,
      phase: Math.random() * Math.PI * 2,
      a: 0.45 + Math.random() * 0.5
    };
  }

  function fit() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var want = targetCount();
    while (flakes.length < want) flakes.push(makeFlake(false));
    if (flakes.length > want) flakes.length = want;
  }

  function build() {
    if (canvas) return;
    canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;z-index:60';
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    fit();
  }

  function frame(t) {
    raf = requestAnimationFrame(frame);
    var dt = Math.min((t - last) / 1000, 0.05);
    last = t;
    var light = root.getAttribute('data-theme') === 'light';
    ctx.clearRect(0, 0, w, h);
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.y += f.vy * dt;
      f.phase += f.freq * dt;
      var x = f.x + Math.sin(f.phase) * f.amp;
      if (f.y - f.r > h) {
        flakes[i] = makeFlake(true);
        continue;
      }
      ctx.globalAlpha = f.a;
      ctx.beginPath();
      ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
      if (light) {
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(91,63,160,.55)';
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  function start() {
    if (raf || !enabled || document.hidden) return;
    build();
    canvas.style.display = 'block';
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (ctx) ctx.clearRect(0, 0, w, h);
  }

  function syncButtons() {
    var btns = document.querySelectorAll('[data-snow-toggle]');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', enabled ? 'true' : 'false');
  }

  function setEnabled(on) {
    enabled = on;
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (_) {}
    if (on) start();
    else {
      stop();
      if (canvas) canvas.style.display = 'none';
    }
    syncButtons();
  }

  function addButton() {
    var theme = document.getElementById('themeToggle');
    if (!theme || document.querySelector('[data-snow-toggle]')) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'icon-btn snow-toggle';
    b.setAttribute('data-snow-toggle', '');
    b.setAttribute('aria-label', 'Снег');
    b.setAttribute('data-i18n-aria', 'aria_snow');
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5"/></svg>';
    theme.parentNode.insertBefore(b, theme);
  }

  function init() {
    addButton();
    var btns = document.querySelectorAll('[data-snow-toggle]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () { setEnabled(!enabled); });
    }
    syncButtons();
    start();
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stop();
    else start();
  });

  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { if (canvas) fit(); }, 150);
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
