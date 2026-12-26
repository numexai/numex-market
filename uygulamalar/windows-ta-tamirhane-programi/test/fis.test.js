'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Depo } = require('../src/store');
const { fisHtml } = require('../src/fis');

function ornek() {
  const klasor = fs.mkdtempSync(path.join(os.tmpdir(), 'tamirhane-fis-'));
  const depo = new Depo(klasor);
  depo.ayarlariGuncelle({ isletmeAdi: 'Yılmaz Oto Tamir', telefon: '0212 555 44 33', adres: 'Kadıköy / İstanbul', kdvOrani: 20, fisNotu: 'Teşekkürler.' });
  const arac = depo.aracKaydet({ plaka: '34 ABC 123', marka: 'Renault', model: 'Clio', sahipAd: 'Ahmet Yılmaz', telefon: '0532 111 22 33' });
  const is = depo.isAcil({ plaka: arac.plaka, sikayet: 'Frende ses var', km: 120500, ustaId: depo.veri.ustalar[0].id });
  depo.iscilikEkle(is.id, { ad: 'Fren balatası değişimi', tutar: 700 });
  depo.parcaEkle(is.id, { ad: 'Fren balatası takımı', adet: 1, birimFiyat: 500, maliyet: 300 });
  depo.odemeEkle(is.id, { tutar: 400, yontem: 'nakit', not: 'kalanı yarın' });
  return { depo, is };
}

test('servis fişi: işletme, araç, kalemler, KDV, toplam, ödenen ve kalan doğru yazılır', () => {
  const { depo, is } = ornek();
  const html = fisHtml(depo, is.id);
  assert.ok(html.includes('Yılmaz Oto Tamir'));
  assert.ok(html.includes('0212 555 44 33'));
  assert.ok(html.includes('34ABC123'));
  assert.ok(html.includes('Ahmet Yılmaz'));
  assert.ok(html.includes('Renault Clio'));
  assert.ok(html.includes('120.500 km'));
  assert.ok(html.includes('Frende ses var'));
  assert.ok(html.includes('Usta 1'));
  assert.ok(html.includes('Fren balatası değişimi'));
  assert.ok(html.includes('Fren balatası takımı'));
  assert.ok(html.includes('700,00 ₺'));
  assert.ok(html.includes('500,00 ₺'));
  assert.ok(html.includes('KDV (%20)'));
  assert.ok(html.includes('240,00 ₺'));
  assert.ok(html.includes('1.440,00 ₺'));
  assert.ok(html.includes('400,00 ₺'));
  assert.ok(html.includes('1.040,00 ₺'));
  assert.ok(html.includes('kalanı yarın'));
  assert.ok(html.includes(is.no));
  assert.ok(html.includes('Servis Fişi') || html.includes('SERVİS FİŞİ'));
});

test('servis fişi: tamamı ödenmişse "Ödendi / Tamam" yazar; KDV 0 ise KDV satırı olmaz', () => {
  const { depo, is } = ornek();
  depo.ayarlariGuncelle({ kdvOrani: 0 });
  const html = fisHtml(depo, is.id);
  assert.ok(!html.includes('KDV (%'));
  // 1200 - 400 = 800 kalan: ödeme 800 daha
  depo.odemeEkle(is.id, { tutar: 800, yontem: 'kart' });
  const html2 = fisHtml(depo, is.id);
  assert.ok(html2.includes('Tamam'));
  assert.ok(!html2.includes('Kalan'));
});

test('servis fişi: kullanıcı verisindeki HTML karakterleri kaçırılır', () => {
  const { depo } = ornek();
  const arac = depo.aracKaydet({ plaka: '06 XY 001', sahipAd: '<script>alert(1)</script>', model: 'A & B "test"' });
  const is = depo.isAcil({ plaka: arac.plaka, sikayet: 'Şikâyet <b>kalın</b> & "tırnak"', km: 1000 });
  const html = fisHtml(depo, is.id);
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('&amp;'));
  assert.ok(html.includes('&quot;tırnak&quot;'));
});
