#!/usr/bin/env node
// Сборка index.html из data/menu.json + src/styles.css + src/app.js.
// Запуск: node build.js            — собрать страницу
//         node build.js --copy DIR — ещё и скопировать нужные фото из DIR в ./images
'use strict';
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const data = JSON.parse(fs.readFileSync(path.join(DIR, 'data/menu.json'), 'utf8'));
const css = fs.readFileSync(path.join(DIR, 'src/styles.css'), 'utf8');
const js = fs.readFileSync(path.join(DIR, 'src/app.js'), 'utf8');
const meta = data.meta;

/* ---------- утилиты ---------- */
const NB = '\u00A0';
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, NB) + NB + '₸';
const plural = (n, one, few, many) => {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return one;
  if (a >= 2 && a <= 4 && (b < 10 || b >= 20)) return few;
  return many;
};
const usedImages = new Set();
const img = (src) => { if (src) usedImages.add(src); return esc(src); };

/* Цвет каждой категории: поле (насыщенный фон) или белая пауза с акцентом. */
const CAT = {
  mandi:         { field: 'saffron' },
  addons:        { field: 'saffron', icon: 'sauce' },
  hot:           { field: 'tomato', icon: 'bowl' },
  starters:      { field: 'white', accent: 'tomato', icon: 'bowl' },
  salads:        { field: 'white', accent: 'mint', icon: 'bowl' },
  sides:         { field: 'white', accent: 'saffron', icon: 'bowl' },
  pita:          { field: 'white', accent: 'pink', icon: 'bowl' },
  breakfast:     { field: 'sky', icon: 'bowl' },
  karak:         { field: 'saffron', liq: '#C98236', icon: 'glass' },
  lemonades:     { field: 'mint', liq: '#F2604F', icon: 'glass' },
  'author-tea':  { field: 'white', accent: 'mint', liq: '#E07A2E', icon: 'cup' },
  coffee:        { field: 'sky', liq: '#7A4B2A', icon: 'cup', cups: true },
  'iced-coffee': { field: 'sky', liq: '#B07A45', icon: 'glass' },
  'not-coffee':  { field: 'white', accent: 'sky', liq: '#6FB45A', icon: 'glass' },
  smoothies:     { field: 'pink', liq: '#B8457A', icon: 'glass' },
  'leaf-tea':    { field: 'white', accent: 'mint', liq: '#B06A2E', icon: 'cup' },
  soda:          { field: 'white', accent: 'sky', icon: 'bottle' },
  tonic:         { field: 'white', accent: 'tomato', icon: 'glass' },
  showcase:      { field: 'pink', icon: 'cake' },
};
const colorOf = (id) => { const c = CAT[id] || { field: 'white', accent: 'saffron' }; return c.field === 'white' ? c.accent : c.field; };
const HEX = { saffron: '#FFC21A', tomato: '#D7301C', mint: '#2FBF71', sky: '#7FD3F0', pink: '#FFC9D6', white: '#FFFFFF' };

/* Фото 140×140 с чёрными полями сверху/снизу — приближаем внутри круга. */
const ZOOM = {
  'images/item-0-5-2.jpg': '--z:1.24;--oy:1%',
  'images/item-0-6-0.jpg': '--z:1.38;--oy:4%',
  'images/item-0-2-4.jpg': '--z:1.12;--oy:-2%',
  'images/item-0-0-11.jpg': '--z:1.06',
};
const zoom = (src) => (ZOOM[src] ? ` style="${ZOOM[src]}"` : '');

/* ---------- иконки ---------- */
const ICON = {
  plus: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v14M3 10h14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
  search: '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M15.5 15.5l5 5" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>',
  close: '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
  minus: '<svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>',
  plus18: '<svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>',
  tray: '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 16h18M5 16a7 7 0 0 1 14 0" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M12 7V5.5M10.5 5.5h3" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M2.5 19h19" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  kitchen: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h18a9 6.5 0 0 1-18 0z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8 9c0-2 2-2 2-4M12.5 9c0-2 2-2 2-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  drinks: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6h12l-1.6 14H7.6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M6.6 11h10.8" stroke="currentColor" stroke-width="2"/><path d="M13 6l2-4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  desserts: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 19.5h17v-7l-17-4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M3.5 13.5l17 3" stroke="currentColor" stroke-width="2"/><circle cx="7" cy="5.5" r="1.8" fill="currentColor"/></svg>',
  arrow: '<svg width="96" height="34" viewBox="0 0 96 34" aria-hidden="true"><path d="M4 8c22 22 52 24 82 10" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M76 10l11 8-12 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  phone: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 3h3l1.5 4.5-2 1.5a11 11 0 0 0 6 6l1.5-2L21 14.5v3A2.5 2.5 0 0 1 18.5 20 15.5 15.5 0 0 1 4 5.5 2.5 2.5 0 0 1 6.5 3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  chat: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-4A8 8 0 1 1 8 18.8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  camera: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17" cy="7" r="1.2" fill="currentColor"/></svg>',
  pin: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.3-7-11.5a7 7 0 0 1 14 0C19 14.7 12 21 12 21z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="9.5" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
};
/* Пиктограммы для плиток-вывесок */
const PICTO = {
  bowl: '<path class="ln" d="M5 20h30a15 11 0 0 1-30 0z"/><path class="ln" d="M14 34h12"/><path class="ln" d="M14 15c0-3 3-3 3-6M22 15c0-3 3-3 3-6"/>',
  sauce: '<path class="ln" d="M8 18h24l-3 16H11z"/><path class="ln" d="M8 18c2-4 6-6 12-6s10 2 12 6"/><path class="ln" d="M14 26h12"/>',
  cake: '<path class="ln" d="M5 33h30V21L5 14z"/><path class="ln" d="M5 22l30 6"/><circle class="fl" cx="11" cy="9" r="2.6"/>',
  cup: '<path class="ln" d="M7 15h22v10a8 8 0 0 1-8 8h-6a8 8 0 0 1-8-8z"/><path class="ln" d="M29 18h2a4 4 0 0 1 0 8h-2"/><path class="ln" d="M14 11c0-2 2-2 2-5M20 11c0-2 2-2 2-5"/>',
  glass: '<path class="ln" d="M9 6h22l-3 28H12z"/><path class="ln" d="M10.5 16h19"/><circle class="ln" cx="18" cy="24" r="1.6"/><circle class="ln" cx="23" cy="20" r="1.2"/>',
  bottle: '<path class="ln" d="M16 4h8v6l3 5v19a2 2 0 0 1-2 2H15a2 2 0 0 1-2-2V15l3-5z"/><path class="ln" d="M13 20h14M13 28h14"/>',
};
const picto = (name) => `<svg class="sign__i vsvg" viewBox="0 0 40 40" aria-hidden="true">${PICTO[name] || PICTO.bowl}</svg>`;

/* Сосуды: высота растёт с объёмом */
function svgGlass(h) {
  const top = 50 - h, d = h * 0.11, yl = top + h * 0.28;
  const xl = 9 + (2 * (yl - top)) / h, xr = 31 - (2 * (yl - top)) / h;
  return `<path class="liq" d="M${xl.toFixed(1)} ${yl.toFixed(1)}H${xr.toFixed(1)}L29.2 48.8H10.8Z"/><path class="ln" d="M9 ${top}H31L29 50H11Z"/>` + (h > 26 ? `<path class="ln" d="M13 ${top + d + 3}v${(h * 0.18).toFixed(1)}" opacity=".5"/>` : '');
}
function svgCup(h) {
  const top = 45 - h;
  return `<path class="liq" d="M9.5 ${top + 3}H26.5V${42}Q26.5 43.5 24 43.5H12Q9.5 43.5 9.5 42Z"/><path class="ln" d="M8 ${top}H28V40Q28 45 23 45H13Q8 45 8 40Z"/><path class="ln" d="M28 ${top + 3}Q34 ${top + 3} 34 ${top + h / 2}Q34 ${top + h - 4} 28 ${top + h - 4}"/><path class="ln" d="M3 49H33"/>`;
}
function svgJug() {
  return '<path class="liq" d="M9.6 22H28.4V45Q28.4 48.6 25 48.6H13Q9.6 48.6 9.6 45Z"/><path class="ln" d="M11 10H28L30 16V45Q30 50 25 50H13Q8 50 8 45V16L6 11Z"/><path class="ln" d="M30 20Q37.5 20 37.5 28T30 36"/>';
}
function svgDallah(withGlass) {
  const pot = '<path class="liq" d="M13.6 39Q11.4 34.5 14 31H26Q28.6 34.5 26.4 39Z"/>' +
    '<path class="ln" d="M12 50H28L26.5 46H13.5Z"/><path class="ln" d="M13.5 46Q8 39 12.5 30.5Q15 27 17.5 25.5H22.5Q25 27 27.5 30.5Q32 39 26.5 46"/>' +
    '<path class="ln" d="M17.5 25.5L18.5 15H21.5L22.5 25.5"/><path class="ln" d="M17 15Q20 8 23 15"/><circle class="fl" cx="20" cy="7.5" r="1.7"/>' +
    '<path class="ln" d="M12.8 33Q6 28 3 17"/><path class="ln" d="M27.5 33Q35 29 30.5 19"/>';
  if (!withGlass) return pot;
  return pot + '<g transform="translate(29 0)"><path class="liq" d="M5.6 39H16.4L15.3 48.7H6.7Z"/><path class="ln" d="M5 35H17L15.8 50H6.2Z"/></g>';
}
function vessel(label, catId) {
  const cups = (CAT[catId] || {}).cups;
  let inner, w = 40;
  switch (label) {
    case 'S': inner = cups ? svgCup(15) : svgGlass(20); break;
    case 'M': inner = cups ? svgCup(21) : svgGlass(28); break;
    case '0,25 л': inner = svgGlass(18); break;
    case '0,3 л': inner = svgGlass(22); break;
    case '0,4 л': inner = svgGlass(28); break;
    case '0,5 л': inner = svgGlass(35); break;
    case '1 л': inner = svgJug(); break;
    case 'большой': inner = svgDallah(false); break;
    case 'на компанию': inner = svgDallah(true); w = 58; break;
    default: return '';
  }
  return `<svg class="vsvg" width="${Math.round(w * 0.9)}" height="47" viewBox="0 0 ${w} 52" aria-hidden="true">${inner}</svg>`;
}
const person = '<svg width="13" height="21" viewBox="0 0 14 22" aria-hidden="true"><circle cx="7" cy="5" r="4"/><path d="M.6 21.6v-6a6.4 6.4 0 0 1 12.8 0v6z"/></svg>';
const people = (n) => `<span class="pp__ppl" aria-hidden="true">${person.repeat(n)}</span>`;

/* ---------- индексы ---------- */
const keyMap = {};      // key -> {card, option}
const cardMap = {};     // cardId -> {card, cat, sec}
for (const s of data.sections) for (const c of s.categories) for (const k of c.cards) {
  cardMap[k.id] = { card: k, cat: c, sec: s };
  for (const o of k.options) keyMap[o.key] = { card: k, option: o, cat: c, sec: s };
}
const minPrice = (card) => Math.min(...card.options.filter((o) => o.price != null).map((o) => o.price));

/* ---------- компоненты ---------- */
const plusBtn = (key, title, label, price) =>
  `<button class="plus" type="button" data-key="${esc(key)}" aria-label="Добавить в поднос: ${esc(title)}${label ? ', ' + esc(label) : ''}, ${esc(money(price))}">${ICON.plus}</button>`;

function noteFor(card) {
  if (card.badge) return '<span class="note">рекомендуем!</span>';
  return '';
}

function picBlock(card, catId) {
  const src = card.photo;
  return `<div class="pic"><div class="pic__in"><img src="${img(src)}" data-default="${esc(src)}" alt="${esc(card.title)}" width="140" height="140" loading="lazy" decoding="async"${zoom(src)}></div><span class="count" hidden></span></div>`;
}

/* Варианты объёма у напитков: сосуды-переключатели */
function vesselRow(card, catId) {
  const btns = card.options.map((o) => {
    const ph = o.photo ? ` data-photo="${img(o.photo)}"` : '';
    return `<button class="ves" type="button" role="radio" aria-checked="false" data-key="${esc(o.key)}"${ph} aria-label="${esc(o.label)}, ${esc(money(o.price))}">${vessel(o.label, catId)}<span class="ves__l">${esc(o.label)}</span><span class="ves__p">${esc(money(o.price))}</span></button>`;
  }).join('');
  return `<div class="vess" role="radiogroup" aria-label="Объём: ${esc(card.title)}">${btns}</div>`;
}

function dish(card, catId, opts = {}) {
  const multi = card.options.length > 1;
  const o = card.options[0];
  const hasPhoto = !!card.photo;
  const wide = opts.wide ? ' dish--wide' : '';
  const signCls = hasPhoto ? '' : ' dish--sign';
  const listCls = opts.list ? ' dish--list' : '';
  const oos = !multi && o.outOfStock;
  let head;
  if (hasPhoto) {
    head = picBlock(card, catId) + noteFor(card) + `<h3 class="dish__t">${esc(card.title)}</h3>`;
  } else {
    head = `<div class="sign"><h3 class="sign__t">${esc(card.title)}</h3>${picto((CAT[catId] || {}).icon)}<span class="count" hidden></span></div>`;
  }
  const desc = card.desc ? `<p class="dish__d">${esc(card.desc)}</p>` : '';
  let body = '', foot;
  if (multi) {
    body = vesselRow(card, catId);
    foot = `<div class="foot"><span class="tag tag--hint" data-role="price">выберите ↑</span><button class="plus addsel" type="button" aria-disabled="true" aria-label="Сначала выберите объём: ${esc(card.title)}">${ICON.plus}</button></div>`;
  } else {
    const vol = o.label ? `<span class="vol">${vessel(o.label, catId)}${esc(o.label)}</span>` : '';
    body = vol;
    if (oos) {
      foot = `<div class="foot"><button class="soldout" type="button" data-key="${esc(o.key)}" disabled aria-label="${esc(card.title)} — нет в наличии, добавить нельзя">нет в наличии</button></div>`;
    } else {
      foot = `<div class="foot"><span class="tag">${esc(money(o.price))}</span>${plusBtn(o.key, card.title, o.label, o.price)}</div>`;
    }
  }
  const liq = (CAT[catId] || {}).liq ? ` style="--liq:${CAT[catId].liq}"` : '';
  if (opts.list && !hasPhoto && !multi) {
    /* Плитка-вывеска целиком: название, описание, цена и «+» внутри */
    return `<article class="dish dish--tile${oos ? ' dish--oos' : ''}" id="card-${esc(card.id)}" data-card="${esc(card.id)}"${liq}><div class="sign"><h3 class="sign__t">${esc(card.title)}</h3>${picto((CAT[catId] || {}).icon)}<span class="count" hidden></span>${desc}${body}${foot}</div></article>`;
  }
  return `<article class="dish${wide}${signCls}${listCls}${oos ? ' dish--oos' : ''}" id="card-${esc(card.id)}" data-card="${esc(card.id)}"${liq}>${head}${desc}${body}${foot}</article>`;
}

/* Манди: постер-карточка с кнопками-«человечками» 1/2/5 */
function mandiCard(card) {
  const slots = [1, 2, 5];
  const bySlot = {};
  for (const o of card.options) bySlot[o.persons || 1] = o;
  const avail = Object.keys(bySlot).map(Number);
  const mn = Math.min(...avail), mx = Math.max(...avail);
  const slotLabel = { 1: '1 персона', 2: '2 персоны', 5: '5 персон' };
  const buttons = slots.map((n) => {
    const o = bySlot[n];
    if (!o) {
      const why = n < mn ? `только от ${mn}` : `только до ${mx}`;
      return `<button class="pp__b is-none" type="button" disabled aria-label="${slotLabel[n]} — нет, ${why}">${people(n)}<span class="pp__n">${slotLabel[n]}</span><span class="pp__p">—</span><span class="pp__pp">${why}</span></button>`;
    }
    const pct = o.perPersonVs && o.perPersonVs.pct >= 5 ? o.perPersonVs.pct : 0;
    const per = o.perPerson && (o.persons || 1) > 1 ? `<span class="pp__pp">по ${esc(money(o.perPerson))}</span>` : '<span class="pp__pp">&nbsp;</span>';
    const disc = pct ? `<span class="disc" aria-hidden="true">−${pct}${NB}%</span>` : '';
    const ph = o.photo ? ` data-photo="${img(o.photo)}"` : '';
    const aria = `${o.label}, ${money(o.price)}` + (o.perPerson && (o.persons || 1) > 1 ? `, по ${money(o.perPerson)} с человека` : '') + (pct ? `, выгоднее на ${pct}${NB}%` : '');
    return `<button class="pp__b" type="button" role="radio" aria-checked="false" data-key="${esc(o.key)}"${ph} aria-label="${esc(aria)}">${disc}${people(n)}<span class="pp__n">${esc(o.label)}</span><span class="pp__p">${esc(money(o.price))}</span>${per}</button>`;
  }).join('');
  const cook = card.options[0].cookingOptions;
  const cookHtml = cook ? `<div class="cook"><span class="cook__lbl" id="cook-${esc(card.id)}">Как приготовить судак?</span><div class="cook__row" role="radiogroup" aria-labelledby="cook-${esc(card.id)}">${cook.map((c) => `<button class="cook__b" type="button" role="radio" aria-checked="false" data-cook="${esc(c)}">${esc(c[0].toUpperCase() + c.slice(1))}</button>`).join('')}</div>${card.hint ? `<p class="cook__hint">${esc(card.hint)}</p>` : ''}</div>` : '';
  const ups = (card.upsellKeys || []).map((k) => {
    const e = keyMap[k];
    return `<button class="pill" type="button" data-key="${esc(k)}" aria-label="Добавить к манди: ${esc(e.card.title)}, ${esc(money(e.option.price))}"><span class="pl">${ICON.plus18}</span><span>${esc(e.card.title)}<b>${esc(money(e.option.price))}</b></span><span class="q"></span></button>`;
  }).join('');
  const rest = card.title.replace(/^Манди\s+/, '');
  const titleHtml = rest !== card.title ? `<span class="pre">Манди</span> ${esc(rest)}` : esc(card.title);
  const src = card.photo;
  return `<article class="mandi${card.badge ? ' has-rec' : ''}" id="card-${esc(card.id)}" data-card="${esc(card.id)}">
${card.badge ? '<span class="rec">рекомендуем!</span>' : ''}
<div class="mandi__head"><div><h3 class="mandi__t">${titleHtml}</h3><p class="mandi__d">${esc(card.desc)}</p></div>
<div class="mandi__pic"><div class="pic__in"><img src="${img(src)}" data-default="${esc(src)}" alt="${esc(card.title)}" width="140" height="140" loading="lazy" decoding="async"${zoom(src)}></div><span class="count" hidden></span></div></div>
<div class="pp" role="radiogroup" aria-label="На сколько персон: ${esc(card.title)}">${buttons}</div>
${cookHtml}
<p class="sum" data-role="sum" aria-live="polite"></p>
<button class="addbig addsel" type="button" aria-disabled="true" data-wait="Выберите, на сколько персон">Выберите, на сколько персон</button>
${ups ? `<div class="ups"><span class="ups__lbl">к манди:</span><div class="ups__row">${ups}</div></div>` : ''}
</article>`;
}

function pairingBlock(cat) {
  const p = cat.pairing;
  if (!p) return '';
  const rows = p.keys.map((k) => {
    const e = keyMap[k];
    const ph = e.option.photo || e.card.photo;
    const pic = ph ? `<img src="${img(ph)}" alt="" width="58" height="58" loading="lazy" decoding="async">` : `<svg class="vsvg" width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">${PICTO[(CAT[e.cat.id] || {}).icon] || PICTO.bowl}</svg>`;
    const lbl = e.option.label ? `<div class="pair__l">${esc(e.option.label)}</div>` : `<div class="pair__l">${esc(e.cat.label)}</div>`;
    return `<div class="pair"><div class="pair__pic">${pic}</div><div><div class="pair__t">${esc(e.card.title)}</div>${lbl}</div><button class="pair__btn" type="button" data-key="${esc(k)}" aria-label="Добавить в поднос: ${esc(e.card.title)}${e.option.label ? ', ' + esc(e.option.label) : ''}, ${esc(money(e.option.price))}">${esc(money(e.option.price))}<span class="plus-i">${ICON.plus18}</span><span class="pair__q"></span></button></div>`;
  }).join('');
  return `<aside class="pairing" aria-labelledby="pairing-t"><div class="pairing__head"><h3 class="pairing__t" id="pairing-t">${esc(p.title)}</h3><p class="pairing__s">${esc(p.subtitle)}</p></div>${rows}</aside>`;
}

const LEAD_IN_SIGN = new Set(['showcase']); // эта строка уже стоит рукописной пометкой под вывеской «Десерты»
function catHead(cat, extra = '') {
  const n = cat.cards.length;
  const lead = cat.lead && cat.layout !== 'feature' && !LEAD_IN_SIGN.has(cat.id) ? `<p class="cat__lead">${esc(cat.lead)}</p>` : '';
  return `<header class="cat__head"><h2 class="cat__t" id="h-${esc(cat.id)}">${esc(cat.label)}</h2><div class="cat__meta"><span class="cat__n">${n} ${plural(n, 'позиция', 'позиции', 'позиций')}</span>${extra}</div>${lead}</header>`;
}

/* ---------- категории ---------- */
function renderMandi(cat) {
  const cards = cat.cards;
  const from = Math.min(...cards.map(minPrice));
  const picks = cards.map((k) => {
    const short = k.title.replace(/^Манди\s+/, '');
    return `<a class="pick" href="#card-${esc(k.id)}"><img src="${img(k.options[0].photo || k.photo)}" alt="" width="42" height="42" loading="lazy" decoding="async"${zoom(k.options[0].photo || k.photo)}><span><b>${esc(short[0].toUpperCase() + short.slice(1))}</b><small>от ${esc(money(minPrice(k)))}</small></span></a>`;
  }).join('');
  const list = [];
  cards.forEach((k, i) => {
    list.push(mandiCard(k));
    if (i === 1) list.push(pairingBlock(cat));
  });
  return `<div class="hero">
<div class="hero__grid">
<div><span class="hero__kicker">${esc((cat.labelOriginal && cat.labelOriginal[0]) || 'фирменное блюдо').toLowerCase()}</span>
<h2 class="hero__t" id="h-${esc(cat.id)}">${esc(cat.label)}<span lang="ar" dir="rtl">مندي</span></h2></div>
<p class="hero__arrow" aria-hidden="true">${esc(cat.subtitle)}${ICON.arrow}</p>
<div class="hero__pic"><img src="${img(cat.cover)}" alt="Манди на большом подносе" width="900" height="1258" fetchpriority="high" decoding="async"><span class="hero__price">от ${esc(money(from))}</span></div>
<div><p class="hero__txt">${esc(cat.descriptionFull || cat.lead)}</p>
<nav class="picker" aria-label="Какое манди"><span class="picker__lbl">${esc(cat.subtitle)} — выберите мясо:</span><div class="picker__row">${picks}</div></nav></div>
</div></div>
<div class="mandi-list">${list.join('\n')}</div>`;
}

function renderKarak(cat) {
  const [main, ...rest] = cat.cards;
  const src = main.photo;
  const btns = main.options.map((o) => {
    const ph = o.photo ? ` data-photo="${img(o.photo)}"` : '';
        return `<button class="pp__b ves-b" type="button" role="radio" aria-checked="false" data-key="${esc(o.key)}"${ph} aria-label="${esc(o.label)}, ${esc(money(o.price))}">${vessel(o.label, cat.id)}<span class="pp__n">${esc(o.label)}</span><span class="pp__p">${esc(money(o.price))}</span></button>`;
  }).join('');
  const poster = `<article class="poster mandi-like" id="card-${esc(main.id)}" data-card="${esc(main.id)}" style="--liq:${CAT.karak.liq}">
<div class="poster__pic"><div class="pic__in"><img src="${img(src)}" data-default="${esc(src)}" alt="${esc(main.title)}" width="820" height="1091" loading="lazy" decoding="async"></div><span class="count" hidden></span>${main.badge ? '<span class="rec" style="left:auto;right:30px;top:6px">рекомендуем!</span>' : ''}</div>
<h3 class="poster__t"><span>${esc(main.title)}</span></h3>
<div><div class="pp" role="radiogroup" aria-label="Объём: ${esc(main.title)}">${btns}</div>
<p class="sum" data-role="sum" aria-live="polite"></p>
<button class="addbig addsel" type="button" aria-disabled="true" data-wait="Выберите объём">Выберите объём</button></div>
</article>`;
  const others = rest.map((k) => dish(k, cat.id, { wide: true })).join('');
  return `${catHead(cat)}${poster}<div class="grid">${others}</div>`;
}

function renderGrid(cat) {
  const isList = cat.layout === 'list';
  const odd = cat.cards.length % 2 === 1 && cat.cards.length >= 3;
  const items = cat.cards.map((k, i) => dish(k, cat.id, { wide: odd && i === 0 && !!k.photo, list: isList })).join('');
  const vols = cat.cards.flatMap((k) => k.options.map((o) => o.label)).filter((l) => /^\d+(,\d+)? л$/.test(l)).map((l) => parseFloat(l.replace(',', '.')));
  const volTxt = vols.length ? `от ${String(Math.min(...vols)).replace('.', ',')} до ${String(Math.max(...vols)).replace('.', ',')}${NB}л` : '';
  const cover = cat.cover ? `<figure class="cover"><img src="${img(cat.cover)}" alt="${esc(cat.label)}" width="820" height="655" loading="lazy" decoding="async">${volTxt ? `<figcaption class="hand">${volTxt}</figcaption>` : ''}</figure>` : '';
  return `${catHead(cat)}${cover}<div class="grid">${items}</div>`;
}

function renderAddons(cat) {
  const items = cat.cards.map((k) => {
    const o = k.options[0];
    return `<article class="dish addon" id="card-${esc(k.id)}" data-card="${esc(k.id)}"><div class="addon__txt"><h3 class="dish__t">${esc(k.title)}</h3><div class="addon__p">${esc(money(o.price))}</div></div><span class="count" hidden></span>${plusBtn(o.key, k.title, '', o.price)}</article>`;
  }).join('');
  return `${catHead(cat)}<div class="grid grid--tight">${items}</div>`;
}

function renderCat(cat, sec, prevColor, nextColor) {
  const conf = CAT[cat.id] || { field: 'white', accent: 'saffron' };
  const color = colorOf(cat.id);
  const fieldCls = conf.field === 'white' ? `f-white a-${conf.accent}` : `f-${conf.field}`;
  const myField = conf.field;
  const join = prevColor === myField ? ' join' : '';
  const edge = myField !== 'white' && nextColor !== myField ? ' edge' : '';
  let inner;
  if (cat.layout === 'feature') inner = renderMandi(cat);
  else if (cat.id === 'addons') inner = renderAddons(cat);
  else if (cat.id === 'karak') inner = renderKarak(cat);
  else inner = renderGrid(cat);
  const bg = HEX[myField];
  return `<section class="cat field ${fieldCls}${join}${edge}" id="c-${esc(cat.id)}" data-cat="${esc(cat.id)}" data-sec="${esc(sec.id)}" data-bg="${bg}" aria-labelledby="h-${esc(cat.id)}"><div class="wrap">${inner}</div></section>`;
}

function megaWord(word) {
  return [...word].map((ch) => `<span>${esc(ch)}</span>`).join('');
}

/* ---------- страница ---------- */
const sectionsHtml = [];
const chips = [];
const order = []; // плоский список категорий для расчёта соседей
for (const s of data.sections) for (const c of s.categories) order.push({ s, c });
order.forEach(({ s, c }, i) => {
  const prev = i > 0 && order[i - 1].s.id === s.id ? (CAT[order[i - 1].c.id] || {}).field : null;
  const next = i < order.length - 1 && order[i + 1].s.id === s.id ? (CAT[order[i + 1].c.id] || {}).field : null;
  c.__html = renderCat(c, s, prev, next);
  chips.push(`<a class="chip c-${colorOf(c.id)}" href="#c-${esc(c.id)}" data-sec="${esc(s.id)}" data-cat="${esc(c.id)}">${esc(c.chip || c.label)}</a>`);
});
const SEC_SIGN = {
  drinks: (s) => `<div class="sec-sign" id="sign-${s.id}" data-sec="${s.id}" data-bg="#FFFFFF"><div class="wrap"><h2 class="mega" aria-label="${esc(s.label)}">${megaWord(s.label)}</h2><span class="hand">${s.categories.slice(0, 3).map((c) => esc((c.chip || c.label).toLowerCase())).join(', ')} и ещё ${s.categories.length - 3} ${plural(s.categories.length - 3, 'раздел', 'раздела', 'разделов')} ↓</span></div></div>`,
  desserts: (s) => `<div class="sec-sign" id="sign-${s.id}" data-sec="${s.id}" data-bg="#FFFFFF"><div class="wrap"><h2 class="mega" aria-label="${esc(s.label)}">${megaWord(s.label)}</h2><span class="hand">${esc((s.categories[0].lead || '').toLowerCase())} ↓</span></div></div>`,
};
for (const s of data.sections) {
  const sign = SEC_SIGN[s.id] ? SEC_SIGN[s.id](s) : '';
  sectionsHtml.push(`<div class="sec" id="s-${esc(s.id)}" data-sec="${esc(s.id)}">${sign}${s.categories.map((c) => c.__html).join('\n')}</div>`);
}

/* Данные для корзины и поиска (только то, что нужно скрипту) */
const slim = { k: {}, c: {}, cats: {} };
for (const s of data.sections) for (const c of s.categories) {
  slim.cats[c.id] = { l: c.label, s: s.id, sl: s.label };
  for (const k of c.cards) {
    slim.c[k.id] = { t: k.title, d: k.desc || '', ph: k.photo || '', cat: c.id, o: k.options.map((o) => o.key), cook: k.options[0].cookingOptions || null };
    for (const o of k.options) {
      const e = { c: k.id, l: o.label || '', p: o.price };
      if (o.photo) e.ph = o.photo;
      if (o.outOfStock) e.x = 1;
      if (o.persons) e.n = o.persons;
      if (o.perPerson && (o.persons || 1) > 1) e.pp = o.perPerson;
      if (o.perPersonVs) { e.pct = o.perPersonVs.pct; e.bp = o.perPersonVs.basePersons; }
      slim.k[o.key] = e;
    }
  }
}
slim.ic = {}; for (const id of Object.keys(slim.cats)) slim.ic[id] = PICTO[(CAT[id] || {}).icon] || PICTO.bowl;

const L = meta.links;
const tel = L.phone.replace(/[^+\d]/g, '');
const dock = `<nav class="dock" aria-label="Разделы и поднос">
${data.sections.map((s) => `<a class="dock__tab" href="#s-${esc(s.id)}" data-sec="${esc(s.id)}">${ICON[s.id] || ''}<span>${esc(s.label)}</span></a>`).join('')}
<button class="dock__tray" type="button" id="tray-open" aria-haspopup="dialog" aria-controls="tray"><span class="dock__ico">${ICON.tray}<span class="dock__cnt" hidden>0</span></span><span class="dock__txt"><span class="dock__lbl">Поднос</span><span class="dock__sum">пока пусто</span></span></button>
</nav>`;

const about = `<footer class="about" id="about" data-bg="#16161D" aria-labelledby="about-t"><div class="wrap about__grid">
<div><h2 class="about__name" id="about-t">${esc(meta.brand)}<span lang="ar" dir="rtl">مندي</span></h2>
<p class="about__cui">${esc(meta.cuisine)}</p>
<span class="halal">${esc(meta.halalNote)}</span>
<dl class="about__rows"><div><dt>адрес</dt><dd>${esc(meta.address)}</dd></div><div><dt>часы</dt><dd>${esc(meta.hours)}</dd></div></dl></div>
<div><div class="links">
<a class="lnk lnk--call" href="tel:${esc(tel)}">${ICON.phone}Позвонить</a>
<a class="lnk lnk--wa" href="${esc(L.whatsapp)}" target="_blank" rel="noopener">${ICON.chat}WhatsApp</a>
<a class="lnk lnk--ig" href="${esc(L.instagram)}" target="_blank" rel="noopener">${ICON.camera}Instagram</a>
<a class="lnk lnk--2gis" href="${esc(L.twogis)}" target="_blank" rel="noopener">${ICON.pin}2ГИС</a>
</div>
<p class="about__note"><strong>О составе блюд и аллергенах спросите официанта.</strong><br>Поднос — это ваш список для официанта. Он хранится только на этом телефоне и никуда не отправляется.</p>
<p class="about__note" style="font-size:13.5px;opacity:.92">Цены в тенге.</p></div>
</div></footer>`;

const tray = `<div class="sheet" id="tray" role="dialog" aria-modal="true" aria-labelledby="tray-t" hidden>
<div class="sheet__scrim" data-close></div>
<div class="sheet__panel">
<div class="sheet__head"><h2 class="sheet__t" id="tray-t">Поднос</h2><button class="x" type="button" data-close aria-label="Закрыть поднос">${ICON.close}</button></div>
<p class="sheet__sub">хранится только на этом телефоне</p>
<div class="sheet__body"><ul class="lines" id="lines"></ul>
<div class="empty" id="tray-empty"><span class="hand">поднос пока пуст</span><p>Нажмите «+» у блюда или напитка — оно появится здесь.</p></div></div>
<div class="sheet__foot">
<div class="total"><span>Итого</span><b id="tray-total">0${NB}₸</b></div>
<p class="privacy">Поднос никуда не отправляется — это список, чтобы показать официанту. Заказ принимает официант.</p>
<div class="acts"><button class="btn btn--ghost" type="button" id="tray-clear">Очистить</button><button class="btn btn--main" type="button" id="waiter-open">Показать официанту</button></div>
</div></div></div>`;

const waiter = `<div class="waiter" id="waiter" role="dialog" aria-modal="true" aria-labelledby="waiter-t" hidden><div class="waiter__in">
<div class="waiter__top"><p class="waiter__k" id="waiter-t">Покажите официанту</p><div class="waiter__brand">${esc(meta.brand)}</div></div>
<label class="table"><span>Стол №</span><input id="table-no" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="впишите номер"></label>
<ol class="wlist" id="wlist"></ol>
<div class="wtotal"><span id="wcount">Итого</span><b id="wtotal">0${NB}₸</b></div>
<p class="waiter__note">Список собран гостем в онлайн-меню. Он не отправлен на кухню — пожалуйста, примите заказ.</p>
</div><div class="waiter__bar"><button class="btn" type="button" id="waiter-back">← Назад к меню</button></div></div>`;

const search = `<div class="search" id="search" role="dialog" aria-modal="true" aria-label="Поиск по меню" hidden>
<div class="search__bar"><label class="search__field">${ICON.search}<span class="vh">Найти в меню</span><input id="q" type="search" placeholder="Найти блюдо или напиток" autocomplete="off" enterkeyhint="search"></label><button class="x" type="button" data-close aria-label="Закрыть поиск">${ICON.close}</button></div>
<div class="search__res" id="search-res"><div class="search__hint"><span class="hand">например:</span><div class="qchips">${['манди', 'карак', 'лимонад', 'хумус', 'чизкейк', 'матча'].map((w) => `<button class="qchip" type="button" data-q="${w}">${w}</button>`).join('')}</div></div></div>
</div>`;

const html = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(meta.brand)} — меню</title>
<meta name="description" content="Меню ${esc(meta.brand)}: манди на 1, 2 и 5 персон, карак, лимонады, кофе и десерты. ${esc(meta.cuisine)}, ${esc(meta.halalNote.toLowerCase())}. ${esc(meta.address)}.">
<meta name="theme-color" content="#FFFFFF">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Caveat:wght@700&family=Rubik:wght@400;500;600;700;800;900&display=swap">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Ccircle cx='32' cy='32' r='29' fill='%23FFC21A' stroke='%2316161D' stroke-width='5'/%3E%3Cpath d='M14 38h36a18 12 0 0 1-36 0z' fill='%2316161D'/%3E%3C/svg%3E">
<style>
${css}
</style>
</head>
<body>
<a class="vh" href="#main">К меню</a>
<header class="top">
<a class="brand" href="#s-kitchen" aria-label="${esc(meta.brand)} — в начало меню"><span class="brand__mark" aria-hidden="true"><span lang="ar">مندي</span></span><span class="brand__name">${esc(meta.brand)}<small>${esc(meta.halalNote)} · Астана</small></span></a>
<span class="status" id="status"><i aria-hidden="true"></i><span>${esc(meta.hours.replace('Ежедневно, ', ''))}</span></span>
</header>
<nav class="chipbar" id="chipbar" aria-label="Категории меню">
<button class="iconbtn" type="button" id="search-open" aria-label="Поиск по меню" aria-haspopup="dialog" aria-controls="search">${ICON.search}</button>
<div class="chips" id="chips">${chips.join('')}</div>
</nav>
<main id="main">
${sectionsHtml.join('\n')}
</main>
${about}
${dock}
${tray}
${waiter}
${search}
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<script type="application/json" id="menu-data">${JSON.stringify(slim).replace(/</g, '\\u003c')}</script>
<script>
${js}
</script>
</body>
</html>
`;

fs.writeFileSync(path.join(DIR, 'index.html'), html);

/* Фото: копируем (по флагу) и проверяем, что все на месте */
const copyIdx = process.argv.indexOf('--copy');
if (copyIdx > -1) {
  const from = process.argv[copyIdx + 1];
  fs.mkdirSync(path.join(DIR, 'images'), { recursive: true });
  for (const rel of usedImages) fs.copyFileSync(path.join(from, path.basename(rel)), path.join(DIR, rel));
}
const missing = [...usedImages].filter((rel) => !fs.existsSync(path.join(DIR, rel)));
const keys = (html.match(/data-key="/g) || []).length;
console.log(`index.html: ${(html.length / 1024).toFixed(0)} КБ, data-key: ${keys}, фото: ${usedImages.size}${missing.length ? ', НЕТ ФАЙЛОВ: ' + missing.join(', ') : ''}`);
if (missing.length) process.exitCode = 1;
