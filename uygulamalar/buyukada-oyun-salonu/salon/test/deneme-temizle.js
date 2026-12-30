"use strict";
// Deneme oyuncusu skorlarını siler (adı "Deneme Oyuncusu" ile başlayan HER oyuncu) ve kalan tabloyu döker.
// Kullanım: node salon/test/deneme-temizle.js [--adres http://127.0.0.1:4173] [--onek "Deneme Oyuncusu"]
function argumanAl(ad, varsayilan) {
  const i = process.argv.indexOf("--" + ad);
  return i > -1 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : varsayilan;
}

const adres = argumanAl("adres", process.env.SALON_ADRESI || "http://127.0.0.1:4173");
const onek = argumanAl("onek", "Deneme Oyuncusu");

async function main() {
  const once = await (await fetch(`${adres}/api/skorlar`)).json();
  const adaylar = new Set();
  for (const liste of Object.values(once.oyunlar || {})) for (const s of liste) if (s.oyuncu.startsWith(onek)) adaylar.add(s.oyuncu);
  for (const s of once.genel || []) if (s.oyuncu.startsWith(onek)) adaylar.add(s.oyuncu);
  // Tabloda görünmeyen (bugünkü listeye girmemiş) deneme adlarını da kapsa: tek oyuncu adı + " 2", " 3"
  adaylar.add(onek);
  for (const ek of [" 2", " 3"]) adaylar.add(onek + ek);

  let toplamSilinen = 0;
  for (const ad of adaylar) {
    const cevap = await fetch(`${adres}/api/skorlar?oyuncu=${encodeURIComponent(ad)}`, { method: "DELETE" });
    const v = await cevap.json();
    if (v.ok && v.silinen > 0) console.log(`silindi: ${ad} → ${v.silinen} kayıt`);
    toplamSilinen += v.silinen || 0;
  }
  console.log(`Toplam silinen kayıt: ${toplamSilinen}`);

  const sonra = await (await fetch(`${adres}/api/skorlar`)).json();
  console.log(`Gün: ${sonra.gun}`);
  for (const oyun of ["vapur", "marti", "asiklar"]) {
    const l = sonra.oyunlar[oyun] || [];
    console.log(`  ${oyun.padEnd(8)}: ${l.map((s) => `${s.oyuncu}=${s.skor}`).join(", ") || "—"}`);
  }
  console.log(`  genel   : ${sonra.genel.map((s) => `${s.oyuncu}=${s.skor}`).join(", ") || "—"}`);
}

main().catch((e) => {
  console.error("Temizlik çalışmadı:", e.message);
  process.exitCode = 1;
});
