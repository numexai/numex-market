'use strict';
/* Beyaz Düş — arayüz (tek sayfa, bağımlılık yok) */

// ---------- kısayollar / biçim ----------
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const AY_KISA = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const AY_UZUN = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GUN_AD = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const DURUM_ADI = { rezerve: 'Rezerve', hazir: 'Hazır', teslim: 'Teslim edildi', iade: 'İade edildi', iptal: 'İptal (vazgeçti)' };
const TUR_ADI = { kiralik: 'Kiralık', satis: 'Satış' };
const TAH_KISA = { kapora: 'Kapora', taksit: 'Taksit', teslim: 'Teslimde ödeme' };

function para(n) {
  const v = Number(n) || 0;
  return v.toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' ₺';
}
function tKisa(iso) { if (!iso) return '—'; const [y, a, g] = iso.split('-').map(Number); return `${g} ${AY_KISA[a - 1]} ${y}`; }
function tGunlu(iso) { if (!iso) return '—'; const [y, a, g] = iso.split('-').map(Number); const d = new Date(Date.UTC(y, a - 1, g)); return `${GUN_AD[d.getUTCDay()]}, ${g} ${AY_UZUN[a - 1]} ${y}`; }
function bugunYerel() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function gunFarki(iso) { return Math.round((Date.parse(bugunYerel()) - Date.parse(iso)) / 86400000); }

// ---------- durum ----------
const state = {
  token: localStorage.getItem('bd_token') || '',
  ben: null, magazaAdi: 'Beyaz Düş',
  elbiseler: [], musteriler: [], kayitlar: [], ozet: null, ayarlar: { magazaAdi: 'Beyaz Düş', sozlesmeNotu: '' },
  buAyRapor: null, rapor: null,
  sekme: 'panel', filtre: 'tumu', arama: '',
  finans: { yil: Number(bugunYerel().slice(0, 4)), ay: Number(bugunYerel().slice(5, 7)) },
  duzenlenenId: null, acikDetayId: null
};

// ---------- API ----------
async function api(yol, sec = {}) {
  const bas = {
    method: sec.method || 'GET',
    headers: { ...(sec.body ? { 'Content-Type': 'application/json' } : {}), ...(state.token ? { Authorization: 'Bearer ' + state.token } : {}) }
  };
  if (sec.body) bas.body = JSON.stringify(sec.body);
  const r = await fetch('/api' + yol, bas);
  let veri = null;
  try { veri = await r.json(); } catch { /* boş gövde */ }
  if (!r.ok) { const e = new Error((veri && veri.hata) || 'İşlem yapılamadı'); e.kod = r.status; e.veri = veri; throw e; }
  return veri;
}

function bildir(mesaj, hata) {
  const d = document.createElement('div');
  d.className = 'bildirim' + (hata ? ' hata' : '');
  d.textContent = mesaj;
  $('#bildirimKok').appendChild(d);
  setTimeout(() => d.remove(), 2900);
}

// ---------- giriş / kurulum ----------
async function baslat() {
  try {
    const d = await api('/durum');
    state.magazaAdi = d.magazaAdi || state.magazaAdi;
    if (state.token) {
      try {
        const b = await api('/ben');
        if (b && b.ben) { state.ben = b.ben; return uygulamaAc(); }
      } catch { /* oturum düşmüş */ }
      state.token = ''; localStorage.removeItem('bd_token');
    }
    girisGoster(d.kurulu);
  } catch (e) {
    document.body.innerHTML = `<div style="padding:40px;text-align:center;font-family:system-ui"><h2>Sunucuya ulaşılamadı</h2><p>Program kapalı olabilir. Başlatmak için proje klasöründe <code>npm start</code> çalıştırın.</p></div>`;
  }
}

function girisGoster(kurulu) {
  $('#giris').hidden = false;
  $('#uygulama').hidden = true;
  $('#formKurulum').hidden = kurulu;
  $('#formGiris').hidden = !kurulu;
  if (!kurulu) $('#kurulumPin').focus(); else $('#girisPin').focus();
}

function girisHata(sec, mesaj) { const p = $(sec); p.textContent = mesaj || ''; p.hidden = !mesaj; }

$('#formKurulum').addEventListener('submit', async e => {
  e.preventDefault();
  const pin = $('#kurulumPin').value.trim(), pin2 = $('#kurulumPin2').value.trim();
  if (pin !== pin2) return girisHata('#kurulumHata', 'Şifreler aynı değil.');
  try {
    const r = await api('/kurulum', { method: 'POST', body: { pin } });
    state.token = r.token; state.ben = r.ben; localStorage.setItem('bd_token', r.token);
    bildir('Sistem kuruldu. Hoş geldiniz.');
    uygulamaAc();
  } catch (err) { girisHata('#kurulumHata', err.message); }
});

$$('.rol-secim button').forEach(b => b.addEventListener('click', () => {
  $$('.rol-secim button').forEach(x => x.classList.toggle('rol-aktif', x === b));
  const sahip = b.dataset.rol === 'sahip';
  $('#girisSahip').hidden = !sahip; $('#girisCalisan').hidden = sahip;
  girisHata('#girisHata', '');
  (sahip ? $('#girisPin') : $('#girisAd')).focus();
}));

$('#formGiris').addEventListener('submit', async e => {
  e.preventDefault();
  const sahip = $('.rol-secim button.rol-aktif').dataset.rol === 'sahip';
  try {
    const r = await api('/giris', { method: 'POST', body: sahip ? { rol: 'sahip', pin: $('#girisPin').value.trim() } : { rol: 'calisan', ad: $('#girisAd').value.trim() } });
    state.token = r.token; state.ben = r.ben; localStorage.setItem('bd_token', r.token);
    $('#girisPin').value = '';
    uygulamaAc();
  } catch (err) { girisHata('#girisHata', err.message); }
});

$('#btnCikis').addEventListener('click', async () => {
  try { await api('/cikis', { method: 'POST' }); } catch { /* önemsiz */ }
  state.token = ''; state.ben = null; localStorage.removeItem('bd_token');
  modalKapat();
  $('#uygulama').hidden = true;
  $('#giris').hidden = false; $('#formGiris').hidden = false; $('#formKurulum').hidden = true;
  $('#girisPin').value = ''; $('#girisAd').value = '';
  girisHata('#girisHata', '');
});

// ---------- iskelet ----------
const SEKMELER = [
  { id: 'panel', ad: 'Panel', roller: ['sahip', 'calisan'] },
  { id: 'kayitlar', ad: 'Kayıtlar', roller: ['sahip', 'calisan'] },
  { id: 'takvim', ad: 'Takvim', roller: ['sahip', 'calisan'] },
  { id: 'elbiseler', ad: 'Elbiseler', roller: ['sahip', 'calisan'] },
  { id: 'musteriler', ad: 'Müşteriler', roller: ['sahip', 'calisan'] },
  { id: 'finans', ad: 'Kazanç', roller: ['sahip'] },
  { id: 'ayarlar', ad: 'Ayarlar', roller: ['sahip'] }
];

function uygulamaAc() {
  $('#giris').hidden = true;
  $('#uygulama').hidden = false;
  $('#magazaAdi').textContent = state.magazaAdi;
  const sahip = state.ben.rol === 'sahip';
  $('#kimAd').innerHTML = `${esc(state.ben.ad)} <span class="rol-etiket">${sahip ? 'Sahip' : 'Çalışan'}</span>`;
  $('#sekmeler').innerHTML = SEKMELER.filter(s => s.roller.includes(state.ben.rol))
    .map(s => `<button data-sekme="${s.id}">${s.ad}<span class="rozet-sayi" id="rozet-${s.id}" hidden></span></button>`).join('');
  $$('#sekmeler button').forEach(b => b.addEventListener('click', () => git(b.dataset.sekme)));
  state.sekme = 'panel';
  veriYenile().then(ciz);
}

async function veriYenile() {
  const bugun = bugunYerel();
  const [elbiseler, musteriler, kayitlar, ozet] = await Promise.all([
    api('/elbiseler?bugun=' + bugun), api('/musteriler'), api('/kayitlar'), api('/ozet?bugun=' + bugun)
  ]);
  state.elbiseler = elbiseler; state.musteriler = musteriler; state.kayitlar = kayitlar; state.ozet = ozet;
  if (state.ben.rol === 'sahip') {
    try {
      state.buAyRapor = await api(`/rapor?yil=${bugun.slice(0, 4)}&ay=${Number(bugun.slice(5, 7))}`);
      state.ayarlar = await api('/ayarlar');
      if (state.sekme === 'finans') state.rapor = await api(`/rapor?yil=${state.finans.yil}&ay=${state.finans.ay}`);
    } catch { /* rapor hatası ekranı engellemesin */ }
  }
}

function git(sekme) {
  if (sekme === 'finans' && state.ben.rol !== 'sahip') return;
  state.sekme = sekme;
  veriYenile().then(ciz).catch(e => bildir(e.message, true));
}

function ciz() {
  $$('#sekmeler button').forEach(b => b.classList.toggle('aktif', b.dataset.sekme === state.sekme));
  const gec = state.ozet ? state.ozet.gecikmisIade.length : 0;
  const r1 = $('#rozet-takvim'), r2 = $('#rozet-panel');
  for (const r of [r1, r2]) { if (r) { r.hidden = gec === 0; r.textContent = gec; } }
  const kap = $('#icerik');
  const cizimler = { panel: cizPanel, kayitlar: cizKayitlar, takvim: cizTakvim, elbiseler: cizElbiseler, musteriler: cizMusteriler, finans: cizFinans, ayarlar: cizAyarlar };
  kap.innerHTML = (cizimler[state.sekme] || cizPanel)();
  if (state.sekme === 'kayitlar') {
    const a = $('#kArama'); if (a) a.value = state.arama;
    const a2 = $('#kArama'); if (a2) a2.addEventListener('input', () => { state.arama = a2.value; cizKayitlarTablosu(); });
    $$('#kayitlar .cip').forEach(c => c.addEventListener('click', () => { state.filtre = c.dataset.filtre; ciz(); }));
  }
  kap.focus({ preventScroll: true });
}

// ---------- ortak parçalar ----------
function durumRozet(k) {
  return `<span class="rozet ${k.durum}">${esc(DURUM_ADI[k.durum] || k.durum)}</span>`;
}
function kalanHucre(k) {
  return k.kalan > 0 ? `<span class="para kirmizi">${para(k.kalan)}</span>` : `<span class="para yesil">Ödendi</span>`;
}
function kayitSatiri(k, ekKolonlar) {
  return `<tr class="tiklanir" onclick="A.detayAc('${k.id}')">
    <td><strong>${esc(k.no)}</strong><span class="alt-satir">${esc(k.olusturan || '')}</span></td>
    <td>${esc(k.musteriAd)}${k.musteriTelefon ? `<span class="alt-satir">${esc(k.musteriTelefon)}</span>` : ''}</td>
    <td>${esc(k.elbiseAd)}<span class="alt-satir">${esc(k.elbiseKod)}${k.elbiseBeden ? ' · ' + esc(k.elbiseBeden) + ' beden' : ''}</span></td>
    <td>${TUR_ADI[k.tur] || k.tur}${k.dugunTarihi ? `<span class="alt-satir">Düğün: ${tKisa(k.dugunTarihi)}</span>` : ''}</td>
    <td>${tKisa(k.teslimTarihi)}${k.tur === 'kiralik' ? `<span class="alt-satir">İade: ${tKisa(k.iadeTarihi)}</span>` : ''}</td>
    <td>${durumRozet(k)}</td>
    <td class="sag">${kalanHucre(k)}</td>
    ${ekKolonlar || ''}
  </tr>`;
}
function kayitTablosu(liste, bosMesaj) {
  if (!liste.length) return `<div class="bos">${esc(bosMesaj || 'Kayıt yok.')}</div>`;
  return `<div class="tablo-sar"><table class="tablo">
    <thead><tr><th>No</th><th>Müşteri</th><th>Elbise</th><th>Tür</th><th>Tarihler</th><th>Durum</th><th class="sag">Kalan</th></tr></thead>
    <tbody>${liste.map(k => kayitSatiri(k)).join('')}</tbody></table></div>`;
}
function gecikmisPaneli(ozet) {
  const g = ozet.gecikmisIade;
  if (!g.length) return '';
  return `<div class="uyari-bant" onclick="A.git('takvim')"><span>⏰</span><strong>${g.length} elbise geri gelmedi</strong><span>en eskisi ${g[0].gecikmeGun} gün gecikmiş (${esc(g[0].musteriAd)} — ${esc(g[0].elbiseAd)})</span><span class="ok">İadeleri gör →</span></div>`;
}

// ---------- Panel ----------
function cizPanel() {
  const o = state.ozet, sahip = state.ben.rol === 'sahip';
  const ds = o.durumSayilari;
  return `
    <div class="bolum-bas"><div><h2>Panel</h2><div class="yan-aciklama">Bugün ${tGunlu(o.bugun)} · bu hafta ${tKisa(o.hafta.baslangic)} – ${tKisa(o.hafta.bitis)}</div></div>
      <button class="btn birincil" onclick="A.yeniKayitAc()">+ Yeni kayıt</button></div>
    ${gecikmisPaneli(o)}
    <div class="kartlar">
      <div class="kart tiklanir" onclick="A.git('takvim')"><div class="etiket">Bu hafta teslim</div><div class="sayi">${o.buHaftaTeslim.length}</div><div class="alt">müşteriye çıkacak elbise</div></div>
      <div class="kart tiklanir" onclick="A.git('takvim')"><div class="etiket">Bu hafta prova</div><div class="sayi">${o.buHaftaProva.length}</div><div class="alt">randevu</div></div>
      <div class="kart tiklanir" onclick="A.git('kayitlar')"><div class="etiket">Rezerve / hazır</div><div class="sayi">${(ds.rezerve || 0) + (ds.hazir || 0)}</div><div class="alt">teslim bekleyen kayıt</div></div>
      <div class="kart tiklanir" onclick="A.git('kayitlar')"><div class="etiket">Şu an kirada</div><div class="sayi">${ds.teslim || 0}</div><div class="alt">teslim edilmiş kayıt</div></div>
      ${sahip && state.buAyRapor ? `
      <div class="kart vurgu tiklanir" onclick="A.git('finans')"><div class="etiket">Bu ay kazancın</div><div class="sayi">${para(state.buAyRapor.gelir)}</div><div class="alt">${esc(state.buAyRapor.ayAdi)} · tahsilat + hasar kesintisi</div></div>
      <div class="kart tiklanir" onclick="A.git('finans')"><div class="etiket">Alacak</div><div class="sayi">${para(state.buAyRapor.alacakToplam)}</div><div class="alt">${state.buAyRapor.alacaklar.length} kayıtta kalan var</div></div>` : ''}
    </div>

    <div class="panel"><div class="panel-bas"><h3>Bu hafta teslim edilecekler</h3><span class="sayi-rozet">${o.buHaftaTeslim.length} kayıt</span></div><div class="panel-govde">
      ${kayitTablosu(o.buHaftaTeslim, 'Bu hafta teslim edilecek elbise yok.')}</div></div>

    <div class="panel"><div class="panel-bas"><h3>Bu haftaki provalar</h3><span class="sayi-rozet">${o.buHaftaProva.length} randevu</span></div><div class="panel-govde">
      ${o.buHaftaProva.length ? `<ul class="mini-liste" style="padding:4px 18px 10px">${o.buHaftaProva.map(p => `
        <li><span class="tarih-kutu">${tKisa(p.tarih)}${p.saat ? '<br>' + esc(p.saat) : ''}</span>
          <span class="buyu"><strong>${esc(p.kayit.musteriAd)}</strong> — ${esc(p.kayit.elbiseAd)}${p.not ? `<span class="alt-satir">${esc(p.not)}</span>` : ''}</span>
          <button class="btn kucuk" onclick="A.detayAc('${p.kayitId}')">Kayıt</button></li>`).join('')}</ul>` : '<div class="bos">Bu hafta prova yok.</div>'}
    </div></div>

    <div class="panel"><div class="panel-bas"><h3>Yaklaşan düğünler (30 gün)</h3><span class="sayi-rozet">${o.yakinDugun.length}</span></div><div class="panel-govde">
      ${o.yakinDugun.length ? `<ul class="mini-liste" style="padding:4px 18px 10px">${o.yakinDugun.map(k => `
        <li><span class="tarih-kutu">${tKisa(k.dugunTarihi)}</span><span class="buyu"><strong>${esc(k.musteriAd)}</strong> — ${esc(k.elbiseAd)}</span>${durumRozet(k)}</li>`).join('')}</ul>` : '<div class="bos">Önümüzdeki 30 günde düğün yok.</div>'}
    </div></div>`;
}

// ---------- Takvim ----------
function cizTakvim() {
  const o = state.ozet;
  const teslim = o.buHaftaTeslim, prova = o.buHaftaProva, gec = o.gecikmisIade;
  return `
    <div class="bolum-bas"><div><h2>Takvim</h2><div class="yan-aciklama">Bu hafta ${tKisa(o.hafta.baslangic)} – ${tKisa(o.hafta.bitis)} (pazartesi–pazar)</div></div></div>

    <div class="panel" ${gec.length ? 'style="border-color:#e3b9b4"' : ''}><div class="panel-bas"><h3>⏰ Geri gelmeyen elbiseler</h3><span class="sayi-rozet">${gec.length} elbise</span></div><div class="panel-govde">
      ${gec.length ? `<div class="tablo-sar"><table class="tablo"><thead><tr><th>Müşteri</th><th>Elbise</th><th>Son iade günü</th><th class="sag">Gecikme</th><th></th></tr></thead><tbody>
        ${gec.map(k => `<tr class="tiklanir" onclick="A.detayAc('${k.id}')"><td><strong>${esc(k.musteriAd)}</strong><span class="alt-satir">${esc(k.musteriTelefon || '')}</span></td><td>${esc(k.elbiseAd)}<span class="alt-satir">${esc(k.elbiseKod)}</span></td><td>${tKisa(k.iadeTarihi)}</td><td class="sag"><span class="rozet r">${k.gecikmeGun} gün</span></td><td class="sag"><button class="btn kucuk" onclick="event.stopPropagation();A.iadeFormuAc('${k.id}')">İade al</button></td></tr>`).join('')}
      </tbody></table></div>` : `<div class="bos">Geri gelmeyen elbise yok. ✓</div>`}
    </div></div>

    <div class="panel"><div class="panel-bas"><h3>Bu hafta teslim edilecekler</h3><span class="sayi-rozet">${teslim.length} kayıt</span></div><div class="panel-govde">
      ${teslim.length ? `<ul class="mini-liste" style="padding:4px 18px 10px">${teslim.map(k => `
        <li><span class="tarih-kutu">${tKisa(k.teslimTarihi)}${k.teslimSaati ? '<br>' + esc(k.teslimSaati) : ''}</span>
          <span class="buyu"><strong>${esc(k.musteriAd)}</strong> — ${esc(k.elbiseAd)} <span class="alt-satir">${TUR_ADI[k.tur]} · ${esc(k.musteriTelefon || '')}</span></span>${durumRozet(k)}
          <button class="btn kucuk" onclick="A.detayAc('${k.id}')">Kayıt</button></li>`).join('')}</ul>` : '<div class="bos">Bu hafta teslim edilecek elbise yok.</div>'}
    </div></div>

    <div class="panel"><div class="panel-bas"><h3>Bu haftaki prova randevuları</h3><span class="sayi-rozet">${prova.length} randevu</span></div><div class="panel-govde">
      ${prova.length ? `<ul class="mini-liste" style="padding:4px 18px 10px">${prova.map(p => `
        <li><span class="tarih-kutu">${tKisa(p.tarih)}${p.saat ? '<br>' + esc(p.saat) : ''}</span>
          <span class="buyu"><strong>${esc(p.kayit.musteriAd)}</strong> — ${esc(p.kayit.elbiseAd)}${p.not ? `<span class="alt-satir">${esc(p.not)}</span>` : ''}</span>
          <button class="btn kucuk" onclick="A.detayAc('${p.kayitId}')">Kayıt</button></li>`).join('')}</ul>` : '<div class="bos">Bu hafta prova yok.</div>'}
    </div></div>

    <div class="panel"><div class="panel-bas"><h3>Yaklaşan düğünler (30 gün)</h3><span class="sayi-rozet">${o.yakinDugun.length}</span></div><div class="panel-govde">
      ${o.yakinDugun.length ? `<ul class="mini-liste" style="padding:4px 18px 10px">${o.yakinDugun.map(k => `
        <li><span class="tarih-kutu">${tKisa(k.dugunTarihi)}</span><span class="buyu"><strong>${esc(k.musteriAd)}</strong> — ${esc(k.elbiseAd)}</span>${durumRozet(k)}</li>`).join('')}</ul>` : '<div class="bos">Önümüzdeki 30 günde düğün yok.</div>'}
    </div></div>`;
}

// ---------- Kayıtlar ----------
const FILTRELER = [['tumu', 'Tümü'], ['rezerve', 'Rezerve'], ['hazir', 'Hazır'], ['teslim', 'Teslim edildi'], ['iade', 'İade edildi'], ['iptal', 'İptal']];

function cizKayitlar() {
  return `
    <div class="bolum-bas"><div><h2>Kayıtlar</h2><div class="yan-aciklama">Tüm kiralama ve satış kayıtları</div></div>
      <button class="btn birincil" onclick="A.yeniKayitAc()">+ Yeni kayıt</button></div>
    <div class="arac-cubugu">
      <div class="cipler" style="margin-bottom:0">${FILTRELER.map(([id, ad]) => `<button class="cip ${state.filtre === id ? 'aktif' : ''}" data-filtre="${id}">${ad}</button>`).join('')}</div>
      <input class="arama" id="kArama" type="search" placeholder="Müşteri, elbise, kayıt no ara…">
    </div>
    <div class="panel"><div id="kayitTablosu" class="panel-govde">${kayitTablosuHtml()}</div></div>`;
}
function kayitTablosuHtml() {
  const q = state.arama.trim().toLocaleLowerCase('tr');
  const liste = state.kayitlar.filter(k => {
    if (state.filtre !== 'tumu' && k.durum !== state.filtre) return false;
    if (!q) return true;
    return [k.no, k.musteriAd, k.musteriTelefon, k.elbiseAd, k.elbiseKod].some(x => (x || '').toLocaleLowerCase('tr').includes(q));
  });
  return kayitTablosu(liste, 'Bu filtreye uyan kayıt yok.');
}
function cizKayitlarTablosu() { const t = $('#kayitTablosu'); if (t) t.innerHTML = kayitTablosuHtml(); }

// ---------- Elbiseler ----------
function elbiseDurumRozet(d) {
  const renk = { musait: 'g', rezerve: 'm', 'satis-rezerve': 'a', kirada: 'a', satildi: 'k' }[d.kod] || 'k';
  return `<span class="rozet ${renk}">${esc(d.etiket)}</span>`;
}
function cizElbiseler() {
  const liste = state.elbiseler;
  return `
    <div class="bolum-bas"><div><h2>Elbiseler</h2><div class="yan-aciklama">${liste.length} parça · durumlar kayıtlardan otomatik hesaplanır</div></div>
      <button class="btn birincil" onclick="A.elbiseFormuAc()">+ Elbise ekle</button></div>
    ${liste.length ? `<div class="elbise-izgara">${liste.map(e => `
      <div class="elbise-kart">
        <div class="ust-satir"><span class="kod">${esc(e.kod)}</span>${elbiseDurumRozet(e.durum)}</div>
        <h4>${esc(e.ad)}</h4>
        <div class="ozellik">${e.tur === 'gelinlik' ? 'Gelinlik' : 'Abiye'}${e.beden ? ' · ' + esc(e.beden) + ' beden' : ''}${e.renk ? ' · ' + esc(e.renk) : ''} · ${e.kullanim === 'ikisi' ? 'Kiralık + Satılık' : e.kullanim === 'kiralik' ? 'Kiralık' : 'Satılık'}</div>
        <div class="fiyatlar">
          ${e.kullanim !== 'satis' ? `<span>Kiralama<strong>${para(e.kiralamaFiyat)}</strong></span>` : ''}
          ${e.kullanim !== 'satis' ? `<span>Depozito<strong>${para(e.depozito)}</strong></span>` : ''}
          ${e.kullanim !== 'kiralik' ? `<span>Satış<strong>${para(e.satisFiyat)}</strong></span>` : ''}
        </div>
        ${e.not ? `<div class="not-alan">${esc(e.not)}</div>` : ''}
        <div class="islemler">
          <button class="btn kucuk" onclick="A.elbiseFormuAc('${e.id}')">Düzenle</button>
          ${state.ben.rol === 'sahip' ? `<button class="btn kucuk tehlike" onclick="A.elbiseSil('${e.id}')">Sil</button>` : ''}
        </div>
      </div>`).join('')}</div>` : `<div class="panel"><div class="bos">Henüz elbise eklenmedi. “+ Elbise ekle” ile envanterinizi girin.</div></div>`}`;
}

function elbiseFormuAc(id) {
  const e = id ? state.elbiseler.find(x => x.id === id) : null;
  const v = (alan, d) => esc(e ? (e[alan] != null ? e[alan] : d) : d);
  modalAc(`
    <div class="modal-bas"><h3>${e ? 'Elbiseyi düzenle' : 'Yeni elbise'}</h3><button class="modal-kapat" onclick="A.modalKapat()" aria-label="Kapat">×</button></div>
    <form id="formElbise" class="modal-govde">
      <div class="satir-2">
        <label>Kod (boşsa otomatik)<input id="eKod" value="${v('kod', '')}" placeholder="ör. EL-012"></label>
        <label>Adı<input id="eAd" required value="${v('ad', '')}" placeholder="ör. Prenses Tül Gelinlik"></label>
      </div>
      <div class="satir-3">
        <label>Tür<select id="eTur"><option value="gelinlik" ${(!e || e.tur === 'gelinlik') ? 'selected' : ''}>Gelinlik</option><option value="abiye" ${e && e.tur === 'abiye' ? 'selected' : ''}>Abiye</option></select></label>
        <label>Kullanım<select id="eKullanim"><option value="ikisi" ${(!e || e.kullanim === 'ikisi') ? 'selected' : ''}>Kiralık + Satılık</option><option value="kiralik" ${e && e.kullanim === 'kiralik' ? 'selected' : ''}>Sadece kiralık</option><option value="satis" ${e && e.kullanim === 'satis' ? 'selected' : ''}>Sadece satılık</option></select></label>
        <label>Beden<input id="eBeden" value="${v('beden', '')}" placeholder="38"></label>
      </div>
      <div class="satir-2">
        <label>Renk<input id="eRenk" value="${v('renk', '')}" placeholder="Kırık beyaz"></label>
        <label>&nbsp;</label>
      </div>
      <div class="satir-3">
        <label>Kiralama bedeli (₺)<input id="eKiralama" type="number" min="0" step="1" value="${v('kiralamaFiyat', '')}"></label>
        <label>Depozito (₺)<input id="eDepozito" type="number" min="0" step="1" value="${v('depozito', '')}"></label>
        <label>Satış fiyatı (₺)<input id="eSatis" type="number" min="0" step="1" value="${v('satisFiyat', '')}"></label>
      </div>
      <label>Not<input id="eNot" value="${v('not', '')}" placeholder="Kuru temizleme, aksesuar vb."></label>
      <p class="hata" id="eHata" hidden></p>
      <div class="modal-alt" style="padding:14px 0 0;border:0">
        <button type="button" class="btn" onclick="A.modalKapat()">Vazgeç</button>
        <button type="submit" class="btn birincil">${e ? 'Kaydet' : 'Elbiseyi ekle'}</button>
      </div>
    </form>`);
  $('#formElbise').addEventListener('submit', async ev => {
    ev.preventDefault();
    const gövde = {
      kod: $('#eKod').value.trim(), ad: $('#eAd').value.trim(), tur: $('#eTur').value, kullanim: $('#eKullanim').value,
      beden: $('#eBeden').value.trim(), renk: $('#eRenk').value.trim(),
      kiralamaFiyat: Number($('#eKiralama').value || 0), depozito: Number($('#eDepozito').value || 0), satisFiyat: Number($('#eSatis').value || 0),
      not: $('#eNot').value.trim()
    };
    try {
      if (e) await api('/elbiseler/' + e.id, { method: 'PUT', body: gövde });
      else await api('/elbiseler', { method: 'POST', body: gövde });
      modalKapat(); bildir(e ? 'Elbise güncellendi.' : 'Elbise eklendi.'); git(state.sekme);
    } catch (err) { const h = $('#eHata'); h.hidden = false; h.textContent = err.message; }
  });
}

// ---------- Müşteriler ----------
function cizMusteriler() {
  const liste = state.musteriler.slice().sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
  return `
    <div class="bolum-bas"><div><h2>Müşteriler</h2><div class="yan-aciklama">${liste.length} müşteri</div></div>
      <button class="btn birincil" onclick="A.musteriFormuAc()">+ Müşteri ekle</button></div>
    <div class="panel"><div class="panel-govde">
      ${liste.length ? `<div class="tablo-sar"><table class="tablo"><thead><tr><th>Ad</th><th>Telefon</th><th>Adres</th><th class="sag">Kayıt</th></tr></thead><tbody>
        ${liste.map(m => `<tr><td><strong>${esc(m.ad)}</strong>${m.not ? `<span class="alt-satir">${esc(m.not)}</span>` : ''}</td><td>${esc(m.telefon || '—')}</td><td>${esc(m.adres || '—')}</td>
          <td class="sag"><button class="btn kucuk" onclick="A.musteriKayitlari('${esc(m.ad)}')">${m.kayitSayisi} kayıt →</button></td></tr>`).join('')}
      </tbody></table></div>` : '<div class="bos">Henüz müşteri yok. Kayıt açarken yeni müşteri de ekleyebilirsiniz.</div>'}
    </div></div>`;
}
function musteriFormuAc(id) {
  const m = id ? state.musteriler.find(x => x.id === id) : null;
  const v = (alan) => esc(m ? (m[alan] || '') : '');
  modalAc(`
    <div class="modal-bas"><h3>${m ? 'Müşteriyi düzenle' : 'Yeni müşteri'}</h3><button class="modal-kapat" onclick="A.modalKapat()" aria-label="Kapat">×</button></div>
    <form id="formMusteri" class="modal-govde">
      <div class="satir-2">
        <label>Ad soyad<input id="mAd" required value="${v('ad')}"></label>
        <label>Telefon<input id="mTel" value="${v('telefon')}" placeholder="05xx xxx xx xx"></label>
      </div>
      <label>Adres<input id="mAdres" value="${v('adres')}"></label>
      <label>Not<input id="mNot" value="${v('not')}"></label>
      <p class="hata" id="mHata" hidden></p>
      <div class="modal-alt" style="padding:14px 0 0;border:0">
        <button type="button" class="btn" onclick="A.modalKapat()">Vazgeç</button>
        <button type="submit" class="btn birincil">Kaydet</button>
      </div>
    </form>`);
  $('#formMusteri').addEventListener('submit', async ev => {
    ev.preventDefault();
    const gövde = { ad: $('#mAd').value.trim(), telefon: $('#mTel').value.trim(), adres: $('#mAdres').value.trim(), not: $('#mNot').value.trim() };
    try {
      if (m) await api('/musteriler/' + m.id, { method: 'PUT', body: gövde });
      else await api('/musteriler', { method: 'POST', body: gövde });
      modalKapat(); bildir('Müşteri kaydedildi.'); git(state.sekme);
    } catch (err) { const h = $('#mHata'); h.hidden = false; h.textContent = err.message; }
  });
}

// ---------- Finans (yalnız sahip) ----------
function cizFinans() {
  if (state.ben.rol !== 'sahip') return '<div class="panel"><div class="bos">Bu bölümü yalnız sahip görebilir.</div></div>';
  const r = state.rapor;
  if (!r) return '<div class="panel"><div class="bos">Rapor yükleniyor…</div></div>';
  const ayDegistir = d => {
    let y = state.finans.yil, a = state.finans.ay + d;
    if (a < 1) { a = 12; y--; } if (a > 12) { a = 1; y++; }
    state.finans.yil = y; state.finans.ay = a;
    api(`/rapor?yil=${y}&ay=${a}`).then(x => { state.rapor = x; ciz(); }).catch(e => bildir(e.message, true));
  };
  window.AOncekiAy = () => ayDegistir(-1); window.ASonrakiAy = () => ayDegistir(1);
  return `
    <div class="bolum-bas"><div><h2>Kazanç</h2><div class="yan-aciklama">Yalnız sahip görür · gelir = tahsilatlar + hasar kesintileri; depozito emanettir, gelir sayılmaz</div></div>
      <div style="display:flex;align-items:center;gap:8px">
        <button class="btn kucuk" onclick="AOncekiAy()" aria-label="Önceki ay">◀</button>
        <strong style="font-family:var(--serif);font-size:19px;min-width:130px;text-align:center">${esc(r.ayAdi)}</strong>
        <button class="btn kucuk" onclick="ASonrakiAy()" aria-label="Sonraki ay">▶</button>
      </div></div>
    <div class="kartlar">
      <div class="kart vurgu"><div class="etiket">Bu ay kazancın</div><div class="sayi">${para(r.gelir)}</div><div class="alt">elbise tahsilatı + hasar kesintisi</div></div>
      <div class="kart"><div class="etiket">Elbise tahsilatı</div><div class="sayi">${para(r.elbiseTahsilati)}</div><div class="alt">${r.tahsilatSayisi} ödeme (kapora, taksit, teslim)</div></div>
      <div class="kart"><div class="etiket">Hasar kesintisi</div><div class="sayi">${para(r.hasarGeliri)}</div><div class="alt">depozitodan kesilen</div></div>
      <div class="kart"><div class="etiket">Bu ay depozito</div><div class="sayi">${para(r.depozitoAlinan)}</div><div class="alt">alınan; iade edilen ${para(r.depozitoIadesi)}</div></div>
      <div class="kart"><div class="etiket">Emanet depozito</div><div class="sayi">${para(r.acikDepozito)}</div><div class="alt">müşterilerde, kapanmamış</div></div>
      <div class="kart ${r.alacakToplam > 0 ? 'uyari-k' : ''}"><div class="etiket">Toplam alacak</div><div class="sayi">${para(r.alacakToplam)}</div><div class="alt">${r.alacaklar.length} kayıtta kalan</div></div>
    </div>

    <div class="panel"><div class="panel-bas"><h3>Kimde ne kadar alacağım var</h3><span class="sayi-rozet">${para(r.alacakToplam)}</span></div><div class="panel-govde">
      ${r.alacaklar.length ? `<div class="tablo-sar"><table class="tablo"><thead><tr><th>Müşteri</th><th>Kayıt</th><th>Elbise</th><th>Durum</th><th class="sag">Kalan</th></tr></thead><tbody>
        ${r.alacaklar.map(a => `<tr class="tiklanir" onclick="A.detayAc('${a.kayitId}')"><td><strong>${esc(a.musteriAd)}</strong></td><td>${esc(a.no)}</td><td>${esc(a.elbiseAd)}</td><td>${durumRozet(a)}</td><td class="sag"><span class="para kirmizi">${para(a.kalan)}</span></td></tr>`).join('')}
      </tbody></table></div>` : '<div class="bos">Alacak yok — herkes ödemesini tamamlamış. ✓</div>'}
    </div></div>

    <div class="panel"><div class="panel-bas"><h3>${esc(r.ayAdi)} tahsilatları</h3><span class="sayi-rozet">${para(r.elbiseTahsilati)}</span></div><div class="panel-govde">
      ${r.tahsilatlar.length ? `<div class="tablo-sar"><table class="tablo"><thead><tr><th>Tarih</th><th>Müşteri</th><th>Kayıt</th><th>Tür</th><th class="sag">Tutar</th></tr></thead><tbody>
        ${r.tahsilatlar.map(t => `<tr class="tiklanir" onclick="A.detayAc('${t.kayitId}')"><td>${tKisa(t.tarih)}</td><td>${esc(t.musteriAd)}</td><td>${esc(t.kayitNo)}<span class="alt-satir">${esc(t.elbiseAd)}</span></td><td>${TAH_KISA[t.tur] || t.tur}</td><td class="sag"><span class="para yesil">+${para(t.tutar)}</span></td></tr>`).join('')}
      </tbody></table></div>` : '<div class="bos">Bu ay tahsilat girilmemiş.</div>'}
    </div></div>

    ${r.hasarDetay.length ? `<div class="panel"><div class="panel-bas"><h3>Bu ay hasar kesintileri</h3><span class="sayi-rozet">${para(r.hasarGeliri)}</span></div><div class="panel-govde"><div class="tablo-sar"><table class="tablo"><thead><tr><th>Tarih</th><th>Kayıt</th><th>Not</th><th class="sag">Kesinti</th></tr></thead><tbody>
      ${r.hasarDetay.map(h => `<tr><td>${tKisa(h.tarih)}</td><td>${esc(h.kayitNo)}</td><td>${esc(h.not || '—')}</td><td class="sag"><span class="para">${para(h.tutar)}</span></td></tr>`).join('')}
    </tbody></table></div></div></div>` : ''}`;
}

// ---------- Ayarlar ----------
function cizAyarlar() {
  if (state.ben.rol !== 'sahip') return '';
  const a = state.ayarlar || {};
  return `
    <div class="bolum-bas"><div><h2>Ayarlar</h2><div class="yan-aciklama">Mağaza bilgileri, sözleşme notu ve sahip şifresi</div></div></div>
    <div class="panel"><div class="panel-bas"><h3>Mağaza &amp; sözleşme</h3></div><div class="modal-govde">
      <form id="formAyar">
        <label>Mağaza adı<input id="aAd" value="${esc(a.magazaAdi || 'Beyaz Düş')}"></label>
        <label>Sözleşmeye eklenecek not (isteğe bağlı)
          <textarea id="aNot" placeholder="ör. Kuru temizleme ücreti müşteriye aittir; provalar randevu ile yapılır.">${esc(a.sozlesmeNotu || '')}</textarea></label>
        <button type="submit" class="btn birincil">Kaydet</button>
      </form>
    </div></div>
    <div class="panel"><div class="panel-bas"><h3>Sahip şifresi</h3></div><div class="modal-govde">
      <form id="formPin">
        <div class="satir-3">
          <label>Mevcut şifre<input id="pMevcut" type="password" inputmode="numeric" maxlength="8" required></label>
          <label>Yeni şifre<input id="pYeni" type="password" inputmode="numeric" maxlength="8" required></label>
          <label>Yeni şifre (tekrar)<input id="pYeni2" type="password" inputmode="numeric" maxlength="8" required></label>
        </div>
        <p class="hata" id="pHata" hidden></p>
        <button type="submit" class="btn">Şifreyi değiştir</button>
      </form>
    </div></div>
    <div class="panel"><div class="panel-bas"><h3>Veri ve yedek</h3></div><div class="modal-govde" style="font-size:14px;color:var(--soluk);line-height:1.6">
      Her kayıt anında bilgisayarın diskine yazılır (data/db.json) — bilgisayar kapansa da kaybolmaz.<br>
      Günlük yedekler <code>data/yedekler/</code> klasöründe tutulur; son işlemin bir önceki hali <code>data/db.json.onceki</code> dosyasındadır.<br>
      <a href="vitrin.html" target="_blank" rel="noopener">Müşteriye gösterilen vitrin sayfasını aç →</a>
    </div></div>`;
}
// ---------- onay modalı ----------
function onayAc(baslik, mesajHtml, dugmeAd, fn, tehlikeli) {
  window.__onayFn = fn;
  modalAc(`
    <div class="modal-bas"><h3>${esc(baslik)}</h3><button class="modal-kapat" onclick="A.modalKapat()" aria-label="Kapat">×</button></div>
    <div class="modal-govde">
      <p style="margin:0">${mesajHtml}</p>
      <div class="modal-alt" style="padding:16px 0 0;border:0">
        <button class="btn" onclick="A.modalKapat()">Vazgeç</button>
        <button class="btn ${tehlikeli ? 'tehlike' : 'birincil'}" onclick="A.onayla()">${esc(dugmeAd)}</button>
      </div>
    </div>`);
}
function onayla() {
  const f = window.__onayFn; window.__onayFn = null; modalKapat();
  if (f) f();
}

// ---------- modal ----------
function modalAc(html, genis) {
  $('#modalKok').innerHTML = `<div class="modal-ortu" data-ortu><div class="modal ${genis ? 'genis' : ''}" role="dialog" aria-modal="true">${html}</div></div>`;
  $('#modalKok').querySelector('[data-ortu]').addEventListener('mousedown', e => { if (e.target.dataset.ortu !== undefined) modalKapat(); });
}
function modalKapat() {
  $('#modalKok').innerHTML = '';
  state.duzenlenenId = null; state.acikDetayId = null;
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#modalKok').innerHTML) modalKapat(); });

// ---------- yeni / düzenle kayıt formu ----------
function provaSatiriHtml(p = {}) {
  return `<div class="prova-satir">
    <label>Tarih<input type="date" class="p-tarih" value="${esc(p.tarih || '')}"></label>
    <label>Saat<input type="time" class="p-saat" value="${esc(p.saat || '')}"></label>
    <label>Not<input type="text" class="p-not" value="${esc(p.not || '')}" placeholder="İlk deneme vb."></label>
    <button type="button" class="btn kucuk tehlike" onclick="this.closest('.prova-satir').remove()" aria-label="Prova satırını kaldır" style="margin-bottom:1px">×</button>
  </div>`;
}

function yeniKayitAc(id) {
  const k = id ? state.kayitlar.find(x => x.id === id) : null;
  state.duzenlenenId = k ? k.id : null;
  const duzenle = !!k;
  const elbiseSecenekleri = state.elbiseler.map(e => {
    const d = e.durum || {};
    return `<option value="${e.id}" data-kullanim="${e.kullanim}" data-tur="${e.tur}" data-kiralama="${e.kiralamaFiyat}" data-satis="${e.satisFiyat}" data-depozito="${e.depozito}" data-etiket="${esc(e.ad)}" ${k && k.elbiseId === e.id ? 'selected' : ''}>${esc(e.kod)} · ${esc(e.ad)}${e.beden ? ' (' + esc(e.beden) + ')' : ''}${d.etiket ? ' — ' + esc(d.etiket) : ''}</option>`;
  }).join('');
  const musteriSecenekleri = state.musteriler.slice().sort((a, b) => a.ad.localeCompare(b.ad, 'tr')).map(m => `<option value="${m.id}" ${k && k.musteriId === m.id ? 'selected' : ''}>${esc(m.ad)}${m.telefon ? ' · ' + esc(m.telefon) : ''}</option>`).join('');

  modalAc(`
    <div class="modal-bas"><h3>${duzenle ? 'Kaydı düzenle — ' + esc(k.no) : 'Yeni kayıt'}</h3><button class="modal-kapat" onclick="A.modalKapat()" aria-label="Kapat">×</button></div>
    <form id="formKayit" class="modal-govde">
      <fieldset class="alan-grup" ${duzenle ? 'disabled' : ''}>
        <legend>Müşteri</legend>
        <div class="satir-2">
          <label>Müşteri<select id="kMusteri"><option value="yeni">+ Yeni müşteri</option>${musteriSecenekleri}</select></label>
          <label>Telefon (yeni müşteri)<input id="kMusteriTel" placeholder="05xx xxx xx xx"></label>
        </div>
        <label>Ad soyad (yeni müşteri)<input id="kMusteriAd" placeholder="Müşteri adı soyadı"></label>
      </fieldset>

      <fieldset class="alan-grup" ${duzenle ? 'disabled' : ''}>
        <legend>Elbise ve tür</legend>
        ${elbiseSecenekleri ? '' : '<div class="uyari-kutu altin">Önce <strong>Elbiseler</strong> bölümünden envantere elbise ekleyin.</div>'}
        <label>Elbise<select id="kElbise" ${elbiseSecenekleri ? '' : 'disabled'}><option value="">Seçin…</option>${elbiseSecenekleri}</select></label>
        <div class="onay-kutu" id="kTurlar">
          <label style="display:inline-flex;align-items:center;gap:6px;margin:0;font-weight:600;color:var(--metin)"><input type="radio" name="kt" value="kiralik" id="ktKiralik" style="width:auto;margin:0"> Kiralık</label>
          <label style="display:inline-flex;align-items:center;gap:6px;margin:0 0 0 16px;font-weight:600;color:var(--metin)"><input type="radio" name="kt" value="satis" id="ktSatis" style="width:auto;margin:0"> Satış</label>
        </div>
      </fieldset>

      <fieldset class="alan-grup">
        <legend>Tarihler</legend>
        <div class="satir-3">
          <label>Düğün tarihi<input id="kDugun" type="date" value="${k ? esc(k.dugunTarihi || '') : ''}"></label>
          <label>Teslim tarihi<input id="kTeslim" type="date" required value="${k ? esc(k.teslimTarihi) : ''}"></label>
          <label>Teslim saati<input id="kSaat" type="time" value="${k ? esc(k.teslimSaati || '') : ''}"></label>
        </div>
        <div class="satir-2">
          <label id="kIadeAlan">İade tarihi (kiralıkta)<input id="kIade" type="date" value="${k ? esc(k.iadeTarihi || '') : ''}"></label>
          <div></div>
        </div>
      </fieldset>

      <fieldset class="alan-grup">
        <legend>Ödeme${duzenle ? '' : ' ve depozito'}</legend>
        <div class="satir-3">
          <label>Toplam tutar (₺)<input id="kToplam" type="number" min="0" step="1" required value="${k ? esc(k.toplam) : ''}"></label>
          ${duzenle ? '' : `<label>Kapora (₺)<input id="kKapora" type="number" min="0" step="1" value="0"></label>
          <label>Kapora tarihi<input id="kKaporaTarih" type="date" value="${bugunYerel()}"></label>`}
        </div>
        <div id="kKiralikPara" class="satir-3">
          <label>Depozito (₺)<input id="kDepozito" type="number" min="0" step="1" value=""></label>
          ${duzenle ? '' : `<div style="grid-column:span 2"><div class="onay-kutu" style="margin-top:26px"><input type="checkbox" id="kDepozitoAlindi"><label for="kDepozitoAlindi" style="margin:0;font-weight:500;color:var(--metin)">Depozito şimdi alındı</label></div></div>`}
        </div>
      </fieldset>

      <fieldset class="alan-grup">
        <legend>Prova günleri (isteğe bağlı)</legend>
        <div id="kProvalar">${(k ? k.provalar : []).map(p => provaSatiriHtml(p)).join('')}</div>
        <button type="button" class="btn kucuk" onclick="A.provaEkle()" style="margin-bottom:10px">+ Prova günü ekle</button>
      </fieldset>

      <div class="uyari-kutu" id="kCakisma" hidden></div>
      <label>Not<input id="kNot" value="${k ? esc(k.not || '') : ''}" placeholder="Özel istek, aksesuar vb."></label>
      <p class="hata" id="kHata" hidden></p>
      <div class="modal-alt" style="padding:14px 0 0;border:0">
        <button type="button" class="btn" onclick="A.modalKapat()">Vazgeç</button>
        <button type="submit" class="btn birincil">${duzenle ? 'Değişiklikleri kaydet' : 'Kaydı oluştur'}</button>
      </div>
    </form>`, true);

  state.provaSayaci = 0;
  const form = $('#formKayit');
  const elbiseSec = $('#kElbise');

  // düzenleme modunda tür radyosu seçili gelsin
  if (duzenle) { (k.tur === 'kiralik' ? $('#ktKiralik') : $('#ktSatis')).checked = true; }
  if (!duzenle) $('#kMusteri').value = 'yeni';

  function musteriAlanlari() {
    const yeni = $('#kMusteri').value === 'yeni';
    $('#kMusteriAd').parentElement.style.display = yeni ? '' : 'none';
    $('#kMusteriTel').parentElement.style.display = yeni ? '' : 'none';
  }
  function seciliTur() { const r = form.querySelector('input[name="kt"]:checked'); return r ? r.value : ''; }
  function elbiseUygula(ilkYukleme) {
    const opt = elbiseSec.options[elbiseSec.selectedIndex];
    if (!opt || !opt.value) { $('#kKiralikPara').hidden = true; return; }
    const kullanim = opt.dataset.kullanim;
    $('#ktKiralik').disabled = kullanim === 'satis'; $('#ktSatis').disabled = kullanim === 'kiralik';
    if (kullanim === 'kiralik') { $('#ktKiralik').checked = true; }
    else if (kullanim === 'satis') { $('#ktSatis').checked = true; }
    else if (!seciliTur()) { $('#ktKiralik').checked = true; }
    if (!duzenle) {
      const tur = seciliTur();
      $('#kToplam').value = tur === 'satis' ? (opt.dataset.satis || 0) : (opt.dataset.kiralama || 0);
      $('#kDepozito').value = opt.dataset.depozito || 0;
    }
    turUygula();
  }
  function turUygula() {
    const tur = seciliTur();
    const kiralik = tur === 'kiralik';
    const iadeAlan = $('#kIadeAlan'); if (iadeAlan) iadeAlan.style.display = kiralik ? '' : 'none';
    const kp = $('#kKiralikPara'); if (kp) kp.hidden = !kiralik;
    if ($('#kIade')) $('#kIade').required = kiralik;
  }
  let cakismaSure = null;
  function cakismaKontrol() {
    clearTimeout(cakismaSure);
    cakismaSure = setTimeout(async () => {
      const kutu = $('#kCakisma'); if (!kutu) return;
      const tur = seciliTur(), teslim = $('#kTeslim').value, iade = tur === 'kiralik' ? $('#kIade').value : '';
      if (!elbiseSec.value || !teslim || !tur) { kutu.hidden = true; return; }
      try {
        const q = new URLSearchParams({ elbiseId: elbiseSec.value, tur, teslim, iade, haric: state.duzenlenenId || '' });
        const r = await api('/cakisma?' + q);
        if (!$('#kCakisma')) return;
        if (r.cakisma) { kutu.hidden = false; kutu.className = 'uyari-kutu kirmizi'; kutu.innerHTML = `⚠ <strong>Çakışma:</strong> ${esc(r.cakisma.neden)} <span class="soluk">(Kayıt ${esc(r.cakisma.kayitNo)})</span> — bu elbise o tarihlerde başka müşteride.`; }
        else if (r.uyari) { kutu.hidden = false; kutu.className = 'uyari-kutu altin'; kutu.innerHTML = `⚠ <strong>Dikkat:</strong> bu elbise hâlâ <strong>${esc(r.uyari.musteriAd)}</strong> adlı müşteride; iadesi ${r.uyari.gecikmeGun} gün gecikmiş (kayıt ${esc(r.uyari.kayitNo)}, son iade ${tKisa(r.uyari.iadeTarihi)}). Kayıt açılabilir ama elbise geri gelmeden teslim edilemez.`; }
        else { kutu.hidden = false; kutu.className = 'uyari-kutu yesil'; kutu.textContent = '✓ Bu tarihlerde elbise müsait.'; }
      } catch { /* sessiz */ }
    }, 250);
  }

  $('#kMusteri').addEventListener('change', musteriAlanlari);
  elbiseSec.addEventListener('change', () => elbiseUygula(false));
  form.querySelectorAll('input[name="kt"]').forEach(r => r.addEventListener('change', () => {
    const opt = elbiseSec.options[elbiseSec.selectedIndex];
    if (opt && opt.value && !duzenle && opt.dataset.kullanim === 'ikisi') {
      $('#kToplam').value = seciliTur() === 'satis' ? (opt.dataset.satis || 0) : (opt.dataset.kiralama || 0);
    }
    turUygula(); cakismaKontrol();
  }));
  for (const id of ['#kTeslim', '#kIade', '#kElbise']) $(id).addEventListener('change', cakismaKontrol);
  form.addEventListener('submit', kayitGonder);

  musteriAlanlari();
  if (elbiseSec.value) elbiseUygula(duzenle); else turUygula();
  if (duzenle) { $('#kIade').required = k.tur === 'kiralik'; }
  if (elbiseSec.value && !duzenle) cakismaKontrol();
}

async function kayitGonder(ev) {
  ev.preventDefault();
  const hata = $('#kHata'); hata.hidden = true;
  const duzenle = !!state.duzenlenenId;
  const elbiseSec = $('#kElbise');
  const provalar = $$('#kProvalar .prova-satir').map(s => ({ tarih: s.querySelector('.p-tarih').value, saat: s.querySelector('.p-saat').value, not: s.querySelector('.p-not').value.trim() })).filter(p => p.tarih);
  const tur = (document.querySelector('#formKayit input[name="kt"]:checked') || {}).value || '';
  try {
    if (duzenle) {
      await api('/kayitlar/' + state.duzenlenenId, { method: 'PUT', body: {
        dugunTarihi: $('#kDugun').value, teslimTarihi: $('#kTeslim').value, teslimSaati: $('#kSaat').value, iadeTarihi: tur === 'kiralik' ? $('#kIade').value : '',
        toplam: Number($('#kToplam').value || 0), depozitoTutari: $('#kDepozito') ? Number($('#kDepozito').value || 0) : undefined, provalar, not: $('#kNot').value.trim()
      } });
      const id = state.duzenlenenId;
      modalKapat(); bildir('Kayıt güncellendi.'); await veriYenile(); ciz(); A.detayAc(id);
      return;
    }
    const gövde = {
      elbiseId: elbiseSec.value, tur,
      dugunTarihi: $('#kDugun').value, teslimTarihi: $('#kTeslim').value, teslimSaati: $('#kSaat').value,
      iadeTarihi: tur === 'kiralik' ? $('#kIade').value : '',
      toplam: Number($('#kToplam').value || 0), kapora: Number($('#kKapora').value || 0), kaporaTarihi: $('#kKaporaTarih').value,
      depozitoTutari: tur === 'kiralik' ? Number($('#kDepozito').value || 0) : 0, depozitoAlindi: tur === 'kiralik' && $('#kDepozitoAlindi').checked,
      provalar, not: $('#kNot').value.trim()
    };
    if ($('#kMusteri').value === 'yeni') { gövde.musteriAd = $('#kMusteriAd').value.trim(); gövde.musteriTelefon = $('#kMusteriTel').value.trim(); }
    else gövde.musteriId = $('#kMusteri').value;
    if (!gövde.tur) throw new Error('Kiralık ya da satış seçin.');
    if (!gövde.elbiseId) throw new Error('Elbise seçin.');
    const yeni = await api('/kayitlar', { method: 'POST', body: gövde });
    modalKapat(); bildir('Kayıt açıldı: ' + yeni.no);
    if (yeni.uyari) bildir(`Dikkat: ${yeni.uyari.musteriAd} adlı müşterideki elbisenin iadesi ${yeni.uyari.gecikmeGun} gün gecikmiş (${yeni.uyari.kayitNo}). Elbise geri gelmeden teslim etmeyin.`);
    await veriYenile(); ciz(); A.detayAc(yeni.id);
  } catch (err) {
    hata.hidden = false; hata.textContent = err.message;
    const kutu = $('#kCakisma');
    if (err.kod === 409 && kutu) { kutu.hidden = false; kutu.className = 'uyari-kutu kirmizi'; kutu.textContent = err.message; }
  }
}

// ---------- kayıt detayı ----------
function detayAc(id) {
  const k = state.kayitlar.find(x => x.id === id);
  if (!k) { bildir('Kayıt bulunamadı (silinmiş olabilir).', true); return; }
  state.acikDetayId = id;
  const elbise = state.elbiseler.find(e => e.id === k.elbiseId);
  const kiralik = k.tur === 'kiralik';
  const aktif = ['rezerve', 'hazir', 'teslim'].includes(k.durum);
  const d = k.depozito;
  const sahip = state.ben.rol === 'sahip';

  let depKutu = '';
  if (kiralik && d) {
    if (!d.alindi) depKutu = (k.durum === 'iade' && (d.hasarKesintisi || 0) > 0)
      ? `<div class="bilgi-kutu"><div class="etiket">Depozito (alınmadı)</div><div class="deger">—</div><div class="alt">hasar bedeli <strong>${para(d.hasarKesintisi)}</strong> borç olarak yazıldı${d.hasarNotu ? ' · ' + esc(d.hasarNotu) : ''} · tahsil edilince kazanca girer</div></div>`
      : `<div class="bilgi-kutu"><div class="etiket">Depozito</div><div class="deger">${para(d.tutar)}</div><div class="alt">henüz alınmadı</div></div>`;
    else if (!d.kapanisTarihi) depKutu = `<div class="bilgi-kutu"><div class="etiket">Depozito</div><div class="deger">${para(d.tutar)}</div><div class="alt">alındı · ${tKisa(d.alimTarihi)} · elbise dönünce kapanacak</div></div>`;
    else depKutu = `<div class="bilgi-kutu"><div class="etiket">Depozito (${tKisa(d.kapanisTarihi)} kapanış)</div><div class="deger">${para(d.tutar)}</div><div class="alt">iade edilen: <strong>${para(d.iadeTutari)}</strong>${d.hasarKesintisi ? ` · hasar kesintisi: <strong>${para(d.hasarKesintisi)}</strong>` : ' · kesinti yok'}${d.hasarNotu ? ' · ' + esc(d.hasarNotu) : ''}</div></div>`;
  }

  const islemler = [];
  if (k.durum === 'rezerve') islemler.push(`<button class="btn" onclick="A.durumIlerlet('${k.id}','hazir')">Hazır işaretle</button>`);
  if (['rezerve', 'hazir'].includes(k.durum)) islemler.push(`<button class="btn yesil" onclick="A.durumIlerlet('${k.id}','teslim')">Teslim et</button>`);
  if (aktif && kiralik && d && !d.alindi) islemler.push(`<button class="btn" onclick="A.depozitoAl('${k.id}')">Depozito al (${para(d.tutar)})</button>`);
  if (kiralik && k.durum === 'teslim') islemler.push(`<button class="btn yesil" onclick="A.iadeFormuAc('${k.id}')">İade al</button>`);
  if (aktif) islemler.push(`<button class="btn" onclick="A.duzenleAc('${k.id}')">Düzenle</button>`);
  if (aktif) islemler.push(`<button class="btn tehlike" onclick="A.iptalEt('${k.id}')">Vazgeçti (iptal)</button>`);
  islemler.push(`<button class="btn" onclick="A.sozlesmeYazdir('${k.id}')">🖨 Sözleşme yazdır</button>`);
  if (sahip) islemler.push(`<button class="btn tehlike" onclick="A.kayitSil('${k.id}')">Sil</button>`);

  modalAc(`
    <div class="modal-bas"><h3>${esc(k.no)} ${durumRozet(k)}</h3><button class="modal-kapat" onclick="A.modalKapat()" aria-label="Kapat">×</button></div>
    <div class="modal-govde detay">
      <div class="detay-izgara">
        <div class="bilgi-kutu"><div class="etiket">Müşteri</div><div class="deger">${esc(k.musteriAd)}</div><div class="alt">${esc(k.musteriTelefon || 'telefon yok')}</div></div>
        <div class="bilgi-kutu"><div class="etiket">Elbise · ${TUR_ADI[k.tur]}</div><div class="deger">${esc(k.elbiseAd)}</div><div class="alt">${esc(k.elbiseKod)}${k.elbiseBeden ? ' · ' + esc(k.elbiseBeden) + ' beden' : ''}${elbise ? ' · ' + (elbise.tur === 'gelinlik' ? 'Gelinlik' : 'Abiye') : ''}</div></div>
        <div class="bilgi-kutu"><div class="etiket">Düğün</div><div class="deger">${k.dugunTarihi ? tKisa(k.dugunTarihi) : '—'}</div></div>
        <div class="bilgi-kutu"><div class="etiket">${kiralik ? 'Teslim / İade' : 'Teslim'}</div><div class="deger">${tKisa(k.teslimTarihi)}${kiralik ? ' → ' + tKisa(k.iadeTarihi) : ''}</div><div class="alt">${k.teslimSaati ? 'Saat ' + esc(k.teslimSaati) : ''}${k.iadeAlinmaTarihi ? ' · iade alındı: ' + tKisa(k.iadeAlinmaTarihi) : ''}</div></div>
      </div>

      <div class="para-ozet">
        <div class="bilgi-kutu"><div class="etiket">Toplam</div><div class="deger buyuk">${para(k.toplam)}</div></div>
        <div class="bilgi-kutu"><div class="etiket">Ödenen</div><div class="deger buyuk">${para(k.odenen)}</div></div>
        <div class="bilgi-kutu ${k.kalan > 0 && k.durum !== 'iptal' ? 'kalan-var' : ''}"><div class="etiket">Kalan</div><div class="deger buyuk">${k.durum === 'iptal' ? '—' : para(k.kalan)}</div>${k.durum === 'iptal' ? '<div class="alt">vazgeçti, kalan silindi</div>' : ''}</div>
      </div>
      ${kiralik && d ? `<div class="para-ozet" style="grid-template-columns:1fr">${depKutu}</div>` : ''}
      ${k.durum === 'iptal' && k.iptal ? `<div class="uyari-kutu altin">Müşteri ${tKisa(k.iptal.tarih)} tarihinde vazgeçti${k.iptal.neden ? ': ' + esc(k.iptal.neden) : ''}. Alınan kapora <strong>${para(k.iptal.kaporaKaldi)}</strong> mağazada kaldı.</div>` : ''}

      <div class="islem-satiri">${islemler.join('')}</div>

      ${k.durum !== 'iptal' && k.kalan > 0 ? `
        <h4>Tahsilat ekle (kalan: ${para(k.kalan)})</h4>
        <div class="satir-form">
          <label>Tutar (₺)<input id="tTutar" type="number" min="1" step="1" value="${k.kalan}"></label>
          <label>Tür<select id="tTur"><option value="taksit">Taksit</option><option value="teslim">Teslimde ödeme</option><option value="kapora">Kapora</option></select></label>
          <label>Tarih<input id="tTarih" type="date" value="${bugunYerel()}"></label>
          <label>Not<input id="tNot" placeholder="Nakit, kart, havale…"></label>
          <button class="btn birincil" onclick="A.tahsilatEkle('${k.id}')">Ekle</button>
        </div>` : ''}

      <h4>Tahsilatlar (${k.tahsilatlar.length})</h4>
      ${k.tahsilatlar.length ? `<div class="tablo-sar"><table class="tablo"><thead><tr><th>Tarih</th><th>Tür</th><th>Not</th><th>Kim</th><th class="sag">Tutar</th></tr></thead><tbody>
        ${k.tahsilatlar.map(t => `<tr><td>${tKisa(t.tarih)}</td><td>${TAH_KISA[t.tur] || t.tur}</td><td class="soluk">${esc(t.not || '—')}</td><td class="soluk">${esc(t.kim || '')}</td><td class="sag"><span class="para yesil">${para(t.tutar)}</span></td></tr>`).join('')}
      </tbody></table></div>` : '<div class="bos">Henüz tahsilat girilmemiş.</div>'}

      <h4>Prova günleri (${k.provalar.length})</h4>
      ${k.provalar.length ? `<ul class="mini-liste">${k.provalar.map((p, i) => `<li><span class="tarih-kutu">${tKisa(p.tarih)}${p.saat ? '<br>' + esc(p.saat) : ''}</span>
        <span class="buyu ${p.yapildi ? 'yapildi' : ''}">${esc(p.not || 'Prova')}</span>
        <button class="btn kucuk" onclick="A.provaYapildi('${k.id}',${i})">${p.yapildi ? 'Yapılmadı işaretle' : 'Yapıldı ✓'}</button></li>`).join('')}</ul>` : '<div class="bos">Prova günü eklenmemiş.</div>'}

      ${k.not ? `<h4>Not</h4><div class="uyari-kutu altin">${esc(k.not)}</div>` : ''}
      <div class="alt-satir" style="margin-top:10px">Açan: ${esc(k.olusturan || '—')} · ${tKisa((k.olusturma || '').slice(0, 10))}</div>
    </div>`, true);
}

// iade formu (kendi modalı — detayın üstüne)
function iadeFormuAc(id) {
  const k = state.kayitlar.find(x => x.id === id);
  if (!k) return;
  const d = k.depozito || { tutar: 0, alindi: false };
  modalAc(`
    <div class="modal-bas"><h3>İade al — ${esc(k.no)}</h3><button class="modal-kapat" onclick="A.modalKapat()" aria-label="Kapat">×</button></div>
    <div class="modal-govde">
      <p style="margin-top:0"><strong>${esc(k.musteriAd)}</strong> — ${esc(k.elbiseAd)}<br><span class="soluk">Son iade günü: ${tKisa(k.iadeTarihi)}</span></p>
      ${d.alindi ? `<div class="satir-2">
        <label>Hasar / leke kesintisi (₺)<input id="iKesinti" type="number" min="0" max="${d.tutar}" step="1" value="0"></label>
        <label>Kesinti notu<input id="iNot" placeholder="ör. etekte yırtık, kalıcı leke"></label>
      </div>
      <div class="uyari-kutu altin" id="iHesap">Depozito ${para(d.tutar)} · kesinti yok → müşteriye <strong>${para(d.tutar)}</strong> iade edilir.</div>` : `<div class="uyari-kutu altin">Depozito alınmamış. Hasar varsa kesinti tutarı borç olarak kayda eklenir (ödenmiş sayılmaz); tahsil edince kazanca girer. Yoksa 0 bırakın.</div>
      <div class="satir-2"><label>Hasar kesintisi (₺)<input id="iKesinti" type="number" min="0" step="1" value="0"></label><label>Kesinti notu<input id="iNot"></label></div>`}
      <label>Teslim alma tarihi<input id="iTarih" type="date" value="${bugunYerel()}"></label>
      ${k.kalan > 0 ? `<div class="uyari-kutu kirmizi">Dikkat: kayıtta <strong>${para(k.kalan)}</strong> kalan borç var. İade kaydı kapatır, borç alacak listesinde kalır.</div>` : ''}
      <p class="hata" id="iHata" hidden></p>
      <div class="modal-alt" style="padding:14px 0 0;border:0">
        <button class="btn" onclick="A.modalKapat();A.detayAc('${k.id}')">Vazgeç</button>
        <button class="btn yesil" onclick="A.iadeKaydet('${k.id}')">İadeyi kaydet</button>
      </div>
    </div>`);
  const hesapla = () => {
    const kutu = $('#iHesap'); if (!kutu || !d.alindi) return;
    const kk = Math.min(d.tutar, Math.max(0, Number($('#iKesinti').value) || 0));
    kutu.innerHTML = `Depozito ${para(d.tutar)} · kesinti ${para(kk)} → müşteriye <strong>${para(d.tutar - kk)}</strong> iade edilir.`;
  };
  $('#iKesinti').addEventListener('input', hesapla);
}

// ---------- sözleşme ----------
function sozlesmeHtml(k) {
  const elbise = state.elbiseler.find(e => e.id === k.elbiseId) || {};
  const kiralik = k.tur === 'kiralik';
  const d = k.depozito;
  const ayar = state.ayarlar || {};
  const magaza = ayar.magazaAdi || state.magazaAdi || 'Beyaz Düş';
  const ekNotlar = [k.not, ayar.sozlesmeNotu].filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('');
  return `
  <div class="sozlesme">
    <h1>${esc(magaza).toUpperCase()} — ${kiralik ? 'GELİNLİK / ABİYE KİRALAMA SÖZLEŞMESİ' : 'GELİNLİK / ABİYE SATIŞ SÖZLEŞMESİ'}</h1>
    <div class="soz-alt">Sözleşme No: ${esc(k.no)} · Düzenleme tarihi: ${tGunlu(bugunYerel())}</div>
    <table>
      <tr><th>Mağaza</th><td>${esc(magaza)}</td></tr>
      <tr><th>Müşteri</th><td>${esc(k.musteriAd)}${k.musteriTelefon ? ' · Tel: ' + esc(k.musteriTelefon) : ''}</td></tr>
      <tr><th>Ürün</th><td>${esc(k.elbiseKod)} · ${esc(k.elbiseAd)}${k.elbiseBeden ? ' · ' + esc(k.elbiseBeden) + ' beden' : ''}${elbise.tur ? ' · ' + (elbise.tur === 'gelinlik' ? 'Gelinlik' : 'Abiye') : ''}</td></tr>
      ${k.dugunTarihi ? `<tr><th>Düğün tarihi</th><td>${tKisa(k.dugunTarihi)}</td></tr>` : ''}
      <tr><th>${kiralik ? 'Teslim tarihi' : 'Teslim tarihi'}</th><td>${tKisa(k.teslimTarihi)}${k.teslimSaati ? ' saat ' + esc(k.teslimSaati) : ''}</td></tr>
      ${kiralik ? `<tr><th>İade tarihi</th><td>${tKisa(k.iadeTarihi)}</td></tr>` : ''}
      <tr><th>Toplam bedel</th><td>${para(k.toplam)}</td></tr>
      <tr><th>Alınan kapora</th><td>${para(k.tahsilatlar.filter(t => t.tur === 'kapora').reduce((a, t) => a + t.tutar, 0))} · Ödenen toplam: ${para(k.odenen)} · Kalan: ${para(k.kalan)}</td></tr>
      ${kiralik && d ? `<tr><th>Depozito</th><td>${para(d.tutar)}${d.alindi ? ' (alındı)' : ' (teslimde alınacak)'}</td></tr>` : ''}
    </table>
    <ol>
      <li><strong>Konu.</strong> Mağaza, yukarıda nitelikleri yazılı ürünü (elbiseyi) müşteriye ${kiralik ? 'kiralar' : 'satar'}. Müşteri ürünün özelliklerini ve bedelini bilerek bu sözleşmeyi kabul eder.</li>
      ${kiralik ? `
      <li><strong>Süre ve teslim.</strong> Ürün, teslim tarihinde müşteriye kontrol edilerek teslim edilir; iade tarihinde mağazaya geri getirilir. Müşteri ürünü teslim alırken incelemekle yükümlüdür; teslimden sonra oluşan yırtık, yanık, kalıcı leke, eksik aksesuar ve kayıptan sorumludur.</li>
      <li><strong>Depozito.</strong> Müşteri ${d ? para(d.tutar) : 'yukarıda yazılı tutarda'} depozito verir. Ürün sağlam, temiz ve hasarsız olarak iade edildiğinde depozito tamamen geri ödenir. Hasar, kalıcı leke, eksik parça veya kayıp halinde onarım, temizleme ya da temin bedeli depozitodan düşülür; kalan tutar müşteriye iade edilir. Depozito zararı karşılamazsa fark müşteriden tahsil edilir.</li>` : `
      <li><strong>Teslim.</strong> Ürün, teslim tarihinde müşteriye kontrol edilerek satılır ve teslim edilir. Teslimden sonra ürün müşterinin mülkiyetindedir; beden, boy gibi kişisel nedenlerle iade veya değişim yapılmaz.</li>`}
      <li><strong>Bedel ve ödeme.</strong> Toplam bedel ${para(k.toplam)}'dir. Müşteri ${para(k.tahsilatlar.filter(t => t.tur === 'kapora').reduce((a, t) => a + t.tutar, 0))} kapora vermiştir. Kalan ${para(k.kalan)} teslimde ya da taraflarca kararlaştırılan taksitlerle ödenir.</li>
      <li><strong>Cayma (vazgeçme).</strong> Müşteri siparişten cayarsa alınan kapora iade edilmez ve mağazada kalır.${kiralik ? ' Bu durumda alınmış depozito müşteriye iade edilir.' : ''} Mağaza, elbisenin başka bir müşteriye verilmesi nedeniyle uğradığı zararı talep etme hakkını saklı tutar.</li>
      ${kiralik ? `<li><strong>Kullanım.</strong> Ürün yalnız amacına uygun kullanılır; üçüncü kişiye devredilemez, dar gelirlerse tadilat edilmeden önce mağazaya haber verilir.</li>` : ''}
      <li><strong>Ek şartlar.</strong> ${ekNotlar ? `<ul>${ekNotlar}</ul>` : 'Taraflarca ayrıca kararlaştırılan ek şart yoktur.'}</li>
      <li><strong>Yürürlük.</strong> Bu sözleşme iki nüsha düzenlenmiş olup taraflarca okunup imzalanmıştır. Taraflar önce iyi niyetle görüşür; anlaşmazlık halinde yetkili mahkeme mağazanın bulunduğu yer mahkemeleridir.</li>
    </ol>
    <div class="imza"><div>MAĞAZA YETKİLİSİ<br>${esc(magaza)}<br><br>Ad soyad / İmza</div><div>MÜŞTERİ<br><br><br>${esc(k.musteriAd)} / İmza</div></div>
  </div>`;
}
function sozlesmeYazdir(id) {
  const k = state.kayitlar.find(x => x.id === id);
  if (!k) return;
  $('#yazdirma').innerHTML = sozlesmeHtml(k);
  document.body.classList.add('yazdir');
  const temizle = () => { document.body.classList.remove('yazdir'); $('#yazdirma').innerHTML = ''; window.removeEventListener('afterprint', temizle); };
  window.addEventListener('afterprint', temizle);
  setTimeout(() => { window.print(); setTimeout(temizle, 1500); }, 60);
}

// ---------- global işlemler (inline onclick) ----------
const A = {
  modalKapat, detayAc, iadeFormuAc, sozlesmeYazdir, onayla,
  git,
  yeniKayitAc: () => { if (!state.elbiseler.length) { bildir('Önce Elbiseler bölümünden envantere bir elbise ekleyin.', true); return; } yeniKayitAc(); },
  duzenleAc: id => yeniKayitAc(id),
  elbiseFormuAc, musteriFormuAc,
  provaEkle: () => { $('#kProvalar').insertAdjacentHTML('beforeend', provaSatiriHtml()); },
  musteriKayitlari: ad => { state.filtre = 'tumu'; state.arama = ad; git('kayitlar'); },

  elbiseSil(id) {
    onayAc('Elbiseyi sil', 'Bu elbiseyi silmek istediğinize emin misiniz?', 'Sil', async () => {
      try { await api('/elbiseler/' + id, { method: 'DELETE' }); bildir('Elbise silindi.'); git(state.sekme); }
      catch (e) { bildir(e.message, true); }
    }, true);
  },
  durumIlerlet(id, durum) {
    if (durum !== 'teslim') return durumKaydet(id, durum);
    const k = state.kayitlar.find(x => x.id === id);
    const bugun = bugunYerel();
    const gec = k ? state.kayitlar.find(x => x.id !== k.id && x.elbiseId === k.elbiseId && x.tur === 'kiralik' && x.durum === 'teslim' && x.iadeTarihi && x.iadeTarihi < bugun) : null;
    const ek = gec ? `<br><br><strong>Dikkat:</strong> bu elbise ${esc(gec.musteriAd)} adlı müşterideki kayıtta (${esc(gec.no)}) hâlâ teslimde görünüyor; iadesi ${gunFarki(gec.iadeTarihi)} gün gecikmiş. Elbise geri gelmediyse teslim etmeyin.` : '';
    onayAc('Teslim et', `<strong>${esc(k ? k.musteriAd : '')}</strong> — ${esc(k ? k.elbiseAd : '')} müşteriye teslim ediliyor olarak işaretlensin mi?${ek}`, 'Teslim et', () => durumKaydet(id, durum));
  },
  async depozitoAl(id) {
    try { await api(`/kayitlar/${id}/depozito-al`, { method: 'POST', body: { tarih: bugunYerel() } }); bildir('Depozito alındı.'); await veriYenile(); ciz(); detayAc(id); }
    catch (e) { bildir(e.message, true); }
  },
  async tahsilatEkle(id) {
    const tutar = Number($('#tTutar').value);
    try {
      if (!tutar || tutar <= 0) throw new Error('Tutar girin.');
      await api(`/kayitlar/${id}/tahsilat`, { method: 'POST', body: { tutar, tur: $('#tTur').value, tarih: $('#tTarih').value, not: $('#tNot').value.trim() } });
      bildir('Tahsilat eklendi: ' + para(tutar)); await veriYenile(); ciz(); detayAc(id);
    } catch (e) { bildir(e.message, true); }
  },
  async provaYapildi(id, sira) {
    const k = state.kayitlar.find(x => x.id === id); if (!k) return;
    const provalar = k.provalar.map((p, i) => i === sira ? { ...p, yapildi: !p.yapildi } : p);
    try { await api('/kayitlar/' + id, { method: 'PUT', body: { provalar } }); await veriYenile(); ciz(); detayAc(id); }
    catch (e) { bildir(e.message, true); }
  },
  async iadeKaydet(id) {
    const kesinti = Number($('#iKesinti').value || 0);
    try {
      const r = await api(`/kayitlar/${id}/iade`, { method: 'POST', body: { hasarKesintisi: kesinti, hasarNotu: $('#iNot').value.trim(), tarih: $('#iTarih').value } });
      const d = r.depozito;
      let mesaj = 'İade alındı.';
      if (d && d.alindi) mesaj += ` Depozito iadesi: ${para(d.iadeTutari)}${d.hasarKesintisi ? ' · kesinti: ' + para(d.hasarKesintisi) : ''}`;
      else if (d && d.hasarKesintisi > 0) mesaj += ` Hasar bedeli ${para(d.hasarKesintisi)} borç olarak yazıldı; tahsil edince kazanca girer (kalan ${para(r.kalan)}).`;
      bildir(mesaj);
      await veriYenile(); ciz(); detayAc(id);
    } catch (e) {
      const h = $('#iHata'); if (h) { h.hidden = false; h.textContent = e.message; } else bildir(e.message, true);
    }
  },
  iptalEt(id) {
    const k = state.kayitlar.find(x => x.id === id); if (!k) return;
    const kap = k.tahsilatlar.reduce((a, t) => a + t.tutar, 0);
    onayAc('Müşteri vazgeçti mi?',
      `Kayıt <strong>vazgeçti (iptal)</strong> olarak kapatılsın mı? Alınan <strong>${para(kap)}</strong> (kapora) mağazada kalır.${k.depozito && k.depozito.alindi ? '<br>Alınmış depozito (' + para(k.depozito.tutar) + ') iade edilmiş sayılır.' : ''}${k.durum === 'teslim' ? '<br><br><strong>Dikkat:</strong> elbise müşteriye teslim edilmiş görünüyor. Elbise geri gelmediyse önce “İade al” yapın.' : ''}`,
      'Vazgeçti olarak kapat', async () => {
        try { await api(`/kayitlar/${id}/iptal`, { method: 'POST', body: { tarih: bugunYerel(), neden: '' } }); bildir('Kayıt vazgeçti olarak kapatıldı. Kapora mağazada kaldı.'); await veriYenile(); ciz(); detayAc(id); }
        catch (e) { bildir(e.message, true); }
      }, true);
  },
  kayitSil(id) {
    onayAc('Kaydı sil', 'Bu kayıt kalıcı olarak silinsin mi? (Geri alma yalnız yedek dosyasından olur.)', 'Sil', async () => {
      try { await api('/kayitlar/' + id, { method: 'DELETE' }); modalKapat(); bildir('Kayıt silindi.'); await veriYenile(); ciz(); }
      catch (e) { bildir(e.message, true); }
    }, true);
  }
};

async function durumKaydet(id, durum) {
  try { await api(`/kayitlar/${id}/durum`, { method: 'POST', body: { durum } }); bildir(durum === 'teslim' ? 'Teslim edildi.' : 'Hazır olarak işaretlendi.'); await veriYenile(); ciz(); detayAc(id); }
  catch (e) { bildir(e.message, true); }
}
window.A = A;

// Ayarlar formları (render sonrası bağlanır: icerik click/submit delegasyonu)
$('#icerik').addEventListener('submit', async ev => {
  if (ev.target.id === 'formAyar') {
    ev.preventDefault();
    try { state.ayarlar = await api('/ayarlar', { method: 'PUT', body: { magazaAdi: $('#aAd').value.trim(), sozlesmeNotu: $('#aNot').value.trim() } }); state.magazaAdi = state.ayarlar.magazaAdi; $('#magazaAdi').textContent = state.magazaAdi; bildir('Ayarlar kaydedildi.'); }
    catch (e) { bildir(e.message, true); }
  }
  if (ev.target.id === 'formPin') {
    ev.preventDefault();
    const h = $('#pHata'); h.hidden = true;
    if ($('#pYeni').value !== $('#pYeni2').value) { h.hidden = false; h.textContent = 'Yeni şifreler aynı değil.'; return; }
    try { await api('/ayarlar/pin', { method: 'POST', body: { mevcut: $('#pMevcut').value.trim(), yeni: $('#pYeni').value.trim() } }); $('#pMevcut').value = $('#pYeni').value = $('#pYeni2').value = ''; bildir('Şifre değiştirildi.'); }
    catch (e) { h.hidden = false; h.textContent = e.message; }
  }
});

baslat();
