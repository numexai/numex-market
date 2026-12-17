'use strict';
// Kazan Başı — tek dosya sunucu: REST API + SSE (canlı yayın) + kalıcı JSON veri + statik sayfalar
const http = require('http');
const fs = require('fs');
const path = require('path');
const { buildSeed } = require('./lib/seed');
const L = require('./lib/logic');

const KOK = __dirname;
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.md': 'text/markdown; charset=utf-8',
};
const GIZLI = ['server.js', 'package.json', 'package-lock.json', 'node_modules', 'data', 'lib', 'test', '.git', '.numex', '.gitignore'];
const SAYFALAR = new Set(['/', '/index.html', '/menu.html', '/mutfak.html', '/garson.html', '/patron.html', '/qr.html']);

function createKazan(opts = {}) {
  const dataDir = opts.dataDir || path.join(KOK, 'data');
  const dbFile = path.join(dataDir, 'db.json');
  const simdi = () => (opts.now ? opts.now() : new Date());
  const sseIstemcileri = new Set();

  let db;
  try {
    if (fs.existsSync(dbFile)) db = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  } catch (e) {
    console.error('Veri dosyası okunamadı, yedekten değil tohumdan başlanıyor:', e.message);
  }
  if (!db) {
    db = buildSeed(simdi());
    kaydet();
  }

  function kaydet() {
    fs.mkdirSync(dataDir, { recursive: true });
    const gec = dbFile + '.tmp-' + process.pid;
    fs.writeFileSync(gec, JSON.stringify(db, null, 1), 'utf8');
    fs.renameSync(gec, dbFile);
  }

  function yayinla(tur, ek = {}) {
    const mesaj = `event: degisti\ndata: ${JSON.stringify({ tur, ...ek, zaman: new Date().toISOString() })}\n\n`;
    for (const res of sseIstemcileri) {
      try { res.write(mesaj); } catch (_) { sseIstemcileri.delete(res); }
    }
  }

  function json(res, kod, veri) {
    const govde = JSON.stringify(veri);
    res.writeHead(kod, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(govde);
  }
  function hata(res, kod, mesaj) { json(res, kod, { hata: mesaj }); }

  function govdeOku(req) {
    return new Promise((resolve, reject) => {
      let boyut = 0; const parcalar = [];
      req.on('data', (c) => {
        boyut += c.length;
        if (boyut > 1024 * 1024) { reject(new L.Hata(413, 'İstek gövdesi çok büyük')); req.destroy(); return; }
        parcalar.push(c);
      });
      req.on('end', () => {
        if (parcalar.length === 0) return resolve({});
        try {
          const j = JSON.parse(Buffer.concat(parcalar).toString('utf8'));
          resolve(j && typeof j === 'object' ? j : {});
        } catch (_) { reject(new L.Hata(400, 'Gövde geçerli JSON değil')); }
      });
      req.on('error', reject);
    });
  }

  // ---------- İş kuralları ----------

  function masaSayisi() { return (db.meta.restoran && db.meta.restoran.masaSayisi) || 40; }

  function masaNoCoz(deger) {
    const no = Number(deger);
    if (!Number.isInteger(no) || no < 1 || no > masaSayisi()) throw new L.Hata(400, `Masa numarası 1 ile ${masaSayisi()} arasında olmalı`);
    return no;
  }

  function siparisOlustur(govde) {
    const masa = masaNoCoz(govde.masa);
    if (!Array.isArray(govde.kalemler) || govde.kalemler.length === 0) throw new L.Hata(400, 'Sepet boş — en az bir kalem gerekli');
    if (govde.kalemler.length > 60) throw new L.Hata(400, 'Bir siparişte en çok 60 kalem olabilir');
    const not = typeof govde.not === 'string' ? govde.not.trim().slice(0, 200) : '';
    const kalemler = govde.kalemler.map((k, i) => {
      if (!k || typeof k !== 'object') throw new L.Hata(400, `${i + 1}. kalem geçersiz`);
      const urun = db.menuler.urunler.find((u) => u.id === k.urunId);
      if (!urun) throw new L.Hata(400, `Menüde böyle bir ürün yok: ${k.urunId}`);
      if (!urun.mevcut) throw new L.Hata(400, `"${urun.ad}" şu an tükendi`);
      const porsiyon = k.porsiyon === 'yarim' ? 'yarim' : 'tam';
      if (porsiyon === 'yarim' && urun.yarimFiyat == null) throw new L.Hata(400, `"${urun.ad}" için yarım porsiyon yok`);
      const adet = k.adet == null ? 1 : Number(k.adet);
      if (!Number.isInteger(adet) || adet < 1 || adet > 20) throw new L.Hata(400, `"${urun.ad}" adedi 1-20 arasında olmalı`);
      const kalemNot = typeof k.not === 'string' ? k.not.trim().slice(0, 140) : '';
      const birimFiyat = porsiyon === 'yarim' ? urun.yarimFiyat : urun.fiyat;
      return { urunId: urun.id, ad: urun.ad, porsiyon, birimFiyat, adet, not: kalemNot };
    });
    const toplam = L.yuvarla(kalemler.reduce((t, k) => t + k.birimFiyat * k.adet, 0));
    db.sayac.siparis += 1;
    const kod = String(db.sayac.siparis);
    const t = simdi();
    const sip = {
      id: 's-' + kod, kod, masa, durum: 'yeni', not, kalemler, toplam,
      olusturma: t.toISOString(), hazirlamaBaslama: null, hazirOlma: null, teslim: null,
      odendi: false, gun: L.gunStr(t),
    };
    db.siparisler.push(sip);
    kaydet();
    yayinla('siparis', { siparisId: sip.id, masa });
    return sip;
  }

  const GECISLER = { yeni: ['hazirlaniyor'], hazirlaniyor: ['hazir'], hazir: ['teslim'] };

  function durumDegistir(id, yeniDurum) {
    const sip = db.siparisler.find((s) => s.id === id);
    if (!sip) throw new L.Hata(404, 'Sipariş bulunamadı');
    const izinli = GECISLER[sip.durum] || [];
    if (!izinli.includes(yeniDurum)) {
      throw new L.Hata(409, `Bu adım geçersiz: "${sip.durum}" durumundaki sipariş "${yeniDurum}" yapılamaz (sıradaki: ${izinli.join(', ') || 'yok'})`);
    }
    const t = simdi();
    sip.durum = yeniDurum;
    if (yeniDurum === 'hazirlaniyor') sip.hazirlamaBaslama = t.toISOString();
    if (yeniDurum === 'hazir') sip.hazirOlma = t.toISOString();
    if (yeniDurum === 'teslim') sip.teslim = t.toISOString();
    kaydet();
    yayinla('siparis', { siparisId: sip.id, masa: sip.masa, durum: yeniDurum });
    return sip;
  }

  function hesapIstek(no, istek) {
    const masa = masaNoCoz(no);
    const acik = L.acikSiparisler(db, masa);
    if (istek && acik.length === 0) throw new L.Hata(400, 'Bu masada açık hesap yok');
    db.masalar[String(masa)] = db.masalar[String(masa)] || { hesapIstendi: false };
    db.masalar[String(masa)].hesapIstendi = !!istek;
    kaydet();
    yayinla('masa', { masa });
    return L.masaDurumu(db, masa);
  }

  function odemeAl(no, govde) {
    const masa = masaNoCoz(no);
    const acik = L.acikSiparisler(db, masa);
    if (acik.length === 0) throw new L.Hata(400, 'Bu masada açık hesap yok');
    const toplam = L.yuvarla(acik.reduce((t, s) => t + s.toplam, 0));
    const plan = L.odemePlani(toplam, govde);
    const t = simdi();
    const siparisIdleri = acik.map((s) => s.id);
    const olusan = [];
    for (const p of plan) {
      db.sayac.odeme += 1;
      const od = {
        id: 'o-' + db.sayac.odeme, masa, tutar: p.tutar, yontem: p.yontem, tip: p.tip,
        parcaAdet: p.parcaAdet, parcaNo: p.parcaNo, siparisler: siparisIdleri,
        tarih: t.toISOString(), gun: L.gunStr(t),
      };
      db.odemeler.push(od);
      olusan.push(od);
    }
    for (const s of acik) {
      s.odendi = true;
      if (s.durum !== 'teslim') { s.durum = 'teslim'; s.teslim = s.teslim || t.toISOString(); }
      s.odeme = { tarih: t.toISOString(), parcaAdet: plan.length, toplam };
    }
    db.masalar[String(masa)] = db.masalar[String(masa)] || { hesapIstendi: false };
    db.masalar[String(masa)].hesapIstendi = false;
    kaydet();
    yayinla('odeme', { masa });
    return { masa: L.masaDurumu(db, masa), toplam, odemeler: olusan };
  }

  function menuGuncelle(id, govde) {
    const urun = db.menuler.urunler.find((u) => u.id === id);
    if (!urun) throw new L.Hata(404, 'Ürün bulunamadı');
    if ('mevcut' in govde) {
      if (typeof govde.mevcut !== 'boolean') throw new L.Hata(400, 'mevcut alanı true/false olmalı');
      urun.mevcut = govde.mevcut;
    }
    let yeniFiyat = urun.fiyat;
    if ('fiyat' in govde) {
      const f = Number(govde.fiyat);
      if (!Number.isFinite(f) || f <= 0 || f > 100000) throw new L.Hata(400, 'Fiyat sıfırdan büyük bir sayı olmalı');
      yeniFiyat = Math.round(f * 100) / 100;
    }
    let yeniYarim = urun.yarimFiyat;
    if ('yarimFiyat' in govde) {
      if (govde.yarimFiyat === null || govde.yarimFiyat === '') yeniYarim = null;
      else {
        const y = Number(govde.yarimFiyat);
        if (!Number.isFinite(y) || y <= 0 || y > 100000) throw new L.Hata(400, 'Yarım porsiyon fiyatı sıfırdan büyük bir sayı olmalı');
        yeniYarim = Math.round(y * 100) / 100;
      }
    }
    if (yeniYarim != null && yeniYarim >= yeniFiyat) throw new L.Hata(400, 'Yarım porsiyon fiyatı tam porsiyondan küçük olmalı');
    urun.fiyat = yeniFiyat;
    urun.yarimFiyat = yeniYarim;
    kaydet();
    yayinla('menu', { urunId: urun.id });
    return urun;
  }

  // ---------- Yönlendirme ----------
  async function api(req, res, yol, sorgu) {
    const m = req.method;
    let es;

    if (m === 'GET' && yol === '/api/saglik') return json(res, 200, { ok: true, zaman: new Date().toISOString() });

    if (m === 'GET' && yol === '/api/menu') return json(res, 200, L.menuYayin(db));

    if (m === 'GET' && (es = yol.match(/^\/api\/qr\/(\d+)\.svg$/))) {
      const no = masaNoCoz(es[1]);
      const QRCode = require('qrcode');
      const host = req.headers.host || ('localhost:' + (server.address() ? server.address().port : 4600));
      const adres = `http://${host}/menu.html?masa=${no}`;
      const svg = await QRCode.toString(adres, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#2a1a12', light: '#fffaf2' } });
      res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'no-cache' });
      return res.end(svg);
    }

    if (m === 'PATCH' && (es = yol.match(/^\/api\/menu\/([\w-]+)$/))) {
      return json(res, 200, menuGuncelle(es[1], await govdeOku(req)));
    }

    if (m === 'GET' && yol === '/api/masalar') {
      return json(res, 200, { masalar: L.tumMasalar(db), sunucuSaati: new Date().toISOString() });
    }
    if (m === 'GET' && (es = yol.match(/^\/api\/masalar\/(\d+)$/))) {
      const no = masaNoCoz(es[1]);
      const durum = L.masaDurumu(db, no);
      const hesap = L.masaHesabi(db, no);
      return json(res, 200, { ...durum, hesap, siparisler: hesap.siparisler });
    }
    if (m === 'POST' && (es = yol.match(/^\/api\/masalar\/(\d+)\/hesap-iste$/))) {
      return json(res, 200, hesapIstek(es[1], true));
    }
    if (m === 'POST' && (es = yol.match(/^\/api\/masalar\/(\d+)\/hesap-iptal$/))) {
      return json(res, 200, hesapIstek(es[1], false));
    }
    if (m === 'POST' && (es = yol.match(/^\/api\/masalar\/(\d+)\/ode$/))) {
      return json(res, 200, odemeAl(es[1], await govdeOku(req)));
    }

    if (m === 'POST' && (yol === '/api/siparisler' || yol === '/api/orders')) {
      return json(res, 201, siparisOlustur(await govdeOku(req)));
    }
    if (m === 'GET' && yol === '/api/siparisler') {
      const durum = sorgu.get('durum');
      const liste = durum ? db.siparisler.filter((s) => s.durum === durum) : db.siparisler;
      return json(res, 200, { siparisler: liste.slice().sort((a, b) => (a.olusturma < b.olusturma ? 1 : -1)) });
    }
    if (m === 'POST' && (es = yol.match(/^\/api\/siparisler\/([\w-]+)\/durum$/))) {
      const g = await govdeOku(req);
      return json(res, 200, durumDegistir(es[1], g.durum));
    }
    if (m === 'GET' && yol === '/api/mutfak') {
      const aktif = db.siparisler
        .filter((s) => s.durum === 'yeni' || s.durum === 'hazirlaniyor' || s.durum === 'hazir')
        .sort((a, b) => (a.olusturma < b.olusturma ? -1 : 1));
      return json(res, 200, { siparisler: aktif, sunucuSaati: new Date().toISOString() });
    }

    if (m === 'GET' && yol === '/api/patron/gun') {
      const g = sorgu.get('gun') || L.gunStr(simdi());
      if (!/^\d{4}-\d{2}-\d{2}$/.test(g)) throw new L.Hata(400, 'Tarih YYYY-AA-GG biçiminde olmalı');
      const ozet = L.gunOzeti(db, g);
      const masalar = L.tumMasalar(db);
      return json(res, 200, {
        ...ozet,
        bugun: L.gunStr(simdi()),
        acikMasalar: masalar.filter((x) => x.durum !== 'bos').length,
        acikHesap: L.yuvarla(masalar.reduce((t, x) => t + x.hesap, 0)),
      });
    }
    if (m === 'GET' && yol === '/api/patron/gunler') {
      const bugun = L.gunStr(simdi());
      const onceki = L.gecmisGunler(db, bugun, 7);
      const b = L.gunOzeti(db, bugun);
      const liste = [{ gun: bugun, ciro: b.ciro, siparisSayisi: b.siparisSayisi, hesapSayisi: b.hesapSayisi, bugun: true }]
        .concat(onceki.slice().reverse());
      return json(res, 200, { bugun, gunler: liste });
    }

    if (m === 'GET' && yol === '/api/olaylar') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      res.write(`event: hazir\ndata: {"zaman":"${new Date().toISOString()}"}\n\n`);
      sseIstemcileri.add(res);
      req.on('close', () => sseIstemcileri.delete(res));
      return;
    }

    throw new L.Hata(404, 'Böyle bir uç yok: ' + m + ' ' + yol);
  }

  function statik(req, res, yol) {
    if (GIZLI.some((g) => yol === '/' + g || yol.startsWith('/' + g + '/'))) return hata(res, 404, 'Bulunamadı');
    let dosyaYolu;
    if (SAYFALAR.has(yol)) dosyaYolu = path.join(KOK, yol === '/' ? 'index.html' : yol.slice(1));
    else if (yol.startsWith('/assets/')) dosyaYolu = path.join(KOK, decodeURIComponent(yol));
    else return hata(res, 404, 'Bulunamadı');
    const kok = path.resolve(KOK);
    if (!path.resolve(dosyaYolu).startsWith(kok + path.sep)) return hata(res, 403, 'Yasak yol');
    fs.stat(dosyaYolu, (err, st) => {
      if (err || !st.isFile()) return hata(res, 404, 'Dosya bulunamadı: ' + yol);
      const uz = path.extname(dosyaYolu).toLowerCase();
      const tip = MIME[uz] || 'application/octet-stream';
      const basliklar = { 'Content-Type': tip, 'Content-Length': st.size };
      if (uz === '.html' || uz === '.js' || uz === '.css') basliklar['Cache-Control'] = 'no-cache';
      else basliklar['Cache-Control'] = 'public, max-age=3600';
      res.writeHead(200, basliklar);
      fs.createReadStream(dosyaYolu).pipe(res);
    });
  }

  const server = http.createServer(async (req, res) => {
    try {
      const u = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
      const yol = decodeURIComponent(u.pathname);
      if (yol.startsWith('/api/')) return await api(req, res, yol, u.searchParams);
      if (req.method !== 'GET' && req.method !== 'HEAD') return hata(res, 405, 'Yöntem desteklenmiyor');
      return statik(req, res, yol);
    } catch (e) {
      if (res.headersSent) { try { res.end(); } catch (_) {} return; }
      if (e instanceof L.Hata) return hata(res, e.kod, e.message);
      console.error('Sunucu hatası:', e);
      return hata(res, 500, 'Sunucu hatası: ' + e.message);
    }
  });

  // SSE canlı tutma
  const nabiz = setInterval(() => {
    for (const r of sseIstemcileri) { try { r.write(': nabiz\n\n'); } catch (_) { sseIstemcileri.delete(r); } }
  }, 20000);
  if (nabiz.unref) nabiz.unref();
  server.on('close', () => { clearInterval(nabiz); for (const r of sseIstemcileri) { try { r.end(); } catch (_) {} } sseIstemcileri.clear(); });

  return {
    server,
    veri: () => db,
    dinle(port = 0, host = '127.0.0.1') {
      return new Promise((resolve) => {
        server.listen(port, host, () => resolve(server.address().port));
      });
    },
  };
}

module.exports = { createKazan };

if (require.main === module) {
  const port = Number(process.env.PORT || process.env.KAZAN_PORT || 4600);
  const host = process.env.HOST || '0.0.0.0';
  const k = createKazan({ dataDir: process.env.KAZAN_DATA || undefined });
  k.dinle(port, host).then((p) => {
    console.log(`Kazan Başı sunucusu çalışıyor: http://localhost:${p}`);
    console.log(`  Ana sayfa  : http://localhost:${p}/`);
    console.log(`  Menü       : http://localhost:${p}/menu.html?masa=3`);
    console.log(`  Mutfak     : http://localhost:${p}/mutfak.html`);
    console.log(`  Garson     : http://localhost:${p}/garson.html`);
    console.log(`  Patron     : http://localhost:${p}/patron.html`);
  });
}
