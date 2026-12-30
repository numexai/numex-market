import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../lib/rules.js';

const SETTINGS = {
  weekendNights: [5, 6],
  weekendUplift: 20,
  childFreeUnder: 6,
  childHalfUntil: 12,
  longStayNights: 7,
  longStayDiscount: 10,
  cancelFreeDays: 3,
  cancelFeeNights: 1,
};
const rate1000 = R.resolveRate({ basePrice: 1000 }, SETTINGS);

test('tarih ve para biçimi: 30.12.2026 ve 1.250,00 ₺', () => {
  assert.equal(R.formatDate('2026-12-30'), '30.12.2026');
  assert.equal(R.formatDate('2027-01-05'), '05.01.2027');
  assert.equal(R.formatMoney(1250), '1.250,00 ₺');
  assert.equal(R.formatMoney(0), '0,00 ₺');
  assert.equal(R.formatMoney(1234567.5), '1.234.567,50 ₺');
  assert.equal(R.formatMoney(-150), '-150,00 ₺');
  assert.equal(R.formatMoney(99.9), '99,90 ₺');
});

test('geçersiz tarihler reddedilir', () => {
  assert.equal(R.isISODate('2026-02-31'), false);
  assert.equal(R.isISODate('30.12.2026'), false);
  assert.equal(R.isISODate('2026-12-30'), true);
  assert.deepEqual(R.nightsBetween('2026-12-30', '2026-12-30'), [], 'aynı gün → gece yok');
  assert.throws(() => R.assertISODate('2026-02-31'));
  assert.throws(() => R.nightsBetween('2026-12-30', '2026-12-29'));
});

test('geceler: giriş gecesi dahil, çıkış gecesi hariç', () => {
  assert.deepEqual(R.nightsBetween('2026-12-30', '2027-01-02'), ['2026-12-30', '2026-12-31', '2027-01-01']);
  assert.equal(R.addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(R.addDays('2026-12-30', -1), '2026-12-29');
  assert.equal(R.dow('2027-01-01'), 5, '1 Ocak 2027 Cuma');
  assert.equal(R.dow('2027-01-02'), 6, '2 Ocak 2027 Cumartesi');
  assert.equal(R.dow('2027-01-04'), 1, '4 Ocak 2027 Pazartesi');
});

test('çakışma: aynı gece iki kayıt olamaz; çıkış günü başka misafirin girişi olabilir', () => {
  // 06–09 Ocak ve 09–10 Ocak: aynı gün devir teslim → çakışma yok
  assert.equal(R.overlaps('2027-01-06', '2027-01-09', '2027-01-09', '2027-01-10'), false);
  // 06–09 Ocak ve 08–10 Ocak: 8 Ocak gecesi ikisi de tutuyor → çakışma
  assert.equal(R.overlaps('2027-01-06', '2027-01-09', '2027-01-08', '2027-01-10'), true);
  assert.equal(R.overlaps('2027-01-06', '2027-01-09', '2027-01-07', '2027-01-08'), true);
  assert.equal(R.overlaps('2027-01-06', '2027-01-09', '2027-01-10', '2027-01-12'), false);
});

test('findConflict: istek, rezerve ve konaklayan odayı tutar; iptal ve çıkış tutmaz', () => {
  const bookings = [
    { id: 'a', roomId: 'r1', checkIn: '2027-01-06', checkOut: '2027-01-09', status: 'booked' },
    { id: 'b', roomId: 'r1', checkIn: '2027-01-09', checkOut: '2027-01-11', status: 'cancelled' },
    { id: 'c', roomId: 'r1', checkIn: '2027-01-11', checkOut: '2027-01-12', status: 'checked_out' },
    { id: 'd', roomId: 'r2', checkIn: '2027-01-06', checkOut: '2027-01-09', status: 'request' },
  ];
  assert.equal(R.findConflict(bookings, { roomId: 'r1', checkIn: '2027-01-08', checkOut: '2027-01-10' })?.id, 'a');
  assert.equal(R.findConflict(bookings, { roomId: 'r1', checkIn: '2027-01-09', checkOut: '2027-01-11' }), null);
  assert.equal(R.findConflict(bookings, { roomId: 'r1', checkIn: '2027-01-11', checkOut: '2027-01-12' }), null);
  assert.equal(R.findConflict(bookings, { roomId: 'r2', checkIn: '2027-01-06', checkOut: '2027-01-07' })?.id, 'd');
  // kendi kaydını hariç tut
  assert.equal(R.findConflict(bookings, { id: 'a', roomId: 'r1', checkIn: '2027-01-07', checkOut: '2027-01-08' }), null);
});

test('çocuk ücreti: <6 ücretsiz, 6–12 yarı, 13+ tam', () => {
  assert.equal(R.childTier(0, rate1000), 'free');
  assert.equal(R.childTier(5, rate1000), 'free');
  assert.equal(R.childTier(6, rate1000), 'half');
  assert.equal(R.childTier(12, rate1000), 'half');
  assert.equal(R.childTier(13, rate1000), 'full');
  assert.equal(R.childUnits(8, rate1000), 0.5);
});

test('hafta sonu zammı ve çocuk fiyatı: 2 yetişkin + 4 ve 8 yaş, Çarşamba–Cumartesi (3 gece)', () => {
  // 6 Oca 2027 Çarşamba, 7 Perşembe, 8 Cuma (hafta sonu gecesi) → çıkış 9 Ocak
  const p = R.priceStay({ rate: rate1000, checkIn: '2027-01-06', checkOut: '2027-01-09', adults: 2, children: [4, 8] });
  // kişi başı 1000; 2 yetişkin + 0 (4 yaş) + 0,5 (8 yaş) = 2,5 birim → gece 2.500
  assert.equal(p.nightCount, 3);
  assert.deepEqual(p.nights.map((n) => n.perNight), [2500, 2500, 3000]);
  assert.equal(p.nights[2].upliftPct, 20);
  assert.equal(p.subtotal, 8000);
  assert.equal(p.discount, 0);
  assert.equal(p.total, 8000);
  assert.deepEqual(p.children.map((c) => c.tier), ['free', 'half']);
});

test('Cumartesi gecesi de zamlıdır, Pazar gecesi değildir', () => {
  // 2 Oca 2027 Cumartesi → 3 Oca Pazar
  const p = R.priceStay({ rate: rate1000, checkIn: '2027-01-02', checkOut: '2027-01-04', adults: 1 });
  assert.deepEqual(p.nights.map((n) => [n.date, n.upliftPct, n.perNight]), [
    ['2027-01-02', 20, 1200],
    ['2027-01-03', 0, 1000],
  ]);
  assert.equal(p.total, 2200);
});

test('7 gece ve üstü %10 indirim; 6 gece indirim yok', () => {
  // 4 Oca 2027 Pazartesi → 11 Ocak = 7 gece: Pzt, Sal, Çar, Per, Cum(zam), Cmt(zam), Paz
  const p7 = R.priceStay({ rate: rate1000, checkIn: '2027-01-04', checkOut: '2027-01-11', adults: 2 });
  assert.equal(p7.nightCount, 7);
  assert.equal(p7.subtotal, 4 * 2000 + 2 * 2400 + 2000); // 14.800
  assert.equal(p7.subtotal, 14800);
  assert.equal(p7.longStay, true);
  assert.equal(p7.discount, 1480);
  assert.equal(p7.total, 13320);

  // 6 gece: 4–10 Ocak
  const p6 = R.priceStay({ rate: rate1000, checkIn: '2027-01-04', checkOut: '2027-01-10', adults: 2 });
  assert.equal(p6.nightCount, 6);
  assert.equal(p6.subtotal, 12800);
  assert.equal(p6.longStay, false);
  assert.equal(p6.discount, 0);
  assert.equal(p6.total, 12800);
});

test('iptal bedeli: girişe 3 günden az kala bir gecelik ücret, 3 gün ve üstü ücretsiz', () => {
  const price = R.priceStay({ rate: rate1000, checkIn: '2027-01-08', checkOut: '2027-01-10', adults: 2 });
  // 8 Ocak Cuma gecesi zamlı: 2 × 1200 = 2400
  assert.equal(price.nights[0].perNight, 2400);

  assert.equal(R.cancellationFee({ price, checkIn: '2027-01-08', today: '2027-01-07', settings: SETTINGS }).fee, 2400);
  assert.equal(R.cancellationFee({ price, checkIn: '2027-01-08', today: '2027-01-06', settings: SETTINGS }).fee, 2400); // 2 gün
  assert.equal(R.cancellationFee({ price, checkIn: '2027-01-08', today: '2027-01-05', settings: SETTINGS }).fee, 0); // 3 gün → ücretsiz
  assert.equal(R.cancellationFee({ price, checkIn: '2027-01-08', today: '2026-12-20', settings: SETTINGS }).fee, 0);
  const late = R.cancellationFee({ price, checkIn: '2027-01-08', today: '2027-01-08', settings: SETTINGS });
  assert.equal(late.free, false);
  assert.equal(late.fee, 2400);
});

test('hesap dökümü: konaklama + gece bazlı ekstra + adet bazlı ekstra − ödemeler', () => {
  const booking = {
    status: 'in_house',
    checkIn: '2027-01-06',
    checkOut: '2027-01-09',
    adults: 2,
    children: [],
    extras: [
      { id: '1', name_tr: 'Minibar', qty: 2, unitPrice: 150, unit: 'adet', date: '2027-01-07' },
      { id: '2', name_tr: 'Kahvaltı', qty: 1, unitPrice: 250, unit: 'gece', date: '2027-01-06' },
    ],
    payments: [{ id: 'p1', amount: 3000, date: '2027-01-06', method: 'kart' }],
  };
  const f = R.buildFolio({ booking, room: { basePrice: 1000 }, settings: SETTINGS });
  // 3 gece: 2000 + 2000 + 2400 = 6400
  assert.equal(f.accommodation, 6400);
  assert.equal(f.extras[0].amount, 300);
  assert.equal(f.extras[1].amount, 750); // 250 × 3 gece
  assert.equal(f.extrasTotal, 1050);
  assert.equal(f.charges, 7450);
  assert.equal(f.paid, 3000);
  assert.equal(f.balance, 4450);
});

test('hesap dökümü: iptal edilen kayıtta yalnız iptal bedeli kalır', () => {
  const booking = {
    status: 'cancelled',
    checkIn: '2027-01-08',
    checkOut: '2027-01-10',
    adults: 2,
    children: [],
    cancelFee: 2400,
    extras: [],
    payments: [],
  };
  const f = R.buildFolio({ booking, room: { basePrice: 1000 }, settings: SETTINGS });
  assert.equal(f.accommodation, 0);
  assert.equal(f.cancelFee, 2400);
  assert.equal(f.charges, 2400);
  assert.equal(f.balance, 2400);
});

test('hesap dökümü: erken çıkışta gerçek konaklanan geceler faturalanır', () => {
  const booking = {
    status: 'checked_out',
    checkIn: '2027-01-06',
    checkOut: '2027-01-09',
    stayEnd: '2027-01-08',
    adults: 1,
    children: [],
    extras: [],
    payments: [],
  };
  const f = R.buildFolio({ booking, room: { basePrice: 1000 }, settings: SETTINGS });
  assert.equal(f.nights, 2);
  assert.equal(f.accommodation, 2000); // Çar 1000 + Per 1000
});

test('yüzde 20 yazarkasa gibi değil: kuruş yuvarlama', () => {
  const p = R.priceStay({ rate: R.resolveRate({ basePrice: 1333.33 }, SETTINGS), checkIn: '2027-01-08', checkOut: '2027-01-09', adults: 1 });
  assert.equal(p.nights[0].perNight, 1600); // 1333.33 * 1.2 = 1599.996 → 1600.00
  const p2 = R.priceStay({ rate: R.resolveRate({ basePrice: 999.99 }, SETTINGS), checkIn: '2027-01-06', checkOut: '2027-01-07', adults: 3, children: [10] });
  assert.equal(p2.total, 3499.97); // 3.5 × 999.99 = 3499.965 → 3499.97
});

test('grup hesabı: odalar ayrı fiyatlanır (hafta sonu, çocuk, indirim), tek hesapta toplanır; oda iptali iptal bedeliyle yansır', () => {
  const roomsById = new Map([
    ['a', { id: 'a', code: '101', name_tr: 'A', basePrice: 1000 }],
    ['b', { id: 'b', code: '102', name_tr: 'B', basePrice: 1500 }],
  ]);
  const legs = [
    { id: 'l1', roomId: 'a', status: 'booked', checkIn: '2027-01-06', checkOut: '2027-01-09', adults: 2, children: [] },
    { id: 'l2', roomId: 'b', status: 'booked', checkIn: '2027-01-06', checkOut: '2027-01-09', adults: 2, children: [8] },
  ];
  const group = {
    id: 'g1',
    extras: [
      { id: 'e1', name_tr: 'Minibar', qty: 2, unitPrice: 150, unit: 'adet' },
      { id: 'e2', name_tr: 'Kahvaltı', qty: 1, unitPrice: 250, unit: 'gece' },
    ],
    payments: [{ id: 'p1', amount: 5000 }],
  };
  let f = R.buildGroupFolio({ group, legs, roomsById, settings: SETTINGS });
  // A: 2 × 1000 → 2000, 2000, Cuma 2400 = 6400
  // B: (2 + 0,5) × 1500 = 3750 → 3750, 3750, Cuma 4500 = 12000
  assert.equal(f.legs[0].folio.accommodation, 6400);
  assert.equal(f.legs[1].folio.accommodation, 12000);
  assert.equal(f.accommodation, 18400);
  assert.equal(f.extrasTotal, 1050); // 300 + 250 × 3 gece (en uzun oda)
  assert.equal(f.charges, 19450);
  assert.equal(f.paid, 5000);
  assert.equal(f.balance, 14450);

  // B odası iptal edilirse: yalnız B'nin iptal bedeli eklenir, A odası etkilenmez
  const legs2 = [{ ...legs[0] }, { ...legs[1], status: 'cancelled', cancelFee: 3750 }];
  f = R.buildGroupFolio({ group, legs: legs2, roomsById, settings: SETTINGS });
  assert.equal(f.accommodation, 6400);
  assert.equal(f.cancelFee, 3750);
  assert.equal(f.charges, 6400 + 3750 + 1050);
});

test('kural dışı girdiler hata verir', () => {
  assert.throws(() => R.priceStay({ rate: rate1000, checkIn: '2027-01-06', checkOut: '2027-01-06', adults: 1 }));
  assert.throws(() => R.priceStay({ rate: rate1000, checkIn: '2027-01-06', checkOut: '2027-01-07', adults: 0 }));
  assert.throws(() => R.priceStay({ rate: rate1000, checkIn: '2027-01-06', checkOut: '2027-01-07', adults: 1, children: [25] }));
});
