// Konak — otelin tanıtım sitesi (Türkçe / English)
import { api, esc, fmtDate, fmtMoney, addDays, todayISO, applyBrand, toast, DAY_SHORT, diffDays, nightsList, dow } from './util.js';

const T = {
  tr: {
    nav_rooms: 'Odalar',
    nav_book: 'Kayıt isteği',
    nav_info: 'Kurallar',
    hero_eyebrow: 'Taş konak pansiyonu',
    search_title: 'Boş oda ara',
    search_checkin: 'Giriş',
    search_checkout: 'Çıkış',
    search_adults: 'Yetişkin',
    search_children: 'Çocuk yaşları',
    search_children_hint: 'virgülle: 4, 8',
    search_btn: 'Boş oda ara',
    search_none: 'Bu tarihlerde boş oda yok. Tarihleri değiştirip yeniden deneyin.',
    search_results: 'Seçtiğiniz tarihler için odalar',
    available: 'Müsait',
    full: 'Dolu',
    small: 'Kapasite yetersiz',
    total_for: 'toplam',
    avg_night: 'gecelik ortalama',
    discount_incl: 'uzun konaklama indirimi dahil',
    request_btn: 'İstek gönder',
    rooms_eyebrow: 'Odalar',
    rooms_title: 'Konakta bir oda',
    rooms_title_en: 'A room at the mansion',
    per_person: 'kişi başı / gece',
    persons: 'kişi',
    select_btn: 'Bu odayı iste',
    rules_title: 'Konak kuralları',
    rules: 'Kurallar',
    rule_checkin: 'Giriş saati',
    rule_checkout: 'Çıkış saati',
    rule_weekend: 'Cuma ve cumartesi geceleri %{p} zamlıdır.',
    rule_child: '{a} yaşından küçük çocuk ücretsiz, {a}–{b} yaş arası yarı ücrettir.',
    rule_long: '{n} gece ve üstü konaklamada %{p} indirim uygulanır.',
    rule_cancel: 'Girişe {d} günden az kala yapılan iptallerde {n} gecelik ücret alınır.',
    book_eyebrow: 'Rezervasyon',
    book_title: 'Kayıt isteği',
    book_text: 'Formu doldurun; resepsiyon uygunluğu kontrol edip size dönsün. Talebiniz kesin rezervasyon değildir, onaylandığında bilgilendirilirsiniz.',
    f_room: 'Oda',
    f_checkin: 'Giriş tarihi',
    f_checkout: 'Çıkış tarihi',
    f_adults: 'Yetişkin',
    f_children: 'Çocuk yaşları',
    f_name: 'Ad soyad',
    f_phone: 'Telefon',
    f_email: 'E-posta',
    f_note: 'Notunuz',
    f_submit: 'İsteği gönder',
    f_need_name: 'Ad soyad ve bir iletişim bilgisi gerekli.',
    f_need_contact: 'Telefon ya da e-posta gerekli.',
    f_bad_dates: 'Çıkış tarihi girişten sonra olmalı.',
    success_title: 'İsteğiniz bize ulaştı',
    success_text: 'Resepsiyon en kısa sürede size dönecek. Referans numaranız:',
    success_again: 'Yeni istek gönder',
    summary_nights: 'gece',
    child_free: 'ücretsiz',
    child_half: 'yarı ücret',
    child_full: 'tam ücret',
    nights_word: 'gece',
    night_word: 'gece',
    not_setup: 'Bu otel sayfası henüz yayına hazırlanmamış.',
    not_setup_sub: 'Otel sahibi Konak kurulumunu tamamladığında bu sayfa burada olacak.',
    foot_managed: 'Bu sayfa Konak ile yayınlanır.',
  },
  en: {
    nav_rooms: 'Rooms',
    nav_book: 'Booking request',
    nav_info: 'House rules',
    hero_eyebrow: 'A stone mansion guesthouse',
    search_title: 'Check availability',
    search_checkin: 'Check-in',
    search_checkout: 'Check-out',
    search_adults: 'Adults',
    search_children: "Children's ages",
    search_children_hint: 'comma separated: 4, 8',
    search_btn: 'Search rooms',
    search_none: 'No rooms available for these dates. Try different dates.',
    search_results: 'Rooms for your dates',
    available: 'Available',
    full: 'Fully booked',
    small: 'Not enough space',
    total_for: 'total',
    avg_night: 'average per night',
    discount_incl: 'long-stay discount included',
    request_btn: 'Send request',
    rooms_eyebrow: 'Rooms',
    rooms_title: 'A room at the mansion',
    per_person: 'per person / night',
    persons: 'guests',
    select_btn: 'Request this room',
    rules_title: 'House rules',
    rule_checkin: 'Check-in time',
    rule_checkout: 'Check-out time',
    rule_weekend: 'Friday and Saturday nights are {p}% higher.',
    rule_child: 'Children under {a} stay free; ages {a}–{b} are half price.',
    rule_long: 'Stays of {n} nights or more receive a {p}% discount.',
    rule_cancel: 'Cancellations less than {d} days before check-in are charged {n} night(s).',
    book_eyebrow: 'Reservation',
    book_title: 'Booking request',
    book_text: 'Fill in the form and our reception will check availability and get back to you. A request is not a confirmed reservation until we confirm it.',
    f_room: 'Room',
    f_checkin: 'Check-in date',
    f_checkout: 'Check-out date',
    f_adults: 'Adults',
    f_children: "Children's ages",
    f_name: 'Full name',
    f_phone: 'Phone',
    f_email: 'E-mail',
    f_note: 'Your note',
    f_submit: 'Send request',
    f_need_name: 'Name and a contact detail are required.',
    f_need_contact: 'Phone or e-mail is required.',
    f_bad_dates: 'Check-out must be after check-in.',
    success_title: 'Your request has reached us',
    success_text: 'Reception will get back to you shortly. Your reference number:',
    success_again: 'Send another request',
    summary_nights: 'nights',
    child_free: 'free',
    child_half: 'half price',
    child_full: 'full price',
    nights_word: 'nights',
    night_word: 'night',
    not_setup: 'This hotel page is not ready yet.',
    not_setup_sub: 'Once the owner finishes the Konak setup, this page will appear here.',
    foot_managed: 'This page is published with Konak.',
  },
};

const state = { lang: localStorage.getItem('konak_lang') || 'tr', site: null, avail: null, search: { checkIn: '', checkOut: '', adults: 2, children: '' } };
const t = (k, vars) => {
  let s = (T[state.lang] && T[state.lang][k]) || T.tr[k] || k;
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.replaceAll(`{${a}}`, b);
  return s;
};
const nm = (r) => (state.lang === 'en' ? r.name_en || r.name_tr : r.name_tr);
const tp = (r) => (state.lang === 'en' ? r.type_en || r.type_tr : r.type_tr);
const desc = (r) => (state.lang === 'en' ? r.description_en || r.description_tr : r.description_tr);
const feats = (r) => (state.lang === 'en' ? r.features_en?.length ? r.features_en : r.features_tr : r.features_tr) || [];
const beds = (r) => (state.lang === 'en' ? r.beds_en || r.beds_tr : r.beds_tr) || '';

const app = document.getElementById('app');

function renderShell() {
  const s = state.site;
  const h = s.hotel;
  document.documentElement.lang = state.lang;
  document.title = `${h.hotelName} — ${state.lang === 'en' ? 'Rooms & booking' : 'Odalar ve rezervasyon'}`;
  applyBrand(document.documentElement, h.color);

  const today = todayISO();
  const defIn = state.search.checkIn || addDays(today, 1);
  const defOut = state.search.checkOut || addDays(today, 3);
  state.search.checkIn = defIn;
  state.search.checkOut = defOut;

  const heroImg = '/foto/hero.png';
  const tagline = state.lang === 'en' ? h.tagline_en || h.tagline_tr : h.tagline_tr;
  const description = state.lang === 'en' ? h.description_en || h.description_tr : h.description_tr;

  app.innerHTML = `
  <header class="site-head">
    <div class="site-head-in">
      <a class="brand" href="#top">${h.logo ? `<img src="${esc(h.logo)}" alt="">` : `<span class="mono">${esc((h.hotelName || 'K')[0])}</span>`}<span>${esc(h.hotelName)}</span></a>
      <nav>
        <a href="#odalar">${t('nav_rooms')}</a>
        <a href="#rezervasyon">${t('nav_book')}</a>
        <a href="#kurallar">${t('nav_info')}</a>
      </nav>
      <div class="lang-sw" role="group" aria-label="Dil">
        <button type="button" data-lang="tr" class="${state.lang === 'tr' ? 'on' : ''}">TR</button>
        <button type="button" data-lang="en" class="${state.lang === 'en' ? 'on' : ''}">EN</button>
      </div>
    </div>
  </header>

  <section class="hero" id="top">
    <img class="bg" src="${heroImg}" alt="${esc(h.hotelName)}">
    <div class="hero-in">
      <div class="eyebrow" style="color:#fff">${t('hero_eyebrow')}</div>
      <h1>${esc(h.hotelName)}</h1>
      <p>${esc(tagline)}</p>
      ${description ? `<p class="small" style="max-width:52ch">${esc(description)}</p>` : ''}
    </div>
  </section>

  <div class="wrap search-card">
    <form class="card search-form" id="search-form">
      <div class="field"><label for="s-in">${t('search_checkin')}</label><input type="date" id="s-in" name="checkIn" value="${state.search.checkIn}" min="${today}" required></div>
      <div class="field"><label for="s-out">${t('search_checkout')}</label><input type="date" id="s-out" name="checkOut" value="${state.search.checkOut}" min="${addDays(today, 1)}" required></div>
      <div class="field"><label for="s-ad">${t('search_adults')}</label><select id="s-ad" name="adults">${[1, 2, 3, 4].map((n) => `<option value="${n}" ${n === Number(state.search.adults) ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="field"><label for="s-ch">${t('search_children')}</label><input type="text" id="s-ch" name="children" value="${esc(state.search.children)}" placeholder="${t('search_children_hint')}" inputmode="numeric"></div>
      <button class="btn primary lg" type="submit">${t('search_btn')}</button>
    </form>
    <div id="results" aria-live="polite"></div>
  </div>

  <section class="section" id="odalar">
    <div class="wrap">
      <div class="section-head">
        <div class="eyebrow">${t('rooms_eyebrow')}</div>
        <h2>${t('rooms_title')}</h2>
        <p>${state.lang === 'en' ? `${s.rooms.length} rooms · check-in ${h.checkInTime} · check-out ${h.checkOutTime}` : `${s.rooms.length} oda · giriş ${h.checkInTime} · çıkış ${h.checkOutTime}`}</p>
      </div>
      <div class="rooms-grid">
        ${s.rooms.map(roomCard).join('')}
      </div>
    </div>
  </section>

  <section class="section" id="rezervasyon">
    <div class="wrap">
      <div class="book-grid">
        <div class="card">
          <div class="eyebrow">${t('book_eyebrow')}</div>
          <h2 style="margin-bottom:6px">${t('book_title')}</h2>
          <p class="muted small">${t('book_text')}</p>
          <form id="book-form">
            <div class="field">
              <label for="b-room">${t('f_room')}</label>
              <select id="b-room" name="roomId" required>
                ${s.rooms.map((r) => `<option value="${esc(r.id)}">${esc(r.code)} — ${esc(nm(r))} · ${esc(tp(r))} (${t('per_person')}: ${fmtMoney(r.basePrice, h.currency)})</option>`).join('')}
              </select>
            </div>
            <div class="row">
              <div class="field"><label for="b-in">${t('f_checkin')}</label><input type="date" id="b-in" name="checkIn" value="${state.search.checkIn}" min="${today}" required></div>
              <div class="field"><label for="b-out">${t('f_checkout')}</label><input type="date" id="b-out" name="checkOut" value="${state.search.checkOut}" min="${addDays(today, 1)}" required></div>
            </div>
            <div class="row">
              <div class="field"><label for="b-ad">${t('f_adults')}</label><select id="b-ad" name="adults">${[1, 2, 3, 4].map((n) => `<option value="${n}" ${n === Number(state.search.adults) ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
              <div class="field"><label for="b-ch">${t('f_children')}</label><input type="text" id="b-ch" name="children" value="${esc(state.search.children)}" placeholder="${t('search_children_hint')}" inputmode="numeric"></div>
            </div>
            <div class="row">
              <div class="field"><label for="b-name">${t('f_name')}</label><input type="text" id="b-name" name="guestName" autocomplete="name" required></div>
              <div class="field"><label for="b-phone">${t('f_phone')}</label><input type="tel" id="b-phone" name="phone" autocomplete="tel"></div>
            </div>
            <div class="field"><label for="b-email">${t('f_email')}</label><input type="email" id="b-email" name="email" autocomplete="email"></div>
            <div class="field"><label for="b-note">${t('f_note')}</label><textarea id="b-note" name="note" maxlength="500"></textarea></div>
            <button class="btn primary lg" type="submit">${t('f_submit')}</button>
          </form>
          <div id="book-result" hidden></div>
        </div>
        <aside class="card" id="kurallar">
          <h3>${t('rules_title')}</h3>
          <ul class="stack" style="list-style:none;padding:0;margin:0;gap:8px;font-size:14.5px">
            <li><span class="tag ok">${t('rule_checkin')}</span> <b>${esc(h.checkInTime)}</b></li>
            <li><span class="tag warn">${t('rule_checkout')}</span> <b>${esc(h.checkOutTime)}</b></li>
            <li>${esc(t('rule_weekend', { p: h.weekendUplift }))}</li>
            <li>${esc(t('rule_child', { a: h.childFreeUnder, b: h.childHalfUntil }))}</li>
            <li>${esc(t('rule_long', { n: h.longStayNights, p: h.longStayDiscount }))}</li>
            <li>${esc(t('rule_cancel', { d: h.cancelFreeDays, n: h.cancelFeeNights }))}</li>
            <li class="muted small">${t('per_person')}: ${state.lang === 'en' ? 'rates are per person per night.' : 'fiyatlar kişi başı geceliktir.'}</li>
          </ul>
          <hr style="border:none;border-top:1px solid var(--line);margin:14px 0">
          <div class="small muted">
            ${h.address ? `<div>${esc(h.address)}</div>` : ''}
            ${h.phone ? `<div><a href="tel:${esc(h.phone)}">${esc(h.phone)}</a></div>` : ''}
            ${h.email ? `<div><a href="mailto:${esc(h.email)}">${esc(h.email)}</a></div>` : ''}
          </div>
        </aside>
      </div>
    </div>
  </section>

  <footer class="site-foot">
    <div class="wrap">
      <div><b>${esc(h.hotelName)}</b>${h.address ? ` · ${esc(h.address)}` : ''}</div>
      <div>${t('foot_managed')}${s.sample ? ' · ' + (state.lang === 'en' ? 'sample data' : 'örnek veri') : ''}</div>
    </div>
  </footer>`;

  bind();
  if (state.avail) renderResults();
}

function roomCard(r) {
  const s = state.site;
  const ph = r.photos?.[0] || '/foto/hero.png';
  return `<article class="room-card">
    <div class="ph"><img src="${esc(ph)}" alt="${esc(nm(r))}" loading="lazy"><span class="tag">${r.capacity} ${t('persons')}</span></div>
    <div class="body">
      <div class="type">${esc(tp(r))} · ${esc(r.code)}</div>
      <h3>${esc(nm(r))}</h3>
      <p class="desc">${esc(desc(r))}</p>
      ${beds(r) ? `<p class="small muted">🛏 ${esc(beds(r))}</p>` : ''}
      <ul>${feats(r).map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
      <div class="foot">
        <div class="price"><b>${fmtMoney(r.basePrice, s.hotel.currency)}</b><small>${t('per_person')}</small></div>
        <button class="btn primary sm" type="button" data-pick-room="${esc(r.id)}">${t('select_btn')}</button>
      </div>
    </div>
  </article>`;
}

function bind() {
  document.querySelectorAll('.lang-sw button').forEach((b) =>
    b.addEventListener('click', () => {
      state.lang = b.dataset.lang;
      localStorage.setItem('konak_lang', state.lang);
      renderShell();
    })
  );

  document.getElementById('search-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const checkIn = f.get('checkIn');
    const checkOut = f.get('checkOut');
    if (!(checkOut > checkIn)) return toast(t('f_bad_dates'), 'err');
    state.search = { checkIn, checkOut, adults: Number(f.get('adults')), children: String(f.get('children') || '').trim() };
    const res = document.getElementById('results');
    res.innerHTML = `<div class="card result-note">…</div>`;
    try {
      const data = await api('GET', `/api/public/availability?checkIn=${checkIn}&checkOut=${checkOut}&adults=${state.search.adults}&children=${encodeURIComponent(state.search.children)}`);
      state.avail = data;
      renderResults();
      // rezervasyon formunu da eşitle
      const bi = document.getElementById('b-in');
      if (bi) {
        bi.value = checkIn;
        document.getElementById('b-out').value = checkOut;
        document.getElementById('b-ad').value = String(state.search.adults);
        document.getElementById('b-ch').value = state.search.children;
      }
    } catch (err) {
      toast(err.message, 'err');
      res.innerHTML = '';
    }
  });

  document.querySelectorAll('[data-pick-room]').forEach((b) =>
    b.addEventListener('click', () => {
      const sel = document.getElementById('b-room');
      if (sel) sel.value = b.dataset.pickRoom;
      document.getElementById('rezervasyon').scrollIntoView({ behavior: 'smooth' });
      const nameInp = document.getElementById('b-name');
      if (nameInp) setTimeout(() => nameInp.focus({ preventScroll: true }), 400);
    })
  );

  document.getElementById('book-form').addEventListener('submit', submitBooking);
}

function renderResults() {
  const a = state.avail;
  const box = document.getElementById('results');
  if (!box || !a) return;
  const s = state.site;
  const cur = s.hotel.currency;
  const availCount = a.items.filter((i) => i.available).length;
  const area = (state.lang === 'en' ? 'are' : '') + '';
  let html = `<div class="result-note">${t('search_results')} · ${fmtDate(a.checkIn)} – ${fmtDate(a.checkOut)} · ${a.nights} ${a.nights === 1 ? t('night_word') : t('nights_word')}</div>`;
  if (!availCount) html += `<div class="card" style="margin-bottom:10px">${t('search_none')}</div>`;
  for (const it of a.items) {
    const r = it.room;
    const ph = r.photos?.[0] || '/foto/hero.png';
    if (it.available) {
      html += `<div class="result-item">
        <img src="${esc(ph)}" alt="">
        <div class="ri-body"><b>${esc(r.code)} — ${esc(nm(r))}</b><div class="small muted">${esc(tp(r))} · ${r.capacity} ${t('persons')}</div>
        ${it.price.longStay ? `<div class="small" style="color:var(--ok)">${t('discount_incl')}</div>` : ''}</div>
        <div class="ri-price"><span class="tag ok">${t('available')}</span><b>${fmtMoney(it.price.total, cur)}</b><div class="small muted">${a.nights} ${t('nights_word')} ${t('total_for')} · ${t('avg_night')} ${fmtMoney(it.price.perNightAvg, cur)}</div></div>
        <button class="btn primary sm" type="button" data-req="${esc(r.id)}">${t('request_btn')}</button>
      </div>`;
    } else {
      html += `<div class="result-item no">
        <img src="${esc(ph)}" alt="">
        <div class="ri-body"><b>${esc(r.code)} — ${esc(nm(r))}</b><div class="small muted">${esc(tp(r))} · ${r.capacity} ${t('persons')}</div></div>
        <div class="ri-price"><span class="tag danger">${it.reason === 'capacity' ? t('small') : t('full')}</span></div>
      </div>`;
    }
  }
  box.innerHTML = html;
  box.querySelectorAll('[data-req]').forEach((b) =>
    b.addEventListener('click', () => {
      const sel = document.getElementById('b-room');
      if (sel) sel.value = b.dataset.req;
      document.getElementById('rezervasyon').scrollIntoView({ behavior: 'smooth' });
      const nameInp = document.getElementById('b-name');
      if (nameInp) setTimeout(() => nameInp.focus({ preventScroll: true }), 400);
    })
  );
}

function parseAges(s) {
  return String(s || '')
    .split(/[,\s;]+/)
    .map((x) => x.trim())
    .filter((x) => x !== '')
    .map((x) => Number(x))
    .filter((x) => Number.isFinite(x));
}

async function submitBooking(e) {
  e.preventDefault();
  const f = new FormData(e.target);
  const payload = {
    roomId: f.get('roomId'),
    checkIn: f.get('checkIn'),
    checkOut: f.get('checkOut'),
    adults: Number(f.get('adults')),
    children: parseAges(f.get('children')),
    guestName: String(f.get('guestName') || '').trim(),
    phone: String(f.get('phone') || '').trim(),
    email: String(f.get('email') || '').trim(),
    note: String(f.get('note') || '').trim(),
  };
  if (payload.guestName.length < 2) return toast(t('f_need_name'), 'err');
  if (!payload.phone && !payload.email) return toast(t('f_need_contact'), 'err');
  if (!(payload.checkOut > payload.checkIn)) return toast(t('f_bad_dates'), 'err');
  if (payload.children.some((a) => a < 0 || a > 17)) return toast(state.lang === 'en' ? "Children's ages must be 0–17." : 'Çocuk yaşı 0–17 olmalı.', 'err');
  const btn = e.target.querySelector('button[type=submit]');
  btn.disabled = true;
  try {
    const res = await api('POST', '/api/public/request', payload);
    const form = document.getElementById('book-form');
    const out = document.getElementById('book-result');
    form.hidden = true;
    out.hidden = false;
    out.innerHTML = `<div class="success-box">
      <div style="font-size:40px">✓</div>
      <h3>${t('success_title')}</h3>
      <p class="muted">${t('success_text')}</p>
      <span class="ref">${esc(res.ref)}</span>
      <p class="small muted">${fmtDate(payload.checkIn)} – ${fmtDate(payload.checkOut)}</p>
      <button class="btn" type="button" id="again">${t('success_again')}</button>
    </div>`;
    document.getElementById('again').addEventListener('click', () => {
      out.hidden = true;
      form.hidden = false;
      form.reset();
      document.getElementById('b-in').value = state.search.checkIn;
      document.getElementById('b-out').value = state.search.checkOut;
    });
  } catch (err) {
    toast(err.message, 'err');
  } finally {
    btn.disabled = false;
  }
}

async function init() {
  try {
    const site = await api('GET', '/api/public/site');
    if (!site.setupCompleted || !site.hotel.siteEnabled) {
      app.innerHTML = `<div class="login-screen"><div class="login-box card" style="text-align:center;max-width:520px">
        <div class="mono" style="width:56px;height:56px;border-radius:16px;background:var(--brand);color:#fff;display:grid;place-items:center;font-family:var(--serif);font-size:26px;margin:0 auto 14px">K</div>
        <h2>${esc(site.hotel?.hotelName || 'Konak')}</h2>
        <p class="muted">${t('not_setup')}</p>
        <p class="small muted">${t('not_setup_sub')}</p>
        <p class="small"><a href="/kurulum">${state.lang === 'en' ? 'Setup' : 'Kurulum'}</a> · <a href="/panel">${state.lang === 'en' ? 'Staff login' : 'Personel girişi'}</a></p>
      </div></div>`;
      return;
    }
    state.site = site;
    renderShell();
  } catch (err) {
    app.innerHTML = `<div style="padding:60px;text-align:center;color:#5f5348">${esc(err.message)}</div>`;
  }
}

init();
