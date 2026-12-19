'use strict';

// Tarih yardımcıları: tüm tarihler 'YYYY-MM-DD' (ISO) metni olarak taşınır.

const SAAT_DILIMI = 'Europe/Istanbul';
const GUN_ADLARI = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const ISO_DESENI = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Türkiye saatine göre bugünün tarihi (YYYY-MM-DD). */
function bugunIstanbul(an = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: SAAT_DILIMI,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(an);
}

/** Biçim + takvim geçerliliği. { hata } ya da { hata: null, tarih }. */
function tarihDogrula(metin) {
  if (typeof metin !== 'string' || !ISO_DESENI.test(metin)) {
    return { hata: `Tarih biçimi YYYY-AA-GG olmalı (örnek: 2026-11-03); alınan: "${metin ?? ''}"` };
  }
  const p = ISO_DESENI.exec(metin);
  const y = Number(p[1]);
  const m = Number(p[2]);
  const d = Number(p[3]);
  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) {
    return { hata: `Takvimde böyle bir gün yok: ${metin}` };
  }
  return { hata: null, tarih: metin };
}

/** Biçim + takvim + gelecek tarih denetimi. */
function tarihCoz(metin, bugun) {
  const d = tarihDogrula(metin);
  if (d.hata) return d;
  if (bugun && metin > bugun) {
    return { hata: `Gelecek tarih için kur istenemez: ${metin} (bugün ${bugun})` };
  }
  return { hata: null, tarih: metin };
}

function isoGun(iso) {
  return new Date(`${iso}T00:00:00Z`);
}

function haftaSonuMu(iso) {
  const g = isoGun(iso).getUTCDay();
  return g === 0 || g === 6;
}

function gunAdi(iso) {
  return GUN_ADLARI[isoGun(iso).getUTCDay()];
}

function gunEkle(iso, adet) {
  const t = isoGun(iso);
  t.setUTCDate(t.getUTCDate() + adet);
  return t.toISOString().slice(0, 10);
}

/** İki uç dahil gün listesi. bas > bit ise boş dizi. */
function aralikGunleri(bas, bit) {
  const gunler = [];
  for (let g = bas; g <= bit; g = gunEkle(g, 1)) gunler.push(g);
  return gunler;
}

/** TCMB geçmiş gün adresi yolu: YYYYMM/DDMMYYYY.xml */
function tcmbYolu(iso) {
  const [y, m, d] = iso.split('-');
  return `${y}${m}/${d}${m}${y}.xml`;
}

function noktaliTarih(iso) {
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

/** XML'deki Tarih="03.11.2026" değerini ISO'ya çevirir; olmazsa null. */
function noktaliTarihtenIso(s) {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(String(s || '').trim());
  if (!m) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

/** Grafik ekseni için kısa tarih: 03.11 */
function kisaTarih(iso) {
  const [, m, d] = iso.split('-');
  return `${d}.${m}`;
}

module.exports = {
  bugunIstanbul,
  tarihDogrula,
  tarihCoz,
  haftaSonuMu,
  gunAdi,
  gunEkle,
  aralikGunleri,
  tcmbYolu,
  noktaliTarih,
  noktaliTarihtenIso,
  kisaTarih,
};
