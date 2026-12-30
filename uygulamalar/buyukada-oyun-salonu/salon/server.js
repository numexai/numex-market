"use strict";
// Büyükada Oyun Salonu — skor sunucusu (bağımlılık yok, Node 20+).
// Çalıştır: node salon/server.js   (PORT ortam değişkeniyle port değişir, varsayılan 4173)
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const KOK = path.resolve(__dirname, "..");
const SALON_KLASORU = __dirname;

const OYUNLAR = ["vapur", "marti", "asiklar"];
const OYUN_ADLARI = { vapur: "Vapur", marti: "Martı", asiklar: "Âşıklar Tepesi" };
const OYUNCU_MAKS = 24;
const SKOR_MAKS = 1_000_000_000;
const GUNLUK_LISTE = 10;
const GENEL_LISTE = 20;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

/** Yerel takvime göre YYYY-MM-DD (gün sınırı sunucunun saatine göre). */
function gunAnahtari(d = new Date()) {
  const y = d.getFullYear();
  const a = String(d.getMonth() + 1).padStart(2, "0");
  const g = String(d.getDate()).padStart(2, "0");
  return `${y}-${a}-${g}`;
}

/** Oyuncu adı: denetim karakterleri ve açılı parantezler atılır, boşluklar sadeleşir, 24 harfe kırpılır. */
function oyuncuTemizle(ad) {
  if (typeof ad !== "string") return "";
  return ad
    .replace(/[\u0000-\u001f\u007f<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, OYUNCU_MAKS)
    .trim();
}

/** 0..SKOR_MAKS arası tam sayı; geçersizse null. */
function skorTemizle(deger) {
  if (typeof deger === "boolean" || deger === null || deger === undefined || deger === "") return null;
  const n = Number(deger);
  if (!Number.isFinite(n)) return null;
  const y = Math.round(n);
  if (y < 0 || y > SKOR_MAKS) return null;
  return y;
}

/** Disk üzerindeki JSON kayıt defteri. */
class VeriDeposu {
  constructor(dosya) {
    this.dosya = dosya;
    this.kayitlar = [];
  }
  yukle() {
    try {
      const ham = fs.readFileSync(this.dosya, "utf8");
      const veri = JSON.parse(ham);
      const liste = Array.isArray(veri) ? veri : Array.isArray(veri.kayitlar) ? veri.kayitlar : [];
      this.kayitlar = liste.filter(
        (k) => k && OYUNLAR.includes(k.oyun) && typeof k.skor === "number" && Number.isFinite(k.skor) && typeof k.zaman === "string"
      );
    } catch (e) {
      this.kayitlar = [];
    }
    return this.kayitlar;
  }
  kaydet() {
    fs.mkdirSync(path.dirname(this.dosya), { recursive: true });
    const gecici = this.dosya + ".tmp-" + process.pid;
    fs.writeFileSync(gecici, JSON.stringify({ surum: 1, kayitlar: this.kayitlar }, null, 1), "utf8");
    fs.renameSync(gecici, this.dosya);
  }
  ekle(oyun, oyuncu, skor, zaman = new Date()) {
    const kayit = {
      id: crypto.randomUUID(),
      oyun,
      oyuncu,
      skor,
      zaman: zaman.toISOString(),
    };
    this.kayitlar.push(kayit);
    this.kaydet();
    return kayit;
  }
  sil(oyuncu) {
    const once = this.kayitlar.length;
    this.kayitlar = this.kayitlar.filter((k) => k.oyuncu !== oyuncu);
    const silinen = once - this.kayitlar.length;
    if (silinen > 0) this.kaydet();
    return silinen;
  }
}

/**
 * Günün tablosu.
 * - oyunlar[oyun]: o gün o oyunda her oyuncunun EN İYİ skoru; skor azalan, eşitlikte önce başaran üstte.
 * - genel: her oyuncunun o günkü oyun-başı en iyi skorlarının toplamı; toplam azalan, eşitlikte toplamı daha önce tamamlayan üstte, sonra ada göre.
 */
function gunlukTablo(kayitlar, gun = gunAnahtari()) {
  const bugun = kayitlar.filter((k) => {
    const z = new Date(k.zaman);
    return !Number.isNaN(z.getTime()) && gunAnahtari(z) === gun;
  });

  const oyunlar = {};
  for (const oyun of OYUNLAR) oyunlar[oyun] = [];

  const oyuncuOyun = new Map(); // oyuncu -> { oyun -> {skor, zaman} }
  for (const k of bugun) {
    if (!oyuncuOyun.has(k.oyuncu)) oyuncuOyun.set(k.oyuncu, {});
    const m = oyuncuOyun.get(k.oyuncu);
    const eski = m[k.oyun];
    if (!eski || k.skor > eski.skor || (k.skor === eski.skor && k.zaman < eski.zaman)) {
      m[k.oyun] = { skor: k.skor, zaman: k.zaman };
    }
  }

  for (const oyun of OYUNLAR) {
    const liste = [];
    for (const [oyuncu, m] of oyuncuOyun) {
      if (m[oyun]) liste.push({ oyuncu, skor: m[oyun].skor, zaman: m[oyun].zaman });
    }
    liste.sort((a, b) => b.skor - a.skor || a.zaman.localeCompare(b.zaman) || a.oyuncu.localeCompare(b.oyuncu, "tr"));
    oyunlar[oyun] = liste.slice(0, GUNLUK_LISTE);
  }

  const genel = [];
  for (const [oyuncu, m] of oyuncuOyun) {
    const puanlar = {};
    let toplam = 0;
    let sonZaman = "";
    for (const oyun of OYUNLAR) {
      const p = m[oyun] ? m[oyun].skor : 0;
      puanlar[oyun] = p;
      toplam += p;
      if (m[oyun] && m[oyun].zaman > sonZaman) sonZaman = m[oyun].zaman;
    }
    genel.push({ oyuncu, skor: toplam, oyunlar: puanlar, zaman: sonZaman });
  }
  genel.sort((a, b) => b.skor - a.skor || a.zaman.localeCompare(b.zaman) || a.oyuncu.localeCompare(b.oyuncu, "tr"));

  return { gun, oyunlar, genel: genel.slice(0, GENEL_LISTE) };
}

function jsonYaz(res, durum, govde) {
  const metin = JSON.stringify(govde);
  res.writeHead(durum, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(metin),
    "Cache-Control": "no-store",
  });
  res.end(metin);
}

function govdeOku(req, sinir = 4096) {
  return new Promise((cozum, ret) => {
    let boyut = 0;
    const parcalar = [];
    req.on("data", (p) => {
      boyut += p.length;
      if (boyut > sinir) {
        ret(Object.assign(new Error("Gövde çok büyük"), { kod: 413 }));
        req.destroy();
        return;
      }
      parcalar.push(p);
    });
    req.on("end", () => cozum(Buffer.concat(parcalar).toString("utf8")));
    req.on("error", ret);
  });
}

function dosyaGonder(res, dosyaYolu, durum = 200) {
  let veri;
  try {
    veri = fs.readFileSync(dosyaYolu);
  } catch (e) {
    return false;
  }
  const uzanti = path.extname(dosyaYolu).toLowerCase();
  res.writeHead(durum, {
    "Content-Type": MIME[uzanti] || "application/octet-stream",
    "Content-Length": veri.length,
    "Cache-Control": "no-cache",
  });
  res.end(veri);
  return true;
}

function oyunYokSayfasi(oyun) {
  const ad = OYUN_ADLARI[oyun] || oyun;
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${ad} — henüz kurulmadı</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#1c2a33;color:#f6e7cf;font:17px/1.5 system-ui,sans-serif;text-align:center;padding:24px}div{max-width:420px}h1{font:600 26px Georgia,serif;margin:0 0 8px}</style></head>
<body><div><h1>${ad} henüz kurulmadı</h1><p>Bu kapının arkasındaki oyun salona teslim edilince burada açılacak. Salona dönüp başka bir kapıyı deneyebilirsin.</p></div></body></html>`;
}

function createServer(secenekler = {}) {
  const kok = secenekler.kok || KOK;
  const salonKlasoru = secenekler.salonKlasoru || SALON_KLASORU;
  const depo = new VeriDeposu(secenekler.dosya || path.join(salonKlasoru, "veri", "skorlar.json"));
  depo.yukle();

  const oyunVar = (oyun) => fs.existsSync(path.join(kok, oyun, "index.html"));

  const sunucu = http.createServer(async (req, res) => {
    let yol;
    try {
      yol = new URL(req.url, "http://yerel");
    } catch (e) {
      return jsonYaz(res, 400, { ok: false, hata: "Geçersiz adres" });
    }
    // NUMEX-DÜZELTME (2026-12-29): Bozuk yüzde kodlamalı adres (ör. /%E0) decodeURIComponent'i try dışında URIError ile patlatıp tüm sunucuyu çökertiyordu; çözümleme try içine alındı, hatalı adrese 400 dönülüyor.
    let yolAdi;
    try {
      yolAdi = decodeURIComponent(yol.pathname);
    } catch (e) {
      return jsonYaz(res, 400, { ok: false, hata: "Geçersiz adres kodlaması" });
    }
    const yontem = req.method || "GET";

    try {
      // ---- API ----
      if (yolAdi === "/api/saglik" && yontem === "GET") {
        const oyunlar = {};
        for (const oyun of OYUNLAR) oyunlar[oyun] = { ad: OYUN_ADLARI[oyun], var: oyunVar(oyun), yol: `/${oyun}/` };
        return jsonYaz(res, 200, { ok: true, gun: gunAnahtari(), oyunlar, kayitSayisi: depo.kayitlar.length });
      }

      if (yolAdi === "/api/skor" && yontem === "POST") {
        let govde;
        try {
          govde = JSON.parse((await govdeOku(req)) || "{}");
        } catch (e) {
          return jsonYaz(res, 400, { ok: false, hata: "Gövde JSON değil" });
        }
        if (!govde || typeof govde !== "object") return jsonYaz(res, 400, { ok: false, hata: "Gövde nesne olmalı" });
        const oyun = govde.oyun;
        if (!OYUNLAR.includes(oyun)) return jsonYaz(res, 400, { ok: false, hata: `Bilinmeyen oyun: ${String(oyun).slice(0, 30)}` });
        const skor = skorTemizle(govde.skor);
        if (skor === null) return jsonYaz(res, 400, { ok: false, hata: "Skor 0 ile 1.000.000.000 arası bir sayı olmalı" });
        const oyuncu = oyuncuTemizle(govde.oyuncu) || "Misafir";
        const kayit = depo.ekle(oyun, oyuncu, skor);
        return jsonYaz(res, 201, { ok: true, skor: kayit });
      }

      if (yolAdi === "/api/skorlar" && yontem === "GET") {
        const gun = yol.searchParams.get("gun") || gunAnahtari();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(gun)) return jsonYaz(res, 400, { ok: false, hata: "gun YYYY-MM-DD biçiminde olmalı" });
        const tablo = gunlukTablo(depo.kayitlar, gun);
        return jsonYaz(res, 200, { ok: true, ...tablo, oyunAdlari: OYUN_ADLARI });
      }

      if (yolAdi === "/api/skorlar" && yontem === "DELETE") {
        const oyuncu = oyuncuTemizle(yol.searchParams.get("oyuncu") || "");
        if (!oyuncu) return jsonYaz(res, 400, { ok: false, hata: "oyuncu parametresi gerekli" });
        const silinen = depo.sil(oyuncu);
        return jsonYaz(res, 200, { ok: true, oyuncu, silinen });
      }

      if (yolAdi.startsWith("/api/")) {
        return jsonYaz(res, 404, { ok: false, hata: "Böyle bir uç yok" });
      }

      // ---- Sayfalar ----
      if (yontem === "GET" || yontem === "HEAD") {
        if (yolAdi === "/" || yolAdi === "/salon" || yolAdi === "/salon/" || yolAdi === "/salon/index.html") {
          if (dosyaGonder(res, path.join(salonKlasoru, "index.html"))) return;
          res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
          return res.end("Salon sayfası bulunamadı.");
        }

        if (yolAdi.startsWith("/salon/assets/")) {
          const goreli = yolAdi.slice("/salon/assets/".length);
          const hedef = path.resolve(salonKlasoru, "assets", goreli);
          const kokAssets = path.resolve(salonKlasoru, "assets");
          if (hedef.startsWith(kokAssets + path.sep) && !goreli.includes("\0") && dosyaGonder(res, hedef)) return;
          res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
          return res.end("Dosya yok");
        }

        for (const oyun of OYUNLAR) {
          if (yolAdi === `/${oyun}` || yolAdi === `/${oyun}/` || yolAdi === `/${oyun}/index.html`) {
            const dosya = path.join(kok, oyun, "index.html");
            if (dosyaGonder(res, dosya, 200)) return;
            res.writeHead(404, {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "no-store",
            });
            return res.end(oyunYokSayfasi(oyun));
          }
        }
      }

      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Bulunamadı");
    } catch (e) {
      if (e && e.kod === 413) return jsonYaz(res, 413, { ok: false, hata: "Gövde çok büyük" });
      console.error("sunucu hatası:", e);
      if (!res.headersSent) jsonYaz(res, 500, { ok: false, hata: "Sunucu hatası" });
    }
  });

  sunucu.depo = depo;
  return sunucu;
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 4173;
  const host = process.env.HOST || "127.0.0.1";
  const sunucu = createServer();
  sunucu.listen(port, host, () => {
    console.log(`Büyükada Oyun Salonu açık: http://localhost:${port}`);
    for (const oyun of OYUNLAR) {
      // NUMEX-DÜZELTME (2026-12-29): oyunVar createServer içinde tanımlı olduğu için açılış logunda ReferenceError veriyordu; varlık kontrolü doğrudan dosya yolundan yapıldı.
      const varMi = fs.existsSync(path.join(KOK, oyun, "index.html"));
      console.log(`  ${varMi ? "var  " : "yok  "} /${oyun}/  (${OYUN_ADLARI[oyun]})`);
    }
  });
}

module.exports = { createServer, gunlukTablo, gunAnahtari, oyuncuTemizle, skorTemizle, OYUNLAR, OYUN_ADLARI };
