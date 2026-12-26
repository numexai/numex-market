'use strict';

// Uçtan uca arayüz testi: gerçek uygulamayı (main.js) geçici veri klasörüyle açar,
// pencerede kullanıcı gibi tıklar ve ekranda yazılanı doğrular.
// Çalıştırma: npx electron scripts/ui-test.js

const os = require('os');
const fs = require('fs');
const path = require('path');

const veriKlasoru = fs.mkdtempSync(path.join(os.tmpdir(), 'tamirhane-ui-'));
process.env.TAMIRHANE_VERI = veriKlasoru;

const { app, BrowserWindow, dialog } = require('electron');
require('../src/main.js');

const uyku = (ms) => new Promise(r => setTimeout(r, ms));
const shotKlasor = path.join(__dirname, '..', '.numex', 'shots');
fs.mkdirSync(shotKlasor, { recursive: true });

let w = null;
let adimSayisi = 0;

function js(kod) { return w.webContents.executeJavaScript(kod); }

function ekranMetni() { return js('document.getElementById("kok").innerText'); }
function modalMetni() { return js('document.getElementById("modalKok").innerText'); }

function dogrula(kosul, mesaj) {
  if (!kosul) throw new Error('DOĞRULAMA BAŞARISIZ: ' + mesaj);
  adimSayisi++;
  console.log('  ✓ ' + mesaj);
}

async function bekle(kosulJs, sure = 6000) {
  const bas = Date.now();
  let son = null;
  while (Date.now() - bas < sure) {
    try {
      if (await js(`!!(${kosulJs})`)) { await uyku(120); return; }
    } catch (e) { son = e; }
    await uyku(90);
  }
  throw new Error('Beklenen durum gelmedi: ' + kosulJs + (son ? ' (' + son.message + ')' : ''));
}

async function metinBekle(parca, sure = 6000) {
  const bas = Date.now();
  while (Date.now() - bas < sure) {
    try {
      const m = await ekranMetni();
      if (m.includes(parca)) { await uyku(120); return; }
    } catch (e) { /* yükleniyor */ }
    await uyku(90);
  }
  const m = await ekranMetni().catch(() => '');
  throw new Error('Ekranda bulunamadı: "' + parca + '"\n--- ekran ---\n' + m.slice(0, 900));
}

async function tıkla(secici) {
  const ok = await js(`(() => { const el = document.querySelector(${JSON.stringify(secici)}); if (!el) return false; el.click(); return true; })()`);
  if (!ok) throw new Error('Tıklanacak öğe yok: ' + secici);
  await uyku(120);
}

async function formGonder(secici, degerler = {}) {
  const r = await js(`(() => {
    const f = document.querySelector(${JSON.stringify(secici)});
    if (!f) return 'form yok';
    const d = ${JSON.stringify(degerler)};
    for (const k of Object.keys(d)) {
      const el = f.elements[k];
      if (!el) return 'alan yok: ' + k;
      el.value = d[k];
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
    f.requestSubmit();
    return 'ok';
  })()`);
  if (r !== 'ok') throw new Error('Form gönderilemedi (' + secici + '): ' + r);
  await uyku(200);
}

async function ekranKaydet(ad) {
  const gorsel = await w.webContents.capturePage();
  const kucuk = gorsel.resize({ width: 1360 });
  fs.writeFileSync(path.join(shotKlasor, ad + '.png'), kucuk.toPNG());
}

function veriDosyasi() {
  return JSON.parse(fs.readFileSync(path.join(veriKlasoru, 'veri.json'), 'utf8'));
}

async function hazir() {
  for (let i = 0; i < 150; i++) {
    const liste = BrowserWindow.getAllWindows().filter(x => !x.isDestroyed());
    if (liste.length) { w = liste[0]; break; }
    await uyku(100);
  }
  if (!w) throw new Error('Pencere açılmadı');
  for (let i = 0; i < 150; i++) {
    try { if (await js('!!document.querySelector("#kok .baslik")')) { await uyku(400); return; } } catch (e) { }
    await uyku(100);
  }
  throw new Error('Arayüz yüklenmedi');
}

(async () => {
  try {
    await hazir();
    console.log('— Arayüz açıldı');

    // 0) Bugün ekranı
    let m = await ekranMetni();
    dogrula(m.includes('Bugün') && m.includes('Bugün giren para') && m.includes('0,00 ₺'), 'Bugün ekranı boş veriyle açıldı');
    dogrula((await js('document.querySelectorAll("#yanmenu .menu-oge").length')) === 7, 'Yan menüde 7 bölüm var');
    await ekranKaydet('ui-01-bugun-bos');

    // 1) Yeni giriş → yeni plaka
    await tıkla('[data-a="git"][data-ekran="giris"]');
    await metinBekle('Yeni Giriş');
    await formGonder('form[data-form="girisAra"]', { plaka: '34 abc 123' });
    await metinBekle('Bu plaka ilk kez geliyor');
    dogrula((await ekranMetni()).includes('34ABC123'), 'Plaka büyük harfe çevrilip yazıldı (34ABC123)');
    await ekranKaydet('ui-02-giris-yeni-plaka');

    // İlk kez gelen araç: kaydet + iş aç
    await formGonder('form[data-form="yeniAracIs"]', {
      sahipAd: 'Ahmet Yılmaz', telefon: '0532 111 22 33', marka: 'Renault', model: 'Clio', yil: '2015',
      km: '120000', sikayet: 'Frende ses var, direksiyon titriyor'
    });
    await metinBekle('2026-001');
    const sikayetKutu = await js('document.querySelector(\'form[data-form="isGuncelle"] textarea[name="sikayet"]\').value');
    dogrula(sikayetKutu.includes('Frende ses var'), 'Şikâyet iş emrine kaydedildi ve düzenleme kutusunda duruyor');
    m = await ekranMetni();
    dogrula(m.includes('34ABC123') && m.includes('Ahmet Yılmaz') && m.includes('2026-001'), 'Yeni araç kaydedildi ve ilk iş emri açıldı (2026-001)');
    dogrula(m.includes('Bekliyor'), 'İş emri "Bekliyor" durumunda başladı');
    await ekranKaydet('ui-03-is-detay-bos');

    // 2) Usta atama + düzeltme kaydı
    const usta1 = veriDosyasi().ustalar[0].id;
    await formGonder('form[data-form="isGuncelle"]', { ustaId: usta1, km: '120500', notlar: 'Fren balatası değişimi yapıldı' });
    await bekle('document.querySelector(\'form[data-form="isGuncelle"] input[name="notlar"]\').value === "Fren balatası değişimi yapıldı"');
    dogrula((await ekranMetni()).includes('Usta: Usta 1') && (await ekranMetni()).includes('120.500 km'), 'Usta atandı, km ve not düzeltmesi kaydedildi');

    // 2b) Fotoğraf ekle → görüntüleniyor mu → büyüt → biri sil
    const fotoKaynak = path.join(__dirname, '..', 'assets', 'icon.png');
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [fotoKaynak] });
    await tıkla('[data-a="fotoEkle"]');
    await bekle('document.querySelectorAll(".foto-kutu img").length === 1');
    await bekle('document.querySelector(".foto-kutu img").naturalWidth > 0');
    dogrula(true, 'Fotoğraf eklendi ve ekranda yüklendi (tamirhane-foto protokolü çalışıyor)');
    await tıkla('[data-a="fotoEkle"]');
    await bekle('document.querySelectorAll(".foto-kutu img").length === 2');
    dogrula(fs.readdirSync(path.join(veriKlasoru, 'fotograflar')).length === 2, 'İki fotoğraf da veri klasörüne kopyalandı');

    await tıkla('.foto-kutu img');
    await bekle('document.querySelector(".foto-buyuk") && document.querySelector(".foto-buyuk").naturalWidth > 0');
    dogrula(true, 'Fotoğrafa tıklayınca büyük görüntü açıldı');
    await tıkla('[data-a="modalKapat"]');
    await bekle('!document.querySelector(".foto-buyuk")');

    await tıkla('.foto-kutu .foto-sil');
    await bekle('document.querySelector("[data-a=\\"onayEvet\\"]")');
    await tıkla('[data-a="onayEvet"]');
    await bekle('document.querySelectorAll(".foto-kutu img").length === 1');
    dogrula(fs.readdirSync(path.join(veriKlasoru, 'fotograflar')).length === 1, 'Fotoğraf silindi (kayıt ve dosya)');
    await ekranKaydet('ui-03b-is-fotografli');

    // 3) Durum takibi
    await tıkla('[data-a="isDurum"][data-d="yapiliyor"]');
    await bekle('document.querySelector(".adim.aktif[data-d=\\"yapiliyor\\"]")');
    dogrula(true, 'Durum "Yapılıyor" yapıldı');
    await tıkla('[data-a="isDurum"][data-d="parca_bekliyor"]');
    await bekle('document.querySelector(".adim.aktif[data-d=\\"parca_bekliyor\\"]")');
    dogrula(true, 'Durum "Parça bekliyor" yapıldı');

    // 4) Stok dışı parça ekle
    await tıkla('[data-a="parcaEkleAc"]');
    await bekle('document.querySelector("form[data-form=\\"modalParcaEkle\\"]")');
    await formGonder('form[data-form="modalParcaEkle"]', { ad: 'Fren balatası takımı', adet: '1', birimFiyat: '500', maliyet: '300' });
    await bekle('!document.querySelector("form[data-form=\\"modalParcaEkle\\"]")');
    await metinBekle('Fren balatası takımı');
    dogrula(true, 'Stok dışı parça eklendi (500 ₺)');

    // 5) İşçilik ekle
    await tıkla('[data-a="iscilikEkleAc"]');
    await bekle('document.querySelector("form[data-form=\\"modalIscilikEkle\\"]")');
    await formGonder('form[data-form="modalIscilikEkle"]', { ad: 'Fren balatası değişimi', tutar: '700' });
    await bekle('!document.querySelector("form[data-form=\\"modalIscilikEkle\\"]")');
    await metinBekle('Fren balatası değişimi');
    dogrula(true, 'İşçilik eklendi (700 ₺)');

    // 6) Hesap: 500 + 700 = 1200, KDV %20 → 1440
    await metinBekle('1.440,00 ₺');
    dogrula(true, 'Hesap toplamı doğru: 1.200 + %20 KDV = 1.440,00 ₺');

    // 7) Kısmi ödeme: 400 al → kalan 1.040
    await tıkla('[data-a="odemeAlKalan"]');
    await bekle('document.querySelector("form[data-form=\\"modalOdemeEkle\\"]")');
    const varsayilanTutar = await js('document.querySelector("form[data-form=\\"modalOdemeEkle\\"]").elements["tutar"].value');
    dogrula(varsayilanTutar === '1440,00', 'Kalanı al penceresi tutarı hazır getiriyor (' + varsayilanTutar + ')');
    await formGonder('form[data-form="modalOdemeEkle"]', { tutar: '400', yontem: 'nakit', not: 'kalanı yarın' });
    await bekle('!document.querySelector("form[data-form=\\"modalOdemeEkle\\"]")');
    await metinBekle('1.040,00 ₺');
    m = await ekranMetni();
    dogrula(m.includes('400,00 ₺') && m.includes('1.040,00 ₺'), 'Kısmi ödeme alındı: ödenen 400, kalan 1.040,00 ₺');

    // Yanlış girilen ödemeyi sil, sonra yeniden al
    await tıkla('[data-a="odemeSil"]');
    await bekle('document.querySelector("[data-a=\\"onayEvet\\"]")');
    await tıkla('[data-a="onayEvet"]');
    await bekle('document.querySelectorAll(".kart .liste-satir [data-a=\\"odemeSil\\"]").length === 0');
    dogrula(veriDosyasi().isler[0].odemeler.length === 0, 'Yanlış ödeme kaydı silindi');
    await tıkla('[data-a="odemeAlKalan"]');
    await bekle('document.querySelector("form[data-form=\\"modalOdemeEkle\\"]")');
    await formGonder('form[data-form="modalOdemeEkle"]', { tutar: '400', yontem: 'nakit', not: 'kalanı yarın' });
    await bekle('!document.querySelector("form[data-form=\\"modalOdemeEkle\\"]")');
    await metinBekle('1.040,00 ₺');
    dogrula(true, 'Ödeme yeniden girildi, kalan yine 1.040,00 ₺');
    await ekranKaydet('ui-04-is-detay-dolu');

    // 8) Durum hazır → teslim
    await tıkla('[data-a="isDurum"][data-d="hazir"]');
    await bekle('document.querySelector(".adim.aktif[data-d=\\"hazir\\"]")');
    dogrula(true, 'Durum "Hazır" yapıldı');
    await tıkla('[data-a="isTeslim"]');
    await bekle('document.querySelector("[data-a=\\"onayEvet\\"]")');
    dogrula((await modalMetni()).includes('borç açık kalacak'), 'Teslim onayı açık borcu hatırlatıyor');
    await tıkla('[data-a="onayEvet"]');
    await metinBekle('Teslim edildi ·');
    dogrula(true, 'İş teslim edildi');
    await ekranKaydet('ui-05-is-teslim');

    // Teslimde bakım planı yazıldı mı?
    let v = veriDosyasi();
    const arac = v.araclar[0];
    dogrula(arac.sonrakiBakimKm === 130500, 'Teslimde sonraki bakım km yazıldı: ' + arac.sonrakiBakimKm + ' (120.500 + 10.000)');
    dogrula(!!arac.sonrakiBakimTarih, 'Teslimde sonraki bakım tarihi yazıldı: ' + arac.sonrakiBakimTarih);

    // 9) Stok: parça ekle, uyarı seviyesi
    await tıkla('[data-a="git"][data-ekran="stok"]');
    await metinBekle('Stok');
    await tıkla('[data-a="stokEkleAc"]');
    await bekle('document.querySelector("form[data-form=\\"modalStokEkle\\"]")');
    await formGonder('form[data-form="modalStokEkle"]', { ad: 'Yağ filtresi', kod: 'YF-100', adet: '5', alisFiyat: '80', satisFiyat: '140', kritikSeviye: '3' });
    await bekle('!document.querySelector("form[data-form=\\"modalStokEkle\\"]")');
    await metinBekle('Yağ filtresi');
    dogrula((await ekranMetni()).includes('YF-100') && (await ekranMetni()).includes('140,00 ₺'), 'Stok parçası eklendi (Yağ filtresi, 5 adet)');
    await ekranKaydet('ui-06-stok');

    // 10) Tekrar gelen araç: sahibi ve eski işleri çıkıyor mu?
    await tıkla('[data-a="git"][data-ekran="giris"]');
    await metinBekle('Yeni Giriş');
    await formGonder('form[data-form="girisAra"]', { plaka: '34 ABC 123' });
    await metinBekle('Bu aracın eski işleri');
    m = await ekranMetni();
    dogrula(m.includes('Ahmet Yılmaz') && m.includes('0532 111 22 33') && m.includes('Renault Clio 2015'), 'Plaka yazınca sahibi ve araç bilgisi çıktı');
    dogrula(m.includes('Frende ses var') && m.includes('2026-001') && m.includes('Teslim edildi'), 'Geçmiş işleri (2026-001, teslim edildi) çıktı');
    dogrula(m.includes('130.500 km'), 'Araç güncel km güncellendi (130.500)');
    await ekranKaydet('ui-07-giris-eski-arac');

    // 11) İkinci iş: stoktan parça düşümü
    await formGonder('form[data-form="isAc"]', { sikayet: 'Yağ ve filtre bakımı', km: '130500', ustaId: usta1 });
    await metinBekle('2026-002');
    const sikayet2 = await js('document.querySelector(\'form[data-form="isGuncelle"] textarea[name="sikayet"]\').value');
    dogrula(sikayet2 === 'Yağ ve filtre bakımı', 'Aynı araca ikinci iş açıldı (2026-002)');

    await tıkla('[data-a="parcaEkleAc"]');
    await bekle('document.querySelector("form[data-form=\\"modalParcaEkle\\"]")');
    const stokId = veriDosyasi().stok[0].id;
    await formGonder('form[data-form="modalParcaEkle"]', { stokId, adet: '2' });
    await bekle('!document.querySelector("form[data-form=\\"modalParcaEkle\\"]")');
    await metinBekle('Yağ filtresi');
    v = veriDosyasi();
    dogrula(v.stok[0].adet === 3, 'Stoktan 2 adet düştü (5 → 3)');
    dogrula((await ekranMetni()).includes('280,00 ₺'), 'Stok satış fiyatıyla hesaba girdi (2 × 140 = 280)');
    dogrula(v.isler[1].parcalar[0].birimFiyat === 140 && v.isler[1].parcalar[0].maliyet === 80, 'Stoktan gelen parçanın satış (140) ve maliyeti (80) kaydedildi');

    // bir adet daha → 3 - 1 = 2 → kritik seviyenin (3) altında → uyarı
    await tıkla('[data-a="parcaEkleAc"]');
    await bekle('document.querySelector("form[data-form=\\"modalParcaEkle\\"]")');
    await formGonder('form[data-form="modalParcaEkle"]', { stokId, adet: '1' });
    await bekle('!document.querySelector("form[data-form=\\"modalParcaEkle\\"]")');
    await metinBekle('Yağ filtresi');
    v = veriDosyasi();
    dogrula(v.stok[0].adet === 2, 'Stok 2 adede indi');
    await tıkla('[data-a="git"][data-ekran="stok"]');
    await metinBekle('Azalan parça var');
    dogrula((await ekranMetni()).includes('Yağ filtresi (2)'), 'Azalınca stok ekranında uyarı çıktı');
    const yanUyari = await js('document.querySelector("#yanmenu .sayi.uyari") ? document.querySelector("#yanmenu .sayi.uyari").textContent : ""');
    dogrula(yanUyari === '1', 'Yan menüde de uyarı rozeti var');

    // 12) Parçayı düzelt/sil: stok geri gelir
    await tıkla('[data-a="git"][data-ekran="isler"]');
    await metinBekle('Yağ ve filtre bakımı');
    await tıkla('.is-satir');
    await metinBekle('Yağ filtresi');
    // ikinci kalemi (1 adet) sil
    const parcalar = (await js('JSON.stringify([...document.querySelectorAll("[data-a=\\"parcaSil\\"]")].map(b => b.dataset.id))'));
    const kalemIdler = JSON.parse(parcalar);
    dogrula(kalemIdler.length === 2, 'İşte 2 parça kalemi var');
    await tıkla(`[data-a="parcaSil"][data-id="${kalemIdler[1]}"]`);
    await bekle('document.querySelector("[data-a=\\"onayEvet\\"]")');
    await tıkla('[data-a="onayEvet"]');
    await uyku(500);
    v = veriDosyasi();
    dogrula(v.stok[0].adet === 3, 'Parça silinince stok geri geldi (2 → 3)');

    // Parça düzenle: adet 2 → 1 (stok 3 → 4)
    await tıkla(`[data-a="parcaDuzenleAc"][data-id="${kalemIdler[0]}"]`);
    await bekle('document.querySelector("form[data-form=\\"modalParcaDuzenle\\"]")');
    await formGonder('form[data-form="modalParcaDuzenle"]', { adet: '1' });
    await bekle('!document.querySelector("form[data-form=\\"modalParcaDuzenle\\"]")');
    await uyku(300);
    v = veriDosyasi();
    dogrula(v.stok[0].adet === 4, 'Parça adedi 2→1 düzeltilince stok 4 oldu');
    dogrula(v.isler[1].parcalar.length === 1 && v.isler[1].parcalar[0].adet === 1, 'Parça kalemi düzeltildi');

    // işçilik ekle, ödeme alma, borçta görünme
    await tıkla('[data-a="iscilikEkleAc"]');
    await bekle('document.querySelector("form[data-form=\\"modalIscilikEkle\\"]")');
    await formGonder('form[data-form="modalIscilikEkle"]', { ad: 'Yağ ve filtre değişimi', tutar: '300' });
    await bekle('!document.querySelector("form[data-form=\\"modalIscilikEkle\\"]")');
    await metinBekle('528,00 ₺'); // 140 + 300 = 440, KDV 88 → 528
    dogrula(true, 'İkinci işin toplamı hesaplandı: 440 + %20 KDV = 528,00 ₺');

    // 13) Borçlar
    await tıkla('[data-a="git"][data-ekran="borclar"]');
    await metinBekle('Toplam alacak');
    m = await ekranMetni();
    dogrula(m.includes('Ahmet Yılmaz') && m.includes('2026-002'), 'Borçlar listesinde ödenmemiş iş (2026-002) var');
    dogrula(m.includes('1.040,00 ₺') && m.includes('528,00 ₺') && m.includes('1.568,00 ₺'), 'Borç toplamı doğru: 1.040 + 528 = 1.568,00 ₺');
    await ekranKaydet('ui-08-borclar');

    // 14) Raporlar
    await tıkla('[data-a="git"][data-ekran="rapor"]');
    await metinBekle('Ay özeti');
    m = await ekranMetni();
    dogrula(m.includes('400,00 ₺'), 'Bugün kasaya giren 400,00 ₺ görünüyor');
    dogrula(m.includes('1.440,00 ₺'), 'Ay cirosu 1.440,00 ₺ (teslim edilen iş)');
    dogrula(m.includes('900,00 ₺'), 'Net kâr 900,00 ₺ (parça kârı 200 + işçilik 700)');
    dogrula(m.includes('Usta 1'), 'Usta bazlı dökümde Usta 1 var');
    await ekranKaydet('ui-09-rapor');

    // Ay değiştir: önceki ay boş
    const oncekiAy = await js(`(() => { const d = new Date(); d.setMonth(d.getMonth() - 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); })()`);
    await js(`(() => { const el = document.querySelector('[data-ay-secim]'); el.value = ${JSON.stringify(oncekiAy)}; el.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await metinBekle('Bu ay teslim edilen iş yok');
    dogrula(true, 'Önceki ay seçilince boş ay görünüyor (' + oncekiAy + ')');

    // 15) Ayarlar: işletme adı + usta ekle
    await tıkla('[data-a="git"][data-ekran="ayarlar"]');
    await metinBekle('İşletme ve fiş');
    await formGonder('form[data-form="ayarlar"]', { isletmeAdi: 'Yılmaz Oto Tamir', telefon: '0212 555 44 33' });
    await uyku(500);
    v = veriDosyasi();
    dogrula(v.ayarlar.isletmeAdi === 'Yılmaz Oto Tamir', 'İşletme adı kaydedildi (fişe yansıyacak)');
    await tıkla('[data-a="ustaEkleAc"]');
    await bekle('document.querySelector("form[data-form=\\"modalUstaEkle\\"]")');
    await formGonder('form[data-form="modalUstaEkle"]', { ad: 'Mehmet Usta', rol: 'usta' });
    await bekle('!document.querySelector("form[data-form=\\"modalUstaEkle\\"]")');
    await metinBekle('Mehmet Usta');
    dogrula(veriDosyasi().ustalar.length === 4, 'Yeni usta eklendi');
    await ekranKaydet('ui-10-ayarlar');

    // 15b) Yedek al → veri değiştir → yedekten geri yükle
    const yedekYol = path.join(os.tmpdir(), 'tamirhane-ui-yedek-' + Date.now() + '.zip');
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: yedekYol });
    await tıkla('[data-a="yedekAl"]');
    for (let i = 0; i < 80 && !fs.existsSync(yedekYol); i++) await uyku(100);
    dogrula(fs.existsSync(yedekYol) && fs.statSync(yedekYol).size > 200, 'Yedek .zip dosyası oluşturuldu (' + (fs.existsSync(yedekYol) ? fs.statSync(yedekYol).size : 0) + ' bayt)');

    await tıkla('[data-a="git"][data-ekran="stok"]');
    await metinBekle('Yağ filtresi');
    await tıkla('[data-a="stokEkleAc"]');
    await bekle('document.querySelector("form[data-form=\\"modalStokEkle\\"]")');
    await formGonder('form[data-form="modalStokEkle"]', { ad: 'Test filtresi', adet: '1', alisFiyat: '10', satisFiyat: '20' });
    await bekle('!document.querySelector("form[data-form=\\"modalStokEkle\\"]")');
    await metinBekle('Test filtresi');
    dogrula(veriDosyasi().stok.length === 2, 'Yedekten sonra stoğa bir parça eklendi (geri yüklemenin silmesi gereken)');

    await tıkla('[data-a="git"][data-ekran="ayarlar"]');
    await metinBekle('Yedekleme ve veriler');
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [yedekYol] });
    dialog.showMessageBox = async () => ({ response: 1 });
    await tıkla('[data-a="yedekGeri"]');
    await uyku(1600);
    v = veriDosyasi();
    dogrula(!v.stok.some(s => s.ad === 'Test filtresi'), 'Yedekten geri yükleme çalıştı: yedekten sonra eklenen parça geri alındı');
    dogrula(v.stok.some(s => s.ad === 'Yağ filtresi') && v.isler.length === 2 && v.araclar.length === 1 && v.ustalar.length === 4, 'Geri yüklemede işler, araç, stok ve ustalar yedeğe döndü');
    dogrula(fs.readdirSync(path.join(veriKlasoru, 'fotograflar')).length === 1, 'Geri yüklemede fotoğraf da yerine geldi');
    await ekranKaydet('ui-10b-yedek-sonrasi');

    // 16) Bugün ekranı dolu hali
    await tıkla('[data-a="git"][data-ekran="bugun"]');
    await metinBekle('Açık işler');
    m = await ekranMetni();
    dogrula(m.includes('400,00 ₺') && m.includes('1.568,00 ₺') && m.includes('Yağ ve filtre bakımı'), 'Bugün ekranı: giren para, alacak ve açık iş doğru');
    dogrula(m.includes('Bakım kmsi geldi') && m.includes('Ahmet Yılmaz'), 'Bakım zamanı gelenler listesinde araç ve neden yazıyor');
    const sikayetGorunur = await js(`(() => { const el = document.querySelector('.mini-satir .sikayet'); if (!el) return -1; return el.clientWidth; })()`);
    dogrula(sikayetGorunur > 120, 'Açık iş satırında şikâyet için yeterli genişlik var (' + sikayetGorunur + ' px)');
    await ekranKaydet('ui-11-bugun-dolu');

    // 17) Hızlı plaka araması (üst bar)
    await js(`(() => { const el = document.getElementById('hizliPlaka'); el.value = '34abc123'; el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })()`);
    await metinBekle('Bu aracın eski işleri');
    dogrula((await ekranMetni()).includes('Ahmet Yılmaz'), 'Üst bardan plaka araması geçmişi açtı');

    console.log('\nUI TEST TAMAM — ' + adimSayisi + ' doğrulama geçti');
    app.exit(0);
  } catch (err) {
    console.error('\nUI TEST HATASI: ' + (err && err.message ? err.message : err));
    try { await ekranKaydet('ui-hata'); } catch (e) { }
    app.exit(1);
  }
})();
