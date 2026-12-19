import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { URUNLER, KATEGORILER, paraYaz, urunleriSuz, sepetHesabi } from "../js/products.js";

const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("ürün kimlikleri benzersiz ve zorunlu alanlar dolu", () => {
  const kimlikler = new Set();
  for (const u of URUNLER) {
    assert.ok(u.id && !kimlikler.has(u.id), `yinelenen ya da boş id: ${u.id}`);
    kimlikler.add(u.id);
    assert.ok(u.ad && u.kisa && u.aciklama, `${u.id}: ad/kisa/aciklama eksik`);
    assert.ok(typeof u.fiyat === "number" && u.fiyat > 0, `${u.id}: fiyat geçersiz`);
    assert.ok(Array.isArray(u.ozellikler) && u.ozellikler.length >= 3, `${u.id}: en az 3 özellik olmalı`);
    assert.ok(KATEGORILER.includes(u.kategori), `${u.id}: kategori listede yok (${u.kategori})`);
  }
  assert.ok(URUNLER.length >= 8, "en az 8 ürün bekleniyor");
});

test("her ürünün fotoğrafı diskte var ve boş değil", () => {
  for (const u of URUNLER) {
    const tam = path.join(KOK, u.gorsel);
    assert.ok(existsSync(tam), `fotoğraf yok: ${u.gorsel}`);
    assert.ok(statSync(tam).size > 10_000, `fotoğraf çok küçük: ${u.gorsel}`);
  }
  const kapak = path.join(KOK, "assets/img/kapak.png");
  assert.ok(existsSync(kapak) && statSync(kapak).size > 10_000, "kapak görseli yok");
});

test("para Türkçe biçimde tam yazılır", () => {
  assert.equal(paraYaz(349), "349,00 ₺");
  assert.equal(paraYaz(1250.5), "1.250,50 ₺");
  assert.equal(paraYaz(59), "59,00 ₺");
});

test("kategori süzgeci yalnız o kategorideki ürünleri döndürür", () => {
  const ofis = urunleriSuz(URUNLER, { kategori: "Ofis" });
  assert.ok(ofis.length >= 2);
  assert.ok(ofis.every((u) => u.kategori === "Ofis"));
  assert.equal(urunleriSuz(URUNLER, { kategori: "Tümü" }).length, URUNLER.length);
  for (const k of KATEGORILER) {
    assert.ok(urunleriSuz(URUNLER, { kategori: k }).length > 0, `${k} kategorisinde ürün yok`);
  }
});

test("arama Türkçe büyük/küçük harf duyarsız ve kelime bazlı çalışır", () => {
  const defter = urunleriSuz(URUNLER, { arama: "DEFTER" });
  assert.ok(defter.some((u) => u.id === "deri-defter"));
  const sulu = urunleriSuz(URUNLER, { arama: "suluboya" });
  assert.deepEqual(sulu.map((u) => u.id), ["suluboya"]);
  assert.equal(urunleriSuz(URUNLER, { arama: "uçan balina" }).length, 0);
  // kategori + arama birlikte
  const kalem = urunleriSuz(URUNLER, { kategori: "Kalem", arama: "seti" });
  assert.deepEqual(kalem.map((u) => u.id), ["renkli-kalemler"]);
});

test("sepet hesabı adet ve tutarı doğru toplar, bilinmeyen kalemi yok sayar", () => {
  const sepet = [
    { id: "deri-defter", adet: 2 }, // 698
    { id: "yapismali-not", adet: 3 }, // 177
    { id: "olmayan-urun", adet: 5 },
    { id: "dolmakalem", adet: 0 },
  ];
  const { adet, tutar } = sepetHesabi(sepet, URUNLER);
  assert.equal(adet, 5);
  assert.equal(tutar, 698 + 177);
  assert.deepEqual(sepetHesabi([], URUNLER), { adet: 0, tutar: 0 });
});

test("index.html gerekli bağlantıları içerir ve tüm sekmeler/çipler tanımlı", () => {
  const html = readFileSync(path.join(KOK, "index.html"), "utf8");
  assert.match(html, /<html lang="tr">/);
  assert.match(html, /href="css\/style\.css"/);
  assert.match(html, /src="js\/app\.js"/);
  for (const kimlik of ["urunIzgara", "sepet", "urunPencere", "arama", "sepetAc", "bosDurum"]) {
    assert.match(html, new RegExp(`id="${kimlik}"`), `#${kimlik} index.html'de yok`);
  }
  // her kategori için bir filtre çipi var
  for (const k of ["Tümü", ...KATEGORILER]) {
    const kacisli = k.replace(/&/g, "&amp;");
    assert.ok(html.includes(`data-kategori="${kacisli}"`), `filtre çipi yok: ${k}`);
  }
  // yerel varlıklar diskte
  for (const yol of ["css/style.css", "js/app.js", "js/products.js", "assets/img/kapak.png"]) {
    assert.ok(existsSync(path.join(KOK, yol)), `dosya yok: ${yol}`);
  }
});

test("mobil uyum: kırılım noktaları, akışkan ızgara ve 44px dokunma hedefleri var", () => {
  const css = readFileSync(path.join(KOK, "css/style.css"), "utf8");
  const medyalar = css.match(/@media\s*\(max-width:\s*\d+px\)/g) ?? [];
  assert.ok(medyalar.length >= 4, `en az 4 kırılım noktası bekleniyor, bulunan: ${medyalar.length}`);
  for (const genislik of ["1024px", "900px", "820px", "640px"]) {
    assert.ok(medyalar.some((m) => m.includes(genislik)), `@media max-width: ${genislik} yok`);
  }
  // telefon: tek sütun ızgara, tam genişlik arama, akışkan başlık
  assert.match(css, /@media \(max-width: 640px\)[\s\S]*\.izgara \{ grid-template-columns: 1fr;/);
  assert.match(css, /@media \(max-width: 640px\)[\s\S]*\.arama \{ order: 4; flex: 1 0 100%; max-width: none; \}/);
  assert.match(css, /@media \(max-width: 640px\)[\s\S]*\.ust \{ position: static; \}/);
  // dokunma hedefleri: her seçicinin en az bir kuralında 44px alt sınırı olmalı
  for (const sinif of [".ekle-dugme", ".cip", ".menu a", ".sepet-dugme", ".kapat-dugme", ".sil-dugme"]) {
    const parcalar = css.split(sinif + " {").slice(1);
    assert.ok(
      parcalar.some((p) => /(?:min-)?height:\s*(?:44|48)px/.test(p.slice(0, 400))),
      `${sinif} için 44px alt sınırı yok`
    );
  }
  // sepetteki adet düğmeleri telefonda 44×44
  assert.match(css, /@media \(max-width: 640px\)[\s\S]*\.adet-kutu button \{ width: 44px; height: 44px; \}/);
  // yatay taşmayı önleyen kural: pencere ve sepet ekrana sığar
  assert.ok(css.includes("width: min(420px, 94vw)"), "sepet çekmecesi küçük ekrana sığmıyor");
  assert.ok(css.includes("width: min(var(--icerik), 92vw)"), "içerik kapsayıcısı ekrana sığmıyor");
});

test("CSS kapak görseli yolunu doğru gösterir ve tema değişkenleri tanımlı", () => {
  const css = readFileSync(path.join(KOK, "css/style.css"), "utf8");
  assert.ok(css.includes('url("../assets/img/kapak.png")'));
  for (const degisken of ["--kagit", "--murekkep", "--vurgu", "--baslik-font"]) {
    assert.ok(css.includes(degisken), `tema değişkeni yok: ${degisken}`);
  }
  assert.ok(existsSync(path.join(KOK, "assets/img/kapak.png")));
});
