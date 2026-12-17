// Favoriler, atölye hikâyesi ve 404 sayfaları.
import { esc, para } from '../util.js';
import { ikon } from './icons.js';
import { urunKarti, bosDurum } from './bilesenler.js';

export function favorilerSayfasi({ urunler, favoriler }) {
  const liste = urunler.filter((u) => favoriler.includes(u.slug));
  const icerik = `
  <header class="sayfa-ust">
    <nav class="kirinti" aria-label="Sayfa yolu"><a href="/">Ana sayfa</a><span>/</span><span aria-current="page">Favoriler</span></nav>
    <h1>Favorileriniz <em>(${liste.length})</em></h1>
    <p>Beğendiğiniz parçaları burada biriktirin. Favorileriniz bu cihazda kalıcı olarak saklanır; sepetinize dilediğiniz an taşıyabilirsiniz.</p>
  </header>
  <div class="kap" style="padding-bottom:clamp(56px,8vw,110px)">
    ${
      liste.length
        ? `<div class="urun-izgara">${liste.map((u) => urunKarti(u, { favoriMi: true })).join('')}</div>`
        : bosDurum({
            baslik: 'Henüz favoriniz yok',
            metin: 'Ürün kartlarındaki kalp simgesine dokunarak beğendiğiniz parçaları buraya ekleyebilirsiniz.',
            baglanti: '/katalog',
            dugme: 'Koleksiyonu keşfet',
          })
    }
  </div>`;
  return { baslik: 'Favorilerim', aciklama: 'MIRA Studio favori listem.', icerik, govdeSinifi: 'sayfa-favoriler', veriSayfa: 'favoriler', yol: '/favoriler' };
}

export function atolyeSayfasi() {
  const icerik = `
  <header class="sayfa-ust">
    <nav class="kirinti" aria-label="Sayfa yolu"><a href="/">Ana sayfa</a><span>/</span><span aria-current="page">Atölye</span></nav>
    <h1>Az üretiyoruz, <em>uzun düşünüyoruz</em></h1>
  </header>
  <article class="hikaye">
    <p class="hikaye-buyuk">MIRA, 2019’da Nişantaşı’nda küçük bir atölyede, <em>“bir parça en az on yıl kullanılacaksa yapılmalı”</em> fikriyle kuruldu. O günden bu yana tek bir şeyi değiştirmedik: acele etmiyoruz.</p>
    <div class="hikaye-izgara">
      <div>
        <h2>Malzeme dürüsttür</h2>
        <p>Kaplama değil masif; taklit değil gerçek mermer; sır içinde saklanmayan seramik. Kullandığımız her malzemenin nereden geldiğini biliyoruz: kayın iskelet FSC sertifikalı ormanlardan, mermer Afyon ocaklarından, toprak Ege’den. Malzeme yaşlandıkça güzelleşiyorsa doğru seçilmiş demektir.</p>
      </div>
      <div>
        <h2>El emeği görünürdür</h2>
        <p>Bir Kavun koltuk on dört günü kumaş dinlendirmede geçirir. Bir Luna sarkıtın camı üflenirken ustasının nefesini taşır. Her parça numaralandırılır ve iç etiketinde onu yapan ustanın imzası bulunur. Bu yüzden hiçbir iki parça tam olarak aynı değildir ve bu bize göre bir kusur değil, bir imzadır.</p>
      </div>
      <div>
        <h2>Sınırlı sayıda üretilir</h2>
        <p>Koleksiyondaki on iki parçanın her biri sınırlı sayıda üretilir. Bir varyantın stoğu tükendiğinde onu yeniden üretmeyiz; yerine yeni bir fikirle geliriz. Bu, parçanızın değerini değil, hikâyesini korur.</p>
      </div>
      <div>
        <h2>Onarılabilir olmak</h2>
        <p>Koltuk kılıfı değiştirilebilir, lamba kablosu yenilenebilir, masa yüzeyi zımparalanıp yeniden yağlanabilir. Beş yıl boyunca iskelet ve elektrik aksamı garantimiz var; sonrasında da yedek parça ve onarım için atölye kapımız açık.</p>
      </div>
    </div>
    <figure class="hikaye-medya"><img src="/img/atolye/hero-objeler.jpg" alt="Traverten konsol üzerinde seramik vazolar, kâseler ve pirinç şamdanlar" width="1600" height="1000" loading="lazy"></figure>

    <div id="satis-sozlesmesi" style="margin-top:clamp(40px,6vw,80px);max-width:760px">
      <h2 style="font-size:var(--s-orta);font-weight:300;margin-bottom:18px">Sıkça sorulanlar ve satış koşulları</h2>
      <div class="akordeon">
        <details open><summary>Teslimat süresi ve ücreti</summary><div class="akordeon-icerik"><p>Stokta olan parçalar 1–2 iş günü içinde hazırlanır. Standart teslimat 3–5 iş günü sürer ve 149 ₺’dir; 15.000 ₺ üzeri siparişlerde ücretsizdir. Ekspres teslimat 1–2 iş günü içinde beyaz eldivenli ekibimizle yapılır (449 ₺). Siparişe özel üretilen oturma grubu parçalarında üretim süresi yaklaşık 3 haftadır.</p></div></details>
        <details><summary>İade ve cayma hakkı</summary><div class="akordeon-icerik"><p>Teslim tarihinden itibaren 14 gün içinde, kullanılmamış ve orijinal ambalajındaki ürünleri koşulsuz iade edebilirsiniz. İade kargo ücreti tarafımıza aittir. Siparişe özel üretilen parçalarda üretim başlamadan önce iptal tam iadedir; üretim başladıktan sonra değişim uygulanır.</p></div></details>
        <details><summary>Ödeme güvenliği ve bu kurulumdaki test akışı</summary><div class="akordeon-icerik"><p>Bu kurulumda ödeme sağlayıcısı <b>test modundadır</b>: kart bilgileri yalnızca doğrulama (Luhn, son kullanma, CVV) için kullanılır, hiçbir yere kaydedilmez ve gerçek bir tahsilat yapılmaz. Gerçek ödeme sağlayıcısı (iyzico / Stripe) bağlanana kadar her sipariş “test ödeme ile onaylandı” olarak işaretlenir. Sağlayıcı adaptörü sunucu tarafında hazırdır; anahtarlar yalnızca ortam değişkenlerinde tutulur.</p></div></details>
        <details><summary>Garanti</summary><div class="akordeon-icerik"><p>İskelet ve elektrik aksamı için 5 yıl işçilik garantisi veriyoruz. Garanti kapsamı dışındaki onarımlar için atölyemizle iletişime geçin: merhaba@mirastudio.com</p></div></details>
      </div>
    </div>
  </article>`;
  return {
    baslik: 'Atölye',
    aciklama: 'MIRA Studio atölyesi: malzeme, el emeği, sınırlı üretim, onarım ve satış koşulları.',
    icerik,
    govdeSinifi: 'sayfa-atolye',
    veriSayfa: 'atolye',
    ogGorsel: '/img/atolye/hero-objeler.jpg',
    yol: '/atolye',
  };
}

export function bulunamadiSayfasi() {
  const icerik = `
  <div class="onay" style="text-align:center;justify-items:center">
    <span class="kicker" style="justify-content:center">404</span>
    <h1 style="margin-top:14px">Bu sayfa <em>koleksiyondan çıkmış</em> olmalı.</h1>
    <p style="margin-inline:auto">Aradığınız sayfa taşınmış ya da hiç var olmamış olabilir. Atölyeye dönüp kaldığınız yerden devam edebilirsiniz.</p>
    <div style="margin-top:30px;display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
      <a class="btn" href="/">Ana sayfaya dön ${ikon('ok', 16)}</a>
      <a class="btn btn-cizgi" href="/katalog">Kataloğa göz at</a>
    </div>
  </div>`;
  return { baslik: 'Sayfa bulunamadı', aciklama: 'Aradığınız sayfa bulunamadı.', icerik, govdeSinifi: 'sayfa-404', veriSayfa: '404', yol: '/404' };
}
