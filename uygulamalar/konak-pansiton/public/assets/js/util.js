// Konak — ortak yardımcılar (biçim, API, bildirim, canlı bağlantı)

export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;
export const isISO = (s) => typeof s === 'string' && ISO_RE.test(s);
export const toUTC = (iso) => Date.parse(iso + 'T00:00:00Z');
export const addDays = (iso, n) => new Date(toUTC(iso) + n * 86400000).toISOString().slice(0, 10);
export const diffDays = (a, b) => Math.round((toUTC(b) - toUTC(a)) / 86400000);
export const dow = (iso) => new Date(toUTC(iso)).getUTCDay();

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 2026-12-30 -> 30.12.2026 */
export function fmtDate(iso) {
  if (!isISO(iso)) return '';
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

/** 1250 -> 1.250,00 ₺ */
export function fmtMoney(n, symbol = '₺') {
  const v = Number.isFinite(Number(n)) ? Number(n) : 0;
  const neg = v < 0;
  const [int, dec] = Math.abs(v).toFixed(2).split('.');
  return `${neg ? '-' : ''}${int.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${dec} ${symbol}`;
}

export const DAY_SHORT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
export const DAY_LONG = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

export const STATUS_LABEL = {
  request: 'İstek',
  booked: 'Rezerve',
  in_house: 'Konaklıyor',
  checked_out: 'Çıkış yaptı',
  cancelled: 'İptal',
  no_show: 'Gelmedi',
};
export const STATUS_TAG = {
  request: 'brand',
  booked: 'info',
  in_house: 'ok',
  checked_out: '',
  cancelled: 'danger',
  no_show: 'warn',
};
export const METHOD_LABEL = { nakit: 'Nakit', kart: 'Kredi kartı', havale: 'Havale/EFT', online: 'Online' };

/** API çağrısı: hata olursa Error fırlatır (err.code, err.status). */
export async function api(method, url, body) {
  const opts = { method, headers: {} };
  if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(url, opts);
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('json') ? await res.json().catch(() => ({})) : await res.text();
  if (!res.ok) {
    const err = new Error((data && data.error) || `Hata (${res.status})`);
    err.status = res.status;
    err.code = data && data.code;
    throw err;
  }
  return data;
}

export function toast(msg, kind = '') {
  let box = document.getElementById('toasts');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toasts';
    document.body.appendChild(box);
  }
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => {
    t.style.transition = 'opacity .3s';
    t.style.opacity = '0';
    setTimeout(() => t.remove(), 320);
  }, kind === 'err' ? 4200 : 2600);
}

/** Sunucudaki canlı değişikliklere bağlan (SSE). Sayfa yenilenmez, ekran kendini tazeler. */
export function connectLive(onUpdate) {
  let es;
  const start = () => {
    es = new EventSource('/api/events');
    es.onmessage = (ev) => {
      try {
        const d = JSON.parse(ev.data);
        onUpdate(d);
      } catch {}
    };
    es.onerror = () => {
      // EventSource kendisi yeniden bağlanır; yine de kopmuşsa kapatıp tekrar dene
      if (es.readyState === 2) setTimeout(start, 3000);
    };
  };
  start();
  return () => es && es.close();
}

export function applyBrand(el, color) {
  if (color && /^#[0-9a-fA-F]{6}$/.test(color)) (el || document.documentElement).style.setProperty('--brand', color);
}

export function monogram(name) {
  const t = String(name || 'K').trim();
  return (t[0] || 'K').toLocaleUpperCase('tr-TR');
}

export function brandHtml(hotel) {
  const logo = hotel.logo ? `<img src="${esc(hotel.logo)}" alt="">` : `<span class="mono">${esc(monogram(hotel.hotelName))}</span>`;
  return `${logo}<span>${esc(hotel.hotelName)}</span>`;
}

export function debounce(fn, ms = 250) {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
}

export function nightsList(checkIn, checkOut) {
  const out = [];
  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) out.push(d);
  return out;
}
