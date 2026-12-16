'use strict';

const test = require('node:test');
const assert = require('node:assert');
const M = require('../motor.js');

function bellekDeposu() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    ham: () => m
  };
}

test('ayna döndürme 90 derece: / <-> \\', () => {
  assert.strictEqual(M.aynaDondur('/'), '\\');
  assert.strictEqual(M.aynaDondur('\\'), '/');
  assert.strictEqual(M.aynaDondur(M.aynaDondur('/')), '/');
});

test('yansıma kuralları (dört yön x iki ayna)', () => {
  // sağ gelen ışın: "/" yukarı, "\" aşağı
  assert.deepStrictEqual(M.yansit({ dx: 1, dy: 0 }, '/'), { dx: 0, dy: -1 });
  assert.deepStrictEqual(M.yansit({ dx: 1, dy: 0 }, '\\'), { dx: 0, dy: 1 });
  // sol gelen ışın: "/" aşağı, "\" yukarı
  assert.deepStrictEqual(M.yansit({ dx: -1, dy: 0 }, '/'), { dx: 0, dy: 1 });
  assert.deepStrictEqual(M.yansit({ dx: -1, dy: 0 }, '\\'), { dx: 0, dy: -1 });
  // yukarı gelen ışın: "/" sağa, "\" sola
  assert.deepStrictEqual(M.yansit({ dx: 0, dy: -1 }, '/'), { dx: 1, dy: 0 });
  assert.deepStrictEqual(M.yansit({ dx: 0, dy: -1 }, '\\'), { dx: -1, dy: 0 });
  // aşağı gelen ışın: "/" sola, "\" sağa
  assert.deepStrictEqual(M.yansit({ dx: 0, dy: 1 }, '/'), { dx: -1, dy: 0 });
  assert.deepStrictEqual(M.yansit({ dx: 0, dy: 1 }, '\\'), { dx: 1, dy: 0 });
});

test('beş bölüm var, id 1..5, her birinin hedefi ve çözümü tanımlı', () => {
  assert.strictEqual(M.BOLUMLER.length, 5);
  M.BOLUMLER.forEach((b, i) => {
    assert.strictEqual(b.id, i + 1);
    assert.ok(b.hedefler.length >= 1, 'bölüm ' + b.id + ' hedefsiz');
    assert.ok(Array.isArray(b.cozum) && b.cozum.length >= 1, 'bölüm ' + b.id + ' çözümsüz');
    // hedefler ve aynalar ızgara içinde ve çakışmıyor
    const yerler = new Set();
    for (const o of [...b.aynalar, ...b.hedefler, ...(b.engeller || [])]) {
      assert.ok(o.x >= 0 && o.x < M.IZGARA.cols && o.y >= 0 && o.y < M.IZGARA.rows, 'bölüm ' + b.id + ' ızgara dışı');
      const k = o.x + ',' + o.y;
      assert.ok(!yerler.has(k), 'bölüm ' + b.id + ' aynı hücrede iki nesne: ' + k);
      yerler.add(k);
    }
  });
});

for (const b of M.BOLUMLER) {
  test(`bölüm ${b.id} (${b.ad}): başlangıçta çözülmemiş`, () => {
    const oyun = M.oyunYarat(M.BOLUMLER, bellekDeposu());
    // ilgili bölüme geç (testte kaydı doldurup açıyoruz)
    const depo = bellekDeposu();
    depo.setItem(M.KAYIT_ANAHTARI, JSON.stringify({ acilan: 5, cozulen: [] }));
    const o2 = M.oyunYarat(M.BOLUMLER, depo);
    assert.strictEqual(o2.bolumSec(b.id), true);
    const d = o2.durum();
    assert.strictEqual(d.cozuldu, false, 'bölüm ' + b.id + ' başlangıçta çözülmüş');
    assert.strictEqual(d.hamle, 0);
    void oyun;
  });

  test(`bölüm ${b.id} (${b.ad}): kayıtlı çözüm bölümü bitirir, önekler bitirmez`, () => {
    const depo = bellekDeposu();
    depo.setItem(M.KAYIT_ANAHTARI, JSON.stringify({ acilan: 5, cozulen: [] }));
    const oyun = M.oyunYarat(M.BOLUMLER, depo);
    assert.strictEqual(oyun.bolumSec(b.id), true);

    for (let i = 0; i < b.cozum.length; i++) {
      const once = oyun.durum();
      assert.strictEqual(once.cozuldu, false, `bölüm ${b.id}: çözümün ${i}. hamlesinden önce bitmiş`);
      assert.strictEqual(oyun.aynaDondur(b.cozum[i]), true);
    }
    const son = oyun.durum();
    assert.strictEqual(son.cozuldu, true, 'bölüm ' + b.id + ' kayıtlı çözümle bitmedi');
    assert.strictEqual(son.isin.cozuldu, true);
    assert.strictEqual(son.isin.aydinlanan.length, b.hedefler.length, 'tüm hedefler aydınlanmalı');
    assert.strictEqual(son.hamle, b.cozum.length);
  });
}

test('bölüm 1: tek ayna, tek hamle öğretici', () => {
  const b = M.BOLUMLER[0];
  assert.strictEqual(b.aynalar.length, 1);
  assert.strictEqual(b.cozum.length, 1);
  const isin = M.isinYolu(b, [b.aynalar[0].yon]);
  assert.strictEqual(isin.cozuldu, false);
  assert.strictEqual(isin.durum, 'cikti');
});

test('bölüm 5: birden fazla ayna ve iki cam parçası', () => {
  const b = M.BOLUMLER[4];
  assert.ok(b.aynalar.length >= 3);
  assert.strictEqual(b.hedefler.length, 2);
  const isin = M.isinYolu(b, b.aynalar.map((a) => a.yon));
  assert.strictEqual(isin.cozuldu, false);
});

test('engelde duran ışın: bölüm 2 başlangıcı duvarda durur, cam yanmaz', () => {
  const b = M.BOLUMLER[1];
  const isin = M.isinYolu(b, b.aynalar.map((a) => a.yon));
  assert.strictEqual(isin.durum, 'engel');
  assert.strictEqual(isin.cozuldu, false);
  assert.deepStrictEqual(isin.aydinlanan, []);
  // ışın (2,5) engelinin üst kenarında (y = 5.0) bitmeli
  const uc = isin.noktalar[isin.noktalar.length - 1];
  assert.strictEqual(uc.x, 2.5);
  assert.strictEqual(uc.y, 5.0);
});

test('engel ışını keser: arada duvar varsa hedefe ulaşamaz', () => {
  const bolum = {
    kaynak: { x: 0, y: 0, yon: 'sag' },
    aynalar: [],
    engeller: [{ x: 2, y: 0 }],
    hedefler: [{ x: 4, y: 0, renk: '#fff' }]
  };
  const isin = M.isinYolu(bolum, []);
  assert.strictEqual(isin.durum, 'engel');
  assert.strictEqual(isin.cozuldu, false);
  assert.strictEqual(isin.adim, 2); // (0,0) adımı, (1,0) adımı engelde durur
});

test('döngü: bölüm 3 başlangıcı kapalı çembere girer, oyun donmaz', () => {
  const b = M.BOLUMLER[2];
  const isin = M.isinYolu(b, b.aynalar.map((a) => a.yon));
  assert.strictEqual(isin.durum, 'dongu');
  assert.strictEqual(isin.cozuldu, false);
  assert.deepStrictEqual(isin.aydinlanan, []);
  assert.ok(isin.noktalar.length < 30, 'döngü sonlu sayıda noktayla kesilmeli');
  assert.ok(isin.adim < 60, 'döngü sonlu adımda kesilmeli');
});

test('döngü: aynı hücreye dönen ışın tespit edilir (yapay düzenek)', () => {
  const bolum = {
    kaynak: { x: 4, y: 3, yon: 'sag' },
    aynalar: [
      { x: 5, y: 3, yon: '\\' },
      { x: 5, y: 4, yon: '/' },
      { x: 3, y: 4, yon: '\\' },
      { x: 3, y: 3, yon: '/' }
    ],
    engeller: [],
    hedefler: [{ x: 0, y: 0, renk: '#fff' }]
  };
  const isin = M.isinYolu(bolum, bolum.aynalar.map((a) => a.yon));
  assert.strictEqual(isin.durum, 'dongu');
  assert.strictEqual(isin.cozuldu, false);
});

test('bölüm 3: çember kırılınca ışın çıkar, sonra cama ulaşır', () => {
  const b = M.BOLUMLER[2];
  const depo = bellekDeposu();
  depo.setItem(M.KAYIT_ANAHTARI, JSON.stringify({ acilan: 5, cozulen: [] }));
  const oyun = M.oyunYarat(M.BOLUMLER, depo);
  oyun.bolumSec(3);
  oyun.aynaDondur(1); // çemberdeki aynayı çevir
  let d = oyun.durum();
  assert.strictEqual(d.isin.durum, 'cikti');
  assert.strictEqual(d.cozuldu, false);
  oyun.aynaDondur(4); // dışarıdaki aynayı hedefe çevir
  d = oyun.durum();
  assert.strictEqual(d.cozuldu, true);
  assert.strictEqual(d.isin.durum, 'cikti');
});

test('geri al: yönelimi ve hamle sayacını geri döndürür', () => {
  const depo = bellekDeposu();
  depo.setItem(M.KAYIT_ANAHTARI, JSON.stringify({ acilan: 5, cozulen: [] }));
  const oyun = M.oyunYarat(M.BOLUMLER, depo);
  oyun.bolumSec(2);
  const bas = oyun.durum();
  assert.strictEqual(oyun.aynaDondur(0), true);
  let d = oyun.durum();
  assert.strictEqual(d.hamle, 1);
  assert.strictEqual(d.yonelimler[0], '/');
  assert.strictEqual(d.isin.durum, 'cikti');
  assert.strictEqual(d.gecmisVar, true);
  assert.strictEqual(oyun.geriAl(), true);
  d = oyun.durum();
  assert.strictEqual(d.hamle, 0);
  assert.deepStrictEqual(d.yonelimler, bas.yonelimler);
  assert.strictEqual(d.isin.durum, 'engel');
  assert.strictEqual(d.gecmisVar, false);
  assert.strictEqual(oyun.geriAl(), false, 'boş geçmişte geri al bir şey yapmaz');
});

test('bölüm bitince ayna döndürme ve geri al kilitlenir', () => {
  const oyun = M.oyunYarat(M.BOLUMLER, bellekDeposu());
  assert.strictEqual(oyun.aynaDondur(0), true);
  assert.strictEqual(oyun.durum().cozuldu, true);
  assert.strictEqual(oyun.aynaDondur(0), false);
  assert.strictEqual(oyun.geriAl(), false);
});

test('yeniden başlat: bölüm başlangıç haline döner', () => {
  const depo = bellekDeposu();
  depo.setItem(M.KAYIT_ANAHTARI, JSON.stringify({ acilan: 5, cozulen: [] }));
  const oyun = M.oyunYarat(M.BOLUMLER, depo);
  oyun.bolumSec(4);
  const bas = oyun.durum();
  oyun.aynaDondur(0);
  oyun.aynaDondur(1);
  assert.strictEqual(oyun.durum().hamle, 2);
  oyun.yenidenBasla();
  const d = oyun.durum();
  assert.strictEqual(d.hamle, 0);
  assert.deepStrictEqual(d.yonelimler, bas.yonelimler);
  assert.strictEqual(d.gecmisVar, false);
  assert.strictEqual(d.cozuldu, false);
});

test('ilerleme tarayıcı deposunda saklanır; bölüm seçimi kilidi uygular', () => {
  const depo = bellekDeposu();
  const oyun = M.oyunYarat(M.BOLUMLER, depo);
  // başlangıçta yalnız bölüm 1 açık
  assert.strictEqual(oyun.bolumSec(2), false);
  assert.strictEqual(oyun.bolumSec(3), false);
  assert.strictEqual(oyun.bolumSec(1), true);

  // bölüm 1'i çöz -> bölüm 2 açılır ve depoya yazılır
  oyun.aynaDondur(0);
  assert.strictEqual(oyun.durum().cozuldu, true);
  const ham = JSON.parse(depo.getItem(M.KAYIT_ANAHTARI));
  assert.strictEqual(ham.acilan, 2);
  assert.deepStrictEqual(ham.cozulen, [1]);

  // yeni oturum aynı depoyla: bölüm 2 açık, bölüm 3 kilitli
  const oyun2 = M.oyunYarat(M.BOLUMLER, depo);
  assert.strictEqual(oyun2.durum().acilan, 2);
  assert.strictEqual(oyun2.bolumSec(2), true);
  assert.strictEqual(oyun2.bolumSec(3), false);

  // sonraki bölüm yalnız çözülünce geçer
  assert.strictEqual(oyun2.sonrakiBolum(), false);
  oyun2.aynaDondur(0);
  oyun2.aynaDondur(1);
  assert.strictEqual(oyun2.durum().cozuldu, true);
  assert.strictEqual(oyun2.sonrakiBolum(), true);
  assert.strictEqual(oyun2.durum().bolumId, 3);
  assert.strictEqual(oyun2.durum().hamle, 0);
});

test('depo bozuk ya da yoksa oyun yine çalışır', () => {
  const yok = M.oyunYarat(M.BOLUMLER, null);
  assert.strictEqual(yok.durum().acilan, 1);
  const bozuk = { getItem: () => '{bozuk json', setItem: () => { throw new Error('dolu'); } };
  const o = M.oyunYarat(M.BOLUMLER, bozuk);
  assert.strictEqual(o.durum().acilan, 1);
  assert.strictEqual(o.aynaDondur(0), true); // setItem hata atsa bile oyun devam eder
  assert.strictEqual(o.durum().cozuldu, true);
});
