'use strict';
// Kazan Başı — saf iş mantığı: ödeme bölme, masa durumu, patron istatistikleri

function gunStr(d) {
  const x = d instanceof Date ? d : new Date(d);
  const y = x.getFullYear();
  const m = String(x.getMonth() + 1).padStart(2, '0');
  const g = String(x.getDate()).padStart(2, '0');
  return `${y}-${m}-${g}`;
}

function yuvarla(n) { return Math.round(n * 100) / 100; }

/** Açık (ödenmemiş) siparişler */
function acikSiparisler(db, masa) {
  return db.siparisler.filter((s) => !s.odendi && (masa == null || s.masa === masa));
}

/** Masanın açık hesabı (kuruş hassasiyetinde) */
function masaHesabi(db, masa) {
  const acik = acikSiparisler(db, masa);
  return {
    siparisler: acik,
    toplam: yuvarla(acik.reduce((t, s) => t + s.toplam, 0)),
    hazirAdet: acik.filter((s) => s.durum === 'hazir').reduce((t, s) => t + s.kalemler.reduce((a, k) => a + k.adet, 0), 0),
    bekleyenAdet: acik.filter((s) => s.durum === 'yeni' || s.durum === 'hazirlaniyor').length,
  };
}

/** Masa durumu: bos | dolu | hesap */
function masaDurumu(db, no) {
  const h = masaHesabi(db, no);
  const m = db.masalar[String(no)] || { hesapIstendi: false };
  let durum = 'bos';
  if (h.siparisler.length > 0) durum = m.hesapIstendi ? 'hesap' : 'dolu';
  return {
    no,
    durum,
    hesapIstendi: !!m.hesapIstendi && h.siparisler.length > 0,
    hazirAdet: h.hazirAdet,
    bekleyenAdet: h.bekleyenAdet,
    siparisSayisi: h.siparisler.length,
    hesap: h.toplam,
  };
}

function tumMasalar(db) {
  const sayi = (db.meta.restoran && db.meta.restoran.masaSayisi) || 40;
  const liste = [];
  for (let i = 1; i <= sayi; i++) liste.push(masaDurumu(db, i));
  return liste;
}

/**
 * Ödeme planı çıkarır (kuruş cinsinden hesaplar, tutarlar toplamı TAM kapanır).
 * mod:
 *  - "tek": tek ödeme, yöntem zorunlu
 *  - "esit": parca (2..10) eşit parça; yontem tüm parçalar için (parcalar verilirse parça başına yöntem)
 *  - "ozel": parcalar: [{ yontem, tutar }] — tutarlar toplamı hesaba eşit olmalı
 * Dönüş: [{ yontem, tutar, parcaAdet, parcaNo, tip }]
 */
function odemePlani(toplam, govde) {
  const kurus = Math.round(toplam * 100);
  const mod = govde.mod || 'tek';
  const yontemGecerli = (y) => y === 'nakit' || y === 'kart';
  const plan = [];

  if (mod === 'tek') {
    if (!yontemGecerli(govde.yontem)) throw new Hata(400, 'Ödeme yöntemi nakit ya da kart olmalı');
    plan.push({ yontem: govde.yontem, tutar: kurus / 100, parcaAdet: 1, parcaNo: 1, tip: 'tek' });
  } else if (mod === 'esit') {
    const parca = Number(govde.parca);
    if (!Number.isInteger(parca) || parca < 2 || parca > 10) throw new Hata(400, 'Bölme sayısı 2 ile 10 arasında olmalı');
    const yontemler = Array.isArray(govde.parcalar) && govde.parcalar.length === parca
      ? govde.parcalar.map((p) => p && p.yontem)
      : Array.from({ length: parca }, () => govde.yontem);
    if (!yontemler.every(yontemGecerli)) throw new Hata(400, 'Her parça için geçerli bir yöntem (nakit/kart) gerekli');
    const taban = Math.floor(kurus / parca);
    let kalan = kurus - taban * parca;
    for (let i = 0; i < parca; i++) {
      let k = taban;
      if (kalan > 0) { k += 1; kalan -= 1; }
      plan.push({ yontem: yontemler[i], tutar: k / 100, parcaAdet: parca, parcaNo: i + 1, tip: 'esit' });
    }
  } else if (mod === 'ozel') {
    if (!Array.isArray(govde.parcalar) || govde.parcalar.length < 2) throw new Hata(400, 'En az iki parça gerekli');
    let toplamK = 0;
    for (const p of govde.parcalar) {
      if (!p || !yontemGecerli(p.yontem)) throw new Hata(400, 'Her parça için geçerli bir yöntem (nakit/kart) gerekli');
      const t = Math.round(Number(p.tutar) * 100);
      if (!Number.isFinite(t) || t <= 0) throw new Hata(400, 'Parça tutarı sıfırdan büyük olmalı');
      toplamK += t;
      plan.push({ yontem: p.yontem, tutar: t / 100, parcaAdet: govde.parcalar.length, parcaNo: 0, tip: 'ozel' });
    }
    if (toplamK !== kurus) throw new Hata(400, `Parçaların toplamı hesaba eşit değil (hesap ${(kurus / 100).toFixed(2)}, girilen ${(toplamK / 100).toFixed(2)})`);
    plan.forEach((p, i) => { p.parcaNo = i + 1; });
  } else {
    throw new Hata(400, 'Geçersiz ödeme modu');
  }
  return plan;
}

class Hata extends Error {
  constructor(kod, mesaj) { super(mesaj); this.kod = kod; }
}

const SAAT_DILIMLERI = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22];

/** Bir günün patron paneli verisi */
function gunOzeti(db, gun) {
  const odemeler = db.odemeler.filter((o) => o.gun === gun);
  const siparisler = db.siparisler.filter((s) => s.gun === gun);
  const ciro = yuvarla(odemeler.reduce((t, o) => t + o.tutar, 0));
  const nakit = yuvarla(odemeler.filter((o) => o.yontem === 'nakit').reduce((t, o) => t + o.tutar, 0));
  const kart = yuvarla(odemeler.filter((o) => o.yontem === 'kart').reduce((t, o) => t + o.tutar, 0));
  const hesapSayisi = new Set(odemeler.flatMap((o) => o.siparisler)).size;

  // en çok satan 10 yemek (adet, ciro)
  const satis = new Map();
  for (const s of siparisler) {
    for (const k of s.kalemler) {
      const mevcut = satis.get(k.urunId) || { urunId: k.urunId, ad: k.ad, adet: 0, ciro: 0 };
      mevcut.adet += k.adet;
      mevcut.ciro = yuvarla(mevcut.ciro + k.birimFiyat * k.adet);
      mevcut.ad = k.ad;
      satis.set(k.urunId, mevcut);
    }
  }
  const enCok = [...satis.values()].sort((a, b) => b.adet - a.adet || b.ciro - a.ciro).slice(0, 10);

  // saatlik yoğunluk: sipariş adedi ve ciro (siparişin oluşturma saatine göre)
  const saatlikMap = new Map(SAAT_DILIMLERI.map((h) => [h, { saat: h, siparis: 0, ciro: 0 }]));
  for (const s of siparisler) {
    const h = new Date(s.olusturma).getHours();
    if (!saatlikMap.has(h)) saatlikMap.set(h, { saat: h, siparis: 0, ciro: 0 });
    const x = saatlikMap.get(h);
    x.siparis += 1;
    x.ciro = yuvarla(x.ciro + s.toplam);
  }
  const saatlik = [...saatlikMap.values()].sort((a, b) => a.saat - b.saat);

  return {
    gun,
    ciro,
    nakit,
    kart,
    siparisSayisi: siparisler.length,
    hesapSayisi,
    ortalamaHesap: hesapSayisi ? yuvarla(ciro / hesapSayisi) : 0,
    enCok,
    saatlik,
    odemeler: odemeler.sort((a, b) => (a.tarih < b.tarih ? 1 : -1)),
  };
}

/** Son 7 günün özetleri (bugün dahil edilmez ayrıca verilir) */
function gecmisGunler(db, bugun, adet = 7) {
  const kumeler = new Set(db.odemeler.map((o) => o.gun));
  const liste = [];
  const d = new Date(bugun + 'T12:00:00');
  for (let i = 1; i <= adet; i++) {
    d.setDate(d.getDate() - 1);
  }
  // bugünden geriye doğru 7 gün
  const baz = new Date(bugun + 'T12:00:00');
  for (let i = 1; i <= adet; i++) {
    const x = new Date(baz); x.setDate(baz.getDate() - i);
    const g = gunStr(x);
    const oz = gunOzeti(db, g);
    if (kumeler.has(g) || oz.siparisSayisi > 0) liste.push({ gun: g, ciro: oz.ciro, siparisSayisi: oz.siparisSayisi, hesapSayisi: oz.hesapSayisi });
  }
  return liste.reverse();
}

/** İstemci menüsüne giden ürün listesi */
function menuYayin(db) {
  return { kategoriler: db.menuler.kategoriler, urunler: db.menuler.urunler, restoran: db.meta.restoran };
}

module.exports = {
  Hata, gunStr, yuvarla, acikSiparisler, masaHesabi, masaDurumu, tumMasalar,
  odemePlani, gunOzeti, gecmisGunler, menuYayin,
};
