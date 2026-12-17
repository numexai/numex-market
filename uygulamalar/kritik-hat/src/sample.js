import { computeSchedule, STATUS } from './engine.js';

export const TEAM = [
  { name: 'Selin Arslan', role: 'Prodüksiyon' },
  { name: 'Mert Kaya', role: 'Elektrik' },
  { name: 'Deniz Aksoy', role: 'Sahne' },
  { name: 'Barış Demir', role: 'Ses' },
  { name: 'Ece Yıldırım', role: 'LED / Işık' },
  { name: 'Müşteri Temsilcisi', role: 'Onay' },
  { name: 'Mekân Ekibi', role: 'Mekân' },
];

export const STORE_KEY = 'kritik-hat:v1';
export const STATE_VERSION = 1;

/**
 * Örnek proje: bir fuar açılışının son dokuz günü.
 * Salon teslimi, elektrik ve sahne tamamlanmış başlar; böylece kullanıcı doğrudan
 * "Ses + LED → Prova" imza anına girebilir.
 */
export function buildSampleState(now = new Date()) {
  const nowMs = now instanceof Date ? now.getTime() : Date.parse(now);
  const at = (minutesAgo) => new Date(nowMs - minutesAgo * 60_000).toISOString();

  const tasks = [
    {
      id: 'salon',
      title: 'Salon teslimi',
      short: 'Salon',
      owner: 'Mekân Ekibi',
      duration: 1,
      status: STATUS.DONE,
      x: 56,
      y: 388,
      note: 'Salon 14’ün anahtar teslimi, zemin ve yükleme kapısı kontrolü.',
    },
    {
      id: 'elektrik',
      title: 'Elektrik hattı',
      short: 'Elektrik',
      owner: 'Mert Kaya',
      duration: 2,
      status: STATUS.DONE,
      x: 324,
      y: 172,
      note: 'Sahne, truss ve LED duvarı için geçici enerji hatları.',
    },
    {
      id: 'sahne',
      title: 'Sahne kurulumu',
      short: 'Sahne',
      owner: 'Deniz Aksoy',
      duration: 3,
      status: STATUS.DONE,
      x: 324,
      y: 596,
      note: 'Modüler podyum, arka fon ve yan kule montajı.',
    },
    {
      id: 'ses',
      title: 'Ses sistemi',
      short: 'Ses',
      owner: 'Barış Demir',
      duration: 2,
      status: STATUS.PLANNED,
      x: 628,
      y: 160,
      note: 'Line array, mikrofonlar ve miksere kadar ses zinciri.',
    },
    {
      id: 'led',
      title: 'LED kurulumu',
      short: 'LED',
      owner: 'Ece Yıldırım',
      duration: 2,
      status: STATUS.PLANNED,
      x: 628,
      y: 604,
      note: '6 × 3 m LED duvar, kontrol ünitesi ve sinyal testi.',
    },
    {
      id: 'prova',
      title: 'Prova',
      short: 'Prova',
      owner: 'Selin Arslan',
      duration: 1,
      status: STATUS.PLANNED,
      x: 936,
      y: 382,
      note: 'Ses ve LED aynı sahnede; kurgu, geçiş ve açılış provası.',
    },
    {
      id: 'onay',
      title: 'Müşteri onayı',
      short: 'Onay',
      owner: 'Müşteri Temsilcisi',
      duration: 1,
      status: STATUS.PLANNED,
      x: 1228,
      y: 256,
      note: 'Prova sonrası açılış akışına yazılı onay.',
    },
    {
      id: 'acilis',
      title: 'Kapı açılışı',
      short: 'Kapı',
      owner: 'Selin Arslan',
      duration: 1,
      status: STATUS.PLANNED,
      x: 1228,
      y: 566,
      note: 'Fuar açılışı. Projenin hedef teslim işi.',
    },
  ];

  const deps = [
    { from: 'salon', to: 'elektrik' },
    { from: 'salon', to: 'sahne' },
    { from: 'elektrik', to: 'ses' },
    { from: 'elektrik', to: 'led' },
    { from: 'sahne', to: 'led' },
    { from: 'ses', to: 'prova' },
    { from: 'led', to: 'prova' },
    { from: 'prova', to: 'onay' },
    { from: 'onay', to: 'acilis' },
  ];

  const project = {
    id: 'fuar-acilis',
    name: 'Fuar Açılışı',
    code: 'SALON 14',
    venue: 'İstanbul Fuar Merkezi',
    startDate: '2026-12-18',
    milestoneId: 'acilis',
    baselineOpening: '2026-12-26',
    baselineTotalDays: 9,
    createdAt: new Date(nowMs).toISOString(),
  };

  const schedule = computeSchedule(project, tasks, deps);
  project.baselineOpening = schedule.openingDate;
  project.baselineTotalDays = schedule.totalDays;

  return {
    version: STATE_VERSION,
    project,
    tasks,
    deps,
    history: [
      {
        id: `h-sample-${nowMs}-1`,
        at: at(240),
        type: 'project',
        title: 'Örnek proje yüklendi',
        detail: 'Fuar Açılışı · 8 iş, 9 bağlantı. Başlangıç 18 Aralık 2026; ilk açılış tahmini 26 Aralık 2026.',
      },
      {
        id: `h-sample-${nowMs}-2`,
        at: at(180),
        type: 'status',
        title: 'Salon teslimi tamamlandı',
        detail: 'Elektrik hattı ve Sahne kurulumu hazır hale geldi.',
      },
      {
        id: `h-sample-${nowMs}-3`,
        at: at(120),
        type: 'status',
        title: 'Elektrik hattı tamamlandı',
        detail: 'Ses sistemi hazır. LED kurulumu hâlâ Sahne kurulumunu bekliyor.',
      },
      {
        id: `h-sample-${nowMs}-4`,
        at: at(10),
        type: 'status',
        title: 'Sahne kurulumu tamamlandı',
        detail: 'LED kurulumu hazır. Prova hâlâ Ses sistemi ve LED kurulumunu bekliyor.',
      },
    ],
  };
}
