"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createServer, gunAnahtari, gunlukTablo } = require("../server.js");

function geciciDepo() {
  const klasor = fs.mkdtempSync(path.join(os.tmpdir(), "buyukada-test-"));
  return path.join(klasor, "skorlar.json");
}

async function sunucuBaslat(secenek = {}) {
  const sunucu = createServer({ dosya: geciciDepo(), ...secenek });
  await new Promise((cozum) => sunucu.listen(0, "127.0.0.1", cozum));
  const adres = `http://127.0.0.1:${sunucu.address().port}`;
  return { sunucu, adres };
}

async function skorGonder(adres, govde) {
  const cevap = await fetch(`${adres}/api/skor`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof govde === "string" ? govde : JSON.stringify(govde),
  });
  return { durum: cevap.status, govde: await cevap.json() };
}

test("sağlık ucu üç oyunu ve varlık durumunu bildirir", async () => {
  const { sunucu, adres } = await sunucuBaslat();
  try {
    const cevap = await fetch(`${adres}/api/saglik`);
    assert.equal(cevap.status, 200);
    const veri = await cevap.json();
    assert.equal(veri.ok, true);
    assert.deepEqual(Object.keys(veri.oyunlar).sort(), ["asiklar", "marti", "vapur"]);
    for (const oyun of ["vapur", "marti", "asiklar"]) {
      assert.equal(typeof veri.oyunlar[oyun].var, "boolean");
      assert.equal(veri.oyunlar[oyun].yol, `/${oyun}/`);
    }
  } finally {
    sunucu.close();
  }
});

test("geçerli skor 201 ile kaydedilir; ad temizlenir, skor yuvarlanır", async () => {
  const { sunucu, adres } = await sunucuBaslat();
  try {
    const a = await skorGonder(adres, { oyun: "vapur", oyuncu: "  Ayşe   Nazlı  ", skor: 12.6 });
    assert.equal(a.durum, 201);
    assert.equal(a.govde.ok, true);
    assert.equal(a.govde.skor.oyuncu, "Ayşe Nazlı");
    assert.equal(a.govde.skor.skor, 13);
    assert.equal(a.govde.skor.oyun, "vapur");
    assert.match(a.govde.skor.zaman, /^\d{4}-\d{2}-\d{2}T/);
    assert.ok(a.govde.skor.id);

    const uzunAd = await skorGonder(adres, { oyun: "marti", oyuncu: "x".repeat(60), skor: 0 });
    assert.equal(uzunAd.govde.skor.oyuncu.length, 24);

    const adsiz = await skorGonder(adres, { oyun: "asiklar", skor: 5 });
    assert.equal(adsiz.durum, 201);
    assert.equal(adsiz.govde.skor.oyuncu, "Misafir");

    const metinSkor = await skorGonder(adres, { oyun: "vapur", oyuncu: "Ali", skor: "40" });
    assert.equal(metinSkor.durum, 201);
    assert.equal(metinSkor.govde.skor.skor, 40);
  } finally {
    sunucu.close();
  }
});

test("geçersiz gövdeler 400 döner ve kaydedilmez", async () => {
  const { sunucu, adres } = await sunucuBaslat();
  try {
    const kotu = [
      { oyun: "satranç", oyuncu: "Ali", skor: 10 },
      { oyuncu: "Ali", skor: 10 },
      { oyun: "vapur", oyuncu: "Ali", skor: -1 },
      { oyun: "vapur", oyuncu: "Ali", skor: "abc" },
      { oyun: "vapur", oyuncu: "Ali", skor: null },
      { oyun: "vapur", oyuncu: "Ali", skor: 1e12 },
      { oyun: "vapur", oyuncu: "Ali" },
    ];
    for (const govde of kotu) {
      const c = await skorGonder(adres, govde);
      assert.equal(c.durum, 400, JSON.stringify(govde));
      assert.equal(c.govde.ok, false);
    }
    const bozuk = await skorGonder(adres, "{bozuk json");
    assert.equal(bozuk.durum, 400);
    const saglik = await (await fetch(`${adres}/api/saglik`)).json();
    assert.equal(saglik.kayitSayisi, 0);
  } finally {
    sunucu.close();
  }
});

test("günün en iyileri: oyuncu başına en iyi, azalan sıra, genel toplam, dünkü skorlar girmez", async () => {
  const { sunucu, adres } = await sunucuBaslat();
  try {
    // Vapur: Ali 50, Ali 90 (en iyi 90), Ayşe 90 (eşitlikte önce başaran üstte), Can 30
    await skorGonder(adres, { oyun: "vapur", oyuncu: "Ali", skor: 50 });
    await new Promise((r) => setTimeout(r, 15));
    await skorGonder(adres, { oyun: "vapur", oyuncu: "Ayşe", skor: 90 });
    await new Promise((r) => setTimeout(r, 15));
    await skorGonder(adres, { oyun: "vapur", oyuncu: "Ali", skor: 90 });
    await skorGonder(adres, { oyun: "vapur", oyuncu: "Can", skor: 30 });
    // Martı: Ayşe 40, Ali 10
    await skorGonder(adres, { oyun: "marti", oyuncu: "Ayşe", skor: 40 });
    await skorGonder(adres, { oyun: "marti", oyuncu: "Ali", skor: 10 });
    // Dünkü skor: listeye girmemeli (doğrudan depoya yazılır)
    const dun = new Date();
    dun.setDate(dun.getDate() - 1);
    sunucu.depo.kayitlar.push({ id: "dun-1", oyun: "vapur", oyuncu: "Dünkü", skor: 9999, zaman: dun.toISOString() });

    const tablo = await (await fetch(`${adres}/api/skorlar`)).json();
    assert.equal(tablo.ok, true);
    assert.equal(tablo.gun, gunAnahtari());

    assert.deepEqual(
      tablo.oyunlar.vapur.map((s) => [s.oyuncu, s.skor]),
      [["Ayşe", 90], ["Ali", 90], ["Can", 30]]
    );
    assert.deepEqual(
      tablo.oyunlar.marti.map((s) => [s.oyuncu, s.skor]),
      [["Ayşe", 40], ["Ali", 10]]
    );
    assert.deepEqual(tablo.oyunlar.asiklar, []);

    // Genel: Ayşe 90+40=130, Ali 90+10=100, Can 30
    assert.deepEqual(
      tablo.genel.map((s) => [s.oyuncu, s.skor, s.oyunlar.vapur, s.oyunlar.marti, s.oyunlar.asiklar]),
      [["Ayşe", 130, 90, 40, 0], ["Ali", 100, 90, 10, 0], ["Can", 30, 30, 0, 0]]
    );
    // Her liste kendi içinde azalan
    for (const liste of [tablo.oyunlar.vapur, tablo.oyunlar.marti, tablo.genel]) {
      for (let i = 1; i < liste.length; i++) assert.ok(liste[i - 1].skor >= liste[i].skor);
    }
  } finally {
    sunucu.close();
  }
});

test("gunlukTablo saf fonksiyonu: eşit toplamda önce tamamlayan üstte", () => {
  const gun = "2026-12-29";
  const kayitlar = [
    { id: "1", oyun: "vapur", oyuncu: "Bora", skor: 50, zaman: "2026-12-29T10:00:00.000Z" },
    { id: "2", oyun: "marti", oyuncu: "Bora", skor: 50, zaman: "2026-12-29T10:05:00.000Z" },
    { id: "3", oyun: "vapur", oyuncu: "Cem", skor: 60, zaman: "2026-12-29T11:00:00.000Z" },
    { id: "4", oyun: "marti", oyuncu: "Cem", skor: 40, zaman: "2026-12-29T11:30:00.000Z" },
  ];
  const t = gunlukTablo(kayitlar, gun);
  assert.deepEqual(t.genel.map((s) => [s.oyuncu, s.skor]), [["Bora", 100], ["Cem", 100]]);
  assert.ok(t.genel[0].zaman <= t.genel[1].zaman);
});

test("DELETE /api/skorlar?oyuncu= yalnız o oyuncuyu siler", async () => {
  const { sunucu, adres } = await sunucuBaslat();
  try {
    await skorGonder(adres, { oyun: "vapur", oyuncu: "Deneme", skor: 10 });
    await skorGonder(adres, { oyun: "marti", oyuncu: "Deneme", skor: 20 });
    await skorGonder(adres, { oyun: "vapur", oyuncu: "Gerçek", skor: 30 });

    const eksik = await fetch(`${adres}/api/skorlar`, { method: "DELETE" });
    assert.equal(eksik.status, 400);

    const c = await fetch(`${adres}/api/skorlar?oyuncu=${encodeURIComponent("Deneme")}`, { method: "DELETE" });
    assert.equal(c.status, 200);
    const v = await c.json();
    assert.equal(v.silinen, 2);

    const tablo = await (await fetch(`${adres}/api/skorlar`)).json();
    assert.deepEqual(tablo.genel.map((s) => s.oyuncu), ["Gerçek"]);
    assert.equal(tablo.oyunlar.marti.length, 0);
  } finally {
    sunucu.close();
  }
});

test("eşzamanlı 12 skor gönderimi kaybolmadan kaydedilir", async () => {
  const { sunucu, adres } = await sunucuBaslat();
  try {
    const sonuclar = await Promise.all(
      Array.from({ length: 12 }, (_, i) => skorGonder(adres, { oyun: "vapur", oyuncu: `Oyuncu${i}`, skor: i * 5 }))
    );
    assert.ok(sonuclar.every((s) => s.durum === 201));
    const saglik = await (await fetch(`${adres}/api/saglik`)).json();
    assert.equal(saglik.kayitSayisi, 12);
    // Diske de yazılmış ve tekrar okunabilir
    const disk = JSON.parse(fs.readFileSync(sunucu.depo.dosya, "utf8"));
    assert.equal(disk.kayitlar.length, 12);
  } finally {
    sunucu.close();
  }
});

test("statik yollar: salon sayfası, bilinmeyen oyun sayfası, API 404 JSON", async () => {
  const { sunucu, adres } = await sunucuBaslat();
  try {
    const ana = await fetch(`${adres}/`);
    assert.equal(ana.status, 200);
    assert.match(ana.headers.get("content-type"), /text\/html/);

    // Test ortamında kökte oyun klasörleri olmayabilir: ya 200 HTML ya 404 HTML
    for (const oyun of ["vapur", "marti", "asiklar"]) {
      const c = await fetch(`${adres}/${oyun}/`);
      assert.match(c.headers.get("content-type"), /text\/html/);
      assert.ok(c.status === 200 || c.status === 404);
    }

    const apiYok = await fetch(`${adres}/api/olmayan`);
    assert.equal(apiYok.status, 404);
    assert.equal((await apiYok.json()).ok, false);

    const yolDisi = await fetch(`${adres}/salon/assets/../server.js`);
    assert.equal(yolDisi.status, 404);

    const sayfa = await fetch(`${adres}/sayfa-yok`);
    assert.equal(sayfa.status, 404);

    // Bozuk yüzde kodlaması sunucuyu çökertmeden 400 dönmeli, ardından sunucu yaşamaya devam etmeli
    const bozukKodlama = await fetch(`${adres}/%E0`, { headers: { Accept: "*/*" } });
    assert.equal(bozukKodlama.status, 400);
    const sonra = await fetch(`${adres}/api/saglik`);
    assert.equal(sonra.status, 200);
    assert.equal((await sonra.json()).ok, true);
  } finally {
    sunucu.close();
  }
});
