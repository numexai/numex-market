'use strict';

// Internetsiz testler: TCMB'ye hiç çıkılmaz; örnek XML ve sahte fetch kullanılır.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { Onbellek } = require('../lib/onbellek');
const { parseXml, tcmbUrl, gunGetir, bugunGetir, TODAY_URL } = require('../lib/tcmb');
const {
  tarihDogrula,
  tarihCoz,
  haftaSonuMu,
  gunAdi,
  gunEkle,
  aralikGunleri,
  tcmbYolu,
  noktaliTarihtenIso,
} = require('../lib/tarih');
const R = require('../lib/rapor');
const { panelVerisi, panelHtml, svgGrafik, sunucuBaslat, GIRIS_DOSYASI } = require('../lib/panel');

const ORNEK_XML = fs.readFileSync(path.join(__dirname, 'ornek.xml'), 'utf8');

/** Verilen tarih için örnek XML üretir (fiyat güne göre hafifçe değişir). */
function ornekXml(tarih, usd = 42.1, eur = 48.2) {
  const [y, m, d] = tarih.split('-');
  return ORNEK_XML.replace('Tarih="03.11.2026"', `Tarih="${d}.${m}.${y}"`)
    .replace('Date="11/03/2026"', `Date="${m}/${d}/${y}"`)
    .replace('<ForexSelling>42.1500</ForexSelling>', `<ForexSelling>${(usd + 0.05).toFixed(4)}</ForexSelling>`)
    .replace('<ForexSelling>48.3000</ForexSelling>', `<ForexSelling>${(eur + 0.1).toFixed(4)}</ForexSelling>`);
}

/** Sahte fetch: url → xml metni | 404 | Error fırlatacak fonksiyon. */
function sahteFetch(kaynak) {
  const cagrilar = [];
  const fn = async (url) => {
    cagrilar.push(url);
    const deger = typeof kaynak === 'function' ? kaynak(url) : kaynak[url];
    if (deger instanceof Error) throw deger;
    if (deger === 404 || deger === undefined) {
      return { ok: false, status: 404, text: async () => 'Sayfa bulunamadı' };
    }
    if (typeof deger === 'number') {
      return { ok: false, status: deger, text: async () => `HTTP ${deger}` };
    }
    return { ok: true, status: 200, text: async () => deger };
  };
  fn.cagrilar = cagrilar;
  return fn;
}

function baglam(fetchFn, bugun = '2026-11-03', onbellek = new Onbellek(':memory:')) {
  return { bugun, onbellek, fetchFn, zamanAsimi: 1000, agHatasi: null };
}

// ---------------- Ayrıştırma ----------------

test('parseXml: örnek XML tarih ve kurları doğru okur', () => {
  const sonuc = parseXml(ORNEK_XML);
  assert.equal(sonuc.tarih, '2026-11-03');
  assert.equal(sonuc.kurlar.length, 4);

  const usd = R.kurBul(sonuc.kurlar, 'USD');
  assert.equal(usd.isim, 'ABD DOLARI');
  assert.equal(usd.alis, 42.1);
  assert.equal(usd.satis, 42.15);
  assert.equal(usd.banknoteAlis, 42.05);
  assert.equal(usd.banknoteSatis, 42.2);

  const jpy = R.kurBul(sonuc.kurlar, 'JPY');
  assert.equal(jpy.birim, 100);
  assert.equal(jpy.isim, 'JAPON YENİ');
  assert.equal(jpy.banknoteAlis, null); // boş alan null olur, NaN değil

  const gbp = R.kurBul(sonuc.kurlar, 'GBP');
  assert.equal(gbp.isim, 'İNGİLİZ STERLİNİ');
  assert.equal(gbp.satis, 55.3);
});

test('parseXml: kur içermeyen veya bozuk yanıt null döner', () => {
  assert.equal(parseXml(''), null);
  assert.equal(parseXml('<html><body>Sayfa bulunamadı</body></html>'), null);
  assert.equal(parseXml('<DOVIZKURLARI></DOVIZKURLARI>'), null);
  assert.equal(parseXml(null), null);
});

test('parseXml: bugünkü gerçek TCMB yapısındaki boş ForexSelling alanını tolere eder', () => {
  const xml = `<Tarih_Date Tarih="18.12.2026"><Currency Kod="XAU" CurrencyCode="XAU"><Unit>1</Unit><Isim>ALTIN</Isim><ForexBuying/><ForexSelling/></Currency></Tarih_Date>`;
  const sonuc = parseXml(xml);
  assert.equal(sonuc.kurlar.length, 1);
  assert.equal(sonuc.kurlar[0].alis, null);
  assert.equal(sonuc.kurlar[0].satis, null);
});

// ---------------- Tarih kuralları ----------------

test('tarih doğrulama: doğru biçim kabul, yanlış biçim ve olmayan gün reddedilir', () => {
  assert.equal(tarihDogrula('2026-11-03').hata, null);
  assert.match(tarihDogrula('03.11.2026').hata, /YYYY-AA-GG/);
  assert.match(tarihDogrula('2026-11-3').hata, /YYYY-AA-GG/);
  assert.match(tarihDogrula('').hata, /YYYY-AA-GG/);
  assert.match(tarihDogrula(undefined).hata, /YYYY-AA-GG/);
  assert.match(tarihDogrula('2026-13-01').hata, /Takvimde böyle bir gün yok/);
  assert.match(tarihDogrula('2026-02-30').hata, /Takvimde böyle bir gün yok/);
  assert.match(tarihDogrula('2026-02-29').hata, /Takvimde böyle bir gün yok/); // 2026 artık yıl değil
  assert.equal(tarihDogrula('2024-02-29').hata, null);
});

test('tarihCoz: gelecek tarih anlaşılır hata verir', () => {
  const sonuc = tarihCoz('2026-12-19', '2026-12-18');
  assert.match(sonuc.hata, /Gelecek tarih/);
  assert.match(sonuc.hata, /2026-12-19/);
  assert.equal(tarihCoz('2026-12-18', '2026-12-18').hata, null);
  assert.equal(tarihCoz('2026-11-03', '2026-12-18').hata, null);
});

test('hafta sonu, gün adı, gün ekleme, aralık ve TCMB yolu', () => {
  assert.equal(haftaSonuMu('2026-11-01'), true); // Pazar
  assert.equal(haftaSonuMu('2026-11-07'), true); // Cumartesi
  assert.equal(haftaSonuMu('2026-11-02'), false); // Pazartesi
  assert.equal(gunAdi('2026-11-03'), 'Salı');
  assert.equal(gunEkle('2026-11-30', 1), '2026-12-01');
  assert.equal(gunEkle('2026-11-01', -1), '2026-10-31');
  assert.deepEqual(aralikGunleri('2026-11-01', '2026-11-03'), ['2026-11-01', '2026-11-02', '2026-11-03']);
  assert.deepEqual(aralikGunleri('2026-11-03', '2026-11-01'), []);
  assert.equal(tcmbYolu('2026-11-03'), '202611/03112026.xml');
  assert.equal(noktaliTarihtenIso('03.11.2026'), '2026-11-03');
  assert.equal(noktaliTarihtenIso('bozuk'), null);
  assert.equal(tcmbUrl('2026-12-18', '2026-12-18'), TODAY_URL);
  assert.equal(tcmbUrl('2026-11-03', '2026-12-18'), 'https://www.tcmb.gov.tr/kurlar/202611/03112026.xml');
});

// ---------------- gunGetir + önbellek + çevrimdışı ----------------

const URL_0311 = 'https://www.tcmb.gov.tr/kurlar/202611/03112026.xml';

test('gunGetir: hafta sonu internete çıkmadan "yayın yok" der ve bunu saklar', async () => {
  const f = sahteFetch({});
  const ctx = baglam(f, '2026-12-18');
  const sonuc = await gunGetir('2026-11-01', ctx); // Pazar
  assert.equal(sonuc.durum, 'yok');
  assert.equal(sonuc.neden, 'hafta sonu');
  assert.equal(f.cagrilar.length, 0);
  assert.equal(ctx.onbellek.al('2026-11-01').durum, 'yok');
});

test('gunGetir: resmi tatilde TCMB 404 dönerse "yayın yok" der (uydurmaz)', async () => {
  const f = sahteFetch({ [URL_0311]: 404 });
  const ctx = baglam(f);
  const sonuc = await gunGetir('2026-11-03', ctx);
  assert.equal(sonuc.durum, 'yok');
  assert.match(sonuc.neden, /resmi tatil/);
  assert.equal(sonuc.kurlar, undefined);
  assert.equal(f.cagrilar.length, 1);
});

test('gunGetir: aynı günü iki kez internetten çekmez', async () => {
  const f = sahteFetch({ [URL_0311]: ornekXml('2026-11-03') });
  const onbellek = new Onbellek(':memory:');
  const ctx1 = baglam(f, '2026-12-18', onbellek);
  const ilk = await gunGetir('2026-11-03', ctx1);
  assert.equal(ilk.durum, 'veri');
  assert.equal(ilk.kaynak, 'tcmb');
  assert.equal(R.kurBul(ilk.kurlar, 'USD').satis, 42.15);
  assert.equal(f.cagrilar.length, 1);

  // Yeni oturum, aynı önbellek: fetch hiç çağrılmamalı
  const ctx2 = baglam(f, '2026-12-18', onbellek);
  const ikinci = await gunGetir('2026-11-03', ctx2);
  assert.equal(ikinci.durum, 'veri');
  assert.equal(ikinci.kaynak, 'onbellek');
  assert.equal(ikinci.saklanan, true);
  assert.equal(R.kurBul(ikinci.kurlar, 'USD').satis, 42.15);
  assert.equal(f.cagrilar.length, 1, 'ikinci çağrıda fetch yapılmamalı');
});

test('gunGetir: istenen günün adresi farklı tarihli bülten döndürürse yayın yok sayar', async () => {
  const f = sahteFetch({ [URL_0311]: ornekXml('2026-11-02') });
  const ctx = baglam(f);
  const sonuc = await gunGetir('2026-11-03', ctx);
  assert.equal(sonuc.durum, 'yok');
});

test('gunGetir: internet yokken çökmez, Türkçe tek satır hata verir ve hata saklanmaz', async () => {
  const f = sahteFetch(() => new TypeError('fetch failed'));
  const ctx = baglam(f);
  const sonuc = await gunGetir('2026-11-03', ctx);
  assert.equal(sonuc.durum, 'hata');
  assert.match(sonuc.mesaj, /TCMB'ye ulaşılamadı/);
  assert.match(sonuc.mesaj, /internet yok/);
  assert.ok(sonuc.mesaj.split('\n').length === 1, 'tek satır olmalı');
  assert.equal(ctx.onbellek.al('2026-11-03'), null, 'ağ hatası önbelleğe yazılmamalı');
  assert.ok(ctx.agHatasi, 'oturum çevrimdışı işaretlenmeli');
});

test('gunGetir: ağ koptuktan sonra saklanan gün önbellekten gelir, saklanmayan gün hata verir', async () => {
  const onbellek = new Onbellek(':memory:');
  // Önce 03.11 çevrimiçi saklanır
  const cevrimici = baglam(sahteFetch({ [URL_0311]: ornekXml('2026-11-03') }), '2026-12-18', onbellek);
  await gunGetir('2026-11-03', cevrimici);

  // Sonra internet yok: 03.11 önbellekten, 04.11 hata
  const f = sahteFetch(() => new TypeError('fetch failed'));
  const cevrimdisi = baglam(f, '2026-12-18', onbellek);
  const saklanan = await gunGetir('2026-11-03', cevrimdisi);
  assert.equal(saklanan.durum, 'veri');
  assert.equal(saklanan.kaynak, 'onbellek');
  assert.equal(f.cagrilar.length, 0);

  const yok = await gunGetir('2026-11-04', cevrimdisi);
  assert.equal(yok.durum, 'hata');
  assert.match(yok.mesaj, /TCMB'ye ulaşılamadı/);
  assert.equal(f.cagrilar.length, 1);
});

test('gunGetir: TCMB 5xx dönerse hata olur, "yayın yok" denmez', async () => {
  const f = sahteFetch({ [URL_0311]: 503 });
  const ctx = baglam(f, '2026-12-18');
  const sonuc = await gunGetir('2026-11-03', ctx);
  assert.equal(sonuc.durum, 'hata');
  assert.match(sonuc.mesaj, /HTTP 503/);
});

test('bugunGetir: today.xml çekilir, saklanır, ikinci kez çekilmez', async () => {
  const xml = ornekXml('2026-11-03', 42.5, 48.9);
  const f = sahteFetch({ [TODAY_URL]: xml });
  const onbellek = new Onbellek(':memory:');
  const ctx = baglam(f, '2026-11-03', onbellek);

  const ilk = await bugunGetir(ctx);
  assert.equal(ilk.durum, 'veri');
  assert.equal(ilk.tarih, '2026-11-03');
  assert.equal(ilk.kaynak, 'tcmb');
  assert.equal(R.kurBul(ilk.kurlar, 'USD').satis, 42.55);
  assert.equal(f.cagrilar.length, 1);

  const ikinci = await bugunGetir(ctx);
  assert.equal(ikinci.kaynak, 'onbellek');
  assert.equal(f.cagrilar.length, 1);
});

test('bugunGetir: internet yoksa saklanan son veriyi kullanır ve bunu söyler', async () => {
  const onbellek = new Onbellek(':memory:');
  const cevrimici = baglam(sahteFetch({ [TODAY_URL]: ornekXml('2026-11-03') }), '2026-11-03', onbellek);
  await bugunGetir(cevrimici);

  const f = sahteFetch(() => new TypeError('fetch failed'));
  const ctx = baglam(f, '2026-11-04', onbellek);
  const sonuc = await bugunGetir(ctx);
  assert.equal(sonuc.durum, 'veri');
  assert.equal(sonuc.tarih, '2026-11-03', 'saklanan son bülten tarihi');
  assert.equal(sonuc.kaynak, 'onbellek');
  assert.match(sonuc.cevrimdisi, /TCMB'ye ulaşılamadı/);

  const satirlar = R.bugunSatirlari(sonuc).join('\n');
  assert.match(satirlar, /Saklanan son veri gösteriliyor/);
  assert.match(satirlar, /yerel önbellek/);
});

test('bugunGetir: internet yok ve saklanan veri de yoksa tek satır hata', async () => {
  const f = sahteFetch(() => new TypeError('fetch failed'));
  const ctx = baglam(f, '2026-11-03');
  const sonuc = await bugunGetir(ctx);
  assert.equal(sonuc.durum, 'hata');
  assert.match(sonuc.mesaj, /Saklanan veri de yok/);
  assert.ok(sonuc.mesaj.split('\n').length === 1);
});

// ---------------- Rapor: aralık ----------------

function ornekSonuclar() {
  return [
    { durum: 'yok', tarih: '2026-11-01', neden: 'hafta sonu', kaynak: 'takvim' },
    { durum: 'veri', tarih: '2026-11-02', kurlar: parseXml(ornekXml('2026-11-02', 42.1, 48.2)).kurlar, kaynak: 'tcmb' },
    { durum: 'veri', tarih: '2026-11-03', kurlar: parseXml(ornekXml('2026-11-03', 41.7, 48.0)).kurlar, kaynak: 'tcmb' },
    { durum: 'hata', tarih: '2026-11-04', mesaj: "TCMB'ye ulaşılamadı (fetch failed); internet yok ya da TCMB cevap vermiyor." },
    { durum: 'veri', tarih: '2026-11-05', kurlar: parseXml(ornekXml('2026-11-05', 42.6, 48.5)).kurlar, kaynak: 'tcmb' },
  ];
}

test('aralikHesapla: yayın olmayan ve alınamayan günler ortalamaya katılmaz', () => {
  const ozet = R.aralikHesapla(ornekSonuclar(), 'USD');
  // satış değerleri: 02.11 → 42.15, 03.11 → 41.75, 05.11 → 42.65
  assert.equal(ozet.adet, 3);
  assert.equal(ozet.enDusuk.tarih, '2026-11-03');
  assert.ok(Math.abs(ozet.enDusuk.satis - 41.75) < 1e-9);
  assert.equal(ozet.enYuksek.tarih, '2026-11-05');
  assert.ok(Math.abs(ozet.enYuksek.satis - 42.65) < 1e-9);
  assert.ok(Math.abs(ozet.ortalama - (42.15 + 41.75 + 42.65) / 3) < 1e-9);
  assert.equal(ozet.gunler[0].durum, 'yok');
  assert.equal(ozet.gunler[3].durum, 'hata');
});

test('aralikSatirlari: listede "yayın yok" yazar, özet satırları doğru', () => {
  const metin = R.aralikSatirlari(ornekSonuclar(), 'USD').join('\n');
  assert.match(metin, /2026-11-01\s+Pazar\s+yayın yok \(hafta sonu\)/);
  assert.match(metin, /2026-11-04\s+Çarşamba\s+alınamadı: TCMB'ye ulaşılamadı/);
  assert.match(metin, /2026-11-02\s+Pazartesi\s+42,1500/);
  assert.match(metin, /Yayın olan gün : 3 \/ 5/);
  assert.match(metin, /En düşük\s+: 41,7500\s+\(2026-11-03\)/);
  assert.match(metin, /En yüksek\s+: 42,6500\s+\(2026-11-05\)/);
  assert.match(metin, /Ortalama\s+: 42,1833/);
});

test('aralikHesapla: hiç veri yoksa ortalama null ve özet bunu söyler', () => {
  const sonuclar = [{ durum: 'yok', tarih: '2026-11-01', neden: 'hafta sonu', kaynak: 'takvim' }];
  const ozet = R.aralikHesapla(sonuclar, 'USD');
  assert.equal(ozet.adet, 0);
  assert.equal(ozet.ortalama, null);
  assert.match(R.aralikSatirlari(sonuclar, 'USD').join('\n'), /Bu aralıkta yayınlanmış kur verisi yok/);
});

// ---------------- CSV ----------------

test('csvOlustur: UTF-8 BOM, noktalı virgül, CRLF, Türkçe karakterler ve yayın yok satırı', () => {
  const csv = R.csvOlustur(ornekSonuclar());
  assert.equal(csv.charCodeAt(0), 0xfeff, 'BOM ile başlamalı');
  assert.ok(csv.includes('\r\n'), 'CRLF satır sonu olmalı');
  const satirlar = csv.slice(1).split('\r\n');
  assert.equal(satirlar[0], 'Tarih;Kod;Isim;Birim;Alis;Satis');

  const metin = csv.slice(1);
  assert.match(metin, /01\.11\.2026;;yayın yok \(hafta sonu\);;;/);
  assert.match(metin, /04\.11\.2026;;alınamadı;;;/);
  assert.match(metin, /02\.11\.2026;USD;ABD DOLARI;1;42,1;42,15/);
  assert.match(metin, /03\.11\.2026;GBP;İNGİLİZ STERLİNİ;1;55;55,3/);
  assert.match(metin, /03\.11\.2026;JPY;JAPON YENİ;100;28,15;28,31/);
});

test('csvOlustur: noktalı virgül içeren alanı tırnaklar', () => {
  const csv = R.csvOlustur([
    { durum: 'veri', tarih: '2026-11-03', kurlar: [{ kod: 'TST', isim: 'A; B', birim: 1, alis: 1.5, satis: 2.5 }] },
  ]);
  assert.match(csv, /03\.11\.2026;TST;"A; B";1;1,5;2,5/);
});

// ---------------- Panel ----------------

test('panelVerisi + panelHtml: son 30 günün grafiği ve bugünün kurları (internetsiz, sahte fetch)', async () => {
  const fetchFn = sahteFetch((url) => {
    if (url === TODAY_URL) return ornekXml('2026-11-30', 42.3, 48.4);
    const m = /\/kurlar\/(\d{4})(\d{2})\/(\d{2})(\d{2})(\d{4})\.xml$/.exec(url);
    if (!m) return 404;
    const tarih = `${m[5]}-${m[4]}-${m[3]}`;
    const gun = Number(m[3]);
    if (haftaSonuMu(tarih)) return 404;
    return ornekXml(tarih, 40 + gun * 0.05, 46 + gun * 0.05);
  });
  // mock ağ üzerinden ilerlemek için bugün = 30.11.2026, önbellek boş
  const ctx = baglam(fetchFn, '2026-11-30');
  // 30.11 için gunGetir de today.xml'i çağırsın diye bugun ile aynı tarih
  const veri = await panelVerisi(ctx, 30);

  assert.equal(veri.gunler.length, 30);
  assert.equal(veri.gunler[0], '2026-11-01');
  assert.equal(veri.gunler[29], '2026-11-30');
  assert.equal(veri.bugun.durum, 'veri');
  assert.equal(veri.bugun.tarih, '2026-11-30');

  // 1–30 Kasım 2026: hafta içi 21 gün
  assert.equal(veri.seriler.length, 2);
  assert.equal(veri.seriler[0].kod, 'USD');
  assert.equal(veri.seriler[1].kod, 'EUR');
  assert.equal(veri.seriler[0].noktalar.length, 21);
  assert.equal(veri.seriler[1].noktalar.length, 21);

  const html = panelHtml(veri);
  assert.match(html, /<meta charset="utf-8">/);
  assert.match(html, /<svg[^>]*viewBox="0 0 920 360"/);
  assert.equal((html.match(/<path d="/g) || []).length, 2, 'iki çizgi (USD + EUR)');
  assert.equal((html.match(/<circle /g) || []).length, 42, 'her veri günü için bir nokta');
  assert.match(html, /Bugünün kurları — 2026-11-30/);
  assert.match(html, /ABD DOLARI/);
  assert.ok(html.includes('USD'));
  assert.ok(html.includes('EUR'));
});

test('panel: 30 günlük pencerede ay sonu değeri üstte ve grafikte görünür', async () => {
  // Tek günlük veri ile minimum grafik üretimi
  const seriler = [
    { kod: 'USD', ad: 'USD satış', renk: '#1a5fb4', noktalar: [{ tarih: '2026-11-02', deger: 42.15 }, { tarih: '2026-11-03', deger: 42.2 }] },
    { kod: 'EUR', ad: 'EUR satış', renk: '#c64700', noktalar: [{ tarih: '2026-11-02', deger: 48.3 }, { tarih: '2026-11-03', deger: 48.35 }] },
  ];
  const gunler = ['2026-11-01', '2026-11-02', '2026-11-03'];
  const svg = svgGrafik(seriler, gunler);
  assert.match(svg, /^<svg /);
  assert.match(svg, /aria-label="Son 3 günün USD ve EUR satış kuru çizgi grafiği"/);
  assert.match(svg, /<title>2026-11-03 USD satış: 42,2000<\/title>/);
  assert.match(svg, /<title>2026-11-02 EUR satış: 48,3000<\/title>/);
  assert.equal(svgGrafik([{ kod: 'USD', noktalar: [] }], gunler), '', 'veri yoksa boş döner');
});

test('panelHtml: bugünün verisi yoksa çökmez, hata mesajını gösterir', () => {
  const html = panelHtml({
    bugun: { durum: 'hata', tarih: '2026-11-03', mesaj: "TCMB'ye ulaşılamadı (fetch failed); internet yok." },
    gunler: ['2026-11-03'],
    seriler: [
      { kod: 'USD', ad: 'USD satış', renk: '#1a5fb4', noktalar: [] },
      { kod: 'EUR', ad: 'EUR satış', renk: '#c64700', noktalar: [] },
    ],
    sonuclar: [{ durum: 'hata', tarih: '2026-11-03', mesaj: "TCMB'ye ulaşılamadı" }],
    cevrimdisi: null,
  });
  assert.match(html, /TCMB&#39;ye ulaşılamadı|TCMB'ye ulaşılamadı/);
  assert.match(html, /Bugünün kurları gösterilemiyor/);
  assert.match(html, /Grafik için yeterli kur verisi yok/);
});

// ---------------- Paket girişi: index.html + sunucu ----------------

test('paket girişi: kökte index.html var, /api/kurlar çağırır, dış kaynak kullanmaz', () => {
  assert.ok(fs.existsSync(GIRIS_DOSYASI), 'index.html paket kökünde olmalı');
  const html = fs.readFileSync(GIRIS_DOSYASI, 'utf8');
  assert.match(html, /<meta charset="utf-8">/);
  assert.match(html, /id="kartlar"/);
  assert.match(html, /id="grafik"/);
  assert.match(html, /id="tablo"/);
  assert.match(html, /fetch\('api\/kurlar'/);
  assert.match(html, /<svg viewBox/); // istemci tarafı SVG çizici gömülü
  assert.match(html, /Son 30 günün USD ve EUR satış kuru/);
  assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(html), 'index.html dış kaynak çağırmamalı');
});

test('sunucu: / index.html verir, /api/kurlar JSON, /?ssr=1 sunucu çizimi SVG, /saglik tamam', async () => {
  const fetchFn = sahteFetch((url) => {
    if (url === TODAY_URL) return ornekXml('2026-11-30', 42.3, 48.4);
    const m = /\/kurlar\/(\d{4})(\d{2})\/(\d{2})(\d{2})(\d{4})\.xml$/.exec(url);
    if (!m) return 404;
    const tarih = `${m[5]}-${m[4]}-${m[3]}`;
    return haftaSonuMu(tarih) ? 404 : ornekXml(tarih, 42, 48);
  });
  const ctx = baglam(fetchFn, '2026-11-30');
  const server = await sunucuBaslat(ctx, 0, '127.0.0.1');
  const taban = `http://127.0.0.1:${server.address().port}`;
  try {
    const giris = await fetch(`${taban}/`);
    assert.equal(giris.status, 200);
    assert.match(giris.headers.get('content-type'), /text\/html; charset=utf-8/);
    const girisHtml = await giris.text();
    assert.match(girisHtml, /id="kartlar"/);
    assert.match(girisHtml, /fetch\('api\/kurlar'/);

    const api = await fetch(`${taban}/api/kurlar`);
    assert.equal(api.status, 200);
    const veri = await api.json();
    assert.equal(veri.bugun.durum, 'veri');
    assert.equal(veri.bugun.tarih, '2026-11-30');
    assert.equal(veri.seriler.length, 2);
    assert.equal(veri.seriler[0].noktalar.length, 21);

    const ssr = await fetch(`${taban}/?ssr=1`);
    assert.equal(ssr.status, 200);
    const ssrHtml = await ssr.text();
    assert.match(ssrHtml, /<svg[^>]*viewBox="0 0 920 360"/);
    assert.match(ssrHtml, /Bugünün kurları — 2026-11-30/);

    const saglik = await fetch(`${taban}/saglik`);
    assert.deepEqual(await saglik.json(), { durum: 'tamam', bugun: '2026-11-30' });

    const yok = await fetch(`${taban}/olmayan-sayfa`);
    assert.equal(yok.status, 404);
  } finally {
    await new Promise((r) => server.close(r));
  }
});
