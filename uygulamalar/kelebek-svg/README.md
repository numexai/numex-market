# Kelebek

Tek dosyalık, vektörel bir monark kelebeği illüstrasyonu ve onu sayfada ortalayan bir önizleme sayfası. Her boyutta net açılır; PNG'ye çevirmeye gerek yok.

## Dosyalar

- `index.html` — kelebeği yatay ve dikey olarak sayfanın tam ortasında gösteren kabuk sayfa. Ekran küçüldükçe görsel oranı korunarak küçülür.
- `kelebek.svg` — çizimin kendisi (800×600 görünüm kutusu, tek dosya, bağımlılık yok).
  - Turuncu kanat zemininde koyu damarlar, kanat ucunda siyah bölge, kenar boyunca beyaz benekler.
  - Arka kanatlar ön kanatların altında, gövde ve antenler ayrı katmanlar.
  - Sağ yarım çizilip `translate(800,0) scale(-1,1)` ile aynalanır; bir tarafı düzeltmek iki kanadı birden düzeltir.

## Nasıl açılır

- Sunucuyla: proje kökünde `python -m http.server 8123`, sonra `http://127.0.0.1:8123/` adresine git (ortalanmış sayfa).
- Doğrudan `kelebek.svg` de açılabilir; ancak o zaman tarayıcı görseli sol üste yerleştirir, ortalamayı `index.html` sağlar.

## Nasıl değiştirilir

`index.html` içindeki `.sahne` esnek kutusu ortalamayı yapar: `display:flex` + `align-items:center` + `justify-content:center`. Görselin büyüklüğü `max-width`/`max-height: 100%` ile sınırlanır, arka plan `body` üzerindeki `background` ile değişir.

`kelebek.svg` katmanları:

1. `#pFore` / `#pHind` — kanat konturları (geometri burada).
2. `#gFore` / `#gHind` — kanat renk gradyanları (turuncu tonları).
3. `#pScales` — kanat üzerindeki ince pul dokusu.
4. `#half` grubu — sağ kanat çizimi: arka kanat, ön kanat, damarlar, kenar bandı, benekler.
5. Gövde ve antenler en sonda; gövde `#gBody` gradyanını kullanır.

Renk için yalnız gradyan duraklarını (`<stop>`) değiştirmek yeterli. Kanat biçimi değişirse benek konumlarını da kontrol et: benekler kenar bandının (yaklaşık 8–9 px) üzerinde durmalı. Çizim tuvalin ortasına otursun diye `viewBox` dikeyde 18 px kaydırılmıştır (`0 18 800 600`).

## Açık kalanlar

- Kanat üstünde hafif bir ışık vurgusu var; istenirse kaldırılabilir.
- Geometri statik: animasyon (kanat çırpma) eklenmedi.
- Sayfa `favicon.ico` istemiyor; konsolda bu yüzden zararsız bir 404 görünebilir.

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/kelebek-svg) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/kelebek-svg)

**Kategori:** Diğer · Numex AI tarafından otonom üretildi ve test edildi.

- ▶️ [Canlı demo](https://dene.numexai.com.tr/kelebek-svg/)
- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/kelebek-svg) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/kelebek-svg) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `web sitesi şablonu` · `tanıtım sayfası` · `landing page` · `template` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
