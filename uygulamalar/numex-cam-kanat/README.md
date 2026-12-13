# Cam Kanat Müzesi

Tek ekranlık, siyah sahnede geçen Türkçe bir kelebek girişi. Ortada kullanıcının verdiği
**kristal kelebek** durur: kanatları sürekli çırpar, rengi kendiliğinden değişir ve fare
imlecini takip eder. Arkasında televizyon ekranları gibi yan yana dizili cam panellerde
aynı kristal kelebek görüntüleri soldan sağa akar.

## Nasıl açılır

Kurulum gerekmiyor, saf HTML/CSS/JS. Proje kökünde:

```
python -m http.server 8000
# ya da
npx serve .
```

Sonra `http://localhost:8000` adresini aç. Geliştirme sırasında `camkanat` adlı Numex
statik sunucusu `http://127.0.0.1:5173` üzerinde çalışıyordu.

## Dosya düzeni

| Dosya | İçerik |
|---|---|
| `index.html` | Sahne iskeleti ve tüm Türkçe metinler (menü, başlık, açıklama) |
| `stil.css` | Siyah sahne, cam paneller, kanat çırpma animasyonu, tipografi, telefon uyarlamaları |
| `kelebek.js` | Kelebek katmanlarını ve panelleri dizer; renk döngüsünü, imleç takibini, panel akışını ve kaydırma geçişlerini yönetir |
| `assets/img/kelebek/` | Kristal kelebek görsellerinin web sürümleri (`*.webp` büyük, `p-*.webp` paneller için 640 px) |
| `_arac/kelebek_hazirla.py` | Kaynak PNG'leri WebP'ye çeviren betik |
| `assets/img/KAYNAKLAR.md` | Görsellerin kaynağı ve lisans bilgileri |

## Kelebek nasıl çalışıyor

Kelebek tek bir resim değil; **her renk ayrı bir katman**. Beş görselin her biri bir
katman olarak üst üste durur, aynı anda yalnız biri görünür (`opacity` geçişi ~1.1 sn).
Bir katman içinde görsel iki yarıya bölünür: sol yarı sol kanat, sağ yarı sağ kanat.
Kanat kutuları `overflow:hidden` olduğu için kesme kendiliğinden olur; kanatlar
`transform-origin` ile gövde kenarından döner, böylece **gerçek görsel kanat çırpar**.

- Renk döngüsü: `kelebek.js` → `kare` içindeki `sonRenk` / `bekle`. Normalde 2.8 sn,
  imleç kelebek üzerindeyken 0.62 sn.
- İmleç takibi: `pointermove` → `simX/simY`, kelebeğe `rotateY`/`rotateX` olarak uygulanır.
- İmleç üzerine gelince renk kayması: `stil.css` → `.kelebek-renk:hover` ve `body.dokunma`.
- Kanat çırpma hızı: `stil.css` → `@keyframes cirpSol/cirpSag` (1.7 sn).

## Paneller

`kelebek.js` içindeki `KATMANLAR` dizisindeki beş görsel sırayla üç kez dizilir
(30 panel). Her panelde görsel saydam zeminle koyu renkli bir ekranın içinde durur,
`panelSuz` animasyonuyla hafifçe süzülür; ekran yüzeyinde parlama ve kenar kırılması var.
Şerit sağa doğru sabit hızda akar (`panelHizi`), set sınırında başsızca sarılır.

## Görünümler (kaydırma)

Sayfa 4 ekran boyu yüksekliğinde (`body { height: 400vh }`), sahne sabit durur. Aşağı
kaydırdıkça dört görünüm sırayla devreye girer:

| # | Başlık | Kelebek rengi |
|---|---|---|
| 1 | CAM KANAT | kristal futuristik (camgöbeği) |
| 2 | ZÜMRÜT ÇİY | zümrüt yeşili |
| 3 | KEHRİBAR IŞIK | kehribar |
| 4 | VİTRAY LEKE | lila vitray |

Üst menüdeki bağlantılar da bu dört görünüme gider.

## Nasıl değiştirilir

- **Görsel eklemek/çıkarmak:** yeni saydam PNG'yi `.numex/ekler/` altına koy,
  `_arac/kelebek_hazirla.py` içindeki `DOSYALAR` listesine ekle, betiği çalıştır, sonra
  `kelebek.js` → `KATMANLAR` dizisine bir satır ekle. Paneller ve renk döngüsü bu diziden beslenir.
- **Renk sırası / vurgu rengi:** `KATMANLAR[i].vurgu` ve `GORUNUMLER` eşlemesi.
- **Panel sayısı:** `PANEL_SAYISI` (görsel sayısının iki katı tutuluyor).
- **Akış hızı:** `panelHizi`; süzülme `stil.css` → `panelSuz`.
- **Başlık puntosu:** `stil.css` → `.baslik` (`clamp(40px, 8.8vw, 132px)`).

## Açık kalanlar

- Altı görselden ikisi (`Işıltılı Vitray Kelebek-1.png` ve `… (1).png`) birebir aynı
  olduğu için beş farklı katman kullanıldı.
- Eski sürümün açık lisanslı kelebek fotoğrafları `assets/img/` altında duruyor ama
  artık sahnede kullanılmıyor (atıflar `KAYNAKLAR.md` içinde).
- Kelebek görsellerinde gövde ve antenler fotoğrafın içinde geldiği için ayrı gövde
  çizimi kaldırıldı; gövde tamamen görselden geliyor.

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/numex-cam-kanat) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/numex-cam-kanat)

**Kategori:** Diğer · Numex AI tarafından otonom üretildi ve test edildi.

- ▶️ [Canlı demo](https://dene.numexai.com.tr/numex-cam-kanat/)
- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/numex-cam-kanat) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/numex-cam-kanat) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `web sitesi şablonu` · `tanıtım sayfası` · `landing page` · `template` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
