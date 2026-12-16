/* Işık Atölyesi — saf oyun mantığı.
   Arayüzden bağımsızdır: tarayıcıda <script src="motor.js"> ile window.IsikMotoru,
   Node'da require('./motor.js') ile aynı API'yi verir. */
(function (kok, fabrika) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = fabrika();
  else kok.IsikMotoru = fabrika();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var IZGARA = { cols: 9, rows: 7 };
  var YON = {
    sag: { dx: 1, dy: 0 },
    sol: { dx: -1, dy: 0 },
    yukari: { dx: 0, dy: -1 },
    asagi: { dx: 0, dy: 1 }
  };
  var KAYIT_ANAHTARI = 'isik-atolyesi-v1';

  /* Ayna 90 derece döner: "/" <-> "\" */
  function aynaDondur(yon) {
    return yon === '/' ? '\\' : '/';
  }

  /* Gelen ışın yönü aynadan nasıl çıkar.
     "/" : (dx,dy) -> (-dy,-dx)   "\" : (dx,dy) -> (dy,dx) */
  function yansit(yon, aynaYonu) {
    if (aynaYonu === '/') return { dx: -yon.dy || 0, dy: -yon.dx || 0 };
    return { dx: yon.dy || 0, dy: yon.dx || 0 };
  }

  function anahtar(x, y) { return x + ',' + y; }

  /* Işın yolunu hesaplar. Sonuç:
     { noktalar: [{x,y}...] (hücre birimi, 0..cols / 0..rows),
       aydinlanan: [hedef indeksleri],
       durum: 'cikti' | 'engel' | 'dongu',
       cozuldu: bool, adim: sayı }
     Döngüye giren ışın aynı (hücre, yön) durumunu ikinci kez görünce durur; oyun donmaz. */
  function isinYolu(bolum, yonelimler) {
    var izgara = bolum.izgara || IZGARA;
    var engeller = {};
    (bolum.engeller || []).forEach(function (e) { engeller[anahtar(e.x, e.y)] = true; });
    var aynalar = {};
    bolum.aynalar.forEach(function (a, i) {
      aynalar[anahtar(a.x, a.y)] = (yonelimler && yonelimler[i]) ? yonelimler[i] : a.yon;
    });
    var hedefler = {};
    bolum.hedefler.forEach(function (h, i) { hedefler[anahtar(h.x, h.y)] = i; });

    var x = bolum.kaynak.x, y = bolum.kaynak.y;
    var yon = YON[bolum.kaynak.yon];
    if (!yon) throw new Error('Geçersiz kaynak yönü: ' + bolum.kaynak.yon);

    var noktalar = [{ x: x + 0.5, y: y + 0.5 }];
    var ziyaret = {};
    var aydinlanan = [];
    var durum = 'cikti';
    var sinir = izgara.cols * izgara.rows * 8 + 16;
    var adim = 0;

    while (adim < sinir) {
      adim++;
      var durumAnahtari = x + ',' + y + ',' + yon.dx + ',' + yon.dy;
      if (ziyaret[durumAnahtari]) { durum = 'dongu'; break; }
      ziyaret[durumAnahtari] = true;

      var nx = x + yon.dx, ny = y + yon.dy;
      if (nx < 0 || ny < 0 || nx >= izgara.cols || ny >= izgara.rows) {
        /* ızgara kenarından çıktı: kenara kadar çiz */
        noktalar.push({ x: x + 0.5 + yon.dx * 0.5, y: y + 0.5 + yon.dy * 0.5 });
        durum = 'cikti';
        break;
      }
      var k = anahtar(nx, ny);
      if (engeller[k]) {
        /* engel: giriş kenarında durur */
        noktalar.push({ x: nx + 0.5 - yon.dx * 0.5, y: ny + 0.5 - yon.dy * 0.5 });
        durum = 'engel';
        break;
      }
      x = nx; y = ny;
      if (hedefler[k] !== undefined && aydinlanan.indexOf(hedefler[k]) === -1) {
        aydinlanan.push(hedefler[k]);
      }
      if (aynalar[k]) yon = yansit(yon, aynalar[k]);
      noktalar.push({ x: x + 0.5, y: y + 0.5 });
    }
    if (durum !== 'dongu' && adim >= sinir) durum = 'dongu';

    var cozuldu = bolum.hedefler.length > 0 && aydinlanan.length === bolum.hedefler.length;
    return { noktalar: noktalar, aydinlanan: aydinlanan, durum: durum, cozuldu: cozuldu, adim: adim };
  }

  /* Bölümler. cozum: sırayla döndürülecek ayna indeksleri (kayıtlı çözüm).
     Ayna iki durumludur ("/" ve "\"); her döndürme 90 derecedir. */
  var BOLUMLER = [
    {
      id: 1, ad: 'İlk Kıvılcım',
      kaynak: { x: 0, y: 3, yon: 'sag' },
      aynalar: [{ x: 4, y: 3, yon: '\\' }],
      engeller: [],
      hedefler: [{ x: 4, y: 1, renk: '#5ec8f2', ad: 'mavi cam' }],
      cozum: [0]
    },
    {
      id: 2, ad: 'Duvarın Ardı',
      kaynak: { x: 0, y: 3, yon: 'sag' },
      aynalar: [{ x: 2, y: 3, yon: '\\' }, { x: 2, y: 1, yon: '\\' }],
      engeller: [{ x: 2, y: 5 }, { x: 5, y: 3 }, { x: 5, y: 4 }],
      hedefler: [{ x: 7, y: 1, renk: '#f0b545', ad: 'kehribar cam' }],
      cozum: [0, 1]
    },
    {
      id: 3, ad: 'Kapanan Çember',
      kaynak: { x: 4, y: 3, yon: 'sag' },
      aynalar: [
        { x: 5, y: 3, yon: '\\' },
        { x: 5, y: 4, yon: '/' },
        { x: 3, y: 4, yon: '\\' },
        { x: 3, y: 3, yon: '/' },
        { x: 7, y: 4, yon: '\\' }
      ],
      engeller: [],
      hedefler: [{ x: 7, y: 1, renk: '#e8645a', ad: 'yakut cam' }],
      cozum: [1, 4]
    },
    {
      id: 4, ad: 'Üç Ayna',
      kaynak: { x: 0, y: 2, yon: 'sag' },
      aynalar: [{ x: 2, y: 2, yon: '/' }, { x: 2, y: 5, yon: '/' }, { x: 6, y: 5, yon: '\\' }],
      engeller: [{ x: 2, y: 1 }, { x: 4, y: 3 }, { x: 4, y: 4 }],
      hedefler: [{ x: 6, y: 1, renk: '#72d08e', ad: 'zümrüt cam' }],
      cozum: [0, 1, 2]
    },
    {
      id: 5, ad: 'Vitray Ustası',
      kaynak: { x: 0, y: 5, yon: 'sag' },
      aynalar: [
        { x: 2, y: 5, yon: '\\' },
        { x: 2, y: 1, yon: '\\' },
        { x: 6, y: 1, yon: '/' },
        { x: 6, y: 5, yon: '/' }
      ],
      engeller: [{ x: 4, y: 3 }],
      hedefler: [
        { x: 2, y: 3, renk: '#5ec8f2', ad: 'mavi cam' },
        { x: 8, y: 5, renk: '#ff8ab0', ad: 'gül camı' }
      ],
      cozum: [0, 1, 2, 3]
    }
  ];

  /* Oyun durumu: bölüm, yönelimler, hamle sayacı, geri al yığını, tarayıcı kaydı.
     depo: localStorage benzeri { getItem, setItem } (testte sahte depo verilir). */
  function oyunYarat(bolumler, depo) {
    function kayitYukle() {
      var varsayilan = { acilan: 1, cozulen: [] };
      try {
        var s = depo && depo.getItem(KAYIT_ANAHTARI);
        if (!s) return varsayilan;
        var v = JSON.parse(s);
        if (!v || typeof v !== 'object') return varsayilan;
        return {
          acilan: Math.max(1, Math.min(Number(v.acilan) || 1, bolumler.length)),
          cozulen: Array.isArray(v.cozulen)
            ? v.cozulen.filter(function (n) { return typeof n === 'number'; })
            : []
        };
      } catch (e) { return varsayilan; }
    }
    function kayitSakla(k) {
      try { if (depo && depo.setItem) depo.setItem(KAYIT_ANAHTARI, JSON.stringify(k)); } catch (e) { /* depo yoksa oyun kayıtsız sürer */ }
    }
    function bolumBul(id) {
      for (var i = 0; i < bolumler.length; i++) if (bolumler[i].id === id) return bolumler[i];
      return null;
    }

    var kayit = kayitYukle();
    var bolumId = 1;
    var yonelimler = [];
    var gecmis = [];
    var hamle = 0;
    var cozuldu = false;

    function bolum() { return bolumBul(bolumId); }

    function bolumYukle(id) {
      var b = bolumBul(id);
      if (!b) throw new Error('Bölüm bulunamadı: ' + id);
      bolumId = id;
      yonelimler = b.aynalar.map(function (a) { return a.yon; });
      gecmis = [];
      hamle = 0;
      cozuldu = false;
    }
    bolumYukle(bolumler[0].id);

    return {
      durum: function () {
        var isin = isinYolu(bolum(), yonelimler);
        var bitti = cozuldu || isin.cozuldu;
        return {
          bolumId: bolumId,
          yonelimler: yonelimler.slice(),
          hamle: hamle,
          isin: isin,
          cozuldu: bitti,
          gecmisVar: gecmis.length > 0,
          acilan: kayit.acilan,
          cozulen: kayit.cozulen.slice(),
          sonrakiVar: bolumId < bolumler.length && kayit.acilan > bolumId
        };
      },
      aynaDondur: function (i) {
        if (cozuldu || i < 0 || i >= yonelimler.length) return false;
        gecmis.push({ i: i, eski: yonelimler[i] });
        yonelimler[i] = aynaDondur(yonelimler[i]);
        hamle++;
        var isin = isinYolu(bolum(), yonelimler);
        if (isin.cozuldu) {
          cozuldu = true;
          if (kayit.cozulen.indexOf(bolumId) === -1) kayit.cozulen.push(bolumId);
          if (bolumId < bolumler.length && bolumId + 1 > kayit.acilan) kayit.acilan = bolumId + 1;
          kayitSakla(kayit);
        }
        return true;
      },
      geriAl: function () {
        if (cozuldu || gecmis.length === 0) return false;
        var son = gecmis.pop();
        yonelimler[son.i] = son.eski;
        hamle--;
        return true;
      },
      yenidenBasla: function () {
        bolumYukle(bolumId);
        return true;
      },
      bolumSec: function (id) {
        if (typeof id !== 'number' || id < 1 || id > kayit.acilan) return false;
        if (!bolumBul(id)) return false;
        bolumYukle(id);
        return true;
      },
      sonrakiBolum: function () {
        if (!cozuldu || bolumId >= bolumler.length) return false;
        if (!bolumBul(bolumId + 1)) return false;
        bolumYukle(bolumId + 1);
        return true;
      }
    };
  }

  return {
    IZGARA: IZGARA,
    YON: YON,
    BOLUMLER: BOLUMLER,
    KAYIT_ANAHTARI: KAYIT_ANAHTARI,
    aynaDondur: aynaDondur,
    yansit: yansit,
    isinYolu: isinYolu,
    oyunYarat: oyunYarat
  };
});
