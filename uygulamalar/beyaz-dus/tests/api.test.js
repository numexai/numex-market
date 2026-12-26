'use strict';
// Uçtan uca API testi: sunucuyu geçici veri klasörü ve ayrı portla başlatır.
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const KOK = path.join(__dirname, '..');
const PORT = 4199 + Math.floor(Math.random() * 300);
const VERI = fs.mkdtempSync(path.join(os.tmpdir(), 'bd-test-'));
const TABAN = `http://127.0.0.1:${PORT}`;
let sunucu;

function gun(delta = 0) {
  const d = new Date();
  d.setDate(d.getDate() + delta);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function istek(yol, { yontem = 'GET', govde, token } = {}) {
  const r = await fetch(TABAN + yol, {
    method: yontem,
    headers: { ...(govde ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: govde ? JSON.stringify(govde) : undefined
  });
  let veri = null; try { veri = await r.json(); } catch { /* boş */ }
  return { kod: r.status, veri };
}

async function sunucuBekle() {
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(TABAN + '/api/durum'); if (r.ok) return; } catch { /* henüz */ }
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('Sunucu açılmadı');
}

test.before(async () => {
  sunucu = spawn(process.execPath, ['server.js'], { cwd: KOK, env: { ...process.env, PORT: String(PORT), BD_VERI: VERI }, stdio: 'pipe' });
  await sunucuBekle();
});
test.after(() => {
  if (sunucu) sunucu.kill();
  try { fs.rmSync(VERI, { recursive: true, force: true }); } catch { /* önemsiz */ }
});

let sahipT, calisanT, kiralikElbise, satilikElbise, kayitK, kayitS;

test('ilk durum: kurulu değil', async () => {
  const r = await istek('/api/durum');
  assert.equal(r.kod, 200); assert.equal(r.veri.kurulu, false);
});

test('kurulum, giriş ve rol ayrımı', async () => {
  assert.equal((await istek('/api/kurulum', { yontem: 'POST', govde: { pin: '12' } })).kod, 400);
  const k = await istek('/api/kurulum', { yontem: 'POST', govde: { pin: '2612' } });
  assert.equal(k.kod, 200); sahipT = k.veri.token;
  assert.ok(sahipT);
  assert.equal((await istek('/api/kurulum', { yontem: 'POST', govde: { pin: '9999' } })).kod, 400, 'ikinci kurulum reddedilir');
  assert.equal((await istek('/api/giris', { yontem: 'POST', govde: { rol: 'sahip', pin: '0000' } })).kod, 401);
  const c = await istek('/api/giris', { yontem: 'POST', govde: { rol: 'calisan', ad: 'Ayşe' } });
  assert.equal(c.kod, 200); calisanT = c.veri.token;
  assert.equal(c.veri.ben.rol, 'calisan');
  // girişsiz erişim
  assert.equal((await istek('/api/kayitlar')).kod, 401);
  // çalışan kazancı göremez, ayar değiştiremez, silemez
  assert.equal((await istek('/api/rapor', { token: calisanT })).kod, 403);
  assert.equal((await istek('/api/ayarlar', { yontem: 'PUT', token: calisanT, govde: { magazaAdi: 'X' } })).kod, 403);
  // sahip görür
  assert.equal((await istek('/api/rapor', { token: sahipT })).kod, 200);
});

test('elbise ekleme: çalışan ekler, çalışan silemez, sahip siler', async () => {
  const e1 = await istek('/api/elbiseler', { yontem: 'POST', token: calisanT, govde: { ad: 'Dantel Balık', tur: 'gelinlik', kullanim: 'ikisi', beden: '38', kiralamaFiyat: 10000, satisFiyat: 45000, depozito: 5000 } });
  assert.equal(e1.kod, 201); kiralikElbise = e1.veri;
  assert.equal(kiralikElbise.kod, 'EL-001');
  const e2 = await istek('/api/elbiseler', { yontem: 'POST', token: sahipT, govde: { ad: 'Zümrüt Saten', tur: 'abiye', kullanim: 'satis', satisFiyat: 8000 } });
  assert.equal(e2.kod, 201); satilikElbise = e2.veri;
  assert.equal((await istek('/api/elbiseler/' + kiralikElbise.id, { yontem: 'DELETE', token: calisanT })).kod, 403);
  const gecici = await istek('/api/elbiseler', { yontem: 'POST', token: sahipT, govde: { ad: 'Silinecek', tur: 'abiye', kullanim: 'kiralik', kiralamaFiyat: 1000, depozito: 500 } });
  assert.equal((await istek('/api/elbiseler/' + gecici.veri.id, { yontem: 'DELETE', token: sahipT })).kod, 200);
});

test('kayıt açma, çakışma kilidi, fazla tahsilat engeli', async () => {
  const govde = { musteriAd: 'Elif Yılmaz', musteriTelefon: '0555 111 22 33', elbiseId: kiralikElbise.id, tur: 'kiralik', dugunTarihi: gun(5), teslimTarihi: gun(3), iadeTarihi: gun(6), toplam: 10000, kapora: 3000, depozitoTutari: 5000, depozitoAlindi: true, provalar: [{ tarih: gun(1), saat: '14:00', not: 'İlk prova' }] };
  const k = await istek('/api/kayitlar', { yontem: 'POST', token: calisanT, govde });
  assert.equal(k.kod, 201, JSON.stringify(k.veri)); kayitK = k.veri;
  assert.equal(kayitK.no, `BD-${new Date().getFullYear()}-0001`);
  assert.equal(kayitK.odenen, 3000); assert.equal(kayitK.kalan, 7000); assert.equal(kayitK.durum, 'rezerve');
  assert.equal(kayitK.depozito.alindi, true);
  // aynı elbise aynı tarihlerde ikinci kişiye verilemez
  const c1 = await istek('/api/kayitlar', { yontem: 'POST', token: calisanT, govde: { ...govde, musteriAd: 'Başka Müşteri' } });
  assert.equal(c1.kod, 409);
  // aralık kesişimi: iade gününde başlayan yeni kiralama da çakışır
  const c2 = await istek('/api/kayitlar', { yontem: 'POST', token: calisanT, govde: { ...govde, musteriAd: 'Başka', teslimTarihi: gun(6), iadeTarihi: gun(8) } });
  assert.equal(c2.kod, 409);
  // sonraki boş tarih açılabilir
  const c3 = await istek('/api/kayitlar', { yontem: 'POST', token: calisanT, govde: { ...govde, musteriAd: 'Sonraki Müşteri', teslimTarihi: gun(7), iadeTarihi: gun(9), dugunTarihi: gun(8), provalar: [] } });
  assert.equal(c3.kod, 201);
  // fazla tahsilat engeli; kalanı aşan 7001 reddedilir
  const t1 = await istek(`/api/kayitlar/${kayitK.id}/tahsilat`, { yontem: 'POST', token: calisanT, govde: { tutar: 7001, tur: 'taksit' } });
  assert.equal(t1.kod, 400);
  const t2 = await istek(`/api/kayitlar/${kayitK.id}/tahsilat`, { yontem: 'POST', token: calisanT, govde: { tutar: 4000, tur: 'taksit' } });
  assert.equal(t2.kod, 201); assert.equal(t2.veri.kalan, 3000);
  // kayıt düzenleme: tarihi çakışan aralığa çekmek engellenir
  const du = await istek(`/api/kayitlar/${kayitK.id}`, { yontem: 'PUT', token: calisanT, govde: { teslimTarihi: gun(7), iadeTarihi: gun(9) } });
  assert.equal(du.kod, 409);
});

test('satış kaydı elbiseyi kilitler; kiralık varken satış açılamaz', async () => {
  const kiralikVarkenSatis = await istek('/api/kayitlar', { yontem: 'POST', token: sahipT, govde: { musteriAd: 'A', elbiseId: kiralikElbise.id, tur: 'satis', teslimTarihi: gun(20), toplam: 45000, kapora: 5000 } });
  assert.equal(kiralikVarkenSatis.kod, 409);
  const s = await istek('/api/kayitlar', { yontem: 'POST', token: sahipT, govde: { musteriAd: 'Zeynep Kaya', elbiseId: satilikElbise.id, tur: 'satis', dugunTarihi: gun(10), teslimTarihi: gun(8), toplam: 8000, kapora: 2000 } });
  assert.equal(s.kod, 201); kayitS = s.veri;
  assert.equal(kayitS.depozito, null);
  const ikinci = await istek('/api/kayitlar', { yontem: 'POST', token: sahipT, govde: { musteriAd: 'B', elbiseId: satilikElbise.id, tur: 'satis', teslimTarihi: gun(30), toplam: 8000, kapora: 0 } });
  assert.equal(ikinci.kod, 409);
  // satış teslim edilince elbise "satildi"
  await istek(`/api/kayitlar/${kayitS.id}/durum`, { yontem: 'POST', token: sahipT, govde: { durum: 'teslim' } });
  const elbiseler = await istek('/api/elbiseler', { token: sahipT });
  assert.equal(elbiseler.veri.find(e => e.id === satilikElbise.id).durum.kod, 'satildi');
});

test('teslim, iade, hasar kesintisi ve depozito hesabı', async () => {
  assert.equal((await istek(`/api/kayitlar/${kayitK.id}/iade`, { yontem: 'POST', token: calisanT, govde: {} })).kod, 400, 'teslim edilmeden iade alınmaz');
  assert.equal((await istek(`/api/kayitlar/${kayitK.id}/durum`, { yontem: 'POST', token: calisanT, govde: { durum: 'hazir' } })).kod, 200);
  const tes = await istek(`/api/kayitlar/${kayitK.id}/durum`, { yontem: 'POST', token: calisanT, govde: { durum: 'teslim' } });
  assert.equal(tes.kod, 200); assert.equal(tes.veri.durum, 'teslim');
  // depozitodan büyük kesinti reddedilir
  assert.equal((await istek(`/api/kayitlar/${kayitK.id}/iade`, { yontem: 'POST', token: calisanT, govde: { hasarKesintisi: 6000 } })).kod, 400);
  const i = await istek(`/api/kayitlar/${kayitK.id}/iade`, { yontem: 'POST', token: calisanT, govde: { hasarKesintisi: 500, hasarNotu: 'etekte yırtık' } });
  assert.equal(i.kod, 200);
  assert.equal(i.veri.durum, 'iade');
  assert.equal(i.veri.depozito.hasarKesintisi, 500);
  assert.equal(i.veri.depozito.iadeTutari, 4500);
  assert.equal(i.veri.kalan, 3000, 'kalan borç iade sonrası da durur');
  assert.equal((await istek(`/api/kayitlar/${kayitK.id}/iade`, { yontem: 'POST', token: calisanT, govde: {} })).kod, 400, 'ikinci iade reddedilir');
});

test('vazgeçme: kapora mağazada kalır, alınmış depozito tam iade sayılır, kalan silinir', async () => {
  const k = await istek('/api/kayitlar', { yontem: 'POST', token: calisanT, govde: { musteriAd: 'Merve Vazgeçen', elbiseId: kiralikElbise.id, tur: 'kiralik', teslimTarihi: gun(40), iadeTarihi: gun(42), toplam: 10000, kapora: 2500, depozitoTutari: 5000, depozitoAlindi: true } });
  assert.equal(k.kod, 201);
  await istek(`/api/kayitlar/${k.veri.id}/durum`, { yontem: 'POST', token: calisanT, govde: { durum: 'hazir' } });
  const ip = await istek(`/api/kayitlar/${k.veri.id}/iptal`, { yontem: 'POST', token: calisanT, govde: { neden: 'düğün iptal' } });
  assert.equal(ip.kod, 200);
  assert.equal(ip.veri.durum, 'iptal');
  assert.equal(ip.veri.iptal.kaporaKaldi, 2500);
  assert.equal(ip.veri.depozito.iadeTutari, 5000);
  assert.equal(ip.veri.depozito.hasarKesintisi, 0);
  assert.ok(ip.veri.depozito.kapanisTarihi);
  // iptal kayda tahsilat girilemez; elbise tekrar müsait
  assert.equal((await istek(`/api/kayitlar/${k.veri.id}/tahsilat`, { yontem: 'POST', token: calisanT, govde: { tutar: 100 } })).kod, 400);
  const bos = await istek('/api/kayitlar', { yontem: 'POST', token: calisanT, govde: { musteriAd: 'Yeni', elbiseId: kiralikElbise.id, tur: 'kiralik', teslimTarihi: gun(40), iadeTarihi: gun(42), toplam: 10000, kapora: 1000, depozitoTutari: 5000 } });
  assert.equal(bos.kod, 201, 'iptal edilen kayıt elbiseyi tutmaz');
});

test('özet: bu hafta teslim, prova, gecikmiş iade', async () => {
  // Gecikmiş iade için: bugün teslim edilmiş, iade tarihi 2 gün önce
  const d = await istek('/api/kayitlar', { yontem: 'POST', token: sahipT, govde: { musteriAd: 'Gecikmiş', elbiseId: kiralikElbise.id, tur: 'kiralik', teslimTarihi: gun(-4), iadeTarihi: gun(-2), toplam: 9000, kapora: 2000, depozitoTutari: 4000, depozitoAlindi: true } });
  assert.equal(d.kod, 201, JSON.stringify(d.veri));
  await istek(`/api/kayitlar/${d.veri.id}/durum`, { yontem: 'POST', token: sahipT, govde: { durum: 'teslim' } });
  const o = await istek('/api/ozet', { token: calisanT });
  assert.equal(o.kod, 200);
  assert.ok(o.veri.gecikmisIade.some(k => k.no === d.veri.no), 'gecikmiş iade listede');
  assert.ok(o.veri.gecikmisIade[0].gecikmeGun >= 2);
  assert.ok(o.veri.buHaftaTeslim.length >= 0);
  assert.equal(o.veri.gelir, undefined, 'özet çalışana para toplamı vermez');
});

test('aylık rapor (sahip): kazanç, alacaklar, emanet depozito', async () => {
  const simdi = new Date();
  const r = await istek(`/api/rapor?yil=${simdi.getFullYear()}&ay=${simdi.getMonth() + 1}`, { token: sahipT });
  assert.equal(r.kod, 200);
  // bu ay: Elif kapora 3000 + taksit 4000, Sonraki kapora 3000, Zeynep kapora 2000, Merve kapora 2500, Gecikmiş kapora 2000, Yeni kapora 1000 = 17500; hasar 500
  assert.equal(r.veri.elbiseTahsilati, 17500);
  assert.equal(r.veri.hasarGeliri, 500);
  assert.equal(r.veri.gelir, 18000);
  // alacak: Elif 3000 (iade durumunda, kalan duruyor), Sonraki 7000, Zeynep 6000 (teslim), Gecikmiş 7000, Yeni 9000
  const alacaklar = Object.fromEntries(r.veri.alacaklar.map(a => [a.musteriAd, a.kalan]));
  assert.equal(alacaklar['Elif Yılmaz'], 3000);
  assert.equal(alacaklar['Sonraki Müşteri'], 7000);
  assert.equal(alacaklar['Zeynep Kaya'], 6000);
  assert.equal(alacaklar['Merve Vazgeçen'], undefined, 'iptal kayıt alacak sayılmaz');
  assert.equal(r.veri.alacakToplam, 3000 + 7000 + 6000 + 7000 + 9000);
  // emanet: Sonraki 5000 + Gecikmiş 4000 (alındı, kapanmadı); Yeni'nin depozitosu henüz alınmadı; Elif kapandı; Merve iade sayıldı
  assert.equal(r.veri.acikDepozito, 9000);
  assert.equal(r.veri.tahsilatlar.every(t => t.musteriAd && t.elbiseAd), true);
  // çalışan raporu göremez
  assert.equal((await istek(`/api/rapor?yil=${simdi.getFullYear()}&ay=${simdi.getMonth() + 1}`, { token: calisanT })).kod, 403);
});

test('kalıcılık: diskte db.json ve günlük yedek var; sunucu yeniden açılınca veri duruyor', async () => {
  const dbYol = path.join(VERI, 'db.json');
  assert.ok(fs.existsSync(dbYol), 'db.json diskte');
  const yedekler = fs.readdirSync(path.join(VERI, 'yedekler'));
  assert.ok(yedekler.some(f => /^db-\d{4}-\d{2}-\d{2}\.json$/.test(f)), 'günlük yedek yazılmış');
  const onceki = JSON.parse(fs.readFileSync(dbYol, 'utf8'));
  const kayitSayisi = onceki.kayitlar.length;
  // yeniden başlat
  sunucu.kill();
  sunucu = spawn(process.execPath, ['server.js'], { cwd: KOK, env: { ...process.env, PORT: String(PORT), BD_VERI: VERI }, stdio: 'pipe' });
  await sunucuBekle();
  const g = await istek('/api/giris', { yontem: 'POST', govde: { rol: 'sahip', pin: '2612' } });
  assert.equal(g.kod, 200, 'şifre de diskte kalıcı');
  sahipT = g.veri.token; // oturumlar bellekte tutulur; sunucu yeniden açılınca yeniden giriş gerekir
  const c = await istek('/api/giris', { yontem: 'POST', govde: { rol: 'calisan', ad: 'Ayşe' } });
  calisanT = c.veri.token;
  const liste = await istek('/api/kayitlar', { token: g.veri.token });
  assert.equal(liste.veri.length, kayitSayisi);
});

test('sahip şifre değiştirme ve ayarlar', async () => {
  assert.equal((await istek('/api/ayarlar/pin', { yontem: 'POST', token: sahipT, govde: { mevcut: '0000', yeni: '5555' } })).kod, 401);
  assert.equal((await istek('/api/ayarlar/pin', { yontem: 'POST', token: sahipT, govde: { mevcut: '2612', yeni: '5555' } })).kod, 200);
  assert.equal((await istek('/api/giris', { yontem: 'POST', govde: { rol: 'sahip', pin: '2612' } })).kod, 401);
  assert.equal((await istek('/api/giris', { yontem: 'POST', govde: { rol: 'sahip', pin: '5555' } })).kod, 200);
  const a = await istek('/api/ayarlar', { yontem: 'PUT', token: sahipT, govde: { magazaAdi: 'Beyaz Düş', sozlesmeNotu: 'Kuru temizleme müşteriye aittir.' } });
  assert.equal(a.kod, 200); assert.equal(a.veri.sozlesmeNotu, 'Kuru temizleme müşteriye aittir.');
});

// ---------- düzeltme 1–4: sonradan tahsilat, iadeden sonra satış, depozitosuz hasar borcu, gecikmiş uyarı ----------

test('kiradan dönmüş elbise satılabilir; ileri tarihli ya da teslimdeki kiralık satışı engeller', async () => {
  const el = (await istek('/api/elbiseler', { yontem: 'POST', token: sahipT, govde: { ad: 'Satılabilir Gelinlik', tur: 'gelinlik', kullanim: 'ikisi', kiralamaFiyat: 6000, satisFiyat: 30000, depozito: 3000 } })).veri;
  const kira = await istek('/api/kayitlar', { yontem: 'POST', token: sahipT, govde: { musteriAd: 'Kira Müşterisi', elbiseId: el.id, tur: 'kiralik', teslimTarihi: gun(3), iadeTarihi: gun(6), toplam: 6000, kapora: 1000, depozitoTutari: 3000, depozitoAlindi: true } });
  assert.equal(kira.kod, 201, JSON.stringify(kira.veri));
  // ileri tarihli kiralık varken satış yok
  const alici = { musteriAd: 'Alıcı', elbiseId: el.id, tur: 'satis', teslimTarihi: gun(10), toplam: 30000, kapora: 5000 };
  const s1 = await istek('/api/kayitlar', { yontem: 'POST', token: sahipT, govde: alici });
  assert.equal(s1.kod, 409);
  // elbise müşteride (teslim) iken de satış yok
  await istek(`/api/kayitlar/${kira.veri.id}/durum`, { yontem: 'POST', token: sahipT, govde: { durum: 'hazir' } });
  await istek(`/api/kayitlar/${kira.veri.id}/durum`, { yontem: 'POST', token: sahipT, govde: { durum: 'teslim' } });
  const s2 = await istek('/api/kayitlar', { yontem: 'POST', token: sahipT, govde: alici });
  assert.equal(s2.kod, 409);
  // kiradan dönünce (iade) satış açılır
  const iade = await istek(`/api/kayitlar/${kira.veri.id}/iade`, { yontem: 'POST', token: sahipT, govde: { hasarKesintisi: 0 } });
  assert.equal(iade.kod, 200);
  const s3 = await istek('/api/kayitlar', { yontem: 'POST', token: sahipT, govde: alici });
  assert.equal(s3.kod, 201, JSON.stringify(s3.veri));
  assert.equal(s3.veri.tur, 'satis');
});

test('depozito alınmamışsa hasar bedeli borç yazılır, tahsil edilince kazanca girer', async () => {
  const el = (await istek('/api/elbiseler', { yontem: 'POST', token: sahipT, govde: { ad: 'Depozitosuz Abiye', tur: 'abiye', kullanim: 'kiralik', kiralamaFiyat: 8000, depozito: 3000 } })).veri;
  const k = await istek('/api/kayitlar', { yontem: 'POST', token: sahipT, govde: { musteriAd: 'Borçlu Müşteri', elbiseId: el.id, tur: 'kiralik', teslimTarihi: gun(2), iadeTarihi: gun(5), toplam: 8000, kapora: 1000, depozitoTutari: 3000, depozitoAlindi: false } });
  assert.equal(k.kod, 201);
  await istek(`/api/kayitlar/${k.veri.id}/durum`, { yontem: 'POST', token: sahipT, govde: { durum: 'teslim' } });
  const simdi = new Date();
  const ayParam = `yil=${simdi.getFullYear()}&ay=${simdi.getMonth() + 1}`;
  const once = (await istek('/api/rapor?' + ayParam, { token: sahipT })).veri;
  // depozito alınmadığı için depozito tutarından büyük hasar da kabul edilir ve borç yazılır (ödenmiş sayılmaz)
  const iade = await istek(`/api/kayitlar/${k.veri.id}/iade`, { yontem: 'POST', token: sahipT, govde: { hasarKesintisi: 4000, hasarNotu: 'kalıcı leke' } });
  assert.equal(iade.kod, 200, JSON.stringify(iade.veri));
  assert.equal(iade.veri.depozito.alindi, false);
  assert.equal(iade.veri.depozito.hasarKesintisi, 4000);
  assert.equal(iade.veri.tahsilatlar.length, 1, 'hasar bedeli tahsilat olarak yazılmaz');
  assert.equal(iade.veri.kalan, 8000 + 4000 - 1000, 'hasar bedeli borç olarak kalana eklenir');
  const ara = (await istek('/api/rapor?' + ayParam, { token: sahipT })).veri;
  assert.equal(ara.gelir, once.gelir, 'iade anında kazanç artmaz');
  assert.equal(ara.hasarGeliri, once.hasarGeliri);
  assert.ok(ara.alacaklar.some(a => a.kayitId === k.veri.id && a.kalan === 11000), 'borç alacak listesinde görünür');
  // iade edilmiş kayda sonradan tahsilat girilebilir → kazanca girer
  const t = await istek(`/api/kayitlar/${k.veri.id}/tahsilat`, { yontem: 'POST', token: sahipT, govde: { tutar: 4000, tur: 'taksit', not: 'hasar bedeli' } });
  assert.equal(t.kod, 201, JSON.stringify(t.veri));
  assert.equal(t.veri.kalan, 7000);
  const son = (await istek('/api/rapor?' + ayParam, { token: sahipT })).veri;
  assert.equal(son.gelir, once.gelir + 4000, 'tahsil edilince kazanca girer');
  assert.equal(son.hasarGeliri, once.hasarGeliri);
});

test('iade edilmiş kaydın kalanı sonradan tahsil edilebilir; iptal edilmiş kayda girilemez', async () => {
  const el = (await istek('/api/elbiseler', { yontem: 'POST', token: calisanT, govde: { ad: 'Borçlu Gelinlik', tur: 'gelinlik', kullanim: 'kiralik', kiralamaFiyat: 10000, depozito: 2000 } })).veri;
  const k = await istek('/api/kayitlar', { yontem: 'POST', token: calisanT, govde: { musteriAd: 'Sonradan Ödeyen', elbiseId: el.id, tur: 'kiralik', teslimTarihi: gun(2), iadeTarihi: gun(5), toplam: 10000, kapora: 3000, depozitoTutari: 2000, depozitoAlindi: true } });
  assert.equal(k.kod, 201);
  await istek(`/api/kayitlar/${k.veri.id}/durum`, { yontem: 'POST', token: calisanT, govde: { durum: 'teslim' } });
  await istek(`/api/kayitlar/${k.veri.id}/iade`, { yontem: 'POST', token: calisanT, govde: { hasarKesintisi: 0 } });
  const t = await istek(`/api/kayitlar/${k.veri.id}/tahsilat`, { yontem: 'POST', token: calisanT, govde: { tutar: 5000, tur: 'taksit' } });
  assert.equal(t.kod, 201);
  assert.equal(t.veri.kalan, 2000);
  // çalışan da tahsilat alabiliyor; iptal edilmiş kayda girilemez
  const k2 = await istek('/api/kayitlar', { yontem: 'POST', token: calisanT, govde: { musteriAd: 'Vazgeçen', elbiseId: el.id, tur: 'kiralik', teslimTarihi: gun(20), iadeTarihi: gun(22), toplam: 10000, kapora: 1000, depozitoTutari: 2000 } });
  assert.equal(k2.kod, 201, JSON.stringify(k2.veri));
  await istek(`/api/kayitlar/${k2.veri.id}/iptal`, { yontem: 'POST', token: calisanT, govde: {} });
  assert.equal((await istek(`/api/kayitlar/${k2.veri.id}/tahsilat`, { yontem: 'POST', token: calisanT, govde: { tutar: 100 } })).kod, 400);
});

test('gecikmiş iade varken aynı elbiseye kayıt: uyarı döner (engel değil), satış engellenir', async () => {
  const el = (await istek('/api/elbiseler', { yontem: 'POST', token: sahipT, govde: { ad: 'Geciken Gelinlik', tur: 'gelinlik', kullanim: 'ikisi', kiralamaFiyat: 7000, satisFiyat: 25000, depozito: 3000 } })).veri;
  const ilk = await istek('/api/kayitlar', { yontem: 'POST', token: sahipT, govde: { musteriAd: 'Gecikmiş Müşteri', elbiseId: el.id, tur: 'kiralik', teslimTarihi: gun(-4), iadeTarihi: gun(-2), toplam: 7000, kapora: 2000, depozitoTutari: 3000, depozitoAlindi: true } });
  assert.equal(ilk.kod, 201, JSON.stringify(ilk.veri));
  await istek(`/api/kayitlar/${ilk.veri.id}/durum`, { yontem: 'POST', token: sahipT, govde: { durum: 'teslim' } });
  const q = new URLSearchParams({ elbiseId: el.id, tur: 'kiralik', teslim: gun(5), iade: gun(7) });
  const c = await istek('/api/cakisma?' + q, { token: calisanT });
  assert.equal(c.kod, 200);
  assert.equal(c.veri.cakisma, null);
  assert.equal(c.veri.uyari.kayitNo, ilk.veri.no);
  assert.equal(c.veri.uyari.musteriAd, 'Gecikmiş Müşteri');
  assert.equal(c.veri.uyari.gecikmeGun, 2);
  // elbise hâlâ müşteride → satış engellenir
  const satis = await istek('/api/kayitlar', { yontem: 'POST', token: sahipT, govde: { musteriAd: 'Alıcı', elbiseId: el.id, tur: 'satis', teslimTarihi: gun(5), toplam: 25000, kapora: 0 } });
  assert.equal(satis.kod, 409);
  // ileri tarihli yeni kiralama açılır, yanıtta uyarı döner
  const yeni = await istek('/api/kayitlar', { yontem: 'POST', token: sahipT, govde: { musteriAd: 'Yeni Müşteri', elbiseId: el.id, tur: 'kiralik', teslimTarihi: gun(5), iadeTarihi: gun(7), toplam: 7000, kapora: 1000, depozitoTutari: 3000 } });
  assert.equal(yeni.kod, 201, JSON.stringify(yeni.veri));
  assert.equal(yeni.veri.uyari.kayitNo, ilk.veri.no);
  assert.ok(yeni.veri.uyari.gecikmeGun >= 2);
  // iade alınınca uyarı kalkar
  await istek(`/api/kayitlar/${ilk.veri.id}/iade`, { yontem: 'POST', token: sahipT, govde: { hasarKesintisi: 0 } });
  const c2 = await istek('/api/cakisma?' + q, { token: calisanT });
  assert.equal(c2.veri.uyari, null);
});
