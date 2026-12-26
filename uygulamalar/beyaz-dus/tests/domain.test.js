'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../src/domain');

// Testlerde "bugün": kayıt aralığı 20–22 Aralık olduğu için 21 Aralık rezervasyonun sürdüğü gündür
const BUGUN = '2026-12-21';

function kayit(ek = {}) {
  return {
    id: 'k1', no: 'BD-2026-0001', elbiseId: 'e1', musteriId: 'm1', tur: 'kiralik',
    teslimTarihi: '2026-12-20', iadeTarihi: '2026-12-22', durum: 'rezerve', toplam: 10000,
    tahsilatlar: [], depozito: { tutar: 5000, alindi: false, iadeTutari: null, hasarKesintisi: null, kapanisTarihi: null },
    provalar: [], ...ek
  };
}

test('kiralık aralıkları kesişen iki kayıt çakışır (uçlar dahil)', () => {
  const k = kayit({ durum: 'rezerve' });
  assert.ok(D.cakismaBul([k], { id: 'k2', elbiseId: 'e1', tur: 'kiralik', teslimTarihi: '2026-12-22', iadeTarihi: '2026-12-25' }, BUGUN));
  assert.ok(D.cakismaBul([k], { id: 'k2', elbiseId: 'e1', tur: 'kiralik', teslimTarihi: '2026-12-18', iadeTarihi: '2026-12-20' }, BUGUN));
  assert.ok(D.cakismaBul([k], { id: 'k2', elbiseId: 'e1', tur: 'kiralik', teslimTarihi: '2026-12-21', iadeTarihi: '2026-12-21' }, BUGUN));
});

test('kiralık aralıkları ayrık iki kayıt çakışmaz', () => {
  const k = kayit();
  assert.equal(D.cakismaBul([k], { id: 'k2', elbiseId: 'e1', tur: 'kiralik', teslimTarihi: '2026-12-23', iadeTarihi: '2026-12-25' }, BUGUN), null);
  assert.equal(D.cakismaBul([k], { id: 'k2', elbiseId: 'e1', tur: 'kiralik', teslimTarihi: '2026-12-10', iadeTarihi: '2026-12-19' }, BUGUN), null);
});

test('kendisi hariç tutulunca çakışma yok; başka elbise çakışmaz; iptal kayıt yer tutmaz', () => {
  const k = kayit();
  const iptal = kayit({ id: 'k0', durum: 'iptal' });
  assert.equal(D.cakismaBul([k], { id: 'k1', elbiseId: 'e1', tur: 'kiralik', teslimTarihi: '2026-12-20', iadeTarihi: '2026-12-22' }, BUGUN), null);
  assert.equal(D.cakismaBul([k], { id: 'k2', elbiseId: 'e9', tur: 'kiralik', teslimTarihi: '2026-12-20', iadeTarihi: '2026-12-22' }, BUGUN), null);
  assert.equal(D.cakismaBul([iptal], { id: 'k2', elbiseId: 'e1', tur: 'kiralik', teslimTarihi: '2026-12-20', iadeTarihi: '2026-12-22' }, BUGUN), null);
});

test('iade edilmiş kayıt kiralık aday için geçmiş tarihlerini tutar', () => {
  const k = kayit({ durum: 'iade' });
  assert.ok(D.cakismaBul([k], { id: 'k2', elbiseId: 'e1', tur: 'kiralik', teslimTarihi: '2026-12-21', iadeTarihi: '2026-12-23' }, BUGUN));
});

test('aktif satış kaydı elbiseyi kilitler; ileri tarihli kiralık varken satış açılamaz', () => {
  const satis = kayit({ id: 'ks', tur: 'satis', durum: 'rezerve', iadeTarihi: '' });
  assert.ok(D.cakismaBul([satis], { id: 'k2', elbiseId: 'e1', tur: 'kiralik', teslimTarihi: '2027-03-01', iadeTarihi: '2027-03-03' }, BUGUN));
  assert.ok(D.cakismaBul([kayit()], { id: 'k2', elbiseId: 'e1', tur: 'satis', teslimTarihi: '2026-12-30' }, BUGUN));
  // iptal edilen satış kilidi bırakır
  assert.equal(D.cakismaBul([{ ...satis, durum: 'iptal' }], { id: 'k2', elbiseId: 'e1', tur: 'kiralik', teslimTarihi: '2027-03-01', iadeTarihi: '2027-03-03' }, BUGUN), null);
});

test('kiradan dönmüş (iade) elbise satılabilir; teslimdeki elbise satılamaz; iadesi geçmiş rezerve satışı engellemez', () => {
  const aday = { id: 'k2', elbiseId: 'e1', tur: 'satis', teslimTarihi: '2026-12-30' };
  // kiradan dönmüş: satış serbest
  assert.equal(D.cakismaBul([kayit({ durum: 'iade' })], aday, '2026-12-26'), null);
  // elbise hâlâ müşteride (iade tarihi geçmiş olsa bile): satış engellenir
  const c = D.cakismaBul([kayit({ durum: 'teslim' })], aday, '2026-12-26');
  assert.ok(c); assert.match(c.neden, /müşteride/);
  // iadesi geçmiş, hiç teslim edilmemiş rezerve kayıt satışı engellemez
  assert.equal(D.cakismaBul([kayit({ durum: 'rezerve' })], aday, '2026-12-26'), null);
  // ileri tarihli rezerve kayıt engeller
  const c2 = D.cakismaBul([kayit({ durum: 'rezerve' })], aday, '2026-12-21');
  assert.ok(c2); assert.match(c2.neden, /ileri tarihli/);
});

test('gecikmiş uyarı: elbise hâlâ başka müşteride ve iadesi geçmişse uyarı verir', () => {
  const gec = kayit({ id: 'k1', durum: 'teslim', iadeTarihi: '2026-12-22' });
  const u = D.gecikmisUyari([gec], { id: 'k2', elbiseId: 'e1' }, '2026-12-26');
  assert.ok(u); assert.equal(u.gecikmeGun, 4); assert.equal(u.kayit.id, 'k1');
  assert.equal(D.gecikmisUyari([gec], { id: 'k2', elbiseId: 'e1' }, '2026-12-22'), null, 'iade günü gelmemişse uyarı yok');
  assert.equal(D.gecikmisUyari([{ ...gec, durum: 'iade' }], { id: 'k2', elbiseId: 'e1' }, '2026-12-26'), null, 'iade alınınca uyarı kalkar');
  assert.equal(D.gecikmisUyari([gec], { id: 'k2', elbiseId: 'e9' }, '2026-12-26'), null, 'başka elbise etkilenmez');
  assert.equal(D.gecikmisUyari([gec], { id: 'k1', elbiseId: 'e1' }, '2026-12-26'), null, 'kaydın kendisi hariç');
});

test('kalan hesabı: kapora ve taksitler düşülür, fazla ödenince sıfırda kalır', () => {
  const k = kayit({ toplam: 10000, tahsilatlar: [{ tutar: 3000 }, { tutar: 2500 }] });
  assert.equal(D.odenenToplam(k), 5500);
  assert.equal(D.kalanHesapla(k), 4500);
  assert.equal(D.kalanHesapla(kayit({ toplam: 100, tahsilatlar: [{ tutar: 150 }] })), 0);
});

test('depozito kapanışı: hasar kesintisi depozitodan düşülür, aşamaz', () => {
  assert.deepEqual(D.depozitoKapanis(5000, 1200), { iadeTutari: 3800, hasarKesintisi: 1200 });
  assert.deepEqual(D.depozitoKapanis(5000, 0), { iadeTutari: 5000, hasarKesintisi: 0 });
  assert.deepEqual(D.depozitoKapanis(5000, 9000), { iadeTutari: 0, hasarKesintisi: 5000 });
  assert.deepEqual(D.depozitoKapanis(5000, -100), { iadeTutari: 5000, hasarKesintisi: 0 });
});

test('hafta aralığı pazartesi–pazar; pazar günü aynı haftaya düşer', () => {
  // 26 Aralık 2026 Cumartesi
  assert.deepEqual(D.haftaAraligi('2026-12-26'), { baslangic: '2026-12-21', bitis: '2026-12-27' });
  assert.deepEqual(D.haftaAraligi('2026-12-27'), { baslangic: '2026-12-21', bitis: '2026-12-27' });
  assert.deepEqual(D.haftaAraligi('2026-12-28'), { baslangic: '2026-12-28', bitis: '2027-01-03' });
  assert.deepEqual(D.haftaAraligi('2027-01-01'), { baslangic: '2026-12-28', bitis: '2027-01-03' });
});

test('bu hafta teslim: yalnız rezerve/hazır ve hafta içindeki tarihler', () => {
  const liste = [
    kayit({ id: 'a', teslimTarihi: '2026-12-23', durum: 'hazir' }),
    kayit({ id: 'b', teslimTarihi: '2026-12-27', durum: 'rezerve' }),
    kayit({ id: 'c', teslimTarihi: '2026-12-28', durum: 'rezerve' }), // gelecek hafta
    kayit({ id: 'd', teslimTarihi: '2026-12-24', durum: 'teslim' }),  // verilmiş
    kayit({ id: 'e', teslimTarihi: '2026-12-25', durum: 'iptal' })
  ];
  assert.deepEqual(D.buHaftaTeslimler(liste, '2026-12-26').map(k => k.id), ['a', 'b']);
});

test('bu hafta provalar: hafta içi, yapılmamış, iptal/iade kayıtlar hariç', () => {
  const liste = [
    kayit({ id: 'a', provalar: [{ tarih: '2026-12-22', saat: '14:00', yapildi: false }] }),
    kayit({ id: 'b', provalar: [{ tarih: '2026-12-22', saat: '10:00', yapildi: false }] }),
    kayit({ id: 'c', provalar: [{ tarih: '2026-12-22', saat: '11:00', yapildi: true }] }),
    kayit({ id: 'd', durum: 'iptal', provalar: [{ tarih: '2026-12-22', saat: '12:00', yapildi: false }] }),
    kayit({ id: 'e', provalar: [{ tarih: '2026-12-29', saat: '09:00', yapildi: false }] })
  ];
  assert.deepEqual(D.buHaftaProvalar(liste, '2026-12-26').map(p => p.kayitId), ['b', 'a']);
});

test('gecikmiş iade: teslimde kalmış ve iade tarihi geçmiş kiralıklar', () => {
  const liste = [
    kayit({ id: 'a', durum: 'teslim', iadeTarihi: '2026-12-24' }),
    kayit({ id: 'b', durum: 'teslim', iadeTarihi: '2026-12-26' }), // bugün son gün
    kayit({ id: 'c', durum: 'iade', iadeTarihi: '2026-12-20' }),
    kayit({ id: 'd', durum: 'teslim', tur: 'satis', iadeTarihi: '' }),
    kayit({ id: 'e', durum: 'teslim', iadeTarihi: '2026-12-22' })
  ];
  assert.deepEqual(D.gecikmisIadeler(liste, '2026-12-26').map(k => k.id), ['e', 'a']);
});

test('aylık rapor: gelir = tahsilat + hasar kesintisi; depozito emanet; iptal kapora gelirde kalır; alacak aktif kayıtlardan', () => {
  const liste = [
    kayit({ id: 'a', durum: 'teslim', toplam: 10000, tahsilatlar: [{ tarih: '2026-12-05', tutar: 3000 }, { tarih: '2026-12-20', tutar: 4000 }] }),
    kayit({ id: 'b', durum: 'iade', toplam: 8000, tahsilatlar: [{ tarih: '2026-12-10', tutar: 8000 }], depozito: { tutar: 4000, alindi: true, alimTarihi: '2026-12-10', hasarKesintisi: 500, iadeTutari: 3500, kapanisTarihi: '2026-12-18' } }),
    kayit({ id: 'c', durum: 'iptal', toplam: 12000, tahsilatlar: [{ tarih: '2026-12-12', tutar: 2000 }], depozito: { tutar: 3000, alindi: true, alimTarihi: '2026-12-12', hasarKesintisi: 0, iadeTutari: 3000, kapanisTarihi: '2026-12-15' } }),
    kayit({ id: 'd', durum: 'rezerve', toplam: 6000, tahsilatlar: [{ tarih: '2026-11-28', tutar: 1000 }], depozito: { tutar: 2000, alindi: false } })
  ];
  const r = D.ayRaporu(liste, 2026, 12);
  assert.equal(r.elbiseTahsilati, 3000 + 4000 + 8000 + 2000);
  assert.equal(r.hasarGeliri, 500);
  assert.equal(r.gelir, 17500);
  assert.equal(r.depozitoAlinan, 4000 + 3000);
  assert.equal(r.depozitoIadesi, 3500 + 3000);
  assert.equal(r.depozitoKasa, 500);
  assert.equal(r.nakitGiris, 17500 + 7000);
  assert.equal(r.nakitCikis, 6500);
  // alacak: a kalan 3000, d kalan 5000; iade ve iptal sayılmaz
  assert.deepEqual(r.alacaklar.map(a => [a.kayitId, a.kalan]).sort(), [['a', 3000], ['d', 5000]]);
  assert.equal(r.alacakToplam, 8000);
});

test('depozito alınmamış hasar kesintisi (kapanış tarihi yok) hasar gelirine yazılmaz; iade edilmiş kaydın kalanı alacakta durur', () => {
  const liste = [
    // depozito alınmadı, 2000 hasar borç olarak toplama eklendi (tahsilat yok, kapanış yok)
    kayit({ id: 'a', durum: 'iade', toplam: 10000, tahsilatlar: [{ tarih: '2026-12-05', tutar: 3000 }], depozito: { tutar: 5000, alindi: false, alimTarihi: '', hasarKesintisi: 2000, iadeTutari: null, kapanisTarihi: null } })
  ];
  const r = D.ayRaporu(liste, 2026, 12);
  assert.equal(r.hasarGeliri, 0, 'iade anında hasar geliri yazılmaz');
  assert.equal(r.gelir, 3000);
  // toplam 8000 + 2000 hasar = 10000, ödenen 3000 → kalan 7000 alacakta
  assert.deepEqual(r.alacaklar.map(a => [a.kayitId, a.kalan]), [['a', 7000]], 'kalan (elbise borcu + hasar) alacakta');
  // hasar sonradan tahsil edilince (tahsilat satırı) gelire girer
  liste[0].tahsilatlar.push({ tarih: '2026-12-20', tutar: 2000, tur: 'taksit' });
  const r2 = D.ayRaporu(liste, 2026, 12);
  assert.equal(r2.gelir, 5000);
  assert.equal(r2.alacaklar[0].kalan, 5000);
});

test('açık depozito: alınmış ama kapanmamış olanlar', () => {
  const liste = [
    kayit({ depozito: { tutar: 5000, alindi: true, kapanisTarihi: null } }),
    kayit({ id: 'k2', depozito: { tutar: 3000, alindi: true, kapanisTarihi: '2026-12-18' } }),
    kayit({ id: 'k3', depozito: { tutar: 4000, alindi: false } }),
    kayit({ id: 'k4', depozito: null })
  ];
  assert.equal(D.acikDepozitoToplami(liste), 5000);
});

test('kayıt doğrulama: zorunlu alanlar ve tarih mantığı', () => {
  const elbise = { kullanim: 'ikisi' };
  assert.deepEqual(D.kayitDogrula({ tur: 'kiralik', teslimTarihi: '2026-12-20', iadeTarihi: '2026-12-22', toplam: 5000, kapora: 1000, depozitoTutari: 3000 }, elbise), []);
  assert.ok(D.kayitDogrula({ tur: 'kiralik', teslimTarihi: '2026-12-20', iadeTarihi: '2026-12-19', toplam: 5000 }, elbise).length > 0);
  assert.ok(D.kayitDogrula({ tur: 'kiralik', teslimTarihi: '2026-12-20', toplam: 5000 }, elbise).length > 0);
  assert.ok(D.kayitDogrula({ tur: 'satis', teslimTarihi: '2026-12-20', toplam: 5000, kapora: 6000 }, elbise).length > 0);
  assert.ok(D.kayitDogrula({ tur: 'kiralik', teslimTarihi: '2026-02-30', iadeTarihi: '2026-03-02', toplam: 1 }, elbise).length > 0);
  assert.ok(D.kayitDogrula({ tur: 'satis', teslimTarihi: '2026-12-20', toplam: 1 }, { kullanim: 'kiralik' }).length > 0);
});

test('elbise durumu kayıtlardan türetilir', () => {
  const e = { id: 'e1' };
  assert.equal(D.elbiseDurumu(e, [], '2026-12-26').kod, 'musait');
  assert.equal(D.elbiseDurumu(e, [kayit({ durum: 'rezerve' })], '2026-12-26').kod, 'rezerve');
  assert.equal(D.elbiseDurumu(e, [kayit({ durum: 'teslim' })], '2026-12-26').kod, 'kirada');
  assert.equal(D.elbiseDurumu(e, [kayit({ durum: 'teslim', tur: 'satis', iadeTarihi: '' })], '2026-12-26').kod, 'satildi');
  assert.equal(D.elbiseDurumu(e, [kayit({ durum: 'iade' })], '2026-12-26').kod, 'musait');
});
