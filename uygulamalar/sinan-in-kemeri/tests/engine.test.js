// Sinan'ın Kemeri — motor testleri (node --test tests/)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../arch-engine.js');

const semi = (o) => Object.assign({ span: 3, rise: 1.5, thickness: 0.45, pierWidth: 1.4, pierHeight: 1.5, load: 0 }, o);
const ring = (m) => { const a = E.analyze(m); return { m, a }; };

test('geometri: taşlar, derzler, ayaklar tutarlı', () => {
  const m = E.buildArch(semi());
  assert.equal(m.n % 2, 0, 'taş sayısı çift olmalı (tepede derz)');
  assert.equal(m.joints.length, m.n + 1);
  assert.equal(m.blocks.length, m.n);
  assert.ok(Math.abs(m.joints[m.n / 2].ix) < 1e-9, 'tepe derzi x=0');
  assert.ok(Math.abs(m.joints[0].iy) < 1e-9 && Math.abs(m.joints[m.n].iy) < 1e-9, 'başlangıç derzleri y=0');
  for (const b of m.blocks) assert.ok(b.area > 0 && b.W > 0);
  // ince halkada alan ≈ yay boyu × kalınlık
  const thin = E.buildArch(semi({ thickness: 0.01 }));
  assert.ok(Math.abs(thin.ringArea - thin.curve.arcLen * 0.01) / thin.ringArea < 0.01);
  assert.ok(m.cost > thin.cost, 'kalın halka daha çok taş harcar');
  const wide = E.buildArch(semi({ pierWidth: 2.0 }));
  assert.ok(wide.cost > m.cost, 'geniş ayak daha çok taş harcar');
});

test('biçimler: yuvarlak, sivri (Sinan kemeri), basık', () => {
  assert.equal(E.shapeName(3, 1.5), 'yuvarlak');
  assert.equal(E.shapeName(3, 2.16), 'sivri');
  assert.equal(E.shapeName(3, 0.96), 'basik');
  for (const rise of [0.9, 1.5, 2.2]) {
    const m = E.buildArch(semi({ rise, load: 8 }));
    const a = E.analyze(m);
    assert.equal(a.thrustLine.length, m.n + 1, 'itki çizgisi her derzde bir nokta');
    const top = Math.max(...m.blocks.map(b => b.yTop));
    assert.ok(Math.abs(top - (rise + m.thickness)) < 0.05 || top > rise, 'dış yay tepede iç yayın üstünde');
  }
});

test('bilinen sonuç: yarım daire kemerin en ince hali t/R ≈ 0.107', () => {
  let lo = 0.05, hi = 0.6, R = 1.5;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    const a = E.analyze(E.buildArch(semi({ thickness: mid })));
    if (a.stable) hi = mid; else lo = mid;
  }
  const ratio = hi / R;
  assert.ok(ratio > 0.095 && ratio < 0.125, 't/R = ' + ratio.toFixed(3));
});

test('sağlam kemer: itki çizgisi bütün derzlerin içinden geçer', () => {
  const { m, a } = ring(E.buildArch(semi({ thickness: 0.5 })));
  assert.equal(a.stable, true);
  assert.ok(a.quality > 0.2, 'sağlamlık payı yüksek: ' + a.quality);
  for (const j of a.joints) {
    assert.ok(j.s >= -1e-6 && j.s <= 1 + 1e-6, 'derz ' + j.j + ' kesiti içinde (s=' + j.s.toFixed(3) + ')');
  }
  // tepe derzi çizgi üstte, başlangıç derzi altta: itki aşağı doğru akar
  assert.ok(a.yc > 1.4 && a.springPoint.y < 0.3);
  assert.ok(a.H > 0 && isFinite(a.H));
});

test('ince halka çöker ve sebebini tek cümleyle söyler', () => {
  const { m, a } = ring(E.buildArch(semi({ thickness: 0.12 })));
  assert.equal(a.stable, false);
  assert.equal(a.failure.mode, 'ring');
  assert.equal(a.failure.sub, 'crown');
  assert.match(a.message, /^[^.!?]+\.$/, 'tek cümle, tek nokta');
  assert.ok(a.ringMargin < 0);
});

test('basık kemer: çok basık kalınca çöker, sebep "basık"', () => {
  const { a } = ring(E.buildArch(semi({ rise: 0.96, thickness: 0.04, pierWidth: 1.8 })));
  assert.equal(a.stable, false);
  assert.equal(a.failure.mode, 'ring');
  assert.equal(a.failure.sub, 'flat');
  assert.match(a.message, /basık/);
});

test('ince ayak devrilir; kalın ayak ayakta tutar', () => {
  const thin = E.analyze(E.buildArch(semi({ thickness: 0.5, pierWidth: 0.2 })));
  assert.equal(thin.stable, false);
  assert.equal(thin.failure.mode, 'pier');
  assert.equal(thin.failure.sub, 'overturn');
  assert.match(thin.message, /Ayaklar/);
  const thick = E.analyze(E.buildArch(semi({ thickness: 0.5, pierWidth: 1.4 })));
  assert.equal(thick.stable, true);
  assert.ok(thick.pierSafety > 1);
});

test('yük artınca taş dayanmaz: güvenlik payı düşer', () => {
  const flat = (q) => E.analyze(E.buildArch({ span: 4, rise: 1.2, thickness: 0.35, pierWidth: 1.6, pierHeight: 2.0, load: q }));
  const low = flat(8), mid = flat(20), high = flat(50);
  assert.equal(low.stable, true);
  assert.ok(mid.qualityRaw < low.qualityRaw, 'yük arttıkça güvenlik payı azalır');
  assert.ok(mid.H > low.H * 1.5, 'yük arttıkça dışa iten kuvvet büyür');
  assert.equal(high.stable, false, 'aşırı yükte ayaklar devrilir');
  assert.equal(high.failure.mode, 'pier');
});

test('ayak denetimi halkanın izin verdiği en küçük itkiyle yapılır (H_min ≤ H_çizim)', () => {
  const a = E.analyze(E.buildArch(semi({ thickness: 0.45 })));
  assert.ok(a.Hmin <= a.H * 1.0001 + 1e-9);
});

test('göçme mekanizması: tepe x=0 doğrusunda kalır ve aşağı iner', () => {
  const m = E.buildArch(semi({ thickness: 0.12 }));
  const a = E.analyze(m);
  const mech = E.mechanism(m, a);
  assert.equal(mech.type, 'ring');
  assert.ok(mech.jLo > mech.c && mech.jLo < m.n, 'omuz mafsalı tepe ile başlangıç arasında');
  const rd = E.ringDirection(m, mech);
  assert.ok(rd.sMax > 0.05);
  const s = E.solveRing(mech, rd.dir * 0.04);
  assert.ok(s && s.drop > 0, 'tepe aşağı iner');
  // tepe noktası hâlâ simetri ekseninde
  const Arel = { x: mech.A.x - mech.B.x, y: mech.A.y - mech.B.y };
  const A2 = E.rot(Arel, { x: 0, y: 0 }, s.th2);
  assert.ok(Math.abs(s.Bp.x + A2.x) < 1e-6, 'tepe mafsalı x=0 (sapma ' + Math.abs(s.Bp.x + A2.x) + ')');
  // basamaklı çöküşte tepe gittikçe iner
  const s2 = E.solveRing(mech, rd.dir * 0.08);
  assert.ok(s2 && s2.drop > s.drop);
});

test('ayak devrilmesi mekanizması ayak ucundan döner', () => {
  const m = E.buildArch(semi({ thickness: 0.5, pierWidth: 0.2 }));
  const a = E.analyze(m);
  const mech = E.mechanism(m, a);
  assert.equal(mech.type, 'pier');
  assert.ok(Math.abs(mech.toeR.x - (m.span / 2 + m.pierWidth)) < 1e-9);
  assert.ok(Math.abs(mech.toeR.y + m.pierHeight) < 1e-9);
});

test('puanlama: az taş daha iyi, çökük tasarım sıfır', () => {
  const par = 4.0;
  const lean = E.buildArch(semi({ thickness: 0.25, pierWidth: 0.9 }));
  const fat = E.buildArch(semi({ thickness: 0.7, pierWidth: 1.6 }));
  const sl = E.scoreOf(E.analyze(lean), lean, par);
  const sf = E.scoreOf(E.analyze(fat), fat, par);
  assert.ok(sl.points > sf.points, 'az taş daha çok puan');
  assert.ok(sl.points <= 100);
  const dead = E.buildArch(semi({ thickness: 0.1 }));
  const sd = E.scoreOf(E.analyze(dead), dead, par);
  assert.equal(sd.stars, 0); assert.equal(sd.points, 0);
});

test('beş görev de çözülebilir: başlangıç ayakta (1 yıldız), hedefe (par) ulaşan çözüm var (3 yıldız)', () => {
  const cozum = {
    1: { rr: 0.82, thickness: 0.14, pierWidth: 0.40 },
    2: { rr: 0.76, thickness: 0.22, pierWidth: 0.70 },
    3: { rr: 0.84, thickness: 0.26, pierWidth: 0.80 },
    4: { rr: 0.38, thickness: 0.22, pierWidth: 1.40 },
    5: { rr: 0.32, thickness: 0.20, pierWidth: 1.90 }
  };
  assert.equal(E.LEVELS.length, 5);
  for (const L of E.LEVELS) {
    // başlangıç tasarımı
    const d0 = { span: L.span, rise: L.rise, thickness: L.thickness, pierWidth: L.pierWidth, pierHeight: L.pierHeight, load: L.load };
    const m0 = E.buildArch(d0), a0 = E.analyze(m0);
    assert.equal(a0.stable, true, L.name + ': başlangıç tasarımı ayakta olmalı');
    assert.equal(E.scoreOf(a0, m0, L.par).stars, 1, L.name + ': başlangıç 1 yıldız');
    // hedefe ulaşan çözüm
    const c = cozum[L.id];
    const d1 = { span: L.span, rise: L.span * c.rr, thickness: c.thickness, pierWidth: c.pierWidth, pierHeight: L.pierHeight, load: L.load };
    const m1 = E.buildArch(d1), a1 = E.analyze(m1);
    assert.equal(a1.stable, true, L.name + ': hedef çözüm ayakta olmalı');
    assert.ok(m1.cost <= L.par, L.name + ': hedef çözüm par altında (' + m1.cost.toFixed(2) + ' ≤ ' + L.par + ')');
    assert.equal(E.scoreOf(a1, m1, L.par).stars, 3, L.name + ': 3 yıldız');
    // sınırlar içinde mi (kaydırıcı aralıkları)
    assert.ok(c.thickness >= 0.14 && c.thickness <= 0.8);
    assert.ok(c.pierWidth >= 0.35 && c.pierWidth <= 2.4);
    assert.ok(c.rr >= 0.28 && c.rr <= 0.85);
  }
});

test('görevler kolaydan zora: taş hedefi ve açıklık artar', () => {
  for (let i = 1; i < E.LEVELS.length; i++) {
    assert.ok(E.LEVELS[i].span > E.LEVELS[i - 1].span);
    assert.ok(E.LEVELS[i].par > E.LEVELS[i - 1].par);
    assert.ok(E.LEVELS[i].load > E.LEVELS[i - 1].load);
  }
});
