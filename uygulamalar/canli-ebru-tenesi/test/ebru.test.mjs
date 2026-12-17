import test from 'node:test';
import assert from 'node:assert/strict';
import { Ebru, RENKLER, SU } from '../ebru.js';

const LACIVERT = [27, 53, 102];
const KIREMIT = [194, 90, 51];
const ALTIN = [217, 164, 65];

test('ilk damla boş suya düşer ve yayılır', () => {
  const g = new Ebru(160, 120);
  assert.equal(g.coverage(), 0);
  g.pushStep(80.5, 60.5, 0, 12, 14, RENKLER[1]);
  assert.deepEqual(g.rgbAt(80, 60), LACIVERT);
  // merkezden 11 hücre uzakta hâlâ lacivert (damla yayıldı)
  assert.deepEqual(g.rgbAt(80 + 11, 60), LACIVERT);
  // uzak köşe boş su
  assert.equal(g.alphaAt(2, 2), 0);
  // damla alanı beklenen büyüklükte (yarıçap ~12 -> yaklaşık %3)
  const c = g.coverage();
  assert.ok(c > 0.02 && c < 0.05, `kapsama beklenen aralıkta değil: ${c}`);
});

test('ikinci damla ilk rengi dışa iter, üstüne yapışmaz', () => {
  const g = new Ebru(160, 120);
  g.pushStep(80.5, 60.5, 0, 12, 14, RENKLER[1]); // lacivert
  g.pushStep(80.5, 60.5, 0, 12, 14, RENKLER[2]); // kiremit aynı yere
  // merkez artık kiremit
  assert.deepEqual(g.rgbAt(80, 60), KIREMIT);
  // dışarıda lacivert halka oluştu (düz daire gibi yapışmadı)
  for (const r of [13, 14, 15, 16]) {
    assert.deepEqual(g.rgbAt(80 + r, 60), LACIVERT, `r=${r} halkası lacivert olmalı`);
  }
  // halkanın dışı boş su
  assert.equal(g.alphaAt(80 + 30, 60), 0);
});

test('üç renk üst üste halka dizilimi yapar', () => {
  const g = new Ebru(200, 150);
  g.pushStep(100.5, 75.5, 0, 14, 16, RENKLER[1]); // lacivert
  g.pushStep(100.5, 75.5, 0, 14, 16, RENKLER[2]); // kiremit
  g.pushStep(100.5, 75.5, 0, 14, 16, RENKLER[3]); // altın
  assert.deepEqual(g.rgbAt(100, 75), ALTIN);
  assert.deepEqual(g.rgbAt(100 + 17, 75), KIREMIT);
  assert.deepEqual(g.rgbAt(100 + 21, 75), LACIVERT);
  assert.equal(g.alphaAt(100 + 25, 75), 0);
  assert.equal(g.alphaAt(100 + 60, 75), 0);
});

test('tarak boyayı sürükler, desen kıvrılır', () => {
  const g = new Ebru(160, 120);
  g.pushStep(60.5, 60.5, 0, 12, 14, RENKLER[1]);
  const once = g.coverage();
  assert.equal(g.alphaAt(95, 60), 0);
  g.comb(60, 60, 92, 60, 11);
  // tarak yönünde boya taşındı
  assert.ok(g.alphaAt(88, 60) > 200, 'tarak boyayı sağa taşımalı');
  assert.ok(g.coverage() > once, 'boya alanı büyümeli');
  // merkez hâlâ dolu
  assert.ok(g.alphaAt(60, 60) > 200);
});

test('tarak eğri sürüklenince renkler birlikte kıvrılır', () => {
  const g = new Ebru(200, 150);
  g.pushStep(100.5, 75.5, 0, 14, 16, RENKLER[1]);
  g.pushStep(100.5, 75.5, 0, 14, 16, RENKLER[2]);
  g.pushStep(100.5, 75.5, 0, 14, 16, RENKLER[3]);
  // kavisli tarak çekişi
  let px = 100, py = 75;
  for (let i = 1; i <= 12; i++) {
    const a = i / 12 * Math.PI * 0.5;
    const nx = 100 + Math.cos(a) * 40, ny = 75 + Math.sin(a) * 40;
    g.comb(px, py, nx, ny, 10);
    px = nx; py = ny;
  }
  // kıvrımın ucunda hem altın hem kiremit yan yana taşınmış olmalı
  let altin = 0, kiremit = 0;
  const cnt = new Map();
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const c = g.rgbAt(x, y); if (!c) continue;
    const k = c.join(',');
    cnt.set(k, (cnt.get(k) || 0) + 1);
  }
  for (const [k, v] of cnt) {
    if (k === ALTIN.join(',')) altin = v;
    if (k === KIREMIT.join(',')) kiremit = v;
  }
  assert.ok(altin > 50 && kiremit > 50, 'iki renk de kıvrımda bulunmalı');
  // tarak yolunun dışında (sol alt köşe) boya yok
  assert.equal(g.alphaAt(10, 140), 0);
});

test('kopya (kâğıda alınan desen) sonradan değişmez', () => {
  const g = new Ebru(120, 90);
  g.pushStep(60.5, 45.5, 0, 10, 12, RENKLER[1]);
  g.pushStep(60.5, 45.5, 0, 10, 12, RENKLER[2]);
  const kagit = g.clone();
  // teknede yeni damla
  g.pushStep(60.5, 45.5, 0, 10, 12, RENKLER[3]);
  assert.deepEqual(kagit.rgbAt(60, 45), KIREMIT);
  assert.deepEqual(g.rgbAt(60, 45), ALTIN);
  // kâğıda al sonrası su temizlenir ama kopya durur
  g.clear();
  assert.equal(g.coverage(), 0);
  assert.deepEqual(kagit.rgbAt(60, 45), KIREMIT);
  assert.equal(kagit.w, 120);
});

test('render: su zemini, kâğıt zemini ve saydam çıktı aynı desenden gelir', () => {
  const g = new Ebru(40, 30);
  g.pushStep(20.5, 15.5, 0, 8, 9, RENKLER[1]);
  const mk = () => ({ data: new Uint8ClampedArray(40 * 30 * 4) });

  const suImg = mk(); g.render(suImg, SU);
  const kagitImg = mk(); g.render(kagitImg, { r: 243, g: 233, b: 214 });
  const saydam = mk(); g.render(saydam, null);

  const o = (20 * 40 + 20) * 4;      // merkez hücre
  const e = (0 * 40 + 0) * 4;        // boş köşe
  assert.deepEqual([...suImg.data.slice(o, o + 3)], LACIVERT);
  assert.deepEqual([...kagitImg.data.slice(o, o + 3)], LACIVERT);
  assert.deepEqual([...saydam.data.slice(o, o + 3)], LACIVERT);
  assert.equal(saydam.data[o + 3], 255);
  // boş köşe: su zemininde su rengi, kâğıtta krem, saydamda alfa 0
  assert.deepEqual([...suImg.data.slice(e, e + 3)], [SU.r, SU.g, SU.b]);
  assert.deepEqual([...kagitImg.data.slice(e, e + 3)], [243, 233, 214]);
  assert.equal(saydam.data[e + 3], 0);
  // desen üç çıktıda da aynı alfa maskesinden gelir: kâğıtta boya gözüken her hücre
  // saydam çıktıda alfa > 0, su zemininde su renginden farklı olmalı
  let boyaliHucre = 0;
  for (let i = 0; i < saydam.data.length; i += 4) {
    const a = saydam.data[i + 3];
    if (a > 0) {
      boyaliHucre++;
      const kremMi = kagitImg.data[i] === 243 && kagitImg.data[i + 1] === 233 && kagitImg.data[i + 2] === 214;
      assert.equal(kremMi, false, 'alfası olan hücre kâğıtta krem kalmamalı');
    }
  }
  // yarıçap 8'lik damla ~200 hücre kaplar; saydam çıktının alfa maskesi de aynı sayıda
  assert.ok(boyaliHucre > 150 && boyaliHucre < 260, `boyali hücre: ${boyaliHucre}`);
  assert.equal(boyaliHucre, g.coverage() * 40 * 30);
});
