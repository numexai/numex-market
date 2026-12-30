// Konak — kat görevlisi: telefondan kullanılacak, büyük düğmeli oda temizlik ekranı
import { api, esc, fmtDate } from '../util.js';
import { core, toast } from '../core.js';

const S = { data: null, view: null, busy: null };

export async function mount(el) {
  S.view = el;
  core.reloader = () => load();
  await load();
}

async function load() {
  try {
    S.data = await api('GET', '/api/hk/state');
    core.setHotel({ hotelName: S.data.hotelName, color: S.data.color, logo: S.data.logo });
    render();
  } catch (e) {
    S.view.innerHTML = `<div class="card">${esc(e.message)}</div>`;
  }
}

const statusOf = (roomId) => (S.data.housekeeping?.[roomId]?.status === 'dirty' ? 'dirty' : 'clean');

function render() {
  if (!S.view) return;
  const d = S.data;
  const dirtyRooms = d.rooms.filter((r) => statusOf(r.id) === 'dirty');
  const cleanRooms = d.rooms.filter((r) => statusOf(r.id) === 'clean');

  S.view.innerHTML = `
    <div class="page-head">
      <h2>Odalar</h2>
      <div class="spacer"></div>
      <span class="muted small">${fmtDate(d.today)}</span>
    </div>

    <div class="hk-summary">
      <div class="hk-stat" style="border-color:color-mix(in srgb, var(--warn) 40%, #fff);background:var(--warn-bg)">
        <b style="color:var(--warn)">${dirtyRooms.length}</b><small>Temizlenecek oda</small>
      </div>
      <div class="hk-stat" style="border-color:color-mix(in srgb, var(--ok) 35%, #fff);background:var(--ok-bg)">
        <b style="color:var(--ok)">${cleanRooms.length}</b><small>Temiz oda</small>
      </div>
      <div class="hk-stat">
        <b>${d.rooms.length}</b><small>Toplam oda</small>
      </div>
    </div>

    <div class="hk-legend">
      <span><span class="tag warn">● Kirli</span> misafir çıktı, temizlenmeli</span>
      <span><span class="tag ok">● Temiz</span> yeni misafir yerleştirilebilir</span>
      <span class="muted">Temizlik bitince büyük düğmeye basın; resepsiyon anında görür.</span>
    </div>

    <div class="hk-grid">
      ${d.rooms
        .map((r) => {
          const st = statusOf(r.id);
          const info = d.info?.[r.id] || {};
          let guestLine = '';
          if (info.guest) guestLine = `Konaklıyor: ${esc(info.guest)}` + (info.checkOut ? ` · çıkış ${fmtDate(info.checkOut)}` : '');
          else if (info.arrivingToday) guestLine = `Bugün gelen: ${esc(info.arrivingToday)}`;
          else guestLine = 'Boş oda';
          const next = st === 'dirty' ? 'clean' : 'dirty';
          return `<div class="hk-card ${st}">
            <div class="code">${esc(r.code)}</div>
            <div class="rname">${esc(r.name_tr)} · ${esc(r.type_tr || '')}</div>
            <div class="guest">${guestLine}<br>${st === 'dirty' ? '<b style="color:var(--warn)">Kirli — temizlenecek</b>' : '<b style="color:var(--ok)">Temiz</b>'}</div>
            <button class="btn ${st === 'dirty' ? 'ok' : ''}" type="button" data-room="${esc(r.id)}" data-next="${next}" ${S.busy === r.id ? 'disabled' : ''}>
              ${st === 'dirty' ? 'Temizlendi ✓' : 'Kirli işaretle'}
            </button>
          </div>`;
        })
        .join('')}
    </div>`;

  S.view.querySelectorAll('[data-room]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      const id = btn.dataset.room;
      const next = btn.dataset.next;
      S.busy = id;
      try {
        await api('POST', `/api/hk/room/${id}`, { status: next });
        toast(next === 'clean' ? 'Oda temizlendi, resepsiyona haber gitti.' : 'Oda kirli işaretlendi.', 'ok');
      } catch (e) {
        toast(e.message, 'err');
      }
      S.busy = null;
      await load();
    })
  );
}
