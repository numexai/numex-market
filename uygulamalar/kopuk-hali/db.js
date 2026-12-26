// Köpük Halı — veritabanı şeması ve ortak sabitler
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export const CINSLER = {
  makine: 'Makine halısı',
  yun: 'Yün halı',
  shaggy: 'Shaggy',
  ipek: 'İpek halı',
};

export const DURUMLAR = {
  alim_bekliyor: 'Alım bekliyor',
  yikamada: 'Yıkanıyor',
  kurutmada: 'Kuruyor',
  paketlendi: 'Paketlendi',
  teslim_edildi: 'Teslim edildi',
};

export const DURUM_SIRASI = ['alim_bekliyor', 'yikamada', 'kurutmada', 'paketlendi', 'teslim_edildi'];

export const ODEME_TURLERI = {
  alimda: 'Alımda öder',
  teslimde: 'Teslimde öder',
  ay_sonu: 'Ay başında öder',
};

export const YONTEMLER = {
  nakit: 'Nakit',
  kart: 'Kart',
  havale: 'Havale/EFT',
};

export const VARSAYILAN_FIYATLAR = {
  makine: 60,
  yun: 90,
  shaggy: 75,
  ipek: 200,
};

// Yerel saatle 'YYYY-MM-DD'
export function tarihYerel(d = new Date()) {
  const y = d.getFullYear();
  const a = String(d.getMonth() + 1).padStart(2, '0');
  const g = String(d.getDate()).padStart(2, '0');
  return `${y}-${a}-${g}`;
}

// Yerel saatle 'YYYY-MM-DD HH:mm:ss'
export function zamanYerel(d = new Date()) {
  const sa = String(d.getHours()).padStart(2, '0');
  const dk = String(d.getMinutes()).padStart(2, '0');
  const sn = String(d.getSeconds()).padStart(2, '0');
  return `${tarihYerel(d)} ${sa}:${dk}:${sn}`;
}

export function dbAc(dbYolu) {
  const tamYol = path.resolve(dbYolu);
  fs.mkdirSync(path.dirname(tamYol), { recursive: true });
  const db = new DatabaseSync(tamYol);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  semaKur(db);
  return db;
}

export function semaKur(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS ayarlar (
      anahtar TEXT PRIMARY KEY,
      deger TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS kullanicilar (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ad TEXT NOT NULL,
      kullanici_adi TEXT NOT NULL UNIQUE COLLATE NOCASE,
      sifre_hash TEXT NOT NULL,
      rol TEXT NOT NULL CHECK (rol IN ('patron', 'sofor')),
      aktif INTEGER NOT NULL DEFAULT 1,
      olusturma TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS oturumlar (
      token TEXT PRIMARY KEY,
      kullanici_id INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
      olusturma TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS musteriler (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ad TEXT NOT NULL,
      telefon TEXT NOT NULL DEFAULT '',
      adres TEXT NOT NULL DEFAULT '',
      notlar TEXT NOT NULL DEFAULT '',
      olusturma TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS is_emirleri (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fis_no TEXT NOT NULL UNIQUE,
      musteri_id INTEGER NOT NULL REFERENCES musteriler(id),
      alim_tarihi TEXT NOT NULL DEFAULT '',
      odeme_turu TEXT NOT NULL DEFAULT 'teslimde' CHECK (odeme_turu IN ('alimda', 'teslimde', 'ay_sonu')),
      notlar TEXT NOT NULL DEFAULT '',
      olusturma TEXT NOT NULL
    );

    -- Fiyat (fiyat_m2) ve tutar, halı kaydedilirken kopyalanır; sonra fiyat değişse de eski iş etkilenmez.
    CREATE TABLE IF NOT EXISTS halilar (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      is_id INTEGER NOT NULL REFERENCES is_emirleri(id) ON DELETE CASCADE,
      cins TEXT NOT NULL CHECK (cins IN ('makine', 'yun', 'shaggy', 'ipek')),
      en_cm INTEGER NOT NULL CHECK (en_cm > 0),
      boy_cm INTEGER NOT NULL CHECK (boy_cm > 0),
      m2 REAL NOT NULL,
      fiyat_m2 REAL NOT NULL,
      tutar REAL NOT NULL,
      durum TEXT NOT NULL DEFAULT 'alim_bekliyor'
        CHECK (durum IN ('alim_bekliyor', 'yikamada', 'kurutmada', 'paketlendi', 'teslim_edildi')),
      durum_tarihi TEXT NOT NULL,
      teslim_tarihi TEXT NOT NULL DEFAULT '',
      teslim_eden_id INTEGER REFERENCES kullanicilar(id),
      yeniden_yikama INTEGER NOT NULL DEFAULT 0,
      notlar TEXT NOT NULL DEFAULT '',
      olusturma TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_halilar_is ON halilar(is_id);
    CREATE INDEX IF NOT EXISTS idx_halilar_durum ON halilar(durum);

    CREATE TABLE IF NOT EXISTS yikamalar (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hali_id INTEGER NOT NULL REFERENCES halilar(id) ON DELETE CASCADE,
      tarih TEXT NOT NULL,
      yeniden INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_yikamalar_tarih ON yikamalar(tarih);

    CREATE TABLE IF NOT EXISTS gorevler (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tarih TEXT NOT NULL,
      sofor_id INTEGER REFERENCES kullanicilar(id),
      tur TEXT NOT NULL CHECK (tur IN ('alim', 'teslim')),
      is_id INTEGER NOT NULL REFERENCES is_emirleri(id) ON DELETE CASCADE,
      durum TEXT NOT NULL DEFAULT 'bekliyor' CHECK (durum IN ('bekliyor', 'tamam', 'iptal')),
      tamam_tarihi TEXT NOT NULL DEFAULT '',
      notlar TEXT NOT NULL DEFAULT '',
      olusturma TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_gorevler_tarih ON gorevler(tarih);

    CREATE TABLE IF NOT EXISTS gorev_halilar (
      gorev_id INTEGER NOT NULL REFERENCES gorevler(id) ON DELETE CASCADE,
      hali_id INTEGER NOT NULL REFERENCES halilar(id) ON DELETE CASCADE,
      PRIMARY KEY (gorev_id, hali_id)
    );

    CREATE TABLE IF NOT EXISTS tahsilatlar (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      musteri_id INTEGER NOT NULL REFERENCES musteriler(id),
      is_id INTEGER REFERENCES is_emirleri(id) ON DELETE SET NULL,
      tutar REAL NOT NULL CHECK (tutar > 0),
      yontem TEXT NOT NULL DEFAULT 'nakit' CHECK (yontem IN ('nakit', 'kart', 'havale')),
      sofor_id INTEGER REFERENCES kullanicilar(id),
      tarih TEXT NOT NULL,
      aciklama TEXT NOT NULL DEFAULT '',
      olusturan_id INTEGER REFERENCES kullanicilar(id),
      olusturma TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_tahsilatlar_tarih ON tahsilatlar(tarih);

    CREATE TABLE IF NOT EXISTS tazminatlar (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      musteri_id INTEGER NOT NULL REFERENCES musteriler(id),
      is_id INTEGER REFERENCES is_emirleri(id) ON DELETE SET NULL,
      tutar REAL NOT NULL CHECK (tutar > 0),
      aciklama TEXT NOT NULL DEFAULT '',
      odeme_sekli TEXT NOT NULL DEFAULT 'borcdan' CHECK (odeme_sekli IN ('nakit', 'borcdan')),
      sofor_id INTEGER REFERENCES kullanicilar(id),
      tarih TEXT NOT NULL,
      olusturan_id INTEGER REFERENCES kullanicilar(id),
      olusturma TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_tazminatlar_tarih ON tazminatlar(tarih);

    CREATE TABLE IF NOT EXISTS kasa_teslimleri (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sofor_id INTEGER NOT NULL REFERENCES kullanicilar(id),
      tutar REAL NOT NULL CHECK (tutar > 0),
      tarih TEXT NOT NULL,
      aciklama TEXT NOT NULL DEFAULT '',
      olusturma TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_kasa_teslim_tarih ON kasa_teslimleri(tarih);
  `);

  // Varsayılan ayarlar (yalnız yoksa eklenir)
  const ekle = db.prepare('INSERT OR IGNORE INTO ayarlar (anahtar, deger) VALUES (?, ?)');
  ekle.run('fiyatlar', JSON.stringify(VARSAYILAN_FIYATLAR));
  ekle.run('dukkan_adi', 'Köpük Halı');
  ekle.run('dukkan_telefon', '');
  ekle.run('dukkan_adres', '');
}

export function ayarOku(db, anahtar) {
  const satir = db.prepare('SELECT deger FROM ayarlar WHERE anahtar = ?').get(anahtar);
  return satir ? satir.deger : null;
}

export function ayarYaz(db, anahtar, deger) {
  db.prepare('INSERT INTO ayarlar (anahtar, deger) VALUES (?, ?) ON CONFLICT(anahtar) DO UPDATE SET deger = excluded.deger')
    .run(anahtar, String(deger));
}

export function fiyatlariAl(db) {
  const ham = ayarOku(db, 'fiyatlar');
  try {
    const f = JSON.parse(ham || '{}');
    return { ...VARSAYILAN_FIYATLAR, ...f };
  } catch {
    return { ...VARSAYILAN_FIYATLAR };
  }
}

export function paraYuvarla(deger) {
  return Math.round((Number(deger) + Number.EPSILON) * 100) / 100;
}

// Metrekare: cm x cm / 10000, 2 haneye yuvarlanır
export function m2Hesapla(en_cm, boy_cm) {
  return Math.round((en_cm * boy_cm / 10000) * 100) / 100;
}
