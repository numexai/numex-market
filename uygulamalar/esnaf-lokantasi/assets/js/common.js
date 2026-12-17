/* Kazan Başı — ortak istemci yardımcıları */
(function () {
  'use strict';

  const TL = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', minimumFractionDigits: 2 });
  const TLsiz = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

  function esc(deger) {
    return String(deger == null ? '' : deger)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  async function istek(url, secenekler) {
    const s = Object.assign({ headers: {} }, secenekler || {});
    // NUMEX-DÜZELTME (2026-12-17): Kök neden: tüm sayfalar KB.istek'i { yontem: 'POST'/'PATCH' } ile çağırıyor, ortak yardımcı bunu fetch'in 'method' alanına taşımıyordu; gövde varken istek GET kalıp tarayıcıda reddediliyor, sipariş/ödeme/durum/menü güncellemeleri istemciden çalışmıyordu. yontem → method eşlemesi eklendi.
    // Sayfalar HTTP yöntemini Türkçe "yontem" alanıyla verir; fetch ise "method" bekler.
    if (s.yontem) { s.method = s.yontem; delete s.yontem; }
    if (s.govde !== undefined) {
      s.headers['Content-Type'] = 'application/json';
      s.body = JSON.stringify(s.govde);
      delete s.govde;
    }
    let y;
    try { y = await fetch(url, s); }
    catch (e) { throw new Error('Sunucuya ulaşılamadı — bağlantıyı kontrol edin'); }
    let veri = null;
    try { veri = await y.json(); } catch (_) { veri = null; }
    if (!y.ok) throw new Error((veri && veri.hata) || ('İstek başarısız (' + y.status + ')'));
    return veri;
  }

  /** SSE: bağlanır, bağlantı koptuğunda tarayıcı kendisi yeniden dener; her olayda geri çağırır */
  function canliBaglan(geriCagir) {
    let kaynak = null;
    let kapanmis = false;
    function kur() {
      if (kapanmis) return;
      kaynak = new EventSource('/api/olaylar');
      kaynak.addEventListener('degisti', function (ev) {
        let veri = {};
        try { veri = JSON.parse(ev.data); } catch (_) {}
        geriCagir(veri);
      });
      kaynak.onopen = function () { geriCagir({ tur: 'baglanti' }); };
      kaynak.onerror = function () {
        // EventSource kendisi yeniden bağlanır; yalnız kapalıysa yeniden kur
        if (kaynak.readyState === EventSource.CLOSED) {
          setTimeout(kur, 2000);
        }
      };
    }
    kur();
    return { kapat: function () { kapanmis = true; if (kaynak) kaynak.close(); } };
  }

  function tl(n) { return TL.format(Number(n) || 0); }
  function sayi(n) { return TLsiz.format(Number(n) || 0); }

  let bildirimZaman = null;
  function bildir(mesaj, tur) {
    let el = document.querySelector('.bildirim');
    if (!el) { el = document.createElement('div'); el.className = 'bildirim'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = mesaj;
    el.className = 'bildirim gorunur' + (tur ? ' bildirim--' + tur : '');
    clearTimeout(bildirimZaman);
    bildirimZaman = setTimeout(function () { el.className = 'bildirim' + (tur ? ' bildirim--' + tur : ''); }, 3200);
  }

  /** ISO zamandan bu yana geçen dakika (tam sayı) */
  function gecenDakika(iso, simdi) {
    const t = new Date(iso).getTime();
    const s = (simdi || Date.now()) - t;
    return Math.max(0, Math.floor(s / 60000));
  }
  function sureYazi(dk) {
    if (dk < 1) return 'az önce';
    if (dk < 60) return dk + ' dk';
    const s = Math.floor(dk / 60), k = dk % 60;
    return s + ' sa' + (k ? ' ' + k + ' dk' : '');
  }
  function saatYazi(iso) {
    const d = new Date(iso);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function gunAdi(isoGun) {
    const d = new Date(isoGun + 'T12:00:00');
    const gunler = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
    const aylar = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
    return gunler[d.getDay()] + ', ' + d.getDate() + ' ' + aylar[d.getMonth()];
  }

  function porsiyonAdi(p) { return p === 'yarim' ? 'Yarım' : 'Tam'; }

  window.KB = { esc: esc, istek: istek, canliBaglan: canliBaglan, tl: tl, sayi: sayi, bildir: bildir,
    gecenDakika: gecenDakika, sureYazi: sureYazi, saatYazi: saatYazi, gunAdi: gunAdi, porsiyonAdi: porsiyonAdi };
})();
