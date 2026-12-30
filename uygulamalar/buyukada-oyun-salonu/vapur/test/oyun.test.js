"use strict";
// Vapur oyunu sözleşme testleri — çalıştır: node --test vapur/test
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

test("vapur/index.html tek teslim dosyası olarak var", () => {
  assert.ok(fs.existsSync(HTML_YOLU), "vapur/index.html yok");
  assert.ok(html.length > 5000, "index.html beklenenden kısa");
  assert.ok(/<!doctype html>/i.test(html), "doctype yok");
  assert.ok(/<html[^>]*\blang=["']tr["']/i.test(html), "lang=tr yok");
  assert.ok(/<meta[^>]+charset=["']?utf-8/i.test(html), "charset utf-8 yok");
  assert.ok(/<title>[^<]*Vapur/i.test(html), "başlıkta oyun adı yok");
});

test("klasörde yalnız index.html, test/ ve package.json var", () => {
  const girisler = fs.readdirSync(KOK);
  for (const g of girisler) {
    assert.ok(g === "index.html" || g === "test" || g === "package.json", "beklenmeyen dosya/klasör: " + g);
  }
  // teslim edilen tek oyun dosyası: vapur/ kökünde tek .html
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
});

test("sözleşme izleri: OYUN_ID, /api/skor, buyukada-skor, __buyukada", () => {
  assert.ok(/const\s+OYUN_ID\s*=\s*["']vapur["']/.test(html), 'OYUN_ID = "vapur" yok');
  assert.ok(html.includes("/api/skor"), "/api/skor yok");
  assert.ok(html.includes("buyukada-skor"), "buyukada-skor yok");
  assert.ok(html.includes("buyukada_oyuncu"), "buyukada_oyuncu yok");
  assert.ok(html.includes("window.__buyukada"), "window.__buyukada yok");
  assert.ok(/fetch\(\s*["']\/api\/skor["']/.test(html), "fetch /api/skor yok");
  assert.ok(/method:\s*["']POST["']/.test(html), "POST yok");
  assert.ok(/Math\.max\(\s*0\s*,\s*Math\.round\(/.test(html), "skor tam sayıya yuvarlanmıyor");
});

test("satır içi script sözdizimi node --check ile geçerli", () => {
  const parcalar = scriptParcalari();
  assert.ok(parcalar.length >= 1, "satır içi script yok");
  assert.ok(parcalar.every((p) => p.trim().length > 100), "boş/kısa script");
  const gecici = path.join(os.tmpdir(), "vapur-test-" + process.pid + "-" + Date.now() + ".js");
  try {
    fs.writeFileSync(gecici, parcalar.join("\n;\n"), "utf8");
    const sonuc = spawnSync(process.execPath, ["--check", gecici], { encoding: "utf8" });
    assert.equal(sonuc.status, 0, "node --check hatası:\n" + (sonuc.stderr || sonuc.stdout));
  } finally {
    try { fs.unlinkSync(gecici); } catch (e) {}
  }
});

test("test kancası window.__buyukada beklenen yüzeyi taşıyor", () => {
  const bas = html.indexOf("window.__buyukada =");
  assert.ok(bas >= 0, "window.__buyukada ataması yok");
  const kod = html.slice(bas, bas + 700);
  assert.ok(/surum\s*:\s*1/.test(kod), "surum: 1 yok");
  for (const ad of ["durum", "skor", "basla", "bitir"]) {
    assert.ok(new RegExp("\\b" + ad + "\\s*\\(").test(kod), "__buyukada." + ad + " yok");
  }
  for (const d of ['"hazir"', '"oyunda"', '"bitti"']) {
    assert.ok(html.includes(d), d + " durum değeri yok");
  }
});

test("klavye ve dokunma dinleyicileri var", () => {
  assert.ok(/addEventListener\(\s*["']keydown["']/.test(html), "keydown yok");
  assert.ok(/addEventListener\(\s*["']keyup["']/.test(html), "keyup yok");
  assert.ok(/addEventListener\(\s*["']pointerdown["']/.test(html), "pointerdown yok");
  assert.ok(/addEventListener\(\s*["']pointerup["']/.test(html), "pointerup yok");
  assert.ok(/addEventListener\(\s*["']pointercancel["']/.test(html), "pointercancel yok");
  assert.ok(/touch-action\s*:\s*none/.test(html), "touch-action: none yok");
  for (const kodAd of ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD", "Enter"]) {
    assert.ok(html.includes(kodAd), kodAd + " tuş eşlemesi yok");
  }
});

test("dokunma düğmeleri en az 44px ve dört yön var", () => {
  const m = html.match(/\.tus\s*\{[^}]*min-height\s*:\s*(\d+)px/);
  assert.ok(m, ".tus min-height kuralı yok");
  assert.ok(Number(m[1]) >= 44, "düğme yüksekliği 44px altında");
  assert.ok(/min-width\s*:\s*(\d+)px/.test(html), "min-width kuralı yok");
  const dugmeler = [...html.matchAll(/data-tus="([a-z]+)"/g)].map((x) => x[1]);
  for (const yon of ["yukari", "asagi", "ileri", "geri"]) {
    assert.ok(dugmeler.includes(yon), yon + " düğmesi yok");
  }
  assert.ok(html.includes("basılı tut"), "basılı tutma ipucu yok");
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

test("mekanik izleri: rüzgâr, akıntı, can, turlar, döngü, sekme duraklatma", () => {
  for (const iz of ["ruzgarGuc", "akintiGuc"]) {
    assert.ok(html.includes(iz), iz + " yok");
  }
  assert.ok(/ruzgarGuc\s*=\s*Math\.min\(270/.test(html), "rüzgâr şiddetlenme eğrisi yok");
  assert.ok(/akintiGuc\s*=\s*Math\.min\(130/.test(html), "akıntı şiddetlenme eğrisi yok");
  assert.ok(/Math\.max\(74,\s*190\s*-\s*16/.test(html), "boşluk daralma eğrisi yok");
  assert.ok(/can\s*-=\s*1/.test(html), "hasar/can azalma yok");
  assert.ok(/can\s*<=\s*0/.test(html), "can bitişi yok");
  assert.ok(/requestAnimationFrame/.test(html), "requestAnimationFrame yok");
  assert.ok(/visibilitychange/.test(html), "sekme duraklatma yok");
  assert.ok(/tur\s*\+=\s*1/.test(html), "tur ilerlemesi yok");
  assert.ok(/yanasti\s*\(/.test(html), "yanaşma fonksiyonu yok");
  assert.ok(/carpma\s*\(/.test(html), "çarpma fonksiyonu yok");
});

test("skor bildirimi tek çağrı korumalı, tekrar dene aynı skoru yeniden gönderir", () => {
  assert.ok(/buTurBildirildi/.test(html), "tek bildirim koruması yok");
  assert.ok(html.includes("window.parent.postMessage"), "yedek postMessage yolu yok");
});
