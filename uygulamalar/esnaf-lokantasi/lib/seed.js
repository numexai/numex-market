'use strict';
// Kazan Başı — menü tanımı ve örnek gün tohumu (7 günlük geçmiş + bugünün açık masaları)

const KATEGORILER = [
  { id: 'corbalar', ad: 'Çorbalar', aciklama: 'Kazanın başında kaynayan sıcak başlangıçlar' },
  { id: 'ana-yemekler', ad: 'Ana Yemekler', aciklama: 'Bakır tencerede ağır ağır pişen ev yemekleri' },
  { id: 'zeytinyaglilar', ad: 'Zeytinyağlılar', aciklama: 'Vitrinde bekleyen günlük zeytinyağlılar' },
  { id: 'tatlilar', ad: 'Tatlılar', aciklama: 'Yemeğin üstüne bir tatlı, bir çay' },
  { id: 'icecekler', ad: 'İçecekler', aciklama: 'Soğuk ve sıcak içecekler' },
];

// fiyatlar TL (tam porsiyon), yarimFiyat: null ise yarım porsiyon yok
const URUNLER = [
  // Çorbalar
  { id: 'mercimek', kategori: 'corbalar', ad: 'Mercimek Çorbası', aciklama: 'Tereyağı ve nane kokulu günlük kırmızı mercimek çorbası', fiyat: 70, yarimFiyat: 45 },
  { id: 'ezogelin', kategori: 'corbalar', ad: 'Ezogelin Çorbası', aciklama: 'Bulgur, mercimek ve nane ile kıvamında', fiyat: 75, yarimFiyat: 50 },
  { id: 'tavuksuyu', kategori: 'corbalar', ad: 'Tavuk Suyu Çorba', aciklama: 'Didik didik tavuk, şehriye ve havuç', fiyat: 85, yarimFiyat: 55 },
  { id: 'iskembe', kategori: 'corbalar', ad: 'İşkembe Çorbası', aciklama: 'Sarımsaklı sirkesi ve pul biberi ile', fiyat: 110, yarimFiyat: 75 },
  // Ana yemekler
  { id: 'kurufasulye', kategori: 'ana-yemekler', ad: 'Kuru Fasulye', aciklama: 'Düdüklüde pişmiş dermason fasulye, pilavı yanında', fiyat: 165, yarimFiyat: 110 },
  { id: 'etlinohut', kategori: 'ana-yemekler', ad: 'Etli Nohut', aciklama: 'Kuzu etiyle ağır ağır pişen nohut', fiyat: 175, yarimFiyat: 115 },
  { id: 'tavuksote', kategori: 'ana-yemekler', ad: 'Tavuk Sote', aciklama: 'Tavuk göğsü, biber, domates ve soğan sotesi', fiyat: 190, yarimFiyat: 125 },
  { id: 'etsote', kategori: 'ana-yemekler', ad: 'Et Sote', aciklama: 'Dana kuşbaşı, tereyağında sebze sotesi', fiyat: 235, yarimFiyat: 155 },
  { id: 'karniyarik', kategori: 'ana-yemekler', ad: 'Karnıyarık', aciklama: 'Kıymalı iç harçla doldurulmuş patlıcan', fiyat: 185, yarimFiyat: 125 },
  { id: 'izmirkofte', kategori: 'ana-yemekler', ad: 'İzmir Köfte', aciklama: 'Patatesli, biberli, domates soslu ızgara köfte', fiyat: 195, yarimFiyat: 130 },
  { id: 'tavuksis', kategori: 'ana-yemekler', ad: 'Tavuk Şiş', aciklama: 'Izgara tavuk şiş, pilav ve közlenmiş biber ile', fiyat: 210, yarimFiyat: 140 },
  { id: 'danakavurma', kategori: 'ana-yemekler', ad: 'Dana Kavurma', aciklama: 'Bakır tavada dana kavurma, soğan ve biberle', fiyat: 265, yarimFiyat: 175 },
  // Zeytinyağlılar
  { id: 'yapraksarma', kategori: 'zeytinyaglilar', ad: 'Yaprak Sarma', aciklama: 'İnce sarılmış, limonlu zeytinyağlı sarma', fiyat: 145, yarimFiyat: 95 },
  { id: 'barbunya', kategori: 'zeytinyaglilar', ad: 'Zeytinyağlı Barbunya', aciklama: 'Havuç ve patatesli pilaki usulü barbunya', fiyat: 130, yarimFiyat: 85 },
  { id: 'imambayildi', kategori: 'zeytinyaglilar', ad: 'İmam Bayıldı', aciklama: 'Bol soğanlı, sarımsaklı zeytinyağlı patlıcan', fiyat: 140, yarimFiyat: 95 },
  { id: 'tazefasulye', kategori: 'zeytinyaglilar', ad: 'Zeytinyağlı Taze Fasulye', aciklama: 'Domates ve sarımsakla ağır ağır pişmiş taze fasulye', fiyat: 125, yarimFiyat: 85 },
  { id: 'enginar', kategori: 'zeytinyaglilar', ad: 'Zeytinyağlı Enginar', aciklama: 'Havuç, patates ve dereotu ile enginar kalbi', fiyat: 150, yarimFiyat: 100 },
  { id: 'mucver', kategori: 'zeytinyaglilar', ad: 'Mücver', aciklama: 'Yoğurtlu, dereotlu kabak mücveri', fiyat: 120, yarimFiyat: 80 },
  // Tatlılar
  { id: 'sutlac', kategori: 'tatlilar', ad: 'Fırın Sütlaç', aciklama: 'Fırında kabuğu kararmış, tarçınlı sütlaç', fiyat: 85, yarimFiyat: 60 },
  { id: 'baklava', kategori: 'tatlilar', ad: 'Antep Fıstıklı Baklava', aciklama: 'Günlük açılmış ince yufka, bol fıstık', fiyat: 140, yarimFiyat: 95 },
  { id: 'kunefe', kategori: 'tatlilar', ad: 'Künefe', aciklama: 'Sıcak servis, bol peynirli, fıstıklı', fiyat: 150, yarimFiyat: 100 },
  { id: 'revani', kategori: 'tatlilar', ad: 'Revani', aciklama: 'Şerbetli irmik keki, hindistan cevizli', fiyat: 95, yarimFiyat: 65 },
  { id: 'kadayif', kategori: 'tatlilar', ad: 'Tel Kadayıf', aciklama: 'Ceviz dolgulu, şerbetli tel kadayıf', fiyat: 110, yarimFiyat: 75 },
  { id: 'kazandibi', kategori: 'tatlilar', ad: 'Kazandibi', aciklama: 'Karamelli, tavuk göğsü kıvamında', fiyat: 90, yarimFiyat: 60 },
  // İçecekler (yarım yok)
  { id: 'ayran', kategori: 'icecekler', ad: 'Ayran', aciklama: 'Buz gibi, bol köpüklü', fiyat: 35, yarimFiyat: null },
  { id: 'salgam', kategori: 'icecekler', ad: 'Şalgam Suyu', aciklama: 'Acılı, havuçlu', fiyat: 35, yarimFiyat: null },
  { id: 'limonata', kategori: 'icecekler', ad: 'Limonata', aciklama: 'Günlük sıkılmış, naneli', fiyat: 55, yarimFiyat: null },
  { id: 'cay', kategori: 'icecekler', ad: 'Türk Çayı', aciklama: 'İnce belli bardakta tavşan kanı', fiyat: 20, yarimFiyat: null },
  { id: 'kahve', kategori: 'icecekler', ad: 'Türk Kahvesi', aciklama: 'Közde pişmiş, lokum eşliğinde', fiyat: 45, yarimFiyat: null },
  { id: 'gazoz', kategori: 'icecekler', ad: 'Gazoz', aciklama: 'Cam şişe, limonlu', fiyat: 40, yarimFiyat: null },
];

const NOTLAR = ['soğansız', 'acısız', 'az tuzlu', 'yağsız', 'pilavsız', 'ekstra limon', 'yanına yoğurt', 'porsiyon büyük olsun'];

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gunStr(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const g = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${g}`;
}

function geceYarisi(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
function ekleDakika(d, dk) { return new Date(d.getTime() + dk * 60000); }
function ayniGun(deger, h, m, sn = 0) {
  const x = new Date(deger); x.setHours(h, m, sn, 0); return x;
}

function buildSeed(now = new Date()) {
  const rnd = mulberry32(20261217);
  const restoran = {
    ad: 'Kazan Başı',
    slogan: 'Esnaf Lokantası · 1987’den beri aynı ocak, aynı lezzet',
    adres: 'Çarşı Caddesi No: 14, Merkez',
    telefon: '0212 555 14 14',
    masaSayisi: 40,
  };

  const urunler = URUNLER.map((u) => ({ ...u, resim: `assets/menu/${u.id}.png`, mevcut: true }));
  const urunById = new Map(urunler.map((u) => [u.id, u]));

  const masalar = {};
  for (let i = 1; i <= 40; i++) masalar[String(i)] = { hesapIstendi: false };

  const db = {
    meta: { surum: 1, olusturma: now.toISOString(), tohum: now.toISOString(), restoran },
    sayac: { siparis: 1000, odeme: 0 },
    menuler: { kategoriler: KATEGORILER, urunler },
    masalar,
    siparisler: [],
    odemeler: [],
  };

  function yeniKalem(urun, porsiyon, adet, not) {
    const birim = porsiyon === 'yarim' && urun.yarimFiyat != null ? urun.yarimFiyat : urun.fiyat;
    return { urunId: urun.id, ad: urun.ad, porsiyon, birimFiyat: birim, adet, not: not || '' };
  }
  function kalemToplam(k) { return Math.round(k.birimFiyat * k.adet * 100) / 100; }
  function siparisToplam(kalemler) { return Math.round(kalemler.reduce((t, k) => t + kalemToplam(k), 0) * 100) / 100; }

  function siparisEkle(o) {
    db.sayac.siparis += 1;
    const kod = String(db.sayac.siparis);
    const kalemler = o.kalemler;
    const sip = {
      id: 's-' + kod,
      kod,
      masa: o.masa,
      durum: o.durum,
      not: o.not || '',
      kalemler,
      toplam: siparisToplam(kalemler),
      olusturma: o.olusturma.toISOString(),
      hazirlamaBaslama: o.hazirlamaBaslama ? o.hazirlamaBaslama.toISOString() : null,
      hazirOlma: o.hazirOlma ? o.hazirOlma.toISOString() : null,
      teslim: o.teslim ? o.teslim.toISOString() : null,
      odendi: !!o.odendi,
      gun: gunStr(o.olusturma),
    };
    db.siparisler.push(sip);
    return sip;
  }

  function odemeEkle(o) {
    db.sayac.odeme += 1;
    const od = {
      id: 'o-' + db.sayac.odeme,
      masa: o.masa,
      tutar: o.tutar,
      yontem: o.yontem,
      tip: o.tip || 'tek',
      parcaAdet: o.parcaAdet || 1,
      parcaNo: o.parcaNo || 1,
      siparisler: o.siparisler,
      tarih: o.tarih.toISOString(),
      gun: gunStr(o.tarih),
    };
    db.odemeler.push(od);
    return od;
  }

  // ---- Geçmiş 7 gün: dolu bir gün gibi, saatlik yoğunluk ağırlıklı ----
  const saatAgirlik = { 11: 2, 12: 9, 13: 10, 14: 5, 15: 1, 16: 1, 17: 2, 18: 4, 19: 8, 20: 7, 21: 3 };
  const saatler = Object.keys(saatAgirlik).map(Number);
  const toplamAgirlik = saatler.reduce((t, s) => t + saatAgirlik[s], 0);
  function saatSec() {
    let r = rnd() * toplamAgirlik;
    for (const s of saatler) { r -= saatAgirlik[s]; if (r <= 0) return s; }
    return 13;
  }
  const popülerHavuz = [
    'mercimek', 'mercimek', 'ezogelin', 'tavuksuyu', 'kurufasulye', 'kurufasulye', 'etlinohut', 'tavuksote',
    'etsote', 'karniyarik', 'izmirkofte', 'tavuksis', 'danakavurma', 'yapraksarma', 'barbunya', 'imambayildi',
    'tazefasulye', 'enginar', 'mucver', 'sutlac', 'baklava', 'kunefe', 'revani', 'kadayif', 'kazandibi',
    'ayran', 'salgam', 'limonata', 'cay', 'kahve', 'gazoz', 'cay', 'ayran',
  ];
  function rastgeleKalemler() {
    const adetKalem = 1 + Math.floor(rnd() * 3); // 1-3 kalem
    const secilen = new Set();
    const kalemler = [];
    for (let i = 0; i < adetKalem; i++) {
      let id = popülerHavuz[Math.floor(rnd() * popülerHavuz.length)];
      let deneme = 0;
      while (secilen.has(id) && deneme++ < 5) id = popülerHavuz[Math.floor(rnd() * popülerHavuz.length)];
      secilen.add(id);
      const urun = urunById.get(id);
      const yarimVar = urun.yarimFiyat != null;
      const porsiyon = yarimVar && rnd() < 0.18 ? 'yarim' : 'tam';
      const adet = urun.kategori === 'icecekler' ? 1 + Math.floor(rnd() * 2) : (rnd() < 0.22 ? 2 : 1);
      const not = rnd() < 0.15 ? NOTLAR[Math.floor(rnd() * NOTLAR.length)] : '';
      kalemler.push(yeniKalem(urun, porsiyon, adet, not));
    }
    return kalemler;
  }

  for (let g = 7; g >= 1; g--) {
    const gun = geceYarisi(now);
    gun.setDate(gun.getDate() - g);
    const siparisAdedi = 34 + Math.floor(rnd() * 16); // 34-49 sipariş
    for (let i = 0; i < siparisAdedi; i++) {
      const saat = saatSec();
      const dakika = Math.floor(rnd() * 60);
      const olusturma = ayniGun(gun, saat, dakika);
      const kalemler = rastgeleKalemler();
      const sip = siparisEkle({
        masa: 1 + Math.floor(rnd() * 40),
        durum: 'teslim',
        kalemler,
        olusturma,
        hazirlamaBaslama: ekleDakika(olusturma, 1 + Math.floor(rnd() * 3)),
        hazirOlma: ekleDakika(olusturma, 6 + Math.floor(rnd() * 8)),
        teslim: ekleDakika(olusturma, 10 + Math.floor(rnd() * 10)),
        odendi: true,
      });
      const odemeZamani = ekleDakika(new Date(sip.teslim), 8 + Math.floor(rnd() * 25));
      const yontem = rnd() < 0.55 ? 'nakit' : 'kart';
      if (rnd() < 0.1) {
        // ikiye bölerek ödeme
        const kurus = Math.round(sip.toplam * 100);
        const ilk = Math.floor(kurus / 2);
        const ikinci = kurus - ilk;
        const y2 = rnd() < 0.5 ? 'nakit' : 'kart';
        odemeEkle({ masa: sip.masa, tutar: ilk / 100, yontem, tip: 'esit', parcaAdet: 2, parcaNo: 1, siparisler: [sip.id], tarih: odemeZamani });
        odemeEkle({ masa: sip.masa, tutar: ikinci / 100, yontem: y2, tip: 'esit', parcaAdet: 2, parcaNo: 2, siparisler: [sip.id], tarih: ekleDakika(odemeZamani, 1) });
      } else {
        odemeEkle({ masa: sip.masa, tutar: sip.toplam, yontem, tip: 'tek', parcaAdet: 1, parcaNo: 1, siparisler: [sip.id], tarih: odemeZamani });
      }
    }
  }

  // ---- Bugün: kapanmış hesaplar (ciro başlangıcı) ----
  const bugunKapanan = [
    { dk: 95, masa: 2, idler: ['mercimek', 'kurufasulye', 'ayran'], yontem: 'nakit' },
    { dk: 78, masa: 8, idler: ['tavuksuyu', 'tavuksote', 'limonata', 'sutlac'], yontem: 'kart' },
    { dk: 61, masa: 11, idler: ['ezogelin', 'karniyarik', 'cay'], yontem: 'nakit' },
    { dk: 46, masa: 17, idler: ['yapraksarma', 'etlinohut', 'ayran', 'baklava'], yontem: 'kart' },
    { dk: 31, masa: 23, idler: ['iskembe', 'kurufasulye', 'gazoz'], yontem: 'nakit' },
  ];
  for (const k of bugunKapanan) {
    const olusturma = ekleDakika(now, -k.dk - 22);
    const kalemler = k.idler.map((id) => yeniKalem(urunById.get(id), 'tam', 1, ''));
    const sip = siparisEkle({
      masa: k.masa, durum: 'teslim', kalemler, olusturma,
      hazirlamaBaslama: ekleDakika(olusturma, 2), hazirOlma: ekleDakika(olusturma, 9), teslim: ekleDakika(olusturma, 14), odendi: true,
    });
    odemeEkle({ masa: k.masa, tutar: sip.toplam, yontem: k.yontem, tip: 'tek', parcaAdet: 1, parcaNo: 1, siparisler: [sip.id], tarih: ekleDakika(now, -k.dk) });
  }

  // ---- Bugün: açık masalar ve mutfakta bekleyen siparişler ----
  function acikSiparis(o) {
    const kalemler = o.kalemler.map(([id, porsiyon, adet, not]) => yeniKalem(urunById.get(id), porsiyon || 'tam', adet || 1, not || ''));
    const olusturma = ekleDakika(now, -o.dk);
    const sip = siparisEkle({
      masa: o.masa, durum: o.durum, kalemler, olusturma, not: o.not || '',
      hazirlamaBaslama: o.hazirlamaDk != null ? ekleDakika(olusturma, o.hazirlamaDk) : null,
      hazirOlma: o.hazirDk != null ? ekleDakika(olusturma, o.hazirDk) : null,
      teslim: o.teslimDk != null ? ekleDakika(olusturma, o.teslimDk) : null,
      odendi: false,
    });
    return sip;
  }

  // Masa 3 — yeni
  acikSiparis({ masa: 3, durum: 'yeni', dk: 2, kalemler: [['mercimek', 'tam', 2], ['ayran', null, 2]] });
  // Masa 5 — yeni, 17 dakikadır bekliyor (kırmızı yanmalı)
  acikSiparis({ masa: 5, durum: 'yeni', dk: 17, kalemler: [['kurufasulye', 'tam', 1, 'soğansız'], ['sutlac', 'tam', 1]] });
  // Masa 7 — hazırlanıyor
  acikSiparis({ masa: 7, durum: 'hazirlaniyor', dk: 13, hazirlamaDk: 2, kalemler: [['izmirkofte', 'tam', 1], ['limonata', null, 2]] });
  // Masa 12 — hazır (garsonu bekliyor)
  acikSiparis({ masa: 12, durum: 'hazir', dk: 19, hazirlamaDk: 1, hazirDk: 11, kalemler: [['tavuksis', 'tam', 1], ['ayran', null, 1]] });
  // Masa 24 — yeni, küçük
  acikSiparis({ masa: 24, durum: 'yeni', dk: 1, kalemler: [['ayran', null, 1]] });
  // Masa 31 — hazırlanıyor
  acikSiparis({ masa: 31, durum: 'hazirlaniyor', dk: 9, hazirlamaDk: 3, kalemler: [['yapraksarma', 'tam', 1], ['enginar', 'tam', 1]] });
  // Masa 9 — teslim edilmiş, hesap açık
  acikSiparis({ masa: 9, durum: 'teslim', dk: 28, hazirlamaDk: 2, hazirDk: 10, teslimDk: 14, kalemler: [['karniyarik', 'tam', 1], ['baklava', 'tam', 1], ['cay', null, 2]] });
  // Masa 15 — hesap istendi
  acikSiparis({ masa: 15, durum: 'teslim', dk: 34, hazirlamaDk: 2, hazirDk: 9, teslimDk: 13, kalemler: [['etsote', 'tam', 1], ['revani', 'tam', 1], ['gazoz', null, 1]] });
  db.masalar['15'].hesapIstendi = true;
  // Masa 20 — iki sipariş: biri teslim, biri hazır
  acikSiparis({ masa: 20, durum: 'teslim', dk: 40, hazirlamaDk: 2, hazirDk: 8, teslimDk: 12, kalemler: [['mercimek', 'tam', 1], ['etlinohut', 'tam', 1]] });
  acikSiparis({ masa: 20, durum: 'hazir', dk: 6, hazirlamaDk: 1, hazirDk: 4, kalemler: [['kunefe', 'tam', 1], ['kahve', null, 1]] });

  return db;
}

module.exports = { buildSeed, KATEGORILER, URUNLER, gunStr };
