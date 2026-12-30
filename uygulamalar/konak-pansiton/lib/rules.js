// Konak — otel kuralları (saf fonksiyonlar, hiçbir G/Ç yok; test edilebilir)

export class RuleError extends Error {
  constructor(message, code = 'RULE') {
    super(message);
    this.code = code;
  }
}

export const DAY_NAMES_TR = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export const DAY_NAMES_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const MONTHS_TR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Kayıt tutan (odayı meşgul eden) durumlar. checked_out / cancelled / no_show odayı tutmaz. */
export const HOLDING_STATUSES = ['request', 'booked', 'in_house'];

export const STATUS_LABEL_TR = {
  request: 'İstek',
  booked: 'Rezerve',
  in_house: 'Konaklıyor',
  checked_out: 'Çıkış yaptı',
  cancelled: 'İptal',
  no_show: 'Gelmedi',
};

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

export function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function isISODate(s) {
  if (typeof s !== 'string' || !ISO_RE.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function assertISODate(s, label = 'Tarih') {
  if (!isISODate(s)) throw new RuleError(`${label} geçersiz (GG.AA.YYYY bekleniyordu).`, 'DATE');
  return s;
}

export function toUTC(iso) {
  return Date.parse(iso + 'T00:00:00Z');
}

export function addDays(iso, n) {
  return new Date(toUTC(iso) + n * 86400000).toISOString().slice(0, 10);
}

export function diffDays(fromIso, toIso) {
  return Math.round((toUTC(toIso) - toUTC(fromIso)) / 86400000);
}

/** 0 = Pazar ... 5 = Cuma, 6 = Cumartesi */
export function dow(iso) {
  return new Date(toUTC(iso)).getUTCDay();
}

export function todayISO(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** 2026-12-30 -> 30.12.2026 */
export function formatDate(iso) {
  if (!isISODate(iso)) return '';
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

/** 1250 -> "1.250,00 ₺" */
export function formatMoney(n, symbol = '₺') {
  const v = Number.isFinite(Number(n)) ? Number(n) : 0;
  const neg = v < 0;
  const [int, dec] = Math.abs(v).toFixed(2).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${neg ? '-' : ''}${grouped},${dec} ${symbol}`;
}

/** [checkIn, checkOut) yarım açık aralığın geceleri: giriş gecesi dahil, çıkış gecesi hariç. */
export function nightsBetween(checkIn, checkOut) {
  assertISODate(checkIn, 'Giriş tarihi');
  assertISODate(checkOut, 'Çıkış tarihi');
  // NUMEX-DÜZELTME (2026-12-30): Ters tarih aralığı (çıkış < giriş) sessizce boş gece listesi dönüyordu; fiyat 0 çıkabilirdi. Artık açık hata veriyor.
  if (checkOut < checkIn) throw new RuleError('Çıkış tarihi giriş tarihinden önce olamaz.', 'DATES');
  const out = [];
  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) {
    out.push(d);
    if (out.length > 366) throw new RuleError('Kalış süresi 366 geceden uzun olamaz.', 'DATE');
  }
  return out;
}

/** İki yarım açık aralık aynı geceyi paylaşıyor mu? Çıkış günü = başka misafirin giriş günü olabilir. */
export function overlaps(aIn, aOut, bIn, bOut) {
  return aIn < bOut && bIn < aOut;
}

export function resolveRate(room, settings) {
  return {
    basePrice: round2(Number(room?.basePrice) || 0),
    weekendNights: Array.isArray(settings.weekendNights) ? settings.weekendNights.map(Number) : [5, 6],
    weekendUplift: Number(settings.weekendUplift) || 0,
    childFreeUnder: Number(settings.childFreeUnder) || 0,
    childHalfUntil: Number(settings.childHalfUntil) || 0,
    longStayNights: Number(settings.longStayNights) || 0,
    longStayDiscount: Number(settings.longStayDiscount) || 0,
  };
}

/** 6 yaşından küçük: ücretsiz; 6–12 yaş (12 dahil): yarı; 12 yaşından büyük: tam. */
export function childTier(age, rate) {
  const a = Number(age);
  if (!Number.isFinite(a) || a < 0) return 'free';
  if (a < rate.childFreeUnder) return 'free';
  if (a <= rate.childHalfUntil) return 'half';
  return 'full';
}

export function childUnits(age, rate) {
  const tier = childTier(age, rate);
  return tier === 'free' ? 0 : tier === 'half' ? 0.5 : 1;
}

/**
 * Konaklama fiyatı. Fiyat kişi başı geceliktir; Cuma ve Cumartesi geceleri zamlanır;
 * 7 gece ve üstünde toplamdan indirim düşülür.
 */
export function priceStay({ rate, checkIn, checkOut, adults, children = [], room }) {
  const r = rate || resolveRate(room, {});
  const nights = nightsBetween(checkIn, checkOut);
  if (!nights.length) throw new RuleError('Çıkış tarihi girişten en az bir gün sonra olmalı.', 'DATES');
  if (!Number.isInteger(adults) || adults < 1) throw new RuleError('En az bir yetişkin gerekli.', 'GUESTS');
  if (!Array.isArray(children)) throw new RuleError('Çocuk yaşları liste olmalı.', 'GUESTS');
  for (const age of children) {
    if (!Number.isFinite(Number(age)) || Number(age) < 0 || Number(age) > 17) {
      throw new RuleError('Çocuk yaşı 0–17 arasında olmalı.', 'GUESTS');
    }
  }

  const units = adults + children.reduce((sum, age) => sum + childUnits(age, r), 0);

  const lines = nights.map((date) => {
    const wd = dow(date);
    const weekend = r.weekendNights.includes(wd);
    const upliftPct = weekend ? r.weekendUplift : 0;
    return {
      date,
      dow: wd,
      weekend,
      upliftPct,
      perNight: round2(units * r.basePrice * (1 + upliftPct / 100)),
    };
  });

  const subtotal = round2(lines.reduce((s, l) => s + l.perNight, 0));
  const longStay = r.longStayNights > 0 && nights.length >= r.longStayNights && r.longStayDiscount > 0;
  const discount = longStay ? round2((subtotal * r.longStayDiscount) / 100) : 0;
  const total = round2(subtotal - discount);

  // İndirimi gecelere oranla dağıt (raporlarda gece bazlı gelir için)
  for (const l of lines) {
    l.net = subtotal > 0 ? round2(l.perNight - (discount * l.perNight) / subtotal) : 0;
  }

  return {
    nightCount: nights.length,
    nights: lines,
    adults,
    children: children.map((age) => ({ age: Number(age), tier: childTier(age, r), units: childUnits(age, r) })),
    units,
    basePrice: r.basePrice,
    subtotal,
    longStay,
    discount,
    total,
    // NUMEX-DÜZELTME (2026-12-30): Tanıtım sitesindeki boş oda aramasında "gecelik ortalama" 0,00 ₺ görünüyordu; priceStay çıktısında perNightAvg alanı yoktu, sunucu undefined dönüyordu.
    perNightAvg: round2(total / nights.length),
  };
}

/** İptal eden misafirden alınacak ücret: girişe cancelFreeDays günden az kaldıysa bir gecelik ücret. */
export function cancellationFee({ price, checkIn, today, settings }) {
  const daysBefore = diffDays(today, checkIn);
  const freeDays = Number(settings?.cancelFreeDays) || 0;
  if (daysBefore >= freeDays) {
    return { fee: 0, daysBefore, free: true, reason: `Girişe ${daysBefore} gün var; ücretsiz iptal süresi (${freeDays} gün) dolmadı.` };
  }
  const feeNights = Math.max(1, Number(settings?.cancelFeeNights) || 1);
  const perNight = price.nights[0]?.perNight ?? 0;
  return {
    fee: round2(perNight * feeNights),
    daysBefore,
    free: false,
    reason: `Girişe ${daysBefore} gün kaldı; ${feeNights} gecelik ücret iptal bedeli olarak alınır.`,
  };
}

/** Oda meşgul mü? Verilen kayıtlar arasında aynı oda, aynı gece var mı? */
export function findConflict(bookings, { id = null, roomId, checkIn, checkOut }) {
  for (const b of bookings) {
    if (id && b.id === id) continue;
    if (b.roomId !== roomId) continue;
    if (!HOLDING_STATUSES.includes(b.status)) continue;
    if (overlaps(checkIn, checkOut, b.checkIn, b.checkOut)) return b;
  }
  return null;
}

export function roomCleanState(housekeeping, roomId) {
  return housekeeping?.[roomId]?.status === 'dirty' ? 'dirty' : 'clean';
}

/** Rezervasyonun kalanı: konaklama + ekstralar + iptal bedeli; ödemeler düşülür. */
export function buildFolio({ booking, room, settings }) {
  const rate = booking.rate || resolveRate(room || { basePrice: 0 }, settings);
  // Erken çıkışta gerçek konaklanan geceler (stayEnd) faturalanır
  const effectiveEnd =
    booking.status === 'checked_out' && booking.stayEnd && booking.stayEnd > booking.checkIn && booking.stayEnd < booking.checkOut
      ? booking.stayEnd
      : booking.checkOut;
  const price = priceStay({
    rate,
    checkIn: booking.checkIn,
    checkOut: effectiveEnd,
    adults: booking.adults,
    children: booking.children || [],
  });
  const cancelled = booking.status === 'cancelled';
  const accommodation = cancelled ? 0 : price.total;
  const cancelFee = cancelled ? round2(Number(booking.cancelFee) || 0) : 0;
  const nightsCount = price.nightCount;

  const extras = (booking.extras || []).map((e) => ({
    ...e,
    amount: round2(Number(e.qty) * Number(e.unitPrice) * (e.unit === 'gece' ? nightsCount : 1)),
  }));
  const extrasTotal = round2(extras.reduce((s, e) => s + e.amount, 0));
  const charges = round2(accommodation + extrasTotal + cancelFee);
  const payments = booking.payments || [];
  const paid = round2(payments.reduce((s, p) => s + Number(p.amount), 0));
  const balance = round2(charges - paid);

  return { price, accommodation, cancelFee, extras, extrasTotal, charges, payments, paid, balance, nights: nightsCount, cancelled };
}

export function statusLabel(status) {
  return STATUS_LABEL_TR[status] || status;
}

/**
 * Grup hesabı: her odanın kendi konaklama ücreti (aynı kurallar: hafta sonu, çocuk, uzun konaklama)
 * ve iptal edilen odaların iptal bedelleri toplanır; ekstralar ve ödemeler grup çatısında tek hesaptır.
 * "gece" birimli ekstralar, gruptaki iptal edilmemiş odaların en uzun gece sayısına göre hesaplanır.
 */
export function buildGroupFolio({ group, legs, roomsById, settings }) {
  const legFolios = [];
  let accommodation = 0;
  let cancelFee = 0;
  let maxNights = 0;
  for (const b of legs || []) {
    const room = (roomsById && roomsById.get(b.roomId)) || { code: '?', name_tr: 'Silinmiş oda', basePrice: 0 };
    const folio = buildFolio({ booking: b, room, settings });
    legFolios.push({ booking: b, room, folio });
    accommodation = round2(accommodation + folio.accommodation);
    cancelFee = round2(cancelFee + folio.cancelFee);
    if (b.status !== 'cancelled') maxNights = Math.max(maxNights, folio.nights);
  }
  const nightsForExtras = maxNights || Math.max(1, ...legFolios.map((l) => l.folio.nights), 1);
  const extras = (group.extras || []).map((e) => ({
    ...e,
    nights: e.unit === 'gece' ? nightsForExtras : 1,
    amount: round2(Number(e.qty) * Number(e.unitPrice) * (e.unit === 'gece' ? nightsForExtras : 1)),
  }));
  const extrasTotal = round2(extras.reduce((s, e) => s + e.amount, 0));
  const charges = round2(accommodation + cancelFee + extrasTotal);
  const payments = group.payments || [];
  const paid = round2(payments.reduce((s, p) => s + Number(p.amount), 0));
  const balance = round2(charges - paid);
  return { legs: legFolios, accommodation, cancelFee, extras, extrasTotal, nights: nightsForExtras, charges, payments, paid, balance };
}
