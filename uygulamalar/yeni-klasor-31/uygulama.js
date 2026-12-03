(function () {
  "use strict";

  var DEPO_ANAHTAR = "sofra-plani-v1";

  var GUN_ADLARI = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
  var AY_ADLARI = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

  // Satın alma sırasına göre reyonlar; eşleşmeyen malzeme "Diğer" altına düşer.
  var REYONLAR = [
    {
      ad: "Sebze ve Meyve",
      kelimeler: ["domates", "salatalık", "biber", "patlıcan", "soğan", "sarımsak", "patates", "havuç", "kabak",
        "lahana", "ıspanak", "pırasa", "maydanoz", "dereotu", "nane", "roka", "marul", "limon", "elma", "muz",
        "portakal", "mandalina", "kereviz", "brokoli", "karnabahar", "mantar", "turp", "salata", "yeşillik",
        "maydanoz", "pul biber", "frenk soğanı", "enginar", "bamya", "taze fasulye", "bezelye", "mısır"]
    },
    {
      ad: "Et, Tavuk ve Balık",
      kelimeler: ["kıyma", "et", "tavuk", "balık", "hindi", "biftek", "kuşbaşı", "sucuk", "salam", "pastırma",
        "somon", "hamsi", "levrek", "kuzu", "dana", "sosis", "bonfile", "but", "göğüs"]
    },
    {
      ad: "Süt Ürünleri ve Yumurta",
      kelimeler: ["süt", "yoğurt", "peynir", "tereyağı", "yumurta", "kaymak", "krema", "ayran", "kaşar",
        "lor", "labne", "margarin", "kefir", "beyaz peynir", "çökelek"]
    },
    {
      ad: "Temel Gıda ve Konserveler",
      kelimeler: ["un", "şeker", "tuz", "pirinç", "bulgur", "makarna", "mercimek", "nohut", "fasulye",
        "kuru fasulye", "bakliyat", "salça", "konserve", "ton balığı", "irmik", "kuskus", "arpa", "nişasta",
        "kabartma tozu", "vanilya", "kakao", "çikolata"]
    },
    {
      ad: "Yağ, Baharat ve Soslar",
      kelimeler: ["yağ", "zeytinyağı", "ayçiçek", "sıvı yağ", "sirke", "sos", "ketçap", "mayonez", "hardal",
        "karabiber", "kimyon", "pul biber", "kuru nane", "kekik", "tarçın", "yenibahar", "defne", "sumak",
        "baharat", "bal", "reçel", "pekmez", "soya sosu", "limon suyu", "nar ekşisi"]
    },
    {
      ad: "Ekmek ve Fırın",
      kelimeler: ["ekmek", "yufka", "börek", "pide", "lavaş", "galeta", "kraker", "bisküvi", "baklava"]
    },
    {
      ad: "İçecek",
      kelimeler: ["su", "çay", "kahve", "meyve suyu", "kola", "gazoz", "soda", "maden suyu", "içecek"]
    }
  ];

  var DIKEY = { ad: "Diğer", kelimeler: [] };

  /* ---------------- DURUM ---------------- */

  var durum = yukle();
  var aktifHafta = haftaAnahtari(new Date());
  var duzenleme = null; // { hafta, gun, id }

  function varsayilanVeri() {
    return { haftalar: {}, market: null };
  }

  function yukle() {
    try {
      var ham = localStorage.getItem(DEPO_ANAHTAR);
      if (!ham) return varsayilanVeri();
      var veri = JSON.parse(ham);
      if (!veri || typeof veri !== "object") return varsayilanVeri();
      if (!veri.haftalar || typeof veri.haftalar !== "object") veri.haftalar = {};
      if (!("market" in veri)) veri.market = null;
      return veri;
    } catch (e) {
      return varsayilanVeri();
    }
  }

  function kaydet() {
    try {
      localStorage.setItem(DEPO_ANAHTAR, JSON.stringify(durum));
    } catch (e) {
      bildir("Bilgiler kaydedilemedi — tarayıcı depolaması kapalı olabilir.");
    }
  }

  /* ---------------- TARİH ---------------- */

  function haftaAnahtari(tarih) {
    var d = new Date(tarih.getFullYear(), tarih.getMonth(), tarih.getDate());
    var gun = (d.getDay() + 6) % 7; // Pazartesi = 0
    d.setDate(d.getDate() - gun);
    return d.getFullYear() + "-" + iki(d.getMonth() + 1) + "-" + iki(d.getDate());
  }

  function iki(n) { return (n < 10 ? "0" : "") + n; }

  function anahtardanTarih(anahtar) {
    var p = anahtar.split("-");
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }

  function gunTarihi(anahtar, gunIndex) {
    var d = anahtardanTarih(anahtar);
    d.setDate(d.getDate() + gunIndex);
    return d;
  }

  function tarihYaz(d) {
    return d.getDate() + " " + AY_ADLARI[d.getMonth()];
  }

  function haftaAraligiYaz(anahtar) {
    var bas = anahtardanTarih(anahtar);
    var son = gunTarihi(anahtar, 6);
    var basYil = bas.getFullYear() !== new Date().getFullYear() ? " " + bas.getFullYear() : "";
    return tarihYaz(bas) + basYil + " – " + tarihYaz(son) + " " + son.getFullYear();
  }

  function haftaBasligi(anahtar) {
    var buHafta = haftaAnahtari(new Date());
    if (anahtar === buHafta) return "Bu Hafta";
    var fark = Math.round((anahtardanTarih(anahtar) - anahtardanTarih(buHafta)) / (7 * 24 * 60 * 60 * 1000));
    if (fark === -1) return "Geçen Hafta";
    if (fark === 1) return "Gelecek Hafta";
    if (fark === 2) return "İki Hafta Sonra";
    if (fark < 0) return Math.abs(fark) + " Hafta Önce";
    return fark + " Hafta Sonra";
  }

  /* ---------------- VERİ ERİŞİMİ ---------------- */

  function haftaVerisi(anahtar, olustur) {
    if (!durum.haftalar[anahtar]) {
      if (!olustur) return { gunler: {} };
      durum.haftalar[anahtar] = { gunler: {} };
    }
    var h = durum.haftalar[anahtar];
    if (!h.gunler) h.gunler = {};
    return h;
  }

  function gunYemekleri(anahtar, gunIndex) {
    var h = haftaVerisi(anahtar, false);
    return h.gunler[gunIndex] || [];
  }

  function yeniId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  /* ---------------- METİN İŞLEMLERİ ---------------- */

  var TR_KUCUK = { "I": "ı", "İ": "i" };

  function trKucuk(metin) {
    return String(metin).replace(/[Iİ]/g, function (h) { return TR_KUCUK[h]; }).toLowerCase();
  }

  function baslikYap(metin) {
    var t = String(metin).trim().replace(/\s+/g, " ");
    if (!t) return "";
    return t.charAt(0).toLocaleUpperCase("tr-TR") + t.slice(1);
  }

  /** Karşılaştırma anahtarı: Türkçe küçük harf, fazla boşluk ve noktalama atılır. */
  function eslesmeAnahtari(metin) {
    return trKucuk(metin)
      .replace(/[.,;:!?()\[\]{}"'’]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  /* ---------------- MİKTAR BİRLEŞTİRME ---------------- */

  var BIRIM_ESDEger = {
    "gr": "g", "gram": "g", "g": "g",
    "kg": "kg", "kilo": "kg", "kilogram": "kg",
    "ml": "ml", "cl": "cl", "lt": "l", "l": "l", "litre": "l",
    "adet": "adet", "tane": "adet", "demet": "demet", "bağ": "bağ", "paket": "paket",
    "kutu": "kutu", "kase": "kase", "kaşık": "kaşık", "bardak": "bardak", "diş": "diş",
    "çay kaşığı": "çay kaşığı", "tatlı kaşığı": "tatlı kaşığı", "yemek kaşığı": "yemek kaşığı",
    "su bardağı": "su bardağı", "çimdik": "çimdik", "tutam": "tutam"
  };

  var SAYI_KELIMELERI = {
    "yarım": 0.5, "çeyrek": 0.25, "bir": 1, "iki": 2, "üç": 3, "dört": 4,
    "beş": 5, "altı": 6, "yedi": 7, "sekiz": 8, "dokuz": 9, "on": 10
  };

  var AGIRLIK_HACIM = { g: 1, kg: 1000, ml: 1, cl: 10, l: 1000 };

  function sayiOku(parca) {
    if (!parca) return null;
    var sade = trKucuk(parca).replace(",", ".").trim();
    if (/^\d+(\.\d+)?$/.test(sade)) return parseFloat(sade);
    if (SAYI_KELIMELERI[sade] !== undefined) return SAYI_KELIMELERI[sade];
    return null;
  }

  /**
   * "2 adet soğan", "500 gram", "1,5 kg" gibi serbest metni çözer.
   * Dönen: { sayi, birim } veya null.
   */
  function miktarCoz(metin) {
    var t = trKucuk(metin || "").trim();
    if (!t) return null;

    var sayiEsle = t.match(/^(\d+([.,]\d+)?|\d+\/\d+|[a-zçğıöşü]+)\s*(.*)$/);
    if (!sayiEsle) return null;

    var ham = sayiEsle[1];
    var sayi;
    if (ham.indexOf("/") > -1) {
      var p = ham.split("/");
      sayi = parseFloat(p[0]) / parseFloat(p[1]);
    } else {
      sayi = sayiOku(ham);
    }
    if (sayi === null || isNaN(sayi)) return null;

    // NUMEX-DÜZELTME (2026-12-02): Kök neden: gruplu regex'te sayıEsle[2] içteki ondalık grubuydu, birim metni sayıEsle[3]'te kalıyordu; bu yüzden kalan her zaman boş çıkıp birim okunmuyor, listede miktarlar "4 adet" yerine yalnız "4" görünüyor ve aynı birimler toplanamıyordu. Doğru grup indeksine çevrildi.
    // Grup 1: sayı, grup 2: ondalık kısım, grup 3: kalan (birim) metni.
    var kalan = (sayiEsle[3] || "").trim();
    if (!kalan) return { sayi: sayi, birim: "" };

    var kelimeler = kalan.split(/\s+/);
    for (var uzunluk = 2; uzunluk >= 1; uzunluk--) {
      var aday = kelimeler.slice(0, uzunluk).join(" ");
      if (BIRIM_ESDEger[aday]) return { sayi: sayi, birim: BIRIM_ESDEger[aday] };
    }
    return { sayi: sayi, birim: kelimeler[0] };
  }

  function sayiYaz(n) {
    var yuvarlak = Math.round(n * 100) / 100;
    return String(yuvarlak).replace(".", ",");
  }

  /**
   * Aynı malzemenin miktar metinlerini birleştirir.
   * Çözülemeyen metinler olduğu gibi listelenir.
   */
  function miktarlariBirlestir(miktarlar) {
    var cozulen = [];
    var serbest = [];

    miktarlar.forEach(function (ham) {
      var m = (ham || "").trim();
      if (!m) return;
      var c = miktarCoz(m);
      if (c) cozulen.push({ sayi: c.sayi, birim: c.birim, ham: m });
      else serbest.push(m);
    });

    // Ağırlık/hacim birimlerini ortak birime çevirip tek satırda topla.
    var toplamlar = {};
    var sira = [];
    cozulen.forEach(function (c) {
      var birim = c.birim;
      var sayi = c.sayi;
      if (AGIRLIK_HACIM[birim]) {
        var taban = birim === "kg" || birim === "g" ? "g" : "ml";
        var fakt = AGIRLIK_HACIM[birim];
        // g/ml tabanında topluyoruz; sonra en okunur birime çeviriyoruz.
        var anahtar = taban;
        if (!toplamlar[anahtar]) { toplamlar[anahtar] = { taban: taban, deger: 0 }; sira.push(anahtar); }
        toplamlar[anahtar].deger += sayi * fakt;
      } else {
        var k = "birim:" + birim;
        if (!toplamlar[k]) { toplamlar[k] = { taban: null, birim: birim, deger: 0 }; sira.push(k); }
        toplamlar[k].deger += sayi;
      }
    });

    var parcalar = sira.map(function (k) {
      var t = toplamlar[k];
      if (t.taban === "g") {
        return t.deger >= 1000 ? sayiYaz(t.deger / 1000) + " kg" : sayiYaz(t.deger) + " g";
      }
      if (t.taban === "ml") {
        return t.deger >= 1000 ? sayiYaz(t.deger / 1000) + " litre" : sayiYaz(t.deger) + " ml";
      }
      return sayiYaz(t.deger) + (t.birim ? " " + t.birim : "");
    });

    return parcalar.concat(serbest).join(" + ");
  }

  /* ---------------- REYON BULMA ---------------- */

  function reyonBul(malzemeAdi) {
    var anahtar = eslesmeAnahtari(malzemeAdi);
    var enIyi = null;
    var enIyiUzunluk = 0;
    REYONLAR.forEach(function (reyon) {
      reyon.kelimeler.forEach(function (kelime) {
        var k = eslesmeAnahtari(kelime);
        if (!k) return;
        var bulundu = anahtar === k || anahtar.indexOf(k) > -1;
        if (bulundu && k.length > enIyiUzunluk) {
          enIyi = reyon;
          enIyiUzunluk = k.length;
        }
      });
    });
    return enIyi || DIKEY;
  }

  /* ---------------- MARKET LİSTESİ ÜRETİMİ ---------------- */

  function listeHesapla(haftaAnahtar) {
    var h = haftaVerisi(haftaAnahtar, false);
    var toplanan = {}; // anahtar -> { ad, miktarlar[], yemekler{}, kaynaklar }}

    Object.keys(h.gunler).forEach(function (gunIndex) {
      var yemekler = h.gunler[gunIndex] || [];
      yemekler.forEach(function (yemek) {
        (yemek.malzemeler || []).forEach(function (m) {
          var ad = (m.ad || "").trim();
          if (!ad) return;
          var anahtar = eslesmeAnahtari(ad);
          if (!anahtar) return;
          if (!toplanan[anahtar]) {
            toplanan[anahtar] = { ad: baslikYap(ad), miktarlar: [], kaynakYemekler: {} };
          }
          if (m.miktar && m.miktar.trim()) toplanan[anahtar].miktarlar.push(m.miktar.trim());
          toplanan[anahtar].kaynakYemekler[yemek.ad || "İsimsiz yemek"] = true;
        });
      });
    });

    var gruplar = {};
    var satirSayisi = 0;
    Object.keys(toplanan).forEach(function (anahtar) {
      var oge = toplanan[anahtar];
      var reyon = reyonBul(oge.ad);
      if (!gruplar[reyon.ad]) gruplar[reyon.ad] = [];
      var yemekAdlari = Object.keys(oge.kaynakYemekler).sort(function (a, b) {
        return a.localeCompare(b, "tr");
      });
      gruplar[reyon.ad].push({
        anahtar: anahtar,
        ad: oge.ad,
        miktar: miktarlariBirlestir(oge.miktarlar),
        kaynak: yemekAdlari.join(", ")
      });
      satirSayisi++;
    });

    var sirali = [];
    REYONLAR.concat([DIKEY]).forEach(function (reyon) {
      if (gruplar[reyon.ad]) {
        gruplar[reyon.ad].sort(function (a, b) { return a.ad.localeCompare(b.ad, "tr"); });
        sirali.push({ ad: reyon.ad, ogeler: gruplar[reyon.ad] });
      }
    });

    return { hafta: haftaAnahtar, gruplar: sirali, satirSayisi: satirSayisi, olusturma: new Date().toISOString() };
  }

  function isaretliHaritasi() {
    var h = {};
    if (durum.market && durum.market.isaretli) {
      Object.keys(durum.market.isaretli).forEach(function (k) { h[k] = true; });
    }
    return h;
  }

  function listeyiKaliciYap(liste) {
    var isaretli = {};
    // Aynı listedeki önceki işaretlemeleri koru.
    if (durum.market && durum.market.isaretli) {
      Object.keys(durum.market.isaretli).forEach(function (k) { isaretli[k] = durum.market.isaretli[k]; });
    }
    durum.market = {
      hafta: liste.hafta,
      gruplar: liste.gruplar,
      satirSayisi: liste.satirSayisi,
      olusturma: liste.olusturma,
      isaretli: isaretli
    };
    kaydet();
  }

  /* ---------------- ÇİZİM: PLAN ---------------- */

  var gunlerEl = document.getElementById("gunler");
  var haftaAraligiEl = document.getElementById("hafta-araligi");
  var planBaslikEl = document.getElementById("plan-baslik");
  var ozetYemekEl = document.getElementById("ozet-yemek");
  var ozetMalzemeEl = document.getElementById("ozet-malzeme");
  var buHaftaBtn = document.getElementById("bu-hafta-btn");

  var KALEM_SVG = '<svg class="kalem" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4l10-10-4-4L4 16v4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M13.5 6.5l4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  var ARTI_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  function planCiz() {
    planBaslikEl.textContent = haftaBasligi(aktifHafta);
    haftaAraligiEl.textContent = haftaAraligiYaz(aktifHafta);
    buHaftaBtn.hidden = aktifHafta === haftaAnahtari(new Date());

    var bugun = new Date();
    var bugunHafta = haftaAnahtari(bugun);
    var bugunIndex = (bugun.getDay() + 6) % 7;

    var toplamYemek = 0;
    var toplamMalzeme = 0;
    var html = "";

    for (var i = 0; i < 7; i++) {
      var yemekler = gunYemekleri(aktifHafta, i);
      var tarih = gunTarihi(aktifHafta, i);
      var bugunMu = aktifHafta === bugunHafta && i === bugunIndex;
      toplamYemek += yemekler.length;

      var icerik = "";
      if (yemekler.length === 0) {
        icerik = '<div class="bos-yemek">Henüz yemek yok — eklemek için aşağıdaki düğmeye dokun.</div>';
      } else {
        icerik = '<ul class="yemek-liste">';
        yemekler.forEach(function (yemek) {
          var malzemeSayisi = (yemek.malzemeler || []).filter(function (m) { return (m.ad || "").trim(); }).length;
          toplamMalzeme += malzemeSayisi;
          var altyazi = malzemeSayisi === 0
            ? "Malzeme girilmedi"
            : malzemeSayisi + " malzeme";
          icerik += '<li>' +
            '<button class="yemek-satir" data-duzenle-gun="' + i + '" data-duzenle-id="' + guvenli(yemek.id) + '">' +
              '<span class="yemek-icerik">' +
                '<span class="y-ad">' + guvenli(yemek.ad || "İsimsiz yemek") + '</span>' +
                '<span class="y-mal">' + altyazi + '</span>' +
              '</span>' + KALEM_SVG +
            '</button></li>';
        });
        icerik += '</ul>';
      }

      html += '<article class="gun-kart' + (bugunMu ? " bugun" : "") + '">' +
        '<div class="gun-ust">' +
          '<span class="gun-ad">' + GUN_ADLARI[i] + (bugunMu ? ' <span class="bugun-etiket">Bugün</span>' : "") + '</span>' +
          '<span class="gun-tarih">' + tarihYaz(tarih) + '</span>' +
        '</div>' +
        icerik +
        '<button class="yemek-ekle-btn" data-ekle-gun="' + i + '">' + ARTI_SVG + 'Yemek ekle</button>' +
      '</article>';
    }

    gunlerEl.innerHTML = html;
    ozetYemekEl.textContent = toplamYemek;
    ozetMalzemeEl.textContent = toplamMalzeme;
    marketRozetGuncelle();
  }

  function guvenli(metin) {
    return String(metin)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function marketRozetGuncelle() {
    var rozet = document.getElementById("market-rozet");
    var market = durum.market;
    if (!market) { rozet.hidden = true; return; }
    var isaretli = market.isaretli || {};
    var kalan = 0;
    (market.gruplar || []).forEach(function (g) {
      g.ogeler.forEach(function (o) { if (!isaretli[o.anahtar]) kalan++; });
    });
    rozet.hidden = kalan === 0;
    rozet.textContent = kalan > 0 ? String(kalan) : "";
  }

  /* ---------------- ÇİZİM: MARKET ---------------- */

  var marketIcerikEl = document.getElementById("market-icerik");
  var marketAltYaziEl = document.getElementById("market-alt-yazi");
  var listeYenileBtn = document.getElementById("liste-yenile-btn");
  var listeTemizleBtn = document.getElementById("liste-temizle-btn");

  var TIK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function marketCiz() {
    var market = durum.market;

    if (!market || !market.gruplar || market.gruplar.length === 0) {
      listeYenileBtn.hidden = true;
      listeTemizleBtn.hidden = true;
      marketAltYaziEl.textContent = "Plan oluşturunca burada tek liste çıkar.";
      var haftaYemekVar = false;
      Object.keys(haftaVerisi(aktifHafta, false).gunler).forEach(function (g) {
        if ((haftaVerisi(aktifHafta, false).gunler[g] || []).length) haftaYemekVar = true;
      });
      marketIcerikEl.innerHTML = '<div class="bos-durum">' +
        '<h3>Market listesi henüz yok</h3>' +
        '<p>' + (haftaYemekVar
          ? 'Planı hazırladın. “Market listesi oluştur” düğmesine bastığında bu haftanın tüm malzemeleri tek listede toplanır.'
          : 'Önce Plan sekmesinde günlere yemek yaz ve malzemelerini gir. Sonra burada tek bir market listesi oluşturacak.') + '</p>' +
        '</div>';
      marketRozetGuncelle();
      return;
    }

    listeYenileBtn.hidden = false;
    listeTemizleBtn.hidden = false;

    var isaretli = market.isaretli || {};
    var toplam = 0;
    var alinan = 0;

    var html = "";
    market.gruplar.forEach(function (grup) {
      var grupAlinan = 0;
      var satirlar = grup.ogeler.map(function (oge) {
        toplam++;
        var secili = !!isaretli[oge.anahtar];
        if (secili) { alinan++; grupAlinan++; }
        return '<div class="market-satir' + (secili ? " isaretli" : "") + '" role="checkbox" tabindex="0" aria-checked="' + (secili ? "true" : "false") + '" data-isaretle="' + guvenli(oge.anahtar) + '">' +
          '<span class="kutu">' + TIK_SVG + '</span>' +
          '<span class="s-icerik">' +
            '<span class="s-ad">' + guvenli(oge.ad) + '</span>' +
            (oge.miktar ? '<span class="s-miktar">' + guvenli(oge.miktar) + '</span>' : '') +
            '<span class="s-kaynak">' + guvenli(oge.kaynak) + '</span>' +
          '</span>' +
        '</div>';
      }).join("");

      html += '<section class="liste-grup">' +
        '<div class="grup-baslik"><span>' + guvenli(grup.ad) + '</span>' +
        '<span class="grup-adet">' + grupAlinan + '/' + grup.ogeler.length + '</span></div>' +
        satirlar +
      '</section>';
    });

    marketIcerikEl.innerHTML = html;

    var haftaEtiket = haftaAraligiYaz(market.hafta);
    marketAltYaziEl.textContent = haftaEtiket + " · " + toplam + " malzeme, " + alinan + " alındı";
    if (alinan === toplam && toplam > 0) {
      marketAltYaziEl.textContent = haftaEtiket + " · Listenin tamamı alındı, sofra hazır.";
    }
    marketRozetGuncelle();
  }

  /* ---------------- YEMEK DÜZENLEME SAYFASI ---------------- */

  var perde = document.getElementById("perde");
  var sayfa = document.getElementById("yemek-sayfa");
  var sayfaBaslik = document.getElementById("yemek-sayfa-baslik");
  var yemekAdiInput = document.getElementById("yemek-adi");
  var malzemeSatirlariEl = document.getElementById("malzeme-satirlari");
  var yemekSilBtn = document.getElementById("yemek-sil-btn");
  var malzemeEkleBtn = document.getElementById("malzeme-ekle-btn");
  var sayfaKapatBtn = document.getElementById("sayfa-kapat");
  var yemekKaydetBtn = document.getElementById("yemek-kaydet-btn");

  var SIL_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  function malzemeSatiriCiz(ad, miktar) {
    var div = document.createElement("div");
    div.className = "malzeme-satir";
    div.innerHTML =
      '<input type="text" class="m-ad" placeholder="Malzeme" maxlength="60" autocomplete="off" aria-label="Malzeme adı (ör. soğan)">' +
      '<input type="text" class="m-miktar" placeholder="Miktar" maxlength="30" autocomplete="off" aria-label="Miktar (ör. 2 adet)" title="Miktar — ör. 2 adet, 500 gram">' +
      '<button class="sil-satir" aria-label="Bu malzemeyi satırdan kaldır">' + SIL_SVG + '</button>';
    div.querySelector(".m-ad").value = ad || "";
    div.querySelector(".m-miktar").value = miktar || "";
    div.querySelector(".sil-satir").addEventListener("click", function () {
      div.remove();
      if (malzemeSatirlariEl.children.length === 0) malzemeSatiriEkle();
      var ilk = malzemeSatirlariEl.querySelector(".m-ad");
      if (ilk) ilk.focus();
    });
    malzemeSatirlariEl.appendChild(div);
    return div;
  }

  var malzemeSatiriEkle = function () { return malzemeSatiriCiz("", ""); };

  function malzemeleriTopla() {
    var sonuc = [];
    Array.prototype.forEach.call(malzemeSatirlariEl.children, function (satir) {
      var ad = satir.querySelector(".m-ad").value.trim();
      var miktar = satir.querySelector(".m-miktar").value.trim();
      if (ad) sonuc.push({ ad: ad, miktar: miktar });
    });
    return sonuc;
  }

  function sayfaAc(gun, yemekId) {
    duzenleme = { hafta: aktifHafta, gun: gun, id: yemekId || null };
    malzemeSatirlariEl.innerHTML = "";

    if (yemekId) {
      var yemekler = gunYemekleri(aktifHafta, gun);
      var yemek = null;
      for (var i = 0; i < yemekler.length; i++) if (yemekler[i].id === yemekId) yemek = yemekler[i];
      if (yemek) {
        sayfaBaslik.textContent = GUN_ADLARI[gun] + " · Yemeği düzenle";
        yemekAdiInput.value = yemek.ad || "";
        (yemek.malzemeler || []).forEach(function (m) { malzemeSatiriCiz(m.ad, m.miktar); });
        yemekSilBtn.hidden = false;
      }
    }

    if (!yemekId) {
      sayfaBaslik.textContent = GUN_ADLARI[gun] + " · Yemek ekle";
      yemekAdiInput.value = "";
      malzemeSatiriEkle();
      yemekSilBtn.hidden = true;
    }
    if (malzemeSatirlariEl.children.length === 0) malzemeSatiriEkle();

    perde.hidden = false;
    sayfa.hidden = false;
    requestAnimationFrame(function () {
      perde.classList.add("acik");
      sayfa.classList.add("acik");
    });
    document.body.style.overflow = "hidden";
    setTimeout(function () { yemekAdiInput.focus(); }, 260);
  }

  function sayfaKapat() {
    perde.classList.remove("acik");
    sayfa.classList.remove("acik");
    document.body.style.overflow = "";
    setTimeout(function () {
      perde.hidden = true;
      sayfa.hidden = true;
    }, 240);
    duzenleme = null;
  }

  function yemekKaydet() {
    if (!duzenleme) return;
    var ad = yemekAdiInput.value.trim();
    if (!ad) {
      bildir("Yemeğe bir ad ver.");
      yemekAdiInput.focus();
      return;
    }
    var malzemeler = malzemeleriTopla();
    var hafta = haftaVerisi(duzenleme.hafta, true);
    var gun = duzenleme.gun;
    if (!hafta.gunler[gun]) hafta.gunler[gun] = [];

    if (duzenleme.id) {
      var liste = hafta.gunler[gun];
      for (var i = 0; i < liste.length; i++) {
        if (liste[i].id === duzenleme.id) {
          liste[i].ad = ad;
          liste[i].malzemeler = malzemeler;
          break;
        }
      }
    } else {
      hafta.gunler[gun].push({ id: yeniId(), ad: ad, malzemeler: malzemeler });
    }

    kaydet();
    sayfaKapat();
    planCiz();
    marketCiz();
    bildir(malzemeler.length > 0 ? ad + " eklendi, " + malzemeler.length + " malzeme işlendi." : ad + " eklendi. Malzeme eklemeyi unutma.");
  }

  function yemekSil() {
    if (!duzenleme || !duzenleme.id) return;
    var hafta = haftaVerisi(duzenleme.hafta, true);
    var liste = hafta.gunler[duzenleme.gun] || [];
    hafta.gunler[duzenleme.gun] = liste.filter(function (y) { return y.id !== duzenleme.id; });
    kaydet();
    sayfaKapat();
    planCiz();
    marketCiz();
    bildir("Yemek silindi.");
  }

  /* ---------------- BİLDİRİM ---------------- */

  var bildirimEl = document.getElementById("bildirim");
  var bildirimZaman = null;

  function bildir(metin) {
    bildirimEl.textContent = metin;
    bildirimEl.hidden = false;
    requestAnimationFrame(function () { bildirimEl.classList.add("acik"); });
    clearTimeout(bildirimZaman);
    bildirimZaman = setTimeout(function () {
      bildirimEl.classList.remove("acik");
      setTimeout(function () { bildirimEl.hidden = true; }, 200);
    }, 2600);
  }

  /* ---------------- GÖRÜNÜM DEĞİŞTİRME ---------------- */

  var sekmeler = document.querySelectorAll(".sekme");
  var gorunumPlan = document.getElementById("gorunum-plan");
  var gorunumMarket = document.getElementById("gorunum-market");

  function gorunumSec(ad) {
    sekmeler.forEach(function (s) {
      var secili = s.getAttribute("data-gorunum") === ad;
      s.setAttribute("aria-selected", secili ? "true" : "false");
    });
    gorunumPlan.hidden = ad !== "plan";
    gorunumMarket.hidden = ad !== "market";
    if (ad === "market") marketCiz();
  }

  sekmeler.forEach(function (s) {
    s.addEventListener("click", function () { gorunumSec(s.getAttribute("data-gorunum")); });
  });

  /* ---------------- OLAYLAR ---------------- */

  gunlerEl.addEventListener("click", function (e) {
    var ekle = e.target.closest("[data-ekle-gun]");
    if (ekle) {
      sayfaAc(Number(ekle.getAttribute("data-ekle-gun")), null);
      return;
    }
    var duz = e.target.closest("[data-duzenle-id]");
    if (duz) {
      sayfaAc(Number(duz.getAttribute("data-duzenle-gun")), duz.getAttribute("data-duzenle-id"));
    }
  });

  document.getElementById("onceki-hafta").addEventListener("click", function () {
    aktifHafta = haftaAnahtari(gunTarihi(aktifHafta, -7));
    planCiz();
  });

  document.getElementById("sonraki-hafta").addEventListener("click", function () {
    aktifHafta = haftaAnahtari(gunTarihi(aktifHafta, 7));
    planCiz();
  });

  buHaftaBtn.addEventListener("click", function () {
    aktifHafta = haftaAnahtari(new Date());
    planCiz();
  });

  document.getElementById("liste-olustur-btn").addEventListener("click", function () {
    var liste = listeHesapla(aktifHafta);
    if (liste.satirSayisi === 0) {
      bildir("Bu hafta için henüz malzeme girilmemiş.");
      gorunumSec("plan");
      return;
    }
    listeyiKaliciYap(liste);
    planCiz();
    gorunumSec("market");
    marketCiz();
    bildir(liste.satirSayisi + " malzeme tek listede toplandı.");
  });

  listeYenileBtn.addEventListener("click", function () {
    var liste = listeHesapla(aktifHafta);
    if (liste.satirSayisi === 0) {
      bildir("Bu hafta için malzeme bulunamadı.");
      return;
    }
    listeyiKaliciYap(liste);
    marketCiz();
    bildir("Liste bu haftanın planına göre yenilendi.");
  });

  listeTemizleBtn.addEventListener("click", function () {
    durum.market = null;
    kaydet();
    marketCiz();
    bildir("Market listesi temizlendi.");
  });

  marketIcerikEl.addEventListener("click", function (e) {
    var satir = e.target.closest("[data-isaretle]");
    if (!satir || !durum.market) return;
    var anahtar = satir.getAttribute("data-isaretle");
    if (!durum.market.isaretli) durum.market.isaretli = {};
    if (durum.market.isaretli[anahtar]) delete durum.market.isaretli[anahtar];
    else durum.market.isaretli[anahtar] = true;
    kaydet();
    marketCiz();
  });

  marketIcerikEl.addEventListener("keydown", function (e) {
    if (e.key !== " " && e.key !== "Enter") return;
    var satir = e.target.closest("[data-isaretle]");
    if (!satir) return;
    e.preventDefault();
    satir.click();
  });

  /* ---------------- SAYFA OLAYLARI ---------------- */

  sayfaKapatBtn.addEventListener("click", sayfaKapat);
  perde.addEventListener("click", sayfaKapat);
  yemekKaydetBtn.addEventListener("click", yemekKaydet);
  yemekSilBtn.addEventListener("click", yemekSil);
  malzemeEkleBtn.addEventListener("click", function () {
    var satir = malzemeSatiriEkle();
    satir.querySelector(".m-ad").focus();
  });

  yemekAdiInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      var ilk = malzemeSatirlariEl.querySelector(".m-ad");
      if (ilk) ilk.focus();
    }
  });

  malzemeSatirlariEl.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      var adlar = malzemeSatirlariEl.querySelectorAll(".m-ad");
      var sonAd = adlar[adlar.length - 1];
      if (document.activeElement === sonAd) {
        var yeni = malzemeSatiriEkle();
        yeni.querySelector(".m-ad").focus();
      } else {
        var sonraki = e.target.closest(".malzeme-satir").nextElementSibling;
        if (sonraki) (sonraki.querySelector(".m-ad") || sonraki.querySelector(".m-miktar")).focus();
        else e.target.blur();
      }
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && duzenleme) sayfaKapat();
  });

  // Başka sekmede değişiklik olursa planı tazele.
  window.addEventListener("storage", function (e) {
    if (e.key !== DEPO_ANAHTAR) return;
    durum = yukle();
    planCiz();
    marketCiz();
  });

  /* ---------------- BAŞLAT ---------------- */

  planCiz();
  marketCiz();
})();
