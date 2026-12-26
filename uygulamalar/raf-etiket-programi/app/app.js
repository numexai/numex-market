/* Raf Etiketi — ekran mantığı: ürün kaydı (localStorage), sekmeler, form, A4 yazdırma, yedek. */
(function () {
  'use strict';

  var C = window.RafCore;
  var DEPO = 'raf-etiketi:veri:v1';
  var durum = { urunler: [], secili: [] };
  var duzenlenenId = null;
  var aktifSekme = 'urunler';
  var bildirimZaman = null;

  function $(sec) { return document.querySelector(sec); }
  function $$(sec) { return Array.prototype.slice.call(document.querySelectorAll(sec)); }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------------- Kayıt ---------------- */
  function yukle() {
    try {
      var ham = localStorage.getItem(DEPO);
      if (!ham) return;
      var veri = JSON.parse(ham);
      if (veri && Array.isArray(veri.urunler)) durum.urunler = veri.urunler.filter(Boolean);
      if (veri && Array.isArray(veri.secili)) {
        durum.secili = veri.secili.filter(function (id) {
          return durum.urunler.some(function (u) { return u.id === id; });
        });
      }
    } catch (e) {
      durum.urunler = []; durum.secili = [];
    }
  }

  function kaydet() {
    try {
      localStorage.setItem(DEPO, JSON.stringify({ surum: 1, urunler: durum.urunler, secili: durum.secili }));
      return true;
    } catch (e) {
      bildir('Kayıt yapılamadı: tarayıcının veri saklama iznini kontrol edin.');
      return false;
    }
  }

  function yeniId() {
    return 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function urunBul(id) {
    for (var i = 0; i < durum.urunler.length; i++) if (durum.urunler[i].id === id) return durum.urunler[i];
    return null;
  }
  function seciliMi(id) { return durum.secili.indexOf(id) !== -1; }
  function seciliUrunler() {
    var out = [];
    for (var i = 0; i < durum.secili.length; i++) {
      var u = urunBul(durum.secili[i]);
      if (u) out.push(u);
    }
    return out;
  }

  /* ---------------- Bildirim ---------------- */
  function bildir(mesaj) {
    var el = $('#bildirim');
    el.textContent = mesaj;
    el.classList.add('acik');
    if (bildirimZaman) clearTimeout(bildirimZaman);
    bildirimZaman = setTimeout(function () { el.classList.remove('acik'); }, 4200);
  }

  function tarihYaz(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    try {
      return d.toLocaleString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch (e) { return ''; }
  }

  /* ---------------- Etiket HTML'i ---------------- */
  function etiketHtml(urun) {
    var b = C.etiketBilgisi(urun);
    var barkod = '';
    if (b.barkodSvg) {
      barkod = b.barkodSvg + '<div class="barkod-rakam">' + esc(b.barkodYazi) + '</div>';
    } else if (b.barkodYazi) {
      barkod = '<div class="barkod-rakam">' + esc(b.barkodYazi) + '</div>';
    }
    return '<div class="etiket">' +
      '<div class="etiket-ad">' + esc(b.ad || 'Ürün adı') + '</div>' +
      '<div class="etiket-orta">' +
        '<div class="etiket-fiyat">' + esc(b.fiyatYazi) + '</div>' +
        '<div class="etiket-gram">' + esc(b.gramYazi) + '</div>' +
      '</div>' +
      '<div class="etiket-kilo">' + esc(b.kiloYazi) + '</div>' +
      '<div class="etiket-barkod">' + barkod + '</div>' +
    '</div>';
  }

  function sayfalarHtml(urunler) {
    return C.sayfalaraDiz(urunler).map(function (sayfa) {
      return '<div class="etiket-sayfasi">' + sayfa.map(etiketHtml).join('') + '</div>';
    }).join('');
  }

  /* ---------------- Çizim ---------------- */
  function ciz() {
    sekmeleriCiz();
    urunleriCiz();
    degisenleriCiz();
    kagidiCiz();
  }

  function sekmeleriCiz() {
    var degisenSayisi = C.fiyatiDegisenler(durum.urunler).length;
    $('#sayi-urun').textContent = durum.urunler.length;
    var rozet = $('#sayi-degisen');
    rozet.textContent = degisenSayisi;
    rozet.classList.toggle('bos', degisenSayisi === 0);
    $('#sayi-secili').textContent = durum.secili.length;

    $$('.sekme').forEach(function (b) {
      var secili = b.getAttribute('data-sekme') === aktifSekme;
      b.classList.toggle('secili', secili);
      b.setAttribute('aria-selected', secili ? 'true' : 'false');
      if (b.getAttribute('data-sekme') === 'degisenler') b.classList.toggle('dikkat', degisenSayisi > 0);
    });
    ['urunler', 'degisenler', 'kagit'].forEach(function (s) {
      $('#panel-' + s).classList.toggle('gizli', s !== aktifSekme);
    });
  }

  function urunleriCiz() {
    var kutu = $('#urun-listesi');
    var q = ($('#arama').value || '').trim().toLocaleLowerCase('tr');
    var qRakam = C.barkodTemizle(q);
    var liste = durum.urunler.slice().sort(function (a, b) {
      return String(a.ad || '').localeCompare(String(b.ad || ''), 'tr');
    });
    if (q) {
      liste = liste.filter(function (u) {
        var ad = String(u.ad || '').toLocaleLowerCase('tr');
        if (ad.indexOf(q) !== -1) return true;
        return qRakam.length >= 3 && C.barkodTemizle(u.barkod).indexOf(qRakam) !== -1;
      });
    }

    if (!durum.urunler.length) {
      kutu.innerHTML = '<div class="bos-durum"><strong>Henüz ürün yok</strong>' +
        '“+ Yeni Ürün Ekle” düğmesine bas; ürünün adını, fiyatını, gramajını ve barkodunu yaz. Etiket hemen hazır olsun.</div>';
      return;
    }
    if (!liste.length) {
      kutu.innerHTML = '<div class="bos-durum"><strong>“' + esc($('#arama').value.trim()) + '” bulunamadı</strong>Arama kutusunu temizleyip tekrar dene.</div>';
      return;
    }

    kutu.innerHTML = liste.map(function (u) {
      var b = C.etiketBilgisi(u);
      var sec = seciliMi(u.id);
      var altParca = [];
      if (b.gramYazi) altParca.push(b.gramYazi);
      if (b.kiloYazi) altParca.push(b.kiloYazi);
      altParca.push(b.barkod ? 'Barkod ' + b.barkod : 'Barkod yok');
      var degisti = u.degisti
        ? '<span class="etiket-degisti">Fiyat değişti · eski ' + esc(C.fiyatYaz(u.oncekiFiyat)) + '</span>'
        : '';
      return '<article class="urun-kart' + (sec ? ' secili' : '') + '" data-id="' + esc(u.id) + '" tabindex="0">' +
        '<label class="secim"><input type="checkbox" class="etiket-sec"' + (sec ? ' checked' : '') + ' aria-label="' + esc(u.ad) + ' etiketini kâğıda ekle"><span>Etikete ekle</span></label>' +
        '<div class="urun-bilgi">' +
          '<div class="urun-ad">' + esc(u.ad) + degisti + '</div>' +
          '<div class="urun-alt">' + esc(altParca.join(' · ')) + '</div>' +
        '</div>' +
        '<div class="urun-fiyat">' + esc(b.fiyatYazi) + '</div>' +
        '<button type="button" class="btn btn-cizgi" data-duzenle="' + esc(u.id) + '">Düzenle</button>' +
      '</article>';
    }).join('');
  }

  function degisenleriCiz() {
    var kutu = $('#degisen-listesi');
    var liste = C.fiyatiDegisenler(durum.urunler).sort(function (a, b) {
      return String(b.degisimTarihi || '').localeCompare(String(a.degisimTarihi || ''));
    });

    $('#btn-tumunu-ekle').classList.toggle('gizli', liste.length === 0);

    if (!liste.length) {
      kutu.innerHTML = '<div class="bos-durum"><strong>Fiyatı değişen ürün yok</strong>' +
        'Bir ürünün fiyatını düzenleyip değiştirdiğinde burada ayrı listelenir; etiketini kolayca kâğıda ekleyip yazdırırsın.</div>';
      return;
    }

    kutu.innerHTML = liste.map(function (u) {
      var sec = seciliMi(u.id);
      var b = C.etiketBilgisi(u);
      return '<article class="degisen-kart' + (sec ? ' secili' : '') + '" data-id="' + esc(u.id) + '">' +
        '<div>' +
          '<div class="urun-ad">' + esc(u.ad) + '</div>' +
          '<div class="degisim">' +
            '<span class="eski">' + esc(C.fiyatYaz(u.oncekiFiyat)) + '</span>' +
            '<span class="ok" aria-hidden="true">→</span>' +
            '<span class="yeni">' + esc(C.fiyatYaz(u.fiyat)) + '</span>' +
            '<span class="kucuk-not">' + (b.gramYazi ? esc(b.gramYazi) + ' · ' : '') + (b.kiloYazi ? esc(b.kiloYazi) : '') + '</span>' +
          '</div>' +
          '<div class="kucuk-not">Değişim: ' + esc(tarihYaz(u.degisimTarihi)) + '</div>' +
        '</div>' +
        '<div class="kart-dugmeler">' +
          '<button type="button" class="btn ' + (sec ? 'btn-cizgi' : 'btn-ana') + '" data-ekle="' + esc(u.id) + '">' + (sec ? 'Etikette var (çıkar)' : 'Etikete ekle') + '</button>' +
          '<button type="button" class="btn btn-cizgi" data-astim="' + esc(u.id) + '">Etiketi astım</button>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  function kagidiCiz() {
    var sec = seciliUrunler();
    var onizleme = $('#kagit-onizleme');
    $('#sayi-secili').textContent = sec.length;

    if (!sec.length) {
      $('#kagit-ozet').textContent = 'Henüz etiket seçilmedi';
      $('#btn-yazdir').disabled = true;
      $('#btn-secim-temizle').disabled = true;
      onizleme.innerHTML = '<div class="bos-durum" style="width:min(560px,100%)"><strong>Kâğıt boş</strong>' +
        '“Ürünler” sekmesinde ürünün yanındaki <b>Etikete ekle</b> kutusunu işaretle ya da “Fiyatı Değişenler”den etiket ekle. Seçtiklerin burada A4 sayfasına dizilir.</div>';
      return;
    }

    var sayfaSayisi = C.sayfaSayisi(sec.length);
    $('#kagit-ozet').textContent = sec.length + ' etiket seçildi · ' + sayfaSayisi + ' A4 sayfası (her sayfaya ' + C.SAYFA_BASI + ' etiket sığar)';
    $('#btn-yazdir').disabled = false;
    $('#btn-secim-temizle').disabled = false;
    onizleme.innerHTML = sayfalarHtml(sec);
  }

  /* ---------------- Seçim ---------------- */
  function secimAyarla(id, acik) {
    if (!urunBul(id)) return;
    var i = durum.secili.indexOf(id);
    if (acik && i === -1) durum.secili.push(id);
    if (!acik && i !== -1) durum.secili.splice(i, 1);
    kaydet();
    sekmeleriCiz();
    kagidiCiz();
    // ürün listesindeki kartın görünümünü de tazele (tam liste yeniden çizilmeden)
    var kart = document.querySelector('.urun-kart[data-id="' + id + '"]');
    if (kart) {
      kart.classList.toggle('secili', acik);
      var kutu = kart.querySelector('.etiket-sec');
      if (kutu) kutu.checked = acik;
    }
    var dkart = document.querySelector('.degisen-kart[data-id="' + id + '"]');
    if (dkart) degisenleriCiz();
  }

  /* ---------------- Ürün formu ---------------- */
  function uyariGoster(mesaj) {
    $('#form-uyari').textContent = mesaj || '';
  }

  function formAc(id) {
    duzenlenenId = id || null;
    var u = id ? urunBul(id) : null;
    $('#form-baslik').textContent = u ? 'Ürünü Düzenle' : 'Yeni Ürün';
    $('#f-ad').value = u ? u.ad : '';
    $('#f-fiyat').value = u && isFinite(u.fiyat) ? C.paraYaz(u.fiyat) : '';
    $('#f-gram').value = u && u.gram > 0 ? String(u.gram).replace('.', ',') : '';
    $('#f-barkod').value = u ? (u.barkod || '') : '';
    $('#form-sil').classList.toggle('gizli', !u);
    $('#form-kaydet').textContent = u ? 'Değişiklikleri Kaydet' : 'Kaydet';
    uyariGoster('');
    formOnizleme();
    $('#form-perde').classList.remove('gizli');
    setTimeout(function () { $('#f-ad').focus(); }, 30);
  }

  function formKapat() {
    $('#form-perde').classList.add('gizli');
    duzenlenenId = null;
  }

  function formOnizleme() {
    var ad = $('#f-ad').value.trim();
    var fiyat = C.sayiyaCevir($('#f-fiyat').value);
    var gram = C.sayiyaCevir($('#f-gram').value);
    var barkod = C.barkodTemizle($('#f-barkod').value);

    $('#form-onizleme').innerHTML = etiketHtml({
      ad: ad || 'Ürün adı',
      fiyat: isFinite(fiyat) ? fiyat : 0,
      gram: isFinite(gram) ? gram : 0,
      barkod: barkod
    });

    var notlar = [];
    var kilo = C.kiloFiyati(fiyat, gram);
    if (kilo !== null) {
      notlar.push('Kilo fiyatı: ' + C.fiyatYaz(kilo) + ' (otomatik hesaplandı).');
    } else if (fiyat > 0 && !(gram > 0)) {
      notlar.push('Gramaj boş: etikete gramaj ve kilo fiyatı basılmaz (sünger, pil gibi adetle satılan ürünler). Yazarsan kilo fiyatı kendiliğinden hesaplanır.');
    }
    if (barkod && !C.ean13GecerliMi(barkod)) {
      notlar.push(barkod.length === 13
        ? 'Bu barkod geçerli bir EAN-13 değil (kontrol rakamı tutmuyor): etikete çubuk yerine yalnız numara yazılır.'
        : 'Barkod 13 hane değil: etikete çubuk yerine yalnız numara yazılır.');
    }
    if (duzenlenenId) {
      var eski = urunBul(duzenlenenId);
      if (eski && isFinite(fiyat) && !C.fiyatAyniMi(eski.fiyat, fiyat)) {
        notlar.push('Fiyat değişiyor: ' + C.fiyatYaz(eski.fiyat) + ' → ' + C.fiyatYaz(fiyat) +
          '. Kaydedince ürün “Fiyatı Değişenler” listesine eklenir.');
      }
    }
    $('#form-not').textContent = notlar.join(' ');
  }

  function formuKaydet(ev) {
    if (ev) ev.preventDefault();
    var ad = $('#f-ad').value.trim();
    var fiyat = C.sayiyaCevir($('#f-fiyat').value);
    var gramHam = $('#f-gram').value.trim();
    var gram = gramHam === '' ? 0 : C.sayiyaCevir(gramHam);
    var barkod = C.barkodTemizle($('#f-barkod').value);

    if (!ad) { uyariGoster('Ürün adını yazın.'); $('#f-ad').focus(); return; }
    if (!isFinite(fiyat) || fiyat <= 0) { uyariGoster('Fiyatı sayı olarak yazın (örnek: 45,50 ya da 1.250).'); $('#f-fiyat').focus(); return; }
    if (gramHam !== '' && (!isFinite(gram) || gram <= 0)) { uyariGoster('Gramajı gram olarak yazın (örnek: 500); gramajı olmayan üründe kutu boş kalsın.'); $('#f-gram').focus(); return; }
    if (barkod && (barkod.length > 13 || barkod.length < 8)) {
      uyariGoster('Barkod 8–13 hane olmalı. Barkod yoksa kutu boş kalsın.');
      $('#f-barkod').focus();
      return;
    }
    uyariGoster('');

    fiyat = C.yuvarla(fiyat, 2);
    gram = C.yuvarla(gram, 2);
    var simdi = new Date().toISOString();

    if (!duzenlenenId) {
      durum.urunler.push({
        id: yeniId(), ad: ad, fiyat: fiyat, gram: gram, barkod: barkod,
        degisti: false, oncekiFiyat: null, degisimTarihi: null,
        eklenme: simdi, guncelleme: simdi
      });
      kaydet();
      ciz();
      formKapat();
      bildir('“' + ad + '” eklendi. Etiketini kâğıda eklemek için “Etikete ekle” kutusunu işaretle.');
      return;
    }

    var eski = urunBul(duzenlenenId);
    if (!eski) { formKapat(); return; }
    var guncel = C.fiyatGuncelle(eski, fiyat, simdi);
    guncel.ad = ad;
    guncel.gram = gram;
    guncel.barkod = barkod;
    guncel.guncelleme = simdi;
    durum.urunler = durum.urunler.map(function (u) { return u.id === guncel.id ? guncel : u; });
    kaydet();
    ciz();
    formKapat();

    if (guncel.degisti && !eski.degisti) {
      bildir('Fiyat değişti: ' + C.fiyatYaz(guncel.oncekiFiyat) + ' → ' + C.fiyatYaz(guncel.fiyat) + '. “Fiyatı Değişenler” listesine eklendi.');
    } else if (!guncel.degisti && eski.degisti) {
      bildir('Fiyat eski değerine döndü; ürün “Fiyatı Değişenler” listesinden çıktı.');
    } else if (guncel.degisti && eski.degisti && !C.fiyatAyniMi(eski.fiyat, guncel.fiyat)) {
      bildir('Fiyat güncellendi: ' + C.fiyatYaz(eski.fiyat) + ' → ' + C.fiyatYaz(guncel.fiyat) + '.');
    } else {
      bildir('“' + ad + '” güncellendi.');
    }
  }

  function urunuSil() {
    var u = urunBul(duzenlenenId);
    if (!u) return;
    if (!window.confirm('“' + u.ad + '” silinsin mi?')) return;
    durum.urunler = durum.urunler.filter(function (x) { return x.id !== u.id; });
    durum.secili = durum.secili.filter(function (id) { return id !== u.id; });
    kaydet();
    ciz();
    formKapat();
    bildir('“' + u.ad + '” silindi.');
  }

  /* ---------------- Yazdırma ---------------- */
  function yazdir() {
    var sec = seciliUrunler();
    if (!sec.length) {
      bildir('Önce etiket seç: Ürünler sekmesinde “Etikete ekle” kutusunu işaretle.');
      return;
    }
    $('#yazdirma-alani').innerHTML = sayfalarHtml(sec);
    window.print();
  }

  /* ---------------- Yedek ---------------- */
  function yedekAl() {
    var veri = JSON.stringify({ surum: 1, zaman: new Date().toISOString(), urunler: durum.urunler }, null, 2);
    var d = new Date();
    var ad = 'raf-etiketi-yedek-' + d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) + '.json';
    var blob = new Blob([veri], { type: 'application/json' });
    var a = document.createElement('a');
    var url = URL.createObjectURL(blob);
    a.href = url;
    a.download = ad;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    bildir('Yedek kaydedildi: ' + ad + ' (İndirilenler klasörüne bakar).');
  }

  function yedektenYukle(dosya) {
    if (!dosya) return;
    var okuyucu = new FileReader();
    okuyucu.onload = function () {
      try {
        var veri = JSON.parse(String(okuyucu.result));
        var liste = veri && Array.isArray(veri.urunler) ? veri.urunler : null;
        if (!liste) throw new Error('biçim');
        liste = liste.filter(function (u) { return u && typeof u.ad === 'string' && isFinite(C.sayiyaCevir(u.fiyat)); });
        if (!window.confirm('Yedekte ' + liste.length + ' ürün var. Mevcut listedeki ' + durum.urunler.length +
          ' ürünün yerine bu liste yüklenecek. Devam edilsin mi?')) return;
        durum.urunler = liste.map(function (u) {
          return {
            id: u.id || yeniId(), ad: String(u.ad), fiyat: C.yuvarla(C.sayiyaCevir(u.fiyat), 2),
            gram: isFinite(C.sayiyaCevir(u.gram)) ? C.yuvarla(C.sayiyaCevir(u.gram), 2) : 0,
            barkod: C.barkodTemizle(u.barkod),
            degisti: u.degisti === true, oncekiFiyat: isFinite(u.oncekiFiyat) ? C.yuvarla(u.oncekiFiyat, 2) : null,
            degisimTarihi: u.degisimTarihi || null, eklenme: u.eklenme || null, guncelleme: u.guncelleme || null
          };
        });
        var idler = {};
        durum.urunler.forEach(function (u) { if (idler[u.id]) u.id = yeniId(); idler[u.id] = true; });
        durum.secili = [];
        kaydet();
        ciz();
        bildir('Yedek yüklendi: ' + durum.urunler.length + ' ürün.');
      } catch (e) {
        bildir('Bu dosya Raf Etiketi yedeği değil ya da bozuk.');
      }
    };
    okuyucu.readAsText(dosya, 'utf-8');
  }

  /* ---------------- Olaylar ---------------- */
  function olaylariBagla() {
    $$('.sekme').forEach(function (b) {
      b.addEventListener('click', function () {
        aktifSekme = b.getAttribute('data-sekme');
        sekmeleriCiz();
        if (aktifSekme === 'kagit') kagidiCiz();
        if (aktifSekme === 'urunler') urunleriCiz();
      });
    });

    $('#arama').addEventListener('input', urunleriCiz);
    $('#btn-yeni').addEventListener('click', function () { formAc(null); });

    // ürün kartı: kutu işaretleme seçim, karta tıklama düzenleme
    var urunListesi = $('#urun-listesi');
    urunListesi.addEventListener('change', function (ev) {
      var k = ev.target;
      if (!k.classList || !k.classList.contains('etiket-sec')) return;
      var kart = k.closest('.urun-kart');
      if (kart) secimAyarla(kart.getAttribute('data-id'), k.checked);
    });
    urunListesi.addEventListener('click', function (ev) {
      if (ev.target.closest('.secim')) return;
      var kart = ev.target.closest('.urun-kart');
      if (kart) formAc(kart.getAttribute('data-id'));
    });
    urunListesi.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      if (ev.target.classList && ev.target.classList.contains('etiket-sec')) return;
      var kart = ev.target.closest('.urun-kart');
      if (kart && ev.target === kart) { ev.preventDefault(); formAc(kart.getAttribute('data-id')); }
    });

    // fiyatı değişenler
    var degisenListesi = $('#degisen-listesi');
    degisenListesi.addEventListener('click', function (ev) {
      var ekle = ev.target.closest('[data-ekle]');
      if (ekle) {
        var id = ekle.getAttribute('data-ekle');
        secimAyarla(id, !seciliMi(id));
        degisenleriCiz();
        sekmeleriCiz();
        kagidiCiz();
        return;
      }
      var astim = ev.target.closest('[data-astim]');
      if (astim) {
        var u = urunBul(astim.getAttribute('data-astim'));
        if (!u) return;
        u.degisti = false;
        u.oncekiFiyat = null;
        u.degisimTarihi = null;
        kaydet();
        ciz();
        bildir('“' + u.ad + '” fiyat değişikliği listesinden çıkarıldı.');
      }
    });
    $('#btn-tumunu-ekle').addEventListener('click', function () {
      C.fiyatiDegisenler(durum.urunler).forEach(function (u) {
        if (!seciliMi(u.id)) durum.secili.push(u.id);
      });
      kaydet();
      ciz();
      bildir('Fiyatı değişen tüm ürünler etikete eklendi.');
    });

    // kâğıt
    $('#btn-yazdir').addEventListener('click', yazdir);
    $('#btn-secim-temizle').addEventListener('click', function () {
      durum.secili = [];
      kaydet();
      ciz();
      bildir('Etiket seçimi temizlendi.');
    });
    window.addEventListener('afterprint', function () {
      $('#yazdirma-alani').innerHTML = '';
    });

    // form
    $('#f-ad').addEventListener('input', formOnizleme);
    $('#f-fiyat').addEventListener('input', formOnizleme);
    $('#f-gram').addEventListener('input', formOnizleme);
    $('#f-barkod').addEventListener('input', function () {
      var temiz = C.barkodTemizle(this.value);
      if (this.value !== temiz) this.value = temiz;
      formOnizleme();
    });
    $('#urun-formu').addEventListener('submit', formuKaydet);
    $('#form-kapat').addEventListener('click', formKapat);
    $('#form-vazgec').addEventListener('click', formKapat);
    $('#form-sil').addEventListener('click', urunuSil);
    $('#form-perde').addEventListener('mousedown', function (ev) {
      if (ev.target === $('#form-perde')) formKapat();
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !$('#form-perde').classList.contains('gizli')) formKapat();
    });

    // yedek
    $('#btn-yedek').addEventListener('click', yedekAl);
    $('#btn-geri-yukle').addEventListener('click', function () { $('#dosya-girdi').click(); });
    $('#dosya-girdi').addEventListener('change', function () {
      yedektenYukle(this.files && this.files[0]);
      this.value = '';
    });
  }

  /* ---------------- Başlat ---------------- */
  yukle();
  olaylariBagla();
  ciz();
})();
