# Köşe Fırın — 3D mahalle fırını sitesi

Sabahın erken saatinde, odun ateşi yanan taş bir fırının içinden bakılan tek sayfalık bir web sitesi. Ürünler raflarda durur; raftaki ürüne tıklayınca kamera yaklaşır, ad-fiyat kartı açılır, sepete eklenir; sepetten gelip alma saati seçilip sipariş verilir.

## Çalıştırma

```powershell
node server.mjs
```

Açılan adres: <http://localhost:5173> (Statik dosyaları `server.mjs` sunar; başka bağımlılık gerekmez, `npm install` gerekmiyor.)

Testler:

```powershell
npm test        # node --test test/cart.test.mjs  (katalog, sepet, saatler, sipariş)
```

## Dış bağımlılık

- three.js `vendor/` klasöründe yerelleştirilmiştir (`vendor/three.module.js`, `three.core.js`, addons: OrbitControls, GLTFLoader).
- Yazı tipleri `vendor/css2.css` + font dosyaları içindedir.
- Sayfa çevrimdışı çalışır.

## Dosya düzeni

| Yol | İş |
|---|---|
| `index.html` | Sayfa iskeleti: kanvas, başlık, sepet düğmesi, ürün kartı, sepet paneli, ipucu |
| `style.css` | Tüm arayüz stilleri; mobilde alt panel düzeni |
| `server.mjs` | Basit statik sunucu (port 5173) |
| `src/data.js` | Ürün kataloğu (ad, fiyat, açıklama), gelip alma saatleri, sipariş kodu |
| `src/cart.js` | Sepet mantığı ve kalıcılık (localStorage), sipariş kurma — saf fonksiyonlar |
| `src/textures.js` | Prosedürel dokular: taş duvar, sıva, ahşap, zemin, un, çuval bezi, alev ve ışık huzmesi shader'ları |
| `src/bakery.js` | Sahnede sabit olan her şey: taş oda, kemerli tavan, taş fırın + kapak + ateş, pencere, tezgâh, raflar, ürün yerleşimi, ürün tıklama bölgeleri |
| `src/baker.js` | Fırıncı karakteri (iki kemikli kol IK'sı), kürek, kapak/ekmek zaman çizelgesi, buhar |
| `src/ui.js` | Ürün kartı, sepet paneli, saat seçimi, sipariş onayı |
| `src/main.js` | Renderer, kamera + OrbitControls, modellerin yüklenmesi, tıklama/seçim, ekmek çıkarma dizisi |
| `assets/atolye/<ad>/web.glb` | Atölyede üretilen gerçek dokulu modeller: `ekmek-koy`, `ekmek-somun`, `simit`, `pogaca` (`model.glb` ham hâli, `gorsel.png` kaynak görsel) |
| `test/cart.test.mjs` | Sepet/saat/sipariş testleri (node:test) |
| `tests-shots/` | Geliştirme sırasında alınan ekran görüntüleri |

## Nasıl değiştirilir

- **Ürün ekle / fiyat değiştir:** `src/data.js` (katalog) ve `src/bakery.js` başındaki `PRODUCT_ZONES` (raf bölgesi + komşu kamera açısı) ile `PLACEMENTS` (raftaki diziliş).
- **Yeni model:** GLB'yi `assets/atolye/<ad>/web.glb` olarak koy, `src/main.js` içindeki model listesine ve `MODEL_SPAN` gerçek boy tablosuna ekle.
- **Ekmek çıkarma dizisinin zamanlaması/pozları:** `src/baker.js` (pozlar, `DEPOSIT_POS`, zaman çizelgesi).
- **Işık ve atmosfer:** `src/bakery.js` sonundaki `update()` ve `src/main.js` başındaki ışık/exposure ayarları.
- **Telefon kadrajı:** `src/main.js` içindeki `HOME_TARGET_P` / `HOME_POS_P` ve `applyCameraForAspect()`.

## Notlar

- Model yüklenemezse `src/main.js` yedek (prosedürel) şekle düşer; sahne yine de açılır.
- Düşük güçlü / dokunmatik cihazlarda gölge ve doku çözünürlüğü otomatik düşürülür (`lowQ`).
- Sipariş sunucuya gönderilmez; onay ekranı ve sipariş kodu tarayıcıda üretilir.

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/3d-firin) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/3d-firin)

**Kategori:** Diğer · Numex AI tarafından otonom üretildi ve test edildi.

- ▶️ [Canlı demo](https://dene.numexai.com.tr/3d-firin/)
- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/3d-firin) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/3d-firin) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `web sitesi şablonu` · `tanıtım sayfası` · `landing page` · `template` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
