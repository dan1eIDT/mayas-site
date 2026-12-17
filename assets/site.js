/* Copyright (C) 2026 dan1eIDT */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var script = doc.currentScript;
  var BASE = script ? script.src.replace(/site\.js(\?.*)?$/, '') : 'assets/';
  var LANGS = ['ru', 'en', 'es', 'de', 'ja'];
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add('js');

  /* Russian strings used by dynamic code (the rest of Russian lives in the HTML itself) */
  var RU = {
    news_badge: 'Новость', rel_loading: 'Загружаем релизы…', rel_error: 'Не удалось загрузить данные с GitHub.',
    rel_all: 'Все релизы на GitHub', rel_page: 'Страница релиза', rel_stable: 'Актуальная версия', rel_no_notes: 'Описание не указано.',
    rel_download: 'Скачать APK', mb: 'МБ', downloads: 'скачиваний', lb_close: 'Закрыть', lb_prev: 'Назад', lb_next: 'Вперёд'
  };
  var dict = null, lang = 'ru';

  function t(key) { return (dict && dict[key]) || RU[key] || key; }
  window.getTranslation = function (l, key, fb) { return t(key) || fb || ''; };

  /* ---------- theme ---------- */
  var themeBtn = doc.getElementById('themeToggle');
  function setTheme(v) {
    if (v === 'light') root.setAttribute('data-theme', 'light'); else root.removeAttribute('data-theme');
    try { localStorage.setItem('mayas-theme', v); } catch (_) {}
    if (themeBtn) themeBtn.setAttribute('aria-pressed', v === 'light' ? 'true' : 'false');
    var m = doc.querySelector('meta[name=theme-color]');
    if (m) m.setAttribute('content', v === 'light' ? '#fbfbfd' : '#000000');
  }
  if (themeBtn) {
    themeBtn.setAttribute('aria-pressed', root.getAttribute('data-theme') === 'light' ? 'true' : 'false');
    themeBtn.addEventListener('click', function () {
      setTheme(root.getAttribute('data-theme') === 'light' ? 'dark' : 'light');
    });
  }

  /* ---------- nav ---------- */
  var nav = doc.querySelector('.nav');
  var menuBtn = doc.getElementById('menuToggle');
  function closeNav() {
    root.classList.remove('nav-open');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
  }
  if (menuBtn) {
    menuBtn.addEventListener('click', function () {
      var open = root.classList.toggle('nav-open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeNav(); });
    window.addEventListener('resize', function () { if (window.innerWidth > 860) closeNav(); });
    doc.querySelectorAll('.nav-links a').forEach(function (a) { a.addEventListener('click', closeNav); });
  }
  function onScroll() { if (nav) nav.classList.toggle('scrolled', window.scrollY > 8); }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- i18n ---------- */
  function remember(el, prop) { if (el['_ru_' + prop] === undefined) el['_ru_' + prop] = prop === 'html' ? el.innerHTML : (prop === 'text' ? el.textContent : el.getAttribute(prop)); }

  function apply() {
    var ru = lang === 'ru';
    doc.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      var attr = el.getAttribute('data-i18n-attr');
      if (attr) {
        remember(el, attr);
        el.setAttribute(attr, ru ? el['_ru_' + attr] : (dict[key] !== undefined ? dict[key] : el['_ru_' + attr]));
      } else {
        remember(el, 'text');
        el.textContent = ru ? el._ru_text : (dict[key] !== undefined ? dict[key] : el._ru_text);
      }
    });
    doc.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-html');
      remember(el, 'html');
      el.innerHTML = ru ? el._ru_html : (dict[key] !== undefined ? dict[key] : el._ru_html);
    });
    doc.querySelectorAll('[data-i18n-aria]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-aria');
      remember(el, 'aria-label');
      el.setAttribute('aria-label', ru ? el['_ru_aria-label'] : (dict[key] !== undefined ? dict[key] : el['_ru_aria-label']));
    });
    root.setAttribute('lang', lang);
    doc.querySelectorAll('[data-install-link]').forEach(function (a) { a.setAttribute('href', BASEPATH + 'install/?lang=' + lang); });
    var sel = doc.getElementById('langSelect');
    if (sel) sel.value = lang;
    if (window.renderNews) window.renderNews(lang);
    renderReleases();
    refreshLightbox();
    renderApkMeta();
  }

  var BASEPATH = (function () {
    var d = root.getAttribute('data-depth');
    return d ? new Array(+d + 1).join('../') : '';
  })();

  function setLang(next, persist) {
    if (LANGS.indexOf(next) < 0) next = 'ru';
    if (persist) { try { localStorage.setItem('mayas-lang', next); } catch (_) {} }
    if (next === 'ru') { lang = 'ru'; dict = null; apply(); return; }
    var store = (window.MAYAS_I18N = window.MAYAS_I18N || {});
    if (store[next]) { lang = next; dict = store[next]; apply(); return; }
    var s = doc.createElement('script');
    s.src = BASE + 'i18n/' + next + '.js';
    s.onload = function () { lang = next; dict = store[next] || null; apply(); };
    s.onerror = function () { lang = 'ru'; dict = null; apply(); };
    doc.head.appendChild(s);
  }

  function detectLang() {
    var q = new URLSearchParams(location.search).get('lang');
    if (q && LANGS.indexOf(q) >= 0) return q;
    try { var s = localStorage.getItem('mayas-lang'); if (s && LANGS.indexOf(s) >= 0) return s; } catch (_) {}
    var n = (navigator.language || 'ru').slice(0, 2).toLowerCase();
    return LANGS.indexOf(n) >= 0 ? n : 'ru';
  }

  var langSel = doc.getElementById('langSelect');
  if (langSel) langSel.addEventListener('change', function () { setLang(langSel.value, true); });

  /* ---------- scroll reveal ---------- */
  var revealEls = doc.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window) || reduce) {
    revealEls.forEach(function (el) { el.classList.add('in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    revealEls.forEach(function (el) { io.observe(el); });
  }
  var hero = doc.querySelector('.hero');
  if (hero && !reduce) setTimeout(function () { hero.classList.add('settled'); }, 1800);

  /* ---------- showcase tabs ---------- */
  var items = doc.querySelectorAll('.sc-item');
  if (items.length) {
    var imgs = doc.querySelectorAll('.sc-stage img');
    items.forEach(function (it, i) {
      it.addEventListener('click', function () {
        items.forEach(function (o, j) { o.setAttribute('aria-selected', i === j ? 'true' : 'false'); });
        imgs.forEach(function (im, j) { im.classList.toggle('on', i === j); });
      });
    });
  }

  /* ---------- releases ---------- */
  var releases = null, releaseState = 'loading';
  function cleanNotes(body, max) {
    var s = String(body || '')
      .replace(/\r/g, '')
      .replace(/```[\s\S]*?```/g, '')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/^\s{0,3}#{1,6}\s*/gm, '')
      .replace(/^\s*[-*+]\s+/gm, '• ')
      .replace(/[*_`>]/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    return s.length > max ? s.slice(0, max - 1).replace(/\s+\S*$/, '') + '…' : s;
  }
  function fmtDate(v) {
    try { return new Intl.DateTimeFormat(lang, { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(v)); } catch (_) { return ''; }
  }
  function mk(tag, cls, text) { var n = doc.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  function safeUrl(u) { return typeof u === 'string' && /^https:\/\/github\.com\//.test(u) ? u : 'https://github.com/dan1eIDT/Mayas/releases'; }

  function releaseCard(r, opts) {
    var card = mk('article', 'rel reveal in');
    var top = mk('div', 'rel-top');
    top.appendChild(mk('span', '', opts.latest ? t('rel_stable') : (r.prerelease ? 'pre-release' : 'release')));
    var time = mk('time', '', fmtDate(r.published_at || r.created_at));
    if (r.published_at) time.setAttribute('datetime', r.published_at);
    top.appendChild(time);
    card.appendChild(top);
    card.appendChild(mk('div', 'ver', r.tag_name || r.name || ''));
    var notes = cleanNotes(r.body, opts.max);
    card.appendChild(mk('p', '', notes || t('rel_no_notes')));
    var row = mk('div', 'btn-row');
    var apk = window.MayasReleases.pickApk(r);
    if (apk && opts.download) {
      var d = mk('a', 'btn btn-primary btn-sm');
      d.href = apk.browser_download_url; d.rel = 'noopener';
      d.textContent = t('rel_download') + ' · ' + (apk.size / 1048576).toFixed(1) + ' ' + t('mb');
      row.appendChild(d);
    }
    var l = mk('a', 'btn btn-secondary btn-sm', t('rel_page'));
    l.href = safeUrl(r.html_url); l.target = '_blank'; l.rel = 'noopener';
    row.appendChild(l);
    card.appendChild(row);
    return card;
  }

  function renderReleases() {
    var latestBox = doc.querySelector('[data-latest]');
    var listBox = doc.querySelector('[data-release-list]');
    if (!latestBox && !listBox) return;
    function fail(box) {
      box.textContent = '';
      var p = mk('p', 'state-msg', releaseState === 'loading' ? t('rel_loading') : t('rel_error') + ' ');
      if (releaseState !== 'loading') {
        var a = mk('a', 'link', t('rel_all')); a.href = 'https://github.com/dan1eIDT/Mayas/releases'; a.target = '_blank'; a.rel = 'noopener';
        p.appendChild(a);
      }
      box.appendChild(p);
    }
    var stable = releases && releases.filter(function (r) { return !r.draft; });
    if (latestBox) {
      if (!stable || !stable.length) fail(latestBox);
      else { latestBox.textContent = ''; latestBox.appendChild(releaseCard(window.MayasReleases.latestStable(stable), { latest: true, max: 320, download: true })); }
    }
    if (listBox) {
      if (!stable || !stable.length) fail(listBox);
      else {
        listBox.textContent = '';
        var latest = window.MayasReleases.latestStable(stable);
        stable.slice(0, 5).forEach(function (r) { listBox.appendChild(releaseCard(r, { latest: r === latest, max: 900, download: true })); });
      }
    }
  }

  var apkInfo = null;
  function renderApkMeta() {
    if (!apkInfo) return;
    doc.querySelectorAll('[data-apk-meta]').forEach(function (el) {
      el.textContent = apkInfo.tag + ' · ' + (apkInfo.size / 1048576).toFixed(1) + ' ' + t('mb') + ' · APK';
      el.hidden = false;
    });
    doc.querySelectorAll('[data-apk-spec]').forEach(function (el) {
      var k = el.getAttribute('data-apk-spec');
      el.textContent = k === 'version' ? apkInfo.tag : k === 'size' ? (apkInfo.size / 1048576).toFixed(1) + ' ' + t('mb') : k === 'date' ? fmtDate(apkInfo.date) : apkInfo.name;
    });
  }

  if (window.MayasReleases && doc.querySelector('[data-apk],[data-latest],[data-release-list]')) {
    window.MayasReleases.load().then(function (data) {
      releases = data; releaseState = 'ok';
      var rel = window.MayasReleases.latestStable(data);
      var apk = window.MayasReleases.applyDownloadLinks(rel);
      if (apk) {
        apkInfo = { tag: rel.tag_name, size: apk.size, name: apk.name, date: rel.published_at || rel.created_at };
        renderApkMeta();
      }
      renderReleases();
    }).catch(function () { releaseState = 'error'; renderReleases(); });
  }

  /* ---------- QR (desktop only) ---------- */
  var qrBox = doc.getElementById('qrBox'), qrWrap = doc.getElementById('downloadQr');
  if (qrBox && qrWrap && window.MayasQR && !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
    try {
      window.MayasQR.render(qrBox, new URL(BASEPATH + 'install/', location.href).href, { logo: BASEPATH + 'assets/app_icon.png', label: 'QR', margin: 1 });
      qrWrap.hidden = false;
    } catch (_) {}
  }

  /* ---------- lightbox (features page) ---------- */
  var lb = doc.getElementById('lightbox');
  var refreshLightbox = function () {};
  if (lb) {
    var lbImg = doc.getElementById('lbImg'), lbCount = doc.getElementById('lbCount'), lbCap = doc.getElementById('lbCap'), lbStage = doc.getElementById('lbStage');
    var bClose = doc.getElementById('lbClose'), bPrev = doc.getElementById('lbPrev'), bNext = doc.getElementById('lbNext');
    var shots = Array.prototype.slice.call(doc.querySelectorAll('.gallery .shot'));
    var idx = 0, opener = null, timer = 0;
    var src = function (i) { return shots[(i + shots.length) % shots.length].getAttribute('data-full'); };
    var cap = function (i) { var s = shots[(i + shots.length) % shots.length].querySelector('span'); return s ? s.textContent : ''; };
    var show = function (i, instant) {
      idx = (i + shots.length) % shots.length;
      lbCount.textContent = String(idx + 1).padStart(2, '0') + ' / ' + String(shots.length).padStart(2, '0');
      lbCap.textContent = cap(idx); lbImg.alt = cap(idx);
      if (instant) { lbImg.src = src(idx); return; }
      lbStage.classList.add('is-switching');
      var n = new Image();
      n.onload = n.onerror = function () { lbImg.src = src(idx); lbStage.classList.remove('is-switching'); };
      n.src = src(idx);
    };
    var open = function (i, from) {
      clearTimeout(timer); opener = from; lb.hidden = false; show(i, true);
      root.classList.add('lb-lock'); requestAnimationFrame(function () { lb.classList.add('is-open'); });
      bClose.focus({ preventScroll: true });
    };
    var close = function () {
      lb.classList.remove('is-open'); root.classList.remove('lb-lock');
      timer = setTimeout(function () { lb.hidden = true; }, 250);
      if (opener) opener.focus({ preventScroll: true });
    };
    refreshLightbox = function () {
      bClose.setAttribute('aria-label', t('lb_close')); bPrev.setAttribute('aria-label', t('lb_prev')); bNext.setAttribute('aria-label', t('lb_next'));
    };
    shots.forEach(function (el, i) { el.addEventListener('click', function () { open(i, el); }); });
    bClose.addEventListener('click', close);
    bPrev.addEventListener('click', function () { show(idx - 1); });
    bNext.addEventListener('click', function () { show(idx + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    doc.addEventListener('keydown', function (e) {
      if (lb.hidden) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') show(idx - 1);
      else if (e.key === 'ArrowRight') show(idx + 1);
    });
    var tx = 0;
    lb.addEventListener('touchstart', function (e) { tx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', function (e) {
      var dx = e.changedTouches[0].clientX - tx;
      if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1));
    }, { passive: true });
  }

  /* ---------- legacy anchors from the old one-page layout ---------- */
  var legacy = { '#faq': 'faq/', '#screenshots': 'features/#screenshots', '#roadmap': '#ecosystem', '#download': '#download' };
  if (location.hash && root.getAttribute('data-page') === 'home' && legacy[location.hash] && legacy[location.hash] !== location.hash) {
    var dest = legacy[location.hash];
    if (dest.charAt(0) === '#') location.replace(dest); else location.replace(dest);
  }

  /* ---------- init ---------- */
  var initial = detectLang();
  if (initial !== 'ru') setLang(initial, false); else { dict = null; apply(); }
})();
