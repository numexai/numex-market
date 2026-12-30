# Büyükada Oyun Salonu

Tek sayfadan açılan üç küçük oyun (Vapur, Martı, Âşıklar Tepesi) ve hepsinin skorunu toplayan ortak bir salon: giriş sayfası, oyuncu adı, skor sunucusu, günün en iyileri tablosu. Ada havası: akşamüstü, çamlar, deniz, vapur (atölyede üretilmiş `salon/assets/ada-aksam.png`).

## Açmak / çalıştırmak

```
node salon/server.js
```

→ http://localhost:4173 (port `PORT` ortam değişkeniyle değişir; varsayılan 4173). Sunucu bağımlılık istemez, Node 20+ ile çalışır. Açık kaldığı sürece üç oyun da aynı adresten aynı anda sunulur:

- http://localhost:4173/ → salon (giriş sayfası)
- http://localhost:4173/vapur/ → Vapur
- http://localhost:4173/marti/ → Martı
- http://localhost:4173/asiklar/ → Âşıklar Tepesi

Her oyun ayrıca tek başına da açılabilir: `vapur/index.html` gibi tek dosya, internet gerektirmez (çift tıkla: skor doğrudan bildirilemez, salon sayfası üzerinden açınca bildirilir).

## Klasör düzeni

```
salon/                 salon sunucusu ve giriş sayfası
  server.js            HTTP sunucu + skor API'si (bağımlılık yok, CommonJS)
  index.html           giriş sayfası: üç kapı, oyuncu adı, günün en iyileri tablosu, oyun katmanı (iframe)
  assets/ada-aksam.png atölyede üretilen Büyükada akşamüstü afişi
  veri/skorlar.json    skor kayıt defteri (sunucu yazar; ilk çalıştırmada kendisi oluşturur)
  package.json         "type": "commonjs" (üst klasördeki package.json "module" olduğu için şart)
  test/server.test.js  sunucu + tablo hesabı testleri (node --test)
  test/deneme-oyuncusu.js  5 dakika rastgele skor gönderen deneme oyuncusu
  test/siralama-kontrol.js  diskteki kayıtlardan tabloyu bağımsız hesaplayıp API ile karşılaştırır
  test/deneme-temizle.js    "Deneme Oyuncusu" (ya da --onek ile verilen ad) skorlarını API'den siler
vapur/index.html       Vapur oyunu (tek dosya, bağımsız)
marti/index.html       Martı oyunu (tek dosya, bağımsız)
asiklar/index.html     Âşıklar Tepesi oyunu (tek dosya, bağımsız)
vapur|marti|asiklar/test/   her oyunun sözleşme testleri (node --test <klasör>/test)
OYUN-SOZLESMESI.md     üç oyunun uyduğu ortak sözleşme (skor bildirimi, kancalar, kontroller)
```

## Skor akışı (kısa)

1. Oyuncu adı giriş sayfasında yazılır, `localStorage["buyukada_oyuncu"]` olarak saklanır (oyun iframe'leri aynı kökenden okur).
2. Kapıya basılınca oyun `/${oyun}/` adresinden tam ekran katman (iframe) içinde açılır; "← Salona dön" ile kapanır.
3. Tur bitince oyun `POST /api/skor` `{ oyun, oyuncu, skor }` gönderir (dosyadan açıldıysa `postMessage` yedeği; salon sayfası iletir). Yanıt: `201 { ok, skor }`.
4. `GET /api/skorlar` günün tablosunu döner: her oyunda oyuncunun en iyi skoru (10 satır), genel sıralama = üç oyundaki en iyilerin toplamı (20 satır). Eşitlikte önce başaran üstte.
5. `GET /api/saglik` oyunların varlığını, `DELETE /api/skorlar?oyuncu=AD` bir oyuncunun tüm skorlarını bildirir.

Ayrıntılı sözleşme: `OYUN-SOZLESMESI.md`.

## Testler ve deneme araçları

```
node --test salon/test/server.test.js     # sunucu + tablo hesabı (8 test)
node --test vapur/test                    # Vapur sözleşme testleri (12)
node --test marti/test                    # Martı (13)
node --test asiklar/test                  # Âşıklar Tepesi (14)

node salon/test/deneme-oyuncusu.js --sure 300000   # 5 dk rastgele skor (Deneme Oyuncusu, 2, 3)
node salon/test/siralama-kontrol.js                # tablo sıralaması doğru mu (çıkış kodu 1 = hata)
node salon/test/deneme-temizle.js                  # deneme skorlarını sil
```

## Nasıl değiştirilir

- **Yeni oyun eklemek:** `OYUN-SOZLESMESI.md`'deki kurallara uyan bir klasör (`<ad>/index.html`) koy; `salon/server.js` içindeki `OYUNLAR`/`OYUN_ADLARI` listesine ekle, `salon/index.html`'e bir kapı kartı ve tablo sütunu ekle.
- **Görünüm/renk:** `salon/index.html` başındaki `:root` değişkenleri (kızıl, altın, krem, deniz) ve `.kapi[data-oyun]` renkleri.
- **Tablo kuralları:** `salon/server.js` → `gunlukTablo()`; testleri `salon/test/server.test.js`.
- **Oyun içerikleri:** ilgili `<oyun>/index.html` tek dosya; tarayıcıda yenilemek yeter, sunucuyu yeniden başlatmak gerekmez.

## Açık kalanlar

- Gerçek telefon/dokunmatik ekranda parmakla oynama denenmedi; dokunma kodu ve düğme boyutları testlerle ve masaüstü tarayıcıda ölçüldü.
- Deneme oyuncusu ve oyun yazarlarının bıraktığı test skorları temizlendi; tabloda şu an yalnızca ustabaşının test turları (Ustabaşı) duruyor.
- Sesler (WebAudio) kodla üretiliyor; sessiz ortamda duyulabilirlik/estetik kulakla kontrol edilmedi.

## Ayrı iş: oyun müziği

Bu projenin dışında, kardeş klasör `../muzik/` içinde 45 sn'lik müzik iki hâlde (sakin / hareketli) ve çalar sayfası (`calar.html`) ayrı bir iş olarak üretildi; bu projeye bağlanmadı.

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/buyukada-oyun-salonu) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/buyukada-oyun-salonu)

**Kategori:** Oyunlar · Numex AI tarafından otonom üretildi ve test edildi.

- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/buyukada-oyun-salonu) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/buyukada-oyun-salonu) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `tarayıcı oyunu` · `html5 oyun` · `browser game` · `html5 game` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
