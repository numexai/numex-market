# MIRA Studio — e-ticaret platformu

Premium mobilya, aydınlatma ve tasarım objeleri için tam çalışan bir mağaza: editoryal ana sayfa, katalog, ürün detayı, kalıcı sepet ve favoriler, adres + teslimat + sipariş özetli ödeme (checkout), sipariş oluşturma, yönetim paneli, sunucu taraflı doğrulama ve SEO uçları.

**Teknoloji:** Node.js 22.5+ (geliştirildiği sürüm: 24.18) + yerleşik `node:http` ve `node:sqlite`. **Sıfır npm bağımlılığı**, derleme adımı yok. Sayfalar sunucuda (SSR) HTML olarak üretilir; tarayıcı tarafı saf JS ile zenginleştirilir (`public/js/app.js`).

---

## Çalıştırma

```powershell
# proje kökünde
node server.js
```

Açılan adres: <http://127.0.0.1:3000>

- İlk açılışta `data/mira.db` yoksa otomatik oluşturulur ve 12 ürün / 27 varyant / koleksiyonlar tohumlanır.
- Geliştirme sırasında otomatik yeniden başlatma: `npm run dev` (`node --watch server.js`).
- Testler: `npm test` → `node --test "test/*.test.js"` (25 test).

### Ortam değişkenleri

| Değişken | Varsayılan | Açıklama |
| --- | --- | --- |
| `PORT` | `3000` | Dinlenen port |
| `HOST` | `127.0.0.1` | Dinlenen adres (`0.0.0.0` → ağa açık) |
| `MIRA_DB` | `data/mira.db` | SQLite dosyası yolu |
| `MIRA_ADMIN_PAROLA` | `mira-atolye` | Yönetim paneli parolası — **canlıya çıkmadan değiştirin** |
| `MIRA_ODEME_SAGLAYICI` | `test` | `test` (varsayılan), `iyzico` veya `stripe` |
| `MIRA_IYZICO_API_KEY`, `MIRA_IYZICO_SECRET` | — | iyzico adaptörü için (bkz. Ödeme) |
| `MIRA_STRIPE_SECRET_KEY` | — | Stripe adaptörü için (bkz. Ödeme) |

PowerShell'de örnek: `$env:MIRA_ADMIN_PAROLA='guclu-bir-parola'; node server.js`

### Yönetim paneli

<http://127.0.0.1:3000/yonetim> → varsayılan parola `mira-atolye` (ya da `MIRA_ADMIN_PAROLA`).
Panelde: sipariş listesi ve durum güncelleme (`alindi → hazirlaniyor → kargoda → teslim_edildi / iptal`), ciro ve sipariş sayıları, varyant stok durumu. Oturum çerezi HttpOnly + SameSite=Lax; çıkış `POST /yonetim/cikis`.

---

## Ödeme: test modu açıkça belirtilir

Bu kurulumda **gerçek tahsilat yapılmaz**. Varsayılan sağlayıcı `test`:

- Kart numarası Luhn, son kullanma tarihi ve CVV sunucuda doğrulanır; kart bilgisi **hiçbir yere kaydedilmez**.
- Sipariş `odeme_durumu = odendi_test`, `odeme_saglayici = test`, `TEST-MIRA-...` referansıyla kaydedilir; sipariş sayfasında "Test ödeme ile onaylandı — gerçek bir tahsilat yapılmadı" yazar.
- **Test kartları:**
  - `4242 4242 4242 4242` → onay
  - `4000 0000 0000 0002` → yetersiz bakiye (red, sipariş oluşmaz, stok düşmez)
  - `4000 0000 0000 0069` → son kullanma hatası (red)
  - `4000 0000 0000 0119` → işlem reddi (red)
  - Herhangi bir geçerli Luhn numarası + gelecekteki tarih + 3 haneli CVV onaylanır.

**Gerçek sağlayıcı:** `src/payment.js` içindeki `odemeAl()` tek arayüz noktasıdır. `MIRA_ODEME_SAGLAYICI=iyzico|stripe` seçilirse ortam değişkenleri yoksa `SAGLAYICI_YOK`, varsa `SAGLAYICI_ETKIN_DEGIL` döner — **sahte onay üretmez**. Canlıya çıkmak için adaptörde sağlayıcının API çağrısı ve webhook/3-D Secure akışı tamamlanmalıdır.

---

## Sayfalar ve API

| Yol | Ne yapar |
| --- | --- |
| `/` ve `/?koleksiyon=isik\|oturma\|objeler` | Koleksiyona göre değişen editoryal ana sayfa |
| `/katalog` | Arama (`q`), koleksiyon, fiyat aralığı (`0-5000`, `5000-15000`, `15000-40000`, `40000+`), stok, sıralama (`onerilen`, `yeni`, `fiyat-artan`, `fiyat-azalan`) |
| `/urun/:slug` | Galeri, varyant seçimi, stok durumu, benzer parçalar, JSON-LD Product |
| `/sepet` | Sepet sayfası (çerezle kalıcı) |
| `/odeme` | Adres + teslimat + sipariş özeti + kart formu (sunucu tarafı doğrulama; hata varsa 422 ile alan mesajları) |
| `/siparis/:kod?t=token` | Sipariş onay sayfası; token'sız erişilemez (yönetici hariç) |
| `/favoriler` | Favoriler |
| `/atolye` | Marka hikâyesi, SSS, satış koşulları |
| `/yonetim` | Yönetim paneli |

**API (JSON):** `GET/POST/PATCH/DELETE /api/sepet`, `GET /api/arama?q=`, `POST /api/favori`, `POST /api/abone`.
**SEO:** `/robots.txt`, `/sitemap.xml`, canonical, Open Graph, `application/ld+json` (Organization, Product, Breadcrumb).

**Güvenlik notları:** tüm form/JSON gövdeleri sunucuda doğrulanır; fiyat ve toplamlar istemciden kabul edilmez, veritabanından hesaplanır; yazma isteklerinde `Origin` kontrolü vardır; tüm çıktılar HTML kaçışından geçer; SQL'de yalnız parametreli sorgular; statik dosya sunumunda dizin dışına çıkma engellenir; yönetim girişinde hız sınırı vardır; stok düşümü ödeme onayından sonra tek transaction içinde yapılır.

---

## Dosya düzeni

```
server.js                  HTTP sunucusu girişi (PORT, HOST, MIRA_DB)
src/
  app.js                   Yönlendirme, sayfa/API işleyicileri, oturum, static, SEO uçları
  db.js                    node:sqlite şeması ve tohumlama (koleksiyon, ürün, varyant, sipariş, stok)
  data.js                  Ürün/ koleksiyon içeriği ve editoryal metinler
  validation.js            Adres, kart (Luhn), telefon, adet doğrulama
  payment.js               Ödeme sağlayıcı arayüzü: test / iyzico / stripe
  util.js                  Kaçış, para biçimi, çerez, rastgele değerler
  views/                   Sunucu taraflı HTML: layout, home, katalog, urun, sepet, odeme, siparis, favoriler, yonetim, bilesenler, icons
public/
  css/mira.css             Tasarım sistemi (krem/terracotta/koyu kahve/şampanya, akıcı animasyonlar, mobil)
  js/app.js                İstemci etkileşimi: çekmece, arama, filtre, galeri, varyant, favori, sepet
  fonts/                   Fraunces + Inter (woff2, SIL OFL, yerel)
  img/atolye/              Atölye'de üretilen gerçek ürün/koleksiyon fotoğrafları (JPG)
  img/urun/, img/koleksiyon/, img/*.svg   İlk sürümün prosedürel SVG çizimleri (yedek; sayfalar artık JPG kullanır)
tests/ (test/)
  akis.test.js             Uçtan uca: sayfalar, katalog filtre/sıralama, sepet, ödeme, sipariş, yönetim, bülten
  odeme.test.js            Luhn, tarih, adres, test kartları, sağlayıcı adaptörü birim testleri
scripts/
  gorselleri-hazirla.mjs   Atölye PNG → optimize JPG (ffmpeg), kaynakları assets/kaynak/atolye'ye taşır
  uret-gorseller.mjs       (ilk sürüm) prosedürel SVG üreticisi
  font-indir.mjs           Yazı tiplerini projeye indirir
assets/kaynak/atolye/      Atölye'nin ham PNG kaynakları (siteye servis edilmez)
data/mira.db               SQLite veritabanı (ilk çalıştırmada oluşur)
```

---

## Görseller

Ürün, koleksiyon ve hero fotoğrafları **Numex atölyesi** ile üretilmiş gerçekçi görsellerdir (her ürün için 3 açı: sahne, detay, akşam ışığı). Akış:

1. Atölye görselleri `public/img/atolye/*.png` olarak indirir.
2. `node scripts/gorselleri-hazirla.mjs` → ffmpeg ile 1200 px (hero: 1600 px) JPG'ye çevirir, PNG kaynakları `assets/kaynak/atolye/` altına taşır. Bu klasörde PNG kalmadıysa betik "0 dönüştürüldü" der ve zararsızdır.

Yeni bir ürün görseli eklemek için: `public/img/atolye/<urun-slug>-1.jpg`, `-2.jpg`, `-3.jpg` adlarıyla koymak yeterlidir (kartlar `-1` ve hover `-3`'ü, galeri üçünü kullanır). Koleksiyonlar `koleksiyon-<isik|oturma|objeler>.jpg`, hero'lar `hero-<genel|isik|oturma|objeler>.jpg`.

> **Veritabanını sıfırlama:** görsel yolları değiştikten sonra eski sepet/sipariş anlık görüntüleri eski yolu taşıyabilir. Temiz kurulum için `data/mira.db` dosyasını silip `node server.js` çalıştırmak yeterlidir.

---

## Tasarım ilkeleri

- Lüks bir tasarım dergisi ile modern alışverişin birleşimi: büyük Fraunces serif başlıklar, Inter arayüz yazısı, editoryal numaralı bölümler, bol boşluk.
- Palet: krem `#f5efe6` zemin, terracotta `#b65c38`, koyu kahve `#2a1c15`, şampanya `#c8a97e`.
- İçerik ekranı kaplar (`--kenar` yalnız boşluk verir, genişlik kilit yoktur); 1640 px üzerinde ürün ızgarası 4 sütuna çıkar.
- Mikro animasyonlar: ortaya çıkma, hover görsel değişimi, sepet zıplaması, çekmece geçişleri — `prefers-reduced-motion`'a saygılı.
- Erişilebilirlik: "İçeriğe atla", ARIA etiketleri, klavye odağı, Esc ile katman kapatma, açık renk kontrastı.

## Açık kalanlar / sonraki adımlar

- Gerçek ödeme sağlayıcısı çağrıları (3-D Secure / webhook) adaptörde tamamlanmalı; şu an bilinçli olarak test modu.
- Yönetim panelinde ürün/varyant CRUD'u yok (stok ve durum güncelleme var); katalog `src/data.js` + tohumlamadan gelir.
- E-posta gönderimi (sipariş onayı, şifre sıfırlama) bağlı değildir.
- İade/kargo entegrasyonu ve gerçek kargo takip numarası yoktur.

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/e-ticaret-sitesi) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/e-ticaret-sitesi)

**Kategori:** Web / OS · Numex AI tarafından otonom üretildi ve test edildi.

- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/e-ticaret-sitesi) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/e-ticaret-sitesi) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `web işletim sistemi` · `web masaüstü` · `web os` · `web desktop` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
