// Ana sayfa — seçilen koleksiyona göre değişen editoryal düzen.
import { esc, para } from '../util.js';
import { ikon } from './icons.js';
import { urunKarti } from './bilesenler.js';
import { KOLEKSIYONLAR, KOLEKSIYON_SIRASI, GENEL_EDiTORYAL } from '../data.js';

const GENEL_TAMAM = {
  ...GENEL_EDiTORYAL,
  alinti: 'Az ama iyi. Her parça, onu kullananla tamamlanır.',
  alintiKaynak: 'MIRA Studio kuruluş ilkesi',
  sayi: 'M',
  bolumBaslik: 'Bir evi ev yapan nedir?',
  bolumMetin:
    'Bir evi ev yapan büyük kararlar değil; akşam yanan bir lamba, oturduğunuzda sizi karşılayan bir koltuk, girişte gözünüze çarpan bir aynadır. MIRA parçaları bu yüzden sade, yüzden sağlam ve yüzden zamansızdır. Her biri İstanbul’da, sınırlı sayıda, elden geçerek üretilir.',
  bolumGorsel: '/img/atolye/kavun-koltuk-3.jpg',
  ozellikli: [],
};

const SAYILAR = {
  genel: [
    ['12', 'sınırlı sayıda parça'],
    ['3', 'koleksiyon, tek atölye'],
    ['5 yıl', 'işçilik garantisi'],
  ],
  isik: [
    ['2 kez', 'fırında ısıtılan opal cam'],
    ['2700 K', 'göz yormayan sıcak ışık'],
    ['5 yıl', 'elektrik aksamı garantisi'],
  ],
  oturma: [
    ['14 gün', 'kumaş dinlendirme süresi'],
    ['FSC', 'sertifikalı kayın iskelet'],
    ['5 yıl', 'iskelet garantisi'],
  ],
  objeler: [
    ['%100', 'elde çekilen form'],
    ['1280 °C', 'stoneware pişirim'],
    ['1 / 1', 'her parça biricik'],
  ],
};

const SUREC_ADIMLARI = [
  ['01', 'Tasarım', 'Her parça kâğıtta başlar. Ölçü, oturum yüksekliği, ışık açısı; hepsi birkaç çizgide netleşir.'],
  ['02', 'Atölye', 'İskelet, cam ve seramik: üç ayrı küçük atölye, tek bir standart. Ustalar her aşamada imza atar.'],
  ['03', 'Üretim', 'Elden çıkan her parça numaralandırılır ve kayda geçer. Sınırlı sayıda üretiriz; acele etmeyiz.'],
  ['04', 'Teslim', 'Beyaz eldivenli ekibimiz odaya kurar, ambalajı geri alır. Kutuların tamamı geri dönüşümlüdür.'],
];

export function anaSayfa({ koleksiyonSlug, urunler, favoriler, bultenDurumu }) {
  const favoriSet = new Set(favoriler);
  const aktif = koleksiyonSlug && KOLEKSIYONLAR[koleksiyonSlug] ? KOLEKSIYONLAR[koleksiyonSlug] : null;
  const ed = aktif ? { ...aktif, bolumGorsel: `/img/atolye/koleksiyon-${aktif.slug}.jpg` } : GENEL_TAMAM;
  const anahtar = aktif ? aktif.slug : 'genel';

  const oneCikanlar = aktif
    ? urunler.filter((u) => u.koleksiyon === aktif.slug)
    : urunler.filter((u) => u.vitrin || u.yeni).slice(0, 6);
  const vitrinUrunu = oneCikanlar[0] || urunler[0];

  const sekmeler = [
    { slug: '', ad: 'Tümü', numara: '·' },
    ...KOLEKSIYON_SIRASI.map((k) => ({ slug: k, ad: KOLEKSIYONLAR[k].ad, numara: KOLEKSIYONLAR[k].numara })),
  ]
    .map(
      (s) =>
        `<a href="/${s.slug ? `?koleksiyon=${s.slug}` : ''}" class="${(aktif ? aktif.slug : '') === s.slug ? 'etkin' : ''}"${
          (aktif ? aktif.slug : '') === s.slug ? ' aria-current="page"' : ''
        }>${esc(s.ad)} <small>${esc(s.numara)}</small></a>`
    )
    .join('');

  const koleksiyonKartlari = KOLEKSIYON_SIRASI.map(
    (k) => `<a class="koleksiyon-kart ortaya" href="/?koleksiyon=${k}">
      <img src="/img/atolye/koleksiyon-${k}.jpg" alt="${esc(KOLEKSIYONLAR[k].heroAlt)}" width="800" height="1000" loading="lazy" decoding="async">
      <div class="koleksiyon-kart-yazi">
        <small>Koleksiyon ${esc(KOLEKSIYONLAR[k].numara)}</small>
        <h3>${esc(KOLEKSIYONLAR[k].ad)}</h3>
        <p>${esc(KOLEKSIYONLAR[k].baslik)}</p>
      </div>
    </a>`
  ).join('');

  const icerik = `
  <section class="hero" aria-labelledby="hero-baslik">
    <div class="hero-metin">
      <span class="kicker">${esc(aktif ? `Koleksiyon ${aktif.numara} — ${aktif.ad}` : GENEL_EDiTORYAL.kicker)}</span>
      <h1 class="hero-baslik" id="hero-baslik">${
        aktif ? esc(aktif.baslik).replace(/\s+(\S+)$/, ' <em>$1</em>') : 'Yaşamak için\n<em>biraz yer aç</em>'
      }</h1>
      <p class="hero-lede">${esc(ed.lede)}</p>
      <div class="hero-eylem">
        <a class="btn btn-buyuk" href="/katalog${aktif ? `?koleksiyon=${aktif.slug}` : ''}">${
    aktif ? `${esc(aktif.ad)} koleksiyonunu keşfet` : 'Koleksiyonu keşfet'
  } ${ikon('ok', 16)}</a>
        <a class="baglanti" href="/atolye">Atölyeyi tanıyın</a>
      </div>
    </div>
    <figure class="hero-gorsel" style="margin:0">
      <img src="${esc(ed.heroGorsel)}" alt="${esc(ed.heroAlt)}" width="1600" height="1000" fetchpriority="high" decoding="async">
      <figcaption class="hero-yuzer">
        <small>Öne çıkan parça</small>
        <b>${esc(vitrinUrunu.ad)}</b>
        <small>${para(vitrinUrunu.fiyat)}’den başlayan fiyatlarla</small>
        <a href="/urun/${esc(vitrinUrunu.slug)}">İncele →</a>
      </figcaption>
    </figure>
  </section>

  <nav class="koleksiyon-sekmeler" aria-label="Koleksiyon seçimi">${sekmeler}</nav>

  <section class="koleksiyon-bolum" aria-labelledby="one-cikan-baslik">
    <div class="kap">
      <div class="bolum-ust">
        <div>
          <span class="kicker">${esc(aktif ? `${aktif.ad} · seçki` : 'Seçki')}</span>
          <h2 class="bolum-baslik" id="one-cikan-baslik" style="margin-top:14px">Öne <em>çıkanlar</em></h2>
        </div>
        <p>${esc(
          aktif
            ? `${aktif.ad} koleksiyonundan, atölyenin bu ay öne çıkardığı parçalar.`
            : 'Atölyeden bu ay öne çıkan parçalar: vitrine yeni gelenler ve elimizde sınırlı sayıda kalanlar.'
        )}</p>
      </div>
      <div class="urun-izgara">
        ${oneCikanlar.map((u, i) => urunKarti(u, { favoriMi: favoriSet.has(u.slug), gecikme: (i % 3) + 1 })).join('')}
      </div>
      ${
        aktif
          ? `<div style="margin-top:44px"><a class="btn btn-cizgi" href="/katalog?koleksiyon=${aktif.slug}">${esc(
              aktif.ad
            )} koleksiyonunun tamamı ${ikon('ok', 16)}</a></div>`
          : `<div style="margin-top:44px"><a class="btn btn-cizgi" href="/katalog">Tüm kataloğu gör ${ikon('ok', 16)}</a></div>`
      }
    </div>
  </section>

  <section class="manifesto" aria-label="Alıntı">
    <div class="kap manifesto-icerik">
      <div class="manifesto-sayi" aria-hidden="true">${esc(ed.sayi)}</div>
      <blockquote>
        “${esc(ed.alinti)}”
        <cite>${esc(ed.alintiKaynak)}</cite>
      </blockquote>
    </div>
  </section>

  <section class="koleksiyon-bolum" aria-labelledby="koleksiyonlar-baslik">
    <div class="kap">
      <div class="bolum-ust">
        <div>
          <span class="kicker">Üç koleksiyon</span>
          <h2 class="bolum-baslik" id="koleksiyonlar-baslik" style="margin-top:14px">Her biri kendi <em>hikâyesiyle</em></h2>
        </div>
        <p>Işık, oturma ve objeler. Üçü bir araya geldiğinde bir ev, sadece dolu değil; tamamlanmış olur.</p>
      </div>
      <div class="koleksiyon-kartlar">${koleksiyonKartlari}</div>
    </div>
  </section>

  <section class="kap" aria-labelledby="editoryal-baslik">
    <div class="editoryal">
      <figure class="editoryal-medya" style="margin:0">
        <img src="${esc(ed.bolumGorsel)}" alt="${esc(ed.ad || ed.bolumBaslik)}" width="800" height="1000" loading="lazy" decoding="async">
      </figure>
      <div class="editoryal-metin ortaya">
        <span class="kicker">Atölyeden</span>
        <h2 id="editoryal-baslik">${esc(ed.bolumBaslik).replace(/\s+(\S+)$/, ' <em>$1</em>')}</h2>
        <p>${esc(ed.bolumMetin)}</p>
        <div class="sayi-listesi">
          ${(SAYILAR[anahtar] || SAYILAR.genel)
            .map(([b, s]) => `<div><b>${esc(b)}</b><span>${esc(s)}</span></div>`)
            .join('')}
        </div>
      </div>
    </div>
  </section>

  <section class="surec" aria-labelledby="surec-baslik">
    <div class="kap">
      <div class="bolum-ust">
        <div>
          <span class="kicker kicker-koyu">Nasıl üretiyoruz</span>
          <h2 class="bolum-baslik" id="surec-baslik" style="margin-top:14px">Kâğıttan kapınıza, <em>dört adım</em></h2>
        </div>
        <p>Siparişe özel üretim, ortalama üç hafta. Acele etmiyoruz; çünkü her adımda geri dönüşü olmayan bir karar veriyoruz.</p>
      </div>
      <div class="surec-izgara">
        ${SUREC_ADIMLARI.map(([n, b, m]) => `<div class="adim ortaya"><b>${n}</b><h3>${esc(b)}</h3><p>${esc(m)}</p></div>`).join('')}
      </div>
    </div>
  </section>

  <section class="bulten" id="bulten" aria-labelledby="bulten-baslik">
    <div class="kap">
      <div class="bulten-kart ortaya">
        <div>
          <span class="kicker" style="color:#ffe2c8">Mektup</span>
          <h2 id="bulten-baslik" style="margin-top:14px">Ayda bir mektup, <em>hiç reklam değil</em></h2>
          <p>Yeni parçalar, atölyeden notlar ve bakım ipuçları. İstediğiniz an tek tıkla ayrılabilirsiniz.</p>
        </div>
        <form class="bulten-form" data-bulten-form novalidate>
          <div class="alan">
            <input type="email" name="eposta" placeholder="eposta@adresiniz.com" aria-label="E-posta adresiniz" required autocomplete="email">
            <button class="btn btn-sampanya" type="submit">Abone ol</button>
          </div>
          <div class="bulten-sonuc" data-bulten-sonuc role="status" aria-live="polite">${
            bultenDurumu === 'ok' ? 'Teşekkürler, ilk mektubumuz yola çıktı.' : bultenDurumu === 'hata' ? 'Geçerli bir e-posta adresi yazın.' : ''
          }</div>
        </form>
      </div>
    </div>
  </section>`;

  return {
    baslik: aktif ? `${aktif.ad} Koleksiyonu` : '',
    aciklama: aktif
      ? `${aktif.baslik} — MIRA Studio ${aktif.ad} koleksiyonu: ${aktif.lede.slice(0, 120)}…`
      : undefined,
    icerik,
    govdeSinifi: 'sayfa-ana',
    veriSayfa: 'ana',
    ogGorsel: ed.heroGorsel,
    jsonLd: JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Store',
      name: 'MIRA Studio',
      description: 'Premium mobilya, aydınlatma ve tasarım objeleri.',
      url: 'https://mirastudio.com',
      image: 'https://mirastudio.com/img/atolye/hero-genel.jpg',
      email: 'merhaba@mirastudio.com',
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Teşvikiye Cad. No: 12',
        addressLocality: 'İstanbul',
        addressRegion: 'Nişantaşı',
        addressCountry: 'TR',
      },
    }),
  };
}
