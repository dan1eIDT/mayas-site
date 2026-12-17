/* Copyright (C) 2026 dan1eIDT */
(function () {
  var section = document.getElementById('news');
  var list = document.getElementById('newsList');
  var data = null;
  if (!section || !list) return;

  function pick(map, lang) {
    if (!map) return '';
    return map[lang] || map.en || map.ru || '';
  }

  function fmt(date, lang) {
    try {
      return new Intl.DateTimeFormat(lang, { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(date + 'T12:00:00'));
    } catch (_) {
      return date;
    }
  }

  var base = section.getAttribute('data-base') || '';

  function safeImage(src) {
    if (typeof src !== 'string') return '';
    if (/^assets\//.test(src)) return base + src;
    return /^https:\/\//.test(src) ? src : '';
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function render(lang) {
    if (!data || !data.length) {
      section.hidden = true;
      return;
    }
    var badge = typeof getTranslation === 'function' ? getTranslation(lang, 'news_badge', 'News') : 'News';
    list.textContent = '';
    data.slice(0, 5).forEach(function (item) {
      var card = el('article', 'news-card visible');
      var src = safeImage(item.image);
      if (src) {
        var img = document.createElement('img');
        img.src = src;
        img.alt = '';
        img.loading = 'lazy';
        card.appendChild(img);
      }
      var body = el('div', 'news-body');
      var meta = el('div', 'news-meta');
      meta.appendChild(el('span', 'news-badge', badge));
      var time = el('time', '', fmt(item.date, lang));
      time.setAttribute('datetime', item.date);
      meta.appendChild(time);
      body.appendChild(meta);
      body.appendChild(el('h3', '', pick(item.title, lang)));
      body.appendChild(el('p', '', pick(item.text, lang)));
      card.appendChild(body);
      list.appendChild(card);
    });
    section.hidden = false;
  }

  window.renderNews = function (lang) { render(lang); };

  fetch(base + 'news.json', { cache: 'no-cache' })
    .then(function (r) { return r.ok ? r.json() : []; })
    .then(function (json) {
      data = Array.isArray(json) ? json.slice().sort(function (a, b) {
        return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
      }) : [];
      render(document.documentElement.getAttribute('lang') || 'ru');
    })
    .catch(function () { section.hidden = true; });
})();
