/* Ceviz Mobilya — hesap çekirdeği.
   Tarayıcıda window.CevizCore, Node'da module.exports olarak çalışır.
   Para birimi: kuruş (tam sayı). Tarih: 'YYYY-MM-DD' metin. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CevizCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var KINDS = { PESINAT: 'pesinat', TAHSILAT: 'tahsilat' };
  var PERIODS = { aylik: 'aylik', haftalik: 'haftalik', ikihaftalik: 'ikihaftalik' };

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function parseYmd(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error('Tarih biçimi YYYY-MM-DD olmalı: ' + s);
    var p = s.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  }
  function isValidYmd(s) {
    try { return ymd(parseYmd(s)) === s; } catch (e) { return false; }
  }
  function addDaysYmd(s, n) {
    var d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d);
  }
  function addMonthsYmd(s, n) {
    var p = s.split('-').map(Number);
    var t = (p[1] - 1) + n;
    var ty = p[0] + Math.floor(t / 12);
    var tm = ((t % 12) + 12) % 12;
    var lastDay = new Date(ty, tm + 1, 0).getDate();
    return ty + '-' + pad2(tm + 1) + '-' + pad2(Math.min(p[2], lastDay));
  }
  function daysBetween(a, b) { // b - a, gün
    var ms = parseYmd(b).getTime() - parseYmd(a).getTime();
    return Math.round(ms / 86400000);
  }
  function monthOf(s) { return parseInt(s.slice(5, 7), 10); }
  function yearOf(s) { return parseInt(s.slice(0, 4), 10); }
  function monthEnd(year, month) { // month 1-12
    var d = new Date(year, month, 0);
    return year + '-' + pad2(month) + '-' + pad2(d.getDate());
  }
  function uid(prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  /* Taksit planı: toplamı adet'e böler; kuruş artığı son taksite eklenir. */
  function generateSchedule(totalKurus, count, firstDueDate, period) {
    if (!Number.isInteger(totalKurus) || totalKurus <= 0) throw new Error('Taksitlendirilecek tutar sıfırdan büyük olmalı.');
    if (!Number.isInteger(count) || count < 1) throw new Error('Taksit sayısı en az 1 olmalı.');
    if (!isValidYmd(firstDueDate)) throw new Error('İlk taksit tarihi geçersiz.');
    period = period || PERIODS.aylik;
    if (!PERIODS[period]) throw new Error('Ödeme periyodu geçersiz.');
    var base = Math.floor(totalKurus / count);
    var rem = totalKurus - base * count;
    var out = [];
    for (var i = 0; i < count; i++) {
      var due;
      if (period === PERIODS.aylik) due = addMonthsYmd(firstDueDate, i);
      else if (period === PERIODS.haftalik) due = addDaysYmd(firstDueDate, i * 7);
      else due = addDaysYmd(firstDueDate, i * 14);
      var amount = base + (i === count - 1 ? rem : 0);
      out.push({ no: i + 1, dueDate: due, amount: amount });
    }
    return out;
  }

  function newState(storeName) {
    return {
      version: 1,
      settings: { storeName: storeName || 'Ceviz Mobilya', ownerPinHash: null },
      customers: [],
      sales: [],
      payments: []
    };
  }

  function paymentsOf(state, saleId) {
    return state.payments
      .filter(function (p) { return p.saleId === saleId; })
      .slice()
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.id < b.id ? -1 : 1); });
  }

  /* Tahsilatları (peşinat hariç) plana en eski taksitten başlayarak dağıtır.
     asOfDate verilirse yalnız o tarihe kadarki tahsilatlar sayılır. */
  function allocate(sale, payments, asOfDate) {
    var due = sale.schedule.map(function (s) { return { no: s.no, dueDate: s.dueDate, amount: s.amount, paid: 0 }; });
    var idx = 0;
    for (var i = 0; i < payments.length; i++) {
      var p = payments[i];
      if (p.kind !== KINDS.TAHSILAT) continue;
      if (asOfDate && p.date > asOfDate) continue;
      var left = p.amount;
      while (left > 0 && idx < due.length) {
        var need = due[idx].amount - due[idx].paid;
        var take = Math.min(need, left);
        due[idx].paid += take;
        left -= take;
        if (due[idx].paid >= due[idx].amount) idx++;
      }
    }
    return due;
  }

  /* Bir satışın güncel hesabı. */
  function saleView(sale, payments, asOfDate) {
    var pays = (payments || []).slice().sort(function (a, b) {
      return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.id < b.id ? -1 : 1);
    });
    var totalPaid = 0, tahsilat = 0;
    for (var i = 0; i < pays.length; i++) {
      if (asOfDate && pays[i].date > asOfDate) continue;
      totalPaid += pays[i].amount;
      if (pays[i].kind === KINDS.TAHSILAT) tahsilat += pays[i].amount;
    }
    var returned = sale.status === 'returned';
    var alloc = allocate(sale, pays, asOfDate);
    var remainingPlan = alloc.reduce(function (t, s) { return t + (s.amount - s.paid); }, 0);
    var remaining = returned ? 0 : remainingPlan;
    var overdueItems = [];
    if (!returned && asOfDate) {
      for (var j = 0; j < alloc.length; j++) {
        var rem = alloc[j].amount - alloc[j].paid;
        if (rem > 0 && alloc[j].dueDate < asOfDate) {
          overdueItems.push({
            no: alloc[j].no, dueDate: alloc[j].dueDate, remaining: rem,
            daysLate: daysBetween(alloc[j].dueDate, asOfDate)
          });
        }
      }
    }
    var overdueTotal = overdueItems.reduce(function (t, x) { return t + x.remaining; }, 0);
    var nextDue = null;
    if (!returned) {
      for (var k = 0; k < alloc.length; k++) {
        if (alloc[k].amount - alloc[k].paid > 0 && (!asOfDate || alloc[k].dueDate >= asOfDate)) { nextDue = alloc[k]; break; }
      }
    }
    return {
      totalPaid: totalPaid,
      tahsilat: tahsilat,
      alloc: alloc,
      remaining: remaining,
      overdueItems: overdueItems,
      overdueTotal: overdueTotal,
      nextDue: nextDue,
      isClosed: !returned && remaining === 0,
      isReturned: returned
    };
  }

  function findSale(state, saleId) {
    var s = state.sales.find(function (x) { return x.id === saleId; });
    if (!s) throw new Error('Satış bulunamadı.');
    return s;
  }
  function findCustomer(state, id) {
    return state.customers.find(function (c) { return c.id === id; });
  }

  /* Satış oluşturur. input: { customerName, phone, product, price, downPayment, count, firstDueDate, period, date, note } (kuruş) */
  function createSale(state, input) {
    var name = (input.customerName || '').trim();
    var product = (input.product || '').trim();
    if (!name) throw new Error('Müşteri adı gerekli.');
    if (!product) throw new Error('Ürün adı gerekli.');
    if (!Number.isInteger(input.price) || input.price <= 0) throw new Error('Satış fiyatı sıfırdan büyük olmalı.');
    var down = input.downPayment == null ? 0 : input.downPayment;
    if (!Number.isInteger(down) || down < 0) throw new Error('Peşinat geçersiz.');
    if (down > input.price) throw new Error('Peşinat satış fiyatından büyük olamaz.');
    var date = input.date || ymd(new Date());
    if (!isValidYmd(date)) throw new Error('Satış tarihi geçersiz.');
    var remaining = input.price - down;
    var schedule = [];
    var count = input.count || 0;
    if (remaining > 0) {
      if (!isValidYmd(input.firstDueDate)) throw new Error('İlk taksit tarihi gerekli.');
      schedule = generateSchedule(remaining, count, input.firstDueDate, input.period);
    }

    var phone = (input.phone || '').trim();
    var customer = input.customerId ? findCustomer(state, input.customerId) : null;
    if (!customer) {
      customer = state.customers.find(function (c) { return c.name.toLocaleLowerCase('tr') === name.toLocaleLowerCase('tr') && (c.phone || '') === phone; });
    }
    if (!customer) {
      customer = { id: uid('m'), name: name, phone: phone, createdAt: date };
      state.customers.push(customer);
    } else {
      if (phone && !customer.phone) customer.phone = phone;
    }

    var sale = {
      id: uid('s'),
      customerId: customer.id,
      product: product,
      price: input.price,
      downPayment: down,
      period: input.period || PERIODS.aylik,
      count: schedule.length,
      schedule: schedule,
      createdAt: date,
      note: (input.note || '').trim(),
      status: remaining === 0 ? 'closed' : 'active',
      returnedAt: null,
      returnNote: ''
    };
    state.sales.push(sale);
    if (down > 0) {
      state.payments.push({ id: uid('p'), saleId: sale.id, date: date, amount: down, kind: KINDS.PESINAT, note: 'Peşinat' });
    }
    return sale;
  }

  /* Tahsilat işler. Fazla ödeme kabul edilmez (kalanı söyler). */
  function addPayment(state, input) {
    var sale = findSale(state, input.saleId);
    if (sale.status === 'returned') throw new Error('İade edilmiş satışa tahsilat işlenemez.');
    var date = input.date || ymd(new Date());
    if (!isValidYmd(date)) throw new Error('Ödeme tarihi geçersiz.');
    if (date < sale.createdAt) throw new Error('Ödeme tarihi satış tarihinden önce olamaz.');
    if (!Number.isInteger(input.amount) || input.amount <= 0) throw new Error('Tutar sıfırdan büyük olmalı.');
    var view = saleView(sale, paymentsOf(state, sale.id));
    if (view.remaining === 0) throw new Error('Bu satışın borcu kalmamış.');
    if (input.amount > view.remaining) {
      throw new Error('Kalan borç ' + tl(view.remaining) + ' TL. Daha fazlası işlenemez; kalanı kapatmak için ' + tl(view.remaining) + ' TL girin.');
    }
    var pay = { id: uid('p'), saleId: sale.id, date: date, amount: input.amount, kind: KINDS.TAHSILAT, note: (input.note || '').trim() };
    state.payments.push(pay);
    var after = saleView(sale, paymentsOf(state, sale.id));
    if (after.remaining === 0) { sale.status = 'closed'; sale.closedAt = date; }
    return pay;
  }

  /* Erken kapanış teklifi: kalan borç ve bilgiler. */
  function payoffQuote(state, saleId, asOfDate) {
    var sale = findSale(state, saleId);
    var v = saleView(sale, paymentsOf(state, saleId), asOfDate);
    return { remaining: v.remaining, totalPaid: v.totalPaid, isClosed: v.isClosed, isReturned: v.isReturned };
  }

  /* Ürün iadesi: kalan borç sıfırlanır, alınan para iade tutarı olarak raporlanır. */
  function returnSale(state, saleId, input) {
    var sale = findSale(state, saleId);
    input = input || {};
    if (sale.status === 'returned') throw new Error('Bu satış zaten iade edilmiş.');
    var date = input.date || ymd(new Date());
    if (!isValidYmd(date)) throw new Error('İade tarihi geçersiz.');
    var before = saleView(sale, paymentsOf(state, saleId), date);
    sale.status = 'returned';
    sale.returnedAt = date;
    sale.returnNote = (input.note || '').trim();
    var paidAsOf = 0;
    paymentsOf(state, saleId).forEach(function (p) { if (p.date <= date) paidAsOf += p.amount; });
    sale.totalsAtReturn = { paid: paidAsOf, remainingCancelled: before.remaining };
    return { sale: sale, paidAsOf: paidAsOf, remainingCancelled: before.remaining };
  }

  /* Günü geçmiş taksitler, en eski en üstte. */
  function overdue(state, asOfDate) {
    var out = [];
    for (var i = 0; i < state.sales.length; i++) {
      var sale = state.sales[i];
      if (sale.status !== 'active') continue;
      var v = saleView(sale, paymentsOf(state, sale.id), asOfDate);
      var cust = findCustomer(state, sale.customerId) || { name: '-', phone: '' };
      for (var j = 0; j < v.overdueItems.length; j++) {
        var it = v.overdueItems[j];
        out.push({
          saleId: sale.id, customerId: sale.customerId, customerName: cust.name, phone: cust.phone || '',
          product: sale.product, no: it.no, dueDate: it.dueDate, daysLate: it.daysLate, remaining: it.remaining
        });
      }
    }
    out.sort(function (a, b) { return b.daysLate - a.daysLate || (a.dueDate < b.dueDate ? -1 : 1); });
    return out;
  }

  /* Bir ayın özeti. month 1-12.
     collections: o ay içinde alınan tüm para (peşinat + tahsilat)
     returnsPaid: o ay iade edilen satışlara daha önce ödenmiş tutar
     receivableAtEnd: ay sonu itibarıyla toplam kalan alacak
     overdueAtEnd: ay sonunda günü geçmiş tutar */
  function monthlySummary(state, year, month) {
    var end = monthEnd(year, month);
    var collections = 0, returnsPaid = 0, newSales = 0;
    state.payments.forEach(function (p) {
      if (yearOf(p.date) === year && monthOf(p.date) === month) collections += p.amount;
    });
    state.sales.forEach(function (s) {
      if (s.status === 'returned' && s.returnedAt && yearOf(s.returnedAt) === year && monthOf(s.returnedAt) === month) {
        returnsPaid += (s.totalsAtReturn ? s.totalsAtReturn.paid : 0);
      }
      if (yearOf(s.createdAt) === year && monthOf(s.createdAt) === month) newSales += s.price;
    });
    var receivableAtEnd = 0, overdueAtEnd = 0, activeCount = 0;
    state.sales.forEach(function (s) {
      if (s.createdAt > end) return;
      if (s.status === 'returned' && s.returnedAt && s.returnedAt <= end) return;
      var v = saleView(s, paymentsOf(state, s.id), end);
      receivableAtEnd += v.remaining;
      overdueAtEnd += v.overdueTotal;
      if (v.remaining > 0) activeCount++;
    });
    return {
      year: year, month: month, monthEnd: end,
      collections: collections,
      returnsPaid: returnsPaid,
      netCollections: collections - returnsPaid,
      newSales: newSales,
      receivableAtEnd: receivableAtEnd,
      overdueAtEnd: overdueAtEnd,
      activeCount: activeCount
    };
  }

  /* Bugünkü genel durum. */
  function overall(state, asOfDate) {
    var receivable = 0, overdueTotal = 0, activeCount = 0, returnedCount = 0, closedCount = 0;
    state.sales.forEach(function (s) {
      var v = saleView(s, paymentsOf(state, s.id), asOfDate);
      receivable += v.remaining;
      overdueTotal += v.overdueTotal;
      if (v.isReturned) returnedCount++;
      else if (v.isClosed) closedCount++;
      else activeCount++;
    });
    var today = asOfDate;
    return { receivable: receivable, overdueTotal: overdueTotal, activeCount: activeCount, closedCount: closedCount, returnedCount: returnedCount, overdueItems: overdue(state, today).length };
  }

  function customerSummary(state, customerId, asOfDate) {
    var remaining = 0, paid = 0, salesCount = 0;
    state.sales.forEach(function (s) {
      if (s.customerId !== customerId) return;
      var v = saleView(s, paymentsOf(state, s.id), asOfDate);
      remaining += v.remaining; paid += v.totalPaid; salesCount++;
    });
    return { remaining: remaining, paid: paid, salesCount: salesCount };
  }

  /* Kuruş -> "1.234,56" */
  function tl(kurus) {
    var neg = kurus < 0; kurus = Math.abs(Math.round(kurus));
    var s = String(Math.floor(kurus / 100));
    var k = pad2(kurus % 100);
    var out = '';
    while (s.length > 3) { out = '.' + s.slice(-3) + out; s = s.slice(0, -3); }
    return (neg ? '-' : '') + s + out + ',' + k;
  }
  /* "1234,56" ya da "1234.56" ya da "1.234,56" -> kuruş; geçersizse NaN */
  function parseTL(str) {
    if (typeof str === 'number') return Math.round(str * 100);
    if (str == null) return NaN;
    var s = String(str).trim().replace(/\s/g, '');
    if (!s) return NaN;
    if (s.indexOf(',') > -1) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    if (!/^\d+(\.\d{1,2})?$/.test(s)) return NaN;
    return Math.round(parseFloat(s) * 100);
  }

  return {
    KINDS: KINDS, PERIODS: PERIODS,
    ymd: ymd, parseYmd: parseYmd, isValidYmd: isValidYmd, addDaysYmd: addDaysYmd, addMonthsYmd: addMonthsYmd,
    daysBetween: daysBetween, monthEnd: monthEnd, uid: uid,
    generateSchedule: generateSchedule, newState: newState,
    paymentsOf: paymentsOf, allocate: allocate, saleView: saleView, findSale: findSale, findCustomer: findCustomer,
    createSale: createSale, addPayment: addPayment, payoffQuote: payoffQuote, returnSale: returnSale,
    overdue: overdue, monthlySummary: monthlySummary, overall: overall, customerSummary: customerSummary,
    tl: tl, parseTL: parseTL
  };
});
