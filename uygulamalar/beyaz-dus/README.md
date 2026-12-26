# Beyaz Düş — Mağaza Sistemi

Gelinlik ve abiye mağazası için tek bilgisayarda çalışan sipariş, kiralama, ödeme, depozito ve teslim takip sistemi. Kurulum gerekmez: Node.js (18+) yeterli, başka paket yoktur. Veriler bu bilgisayarda kalır.

## Açmak

```
cd sistem-3
npm start
```

Tarayıcıda `http://localhost:4173` adresini açın.

- **İlk açılış:** "Sahip şifresi belirle" ekranı çıkar. 4–8 haneli bir rakam şifre seçin (bunu yalnız siz bilin). Bu şifre kazancı, alacakları ve ayarları korur.
- **Çalışan:** Giriş ekranında "Çalışan"ı seçer, sadece adını yazar. Kayıt açar, tahsilat alır, teslim/iade işler; **Kazanç** sekmesini görmez (sunucu da raporu vermez).
- Sunucu kapanınca (bilgisayar kapanınca) yeniden `npm start` demek yeterlidir; oturum yeniden giriş ister, veriler yerinde durur.

## Ne yapar

| Bölüm | İş |
|---|---|
| **Panel** | Bu hafta teslim edilecekler, bu hafta provalar, yaklaşan düğünler, geri gelmeyen elbise uyarısı; sahip için bu ay kazanç ve alacak. |
| **Kayıtlar** | Yeni kayıt (müşteri, elbise, kiralık/satış, düğün–teslim–iade tarihleri, kapora, depozito, prova günleri). Filtre ve arama. |
| **Takvim** | ⏰ Geri gelmeyen elbiseler (kaç gün geciktiğiyle), bu hafta teslimler, bu hafta provalar, 30 gün içindeki düğünler. |
| **Elbiseler** | Envanter: gelinlik/abiye, kiralık/satılık/ikisi, kiralama bedeli, depozito, satış fiyatı. Durum (Müsait / Rezerve / Kirada / Satıldı) kayıtlardan otomatik hesaplanır. |
| **Müşteriler** | Müşteri listesi; "kayıt →" ile o müşterinin kayıtlarına atlar. |
| **Kazanç** (yalnız sahip) | Ay ay kazanç (tahsilat + hasar kesintisi), "kimde ne kadar alacağım var" tablosu, aylık tahsilat dökümü, emanet depozito toplamı. |
| **Ayarlar** (yalnız sahip) | Mağaza adı, sözleşmeye eklenecek not, sahip şifresi değiştirme, vitrin sayfası bağlantısı. |

### Kayıt akışı

`Rezerve` → `Hazır` (isteğe bağlı) → `Teslim edildi` → (kiralıkta) `İade edildi` · veya her aşamada `İptal (vazgeçti)`.

- **Çakışma kilidi:** Aynı elbise, kesişen tarihlerde (teslim–iade, uçlar dahil) ikinci bir kiralık kayda verilemez; form anında "Çakışma" uyarısı verir ve sunucu da reddeder (409). Satış kaydı elbiseyi tümüyle kilitler. Kiradan dönmüş (iade alınmış) elbise ya da iadesi geçmiş, teslim edilmemiş rezerve kayıt satışı engellemez; elbise müşterideyken (teslim) veya ileri tarihli kiralama kaydı varken satış açılamaz.
- **Gecikmiş iade uyarısı:** İadesi gecikmiş bir elbiseye yeni kayıt açarken form sarı uyarı verir (kimde olduğu, kaç gün geciktiği); kayıt açılır ama elbise geri gelmeden teslim edilmemelidir. "Teslim et" onayında da aynı uyarı çıkar.
- **Ödeme:** Kapora kayıt açılırken girilir; sonra "Tahsilat ekle" ile taksit, teslimde ödeme ya da ek kapora girilir. Kalan aşan tahsilat reddedilir. İade edilmiş kayıtta kalan varsa sonradan da tahsilat girilebilir ("Tahsilat ekle" formu İade edildi durumunda da görünür); iptal edilmiş kayda tahsilat girilemez.
- **Depozito (kiralık):** Alındı işaretlenir. "İade al" ekranında hasar/leke kesintisi girilir: **iade edilecek = depozito − kesinti**. Kesinti o ayın hasar gelirine yazılır. Depozito alınmamışsa hasar bedeli ödenmiş sayılmaz; borç olarak kalana eklenir, alacak listesinde görünür ve tahsil edilince o ayın kazancına girer.
- **Vazgeçme (iptal):** Alınan kapora mağazada kalır (gelirden düşülmez), alınmış depozito tam iade sayılır, kalan alacak listeden çıkar.
- **Sözleşme:** Kayıt detayındaki "Sözleşme yazdır" kiralama/satış metnini biçimli bir çıktı olarak yazıcıya verir (tarayıcı yazdırma penceresi → PDF olarak da kaydedilebilir). Şablon örnektir; gerekirse Ayarlar'daki "sözleşme notu" ile ek madde ekleyin ve hukuki metni kendi koşullarınıza göre bir kez gözden geçirin.

## Veri, kalıcılık, yedek

- Tüm veri `data/db.json` dosyasındadır. Her işlemde önce geçici dosyaya yazılır, diske senkronlanır (fsync) ve atomik olarak yerine taşınır — bilgisayar işlem ortasında kapansa bile eski ya da tam yeni dosya kalır.
- Bir önceki hâl `data/db.json.onceki`, günlük kopyalar `data/yedekler/db-YYYY-MM-DD.json` olarak durur.
- Geri yükleme: sunucuyu durdurup `data/db.json.onceki` (ya da bir günlük yedeği) `data/db.json` üzerine kopyalayın.
- **Sıfırdan başlama:** sunucuyu durdurun, `data/` klasörünü silin; ilk açılışta yeniden şifre belirleme ekranı gelir.
- **Sahip şifresini unutursanız:** sunucuyu durdurup `data/db.json` içindeki `ayarlar.sahipPinHash` ve `ayarlar.sahipPinTuz` değerlerini `null` yapın; sonraki açılışta yeni şifre belirlenir (kayıtlar korunur).

## Vitrin sayfası

`http://localhost:4173/vitrin.html` — müşteriye gösterilen tanıtım sayfası. Sunucu açıkken çalışır; görseller `public/vitrin/` klasöründedir (bu görseller yapay zekâ ile üretilmiş örneklerdir, gerçek ürün fotoğraflarınızla değiştirilebilir). Telefon ve adres haneleri `public/vitrin.html` içinde "İletişim" bölümünde boş bırakılmıştır; kendi bilgilerinizi yazın.

## Dosya düzeni

```
server.js            Yerel HTTP sunucusu + JSON API + veri katmanı (bağımlılıksız)
src/domain.js        Saf iş kuralları: çakışma, gecikmiş uyarı, kalan, depozito kapanışı, haftalık/aylık rapor
public/index.html    Uygulama kabuğu (giriş + sekmeler)
public/app.js        Arayüz: panel, kayıt formu, detay, iade, sözleşme yazdırma
public/style.css     Stil
public/vitrin.html   Müşteriye dönük tanıtım sayfası
public/vitrin/*.png  Vitrin görselleri
tests/domain.test.js Kural testleri (17)
tests/api.test.js    Uçtan uca API testleri (16; kendi geçici veri klasöründe ayrı sunucu açar)
data/                Veri ve yedekler (çalışırken oluşur)
```

## Testler

```
npm test
```

`tests/api.test.js` rastgele bir portta, geçici veri klasörüyle ayrı bir sunucu başlatır; gerçek `data/` klasörüne dokunmaz.

## Ayar / ortam değişkenleri

- `PORT` — varsayılan 4173.
- `BD_VERI` — veri klasörü (varsayılan `./data`; testler bunu kullanır).

## Açık kalan notlar

- Oturumlar bellekte tutulur: sunucu yeniden başlayınca kullanıcı yeniden giriş yapar.
- Uygulama yalnız `127.0.0.1` adresini dinler; aynı ağdaki başka bilgisayardan açılmaz (tek mağaza bilgisayarı için tasarlandı).
- Sözleşme metni genel bir şablondur; mağazanızın koşullarına göre düzenlemeniz önerilir.

---

[![StackBlitz'te aç](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/beyaz-dus) [![CodeSandbox'ta aç](https://codesandbox.io/static/img/play-codesandbox.svg)](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/beyaz-dus)

**Kategori:** Web / OS · Numex AI tarafından otonom üretildi ve test edildi.

- ▶️ [Canlı demo](https://dene.numexai.com.tr/beyaz-dus/)
- ⚡ Tarayıcıda aç ve düzenle: [StackBlitz](https://stackblitz.com/github/numexai/numex-market/tree/main/uygulamalar/beyaz-dus) · [CodeSandbox](https://codesandbox.io/s/github/numexai/numex-market/tree/main/uygulamalar/beyaz-dus) — kurulum yok
- 🛍️ [Numex Market'te gör](https://market.numexai.com.tr) · 🏗️ [Numex Forge](https://forge.numexai.com.tr/explore/repos)
- 💬 [Numex AI ile kendi uygulamanı yap](https://numexai.com.tr) — Türkçe yapay zekâ asistanı

**Etiketler:** `web işletim sistemi` · `web masaüstü` · `web os` · `web desktop` · `açık kaynak` · `türkçe` · `yapay zeka ile yapıldı` · `open source` · `javascript` · `ai generated` · `numex ai`

MIT lisanslıdır — bkz. [../LICENSE](../LICENSE). Beğendiysen [depoya ⭐ ver](https://github.com/numexai/numex-market).
