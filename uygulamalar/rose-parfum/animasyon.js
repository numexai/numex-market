/* ===========================================================
   NUMEX PARFUMS — hareket katmanı
   1) açılış perdesi     2) kaydırma ilerlemesi   3) parallax
   4) gül yaprağı yağmuru (kodla çizilir)         5) kart eğimi
   6) boyut seçimi + sepet                        7) mobil menü
   =========================================================== */
(function () {
  'use strict';

  var azHareket = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var inceImlec = window.matchMedia('(hover:hover) and (pointer:fine)').matches;
  var $ = function (s, k) { return (k || document).querySelector(s); };
  var $$ = function (s, k) { return Array.prototype.slice.call((k || document).querySelectorAll(s)); };

  /* ---------------- 1. AÇILIŞ PERDESİ ---------------- */
  var perde = $('#perde');
  var basladi = false;
  function perdeKaldir() {
    if (basladi) return;
    basladi = true;
    if (perde) perde.classList.add('gitti');
    // ana sahnedeki yazılar sırayla gelsin
    $$('.kapi .bol').forEach(function (el) {
      var d = el.getAttribute('data-gecikme');
      if (d) el.style.setProperty('--gecikme', d + 'ms');
      el.classList.add('gorunur');
    });
    document.body.classList.remove('kilit');
  }
  document.body.classList.add('kilit');
  window.addEventListener('load', function () { setTimeout(perdeKaldir, azHareket ? 120 : 950); });
  // yavaş yüklenen görsel/gfont perdeyi kilitlemesin
  setTimeout(perdeKaldir, 3200);

  /* ---------------- 2. ÜST ÇUBUK + İLERLEME ---------------- */
  var ust = $('#ust');
  var ilerleme = $('#ilerleme').firstElementChild;

  /* ---------------- 3. GÖRÜNÜR OLUNCA AÇ ---------------- */
  var izleyici = new IntersectionObserver(function (girisler) {
    girisler.forEach(function (g) {
      if (!g.isIntersecting) return;
      var el = g.target;
      var gecikme = el.getAttribute('data-gecikme');
      if (gecikme) el.style.setProperty('--gecikme', gecikme + 'ms');
      el.classList.add('gorunur');
      izleyici.unobserve(el);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });

  $$('.bol').forEach(function (el) {
    if (el.closest('.kapi')) return;          // ana sahne perdeyle birlikte açılır
    izleyici.observe(el);
  });

  /* ---------------- 4. PARALLAX + İLERLEME DÖNGÜSÜ ---------------- */
  var kapiGorsel = $('#kapiGorsel');
  var kapi = $('#kapi');
  var paralaks = $$('[data-hiz]');
  var fareX = 0, fareY = 0, hedefX = 0, hedefY = 0;

  if (inceImlec && !azHareket) {
    window.addEventListener('mousemove', function (e) {
      hedefX = (e.clientX / window.innerWidth - 0.5) * 2;
      hedefY = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
  }

  var sonKaydirma = -1;
  function kare() {
    var y = window.scrollY || window.pageYOffset;
    var h = document.documentElement.scrollHeight - window.innerHeight;

    if (y !== sonKaydirma) {
      sonKaydirma = y;
      if (ust) ust.classList.toggle('dolu', y > 40);
      if (ilerleme) ilerleme.style.width = (h > 0 ? (y / h) * 100 : 0) + '%';

      if (kapi && kapiGorsel && !azHareket && y < window.innerHeight * 1.3) {
        kapiGorsel.style.transform = 'translate3d(0,' + (y * 0.28) + 'px,0)';
        kapi.style.setProperty('--solma', Math.min(1, y / (window.innerHeight * 0.9)));
      }

      paralaks.forEach(function (el) {
        var r = el.getBoundingClientRect();
        var orta = r.top + r.height / 2 - window.innerHeight / 2;
        var hiz = parseFloat(el.getAttribute('data-hiz')) || -40;
        el.style.transform = 'translate3d(0,' + (orta * hiz / 1000).toFixed(2) + 'px,0)';
      });
    }

    if (inceImlec && !azHareket) {
      fareX += (hedefX - fareX) * 0.06;
      fareY += (hedefY - fareY) * 0.06;
      var isik = $('#imlecIsik');
      if (isik && isik.classList.contains('acik')) {
        isik.style.transform = 'translate3d(' + (window.__mx || 0) + 'px,' + (window.__my || 0) + 'px,0) translate(-50%,-50%)';
      }
    }
    requestAnimationFrame(kare);
  }
  requestAnimationFrame(kare);

  /* ---------------- 5. İMLEÇ IŞIĞI ---------------- */
  if (inceImlec && !azHareket) {
    var isik = $('#imlecIsik');
    window.addEventListener('mousemove', function (e) {
      window.__mx = e.clientX; window.__my = e.clientY;
      if (isik && !isik.classList.contains('acik')) isik.classList.add('acik');
    }, { passive: true });
  }

  /* ---------------- 6. GÜL YAPRAĞI YAĞMURU ----------------
     Yapraklar kodla çizilir: her biri bir tuvale bir kez
     boyanır (sprite), sonra döndürülüp eğilerek uçar.
     -------------------------------------------------------- */
  var tuval = $('#yaprakTuvali');
  if (tuval && !azHareket) {
    var ctx = tuval.getContext('2d');
    var yapraklar = [], tozlar = [];
    var W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);

    function yaprakSprite(renkA, renkB) {
      var s = 128, c = document.createElement('canvas');
      c.width = c.height = s;
      var g = c.getContext('2d');
      g.translate(s / 2, s / 2);
      var r = s / 2 - 8;
      g.beginPath();
      g.moveTo(0, -r);
      g.bezierCurveTo(r * 0.95, -r * 0.45, r * 0.64, r * 0.74, 0, r);
      g.bezierCurveTo(-r * 0.64, r * 0.74, -r * 0.95, -r * 0.45, 0, -r);
      var grd = g.createLinearGradient(0, -r, 0, r);
      grd.addColorStop(0, renkA);
      grd.addColorStop(0.55, renkB);
      grd.addColorStop(1, renkA);
      g.fillStyle = grd;
      g.fill();
      // damarlar
      g.strokeStyle = 'rgba(255,196,196,0.28)';
      g.lineWidth = 1.3;
      g.beginPath(); g.moveTo(0, -r * 0.86); g.quadraticCurveTo(r * 0.05, 0, 0, r * 0.88); g.stroke();
      for (var i = 1; i <= 3; i++) {
        var yy = -r * 0.35 + i * r * 0.28;
        g.beginPath();
        g.moveTo(0, yy);
        g.quadraticCurveTo(r * 0.3, yy + r * 0.1, r * 0.5, yy + r * 0.26);
        g.stroke();
        g.beginPath();
        g.moveTo(0, yy);
        g.quadraticCurveTo(-r * 0.3, yy + r * 0.1, -r * 0.5, yy + r * 0.26);
        g.stroke();
      }
      // kenar ışığı
      g.strokeStyle = 'rgba(255,220,190,0.35)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(0, -r);
      g.bezierCurveTo(r * 0.95, -r * 0.45, r * 0.64, r * 0.74, 0, r);
      g.stroke();
      return c;
    }

    var SPRITE = [
      yaprakSprite('#7d0a1c', '#c62b45'),
      yaprakSprite('#a01128', '#e0556d'),
      yaprakSprite('#6d0a18', '#a8172e'),
      yaprakSprite('#c62b45', '#f0919f')
    ];

    function tozSprite() {
      var s = 48, c = document.createElement('canvas');
      c.width = c.height = s;
      var g = c.getContext('2d');
      var grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      grd.addColorStop(0, 'rgba(255,240,205,0.95)');
      grd.addColorStop(0.35, 'rgba(240,205,140,0.45)');
      grd.addColorStop(1, 'rgba(230,197,138,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, s, s);
      return c;
    }
    var TOZ = tozSprite();

    function boyutlandir() {
      var r = tuval.getBoundingClientRect();
      W = r.width; H = r.height;
      tuval.width = Math.round(W * dpr);
      tuval.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      kur();
    }

    function rastgele(a, b) { return a + Math.random() * (b - a); }

    function kur() {
      var adet = Math.max(10, Math.min(34, Math.round(W * H / 34000)));
      yapraklar = [];
      for (var i = 0; i < adet; i++) {
        yapraklar.push({
          x: rastgele(-40, W + 40),
          y: rastgele(-H * 0.6, H),
          boy: rastgele(10, 30),
          hiz: rastgele(0.22, 0.72),
          salinim: rastgele(0.25, 0.9),
          faz: rastgele(0, Math.PI * 2),
          rot: rastgele(0, Math.PI * 2),
          donus: rastgele(-0.008, 0.008),
          kanat: rastgele(0.6, 1.6),
          kanatHiz: rastgele(0.01, 0.035),
          alfa: rastgele(0.35, 0.9),
          sprite: SPRITE[(Math.random() * SPRITE.length) | 0]
        });
      }
      tozlar = [];
      var tozAdet = Math.round(adet * 0.9);
      for (var j = 0; j < tozAdet; j++) {
        tozlar.push({
          x: rastgele(0, W), y: rastgele(0, H),
          boy: rastgele(1.2, 4.2),
          hiz: rastgele(0.06, 0.32),
          faz: rastgele(0, Math.PI * 2),
          alfa: rastgele(0.18, 0.7)
        });
      }
    }

    var durdu = false, onceki = 0;
    function ciz(t) {
      if (durdu) { requestAnimationFrame(ciz); return; }
      var dt = onceki ? Math.min((t - onceki) / 16.67, 2.6) : 1;
      onceki = t;
      var zaman = t / 1000;
      ctx.clearRect(0, 0, W, H);

      // altın toz
      for (var k = 0; k < tozlar.length; k++) {
        var d = tozlar[k];
        d.y -= d.hiz * dt;
        d.x += Math.sin(zaman * 0.5 + d.faz) * 0.22 * dt;
        if (d.y < -10) { d.y = H + 10; d.x = rastgele(0, W); }
        var parla = 0.55 + 0.45 * Math.sin(zaman * 1.6 + d.faz);
        ctx.globalAlpha = d.alfa * parla;
        ctx.drawImage(TOZ, d.x - d.boy * 2.2, d.y - d.boy * 2.2, d.boy * 4.4, d.boy * 4.4);
      }

      // yapraklar
      for (var i = 0; i < yapraklar.length; i++) {
        var p = yapraklar[i];
        p.y += p.hiz * dt;
        p.x += Math.sin(zaman * p.salinim + p.faz) * 0.42 * dt;
        p.rot += p.donus * dt;
        p.kanat += p.kanatHiz * dt;
        if (p.y > H + 60) { p.y = -60; p.x = rastgele(-40, W + 40); }
        if (p.x < -80) p.x = W + 60;
        if (p.x > W + 80) p.x = -60;

        var kirp = Math.cos(p.kanat);
        var sx = Math.max(0.16, Math.abs(kirp)) * (kirp < 0 ? -1 : 1);
        var olcek = p.boy / 128;

        ctx.globalAlpha = p.alfa * (0.65 + 0.35 * Math.abs(kirp));
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(sx, 1);
        ctx.drawImage(p.sprite, -64 * olcek, -64 * olcek, 128 * olcek, 128 * olcek);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      requestAnimationFrame(ciz);
    }

    boyutlandir();
    var boyutZaman;
    window.addEventListener('resize', function () {
      clearTimeout(boyutZaman);
      boyutZaman = setTimeout(boyutlandir, 220);
    });

    // sahne ekranda değilken döngüyü askıya al
    new IntersectionObserver(function (g) {
      durdu = !g[0].isIntersecting;
      onceki = 0;
    }, { threshold: 0 }).observe(kapi);
    document.addEventListener('visibilitychange', function () {
      durdu = document.hidden || durdu;
      onceki = 0;
    });

    requestAnimationFrame(ciz);
  }

  /* ---------------- 7. KART EĞİMİ ---------------- */
  if (inceImlec && !azHareket) {
    $$('.kart').forEach(function (kart) {
      kart.addEventListener('mousemove', function (e) {
        var r = kart.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5;
        var y = (e.clientY - r.top) / r.height - 0.5;
        kart.style.transform = 'perspective(900px) rotateX(' + (-y * 5).toFixed(2) + 'deg) rotateY(' + (x * 6).toFixed(2) + 'deg) translateY(-6px)';
      });
      kart.addEventListener('mouseleave', function () { kart.style.transform = ''; });
    });

    // düğmeler imlece doğru hafifçe kayar
    $$('.dugme').forEach(function (b) {
      b.addEventListener('mousemove', function (e) {
        var r = b.getBoundingClientRect();
        var x = (e.clientX - r.left - r.width / 2) / r.width;
        var y = (e.clientY - r.top - r.height / 2) / r.height;
        b.style.transform = 'translate(' + (x * 6).toFixed(2) + 'px,' + (y * 5).toFixed(2) + 'px)';
      });
      b.addEventListener('mouseleave', function () { b.style.transform = ''; });
    });
  }

  /* ---------------- 8. MOBİL MENÜ ---------------- */
  var menu = $('#menu'), menuDugme = $('#menuDugme');
  if (menuDugme) {
    var degistir = function (ac) {
      menu.classList.toggle('acik', ac);
      menuDugme.classList.toggle('acik', ac);
      menuDugme.setAttribute('aria-expanded', ac ? 'true' : 'false');
      menuDugme.setAttribute('aria-label', ac ? 'Menüyü kapat' : 'Menüyü aç');
      document.body.classList.toggle('kilit', ac);
    };
    menuDugme.addEventListener('click', function () { degistir(!menu.classList.contains('acik')); });
    $$('a', menu).forEach(function (a) { a.addEventListener('click', function () { degistir(false); }); });
  }

  /* ---------------- 9. BOYUT SEÇİMİ + SEPET ---------------- */
  var tutar = $('#tutar');
  var boylar = $$('.boy');
  var secili = { ml: 50, fiyat: 3400 };

  function yaz(n) { return n.toLocaleString('tr-TR') + ' <b>₺</b>'; }

  boylar.forEach(function (b) {
    b.addEventListener('click', function () {
      boylar.forEach(function (d) { d.classList.remove('secili'); d.removeAttribute('aria-pressed'); });
      b.classList.add('secili');
      b.setAttribute('aria-pressed', 'true');
      secili = { ml: +b.dataset.ml, fiyat: +b.dataset.fiyat };
      tutar.innerHTML = yaz(secili.fiyat);
      tutar.classList.add('yanip');
      setTimeout(function () { tutar.classList.remove('yanip'); }, 450);
    });
  });

  var toast = $('#toast'), toastMetin = $('#toastMetin'), toastZaman;
  function bildir(mesaj) {
    if (!toast) return;
    toastMetin.textContent = mesaj;
    toast.classList.add('gorunur');
    clearTimeout(toastZaman);
    toastZaman = setTimeout(function () { toast.classList.remove('gorunur'); }, 2600);
  }

  var puf = $('#puf');
  function pufUfur(x, y) {
    if (!puf || azHareket) return;
    for (var i = 0; i < 14; i++) {
      var s = document.createElement('i');
      var aci = Math.random() * Math.PI * 2;
      var uzak = 40 + Math.random() * 130;
      s.style.left = x + 'px';
      s.style.top = y + 'px';
      s.style.width = s.style.height = (14 + Math.random() * 46) + 'px';
      s.style.setProperty('--dx', (Math.cos(aci) * uzak).toFixed(0) + 'px');
      s.style.setProperty('--dy', (Math.sin(aci) * uzak - 40).toFixed(0) + 'px');
      s.style.animationDelay = (Math.random() * 140) + 'ms';
      puf.appendChild(s);
      (function (el) { setTimeout(function () { el.remove(); }, 1800); })(s);
    }
  }

  var sepet = $('#sepetEkle');
  if (sepet) {
    sepet.addEventListener('click', function () {
      var r = sepet.getBoundingClientRect();
      pufUfur(r.left + r.width / 2, r.top + r.height / 2);
      bildir('Sepete eklendi · ' + secili.ml + ' ml · ' + yaz(secili.fiyat));
      sepet.querySelector('span').textContent = 'Eklendi ✦';
      setTimeout(function () { sepet.querySelector('span').textContent = 'Sepete ekle'; }, 2200);
    });
  }
})();
