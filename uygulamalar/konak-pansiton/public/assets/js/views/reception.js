// Konak — resepsiyon: aylık takvim, sürükleyerek taşıma, giriş/çıkış/iptal, hesaplar
import { api, esc, fmtDate, fmtMoney, addDays, diffDays, todayISO, dow, DAY_SHORT, MONTHS, STATUS_LABEL, STATUS_TAG, toast } from '../util.js';
import { core, openModal, closeModal, confirmModal } from '../core.js';
import { openFolio, openGroupFolio } from './folio.js';

const S = { data: null, view: null, tab: 'calendar', year: 0, month: 0, days: [], q: '' };
let dragCtx = null;

export async function mount(el) {
  S.view = el;
  S.tab = 'calendar';
  core.reloader = () => load();
  await load();
}

export async function mountAccounts(el) {
  S.view = el;
  S.tab = 'accounts';
  core.reloader = () => load();
  await load();
}

async function load() {
  const data = await api('GET', '/api/reception/state');
  S.data = data;
  core.today = data.today;
  core.setHotel(data.settings);
  if (!S.year) {
    const [y, m] = data.today.split('-').map(Number);
    S.year = y;
    S.month = m - 1;
  }
  render();
}

const dirty = (roomId) => S.data.housekeeping?.[roomId]?.status === 'dirty';
const roomById = (id) => S.data.rooms.find((r) => r.id === id) || { code: '?', name_tr: 'Silinmiş oda' };
const groupById = (id) => (S.data.groups || []).find((g) => g.id === id) || null;
const isWeekendDate = (iso) => (S.data.settings.weekendNights || [5, 6]).includes(dow(iso));

function render() {
  if (!S.view) return;
  if (S.tab === 'accounts') renderAccounts();
  else renderCalendar();
}

// ================= TAKVİM =================
function monthDays(year, month) {
  const n = new Date(year, month + 1, 0).getDate();
  const out = [];
  for (let i = 1; i <= n; i++) out.push(`${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`);
  return out;
}

function displayEnd(b) {
  if (b.status === 'checked_out' && b.stayEnd && b.stayEnd > b.checkIn && b.stayEnd < b.checkOut) return b.stayEnd;
  return b.checkOut;
}

function showOnCalendar(b) {
  return ['request', 'booked', 'in_house', 'checked_out'].includes(b.status) || (b.status === 'cancelled' && Number(b.cancelFee) > 0);
}

function renderCalendar() {
  const d = S.data;
  const today = d.today;
  S.days = monthDays(S.year, S.month);
  const days = S.days;
  const n = days.length;
  const monthStart = days[0];

  const arrivals = d.bookings.filter((b) => ['booked', 'request'].includes(b.status) && b.checkIn === today);
  const departures = d.bookings.filter((b) => b.status === 'in_house' && b.checkOut === today);
  const dirtyRooms = d.rooms.filter((r) => dirty(r.id));

  S.view.innerHTML = `
    ${d.sample ? `<div class="sample-banner"><span>Örnek verilerle çalışıyorsunuz. Gerçek otelinize geçmek için Patron → Ayarlar → her şeyi sıfırlayın ya da örnek kayıtları silin.</span></div>` : ''}
    <div class="today-strip">
      <div class="strip-card"><h4>Bugün gelenler · ${fmtDate(today)}</h4>
        ${arrivals.length ? arrivals.map((b) => `<div class="strip-item" data-open="${esc(b.id)}"><span>${esc(b.guestName)}</span><b>${esc(roomById(b.roomId).code)}</b></div>`).join('') : '<div class="small muted">Bugün girişi olan misafir yok.</div>'}
      </div>
      <div class="strip-card"><h4>Bugün gidenler</h4>
        ${departures.length ? departures.map((b) => `<div class="strip-item" data-open="${esc(b.id)}"><span>${esc(b.guestName)}</span><b>${esc(roomById(b.roomId).code)}</b></div>`).join('') : '<div class="small muted">Bugün çıkışı olan misafir yok.</div>'}
      </div>
      <div class="strip-card"><h4>Kirli odalar</h4>
        ${dirtyRooms.length ? `<div style="display:flex;flex-wrap:wrap;gap:6px">${dirtyRooms.map((r) => `<span class="tag warn">${esc(r.code)} · ${esc(r.name_tr)}</span>`).join('')}</div>` : '<div class="small muted">Kirli oda yok.</div>'}
      </div>
    </div>

    <div class="cal-toolbar">
      <button class="btn sm" type="button" id="cal-prev" aria-label="Önceki ay">‹</button>
      <div class="cal-month">${MONTHS[S.month]} ${S.year}</div>
      <button class="btn sm" type="button" id="cal-next" aria-label="Sonraki ay">›</button>
      <button class="btn sm" type="button" id="cal-today">Bugün</button>
      <div class="spacer" style="flex:1"></div>
      <button class="btn" type="button" id="new-group">+ Grup kaydı</button>
      <button class="btn primary" type="button" id="new-booking">+ Yeni kayıt</button>
    </div>

    <div class="cal-scroll">
      <div class="cal" id="cal" style="--days:${n}">
        <div class="cal-head" style="grid-template-columns:var(--roomcol) repeat(${n}, minmax(var(--dayw),1fr))">
          <div class="corner">Oda</div>
          ${days.map((dd) => `<div class="hcell ${isWeekendDate(dd) ? 'weekend' : ''} ${dd === today ? 'today' : ''}"><b>${Number(dd.slice(8, 10))}</b><span>${DAY_SHORT[dow(dd)]}</span></div>`).join('')}
        </div>
        ${d.rooms
          .map((r) => {
            const bars = barsForRoom(r.id, days);
            const lanes = Math.max(1, ...bars.map((x) => x.lane + 1));
            const h = lanes * 40 + 10;
            return `<div class="cal-room">
              <div class="cal-room-row" style="grid-template-columns:var(--roomcol) repeat(${n}, minmax(var(--dayw),1fr));min-height:${h}px">
                <div class="cal-room-label">
                  <b>${esc(r.code)} · ${esc(r.name_tr)}</b>
                  <small>${dirty(r.id) ? '<span style="color:var(--warn);font-weight:700">● Kirli</span>' : '<span style="color:var(--ok)">● Temiz</span>'} · ${r.capacity} kişi</small>
                </div>
                <div class="cal-cells" data-room="${esc(r.id)}" style="grid-column:2/-1;height:${h}px">
                  ${days.map((dd) => `<div class="cal-cell ${isWeekendDate(dd) ? 'weekend' : ''} ${dd === today ? 'today' : ''}" data-date="${dd}" data-room="${esc(r.id)}"></div>`).join('')}
                  ${bars.map((bar) => barHtml(bar, n, r)).join('')}
                </div>
              </div>
            </div>`;
          })
          .join('')}
      </div>
    </div>
    <div class="cal-legend">
      <span><i style="background:var(--brand)"></i>Rezerve</span>
      <span><i style="background:var(--surface);border:1.5px dashed var(--brand)"></i>İstek</span>
      <span><i style="background:var(--ok)"></i>Konaklıyor</span>
      <span><i style="background:var(--ink-3)"></i>Çıkış yaptı</span>
      <span><i style="background:var(--danger-bg);border:1px dashed var(--danger)"></i>İptal (bedelli)</span>
      <span class="muted">Misafir çubuğunu sürükleyerek başka güne ya da odaya taşıyın; boş güne tıklayarak kayıt açın.</span>
    </div>`;

  S.view.querySelector('#cal-prev').addEventListener('click', () => shiftMonth(-1));
  S.view.querySelector('#cal-next').addEventListener('click', () => shiftMonth(1));
  S.view.querySelector('#cal-today').addEventListener('click', () => {
    const [y, m] = todayISO().split('-').map(Number);
    S.year = y;
    S.month = m - 1;
    renderCalendar();
  });
  S.view.querySelector('#new-booking').addEventListener('click', () => openBookingForm(null));
  S.view.querySelector('#new-group').addEventListener('click', () => openGroupForm());
  S.view.querySelectorAll('[data-open]').forEach((row) => row.addEventListener('click', () => openBookingDetail(row.dataset.open)));

  S.view.querySelectorAll('.cal-cell').forEach((cell) =>
    cell.addEventListener('click', () => openBookingForm({ roomId: cell.dataset.room, checkIn: cell.dataset.date }))
  );
  S.view.querySelectorAll('.cal-bar').forEach((bar) => attachBar(bar));
}

function shiftMonth(delta) {
  S.month += delta;
  if (S.month < 0) {
    S.month = 11;
    S.year--;
  } else if (S.month > 11) {
    S.month = 0;
    S.year++;
  }
  renderCalendar();
}

function barsForRoom(roomId, days) {
  const n = days.length;
  const monthStart = days[0];
  const list = [];
  for (const b of S.data.bookings) {
    if (b.roomId !== roomId || !showOnCalendar(b)) continue;
    const startCol = Math.max(0, diffDays(monthStart, b.checkIn));
    const endCol = Math.min(n, diffDays(monthStart, displayEnd(b)));
    if (endCol <= startCol) continue;
    if (b.status === 'cancelled' && b.cancelFee <= 0) continue;
    list.push({ b, startCol, endCol, span: endCol - startCol });
  }
  list.sort((a, b) => a.startCol - b.startCol || b.span - a.span);
  const laneEnds = [];
  for (const bar of list) {
    let lane = laneEnds.findIndex((end) => end <= bar.startCol);
    if (lane < 0) {
      lane = laneEnds.length;
      laneEnds.push(0);
    }
    laneEnds[lane] = bar.endCol;
    bar.lane = lane;
  }
  return list;
}

function barHtml(bar, n, room) {
  const b = bar.b;
  const draggable = ['request', 'booked', 'in_house'].includes(b.status);
  const nights = diffDays(b.checkIn, displayEnd(b));
  const grp = b.groupId ? groupById(b.groupId) : null;
  const grpText = grp ? ` · Grup: ${grp.name} (${grp.ref})` : '';
  const title = `${b.guestName || 'İsimsiz'}${grpText} · ${room.code} · ${fmtDate(b.checkIn)} – ${fmtDate(b.checkOut)} · ${nights} gece · ${STATUS_LABEL[b.status]}`;
  return `<div class="cal-bar st-${b.status}${grp ? ' grp' : ''}" data-id="${esc(b.id)}" tabindex="0" role="button" aria-label="${esc(title)}" title="${esc(title)}"
    style="left:calc(${(bar.startCol / n) * 100}% + 2px);width:calc(${(bar.span / n) * 100}% - 4px);top:${4 + bar.lane * 40}px;${draggable ? '' : 'cursor:pointer'}">
    ${grp ? '<span class="gmark" aria-hidden="true">G</span>' : ''}<span class="who">${esc(b.guestName || 'İsimsiz')}${nights > 1 ? ` <em>· ${nights} gece</em>` : ''}</span>
  </div>`;
}

function attachBar(barEl) {
  const b = S.data.bookings.find((x) => x.id === barEl.dataset.id);
  if (!b) return;
  const draggable = ['request', 'booked', 'in_house'].includes(b.status);

  barEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openBookingDetail(b.id);
    }
  });

  if (!draggable) {
    barEl.addEventListener('click', (e) => {
      e.stopPropagation();
      openBookingDetail(b.id);
    });
    return;
  }

  barEl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    e.preventDefault();
    const cells = barEl.parentElement;
    const dayW = cells.clientWidth / S.days.length;
    const rowH = 46;
    const allRooms = S.data.rooms;
    const rowIdx = allRooms.findIndex((r) => r.id === cells.dataset.room);
    let startX = e.clientX;
    let startY = e.clientY;
    let moved = false;
    let dDay = 0;
    let dRoom = 0;
    barEl.setPointerCapture(e.pointerId);
    const hint = document.createElement('div');
    hint.className = 'cal-drag-hint';
    hint.style.display = 'none';
    document.body.appendChild(hint);

    dragCtx = { b, dayW };

    const onMove = (ev) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!moved && Math.hypot(dx, dy) < 6) return;
      if (!moved) {
        moved = true;
        barEl.classList.add('dragging');
        hint.style.display = 'block';
      }
      dDay = Math.round(dx / dayW);
      dRoom = Math.round(dy / rowH);
      const targetIdx = Math.max(0, Math.min(allRooms.length - 1, rowIdx + dRoom));
      dRoom = targetIdx - rowIdx;
      barEl.style.transform = `translate(${dDay * dayW}px, ${dRoom * rowH}px)`;
      const target = allRooms[targetIdx];
      const newIn = addDays(b.checkIn, dDay);
      const newOut = addDays(b.checkOut, dDay);
      let label = `${target.code} · ${fmtDate(newIn)} – ${fmtDate(newOut)}`;
      if (b.status === 'in_house' && dDay < 0) label += ' · (konaklayan misafir geriye alınamaz)';
      if (target && dirty(target.id) && target.id !== b.roomId) label += ' · kirli oda';
      hint.textContent = label;
      hint.style.left = ev.clientX + 14 + 'px';
      hint.style.top = ev.clientY + 14 + 'px';
    };

    const finish = async (ev) => {
      barEl.removeEventListener('pointermove', onMove);
      barEl.removeEventListener('pointerup', finish);
      barEl.removeEventListener('pointercancel', cancel);
      hint.remove();
      dragCtx = null;
      barEl.classList.remove('dragging');
      barEl.style.transform = '';
      if (!moved) {
        openBookingDetail(b.id);
        return;
      }
      if (ev.type === 'pointercancel') return;
      if (dDay === 0 && dRoom === 0) return;
      const targetIdx = Math.max(0, Math.min(allRooms.length - 1, rowIdx + dRoom));
      const target = allRooms[targetIdx];
      try {
        await api('PATCH', `/api/reception/bookings/${b.id}`, {
          roomId: target.id,
          checkIn: addDays(b.checkIn, dDay),
          checkOut: addDays(b.checkOut, dDay),
        });
        toast(`Taşındı: ${b.guestName} → ${target.code}, ${fmtDate(addDays(b.checkIn, dDay))} – ${fmtDate(addDays(b.checkOut, dDay))}`, 'ok');
      } catch (err) {
        toast(err.message, 'err');
      }
      await load();
    };
    const cancel = (ev) => finish(ev);

    barEl.addEventListener('pointermove', onMove);
    barEl.addEventListener('pointerup', finish);
    barEl.addEventListener('pointercancel', cancel);
  });
}

// ================= KAYIT PENCERESİ =================
async function openBookingDetail(id) {
  let f;
  try {
    f = await api('GET', `/api/reception/bookings/${id}/folio`);
  } catch (e) {
    return toast(e.message, 'err');
  }
  drawDetail(f);
}

function drawDetail(f) {
  const { booking: b, room, folio, housekeeping: hk, hotel } = f;
  const cur = hotel.currency || '₺';
  const isDirty = hk === 'dirty';
  const nights = diffDays(b.checkIn, b.status === 'checked_out' && b.stayEnd ? b.stayEnd : b.checkOut);
  const guests = `${b.adults} yetişkin${(b.children || []).length ? `, çocuk: ${b.children.map((a) => a + ' yaş').join(', ')}` : ''}`;
  const sourceLabel = b.source === 'site' ? 'Tanıtım sitesinden istek' : 'Resepsiyon';
  const grp = f.group || null;

  let actions = '';
  if (b.status === 'request') {
    actions = `<button class="btn primary" id="a-confirm">Onayla</button>
      <button class="btn" id="a-checkin" ${isDirty ? 'disabled' : ''}>Giriş yap</button>
      <button class="btn" id="a-edit">Düzenle</button>
      <button class="btn danger" id="a-cancel">İptal (bedelsiz)</button>
      <button class="btn ghost danger" id="a-delete">Sil</button>`;
  } else if (b.status === 'booked') {
    actions = `<button class="btn primary" id="a-checkin" ${isDirty ? 'disabled' : ''}>Giriş yap</button>
      <button class="btn" id="a-edit">Düzenle</button>
      <button class="btn danger" id="a-cancel">İptal et</button>
      <button class="btn ghost danger" id="a-delete" ${(b.payments || []).length || (b.extras || []).length ? 'disabled title="Ödeme ya da eklemesi olan kayıt silinmez, iptal edilir"' : ''}>Sil</button>`;
  } else if (b.status === 'in_house') {
    actions = `<button class="btn primary" id="a-checkout">Çıkış yap</button>
      <button class="btn" id="a-edit">Oda / çıkış tarihi değiştir</button>`;
  } else if (b.status === 'checked_out') {
    actions = `<span class="small muted">Çıkış ${fmtDate(b.stayEnd || b.checkOut)} tarihinde yapıldı. Oda ${isDirty ? 'kirli — kat görevlisi temizleyecek' : 'temiz'}.</span>`;
  } else if (b.status === 'cancelled') {
    actions = `<span class="small muted">İptal edildi${b.cancelFee ? ` — iptal bedeli ${fmtMoney(b.cancelFee, cur)}${b.cancelReason ? ` (${esc(b.cancelReason)})` : ''}` : ' — iptal bedeli yok'}.</span>`;
  }

  const m = openModal(`
    <div class="modal-head">
      <div>
        <h3 style="margin-bottom:2px">${esc(b.guestName || 'İsimsiz')}</h3>
        <div class="small muted">${esc(b.ref || b.id)} · <span class="tag ${STATUS_TAG[b.status]}">${esc(STATUS_LABEL[b.status])}</span> · ${esc(sourceLabel)}${grp ? ` · <span class="tag brand">Grup: ${esc(grp.name)}</span>` : ''}</div>
      </div>
      <button class="x-btn" data-close aria-label="Kapat">×</button>
    </div>

    <div class="folio-meta" style="grid-template-columns:1fr 1fr">
      <div><span class="muted">Oda</span><b>${esc(room.code)} · ${esc(room.name_tr)} ${isDirty ? '<span class="tag warn">Kirli</span>' : ''}</b></div>
      <div><span class="muted">Gece</span><b>${nights} gece</b></div>
      <div><span class="muted">Giriş</span><b>${fmtDate(b.checkIn)} ${esc(hotel.checkInTime || '')}</b></div>
      <div><span class="muted">Çıkış</span><b>${fmtDate(b.checkOut)} ${esc(hotel.checkOutTime || '')}</b></div>
      <div><span class="muted">Misafirler</span><b>${esc(guests)}</b></div>
      <div><span class="muted">Fiyat</span><b>${fmtMoney(b.rate?.basePrice ?? room.basePrice, cur)} kişi başı / gece</b></div>
      ${b.phone ? `<div><span class="muted">Telefon</span><b>${esc(b.phone)}</b></div>` : ''}
      ${b.email ? `<div><span class="muted">E-posta</span><b>${esc(b.email)}</b></div>` : ''}
    </div>
    ${b.note ? `<p class="small muted" style="margin-top:4px">Not: ${esc(b.note)}</p>` : ''}

    ${
      grp
        ? `<div class="card pad-sm" style="background:var(--surface-2)">
        <div class="small muted">Grup kaydı · tek hesap</div>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:2px"><b>${esc(grp.name)}</b> <span class="small muted">${esc(grp.ref)} · ${grp.roomCount} oda</span></div>
        <div class="small muted" style="margin-top:4px">Bu odanın konaklaması: <b>${fmtMoney(folio.accommodation + folio.cancelFee, cur)}</b>${folio.cancelFee ? ' (iptal bedeli)' : ''}. Eklemeler, ödemeler ve kalan borç grup hesabında tek dökümdedir.</div>
      </div>`
        : `<div class="card pad-sm" style="background:var(--surface-2);display:flex;gap:16px;flex-wrap:wrap;justify-content:space-between">
      <div><div class="small muted">Konaklama</div><b class="badge-num">${fmtMoney(folio.accommodation, cur)}</b>${folio.price.discount ? `<div class="small" style="color:var(--ok)">−%${Math.round((folio.price.discount / folio.price.subtotal) * 100)} indirim dahil</div>` : ''}</div>
      <div><div class="small muted">Eklemeler</div><b class="badge-num">${fmtMoney(folio.extrasTotal, cur)}</b></div>
      ${folio.cancelFee ? `<div><div class="small muted">İptal bedeli</div><b class="badge-num">${fmtMoney(folio.cancelFee, cur)}</b></div>` : ''}
      <div><div class="small muted">Genel toplam</div><b class="badge-num">${fmtMoney(folio.charges, cur)}</b></div>
      <div><div class="small muted">Alınan</div><b class="badge-num">${fmtMoney(folio.paid, cur)}</b></div>
      <div><div class="small muted">${folio.balance > 0.004 ? 'Kalan borç' : 'Durum'}</div><b class="badge-num" style="color:${folio.balance > 0.004 ? 'var(--brand)' : 'var(--ok)'}">${folio.balance > 0.004 ? fmtMoney(folio.balance, cur) : 'Ödendi'}</b></div>
    </div>`
    }
    ${isDirty && ['request', 'booked'].includes(b.status) ? '<p class="small" style="color:var(--warn);font-weight:600;margin-top:8px">Bu oda kirli. Giriş yapılmadan önce kat görevlisinin temizlemesi gerekir.</p>' : ''}

    <div class="modal-foot" style="justify-content:flex-start">
      <button class="btn ${grp ? 'primary' : ''}" id="a-folio">${grp ? 'Grup hesabı' : 'Misafir hesabı'}</button>
      ${actions}
    </div>`, { wide: false });

  const refresh = async () => {
    closeModal();
    await load();
  };

  m.querySelector('#a-folio').addEventListener('click', () => (grp ? openGroupFolio(grp.id) : openFolio(b.id)));
  m.querySelector('#a-confirm')?.addEventListener('click', async () => {
    try {
      await api('POST', `/api/reception/bookings/${b.id}/confirm`);
      toast('İstek onaylandı, kayıt rezerve edildi.', 'ok');
      await refresh();
    } catch (e) {
      toast(e.message, 'err');
    }
  });
  m.querySelector('#a-checkin')?.addEventListener('click', async () => {
    try {
      await api('POST', `/api/reception/bookings/${b.id}/checkin`);
      toast(`Giriş yapıldı: ${b.guestName} → ${room.code}`, 'ok');
      await refresh();
    } catch (e) {
      toast(e.message, 'err');
      if (e.code === 'ROOM_DIRTY') await refresh();
    }
  });
  m.querySelector('#a-checkout')?.addEventListener('click', () => {
    confirmModal({
      title: `Çıkış: ${b.guestName}`,
      text: `Oda ${room.code}.\nKalan borç: ${fmtMoney(Math.max(0, folio.balance), cur)}.\n\nÇıkış sonrası oda "kirli" olur; kat görevlisi temizleyene kadar yeni misafir yerleştirilemez.`,
      okLabel: 'Çıkışı yap',
      onOk: async () => {
        try {
          const res = await api('POST', `/api/reception/bookings/${b.id}/checkout`);
          toast(`Çıkış yapıldı. Oda kirli olarak işaretlendi.${Math.abs(res.folio.balance) > 0.004 ? ' Kalan: ' + fmtMoney(res.folio.balance, cur) : ''}`, 'ok');
          closeModal();
          await load();
        } catch (e) {
          toast(e.message, 'err');
        }
      },
    });
  });
  m.querySelector('#a-cancel')?.addEventListener('click', () => {
    const isBooking = b.status === 'booked';
    confirmModal({
      title: `İptal: ${b.guestName}`,
      text: isBooking
        ? `İptal kuralı: girişe ${hotel.cancelFreeDays} günden az kala yapılan iptallerde ${hotel.cancelFeeNights} gecelik ücret alınır.${grp ? ' Bu odanın iptal bedeli grup hesabına işlenir; grubun diğer odaları etkilenmez.' : ''}\n\nBu kaydı iptal etmek istediğinize emin misiniz? İptal bedeli kayıt iptal edilince hesaplanıp gösterilecek.`
        : 'Bu bir kayıt isteği; iptal edilirse iptal bedeli doğmaz.',
      okLabel: 'İptal et',
      danger: true,
      onOk: async () => {
        try {
          const res = await api('POST', `/api/reception/bookings/${b.id}/cancel`);
          toast(res.fee > 0 ? `İptal edildi. İptal bedeli: ${fmtMoney(res.fee, cur)}` : 'İptal edildi. İptal bedeli yok.', res.fee > 0 ? '' : 'ok');
          closeModal();
          await load();
        } catch (e) {
          toast(e.message, 'err');
        }
      },
    });
  });
  m.querySelector('#a-delete')?.addEventListener('click', () => {
    confirmModal({
      title: 'Kaydı sil',
      text: `${b.guestName} kaydı tamamen silinecek. Bu işlem geri alınamaz.`,
      okLabel: 'Sil',
      danger: true,
      onOk: async () => {
        try {
          await api('DELETE', `/api/reception/bookings/${b.id}`);
          toast('Kayıt silindi');
          closeModal();
          await load();
        } catch (e) {
          toast(e.message, 'err');
        }
      },
    });
  });
  m.querySelector('#a-edit')?.addEventListener('click', () => openBookingForm(b));
}

function parseAges(s) {
  return String(s || '')
    .split(/[,\s;]+/)
    .map((x) => x.trim())
    .filter((x) => x !== '')
    .map(Number)
    .filter((x) => Number.isFinite(x));
}

/** Yeni kayıt (booking === null) ya da mevcut kaydı düzenleme */
function openBookingForm(booking, prefill = null) {
  const d = S.data;
  const isEdit = !!booking;
  const today = d.today;
  const pre = prefill || {};
  const b = booking || {
    roomId: pre.roomId || (d.rooms.find((r) => !dirty(r.id)) || d.rooms[0])?.id,
    checkIn: pre.checkIn || today,
    checkOut: addDays(pre.checkIn || today, 1),
    adults: 2,
    children: [],
    guestName: '',
    phone: '',
    email: '',
    note: '',
    status: 'booked',
  };
  const inHouse = isEdit && b.status === 'in_house';
  const roomOptions = d.rooms
    .map((r) => `<option value="${esc(r.id)}" ${r.id === b.roomId ? 'selected' : ''}>${esc(r.code)} — ${esc(r.name_tr)} · ${r.capacity} kişi · ${fmtMoney(r.basePrice, d.settings.currency)}/kişi${dirty(r.id) ? ' · KİRLİ' : ''}</option>`)
    .join('');

  const m = openModal(`
    <div class="modal-head">
      <h3>${isEdit ? 'Kaydı düzenle' : 'Yeni kayıt'}</h3>
      <button class="x-btn" data-close aria-label="Kapat">×</button>
    </div>
    <form id="bk-form">
      <div class="field"><label for="bk-room">Oda</label><select id="bk-room" required>${roomOptions}</select></div>
      <div class="row">
        <div class="field"><label for="bk-in">Giriş (14.00 sonrası)</label><input type="date" id="bk-in" value="${b.checkIn}" ${inHouse ? 'disabled' : ''} required></div>
        <div class="field"><label for="bk-out">Çıkış (11.00 öncesi)</label><input type="date" id="bk-out" value="${b.checkOut}" required></div>
      </div>
      <div class="row">
        <div class="field"><label for="bk-ad">Yetişkin</label><input type="number" id="bk-ad" min="1" max="12" value="${b.adults}" required></div>
        <div class="field"><label for="bk-ch">Çocuk yaşları</label><input type="text" id="bk-ch" value="${esc((b.children || []).join(', '))}" placeholder="örn. 4, 8" inputmode="numeric"><span class="hint">6 yaş altı ücretsiz, 6–12 yaş yarı ücret</span></div>
      </div>
      <div class="row">
        <div class="field"><label for="bk-name">Ad soyad</label><input type="text" id="bk-name" value="${esc(b.guestName || '')}" required></div>
        <div class="field"><label for="bk-phone">Telefon</label><input type="tel" id="bk-phone" value="${esc(b.phone || '')}"></div>
      </div>
      <div class="row">
        <div class="field"><label for="bk-email">E-posta</label><input type="email" id="bk-email" value="${esc(b.email || '')}"></div>
        ${isEdit ? '' : `<div class="field"><label for="bk-status">Tür</label><select id="bk-status"><option value="booked">Rezerve (kesin kayıt)</option><option value="request">İstek (telefonla soran)</option></select></div>`}
      </div>
      <div class="field"><label for="bk-note">Not</label><textarea id="bk-note" maxlength="500">${esc(b.note || '')}</textarea></div>
      <div class="modal-foot">
        <button class="btn ghost" type="button" data-close>Vazgeç</button>
        <button class="btn primary" type="submit">${isEdit ? 'Değişiklikleri kaydet' : 'Kaydı oluştur'}</button>
      </div>
    </form>`);

  m.querySelector('#bk-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      roomId: m.querySelector('#bk-room').value,
      checkIn: m.querySelector('#bk-in').value,
      checkOut: m.querySelector('#bk-out').value,
      adults: Number(m.querySelector('#bk-ad').value) || 1,
      children: parseAges(m.querySelector('#bk-ch').value),
      guestName: m.querySelector('#bk-name').value.trim(),
      phone: m.querySelector('#bk-phone').value.trim(),
      email: m.querySelector('#bk-email').value.trim(),
      note: m.querySelector('#bk-note').value.trim(),
    };
    if (payload.guestName.length < 2) return toast('Misafir adını yazın.', 'err');
    if (!(payload.checkOut > payload.checkIn)) return toast('Çıkış tarihi girişten sonra olmalı.', 'err');
    if (payload.children.some((a) => a < 0 || a > 17)) return toast('Çocuk yaşı 0–17 olmalı.', 'err');
    try {
      if (isEdit) {
        await api('PATCH', `/api/reception/bookings/${b.id}`, payload);
        toast('Kayıt güncellendi', 'ok');
      } else {
        const status = m.querySelector('#bk-status')?.value === 'request' ? 'request' : 'booked';
        const res = await api('POST', '/api/reception/bookings', { ...payload, status });
        toast(`Kayıt oluşturuldu: ${res.booking.ref}`, 'ok');
      }
      closeModal();
      await load();
    } catch (err) {
      toast(err.message, 'err');
    }
  });
}

// ================= GRUP KAYDI =================
function openGroupForm() {
  const d = S.data;
  const today = d.today;
  const rooms = d.rooms;
  if (rooms.length < 2) return toast('Grup kaydı için en az iki oda gerekir.', 'err');
  const rows = [
    { roomId: rooms[0].id, checkIn: today, checkOut: addDays(today, 1), adults: 2, children: '' },
    { roomId: rooms[1].id, checkIn: today, checkOut: addDays(today, 1), adults: 2, children: '' },
  ];

  const m = openModal(
    `
    <div class="modal-head">
      <h3>Grup kaydı</h3>
      <button class="x-btn" data-close aria-label="Kapat">×</button>
    </div>
    <p class="small muted" style="margin-top:-6px">Birden fazla oda tek kayıtla tutulur; hesap, eklemeler ve ödemeler tek dökümdedir. Her oda için fiyat, çakışma, temizlik ve iptal kuralları aynen uygulanır.</p>
    <form id="grp-form">
      <div class="row">
        <div class="field" style="flex:2 1 200px"><label for="gr-name">Grup / sorumlu adı *</label><input type="text" id="gr-name" required maxlength="80"></div>
        <div class="field"><label for="gr-phone">Telefon</label><input type="tel" id="gr-phone"></div>
        <div class="field"><label for="gr-email">E-posta</label><input type="email" id="gr-email"></div>
      </div>
      <div class="field"><label for="gr-note">Not</label><input type="text" id="gr-note" maxlength="500"></div>
      <div class="label" style="margin:6px 0 4px">Odalar</div>
      <div id="gr-rows"></div>
      <button class="btn sm" type="button" id="gr-add">+ Oda ekle</button>
      <div class="modal-foot">
        <button class="btn ghost" type="button" data-close>Vazgeç</button>
        <button class="btn primary" type="submit">Grup kaydını oluştur</button>
      </div>
    </form>`,
    { wide: true }
  );

  const drawRows = () => {
    const box = m.querySelector('#gr-rows');
    box.innerHTML = rows
      .map(
        (it, i) => `<div class="grp-row" data-i="${i}">
      <div class="field"><label>Oda</label><select data-k="roomId">${rooms.map((r) => `<option value="${esc(r.id)}" ${r.id === it.roomId ? 'selected' : ''}>${esc(r.code)} — ${esc(r.name_tr)} · ${r.capacity} kişi${dirty(r.id) ? ' · kirli' : ''}</option>`).join('')}</select></div>
      <div class="field"><label>Giriş</label><input type="date" data-k="checkIn" value="${it.checkIn}"></div>
      <div class="field"><label>Çıkış</label><input type="date" data-k="checkOut" value="${it.checkOut}"></div>
      <div class="field"><label>Yetişkin</label><input type="number" data-k="adults" min="1" max="12" value="${it.adults}"></div>
      <div class="field"><label>Çocuk yaşları</label><input type="text" data-k="children" value="${esc(it.children)}" placeholder="4, 8"></div>
      <button class="btn ghost grp-del" type="button" data-del="${i}" title="Odayı çıkar" ${rows.length <= 2 ? 'disabled' : ''}>✕</button>
    </div>`
      )
      .join('');
    box.querySelectorAll('.grp-row').forEach((rowEl) => {
      const i = Number(rowEl.dataset.i);
      rowEl.querySelectorAll('[data-k]').forEach((inp) => {
        const ev = inp.tagName === 'SELECT' ? 'change' : 'input';
        inp.addEventListener(ev, () => {
          rows[i][inp.dataset.k] = inp.value;
        });
      });
    });
    box.querySelectorAll('[data-del]').forEach((b) =>
      b.addEventListener('click', () => {
        rows.splice(Number(b.dataset.del), 1);
        drawRows();
      })
    );
  };
  drawRows();
  m.querySelector('#gr-add').addEventListener('click', () => {
    if (rows.length >= 20) return toast('Bir grup kaydında en çok 20 oda olabilir.', 'err');
    const last = rows[rows.length - 1];
    const used = new Set(rows.map((r) => r.roomId));
    const nextRoom = rooms.find((r) => !used.has(r.id)) || rooms[0];
    rows.push({ roomId: nextRoom.id, checkIn: last.checkIn, checkOut: last.checkOut, adults: 2, children: '' });
    drawRows();
  });

  m.querySelector('#grp-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      name: m.querySelector('#gr-name').value.trim(),
      phone: m.querySelector('#gr-phone').value.trim(),
      email: m.querySelector('#gr-email').value.trim(),
      note: m.querySelector('#gr-note').value.trim(),
      rooms: rows.map((r) => ({ roomId: r.roomId, checkIn: r.checkIn, checkOut: r.checkOut, adults: Number(r.adults) || 1, children: parseAges(r.children) })),
    };
    if (payload.name.length < 2) return toast('Grup adını yazın.', 'err');
    if (payload.rooms.length < 2) return toast('Grup kaydı için en az iki oda seçin.', 'err');
    for (const r of payload.rooms) if (!(r.checkOut > r.checkIn)) return toast('Çıkış tarihi girişten sonra olmalı.', 'err');
    try {
      const res = await api('POST', '/api/reception/groups', payload);
      toast(`Grup kaydı oluşturuldu: ${res.group.ref} (${res.legs.length} oda)`, 'ok');
      closeModal();
      await load();
    } catch (err) {
      toast(err.message, 'err');
    }
  });
}

// ================= HESAPLAR =================
function renderAccounts() {
  const d = S.data;
  const q = S.q.toLocaleLowerCase('tr-TR');
  const rows = d.bookings
    .filter((b) => !q || (b.guestName || '').toLocaleLowerCase('tr-TR').includes(q) || (b.ref || '').toLowerCase().includes(q))
    .sort((a, b) => (a.checkIn < b.checkIn ? 1 : -1));

  S.view.innerHTML = `
    <div class="page-head">
      <h2>Misafir hesapları</h2>
      <div class="spacer"></div>
      <input type="text" id="acc-q" placeholder="İsim ya da referans ara" value="${esc(S.q)}" style="max-width:260px">
      <button class="btn primary" type="button" id="new-booking">+ Yeni kayıt</button>
    </div>
    <div class="card" style="padding:8px 14px">
      <div class="table-wrap">
        <table class="data">
          <thead><tr><th>Misafir</th><th>Referans</th><th>Oda</th><th>Giriş</th><th>Çıkış</th><th>Gece</th><th>Durum</th><th>Kaynak</th><th></th></tr></thead>
          <tbody>
            ${rows
              .map((b) => {
                const r = roomById(b.roomId);
                const end = b.status === 'checked_out' && b.stayEnd ? b.stayEnd : b.checkOut;
                const nights = Math.max(1, diffDays(b.checkIn, end));
                return `<tr>
                  <td><b>${esc(b.guestName || 'İsimsiz')}</b>${b.groupId ? ' <span class="tag brand">Grup</span>' : ''}</td>
                  <td class="small muted">${esc(b.ref || '')}</td>
                  <td>${esc(r.code)} · ${esc(r.name_tr)}</td>
                  <td>${fmtDate(b.checkIn)}</td>
                  <td>${fmtDate(b.checkOut)}</td>
                  <td class="num">${nights}</td>
                  <td><span class="tag ${STATUS_TAG[b.status]}">${esc(STATUS_LABEL[b.status])}</span></td>
                  <td class="small muted">${b.source === 'site' ? 'Site' : 'Resepsiyon'}</td>
                  <td><button class="btn sm" type="button" data-folio="${esc(b.id)}" data-group="${esc(b.groupId || '')}">${b.groupId ? 'Grup hesabı' : 'Hesap'}</button></td>
                </tr>`;
              })
              .join('')}
            ${rows.length ? '' : '<tr><td colspan="9" class="muted" style="padding:18px;text-align:center">Kayıt yok.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>`;

  S.view.querySelector('#new-booking').addEventListener('click', () => openBookingForm(null));
  S.view.querySelector('#acc-q').addEventListener('input', (e) => {
    S.q = e.target.value;
    renderAccounts();
    const inp = S.view.querySelector('#acc-q');
    inp.focus();
    inp.setSelectionRange(inp.value.length, inp.value.length);
  });
  S.view.querySelectorAll('[data-folio]').forEach((btn) =>
    btn.addEventListener('click', () => (btn.dataset.group ? openGroupFolio(btn.dataset.group) : openFolio(btn.dataset.folio)))
  );
}
