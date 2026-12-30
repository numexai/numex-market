import { addDays, dow, round2, buildFolio, buildGroupFolio, assertISODate, diffDays } from './rules.js';

export function effectiveEnd(booking) {
  if (booking.status === 'checked_out' && booking.stayEnd && booking.stayEnd > booking.checkIn && booking.stayEnd < booking.checkOut) {
    return booking.stayEnd;
  }
  return booking.checkOut;
}

const COUNTED = ['booked', 'in_house', 'checked_out'];

export function buildReport(db, from, to) {
  assertISODate(from, 'Başlangıç');
  assertISODate(to, 'Bitiş');
  if (to < from) throw new Error('Bitiş tarihi başlangıçtan önce olamaz.');
  if (diffDays(from, to) > 366) throw new Error('Rapor aralığı en çok bir yıl olabilir.');

  const rooms = db.rooms.filter((r) => r.active !== false);
  const roomById = new Map(db.rooms.map((r) => [r.id, r]));
  const dates = [];
  for (let d = from; d <= to; d = addDays(d, 1)) dates.push(d);

  const dayMap = new Map(
    dates.map((d) => [d, { date: d, dow: dow(d), roomsTotal: rooms.length, occupied: 0, accommodation: 0, extras: 0, cancellation: 0, payments: 0, arrivals: 0, departures: 0 }])
  );
  const roomStats = new Map(rooms.map((r) => [r.id, { roomId: r.id, code: r.code, name: r.name_tr, nights: 0, accommodation: 0, extras: 0, total: 0 }]));

  let outstanding = 0;
  let inHouseNow = 0;

  for (const b of db.bookings) {
    if (!COUNTED.includes(b.status)) continue;
    const room = roomById.get(b.roomId);
    if (!room) continue; // silinmiş oda
    const folio = buildFolio({ booking: b, room, settings: db.settings });
    // Grup odalarının bakiyesi, grubun ödemeleri düşülerek aşağıda bir kez eklenir.
    if (!b.groupId) outstanding = round2(outstanding + folio.balance);
    if (b.status === 'in_house') inHouseNow += 1;

    for (const line of folio.price.nights) {
      const day = dayMap.get(line.date);
      const rs = roomStats.get(b.roomId);
      if (day) {
        day.occupied += 1;
        day.accommodation = round2(day.accommodation + line.net);
      }
      if (rs && line.date >= from && line.date <= to) {
        rs.nights += 1;
        rs.accommodation = round2(rs.accommodation + line.net);
      }
    }
    for (const ex of folio.extras) {
      const day = dayMap.get(ex.date);
      const rs = roomStats.get(b.roomId);
      if (day) day.extras = round2(day.extras + ex.amount);
      if (rs && ex.date >= from && ex.date <= to) rs.extras = round2(rs.extras + ex.amount);
    }
    for (const p of folio.payments) {
      const day = dayMap.get(p.date);
      if (day) day.payments = round2(day.payments + p.amount);
    }
    if (b.checkIn >= from && b.checkIn <= to) {
      const day = dayMap.get(b.checkIn);
      if (day) day.arrivals += 1;
    }
    const end = effectiveEnd(b);
    if ((b.status === 'checked_out' || b.status === 'in_house') && end >= from && end <= to) {
      const day = dayMap.get(end);
      if (day) {
        day.departures += 1;
        if (b.status === 'checked_out' && b.stayEnd && b.stayEnd >= b.checkIn && b.stayEnd < b.checkOut) day.departures += 0; // erken çıkış sayıldı
      }
    }
  }

  // Grup hesapları: tek hesap, tek bakiye
  for (const g of db.groups || []) {
    const groupLegs = db.bookings.filter((x) => x.groupId === g.id);
    if (!groupLegs.length) continue;
    const gf = buildGroupFolio({ group: g, legs: groupLegs, roomsById: roomById, settings: db.settings });
    outstanding = round2(outstanding + gf.balance);
  }

  // İptal bedelleri tahakkuk tarihinde gelir yazılır
  for (const b of db.bookings) {
    if (b.status !== 'cancelled' || !b.cancelFee) continue;
    const d = (b.cancelledAt || '').slice(0, 10);
    const day = dayMap.get(d);
    if (day) day.cancellation = round2(day.cancellation + Number(b.cancelFee));
  }

  const days = dates.map((d) => {
    const day = dayMap.get(d);
    const revenue = round2(day.accommodation + day.extras + day.cancellation);
    return {
      ...day,
      revenue,
      occupancyPct: day.roomsTotal > 0 ? round2((day.occupied / day.roomsTotal) * 100) : 0,
    };
  });

  const roomRows = [...roomStats.values()].map((r) => ({ ...r, total: round2(r.accommodation + r.extras) })).sort((a, b) => b.total - a.total);

  const totals = {
    roomNights: days.reduce((s, d) => s + d.occupied, 0),
    capacity: days.reduce((s, d) => s + d.roomsTotal, 0),
    accommodation: round2(days.reduce((s, d) => s + d.accommodation, 0)),
    extras: round2(days.reduce((s, d) => s + d.extras, 0)),
    cancellation: round2(days.reduce((s, d) => s + d.cancellation, 0)),
    revenue: round2(days.reduce((s, d) => s + d.revenue, 0)),
    payments: round2(days.reduce((s, d) => s + d.payments, 0)),
    arrivals: days.reduce((s, d) => s + d.arrivals, 0),
    departures: days.reduce((s, d) => s + d.departures, 0),
    inHouseNow,
    outstanding: round2(outstanding),
  };
  totals.occupancyPct = totals.capacity > 0 ? round2((totals.roomNights / totals.capacity) * 100) : 0;

  return { from, to, days, rooms: roomRows, totals, best: roomRows[0] || null };
}
