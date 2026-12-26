'use strict';
// Beyaz Düş — saf iş kuralları (dosya/sunucu bağımsız; testler buradan koşar)

const AY_ADLARI = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

const AKTIF_DURUMLAR = ['rezerve', 'hazir', 'teslim'];
const DURUM_ADLARI = {
  rezerve: 'Rezerve',
  hazir: 'Hazır',
  teslim: 'Teslim edildi',
  iade: 'İade edildi',
  iptal: 'İptal (vazgeçti)'
};

function tarihGecerliMi(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, a, g] = s.split('-').map(Number);
  const d = new Date(Date.UTC(y, a - 1, g));
  return d.getUTCFullYear() === y && d.getUTCMonth() === a - 1 && d.getUTCDate() === g;
}

function aralikKesiyor(a1, a2, b1, b2) {
  return a1 <= b2 && b1 <= a2;
}

function odenenToplam(kayit) {
  return (kayit.tahsilatlar || []).reduce((t, x) => t + (Number(x.tutar) || 0), 0);
}

function kalanHesapla(kayit) {
  return Math.max(0, (Number(kayit.toplam) || 0) - odenenToplam(kayit));
}

// Aday kayıt bu elbiseyle çakışıyor mu?
// - Aktif satış kaydı (iptal değil) elbiseyi tamamen kilitler (satış da kiralık da açılamaz).
// - Satış adayı: yalnız elbiseyi hâlâ tutan kiralık kayıtlar engeller — elbise müşteride (teslim)
//   ya da ileri tarihli (iadesi bugünden önce değil). Kiradan dönmüş (iade) elbise satılabilir.
// - İki kiralık kayıt [teslim, iade] aralıkları kesişirse çakışır (uçlar dahil).
// - İptal edilmiş kayıtlar yer tutmaz; iade edilmiş kayıtlar geçmiş tarihleri için yer tutar.
function cakismaBul(kayitlar, aday, bugun) {
  const b1 = aday.teslimTarihi;
  const b2 = aday.tur === 'kiralik' ? (aday.iadeTarihi || aday.teslimTarihi) : aday.teslimTarihi;
  for (const k of kayitlar) {
    if (k.id === aday.id) continue;
    if (k.elbiseId !== aday.elbiseId) continue;
    if (k.durum === 'iptal') continue;
    if (k.tur === 'satis') return { cakisan: k, neden: 'Bu elbise bir satış kaydında (rezerve ya da satıldı).' };
    if (aday.tur === 'satis') {
      if (k.durum === 'iade') continue; // kiradan dönmüş: elbise mağazada, satışı engellemez
      const ileriTarihli = k.durum === 'teslim' || !bugun || (k.iadeTarihi || k.teslimTarihi) >= bugun;
      if (ileriTarihli) {
        return {
          cakisan: k,
          neden: k.durum === 'teslim'
            ? 'Bu elbise hâlâ müşteride (kiralama teslimde), önce iade alınmalı.'
            : `Bu elbise üzerinde ileri tarihli kiralama kaydı var (${k.teslimTarihi} – ${k.iadeTarihi}).`
        };
      }
      continue; // iadesi geçmiş rezerve kayıt satışı engellemez
    }
    const a1 = k.teslimTarihi;
    const a2 = k.iadeTarihi || k.teslimTarihi;
    if (aralikKesiyor(a1, a2, b1, b2)) {
      return { cakisan: k, neden: `Aynı tarihlerde başka bir kayıtta: ${a1} – ${a2}` };
    }
  }
  return null;
}

// Aynı elbise hâlâ başka bir müşteride ve iadesi gecikmiş mi? (Engel değil, uyarı)
function gecikmisUyari(kayitlar, aday, bugun) {
  for (const k of kayitlar) {
    if (k.id === aday.id) continue;
    if (k.elbiseId !== aday.elbiseId) continue;
    if (k.tur !== 'kiralik' || k.durum !== 'teslim') continue;
    if (!k.iadeTarihi || k.iadeTarihi >= bugun) continue;
    const gecikmeGun = Math.round((Date.parse(bugun) - Date.parse(k.iadeTarihi)) / 86400000);
    return { kayit: k, gecikmeGun };
  }
  return null;
}

// Elbisenin o güne göre durumu (kayıtlardan türetilir)
function elbiseDurumu(elbise, kayitlar, bugun) {
  // Fiziki durum için iade ve iptal kayıtlar elbiseyi tutmaz (elbise geri gelmiştir / hiç çıkmamıştır)
  const aktif = kayitlar.filter(k => k.elbiseId === elbise.id && k.durum !== 'iptal' && k.durum !== 'iade');
  const satis = aktif.find(k => k.tur === 'satis');
  if (satis) return satis.durum === 'teslim' ? { kod: 'satildi', etiket: 'Satıldı' } : { kod: 'satis-rezerve', etiket: 'Satış rezerve' };
  const kirada = aktif.find(k => k.tur === 'kiralik' && k.durum === 'teslim');
  if (kirada) return { kod: 'kirada', etiket: 'Kirada' };
  if (bugun) {
    const bugunTutulan = aktif.find(k => k.tur === 'kiralik' && k.teslimTarihi <= bugun && (k.iadeTarihi || k.teslimTarihi) >= bugun);
    if (bugunTutulan) return { kod: 'rezerve', etiket: 'Bu tarihlerde rezerve' };
  }
  if (aktif.some(k => k.tur === 'kiralik')) return { kod: 'rezerve', etiket: 'Rezerve' };
  return { kod: 'musait', etiket: 'Müsait' };
}

// Hafta: pazartesi–pazar
function haftaAraligi(bugun) {
  const [y, a, g] = bugun.split('-').map(Number);
  const d = new Date(Date.UTC(y, a - 1, g));
  const gun = (d.getUTCDay() + 6) % 7; // pazartesi = 0
  const bas = new Date(Date.UTC(y, a - 1, g - gun));
  const bit = new Date(Date.UTC(y, a - 1, g - gun + 6));
  const f = x => x.toISOString().slice(0, 10);
  return { baslangic: f(bas), bitis: f(bit) };
}

function gunEkle(tarih, gunSayisi) {
  const [y, a, g] = tarih.split('-').map(Number);
  const d = new Date(Date.UTC(y, a - 1, g + gunSayisi));
  return d.toISOString().slice(0, 10);
}

// İade tarihi geçmiş ama elbise hâlâ müşteride
function gecikmisIadeler(kayitlar, bugun) {
  return kayitlar.filter(k => k.tur === 'kiralik' && k.durum === 'teslim' && k.iadeTarihi && k.iadeTarihi < bugun)
    .sort((a, b) => a.iadeTarihi.localeCompare(b.iadeTarihi));
}

// Bu hafta teslim edilecekler (rezerve/hazır durumda, teslim tarihi hafta içinde)
function buHaftaTeslimler(kayitlar, bugun) {
  const h = haftaAraligi(bugun);
  return kayitlar.filter(k => (k.durum === 'rezerve' || k.durum === 'hazir') && k.teslimTarihi >= h.baslangic && k.teslimTarihi <= h.bitis)
    .sort((a, b) => (a.teslimTarihi + (a.teslimSaati || '')).localeCompare(b.teslimTarihi + (b.teslimSaati || '')));
}

// Bu haftanın prova randevuları
function buHaftaProvalar(kayitlar, bugun) {
  const h = haftaAraligi(bugun);
  const liste = [];
  for (const k of kayitlar) {
    if (k.durum === 'iptal' || k.durum === 'iade') continue;
    for (const p of (k.provalar || [])) {
      if (!p.yapildi && p.tarih >= h.baslangic && p.tarih <= h.bitis) liste.push({ kayitId: k.id, kayitNo: k.no, ...p });
    }
  }
  return liste.sort((a, b) => (a.tarih + (a.saat || '')).localeCompare(b.tarih + (b.saat || '')));
}

// Önümüzdeki N gün içindeki düğünler
function yakinDugunler(kayitlar, bugun, gunSayisi) {
  const bit = gunEkle(bugun, gunSayisi || 30);
  return kayitlar.filter(k => AKTIF_DURUMLAR.includes(k.durum) && k.dugunTarihi && k.dugunTarihi >= bugun && k.dugunTarihi <= bit)
    .sort((a, b) => a.dugunTarihi.localeCompare(b.dugunTarihi));
}

// Aylık rapor. Gelir = tahsilatlar + hasar kesintileri; depozito alım/iadesi gelir değil, emanet nakittir.
function ayRaporu(kayitlar, yil, ay) {
  const onek = `${yil}-${String(ay).padStart(2, '0')}`;
  const tahsilatlar = [];
  let elbiseTahsilati = 0;
  let hasarGeliri = 0;
  let depozitoAlinan = 0;
  let depozitoIadesi = 0;
  const hasarDetay = [];

  for (const k of kayitlar) {
    for (const t of (k.tahsilatlar || [])) {
      if ((t.tarih || '').startsWith(onek)) {
        elbiseTahsilati += t.tutar;
        tahsilatlar.push({ kayitId: k.id, kayitNo: k.no, tarih: t.tarih, tutar: t.tutar, tur: t.tur, musteriId: k.musteriId });
      }
    }
    const d = k.depozito;
    if (d) {
      if (d.alindi && (d.alimTarihi || '').startsWith(onek)) depozitoAlinan += d.tutar || 0;
      if (d.kapanisTarihi && d.kapanisTarihi.startsWith(onek)) {
        depozitoIadesi += d.iadeTutari || 0;
        if ((d.hasarKesintisi || 0) > 0) {
          hasarGeliri += d.hasarKesintisi;
          hasarDetay.push({ kayitId: k.id, kayitNo: k.no, tarih: d.kapanisTarihi, tutar: d.hasarKesintisi, not: d.hasarNotu || '' });
        }
      }
    }
  }

  const alacaklar = [];
  for (const k of kayitlar) {
    if (k.durum === 'iptal') continue;
    const kalan = kalanHesapla(k);
    if (kalan > 0) alacaklar.push({ kayitId: k.id, kayitNo: k.no, musteriId: k.musteriId, kalan, durum: k.durum, teslimTarihi: k.teslimTarihi });
  }
  const alacakToplam = alacaklar.reduce((t, x) => t + x.kalan, 0);

  const gelir = elbiseTahsilati + hasarGeliri;
  return {
    ay: `${yil}-${String(ay).padStart(2, '0')}`,
    ayAdi: `${AY_ADLARI[ay - 1]} ${yil}`,
    elbiseTahsilati,
    hasarGeliri,
    gelir,
    tahsilatSayisi: tahsilatlar.length,
    tahsilatlar: tahsilatlar.sort((a, b) => a.tarih.localeCompare(b.tarih)),
    hasarDetay,
    depozitoAlinan,
    depozitoIadesi,
    depozitoKasa: depozitoAlinan - depozitoIadesi, // bu ayın net emanet hareketi
    nakitGiris: gelir + depozitoAlinan,
    nakitCikis: depozitoIadesi,
    alacaklar,
    alacakToplam
  };
}

// Tüm zamanların elde tutulan depozitosu (alınmış, henüz kapanmamış depozitolar)
function acikDepozitoToplami(kayitlar) {
  let t = 0;
  for (const k of kayitlar) {
    const d = k.depozito;
    if (d && d.alindi && !d.kapanisTarihi) t += d.tutar || 0;
  }
  return t;
}

// Depozito kapanış hesabı: iade edilecek tutar = depozito - hasar kesintisi
function depozitoKapanis(depozitoTutari, hasarKesintisi) {
  const tutar = Number(depozitoTutari) || 0;
  const kesinti = Math.min(tutar, Math.max(0, Number(hasarKesintisi) || 0));
  return { iadeTutari: tutar - kesinti, hasarKesintisi: kesinti };
}

// Kayıt açılışında normalizasyon doğrulaması; hata listesi döner (boşsa geçerli)
function kayitDogrula(girdi, elbise) {
  const hatalar = [];
  if (!elbise) { hatalar.push('Elbise seçilmedi.'); return hatalar; }
  if (!girdi.tur || !['kiralik', 'satis'].includes(girdi.tur)) hatalar.push('Tür kiralık ya da satış olmalı.');
  if (elbise.kullanim !== 'ikisi' && girdi.tur && elbise.kullanim !== girdi.tur) hatalar.push('Bu elbise bu tür için tanımlı değil.');
  if (!tarihGecerliMi(girdi.teslimTarihi)) hatalar.push('Teslim tarihi geçerli değil.');
  if (girdi.dugunTarihi && !tarihGecerliMi(girdi.dugunTarihi)) hatalar.push('Düğün tarihi geçerli değil.');
  if (girdi.tur === 'kiralik') {
    if (!tarihGecerliMi(girdi.iadeTarihi)) hatalar.push('Kiralık kayıtta iade tarihi zorunlu.');
    else if (tarihGecerliMi(girdi.teslimTarihi) && girdi.iadeTarihi < girdi.teslimTarihi) hatalar.push('İade tarihi teslim tarihinden önce olamaz.');
  }
  const toplam = Number(girdi.toplam);
  if (!Number.isFinite(toplam) || toplam < 0) hatalar.push('Toplam tutar geçerli değil.');
  const kapora = Number(girdi.kapora || 0);
  if (!Number.isFinite(kapora) || kapora < 0) hatalar.push('Kapora geçerli değil.');
  else if (Number.isFinite(toplam) && kapora > toplam) hatalar.push('Kapora toplam tutardan büyük olamaz.');
  if (girdi.tur === 'kiralik') {
    const dep = Number(girdi.depozitoTutari || 0);
    if (!Number.isFinite(dep) || dep < 0) hatalar.push('Depozito tutarı geçerli değil.');
  }
  for (const p of (girdi.provalar || [])) {
    if (!tarihGecerliMi(p.tarih)) hatalar.push('Prova tarihi geçerli değil.');
  }
  return hatalar;
}

module.exports = {
  AY_ADLARI, AKTIF_DURUMLAR, DURUM_ADLARI,
  tarihGecerliMi, aralikKesiyor, odenenToplam, kalanHesapla, cakismaBul, gecikmisUyari,
  elbiseDurumu, haftaAraligi, gunEkle, gecikmisIadeler, buHaftaTeslimler,
  buHaftaProvalar, yakinDugunler, ayRaporu, acikDepozitoToplami,
  depozitoKapanis, kayitDogrula
};
