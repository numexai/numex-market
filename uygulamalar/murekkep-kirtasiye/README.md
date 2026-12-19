# Mürekkep Kırtasiye — vitrin sitesi

Statik (derleme adımı olmayan) bir kırtasiye vitrin sitesi: 9 ürün, kategori filtreleri, arama, ürün detay penceresi ve sepet çekmecesi (tarayıcı `localStorage`'ında kalıcı). Ürün ve kapak fotoğraflarının tamamı **Numex atölyesinde** üretildi. Masaüstü, tablet ve telefon için uyumludur.

## Nasıl açılır / çalıştırılır

ES modülleri (`<script type="module">`) kullanıldığı için sayfa `file://` ile değil, basit bir HTTP sunucusuyla açılmalıdır:

```powershell
python -m http.server 5173
# ya da
npx serve -l 5173 .
```

Sonra tarayıcıda: <http://127.0.0.1:5173>

Testler (Node 18+):

```powershell
npm test        # = node --test tests/site.test.mjs
```

## Dosya düzeni

```
index.html            Sayfa iskeleti: üst çubuk, kapak, ürün bölümü, hakkımızda, alt bilgi,
                      sepet çekmecesi ve ürün penceresi markup'ı
css/style.css         Tüm tema: renkler, yazı tipleri, köşeler, boşluklar :root değişkenlerinde;
                      dosya sonunda mobil uyum @media blokları
js/products.js        Ürün verisi (URUNLER), KATEGORILER ve saf fonksiyonlar:
                      paraYaz, urunleriSuz, sepetHesabi  (DOM'a dokunmaz, testler burayı içe aktarır)
js/app.js             Arayüz: ürün kartlarını çizer, filtre/arama, sepet (localStorage),
                      ürün detay penceresi, Esc/overlay ile kapatma
assets/img/           Atölyede üretilen fotoğraflar: kapak.png + 9 ürün görseli (900×1100)
tests/site.test.mjs   node --test ile 9 test: veri bütünlüğü, fotoğrafların varlığı,
                      para biçimi, filtre, arama, sepet hesabı, HTML/CSS bağlantıları,
                      mobil kırılım noktaları ve 44px dokunma hedefleri
teslim/               Ölçüm ekran görüntüleri: masaüstü (urunler, sepet, urun-penceresi,
                      masaustu-kapak), tablet (tablet-urunler), telefon (mobil-kapak,
                      mobil-urunler, mobil-pencere, mobil-sepet, mobil-alt)
package.json          "type": "module" ve test betiği
```

## Nasıl değiştirilir

- **Ürün eklemek/çıkarmak:** `js/products.js` içindeki `URUNLER` dizisine yeni nesne ekleyin (`id` benzersiz olmalı, `kategori` `KATEGORILER` içinden biri olmalı, `gorsel` yolundaki dosya diskte bulunmalı). Kategori yeni ise `KATEGORILER`'e ekleyin **ve** `index.html` içindeki `#kategoriler` çiplerine bir `<button class="cip" data-kategori="…">` satırı ekleyin.
- **Tema (renk, yazı tipi, köşe, boşluk):** yalnız `css/style.css` başındaki `:root` değişkenlerini düzenleyin (`--kagit`, `--murekkep`, `--vurgu`, `--baslik-font` …).
- **Yeni fotoğraf üretmek:** atölyeye `{ tur: "gorsel", istem: "<İngilizce tarif>", en: 900, boy: 1100, cikti: "assets/img/<ad>.png" }` verin; ürün kartları 4:4.3 oranında kırpar, sade açık gri zeminli 3/4 çekimler en iyi görünür.
- **Sepet:** anahtar `murekkep-sepet-v1`; kalemler `{ id, adet }[]` biçiminde tutulur. Siparişi tamamla düğmesi demo olduğu için yalnız bilgilendirme mesajı gösterir (ödeme/sunucu yok).
- **Mobil uyum:** `css/style.css` sonundaki `@media` blokları. 1024 px altında ürün ızgarası 2 sütun, 640 px altında tek sütun. Telefonda başlık 3 satıra açılır (marka + Sepet / menü / tam genişlik arama) ve sabitlik kapanır; kapak yazısı krem zeminin üstüne, fotoğraf altına tam genişlikte iner; kategori çipleri yatay kayar; ürün penceresi tek sütun (fotoğraf üstte) olur; sepet çekmecesi ekranın %94'ünü kaplar; düğmeler en az 44 px dokunma hedefidir. Tablet ara ölçüsü 768×1024, telefon ölçüsü 390×844.

## Bilinen sınırlar / açık kalanlar

- Sipariş, ödeme ve iletişim formu yok; site bir vitrindir. "Siparişi tamamla" yalnızca bilgilendirme gösterir.
- Masaüstünde içerik 1180 px'e ortalanır (3 sütun); tablet ve telefonda kırılım noktalarıyla 2 ve 1 sütuna iner. Yatay menü telefonda ayrı bir satırda yatay kaydırılır.
- İletişim bilgileri (adres, telefon, e-posta) örnek/temsilîdir.
- Yazı tipleri sistem fontlarından gelir (başlık: Georgia, gövde: Segoe UI / system-ui); dış CDN bağımlılığı yoktur.

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/murekkep-kirtasiye) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/murekkep-kirtasiye)

**Kategori:** Web / OS · Numex AI tarafından otonom üretildi ve test edildi.

- ▶️ [Canlı demo](https://dene.numexai.com.tr/murekkep-kirtasiye/)
- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/murekkep-kirtasiye) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/murekkep-kirtasiye) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `web işletim sistemi` · `web masaüstü` · `web os` · `web desktop` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
