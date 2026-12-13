'use strict';

// Aidat ve gecikme hesabının tek kaynağı.
// Aylık aidat: 750 TL. Ödenmemiş her ay için aylık aidatın %5'i gecikme farkı.

const AYLIK_AIDAT = 750;
const GECIKME_ORANI = 0.05;

const AY_ADLARI = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
];

function ayAdi(ay) {
  return AY_ADLARI[ay - 1] || String(ay);
}

function para(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

// Yılın bitmiş (son ödeme ayına kadar) aylarının listesi.
function tahakkukAylari(yil, sonAy) {
  const liste = [];
  for (let ay = 1; ay <= sonAy; ay++) liste.push({ yil, ay });
  return liste;
}

/**
 * Bir dairenin bir yıl içindeki durumunu hesaplar.
 * @param {object} p
 * @param {number[]} p.odenenAylar  - Ödemesi girilmiş ay numaraları (1-12)
 * @param {number}   p.yil
 * @param {number}   p.sonAy        - Son tahakkuk ayı (bu aya kadar borç işler)
 * @param {number}   [p.aylikAidat]
 * @returns {{aylar: Array, borc: number, odenen: number, gecikme: number, gecikmisAySayisi: number}}
 */
function daireDurumu({ odenenAylar = [], yil, sonAy, aylikAidat = AYLIK_AIDAT }) {
  const odenen = new Set(odenenAylar.filter((a) => a >= 1 && a <= sonAy));
  const aylar = tahakkukAylari(yil, sonAy).map(({ ay }) => {
    const odendi = odenen.has(ay);
    const gecikme = odendi ? 0 : para(aylikAidat * GECIKME_ORANI);
    return {
      ay,
      ayAdi: ayAdi(ay),
      aidat: aylikAidat,
      odendi,
      gecikme,
      toplam: odendi ? aylikAidat : para(aylikAidat + gecikme)
    };
  });

  const gecikmisler = aylar.filter((a) => !a.odendi);
  return {
    aylar,
    borc: para(gecikmisler.reduce((t, a) => t + a.toplam, 0)),
    odenen: para(aylar.filter((a) => a.odendi).length * aylikAidat),
    gecikme: para(gecikmisler.reduce((t, a) => t + a.gecikme, 0)),
    gecikmisAySayisi: gecikmisler.length
  };
}

/**
 * Yıl özeti: toplanan aidat, giderler, kasa.
 * @param {object} p
 * @param {Array<{ay:number}>} p.odemeler
 * @param {Array<{tutar:number}>} p.giderler
 * @param {Array} p.daireDurumlari  - her biri {borc, gecikme} içerir
 */
function yilOzeti({ odemeler, giderler, daireDurumlari, aylikAidat = AYLIK_AIDAT }) {
  const toplanan = para(odemeler.length * aylikAidat);
  const harcanan = para(giderler.reduce((t, g) => t + (Number(g.tutar) || 0), 0));
  const bekleyen = para(daireDurumlari.reduce((t, d) => t + d.borc, 0));
  const gecikmeFarki = para(daireDurumlari.reduce((t, d) => t + d.gecikme, 0));
  return {
    toplanan,
    harcanan,
    kasa: para(toplanan - harcanan),
    bekleyen,
    gecikmeFarki
  };
}

module.exports = {
  AYLIK_AIDAT,
  GECIKME_ORANI,
  AY_ADLARI,
  ayAdi,
  para,
  daireDurumu,
  yilOzeti
};
