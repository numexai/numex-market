'use strict';

const express = require('express');
const session = require('express-session');
const path = require('path');
const crypto = require('crypto');
const { db, sifreHashle, sifreDogrula, ayarAl, ayarYaz, DB_YOLU, VERI_KLASORU } = require('./db');
const { daireDurumu, yilOzeti, ayAdi, para, AYLIK_AIDAT, GECIKME_ORANI } = require('./hesap');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const GIZLI = process.env.OTURUM_GIZLI || crypto.randomBytes(32).toString('hex');

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));
app.use(express.urlencoded({ extended: false }));

app.use(
  session({
    name: 'aidat.sid',
    secret: GIZLI,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.HTTPS === '1',
      maxAge: 1000 * 60 * 60 * 24 * 30
    }
  })
);

// ---- yardımcılar -----------------------------------------------------------

function bugun() {
  const d = new Date();
  return { yil: d.getFullYear(), ay: d.getMonth() + 1 };
}

function sayiOku(deger, ad, { min = -Infinity, max = Infinity, tam = false } = {}) {
  const n = Number(deger);
  if (!Number.isFinite(n)) return { hata: `${ad} sayı olmalı.` };
  if (tam && !Number.isInteger(n)) return { hata: `${ad} tam sayı olmalı.` };
  if (n < min || n > max) return { hata: `${ad} ${min} ile ${max} arasında olmalı.` };
  return { deger: n };
}

function ayarlar() {
  return {
    aylikAidat: Number(ayarAl('aylik_aidat', '750')),
    gecikmeOrani: Number(ayarAl('gecikme_orani', '0.05'))
  };
}

function sonTahakkukAy(yil) {
  const b = bugun();
  if (yil < b.yil) return 12;
  if (yil > b.yil) return 0;
  return b.ay;
}

function tumDaireDurumlari(yil) {
  const { aylikAidat } = ayarlar();
  const sonAy = sonTahakkukAy(yil);
  const daireler = db.prepare('SELECT id, no, sakin FROM daireler ORDER BY CAST(no AS INTEGER), no').all();
  const odemeler = db.prepare('SELECT daire_id, ay FROM odemeler WHERE yil = ?').all(yil);
  const harita = new Map();
  for (const o of odemeler) {
    if (!harita.has(o.daire_id)) harita.set(o.daire_id, []);
    harita.get(o.daire_id).push(o.ay);
  }
  return daireler.map((d) => {
    const durum = daireDurumu({
      odenenAylar: harita.get(d.id) || [],
      yil,
      sonAy,
      aylikAidat
    });
    return { id: d.id, no: d.no, sakin: d.sakin, ...durum };
  });
}

function yoneticiMi(req, res, next) {
  if (req.session && req.session.rol === 'yonetici') return next();
  res.status(401).json({ hata: 'Yönetici girişi gerekli.' });
}

function daireMi(req, res, next) {
  if (req.session && req.session.rol === 'daire' && req.session.daireId) return next();
  res.status(401).json({ hata: 'Daire girişi gerekli.' });
}

// Basit giriş deneme sınırı (bellekte): 10 dakikada 10 hatalı deneme.
const denemeler = new Map();
function girisEngeli(anahtar) {
  const kayit = denemeler.get(anahtar);
  if (!kayit) return null;
  if (Date.now() - kayit.baslangic > 10 * 60 * 1000) {
    denemeler.delete(anahtar);
    return null;
  }
  if (kayit.sayi >= 10) return 'Çok fazla hatalı deneme. 10 dakika sonra tekrar deneyin.';
  return null;
}
function hataKaydet(anahtar) {
  const kayit = denemeler.get(anahtar);
  if (!kayit) denemeler.set(anahtar, { sayi: 1, baslangic: Date.now() });
  else kayit.sayi++;
}
function hataTemizle(anahtar) {
  denemeler.delete(anahtar);
}

// ---- oturum ----------------------------------------------------------------

app.post('/api/giris', (req, res) => {
  const { rol, daireNo, sifre } = req.body || {};
  if (!sifre) return res.status(400).json({ hata: 'Şifre gerekli.' });
  const anahtar = `${req.ip}|${rol}|${daireNo || ''}`;
  const engel = girisEngeli(anahtar);
  if (engel) return res.status(429).json({ hata: engel });

  if (rol === 'yonetici') {
    const kayit = ayarAl('yonetici_sifre');
    if (!sifreDogrula(sifre, kayit)) {
      hataKaydet(anahtar);
      return res.status(401).json({ hata: 'Şifre hatalı.' });
    }
    hataTemizle(anahtar);
    req.session.regenerate((err) => {
      if (err) return res.status(500).json({ hata: 'Oturum açılamadı.' });
      req.session.rol = 'yonetici';
      res.json({ rol: 'yonetici' });
    });
    return;
  }

  if (rol === 'daire') {
    if (!daireNo) return res.status(400).json({ hata: 'Daire no gerekli.' });
    const daire = db.prepare('SELECT * FROM daireler WHERE no = ?').get(String(daireNo).trim());
    if (!daire || !sifreDogrula(sifre, daire.sifre_hash)) {
      hataKaydet(anahtar);
      return res.status(401).json({ hata: 'Daire no veya şifre hatalı.' });
    }
    hataTemizle(anahtar);
    req.session.regenerate((err) => {
      if (err) return res.status(500).json({ hata: 'Oturum açılamadı.' });
      req.session.rol = 'daire';
      req.session.daireId = daire.id;
      res.json({ rol: 'daire', daireNo: daire.no, sakin: daire.sakin });
    });
    return;
  }

  res.status(400).json({ hata: 'Geçersiz giriş türü.' });
});

app.post('/api/cikis', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

app.get('/api/ben', (req, res) => {
  if (!req.session || !req.session.rol) return res.json({ giris: false });
  if (req.session.rol === 'yonetici') return res.json({ giris: true, rol: 'yonetici' });
  const daire = db.prepare('SELECT no, sakin FROM daireler WHERE id = ?').get(req.session.daireId);
  if (!daire) return res.json({ giris: false });
  res.json({ giris: true, rol: 'daire', daireNo: daire.no, sakin: daire.sakin });
});

app.get('/api/ayarlar', (req, res) => {
  res.json(ayarlar());
});

// ---- daire tarafı ----------------------------------------------------------

app.get('/api/daire/ozet', daireMi, (req, res) => {
  const daire = db.prepare('SELECT id, no, sakin FROM daireler WHERE id = ?').get(req.session.daireId);
  if (!daire) return res.status(404).json({ hata: 'Daire bulunamadı.' });

  const yil = Number(req.query.yil) || bugun().yil;
  const { aylikAidat } = ayarlar();
  const sonAy = sonTahakkukAy(yil);

  const odemeler = db
    .prepare('SELECT ay, tutar, tarih, not_ FROM odemeler WHERE daire_id = ? AND yil = ? ORDER BY ay')
    .all(daire.id, yil);
  const durum = daireDurumu({ odenenAylar: odemeler.map((o) => o.ay), yil, sonAy, aylikAidat });

  // Daire sakinin göreceği apartman giderleri (kişi adı yok, sadece kalemler).
  const giderler = db
    .prepare('SELECT ay, kategori, aciklama, tutar FROM giderler WHERE yil = ? ORDER BY ay, id')
    .all(yil);
  const giderToplam = para(giderler.reduce((t, g) => t + g.tutar, 0));

  res.json({
    yil,
    daire: { no: daire.no, sakin: daire.sakin },
    aylikAidat,
    gecikmeOrani: GECIKME_ORANI,
    durum,
    odemeKayitlari: odemeler,
    giderler,
    giderToplam,
    apartmanDaireSayisi: db.prepare('SELECT COUNT(*) AS n FROM daireler').get().n
  });
});

app.post('/api/daire/sifre', daireMi, (req, res) => {
  const { mevcut, yeni } = req.body || {};
  if (!yeni || String(yeni).length < 6) return res.status(400).json({ hata: 'Yeni şifre en az 6 karakter olmalı.' });
  const daire = db.prepare('SELECT * FROM daireler WHERE id = ?').get(req.session.daireId);
  if (!sifreDogrula(mevcut || '', daire.sifre_hash)) return res.status(401).json({ hata: 'Mevcut şifre hatalı.' });
  db.prepare('UPDATE daireler SET sifre_hash = ? WHERE id = ?').run(sifreHashle(yeni), daire.id);
  res.json({ ok: true });
});

// ---- yönetici: daireler ----------------------------------------------------

app.get('/api/yonetici/daireler', yoneticiMi, (req, res) => {
  const yil = Number(req.query.yil) || bugun().yil;
  res.json({ yil, daireler: tumDaireDurumlari(yil), ayarlar: ayarlar() });
});

app.patch('/api/yonetici/daire/:id', yoneticiMi, (req, res) => {
  const id = Number(req.params.id);
  const { sakin, sifre } = req.body || {};
  const daire = db.prepare('SELECT * FROM daireler WHERE id = ?').get(id);
  if (!daire) return res.status(404).json({ hata: 'Daire bulunamadı.' });
  if (typeof sakin === 'string') {
    db.prepare('UPDATE daireler SET sakin = ? WHERE id = ?').run(sakin.slice(0, 80), id);
  }
  if (sifre) {
    if (String(sifre).length < 6) return res.status(400).json({ hata: 'Şifre en az 6 karakter olmalı.' });
    db.prepare('UPDATE daireler SET sifre_hash = ? WHERE id = ?').run(sifreHashle(sifre), id);
  }
  res.json({ ok: true });
});

app.post('/api/yonetici/daire', yoneticiMi, (req, res) => {
  const { no, sakin, sifre } = req.body || {};
  if (!no) return res.status(400).json({ hata: 'Daire no gerekli.' });
  const s = sifre || 'daire123';
  if (String(s).length < 6) return res.status(400).json({ hata: 'Şifre en az 6 karakter olmalı.' });
  try {
    const info = db
      .prepare('INSERT INTO daireler (no, sakin, sifre_hash) VALUES (?, ?, ?)')
      .run(String(no).trim(), String(sakin || '').slice(0, 80), sifreHashle(s));
    res.json({ ok: true, id: info.lastInsertRowid });
  } catch (e) {
    res.status(409).json({ hata: 'Bu daire numarası zaten var.' });
  }
});

// ---- yönetici: ödemeler ----------------------------------------------------

app.get('/api/yonetici/odemeler', yoneticiMi, (req, res) => {
  const yil = Number(req.query.yil) || bugun().yil;
  const liste = db
    .prepare(
      `SELECT o.id, o.daire_id, d.no AS daire_no, d.sakin, o.ay, o.tutar, o.tarih, o.not_
       FROM odemeler o JOIN daireler d ON d.id = o.daire_id
       WHERE o.yil = ? ORDER BY o.ay DESC, CAST(d.no AS INTEGER)`
    )
    .all(yil);
  res.json({ yil, odemeler: liste });
});

app.post('/api/yonetici/odeme', yoneticiMi, (req, res) => {
  const { daireId, ay, tutar, tarih, not } = req.body || {};
  const daire = db.prepare('SELECT id FROM daireler WHERE id = ?').get(Number(daireId));
  if (!daire) return res.status(400).json({ hata: 'Daire bulunamadı.' });
  const ayK = sayiOku(ay, 'Ay', { min: 1, max: 12, tam: true });
  if (ayK.hata) return res.status(400).json({ hata: ayK.hata });
  const yil = Number(req.body.yil) || bugun().yil;
  const tutarK = sayiOku(tutar ?? ayarlar().aylikAidat, 'Tutar', { min: 0, max: 1000000 });
  if (tutarK.hata) return res.status(400).json({ hata: tutarK.hata });

  try {
    const info = db
      .prepare(
        'INSERT INTO odemeler (daire_id, yil, ay, tutar, tarih, not_) VALUES (?, ?, ?, ?, COALESCE(?, datetime(\'now\')), ?)'
      )
      .run(daire.id, yil, ayK.deger, para(tutarK.deger), tarih || null, String(not || '').slice(0, 200));
    res.json({ ok: true, id: info.lastInsertRowid });
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) {
      return res.status(409).json({ hata: 'Bu daire için bu ay zaten ödeme girilmiş.' });
    }
    throw e;
  }
});

app.delete('/api/yonetici/odeme/:id', yoneticiMi, (req, res) => {
  const info = db.prepare('DELETE FROM odemeler WHERE id = ?').run(Number(req.params.id));
  if (info.changes === 0) return res.status(404).json({ hata: 'Ödeme kaydı bulunamadı.' });
  res.json({ ok: true });
});

// ---- yönetici: giderler ----------------------------------------------------

app.get('/api/yonetici/giderler', yoneticiMi, (req, res) => {
  const yil = Number(req.query.yil) || bugun().yil;
  const liste = db.prepare('SELECT * FROM giderler WHERE yil = ? ORDER BY ay DESC, id DESC').all(yil);
  res.json({ yil, giderler: liste });
});

app.post('/api/yonetici/gider', yoneticiMi, (req, res) => {
  const { ay, kategori, aciklama, tutar, tarih } = req.body || {};
  const yil = Number(req.body.yil) || bugun().yil;
  const ayK = sayiOku(ay, 'Ay', { min: 1, max: 12, tam: true });
  if (ayK.hata) return res.status(400).json({ hata: ayK.hata });
  if (!kategori) return res.status(400).json({ hata: 'Gider kategorisi gerekli.' });
  const tutarK = sayiOku(tutar, 'Tutar', { min: 0.01, max: 10000000 });
  if (tutarK.hata) return res.status(400).json({ hata: tutarK.hata });

  const info = db
    .prepare(
      'INSERT INTO giderler (yil, ay, kategori, aciklama, tutar, tarih) VALUES (?, ?, ?, ?, ?, COALESCE(?, datetime(\'now\')))'
    )
    .run(yil, ayK.deger, String(kategori).slice(0, 40), String(aciklama || '').slice(0, 200), para(tutarK.deger), tarih || null);
  res.json({ ok: true, id: info.lastInsertRowid });
});

app.delete('/api/yonetici/gider/:id', yoneticiMi, (req, res) => {
  const info = db.prepare('DELETE FROM giderler WHERE id = ?').run(Number(req.params.id));
  if (info.changes === 0) return res.status(404).json({ hata: 'Gider kaydı bulunamadı.' });
  res.json({ ok: true });
});

// ---- yönetici: yıl özeti ---------------------------------------------------

app.get('/api/yonetici/ozet', yoneticiMi, (req, res) => {
  const yil = Number(req.query.yil) || bugun().yil;
  const daireDurumlari = tumDaireDurumlari(yil);
  const odemeler = db.prepare('SELECT ay FROM odemeler WHERE yil = ?').all(yil);
  const giderler = db.prepare('SELECT ay, kategori, aciklama, tutar FROM giderler WHERE yil = ? ORDER BY ay').all(yil);
  const ozet = yilOzeti({ odemeler, giderler, daireDurumlari, aylikAidat: ayarlar().aylikAidat });

  // Aylık tablo: hangi ay ne toplandı, ne harcandı.
  const aylik = [];
  for (let ay = 1; ay <= 12; ay++) {
    const toplanan = para(odemeler.filter((o) => o.ay === ay).length * ayarlar().aylikAidat);
    const harcanan = para(giderler.filter((g) => g.ay === ay).reduce((t, g) => t + g.tutar, 0));
    aylik.push({ ay, ayAdi: ayAdi(ay), toplanan, harcanan, net: para(toplanan - harcanan) });
  }

  // Kategori bazlı gider dağılımı.
  const kategoriHarita = new Map();
  for (const g of giderler) {
    kategoriHarita.set(g.kategori, para((kategoriHarita.get(g.kategori) || 0) + g.tutar));
  }
  const kategoriler = [...kategoriHarita.entries()]
    .map(([kategori, tutar]) => ({ kategori, tutar }))
    .sort((a, b) => b.tutar - a.tutar);

  const gecikenler = daireDurumlari
    .filter((d) => d.gecikmisAySayisi > 0)
    .sort((a, b) => b.borc - a.borc)
    .map((d) => ({ id: d.id, no: d.no, sakin: d.sakin, borc: d.borc, gecikmisAySayisi: d.gecikmisAySayisi, gecikme: d.gecikme }));

  res.json({ yil, ozet, aylik, kategoriler, gecikenler, ayarlar: ayarlar() });
});

// ---- yönetici: ayarlar ve yedek -------------------------------------------

app.patch('/api/yonetici/ayarlar', yoneticiMi, (req, res) => {
  const { aylikAidat, gecikmeOrani, yeniSifre, mevcutSifre } = req.body || {};
  if (aylikAidat !== undefined) {
    const k = sayiOku(aylikAidat, 'Aidat', { min: 1, max: 100000 });
    if (k.hata) return res.status(400).json({ hata: k.hata });
    ayarYaz('aylik_aidat', k.deger);
  }
  if (gecikmeOrani !== undefined) {
    const k = sayiOku(gecikmeOrani, 'Gecikme oranı', { min: 0, max: 1 });
    if (k.hata) return res.status(400).json({ hata: k.hata });
    ayarYaz('gecikme_orani', k.deger);
  }
  if (yeniSifre) {
    if (!sifreDogrula(mevcutSifre || '', ayarAl('yonetici_sifre'))) {
      return res.status(401).json({ hata: 'Mevcut yönetici şifresi hatalı.' });
    }
    if (String(yeniSifre).length < 6) return res.status(400).json({ hata: 'Yeni şifre en az 6 karakter olmalı.' });
    ayarYaz('yonetici_sifre', sifreHashle(yeniSifre));
  }
  res.json({ ok: true, ayarlar: ayarlar() });
});

app.get('/api/yonetici/yedek', yoneticiMi, (req, res) => {
  const now = new Date();
  const gunKodu = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const hedef = path.join(VERI_KLASORU, `yedek-${gunKodu}.db`);
  db.backup(hedef)
    .then(() => res.download(hedef, path.basename(hedef)))
    .catch(() => res.status(500).json({ hata: 'Yedek alınamadı.' }));
});

app.get('/api/saglik', (req, res) => {
  const n = db.prepare('SELECT COUNT(*) AS n FROM daireler').get().n;
  res.json({ durum: 'calisiyor', daireSayisi: n, db: DB_YOLU });
});

app.use(express.static(path.join(__dirname, 'public'), { index: 'index.html' }));

app.use((err, req, res, next) => {
  console.error('[hata]', err);
  if (res.headersSent) return next(err);
  res.status(500).json({ hata: 'Sunucu hatası.' });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Aidat sistemi çalışıyor: http://localhost:${PORT}`);
    console.log(`Veritabanı: ${DB_YOLU}`);
  });
}

module.exports = app;
