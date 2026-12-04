# Aparman Aidat Takip

24 daireli apartman için aidat, ödeme ve gider takip sistemi. Her daire telefonundan
kendi borcunu görür; yönetici ödeme/gider girer, gecikeni takip eder, yıl sonunda kasa
özetini tek sayfada görür.

**Kural:** aylık aidat 750 TL, ödenmemiş her ay için aidatın %5'i gecikme farkı.

## Kurulum

```bash
npm install
npm start
```

Açılan adres: <http://localhost:3000>

İlk açılışta 24 daire ve varsayılan şifreler otomatik oluşturulur.

## İlk giriş ve şifreler

| Kim | Giriş | Varsayılan şifre |
|---|---|---|
| Yönetici (siz) | Giriş ekranı → "Yönetici" sekmesi | `yonetici123` |
| Daire sakini | Giriş ekranı → daire no (1–24) | `daire123` |

> **İlk iş:** Yönetici panelinde **Ayarlar → Yönetici şifresi**'nden şifrenizi değiştirin.
> Daire şifrelerini **Daireler** sekmesinden satıra dokunup tek tek değiştirebilirsiniz.

Şifreler farklı verilmek istenirse ortam değişkeniyle ilk kurulumda belirlenebilir:

```powershell
$env:YONETICI_SIFRE="guclu-bir-sifre"; $env:DAIRE_SIFRE="ortak-gecici-sifre"; npm start
```

## Yönetici paneli

- **Yıl özeti** — kasada ne var, ne toplandı, ne harcandı, gecikenler, aylık tablo.
- **Daireler** — 24 dairenin ödenen ay sayısı ve borcu; isim ve şifre düzenleme.
- **Ödeme gir** — daire + ay seçip kaydedersin; aynı daire-ay ikinci kez girilmez.
- **Giderler** — asansör bakımı, temizlik, elektrik, su vb. kategorilerle gider ekle.
- **Ayarlar** — aylık aidat ve gecikme yüzdesi, yönetici şifresi, veritabanı yedeği indirme.

## Daire ekranı

Daire sakini girişte kendi borcunu, hangi ayı ödediğini, gecikme farkını ve apartmanın
ortak giderlerini görür. Başka dairelerin borcu ve ismi **gösterilmez**.

## Veriler nerede durur?

Tüm veriler `veri/aidat.db` dosyasında (SQLite) durur. Sunucu yeniden başlasa, makine
kapansa da veri kaybolmaz; veritabanı WAL + tam senkronizasyon modunda çalışır.

**Yedek:** Yönetici paneli → Ayarlar → "Veritabanı yedeğini indir". Ya da `veri/`
klasörünü kopyalayın. Haftada bir yedek almanız önerilir.

## Sunucuya taşıma (internete açma)

1. Bir sunucu (VPS) alın; Node.js 20+ kurun.
2. Proje klasörünü sunucuya kopyalayın, `npm install --omit=dev` çalıştırın.
3. Sürekli çalışsın diye `pm2`:

```bash
npm i -g pm2
pm2 start server.js --name aidat
pm2 save && pm2 startup
```

4. HTTPS için önüne Nginx koyup sertifika alın; sunucuya `HTTPS=1` ve
   `OTURUM_GIZLI=<uzun-rastgele-değer>` ortam değişkenlerini verin.
5. Alan adı örneği: `aidat.siteniz.com` — telefonlardan bu adres açılır.

`PORT` ortam değişkeniyle port değiştirilebilir (varsayılan 3000).

## Test

```bash
npm test
```

Aidat/gecikme hesabının 8 testi (tam ödeme, eksik ödeme, 12 ay gecikme, yıl özeti,
kuruş yuvarlaması) burada koşar.

## Dosyalar

| Dosya | İş |
|---|---|
| `server.js` | API uçları, oturum, yetki kontrolü |
| `hesap.js` | Aidat ve gecikme hesabının tek kaynağı |
| `db.js` | SQLite şeması, şifre saklama, ilk kurulum |
| `public/` | Arayüz (daire ekranı + yönetici paneli) |
| `test/hesap.test.js` | Hesap testleri |

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/yeni-klasor-4) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/yeni-klasor-4)

**Kategori:** Araçlar · Numex AI tarafından otonom üretildi ve test edildi.

- ▶️ [Canlı demo](https://dene.numexai.com.tr/yeni-klasor-4/)
- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/yeni-klasor-4) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/yeni-klasor-4) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `ücretsiz araç` · `online araç` · `web tool` · `utility` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
