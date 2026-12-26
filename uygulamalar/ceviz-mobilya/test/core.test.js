'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../core.js');

function tl(s) { return C.parseTL(s); }

test('taksit planı: toplam tam bölünür, tarihler aylık ilerler', () => {
  const sch = C.generateSchedule(tl('12000'), 12, '2026-01-15', 'aylik');
  assert.equal(sch.length, 12);
  assert.equal(sch.reduce((t, s) => t + s.amount, 0), tl('12000'));
  assert.equal(sch[0].amount, tl('1000'));
  assert.equal(sch[0].dueDate, '2026-01-15');
  assert.equal(sch[11].dueDate, '2026-12-15');
});

test('taksit planı: ay sonu taşmaz (31 Ocak -> 28 Şubat)', () => {
  const sch = C.generateSchedule(tl('3000'), 3, '2026-01-31', 'aylik');
  assert.deepEqual(sch.map(s => s.dueDate), ['2026-01-31', '2026-02-28', '2026-03-31']);
});

test('taksit planı: kuruş artığı son taksite eklenir', () => {
  const sch = C.generateSchedule(tl('1000'), 3, '2026-02-01', 'aylik');
  assert.deepEqual(sch.map(s => s.amount), [33333, 33333, 33334]);
  assert.equal(sch.reduce((t, s) => t + s.amount, 0), tl('1000'));
});

test('taksit planı: haftalık ve iki haftalık', () => {
  const h = C.generateSchedule(tl('4000'), 4, '2026-03-02', 'haftalik');
  assert.deepEqual(h.map(s => s.dueDate), ['2026-03-02', '2026-03-09', '2026-03-16', '2026-03-23']);
  const i = C.generateSchedule(tl('4000'), 3, '2026-03-02', 'ikihaftalik');
  assert.deepEqual(i.map(s => s.dueDate), ['2026-03-02', '2026-03-16', '2026-03-30']);
});

test('satış: peşinat düşülür, kalan taksite bölünür', () => {
  const st = C.newState();
  const sale = C.createSale(st, {
    customerName: 'Ayşe Yılmaz', phone: '0532 000 00 00', product: 'Ceviz Yemek Masası',
    price: tl('30000'), downPayment: tl('6000'), count: 12, firstDueDate: '2026-02-10', period: 'aylik', date: '2026-01-20'
  });
  assert.equal(sale.schedule.length, 12);
  assert.equal(sale.schedule.reduce((t, s) => t + s.amount, 0), tl('24000'));
  assert.equal(sale.schedule[0].amount, tl('2000'));
  assert.equal(sale.status, 'active');
  assert.equal(st.customers.length, 1);
  assert.equal(st.payments.length, 1);
  assert.equal(st.payments[0].kind, 'pesinat');
  const v = C.saleView(sale, C.paymentsOf(st, sale.id), '2026-01-25');
  assert.equal(v.remaining, tl('24000'));
  assert.equal(v.totalPaid, tl('6000'));
});

test('kısmi ödeme: en eski taksite yazılır, kalan görünür', () => {
  const st = C.newState();
  const sale = C.createSale(st, {
    customerName: 'Ali', product: 'Orta Sehpa', price: tl('10000'), downPayment: tl('2000'),
    count: 4, firstDueDate: '2026-02-01', date: '2026-01-10'
  }); // taksitler 2000 x 4
  C.addPayment(st, { saleId: sale.id, amount: tl('1500'), date: '2026-02-01' });
  let v = C.saleView(sale, C.paymentsOf(st, sale.id), '2026-02-05');
  assert.equal(v.remaining, tl('6500'));
  assert.equal(v.overdueItems.length, 1);
  assert.equal(v.overdueItems[0].no, 1);
  assert.equal(v.overdueItems[0].remaining, tl('500'));

  // 2500 daha: 500 ilk taksiti kapatır, 2000 ikinciyi kapatır
  C.addPayment(st, { saleId: sale.id, amount: tl('2500'), date: '2026-02-20' });
  v = C.saleView(sale, C.paymentsOf(st, sale.id), '2026-03-02');
  assert.equal(v.alloc[0].paid, tl('2000'));
  assert.equal(v.alloc[1].paid, tl('2000'));
  assert.equal(v.alloc[2].paid, 0);
  assert.equal(v.remaining, tl('4000'));
  assert.equal(v.overdueItems.length, 0); // 3. taksit 1 Mart'ta, 2 Mart'ta günü geçmedi
});

test('toplu ödeme birkaç taksiti birden kapatır ve borç bitince satış kapanır', () => {
  const st = C.newState();
  const sale = C.createSale(st, {
    customerName: 'Veli', product: 'Koltuk Takımı', price: tl('15000'), downPayment: tl('3000'),
    count: 4, firstDueDate: '2026-02-01', date: '2026-01-10'
  }); // 3000 x 4
  C.addPayment(st, { saleId: sale.id, amount: tl('9000'), date: '2026-03-15' });
  let v = C.saleView(sale, C.paymentsOf(st, sale.id), '2026-03-16');
  assert.equal(v.remaining, tl('3000'));
  assert.equal(v.alloc.filter(a => a.paid === a.amount).length, 3);
  const lastPay = C.addPayment(st, { saleId: sale.id, amount: tl('3000'), date: '2026-04-01' });
  assert.ok(lastPay.id);
  assert.equal(sale.status, 'closed');
  assert.equal(C.payoffQuote(st, sale.id, '2026-04-02').remaining, 0);
  // kapalı satışa ödeme işlenemez
  assert.throws(() => C.addPayment(st, { saleId: sale.id, amount: 100, date: '2026-04-03' }), /borcu kalmamış/);
});

test('fazla ödeme reddedilir ve kalan söylenir', () => {
  const st = C.newState();
  const sale = C.createSale(st, {
    customerName: 'Can', product: 'Sandalye', price: tl('2000'), downPayment: tl('500'),
    count: 3, firstDueDate: '2026-02-01', date: '2026-01-10'
  });
  assert.throws(() => C.addPayment(st, { saleId: sale.id, amount: tl('1500.01'), date: '2026-02-01' }), /Kalan borç 1\.500,00 TL/);
  assert.equal(st.payments.length, 1);
  C.addPayment(st, { saleId: sale.id, amount: tl('1500'), date: '2026-02-01' });
  assert.equal(sale.status, 'closed');
});

test('erken kapanış: kalan borç doğru söylenir (günü gelmemiş taksitler dahil)', () => {
  const st = C.newState();
  const sale = C.createSale(st, {
    customerName: 'Deniz', product: 'Gardırop', price: tl('24000'), downPayment: tl('4000'),
    count: 10, firstDueDate: '2026-02-15', date: '2026-01-15'
  }); // 2000 x 10
  C.addPayment(st, { saleId: sale.id, amount: tl('3000'), date: '2026-02-15' });
  const q = C.payoffQuote(st, sale.id, '2026-02-20');
  assert.equal(q.remaining, tl('17000'));
  assert.equal(q.totalPaid, tl('7000'));
  // kalanı tek ödemede kapat
  C.addPayment(st, { saleId: sale.id, amount: q.remaining, date: '2026-02-20' });
  assert.equal(C.payoffQuote(st, sale.id, '2026-02-21').remaining, 0);
  assert.equal(sale.status, 'closed');
});

test('gecikme: yalnız günü geçmiş taksitler, en çok geciken üstte', () => {
  const st = C.newState();
  const s1 = C.createSale(st, { customerName: 'A', product: 'Masa', price: tl('6000'), downPayment: 0, count: 3, firstDueDate: '2026-01-10', date: '2026-01-01' });
  const s2 = C.createSale(st, { customerName: 'B', product: 'Sandalye', price: tl('3000'), downPayment: 0, count: 3, firstDueDate: '2026-02-20', date: '2026-02-10' });
  C.addPayment(st, { saleId: s1.id, amount: tl('1000'), date: '2026-01-10' }); // 1. taksit (2000) yarım kaldı
  const list = C.overdue(st, '2026-03-05');
  // A: 10 Oca (54 gün, kalan 1000), 10 Şub (23 gün, 2000); B: 20 Şub (13 gün, 1000)
  assert.equal(list.length, 3);
  assert.equal(list[0].customerName, 'A');
  assert.equal(list[0].dueDate, '2026-01-10');
  assert.equal(list[0].remaining, tl('1000'));
  assert.equal(list[0].daysLate, 54);
  assert.equal(list[2].customerName, 'B');
  assert.equal(C.overall(st, '2026-03-05').overdueTotal, tl('4000'));
  assert.equal(C.overall(st, '2026-03-05').receivable, tl('8000'));
});

test('iade: kalan borç sıfırlanır, alınan para iade tutarı olur, satış kapanır', () => {
  const st = C.newState();
  const sale = C.createSale(st, {
    customerName: 'Ece', product: 'Yatak Odası', price: tl('20000'), downPayment: tl('5000'),
    count: 5, firstDueDate: '2026-02-01', date: '2026-01-20'
  }); // 3000 x 5
  C.addPayment(st, { saleId: sale.id, amount: tl('4000'), date: '2026-02-01' });
  const r = C.returnSale(st, sale.id, { date: '2026-02-15', note: 'Kusurlu ürün' });
  assert.equal(r.paidAsOf, tl('9000'));
  assert.equal(r.remainingCancelled, tl('11000'));
  assert.equal(sale.status, 'returned');
  assert.equal(C.payoffQuote(st, sale.id, '2026-03-01').remaining, 0);
  assert.equal(C.overall(st, '2026-03-01').receivable, 0);
  assert.equal(C.overdue(st, '2026-03-01').length, 0);
  assert.throws(() => C.addPayment(st, { saleId: sale.id, amount: 100, date: '2026-02-16' }), /İade edilmiş/);
  assert.throws(() => C.returnSale(st, sale.id, { date: '2026-02-16' }), /zaten iade/);
});

test('ay özeti: o ay tahsilat, ay sonu alacak, iade düşülür', () => {
  const st = C.newState();
  const s1 = C.createSale(st, { customerName: 'A', product: 'Masa', price: tl('12000'), downPayment: tl('2000'), count: 5, firstDueDate: '2026-02-05', date: '2026-01-20' });
  // şubat taksitleri 2000 x 5, ocak alacak 10000
  const s2 = C.createSale(st, { customerName: 'B', product: 'Dolap', price: tl('6000'), downPayment: tl('1000'), count: 5, firstDueDate: '2026-02-10', date: '2026-02-02' });
  // şubat taksitleri 1000 x 5
  C.addPayment(st, { saleId: s1.id, amount: tl('2500'), date: '2026-02-05' });
  C.addPayment(st, { saleId: s2.id, amount: tl('1000'), date: '2026-02-10' });

  const ocak = C.monthlySummary(st, 2026, 1);
  assert.equal(ocak.collections, tl('2000'));
  assert.equal(ocak.receivableAtEnd, tl('10000'));
  assert.equal(ocak.overdueAtEnd, 0);

  const subat = C.monthlySummary(st, 2026, 2);
  assert.equal(subat.collections, tl('1000') + tl('2500') + tl('1000')); // B peşinatı + iki tahsilat
  assert.equal(subat.newSales, tl('6000'));
  assert.equal(subat.receivableAtEnd, tl('10000') + tl('5000') - tl('2500') - tl('1000'));
  assert.equal(subat.overdueAtEnd, 0);

  // mart sonu: s1'in 5 Mart taksidi günü geçmiş (2000 - hiç ödenmemiş? kalan 7500 -> 2500 ilk taksit(2000) + 500 ikinciye)
  const mart = C.monthlySummary(st, 2026, 3);
  assert.equal(mart.overdueAtEnd, (tl('2000') - tl('500')) + tl('1000'));

  // şubatta B iade edilirse şubat özeti düzelir
  C.returnSale(st, s2.id, { date: '2026-02-20' });
  const subat2 = C.monthlySummary(st, 2026, 2);
  assert.equal(subat2.returnsPaid, tl('2000'));
  assert.equal(subat2.netCollections, tl('4500') - tl('2000'));
  assert.equal(subat2.receivableAtEnd, tl('7500'));
  assert.equal(C.monthlySummary(st, 2026, 3).overdueAtEnd, tl('1500'));
});

test('iade satış ay sonu alacağından çıkar, başka satış etkilenmez', () => {
  const st = C.newState();
  const a = C.createSale(st, { customerName: 'A', product: 'Masa', price: tl('5000'), downPayment: tl('1000'), count: 4, firstDueDate: '2026-02-01', date: '2026-01-05' });
  const b = C.createSale(st, { customerName: 'B', product: 'Sandalye', price: tl('4000'), downPayment: tl('1000'), count: 3, firstDueDate: '2026-02-01', date: '2026-01-05' });
  C.returnSale(st, b.id, { date: '2026-01-25' });
  const ocak = C.monthlySummary(st, 2026, 1);
  assert.equal(ocak.receivableAtEnd, tl('4000')); // sadece A
  assert.equal(ocak.collections, tl('2000'));
  assert.equal(ocak.returnsPaid, tl('1000'));
  assert.equal(ocak.netCollections, tl('1000'));
});

test('peşinatı tamamı olan satış taksit doğurmaz ve kapanır', () => {
  const st = C.newState();
  const s = C.createSale(st, { customerName: 'X', product: 'Tabure', price: tl('1500'), downPayment: tl('1500'), count: 0, date: '2026-01-10' });
  assert.equal(s.schedule.length, 0);
  assert.equal(s.status, 'closed');
  assert.equal(C.overall(st, '2026-02-01').receivable, 0);
});

test('geçersiz girişler reddedilir', () => {
  const st = C.newState();
  assert.throws(() => C.createSale(st, { customerName: '', product: 'a', price: 100, downPayment: 0, count: 1, firstDueDate: '2026-02-01' }), /Müşteri adı/);
  assert.throws(() => C.createSale(st, { customerName: 'A', product: 'a', price: 100, downPayment: 200, count: 1, firstDueDate: '2026-02-01' }), /Peşinat/);
  assert.throws(() => C.createSale(st, { customerName: 'A', product: 'a', price: 1000, downPayment: 0, count: 0, firstDueDate: '2026-02-01' }), /Taksit sayısı/);
  assert.throws(() => C.generateSchedule(1000, 2, '2026-02-30'), /geçersiz/);
  assert.throws(() => C.generateSchedule(1000, 2, '2026-02-01', 'gunluk'), /periyod/);
});

test('para çevirme: TL metni <-> kuruş', () => {
  assert.equal(C.parseTL('12.500,50'), 1250050);
  assert.equal(C.parseTL('12500,5'), 1250050);
  assert.equal(C.parseTL('12500.50'), 1250050);
  assert.equal(C.parseTL('1234'), 123400);
  assert.ok(Number.isNaN(C.parseTL('abc')));
  assert.ok(Number.isNaN(C.parseTL('')));
  assert.equal(C.tl(1250050), '12.500,50');
  assert.equal(C.tl(5), '0,05');
  assert.equal(C.tl(0), '0,00');
});

test('müşteri özeti: aynı müşterinin birden çok satışı toplanır', () => {
  const st = C.newState();
  const s1 = C.createSale(st, { customerName: 'Ayşe', phone: '111', product: 'Masa', price: tl('10000'), downPayment: tl('2000'), count: 4, firstDueDate: '2026-02-01', date: '2026-01-10' });
  const s2 = C.createSale(st, { customerName: 'Ayşe', phone: '111', product: 'Sandalye', price: tl('2000'), downPayment: tl('500'), count: 3, firstDueDate: '2026-02-01', date: '2026-01-12' });
  assert.equal(st.customers.length, 1);
  assert.equal(s1.customerId, s2.customerId);
  const cs = C.customerSummary(st, s1.customerId, '2026-01-15');
  assert.equal(cs.remaining, tl('8000') + tl('1500'));
  assert.equal(cs.paid, tl('2500'));
  assert.equal(cs.salesCount, 2);
});
