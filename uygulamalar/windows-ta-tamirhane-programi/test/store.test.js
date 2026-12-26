'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Depo, plakaNorm } = require('../src/store');
const { gunMetni, gunEkle } = require('../src/yzaman');
const { zipOlustur, zipAc } = require('../src/zip');

function geciciDepo() {
  const klasor = fs.mkdtempSync(path.join(os.tmpdir(), 'tamirhane-test-'));
  return { depo: new Depo(klasor), klasor };
}

function ornekArac(depo) {
  return depo.aracKaydet({ plaka: '34 abc 123', marka: 'Renault', model: 'Clio', yil: '2015', sahipAd: 'Ahmet Yılmaz', telefon: '0532 111 22 33' });
}

test('plaka normalleştirme: boşluk, tire, küçük harf', () => {
  assert.equal(plakaNorm('34 abc 123'), '34ABC123');
  assert.equal(plakaNorm('06-ks-456'), '06KS456');
  assert.equal(plakaNorm('  '), '');
});

test('araç kaydı: aynı plaka ikinci kez yeni kayıt açmaz, bilgileri günceller', () => {
  const { depo } = geciciDepo();
  const a1 = ornekArac(depo);
  const a2 = depo.aracKaydet({ plaka: '34ABC123', sahipAd: 'Ahmet Yılmaz', telefon: '0532 999 88 77' });
  assert.equal(a1.id, a2.id);
  assert.equal(depo.veri.araclar.length, 1);
  assert.equal(a2.telefon, '0532 999 88 77');
  assert.equal(a2.marka, 'Renault');
  assert.ok(depo.aracBul('34 aBc 123'));
});

test('plaka geçmişi: önceki işler sahibiyle birlikte döner', () => {
  const { depo } = geciciDepo();
  const a = ornekArac(depo);
  depo.isAcil({ plaka: '34ABC123', sikayet: 'Fren sesi', km: 120000 });
  depo.isAcil({ plaka: '34ABC123', sikayet: 'Yağ değişimi', km: 125000 });
  const g = depo.aracGecmisi('34 abc 123');
  assert.equal(g.arac.sahipAd, 'Ahmet Yılmaz');
  assert.equal(g.isler.length, 2);
  assert.equal(g.isler[0].km, 125000); // en yeni önce
  assert.ok(g.isler[0].hesap);
  assert.equal(depo.aracGecmisi('99 ZZ 999'), null);
});

test('iş emri: numara artar, şikâyet zorunlu, km araca işlenir', () => {
  const { depo } = geciciDepo();
  ornekArac(depo);
  const yil = new Date().getFullYear();
  const i1 = depo.isAcil({ plaka: '34ABC123', sikayet: 'Motor arıza lambası', km: 100000 });
  const i2 = depo.isAcil({ plaka: '34ABC123', sikayet: 'Lastik', km: 90000 });
  assert.equal(i1.no, `${yil}-001`);
  assert.equal(i2.no, `${yil}-002`);
  assert.equal(depo.aracBul('34ABC123').guncelKm, 100000); // daha büyük km korunur
  assert.throws(() => depo.isAcil({ plaka: '34ABC123', sikayet: '  ', km: 1 }), /Şikâyet/);
  assert.throws(() => depo.isAcil({ plaka: '00YOK00', sikayet: 'x', km: 1 }), /Araç/);
});

test('durum takibi: bekliyor → yapılıyor → parça bekliyor → hazır → teslim', () => {
  const { depo } = geciciDepo();
  const a = ornekArac(depo);
  const u = depo.veri.ustalar[0];
  const is = depo.isAcil({ plaka: a.plaka, sikayet: 'Debriyaj', km: 50000, ustaId: u.id });
  assert.equal(is.durum, 'bekliyor');
  assert.equal(is.ustaId, u.id);
  assert.equal(is.kapanis, null);
  depo.isDurum(is.id, 'yapiliyor');
  depo.isDurum(is.id, 'parca_bekliyor');
  depo.isDurum(is.id, 'hazir');
  assert.equal(depo.isBul(is.id).kapanis, null);
  depo.isDurum(is.id, 'teslim');
  assert.ok(depo.isBul(is.id).kapanis);
  assert.throws(() => depo.isDurum(is.id, 'uçtu'), /Bilinmeyen durum/);
  // teslimden geri alınınca kapanış temizlenir
  depo.isDurum(is.id, 'hazir');
  assert.equal(depo.isBul(is.id).kapanis, null);
});

test('hesap: parça + işçilik − indirim, KDV, ödeme ve kalan', () => {
  const { depo } = geciciDepo();
  const a = ornekArac(depo);
  depo.ayarlariGuncelle({ kdvOrani: 20 });
  const is = depo.isAcil({ plaka: a.plaka, sikayet: 'Bakım', km: 10000 });
  depo.parcaEkle(is.id, { ad: 'Yağ filtresi', adet: 1, birimFiyat: 150, maliyet: 90 });
  depo.parcaEkle(is.id, { ad: 'Motor yağı', adet: 4, birimFiyat: 250, maliyet: 180 });
  depo.iscilikEkle(is.id, { ad: 'Yağ değişim işçiliği', tutar: 400 });
  depo.isGuncelle(is.id, { indirim: 50 });
  const h = depo.hesap(depo.isBul(is.id));
  assert.equal(h.parca, 1150);      // 150 + 4*250
  assert.equal(h.iscilik, 400);
  assert.equal(h.indirim, 50);
  assert.equal(h.araToplam, 1500);  // 1150+400-50
  assert.equal(h.kdv, 300);         // %20
  assert.equal(h.toplam, 1800);
  assert.equal(h.maliyet, 810);     // 90 + 4*180
  assert.equal(h.kar, 690);         // 1500 - 810

  depo.odemeEkle(is.id, { tutar: 1000, yontem: 'nakit' });
  const h2 = depo.hesap(depo.isBul(is.id));
  assert.equal(h2.odenen, 1000);
  assert.equal(h2.kalan, 800);

  depo.odemeEkle(is.id, { tutar: 800, yontem: 'kart' });
  assert.equal(depo.hesap(depo.isBul(is.id)).kalan, 0);
  assert.equal(depo.borclular().length, 0);

  // ödeme silme düzeltmesi
  const sonOdeme = depo.isBul(is.id).odemeler[1];
  depo.odemeSil(is.id, sonOdeme.id);
  assert.equal(depo.hesap(depo.isBul(is.id)).kalan, 800);
});

test('KDV oranı 0 ise KDV eklenmez; indirim ara toplamı aşamaz', () => {
  const { depo } = geciciDepo();
  const a = ornekArac(depo);
  depo.ayarlariGuncelle({ kdvOrani: 0 });
  const is = depo.isAcil({ plaka: a.plaka, sikayet: 'X', km: 1 });
  depo.iscilikEkle(is.id, { ad: 'İşçilik', tutar: 300 });
  depo.isGuncelle(is.id, { indirim: 9999 });
  const h = depo.hesap(depo.isBul(is.id));
  assert.equal(h.indirim, 300);
  assert.equal(h.kdv, 0);
  assert.equal(h.toplam, 0);
});

test('stok: parça takılınca düşer, silinince/azaltılınca geri gelir; azalınca uyarı verir', () => {
  const { depo } = geciciDepo();
  const a = ornekArac(depo);
  const stok = depo.stokEkle({ kod: 'YF-100', ad: 'Yağ filtresi', adet: 5, alisFiyat: 80, satisFiyat: 140, kritikSeviye: 3 });
  const is = depo.isAcil({ plaka: a.plaka, sikayet: 'Bakım', km: 1000 });

  const r = depo.parcaEkle(is.id, { stokId: stok.id, adet: 2 });
  assert.equal(r.stokAdedi, 3);
  assert.equal(r.kalem.birimFiyat, 140); // satış fiyatından
  assert.equal(r.kalem.maliyet, 80);
  assert.equal(depo.stokUyarilari().length, 1); // 3 <= kritik 3

  const kalemId = r.kalem.id;
  depo.parcaGuncelle(is.id, kalemId, { adet: 1 });
  assert.equal(depo.veri.stok[0].adet, 4);
  assert.equal(depo.stokUyarilari().length, 0);

  depo.parcaGuncelle(is.id, kalemId, { adet: 2 });
  assert.equal(depo.veri.stok[0].adet, 3);

  depo.parcaSil(is.id, kalemId);
  assert.equal(depo.veri.stok[0].adet, 5);

  // iş silinince içindeki stoklu parçalar stoğa döner
  depo.parcaEkle(is.id, { stokId: stok.id, adet: 4 });
  assert.equal(depo.veri.stok[0].adet, 1);
  depo.isSil(is.id);
  assert.equal(depo.veri.stok[0].adet, 5);
});

test('stok: kritik seviye girilmemişse genel uyarı seviyesi kullanılır', () => {
  const { depo } = geciciDepo();
  depo.ayarlariGuncelle({ stokUyariSeviyesi: 2 });
  const s = depo.stokEkle({ ad: 'Hava filtresi', adet: 2 });
  assert.equal(s.kritikSeviye, null);
  assert.equal(depo.stokUyarilari().length, 1);
  depo.stokGuncelle(s.id, { adet: 3 });
  assert.equal(depo.stokUyarilari().length, 0);
});

test('günlük rapor: bugün tahsil edilen para ve işler', () => {
  const { depo } = geciciDepo();
  const a = ornekArac(depo);
  const is = depo.isAcil({ plaka: a.plaka, sikayet: 'Onarım', km: 1000 });
  depo.iscilikEkle(is.id, { ad: 'Tamir', tutar: 1000 });
  depo.odemeEkle(is.id, { tutar: 600, yontem: 'nakit' });
  depo.odemeEkle(is.id, { tutar: 400, yontem: 'kart' });
  const r = depo.gunlukOzet(gunMetni());
  assert.equal(r.tahsilat, 1000);
  assert.equal(r.acilanIsler, 1);
  assert.equal(r.yontemler.nakit, 600);
  assert.equal(r.yontemler.kart, 400);
  // dünkü ödeme bugünü etkilemez
  const dun = gunEkle(gunMetni(), -1);
  depo.odemeEkle(is.id, { tutar: 50, yontem: 'nakit', tarih: dun });
  assert.equal(depo.gunlukOzet(gunMetni()).tahsilat, 1000);
  assert.equal(depo.gunlukOzet(dun).tahsilat, 50);
});

test('aylık rapor: net kâr, tahsilat, usta bazlı döküm', () => {
  const { depo } = geciciDepo();
  const a = ornekArac(depo);
  const usta1 = depo.veri.ustalar[0];
  const usta2 = depo.veri.ustalar[1];
  depo.ayarlariGuncelle({ kdvOrani: 20 });

  const i1 = depo.isAcil({ plaka: a.plaka, sikayet: 'Fren', km: 1000, ustaId: usta1.id });
  depo.parcaEkle(i1.id, { ad: 'Balata', adet: 1, birimFiyat: 500, maliyet: 300 });
  depo.iscilikEkle(i1.id, { ad: 'Fren işçilik', tutar: 700 });
  depo.odemeEkle(i1.id, { tutar: 400 });
  depo.isDurum(i1.id, 'teslim'); // toplam 1440, ara 1200, kâr 900

  const i2 = depo.isAcil({ plaka: a.plaka, sikayet: 'Kayış', km: 1100, ustaId: usta2.id });
  depo.iscilikEkle(i2.id, { ad: 'Kayış işçilik', tutar: 300 });
  depo.isDurum(i2.id, 'teslim'); // ara 300, kâr 300

  const i3 = depo.isAcil({ plaka: a.plaka, sikayet: 'Açık iş', km: 1200, ustaId: usta2.id });
  depo.iscilikEkle(i3.id, { ad: 'Bekleyen', tutar: 999 });

  const bugun = new Date();
  const r = depo.aylikOzet(bugun.getFullYear(), bugun.getMonth() + 1);
  assert.equal(r.isSayisi, 2);
  assert.equal(r.ciro, 1800); // 1440 + 360
  assert.equal(r.kdv, 300);   // 240 + 60
  assert.equal(r.parcaMaliyet, 300);
  assert.equal(r.netKar, 1200); // (1200-300) + 300
  assert.equal(r.tahsilat, 400);
  assert.equal(r.alacak, Math.round((1440 - 400 + 360 + 999 * 1.2) * 100) / 100); // i1 kalanı 1040 + i2 ödenmemiş 360 + i3 1198.8
  assert.equal(r.ustaBazli.length, 2);
  assert.equal(r.ustaBazli[0].ad, 'Usta 1');
  assert.equal(r.ustaBazli[0].kar, 900);
  assert.equal(r.ustaBazli[1].kar, 300);
});

test('bakım hatırlatma: teslimden sonra tarih/km planı yazılır, yaklaşınca listede çıkar', () => {
  const { depo } = geciciDepo();
  depo.ayarlariGuncelle({ bakimAralikKm: 10000, bakimAralikAy: 6 });
  const a = ornekArac(depo);
  const is = depo.isAcil({ plaka: a.plaka, sikayet: 'Bakım', km: 80000 });
  depo.isDurum(is.id, 'teslim');
  const arac = depo.aracBul(a.plaka);
  assert.equal(arac.sonrakiBakimKm, 90000);
  assert.ok(arac.sonrakiBakimTarih);
  assert.equal(depo.bakimGelenler().length, 0);

  // tarihi yakına çek
  const yakin = gunEkle(gunMetni(), 5);
  depo.aracKaydet({ plaka: a.plaka, sonrakiBakimTarih: yakin });
  let liste = depo.bakimGelenler();
  assert.equal(liste.length, 1);
  assert.equal(liste[0].plaka, '34ABC123');
  assert.equal(liste[0].kalanGun, 5);

  // km yaklaşınca da çıkar (tarihi uzaklaştır)
  depo.aracKaydet({ plaka: a.plaka, sonrakiBakimTarih: gunEkle(gunMetni(), 200), guncelKm: 89500 });
  liste = depo.bakimGelenler();
  assert.equal(liste.length, 1);
  assert.equal(liste[0].kalanKm, 500);

  // uzaksa listeye girmez
  depo.aracKaydet({ plaka: a.plaka, guncelKm: 81000 });
  assert.equal(depo.bakimGelenler().length, 0);
});

test('kalıcılık: yeni Depo aynı klasörden verileri okur', () => {
  const { depo, klasor } = geciciDepo();
  const a = ornekArac(depo);
  depo.stokEkle({ ad: 'Buji', adet: 8, alisFiyat: 100, satisFiyat: 180 });
  const is = depo.isAcil({ plaka: a.plaka, sikayet: 'Kalıcılık', km: 500 });
  depo.iscilikEkle(is.id, { ad: 'Test', tutar: 100 });

  const depo2 = new Depo(klasor);
  assert.equal(depo2.veri.araclar.length, 1);
  assert.equal(depo2.veri.isler.length, 1);
  assert.equal(depo2.veri.stok[0].ad, 'Buji');
  assert.equal(depo2.veri.ustalar.length, 3); // 2 usta + çırak
  assert.equal(depo2.hesap(depo2.isBul(is.id)).toplam, 120);
});

test('yedek: zip al, veriyi boz, geri yükle — veri ve fotoğraf gelir', () => {
  const { depo, klasor } = geciciDepo();
  const a = ornekArac(depo);
  const is = depo.isAcil({ plaka: a.plaka, sikayet: 'Yedek testi', km: 700 });
  // sahte fotoğraf
  const geciciFoto = path.join(klasor, 'kaynak.jpg');
  fs.writeFileSync(geciciFoto, Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]));
  const foto = depo.fotoEkle(is.id, geciciFoto, 'ön sol');

  const yedekYolu = path.join(klasor, 'yedek.zip');
  depo.yedekAl(yedekYolu);
  assert.ok(fs.existsSync(yedekYolu));

  // veriyi sil, sonra yedekten dön
  depo.isSil(is.id);
  depo.aracSil(a.id);
  assert.equal(depo.veri.araclar.length, 0);

  const ozet = depo.yedekGeriYukle(yedekYolu);
  assert.equal(ozet.arac, 1);
  assert.equal(ozet.is, 1);
  const is2 = depo.isBul(is.id);
  assert.equal(is2.sikayet, 'Yedek testi');
  assert.equal(is2.fotolar.length, 1);
  assert.ok(fs.existsSync(depo.fotoYolu(foto.dosya)));
  assert.deepEqual(fs.readFileSync(depo.fotoYolu(foto.dosya)), Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]));

  // yanlış dosya yedeği hata verir
  const yanlis = path.join(klasor, 'yanlis.zip');
  fs.writeFileSync(yanlis, 'bu bir zip değil');
  assert.throws(() => depo.yedekGeriYukle(yanlis));
});

test('zip: Türkçe dosya adıyla yaz-oku turu', () => {
  const icerik = { 'fotograflar/ön-sol ğüşiöç.jpg': Buffer.from('içerik ığüşöç'), 'veri.json': Buffer.from('{"a":1}') };
  const buf = zipOlustur(Object.entries(icerik).map(([ad, veri]) => ({ ad, veri })));
  const geri = zipAc(buf);
  assert.equal(geri['veri.json'].toString(), '{"a":1}');
  assert.equal(geri['fotograflar/ön-sol ğüşiöç.jpg'].toString(), 'içerik ığüşöç');
});

test('fotoğraf: silme hem kaydı hem dosyayı kaldırır; iş silinince foto dosyaları da gider', () => {
  const { depo, klasor } = geciciDepo();
  const a = ornekArac(depo);
  const is = depo.isAcil({ plaka: a.plaka, sikayet: 'Foto', km: 1 });
  const kaynak = path.join(klasor, 'f.png');
  fs.writeFileSync(kaynak, Buffer.from([1, 2, 3]));
  const f1 = depo.fotoEkle(is.id, kaynak);
  const f2 = depo.fotoEkle(is.id, kaynak);
  assert.equal(depo.isBul(is.id).fotolar.length, 2);
  depo.fotoSil(is.id, f1.id);
  assert.equal(fs.existsSync(depo.fotoYolu(f1.dosya)), false);
  assert.equal(fs.existsSync(depo.fotoYolu(f2.dosya)), true);
  depo.isSil(is.id);
  assert.equal(fs.existsSync(depo.fotoYolu(f2.dosya)), false);
});

test('düzeltme: yanlış ustaya atanan iş devredilir; açık işi olan usta silinemez', () => {
  const { depo } = geciciDepo();
  const a = ornekArac(depo);
  const u1 = depo.veri.ustalar[0];
  const u2 = depo.veri.ustalar[1];
  const is = depo.isAcil({ plaka: a.plaka, sikayet: 'Düzeltme', km: 10, ustaId: u1.id });
  depo.isGuncelle(is.id, { ustaId: u2.id, km: 20, sikayet: 'Düzeltilmiş şikâyet' });
  assert.equal(depo.isBul(is.id).ustaId, u2.id);
  assert.equal(depo.isBul(is.id).km, 20);
  assert.throws(() => depo.ustaSil(u2.id), /açık iş/);
  depo.isDurum(is.id, 'teslim');
  depo.ustaSil(u2.id);
  assert.equal(depo.veri.ustalar.length, 2); // 3 başlangıçtan 1'i silindi
});
