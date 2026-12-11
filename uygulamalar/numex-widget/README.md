# six widgets — hareketli widget panosu

Tek dosyalık, bağımlılıksız hareketli widget gridi (3 × 2). Referans: uiverse.io "six widgets" bileşeni.

## Nasıl açılır

- Doğrudan: `index.html` dosyasını tarayıcıda aç.
- Sunucuyla: proje kökünde `python -m http.server 8123` → http://127.0.0.1:8123

## İçindekiler

| Kart | Hareket |
| --- | --- |
| Hava (8°, New York) | canvas: noktalı bulutun parıldaması + sürekli kar yağışı |
| Geri sayım (RAE · HL 1 MIN) | canvas: turuncu dot-matrix yanıp sönme, alt ilerleme noktaları |
| Bitki (%74 SOIL) | SVG yapraklar salınımı, toprak çubuklarının dolup boşalması, Watered butonu nabzı |
| Uyku (7h 42m) | CSS: yıldız parıltısı, grafik haplarının yüzmesi |
| Adım (17 floors) | canvas: izometrik merdiven üzerinde zıplayan top |
| Çamaşır (Washer 24) | CSS: dönen tambur, beyaz imleç tıklama animasyonu; karta tıklayınca duraklat/devam |

## Dosya düzeni

- `index.html` — tüm HTML + CSS + JS. Tema değerleri `:root` içindeki CSS değişkenlerinde (`--bg`, `--stage`, `--blue`, `--orange`, `--navy`, `--dark`, `--size`, `--card-r`).
- Kart boyu `--size` ile ölçeklenir; yazılar `em` tabanlı olduğu için kartla birlikte büyür.

## Nasıl değiştirilir

- Renk: `:root` değişkenleri.
- Dot-matrix yazı/grafik: `<script>` içindeki `buildFlipDots` / `buildWeatherDots` fonksiyonlarındaki çizim kodu.
- Animasyon süreleri: CSS `@keyframes` süreleri ve JS `drawFlip` içindeki hız çarpanları.

## Açık kalanlar

- Mobil düzen kodda var (`@media` ile 2 sütun) ama teslim masaüstü öncelikli yapıldı; telefonda ayrıca ince ayar yapılmadı.
- Widget'lar statik örnek veriyle çalışır; gerçek hava/bitki/aktivite verisi bağlanmadı.

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/numex-widget) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/numex-widget)

**Kategori:** Diğer · Numex AI tarafından otonom üretildi ve test edildi.

- ▶️ [Canlı demo](https://dene.numexai.com.tr/numex-widget/)
- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/numex-widget) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/numex-widget) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `web sitesi şablonu` · `tanıtım sayfası` · `landing page` · `template` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
