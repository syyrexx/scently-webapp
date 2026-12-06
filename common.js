// Shared helpers for the Scently Mini App pages (A = shop, C = quiz).
const tg = window.Telegram && window.Telegram.WebApp;
if (tg) { tg.ready(); tg.expand(); }
let DELIVERY_DATE = '[ДАТА]'; // replaced by the «Настройки» tab of the Google Sheet
const PROMO = 'ПЕРВЫЙ';
// The bot adds ?first=0 to the link when this customer already has an order: ПЕРВЫЙ is for the first order only.
const FIRST_ORDER = new URLSearchParams(location.search).get('first') !== '0';
// 30% prepayment, rounded UP to 100 ₸ (same rule as the bot).
const prepayOf = (total) => Math.min(total, Math.ceil(total * 0.3 / 100) * 100);
const promoApplies = (code) => (code || '').toUpperCase() === PROMO && FIRST_ORDER;
const promoNote = (code) => ((code || '').toUpperCase() === PROMO && !FIRST_ORDER)
  ? `<div class="muted" style="font-size:12px;margin:-6px 0 12px">Промокод ${PROMO} действует только на первый заказ</div>` : '';
const $ = (s) => document.querySelector(s);
const money = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₸';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const bottle = (p, w) => `<svg width="${w}" height="${Math.round(w * 82 / 56)}" viewBox="0 0 56 82" aria-hidden="true"><rect x="20" y="0" width="16" height="14" rx="3" fill="${p.c2}"/><rect x="24" y="13" width="8" height="6" fill="${p.c2}"/><rect x="4" y="18" width="48" height="64" rx="12" fill="${p.c1}"/><rect x="16" y="46" width="24" height="12" rx="2" fill="#FBF6EF"/></svg>`;
const BACK_ICON = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#4F2D1E" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';

// ---- Catalog: Timur's Google Sheet (published CSV). products.json is only the fallback.
const SHEET_PRODUCTS = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRXUvBHzjr7MC59KVf2xjd3hDcVUoFhP_ZIjKZKMf_RS8xAVas9EzOTrurUJv0SfiV-EiM9SaSuZ7RM/pub?gid=1666724957&single=true&output=csv';
const SHEET_SETTINGS = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRXUvBHzjr7MC59KVf2xjd3hDcVUoFhP_ZIjKZKMf_RS8xAVas9EzOTrurUJv0SfiV-EiM9SaSuZ7RM/pub?gid=1488743555&single=true&output=csv';
const GENDER = { 'Для неё': 'her', 'Для него': 'him', 'Унисекс': 'uni' };
const FAMILY = { 'Свежий': 'fresh', 'Сладкий': 'sweet', 'Древесный': 'woody', 'Цветочный': 'floral' };
const TIME = { 'Днём': 'day', 'Вечером': 'evening', 'Всегда': 'any' };
const COLORS = { fresh: ['#5C7154', '#3F5239'], sweet: ['#4F2D1E', '#5C7154'], woody: ['#6B4A3A', '#4F2D1E'], floral: ['#9A5F66', '#5C7154'] };

function parseCSV(t) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
const price = (v) => Number(String(v || '').replace(/\D/g, '')) || 0;
const driveImg = (u) => { const m = String(u || '').match(/(?:\/d\/|id=)([\w-]{20,})/); return m ? `https://drive.google.com/thumbnail?id=${m[1]}&sz=w400` : ''; };

function fromSheet(rows) {
  const h = (rows[0] || []).map((x) => x.trim()); const col = (r, n) => (r[h.indexOf(n)] || '').trim();
  const hasVit = h.includes('Витрина'); // no column = show everything
  return rows.slice(1).map((r) => {
    const name = col(r, 'Название'); const fam = col(r, 'Аромат'); const tm = col(r, 'Когда');
    const sizes = [50, 100].map((ml) => ({ ml, price: price(col(r, `Цена ${ml} мл`)) })).filter((z) => z.price > 0);
    const family = FAMILY[fam] || 'sweet'; const [c1, c2] = COLORS[family];
    return { id: name, name, brand: col(r, 'Бренд'), available: col(r, 'В наличии').toLowerCase() !== 'нет',
      gender: GENDER[col(r, 'Для кого')] || 'uni', family, time: TIME[tm] || 'any',
      familyLabel: [fam, tm].filter(Boolean).join(', ').toLowerCase(), notes: col(r, 'Ноты'), desc: col(r, 'Описание'),
      photo: driveImg(col(r, 'Фото (ссылка Google Drive)')), showcase: !hasVit || col(r, 'Витрина').toLowerCase() === 'да', c1, c2, sizes };
  }).filter((p) => p.name && p.sizes.length);
}

async function loadProducts() {
  try {
    const get = (u) => fetch(u, { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); });
    const [prod, set] = await Promise.all([get(SHEET_PRODUCTS), get(SHEET_SETTINGS).catch(() => '')]);
    parseCSV(set).forEach((r) => { if ((r[0] || '').trim() === 'Дата поставки' && (r[1] || '').trim()) DELIVERY_DATE = r[1].trim(); });
    const list = fromSheet(parseCSV(prod));
    if (list.length) return list;
  } catch (e) { console.warn('Sheet unavailable, using products.json', e); }
  const r = await fetch('products.json', { cache: 'no-store' });
  return (await r.json()).map((p) => ({ ...p, id: p.name, showcase: true }));
}

function setCta(label, fn) {
  const bar = $('#cta');
  if (!label) { bar.classList.add('hidden'); return; }
  bar.classList.remove('hidden');
  const b = bar.querySelector('button');
  b.textContent = label;
  b.onclick = fn;
}

// Checkout form: returns HTML; read with readForm()
function formHtml(f, e = {}) {
  const bad = (k) => (e[k] ? ' bad' : '');
  const msg = (k) => `<span class="ferr" data-for="${k}">${e[k] || ''}</span>`;
  return `<form id="f" onsubmit="return false" novalidate>
  <label class="fld${bad('name')}">Имя<input type="text" name="name" value="${esc(f.name || '')}" autocomplete="name" maxlength="60">${msg('name')}</label>
  <label class="fld${bad('phone')}">Телефон<input type="tel" name="phone" value="${esc(f.phone || '')}" placeholder="+7 7__ ___ __ __" autocomplete="tel" inputmode="tel" maxlength="25">${msg('phone')}</label>
  <label class="fld${bad('address')}">Адрес в Павлодаре (улица, дом, кв.)<input type="text" name="address" value="${esc(f.address || '')}" autocomplete="street-address" maxlength="200">${msg('address')}</label>
  <label>Комментарий курьеру<input type="text" name="comment" value="${esc(f.comment || '')}" placeholder="Подъезд, домофон…" maxlength="300"></label>
  <label>Промокод<input type="text" name="promo" value="${esc(f.promo || '')}" placeholder="Например, ПЕРВЫЙ" style="text-transform:uppercase" maxlength="20"></label>
  <label class="check${bad('consent')}"><input type="checkbox" name="consent" ${f.consent ? 'checked' : ''}><span>Согласен(на) на обработку персональных данных для доставки заказа</span></label>${msg('consent')}
  <label class="check${bad('prepay_ok')}"><input type="checkbox" name="prepay_ok" ${f.prepay_ok ? 'checked' : ''}><span>Понимаю: предоплата 30% не возвращается при отказе от заказа</span></label>${msg('prepay_ok')}
  </form>`;
}

// Show or clear one field's error in place (no re-render, so typing is never interrupted).
function checkField(k, errs) {
  const f = $('#f'); if (!f) return '';
  const m = validateFields(readForm())[k] || '';
  if (m) errs[k] = m; else delete errs[k];
  const el = f.elements[k]; const lab = el && el.closest('label');
  if (lab) lab.classList.toggle('bad', !!m);
  const span = f.querySelector(`.ferr[data-for="${k}"]`); if (span) span.textContent = m;
  return m;
}

// Wire live checks: on leaving a field -> check it; while typing in a red field -> clear red as soon as it's valid.
function wireForm(errs) {
  const f = $('#f'); if (!f) return;
  ['name', 'phone', 'address'].forEach((k) => {
    const el = f.elements[k];
    el.addEventListener('blur', () => checkField(k, errs));
    el.addEventListener('input', () => { if (errs[k]) checkField(k, errs); });
  });
  f.elements.consent.addEventListener('change', () => checkField('consent', errs));
  f.elements.prepay_ok.addEventListener('change', () => checkField('prepay_ok', errs));
}

function readForm() {
  const el = $('#f');
  if (!el) return {};
  const g = (n) => el.elements[n].value.trim();
  return { name: g('name'), phone: g('phone'), address: g('address'), comment: g('comment'), promo: g('promo').toUpperCase(), consent: el.elements.consent.checked, prepay_ok: el.elements.prepay_ok.checked };
}

// Same rules as the bot, so the bot never rejects an order the app sent.
function validateFields(f) {
  const e = {};
  const d = (f.phone || '').replace(/\D/g, '');
  if ((f.name || '').replace(/[^A-Za-zА-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі]/g, '').length < 2) e.name = 'Введите имя';
  if (d.length < 7 || d.length > 15) e.phone = 'Введите номер телефона (минимум 7 цифр)';
  if ((f.address || '').trim().length < 5) e.address = 'Укажите улицу и дом';
  if (!f.consent) e.consent = 'Нужно согласие на обработку данных';
  if (!f.prepay_ok) e.prepay_ok = 'Подтвердите условия предоплаты';
  return e;
}

function validate(f) {
  const e = validateFields(f);
  return e.name || e.phone || e.address || e.consent || e.prepay_ok || '';
}

function send(payload) {
  if (tg && tg.sendData) {
    tg.sendData(JSON.stringify(payload)); // Telegram closes the Mini App and the bot receives the data
  } else {
    alert('Откройте эту страницу из Telegram-бота. Данные:\n' + JSON.stringify(payload, null, 1));
  }
}

function contactHtml() {
  return `<h1 class="serif">Не нашли аромат?</h1>
  <p style="font-size:14px;line-height:1.5">Напишите название или опишите, что ищете. Сообщение получит администратор Scently и ответит в чате с ботом.</p>
  <label style="display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:600">Ваше сообщение<textarea id="msg" placeholder="Например: ищу аромат с ванилью и табаком"></textarea></label>`;
}

function sendContact() {
  const t = $('#msg').value.trim();
  if (t) send({ type: 'contact', text: t.slice(0, 1500) });
}
