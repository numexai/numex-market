/* Mahalle Fırını — ürünler, süzme, sepet, sipariş, çalışma saati, buhar */
(function () {
  'use strict';

  var tl = function (id) { return document.getElementById(id); };
  var PARA = function (n) { return n.toFixed(2).replace('.', ',') + ' ₺'; };

  /* ---------------- Veri ---------------- */

  var URUNLER = [
    { id: 'simit',        ad: 'Simit',                aciklama: 'Susamlı, çıtır halka',           fiyat: 8,  kategori: 'simit', durum: 'var' },
    { id: 'acma',         ad: 'Açma',                 aciklama: 'Yumuşak dokulu, halka biçimli',  fiyat: 12, kategori: 'simit', durum: 'yok' },
    { id: 'kandil',       ad: 'Kandil Simidi',        aciklama: 'Bol susamlı, küçük halka',       fiyat: 10, kategori: 'simit', durum: 'var' },
    { id: 'ramazan',      ad: 'Ramazan Pidesi',       aciklama: 'Üzeri susamlı, yumuşak iç',      fiyat: 25, kategori: 'pide',  durum: 'var' },
    { id: 'kasarli-pide', ad: 'Kaşarlı Pide',         aciklama: 'Bol kaşarlı, sıcak servis',      fiyat: 40, kategori: 'pide',  durum: 'var' },
    { id: 'kiymali-pide', ad: 'Kıymalı Pide',         aciklama: 'Baharatlı kıyma harcı',          fiyat: 45, kategori: 'pide',  durum: 'yok' },
    { id: 'pogaca',       ad: 'Peynirli Poğaça',      aciklama: 'Beyaz peynirli, yumuşak',        fiyat: 12, kategori: 'borek', durum: 'var' },
    { id: 'su-boregi',    ad: 'Su Böreği (dilim)',    aciklama: 'Kat kat, sıcak dilim',           fiyat: 30, kategori: 'borek', durum: 'var' },
    { id: 'sigara-boregi',ad: 'Sigara Böreği',        aciklama: 'Çıtır, peynirli',                fiyat: 20, kategori: 'borek', durum: 'yok' },
    { id: 'somun',        ad: 'Somun Ekmek',          aciklama: 'Odun ateşinde, çıtır kabuk',     fiyat: 15, kategori: 'ekmek', durum: 'var' },
    { id: 'tam-bugday',   ad: 'Tam Buğday Ekmeği',    aciklama: 'Kepekli, doyurucu',              fiyat: 22, kategori: 'ekmek', durum: 'var' },
    { id: 'koy',          ad: 'Köy Ekmeği',           aciklama: 'Kocaman, taş fırın ekmeği',      fiyat: 18, kategori: 'ekmek', durum: 'var' }
  ];

  var KATEGORILER = [
    { id: 'hepsi', ad: 'Tümü' },
    { id: 'simit', ad: 'Simit & Açma' },
    { id: 'pide',  ad: 'Pide' },
    { id: 'borek', ad: 'Poğaça & Börek' },
    { id: 'ekmek', ad: 'Ekmek' }
  ];

  /* Gün: 0 Pazar … 6 Cumartesi. Dakika cinsinden çalışma saatleri. */
  var CALISMA = {
    0: { acilis: 7 * 60, kapanis: 18 * 60 },
    1: { acilis: 6 * 60, kapanis: 20 * 60 },
    2: { acilis: 6 * 60, kapanis: 20 * 60 },
    3: { acilis: 6 * 60, kapanis: 20 * 60 },
    4: { acilis: 6 * 60, kapanis: 20 * 60 },
    5: { acilis: 6 * 60, kapanis: 21 * 60 },
    6: { acilis: 6 * 60, kapanis: 21 * 60 }
  };

  function urunBul(id) {
    for (var i = 0; i < URUNLER.length; i++) { if (URUNLER[i].id === id) return URUNLER[i]; }
    return null;
  }

  function saatMetin(dk) {
    var s = Math.floor(dk / 60), d = dk % 60;
    return (s < 10 ? '0' : '') + s + ':' + (d < 10 ? '0' : '') + d;
  }

  /* ---------------- Çalışma saati ---------------- */

  function calismaDurumu(tarih) {
    tarih = tarih || new Date();
    var gun = tarih.getDay();
    var bugun = CALISMA[gun];
    var dk = tarih.getHours() * 60 + tarih.getMinutes();

    if (dk >= bugun.acilis && dk < bugun.kapanis) {
      return {
        acik: true,
        metin: 'Şu an açığız · ' + saatMetin(bugun.kapanis) + '’e kadar',
        detay: 'Bugün ' + saatMetin(bugun.acilis) + ' – ' + saatMetin(bugun.kapanis) + ' arasındayız.'
      };
    }

    var neZaman, hedefDk;
    if (dk < bugun.acilis) {
      neZaman = 'bugün';
      hedefDk = bugun.acilis;
    } else {
      neZaman = 'yarın';
      hedefDk = CALISMA[(gun + 1) % 7].acilis;
    }

    return {
      acik: false,
      metin: 'Şu an kapalıyız · ' + neZaman + ' ' + saatMetin(hedefDk) + '’de açılıyor',
      detay: 'Şu an kapalıyız. ' + neZaman + ' ' + saatMetin(hedefDk) + '’de açılıyoruz.'
    };
  }

  function durumGuncelle() {
    var d = calismaDurumu(new Date());
    var ust = tl('ustDurum');
    var alt = tl('durumMetin');
    if (ust) {
      ust.textContent = d.metin;
      ust.classList.toggle('acik', d.acik);
    }
    if (alt) {
      alt.textContent = d.metin;
      var kapsayici = alt.parentElement;
      if (kapsayici) kapsayici.classList.toggle('acik', d.acik);
    }
    var saat = tl('altSaat');
    if (saat) {
      saat.textContent = d.acik
        ? d.detay + ' Bugün ' + saatMetin(CALISMA[new Date().getDay()].kapanis) + '’e kadar tezgâh açık.'
        : d.detay;
    }
  }

  /* ---------------- Ürün kartları ve süzme ---------------- */

  var listeEl = tl('urunlerListe');
  var suzgecEl = tl('suzgec');
  var bosMesaj = tl('bosMesaj');
  var aktifKategori = 'hepsi';

  function kartYap(u) {
    var tukendi = u.durum === 'yok';
    var el = document.createElement('article');
    el.className = 'kart' + (tukendi ? ' kart-tukendi' : '');
    el.setAttribute('data-kategori', u.kategori);

    var ust = document.createElement('div');
    ust.className = 'kart-ust';

    var ad = document.createElement('h3');
    ad.className = 'kart-ad';
    ad.textContent = u.ad;

    var rozet = document.createElement('span');
    rozet.className = 'rozet ' + (tukendi ? 'rozet-yok' : 'rozet-var');
    rozet.textContent = tukendi ? 'Tükendi' : 'Bugün çıktı';

    ust.appendChild(ad);
    ust.appendChild(rozet);

    var aciklama = document.createElement('p');
    aciklama.className = 'kart-aciklama';
    aciklama.textContent = u.aciklama;

    var alt = document.createElement('div');
    alt.className = 'kart-alt';

    var fiyat = document.createElement('span');
    fiyat.className = 'fiyat';
    fiyat.textContent = PARA(u.fiyat);

    var dugme = document.createElement('button');
    dugme.type = 'button';
    dugme.className = 'btn btn-ekle';
    dugme.setAttribute('data-ekle', u.id);
    dugme.textContent = tukendi ? 'Tükendi' : 'Sepete ekle';
    if (tukendi) {
      dugme.disabled = true;
      dugme.setAttribute('aria-disabled', 'true');
    }

    alt.appendChild(fiyat);
    alt.appendChild(dugme);

    el.appendChild(ust);
    el.appendChild(aciklama);
    el.appendChild(alt);
    return el;
  }

  function urunleriCiz() {
    if (!listeEl) return;
    listeEl.innerHTML = '';
    for (var i = 0; i < URUNLER.length; i++) listeEl.appendChild(kartYap(URUNLER[i]));
    suz();
  }

  function suz() {
    var kartlar = listeEl.querySelectorAll('.kart');
    var gorunen = 0;
    for (var i = 0; i < kartlar.length; i++) {
      var uygun = aktifKategori === 'hepsi' || kartlar[i].getAttribute('data-kategori') === aktifKategori;
      kartlar[i].hidden = !uygun;
      if (uygun) gorunen++;
    }
    if (bosMesaj) bosMesaj.hidden = gorunen > 0;
  }

  function suzgecCiz() {
    if (!suzgecEl) return;
    suzgecEl.innerHTML = '';
    KATEGORILER.forEach(function (k) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = k.ad;
      b.setAttribute('data-kategori', k.id);
      b.setAttribute('aria-pressed', k.id === aktifKategori ? 'true' : 'false');
      b.addEventListener('click', function () {
        aktifKategori = k.id;
        var hepsi = suzgecEl.querySelectorAll('button');
        for (var i = 0; i < hepsi.length; i++) {
          hepsi[i].setAttribute('aria-pressed', hepsi[i].getAttribute('data-kategori') === aktifKategori ? 'true' : 'false');
        }
        suz();
      });
      suzgecEl.appendChild(b);
    });
  }

  /* ---------------- Sepet ---------------- */

  var SEPET_ANAHTAR = 'mahalle-firin-sepet-v1';
  var sepet = {};

  function sepetYukle() {
    try {
      var ham = localStorage.getItem(SEPET_ANAHTAR);
      var veri = ham ? JSON.parse(ham) : {};
      if (veri && typeof veri === 'object') {
        Object.keys(veri).forEach(function (id) {
          var adet = parseInt(veri[id], 10);
          if (urunBul(id) && adet > 0) sepet[id] = Math.min(adet, 99);
        });
      }
    } catch (e) { sepet = {}; }
  }

  function sepetKaydet() {
    try { localStorage.setItem(SEPET_ANAHTAR, JSON.stringify(sepet)); } catch (e) { /* gizli mod: sessizce geç */ }
  }

  function sepetAdedi() {
    return Object.keys(sepet).reduce(function (t, id) { return t + sepet[id]; }, 0);
  }

  function sepetTutari() {
    return Object.keys(sepet).reduce(function (t, id) {
      var u = urunBul(id);
      return t + (u ? u.fiyat * sepet[id] : 0);
    }, 0);
  }

  function sepetSatirlari() {
    return Object.keys(sepet).map(function (id) {
      var u = urunBul(id);
      return { urun: u, adet: sepet[id], satir: u.fiyat * sepet[id] };
    });
  }

  function sepetDuzenle(id, fark) {
    if (!sepet[id]) return;
    var yeni = sepet[id] + fark;
    if (yeni <= 0) delete sepet[id];
    else sepet[id] = Math.min(yeni, 99);
    sepetKaydet();
    sepetCiz();
  }

  function sepetSil(id) {
    delete sepet[id];
    sepetKaydet();
    sepetCiz();
  }

  var sepetListe = tl('sepetListe');
  var sepetBos = tl('sepetBos');

  function sepetCiz() {
    /* üst çubuk */
    var adetEl = tl('sepetAdet');
    var tutarEl = tl('sepetTutar');
    var adet = sepetAdedi();
    if (adetEl) adetEl.textContent = String(adet);
    if (tutarEl) tutarEl.textContent = PARA(sepetTutari());
    var toplamlar = [tl('sepetToplam'), tl('ozetToplam')];
    toplamlar.forEach(function (el) { if (el) el.textContent = PARA(sepetTutari()); });

    /* çekmece listesi */
    if (sepetListe) {
      sepetListe.innerHTML = '';
      var satirlar = sepetSatirlari();
      if (sepetBos) sepetBos.hidden = satirlar.length > 0;
      satirlar.forEach(function (s) {
        var li = document.createElement('li');

        var sol = document.createElement('div');
        var ad = document.createElement('div');
        ad.className = 'sepet-ad';
        ad.textContent = s.urun.ad;
        var birim = document.createElement('div');
        birim.className = 'sepet-birim';
        birim.textContent = PARA(s.urun.fiyat) + ' × ' + s.adet;
        sol.appendChild(ad);
        sol.appendChild(birim);

        var sag = document.createElement('div');
        sag.className = 'sepet-satir-toplam';
        sag.textContent = PARA(s.satir);

        var adetler = document.createElement('div');
        adetler.className = 'sepet-adetler';

        var eksi = document.createElement('button');
        eksi.type = 'button';
        eksi.textContent = '−';
        eksi.setAttribute('aria-label', s.urun.ad + ' adedini azalt');
        eksi.disabled = s.adet <= 1;
        eksi.addEventListener('click', function () { sepetDuzenle(s.urun.id, -1); });

        var sayi = document.createElement('span');
        sayi.textContent = String(s.adet);
        sayi.setAttribute('aria-label', s.urun.ad + ' adedi: ' + s.adet);

        var arti = document.createElement('button');
        arti.type = 'button';
        arti.textContent = '+';
        arti.setAttribute('aria-label', s.urun.ad + ' adedini artır');
        arti.addEventListener('click', function () { sepetDuzenle(s.urun.id, 1); });

        adetler.appendChild(eksi);
        adetler.appendChild(sayi);
        adetler.appendChild(arti);

        var kaldir = document.createElement('button');
        kaldir.type = 'button';
        kaldir.className = 'sepet-kaldir';
        kaldir.textContent = 'Sepetten çıkar';
        kaldir.addEventListener('click', function () { sepetSil(s.urun.id); });

        li.appendChild(sol);
        li.appendChild(sag);
        li.appendChild(adetler);
        li.appendChild(kaldir);
        sepetListe.appendChild(li);
      });
    }

    /* sipariş bölümündeki özet */
    var ozetListe = tl('ozetListe');
    var ozetBos = tl('ozetBos');
    if (ozetListe) {
      ozetListe.innerHTML = '';
      var s2 = sepetSatirlari();
      if (ozetBos) ozetBos.hidden = s2.length > 0;
      s2.forEach(function (s) {
        var li = document.createElement('li');
        var a = document.createElement('span');
        a.textContent = s.urun.ad + ' × ' + s.adet;
        var b = document.createElement('span');
        b.textContent = PARA(s.satir);
        li.appendChild(a);
        li.appendChild(b);
        ozetListe.appendChild(li);
      });
    }
  }

  /* ---------------- Sepet çekmecesi ---------------- */

  var cekmece = tl('cekmece');
  var perde = tl('perde');

  function cekmeceAc() {
    if (!cekmece) return;
    cekmece.classList.add('acik');
    cekmece.setAttribute('aria-hidden', 'false');
    if (perde) {
      perde.hidden = false;
      requestAnimationFrame(function () { perde.classList.add('gorunur'); });
    }
    var kapat = tl('sepetKapat');
    if (kapat) kapat.focus();
  }

  function cekmeceKapat() {
    if (!cekmece) return;
    cekmece.classList.remove('acik');
    cekmece.setAttribute('aria-hidden', 'true');
    if (perde) {
      perde.classList.remove('gorunur');
      setTimeout(function () { if (!cekmece.classList.contains('acik')) perde.hidden = true; }, 240);
    }
    var ac = tl('sepetAc');
    if (ac) ac.focus();
  }

  /* ---------------- Sipariş formu ---------------- */

  var form = tl('siparisForm');
  var adAlan = tl('alanAd'), telAlan = tl('alanTelefon'), saatAlan = tl('alanSaat');
  var adInput = tl('ad'), telInput = tl('telefon'), saatSelect = tl('teslim');
  var formHata = tl('formHata');

  function hataGoster(alan, metinId, mesaj) {
    var p = tl(metinId);
    if (alan) alan.classList.add('hata');
    if (p) p.textContent = mesaj;
  }

  function hataTemizle(alan, metinId) {
    var p = tl(metinId);
    if (alan) alan.classList.remove('hata');
    if (p) p.textContent = '';
  }

  function telefonRakam(deger) {
    var d = String(deger || '').replace(/\D/g, '');
    if (d.length === 12 && d.indexOf('90') === 0) d = d.slice(2);
    if (d.length === 11 && d.charAt(0) === '0') d = d.slice(1);
    return d;
  }

  function telefonBicim(deger) {
    var d = telefonRakam(deger);
    if (d.length !== 10) return deger;
    return '0' + d.slice(0, 3) + ' ' + d.slice(3, 6) + ' ' + d.slice(6, 8) + ' ' + d.slice(8, 10);
  }

  /* Teslim saatleri: bugün kalan saatler; yetmezse yarının saatleri. */
  function teslimSlotlari(simdi) {
    simdi = simdi || new Date();
    var liste = [];
    var bugun = CALISMA[simdi.getDay()];
    var dk = simdi.getHours() * 60 + simdi.getMinutes();
    var ilk = bugun.acilis;
    if (dk + 20 > ilk) ilk = Math.ceil((dk + 20) / 15) * 15;

    for (var t = ilk; t <= bugun.kapanis - 15; t += 15) {
      liste.push({ gun: 'bugün', dk: t, etiket: 'Bugün ' + saatMetin(t) });
    }

    if (liste.length < 4) {
      var yarin = CALISMA[(simdi.getDay() + 1) % 7];
      for (var y = yarin.acilis; y <= yarin.kapanis - 15; y += 30) {
        liste.push({ gun: 'yarın', dk: y, etiket: 'Yarın ' + saatMetin(y) });
      }
    }
    return liste;
  }

  function saatleriDoldur() {
    if (!saatSelect) return;
    var secili = saatSelect.value;
    var slots = teslimSlotlari(new Date());
    saatSelect.innerHTML = '';
    var ilk = document.createElement('option');
    ilk.value = '';
    ilk.textContent = 'Saat seçin';
    saatSelect.appendChild(ilk);
    slots.forEach(function (s) {
      var o = document.createElement('option');
      o.value = s.gun + '|' + s.dk;
      o.textContent = s.etiket;
      saatSelect.appendChild(o);
    });
    if (secili) {
      var varMi = false;
      for (var i = 0; i < saatSelect.options.length; i++) {
        if (saatSelect.options[i].value === secili) varMi = true;
      }
      if (varMi) saatSelect.value = secili;
    }
  }

  function seciliSaatTarihi() {
    if (!saatSelect || !saatSelect.value) return null;
    var parca = saatSelect.value.split('|');
    var d = new Date();
    if (parca[0] === 'yarın') d.setDate(d.getDate() + 1);
    var dk = parseInt(parca[1], 10);
    d.setHours(Math.floor(dk / 60), dk % 60, 0, 0);
    return d;
  }

  function dogrula() {
    var gecerli = true;
    var ilkHatali = null;

    hataTemizle(adAlan, 'hataAd');
    hataTemizle(telAlan, 'hataTelefon');
    hataTemizle(saatAlan, 'hataSaat');
    if (formHata) { formHata.hidden = true; formHata.textContent = ''; }

    /* ad */
    var ad = (adInput && adInput.value ? adInput.value : '').trim().replace(/\s+/g, ' ');
    if (ad.length < 2) {
      hataGoster(adAlan, 'hataAd', 'Lütfen adını yaz. En az 2 harf olmalı.');
      gecerli = false;
      ilkHatali = ilkHatali || adInput;
    } else if (ad.length > 60) {
      hataGoster(adAlan, 'hataAd', 'Adın çok uzun görünüyor. Kısaltıp tekrar dener misin?');
      gecerli = false;
      ilkHatali = ilkHatali || adInput;
    } else if (!/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(ad)) {
      hataGoster(adAlan, 'hataAd', 'Adında en az bir harf olmalı. Örn. Ayşe Yılmaz');
      gecerli = false;
      ilkHatali = ilkHatali || adInput;
    }

    /* telefon */
    var ham = telInput ? telInput.value : '';
    var rakam = telefonRakam(ham);
    if (!String(ham).trim()) {
      hataGoster(telAlan, 'hataTelefon', 'Telefon numaranı yaz. Örnek: 0532 123 45 67');
      gecerli = false;
      ilkHatali = ilkHatali || telInput;
    } else if (rakam.length !== 10) {
      hataGoster(telAlan, 'hataTelefon',
        'Telefon numarası 10 hane olmalı; girdiğin numara ' + rakam.length + ' hane. Örnek: 0532 123 45 67');
      gecerli = false;
      ilkHatali = ilkHatali || telInput;
    } else if (rakam.charAt(0) !== '5') {
      hataGoster(telAlan, 'hataTelefon',
        'Cep telefonu 5 ile başlamalı. Örnek: 0532 123 45 67');
      gecerli = false;
      ilkHatali = ilkHatali || telInput;
    }

    /* saat */
    var secili = seciliSaatTarihi();
    if (!secili) {
      hataGoster(saatAlan, 'hataSaat', 'Teslim saatini seç.');
      gecerli = false;
      ilkHatali = ilkHatali || saatSelect;
    } else if (secili.getTime() <= Date.now() + 5 * 60 * 1000) {
      hataGoster(saatAlan, 'hataSaat', 'Seçtiğin saat geçmiş. Daha ileri bir saat seç.');
      gecerli = false;
      ilkHatali = ilkHatali || saatSelect;
    } else {
      var gunAyari = CALISMA[secili.getDay()];
      var sDk = secili.getHours() * 60 + secili.getMinutes();
      if (sDk < gunAyari.acilis || sDk > gunAyari.kapanis - 15) {
        hataGoster(saatAlan, 'hataSaat',
          'Seçtiğin saat çalışma saatimiz dışında. O gün ' + saatMetin(gunAyari.acilis) + ' – ' + saatMetin(gunAyari.kapanis) + ' arasındayız.');
        gecerli = false;
        ilkHatali = ilkHatali || saatSelect;
      }
    }

    /* sepet */
    if (sepetAdedi() === 0) {
      if (formHata) {
        formHata.hidden = false;
        formHata.textContent = 'Sepetin boş. Önce yukarıdaki tezgâhtan ürün ekle, sonra siparişi tamamla.';
      }
      gecerli = false;
      ilkHatali = ilkHatali || tl('urunler');
    }

    if (ilkHatali && ilkHatali.focus) {
      ilkHatali.focus({ preventScroll: true });
      if (ilkHatali.scrollIntoView) ilkHatali.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    return gecerli;
  }

  function siparisiGonder() {
    var satirlar = sepetSatirlari();
    var toplam = sepetTutari();
    var ad = adInput.value.trim().replace(/\s+/g, ' ');
    var tel = telefonBicim(telInput.value);
    var saat = seciliSaatTarihi();

    var gunAdi = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'][saat.getDay()];
    var simdi = new Date();
    var bugunMu = saat.getDate() === simdi.getDate() && saat.getMonth() === simdi.getMonth();
    var yarin = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate() + 1);
    var yarinMu = saat.getDate() === yarin.getDate() && saat.getMonth() === yarin.getMonth();
    var kod = 'MF-' + String(saat.getMonth() + 1).padStart(2, '0') + String(saat.getDate()).padStart(2, '0') +
      '-' + String(Math.floor(1000 + Math.random() * 9000));

    var ozet = tl('onayOzet');
    if (ozet) {
      ozet.innerHTML = '';
      satirlar.forEach(function (s) {
        var div = document.createElement('div');
        var dt = document.createElement('dt');
        dt.textContent = s.urun.ad + ' × ' + s.adet;
        var dd = document.createElement('dd');
        dd.textContent = PARA(s.satir);
        div.appendChild(dt);
        div.appendChild(dd);
        ozet.appendChild(div);
      });
      var satirlar2 = [
        ['Toplam', PARA(toplam)],
        ['Ad Soyad', ad],
        ['Telefon', tel],
        ['Teslim', (bugunMu ? 'Bugün ' : (yarinMu ? 'Yarın ' : gunAdi + ' ')) + saatMetin(saat.getHours() * 60 + saat.getMinutes())]
      ];
      satirlar2.forEach(function (cift) {
        var div = document.createElement('div');
        var dt = document.createElement('dt');
        dt.textContent = cift[0];
        var dd = document.createElement('dd');
        dd.textContent = cift[1];
        div.appendChild(dt);
        div.appendChild(dd);
        ozet.appendChild(div);
      });
    }

    var noEl = tl('onayNo');
    if (noEl) noEl.textContent = 'Sipariş no: ' + kod;

    sepet = {};
    sepetKaydet();
    sepetCiz();

    if (form) form.hidden = true;
    var onay = tl('onay');
    if (onay) {
      onay.hidden = false;
      onay.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  /* ---------------- Buhar ---------------- */

  function buharBaslat() {
    var canvas = tl('buhar');
    var foto = document.querySelector('.vitrin-foto');
    var vitrin = document.querySelector('.vitrin');
    if (!canvas || !foto || !vitrin) return;

    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var W = 0, H = 0, dpr = 1;
    var harita = { ox: 0, oy: 0, cw: 0, ch: 0 };
    var parcalar = [];
    var son = 0;
    var gorunur = true;
    var yavas = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* Fotoğraf üzerindeki sıcak tezgâh noktaları (0–1 arası görsel koordinatı) */
    var KAYNAKLAR = [
      { fx: 0.29, fy: 0.455, b: 0.95 },
      { fx: 0.44, fy: 0.505, b: 1.00 },
      { fx: 0.52, fy: 0.465, b: 0.88 },
      { fx: 0.60, fy: 0.430, b: 1.05 },
      { fx: 0.68, fy: 0.445, b: 0.90 },
      { fx: 0.72, fy: 0.415, b: 0.75 },
      { fx: 0.47, fy: 0.575, b: 0.95 }
    ];

    function haritaHesapla() {
      var iw = foto.naturalWidth || 1280;
      var ih = foto.naturalHeight || 960;
      var olcek = Math.max(W / iw, H / ih);       /* object-fit: cover */
      harita.cw = iw * olcek;
      harita.ch = ih * olcek;
      harita.ox = (W - harita.cw) / 2;            /* object-position: 50% 0% */
      harita.oy = 0;
    }

    function yeniParca(baslangicta) {
      var k = KAYNAKLAR[Math.floor(Math.random() * KAYNAKLAR.length)];
      var omur = 8 + Math.random() * 5;
      return {
        b: k.b * (0.72 + Math.random() * 0.5),
        x: harita.ox + k.fx * harita.cw + (Math.random() - 0.5) * harita.cw * 0.035,
        y: harita.oy + k.fy * harita.ch + (Math.random() - 0.5) * harita.ch * 0.02,
        omur: omur,
        yas: baslangicta ? Math.random() * omur : 0,
        faz: Math.random() * Math.PI * 2,
        sal: 5 + Math.random() * 11,
        hiz: 14 + Math.random() * 16
      };
    }

    function boyutla() {
      var r = vitrin.getBoundingClientRect();
      W = Math.max(1, Math.round(r.width));
      H = Math.max(1, Math.round(r.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      haritaHesapla();

      var adet = W < 640 ? 14 : 22;
      parcalar = [];
      for (var i = 0; i < adet; i++) parcalar.push(yeniParca(true));
    }

    function ciz(zaman) {
      requestAnimationFrame(ciz);
      if (!son) son = zaman;
      var dt = Math.min((zaman - son) / 1000, 0.05);
      son = zaman;
      if (!gorunur || document.hidden) return;

      ctx.clearRect(0, 0, W, H);
      var hizCarpan = yavas ? 0.4 : 1;

      for (var i = 0; i < parcalar.length; i++) {
        var p = parcalar[i];
        p.yas += dt * hizCarpan;
        var t = p.yas / p.omur;
        if (t >= 1) { parcalar[i] = yeniParca(false); continue; }

        p.y -= p.hiz * dt * hizCarpan;
        p.x += Math.sin(p.yas * 0.8 + p.faz) * p.sal * dt * hizCarpan;

        var yar = Math.max(16, H * 0.075) * p.b * (0.45 + 1.35 * t);
        var alfa = Math.sin(Math.PI * t) * 0.15;

        /* tutam: dikeyde uzatılmış, kenarı yumuşak */
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(1, 1.55);
        var g = ctx.createRadialGradient(0, 0, 0, 0, 0, yar);
        g.addColorStop(0, 'rgba(255,248,235,' + alfa.toFixed(3) + ')');
        g.addColorStop(0.45, 'rgba(255,241,219,' + (alfa * 0.48).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(255,236,211,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, yar, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    if ('ResizeObserver' in window) {
      new ResizeObserver(function () { boyutla(); }).observe(vitrin);
    } else {
      window.addEventListener('resize', boyutla);
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (girisler) {
        gorunur = girisler[0].isIntersecting;
      }, { threshold: 0 }).observe(vitrin);
    }
    foto.addEventListener('load', function () { haritaHesapla(); });

    boyutla();
    requestAnimationFrame(ciz);

    /* ölçüm için */
    window.__buhar = {
      parca: function () { return parcalar.length; },
      ozet: function () {
        return parcalar.reduce(function (t, p) { return t + Math.round(p.x) + Math.round(p.y); }, 0);
      },
      boyut: function () { return { W: W, H: H }; }
    };
  }

  /* ---------------- Bağlantılar ---------------- */

  function bagla() {
    var sepetAc = tl('sepetAc');
    if (sepetAc) sepetAc.addEventListener('click', cekmeceAc);

    var kapat = tl('sepetKapat');
    if (kapat) kapat.addEventListener('click', cekmeceKapat);

    if (perde) perde.addEventListener('click', cekmeceKapat);

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && cekmece && cekmece.classList.contains('acik')) cekmeceKapat();
    });

    var gec = tl('sipariseGec');
    if (gec) gec.addEventListener('click', function () { cekmeceKapat(); });

    var ozetCekmece = tl('ozetCekmece');
    if (ozetCekmece) ozetCekmece.addEventListener('click', cekmeceAc);

    if (listeEl) {
      listeEl.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('[data-ekle]') : null;
        if (!b) return;
        var id = b.getAttribute('data-ekle');
        var u = urunBul(id);
        if (!u || u.durum === 'yok') return;
        sepet[id] = Math.min((sepet[id] || 0) + 1, 99);
        sepetKaydet();
        sepetCiz();
        b.textContent = 'Eklendi ✓';
        setTimeout(function () { b.textContent = 'Sepete ekle'; }, 1100);
      });
    }

    if (telInput) {
      telInput.addEventListener('blur', function () {
        if (telInput.value.trim()) telInput.value = telefonBicim(telInput.value);
      });
      telInput.addEventListener('input', function () { hataTemizle(telAlan, 'hataTelefon'); });
    }
    if (adInput) adInput.addEventListener('input', function () { hataTemizle(adAlan, 'hataAd'); });
    if (saatSelect) saatSelect.addEventListener('change', function () { hataTemizle(saatAlan, 'hataSaat'); });

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (dogrula()) siparisiGonder();
      });
    }

    var yeni = tl('yeniSiparis');
    if (yeni) {
      yeni.addEventListener('click', function () {
        var onay = tl('onay');
        if (onay) onay.hidden = true;
        if (form) {
          form.hidden = false;
          form.reset();
          hataTemizle(adAlan, 'hataAd');
          hataTemizle(telAlan, 'hataTelefon');
          hataTemizle(saatAlan, 'hataSaat');
          if (formHata) formHata.hidden = true;
        }
        saatleriDoldur();
        var bas = tl('urunler');
        if (bas) bas.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }

  /* ---------------- Başlat ---------------- */

  sepetYukle();
  suzgecCiz();
  urunleriCiz();
  sepetCiz();
  saatleriDoldur();
  durumGuncelle();
  bagla();
  buharBaslat();

  setInterval(durumGuncelle, 30000);
  setInterval(saatleriDoldur, 60000);

  /* test kancaları */
  window.__firin = {
    calismaDurumu: calismaDurumu,
    teslimSlotlari: teslimSlotlari,
    telefonRakam: telefonRakam,
    urunSayisi: URUNLER.length,
    sepet: function () { return JSON.parse(JSON.stringify(sepet)); },
    sepetTutari: sepetTutari,
    toplamAdet: sepetAdedi
  };
})();
