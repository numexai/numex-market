'use strict';

// Yerel önbellek: node:sqlite (dış paket yok).
// Her gün için ya 'veri' (kurlar JSON) ya da 'yok' (neden: hafta sonu / resmi tatil) saklanır.
// Ağ hatası saklanmaz; böylece internet dönünce o gün yeniden denenir.

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const VARSAYILAN_YOL = path.join(__dirname, '..', '.kur-onbellek', 'kurlar.sqlite');

class Onbellek {
  constructor(dosyaYolu = VARSAYILAN_YOL) {
    this.yol = dosyaYolu;
    if (dosyaYolu !== ':memory:') {
      fs.mkdirSync(path.dirname(dosyaYolu), { recursive: true });
    }
    this.db = new DatabaseSync(dosyaYolu);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS gunluk (
        tarih     TEXT PRIMARY KEY,
        durum     TEXT NOT NULL,
        neden     TEXT,
        kurlar    TEXT,
        xml_tarih TEXT,
        cekilme   TEXT NOT NULL
      )
    `);
    this.alStmt = this.db.prepare('SELECT * FROM gunluk WHERE tarih = ?');
    this.kaydetStmt = this.db.prepare(`
      INSERT INTO gunluk (tarih, durum, neden, kurlar, xml_tarih, cekilme)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(tarih) DO UPDATE SET
        durum = excluded.durum,
        neden = excluded.neden,
        kurlar = excluded.kurlar,
        xml_tarih = excluded.xml_tarih,
        cekilme = excluded.cekilme
    `);
    this.sonStmt = this.db.prepare(
      "SELECT * FROM gunluk WHERE durum = 'veri' AND tarih <= ? ORDER BY tarih DESC LIMIT 1"
    );
  }

  _satirdan(r) {
    if (!r) return null;
    let kurlar = null;
    if (r.kurlar) {
      try {
        kurlar = JSON.parse(r.kurlar);
      } catch {
        return null;
      }
    }
    return {
      tarih: r.tarih,
      durum: r.durum,
      neden: r.neden || null,
      kurlar,
      xmlTarih: r.xml_tarih || null,
      cekilme: r.cekilme,
    };
  }

  al(tarih) {
    return this._satirdan(this.alStmt.get(tarih));
  }

  kaydet(tarih, veri) {
    this.kaydetStmt.run(
      tarih,
      veri.durum,
      veri.neden ?? null,
      veri.kurlar ? JSON.stringify(veri.kurlar) : null,
      veri.xmlTarih ?? null,
      new Date().toISOString()
    );
  }

  /** bugun ve öncesindeki en son veri kaydı (çevrimdışı yedeği). */
  sonVeri(bugun) {
    return this._satirdan(this.sonStmt.get(bugun));
  }

  kapat() {
    this.db.close();
  }
}

module.exports = { Onbellek, VARSAYILAN_YOL };
