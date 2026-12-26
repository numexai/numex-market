'use strict';

// Tamirhane veri katmanı: saf Node (Electron'dan bağımsız, test edilebilir).
// Veriler veri.json içinde tutulur; her değişiklik atomik yazılır, günde bir otomatik yedek alınır.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { gunMetni, simdiMetni, gunEkle, gunFarki, ayEkle } = require('./yzaman');
const { zipOlustur, zipAc } = require('./zip');

const DURUMLAR = {
  bekliyor: 'Bekliyor',
  yapiliyor: 'Yapılıyor',
  parca_bekliyor: 'Parça bekliyor',
  hazir: 'Hazır',
  teslim: 'Teslim edildi'
};

const yeniId = () => crypto.randomUUID();

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function sayi(x, varsayilan = 0) {
  const n = Number(String(x == null ? '' : x).replace(',', '.'));
  return Number.isFinite(n) ? n : varsayilan;
}

function metin(x) {
  return String(x == null ? '' : x).trim();
}

// Plakayı tek biçime getirir: "34 abc 123" -> "34ABC123"
function plakaNorm(p) {
  return metin(p).toLocaleUpperCase('tr-TR').replace(/[\s\-_.]/g, '');
}

function bosVeri() {
  return {
    surum: 1,
    ayarlar: {
      isletmeAdi: 'Oto Tamirhane',
      telefon: '',
      adres: '',
      kdvOrani: 20,
      bakimAralikKm: 10000,
      bakimAralikAy: 6,
      stokUyariSeviyesi: 3,
      fisNotu: 'Bizi tercih ettiğiniz için teşekkür ederiz.'
    },
    ustalar: [
      { id: yeniId(), ad: 'Usta 1', rol: 'usta', aktif: true },
      { id: yeniId(), ad: 'Usta 2', rol: 'usta', aktif: true },
      { id: yeniId(), ad: 'Çırak', rol: 'cirak', aktif: true }
    ],
    araclar: [],
    isler: [],
    stok: []
  };
}

class Depo {
  constructor(klasor) {
    this.klasor = klasor;
    this.veriDosyasi = path.join(klasor, 'veri.json');
    this.fotoKlasoru = path.join(klasor, 'fotograflar');
    this.yedekKlasoru = path.join(klasor, 'yedekler');
    fs.mkdirSync(this.fotoKlasoru, { recursive: true });
    fs.mkdirSync(this.yedekKlasoru, { recursive: true });
    this.veri = this._oku();
  }

  _oku() {
    if (!fs.existsSync(this.veriDosyasi)) {
      const yeni = bosVeri();
      this.veri = yeni;
      this.kaydet();
      return yeni;
    }
    try {
      const ham = JSON.parse(fs.readFileSync(this.veriDosyasi, 'utf8'));
      return this._tamamla(ham);
    } catch (e) {
      // Bozuk dosya: yanına koy, boş veriyle devam et (veriyi ezmeden)
      const kurtarma = this.veriDosyasi + '.bozuk-' + Date.now();
      try { fs.copyFileSync(this.veriDosyasi, kurtarma); } catch (_) { /* yok say */ }
      const yeni = bosVeri();
      this.veri = yeni;
      this.kaydet();
      return yeni;
    }
  }

  _tamamla(v) {
    const bos = bosVeri();
    v = v && typeof v === 'object' ? v : {};
    v.surum = v.surum || 1;
    v.ayarlar = Object.assign({}, bos.ayarlar, v.ayarlar || {});
    for (const k of ['ustalar', 'araclar', 'isler', 'stok']) {
      if (!Array.isArray(v[k])) v[k] = [];
    }
    return v;
  }

  // ---------- Kayıt / yedek ----------
  kaydet() {
    fs.mkdirSync(this.klasor, { recursive: true });
    // Günün ilk kaydından önce o günün başlangıç halini otomatik yedekle
    try {
      const gun = gunMetni();
      const oto = path.join(this.yedekKlasoru, `oto-${gun}.json`);
      if (!fs.existsSync(oto) && fs.existsSync(this.veriDosyasi)) {
        fs.copyFileSync(this.veriDosyasi, oto);
        this._eskiYedekleriSil(14);
      }
    } catch (_) { /* otomatik yedek başarısız olsa da kayıt sürer */ }

    const gecici = this.veriDosyasi + '.tmp';
    fs.writeFileSync(gecici, JSON.stringify(this.veri, null, 1), 'utf8');
    fs.renameSync(gecici, this.veriDosyasi);
  }

  _eskiYedekleriSil(gunSayisi) {
    const sinir = Date.now() - gunSayisi * 86400000;
    for (const ad of fs.readdirSync(this.yedekKlasoru)) {
      if (!ad.startsWith('oto-')) continue;
      const tam = path.join(this.yedekKlasoru, ad);
      try {
        if (fs.statSync(tam).mtimeMs < sinir) fs.unlinkSync(tam);
      } catch (_) { /* yok say */ }
    }
  }

  // Tam yedek: tek zip dosyası (veri + fotoğraflar)
  yedekAl(hedefYol) {
    const girdiler = [{ ad: 'veri.json', veri: Buffer.from(JSON.stringify(this.veri), 'utf8') }];
    if (fs.existsSync(this.fotoKlasoru)) {
      for (const ad of fs.readdirSync(this.fotoKlasoru)) {
        const tam = path.join(this.fotoKlasoru, ad);
        if (fs.statSync(tam).isFile()) girdiler.push({ ad: 'fotograflar/' + ad, veri: fs.readFileSync(tam) });
      }
    }
    const zip = zipOlustur(girdiler);
    fs.writeFileSync(hedefYol, zip);
    return { dosya: hedefYol, boyut: zip.length };
  }

  yedekGeriYukle(zipYol) {
    const icerik = zipAc(fs.readFileSync(zipYol));
    if (!icerik['veri.json']) throw new Error('Bu dosya Tamirhane yedeği değil (veri.json yok).');
    const veri = this._tamamla(JSON.parse(icerik['veri.json'].toString('utf8')));
    // Önce mevcut durumun yedeğini al ki geri yükleme de geri alınabilsin
    try { this.yedekAl(path.join(this.yedekKlasoru, `geri-yukleme-oncesi-${Date.now()}.zip`)); } catch (_) { /* yok say */ }

    fs.mkdirSync(this.fotoKlasoru, { recursive: true });
    for (const ad of fs.readdirSync(this.fotoKlasoru)) {
      const tam = path.join(this.fotoKlasoru, ad);
      if (fs.statSync(tam).isFile()) fs.unlinkSync(tam);
    }
    for (const ad of Object.keys(icerik)) {
      if (ad.startsWith('fotograflar/')) {
        const dosyaAdi = path.basename(ad);
        if (dosyaAdi) fs.writeFileSync(path.join(this.fotoKlasoru, dosyaAdi), icerik[ad]);
      }
    }
    this.veri = veri;
    this.kaydet();
    return { arac: veri.araclar.length, is: veri.isler.length, stok: veri.stok.length };
  }

  // ---------- Ayarlar / ustalar ----------
  ayarlariGuncelle(alanlar) {
    const a = this.veri.ayarlar;
    for (const k of Object.keys(alanlar)) {
      if (k in a) a[k] = alanlar[k];
    }
    a.kdvOrani = Math.max(0, sayi(a.kdvOrani, 0));
    a.bakimAralikKm = Math.max(0, sayi(a.bakimAralikKm, 0));
    a.bakimAralikAy = Math.max(0, sayi(a.bakimAralikAy, 0));
    a.stokUyariSeviyesi = Math.max(0, sayi(a.stokUyariSeviyesi, 0));
    this.kaydet();
    return a;
  }

  ustaEkle({ ad, rol = 'usta' }) {
    ad = metin(ad);
    if (!ad) throw new Error('Usta adı boş olamaz.');
    const u = { id: yeniId(), ad, rol: rol === 'cirak' ? 'cirak' : 'usta', aktif: true };
    this.veri.ustalar.push(u);
    this.kaydet();
    return u;
  }

  ustaGuncelle(id, { ad, rol, aktif }) {
    const u = this.veri.ustalar.find(x => x.id === id);
    if (!u) throw new Error('Usta bulunamadı.');
    if (ad != null) {
      if (!metin(ad)) throw new Error('Usta adı boş olamaz.');
      u.ad = metin(ad);
    }
    if (rol != null) u.rol = rol === 'cirak' ? 'cirak' : 'usta';
    if (aktif != null) u.aktif = !!aktif;
    this.kaydet();
    return u;
  }

  ustaSil(id) {
    const acikIs = this.veri.isler.some(i => i.ustaId === id && i.durum !== 'teslim');
    if (acikIs) throw new Error('Bu ustaya atanmış açık iş var; önce işleri başka ustaya devredin.');
    this.veri.ustalar = this.veri.ustalar.filter(u => u.id !== id);
    this.kaydet();
  }

  ustaAdi(id) {
    const u = this.veri.ustalar.find(x => x.id === id);
    return u ? u.ad : '—';
  }

  // ---------- Araçlar ----------
  aracBul(plaka) {
    const p = plakaNorm(plaka);
    if (!p) return null;
    return this.veri.araclar.find(a => a.plaka === p) || null;
  }

  aracKaydet(girdi) {
    const plaka = plakaNorm(girdi.plaka);
    if (!plaka) throw new Error('Plaka boş olamaz.');
    let arac = this.aracBul(plaka);
    if (!arac) {
      arac = {
        id: yeniId(), plaka, marka: '', model: '', yil: '', sahipAd: '', telefon: '', not: '',
        guncelKm: null, sonrakiBakimKm: null, sonrakiBakimTarih: null, olusturma: simdiMetni()
      };
      this.veri.araclar.push(arac);
    }
    for (const k of ['marka', 'model', 'yil', 'sahipAd', 'telefon', 'not']) {
      if (girdi[k] != null) arac[k] = metin(girdi[k]);
    }
    if (girdi.guncelKm != null && girdi.guncelKm !== '') arac.guncelKm = Math.max(0, Math.round(sayi(girdi.guncelKm)));
    if (girdi.sonrakiBakimKm != null) arac.sonrakiBakimKm = girdi.sonrakiBakimKm === '' ? null : Math.max(0, Math.round(sayi(girdi.sonrakiBakimKm)));
    if (girdi.sonrakiBakimTarih != null) arac.sonrakiBakimTarih = metin(girdi.sonrakiBakimTarih) || null;
    this.kaydet();
    return arac;
  }

  aracGecmisi(plaka) {
    const arac = this.aracBul(plaka);
    if (!arac) return null;
    const isler = this.veri.isler
      .filter(i => i.aracId === arac.id)
      .slice()
      // NUMEX-DÜZELTME (2026-12-26): Aynı saniyede açılan işlerde acilis eşit olunca sıralama rastgele kalıyordu; eşitlikte iş numarasına göre kırıyorum.
      .sort((a, b) => String(b.acilis).localeCompare(String(a.acilis)) || String(b.no).localeCompare(String(a.no)))
      .map(i => Object.assign({}, i, { hesap: this.hesap(i) }));
    return { arac, isler };
  }

  aracSil(id) {
    const arac = this.veri.araclar.find(a => a.id === id);
    if (!arac) throw new Error('Araç bulunamadı.');
    const isVar = this.veri.isler.some(i => i.aracId === id);
    if (isVar) throw new Error('Bu aracın iş kayıtları var; silinemez.');
    this.veri.araclar = this.veri.araclar.filter(a => a.id !== id);
    this.kaydet();
  }

  // ---------- İş emirleri ----------
  _isNoUret() {
    const yil = new Date().getFullYear();
    const onek = yil + '-';
    let enBuyuk = 0;
    for (const i of this.veri.isler) {
      if (String(i.no).startsWith(onek)) enBuyuk = Math.max(enBuyuk, Number(String(i.no).slice(onek.length)) || 0);
    }
    return onek + String(enBuyuk + 1).padStart(3, '0');
  }

  isBul(id) {
    const is = this.veri.isler.find(i => i.id === id);
    if (!is) throw new Error('İş emri bulunamadı.');
    return is;
  }

  isAcil({ plaka, aracId, sikayet, km, ustaId }) {
    let arac = aracId ? this.veri.araclar.find(a => a.id === aracId) : this.aracBul(plaka);
    if (!arac) throw new Error('Araç bulunamadı. Önce plakayı kaydedin.');
    sikayet = metin(sikayet);
    if (!sikayet) throw new Error('Şikâyet yazılmadan iş açılamaz.');
    km = Math.round(sayi(km, 0));
    if (km < 0) km = 0;

    const is = {
      id: yeniId(),
      no: this._isNoUret(),
      aracId: arac.id,
      sikayet,
      km,
      durum: 'bekliyor',
      ustaId: ustaId && this.veri.ustalar.some(u => u.id === ustaId) ? ustaId : null,
      acilis: simdiMetni(),
      kapanis: null,
      parcalar: [],
      iscilik: [],
      indirim: 0,
      odemeler: [],
      fotolar: [],
      notlar: ''
    };
    this.veri.isler.push(is);
    if (km > 0) arac.guncelKm = Math.max(arac.guncelKm || 0, km);
    this.kaydet();
    return is;
  }

  isGuncelle(id, alanlar) {
    const is = this.isBul(id);
    if ('sikayet' in alanlar) {
      const s = metin(alanlar.sikayet);
      if (!s) throw new Error('Şikâyet boş olamaz.');
      is.sikayet = s;
    }
    if ('km' in alanlar) {
      is.km = Math.max(0, Math.round(sayi(alanlar.km, is.km || 0)));
    }
    if ('ustaId' in alanlar) {
      is.ustaId = alanlar.ustaId && this.veri.ustalar.some(u => u.id === alanlar.ustaId) ? alanlar.ustaId : null;
    }
    if ('notlar' in alanlar) is.notlar = metin(alanlar.notlar);
    if ('indirim' in alanlar) is.indirim = Math.max(0, round2(sayi(alanlar.indirim, 0)));
    if ('aracId' in alanlar && alanlar.aracId) {
      if (!this.veri.araclar.some(a => a.id === alanlar.aracId)) throw new Error('Araç bulunamadı.');
      is.aracId = alanlar.aracId;
    }
    this.kaydet();
    return is;
  }

  isDurum(id, durum) {
    if (!DURUMLAR[durum]) throw new Error('Bilinmeyen durum: ' + durum);
    const is = this.isBul(id);
    is.durum = durum;
    if (durum === 'teslim') {
      is.kapanis = simdiMetni();
      this._bakimPlaniYaz(is);
    } else {
      is.kapanis = null;
    }
    this.kaydet();
    return is;
  }

  // Teslimde araca sonraki bakım hatırlatması yaz (km ve ay)
  _bakimPlaniYaz(is) {
    const arac = this.veri.araclar.find(a => a.id === is.aracId);
    if (!arac) return;
    const a = this.veri.ayarlar;
    const km = Math.max(is.km || 0, arac.guncelKm || 0);
    if (is.km > 0) arac.guncelKm = Math.max(arac.guncelKm || 0, is.km);
    if (a.bakimAralikKm > 0 && km > 0) arac.sonrakiBakimKm = km + a.bakimAralikKm;
    if (a.bakimAralikAy > 0) arac.sonrakiBakimTarih = ayEkle(gunMetni(), a.bakimAralikAy);
  }

  isSil(id) {
    // Parçalar stoktan düşülmüşse geri eklenir
    const is = this.isBul(id);
    for (const p of is.parcalar) {
      if (p.stokId) {
        const s = this.veri.stok.find(x => x.id === p.stokId);
        if (s) s.adet = round2(s.adet + p.adet);
      }
    }
    for (const f of is.fotolar) this._fotoDosyaSil(f.dosya);
    this.veri.isler = this.veri.isler.filter(i => i.id !== id);
    this.kaydet();
  }

  // ---------- Parçalar (stok düşümlü) ----------
  parcaEkle(isId, { stokId, ad, adet, birimFiyat, maliyet }) {
    const is = this.isBul(isId);
    adet = round2(sayi(adet, 0));
    if (adet <= 0) throw new Error('Parça adedi sıfırdan büyük olmalı.');
    let kalem;
    if (stokId) {
      const s = this.veri.stok.find(x => x.id === stokId);
      if (!s) throw new Error('Stok parçası bulunamadı.');
      kalem = {
        id: yeniId(), stokId: s.id, kod: s.kod || '', ad: s.ad, adet,
        birimFiyat: birimFiyat != null && birimFiyat !== '' ? round2(sayi(birimFiyat)) : s.satisFiyat,
        maliyet: s.alisFiyat || 0
      };
      s.adet = round2(s.adet - adet);
    } else {
      ad = metin(ad);
      if (!ad) throw new Error('Parça adı boş olamaz.');
      kalem = {
        id: yeniId(), stokId: null, kod: '', ad, adet,
        birimFiyat: round2(sayi(birimFiyat, 0)),
        maliyet: round2(sayi(maliyet, 0))
      };
    }
    is.parcalar.push(kalem);
    this.kaydet();
    return { kalem, stokAdedi: stokId ? this.veri.stok.find(x => x.id === stokId).adet : null };
  }

  parcaGuncelle(isId, kalemId, { ad, adet, birimFiyat, maliyet }) {
    const is = this.isBul(isId);
    const k = is.parcalar.find(p => p.id === kalemId);
    if (!k) throw new Error('Parça kalemi bulunamadı.');
    if (adet != null) {
      const yeniAdet = round2(sayi(adet, 0));
      if (yeniAdet <= 0) throw new Error('Parça adedi sıfırdan büyük olmalı.');
      if (k.stokId) {
        const s = this.veri.stok.find(x => x.id === k.stokId);
        if (s) s.adet = round2(s.adet + (k.adet - yeniAdet));
      }
      k.adet = yeniAdet;
    }
    if (ad != null) { const a = metin(ad); if (!a) throw new Error('Parça adı boş olamaz.'); k.ad = a; }
    if (birimFiyat != null) k.birimFiyat = round2(sayi(birimFiyat, 0));
    if (maliyet != null && !k.stokId) k.maliyet = round2(sayi(maliyet, 0));
    this.kaydet();
    return k;
  }

  parcaSil(isId, kalemId) {
    const is = this.isBul(isId);
    const k = is.parcalar.find(p => p.id === kalemId);
    if (!k) throw new Error('Parça kalemi bulunamadı.');
    if (k.stokId) {
      const s = this.veri.stok.find(x => x.id === k.stokId);
      if (s) s.adet = round2(s.adet + k.adet);
    }
    is.parcalar = is.parcalar.filter(p => p.id !== kalemId);
    this.kaydet();
  }

  // ---------- İşçilik ----------
  iscilikEkle(isId, { ad, tutar }) {
    const is = this.isBul(isId);
    ad = metin(ad);
    if (!ad) throw new Error('İşçilik açıklaması boş olamaz.');
    const kalem = { id: yeniId(), ad, tutar: round2(Math.max(0, sayi(tutar, 0))) };
    is.iscilik.push(kalem);
    this.kaydet();
    return kalem;
  }

  iscilikGuncelle(isId, kalemId, { ad, tutar }) {
    const is = this.isBul(isId);
    const k = is.iscilik.find(x => x.id === kalemId);
    if (!k) throw new Error('İşçilik kalemi bulunamadı.');
    if (ad != null) { const a = metin(ad); if (!a) throw new Error('İşçilik açıklaması boş olamaz.'); k.ad = a; }
    if (tutar != null) k.tutar = round2(Math.max(0, sayi(tutar, 0)));
    this.kaydet();
    return k;
  }

  iscilikSil(isId, kalemId) {
    const is = this.isBul(isId);
    is.iscilik = is.iscilik.filter(x => x.id !== kalemId);
    this.kaydet();
  }

  // ---------- Ödemeler ----------
  odemeEkle(isId, { tutar, yontem = 'nakit', not = '', tarih }) {
    const is = this.isBul(isId);
    tutar = round2(sayi(tutar, 0));
    if (tutar <= 0) throw new Error('Ödeme tutarı sıfırdan büyük olmalı.');
    const o = {
      id: yeniId(), tutar, yontem: metin(yontem) || 'nakit', not: metin(not),
      tarih: tarih ? String(tarih).slice(0, 10) : gunMetni(),
      kayit: simdiMetni()
    };
    is.odemeler.push(o);
    this.kaydet();
    return o;
  }

  odemeSil(isId, odemeId) {
    const is = this.isBul(isId);
    is.odemeler = is.odemeler.filter(o => o.id !== odemeId);
    this.kaydet();
  }

  // ---------- Hesap ----------
  hesap(is) {
    const s = this.veri.ayarlar;
    const parca = round2(is.parcalar.reduce((t, p) => t + round2(p.adet * p.birimFiyat), 0));
    const iscilik = round2(is.iscilik.reduce((t, i) => t + i.tutar, 0));
    const indirim = round2(Math.max(0, Math.min(is.indirim || 0, parca + iscilik)));
    const araToplam = round2(parca + iscilik - indirim);
    const kdv = round2(araToplam * (Number(s.kdvOrani) || 0) / 100);
    const toplam = round2(araToplam + kdv);
    const odenen = round2(is.odemeler.reduce((t, o) => t + o.tutar, 0));
    const kalan = round2(toplam - odenen);
    const maliyet = round2(is.parcalar.reduce((t, p) => t + round2((p.maliyet || 0) * p.adet), 0));
    return { parca, iscilik, indirim, araToplam, kdv, toplam, odenen, kalan, maliyet, kar: round2(araToplam - maliyet) };
  }

  // ---------- Stok ----------
  stokEkle({ kod = '', ad, adet = 0, alisFiyat = 0, satisFiyat = 0, kritikSeviye }) {
    ad = metin(ad);
    if (!ad) throw new Error('Parça adı boş olamaz.');
    const s = {
      id: yeniId(), kod: metin(kod), ad,
      adet: Math.max(0, round2(sayi(adet, 0))),
      alisFiyat: Math.max(0, round2(sayi(alisFiyat, 0))),
      satisFiyat: Math.max(0, round2(sayi(satisFiyat, 0))),
      kritikSeviye: kritikSeviye != null && kritikSeviye !== '' ? Math.max(0, Math.round(sayi(kritikSeviye, 0))) : null
    };
    this.veri.stok.push(s);
    this.kaydet();
    return s;
  }

  stokGuncelle(id, alanlar) {
    const s = this.veri.stok.find(x => x.id === id);
    if (!s) throw new Error('Stok parçası bulunamadı.');
    if ('ad' in alanlar) { const a = metin(alanlar.ad); if (!a) throw new Error('Parça adı boş olamaz.'); s.ad = a; }
    if ('kod' in alanlar) s.kod = metin(alanlar.kod);
    if ('adet' in alanlar) s.adet = Math.max(0, round2(sayi(alanlar.adet, 0)));
    if ('alisFiyat' in alanlar) s.alisFiyat = Math.max(0, round2(sayi(alanlar.alisFiyat, 0)));
    if ('satisFiyat' in alanlar) s.satisFiyat = Math.max(0, round2(sayi(alanlar.satisFiyat, 0)));
    if ('kritikSeviye' in alanlar) s.kritikSeviye = alanlar.kritikSeviye === '' || alanlar.kritikSeviye == null ? null : Math.max(0, Math.round(sayi(alanlar.kritikSeviye, 0)));
    this.kaydet();
    return s;
  }

  stokSil(id) {
    this.veri.stok = this.veri.stok.filter(x => x.id !== id);
    this.kaydet();
  }

  // Azalan / kritik seviyedeki parçalar
  stokUyarilari() {
    const genelEsik = Number(this.veri.ayarlar.stokUyariSeviyesi) || 0;
    return this.veri.stok.filter(s => s.adet <= (s.kritikSeviye != null ? s.kritikSeviye : genelEsik));
  }

  // ---------- Fotoğraflar ----------
  _fotoDosyaSil(dosya) {
    if (!dosya) return;
    const tam = path.join(this.fotoKlasoru, path.basename(dosya));
    try { if (fs.existsSync(tam)) fs.unlinkSync(tam); } catch (_) { /* yok say */ }
  }

  fotoEkle(isId, kaynakYol, aciklama = '') {
    const is = this.isBul(isId);
    const uzanti = (path.extname(kaynakYol) || '.jpg').toLowerCase().replace(/[^.a-z0-9]/g, '') || '.jpg';
    const id = yeniId();
    const dosya = `${isId}_${id}${uzanti}`;
    fs.copyFileSync(kaynakYol, path.join(this.fotoKlasoru, dosya));
    const foto = { id, dosya, aciklama: metin(aciklama), tarih: simdiMetni() };
    is.fotolar.push(foto);
    this.kaydet();
    return foto;
  }

  fotoSil(isId, fotoId) {
    const is = this.isBul(isId);
    const f = is.fotolar.find(x => x.id === fotoId);
    if (!f) return;
    is.fotolar = is.fotolar.filter(x => x.id !== fotoId);
    this._fotoDosyaSil(f.dosya);
    this.kaydet();
  }

  fotoYolu(dosya) {
    return path.join(this.fotoKlasoru, path.basename(dosya));
  }

  // ---------- Raporlar ----------
  gunlukOzet(gun) {
    const odemeler = [];
    for (const is of this.veri.isler) {
      for (const o of is.odemeler) {
        if (o.tarih === gun) {
          const arac = this.veri.araclar.find(a => a.id === is.aracId);
          odemeler.push({ isId: is.id, isNo: is.no, plaka: arac ? arac.plaka : '—', tutar: o.tutar, yontem: o.yontem, not: o.not });
        }
      }
    }
    const tahsilat = round2(odemeler.reduce((t, o) => t + o.tutar, 0));
    const acilanIsler = this.veri.isler.filter(i => String(i.acilis).slice(0, 10) === gun).length;
    const teslimEdilenler = this.veri.isler.filter(i => i.kapanis && String(i.kapanis).slice(0, 10) === gun);
    const teslimTutari = round2(teslimEdilenler.reduce((t, i) => t + this.hesap(i).toplam, 0));
    const yontemler = {};
    for (const o of odemeler) yontemler[o.yontem] = round2((yontemler[o.yontem] || 0) + o.tutar);
    return { gun, tahsilat, odemeler, acilanIsler, teslimEdilen: teslimEdilenler.length, teslimTutari, yontemler };
  }

  aylikOzet(yil, ay) {
    const onek = `${yil}-${String(ay).padStart(2, '0')}`;
    const kapsamdaTeslim = this.veri.isler.filter(i => i.kapanis && String(i.kapanis).slice(0, 7) === onek);

    let ciro = 0, parcaSatis = 0, parcaMaliyet = 0, iscilik = 0, kdv = 0, indirim = 0;
    const ustaBazli = {};
    const ustaBos = () => ({ ad: 'Atanmamış', isSayisi: 0, ciro: 0, iscilik: 0, parcaSatis: 0, parcaMaliyet: 0, kar: 0 });
    for (const is of kapsamdaTeslim) {
      const h = this.hesap(is);
      ciro += h.toplam;
      parcaSatis += h.parca;
      parcaMaliyet += h.maliyet;
      iscilik += h.iscilik;
      kdv += h.kdv;
      indirim += h.indirim;
      const anahtar = is.ustaId || '_yok';
      if (!ustaBazli[anahtar]) ustaBazli[anahtar] = Object.assign(ustaBos(), { ad: is.ustaId ? this.ustaAdi(is.ustaId) : 'Atanmamış' });
      const u = ustaBazli[anahtar];
      u.isSayisi++;
      u.ciro = round2(u.ciro + h.araToplam);
      u.iscilik = round2(u.iscilik + h.iscilik);
      u.parcaSatis = round2(u.parcaSatis + h.parca);
      u.parcaMaliyet = round2(u.parcaMaliyet + h.maliyet);
      u.kar = round2(u.parcaSatis + u.iscilik - u.parcaMaliyet);
    }

    // Ay içindeki tahsilat (tarih bazlı, kapanıştan bağımsız)
    let tahsilat = 0;
    for (const is of this.veri.isler) {
      for (const o of is.odemeler) if (String(o.tarih).slice(0, 7) === onek) tahsilat += o.tutar;
    }

    // Açık işlerdeki alacak
    let alacak = 0;
    for (const is of this.veri.isler) {
      const h = this.hesap(is);
      if (h.kalan > 0) alacak += h.kalan;
    }

    return {
      yil, ay, onek,
      isSayisi: kapsamdaTeslim.length,
      ciro: round2(ciro), parcaSatis: round2(parcaSatis), parcaMaliyet: round2(parcaMaliyet),
      iscilik: round2(iscilik), kdv: round2(kdv), indirim: round2(indirim),
      netKar: round2(parcaSatis + iscilik - parcaMaliyet),
      tahsilat: round2(tahsilat), alacak: round2(alacak),
      ustaBazli: Object.values(ustaBazli).sort((a, b) => b.kar - a.kar)
    };
  }

  // Borç listesi: kalanı olan işler
  borclular() {
    const liste = [];
    for (const is of this.veri.isler) {
      const h = this.hesap(is);
      if (h.kalan > 0.004) {
        const arac = this.veri.araclar.find(a => a.id === is.aracId);
        liste.push({
          isId: is.id, isNo: is.no, durum: is.durum, acilis: is.acilis, kapanis: is.kapanis,
          plaka: arac ? arac.plaka : '—', sahipAd: arac ? arac.sahipAd : '', telefon: arac ? arac.telefon : '',
          toplam: h.toplam, odenen: h.odenen, kalan: h.kalan
        });
      }
    }
    return liste.sort((a, b) => b.kalan - a.kalan);
  }

  // ---------- Bakım hatırlatıcı ----------
  bakimGelenler(bugun = gunMetni(), pencereGun = 15) {
    const sonuc = [];
    for (const a of this.veri.araclar) {
      const nedenler = [];
      let kalanGun = null;
      if (a.sonrakiBakimTarih) {
        kalanGun = gunFarki(a.sonrakiBakimTarih, bugun);
        if (kalanGun <= pencereGun) nedenler.push(kalanGun < 0 ? `${-kalanGun} gün geçti` : kalanGun === 0 ? 'Bugün' : `${kalanGun} gün kaldı`);
      }
      let kalanKm = null;
      const tahminiKm = Math.max(a.guncelKm || 0, this._sonIsKm(a.id) || 0);
      if (a.sonrakiBakimKm && tahminiKm > 0) {
        kalanKm = a.sonrakiBakimKm - tahminiKm;
        // NUMEX-DÜZELTME (2026-12-26): Tam sınırda (kalan 0 km) 'geçti' yazıyordu; 0 iken 'Bakım kmsi geldi' daha doğru.
        if (kalanKm <= 1000) nedenler.push(kalanKm < 0 ? 'Bakım km geçti' : kalanKm === 0 ? 'Bakım kmsi geldi' : `${kalanKm} km kaldı`);
      }
      if (nedenler.length) {
        sonuc.push({
          aracId: a.id, plaka: a.plaka, sahipAd: a.sahipAd, telefon: a.telefon, marka: a.marka, model: a.model,
          sonrakiBakimTarih: a.sonrakiBakimTarih, sonrakiBakimKm: a.sonrakiBakimKm, guncelKm: tahminiKm,
          kalanGun, kalanKm, nedenler
        });
      }
    }
    return sonuc.sort((a, b) => (a.kalanGun == null ? 9999 : a.kalanGun) - (b.kalanGun == null ? 9999 : b.kalanGun));
  }

  _sonIsKm(aracId) {
    let enBuyuk = 0;
    for (const i of this.veri.isler) if (i.aracId === aracId && i.km > enBuyuk) enBuyuk = i.km;
    return enBuyuk;
  }
}

module.exports = { Depo, DURUMLAR, plakaNorm, round2, sayi, metin, bosVeri };
