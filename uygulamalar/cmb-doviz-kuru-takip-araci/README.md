# TCMB Döviz Kuru Takip Aracı

Türkiye Cumhuriyet Merkez Bankası'nın (TCMB) açık kur verisiyle çalışan komut satırı aracı ve web paneli.
**Dış paket kullanmaz**: yalnızca Node.js çekirdek modülleri (`node:sqlite`, `node:http`, `node:fs`, `node:path`) ve Node 18+ ile gelen `fetch`. Anahtar gerekmez.

## Gereksinim

- Node.js **22.5 veya üzeri** (yerel önbellek `node:sqlite` kullanır). Geliştirme/doğrulama: Node v24.18.0, Windows + PowerShell.

## Paket girişi (market / önizleme)

- Giriş sayfası: kökteki **`index.html`** (veriyi `/api/kurlar`'dan çeker, sayfayı tarayıcıda çizer).
- Çalıştırılacak sunucu: **`server.js`**; `npm start` ile başlar (`PORT` ortam değişkeni, yoksa `4600`; `HOST` yoksa `0.0.0.0`).
- Uçlar: `/` ve `/index.html` (giriş sayfası), `/api/kurlar` (JSON), `/saglik` (`{"durum":"tamam","bugun":"YYYY-MM-DD"}`), `/?ssr=1` (JavaScript'siz istemciler için sunucu tarafında çizilmiş sürüm).

```powershell
npm start          # http://localhost:4600
```

## Kullanım

```powershell
node kur.js bugun                              # USD, EUR, GBP alış/satış tablosu (today.xml)
node kur.js gecmis 2026-11-03                  # o günün tüm kurları
node kur.js aralik 2026-11-01 2026-11-30 USD   # günlük USD satış kuru + en düşük / en yüksek / ortalama
node kur.js csv 2026-11-01 2026-11-30          # kurlar.csv yazar (çalışma dizinine)
node kur.js panel                              # http://localhost:4600 (KUR_PORT=4601 ile port değişir)
node kur.js yardim                             # komut özeti
```

Veri kaynakları:

- Bugün: `https://www.tcmb.gov.tr/kurlar/today.xml`
- Geçmiş gün: `https://www.tcmb.gov.tr/kurlar/YYYYMM/DDMMYYYY.xml`

## Davranış kuralları

- **Yayın olmayan günler:** Hafta sonu ve resmi tatillerde TCMB bülten yayınlamaz. Araç bu günler için sayı uydurmaz; listede `yayın yok (hafta sonu)` veya `yayın yok (resmi tatil ya da yayın günü değil)` yazar ve ortalamaya katmaz. Hafta sonu için internete hiç çıkmaz; tatil günü TCMB'nin 404 yanıtıyla anlaşılır.
- **Önbellek:** Çekilen her gün `.kur-onbellek/kurlar.sqlite` (node:sqlite) içinde saklanır; aynı gün ikinci kez internetten çekilmez. "Yayın yok" sonucu da saklanır, ağ hatası saklanmaz (internet dönünce yeniden denenir).
- **Çevrimdışı davranış:** İnternet yoksa ya da TCMB cevap vermezse araç çökmez; tek satırlık Türkçe açıklama yazar. `bugun` için saklanan en son bülteni kullanır ve "Saklanan son veri gösteriliyor" der; `aralik`/`csv` çıktısında saklanan günler `(saklanan)` diye işaretlenir.
- **Tarih denetimi:** Biçim `YYYY-AA-GG` olmalı; olmayan takvim günleri (2026-02-30) ve gelecek tarihler anlaşılır Türkçe hatayla reddedilir. Aralık komutları en fazla 60 gün kabul eder.
- **CSV:** `kurlar.csv` şu biçimde yazılır: `Tarih;Kod;Isim;Birim;Alis;Satis`, UTF-8 **BOM** (`EF BB BF`), `;` ayraç, CRLF satır sonu, ondalık virgül, tarih `GG.AA.YYYY`. Böylece Türkçe Excel'de karakterler ve sayılar bozulmaz. Yayın olmayan günler `01.11.2026;;yayın yok (hafta sonu);;;` satırıyla yer alır.

## Web paneli

`npm start` (ya da `node kur.js panel`) → `http://localhost:4600`.

- Üstte bugünün USD / EUR / GBP alış-satış kartları ve bülten tarihi.
- Altında son 30 günün USD ve EUR satış kuru çizgi grafiği: **kütüphanesiz, saf SVG**, noktaların üzerinde `<title>` ile tarih/değer ipucu, açılır günlük değer tablosu.
- Giriş sayfası `index.html`'dir: `/api/kurlar` JSON'unu alıp kartları, SVG grafiği ve tabloyu tarayıcıda çizer. Sunucu çalışmıyorsa sayfa Türkçe bir uyarı ve `npm start` ipucu gösterir.
- `/?ssr=1` aynı sayfanın sunucu tarafında çizilmiş sürümünü verir (JavaScript kapalıysa `<noscript>` ile buraya yönlenir).

## Testler

```powershell
node --test
```

26 test, tamamı internetsiz çalışır: `test/ornek.xml` örnek TCMB XML'i ve sahte `fetch` kullanılır. Kapsam: XML ayrıştırma, tarih doğrulama, hafta sonu/tatil davranışı, önbelleğin ikinci çekimi engellemesi, çevrimdışı yedek ve `(saklanan)` işareti, aralık özeti (min/max/ortalama, yayın olmayan günler hariç), CSV (BOM, `;`, CRLF, Türkçe karakter, `yayın yok`), panel SVG/HTML üretimi, kökte `index.html` varlığı ve yerel HTTP sunucusu (`/`, `/api/kurlar`, `/?ssr=1`, `/saglik`).

## Dosya düzeni

```
index.html             giriş sayfası (panel; veriyi /api/kurlar'dan alıp tarayıcıda çizer)
server.js              sunucu girişi: npm start (PORT/HOST ortam değişkenleri)
kur.js                 komut satırı girişi (bugun, gecmis, aralik, csv, panel, yardim)
lib/tarih.js           tarih doğrulama, gün adı, hafta sonu, TCMB yolu
lib/tcmb.js            today.xml / geçmiş XML indirme, ayrıştırma, önbellek + çevrimdışı akış
lib/onbellek.js        node:sqlite önbellek sınıfı (.kur-onbellek/kurlar.sqlite)
lib/rapor.js           tablo/aralık/özet biçimlendirme, CSV üretimi
lib/panel.js           HTTP sunucusu, SVG grafik, panel HTML (?ssr=1 için sunucu tarafı çizim)
test/kur.test.js       node --test testleri (internetsiz)
test/ornek.xml         örnek TCMB bülteni (USD, EUR, GBP, JPY)
```

Çalışma zamanı çıktıları (`.gitignore`'da): `.kur-onbellek/` (önbellek) ve `kurlar.csv`.

## Nasıl değiştirilir

- Yeni bir komut: `kur.js` içindeki `main` anahtarına ekle, çıktı biçimini `lib/rapor.js` içinde tut (test edilebilir olsun diye biçimlendirme saf fonksiyon).
- Desteklenen para birimleri TCMB XML'inden gelir; kısıt yok. `bugun` tablosu `lib/rapor.js` içindeki `ANA_KODLAR` dizisiyle sınırlıdır.
- Panelde seri değiştirmek: `lib/panel.js` içindeki `SERILER` dizisi (istemci tarafındaki çizici `index.html` içinde aynı mantıkla kopyalanmıştır; ikisini birlikte güncelle).
- Sunucu portu: `PORT=5000 npm start`.

## Açık kalanlar

- Bugünün bülteni TCMB tarafından gün içinde (yaklaşık 15:30 TSİ) güncellenir; bu nedenle `bugun` önbellekte bugünün kurları varsa gün içinde ikinci kez internetten çekmez (kural gereği "aynı günü iki kez çekme"). Güncel veri için `.kur-onbellek/kurlar.sqlite` içinden o günün kaydını silmek yeterlidir.
- Resmi tatil listesi kodda tutulmaz; tatil günleri TCMB'nin yanıtından (404 / boş bülten) belirlenir.
- `aralik`/`csv` istekleri en fazla 60 günle sınırlıdır; daha uzun aralık için istek reddedilir.
- SVG çizim mantığı `lib/panel.js` (SSR yedeği) ve `index.html` (istemci) içinde iki yerde durur; istemci sayfası veriyi sunucudan JSON olarak alır.

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/cmb-doviz-kuru-takip-araci) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/cmb-doviz-kuru-takip-araci)

**Kategori:** Web / OS · Numex AI tarafından otonom üretildi ve test edildi.

- ▶️ [Canlı demo](https://dene.numexai.com.tr/cmb-doviz-kuru-takip-araci/)
- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/cmb-doviz-kuru-takip-araci) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/cmb-doviz-kuru-takip-araci) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `web işletim sistemi` · `web masaüstü` · `web os` · `web desktop` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
