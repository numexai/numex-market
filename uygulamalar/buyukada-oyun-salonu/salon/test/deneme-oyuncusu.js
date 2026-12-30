"use strict";
// Deneme oyuncusu: 5 dakika boyunca salona rastgele skorlar gönderir.
// Kullanım: node salon/test/deneme-oyuncusu.js [--adres http://127.0.0.1:4173] [--sure 300000] [--oyuncu "Deneme Oyuncusu"]
const ADRES = process.env.SALON_ADRESI || "http://127.0.0.1:4173";

function argumanAl(ad, varsayilan) {
  const i = process.argv.indexOf("--" + ad);
  return i > -1 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : varsayilan;
}

const sunucu = argumanAl("adres", ADRES);
const sureMs = Number(argumanAl("sure", "300000"));
const anaAd = argumanAl("oyuncu", "Deneme Oyuncusu");

// Aynı "deneme" ailesinden üç oyuncu: tabloda sıralamayı anlamlı kılmak için.
const OYUNCULAR = [anaAd, anaAd + " 2", anaAd + " 3"];
const OYUNLAR = [
  { id: "vapur", maks: 500 },
  { id: "marti", maks: 800 },
  { id: "asiklar", maks: 600 },
];

function rastgeleDeger(ust) {
  return Math.floor(Math.random() * (ust + 1));
}
function bekle(ms) {
  return new Promise((c) => setTimeout(c, ms));
}

async function main() {
  const bas = Date.now();
  const bitis = bas + sureMs;
  let gonderilen = 0;
  let basarili = 0;
  let hatali = 0;
  const sayim = { vapur: 0, marti: 0, asiklar: 0 };

  console.log(`Deneme oyuncusu başladı: ${sunucu} · ${Math.round(sureMs / 1000)} sn · oyuncular: ${OYUNCULAR.join(", ")}`);

  // İlk skorlar hemen düşsün diye kısa bir bekleme, sonra 2,5–5,5 sn aralıkla
  let ilk = true;
  while (Date.now() < bitis) {
    if (!ilk) await bekle(2500 + rastgeleDeger(3000));
    ilk = false;
    if (Date.now() >= bitis) break;

    const oyun = OYUNLAR[rastgeleDeger(OYUNLAR.length - 1)];
    const oyuncu = OYUNCULAR[rastgeleDeger(OYUNCULAR.length - 1)];
    const skor = rastgeleDeger(oyun.maks);
    gonderilen++;
    try {
      const cevap = await fetch(`${sunucu}/api/skor`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ oyun: oyun.id, oyuncu, skor }),
      });
      if (cevap.status === 201) {
        basarili++;
        sayim[oyun.id]++;
        console.log(`+ ${oyun.id} · ${oyuncu} · ${skor}`);
      } else {
        hatali++;
        console.log(`! ${cevap.status} ${oyun.id} · ${oyuncu} · ${skor}`);
      }
    } catch (e) {
      hatali++;
      console.log(`! bağlantı hatası: ${e.message}`);
    }
  }

  console.log(`Deneme oyuncusu bitti: ${basarili}/${gonderilen} başarılı, ${hatali} hatalı, süre ${Math.round((Date.now() - bas) / 1000)} sn`);
  console.log(`Dağılım: vapur ${sayim.vapur}, marti ${sayim.marti}, asiklar ${sayim.asiklar}`);
  if (hatali > 0 && basarili === 0) process.exitCode = 1;
}

main();
