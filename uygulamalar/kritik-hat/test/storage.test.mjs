import test from 'node:test';
import assert from 'node:assert/strict';

import { changeDuration, changeStatus, STATUS } from '../src/engine.js';
import { buildSampleState, STORE_KEY } from '../src/sample.js';
import { clearState, isValidState, loadState, saveState } from '../src/storage.js';

const NOW = new Date('2026-12-17T22:53:00.000Z');

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    dump: () => Object.fromEntries(map),
  };
}

test('depolama: örnek proje, değişiklikten sonra aynen geri yüklenir', () => {
  const storage = memoryStorage();
  const initial = loadState(storage, NOW);
  assert.equal(initial.project.name, 'Fuar Açılışı');
  assert.equal(initial.tasks.length, 8);

  let state = initial;
  state = changeStatus(state, 'ses', STATUS.DONE).state;
  state = changeStatus(state, 'led', STATUS.DONE).state;
  state = changeDuration(state, 'led', 4).state;
  state.history.push({
    id: 'h-test',
    at: NOW.toISOString(),
    type: 'duration',
    title: 'LED kurulumu 2 → 4 gün',
    detail: 'Açılış 26 Aralık → 28 Aralık.',
  });

  assert.equal(saveState(state, storage), true);
  const raw = JSON.parse(storage.getItem(STORE_KEY));
  assert.equal(raw.tasks.find((t) => t.id === 'led').duration, 4);
  assert.equal(raw.tasks.find((t) => t.id === 'led').status, 'done');
  assert.equal(raw.history.at(-1).id, 'h-test');

  const loaded = loadState(storage, new Date('2026-12-18T00:00:00.000Z'));
  assert.equal(loaded.tasks.find((t) => t.id === 'led').duration, 4);
  assert.equal(loaded.tasks.find((t) => t.id === 'led').status, 'done');
  assert.equal(loaded.tasks.find((t) => t.id === 'ses').status, 'done');
  assert.deepEqual(loaded.history.at(-1), state.history.at(-1));
  assert.equal(isValidState(loaded), true);
});

test('depolama: bozuk JSON, eksik alan, döngülü kayıt ve eski sürüm temiz örneğe döner', () => {
  const storage = memoryStorage();
  storage.setItem(STORE_KEY, '{bozuk json');
  assert.equal(loadState(storage, NOW).tasks.length, 8);

  storage.setItem(STORE_KEY, JSON.stringify({ version: 1, project: {}, tasks: [], deps: [], history: [] }));
  assert.equal(loadState(storage, NOW).tasks.length, 8);

  const cyclic = buildSampleState(NOW);
  cyclic.deps.push({ from: 'acilis', to: 'salon' });
  storage.setItem(STORE_KEY, JSON.stringify(cyclic));
  assert.equal(loadState(storage, NOW).tasks.length, 8);

  const oldVersion = buildSampleState(NOW);
  oldVersion.version = 0;
  storage.setItem(STORE_KEY, JSON.stringify(oldVersion));
  assert.equal(loadState(storage, NOW).tasks.length, 8);
});

test('depolama: boş kayıt örnek projeyi üretir; clearState kaydı siler', () => {
  const storage = memoryStorage();
  const a = loadState(storage, NOW);
  assert.equal(a.project.baselineOpening, '2026-12-26');
  saveState(a, storage);
  assert.ok(storage.getItem(STORE_KEY));
  clearState(storage);
  assert.equal(storage.getItem(STORE_KEY), null);
  const b = loadState(storage, NOW);
  assert.notEqual(a, b);
  assert.deepEqual(b.tasks.map((t) => t.id), a.tasks.map((t) => t.id));
});
