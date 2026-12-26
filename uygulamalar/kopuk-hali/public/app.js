// Köpük Halı — arayüz (tek sayfa, çerçevesiz)

const kok = document.getElementById('kok');
const bildirimKutusu = document.getElementById('bildirim');

const CINS_ETIKET = { makine: 'Makine halısı', yun: 'Yün halı', shaggy: 'Shaggy', ipek: 'İpek halı' };
const DURUM_SIRASI = ['alim_bekliyor', 'yikamada', 'kurutmada', 'paketlendi', 'teslim_edildi'];
const DURUM_ETIKET = {
  alim_bekliyor: 'Alım bekliyor',
  yikamada: 'Yıkanıyor',
  kurutmada: 'Kuruyor',
  paketlendi: 'Paketlendi',
  teslim_edildi: 'Teslim edildi',
};
const ODEME_ETIKET = { alimda: 'Alımda öder', teslimde: 'Teslimde öder', ay_sonu: 'Ay başında öder' };
const YONTEM_ETIKET = { nakit: 'Nakit', kart: 'Kart', havale: 'Havale/EFT' };

const S = { kullanici: null, dukkan: { ad: 'Köpük Halı' }, fiyatlar: null };
const E = { tikla: null, gonder: null, degis: null, girdi: null };

// ---------- Küçük yardımcılar ----------
function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (k) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[k]));
}
const sayiBicim = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const tamSayiBicim = new Intl.NumberFormat('tr-TR');
function tl(n) { return sayiBicim.format(Number(n) || 0) + ' ₺'; }
function m2Bicim(n) { return sayiBicim.format(Number(n) || 0) + ' m²'; }
function tamSayi(n) { return tamSayiBicim.format(Number(n) || 0); }
function tarihGoster(iso) {
  if (!iso) return '—';
  const [y, a, g] = String(iso).slice(0, 10).split('-');
  return `${g}.${a}.${y}`;
}
function zamanGoster(z) {
  if (!z) return '—';
  const [tarih, saat] = String(z).split(' ');
  return tarihGoster(tarih) + (saat ? ' ' + saat.slice(0, 5) : '');
}
function bugunIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function m2Hesap(en, boy) {
  return Math.round(((Number(en) * Number(boy)) / 10000) * 100) / 100;
}
function tutarHesap(m2, fiyat) {
  return Math.round((m2 * fiyat + Number.EPSILON) * 100) / 100;
}

async function api(yol, secenek = {}) {
  let yanit;
  try {
    yanit = await fetch(yol, {
      method: secenek.yontem || 'GET',
      headers: secenek.govde ? { 'Content-Type': 'application/json' } : undefined,
      body: secenek.govde ? JSON.stringify(secenek.govde) : undefined,
      credentials: 'same-origin',
    });
  } catch {
    const h = new Error('Sunucuya ulaşılamadı. Program açık mı?');
    h.kod = 0;
    throw h;
  }
  let veri = null;
  try { veri = await yanit.json(); } catch { /* boş gövde */ }
  if (!yanit.ok) {
    const h = new Error((veri && veri.hata) || 'İşlem yapılamadı.');
    h.kod = yanit.status;
    throw h;
  }
  return veri;
}

async function dene(fn) {
  try { return await fn(); } catch (e) { bildir(e.message || 'İşlem yapılamadı.', 'hata'); return undefined; }
}

let bildirimZaman = null;
function bildir(mesaj, tur = 'tamam') {
  bildirimKutusu.innerHTML = `<div class="toast ${tur === 'hata' ? 'toast-hata' : ''}">${esc(mesaj)}</div>`;
  clearTimeout(bildirimZaman);
  bildirimZaman = setTimeout(() => { bildirimKutusu.innerHTML = ''; }, 4200);
}

function rozet(durum) {
  return `<span class="rozet rozet-${durum}">${esc(DURUM_ETIKET[durum] || durum)}</span>`;
}

function bakiyeYazi(b) {
  if (Math.abs(b) < 0.005) return '<span class="bakiye-sifir">Borcu yok</span>';
  if (b > 0) return `<span class="bakiye-borc">${tl(b)} borçlu</span>`;
  return `<span class="bakiye-alacak">${tl(-b)} fazla ödeme</span>`;
}

let soforOnbellek = null;
async function soforleriAl(yenile = false) {
  if (!soforOnbellek || yenile) {
    const v = await api('/api/kullanicilar');
    soforOnbellek = v.kullanicilar.filter((k) => k.rol === 'sofor' && k.aktif);
  }
  return soforOnbellek;
}

function soforSecenekleri(soforler, secili = null, bosEtiket = 'Atanmadı') {
  return `<option value="">${esc(bosEtiket)}</option>` + soforler
    .map((s) => `<option value="${s.id}" ${secili === s.id ? 'selected' : ''}>${esc(s.ad)}</option>`).join('');
}

// ---------- Olay dağıtıcıları (bir kez bağlanır) ----------
kok.addEventListener('click', (e) => {
  const el = e.target.closest('[data-eylem]');
  if (E.tikla) E.tikla(el ? el.dataset.eylem : null, el, e);
});
kok.addEventListener('submit', (e) => {
  e.preventDefault();
  if (E.gonder) E.gonder(e.target, e);
});
kok.addEventListener('change', (e) => { if (E.degis) E.degis(e.target, e); });
kok.addEventListener('input', (e) => { if (E.girdi) E.girdi(e.target, e); });

function tiklayiBagla(fn) {
  E.tikla = async (eylem, el, olay) => {
    if (eylem === 'cikis') { await cikisYap(); return; }
    if (fn && eylem) await fn(eylem, el, olay);
  };
}

async function cikisYap() {
  try { await api('/api/cikis', { yontem: 'POST' }); } catch { /* zaten kapalı olabilir */ }
  S.kullanici = null;
  soforOnbellek = null;
  history.replaceState(null, '', location.pathname);
  await girisEkrani();
}

// ---------- Giriş / kurulum ekranı ----------
async function girisEkrani() {
  let kd = { gerekli: false, dukkan_adi: S.dukkan.ad };
  try { kd = await api('/api/kurulum-durum'); } catch { /* sunucu kapalıysa aşağıdaki form denenecek */ }
  S.dukkan.ad = kd.dukkan_adi || S.dukkan.ad;
  document.title = `${S.dukkan.ad} — Giriş`;

  E.degis = null; E.girdi = null;

  if (kd.gerekli) {
    kok.innerHTML = `
      <div class="giris-sayfa">
        <div class="giris-kutu">
          <div class="giris-marka">
            <h1>${esc(S.dukkan.ad)}</h1>
            <p>Halı yıkama iş takip programı</p>
          </div>
          <form id="kurulum-form" class="kart giris-kart">
            <h2>İlk kurulum</h2>
            <p class="ipucu">Programı ilk kez açıyorsunuz. Dükkân sahibi hesabınızı oluşturun; şoför hesaplarını sonra Ayarlar'dan ekleyeceksiniz.</p>
            <label class="alan">Adınız<input name="ad" required minlength="2" maxlength="60" autocomplete="name"></label>
            <label class="alan">Kullanıcı adı<input name="kullanici_adi" required pattern="[a-z0-9._]{3,30}" maxlength="30" autocomplete="username" placeholder="örn. ahmet"></label>
            <label class="alan">Şifre<input name="sifre" type="password" required minlength="4" autocomplete="new-password"></label>
            <label class="alan">Şifre (tekrar)<input name="sifre2" type="password" required minlength="4" autocomplete="new-password"></label>
            <button class="dugme dugme-vurgu dugme-tam" type="submit">Hesabı oluştur ve başla</button>
          </form>
        </div>
      </div>`;
    E.gonder = async (form) => {
      if (form.id !== 'kurulum-form') return;
      const fd = new FormData(form);
      if (fd.get('sifre') !== fd.get('sifre2')) { bildir('Şifreler aynı değil.', 'hata'); return; }
      await dene(async () => {
        await api('/api/kurulum', { yontem: 'POST', govde: { ad: fd.get('ad'), kullanici_adi: fd.get('kullanici_adi'), sifre: fd.get('sifre') } });
        const ben = await api('/api/ben');
        S.kullanici = ben.kullanici;
        S.dukkan = ben.dukkan;
        location.hash = '#/ozet';
        await yonlendir();
      });
    };
    return;
  }

  kok.innerHTML = `
    <div class="giris-sayfa">
      <div class="giris-kutu">
        <div class="giris-marka">
          <h1>${esc(S.dukkan.ad)}</h1>
          <p>Halı yıkama iş takip programı</p>
        </div>
        <form id="giris-form" class="kart giris-kart">
          <label class="alan">Kullanıcı adı<input name="kullanici_adi" required autocomplete="username" autofocus></label>
          <label class="alan">Şifre<input name="sifre" type="password" required autocomplete="current-password"></label>
          <button class="dugme dugme-birincil dugme-tam" type="submit">Giriş yap</button>
        </form>
        <p class="giris-alt"><a href="/takip">Müşteri takip sayfası →</a></p>
      </div>
    </div>`;
  E.gonder = async (form) => {
    if (form.id !== 'giris-form') return;
    const fd = new FormData(form);
    await dene(async () => {
      await api('/api/giris', { yontem: 'POST', govde: { kullanici_adi: fd.get('kullanici_adi'), sifre: fd.get('sifre') } });
      const ben = await api('/api/ben');
      S.kullanici = ben.kullanici;
      S.dukkan = ben.dukkan;
      location.hash = S.kullanici.rol === 'patron' ? '#/ozet' : '#/bugun';
      await yonlendir();
    });
  };
}

// ---------- Kabuk ----------
function kabuk(aktif, icerikHtml, baslik, eylemHtml = '') {
  const patron = S.kullanici.rol === 'patron';
  const menu = patron
    ? [['ozet', 'Özet'], ['tahta', 'Durum Tahtası'], ['isler', 'İşler'], ['musteriler', 'Müşteriler'],
       ['gorevler', 'Görevler'], ['kasa', 'Şoför Kasası'], ['rapor', 'Aylık Rapor'], ['ayarlar', 'Ayarlar']]
    : [['bugun', 'Bugün'], ['kasam', 'Kasam']];
  document.title = `${baslik} · ${S.dukkan.ad}`;
  kok.innerHTML = `
    <div class="kabuk">
      <aside class="kenar">
        <div class="marka">
          <span class="marka-ad">${esc(S.dukkan.ad)}</span>
          <span class="marka-alt">İş Takip</span>
        </div>
        <nav class="menu">
          ${menu.map(([k, et]) => `<a href="#/${k}" class="${k === aktif ? 'secili' : ''}">${et}</a>`).join('')}
        </nav>
        <div class="kenar-alt">
          <div class="kim">${esc(S.kullanici.ad)}<span>${patron ? 'Dükkân sahibi' : 'Şoför'}</span></div>
          <button class="dugme dugme-sade dugme-kucuk" data-eylem="cikis">Çıkış</button>
        </div>
      </aside>
      <main class="icerik">
        <header class="sayfa-bas">
          <h1>${esc(baslik)}</h1>
          <div class="eylemler">${eylemHtml}</div>
        </header>
        <div id="gorunum">${icerikHtml}</div>
      </main>
    </div>`;
  E.gonder = null; E.degis = null; E.girdi = null;
  tiklayiBagla(null);
}

const gor = () => document.getElementById('gorunum');

// ---------- Yönlendirme ----------
async function yonlendir() {
  if (!S.kullanici) return;
  const patron = S.kullanici.rol === 'patron';
  const ham = (location.hash || '').replace(/^#\/?/, '');
  const [yolKismi, sorguKismi] = ham.split('?');
  const sorgu = new URLSearchParams(sorguKismi || '');
  const [ad, parm] = (yolKismi || '').split('/');

  try {
    if (patron) {
      switch (ad) {
        case '': case 'ozet': return await gorunumOzet();
        case 'tahta': return await gorunumTahta();
        case 'isler': return await gorunumIsler();
        case 'yeni-is': return await gorunumYeniIs(sorgu);
        case 'is': return await gorunumIs(parm);
        case 'musteriler': return await gorunumMusteriler();
        case 'musteri': return await gorunumMusteri(parm);
        case 'gorevler': return await gorunumGorevler();
        case 'kasa': return await gorunumKasa();
        case 'rapor': return await gorunumRapor();
        case 'ayarlar': return await gorunumAyarlar();
        default: return await gorunumOzet();
      }
    }
    switch (ad) {
      case '': case 'bugun': return await gorunumBugun();
      case 'kasam': return await gorunumKasam();
      default: return await gorunumBugun();
    }
  } catch (e) {
    if (e.kod === 401) {
      S.kullanici = null;
      await girisEkrani();
      return;
    }
    kok.innerHTML = `<div class="icerik"><div class="kart"><h2>Sayfa açılamadı</h2>
      <p>${esc(e.message || 'Bilinmeyen bir sorun oluştu.')}</p>
      <p><a class="dugme dugme-sade" href="#/">Ana sayfaya dön</a></p></div></div>`;
  }
}

// ---------- ÖZET ----------
async function gorunumOzet() {
  const o = await api('/api/ozet');
  const acikHali = DURUM_SIRASI.filter((d) => d !== 'teslim_edildi').reduce((t, d) => t + o.durumlar[d], 0);
  const toplamHali = DURUM_SIRASI.reduce((t, d) => t + o.durumlar[d], 0);

  const durumSeridi = DURUM_SIRASI.map((d) => `
    <div class="stat">
      <div class="etiket">${esc(DURUM_ETIKET[d])}</div>
      <div class="deger">${tamSayi(o.durumlar[d])}</div>
    </div>`).join('');

  const bekleyenHtml = o.bekleyen_gorevler.length
    ? `<ul class="liste-yalin">${o.bekleyen_gorevler.map((g) => `
        <li>
          <span class="rozet-tur ${g.tur}">${g.tur_etiket}</span>
          <span class="uzat"><strong>${esc(g.musteri.ad)}</strong> · ${esc(g.musteri.adres || 'adres yok')}<br>
          <span class="ipucu">${esc(g.sofor_ad || 'Şoför atanmadı')} · ${g.halilar.length} halı · ${tl(g.is_tutari)}${g.musteri_bakiye > 0 ? ' · bakiye ' + tl(g.musteri_bakiye) : ''}</span></span>
          <a class="dugme dugme-sade dugme-kucuk" href="#/is/${g.is_id}">Aç</a>
        </li>`).join('')}</ul>`
    : `<div class="bos-durum"><strong>Bugün bekleyen görev yok.</strong>Yeni bir müşteri aradığında "İşler → Yeni iş" ile kayıt açabilirsin.</div>`;

  const kasaHtml = o.sofor_kasa.length
    ? `<div class="tablo-kap"><table class="tablo">
        <thead><tr><th>Şoför</th><th class="sag">Bugün nakit tahsilat</th><th class="sag">Kasaya teslim</th><th class="sag">Yanında kalan</th></tr></thead>
        <tbody>${o.sofor_kasa.map((s) => `
          <tr><td>${esc(s.ad)}</td><td class="sag">${tl(s.nakit_tahsilat)}</td><td class="sag">${tl(s.teslim_edilen)}</td><td class="sag"><strong>${tl(s.kalan)}</strong></td></tr>`).join('')}
        </tbody></table></div>`
    : '<p class="ipucu">Henüz şoför hesabı yok. Ayarlar bölümünden şoför ekleyin.</p>';

  const sonIslerHtml = o.son_isler.length
    ? `<ul class="liste-yalin">${o.son_isler.map((i) => `
        <li>
          <span class="fis">${esc(i.fis_no)}</span>
          <span class="uzat"><strong>${esc(i.musteri_ad)}</strong> · ${i.hali_sayisi} halı · ${tl(i.tutar)}</span>
          <a class="dugme dugme-sade dugme-kucuk" href="#/is/${i.id}">Aç</a>
        </li>`).join('')}</ul>`
    : '<div class="bos-durum"><strong>Henüz iş kaydı yok.</strong>İlk müşterinin halılarını "İşler → Yeni iş" ile kaydet.</div>';

  kabuk('ozet', `
    <div class="istatistikler">
      <div class="stat"><div class="etiket">Açık halı</div><div class="deger">${tamSayi(acikHali)}</div><div class="aciklama">dükkânda işlemde (toplam ${tamSayi(toplamHali)} kayıt)</div></div>
      <div class="stat"><div class="etiket">Bugünün görevleri</div><div class="deger">${o.bugunku_gorev.tamam} / ${o.bugunku_gorev.toplam}</div><div class="aciklama">tamamlanan / toplam</div></div>
      <div class="stat"><div class="etiket">Bugün tahsil edilen</div><div class="deger">${tl(o.bugun_tahsilat)}</div><div class="aciklama">${tarihGoster(o.tarih)}</div></div>
      <div class="stat vurgulu"><div class="etiket">Dışarıda alacak</div><div class="deger">${tl(o.alacak_toplami)}</div><div class="aciklama">müşterilerden toplam</div></div>
    </div>

    <div class="kart">
      <div class="kart-bas"><h2>Hangi halı nerede?</h2><a class="dugme dugme-sade dugme-kucuk" href="#/tahta">Durum tahtasını aç</a></div>
      <div class="istatistikler" style="margin-bottom:0">${durumSeridi}</div>
    </div>

    <div class="ikili">
      <div class="kart">
        <h2>Bugünün bekleyen görevleri</h2>
        ${bekleyenHtml}
      </div>
      <div>
        <div class="kart">
          <div class="kart-bas"><h2>Şoförlerdeki para</h2><a class="dugme dugme-sade dugme-kucuk" href="#/kasa">Kasayı aç</a></div>
          ${kasaHtml}
        </div>
        <div class="kart">
          <div class="kart-bas"><h2>Son işler</h2><a class="dugme dugme-sade dugme-kucuk" href="#/isler">Tümü</a></div>
          ${sonIslerHtml}
        </div>
      </div>
    </div>
  `, 'Özet', `<a class="dugme dugme-vurgu" href="#/yeni-is">Yeni iş</a>`);
}

// ---------- DURUM TAHTASI ----------
async function gorunumTahta() {
  const veri = await api('/api/tahta');
  const kolonlar = DURUM_SIRASI.map((d) => {
    const liste = veri.halilar.filter((h) => h.durum === d);
    const kartlar = liste.length
      ? liste.map((h) => {
          const sira = DURUM_SIRASI.indexOf(h.durum);
          const sonraki = sira < DURUM_SIRASI.length - 1 ? DURUM_SIRASI[sira + 1] : null;
          return `<article class="hali-kart">
            <div class="hali-ust"><a class="musteri-ad" href="#/is/${h.is_id}">${esc(h.musteri_ad)}</a><span class="fis">${esc(h.fis_no)}</span></div>
            <div class="hali-alt">${esc(h.cins_etiket)} · ${h.en_cm}×${h.boy_cm} cm · ${m2Bicim(h.m2)}</div>
            ${h.yeniden_yikama ? '<div class="etiket-uyari" style="margin-top:4px">Ücretsiz yeniden yıkama</div>' : ''}
            <div class="hali-eylem">
              <a class="dugme dugme-sade dugme-kucuk" href="#/is/${h.is_id}">İşi aç</a>
              ${sonraki ? `<button class="dugme dugme-birincil dugme-kucuk" data-eylem="ilerlet" data-id="${h.id}" data-yeni="${sonraki}">→ ${DURUM_ETIKET[sonraki]}</button>` : ''}
            </div>
          </article>`;
        }).join('')
      : '<p class="bos-kucuk">Bu aşamada halı yok.</p>';
    return `<section class="kolon">
      <h2 class="kolon-bas">${rozet(d)}<span class="sayi">${liste.length}</span></h2>
      ${kartlar}
    </section>`;
  }).join('');

  kabuk('tahta', `<div class="tahta">${kolonlar}</div>`, 'Durum Tahtası');

  tiklayiBagla(async (eylem, el) => {
    if (eylem === 'ilerlet') {
      await dene(async () => {
        await api(`/api/halilar/${el.dataset.id}/durum`, { yontem: 'POST', govde: { durum: el.dataset.yeni } });
        bildir(`Halı "${DURUM_ETIKET[el.dataset.yeni]}" aşamasına geçti.`);
        await gorunumTahta();
      });
    }
  });
}

// ---------- İŞLER LİSTESİ ----------
let isListeDurum = 'hepsi';
let isListeAra = '';
let aramaZaman = null;

async function gorunumIsler() {
  kabuk('isler', `
    <div class="arac-cubugu">
      <input id="is-ara" class="girdi" type="search" placeholder="Fiş no, müşteri adı ya da telefon ara…" value="${esc(isListeAra)}">
      <div class="sekme-grup" role="tablist">
        ${[['hepsi', 'Tümü'], ['acik', 'Açık işler'], ['kapali', 'Teslim edilmiş']].map(([k, et]) =>
          `<button type="button" data-eylem="is-filtre" data-filtre="${k}" class="${isListeDurum === k ? 'secili' : ''}">${et}</button>`).join('')}
      </div>
    </div>
    <div id="is-tablo" class="kart" style="padding:6px 14px"></div>`,
    'İşler', `<a class="dugme dugme-vurgu" href="#/yeni-is">Yeni iş</a>`);

  await isTablosunuYenile();

  tiklayiBagla(async (eylem, el) => {
    if (eylem === 'is-filtre') {
      isListeDurum = el.dataset.filtre;
      await gorunumIsler();
    }
  });
  E.girdi = (el) => {
    if (el.id !== 'is-ara') return;
    clearTimeout(aramaZaman);
    aramaZaman = setTimeout(async () => {
      isListeAra = el.value.trim();
      await isTablosunuYenile();
    }, 250);
  };
}

async function isTablosunuYenile() {
  const kap = document.getElementById('is-tablo');
  if (!kap) return;
  const veri = await api(`/api/isler?durum=${isListeDurum}&ara=${encodeURIComponent(isListeAra)}`);
  if (!veri.isler.length) {
    kap.innerHTML = `<div class="bos-durum"><strong>Kayıt yok.</strong>${isListeAra ? 'Aramaya uyan iş bulunamadı.' : 'Yeni iş düğmesiyle ilk fişi oluştur.'}</div>`;
    return;
  }
  kap.innerHTML = `<div class="tablo-kap"><table class="tablo">
    <thead><tr><th>Fiş no</th><th>Müşteri</th><th>Kayıt</th><th>Halı</th><th class="sag">Tutar</th><th>Durum</th><th></th></tr></thead>
    <tbody>${veri.isler.map((i) => {
      const tamam = i.teslim_sayisi >= i.hali_sayisi;
      return `<tr>
        <td><a class="baglanti" href="#/is/${i.id}">${esc(i.fis_no)}</a></td>
        <td>${esc(i.musteri_ad)}${i.musteri_telefon ? `<div class="kucuk-not">${esc(i.musteri_telefon)}</div>` : ''}</td>
        <td>${tarihGoster(i.olusturma)}</td>
        <td>${i.hali_sayisi} halı${tamam ? '' : ` · ${i.teslim_sayisi} teslim`}</td>
        <td class="sag">${tl(i.tutar)}</td>
        <td>${tamam ? '<span class="rozet rozet-teslim_edildi">Teslim edildi</span>' : '<span class="rozet rozet-yikamada">Süreçte</span>'}</td>
        <td class="sag"><a class="dugme dugme-sade dugme-kucuk" href="#/is/${i.id}">Aç</a></td>
      </tr>`;
    }).join('')}</tbody></table></div>`;
}

// ---------- YENİ İŞ ----------
async function gorunumYeniIs(sorgu) {
  const [musteriVeri, soforler, ayar] = await Promise.all([api('/api/musteriler'), soforleriAl(), api('/api/ayarlar')]);
  S.fiyatlar = ayar.fiyatlar;
  const onSecili = Number(sorgu.get('musteri') || 0);

  const musteriSecenek = musteriVeri.musteriler.map((m) =>
    `<option value="${m.id}" ${m.id === onSecili ? 'selected' : ''}>${esc(m.ad)}${m.telefon ? ' · ' + esc(m.telefon) : ''}${m.bakiye > 0 ? ' · ' + tl(m.bakiye) + ' borç' : ''}</option>`).join('');

  kabuk('isler', `
    <form id="is-form">
      <section class="kart">
        <h2>Müşteri</h2>
        <div class="satir">
          <label class="alan buyuk">Müşteri
            <select name="musteri_id" id="musteri-sec" required>
              <option value="">Seçin…</option>
              ${musteriSecenek}
              <option value="__yeni__">+ Yeni müşteri ekle</option>
            </select>
          </label>
        </div>
        <div id="yeni-musteri-alan" class="satir gizli">
          <label class="alan">Ad Soyad<input name="m_ad" maxlength="80" autocomplete="off"></label>
          <label class="alan">Telefon<input name="m_telefon" maxlength="30" inputmode="tel"></label>
          <label class="alan buyuk">Adres<input name="m_adres" maxlength="300"></label>
        </div>
      </section>

      <section class="kart">
        <h2>Halılar</h2>
        <div id="hali-satirlari"></div>
        <div style="margin-top:10px"><button type="button" class="dugme dugme-sade" data-eylem="satir-ekle">+ Halı ekle</button></div>
        <div class="toplam-satir">Toplam<strong id="is-toplam">0,00 ₺</strong></div>
      </section>

      <section class="kart">
        <h2>Alım ve ödeme</h2>
        <div class="satir">
          <label class="alan">Ödeme şekli
            <select name="odeme_turu">
              <option value="teslimde">Teslimde ödeyecek</option>
              <option value="alimda">Alımda ödeyecek</option>
              <option value="ay_sonu">Ay başında ödeyecek</option>
            </select>
          </label>
          <label class="alan">Alım tarihi (araç gidecek)<input type="date" name="alim_tarihi" value="${bugunIso()}"></label>
          <label class="alan">Alımı yapacak şoför<select name="sofor_id">${soforSecenekleri(soforler, null, 'Sonra atanacak')}</select></label>
        </div>
        <div class="satir">
          <label class="alan buyuk">Not<input name="notlar" maxlength="500" placeholder="Örn. üst kattaki yatak odası, kapıda zil çalışmıyor"></label>
        </div>
      </section>

      <div class="form-alt">
        <button class="dugme dugme-vurgu dugme-buyuk" type="submit">İşi kaydet ve fiş oluştur</button>
      </div>
    </form>
  `, 'Yeni iş', `<a class="dugme dugme-sade" href="#/isler">İşler listesine dön</a>`);

  const satirKap = document.getElementById('hali-satirlari');
  const satirEkle = () => {
    const d = document.createElement('div');
    d.className = 'hali-satir';
    d.innerHTML = `
      <label class="alan">Cins
        <select name="cins">${Object.entries(CINS_ETIKET).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
      </label>
      <label class="alan kucuk">En (cm)<input name="en_cm" type="number" min="10" max="2000" step="1" required inputmode="numeric"></label>
      <label class="alan kucuk">Boy (cm)<input name="boy_cm" type="number" min="10" max="2000" step="1" required inputmode="numeric"></label>
      <label class="alan">Not<input name="notlar" maxlength="200" placeholder="varsa"></label>
      <div class="hali-hesap">Ölçü gir…</div>
      <button type="button" class="dugme dugme-sade dugme-kucuk" data-eylem="satir-sil" title="Bu halıyı çıkar">Sil</button>`;
    satirKap.appendChild(d);
    hesapla();
  };

  const hesapla = () => {
    let toplam = 0;
    for (const satir of satirKap.querySelectorAll('.hali-satir')) {
      const cins = satir.querySelector('[name=cins]').value;
      const en = Number(satir.querySelector('[name=en_cm]').value);
      const boy = Number(satir.querySelector('[name=boy_cm]').value);
      const kutu = satir.querySelector('.hali-hesap');
      const fiyat = Number(S.fiyatlar[cins] || 0);
      if (en > 0 && boy > 0) {
        const m2 = m2Hesap(en, boy);
        const tutar = tutarHesap(m2, fiyat);
        toplam += tutar;
        kutu.textContent = `${sayiBicim.format(m2)} m² × ${tl(fiyat)} = ${tl(tutar)}`;
      } else {
        kutu.textContent = `${CINS_ETIKET[cins]} · ${tl(fiyat)}/m²`;
      }
    }
    document.getElementById('is-toplam').textContent = tl(toplam);
  };

  satirEkle();
  hesapla();

  E.girdi = (el) => {
    if (el.closest('#hali-satirlari')) hesapla();
  };
  E.degis = (el) => {
    if (el.id === 'musteri-sec') {
      document.getElementById('yeni-musteri-alan').classList.toggle('gizli', el.value !== '__yeni__');
    } else if (el.closest('#hali-satirlari')) {
      hesapla();
    }
  };
  tiklayiBagla(async (eylem, el) => {
    if (eylem === 'satir-ekle') {
      satirEkle();
    } else if (eylem === 'satir-sil') {
      const satirlar = satirKap.querySelectorAll('.hali-satir');
      if (satirlar.length <= 1) { bildir('En az bir halı satırı kalmalı.', 'hata'); return; }
      el.closest('.hali-satir').remove();
      hesapla();
    }
  });

  E.gonder = async (form) => {
    if (form.id !== 'is-form') return;
    const fd = new FormData(form);
    const secim = String(fd.get('musteri_id') || '');
    const halilar = [...satirKap.querySelectorAll('.hali-satir')].map((s) => ({
      cins: s.querySelector('[name=cins]').value,
      en_cm: s.querySelector('[name=en_cm]').value,
      boy_cm: s.querySelector('[name=boy_cm]').value,
      notlar: s.querySelector('[name=notlar]').value,
    }));

    await dene(async () => {
      let musteriId;
      if (secim === '__yeni__') {
        const ad = String(fd.get('m_ad') || '').trim();
        if (ad.length < 2) throw new Error('Yeni müşterinin adını yazın.');
        const yeni = await api('/api/musteriler', {
          yontem: 'POST',
          govde: { ad, telefon: fd.get('m_telefon'), adres: fd.get('m_adres') },
        });
        musteriId = yeni.musteri.id;
        soforOnbellek = null;
      } else if (secim) {
        musteriId = Number(secim);
      } else {
        throw new Error('Müşteri seçin ya da yeni müşteri ekleyin.');
      }
      const sonuc = await api('/api/isler', {
        yontem: 'POST',
        govde: {
          musteri_id: musteriId,
          odeme_turu: fd.get('odeme_turu'),
          alim_tarihi: fd.get('alim_tarihi'),
          sofor_id: fd.get('sofor_id') || null,
          notlar: fd.get('notlar'),
          halilar,
        },
      });
      bildir(`İş kaydedildi. Fiş no: ${sonuc.fis_no}`);
      location.hash = `#/is/${sonuc.id}`;
    });
  };
}

// ---------- İŞ DETAYI ----------
async function gorunumIs(id) {
  const [d, soforler] = await Promise.all([api(`/api/isler/${id}`), soforleriAl()]);
  const is = d.is;
  const beklemede = new Set(d.beklemedeki_teslim_halilari);
  const alimBekleyen = d.halilar.filter((h) => h.durum === 'alim_bekliyor');
  const bekleyenAlimVar = d.gorevler.some((g) => g.tur === 'alim' && g.durum === 'bekliyor');
  const teslimeUygun = d.halilar.filter((h) => h.durum === 'paketlendi' && !beklemede.has(h.id));
  const teslimEdilen = d.halilar.filter((h) => h.durum === 'teslim_edildi').length;

  const haliSatirlari = d.halilar.map((h, i) => {
    const sira = DURUM_SIRASI.indexOf(h.durum);
    const sonraki = sira < DURUM_SIRASI.length - 1 ? DURUM_SIRASI[sira + 1] : null;
    return `<tr>
      <td>${i + 1}</td>
      <td>${esc(h.cins_etiket)}${h.yeniden_yikama ? ' <span class="etiket-uyari">yeniden yıkama</span>' : ''}${h.notlar ? `<div class="kucuk-not">${esc(h.notlar)}</div>` : ''}</td>
      <td>${h.en_cm} × ${h.boy_cm} cm</td>
      <td class="sag">${m2Bicim(h.m2)}</td>
      <td class="sag">${tl(h.fiyat_m2)}</td>
      <td class="sag">${tl(h.tutar)}</td>
      <td>${rozet(h.durum)}${h.teslim_tarihi ? `<div class="kucuk-not">${tarihGoster(h.teslim_tarihi)}</div>` : ''}</td>
      <td>
        <div class="eh">
          ${sonraki ? `<button class="dugme dugme-birincil dugme-kucuk" data-eylem="hali-ilerlet" data-id="${h.id}" data-yeni="${sonraki}">→ ${DURUM_ETIKET[sonraki]}</button>` : ''}
          ${h.durum !== 'yikamada' ? `<button class="dugme dugme-sade dugme-kucuk" data-eylem="yeniden-yika" data-id="${h.id}" title="Leke çıkmadıysa ücretsiz yeniden yıkama">Yeniden yıka</button>` : ''}
        </div>
      </td>
    </tr>`;
  }).join('');

  const gorevHtml = d.gorevler.length
    ? `<ul class="liste-yalin">${d.gorevler.map((g) => `
        <li>
          <span class="rozet-tur ${g.tur}">${g.tur_etiket}</span>
          <span class="uzat">${tarihGoster(g.tarih)} · ${esc(g.sofor_ad || 'şoför atanmadı')} · ${g.halilar.length} halı
            ${g.durum === 'tamam' ? ` · <span class="kucuk-not" style="display:inline">tamamlandı ${zamanGoster(g.tamam_tarihi)}</span>` : ''}</span>
          ${g.durum === 'bekliyor' ? `
            <button class="dugme dugme-birincil dugme-kucuk" data-eylem="gorev-tamam" data-id="${g.id}">Tamamla</button>
            <button class="dugme dugme-sade dugme-kucuk" data-eylem="gorev-iptal" data-id="${g.id}">İptal</button>` : ''}
          ${g.durum === 'iptal' ? '<span class="rozet rozet-iptal">İptal</span>' : ''}
          ${g.durum === 'tamam' ? '<span class="rozet rozet-teslim_edildi">Tamam</span>' : ''}
        </li>`).join('')}</ul>`
    : '<p class="ipucu">Bu iş için henüz görev yok.</p>';

  const teslimGorevBlogu = teslimeUygun.length
    ? `<form id="teslim-gorev-form" class="kart">
        <h2>Teslim görevi oluştur</h2>
        <p class="ipucu">Araç gidip bu halıları teslim etsin. Hazır olan bir kısmını seçip kalanını sonra gönderebilirsiniz (kısmi teslim).</p>
        <div class="secim-listesi">
          ${teslimeUygun.map((h) => `<label class="secim"><input type="checkbox" name="hali" value="${h.id}"> ${esc(h.cins_etiket)} · ${h.en_cm}×${h.boy_cm} cm · ${m2Bicim(h.m2)} ${rozet(h.durum)}</label>`).join('')}
        </div>
        <div class="satir" style="margin-top:10px">
          <label class="alan">Teslim tarihi<input type="date" name="tarih" value="${bugunIso()}" required></label>
          <label class="alan">Şoför<select name="sofor_id">${soforSecenekleri(soforler)}</select></label>
          <button class="dugme dugme-vurgu" type="submit">Teslim görevi oluştur</button>
        </div>
      </form>`
    : `<div class="kart"><h2>Teslim görevi</h2><p class="ipucu">${d.halilar.every((h) => h.durum === 'teslim_edildi') ? 'Tüm halılar teslim edildi.' : 'Teslime uygun halı yok. Halıları önce "Paketlendi" aşamasına getirin (ya da bekleyen teslim görevini tamamlayın).'}</p></div>`;

  const alimGorevBlogu = (alimBekleyen.length && !bekleyenAlimVar)
    ? `<form id="alim-gorev-form" class="kart">
        <h2>Alım görevi oluştur</h2>
        <p class="ipucu">${alimBekleyen.length} halı alım bekliyor.</p>
        <div class="satir">
          <label class="alan">Alım tarihi<input type="date" name="tarih" value="${bugunIso()}" required></label>
          <label class="alan">Şoför<select name="sofor_id">${soforSecenekleri(soforler)}</select></label>
          <button class="dugme dugme-vurgu" type="submit">Alım görevi oluştur</button>
        </div>
      </form>`
    : '';

  const tahsilatHtml = d.tahsilatlar.length
    ? `<ul class="liste-yalin">${d.tahsilatlar.map((t) => `
        <li><span class="uzat">${tarihGoster(t.tarih)} · ${YONTEM_ETIKET[t.yontem] || t.yontem}${t.sofor_ad ? ' · ' + esc(t.sofor_ad) : ''}${t.aciklama ? ' · ' + esc(t.aciklama) : ''}</span><strong>${tl(t.tutar)}</strong></li>`).join('')}</ul>`
    : '<p class="ipucu">Bu iş için tahsilat kaydı yok.</p>';

  const tazminatHtml = d.tazminatlar.length
    ? `<ul class="liste-yalin">${d.tazminatlar.map((z) => `
        <li><span class="uzat">${tarihGoster(z.tarih)} · ${z.odeme_sekli === 'nakit' ? 'Nakit ödendi' : 'Borçtan düşüldü'}${z.aciklama ? ' · ' + esc(z.aciklama) : ''}</span><strong>${tl(z.tutar)}</strong></li>`).join('')}</ul>`
    : '<p class="ipucu">Hasar kaydı yok.</p>';

  kabuk('isler', `
    <div class="kart">
      <div class="kart-bas">
        <h2>Fiş <span class="fis-buyuk">${esc(is.fis_no)}</span></h2>
        <div class="eylemler">
          <button class="dugme dugme-sade dugme-kucuk" data-eylem="fis-yazdir">Fişi yazdır</button>
          <a class="dugme dugme-sade dugme-kucuk" href="#/musteri/${is.musteri_id}">Müşteri kartı</a>
        </div>
      </div>
      <dl class="bilgi-izgara">
        <div><dt>Müşteri</dt><dd><a href="#/musteri/${is.musteri_id}">${esc(is.musteri_ad)}</a></dd></div>
        <div><dt>Telefon</dt><dd>${is.musteri_telefon ? `<a href="tel:${esc(is.musteri_telefon)}">${esc(is.musteri_telefon)}</a>` : '—'}</dd></div>
        <div><dt>Adres</dt><dd>${esc(is.musteri_adres || '—')}</dd></div>
        <div><dt>Ödeme</dt><dd>${esc(is.odeme_etiket)}</dd></div>
        <div><dt>Kayıt</dt><dd>${zamanGoster(is.olusturma)}</dd></div>
        <div><dt>Alım tarihi</dt><dd>${is.alim_tarihi ? tarihGoster(is.alim_tarihi) : '—'}</dd></div>
        <div><dt>İş tutarı</dt><dd><strong>${tl(d.tutar_toplam)}</strong></dd></div>
        <div><dt>Müşteri bakiyesi</dt><dd>${bakiyeYazi(d.musteri_bakiye)}</dd></div>
        ${is.notlar ? `<div><dt>Not</dt><dd>${esc(is.notlar)}</dd></div>` : ''}
      </dl>
      <div class="kutlu" style="margin-top:10px">${teslimEdilen} / ${d.halilar.length} halı teslim edildi.</div>
    </div>

    <div class="kart">
      <h2>Halılar</h2>
      <div class="tablo-kap"><table class="tablo">
        <thead><tr><th>#</th><th>Cins</th><th>Ölçü</th><th class="sag">m²</th><th class="sag">Fiyat/m²</th><th class="sag">Tutar</th><th>Durum</th><th></th></tr></thead>
        <tbody>${haliSatirlari}</tbody>
      </table></div>
    </div>

    ${alimGorevBlogu}
    ${teslimGorevBlogu}

    <div class="kart">
      <h2>Görevler</h2>
      ${gorevHtml}
    </div>

    <div class="ikili">
      <div class="kart">
        <h2>Tahsilat</h2>
        <form id="is-tahsilat-form" class="satir">
          <label class="alan kucuk">Tutar (₺)<input name="tutar" type="number" step="0.01" min="0.01" required></label>
          <label class="alan">Yöntem<select name="yontem"><option value="nakit">Nakit</option><option value="kart">Kart</option><option value="havale">Havale/EFT</option></select></label>
          <label class="alan">Açıklama<input name="aciklama" maxlength="300"></label>
          <button class="dugme dugme-birincil" type="submit">Tahsilat kaydet</button>
        </form>
        <div style="margin-top:10px">${tahsilatHtml}</div>
      </div>
      <div class="kart">
        <h2>Tazminat (hasar)</h2>
        <form id="is-tazminat-form" class="satir">
          <label class="alan kucuk">Tutar (₺)<input name="tutar" type="number" step="0.01" min="0.01" required></label>
          <label class="alan">Ödeme şekli
            <select name="odeme_sekli">
              <option value="borcdan">Borçtan düş</option>
              <option value="nakit">Nakit öde</option>
            </select>
          </label>
          <label class="alan">Açıklama<input name="aciklama" maxlength="300" placeholder="Örn. kenarında yırtık"></label>
          <button class="dugme dugme-birincil" type="submit">Tazminat kaydet</button>
        </form>
        <div style="margin-top:10px">${tazminatHtml}</div>
      </div>
    </div>
  `, `İş · ${is.fis_no}`, `<a class="dugme dugme-sade" href="#/isler">İşler listesine dön</a>`);

  const yenile = async () => { await gorunumIs(id); };

  tiklayiBagla(async (eylem, el) => {
    if (eylem === 'hali-ilerlet') {
      await dene(async () => {
        await api(`/api/halilar/${el.dataset.id}/durum`, { yontem: 'POST', govde: { durum: el.dataset.yeni } });
        bildir(`Halı "${DURUM_ETIKET[el.dataset.yeni]}" aşamasına geçti.`);
        await yenile();
      });
    } else if (eylem === 'yeniden-yika') {
      await dene(async () => {
        await api(`/api/halilar/${el.dataset.id}/yeniden-yika`, { yontem: 'POST' });
        bildir('Ücretsiz yeniden yıkama başlatıldı; tutar değişmedi.');
        await yenile();
      });
    } else if (eylem === 'gorev-tamam') {
      await dene(async () => {
        await api(`/api/gorevler/${el.dataset.id}/tamam`, { yontem: 'POST' });
        bildir('Görev tamamlandı.');
        await yenile();
      });
    } else if (eylem === 'gorev-iptal') {
      await dene(async () => {
        await api(`/api/gorevler/${el.dataset.id}/iptal`, { yontem: 'POST' });
        bildir('Görev iptal edildi.');
        await yenile();
      });
    } else if (eylem === 'fis-yazdir') {
      fisYazdir(d);
    }
  });

  E.gonder = async (form) => {
    if (form.id === 'teslim-gorev-form') {
      const fd = new FormData(form);
      const haliIds = [...form.querySelectorAll('input[name=hali]:checked')].map((x) => Number(x.value));
      if (!haliIds.length) { bildir('Teslim edilecek halıları işaretleyin.', 'hata'); return; }
      await dene(async () => {
        await api('/api/gorevler', {
          yontem: 'POST',
          govde: { tur: 'teslim', is_id: Number(id), tarih: fd.get('tarih'), sofor_id: fd.get('sofor_id') || null, hali_ids: haliIds },
        });
        bildir('Teslim görevi oluşturuldu.');
        await yenile();
      });
    } else if (form.id === 'alim-gorev-form') {
      const fd = new FormData(form);
      await dene(async () => {
        await api('/api/gorevler', {
          yontem: 'POST',
          govde: { tur: 'alim', is_id: Number(id), tarih: fd.get('tarih'), sofor_id: fd.get('sofor_id') || null },
        });
        bildir('Alım görevi oluşturuldu.');
        await yenile();
      });
    } else if (form.id === 'is-tahsilat-form') {
      const fd = new FormData(form);
      await dene(async () => {
        await api('/api/tahsilatlar', {
          yontem: 'POST',
          govde: { musteri_id: is.musteri_id, is_id: Number(id), tutar: fd.get('tutar'), yontem: fd.get('yontem'), aciklama: fd.get('aciklama') },
        });
        bildir('Tahsilat kaydedildi.');
        await yenile();
      });
    } else if (form.id === 'is-tazminat-form') {
      const fd = new FormData(form);
      await dene(async () => {
        await api('/api/tazminatlar', {
          yontem: 'POST',
          govde: { musteri_id: is.musteri_id, is_id: Number(id), tutar: fd.get('tutar'), odeme_sekli: fd.get('odeme_sekli'), aciklama: fd.get('aciklama') },
        });
        bildir('Tazminat kaydedildi.');
        await yenile();
      });
    }
  };
}

function fisYazdir(d) {
  const w = window.open('', '_blank', 'width=460,height=680');
  if (!w) { bildir('Tarayıcı yeni pencereyi engelledi; adres çubuğundaki engeli kaldırın.', 'hata'); return; }
  const satirlar = d.halilar.map((h, i) =>
    `<tr><td>${i + 1}. ${esc(h.cins_etiket)}</td><td>${h.en_cm}×${h.boy_cm} cm</td><td>${m2Bicim(h.m2)}</td><td>${tl(h.tutar)}</td></tr>`).join('');
  const baglanti = encodeURIComponent(d.is.fis_no);
  w.document.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Fiş ${esc(d.is.fis_no)}</title>
    <style>
      body{font-family:Georgia,'Times New Roman',serif;padding:18px;color:#24302c;max-width:380px;margin:0 auto;line-height:1.4}
      h1{font-size:21px;margin:0 0 2px}
      .alt{color:#69756e;font-size:13px;margin-bottom:10px}
      .fisno{font-size:25px;letter-spacing:2px;font-weight:700;margin:10px 0;padding:9px 0;border-top:2px solid #24302c;border-bottom:2px solid #24302c;text-align:center}
      .bilgi{font-size:13px;margin-bottom:6px}
      table{width:100%;border-collapse:collapse;font-size:12px;margin-top:8px}
      td,th{padding:4px 2px;border-bottom:1px solid #d8d2c4;text-align:left}
      td:last-child,th:last-child{text-align:right}
      .toplam{font-size:16px;font-weight:700;margin-top:8px;text-align:right}
      .takip{margin-top:14px;font-size:12px;color:#555;border-top:1px dashed #999;padding-top:8px}
      .takip a{color:#14524a;font-weight:700;text-decoration:none}
    </style></head><body>
      <h1>${esc(S.dukkan.ad)}</h1>
      <div class="alt">Halı teslim fişi</div>
      <div class="bilgi">Müşteri: ${esc(d.is.musteri_ad)}</div>
      <div class="bilgi">Tarih: ${tarihGoster(d.is.olusturma)}</div>
      <div class="fisno">${esc(d.is.fis_no)}</div>
      <table><thead><tr><th>Halı</th><th>Ölçü</th><th>m²</th><th>Tutar</th></tr></thead><tbody>${satirlar}</tbody></table>
      <div class="toplam">Toplam: ${tl(d.tutar_toplam)}</div>
      <div class="takip">Halınızın durumunu <a href="${location.origin}/takip?fis=${baglanti}">${location.origin}/takip</a> adresinden bu fiş numarasıyla görebilirsiniz.</div>
      <script>window.onload = () => window.print();<\/script>
    </body></html>`);
  w.document.close();
}

// ---------- MÜŞTERİLER ----------
let musteriAra = '';
let musteriAramaZaman = null;

async function gorunumMusteriler() {
  kabuk('musteriler', `
    <div class="arac-cubugu">
      <input id="musteri-ara" class="girdi" type="search" placeholder="Ad veya telefon ara…" value="${esc(musteriAra)}">
    </div>
    <div id="musteri-tablo" class="kart" style="padding:6px 14px"></div>
    <details class="kart katlanir">
      <summary>Yeni müşteri ekle</summary>
      <form id="yeni-musteri-form" class="satir">
        <label class="alan">Ad Soyad<input name="ad" required minlength="2" maxlength="80"></label>
        <label class="alan">Telefon<input name="telefon" maxlength="30" inputmode="tel"></label>
        <label class="alan buyuk">Adres<input name="adres" maxlength="300"></label>
        <label class="alan">Not<input name="notlar" maxlength="500"></label>
        <button class="dugme dugme-birincil" type="submit">Kaydet</button>
      </form>
    </details>`, 'Müşteriler');

  await musteriTablosunuYenile();

  tiklayiBagla(null);
  E.girdi = (el) => {
    if (el.id !== 'musteri-ara') return;
    clearTimeout(musteriAramaZaman);
    musteriAramaZaman = setTimeout(async () => {
      musteriAra = el.value.trim();
      await musteriTablosunuYenile();
    }, 250);
  };
  E.gonder = async (form) => {
    if (form.id !== 'yeni-musteri-form') return;
    const fd = new FormData(form);
    await dene(async () => {
      await api('/api/musteriler', {
        yontem: 'POST',
        govde: { ad: fd.get('ad'), telefon: fd.get('telefon'), adres: fd.get('adres'), notlar: fd.get('notlar') },
      });
      bildir('Müşteri eklendi.');
      form.reset();
      await musteriTablosunuYenile();
    });
  };
}

async function musteriTablosunuYenile() {
  const kap = document.getElementById('musteri-tablo');
  if (!kap) return;
  const veri = await api(`/api/musteriler?ara=${encodeURIComponent(musteriAra)}`);
  if (!veri.musteriler.length) {
    kap.innerHTML = `<div class="bos-durum"><strong>Müşteri yok.</strong>${musteriAra ? 'Aramaya uyan müşteri bulunamadı.' : 'Aşağıdaki "Yeni müşteri ekle" formuyla ilk müşterini kaydet.'}</div>`;
    return;
  }
  kap.innerHTML = `<div class="tablo-kap"><table class="tablo">
    <thead><tr><th>Ad Soyad</th><th>Telefon</th><th>Açık halı</th><th class="sag">Bakiye</th><th></th></tr></thead>
    <tbody>${veri.musteriler.map((m) => `
      <tr>
        <td><a class="baglanti" href="#/musteri/${m.id}">${esc(m.ad)}</a></td>
        <td>${m.telefon ? `<a href="tel:${esc(m.telefon)}">${esc(m.telefon)}</a>` : '—'}</td>
        <td>${m.acik_hali}</td>
        <td class="sag">${bakiyeYazi(m.bakiye)}</td>
        <td class="sag"><a class="dugme dugme-sade dugme-kucuk" href="#/musteri/${m.id}">Kartı aç</a></td>
      </tr>`).join('')}</tbody></table></div>`;
}

// ---------- MÜŞTERİ DETAYI ----------
async function gorunumMusteri(id) {
  const d = await api(`/api/musteriler/${id}`);
  const m = d.musteri;

  const islerHtml = d.isler.length
    ? `<div class="tablo-kap"><table class="tablo">
        <thead><tr><th>Fiş no</th><th>Kayıt</th><th>Halı</th><th class="sag">Tutar</th><th>Durum</th></tr></thead>
        <tbody>${d.isler.map((i) => `
          <tr>
            <td><a class="baglanti" href="#/is/${i.id}">${esc(i.fis_no)}</a></td>
            <td>${tarihGoster(i.olusturma)}</td>
            <td>${i.hali_sayisi} halı · ${i.teslim_sayisi} teslim</td>
            <td class="sag">${tl(i.tutar)}</td>
            <td>${i.teslim_sayisi >= i.hali_sayisi ? '<span class="rozet rozet-teslim_edildi">Teslim edildi</span>' : '<span class="rozet rozet-yikamada">Süreçte</span>'}</td>
          </tr>`).join('')}</tbody></table></div>`
    : '<p class="ipucu">Bu müşterinin henüz iş kaydı yok.</p>';

  const tahsilatHtml = d.tahsilatlar.length
    ? `<ul class="liste-yalin">${d.tahsilatlar.map((t) => `
        <li><span class="uzat">${tarihGoster(t.tarih)} · ${YONTEM_ETIKET[t.yontem] || t.yontem}${t.fis_no ? ' · ' + esc(t.fis_no) : ''}${t.sofor_ad ? ' · ' + esc(t.sofor_ad) : ''}${t.aciklama ? ' · ' + esc(t.aciklama) : ''}</span><strong>${tl(t.tutar)}</strong></li>`).join('')}</ul>`
    : '<p class="ipucu">Tahsilat kaydı yok.</p>';

  const tazminatHtml = d.tazminatlar.length
    ? `<ul class="liste-yalin">${d.tazminatlar.map((z) => `
        <li><span class="uzat">${tarihGoster(z.tarih)} · ${z.odeme_sekli === 'nakit' ? 'Nakit ödendi' : 'Borçtan düşüldü'}${z.aciklama ? ' · ' + esc(z.aciklama) : ''}</span><strong>${tl(z.tutar)}</strong></li>`).join('')}</ul>`
    : '<p class="ipucu">Hasar kaydı yok.</p>';

  kabuk('musteriler', `
    <div class="istatistikler">
      <div class="stat ${d.bakiye > 0 ? 'vurgulu' : ''}">
        <div class="etiket">Bakiye</div>
        <div class="deger">${tl(Math.abs(d.bakiye))}</div>
        <div class="aciklama">${Math.abs(d.bakiye) < 0.005 ? 'borcu yok' : d.bakiye > 0 ? 'ödenmesi gereken borç' : 'fazla ödeme (alacaklı)'}</div>
      </div>
      <div class="stat"><div class="etiket">İş sayısı</div><div class="deger">${d.isler.length}</div><div class="aciklama">toplam fiş</div></div>
      <div class="stat"><div class="etiket">Telefon</div><div class="deger" style="font-size:1.15rem">${m.telefon ? `<a href="tel:${esc(m.telefon)}" style="text-decoration:none">${esc(m.telefon)}</a>` : '—'}</div><div class="aciklama">${esc(m.adres || 'adres girilmemiş')}</div></div>
    </div>

    <div class="ikili">
      <div class="kart">
        <div class="kart-bas"><h2>${esc(m.ad)}</h2><a class="dugme dugme-vurgu dugme-kucuk" href="#/yeni-is?musteri=${m.id}">Yeni iş aç</a></div>
        <details class="katlanir katlanir-kucuk">
          <summary>Bilgileri düzenle</summary>
          <form id="musteri-duzenle-form" class="satir">
            <label class="alan">Ad Soyad<input name="ad" required minlength="2" maxlength="80" value="${esc(m.ad)}"></label>
            <label class="alan">Telefon<input name="telefon" maxlength="30" value="${esc(m.telefon)}"></label>
            <label class="alan buyuk">Adres<input name="adres" maxlength="300" value="${esc(m.adres)}"></label>
            <label class="alan">Not<input name="notlar" maxlength="500" value="${esc(m.notlar)}"></label>
            <button class="dugme dugme-birincil dugme-kucuk" type="submit">Kaydet</button>
          </form>
        </details>
        ${m.notlar ? `<p class="ipucu" style="margin-top:6px">Not: ${esc(m.notlar)}</p>` : ''}
      </div>
      <div class="kart">
        <h2>Tahsilat ekle</h2>
        <form id="musteri-tahsilat-form" class="satir">
          <label class="alan kucuk">Tutar (₺)<input name="tutar" type="number" step="0.01" min="0.01" value="${d.bakiye > 0 ? d.bakiye : ''}" required></label>
          <label class="alan">Yöntem<select name="yontem"><option value="nakit">Nakit</option><option value="kart">Kart</option><option value="havale">Havale/EFT</option></select></label>
          <label class="alan">Açıklama<input name="aciklama" maxlength="300"></label>
          <button class="dugme dugme-birincil" type="submit">Kaydet</button>
        </form>
        <h2 style="margin-top:16px">Tazminat ekle (hasar)</h2>
        <form id="musteri-tazminat-form" class="satir">
          <label class="alan kucuk">Tutar (₺)<input name="tutar" type="number" step="0.01" min="0.01" required></label>
          <label class="alan">Ödeme şekli<select name="odeme_sekli"><option value="borcdan">Borçtan düş</option><option value="nakit">Nakit öde</option></select></label>
          <label class="alan">Açıklama<input name="aciklama" maxlength="300" placeholder="Örn. halıda yanık"></label>
          <button class="dugme dugme-birincil" type="submit">Kaydet</button>
        </form>
      </div>
    </div>

    <div class="kart">
      <h2>İşler</h2>
      ${islerHtml}
    </div>
    <div class="ikili">
      <div class="kart"><h2>Tahsilat geçmişi</h2>${tahsilatHtml}</div>
      <div class="kart"><h2>Tazminat geçmişi</h2>${tazminatHtml}</div>
    </div>
  `, m.ad, `<a class="dugme dugme-sade" href="#/musteriler">Müşteriler listesine dön</a>`);

  const yenile = async () => { await gorunumMusteri(id); };

  tiklayiBagla(null);
  E.gonder = async (form) => {
    if (form.id === 'musteri-duzenle-form') {
      const fd = new FormData(form);
      await dene(async () => {
        await api(`/api/musteriler/${id}`, {
          yontem: 'PUT',
          govde: { ad: fd.get('ad'), telefon: fd.get('telefon'), adres: fd.get('adres'), notlar: fd.get('notlar') },
        });
        bildir('Müşteri bilgileri güncellendi.');
        await yenile();
      });
    } else if (form.id === 'musteri-tahsilat-form') {
      const fd = new FormData(form);
      await dene(async () => {
        await api('/api/tahsilatlar', {
          yontem: 'POST',
          govde: { musteri_id: Number(id), tutar: fd.get('tutar'), yontem: fd.get('yontem'), aciklama: fd.get('aciklama') },
        });
        bildir('Tahsilat kaydedildi.');
        await yenile();
      });
    } else if (form.id === 'musteri-tazminat-form') {
      const fd = new FormData(form);
      await dene(async () => {
        await api('/api/tazminatlar', {
          yontem: 'POST',
          govde: { musteri_id: Number(id), tutar: fd.get('tutar'), odeme_sekli: fd.get('odeme_sekli'), aciklama: fd.get('aciklama') },
        });
        bildir('Tazminat kaydedildi.');
        await yenile();
      });
    }
  };
}

// ---------- GÖREVLER (patron) ----------
let gorevTarih = '';
let gorevHepsi = false;

async function gorunumGorevler() {
  const tarih = gorevTarih || bugunIso();
  const [veri, soforler] = await Promise.all([
    api(`/api/gorevler?${gorevHepsi ? 'hepsi=1' : 'tarih=' + tarih}`),
    soforleriAl(),
  ]);
  let gorevler = veri.gorevler;
  if (gorevHepsi) gorevler = gorevler.filter((g) => g.durum === 'bekliyor');

  const kartlar = gorevler.length
    ? gorevler.map((g) => gorevKarti(g, soforler)).join('')
    : `<div class="bos-durum kart"><strong>${gorevHepsi ? 'Bekleyen görev yok.' : 'Bu tarihte görev yok.'}</strong>Görevler iş kaydından (alım) ya da iş detayındaki "Teslim görevi oluştur" ile açılır.</div>`;

  kabuk('gorevler', `
    <div class="arac-cubugu">
      <label class="alan-kucuk">Tarih <input type="date" id="gorev-tarih" value="${tarih}" ${gorevHepsi ? 'disabled' : ''}></label>
      <label class="alan-kucuk"><input type="checkbox" id="gorev-hepsi" ${gorevHepsi ? 'checked' : ''}> Tüm bekleyenler</label>
      <span class="ipucu">${gorevler.length} görev</span>
    </div>
    <div class="gorev-listesi">${kartlar}</div>`, 'Görevler');

  const yenile = async () => { await gorunumGorevler(); };

  E.degis = async (el) => {
    if (el.id === 'gorev-tarih') { gorevTarih = el.value; await yenile(); }
    else if (el.id === 'gorev-hepsi') { gorevHepsi = el.checked; await yenile(); }
    else if (el.dataset.eylem === 'sofor-ata') {
      await dene(async () => {
        await api(`/api/gorevler/${el.dataset.id}`, { yontem: 'PUT', govde: { sofor_id: el.value || null } });
        bildir('Şoför güncellendi.');
        await yenile();
      });
    } else if (el.dataset.eylem === 'tarih-degistir') {
      await dene(async () => {
        await api(`/api/gorevler/${el.dataset.id}`, { yontem: 'PUT', govde: { tarih: el.value } });
        bildir('Görev tarihi güncellendi.');
        await yenile();
      });
    }
  };

  tiklayiBagla(async (eylem, el) => {
    if (eylem === 'gorev-tamam') {
      await dene(async () => {
        await api(`/api/gorevler/${el.dataset.id}/tamam`, { yontem: 'POST' });
        bildir('Görev tamamlandı.');
        await yenile();
      });
    } else if (eylem === 'gorev-iptal') {
      await dene(async () => {
        await api(`/api/gorevler/${el.dataset.id}/iptal`, { yontem: 'POST' });
        bildir('Görev iptal edildi.');
        await yenile();
      });
    }
  });
}

function gorevKarti(g, soforler) {
  return `<article class="gorev-kart ${g.durum}">
    <div class="gorev-ust">
      <span class="rozet-tur ${g.tur}">${g.tur_etiket}</span>
      <strong>${esc(g.musteri.ad)}</strong>
      <span class="fis">${esc(g.fis_no)}</span>
      ${g.durum === 'tamam' ? '<span class="rozet rozet-teslim_edildi">Tamamlandı</span>' : ''}
      ${g.durum === 'iptal' ? '<span class="rozet rozet-iptal">İptal</span>' : ''}
    </div>
    <div class="gorev-yer">${esc(g.musteri.adres || 'Adres girilmemiş')}</div>
    ${g.musteri.telefon ? `<div class="gorev-tel"><a href="tel:${esc(g.musteri.telefon)}">${esc(g.musteri.telefon)}</a></div>` : ''}
    <ul class="gorev-halilar">${g.halilar.map((h) => `<li>${esc(h.cins_etiket)} · ${h.en_cm}×${h.boy_cm} cm · ${m2Bicim(h.m2)}</li>`).join('')}</ul>
    <div class="gorev-para">${esc(ODEME_ETIKET[g.odeme_turu])} · İş tutarı ${tl(g.is_tutari)}${g.musteri_bakiye > 0 ? ` · <strong>Bakiye ${tl(g.musteri_bakiye)}</strong>` : ''}</div>
    <div class="gorev-eylem">
      ${g.durum === 'bekliyor' ? `
        <label class="alan-kucuk">Şoför
          <select data-eylem="sofor-ata" data-id="${g.id}">${soforSecenekleri(soforler, g.sofor_id)}</select>
        </label>
        <label class="alan-kucuk">Tarih <input type="date" data-eylem="tarih-degistir" data-id="${g.id}" value="${g.tarih}"></label>
        <button class="dugme dugme-birincil dugme-kucuk" data-eylem="gorev-tamam" data-id="${g.id}">Tamamlandı</button>
        <button class="dugme dugme-sade dugme-kucuk" data-eylem="gorev-iptal" data-id="${g.id}">İptal</button>` : ''}
      <a class="dugme dugme-sade dugme-kucuk" href="#/is/${g.is_id}">İşi aç</a>
    </div>
  </article>`;
}

// ---------- ŞOFÖR KASASI (patron) ----------
let kasaTarih = '';

async function gorunumKasa() {
  const tarih = kasaTarih || bugunIso();
  const d = await api(`/api/sofor-kasa?tarih=${tarih}`);

  const kartlar = d.soforler.length
    ? d.soforler.map((s) => `
      <article class="gorev-kart">
        <div class="gorev-ust">
          <strong>${esc(s.ad)}</strong>
          ${s.kalan > 0.005 ? `<span class="rozet rozet-paketlendi">${tl(s.kalan)} yanında</span>` : '<span class="rozet rozet-teslim_edildi">Kasa kapalı</span>'}
        </div>
        <dl class="bilgi-izgara" style="margin-top:8px">
          <div><dt>Nakit tahsilat</dt><dd>${tl(s.nakit_tahsilat)}</dd></div>
          <div><dt>Kart / Havale</dt><dd>${tl(s.diger_tahsilat)}</dd></div>
          <div><dt>Nakit tazminat</dt><dd>${tl(s.nakit_tazminat)}</dd></div>
          <div><dt>Kasaya teslim</dt><dd>${tl(s.teslim_edilen)}</dd></div>
          <div><dt>Şoförde kalan</dt><dd><strong>${tl(s.kalan)}</strong></dd></div>
        </dl>
        ${s.kayitlar.length
          ? `<ul class="liste-yalin">${s.kayitlar.map((k) => `<li><span class="uzat">${esc(k.musteri_ad)} · ${YONTEM_ETIKET[k.yontem]}${k.aciklama ? ' · ' + esc(k.aciklama) : ''}</span><strong>${tl(k.tutar)}</strong></li>`).join('')}</ul>`
          : '<p class="ipucu">Bu gün tahsilat kaydı yok.</p>'}
        ${s.kalan > 0.005 ? `
          <form class="satir kasa-teslim-form" data-sofor="${s.id}" style="margin-top:10px">
            <label class="alan kucuk">Teslim tutar (₺)<input name="tutar" type="number" step="0.01" min="0.01" value="${s.kalan}" required></label>
            <label class="alan">Açıklama<input name="aciklama" maxlength="200" placeholder="Örn. akşam kasası"></label>
            <button class="dugme dugme-birincil dugme-kucuk" type="submit">Kasaya teslim alındı</button>
          </form>` : ''}
      </article>`).join('')
    : '<div class="bos-durum kart"><strong>Şoför yok.</strong>Ayarlar bölümünden şoför hesabı ekleyin.</div>';

  kabuk('kasa', `
    <div class="arac-cubugu">
      <label class="alan-kucuk">Tarih <input type="date" id="kasa-tarih" value="${tarih}"></label>
    </div>
    <div class="gorev-listesi">${kartlar}</div>`, 'Şoför Kasası');

  const yenile = async () => { await gorunumKasa(); };

  E.degis = async (el) => {
    if (el.id === 'kasa-tarih') { kasaTarih = el.value; await yenile(); }
  };
  E.gonder = async (form) => {
    if (!form.classList.contains('kasa-teslim-form')) return;
    const fd = new FormData(form);
    await dene(async () => {
      await api('/api/kasa-teslim', {
        yontem: 'POST',
        govde: { sofor_id: Number(form.dataset.sofor), tutar: fd.get('tutar'), aciklama: fd.get('aciklama'), tarih },
      });
      bildir('Kasaya teslim alındı.');
      await yenile();
    });
  };
}

// ---------- AYLIK RAPOR ----------
let raporAy = '';

async function gorunumRapor() {
  const ay = raporAy || bugunIso().slice(0, 7);
  const r = await api(`/api/rapor?ay=${ay}`);
  const ayAdi = new Date(ay + '-01T00:00:00').toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' });

  kabuk('rapor', `
    <div class="arac-cubugu">
      <label class="alan-kucuk">Ay <input type="month" id="rapor-ay" value="${ay}"></label>
      <span class="ipucu">${esc(ayAdi)}</span>
    </div>

    <div class="istatistikler">
      <div class="stat">
        <div class="etiket">Yıkanan halı</div>
        <div class="deger">${tamSayi(r.yikama_sayisi)}</div>
        <div class="aciklama">${m2Bicim(r.yikanan_m2)} · yeniden yıkama ${tamSayi(r.yeniden_yikama)}</div>
      </div>
      <div class="stat">
        <div class="etiket">Teslim edilen</div>
        <div class="deger">${tamSayi(r.teslim_edilen_hali)}</div>
        <div class="aciklama">tahakkuk ${tl(r.teslim_edilen_tutar)}</div>
      </div>
      <div class="stat">
        <div class="etiket">Tahsil edilen</div>
        <div class="deger">${tl(r.tahsilat)}</div>
        <div class="aciklama">nakit ${tl(r.tahsilat_nakit)} · kart ${tl(r.tahsilat_kart)} · havale ${tl(r.tahsilat_havale)}</div>
      </div>
      <div class="stat vurgulu">
        <div class="etiket">Kazanç</div>
        <div class="deger">${tl(r.net_kazanc)}</div>
        <div class="aciklama">teslim edilen işler − tazminat (${tl(r.tazminat)})</div>
      </div>
      <div class="stat">
        <div class="etiket">Dışarıda alacak</div>
        <div class="deger">${tl(r.disarida_alacak)}</div>
        <div class="aciklama">${tamSayi(r.borclu_sayisi)} müşteri borçlu (bugün itibariyle)</div>
      </div>
      <div class="stat">
        <div class="etiket">Açılan iş</div>
        <div class="deger">${tamSayi(r.is_sayisi)}</div>
        <div class="aciklama">bu ay kaydedilen fiş</div>
      </div>
    </div>

    <div class="kart">
      <p class="ipucu">
        <strong>Yıkanan halı</strong>: bu ay yıkamaya alınan halılar (yeniden yıkama dahil). <strong>Tahakkuk</strong>: bu ay teslim edilen halıların tutarı.
        <strong>Tahsil edilen</strong>: bu ay kasaya giren para. <strong>Dışarıda alacak</strong>: şu an tüm müşterilerin toplam borcu.
      </p>
    </div>`, 'Aylık Rapor');

  E.degis = async (el) => {
    if (el.id === 'rapor-ay' && el.value) { raporAy = el.value; await gorunumRapor(); }
  };
}

// ---------- AYARLAR ----------
async function gorunumAyarlar() {
  const [ayar, kulVeri] = await Promise.all([api('/api/ayarlar'), api('/api/kullanicilar')]);
  const kullanicilar = kulVeri.kullanicilar;

  const kullaniciSatirlari = kullanicilar.map((k) => `
    <tr>
      <td><strong>${esc(k.ad)}</strong><div class="kucuk-not">${esc(k.kullanici_adi)}</div></td>
      <td>${k.rol === 'patron' ? 'Dükkân sahibi' : 'Şoför'}</td>
      <td>${k.aktif ? '<span class="rozet rozet-teslim_edildi">Aktif</span>' : '<span class="rozet rozet-iptal">Pasif</span>'}</td>
      <td>
        <details class="katlanir-kucuk">
          <summary>Şifre değiştir</summary>
          <form class="sifre-form satir" data-id="${k.id}">
            <label class="alan kucuk">Yeni şifre<input name="sifre" type="password" minlength="4" required autocomplete="new-password"></label>
            <button class="dugme dugme-birincil dugme-kucuk" type="submit">Kaydet</button>
          </form>
        </details>
      </td>
      <td class="sag">
        ${k.id === S.kullanici.id ? '' : `<button class="dugme dugme-sade dugme-kucuk" data-eylem="kullanici-durum" data-id="${k.id}" data-aktif="${k.aktif ? 0 : 1}">${k.aktif ? 'Pasifleştir' : 'Aktifleştir'}</button>`}
      </td>
    </tr>`).join('');

  kabuk('ayarlar', `
    <div class="ikili">
      <form id="fiyat-form" class="kart">
        <h2>Metrekare fiyatları (₺)</h2>
        <p class="ipucu">Değişiklik yalnızca bundan sonra kaydedilen halılara uygulanır; eski işlerin tutarı sabit kalır.</p>
        <div class="satir">
          ${Object.entries(CINS_ETIKET).map(([k, v]) =>
            `<label class="alan">${v}<input name="${k}" type="number" step="0.01" min="0" value="${Number(ayar.fiyatlar[k]).toFixed(2)}" required></label>`).join('')}
        </div>
        <div class="form-alt"><button class="dugme dugme-birincil" type="submit">Fiyatları kaydet</button></div>
      </form>

      <form id="dukkan-form" class="kart">
        <h2>Dükkân bilgileri</h2>
        <div class="satir">
          <label class="alan buyuk">Dükkân adı<input name="dukkan_adi" value="${esc(ayar.dukkan_adi)}" maxlength="60" required></label>
          <label class="alan">Telefon<input name="dukkan_telefon" value="${esc(ayar.dukkan_telefon)}" maxlength="30"></label>
        </div>
        <div class="satir">
          <label class="alan buyuk">Adres<input name="dukkan_adres" value="${esc(ayar.dukkan_adres)}" maxlength="300"></label>
        </div>
        <div class="form-alt"><button class="dugme dugme-birincil" type="submit">Bilgileri kaydet</button></div>
      </form>
    </div>

    <section class="kart">
      <h2>Kullanıcılar</h2>
      <div class="tablo-kap"><table class="tablo">
        <thead><tr><th>Ad</th><th>Rol</th><th>Durum</th><th>Şifre</th><th></th></tr></thead>
        <tbody>${kullaniciSatirlari}</tbody>
      </table></div>
    </section>

    <details class="kart katlanir">
      <summary>Yeni kullanıcı ekle (şoför)</summary>
      <form id="kullanici-ekle-form" class="satir">
        <label class="alan">Ad Soyad<input name="ad" required minlength="2" maxlength="60"></label>
        <label class="alan">Kullanıcı adı<input name="kullanici_adi" required pattern="[a-z0-9._]{3,30}" maxlength="30" placeholder="örn. mehmet"></label>
        <label class="alan">Şifre<input name="sifre" type="password" minlength="4" required autocomplete="new-password"></label>
        <label class="alan">Rol
          <select name="rol"><option value="sofor">Şoför</option><option value="patron">Dükkân sahibi (tam yetki)</option></select>
        </label>
        <button class="dugme dugme-birincil" type="submit">Kullanıcıyı ekle</button>
      </form>
    </details>
  `, 'Ayarlar');

  const yenile = async () => { soforOnbellek = null; await gorunumAyarlar(); };

  tiklayiBagla(async (eylem, el) => {
    if (eylem === 'kullanici-durum') {
      await dene(async () => {
        await api(`/api/kullanicilar/${el.dataset.id}`, { yontem: 'PUT', govde: { aktif: el.dataset.aktif === '1' } });
        bildir('Kullanıcı durumu güncellendi.');
        await yenile();
      });
    }
  });

  E.gonder = async (form) => {
    if (form.id === 'fiyat-form') {
      const fd = new FormData(form);
      const fiyatlar = {};
      for (const k of Object.keys(CINS_ETIKET)) fiyatlar[k] = fd.get(k);
      await dene(async () => {
        await api('/api/ayarlar', { yontem: 'PUT', govde: { fiyatlar } });
        S.fiyatlar = null;
        bildir('Fiyatlar kaydedildi. Eski işlerin tutarı değişmedi.');
        await yenile();
      });
    } else if (form.id === 'dukkan-form') {
      const fd = new FormData(form);
      await dene(async () => {
        const sonuc = await api('/api/ayarlar', {
          yontem: 'PUT',
          govde: { dukkan_adi: fd.get('dukkan_adi'), dukkan_telefon: fd.get('dukkan_telefon'), dukkan_adres: fd.get('dukkan_adres') },
        });
        S.dukkan.ad = sonuc.dukkan_adi;
        bildir('Dükkân bilgileri kaydedildi.');
        await yenile();
      });
    } else if (form.id === 'kullanici-ekle-form') {
      const fd = new FormData(form);
      await dene(async () => {
        await api('/api/kullanicilar', {
          yontem: 'POST',
          govde: { ad: fd.get('ad'), kullanici_adi: fd.get('kullanici_adi'), sifre: fd.get('sifre'), rol: fd.get('rol') },
        });
        bildir('Kullanıcı eklendi.');
        await yenile();
      });
    } else if (form.classList.contains('sifre-form')) {
      const fd = new FormData(form);
      await dene(async () => {
        await api(`/api/kullanicilar/${form.dataset.id}`, { yontem: 'PUT', govde: { sifre: fd.get('sifre') } });
        bildir('Şifre güncellendi.');
        form.reset();
      });
    }
  };
}

// ---------- ŞOFÖR: BUGÜN ----------
async function gorunumBugun() {
  const bugun = bugunIso();
  const veri = await api(`/api/gorevler?tarih=${bugun}`);
  const gorevler = veri.gorevler;
  const bekleyen = gorevler.filter((g) => g.durum === 'bekliyor').length;
  const tamam = gorevler.filter((g) => g.durum === 'tamam').length;

  const kartlar = gorevler.length
    ? gorevler.map(soforGorevKarti).join('')
    : `<div class="bos-durum kart"><strong>Bugün için görev yok.</strong>Patron yeni görev atadığında burada görünür; sayfayı yenileyebilirsin.</div>`;

  kabuk('bugun', `
    <p class="ipucu" style="margin-bottom:12px">${tarihGoster(bugun)} · ${bekleyen} bekleyen · ${tamam} tamamlanan</p>
    <div class="gorev-listesi">${kartlar}</div>`, 'Bugün');

  const yenile = async () => { await gorunumBugun(); };

  tiklayiBagla(async (eylem, el) => {
    if (eylem === 'gorev-tamam') {
      await dene(async () => {
        await api(`/api/gorevler/${el.dataset.id}/tamam`, { yontem: 'POST' });
        bildir('Görev tamamlandı.');
        await yenile();
      });
    }
  });

  E.gonder = async (form) => {
    if (!form.classList.contains('tahsilat-form')) return;
    const fd = new FormData(form);
    await dene(async () => {
      await api('/api/tahsilatlar', {
        yontem: 'POST',
        govde: {
          musteri_id: Number(form.dataset.musteri),
          is_id: Number(form.dataset.is),
          tutar: fd.get('tutar'),
          yontem: fd.get('yontem'),
          aciklama: fd.get('aciklama'),
        },
      });
      bildir('Tahsilat kaydedildi.');
      await yenile();
    });
  };
}

function soforGorevKarti(g) {
  return `<article class="gorev-kart ${g.durum}">
    <div class="gorev-ust">
      <span class="rozet-tur ${g.tur}">${g.tur_etiket}</span>
      <strong>${esc(g.musteri.ad)}</strong>
      <span class="fis">${esc(g.fis_no)}</span>
      ${g.durum === 'tamam' ? '<span class="rozet rozet-teslim_edildi">Tamamlandı</span>' : ''}
    </div>
    <div class="gorev-yer">${esc(g.musteri.adres || 'Adres girilmemiş')}</div>
    ${g.musteri.telefon ? `<div class="gorev-tel"><a href="tel:${esc(g.musteri.telefon)}">${esc(g.musteri.telefon)}</a></div>` : ''}
    <ul class="gorev-halilar">${g.halilar.map((h) => `<li>${esc(h.cins_etiket)} · ${h.en_cm}×${h.boy_cm} cm · ${m2Bicim(h.m2)}</li>`).join('')}</ul>
    <div class="gorev-para">${esc(ODEME_ETIKET[g.odeme_turu])} · İş tutarı ${tl(g.is_tutari)}${g.musteri_bakiye > 0 ? ` · <strong>Tahsil edilecek: ${tl(g.musteri_bakiye)}</strong>` : ''}</div>
    ${g.durum === 'bekliyor' ? `
      <div class="gorev-eylem">
        <button class="dugme dugme-vurgu" data-eylem="gorev-tamam" data-id="${g.id}">${g.tur === 'alim' ? 'Halıları aldım' : 'Teslim ettim'}</button>
      </div>
      <details class="katlanir-kucuk" style="margin-top:8px">
        <summary>Tahsilat yaz</summary>
        <form class="tahsilat-form satir" data-musteri="${g.musteri.id}" data-is="${g.is_id}">
          <label class="alan kucuk">Tutar (₺)<input name="tutar" type="number" step="0.01" min="0.01" value="${g.musteri_bakiye > 0 ? g.musteri_bakiye : ''}" required></label>
          <label class="alan">Yöntem<select name="yontem"><option value="nakit">Nakit</option><option value="kart">Kart</option><option value="havale">Havale/EFT</option></select></label>
          <label class="alan">Açıklama<input name="aciklama" maxlength="200"></label>
          <button class="dugme dugme-birincil dugme-kucuk" type="submit">Kaydet</button>
        </form>
      </details>` : ''}
  </article>`;
}

// ---------- ŞOFÖR: KASAM ----------
async function gorunumKasam() {
  const bugun = bugunIso();
  const d = await api(`/api/sofor-kasa?tarih=${bugun}`);
  const s = d.soforler[0];

  const kayitHtml = s.kayitlar.length
    ? `<ul class="liste-yalin">${s.kayitlar.map((k) => `<li><span class="uzat">${esc(k.musteri_ad)} · ${YONTEM_ETIKET[k.yontem]}${k.aciklama ? ' · ' + esc(k.aciklama) : ''}</span><strong>${tl(k.tutar)}</strong></li>`).join('')}</ul>`
    : '<p class="ipucu">Bugün tahsilat kaydın yok.</p>';

  const teslimHtml = s.teslimler.length
    ? `<ul class="liste-yalin">${s.teslimler.map((t) => `<li><span class="uzat">${t.aciklama ? esc(t.aciklama) : 'Kasaya teslim'}</span><strong>${tl(t.tutar)}</strong></li>`).join('')}</ul>`
    : '<p class="ipucu">Bugün kasaya teslim kaydı yok.</p>';

  kabuk('kasam', `
    <p class="ipucu" style="margin-bottom:12px">${tarihGoster(bugun)}</p>
    <div class="istatistikler">
      <div class="stat"><div class="etiket">Nakit tahsilat</div><div class="deger">${tl(s.nakit_tahsilat)}</div></div>
      <div class="stat"><div class="etiket">Kart / Havale</div><div class="deger">${tl(s.diger_tahsilat)}</div></div>
      <div class="stat"><div class="etiket">Kasaya teslim</div><div class="deger">${tl(s.teslim_edilen)}</div></div>
      <div class="stat vurgulu"><div class="etiket">Yanında kalan nakit</div><div class="deger">${tl(s.kalan)}</div></div>
    </div>

    ${s.kalan > 0.005 ? `
      <form id="kasam-teslim-form" class="kart satir">
        <label class="alan kucuk">Teslim tutar (₺)<input name="tutar" type="number" step="0.01" min="0.01" value="${s.kalan}" required></label>
        <label class="alan">Açıklama<input name="aciklama" maxlength="200" placeholder="Örn. patrona verdim"></label>
        <button class="dugme dugme-birincil" type="submit">Kasaya teslim ettim</button>
      </form>` : ''}

    <div class="ikili">
      <div class="kart"><h2>Bugünkü tahsilatların</h2>${kayitHtml}</div>
      <div class="kart"><h2>Kasaya teslimlerin</h2>${teslimHtml}</div>
    </div>`, 'Kasam');

  const yenile = async () => { await gorunumKasam(); };
  tiklayiBagla(null);
  E.gonder = async (form) => {
    if (form.id !== 'kasam-teslim-form') return;
    const fd = new FormData(form);
    await dene(async () => {
      await api('/api/kasa-teslim', { yontem: 'POST', govde: { tutar: fd.get('tutar'), aciklama: fd.get('aciklama') } });
      bildir('Kasaya teslim kaydedildi.');
      await yenile();
    });
  };
}

// ---------- Başlat ----------
async function basla() {
  window.addEventListener('hashchange', () => { yonlendir(); });
  try {
    const ben = await api('/api/ben');
    S.kullanici = ben.kullanici;
    S.dukkan = ben.dukkan;
    if (!location.hash || location.hash === '#/' || location.hash === '#') {
      location.hash = S.kullanici.rol === 'patron' ? '#/ozet' : '#/bugun';
    }
    await yonlendir();
  } catch (e) {
    if (e.kod === 401 || e.kod === 0) {
      await girisEkrani();
    } else {
      kok.innerHTML = `<div class="giris-sayfa"><div class="giris-kutu"><div class="kart giris-kart">
        <h2>Program açılamadı</h2><p>${esc(e.message || 'Sunucuya ulaşılamadı.')}</p></div></div></div>`;
    }
  }
}

basla();
