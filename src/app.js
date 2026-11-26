/* Mandi Center — «Карак-кафетерий». Поднос, выбор порций и объёмов, поиск, навигация. */
(function () {
  'use strict';
  var D = JSON.parse(document.getElementById('menu-data').textContent);
  var STORE = 'mandi-karak-cart';
  var TABLE = 'mandi-karak-table';
  var NB = ' ';
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function money(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, NB) + NB + '₸'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function plural(n, a, b, c) { var x = n % 10, y = n % 100; return x === 1 && y !== 11 ? a : x >= 2 && x <= 4 && (y < 10 || y >= 20) ? b : c; }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function sign(catId) { return '<svg class="vsvg" width="30" height="30" viewBox="0 0 40 40" aria-hidden="true">' + (D.ic[catId] || '') + '</svg>'; }
  var MINUS = '<svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>';
  var PLUS = '<svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>';

  /* ---------- Поднос (localStorage, никуда не отправляется) ---------- */
  function split(id) { var p = id.split('|'); return { key: p[0], cook: p[1] || '' }; }
  function valid(id) {
    var s = split(id), e = D.k[s.key];
    if (!e || e.x || e.p == null) return false;
    if (s.cook) { var c = D.c[e.c].cook; if (!c || c.indexOf(s.cook) < 0) return false; }
    return true;
  }
  function load() {
    try {
      var a = JSON.parse(localStorage.getItem(STORE) || '[]');
      if (!Array.isArray(a)) return [];
      return a.filter(function (l) { return l && typeof l.id === 'string' && valid(l.id) && l.qty > 0; })
        .map(function (l) { return { id: l.id, qty: Math.min(99, Math.floor(l.qty)) }; });
    } catch (e) { return []; }
  }
  var cart = load();
  function save() { try { localStorage.setItem(STORE, JSON.stringify(cart)); } catch (e) { /* приватный режим — живём без сохранения */ } }
  function find(id) { for (var i = 0; i < cart.length; i++) if (cart[i].id === id) return cart[i]; return null; }
  function setQty(id, q) {
    var l = find(id);
    if (q <= 0) { cart = cart.filter(function (x) { return x.id !== id; }); }
    else if (l) l.qty = Math.min(99, q);
    else cart.push({ id: id, qty: Math.min(99, q) });
    save(); sync();
  }
  function totals() {
    var n = 0, s = 0;
    cart.forEach(function (l) { var e = D.k[split(l.id).key]; n += l.qty; s += l.qty * e.p; });
    return { n: n, s: s };
  }
  function describe(id) {
    var s = split(id), e = D.k[s.key], c = D.c[e.c];
    return { e: e, c: c, cook: s.cook, opt: [e.l, s.cook].filter(Boolean).join(' · '), ph: e.ph || c.ph };
  }

  /* ---------- Синхронизация интерфейса ---------- */
  var dockCnt = $('.dock__cnt'), dockSum = $('.dock__sum'), trayBtn = $('#tray-open');
  function sync() {
    var t = totals();
    dockCnt.hidden = t.n === 0;
    dockCnt.textContent = t.n;
    dockSum.textContent = t.n ? money(t.s) : 'пока пусто';
    trayBtn.setAttribute('aria-label', t.n ? 'Поднос: ' + t.n + ' ' + plural(t.n, 'позиция', 'позиции', 'позиций') + ', ' + money(t.s) : 'Поднос пока пуст');
    var perCard = {}, perKey = {};
    cart.forEach(function (l) { var k = split(l.id).key; perKey[k] = (perKey[k] || 0) + l.qty; var c = D.k[k].c; perCard[c] = (perCard[c] || 0) + l.qty; });
    $$('[data-card]').forEach(function (el) {
      var b = el.querySelector('.count'); if (!b) return;
      var q = perCard[el.getAttribute('data-card')] || 0;
      b.hidden = !q; b.textContent = q ? '×' + q : '';
    });
    $$('.pill[data-key], .pair__btn[data-key]').forEach(function (el) {
      var q = perKey[el.getAttribute('data-key')] || 0;
      el.classList.toggle('has', q > 0);
      var s = el.querySelector('.q, .pair__q'); if (s) s.textContent = q ? '×' + q : '';
    });
    if (!$('#tray').hidden) renderTray();
    if (!$('#waiter').hidden) renderWaiter();
  }

  /* ---------- Выбор порции / объёма / способа ---------- */
  var sel = {}, cook = {};
  function cardOf(el) { return el.closest('[data-card]'); }
  function swapPhoto(card, src) {
    var im = card.querySelector('.pic__in img');
    if (!im || !src || im.getAttribute('src') === src) return;
    if (reduce) { im.src = src; return; }
    im.style.opacity = '0';
    var pre = new Image();
    pre.onload = pre.onerror = function () { im.src = src; im.style.opacity = '1'; };
    pre.src = src;
  }
  function summary(e) {
    if (e.n && e.n > 1 && e.pp) {
      var s = '<b>' + esc(e.l) + '</b> · по ' + money(e.pp) + ' с человека';
      if (e.pct >= 5) s += ' — на ' + e.pct + NB + '% выгоднее за персону, чем ' + (e.bp === 1 ? 'порция на одного' : e.bp === 2 ? 'порция на двоих' : 'порция на ' + e.bp);
      return s;
    }
    return '<b>' + esc(e.l) + '</b> · ' + money(e.p);
  }
  function refresh(card) {
    var id = card.getAttribute('data-card'), c = D.c[id], key = sel[id], e = key ? D.k[key] : null;
    var needCook = !!(c.cook && !cook[id]);
    var ready = !!e && !needCook;
    var sum = card.querySelector('[data-role="sum"]');
    if (sum) sum.innerHTML = e ? summary(e) + (c.cook && cook[id] ? ' · ' + esc(cook[id]) : '') : '';
    var tag = card.querySelector('[data-role="price"]');
    if (tag) {
      if (e) { tag.className = 'tag'; tag.textContent = money(e.p); }
      else { tag.className = 'tag tag--hint'; tag.textContent = 'выберите ↑'; }
    }
    var btn = card.querySelector('.addsel');
    if (!btn) return;
    btn.setAttribute('aria-disabled', ready ? 'false' : 'true');
    if (btn.classList.contains('addbig')) {
      if (btn.classList.contains('is-done')) return;
      btn.textContent = !e ? btn.getAttribute('data-wait') : needCook ? 'Выберите: барбекю или фрай' : 'В поднос · ' + money(e.p);
    } else {
      btn.setAttribute('aria-label', ready ? 'Добавить в поднос: ' + c.t + ', ' + e.l + ', ' + money(e.p) : 'Сначала выберите объём: ' + c.t);
    }
  }
  function pick(btn) {
    var card = cardOf(btn), id = card.getAttribute('data-card'), key = btn.getAttribute('data-key');
    sel[id] = key;
    $$('[role="radio"][data-key]', card).forEach(function (b) { b.setAttribute('aria-checked', b === btn ? 'true' : 'false'); });
    var im = card.querySelector('.pic__in img');
    swapPhoto(card, btn.getAttribute('data-photo') || (im && im.getAttribute('data-default')));
    refresh(card);
  }
  function pickCook(btn) {
    var card = cardOf(btn), id = card.getAttribute('data-card');
    cook[id] = btn.getAttribute('data-cook');
    $$('[data-cook]', card).forEach(function (b) { b.setAttribute('aria-checked', b === btn ? 'true' : 'false'); });
    refresh(card);
  }
  function nudge(el) {
    if (!el) return;
    if (!reduce) { el.classList.remove('wiggle'); void el.offsetWidth; el.classList.add('wiggle'); }
    var first = el.querySelector('button:not([disabled])'); if (first) first.focus({ preventScroll: true });
  }
  function addSelected(btn) {
    var card = cardOf(btn), id = card.getAttribute('data-card'), c = D.c[id], key = sel[id];
    if (!key) { nudge(card.querySelector('[role="radiogroup"]')); toast(card.querySelector('.vess') ? 'Сначала выберите объём' : card.querySelector('.ves-b') ? 'Сначала выберите объём' : 'Сначала выберите, на сколько персон'); return; }
    if (c.cook && !cook[id]) { nudge(card.querySelector('.cook__row')); toast('Выберите: барбекю или фрай'); return; }
    add(c.cook ? key + '|' + cook[id] : key, btn);
    if (btn.classList.contains('addbig')) {
      btn.classList.add('is-done'); btn.textContent = 'Добавлено в поднос ✓';
      setTimeout(function () { btn.classList.remove('is-done'); refresh(card); }, 1300);
    }
  }

  /* ---------- Добавление + тост + «прыгающая наклейка» ---------- */
  var toastEl = $('#toast'), toastT;
  function toast(text) {
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.classList.remove('show'); }, 1900);
  }
  function fly(from, label) {
    if (reduce || !from || !from.getBoundingClientRect || !document.body.animate) return;
    var a = from.getBoundingClientRect(), b = $('.dock__ico').getBoundingClientRect();
    var f = document.createElement('div');
    f.className = 'fly'; f.textContent = label; f.setAttribute('aria-hidden', 'true');
    document.body.appendChild(f);
    var w = f.offsetWidth, h = f.offsetHeight;
    var x0 = a.left + a.width / 2 - w / 2, y0 = a.top + a.height / 2 - h / 2;
    var x1 = b.left + b.width / 2 - w / 2, y1 = b.top + b.height / 2 - h / 2;
    var anim = f.animate([
      { transform: 'translate(' + x0 + 'px,' + y0 + 'px) rotate(-8deg) scale(1)', opacity: 1 },
      { transform: 'translate(' + (x0 + x1) / 2 + 'px,' + (Math.min(y0, y1) - 70) + 'px) rotate(6deg) scale(1.1)', opacity: 1, offset: 0.45 },
      { transform: 'translate(' + x1 + 'px,' + y1 + 'px) rotate(0) scale(.5)', opacity: 0.2 }
    ], { duration: 620, easing: 'cubic-bezier(.3,.7,.4,1)' });
    anim.onfinish = function () { f.remove(); trayBtn.classList.remove('bump'); void trayBtn.offsetWidth; trayBtn.classList.add('bump'); };
  }
  function add(id, from) {
    if (!valid(id)) return;
    var l = find(id);
    setQty(id, (l ? l.qty : 0) + 1);
    var d = describe(id);
    toast('+1 · ' + d.c.t + (d.opt ? ' · ' + d.opt : ''));
    fly(from, '+1 ' + (d.e.l || d.c.t.split(' ')[0]));
  }

  /* ---------- Шторка «Поднос» ---------- */
  function renderTray() {
    var t = totals();
    $('#tray-empty').hidden = cart.length > 0;
    $('#lines').innerHTML = cart.map(function (l) {
      var d = describe(l.id);
      var pic = d.ph ? '<img src="' + esc(d.ph) + '" alt="" loading="lazy">' : sign(d.c.cat);
      return '<li class="line"><div class="line__pic">' + pic + '</div><div><div class="line__t">' + esc(d.c.t) + '</div>' +
        (d.opt ? '<div class="line__o">' + esc(d.opt) + '</div>' : '') +
        '<div class="line__s">' + money(d.e.p * l.qty) + (l.qty > 1 ? ' <span style="font-weight:500;color:#4A4A55">· ' + l.qty + ' × ' + money(d.e.p) + '</span>' : '') + '</div></div>' +
        '<div class="step"><button type="button" data-step="-1" data-id="' + esc(l.id) + '" aria-label="Убрать одну: ' + esc(d.c.t) + '">' + MINUS + '</button><span>' + l.qty + '</span>' +
        '<button type="button" data-step="1" data-id="' + esc(l.id) + '" aria-label="Добавить ещё: ' + esc(d.c.t) + '">' + PLUS + '</button></div></li>';
    }).join('');
    $('#tray-total').textContent = money(t.s);
    $('#waiter-open').disabled = !cart.length;
    $('#tray-clear').disabled = !cart.length;
  }
  var clearBtn = $('#tray-clear'), clearT;
  function disarm() { clearTimeout(clearT); clearBtn.classList.remove('armed'); clearBtn.textContent = 'Очистить'; }
  clearBtn.addEventListener('click', function () {
    if (clearBtn.classList.contains('armed')) { cart = []; save(); disarm(); sync(); renderTray(); return; }
    clearBtn.classList.add('armed'); clearBtn.textContent = 'Точно очистить?';
    clearT = setTimeout(disarm, 3500);
  });

  /* ---------- Экран для официанта ---------- */
  function renderWaiter() {
    var t = totals();
    $('#wlist').innerHTML = cart.map(function (l) {
      var d = describe(l.id);
      var o = d.e.l ? esc(d.e.l) + (d.cook ? ' · <b>' + esc(d.cook) + '</b>' : '') : (d.cook ? '<b>' + esc(d.cook) + '</b>' : '');
      return '<li class="wline"><span class="wq" aria-label="' + l.qty + ' шт.">' + l.qty + '</span><div><div class="wt">' + esc(d.c.t) + '</div>' + (o ? '<div class="wo">' + o + '</div>' : '') + '</div><span class="ws">' + money(d.e.p * l.qty) + '</span></li>';
    }).join('');
    $('#wtotal').textContent = money(t.s);
    $('#wcount').textContent = 'Итого · ' + t.n + ' шт.';
  }
  var tableIn = $('#table-no');
  try { tableIn.value = localStorage.getItem(TABLE) || ''; } catch (e) { /* без сохранения */ }
  tableIn.addEventListener('input', function () {
    tableIn.value = tableIn.value.replace(/[^\dА-Яа-яA-Za-z-]/g, '');
    try { localStorage.setItem(TABLE, tableIn.value); } catch (e) { /* без сохранения */ }
  });

  /* ---------- Диалоги ---------- */
  var stack = [];
  function openDlg(el, focusEl) {
    stack.push({ el: el, back: document.activeElement });
    el.hidden = false;
    document.documentElement.classList.add('lock');
    setTimeout(function () { (focusEl || el.querySelector('button, input')).focus({ preventScroll: true }); }, 30);
  }
  function closeDlg(el, keepFocus) {
    el.hidden = true;
    var i = -1; stack.forEach(function (s, j) { if (s.el === el) i = j; });
    var item = i > -1 ? stack.splice(i, 1)[0] : null;
    if (!stack.length) document.documentElement.classList.remove('lock');
    if (!keepFocus && item && item.back && item.back.focus) item.back.focus({ preventScroll: true });
  }
  function openTray() { disarm(); renderTray(); openDlg($('#tray'), $('#tray [data-close].x')); }
  trayBtn.addEventListener('click', openTray);
  $('#waiter-open').addEventListener('click', function () {
    if (!cart.length) return;
    closeDlg($('#tray'), true);
    renderWaiter();
    openDlg($('#waiter'), $('#waiter-back'));
    $('#waiter').scrollTop = 0;
  });
  $('#waiter-back').addEventListener('click', function () { closeDlg($('#waiter'), true); trayBtn.focus({ preventScroll: true }); });
  document.addEventListener('keydown', function (ev) {
    if (!stack.length) return;
    var top = stack[stack.length - 1].el;
    if (ev.key === 'Escape') { ev.preventDefault(); if (top.id === 'waiter') { closeDlg(top, true); trayBtn.focus(); } else closeDlg(top); return; }
    if (ev.key === 'Tab') {
      var f = $$('button:not([disabled]), input, a[href]', top).filter(function (x) { return x.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
    }
  });

  /* ---------- Поиск ---------- */
  function norm(s) { return String(s).toLowerCase().replace(/ё/g, 'е'); }
  var index = Object.keys(D.c).map(function (id) {
    var c = D.c[id], cat = D.cats[c.cat];
    return { id: id, t: norm(c.t), text: norm([c.t, c.d, cat.l, c.o.map(function (k) { return D.k[k].l; }).join(' '), (c.cook || []).join(' ')].join(' ')) };
  });
  var resBox = $('#search-res'), hintHtml = resBox.innerHTML, qIn = $('#q');
  function mark(title, words) {
    var n = norm(title), out = '', i = 0;
    var spans = [];
    words.forEach(function (w) { var p = n.indexOf(w); if (p > -1) spans.push([p, p + w.length]); });
    spans.sort(function (a, b) { return a[0] - b[0]; });
    spans.forEach(function (s) { if (s[0] < i) return; out += esc(title.slice(i, s[0])) + '<mark>' + esc(title.slice(s[0], s[1])) + '</mark>'; i = s[1]; });
    return out + esc(title.slice(i));
  }
  function priceText(c) {
    var ps = c.o.map(function (k) { return D.k[k]; }).filter(function (e) { return e.p != null && !e.x; }).map(function (e) { return e.p; });
    if (!ps.length) return 'нет в наличии';
    var mn = Math.min.apply(null, ps);
    return ps.length > 1 ? 'от ' + money(mn) : money(mn);
  }
  function doSearch() {
    var q = norm(qIn.value.trim());
    if (!q) { resBox.innerHTML = hintHtml; return; }
    var words = q.split(/\s+/).filter(Boolean);
    var res = index.filter(function (it) { return words.every(function (w) { return it.text.indexOf(w) > -1; }); });
    res.sort(function (a, b) { var A = a.t.indexOf(words[0]) > -1 ? 0 : 1, B = b.t.indexOf(words[0]) > -1 ? 0 : 1; return A - B; });
    if (!res.length) { resBox.innerHTML = '<div class="search__hint"><span class="hand">ничего не нашли</span><p style="color:#4A4A55;margin:6px 0 0">Попробуйте другое слово — например, «чай» или «курица».</p></div>'; return; }
    resBox.innerHTML = '<p class="vh" role="status">Найдено: ' + res.length + '</p><ul class="res">' + res.map(function (it) {
      var c = D.c[it.id], cat = D.cats[c.cat];
      var pic = c.ph ? '<img src="' + esc(c.ph) + '" alt="" loading="lazy">' : sign(c.cat);
      return '<li><button class="res__a" type="button" data-go="' + esc(it.id) + '"><span class="res__pic">' + pic + '</span><span><span class="res__t">' + mark(c.t, words) + '</span><span class="res__c" style="display:block">' + esc(cat.l) + ' · ' + esc(cat.sl) + '</span></span><span class="res__p">' + priceText(c) + '</span></button></li>';
    }).join('') + '</ul>';
  }
  qIn.addEventListener('input', doSearch);
  $('#search-open').addEventListener('click', function () { openDlg($('#search'), qIn); doSearch(); });
  function go(id) {
    var el = document.getElementById('card-' + id);
    closeDlg($('#search'), true);
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
    setTimeout(function () { var b = el.querySelector('button:not([disabled])'); if (b) b.focus({ preventScroll: true }); }, reduce ? 0 : 500);
  }

  /* ---------- Общий обработчик кликов ---------- */
  document.addEventListener('click', function (ev) {
    var t = ev.target.closest('button, a');
    if (!t) return;
    if (t.hasAttribute('data-close')) { var dlg = t.closest('[role="dialog"]'); if (dlg) closeDlg(dlg); return; }
    if (t.hasAttribute('data-step')) { var id = t.getAttribute('data-id'), l = find(id); setQty(id, (l ? l.qty : 0) + Number(t.getAttribute('data-step'))); renderTray(); return; }
    if (t.hasAttribute('data-go')) { go(t.getAttribute('data-go')); return; }
    if (t.hasAttribute('data-q')) { qIn.value = t.getAttribute('data-q'); doSearch(); qIn.focus(); return; }
    if (t.hasAttribute('data-cook')) { pickCook(t); return; }
    if (t.getAttribute('role') === 'radio' && t.hasAttribute('data-key')) { if (!t.disabled) pick(t); return; }
    if (t.classList.contains('addsel')) { addSelected(t); return; }
    if (t.hasAttribute('data-key') && !t.disabled) { add(t.getAttribute('data-key'), t); return; }
    var href = t.getAttribute('href');
    if (href === '#s-kitchen') { ev.preventDefault(); window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); return; }
  });
  $('#tray .sheet__scrim').addEventListener('click', function () { closeDlg($('#tray')); });

  /* ---------- Навигация: подсветка раздела, цвет панели и строки состояния ---------- */
  var chipbar = $('#chipbar'), chipsBox = $('#chips'), themeMeta = $('meta[name="theme-color"]');
  var cats = $$('.cat'), spyEls = $$('.sec-sign, .cat, .about');
  var curCat = null, curSec = null, ticking = false;
  function centerChip(ch) {
    var left = ch.offsetLeft - chipsBox.offsetLeft - (chipsBox.clientWidth - ch.offsetWidth) / 2;
    chipsBox.scrollTo({ left: Math.max(0, left), behavior: reduce ? 'auto' : 'smooth' });
  }
  function spy() {
    ticking = false;
    var barRect = chipbar.getBoundingClientRect(), barB = barRect.bottom;
    var under = null;
    for (var i = 0; i < spyEls.length; i++) { if (spyEls[i].getBoundingClientRect().top <= barB + 1) under = spyEls[i]; else break; }
    var bg = under ? under.getAttribute('data-bg') : (cats[0] && cats[0].getAttribute('data-bg')) || '#FFFFFF';
    chipbar.style.setProperty('--bar-bg', bg);
    if (themeMeta) themeMeta.setAttribute('content', barRect.top <= 0.5 ? bg : '#FFFFFF');
    var line = barB + (window.innerHeight - barB) * 0.3;
    var act = cats[0], secEl = cats[0];
    for (var j = 0; j < spyEls.length; j++) {
      var el = spyEls[j];
      if (el.getBoundingClientRect().top > line) break;
      if (el.classList.contains('cat')) act = el;
      if (el.hasAttribute('data-sec')) secEl = el;
    }
    var sec = secEl.getAttribute('data-sec');
    if (sec !== curSec) {
      curSec = sec;
      chipbar.setAttribute('data-sec', sec);
      chipsBox.scrollLeft = 0;
      $$('.dock__tab').forEach(function (tb) { var on = tb.getAttribute('data-sec') === sec; tb.classList.toggle('is-on', on); if (on) tb.setAttribute('aria-current', 'true'); else tb.removeAttribute('aria-current'); });
      curCat = null;
    }
    if (act && act.getAttribute('data-sec') !== sec) act = null;
    var catId = act ? act.getAttribute('data-cat') : null;
    if (catId !== curCat) {
      curCat = catId;
      $$('.chip').forEach(function (ch) { var on = ch.getAttribute('data-cat') === catId; ch.classList.toggle('is-on', on); if (on) { ch.setAttribute('aria-current', 'true'); centerChip(ch); } else ch.removeAttribute('aria-current'); });
    }
  }
  /* Высота липкой панели → отступ для якорей, чтобы заголовки не прятались под ней */
  function measureBar() { document.documentElement.style.setProperty('--bar-h', chipbar.offsetHeight + 'px'); }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(spy); } }, { passive: true });
  window.addEventListener('resize', function () { measureBar(); if (!ticking) { ticking = true; requestAnimationFrame(spy); } });
  measureBar();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureBar);

  /* ---------- Открыто / закрыто (Астана, UTC+5) ---------- */
  (function status() {
    var st = $('#status'); if (!st) return;
    var span = st.querySelector('span'), m = /(\d{1,2}):(\d{2})\D+(\d{1,2}):(\d{2})/.exec(span.textContent);
    if (!m) return;
    var now = new Date(), mins = ((now.getUTCHours() + 5) % 24) * 60 + now.getUTCMinutes();
    var o = +m[1] * 60 + +m[2], c = +m[3] * 60 + +m[4];
    var open = o < c ? mins >= o && mins < c : mins >= o || mins < c;
    st.classList.toggle('is-closed', !open);
    span.textContent = open ? 'Открыто до ' + m[3] + ':' + m[4] : 'Откроемся в ' + m[1] + ':' + m[2];
  })();

  sync();
  spy();
})();
