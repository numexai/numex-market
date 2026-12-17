'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const TC = require('../js/track.js');

function ready() {
  return new TC.TrackModel(TC.READY_W, TC.READY_H, TC.readyPieces());
}

test('viraj ve düz parça yönleri saat yönünde döner', () => {
  assert.deepEqual(TC.pieceDirs('curve', 0), ['S', 'E']);
  assert.deepEqual(TC.pieceDirs('curve', 1), ['W', 'S']);
  assert.deepEqual(TC.pieceDirs('curve', 2), ['N', 'W']);
  assert.deepEqual(TC.pieceDirs('curve', 3), ['E', 'N']);
  assert.deepEqual(TC.pieceDirs('straight', 0), ['N', 'S']);
  assert.deepEqual(TC.pieceDirs('straight', 1), ['E', 'W']);
  assert.deepEqual(TC.pieceDirs('tunnel', 3), ['W', 'E']);
});

test('hazır parkur istasyondan başlayıp ona dönen kapalı bir hattır', () => {
  const m = ready();
  const a = m.analyze();
  assert.equal(a.valid, true, 'hazır parkur geçerli olmalı');
  assert.equal(a.openEnds.length, 0);
  assert.equal(a.loop.steps.length, 20);
  assert.equal(a.loop.steps[0].piece.type, 'station');
  const types = a.loop.steps.map(s => s.piece.type);
  assert.ok(types.includes('tunnel') && types.includes('bridge') && types.includes('station'));
});

test('hat geometrisi kesintisiz ve kapalıdır; tren virajda sıçramaz', () => {
  const m = ready();
  const path = TC.buildLoopPath(m, m.analyze().loop);
  assert.ok(Math.abs(path.length - (15 * 1 + 4 * TC.CURVE_LENGTH + 1)) < 1e-9, 'uzunluk 15 düz (tünel+köprü dahil) + 4 viraj + istasyon uçları');
  const a = TC.pathAt(path, 0), b = TC.pathAt(path, path.length);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 1e-9, 'başlangıç = bitiş');

  const step = 0.01;
  let prev = TC.pathAt(path, 0), maxGap = 0, maxTurn = 0;
  for (let s = step; s <= path.length + 1e-9; s += step) {
    const cur = TC.pathAt(path, s);
    maxGap = Math.max(maxGap, Math.hypot(cur.x - prev.x, cur.z - prev.z));
    const dot = Math.max(-1, Math.min(1, cur.tx * prev.tx + cur.tz * prev.tz));
    maxTurn = Math.max(maxTurn, Math.acos(dot));
    assert.ok(Math.abs(Math.hypot(cur.tx, cur.tz) - 1) < 1e-6, 'teğet birim uzunlukta');
    prev = cur;
  }
  assert.ok(maxGap < 0.0105, 'adım boşluğu yok: ' + maxGap);
  assert.ok(maxTurn < 0.03, 'virajda yön sıçraması yok (rad): ' + maxTurn);
});

test('tünel aralığı hattın içinde ve tünel hücresinde kalır', () => {
  const m = ready();
  const path = TC.buildLoopPath(m, m.analyze().loop);
  assert.equal(path.tunnels.length, 1);
  const t = path.tunnels[0];
  assert.ok(t.s0 < t.s1);
  const c = TC.cellCenterXZ(4, 1, m.W, m.H);
  const mid = TC.pathAt(path, (t.s0 + t.s1) / 2);
  assert.ok(Math.hypot(mid.x - c.x, mid.z - c.z) < 1e-9, 'tünel ortası hücre merkezinde');
  const before = TC.pathAt(path, t.s0 - 0.05), after = TC.pathAt(path, t.s1 + 0.05);
  assert.ok(before.x > c.x && after.x < c.x, 'tünel batı yönünde geçiliyor (doğudan giriş, batıdan çıkış)');
});

test('bir ray sökülünce hat geçersiz olur, kopuk uç işaretlenir; geri takınca düzelir', () => {
  const m = ready();
  assert.equal(m.remove(3, 1), true);
  const bad = m.analyze();
  assert.equal(bad.valid, false);
  assert.equal(bad.reason, 'open');
  assert.deepEqual(bad.brokenAt, { x: 4, z: 1, dir: 'W' });
  const ends = bad.openEnds.map(e => e.x + ',' + e.z + e.dir).sort();
  assert.deepEqual(ends, ['2,1E', '4,1W']);

  m.place(3, 1, 'straight', 1);
  const good = m.analyze();
  assert.equal(good.valid, true);
  assert.equal(good.openEnds.length, 0);
});

test('istasyon yoksa geçersizdir', () => {
  const m = new TC.TrackModel(9, 7, TC.readyPieces().filter(p => p.type !== 'station'));
  const a = m.analyze();
  assert.equal(a.valid, false);
  assert.equal(a.reason, 'no-station');
  assert.ok(a.openEnds.length >= 2);
});

test('hat dışında duran bağlantısız parçalar kapalı hattı bozmaz ama kopuk uçları işaretlenir', () => {
  const m = ready();
  m.place(4, 3, 'straight', 0);
  const a = m.analyze();
  assert.equal(a.valid, true);
  assert.equal(a.openEnds.length, 2);
  assert.ok(a.openEnds.every(e => e.x === 4 && e.z === 3));
});

test('viraj yanlış yöne dönükse hat kapanmaz', () => {
  const m = ready();
  m.place(1, 1, 'curve', 1); // S+E yerine W+S
  const a = m.analyze();
  assert.equal(a.valid, false);
  assert.equal(a.reason, 'open');
});

test('kayıt/yükleme gidiş-dönüşü aynı modeli verir', () => {
  const m = ready();
  const json = JSON.parse(JSON.stringify(m.serialize()));
  const m2 = TC.TrackModel.fromJSON(json);
  assert.equal(m2.list().length, m.list().length);
  assert.equal(m2.analyze().valid, true);
  assert.equal(TC.buildLoopPath(m2, m2.analyze().loop).length, TC.buildLoopPath(m, m.analyze().loop).length);
});
