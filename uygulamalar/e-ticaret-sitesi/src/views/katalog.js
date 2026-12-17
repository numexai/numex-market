// Katalog — sunucu tarafı arama, filtreleme ve sıralama.
import { esc, para } from '../util.js';
import { ikon } from './icons.js';
import { urunKarti, bosDurum } from './bilesenler.js';
import { KOLEKSIYONLAR, KOLEKSIYON_SIRASI, FIYAT_ARALIKLARI, SIRALAMA } from '../data.js';

// Türkçe karakterleri sadeleştirip küçük harfe çevirir (arama için).
export function sadeleştir(metin) {
  return String(metin || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i').replace(/İ/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
    .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u');
}

export function parametreleriCoz(arama) {
  const q = (arama.get('q') || '').trim().slice(0, 80);
  const koleksiyon = KOLEKSIYONLAR[arama.get('koleksiyon') || ''] ? arama.get('koleksiyon') : '';
  const fiyat = FIYAT_ARALIKLARI.some((f) => f.kod === arama.get('fiyat')) ? arama.get('fiyat') : '';
  const sirala = SIRALAMA.some((s) => s.kod === arama.get('sirala')) ? arama.get('sirala') : 'one-cikan';
  return { q, koleksiyon, fiyat, sirala };
}

export function katalogFiltrele(urunler, p) {
  let liste = urunler.slice();
  if (p.q) {
    const kelimeler = sadeleştir(p.q).split(/\s+/).filter(Boolean);
    liste = liste.filter((u) => {
      const metin = sadeleştir(
        [u.ad, u.altBaslik, u.aciklama, KOLEKSIYONLAR[u.koleksiyon]?.ad, KOLEKSIYONLAR[u.koleksiyon]?.baslik, ...u.varyantlar.map((v) => v.etiket)].join(' ')
      );
      return kelimeler.every((k) => metin.includes(k));
    });
  }
  if (p.koleksiyon) liste = liste.filter((u) => u.koleksiyon === p.koleksiyon);
  if (p.fiyat) {
    const aralik = FIYAT_ARALIKLARI.find((f) => f.kod === p.fiyat);
    if (aralik) liste = liste.filter((u) => u.fiyat >= aralik.min && u.fiyat < aralik.maks);
  }
  const sirala = {
    'one-cikan': (a, b) => (b.vitrin ? 1 : 0) - (a.vitrin ? 1 : 0) || (b.yeni ? 1 : 0) - (a.yeni ? 1 : 0) || a.id - b.id,
    yeni: (a, b) => (b.yeni ? 1 : 0) - (a.yeni ? 1 : 0) || a.id - b.id,
    'fiyat-artan': (a, b) => a.fiyat - b.fiyat,
    'fiyat-azalan': (a, b) => b.fiyat - a.fiyat,
    ad: (a, b) => a.ad.localeCompare(b.ad, 'tr'),
  }[p.sirala];
  return liste.sort(sirala);
}

function sorguYolu(p, degisiklik = {}) {
  const b = { ...p, ...degisiklik };
  const s = new URLSearchParams();
  if (b.q) s.set('q', b.q);
  if (b.koleksiyon) s.set('koleksiyon', b.koleksiyon);
  if (b.fiyat) s.set('fiyat', b.fiyat);
  if (b.sirala && b.sirala !== 'one-cikan') s.set('sirala', b.sirala);
  const metin = s.toString();
  return '/katalog' + (metin ? `?${metin}` : '');
}

export function katalogSayfasi({ urunler, parametreler, favoriler }) {
  const p = parametreler;
  const favoriSet = new Set(favoriler);
  const sonuc = katalogFiltrele(urunler, p);
  const kol = p.koleksiyon ? KOLEKSIYONLAR[p.koleksiyon] : null;
  const aralik = p.fiyat ? FIYAT_ARALIKLARI.find((f) => f.kod === p.fiyat) : null;

  const kolSayilari = {};
  for (const u of urunler) kolSayilari[u.koleksiyon] = (kolSayilari[u.koleksiyon] || 0) + 1;

  const kolLinkleri = [
    `<a href="${sorguYolu(p, { koleksiyon: '' })}" class="${!p.koleksiyon ? 'etkin' : ''}"${
      !p.koleksiyon ? ' aria-current="true"' : ''
    }>Tüm parçalar <small>${urunler.length}</small></a>`,
    ...KOLEKSIYON_SIRASI.map(
      (k) =>
        `<a href="${sorguYolu(p, { koleksiyon: k })}" class="${p.koleksiyon === k ? 'etkin' : ''}"${
          p.koleksiyon === k ? ' aria-current="true"' : ''
        }>${esc(KOLEKSIYONLAR[k].ad)} <small>${kolSayilari[k] || 0}</small></a>`
    ),
  ].join('');

  const fiyatLinkleri = [
    `<a href="${sorguYolu(p, { fiyat: '' })}" class="${!p.fiyat ? 'etkin' : ''}"${!p.fiyat ? ' aria-current="true"' : ''}>Tüm fiyatlar</a>`,
    ...FIYAT_ARALIKLARI.map(
      (f) =>
        `<a href="${sorguYolu(p, { fiyat: f.kod })}" class="${p.fiyat === f.kod ? 'etkin' : ''}"${
          p.fiyat === f.kod ? ' aria-current="true"' : ''
        }>${esc(f.ad)}</a>`
    ),
  ].join('');

  const cipler = [];
  if (p.q) cipler.push(`<span class="filtre-cip">“${esc(p.q)}” <a href="${sorguYolu(p, { q: '' })}" aria-label="Arama kelimesini kaldır">×</a></span>`);
  if (kol) cipler.push(`<span class="filtre-cip">${esc(kol.ad)} <a href="${sorguYolu(p, { koleksiyon: '' })}" aria-label="Koleksiyon filtresini kaldır">×</a></span>`);
  if (aralik) cipler.push(`<span class="filtre-cip">${esc(aralik.ad)} <a href="${sorguYolu(p, { fiyat: '' })}" aria-label="Fiyat filtresini kaldır">×</a></span>`);

  const gizliAlanlar = [
    p.koleksiyon ? `<input type="hidden" name="koleksiyon" value="${esc(p.koleksiyon)}">` : '',
    p.fiyat ? `<input type="hidden" name="fiyat" value="${esc(p.fiyat)}">` : '',
  ].join('');

  const baslik = kol ? `${kol.ad} Koleksiyonu` : 'Tüm Parçalar';
  const ustBaslik = p.q
    ? `“${esc(p.q)}” için sonuçlar`
    : kol
    ? `${esc(kol.ad)} <em>koleksiyonu</em>`
    : 'Tüm <em>parçalar</em>';

  const icerik = `
  <header class="sayfa-ust">
    <nav class="kirinti" aria-label="Sayfa yolu"><a href="/">Ana sayfa</a><span>/</span>${
      kol ? `<a href="/katalog">Katalog</a><span>/</span>` : ''
    }<span aria-current="page">${esc(baslik)}</span></nav>
    <h1>${ustBaslik}</h1>
    <p>${esc(kol ? kol.lede : 'Mobilya, aydınlatma ve objeler. Her parça sınırlı sayıda üretilir; stoğu tükendiğinde koleksiyondan çıkar.')}</p>
  </header>

  <div class="katalog">
    <aside class="filtre" data-filtre id="filtre" aria-label="Filtreler">
      <div class="filtre-grup">
        <h3>Koleksiyon</h3>
        <div class="filtre-secim">${kolLinkleri}</div>
      </div>
      <div class="filtre-grup">
        <h3>Fiyat</h3>
        <div class="filtre-secim">${fiyatLinkleri}</div>
      </div>
      <div class="filtre-grup">
        <h3>Arama</h3>
        <form class="filtre-form" method="get" action="/katalog" role="search">
          ${p.koleksiyon ? `<input type="hidden" name="koleksiyon" value="${esc(p.koleksiyon)}">` : ''}
          ${p.fiyat ? `<input type="hidden" name="fiyat" value="${esc(p.fiyat)}">` : ''}
          ${p.sirala !== 'one-cikan' ? `<input type="hidden" name="sirala" value="${esc(p.sirala)}">` : ''}
          <input class="girdi" type="search" name="q" value="${esc(p.q)}" placeholder="Lamba, koltuk, vazo…" aria-label="Katalogda ara">
          <button class="btn btn-cizgi" type="submit">Ara</button>
        </form>
      </div>
    </aside>

    <div>
      <div class="katalog-ust">
        <b><span>${sonuc.length}</span> parça ${p.q ? `· “${esc(p.q)}”` : ''}</b>
        <div class="katalog-araclar">
          <button class="btn btn-cizgi filtre-ac-dugme" type="button" data-filtre-ac aria-expanded="false" aria-controls="filtre">
            ${ikon('menu', 16)} Filtreler
          </button>
          <form method="get" action="/katalog" data-siralama-form>
            ${p.q ? `<input type="hidden" name="q" value="${esc(p.q)}">` : ''}
            ${gizliAlanlar}
            <label class="gorsel-gizli" for="sirala-secim">Sıralama</label>
            <select class="secim" id="sirala-secim" name="sirala" data-otomatik-gonder>
              ${SIRALAMA.map((s) => `<option value="${s.kod}"${s.kod === p.sirala ? ' selected' : ''}>${esc(s.ad)}</option>`).join('')}
            </select>
            <noscript><button class="btn btn-cizgi" type="submit">Uygula</button></noscript>
          </form>
        </div>
      </div>
      ${cipler.length ? `<div class="etkin-filtreler">${cipler.join('')}<a class="baglanti" href="/katalog" style="margin-left:6px">Filtreleri temizle</a></div>` : ''}
      ${
        sonuc.length
          ? `<div class="urun-izgara">${sonuc
              .map((u, i) => urunKarti(u, { favoriMi: favoriSet.has(u.slug), gecikme: (i % 3) + 1 }))
              .join('')}</div>`
          : bosDurum({
              baslik: 'Bu eşleşmede parça yok',
              metin: 'Arama kelimesini kısaltmayı ya da filtreleri kaldırmayı deneyin. Atölye her ay yeni parça ekliyor.',
              baglanti: '/katalog',
              dugme: 'Tüm kataloğa dön',
            })
      }
    </div>
  </div>`;

  return {
    baslik: p.q ? `“${p.q}” araması` : baslik,
    aciklama: kol
      ? `${kol.ad} koleksiyonu: ${kol.baslik}. ${kol.lede.slice(0, 120)}…`
      : 'MIRA Studio kataloğu: premium mobilya, aydınlatma ve tasarım objeleri. Koleksiyona, fiyata ve isme göre filtreleyin.',
    icerik,
    govdeSinifi: 'sayfa-katalog',
    veriSayfa: 'katalog',
    ogGorsel: kol ? `/img/atolye/koleksiyon-${kol.slug}.jpg` : '/img/atolye/hero-genel.jpg',
    yol: '/katalog',
  };
}
