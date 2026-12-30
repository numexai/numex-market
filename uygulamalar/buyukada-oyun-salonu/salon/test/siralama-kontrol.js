"use strict";
// Tablo sıralaması kontrolü: diskteki kayıtlardan tabloyu BAĞIMSIZ olarak yeniden hesaplar,
// sunucunun /api/skorlar cevabıyla karşılaştırır. Fark varsa çıkış kodu 1.
// Kullanım: node salon/test/siralama-kontrol.js [--adres http://127.0.0.1:4173] [--veri salon/veri/skorlar.json] [--gun YYYY-MM-DD]
const fs = require("node:fs");
const path = require("node:path");

function argumanAl(ad, varsayilan) {
  const i = process.argv.indexOf("--" + ad);
  return i > -1 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : varsayilan;
}

const adres = argumanAl("adres", process.env.SALON_ADRESI || "http://127.0.0.1:4173");
const veriYolu = path.resolve(argumanAl("veri", path.join(__dirname, "..", "veri", "skorlar.json")));
const OYUNLAR = ["vapur", "marti", "asiklar"];
const GUNLUK_LISTE = 10;
const GENEL_LISTE = 20;

function gunAnah(h) {
  const d = new Date(h);
  const y = d.getFullYear();
  const a = String(d.getMonth() + 1).padStart(2, "0");
  const g = String(d.getDate()).padStart(2, "0");
  return `${y}-${a}-${g}`;
}

function beklenenTablo(kayitlar, gun) {
  // 1) o günün kayıtları
  const bugun = kayitlar.filter((k) => gunAnah(k.zaman) === gun);
  // 2) oyuncu başına oyunda en iyi
  const enIyi = new Map(); // `${oyuncu}|${oyun}` -> {skor, zaman}
  for (const k of bugun) {
    const anah = `${k.oyuncu}|${k.oyun}`;
    const e = enIyi.get(anah);
    if (!e || k.skor > e.skor || (k.skor === e.skor && k.zaman < e.zaman)) enIyi.set(anah, { skor: k.skor, zaman: k.zaman });
  }
  const oyunlar = {};
  for (const oyun of OYUNLAR) {
    const satirlar = [];
    for (const [anah, deger] of enIyi) {
      const [oyuncu, o] = anah.split("|");
      if (o === oyun) satirlar.push({ oyuncu, skor: deger.skor, zaman: deger.zaman });
    }
    satirlar.sort((a, b) => (b.skor - a.skor) || a.zaman.localeCompare(b.zaman) || a.oyuncu.localeCompare(b.oyuncu, "tr"));
    oyunlar[oyun] = satirlar.slice(0, GUNLUK_LISTE);
  }
  const oyuncular = new Set(bugun.map((k) => k.oyuncu));
  const genel = [];
  for (const oyuncu of oyuncular) {
    let toplam = 0;
    let sonZaman = "";
    const puanlar = {};
    for (const oyun of OYUNLAR) {
      const e = enIyi.get(`${oyuncu}|${oyun}`);
      puanlar[oyun] = e ? e.skor : 0;
      toplam += puanlar[oyun];
      if (e && e.zaman > sonZaman) sonZaman = e.zaman;
    }
    genel.push({ oyuncu, skor: toplam, oyunlar: puanlar, zaman: sonZaman });
  }
  genel.sort((a, b) => (b.skor - a.skor) || a.zaman.localeCompare(b.zaman) || a.oyuncu.localeCompare(b.oyuncu, "tr"));
  return { gun, oyunlar, genel: genel.slice(0, GENEL_LISTE), _hamSayi: bugun.length, _oyuncuSayisi: oyuncular.size };
}

function ayniMi(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

async function main() {
  const ham = JSON.parse(fs.readFileSync(veriYolu, "utf8"));
  const kayitlar = Array.isArray(ham) ? ham : ham.kayitlar;
  const api = await (await fetch(`${adres}/api/skorlar`)).json();
  if (!api.ok) {
    console.error("API hatası:", api);
    process.exit(1);
  }
  const gun = argumanAl("gun", api.gun);
  const beklenen = beklenenTablo(kayitlar, gun);
  let hata = 0;

  console.log(`Kontrol günü: ${gun} · diskte o günden ${beklenen._hamSayi} kayıt, ${beklenen._oyuncuSayisi} oyuncu · API ${api.genel.length} şampiyon listeliyor`);

  for (const oyun of OYUNLAR) {
    const b = beklenen.oyunlar[oyun];
    const g = api.oyunlar[oyun] || [];
    // 1) art arda azalan mı
    for (let i = 1; i < g.length; i++) {
      if (g[i - 1].skor < g[i].skor) {
        console.error(`SIRALAMA BOZUK: ${oyun} listesinde ${i}. skor (${g[i - 1].skor}) < ${i + 1}. skor (${g[i].skor})`);
        hata++;
      }
    }
    // 2) aynı oyuncu iki kez var mı
    const adlar = g.map((s) => s.oyuncu);
    if (new Set(adlar).size !== adlar.length) {
      console.error(`TEKRAR: ${oyun} listesinde aynı oyuncu birden çok kez var`);
      hata++;
    }
    // 3) bağımsız hesap ile birebir aynı mı
    const beklenenKisa = b.map((s) => ({ oyuncu: s.oyuncu, skor: s.skor, zaman: s.zaman }));
    const gelenKisa = g.map((s) => ({ oyuncu: s.oyuncu, skor: s.skor, zaman: s.zaman }));
    if (!ayniMi(beklenenKisa, gelenKisa)) {
      console.error(`FARK (${oyun}):\n  beklenen: ${JSON.stringify(beklenenKisa)}\n  API     : ${JSON.stringify(gelenKisa)}`);
      hata++;
    }
    console.log(`${oyun.padEnd(8)} ${g.length} satır · ilk 3: ${g.slice(0, 3).map((s) => `${s.oyuncu}=${s.skor}`).join(", ") || "—"}`);
  }

  // Genel
  const bg = beklenen.genel;
  const gg = api.genel;
  for (let i = 1; i < gg.length; i++) {
    if (gg[i - 1].skor < gg[i].skor) {
      console.error(`SIRALAMA BOZUK: genel listede ${i}. skor < ${i + 1}. skor`);
      hata++;
    }
  }
  const bgKisa = bg.map((s) => ({ oyuncu: s.oyuncu, skor: s.skor, oyunlar: s.oyunlar, zaman: s.zaman }));
  const ggKisa = gg.map((s) => ({ oyuncu: s.oyuncu, skor: s.skor, oyunlar: s.oyunlar, zaman: s.zaman }));
  if (!ayniMi(bgKisa, ggKisa)) {
    console.error(`FARK (genel):\n  beklenen: ${JSON.stringify(bgKisa)}\n  API     : ${JSON.stringify(ggKisa)}`);
    hata++;
  }
  // Genel toplamlar oyun listelerindeki en iyilerin toplamı mı (ilk 10 dışındaki oyuncular için de tutmalı, diskten doğrula)
  for (const s of gg) {
    const toplam = OYUNLAR.reduce((t, o) => t + (s.oyunlar[o] || 0), 0);
    if (toplam !== s.skor) {
      console.error(`TOPLAM TUTMUYOR: ${s.oyuncu} genel skor ${s.skor} ≠ oyunlar toplamı ${toplam}`);
      hata++;
    }
  }
  console.log(`genel    ${gg.length} satır · ilk 3: ${gg.slice(0, 3).map((s) => `${s.oyuncu}=${s.skor}`).join(", ") || "—"}`);

  if (hata === 0) {
    console.log("SONUÇ: TAMAM — tablo doğru sıralanmış, tekrar yok, toplamlar tutuyor.");
  } else {
    console.log(`SONUÇ: ${hata} sorun bulundu.`);
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error("Kontrol çalışmadı:", e);
  process.exitCode = 1;
});
