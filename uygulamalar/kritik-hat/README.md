# KRİTİK HAT

Etkinlik prodüksiyon ekipleri için **canlı iş haritası**. Tablo değil: yakınlaşıp uzaklaşılabilen, düğümleri sürüklenebilen, bağlantıları bakır hatlarla çizilmiş bir saha haritası. Bir iş tamamlandığında etkisi bağlantı boyunca görünür: hattı kısa bir kehribar sinyal yürür, ardından işin neden hazır olduğu (ya da hâlâ neden kilitli olduğu) yazılı olarak söylenir.

> Görsel yön: grafit zemin, fildişi yazı, bakır bağlantılar, tek kehribar vurgu. Harici kod, görsel, kart şablonu veya kamera koreografisi kullanılmadı; bütün hesap ve çizim bu depodadır.

## Nasıl açılır

Kurulum ve derleme adımı yoktur; statik dosyalardır. `file://` ile doğrudan açmak yerine küçük bir yerel sunucuyla açın (ES modülleri için gerekir):

```powershell
npm start            # python -m http.server 4173
# ya da sunucusuz:
npx serve .
```

Ardından tarayıcıda `http://127.0.0.1:4173` adresine gidin. Depo geliştirme sırasında `http://127.0.0.1:4173` üzerinde bu komutla çalıştırıldı.

## Ne yapar

- **Canlı iş haritası (masaüstü):** 8 işlik “Fuar Açılışı” örneği. Grafit zemin üzerinde grafik düğümler, bakır konektör eğrileri, kritik hat vurgusu, yakınlaştırma/uzaklaştırma (tekerlek, düğmeler, “Ekrana sığdır”), boşlukta sürükleyerek kaydırma, düğümü fareyle taşıma.
- **Görev ayrıntısı:** Bir düğüme tıklayınca sağ panelde sorumlu (atanabilir), süre (gün, adımlayıcı), en erken başlama ve planlanan bitiş tarihi, açılış tahmini, önkoşullar (ekle/kaldır) ve bu işi bekleyen işler görünür.
- **Çok önkoşullu hazırlık:** Prova hem *Ses sistemi* hem *LED kurulumu* bekler. Ses bitince Prova kilitli kalır ve nedeni gösterilir; LED de bitince iki koldan gelen sinyal Prova düğümünde birleşir ve Prova “Hazır” olur. Bir işin hazır sayılması için bütün önkoşullarının bitmesi gerekir.
- **Döngü reddi:** Döngü oluşturan bağlantı (ör. LED → Salon) reddedilir; gerekçe tam zincirle yazılır: “Bağlantı reddedildi: LED kurulumu → Salon teslimi → Elektrik hattı → LED kurulumu döngüsü oluşur.” Durum değişmez.
- **Süre değişimi ve etki:** LED süresi 2 → 4 güne çıkarılınca bağlı işlerin en erken tarihleri ve açılış tahmini anında yeniden hesaplanır: açılış 26 Aralık → 28 Aralık, kayma LED, Prova, Müşteri onayı ve Kapı açılışı için gün gün listelenir.
- **Sorumlu atama, görev ekleme, bağlantı kurma/silme, durum değiştirme:** Hepsi gerçek veri değiştirir; sonuç kullanıcının işleminden hesaplanır, hazır animasyon yoktur. Yeni görev boş bir konuma yerleşir; seçilen önkoşullara göre “Hazır” ya da “Kilitli” başlar.
- **Değişiklik geçmişi:** Her durum, süre, sorumlu, görev ve bağlantı değişikliği zaman damgalı olarak kaydedilir (sağ üstteki “Geçmiş” düğmesi).
- **Kalıcılık:** Plan, konumlar ve geçmiş `localStorage` içinde `kritik-hat:v1` anahtarıyla saklanır; sayfa yenilenince aynen geri yüklenir. Bozuk/eski kayıt temiz örnek projeye döner.
- **Telefon (< 820 px):** Aynı veriden “Şimdi neyi bekliyoruz?” listesi. En üstte engeldeki işler ve her birinin tam olarak kimi beklediği, altında şimdi başlatılabilecek/bitirilebilecek işler, en sonda tamamlananlar. Karttan “Başlat/Bitir” yapılır; karta dokununca ayrıntı alt sayfa olarak açılır.
- **Sıfırlama:** Sağ üstteki dairesel ok düğmesi onay isteyerek örnek projeyi ilk günkü hâline döndürür.

## Örnek proje: Fuar Açılışı

Başlangıç: **18 Aralık 2026 (Cuma)** · ilk açılış tahmini: **26 Aralık 2026 (Cumartesi)** · 9 takvim günü.

| # | İş | Sorumlu | Süre | Önkoşul |
|---|----|---------|------|---------|
| 1 | Salon teslimi | Mekân Ekibi | 1 | — |
| 2 | Elektrik hattı | Mert Kaya | 2 | Salon teslimi |
| 3 | Sahne kurulumu | Deniz Aksoy | 3 | Salon teslimi |
| 4 | Ses sistemi | Barış Demir | 2 | Elektrik hattı |
| 5 | LED kurulumu | Ece Yıldırım | 2 | Elektrik hattı, Sahne kurulumu |
| 6 | Prova | Selin Arslan | 1 | Ses sistemi, LED kurulumu |
| 7 | Müşteri onayı | Müşteri Temsilcisi | 1 | Prova |
| 8 | Kapı açılışı | Selin Arslan | 1 | Müşteri onayı |

Örnek, 1–3 tamamlanmış olarak başlar; böylece kullanıcı doğrudan imza akışına geçebilir: **Ses sistemi → Doğrudan bitir** (Prova hâlâ kilitli, “LED kurulumu bekleniyor”), ardından **LED kurulumu → Doğrudan bitir** (Prova hazır, iki kol birleşir), ardından LED süresini **4 gün** yapın (açılış 28 Aralık’a kayar).

## Dosya düzeni

```
kritik-hat/
├─ index.html            Tek sayfa: üst şerit, harita, paneller, modallar, mobil kök
├─ styles.css            Tasarım sistemi ve duyarlı kurallar
├─ package.json          test ve start betikleri (bağımlılık yok)
├─ assets/
│  ├─ fonts.css          Yerel yazı tipleri (@font-face)
│  └─ fonts/             Barlow Condensed, Manrope, IBM Plex Mono (woff2, TR kapsamlı)
├─ src/
│  ├─ engine.js          Saf planlama motoru: tarih, forward pass, kritik hat, hazırlık, döngü, eylemler
│  ├─ sample.js          Örnek proje (Fuar Açılışı), ekip listesi, depolama anahtarı
│  ├─ storage.js         localStorage okuma/yazma ve doğrulama
│  └─ app.js             Arayüz: harita çizimi, sürükleme, pan/zoom, paneller, formlar, sinyal animasyonu
├─ test/
│  ├─ engine.test.mjs    11 motor testi (imza akışı, döngü, çok önkoşul, süre etkisi…)
│  └─ storage.test.mjs   3 depolama testi (kalıcılık, bozuk kayıt, sıfırlama)
├─ market/
│  └─ kapak.html         Market kapağı (1200×750) — tarayıcıda açılıp PNG alınabilir
└─ teslim/
   ├─ market-kapagi.png  Market kapağının 1200×750 PNG çıktısı
   └─ ekranlar/          Tarayıcı doğrulamasında alınan ekran görüntüleri
```

## Veri modeli ve kurallar

```mermaid
flowchart LR
  S[salon\nSalon teslimi] --> E[elektrik\nElektrik hattı]
  S --> H[sahne\nSahne kurulumu]
  E --> SS[ses\nSes sistemi]
  E --> L[led\nLED kurulumu]
  H --> L
  SS --> P[prova\nProva]
  L --> P
  P --> O[onay\nMüşteri onayı]
  O --> A[acilis\nKapı açılışı]
```

- **Tarih hesabı (forward pass):** Her işin en erken başlangıcı, önkoşullarının en geç bitişinin ertesidir. Bitiş = başlangıç + süre − 1. Günler takvim günüdür; gösterim Türkçe, saat dilimi Europe/Istanbul.
- **Kritik hat:** Açılış gününü belirleyen iş ve bağlantı zinciri. Tampon (float) = açılışın işin en geç bitişinden ne kadar sonra olduğu. Örnekte kritik zincir: Salon → Sahne → LED → Prova → Onay → Kapı açılışı; Elektrik hattı ve Ses sistemi 1 gün tamponludur.
- **Hazırlık durumu:** `done` (tamam), `active` (devam), `ready` (planlanan + tüm önkoşullar tamam), `blocked` (planlanan + en az bir önkoşul bitmemiş). Kilitli iş başlatılamaz, bitirilemez.
- **Geri alma kuralı:** Tamamlanmış bir iş, başlamış ya da tamamlanmış bir ardılı varken planlanana geri alınamaz; önce ardıl geri alınır. Bu, “biten işin etkisi” tutarlılığını korur.
- **Bağlantı ekleme kuralları:** Kendine bağlantı, mükerrer bağlantı, döngü (DFS ile geri yol) ve başlamış/tamamlanmış hedefe yeni önkoşul ekleme reddedilir; her red gerekçe metniyle döner.
- **Geçmiş:** `state.history` dizisi; her kayıtta `at`, `type`, `title`, `detail`. En fazla 300 kayıt tutulur.
- **Depolama:** Tek anahtar `kritik-hat:v1`; `storage.js` içindeki `isValidState` yapıyı, sürümü ve döngüsüzlüğü doğrular.

## Motoru değiştirmek

Bütün plan mantığı `src/engine.js` içindedir ve DOM’dan bağımsızdır; arayüz yalnızca bu fonksiyonların döndürdüğü yeni `state` nesnesini ve sonuç raporlarını (`newlyReady`, `stillBlocked`, `pulseEdges`, `shifted`, `delta`…) kullanır. Yeni bir kural eklerken:

1. Kuralı `engine.js` içinde saf fonksiyon olarak yazın (girdiyi değiştirmeden klonlayıp yeni durum döndürün).
2. `test/engine.test.mjs` içine kuralı kanıtlayan bir test ekleyin.
3. Gerekirse `src/app.js` içinde sonuç raporunu bildirime/geçmişe bağlayın.

Testler:

```powershell
npm test     # node --test test/engine.test.mjs test/storage.test.mjs
```

Son durum: **14/14 test yeşil.**

## Tarayıcıda doğrulanan akış

Aşağıdaki akış `http://127.0.0.1:4173` üzerinde gerçek tıklamalarla yürütüldü ve ekran görüntüleriyle kaydedildi (`teslim/ekranlar/`):

1. **Başlangıç:** 8 iş, 9 bağlantı, açılış 26 Aralık 2026; Ses ve LED “Hazır”, Prova “Kilitli”.
2. **Ses sistemi → Doğrudan bitir:** Prova kilitli kalır; bildirim “Prova hâlâ kilitli — LED kurulumu bekleniyor” der. Prova paneli kilitli durumu ve nedenini gösterir, “Önkoşul bekliyor” düğmesi pasiftir.
3. **LED kurulumu → Doğrudan bitir:** Bildirim “Prova artık hazır — Tüm önkoşulları tamamlandı: Ses sistemi, LED kurulumu.” Prova düğümü hazır olur; Ses→Prova ve LED→Prova hatlarında kehribar sinyal koşar.
4. **LED süresi 2 → 4 gün:** Açılış 26 Aralık → 28 Aralık (+2 gün); LED 22–25 Ara, Prova 26 Ara, Onay 27 Ara, Kapı açılışı 28 Ara olarak yeniden hesaplanır.
5. **Döngü reddi:** Bağlantı kur: LED kurulumu → Salon teslimi → “Bağlantı reddedildi: LED kurulumu → Salon teslimi → Elektrik hattı → LED kurulumu döngüsü oluşur.” Bağlantı sayısı 9’da kalır.
6. **Yenileme:** Sayfa yenilendikten sonra açılış 28 Aralık, LED süresi 4 gün/tamam, Prova hazır, kritik zincir Salon → Sahne → LED → Prova → Onay → Kapı ve 7 kayıtlık geçmiş aynen gelir.
7. **Görev ekleme / taşıma / sorumlu / bağlantı:** “Jeneratör kontrolü” (Mert Kaya, 2 gün, önkoşul Elektrik) eklendi; haritada boş konuma düştü, “Hazır” oldu. Sürüklenerek taşındı ve konumu kaydedildi (56,104 → 157,272). Sorumlusu Deniz Aksoy yapıldı. Önkoşul olarak Prova eklenince “Kilitli” oldu, kaldırılınca yeniden “Hazır” oldu.
8. **Telefon (390×844):** “Şimdi neyi bekliyoruz?” listesi; kilitli işler “Beklediği” alanıyla, hazır işler “Başlat/Bitir” düğmeleriyle görünür. Prova başlatılıp bitirilince Müşteri onayı hazır olur; Kapı açılışı onu beklemeye devam eder. Karta dokununca ayrıntı alt sayfa olarak açılır.

## Bilinen sınırlar / açık kalanlar

- Veri yalnızca tarayıcının `localStorage`’ında tutulur; hesaplar arası eşitleme, kullanıcı hesabı veya sunucu yoktur (kapsam gereği).
- Bağlantılar fareyle çizilmez; “Bağlantı kur” ile iki uç seçilir veya görev panelinden önkoşul eklenir/kaldırılır. Bağlantı çizgisinin kendisi tıklanabilir değildir.
- Sürükleme yalnızca düğümü taşır; ızgara veya otomatik hizalama yoktur.
- Proje adı, başlangıç tarihi ve hedef iş (Kapı açılışı) örnekte sabittir; arayüzde düzenlenmez.
- Mobil görünüm aynı veriyi listeler; harita çizimi yalnızca ≥ 820 px genişlikte çalışır.
- **Yayınlama yapılmadı** (kullanıcı isteği): dağıtım, uzak depo veya yayın dosyası yoktur. Yerel önizleme `http://127.0.0.1:4173` adresindedir.
- Yerel sunucu, teslim sırasında `npm start` ile yeniden başlatılabilir.

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/kritik-hat) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/kritik-hat)

**Kategori:** Araçlar · Numex AI tarafından otonom üretildi ve test edildi.

- ▶️ [Canlı demo](https://dene.numexai.com.tr/kritik-hat/)
- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/kritik-hat) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/kritik-hat) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `ücretsiz araç` · `online araç` · `web tool` · `utility` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
