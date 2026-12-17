'use strict';
// Kazan Başı — sunucu API testleri (node --test test/)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { createKazan } = require('../server');

let k;
let port;
let base;
let dataDir;

async function istek(yol, opts = {}) {
  const s = { method: opts.method || 'GET', headers: {} };
  if (opts.govde !== undefined) { s.headers['content-type'] = 'application/json'; s.body = JSON.stringify(opts.govde); }
  const r = await fetch(base + yol, s);
  const ct = r.headers.get('content-type') || '';
  const veri = ct.includes('json') ? await r.json() : await r.text();
  return { status: r.status, veri, ct };
}
function siparisVer(masa, kalemler, ek = {}) {
  return istek('/api/siparisler', { method: 'POST', govde: Object.assign({ masa, kalemler }, ek) });
}
async function sunucuyuAc(dir) {
  const yeni = createKazan({ dataDir: dir });
  const p = await yeni.dinle(0);
  return { yeni, p };
}
async function sunucuyuKapat(sunucu) {
  await new Promise((r) => sunucu.close(r));
}

before(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kazan-test-'));
  k = createKazan({ dataDir });
  port = await k.dinle(0);
  base = 'http://127.0.0.1:' + port;
});

after(async () => {
  await sunucuyuKapat(k.server);
  fs.rmSync(dataDir, { recursive: true, force: true });
});

test('sağlık ucu ayakta', async () => {
  const r = await istek('/api/saglik');
  assert.equal(r.status, 200);
  assert.equal(r.veri.ok, true);
});

test('menü: 5 kategori, en az 25 yemek, hepsi fiyatlı ve fotoğraflı', async () => {
  const r = await istek('/api/menu');
  assert.equal(r.status, 200);
  const { kategoriler, urunler } = r.veri;
  assert.equal(kategoriler.length, 5);
  assert.deepEqual(kategoriler.map((x) => x.id), ['corbalar', 'ana-yemekler', 'zeytinyaglilar', 'tatlilar', 'icecekler']);
  assert.ok(urunler.length >= 25, 'en az 25 yemek olmalı, bulunan: ' + urunler.length);
  for (const u of urunler) {
    assert.ok(typeof u.fiyat === 'number' && u.fiyat > 0, u.id + ' fiyatı');
    assert.ok(u.resim && u.resim.startsWith('assets/menu/'), u.id + ' resmi');
    const dosya = path.join(__dirname, '..', u.resim);
    assert.ok(fs.existsSync(dosya), 'fotoğraf diskte yok: ' + u.resim);
    assert.ok(kategoriler.some((kk) => kk.id === u.kategori), u.id + ' kategorisi');
  }
  // her kategoride en az 4 yemek
  for (const kk of kategoriler) {
    assert.ok(urunler.filter((u) => u.kategori === kk.id).length >= 4, kk.id + ' en az 4 yemek');
  }
});

test('tohum: 40 masa, geçmiş 7 gün + bugün, açık masalar ve mutfakta bekleyen siparişler', async () => {
  const masaR = await istek('/api/masalar');
  assert.equal(masaR.veri.masalar.length, 40);
  const durumlar = new Set(masaR.veri.masalar.map((m) => m.durum));
  assert.ok(durumlar.has('bos') && durumlar.has('dolu') && durumlar.has('hesap'), 'boş/dolu/hesap masalar olmalı');
  assert.ok(masaR.veri.masalar.some((m) => m.hazirAdet > 0), 'hazır yemek bekleyen masa olmalı');

  const mutfak = await istek('/api/mutfak');
  const sutunlar = new Set(mutfak.veri.siparisler.map((s) => s.durum));
  assert.ok(sutunlar.has('yeni') && sutunlar.has('hazirlaniyor') && sutunlar.has('hazir'), 'üç sütunda da sipariş olmalı');
  // 15 dakikayı geçen yeni sipariş tohumda var (kırmızı gösterimi için)
  const gecikmis = mutfak.veri.siparisler.some((s) => Date.now() - new Date(s.olusturma).getTime() >= 15 * 60000);
  assert.ok(gecikmis, '15 dakikayı geçen sipariş tohumda olmalı');

  const gunler = await istek('/api/patron/gunler');
  assert.equal(gunler.veri.gunler.length, 8, 'bugün + 7 geçmiş gün');
  for (const g of gunler.veri.gunler) assert.ok(g.ciro > 0, g.gun + ' cirosu sıfırdan büyük olmalı');

  const gecmisGun = gunler.veri.gunler[1].gun;
  const ozet = await istek('/api/patron/gun?gun=' + gecmisGun);
  assert.equal(ozet.veri.enCok.length, 10, 'en çok satan 10 yemek');
  assert.ok(ozet.veri.saatlik.length >= 8, 'saatlik yoğunluk dilimleri');
  assert.equal(ozet.veri.gun, gecmisGun);
});

test('sipariş oluştur: mutfakta "yeni" görünür, masa dolu olur, toplam doğru hesaplanır', async () => {
  const r = await siparisVer(33, [
    { urunId: 'kurufasulye', porsiyon: 'tam', adet: 2, not: 'soğansız' },
    { urunId: 'mercimek', porsiyon: 'yarim', adet: 1 },
    { urunId: 'ayran', adet: 2 },
  ], { not: 'yemekler birlikte gelsin' });
  assert.equal(r.status, 201);
  const s = r.veri;
  assert.equal(s.masa, 33);
  assert.equal(s.durum, 'yeni');
  assert.equal(s.toplam, 165 * 2 + 45 + 35 * 2, 'toplam = 2×kuru fasulye + yarım mercimek + 2 ayran');
  assert.equal(s.kalemler[0].not, 'soğansız');
  assert.equal(s.kalemler[1].birimFiyat, 45, 'yarım porsiyon fiyatı');
  assert.equal(s.not, 'yemekler birlikte gelsin');

  const mutfak = await istek('/api/mutfak');
  const bulunan = mutfak.veri.siparisler.find((x) => x.id === s.id);
  assert.ok(bulunan, 'sipariş mutfak listesinde');
  assert.equal(bulunan.durum, 'yeni');

  const masa = await istek('/api/masalar/33');
  assert.equal(masa.veri.durum, 'dolu');
  assert.equal(masa.veri.hesap.toplam, s.toplam);
  assert.equal(masa.veri.siparisler.length, 1);
});

test('geçersiz siparişler reddedilir (boş sepet, bilinmeyen yemek, geçersiz masa, geçersiz adet)', async () => {
  assert.equal((await siparisVer(34, [])).status, 400);
  assert.equal((await siparisVer(34, [{ urunId: 'yok-boyle-yemek', adet: 1 }])).status, 400);
  assert.equal((await siparisVer(41, [{ urunId: 'mercimek', adet: 1 }])).status, 400);
  assert.equal((await siparisVer(0, [{ urunId: 'mercimek', adet: 1 }])).status, 400);
  assert.equal((await siparisVer(34, [{ urunId: 'mercimek', adet: 0 }])).status, 400);
  assert.equal((await siparisVer(34, [{ urunId: 'mercimek', adet: 99 }])).status, 400);
  assert.equal((await siparisVer(34, [{ urunId: 'ayran', porsiyon: 'yarim', adet: 1 }])).status, 400, 'ayranın yarımı yok');
  const masa = await istek('/api/masalar/34');
  assert.equal(masa.veri.durum, 'bos', 'reddedilen siparişler masayı doldurmamalı');
});

test('durum akışı: yeni → hazırlanıyor → hazır → teslim; adım atlama 409', async () => {
  const s = (await siparisVer(35, [{ urunId: 'mercimek', adet: 1 }])).veri;
  // yeni → hazır atlanamaz
  const atla = await istek(`/api/siparisler/${s.id}/durum`, { method: 'POST', govde: { durum: 'hazir' } });
  assert.equal(atla.status, 409);
  assert.match(atla.veri.hata, /geçersiz/i);

  const adim1 = await istek(`/api/siparisler/${s.id}/durum`, { method: 'POST', govde: { durum: 'hazirlaniyor' } });
  assert.equal(adim1.status, 200);
  assert.equal(adim1.veri.durum, 'hazirlaniyor');
  assert.ok(adim1.veri.hazirlamaBaslama);

  const adim2 = await istek(`/api/siparisler/${s.id}/durum`, { method: 'POST', govde: { durum: 'hazir' } });
  assert.equal(adim2.veri.durum, 'hazir');
  assert.ok(adim2.veri.hazirOlma);

  // hazır → hazırlanıyor geri dönüşü yok
  assert.equal((await istek(`/api/siparisler/${s.id}/durum`, { method: 'POST', govde: { durum: 'hazirlaniyor' } })).status, 409);

  const masa = await istek('/api/masalar/35');
  assert.equal(masa.veri.durum, 'dolu');
  assert.equal(masa.veri.hazirAdet, 1, 'hazır yemek bekleyen masa');

  const adim3 = await istek(`/api/siparisler/${s.id}/durum`, { method: 'POST', govde: { durum: 'teslim' } });
  assert.equal(adim3.veri.durum, 'teslim');
  const mutfak = await istek('/api/mutfak');
  assert.equal(mutfak.veri.siparisler.some((x) => x.id === s.id), false, 'teslim edilen sipariş mutfak ekranından düşer');
  assert.equal((await istek('/api/siparisler/yok/durum', { method: 'POST', govde: { durum: 'hazir' } })).status, 404);
});

test('fiyat değişince açık siparişin fiyatı değişmez, yeni sipariş yeni fiyattan oluşur', async () => {
  const eski = (await siparisVer(36, [{ urunId: 'tavuksote', adet: 1, not: '' }])).veri;
  assert.equal(eski.toplam, 190);

  const guncelle = await istek('/api/menu/tavuksote', { method: 'PATCH', govde: { fiyat: 210, yarimFiyat: 135 } });
  assert.equal(guncelle.status, 200);
  assert.equal(guncelle.veri.fiyat, 210);
  assert.equal(guncelle.veri.yarimFiyat, 135);

  const masa = await istek('/api/masalar/36');
  assert.equal(masa.veri.siparisler[0].toplam, 190, 'açık sipariş eski fiyattan kalmalı');
  assert.equal(masa.veri.siparisler[0].kalemler[0].birimFiyat, 190);
  assert.equal(masa.veri.hesap.toplam, 190);

  const yeni = (await siparisVer(37, [{ urunId: 'tavuksote', adet: 1 }, { urunId: 'tavuksote', porsiyon: 'yarim', adet: 1 }])).veri;
  assert.equal(yeni.toplam, 210 + 135, 'yeni sipariş yeni fiyattan');

  // geçersiz fiyatlar reddedilir
  assert.equal((await istek('/api/menu/tavuksote', { method: 'PATCH', govde: { fiyat: 0 } })).status, 400);
  assert.equal((await istek('/api/menu/tavuksote', { method: 'PATCH', govde: { fiyat: -5 } })).status, 400);
  assert.equal((await istek('/api/menu/tavuksote', { method: 'PATCH', govde: { yarimFiyat: 300 } })).status, 400, 'yarım fiyat tamdan büyük olamaz');
  assert.equal((await istek('/api/menu/yok-boyle', { method: 'PATCH', govde: { fiyat: 10 } })).status, 404);
});

test('tükendi yapılan yemek sipariş edilemez; satışa dönünce yeniden sipariş edilir', async () => {
  const kapat = await istek('/api/menu/kunefe', { method: 'PATCH', govde: { mevcut: false } });
  assert.equal(kapat.status, 200);
  assert.equal(kapat.veri.mevcut, false);

  const menu = await istek('/api/menu');
  assert.equal(menu.veri.urunler.find((u) => u.id === 'kunefe').mevcut, false, 'menüde tükendi görünür');

  const deneme = await siparisVer(38, [{ urunId: 'kunefe', adet: 1 }]);
  assert.equal(deneme.status, 400);
  assert.match(deneme.veri.hata, /tükendi/i);

  const ac = await istek('/api/menu/kunefe', { method: 'PATCH', govde: { mevcut: true } });
  assert.equal(ac.veri.mevcut, true);
  const tekrar = await siparisVer(38, [{ urunId: 'kunefe', adet: 1 }]);
  assert.equal(tekrar.status, 201);
});

test('hesap istendi / iptal masa durumunu değiştirir', async () => {
  const bos = await istek('/api/masalar/39/hesap-iste', { method: 'POST', govde: {} });
  assert.equal(bos.status, 400, 'boş masada açık hesap yok');

  await siparisVer(39, [{ urunId: 'cay', adet: 2 }]);
  const iste = await istek('/api/masalar/39/hesap-iste', { method: 'POST', govde: {} });
  assert.equal(iste.status, 200);
  assert.equal(iste.veri.durum, 'hesap');
  assert.equal(iste.veri.hesapIstendi, true);

  const iptal = await istek('/api/masalar/39/hesap-iptal', { method: 'POST', govde: {} });
  assert.equal(iptal.veri.durum, 'dolu');
  assert.equal(iptal.veri.hesapIstendi, false);
});

test('tek ödeme: nakit tahsilat masayı kapatır, ciro artar, ödeme kaydı düşer', async () => {
  const onceki = (await istek('/api/patron/gun')).veri.ciro;
  // masa 35'te teslim edilmiş 70 TL'lik açık sipariş var (önceki testten)
  const masa = await istek('/api/masalar/35');
  assert.equal(masa.veri.hesap.toplam, 70);

  // geçersiz yöntem
  assert.equal((await istek('/api/masalar/35/ode', { method: 'POST', govde: { mod: 'tek', yontem: 'çek' } })).status, 400);

  const ode = await istek('/api/masalar/35/ode', { method: 'POST', govde: { mod: 'tek', yontem: 'nakit' } });
  assert.equal(ode.status, 200);
  assert.equal(ode.veri.toplam, 70);
  assert.equal(ode.veri.odemeler.length, 1);
  assert.equal(ode.veri.odemeler[0].yontem, 'nakit');
  assert.equal(ode.veri.odemeler[0].tutar, 70);
  assert.equal(ode.veri.masa.durum, 'bos');

  const sonraki = (await istek('/api/patron/gun')).veri;
  assert.equal(sonraki.ciro, Math.round((onceki + 70) * 100) / 100, 'ciro 70 TL artmalı');
  assert.equal((await istek('/api/masalar/35')).veri.siparisler.length, 0);

  // ikinci kez ödeme → açık hesap yok
  assert.equal((await istek('/api/masalar/35/ode', { method: 'POST', govde: { mod: 'tek', yontem: 'nakit' } })).status, 400);
  // boş masada ödeme
  assert.equal((await istek('/api/masalar/1/ode', { method: 'POST', govde: { mod: 'tek', yontem: 'nakit' } })).status, 400);
});

test('eşit bölerek ödeme: 3 kişi, artan kuruş ilk parçalara dağıtılır, toplam tam kapanır', async () => {
  // 75 + 35 + 35 = 145 TL → 3 parça: 48.34 + 48.33 + 48.33
  const s = (await siparisVer(40, [{ urunId: 'ezogelin', adet: 1 }, { urunId: 'ayran', adet: 1 }, { urunId: 'salgam', adet: 1 }])).veri;
  assert.equal(s.toplam, 145);
  const oncekiCiro = (await istek('/api/patron/gun')).veri.ciro;

  const hatali = await istek('/api/masalar/40/ode', { method: 'POST', govde: { mod: 'esit', parca: 1, yontem: 'nakit' } });
  assert.equal(hatali.status, 400, 'tek kişi bölme sayılmaz');
  assert.equal((await istek('/api/masalar/40/ode', { method: 'POST', govde: { mod: 'esit', parca: 2, yontem: 'havale' } })).status, 400);

  const ode = await istek('/api/masalar/40/ode', { method: 'POST', govde: { mod: 'esit', parca: 3, parcalar: [{ yontem: 'nakit' }, { yontem: 'kart' }, { yontem: 'nakit' }] } });
  assert.equal(ode.status, 200);
  assert.equal(ode.veri.odemeler.length, 3);
  assert.deepEqual(ode.veri.odemeler.map((o) => o.tutar), [48.34, 48.33, 48.33]);
  assert.deepEqual(ode.veri.odemeler.map((o) => o.yontem), ['nakit', 'kart', 'nakit']);
  assert.deepEqual(ode.veri.odemeler.map((o) => o.parcaNo), [1, 2, 3]);
  const toplam = Math.round(ode.veri.odemeler.reduce((t, o) => t + o.tutar, 0) * 100) / 100;
  assert.equal(toplam, 145, 'parçaların toplamı hesaba tam eşit');
  assert.equal(ode.veri.masa.durum, 'bos');

  const sonraki = (await istek('/api/patron/gun')).veri;
  assert.equal(sonraki.ciro, Math.round((oncekiCiro + 145) * 100) / 100);
});

test('özel tutarla bölme: toplam tutmazsa 400, tutarsa tahsil edilir', async () => {
  // masa 33'te 445 TL açık hesap var (ilk testten)
  const masa = await istek('/api/masalar/33');
  assert.equal(masa.veri.hesap.toplam, 445);

  const eksik = await istek('/api/masalar/33/ode', { method: 'POST', govde: { mod: 'ozel', parcalar: [{ yontem: 'nakit', tutar: 200 }, { yontem: 'kart', tutar: 200 }] } });
  assert.equal(eksik.status, 400);
  assert.match(eksik.veri.hata, /eşit değil/i);

  const fazla = await istek('/api/masalar/33/ode', { method: 'POST', govde: { mod: 'ozel', parcalar: [{ yontem: 'nakit', tutar: 300 }, { yontem: 'kart', tutar: 300 }] } });
  assert.equal(fazla.status, 400);

  const tekParca = await istek('/api/masalar/33/ode', { method: 'POST', govde: { mod: 'ozel', parcalar: [{ yontem: 'nakit', tutar: 445 }] } });
  assert.equal(tekParca.status, 400, 'en az iki parça');

  const tamam = await istek('/api/masalar/33/ode', { method: 'POST', govde: { mod: 'ozel', parcalar: [{ yontem: 'nakit', tutar: 180.5 }, { yontem: 'kart', tutar: 264.5 }] } });
  assert.equal(tamam.status, 200);
  assert.equal(tamam.veri.odemeler.length, 2);
  assert.deepEqual(tamam.veri.odemeler.map((o) => o.tutar), [180.5, 264.5]);
  assert.equal(tamam.veri.masa.durum, 'bos');
});

test('eşzamanlı siparişler: 5 istek aynı anda → hepsi kaydedilir, kodlar benzersiz', async () => {
  const istekler = [];
  for (let i = 0; i < 5; i++) istekler.push(siparisVer(1, [{ urunId: 'cay', adet: 1 }]));
  const sonuclar = await Promise.all(istekler);
  assert.ok(sonuclar.every((r) => r.status === 201));
  const kodlar = new Set(sonuclar.map((r) => r.veri.kod));
  assert.equal(kodlar.size, 5, 'sipariş kodları benzersiz');
  const masa = await istek('/api/masalar/1');
  assert.equal(masa.veri.siparisler.length, 5);
  assert.equal(masa.veri.hesap.toplam, 100);
});

test('canlı yayın (SSE): yeni sipariş gelince "siparis" olayı yayınlanır, menü değişince "menu" olayı', async () => {
  const olaylar = [];
  await new Promise((resolve, reject) => {
    const req = http.get(base + '/api/olaylar', (res) => {
      assert.equal(res.statusCode, 200);
      assert.match(res.headers['content-type'], /text\/event-stream/);
      res.setEncoding('utf8');
      let tampon = '';
      req.on('close', resolve);
      res.on('data', (parca) => {
        tampon += parca;
        let i;
        while ((i = tampon.indexOf('\n\n')) >= 0) {
          const blok = tampon.slice(0, i); tampon = tampon.slice(i + 2);
          const olay = (blok.match(/^event: (.+)$/m) || [])[1];
          const veri = (blok.match(/^data: (.+)$/m) || [])[1];
          if (olay === 'degisti' && veri) olaylar.push(JSON.parse(veri));
        }
      });
      // bağlantı hazır olunca sırayla tetikle
      setTimeout(async () => {
        try {
          await siparisVer(2, [{ urunId: 'mercimek', adet: 1 }]);
          await istek('/api/menu/ayran', { method: 'PATCH', govde: { mevcut: false } });
          await istek('/api/menu/ayran', { method: 'PATCH', govde: { mevcut: true } });
          setTimeout(() => { res.destroy(); }, 250);
        } catch (e) { reject(e); res.destroy(); }
      }, 120);
    });
    req.on('error', (e) => { if (e.code !== 'ECONNRESET') reject(e); });
    setTimeout(() => { req.destroy(); resolve(); }, 4000);
  });
  assert.ok(olaylar.some((o) => o.tur === 'siparis' && o.masa === 2), 'siparis olayı gelmeli');
  assert.ok(olaylar.some((o) => o.tur === 'menu' && o.urunId === 'ayran'), 'menu olayı gelmeli');
});

test('karekod ucu masa numaralı menü adresine SVG QR üretir', async () => {
  const r = await istek('/api/qr/7.svg');
  assert.equal(r.status, 200);
  assert.match(r.ct, /image\/svg\+xml/);
  assert.match(r.veri, /<svg/);
  assert.equal((await istek('/api/qr/41.svg')).status, 400);
});

test('statik sayfalar servis edilir, veri ve sunucu dosyaları servis edilmez', async () => {
  for (const yol of ['/', '/menu.html', '/mutfak.html', '/garson.html', '/patron.html', '/qr.html']) {
    const r = await istek(yol);
    assert.equal(r.status, 200, yol);
    assert.match(r.ct, /text\/html/);
  }
  const ana = await istek('/');
  assert.match(ana.veri, /Kazan Başı/);
  for (const gizli of ['/data/db.json', '/server.js', '/lib/seed.js', '/package.json', '/.gitignore']) {
    assert.equal((await istek(gizli)).status, 404, gizli + ' gizli kalmalı');
  }
  assert.equal((await istek('/assets/img/hero.png')).status, 200);
});

test('kalıcılık: sunucu kapatılıp açılınca açık siparişler, geçmiş günler ve ciro yerinde', async () => {
  // kapanmadan önce durumu kaydet
  const onceMutfak = (await istek('/api/mutfak')).veri.siparisler.map((s) => s.id).sort();
  const onceGunler = (await istek('/api/patron/gunler')).veri.gunler;
  const onceCiro = (await istek('/api/patron/gun')).veri.ciro;
  const onceMasa1 = (await istek('/api/masalar/1')).veri;
  const onceMasa12 = (await istek('/api/masalar/12')).veri;
  const onceMenu = (await istek('/api/menu')).veri;
  assert.ok(onceMutfak.length > 0);
  assert.equal(onceMasa1.durum, 'dolu');
  assert.equal(onceMasa12.hazirAdet, 2, 'tavuk şiş + ayran = 2 tabak');

  // sunucuyu kapat, aynı veri klasörüyle yenisini aç
  await sunucuyuKapat(k.server);
  const acilan = await sunucuyuAc(dataDir);
  k = acilan.yeni; port = acilan.p; base = 'http://127.0.0.1:' + port;

  const sonraMutfak = (await istek('/api/mutfak')).veri.siparisler.map((s) => s.id).sort();
  assert.deepEqual(sonraMutfak, onceMutfak, 'açık siparişler aynen yerinde');
  const sonraGunler = (await istek('/api/patron/gunler')).veri.gunler;
  assert.deepEqual(sonraGunler.map((g) => [g.gun, g.ciro, g.siparisSayisi]), onceGunler.map((g) => [g.gun, g.ciro, g.siparisSayisi]), 'geçmiş günler aynen yerinde');
  assert.equal((await istek('/api/patron/gun')).veri.ciro, onceCiro, 'ciro aynen yerinde');
  const sonraMasa1 = (await istek('/api/masalar/1')).veri;
  assert.equal(sonraMasa1.durum, 'dolu');
  assert.equal(sonraMasa1.hesap.toplam, onceMasa1.hesap.toplam);
  assert.equal((await istek('/api/masalar/12')).veri.hazirAdet, 2, 'hazır yemek bekleyen masa korunur');
  assert.deepEqual((await istek('/api/menu')).veri.urunler.map((u) => [u.id, u.fiyat, u.mevcut]), onceMenu.urunler.map((u) => [u.id, u.fiyat, u.mevcut]), 'menü fiyat/tükenme durumu korunur');

  // yeniden açılan sunucuda yeni sipariş numarası eskilerle çakışmaz
  const yeni = await siparisVer(3, [{ urunId: 'ayran', adet: 1 }]);
  assert.equal(yeni.status, 201);
  assert.ok(!onceMutfak.includes(yeni.veri.id), 'sayaç kaldığı yerden devam eder');
});
