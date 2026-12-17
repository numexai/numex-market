// Ürün detay sayfası — galeri, varyantlar, stok durumu, satın alma ve benzer parçalar.
import { esc, para } from '../util.js';
import { ikon } from './icons.js';
import { urunKarti, urunRozetleri } from './bilesenler.js';
import { KOLEKSIYONLAR } from '../data.js';
import { URUNLER } from '../data.js';

function stokMetni(stok) {
  if (stok <= 0) return { sinif: 'yok', yazi: 'Tükendi — yeniden üretim için haberdar edilmeniz için bize yazın' };
  if (stok <= 5) return { sinif: 'az', yazi: `Son ${stok} adet — stokta` };
  return { sinif: '', yazi: 'Stokta — 1–2 iş günü içinde hazırlanır' };
}

export function urunSayfasi({ urun, favoriMi, favoriler }) {
  const kol = KOLEKSIYONLAR[urun.koleksiyon];
  const detaylar = URUNLER.find((u) => u.slug === urun.slug)?.detaylar || [];
  const secili = urun.varyantlar.find((v) => v.stok > 0) || urun.varyantlar[0];
  const stok = stokMetni(secili.stok);
  const enDusuk = Math.min(...urun.varyantlar.map((v) => v.fiyat));
  const enYuksek = Math.max(...urun.varyantlar.map((v) => v.fiyat));
  const gorseller = [1, 2, 3].map((n) => `/img/atolye/${urun.slug}-${n}.jpg`);
  const favoriSet = new Set(favoriler);

  const benzerler = URUNLER.filter((u) => u.koleksiyon === urun.koleksiyon && u.slug !== urun.slug)
    .slice(0, 3)
    .map((u) => ({ ...u, varyantlar: u.varyantlar.map((v, i) => ({ ...v, id: 0 })) }));

  const varyantDugmeleri = urun.varyantlar
    .map(
      (v) => `<button class="varyant${v.stok <= 0 ? ' tukendi' : ''}" type="button" data-varyant
        data-id="${v.id}" data-etiket="${esc(v.etiket)}" data-fiyat="${v.fiyat}" data-stok="${v.stok}"
        aria-pressed="${v.id === secili.id}" ${v.stok <= 0 ? 'data-tukendi="1"' : ''}>
        <i style="--renk:${esc(v.renk)}"></i>${esc(v.etiket)}
      </button>`
    )
    .join('');

  const icerik = `
  <nav class="kap kirinti" style="padding-top:22px" aria-label="Sayfa yolu">
    <a href="/">Ana sayfa</a><span>/</span><a href="/katalog?koleksiyon=${kol.slug}">${esc(kol.ad)}</a><span>/</span><span aria-current="page">${esc(urun.ad)}</span>
  </nav>

  <div class="urun-sayfa">
    <div class="galeri" data-galeri>
      <div class="galeri-kucukler" role="tablist" aria-label="Ürün görselleri">
        ${gorseller
          .map(
            (g, i) => `<button type="button" role="tab" aria-selected="${i === 0}" class="${i === 0 ? 'etkin' : ''}" data-galeri-kucuk="${i}" aria-label="Görsel ${i + 1}">
          <img src="${g}" alt="" width="92" height="115" loading="lazy">
        </button>`
          )
          .join('')}
      </div>
      <div class="galeri-ana" data-galeri-ana>
        <div class="galeri-rozet">${urunRozetleri(urun)}</div>
        ${gorseller
          .map(
            (g, i) =>
              `<img src="${g}" alt="${esc(urun.ad)} — ${i === 0 ? 'sahne görünümü' : i === 1 ? 'yakın plan detay' : 'atmosfer görünümü'}" width="800" height="1000" class="${
                i === 0 ? 'gorunur' : ''
              }" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`
          )
          .join('')}
      </div>
    </div>

    <div class="urun-bilgi">
      <span class="kicker">${esc(kol.ad)} koleksiyonu</span>
      <h1>${esc(urun.ad)}</h1>
      <p class="urun-alt">${esc(urun.altBaslik)}</p>

      <div class="urun-fiyat-satir">
        <span class="urun-fiyat-buyuk" data-fiyat-goster>${para(secili.fiyat)}</span>
        <span class="urun-fiyat-ek" data-fiyat-ek>${enYuksek > enDusuk ? `Varyanta göre ${para(enDusuk)} – ${para(enYuksek)}` : 'KDV dâhil'}</span>
      </div>

      <form method="post" action="/sepet/ekle" data-sepet-form>
        <input type="hidden" name="variantId" value="${secili.id}" data-varyant-girdi>
        <div class="varyant-grup">
          <h2>${esc(URUNLER.find((u) => u.slug === urun.slug)?.varyantBaslik || 'Seçenek')}<span data-varyant-ad>${esc(secili.etiket)}</span></h2>
          <div class="varyant-satir">${varyantDugmeleri}</div>
        </div>

        <p class="stok-durum ${stok.sinif}" data-stok-durum><i></i><span data-stok-yazi>${esc(stok.yazi)}</span></p>

        <div class="satin-alma">
          <div class="adet-secici" data-adet-secici>
            <button type="button" data-adet-azalt aria-label="Adet azalt">−</button>
            <input type="number" name="adet" value="1" min="1" max="10" step="1" inputmode="numeric" aria-label="Adet" data-adet-girdi>
            <button type="button" data-adet-artir aria-label="Adet artır">+</button>
          </div>
          <button class="btn btn-buyuk" type="submit" data-sepete-ekle ${secili.stok <= 0 ? 'disabled' : ''}>Sepete ekle ${ikon('sepet', 16)}</button>
          <button class="favori-dugme favori-dugme-2${favoriMi ? ' etkin' : ''}" type="button" data-favori="${esc(urun.slug)}" aria-pressed="${favoriMi}" aria-label="Favorilere ekle / çıkar">
            ${ikon('kalp', 20)}
          </button>
        </div>
      </form>

      <div class="teslim-notu">
        <div>${ikon('kargo', 18)}<span><b>15.000 ₺ üzeri standart teslimat ücretsiz.</b> Bu parça için kargo, ödeme adımında adresinize göre hesaplanır.</span></div>
        <div>${ikon('iade', 18)}<span><b>14 gün içinde iade hakkı.</b> Siparişe özel üretilen oturma grubu ürünlerinde iade, üretim öncesi iptal ile başlar; üretim başladıktan sonra değişim uygulanır.</span></div>
        <div>${ikon('kalkan', 18)}<span><b>5 yıl işçilik garantisi.</b> İskelet ve elektrik aksamı dâhil, koşulsuz onarım.</span></div>
      </div>

      <div class="akordeon">
        <details open>
          <summary>Açıklama</summary>
          <div class="akordeon-icerik"><p>${esc(urun.aciklama)}</p></div>
        </details>
        <details>
          <summary>Ölçü ve malzeme</summary>
          <div class="akordeon-icerik">
            <dl>${detaylar.map(([b, d]) => `<dt>${esc(b)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>
          </div>
        </details>
        <details>
          <summary>Teslimat ve iade</summary>
          <div class="akordeon-icerik">
            <p>Standart teslimat 3–5 iş günü (149 ₺, 15.000 ₺ üzeri ücretsiz), ekspres teslimat 1–2 iş günü (449 ₺). Siparişe özel üretilen parçalar için hazırlık süresi 3 haftaya kadar çıkabilir; kargoya verildiğinde bilgilendirme e-postası gönderilir.</p>
            <p style="margin-top:12px">İade: Teslim aldığınız tarihten itibaren 14 gün içinde, kullanılmamış ve orijinal ambalajındaki ürünleri koşulsuz iade edebilirsiniz.</p>
          </div>
        </details>
      </div>
    </div>
  </div>

  <section class="benzer" aria-labelledby="benzer-baslik">
    <div class="bolum-ust">
      <div>
        <span class="kicker">${esc(kol.ad)} koleksiyonundan</span>
        <h2 class="bolum-baslik" id="benzer-baslik" style="margin-top:14px;font-size:var(--s-orta)">Birlikte <em>iyi durur</em></h2>
      </div>
      <a class="baglanti" href="/katalog?koleksiyon=${kol.slug}">Koleksiyonun tamamı ${ikon('ok', 14)}</a>
    </div>
    <div class="urun-izgara">
      ${benzerler.map((u) => urunKarti(u, { favoriMi: favoriSet.has(u.slug) })).join('')}
    </div>
  </section>`;

  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: urun.ad,
    description: urun.aciklama,
    image: gorseller.map((g) => `https://mirastudio.com${g}`),
    brand: { '@type': 'Brand', name: 'MIRA Studio' },
    category: kol.ad,
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'TRY',
      lowPrice: enDusuk,
      highPrice: enYuksek,
      offerCount: urun.varyantlar.length,
      availability: urun.stokta ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  });

  return {
    baslik: urun.ad,
    aciklama: `${urun.ad} — ${urun.altBaslik}. ${urun.aciklama.slice(0, 130)}…`,
    icerik,
    govdeSinifi: 'sayfa-urun',
    veriSayfa: 'urun',
    ogGorsel: gorseller[0],
    jsonLd,
    yol: `/urun/${urun.slug}`,
  };
}
