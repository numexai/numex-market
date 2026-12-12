# MAMOO — taze mama tanıtım sitesi

Köpek maması markası MAMOO için tek sayfalık, animasyonlu tanıtım sitesi.
Tasarım dili, bir referans sitenin (uberdesigner.ai/t/snoot) yapısından uyarlanıp
tamamen Türkçeleştirildi: krem paneller, mürekkep çerçeveler, sarı/kobalt/pembe/domates
renkli bloklar, Big Shoulders Display 900 + Funnel Sans yazı tipleri.

## Çalıştırma

```bash
npm install          # bağımlılıklar
npm run dev          # geliştirme sunucusu → http://localhost:5183
npm run build        # üretim çıktısı → dist/
npx vite preview --port 4173   # üretim çıktısını yerelde servis et
```

Yazı tipleri yerelleştirilmiştir (CDN yok). Yeniden indirmek gerekirse:

```bash
node scripts/fonts.mjs
```

## Dosya düzeni

```
index.html              # tek giriş noktası (dil: tr, favicon, meta, açılış katmanı + kurtarma)
vite.config.js          # React eklentisi, base: './', dev portu 5183
public/favicon.svg      # göz logosu
scripts/fonts.mjs       # Google Fonts CSS + woff2 indirip src/fonts altına yazar
src/main.jsx            # React kökü
src/App.jsx             # bölüm sırası, fare takibi (--mx/--my), kaydırma hızı bus'ı
src/styles.css          # tüm tasarım sistemi ve bölüm stilleri (tek dosya)
src/lib/bus.js          # kaydırma hızı/hareket olayları için küçük yayın-melez
src/components/
  Bits.jsx        # Eyes, DogFace, Plate, Pack, Magnetic, Reveal, useMarquee
  Nav.jsx         # üst bar + tam ekran menü
  Hero.jsx        # büyük logo (gözler O harfi), slogan, CTA, paket ve tabak
  Band.jsx        # eğik renkli şerit
  Ticker.jsx      # kayan yazı şeridi
  Steps.jsx       # yapışkan 3 adım kartı
  Recipes.jsx     # sürüklenip çevrilen tarif kartları
  Counter.jsx     # 300 milyon kâse sayacı
  Dinner.jsx      # telefon, geri sayım, canlı teslimat kartları
  Quiz.jsx        # plan quizi
  Reviews.jsx     # yorum kartları
  Faq.jsx         # sık sorulanlar
  Footer.jsx      # topla dolan sarı alt bilgi
dist/                   # derlenmiş, kök klasörden servis edilen yedek sürüm (depoda)
```

## Nasıl değiştirilir

- **Metin**: ilgili bölüm dosyasındaki JSX içinde. Tüm metinler Türkçedir; yeni metin
  eklerken Türkçe karakterleri koruyun (dosyalar UTF-8).
- **Renk / tipografi**: `src/styles.css` başındaki `:root` değişkenleri.
- **Bölüm sırası**: `src/App.jsx`.
- **Animasyon**: GSAP. Her bölüm kendi `useEffect` içinde `gsap.context` kullanır.
- Değişiklikten sonra **`npm run build`** çalıştırın: `dist/` depoda tutuluyor ve kök
  klasörden servis edildiğinde site oradan çalışıyor.

## Beyaz ekranla ilgili bilinmesi gerekenler

Yayın önizlemesi bir ara **bembeyaz** kare gösteriyordu. Nedeni ve alınan önlemler:

1. **Açılış katmanı** (`index.html` içindeki `#acilis`): ilk bayttan itibaren krem zemin +
   logo. Sayfa hiçbir koşulda boş beyaz kare göstermez.
2. **Kök klasör kurtarma**: mağaza önizlemesi kök klasörü servis ederse tarayıcı
   `/src/main.jsx` (ham JSX) dosyasını çalıştıramaz. `main.jsx` modülü `onerror` verdiğinde
   sayfa kendiliğinden `./dist/index.html`'e geçer. Yönlendirme **yalnız** modül gerçekten
   yüklenemediğinde tetiklenir (zamanlayıcıyla değil), yani normal çalışan sayfa hiç yer
   değiştirmez.
3. **Animasyon atlama**: `prefers-reduced-motion` **veya** `navigator.webdriver` (otomatik
   önizleme, ekran görüntüsü aracı, arama motoru botu) durumunda giriş animasyonları
   atlanır ve içerik doğrudan görünür. `Recipes.jsx` kartları da bu kurala dahildir —
   aksi hâlde tarif kartları önizleme karesinde boş kalıyordu.
4. Asset yolları göreli (`base: './'`), bu yüzden site kök dizinde de alt dizinde de çalışır.

## Doğrulananlar (ölçüm)

- Derlenmiş sürüm (`:4173`): açılış katmanı yok, 4/4 tarif kartı opaklık 1.00, slogan yerinde.
- Kök klasör (`:4180`, MIME hatası verecek yapılandırma): sayfa kendini `/dist/`'e taşıyor,
  açılış katmanı kalkıyor, site tam açılıyor. Konsolda zararsız bir MIME satırı kalır.
- Dev sunucu (`:5183`): React bağlanıyor, sayfa yer değiştirmiyor.
- Göz takibi gerçek fare hareketiyle: `--mx` 0 → −0.583, `--my` 0 → −0.355.
- Telefon bölümü: "AKŞAM YEMEĞİ, HALLEDİLDİ", geri sayım "2 SA 14 DK 32 SN" ve canlı kartlar
  (AKŞAM YEMEĞİ 10 DK İÇİNDE, KUTU SALI 18.00–21.00, 12 GÜNLÜK KÂSE SERİSİ) görünüyor.
- Tarif kartları kaydırmayla: opaklık 0 → 1.00, 4/4 görünür.

## Açık kalanlar

- Depo (`forge`) gönderimi onay beklediği için mağaza kaydının hangi kaynaktan beslendiği
  doğrulanmadı. Site yerel diskten servis ediliyorsa düzeltme hazırdır; depodan besleniyorsa
  `dist/` ile birlikte gönderilmelidir.
- Menü bağlantıları referanstaki gibi masaüstünde yatay değil, tek "Menü" düğmesi arkasında.
- Yayın (Vercel/Netlify) yapılandırması eklenmedi; yayın için kök ya da `dist/` kullanılabilir.

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/mamoo-ped) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/mamoo-ped)

**Kategori:** Diğer · Numex AI tarafından otonom üretildi ve test edildi.

- ▶️ [Canlı demo](https://dene.numexai.com.tr/mamoo-ped/)
- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/mamoo-ped) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/mamoo-ped) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `web sitesi şablonu` · `tanıtım sayfası` · `landing page` · `template` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
