# Kazan Başı — Esnaf Lokantası Sipariş Sistemi

40 masalı bir esnaf lokantası için tek sunucuda çalışan dört ekranlı sistem:

| Ekran | Adres | Kim kullanır |
|---|---|---|
| Ana sayfa / tanıtım | `/` | Herkes (kahraman fotoğraf: bakır kazanlar) |
| Müşteri menüsü (telefon) | `/menu.html?masa=40` | Masa başındaki müşteri (masa no karekoddan gelir) |
| Mutfak ekranı | `/mutfak.html` | Mutfak (Yeni / Hazırlanıyor / Hazır sütunları, dakika sayacı, 15 dk kırmızısı, sesli uyarı) |
| Garson tableti | `/garson.html` | Garson (40 masa planı, masa detayı, hesap kapatma: nakit/kart, eşit veya tutarla bölme) |
| Patron paneli | `/patron.html` | Patron (ciro, top 10 yemek, saatlik yoğunluk, tükendi/fiyat yönetimi, geçmiş 7 gün) |
| Karekod sayfası | `/qr.html` | 40 masanın karekodu (`/api/qr/<masa>.svg`) |

## Nasıl açılır / çalıştırılır

Gereksinim: Node.js (18+; geliştirmede 24 kullanıldı).

```powershell
npm install          # tek bağımlılık: qrcode
npm start            # http://localhost:4600
npm test             # sunucu + istemci testleri (node --test)
```

- Portu değiştirmek için: `$env:PORT=5000; npm start` (ya da `KAZAN_PORT`).
- Veri dosyası: `data/db.json` (yoksa örnek gün tohumuyla `lib/seed.js` üretir).
  Farklı veri klasörü: `KAZAN_DATA=C:\yol\data`.
- Sunucu verisi diske her değişiklikte atomik yazar (`.tmp` + rename); yeniden başlayınca açık siparişler, ödemeler ve geçmiş yerinde kalır.
- Ekranlar birbirini Sunucu Üzerinden Gönderilen Olaylar (SSE, `/api/olaylar`) ile sayfa yenilemeden görür: yeni sipariş, durum değişimi, hesap kapatma, menü (tükendi/fiyat) değişimi.

> Not: Sistem tek mekân yerel ağı için tasarlandı; kimlik doğrulama yoktur. `/api/patron/*` dahil tüm uçlar adresi bilen herkese açıktır — internete bakan bir sunucuya konmamalı ya da önüne yetkilendirmeli bir vekil konmalıdır.

## Dosya düzeni

```
server.js            Tek dosya Node sunucu: REST API, SSE, statik sayfalar, kalıcı JSON
lib/logic.js         İş kuralları: masa durumu, hesap, ödeme planı (bölme), gün özeti
lib/seed.js          Örnek gün tohumu: 5 kategori, 30 yemek, 40 masa, 7 gün geçmiş, açık siparişler
data/db.json         Canlı veri (sunucu tarafından yazılır; git'e girmez)
index.html           Tanıtım + dört ekrana giriş
menu.html            Müşteri menüsü (telefon)
mutfak.html          Mutfak ekranı
garson.html          Garson tableti
patron.html          Patron paneli
qr.html              40 masa karekodu
assets/css/app.css   Ortak stiller
assets/js/common.js  İstemci yardımcıları (istek, canlı bağlantı, biçimleme)
assets/img/          Kahraman fotoğraf + yemek fotoğrafları (assets/menu/)
test/api.test.js     Sunucu API testleri (node --test)
test/client.test.js  common.js KB.istek sözleşmesi testleri
```

## API özeti

- `GET /api/health` yerine `GET /api/saglik` → `{ ok: true }`
- `GET /api/menu` — kategoriler + ürünler (mevcut, fiyat, yarimFiyat, resim)
- `PATCH /api/menu/:id` — `{ mevcut?: boolean, fiyat?: number, yarimFiyat?: number|null }` (açık siparişlerin fiyatı değişmez; `tur: "menu"` yayını)
- `GET /api/masalar` — 40 masanın durumu (`bos | dolu | hesap | hazir`) + tutar
- `GET /api/masalar/:no` — masa durumu + açık hesap + siparişler
- `POST /api/masalar/:no/hesap-iste` · `POST /api/masalar/:no/hesap-iptal`
- `POST /api/masalar/:no/ode` — `{ yontem: "nakit"|"kart" }` tek ödeme; `{ mod: "esit", parca: N, parcaYontemleri? }` eşit bölme; `{ parcalar: [{ tutar, yontem }] }` tutarla bölme
- `POST /api/siparisler` — `{ masa, not?, kalemler: [{ urunId, porsiyon: "tam"|"yarim", adet, not? }] }`
- `GET /api/siparisler?durum=` · `POST /api/siparisler/:id/durum` — `{ durum: "hazirlaniyor"|"hazir"|"teslim" }` (adım atlanamaz, 409)
- `GET /api/mutfak` — aktif siparişler (yeni/hazırlanıyor/hazır)
- `GET /api/patron/gun?gun=YYYY-AA-GG` · `GET /api/patron/gunler` — ciro, top 10, saatlik yoğunluk, ödemeler
- `GET /api/qr/:masa.svg` — masanın menü adresine karekod
- `GET /api/olaylar` — SSE (`event: degisti`, `tur`: siparis/masa/odeme/menu)

## Nasıl değiştirilir

- **Yeni yemek / fiyat / kategori:** `lib/seed.js` (tohum) ya da çalışırken patron paneli → Menü Yönetimi. Fotoğrafı `assets/menu/` altına koyup ürünün `resim` alanını güncelleyin.
- **İş kuralı (ödeme bölme, masa durumu, gün özeti):** `lib/logic.js`; yeni kuraldan sonra `npm test` çalıştırın.
- **Yeni uç:** `server.js` içindeki `api()` fonksiyonuna ekleyin; yazma uçlarında `kaydet()` + `yayinla(tur)` çağırmayı unutmayın.
- **İstemci istekleri:** sayfalar `KB.istek(url, { yontem, govde })` kullanır; `assets/js/common.js` `yontem` → `fetch` `method` çevirisini yapar (test/client.test.js bunu korur).
- **Tohum veriyi sıfırlama:** sunucuyu durdurup `data/db.json` dosyasını silin; bir sonraki açılışta örnek gün yeniden üretilir.

## Bilinen açık noktalar

- Kimlik doğrulama / rol ayrımı yoktur (yerel ağ kullanımı varsayıldı).
- Sesli uyarı tarayıcı kuralı gereği mutfak ekranında bir kez "Sesi Aç" dokunuşu ister.
- Gelecek günler / çok şubeli yapı kapsam dışı.

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/esnaf-lokantasi) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/esnaf-lokantasi)

**Kategori:** Web / OS · Numex AI tarafından otonom üretildi ve test edildi.

- ▶️ [Canlı demo](https://dene.numexai.com.tr/esnaf-lokantasi/)
- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/esnaf-lokantasi) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/esnaf-lokantasi) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `web işletim sistemi` · `web masaüstü` · `web os` · `web desktop` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
