'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../app/core.js');

test('kilo fiyatı: fiyat / (gram/1000), 2 basamak yuvarlı', () => {
  assert.equal(C.kiloFiyati(45, 500), 90);
  assert.equal(C.kiloFiyati(12.9, 250), 51.6);
  assert.equal(C.kiloFiyati(10, 300), 33.33);
  assert.equal(C.kiloFiyati(1000, 1000), 1000);
  assert.equal(C.kiloFiyati(0, 500), null);
  assert.equal(C.kiloFiyati(45, 0), null);
  assert.equal(C.kiloFiyati(NaN, 500), null);
});

test('para ve fiyat yazımı Türkçe biçimde', () => {
  assert.equal(C.paraYaz(1234.5), '1.234,50');
  assert.equal(C.paraYaz(45), '45,00');
  assert.equal(C.paraYaz(0.5), '0,50');
  assert.equal(C.fiyatYaz(45), '45,00 ₺');
  assert.equal(C.fiyatYaz(null), '');
});

test('kullanıcı girişi sayıya çevrilir: virgül ondalık, Türkçe binlik nokta', () => {
  assert.equal(C.sayiyaCevir('45,50'), 45.5);
  assert.equal(C.sayiyaCevir('1.234,56'), 1234.56);
  assert.equal(C.sayiyaCevir(' 500 '), 500);
  // nokta binlik ayırıcı (Türkçe yazım)
  assert.equal(C.sayiyaCevir('1.250'), 1250);
  assert.equal(C.sayiyaCevir('12.500'), 12500);
  assert.equal(C.sayiyaCevir('2.500'), 2500);
  assert.equal(C.sayiyaCevir('1.250.000'), 1250000);
  // nokta ondalık kalan biçimler
  assert.equal(C.sayiyaCevir('45.50'), 45.5);
  assert.equal(C.sayiyaCevir('0.250'), 0.25);
  assert.equal(C.sayiyaCevir('12.5'), 12.5);
  assert.equal(C.sayiyaCevir(1250), 1250);
  assert.ok(Number.isNaN(C.sayiyaCevir('abc')));
  assert.ok(Number.isNaN(C.sayiyaCevir('')));
  assert.ok(Number.isNaN(C.sayiyaCevir('-5')));
  assert.ok(Number.isNaN(C.sayiyaCevir('1.25.0')));
});

test('gramaj yazımı: g ve kg', () => {
  assert.equal(C.gramYaz(500), '500 g');
  assert.equal(C.gramYaz(250), '250 g');
  assert.equal(C.gramYaz(1000), '1 kg');
  assert.equal(C.gramYaz(1500), '1,5 kg');
  assert.equal(C.gramYaz(1250), '1,25 kg');
  assert.equal(C.gramYaz(0), '');
});

test('EAN-13 kontrol rakamı ve doğrulama', () => {
  assert.equal(C.ean13KontrolRakami('400638133393'), 1);
  assert.equal(C.ean13GecerliMi('4006381333931'), true);
  assert.equal(C.ean13GecerliMi('4006381333932'), false);
  assert.equal(C.ean13GecerliMi('869000000000'), false); // 12 hane, eksik
  assert.equal(C.ean13GecerliMi(''), false);
});

test('EAN-13 modülleri 95 bit, başlangıç/orta/bitiş koruma desenleri yerinde', () => {
  const m = C.ean13Modulleri('4006381333931');
  assert.equal(m.length, 95);
  assert.equal(m.slice(0, 3), '101');
  assert.equal(m.slice(45, 50), '01010');
  assert.equal(m.slice(92, 95), '101');
  assert.equal(C.ean13Modulleri('4006381333932'), null);
});

test('EAN-13 SVG çizimi: geçerli kodda çubuk üretir, geçersizde boş', () => {
  const svg = C.ean13Svg('4006381333931', 40);
  assert.match(svg, /^<svg /);
  assert.match(svg, /<rect /);
  assert.equal(C.ean13Svg('123', 40), '');
});

test('fiyat değişimi: eski fiyat saklanır, ürün işaretlenir, geri dönünce işaret kalkar', () => {
  const u = { id: '1', ad: 'Süt', fiyat: 40, gram: 1000, barkod: '', degisti: false, oncekiFiyat: null, degisimTarihi: null };

  const ayni = C.fiyatGuncelle(u, 40);
  assert.equal(ayni.degisti, false);
  assert.equal(ayni.oncekiFiyat, null);

  const u2 = C.fiyatGuncelle(u, 45, '2026-12-26T08:00:00.000Z');
  assert.equal(u2.fiyat, 45);
  assert.equal(u2.oncekiFiyat, 40);
  assert.equal(u2.degisti, true);
  assert.equal(u2.degisimTarihi, '2026-12-26T08:00:00.000Z');
  assert.equal(u.fiyat, 40, 'asıl ürün değişmemeli');

  // ikinci değişiklikte referans fiyat ilk değişiklik öncesi kalır
  const u3 = C.fiyatGuncelle(u2, 48, '2026-12-27T08:00:00.000Z');
  assert.equal(u3.oncekiFiyat, 40);
  assert.equal(u3.fiyat, 48);
  assert.equal(u3.degisti, true);

  // eski fiyata geri dönüş → işaret kalkar
  const geri = C.fiyatGuncelle(u3, 40);
  assert.equal(geri.degisti, false);
  assert.equal(geri.oncekiFiyat, null);
  assert.equal(geri.fiyat, 40);
});

test('fiyatı değişenler listesi', () => {
  const liste = [
    { id: '1', fiyat: 10, degisti: true, oncekiFiyat: 8 },
    { id: '2', fiyat: 20, degisti: false, oncekiFiyat: null },
    { id: '3', fiyat: 30, degisti: true, oncekiFiyat: 25 }
  ];
  assert.deepEqual(C.fiyatiDegisenler(liste).map(u => u.id), ['1', '3']);
});

test('etiket bilgisi: yazılar ve kilo fiyatı hazır', () => {
  const e = C.etiketBilgisi({ ad: 'Tam Yağlı Süt', fiyat: '45', gram: 1000, barkod: '4006381333931' });
  assert.equal(e.ad, 'Tam Yağlı Süt');
  assert.equal(e.fiyatYazi, '45,00 ₺');
  assert.equal(e.gramYazi, '1 kg');
  assert.equal(e.kiloYazi, 'Kg fiyatı: 45,00 ₺');
  assert.equal(e.barkodGecerli, true);
  assert.match(e.barkodSvg, /<svg/);

  const g = C.etiketBilgisi({ ad: 'Zeytin', fiyat: 120, gram: 500, barkod: '12345' });
  assert.equal(g.kiloYazi, 'Kg fiyatı: 240,00 ₺');
  assert.equal(g.barkodGecerli, false);
  assert.equal(g.barkodSvg, '');
  assert.equal(g.barkodYazi, '12345');

  const s = C.etiketBilgisi({ ad: 'Sakız', fiyat: 10, gram: '', barkod: '' });
  assert.equal(s.kiloYazi, '');
  assert.equal(s.gramYazi, '');
  assert.equal(s.barkodYazi, '');
});

test('gramajı olmayan ürün (sünger, pil) ve 1.250 fiyat', () => {
  const e = C.etiketBilgisi({ ad: 'Bulaşık Süngeri', fiyat: '1.250', gram: 0, barkod: '' });
  assert.equal(e.fiyatYazi, '1.250,00 ₺');
  assert.equal(e.gramYazi, '');
  assert.equal(e.kiloYazi, '');
  assert.equal(e.kilo, null);
  const p = C.etiketBilgisi({ ad: 'Kalem Pil', fiyat: '1.250', gram: '250', barkod: '' });
  assert.equal(p.kiloYazi, 'Kg fiyatı: 5.000,00 ₺');
});

test('sayfalama: her sayfada 21 etiket', () => {
  assert.equal(C.SAYFA_BASI, 21);
  assert.deepEqual(C.sayfalaraDiz([]), []);
  assert.equal(C.sayfalaraDiz(new Array(21).fill(1)).length, 1);
  const iki = C.sayfalaraDiz(new Array(22).fill(1));
  assert.equal(iki.length, 2);
  assert.equal(iki[0].length, 21);
  assert.equal(iki[1].length, 1);
  assert.equal(C.sayfalaraDiz(new Array(45).fill(1)).length, 3);
  assert.equal(C.sayfaSayisi(0), 1);
  assert.equal(C.sayfaSayisi(21), 1);
  assert.equal(C.sayfaSayisi(22), 2);
});

test('A4 düzeni sayfaya sığıyor (mm)', () => {
  const E = C.ETIKET;
  const en = E.kenarMm * 2 + E.sutun * E.enMm + (E.sutun - 1) * E.aralikMm;
  const boy = E.kenarMm * 2 + E.satir * E.boyMm + (E.satir - 1) * E.aralikMm;
  assert.ok(en <= E.sayfaEnMm, `en ${en} > ${E.sayfaEnMm}`);
  assert.ok(boy <= E.sayfaBoyMm, `boy ${boy} > ${E.sayfaBoyMm}`);
});
