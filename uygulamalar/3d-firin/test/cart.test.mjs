import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createCart, formatPrice, pickupSlots, buildOrder, makeOrderCode, slotValue, formatTime
} from '../src/cart.js';
import { PRODUCTS, getProduct } from '../src/data.js';

function memStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

test('katalog: beş ürün, fiyatlar pozitif, kimlikler tekil', () => {
  assert.equal(PRODUCTS.length, 5);
  const ids = new Set(PRODUCTS.map((p) => p.id));
  assert.equal(ids.size, PRODUCTS.length);
  for (const p of PRODUCTS) {
    assert.ok(p.price > 0 && Number.isInteger(p.price), p.id);
    assert.ok(p.name && p.desc && p.model, p.id);
  }
  assert.equal(getProduct('simit').price, 20);
  assert.equal(getProduct('yok'), null);
});

test('formatPrice: tam lira ve kuruş', () => {
  assert.equal(formatPrice(50), '50 ₺');
  assert.equal(formatPrice(12.5), '12,50 ₺');
  assert.equal(formatPrice(0), '0 ₺');
});

test('sepet: ekle, artır, azalt, sil, toplam', () => {
  const cart = createCart();
  assert.equal(cart.count(), 0);
  assert.equal(cart.total(PRODUCTS), 0);
  cart.add('simit');
  cart.add('simit', 2);
  cart.add('koy-ekmegi');
  assert.equal(cart.qty('simit'), 3);
  assert.equal(cart.count(), 4);
  assert.equal(cart.total(PRODUCTS), 3 * 20 + 50);
  cart.setQty('simit', 1);
  assert.equal(cart.total(PRODUCTS), 70);
  cart.setQty('simit', 0);
  assert.equal(cart.qty('simit'), 0);
  cart.remove('koy-ekmegi');
  assert.equal(cart.count(), 0);
  cart.add('simit', 999);
  assert.equal(cart.qty('simit'), 20, 'üst sınır uygulanır');
  cart.add('simit', -3);
  cart.add('', 2);
  assert.equal(cart.qty('simit'), 20, 'geçersiz ekleme yok sayılır');
});

test('sepet: kalıcılık (storage) ve bozuk kayıt', () => {
  const st = memStorage();
  const a = createCart(st);
  a.add('pogaca' in {} ? 'x' : 'peynirli-pogaca', 2);
  a.add('simit');
  const b = createCart(st);
  assert.equal(b.count(), 3);
  assert.equal(b.qty('peynirli-pogaca'), 2);
  st.setItem('kose-firin:cart', '{bozuk');
  const c = createCart(st);
  assert.equal(c.count(), 0);
});

test('pickupSlots: sabah 06:40 → ilk saat 07:00, 15 dakikalık adımlar', () => {
  const now = new Date(2026, 11, 16, 6, 40, 0);
  const slots = pickupSlots(now);
  assert.equal(slots[0].label, '07:00');
  assert.equal(slots[0].dayOffset, 0);
  assert.equal(slots[1].label, '07:15');
  assert.equal(slots[slots.length - 1].label, '18:45');
  const v = new Date(2026, 11, 16, 7, 0, 0);
  assert.equal(slots[0].value, slotValue(v));
});

test('pickupSlots: öğleden sonra geçerli ilk saat, geç saatte yarın', () => {
  const noon = pickupSlots(new Date(2026, 11, 16, 14, 45, 0));
  assert.equal(noon[0].label, '15:15');
  assert.ok(noon.every((s) => s.dayOffset === 0));

  const evening = pickupSlots(new Date(2026, 11, 16, 22, 0, 0));
  assert.ok(evening.length >= 8);
  assert.equal(evening[0].label, 'Yarın 07:00');
  assert.ok(evening.every((s) => s.dayOffset === 1));

  const late = pickupSlots(new Date(2026, 11, 16, 18, 20, 0)); // 18:40 sonrası ilk: 18:45; kalan az → yarın eklenir
  assert.equal(late[0].label, '18:45');
  assert.ok(late.some((s) => s.dayOffset === 1 && s.label === 'Yarın 07:00'));
});

test('formatTime iki hane', () => {
  assert.equal(formatTime(new Date(2026, 0, 1, 7, 5)), '07:05');
});

test('buildOrder: boş sepet ya da saatsiz null; dolu sepet sipariş', () => {
  const cart = createCart();
  const slot = { value: '2026-12-16T07:30', label: '07:30' };
  assert.equal(buildOrder(cart, PRODUCTS, slot), null);
  cart.add('simit', 2);
  cart.add('koy-ekmegi');
  assert.equal(buildOrder(cart, PRODUCTS, null), null);
  const order = buildOrder(cart, PRODUCTS, slot, new Date(2026, 11, 16, 7, 0));
  assert.equal(order.total, 90);
  assert.equal(order.items.length, 2);
  assert.equal(order.pickup.label, '07:30');
  assert.match(order.code, /^KF-\d{4}$/);
});

test('makeOrderCode 1000-9999 arası', () => {
  assert.equal(makeOrderCode(0), 'KF-1000');
  assert.equal(makeOrderCode(0.5), 'KF-5500');
  assert.equal(makeOrderCode(0.999999), 'KF-9999');
});
