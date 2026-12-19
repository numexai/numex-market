'use strict';

// Komut satırı ve panel için biçimlendirme + aralık hesabı + CSV üretimi.

const { gunAdi, kisaTarih } = require('./tarih');

const ANA_KODLAR = ['USD', 'EUR', 'GBP'];

const bicim4 = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
const bicim2 = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function sayiYaz(n, basamak = 4) {
  if (n == null || !Number.isFinite(n)) return '-';
  return basamak === 2 ? bicim2.format(n) : bicim4.format(n);
}

function kurBul(kurlar, kod) {
  if (!Array.isArray(kurlar) || !kod) return null;
  const k = String(kod).toUpperCase();
  return kurlar.find((x) => x.kod === k) || null;
}

function hizala(metin, genislik, saga = false) {
  const s = String(metin ?? '');
  return saga ? s.padStart(genislik) : s.padEnd(genislik);
}

function kaynakEtiketi(sonuc) {
  switch (sonuc && sonuc.kaynak) {
    case 'onbellek': return 'yerel önbellek';
    case 'tcmb': return 'tcmb.gov.tr';
    case 'takvim': return 'takvim';
    default: return (sonuc && sonuc.kaynak) || '';
  }
}

function tabloSatirlari(kurlar, kodlar) {
  const secili = kodlar ? kurlar.filter((k) => kodlar.includes(k.kod)) : kurlar;
  const baslik = `${hizala('Kod', 5)}${hizala('İsim', 22)}${hizala('Birim', 7, true)}  ${hizala('Alış', 10, true)}  ${hizala('Satış', 10, true)}`;
  const satirlar = [baslik, '-'.repeat(baslik.length)];
  for (const k of secili) {
    satirlar.push(
      `${hizala(k.kod, 5)}${hizala(k.isim, 22)}${hizala(String(k.birim ?? 1), 7, true)}  ${hizala(sayiYaz(k.alis), 10, true)}  ${hizala(sayiYaz(k.satis), 10, true)}`
    );
  }
  return satirlar;
}

/** `bugun` komutu çıktısı. */
function bugunSatirlari(sonuc) {
  if (!sonuc || sonuc.durum !== 'veri') {
    return [sonuc?.mesaj || 'Kur verisi alınamadı.'];
  }
  const satirlar = [];
  satirlar.push(`TCMB kurları — bülten tarihi: ${sonuc.tarih} (${gunAdi(sonuc.tarih)})  [kaynak: ${kaynakEtiketi(sonuc)}]`);
  if (sonuc.bugun && sonuc.tarih !== sonuc.bugun) {
    satirlar.push(`Not: Bugün (${sonuc.bugun}) TCMB bülteni yayınlamıyor; gösterilen son bülten ${sonuc.tarih} tarihli.`);
  }
  if (sonuc.cevrimdisi) {
    satirlar.push(`Not: ${sonuc.cevrimdisi} Saklanan son veri gösteriliyor.`);
  }
  satirlar.push('');
  satirlar.push(...tabloSatirlari(sonuc.kurlar, ANA_KODLAR));
  const eksik = ANA_KODLAR.filter((k) => !kurBul(sonuc.kurlar, k));
  if (eksik.length) satirlar.push('', `Uyarı: ${eksik.join(', ')} bu bültende bulunamadı.`);
  return satirlar;
}

/** `gecmis` komutu çıktısı. */
function gecmisSatirlari(sonuc) {
  const baslik = `${sonuc.tarih} (${gunAdi(sonuc.tarih)})`;
  if (sonuc.durum === 'yok') return [`${baslik}: yayın yok (${sonuc.neden}).`];
  if (sonuc.durum === 'hata') return [`${baslik}: ${sonuc.mesaj}`];
  const satirlar = [`TCMB kurları — ${baslik}  [kaynak: ${kaynakEtiketi(sonuc)}]`, ''];
  satirlar.push(...tabloSatirlari(sonuc.kurlar));
  return satirlar;
}

/**
 * Aralık özeti: yayın olmayan / alınamayan günler ortalamaya katılmaz.
 * @param {Array<object>} sonuclar gunGetir çıktıları (tarih sırasıyla)
 * @param {string} kod kur kodu
 */
function aralikHesapla(sonuclar, kod) {
  const k = String(kod || '').toUpperCase();
  const gunler = sonuclar.map((s) => {
    if (s.durum === 'yok') return { tarih: s.tarih, durum: 'yok', neden: s.neden, kaynak: s.kaynak };
    if (s.durum === 'hata') return { tarih: s.tarih, durum: 'hata', mesaj: s.mesaj };
    const kur = kurBul(s.kurlar, k);
    if (!kur || kur.satis == null) return { tarih: s.tarih, durum: 'yok', neden: 'bu kod için satış kuru yok', kaynak: s.kaynak };
    return { tarih: s.tarih, durum: 'veri', satis: kur.satis, kaynak: s.kaynak };
  });

  const veriler = gunler.filter((g) => g.durum === 'veri');
  let enDusuk = null;
  let enYuksek = null;
  let toplam = 0;
  for (const g of veriler) {
    toplam += g.satis;
    if (!enDusuk || g.satis < enDusuk.satis) enDusuk = g;
    if (!enYuksek || g.satis > enYuksek.satis) enYuksek = g;
  }
  return {
    gunler,
    adet: veriler.length,
    enDusuk,
    enYuksek,
    ortalama: veriler.length ? toplam / veriler.length : null,
  };
}

/** `aralik` komutu çıktısı. */
function aralikSatirlari(sonuclar, kod, secenek = {}) {
  const k = String(kod || '').toUpperCase();
  const ozet = aralikHesapla(sonuclar, k);
  const ilk = sonuclar[0]?.tarih || '';
  const son = sonuclar[sonuclar.length - 1]?.tarih || '';
  const satirlar = [];

  satirlar.push(`TCMB ${k} satış kuru — ${ilk} ile ${son} arası`);
  satirlar.push('');
  satirlar.push(`${hizala('Tarih', 12)}${hizala('Gün', 12)}${hizala('Satış', 12, true)}`);
  satirlar.push('-'.repeat(36));

  for (const g of ozet.gunler) {
    const bas = `${hizala(g.tarih, 12)}${hizala(gunAdi(g.tarih), 12)}`;
    if (g.durum === 'veri') {
      const ek = secenek.cevrimdisi && g.kaynak === 'onbellek' ? '  (saklanan)' : '';
      satirlar.push(`${bas}${hizala(sayiYaz(g.satis), 12, true)}${ek}`);
    } else if (g.durum === 'yok') {
      satirlar.push(`${bas}  yayın yok (${g.neden})`);
    } else {
      satirlar.push(`${bas}  alınamadı: ${g.mesaj}`);
    }
  }

  satirlar.push('');
  if (ozet.adet === 0) {
    satirlar.push('Bu aralıkta yayınlanmış kur verisi yok.');
  } else {
    satirlar.push(`Yayın olan gün : ${ozet.adet} / ${ozet.gunler.length}`);
    satirlar.push(`En düşük      : ${sayiYaz(ozet.enDusuk.satis)}  (${ozet.enDusuk.tarih})`);
    satirlar.push(`En yüksek     : ${sayiYaz(ozet.enYuksek.satis)}  (${ozet.enYuksek.tarih})`);
    satirlar.push(`Ortalama      : ${sayiYaz(ozet.ortalama)}  (${ozet.adet} günün aritmetik ortalaması)`);
  }
  if (secenek.cevrimdisi) {
    satirlar.push('', `Not: ${secenek.cevrimdisi} Saklanan yerel veri kullanıldı.`);
  }
  return satirlar;
}

// ---------- CSV ----------

function csvAlan(v) {
  const s = v == null ? '' : String(v);
  if (/[";\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function csvSayi(n) {
  if (n == null || !Number.isFinite(n)) return '';
  return String(n).replace('.', ','); // Excel Türkçe ondalık ayracı
}

function csvTarih(iso) {
  return iso.split('-').reverse().join('.'); // GG.AA.YYYY
}

/**
 * kurlar.csv içeriği: UTF-8 BOM (Excel Türkçe karakterleri doğru okusun), ';' ayraç, CRLF satır sonu.
 */
function csvOlustur(sonuclar) {
  const satirlar = ['Tarih;Kod;Isim;Birim;Alis;Satis'];
  for (const s of sonuclar) {
    const t = csvTarih(s.tarih);
    if (s.durum === 'yok') {
      satirlar.push([t, '', `yayın yok (${s.neden})`, '', '', ''].map(csvAlan).join(';'));
      continue;
    }
    if (s.durum === 'hata') {
      satirlar.push([t, '', 'alınamadı', '', '', ''].map(csvAlan).join(';'));
      continue;
    }
    for (const k of s.kurlar) {
      satirlar.push([t, k.kod, k.isim, k.birim ?? '', csvSayi(k.alis), csvSayi(k.satis)].map(csvAlan).join(';'));
    }
  }
  return `\uFEFF${satirlar.join('\r\n')}\r\n`;
}

module.exports = {
  ANA_KODLAR,
  sayiYaz,
  kurBul,
  hizala,
  kaynakEtiketi,
  bugunSatirlari,
  gecmisSatirlari,
  aralikHesapla,
  aralikSatirlari,
  csvOlustur,
  kisaTarih,
};
