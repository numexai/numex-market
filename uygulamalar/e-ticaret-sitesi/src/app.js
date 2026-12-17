// MIRA Studio — uygulama yönlendiricisi (saf Node http, bağımlılık yok).
import { readFile, stat } from 'node:fs/promises';
import { join, normalize, extname, sep } from 'node:path';
import { GUVENLIK_BASLIKLARI, apiYanit, cerezOku, htmlYanit, para, rastgele, yonlendir, guvenliEsit } from './util.js';
import {
  katalogListele,
  urunGetir,
  sepetAl,
  sepeteEkle,
  sepetAdetGuncelle,
  sepetTemizle,
  favorilerAl,
  favoriDegistir,
  siparisOlustur,
  siparisGetir,
  siparisDurumGuncelle,
  tumSiparisler,
  siparisOzetIstatistik,
  yoneticiOturumAc,
  yoneticiOturumGecerli,
  yoneticiOturumKapat,
} from './db.js';
import { sayfa, cekmeceSatirlari, cekmeceAlt } from './views/layout.js';
import { anaSayfa } from './views/home.js';
import { katalogSayfasi, parametreleriCoz, sadeleştir } from './views/katalog.js';
import { urunSayfasi } from './views/urun.js';
import { sepetSayfasi, kargoTahmini } from './views/sepet.js';
import { odemeSayfasi, teslimatUcreti } from './views/odeme.js';
import { siparisSayfasi } from './views/siparis.js';
import { favorilerSayfasi, atolyeSayfasi, bulunamadiSayfasi } from './views/favoriler.js';
import { yonetimGirisSayfasi, yonetimPanelSayfasi } from './views/yonetim.js';
import { adresDogrula, kartDogrula, adetDogrula, epostaGecerliMi, metinTemizle } from './validation.js';
import { odemeAl, odemeSaglayiciSec } from './payment.js';
import { KOLEKSIYONLAR, KOLEKSIYON_SIRASI, URUNLER, TESLIMAT_SECENEKLERI, SIPARIS_DURUMLARI } from './data.js';

const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

export function uygulamaOlustur({ db, env = process.env, publicKlasoru }) {
  const adminParola = env.MIRA_ADMIN_PAROLA || 'mira-atolye';
  const saglayici = odemeSaglayiciSec(env);
  const girisDenemeleri = new Map();

  function oturumAl(req, res) {
    const cerezler = cerezOku(req.headers.cookie);
    let id = cerezler.mira_id;
    if (!id || !/^[a-f0-9]{32}$/.test(id)) {
      id = rastgele(16);
      res.setHeader('Set-Cookie', `mira_id=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 365}`);
    }
    return id;
  }

  function yoneticiMi(req) {
    const t = cerezOku(req.headers.cookie).mira_yonetici;
    return yoneticiOturumGecerli(db, t) ? t : null;
  }

  function ctxOlustur(req, res) {
    const cartId = oturumAl(req, res);
    const simdi = new Date().toISOString();
    const sepet = sepetAl(db, cartId, simdi);
    const favoriler = favorilerAl(db, cartId);
    return { cartId, sepet, favoriler, simdi };
  }

  function sayfaGonder(res, ctx, gorunum, kod = 200, ek = {}) {
    const govde = sayfa({ ...gorunum, ...ek, ctx });
    htmlYanit(res, kod, govde);
  }

  function cerezBasliklar(res) {
    const mevcut = res.getHeader('Set-Cookie');
    const list = mevcut ? (Array.isArray(mevcut) ? mevcut : [mevcut]) : [];
    return list.join(', ');
  }

  function yoneticiCereziEkle(res, token) {
    const onceki = cerezBasliklar(res);
    const yeni = `mira_yonetici=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 12}`;
    res.setHeader('Set-Cookie', onceki ? [onceki, yeni] : yeni);
  }
  function yoneticiCereziSil(res) {
    const onceki = cerezBasliklar(res);
    const yeni = 'mira_yonetici=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0';
    res.setHeader('Set-Cookie', onceki ? [onceki, yeni] : yeni);
  }

  // ---------- gövde okuma ----------
  function govdeOku(req, sinir = 128 * 1024) {
    return new Promise((resolve, reject) => {
      let veri = '';
      let boyut = 0;
      req.on('data', (parca) => {
        boyut += parca.length;
        if (boyut > sinir) {
          reject(Object.assign(new Error('Gövde çok büyük'), { kod: 413 }));
          req.destroy();
          return;
        }
        veri += parca.toString('utf8');
      });
      req.on('end', () => {
        const tur = (req.headers['content-type'] || '').split(';')[0].trim();
        try {
          if (tur === 'application/json') resolve({ tur, veri: veri ? JSON.parse(veri) : {} });
          else if (tur === 'application/x-www-form-urlencoded') resolve({ tur, veri: Object.fromEntries(new URLSearchParams(veri)) });
          else resolve({ tur, veri: {} });
        } catch {
          reject(Object.assign(new Error('Geçersiz gövde'), { kod: 400 }));
        }
      });
      req.on('error', reject);
    });
  }

  // ---------- kaynak (origin) denetimi: çerezle değişiklik yapan uçlar için ----------
  function kaynakGecerli(req) {
    const origin = req.headers.origin;
    if (!origin) return true; // aynı köken dışı (curl, test) istekler çerez göndermez
    try {
      const u = new URL(origin);
      return u.host === req.headers.host;
    } catch {
      return false;
    }
  }

  function sepetApiVerisi(cartId) {
    const simdi = new Date().toISOString();
    const sepet = sepetAl(db, cartId, simdi);
    return {
      kalemler: sepet.kalemler,
      araToplam: sepet.araToplam,
      adetToplam: sepet.adetToplam,
      araToplamYazi: para(sepet.araToplam),
      kargoTahmini: kargoTahmini(sepet.araToplam),
      govdeHtml: cekmeceSatirlari(sepet),
      altHtml: cekmeceAlt(sepet),
    };
  }

  // ---------- statik dosyalar ----------
  async function statikGonder(req, res, yolYolu) {
    const guvenli = normalize(decodeURIComponent(yolYolu)).replace(/^([/\\])+/, '');
    const tam = join(publicKlasoru, guvenli);
    if (!tam.startsWith(publicKlasoru.endsWith(sep) ? publicKlasoru : publicKlasoru + sep)) {
      return htmlYanit(res, 403, 'Erişim reddedildi');
    }
    try {
      const bilgi = await stat(tam);
      if (!bilgi.isFile()) throw new Error('yok');
      const veri = await readFile(tam);
      const uzanti = extname(tam).toLowerCase();
      const onbellek = ['.svg', '.woff2', '.png', '.jpg'].includes(uzanti) ? 'public, max-age=604800' : 'public, max-age=300';
      res.writeHead(200, {
        'Content-Type': MIME[uzanti] || 'application/octet-stream',
        'Content-Length': veri.length,
        'Cache-Control': onbellek,
      });
      res.end(req.method === 'HEAD' ? undefined : veri);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bulunamadı');
    }
  }

  // ---------- yönlendirici ----------
  return async function istekIsle(req, res) {
    const baslangic = Date.now();
    res.on('finish', () => {
      if (env.MIRA_LOGS !== '0') console.log(`${req.method} ${req.url} → ${res.statusCode} (${Date.now() - baslangic}ms)`);
    });
    for (const [k, v] of Object.entries(GUVENLIK_BASLIKLARI)) res.setHeader(k, v);

    let url;
    try {
      url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    } catch {
      return apiYanit(res, 400, { hata: 'Geçersiz adres' });
    }
    const yol = url.pathname.replace(/\/+$/, '') || '/';
    const yontem = req.method;

    try {
      // --- statik ---
      if (yontem === 'GET' || yontem === 'HEAD') {
        if (yol.startsWith('/css/') || yol.startsWith('/js/') || yol.startsWith('/img/') || yol.startsWith('/fonts/') || yol === '/favicon.svg') {
          return await statikGonder(req, res, yol);
        }
        if (yol === '/robots.txt') {
          res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
          return res.end('User-agent: *\nAllow: /\nDisallow: /yonetim\nDisallow: /odeme\nSitemap: https://mirastudio.com/sitemap.xml\n');
        }
        if (yol === '/sitemap.xml') {
          const adresler = [
            '/',
            '/katalog',
            '/atolye',
            ...KOLEKSIYON_SIRASI.map((k) => `/?koleksiyon=${k}`),
            ...KOLEKSIYON_SIRASI.map((k) => `/katalog?koleksiyon=${k}`),
            ...URUNLER.map((u) => `/urun/${u.slug}`),
          ];
          const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${adresler
            .map((a) => `  <url><loc>https://mirastudio.com${a.replace(/&/g, '&amp;')}</loc></url>`)
            .join('\n')}\n</urlset>\n`;
          res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8' });
          return res.end(xml);
        }
      }

      // --- API ---
      if (yol.startsWith('/api/')) {
        return await apiIsle(req, res, yontem, yol, url);
      }

      // --- sayfalar ---
      const ctx = ctxOlustur(req, res);
      const urunler = katalogListele(db);

      if (yontem === 'GET' && yol === '/') {
        const kSlug = url.searchParams.get('koleksiyon') || '';
        const bulten = url.searchParams.get('bulten') || '';
        const gorunum = anaSayfa({
          koleksiyonSlug: KOLEKSIYONLAR[kSlug] ? kSlug : '',
          urunler,
          favoriler: ctx.favoriler,
          bultenDurumu: bulten === 'ok' || bulten === 'hata' ? bulten : '',
        });
        return sayfaGonder(res, ctx, gorunum);
      }

      if (yontem === 'GET' && yol === '/katalog') {
        const gorunum = katalogSayfasi({ urunler, parametreler: parametreleriCoz(url.searchParams), favoriler: ctx.favoriler });
        return sayfaGonder(res, ctx, gorunum);
      }

      if (yontem === 'GET' && yol.startsWith('/urun/')) {
        const slug = decodeURIComponent(yol.slice('/urun/'.length));
        const urun = urunGetir(db, slug);
        if (!urun) return bulunamadiGonder(res, ctx);
        const gorunum = urunSayfasi({ urun, favoriMi: ctx.favoriler.includes(urun.slug), favoriler: ctx.favoriler });
        return sayfaGonder(res, ctx, gorunum);
      }

      if (yontem === 'GET' && yol === '/sepet') {
        return sayfaGonder(res, ctx, sepetSayfasi({ sepet: ctx.sepet }));
      }

      if (yontem === 'POST' && yol === '/sepet/ekle') {
        const { veri } = await govdeOku(req);
        const variantId = Number(veri.variantId);
        const adet = adetDogrula(veri.adet === undefined ? 1 : veri.adet) ?? 1;
        const sonuc = sepeteEkle(db, ctx.cartId, variantId, Math.max(1, adet), ctx.simdi);
        const geri = typeof req.headers.referer === 'string' ? new URL(req.headers.referer).pathname : '/sepet';
        const hedef = sonuc.hata ? `${geri}${geri.includes('?') ? '&' : '?'}sepet_hata=${encodeURIComponent(sonuc.hata)}` : '/sepet';
        return yonlendir(res, hedef);
      }

      if (yontem === 'GET' && yol === '/odeme') {
        if (!ctx.sepet.kalemler.length) return yonlendir(res, '/sepet');
        const gorunum = odemeSayfasi({ sepet: ctx.sepet, deger: {}, hatalar: {}, saglayici });
        return sayfaGonder(res, ctx, gorunum);
      }

      if (yontem === 'POST' && yol === '/odeme') {
        return await odemeIsle(req, res, ctx);
      }

      if (yontem === 'GET' && yol.startsWith('/siparis/')) {
        const kod = decodeURIComponent(yol.slice('/siparis/'.length));
        const token = url.searchParams.get('t') || '';
        const yonetici = !!yoneticiMi(req);
        const siparis = yonetici ? siparisGetir(db, kod) : siparisGetir(db, kod, token);
        if (!siparis) return bulunamadiGonder(res, ctx);
        const gorunum = siparisSayfasi({ siparis, yeni: url.searchParams.get('yeni') === '1' });
        return sayfaGonder(res, ctx, gorunum);
      }

      if (yontem === 'GET' && yol === '/favoriler') {
        return sayfaGonder(res, ctx, favorilerSayfasi({ urunler, favoriler: ctx.favoriler }));
      }

      if (yontem === 'GET' && yol === '/atolye') {
        return sayfaGonder(res, ctx, atolyeSayfasi());
      }

      // --- yönetim ---
      if (yol === '/yonetim') {
        const token = yoneticiMi(req);
        if (yontem === 'GET') {
          if (!token) return sayfaGonder(res, ctx, yonetimGirisSayfasi({}));
          return sayfaGonder(res, ctx, panelGorunumu(urunler));
        }
      }

      if (yontem === 'POST' && yol === '/yonetim/giris') {
        const { veri } = await govdeOku(req);
        const ip = req.socket.remoteAddress || 'bilinmiyor';
        const kayit = girisDenemeleri.get(ip) || { sayi: 0, bitis: 0 };
        if (kayit.bitis > Date.now() && kayit.sayi >= 8) {
          return sayfaGonder(res, ctx, yonetimGirisSayfasi({ hata: 'Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar deneyin.' }), 429);
        }
        if (typeof veri.parola === 'string' && guvenliEsit(veri.parola, adminParola)) {
          girisDenemeleri.delete(ip);
          const token = rastgele(24);
          yoneticiOturumAc(db, token, Date.now() + 12 * 60 * 60 * 1000);
          yoneticiCereziEkle(res, token);
          return yonlendir(res, '/yonetim');
        }
        const yeni = kayit.bitis > Date.now() ? kayit : { sayi: 0, bitis: Date.now() + 5 * 60 * 1000 };
        yeni.sayi += 1;
        girisDenemeleri.set(ip, yeni);
        return sayfaGonder(res, ctx, yonetimGirisSayfasi({ hata: 'Parola hatalı.' }), 401);
      }

      if (yontem === 'POST' && yol === '/yonetim/cikis') {
        const token = yoneticiMi(req);
        if (token) yoneticiOturumKapat(db, token);
        yoneticiCereziSil(res);
        return yonlendir(res, '/yonetim');
      }

      const durumEslesme = /^\/yonetim\/siparis\/([^/]+)\/durum$/.exec(yol);
      if (yontem === 'POST' && durumEslesme) {
        if (!yoneticiMi(req)) return yonlendir(res, '/yonetim');
        const { veri } = await govdeOku(req);
        const kod = decodeURIComponent(durumEslesme[1]);
        const siparis = siparisGetir(db, kod);
        if (siparis && SIPARIS_DURUMLARI.includes(veri.durum)) {
          const notlar = {
            hazirlaniyor: 'Atölyede hazırlanıyor',
            kargoda: 'Kargoya teslim edildi',
            teslim: 'Müşteriye teslim edildi',
            iptal: 'Sipariş iptal edildi',
            yeni: 'Sipariş yeniden açıldı',
          };
          siparisDurumGuncelle(db, siparis.id, veri.durum, notlar[veri.durum] || '', new Date().toISOString());
        }
        return yonlendir(res, '/yonetim');
      }

      return bulunamadiGonder(res, ctx);
    } catch (hata) {
      if (hata && hata.kod === 413) return apiYanit(res, 413, { hata: 'İstek çok büyük' });
      if (hata && hata.kod === 400) return apiYanit(res, 400, { hata: 'Geçersiz istek gövdesi' });
      console.error('Sunucu hatası:', hata);
      if (!res.headersSent) htmlYanit(res, 500, '<!doctype html><html lang="tr"><meta charset="utf-8"><title>Sunucu hatası</title><body style="font-family:system-ui;padding:40px"><h1>Bir şeyler ters gitti</h1><p>Lütfen sayfayı yenileyip tekrar deneyin.</p><p><a href="/">Ana sayfa</a></p></body></html>');
      return;
    }

    // ---------- yardımcılar (closure) ----------
    function bulunamadiGonder(res, ctx) {
      return sayfaGonder(res, ctx, bulunamadiSayfasi(), 404);
    }

    async function apiIsle(req, res, yontem, yol, url) {
      const cartId = oturumAl(req, res);
      const simdi = new Date().toISOString();

      if (yontem === 'GET' && yol === '/api/sepet') {
        return apiYanit(res, 200, { ...sepetApiVerisi(cartId), favoriSayisi: favorilerAl(db, cartId).length });
      }

      if (yontem !== 'GET' && !kaynakGecerli(req)) {
        return apiYanit(res, 403, { hata: 'Kaynak doğrulanamadı' });
      }

      if (yontem === 'POST' && yol === '/api/sepet') {
        const { veri } = await govdeOku(req);
        const variantId = Number(veri.variantId);
        const adet = adetDogrula(veri.adet === undefined ? 1 : veri.adet);
        if (!Number.isInteger(variantId) || !adet || adet < 1) return apiYanit(res, 400, { hata: 'Geçersiz ürün ya da adet.' });
        const sonuc = sepeteEkle(db, cartId, variantId, adet, simdi);
        if (sonuc.hata) return apiYanit(res, 409, { hata: sonuc.hata });
        return apiYanit(res, 200, { tamam: true, mesaj: 'Sepete eklendi', ...sepetApiVerisi(cartId) });
      }

      if (yontem === 'PATCH' && yol === '/api/sepet') {
        const { veri } = await govdeOku(req);
        const variantId = Number(veri.variantId);
        const adet = adetDogrula(veri.adet);
        if (!Number.isInteger(variantId) || adet === null) return apiYanit(res, 400, { hata: 'Geçersiz istek.' });
        const sonuc = sepetAdetGuncelle(db, cartId, variantId, adet, simdi);
        if (sonuc.hata) return apiYanit(res, 409, { hata: sonuc.hata });
        return apiYanit(res, 200, { tamam: true, ...sepetApiVerisi(cartId) });
      }

      if (yontem === 'DELETE' && yol === '/api/sepet') {
        const variantId = Number(url.searchParams.get('variantId'));
        if (!Number.isInteger(variantId)) return apiYanit(res, 400, { hata: 'Geçersiz ürün.' });
        sepetAdetGuncelle(db, cartId, variantId, 0, simdi);
        return apiYanit(res, 200, { tamam: true, ...sepetApiVerisi(cartId) });
      }

      if (yontem === 'POST' && yol === '/api/favori') {
        const { veri } = await govdeOku(req);
        const slug = metinTemizle(veri.slug, 80);
        const urun = db.prepare('SELECT id FROM products WHERE slug = ?').get(slug);
        if (!urun) return apiYanit(res, 404, { hata: 'Ürün bulunamadı.' });
        const sonuc = favoriDegistir(db, cartId, urun.id, simdi);
        return apiYanit(res, 200, { ...sonuc, favoriSayisi: favorilerAl(db, cartId).length });
      }

      if (yontem === 'GET' && yol === '/api/arama') {
        const q = (url.searchParams.get('q') || '').trim().slice(0, 60);
        if (q.length < 2) return apiYanit(res, 200, { sonuclar: [], q });
        const kelimeler = sadeleştir(q).split(/\s+/).filter(Boolean);
        const urunler = katalogListele(db);
        const sonuclar = urunler
          .filter((u) => {
            const metin = sadeleştir([u.ad, u.altBaslik, u.aciklama, KOLEKSIYONLAR[u.koleksiyon]?.ad, ...u.varyantlar.map((v) => v.etiket)].join(' '));
            return kelimeler.every((k) => metin.includes(k));
          })
          .slice(0, 6)
          .map((u) => ({
            slug: u.slug,
            ad: u.ad,
            koleksiyon: KOLEKSIYONLAR[u.koleksiyon].ad,
            fiyat: u.fiyat,
            fiyatYazi: para(u.fiyat),
            gorsel: `/img/atolye/${u.slug}-1.jpg`,
            stokta: u.stokta,
          }));
        return apiYanit(res, 200, { sonuclar, q });
      }

      if (yontem === 'POST' && yol === '/api/abone') {
        const { tur, veri } = await govdeOku(req);
        const eposta = metinTemizle(veri.eposta, 254).toLowerCase();
        const gecerli = epostaGecerliMi(eposta);
        if (gecerli) {
          db.prepare('INSERT OR IGNORE INTO subscribers (eposta, olusturma) VALUES (?,?)').run(eposta, simdi);
        }
        if (tur === 'application/x-www-form-urlencoded') {
          return yonlendir(res, `/?bulten=${gecerli ? 'ok' : 'hata'}#bulten`);
        }
        if (!gecerli) return apiYanit(res, 422, { hata: 'Geçerli bir e-posta adresi yazın.' });
        return apiYanit(res, 200, { tamam: true, mesaj: 'Teşekkürler, ilk mektubumuz yola çıktı.' });
      }

      // stok güncelleme (yönetim API'si)
      if (yontem === 'POST' && yol === '/api/yonetim/stok') {
        if (!yoneticiMi(req)) return apiYanit(res, 401, { hata: 'Yetkisiz.' });
        const { veri } = await govdeOku(req);
        const stok = Number(veri.stok);
        const kod = metinTemizle(veri.kod, 80);
        if (!Number.isInteger(stok) || stok < 0 || stok > 999) return apiYanit(res, 400, { hata: 'Geçersiz stok değeri.' });
        const r = db.prepare('UPDATE variants SET stok = ? WHERE kod = ?').run(stok, kod);
        if (!r.changes) return apiYanit(res, 404, { hata: 'Varyant bulunamadı.' });
        return apiYanit(res, 200, { tamam: true, kod, stok });
      }

      return apiYanit(res, 404, { hata: 'Uç bulunamadı' });
    }

    function panelGorunumu(urunlerListe) {
      const siparisler = tumSiparisler(db).map((s) => ({ ...s, kalemler: siparisGetir(db, s.kod).kalemler }));
      return yonetimPanelSayfasi({ istatistik: siparisOzetIstatistik(db), siparisler, urunler: urunlerListe });
    }

    async function odemeIsle(req, res, ctx) {
      const { veri } = await govdeOku(req);
      const deger = {
        ad_soyad: metinTemizle(veri.ad_soyad, 100),
        eposta: metinTemizle(veri.eposta, 254),
        telefon: metinTemizle(veri.telefon, 30),
        adres: metinTemizle(veri.adres, 300),
        ilce: metinTemizle(veri.ilce, 80),
        sehir: metinTemizle(veri.sehir, 60),
        posta_kodu: metinTemizle(veri.posta_kodu, 10),
        musteri_notu: metinTemizle(veri.musteri_notu, 400),
        teslimat: TESLIMAT_SECENEKLERI.some((t) => t.kod === veri.teslimat) ? veri.teslimat : 'standart',
        kart_adi: metinTemizle(veri.kart_adi, 100),
        kart_numarasi: metinTemizle(veri.kart_numarasi, 25),
        son_ay: veri.son_ay,
        son_yil: veri.son_yil,
        cvv: metinTemizle(veri.cvv, 4),
      };
      const sepet = ctx.sepet;
      if (!sepet.kalemler.length) return yonlendir(res, '/sepet');

      const adres = adresDogrula(deger);
      const kart = kartDogrula(deger);
      const hatalar = { ...adres.hatalar, ...kart.hatalar };
      if (Object.keys(hatalar).length) {
        return sayfaGonder(res, ctx, odemeSayfasi({ sepet, deger, hatalar, saglayici }), 422);
      }

      const secenek = TESLIMAT_SECENEKLERI.find((t) => t.kod === deger.teslimat) || TESLIMAT_SECENEKLERI[0];
      const teslimatUcret = teslimatUcreti(secenek, sepet.araToplam);
      const toplam = sepet.araToplam + teslimatUcret;

      const simdiTarih = new Date();
      const gun = `${simdiTarih.getFullYear()}${String(simdiTarih.getMonth() + 1).padStart(2, '0')}${String(simdiTarih.getDate()).padStart(2, '0')}`;
      const harfler = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      const kod = `MIRA-${gun}-${Array.from({ length: 4 }, () => harfler[Math.floor(Math.random() * harfler.length)]).join('')}`;
      const token = rastgele(16);

      const odeme = await odemeAl({ saglayici: saglayici.kod, tutar: toplam, kart: kart.deger, siparisKodu: kod, env });
      if (!odeme.basarili) {
        return sayfaGonder(res, ctx, odemeSayfasi({ sepet, deger, hatalar: {}, odemeHatasi: odeme.mesaj, saglayici }), 402);
      }

      let orderId;
      try {
        orderId = siparisOlustur(db, {
          kod,
          token,
          olusturma: ctx.simdi,
          odeme_durumu: 'odendi_test',
          odeme_saglayici: saglayici.kod,
          odeme_ref: odeme.referans,
          ad_soyad: adres.deger.ad_soyad,
          eposta: adres.deger.eposta,
          telefon: adres.deger.telefon,
          adres: adres.deger.adres,
          ilce: adres.deger.ilce,
          sehir: adres.deger.sehir,
          posta_kodu: adres.deger.posta_kodu,
          teslimat: secenek.kod,
          teslimat_ucreti: teslimatUcret,
          ara_toplam: sepet.araToplam,
          toplam,
          musteri_notu: adres.deger.musteri_notu || null,
          kalemler: sepet.kalemler.map((k) => ({
            variant_id: k.variantId,
            product_slug: k.slug,
            urun_ad: k.ad,
            varyant_etiket: k.etiket,
            varyant_kod: k.kod,
            birim_fiyat: k.fiyat,
            adet: k.adet,
            gorsel: k.gorsel,
          })),
        });
      } catch (hata) {
        if (String(hata.message).startsWith('STOK:') || String(hata.message).startsWith('FIYAT:')) {
          const urunAd = String(hata.message).split(':')[1];
          const mesaj = String(hata.message).startsWith('STOK:')
            ? `${urunAd} için yeterli stok kalmadı. Lütfen sepetinizi güncelleyin.`
            : `${urunAd} fiyatı güncellendi. Lütfen sepetinizi kontrol edin.`;
          return sayfaGonder(res, ctx, odemeSayfasi({ sepet: sepetAl(db, ctx.cartId, new Date().toISOString()), deger, hatalar: {}, odemeHatasi: mesaj, saglayici }), 409);
        }
        throw hata;
      }

      sepetTemizle(db, ctx.cartId);
      return yonlendir(res, `/siparis/${kod}?t=${token}&yeni=1`);
    }
  };
}
