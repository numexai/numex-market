// Ödeme ve doğrulama birim testleri.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { luhnGecerliMi, sonKullanmaGecerliMi, adresDogrula, kartDogrula, telefonNormalize, adetDogrula } from '../src/validation.js';
import { odemeAl, odemeSaglayiciSec, saglayiciHazirMi } from '../src/payment.js';

test('Luhn: bilinen test kartları', () => {
  assert.equal(luhnGecerliMi('4242 4242 4242 4242'), true);
  assert.equal(luhnGecerliMi('4000 0000 0000 0002'), true);
  assert.equal(luhnGecerliMi('4242 4242 4242 4241'), false);
  assert.equal(luhnGecerliMi('1234'), false);
  assert.equal(luhnGecerliMi(''), false);
});

test('son kullanma tarihi: geçmiş ve çok uzak yıllar reddedilir', () => {
  const simdi = new Date(2026, 11, 16);
  assert.equal(sonKullanmaGecerliMi(12, 2026, simdi), true);
  assert.equal(sonKullanmaGecerliMi(11, 2026, simdi), false);
  assert.equal(sonKullanmaGecerliMi(1, 2020, simdi), false);
  assert.equal(sonKullanmaGecerliMi(13, 2028, simdi), false);
  assert.equal(sonKullanmaGecerliMi(1, 2045, simdi), false);
});

test('telefon normalizasyonu', () => {
  assert.equal(telefonNormalize('0532 123 45 67'), '05321234567');
  assert.equal(telefonNormalize('5321234567'), '05321234567');
  assert.equal(telefonNormalize('+90 532 123 45 67'), '05321234567');
  assert.equal(telefonNormalize('12345'), null);
});

test('adres doğrulama eksik alanları raporlar, geçerli adresi kabul eder', () => {
  const hatali = adresDogrula({ ad_soyad: 'Ali', eposta: 'x', telefon: '12', adres: 'kısa', ilce: '', sehir: '', posta_kodu: '12' });
  assert.deepEqual(Object.keys(hatali.hatalar).sort(), ['ad_soyad', 'adres', 'eposta', 'ilce', 'posta_kodu', 'sehir', 'telefon']);
  const gecerli = adresDogrula({
    ad_soyad: 'Deniz Yılmaz',
    eposta: 'Deniz@Example.com',
    telefon: '0532 123 45 67',
    adres: 'Teşvikiye Mahallesi, Güzel Sokak No: 12 Daire 4',
    ilce: 'Şişli',
    sehir: 'İstanbul',
    posta_kodu: '34365',
  });
  assert.deepEqual(gecerli.hatalar, {});
  assert.equal(gecerli.deger.eposta, 'deniz@example.com');
  assert.equal(gecerli.deger.telefon, '05321234567');
});

test('adet doğrulama 0–10 arası tam sayı kabul eder', () => {
  assert.equal(adetDogrula(3), 3);
  assert.equal(adetDogrula(0), 0);
  assert.equal(adetDogrula(11), null);
  assert.equal(adetDogrula(1.5), null);
  assert.equal(adetDogrula('abc'), null);
});

test('kart doğrulama: CVV, isim ve tarih', () => {
  const simdi = new Date(2026, 11, 16);
  const r = kartDogrula({ kart_numarasi: '4242424242424242', kart_adi: 'Deniz Yılmaz', son_ay: 12, son_yil: 2028, cvv: '12' }, simdi);
  assert.equal(r.hatalar.cvv, 'CVV 3 haneli olmalı.');
  assert.equal(r.hatalar.kart_numarasi, undefined);
});

test('test sağlayıcı: onaylı kart referans üretir, özel test kartları reddedilir', async () => {
  const simdi = new Date(2026, 11, 16);
  const onay = await odemeAl({ saglayici: 'test', tutar: 1000, kart: { numara: '4242424242424242', ad: 'Deniz Yılmaz', ay: 12, yil: 2028, cvv: '123' }, siparisKodu: 'MIRA-TEST-0001', simdi });
  assert.equal(onay.basarili, true);
  assert.equal(onay.referans, 'TEST-MIRA-TEST-0001-4242');

  for (const [numara, kod] of [
    ['4000000000000002', 'YETERSIZ_BAKIYE'],
    ['4000000000000069', 'SON_KULLANMA_HATASI'],
    ['4000000000000119', 'ISLEM_REDDI'],
  ]) {
    const r = await odemeAl({ saglayici: 'test', tutar: 1000, kart: { numara, ad: 'Deniz Yılmaz', ay: 12, yil: 2028, cvv: '123' }, siparisKodu: 'X', simdi });
    assert.equal(r.basarili, false);
    assert.equal(r.kod, kod);
  }
});

test('gerçek sağlayıcı adaptörü anahtarsız sahte onay üretmez', async () => {
  assert.equal(odemeSaglayiciSec({}).kod, 'test');
  assert.equal(odemeSaglayiciSec({ MIRA_ODEME_SAGLAYICI: 'iyzico' }).kod, 'iyzico');
  assert.equal(saglayiciHazirMi('iyzico', {}), false);
  assert.equal(saglayiciHazirMi('stripe', { MIRA_STRIPE_SECRET_KEY: 'x' }), true);
  const r = await odemeAl({ saglayici: 'iyzico', tutar: 100, kart: { numara: '4242424242424242', ad: 'A B', ay: 12, yil: 2028, cvv: '123' }, siparisKodu: 'X', env: {} });
  assert.equal(r.basarili, false);
  assert.equal(r.kod, 'SAGLAYICI_YOK');
  const r2 = await odemeAl({ saglayici: 'stripe', tutar: 100, kart: {}, siparisKodu: 'X', env: { MIRA_STRIPE_SECRET_KEY: 'sk_test_x' } });
  assert.equal(r2.basarili, false);
  assert.equal(r2.kod, 'SAGLAYICI_ETKIN_DEGIL');
});
