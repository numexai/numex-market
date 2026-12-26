// Köpük Halı — sunucu ve API
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  dbAc, CINSLER, DURUMLAR, DURUM_SIRASI, ODEME_TURLERI, YONTEMLER,
  tarihYerel, zamanYerel, ayarOku, ayarYaz, fiyatlariAl, paraYuvarla, m2Hesapla,
} from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIZIN = path.join(__dirname, 'public');

// ---------- Hata türü ve doğrulama yardımcıları ----------
class HttpHata extends Error {
  constructor(kod, mesaj) {
    super(mesaj);
    this.kod = kod;
  }
}

function metinZorunlu(v, ad, min = 1, max = 200) {
  const s = String(v ?? '').replace(/\s+/g, ' ').trim();
  if (s.length < min) throw new HttpHata(400, `${ad} en az ${min} karakter olmalı.`);
  if (s.length > max) throw new HttpHata(400, `${ad} en çok ${max} karakter olabilir.`);
  return s;
}

function metinOpsiyonel(v, max = 500) {
  return String(v ?? '').trim().slice(0, max);
}

function sayiAl(v, ad, min, max) {
  const n = Number(v);
  if (!Number.isFinite(n)) throw new HttpHata(400, `${ad} sayı olmalı.`);
  if (n < min || n > max) throw new HttpHata(400, `${ad} ${min} ile ${max} arasında olmalı.`);
  return n;
}

function tarihAl(v, ad) {
  const s = String(v ?? '').trim();
  if (!s) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(new Date(s + 'T00:00:00').getTime())) {
    throw new HttpHata(400, `${ad} YYYY-AA-GG biçiminde olmalı.`);
  }
  return s;
}

function kullaniciAdiAl(v) {
  const s = String(v ?? '').trim().toLowerCase();
  if (!/^[a-z0-9._]{3,30}$/.test(s)) {
    throw new HttpHata(400, 'Kullanıcı adı 3-30 karakter olmalı; küçük harf, rakam, nokta ve alt çizgi kullanın.');
  }
  return s;
}

function sifreAl(v) {
  const s = String(v ?? '');
  if (s.length < 4) throw new HttpHata(400, 'Şifre en az 4 karakter olmalı.');
  if (s.length > 100) throw new HttpHata(400, 'Şifre çok uzun.');
  return s;
}

// ---------- Şifre ve oturum ----------
function sifreHashle(sifre) {
  const tuz = crypto.randomBytes(16).toString('hex');
  const h = crypto.scryptSync(String(sifre), tuz, 32).toString('hex');
  return `${tuz}:${h}`;
}

function sifreDogrula(sifre, kayit) {
  const [tuz, h] = String(kayit || '').split(':');
  if (!tuz || !h) return false;
  const beklenen = Buffer.from(h, 'hex');
  const bulunan = crypto.scryptSync(String(sifre), tuz, 32);
  return beklenen.length === bulunan.length && crypto.timingSafeEqual(beklenen, bulunan);
}

function cerezOku(req) {
  const c = {};
  for (const parca of String(req.headers.cookie || '').split(';')) {
    const i = parca.indexOf('=');
    if (i > 0) c[parca.slice(0, i).trim()] = decodeURIComponent(parca.slice(i + 1).trim());
  }
  return c;
}

function oturumAc(db, kullaniciId) {
  const token = crypto.randomBytes(24).toString('hex');
  db.prepare('INSERT INTO oturumlar (token, kullanici_id, olusturma) VALUES (?, ?, ?)').run(token, kullaniciId, zamanYerel());
  return `oturum=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000`;
}

function oturumKullanici(db, req) {
  const token = cerezOku(req).oturum;
  if (!token) return null;
  const satir = db.prepare(`
    SELECT k.id, k.ad, k.kullanici_adi, k.rol, k.aktif
    FROM oturumlar o JOIN kullanicilar k ON k.id = o.kullanici_id
    WHERE o.token = ?`).get(token);
  if (!satir || !satir.aktif) return null;
  return { id: satir.id, ad: satir.ad, kullanici_adi: satir.kullanici_adi, rol: satir.rol };
}

// ---------- İş yardımcıları ----------
const FIS_ALFABE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function fisNoUret(db) {
  for (let deneme = 0; deneme < 30; deneme++) {
    const b = crypto.randomBytes(6);
    let s = 'KH-';
    for (let j = 0; j < 6; j++) s += FIS_ALFABE[b[j] % FIS_ALFABE.length];
    if (!db.prepare('SELECT 1 FROM is_emirleri WHERE fis_no = ?').get(s)) return s;
  }
  throw new HttpHata(500, 'Fiş numarası üretilemedi, tekrar deneyin.');
}

function musteriBakiyeHesapla(db, musteriId) {
  const r = db.prepare(`
    SELECT
      COALESCE((SELECT SUM(h.tutar) FROM halilar h JOIN is_emirleri i ON i.id = h.is_id WHERE i.musteri_id = ?), 0) AS borc,
      COALESCE((SELECT SUM(t.tutar) FROM tahsilatlar t WHERE t.musteri_id = ?), 0) AS tahsilat,
      COALESCE((SELECT SUM(z.tutar) FROM tazminatlar z WHERE z.musteri_id = ? AND z.odeme_sekli = 'borcdan'), 0) AS indirim
  `).get(musteriId, musteriId, musteriId);
  return paraYuvarla(r.borc - r.tahsilat - r.indirim);
}

function haliBicimle(h) {
  return {
    ...h,
    cins_etiket: CINSLER[h.cins] || h.cins,
    durum_etiket: DURUMLAR[h.durum] || h.durum,
  };
}

function halilariGetir(db, isId) {
  return db.prepare('SELECT * FROM halilar WHERE is_id = ? ORDER BY id').all(isId).map(haliBicimle);
}

function beklemedekiTeslimHaliIdleri(db, isId) {
  return db.prepare(`
    SELECT gh.hali_id FROM gorev_halilar gh
    JOIN gorevler g ON g.id = gh.gorev_id
    JOIN halilar h ON h.id = gh.hali_id
    WHERE g.durum = 'bekliyor' AND g.tur = 'teslim' AND h.is_id = ?`).all(isId).map((r) => r.hali_id);
}

function soforKasaHesapla(db, soforId, tarih) {
  const topla = (sql, ...p) => paraYuvarla(db.prepare(sql).get(...p).s);
  const nakit = topla("SELECT COALESCE(SUM(tutar),0) AS s FROM tahsilatlar WHERE sofor_id = ? AND tarih = ? AND yontem = 'nakit'", soforId, tarih);
  const diger = topla("SELECT COALESCE(SUM(tutar),0) AS s FROM tahsilatlar WHERE sofor_id = ? AND tarih = ? AND yontem <> 'nakit'", soforId, tarih);
  const tazminat = topla("SELECT COALESCE(SUM(tutar),0) AS s FROM tazminatlar WHERE sofor_id = ? AND tarih = ? AND odeme_sekli = 'nakit'", soforId, tarih);
  const teslim = topla('SELECT COALESCE(SUM(tutar),0) AS s FROM kasa_teslimleri WHERE sofor_id = ? AND tarih = ?', soforId, tarih);
  return {
    nakit_tahsilat: nakit,
    diger_tahsilat: diger,
    nakit_tazminat: tazminat,
    teslim_edilen: teslim,
    kalan: paraYuvarla(nakit - tazminat - teslim),
  };
}

function gorevListesiGetir(db, { tarih = '', soforId = 0, hepsi = false, isId = 0 } = {}) {
  let sql = `
    SELECT g.*, i.musteri_id, i.fis_no, i.odeme_turu, i.notlar AS is_notlar,
           m.ad AS musteri_ad, m.telefon AS musteri_telefon, m.adres AS musteri_adres,
           s.ad AS sofor_ad,
           (SELECT COALESCE(SUM(tutar), 0) FROM halilar WHERE is_id = i.id) AS is_tutari
    FROM gorevler g
    JOIN is_emirleri i ON i.id = g.is_id
    JOIN musteriler m ON m.id = i.musteri_id
    LEFT JOIN kullanicilar s ON s.id = g.sofor_id`;
  const kos = [];
  const p = [];
  if (!hepsi && tarih) { kos.push('g.tarih = ?'); p.push(tarih); }
  if (soforId) { kos.push('g.sofor_id = ?'); p.push(soforId); }
  if (isId) { kos.push('g.is_id = ?'); p.push(isId); }
  if (kos.length) sql += ' WHERE ' + kos.join(' AND ');
  sql += " ORDER BY g.tarih, CASE g.tur WHEN 'alim' THEN 0 ELSE 1 END, g.id";

  const satirlar = db.prepare(sql).all(...p);
  const teslimHaliSorgu = db.prepare(`
    SELECT h.id, h.cins, h.en_cm, h.boy_cm, h.m2, h.tutar, h.durum
    FROM gorev_halilar gh JOIN halilar h ON h.id = gh.hali_id
    WHERE gh.gorev_id = ? ORDER BY h.id`);
  const alimHaliSorgu = db.prepare(`
    SELECT id, cins, en_cm, boy_cm, m2, tutar, durum FROM halilar
    WHERE is_id = ? AND durum = 'alim_bekliyor' ORDER BY id`);
  const tumHaliSorgu = db.prepare('SELECT id, cins, en_cm, boy_cm, m2, tutar, durum FROM halilar WHERE is_id = ? ORDER BY id');

  return satirlar.map((g) => {
    let halilar;
    if (g.tur === 'teslim') halilar = teslimHaliSorgu.all(g.id);
    else {
      halilar = alimHaliSorgu.all(g.is_id);
      if (!halilar.length) halilar = tumHaliSorgu.all(g.is_id);
    }
    return {
      id: g.id,
      tarih: g.tarih,
      tur: g.tur,
      tur_etiket: g.tur === 'alim' ? 'Alım' : 'Teslim',
      durum: g.durum,
      tamam_tarihi: g.tamam_tarihi,
      is_id: g.is_id,
      fis_no: g.fis_no,
      sofor_id: g.sofor_id,
      sofor_ad: g.sofor_ad || '',
      musteri: { id: g.musteri_id, ad: g.musteri_ad, telefon: g.musteri_telefon, adres: g.musteri_adres },
      odeme_turu: g.odeme_turu,
      is_tutari: paraYuvarla(g.is_tutari),
      musteri_bakiye: musteriBakiyeHesapla(db, g.musteri_id),
      notlar: g.notlar,
      halilar: halilar.map((h) => ({ ...h, cins_etiket: CINSLER[h.cins] || h.cins, durum_etiket: DURUMLAR[h.durum] || h.durum })),
    };
  });
}

function gorevTamamla(db, gorev, kullanici) {
  if (gorev.durum !== 'bekliyor') throw new HttpHata(400, 'Bu görev zaten kapatılmış.');
  const simdi = zamanYerel();
  const bugun = tarihYerel();
  db.exec('BEGIN');
  try {
    if (gorev.tur === 'alim') {
      const halilar = db.prepare("SELECT id FROM halilar WHERE is_id = ? AND durum = 'alim_bekliyor'").all(gorev.is_id);
      for (const h of halilar) {
        db.prepare("UPDATE halilar SET durum = 'yikamada', durum_tarihi = ? WHERE id = ?").run(simdi, h.id);
        db.prepare('INSERT INTO yikamalar (hali_id, tarih, yeniden) VALUES (?, ?, 0)').run(h.id, bugun);
      }
    } else {
      const halilar = db.prepare('SELECT h.id, h.durum FROM gorev_halilar gh JOIN halilar h ON h.id = gh.hali_id WHERE gh.gorev_id = ?').all(gorev.id);
      const eden = gorev.sofor_id || kullanici.id;
      for (const h of halilar) {
        if (h.durum === 'teslim_edildi') continue;
        db.prepare("UPDATE halilar SET durum = 'teslim_edildi', durum_tarihi = ?, teslim_tarihi = ?, teslim_eden_id = ? WHERE id = ?")
          .run(simdi, bugun, eden, h.id);
      }
    }
    db.prepare("UPDATE gorevler SET durum = 'tamam', tamam_tarihi = ? WHERE id = ?").run(simdi, gorev.id);
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

function haliDurumuDegistir(db, hali, yeniDurum, { yeniden = false, teslimEdenId = null } = {}) {
  if (!DURUMLAR[yeniDurum]) throw new HttpHata(400, 'Geçersiz halı durumu.');
  if (hali.durum === yeniDurum && !yeniden) throw new HttpHata(400, 'Halı zaten bu durumda.');
  const simdi = zamanYerel();
  const bugun = tarihYerel();
  const eski = hali.durum;

  if (yeniDurum === 'yikamada' && eski !== 'yikamada') {
    db.prepare('INSERT INTO yikamalar (hali_id, tarih, yeniden) VALUES (?, ?, ?)').run(hali.id, bugun, yeniden ? 1 : 0);
  }
  if (yeniDurum === 'teslim_edildi') {
    db.prepare("UPDATE halilar SET durum = ?, durum_tarihi = ?, teslim_tarihi = ?, teslim_eden_id = ? WHERE id = ?")
      .run(yeniDurum, simdi, bugun, teslimEdenId, hali.id);
  } else {
    // Teslimden geri alınırsa teslim bilgisi temizlenir
    db.prepare("UPDATE halilar SET durum = ?, durum_tarihi = ?, teslim_tarihi = '', teslim_eden_id = NULL WHERE id = ?")
      .run(yeniDurum, simdi, hali.id);
  }
  if (yeniden) db.prepare('UPDATE halilar SET yeniden_yikama = 1 WHERE id = ?').run(hali.id);
  return db.prepare('SELECT * FROM halilar WHERE id = ?').get(hali.id);
}

// ---------- Rotalar ----------
const rotalar = [];
function rota(yontem, desen, yetki, isleyici) {
  rotalar.push({ yontem, desen, yetki, isleyici });
}

// --- Kurulum / giriş ---
rota('GET', /^\/api\/saglik$/, 'herkes', () => ({ tamam: true }));

rota('GET', /^\/api\/kurulum-durum$/, 'herkes', (c) => {
  const adet = c.db.prepare('SELECT COUNT(*) AS adet FROM kullanicilar').get().adet;
  const dukkan = ayarOku(c.db, 'dukkan_adi') || 'Köpük Halı';
  return { gerekli: adet === 0, dukkan_adi: dukkan };
});

rota('POST', /^\/api\/kurulum$/, 'herkes', (c) => {
  const adet = c.db.prepare('SELECT COUNT(*) AS adet FROM kullanicilar').get().adet;
  if (adet > 0) throw new HttpHata(400, 'Kurulum daha önce yapılmış.');
  const ad = metinZorunlu(c.govde.ad, 'Ad', 2, 60);
  const ka = kullaniciAdiAl(c.govde.kullanici_adi);
  const sifre = sifreAl(c.govde.sifre);
  const r = c.db.prepare('INSERT INTO kullanicilar (ad, kullanici_adi, sifre_hash, rol, olusturma) VALUES (?, ?, ?, ?, ?)')
    .run(ad, ka, sifreHashle(sifre), 'patron', zamanYerel());
  const id = Number(r.lastInsertRowid);
  c.basliklar.push(['Set-Cookie', oturumAc(c.db, id)]);
  return { kullanici: { id, ad, kullanici_adi: ka, rol: 'patron' } };
});

rota('POST', /^\/api\/giris$/, 'herkes', (c) => {
  const ka = String(c.govde.kullanici_adi || '').trim();
  const sifre = String(c.govde.sifre || '');
  const k = c.db.prepare('SELECT * FROM kullanicilar WHERE kullanici_adi = ? COLLATE NOCASE').get(ka);
  if (!k || !k.aktif || !sifreDogrula(sifre, k.sifre_hash)) {
    throw new HttpHata(401, 'Kullanıcı adı veya şifre hatalı.');
  }
  c.basliklar.push(['Set-Cookie', oturumAc(c.db, k.id)]);
  return { kullanici: { id: k.id, ad: k.ad, kullanici_adi: k.kullanici_adi, rol: k.rol } };
});

rota('POST', /^\/api\/cikis$/, 'giris', (c) => {
  const token = cerezOku(c.req).oturum;
  if (token) c.db.prepare('DELETE FROM oturumlar WHERE token = ?').run(token);
  c.basliklar.push(['Set-Cookie', 'oturum=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0']);
  return { tamam: true };
});

rota('GET', /^\/api\/ben$/, 'giris', (c) => ({
  kullanici: c.kullanici,
  dukkan: { ad: ayarOku(c.db, 'dukkan_adi') || 'Köpük Halı', telefon: ayarOku(c.db, 'dukkan_telefon') || '' },
}));

// --- Özet (patron) ---
rota('GET', /^\/api\/ozet$/, 'patron', (c) => {
  const bugun = tarihYerel();
  const durumlar = {};
  for (const d of DURUM_SIRASI) durumlar[d] = 0;
  for (const r of c.db.prepare('SELECT durum, COUNT(*) AS adet FROM halilar GROUP BY durum').all()) {
    durumlar[r.durum] = r.adet;
  }

  const bugunkuGorev = c.db.prepare(`
    SELECT COUNT(*) AS toplam, COALESCE(SUM(CASE WHEN durum = 'tamam' THEN 1 ELSE 0 END), 0) AS tamam
    FROM gorevler WHERE tarih = ? AND durum <> 'iptal'`).get(bugun);

  const bugunTahsilat = paraYuvarla(c.db.prepare('SELECT COALESCE(SUM(tutar),0) AS s FROM tahsilatlar WHERE tarih = ?').get(bugun).s);

  const musteriler = c.db.prepare('SELECT id FROM musteriler').all();
  let alacak = 0;
  for (const m of musteriler) {
    const b = musteriBakiyeHesapla(c.db, m.id);
    if (b > 0) alacak += b;
  }

  const soforler = c.db.prepare("SELECT id, ad FROM kullanicilar WHERE rol = 'sofor' AND aktif = 1 ORDER BY ad").all();
  const kasa = soforler.map((s) => ({ id: s.id, ad: s.ad, ...soforKasaHesapla(c.db, s.id, bugun) }));

  const bekleyen = gorevListesiGetir(c.db, { tarih: bugun }).filter((g) => g.durum === 'bekliyor');

  const sonIsler = c.db.prepare(`
    SELECT i.id, i.fis_no, i.olusturma, m.ad AS musteri_ad,
           (SELECT COUNT(*) FROM halilar WHERE is_id = i.id) AS hali_sayisi,
           (SELECT COALESCE(SUM(tutar),0) FROM halilar WHERE is_id = i.id) AS tutar
    FROM is_emirleri i JOIN musteriler m ON m.id = i.musteri_id
    ORDER BY i.id DESC LIMIT 6`).all();

  return {
    tarih: bugun,
    durumlar,
    bugunku_gorev: { toplam: bugunkuGorev.toplam, tamam: bugunkuGorev.tamam },
    bugun_tahsilat: bugunTahsilat,
    alacak_toplami: paraYuvarla(alacak),
    sofor_kasa: kasa,
    bekleyen_gorevler: bekleyen,
    son_isler: sonIsler,
  };
});

// --- Ayarlar (patron) ---
rota('GET', /^\/api\/ayarlar$/, 'patron', (c) => ({
  fiyatlar: fiyatlariAl(c.db),
  dukkan_adi: ayarOku(c.db, 'dukkan_adi') || 'Köpük Halı',
  dukkan_telefon: ayarOku(c.db, 'dukkan_telefon') || '',
  dukkan_adres: ayarOku(c.db, 'dukkan_adres') || '',
  cinsler: CINSLER,
}));

rota('PUT', /^\/api\/ayarlar$/, 'patron', (c) => {
  const g = c.govde;
  if (g.fiyatlar) {
    const mevcut = fiyatlariAl(c.db);
    for (const cins of Object.keys(CINSLER)) {
      if (g.fiyatlar[cins] !== undefined) {
        mevcut[cins] = sayiAl(g.fiyatlar[cins], `${CINSLER[cins]} metrekare fiyatı`, 0, 100000);
      }
    }
    ayarYaz(c.db, 'fiyatlar', JSON.stringify(mevcut));
  }
  if (g.dukkan_adi !== undefined) ayarYaz(c.db, 'dukkan_adi', metinZorunlu(g.dukkan_adi, 'Dükkân adı', 2, 60));
  if (g.dukkan_telefon !== undefined) ayarYaz(c.db, 'dukkan_telefon', metinOpsiyonel(g.dukkan_telefon, 30));
  if (g.dukkan_adres !== undefined) ayarYaz(c.db, 'dukkan_adres', metinOpsiyonel(g.dukkan_adres, 300));
  return {
    fiyatlar: fiyatlariAl(c.db),
    dukkan_adi: ayarOku(c.db, 'dukkan_adi'),
    dukkan_telefon: ayarOku(c.db, 'dukkan_telefon'),
    dukkan_adres: ayarOku(c.db, 'dukkan_adres'),
  };
});

// --- Kullanıcılar (patron) ---
rota('GET', /^\/api\/kullanicilar$/, 'patron', (c) => ({
  kullanicilar: c.db.prepare('SELECT id, ad, kullanici_adi, rol, aktif, olusturma FROM kullanicilar ORDER BY rol DESC, ad').all(),
}));

rota('POST', /^\/api\/kullanicilar$/, 'patron', (c) => {
  const ad = metinZorunlu(c.govde.ad, 'Ad', 2, 60);
  const ka = kullaniciAdiAl(c.govde.kullanici_adi);
  const sifre = sifreAl(c.govde.sifre);
  const rol = c.govde.rol === 'patron' ? 'patron' : 'sofor';
  const varOlan = c.db.prepare('SELECT 1 FROM kullanicilar WHERE kullanici_adi = ? COLLATE NOCASE').get(ka);
  if (varOlan) throw new HttpHata(400, 'Bu kullanıcı adı zaten kayıtlı.');
  const r = c.db.prepare('INSERT INTO kullanicilar (ad, kullanici_adi, sifre_hash, rol, olusturma) VALUES (?, ?, ?, ?, ?)')
    .run(ad, ka, sifreHashle(sifre), rol, zamanYerel());
  const k = c.db.prepare('SELECT id, ad, kullanici_adi, rol, aktif, olusturma FROM kullanicilar WHERE id = ?').get(Number(r.lastInsertRowid));
  return { kullanici: k };
});

rota('PUT', /^\/api\/kullanicilar\/(\d+)$/, 'patron', (c) => {
  const id = Number(c.parm[0]);
  const k = c.db.prepare('SELECT * FROM kullanicilar WHERE id = ?').get(id);
  if (!k) throw new HttpHata(404, 'Kullanıcı bulunamadı.');
  const g = c.govde;
  if (g.ad !== undefined) c.db.prepare('UPDATE kullanicilar SET ad = ? WHERE id = ?').run(metinZorunlu(g.ad, 'Ad', 2, 60), id);
  if (g.sifre) c.db.prepare('UPDATE kullanicilar SET sifre_hash = ? WHERE id = ?').run(sifreHashle(sifreAl(g.sifre)), id);
  if (g.aktif !== undefined) {
    if (k.id === c.kullanici.id && !g.aktif) throw new HttpHata(400, 'Kendi hesabınızı kapatamazsınız.');
    c.db.prepare('UPDATE kullanicilar SET aktif = ? WHERE id = ?').run(g.aktif ? 1 : 0, id);
    if (!g.aktif) c.db.prepare('DELETE FROM oturumlar WHERE kullanici_id = ?').run(id);
  }
  return { kullanici: c.db.prepare('SELECT id, ad, kullanici_adi, rol, aktif, olusturma FROM kullanicilar WHERE id = ?').get(id) };
});

// --- Müşteriler (patron) ---
rota('GET', /^\/api\/musteriler$/, 'patron', (c) => {
  const ara = (c.url.searchParams.get('ara') || '').trim().toLowerCase();
  const satirlar = c.db.prepare(`
    SELECT m.*,
      (SELECT COUNT(*) FROM halilar h JOIN is_emirleri i ON i.id = h.is_id
        WHERE i.musteri_id = m.id AND h.durum <> 'teslim_edildi') AS acik_hali
    FROM musteriler m ORDER BY m.ad COLLATE NOCASE`).all();
  const liste = satirlar
    .filter((m) => !ara || m.ad.toLowerCase().includes(ara) || m.telefon.includes(ara))
    .map((m) => ({ ...m, bakiye: musteriBakiyeHesapla(c.db, m.id) }));
  return { musteriler: liste };
});

rota('POST', /^\/api\/musteriler$/, 'patron', (c) => {
  const ad = metinZorunlu(c.govde.ad, 'Müşteri adı', 2, 80);
  const telefon = metinOpsiyonel(c.govde.telefon, 30);
  const adres = metinOpsiyonel(c.govde.adres, 300);
  const notlar = metinOpsiyonel(c.govde.notlar, 500);
  const r = c.db.prepare('INSERT INTO musteriler (ad, telefon, adres, notlar, olusturma) VALUES (?, ?, ?, ?, ?)')
    .run(ad, telefon, adres, notlar, zamanYerel());
  return { musteri: c.db.prepare('SELECT * FROM musteriler WHERE id = ?').get(Number(r.lastInsertRowid)) };
});

rota('PUT', /^\/api\/musteriler\/(\d+)$/, 'patron', (c) => {
  const id = Number(c.parm[0]);
  const m = c.db.prepare('SELECT * FROM musteriler WHERE id = ?').get(id);
  if (!m) throw new HttpHata(404, 'Müşteri bulunamadı.');
  const g = c.govde;
  const ad = g.ad !== undefined ? metinZorunlu(g.ad, 'Müşteri adı', 2, 80) : m.ad;
  const telefon = g.telefon !== undefined ? metinOpsiyonel(g.telefon, 30) : m.telefon;
  const adres = g.adres !== undefined ? metinOpsiyonel(g.adres, 300) : m.adres;
  const notlar = g.notlar !== undefined ? metinOpsiyonel(g.notlar, 500) : m.notlar;
  c.db.prepare('UPDATE musteriler SET ad = ?, telefon = ?, adres = ?, notlar = ? WHERE id = ?').run(ad, telefon, adres, notlar, id);
  return { musteri: c.db.prepare('SELECT * FROM musteriler WHERE id = ?').get(id) };
});

rota('GET', /^\/api\/musteriler\/(\d+)$/, 'patron', (c) => {
  const id = Number(c.parm[0]);
  const musteri = c.db.prepare('SELECT * FROM musteriler WHERE id = ?').get(id);
  if (!musteri) throw new HttpHata(404, 'Müşteri bulunamadı.');
  const isler = c.db.prepare('SELECT * FROM is_emirleri WHERE musteri_id = ? ORDER BY id DESC').all(id).map((i) => {
    const halilar = halilariGetir(c.db, i.id);
    return {
      ...i,
      hali_sayisi: halilar.length,
      tutar: paraYuvarla(halilar.reduce((t, h) => t + h.tutar, 0)),
      teslim_sayisi: halilar.filter((h) => h.durum === 'teslim_edildi').length,
      halilar,
      odeme_etiket: ODEME_TURLERI[i.odeme_turu] || i.odeme_turu,
    };
  });
  const tahsilatlar = c.db.prepare(`
    SELECT t.*, s.ad AS sofor_ad, f.fis_no FROM tahsilatlar t
    LEFT JOIN kullanicilar s ON s.id = t.sofor_id
    LEFT JOIN is_emirleri f ON f.id = t.is_id
    WHERE t.musteri_id = ? ORDER BY t.tarih DESC, t.id DESC`).all(id);
  const tazminatlar = c.db.prepare('SELECT * FROM tazminatlar WHERE musteri_id = ? ORDER BY tarih DESC, id DESC').all(id);
  return {
    musteri,
    bakiye: musteriBakiyeHesapla(c.db, id),
    isler,
    tahsilatlar,
    tazminatlar,
  };
});

// --- İş emirleri (patron) ---
rota('GET', /^\/api\/isler$/, 'patron', (c) => {
  const ara = (c.url.searchParams.get('ara') || '').trim().toLowerCase();
  const filtre = c.url.searchParams.get('durum') || 'hepsi';
  const satirlar = c.db.prepare(`
    SELECT i.*, m.ad AS musteri_ad, m.telefon AS musteri_telefon,
      (SELECT COUNT(*) FROM halilar WHERE is_id = i.id) AS hali_sayisi,
      (SELECT COALESCE(SUM(tutar),0) FROM halilar WHERE is_id = i.id) AS tutar,
      (SELECT COUNT(*) FROM halilar WHERE is_id = i.id AND durum = 'teslim_edildi') AS teslim_sayisi
    FROM is_emirleri i JOIN musteriler m ON m.id = i.musteri_id
    ORDER BY i.id DESC LIMIT 400`).all()
    .filter((i) => {
      if (ara && !(i.fis_no.toLowerCase().includes(ara) || i.musteri_ad.toLowerCase().includes(ara) || (i.musteri_telefon || '').includes(ara))) return false;
      if (filtre === 'acik') return i.teslim_sayisi < i.hali_sayisi;
      if (filtre === 'kapali') return i.teslim_sayisi >= i.hali_sayisi;
      return true;
    });
  return {
    isler: satirlar.map((i) => ({ ...i, odeme_etiket: ODEME_TURLERI[i.odeme_turu] || i.odeme_turu })),
  };
});

rota('POST', /^\/api\/isler$/, 'patron', (c) => {
  const g = c.govde;
  const musteriId = Number(g.musteri_id);
  const musteri = c.db.prepare('SELECT id FROM musteriler WHERE id = ?').get(musteriId);
  if (!musteri) throw new HttpHata(400, 'Müşteri seçilmedi ya da bulunamadı.');
  const odemeTuru = ODEME_TURLERI[g.odeme_turu] ? g.odeme_turu : 'teslimde';
  const alimTarihi = tarihAl(g.alim_tarihi, 'Alım tarihi');
  const notlar = metinOpsiyonel(g.notlar, 500);
  const soforId = g.sofor_id ? Number(g.sofor_id) : null;
  if (soforId) {
    const s = c.db.prepare("SELECT id FROM kullanicilar WHERE id = ? AND rol = 'sofor'").get(soforId);
    if (!s) throw new HttpHata(400, 'Seçilen şoför bulunamadı.');
  }

  const halilar = Array.isArray(g.halilar) ? g.halilar : [];
  if (!halilar.length) throw new HttpHata(400, 'En az bir halı ekleyin.');

  const fiyatlar = fiyatlariAl(c.db);
  const hazir = halilar.map((h, sira) => {
    const cins = String(h.cins || '');
    if (!CINSLER[cins]) throw new HttpHata(400, `${sira + 1}. halı: cins seçilmedi.`);
    const en = Math.round(sayiAl(h.en_cm, `${sira + 1}. halı eni (cm)`, 10, 2000));
    const boy = Math.round(sayiAl(h.boy_cm, `${sira + 1}. halı boyu (cm)`, 10, 2000));
    const m2 = m2Hesapla(en, boy);
    const fiyatM2 = parasal(fiyatlar[cins]);
    return {
      cins, en, boy, m2, fiyatM2,
      tutar: paraYuvarla(m2 * fiyatM2),
      notlar: metinOpsiyonel(h.notlar, 200),
    };
  });

  const simdi = zamanYerel();
  let isId;
  let fisNo;
  c.db.exec('BEGIN');
  try {
    fisNo = fisNoUret(c.db);
    const r = c.db.prepare('INSERT INTO is_emirleri (fis_no, musteri_id, alim_tarihi, odeme_turu, notlar, olusturma) VALUES (?, ?, ?, ?, ?, ?)')
      .run(fisNo, musteriId, alimTarihi, odemeTuru, notlar, simdi);
    isId = Number(r.lastInsertRowid);
    const ekle = c.db.prepare(`INSERT INTO halilar (is_id, cins, en_cm, boy_cm, m2, fiyat_m2, tutar, durum, durum_tarihi, notlar, olusturma)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'alim_bekliyor', ?, ?, ?)`);
    for (const h of hazir) {
      ekle.run(isId, h.cins, h.en, h.boy, h.m2, h.fiyatM2, h.tutar, simdi, h.notlar, simdi);
    }
    if (alimTarihi) {
      c.db.prepare("INSERT INTO gorevler (tarih, sofor_id, tur, is_id, durum, olusturma) VALUES (?, ?, 'alim', ?, 'bekliyor', ?)")
        .run(alimTarihi, soforId, isId, simdi);
    }
    c.db.exec('COMMIT');
  } catch (e) {
    c.db.exec('ROLLBACK');
    throw e;
  }
  return { id: isId, fis_no: fisNo };
});

function parasal(v) {
  const n = Math.round(Number(v) * 100) / 100;
  return Number.isFinite(n) ? n : 0;
}

rota('GET', /^\/api\/isler\/(\d+)$/, 'patron', (c) => {
  const id = Number(c.parm[0]);
  const is = c.db.prepare(`
    SELECT i.*, m.ad AS musteri_ad, m.telefon AS musteri_telefon, m.adres AS musteri_adres, m.notlar AS musteri_notlar
    FROM is_emirleri i JOIN musteriler m ON m.id = i.musteri_id WHERE i.id = ?`).get(id);
  if (!is) throw new HttpHata(404, 'İş emri bulunamadı.');
  const halilar = halilariGetir(c.db, id);
  return {
    is: { ...is, odeme_etiket: ODEME_TURLERI[is.odeme_turu] || is.odeme_turu },
    halilar,
    gorevler: gorevListesiGetir(c.db, { isId: id }),
    tahsilatlar: c.db.prepare('SELECT t.*, s.ad AS sofor_ad FROM tahsilatlar t LEFT JOIN kullanicilar s ON s.id = t.sofor_id WHERE t.is_id = ? ORDER BY t.id DESC').all(id),
    tazminatlar: c.db.prepare('SELECT * FROM tazminatlar WHERE is_id = ? ORDER BY id DESC').all(id),
    musteri_bakiye: musteriBakiyeHesapla(c.db, is.musteri_id),
    beklemedeki_teslim_halilari: beklemedekiTeslimHaliIdleri(c.db, id),
    tutar_toplam: paraYuvarla(halilar.reduce((t, h) => t + h.tutar, 0)),
  };
});

// --- Durum tahtası (patron) ---
rota('GET', /^\/api\/tahta$/, 'patron', (c) => {
  const bugun = tarihYerel();
  const halilar = c.db.prepare(`
    SELECT h.id, h.is_id, h.cins, h.en_cm, h.boy_cm, h.m2, h.durum, h.durum_tarihi, h.teslim_tarihi, h.yeniden_yikama,
           i.fis_no, m.ad AS musteri_ad
    FROM halilar h
    JOIN is_emirleri i ON i.id = h.is_id
    JOIN musteriler m ON m.id = i.musteri_id
    WHERE h.durum <> 'teslim_edildi' OR h.teslim_tarihi = ?
    ORDER BY h.durum_tarihi DESC, h.id DESC
    LIMIT 400`).all(bugun);
  return {
    bugun,
    halilar: halilar.map((h) => ({
      ...h,
      cins_etiket: CINSLER[h.cins] || h.cins,
      durum_etiket: DURUMLAR[h.durum] || h.durum,
    })),
  };
});

// --- Halı durum işlemleri ---
rota('POST', /^\/api\/halilar\/(\d+)\/durum$/, 'patron', (c) => {
  const hali = c.db.prepare('SELECT * FROM halilar WHERE id = ?').get(Number(c.parm[0]));
  if (!hali) throw new HttpHata(404, 'Halı bulunamadı.');
  const yeni = String(c.govde.durum || '');
  const guncel = haliDurumuDegistir(c.db, hali, yeni, { teslimEdenId: c.kullanici.id });
  return { hali: haliBicimle(guncel) };
});

rota('POST', /^\/api\/halilar\/(\d+)\/yeniden-yika$/, 'patron', (c) => {
  const hali = c.db.prepare('SELECT * FROM halilar WHERE id = ?').get(Number(c.parm[0]));
  if (!hali) throw new HttpHata(404, 'Halı bulunamadı.');
  if (hali.durum === 'yikamada') throw new HttpHata(400, 'Halı zaten yıkanıyor.');
  const guncel = haliDurumuDegistir(c.db, hali, 'yikamada', { yeniden: true });
  return { hali: haliBicimle(guncel) };
});

// --- Görevler ---
rota('GET', /^\/api\/gorevler$/, 'giris', (c) => {
  const yp = c.url.searchParams;
  const tarih = tarihAl(yp.get('tarih') || tarihYerel(), 'Tarih');
  const hepsi = yp.get('hepsi') === '1';
  if (c.kullanici.rol === 'sofor') {
    if (hepsi) throw new HttpHata(403, 'Bu görünüm yalnız patron içindir.');
    return { tarih, gorevler: gorevListesiGetir(c.db, { tarih, soforId: c.kullanici.id }) };
  }
  return { tarih, gorevler: gorevListesiGetir(c.db, hepsi ? { hepsi: true } : { tarih }) };
});

rota('POST', /^\/api\/gorevler$/, 'patron', (c) => {
  const g = c.govde;
  const tur = g.tur === 'teslim' ? 'teslim' : 'alim';
  const tarih = tarihAl(g.tarih, 'Görev tarihi');
  if (!tarih) throw new HttpHata(400, 'Görev tarihi seçin.');
  const is = c.db.prepare('SELECT * FROM is_emirleri WHERE id = ?').get(Number(g.is_id));
  if (!is) throw new HttpHata(400, 'İş emri bulunamadı.');
  const soforId = g.sofor_id ? Number(g.sofor_id) : null;
  if (soforId) {
    const s = c.db.prepare("SELECT id FROM kullanicilar WHERE id = ? AND rol = 'sofor' AND aktif = 1").get(soforId);
    if (!s) throw new HttpHata(400, 'Seçilen şoför bulunamadı.');
  }
  const simdi = zamanYerel();
  let gorevId;

  c.db.exec('BEGIN');
  try {
    if (tur === 'alim') {
      const bekleyen = c.db.prepare("SELECT id FROM gorevler WHERE is_id = ? AND tur = 'alim' AND durum = 'bekliyor'").get(is.id);
      if (bekleyen) throw new HttpHata(400, 'Bu iş için zaten bekleyen bir alım görevi var.');
    }
    const haliIdler = Array.isArray(g.hali_ids) ? g.hali_ids.map(Number) : [];
    if (tur === 'teslim') {
      if (!haliIdler.length) throw new HttpHata(400, 'Teslim için en az bir halı seçin.');
      const yasak = new Set(beklemedekiTeslimHaliIdleri(c.db, is.id));
      for (const hid of haliIdler) {
        const h = c.db.prepare('SELECT id, durum FROM halilar WHERE id = ? AND is_id = ?').get(hid, is.id);
        if (!h) throw new HttpHata(400, 'Seçilen halı bu işe ait değil.');
        if (h.durum === 'teslim_edildi') throw new HttpHata(400, 'Teslim edilmiş halı için görev açılmaz.');
        if (yasak.has(hid)) throw new HttpHata(400, 'Bu halı zaten bekleyen bir teslim görevinde.');
      }
    }
    const r = c.db.prepare('INSERT INTO gorevler (tarih, sofor_id, tur, is_id, durum, notlar, olusturma) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(tarih, soforId, tur, is.id, 'bekliyor', metinOpsiyonel(g.notlar, 300), simdi);
    gorevId = Number(r.lastInsertRowid);
    if (tur === 'teslim') {
      const ekle = c.db.prepare('INSERT INTO gorev_halilar (gorev_id, hali_id) VALUES (?, ?)');
      for (const hid of haliIdler) ekle.run(gorevId, hid);
    }
    c.db.exec('COMMIT');
  } catch (e) {
    c.db.exec('ROLLBACK');
    throw e;
  }
  return { id: gorevId };
});

rota('PUT', /^\/api\/gorevler\/(\d+)$/, 'patron', (c) => {
  const id = Number(c.parm[0]);
  const gorev = c.db.prepare('SELECT * FROM gorevler WHERE id = ?').get(id);
  if (!gorev) throw new HttpHata(404, 'Görev bulunamadı.');
  const g = c.govde;
  if (g.tarih !== undefined) {
    const t = tarihAl(g.tarih, 'Görev tarihi');
    if (!t) throw new HttpHata(400, 'Görev tarihi boş olamaz.');
    c.db.prepare('UPDATE gorevler SET tarih = ? WHERE id = ?').run(t, id);
  }
  if (g.sofor_id !== undefined) {
    const sid = g.sofor_id ? Number(g.sofor_id) : null;
    if (sid) {
      const s = c.db.prepare("SELECT id FROM kullanicilar WHERE id = ? AND rol = 'sofor' AND aktif = 1").get(sid);
      if (!s) throw new HttpHata(400, 'Seçilen şoför bulunamadı.');
    }
    c.db.prepare('UPDATE gorevler SET sofor_id = ? WHERE id = ?').run(sid, id);
  }
  if (g.durum === 'iptal' || g.durum === 'bekliyor') {
    c.db.prepare('UPDATE gorevler SET durum = ? WHERE id = ?').run(g.durum, id);
  }
  return { tamam: true };
});

rota('POST', /^\/api\/gorevler\/(\d+)\/tamam$/, 'giris', (c) => {
  const id = Number(c.parm[0]);
  const gorev = c.db.prepare('SELECT * FROM gorevler WHERE id = ?').get(id);
  if (!gorev) throw new HttpHata(404, 'Görev bulunamadı.');
  if (c.kullanici.rol === 'sofor' && gorev.sofor_id !== c.kullanici.id) {
    throw new HttpHata(403, 'Bu görev size atanmamış.');
  }
  gorevTamamla(c.db, gorev, c.kullanici);
  return { tamam: true };
});

rota('POST', /^\/api\/gorevler\/(\d+)\/iptal$/, 'patron', (c) => {
  const id = Number(c.parm[0]);
  const gorev = c.db.prepare('SELECT * FROM gorevler WHERE id = ?').get(id);
  if (!gorev) throw new HttpHata(404, 'Görev bulunamadı.');
  if (gorev.durum === 'tamam') throw new HttpHata(400, 'Tamamlanmış görev iptal edilemez.');
  c.db.prepare("UPDATE gorevler SET durum = 'iptal' WHERE id = ?").run(id);
  return { tamam: true };
});

// --- Tahsilat ---
rota('POST', /^\/api\/tahsilatlar$/, 'giris', (c) => {
  const g = c.govde;
  const musteriId = Number(g.musteri_id || 0);
  const musteri = c.db.prepare('SELECT id FROM musteriler WHERE id = ?').get(musteriId);
  if (!musteri) throw new HttpHata(400, 'Müşteri bulunamadı.');
  const tutar = paraYuvarla(sayiAl(g.tutar, 'Tutar', 0.01, 10000000));
  const yontem = YONTEMLER[g.yontem] ? g.yontem : 'nakit';
  const aciklama = metinOpsiyonel(g.aciklama, 300);
  let isId = g.is_id ? Number(g.is_id) : null;
  if (isId) {
    const is = c.db.prepare('SELECT id, musteri_id FROM is_emirleri WHERE id = ?').get(isId);
    if (!is || is.musteri_id !== musteriId) throw new HttpHata(400, 'İş emri bu müşteriye ait değil.');
  } else {
    isId = null;
  }
  const bugun = tarihYerel();
  let tarih = bugun;
  let soforId = g.sofor_id ? Number(g.sofor_id) : null;
  if (c.kullanici.rol === 'sofor') {
    soforId = c.kullanici.id;
    tarih = bugun;
  } else {
    const t = tarihAl(g.tarih, 'Tahsilat tarihi');
    if (t) tarih = t;
    if (soforId) {
      const s = c.db.prepare("SELECT id FROM kullanicilar WHERE id = ? AND rol = 'sofor'").get(soforId);
      if (!s) throw new HttpHata(400, 'Seçilen şoför bulunamadı.');
    }
  }
  const r = c.db.prepare(`INSERT INTO tahsilatlar (musteri_id, is_id, tutar, yontem, sofor_id, tarih, aciklama, olusturan_id, olusturma)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(musteriId, isId, tutar, yontem, soforId, tarih, aciklama, c.kullanici.id, zamanYerel());
  return { id: Number(r.lastInsertRowid), musteri_bakiye: musteriBakiyeHesapla(c.db, musteriId) };
});

// --- Tazminat (hasar ödemesi / borçtan düşme) ---
rota('POST', /^\/api\/tazminatlar$/, 'patron', (c) => {
  const g = c.govde;
  const musteriId = Number(g.musteri_id || 0);
  const musteri = c.db.prepare('SELECT id FROM musteriler WHERE id = ?').get(musteriId);
  if (!musteri) throw new HttpHata(400, 'Müşteri bulunamadı.');
  const tutar = paraYuvarla(sayiAl(g.tutar, 'Tutar', 0.01, 10000000));
  const odemeSekli = g.odeme_sekli === 'nakit' ? 'nakit' : 'borcdan';
  const aciklama = metinOpsiyonel(g.aciklama, 300);
  const isId = g.is_id ? Number(g.is_id) : null;
  if (isId) {
    const is = c.db.prepare('SELECT id, musteri_id FROM is_emirleri WHERE id = ?').get(isId);
    if (!is || is.musteri_id !== musteriId) throw new HttpHata(400, 'İş emri bu müşteriye ait değil.');
  }
  const tarih = tarihAl(g.tarih, 'Tarih') || tarihYerel();
  const soforId = g.sofor_id ? Number(g.sofor_id) : null;
  const r = c.db.prepare(`INSERT INTO tazminatlar (musteri_id, is_id, tutar, aciklama, odeme_sekli, sofor_id, tarih, olusturan_id, olusturma)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(musteriId, isId, tutar, aciklama, odemeSekli, soforId, tarih, c.kullanici.id, zamanYerel());
  return { id: Number(r.lastInsertRowid), musteri_bakiye: musteriBakiyeHesapla(c.db, musteriId) };
});

// --- Şoför kasası ---
rota('GET', /^\/api\/sofor-kasa$/, 'giris', (c) => {
  const tarih = tarihAl(c.url.searchParams.get('tarih') || tarihYerel(), 'Tarih');
  let soforler;
  if (c.kullanici.rol === 'sofor') {
    soforler = c.db.prepare('SELECT id, ad FROM kullanicilar WHERE id = ?').all(c.kullanici.id);
  } else {
    soforler = c.db.prepare("SELECT id, ad FROM kullanicilar WHERE rol = 'sofor' AND aktif = 1 ORDER BY ad").all();
  }
  return {
    tarih,
    soforler: soforler.map((s) => ({
      id: s.id,
      ad: s.ad,
      ...soforKasaHesapla(c.db, s.id, tarih),
      kayitlar: c.db.prepare(`
        SELECT t.id, t.tutar, t.yontem, t.aciklama, t.tarih, m.ad AS musteri_ad
        FROM tahsilatlar t JOIN musteriler m ON m.id = t.musteri_id
        WHERE t.sofor_id = ? AND t.tarih = ? ORDER BY t.id`).all(s.id, tarih),
      teslimler: c.db.prepare('SELECT id, tutar, aciklama, tarih FROM kasa_teslimleri WHERE sofor_id = ? AND tarih = ? ORDER BY id').all(s.id, tarih),
    })),
  };
});

rota('POST', /^\/api\/kasa-teslim$/, 'giris', (c) => {
  const g = c.govde;
  const tutar = paraYuvarla(sayiAl(g.tutar, 'Tutar', 0.01, 10000000));
  const aciklama = metinOpsiyonel(g.aciklama, 300);
  const bugun = tarihYerel();
  let soforId;
  let tarih;
  if (c.kullanici.rol === 'sofor') {
    soforId = c.kullanici.id;
    tarih = bugun;
  } else {
    soforId = Number(g.sofor_id || 0);
    const s = c.db.prepare("SELECT id FROM kullanicilar WHERE id = ? AND rol = 'sofor'").get(soforId);
    if (!s) throw new HttpHata(400, 'Şoför seçilmedi.');
    tarih = tarihAl(g.tarih, 'Tarih') || bugun;
  }
  c.db.prepare('INSERT INTO kasa_teslimleri (sofor_id, tutar, tarih, aciklama, olusturma) VALUES (?, ?, ?, ?, ?)')
    .run(soforId, tutar, tarih, aciklama, zamanYerel());
  return { tamam: true, kasa: soforKasaHesapla(c.db, soforId, tarih) };
});

// --- Aylık rapor (patron) ---
rota('GET', /^\/api\/rapor$/, 'patron', (c) => {
  const ayParam = c.url.searchParams.get('ay') || '';
  const ay = /^\d{4}-\d{2}$/.test(ayParam) ? ayParam : tarihYerel().slice(0, 7);
  const desen = `${ay}-%`;

  const yikama = c.db.prepare(`
    SELECT COUNT(*) AS adet, COALESCE(SUM(h.m2), 0) AS m2, COALESCE(SUM(y.yeniden), 0) AS yeniden
    FROM yikamalar y JOIN halilar h ON h.id = y.hali_id
    WHERE y.tarih LIKE ?`).get(desen);

  const teslim = c.db.prepare(`
    SELECT COUNT(*) AS adet, COALESCE(SUM(tutar), 0) AS tutar
    FROM halilar WHERE teslim_tarihi LIKE ?`).get(desen);

  const tahsilat = c.db.prepare(`
    SELECT COALESCE(SUM(tutar), 0) AS toplam,
      COALESCE(SUM(CASE WHEN yontem = 'nakit' THEN tutar ELSE 0 END), 0) AS nakit,
      COALESCE(SUM(CASE WHEN yontem = 'kart' THEN tutar ELSE 0 END), 0) AS kart,
      COALESCE(SUM(CASE WHEN yontem = 'havale' THEN tutar ELSE 0 END), 0) AS havale
    FROM tahsilatlar WHERE tarih LIKE ?`).get(desen);

  const tazminat = c.db.prepare('SELECT COALESCE(SUM(tutar), 0) AS toplam FROM tazminatlar WHERE tarih LIKE ?').get(desen);
  const isAdet = c.db.prepare('SELECT COUNT(*) AS adet FROM is_emirleri WHERE substr(olusturma, 1, 7) = ?').get(ay);

  const musteriler = c.db.prepare('SELECT id FROM musteriler').all();
  let alacak = 0;
  let borcluSayisi = 0;
  for (const m of musteriler) {
    const b = musteriBakiyeHesapla(c.db, m.id);
    if (b > 0) { alacak += b; borcluSayisi++; }
  }

  return {
    ay,
    yikanan_m2: paraYuvarla(yikama.m2),
    yikama_sayisi: yikama.adet,
    yeniden_yikama: yikama.yeniden,
    teslim_edilen_hali: teslim.adet,
    teslim_edilen_tutar: paraYuvarla(teslim.tutar),
    tahsilat: paraYuvarla(tahsilat.toplam),
    tahsilat_nakit: paraYuvarla(tahsilat.nakit),
    tahsilat_kart: paraYuvarla(tahsilat.kart),
    tahsilat_havale: paraYuvarla(tahsilat.havale),
    tazminat: paraYuvarla(tazminat.toplam),
    net_kazanc: paraYuvarla(teslim.tutar - tazminat.toplam),
    is_sayisi: isAdet.adet,
    disarida_alacak: paraYuvarla(alacak),
    borclu_sayisi: borcluSayisi,
  };
});

// --- Müşteri takip (herkese açık, yalnız fiş numarasıyla) ---
const takipSayac = new Map();
function takipHizSiniri(req) {
  const ip = req.socket.remoteAddress || 'bilinmiyor';
  const simdi = Date.now();
  let k = takipSayac.get(ip);
  if (!k || simdi - k.bas > 60000) { k = { bas: simdi, adet: 0 }; takipSayac.set(ip, k); }
  k.adet++;
  if (k.adet > 120) throw new HttpHata(429, 'Çok fazla sorgu yapıldı. Bir dakika sonra tekrar deneyin.');
}
setInterval(() => {
  const simdi = Date.now();
  for (const [ip, k] of takipSayac) if (simdi - k.bas > 120000) takipSayac.delete(ip);
}, 60000).unref();

function adMaskele(ad) {
  return String(ad || '').split(/\s+/).filter(Boolean)
    .map((p) => p[0].toLocaleUpperCase('tr-TR') + '***').join(' ');
}

rota('GET', /^\/api\/takip\/([A-Za-z0-9-]+)$/, 'herkes', (c) => {
  takipHizSiniri(c.req);
  const fis = String(c.parm[0] || '').trim().toUpperCase();
  const is = c.db.prepare(`
    SELECT i.id, i.fis_no, i.alim_tarihi, i.olusturma, i.odeme_turu, m.ad AS musteri_ad
    FROM is_emirleri i JOIN musteriler m ON m.id = i.musteri_id
    WHERE i.fis_no = ?`).get(fis);
  if (!is) throw new HttpHata(404, 'Bu fiş numarasına ait bir kayıt bulunamadı. Lütfen numarayı kontrol edin.');
  const halilar = c.db.prepare(`
    SELECT cins, en_cm, boy_cm, m2, durum, teslim_tarihi, yeniden_yikama
    FROM halilar WHERE is_id = ? ORDER BY id`).all(is.id);
  const teslimSayisi = halilar.filter((h) => h.durum === 'teslim_edildi').length;
  return {
    fis_no: is.fis_no,
    dukkan_adi: ayarOku(c.db, 'dukkan_adi') || 'Köpük Halı',
    dukkan_telefon: ayarOku(c.db, 'dukkan_telefon') || '',
    musteri: adMaskele(is.musteri_ad),
    alim_tarihi: is.alim_tarihi,
    olusturma: is.olusturma,
    toplam_hali: halilar.length,
    teslim_sayisi: teslimSayisi,
    tamamlandi: teslimSayisi === halilar.length,
    halilar: halilar.map((h) => ({
      cins_etiket: CINSLER[h.cins] || h.cins,
      en_cm: h.en_cm,
      boy_cm: h.boy_cm,
      m2: h.m2,
      durum: h.durum,
      durum_etiket: DURUMLAR[h.durum] || h.durum,
      teslim_tarihi: h.teslim_tarihi,
      yeniden_yikama: h.yeniden_yikama,
    })),
  };
});

// ---------- HTTP işleme ----------
const MIMELER = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function govdeOku(req) {
  return new Promise((coz, red) => {
    let veri = '';
    let boyut = 0;
    req.on('data', (parca) => {
      boyut += parca.length;
      if (boyut > 1_000_000) {
        red(new HttpHata(413, 'İstek çok büyük.'));
        req.destroy();
        return;
      }
      veri += parca;
    });
    req.on('end', () => {
      if (!veri.trim()) return coz({});
      try {
        const j = JSON.parse(veri);
        coz(j && typeof j === 'object' ? j : {});
      } catch {
        red(new HttpHata(400, 'İstek gövdesi okunamadı.'));
      }
    });
    req.on('error', () => red(new HttpHata(400, 'İstek okunamadı.')));
  });
}

function jsonYaz(res, kod, veri, basliklar = []) {
  const govde = JSON.stringify(veri);
  res.writeHead(kod, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...Object.fromEntries(basliklar),
  });
  res.end(govde);
}

async function apiIsle(db, req, res, url, yol) {
  const yontem = req.method.toUpperCase();
  let eslesme = null;
  for (const r of rotalar) {
    if (r.yontem !== yontem) continue;
    const m = r.desen.exec(yol);
    if (m) { eslesme = { r, parm: m.slice(1) }; break; }
  }
  if (!eslesme) return jsonYaz(res, 404, { hata: 'İşlem bulunamadı.' });

  const { r, parm } = eslesme;
  try {
    const kullanici = oturumKullanici(db, req);
    if (r.yetki === 'giris' && !kullanici) throw new HttpHata(401, 'Önce giriş yapın.');
    if (r.yetki === 'patron' && (!kullanici || kullanici.rol !== 'patron')) {
      throw new HttpHata(kullanici ? 403 : 401, kullanici ? 'Bu sayfayı yalnız dükkân sahibi görebilir.' : 'Önce giriş yapın.');
    }
    const govde = (yontem === 'POST' || yontem === 'PUT') ? await govdeOku(req) : {};
    const basliklar = [];
    const ctx = { db, req, res, url, kullanici, govde, parm, basliklar };
    const sonuc = await r.isleyici(ctx);
    jsonYaz(res, 200, sonuc ?? { tamam: true }, basliklar);
  } catch (e) {
    if (e instanceof HttpHata) {
      jsonYaz(res, e.kod, { hata: e.message });
    } else {
      console.error('Sunucu hatası:', e);
      jsonYaz(res, 500, { hata: 'Beklenmeyen bir hata oluştu.' });
    }
  }
}

function statikSun(req, res, yol) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Yalnız GET desteklenir.');
  }
  let dosya;
  if (yol === '/' || yol === '/index.html') dosya = 'index.html';
  else if (yol === '/takip' || yol === '/takip/') dosya = 'takip.html';
  else dosya = yol.replace(/^\/+/, '');

  const tam = path.normalize(path.join(PUBLIC_DIZIN, dosya));
  if (!tam.startsWith(PUBLIC_DIZIN + path.sep) && tam !== path.join(PUBLIC_DIZIN, 'index.html') && tam !== path.join(PUBLIC_DIZIN, 'takip.html')) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Erişim yok.');
  }
  fs.stat(tam, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Sayfa bulunamadı.');
    }
    const mime = MIMELER[path.extname(tam).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': mime,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(tam).pipe(res);
  });
}

export function sunucuOlustur({ dbYolu = process.env.HALI_DB || path.join(__dirname, 'data', 'hali.db') } = {}) {
  const db = dbAc(dbYolu);
  const sunucu = http.createServer((req, res) => {
    let url;
    try {
      url = new URL(req.url, 'http://yerel');
    } catch {
      res.writeHead(400); return res.end();
    }
    let yol;
    try {
      yol = decodeURIComponent(url.pathname);
    } catch {
      res.writeHead(400); return res.end();
    }
    if (yol.startsWith('/api/')) {
      apiIsle(db, req, res, url, yol).catch((e) => {
        console.error('API dışı hata:', e);
        if (!res.headersSent) jsonYaz(res, 500, { hata: 'Beklenmeyen bir hata oluştu.' });
      });
      return;
    }
    statikSun(req, res, yol);
  });
  return { sunucu, db };
}

// Doğrudan çalıştırıldıysa dinle
const buDosya = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === buDosya) {
  const port = Number(process.env.PORT) || 3000;
  const { sunucu, db } = sunucuOlustur();
  sunucu.listen(port, '0.0.0.0', () => {
    console.log('Köpük Halı programı açıldı.');
    console.log(`  Bu bilgisayarda:  http://localhost:${port}`);
    const adresler = [];
    for (const list of Object.values(os.networkInterfaces())) {
      for (const a of list || []) {
        if (a.family === 'IPv4' && !a.internal) adresler.push(`http://${a.address}:${port}`);
      }
    }
    if (adresler.length) {
      console.log('  Aynı ağdaki telefon/tablet:');
      for (const a of adresler) console.log(`    ${a}  (müşteri takip sayfası: ${a}/takip)`);
    }
  });
  const kapat = () => { try { db.close(); } catch {} process.exit(0); };
  process.on('SIGINT', kapat);
  process.on('SIGTERM', kapat);
}
