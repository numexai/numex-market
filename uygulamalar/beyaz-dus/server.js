'use strict';
// Beyaz Düş — yerel sunucu (bağımlılıksız). Veri data/db.json'da; her yazımda atomik + günlük yedek.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const D = require('./src/domain');

const KOK = __dirname;
const VERI_DIZIN = process.env.BD_VERI ? path.resolve(process.env.BD_VERI) : path.join(KOK, 'data');
const DB_YOL = path.join(VERI_DIZIN, 'db.json');
const YEDEK_DIZIN = path.join(VERI_DIZIN, 'yedekler');
const PUBLIC_DIZIN = path.join(KOK, 'public');
const PORT = Number(process.env.PORT || 4173);

// ---------- veri ----------
function bosDb() {
  return {
    surum: 1,
    ayarlar: { magazaAdi: 'Beyaz Düş', sahipPinHash: null, sahipPinTuz: null, sozlesmeNotu: '' },
    elbiseler: [], musteriler: [], kayitlar: [],
    sayaclar: { kayit: {}, elbise: 0, musteri: 0 },
    olaylar: []
  };
}

function dbYukle() {
  fs.mkdirSync(VERI_DIZIN, { recursive: true });
  if (!fs.existsSync(DB_YOL)) {
    const d = bosDb();
    dbYaz(d);
    return d;
  }
  try {
    return JSON.parse(fs.readFileSync(DB_YOL, 'utf8'));
  } catch (e) {
    const yedek = DB_YOL + '.onceki';
    if (fs.existsSync(yedek)) {
      console.error('db.json okunamadı, önceki yedekten açılıyor:', e.message);
      return JSON.parse(fs.readFileSync(yedek, 'utf8'));
    }
    throw e;
  }
}

function dbYaz(veri) {
  fs.mkdirSync(VERI_DIZIN, { recursive: true });
  const metin = JSON.stringify(veri, null, 2);
  const gecici = DB_YOL + '.tmp';
  const fd = fs.openSync(gecici, 'w');
  fs.writeSync(fd, metin, 0, 'utf8');
  fs.fsyncSync(fd);
  fs.closeSync(fd);
  if (fs.existsSync(DB_YOL)) fs.copyFileSync(DB_YOL, DB_YOL + '.onceki');
  fs.renameSync(gecici, DB_YOL); // atomik: eski dosya ya da tam yeni dosya
  // günlük yedek (günde bir kez)
  try {
    const gun = yerelTarih();
    fs.mkdirSync(YEDEK_DIZIN, { recursive: true });
    const yedekYol = path.join(YEDEK_DIZIN, `db-${gun}.json`);
    if (!fs.existsSync(yedekYol)) fs.writeFileSync(yedekYol, metin, 'utf8');
  } catch (e) { console.error('günlük yedek yazılamadı:', e.message); }
}

function yerelTarih(d = new Date()) {
  const y = d.getFullYear(), a = String(d.getMonth() + 1).padStart(2, '0'), g = String(d.getDate()).padStart(2, '0');
  return `${y}-${a}-${g}`;
}

let db = dbYukle();

function kaydet() { dbYaz(db); }
function olay(yaz, ben) {
  db.olaylar.push({ t: new Date().toISOString(), kim: ben ? `${ben.rol}:${ben.ad || ''}` : 'sistem', ...yaz });
  if (db.olaylar.length > 2000) db.olaylar = db.olaylar.slice(-1500);
}
function yeniId(onek) { return onek + '_' + crypto.randomBytes(6).toString('hex'); }

// ---------- şifre / oturum ----------
const oturumlar = new Map(); // token -> {rol, ad}

function pinHash(pin, tuz) {
  return crypto.scryptSync(String(pin), tuz, 32).toString('hex');
}
function pinDogrula(pin) {
  const { sahipPinHash, sahipPinTuz } = db.ayarlar;
  if (!sahipPinHash) return false;
  const h = pinHash(pin, sahipPinTuz);
  return crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(sahipPinHash, 'hex'));
}
function benBul(req) {
  const h = req.headers['authorization'] || '';
  const t = h.startsWith('Bearer ') ? h.slice(7) : '';
  return oturumlar.get(t) ? { ...oturumlar.get(t), token: t } : null;
}

// ---------- yardımcılar ----------
function musteriBulVeKur(girdi, hatalar) {
  if (girdi.musteriId) {
    const m = db.musteriler.find(x => x.id === girdi.musteriId);
    if (!m) hatalar.push('Müşteri bulunamadı.');
    return m || null;
  }
  const ad = (girdi.musteriAd || '').trim();
  if (!ad) { hatalar.push('Müşteri adı zorunlu.'); return null; }
  // aynı isim+telefon varsa onu kullan
  const tel = (girdi.musteriTelefon || '').trim();
  const varOlan = db.musteriler.find(m => m.ad.toLocaleLowerCase('tr') === ad.toLocaleLowerCase('tr') && (m.telefon || '') === tel);
  if (varOlan) return varOlan;
  const yeni = { id: yeniId('m'), ad, telefon: tel, adres: (girdi.musteriAdres || '').trim(), not: '', olusturma: new Date().toISOString() };
  db.musteriler.push(yeni);
  return yeni;
}

function kayitZenginlestir(k) {
  const m = db.musteriler.find(x => x.id === k.musteriId);
  const e = db.elbiseler.find(x => x.id === k.elbiseId);
  return {
    ...k,
    musteriAd: m ? m.ad : '—', musteriTelefon: m ? (m.telefon || '') : '',
    elbiseAd: e ? e.ad : '—', elbiseKod: e ? e.kod : '', elbiseBeden: e ? e.beden : '',
    odenen: D.odenenToplam(k), kalan: D.kalanHesapla(k),
    durumAdi: D.DURUM_ADLARI[k.durum] || k.durum
  };
}

function kayitNoUret(yil) {
  const s = (db.sayaclar.kayit[yil] || 0) + 1;
  db.sayaclar.kayit[yil] = s;
  return `BD-${yil}-${String(s).padStart(4, '0')}`;
}

// Aynı elbise hâlâ gecikmiş bir kiralama kaydında mı? Uyarı bilgisi (yoksa null)
function gecikmisUyariBilgisi(elbiseId, haricId, bugun) {
  const g = D.gecikmisUyari(db.kayitlar, { id: haricId || undefined, elbiseId }, bugun);
  if (!g) return null;
  const m = db.musteriler.find(x => x.id === g.kayit.musteriId);
  return { kayitNo: g.kayit.no, musteriAd: m ? m.ad : '—', gecikmeGun: g.gecikmeGun, iadeTarihi: g.kayit.iadeTarihi };
}

// ---------- API ----------
function json(res, kod, gövde) {
  const s = JSON.stringify(gövde);
  res.writeHead(kod, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(s);
}
function govdeOku(req) {
  return new Promise((çöz, red) => {
    let t = '';
    req.on('data', p => { t += p; if (t.length > 1e6) { red(new Error('Gövde çok büyük')); req.destroy(); } });
    req.on('end', () => { if (!t) return çöz({}); try { çöz(JSON.parse(t)); } catch { red(new Error('Geçersiz JSON')); } });
  });
}

async function api(req, res, url) {
  const yol = url.pathname.replace(/\/+$/, '') || '/api';
  const yontem = req.method;
  const ben = benBul(req);

  // --- açık uçlar ---
  if (yol === '/api/durum' && yontem === 'GET') {
    return json(res, 200, { kurulu: !!db.ayarlar.sahipPinHash, magazaAdi: db.ayarlar.magazaAdi });
  }
  if (yol === '/api/kurulum' && yontem === 'POST') {
    if (db.ayarlar.sahipPinHash) return json(res, 400, { hata: 'Sahip şifresi zaten belirlenmiş.' });
    const g = await govdeOku(req);
    if (!/^\d{4,8}$/.test(String(g.pin || ''))) return json(res, 400, { hata: 'Şifre 4–8 haneli rakam olmalı.' });
    const tuz = crypto.randomBytes(16).toString('hex');
    db.ayarlar.sahipPinTuz = tuz;
    db.ayarlar.sahipPinHash = pinHash(g.pin, tuz);
    olay({ olay: 'sahip şifresi belirlendi' });
    kaydet();
    const token = crypto.randomBytes(24).toString('hex');
    oturumlar.set(token, { rol: 'sahip', ad: 'Sahip' });
    return json(res, 200, { token, ben: { rol: 'sahip', ad: 'Sahip' } });
  }
  if (yol === '/api/giris' && yontem === 'POST') {
    const g = await govdeOku(req);
    if (g.rol === 'sahip') {
      if (!db.ayarlar.sahipPinHash) return json(res, 400, { hata: 'Önce sahip şifresi belirlenmeli.' });
      if (!pinDogrula(g.pin || '')) return json(res, 401, { hata: 'Şifre yanlış.' });
      const token = crypto.randomBytes(24).toString('hex');
      oturumlar.set(token, { rol: 'sahip', ad: 'Sahip' });
      return json(res, 200, { token, ben: { rol: 'sahip', ad: 'Sahip' } });
    }
    if (g.rol === 'calisan') {
      const ad = String(g.ad || '').trim();
      if (!ad) return json(res, 400, { hata: 'Adınızı yazın.' });
      const token = crypto.randomBytes(24).toString('hex');
      oturumlar.set(token, { rol: 'calisan', ad });
      return json(res, 200, { token, ben: { rol: 'calisan', ad } });
    }
    return json(res, 400, { hata: 'Geçersiz giriş.' });
  }
  if (yol === '/api/cikis' && yontem === 'POST') {
    if (ben) oturumlar.delete(ben.token);
    return json(res, 200, { tamam: true });
  }
  if (yol === '/api/ben' && yontem === 'GET') {
    return json(res, 200, { ben: ben ? { rol: ben.rol, ad: ben.ad } : null, magazaAdi: db.ayarlar.magazaAdi });
  }

  // --- buradan sonrası giriş ister ---
  if (!ben) return json(res, 401, { hata: 'Giriş gerekli.' });
  const sahipMi = ben.rol === 'sahip';

  // Elbiseler
  if (yol === '/api/elbiseler' && yontem === 'GET') {
    const bugun = url.searchParams.get('bugun') || yerelTarih();
    return json(res, 200, db.elbiseler.map(e => ({ ...e, durum: D.elbiseDurumu(e, db.kayitlar, bugun) })));
  }
  if (yol === '/api/elbiseler' && yontem === 'POST') {
    const g = await govdeOku(req);
    const hatalar = [];
    if (!(g.ad || '').trim()) hatalar.push('Elbise adı zorunlu.');
    if (!['gelinlik', 'abiye'].includes(g.tur)) hatalar.push('Tür gelinlik ya da abiye olmalı.');
    if (!['kiralik', 'satis', 'ikisi'].includes(g.kullanim)) hatalar.push('Kullanım kiralık, satış ya da ikisi olmalı.');
    if (hatalar.length) return json(res, 400, { hata: hatalar.join(' ') });
    const sayi = n => (Number.isFinite(Number(n)) && Number(n) >= 0 ? Number(n) : 0);
    const e = {
      id: yeniId('e'), kod: (g.kod || '').trim() || `EL-${String(++db.sayaclar.elbise).padStart(3, '0')}`,
      ad: g.ad.trim(), tur: g.tur, kullanim: g.kullanim, beden: (g.beden || '').trim(), renk: (g.renk || '').trim(),
      kiralamaFiyat: sayi(g.kiralamaFiyat), satisFiyat: sayi(g.satisFiyat), depozito: sayi(g.depozito),
      not: (g.not || '').trim(), olusturma: new Date().toISOString()
    };
    db.elbiseler.push(e);
    olay({ olay: 'elbise eklendi', elbiseId: e.id, ad: e.ad }, ben);
    kaydet();
    return json(res, 201, { ...e, durum: D.elbiseDurumu(e, db.kayitlar, yerelTarih()) });
  }
  let m = yol.match(/^\/api\/elbiseler\/([^/]+)$/);
  if (m && yontem === 'PUT') {
    const e = db.elbiseler.find(x => x.id === m[1]);
    if (!e) return json(res, 404, { hata: 'Elbise bulunamadı.' });
    const g = await govdeOku(req);
    const sayi = n => (Number.isFinite(Number(n)) && Number(n) >= 0 ? Number(n) : 0);
    for (const alan of ['ad', 'kod', 'beden', 'renk', 'not']) if (g[alan] !== undefined) e[alan] = String(g[alan]).trim();
    if (['gelinlik', 'abiye'].includes(g.tur)) e.tur = g.tur;
    if (['kiralik', 'satis', 'ikisi'].includes(g.kullanim)) e.kullanim = g.kullanim;
    for (const alan of ['kiralamaFiyat', 'satisFiyat', 'depozito']) if (g[alan] !== undefined) e[alan] = sayi(g[alan]);
    olay({ olay: 'elbise güncellendi', elbiseId: e.id }, ben);
    kaydet();
    return json(res, 200, { ...e, durum: D.elbiseDurumu(e, db.kayitlar, yerelTarih()) });
  }
  m = yol.match(/^\/api\/elbiseler\/([^/]+)$/);
  if (m && yontem === 'DELETE') {
    if (!sahipMi) return json(res, 403, { hata: 'Elbise silmeyi yalnız sahip yapabilir.' });
    const i = db.elbiseler.findIndex(x => x.id === m[1]);
    if (i < 0) return json(res, 404, { hata: 'Elbise bulunamadı.' });
    if (db.kayitlar.some(k => k.elbiseId === m[1] && k.durum !== 'iptal')) return json(res, 400, { hata: 'Bu elbisenin aktif kaydı var; önce kaydı kapatın.' });
    db.elbiseler.splice(i, 1);
    olay({ olay: 'elbise silindi', elbiseId: m[1] }, ben);
    kaydet();
    return json(res, 200, { tamam: true });
  }

  // Müşteriler
  if (yol === '/api/musteriler' && yontem === 'GET') {
    return json(res, 200, db.musteriler.map(x => ({ ...x, kayitSayisi: db.kayitlar.filter(k => k.musteriId === x.id).length })));
  }
  if (yol === '/api/musteriler' && yontem === 'POST') {
    const g = await govdeOku(req);
    const ad = (g.ad || '').trim();
    if (!ad) return json(res, 400, { hata: 'Ad zorunlu.' });
    const mm = { id: yeniId('m'), ad, telefon: (g.telefon || '').trim(), adres: (g.adres || '').trim(), not: (g.not || '').trim(), olusturma: new Date().toISOString() };
    db.musteriler.push(mm);
    olay({ olay: 'müşteri eklendi', musteriId: mm.id }, ben);
    kaydet();
    return json(res, 201, mm);
  }
  m = yol.match(/^\/api\/musteriler\/([^/]+)$/);
  if (m && yontem === 'PUT') {
    const mm = db.musteriler.find(x => x.id === m[1]);
    if (!mm) return json(res, 404, { hata: 'Müşteri bulunamadı.' });
    const g = await govdeOku(req);
    for (const alan of ['ad', 'telefon', 'adres', 'not']) if (g[alan] !== undefined) mm[alan] = String(g[alan]).trim();
    kaydet();
    return json(res, 200, mm);
  }

  // Kayıtlar
  if (yol === '/api/kayitlar' && yontem === 'GET') {
    const durum = url.searchParams.get('durum');
    let liste = db.kayitlar;
    if (durum) liste = liste.filter(k => k.durum === durum);
    return json(res, 200, liste.map(kayitZenginlestir).sort((a, b) => b.olusturma.localeCompare(a.olusturma)));
  }
  if (yol === '/api/cakisma' && yontem === 'GET') {
    const elbiseId = url.searchParams.get('elbiseId');
    const aday = {
      id: url.searchParams.get('haric') || undefined,
      elbiseId, tur: url.searchParams.get('tur') || 'kiralik',
      teslimTarihi: url.searchParams.get('teslim') || '', iadeTarihi: url.searchParams.get('iade') || ''
    };
    const bugun = url.searchParams.get('bugun') || yerelTarih();
    if (!elbiseId || !D.tarihGecerliMi(aday.teslimTarihi)) return json(res, 200, { cakisma: null, uyari: null });
    const c = D.cakismaBul(db.kayitlar, aday, bugun);
    return json(res, 200, {
      cakisma: c ? { neden: c.neden, kayitNo: c.cakisan.no, musteriId: c.cakisan.musteriId, durum: c.cakisan.durum, tur: c.cakisan.tur } : null,
      uyari: gecikmisUyariBilgisi(elbiseId, aday.id, bugun)
    });
  }
  if (yol === '/api/kayitlar' && yontem === 'POST') {
    const g = await govdeOku(req);
    const elbise = db.elbiseler.find(x => x.id === g.elbiseId);
    const hatalar = D.kayitDogrula(g, elbise);
    const musteri = hatalar.length && !elbise ? null : musteriBulVeKur(g, hatalar);
    if (hatalar.length) return json(res, 400, { hata: hatalar.join(' ') });
    const bugun = yerelTarih();
    const aday = { elbiseId: g.elbiseId, tur: g.tur, teslimTarihi: g.teslimTarihi, iadeTarihi: g.tur === 'kiralik' ? g.iadeTarihi : null };
    const c = D.cakismaBul(db.kayitlar, aday, bugun);
    if (c) return json(res, 409, { hata: 'Çakışma: ' + c.neden, cakisan: kayitZenginlestir(c.cakisan) });
    const uyari = gecikmisUyariBilgisi(g.elbiseId, null, bugun);

    const simdi = new Date().toISOString();
    const yil = yerelTarih().slice(0, 4);
    const toplam = Number(g.toplam);
    const kapora = Number(g.kapora || 0);
    const kayit = {
      id: yeniId('k'), no: kayitNoUret(yil),
      musteriId: musteri.id, elbiseId: g.elbiseId, tur: g.tur,
      dugunTarihi: g.dugunTarihi || '', teslimTarihi: g.teslimTarihi, teslimSaati: g.teslimSaati || '',
      iadeTarihi: g.tur === 'kiralik' ? g.iadeTarihi : '', iadeSaati: '',
      durum: 'rezerve', toplam, tahsilatlar: [],
      depozito: g.tur === 'kiralik'
        ? { tutar: Number(g.depozitoTutari || 0), alindi: !!g.depozitoAlindi, alimTarihi: g.depozitoAlindi ? (g.kaporaTarihi || yerelTarih()) : '', iadeTutari: null, hasarKesintisi: null, kapanisTarihi: null, hasarNotu: '' }
        : null,
      provalar: (g.provalar || []).filter(p => p && D.tarihGecerliMi(p.tarih)).map(p => ({ tarih: p.tarih, saat: p.saat || '', not: p.not || '', yapildi: false })),
      not: (g.not || '').trim(),
      olusturan: ben.rol === 'sahip' ? 'Sahip' : ben.ad, olusturma: simdi, guncelleme: simdi, iptal: null
    };
    if (kapora > 0) {
      kayit.tahsilatlar.push({ id: yeniId('t'), tarih: D.tarihGecerliMi(g.kaporaTarihi) ? g.kaporaTarihi : yerelTarih(), tutar: kapora, tur: 'kapora', not: 'Kapora', kim: kayit.olusturan });
    }
    db.kayitlar.push(kayit);
    olay({ olay: 'kayıt açıldı', kayitId: kayit.id, no: kayit.no }, ben);
    kaydet();
    return json(res, 201, { ...kayitZenginlestir(kayit), uyari });
  }
  m = yol.match(/^\/api\/kayitlar\/([^/]+)$/);
  if (m && yontem === 'PUT') {
    const k = db.kayitlar.find(x => x.id === m[1]);
    if (!k) return json(res, 404, { hata: 'Kayıt bulunamadı.' });
    if (['iptal', 'iade'].includes(k.durum)) return json(res, 400, { hata: 'Kapanmış kayıt düzenlenemez.' });
    const g = await govdeOku(req);
    const hatalar = [];
    const yeni = {
      teslimTarihi: g.teslimTarihi !== undefined ? g.teslimTarihi : k.teslimTarihi,
      iadeTarihi: k.tur === 'kiralik' ? (g.iadeTarihi !== undefined ? g.iadeTarihi : k.iadeTarihi) : null,
      dugunTarihi: g.dugunTarihi !== undefined ? g.dugunTarihi : k.dugunTarihi
    };
    if (!D.tarihGecerliMi(yeni.teslimTarihi)) hatalar.push('Teslim tarihi geçerli değil.');
    if (yeni.dugunTarihi && !D.tarihGecerliMi(yeni.dugunTarihi)) hatalar.push('Düğün tarihi geçerli değil.');
    if (k.tur === 'kiralik' && (!D.tarihGecerliMi(yeni.iadeTarihi) || yeni.iadeTarihi < yeni.teslimTarihi)) hatalar.push('İade tarihi teslimden önce olamaz.');
    if (g.toplam !== undefined) {
      const t = Number(g.toplam);
      if (!Number.isFinite(t) || t < D.odenenToplam(k)) hatalar.push('Toplam, tahsil edilmiş tutardan az olamaz.');
    }
    if (hatalar.length) return json(res, 400, { hata: hatalar.join(' ') });
    const c = D.cakismaBul(db.kayitlar, { id: k.id, elbiseId: k.elbiseId, tur: k.tur, teslimTarihi: yeni.teslimTarihi, iadeTarihi: yeni.iadeTarihi }, yerelTarih());
    if (c) return json(res, 409, { hata: 'Çakışma: ' + c.neden, cakisan: kayitZenginlestir(c.cakisan) });
    k.teslimTarihi = yeni.teslimTarihi; k.iadeTarihi = yeni.iadeTarihi || ''; k.dugunTarihi = yeni.dugunTarihi || '';
    if (g.teslimSaati !== undefined) k.teslimSaati = g.teslimSaati;
    if (g.toplam !== undefined) k.toplam = Number(g.toplam);
    if (g.not !== undefined) k.not = String(g.not).trim();
    if (g.provalar !== undefined) k.provalar = (g.provalar || []).filter(p => p && D.tarihGecerliMi(p.tarih)).map(p => ({ tarih: p.tarih, saat: p.saat || '', not: p.not || '', yapildi: !!p.yapildi }));
    if (k.tur === 'kiralik' && g.depozitoTutari !== undefined && !k.depozito.alindi) k.depozito.tutar = Math.max(0, Number(g.depozitoTutari) || 0);
    k.guncelleme = new Date().toISOString();
    olay({ olay: 'kayıt güncellendi', kayitId: k.id }, ben);
    kaydet();
    return json(res, 200, kayitZenginlestir(k));
  }
  m = yol.match(/^\/api\/kayitlar\/([^/]+)$/);
  if (m && yontem === 'DELETE') {
    if (!sahipMi) return json(res, 403, { hata: 'Kayıt silmeyi yalnız sahip yapabilir.' });
    const i = db.kayitlar.findIndex(x => x.id === m[1]);
    if (i < 0) return json(res, 404, { hata: 'Kayıt bulunamadı.' });
    const no = db.kayitlar[i].no;
    db.kayitlar.splice(i, 1);
    olay({ olay: 'kayıt silindi', no }, ben);
    kaydet();
    return json(res, 200, { tamam: true });
  }

  // Tahsilat
  m = yol.match(/^\/api\/kayitlar\/([^/]+)\/tahsilat$/);
  if (m && yontem === 'POST') {
    const k = db.kayitlar.find(x => x.id === m[1]);
    if (!k) return json(res, 404, { hata: 'Kayıt bulunamadı.' });
    if (k.durum === 'iptal') return json(res, 400, { hata: 'İptal edilmiş kayda tahsilat girilemez.' });
    const g = await govdeOku(req);
    const tutar = Number(g.tutar);
    const kalan = D.kalanHesapla(k);
    if (!Number.isFinite(tutar) || tutar <= 0) return json(res, 400, { hata: 'Tutar sıfırdan büyük olmalı.' });
    if (tutar > kalan + 0.001) return json(res, 400, { hata: `Tutar kalandan fazla (kalan: ${kalan.toLocaleString('tr-TR')} ₺).` });
    const t = { id: yeniId('t'), tarih: D.tarihGecerliMi(g.tarih) ? g.tarih : yerelTarih(), tutar, tur: ['kapora', 'taksit', 'teslim'].includes(g.tur) ? g.tur : 'taksit', not: (g.not || '').trim(), kim: ben.rol === 'sahip' ? 'Sahip' : ben.ad };
    k.tahsilatlar.push(t);
    k.guncelleme = new Date().toISOString();
    olay({ olay: 'tahsilat', kayitId: k.id, tutar }, ben);
    kaydet();
    return json(res, 201, kayitZenginlestir(k));
  }
  // Depozito alındı
  m = yol.match(/^\/api\/kayitlar\/([^/]+)\/depozito-al$/);
  if (m && yontem === 'POST') {
    const k = db.kayitlar.find(x => x.id === m[1]);
    if (!k) return json(res, 404, { hata: 'Kayıt bulunamadı.' });
    if (!k.depozito) return json(res, 400, { hata: 'Bu kayıtta depozito yok (satış).' });
    if (k.depozito.alindi) return json(res, 400, { hata: 'Depozito zaten alınmış.' });
    if (k.durum === 'iptal') return json(res, 400, { hata: 'İptal kayda depozito girilemez.' });
    const g = await govdeOku(req);
    k.depozito.alindi = true;
    k.depozito.alimTarihi = D.tarihGecerliMi(g.tarih) ? g.tarih : yerelTarih();
    if (g.tutar !== undefined && Number(g.tutar) >= 0) k.depozito.tutar = Number(g.tutar);
    kaydet();
    return json(res, 200, kayitZenginlestir(k));
  }
  // Durum ilerlet: rezerve → hazir → teslim
  m = yol.match(/^\/api\/kayitlar\/([^/]+)\/durum$/);
  if (m && yontem === 'POST') {
    const k = db.kayitlar.find(x => x.id === m[1]);
    if (!k) return json(res, 404, { hata: 'Kayıt bulunamadı.' });
    const g = await govdeOku(req);
    const sira = { rezerve: ['hazir', 'teslim'], hazir: ['teslim'] };
    if (!sira[k.durum] || !sira[k.durum].includes(g.durum)) return json(res, 400, { hata: 'Bu durumdan oraya geçilemez.' });
    k.durum = g.durum;
    k.guncelleme = new Date().toISOString();
    olay({ olay: 'durum: ' + g.durum, kayitId: k.id }, ben);
    kaydet();
    return json(res, 200, kayitZenginlestir(k));
  }
  // İade al (kiralık)
  m = yol.match(/^\/api\/kayitlar\/([^/]+)\/iade$/);
  if (m && yontem === 'POST') {
    const k = db.kayitlar.find(x => x.id === m[1]);
    if (!k) return json(res, 404, { hata: 'Kayıt bulunamadı.' });
    if (k.tur !== 'kiralik') return json(res, 400, { hata: 'Satış kaydında iade olmaz.' });
    if (k.durum !== 'teslim') return json(res, 400, { hata: 'Yalnız teslim edilmiş kayıt iade alınır.' });
    const g = await govdeOku(req);
    const kesinti = Math.max(0, Number(g.hasarKesintisi) || 0);
    if (k.depozito && k.depozito.alindi && kesinti > (k.depozito.tutar || 0)) return json(res, 400, { hata: 'Hasar kesintisi depozitodan büyük olamaz.' });
    k.durum = 'iade';
    k.iadeAlinmaTarihi = D.tarihGecerliMi(g.tarih) ? g.tarih : yerelTarih();
    if (k.depozito) {
      if (k.depozito.alindi) {
        const h = D.depozitoKapanis(k.depozito.tutar, kesinti);
        k.depozito.hasarKesintisi = h.hasarKesintisi;
        k.depozito.iadeTutari = h.iadeTutari;
        k.depozito.kapanisTarihi = k.iadeAlinmaTarihi;
        k.depozito.hasarNotu = (g.hasarNotu || '').trim();
      } else if (kesinti > 0) {
        // depozito alınmamış: hasar bedeli peşin ödenmiş sayılmaz; borç olarak toplama eklenir.
        // Tahsil edilince (kayıt iade durumundayken de girilebilir) tahsilat olarak kazanca girer.
        k.toplam += kesinti;
        k.depozito.hasarKesintisi = kesinti;
        k.depozito.hasarNotu = (g.hasarNotu || '').trim();
      }
    }
    k.guncelleme = new Date().toISOString();
    olay({ olay: 'iade alındı', kayitId: k.id, kesinti }, ben);
    kaydet();
    return json(res, 200, { ...kayitZenginlestir(k), kalan: D.kalanHesapla(k) });
  }
  // Vazgeç / iptal
  m = yol.match(/^\/api\/kayitlar\/([^/]+)\/iptal$/);
  if (m && yontem === 'POST') {
    const k = db.kayitlar.find(x => x.id === m[1]);
    if (!k) return json(res, 404, { hata: 'Kayıt bulunamadı.' });
    if (['iptal', 'iade'].includes(k.durum)) return json(res, 400, { hata: 'Bu kayıt zaten kapanmış.' });
    const g = await govdeOku(req);
    const tarih = D.tarihGecerliMi(g.tarih) ? g.tarih : yerelTarih();
    k.durum = 'iptal';
    k.iptal = { tarih, neden: (g.neden || '').trim(), kaporaKaldi: D.odenenToplam(k) };
    // Elbise teslim edilmediği için alınmış depozito tam iade edilir
    if (k.depozito && k.depozito.alindi && !k.depozito.kapanisTarihi) {
      k.depozito.hasarKesintisi = 0; k.depozito.iadeTutari = k.depozito.tutar; k.depozito.kapanisTarihi = tarih;
      k.depozito.hasarNotu = 'Vazgeçme — depozito iade';
    }
    k.guncelleme = new Date().toISOString();
    olay({ olay: 'iptal (vazgeçti)', kayitId: k.id, kaporaKaldi: k.iptal.kaporaKaldi }, ben);
    kaydet();
    return json(res, 200, kayitZenginlestir(k));
  }

  // Özet (takvim) — herkes görebilir, para toplamı içermez
  if (yol === '/api/ozet' && yontem === 'GET') {
    const bugun = url.searchParams.get('bugun') || yerelTarih();
    const z = k => kayitZenginlestir(k);
    const hafta = D.haftaAraligi(bugun);
    return json(res, 200, {
      bugun, hafta,
      buHaftaTeslim: D.buHaftaTeslimler(db.kayitlar, bugun).map(z),
      buHaftaProva: D.buHaftaProvalar(db.kayitlar, bugun).map(p => ({ ...p, kayit: z(db.kayitlar.find(k => k.id === p.kayitId)) })),
      gecikmisIade: D.gecikmisIadeler(db.kayitlar, bugun).map(k => ({ ...z(k), gecikmeGun: Math.round((Date.parse(bugun) - Date.parse(k.iadeTarihi)) / 86400000) })),
      yakinDugun: D.yakinDugunler(db.kayitlar, bugun, 30).map(z),
      durumSayilari: ['rezerve', 'hazir', 'teslim', 'iade', 'iptal'].reduce((a, d) => (a[d] = db.kayitlar.filter(k => k.durum === d).length, a), {})
    });
  }

  // Finans — YALNIZ SAHİP
  if (yol === '/api/rapor' && yontem === 'GET') {
    if (!sahipMi) return json(res, 403, { hata: 'Kazanç ve alacak raporunu yalnız sahip görebilir.' });
    const simdi = yerelTarih();
    const yil = Number(url.searchParams.get('yil')) || Number(simdi.slice(0, 4));
    const ay = Number(url.searchParams.get('ay')) || Number(simdi.slice(5, 7));
    const r = D.ayRaporu(db.kayitlar, yil, ay);
    r.alacaklar = r.alacaklar.map(a => {
      const k = db.kayitlar.find(x => x.id === a.kayitId);
      const mk = kayitZenginlestir(k);
      return { ...a, musteriAd: mk.musteriAd, elbiseAd: mk.elbiseAd, no: mk.no };
    }).sort((a, b) => b.kalan - a.kalan);
    r.tahsilatlar = r.tahsilatlar.map(t => {
      const k = db.kayitlar.find(x => x.id === t.kayitId);
      const mk = kayitZenginlestir(k);
      return { ...t, musteriAd: mk.musteriAd, elbiseAd: mk.elbiseAd };
    });
    r.acikDepozito = D.acikDepozitoToplami(db.kayitlar);
    return json(res, 200, r);
  }

  // Ayarlar
  if (yol === '/api/ayarlar' && yontem === 'GET') {
    return json(res, 200, { magazaAdi: db.ayarlar.magazaAdi, sozlesmeNotu: db.ayarlar.sozlesmeNotu });
  }
  if (yol === '/api/ayarlar' && yontem === 'PUT') {
    if (!sahipMi) return json(res, 403, { hata: 'Ayarları yalnız sahip değiştirebilir.' });
    const g = await govdeOku(req);
    if (g.magazaAdi !== undefined && String(g.magazaAdi).trim()) db.ayarlar.magazaAdi = String(g.magazaAdi).trim();
    if (g.sozlesmeNotu !== undefined) db.ayarlar.sozlesmeNotu = String(g.sozlesmeNotu).trim();
    kaydet();
    return json(res, 200, { magazaAdi: db.ayarlar.magazaAdi, sozlesmeNotu: db.ayarlar.sozlesmeNotu });
  }
  if (yol === '/api/ayarlar/pin' && yontem === 'POST') {
    if (!sahipMi) return json(res, 403, { hata: 'Şifreyi yalnız sahip değiştirebilir.' });
    const g = await govdeOku(req);
    if (!pinDogrula(g.mevcut || '')) return json(res, 401, { hata: 'Mevcut şifre yanlış.' });
    if (!/^\d{4,8}$/.test(String(g.yeni || ''))) return json(res, 400, { hata: 'Yeni şifre 4–8 haneli rakam olmalı.' });
    const tuz = crypto.randomBytes(16).toString('hex');
    db.ayarlar.sahipPinTuz = tuz; db.ayarlar.sahipPinHash = pinHash(g.yeni, tuz);
    olay({ olay: 'sahip şifresi değiştirildi' }, ben);
    kaydet();
    return json(res, 200, { tamam: true });
  }

  return json(res, 404, { hata: 'Uç bulunamadı.' });
}

// ---------- statik ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };

function statik(req, res, url) {
  let istek = decodeURIComponent(url.pathname);
  if (istek === '/') istek = '/index.html';
  const tam = path.normalize(path.join(PUBLIC_DIZIN, istek));
  if (!tam.startsWith(PUBLIC_DIZIN)) { res.writeHead(403); return res.end('Yasak'); }
  fs.stat(tam, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Bulunamadı'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(tam).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(tam).pipe(res);
  });
}

const sunucu = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (url.pathname.startsWith('/api')) return await api(req, res, url);
    return statik(req, res, url);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) json(res, 500, { hata: 'Sunucu hatası: ' + e.message });
    else res.end();
  }
});

sunucu.listen(PORT, '127.0.0.1', () => {
  console.log(`Beyaz Düş sistemi açık: http://localhost:${PORT}`);
  console.log(`Veri: ${DB_YOL}`);
});
