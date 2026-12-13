'use strict';

const assert = require('assert');
const { daireDurumu, yilOzeti, para } = require('../hesap');

let gecen = 0;
function test(ad, fn) {
  try {
    fn();
    gecen++;
    console.log('  ✓ ' + ad);
  } catch (e) {
    console.error('  ✗ ' + ad);
    console.error('    ' + e.message);
    process.exitCode = 1;
  }
}

console.log('Aidat / gecikme hesabı');

test('hiç ödeme yoksa her ay 750 + %5 gecikme borç yazar', () => {
  const d = daireDurumu({ odenenAylar: [], yil: 2026, sonAy: 3, aylikAidat: 750 });
  assert.strictEqual(d.aylar.length, 3);
  assert.strictEqual(d.borc, 3 * (750 + 37.5)); // 2362.5
  assert.strictEqual(d.gecikme, 112.5);
  assert.strictEqual(d.gecikmisAySayisi, 3);
});

test('ödenen aylar borca sayılmaz, gecikme yazmaz', () => {
  const d = daireDurumu({ odenenAylar: [1, 2], yil: 2026, sonAy: 3, aylikAidat: 750 });
  assert.strictEqual(d.borc, 787.5);
  assert.strictEqual(d.odenen, 1500);
  assert.strictEqual(d.gecikmisAySayisi, 1);
  assert.strictEqual(d.aylar[0].odendi, true);
  assert.strictEqual(d.aylar[2].odendi, false);
});

test('tüm aylar ödendiyse borç sıfır', () => {
  const d = daireDurumu({ odenenAylar: [1, 2, 3], yil: 2026, sonAy: 3 });
  assert.strictEqual(d.borc, 0);
  assert.strictEqual(d.gecikme, 0);
});

test('son tahakkuk ayından sonraki ödemeler hesaba girmez', () => {
  const d = daireDurumu({ odenenAylar: [1, 5], yil: 2026, sonAy: 3 });
  assert.strictEqual(d.aylar.length, 3);
  assert.strictEqual(d.borc, 2 * 787.5);
});

test('sonAy 0 ise (gelecek yıl) borç doğmaz', () => {
  const d = daireDurumu({ odenenAylar: [], yil: 2030, sonAy: 0 });
  assert.strictEqual(d.borc, 0);
  assert.strictEqual(d.aylar.length, 0);
});

test('12 ay ödenmemiş daire 12×787,5 = 9450 TL borçlu', () => {
  const d = daireDurumu({ odenenAylar: [], yil: 2025, sonAy: 12 });
  assert.strictEqual(d.borc, 9450);
});

test('yıl özeti: kasa = toplanan - harcanan', () => {
  const d = daireDurumu({ odenenAylar: [1], yil: 2026, sonAy: 2 });
  const ozet = yilOzeti({
    odemeler: [{ ay: 1 }],
    giderler: [{ tutar: 200 }, { tutar: 100.5 }],
    daireDurumlari: [d]
  });
  assert.strictEqual(ozet.toplanan, 750);
  assert.strictEqual(ozet.harcanan, 300.5);
  assert.strictEqual(ozet.kasa, 449.5);
  assert.strictEqual(ozet.bekleyen, 787.5);
});

test('kuruş yuvarlaması bozmuyor (para)', () => {
  assert.strictEqual(para(0.1 + 0.2), 0.3);
  assert.strictEqual(para(750 * 0.05), 37.5);
});

console.log(`\n${gecen} test geçti${process.exitCode ? ', HATALAR VAR' : ''}.`);
