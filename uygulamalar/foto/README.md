# Panorama Foto

İkinci el fotoğraf makinesi alım–satımı için tek sayfalık tanıtım/vitrin sitesi.
Saf HTML + CSS + JavaScript; derleme adımı, paket yöneticisi veya çatı (framework) yok.

## Nasıl açılır

Klasörde herhangi bir statik sunucu yeterli:

```
python -m http.server 4173
```

Sonra tarayıcıda `http://127.0.0.1:4173` adresini açın. Dosyayı doğrudan `index.html`
olarak çift tıklayıp açmak da çalışır (istisna: WhatsApp yönlendirmesinin bazı tarayıcılarda
`file://` altında engellenmesi).

## Dosya düzeni

- `index.html` — tüm içerik: başlık/menü, üst bölüm, vitrin kartları, "Neden Panorama",
  "Makinenizi bize satın", mağaza/adres + harita, iletişim formu, alt bilgi. Sayfa başındaki
  `<svg><symbol>` bloğu yalnız marka ikonunu (`#mark-aperture`) taşır; ürün görselleri
  `assets/img/` altındaki gerçek fotoğraflardır. `<head>` içindeki JSON-LD bloğu mağazanın
  adres/telefon/çalışma saati bilgisini arama motorlarına verir.
- `assets/img/` — sitedeki fotoğraflar ve lisans künyeleri (`KAYNAKLAR.md`).
- `styles.css` — renk paleti (`:root` değişkenleri), bölüm stilleri, kart ızgarası ve
  mobil kırılımlar (1040 / 860 / 640 px).
- `script.js` — mobil menü, vitrin filtresi (`data-filter` / `data-cat` eşleşmesi),
  iletişim formunun WhatsApp'a yönlendirmesi, kaydırdıkça beliren bölümler ve menüde
  bulunulan bölümün işaretlenmesi.
- `sitemap.xml`, `robots.txt` — arama motorları için site haritası ve tarama izni.
  **Yayına alınca alan adı değişirse ikisindeki adres de güncellenmeli.**

## Görünüm

- Yazı tipleri Google Fonts'tan gelir: başlıklar `Playfair Display`, gövde `Inter`
  (`index.html` içindeki `<link rel="preconnect">` + `fonts.googleapis.com` satırları).
  İnternet yoksa sistem yazı tiplerine düşer (`styles.css` içindeki `--font-display`
  ve `--font-body` yığınları), sayfa bozulmaz.
- Bölümler, kartlar ve harita kaydırınca yumuşak biçimde belirir (`script.js` içindeki
  `IntersectionObserver`); `prefers-reduced-motion` açıksa animasyon kapanır.
- Vitrin kartlarının üst çizgisi kategoriye göre renk değiştirir
  (`.card[data-cat~="..."] { --accent: ... }`).

## Nasıl değiştirilir

- **Telefon / WhatsApp / adres:** sitede gerçek bilgiler var — cep `0541 957 56 64`
  (WhatsApp), sabit hat `0216 311 53 58`, adres `Fatih Mahallesi, Ceylan Caddesi No: 10,
  Sancaktepe / İstanbul`. Değiştirmek için `index.html` içinde şu desenleri topluca değiştirin:
  `905419575664` (wa.me bağlantıları ve `script.js` içindeki `TELEFON_UA`), `+905419575664`
  (tel: bağlantısı), `0541 957 56 64` (görünen numara), `+902163115358` / `0216 311 53 58`
  (sabit hat). Sayfa `<head>` içindeki JSON-LD bloğu ile harita `iframe` adresi de aynı
  adresi taşır; üçü birlikte güncellenmeli.
- **Çalışma saatleri:** `#magaza` bölümündeki `.store-hours` listesi ve `<head>` içindeki
  JSON-LD `openingHoursSpecification`.
- **Fiyat, model, durum:** `index.html` içindeki `.card` blokları; `h3` model, `.price` fiyat,
  `.card-state` durum etiketi, `.card-note` ayrıntı satırı.
- **Kart görseli:** `.card-art` içindeki `<img src="assets/img/...">` yolunu değiştirin.
  Kart görselleri 3:2 oranında kırpılır (`object-fit: cover`).
- **Filtreler:** her kartın `data-cat` değeri boşlukla ayrılmış etiketler içerir;
  filtre düğmelerindeki `data-filter` değeriyle eşleşir. Yeni kategori eklerken iki tarafı da yazın.
- **Renkler:** `styles.css` başındaki `--cream`, `--ink`, `--amber`, `--coral`, `--teal`
  değişkenleri tüm sayfayı çevirir.
- **Harita:** `#magaza` içindeki `.store-map iframe` adresi Google'ın `output=embed`
  biçimini kullanır; adres metni değişirse bu adres de değişmeli.

## Fotoğraflar

Sitede açık lisanslı gerçek fotoğraflar kullanılır (`assets/img/`). Kaynak, yazar ve lisans
bilgisi `assets/img/KAYNAKLAR.md` dosyasındadır; alt bilgide kısa kredi satırı vardır.
Fotoğraflar temsilîdir: ilanlardaki makinelerin gerçek fotoğrafı değildir.

Kendi fotoğraflarınızı koymak için: görselleri `assets/img/` içine atın, `index.html` içinde
ilgili `<img src="...">` yolunu ve `alt` metnini değiştirin. Kart görselleri 3:2 oranında
kırpılır (`object-fit: cover`), üst bölüm ana fotoğrafı da 3:2'dir.

## Açık kalanlar

- Formun arkasında gerçek bir gönderim yok: doğrulama yapılır, ardından mesaj metni
  WhatsApp'a hazır şekilde açılır. E-posta/sunucu gönderimi istenirse bir uç nokta eklenmeli.
- "1.240+ mutlu fotoğrafçı", "%92 aynı gün teklif" gibi sayaçlar ve ilan fiyatları örnektir.
- İlanlardaki makinelerin gerçek ürün fotoğrafları henüz yok (temsilî fotoğraflar kullanılıyor).
- Harita, adresi Google üzerinden çözer: "Ceylan Cd. No:10" sonucu **Atatürk Mahallesi**
  olarak dönüyor, sayfada yazan mahalle ise Fatih Mahallesi. Adres teyit edilince harita
  sorgusu ve JSON-LD birlikte düzeltilmeli.
- `sitemap.xml` ve `robots.txt` içindeki alan adı (`panoramafoto.com.tr`) henüz alınmadı;
  gerçek alan adı belirlenince güncellenmeli.
- Yerel aramanın ("Sancaktepe'de ikinci el fotoğraf makinesi") işe yaraması için sitenin
  gerçek bir alan adında yayında olması ve Google İşletme Profili'nin açılması gerekir;
  dosya tarafındaki hazırlık (başlık, açıklama, JSON-LD, sitemap, robots) tamam.

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/foto) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/foto)

**Kategori:** Diğer · Numex AI tarafından otonom üretildi ve test edildi.

- ▶️ [Canlı demo](https://dene.numexai.com.tr/foto/)
- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/foto) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/foto) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `web sitesi şablonu` · `tanıtım sayfası` · `landing page` · `template` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
