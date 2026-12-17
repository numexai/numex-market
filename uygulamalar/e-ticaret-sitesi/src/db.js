// MIRA Studio — SQLite veri katmanı (Node 24 yerleşik node:sqlite, sıfır bağımlılık).
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { URUNLER } from './data.js';

export function veritabaniAc(dosyaYolu) {
  if (dosyaYolu !== ':memory:') mkdirSync(dirname(dosyaYolu), { recursive: true });
  const db = new DatabaseSync(dosyaYolu);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  semaKur(db);
  tohumla(db);
  return db;
}

function semaKur(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      ad TEXT NOT NULL,
      koleksiyon TEXT NOT NULL,
      alt_baslik TEXT NOT NULL,
      aciklama TEXT NOT NULL,
      fiyat INTEGER NOT NULL,
      vitrin INTEGER NOT NULL DEFAULT 0,
      yeni INTEGER NOT NULL DEFAULT 0,
      sira INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS variants (
      id INTEGER PRIMARY KEY,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      kod TEXT NOT NULL UNIQUE,
      etiket TEXT NOT NULL,
      renk TEXT NOT NULL,
      fiyat INTEGER NOT NULL,
      stok INTEGER NOT NULL DEFAULT 0,
      sira INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS carts (
      id TEXT PRIMARY KEY,
      olusturma TEXT NOT NULL,
      guncelleme TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS cart_items (
      cart_id TEXT NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
      variant_id INTEGER NOT NULL REFERENCES variants(id) ON DELETE CASCADE,
      adet INTEGER NOT NULL CHECK(adet BETWEEN 1 AND 10),
      eklenme TEXT NOT NULL,
      PRIMARY KEY (cart_id, variant_id)
    );
    CREATE TABLE IF NOT EXISTS favorites (
      cart_id TEXT NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      eklenme TEXT NOT NULL,
      PRIMARY KEY (cart_id, product_id)
    );
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kod TEXT NOT NULL UNIQUE,
      token TEXT NOT NULL,
      olusturma TEXT NOT NULL,
      durum TEXT NOT NULL DEFAULT 'yeni',
      odeme_durumu TEXT NOT NULL,
      odeme_saglayici TEXT NOT NULL,
      odeme_ref TEXT,
      ad_soyad TEXT NOT NULL,
      eposta TEXT NOT NULL,
      telefon TEXT NOT NULL,
      adres TEXT NOT NULL,
      ilce TEXT NOT NULL,
      sehir TEXT NOT NULL,
      posta_kodu TEXT NOT NULL,
      teslimat TEXT NOT NULL,
      teslimat_ucreti INTEGER NOT NULL,
      ara_toplam INTEGER NOT NULL,
      toplam INTEGER NOT NULL,
      musteri_notu TEXT
    );
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_slug TEXT NOT NULL,
      urun_ad TEXT NOT NULL,
      varyant_etiket TEXT NOT NULL,
      varyant_kod TEXT NOT NULL,
      birim_fiyat INTEGER NOT NULL,
      adet INTEGER NOT NULL,
      gorsel TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS order_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      zaman TEXT NOT NULL,
      durum TEXT NOT NULL,
      not_metni TEXT
    );
    CREATE TABLE IF NOT EXISTS subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      eposta TEXT NOT NULL UNIQUE,
      olusturma TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_sessions (
      token TEXT PRIMARY KEY,
      olusturma TEXT NOT NULL,
      bitis INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_variants_product ON variants(product_id);
    CREATE INDEX IF NOT EXISTS idx_orders_kod ON orders(kod);
  `);
}

function tohumla(db) {
  const mevcut = db.prepare('SELECT COUNT(*) AS n FROM products').get().n;
  if (mevcut > 0) return;
  const urunEkle = db.prepare(
    'INSERT INTO products (slug, ad, koleksiyon, alt_baslik, aciklama, fiyat, vitrin, yeni, sira) VALUES (?,?,?,?,?,?,?,?,?)'
  );
  const varyantEkle = db.prepare(
    'INSERT INTO variants (product_id, kod, etiket, renk, fiyat, stok, sira) VALUES (?,?,?,?,?,?,?)'
  );
  db.exec('BEGIN');
  try {
    URUNLER.forEach((u, i) => {
      urunEkle.run(u.slug, u.ad, u.koleksiyon, u.altBaslik, u.aciklama, u.fiyat, u.vitrin, u.yeni, i);
      const pid = db.prepare('SELECT id FROM products WHERE slug = ?').get(u.slug).id;
      u.varyantlar.forEach((v, j) => varyantEkle.run(pid, v.kod, v.etiket, v.renk, v.fiyat, v.stok, j));
    });
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

// ---- Sorgu yardımcıları ----

export function katalogListele(db) {
  const urunler = db.prepare('SELECT * FROM products ORDER BY sira').all();
  const varyantlar = db.prepare('SELECT * FROM variants ORDER BY product_id, sira').all();
  const harita = new Map();
  for (const v of varyantlar) {
    if (!harita.has(v.product_id)) harita.set(v.product_id, []);
    harita.get(v.product_id).push(mapVaryant(v));
  }
  return urunler.map((p) => mapUrun(p, harita.get(p.id) || []));
}

function mapVaryant(v) {
  return { id: v.id, productId: v.product_id, kod: v.kod, etiket: v.etiket, renk: v.renk, fiyat: v.fiyat, stok: v.stok };
}

function mapUrun(p, varyantlar) {
  const toplamStok = varyantlar.reduce((t, v) => t + v.stok, 0);
  const enDusuk = varyantlar.length ? Math.min(...varyantlar.map((v) => v.fiyat)) : p.fiyat;
  return {
    id: p.id,
    slug: p.slug,
    ad: p.ad,
    koleksiyon: p.koleksiyon,
    altBaslik: p.alt_baslik,
    aciklama: p.aciklama,
    fiyat: enDusuk,
    listeFiyat: p.fiyat,
    vitrin: !!p.vitrin,
    yeni: !!p.yeni,
    stokta: toplamStok > 0,
    toplamStok,
    varyantlar,
  };
}

export function urunGetir(db, slug) {
  const p = db.prepare('SELECT * FROM products WHERE slug = ?').get(slug);
  if (!p) return null;
  const varyantlar = db.prepare('SELECT * FROM variants WHERE product_id = ? ORDER BY sira').all(p.id).map(mapVaryant);
  return mapUrun(p, varyantlar);
}

export function varyantGetir(db, varyantId) {
  const v = db.prepare('SELECT * FROM variants WHERE id = ?').get(varyantId);
  return v ? mapVaryant(v) : null;
}

export function varyantKodlaGetir(db, kod) {
  const v = db.prepare('SELECT * FROM variants WHERE kod = ?').get(kod);
  return v ? mapVaryant(v) : null;
}

export function sepetAl(db, cartId, simdi) {
  db.prepare('INSERT OR IGNORE INTO carts (id, olusturma, guncelleme) VALUES (?,?,?)').run(cartId, simdi, simdi);
  const satirlar = db
    .prepare(
      `SELECT ci.variant_id, ci.adet, v.kod, v.etiket, v.renk, v.fiyat, v.stok,
              p.slug, p.ad, p.koleksiyon
       FROM cart_items ci
       JOIN variants v ON v.id = ci.variant_id
       JOIN products p ON p.id = v.product_id
       WHERE ci.cart_id = ?
       ORDER BY ci.eklenme`
    )
    .all(cartId);
  const kalemler = satirlar.map((s) => ({
    variantId: s.variant_id,
    adet: s.adet,
    kod: s.kod,
    etiket: s.etiket,
    renk: s.renk,
    fiyat: s.fiyat,
    stok: s.stok,
    slug: s.slug,
    ad: s.ad,
    koleksiyon: s.koleksiyon,
    gorsel: `/img/atolye/${s.slug}-1.jpg`,
    satirToplam: s.fiyat * s.adet,
  }));
  const araToplam = kalemler.reduce((t, k) => t + k.satirToplam, 0);
  const adetToplam = kalemler.reduce((t, k) => t + k.adet, 0);
  return { kalemler, araToplam, adetToplam };
}

export function sepeteEkle(db, cartId, variantId, adet, simdi) {
  const v = varyantGetir(db, variantId);
  if (!v) return { hata: 'Varyant bulunamadı.' };
  if (v.stok <= 0) return { hata: 'Bu varyant şu an tükendi.' };
  sepetAl(db, cartId, simdi);
  const mevcut = db.prepare('SELECT adet FROM cart_items WHERE cart_id = ? AND variant_id = ?').get(cartId, variantId);
  const yeniAdet = Math.min(10, (mevcut ? mevcut.adet : 0) + adet);
  if (yeniAdet > v.stok) return { hata: `Stokta yalnızca ${v.stok} adet var.` };
  if (mevcut) {
    db.prepare('UPDATE cart_items SET adet = ? WHERE cart_id = ? AND variant_id = ?').run(yeniAdet, cartId, variantId);
  } else {
    db.prepare('INSERT INTO cart_items (cart_id, variant_id, adet, eklenme) VALUES (?,?,?,?)').run(cartId, variantId, yeniAdet, simdi);
  }
  db.prepare('UPDATE carts SET guncelleme = ? WHERE id = ?').run(simdi, cartId);
  return { tamam: true, adet: yeniAdet };
}

export function sepetAdetGuncelle(db, cartId, variantId, adet, simdi) {
  if (adet <= 0) {
    db.prepare('DELETE FROM cart_items WHERE cart_id = ? AND variant_id = ?').run(cartId, variantId);
    db.prepare('UPDATE carts SET guncelleme = ? WHERE id = ?').run(simdi, cartId);
    return { tamam: true };
  }
  const v = varyantGetir(db, variantId);
  if (!v) return { hata: 'Varyant bulunamadı.' };
  if (adet > v.stok) return { hata: `Stokta yalnızca ${v.stok} adet var.` };
  if (adet > 10) return { hata: 'Tek siparişte en fazla 10 adet.' };
  db.prepare('UPDATE cart_items SET adet = ? WHERE cart_id = ? AND variant_id = ?').run(adet, cartId, variantId);
  db.prepare('UPDATE carts SET guncelleme = ? WHERE id = ?').run(simdi, cartId);
  return { tamam: true };
}

export function sepetTemizle(db, cartId) {
  db.prepare('DELETE FROM cart_items WHERE cart_id = ?').run(cartId);
}

export function favorilerAl(db, cartId) {
  return db
    .prepare('SELECT p.slug FROM favorites f JOIN products p ON p.id = f.product_id WHERE f.cart_id = ? ORDER BY f.eklenme DESC')
    .all(cartId)
    .map((r) => r.slug);
}

export function favoriDegistir(db, cartId, productId, simdi) {
  sepetAl(db, cartId, simdi);
  const varMi = db.prepare('SELECT 1 FROM favorites WHERE cart_id = ? AND product_id = ?').get(cartId, productId);
  if (varMi) {
    db.prepare('DELETE FROM favorites WHERE cart_id = ? AND product_id = ?').run(cartId, productId);
    return { favori: false };
  }
  db.prepare('INSERT INTO favorites (cart_id, product_id, eklenme) VALUES (?,?,?)').run(cartId, productId, simdi);
  return { favori: true };
}

export function stokDus(db, variantId, adet) {
  const r = db.prepare('UPDATE variants SET stok = stok - ? WHERE id = ? AND stok >= ?').run(adet, variantId, adet);
  return r.changes === 1;
}

export function siparisOlustur(db, siparis) {
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const k of siparis.kalemler) {
      const v = varyantGetir(db, k.variant_id);
      if (!v || v.stok < k.adet) throw new Error(`STOK:${k.urun_ad}`);
      if (v.fiyat !== k.birim_fiyat) throw new Error(`FIYAT:${k.urun_ad}`);
    }
    const sonuc = db
      .prepare(
        `INSERT INTO orders (kod, token, olusturma, durum, odeme_durumu, odeme_saglayici, odeme_ref,
           ad_soyad, eposta, telefon, adres, ilce, sehir, posta_kodu, teslimat, teslimat_ucreti,
           ara_toplam, toplam, musteri_notu)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
      )
      .run(
        siparis.kod,
        siparis.token,
        siparis.olusturma,
        'yeni',
        siparis.odeme_durumu,
        siparis.odeme_saglayici,
        siparis.odeme_ref,
        siparis.ad_soyad,
        siparis.eposta,
        siparis.telefon,
        siparis.adres,
        siparis.ilce,
        siparis.sehir,
        siparis.posta_kodu,
        siparis.teslimat,
        siparis.teslimat_ucreti,
        siparis.ara_toplam,
        siparis.toplam,
        siparis.musteri_notu
      );
    const orderId = Number(sonuc.lastInsertRowid);
    const kalemEkle = db.prepare(
      `INSERT INTO order_items (order_id, product_slug, urun_ad, varyant_etiket, varyant_kod, birim_fiyat, adet, gorsel)
       VALUES (?,?,?,?,?,?,?,?)`
    );
    for (const k of siparis.kalemler) {
      kalemEkle.run(orderId, k.product_slug, k.urun_ad, k.varyant_etiket, k.varyant_kod, k.birim_fiyat, k.adet, k.gorsel);
      const ok = stokDus(db, k.variant_id, k.adet);
      if (!ok) throw new Error(`STOK:${k.urun_ad}`);
    }
    db.prepare('INSERT INTO order_events (order_id, zaman, durum, not_metni) VALUES (?,?,?,?)').run(
      orderId,
      siparis.olusturma,
      'olusturuldu',
      siparis.odeme_durumu === 'odendi_test' ? 'Test ödeme akışı ile onaylandı' : 'Ödeme bekleniyor'
    );
    db.exec('COMMIT');
    return orderId;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

export function siparisGetir(db, kod, token) {
  const o = db.prepare('SELECT * FROM orders WHERE kod = ?').get(kod);
  if (!o) return null;
  if (token !== undefined && o.token !== token) return null;
  const kalemler = db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id').all(o.id);
  const olaylar = db.prepare('SELECT * FROM order_events WHERE order_id = ? ORDER BY id').all(o.id);
  return { ...o, kalemler, olaylar };
}

export function siparisDurumGuncelle(db, orderId, durum, notMetni, zaman) {
  db.exec('BEGIN');
  try {
    db.prepare('UPDATE orders SET durum = ? WHERE id = ?').run(durum, orderId);
    db.prepare('INSERT INTO order_events (order_id, zaman, durum, not_metni) VALUES (?,?,?,?)').run(orderId, zaman, durum, notMetni || null);
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

export function tumSiparisler(db) {
  return db.prepare('SELECT * FROM orders ORDER BY id DESC').all();
}

export function siparisOzetIstatistik(db) {
  const r = db
    .prepare(
      `SELECT COUNT(*) AS adet,
              COALESCE(SUM(CASE WHEN durum != 'iptal' THEN toplam ELSE 0 END), 0) AS ciro,
              COALESCE(SUM(CASE WHEN durum IN ('yeni','hazirlaniyor') THEN 1 ELSE 0 END), 0) AS bekleyen
       FROM orders`
    )
    .get();
  return { adet: r.adet, ciro: r.ciro, bekleyen: r.bekleyen };
}

// ---- Yönetici oturumları ----
export function yoneticiOturumAc(db, token, bitisMs) {
  db.prepare('INSERT INTO admin_sessions (token, olusturma, bitis) VALUES (?,?,?)').run(token, new Date().toISOString(), bitisMs);
}
export function yoneticiOturumGecerli(db, token) {
  if (!token) return false;
  const r = db.prepare('SELECT bitis FROM admin_sessions WHERE token = ?').get(token);
  if (!r) return false;
  if (r.bitis < Date.now()) {
    db.prepare('DELETE FROM admin_sessions WHERE token = ?').run(token);
    return false;
  }
  return true;
}
export function yoneticiOturumKapat(db, token) {
  db.prepare('DELETE FROM admin_sessions WHERE token = ?').run(token);
}
