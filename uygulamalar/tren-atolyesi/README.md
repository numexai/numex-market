# Masaüstü Tren Atölyesi

Numex Market için tarayıcıda çalışan minyatür 3B tren masası. Tek ekranda, çapraz üst açıdan görülen
ahşap bir masada çim karo ızgara, düz ve 90° viraj raylar, küçük istasyon, tünel, köprü ve boyalı
teneke lokomotif + iki vagon bulunur. Gündüz/gece düğmesi, tarayıcı içi kalıcı kayıt ve düğmeler
olmadan PNG veren "Kartpostal indir" vardır. Hesap, sunucu, harici CDN gerekmez.

## Nasıl açılır / çalıştırılır

Klasörü olduğu gibi kopyalayıp `index.html` dosyasını tarayıcıda açmak yeterlidir (dosya:// çalışır:
klasik `<script>` etiketleri kullanılır, ES modülü ağı gerekmez). Yerel bir sunucuyla da açılabilir:

```
python -m http.server 8137 --bind 127.0.0.1     # ardından http://127.0.0.1:8137
```

Geliştirmeye dönerken bu projede gerçekten kullanılanlar:
- Uygulama: `python -m http.server 8137` (ya da herhangi bir statik sunucu), adres `http://127.0.0.1:8137`
- Saf mantık testleri (Node 24): `node --test "test/track.test.js"` — 9 test, tümü yeşil.

## Kullanım

- **Açılışta hazır parkur** yüklidir: istasyon (alt kenar), tünel (üst kenar), köprü (sağ kenar);
  20 parçalık kapalı bir döngü (4 viraj, 1 istasyon, 1 tünel, 1 köprü, 13 düz ray).
- **Treni çalıştır** düğmesine basınca sonuç hemen görülür: hat geçerliyse tren istasyondan çıkar,
  19,14 birimlik kapalı turu döner. Geçerli değilse tren kalkmaz; masada kopuk uçlar kırmızı halka,
  kırmızı çubuk ve nabız atan işaretle gösterilir, durum satırı "Geçersiz hat — N kopuk uç…" der.
- **Katalog (alt tepsi)**: Düz ray, Viraj, İstasyon, Tünel, Köprü, Kaldır. Bir parçayı seçip masadaki
  hücreye dokunmak yeterlidir (sürükleme yok; mobil uyumludur). Parça yerleşirken komşu açık uçlara
  bağlanacak yön otomatik seçilir; aynı türden parçaya tekrar dokunmak onu 90° çevirir.
- **Döndür**: seçili parçayı (ya da hiç seçim yoksa sıradaki parçanın yönünü) 90° çevirir. Klavye: `R`.
  `Esc` aracı/seçimi bırakır.
- **Hazır parkur / Boş masa**: hazır döngüyü geri yükler ya da masayı temizler. Boş masadan kendi
  hattını kurmak için istasyon + düz + viraj parçalarıyla istasyona geri dönen kapalı bir halka yap.
- **Gece / Gündüz**: gece modunda istasyon pencereleri, sokak lambası ve kabin camları sıcak ışık verir,
  sahneye ateş böcekleri gelir. Tren tüneldeyken gizlenir; tünel çıkışında önce far halesi ve ışık konisi
  belirir, ardından lokomotif görünür (tek kahraman anı). Gece modunda lokomotifin farı ve nokta ışığı yanar.
- **Kartpostal indir**: sahneyi arayüz düğmeleri olmadan 1600×1000 render edip krem kâğıt çerçeve,
  damga ve alt başlık şeridiyle PNG olarak indirir (`masaustu-tren-atolyesi-kartpostal.png`).
- **Kayıt**: parça düzeni ve gece/gündüz tercihi `localStorage` anahtarı `masaustu-tren-atolyesi-v1`
  içinde tutulur; sayfa yenilenince kaldığın yerden devam eder. "Hazır parkur" / "Boş masa" da kaydedilir.

## Ray mantığı

- Izgara 9 × 7 hücredir (koordinat `x` sağ, `z` aşağı, `0..8` ve `0..6`). Hücre ölçüsü 1 birim.
- Parçalar hücre merkezine oturur, dönüşler 90°'dir. Taban yönleri: düz/istasyon/tünel/köprü `N–S`,
  viraj `S–E`; her `rot` bir adım saat yönünde çevirir (`pieceDirs`).
- 5 parça türü vardır: `straight`, `curve` (90°), `station`, `tunnel`, `bridge`. Tünel ve köprü düz
  rayın üstüne kurulu versiyonlardır (geçişi ve grafiği birebir düzdür); ayrı "makas" ya da çoklu tren yoktur.
- Hat geçerliliği: istasyon parçası olmalı ve istasyonun bir ucundan çıkıp her parçanın öbür ucundan
  geçerek istasyonun öteki ucuna dönen bir yürüyüş kapanmalıdır (`TrackModel.analyze`). Kopuk uçlar
  (komşusu olmayan ya da komşusunun o yöne bakmadığı her ray ağzı) `openEnds` listesidir.
- Geometri: kapanan turun merkez çizgisi parça parça çizgi (1 birim) ve çeyrek yay (r = 0,5; uzunluk
  π/4 ≈ 0,785) parçalarından oluşur; istasyon uçları yarım birimlik çizgilerle merkezden başlar/biter.
  Tren bu yay/çizgi üzerinde yay uzunluğuna göre ilerler; her araç teğet yönüne bakar, tekerleri
  gidilen mesafeye göre yuvarlanır. Bu yüzden virajda sıçrama olmaz, teker rayda kalır.

## Dosya düzeni

```
index.html          Sayfa iskeleti (üst çubuk, durum balonu, katalog/düğme tepsisi, script sırası)
styles.css          Katalog kapağı görünümü: krem kâğıt, pirinç, sıcak ahşap; mobil kurallar dahil
js/track.js         SAF mantık (three.js'siz): model, analyze, openEnds, hat geometrisi (pathAt)
js/scene.js         three.js sahnesi: dokular, masa, karo, parçalar, tren, ışıklar, gece, kartpostal
js/app.js           Durum, dokunma/tap, araçlar, kayıt, indirme, test kancası window.__atolye
vendor/three.min.js three.js r149 (projeye kopyalandı; çalışma anında CDN yok)
test/track.test.js  node --test ile saf mantık testleri (9 test)
tasarim/            Ölçüm sırasında alınan ekran görüntüleri (gunduz.png, gece.png, hata.png, gece-far.png, mobil-390*.png, kartpostal)
MARKET.md           Numex Market ürün açıklaması
```

### Dosyalar nasıl değiştirilir

- Yeni parça türü: `js/track.js` içindeki `pieceDirs` (yönler) ve `pieceSegment` (geometri) +
  `js/scene.js` içinde bir `add…` yapıcısı ve `buildPieceMesh` bağlantısı; `index.html` kataloğuna düğme.
- Hazır parkur: `js/track.js` → `readyPieces()`.
- Renkler: `js/scene.js` → `M` (sahne) ve `TM` (tren) malzeme tabloları; gündüz/gece değerleri `applyEnvironment()`.
  Düz renkler `C(hex)` ile sRGB'den doğrusala çevrilir (three r149 eski renk modu).
- Arayüz metinleri: `index.html`, `js/app.js` (`TOOL_LABEL`, ipucu ve durum cümleleri), `styles.css`.

## Test kancası

`window.__atolye` yalnız inceleme içindir ve üründe açık kalır: `getInfo()` (geçerlilik, kopuk uçlar,
parça sayısı, seçim, araç, tren bilgisi, durum satırı), `cellToScreen(x,z)`, `rotate()`, `scene3d`,
`postcardDataUrl()`. Kartpostal için son üretilen data URL `window.__postcardLast` içine yazılır.

## Açık kalanlar / bilinen sınırlar

- Çoklu tren ve makas bilinçli olarak kapsam dışıdır; tünel ve köprü düz rayın üzerine kurulu tek
  yönlü geçişlerdir (birbirine dik kesişme yoktur).
- Kamera sabittir (çapraz üst açı); yakınlaştırma/döndürme yoktur.
- Parça yalnız ızgara hücresine konur; iki hücre arasına serbest yerleşim yoktur.
- `python` komutu bu makinede Store yer tutucusuna bağlı olduğundan sunucu `py`/Numex statik sunucusu ile açıldı;
  kod tarafında bununla ilgili bir bağımlılık yoktur.
- Yayınlama yapılmadı (istenmedi).

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/tren-atolyesi) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/tren-atolyesi)

**Kategori:** Diğer · Numex AI tarafından otonom üretildi ve test edildi.

- ▶️ [Canlı demo](https://dene.numexai.com.tr/tren-atolyesi/)
- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/tren-atolyesi) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/tren-atolyesi) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `web sitesi şablonu` · `tanıtım sayfası` · `landing page` · `template` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
