/* Ödeme Takvimi — aylık harcama ve abonelik takibi
   Tek dosya, bağımlılıksız. Veri cihazda (localStorage) tutulur, internet gerekmez. */
(function () {
  "use strict";

  var DEPO_ANAHTAR = "odeme-takvimi-v1";
  var UYARI_GUN = 3;          // ödeme gününe kaç gün kala uyarılsın
  var GECIKME_TAKIP_GUN = 5;  // ödendi işaretlenmezse kaç gün sonra "gecikti" sayılsın

  var KATEGORILER = [
    { id: "kira", ad: "Kira", ikon: "home" },
    { id: "fatura", ad: "Fatura", ikon: "bolt" },
    { id: "abonelik", ad: "Abonelik", ikon: "play" },
    { id: "kredi", ad: "Kredi / Taksit", ikon: "card" },
    { id: "diger", ad: "Diğer", ikon: "dots" }
  ];

  var IKONLAR = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    bolt: '<path d="M13 2L4 14h6l-1 8 9-12h-6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    play: '<rect x="3" y="5" width="18" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10 9.5l5 2.5-5 2.5z" fill="currentColor"/>',
    card: '<rect x="2.5" y="5" width="19" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M2.5 10h19" stroke="currentColor" stroke-width="1.8"/>',
    dots: '<circle cx="6" cy="12" r="1.7" fill="currentColor"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/><circle cx="18" cy="12" r="1.7" fill="currentColor"/>',
    uyari: '<path d="M12 4l9 16H3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 10v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="17" r="1" fill="currentColor"/>'
  };

  var AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
  var AYLAR_KISA = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
  var GUNLER_KISA = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];

  /* ---------- DURUM ---------- */
  var durum = {
    odemeler: [],
    odendi: {},          // { "odemeId|2026-12": true }
    gorunum: "takvim",
    yil: 0,
    ay: 0,               // 0-11
    seciliGun: 0,
    duzenlenenId: null,
    form: { kategori: "abonelik", tekrar: "aylik" }
  };

  var bugun = (function () {
    var d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  })();

  /* ---------- YARDIMCILAR ---------- */
  function ikon(ad, ekSinif) {
    return '<svg viewBox="0 0 24 24" class="ikon ' + (ekSinif || "") + '" aria-hidden="true">' + (IKONLAR[ad] || "") + "</svg>";
  }

  function para(deger) {
    var sayi = Number(deger) || 0;
    var bicim = sayi.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return bicim + " ₺";
  }

  function kirp(deger, basamak) {
    var k = Math.pow(10, basamak);
    return Math.round(deger * k) / k;
  }

  function ayinGunSayisi(yil, ay) {
    return new Date(yil, ay + 1, 0).getDate();
  }

  function anahtar(deger) {
    return deger.getFullYear() + "-" + String(deger.getMonth() + 1).padStart(2, "0");
  }

  function kisaTarih(gun, ay, yil) {
    return gun + " " + AYLAR_KISA[(ay + 12) % 12] + " " + yil;
  }

  function gunFarki(a, b) {
    return Math.round((a.getTime() - b.getTime()) / 86400000);
  }

  function benzersizId() {
    return "o" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function tarihiTemizle(yil, ay, gun) {
    // Ayın 31'i olmayan aylarda son güne çek
    var son = ayinGunSayisi(yil, ay);
    return new Date(yil, ay, Math.min(gun, son));
  }

  function kacis(metin) {
    return String(metin).replace(/[&<>"']/g, function (k) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[k];
    });
  }

  /* ---------- KAYIT ---------- */
  function yukle() {
    try {
      var ham = localStorage.getItem(DEPO_ANAHTAR);
      if (!ham) return;
      var veri = JSON.parse(ham);
      if (Array.isArray(veri.odemeler)) durum.odemeler = veri.odemeler;
      if (veri.odendi && typeof veri.odendi === "object") durum.odendi = veri.odendi;
    } catch (e) {
      durum.odemeler = [];
      durum.odendi = {};
    }
  }

  function kaydet() {
    try {
      localStorage.setItem(DEPO_ANAHTAR, JSON.stringify({ odemeler: durum.odemeler, odendi: durum.odendi }));
    } catch (e) {
      bildir("Kayıt yapılamadı. Tarayıcının depolama alanı dolu olabilir.");
    }
  }

  /* ---------- HESAP: ödeme belirli bir ayda var mı, ne zaman ---------- */
  function buAyGecerliMi(odeme, yil, ay) {
    if (odeme.tekrar === "aylik") return true;
    if (typeof odeme.yilAy === "string" && odeme.yilAy) {
      return odeme.yilAy === anahtar(new Date(yil, ay, 1));
    }
    return false;
  }

  function odemeTarihi(odeme, yil, ay) {
    return tarihiTemizle(yil, ay, odeme.gun);
  }

  function odendiMi(odeme, yil, ay) {
    return !!durum.odendi[odeme.id + "|" + yil + "-" + String(ay + 1).padStart(2, "0")];
  }

  function odendiIsaretle(odeme, yil, ay, deger) {
    var k = odeme.id + "|" + yil + "-" + String(ay + 1).padStart(2, "0");
    if (deger) durum.odendi[k] = true;
    else delete durum.odendi[k];
    kaydet();
  }

  function buAyKayitlari(yil, ay) {
    return durum.odemeler.filter(function (o) { return buAyGecerliMi(o, yil, ay); });
  }

  /* Durum: odendi | gecikti | yaklasan | bekliyor */
  function durumHesapla(odeme, yil, ay) {
    if (odendiMi(odeme, yil, ay)) return "odendi";
    var tarih = odemeTarihi(odeme, yil, ay);
    var fark = gunFarki(tarih, bugun);
    if (fark < 0) {
      if (-fark > GECIKME_TAKIP_GUN) return "gecikti";
      return "yaklasan";
    }
    if (fark <= UYARI_GUN) return "yaklasan";
    return "bekliyor";
  }

  function durumEtiketi(durumAdi, tarih) {
    var fark = gunFarki(tarih, bugun);
    if (durumAdi === "odendi") return '<span class="etiket etiket-odendi">Ödendi</span>';
    if (durumAdi === "gecikti") return '<span class="etiket etiket-gecikme">' + (-fark) + " gün gecikti</span>";
    if (durumAdi === "yaklasan") {
      if (fark === 0) return '<span class="etiket etiket-yaklasan">Bugün</span>';
      if (fark > 0) return '<span class="etiket etiket-yaklasan">' + fark + " gün kaldı</span>";
      return '<span class="etiket etiket-yaklasan">' + (-fark) + " gün geçti</span>";
    }
    return "";
  }

  /* ---------- AY GEZME ---------- */
  function ayDegistir(fark) {
    var d = new Date(durum.yil, durum.ay + fark, 1);
    durum.yil = d.getFullYear();
    durum.ay = d.getMonth();
    durum.seciliGun = 0;
    ciz();
  }

  /* ---------- ÇİZİM ---------- */
  function ciz() {
    ozetCiz();
    takvimCiz();
    listeCiz();
    dagitimCiz();
    var etiket = AYLAR[durum.ay] + " " + durum.yil;
    document.getElementById("ozetAy").textContent = etiket;
    document.getElementById("ustAltYazi").textContent = etiket;
  }

  function ozetCiz() {
    var yil = durum.yil, ay = durum.ay;
    var kayitlar = buAyKayitlari(yil, ay);
    var toplam = 0, odenen = 0, odenenAdet = 0;
    var yaklasan = 0, geciken = 0;

    kayitlar.forEach(function (o) {
      var tutar = Number(o.tutar) || 0;
      toplam += tutar;
      var durumAdi = durumHesapla(o, yil, ay);
      if (durumAdi === "odendi") { odenen += tutar; odenenAdet++; }
      if (durumAdi === "yaklasan") yaklasan++;
      if (durumAdi === "gecikti") geciken++;
    });

    document.getElementById("ozetTutar").textContent = para(toplam);
    document.getElementById("ozetOdenen").textContent = para(odenen);
    document.getElementById("ozetKalan").textContent = para(Math.max(toplam - odenen, 0));
    document.getElementById("ozetAdet").textContent = String(kayitlar.length);

    // Alt yazı: geçen aya göre fark
    var onceki = new Date(yil, ay - 1, 1);
    var oncekiToplam = buAyKayitlari(onceki.getFullYear(), onceki.getMonth()).reduce(function (t, o) {
      return t + (Number(o.tutar) || 0);
    }, 0);
    var alt = "";
    if (toplam > 0 && oncekiToplam > 0) {
      var fark = toplam - oncekiToplam;
      var yuzde = Math.round(Math.abs(fark) / oncekiToplam * 100);
      if (Math.abs(fark) < 0.5) alt = "Geçen ayla aynı";
      else if (fark > 0) alt = "Geçen aya göre " + para(fark) + " fazla (%" + yuzde + ")";
      else alt = "Geçen aya göre " + para(-fark) + " az (%" + yuzde + ")";
    } else if (kayitlar.length > 0) {
      alt = kayitlar.length + " ödemenin toplamı";
    }
    document.getElementById("ozetAlt").textContent = alt;

    // İlerleme: bu ayın günlerine göre ödenen tutar oranı
    var oran = toplam > 0 ? Math.round(odenen / toplam * 100) : 0;
    document.getElementById("ilerlemeDolu").style.width = Math.min(oran, 100) + "%";

    var bugunAyniAy = bugun.getFullYear() === yil && bugun.getMonth() === ay;
    var ilerlemeYazi;
    if (kayitlar.length === 0) {
      ilerlemeYazi = "Bu ay için kayıtlı ödeme yok.";
    } else if (odenenAdet === kayitlar.length) {
      ilerlemeYazi = "Bu ayın ödemeleri tamamlandı.";
    } else {
      ilerlemeYazi = String(odenenAdet) + " / " + String(kayitlar.length) + " ödeme yapıldı";
      if (bugunAyniAy) {
        var kalanGun = ayinGunSayisi(yil, ay) - bugun.getDate();
        ilerlemeYazi += " · ayın bitmesine " + kalanGun + " gün";
      }
    }
    document.getElementById("ilerlemeYazi").textContent = ilerlemeYazi;

    // Uyarı kartı: yaklaşan / geciken
    var kart = document.getElementById("uyariKart");
    if ((yaklasan > 0 || geciken > 0) && bugunAyniAy) {
      var parcalar = [];
      if (yaklasan > 0) parcalar.push(yaklasan + " ödeme yaklaşıyor");
      if (geciken > 0) parcalar.push(geciken + " ödeme gecikti");
      kart.hidden = false;
      kart.innerHTML = ikon("uyari") + "<span>" + parcalar.join(" · ") + " — görmek için dokun</span>";
    } else {
      kart.hidden = true;
    }
  }

  function takvimCiz() {
    var yil = durum.yil, ay = durum.ay;
    var kapsayici = document.getElementById("takvim");
    var gunSayisi = ayinGunSayisi(yil, ay);
    var ilkGun = new Date(yil, ay, 1).getDay(); // 0 = Pazar
    var bosluk = (ilkGun + 6) % 7;               // Pazartesi başlangıç

    var gunluk = {};
    buAyKayitlari(yil, ay).forEach(function (o) {
      var g = Math.min(o.gun, gunSayisi);
      if (!gunluk[g]) gunluk[g] = [];
      gunluk[g].push(o);
    });

    var html = "";
    for (var b = 0; b < bosluk; b++) {
      html += '<div class="gun gun-bos" aria-hidden="true"></div>';
    }
    for (var g = 1; g <= gunSayisi; g++) {
      var liste = gunluk[g] || [];
      var tarih = new Date(yil, ay, g);
      var siniflar = ["gun"];
      var toplam = liste.reduce(function (t, o) { return t + (Number(o.tutar) || 0); }, 0);
      var tumuOdendi = liste.length > 0 && liste.every(function (o) { return odendiMi(o, yil, ay); });
      var yaklasanVar = liste.some(function (o) { return durumHesapla(o, yil, ay) === "yaklasan"; });
      var gecikenVar = liste.some(function (o) { return durumHesapla(o, yil, ay) === "gecikti"; });

      if (tarih.getTime() === bugun.getTime()) siniflar.push("gun-bugun");
      if (tumuOdendi) siniflar.push("gun-gecmis");
      else if (gecikenVar) siniflar.push("gun-gecikme");
      else if (yaklasanVar) siniflar.push("gun-yaklasan");
      if (durum.seciliGun === g) siniflar.push("gun-secili");

      var noktalar = "";
      if (liste.length > 0) {
        if (liste.length === 1) {
          noktalar = '<i class="fazla" data-adet="•"></i>';
        } else if (liste.length <= 3) {
          for (var n = 0; n < liste.length; n++) noktalar += "<i></i>";
        } else {
          noktalar = '<i class="fazla" data-adet="' + liste.length + " ödeme" + '"></i>';
        }
      }

      var etiket = g + " " + AYLAR[ay];
      if (liste.length > 0) {
        etiket += ", " + liste.length + " ödeme, toplam " + para(toplam);
      }
      html += '<button type="button" class="' + siniflar.join(" ") + '" data-gun="' + g + '" aria-label="' + kacis(etiket) + '">' +
        '<span class="gun-rakam">' + g + "</span>" +
        '<span class="gun-noktalar">' + noktalar + "</span>" +
        (liste.length > 0 ? '<span class="gun-tutar">' + Math.round(toplam).toLocaleString("tr-TR") + "</span>" : "") +
        "</button>";
    }
    kapsayici.innerHTML = html;
    gunDetayCiz(gunluk);
  }

  function gunDetayCiz(gunluk) {
    var kutu = document.getElementById("gunDetay");
    if (!durum.seciliGun) {
      kutu.hidden = true;
      kutu.innerHTML = "";
      return;
    }
    var liste = gunluk[durum.seciliGun] || [];
    if (liste.length === 0) {
      kutu.innerHTML = '<p class="takvim-alt-baslik">' + durum.seciliGun + " " + AYLAR[durum.ay] + "</p>" +
        '<p class="ipucu" style="margin:0">Bu gün için planlanmış ödeme yok.</p>';
      kutu.hidden = false;
      return;
    }
    var toplam = liste.reduce(function (t, o) { return t + (Number(o.tutar) || 0); }, 0);
    var html = '<p class="takvim-alt-baslik">' + durum.seciliGun + " " + AYLAR[durum.ay] + " · " + para(toplam) + "</p>";
    html += '<div class="liste">' + liste.map(function (o) { return kayitHtml(o); }).join("") + "</div>";
    kutu.innerHTML = html;
    kutu.hidden = false;
  }

  function kategoriAdi(id) {
    for (var i = 0; i < KATEGORILER.length; i++) if (KATEGORILER[i].id === id) return KATEGORILER[i].ad;
    return "Diğer";
  }

  function kayitHtml(o) {
    var yil = durum.yil, ay = durum.ay;
    var tarih = odemeTarihi(o, yil, ay);
    var durumAdi = durumHesapla(o, yil, ay);
    var meta = [kategoriAdi(o.kategori)];
    if (o.tekrar === "yillik") meta.push("yılda bir");
    else if (o.tekrar === "tek") meta.push("tek seferlik");
    if (o.not) meta.push(o.not);
    var odendi = durumAdi === "odendi";
    return '<div class="kayit-satir' + (odendi ? " kayit-gecmis" : "") + '">' +
      '<button type="button" class="kayit" data-duzenle="' + o.id + '">' +
      '<span class="kayit-tarih"><strong>' + tarih.getDate() + '</strong><span>' + AYLAR_KISA[ay] + "</span></span>" +
      '<span class="kayit-orta">' +
      '<span class="kayit-ad">' + kacis(o.ad) + "</span>" +
      '<span class="kayit-meta">' + kacis(meta.join(" · ")) + "</span>" +
      "</span>" +
      '<span class="kayit-sag"><span class="kayit-tutar">' + para(o.tutar) + "</span>" +
      durumEtiketi(durumAdi, tarih) + "</span>" +
      "</button>" +
      '<button type="button" class="odendi-dugme' + (odendi ? " isaretli" : "") + '" data-odendi="' + o.id + '" aria-pressed="' + (odendi ? "true" : "false") + '" aria-label="' + kacis((odendi ? "Ödeme işaretini kaldır: " : "Ödendi olarak işaretle: ") + o.ad) + '">' +
      '<svg viewBox="0 0 24 24" class="ikon" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      "</button>" +
      "</div>";
  }

  function listeCiz() {
    var kutu = document.getElementById("liste");
    var yil = durum.yil, ay = durum.ay;
    var kayitlar = buAyKayitlari(yil, ay).slice();

    if (kayitlar.length === 0) {
      kutu.innerHTML = bosHtml("Bu ay kayıtlı ödeme yok", "Kira, fatura ve aboneliklerini ekleyerek başla. Eklediğin her ödeme bu takvimde görünür.");
      return;
    }

    var bugunAyniAy = bugun.getFullYear() === yil && bugun.getMonth() === ay;

    function sirala(liste) {
      return liste.sort(function (a, b) {
        return odemeTarihi(a, yil, ay) - odemeTarihi(b, yil, ay);
      });
    }

    var gruplar = [];
    if (bugunAyniAy) {
      var gecikmis = [], yaklasan = [], bekleyen = [], odenmis = [];
      kayitlar.forEach(function (o) {
        var d = durumHesapla(o, yil, ay);
        if (d === "gecikti") gecikmis.push(o);
        else if (d === "yaklasan") yaklasan.push(o);
        else if (d === "odendi") odenmis.push(o);
        else bekleyen.push(o);
      });
      if (gecikmis.length) gruplar.push({ baslik: "Gecikti", liste: sirala(gecikmis) });
      if (yaklasan.length) gruplar.push({ baslik: "Bu hafta", liste: sirala(yaklasan) });
      if (bekleyen.length) gruplar.push({ baslik: "Sırada", liste: sirala(bekleyen) });
      if (odenmis.length) gruplar.push({ baslik: "Ödendi", liste: sirala(odenmis) });
    } else {
      gruplar.push({ baslik: AYLAR[ay] + " " + yil, liste: sirala(kayitlar) });
    }

    var html = "";
    gruplar.forEach(function (grup) {
      html += '<p class="liste-grup-baslik">' + kacis(grup.baslik) + " · " + grup.liste.length + "</p>";
      html += grup.liste.map(kayitHtml).join("");
    });
    kutu.innerHTML = html;
  }

  function bosHtml(baslik, metin) {
    return '<div class="bos">' +
      '<span class="bos-isaret">' + ikon("card") + "</span>" +
      '<p class="bos-baslik">' + kacis(baslik) + "</p>" +
      '<p class="bos-metin">' + kacis(metin) + "</p>" +
      "</div>";
  }

  function dagitimCiz() {
    var yil = durum.yil, ay = durum.ay;
    var kayitlar = buAyKayitlari(yil, ay);
    var kutu = document.getElementById("dagitim");

    if (kayitlar.length === 0) {
      kutu.innerHTML = bosHtml("Dağılım için henüz veri yok", "Birkaç ödeme ekledikten sonra hangi kategoriye ne kadar gittiğini burada görürsün.");
    } else {
      var toplamlar = {};
      kayitlar.forEach(function (o) {
        var k = o.kategori || "diger";
        toplamlar[k] = (toplamlar[k] || 0) + (Number(o.tutar) || 0);
      });
      var toplam = Object.keys(toplamlar).reduce(function (t, k) { return t + toplamlar[k]; }, 0);
      var satirlar = Object.keys(toplamlar).map(function (k) { return { id: k, tutar: toplamlar[k] }; });
      satirlar.sort(function (a, b) { return b.tutar - a.tutar; });

      kutu.innerHTML = satirlar.map(function (s) {
        var oran = toplam > 0 ? Math.round(s.tutar / toplam * 100) : 0;
        return '<div class="dagitim-satir">' +
          '<div class="dagitim-ust">' +
          '<span class="dagitim-ad">' + kacis(kategoriAdi(s.id)) + "</span>" +
          '<span class="dagitim-tutar">' + para(s.tutar) + "<small>%" + oran + "</small></span>" +
          "</div>" +
          '<div class="dagitim-cubuk"><div class="dagitim-dolu" style="width:' + oran + '%"></div></div>' +
          "</div>";
      }).join("");
    }

    // Aylık düzenli yük
    var duzenli = durum.odemeler.filter(function (o) { return o.tekrar === "aylik"; });
    var duzenliKutu = document.getElementById("duzenli");
    if (duzenli.length === 0) {
      duzenliKutu.innerHTML = '<p class="ipucu" style="margin:0">Her ay tekrarlanan ödeme eklediğinde aylık toplam yükün burada birikir.</p>';
      document.getElementById("duzenliIpucu").hidden = true;
    } else {
      document.getElementById("duzenliIpucu").hidden = false;
      duzenli.sort(function (a, b) { return (Number(b.tutar) || 0) - (Number(a.tutar) || 0); });
      var yuk = duzenli.reduce(function (t, o) { return t + (Number(o.tutar) || 0); }, 0);
      duzenliKutu.innerHTML = duzenli.map(function (o) {
        return '<div class="duzenli-satir"><span>' + kacis(o.ad) + '</span><strong>' + para(o.tutar) + "</strong></div>";
      }).join("") +
        '<div class="duzenli-toplam"><span>Aylık toplam yükü</span><strong>' + para(yuk) + "</strong></div>" +
        '<p class="ipucu" style="margin:12px 0 0">Yıl boyunca: ' + para(yuk * 12) + "</p>";
    }
  }

  /* ---------- KART (FORM) ---------- */
  var perde = document.getElementById("perde");
  var kart = document.getElementById("kart");
  var oncekiOdak = null;

  function gunSecenekleriDoldur() {
    var sec = document.getElementById("alanGun");
    var html = "";
    for (var g = 1; g <= 31; g++) {
      var ek = g >= 29 ? " (ayın son gününe göre ayarlanır)" : "";
      html += '<option value="' + g + '">Her ayın ' + g + '. günü' + ek + "</option>";
    }
    sec.innerHTML = html;
  }

  function yilAySecenekleriDoldur() {
    var sec = document.getElementById("alanYilAy");
    var html = "";
    for (var i = -1; i <= 18; i++) {
      var d = new Date(durum.yil, durum.ay + i, 1);
      html += '<option value="' + anahtar(d) + '">' + AYLAR[d.getMonth()] + " " + d.getFullYear() + "</option>";
    }
    sec.innerHTML = html;
  }

  function kategoriSecDoldur() {
    var kutu = document.getElementById("kategoriSec");
    kutu.innerHTML = KATEGORILER.map(function (k) {
      return '<button type="button" class="kategori-secim" data-kategori="' + k.id + '" role="radio" aria-checked="false">' +
        ikon(k.ikon) + "<span>" + k.ad + "</span></button>";
    }).join("");
  }

  function kategoriIsaretle(id) {
    durum.form.kategori = id;
    Array.prototype.forEach.call(document.querySelectorAll(".kategori-secim"), function (b) {
      var secili = b.getAttribute("data-kategori") === id;
      b.classList.toggle("secili", secili);
      b.setAttribute("aria-checked", secili ? "true" : "false");
    });
  }

  function tekrarIsaretle(deger) {
    durum.form.tekrar = deger;
    Array.prototype.forEach.call(document.querySelectorAll(".secim"), function (b) {
      var secili = b.getAttribute("data-tekrar") === deger;
      b.classList.toggle("secim-aktif", secili);
      b.setAttribute("aria-checked", secili ? "true" : "false");
    });
    document.getElementById("yilAyAlani").hidden = deger === "aylik";
  }

  function kartiAc(id) {
    var o = null;
    if (id) {
      for (var i = 0; i < durum.odemeler.length; i++) if (durum.odemeler[i].id === id) o = durum.odemeler[i];
    }
    durum.duzenlenenId = o ? o.id : null;
    oncekiOdak = document.activeElement;

    document.getElementById("formHata").hidden = true;
    document.getElementById("alanTutar").classList.remove("hatali");
    document.getElementById("alanAd").classList.remove("hatali");

    if (o) {
      document.getElementById("kartBaslik").textContent = "Ödemeyi düzenle";
      document.getElementById("kaydetDugme").textContent = "Güncelle";
      document.getElementById("silDugme").hidden = false;
      document.getElementById("alanAd").value = o.ad;
      document.getElementById("alanTutar").value = Number(o.tutar).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      document.getElementById("alanGun").value = String(gunAyarli(o.gun));
      document.getElementById("alanNot").value = o.not || "";
      kategoriIsaretle(o.kategori);
      tekrarIsaretle(o.tekrar === "yillik" || o.tekrar === "tek" ? o.tekrar : "aylik");
      if (o.yilAy) document.getElementById("alanYilAy").value = o.yilAy;
    } else {
      document.getElementById("kartBaslik").textContent = "Ödeme ekle";
      document.getElementById("kaydetDugme").textContent = "Kaydet";
      document.getElementById("silDugme").hidden = true;
      document.getElementById("alanAd").value = "";
      document.getElementById("alanTutar").value = "";
      document.getElementById("alanNot").value = "";
      var varsayilanGun = (bugun.getFullYear() === durum.yil && bugun.getMonth() === durum.ay) ? bugun.getDate() : 1;
      document.getElementById("alanGun").value = String(Math.min(Math.max(varsayilanGun, 1), 31));
      kategoriIsaretle("abonelik");
      tekrarIsaretle("aylik");
      yilAySecenekleriDoldur();
      document.getElementById("alanYilAy").value = anahtar(new Date(durum.yil, durum.ay, 1));
    }

    yilAySecenekleriDoldur();
    if (o && o.yilAy) document.getElementById("alanYilAy").value = o.yilAy;

    perde.hidden = false;
    document.body.style.overflow = "hidden";
    setTimeout(function () {
      document.getElementById("alanAd").focus();
    }, 120);
  }

  function gunAyarli(gun) {
    // yılda bir / tek seferlik kayıtta saklanan günün gerçek değeri (31 olabilir)
    return Math.max(1, Math.min(31, Number(gun) || 1));
  }

  function kartiKapat() {
    perde.hidden = true;
    document.body.style.overflow = "";
    if (oncekiOdak && oncekiOdak.focus) oncekiOdak.focus();
  }

  function tutarCoz(metin) {
    if (typeof metin !== "string") return NaN;
    var temiz = metin.replace(/\s|₺|TL/gi, "").trim();
    if (!temiz) return NaN;
    // "1.250,50" -> 1250.50 ; "1250.50" -> 1250.50 ; "1250,5" -> 1250.5
    if (temiz.indexOf(",") > -1) {
      // Türkçe yazım: nokta binlik ayırıcı, virgül ondalık ("11.500,50")
      temiz = temiz.replace(/\./g, "").replace(",", ".");
    } else if (/^\d{1,3}(\.\d{3})+$/.test(temiz)) {
      temiz = temiz.replace(/\./g, "");
    }
    var sayi = Number(temiz);
    return isFinite(sayi) ? sayi : NaN;
  }

  function formuKaydet(olay) {
    olay.preventDefault();
    var hata = document.getElementById("formHata");
    var adAlani = document.getElementById("alanAd");
    var tutarAlani = document.getElementById("alanTutar");
    var ad = adAlani.value.trim();
    var tutar = tutarCoz(tutarAlani.value);

    hata.hidden = true;
    adAlani.classList.remove("hatali");
    tutarAlani.classList.remove("hatali");

    if (!ad) {
      hata.textContent = "Ödemeye bir ad ver (ör. Netflix, Kira).";
      hata.hidden = false;
      adAlani.classList.add("hatali");
      adAlani.focus();
      return;
    }
    if (!isFinite(tutar) || tutar <= 0) {
      hata.textContent = "Geçerli bir tutar gir (ör. 149,99).";
      hata.hidden = false;
      tutarAlani.classList.add("hatali");
      tutarAlani.focus();
      return;
    }
    if (tutar > 10000000) {
      hata.textContent = "Tutar çok büyük görünüyor, tekrar kontrol et.";
      hata.hidden = false;
      tutarAlani.classList.add("hatali");
      tutarAlani.focus();
      return;
    }

    var gun = Number(document.getElementById("alanGun").value) || 1;
    var tekrar = durum.form.tekrar;
    var yilAy = document.getElementById("alanYilAy").value;
    var veri = {
      ad: ad,
      tutar: kirp(tutar, 2),
      gun: gun,
      kategori: durum.form.kategori,
      tekrar: tekrar,
      yilAy: tekrar === "aylik" ? "" : yilAy,
      not: document.getElementById("alanNot").value.trim()
    };

    if (durum.duzenlenenId) {
      durum.odemeler = durum.odemeler.map(function (o) {
        return o.id === durum.duzenlenenId ? Object.assign({}, o, veri) : o;
      });
      bildir(veri.ad + " güncellendi");
    } else {
      veri.id = benzersizId();
      veri.eklenme = new Date().toISOString();
      durum.odemeler.push(veri);
      // yılda bir / tek seferlik kaydı başka aya düştüyse o aya geç
      if (veri.yilAy) {
        var hedefYil = Number(veri.yilAy.split("-")[0]);
        var hedefAy = Number(veri.yilAy.split("-")[1]) - 1;
        durum.yil = hedefYil;
        durum.ay = hedefAy;
      }
      bildir(veri.ad + " eklendi");
    }

    kaydet();
    kartiKapat();
    ciz();
    uyarilariKontrolEt(true);
  }

  /* ---------- SİLME ---------- */
  var onayGeriCagri = null;
  var onayPerde = document.getElementById("onayPerde");

  function onayIste(metin, geriCagri) {
    document.getElementById("onayMetin").textContent = metin;
    onayGeriCagri = geriCagri;
    onayPerde.hidden = false;
    setTimeout(function () { document.getElementById("onayVazgec").focus(); }, 80);
  }

  function onayKapat() {
    onayPerde.hidden = true;
    onayGeriCagri = null;
  }

  function odemeSil() {
    if (!durum.duzenlenenId) return;
    var silinecek = durum.duzenlenenId;
    var o = durum.odemeler.filter(function (x) { return x.id === silinecek; })[0];
    onayIste('"' + (o ? o.ad : "Bu ödeme") + '" silinsin mi? Bu işlem geri alınamaz.', function () {
      durum.odemeler = durum.odemeler.filter(function (x) { return x.id !== silinecek; });
      Object.keys(durum.odendi).forEach(function (k) {
        if (k.indexOf(silinecek + "|") === 0) delete durum.odendi[k];
      });
      kaydet();
      kartiKapat();
      ciz();
      bildir("Ödeme silindi");
    });
  }

  /* ---------- BİLDİRİM ---------- */
  function bildir(metin) {
    var kat = document.getElementById("bildirimKat");
    var kutu = document.createElement("div");
    kutu.className = "bildirim";
    kutu.textContent = metin;
    kat.appendChild(kutu);
    setTimeout(function () {
      kutu.style.opacity = "0";
      kutu.style.transition = "opacity .3s ease";
      setTimeout(function () { if (kutu.parentNode) kutu.parentNode.removeChild(kutu); }, 320);
    }, 2600);
  }

  function sistemBildirimiDestekli() {
    return "Notification" in window;
  }

  function bildirimDurumu() {
    if (!sistemBildirimiDestekli()) return "yok";
    return Notification.permission; // granted | denied | default
  }

  function bildirimDugmesiniGuncelle() {
    var yazi = document.getElementById("altBildirimYazi");
    var dugme = document.getElementById("altBildirim");
    var d = bildirimDurumu();
    if (d === "granted") {
      yazi.textContent = "Hatırlatıcı açık";
      dugme.classList.add("acik");
      dugme.setAttribute("aria-label", "Hatırlatıcı açık");
    } else if (d === "denied") {
      yazi.textContent = "Hatırlatıcı kapalı";
      dugme.classList.remove("acik");
      dugme.setAttribute("aria-label", "Bildirim izni verilmemiş");
    } else {
      yazi.textContent = "Hatırlatıcı";
      dugme.classList.remove("acik");
    }
  }

  function hatirlaticiIste() {
    if (!sistemBildirimiDestekli()) {
      bildir("Bu tarayıcı sistem bildirimini desteklemiyor. Ödemeler sayfasındaki uyarı kartını kullanabilirsin.");
      return;
    }
    var d = bildirimDurumu();
    if (d === "granted") {
      bildir("Hatırlatıcı zaten açık. Uygulamayı açık tuttuğunda yaklaşan ödemelerde uyarı alırsın.");
      return;
    }
    if (d === "denied") {
      bildir("Bildirim izni engellenmiş. Tarayıcı ayarlarından site bildirimlerine izin vermen gerekiyor.");
      return;
    }
    Notification.requestPermission().then(function (sonuc) {
      bildirimDugmesiniGuncelle();
      if (sonuc === "granted") {
        bildir("Hatırlatıcı açıldı. Yaklaşan ödemelerde seni uyaracağım.");
        uyarilariKontrolEt(true);
      } else {
        bildir("Bildirim izni verilmedi. Uygulama içi uyarılar çalışmaya devam eder.");
      }
    });
  }

  var sonUyariImzasi = "";

  function uyarilariKontrolEt(zorla) {
    if (bugun.getFullYear() !== durum.yil || bugun.getMonth() !== durum.ay) return;
    var kayitlar = buAyKayitlari(durum.yil, durum.ay);
    var uyarilacak = kayitlar.filter(function (o) {
      var d = durumHesapla(o, durum.yil, durum.ay);
      return d === "yaklasan" || d === "gecikti";
    });
    if (uyarilacak.length === 0) return;

    var imza = uyarilacak.map(function (o) { return o.id; }).sort().join(",") + "@" + bugun.getTime();
    if (!zorla && imza === sonUyariImzasi) return;
    sonUyariImzasi = imza;

    // Uygulama içi bildirim (tek seferde özet)
    var metin;
    if (uyarilacak.length === 1) {
      var o = uyarilacak[0];
      var tarih = odemeTarihi(o, durum.yil, durum.ay);
      var fark = gunFarki(tarih, bugun);
      metin = o.ad + " (" + para(o.tutar) + ") " + (fark === 0 ? "bugün ödeniyor" : fark > 0 ? fark + " gün sonra ödeniyor" : (-fark) + " gün gecikti");
    } else {
      metin = uyarilacak.length + " ödeme yaklaşıyor veya gecikmiş durumda. Listeye göz at.";
    }

    // Sistem bildirimi (izin varsa) — günde bir kez
    if (bildirimDurumu() === "granted") {
      var gunAnahtar = "odeme-takvimi-bildirim-" + bugun.getTime();
      if (!localStorage.getItem(gunAnahtar)) {
        var secenekler = { body: metin, icon: "icons/icon-192.png", tag: "odeme-hatirlatma" };
        var bildirimiGoster = function (kayit) {
          if (kayit && kayit.showNotification) return kayit.showNotification("Ödeme Takvimi", secenekler);
          return Promise.resolve(new Notification("Ödeme Takvimi", secenekler));
        };
        try {
          var hazir = window.isSecureContext && navigator.serviceWorker
            ? navigator.serviceWorker.getRegistration().catch(function () { return null; })
            : Promise.resolve(null);
          hazir.then(bildirimiGoster).then(function () {
            localStorage.setItem(gunAnahtar, "1");
          }).catch(function () {
            localStorage.setItem(gunAnahtar, "1");
          });
        } catch (e) {
          bildir("Yaklaşan ödeme var: " + metin);
        }
      }
    }
  }

  /* ---------- OLAY BAĞLAMA ---------- */
  function bagla() {
    document.getElementById("ekleUst").addEventListener("click", function () { kartiAc(null); });
    document.getElementById("altEkle").addEventListener("click", function () { kartiAc(null); });
    document.getElementById("kartKapat").addEventListener("click", kartiKapat);
    document.getElementById("kaydetDugme").addEventListener("click", function (e) { /* form submit yakalar */ });
    document.getElementById("odemeForm").addEventListener("submit", formuKaydet);
    document.getElementById("silDugme").addEventListener("click", odemeSil);
    document.getElementById("altBildirim").addEventListener("click", hatirlaticiIste);

    document.getElementById("oncekiAy").addEventListener("click", function () { ayDegistir(-1); });
    document.getElementById("sonrakiAy").addEventListener("click", function () { ayDegistir(1); });

    document.getElementById("uyariKart").addEventListener("click", function () {
      var ilk = document.querySelector('.kayit[data-duzenle]');
      sekmeSec("liste");
      if (ilk) ilk.scrollIntoView({ behavior: "smooth", block: "center" });
    });

    perde.addEventListener("click", function (e) {
      if (e.target === perde) kartiKapat();
    });

    document.getElementById("onayVazgec").addEventListener("click", onayKapat);
    document.getElementById("onayTamam").addEventListener("click", function () {
      var geriCagri = onayGeriCagri;
      onayKapat();
      if (typeof geriCagri === "function") geriCagri();
    });
    onayPerde.addEventListener("click", function (e) {
      if (e.target === onayPerde) onayKapat();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if (!onayPerde.hidden) onayKapat();
        else if (!perde.hidden) kartiKapat();
      }
    });

    // Sekmeler
    Array.prototype.forEach.call(document.querySelectorAll(".sekme"), function (b) {
      b.addEventListener("click", function () { sekmeSec(b.getAttribute("data-gorunum")); });
    });

    // Kategori seçimi
    document.getElementById("kategoriSec").addEventListener("click", function (e) {
      var b = e.target.closest("[data-kategori]");
      if (b) kategoriIsaretle(b.getAttribute("data-kategori"));
    });

    // Tekrar seçimi
    document.getElementById("tekrarSec").addEventListener("click", function (e) {
      var b = e.target.closest("[data-tekrar]");
      if (b) tekrarIsaretle(b.getAttribute("data-tekrar"));
    });

    // Takvim ve liste tıklamaları
    document.getElementById("takvim").addEventListener("click", function (e) {
      var gunDugme = e.target.closest("[data-gun]");
      if (gunDugme) {
        var g = Number(gunDugme.getAttribute("data-gun"));
        durum.seciliGun = durum.seciliGun === g ? 0 : g;
        takvimCiz();
        return;
      }
    });
    document.getElementById("gunDetay").addEventListener("click", kayitTikla);
    document.getElementById("liste").addEventListener("click", kayitTikla);
  }

  function kayitTikla(olay) {
    var odendiDugme = olay.target.closest("[data-odendi]");
    if (odendiDugme) {
      var id = odendiDugme.getAttribute("data-odendi");
      var odeme = null;
      for (var i = 0; i < durum.odemeler.length; i++) if (durum.odemeler[i].id === id) odeme = durum.odemeler[i];
      if (!odeme) return;
      var suAn = odendiMi(odeme, durum.yil, durum.ay);
      odendiIsaretle(odeme, durum.yil, durum.ay, !suAn);
      bildir(suAn ? odeme.ad + " ödenmedi olarak işaretlendi" : odeme.ad + " ödendi olarak işaretlendi");
      ciz();
      return;
    }
    var duzenle = olay.target.closest("[data-duzenle]");
    if (duzenle) kartiAc(duzenle.getAttribute("data-duzenle"));
  }

  function sekmeSec(ad) {
    durum.gorunum = ad;
    Array.prototype.forEach.call(document.querySelectorAll(".sekme"), function (b) {
      var aktif = b.getAttribute("data-gorunum") === ad;
      b.classList.toggle("sekme-aktif", aktif);
      b.setAttribute("aria-selected", aktif ? "true" : "false");
    });
    document.getElementById("panelTakvim").hidden = ad !== "takvim";
    document.getElementById("panelListe").hidden = ad !== "liste";
    document.getElementById("panelOzet").hidden = ad !== "ozet";
  }

  /* ---------- BAŞLAT ---------- */
  function baslat() {
    yukle();
    durum.yil = bugun.getFullYear();
    durum.ay = bugun.getMonth();
    gunSecenekleriDoldur();
    yilAySecenekleriDoldur();
    kategoriSecDoldur();
    kategoriIsaretle("abonelik");
    tekrarIsaretle("aylik");
    bagla();
    bildirimDugmesiniGuncelle();
    ciz();
    setTimeout(function () { uyarilariKontrolEt(false); }, 900);

    // Servis çalışanı (çevrimdışı) — sadece http(s) üzerinde
    if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
      window.addEventListener("load", function () {
        navigator.serviceWorker.register("sw.js").catch(function () { /* çevrimdışı desteklenmiyor, uygulama yine çalışır */ });
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", baslat);
  } else {
    baslat();
  }
})();
