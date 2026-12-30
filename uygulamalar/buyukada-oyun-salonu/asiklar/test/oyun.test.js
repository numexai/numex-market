"use strict";
// Âşıklar Tepesi oyunu sözleşme testleri — çalıştır: node --test asiklar/test
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { spawnSync } = require("node:child_process");

const KOK = path.resolve(__dirname, "..");
const HTML_YOLU = path.join(KOK, "index.html");
const html = fs.existsSync(HTML_YOLU) ? fs.readFileSync(HTML_YOLU, "utf8") : "";

function scriptParcalari() {
  return [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
}

test("asiklar/index.html tek teslim dosyası olarak var", () => {
  assert.ok(fs.existsSync(HTML_YOLU), "asiklar/index.html yok");
  assert.ok(html.length > 5000, "index.html beklenenden kısa");
  assert.ok(/<!doctype html>/i.test(html), "doctype yok");
  assert.ok(/<html[^>]*\blang=["']tr["']/i.test(html), "lang=tr yok");
  assert.ok(/<meta[^>]+charset=["']?utf-8/i.test(html), "charset utf-8 yok");
  assert.ok(/<title>[^<]*Âşıklar Tepesi/i.test(html), "başlıkta Âşıklar Tepesi yok");
  assert.ok(html.includes("ÂŞIKLAR TEPESİ"), "düzgün Türkçe harfli oyun adı yok");
});

test("klasörde yalnız index.html, test/ ve package.json var", () => {
  const girisler = fs.readdirSync(KOK);
  for (const g of girisler) {
    assert.ok(g === "index.html" || g === "test" || g === "package.json", "beklenmeyen dosya/klasör: " + g);
  }
  const htmlDosyalar = girisler.filter((g) => g.toLowerCase().endsWith(".html"));
  assert.deepEqual(htmlDosyalar, ["index.html"], "kökünde tek HTML olmalı");
});

test("internetsiz çalışır: dış http(s) kaynağı yok", () => {
  assert.equal(/https?:\/\//i.test(html), false, "html içinde dış adres var");
  assert.equal(/<script[^>]+\bsrc\s*=/i.test(html), false, "dış script var");
  assert.equal(/<link[^>]+\bhref\s*=/i.test(html), false, "dış link var");
  assert.equal(/@import\s/i.test(html), false, "@import var");
  assert.equal(/url\(\s*['"]?\/\//i.test(html), false, "css url dış adres");
  assert.equal(/\bimport\s*\(/.test(html), false, "dinamik import var");
});

test("viewport meta ve taşma kuralları", () => {
  const m = html.match(/<meta[^>]+name=["']viewport["'][^>]*>/i);
  assert.ok(m, "viewport meta yok");
  assert.ok(/width\s*=\s*device-width/.test(m[0]), "device-width yok");
  assert.ok(/initial-scale\s*=\s*1/.test(m[0]), "initial-scale yok");
  assert.ok(/viewport-fit\s*=\s*cover/.test(m[0]), "viewport-fit=cover yok");
  assert.ok(/aspect-ratio\s*:\s*900\s*\/\s*560/.test(html), "sahne oranı yok");
});

test("sözleşme izleri: OYUN_ID, /api/skor, buyukada-skor, __buyukada", () => {
  assert.ok(/const\s+OYUN_ID\s*=\s*["']asiklar["']/.test(html), 'OYUN_ID = "asiklar" yok');
  assert.ok(html.includes("/api/skor"), "/api/skor yok");
  assert.ok(html.includes("buyukada-skor"), "buyukada-skor yok");
  assert.ok(html.includes("buyukada_oyuncu"), "buyukada_oyuncu yok");
  assert.ok(html.includes("window.__buyukada"), "window.__buyukada yok");
  assert.ok(/fetch\(\s*["']\/api\/skor["']/.test(html), "fetch /api/skor yok");
  assert.ok(/method:\s*["']POST["']/.test(html), "POST yok");
  assert.ok(/Math\.max\(\s*0\s*,\s*Math\.round\(/.test(html), "skor tam sayıya yuvarlanmıyor");
  assert.ok(html.includes("window.parent.postMessage"), "yedek postMessage yolu yok");
});

test("satır içi script sözdizimi node --check ile geçerli", () => {
  const parcalar = scriptParcalari();
  assert.ok(parcalar.length >= 1, "satır içi script yok");
  assert.ok(parcalar.every((p) => p.trim().length > 100), "boş/kısa script");
  const gecici = path.join(os.tmpdir(), "asiklar-test-" + process.pid + "-" + Date.now() + ".js");
  try {
    fs.writeFileSync(gecici, parcalar.join("\n;\n"), "utf8");
    const sonuc = spawnSync(process.execPath, ["--check", gecici], { encoding: "utf8" });
    assert.equal(sonuc.status, 0, "node --check hatası:\n" + (sonuc.stderr || sonuc.stdout));
  } finally {
    try { fs.unlinkSync(gecici); } catch (e) {}
  }
});

test("tanımsız Inf gibi kalan yazım hatası yok (Infinity yazılı)", () => {
  assert.equal(/\bInf\b/.test(html), false, "Inf yazım hatası (Infinity olmalı)");
});

test("test kancası window.__buyukada beklenen yüzeyi taşıyor", () => {
  const bas = html.indexOf("window.__buyukada =");
  assert.ok(bas >= 0, "window.__buyukada ataması yok");
  const kod = html.slice(bas, bas + 400);
  assert.ok(/surum\s*:\s*1/.test(kod), "surum: 1 yok");
  for (const ad of ["durum", "skor", "basla", "bitir"]) {
    assert.ok(new RegExp("\\b" + ad + "\\s*\\(").test(kod), "__buyukada." + ad + " yok");
  }
  for (const d of ['"hazir"', '"oyunda"', '"bitti"']) {
    assert.ok(html.includes(d), d + " durum değeri yok");
  }
});

test("klavye, fare ve dokunma dinleyicileri var", () => {
  assert.ok(/addEventListener\(\s*["']keydown["']/.test(html), "keydown yok");
  assert.ok(/addEventListener\(\s*["']keyup["']/.test(html), "keyup yok");
  assert.ok(/addEventListener\(\s*["']pointerdown["']/.test(html), "pointerdown yok");
  assert.ok(/addEventListener\(\s*["']pointerup["']/.test(html), "pointerup yok");
  assert.ok(/addEventListener\(\s*["']pointercancel["']/.test(html), "pointercancel yok");
  assert.ok(/touch-action\s*:\s*none/.test(html), "touch-action: none yok");
  for (const kodAd of ["ArrowLeft", "ArrowRight", "ArrowUp", "KeyW", "KeyA", "KeyD", "Space", "Enter"]) {
    assert.ok(html.includes(kodAd), kodAd + " tuş eşlemesi yok");
  }
});

test("dokunma düğmeleri en az 44px: sol şerit, pedal, sağ şerit", () => {
  const m = html.match(/\.tus\s*\{[^}]*min-height\s*:\s*(\d+)px/);
  assert.ok(m, ".tus min-height kuralı yok");
  assert.ok(Number(m[1]) >= 44, "düğme yüksekliği 44px altında");
  assert.ok(/min-width\s*:\s*(\d+)px/.test(html), "min-width kuralı yok");
  const dugmeler = [...html.matchAll(/data-tus="([a-z]+)"/g)].map((x) => x[1]);
  for (const yon of ["sol", "pedal", "sag"]) {
    assert.ok(dugmeler.includes(yon), yon + " düğmesi yok");
  }
  assert.ok(html.includes("basılı tut"), "basılı tutma ipucu yok");
  assert.ok(html.includes("ritmik bas"), "ritmik basma ipucu yok");
});

test("akış: açılış, oyun, sonuç ekranı ve skor bildirimi metinleri", () => {
  for (const gereken of [
    "ekran-acilis", "ekran-sonuc", "btn-basla", "btn-tekrar", "btn-yeniden-bildir",
    "Başla", "Tekrar oyna", "Tekrar dene",
    "Skor salona bildirildi", "Skor salona ulaşmadı",
    "sonuc-skor", "bildirim-durumu", "buyukada-skor"
  ]) {
    assert.ok(html.includes(gereken), gereken + " yok");
  }
});

test("Oyun içi HUD: NEFES göstergesi ve RİTİM iyi bölgesi ekranda", () => {
  for (const iz of ["NEFES", "RİTİM", "İYİ bölgede bas", "nefes-dolgu", "nefes-sayi", "iyi-bolge", "ritim-imlec", "ritim-yazi", "nefes-gosterge"]) {
    assert.ok(html.includes(iz), iz + " yok");
  }
});

test("mekanik izleri: nefes, ritim, kedi çarpma, can, zorluk, bitiş", () => {
  for (const iz of ["pedalBas", "kediEkle", "kediCarp", "zorlukAyarla", "hudYaz"]) {
    assert.ok(html.includes(iz), iz + " yok");
  }
  // ritim + nefes kuralı
  assert.ok(/const\s+iyi\s*=\s*fark\s*<=\s*zorluk\.iyiYari/.test(html), "iyi bölge kontrolü yok");
  assert.ok(/nefes\s*=\s*Math\.max\(\s*0\s*,\s*nefes\s*-\s*maliyet\s*\)/.test(html), "pedal nefes tüketimi yok");
  assert.ok(/iyi\s*\?\s*0\.8\s*:\s*1\.45/.test(html), "iyi/kötü nefes çarpanı yok");
  assert.ok(/Math\.min\(combo\s*-\s*1,\s*8\)\s*\*\s*2/.test(html), "seri bonusu formülü yok");
  assert.ok(/combo\s*\+=\s*1/.test(html), "seri artışı yok");
  assert.ok(/nefes\s*<=\s*0\s*&&\s*!tikandi/.test(html), "nefes tükenme/tıkanma yok");
  assert.ok(/nefes\s*=\s*Math\.min\(\s*100\s*,\s*nefes\s*\+\s*zorluk\.toparlanma/.test(html), "nefes toparlanması yok");
  // kedi çarpma ve can
  assert.ok(/can\s*-=\s*1/.test(html), "hasar/can azalma yok");
  assert.ok(/can\s*<=\s*0/.test(html), "can bitişi yok");
  assert.ok(/Math\.abs\(\s*k\.mesafe\s*-\s*mesafe\s*\)\s*<\s*1\.7/.test(html), "kedi çarpma mesafesi yok");
  assert.ok(/Math\.abs\(\s*k\.serit\s*-\s*serit\s*\)\s*<\s*0\.62/.test(html), "kedi şerit çakışması yok");
  // bitiş koşulları
  assert.ok(/HEDEF\s*:\s*600/.test(html), "zirve mesafesi tanımı yok");
  assert.ok(/mesafe\s*>=\s*G\.HEDEF/.test(html), "zirve bitişi yok");
  assert.ok(/stallSuresi\s*>=\s*2\.4/.test(html), "yokuşta kalma bitişi yok");
  // zorluk eğrisi
  assert.ok(/zorluk\.kediAralik\s*=\s*Math\.max\(11/.test(html), "kedi sıklığı zorlaşma eğrisi yok");
  assert.ok(/zorluk\.nefesTuketim\s*=\s*7\.5\s*\+\s*zorluk\.seviye\s*\*\s*1\.3/.test(html), "nefes tüketimi zorlaşma eğrisi yok");
  assert.ok(/zorluk\.egim\s*=\s*0\.65\s*\+\s*Math\.min\(0\.95/.test(html), "eğim zorlaşma eğrisi yok");
  assert.ok(/zorluk\.iyiYari\s*=\s*Math\.max\(0\.085/.test(html), "iyi bölge daralması yok");
  // döngü ve duraklatma
  assert.ok(/requestAnimationFrame/.test(html), "requestAnimationFrame yok");
  assert.ok(/visibilitychange/.test(html), "sekme duraklatma yok");
});

test("skor bildirimi tek çağrı korumalı, tekrar dene aynı skoru yeniden gönderir", () => {
  assert.ok(/buTurBildirildi/.test(html), "tek bildirim koruması yok");
  assert.ok(html.includes("window.parent.postMessage"), "yedek postMessage yolu yok");
  assert.ok(/yenidenBildir\s*\(/.test(html), "yeniden bildirme fonksiyonu yok");
  assert.ok(/if\s*\(!buTurBildirildi\)\s*\{\s*buTurBildirildi\s*=\s*true;\s*bildir\(\);/.test(html), "tek bildirim akışı yok");
});
