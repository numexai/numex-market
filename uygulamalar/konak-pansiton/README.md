# Konak

Küçük otel ve pansiyonlar için tek paket program: tanıtım sitesi (Türkçe/İngilizce), resepsiyon takvimi,
misafir hesapları, kat görevlisi ekranı, patron raporu, ayarlar, yedek ve geri yükleme.

Bağımlılık yoktur: `npm install` gerekmez. Node.js 20 veya üstü yeterlidir.

## Kurulum (3 adım)

1. Bilgisayarda [Node.js](https://nodejs.org) (20 ya da üstü) kurulu olsun. Kurulu mu diye bakmak için: `node -v`
2. Bu klasörde terminal açıp şunu çalıştırın:

   ```
   node server.js
   ```

3. Tarayıcıda **http://localhost:4310** adresini açın. İlk açılışta kurulum sihirbazı sizi adım adım götürür:
   otel adı, renk, logo → odalar ve kişi başı fiyatlar → kurallar (giriş 14.00, çıkış 11.00, hafta sonu zammı,
   çocuk yaşı, uzun konaklama indirimi, iptal süresi) → üç şifre → **örnek otelle dene** ya da **kendi odalarımla başla**.

Kurulumdan sonra ekranlar:

| Adres | Ne |
|---|---|
| `http://localhost:4310/` | Otelin tanıtım sitesi (TR / EN) |
| `http://localhost:4310/panel` | Personel girişi: Resepsiyon, Kat görevlisi, Patron |
| `http://localhost:4310/kurulum` | Kurulum sihirbazı (yalnız ilk kurulumda / her şey sıfırlanınca) |
| `http://localhost:4310/satis` | Ürünün satış sayfası (ekran görüntüleriyle) |

Başka bir bilgisayardan/telefondan açmak için aynı ağdaki bu bilgisayarın adresini kullanın (ör. `http://192.168.1.20:4310`);
Windows güvenlik duvarı ilk seferde izin isteyebilir. Portu değiştirmek için: `set PORT=5000 && node server.js` (PowerShell: `$env:PORT=5000; node server.js`).

## Şifreler ve ekranlar

Üç ayrı şifre vardır; her rol yalnız kendi ekranını görür, başka ekranın adresini yazsa sunucu reddeder.

- **Resepsiyon**: odaların aylık takvimi. Kayıt çubuğunu **sürükleyerek** başka güne ya da odaya taşırsınız;
  boş güne tıklayınca o oda ve gün için kayıt formu açılır. Kayda tıklayınca: onayla, giriş yap, çıkış yap, iptal et,
  düzenle, misafir hesabı. "Hesaplar" sekmesi tüm kayıtları listeler.
- **Kat görevlisi**: telefonda kullanmak için büyük düğmeli oda kartları. Kirli odayı "Temizlendi ✓" ile temiz işaretlersiniz;
  resepsiyon bunu anında görür.
- **Patron**: günlük/ haftalık/ aylık doluluk, gelir, tahsilat, kalan borç, en çok kazandıran oda, oda gelirleri,
  **Excel'e aktar** (`.xls` dosyası üç sayfa: Günlük Özet, Oda Gelirleri, Kayıtlar) ve **Ayarlar**:
  otel adı, logo, renk, odalar, fiyatlar, kurallar, ekstra kalemler, şifre değiştirme, yedek/geri yükleme/sıfırlama.

Bir ekranda yapılan değişiklik diğer açık ekranlara sayfa yenilenmeden düşer (sunucu → tarayıcı canlı yayın, SSE).

## Otel kuralları (programın uyguladığı)

- Giriş 14.00, çıkış 11.00. Gece aralığı yarım açıktır: çıkış günü başka misafirin giriş günü olabilir.
- Aynı odaya aynı gece iki kayıt açılamaz (istek, rezerve ve konaklayan kayıtlar odayı tutar; iptal ve çıkış tutmaz).
- Cuma ve Cumartesi geceleri %20 zamlı (hangi gecelerin sayılacağı Ayarlar'dan değişir).
- Fiyat kişi başı geceliktir. 6 yaşından küçük çocuk ücretsiz, 6–12 yaş (12 dahil) yarı ücret, 13+ tam ücret.
- 7 gece ve üstü konaklamada toplamdan %10 indirim.
- Girişe 3 günden az kala iptal eden misafirden bir gecelik ücret alınır; iptal edilmiş ama bedelli kayıtlar hesapta görünür.
- Çıkış yapılan oda "kirli" olur; kat görevlisi temiz işaretleyene kadar o odaya **giriş yapılamaz** (kayıt açılabilir, giriş engellenir).
- Fiyatlar kayıt açılırken dondurulur (kayıt kendi fiyatını korur); Ayarlar'daki oran değişikliği yeni kayıtlara uygulanır.
  Oda değiştirilirse yeni odanın güncel fiyatı uygulanır.
- Erken çıkışta yalnız fiilen konaklanan geceler faturalanır.

## Grup kaydı

Resepsiyon takviminde **+ Grup kaydı** düğmesi: grup/sorumlu adı, iletişim ve birden fazla oda (her oda için kendi giriş/çıkış tarihi,
yetişkin, çocuk yaşları). Tek düğmeyle aynı çatı altında açılır; takvimde odaların çubuğunda **G** işareti görünür.

- **Tek hesap**: hesap dökümü, ekstralar ve ödemeler grup çatısında tek dökümdedir ("Grup hesabı" düğmesi). Oda kaydına ayrı ödeme/ekleme işlenmez.
- **Kurallar grupta da aynen geçerli**: her oda kendi kişi başı fiyatı, hafta sonu zammı, çocuk ücreti ve 7+ gece indirimiyle hesaplanır;
  aynı odaya aynı gece iki kayıt (grup içinde ya da grup dışında) olamaz; giriş/çıkış ve "çıkış yapan oda kirli" kuralı her oda için ayrı işler.
- **Odalardan biri iptal edilebilir**: grup hesabında ya da oda kaydında o odanın "iptal"i. Diğer odalar etkilenmez; girişe 3 günden az
  kaldıysa o odanın bir gecelik ücreti iptal bedeli olarak grup hesabına yazılır, oda da takvimde boşalır.
- Grup kaydı ya hep ya hiç açılır: odalardan birinde çakışma/kapasite sorunu varsa hiçbir oda yazılmaz.
- "Gece" birimli grup ekstraları (kahvaltı gibi), gruptaki iptal edilmemiş odaların en uzun gece sayısına göre hesaplanır.
- Patron raporunda grup odaları ayrı oda-gece ve gelir olarak görünür; kalan borçta grup ödemeleri düşülüp bakiye bir kez sayılır.

Ekranlarda "misafir" kelimesi kullanılır; tarihler `30.12.2026`, para `1.250,00 ₺` biçimindedir.

## Yedek ve sıfırlama

- **Yedek al**: Patron → Ayarlar → "Yedek al (.json)". Bütün odalar, kayıtlar, hesaplar, ayarlar ve şifreler tek dosyaya iner.
- **Geri yükle**: aynı yerde dosyayı seçin; onaydan sonra mevcut verinin üzerine yazar.
- **Bütün kayıtları sil**: kayıtlar/hesaplar/ödemeler silinir, odalar ve ayarlar kalır (örnek otelden çıkmak için).
- **Her şeyi sıfırla**: her şey silinir, kurulum sihirbazına dönülür.

## Dosya düzeni

```
server.js                  HTTP sunucusu + bütün API uçları (bağımlılık yok)
lib/rules.js               fiyat, çakışma, çocuk yaşı, indirim, iptal, hesap dökümü (saf fonksiyonlar)
lib/report.js              günlük/oda bazlı gelir ve doluluk raporu
lib/sample.js              örnek otel (6 oda, örnek kayıtlar)
lib/store.js, lib/auth.js  veri dosyası (data/db.json) ve şifre özetleri (scrypt)
lib/xls.js                 Excel (SpreadsheetML) çıktısı
public/index.html + assets/js/site.js       tanıtım sitesi (TR/EN)
public/kurulum.html + assets/js/kurulum.js  kurulum sihirbazı
public/app.html + assets/js/app.js          personel uygulaması kabuğu
public/assets/js/views/                     reception, folio, housekeeping, manager, settings
public/assets/css/konak.css                 tasarım
public/foto/                                oda fotoğrafları (örnek otel)
public/ekran/                               satış sayfası ekran görüntüleri
public/satis.html                           satış sayfası
data/db.json                                veriler (ilk çalıştırmada kendisi oluşur)
test/                                       kural testleri + uçtan uca sunucu testi
```

Veriler `data/db.json` dosyasındadır; yedeğiniz bu dosyanın kendisidir. Klasörü taşırsanız veriler de gelir.

## Testler

```
node --test test/rules.test.js test/e2e.test.js
```

- `rules.test.js`: tarih/para biçimi, gece sayımı, çakışma, hafta sonu zammı, çocuk ücreti, 7 gece indirimi,
  iptal bedeli (3 gün sınırı), hesap dökümü, erken çıkış — elle hesaplanmış sayılarla.
- `e2e.test.js`: gerçek sunucuyu geçici bir veri klasöründe başlatıp HTTP üzerinden bir otel haftası yaşar:
  kurulum, rol ayrımı, kayıt, çakışma reddi, aynı gün devir teslim, taşıma, site talebi, giriş, çıkış, kirli oda,
  temizlik, ekleme/ödeme, iptal bedeli, erken çıkış, rapor + Excel, ayar yayılımı, canlı yayın (SSE),
  yedek/sil/geri yükle, örnek otel ve sıfırlama, grup kaydı (tek hesap, tek oda iptali, iptal bedeli, çakışma, rapor bakiyesi), yasak kelime taraması (programda yalnız "misafir" geçer).

## Neyi denedik, neyi denemedik

Denedik (otomatik test + tarayıcıda gerçek tıklama):
- Sihirbazın bütün adımları, örnek otelle kurulum, üç rolle giriş, resepsiyon takvimi, kayıt detayı, hesap dökümü ekranı,
  kat görevlisi ekranı, patron paneli (ekran görüntüleri `public/ekran/`).
- Bir haftalık akış testte baştan sona koşar: kayıt aç → taşı → iptal et → onayla → giriş → ekleme → ödeme → çıkış →
  oda kirli → temizle → giriş → rapor → Excel → yedek/geri yükle → sil.

Denemedik / sınırlar:
- Takvim çubuğunu **gerçek fareyle sürükleme** tarayıcı otomasyonunda denenmedi; taşıma işi API üzerinden (PATCH) test edildi,
  arayüzde çubuk sürükleme kodu aynı uca aynı gövdeyi gönderir. Dokunmatik telefonda sürükleme de bu yüzden elle denenmedi.
- `window.print()` ile yazdırma önizlemesi otomasyonda çalıştırılmadı; hesap dökümünün yazdırma sayfası (`#print-area`) hazır.
- Excel dosyası XML içeriği ve başlıkları test edildi; Microsoft Excel'in kendisinde açılışı denenmedi
  (dosya Excel 2003 XML/SpreadsheetML biçimindedir, Excel ve LibreOffice açar).
- İngilizce site metinleri sayfada çevrildi; tam bir İngilizce tur tarayıcıda gözle gezilmedi.
- Farklı tarayıcılar (Firefox/Safari) ve gerçek telefon/tablet cihazı denenmedi.
- Örnek otel fotoğrafları yapay üretimdir (placeholder); kendi otelinizin fotoğraflarını Ayarlar → Odalar'dan yüklersiniz.

## Satış sayfası

`public/satis.html` (sunucu açıkken `http://localhost:4310/satis`). Ekran görüntüleri: tanıtım sitesi, resepsiyon takvimi,
misafir hesabı, kat görevlisi, patron paneli. Sayfadaki rakamlar örnek otelden gelir ve bu açıkça yazılmıştır; uydurma yorum ya da uydurma sayı yoktur.

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/konak-pansiton) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/konak-pansiton)

**Kategori:** Web / OS · Numex AI tarafından otonom üretildi ve test edildi.

- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/konak-pansiton) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/konak-pansiton) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `web işletim sistemi` · `web masaüstü` · `web os` · `web desktop` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
