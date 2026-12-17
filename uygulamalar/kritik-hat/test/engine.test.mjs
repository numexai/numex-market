import test from 'node:test';
import assert from 'node:assert/strict';

import {
  addDependency,
  addTask,
  assignOwner,
  changeDuration,
  changeStatus,
  computeReadiness,
  computeSchedule,
  formatDateRangeTR,
  formatDateTR,
  getDependents,
  getMissingPrerequisites,
  getPrerequisites,
  removeDependency,
  shortDeltaLabel,
  STATUS,
} from '../src/engine.js';
import { buildSampleState } from '../src/sample.js';

const NOW = new Date('2026-12-17T22:53:00.000Z');
const fresh = () => buildSampleState(NOW);

function finishSesAndLed(state) {
  const ses = changeStatus(state, 'ses', STATUS.DONE);
  assert.equal(ses.ok, true);
  const led = changeStatus(ses.state, 'led', STATUS.DONE);
  assert.equal(led.ok, true);
  return { ses, led };
}

test('örnek proje: 9 günlük takvim, açılış 26 Aralık, kritik hat Sahne → LED', () => {
  const state = fresh();
  const s = computeSchedule(state.project, state.tasks, state.deps);

  assert.equal(s.openingDate, '2026-12-26');
  assert.equal(s.totalDays, 9);
  assert.equal(s.openingTaskId, 'acilis');

  assert.equal(s.byId.salon.startDate, '2026-12-18');
  assert.equal(s.byId.elektrik.startDate, '2026-12-19');
  assert.equal(s.byId.elektrik.finishDate, '2026-12-20');
  assert.equal(s.byId.sahne.finishDate, '2026-12-21');
  assert.equal(s.byId.ses.startDate, '2026-12-21');
  assert.equal(s.byId.ses.finishDate, '2026-12-22');
  assert.equal(s.byId.led.startDate, '2026-12-22');
  assert.equal(s.byId.led.finishDate, '2026-12-23');
  assert.equal(s.byId.prova.startDate, '2026-12-24');
  assert.equal(s.byId.onay.startDate, '2026-12-25');
  assert.equal(s.byId.acilis.startDate, '2026-12-26');
  assert.equal(s.byId.acilis.finishDate, '2026-12-26');

  assert.deepEqual(s.criticalTasks.sort(), ['acilis', 'led', 'onay', 'prova', 'sahne', 'salon'].sort());
  assert.deepEqual(s.criticalPath, ['salon', 'sahne', 'led', 'prova', 'onay', 'acilis']);
  assert.equal(s.byId.led.isCritical, true);
  assert.equal(s.byId.led.float, 0);
  assert.equal(s.byId.ses.isCritical, false);
  assert.equal(s.byId.ses.float, 1);
  assert.equal(s.byId.elektrik.float, 1);
  assert.equal(s.byId.ses.finishDate, '2026-12-22');
});

test('başlangıç hazırlığı: Ses ve LED hazır; Prova iki önkoşulu birden bekliyor', () => {
  const state = fresh();
  const r = computeReadiness(state.tasks, state.deps);

  assert.equal(r.byId.salon.state, 'done');
  assert.equal(r.byId.elektrik.state, 'done');
  assert.equal(r.byId.sahne.state, 'done');
  assert.equal(r.byId.ses.state, 'ready');
  assert.equal(r.byId.led.state, 'ready');
  assert.equal(r.byId.prova.state, 'blocked');
  assert.deepEqual(r.byId.prova.missing, ['ses', 'led']);
  assert.equal(r.byId.onay.state, 'blocked');
  assert.equal(r.byId.acilis.state, 'blocked');
  assert.deepEqual(r.counts, { done: 3, active: 0, ready: 2, blocked: 3, total: 8 });
  assert.deepEqual(getPrerequisites(state, 'prova').map((t) => t.id), ['ses', 'led']);
  assert.deepEqual(getDependents(state, 'prova').map((t) => t.id), ['onay']);
});

test('imza adımı 1: Ses bitince Prova kilitli kalır, nedeni ve yürüyen sinyal hattı döner', () => {
  const state = fresh();
  const res = changeStatus(state, 'ses', STATUS.DONE);

  assert.equal(res.ok, true);
  assert.equal(res.previousStatus, STATUS.PLANNED);
  assert.equal(res.status, STATUS.DONE);
  assert.equal(res.newlyReady.length, 0);

  const r = computeReadiness(res.state.tasks, res.state.deps);
  assert.equal(r.byId.prova.state, 'blocked');
  assert.deepEqual(r.byId.prova.missing, ['led']);
  assert.deepEqual(r.byId.led.missing, []);
  assert.equal(r.byId.ses.state, 'done');

  assert.deepEqual(res.stillBlocked.map((x) => x.taskId), ['prova']);
  assert.deepEqual(res.stillBlocked[0].missingTitles, ['LED kurulumu']);
  assert.deepEqual(res.pulseEdges, ['ses->prova']);

  // Kural gerçekten uygulanıyor: kilitli Prova başlatılamaz / bitirilemez.
  const attempt = changeStatus(res.state, 'prova', STATUS.DONE);
  assert.equal(attempt.ok, false);
  assert.equal(attempt.code, 'BLOCKED');
  assert.match(attempt.message, /LED kurulumu bekleniyor/);
  assert.match(attempt.message, /Prova henüz hazır değil/);
});

test('imza adımı 2: LED de bitince iki kol Prova’da birleşir ve Prova hazır olur', () => {
  const state = fresh();
  const { ses, led } = finishSesAndLed(state);

  assert.equal(led.newlyReady.length, 1);
  assert.equal(led.newlyReady[0].taskId, 'prova');
  assert.deepEqual(led.newlyReady[0].prereqTitles, ['Ses sistemi', 'LED kurulumu']);
  assert.match(led.newlyReady[0].reason, /Ses sistemi, LED kurulumu/);
  // LED → Prova ve (yeni hazır düğüme giren diğer kol) Ses → Prova birlikte yürür.
  assert.deepEqual([...led.pulseEdges].sort(), ['led->prova', 'ses->prova']);
  assert.deepEqual(led.stillBlocked, []);

  const r = computeReadiness(led.state.tasks, led.state.deps);
  assert.equal(r.byId.prova.state, 'ready');
  assert.equal(r.byId.onay.state, 'blocked');
  assert.deepEqual(r.byId.onay.missing, ['prova']);
  assert.deepEqual(r.counts, { done: 5, active: 0, ready: 1, blocked: 2, total: 8 });

  // Ses tamamlanmadan yalnız LED bitseydi de Prova hazır olmamalıydı.
  const onlyLed = changeStatus(fresh(), 'led', STATUS.DONE);
  assert.equal(onlyLed.ok, true);
  assert.equal(onlyLed.newlyReady.length, 0);
  assert.deepEqual(onlyLed.stillBlocked[0].missingTitles, ['Ses sistemi']);
  assert.equal(computeReadiness(onlyLed.state.tasks, onlyLed.state.deps).byId.prova.state, 'blocked');
});

test('imza adımı 3: LED süresi 2 → 4 gün olunca açılış 26 → 28 Aralık’a kayar', () => {
  const state = fresh();
  const { led } = finishSesAndLed(state);
  assert.equal(computeReadiness(led.state.tasks, led.state.deps).byId.prova.state, 'ready');

  const res = changeDuration(led.state, 'led', 4);
  assert.equal(res.ok, true);
  assert.equal(res.delta, 2);
  assert.equal(res.openingBefore, '2026-12-26');
  assert.equal(res.openingAfter, '2026-12-28');
  assert.deepEqual(res.shifted.map((x) => x.id), ['led', 'prova', 'onay', 'acilis']);

  const prova = res.shifted.find((x) => x.id === 'prova');
  assert.equal(prova.beforeStart, '2026-12-24');
  assert.equal(prova.afterStart, '2026-12-26');
  const onay = res.shifted.find((x) => x.id === 'onay');
  assert.equal(onay.afterStart, '2026-12-27');
  const acilis = res.shifted.find((x) => x.id === 'acilis');
  assert.equal(acilis.afterStart, '2026-12-28');
  assert.equal(acilis.afterStart, res.after.openingDate);
  // Etkilenmeyen işler kaymamalı.
  assert.equal(res.after.byId.ses.startDate, '2026-12-21');
  assert.equal(res.after.byId.sahne.finishDate, '2026-12-21');

  const s = computeSchedule(res.state.project, res.state.tasks, res.state.deps);
  assert.equal(s.byId.led.finishDate, '2026-12-25');
  assert.equal(s.byId.led.duration, 4);
  assert.equal(s.byId.led.isCritical, true);
  assert.equal(shortDeltaLabel(res.delta), '+2 gün');
});

test('döngü reddi: LED → Salon bağlantısı gerekçesiyle reddedilir, durum değişmez', () => {
  const state = fresh();
  const before = JSON.stringify(state);
  const res = addDependency(state, 'led', 'salon');

  assert.equal(res.ok, false);
  assert.equal(res.code, 'CYCLE');
  assert.deepEqual(res.cycle, ['led', 'salon', 'elektrik', 'led']);
  assert.match(res.message, /^Bağlantı reddedildi:/);
  assert.match(res.message, /LED kurulumu → Salon teslimi → Elektrik hattı → LED kurulumu döngüsü oluşur/);
  assert.equal(JSON.stringify(state), before, 'reddedilen bağlantı orijinal durumu değiştirmemeli');

  const self = addDependency(state, 'prova', 'prova');
  assert.equal(self.ok, false);
  assert.equal(self.code, 'SELF');

  const duplicate = addDependency(state, 'ses', 'prova');
  assert.equal(duplicate.ok, false);
  assert.equal(duplicate.code, 'DUPLICATE');

  // Daha uzun döngü: Kapı açılışı → Salon teslimi.
  const long = addDependency(state, 'acilis', 'salon');
  assert.equal(long.ok, false);
  assert.equal(long.code, 'CYCLE');
  assert.match(long.message, /Kapı açılışı → Salon teslimi/);
  assert.match(long.message, /Kapı açılışı döngüsü oluşur/);
});

test('geçerli bağlantı ekleme/silme ve kilitli hedefe yeni önkoşul engeli', () => {
  const state = fresh();

  // Tamamlanmış ardılı olan bir işe, bitmemiş yeni önkoşul eklenemez.
  const locked = addDependency(state, 'ses', 'sahne');
  assert.equal(locked.ok, false);
  assert.equal(locked.code, 'LOCKED_TARGET');

  // Yeni iş ekle, ona önkoşul bağla; bağlantı gerçekten eklenir ve silinir.
  const added = addTask(state, { title: 'Jeneratör kontrolü', owner: 'Mert Kaya', duration: 1, prereqs: [] });
  assert.equal(added.ok, true);
  assert.equal(added.readiness.state, 'ready');

  const linked = addDependency(added.state, 'led', added.taskId);
  assert.equal(linked.ok, true);
  assert.ok(linked.state.deps.some((d) => d.from === 'led' && d.to === added.taskId));
  assert.equal(computeReadiness(linked.state.tasks, linked.state.deps).byId[added.taskId].state, 'blocked');
  assert.deepEqual(getMissingPrerequisites(linked.state, added.taskId), ['led']);

  // İkinci önkoşul eklenince biri bitse bile diğerleri duruyorsa hazır olmaz.
  const linked2 = addDependency(linked.state, 'ses', added.taskId);
  assert.equal(linked2.ok, true);
  const sesDone = changeStatus(linked2.state, 'ses', STATUS.DONE);
  assert.equal(sesDone.ok, true);
  assert.equal(computeReadiness(sesDone.state.tasks, sesDone.state.deps).byId[added.taskId].state, 'blocked');
  const still = sesDone.stillBlocked.find((x) => x.taskId === added.taskId);
  assert.deepEqual(still.missingTitles, ['LED kurulumu']);

  // LED önkoşulu kaldırılsa bile Ses bitmediyse yeni iş hazır olmaz.
  const removed = removeDependency(linked2.state, 'led', added.taskId);
  assert.equal(removed.ok, true);
  assert.deepEqual(removed.newlyReady, []);
  const afterRemoveRead = computeReadiness(removed.state.tasks, removed.state.deps).byId[added.taskId];
  assert.equal(afterRemoveRead.state, 'blocked');
  assert.deepEqual(afterRemoveRead.missing, ['ses']);

  // Ses de bittiyse LED önkoşulu kalkınca yeni iş hazır olur.
  const removedAfterSes = removeDependency(sesDone.state, 'led', added.taskId);
  assert.equal(removedAfterSes.ok, true);
  assert.deepEqual(removedAfterSes.newlyReady.map((x) => x.taskId), [added.taskId]);
  assert.match(removedAfterSes.newlyReady[0].reason, /Ses sistemi/);
});

test('tamamlanmış iş geri alınırken başlamış/tamamlanmış ardılı korur', () => {
  let state = fresh();
  const { led } = finishSesAndLed(state);
  state = led.state;
  const prova = changeStatus(state, 'prova', STATUS.ACTIVE);
  assert.equal(prova.ok, true);
  assert.equal(computeReadiness(prova.state.tasks, prova.state.deps).byId.prova.state, 'active');

  const blocked = changeStatus(prova.state, 'led', STATUS.PLANNED);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.code, 'HAS_STARTED_DEPENDENT');
  assert.match(blocked.message, /Prova ona bağlı ve başlamış durumda/);

  // Önce Prova geri alınır, sonra LED geri alınınca Prova yeniden kilitlenir.
  const provaBack = changeStatus(prova.state, 'prova', STATUS.PLANNED);
  assert.equal(provaBack.ok, true);
  assert.equal(computeReadiness(provaBack.state.tasks, provaBack.state.deps).byId.prova.state, 'ready');

  const ledBack = changeStatus(provaBack.state, 'led', STATUS.PLANNED);
  assert.equal(ledBack.ok, true);
  assert.deepEqual(ledBack.relocked.map((x) => x.taskId), ['prova']);
  const r = computeReadiness(ledBack.state.tasks, ledBack.state.deps);
  assert.equal(r.byId.prova.state, 'blocked');
  assert.deepEqual(r.byId.prova.missing, ['led']);
  assert.deepEqual(ledBack.pulseEdges, []);
});

test('görev ekleme: boş yere yerleşir, açılışı değiştirmez, mükerrer adı reddeder', () => {
  const state = fresh();
  const added = addTask(state, {
    title: 'Jeneratör kontrolü',
    owner: 'Mert Kaya',
    duration: 2,
    prereqs: ['elektrik'],
  });
  assert.equal(added.ok, true);
  assert.equal(added.delta, 0);
  assert.equal(added.after.openingDate, '2026-12-26');
  assert.equal(added.readiness.state, 'ready');
  assert.equal(added.state.tasks.length, 9);
  assert.ok(added.task.x >= 0 && added.task.x <= 1286);
  assert.ok(added.task.y >= 0 && added.task.y <= 784);
  // Mevcut düğümlerin üstüne binmemeli.
  for (const other of state.tasks) {
    const apart =
      added.task.x + 214 + 10 <= other.x ||
      other.x + 214 + 10 <= added.task.x ||
      added.task.y + 116 + 10 <= other.y ||
      other.y + 116 + 10 <= added.task.y;
    assert.equal(apart, true, `${added.task.title} ${other.title} ile çakışıyor`);
  }

  const dup = addTask(state, { title: '  salon teslimi ', owner: 'Mert Kaya', duration: 1 });
  assert.equal(dup.ok, false);
  assert.equal(dup.code, 'DUPLICATE_TITLE');

  const bad = addTask(state, { title: 'Kısa süre', owner: 'Mert Kaya', duration: 0 });
  assert.equal(bad.ok, false);
  assert.equal(bad.code, 'INVALID_DURATION');

  const withPrereq = addTask(state, { title: 'Isıtma testi', owner: 'Deniz Aksoy', duration: 1, prereqs: ['ses', 'led'] });
  assert.equal(withPrereq.ok, true);
  assert.equal(withPrereq.readiness.state, 'blocked');
  assert.deepEqual(withPrereq.readiness.missing.sort(), ['led', 'ses']);
});

test('sorumlu atama ve süre doğrulaması', () => {
  const state = fresh();
  const res = assignOwner(state, 'led', '  Deniz   Aksoy ');
  assert.equal(res.ok, true);
  assert.equal(res.owner, 'Deniz Aksoy');
  assert.equal(res.previousOwner, 'Ece Yıldırım');
  assert.equal(res.state.tasks.find((t) => t.id === 'led').owner, 'Deniz Aksoy');
  assert.equal(state.tasks.find((t) => t.id === 'led').owner, 'Ece Yıldırım', 'orijinal durum değişmemeli');

  const same = assignOwner(res.state, 'led', 'Deniz Aksoy');
  assert.equal(same.ok, true);
  assert.equal(same.unchanged, true);

  const badOwner = assignOwner(state, 'led', ' ');
  assert.equal(badOwner.ok, false);

  const badDuration = changeDuration(state, 'led', 0);
  assert.equal(badDuration.ok, false);
  assert.equal(badDuration.code, 'INVALID_DURATION');
  const tooLong = changeDuration(state, 'led', 61);
  assert.equal(tooLong.ok, false);
  const sameDuration = changeDuration(state, 'led', 2);
  assert.equal(sameDuration.ok, true);
  assert.equal(sameDuration.unchanged, true);
  assert.equal(sameDuration.delta, 0);
});

test('Türkçe tarih biçimleri', () => {
  assert.equal(formatDateTR('2026-12-26', { weekday: true }), '26 Aralık 2026 Cumartesi');
  assert.equal(formatDateTR('2026-12-22', { short: true }), '22 Ara');
  assert.equal(formatDateRangeTR('2026-12-22', '2026-12-23', { short: true }), '22–23 Ara 2026');
  assert.equal(formatDateRangeTR('2026-12-30', '2027-01-02'), '30 Aralık 2026 – 2 Ocak 2027');
  assert.equal(shortDeltaLabel(0), 'İlk planla aynı');
  assert.equal(shortDeltaLabel(-2), '−2 gün');
});
