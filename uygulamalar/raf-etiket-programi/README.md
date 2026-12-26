# Raf Etiketi — mahalle marketi için raf etiketi programı

Windows'ta internet olmadan çalışan, tek klasörlük bir program. Ürünün adını, fiyatını, gramajını ve barkodunu girersin; program raf etiketini hazırlar, kilo fiyatını kendisi hesaplar, fiyatı değişen ürünleri ayrı listede gösterir ve seçtiğin etiketleri A4 kâğıda dizip yazdırır.

## İnternette yayın (indirme sayfası)

- **Canlı adres: https://raf-etiketi.vercel.app** — Vercel projesi `raf-etiketi`, yayınlanan klasör `site/`.
- `site/` içeriği: `index.html` (tanıtım + indirme sayfası), `style.css`, `gorsel/` (uygulamadan alınmış 3 ekran görüntüsü), `RafEtiketi-Kur.cmd` (kurulum dosyasının kopyası). Sayfada dış font/script yoktur.
- Güncelleyip yeniden yayınlamak: `site` klasörüne gir → `vercel --prod --yes`. (`vercel link` bir `.env.local` bırakır; yayına girmez, repoda tutulmaz.)
- Kurulum dosyası yeniden üretilirse `site/RafEtiketi-Kur.cmd` kopyası da tazelenmeli: `Copy-Item .\RafEtiketi-Kur.cmd .\site\RafEtiketi-Kur.cmd -Force`.

## Başka bilgisayara kurmak (tek dosya)

**`RafEtiketi-Kur.cmd`** dosyasını USB ya da ağ ile öbür bilgisayara kopyala, çift tıkla. O bilgisayarda hiçbir şey kurulu olması gerekmez:

- Windows'un kendi PowerShell'i ile çalışır; dosyaları `%LOCALAPPDATA%\RafEtiketi` klasörüne yazar.
- Masaüstüne **Raf Etiketi** kısayolunu koyar ve programı açar.
- Yönetici izni ve internet gerekmez. Windows 10/11'de hazır gelen Edge ile çalışır (Edge yoksa Chrome aranır, o da yoksa kısayol `index.html`'i varsayılan tarayıcıda açar).
- Aynı dosya tekrar çalıştırılırsa program dosyaları yenilenir; kayıtlı ürünlere dokunulmaz (veriler tarayıcı deposunda, kurulu klasörün yoluna bağlı olarak kalır).

Not: Dosya internetten indirildiyse Windows ilk açılışta "Aç" onayı sorabilir; USB ile kopyalandığında sorulmaz.

Uygulama dosyalarını değiştirdikten sonra kurulum dosyasını yeniden üretmek için: `node arac/kurulum-uret.js` (ya da `npm run kurulum`).

## Nasıl açılır

1. Kurulumdan sonra masaüstündeki **Raf Etiketi** kısayoluna çift tıkla; program Edge/Chrome içinde kendi penceresinde, yerel dosyadan (`file:///.../index.html`) açılır.
2. Kurulum yapmadan klasörden çalıştırmak için **`baslat.bat`** dosyasına çift tıkla.

Veriler bu bilgisayarda, tarayıcının kendi deposunda (localStorage) tutulur. Not: `http://127.0.0.1:...` adresinden açılan bir önizleme ile `file://` ile açılan program tarayıcıda ayrı depo kullanır; gerçek kullanımda hep kısayol / `baslat.bat` kullanılmalı. Veriyi kaybetmemek için ara sıra üstteki **Yedek al** düğmesiyle JSON dosyası indir; başka bilgisayarda **Yedekten yükle** ile geri getir (iki bilgisayar arasında ürün listesini taşımanın yolu budur).

## Kullanım

- **Ürünler sekmesi**: “+ Yeni Ürün Ekle” ile ürün ekle; arama kutusuna ad ya da barkod yaz. Bir ürüne tıklayınca düzenleme penceresi açılır (form içinde etiketin canlı önizlemesi ve otomatik kilo fiyatı görünür). Ürünün yanındaki **Etikete ekle** kutusu, etiketi A4 kâğıdına koyar.
- **Fiyatı Değişenler sekmesi**: Bir ürünün fiyatı değiştirilip kaydedilince ürün burada ayrı listelenir (eski fiyat üstü çizili, yeni fiyat büyük). “Etikete ekle” ile kâğıda eklenir; yeni etiket rafa asıldıktan sonra **Etiketi astım** listeyi temizler. Fiyat eski değerine geri getirilirse ürün listeden kendiliğinden çıkar.
- **A4 Etiket Kâğıdı sekmesi**: Seçilen etiketler A4 sayfasına dizilir (65×38 mm etiket, 3 sütun × 7 satır = sayfa başına 21 etiket). **Yazdır** → yazıcı penceresinden kâğıt A4, kenar boşluğu “Yok/Hiçbiri”, ölçek %100 seçilirse etiketler gerçek boyutta basar. Etiket sınırları ince kesim çizgisidir.

## Hesap ve baskı kuralları

- **Sayı yazımı**: ondalık için virgül (45,50), binlik için nokta kullanılır: `1.250` = bin iki yüz elli ₺, `1.250,75` = 1250,75 ₺. Virgülsüz `45.50` de 45,50 sayılır; `0.250` gibi baştaki sıfırlı yazım ondalıktır.
- **Gramaj isteğe bağlıdır**: sünger, pil gibi adetle satılan ürünlerde kutu boş bırakılır; etikete gramaj ve kilo fiyatı basılmaz.
- **Kilo fiyatı** = fiyat ÷ (gram ÷ 1000); 2 basamak yuvarlanır, etikette “Kg fiyatı: 90,00 ₺” olarak yazar.
- **Barkod**: 13 haneli geçerli EAN-13 ise etikete çubuklu barkod (vektör SVG) + rakamlar basılır; değilse yalnız numara yazılır. Barkod kutusu boş bırakılabilir.
- Etiket içeriği: ürün adı (en çok 2 satır), büyük fiyat, gramaj, kilo fiyatı, barkod.
- Yazdırma `@media print` ile yapılır: ekranda görünen sayfa düzeniyle aynı ölçüler, `@page { size: A4; margin: 0 }`.

## Dosya düzeni

| Dosya | Ne işe yarar |
| --- | --- |
| `RafEtiketi-Kur.cmd` | **Kurulum dosyası** (tek dosya): çift tıkla → kurar, kısayol koyar, açar. Uygulama dosyaları içine gömülüdür |
| `site/` | İnternete yayınlanan tanıtım + indirme sayfası (`index.html`, `style.css`, `gorsel/`, kurulum dosyası kopyası) |
| `index.html` | Tek sayfa arayüz (sekmeler, ürün formu, kâğıt önizleme) |
| `app/style.css` | Tema değişkenleri (`:root`), arayüz ve etiket/A4 baskı stilleri |
| `app/core.js` | Çekirdek mantık: kilo fiyatı, sayı/para yazımı, fiyat değişimi, EAN-13, sayfalama. Tarayıcıda `window.RafCore`, Node'da `module.exports` |
| `app/app.js` | Ekran mantığı: localStorage kaydı, çizim, form, yazdırma, yedek al/yükle |
| `baslat.bat` | Kurulum yapmadan klasörden açmak için başlatıcı (Edge/Chrome uygulama penceresi, olmazsa varsayılan tarayıcı) |
| `arac/kurulum-uret.js` | `RafEtiketi-Kur.cmd` dosyasını uygulama dosyalarından yeniden üretir |
| `test/core.test.js` | `node --test` ile çekirdek mantık testleri |
| `package.json` | Betikler (`npm test`, `npm run kurulum`), CommonJS ayarı |

## Değiştirmek

- Renk/yazı tipi: `app/style.css` başındaki `:root` değişkenleri (indirme sayfası için `site/style.css`).
- Etiket ölçüsü ya da sayfa düzeni: `app/core.js` içindeki `ETIKET` sabiti + `app/style.css` içindeki `.etiket-sayfasi` / `.etiket` mm değerleri birlikte değişmeli (`test/core.test.js` A4 sığma testi bunu ölçer).
- Uygulama değişikliğinden sonra kurulum dosyasını tazelemeyi unutma: `npm run kurulum`; sonra `site/RafEtiketi-Kur.cmd` kopyasını güncelle ve `site` içinde `vercel --prod --yes` ile yayınla.
- Testler: `node --test test/core.test.js` (ya da `npm test`).

## Açık kalanlar

- Etiket başına adet (aynı üründen 2–3 kopya) yok; her seçim 1 etiket basar.
- Etiket ölçüsü sabittir (65×38 mm, sayfada 21 adet); başka etiket kâğıdı istenirse düzenlenmeli.
- Gerçek yazıcıda kâğıt çıktısı denenmedi; yazıcı ayarı A4, kenar boşluğu Yok, ölçek %100 olmalı.
- Veriler tarayıcı deposundadır; tarayıcı verileri temizlenirse kaybolur — bu yüzden “Yedek al” vardır. İki bilgisayar arasında veri aktarımı yedek dosyasıyla yapılır.
- Kurulum dosyası imzasız bir `.cmd` betiğidir; bazı kurumsal antivirüsler betik çalıştırmayı engelleyebilir (ev bilgisayarında beklenmez).
- Site ücretsiz Vercel alt alan adında (`raf-etiketi.vercel.app`); özel alan adı bağlanmadı.

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/raf-etiket-programi) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/raf-etiket-programi)

**Kategori:** Araçlar · Numex AI tarafından otonom üretildi ve test edildi.

- ▶️ [Canlı demo](https://dene.numexai.com.tr/raf-etiket-programi/)
- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/raf-etiket-programi) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/raf-etiket-programi) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `ücretsiz araç` · `online araç` · `web tool` · `utility` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
