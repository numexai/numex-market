/* MIRA Studio — istemci etkileşimi (bağımlılık yok, progressive enhancement). */
(() => {
  'use strict';

  const $ = (secici, kok = document) => kok.querySelector(secici);
  const $$ = (secici, kok = document) => Array.from(kok.querySelectorAll(secici));
  const sayiBicim = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 });
  const para = (n) => sayiBicim.format(Math.round(n)) + ' ₺';
  const kacis = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sayfa = document.body.dataset.sayfa || '';

  // ---------- ağ ----------
  async function istek(url, secenekler = {}) {
    const yanit = await fetch(url, {
      credentials: 'same-origin',
      ...secenekler,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(secenekler.headers || {}) },
    });
    let veri = {};
    try {
      veri = await yanit.json();
    } catch {
      /* boş gövde */
    }
    if (!yanit.ok) throw Object.assign(new Error(veri.hata || 'İşlem tamamlanamadı, lütfen tekrar deneyin.'), { durum: yanit.status, veri });
    return veri;
  }

  // ---------- bildirim ----------
  const bidirimEl = $('[data-bidirim]');
  let bidirimZaman;
  function bildir(mesaj, hata = false) {
    if (!bidirimEl) return;
    bidirimEl.textContent = mesaj;
    bidirimEl.classList.toggle('hata', hata);
    bidirimEl.classList.add('acik');
    clearTimeout(bidirimZaman);
    bidirimZaman = setTimeout(() => bidirimEl.classList.remove('acik'), 3200);
  }

  // ---------- başlık: kaydırma durumu ----------
  const baslik = $('[data-site-basi]');
  const kaydirmaDurumu = () => {
    if (baslik) baslik.classList.toggle('kaydi', window.scrollY > 24);
  };
  kaydirmaDurumu();
  window.addEventListener('scroll', kaydirmaDurumu, { passive: true });

  // ---------- ortaya çıkma animasyonu ----------
  const ortayaOgeleri = $$('.ortaya');
  if (ortayaOgeleri.length) {
    if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const izleyici = new IntersectionObserver(
        (girisler) => {
          girisler.forEach((g) => {
            if (g.isIntersecting) {
              g.target.classList.add('gorundu');
              izleyici.unobserve(g.target);
            }
          });
        },
        { rootMargin: '0px 0px -6% 0px', threshold: 0.06 }
      );
      ortayaOgeleri.forEach((el) => izleyici.observe(el));
    } else {
      ortayaOgeleri.forEach((el) => el.classList.add('gorundu'));
    }
  }

  // ---------- odak yönetimi ----------
  let oncekiOdak = null;
  function odakGecir(el) {
    if (!el) return;
    oncekiOdak = document.activeElement;
    const hedef = el.querySelector('input:not([type=hidden]), button, a[href]');
    if (hedef) setTimeout(() => hedef.focus({ preventScroll: true }), 60);
  }
  function odakGeri() {
    if (oncekiOdak && typeof oncekiOdak.focus === 'function') oncekiOdak.focus({ preventScroll: true });
    oncekiOdak = null;
  }

  // ---------- mobil menü ----------
  const mobilMenu = $('[data-mobil-menu]');
  function menuAc() {
    if (!mobilMenu) return;
    mobilMenu.classList.add('acik');
    mobilMenu.setAttribute('aria-hidden', 'false');
    document.body.classList.add('cekim-acik');
    odakGecir(mobilMenu);
  }
  function menuKapat() {
    if (!mobilMenu) return;
    mobilMenu.classList.remove('acik');
    mobilMenu.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('cekim-acik');
    odakGeri();
  }

  // ---------- sepet çekmecesi ----------
  const cekmece = $('[data-sepet-cekmece]');
  const cekim = $('[data-cekim]');
  const cekmeceGovde = $('[data-cekmece-govde]');
  const cekmeceAlt = $('[data-cekmece-alt]');
  const cekmeceSayi = $('[data-cekmece-sayi]');
  let sepetAcik = false;

  function zipla(el) {
    if (!el) return;
    el.classList.remove('zipla');
    void el.offsetWidth;
    el.classList.add('zipla');
    setTimeout(() => el.classList.remove('zipla'), 380);
  }

  function sepetDurumuUygula(veri) {
    if (veri.govdeHtml !== undefined) {
      if (cekmeceGovde) cekmeceGovde.innerHTML = veri.govdeHtml;
      if (cekmeceAlt) cekmeceAlt.innerHTML = veri.altHtml;
    }
    const adet = Number(veri.adetToplam || 0);
    document.body.dataset.sepetAdet = String(adet);
    const rozet = $('[data-sepet-rozet]');
    if (rozet) {
      rozet.textContent = adet ? String(adet) : '';
      if (adet) zipla(rozet);
    }
    if (cekmeceSayi) cekmeceSayi.textContent = adet ? String(adet) : '';
  }

  function sepetAc() {
    if (!cekmece) return;
    sepetAcik = true;
    cekmece.classList.add('acik');
    cekmece.setAttribute('aria-hidden', 'false');
    if (cekim) cekim.classList.add('acik');
    document.body.classList.add('cekim-acik');
    odakGecir(cekmece);
    istek('/api/sepet')
      .then((veri) => {
        if (sayfa !== 'sepet' && sayfa !== 'favoriler') sepetDurumuUygula(veri);
      })
      .catch(() => {});
  }
  function sepetKapat() {
    if (!cekmece || !sepetAcik) return;
    sepetAcik = false;
    cekmece.classList.remove('acik');
    cekmece.setAttribute('aria-hidden', 'true');
    if (cekim) cekim.classList.remove('acik');
    document.body.classList.remove('cekim-acik');
    odakGeri();
  }

  // Sepet sayfasını yerinde güncelle
  function sepetSayfasiniGuncelle(veri) {
    if (sayfa !== 'sepet') return;
    if (!veri.kalemler.length) {
      window.location.reload();
      return;
    }
    $$('[data-sepet-satir]').forEach((satir) => {
      const id = Number(satir.dataset.sepetSatir);
      const kalem = veri.kalemler.find((k) => k.variantId === id);
      if (!kalem) {
        satir.remove();
        return;
      }
      const adetEl = $('[data-adet-deger]', satir);
      if (adetEl) adetEl.textContent = String(kalem.adet);
      const toplamEl = $('[data-satir-toplam]', satir);
      if (toplamEl) toplamEl.textContent = para(kalem.satirToplam);
      const artir = $('[data-adet-artir]', satir);
      const secici = $('[data-adet-secici]', satir);
      if (artir && secici) artir.disabled = kalem.adet >= Number(secici.dataset.stok || 10);
    });
    const ara = $('[data-ozet-ara]');
    if (ara) ara.textContent = para(veri.araToplam);
    const kargo = veri.kargoTahmini == null ? (veri.araToplam >= 15000 ? 0 : 149) : veri.kargoTahmini;
    const kargoEl = $('[data-ozet-kargo]');
    if (kargoEl) kargoEl.textContent = kargo === 0 ? 'Ücretsiz' : para(kargo);
    const toplam = $('[data-ozet-toplam]');
    if (toplam) toplam.textContent = para(veri.araToplam + kargo);
    const cubuk = $('[data-ozet-cubuk]');
    if (cubuk) cubuk.style.width = Math.min(100, Math.round((veri.araToplam / 15000) * 100)) + '%';
    const notEl = $('[data-ozet-kargo-not]');
    if (notEl) {
      const kalan = Math.max(0, 15000 - veri.araToplam);
      notEl.textContent = kalan > 0 ? `Ücretsiz kargo için ${para(kalan)} daha ekleyin.` : 'Standart teslimat bu siparişte ücretsiz.';
    }
    const baslikSayi = $('[data-sepet-baslik-sayi]');
    if (baslikSayi) baslikSayi.textContent = `(${veri.adetToplam} parça)`;
  }

  function sepetDegisti(veri) {
    sepetDurumuUygula(veri);
    sepetSayfasiniGuncelle(veri);
  }

  async function sepetAdetGonder(variantId, adet) {
    try {
      const veri =
        adet <= 0
          ? await istek(`/api/sepet?variantId=${variantId}`, { method: 'DELETE' })
          : await istek('/api/sepet', { method: 'PATCH', body: JSON.stringify({ variantId, adet }) });
      sepetDegisti(veri);
    } catch (hata) {
      bildir(hata.message, true);
      istek('/api/sepet').then(sepetDurumuUygula).catch(() => {});
    }
  }

  // ---------- arama ----------
  const aramaKatmani = $('[data-arama]');
  const aramaGirdi = $('[data-arama-girdi]');
  const aramaSonuc = $('[data-arama-sonuc]');
  let aramaZamanlayici;

  function aramaAc() {
    if (!aramaKatmani) return;
    aramaKatmani.classList.add('acik');
    document.body.classList.add('cekim-acik');
    odakGecir(aramaKatmani);
  }
  function aramaKapat() {
    if (!aramaKatmani) return;
    aramaKatmani.classList.remove('acik');
    document.body.classList.remove('cekim-acik');
    odakGeri();
  }

  async function aramaYap(q) {
    if (!aramaSonuc) return;
    if (q.length < 2) {
      aramaSonuc.innerHTML = '<p style="color:var(--sessiz);font-size:.9rem;padding:8px 6px">Aramak için en az iki harf yazın.</p>';
      return;
    }
    try {
      const veri = await istek(`/api/arama?q=${encodeURIComponent(q)}`);
      if (aramaGirdi.value.trim() !== q) return;
      if (!veri.sonuclar.length) {
        aramaSonuc.innerHTML = `<p style="color:var(--sessiz);font-size:.9rem;padding:8px 6px">“${kacis(q)}” için parça bulunamadı. <a href="/katalog?q=${encodeURIComponent(q)}" style="text-decoration:underline">Tüm katalogda ara</a></p>`;
        return;
      }
      aramaSonuc.innerHTML =
        veri.sonuclar
          .map(
            (s) => `<a href="/urun/${kacis(s.slug)}">
              <img src="${kacis(s.gorsel)}" alt="" width="56" height="70" loading="lazy">
              <span><b>${kacis(s.ad)}</b><small>${kacis(s.koleksiyon)}${s.stokta ? '' : ' · tükendi'}</small></span>
              <span class="fiyat">${kacis(s.fiyatYazi)}</span>
            </a>`
          )
          .join('') +
        `<a href="/katalog?q=${encodeURIComponent(q)}" style="grid-template-columns:1fr;justify-items:start;color:var(--terracotta);font-weight:600;font-size:.86rem">Tüm sonuçları gör →</a>`;
    } catch {
      /* sessiz */
    }
  }

  if (aramaGirdi) {
    aramaGirdi.addEventListener('input', () => {
      clearTimeout(aramaZamanlayici);
      const q = aramaGirdi.value.trim();
      aramaZamanlayici = setTimeout(() => aramaYap(q), 180);
    });
    aramaGirdi.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && aramaGirdi.value.trim().length >= 2) {
        window.location.href = '/katalog?q=' + encodeURIComponent(aramaGirdi.value.trim());
      }
    });
  }

  // ---------- favori ----------
  async function favoriDegistir(dugme) {
    const slug = dugme.dataset.favori;
    if (!slug) return;
    try {
      const veri = await istek('/api/favori', { method: 'POST', body: JSON.stringify({ slug }) });
      document.body.dataset.favoriAdet = String(veri.favoriSayisi);
      $$(`[data-favori="${slug.replace(/"/g, '')}"]`).forEach((b) => {
        b.classList.toggle('etkin', veri.favori);
        b.setAttribute('aria-pressed', String(veri.favori));
      });
      const rozet = $('[data-favori-rozet]');
      if (rozet) {
        rozet.textContent = veri.favoriSayisi ? String(veri.favoriSayisi) : '';
        if (veri.favoriSayisi) zipla(rozet);
      }
      bildir(veri.favori ? 'Favorilere eklendi' : 'Favorilerden çıkarıldı');
      if (sayfa === 'favoriler' && !veri.favori) {
        const kart = dugme.closest('.urun-kart');
        if (kart) kart.remove();
        if (!$$('.urun-kart').length) window.location.reload();
      }
    } catch (hata) {
      bildir(hata.message, true);
    }
  }

  // ---------- ürün sayfası: galeri, varyant, adet ----------
  function galeriSec(index) {
    $$('[data-galeri-kucuk]').forEach((b) => {
      const etkin = Number(b.dataset.galeriKucuk) === index;
      b.classList.toggle('etkin', etkin);
      b.setAttribute('aria-selected', String(etkin));
    });
    $$('[data-galeri-ana] img').forEach((img, i) => img.classList.toggle('gorunur', i === index));
  }

  function varyantSec(dugme) {
    const { id, etiket, fiyat, stok } = dugme.dataset;
    const adetStok = Number(stok);
    $$('[data-varyant]').forEach((b) => b.setAttribute('aria-pressed', String(b === dugme)));
    const girdi = $('[data-varyant-girdi]');
    if (girdi) girdi.value = id;
    const adEl = $('[data-varyant-ad]');
    if (adEl) adEl.textContent = etiket;
    const fiyatEl = $('[data-fiyat-goster]');
    if (fiyatEl) fiyatEl.textContent = para(Number(fiyat));
    const durum = $('[data-stok-durum]');
    const yazi = $('[data-stok-yazi]');
    if (durum && yazi) {
      durum.classList.remove('yok', 'az');
      if (adetStok <= 0) {
        durum.classList.add('yok');
        yazi.textContent = 'Tükendi — yeniden üretim için bize yazın';
      } else if (adetStok <= 5) {
        durum.classList.add('az');
        yazi.textContent = `Son ${adetStok} adet — stokta`;
      } else {
        yazi.textContent = 'Stokta — 1–2 iş günü içinde hazırlanır';
      }
    }
    const ekleBtn = $('[data-sepete-ekle]');
    if (ekleBtn) ekleBtn.disabled = adetStok <= 0;
    const secici = $('.satin-alma [data-adet-secici]');
    if (secici) secici.dataset.stok = String(adetStok);
    const adetGirdi = $('[data-adet-girdi]');
    if (adetGirdi) {
      const ust = Math.max(1, Math.min(10, adetStok || 1));
      adetGirdi.max = String(ust);
      adetGirdi.value = String(Math.min(Number(adetGirdi.value) || 1, ust));
    }
  }

  const sepetForm = $('[data-sepet-form]');
  if (sepetForm) {
    sepetForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const variantId = Number($('[data-varyant-girdi]').value);
      const adetGirdi = $('[data-adet-girdi]');
      const adet = Math.max(1, Math.min(10, Number(adetGirdi.value) || 1));
      const btn = $('[data-sepete-ekle]');
      if (btn) btn.disabled = true;
      try {
        const veri = await istek('/api/sepet', { method: 'POST', body: JSON.stringify({ variantId, adet }) });
        sepetDurumuUygula(veri);
        const ad = $('.urun-bilgi h1')?.textContent || 'Ürün';
        bildir(`${ad} sepete eklendi`);
        sepetAc();
      } catch (hata) {
        bildir(hata.message, true);
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  }

  // ---------- tıklama delegasyonu ----------
  document.addEventListener('click', (e) => {
    const hedef = e.target.closest(
      '[data-sepet-ac],[data-sepet-kapat],[data-cekim],[data-menu-ac],[data-menu-kapat],[data-arama-ac],[data-arama-kapat],[data-favori],[data-adet-artir],[data-adet-azalt],[data-sepet-sil],[data-filtre-ac],[data-galeri-kucuk],[data-varyant]'
    );
    if (!hedef) return;

    if (hedef.matches('[data-sepet-ac]')) {
      e.preventDefault();
      sepetAc();
    } else if (hedef.matches('[data-sepet-kapat],[data-cekim]')) {
      sepetKapat();
    } else if (hedef.matches('[data-menu-ac]')) {
      menuAc();
    } else if (hedef.matches('[data-menu-kapat]')) {
      menuKapat();
    } else if (hedef.matches('[data-mobil-menu] a')) {
      menuKapat();
    } else if (hedef.matches('[data-arama-ac]')) {
      e.preventDefault();
      aramaAc();
    } else if (hedef.matches('[data-arama-kapat]')) {
      aramaKapat();
    } else if (hedef.matches('[data-favori]')) {
      e.preventDefault();
      favoriDegistir(hedef);
    } else if (hedef.matches('[data-galeri-kucuk]')) {
      galeriSec(Number(hedef.dataset.galeriKucuk));
    } else if (hedef.matches('[data-varyant]')) {
      varyantSec(hedef);
    } else if (hedef.matches('[data-adet-artir],[data-adet-azalt]')) {
      const secici = hedef.closest('[data-adet-secici]');
      if (!secici) return;
      const artir = hedef.matches('[data-adet-artir]');
      if (secici.dataset.variantId) {
        const simdiki = Number($('[data-adet-deger]', secici)?.textContent || 1);
        const ust = Math.min(10, Number(secici.dataset.stok || 10));
        const yeni = artir ? Math.min(ust, simdiki + 1) : Math.max(0, simdiki - 1);
        if (yeni === simdiki) return;
        sepetAdetGonder(Number(secici.dataset.variantId), yeni);
      } else {
        const girdi = $('[data-adet-girdi]', secici);
        if (!girdi) return;
        const ust = Math.min(10, Number(secici.dataset.stok || 10) || 10);
        const yeni = Math.max(1, Math.min(ust, (Number(girdi.value) || 1) + (artir ? 1 : -1)));
        girdi.value = String(yeni);
      }
    } else if (hedef.matches('[data-sepet-sil]')) {
      sepetAdetGonder(Number(hedef.dataset.sepetSil), 0);
      if (sayfa !== 'sepet') bildir('Ürün sepetten çıkarıldı');
    } else if (hedef.matches('[data-filtre-ac]')) {
      const filtre = $('[data-filtre]');
      if (!filtre) return;
      const acik = filtre.classList.toggle('acik');
      hedef.setAttribute('aria-expanded', String(acik));
    }
  });

  // mobil menü içindeki bağlantıya tıklayınca kapat (delegasyon yukarıda hedef bulamadığı için ayrı dinleyici)
  if (mobilMenu) {
    mobilMenu.addEventListener('click', (e) => {
      if (e.target.closest('a')) menuKapat();
    });
  }

  // arama katmanı boşluğa tıklayınca kapat
  if (aramaKatmani) {
    aramaKatmani.addEventListener('click', (e) => {
      if (e.target === aramaKatmani) aramaKapat();
    });
  }

  // Esc ile üstteki katmanı kapat
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (aramaKatmani && aramaKatmani.classList.contains('acik')) aramaKapat();
      else if (sepetAcik) sepetKapat();
      else if (mobilMenu && mobilMenu.classList.contains('acik')) menuKapat();
    }
  });

  // ---------- katalog: sıralama otomatik gönder ----------
  $$('[data-otomatik-gonder]').forEach((secim) => {
    secim.addEventListener('change', () => secim.form && secim.form.submit());
  });

  // ---------- ürün formu: adet girdisi ----------
  const adetGirdi = $('[data-adet-girdi]');
  if (adetGirdi) {
    adetGirdi.addEventListener('change', () => {
      const ust = Math.min(10, Number(adetGirdi.closest('[data-adet-secici]')?.dataset.stok || 10) || 10);
      adetGirdi.value = String(Math.max(1, Math.min(ust, Number(adetGirdi.value) || 1)));
    });
  }

  // ---------- ödeme sayfası ----------
  const odemeForm = $('[data-odeme-form]');
  if (odemeForm) {
    const araToplam = Number(odemeForm.dataset.araToplam || 0);
    const kartGirdi = $('[data-kart-numarasi]');
    if (kartGirdi) {
      kartGirdi.addEventListener('input', () => {
        const rakam = kartGirdi.value.replace(/\D/g, '').slice(0, 19);
        kartGirdi.value = rakam.replace(/(\d{4})(?=\d)/g, '$1 ');
      });
    }
    $$('[data-teslimat-secim]', odemeForm).forEach((radyo) => {
      radyo.addEventListener('change', () => {
        const secili = $('[data-teslimat-secim]:checked', odemeForm);
        if (!secili) return;
        const ucret = Number(secili.dataset.ucret || 0);
        const etiket = secili.closest('.teslimat-secenek')?.querySelector('b')?.textContent || '';
        const adEl = $('[data-ozet-teslimat-ad]');
        const ucretEl = $('[data-ozet-teslimat]');
        const toplamEl = $('[data-ozet-toplam]');
        if (adEl) adEl.textContent = etiket;
        if (ucretEl) ucretEl.textContent = ucret === 0 ? 'Ücretsiz' : para(ucret);
        if (toplamEl) toplamEl.textContent = para(araToplam + ucret);
        const btn = $('button[type=submit]', odemeForm);
        if (btn) btn.firstChild.textContent = para(araToplam + ucret) + ' — Siparişi tamamla ';
      });
    });
    odemeForm.addEventListener('submit', () => {
      const btn = odemeForm.querySelector('button[type=submit]');
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Siparişiniz işleniyor…';
      }
    });
  }

  // ---------- bülten ----------
  $$('[data-bulten-form]').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const girdi = form.querySelector('input[type=email]');
      const sonuc = form.querySelector('[data-bulten-sonuc]');
      if (!girdi || !sonuc) return;
      sonuc.classList.remove('hata');
      sonuc.textContent = 'Gönderiliyor…';
      try {
        const veri = await istek('/api/abone', { method: 'POST', body: JSON.stringify({ eposta: girdi.value }) });
        sonuc.textContent = veri.mesaj || 'Teşekkürler!';
        girdi.value = '';
      } catch (hata) {
        sonuc.classList.add('hata');
        sonuc.textContent = hata.message;
      }
    });
  });

  // ---------- sunucudan dönen sepet hata mesajı ----------
  const urlParametreleri = new URLSearchParams(window.location.search);
  const sepetHatasi = urlParametreleri.get('sepet_hata');
  if (sepetHatasi) {
    bildir(sepetHatasi, true);
    urlParametreleri.delete('sepet_hata');
    const q = urlParametreleri.toString();
    window.history.replaceState({}, '', window.location.pathname + (q ? '?' + q : ''));
  }
})();
