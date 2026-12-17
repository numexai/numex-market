// Yeniden kullanılan görünüm parçaları: ürün kartı, boş durum, hata özeti.
import { esc, para } from '../util.js';
import { ikon } from './icons.js';
import { KOLEKSIYONLAR } from '../data.js';

export function urunRozetleri(urun) {
  const rozetler = [];
  if (urun.yeni) rozetler.push('<span class="rozet rozet-terracotta">Yeni</span>');
  if (urun.toplamStok === 0) rozetler.push('<span class="rozet rozet-tukendi">Tükendi</span>');
  else if (urun.toplamStok <= 5) rozetler.push('<span class="rozet">Sınırlı stok</span>');
  return rozetler.join('');
}

export function urunKarti(urun, { favoriMi = false, gecikme = 0 } = {}) {
  const kol = KOLEKSIYONLAR[urun.koleksiyon];
  const enDusuk = Math.min(...urun.varyantlar.map((v) => v.fiyat));
  const enYuksek = Math.max(...urun.varyantlar.map((v) => v.fiyat));
  const gecikmeSinifi = gecikme ? ` ortaya-gecikme-${gecikme}` : '';
  return `<article class="urun-kart ortaya${gecikmeSinifi}">
    <div class="urun-kart-medya">
      <a href="/urun/${esc(urun.slug)}" tabindex="-1" aria-hidden="true">
        <img src="/img/atolye/${esc(urun.slug)}-1.jpg" alt="${esc(urun.ad)} — ${esc(urun.varyantlar[0].etiket)}, MIRA Studio" width="800" height="1000" loading="lazy" decoding="async">
        <img src="/img/atolye/${esc(urun.slug)}-3.jpg" alt="" width="800" height="1000" loading="lazy" decoding="async">
      </a>
      <div class="urun-kart-etiket">${urunRozetleri(urun)}</div>
      <button class="favori-dugme${favoriMi ? ' etkin' : ''}" type="button" data-favori="${esc(urun.slug)}" aria-pressed="${favoriMi}" aria-label="${esc(urun.ad)} ${
    favoriMi ? 'favorilerden çıkar' : 'favorilere ekle'
  }">
        ${ikon('kalp', 19)}
      </button>
    </div>
    <div class="urun-kart-bilgi">
      <div>
        <h3><a href="/urun/${esc(urun.slug)}">${esc(urun.ad)}</a></h3>
        <small>${esc(kol.ad)} · ${esc(urun.altBaslik.split(',')[0])}</small>
      </div>
      <div class="urun-fiyat">${para(enDusuk)}${
    enYuksek > enDusuk ? `<small>${urun.varyantlar.length} varyant</small>` : ''
  }</div>
    </div>
  </article>`;
}

export function hataOzeti(hatalar, baslik = 'Lütfen aşağıdaki alanları kontrol edin.') {
  const liste = Object.values(hatalar).filter(Boolean);
  if (!liste.length) return '';
  return `<div class="form-hatalari" role="alert"><b>${esc(baslik)}</b><ul>${liste
    .map((h) => `<li>${esc(h)}</li>`)
    .join('')}</ul></div>`;
}

export function bosDurum({ baslik, metin, baglanti, dugme }) {
  return `<div class="bos-durum">
    ${ikon('ay', 40)}
    <h2>${esc(baslik)}</h2>
    <p>${esc(metin)}</p>
    <a class="btn" href="${esc(baglanti)}">${esc(dugme)}</a>
  </div>`;
}
