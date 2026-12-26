/* Ceviz Mobilya — taksitli satış ve tahsilat defteri (arayüz) */
(function () {
  'use strict';
  var C = window.CevizCore;
  var KEY = 'ceviz-mobilya-v1';
  var ROLE_KEY = 'ceviz-mobilya-rol';

  var MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  var DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  var PERIOD_LABEL = { aylik: 'Aylık', haftalik: 'Haftalık', ikihaftalik: 'İki haftada bir' };

  var TABS = [
    { id: 'ozet', label: 'Özet', owner: true },
    { id: 'satis', label: 'Yeni Satış' },
    { id: 'satislar', label: 'Satışlar' },
    { id: 'gecikme', label: 'Gecikmeler' },
    { id: 'aysonu', label: 'Ay Sonu', owner: true },
    { id: 'ayarlar', label: 'Ayarlar', owner: true }
  ];

  var state = loadState();
  var role = sessionStorage.getItem(ROLE_KEY) === 'owner' ? 'owner' : 'staff';
  var ui = {
    tab: null,
    saleFilter: 'hepsi',
    search: '',
    month: currentMonthValue(),
    modal: null, // { type: 'sale', saleId, returnOpen, payError } | { type:'login' } | { type:'setup' }
    lastSaved: state.savedAt || null
  };

  /* ---------- yardımcılar ---------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function today() { return C.ymd(new Date()); }
  function currentMonthValue() { var d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1); }
  function fmtDate(d) { if (!d) return '—'; var p = d.split('-'); return p[2] + '.' + p[1] + '.' + p[0]; }
  function fmtLong(d) {
    if (!d) return '—';
    var p = d.split('-');
    return parseInt(p[2], 10) + ' ' + MONTHS[parseInt(p[1], 10) - 1] + ' ' + p[0];
  }
  function fmtLongWithDay(d) {
    if (!d) return '—';
    var dt = C.parseYmd(d);
    return fmtLong(d) + ', ' + DAYS[dt.getDay()];
  }
  function monthLabel(ym) {
    if (!/^\d{4}-\d{2}$/.test(ym || '')) return '';
    return MONTHS[parseInt(ym.slice(5, 7), 10) - 1] + ' ' + ym.slice(0, 4);
  }
  function tl(k) { return C.tl(k) + ' TL'; }
  function trLower(s) { return String(s || '').toLocaleLowerCase('tr'); }

  function hashPin(pin) {
    var s = 'ceviz|' + pin;
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (var i = 0; i < s.length; i++) {
      var ch = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507); h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507); h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && Array.isArray(s.sales) && Array.isArray(s.customers) && Array.isArray(s.payments)) {
          if (!s.settings) s.settings = { storeName: 'Ceviz Mobilya', ownerPinHash: null };
          return s;
        }
      }
    } catch (e) { /* bozuk kayıt: yeni defter */ }
    return C.newState('Ceviz Mobilya');
  }
  function save() {
    state.savedAt = new Date().toISOString();
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      ui.lastSaved = state.savedAt;
    } catch (e) {
      toast('Kayıt yazılamadı. Tarayıcı depolaması dolu ya da kapalı olabilir; yedek alın.');
    }
  }

  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 3200);
  }

  function saleBadge(sale, v, todayStr) {
    if (sale.status === 'returned') return '<span class="badge">İade</span>';
    if (v.remaining === 0) return '<span class="badge ok">Kapandı</span>';
    if (v.overdueItems.length) {
      var maxDays = Math.max.apply(null, v.overdueItems.map(function (o) { return o.daysLate; }));
      return '<span class="badge warn">Gecikmiş · ' + maxDays + ' gün</span>';
    }
    return '<span class="badge accent">Açık</span>';
  }

  function salePeriodText(sale) {
    if (!sale.count) return 'Peşinatla kapandı';
    var base = sale.count + ' taksit';
    if (sale.period === 'haftalik') base += ' · haftalık';
    else if (sale.period === 'ikihaftalik') base += ' · iki haftada bir';
    return base;
  }

  /* ---------- iskelet ---------- */
  function allowedTabs() {
    return TABS.filter(function (t) { return !t.owner || role === 'owner'; });
  }
  function ensureTab() {
    var ok = allowedTabs().some(function (t) { return t.id === ui.tab; });
    if (ok) return;
    ui.tab = role === 'owner' ? 'ozet' : 'satis';
  }

  function render() {
    ensureTab();
    $('brandName').textContent = state.settings.storeName || 'Ceviz Mobilya';
    document.title = (state.settings.storeName || 'Ceviz Mobilya') + ' — Taksitli Satış Defteri';
    renderNav();
    renderRole();
    renderMain();
    renderModal();
  }

  function renderNav() {
    var todayStr = today();
    var overdueCount = C.overdue(state, todayStr).length;
    $('nav').innerHTML = allowedTabs().map(function (t) {
      var count = (t.id === 'gecikme' && overdueCount > 0) ? '<span class="nav-count" title="Günü geçmiş taksit">' + overdueCount + '</span>' : '';
      return '<button type="button" data-action="tab" data-tab="' + t.id + '" class="' + (ui.tab === t.id ? 'active' : '') + '"' +
        (ui.tab === t.id ? ' aria-current="page"' : '') + '>' + esc(t.label) + count + '</button>';
    }).join('');
  }

  function renderRole() {
    var box = $('roleBox');
    if (role === 'owner') {
      box.innerHTML = '<div><span class="role-name">Patron</span>Toplamlar, ay sonu ve ayarlar açık.</div>' +
        '<button type="button" class="btn small" data-action="logout">Tezgâhtar moduna geç</button>';
    } else {
      box.innerHTML = '<div><span class="role-name">Tezgâhtar</span>Satış ve tahsilat açık; toplamlar kapalı.</div>' +
        '<button type="button" class="btn small" data-action="login-open">Patron girişi</button>';
    }
  }

  function topbar(title, sub) {
    return '<div class="topbar"><div><h1>' + esc(title) + '</h1><p class="sub">' + esc(sub) + '</p></div>' +
      '<div class="today-chip">Bugün: ' + fmtLongWithDay(today()) + '</div></div>';
  }

  function renderMain() {
    var main = $('main');
    var html = '';
    switch (ui.tab) {
      case 'ozet': html = pageOzet(); break;
      case 'satis': html = pageYeniSatis(); break;
      case 'satislar': html = pageSatislar(); break;
      case 'gecikme': html = pageGecikme(); break;
      case 'aysonu': html = pageAySonu(); break;
      case 'ayarlar': html = pageAyarlar(); break;
    }
    main.innerHTML = html;
    if (ui.tab === 'satis') resetSaleFormDefaults();
    if (ui.tab === 'satis') updatePreview();
  }

  /* ---------- Özet (patron) ---------- */
  function pageOzet() {
    var todayStr = today();
    var o = C.overall(state, todayStr);
    var y = parseInt(todayStr.slice(0, 4), 10), mo = parseInt(todayStr.slice(5, 7), 10);
    var m = C.monthlySummary(state, y, mo);
    var over = C.overdue(state, todayStr);

    var html = topbar('Özet', 'Dükkânın bugünkü tablosu.');
    html += '<div class="hero"><img src="assets/atolye/vitrin.png" alt="Ceviz Mobilya mağaza içi">' +
      '<div class="hero-text"><strong>' + esc(state.settings.storeName || 'Ceviz Mobilya') + '</strong>' +
      '<span>Taksitli satış defteri — kimin ne borcu var, bu ay ne girdi, elinizde.</span></div></div>';

    html += '<div class="cards">' +
      stat('Toplam alacak', tl(o.receivable), o.activeCount + ' açık hesap') +
      stat('Günü geçmiş', tl(o.overdueTotal), o.overdueItems + ' taksit gecikmede', o.overdueTotal > 0 ? 'warn' : '') +
      stat('Bu ay tahsilat', tl(m.collections), monthLabel(ui.month) || 'Bu ay', 'accent') +
      stat('Açık satış', o.activeCount + ' adet', o.closedCount + ' kapandı · ' + o.returnedCount + ' iade') +
      '</div>';

    html += '<div class="card"><div class="card-head"><h2>Günü geçen taksitler</h2>' +
      (over.length ? '<button type="button" class="btn small" data-action="tab" data-tab="gecikme">Tümünü gör</button>' : '') +
      '</div>';
    if (!over.length) {
      html += '<div class="empty"><strong>Günü geçmiş taksit yok.</strong>Defterde gecikme görünmüyor.</div>';
    } else {
      html += '<div class="table-wrap"><table class="grid"><thead><tr><th>Müşteri</th><th>Ürün</th><th>Taksit</th><th>Vade</th><th>Gecikme</th><th class="num">Kalan</th></tr></thead><tbody>' +
        over.slice(0, 6).map(function (it) {
          return '<tr class="click row-late" data-action="open-sale" data-id="' + esc(it.saleId) + '">' +
            '<td class="strong">' + esc(it.customerName) + '</td><td>' + esc(it.product) + '</td>' +
            '<td>' + it.no + '. taksit</td><td class="nowrap">' + fmtDate(it.dueDate) + '</td>' +
            '<td class="nowrap">' + it.daysLate + ' gün</td><td class="num strong">' + tl(it.remaining) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    html += '</div>';

    html += '<div class="card"><div class="card-head"><h2>Son tahsilatlar</h2></div>';
    var recent = state.payments.slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.id < b.id ? 1 : -1); }).slice(0, 6);
    if (!recent.length) {
      html += '<div class="empty"><strong>Henüz tahsilat yok.</strong>Yeni Satış bölümünden ilk satışı kaydedebilirsiniz.</div>';
    } else {
      html += '<div class="table-wrap"><table class="grid"><thead><tr><th>Tarih</th><th>Müşteri</th><th>Ürün</th><th>Tür</th><th class="num">Tutar</th></tr></thead><tbody>' +
        recent.map(function (p) {
          var sale = state.sales.find(function (s) { return s.id === p.saleId; });
          var cust = sale ? C.findCustomer(state, sale.customerId) : null;
          return '<tr class="click" data-action="open-sale" data-id="' + esc(p.saleId) + '">' +
            '<td class="nowrap">' + fmtDate(p.date) + '</td><td class="strong">' + esc(cust ? cust.name : '—') + '</td>' +
            '<td>' + esc(sale ? sale.product : '—') + '</td>' +
            '<td><span class="badge' + (p.kind === 'pesinat' ? ' amber' : ' ok') + '">' + (p.kind === 'pesinat' ? 'Peşinat' : 'Tahsilat') + '</span></td>' +
            '<td class="num strong">' + tl(p.amount) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    html += '</div>';
    return html;
  }
  function stat(label, value, foot, cls) {
    return '<div class="stat ' + (cls || '') + '"><div class="label">' + esc(label) + '</div><div class="value">' + esc(value) + '</div>' +
      (foot ? '<div class="foot">' + esc(foot) + '</div>' : '') + '</div>';
  }

  /* ---------- Yeni Satış ---------- */
  function pageYeniSatis() {
    var custOptions = state.customers.slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'tr'); }).map(function (c) {
      return '<option value="' + esc(c.name) + '">' + esc(c.phone || '') + '</option>';
    }).join('');
    var html = topbar('Yeni Satış', 'Müşteriyi ve ürünü yazın; peşinatı düşüp kalanı taksitlere böler.');
    html += '<div class="card"><form id="saleForm" novalidate autocomplete="off">' +
      '<datalist id="customerList">' + custOptions + '</datalist>' +
      '<div class="form-grid">' +
      '<div class="field span-4"><label for="f_cust">Müşteri adı soyadı</label><input id="f_cust" name="customerName" list="customerList" placeholder="ör. Ayşe Yılmaz" required></div>' +
      '<div class="field span-4"><label for="f_phone">Telefon</label><input id="f_phone" name="phone" placeholder="ör. 0532 000 00 00" inputmode="tel"></div>' +
      '<div class="field span-4"><label for="f_product">Alınan ürün</label><input id="f_product" name="product" placeholder="ör. Ceviz Yemek Masası" required></div>' +

      '<div class="field span-3"><label for="f_price">Satış fiyatı (TL)</label><input id="f_price" name="price" inputmode="decimal" placeholder="ör. 30.000" required></div>' +
      '<div class="field span-3"><label for="f_down">Peşinat (TL)</label><input id="f_down" name="downPayment" inputmode="decimal" placeholder="ör. 6.000"><span class="help">Alınmadıysa boş bırakın.</span></div>' +
      '<div class="field span-2"><label for="f_count">Taksit sayısı</label><input id="f_count" name="count" type="number" min="1" max="120" step="1" placeholder="6"></div>' +
      '<div class="field span-2"><label for="f_first">İlk taksit tarihi</label><input id="f_first" name="firstDueDate" type="date"></div>' +
      '<div class="field span-2"><label for="f_period">Ödeme sıklığı</label><select id="f_period" name="period"><option value="aylik">Aylık</option><option value="haftalik">Haftalık</option><option value="ikihaftalik">İki haftada bir</option></select></div>' +

      '<div class="field span-3"><label for="f_saledate">Satış tarihi</label><input id="f_saledate" name="saleDate" type="date"></div>' +
      '<div class="field span-9"><label for="f_note">Not (isteğe bağlı)</label><input id="f_note" name="note" placeholder="ör. teslim tarihi, renk, kumaş"></div>' +
      '</div>' +
      '<div id="saleError" class="form-error" hidden></div>' +
      '<div class="btn-row" style="margin-top:16px"><button type="submit" class="btn primary">Satışı kaydet ve planı oluştur</button>' +
      '<button type="button" class="btn ghost" data-action="reset-sale-form">Formu temizle</button></div>' +
      '<div class="preview-box"><h3>Ödeme planı önizlemesi</h3><div id="schedulePreview"></div></div>' +
      '</form></div>';
    return html;
  }

  function resetSaleFormDefaults() {
    var f = $('saleForm');
    if (!f) return;
    if (!f.saleDate.value) f.saleDate.value = today();
    if (!f.firstDueDate.value) f.firstDueDate.value = C.addMonthsYmd(today(), 1);
    if (!f.period.value) f.period.value = 'aylik';
  }

  function updatePreview() {
    var f = $('saleForm');
    var box = $('schedulePreview');
    if (!f || !box) return;
    var price = C.parseTL(f.price.value);
    var down = f.downPayment.value.trim() === '' ? 0 : C.parseTL(f.downPayment.value);
    var count = parseInt(f.count.value, 10);
    var first = f.firstDueDate.value;
    var period = f.period.value || 'aylik';
    var errs = [];
    if (!(price > 0)) errs.push('Satış fiyatını girin.');
    if (isNaN(down) || down < 0) errs.push('Peşinat tutarı geçersiz.');
    else if (price > 0 && down > price) errs.push('Peşinat satış fiyatından büyük olamaz.');

    if (errs.length) {
      box.innerHTML = '<p class="preview-sub">Tutar girilince taksit planı burada görünür. ' + esc(errs.join(' ')) + '</p>';
      return;
    }
    var remaining = price - down;
    if (remaining === 0) {
      box.innerHTML = '<p class="preview-sub"><b>Peşinat fiyatın tamamı.</b> Taksit oluşmaz; satış peşinatla kapanır.</p>';
      return;
    }
    if (!(count >= 1)) errs.push('Taksit sayısı en az 1 olmalı.');
    if (count > 120) errs.push('Taksit sayısı en çok 120 olabilir.');
    if (!first) errs.push('İlk taksit tarihini seçin.');
    if (errs.length) {
      box.innerHTML = '<p class="preview-sub">' + esc(errs.join(' ')) + '</p>';
      return;
    }
    var sch;
    try { sch = C.generateSchedule(remaining, count, first, period); }
    catch (e) { box.innerHTML = '<p class="preview-sub">' + esc(e.message) + '</p>'; return; }
    var base = sch[0].amount;
    var same = sch.every(function (s) { return s.amount === base; });
    box.innerHTML = '<p class="preview-sub">Peşinat <b>' + tl(down) + '</b> · taksitlendirilen <b>' + tl(remaining) + '</b> · ' +
      count + ' taksit' + (same ? ' × <b>' + tl(base) + '</b>' : '') + ' · ilk vade <b>' + fmtLong(sch[0].dueDate) + '</b>, son vade <b>' + fmtLong(sch[sch.length - 1].dueDate) + '</b>.</p>' +
      '<div class="table-wrap"><table class="grid"><thead><tr><th>No</th><th>Vade tarihi</th><th class="num">Taksit tutarı</th></tr></thead><tbody>' +
      sch.map(function (s) {
        return '<tr><td>' + s.no + '</td><td class="nowrap">' + fmtLongWithDay(s.dueDate) + '</td><td class="num strong">' + tl(s.amount) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function handleSaleSubmit(form) {
    var errBox = $('saleError');
    try {
      var price = C.parseTL(form.price.value);
      var down = form.downPayment.value.trim() === '' ? 0 : C.parseTL(form.downPayment.value);
      var count = parseInt(form.count.value, 10);
      if (form.price.value.trim() !== '' && isNaN(price)) throw new Error('Satış fiyatı sayı olarak okunamadı. Örnek: 30.000');
      if (form.downPayment.value.trim() !== '' && isNaN(down)) throw new Error('Peşinat sayı olarak okunamadı. Örnek: 6.000');
      var sale = C.createSale(state, {
        customerName: form.customerName.value,
        phone: form.phone.value,
        product: form.product.value,
        price: price,
        downPayment: down,
        count: isNaN(count) ? 0 : count,
        firstDueDate: form.firstDueDate.value,
        period: form.period.value,
        date: form.saleDate.value || today(),
        note: form.note.value
      });
      save();
      var cust = C.findCustomer(state, sale.customerId);
      errBox.hidden = true;
      toast('Satış kaydedildi: ' + cust.name + ' — ' + sale.product);
      ui.modal = { type: 'sale', saleId: sale.id, returnOpen: false, payError: null };
      render();
      $('main').innerHTML = pageYeniSatis(); // formu sıfırlanmış olarak arkada bırak
      resetSaleFormDefaults(); updatePreview();
    } catch (err) {
      errBox.hidden = false;
      errBox.textContent = err.message;
    }
  }

  /* ---------- Satışlar ---------- */
  function saleRows() {
    var todayStr = today();
    var q = trLower(ui.search).trim();
    var rows = [];
    state.sales.forEach(function (sale) {
      var v = C.saleView(sale, C.paymentsOf(state, sale.id), todayStr);
      var cust = C.findCustomer(state, sale.customerId) || { name: '—', phone: '' };
      if (ui.saleFilter === 'acik' && !(sale.status === 'active' && !v.isClosed)) return;
      if (ui.saleFilter === 'gecikmis' && !v.overdueItems.length) return;
      if (ui.saleFilter === 'kapali' && !(sale.status === 'closed')) return;
      if (ui.saleFilter === 'iade' && sale.status !== 'returned') return;
      if (q) {
        var hay = trLower([cust.name, cust.phone, sale.product, fmtDate(sale.createdAt)].join(' '));
        if (hay.indexOf(q) === -1) return;
      }
      rows.push({ sale: sale, v: v, cust: cust });
    });
    rows.sort(function (a, b) { return a.sale.createdAt < b.sale.createdAt ? 1 : a.sale.createdAt > b.sale.createdAt ? -1 : (a.sale.id < b.sale.id ? 1 : -1); });
    return rows;
  }

  function pageSatislar() {
    var html = topbar('Satışlar', 'Müşteriyi ya da ürünü arayın; satıra tıklayınca tahsilat ve plan açılır.');
    html += '<div class="card"><div class="filter-row">' +
      '<div class="seg" role="group" aria-label="Süzgeç">' +
      [['hepsi', 'Hepsi'], ['acik', 'Açık'], ['gecikmis', 'Gecikmiş'], ['kapali', 'Kapandı'], ['iade', 'İade']].map(function (f) {
        return '<button type="button" data-action="filter" data-val="' + f[0] + '" class="' + (ui.saleFilter === f[0] ? 'on' : '') + '" aria-pressed="' + (ui.saleFilter === f[0]) + '">' + f[1] + '</button>';
      }).join('') + '</div>' +
      '<input id="searchInput" class="search-input" type="search" placeholder="Müşteri, telefon ya da ürün ara" value="' + esc(ui.search) + '" aria-label="Ara">' +
      '</div><div id="salesList">' + salesListHtml() + '</div></div>';
    return html;
  }

  function salesListHtml() {
    var rows = saleRows();
    if (!rows.length) {
      if (!state.sales.length) return '<div class="empty"><strong>Defterde henüz satış yok.</strong>“Yeni Satış” bölümünden ilk taksitli satışı kaydedin.</div>';
      return '<div class="empty"><strong>Bu süzgeçte satış yok.</strong>Aramayı temizleyin ya da “Hepsi”ne geçin.</div>';
    }
    return '<div class="table-wrap"><table class="grid"><thead><tr><th>Tarih</th><th>Müşteri</th><th>Ürün</th><th class="num">Satış</th><th class="num">Kalan</th><th>Durum</th></tr></thead><tbody>' +
      rows.map(function (r) {
        var s = r.sale, v = r.v;
        var cls = 'click' + (s.status === 'returned' ? ' row-returned' : '') + (v.overdueItems.length ? ' row-late' : '');
        return '<tr class="' + cls + '" data-action="open-sale" data-id="' + esc(s.id) + '" tabindex="0">' +
          '<td class="nowrap">' + fmtDate(s.createdAt) + '</td>' +
          '<td class="strong">' + esc(r.cust.name) + (r.cust.phone ? '<br><span style="color:var(--muted);font-weight:400;font-size:12.5px">' + esc(r.cust.phone) + '</span>' : '') + '</td>' +
          '<td>' + esc(s.product) + '<br><span style="color:var(--muted);font-size:12.5px">' + esc(salePeriodText(s)) + '</span></td>' +
          '<td class="num">' + tl(s.price) + '</td>' +
          '<td class="num strong">' + tl(v.remaining) + '</td>' +
          '<td>' + saleBadge(s, v, today()) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function renderSalesList() {
    var el = $('salesList');
    if (el) el.innerHTML = salesListHtml();
  }

  /* ---------- Gecikmeler ---------- */
  function pageGecikme() {
    var todayStr = today();
    var list = C.overdue(state, todayStr);
    var total = list.reduce(function (t, x) { return t + x.remaining; }, 0);
    var maxDays = list.length ? Math.max.apply(null, list.map(function (x) { return x.daysLate; })) : 0;
    var html = topbar('Gecikmeler', 'Vadesi geçmiş taksitler; en çok geciken en üstte.');
    if (role === 'owner') {
      html += '<div class="cards">' +
        stat('Günü geçmiş toplam', tl(total), list.length + ' taksit', total > 0 ? 'warn' : '') +
        stat('Gecikmiş taksit', list.length + ' adet', 'Farklı müşteri ve satışlardan') +
        stat('En uzun gecikme', maxDays + ' gün', list.length ? 'En eski vadeli taksit' : 'Gecikme yok') +
        '</div>';
    }
    html += '<div class="card"><div class="card-head"><h2>Günü geçen taksitler</h2><span class="hint">Tahsil etmek için satıra tıklayın.</span></div>';
    if (!list.length) {
      html += '<div class="empty"><strong>Günü geçmiş taksit yok.</strong>Şu an bütün taksitler vadesinde.</div>';
    } else {
      html += '<div class="table-wrap"><table class="grid"><thead><tr><th>Müşteri</th><th>Telefon</th><th>Ürün</th><th>Taksit</th><th>Vade</th><th>Gecikme</th><th class="num">Kalan</th><th></th></tr></thead><tbody>' +
        list.map(function (it) {
          return '<tr class="row-late">' +
            '<td class="strong">' + esc(it.customerName) + '</td>' +
            '<td class="nowrap">' + esc(it.phone || '—') + '</td>' +
            '<td>' + esc(it.product) + '</td>' +
            '<td class="nowrap">' + it.no + '. taksit</td>' +
            '<td class="nowrap">' + fmtDate(it.dueDate) + '</td>' +
            '<td class="nowrap"><span class="badge warn">' + it.daysLate + ' gün</span></td>' +
            '<td class="num strong">' + tl(it.remaining) + '</td>' +
            '<td><button type="button" class="btn small" data-action="open-sale" data-id="' + esc(it.saleId) + '">Tahsil et</button></td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    html += '</div>';
    return html;
  }

  /* ---------- Ay Sonu (patron) ---------- */
  function pageAySonu() {
    var ym = /^\d{4}-\d{2}$/.test(ui.month) ? ui.month : currentMonthValue();
    var y = parseInt(ym.slice(0, 4), 10), mo = parseInt(ym.slice(5, 7), 10);
    var m = C.monthlySummary(state, y, mo);
    var end = m.monthEnd;

    var monthPayments = state.payments.filter(function (p) { return p.date.slice(0, 7) === ym; })
      .sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.id < b.id ? 1 : -1); });
    var returns = state.sales.filter(function (s) { return s.status === 'returned' && s.returnedAt && s.returnedAt.slice(0, 7) === ym; });
    var openAtEnd = [];
    state.sales.forEach(function (s) {
      if (s.createdAt > end) return;
      if (s.status === 'returned' && s.returnedAt && s.returnedAt <= end) return;
      var v = C.saleView(s, C.paymentsOf(state, s.id), end);
      if (v.remaining > 0) {
        var cust = C.findCustomer(state, s.customerId) || { name: '—' };
        openAtEnd.push({ sale: s, cust: cust, remaining: v.remaining, overdue: v.overdueTotal });
      }
    });
    openAtEnd.sort(function (a, b) { return b.remaining - a.remaining; });

    var html = topbar('Ay Sonu', 'Bir ayın tahsilatı, iadesi ve ay sonunda kalan alacaklar.');
    html += '<div class="card"><div class="card-head"><h2>Dönem</h2>' +
      '<input type="month" id="monthSel" value="' + esc(ym) + '" style="min-height:44px;padding:8px 12px;border:1px solid var(--line-strong);border-radius:7px;font-size:15px" aria-label="Ay seç">' +
      '</div><p class="hint" style="color:var(--muted);font-size:13.5px">Seçili ay: <b>' + monthLabel(ym) + '</b> · ay sonu tarihi: ' + fmtLong(end) + '</p></div>';

    html += '<div class="cards">' +
      stat('Bu ay tahsilat', tl(m.collections), 'Peşinat ve tahsilatların toplamı', 'accent') +
      stat('Bu ay iade', tl(m.returnsPaid), returns.length + ' iade edilen satış', m.returnsPaid > 0 ? 'warn' : '') +
      stat('Net tahsilat', tl(m.netCollections), 'Tahsilat − iade') +
      stat('Ay sonu toplam alacak', tl(m.receivableAtEnd), m.activeCount + ' açık hesap') +
      stat('Ay sonu günü geçmiş', tl(m.overdueAtEnd), 'Ay sonu itibarıyla gecikmiş', m.overdueAtEnd > 0 ? 'warn' : '') +
      stat('Bu ay yeni satış', tl(m.newSales), 'Satış fiyatları toplamı') +
      '</div>';

    html += '<div class="card"><div class="card-head"><h2>Bu ay alınan ödemeler</h2><span class="hint">' + monthPayments.length + ' kayıt</span></div>';
    if (!monthPayments.length) html += '<div class="empty"><strong>' + monthLabel(ym) + ' ayında tahsilat yok.</strong>Başka bir ay seçebilirsiniz.</div>';
    else {
      html += '<div class="table-wrap"><table class="grid"><thead><tr><th>Tarih</th><th>Müşteri</th><th>Ürün</th><th>Tür</th><th>Not</th><th class="num">Tutar</th></tr></thead><tbody>' +
        monthPayments.map(function (p) {
          var sale = state.sales.find(function (s) { return s.id === p.saleId; });
          var cust = sale ? C.findCustomer(state, sale.customerId) : null;
          return '<tr><td class="nowrap">' + fmtDate(p.date) + '</td><td class="strong">' + esc(cust ? cust.name : '—') + '</td><td>' + esc(sale ? sale.product : '—') + '</td>' +
            '<td><span class="badge' + (p.kind === 'pesinat' ? ' amber' : ' ok') + '">' + (p.kind === 'pesinat' ? 'Peşinat' : 'Tahsilat') + '</span></td>' +
            '<td>' + esc(p.note || '—') + '</td><td class="num strong">' + tl(p.amount) + '</td></tr>';
        }).join('') +
        '<tr><td colspan="5" class="strong" style="text-align:right">Toplam tahsilat</td><td class="num strong">' + tl(m.collections) + '</td></tr>' +
        '</tbody></table></div>';
    }
    html += '</div>';

    if (returns.length) {
      html += '<div class="card"><div class="card-head"><h2>Bu ay iade edilen satışlar</h2></div><div class="table-wrap"><table class="grid"><thead><tr><th>İade tarihi</th><th>Müşteri</th><th>Ürün</th><th class="num">Alınan (iade tutarı)</th><th class="num">Silinen kalan</th><th>Not</th></tr></thead><tbody>' +
        returns.map(function (s) {
          var cust = C.findCustomer(state, s.customerId) || { name: '—' };
          var t = s.totalsAtReturn || { paid: 0, remainingCancelled: 0 };
          return '<tr class="row-returned"><td class="nowrap">' + fmtDate(s.returnedAt) + '</td><td class="strong">' + esc(cust.name) + '</td><td>' + esc(s.product) + '</td>' +
            '<td class="num">' + tl(t.paid) + '</td><td class="num">' + tl(t.remainingCancelled) + '</td><td>' + esc(s.returnNote || '—') + '</td></tr>';
        }).join('') +
        '<tr><td colspan="3" class="strong" style="text-align:right">Toplam iade tutarı</td><td class="num strong">' + tl(m.returnsPaid) + '</td><td></td><td></td></tr>' +
        '</tbody></table></div></div>';
    }

    html += '<div class="card"><div class="card-head"><h2>Ay sonunda açık hesaplar</h2><span class="hint">' + monthLabel(ym) + ' sonu itibarıyla kalan borçlar</span></div>';
    if (!openAtEnd.length) html += '<div class="empty"><strong>Ay sonunda açık hesap yok.</strong>Bütün borçlar kapanmış.</div>';
    else {
      html += '<div class="table-wrap"><table class="grid"><thead><tr><th>Müşteri</th><th>Ürün</th><th>Satış tarihi</th><th class="num">Kalan borç</th><th class="num">Günü geçmiş</th></tr></thead><tbody>' +
        openAtEnd.map(function (r) {
          return '<tr class="click" data-action="open-sale" data-id="' + esc(r.sale.id) + '"><td class="strong">' + esc(r.cust.name) + '</td><td>' + esc(r.sale.product) + '</td>' +
            '<td class="nowrap">' + fmtDate(r.sale.createdAt) + '</td><td class="num strong">' + tl(r.remaining) + '</td>' +
            '<td class="num">' + (r.overdue > 0 ? '<span class="badge warn">' + tl(r.overdue) + '</span>' : '—') + '</td></tr>';
        }).join('') +
        '<tr><td colspan="3" class="strong" style="text-align:right">Toplam alacak</td><td class="num strong">' + tl(m.receivableAtEnd) + '</td><td></td></tr>' +
        '</tbody></table></div>';
    }
    html += '</div>';
    return html;
  }

  /* ---------- Ayarlar (patron) ---------- */
  function pageAyarlar() {
    var s = state.settings;
    var savedTxt = ui.lastSaved ? new Date(ui.lastSaved).toLocaleString('tr-TR') : 'henüz kaydedilmedi';
    var html = topbar('Ayarlar', 'Mağaza bilgileri, patron şifresi ve yedekleme.');
    html += '<div class="card"><div class="card-head"><h2>Mağaza bilgileri</h2><span class="hint">Ödeme planı çıktısının başlığında görünür.</span></div>' +
      '<form id="shopForm" novalidate><div class="form-grid">' +
      '<div class="field span-4"><label for="s_name">Mağaza adı</label><input id="s_name" name="storeName" value="' + esc(s.storeName || '') + '" required></div>' +
      '<div class="field span-4"><label for="s_phone">Telefon</label><input id="s_phone" name="phone" value="' + esc(s.phone || '') + '" placeholder="ör. 0212 000 00 00"></div>' +
      '<div class="field span-4"><label for="s_addr">Adres</label><input id="s_addr" name="address" value="' + esc(s.address || '') + '" placeholder="ör. Mahalle, Cadde No, İlçe / İl"></div>' +
      '</div><div id="shopMsg" class="form-error" hidden></div>' +
      '<div class="btn-row" style="margin-top:14px"><button type="submit" class="btn primary">Bilgileri kaydet</button></div></form></div>';

    html += '<div class="card"><div class="card-head"><h2>Patron şifresi</h2><span class="hint">Tezgâhtar toplamları görmez; patron girişi bu şifreyle açılır.</span></div>' +
      '<form id="pinForm2" novalidate><div class="form-grid">' +
      '<div class="field span-4"><label for="p_old">Mevcut şifre</label><input id="p_old" name="oldPin" type="password" inputmode="numeric" autocomplete="off"></div>' +
      '<div class="field span-4"><label for="p_new">Yeni şifre</label><input id="p_new" name="newPin" type="password" inputmode="numeric" autocomplete="off" placeholder="en az 4 hane"></div>' +
      '<div class="field span-4"><label for="p_new2">Yeni şifre (tekrar)</label><input id="p_new2" name="newPin2" type="password" inputmode="numeric" autocomplete="off"></div>' +
      '</div><div id="pinMsg" class="form-error" hidden></div>' +
      '<div class="btn-row" style="margin-top:14px"><button type="submit" class="btn primary">Şifreyi değiştir</button></div></form></div>';

    html += '<div class="card"><div class="card-head"><h2>Kayıt ve yedekleme</h2><span class="hint">Kayıtlar bu bilgisayarın tarayıcısında kalıcı tutulur; bilgisayar kapansa da silinmez.</span></div>' +
      '<p style="color:var(--muted);font-size:14px;margin-bottom:12px">' + state.sales.length + ' satış · ' + state.customers.length + ' müşteri · ' + state.payments.length + ' ödeme kaydı · son kayıt: ' + esc(savedTxt) + '</p>' +
      '<div class="btn-row"><button type="button" class="btn primary" data-action="export-backup">Yedeği indir (.json)</button>' +
      '<label class="btn" for="importFile" style="margin:0">Yedekten geri yükle</label><input id="importFile" type="file" accept="application/json,.json" hidden>' +
      '</div><p class="help" style="color:var(--muted);font-size:13px;margin-top:10px">Ayda bir yedek indirip harici diske ya da buluta koymanız önerilir. Geri yükleme, mevcut kayıtların yerine yedektekileri koyar.</p>' +
      '<div id="importMsg" class="form-note" hidden></div></div>';

    html += '<div class="card"><div class="card-head"><h2>Bütün kayıtları sil</h2></div>' +
      '<p style="color:var(--muted);font-size:14px;margin-bottom:12px">Satışlar, müşteriler ve ödemeler silinir; mağaza bilgileri ve patron şifresi kalır. Bu işlem geri alınamaz. Onay için kutuya <b>SİL</b> yazın.</p>' +
      '<form id="resetForm" novalidate><div class="btn-row"><input id="resetConfirm" name="confirm" placeholder="SİL" aria-label="Onay metni" style="min-height:44px;padding:9px 12px;border:1px solid var(--line-strong);border-radius:7px;width:140px">' +
      '<button type="submit" class="btn danger">Bütün kayıtları sil</button></div></form><div id="resetMsg" class="form-error" hidden></div></div>';
    return html;
  }

  function handleExportBackup() {
    var data = JSON.stringify(state, null, 2);
    var blob = new Blob([data], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'ceviz-mobilya-yedek-' + today() + '.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    toast('Yedek indirildi: ' + a.download);
  }

  function handleImport(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var msg = $('importMsg');
      try {
        var obj = JSON.parse(String(reader.result));
        if (!obj || !Array.isArray(obj.sales) || !Array.isArray(obj.customers) || !Array.isArray(obj.payments) || !obj.settings) {
          throw new Error('Dosya Ceviz Mobilya yedeği gibi görünmüyor.');
        }
        if (!window.confirm('Mevcut kayıtların yerine yedekteki kayıtlar yüklenecek. Devam edilsin mi?')) return;
        state = obj;
        save();
        role = 'owner'; sessionStorage.setItem(ROLE_KEY, 'owner');
        render();
        var m2 = $('importMsg');
        if (m2) { m2.hidden = false; m2.textContent = 'Yedek yüklendi: ' + state.sales.length + ' satış, ' + state.customers.length + ' müşteri.'; }
        toast('Yedek yüklendi.');
      } catch (err) {
        if (msg) { msg.className = 'form-error'; msg.hidden = false; msg.textContent = err.message; }
        else toast(err.message);
      }
    };
    reader.readAsText(file);
  }

  /* ---------- Modal ---------- */
  function renderModal() {
    var el = $('modal');
    if (!ui.modal) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    if (ui.modal.type === 'setup') el.innerHTML = modalSetup();
    else if (ui.modal.type === 'login') el.innerHTML = modalLogin();
    else if (ui.modal.type === 'sale') el.innerHTML = modalSale(ui.modal.saleId);
  }

  function modalSetup() {
    return '<div class="modal-box narrow" role="document">' +
      '<div class="modal-head"><h2>Hoş geldiniz</h2></div>' +
      '<p class="modal-sub">' + esc(state.settings.storeName || 'Ceviz Mobilya') + ' defterini kuruyoruz. Mağaza bilgilerini yazın ve toplamları görecek patron şifresini belirleyin.</p>' +
      '<form id="setupForm" novalidate><div class="form-grid">' +
      '<div class="field span-12"><label for="u_name">Mağaza adı</label><input id="u_name" name="storeName" value="' + esc(state.settings.storeName || 'Ceviz Mobilya') + '"></div>' +
      '<div class="field span-12"><label for="u_phone">Telefon (ödeme planında görünür)</label><input id="u_phone" name="phone" inputmode="tel" placeholder="ör. 0212 000 00 00"></div>' +
      '<div class="field span-12"><label for="u_addr">Adres (ödeme planında görünür)</label><input id="u_addr" name="address" placeholder="ör. Mahalle, Cadde No, İlçe / İl"></div>' +
      '<div class="field span-6"><label for="u_pin">Patron şifresi</label><input id="u_pin" name="pin" type="password" inputmode="numeric" autocomplete="off" placeholder="en az 4 hane"></div>' +
      '<div class="field span-6"><label for="u_pin2">Patron şifresi (tekrar)</label><input id="u_pin2" name="pin2" type="password" inputmode="numeric" autocomplete="off"></div>' +
      '</div><div id="setupMsg" class="form-error" hidden></div>' +
      '<div class="btn-row" style="margin-top:16px"><button type="submit" class="btn primary block">Defteri aç</button></div>' +
      '<p class="help" style="color:var(--muted);font-size:12.5px;margin-top:10px">Şifre, toplamları tezgâhtardan gizlemek içindir; unutursanız bu bilgisayardaki kayıtlar durur, yeni şifre için kayıt silinmesi gerekir.</p>' +
      '</form></div>';
  }
  function handleSetupSubmit(form) {
    var msg = $('setupMsg');
    var name = form.storeName.value.trim() || 'Ceviz Mobilya';
    var pin = form.pin.value.trim(), pin2 = form.pin2.value.trim();
    if (!/^\d{4,8}$/.test(pin)) { msg.hidden = false; msg.textContent = 'Şifre 4 ile 8 hane arasında rakam olmalı.'; return; }
    if (pin !== pin2) { msg.hidden = false; msg.textContent = 'İki şifre aynı değil.'; return; }
    state.settings.storeName = name;
    state.settings.phone = form.phone.value.trim();
    state.settings.address = form.address.value.trim();
    state.settings.ownerPinHash = hashPin(pin);
    role = 'owner'; sessionStorage.setItem(ROLE_KEY, 'owner');
    save();
    ui.modal = null; ui.tab = 'ozet';
    render();
    toast('Defter açıldı. Patron şifrenizi kimseyle paylaşmayın; Ayarlar bölümünden değiştirebilirsiniz.');
  }

  function modalLogin() {
    return '<div class="modal-box narrow" role="document">' +
      '<div class="modal-head"><h2>Patron girişi</h2><button type="button" class="close" data-action="close-modal" aria-label="Kapat">×</button></div>' +
      '<p class="modal-sub">Toplamları, ay sonu özetini ve ayarları görmek için patron şifresini girin.</p>' +
      '<form id="loginForm" novalidate><div class="field"><label for="l_pin">Patron şifresi</label><input id="l_pin" name="pin" type="password" inputmode="numeric" autocomplete="off" autofocus></div>' +
      '<div id="loginMsg" class="form-error" hidden></div>' +
      '<div class="btn-row" style="margin-top:14px"><button type="submit" class="btn primary">Giriş yap</button><button type="button" class="btn ghost" data-action="close-modal">Vazgeç</button></div>' +
      '</form></div>';
  }
  function handleLoginSubmit(form) {
    var msg = $('loginMsg');
    if (hashPin(form.pin.value.trim()) !== state.settings.ownerPinHash) {
      msg.hidden = false; msg.textContent = 'Şifre hatalı. Tekrar deneyin.';
      form.pin.select();
      return;
    }
    role = 'owner'; sessionStorage.setItem(ROLE_KEY, 'owner');
    ui.modal = null;
    render();
    toast('Patron girişi açıldı.');
  }

  function modalSale(saleId) {
    var sale;
    try { sale = C.findSale(state, saleId); } catch (e) { return '<div class="modal-box narrow"><p>' + esc(e.message) + '</p><button class="btn" data-action="close-modal">Kapat</button></div>'; }
    var cust = C.findCustomer(state, sale.customerId) || { name: '—', phone: '' };
    var pays = C.paymentsOf(state, sale.id);
    var todayStr = today();
    var v = C.saleView(sale, pays, todayStr);
    var returned = sale.status === 'returned';

    var h = '<div class="modal-box" role="document">' +
      '<div class="modal-head"><div><h2>' + esc(sale.product) + '</h2>' +
      '<p class="modal-sub" style="margin:4px 0 0">' + esc(cust.name) + (cust.phone ? ' · ' + esc(cust.phone) : '') + ' · Satış: ' + fmtLong(sale.createdAt) + ' · ' + esc(salePeriodText(sale)) + ' ' + saleBadge(sale, v, todayStr) + '</p></div>' +
      '<button type="button" class="close" data-action="close-modal" aria-label="Kapat">×</button></div>';

    if (sale.note) h += '<p class="modal-sub" style="margin-top:6px">Not: ' + esc(sale.note) + '</p>';

    h += '<div class="summary-strip">' +
      '<div class="s"><div class="l">Satış fiyatı</div><div class="v">' + tl(sale.price) + '</div></div>' +
      '<div class="s"><div class="l">Peşinat</div><div class="v">' + tl(sale.downPayment) + '</div></div>' +
      '<div class="s"><div class="l">Ödenen toplam</div><div class="v">' + tl(v.totalPaid) + '</div></div>' +
      '<div class="s' + (v.remaining > 0 ? ' hot' : '') + '"><div class="l">Kalan borç</div><div class="v">' + tl(v.remaining) + '</div></div>' +
      (v.overdueTotal > 0 ? '<div class="s hot"><div class="l">Günü geçmiş</div><div class="v">' + tl(v.overdueTotal) + '</div></div>' : '') +
      '</div>';

    if (returned) {
      var t = sale.totalsAtReturn || { paid: 0, remainingCancelled: 0 };
      h += '<div class="callout warn"><b>Bu satış iade edildi</b> (' + fmtLong(sale.returnedAt) + '). Kalan borç silindi: <b>' + tl(t.remainingCancelled) + '</b>. Müşteriden alınan <b>' + tl(t.paid) + '</b> iade tutarı olarak kayıtlı.' +
        (sale.returnNote ? ' Not: ' + esc(sale.returnNote) : '') + '</div>';
    } else if (v.remaining > 0) {
      h += '<div class="callout"><b>Erken kapanış:</b> müşteri borcunu şimdi kapatmak isterse <b>' + tl(v.remaining) + '</b> öder. Sadece bu tutarı işlemek için aşağıdaki “Kalanı kapat” düğmesine basın.</div>';
    }

    if (sale.schedule.length) {
      h += '<div class="modal-section"><h3>Ödeme planı</h3><div class="table-wrap"><table class="grid"><thead><tr><th>No</th><th>Vade</th><th class="num">Taksit</th><th class="num">Ödenen</th><th class="num">Kalan</th><th>Durum</th></tr></thead><tbody>' +
        v.alloc.map(function (a) {
          var rem = a.amount - a.paid;
          var badge;
          if (rem === 0) badge = '<span class="badge ok">Ödendi</span>';
          else if (returned) badge = '<span class="badge">İade ile silindi</span>';
          else if (a.dueDate < todayStr) badge = '<span class="badge warn">Gecikmiş · ' + C.daysBetween(a.dueDate, todayStr) + ' gün</span>';
          else if (a.paid > 0) badge = '<span class="badge amber">Kısmi ödendi</span>';
          else badge = '<span class="badge accent">Bekliyor</span>';
          return '<tr' + (rem > 0 && a.dueDate < todayStr && !returned ? ' class="row-late"' : '') + '><td>' + a.no + '</td><td class="nowrap">' + fmtLongWithDay(a.dueDate) + '</td>' +
            '<td class="num">' + tl(a.amount) + '</td><td class="num">' + tl(a.paid) + '</td><td class="num strong">' + tl(rem) + '</td><td>' + badge + '</td></tr>';
        }).join('') + '</tbody></table></div></div>';
    } else {
      h += '<div class="modal-section"><p style="color:var(--muted);font-size:14px">Taksit yok; satış peşinatla kapanmış.</p></div>';
    }

    if (pays.length) {
      h += '<div class="modal-section"><h3>Alınan ödemeler</h3><div class="table-wrap"><table class="grid"><thead><tr><th>Tarih</th><th>Tür</th><th>Not</th><th class="num">Tutar</th><th></th></tr></thead><tbody>' +
        pays.slice().reverse().map(function (p) {
          return '<tr><td class="nowrap">' + fmtDate(p.date) + '</td>' +
            '<td><span class="badge' + (p.kind === 'pesinat' ? ' amber' : ' ok') + '">' + (p.kind === 'pesinat' ? 'Peşinat' : 'Tahsilat') + '</span></td>' +
            '<td>' + esc(p.note || '—') + '</td><td class="num strong">' + tl(p.amount) + '</td>' +
            '<td>' + (returned ? '' : '<button type="button" class="btn small ghost" data-action="del-payment" data-id="' + esc(p.id) + '" data-sale="' + esc(sale.id) + '" title="Yanlış girilen ödemeyi sil">Sil</button>') + '</td></tr>';
        }).join('') + '</tbody></table></div></div>';
    }

    if (sale.status === 'active' && v.remaining > 0) {
      h += '<div class="modal-section"><h3>Tahsilat işle</h3>' +
        '<form id="payForm" data-sale="' + esc(sale.id) + '" novalidate autocomplete="off"><div class="form-grid">' +
        '<div class="field span-3"><label for="pay_date">Ödeme tarihi</label><input id="pay_date" name="date" type="date" value="' + todayStr + '"></div>' +
        '<div class="field span-4"><label for="pay_amount">Tutar (TL)</label><input id="pay_amount" name="amount" inputmode="decimal" placeholder="ör. 2.000"></div>' +
        '<div class="field span-5"><label for="pay_note">Not (isteğe bağlı)</label><input id="pay_note" name="note" placeholder="ör. nakit, havale, elden"></div>' +
        '</div>' +
        '<div id="payPreview" class="form-note" hidden></div>' +
        (ui.modal && ui.modal.payError ? '<div class="form-error">' + esc(ui.modal.payError) + '</div>' : '') +
        '<div class="btn-row" style="margin-top:12px">' +
        '<button type="submit" class="btn primary">Tahsil et</button>' +
        '<button type="button" class="btn" data-action="payoff-fill" data-id="' + esc(sale.id) + '" data-amount="' + v.remaining + '">Kalanı kapat — ' + tl(v.remaining) + '</button>' +
        '</div>' +
        '<p class="help" style="color:var(--muted);font-size:13px;margin-top:8px">Eksik ödeme en eski taksitten başlayarak düşülür; toplu ödeme birkaç taksiti birden kapatır.</p>' +
        '</form></div>';
    }

    if (!returned) {
      h += '<div class="modal-section">';
      if (ui.modal && ui.modal.returnOpen) {
        h += '<h3>Ürün iadesi</h3><div class="return-panel">' +
          '<form id="returnForm" data-sale="' + esc(sale.id) + '" novalidate>' +
          '<p style="font-size:14px;margin-bottom:10px">Bu işlem kalan <b>' + tl(v.remaining) + '</b> borcu siler; müşteriden alınan <b>' + tl(v.totalPaid) + '</b> iade tutarı olarak kaydedilir. Geri alınamaz.</p>' +
          '<div class="form-grid"><div class="field span-4"><label for="ret_date">İade tarihi</label><input id="ret_date" name="date" type="date" value="' + todayStr + '"></div>' +
          '<div class="field span-8"><label for="ret_note">İade nedeni (isteğe bağlı)</label><input id="ret_note" name="note" placeholder="ör. kusurlu ürün, nakliyede hasar"></div></div>' +
          '<div class="btn-row" style="margin-top:12px"><button type="submit" class="btn danger">İadeyi onayla</button>' +
          '<button type="button" class="btn ghost" data-action="toggle-return" data-id="' + esc(sale.id) + '">Vazgeç</button></div></form></div>';
      } else {
        h += '<div class="btn-row"><button type="button" class="btn ghost" data-action="toggle-return" data-id="' + esc(sale.id) + '">Ürün iade et…</button></div>';
      }
      h += '</div>';
    }

    h += '<div class="modal-section"><div class="btn-row">' +
      '<button type="button" class="btn primary" data-action="print-plan" data-id="' + esc(sale.id) + '">Ödeme planını yazdır</button>' +
      '<button type="button" class="btn" data-action="close-modal">Kapat</button></div></div>';
    h += '</div>';
    return h;
  }

  function handlePaySubmit(form) {
    var saleId = form.dataset.sale;
    var amount = C.parseTL(form.amount.value);
    try {
      if (form.amount.value.trim() === '') throw new Error('Tutar girin.');
      C.addPayment(state, { saleId: saleId, amount: amount, date: form.date.value || today(), note: form.note.value });
      save();
      ui.modal.payError = null; ui.modal.returnOpen = false;
      var sale = C.findSale(state, saleId);
      var v = C.saleView(sale, C.paymentsOf(state, saleId), today());
      toast(v.remaining === 0 ? 'Tahsilat işlendi; satışın borcu kapandı.' : 'Tahsilat işlendi. Kalan borç: ' + tl(v.remaining));
      render();
      var s2 = $('saleForm'); // arka plandaki form bozulmasın
      void s2;
    } catch (err) {
      ui.modal.payError = err.message;
      renderModal();
    }
  }

  function handlePayoffFill(btn) {
    var amountInput = $('pay_amount');
    if (!amountInput) return;
    var amount = parseInt(btn.getAttribute('data-amount'), 10) || 0;
    amountInput.value = C.tl(amount);
    amountInput.focus();
    amountInput.select();
    updatePayPreview();
  }

  function updatePayPreview() {
    var f = $('payForm');
    var box = $('payPreview');
    if (!f || !box) return;
    var amt = C.parseTL(f.amount.value);
    var sale = C.findSale(state, f.dataset.sale);
    var v = C.saleView(sale, C.paymentsOf(state, sale.id), today());
    if (isNaN(amt) || amt <= 0) { box.hidden = true; return; }
    box.hidden = false;
    if (amt > v.remaining) {
      box.className = 'form-error';
      box.textContent = 'Kalan borç ' + tl(v.remaining) + '. Daha fazlası işlenemez; kalanı kapatmak için ' + tl(v.remaining) + ' girin.';
    } else {
      var kalan = v.remaining - amt;
      box.className = 'form-note';
      box.textContent = kalan === 0 ? 'Bu ödeme borcun tamamını kapatır; satış kapanır.' : 'Bu ödeme sonrası kalan borç: ' + tl(kalan) + '.';
    }
  }

  function handleReturnSubmit(form) {
    var saleId = form.dataset.sale;
    try {
      var r = C.returnSale(state, saleId, { date: form.date.value || today(), note: form.note.value });
      save();
      ui.modal.returnOpen = false;
      toast('İade işlendi. Silinen kalan: ' + tl(r.remainingCancelled) + ' · iade tutarı: ' + tl(r.paidAsOf));
      render();
    } catch (err) {
      toast(err.message);
    }
  }

  function handleDeletePayment(btn) {
    var saleId = btn.getAttribute('data-sale');
    var payId = btn.getAttribute('data-id');
    var sale = C.findSale(state, saleId);
    if (sale.status === 'returned') { toast('İade edilmiş satışın ödemesi silinemez.'); return; }
    var pay = state.payments.find(function (p) { return p.id === payId; });
    if (!pay) return;
    if (!window.confirm('Bu ödeme kaydı silinsin mi?\n\n' + fmtDate(pay.date) + ' · ' + (pay.kind === 'pesinat' ? 'Peşinat' : 'Tahsilat') + ' · ' + tl(pay.amount) + '\n\nSilinen ödeme borca geri eklenir.')) return;
    state.payments = state.payments.filter(function (p) { return p.id !== payId; });
    if (sale.status === 'closed') {
      var v = C.saleView(sale, C.paymentsOf(state, sale.id), today());
      if (v.remaining > 0) { sale.status = 'active'; delete sale.closedAt; }
    }
    save();
    toast('Ödeme kaydı silindi.');
    render();
  }

  /* ---------- Ödeme planı çıktısı ---------- */
  function printPlan(saleId) {
    var sale = C.findSale(state, saleId);
    var cust = C.findCustomer(state, sale.customerId) || { name: '—', phone: '' };
    var s = state.settings;
    var todayStr = today();
    var v = C.saleView(sale, C.paymentsOf(state, sale.id), todayStr);
    var isReturned = sale.status === 'returned';

    var rows = sale.schedule.map(function (item) {
      var paid = v.alloc[item.no - 1].paid;
      var st = paid >= item.amount ? 'Ödendi' : (isReturned ? 'İade ile silindi' : (item.dueDate < todayStr ? 'Günü geçti' : 'Bekliyor'));
      return '<tr><td>' + item.no + '</td><td>' + fmtLongWithDay(item.dueDate) + '</td><td class="num">' + tl(item.amount) + '</td>' +
        '<td class="num">' + (paid > 0 ? tl(paid) : '—') + '</td><td>' + st + '</td></tr>';
    }).join('');

    var info = '<div class="p-info">' +
      '<div><span class="k">Müşteri:</span> <b>' + esc(cust.name) + '</b></div>' +
      '<div><span class="k">Telefon:</span> ' + esc(cust.phone || '—') + '</div>' +
      '<div><span class="k">Ürün:</span> <b>' + esc(sale.product) + '</b></div>' +
      '<div><span class="k">Satış tarihi:</span> ' + fmtLong(sale.createdAt) + '</div>' +
      '</div>';

    var totals = '<table class="p-table"><tbody>' +
      '<tr><td>Satış fiyatı</td><td class="num">' + tl(sale.price) + '</td></tr>' +
      '<tr><td>Peşinat (' + fmtLong(sale.createdAt) + ')</td><td class="num">' + tl(sale.downPayment) + '</td></tr>' +
      '<tr class="p-tot"><td>Taksitlendirilen tutar (' + sale.count + ' taksit' + (sale.period === 'haftalik' ? ', haftalık' : sale.period === 'ikihaftalik' ? ', iki haftada bir' : ', aylık') + ')</td><td class="num">' + tl(sale.count ? sale.price - sale.downPayment : 0) + '</td></tr>' +
      (v.totalPaid - sale.downPayment > 0 ? '<tr><td>Tahsil edilen taksit ödemeleri</td><td class="num">' + tl(v.tahsilat) + '</td></tr>' : '') +
      '<tr class="p-tot"><td>Kalan borç (bu plan tarihinde)</td><td class="num">' + tl(v.remaining) + '</td></tr>' +
      '</tbody></table>';

    var notes = [];
    if (sale.schedule.length) notes.push('Taksitler yukarıdaki vade tarihlerinde ödenir.');
    notes.push('Kalan borç dilediğiniz zaman tek seferde kapatılabilir; güncel kalan tutar için mağazaya başvurun.');
    notes.push('Eksik ödeme en eski taksitten başlayarak düşülür.');
    if (sale.note) notes.push('Not: ' + sale.note);
    if (isReturned) notes.push('Bu satış ' + fmtLong(sale.returnedAt) + ' tarihinde iade edilmiştir; kalan borç silinmiştir.');

    var html = '<div class="p-head"><div class="shop">' + esc(s.storeName || 'Ceviz Mobilya') + '<small>TAKSİTLİ SATIŞ ÖDEME PLANI</small></div>' +
      '<div class="contact">' + (s.phone ? esc(s.phone) + '<br>' : '') + (s.address ? esc(s.address) : '') + '</div></div>' +
      '<img class="p-banner" src="assets/atolye/vitrin.png" alt="">' +
      '<h1 class="p-title">Ödeme Planı</h1>' +
      '<div class="p-date">Düzenleme tarihi: ' + fmtLong(todayStr) + (isReturned ? ' · İADE EDİLDİ' : '') + '</div>' +
      info + totals +
      (sale.schedule.length ? '<table class="p-table"><thead><tr><th>No</th><th>Vade tarihi</th><th class="num">Taksit tutarı</th><th class="num">Ödenen</th><th>Durum</th></tr></thead><tbody>' + rows + '</tbody></table>' : '') +
      '<div class="p-note">' + notes.map(function (n) { return esc(n); }).join('<br>') + '</div>' +
      '<div class="p-sign"><div>Müşteri<br>' + esc(cust.name) + '</div><div>Yetkili<br>' + esc(s.storeName || 'Ceviz Mobilya') + '</div></div>' +
      '<div class="p-foot">Bu plan ' + esc(s.storeName || 'Ceviz Mobilya') + ' taksitli satış defterinden düzenlenmiştir.</div>';

    $('printArea').innerHTML = html;
    window.print();
  }

  /* ---------- Olaylar ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el) return;
    var a = el.getAttribute('data-action');
    if (a === 'tab') {
      ui.tab = el.getAttribute('data-tab');
      window.scrollTo(0, 0);
      render();
    } else if (a === 'login-open') {
      ui.modal = { type: 'login' };
      renderModal();
      var pin = $('l_pin'); if (pin) pin.focus();
    } else if (a === 'logout') {
      role = 'staff'; sessionStorage.setItem(ROLE_KEY, 'staff');
      ui.modal = null;
      if (ui.tab === 'ozet' || ui.tab === 'aysonu' || ui.tab === 'ayarlar') ui.tab = 'satislar';
      render();
      toast('Tezgâhtar moduna geçildi.');
    } else if (a === 'close-modal') {
      ui.modal = null; renderModal();
    } else if (a === 'open-sale') {
      ui.modal = { type: 'sale', saleId: el.getAttribute('data-id'), returnOpen: false, payError: null };
      renderModal();
      var amt = $('pay_amount'); if (amt) { amt.focus(); }
      var mb = document.querySelector('#modal .modal-box'); if (mb) mb.scrollTop = 0;
      $('modal').scrollTop = 0;
    } else if (a === 'filter') {
      ui.saleFilter = el.getAttribute('data-val');
      $('main').innerHTML = pageSatislar();
    } else if (a === 'payoff-fill') {
      handlePayoffFill(el);
    } else if (a === 'toggle-return') {
      ui.modal.returnOpen = !ui.modal.returnOpen;
      renderModal();
    } else if (a === 'del-payment') {
      handleDeletePayment(el);
    } else if (a === 'print-plan') {
      printPlan(el.getAttribute('data-id'));
    } else if (a === 'export-backup') {
      handleExportBackup();
    } else if (a === 'reset-sale-form') {
      var f = $('saleForm'); if (f) { f.reset(); resetSaleFormDefaults(); updatePreview(); $('saleError').hidden = true; f.customerName.focus(); }
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && ui.modal && ui.modal.type !== 'setup') { ui.modal = null; renderModal(); }
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.matches && e.target.matches('tr.click')) {
      e.preventDefault(); e.target.click();
    }
  });

  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (!f || !f.id) return;
    var handled = true;
    switch (f.id) {
      case 'saleForm': e.preventDefault(); handleSaleSubmit(f); break;
      case 'payForm': e.preventDefault(); handlePaySubmit(f); break;
      case 'returnForm': e.preventDefault(); handleReturnSubmit(f); break;
      case 'loginForm': e.preventDefault(); handleLoginSubmit(f); break;
      case 'setupForm': e.preventDefault(); handleSetupSubmit(f); break;
      case 'shopForm': e.preventDefault(); handleShopSubmit(f); break;
      case 'pinForm2': e.preventDefault(); handlePinChange(f); break;
      case 'resetForm': e.preventDefault(); handleReset(f); break;
      default: handled = false;
    }
    if (handled) e.preventDefault();
  });

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (!t.id) return;
    if (t.id === 'searchInput') { ui.search = t.value; renderSalesList(); }
    else if (t.id === 'saleForm') { updatePreview(); }
    else if (t.id === 'pay_amount') { updatePayPreview(); }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t.id) return;
    if (t.id === 'monthSel') { ui.month = t.value || currentMonthValue(); renderMain(); }
    else if (t.id === 'importFile') { handleImport(t.files && t.files[0]); t.value = ''; }
    else if (t.id === 'saleForm') { updatePreview(); }
  });

  /* form içindeki değişikliklerin yakalanması (form id'si input'ta olmadığı için) */
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.form && t.form.id === 'saleForm') {
      if (t.name === 'customerName') {
        var c = state.customers.find(function (x) { return trLower(x.name) === trLower(t.value.trim()); });
        var phoneEl = t.form.phone;
        if (c && c.phone && phoneEl && !phoneEl.value) phoneEl.value = c.phone;
      }
      updatePreview();
    } else if (t.form && t.form.id === 'payForm') {
      if (t.name === 'amount') updatePayPreview();
    }
  });

  function handleShopSubmit(form) {
    var msg = $('shopMsg');
    var name = form.storeName.value.trim();
    if (!name) { msg.className = 'form-error'; msg.hidden = false; msg.textContent = 'Mağaza adı boş olamaz.'; return; }
    state.settings.storeName = name;
    state.settings.phone = form.phone.value.trim();
    state.settings.address = form.address.value.trim();
    save();
    $('brandName').textContent = name;
    msg.className = 'form-note'; msg.hidden = false; msg.textContent = 'Mağaza bilgileri kaydedildi.';
    toast('Mağaza bilgileri kaydedildi.');
  }

  function handlePinChange(form) {
    var msg = $('pinMsg');
    function fail(t) { msg.className = 'form-error'; msg.hidden = false; msg.textContent = t; }
    if (hashPin(form.oldPin.value.trim()) !== state.settings.ownerPinHash) return fail('Mevcut şifre hatalı.');
    var np = form.newPin.value.trim(), np2 = form.newPin2.value.trim();
    if (!/^\d{4,8}$/.test(np)) return fail('Yeni şifre 4 ile 8 hane arasında rakam olmalı.');
    if (np !== np2) return fail('İki yeni şifre aynı değil.');
    state.settings.ownerPinHash = hashPin(np);
    save();
    form.reset();
    msg.className = 'form-note'; msg.hidden = false; msg.textContent = 'Patron şifresi değiştirildi.';
    toast('Patron şifresi değiştirildi.');
  }

  function handleReset(form) {
    var msg = $('resetMsg');
    if (form.confirm.value.trim().toLocaleUpperCase('tr') !== 'SİL') {
      msg.hidden = false; msg.textContent = 'Onay için kutuya büyük harflerle SİL yazın.';
      return;
    }
    if (!window.confirm('Bütün satış, müşteri ve ödeme kayıtları silinecek. Emin misiniz?')) return;
    var settings = state.settings;
    state = C.newState(settings.storeName);
    state.settings = settings;
    ui.modal = null;
    save();
    render();
    toast('Bütün kayıtlar silindi.');
  }

  /* ---------- başlat ---------- */
  if (!state.settings.ownerPinHash) {
    ui.modal = { type: 'setup' };
  }
  ensureTab();
  render();
  if (ui.modal && ui.modal.type === 'setup') { var n = $('u_name'); if (n) n.focus(); }
})();
