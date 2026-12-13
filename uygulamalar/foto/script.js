/* Panorama Foto — arayüz davranışları:
   1) mobil menü, 2) vitrin filtresi, 3) mesaj formu -> WhatsApp */

(function () {
  "use strict";

  var TELEFON_UA = "905419575664";

  /* --- mobil menü --- */
  var toggle = document.getElementById("navToggle");
  var nav = document.getElementById("nav");

  function menuyuKapat() {
    nav.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
  }

  toggle.addEventListener("click", function () {
    var acik = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", acik ? "true" : "false");
  });

  nav.addEventListener("click", function (e) {
    // NUMEX-DÜZELTME (2026-12-12): Mobilde "Makineni Sat" gibi menü bağlantısına tıklanınca menü hemen display:none oluyor ve tarayıcı çapa atlamasını iptal ediyordu; sayfa yerinde kalıyordu. Kapatma, tıklama işlendikten sonraya alındı.
    if (!e.target.closest("a")) return;
    // Menü, bağlantı işlendikten sonra kapanmalı: aynı anda gizlenince
    // tarayıcı çapa atlamasını iptal ediyordu.
    setTimeout(menuyuKapat, 80);
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && nav.classList.contains("is-open")) menuyuKapat();
  });

  /* --- vitrin filtresi --- */
  var chips = Array.prototype.slice.call(document.querySelectorAll(".chip"));
  var kartlar = Array.prototype.slice.call(document.querySelectorAll(".card"));

  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      var filtre = chip.dataset.filter;

      chips.forEach(function (c) {
        var secili = c === chip;
        c.classList.toggle("is-active", secili);
        c.setAttribute("aria-pressed", secili ? "true" : "false");
      });

      kartlar.forEach(function (kart) {
        var kategoriler = (kart.dataset.cat || "").split(" ");
        kart.hidden = !(filtre === "all" || kategoriler.indexOf(filtre) > -1);
      });
    });
  });

  /* --- mesaj formu --- */
  var form = document.getElementById("msgForm");
  var not = document.getElementById("formNote");

  function alanlar() {
    return {
      ad: form.querySelector("#ad"),
      telefon: form.querySelector("#telefon"),
      mesaj: form.querySelector("#mesaj")
    };
  }

  function hataTemizle() {
    Array.prototype.forEach.call(form.querySelectorAll(".field"), function (f) {
      f.classList.remove("has-error");
    });
    not.textContent = "";
    not.classList.remove("is-error");
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    hataTemizle();

    var a = alanlar();
    var eksik = [];

    if (!a.ad.value.trim()) eksik.push(a.ad);
    if (!a.telefon.value.trim()) eksik.push(a.telefon);
    if (!a.mesaj.value.trim()) eksik.push(a.mesaj);

    if (eksik.length) {
      eksik.forEach(function (el) {
        el.closest(".field").classList.add("has-error");
      });
      not.textContent = "Lütfen ad, telefon ve mesaj alanlarını doldurun.";
      not.classList.add("is-error");
      eksik[0].focus();
      return;
    }

    var metin = "Merhaba Panorama Foto, ben " + a.ad.value.trim() + ". " +
      a.mesaj.value.trim() + " (Telefon: " + a.telefon.value.trim() + ")";

    window.open("https://wa.me/" + TELEFON_UA + "?text=" + encodeURIComponent(metin), "_blank", "noopener");

    not.textContent = "Mesajınız WhatsApp'ta hazır — açılan pencereden gönderebilirsiniz.";
    form.reset();
  });

  /* --- görünüm: kaydırdıkça belirme --- */
  document.documentElement.classList.add("js");

  if ("IntersectionObserver" in window) {
    var hedefler = document.querySelectorAll(
      ".section-head, .card, .why, .store-map, .store-card, .sell-card, .msg-form, .contact-list, .stats"
    );

    var io = new IntersectionObserver(function (girisler) {
      girisler.forEach(function (g) {
        if (!g.isIntersecting) return;
        g.target.classList.add("is-in");
        io.unobserve(g.target);
      });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.06 });

    Array.prototype.forEach.call(hedefler, function (el, i) {
      el.classList.add("reveal");
      el.style.transitionDelay = (Math.min(i % 6, 5) * 55) + "ms";
      io.observe(el);
    });
  }

  /* --- menüde bulunduğun bölümü işaretle --- */
  var baglantilar = Array.prototype.slice.call(
    document.querySelectorAll('.nav > a[href^="#"]:not(.nav-cta)')
  );
  var bolumler = baglantilar.map(function (a) {
    return document.querySelector(a.getAttribute("href"));
  });

  function bolumIsaretle() {
    var y = window.scrollY + 150;
    var aktif = -1;
    bolumler.forEach(function (b, i) {
      if (b && b.offsetTop <= y) aktif = i;
    });
    baglantilar.forEach(function (a, i) {
      a.classList.toggle("is-current", i === aktif);
    });
  }

  window.addEventListener("scroll", bolumIsaretle, { passive: true });
  bolumIsaretle();
})();
