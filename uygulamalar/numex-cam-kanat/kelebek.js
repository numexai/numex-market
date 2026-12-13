/* Cam Kanat Müzesi — sahne hareketleri */

(function () {
  "use strict";

  var kok = document.documentElement;
  var kelebek = document.getElementById("kelebek");
  var baslik = document.querySelector(".baslik");
  var k1 = document.getElementById("k1");
  var k2 = document.getElementById("k2");
  var turNot = document.getElementById("turNot");
  var serit = document.getElementById("serit");

  var azHareket = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /*
    Kullanıcının verdiği kristal kelebek görselleri. Saydam zeminli PNG'ler
    _arac/kelebek_hazirla.py ile iki ölçekte WebP'ye çevrildi.
    Her görsel bir katman; katmanlar sırayla görünerek kelebeğin rengini değiştirir.
  */
  var KATMANLAR = [
    { ad: "Kristal · ışığı kıran kanat", vurgu: "#2fe3f0", src: "assets/img/kelebek/kristal-futuristik.webp", kucuk: "assets/img/kelebek/p-kristal-futuristik.webp" },
    { ad: "Zümrüt · yaprak damarı",      vurgu: "#4bf0a8", src: "assets/img/kelebek/kristal-zumrut.webp",      kucuk: "assets/img/kelebek/p-kristal-zumrut.webp" },
    { ad: "Kehribar · ılık kristal",     vurgu: "#ffa25c", src: "assets/img/kelebek/kehribar.webp",            kucuk: "assets/img/kelebek/p-kehribar.webp" },
    { ad: "Vitray · lila cam",           vurgu: "#b78cff", src: "assets/img/kelebek/vitray-lila.webp",         kucuk: "assets/img/kelebek/p-vitray-lila.webp" },
    { ad: "Kristal cam · su gibi",       vurgu: "#cfe9f2", src: "assets/img/kelebek/kristal-cam.webp",         kucuk: "assets/img/kelebek/p-kristal-cam.webp" }
  ];

  /* Dört görünüm: kaydırdıkça başlık ve kelebeğin rengi birlikte değişir */
  var GORUNUMLER = [
    { a1: "CAM",      a2: "KANAT", katman: 0 },
    { a1: "ZÜMRÜT",   a2: "ÇİY",   katman: 1 },
    { a1: "KEHRİBAR", a2: "IŞIK",  katman: 2 },
    { a1: "VİTRAY",   a2: "LEKE",  katman: 3 }
  ];

  /* ---------- kelebek katmanları ---------- */

  var katmanlar = [];
  var suan = 0;

  (function katmanlariKur() {
    var parca = document.createDocumentFragment();
    KATMANLAR.forEach(function (k, i) {
      var d = document.createElement("div");
      d.className = "katman" + (i === 0 ? " etkin" : "");
      ["sol", "sag"].forEach(function (yan) {
        var kanat = document.createElement("div");
        kanat.className = "kanat kanat-" + yan;
        var im = document.createElement("img");
        im.src = k.src;
        im.alt = "";
        im.width = 1280;
        im.height = 853;
        im.decoding = "async";
        im.draggable = false;
        kanat.appendChild(im);
        d.appendChild(kanat);
      });
      parca.appendChild(d);
      katmanlar.push(d);
    });
    kelebek.appendChild(parca);
  })();

  function goster(i) {
    if (i === suan || !katmanlar.length) return;
    katmanlar[suan].classList.remove("etkin");
    katmanlar[i].classList.add("etkin");
    suan = i;
    kok.style.setProperty("--vurgu", KATMANLAR[i].vurgu);
    if (turNot) turNot.textContent = KATMANLAR[i].ad;
  }

  /* ---------- panelleri kur ---------- */

  var PANEL_SAYISI = 10; /* 5 görsel × 2 */
  var paneller = [];
  var merkezler = [];
  var EGIMLER = [];
  var adim = 324;
  var birSet = adim * PANEL_SAYISI;
  var offset = 0;

  (function panelleriKur() {
    var dar = window.innerWidth < 620;
    var parca = document.createDocumentFragment();
    for (var s = 0; s < 3; s++) {
      for (var i = 0; i < PANEL_SAYISI; i++) {
        var k = KATMANLAR[i % KATMANLAR.length];
        var d = document.createElement("div");
        d.className = "panel";

        /* ekran zemini: her panel kendi renginde, koyu cam */
        var zemin = document.createElement("div");
        zemin.className = "panel-zemin";
        zemin.style.background =
          "radial-gradient(120% 120% at 50% 38%, hsl(" + (i * 41 + 190) % 360 + " 72% 19%), #04070b 78%)";

        /* paneldeki kristal kelebek görüntüsü (saydam zemin) */
        var im = document.createElement("img");
        im.className = "panel-kb";
        im.src = k.kucuk;
        im.alt = "";
        im.decoding = "async";
        im.loading = "eager";
        im.draggable = false;
        im.style.animationDelay = "-" + ((i * 0.9) % 7.5).toFixed(2) + "s";

        /* ekran parlaması için renk katmanı */
        var ton = document.createElement("div");
        ton.className = "panel-renk";
        ton.style.background =
          "linear-gradient(150deg, hsl(" + (i * 47 + 330) % 360 + " 88% 58%), hsl(" + (i * 47 + 30) % 360 + " 82% 42%))";

        d.appendChild(zemin);
        d.appendChild(im);
        d.appendChild(ton);

        d.style.height = (dar ? 104 + ((i * 29) % 44) : 178 + ((i * 41) % 74)) + "px";
        d.style.flexBasis = (dar ? 168 + ((i * 31) % 52) : 296 + ((i * 53) % 84)) + "px";
        d.style.borderRadius = [
          (18 + (i * 7) % 30) + "% " + (6 + (i * 5) % 22) + "%",
          (12 + (i * 11) % 28) + "% " + (20 + (i * 3) % 26) + "%"
        ].join(" / ");
        EGIMLER.push(((i % 5) - 2) * 2.1);

        parca.appendChild(d);
      }
    }
    serit.appendChild(parca);
    paneller = Array.prototype.slice.call(serit.children);
  })();

  function olc() {
    if (!paneller.length) return;
    var bosluk = parseFloat(getComputedStyle(serit).columnGap || "24");
    if (isNaN(bosluk)) bosluk = 24;
    adim = paneller[0].offsetWidth + bosluk;
    birSet = adim * PANEL_SAYISI;
    merkezler = paneller.map(function (p) {
      return p.offsetLeft + p.offsetWidth / 2;
    });
  }

  olc();
  offset = -birSet; /* sağa akarken 0'ı geçince bir set geri sarılır */

  window.addEventListener("resize", function () {
    olc();
    if (offset > 0) offset -= birSet;
  });

  /* ---------- görünüm değişimi ---------- */

  var aktif = -1;
  var menuLinkleri = Array.prototype.slice.call(document.querySelectorAll(".menu a"));

  function gorunumeGit(i) {
    var enFazla = Math.max(1, document.body.scrollHeight - window.innerHeight);
    window.scrollTo({
      top: (i + 0.5) / GORUNUMLER.length * enFazla,
      behavior: azHareket ? "auto" : "smooth"
    });
  }

  menuLinkleri.forEach(function (a, i) {
    a.addEventListener("click", function (e) {
      e.preventDefault();
      gorunumeGit(Math.min(i, GORUNUMLER.length - 1));
    });
  });

  var sonRenk = 0;

  function gorunumUygula(i) {
    if (i === aktif) return;
    aktif = i;
    var g = GORUNUMLER[i];

    kok.style.setProperty("--doy", "1");
    kok.style.setProperty("--par", "1");
    goster(g.katman);
    /* kaydırma tepkisi görünsün diye otomatik renk döngüsü kısa süre bekler */
    sonRenk = performance.now() + 1200;

    menuLinkleri.forEach(function (a, j) { a.classList.toggle("etkin", j === i); });

    [[k1, g.a1], [k2, g.a2]].forEach(function (cift, sira) {
      var el = cift[0];
      if (!el) return;
      el.classList.remove("degis");
      void el.offsetWidth; /* animasyonu yeniden başlat */
      el.textContent = cift[1];
      el.style.animationDelay = sira * 80 + "ms";
      el.classList.add("degis");
    });
  }

  /* ---------- imleç ---------- */

  var hedefX = 0, hedefY = 0, simX = 0, simY = 0;
  var hizliRenk = false;

  window.addEventListener("pointermove", function (e) {
    hedefX = (e.clientX / window.innerWidth - 0.5) * 2;
    hedefY = (e.clientY / window.innerHeight - 0.5) * 2;

    var kanatUstunde = !!(e.target && e.target.closest && e.target.closest(".kelebek-renk"));
    document.body.classList.toggle("dokunma", kanatUstunde);
    hizliRenk = kanatUstunde;
  }, { passive: true });

  document.body.addEventListener("pointerleave", function () {
    document.body.classList.remove("dokunma");
    hizliRenk = false;
    hedefX = 0;
    hedefY = 0;
  });

  /* ---------- kaydırma ---------- */

  var oran = 0;

  function kaydirmaOku() {
    var enFazla = Math.max(1, document.body.scrollHeight - window.innerHeight);
    oran = Math.min(1, Math.max(0, window.scrollY / enFazla));
  }

  window.addEventListener("scroll", kaydirmaOku, { passive: true });
  kaydirmaOku();

  /* ---------- ana döngü ---------- */

  var onceki = performance.now();
  var panelHizi = azHareket ? 0.14 : 0.42;

  function kare(zaman) {
    var dt = Math.min(64, zaman - onceki);
    onceki = zaman;

    /* renk döngüsü: imleç kanattayken hızlanır, çekilince yavaşça sürer */
    var bekle = azHareket ? 5200 : (hizliRenk ? 620 : 2800);
    if (zaman - sonRenk > bekle) {
      sonRenk = zaman;
      goster((suan + 1) % KATMANLAR.length);
    }

    /* kelebek imlece yumuşakça döner */
    var yumusak = azHareket ? 0.03 : 0.075;
    simX += (hedefX - simX) * yumusak;
    simY += (hedefY - simY) * yumusak;

    kelebek.style.transform =
      "rotateY(" + (simX * 12).toFixed(2) + "deg) " +
      "rotateX(" + (-simY * 9).toFixed(2) + "deg) " +
      "translate3d(" + (simX * 18).toFixed(1) + "px, " + (simY * 12).toFixed(1) + "px, 0)";

    if (baslik) {
      baslik.style.transform =
        "translate3d(" + (simX * 7).toFixed(1) + "px, " + (simY * 4).toFixed(1) + "px, 0)";
    }

    /* panel şeridi soldan sağa akar */
    offset += panelHizi * (dt / 16.7);
    if (offset >= 0) offset -= birSet;
    serit.style.transform = "translate3d(" + offset.toFixed(1) + "px, -50%, 0)";

    /* paneller ekran kenarında yelpaze gibi kavislenir */
    var orta = window.innerWidth / 2;
    var yari = Math.max(320, window.innerWidth * 0.62);

    for (var i = 0; i < paneller.length; i++) {
      var ekranX = offset + merkezler[i];
      var dx = (ekranX - orta) / yari;
      if (dx < -2.4 || dx > 2.4) { continue; }
      var a = Math.min(Math.abs(dx), 2);
      paneller[i].style.transform =
        "translateY(" + (a * a * 26).toFixed(1) + "px) " +
        "rotateZ(" + (EGIMLER[i] || 0).toFixed(1) + "deg) " +
        "rotateY(" + (-dx * 14).toFixed(1) + "deg) " +
        "scale(" + (1 - Math.min(a, 1) * 0.07).toFixed(3) + ")";
      paneller[i].style.opacity = String(Math.max(0.12, 1 - a * 0.26));
    }

    /* kaydırma → görünüm */
    gorunumUygula(Math.min(GORUNUMLER.length - 1, Math.floor(oran * GORUNUMLER.length)));

    requestAnimationFrame(kare);
  }

  gorunumUygula(0);
  requestAnimationFrame(kare);
})();
