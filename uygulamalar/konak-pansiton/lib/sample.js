// Örnek otel — kurulumda "örnek verilerle dene" seçilince yüklenir. Her şey örnektir, silinebilir.
import { addDays, nightsBetween, resolveRate, priceStay, cancellationFee, formatDate } from './rules.js';

export const SAMPLE_ROOMS = [
  {
    id: 'rm-zeytin',
    code: '101',
    name_tr: 'Zeytin',
    name_en: 'Olive',
    type_tr: 'Standart Çift Kişilik Oda',
    type_en: 'Standard Double Room',
    capacity: 2,
    basePrice: 1200,
    floor: 1,
    size: 22,
    beds_tr: '1 çift kişilik yatak',
    beds_en: '1 double bed',
    features_tr: ['Taş duvar', 'Klimalı', 'Özel banyo', 'Ücretsiz Wi-Fi'],
    features_en: ['Stone wall', 'Air conditioning', 'Private bathroom', 'Free Wi-Fi'],
    description_tr: 'Taş duvarların arasında sade, sıcak bir oda. Sokağa bakar, sabahları kuş sesiyle uyanırsınız.',
    description_en: 'A quiet, warm room between old stone walls. It faces the street and wakes you with birdsong.',
    photos: ['/foto/oda-zeytin.png'],
    active: true,
  },
  {
    id: 'rm-cinar',
    code: '102',
    name_tr: 'Çınar',
    name_en: 'Plane Tree',
    type_tr: 'Standart Çift Kişilik Oda',
    type_en: 'Standard Double Room',
    capacity: 2,
    basePrice: 1200,
    floor: 1,
    size: 20,
    beds_tr: '1 çift kişilik yatak',
    beds_en: '1 double bed',
    features_tr: ['Bahçe manzarası', 'Klimalı', 'Özel banyo', 'Ücretsiz Wi-Fi'],
    features_en: ['Garden view', 'Air conditioning', 'Private bathroom', 'Free Wi-Fi'],
    description_tr: 'Avludaki koca çınara bakan huzurlu bir oda.',
    description_en: 'A peaceful room looking onto the old plane tree in the courtyard.',
    photos: ['/foto/oda-zeytin.png'],
    active: true,
  },
  {
    id: 'rm-nar',
    code: '201',
    name_tr: 'Nar',
    name_en: 'Pomegranate',
    type_tr: 'Üç Kişilik Geniş Oda',
    type_en: 'Spacious Triple Room',
    capacity: 3,
    basePrice: 1500,
    floor: 2,
    size: 28,
    beds_tr: '3 tek kişilik yatak',
    beds_en: '3 single beds',
    features_tr: ['Üç yatak', 'Çalışma masası', 'Klimalı', 'Özel banyo'],
    features_en: ['Three beds', 'Desk', 'Air conditioning', 'Private bathroom'],
    description_tr: 'Arkadaş grubu ya da küçük aile için geniş, aydınlık oda.',
    description_en: 'A bright, roomy space for friends or a small family.',
    photos: ['/foto/oda-nar.png'],
    active: true,
  },
  {
    id: 'rm-asma',
    code: '202',
    name_tr: 'Asma',
    name_en: 'Vine',
    type_tr: 'Aile Odası',
    type_en: 'Family Room',
    capacity: 4,
    basePrice: 1800,
    floor: 2,
    size: 34,
    beds_tr: '1 çift kişilik + 2 tek kişilik yatak',
    beds_en: '1 double + 2 single beds',
    features_tr: ['Aileye uygun', 'Bebek yatağı talebe bağlı', 'Klimalı', 'Özel banyo'],
    features_en: ['Family friendly', 'Baby cot on request', 'Air conditioning', 'Private bathroom'],
    description_tr: 'Çocuklu aileler için düşünülmüş, ferah oda.',
    description_en: 'A roomy, family-friendly space with children in mind.',
    photos: ['/foto/oda-asma.png'],
    active: true,
  },
  {
    id: 'rm-cati',
    code: '301',
    name_tr: 'Çatı',
    name_en: 'Rooftop',
    type_tr: 'Çatı Katı Süit',
    type_en: 'Attic Suite',
    capacity: 2,
    basePrice: 2200,
    floor: 3,
    size: 36,
    beds_tr: '1 büyük çift kişilik yatak',
    beds_en: '1 king bed',
    features_tr: ['Ahşap tavan', 'Tavan penceresi', 'Lüküs banyo', 'Manzara'],
    features_en: ['Wooden ceiling', 'Skylight', 'Large bathroom', 'View'],
    description_tr: 'Ahşap kirişlerin altında, konağın en özel odası.',
    description_en: 'Under the wooden beams, the mansion\u2019s most special room.',
    photos: ['/foto/oda-cati.png'],
    active: true,
  },
  {
    id: 'rm-avlu',
    code: '302',
    name_tr: 'Avlu',
    name_en: 'Courtyard',
    type_tr: 'Avlu Manzaralı Oda',
    type_en: 'Courtyard View Room',
    capacity: 2,
    basePrice: 1400,
    floor: 3,
    size: 24,
    beds_tr: '1 çift kişilik yatak',
    beds_en: '1 double bed',
    features_tr: ['Avlu manzarası', 'Klimalı', 'Özel banyo', 'Sessiz'],
    features_en: ['Courtyard view', 'Air conditioning', 'Private bathroom', 'Quiet'],
    description_tr: 'Pencereden avlunun taşlarına ve fıskıyeye bakar.',
    description_en: 'The window looks over the courtyard stones and the small fountain.',
    photos: ['/foto/oda-avlu.png'],
    active: true,
  },
];

export const SAMPLE_EXTRAS = [
  { id: 'ex-minibar', name_tr: 'Minibar', name_en: 'Minibar', price: 150, unit: 'adet' },
  { id: 'ex-kahvalti', name_tr: 'Kahvaltı', name_en: 'Breakfast', price: 250, unit: 'gece' },
  { id: 'ex-aksam', name_tr: 'Akşam yemeği', name_en: 'Dinner', price: 450, unit: 'gece' },
  { id: 'ex-camasir', name_tr: 'Çamaşır yıkama', name_en: 'Laundry', price: 200, unit: 'adet' },
];

export function sampleSettingsPatch() {
  return {
    hotelName: 'Konak Örnek Otel',
    tagline_tr: 'Eski bir taş konağın sıcaklığı, bugünün sadeliği',
    tagline_en: 'The warmth of an old stone mansion, today\u2019s simplicity',
    description_tr:
      'Altı odalı, taş duvarlı küçük bir konak. Bu sayfadaki bütün bilgiler örnek otelden gelir; kendi otelinizi Ayarlar bölümünden yazarsınız.',
    description_en:
      'A small stone mansion with six rooms. Everything on this page comes from the sample hotel; you enter your own hotel in Settings.',
    address: 'Örnek Mahalle, Taş Sokak No: 1 (örnek adres)',
    phone: '',
    email: '',
    extras: SAMPLE_EXTRAS,
  };
}

/** Örnek rezervasyonlar: bugüne göre kurulur ki takvim hemen dolu görünsün. */
export function buildSampleBookings(settings, today) {
  const rooms = new Map(SAMPLE_ROOMS.map((r) => [r.id, r]));
  const mk = (roomId, patch) => {
    const room = rooms.get(roomId);
    return {
      id: 'sb-' + roomId + '-' + patch.tag,
      ref: '',
      roomId,
      guestName: '',
      phone: '',
      email: '',
      note: '',
      adults: 2,
      children: [],
      checkIn: today,
      checkOut: addDays(today, 1),
      status: 'booked',
      source: 'reception',
      rate: resolveRate(room, settings),
      extras: [],
      payments: [],
      createdAt: new Date().toISOString(),
      ...patch,
    };
  };
  const e = (id, qty, date) => {
    const ex = SAMPLE_EXTRAS.find((x) => x.id === id);
    return { id: 'ln-' + id + '-' + date, extraId: ex.id, name_tr: ex.name_tr, name_en: ex.name_en, qty, unitPrice: ex.price, unit: ex.unit, date };
  };
  const p = (amount, date, method, note = '') => ({ id: 'pay-' + date + '-' + amount, date, amount, method, note });

  const list = [
    mk('rm-nar', {
      tag: 'nar',
      guestName: 'Deniz Kaya',
      phone: '0500 000 00 01',
      adults: 2,
      children: [8],
      checkIn: addDays(today, -2),
      checkOut: addDays(today, 1),
      status: 'in_house',
      checkInAt: addDays(today, -2) + 'T15:10:00',
      extras: [e('ex-minibar', 1, addDays(today, -1)), e('ex-kahvalti', 1, addDays(today, -2))],
      payments: [p(2000, addDays(today, -2), 'kart', 'Ön ödeme')],
      note: 'Örnek kayıt',
    }),
    mk('rm-cinar', {
      tag: 'cinar',
      guestName: 'Selin Arslan',
      phone: '0500 000 00 02',
      checkIn: addDays(today, -1),
      checkOut: addDays(today, 2),
      status: 'in_house',
      checkInAt: addDays(today, -1) + 'T15:40:00',
      payments: [p(2100, addDays(today, -1), 'nakit', ''),
      ],
      note: 'Örnek kayıt',
    }),
    mk('rm-zeytin', {
      tag: 'zeytin-out',
      guestName: 'Kerem Ulusoy',
      phone: '0500 000 00 03',
      adults: 1,
      checkIn: addDays(today, -1),
      checkOut: today,
      status: 'checked_out',
      checkInAt: addDays(today, -1) + 'T15:00:00',
      checkedOutAt: today + 'T10:30:00',
      stayEnd: today,
      payments: [],
      note: 'Örnek kayıt — odası kirli, temizlenmeyi bekliyor',
    }),
    mk('rm-zeytin', {
      tag: 'zeytin-in',
      guestName: 'Ayşe Yılmaz',
      phone: '0500 000 00 04',
      checkIn: today,
      checkOut: addDays(today, 2),
      status: 'booked',
      note: 'Örnek kayıt — bugün giriş',
    }),
    mk('rm-avlu', {
      tag: 'avlu-1',
      guestName: 'Emre Şahin',
      phone: '0500 000 00 05',
      checkIn: addDays(today, 2),
      checkOut: addDays(today, 4),
      status: 'booked',
      note: 'Örnek kayıt',
    }),
    mk('rm-cati', {
      tag: 'cati-long',
      guestName: 'Leyla Öztürk',
      phone: '0500 000 00 06',
      checkIn: addDays(today, 3),
      checkOut: addDays(today, 10),
      status: 'booked',
      payments: [p(5000, today, 'havale', 'Kısmi ön ödeme')],
      note: 'Örnek kayıt — 7 gece, uzun konaklama indirimi',
    }),
    mk('rm-asma', {
      tag: 'asma-req',
      guestName: 'Zeynep Aydın',
      phone: '0500 000 00 07',
      email: 'ornek@example.com',
      adults: 2,
      children: [4, 9],
      checkIn: addDays(today, 5),
      checkOut: addDays(today, 8),
      status: 'request',
      source: 'site',
      note: 'Örnek kayıt — web sitesinden gelen istek',
    }),
    mk('rm-cinar', {
      tag: 'cinar-cancel',
      guestName: 'Burak Tunç',
      phone: '0500 000 00 08',
      checkIn: addDays(today, -3),
      checkOut: addDays(today, -1),
      status: 'cancelled',
      cancelledAt: addDays(today, -4),
      cancelFee: 0,
      note: 'Örnek kayıt — süresi içinde iptal',
    }),
  ];

  // İptal bedeli gereken örnek: girişe 1 gün kalmışken iptal edilmiş.
  const near = mk('rm-avlu', {
    tag: 'avlu-cancel-fee',
    guestName: 'Hakan Çetin',
    phone: '0500 000 00 09',
    checkIn: addDays(today, 1),
    checkOut: addDays(today, 3),
    status: 'cancelled',
    cancelledAt: today,
    note: 'Örnek kayıt — son gün iptali, bir gecelik iptal bedeli',
  });
  const roomAvlu = rooms.get('rm-avlu');
  const feeRes = cancellationFee({
    price: priceStay({ rate: near.rate, checkIn: near.checkIn, checkOut: near.checkOut, adults: near.adults, children: near.children }),
    checkIn: near.checkIn,
    today,
    settings,
  });
  near.cancelFee = feeRes.fee;
  list.push(near);

  // Referans numaraları
  let n = 1000;
  for (const b of list) b.ref = 'K-' + b.checkIn.slice(0, 4) + '-' + String(++n);

  // İlk odanın kirli olması (çıkış yapılan oda)
  const housekeeping = {
    'rm-zeytin': { status: 'dirty', at: today + 'T10:30:00', by: 'Örnek' },
  };

  return { bookings: list, housekeeping };
}

export function plainSampleSummary(today) {
  const b = buildSampleBookings(sampleSettingsPatch(), today);
  const nights = nightsBetween(addDays(today, -2), addDays(today, 1));
  return { count: b.bookings.length, nights: nights.map(formatDate) };
}
