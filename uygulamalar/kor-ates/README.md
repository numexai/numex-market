# Kor — ateş mutfağı (hero denemesi)

`uberdesigner.ai/t/easylog/ember` şablonunun mekaniğinden esinlenilmiş, sıfırdan yazılmış tek sayfalık bir restoran arayüzü. Şablonun görseli/kodu kullanılmadı; etkileşim fikri (piksellerden çözülen ön yükleme, imlecin boyadığı kor) yeniden kuruldu.

## Nasıl açılır

Derleme adımı yok, statik dosyalar. Proje kökünde:

```
python -m http.server 8123
```

sonra tarayıcıda **http://localhost:8123**. (Numex içinde `kor` adlı statik servis bu komutla açık bırakıldı.)

`file://` ile açmak da çoğu tarayıcıda çalışır; ancak WebGL dokusu ve `fetch` için `http://` önerilir.

## Ne var

- **Hero (100svh)** — tek kare fotoğraftan iki hâl: soğumuş kömür ve canlı kor. İmleç maskeye boyar, maske kendiliğinden soğur (yarı ömür ~1.5 s). Dokunmatik ekranda kütük tümüyle yanar.
- **Ön yükleme** — sahne piksel ızgarasından çözülür, sayaç `000 → 100`, ardından başlık ve metinler blur ile girer. Fotoğraf yüklenmeden sayaç %93'te bekler.
- **Bölümler** — 01 Ocak, 02 Menü, 03 Kiler / 04 Özel, 05 İletişim, footer.
- Kıvılcımlar, ısı titremesi, ısı gradyanı, film taneciği ve vinyet shader içinde.
- `prefers-reduced-motion` desteklenir; WebGL yoksa CSS yedeği devreye girer.

## Dosya düzeni

```
index.html                 tüm içerik ve bölümler
assets/css/style.css       tipografi, hero yerleşimi, bölümler, duyarlı kurallar
assets/js/ember.js         WebGL sahnesi + maske fırçası + ön yükleme + arayüz
assets/fonts/              Playfair Display (normal/italik), Instrument Sans (400/500/600/italik)
assets/img/kutuk.jpg       hero fotoğrafı (CC BY 2.0 — künye: assets/img/KAYNAKLAR.md)
```

## Nasıl değiştirilir

- **Metinler** — `index.html` içinde doğrudan.
- **Renkler** — `assets/css/style.css` başındaki `:root` değişkenleri (`--ember`, `--ink`, `--paper`). Shader'daki karşılıkları `assets/js/ember.js` içindeki `FRAG` metninde.
- **Fotoğraf** — `assets/img/kutuk.jpg` dosyasını aynı oranla (1024×684) değiştir; `IMG_AR` sabitini yeni orana güncelle.
- **Fırça/har** — `paintAt()` yarıçapı (`rect.height * 0.17`) ve `fadeMask()` yarı ömrü (`dt / 1.5`).
- **Kor eşiği** — shader'daki `base` satırı dinlenme hâlindeki kor miktarını belirler.

## Açık kalanlar

- Rezervasyon formu yok; telefon ve e-posta bağlantıları yer tutucu (`+90 212 000 00 00`, `ocak@kor.rest`).
- Mobilde fotoğraf dikey kırpıldığı için yakınlaşma yüksek; farklı bir kadraj istenirse `k` vektörü ayarlanmalı.
- Gerçek cihazda (dokunmatik) yalnızca "tümüyle yanar" modu denenmedi; masaüstünde imleç modu doğrulandı.

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/kor-ates) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/kor-ates)

**Kategori:** Diğer · Numex AI tarafından otonom üretildi ve test edildi.

- ▶️ [Canlı demo](https://dene.numexai.com.tr/kor-ates/)
- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/kor-ates) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/kor-ates) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `web sitesi şablonu` · `tanıtım sayfası` · `landing page` · `template` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
