// Ortak yardımcılar: HTML kaçışı, para biçimi, çerez, rastgele kimlik.
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto';

export function esc(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function para(kurus) {
  return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(Math.round(kurus)) + ' ₺';
}

export function tarihBicimle(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d);
}

export function tarihKisa(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }).format(d);
}

export function rastgele(uzunluk = 16) {
  return randomBytes(uzunluk).toString('hex');
}

export function guvenliEsit(a, b) {
  const ha = createHash('sha256').update(String(a)).digest();
  const hb = createHash('sha256').update(String(b)).digest();
  return timingSafeEqual(ha, hb);
}

export function cerezOku(cerezBasligi) {
  const sonuc = {};
  if (!cerezBasligi) return sonuc;
  for (const parca of cerezBasligi.split(';')) {
    const i = parca.indexOf('=');
    if (i < 0) continue;
    const k = parca.slice(0, i).trim();
    const v = parca.slice(i + 1).trim();
    if (k) sonuc[k] = decodeURIComponent(v);
  }
  return sonuc;
}

export function apiYanit(res, kod, veri) {
  const govde = JSON.stringify(veri);
  res.writeHead(kod, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(govde),
  });
  res.end(govde);
}

export function htmlYanit(res, kod, html) {
  res.writeHead(kod, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(html),
  });
  res.end(html);
}

export function yonlendir(res, konum, ekBasliklar = {}) {
  res.writeHead(303, { Location: konum, ...ekBasliklar });
  res.end();
}

export const GUVENLIK_BASLIKLARI = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy':
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
};
