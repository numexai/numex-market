/* ============================================================
   KOR ATEŞ — sayfa davranışı
   Üst bar durumu, görünürlük animasyonu, menü süzgeci,
   bölüm vurgusu ve rezervasyon formu.
   ============================================================ */
(() => {
  'use strict';

  /* ---------- üst bar ---------- */
  const nav = document.getElementById('ust-bar');
  const onScroll = () => {
    if (!nav) return;
    nav.classList.toggle('is-stuck', window.scrollY > 40);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- görünürlük animasyonu ---------- */
  const revealItems = Array.from(document.querySelectorAll('.reveal'));
  const showAll = () => revealItems.forEach((el) => el.classList.add('is-in'));

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    revealItems.forEach((el) => io.observe(el));

    /* güvenlik ağı: gözlemci bir sebeple susarsa içerik görünmez kalmasın */
    setTimeout(() => {
      revealItems.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (!el.classList.contains('is-in') && r.top < window.innerHeight * 1.4) {
          el.classList.add('is-in');
        }
      });
    }, 2500);
  } else {
    showAll();
  }

  /* ---------- menü süzgeci ---------- */
  const chips = Array.from(document.querySelectorAll('.chip'));
  const dishes = Array.from(document.querySelectorAll('.dish'));

  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const filter = chip.dataset.filter;
      chips.forEach((c) => {
        const on = c === chip;
        c.classList.toggle('is-on', on);
        c.setAttribute('aria-pressed', String(on));
      });
      dishes.forEach((dish) => {
        const show = filter === 'tumu' || dish.dataset.cat === filter;
        dish.classList.toggle('is-filtered', !show);
      });
    });
  });

  /* ---------- bölüm vurgusu ---------- */
  const anchors = Array.from(document.querySelectorAll('.nav-links a'));
  const sections = anchors
    .map((a) => document.querySelector(a.getAttribute('href')))
    .filter(Boolean);

  if ('IntersectionObserver' in window && sections.length) {
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        anchors.forEach((a) => {
          const aktif = a.getAttribute('href') === '#' + entry.target.id;
          a.style.color = aktif ? 'var(--text)' : '';
          if (aktif) a.setAttribute('aria-current', 'true');
          else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach((s) => spy.observe(s));
  }

  /* ---------- rezervasyon formu ---------- */
  const form = document.getElementById('rezForm');
  if (form) {
    const note = document.getElementById('formNote');
    const tarih = document.getElementById('tarih');
    const yerelTarih = () => {
      const d = new Date();
      const ay = String(d.getMonth() + 1).padStart(2, '0');
      const gun = String(d.getDate()).padStart(2, '0');
      return d.getFullYear() + '-' + ay + '-' + gun;
    };
    if (tarih) tarih.min = yerelTarih();

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const ad = form.elements.ad;
      const tel = form.elements.tel;
      const digits = (tel.value || '').replace(/\D/g, '');

      form.querySelectorAll('input').forEach((i) => i.removeAttribute('aria-invalid'));

      if (!ad.value.trim() || ad.value.trim().length < 2) {
        note.textContent = 'Lütfen adınızı yazın.';
        note.className = 'form-note is-error';
        ad.setAttribute('aria-invalid', 'true');
        ad.focus();
        return;
      }
      if (digits.length < 10) {
        note.textContent = 'Telefon numarası en az 10 rakam olmalı.';
        note.className = 'form-note is-error';
        tel.setAttribute('aria-invalid', 'true');
        tel.focus();
        return;
      }
      if (!tarih.value) {
        note.textContent = 'Lütfen bir tarih seçin.';
        note.className = 'form-note is-error';
        tarih.setAttribute('aria-invalid', 'true');
        tarih.focus();
        return;
      }

      note.textContent = 'Talebiniz alındı. ' + ad.value.trim().split(' ')[0] + ', ocak başında görüşürüz — telefonla teyit edeceğiz.';
      note.className = 'form-note is-sent';
      form.reset();
      if (tarih) tarih.min = yerelTarih();

      window.setTimeout(() => {
        note.textContent = 'Talebiniz bu sayfada tutulmaz; telefonla teyit edilir.';
        note.className = 'form-note';
      }, 9000);
    });
  }

  /* ---------- görsellere dokunma: hata olursa söyle ---------- */
  const heroImg = document.querySelector('.hero-media img');
  if (heroImg && !heroImg.complete) {
    heroImg.addEventListener('error', () => {
      heroImg.closest('.hero-media').style.background = 'radial-gradient(60% 80% at 70% 70%, #5b1f08, #140c07)';
    });
  }
})();
