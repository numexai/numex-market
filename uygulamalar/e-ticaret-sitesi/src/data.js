// MIRA Studio — katalog ve editoryal içerik kaynağı.
// Ticari veriler (ürün, varyant, stok) buradan veritabanına tohumlanır;
// editoryal metinler sayfa render'ında doğrudan buradan okunur.

export const KOLEKSIYONLAR = {
  isik: {
    slug: 'isik',
    sira: 1,
    ad: 'Işık',
    numara: '01',
    baslik: 'Işığı evin mimarı yapmak',
    lede:
      'Bir oda akşamüstü kendini gösterir. Perde inince, gölge uzayınca, köşedeki lamba yanınca mekân asıl yüzünü açar. Işık koleksiyonu bu saat için tasarlandı: gözü yormayan, sıcak, yumuşak bir parıltı.',
    alinti: 'Işık, bir eşyanın değil, bir anın mimarisidir.',
    alintiKaynak: 'MIRA Atölye Notları, 2025',
    renk: '#c96f4a',
    renkZemin: '#f3e6d8',
    heroGorsel: '/img/atolye/hero-isik.jpg',
    heroAlt: 'Sıcak ışıklı bir sarkıt lamba ve duvara düşen uzun gölgesi',
    bolumBaslik: 'Cam, pirinç ve sabır',
    bolumMetin:
      'Her parça üfleme cam ustasının nefesiyle başlar. Opal cam fırında iki kez ısıtılır, şampanya pirinç el ile fırçalanır. Amaç parlaklık değil; akşam saat sekizde gözünüze değen o yumuşak, tarifsiz sıcaklık.',
    ozellikli: ['luna-sarkit', 'terra-masa-lambasi', 'hale-zemin-lambasi'],
  },
  oturma: {
    slug: 'oturma',
    sira: 2,
    ad: 'Oturma',
    numara: '02',
    baslik: 'Bir yere ait olmak',
    lede:
      'İyi bir koltuk size bir şey anlatmaz; sizi dinler. Omzunuzu nereye bırakacağınızı bilir, kalkanın ardından sizi karşılar. Oturma koleksiyonu, evin en çok yaşanan köşesi için ölçülüp biçildi.',
    alinti: 'Oturmak, dünyadan kısa bir süreliğine izin istemektir.',
    alintiKaynak: 'MIRA Atölye Notları, 2024',
    renk: '#6b4630',
    renkZemin: '#efe2d3',
    heroGorsel: '/img/atolye/hero-oturma.jpg',
    heroAlt: 'Krem bukle kumaşlı koltuk ve arkasında kemerli pencere ışığı',
    bolumBaslik: 'İskeletten kumaşa, on dört gün',
    bolumMetin:
      'Kayın iskelet el birleştirmesiyle kurulur, kuş tüyü ve yüksek yoğunluklu sünger iki katman olarak oturtulur. Kumaş, dokuma tezgâhından çıktıktan sonra on dört gün dinlendirilir; ancak ondan sonra kesilir.',
    ozellikli: ['kavun-koltuk', 'sila-berjer', 'ova-kahve-masasi'],
  },
  objeler: {
    slug: 'objeler',
    sira: 3,
    ad: 'Objeler',
    numara: '03',
    baslik: 'Elin dokunduğu şeyler',
    lede:
      'Bir evi ev yapan büyük kararlar değil, küçük dokunuşlardır: konsolda duran vazo, girişte gözünüze çarpan ayna, akşam yakılan mum. Objeler koleksiyonu, elden çıkmayan küçük törenler için.',
    alinti: 'Bir eşya, her gün dokunulduğunda en güzel hâline kavuşur.',
    alintiKaynak: 'MIRA Atölye Notları, 2025',
    renk: '#a98a5b',
    renkZemin: '#f1e9dc',
    heroGorsel: '/img/atolye/hero-objeler.jpg',
    heroAlt: 'Traverten bir sehpa üzerinde toprak vazo ve yanında seramik kâse',
    bolumBaslik: 'Toprak, tuz ve ateş',
    bolumMetin:
      'Seramikler Ege toprağıyla, İznik’ten gelen kuvarsla hazırlanır; her biri elde çarkta çekilir. Sır farkları bilerek bırakılır. Hiçbir iki vazo aynı değildir ve olması da gerekmez.',
    ozellikli: ['toprak-vazo', 'ayna-no-01', 'seramik-kase'],
  },
};

export const KOLEKSIYON_SIRASI = ['isik', 'oturma', 'objeler'];

// Genel (koleksiyon seçilmemiş) ana sayfa editoryali
export const GENEL_EDiTORYAL = {
  kicker: 'MIRA Studio — İstanbul',
  baslik: 'Yaşamak için\nbiraz yer aç',
  lede:
    'Mobilya, aydınlatma ve tasarım objeleri. Her parça, küçük bir atölyede, sınırlı sayıda ve sabırla üretilir. Bir evi doldurmak için değil, bir hayatı kolaylaştırmak için.',
  heroGorsel: '/img/atolye/hero-genel.jpg',
  heroAlt: 'Krem tonlu bir salonda terracotta bir koltuk ve yanında ince gövdeli zemin lambası',
};

export const URUNLER = [
  // ---------------- IŞIK ----------------
  {
    slug: 'luna-sarkit',
    ad: 'Luna Sarkıt',
    koleksiyon: 'isik',
    altBaslik: 'Üfleme opal cam küre, el torna pirinç başlık',
    fiyat: 18900,
    vitrin: 1,
    yeni: 1,
    aciklama:
      'Luna, ışığı yukarıdan değil, sanki odanın içinden yayılıyormuş gibi verir. Üfleme opal cam kürenin içindeki difüzör, ampulü gizler; yüzeyi tek bir sıcak tona böler. Tavana asıldığında aşağıda bir masa, bir sohbet, bir akşam yemeği hayal eder.',
    detaylar: [
      ['Malzeme', 'Üfleme opal cam, el torna pirinç, tekstil kablo'],
      ['Ölçü', 'Ø 38 cm · yükseklik 42 cm · kablo 150 cm (ayarlanabilir)'],
      ['Işık kaynağı', 'E27 · maks. 12 W LED (dâhil değil) · 2700 K önerilir'],
      ['Ağırlık', '3,4 kg'],
    ],
    varyantBaslik: 'Yüzey',
    varyantlar: [
      { kod: 'luna-sarkit-opal', etiket: 'Opal Beyaz', renk: '#f4efe6', fiyat: 18900, stok: 12 },
      { kod: 'luna-sarkit-sampanya', etiket: 'Şampanya Pirinç', renk: '#cbb389', fiyat: 24900, stok: 6 },
    ],
    gorselTur: 'lamp-pendant',
  },
  {
    slug: 'terra-masa-lambasi',
    ad: 'Terra Masa Lambası',
    koleksiyon: 'isik',
    altBaslik: 'Mat sırlı seramik gövde, keten şapka',
    fiyat: 7450,
    vitrin: 1,
    yeni: 0,
    aciklama:
      'Terra, bir çalışma masasının sol köşesinde ya da başucunda tek başına yeter. Seramik gövdesi elde sırlanır, keten şapkası ışığı yumuşatır. Işığı doğrudan değil, eğik verir; kitabın sayfasına düşen gölge bile okunaklı kalır.',
    detaylar: [
      ['Malzeme', 'Mat sırlı seramik, keten şapka, pirinç boyun'],
      ['Ölçü', 'Ø 28 cm · yükseklik 44 cm'],
      ['Işık kaynağı', 'E14 · maks. 7 W LED · 2700 K'],
      ['Kab.', 'Kumaş kaplı kablo 180 cm, açma-kapama anahtarı'],
    ],
    varyantBaslik: 'Renk',
    varyantlar: [
      { kod: 'terra-terracotta', etiket: 'Terracotta', renk: '#c0603a', fiyat: 7450, stok: 8 },
      { kod: 'terra-krem', etiket: 'Krem', renk: '#e9dfcd', fiyat: 7450, stok: 0 },
      { kod: 'terra-kahve', etiket: 'Koyu Kahve', renk: '#3f2a1e', fiyat: 7900, stok: 5 },
    ],
    gorselTur: 'lamp-table',
  },
  {
    slug: 'hale-zemin-lambasi',
    ad: 'Hale Zemin Lambası',
    koleksiyon: 'isik',
    altBaslik: 'İnce pirinç gövde, yukarı bakan yarım küre',
    fiyat: 24500,
    vitrin: 1,
    yeni: 1,
    aciklama:
      'Hale, ışığı tavana doğru verir. Böylece oda dolaylı bir parıltıyla ısınır, mobilyaların üstü yumuşakça belirginleşir. 1,65 metrelik gövdesi koltuk kenarında durduğunda bir odaya ölçek kazandırır.',
    detaylar: [
      ['Malzeme', 'Şampanya pirinç, boyalı çelik, mermer kâide'],
      ['Ölçü', 'Ø 42 cm · yükseklik 165 cm · taban Ø 30 cm'],
      ['Işık kaynağı', 'E27 · maks. 12 W LED · 2700 K'],
      ['Ağırlık', '9,8 kg'],
    ],
    varyantBaslik: 'Yüzey',
    varyantlar: [
      { kod: 'hale-sampanya', etiket: 'Şampanya Pirinç', renk: '#cbb389', fiyat: 24500, stok: 4 },
      { kod: 'hale-siyah', etiket: 'Mat Siyah', renk: '#2a2522', fiyat: 23500, stok: 3 },
    ],
    gorselTur: 'lamp-floor',
  },
  {
    slug: 'fener-duvar-aplikesi',
    ad: 'Fener Duvar Aplikesi',
    koleksiyon: 'isik',
    altBaslik: 'Opal cam sütun, fırçalı pirinç rozet',
    fiyat: 5900,
    vitrin: 0,
    yeni: 0,
    aciklama:
      'Koridorunuz dar mı? Fener, duvardan yalnızca on iki santim taşar ve zemine değil, aşağı yukarı iki yana yumuşak bir ışık bırakır. İkili kullanıldığında bir portre gibi simetrik durur.',
    detaylar: [
      ['Malzeme', 'Opal cam, fırçalı pirinç'],
      ['Ölçü', 'Ø 12 cm · yükseklik 32 cm · duvardan çıkıntı 12 cm'],
      ['Işık kaynağı', 'G9 · maks. 5 W LED · 2700 K'],
      ['Montaj', 'Kablolu montaj seti dâhil'],
    ],
    varyantBaslik: 'Renk',
    varyantlar: [
      { kod: 'fener-pirinc', etiket: 'Pirinç', renk: '#c2a36b', fiyat: 5900, stok: 15 },
      { kod: 'fener-krem', etiket: 'Krem Emaye', renk: '#ece2d0', fiyat: 5600, stok: 9 },
    ],
    gorselTur: 'sconce',
  },

  // ---------------- OTURMA ----------------
  {
    slug: 'kavun-koltuk',
    ad: 'Kavun Koltuk',
    koleksiyon: 'oturma',
    altBaslik: 'Geniş oturaklı, alçak arkalıklı tek kişilik koltuk',
    fiyat: 68000,
    vitrin: 1,
    yeni: 1,
    aciklama:
      'Kavun, adını arkalığının yuvarlak hatlarından alır. Oturduğunuzda omuzlarınızı geriye yaslar, diz altınıza yumuşak bir destek verir. Kayın iskeleti elde, kuş tüyü yastığı ayrı ayrı dikilir; zamanla yalnızca size ait bir kıvrım alır.',
    detaylar: [
      ['İskelet', 'FSC sertifikalı kayın, el birleştirmesi'],
      ['Dolgu', 'Kuş tüyü yastık + 35 kg/m³ soğuk köpük'],
      ['Kumaş', '38.000 Martindale · leke tutmaz emprenye'],
      ['Ölçü', '92 × 88 × 74 cm · oturum yüksekliği 42 cm'],
      ['Üretim', 'Siparişe özel · 3 hafta'],
    ],
    varyantBaslik: 'Kumaş',
    varyantlar: [
      { kod: 'kavun-boucle-krem', etiket: 'Bouclé Krem', renk: '#e8dfd0', fiyat: 68000, stok: 3 },
      { kod: 'kavun-kadife-terracotta', etiket: 'Kadife Terracotta', renk: '#b5583a', fiyat: 71500, stok: 2 },
    ],
    gorselTur: 'armchair',
  },
  {
    slug: 'sila-berjer',
    ad: 'Sıla Berjer',
    koleksiyon: 'oturma',
    altBaslik: 'Yüksek sırtlı, kulaklı okuma koltuğu',
    fiyat: 32500,
    vitrin: 0,
    yeni: 0,
    aciklama:
      'Köşede okunan bir kitap için. Sıla’nın arkayı saran kanatları, sırtınızı korunmuş hissettirir; başınızı koyduğunuzda gece yarısı bir paragraf daha okumaya yetecek kadar konfor sunar.',
    detaylar: [
      ['İskelet', 'Kayın iskelet, çelik yaylı oturak'],
      ['Dolgu', 'Yüksek yoğunluklu sünger, geri dönüştürülmüş elyaf'],
      ['Ölçü', '78 × 86 × 108 cm · oturum yüksekliği 44 cm'],
      ['Üretim', 'Siparişe özel · 3 hafta'],
    ],
    varyantBaslik: 'Kumaş',
    varyantlar: [
      { kod: 'sila-keten-kum', etiket: 'Keten Kum', renk: '#d9cbb3', fiyat: 32500, stok: 7 },
      { kod: 'sila-kadife-hardal', etiket: 'Kadife Hardal', renk: '#c4922c', fiyat: 34900, stok: 0 },
    ],
    gorselTur: 'berjer',
  },
  {
    slug: 'ova-kahve-masasi',
    ad: 'Ova Kahve Masası',
    koleksiyon: 'oturma',
    altBaslik: 'Yuvarlak traverten ya da ceviz tablalı alçak sehpa',
    fiyat: 27800,
    vitrin: 1,
    yeni: 0,
    aciklama:
      'Ova, bir oturma grubunun merkezidir. Alçak, geniş, yumuşak kenarlı. Traverten tablası doğal boşluklarını saklamaz; ceviz seçeneği ise yaşlandıkça koyulaşır ve parlar. Üzerinde bir çay bardağı, bir dergi, ayaklarınızı uzatacak kadar da yer vardır.',
    detaylar: [
      ['Tabla', '2,5 cm traverten ya da masif ceviz kaplama'],
      ['Taban', 'Boyalı çelik, keçe korumalı'],
      ['Ölçü', 'Ø 90 cm · yükseklik 34 cm'],
      ['Bakım', 'Traverten: yılda iki kez doğal yağ · Ceviz: nemli bez'],
    ],
    varyantBaslik: 'Tabla',
    varyantlar: [
      { kod: 'ova-traverten', etiket: 'Traverten', renk: '#d8c9b2', fiyat: 27800, stok: 5 },
      { kod: 'ova-ceviz', etiket: 'Ceviz', renk: '#6f4a2f', fiyat: 31200, stok: 4 },
    ],
    gorselTur: 'coffee-table',
  },
  {
    slug: 'mermer-yan-sehpa',
    ad: 'Mermer Yan Sehpa',
    koleksiyon: 'oturma',
    altBaslik: 'Afyon mermer disk, tek pirinç ayak',
    fiyat: 9900,
    vitrin: 0,
    yeni: 1,
    aciklama:
      'Tek ayaklı, incecik. Yan sehpa, koltuğun yanında bir kitaba ya da akşam çayına ev sahipliği yapar; oda küçükse koltukla birlikte hareket eder, yer kaplamaz. Afyon mermerin damarları her parçada ayrıdır.',
    detaylar: [
      ['Tabla', '18 mm Afyon mermer ya da terracotta mermer'],
      ['Ayak', 'Fırçalı pirinç kaplama, Ø 4 cm'],
      ['Ölçü', 'Ø 36 cm · yükseklik 52 cm'],
      ['Ağırlık', '6,2 kg'],
    ],
    varyantBaslik: 'Taş',
    varyantlar: [
      { kod: 'sehpa-afyon', etiket: 'Afyon Mermer', renk: '#e7e1d6', fiyat: 9900, stok: 11 },
      { kod: 'sehpa-terracotta', etiket: 'Terracotta Mermer', renk: '#b7603f', fiyat: 10900, stok: 6 },
    ],
    gorselTur: 'side-table',
  },

  // ---------------- OBJELER ----------------
  {
    slug: 'toprak-vazo',
    ad: 'Toprak Vazo',
    koleksiyon: 'objeler',
    altBaslik: 'Elde çekilmiş seramik, sırsız dış yüzey',
    fiyat: 3400,
    vitrin: 1,
    yeni: 0,
    aciklama:
      'Toprak vazo, çiçeği değil kendini gösterir. Dışı sırsız bırakılmıştır; elinizin dokunduğu yüzey pürüzlü ve samimidir. İçi sırlıdır, su tutar. Kuru dallarla ya da boş, tek başına bir konsolda kusursuz durur.',
    detaylar: [
      ['Malzeme', 'Ege toprağı, kuvars katkılı stoneware'],
      ['Ölçü', 'Yüksek: Ø 16 × 38 cm · Basık: Ø 24 × 22 cm'],
      ['Bakım', 'İç yüzey su tutar, elde yıkanır'],
      ['Not', 'Her parça elde çekilir; sır ve ton farkları doğaldır'],
    ],
    varyantBaslik: 'Form',
    varyantlar: [
      { kod: 'vazo-yuksek', etiket: 'Yüksek', renk: '#c98a62', fiyat: 3400, stok: 20 },
      { kod: 'vazo-basik', etiket: 'Basık', renk: '#b9744d', fiyat: 2950, stok: 14 },
    ],
    gorselTur: 'vase',
  },
  {
    slug: 'ayna-no-01',
    ad: 'Ayna No. 01',
    koleksiyon: 'objeler',
    altBaslik: 'Yuvarlak duvar aynası, ince pirinç ya da meşe çerçeve',
    fiyat: 14200,
    vitrin: 1,
    yeni: 1,
    aciklama:
      'Ayna No. 01, girişte bir karşılama, oturma odasında bir pencere gibidir. İnce çerçevesi kendini unutturur; işi yalnızca ışığı odaya ikiye katlamak. Rengi solmayan, kenarı elle parlatılmış gerçek aynadır.',
    detaylar: [
      ['Çerçeve', 'Fırçalı pirinç ya da masif meşe'],
      ['Ayna', '5 mm gümüş kaplama, kenarı elle parlatılmış'],
      ['Ölçü', 'Ø 80 cm · derinlik 3,5 cm'],
      ['Montaj', 'Gizli askı ve sabitleme seti dâhil'],
    ],
    varyantBaslik: 'Çerçeve',
    varyantlar: [
      { kod: 'ayna-pirinc', etiket: 'Pirinç Çerçeve', renk: '#c2a36b', fiyat: 14200, stok: 6 },
      { kod: 'ayna-mese', etiket: 'Koyu Meşe', renk: '#5a3a26', fiyat: 13400, stok: 4 },
    ],
    gorselTur: 'mirror',
  },
  {
    slug: 'seramik-kase',
    ad: 'Seramik Kâse',
    koleksiyon: 'objeler',
    altBaslik: 'Kahvaltı ve sunum için sırlı stoneware kâse',
    fiyat: 1850,
    vitrin: 0,
    yeni: 0,
    aciklama:
      'Sabahın ilk kâsesi. Ağız kenarı hafif düzensiz bırakılmış, içi kalaylı beyaz ya da toprak tonunda sırlanmıştır. Bulaşık makinesine ve mikrodalgaya dayanıklıdır; yıllarca her sabah aynı sıcaklıkla elinize gelir.',
    detaylar: [
      ['Malzeme', 'Stoneware, gıdaya uygun sır'],
      ['Ölçü', 'Ø 15 cm · yükseklik 7 cm · 450 ml'],
      ['Kullanım', 'Mikrodalga ve bulaşık makinesi uyumlu'],
      ['Not', '2’li ve 4’lü set olarak da temin edilir'],
    ],
    varyantBaslik: 'Sır',
    varyantlar: [
      { kod: 'kase-krem', etiket: 'Krem Sır', renk: '#efe7d8', fiyat: 1850, stok: 30 },
      { kod: 'kase-toprak', etiket: 'Toprak Sır', renk: '#a05a3a', fiyat: 1850, stok: 22 },
    ],
    gorselTur: 'bowl',
  },
  {
    slug: 'mumluk-ikiz',
    ad: 'Mumluk İkiz',
    koleksiyon: 'objeler',
    altBaslik: 'Farklı boylarda iki pirinç şamdan',
    fiyat: 2150,
    vitrin: 0,
    yeni: 0,
    aciklama:
      'Birbirinden bağımsız ama birlikte anlam kazanan iki şamdan. Biri 16, diğeri 24 santim. Yan yana konduğunda bir ritim, tek başlarına birer dinginlik taşırlar. Fırçalanmış pirinç, yıllar içinde kendine has bir patina kazanır.',
    detaylar: [
      ['Malzeme', 'Fırçalanmış pirinç'],
      ['Ölçü', 'Kısa: 16 cm · Uzun: 24 cm · taban Ø 8 cm'],
      ['Uyum', 'Standart 2,2 cm mum gövdesi'],
      ['Bakım', 'Yumuşak kuru bez; gerektiğinde pirinç parlatıcı'],
    ],
    varyantBaslik: 'Yüzey',
    varyantlar: [
      { kod: 'mumluk-sampanya', etiket: 'Şampanya', renk: '#cbb389', fiyat: 2150, stok: 18 },
      { kod: 'mumluk-kahve', etiket: 'Koyu Kahve', renk: '#3f2a1e', fiyat: 2350, stok: 12 },
    ],
    gorselTur: 'candleholder',
  },
];

export const URUN_SAYISI = URUNLER.length;

export function urunBul(slug) {
  return URUNLER.find((u) => u.slug === slug);
}

// Fiyat aralığı üst sınırları (katalog filtresi)
export const FIYAT_ARALIKLARI = [
  { kod: '0-5000', ad: '5.000 ₺ altı', min: 0, maks: 5000 },
  { kod: '5000-15000', ad: '5.000 – 15.000 ₺', min: 5000, maks: 15000 },
  { kod: '15000-40000', ad: '15.000 – 40.000 ₺', min: 15000, maks: 40000 },
  { kod: '40000+', ad: '40.000 ₺ üzeri', min: 40000, maks: Infinity },
];

export const SIRALAMA = [
  { kod: 'one-cikan', ad: 'Öne çıkanlar' },
  { kod: 'yeni', ad: 'Yeni gelenler' },
  { kod: 'fiyat-artan', ad: 'Fiyat: düşükten yükseğe' },
  { kod: 'fiyat-azalan', ad: 'Fiyat: yüksekten düşüğe' },
  { kod: 'ad', ad: 'İsme göre (A–Z)' },
];

export const TESLIMAT_SECENEKLERI = [
  { kod: 'standart', ad: 'Standart teslimat', aciklama: '3–5 iş günü · kapıya teslim', ucret: 149, esikUcretsiz: 15000 },
  { kod: 'ekspres', ad: 'Ekspres teslimat', aciklama: '1–2 iş günü · beyaz eldivenli ekip', ucret: 449, esikUcretsiz: null },
  { kod: 'magaza', ad: 'Mağazadan teslim', aciklama: 'Nişantaşı showroom · 1 iş günü içinde hazır', ucret: 0, esikUcretsiz: null },
];

export const SIPARIS_DURUMLARI = ['yeni', 'hazirlaniyor', 'kargoda', 'teslim', 'iptal'];
