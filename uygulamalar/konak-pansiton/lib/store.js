import fs from 'node:fs';
import path from 'node:path';

export function defaultSettings() {
  return {
    hotelName: 'Konak',
    tagline_tr: 'Eski bir taş konağın sıcaklığı, bugünün sadeliği',
    tagline_en: 'The warmth of an old stone mansion, today\u2019s simplicity',
    description_tr: '',
    description_en: '',
    logo: '',
    color: '#8a4b2a',
    phone: '',
    email: '',
    address: '',
    mapUrl: '',
    currency: '₺',
    checkInTime: '14:00',
    checkOutTime: '11:00',
    weekendNights: [5, 6],
    weekendUplift: 20,
    childFreeUnder: 6,
    childHalfUntil: 12,
    longStayNights: 7,
    longStayDiscount: 10,
    cancelFreeDays: 3,
    cancelFeeNights: 1,
    extras: [],
    siteEnabled: true,
    staff: { reception: '', housekeeping: '', manager: '' },
  };
}

export function emptyDb() {
  return {
    app: 'konak',
    version: 1,
    setup: { completed: false, sample: false },
    settings: defaultSettings(),
    rooms: [],
    bookings: [],
    groups: [],
    housekeeping: {},
    seq: 0,
    createdAt: new Date().toISOString(),
  };
}

export class Store {
  constructor(dir) {
    this.dir = dir;
    this.file = path.join(dir, 'db.json');
    this.data = emptyDb();
    this.exists = false;
  }

  load() {
    try {
      const raw = fs.readFileSync(this.file, 'utf8');
      const db = JSON.parse(raw);
      this.data = { ...emptyDb(), ...db };
      this.data.settings = { ...defaultSettings(), ...(db.settings || {}) };
      this.exists = true;
      return true;
    } catch {
      this.data = emptyDb();
      this.exists = false;
      return false;
    }
  }

  save() {
    fs.mkdirSync(this.dir, { recursive: true });
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 1), 'utf8');
    fs.renameSync(tmp, this.file);
    this.exists = true;
  }

  replace(db) {
    this.data = { ...emptyDb(), ...db };
    this.data.settings = { ...defaultSettings(), ...(db.settings || {}) };
    this.save();
  }

  reset() {
    this.data = emptyDb();
    this.save();
  }

  nextSeq() {
    this.data.seq = (this.data.seq || 0) + 1;
    return this.data.seq;
  }
}
