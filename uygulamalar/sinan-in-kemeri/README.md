# Sinan'ın Kemeri

Mimar Sinan'ın taş kemerlerinin yüzlerce yıl nasıl ayakta kaldığını oynayarak öğreten, tek sayfalık çevrimdışı uygulama. Kemerin biçimini, taş kalınlığını, ayak genişliğini ve üstündeki yükü elle değiştirirsin; yükün taşların içinden nasıl aktığını (itki çizgisi) canlı görürsün; “İskeleyi çek” deyince kemer sağlamsa ayakta kalır, değilse gerçek zayıf yerinden açılıp taş taş yıkılır ve neden yıkıldığı tek cümleyle söylenir.

## Nasıl açılır

- **Kurulum yok, internet yok.** `index.html` dosyasına çift tıkla; tarayıcıda açılır (Chrome, Edge, Firefox, Safari). Dosyalar aynı klasörde durmalıdır: `index.html`, `styles.css`, `arch-engine.js`, `app.js`.
- Sıkı tarayıcı ayarlarında yerel dosya kısıtı olursa ya da telefonda denemek için: `node tools/serve.js` (varsayılan 5173 portu; `node tools/serve.js 8080` ile değiştirilir) ve `http://127.0.0.1:5173` adresini aç.
- Numex Market'e koymak için klasörün kendisi (README ve `tests/`, `tools/` hariç: `index.html`, `styles.css`, `arch-engine.js`, `app.js`) yeterlidir.

## Nasıl oynanır

1. Alttaki kontrollerden kemeri tasarla: biçim (Yuvarlak / Sivri / Basık ve yükseklik kaydırıcısı), taş kalınlığı, ayak genişliği; serbest atölyede ayrıca üstündeki yük.
2. Tasarım değiştikçe **itki çizgisi** ve derzlerdeki geçiş noktaları canlı güncellenir. Taşların içinden geçiyorsa yeşil, kıyıdaysa amber, kesitten çıkıyorsa kırmızı ve zayıf derzler kırmızı halkayla işaretlenir. Çizgi üzerindeki ışık noktaları yükün tepeden ayaklara akışını gösterir.
3. **İskeleyi çek**: sağlamsa “Ayakta kaldı!” (görevde yıldız ve puan), değilse gerçek göçme mekanizmasıyla (tepe taşı düşer, halka omuzlardan açılır; ayak zayıfsa ayaklar dışa devrilir) taşlar serbest düşerek yıkılır ve tek cümlelik sebep yazılır.
4. Görevlerde hedef, **az taş harcamaktır** (kemer halkası + iki ayağın hacmi, m³). Hedef hacmin altında kalırsan 3 yıldız, %12 fazlasına kadar 2 yıldız, ötesi 1 yıldız. Yıldızlar ve en iyi puan tarayıcıda saklanır (`localStorage`, anahtar `sinan-kemeri-v1`).

Görevler kolaydan zora: 1 Çeşme Kemeri (2,4 m) · 2 Cami Kapısı (3,2 m) · 3 Medrese Revakı (4,0 m) · 4 Kervan Köprüsü (5,2 m, su üstünde) · 5 Büyük Köprü (7,0 m, su üstünde). Ayrıca **Serbest Atölye**: bütün ayarlar ve yük serbest, puan yok.

Klavye: `Boşluk` iskeleyi çeker / yeniden kurar, `Esc` görev panelini kapatır. Ses düğmesi sağ üsttedir (WebAudio ile üretilir, ses dosyası yoktur).

## Hesap neye dayanıyor (uydurma değil)

Motor `arch-engine.js` içindedir, arayüzden bağımsızdır ve tek başına Node ile test edilebilir.

- **Kemer halkası — limit analizi (statik teorem).** Her taşın ağırlığı ve üstündeki yayılı yük, taşın kendi ağırlık merkezine etkir. Yatay itki `H = 1/k` ile kemer tepesindeki itki yüksekliği `y_c` bilinmeyendir; her derzde itki çizgisinin kesitin (iç yay–dış yay) içinden geçmesi için `y_c`’nin bir aralıkta olması gerekir. Tüm derzlerin aralıkları kesişiyorsa halka ayaktadır (aralıkların kesişim genişliği “sağlamlık payı”dır). `k` 260 logaritmik adımda taranır ve en iyi marj çevresinde inceltilir. Halkanın ayakta durabildiği `k` aralığından en küçük itki `H_min` çıkar.
- **Ayaklar.** Ayak, halkanın izin verdiği **en küçük** itki `H_min` ile denetlenir (Heyman’ın en küçük itki ilkesi): devrilme (itki momenti ↔ ayak ağırlığı + düşey yük) ve tabanda kayma (`μ = 0.62`). İkisinden hangisi önce gelirse sebep odur.
- **Doğrulama.** Yarım daire kemer, yalnız kendi ağırlığıyla, `t/R ≈ 0.11` iken ayakta kalmaya başlar; klasik literatürdeki değer `≈ 0.107`’dir. `tests/engine.test.js` bu eşiği ölçer.
- **Göçme mekanizması.** Çökme kararı statik hesaptan gelir; animasyon için klasik dört-mafsallı zincir kullanılır: başlangıç iç ucu (C), omuz dış ucu (B), tepe iç ucu (A). `solveRing`, tepe noktasının simetri ekseninde (`x = 0`) kalmasını sağlayan dönüşü ikiye bölmeyle çözer; tepe taşı aşağı iner, halka omuzlardan açılır. Taşlar serbest kaldıktan sonra tek tek katı cisim olarak düşer (yerçekimi, dönme, zemin çarpması, sürtünme, sönümleme, taş-taş ayrılma). Ayak zayıfsa ayaklar dışa devrilir, kemer taşları yine halka mekanizmasıyla çöker.
- **Tek cümlelik sebep** sınır durumdaki derzlerden ve geometriden seçilir: “Kemerin sırtı ince kalmış…” (tepe), “Kemer çok basık kalmış…” (basık), “Kemer başlangıçlarından zayıf…”, “Ayaklar ince kalmış…”, “Ayaklar zemininde kaydı…”.

Birimler: metre, kN, kN/m³ (taş 24, derinlik 1 m).

## Dosya düzeni

```
index.html        sayfa iskeleti (tek sayfa, harici bağlantı yok)
styles.css        görünüm: renk/yazı/ölçü değişkenleri :root içinde
arch-engine.js    saf hesap: geometri, limit analizi, ayak denetimi, göçme mekanizması, puan, görevler
app.js            çizim (canvas 2D), taş dokusu, itki akışı, iskele, çöküş fiziği, ses, arayüz olayları
tests/engine.test.js   node --test ile 14 test
tools/serve.js    yalnız deneme için basit yerel sunucu (uygulamanın parçası değil)
package.json      "type": "commonjs" (üst klasördeki ESM ayarını nötrler) ve test betiği
```

## Nasıl değiştirilir

- **Görevler:** `arch-engine.js` içindeki `LEVELS` dizisi (açıklık, yük, ayak yüksekliği, başlangıç tasarımı, `par` = hedef taş hacmi). Yeni görev eklerken `tests/engine.test.js` içindeki “beş görev de çözülebilir” testine o görevin 3 yıldızlı bir çözümünü ekle; test çözümün `par` altında kaldığını ve başlangıç tasarımının 1 yıldız verdiğini doğrular.
- **Taş sayısı** `VOUSSOIR_LEN` (hedef taş boyu) ile yay uzunluğundan türer (çift sayıya yuvarlanır, 8–44).
- **Puan:** `scoreOf` (3 yıldız: `cost ≤ par`, 2 yıldız: `≤ 1.12·par`, puan `100·par/cost`, en çok 100).
- **Renk, köşe, boşluk:** `styles.css` başındaki `:root` değişkenleri. Sahne renkleri `app.js` içindeki `drawSceneBackdrop`, `qualityColor` fonksiyonlarında.
- **Fizik/ses sabitleri:** `app.js` içinde `stepBodies` (yerçekimi 9,81, sürtünme 0.55, sönümleme) ve `soundThud/soundCrack/soundRumble/soundCreak`.

## Testler

```
node --test tests/engine.test.js
```

14 test: geometri tutarlılığı, üç biçim, minimum kalınlık `t/R ≈ 0.107`, itki çizgisinin kesit içinde kalması, ince halka / basık kemer / ince ayak göçme türleri ve tek cümle mesajlar, yükün etkisi, `H_min ≤ H`, mafsal kinematiği (tepe x=0 ve aşağı iner), ayak devrilme mekanizması, puanlama, beş görevin çözülebilirliği ve zorluk sırası.

## Açık kalanlar

- Kayma (“taşların birbirinin üstünden kayması”) ayrı bir göçme türü olarak modellenmedi; derzlerde sürtünme koşulu denetlenmiyor (Heyman’ın “kaymaz” varsayımı). Yalnız ayak tabanında kayma denetlenir.
- Taş-taş çarpışmaları daire yaklaşımıyla ayrılır; yığılan moloz tam bir temas çözümü değildir.
- Taş basıncı/ezilme (kırılma) modellenmez.
- Gerçek telefon cihazında değil, 390×844 ölçülü tarayıcı penceresinde denendi.

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/sinan-in-kemeri) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/sinan-in-kemeri)

**Kategori:** Oyunlar · Numex AI tarafından otonom üretildi ve test edildi.

- ▶️ [Canlı demo](https://dene.numexai.com.tr/sinan-in-kemeri/)
- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/sinan-in-kemeri) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/sinan-in-kemeri) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `tarayıcı oyunu` · `html5 oyun` · `browser game` · `html5 game` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
