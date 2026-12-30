// Konak — misafir hesabı (folio): kalemler, ödemeler, kalan borç, yazdırma
import { api, esc, fmtDate, fmtMoney, DAY_SHORT, METHOD_LABEL, dow, toast } from '../util.js';
import { openModal, closeModal, confirmModal, core } from '../core.js';

export async function openFolio(bookingId, opts = {}) {
  let data;
  try {
    data = await api('GET', `/api/reception/bookings/${bookingId}/folio`);
  } catch (e) {
    return toast(e.message, 'err');
  }
  draw(data, opts);
}

function draw(data, opts) {
  const { booking: b, room, folio: f, hotel: h } = data;
  const cur = h.currency || '₺';
  const canEdit = b.status !== 'cancelled';
  const statusTags = { request: 'brand', booked: 'info', in_house: 'ok', checked_out: '', cancelled: 'danger' };
  const S_LABEL = { request: 'İstek', booked: 'Rezerve', in_house: 'Konaklıyor', checked_out: 'Çıkış yaptı', cancelled: 'İptal' };

  const nightRows = f.price.nights
    .map(
      (n) => `<tr>
        <td>${DAY_SHORT[n.dow]}</td>
        <td>${fmtDate(n.date)}</td>
        <td>${n.upliftPct ? `Hafta sonu +%${n.upliftPct}` : ''}</td>
        <td class="num">${fmtMoney(n.perNight, cur)}</td>
      </tr>`
    )
    .join('');

  const extraRows = f.extras
    .map(
      (e) => `<tr>
        <td>${fmtDate(e.date)}</td>
        <td>${esc(e.name_tr)}${e.unit === 'gece' ? ` <span class="small muted">(gece başına)</span>` : ''}</td>
        <td class="num">${e.qty} × ${fmtMoney(e.unitPrice, cur)}</td>
        <td class="num">${fmtMoney(e.amount, cur)}</td>
        <td class="no-print" style="width:30px"><button class="x-btn" style="width:26px;height:26px;font-size:14px" title="Sil" data-del-extra="${esc(e.id)}">×</button></td>
      </tr>`
    )
    .join('');

  const payRows = f.payments
    .map(
      (p) => `<tr>
        <td>${fmtDate(p.date)}</td>
        <td>${esc(METHOD_LABEL[p.method] || p.method)}${p.note ? ` <span class="small muted">· ${esc(p.note)}</span>` : ''}</td>
        <td class="num">${fmtMoney(p.amount, cur)}</td>
        <td class="no-print" style="width:30px"><button class="x-btn" style="width:26px;height:26px;font-size:14px" title="Sil" data-del-pay="${esc(p.id)}">×</button></td>
      </tr>`
    )
    .join('');

  const guestsText = `${b.adults} yetişkin${(b.children || []).length ? `, çocuk: ${b.children.map((a) => a + ' yaş').join(', ')}` : ''}`;

  const printHtml = `
    <div class="folio-head">
      <div>
        <div class="hotel">${esc(h.hotelName)}</div>
        <div class="small muted">MİSAFİR HESABI · ${esc(b.ref || b.id)}</div>
        ${h.address ? `<div class="small muted">${esc(h.address)}</div>` : ''}
        ${h.phone ? `<div class="small muted">${esc(h.phone)}</div>` : ''}
      </div>
      <div style="text-align:right">
        <div class="small muted">Düzenleme tarihi</div>
        <div>${fmtDate(data.today)}</div>
        <div style="margin-top:6px"><span class="tag">${esc(S_LABEL[b.status] || b.status)}</span></div>
      </div>
    </div>
    <div class="folio-meta">
      <div><span class="muted">Misafir</span><b>${esc(b.guestName || '—')}</b></div>
      <div><span class="muted">Oda</span><b>${esc(room.code)} · ${esc(room.name_tr)}</b></div>
      <div><span class="muted">Giriş</span><b>${fmtDate(b.checkIn)} ${esc(h.checkInTime || '')}</b></div>
      <div><span class="muted">Çıkış</span><b>${fmtDate(b.status === 'checked_out' && b.stayEnd ? b.stayEnd : b.checkOut)} ${esc(h.checkOutTime || '')}</b></div>
      <div><span class="muted">Gece</span><b>${f.nights}</b></div>
      <div><span class="muted">Misafirler</span><b>${esc(guestsText)}</b></div>
      ${b.phone ? `<div><span class="muted">Telefon</span><b>${esc(b.phone)}</b></div>` : ''}
      ${b.email ? `<div><span class="muted">E-posta</span><b>${esc(b.email)}</b></div>` : ''}
    </div>

    <table class="folio-table">
      <thead><tr><th>Gün</th><th>Tarih</th><th>Not</th><th class="num">Gece ücreti</th></tr></thead>
      <tbody>
        ${nightRows}
        ${f.price.longStay ? `<tr><td colspan="3">Uzun konaklama indirimi (%${f.price.discount && f.price.subtotal ? Math.round((f.price.discount / f.price.subtotal) * 100) : 10})</td><td class="num" style="color:var(--ok)">−${fmtMoney(f.price.discount, cur)}</td></tr>` : ''}
        ${f.cancelFee ? `<tr><td colspan="3">İptal bedeli${b.cancelReason ? ` <span class="small muted">(${esc(b.cancelReason)})</span>` : ''}</td><td class="num">${fmtMoney(f.cancelFee, cur)}</td></tr>` : ''}
      </tbody>
    </table>

    ${f.extras.length ? `<table class="folio-table">
      <thead><tr><th>Tarih</th><th>Ekleme</th><th class="num">Adet × Birim</th><th class="num">Tutar</th><th class="no-print"></th></tr></thead>
      <tbody>${extraRows}</tbody>
    </table>` : ''}

    <div style="display:flex;gap:24px;flex-wrap:wrap;align-items:flex-start">
      <div style="flex:1 1 240px">
        ${f.payments.length ? `<table class="folio-table"><thead><tr><th>Tarih</th><th>Ödeme</th><th class="num">Tutar</th><th class="no-print"></th></tr></thead><tbody>${payRows}</tbody></table>` : '<div class="small muted">Henüz ödeme alınmadı.</div>'}
      </div>
      <div class="folio-totals">
        <div><span>Konaklama</span><span>${fmtMoney(f.accommodation, cur)}</span></div>
        ${f.price.longStay ? `<div><span>İndirim</span><span>−${fmtMoney(f.price.discount, cur)}</span></div>` : ''}
        <div><span>Eklemeler</span><span>${fmtMoney(f.extrasTotal, cur)}</span></div>
        ${f.cancelFee ? `<div><span>İptal bedeli</span><span>${fmtMoney(f.cancelFee, cur)}</span></div>` : ''}
        <div class="grand"><span>Genel toplam</span><span>${fmtMoney(f.charges, cur)}</span></div>
        <div><span>Alınan ödemeler</span><span>${f.paid > 0 ? '−' + fmtMoney(f.paid, cur) : fmtMoney(0, cur)}</span></div>
        <div class="due ${f.balance <= 0.004 ? 'paid' : ''}"><span>${f.balance < -0.004 ? 'Fazla ödeme' : f.balance <= 0.004 ? 'Ödendi' : 'Kalan borç'}</span><span>${fmtMoney(Math.abs(f.balance), cur)}</span></div>
      </div>
    </div>`;

  const m = openModal(
    `
    <div class="modal-head">
      <h3>Misafir hesabı</h3>
      <button class="x-btn" data-close aria-label="Kapat">×</button>
    </div>
    <div id="folio-print">${printHtml}</div>

    ${
      canEdit
        ? `<div class="folio-actions no-print">
      <div class="card pad-sm">
        <div class="label" style="margin-bottom:8px">Ekleme (minibar, yemek, çamaşır…)</div>
        ${(h.extras || []).length ? `<div class="catalog-btns">${h.extras.map((x) => `<button class="chip" type="button" data-add-extra="${esc(x.id)}">+ ${esc(x.name_tr)} · ${fmtMoney(x.price, cur)} ${x.unit === 'gece' ? '/ gece' : '/ adet'}</button>`).join('')}</div>` : ''}
        <div class="row" style="gap:6px">
          <input type="text" id="fx-name" placeholder="Özel kalem adı" style="flex:2 1 140px">
          <input type="number" id="fx-price" placeholder="Tutar" min="0" step="1" style="flex:1 1 80px">
          <input type="number" id="fx-qty" placeholder="Adet" value="1" min="1" style="flex:0 1 70px">
          <select id="fx-unit" style="flex:0 1 110px"><option value="adet">adet</option><option value="gece">gece başına</option></select>
        </div>
        <button class="btn sm" type="button" id="fx-add" style="margin-top:8px">Kalem ekle</button>
      </div>
      <div class="card pad-sm">
        <div class="label" style="margin-bottom:8px">Ödeme al</div>
        <div class="row" style="gap:6px">
          <input type="number" id="pay-amt" placeholder="Tutar" min="0" step="1" value="${f.balance > 0 ? f.balance : ''}" style="flex:1 1 100px">
          <select id="pay-method" style="flex:1 1 120px">
            ${Object.entries(METHOD_LABEL).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}
          </select>
        </div>
        <input type="text" id="pay-note" placeholder="Not (isteğe bağlı)" style="margin-top:6px">
        <button class="btn primary sm" type="button" id="pay-add" style="margin-top:8px">Ödemeyi kaydet</button>
      </div>
    </div>`
        : `<div class="small muted no-print">İptal edilmiş kayıtta yalnız iptal bedeli için ödeme alınabilir.</div>`
    }

    <div class="modal-foot no-print">
      ${canEdit && b.status === 'cancelled' ? '' : ''}
      <button class="btn" type="button" id="folio-print-btn">Yazdır</button>
      <button class="btn ghost" data-close>Kapat</button>
    </div>`,
    { wide: true, onClose: opts.onClose }
  );

  const reload = async () => {
    await core.reload();
    openFolio(bookingId, opts);
  };

  m.querySelector('#folio-print-btn').addEventListener('click', () => printFolio(m.querySelector('#folio-print')));

  if (canEdit) {
    m.querySelectorAll('[data-add-extra]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        try {
          await api('POST', `/api/reception/bookings/${b.id}/extras`, { extraId: btn.dataset.addExtra, qty: 1 });
          toast('Ekleme kaydedildi', 'ok');
          await reload();
        } catch (e) {
          toast(e.message, 'err');
        }
      })
    );
    m.querySelector('#fx-add').addEventListener('click', async () => {
      const name = m.querySelector('#fx-name').value.trim();
      const price = Number(m.querySelector('#fx-price').value);
      const qty = Number(m.querySelector('#fx-qty').value) || 1;
      const unit = m.querySelector('#fx-unit').value;
      if (!name) return toast('Kalem adını yazın.', 'err');
      if (!Number.isFinite(price) || price < 0) return toast('Tutar geçersiz.', 'err');
      try {
        await api('POST', `/api/reception/bookings/${b.id}/extras`, { name, unitPrice: price, qty, unit });
        toast('Ekleme kaydedildi', 'ok');
        await reload();
      } catch (e) {
        toast(e.message, 'err');
      }
    });
  }

  // İptal edilmiş kayıtta da iptal bedeli tahsil edilebilir → ödeme formu gerekli
  m.querySelector('#pay-add')?.addEventListener('click', async () => {
    const amount = Number(m.querySelector('#pay-amt').value);
    if (!Number.isFinite(amount) || amount <= 0) return toast('Ödeme tutarı sıfırdan büyük olmalı.', 'err');
    try {
      await api('POST', `/api/reception/bookings/${b.id}/payments`, { amount, method: m.querySelector('#pay-method').value, note: m.querySelector('#pay-note').value.trim() });
      toast(`${fmtMoney(amount, cur)} ödeme alındı`, 'ok');
      await reload();
    } catch (e) {
      toast(e.message, 'err');
    }
  });

  m.querySelectorAll('[data-del-extra]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      try {
        await api('DELETE', `/api/reception/bookings/${b.id}/extras/${btn.dataset.delExtra}`);
        toast('Kalem silindi');
        await reload();
      } catch (e) {
        toast(e.message, 'err');
      }
    })
  );
  m.querySelectorAll('[data-del-pay]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      try {
        await api('DELETE', `/api/reception/bookings/${b.id}/payments/${btn.dataset.delPay}`);
        toast('Ödeme kaydı silindi');
        await reload();
      } catch (e) {
        toast(e.message, 'err');
      }
    })
  );

  // İptal edilmiş kayıt için de ödeme formu görünsün
  if (!canEdit && f.cancelFee) {
    const foot = m.querySelector('.modal-foot');
    const box = document.createElement('div');
    box.className = 'card pad-sm no-print';
    box.innerHTML = `<div class="label" style="margin-bottom:6px">İptal bedeli tahsilatı</div>
      <div class="row" style="gap:6px">
        <input type="number" id="pay-amt" placeholder="Tutar" min="0" step="1" value="${f.balance > 0 ? f.balance : ''}">
        <select id="pay-method">${Object.entries(METHOD_LABEL).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
        <button class="btn primary sm" id="pay-add2" type="button">Ödeme al</button>
      </div>`;
    foot.parentElement.insertBefore(box, foot);
    box.querySelector('#pay-add2').addEventListener('click', async () => {
      const amount = Number(box.querySelector('#pay-amt').value);
      if (!(amount > 0)) return toast('Ödeme tutarı sıfırdan büyük olmalı.', 'err');
      try {
        await api('POST', `/api/reception/bookings/${b.id}/payments`, { amount, method: box.querySelector('#pay-method').value });
        toast(`${fmtMoney(amount, cur)} ödeme alındı`, 'ok');
        await reload();
      } catch (e) {
        toast(e.message, 'err');
      }
    });
  }
}

function printFolio(node) {
  const area = document.getElementById('print-area');
  area.innerHTML = `<div style="max-width:800px;margin:0 auto;font-family:var(--sans)">${node.innerHTML}</div>`;
  area.querySelectorAll('.no-print').forEach((n) => n.remove());
  document.body.classList.add('printing');
  const done = () => {
    document.body.classList.remove('printing');
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  window.print();
  setTimeout(done, 3000);
}

// ================= GRUP HESABI (tek çatı, çok oda, tek hesap) =================
export async function openGroupFolio(groupId, opts = {}) {
  let data;
  try {
    data = await api('GET', `/api/reception/groups/${groupId}/folio`);
  } catch (e) {
    return toast(e.message, 'err');
  }
  drawGroup(data, opts);
}

function drawGroup(data, opts) {
  const { group: g, legs, folio: f, hotel: h } = data;
  const cur = h.currency || '₺';
  const ST = { request: 'İstek', booked: 'Rezerve', in_house: 'Konaklıyor', checked_out: 'Çıkış yaptı', cancelled: 'İptal' };
  const STTAG = { request: 'brand', booked: 'info', in_house: 'ok', checked_out: '', cancelled: 'danger' };

  const legRows = (withActions) =>
    f.legs
      .map((x) => {
        const b = x.booking;
        const room = x.room || {};
        return `<tr>
          <td><b>${esc(room.code || '?')}</b> · ${esc(room.name_tr || '')}</td>
          <td>${fmtDate(b.checkIn)}</td>
          <td>${fmtDate(b.status === 'checked_out' && b.stayEnd ? b.stayEnd : b.checkOut)}</td>
          <td class="num">${x.folio.nights}</td>
          <td><span class="tag ${STTAG[b.status] || ''}">${esc(ST[b.status] || b.status)}</span></td>
          <td class="num">${fmtMoney(x.folio.accommodation, cur)}</td>
          <td class="num">${x.folio.cancelFee ? fmtMoney(x.folio.cancelFee, cur) : '—'}</td>
          ${withActions ? `<td class="no-print" style="width:30px"><button class="x-btn" style="width:26px;height:26px;font-size:14px" title="Bu odayı iptal et" data-cancel-leg="${esc(b.id)}" ${['request', 'booked'].includes(b.status) ? '' : 'disabled'}>✕</button></td>` : ''}
        </tr>`;
      })
      .join('');

  const extraRows = f.extras
    .map(
      (e) => `<tr>
        <td>${fmtDate(e.date)}</td>
        <td>${esc(e.name_tr)}${e.unit === 'gece' ? ` <span class="small muted">(gece başına × ${f.nights})</span>` : ''}</td>
        <td class="num">${e.qty} × ${fmtMoney(e.unitPrice, cur)}</td>
        <td class="num">${fmtMoney(e.amount, cur)}</td>
        <td class="no-print" style="width:30px"><button class="x-btn" style="width:26px;height:26px;font-size:14px" title="Sil" data-del-extra="${esc(e.id)}">×</button></td>
      </tr>`
    )
    .join('');

  const payRows = f.payments
    .map(
      (p) => `<tr>
        <td>${fmtDate(p.date)}</td>
        <td>${esc(METHOD_LABEL[p.method] || p.method)}${p.note ? ` <span class="small muted">· ${esc(p.note)}</span>` : ''}</td>
        <td class="num">${fmtMoney(p.amount, cur)}</td>
        <td class="no-print" style="width:30px"><button class="x-btn" style="width:26px;height:26px;font-size:14px" title="Sil" data-del-pay="${esc(p.id)}">×</button></td>
      </tr>`
    )
    .join('');

  const printHtml = `
    <div class="folio-head">
      <div>
        <div class="hotel">${esc(h.hotelName)}</div>
        <div class="small muted">MİSAFİR HESABI · GRUP · ${esc(g.ref || g.id)}</div>
        ${h.address ? `<div class="small muted">${esc(h.address)}</div>` : ''}
        ${h.phone ? `<div class="small muted">${esc(h.phone)}</div>` : ''}
      </div>
      <div style="text-align:right">
        <div class="small muted">Düzenleme tarihi</div>
        <div>${fmtDate(data.today)}</div>
      </div>
    </div>
    <div class="folio-meta">
      <div><span class="muted">Grup</span><b>${esc(g.name)}</b></div>
      <div><span class="muted">Oda sayısı</span><b>${legs.length}</b></div>
      ${g.phone ? `<div><span class="muted">Telefon</span><b>${esc(g.phone)}</b></div>` : ''}
      ${g.email ? `<div><span class="muted">E-posta</span><b>${esc(g.email)}</b></div>` : ''}
    </div>
    ${g.note ? `<p class="small muted" style="margin-top:-4px">Not: ${esc(g.note)}</p>` : ''}

    <table class="folio-table">
      <thead><tr><th>Oda</th><th>Giriş</th><th>Çıkış</th><th class="num">Gece</th><th>Durum</th><th class="num">Konaklama</th><th class="num">İptal bedeli</th></tr></thead>
      <tbody>${legRows(true)}</tbody>
    </table>

    ${f.extras.length ? `<table class="folio-table">
      <thead><tr><th>Tarih</th><th>Ekleme</th><th class="num">Adet × Birim</th><th class="num">Tutar</th><th class="no-print"></th></tr></thead>
      <tbody>${extraRows}</tbody>
    </table>` : ''}

    <div style="display:flex;gap:24px;flex-wrap:wrap;align-items:flex-start">
      <div style="flex:1 1 240px">
        ${f.payments.length ? `<table class="folio-table"><thead><tr><th>Tarih</th><th>Ödeme</th><th class="num">Tutar</th><th class="no-print"></th></tr></thead><tbody>${payRows}</tbody></table>` : '<div class="small muted">Henüz ödeme alınmadı.</div>'}
      </div>
      <div class="folio-totals">
        <div><span>Konaklama (${legs.filter((l) => l.booking.status !== 'cancelled').length} oda)</span><span>${fmtMoney(f.accommodation, cur)}</span></div>
        ${f.cancelFee ? `<div><span>İptal bedelleri</span><span>${fmtMoney(f.cancelFee, cur)}</span></div>` : ''}
        <div><span>Eklemeler</span><span>${fmtMoney(f.extrasTotal, cur)}</span></div>
        <div class="grand"><span>Genel toplam</span><span>${fmtMoney(f.charges, cur)}</span></div>
        <div><span>Alınan ödemeler</span><span>${f.paid > 0 ? '−' + fmtMoney(f.paid, cur) : fmtMoney(0, cur)}</span></div>
        <div class="due ${f.balance <= 0.004 ? 'paid' : ''}"><span>${f.balance < -0.004 ? 'Fazla ödeme' : f.balance <= 0.004 ? 'Ödendi' : 'Kalan borç'}</span><span>${fmtMoney(Math.abs(f.balance), cur)}</span></div>
      </div>
    </div>`;

  const m = openModal(
    `
    <div class="modal-head">
      <div>
        <h3 style="margin-bottom:2px">Grup hesabı · ${esc(g.name)}</h3>
        <div class="small muted">${legs.length} oda · tek hesap</div>
      </div>
      <button class="x-btn" data-close aria-label="Kapat">×</button>
    </div>
    <div id="folio-print">${printHtml}</div>

    <div class="folio-actions no-print">
      <div class="card pad-sm">
        <div class="label" style="margin-bottom:8px">Gruba ekleme (minibar, yemek, çamaşır…)</div>
        ${(h.extras || []).length ? `<div class="catalog-btns">${h.extras.map((x) => `<button class="chip" type="button" data-add-extra="${esc(x.id)}">+ ${esc(x.name_tr)} · ${fmtMoney(x.price, cur)} ${x.unit === 'gece' ? '/ gece' : '/ adet'}</button>`).join('')}</div>` : ''}
        <div class="row" style="gap:6px">
          <input type="text" id="fx-name" placeholder="Özel kalem adı" style="flex:2 1 140px">
          <input type="number" id="fx-price" placeholder="Tutar" min="0" step="1" style="flex:1 1 80px">
          <input type="number" id="fx-qty" placeholder="Adet" value="1" min="1" style="flex:0 1 70px">
          <select id="fx-unit" style="flex:0 1 110px"><option value="adet">adet</option><option value="gece">gece başına</option></select>
        </div>
        <button class="btn sm" type="button" id="fx-add" style="margin-top:8px">Kalem ekle</button>
      </div>
      <div class="card pad-sm">
        <div class="label" style="margin-bottom:8px">Ödeme al</div>
        <div class="row" style="gap:6px">
          <input type="number" id="pay-amt" placeholder="Tutar" min="0" step="1" value="${f.balance > 0 ? f.balance : ''}" style="flex:1 1 100px">
          <select id="pay-method" style="flex:1 1 120px">
            ${Object.entries(METHOD_LABEL).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}
          </select>
        </div>
        <input type="text" id="pay-note" placeholder="Not (isteğe bağlı)" style="margin-top:6px">
        <button class="btn primary sm" type="button" id="pay-add" style="margin-top:8px">Ödemeyi kaydet</button>
      </div>
    </div>

    <div class="modal-foot no-print">
      <button class="btn" type="button" id="folio-print-btn">Yazdır</button>
      <button class="btn ghost" data-close>Kapat</button>
    </div>`,
    { wide: true, onClose: opts.onClose }
  );

  const reload = async () => {
    await core.reload();
    openGroupFolio(g.id, opts);
  };

  m.querySelector('#folio-print-btn').addEventListener('click', () => printFolio(m.querySelector('#folio-print')));

  m.querySelectorAll('[data-add-extra]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      try {
        await api('POST', `/api/reception/groups/${g.id}/extras`, { extraId: btn.dataset.addExtra, qty: 1 });
        toast('Ekleme gruba kaydedildi', 'ok');
        await reload();
      } catch (e) {
        toast(e.message, 'err');
      }
    })
  );
  m.querySelector('#fx-add').addEventListener('click', async () => {
    const name = m.querySelector('#fx-name').value.trim();
    const price = Number(m.querySelector('#fx-price').value);
    const qty = Number(m.querySelector('#fx-qty').value) || 1;
    const unit = m.querySelector('#fx-unit').value;
    if (!name) return toast('Kalem adını yazın.', 'err');
    if (!Number.isFinite(price) || price < 0) return toast('Tutar geçersiz.', 'err');
    try {
      await api('POST', `/api/reception/groups/${g.id}/extras`, { name, unitPrice: price, qty, unit });
      toast('Ekleme gruba kaydedildi', 'ok');
      await reload();
    } catch (e) {
      toast(e.message, 'err');
    }
  });
  m.querySelector('#pay-add').addEventListener('click', async () => {
    const amount = Number(m.querySelector('#pay-amt').value);
    if (!Number.isFinite(amount) || amount <= 0) return toast('Ödeme tutarı sıfırdan büyük olmalı.', 'err');
    try {
      await api('POST', `/api/reception/groups/${g.id}/payments`, { amount, method: m.querySelector('#pay-method').value, note: m.querySelector('#pay-note').value.trim() });
      toast(`${fmtMoney(amount, cur)} ödeme alındı`, 'ok');
      await reload();
    } catch (e) {
      toast(e.message, 'err');
    }
  });
  m.querySelectorAll('[data-del-extra]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      try {
        await api('DELETE', `/api/reception/groups/${g.id}/extras/${btn.dataset.delExtra}`);
        toast('Kalem silindi');
        await reload();
      } catch (e) {
        toast(e.message, 'err');
      }
    })
  );
  m.querySelectorAll('[data-del-pay]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      try {
        await api('DELETE', `/api/reception/groups/${g.id}/payments/${btn.dataset.delPay}`);
        toast('Ödeme kaydı silindi');
        await reload();
      } catch (e) {
        toast(e.message, 'err');
      }
    })
  );
  m.querySelectorAll('[data-cancel-leg]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const leg = f.legs.find((x) => x.booking.id === btn.dataset.cancelLeg)?.booking;
      if (!leg) return;
      confirmModal({
        title: `Odayı iptal et: ${leg.guestName}`,
        text: `${roomOf(f, leg).code} numaralı odanın kaydı iptal edilecek. Grubun diğer odaları etkilenmez.\n\nİptal kuralı: girişe ${hotel_freeDays(h)} günden az kala yapılan iptallerde ${h.cancelFeeNights} gecelik ücret alınır; bu ücret grup hesabına işlenir.`,
        okLabel: 'Odayı iptal et',
        danger: true,
        onOk: async () => {
          try {
            const res = await api('POST', `/api/reception/bookings/${leg.id}/cancel`);
            toast(res.fee > 0 ? `Oda iptal edildi. İptal bedeli grup hesabına işlendi: ${fmtMoney(res.fee, cur)}` : 'Oda iptal edildi. İptal bedeli yok.', res.fee > 0 ? '' : 'ok');
            closeModal();
            await reload();
          } catch (e) {
            toast(e.message, 'err');
          }
        },
      });
    })
  );
}

function roomOf(f, leg) {
  return f.legs.find((x) => x.booking.id === leg.id)?.room || { code: '?' };
}

function hotel_freeDays(h) {
  return h.cancelFreeDays ?? 3;
}
