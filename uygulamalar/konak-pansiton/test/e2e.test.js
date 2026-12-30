// Konak uçtan uca testi: gerçek sunucu, gerçek oturumlar, bir haftalık otel hayatı.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { todayISO, addDays, dow, formatDate, formatMoney } from '../lib/rules.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = 4600 + Math.floor(Math.random() * 300);
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'konak-test-'));
const BASE = `http://127.0.0.1:${PORT}`;

let proc;
const state = {};

function makeClient() {
  let cookie = '';
  return async function call(method, p, body) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (cookie) headers.Cookie = cookie;
    const res = await fetch(BASE + p, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
    for (const c of res.headers.getSetCookie?.() || []) {
      const kv = c.split(';')[0];
      if (kv.startsWith('konak_sid=')) cookie = kv.endsWith('=') ? '' : kv;
    }
    const ct = res.headers.get('content-type') || '';
    const data = ct.includes('json') ? await res.json() : await res.text();
    return { status: res.status, data, headers: res.headers };
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('sunucuyu başlat', async () => {
  proc = spawn(process.execPath, ['server.js'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(PORT), KONAK_DATA_DIR: DATA_DIR, HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  proc.stderr.on('data', (d) => process.stderr.write('[sunucu] ' + d));
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(BASE + '/api/setup/status');
      if (r.ok) return;
    } catch {}
    await sleep(150);
  }
  throw new Error('Sunucu açılmadı');
});

after(() => {
  try {
    proc?.kill();
  } catch {}
  try {
    fs.rmSync(DATA_DIR, { recursive: true, force: true });
  } catch {}
});

test('kurulum sihirbazı: kurulum yokken giriş engellenir, kurulum yapılır', async () => {
  const pub = makeClient();
  const st = await pub('GET', '/api/setup/status');
  assert.equal(st.data.completed, false);

  state.manager = makeClient();
  const login0 = await state.manager('POST', '/api/login', { role: 'manager', password: 'pat1234' });
  assert.equal(login0.status, 409);
  assert.equal(login0.data.code, 'SETUP');

  const shortPw = await state.manager('POST', '/api/setup', {
    hotel: { hotelName: 'Test Konağı' },
    rooms: [{ name_tr: 'Oda', basePrice: 1000 }],
    passwords: { reception: 'res1234', housekeeping: 'kat1234', manager: 'pat' },
  });
  assert.equal(shortPw.status, 400, 'kısa şifre reddedilmeli');

  const setup = await state.manager('POST', '/api/setup', {
    hotel: { hotelName: 'Test Konağı', color: '#8a4b2a', tagline_tr: 'Test sloganı', tagline_en: 'Test tagline' },
    rules: { weekendUplift: 20, childFreeUnder: 6, childHalfUntil: 12, longStayNights: 7, longStayDiscount: 10, cancelFreeDays: 3, cancelFeeNights: 1, checkInTime: '14:00', checkOutTime: '11:00' },
    rooms: [
      { code: 'A1', name_tr: 'Birinci Oda', name_en: 'Room One', type_tr: 'Çift Kişilik', capacity: 4, basePrice: 1000, floor: 1 },
      { code: 'A2', name_tr: 'İkinci Oda', name_en: 'Room Two', type_tr: 'Çift Kişilik', capacity: 2, basePrice: 1500, floor: 1 },
      { code: 'A3', name_tr: 'Üçüncü Oda', name_en: 'Room Three', type_tr: 'Tek Kişilik', capacity: 2, basePrice: 2000, floor: 2 },
    ],
    extras: [{ name_tr: 'Minibar', name_en: 'Minibar', price: 150, unit: 'adet' }],
    passwords: { reception: 'res1234', housekeeping: 'kat1234', manager: 'pat1234' },
    sample: false,
  });
  assert.equal(setup.status, 200);
  assert.equal(setup.data.role, 'manager');

  // ikinci kurulum denemesi reddedilir
  const again = await makeClient()('POST', '/api/setup', { hotel: { hotelName: 'X' }, rooms: [{ name_tr: 'A', basePrice: 1 }], passwords: { reception: 'aaaa', housekeeping: 'aaaa', manager: 'aaaa' } });
  assert.equal(again.status, 409);

  const ov = await state.manager('GET', '/api/manager/overview?from=2026-12-30&to=2026-12-30');
  assert.equal(ov.status, 200);
  assert.equal(ov.data.settings.hotelName, 'Test Konağı');
  assert.equal(ov.data.counts.rooms, 3);
  state.rooms = ov.data.rooms;
  state.A1 = state.rooms.find((r) => r.code === 'A1');
  state.A2 = state.rooms.find((r) => r.code === 'A2');
  state.A3 = state.rooms.find((r) => r.code === 'A3');
});

test('herkes yalnız kendi ekranını görür; şifresiz erişim yok', async () => {
  const anon = makeClient();
  assert.equal((await anon('GET', '/api/reception/state')).status, 401);
  assert.equal((await anon('GET', '/api/manager/overview')).status, 401);
  assert.equal((await anon('GET', '/api/hk/state')).status, 401);

  // patron, resepsiyon ve kat ekranlarını göremez
  assert.equal((await state.manager('GET', '/api/reception/state')).status, 401);
  assert.equal((await state.manager('GET', '/api/hk/state')).status, 401);

  state.reception = makeClient();
  const bad = await state.reception('POST', '/api/login', { role: 'reception', password: 'yanlis' });
  assert.equal(bad.status, 401);
  const ok = await state.reception('POST', '/api/login', { role: 'reception', password: 'res1234' });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.role, 'reception');
  assert.equal((await state.reception('GET', '/api/manager/overview')).status, 401);
  assert.equal((await state.reception('GET', '/api/hk/state')).status, 401);
  assert.equal((await state.reception('PUT', '/api/manager/settings', { hotelName: 'Hack' })).status, 401);

  state.hk = makeClient();
  assert.equal((await state.hk('POST', '/api/login', { role: 'housekeeping', password: 'kat1234' })).status, 200);
  assert.equal((await state.hk('GET', '/api/reception/state')).status, 401);
  const hkState = await state.hk('GET', '/api/hk/state');
  assert.equal(hkState.status, 200);
  assert.equal(hkState.data.rooms.length, 3);
  assert.equal(hkState.data.bookings, undefined, 'kat ekranı fiyat/rezervasyon listesi görmez');
});

test('kayıt açma: fiyat elle hesapla tutar (2 yetişkin + 4 ve 8 yaş, 6–9 Ocak)', async () => {
  const r = await state.reception('POST', '/api/reception/bookings', {
    roomId: state.A1.id,
    guestName: 'Deniz Test',
    phone: '0500 111 22 33',
    adults: 2,
    children: [4, 8],
    checkIn: '2027-01-06', // Çarşamba
    checkOut: '2027-01-09', // Cumartesi sabahı → geceler: Çar, Per, Cum(Cuma gecesi zammı)
  });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  state.b1 = r.data.booking;
  assert.match(state.b1.ref, /^K-2027-\d+$/);
  const folio = await state.reception('GET', `/api/reception/bookings/${state.b1.id}/folio`);
  // elle: 2,5 birim × 1000 = 2500; 2500; Cuma gecesi 3000 → 8000
  assert.equal(folio.data.folio.accommodation, 8000);
  assert.equal(folio.data.folio.nights, 3);
  assert.equal(folio.data.folio.charges, 8000);
});

test('aynı odaya aynı gece ikinci kayıt ASLA olmaz', async () => {
  const r = await state.reception('POST', '/api/reception/bookings', {
    roomId: state.A1.id,
    guestName: 'Çakışan Misafir',
    adults: 1,
    checkIn: '2027-01-08',
    checkOut: '2027-01-10',
  });
  assert.equal(r.status, 409);
  assert.equal(r.data.code, 'CONFLICT');
  // tamamen kapsayan aralık da reddedilir
  const r2 = await state.reception('POST', '/api/reception/bookings', {
    roomId: state.A1.id, guestName: 'Kapsayan', adults: 1, checkIn: '2027-01-05', checkOut: '2027-01-10',
  });
  assert.equal(r2.status, 409);
  // kapasite üstü misafir reddedilir
  const r3 = await state.reception('POST', '/api/reception/bookings', {
    roomId: state.A2.id, guestName: 'Kalabalık', adults: 3, checkIn: '2027-01-20', checkOut: '2027-01-22',
  });
  assert.equal(r3.status, 400);
  assert.equal(r3.data.code, 'CAPACITY');
});

test('çıkış günü başka misafirin giriş günü olabilir (aynı gün devir teslim)', async () => {
  const r = await state.reception('POST', '/api/reception/bookings', {
    roomId: state.A1.id,
    guestName: 'Aynı Gün Misafiri',
    adults: 2,
    checkIn: '2027-01-09',
    checkOut: '2027-01-10',
  });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  state.b2 = r.data.booking;
  // bir önceki kaydın bitiş günü giriş olarak kabul edilen geri bitişiklik
  const r2 = await state.reception('POST', '/api/reception/bookings', {
    roomId: state.A1.id, guestName: 'Önceki Misafir', adults: 1, checkIn: '2027-01-04', checkOut: '2027-01-06',
  });
  assert.equal(r2.status, 200);
  state.b3 = r2.data.booking;
});

test('kayıt sürüklenerek başka odaya ve başka güne taşınır; çakışmaya taşınamaz', async () => {
  // b2'yi yatay kaydır: 9–10 Ocak → 9–11 Ocak (1 gece uzat)
  let r = await state.reception('PATCH', `/api/reception/bookings/${state.b2.id}`, { checkIn: '2027-01-09', checkOut: '2027-01-11' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.booking.checkOut, '2027-01-11');
  // dikey kaydır: A1 → A2, tarih aynı
  r = await state.reception('PATCH', `/api/reception/bookings/${state.b2.id}`, { roomId: state.A2.id });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.booking.roomId, state.A2.id);
  assert.equal(r.data.booking.rate.basePrice, 1500, 'yeni oda fiyatı uygulanır');
  // A1 üzerine geri taşımak 6–9 Ocak ile çakışır → 409
  r = await state.reception('PATCH', `/api/reception/bookings/${state.b2.id}`, { roomId: state.A1.id, checkIn: '2027-01-08', checkOut: '2027-01-10' });
  assert.equal(r.status, 409);
  // çakışmayan yere taşı: A1 10–11 Ocak
  r = await state.reception('PATCH', `/api/reception/bookings/${state.b2.id}`, { roomId: state.A1.id, checkIn: '2027-01-10', checkOut: '2027-01-11' });
  assert.equal(r.status, 200);
  state.b2 = r.data.booking;
  // yerine geri koy (A2, 9–11 Ocak) — akış devam etsin
  r = await state.reception('PATCH', `/api/reception/bookings/${state.b2.id}`, { roomId: state.A2.id, checkIn: '2027-01-09', checkOut: '2027-01-11' });
  assert.equal(r.status, 200);
  state.b2 = r.data.booking;
});

test('tanıtım sitesi: boş oda arama ve kayıt isteği', async () => {
  const pub = makeClient();
  const site = await pub('GET', '/api/public/site');
  assert.equal(site.data.hotel.hotelName, 'Test Konağı');
  assert.equal(site.data.rooms.length, 3);
  assert.equal(site.data.hotel.staff, undefined, 'şifre özetleri sızmaz');

  const avail = await pub('GET', '/api/public/availability?checkIn=2027-01-07&checkOut=2027-01-08&adults=2&children=');
  const a1 = avail.data.items.find((i) => i.room.code === 'A1');
  const a3 = avail.data.items.find((i) => i.room.code === 'A3');
  assert.equal(a1.available, false);
  assert.equal(a1.reason, 'booked');
  assert.equal(a3.available, true);
  // 7 Ocak Perşembe: 2 yetişkin × 2000 = 4000
  assert.equal(a3.price.total, 4000);

  const reqDate = addDays(todayISO(), 20);
  const req = await pub('POST', '/api/public/request', {
    roomId: state.A3.id,
    guestName: 'Site Misafiri',
    phone: '0500 999 88 77',
    adults: 1,
    children: [7],
    checkIn: reqDate,
    checkOut: addDays(reqDate, 2),
  });
  assert.equal(req.status, 200, JSON.stringify(req.data));
  assert.match(req.data.ref, /^K-/);
  state.reqRef = req.data.ref;

  const st = await state.reception('GET', '/api/reception/state');
  const created = st.data.bookings.find((b) => b.ref === state.reqRef);
  assert.ok(created, 'istek resepsiyon takvimine düşer');
  assert.equal(created.status, 'request');
  assert.equal(created.source, 'site');
  state.requestBooking = created;

  // aynı geceye ikinci istek de engellenir
  const dup = await pub('POST', '/api/public/request', {
    roomId: state.A3.id, guestName: 'İkinci', phone: '0500', adults: 1, checkIn: reqDate, checkOut: addDays(reqDate, 1),
  });
  assert.equal(dup.status, 409);

  // onayla
  const conf = await state.reception('POST', `/api/reception/bookings/${created.id}/confirm`);
  assert.equal(conf.status, 200);
  assert.equal(conf.data.booking.status, 'booked');
});

test('giriş → çıkış → oda KİRLİ → temizlenmeden yeni misafir giremez → temizlenince girer', async () => {
  const today = todayISO();
  // Bugün girip yarın çıkacak bir kayıt
  const mk = await state.reception('POST', '/api/reception/bookings', {
    roomId: state.A3.id, guestName: 'Kirli Oda Testi', adults: 1, checkIn: today, checkOut: addDays(today, 1),
  });
  assert.equal(mk.status, 200, JSON.stringify(mk.data));
  const b = mk.data.booking;

  const ci = await state.reception('POST', `/api/reception/bookings/${b.id}/checkin`);
  assert.equal(ci.status, 200);
  assert.equal(ci.data.booking.status, 'in_house');

  const co = await state.reception('POST', `/api/reception/bookings/${b.id}/checkout`);
  assert.equal(co.status, 200);
  assert.equal(co.data.booking.status, 'checked_out');
  assert.equal(co.data.folio.nights, 1);

  const hk = await state.hk('GET', '/api/hk/state');
  assert.equal(hk.data.housekeeping[state.A3.id]?.status, 'dirty');

  // Aynı gün başka misafir: kayıt açılabilir (devir teslim) ama ODAYA GİRİŞ yapılamaz
  const mk2 = await state.reception('POST', '/api/reception/bookings', {
    roomId: state.A3.id, guestName: 'Yeni Misafir', adults: 1, checkIn: today, checkOut: addDays(today, 2),
  });
  assert.equal(mk2.status, 200, 'kayıt açma engellenmez, giriş engellenir');
  const b2 = mk2.data.booking;
  const ci2 = await state.reception('POST', `/api/reception/bookings/${b2.id}/checkin`);
  assert.equal(ci2.status, 409);
  assert.equal(ci2.data.code, 'ROOM_DIRTY');

  // kat görevlisi temizler → giriş olur
  const clean = await state.hk('POST', `/api/hk/room/${state.A3.id}`, { status: 'clean' });
  assert.equal(clean.status, 200);
  const ci3 = await state.reception('POST', `/api/reception/bookings/${b2.id}/checkin`);
  assert.equal(ci3.status, 200);
  state.inhouseA3 = b2;
});

test('misafir hesabı: ekleme, ödeme, kalan borç; hesap dökümü tutarları tutar', async () => {
  const id = state.b1.id;
  // katalogdan ekleme (Minibar 150 × 2 adet)
  let r = await state.reception('POST', `/api/reception/bookings/${id}/extras`, { extraId: 'ex-', qty: 1 });
  // katalog id'si kurulumda üretildi; state'ten bul
  const st = await state.reception('GET', '/api/reception/state');
  const minibar = st.data.settings.extras.find((x) => x.name_tr === 'Minibar');
  r = await state.reception('POST', `/api/reception/bookings/${id}/extras`, { extraId: minibar.id, qty: 2 });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const lineMinibar = r.data.line;

  // gece bazlı ekleme: Kahvaltı 250 × 3 gece
  r = await state.reception('POST', `/api/reception/bookings/${id}/extras`, { name: 'Kahvaltı', unitPrice: 250, unit: 'gece', qty: 1 });
  assert.equal(r.status, 200);
  const lineKahvalti = r.data.line;

  let f = await state.reception('GET', `/api/reception/bookings/${id}/folio`);
  // 8000 + 300 + 750 = 9050
  assert.equal(f.data.folio.accommodation, 8000);
  assert.equal(f.data.folio.extrasTotal, 1050);
  assert.equal(f.data.folio.charges, 9050);
  assert.equal(f.data.folio.balance, 9050);

  // ödeme
  r = await state.reception('POST', `/api/reception/bookings/${id}/payments`, { amount: 5000, method: 'kart', note: 'Kapora' });
  assert.equal(r.status, 200);
  f = await state.reception('GET', `/api/reception/bookings/${id}/folio`);
  assert.equal(f.data.folio.paid, 5000);
  assert.equal(f.data.folio.balance, 4050);

  // yanlış ödeme girişi reddedilir
  r = await state.reception('POST', `/api/reception/bookings/${id}/payments`, { amount: -10, method: 'nakit' });
  assert.equal(r.status, 400);

  // yanlış girilen eklemeyi sil
  r = await state.reception('DELETE', `/api/reception/bookings/${id}/extras/${lineKahvalti.id}`);
  assert.equal(r.status, 200);
  f = await state.reception('GET', `/api/reception/bookings/${id}/folio`);
  assert.equal(f.data.folio.charges, 8300);
  assert.equal(f.data.folio.balance, 3300);
  assert.ok(f.data.folio.extras.some((e) => e.id === lineMinibar.id));
});

test('iptal: girişe 3 günden az kala bir gecelik ücret, öncesinde ücretsiz', async () => {
  const today = todayISO();
  // son gün iptali (giriş yarın)
  let r = await state.reception('POST', '/api/reception/bookings', {
    roomId: state.A2.id, guestName: 'Son Dakika İptal', adults: 2, checkIn: addDays(today, 1), checkOut: addDays(today, 3),
  });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  let c = await state.reception('POST', `/api/reception/bookings/${r.data.booking.id}/cancel`);
  assert.equal(c.status, 200);
  const firstNight = dow(addDays(today, 1));
  const expectedFee = 2 * 1500 * (firstNight === 5 || firstNight === 6 ? 1.2 : 1);
  assert.equal(c.data.fee, expectedFee, 'ilk gece ücreti (hafta sonuysa zamlı)');
  assert.equal(c.data.booking.status, 'cancelled');
  assert.equal(c.data.booking.cancelFee, expectedFee);

  // iptal edilen gece artık başkasına açık
  r = await state.reception('POST', '/api/reception/bookings', {
    roomId: state.A2.id, guestName: 'İptal Yerine', adults: 1, checkIn: addDays(today, 1), checkOut: addDays(today, 2),
  });
  assert.equal(r.status, 200, 'iptal edilen oda boşalır');
  await state.reception('DELETE', `/api/reception/bookings/${r.data.booking.id}`);

  // erken iptal (giriş 6 gün sonra) → ücretsiz
  r = await state.reception('POST', '/api/reception/bookings', {
    roomId: state.A2.id, guestName: 'Erken İptal', adults: 2, checkIn: addDays(today, 6), checkOut: addDays(today, 8),
  });
  c = await state.reception('POST', `/api/reception/bookings/${r.data.booking.id}/cancel`);
  assert.equal(c.data.fee, 0);
  assert.equal(c.data.booking.cancelFee, 0);

  // istek kaydının iptali ücretsizdir
  c = await state.reception('POST', `/api/reception/bookings/${state.requestBooking.id}/cancel`);
  // (onaylanmıştı → book statüsünde; giriş 20 gün sonra olduğu için ücretsiz)
  assert.equal(c.data.fee, 0);

  // konaklayan misafirin kaydı iptal edilemez, çıkışı yapılır
  c = await state.reception('POST', `/api/reception/bookings/${state.inhouseA3.id}/cancel`);
  assert.equal(c.status, 400);
});

test('erken çıkış: yalnız konaklanan geceler faturalanır, oda kirli olur', async () => {
  const today = todayISO();
  const mk = await state.reception('POST', '/api/reception/bookings', {
    roomId: state.A2.id, guestName: 'Erken Çıkan', adults: 1, checkIn: addDays(today, -2), checkOut: addDays(today, 1),
  });
  assert.equal(mk.status, 200, JSON.stringify(mk.data));
  const b = mk.data.booking;
  assert.equal((await state.reception('POST', `/api/reception/bookings/${b.id}/checkin`)).status, 200);
  const co = await state.reception('POST', `/api/reception/bookings/${b.id}/checkout`);
  assert.equal(co.status, 200);
  assert.equal(co.data.folio.nights, 2, 'planlanan 3 geceden 2 gece konaklandı');
  assert.equal(co.data.booking.stayEnd, today);
});

test('patron raporu: günlük doluluk, gelir, en çok kazandıran oda ve Excel', async () => {
  // dönem içine tarihli bir tahsilat gir
  const pay = await state.reception('POST', `/api/reception/bookings/${state.b1.id}/payments`, { amount: 1000, method: 'nakit', date: '2027-01-07' });
  assert.equal(pay.status, 200);
  const ov = await state.manager('GET', '/api/manager/overview?from=2027-01-04&to=2027-01-12');
  assert.equal(ov.status, 200);
  const rep = ov.data.report;
  assert.equal(rep.days.length, 9);
  const d6 = rep.days.find((d) => d.date === '2027-01-06');
  const d8 = rep.days.find((d) => d.date === '2027-01-08');
  assert.equal(d6.occupied, 1, '6 Ocak gecesi A1 dolu');
  assert.equal(d6.roomsTotal, 3);
  assert.equal(d6.occupancyPct, 33.33);
  // 6 Ocak Çarşamba: 2,5 birim × 1000 = 2500
  assert.equal(d6.accommodation, 2500);
  // 8 Ocak Cuma: %20 zamlı → 3000
  assert.equal(d8.accommodation, 3000);
  assert.ok(rep.best && rep.best.code === 'A1', 'rapor en çok kazandıran odayı verir: ' + JSON.stringify(rep.best));
  assert.ok(rep.best.total > 0);
  assert.ok(rep.totals.revenue > 0);
  assert.equal(rep.totals.payments, 1000);
  assert.equal(rep.days.find((d) => d.date === '2027-01-07').payments, 1000);

  const xls = await state.manager('GET', '/api/manager/export.xls?from=2027-01-04&to=2027-01-12');
  assert.equal(xls.status, 200);
  assert.match(xls.headers.get('content-type'), /ms-excel/);
  assert.match(xls.headers.get('content-disposition'), /attachment; filename="konak-rapor-/);
  const text = String(xls.data);
  assert.ok(text.includes('<Worksheet ss:Name="Günlük Özet">'));
  assert.ok(text.includes('<Worksheet ss:Name="Oda Gelirleri">'));
  assert.ok(text.includes('<Worksheet ss:Name="Kayıtlar">'));
  assert.ok(text.includes('08.01.2027'));
  // Excel'de para hücreleri gerçek sayı olarak yazılır (biçim Excel tarafında: #,##0.00 ₺)
  assert.ok(text.includes('<Data ss:Type="Number">3000</Data>'), '8 Ocak konaklama geliri 3000');
  assert.ok(text.includes('<Data ss:Type="Number">1000</Data>'), '7 Ocak tahsilatı 1000');
});

test('ayarlar: otel adı, renk, kurallar, ekstralar değişince her yer değişir', async () => {
  let r = await state.manager('PUT', '/api/manager/settings', { hotelName: 'Yeni Konak Adı', color: '#336655', weekendUplift: 25 });
  assert.equal(r.status, 200);
  const pub = await makeClient()('GET', '/api/public/site');
  assert.equal(pub.data.hotel.hotelName, 'Yeni Konak Adı');
  assert.equal(pub.data.hotel.color, '#336655');
  assert.equal(pub.data.hotel.weekendUplift, 25);

  // yeni kayıt yeni zam oranıyla fiyatlanır
  const b = await state.reception('POST', '/api/reception/bookings', {
    roomId: state.A3.id, guestName: 'Zam Testi', adults: 1, checkIn: '2027-02-05', checkOut: '2027-02-06', // Cuma gecesi
  });
  assert.equal(b.status, 200, JSON.stringify(b.data));
  const f = await state.reception('GET', `/api/reception/bookings/${b.data.booking.id}/folio`);
  assert.equal(f.data.folio.accommodation, 2500, '2000 × 1,25');
  state.zamBooking = b.data.booking;

  // eski kayıt kendi fiyatını korur
  const f1 = await state.reception('GET', `/api/reception/bookings/${state.b1.id}/folio`);
  assert.equal(f1.data.folio.accommodation, 8000);

  // geçersiz ayarlar reddedilir
  assert.equal((await state.manager('PUT', '/api/manager/settings', { color: 'kırmızı' })).status, 400);
  assert.equal((await state.manager('PUT', '/api/manager/settings', { hotelName: '  ' })).status, 400);
  assert.equal((await state.manager('PUT', '/api/manager/settings', { weekendUplift: 999 })).status, 400);
  assert.equal((await state.manager('PUT', '/api/manager/settings', { childFreeUnder: 10, childHalfUntil: 8 })).status, 400);

  // oda ekle / güncelle / sil
  r = await state.manager('POST', '/api/manager/rooms', { code: 'A4', name_tr: 'Dördüncü Oda', capacity: 2, basePrice: 1750 });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const roomA4 = r.data.room;
  assert.equal((await state.manager('POST', '/api/manager/rooms', { code: 'A4', name_tr: 'Tekrar', basePrice: 1 })).status, 400, 'aynı kod olamaz');
  r = await state.manager('PATCH', `/api/manager/rooms/${roomA4.id}`, { basePrice: 1900, name_tr: 'Dördüncü Oda (Yeni)' });
  assert.equal(r.status, 200);
  assert.equal(r.data.room.basePrice, 1900);
  r = await state.manager('DELETE', `/api/manager/rooms/${roomA4.id}`);
  assert.equal(r.status, 200);
  // açık kaydı olan oda silinemez
  r = await state.manager('DELETE', `/api/manager/rooms/${state.A1.id}`);
  assert.equal(r.status, 400);

  // şifre değişince eski şifre çalışmaz
  r = await state.manager('PUT', '/api/manager/staff', { role: 'housekeeping', password: 'yeniKat99' });
  assert.equal(r.status, 200);
  const c = makeClient();
  assert.equal((await c('POST', '/api/login', { role: 'housekeeping', password: 'kat1234' })).status, 401);
  assert.equal((await c('POST', '/api/login', { role: 'housekeeping', password: 'yeniKat99' })).status, 200);
  await state.manager('PUT', '/api/manager/staff', { role: 'housekeeping', password: 'kat1234' });
});

test('canlı yayın: kayıt açılınca açık SSE bağlantısına haber gider (sayfa yenilemeden)', async () => {
  const ac = new AbortController();
  const res = await fetch(BASE + '/api/events', { signal: ac.signal, headers: { Accept: 'text/event-stream' } });
  assert.equal(res.status, 200);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  const readSome = (async () => {
    const deadline = Date.now() + 4000;
    while (Date.now() < deadline && !text.includes('Canlı Test')) {
      const { value, done } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
    }
  })();
  await sleep(200);
  const b = await state.reception('POST', '/api/reception/bookings', {
    roomId: state.A3.id, guestName: 'Canlı Test', adults: 1, checkIn: '2027-03-01', checkOut: '2027-03-02',
  });
  assert.equal(b.status, 200);
  await readSome;
  ac.abort();
  assert.ok(text.includes('data:') && text.includes('Canlı Test'), 'SSE mesajı gelmeli: ' + text.slice(0, 300));
  await state.reception('DELETE', `/api/reception/bookings/${b.data.booking.id}`);
});

test('yedek al → kayıtları sil → geri yükle', async () => {
  const before = await state.reception('GET', '/api/reception/state');
  const countBefore = before.data.bookings.length;
  assert.ok(countBefore > 3);

  const backup = await state.manager('GET', '/api/manager/backup');
  assert.equal(backup.status, 200);
  assert.match(backup.headers.get('content-disposition'), /konak-yedek-\d{4}-\d{2}-\d{2}\.json/);
  const file = typeof backup.data === 'string' ? JSON.parse(backup.data) : backup.data;
  assert.equal(file.app, 'konak');
  assert.equal(file.data.bookings.length, countBefore);

  // sil
  let r = await state.manager('POST', '/api/manager/wipe', { target: 'bookings' });
  assert.equal(r.status, 200);
  let st = await state.reception('GET', '/api/reception/state');
  assert.equal(st.data.bookings.length, 0);
  assert.equal(st.data.rooms.length, 3, 'odalar ve ayarlar durur');

  // bozuk yedek reddedilir
  assert.equal((await state.manager('POST', '/api/manager/restore', { data: { app: 'baska', rooms: [], bookings: [] } })).status, 400);
  assert.equal((await state.manager('POST', '/api/manager/restore', { data: { app: 'konak', rooms: [{ id: 'x' }], bookings: [], settings: {} } })).status, 400);

  // geri yükle
  r = await state.manager('POST', '/api/manager/restore', { data: file.data });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  st = await state.reception('GET', '/api/reception/state');
  assert.equal(st.data.bookings.length, countBefore);
  const ov = await state.manager('GET', '/api/manager/overview');
  assert.equal(ov.data.settings.hotelName, 'Yeni Konak Adı');
});

test('grup kaydı: tek kayıtla çok oda, tek hesap; kurallar (çakışma, çocuk, hafta sonu) grupta da geçerli', async () => {
  const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
  const out0 = (await state.manager('GET', '/api/manager/overview')).data.report.totals.outstanding;

  // tek odalı grup reddedilir
  let r = await state.reception('POST', '/api/reception/groups', {
    name: 'Tek Odalı',
    rooms: [{ roomId: state.A1.id, checkIn: '2027-04-05', checkOut: '2027-04-08', adults: 2 }],
  });
  assert.equal(r.status, 400);

  // iki oda: A1 (4 kişilik) 3 gece, 2 yetişkin + 8 yaş çocuk (yarı ücret); A2 (2 kişilik) 2 gece, 2 yetişkin
  r = await state.reception('POST', '/api/reception/groups', {
    name: 'Kaya Ailesi Grubu',
    phone: '0500 000 00 10',
    rooms: [
      { roomId: state.A1.id, checkIn: '2027-04-05', checkOut: '2027-04-08', adults: 2, children: [8] },
      { roomId: state.A2.id, checkIn: '2027-04-05', checkOut: '2027-04-07', adults: 2, children: [] },
    ],
  });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const grp = r.data.group;
  const legs = r.data.legs;
  assert.equal(legs.length, 2);
  assert.ok(legs.every((l) => l.groupId === grp.id && l.ref === grp.ref));

  // aynı oda grup içinde iki kez, çakışan tarihlerle seçilemez
  r = await state.reception('POST', '/api/reception/groups', {
    name: 'Kendiyle Çakışan',
    rooms: [
      { roomId: state.A1.id, checkIn: '2027-05-05', checkOut: '2027-05-08', adults: 2 },
      { roomId: state.A1.id, checkIn: '2027-05-07', checkOut: '2027-05-09', adults: 2 },
    ],
  });
  assert.equal(r.status, 409);
  // mevcut kayıtla çakışan grup yarım yazılmaz
  r = await state.reception('POST', '/api/reception/groups', {
    name: 'Çakışan Grup',
    rooms: [
      { roomId: state.A3.id, checkIn: '2027-05-05', checkOut: '2027-05-07', adults: 1 },
      { roomId: state.A1.id, checkIn: '2027-04-06', checkOut: '2027-04-07', adults: 1 }, // A1 5–8 Nisan dolu
    ],
  });
  assert.equal(r.status, 409);
  const st = await state.reception('GET', '/api/reception/state');
  assert.equal(st.data.bookings.filter((b) => b.roomId === state.A3.id && b.checkIn === '2027-05-05').length, 0, 'çakışan gruptan yarım kayıt kalmaz');
  assert.ok(st.data.groups.some((g) => g.id === grp.id), 'grup resepsiyon durumunda gelir');

  // tek hesap: A1 3 × (2,5 × 1000) = 7500; A2 2 × (2 × 1500) = 6000 → 13500
  let f = await state.reception('GET', `/api/reception/groups/${grp.id}/folio`);
  assert.equal(f.status, 200);
  assert.equal(f.data.folio.accommodation, 13500);
  assert.equal(f.data.folio.charges, 13500);
  assert.equal(f.data.folio.balance, 13500);

  // oda kaydına ayrı ödeme/ekleme işlenemez (tek hesap)
  r = await state.reception('POST', `/api/reception/bookings/${legs[0].id}/payments`, { amount: 100, method: 'nakit' });
  assert.equal(r.status, 400);
  assert.equal(r.data.code, 'GROUP_FOLIO');
  r = await state.reception('POST', `/api/reception/bookings/${legs[0].id}/extras`, { name: 'Minibar', unitPrice: 150, qty: 1 });
  assert.equal(r.status, 400);

  // grup ekstraları: minibar 150 × 2 + kahvaltı 250 × (grup en uzun gece = 3) = 300 + 750
  r = await state.reception('POST', `/api/reception/groups/${grp.id}/extras`, { name: 'Minibar', unitPrice: 150, qty: 2, unit: 'adet' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  r = await state.reception('POST', `/api/reception/groups/${grp.id}/extras`, { name: 'Kahvaltı', unitPrice: 250, qty: 1, unit: 'gece' });
  assert.equal(r.status, 200);
  f = await state.reception('GET', `/api/reception/groups/${grp.id}/folio`);
  assert.equal(f.data.folio.extrasTotal, 1050);
  assert.equal(f.data.folio.charges, 14550);

  // grup ödemesi tek hesaba
  r = await state.reception('POST', `/api/reception/groups/${grp.id}/payments`, { amount: 5000, method: 'kart' });
  assert.equal(r.status, 200);
  f = await state.reception('GET', `/api/reception/groups/${grp.id}/folio`);
  assert.equal(f.data.folio.balance, 9550);

  // patron raporu: kalan borç grubun ödemesi düşülerek BİR KEZ sayılır
  let ov = await state.manager('GET', '/api/manager/overview');
  assert.equal(ov.data.report.totals.outstanding, r2(out0 + 9550));

  // tek oda iptali: oda boşalır, grubun öteki odası etkilenmez
  const legA2 = legs[1];
  r = await state.reception('POST', `/api/reception/bookings/${legA2.id}/cancel`);
  assert.equal(r.status, 200);
  assert.equal(r.data.fee, 0, 'girişe çok var → iptal bedeli yok');
  f = await state.reception('GET', `/api/reception/groups/${grp.id}/folio`);
  assert.equal(f.data.folio.accommodation, 7500, 'iptal edilen odanın konaklaması düşer, A1 kalır');
  assert.equal(f.data.folio.charges, 8550);
  assert.equal(f.data.folio.balance, 3550);
  // iptal edilen oda tekrar satılabilir
  r = await state.reception('POST', '/api/reception/bookings', { roomId: state.A2.id, guestName: 'Yeni Tekil Misafir', adults: 1, checkIn: '2027-04-05', checkOut: '2027-04-07' });
  assert.equal(r.status, 200, 'iptal edilen oda boşaldı');
  await state.reception('DELETE', `/api/reception/bookings/${r.data.booking.id}`);
  // grubun dolu odasına çakışan tekil kayıt açılamaz
  r = await state.reception('POST', '/api/reception/bookings', { roomId: state.A1.id, guestName: 'Çakışan', adults: 1, checkIn: '2027-04-06', checkOut: '2027-04-07' });
  assert.equal(r.status, 409);

  // günlük rapor: grup odaları oda-gece ve gelir olarak sayılır (5 Nisan: yalnız A1 kaldı → 2,5 × 1000 = 2500)
  ov = await state.manager('GET', '/api/manager/overview?from=2027-04-05&to=2027-04-07');
  const d5 = ov.data.report.days.find((d) => d.date === '2027-04-05');
  assert.equal(d5.occupied, 1);
  assert.equal(d5.accommodation, 2500);

  // son gün iptali: bir gecelik ücret (o odanın ilk gecesi) grup hesabına yazılır
  const up = (iso) => (dow(iso) === 5 || dow(iso) === 6 ? 1.25 : 1); // ayarlarda zam %25'e çekilmişti
  const soonIn = addDays(todayISO(), 1);
  const soonOut = addDays(todayISO(), 3);
  const out1 = (await state.manager('GET', '/api/manager/overview')).data.report.totals.outstanding;
  r = await state.reception('POST', '/api/reception/groups', {
    name: 'Son Dakika Grubu',
    rooms: [
      { roomId: state.A1.id, checkIn: soonIn, checkOut: soonOut, adults: 2 },
      { roomId: state.A2.id, checkIn: soonIn, checkOut: soonOut, adults: 2 },
    ],
  });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const grp2 = r.data.group;
  const legs2 = r.data.legs;
  const expFee = r2(2 * 1000 * up(soonIn));
  const expA2 = r2(2 * 1500 * up(soonIn) + 2 * 1500 * up(addDays(soonIn, 1)));
  r = await state.reception('POST', `/api/reception/bookings/${legs2[0].id}/cancel`);
  assert.equal(r.status, 200);
  assert.equal(r.data.fee, expFee, 'A1 odasının ilk gecesi iptal bedeli');
  const g2 = await state.reception('GET', `/api/reception/groups/${grp2.id}/folio`);
  assert.equal(g2.data.folio.cancelFee, expFee);
  assert.equal(g2.data.folio.accommodation, expA2);
  assert.equal(g2.data.folio.charges, r2(expA2 + expFee));

  // grup odası da giriş/çıkış kurallarına tabi: çıkış = oda kirli, konaklayan oda iptal edilemez
  await state.hk('POST', `/api/hk/room/${state.A2.id}`, { status: 'clean' });
  r = await state.reception('POST', `/api/reception/bookings/${legs2[1].id}/checkin`);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  r = await state.reception('POST', `/api/reception/bookings/${legs2[1].id}/cancel`);
  assert.equal(r.status, 400, 'konaklayan odanın kaydı iptal edilemez');
  r = await state.reception('POST', `/api/reception/bookings/${legs2[1].id}/checkout`);
  assert.equal(r.status, 200);
  const hk = await state.hk('GET', '/api/hk/state');
  assert.equal(hk.data.housekeeping[state.A2.id]?.status, 'dirty', 'grup odasının çıkışında oda kirli olur');

  // rapor bakiyesi: grup 2 = konaklama + iptal bedeli, ödeme yok
  const out2 = (await state.manager('GET', '/api/manager/overview')).data.report.totals.outstanding;
  assert.equal(out2, r2(out1 + expA2 + expFee));

  // Excel çıktısı grupla da çalışır
  const xls = await state.manager('GET', '/api/manager/export.xls?from=2027-04-05&to=2027-04-07');
  assert.equal(xls.status, 200);
  assert.ok(String(xls.data).includes('Kaya Ailesi Grubu'));
});

test('tek düğmeyle her şeyi sil → kurulum sihirbazına dön', async () => {
  const r = await state.manager('POST', '/api/manager/wipe', { target: 'all' });
  assert.equal(r.status, 200);
  const st = await makeClient()('GET', '/api/setup/status');
  assert.equal(st.data.completed, false);
  // eski oturumlar geçersiz
  assert.equal((await state.manager('GET', '/api/manager/overview')).status, 401);
  assert.equal((await state.reception('GET', '/api/reception/state')).status, 401);
});

test('örnek otelle kurulum: örnek veriler gelir, tek düğmeyle silinir', async () => {
  const m = makeClient();
  const r = await m('POST', '/api/setup', {
    hotel: { hotelName: 'Örnek Deneme Oteli' },
    passwords: { reception: 'res1234', housekeeping: 'kat1234', manager: 'pat1234' },
    sample: true,
  });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const rec = makeClient();
  await rec('POST', '/api/login', { role: 'reception', password: 'res1234' });
  const st = await rec('GET', '/api/reception/state');
  assert.equal(st.data.sample, true);
  assert.equal(st.data.rooms.length, 6);
  assert.ok(st.data.bookings.length >= 8);
  assert.equal(st.data.settings.hotelName, 'Örnek Deneme Oteli', 'kullanıcının yazdığı otel adı korunur');
  // örnek kayıtlar kural dışı değil: hiçbir odada aynı gece iki kayıt yok
  const holding = st.data.bookings.filter((b) => ['request', 'booked', 'in_house'].includes(b.status));
  for (let i = 0; i < holding.length; i++) {
    for (let j = i + 1; j < holding.length; j++) {
      const a = holding[i], b = holding[j];
      if (a.roomId === b.roomId && a.checkIn < b.checkOut && b.checkIn < a.checkOut) {
        assert.fail(`örnek veri çakışıyor: ${a.guestName} / ${b.guestName}`);
      }
    }
  }
  const wipe = await m('POST', '/api/manager/wipe', { target: 'bookings' });
  assert.equal(wipe.status, 200);
  const st2 = await rec('GET', '/api/reception/state');
  assert.equal(st2.data.bookings.length, 0);
  assert.equal(st2.data.sample, false);
  assert.equal(Object.keys(st2.data.housekeeping).length, 0);
});

test('programın hiçbir yerinde "müşteri" yazmaz', () => {
  const bad = [];
  const files = [];
  const walk = (dir, depth = 0) => {
    if (depth > 4) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === 'node_modules' || e.isDirectory() && e.name.startsWith('.')) continue; // .git, .numex gibi araç klasörleri program değildir
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, depth + 1);
      else if (/\.(js|html|css|md|json|txt|mjs)$/.test(e.name) && e.name !== 'package-lock.json') files.push(p);
    }
  };
  walk(ROOT);
  assert.ok(files.length > 5);
  for (const f of files) {
    if (f.includes(path.sep + 'test' + path.sep)) continue; // testin kendisi bu kuralı arıyor
    const text = fs.readFileSync(f, 'utf8');
    if (/müşteri/i.test(text)) bad.push(path.relative(ROOT, f));
  }
  assert.deepEqual(bad, [], 'yasak kelime bulunan dosyalar: ' + bad.join(', '));
});
