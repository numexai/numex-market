'use strict';

// TCMB açık kur verisi: XML indirme, ayrıştırma, önbellek ve çevrimdışı davranış.

const { haftaSonuMu, tcmbYolu, noktaliTarihtenIso } = require('./tarih');

const TODAY_URL = 'https://www.tcmb.gov.tr/kurlar/today.xml';
const GECMIS_TABAN = 'https://www.tcmb.gov.tr/kurlar/';
const VARSAYILAN_ZAMAN_ASIMI = 15000;
const ISTEK_BASLIKLARI = {
  'User-Agent': 'NumexKurTakip/1.0 (Node.js; TCMB acik veri)',
  Accept: 'application/xml, text/xml, */*',
};

function tcmbUrl(tarih, bugun) {
  return tarih === bugun ? TODAY_URL : GECMIS_TABAN + tcmbYolu(tarih);
}

function sayiCoz(metin) {
  if (metin == null) return null;
  const s = String(metin).trim().replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function alan(blok, ad) {
  const m = new RegExp(`<${ad}>([\\s\\S]*?)<\\/${ad}>`).exec(blok);
  return m ? m[1].trim() : null;
}

/**
 * TCMB XML'ini ayrıştırır. Dış XML paketi yok; TCMB şeması düz ve sabittir.
 * Kur içermeyen yanıt (tatil sayfası vb.) için null döner.
 * @returns {{ tarih: string|null, kurlar: Array<object> } | null}
 */
function parseXml(xml) {
  if (typeof xml !== 'string' || xml.length === 0) return null;

  let tarih = null;
  const bas = /<Tarih_Date\b([^>]*)>/.exec(xml);
  if (bas) {
    const t = /Tarih="([^"]+)"/.exec(bas[1]);
    if (t) tarih = noktaliTarihtenIso(t[1]);
  }

  const kurlar = [];
  const re = /<Currency\b([^>]*)>([\s\S]*?)<\/Currency>/g;
  let m;
  while ((m = re.exec(xml))) {
    const kodM = /Kod="([^"]+)"/.exec(m[1]) || /CurrencyCode="([^"]+)"/.exec(m[1]);
    const kod = ((kodM && kodM[1]) || alan(m[2], 'CurrencyCode') || '').trim().toUpperCase();
    if (!kod) continue;
    const alis = sayiCoz(alan(m[2], 'ForexBuying'));
    const satis = sayiCoz(alan(m[2], 'ForexSelling'));
    const birim = sayiCoz(alan(m[2], 'Unit'));
    kurlar.push({
      kod,
      isim: alan(m[2], 'Isim') || '',
      birim: birim == null ? 1 : birim,
      alis,
      satis,
      banknoteAlis: sayiCoz(alan(m[2], 'BanknoteBuying')),
      banknoteSatis: sayiCoz(alan(m[2], 'BanknoteSelling')),
    });
  }

  if (kurlar.length === 0) return null;
  return { tarih, kurlar };
}

/** Hata nesnesini tek satırlık Türkçe nedene çevirir. */
function hataMetni(e) {
  if (!e) return 'bilinmeyen hata';
  const ad = e.name || '';
  if (ad === 'TimeoutError' || ad === 'AbortError') return 'zaman aşımı';
  const mesaj = e.message || String(e);
  const neden = e.cause && (e.cause.code || e.cause.message);
  if (neden && !mesaj.includes(neden)) return `${mesaj} (${neden})`;
  return mesaj;
}

async function xmlIste(url, ctx) {
  const zamanAsimi = ctx.zamanAsimi ?? VARSAYILAN_ZAMAN_ASIMI;
  const yanit = await ctx.fetchFn(url, {
    signal: AbortSignal.timeout(zamanAsimi),
    headers: ISTEK_BASLIKLARI,
    redirect: 'follow',
  });
  return yanit;
}

/**
 * Belirli bir günün kurları. Sıra: önbellek → hafta sonu (internetsiz) → TCMB → yayın yok / hata.
 * Dönen nesne: { durum: 'veri' | 'yok' | 'hata', tarih, ... }
 */
async function gunGetir(tarih, ctx) {
  const onbellek = ctx.onbellek;

  // 1) Aynı günü iki kez internetten çekme.
  const kayit = onbellek ? onbellek.al(tarih) : null;
  if (kayit) {
    if (kayit.durum === 'veri') {
      return { durum: 'veri', tarih, kurlar: kayit.kurlar, kaynak: 'onbellek', saklanan: true, cekilme: kayit.cekilme };
    }
    return { durum: 'yok', tarih, neden: kayit.neden || 'yayın yok', kaynak: 'onbellek', saklanan: true };
  }

  // 2) Hafta sonu: TCMB yayınlamaz; uydurmuyoruz, interneti de yormuyoruz.
  if (haftaSonuMu(tarih)) {
    if (onbellek) onbellek.kaydet(tarih, { durum: 'yok', neden: 'hafta sonu' });
    return { durum: 'yok', tarih, neden: 'hafta sonu', kaynak: 'takvim' };
  }

  // 3) Bu oturumda ağ koptuysa tekrar denemeyiz; çağıran saklanan veriye bakar.
  if (ctx.agHatasi) {
    return { durum: 'hata', tarih, mesaj: ctx.agHatasi };
  }

  // 4) TCMB'den çek.
  const url = tcmbUrl(tarih, ctx.bugun);
  let yanit;
  try {
    yanit = await xmlIste(url, ctx);
  } catch (e) {
    const mesaj = `TCMB'ye ulaşılamadı (${hataMetni(e)}); internet yok ya da TCMB cevap vermiyor.`;
    ctx.agHatasi = mesaj;
    return { durum: 'hata', tarih, mesaj };
  }

  if (yanit.status === 404) {
    const neden = 'resmi tatil ya da yayın günü değil';
    if (onbellek) onbellek.kaydet(tarih, { durum: 'yok', neden });
    return { durum: 'yok', tarih, neden, kaynak: 'tcmb' };
  }

  let xml;
  try {
    if (!yanit.ok) throw new Error(`TCMB HTTP ${yanit.status} döndürdü`);
    xml = await yanit.text();
  } catch (e) {
    const mesaj = `TCMB'ye ulaşılamadı (${hataMetni(e)}); internet yok ya da TCMB cevap vermiyor.`;
    ctx.agHatasi = mesaj;
    return { durum: 'hata', tarih, mesaj };
  }

  const ayrik = parseXml(xml);
  if (!ayrik) {
    const neden = 'TCMB bu gün için kur yayınlamamış';
    if (onbellek) onbellek.kaydet(tarih, { durum: 'yok', neden });
    return { durum: 'yok', tarih, neden, kaynak: 'tcmb' };
  }

  if (ayrik.tarih && ayrik.tarih !== tarih) {
    // İstenen günün adresi başka bir bülten döndürdü: bu gün için yayın yok say.
    const neden = 'TCMB bu gün için kur yayınlamamış';
    if (onbellek) onbellek.kaydet(tarih, { durum: 'yok', neden });
    return { durum: 'yok', tarih, neden, kaynak: 'tcmb' };
  }

  if (onbellek) onbellek.kaydet(tarih, { durum: 'veri', kurlar: ayrik.kurlar, xmlTarih: ayrik.tarih });
  return { durum: 'veri', tarih, kurlar: ayrik.kurlar, kaynak: 'tcmb' };
}

/**
 * Bugünün kurları (today.xml). Önbellekte bugün varsa internetten çekmez.
 * İnternet yoksa saklanan en son veriyi kullanır ve bunu 'cevrimdisi' alanında söyler.
 */
async function bugunGetir(ctx) {
  const bugun = ctx.bugun;
  const onbellek = ctx.onbellek;

  const mevcut = onbellek ? onbellek.al(bugun) : null;
  if (mevcut && mevcut.durum === 'veri') {
    return { durum: 'veri', tarih: bugun, bugun, kurlar: mevcut.kurlar, kaynak: 'onbellek', saklanan: true };
  }

  let hata = null;
  try {
    const yanit = await xmlIste(TODAY_URL, ctx);
    if (!yanit.ok) throw new Error(`TCMB HTTP ${yanit.status} döndürdü`);
    const ayrik = parseXml(await yanit.text());
    if (!ayrik) throw new Error('TCMB yanıtı kur içermiyor');
    const bultenTarih = ayrik.tarih || bugun;
    // Bugünün bülteni değilse (hafta sonu/tatil) bültenin kendi tarihine yaz: aynı bülteni iki kez çekmeyiz.
    if (onbellek) onbellek.kaydet(bultenTarih, { durum: 'veri', kurlar: ayrik.kurlar, xmlTarih: ayrik.tarih });
    return { durum: 'veri', tarih: bultenTarih, bugun, kurlar: ayrik.kurlar, kaynak: 'tcmb' };
  } catch (e) {
    hata = `TCMB'ye ulaşılamadı (${hataMetni(e)}); internet yok ya da TCMB cevap vermiyor.`;
  }

  const son = onbellek ? onbellek.sonVeri(bugun) : null;
  if (son) {
    return {
      durum: 'veri',
      tarih: son.tarih,
      bugun,
      kurlar: son.kurlar,
      kaynak: 'onbellek',
      saklanan: true,
      cevrimdisi: hata,
    };
  }
  return { durum: 'hata', tarih: bugun, bugun, mesaj: `${hata} Saklanan veri de yok.` };
}

module.exports = {
  TODAY_URL,
  GECMIS_TABAN,
  parseXml,
  tcmbUrl,
  hataMetni,
  gunGetir,
  bugunGetir,
};
