# Ödeme Takvimi

Kira, fatura ve abonelikleri tek yerden takip eden, **internetsiz çalışan** mobil uygulama.

Netflix, Spotify, elektrik, kira, kredi taksiti... hepsini girin; ayın kaçında ödeneceğini takvimde görün,
ödeme günü yaklaşınca uygulama sizi uyarsın, ay sonunda ne kadar harcadığınızı net görün.

## Ne yapar

- **Ödeme ekleme:** ad, tutar, kategori (Kira / Fatura / Abonelik / Kredi / Diğer), her ayın kaçında ödendiği, not.
- **Tekrar:** her ay, yılda bir veya tek seferlik. (Ayın 31'i olmayan aylarda ödeme otomatik son güne çekilir.)
- **Takvim:** ayın günlerinde ödemeler görünür. Yeşil = ödendi, amber = yaklaşıyor, kırmızı = gecikti.
- **Ödendi işareti:** tek dokunuşla "ödendi" işaretleyin; ay sonu toplamı anında güncellenir.
- **Uyarı:** ödeme gününden 3 gün önce uygulama içi uyarı ve izin verilirse sistem bildirimi.
- **Ay sonu özeti:** bu ay toplam harcama, ödenen/kalan, geçen aya göre fark, kategori dağılımı, aylık düzenli gider yükü ve yıllık karşılığı.
- **Çevrimdışı:** internet yokken de açılır, veriler cihazda kalır (localStorage). Hesap, giriş, sunucu yok.
- **Mobil öncelikli:** tek elle, 44 px'lik dokunma hedefleriyle, iPhone/Android ana ekranına kurulabilir (PWA).

## Dosyalar

| Dosya | İş |
|---|---|
| `index.html` | Arayüz iskeleti (özet, takvim, liste, dağılım, form) |
| `style.css` | Görünüm: krem zemin, mürekkep lacivert, amber vurgu |
| `uygulama.js` | Tüm mantık: kayıt, tarih hesapları, özet, uyarı, kayıt/depolama |
| `sw.js` | Çevrimdışı servis çalışanı (uygulama kabuğunu önbelleğe alır) |
| `manifest.webmanifest` | Uygulama adı, ikon, tema, ana ekrana ekleme |
| `icons/` | 180 / 192 / 512 px ikonlar + maskable ikon |
| `ikon-uret.js` | İkonları SVG'den PNG'ye üretir (geliştirme aracı, uygulama için gerekmez) |
| `magaza/` | Mağaza yayını için metinler (açıklama, sürüm notu) |

## Çalıştırma

Klasörü statik olarak yayınlayın (dosyayı çift tıklayarak açmak da çalışır, ancak
**ana ekrana ekleme ve çevrimdışı önbellek** için `http(s)://` gerekir):

```bash
python -m http.server 8123
# tarayıcıda: http://localhost:8123
```

## Veri ve gizlilik

- Hiçbir veri cihazdan dışarı çıkmaz; sunucuya istek atılmaz, analitik yoktur.
- Veriler tarayıcının yerel deposunda tutulur. Tarayıcı verilerini temizlemek kayıtları da siler.
- Uygulama silinip yeniden kurulursa kayıtlar geri gelmez (yedekleme özelliği sürüm 2 için planlı).

## Sürüm

- **1.0.0** — İlk sürüm: ödeme/abonelik takibi, takvim, uyarı, aylık özet, çevrimdışı destek.

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/yeni-klasor-30) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/yeni-klasor-30)

**Kategori:** Diğer · Numex AI tarafından otonom üretildi ve test edildi.

- ▶️ [Canlı demo](https://dene.numexai.com.tr/yeni-klasor-30/)
- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/yeni-klasor-30) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/yeni-klasor-30) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `web sitesi şablonu` · `tanıtım sayfası` · `landing page` · `template` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
