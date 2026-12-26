# Köpük Halı — Halı Yıkama İş Takip Programı

Köpük Halı dükkânı için tek bilgisayarda çalışan, kayıtları diske yazan iş takip programı:
müşteri ve halı kaydı, halı durumu (tahta), şoför görevleri, tahsilat, tazminat, kasa, aylık rapor
ve müşterinin telefonundan fiş numarasıyla baktığı takip sayfası.

## Nasıl açılır / çalıştırılır

Gereken: Node.js 22+ (bu makinede 24 kurulu). Ek paket gerekmez; veritabanı Node'un yerleşik SQLite'ıdır.

```
node server.js          (ya da: npm start)
```

Açılan adres: `http://localhost:3000`

- İlk açılışta **İlk kurulum** ekranı çıkar: dükkân sahibi adınızı, kullanıcı adınızı ve şifrenizi belirlersiniz.
- Şoför hesaplarını **Ayarlar → Yeni kullanıcı ekle (şoför)** bölümünden açarsınız.
- Sunucu, aynı ağdaki telefonlar için de adres yazar (ör. `http://192.168.1.x:3000/takip`).
  Müşteri takip sayfası: `/takip` — fiş numarası yazılır; yalnız o fişin halı durumları görünür,
  başka müşterinin adı/telefonu/adresi/tutarı görünmez (ad maskelidir: `A*** Y***`).
- Dükkân dışından (internetten) müşteri erişimi için programın bir sunucuya yayınlanması gerekir; bu makinede
  yalnız yerel ağ ve bu bilgisayar erişir.

Testler: `npm test` (13 uçtan uca test; API, yetki, gizlilik, kalıcılık).

## Kayıtlar nerede, nasıl yedeklenir

- Tüm kayıtlar `data/hali.db` dosyasındadır (SQLite). Program kapanınca kayıt kaybolmaz; dosyayı
  kopyalamak yedek almaktır (program kapalıyken `data/hali.db` kopyalanır).
- Oturumlar ve kullanıcılar da aynı veritabanındadır; şifreler scrypt özetiyle saklanır.

## Roller ve yetkiler

| Rol | Görebildikleri |
| --- | --- |
| Dükkân sahibi (patron) | Her şey: özet, durum tahtası, işler, müşteriler, görevler, şoför kasası, aylık rapor, ayarlar (fiyatlar, kullanıcılar) |
| Şoför | Yalnız kendine atanmış görevler (Bugün), tahsilat yazma, kendi kasası (Kasam) |
| Müşteri (girişsiz) | `/takip` sayfasında yalnız girdiği fiş numarasının halı durumları |

Şoför hesapları `/api/ayarlar`, `/api/rapor`, `/api/kullanicilar`, `/api/musteriler` gibi patron uçlarına
erişemez (403). Bunlar testle ölçülmüştür.

## Ana akış

1. Müşteri arar → **İşler → Yeni iş**: müşteri (mevcut ya da yeni), halılar (cins, en cm, boy cm —
   ayrı ayrı), ödeme şekli (alımda / teslimde / ay başında), alım tarihi ve şoför.
   Her halıya kayıt anındaki m² fiyatı **kopyalanır**; sonradan fiyat değişse de eski işin tutarı değişmez.
2. Alım tarihi verildiyse **alım görevi** otomatik açılır. Şoför "Bugün" ekranında adresi, telefonu ve
   halıları görür; "Halıları aldım" deyince halılar **Yıkanıyor**'a geçer. Aldığı parayı "Tahsilat yaz" ile girer.
3. **Durum Tahtası**: Alım bekliyor → Yıkanıyor → Kuruyor → Paketlendi → Teslim edildi. Her halı kendi
   sütununda görünür; karttaki düğmeyle sonraki aşamaya geçirilir.
4. **Kısmi teslim**: İş detayında "Teslim görevi oluştur" ile yalnız hazır (Paketlendi) halılar seçilir;
   araç onları götürür, kalanı sonra gider. Halıların teslimi halı halı izlenir.
5. **Yeniden yıkama**: "Yeniden yıka" halıyı ücretsiz olarak Yıkanıyor'a döndürür; tutar ve bakiye değişmez.
6. **Tazminat (hasar)**: İş detayında ya da müşteri kartında; "Borçtan düş" bakiyeyi azaltır, "Nakit öde"
   yalnız kayda geçer.
7. **Tahsilat** iş detayından, müşteri kartından ya da şoför ekranından girilir. Müşteri bakiyesi =
   halı tutarları − tahsilatlar − borçtan düşülen tazminatlar.
8. **Şoför Kasası**: O gün şoför başına nakit tahsilat, kart/havale, nakit tazminat, kasaya teslim edilen,
   şoförde kalan. Şoför "Kasaya teslim ettim" deyince kalan düşer. "Kasa kapalı" = kalan 0.
9. **Aylık Rapor**: yıkanan halı ve m², yeniden yıkama sayısı, teslim edilen halı ve tahakkuk (tutar),
   tahsilat (nakit/kart/havale), tazminat, kazanç (teslim edilen işler − tazminat), dışarıda alacak,
   açılan iş sayısı.
10. **Fiş**: İş detayındaki "Fişi yazdır" tarayıcının yazdırma penceresini açar; fişte fiş numarası
    ve takip adresi yazar (`/takip?fis=KH-XXXXXX`).

## Dosya düzeni

```
server.js          HTTP sunucu, API yolları, oturum/şifre, statik dosyalar
db.js              SQLite şeması, sabitler (cins/durum), fiyat ve m² yardımcıları
package.json       npm start / npm test
data/hali.db       Kayıtlar (ilk açılışta oluşur; yedeklenecek dosya budur)
public/index.html  Personel arayüzü kabuğu
public/app.js      Arayüzün tamamı (patron + şoför ekranları, router, formlar)
public/style.css   Tema değişkenleri ve stiller (tek yerden renk değişir)
public/takip.html  Müşteri takip sayfası (telefon için, bağımsız sayfa)
public/assets/foto/dukkan.png  Takip sayfasındaki atölye fotoğrafı
test/api.test.js   Uçtan uca API testleri (node --test)
```

## Değiştirirken

- Fiyatlar: Ayarlar ekranı (ya da `PUT /api/ayarlar`) → yalnız yeni kaydedilen halıları etkiler.
- Durumlar `db.js` içindeki `DURUMLAR`/`DURUM_SIRASI` ve `public/app.js` içindeki aynı adlı sabitlerdedir.
- Renk/yazı tipi: `public/style.css` en üstteki `:root` değişkenleri (takip sayfası kendi `:root` bloğunu taşır).
- Veritabanı şeması `db.js` → `semaKur()` içinde `CREATE TABLE IF NOT EXISTS` ile kurulur.

## Açık kalanlar / notlar

- Araç (plaka) ayrı bir kayıt değildir; görevler şoföre atanır.
- Dışarıdan (internetten) müşteri erişimi yoktur; yayınlanması gerekir.
- Fiş yazdırma tarayıcının yazdırma penceresini açar; tarayıcı açılır pencereyi engellerse izin istenir.

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/kopuk-hali) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/kopuk-hali)

**Kategori:** Web / OS · Numex AI tarafından otonom üretildi ve test edildi.

- ▶️ [Canlı demo](https://dene.numexai.com.tr/kopuk-hali/)
- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/kopuk-hali) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/kopuk-hali) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `web işletim sistemi` · `web masaüstü` · `web os` · `web desktop` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
