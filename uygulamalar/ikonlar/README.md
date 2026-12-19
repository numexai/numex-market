# Hareket Anları — 36 mikro etkileşim

Tek dosyalık (`index.html`), koyu temalı, Türkçe bir mikro etkileşim galerisi. Referans olarak guanmo-ai/ui-moments ekranındaki düzen alındı: üstte başlık + sayaç + etiket, ortada 6 sütunluk numaralı hücre ızgarası, altta tek satır alt bilgi.

## Nasıl açılır

Klasörde statik dosya; tarayıcıda `index.html` doğrudan açılır ya da bir statik sunucu ile servis edilir:

```
python -m http.server 8123
# http://127.0.0.1:8123
```

Numex ortamında `servis_baslat` ile `python -m http.server 8123` (dizin: proje kökü) kullanılıyor.

## Nasıl çalışır

- Her hücre bir `<button class="m">`: sol üstte numara (`.no`), ortada `<svg viewBox="0 0 64 64">` simge, altta Türkçe ad (`.nm`).
- **Hareketler tamamen CSS ile**: her simgenin bir alt öğesine sınıf verilir (ör. `.orb`, `.knob`, `.segthumb`) ve `:hover` altında `transform` / `fill` / `stroke-dasharray` değişir; geçişler `.m svg *` kuralındaki `transition` ile yumuşatılır.
- **Tıklama**: JS, hücreye `.on` sınıfını ekleyip çıkarır (kalıcı ikinci durum: anahtar açık kalır, sayı 128→129, takip «Takiptesin» olur…) ve `.pop` sınıfıyla kısa bir küçülüp açılma animasyonu oynatır. `aria-pressed` de güncellenir.
- **Dikkat**: `<g>` / `<circle>` üzerinde `transform="rotate(...)"` özniteliği CSS `transform-origin` ile üst üste binince öğeyi kaydırıyor; başlangıç dönüşleri bu yüzden CSS'te (`rotate(deg)`) duruyor, öznitelikte değil.
- `prefers-reduced-motion` açıksa geçişler ve tıklama animasyonu kapatılır.

## Dosya düzeni

- `index.html` — sayfanın tamamı (stil + 36 hücre + tek küçük script).
- `.numex/` — referans ekler ve ölçüm ekran görüntüleri (ürünün parçası değil).

## Nasıl değiştirilir

- Yeni hücre: `<main class="grid">` içine yeni bir `button.m` ekleyin (numara + svg + ad), hover kuralını `<style>` içindeki ilgili bölüme yazın.
- Sıra 1–36 numaralandırmasıyla birebir; bir hücreyi çıkarırsanız sonrakilerin `.no` metnini güncelleyin.
- 03 (Beğeni) ve 05 (Onay Kutusu) gibi x ekseninde ortalanmamış simgelerde `.m:nth-child(n) .stage svg{width:...}` kuralı vardır; sıra değişirse seçiciyi de değiştirin.

## Bilinen açıklar

- Simgeler statik SVG; animasyon yalnızca iki durum (dinlenme ↔ üzerine gelme/açık) ve tıklama pop'u ile sınırlı, günlerce döngüsel kaydırma (marquee) yok.
- Dokunmatik ekranda `:hover` karşılığı yok; orada tıklama ikinci durumu tetikler.

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/ikonlar) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/ikonlar)

**Kategori:** Diğer · Numex AI tarafından otonom üretildi ve test edildi.

- ▶️ [Canlı demo](https://dene.numexai.com.tr/ikonlar/)
- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/ikonlar) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/ikonlar) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `web sitesi şablonu` · `tanıtım sayfası` · `landing page` · `template` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
