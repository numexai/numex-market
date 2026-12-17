// Sayfa iskeleti: <head>, başlık, mobil menü, arama katmanı, sepet çekmecesi, alt bilgi.
import { esc, para } from '../util.js';
import { ikon } from './icons.js';
import { KOLEKSIYONLAR, KOLEKSIYON_SIRASI } from '../data.js';

const SITE = 'MIRA Studio';

function cerezRozeti(adet) {
  return `<span class="sayi" data-${adet ? 'favori-sayi' : 'sepet-sayi'}="${adet}">${adet || ''}</span>`;
}

function baslikLinkleri(yol) {
  const ogeler = [
    ...KOLEKSIYON_SIRASI.map((k) => ({ href: `/katalog?koleksiyon=${k}`, yazi: KOLEKSIYONLAR[k].ad })),
    { href: '/katalog', yazi: 'Tüm parçalar' },
    { href: '/atolye', yazi: 'Atölye' },
  ];
  return ogeler
    .map((o) => {
      const etkin = o.href === yol || (o.yazi === 'Tüm parçalar' && yol === '/katalog') ? ' aria-current="page"' : '';
      return `<a href="${o.href}"${etkin}>${esc(o.yazi)}</a>`;
    })
    .join('');
}

export function cekmeceSatirlari(sepet) {
  if (!sepet.kalemler.length) {
    return `<div class="cekmece-bos">
      ${ikon('sepet', 46)}
      <p>Sepetiniz şu an boş.<br>Koleksiyonlara göz atmaya ne dersiniz?</p>
      <a class="btn btn-cizgi" href="/katalog">Tüm parçaları gör</a>
    </div>`;
  }
  const satirlar = sepet.kalemler
    .map(
      (k) => `<div class="mini-satir">
        <a href="/urun/${esc(k.slug)}"><img src="${esc(k.gorsel)}" alt="${esc(k.ad)}" width="78" height="92" loading="lazy"></a>
        <div>
          <div class="mini-satir-ust">
            <div>
              <a href="/urun/${esc(k.slug)}"><b>${esc(k.ad)}</b></a>
              <small>${esc(k.etiket)}</small>
            </div>
            <button class="sil-baglanti" type="button" data-sepet-sil="${k.variantId}" aria-label="${esc(k.ad)} ürününü sepetten çıkar">Çıkar</button>
          </div>
          <div class="mini-satir-alt">
            <div class="adet-secici" data-adet-secici data-variant-id="${k.variantId}" data-stok="${k.stok}">
              <button type="button" data-adet-azalt aria-label="Adet azalt">−</button>
              <span data-adet-deger>${k.adet}</span>
              <button type="button" data-adet-artir aria-label="Adet artır">+</button>
            </div>
            <b class="urun-fiyat">${para(k.satirToplam)}</b>
          </div>
        </div>
      </div>`
    )
    .join('');
  return satirlar;
}

export function cekmeceAlt(sepet) {
  if (!sepet.kalemler.length) return '';
  const kalan = Math.max(0, 15000 - sepet.araToplam);
  return `
    <div class="ozet-satir"><span>Ara toplam</span><span>${para(sepet.araToplam)}</span></div>
    <div class="ozet-not">${ikon('kargo', 15)}<span>${
      kalan > 0 ? `Standart teslimat için ${para(kalan)} daha ekleyin, kargo bizden.` : 'Standart teslimat bu siparişte ücretsiz.'
    }</span></div>
    <a class="btn btn-tam" href="/odeme">Ödemeye geç ${ikon('ok', 16)}</a>
    <a class="baglanti" href="/sepet" style="justify-self:center">Sepeti görüntüle</a>`;
}

export function sayfa({
  baslik,
  aciklama,
  yol = '/',
  icerik,
  govdeSinifi = '',
  veriSayfa = '',
  jsonLd = '',
  ogGorsel = '/img/atolye/hero-genel.jpg',
  ctx,
}) {
  const tamBaslik = baslik ? `${baslik} — ${SITE}` : `${SITE} — Mobilya, aydınlatma ve tasarım objeleri`;
  const aciklamaMetni =
    aciklama ||
    'MIRA Studio: İstanbul atölyesinde sınırlı sayıda üretilen premium mobilya, aydınlatma ve tasarım objeleri. Özenli tasarım, dürüst malzeme, kalıcı parçalar.';
  const sepet = ctx?.sepet || { kalemler: [], araToplam: 0, adetToplam: 0 };
  const favoriSayisi = ctx?.favoriler?.length || 0;
  const kanonik = `https://mirastudio.com${yol === '/' ? '' : yol}`;
  const ld = jsonLd ? `<script type="application/ld+json">${jsonLd}</script>` : '';
  const menuLinkleri = KOLEKSIYON_SIRASI.map(
    (k) => `<a href="/katalog?koleksiyon=${k}">${esc(KOLEKSIYONLAR[k].ad)} <small>${KOLEKSIYONLAR[k].numara}</small></a>`
  ).join('');

  return `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(tamBaslik)}</title>
  <meta name="description" content="${esc(aciklamaMetni)}">
  <link rel="canonical" href="${esc(kanonik)}">
  <meta name="theme-color" content="#f4ede3">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${SITE}">
  <meta property="og:locale" content="tr_TR">
  <meta property="og:title" content="${esc(tamBaslik)}">
  <meta property="og:description" content="${esc(aciklamaMetni)}">
  <meta property="og:url" content="${esc(kanonik)}">
  <meta property="og:image" content="${esc('https://mirastudio.com' + ogGorsel)}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="preload" href="/fonts/fraunces-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/fonts/fraunces-normal-latin-ext.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/fonts/inter-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/css/mira.css?v=2">
  ${ld}
</head>
<body class="${esc(govdeSinifi)}" data-sayfa="${esc(veriSayfa)}" data-sepet-adet="${sepet.adetToplam}" data-favori-adet="${favoriSayisi}">
  <a class="atla" href="#icerik">İçeriğe atla</a>
  <div class="duyuru">
    <span>15.000 ₺ üzeri standart teslimat ücretsiz</span>
    <span class="duyuru-uzun">·</span>
    <a class="duyuru-uzun" href="/atolye">Atölyeye girin</a>
  </div>

  <header class="site-basi" data-site-basi>
    <a class="marka" href="/" aria-label="MIRA Studio ana sayfa">MIRA<span>Studio</span></a>
    <nav class="ana-menu" aria-label="Ana menü">
      ${baslikLinkleri(yol)}
    </nav>
    <div class="basi-araclar">
      <button class="arac" type="button" data-arama-ac aria-label="Ürün ara">
        ${ikon('ara')}<span class="arac-yazi">Ara</span>
      </button>
      <a class="arac" href="/favoriler" aria-label="Favorilerim">
        ${ikon('kalp')}<span class="arac-yazi">Favoriler</span><span class="sayi" data-favori-rozet>${favoriSayisi || ''}</span>
      </a>
      <button class="arac" type="button" data-sepet-ac aria-label="Sepeti aç">
        ${ikon('sepet')}<span class="arac-yazi">Sepet</span><span class="sayi" data-sepet-rozet>${sepet.adetToplam || ''}</span>
      </button>
      <button class="menu-dugme" type="button" data-menu-ac aria-label="Menüyü aç">
        ${ikon('menu', 24)}
      </button>
    </div>
  </header>

  <div class="mobil-menu" data-mobil-menu aria-hidden="true">
    <div class="mobil-menu-ust">
      <a class="marka" href="/">MIRA<span>Studio</span></a>
      <button class="ikon-dugme" type="button" data-menu-kapat aria-label="Menüyü kapat" style="color:inherit">${ikon('kapat', 24)}</button>
    </div>
    <nav aria-label="Mobil menü">
      ${menuLinkleri}
      <a href="/katalog">Tüm parçalar <small>Katalog</small></a>
      <a href="/atolye">Atölye <small>Hikâye</small></a>
      <a href="/favoriler">Favoriler <small>${favoriSayisi || 0}</small></a>
    </nav>
    <div class="mobil-menu-alt">
      <a href="/sepet">Sepet</a>
      <a href="mailto:merhaba@mirastudio.com">merhaba@mirastudio.com</a>
    </div>
  </div>

  <div class="arama-katmani" data-arama role="dialog" aria-modal="true" aria-label="Ürün ara">
    <div class="arama-kutu">
      <div class="arama-satir">
        ${ikon('ara', 22)}
        <input type="search" data-arama-girdi placeholder="Koltuk, lamba, vazo…" aria-label="Aranacak kelime" autocomplete="off">
        <button class="arama-kapat" type="button" data-arama-kapat>Kapat (Esc)</button>
      </div>
      <div class="arama-sonuc" data-arama-sonuc aria-live="polite"></div>
      <div class="arama-ipucu">
        <span>Popüler:</span>
        <a href="/katalog?q=lamba">lamba</a>
        <a href="/katalog?q=koltuk">koltuk</a>
        <a href="/katalog?q=vazo">vazo</a>
        <a href="/katalog?q=mermer">mermer</a>
      </div>
    </div>
  </div>

  <aside class="sepet-cekmece" data-sepet-cekmece role="dialog" aria-modal="true" aria-label="Sepet" aria-hidden="true">
    <div class="cekmece-ust">
      <h2>Sepetiniz <span class="sayi" data-cekmece-sayi>${sepet.adetToplam || ''}</span></h2>
      <button class="ikon-dugme" type="button" data-sepet-kapat aria-label="Sepeti kapat">${ikon('kapat', 22)}</button>
    </div>
    <div class="cekmece-govde" data-cekmece-govde>${cekmeceSatirlari(sepet)}</div>
    <div class="cekmece-alt" data-cekmece-alt>${cekmeceAlt(sepet)}</div>
  </aside>
  <div class="cekim" data-cekim></div>

  <main id="icerik">
    ${icerik}
  </main>

  <footer class="site-alti">
    <div class="site-alti-ust">
      <div>
        <a class="marka" href="/">MIRA<span>Studio</span></a>
        <p>İstanbul’da küçük bir atölyede, sınırlı sayıda üretilen mobilya, aydınlatma ve tasarım objeleri. Az ama iyi.</p>
      </div>
      <div>
        <h3>Koleksiyonlar</h3>
        <ul>
          ${KOLEKSIYON_SIRASI.map((k) => `<li><a href="/katalog?koleksiyon=${k}">${esc(KOLEKSIYONLAR[k].ad)}</a></li>`).join('')}
          <li><a href="/katalog">Tüm parçalar</a></li>
        </ul>
      </div>
      <div>
        <h3>Alışveriş</h3>
        <ul>
          <li><a href="/sepet">Sepetim</a></li>
          <li><a href="/favoriler">Favorilerim</a></li>
          <li><a href="/atolye">Atölye ve hikâye</a></li>
          <li><a href="/yonetim">Yönetim paneli</a></li>
        </ul>
      </div>
      <div>
        <h3>İletişim</h3>
        <ul>
          <li><a href="mailto:merhaba@mirastudio.com">merhaba@mirastudio.com</a></li>
          <li>Teşvikiye Cad. No: 12, Nişantaşı</li>
          <li>Salı – Cumartesi, 10.00 – 19.00</li>
        </ul>
      </div>
    </div>
    <div class="site-alti-alt">
      <span>© 2026 MIRA Studio. Tüm hakları saklıdır.</span>
      <span class="odeme-notu">${ikon('kilit', 14)} Test ödeme akışı etkin — gerçek tahsilat yapılmaz</span>
    </div>
  </footer>

  <div class="bidirim" data-bidirim role="status" aria-live="polite"></div>
  <script src="/js/app.js" defer></script>
</body>
</html>`;
}

