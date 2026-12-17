// Sunucu tarafı form doğrulama — tüm kurallar tek yerde, istemciye güvenilmez.

export function metinTemizle(v, maks = 200) {
  if (typeof v !== 'string') return '';
  return v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, maks);
}

export function epostaGecerliMi(e) {
  return /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(e) && e.length <= 254;
}

export function telefonNormalize(t) {
  const rakam = String(t || '').replace(/\D/g, '');
  if (rakam.length === 12 && rakam.startsWith('90')) return '0' + rakam.slice(2);
  if (rakam.length === 11 && rakam.startsWith('0')) return rakam;
  if (rakam.length === 10) return '0' + rakam;
  return null;
}

export function luhnGecerliMi(numara) {
  const s = String(numara || '').replace(/\D/g, '');
  if (s.length < 12 || s.length > 19) return false;
  let toplam = 0;
  let cift = false;
  for (let i = s.length - 1; i >= 0; i--) {
    let d = s.charCodeAt(i) - 48;
    if (cift) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    toplam += d;
    cift = !cift;
  }
  return toplam % 10 === 0;
}

export function sonKullanmaGecerliMi(ay, yil, simdi = new Date()) {
  const a = Number(ay);
  const y = Number(yil);
  if (!Number.isInteger(a) || a < 1 || a > 12) return false;
  if (!Number.isInteger(y)) return false;
  const tamYil = y < 100 ? 2000 + y : y;
  const bitis = new Date(tamYil, a, 1); // son günün ertesi
  return bitis > simdi && tamYil <= simdi.getFullYear() + 15;
}

export function adresDogrula(veri) {
  const hatalar = {};
  const ad_soyad = metinTemizle(veri.ad_soyad, 100);
  const eposta = metinTemizle(veri.eposta, 254).toLowerCase();
  const telefon = telefonNormalize(veri.telefon);
  const adres = metinTemizle(veri.adres, 300);
  const ilce = metinTemizle(veri.ilce, 80);
  const sehir = metinTemizle(veri.sehir, 60);
  const posta_kodu = metinTemizle(veri.posta_kodu, 10);
  const musteri_notu = metinTemizle(veri.musteri_notu, 400);

  if (ad_soyad.length < 3 || !ad_soyad.includes(' ')) hatalar.ad_soyad = 'Ad ve soyadınızı yazın.';
  if (!epostaGecerliMi(eposta)) hatalar.eposta = 'Geçerli bir e-posta adresi yazın.';
  if (!telefon) hatalar.telefon = 'Telefon numarasını 5xx xxx xx xx biçiminde yazın.';
  if (adres.length < 15) hatalar.adres = 'Mahalle, cadde, sokak ve kapı numarası dâhil açık adresi yazın.';
  if (ilce.length < 2) hatalar.ilce = 'İlçeyi yazın.';
  if (sehir.length < 2) hatalar.sehir = 'Şehri yazın.';
  if (!/^\d{5}$/.test(posta_kodu)) hatalar.posta_kodu = 'Posta kodu 5 haneli olmalı.';

  return { hatalar, deger: { ad_soyad, eposta, telefon, adres, ilce, sehir, posta_kodu, musteri_notu } };
}

export function kartDogrula(veri, simdi = new Date()) {
  const hatalar = {};
  const numara = String(veri.kart_numarasi || '').replace(/\D/g, '');
  const ad = metinTemizle(veri.kart_adi, 100);
  const ay = Number(veri.son_ay);
  const yil = Number(veri.son_yil);
  const cvv = String(veri.cvv || '').trim();

  if (!luhnGecerliMi(numara)) hatalar.kart_numarasi = 'Kart numarası geçersiz görünüyor.';
  if (ad.length < 3) hatalar.kart_adi = 'Kart üzerindeki adı yazın.';
  if (!sonKullanmaGecerliMi(ay, yil, simdi)) hatalar.son_kullanma = 'Son kullanma tarihi geçmiş ya da geçersiz.';
  if (!/^\d{3,4}$/.test(cvv)) hatalar.cvv = 'CVV 3 haneli olmalı.';

  return { hatalar, deger: { numara, ad, ay, yil, cvv } };
}

export function adetDogrula(v) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 10) return null;
  return n;
}
