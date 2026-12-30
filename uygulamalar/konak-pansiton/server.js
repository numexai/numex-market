// Konak — sunucu. Bağımlılık yok; Node 20+ ile çalışır:  node server.js
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as R from './lib/rules.js';
import { Store, defaultSettings } from './lib/store.js';
import { hashPassword, verifyPassword, newToken, newId } from './lib/auth.js';
import { SAMPLE_ROOMS, SAMPLE_EXTRAS, sampleSettingsPatch, buildSampleBookings } from './lib/sample.js';
import { buildReport } from './lib/report.js';
import { buildXls } from './lib/xls.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4310);
const HOST = process.env.HOST || '0.0.0.0';
const DATA_DIR = process.env.KONAK_DATA_DIR || path.join(__dirname, 'data');
const PUBLIC_DIR = path.join(__dirname, 'public');
const ROLES = ['reception', 'housekeeping', 'manager'];
const ROLE_LABEL = { reception: 'Resepsiyon', housekeeping: 'Kat görevlisi', manager: 'Patron' };

const store = new Store(DATA_DIR);
store.load();

const sessions = new Map(); // sid -> { role, at }
const sseClients = new Set();
const loginFails = new Map(); // ip -> { n, until }

class HttpError extends Error {
  constructor(status, message, code = 'ERR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}
const fail = (status, message, code) => {
  throw new HttpError(status, message, code);
};

function broadcast(scope, msg) {
  const payload = JSON.stringify({ t: 'update', scope, msg: msg || null, at: Date.now() });
  for (const res of sseClients) {
    try {
      res.write(`data: ${payload}\n\n`);
    } catch {
      sseClients.delete(res);
    }
  }
}

// ---------- yardımcılar ----------
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}

function parseCookies(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function readJson(req, limit = 4 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new HttpError(413, 'Gönderilen veri çok büyük.', 'TOO_BIG'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new HttpError(400, 'Geçersiz JSON gövdesi.', 'BAD_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function getRole(req) {
  const cookies = parseCookies(req.headers.cookie || '');
  const s = sessions.get(cookies.konak_sid);
  return s ? s.role : null;
}

function setSessionCookie(res, sid) {
  res.setHeader('Set-Cookie', `konak_sid=${sid}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${60 * 60 * 24 * 14}`);
}

function publicSettings(s) {
  return {
    hotelName: s.hotelName,
    tagline_tr: s.tagline_tr,
    tagline_en: s.tagline_en,
    description_tr: s.description_tr,
    description_en: s.description_en,
    logo: s.logo,
    color: s.color,
    phone: s.phone,
    email: s.email,
    address: s.address,
    mapUrl: s.mapUrl,
    currency: s.currency,
    checkInTime: s.checkInTime,
    checkOutTime: s.checkOutTime,
    weekendNights: s.weekendNights,
    weekendUplift: s.weekendUplift,
    childFreeUnder: s.childFreeUnder,
    childHalfUntil: s.childHalfUntil,
    longStayNights: s.longStayNights,
    longStayDiscount: s.longStayDiscount,
    cancelFreeDays: s.cancelFreeDays,
    cancelFeeNights: s.cancelFeeNights,
    extras: s.extras || [],
    siteEnabled: s.siteEnabled !== false,
  };
}

function publicRoom(r) {
  return {
    id: r.id,
    code: r.code,
    name_tr: r.name_tr,
    name_en: r.name_en || r.name_tr,
    type_tr: r.type_tr,
    type_en: r.type_en || r.type_tr,
    capacity: r.capacity,
    basePrice: r.basePrice,
    floor: r.floor,
    size: r.size,
    beds_tr: r.beds_tr || '',
    beds_en: r.beds_en || '',
    features_tr: r.features_tr || [],
    features_en: r.features_en || [],
    description_tr: r.description_tr || '',
    description_en: r.description_en || '',
    photos: r.photos || [],
    active: r.active !== false,
  };
}

function normalizeRoom(input, idx = 0) {
  const name = String(input.name_tr || input.name || '').trim();
  if (!name) fail(400, 'Oda adı boş olamaz.');
  const basePrice = Number(input.basePrice);
  if (!Number.isFinite(basePrice) || basePrice < 0) fail(400, `"${name}" odasının fiyatı geçersiz.`);
  const capacity = Math.max(1, Math.min(12, parseInt(input.capacity, 10) || 2));
  const arr = (v) =>
    (Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : [])
      .map((x) => String(x).trim())
      .filter(Boolean)
      .slice(0, 12);
  return {
    id: input.id || 'rm-' + newId(),
    code: String(input.code || '').trim().slice(0, 12) || String(101 + idx),
    name_tr: name,
    name_en: String(input.name_en || '').trim().slice(0, 60) || name,
    type_tr: String(input.type_tr || '').trim().slice(0, 80) || 'Oda',
    type_en: String(input.type_en || '').trim().slice(0, 80) || 'Room',
    capacity,
    basePrice: R.round2(basePrice),
    floor: parseInt(input.floor, 10) || 1,
    size: Number(input.size) || 0,
    beds_tr: String(input.beds_tr || '').trim().slice(0, 120),
    beds_en: String(input.beds_en || '').trim().slice(0, 120),
    features_tr: arr(input.features_tr),
    features_en: arr(input.features_en),
    description_tr: String(input.description_tr || '').trim().slice(0, 600),
    description_en: String(input.description_en || '').trim().slice(0, 600),
    photos: (Array.isArray(input.photos) ? input.photos : [])
      .map((p) => String(p).trim())
      .filter((p) => /^(\/|https?:\/\/|data:image\/)/.test(p))
      .slice(0, 4),
    active: input.active !== false,
  };
}

function normalizeExtras(input) {
  if (!Array.isArray(input)) return [];
  const out = [];
  for (const e of input.slice(0, 40)) {
    const name = String(e.name_tr || '').trim().slice(0, 60);
    if (!name) continue;
    out.push({
      id: e.id || 'ex-' + newId(),
      name_tr: name,
      name_en: String(e.name_en || '').trim().slice(0, 60) || name,
      price: R.round2(Math.max(0, Number(e.price) || 0)),
      unit: e.unit === 'gece' ? 'gece' : 'adet',
    });
  }
  return out;
}

function nextRef(checkIn) {
  const year = (checkIn || R.todayISO()).slice(0, 4);
  return `K-${year}-${1000 + store.nextSeq()}`;
}

function getRoom(id) {
  const room = store.data.rooms.find((r) => r.id === id);
  if (!room) fail(404, 'Oda bulunamadı.');
  return room;
}

function getBooking(id) {
  const b = store.data.bookings.find((x) => x.id === id);
  if (!b) fail(404, 'Kayıt bulunamadı.');
  return b;
}

function parseChildren(v) {
  if (Array.isArray(v)) return v.map((x) => Number(x)).filter((x) => Number.isFinite(x));
  if (typeof v === 'string' && v.trim()) return v.split(',').map((x) => Number(x.trim())).filter((x) => Number.isFinite(x));
  return [];
}

function validateGuests(adults, children, room) {
  if (!Number.isInteger(adults) || adults < 1) fail(400, 'En az bir yetişkin gerekli.');
  for (const a of children) {
    if (!Number.isFinite(a) || a < 0 || a > 17) fail(400, 'Çocuk yaşı 0–17 olmalı.');
  }
  const total = adults + children.length;
  if (room && total > room.capacity) {
    fail(400, `${room.code} numaralı oda en fazla ${room.capacity} misafir alır (şu an ${total} kişi).`, 'CAPACITY');
  }
}

function createBooking(data, { status, source }) {
  const db = store.data;
  const room = getRoom(data.roomId);
  const checkIn = R.assertISODate(data.checkIn, 'Giriş tarihi');
  const checkOut = R.assertISODate(data.checkOut, 'Çıkış tarihi');
  const children = parseChildren(data.children);
  const adults = Number(data.adults) || 1;
  validateGuests(adults, children, room);
  R.nightsBetween(checkIn, checkOut);
  const conflict = R.findConflict(db.bookings, { roomId: room.id, checkIn, checkOut });
  if (conflict) {
    fail(
      409,
      `${room.code} numaralı oda ${R.formatDate(conflict.checkIn)}–${R.formatDate(conflict.checkOut)} arası dolu (${conflict.guestName || 'kayıt'}).`,
      'CONFLICT'
    );
  }
  const booking = {
    id: 'bk-' + newId(),
    ref: nextRef(checkIn),
    roomId: room.id,
    guestName: String(data.guestName || '').trim().slice(0, 80),
    phone: String(data.phone || '').trim().slice(0, 40),
    email: String(data.email || '').trim().slice(0, 120),
    note: String(data.note || '').trim().slice(0, 500),
    adults,
    children,
    checkIn,
    checkOut,
    status: status || 'booked',
    source: source || 'reception',
    rate: R.resolveRate(room, db.settings),
    extras: [],
    payments: [],
    createdAt: new Date().toISOString(),
  };
  db.bookings.push(booking);
  store.save();
  return booking;
}

/** Grup kaydı: tek çatı (group) + her oda için ayrı bir kayıt (leg). Hepsi doğrulanmadan hiçbiri yazılmaz. */
function createGroup(data) {
  const db = store.data;
  const name = String(data.name || '').trim().slice(0, 80);
  if (name.length < 2) fail(400, 'Grup adı gerekli.');
  const items = Array.isArray(data.rooms) ? data.rooms : [];
  if (items.length < 2) fail(400, 'Grup kaydı için en az iki oda seçin.');
  if (items.length > 20) fail(400, 'Bir grup kaydında en çok 20 oda olabilir.');
  const phone = String(data.phone || '').trim().slice(0, 40);
  const email = String(data.email || '').trim().slice(0, 120);
  const note = String(data.note || '').trim().slice(0, 500);

  const draft = [];
  for (const it of items) {
    const room = getRoom(it.roomId);
    const checkIn = R.assertISODate(it.checkIn, 'Giriş tarihi');
    const checkOut = R.assertISODate(it.checkOut, 'Çıkış tarihi');
    const children = parseChildren(it.children);
    const adults = Number(it.adults) || 1;
    validateGuests(adults, children, room);
    if (!R.nightsBetween(checkIn, checkOut).length) fail(400, 'Çıkış tarihi girişten sonra olmalı.');
    const conflictExisting = R.findConflict(db.bookings, { roomId: room.id, checkIn, checkOut });
    if (conflictExisting) {
      fail(
        409,
        `${room.code} numaralı oda ${R.formatDate(conflictExisting.checkIn)}–${R.formatDate(conflictExisting.checkOut)} arası dolu (${conflictExisting.guestName || 'kayıt'}).`,
        'CONFLICT'
      );
    }
    const conflictInGroup = R.findConflict(draft, { roomId: room.id, checkIn, checkOut });
    if (conflictInGroup) {
      fail(409, `${room.code} numaralı oda aynı grup içinde iki kez, çakışan tarihlerle seçilmiş.`, 'CONFLICT');
    }
    // NUMEX-DÜZELTME (2026-12-30): Grup içi çakışma denetimi için taslak satırlar findConflict'e veriliyor ama status alanı yoktu; findConflict yalnız booked/request/in_house durumlarını odayı tutan saydığı için aynı odanın grup içinde iki kez çakışan seçilmesi 200 dönüyordu.
    draft.push({ id: 'new-' + (draft.length + 1), roomId: room.id, room, checkIn, checkOut, adults, children, status: 'booked' });
  }

  const now = new Date().toISOString();
  const group = { id: 'gr-' + newId(), ref: nextRef(draft[0].checkIn), name, phone, email, note, extras: [], payments: [], createdAt: now };
  const legs = draft.map((d) => ({
    id: 'bk-' + newId(),
    ref: group.ref,
    groupId: group.id,
    roomId: d.room.id,
    guestName: name,
    phone,
    email,
    note,
    adults: d.adults,
    children: d.children,
    checkIn: d.checkIn,
    checkOut: d.checkOut,
    status: 'booked',
    source: 'reception',
    rate: R.resolveRate(d.room, db.settings),
    extras: [],
    payments: [],
    createdAt: now,
  }));
  db.groups = db.groups || [];
  db.groups.push(group);
  db.bookings.push(...legs);
  store.save();
  return { group, legs };
}

function applySample(db, today) {
  db.groups = [];
  Object.assign(db.settings, sampleSettingsPatch());
  db.settings.extras = SAMPLE_EXTRAS.map((x) => ({ ...x }));
  db.rooms = SAMPLE_ROOMS.map((r) => ({ ...r, photos: [...r.photos], features_tr: [...r.features_tr], features_en: [...r.features_en] }));
  const s = buildSampleBookings(db.settings, today);
  db.bookings = s.bookings;
  db.housekeeping = s.housekeeping;
  db.setup.sample = true;
  db.seq = db.bookings.length + 1000;
}

// ---------- yönlendirme ----------
const routes = [];
function route(method, pattern, roles, handler) {
  const keys = [];
  const re = new RegExp(
    '^' +
      pattern.replace(/:[^/]+/g, (m) => {
        keys.push(m.slice(1));
        return '([^/]+)';
      }) +
      '$'
  );
  routes.push({ method, re, keys, roles, handler });
}

// ----- kurulum -----
route('GET', '/api/setup/status', 'public', () => {
  const db = store.data;
  return { completed: !!db.setup.completed, sample: !!db.setup.sample, hotelName: db.settings.hotelName, rooms: db.rooms.length };
});

route('POST', '/api/setup', 'setup', ({ body, res }) => {
  const db = store.data;
  const hotel = body.hotel || {};
  const hotelName = String(hotel.hotelName || '').trim().slice(0, 80);
  if (!hotelName) fail(400, 'Otel adı gerekli.');
  const passwords = body.passwords || {};
  for (const role of ROLES) {
    const pw = String(passwords[role] || '');
    if (pw.length < 4) fail(400, `${ROLE_LABEL[role]} şifresi en az 4 karakter olmalı.`);
  }
  const s = db.settings;
  s.hotelName = hotelName;
  s.tagline_tr = String(hotel.tagline_tr || s.tagline_tr).slice(0, 140);
  s.tagline_en = String(hotel.tagline_en || s.tagline_en).slice(0, 140);
  s.color = /^#[0-9a-fA-F]{6}$/.test(hotel.color || '') ? hotel.color : s.color;
  s.logo = typeof hotel.logo === 'string' && (hotel.logo === '' || /^data:image\//.test(hotel.logo) || hotel.logo.startsWith('/')) ? hotel.logo : '';
  s.phone = String(hotel.phone || '').slice(0, 40);
  s.email = String(hotel.email || '').slice(0, 120);
  s.address = String(hotel.address || '').slice(0, 200);

  const rules = body.rules || {};
  for (const [key, min, max] of [
    ['weekendUplift', 0, 200],
    ['childFreeUnder', 0, 17],
    ['childHalfUntil', 0, 17],
    ['longStayNights', 1, 60],
    ['longStayDiscount', 0, 90],
    ['cancelFreeDays', 0, 60],
    ['cancelFeeNights', 1, 10],
  ]) {
    if (rules[key] !== undefined) {
      const v = Number(rules[key]);
      if (!Number.isFinite(v) || v < min || v > max) fail(400, `Ayar aralık dışı: ${key}`);
      s[key] = v;
    }
  }
  if (s.childHalfUntil < s.childFreeUnder) fail(400, 'Yarı ücret başlangıcı, ücretsiz sınırından küçük olamaz.');
  if (Array.isArray(rules.weekendNights)) s.weekendNights = rules.weekendNights.map(Number).filter((n) => n >= 0 && n <= 6);
  if (rules.checkInTime) s.checkInTime = String(rules.checkInTime).slice(0, 5);
  if (rules.checkOutTime) s.checkOutTime = String(rules.checkOutTime).slice(0, 5);

  for (const role of ROLES) s.staff[role] = hashPassword(String(passwords[role]));

  if (body.sample) {
    applySample(db, R.todayISO());
    // örnek otelde otel adı kullanıcının yazdığı adla kalır
    s.hotelName = hotelName;
  } else {
    const rooms = Array.isArray(body.rooms) ? body.rooms : [];
    if (!rooms.length) fail(400, 'En az bir oda eklemelisiniz (ya da örnek otelle başlayın).');
    db.rooms = rooms.map((r, i) => normalizeRoom(r, i));
    db.bookings = [];
    db.housekeeping = {};
    db.setup.sample = false;
  }
  if (Array.isArray(body.extras)) s.extras = normalizeExtras(body.extras);
  db.setup.completed = true;
  store.save();

  const sid = newToken();
  sessions.set(sid, { role: 'manager', at: Date.now() });
  setSessionCookie(res, sid);
  broadcast('setup', 'Kurulum tamamlandı');
  return { ok: true, role: 'manager' };
});

// ----- oturum -----
route('POST', '/api/login', 'public', ({ req, res, body }) => {
  const db = store.data;
  if (!db.setup.completed) fail(409, 'Kurulum henüz tamamlanmadı.', 'SETUP');
  const role = String(body.role || '');
  if (!ROLES.includes(role)) fail(400, 'Geçersiz ekran.');
  const ip = req.socket.remoteAddress || 'x';
  const now = Date.now();
  const f = loginFails.get(ip);
  if (f && f.until > now && f.n >= 10) fail(429, 'Çok fazla hatalı deneme. Bir dakika sonra tekrar deneyin.');
  const ok = verifyPassword(String(body.password || ''), db.settings.staff?.[role]);
  if (!ok) {
    loginFails.set(ip, { n: f && f.until > now ? f.n + 1 : 1, until: now + 60000 });
    fail(401, 'Şifre hatalı.');
  }
  loginFails.delete(ip);
  const sid = newToken();
  sessions.set(sid, { role, at: now });
  setSessionCookie(res, sid);
  return { role };
});

route('POST', '/api/logout', 'public', ({ req, res }) => {
  const cookies = parseCookies(req.headers.cookie || '');
  if (cookies.konak_sid) sessions.delete(cookies.konak_sid);
  res.setHeader('Set-Cookie', 'konak_sid=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0');
  return { ok: true };
});

route('GET', '/api/me', 'public', ({ req }) => {
  const role = getRole(req);
  return { role, setupCompleted: !!store.data.setup.completed };
});

// ----- tanıtım sitesi -----
route('GET', '/api/public/site', 'public', () => {
  const db = store.data;
  if (!db.setup.completed) return { setupCompleted: false };
  return {
    setupCompleted: true,
    sample: !!db.setup.sample,
    hotel: publicSettings(db.settings),
    rooms: db.rooms.filter((r) => r.active !== false).map(publicRoom),
    today: R.todayISO(),
  };
});

route('GET', '/api/public/availability', 'public', ({ query }) => {
  const db = store.data;
  const checkIn = R.assertISODate(query.checkIn, 'Giriş tarihi');
  const checkOut = R.assertISODate(query.checkOut, 'Çıkış tarihi');
  const nights = R.nightsBetween(checkIn, checkOut);
  if (!nights.length) fail(400, 'Çıkış tarihi girişten sonra olmalı.');
  const adults = Math.max(1, parseInt(query.adults, 10) || 2);
  const children = parseChildren(query.children);
  const today = R.todayISO();
  if (checkIn < today) fail(400, 'Giriş tarihi bugünden önce olamaz.');

  const rooms = db.rooms.filter((r) => r.active !== false);
  const items = rooms.map((room) => {
    const tooSmall = adults + children.length > room.capacity;
    const conflict = R.findConflict(db.bookings, { roomId: room.id, checkIn, checkOut });
    const available = !tooSmall && !conflict;
    let price = null;
    if (available) {
      const p = R.priceStay({ rate: R.resolveRate(room, db.settings), checkIn, checkOut, adults, children });
      price = { total: p.total, subtotal: p.subtotal, discount: p.discount, longStay: p.longStay, nights: p.nightCount, perNightAvg: p.perNightAvg };
    }
    return { room: publicRoom(room), available, reason: tooSmall ? 'capacity' : conflict ? 'booked' : null, price };
  });
  return { checkIn, checkOut, nights: nights.length, adults, children, items };
});

route('POST', '/api/public/request', 'public', ({ body }) => {
  const db = store.data;
  if (!db.setup.completed) fail(409, 'Kurulum tamamlanmadı.', 'SETUP');
  const name = String(body.guestName || '').trim();
  const phone = String(body.phone || '').trim();
  const email = String(body.email || '').trim();
  if (name.length < 2) fail(400, 'Ad soyad gerekli.');
  if (!phone && !email) fail(400, 'Size ulaşabilmemiz için telefon ya da e-posta gerekli.');
  const today = R.todayISO();
  if (String(body.checkIn) < today) fail(400, 'Giriş tarihi bugünden önce olamaz.');
  const b = createBooking(
    { ...body, guestName: name, phone, email, note: String(body.note || '').slice(0, 500) },
    { status: 'request', source: 'site' }
  );
  const room = getRoom(b.roomId);
  broadcast('bookings', `Yeni kayıt isteği: ${b.guestName}, ${room.code} ${room.name_tr}, ${R.formatDate(b.checkIn)}–${R.formatDate(b.checkOut)}`);
  return { ok: true, ref: b.ref };
});

// ----- resepsiyon -----
route('GET', '/api/reception/state', ['reception'], () => {
  const db = store.data;
  return {
    today: R.todayISO(),
    settings: publicSettings(db.settings),
    rooms: db.rooms.map(publicRoom),
    bookings: db.bookings,
    groups: db.groups || [],
    housekeeping: db.housekeeping,
    sample: !!db.setup.sample,
  };
});

route('POST', '/api/reception/bookings', ['reception'], ({ body }) => {
  const name = String(body.guestName || '').trim();
  if (name.length < 2) fail(400, 'Misafir adı gerekli.');
  const status = body.status === 'request' ? 'request' : 'booked';
  const b = createBooking({ ...body, guestName: name }, { status, source: 'reception' });
  const room = getRoom(b.roomId);
  broadcast('bookings', `Yeni kayıt: ${b.guestName}, ${room.code}, ${R.formatDate(b.checkIn)}–${R.formatDate(b.checkOut)}`);
  return { ok: true, booking: b };
});

route('PATCH', '/api/reception/bookings/:id', ['reception'], ({ params, body }) => {
  const db = store.data;
  const b = getBooking(params.id);
  if (['cancelled', 'checked_out', 'no_show'].includes(b.status)) fail(400, 'Kapanmış kayıt değiştirilemez.');

  const newRoomId = body.roomId ?? b.roomId;
  const newRoom = getRoom(newRoomId);
  const newCheckIn = body.checkIn ? R.assertISODate(body.checkIn, 'Giriş tarihi') : b.checkIn;
  const newCheckOut = body.checkOut ? R.assertISODate(body.checkOut, 'Çıkış tarihi') : b.checkOut;
  const newAdults = body.adults !== undefined ? Number(body.adults) : b.adults;
  const newChildren = body.children !== undefined ? parseChildren(body.children) : b.children || [];

  if (b.status === 'in_house') {
    if (newCheckIn !== b.checkIn) fail(400, 'Konaklayan misafirin giriş tarihi değiştirilemez.');
    if (newCheckOut < b.checkOut) fail(400, 'Konaklayan misafirin çıkış tarihi yalnız uzatılabilir.');
    if (newRoomId !== b.roomId && R.roomCleanState(db.housekeeping, newRoomId) === 'dirty') {
      fail(409, `${newRoom.code} numaralı oda kirli; misafir temizlenmeden taşınamaz.`, 'ROOM_DIRTY');
    }
  }
  if (newCheckIn >= newCheckOut) fail(400, 'Çıkış tarihi girişten sonra olmalı.');
  validateGuests(newAdults, newChildren, newRoom);
  R.nightsBetween(newCheckIn, newCheckOut);
  const conflict = R.findConflict(db.bookings, { id: b.id, roomId: newRoomId, checkIn: newCheckIn, checkOut: newCheckOut });
  if (conflict) {
    fail(
      409,
      `Çakışma: ${newRoom.code} numaralı oda ${R.formatDate(conflict.checkIn)}–${R.formatDate(conflict.checkOut)} arası dolu (${conflict.guestName || 'kayıt'}).`,
      'CONFLICT'
    );
  }

  const roomChanged = newRoomId !== b.roomId;
  const datesChanged = newCheckIn !== b.checkIn || newCheckOut !== b.checkOut;
  const guestsChanged = newAdults !== b.adults || JSON.stringify(newChildren) !== JSON.stringify(b.children || []);

  b.roomId = newRoomId;
  b.checkIn = newCheckIn;
  b.checkOut = newCheckOut;
  b.adults = newAdults;
  b.children = newChildren;
  for (const k of ['guestName', 'phone', 'email', 'note']) {
    if (body[k] !== undefined) b[k] = String(body[k]).trim().slice(0, k === 'note' ? 500 : 120);
  }
  if (b.status === 'booked' && body.status === 'request') b.status = 'request';
  if (roomChanged) {
    b.rate = R.resolveRate(newRoom, db.settings);
    if (b.status === 'request') b.source = b.source || 'reception';
  }
  b.updatedAt = new Date().toISOString();
  store.save();
  const detail = roomChanged
    ? `${b.guestName} → ${newRoom.code} numaralı odaya taşındı`
    : datesChanged
      ? `${b.guestName} → ${R.formatDate(newCheckIn)}–${R.formatDate(newCheckOut)}`
      : `${b.guestName} güncellendi`;
  broadcast('bookings', detail);
  return { ok: true, booking: b, recalculated: roomChanged || datesChanged || guestsChanged };
});

route('POST', '/api/reception/bookings/:id/confirm', ['reception'], ({ params }) => {
  const b = getBooking(params.id);
  if (b.status !== 'request') fail(400, 'Yalnız istek durumundaki kayıt onaylanabilir.');
  const conflict = R.findConflict(store.data.bookings, { id: b.id, roomId: b.roomId, checkIn: b.checkIn, checkOut: b.checkOut });
  if (conflict) fail(409, 'Bu tarihlerde oda başka bir kayıt tarafından tutuluyor.', 'CONFLICT');
  b.status = 'booked';
  b.confirmedAt = new Date().toISOString();
  store.save();
  broadcast('bookings', `İstek onaylandı: ${b.guestName}`);
  return { ok: true, booking: b };
});

route('POST', '/api/reception/bookings/:id/checkin', ['reception'], ({ params }) => {
  const db = store.data;
  const b = getBooking(params.id);
  if (!['booked', 'request'].includes(b.status)) fail(400, 'Bu kayıt giriş için uygun değil.');
  const room = getRoom(b.roomId);
  if (R.roomCleanState(db.housekeeping, b.roomId) === 'dirty') {
    fail(409, `${room.code} numaralı oda kirli. Önce kat görevlisi temizlik yapmalı.`, 'ROOM_DIRTY');
  }
  const conflict = R.findConflict(db.bookings, { id: b.id, roomId: b.roomId, checkIn: b.checkIn, checkOut: b.checkOut });
  if (conflict) fail(409, 'Oda bu tarihlerde başka bir kayıtla dolu.', 'CONFLICT');
  b.status = 'in_house';
  b.checkInAt = new Date().toISOString();
  store.save();
  broadcast('bookings', `Giriş: ${b.guestName}, ${room.code}`);
  broadcast('housekeeping');
  return { ok: true, booking: b };
});

route('POST', '/api/reception/bookings/:id/checkout', ['reception'], ({ params }) => {
  const db = store.data;
  const b = getBooking(params.id);
  if (b.status !== 'in_house') fail(400, 'Yalnız konaklayan misafirin çıkışı yapılabilir.');
  const room = getRoom(b.roomId);
  const now = new Date();
  const today = R.todayISO(now);
  b.status = 'checked_out';
  b.checkedOutAt = now.toISOString();
  b.stayEnd = today > b.checkIn && today < b.checkOut ? today : b.checkOut;
  db.housekeeping[b.roomId] = { status: 'dirty', at: now.toISOString(), by: 'Resepsiyon' };
  store.save();
  const folio = R.buildFolio({ booking: b, room, settings: db.settings });
  broadcast('bookings', `Çıkış: ${b.guestName}, ${room.code} — oda kirli`);
  broadcast('housekeeping');
  return { ok: true, booking: b, folio };
});

route('POST', '/api/reception/bookings/:id/cancel', ['reception'], ({ params }) => {
  const db = store.data;
  const b = getBooking(params.id);
  if (!['request', 'booked'].includes(b.status)) fail(400, 'Yalnız rezerve ya da istek kaydı iptal edilebilir.');
  const room = getRoom(b.roomId);
  const today = R.todayISO();
  let fee = 0;
  let reason = '';
  let daysBefore = null;
  if (b.status === 'booked') {
    const folio = R.buildFolio({ booking: b, room, settings: db.settings });
    const res = R.cancellationFee({ price: folio.price, checkIn: b.checkIn, today, settings: db.settings });
    fee = res.fee;
    reason = res.reason;
    daysBefore = res.daysBefore;
  } else {
    reason = 'Kayıt isteği olduğu için iptal bedeli yok.';
  }
  b.status = 'cancelled';
  b.cancelledAt = new Date().toISOString();
  b.cancelFee = fee;
  b.cancelReason = reason;
  store.save();
  broadcast('bookings', `İptal: ${b.guestName}, ${room.code}${fee ? ` — iptal bedeli ${R.formatMoney(fee, db.settings.currency)}` : ' — iptal bedeli yok'}`);
  return { ok: true, booking: b, fee, reason, daysBefore };
});

route('DELETE', '/api/reception/bookings/:id', ['reception'], ({ params }) => {
  const db = store.data;
  const b = getBooking(params.id);
  const hasMoney = (b.payments || []).length > 0 || (b.extras || []).length > 0;
  if (b.status !== 'request' && !(b.status === 'booked' && !hasMoney)) {
    fail(400, 'Ödeme veya eklemesi olan ya da başlamış kayıt silinemez; iptal edin.');
  }
  db.bookings = db.bookings.filter((x) => x.id !== b.id);
  if (b.groupId) {
    const leftover = db.bookings.filter((x) => x.groupId === b.groupId);
    if (!leftover.length) db.groups = (db.groups || []).filter((g) => g.id !== b.groupId);
  }
  store.save();
  broadcast('bookings', `Kayıt silindi: ${b.guestName}`);
  return { ok: true };
});

route('GET', '/api/reception/bookings/:id/folio', ['reception'], ({ params }) => {
  const db = store.data;
  const b = getBooking(params.id);
  const room = db.rooms.find((r) => r.id === b.roomId) || { code: '?', name_tr: 'Silinmiş oda', basePrice: 0 };
  const folio = R.buildFolio({ booking: b, room, settings: db.settings });
  const g = b.groupId ? (db.groups || []).find((x) => x.id === b.groupId) : null;
  return {
    booking: b,
    room: publicRoom(room),
    folio,
    group: g ? { id: g.id, ref: g.ref, name: g.name, roomCount: db.bookings.filter((x) => x.groupId === g.id).length } : null,
    housekeeping: R.roomCleanState(db.housekeeping, b.roomId),
    today: R.todayISO(),
    hotel: publicSettings(db.settings),
  };
});

route('POST', '/api/reception/bookings/:id/extras', ['reception'], ({ params, body }) => {
  const db = store.data;
  const b = getBooking(params.id);
  if (b.groupId) fail(400, 'Grup kaydında ekleme ve ödeme grup hesabına (tek hesap) işlenir.', 'GROUP_FOLIO');
  if (['cancelled'].includes(b.status)) fail(400, 'İptal edilmiş kayda ekleme yapılamaz.');
  let name_tr, name_en, unitPrice, unit, extraId = null;
  if (body.extraId) {
    const ex = (db.settings.extras || []).find((x) => x.id === body.extraId);
    if (!ex) fail(404, 'Böyle bir ekleme tanımı yok.');
    extraId = ex.id;
    name_tr = ex.name_tr;
    name_en = ex.name_en || ex.name_tr;
    unitPrice = ex.price;
    unit = ex.unit;
  } else {
    name_tr = String(body.name || '').trim().slice(0, 60);
    name_en = name_tr;
    if (!name_tr) fail(400, 'Eklemenin adı gerekli.');
    unitPrice = Number(body.unitPrice);
    if (!Number.isFinite(unitPrice) || unitPrice < 0) fail(400, 'Ek kalemin tutarı geçersiz.');
    unit = body.unit === 'gece' ? 'gece' : 'adet';
  }
  const qty = Math.max(1, parseInt(body.qty, 10) || 1);
  const line = {
    id: 'ln-' + newId(),
    extraId,
    name_tr,
    name_en,
    qty,
    unitPrice: R.round2(unitPrice),
    unit,
    date: body.date && R.isISODate(body.date) ? body.date : R.todayISO(),
  };
  b.extras = b.extras || [];
  b.extras.push(line);
  store.save();
  broadcast('bookings', `${b.guestName}: ekleme — ${name_tr} × ${qty}`);
  return { ok: true, line };
});

route('DELETE', '/api/reception/bookings/:id/extras/:lineId', ['reception'], ({ params }) => {
  const b = getBooking(params.id);
  b.extras = (b.extras || []).filter((x) => x.id !== params.lineId);
  store.save();
  broadcast('bookings', `${b.guestName}: ekleme silindi`);
  return { ok: true };
});

route('POST', '/api/reception/bookings/:id/payments', ['reception'], ({ params, body }) => {
  const b = getBooking(params.id);
  if (b.groupId) fail(400, 'Grup kaydında ekleme ve ödeme grup hesabına (tek hesap) işlenir.', 'GROUP_FOLIO');
  const amount = Number(body.amount);
  if (!Number.isFinite(amount) || amount <= 0) fail(400, 'Ödeme tutarı sıfırdan büyük olmalı.');
  const methods = ['nakit', 'kart', 'havale', 'online'];
  const method = methods.includes(body.method) ? body.method : 'nakit';
  const p = {
    id: 'pay-' + newId(),
    date: body.date && R.isISODate(body.date) ? body.date : R.todayISO(),
    amount: R.round2(amount),
    method,
    note: String(body.note || '').slice(0, 120),
  };
  b.payments = b.payments || [];
  b.payments.push(p);
  store.save();
  broadcast('bookings', `${b.guestName}: ödeme alındı ${R.formatMoney(amount, store.data.settings.currency)}`);
  return { ok: true, payment: p };
});

route('DELETE', '/api/reception/bookings/:id/payments/:pid', ['reception'], ({ params }) => {
  const b = getBooking(params.id);
  b.payments = (b.payments || []).filter((x) => x.id !== params.pid);
  store.save();
  broadcast('bookings', `${b.guestName}: ödeme kaydı silindi`);
  return { ok: true };
});

// ----- grup kayıtları: tek çatı, çok oda, tek hesap -----
function getGroup(id) {
  const g = (store.data.groups || []).find((x) => x.id === id);
  if (!g) fail(404, 'Grup kaydı bulunamadı.');
  return g;
}

function groupFolioView(g) {
  const db = store.data;
  const roomsById = new Map(db.rooms.map((r) => [r.id, r]));
  const legs = db.bookings.filter((b) => b.groupId === g.id);
  const folio = R.buildGroupFolio({ group: g, legs, roomsById, settings: db.settings });
  return {
    group: g,
    legs: legs.map((b) => {
      const room = roomsById.get(b.roomId) || { id: b.roomId, code: '?', name_tr: 'Silinmiş oda', basePrice: 0, capacity: 0 };
      return { booking: b, room: publicRoom(room), housekeeping: R.roomCleanState(db.housekeeping, b.roomId) };
    }),
    folio,
    today: R.todayISO(),
    hotel: publicSettings(db.settings),
  };
}

route('POST', '/api/reception/groups', ['reception'], ({ body }) => {
  const { group, legs } = createGroup(body);
  const roomsById = new Map(store.data.rooms.map((r) => [r.id, r]));
  const codes = legs.map((l) => roomsById.get(l.roomId).code).join(', ');
  broadcast('bookings', `Yeni grup kaydı: ${group.name} — ${legs.length} oda (${codes})`);
  return { ok: true, group, legs };
});

route('GET', '/api/reception/groups/:id/folio', ['reception'], ({ params }) => groupFolioView(getGroup(params.id)));

route('POST', '/api/reception/groups/:id/extras', ['reception'], ({ params, body }) => {
  const db = store.data;
  const g = getGroup(params.id);
  let name_tr, name_en, unitPrice, unit, extraId = null;
  if (body.extraId) {
    const ex = (db.settings.extras || []).find((x) => x.id === body.extraId);
    if (!ex) fail(404, 'Böyle bir ekleme tanımı yok.');
    extraId = ex.id;
    name_tr = ex.name_tr;
    name_en = ex.name_en || ex.name_tr;
    unitPrice = ex.price;
    unit = ex.unit;
  } else {
    name_tr = String(body.name || '').trim().slice(0, 60);
    name_en = name_tr;
    if (!name_tr) fail(400, 'Eklemenin adı gerekli.');
    unitPrice = Number(body.unitPrice);
    if (!Number.isFinite(unitPrice) || unitPrice < 0) fail(400, 'Ek kalemin tutarı geçersiz.');
    unit = body.unit === 'gece' ? 'gece' : 'adet';
  }
  const qty = Math.max(1, parseInt(body.qty, 10) || 1);
  const line = {
    id: 'ln-' + newId(),
    extraId,
    name_tr,
    name_en,
    qty,
    unitPrice: R.round2(unitPrice),
    unit,
    date: body.date && R.isISODate(body.date) ? body.date : R.todayISO(),
  };
  g.extras = g.extras || [];
  g.extras.push(line);
  store.save();
  broadcast('bookings', `${g.name} (grup): ekleme — ${name_tr} × ${qty}`);
  return { ok: true, line };
});

route('DELETE', '/api/reception/groups/:id/extras/:lineId', ['reception'], ({ params }) => {
  const g = getGroup(params.id);
  g.extras = (g.extras || []).filter((x) => x.id !== params.lineId);
  store.save();
  broadcast('bookings', `${g.name} (grup): ekleme silindi`);
  return { ok: true };
});

route('POST', '/api/reception/groups/:id/payments', ['reception'], ({ params, body }) => {
  const g = getGroup(params.id);
  const amount = Number(body.amount);
  if (!Number.isFinite(amount) || amount <= 0) fail(400, 'Ödeme tutarı sıfırdan büyük olmalı.');
  const methods = ['nakit', 'kart', 'havale', 'online'];
  const method = methods.includes(body.method) ? body.method : 'nakit';
  const p = {
    id: 'pay-' + newId(),
    date: body.date && R.isISODate(body.date) ? body.date : R.todayISO(),
    amount: R.round2(amount),
    method,
    note: String(body.note || '').slice(0, 120),
  };
  g.payments = g.payments || [];
  g.payments.push(p);
  store.save();
  broadcast('bookings', `${g.name} (grup): ödeme alındı ${R.formatMoney(amount, store.data.settings.currency)}`);
  return { ok: true, payment: p };
});

route('DELETE', '/api/reception/groups/:id/payments/:pid', ['reception'], ({ params }) => {
  const g = getGroup(params.id);
  g.payments = (g.payments || []).filter((x) => x.id !== params.pid);
  store.save();
  broadcast('bookings', `${g.name} (grup): ödeme kaydı silindi`);
  return { ok: true };
});

// ----- kat görevlisi -----
route('GET', '/api/hk/state', ['housekeeping'], () => {
  const db = store.data;
  const today = R.todayISO();
  const rooms = db.rooms
    .filter((r) => r.active !== false)
    .map((r) => publicRoom(r));
  const info = {};
  for (const r of rooms) {
    const inHouse = db.bookings.find((b) => b.roomId === r.id && b.status === 'in_house');
    const arriving = db.bookings.find((b) => b.roomId === r.id && (b.status === 'booked' || b.status === 'request') && b.checkIn === today);
    info[r.id] = {
      guest: inHouse ? inHouse.guestName : null,
      checkOut: inHouse ? inHouse.checkOut : null,
      arrivingToday: arriving ? arriving.guestName : null,
    };
  }
  return {
    today,
    hotelName: db.settings.hotelName,
    color: db.settings.color,
    logo: db.settings.logo,
    rooms,
    housekeeping: db.housekeeping,
    info,
  };
});

route('POST', '/api/hk/room/:id', ['housekeeping'], ({ params, body }) => {
  const db = store.data;
  const room = getRoom(params.id);
  const status = body.status === 'dirty' ? 'dirty' : 'clean';
  db.housekeeping[room.id] = { status, at: new Date().toISOString(), by: 'Kat görevlisi' };
  store.save();
  broadcast('housekeeping', `${room.code} numaralı oda ${status === 'clean' ? 'temiz' : 'kirli'} işaretlendi`);
  broadcast('bookings');
  return { ok: true, status };
});

// ----- patron -----
route('GET', '/api/manager/overview', ['manager'], ({ query }) => {
  const db = store.data;
  const today = R.todayISO();
  const from = R.isISODate(query.from) ? query.from : today;
  const to = R.isISODate(query.to) ? query.to : today;
  const report = buildReport(db, from, to);
  const dirty = db.rooms.filter((r) => R.roomCleanState(db.housekeeping, r.id) === 'dirty').length;
  const activeBookings = db.bookings.filter((b) => ['request', 'booked', 'in_house'].includes(b.status));
  return {
    today,
    report,
    dirty,
    counts: {
      rooms: db.rooms.filter((r) => r.active !== false).length,
      inHouse: db.bookings.filter((b) => b.status === 'in_house').length,
      arrivingToday: db.bookings.filter((b) => b.status === 'booked' && b.checkIn === today).length,
      departingToday: db.bookings.filter((b) => b.status === 'in_house' && b.checkOut === today).length,
      requests: db.bookings.filter((b) => b.status === 'request').length,
      active: activeBookings.length,
    },
    settings: publicSettings(db.settings),
    rooms: db.rooms.map(publicRoom),
    sample: !!db.setup.sample,
    extras: db.settings.extras || [],
  };
});

route('PUT', '/api/manager/settings', ['manager'], ({ body }) => {
  const db = store.data;
  const s = db.settings;
  // NUMEX-DÜZELTME (2026-12-30): Geçersiz ayar isteği 400 dönse de alanları önce asıl ayarlara yazıyordu (ör. childFreeUnder=10, childHalfUntil=8 bellekte kalıyordu) ve sonraki fiyat hesapları bozuluyordu. Doğrulama artık kopya üzerinde, kayıt tek seferde.
  // NUMEX-DÜZELTME (2026-12-30): Doğrulama başarısız olduğunda (ör. çocuk yaşları ters) alanlar çoktan asıl ayarlara yazılmış kalıyordu; 400 dönse de bellek bozuk kalıyordu. Önce kopyada doğrula, sonra tek seferde yaz.
  const next = { ...s, extras: [...(s.extras || [])] };
  const str = (v, max) => String(v ?? '').trim().slice(0, max);
  if (body.hotelName !== undefined) {
    const name = str(body.hotelName, 80);
    if (!name) fail(400, 'Otel adı boş olamaz.');
    next.hotelName = name;
  }
  for (const k of ['tagline_tr', 'tagline_en']) if (body[k] !== undefined) next[k] = str(body[k], 140);
  for (const k of ['description_tr', 'description_en']) if (body[k] !== undefined) next[k] = str(body[k], 1200);
  for (const k of ['phone', 'email', 'address', 'mapUrl']) if (body[k] !== undefined) next[k] = str(body[k], 200);
  if (body.currency !== undefined) next.currency = str(body.currency, 4) || '₺';
  if (body.color !== undefined) {
    if (!/^#[0-9a-fA-F]{6}$/.test(body.color)) fail(400, 'Renk #RRGGBB biçiminde olmalı.');
    next.color = body.color;
  }
  if (body.logo !== undefined) {
    const logo = String(body.logo || '');
    if (logo !== '' && !/^(data:image\/(png|jpeg|webp|svg\+xml);base64,|\/)/.test(logo)) fail(400, 'Logo resmi geçersiz.');
    if (logo.length > 2_500_000) fail(400, 'Logo 2 MB\u2019tan büyük olamaz.');
    next.logo = logo;
  }
  for (const k of ['checkInTime', 'checkOutTime']) {
    if (body[k] !== undefined) {
      if (!/^\d{1,2}:\d{2}$/.test(body[k])) fail(400, 'Saat biçimi SS:DD olmalı.');
      next[k] = body[k];
    }
  }
  const nums = {
    weekendUplift: [0, 200],
    childFreeUnder: [0, 17],
    childHalfUntil: [0, 17],
    longStayNights: [1, 60],
    longStayDiscount: [0, 90],
    cancelFreeDays: [0, 60],
    cancelFeeNights: [1, 10],
  };
  for (const [k, [min, max]] of Object.entries(nums)) {
    if (body[k] !== undefined) {
      const v = Number(body[k]);
      if (!Number.isFinite(v) || v < min || v > max) fail(400, `Ayar aralık dışı: ${k} (${min}–${max}).`);
      next[k] = v;
    }
  }
  if (next.childHalfUntil < next.childFreeUnder) fail(400, 'Yarı ücret yaş sınırı, ücretsiz yaş sınırından küçük olamaz.');
  if (body.weekendNights !== undefined) {
    if (!Array.isArray(body.weekendNights)) fail(400, 'Hafta sonu geceleri liste olmalı.');
    next.weekendNights = [...new Set(body.weekendNights.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))];
  }
  if (body.siteEnabled !== undefined) next.siteEnabled = !!body.siteEnabled;
  if (body.extras !== undefined) next.extras = normalizeExtras(body.extras);

  // hepsi geçti → asıl ayarlara yaz
  Object.assign(s, next);
  store.save();
  broadcast('settings', 'Ayarlar güncellendi');
  return { ok: true, settings: publicSettings(s) };
});

route('POST', '/api/manager/rooms', ['manager'], ({ body }) => {
  const db = store.data;
  const room = normalizeRoom(body, db.rooms.length);
  if (db.rooms.some((r) => r.code === room.code)) fail(400, `${room.code} numaralı oda zaten var.`);
  db.rooms.push(room);
  store.save();
  broadcast('settings', `${room.code} numaralı oda eklendi`);
  return { ok: true, room: publicRoom(room) };
});

route('PATCH', '/api/manager/rooms/:id', ['manager'], ({ params, body }) => {
  const db = store.data;
  const room = getRoom(params.id);
  const merged = normalizeRoom({ ...room, ...body, id: room.id }, 0);
  if (db.rooms.some((r) => r.id !== room.id && r.code === merged.code)) fail(400, `${merged.code} numaralı oda zaten var.`);
  Object.assign(room, merged);
  store.save();
  broadcast('settings', `${room.code} numaralı oda güncellendi`);
  return { ok: true, room: publicRoom(room) };
});

route('DELETE', '/api/manager/rooms/:id', ['manager'], ({ params }) => {
  const db = store.data;
  const room = getRoom(params.id);
  const holding = db.bookings.filter((b) => b.roomId === room.id && ['request', 'booked', 'in_house'].includes(b.status));
  if (holding.length) fail(400, `${room.code} numaralı odanın ${holding.length} açık kaydı var; önce onları taşıyın ya da iptal edin.`);
  db.rooms = db.rooms.filter((r) => r.id !== room.id);
  delete db.housekeeping[room.id];
  store.save();
  broadcast('settings', `${room.code} numaralı oda silindi`);
  return { ok: true };
});

route('PUT', '/api/manager/staff', ['manager'], ({ body }) => {
  const role = String(body.role || '');
  if (!ROLES.includes(role)) fail(400, 'Geçersiz rol.');
  const pw = String(body.password || '');
  if (pw.length < 4) fail(400, 'Şifre en az 4 karakter olmalı.');
  store.data.settings.staff[role] = hashPassword(pw);
  store.save();
  broadcast('settings', `${ROLE_LABEL[role]} şifresi değiştirildi`);
  return { ok: true };
});

route('GET', '/api/manager/backup', ['manager'], ({ res }) => {
  const payload = { app: 'konak', version: 1, exportedAt: new Date().toISOString(), data: store.data };
  const filename = `konak-yedek-${R.todayISO()}.json`;
  res.writeHead(200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload, null, 1));
  return null;
});

route('POST', '/api/manager/restore', ['manager'], ({ body }) => {
  const data = body.data;
  if (!data || typeof data !== 'object' || data.app !== 'konak') fail(400, 'Bu dosya bir Konak yedeği değil.');
  if (!Array.isArray(data.rooms) || !Array.isArray(data.bookings) || !data.settings || typeof data.settings !== 'object') {
    fail(400, 'Yedek dosyası eksik ya da bozuk.');
  }
  for (const r of data.rooms) {
    if (!r || typeof r !== 'object' || !r.id || !r.name_tr) fail(400, 'Yedekteki oda kayıtları bozuk.');
  }
  for (const b of data.bookings) {
    if (!b || typeof b !== 'object' || !b.id || !b.roomId || !R.isISODate(b.checkIn) || !R.isISODate(b.checkOut)) {
      fail(400, 'Yedekteki rezervasyon kayıtları bozuk.');
    }
  }
  const restored = {
    ...data,
    app: 'konak',
    version: 1,
    settings: { ...defaultSettings(), ...data.settings, staff: data.settings.staff || store.data.settings.staff },
    housekeeping: data.housekeeping || {},
    setup: { completed: true, sample: !!data.setup?.sample },
  };
  store.replace(restored);
  broadcast('all', 'Yedek geri yüklendi');
  return { ok: true, rooms: restored.rooms.length, bookings: restored.bookings.length };
});

route('POST', '/api/manager/wipe', ['manager'], ({ body }) => {
  const db = store.data;
  const target = body.target === 'all' ? 'all' : 'bookings';
  if (target === 'all') {
    store.reset();
    sessions.clear();
    broadcast('all', 'Tüm veriler sıfırlandı');
    return { ok: true, target, setupCompleted: false };
  }
  db.bookings = [];
  db.groups = [];
  db.housekeeping = {};
  db.setup.sample = false;
  store.save();
  broadcast('all', 'Bütün kayıtlar silindi');
  return { ok: true, target };
});

route('POST', '/api/manager/sample', ['manager'], () => {
  const db = store.data;
  if (db.rooms.length || db.bookings.length) fail(400, 'Örnek oteli yüklemek için önce mevcut odaları ve kayıtları silin.');
  applySample(db, R.todayISO());
  store.save();
  broadcast('all', 'Örnek otel yüklendi');
  return { ok: true };
});

route('GET', '/api/manager/export.xls', ['manager'], ({ query, res }) => {
  const db = store.data;
  const today = R.todayISO();
  const from = R.isISODate(query.from) ? query.from : today;
  const to = R.isISODate(query.to) ? query.to : today;
  const rep = buildReport(db, from, to);
  const cur = db.settings.currency || '₺';

  const summaryRows = [
    [{ v: `${db.settings.hotelName} — Günlük Özet`, s: 'title' }],
    [{ v: `${R.formatDate(from)} – ${R.formatDate(to)}` }],
    [],
    ['Tarih', 'Gün', 'Dolu oda', 'Toplam oda', 'Doluluk %', 'Konaklama', 'Ekstralar', 'İptal bedeli', 'Toplam gelir', 'Tahsilat', 'Giriş', 'Çıkış'].map((v) => ({ v, s: 'hdr' })),
    ...rep.days.map((d) => [
      R.formatDate(d.date),
      R.DAY_NAMES_TR[d.dow],
      d.occupied,
      d.roomsTotal,
      { v: d.occupancyPct, s: 'pct' },
      { v: d.accommodation, s: 'money' },
      { v: d.extras, s: 'money' },
      { v: d.cancellation, s: 'money' },
      { v: d.revenue, s: 'money' },
      { v: d.payments, s: 'money' },
      d.arrivals,
      d.departures,
    ]),
    [],
    [
      { v: 'TOPLAM', s: 'b' },
      '',
      rep.totals.roomNights,
      rep.totals.capacity,
      { v: rep.totals.occupancyPct, s: 'pct' },
      { v: rep.totals.accommodation, s: 'money' },
      { v: rep.totals.extras, s: 'money' },
      { v: rep.totals.cancellation, s: 'money' },
      { v: rep.totals.revenue, s: 'money' },
      { v: rep.totals.payments, s: 'money' },
      rep.totals.arrivals,
      rep.totals.departures,
    ],
  ];

  const roomRows = [
    [{ v: 'Oda Gelirleri', s: 'title' }],
    [{ v: `${R.formatDate(from)} – ${R.formatDate(to)}` }],
    [],
    ['Oda', 'Oda adı', 'Satılan gece', 'Konaklama', 'Ekstralar', 'Toplam'].map((v) => ({ v, s: 'hdr' })),
    ...rep.rooms.map((r) => [r.code, r.name, r.nights, { v: r.accommodation, s: 'money' }, { v: r.extras, s: 'money' }, { v: r.total, s: 'money' }]),
  ];

  const roomById = new Map(db.rooms.map((r) => [r.id, r]));
  const bookingRows = [
    [{ v: 'Kayıtlar', s: 'title' }],
    [{ v: `Dönem içinde kalan ya da giriş yapan kayıtlar (${R.formatDate(from)} – ${R.formatDate(to)})` }],
    [],
    ['Referans', 'Misafir', 'Oda', 'Giriş', 'Çıkış', 'Gece', 'Yetişkin', 'Çocuk', 'Durum', 'Konaklama', 'Ekstralar', 'İptal bedeli', 'Toplam', 'Ödenen', 'Kalan'].map((v) => ({ v, s: 'hdr' })),
  ];
  for (const b of db.bookings) {
    if (b.status === 'cancelled' && !(b.cancelledAt && b.cancelledAt.slice(0, 10) >= from && b.cancelledAt.slice(0, 10) <= to)) continue;
    if (b.status !== 'cancelled' && !(b.checkIn <= to && b.checkOut >= from)) continue;
    const room = roomById.get(b.roomId) || { code: '?', name_tr: '—', basePrice: 0 };
    const f = R.buildFolio({ booking: b, room, settings: db.settings });
    bookingRows.push([
      b.ref || b.id,
      b.guestName,
      `${room.code} ${room.name_tr}`,
      R.formatDate(b.checkIn),
      R.formatDate(b.checkOut),
      f.nights,
      b.adults,
      (b.children || []).length ? (b.children || []).map((a) => `${a} yaş`).join(', ') : 0,
      R.statusLabel(b.status),
      { v: f.accommodation, s: 'money' },
      { v: f.extrasTotal, s: 'money' },
      { v: f.cancelFee, s: 'money' },
      { v: f.charges, s: 'money' },
      { v: f.paid, s: 'money' },
      { v: f.balance, s: 'money' },
    ]);
  }

  const xml = buildXls([
    { name: 'Günlük Özet', rows: summaryRows, widths: [90, 80, 60, 60, 65, 90, 90, 90, 90, 90, 50, 50] },
    { name: 'Oda Gelirleri', rows: roomRows, widths: [50, 120, 80, 90, 90, 90] },
    { name: 'Kayıtlar', rows: bookingRows, widths: [80, 130, 110, 70, 70, 40, 55, 70, 80, 90, 80, 80, 90, 90, 90] },
  ]);

  res.writeHead(200, {
    'Content-Type': 'application/vnd.ms-excel; charset=utf-8',
    'Content-Disposition': `attachment; filename="konak-rapor-${from}_${to}.xls"`,
    'Cache-Control': 'no-store',
  });
  res.end('\ufeff' + xml);
  return null;
});

// ---------- statik dosyalar ----------
function serveStatic(pathname, res) {
  let rel = pathname;
  if (rel === '/' ) rel = '/index.html';
  else if (rel === '/panel' || rel === '/resepsiyon') rel = '/app.html';
  else if (rel === '/kurulum') rel = '/kurulum.html';
  else if (rel === '/satis') rel = '/satis.html';
  const filePath = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Yasak');
  }
  fs.readFile(filePath, (err, buf) => {
    if (err) {
      const notFound = path.join(PUBLIC_DIR, '404.html');
      fs.readFile(notFound, (e2, b2) => {
        if (e2) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          return res.end('Sayfa bulunamadı');
        }
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(b2);
      });
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    // NUMEX-DÜZELTME (2026-12-30): HTML/JS/CSS 5 dakika önbellekte kalıyordu; güncelleme sonrası tarayıcı eski kodu çalıştırıyordu. Kod dosyaları artık no-cache, görseller önbellekte.
    const noCache = ext === '.html' || ext === '.js' || ext === '.css';
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': noCache ? 'no-cache' : 'public, max-age=300' });
    res.end(buf);
  });
}

// ---------- HTTP ----------
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    // NUMEX-DÜZELTME (2026-12-30): Bozuk yüzde kodlamalı istek decodeURIComponent'i patlatıp günlüğe URIError yığıyordu.
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      pathname = url.pathname; // bozuk yüzde kodlaması günlüğe URIError basmasın
    }

    if (req.method === 'GET' && pathname === '/api/events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      res.write(': bağlantı açık\n\n');
      sseClients.add(res);
      req.on('close', () => sseClients.delete(res));
      return;
    }

    if (!pathname.startsWith('/api/')) {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405);
        return res.end();
      }
      return serveStatic(pathname, res);
    }

    const role = getRole(req);
    for (const r of routes) {
      if (r.method !== req.method) continue;
      const m = r.re.exec(pathname);
      if (!m) continue;

      if (r.roles === 'setup') {
        if (store.data.setup.completed) fail(409, 'Kurulum zaten tamamlandı.', 'SETUP_DONE');
      } else if (r.roles !== 'public') {
        if (!role || !r.roles.includes(role)) {
          fail(401, role ? 'Bu ekranı görme yetkiniz yok.' : 'Önce giriş yapın.', 'AUTH');
        }
      }

      const params = {};
      r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
      const query = Object.fromEntries(url.searchParams.entries());
      const body = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) ? await readJson(req) : {};
      const out = await r.handler({ req, res, params, query, body, role });
      if (out !== null && out !== undefined && !res.headersSent) sendJson(res, 200, out);
      else if (out === undefined && !res.headersSent) sendJson(res, 200, { ok: true });
      return;
    }
    fail(404, 'Uç nokta bulunamadı.', 'NOTFOUND');
  } catch (err) {
    if (res.headersSent) {
      try {
        res.end();
      } catch {}
      return;
    }
    if (err instanceof HttpError) {
      sendJson(res, err.status, { error: err.message, code: err.code });
    } else if (err instanceof R.RuleError) {
      sendJson(res, 400, { error: err.message, code: err.code });
    } else {
      console.error('Beklenmeyen hata:', err);
      sendJson(res, 500, { error: 'Beklenmeyen sunucu hatası.', code: 'INTERNAL' });
    }
  }
});

setInterval(() => {
  for (const res of sseClients) {
    try {
      res.write(': ping\n\n');
    } catch {
      sseClients.delete(res);
    }
  }
}, 20000).unref();

server.listen(PORT, HOST, () => {
  console.log(`Konak çalışıyor: http://localhost:${PORT}`);
  if (!store.data.setup.completed) console.log(`İlk kurulum: http://localhost:${PORT}/kurulum`);
});

export { server };
