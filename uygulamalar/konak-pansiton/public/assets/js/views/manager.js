// Konak — patron paneli: günlük doluluk, gelir, en çok kazandıran oda, Excel
import { api, esc, fmtDate, fmtMoney, addDays, dow, DAY_SHORT, MONTHS } from '../util.js';
import { core, toast } from '../core.js';

const S = { view: null, data: null, from: '', to: '', preset: 'today' };

export async function mount(el) {
  S.view = el;
  core.reloader = () => load();
  if (!S.from) S.preset = 'today';
  await load();
}

function presetRange(preset, today) {
  if (preset === 'week') {
    const shift = (dow(today) + 6) % 7; // Pazartesi → 0
    const from = addDays(today, -shift);
    return { from, to: addDays(from, 6) };
  }
  if (preset === 'month') {
    const y = Number(today.slice(0, 4));
    const m = Number(today.slice(5, 7));
    const last = new Date(y, m, 0).getDate();
    return { from: `${today.slice(0, 8)}01`, to: `${today.slice(0, 8)}${String(last).padStart(2, '0')}` };
  }
  return { from: today, to: today };
}

async function load() {
  try {
    let url = '/api/manager/overview';
    if (S.from && S.to) url += `?from=${S.from}&to=${S.to}`;
    const data = await api('GET', url);
    S.data = data;
    core.today = data.today;
    core.setHotel(data.settings);
    if (!S.from) {
      const r = presetRange(S.preset, data.today);
      S.from = r.from;
      S.to = r.to;
      if (S.preset !== 'today') {
        return load();
      }
    }
    render();
  } catch (e) {
    S.view.innerHTML = `<div class="card">${esc(e.message)}</div>`;
  }
}

function rangeLabel(from, to) {
  const y1 = from.slice(0, 4);
  const m1 = Number(from.slice(5, 7)) - 1;
  const y2 = to.slice(0, 4);
  const m2 = Number(to.slice(5, 7)) - 1;
  if (from === to) return fmtDate(from);
  if (y1 === y2 && m1 === m2) return `${Number(from.slice(8, 10))} – ${fmtDate(to).replace(/^0/, '')}`;
  return `${fmtDate(from)} – ${fmtDate(to)}`;
}

function render() {
  const d = S.data;
  if (!d) return;
  const rep = d.report;
  const cur = d.settings.currency || '₺';
  const t = rep.totals;
  const today = d.today;
  const isToday = S.from === today && S.to === today;
  const tRow = rep.days.find((x) => x.date === today);

  const kpi = (label, value, sub = '', cls = '') =>
    `<div class="kpi ${cls}"><small>${esc(label)}</small><b>${value}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;

  S.view.innerHTML = `
    ${d.sample ? `<div class="sample-banner"><span>Örnek verilerle çalışıyorsunuz — buradaki rakamlar örnek otelden gelir, sizin otelinizin değildir.</span></div>` : ''}
    <div class="page-head">
      <h2>Patron paneli</h2>
      <div class="spacer"></div>
      <div class="row" style="gap:6px;flex:none">
        <button class="btn sm ${S.preset === 'today' ? 'primary' : ''}" type="button" data-range="today">Bugün</button>
        <button class="btn sm ${S.preset === 'week' ? 'primary' : ''}" type="button" data-range="week">Bu hafta</button>
        <button class="btn sm ${S.preset === 'month' ? 'primary' : ''}" type="button" data-range="month">Bu ay</button>
      </div>
      <a class="btn sm" href="/api/manager/export.xls?from=${S.from}&to=${S.to}" download>Excel'e aktar</a>
    </div>

    <div class="card pad-sm" style="display:flex;gap:10px;align-items:end;flex-wrap:wrap;margin-bottom:14px">
      <div class="field" style="margin:0"><label for="m-from">Başlangıç</label><input type="date" id="m-from" value="${S.from}"></div>
      <div class="field" style="margin:0"><label for="m-to">Bitiş</label><input type="date" id="m-to" value="${S.to}"></div>
      <button class="btn sm" type="button" id="m-apply">Aralığı göster</button>
      <div class="spacer" style="flex:1"></div>
      <div class="small muted">Dönem: <b>${rangeLabel(S.from, S.to)}</b> (${rep.days.length} gün)</div>
    </div>

    <div class="kpis">
      ${kpi('Doluluk', '%' + t.occupancyPct.toLocaleString('tr-TR'), `${t.roomNights} / ${t.capacity} oda-gece`, 'kpi--hero')}
      ${kpi('Toplam gelir', fmtMoney(t.revenue, cur), 'konaklama + ekstralar' + (t.cancellation ? ' + iptal bedeli' : ''))}
      ${kpi('Tahsilat', fmtMoney(t.payments, cur), 'dönem içinde alınan ödemeler')}
      ${kpi('Kalan borç', fmtMoney(t.outstanding, cur), 'açık hesapların toplamı')}
      ${kpi('Şu an konaklayan', String(d.counts.inHouse), `${d.dirty} kirli oda · ${d.counts.requests} kayıt isteği`)}
      ${kpi('Bugün gelen / giden', `${d.counts.arrivingToday} / ${d.counts.departingToday}`, 'bugün girişi / çıkışı beklenen')}
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="sec-head"><h3>Günlük özet</h3><span class="small muted">Gelir, dolu gecelerin tahakkukudur; iptal edilen kayıtlar gelire yazılmaz.</span></div>
        <div class="table-wrap">
          <table class="data">
            <thead><tr>
              <th>Tarih</th><th>Gün</th><th class="num">Dolu oda</th><th>Doluluk</th>
              <th class="num">Konaklama</th><th class="num">Ekstra</th><th class="num">İptal</th><th class="num">Gelir</th><th class="num">Tahsilat</th><th class="num">Giriş</th><th class="num">Çıkış</th>
            </tr></thead>
            <tbody>
              ${rep.days
                .map(
                  (day) => `<tr${day.date === today ? ' style="background:var(--brand-soft)"' : ''}>
                  <td>${fmtDate(day.date)}</td>
                  <td>${DAY_SHORT[day.dow]}</td>
                  <td class="num">${day.occupied} / ${day.roomsTotal}</td>
                  <td><span class="bar-bg"><span class="bar-fill" style="width:${Math.min(100, day.occupancyPct)}%"></span></span>${day.occupancyPct.toLocaleString('tr-TR')}%</td>
                  <td class="num">${fmtMoney(day.accommodation, cur)}</td>
                  <td class="num">${day.extras ? fmtMoney(day.extras, cur) : '—'}</td>
                  <td class="num">${day.cancellation ? fmtMoney(day.cancellation, cur) : '—'}</td>
                  <td class="num"><b>${fmtMoney(day.revenue, cur)}</b></td>
                  <td class="num">${day.payments ? fmtMoney(day.payments, cur) : '—'}</td>
                  <td class="num">${day.arrivals || '—'}</td>
                  <td class="num">${day.departures || '—'}</td>
                </tr>`
                )
                .join('')}
              <tr class="total">
                <td colspan="2">TOPLAM</td>
                <td class="num">${t.roomNights} / ${t.capacity}</td>
                <td>${t.occupancyPct.toLocaleString('tr-TR')}%</td>
                <td class="num">${fmtMoney(t.accommodation, cur)}</td>
                <td class="num">${fmtMoney(t.extras, cur)}</td>
                <td class="num">${t.cancellation ? fmtMoney(t.cancellation, cur) : '—'}</td>
                <td class="num">${fmtMoney(t.revenue, cur)}</td>
                <td class="num">${fmtMoney(t.payments, cur)}</td>
                <td class="num">${t.arrivals}</td>
                <td class="num">${t.departures}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="stack">
        <div class="kpi win">
          <small>En çok kazandıran oda · ${esc(rangeLabel(S.from, S.to))}</small>
          ${rep.best && rep.best.total > 0
            ? `<b>${esc(rep.best.code)} · ${esc(rep.best.name)}</b>
               <span>${fmtMoney(rep.best.total, cur)} · ${rep.best.nights} oda-gece${rep.best.extras ? ` · ekstra ${fmtMoney(rep.best.extras, cur)}` : ''}</span>`
            : `<b>—</b><span>Bu dönemde gelir kaydı yok.</span>`}
        </div>
        <div class="card">
          <div class="sec-head"><h3>Oda gelirleri</h3></div>
          ${rep.rooms
            .map((r, i) => {
              const max = Math.max(1, rep.rooms[0]?.total || 1);
              return `<div class="rank">
                <span class="n">${i + 1}</span>
                <div class="rank-name"><b>${esc(r.code)} · ${esc(r.name)}</b>
                  <div><span class="bar-bg" style="width:100%;max-width:180px"><span class="bar-fill" style="width:${(r.total / max) * 100}%"></span></span>${r.nights} oda-gece</div></div>
                <b>${fmtMoney(r.total, cur)}</b>
              </div>`;
            })
            .join('')}
          ${rep.rooms.every((r) => r.total === 0) ? '<div class="small muted">Bu dönemde oda geliri yok.</div>' : ''}
        </div>
        <div class="card pad-sm small muted">
          <b style="color:var(--ink)">Rakamlar nasıl hesaplanır?</b><br>
          Doluluk: dolu oda-gece / toplam oda-gece. Gelir: dolu gecelerin konaklama bedeli (indirim düşülmüş, hafta sonu zammı eklenmiş), eklemeler ve iptal bedelleri. Tahsilat: dönem içinde alınan ödemeler. Kalan borç: açık hesapların (rezerve, konaklayan, çıkış yapmış) toplam bakiyesi.
        </div>
      </div>
    </div>`;

  S.view.querySelectorAll('[data-range]').forEach((b) =>
    b.addEventListener('click', () => {
      S.preset = b.dataset.range;
      const r = presetRange(S.preset, today);
      S.from = r.from;
      S.to = r.to;
      load();
    })
  );
  S.view.querySelector('#m-apply').addEventListener('click', () => {
    const from = S.view.querySelector('#m-from').value;
    const to = S.view.querySelector('#m-to').value;
    if (!from || !to || to < from) return toast('Geçerli bir tarih aralığı seçin.', 'err');
    S.preset = 'custom';
    S.from = from;
    S.to = to;
    load();
  });
}
