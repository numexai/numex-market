'use strict';

const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');
const crypto = require('crypto');

const VERI_KLASORU = process.env.VERI_KLASORU || path.join(__dirname, 'veri');
fs.mkdirSync(VERI_KLASORU, { recursive: true });

const DB_YOLU = path.join(VERI_KLASORU, 'aidat.db');
const db = new Database(DB_YOLU);

// Dayanıklılık: WAL modu + tam senkronizasyon, ani elektrik kesintisinde veri bozulmasın.
db.pragma('journal_mode = WAL');
db.pragma('synchronous = FULL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS daireler (
  id         INTEGER PRIMARY KEY,
  no         TEXT NOT NULL UNIQUE,
  sakin      TEXT NOT NULL DEFAULT '',
  sifre_hash TEXT NOT NULL,
  olusturma  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS odemeler (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  daire_id  INTEGER NOT NULL REFERENCES daireler(id) ON DELETE CASCADE,
  yil       INTEGER NOT NULL,
  ay        INTEGER NOT NULL CHECK (ay BETWEEN 1 AND 12),
  tutar     REAL NOT NULL DEFAULT 750,
  tarih     TEXT NOT NULL DEFAULT (datetime('now')),
  not_      TEXT NOT NULL DEFAULT '',
  UNIQUE (daire_id, yil, ay)
);

CREATE TABLE IF NOT EXISTS giderler (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  yil      INTEGER NOT NULL,
  ay       INTEGER NOT NULL CHECK (ay BETWEEN 1 AND 12),
  kategori TEXT NOT NULL,
  aciklama TEXT NOT NULL DEFAULT '',
  tutar    REAL NOT NULL,
  tarih    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ayarlar (
  anahtar TEXT PRIMARY KEY,
  deger   TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_odemeler_yil ON odemeler(yil);
CREATE INDEX IF NOT EXISTS idx_giderler_yil ON giderler(yil);
`);

/** Şifreyi scrypt ile saklar: "tuz:hash" biçiminde. */
function sifreHashle(sifre) {
  const tuz = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(sifre), tuz, 64).toString('hex');
  return `${tuz}:${hash}`;
}

function sifreDogrula(sifre, kayit) {
  if (!kayit || !kayit.includes(':')) return false;
  const [tuz, hash] = kayit.split(':');
  const dene = crypto.scryptSync(String(sifre), tuz, 64);
  const beklenen = Buffer.from(hash, 'hex');
  if (dene.length !== beklenen.length) return false;
  return crypto.timingSafeEqual(dene, beklenen);
}

function ayarAl(anahtar, varsayilan = null) {
  const satir = db.prepare('SELECT deger FROM ayarlar WHERE anahtar = ?').get(anahtar);
  return satir ? satir.deger : varsayilan;
}

function ayarYaz(anahtar, deger) {
  db.prepare(
    'INSERT INTO ayarlar (anahtar, deger) VALUES (?, ?) ON CONFLICT(anahtar) DO UPDATE SET deger = excluded.deger'
  ).run(anahtar, String(deger));
}

/** İlk açılışta 24 daireyi ve yönetici şifresini oluşturur. */
function ilkKurulum() {
  const daireSayisi = db.prepare('SELECT COUNT(*) AS n FROM daireler').get().n;
  if (daireSayisi === 0) {
    const varsayilanSifre = process.env.DAIRE_SIFRE || 'daire123';
    const ekle = db.prepare('INSERT INTO daireler (no, sakin, sifre_hash) VALUES (?, ?, ?)');
    const islem = db.transaction(() => {
      for (let i = 1; i <= 24; i++) {
        ekle.run(String(i), '', sifreHashle(varsayilanSifre));
      }
    });
    islem();
    console.log('[db] 24 daire oluşturuldu. Varsayılan daire şifresi:', varsayilanSifre);
  }

  if (!ayarAl('yonetici_sifre')) {
    const sifre = process.env.YONETICI_SIFRE || 'yonetici123';
    ayarYaz('yonetici_sifre', sifreHashle(sifre));
    console.log('[db] Yönetici şifresi ayarlandı:', sifre, '(İLK İŞ: panelden değiştir)');
  }

  if (!ayarAl('aylik_aidat')) ayarYaz('aylik_aidat', '750');
  if (!ayarAl('gecikme_orani')) ayarYaz('gecikme_orani', '0.05');
}

ilkKurulum();

module.exports = { db, sifreHashle, sifreDogrula, ayarAl, ayarYaz, DB_YOLU, VERI_KLASORU };
