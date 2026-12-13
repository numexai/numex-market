# Mahalle Fırını — Sıcak Tezgâh

Tek sayfalık fırın sitesi: vitrin fotoğrafı üzerinde buhar efekti, kategoriye göre süzülen ürün tezgâhı, kalıcı sepet, Türkiye biçiminde telefon doğrulayan sipariş formu ve saate göre kendini güncelleyen açık/kapalı bilgisi.

Bağımlılık yok: saf HTML + CSS + JavaScript. Derleme adımı yok.

## Nasıl açılır

Yerel sunucu ile (önerilen — `file://` yerine):

```powershell
python -m http.server 4173
```

Sonra tarayıcıda `http://127.0.0.1:4174` (ya da seçtiğin port) adresini aç. `index.html` dosyasına çift tıklamak da çalışır, ancak `localStorage` bazı tarayıcılarda `file://` altında kısıtlıdır; sepet kalıcılığını test etmek için sunucu kullan.

## Dosya düzeni

```
index.html    Sayfa iskeleti: üst çubuk, vitrin, ürünler, sipariş, sepet çekmecesi
style.css     Tüm görünüm, mobil kırılımlar (860px ve 560px), reduced-motion
app.js        Ürün verisi, sepet, çalışma saati, form doğrulama, buhar canvas'ı
assets/firin.png  Kullanıcının verdiği tezgâh fotoğrafı (vitrin görseli)
```

## Nereden değiştirilir

- **Ürünler / fiyatlar / stok durumu** — `app.js` içindeki `URUNLER` dizisi. `durum: 'var'` "Bugün çıktı", `durum: 'yok'` "Tükendi" üretir; tükenen ürünün düğmesi pasiftir ve sepete eklenmez.
- **Kategoriler** — `KATEGORILER` dizisi; `id` alanları ürünlerdeki `kategori` değerleriyle eşleşmeli.
- **Çalışma saatleri** — `CALISMA` nesnesi (0 = Pazar … 6 = Cumartesi, dakika cinsinden `acilis` / `kapanis`). Açık/kapalı metni, sonraki açılış saati ve formdaki teslim saatleri buradan üretilir.
- **Teslim saati aralığı** — `teslimSlotlari()`: bugün için 15, yarın için 30 dakikalık adımlar; en az 4 seçenek kalmazsa yarına geçer.
- **Buhar efekti** — `buharBaslat()` içindeki `KAYNAKLAR` dizisi fotoğraf üzerindeki çıkış noktalarını (0–1 arası görsel koordinatı) belirler. Fotoğrafın kadrajı değişirse (`object-position`) bu noktaları da kaydırmak gerekir; `haritaHesapla()` object-fit: cover eşlemesini yapar.
- **Marka rengi / tipografi** — `style.css` başındaki `:root` değişkenleri.
- **Sipariş numarası biçimi** — `siparisiGonder()` içindeki `kod` satırı.

## Görsel mi, kod mu?

- Vitrin fotoğrafı: **kullanıcının verdiği fotoğraf** (`assets/firin.png`), kırpma/karartma dışında değiştirilmedi.
- Buhar: **kodla çizilir** — `<canvas>` üzerinde, fotoğrafın kendi koordinatlarına eşlenmiş sıcak renkli, dikey uzatılmış radyal gradyanlar; `mix-blend-mode: screen` ile fotoğrafın ışığına karışır. Hazır duman görseli kullanılmadı.
- Tüm yazılar, düğmeler, ürün kartları, sepet ve form: HTML/CSS/JS.

## Notlar

- Sepet `localStorage` anahtarı `mahalle-firin-sepet-v1` altında tutulur; sayfa yenilense de korunur.
- Telefon doğrulaması: boşluk/parantez temizlenir, `+90` ve baştaki `0` atılır, kalan 10 hane `5` ile başlamalıdır. Hatalar Türkçe ve alan altında gösterilir.
- Buhar, `prefers-reduced-motion: reduce` tercihinde yavaşlar; sekme arkaplandayken çizim durur.
- Ölçüm kancaları: `window.__firin` (saat/sepet/telefon yardımcıları) ve `window.__buhar` (buhar parçacık sayısı ve hareket özeti).
- Açık kalan: sipariş gerçek bir sunucuya gönderilmiyor; onay ekranı tarayıcı içinde üretiliyor. Ödeme/teslimat entegrasyonu yok.

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/mahalle-firini-2) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/mahalle-firini-2)

**Kategori:** Diğer · Numex AI tarafından otonom üretildi ve test edildi.

- ▶️ [Canlı demo](https://dene.numexai.com.tr/mahalle-firini-2/)
- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/mahalle-firini-2) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/mahalle-firini-2) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `web sitesi şablonu` · `tanıtım sayfası` · `landing page` · `template` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
