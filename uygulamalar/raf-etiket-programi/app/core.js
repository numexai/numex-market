/* Raf Etiketi — çekirdek mantık.
   Aynı dosya hem tarayıcıda (window.RafCore) hem Node testlerinde (module.exports) çalışır. */
(function (kok) {
  'use strict';

  // A4 sayfa düzeni: 65×38 mm etiket, 3 sütun × 7 satır = 21 etiket/sayfa.
  var ETIKET = {
    enMm: 65, boyMm: 38,
    sayfaEnMm: 210, sayfaBoyMm: 297,
    kenarMm: 5, aralikMm: 1.5,
    sutun: 3, satir: 7
  };
  var SAYFA_BASI = ETIKET.sutun * ETIKET.satir; // 21

  function yuvarla(x, basamak) {
    var k = Math.pow(10, basamak || 0);
    return Math.round((x + Number.EPSILON) * k) / k;
  }

  // NUMEX-DÜZELTME (2026-12-26): sayiyaCevir, virgül yokken noktayı her zaman ondalık sayıyordu; Türkçe yazımda '1.250' bin iki yüz elli demekken 1,25 kaydediliyordu. Virgülsüz binlik biçim (1.250, 12.500, 1.250.000) artık binlik sayılıyor; 45.50 ve 0.250 ondalık kalıyor.
  // "45,50" / "45.50" / "1.234,56" / "1.250" / "1.250.000" → sayı; bozuksa NaN
  function sayiyaCevir(deger) {
    if (typeof deger === 'number') return isFinite(deger) ? deger : NaN;
    if (deger === null || deger === undefined) return NaN;
    var s = String(deger).trim().replace(/\s/g, '');
    if (!s) return NaN;
    if (s.indexOf(',') !== -1) {
      // virgül varsa ondalık virgüldür, noktalar binlik ayırıcıdır: 1.234,56
      s = s.replace(/\./g, '').replace(',', '.');
    } else if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(s)) {
      // virgül yok ve "1.250" / "12.500" / "1.250.000" biçimindeyse nokta binlik ayırıcıdır
      s = s.replace(/\./g, '');
    }
    if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
    return parseFloat(s);
  }

  // 1234.5 → "1.234,50"
  function paraYaz(x) {
    if (x === null || x === undefined || !isFinite(x)) return '';
    var neg = x < 0;
    x = Math.abs(x);
    var p = x.toFixed(2).split('.');
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '-' : '') + p[0] + ',' + p[1];
  }

  function fiyatYaz(x) {
    if (x === null || x === undefined || !isFinite(x)) return '';
    return paraYaz(x) + ' ₺';
  }

  // Kilo fiyatı = fiyat / (gram / 1000). Geçersiz girişte null.
  function kiloFiyati(fiyat, gram) {
    if (!(fiyat > 0) || !(gram > 0)) return null;
    return yuvarla(fiyat * 1000 / gram, 2);
  }

  // 500 → "500 g", 1000 → "1 kg", 1500 → "1,5 kg"
  function gramYaz(gram) {
    if (!(gram > 0)) return '';
    if (gram >= 1000) {
      var s = yuvarla(gram / 1000, 3).toFixed(3).replace(/0+$/, '').replace(/\.$/, '').replace('.', ',');
      return s + ' kg';
    }
    return yuvarla(gram, 2).toString().replace('.', ',') + ' g';
  }

  function barkodTemizle(v) {
    return String(v === null || v === undefined ? '' : v).replace(/\D/g, '');
  }

  // ---- EAN-13 ----
  var L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  var G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
  var R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
  var PARITE = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

  function ean13KontrolRakami(ilk12) {
    ilk12 = barkodTemizle(ilk12);
    if (ilk12.length !== 12) return null;
    var t = 0;
    for (var i = 0; i < 12; i++) t += (+ilk12[i]) * (i % 2 === 0 ? 1 : 3);
    return (10 - (t % 10)) % 10;
  }

  function ean13GecerliMi(kod) {
    kod = barkodTemizle(kod);
    if (kod.length !== 13) return false;
    // NUMEX-DÜZELTME (2026-12-26): ean13GecerliMi, 13 haneli kodun tamamını 12 hane bekleyen kontrol hesabına veriyordu; kontrol rakamı null dönüp tüm geçerli barkodlar reddediliyordu. İlk 12 hane gönderiliyor.
    return ean13KontrolRakami(kod.slice(0, 12)) === +kod[12];
  }

  // 13 haneli geçerli EAN-13 → 95 karakterlik '1'/'0' modül dizisi; geçersizse null
  function ean13Modulleri(kod) {
    kod = barkodTemizle(kod);
    if (!ean13GecerliMi(kod)) return null;
    var p = PARITE[+kod[0]];
    var out = '101';
    for (var i = 1; i <= 6; i++) out += (p[i - 1] === 'L' ? L : G)[+kod[i]];
    out += '01010';
    for (var j = 7; j <= 12; j++) out += R[+kod[j]];
    out += '101';
    return out;
  }

  // Barkodu SVG olarak çizer (vektör: yazıcıda keskin). Geçersizse ''.
  function ean13Svg(kod, yukseklik) {
    var m = ean13Modulleri(kod);
    if (!m) return '';
    var h = yukseklik || 40;
    var parcalar = [];
    var i = 0;
    while (i < 95) {
      if (m[i] === '1') {
        var j = i;
        while (j < 95 && m[j] === '1') j++;
        parcalar.push('<rect x="' + i + '" y="0" width="' + (j - i) + '" height="' + h + '"/>');
        i = j;
      } else {
        i++;
      }
    }
    kod = barkodTemizle(kod);
    return '<svg class="barkod-svg" viewBox="-9 0 113 ' + h + '" preserveAspectRatio="none" role="img" aria-label="Barkod ' + kod + '">' +
      parcalar.join('') + '</svg>';
  }

  // ---- Fiyat değişimi ----
  function fiyatAyniMi(a, b) {
    return yuvarla(a, 2) === yuvarla(b, 2);
  }

  // Ürünün fiyatını günceller. Fiyat değiştiyse eski fiyatı saklar ve 'degisti' işaretler.
  // Fiyat, değişiklik öncesi değere geri dönerse işaret kendiliğinden kalkar.
  function fiyatGuncelle(urun, yeniFiyat, tarih) {
    var kopya = Object.assign({}, urun);
    var yeni = yuvarla(yeniFiyat, 2);
    if (!isFinite(yeni) || yeni < 0) return kopya;
    if (fiyatAyniMi(urun.fiyat, yeni)) {
      kopya.fiyat = yuvarla(urun.fiyat, 2);
      return kopya;
    }
    if (urun.degisti && urun.oncekiFiyat !== null && urun.oncekiFiyat !== undefined && fiyatAyniMi(urun.oncekiFiyat, yeni)) {
      kopya.fiyat = yeni;
      kopya.oncekiFiyat = null;
      kopya.degisti = false;
      kopya.degisimTarihi = null;
      return kopya;
    }
    kopya.oncekiFiyat = urun.degisti ? urun.oncekiFiyat : yuvarla(urun.fiyat, 2);
    kopya.fiyat = yeni;
    kopya.degisti = true;
    kopya.degisimTarihi = tarih || new Date().toISOString();
    return kopya;
  }

  function fiyatiDegisenler(urunler) {
    return (urunler || []).filter(function (u) { return u.degisti === true; });
  }

  // Etikette görünecek tüm yazıları hazırlar.
  function etiketBilgisi(urun) {
    var fiyat = sayiyaCevir(urun.fiyat);
    var gram = sayiyaCevir(urun.gram);
    var kilo = kiloFiyati(fiyat, gram);
    var barkod = barkodTemizle(urun.barkod);
    var gecerli = ean13GecerliMi(barkod);
    return {
      ad: String(urun.ad || '').trim(),
      fiyatYazi: isFinite(fiyat) ? fiyatYaz(fiyat) : '',
      gramYazi: isFinite(gram) ? gramYaz(gram) : '',
      kilo: kilo,
      kiloYazi: kilo !== null ? 'Kg fiyatı: ' + fiyatYaz(kilo) : '',
      barkod: barkod,
      barkodGecerli: gecerli,
      barkodSvg: gecerli ? ean13Svg(barkod, 40) : '',
      // geçerli EAN-13 değilse en azından numarayı yazdırırız
      barkodYazi: barkod ? (barkod.length === 13 ? barkod[0] + ' ' + barkod.slice(1, 7) + ' ' + barkod.slice(7) : barkod) : ''
    };
  }

  // Etiketleri sayfalara böler: her sayfa en çok 21 öğe.
  function sayfalaraDiz(liste, sayfaBasi) {
    var sb = sayfaBasi || SAYFA_BASI;
    var arr = liste || [];
    var sayfalar = [];
    for (var i = 0; i < arr.length; i += sb) sayfalar.push(arr.slice(i, i + sb));
    return sayfalar;
  }

  function sayfaSayisi(adet, sayfaBasi) {
    var sb = sayfaBasi || SAYFA_BASI;
    return Math.max(1, Math.ceil((adet || 0) / sb));
  }

  var API = {
    ETIKET: ETIKET,
    SAYFA_BASI: SAYFA_BASI,
    yuvarla: yuvarla,
    sayiyaCevir: sayiyaCevir,
    paraYaz: paraYaz,
    fiyatYaz: fiyatYaz,
    kiloFiyati: kiloFiyati,
    gramYaz: gramYaz,
    barkodTemizle: barkodTemizle,
    ean13KontrolRakami: ean13KontrolRakami,
    ean13GecerliMi: ean13GecerliMi,
    ean13Modulleri: ean13Modulleri,
    ean13Svg: ean13Svg,
    fiyatAyniMi: fiyatAyniMi,
    fiyatGuncelle: fiyatGuncelle,
    fiyatiDegisenler: fiyatiDegisenler,
    etiketBilgisi: etiketBilgisi,
    sayfalaraDiz: sayfalaraDiz,
    sayfaSayisi: sayfaSayisi
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (kok) kok.RafCore = API;
})(typeof window !== 'undefined' ? window : globalThis);
