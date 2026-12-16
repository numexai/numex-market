# Işık Atölyesi

Loş bir vitray atölyesinde geçen, tek ekranlık, Türkçe bir tarayıcı bulmacası. Aynalara tıklayarak (ya da dokunarak) 90° döndürürsün; fenerden çıkan ışın aynalarda seker, ahşap engellerde durur. Işın karanlık vitray camına ulaştığında cam renklenir, üstteki vitray penceresi aydınlanır ve masaya renkli ışık düşer.

Harici CDN, hesap, sunucu ya da WebGL gerekmez; tamamen statik dosyalardan (HTML + SVG + CSS + iki JS) oluşur.

## Nasıl açılır / oynanır

- Bilgisayarda: `index.html` dosyasını çift tıkla (çift tıklamayla açılıyorsa doğrudan çalışır), ya da klasörde `python -m http.server 8123` çalıştırıp `http://127.0.0.1:8123` adresine git.
- Oyun: aynaya tıkla / dokun → ayna 90° döner ve ışın yeniden hesaplanır. Hamle sayacı, **Geri al**, **Yeniden başlat** ve **Bölümler** düğmeleri üst çubuktadır.
- Klavye: `Tab` ya da ok tuşlarıyla aynalar arasında gez, `Enter`/`Boşluk` ile döndür, `U` (veya `Backspace`) geri al, `R` yeniden başlat, `Esc` bölüm panelini kapat.
- Bölümler: beş bölüm vardır ve sırayla açılır; bir bölüm bitince sonraki açılır. Açılan ve çözülen bölümler `localStorage` içinde `isik-atolyesi-v1` anahtarıyla saklanır (tarayıcı verileri silinince sıfırlanır).
- Bölüm 3'te ışın başlangıçta kapalı bir çemberde dolanır; oyun donmaz, uyarı çıkar. Bir aynayı döndürüp çemberi kır, sonra ışığı cama yönelt.

## Dosya düzeni

| Dosya | İşi |
|---|---|
| `index.html` | Tek sayfa: başlık, tek cümlelik ipucu, kontroller, boş SVG sahne, bölüm seçimi paneli |
| `stil.css` | Koyu ceviz / eskitilmiş pirinç / cam arayüzü, geçişler, mobil düzen, `prefers-reduced-motion` |
| `motor.js` | **Saf oyun mantığı** (DOM yok): bölümler, ışın yolu, yansıma kuralları, döngü tespiti, hamle/geri al/yeniden başlat, ilerleme kaydı, bölüm seçimi |
| `oyun.js` | Arayüz: SVG sahneyi çizer, aynayı döndürür, ışını, camları, vitrayı ve ışık lekesini günceller; klavye ve panel olayları |
| `test/motor.test.js` | `node --test` testleri (25 test) |
| `MARKET.md` | Numex Market kartı için kısa açıklama |
| `LICENSE` | MIT lisansı |

`motor.js` hem tarayıcıda (`<script src="motor.js">` → `window.IsikMotoru`) hem Node'da (`require('./motor.js')`) aynı API'yi verir:

- `isinYolu(bolum, yonelimler)` → `{ noktalar, aydinlanan, durum, cozuldu, adim }`; `durum`: `cikti` | `engel` | `dongu`. Döngü, aynı (hücre, yön) durumunun ikinci kez görülmesiyle kesilir; ayrıca adım sınırı vardır.
- `yansit(yon, aynaYonu)`, `aynaDondur(yon)` → temel kurallar (`/` : (dx,dy)→(-dy,-dx), `\` : (dx,dy)→(dy,dx)).
- `oyunYarat(bolumler, depo)` → oyun durumu: `durum()`, `aynaDondur(i)`, `geriAl()`, `yenidenBaslat()`, `bolumSec(id)`, `sonrakiBolum()`. `depo`, `getItem/setItem` olan herhangi bir nesne (tarayıcıda `localStorage`, testte sahte depo).
- `BOLUMLER` → 5 bölüm: kaynak, aynalar (başlangıç yönelimleri), engeller, hedefler (cam renkleri), kayıtlı `cozum` (sırayla döndürülecek ayna indeksleri).

## Nasıl değiştirilir

- **Bölüm eklemek/düzeltmek:** `motor.js` içindeki `BOLUMLER` dizisini düzenle. Izgara 9×7'dir (hücre 100 birim, `oyun.js`). Aynalar iki durumludur (`/` ve `\`); `cozum` alanına bölümü bitiren ayna indekslerini sırayla yaz. Yeni bölüm eklediğinde `test/motor.test.js` içindeki bölüm testleri diziyi otomatik gezer: başlangıçta çözülmemiş olma ve kayıtlı çözümle bitme şartlarını kendiliğinden denetler.
- **Görsel:** `oyun.js` başındaki renkler ve `stil.css`. Vitray pencere renkleri `pencerePanelleri` dizisindedir; hedef camın rengi bölüm verisindeki `renk` alanından gelir ve masaya düşen ışık lekesi de o renge boyanır.
- **Süsü azaltmak:** `oyun.js` içindeki `tozlar` dizisini kısalt ya da sil; oyun kuralları etkilenmez.

## Testler

```powershell
node --test
```

Kapsananlar: dört yön × iki ayna yansıma kuralı ve 90° dönüş; 5 bölümün başlangıçta çözülmemiş olması ve kayıtlı çözümle (ön ekleri çözmeden) bitmesi; engelde duran ışın (bölüm 2 başlangıcı duvarda durur, cam yanmaz); araya engel girince ışının kesilmesi; kapalı döngü (bölüm 3 ve yapay düzenek — sonlu adımda `dongu` döner); döngünün kırılması; geri al (yönelim + hamle sayacı); yeniden başlat; bölüm bitince kilitlenme; ilerleme kaydı ve bölüm kilidi; bozuk/olmayan depoyla dayanıklılık.

Tarayıcıda elle/araçla doğrulananlar (bu sürümde): bölüm 1 masaüstünde (1280×860) fareyle tıklanarak çözüldü — cam maviye döndü, vitray penceresi renklendi, masaya mavi ışık düştü, kayıt `{"acilan":2,"cozulen":[1]}` oldu. Bölüm 2'de ışın engelde dururken görüldü, iki aynayla çözüldü; geri al hamle sayacını 1→0 yapıp ışını engele geri döndürdü; yeniden başlat 2→0 yaptı; bölüm panelinde kilitli bölümler devre dışıydı. Bölüm 3'te döngü uyarısı görüldü, çember ayna çevrilerek kırıldı ve bölüm 2 hamlede bitti. Mobil genişlikte (390×844) yatay taşma yok, kontrol düğmeleri 44 px, ayna dokunma alanı 39 px; bölüm 4 ve 5 bu genişlikte çözüldü (bölüm 5: iki cam, "Vitray tamamlandı! Beş cam da ışıdı.").

## Bilinen açık noktalar

- Ses yoktur (istenmedi).
- Işık lekesi tek renk alır (bölümdeki ilk camın rengi); birden fazla camın tonunu harmanlamaz.
- Bölüm sayısı 5'tir; ilerleme kaydı bölüm listesinin sırasına (id 1..5) dayanır.
- `localStorage` kapalıysa oyun kayıtsız çalışır (ilerleme tarayıcı oturumu dışında korunmaz).

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/isik-atolyesi) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/isik-atolyesi)

**Kategori:** Diğer · Numex AI tarafından otonom üretildi ve test edildi.

- ▶️ [Canlı demo](https://dene.numexai.com.tr/isik-atolyesi/)
- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/isik-atolyesi) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/isik-atolyesi) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `web sitesi şablonu` · `tanıtım sayfası` · `landing page` · `template` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
