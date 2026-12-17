// Sepet sayfası.
import { esc, para } from '../util.js';
import { ikon } from './icons.js';
import { bosDurum } from './bilesenler.js';
import { TESLIMAT_SECENEKLERI } from '../data.js';

export function kargoTahmini(araToplam) {
  const standart = TESLIMAT_SECENEKLERI.find((t) => t.kod === 'standart');
  return standart.esikUcretsiz && araToplam >= standart.esikUcretsiz ? 0 : standart.ucret;
}

export function sepetSayfasi({ sepet }) {
  if (!sepet.kalemler.length) {
    return {
      baslik: 'Sepetim',
      icerik: `<header class="sayfa-ust"><nav class="kirinti" aria-label="Sayfa yolu"><a href="/">Ana sayfa</a><span>/</span><span aria-current="page">Sepet</span></nav><h1>Sepetim</h1></header>
      <div class="kap" style="padding-bottom:90px">${bosDurum({
        baslik: 'Sepetiniz henüz boş',
        metin: 'Işık, oturma ya da objeler koleksiyonundan başlayabilirsiniz. Her parça, sınırlı sayıda üretiliyor.',
        baglanti: '/katalog',
        dugme: 'Koleksiyonu keşfet',
      })}</div>`,
      govdeSinifi: 'sayfa-sepet',
      veriSayfa: 'sepet',
      yol: '/sepet',
    };
  }

  const kargo = kargoTahmini(sepet.araToplam);
  const kalan = Math.max(0, 15000 - sepet.araToplam);
  const oran = Math.min(100, Math.round((sepet.araToplam / 15000) * 100));

  const satirlar = sepet.kalemler
    .map(
      (k) => `<div class="sepet-satir" data-sepet-satir="${k.variantId}">
      <a href="/urun/${esc(k.slug)}"><img src="${esc(k.gorsel)}" alt="${esc(k.ad)}" width="120" height="150" loading="lazy"></a>
      <div>
        <h2><a href="/urun/${esc(k.slug)}">${esc(k.ad)}</a></h2>
        <small>${esc(k.etiket)} · Birim fiyat ${para(k.fiyat)}</small>
        <div class="sepet-satir-alt">
          <div class="adet-secici" data-adet-secici data-variant-id="${k.variantId}" data-stok="${k.stok}">
            <button type="button" data-adet-azalt aria-label="Adet azalt">−</button>
            <span data-adet-deger>${k.adet}</span>
            <button type="button" data-adet-artir aria-label="Adet artır" ${k.adet >= k.stok ? 'disabled' : ''}>+</button>
          </div>
          <button class="sil-baglanti" type="button" data-sepet-sil="${k.variantId}">Sepetten çıkar</button>
        </div>
      </div>
      <div class="sepet-satir-fiyat"><span data-satir-toplam>${para(k.satirToplam)}</span><small>KDV dâhil</small></div>
    </div>`
    )
    .join('');

  const icerik = `
  <header class="sayfa-ust">
    <nav class="kirinti" aria-label="Sayfa yolu"><a href="/">Ana sayfa</a><span>/</span><span aria-current="page">Sepet</span></nav>
    <h1>Sepetiniz <em data-sepet-baslik-sayi>(${sepet.adetToplam} parça)</em></h1>
  </header>
  <div class="sepet-sayfa">
    <div>
      <div class="sepet-liste">${satirlar}</div>
      <p style="margin-top:22px"><a class="baglanti" href="/katalog">${ikon('ok', 14)} Alışverişe devam et</a></p>
    </div>
    <aside class="sepet-ozet" aria-label="Sipariş özeti">
      <h2>Sipariş özeti</h2>
      <div class="ozet-satir"><span>Ara toplam</span><b data-ozet-ara>${para(sepet.araToplam)}</b></div>
      <div class="ozet-satir"><span>Standart teslimat</span><b data-ozet-kargo>${kargo === 0 ? 'Ücretsiz' : para(kargo)}</b></div>
      <div class="kargo-cubugu" aria-hidden="true"><i style="width:${oran}%" data-ozet-cubuk></i></div>
      <div class="ozet-not">${ikon('kargo', 15)}<span data-ozet-kargo-not>${
        kalan > 0 ? `Ücretsiz kargo için ${para(kalan)} daha ekleyin.` : 'Standart teslimat bu siparişte ücretsiz.'
      }</span></div>
      <div class="ayrac"></div>
      <div class="ozet-satir guclu"><span>Tahmini toplam</span><span data-ozet-toplam>${para(sepet.araToplam + kargo)}</span></div>
      <a class="btn btn-tam btn-buyuk" href="/odeme">Ödemeye geç ${ikon('ok', 16)}</a>
      <div class="ozet-not">${ikon('kilit', 15)}<span>Ödeme adımında teslimat seçeneğinizi belirlersiniz. Bu kurulumda test ödeme akışı etkindir; gerçek tahsilat yapılmaz.</span></div>
      <div class="ozet-not">${ikon('iade', 15)}<span>14 gün içinde koşulsuz iade.</span></div>
    </aside>
  </div>`;

  return { baslik: 'Sepetim', aciklama: 'Sepetinizdeki parçalar ve sipariş özeti.', icerik, govdeSinifi: 'sayfa-sepet', veriSayfa: 'sepet', yol: '/sepet' };
}
