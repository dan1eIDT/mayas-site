/* Copyright (C) 2026 dan1eIDT */
(function () {
  var LANGS = ['ru', 'en', 'es', 'de', 'ja'];
  var LS = 'mayas-admin';
  var API = 'https://api.github.com/repos/';
  var cfg = { repo: 'dan1eIDT/mayas-site', branch: 'main', token: '' };
  var items = [];
  var sha = null;
  var editingId = null;
  var pendingImage = null;
  var busy = false;

  try {
    var saved = JSON.parse(localStorage.getItem(LS) || '{}');
    for (var k in saved) if (saved[k]) cfg[k] = saved[k];
  } catch (_) {}

  function $(id) { return document.getElementById(id); }

  function status(msg, kind) {
    var n = $('status');
    n.textContent = msg;
    n.className = 'status' + (kind ? ' ' + kind : '');
  }

  function setBusy(v) {
    busy = v;
    var btns = document.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) btns[i].disabled = v;
  }

  function headers() {
    return { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' };
  }

  function b64FromText(str) {
    var bytes = new TextEncoder().encode(str);
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function textFromB64(b64) {
    var bin = atob(b64.replace(/\s/g, ''));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function blobToB64(blob) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result).split(',')[1]); };
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
  }

  function fileUrl(path) {
    return API + cfg.repo + '/contents/' + path;
  }

  function apiError(res, body) {
    if (res.status === 401) return 'Токен не подошёл (401). Проверь токен.';
    if (res.status === 403) return 'Нет прав (403). У токена должен быть доступ Contents: Read and write к этому репо.';
    if (res.status === 404) return 'Репо или файл не найден (404). Проверь название репо и ветку.';
    if (res.status === 409 || res.status === 422) return 'Файл изменился на GitHub. Нажми «Подключиться» ещё раз и повтори.';
    return 'Ошибка GitHub ' + res.status + (body && body.message ? ': ' + body.message : '');
  }

  function load() {
    cfg.repo = $('repo').value.trim();
    cfg.branch = $('branch').value.trim() || 'main';
    cfg.token = $('token').value.trim();
    if (!cfg.repo || !cfg.token) {
      status('Заполни репо и токен.', 'err');
      return;
    }
    try { localStorage.setItem(LS, JSON.stringify(cfg)); } catch (_) {}
    setBusy(true);
    status('Подключаюсь…');
    fetch(fileUrl('news.json') + '?ref=' + encodeURIComponent(cfg.branch), { headers: headers(), cache: 'no-store' })
      .then(function (res) {
        if (res.status === 404) {
          items = [];
          sha = null;
          return null;
        }
        return res.json().then(function (body) {
          if (!res.ok) throw new Error(apiError(res, body));
          var parsed = JSON.parse(textFromB64(body.content));
          items = Array.isArray(parsed) ? parsed : [];
          sha = body.sha;
        });
      })
      .then(function () {
        sortItems();
        $('editor').hidden = false;
        $('listBox').hidden = false;
        renderList();
        status('Подключено. Новостей: ' + items.length, 'ok');
      })
      .catch(function (e) { status(e.message || 'Не удалось подключиться', 'err'); })
      .then(function () { setBusy(false); });
  }

  function sortItems() {
    items.sort(function (a, b) {
      return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
    });
  }

  function putFile(path, contentB64, message, fileSha) {
    var body = { message: message, content: contentB64, branch: cfg.branch };
    if (fileSha) body.sha = fileSha;
    return fetch(fileUrl(path), { method: 'PUT', headers: headers(), body: JSON.stringify(body) })
      .then(function (res) {
        return res.json().then(function (data) {
          if (!res.ok) throw new Error(apiError(res, data));
          return data;
        });
      });
  }

  function commitNews(message) {
    sortItems();
    var text = JSON.stringify(items, null, 2) + '\n';
    return putFile('news.json', b64FromText(text), message, sha).then(function (data) {
      sha = data.content.sha;
    });
  }

  function titleOf(item) {
    return (item.title && (item.title.ru || item.title.en)) || '(без заголовка)';
  }

  function renderList() {
    var box = $('list');
    box.textContent = '';
    if (!items.length) {
      var empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = 'Пока пусто.';
      box.appendChild(empty);
      return;
    }
    items.forEach(function (item) {
      var row = document.createElement('div');
      row.className = 'row';
      var info = document.createElement('div');
      var t = document.createElement('strong');
      t.textContent = titleOf(item);
      var d = document.createElement('span');
      d.className = 'muted';
      d.textContent = item.date;
      info.appendChild(t);
      info.appendChild(d);
      var actions = document.createElement('div');
      actions.className = 'row-actions';
      var edit = document.createElement('button');
      edit.type = 'button';
      edit.textContent = 'Изменить';
      edit.addEventListener('click', function () { fillForm(item); });
      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'danger';
      del.textContent = 'Удалить';
      del.addEventListener('click', function () { remove(item); });
      actions.appendChild(edit);
      actions.appendChild(del);
      row.appendChild(info);
      row.appendChild(actions);
      box.appendChild(row);
    });
  }

  function today() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function clearForm() {
    editingId = null;
    pendingImage = null;
    $('date').value = today();
    $('image').value = '';
    $('file').value = '';
    $('preview').hidden = true;
    LANGS.forEach(function (l) {
      $('title_' + l).value = '';
      $('text_' + l).value = '';
    });
    $('formTitle').textContent = 'Новая новость';
    $('cancel').hidden = true;
  }

  function showPreview(src) {
    var img = $('preview');
    if (src) {
      img.src = src;
      img.hidden = false;
    } else {
      img.hidden = true;
    }
  }

  function fillForm(item) {
    clearForm();
    editingId = item.id;
    $('date').value = item.date;
    $('image').value = item.image || '';
    showPreview(item.image ? '../' + item.image : '');
    LANGS.forEach(function (l) {
      $('title_' + l).value = (item.title && item.title[l]) || '';
      $('text_' + l).value = (item.text && item.text[l]) || '';
    });
    $('formTitle').textContent = 'Редактирование';
    $('cancel').hidden = false;
    window.scrollTo({ top: $('editor').offsetTop - 20, behavior: 'smooth' });
  }

  function pickFile() {
    var f = $('file').files[0];
    if (!f) return;
    createImageBitmap(f).then(function (bmp) {
      var w = Math.min(1600, bmp.width);
      var h = Math.round(bmp.height * w / bmp.width);
      var c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      c.getContext('2d').drawImage(bmp, 0, 0, w, h);
      c.toBlob(function (blob) {
        if (!blob) {
          status('Не удалось обработать картинку', 'err');
          return;
        }
        pendingImage = blob;
        showPreview(URL.createObjectURL(blob));
        $('image').value = '';
      }, 'image/webp', 0.82);
    }).catch(function () { status('Не удалось прочитать картинку', 'err'); });
  }

  function buildItem(imagePath) {
    var title = {};
    var text = {};
    LANGS.forEach(function (l) {
      var t = $('title_' + l).value.trim();
      var x = $('text_' + l).value.trim();
      if (t) title[l] = t;
      if (x) text[l] = x;
    });
    var item = {
      id: editingId || 'n' + Date.now(),
      date: $('date').value || today(),
      title: title,
      text: text
    };
    if (imagePath) item.image = imagePath;
    return item;
  }

  function save() {
    if (busy) return;
    if (!$('title_ru').value.trim() || !$('text_ru').value.trim()) {
      status('Русский заголовок и текст обязательны.', 'err');
      return;
    }
    setBusy(true);
    status('Публикую…');
    var imagePath = $('image').value.trim();
    var chain = Promise.resolve();
    if (pendingImage) {
      var ext = pendingImage.type === 'image/webp' ? 'webp' : 'png';
      var path = 'assets/news/n' + Date.now() + '.' + ext;
      chain = blobToB64(pendingImage)
        .then(function (b64) { return putFile(path, b64, 'news: add image', null); })
        .then(function () { imagePath = path; });
    }
    chain
      .then(function () {
        var item = buildItem(imagePath);
        var idx = -1;
        for (var i = 0; i < items.length; i++) if (items[i].id === item.id) idx = i;
        if (idx >= 0) items[idx] = item;
        else items.unshift(item);
        return commitNews('news: ' + (editingId ? 'edit' : 'add') + ' ' + item.id);
      })
      .then(function () {
        clearForm();
        renderList();
        status('Опубликовано. На сайте появится через минуту-две.', 'ok');
      })
      .catch(function (e) { status(e.message || 'Не удалось опубликовать', 'err'); })
      .then(function () { setBusy(false); });
  }

  function remove(item) {
    if (busy) return;
    if (!window.confirm('Удалить «' + titleOf(item) + '»?')) return;
    setBusy(true);
    status('Удаляю…');
    var prev = items.slice();
    items = items.filter(function (x) { return x.id !== item.id; });
    commitNews('news: remove ' + item.id)
      .then(function () {
        if (editingId === item.id) clearForm();
        renderList();
        status('Удалено.', 'ok');
      })
      .catch(function (e) {
        items = prev;
        renderList();
        status(e.message || 'Не удалось удалить', 'err');
      })
      .then(function () { setBusy(false); });
  }

  $('repo').value = cfg.repo;
  $('branch').value = cfg.branch;
  $('token').value = cfg.token;
  $('connect').addEventListener('click', load);
  $('save').addEventListener('click', save);
  $('cancel').addEventListener('click', clearForm);
  $('file').addEventListener('change', pickFile);
  $('forget').addEventListener('click', function () {
    try { localStorage.removeItem(LS); } catch (_) {}
    $('token').value = '';
    cfg.token = '';
    status('Токен удалён из браузера.', 'ok');
  });
  clearForm();
  if (cfg.token) load();
})();
