// Ürün verisi, kategori listesi ve saf (DOM'suz) yardımcı fonksiyonlar.
// Testler bu dosyayı doğrudan içe aktarır; tarayıcıda app.js kullanır.

export const KATEGORILER = ["Defter & Ajanda", "Kalem", "Boya", "Çanta", "Ofis"];

export const URUNLER = [
  {
    id: "deri-defter",
    ad: "Deri Kaplı Defter",
    kategori: "Defter & Ajanda",
    fiyat: 349,
    gorsel: "assets/img/defter.png",
    etiket: "Çok satan",
    kisa: "El dikimi sırt, yumuşak deri kapak ve ipek ayraç.",
    aciklama:
      "Toskana'da tabaklanmış yumuşak deri kapağı, elle dikilmiş sırtı ve ipek ayracıyla her gün açmak isteyeceğiniz bir defter. 100 g krem kâğıdı dolma kalem mürekkebini arkaya geçirmez.",
    ozellikler: ["A5 boyut · 192 sayfa", "100 g/m² krem kâğıt", "Noktalı (dot grid) iç sayfa", "Manyetik toka ve ipek ayraç"],
  },
  {
    id: "dolmakalem",
    ad: "Mürekkep Dolma Kalem",
    kategori: "Kalem",
    fiyat: 489,
    gorsel: "assets/img/dolmakalem.png",
    etiket: "Yeni",
    kisa: "Lacivert gövde, altın uç, pirinç klips. Kutusuyla.",
    aciklama:
      "Geleneksel pistonlu dolumu ve elde dengelenmiş ağırlığıyla uzun yazıya uygun bir dolma kalem. Kutudan çıktığı anda yazmaya hazır, hediye kutusu ve bir şişe lacivert mürekkeple gelir.",
    ozellikler: ["İnce uç (0,5 mm)", "Pistonlu dolum, 1 şişe mürekkep dahil", "Lacivert reçine gövde, altın kaplama klips", "Hediye kutusunda"],
  },
  {
    id: "suluboya",
    ad: "12 Renk Suluboya Paleti",
    kategori: "Boya",
    fiyat: 259,
    gorsel: "assets/img/suluboya.png",
    kisa: "Metal kutu içinde 12 pan renk ve su hazneli fırça.",
    aciklama:
      "Çantada taşınacak kadar ince, masaya açıldığında iki karıştırma gözüyle gelen metal suluboya paleti. Renkler yüksek pigmentli; kuruduktan sonra tekrar suyla açılır.",
    ozellikler: ["12 yüksek pigmentli pan renk", "Su hazneli seyahat fırçası dahil", "Manyetik kapaklı metal kutu", "Parmakla katlanan palet"],
  },
  {
    id: "renkli-kalemler",
    ad: "Renkli Kalem Seti (12'li)",
    kategori: "Kalem",
    fiyat: 129,
    gorsel: "assets/img/kalemset.png",
    kisa: "Yumuşak uçlu, sedir gövdeli 12 renk; kraft kutu içinde.",
    aciklama:
      "Kolay açılan sedir gövdesi ve yumuşak uçlu boyasıyla çizimden not almaya her işe yarayan 12 kalem. Renkler birbirine yakın tonlarda seçildi; gölgelendirme kolaylaşır.",
    ozellikler: ["12 renk, koyu ton ağırlıklı palet", "Kırılmaya dayanıklı yumuşak uç", "Sertifikalı sedir gövde", "Kraft kutu"],
  },
  {
    id: "kanvas-canta",
    ad: "Kanvas Sırt Çantası",
    kategori: "Çanta",
    fiyat: 749,
    gorsel: "assets/img/canta.png",
    kisa: "Hardal sarısı kanvas, deri detaylı; 15 inç laptop bölmesi.",
    aciklama:
      "Okul ve atölye arasında mekik dokuyanlar için ağır dokuma kanvas sırt çantası. Su itici kumaş, deri fermuar başlıkları ve iç astarda ayrı laptop bölmesi bulunur.",
    ozellikler: ["20 litre hacim", "15 inç laptop bölmesi", "Su itici ağır kanvas", "Ayarlanabilir deri askılar"],
  },
  {
    id: "pirinc-makas",
    ad: "Pirinç Makas & Tahta Cetvel",
    kategori: "Ofis",
    fiyat: 189,
    gorsel: "assets/img/makas.png",
    kisa: "Pirinç saplı makas ve 20 cm kayın cetvel ikilisi.",
    aciklama:
      "Masanın en çok uzanılan ikilisi: elde ağırlığı hissedilen pirinç saplı makas ve çift taraflı çentikli kayın cetvel. Makas, kâğıdı ve ince kartonu tek hamlede keser.",
    ozellikler: ["Pirinç saplı, paslanmaz çelik ağız", "19 cm makas", "20 cm kayın cetvel", "Kâğıt ve ince karton için"],
  },
  {
    id: "masa-hesap",
    ad: "Masa Hesabı Makinesi",
    kategori: "Ofis",
    fiyat: 219,
    gorsel: "assets/img/hesapmakinesi.png",
    kisa: "Sessiz tuşlu, büyük ekranlı; kâğıt rulosuz masa hesabı.",
    aciklama:
      "Derli toplu masalar için: sessiz ve yuvarlak tuşları, güneş piliyle 10 yıl çalışan büyük ekranı var. Ahşap masanın üstünde sırıtmadan durur.",
    ozellikler: ["12 haneli geniş ekran", "Sessiz yuvarlak tuşlar", "Güneş pili + yedek pille çalışır", "Mat antrasit gövde"],
  },
  {
    id: "ahsap-duzenleyici",
    ad: "Ahşap Masa Düzenleyici",
    kategori: "Ofis",
    fiyat: 319,
    gorsel: "assets/img/duzenleyici.png",
    etiket: "Çok satan",
    kisa: "Dört gözlü meşe düzenleyici: kalem, makas, not kâğıdı.",
    aciklama:
      "Kaleminizi, makasınızı ve not kâğıtlarınızı tek yerde toplayan dört gözlü meşe düzenleyici. Dış yüzeyi doğal yağla korunmuş; zamanla parlar.",
    ozellikler: ["Dört gözlü, kademeli tasarım", "Fırın kurusu meşe, yağlı finiş", "16 × 12 × 10 cm", "Kâğıt kaplamalı kutuda"],
  },
  {
    id: "yapismali-not",
    ad: "Yapışkan Not Kâğıdı",
    kategori: "Ofis",
    fiyat: 59,
    gorsel: "assets/img/notkagidi.png",
    kisa: "Krem, adaçayı ve kiremit tonlarında üç bloklu set.",
    aciklama:
      "Her yüz yaprağına not düşülesi üç blok: krem, adaçayı yeşili ve kiremit. Güçlü yapıştırıcı yüzeyi istediğiniz an yeniden yapıştırmaya izin verir.",
    ozellikler: ["3 blok × 100 yaprak", "76 × 76 mm kare boyut", "Güçlü, iz bırakmayan yapışkan", "Yeniden yapıştırılabilir"],
  },
];

const TL_BICIM = new Intl.NumberFormat("tr-TR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 349 -> "349,00 ₺" */
export function paraYaz(fiyat) {
  return `${TL_BICIM.format(fiyat)} ₺`;
}

/** Kategori + arama metnine göre ürünleri süzer. */
export function urunleriSuz(urunler, { kategori = "Tümü", arama = "" } = {}) {
  const q = arama.trim().toLocaleLowerCase("tr-TR");
  return urunler.filter((u) => {
    if (kategori && kategori !== "Tümü" && u.kategori !== kategori) return false;
    if (!q) return true;
    const hedef = `${u.ad} ${u.kategori} ${u.kisa}`.toLocaleLowerCase("tr-TR");
    return q.split(/\s+/).every((kelime) => hedef.includes(kelime));
  });
}

/** Sepet kalemlerinden ({ id, adet }[]) adet ve tutar hesaplar; bilinmeyen id yok sayılır. */
export function sepetHesabi(kalemler, urunler) {
  const harita = new Map(urunler.map((u) => [u.id, u]));
  let adet = 0;
  let tutar = 0;
  for (const k of kalemler) {
    const urun = harita.get(k.id);
    if (!urun || k.adet <= 0) continue;
    adet += k.adet;
    tutar += urun.fiyat * k.adet;
  }
  return { adet, tutar };
}
