# Ceviz Mobilya — Taksitli Satış Defteri

Mobilya mağazası için taksitli satış, tahsilat ve alacak takibi. Tarayıcıda çalışan tek sayfalık bir uygulamadır; sunucu ya da veritabanı kurulumu gerektirmez.

## Nasıl açılır

**Yol 1 (önerilen):** Proje klasöründe terminal açıp:

```
npm start
```

Sonra tarayıcıda `http://localhost:5173` adresini açın. Kapatmak için terminalde Ctrl+C.

**Yol 2:** `index.html` dosyasına çift tıklayın (çevrimdışı da açılır).

> İki yol farklı tarayıcı deposu kullanır. Kayıtlarınızın aynı yerde kalması için hep aynı yolu kullanın; taşımak için Ayarlar → "Yedeği indir" / "Yedekten geri yükle".

İlk açılışta mağaza bilgileri ve **patron şifresi** (4–8 hane) istenir. Şifre belirleyen kişi patron modunda başlar.

## Ne yapar

- **Yeni Satış:** müşteri adı/telefonu, ürün, satış fiyatı, peşinat, taksit sayısı, ilk taksit tarihi ve ödeme sıklığı (aylık / haftalık / iki haftada bir). Kalan tutar taksitlere bölünür; kuruş artığı son taksite eklenir. Ay sonu taşması düzeltilir (31 Ocak → 28 Şubat). Kaydetmeden önce plan önizlenir.
- **Satışlar:** arama (müşteri, telefon, ürün) ve süzgeç (Hepsi / Açık / Gecikmiş / Kapandı / İade). Satıra tıklayınca hesap kartı açılır.
- **Hesap kartı:** taksit planı (ödendi / kısmi / gecikmiş / bekliyor), alınan ödemeler, tahsilat formu.
  - **Eksik ödeme:** tutar kadar en eski taksitten düşülür, taksit "kısmi" kalır.
  - **Toplu ödeme:** birkaç taksiti birden kapatır; borç bitince satış "Kapandı" olur.
  - **Erken kapanış:** kalan borç kartın üstünde yazar; "Kalanı kapat — X TL" düğmesi tutarı doldurur.
  - **Fazla ödeme** kabul edilmez, kalan tutar söylenir.
  - **Ürün iadesi:** kalan borç silinir, o güne kadar alınan para "iade tutarı" olarak kaydedilir; satış "İade" olur ve alacaklardan çıkar.
  - Yanlış girilen ödeme "Sil" ile geri alınabilir (iade edilmiş satış hariç).
- **Gecikmeler:** vadesi geçmiş taksitler, gecikme günü ve kalan tutarla; en çok geciken üstte. Patron için toplam gecikmiş tutar da görünür.
- **Ödeme planı yazdır:** hesap kartındaki "Ödeme planını yazdır" A4 çıktı üretir: mağaza başlığı (ad, telefon, adres), vitrin görseli, müşteri/ürün bilgisi, taksit tablosu (no, vade, tutar, ödenen, durum), kalan borç, notlar ve imza alanları. Tarayıcının yazdırma penceresinden kâğıda ya da PDF'e alınır.
- **Ay Sonu (patron):** seçili ay için bu ay tahsilat, iade, net tahsilat, ay sonu toplam alacak, ay sonu günü geçmiş tutar, yeni satışlar; o ayın ödemeleri, iadeleri ve ay sonunda açık hesapların dökümü.
- **Özet (patron):** toplam alacak, günü geçmiş, bu ay tahsilat, açık satış sayısı, günü geçen taksitler ve son tahsilatlar.

## Roller (patron / tezgâhtar)

- **Tezgâhtar modu** (varsayılan): Yeni Satış, Satışlar, Gecikmeler. Satış yapar, tahsilat işler, müşteri hesabını görür. Toplamlar, Özet, Ay Sonu ve Ayarlar görünmez.
- **Patron modu:** sol alttaki "Patron girişi" ile şifre girilerek açılır; "Tezgâhtar moduna geç" ile kapanır. Sayfa yenilenince giriş sıfırlanır, şifre yeniden istenir.
- Şifre yalnızca bu bilgisayarda toplamları gizlemek içindir (kriptografik olarak güçlü bir kimlik doğrulama değildir). Ayarlar → "Patron şifresi"nden değiştirilir.

## Kayıtların saklanması

- Bütün kayıtlar bu bilgisayarın tarayıcısında (`localStorage`, anahtar `ceviz-mobilya-v1`) tutulur; bilgisayar kapansa da silinmez, sayfa yenilenince aynen gelir.
- **Tarayıcının "site verilerini temizle" işlemi ya da tarayıcı değiştirmek kayıtları silebilir.** Bu yüzden Ayarlar → **"Yedeği indir (.json)"** ile düzenli yedek alın; **"Yedekten geri yükle"** mevcut kayıtların yerine yedeği koyar.
- Ayarlar → "Bütün kayıtları sil" satış/müşteri/ödeme kayıtlarını siler (onay için `SİL` yazılır); mağaza bilgileri ve şifre kalır.

## Dosya düzeni

| Dosya | İş |
|---|---|
| `index.html` | Sayfa iskeleti (yan menü, ana alan, modal, yazdırma alanı) |
| `style.css` | Tema değişkenleri (`:root`), bileşen stilleri, yazdırma (`@media print`) kuralları |
| `core.js` | Hesap çekirdeği (tarayıcı: `window.CevizCore`, Node: `module.exports`): taksit planı, tahsilat dağıtımı, gecikme, iade, erken kapanış, ay özeti; para kuruş cinsinden tam sayı |
| `app.js` | Arayüz: sayfalar, hesap kartı modalı, ödeme planı çıktısı, roller, kayıt/yedek |
| `sunucu.js` | Yerel statik sunucu (`http://localhost:5173`); yalnız uygulama dosyalarını ve `assets/` sunar |
| `assets/atolye/vitrin.png` | Özet sayfası ve ödeme planı başlığındaki mağaza görseli (yazısız, ceviz masa/konsol) |
| `test/core.test.js` | Çekirdek testleri (`node --test`) |
| `package.json` | `npm test`, `npm start` komutları; `type: commonjs` |

## Değiştirmek

- **Renk/yazı tipi:** `style.css` başındaki `:root` değişkenleri (`--accent`, `--bg`, `--font-head` …).
- **Hesap kuralı:** `core.js`; değişiklikten sonra `npm test` çalıştırın (17 test: taksit bölme, ay sonu, kısmi/toplu ödeme, fazla ödeme reddi, erken kapanış, gecikme, iade, ay özeti, para çevirme).
- **Mağaza adı/telefon/adres:** uygulamada Ayarlar → Mağaza bilgileri (ödeme planı çıktısında görünür).

## Açık kalanlar / sınırlar

- Kullanıcı hesabı, çoklu cihaz senkronu ve uzak yedek yoktur; kayıtlar tek bilgisayarda kalır.
- Patron şifresi unutulursa mevcut kayıtlar silinmeden sıfırlanamaz (yedek alıp Ayarlar'dan sıfırlama gerekir).
- Arayüz masaüstü için düzenlendi; dar ekranlar için temel uyarlama var ama telefon için ayrıca elden geçirilmedi.
- Erken kapanışta iskonto/faiz hesabı yoktur; kalan tutar aynen gösterilir.

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/ceviz-mobilya) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/ceviz-mobilya)

**Kategori:** Web / OS · Numex AI tarafından otonom üretildi ve test edildi.

- ▶️ [Canlı demo](https://dene.numexai.com.tr/ceviz-mobilya/)
- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/ceviz-mobilya) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/ceviz-mobilya) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `web işletim sistemi` · `web masaüstü` · `web os` · `web desktop` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
