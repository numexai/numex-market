'use strict';
// İstemci ortak yardımcısı (assets/js/common.js) testleri: sayfaların kullandığı
// { yontem, govde } sözleşmesinin fetch çağrısına doğru çevrildiğini doğrular.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function yukle(fetchSahte) {
  const kod = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'common.js'), 'utf8');
  const kum = { window: {}, fetch: fetchSahte, EventSource: function () {}, setTimeout, clearTimeout, Intl, Date };
  vm.runInNewContext(kod, kum);
  return kum.window.KB;
}

test('KB.istek: yontem alanı fetch methoduna çevrilir, gövde JSON gider', async () => {
  const cagrilar = [];
  const KB = yukle(async (url, sec) => {
    cagrilar.push({ url, sec });
    return { ok: true, status: 200, json: async () => ({ id: 's-1' }) };
  });
  const sonuc = await KB.istek('/api/siparisler', { yontem: 'POST', govde: { masa: 40, kalemler: [] } });
  assert.strictEqual(sonuc.id, 's-1');
  assert.strictEqual(cagrilar.length, 1);
  assert.strictEqual(cagrilar[0].url, '/api/siparisler');
  assert.strictEqual(cagrilar[0].sec.method, 'POST');
  assert.strictEqual('yontem' in cagrilar[0].sec, false);
  assert.strictEqual('govde' in cagrilar[0].sec, false);
  assert.strictEqual(cagrilar[0].sec.headers['Content-Type'], 'application/json');
  assert.strictEqual(cagrilar[0].sec.body, JSON.stringify({ masa: 40, kalemler: [] }));
});

test('KB.istek: PATCH yöntemi korunur; gövdesiz GET isteği gövde taşımaz', async () => {
  const cagrilar = [];
  const KB = yukle(async (url, sec) => {
    cagrilar.push({ url, sec });
    return { ok: true, status: 200, json: async () => ({ ok: true }) };
  });
  await KB.istek('/api/menu/mercimek', { yontem: 'PATCH', govde: { mevcut: false } });
  await KB.istek('/api/menu');
  assert.strictEqual(cagrilar[0].sec.method, 'PATCH');
  assert.strictEqual(cagrilar[1].sec.method, undefined);
  assert.strictEqual(cagrilar[1].sec.body, undefined);
});

test('KB.istek: sunucu hata dönerse Türkçe hata mesajını fırlatır', async () => {
  const KB = yukle(async () => ({ ok: false, status: 400, json: async () => ({ hata: 'Sepet boş' }) }));
  await assert.rejects(() => KB.istek('/api/siparisler', { yontem: 'POST', govde: {} }), /Sepet boş/);
});
