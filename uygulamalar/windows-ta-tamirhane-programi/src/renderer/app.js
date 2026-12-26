// Tamirhane arayüzü — vanilla JS, Electron köprüsü window.api

// ---------------- Yardımcılar ----------------
const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#039;');

const tl = (n) => (Number(n) || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₺';
const plakaNormu = (p) => String(p || '').trim().toLocaleUpperCase('tr-TR').replace(/[\s\-_.]/g, '');

const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

function gunKisa(g) { // 'YYYY-MM-DD' -> 'DD.MM.YYYY'
  if (!g) return '—';
  const s = String(g).slice(0, 10).split('-');
  return s.length === 3 ? `${s[2]}.${s[1]}.${s[0]}` : String(g);
}
function kisaTarih(iso) { // 'YYYY-MM-DDTHH:MM:SS'
  if (!iso) return '—';
  const t = String(iso).slice(11, 16);
  return gunKisa(iso) + (t ? ' ' + t : '');
}
function uzunTarih(gun) {
  const [y, a, g] = String(gun).split('-').map(Number);
  const d = new Date(y, a - 1, g);
  return `${g} ${AYLAR[a - 1]} ${y} ${GUNLER[d.getDay()]}`;
}
function buAyStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function iki(n) { return String(n).padStart(2, '0'); }

// ---------------- Durum ----------------
const S = {
  d: null,
  ekran: 'bugun',
  isId: null,
  girisPlaka: '',
  girisSonuc: null,
  islerFiltre: 'acik',
  islerArama: '',
  stokArama: '',
  raporYilAy: '',      // '' = bu ay
  raporAyVeri: null,
  modal: null,
  odakPlaka: false
};

const $kok = document.getElementById('kok');
const $yan = document.getElementById('yanmenu');
const $modal = document.getElementById('modalKok');
const $toast = document.getElementById('toast');
const $ustSag = document.getElementById('ustSag');

async function cagir(metot, ...args) {
  const r = await window.api.cagir(metot, ...args);
  if (!r.ok) throw new Error(r.hata || 'İşlem yapılamadı.');
  return r.sonuc;
}

function bildir(mesaj, tur = 'ok') {
  const el = document.createElement('div');
  el.className = 'toast-oge' + (tur === 'hata' ? ' hata' : tur === 'bilgi' ? ' bilgi' : '');
  el.textContent = mesaj;
  $toast.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; }, 3200);
  setTimeout(() => el.remove(), 3600);
}

async function yenile() {
  const r = await window.api.durum();
  if (!r.ok) { bildir(r.hata || 'Veriler okunamadı.', 'hata'); return; }
  S.d = r.sonuc;
  yanCiz();
  ekranCiz();
}

function aracBul(id) { return S.d.veri.araclar.find(a => a.id === id) || null; }
function ustaSecenekleri(secili, ilkBos = true) {
  const ustalar = S.d.veri.ustalar.filter(u => u.aktif || u.id === secili);
  return (ilkBos ? '<option value="">— Usta seçin —</option>' : '') +
    ustalar.map(u => `<option value="${esc(u.id)}" ${u.id === secili ? 'selected' : ''}>${esc(u.ad)}${u.rol === 'cirak' ? ' (çırak)' : ''}</option>`).join('');
}
function durumRozeti(durum) {
  return `<span class="rozet d-${esc(durum)}">${esc(S.d.durumlar[durum] || durum)}</span>`;
}

// ---------------- Yan menü ve üst bar ----------------
function yanCiz() {
  const d = S.d;
  const acikSayi = d.veri.isler.filter(i => i.durum !== 'teslim').length;
  const uyariSayi = d.uyarilar.length;
  const borcToplam = d.borclar.reduce((t, b) => t + b.kalan, 0);
  const bakimSayi = d.bakim.length;
  const oge = (id, simge, ad, sayi, uyari) => `
    <button class="menu-oge ${S.ekran === id || (id === 'isler' && S.ekran === 'is') ? 'secili' : ''}" data-a="git" data-ekran="${id}">
      <span class="simge">${simge}</span><span>${ad}</span>
      ${sayi != null && sayi !== '' ? `<span class="sayi ${uyari ? 'uyari' : ''}">${sayi}</span>` : ''}
    </button>`;
  $yan.innerHTML =
    oge('bugun', '🏠', 'Bugün', bakimSayi ? bakimSayi : null, false) +
    oge('giris', '🚗', 'Yeni Giriş', null) +
    oge('isler', '🔧', 'İş Emirleri', acikSayi, false) +
    oge('stok', '📦', 'Stok', uyariSayi || null, uyariSayi > 0) +
    oge('borclar', '₺', 'Borçlar', borcToplam > 0 ? '' : null) +
    oge('rapor', '📊', 'Raporlar', null) +
    oge('ayarlar', '⚙', 'Ayarlar', null);

  const bugun = d.bugun;
  $ustSag.innerHTML = `<span>${esc(uzunTarih(bugun))}</span><span>Bugün giren: <b>${esc(tl(d.gunluk.tahsilat))}</b></span>`;
}

// ---------------- Ekran yönlendirme ----------------
function ekranCiz() {
  if (!S.d) return;
  const fn = EKRANLAR[S.ekran] || EKRANLAR.bugun;
  const kaydirma = $kok.scrollTop;
  $kok.innerHTML = fn();
  if (S.ekran !== 'is') $kok.scrollTop = 0; else $kok.scrollTop = kaydirma > 0 ? Math.min(kaydirma, $kok.scrollHeight) : 0;
  if (S.odakPlaka) {
    S.odakPlaka = false;
    const inp = document.getElementById('plakaGiris');
    if (inp) { inp.focus(); const v = inp.value; inp.value = ''; inp.value = v; }
  }
}

function git(ekran, isId) {
  S.ekran = ekran;
  S.isId = isId || null;
  ekranCiz();
  yanCiz();
}

// ---------------- EKRAN: Bugün ----------------
function isMiniSatir(is) {
  const a = aracBul(is.aracId) || {};
  const h = S.d.hesapMap[is.id] || {};
  const usta = is.ustaId ? (S.d.veri.ustalar.find(u => u.id === is.ustaId) || {}).ad : '';
  // NUMEX-DÜZELTME (2026-12-26): Bugün ekranındaki dar sol kolonda is-satir'ın sabit sütunları şikâyete 30 px bırakıp yazıyı kırpıyordu; satırı esnek düzene çevirdim.
  const borc = h.kalan > 0.004;
  return `
    <div class="mini-satir" data-a="isAc" data-id="${esc(is.id)}">
      <span class="plaka">${esc(a.plaka || '—')}</span>
      <div class="orta">
        <div class="ust"><b>${esc(a.sahipAd || 'Sahip yok')}</b>${usta ? '<span class="kucuk-yazi">' + esc(usta) + '</span>' : ''} ${durumRozeti(is.durum)}</div>
        <div class="sikayet tek-satir">${esc(is.sikayet)}</div>
      </div>
      <div class="sag-blok">
        <div class="para">${esc(tl(h.toplam))}</div>
        <div class="para kucuk-yazi ${borc ? 'kirmizi' : 'yesil'}">${borc ? esc(tl(h.kalan)) + ' borç' : 'Ödendi'}</div>
      </div>
    </div>`;
}

function ekranBugun() {
  const d = S.d;
  const acik = d.veri.isler.filter(i => i.durum !== 'teslim');
  const borcToplam = d.borclar.reduce((t, b) => t + b.kalan, 0);
  const gruplu = ['bekliyor', 'yapiliyor', 'parca_bekliyor', 'hazir']
    .map(durum => ({ durum, liste: acik.filter(i => i.durum === durum) }))
    .filter(g => g.liste.length);

  return `
    <h1 class="baslik">Bugün</h1>
    <p class="altbaslik">${esc(uzunTarih(d.bugun))}</p>

    <div class="ozet-izgara">
      <div class="ozet-kart turuncu">
        <span class="etiket">Bugün giren para</span>
        <span class="deger">${esc(tl(d.gunluk.tahsilat))}</span>
        <span class="alt">${d.gunluk.odemeler.length} tahsilat</span>
      </div>
      <div class="ozet-kart">
        <span class="etiket">Açık iş</span>
        <span class="deger">${acik.length}</span>
        <span class="alt">${d.veri.isler.filter(i => i.durum === 'hazir').length} tanesi hazır</span>
      </div>
      <div class="ozet-kart kirmizi">
        <span class="etiket">Toplam alacak</span>
        <span class="deger">${esc(tl(borcToplam))}</span>
        <span class="alt">${d.borclar.length} işte borç var</span>
      </div>
      <div class="ozet-kart amber">
        <span class="etiket">Azalan parça</span>
        <span class="deger">${d.uyarilar.length}</span>
        <span class="alt">stok uyarısı</span>
      </div>
      <div class="ozet-kart ${d.bakim.length ? 'kirmizi' : 'yesil'}">
        <span class="etiket">Bakım zamanı</span>
        <span class="deger">${d.bakim.length}</span>
        <span class="alt">araç hatırlatması</span>
      </div>
    </div>

    <div class="ikikol">
      <div class="kart">
        <div class="bolum-basligi" style="margin-top:0">
          <h2>Açık işler</h2>
          <div class="bosluk"></div>
          <button class="btn kucuk koyu" data-a="git" data-ekran="giris">+ Yeni giriş</button>
        </div>
        ${gruplu.length ? gruplu.map(g => `
          <div class="bolum-basligi" style="margin:14px 0 4px">
            ${durumRozeti(g.durum)} <span class="kucuk-yazi">${g.liste.length} iş</span>
          </div>
          ${g.liste.map(isMiniSatir).join('')}
        `).join('') : `<div class="bos"><div class="buyuk">🔧</div>Şu an açık iş yok.<br>Yeni gelen araç için <b>Yeni Giriş</b>'ten başla.</div>`}
      </div>

      <div>
        <div class="kart">
          <div class="bolum-basligi" style="margin-top:0"><h2>Bakım zamanı gelenler</h2></div>
          ${d.bakim.length ? d.bakim.map(b => `
            <div class="liste-satir">
              <div class="buyume">
                <div><span class="plaka">${esc(b.plaka)}</span> <b>${esc(b.sahipAd || '')}</b></div>
                <div class="kucuk-yazi">${b.nedenler.map(esc).join(' · ')}${b.telefon ? ' · ' + esc(b.telefon) : ''}</div>
              </div>
              <button class="btn kucuk" data-a="bakimdanGiris" data-plaka="${esc(b.plaka)}">İş aç</button>
            </div>`).join('') : '<div class="bos">Yaklaşan bakım hatırlatması yok.</div>'}
        </div>

        <div class="kart">
          <div class="bolum-basligi" style="margin-top:0"><h2>Azalan parçalar</h2></div>
          ${d.uyarilar.length ? d.uyarilar.map(s => `
            <div class="liste-satir">
              <div class="buyume"><b>${esc(s.ad)}</b>${s.kod ? ' <span class="kucuk-yazi">(' + esc(s.kod) + ')</span>' : ''}</div>
              <span class="para kirmizi">${esc(s.adet)} ${esc(s.birim || 'adet')}</span>
            </div>`).join('') : '<div class="bos">Azalan parça yok.</div>'}
        </div>

        <div class="kart">
          <div class="bolum-basligi" style="margin-top:0"><h2>Bugünün tahsilatı</h2></div>
          ${d.gunluk.odemeler.length ? d.gunluk.odemeler.map(o => `
            <div class="liste-satir">
              <div class="buyume"><b>${esc(o.plaka)}</b> <span class="kucuk-yazi">${esc(o.yontem)}${o.not ? ' · ' + esc(o.not) : ''}</span></div>
              <span class="para yesil">${esc(tl(o.tutar))}</span>
            </div>`).join('') : '<div class="bos">Bugün henüz tahsilat yok.</div>'}
        </div>
      </div>
    </div>`;
}

// ---------------- EKRAN: Yeni Giriş ----------------
function girisAra() {
  const norm = plakaNormu(S.girisPlaka);
  if (!norm) { S.girisSonuc = null; return; }
  const arac = S.d.veri.araclar.find(a => a.plaka === norm);
  if (!arac) { S.girisSonuc = { bulundu: false, plaka: norm }; return; }
  const isler = S.d.veri.isler
    .filter(i => i.aracId === arac.id)
    .sort((a, b) => String(b.acilis).localeCompare(String(a.acilis)) || String(b.no).localeCompare(String(a.no)));
  S.girisSonuc = { bulundu: true, plaka: norm, arac, isler };
}

function girisSonucHtml() {
  const g = S.girisSonuc;
  if (!g) return `<div class="kart bos">Plakayı yazıp <b>Ara</b>'ya basın. Daha önce gelen araçsa sahibi ve eski işleri hemen çıkar.</div>`;

  if (g.bulundu) {
    const a = g.arac;
    const eski = g.isler.map(is => {
      const h = S.d.hesapMap[is.id] || {};
      // NUMEX-DÜZELTME (2026-12-26): Geçmiş işler listesinde iş numarası görünmüyordu; kullanıcı eski kaydın fiş numarasını buradan göremiyordu.
      return `
        <div class="is-satir" data-a="isAc" data-id="${esc(is.id)}">
          <div class="kucuk-yazi"><b>${esc(is.no)}</b><br>${esc(kisaTarih(is.acilis))}</div>
          <div>${durumRozeti(is.durum)}</div>
          <div class="tek-satir">${esc(is.sikayet)}</div>
          <div class="kucuk-yazi">${is.km ? esc(Number(is.km).toLocaleString('tr-TR')) + ' km' : '—'}</div>
          <div class="para">${esc(tl(h.toplam))}</div>
          <div class="para ${h.kalan > 0.004 ? 'kirmizi' : 'yesil'}">${h.kalan > 0.004 ? esc(tl(h.kalan)) + ' borç' : (is.durum === 'teslim' ? 'Ödendi' : '—')}</div>
        </div>`;
    }).join('');

    return `
    <div class="kart" style="margin-top:14px">
      <div class="arac-ozet">
        <span class="plaka buyuk">${esc(a.plaka)}</span>
        <div>
          <div class="buyuk-ad">${esc(a.sahipAd || 'Sahip adı girilmemiş')}</div>
          <div class="kucuk-yazi">${esc([a.marka, a.model, a.yil].filter(Boolean).join(' ') || 'Marka/model girilmemiş')}${a.telefon ? ' · ' + esc(a.telefon) : ''}</div>
        </div>
        <div class="bosluk"></div>
        <button class="btn kucuk" data-a="aracDuzenleAc" data-id="${esc(a.id)}">Bilgileri düzenle</button>
      </div>
      <div class="bilgi-cift">
        <div><span class="etiket">Güncel km</span>${a.guncelKm ? esc(Number(a.guncelKm).toLocaleString('tr-TR')) + ' km' : '—'}</div>
        <div><span class="etiket">Sonraki bakım</span>${a.sonrakiBakimKm || a.sonrakiBakimTarih ? esc([a.sonrakiBakimKm ? Number(a.sonrakiBakimKm).toLocaleString('tr-TR') + ' km' : '', a.sonrakiBakimTarih ? gunKisa(a.sonrakiBakimTarih) : ''].filter(Boolean).join(' / ')) : '—'}</div>
        ${a.not ? `<div style="grid-column:1/-1"><span class="etiket">Not</span>${esc(a.not)}</div>` : ''}
      </div>
    </div>

    <div class="kart">
      <div class="bolum-basligi" style="margin-top:0"><h2>Yeni iş emri aç</h2></div>
      <form data-form="isAc" data-plaka="${esc(a.plaka)}">
        <div class="satir" style="grid-template-columns: 1.6fr 1fr">
          <div class="alan">
            <label>Şikâyet / istek *</label>
            <textarea name="sikayet" required placeholder="Örn: frende ses var, motor arıza lambası yanıyor"></textarea>
          </div>
          <div>
            <div class="alan"><label>Kilometre</label><input name="km" inputmode="numeric" value="${a.guncelKm || ''}" placeholder="120000"></div>
            <div class="alan" style="margin-top:12px"><label>Kime verilecek?</label><select name="ustaId">${ustaSecenekleri(null)}</select></div>
          </div>
        </div>
        <div style="margin-top:14px; display:flex; gap:10px; align-items:center">
          <button class="btn birincil" type="submit">İş emrini aç</button>
          <span class="kucuk-yazi">İş emri açıldıktan sonra fotoğraf, parça ve işçilik ekleyebilirsin.</span>
        </div>
      </form>
    </div>

    <div class="kart">
      <div class="bolum-basligi" style="margin-top:0"><h2>Bu aracın eski işleri</h2> <span class="kucuk-yazi">${g.isler.length} kayıt</span></div>
      ${eski || '<div class="bos">Bu araçla daha önce iş yapılmamış.</div>'}
    </div>`;
  }

  // Bulunmadı: yeni araç
  return `
    <div class="kart" style="margin-top:14px">
      <div class="arac-ozet">
        <span class="plaka buyuk">${esc(g.plaka)}</span>
        <div class="buyuk-ad">Bu plaka ilk kez geliyor</div>
      </div>
      <form data-form="yeniAracIs" data-plaka="${esc(g.plaka)}" style="margin-top:14px">
        <div class="satir s4">
          <div class="alan"><label>Sahip adı</label><input name="sahipAd" placeholder="Ad Soyad"></div>
          <div class="alan"><label>Telefon</label><input name="telefon" placeholder="05xx xxx xx xx"></div>
          <div class="alan"><label>Marka</label><input name="marka" placeholder="Renault"></div>
          <div class="alan"><label>Model</label><input name="model" placeholder="Clio"></div>
        </div>
        <div class="satir s4">
          <div class="alan"><label>Yıl</label><input name="yil" inputmode="numeric" placeholder="2015"></div>
          <div class="alan"><label>Kilometre</label><input name="km" inputmode="numeric" placeholder="120000"></div>
          <div class="alan"><label>Kime verilecek?</label><select name="ustaId">${ustaSecenekleri(null)}</select></div>
          <div></div>
        </div>
        <div class="satir">
          <div class="alan"><label>Şikâyet / istek *</label><textarea name="sikayet" required placeholder="Örn: frende ses var, motor arıza lambası yanıyor"></textarea></div>
        </div>
        <div style="margin-top:14px; display:flex; gap:10px">
          <button class="btn birincil" type="submit">Aracı kaydet ve iş emrini aç</button>
          <button class="btn" type="button" data-a="sadeceAracKaydet">Sadece aracı kaydet</button>
        </div>
      </form>
    </div>`;
}

function ekranGiris() {
  return `
    <h1 class="baslik">Yeni Giriş</h1>
    <p class="altbaslik">Plakayı yaz; araç daha önce geldiyse sahibi ve eski işleri kendiliğinden çıkar.</p>
    <div class="kart">
      <form data-form="girisAra" class="plaka-arama-kutu">
        <input id="plakaGiris" name="plaka" value="${esc(S.girisPlaka)}" placeholder="34 ABC 123" maxlength="16" autocomplete="off" spellcheck="false">
        <button class="btn koyu buyuk" type="submit">Ara</button>
        ${S.girisPlaka ? '<button class="btn" type="button" data-a="girisTemizle">Temizle</button>' : ''}
      </form>
    </div>
    ${girisSonucHtml()}`;
}

let girisZaman = null;
function girisCanliAra(deger) {
  S.girisPlaka = deger;
  clearTimeout(girisZaman);
  girisZaman = setTimeout(() => {
    girisAra();
    S.odakPlaka = true;
    ekranCiz();
  }, 380);
}

// ---------------- EKRAN: İş Emirleri ----------------
function islerListeHtml() {
  const d = S.d;
  const q = S.islerArama.trim().toLocaleLowerCase('tr-TR');
  const tum = d.veri.isler.slice().sort((a, b) => String(b.acilis).localeCompare(String(a.acilis)) || String(b.no).localeCompare(String(a.no)));
  let isler = tum;
  if (S.islerFiltre === 'acik') isler = isler.filter(i => i.durum !== 'teslim');
  else if (S.islerFiltre !== 'hepsi') isler = isler.filter(i => i.durum === S.islerFiltre);
  if (q) {
    isler = isler.filter(i => {
      const a = aracBul(i.aracId) || {};
      return [i.no, i.sikayet, a.plaka, a.sahipAd, a.telefon].join(' ').toLocaleLowerCase('tr-TR').includes(q);
    });
  }
  if (!isler.length) return '<div class="bos">Bu süzgeçte iş emri yok.</div>';
  return isler.map(i => {
    const a = aracBul(i.aracId) || {};
    const h = d.hesapMap[i.id] || {};
    const usta = i.ustaId ? (d.veri.ustalar.find(u => u.id === i.ustaId) || {}).ad : '';
    return `
      <div class="is-satir" data-a="isAc" data-id="${esc(i.id)}">
        <div class="kucuk-yazi"><b>${esc(i.no)}</b><br>${esc(kisaTarih(i.acilis))}</div>
        <div class="tek-satir"><span class="plaka">${esc(a.plaka || '—')}</span></div>
        <div class="tek-satir"><b>${esc(i.sikayet)}</b><div class="kucuk-yazi">${esc(a.sahipAd || '')}${usta ? ' · ' + esc(usta) : ''}</div></div>
        <div>${durumRozeti(i.durum)}</div>
        <div class="para sag">${esc(tl(h.toplam))}</div>
        <div class="para sag ${h.kalan > 0.004 ? 'kirmizi' : 'yesil'}">${h.kalan > 0.004 ? esc(tl(h.kalan)) + ' borç' : 'Ödendi'}</div>
      </div>`;
  }).join('');
}

function ekranIsler() {
  const tum = S.d.veri.isler;
  const say = (f) => f === 'hepsi' ? tum.length : f === 'acik' ? tum.filter(i => i.durum !== 'teslim').length : tum.filter(i => i.durum === f).length;
  const suz = (f, ad) => `<button class="suzgec ${S.islerFiltre === f ? 'secili' : ''}" data-a="islerFiltre" data-f="${f}">${ad} <span class="n">${say(f)}</span></button>`;
  return `
    <h1 class="baslik">İş Emirleri</h1>
    <p class="altbaslik">Bekleyen, yapılan, parça bekleyen ve hazır işler burada.</p>
    <div class="suzgecler">
      ${suz('acik', 'Açık')}
      ${suz('bekliyor', 'Bekliyor')}
      ${suz('yapiliyor', 'Yapılıyor')}
      ${suz('parca_bekliyor', 'Parça bekliyor')}
      ${suz('hazir', 'Hazır')}
      ${suz('teslim', 'Teslim edildi')}
      ${suz('hepsi', 'Hepsi')}
      <div class="bosluk"></div>
      <input class="arama-kutu" id="islerArama" data-arama="isler" placeholder="Plaka, sahip, şikâyet, no ara…" value="${esc(S.islerArama)}">
    </div>
    <div class="kart" id="islerListe" style="padding:6px 14px">${islerListeHtml()}</div>`;
}

// ---------------- EKRAN: İş Detayı ----------------
function ekranIs() {
  const d = S.d;
  const is = d.veri.isler.find(i => i.id === S.isId);
  if (!is) return '<div class="kart bos">İş emri bulunamadı. <button class="btn kucuk" data-a="git" data-ekran="isler">İş Emirleri</button></div>';
  const a = aracBul(is.aracId) || {};
  const h = d.hesapMap[is.id] || {};
  const usta = is.ustaId ? (d.veri.ustalar.find(u => u.id === is.ustaId) || {}).ad : '';

  const durumAdimlari = ['bekliyor', 'yapiliyor', 'parca_bekliyor', 'hazir'];
  const adimlar = durumAdimlari.map((dur, i) => `
    ${i ? '<span class="ok">›</span>' : ''}
    <button class="adim ${is.durum === dur ? 'aktif' : ''}" data-d="${dur}" data-a="isDurum" data-id="${esc(is.id)}">${esc(d.durumlar[dur])}</button>
  `).join('') + `
    <span class="ok">›</span>
    ${is.durum === 'teslim'
      ? `<span class="rozet d-teslim">Teslim edildi · ${esc(kisaTarih(is.kapanis))}</span>`
      : `<button class="adim teslim-dugme" data-a="isTeslim" data-id="${esc(is.id)}">Teslim et ✓</button>`}
    ${is.durum === 'teslim' ? `<button class="btn kucuk" data-a="isGeriAl" data-id="${esc(is.id)}">Teslimi geri al</button>` : ''}`;

  const parcalar = is.parcalar.map(p => `
    <tr>
      <td>${esc(p.ad)}${p.kod ? ' <span class="kucuk-yazi">(' + esc(p.kod) + ')</span>' : ''}${p.stokId ? '' : ' <span class="kucuk-yazi">· stok dışı</span>'}</td>
      <td class="sag para">${esc(p.adet)}</td>
      <td class="sag para">${esc(tl(p.birimFiyat))}</td>
      <td class="sag para"><b>${esc(tl(p.adet * p.birimFiyat))}</b></td>
      <td class="sag" style="white-space:nowrap">
        <button class="btn kucuk" data-a="parcaDuzenleAc" data-id="${esc(p.id)}">Düzenle</button>
        <button class="btn kucuk tehlike" data-a="parcaSil" data-id="${esc(p.id)}">Sil</button>
      </td>
    </tr>`).join('');

  const iscilik = is.iscilik.map(k => `
    <tr>
      <td>${esc(k.ad)}</td>
      <td class="sag para"><b>${esc(tl(k.tutar))}</b></td>
      <td class="sag" style="white-space:nowrap">
        <button class="btn kucuk" data-a="iscilikDuzenleAc" data-id="${esc(k.id)}">Düzenle</button>
        <button class="btn kucuk tehlike" data-a="iscilikSil" data-id="${esc(k.id)}">Sil</button>
      </td>
    </tr>`).join('');

  const odemeler = is.odemeler.map(o => `
    <div class="liste-satir">
      <div class="buyume"><b>${esc(tl(o.tutar))}</b> <span class="kucuk-yazi">${esc(o.yontem)} · ${esc(gunKisa(o.tarih))}${o.not ? ' · ' + esc(o.not) : ''}</span></div>
      <button class="btn kucuk tehlike" data-a="odemeSil" data-id="${esc(o.id)}">Sil</button>
    </div>`).join('');

  const fotolar = is.fotolar.map(f => `
    <div class="foto-kutu">
      <img src="tamirhane-foto://f/${esc(f.dosya)}" data-a="fotoGoster" data-dosya="${esc(f.dosya)}" alt="Araç fotoğrafı">
      <button class="foto-sil" title="Fotoğrafı sil" data-a="fotoSil" data-id="${esc(f.id)}">✕</button>
      <div class="foto-tarih">${esc(kisaTarih(f.tarih))}</div>
    </div>`).join('');

  return `
    <div style="display:flex; align-items:center; gap:12px; margin-bottom:10px">
      <button class="btn kucuk" data-a="git" data-ekran="isler">← İş Emirleri</button>
      <span class="kucuk-yazi">İş emri <b>${esc(is.no)}</b></span>
    </div>

    <div class="kart">
      <div class="arac-ozet">
        <span class="plaka buyuk">${esc(a.plaka || '—')}</span>
        <div>
          <div class="buyuk-ad">${esc(a.sahipAd || 'Sahip bilgisi yok')}</div>
          <div class="kucuk-yazi">${esc([a.marka, a.model, a.yil].filter(Boolean).join(' '))}${a.telefon ? ' · ' + esc(a.telefon) : ''}${is.km ? ' · ' + esc(Number(is.km).toLocaleString('tr-TR')) + ' km' : ''}</div>
        </div>
        <div class="bosluk"></div>
        <div>${durumRozeti(is.durum)}</div>
      </div>
      <div style="margin-top:12px" class="kucuk-yazi">Açılış: ${esc(kisaTarih(is.acilis))}${usta ? ' · Usta: ' + esc(usta) : ' · Usta atanmadı'}</div>
      <div class="durum-seridi" style="margin-top:12px">${adimlar}</div>
    </div>

    <div class="ikikol" style="margin-top:14px">
      <div>
        <div class="kart">
          <div class="bolum-basligi" style="margin-top:0"><h2>Şikâyet, not ve düzeltme</h2></div>
          <form data-form="isGuncelle" data-id="${esc(is.id)}">
            <div class="satir s3">
              <div class="alan" style="grid-column: span 2"><label>Şikâyet / istek</label><textarea name="sikayet" required>${esc(is.sikayet)}</textarea></div>
              <div>
                <div class="alan"><label>Kilometre</label><input name="km" inputmode="numeric" value="${esc(is.km || '')}"></div>
                <div class="alan" style="margin-top:10px"><label>Usta</label><select name="ustaId">${ustaSecenekleri(is.ustaId)}</select></div>
              </div>
            </div>
            <div class="satir s3" style="margin-top:10px">
              <div class="alan" style="grid-column: span 2"><label>Not (müşteriye görünür)</label><input name="notlar" value="${esc(is.notlar || '')}" placeholder="Örn: sağ ön amortisör değişti, rot balans yapıldı"></div>
              <div class="alan"><label>İndirim (₺)</label><input name="indirim" inputmode="decimal" value="${esc(is.indirim || 0)}"></div>
            </div>
            <div style="margin-top:12px"><button class="btn koyu" type="submit">Değişiklikleri kaydet</button></div>
          </form>
        </div>

        <div class="kart">
          <div class="bolum-basligi" style="margin-top:0">
            <h2>Arabanın geldiği hâl — fotoğraflar</h2>
            <span class="kucuk-yazi">${is.fotolar.length} fotoğraf</span>
            <div class="bosluk"></div>
            <button class="btn kucuk birincil" data-a="fotoEkle" data-id="${esc(is.id)}">+ Fotoğraf ekle</button>
          </div>
          ${is.fotolar.length ? `<div class="fotolar">${fotolar}</div>` : '<div class="bos" style="padding:14px">Henüz fotoğraf eklenmedi. Araç geldiğinde çektiğin fotoğrafları buraya ekle.</div>'}
        </div>

        <div class="kart">
          <div class="bolum-basligi" style="margin-top:0">
            <h2>Parçalar</h2>
            <div class="bosluk"></div>
            <button class="btn kucuk birincil" data-a="parcaEkleAc" data-id="${esc(is.id)}">+ Parça ekle</button>
          </div>
          ${is.parcalar.length ? `
          <table class="tablo">
            <thead><tr><th>Parça</th><th class="sag">Adet</th><th class="sag">Birim</th><th class="sag">Tutar</th><th></th></tr></thead>
            <tbody>${parcalar}</tbody>
          </table>` : '<div class="bos" style="padding:14px">Takılan parçaları ekle; stoktan seçersen stok kendiliğinden düşer.</div>'}
        </div>

        <div class="kart">
          <div class="bolum-basligi" style="margin-top:0">
            <h2>İşçilik</h2>
            <div class="bosluk"></div>
            <button class="btn kucuk birincil" data-a="iscilikEkleAc" data-id="${esc(is.id)}">+ İşçilik ekle</button>
          </div>
          ${is.iscilik.length ? `
          <table class="tablo">
            <thead><tr><th>Yapılan iş</th><th class="sag">Tutar</th><th></th></tr></thead>
            <tbody>${iscilik}</tbody>
          </table>` : '<div class="bos" style="padding:14px">İşçilik kalemi yok.</div>'}
        </div>
      </div>

      <div>
        <div class="kart" style="position:sticky; top:0">
          <div class="bolum-basligi" style="margin-top:0"><h2>Hesap</h2></div>
          <div class="hesap-satir"><span>Parçalar</span><span class="para">${esc(tl(h.parca))}</span></div>
          <div class="hesap-satir"><span>İşçilik</span><span class="para">${esc(tl(h.iscilik))}</span></div>
          ${h.indirim > 0 ? `<div class="hesap-satir"><span>İndirim</span><span class="para">− ${esc(tl(h.indirim))}</span></div>` : ''}
          ${h.kdv > 0 ? `<div class="hesap-satir"><span>KDV (%${esc(d.veri.ayarlar.kdvOrani)})</span><span class="para">${esc(tl(h.kdv))}</span></div>` : ''}
          <div class="hesap-satir toplam"><span>TOPLAM</span><span class="para">${esc(tl(h.toplam))}</span></div>
          ${h.odenen > 0 ? `<div class="hesap-satir"><span>Ödenen</span><span class="para">${esc(tl(h.odenen))}</span></div>` : ''}
          ${h.kalan > 0.004
            ? `<div class="hesap-satir kalan"><span>Kalan</span><span class="para">${esc(tl(h.kalan))}</span></div>`
            // NUMEX-DÜZELTME (2026-12-26): Parça ve işçilik girilmemiş (toplam 0) işte hesap 'Ödendi / Tamam' diyordu; bu yanıltıcıydı.
            : (h.toplam <= 0
              ? `<div class="hesap-satir"><span class="kucuk-yazi">Henüz parça/işçilik girilmedi</span></div>`
              : `<div class="hesap-satir odendi"><span>Ödendi</span><span>Tamam ✓</span></div>`)}
          <div style="display:flex; gap:8px; margin-top:14px">
            <button class="btn koyu" style="flex:1" data-a="fisYazdir">🖨 Servis fişi yazdır</button>
            <button class="btn" data-a="fisPdf" title="PDF olarak kaydet">PDF</button>
          </div>
        </div>

        <div class="kart">
          <div class="bolum-basligi" style="margin-top:0">
            <h2>Ödemeler</h2>
            <div class="bosluk"></div>
            ${h.kalan > 0.004 ? `<button class="btn kucuk birincil" data-a="odemeAlKalan">Kalanı al: ${esc(tl(h.kalan))}</button>` : `<button class="btn kucuk" data-a="odemeEkleAc">+ Ödeme</button>`}
          </div>
          ${odemeler || '<div class="bos" style="padding:12px">Henüz ödeme alınmadı.</div>'}
          ${h.kalan > 0.004 && h.odenen > 0 ? '<div style="margin-top:8px"><button class="btn kucuk" data-a="odemeEkleAc">Kısmi ödeme ekle</button></div>' : ''}
        </div>

        <div class="kart">
          <button class="btn tehlike kucuk" data-a="isSil">İş emrini sil (yanlış açıldıysa)</button>
        </div>
      </div>
    </div>`;
}

// ---------------- EKRAN: Stok ----------------
function stokListeHtml() {
  const q = S.stokArama.trim().toLocaleLowerCase('tr-TR');
  let liste = S.d.veri.stok.slice().sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
  if (q) liste = liste.filter(s => [s.ad, s.kod].join(' ').toLocaleLowerCase('tr-TR').includes(q));
  if (!liste.length) return '<div class="bos">Stokta parça yok. <b>+ Parça ekle</b> ile başla.</div>';
  const esik = Number(S.d.veri.ayarlar.stokUyariSeviyesi) || 0;
  return `
    <table class="tablo">
      <thead><tr><th>Kod</th><th>Parça</th><th class="sag">Stok</th><th class="sag">Alış</th><th class="sag">Satış</th><th class="sag">Kritik seviye</th><th></th></tr></thead>
      <tbody>
        ${liste.map(s => {
          const kritik = s.kritikSeviye != null ? s.kritikSeviye : esik;
          const az = s.adet <= kritik;
          return `
          <tr>
            <td class="kucuk-yazi">${esc(s.kod || '—')}</td>
            <td><b>${esc(s.ad)}</b></td>
            <td class="sag para ${az ? 'kirmizi' : ''}">${esc(s.adet)} ${az ? '⚠' : ''}</td>
            <td class="sag para">${esc(tl(s.alisFiyat))}</td>
            <td class="sag para">${esc(tl(s.satisFiyat))}</td>
            <td class="sag para">${s.kritikSeviye != null ? esc(s.kritikSeviye) : '<span class="kucuk-yazi">genel (' + esc(esik) + ')</span>'}</td>
            <td class="sag" style="white-space:nowrap">
              <button class="btn kucuk" data-a="stokDuzenleAc" data-id="${esc(s.id)}">Düzenle</button>
              <button class="btn kucuk tehlike" data-a="stokSil" data-id="${esc(s.id)}">Sil</button>
            </td>
          </tr>`;
        }).join('')}
      </tbody>
    </table>`;
}

function ekranStok() {
  const u = S.d.uyarilar;
  return `
    <h1 class="baslik">Stok</h1>
    <p class="altbaslik">Parçalar iş emrine eklendiğinde stoktan düşer; seviye azalınca burada ve Bugün ekranında uyarı çıkar.</p>
    ${u.length ? `<div class="uyari-band">⚠ Azalan parça var: ${u.map(s => esc(s.ad) + ' (' + esc(s.adet) + ')').join(', ')}</div>` : ''}
    <div class="suzgecler">
      <input class="arama-kutu" id="stokArama" data-arama="stok" placeholder="Parça adı ya da kod ara…" value="${esc(S.stokArama)}" style="min-width:300px">
      <div class="bosluk"></div>
      <button class="btn birincil" data-a="stokEkleAc">+ Parça ekle</button>
    </div>
    <div class="kart" id="stokListe" style="padding:6px 14px">${stokListeHtml()}</div>`;
}

// ---------------- EKRAN: Borçlar ----------------
function ekranBorclar() {
  const liste = S.d.borclar;
  const toplam = liste.reduce((t, b) => t + b.kalan, 0);
  return `
    <h1 class="baslik">Borçlar</h1>
    <p class="altbaslik">Parasının bir kısmını veren ya da henüz hiç ödemeyen müşteriler burada.</p>
    <div class="ozet-izgara" style="grid-template-columns: repeat(auto-fit, minmax(220px, 1fr))">
      <div class="ozet-kart kirmizi"><span class="etiket">Toplam alacak</span><span class="deger">${esc(tl(toplam))}</span><span class="alt">${liste.length} iş</span></div>
      <div class="ozet-kart"><span class="etiket">En büyük borç</span><span class="deger">${esc(tl(liste.length ? Math.max(...liste.map(b => b.kalan)) : 0))}</span></div>
      <div class="ozet-kart yesil"><span class="etiket">Bu ay tahsil edilen</span><span class="deger">${esc(tl(S.d.ay.tahsilat))}</span></div>
    </div>
    <div class="kart" style="padding:6px 14px">
      ${liste.length ? `
      <table class="tablo">
        <thead><tr><th>Plaka</th><th>Müşteri</th><th>İş</th><th class="sag">Toplam</th><th class="sag">Ödenen</th><th class="sag">Kalan</th><th></th></tr></thead>
        <tbody>
          ${liste.map(b => `
          <tr class="tiklanir" data-a="isAc" data-id="${esc(b.isId)}">
            <td><span class="plaka">${esc(b.plaka)}</span></td>
            <td><b>${esc(b.sahipAd || '—')}</b><div class="kucuk-yazi">${esc(b.telefon || '')}</div></td>
            <td>${esc(b.isNo)} ${durumRozeti(b.durum)}</td>
            <td class="sag para">${esc(tl(b.toplam))}</td>
            <td class="sag para">${esc(tl(b.odenen))}</td>
            <td class="sag para kirmizi">${esc(tl(b.kalan))}</td>
            <td class="sag"><button class="btn kucuk birincil" data-a="isAc" data-id="${esc(b.isId)}">Aç</button></td>
          </tr>`).join('')}
        </tbody>
      </table>` : '<div class="bos">Kimseye borç yok. 🎉</div>'}
    </div>`;
}

// ---------------- EKRAN: Raporlar ----------------
function raporVerisi() {
  if (!S.raporYilAy || S.raporYilAy === buAyStr()) return S.d.ay;
  return S.raporAyVeri || S.d.ay;
}

function ekranRapor() {
  const g = S.d.gunluk;
  const ay = raporVerisi();
  const secim = S.raporYilAy || buAyStr();
  return `
    <h1 class="baslik">Raporlar</h1>
    <p class="altbaslik">Bugün kasaya giren para, ayın kârı ve hangi ustanın ne iş yaptığı.</p>

    <div class="bolum-basligi"><h2>Bugün — ${esc(uzunTarih(S.d.bugun))}</h2></div>
    <div class="ozet-izgara" style="grid-template-columns: repeat(auto-fit, minmax(200px, 1fr))">
      <div class="ozet-kart turuncu"><span class="etiket">Kasaya giren</span><span class="deger">${esc(tl(g.tahsilat))}</span><span class="alt">${g.odemeler.length} tahsilat</span></div>
      <div class="ozet-kart"><span class="etiket">Açılan iş</span><span class="deger">${g.acilanIsler}</span></div>
      <div class="ozet-kart yesil"><span class="etiket">Teslim edilen iş</span><span class="deger">${g.teslimEdilen}</span><span class="alt">${esc(tl(g.teslimTutari))}</span></div>
      <div class="ozet-kart"><span class="etiket">Tahsilat yöntemi</span><span class="deger" style="font-size:16px; line-height:1.5">${Object.keys(g.yontemler).length ? Object.entries(g.yontemler).map(([y, t]) => esc(y) + ': ' + esc(tl(t))).join('<br>') : '—'}</span></div>
    </div>
    ${g.odemeler.length ? `
    <div class="kart" style="padding:6px 14px; margin-bottom:16px">
      <table class="tablo">
        <thead><tr><th>Plaka</th><th>İş no</th><th>Yöntem</th><th>Not</th><th class="sag">Tutar</th></tr></thead>
        <tbody>${g.odemeler.map(o => `
          <tr class="tiklanir" data-a="isAc" data-id="${esc(o.isId)}">
            <td><span class="plaka">${esc(o.plaka)}</span></td>
            <td>${esc(o.isNo)}</td>
            <td>${esc(o.yontem)}</td>
            <td class="kucuk-yazi">${esc(o.not || '')}</td>
            <td class="sag para yesil">${esc(tl(o.tutar))}</td>
          </tr>`).join('')}</tbody>
      </table>
    </div>` : ''}

    <div class="bolum-basligi">
      <h2>Ay özeti</h2>
      <input class="ay-secim" type="month" data-ay-secim value="${esc(secim)}" max="${esc(buAyStr())}">
      <span class="kucuk-yazi">KDV hariç kâr = parça kârı + işçilik</span>
    </div>
    <div class="ozet-izgara" style="grid-template-columns: repeat(auto-fit, minmax(176px, 1fr))">
      <div class="ozet-kart"><span class="etiket">Tamamlanan iş</span><span class="deger">${ay.isSayisi}</span></div>
      <div class="ozet-kart"><span class="etiket">Ciro (KDV dahil)</span><span class="deger">${esc(tl(ay.ciro))}</span></div>
      <div class="ozet-kart yesil"><span class="etiket">Net kâr</span><span class="deger">${esc(tl(ay.netKar))}</span><span class="alt">KDV hariç</span></div>
      <div class="ozet-kart turuncu"><span class="etiket">Tahsil edilen</span><span class="deger">${esc(tl(ay.tahsilat))}</span></div>
      <div class="ozet-kart kirmizi"><span class="etiket">Açık alacak</span><span class="deger">${esc(tl(ay.alacak))}</span><span class="alt">tüm işler</span></div>
    </div>

    <div class="ikikol">
      <div class="kart" style="padding:6px 14px">
        <table class="tablo">
          <thead><tr><th>Usta</th><th class="sag">İş</th><th class="sag">İşçilik</th><th class="sag">Parça satışı</th><th class="sag">Parça maliyeti</th><th class="sag">Kâr</th></tr></thead>
          <tbody>
            ${ay.ustaBazli.length ? ay.ustaBazli.map(u => `
            <tr>
              <td><b>${esc(u.ad)}</b></td>
              <td class="sag para">${u.isSayisi}</td>
              <td class="sag para">${esc(tl(u.iscilik))}</td>
              <td class="sag para">${esc(tl(u.parcaSatis))}</td>
              <td class="sag para">${esc(tl(u.parcaMaliyet))}</td>
              <td class="sag para yesil">${esc(tl(u.kar))}</td>
            </tr>`).join('') : '<tr><td colspan="6" class="bos">Bu ay teslim edilen iş yok.</td></tr>'}
          </tbody>
        </table>
      </div>
      <div class="kart">
        <div class="bolum-basligi" style="margin-top:0"><h2>Ay dökümü</h2></div>
        <div class="hesap-satir"><span>Parça satışı</span><span class="para">${esc(tl(ay.parcaSatis))}</span></div>
        <div class="hesap-satir"><span>Parça maliyeti</span><span class="para">− ${esc(tl(ay.parcaMaliyet))}</span></div>
        <div class="hesap-satir"><span>İşçilik</span><span class="para">${esc(tl(ay.iscilik))}</span></div>
        ${ay.indirim > 0 ? `<div class="hesap-satir"><span>İndirimler</span><span class="para">− ${esc(tl(ay.indirim))}</span></div>` : ''}
        <div class="hesap-satir toplam" style="font-size:17px"><span>NET KÂR</span><span class="para">${esc(tl(ay.netKar))}</span></div>
        <div class="hesap-satir"><span>KDV (devlete)</span><span class="para">${esc(tl(ay.kdv))}</span></div>
      </div>
    </div>`;
}

// ---------------- EKRAN: Ayarlar ----------------
function ekranAyarlar() {
  const a = S.d.veri.ayarlar;
  const ustalar = S.d.veri.ustalar;
  return `
    <h1 class="baslik">Ayarlar</h1>
    <p class="altbaslik">Fişte görünecek bilgiler, hesap kuralları, ustalar ve yedekleme.</p>

    <div class="uc-kol" style="align-items:start">
      <div class="kart">
        <div class="bolum-basligi" style="margin-top:0"><h2>İşletme ve fiş</h2></div>
        <form data-form="ayarlar">
          <div class="satir"><div class="alan"><label>İşletme adı</label><input name="isletmeAdi" value="${esc(a.isletmeAdi || '')}"></div></div>
          <div class="satir s2" style="margin-top:10px">
            <div class="alan"><label>Telefon</label><input name="telefon" value="${esc(a.telefon || '')}"></div>
            <div class="alan"><label>KDV oranı (%)</label><input name="kdvOrani" inputmode="decimal" value="${esc(a.kdvOrani)}"></div>
          </div>
          <div class="satir" style="margin-top:10px"><div class="alan"><label>Adres</label><input name="adres" value="${esc(a.adres || '')}"></div></div>
          <div class="satir" style="margin-top:10px"><div class="alan"><label>Fiş altı not</label><input name="fisNotu" value="${esc(a.fisNotu || '')}"></div></div>
          <div class="satir s2" style="margin-top:10px">
            <div class="alan"><label>Bakım aralığı (km)</label><input name="bakimAralikKm" inputmode="numeric" value="${esc(a.bakimAralikKm)}"></div>
            <div class="alan"><label>Bakım aralığı (ay)</label><input name="bakimAralikAy" inputmode="numeric" value="${esc(a.bakimAralikAy)}"></div>
          </div>
          <div class="satir" style="margin-top:10px"><div class="alan"><label>Genel stok uyarı seviyesi (kritik seviyesi girilmeyen parçalar için)</label><input name="stokUyariSeviyesi" inputmode="numeric" value="${esc(a.stokUyariSeviyesi)}"></div></div>
          <div style="margin-top:12px"><button class="btn koyu" type="submit">Ayarları kaydet</button></div>
        </form>
      </div>

      <div class="kart">
        <div class="bolum-basligi" style="margin-top:0">
          <h2>Ustalar</h2>
          <div class="bosluk"></div>
          <button class="btn kucuk birincil" data-a="ustaEkleAc">+ Ekle</button>
        </div>
        ${ustalar.map(u => `
          <div class="liste-satir">
            <div class="buyume">
              <b>${esc(u.ad)}</b>
              <div class="kucuk-yazi">${u.rol === 'cirak' ? 'Çırak' : 'Usta'}${u.aktif ? '' : ' · pasif'}</div>
            </div>
            <button class="btn kucuk" data-a="ustaDuzenleAc" data-id="${esc(u.id)}">Düzenle</button>
            <button class="btn kucuk tehlike" data-a="ustaSil" data-id="${esc(u.id)}">Sil</button>
          </div>`).join('') || '<div class="bos">Henüz usta yok.</div>'}
        <p class="kucuk-yazi" style="margin-bottom:0">İş emrine atanan usta, iş bitince Raporlar'daki usta dökümüne yazılır.</p>
      </div>

      <div class="kart">
        <div class="bolum-basligi" style="margin-top:0"><h2>Yedekleme ve veriler</h2></div>
        <p class="kucuk-yazi" style="margin-top:0">Bütün veriler bu bilgisayarda, internet gerekmeden saklanır:</p>
        <div style="background:#f1f5f9; border-radius:8px; padding:8px 10px; font-family:Consolas,monospace; font-size:12px; word-break:break-all; user-select:text">${esc(S.d.klasor)}</div>
        <p class="kucuk-yazi">Her gün ilk kayıtta otomatik yedek alınır (son 14 gün). Ayrıca istediğin an tek dosya yedek alabilirsin.</p>
        <div style="display:flex; flex-direction:column; gap:8px; margin-top:10px">
          <button class="btn koyu" data-a="yedekAl">💾 Yedek al (.zip dosyası)</button>
          <button class="btn" data-a="yedekGeri">Yedekten geri yükle</button>
          <button class="btn" data-a="klasorAc">Veri klasörünü aç</button>
        </div>
      </div>
    </div>`;
}

const EKRANLAR = {
  bugun: ekranBugun,
  giris: ekranGiris,
  isler: ekranIsler,
  is: ekranIs,
  stok: ekranStok,
  borclar: ekranBorclar,
  rapor: ekranRapor,
  ayarlar: ekranAyarlar
};

// ---------------- Modal ----------------
let onayCozucu = null;

function onayIste(baslik, mesaj, onayMetni = 'Sil', tehlikeli = true) {
  return new Promise((resolve) => {
    onayCozucu = resolve;
    S.modal = { ad: 'onay', baslik, mesaj, onayMetni, tehlikeli };
    modalCiz();
  });
}

function modalKapat(sonuc) {
  if (S.modal && S.modal.ad === 'onay' && onayCozucu) {
    const c = onayCozucu; onayCozucu = null;
    S.modal = null; modalCiz();
    c(!!sonuc);
    return;
  }
  S.modal = null;
  modalCiz();
}

function modalCiz() {
  const m = S.modal;
  if (!m) { $modal.innerHTML = ''; return; }
  const hata = `<div class="hata" data-hata></div>`;
  let icerik = '';

  if (m.ad === 'onay') {
    icerik = `
      <div class="ortu" data-a="modalOrtu">
        <div class="modal">
          <h2>${esc(m.baslik || 'Onay')}</h2>
          <div>${esc(m.mesaj || '')}</div>
          <div class="dugme-satiri">
            <button class="btn" data-a="onayHayir">Vazgeç</button>
            <button class="btn ${m.tehlikeli ? 'tehlike' : koyuDegil(m)}" data-a="onayEvet">${esc(m.onayMetni || 'Evet')}</button>
          </div>
        </div>
      </div>`;
  } else if (m.ad === 'fotoGoster') {
    icerik = `
      <div class="ortu" data-a="modalOrtu">
        <div class="modal genis">
          <img class="foto-buyuk" src="tamirhane-foto://f/${esc(m.dosya)}" alt="Fotoğraf">
          <div class="dugme-satiri"><button class="btn" data-a="modalKapat">Kapat</button></div>
        </div>
      </div>`;
  } else {
    const govde = FORM_MODAL[m.ad] ? FORM_MODAL[m.ad](m) : '';
    if (!govde) { $modal.innerHTML = ''; return; }
    icerik = `
      <div class="ortu" data-a="modalOrtu">
        <div class="modal">
          <h2>${esc(m.baslik)}</h2>
          ${govde.replace('[[HATA]]', hata)}
        </div>
      </div>`;
  }
  $modal.innerHTML = icerik;
  const ilk = $modal.querySelector('input:not([type=hidden]), select, textarea');
  if (ilk) setTimeout(() => ilk.focus(), 30);
}
function koyuDegil(m) { return 'koyu'; }

function modalAc(ad, baslik, ekstra = {}) {
  S.modal = Object.assign({ ad, baslik }, ekstra);
  modalCiz();
}

function modalHataGoster(mesaj) {
  const el = $modal.querySelector('[data-hata]');
  if (el) el.textContent = mesaj;
}

// Modal form içerikleri — [[HATA]] yerine hata satırı gelir
const FORM_MODAL = {
  parcaEkle: (m) => `
    <form data-form="modalParcaEkle">
      <div class="alan"><label>Stoktan parça</label>
        <select name="stokId" data-stok-secim>
          <option value="">— Stok dışı parça (elle yaz) —</option>
          ${S.d.veri.stok.slice().sort((a, b) => a.ad.localeCompare(b.ad, 'tr')).map(s =>
            `<option value="${esc(s.id)}">${esc(s.ad)}${s.kod ? ' (' + esc(s.kod) + ')' : ''} · stok: ${esc(s.adet)} · ${esc(tl(s.satisFiyat))}</option>`).join('')}
        </select>
      </div>
      <div data-stok-disi style="margin-top:10px">
        <div class="alan"><label>Parça adı *</label><input name="ad" placeholder="Örn: Fren balatası (ön takım)"></div>
      </div>
      <div class="satir s3" style="margin-top:10px">
        <div class="alan"><label>Adet *</label><input name="adet" inputmode="decimal" value="1" required></div>
        <div class="alan"><label>Satış fiyatı (₺)</label><input name="birimFiyat" inputmode="decimal" placeholder="0"></div>
        <div class="alan" data-stok-disi><label>Maliyet (₺)</label><input name="maliyet" inputmode="decimal" placeholder="0"></div>
      </div>
      [[HATA]]
      <div class="dugme-satiri">
        <button class="btn" type="button" data-a="modalKapat">Vazgeç</button>
        <button class="btn birincil" type="submit">Parçayı ekle</button>
      </div>
    </form>`,

  parcaDuzenle: (m) => {
    const is = S.d.veri.isler.find(i => i.id === S.isId);
    const p = is && is.parcalar.find(x => x.id === m.id);
    if (!p) return '';
    return `
    <form data-form="modalParcaDuzenle" data-id="${esc(p.id)}">
      <div class="alan"><label>Parça</label><input name="ad" value="${esc(p.ad)}" ${p.stokId ? 'disabled' : ''}></div>
      ${p.stokId ? '<div class="kucuk-yazi" style="margin-top:4px">Stoklu parçanın adı stoktan gelir; adet değişikliği stoğa yansır.</div>' : ''}
      <div class="satir s${p.stokId ? '2' : '3'}" style="margin-top:10px">
        <div class="alan"><label>Adet</label><input name="adet" inputmode="decimal" value="${esc(p.adet)}"></div>
        <div class="alan"><label>Satış fiyatı (₺)</label><input name="birimFiyat" inputmode="decimal" value="${esc(p.birimFiyat)}"></div>
        ${p.stokId ? '' : `<div class="alan"><label>Maliyet (₺)</label><input name="maliyet" inputmode="decimal" value="${esc(p.maliyet || 0)}"></div>`}
      </div>
      [[HATA]]
      <div class="dugme-satiri">
        <button class="btn" type="button" data-a="modalKapat">Vazgeç</button>
        <button class="btn birincil" type="submit">Kaydet</button>
      </div>
    </form>`;
  },

  iscilikEkle: () => `
    <form data-form="modalIscilikEkle">
      <div class="alan"><label>Yapılan iş *</label><input name="ad" placeholder="Örn: Fren balatası değişimi" required></div>
      <div class="alan" style="margin-top:10px"><label>Tutar (₺) *</label><input name="tutar" inputmode="decimal" value="" required></div>
      [[HATA]]
      <div class="dugme-satiri">
        <button class="btn" type="button" data-a="modalKapat">Vazgeç</button>
        <button class="btn birincil" type="submit">İşçiliği ekle</button>
      </div>
    </form>`,

  iscilikDuzenle: (m) => {
    const is = S.d.veri.isler.find(i => i.id === S.isId);
    const k = is && is.iscilik.find(x => x.id === m.id);
    if (!k) return '';
    return `
    <form data-form="modalIscilikDuzenle" data-id="${esc(k.id)}">
      <div class="alan"><label>Yapılan iş</label><input name="ad" value="${esc(k.ad)}"></div>
      <div class="alan" style="margin-top:10px"><label>Tutar (₺)</label><input name="tutar" inputmode="decimal" value="${esc(k.tutar)}"></div>
      [[HATA]]
      <div class="dugme-satiri">
        <button class="btn" type="button" data-a="modalKapat">Vazgeç</button>
        <button class="btn birincil" type="submit">Kaydet</button>
      </div>
    </form>`;
  },

  odemeEkle: (m) => `
    <form data-form="modalOdemeEkle">
      <div class="satir s2">
        <div class="alan"><label>Tutar (₺) *</label><input name="tutar" inputmode="decimal" value="${esc(m.tutar != null ? m.tutar : '')}" required></div>
        <div class="alan"><label>Yöntem</label>
          <select name="yontem">
            <option value="nakit">Nakit</option>
            <option value="kart">Kredi/banka kartı</option>
            <option value="havale">Havale / EFT</option>
            <option value="diger">Diğer</option>
          </select>
        </div>
      </div>
      <div class="satir s2" style="margin-top:10px">
        <div class="alan"><label>Tarih</label><input name="tarih" type="date" value="${esc(m.tarih || S.d.bugun)}"></div>
        <div class="alan"><label>Not</label><input name="not" placeholder="Örn: yarın kalanı verecek"></div>
      </div>
      [[HATA]]
      <div class="dugme-satiri">
        <button class="btn" type="button" data-a="modalKapat">Vazgeç</button>
        <button class="btn birincil" type="submit">Ödemeyi kaydet</button>
      </div>
    </form>`,

  stokEkle: () => `
    <form data-form="modalStokEkle">
      <div class="satir s3">
        <div class="alan" style="grid-column: span 2"><label>Parça adı *</label><input name="ad" placeholder="Örn: Yağ filtresi" required></div>
        <div class="alan"><label>Kod</label><input name="kod" placeholder="YF-100"></div>
      </div>
      <div class="satir s3" style="margin-top:10px">
        <div class="alan"><label>Stok adedi</label><input name="adet" inputmode="decimal" value="0"></div>
        <div class="alan"><label>Alış fiyatı (₺)</label><input name="alisFiyat" inputmode="decimal" value="0"></div>
        <div class="alan"><label>Satış fiyatı (₺)</label><input name="satisFiyat" inputmode="decimal" value="0"></div>
      </div>
      <div class="satir" style="margin-top:10px">
        <div class="alan"><label>Kritik seviye (boş = genel ayar)</label><input name="kritikSeviye" inputmode="numeric" placeholder="Örn: 3"></div>
      </div>
      [[HATA]]
      <div class="dugme-satiri">
        <button class="btn" type="button" data-a="modalKapat">Vazgeç</button>
        <button class="btn birincil" type="submit">Stoğa ekle</button>
      </div>
    </form>`,

  stokDuzenle: (m) => {
    const s = S.d.veri.stok.find(x => x.id === m.id);
    if (!s) return '';
    return `
    <form data-form="modalStokDuzenle" data-id="${esc(s.id)}">
      <div class="satir s3">
        <div class="alan" style="grid-column: span 2"><label>Parça adı</label><input name="ad" value="${esc(s.ad)}"></div>
        <div class="alan"><label>Kod</label><input name="kod" value="${esc(s.kod || '')}"></div>
      </div>
      <div class="satir s3" style="margin-top:10px">
        <div class="alan"><label>Stok adedi</label><input name="adet" inputmode="decimal" value="${esc(s.adet)}"></div>
        <div class="alan"><label>Alış fiyatı (₺)</label><input name="alisFiyat" inputmode="decimal" value="${esc(s.alisFiyat)}"></div>
        <div class="alan"><label>Satış fiyatı (₺)</label><input name="satisFiyat" inputmode="decimal" value="${esc(s.satisFiyat)}"></div>
      </div>
      <div class="satir" style="margin-top:10px">
        <div class="alan"><label>Kritik seviye (boş = genel ayar)</label><input name="kritikSeviye" inputmode="numeric" value="${s.kritikSeviye != null ? esc(s.kritikSeviye) : ''}"></div>
      </div>
      [[HATA]]
      <div class="dugme-satiri">
        <button class="btn" type="button" data-a="modalKapat">Vazgeç</button>
        <button class="btn birincil" type="submit">Kaydet</button>
      </div>
    </form>`;
  },

  ustaEkle: () => `
    <form data-form="modalUstaEkle">
      <div class="satir s2">
        <div class="alan"><label>Ad</label><input name="ad" placeholder="Örn: Mehmet Usta" required></div>
        <div class="alan"><label>Görev</label>
          <select name="rol">
            <option value="usta">Usta</option>
            <option value="cirak">Çırak</option>
          </select>
        </div>
      </div>
      [[HATA]]
      <div class="dugme-satiri">
        <button class="btn" type="button" data-a="modalKapat">Vazgeç</button>
        <button class="btn birincil" type="submit">Ekle</button>
      </div>
    </form>`,

  ustaDuzenle: (m) => {
    const u = S.d.veri.ustalar.find(x => x.id === m.id);
    if (!u) return '';
    return `
    <form data-form="modalUstaDuzenle" data-id="${esc(u.id)}">
      <div class="satir s2">
        <div class="alan"><label>Ad</label><input name="ad" value="${esc(u.ad)}" required></div>
        <div class="alan"><label>Görev</label>
          <select name="rol">
            <option value="usta" ${u.rol === 'usta' ? 'selected' : ''}>Usta</option>
            <option value="cirak" ${u.rol === 'cirak' ? 'selected' : ''}>Çırak</option>
          </select>
        </div>
      </div>
      <label style="display:flex; gap:8px; align-items:center; margin-top:12px; font-weight:600">
        <input type="checkbox" name="aktif" ${u.aktif ? 'checked' : ''}> Aktif (yeni işlerde listelensin)
      </label>
      [[HATA]]
      <div class="dugme-satiri">
        <button class="btn" type="button" data-a="modalKapat">Vazgeç</button>
        <button class="btn birincil" type="submit">Kaydet</button>
      </div>
    </form>`;
  },

  aracDuzenle: (m) => {
    const a = S.d.veri.araclar.find(x => x.id === m.id);
    if (!a) return '';
    return `
    <form data-form="modalAracDuzenle" data-id="${esc(a.id)}">
      <div class="satir s2">
        <div class="alan"><label>Sahip adı</label><input name="sahipAd" value="${esc(a.sahipAd || '')}"></div>
        <div class="alan"><label>Telefon</label><input name="telefon" value="${esc(a.telefon || '')}"></div>
      </div>
      <div class="satir s3" style="margin-top:10px">
        <div class="alan"><label>Marka</label><input name="marka" value="${esc(a.marka || '')}"></div>
        <div class="alan"><label>Model</label><input name="model" value="${esc(a.model || '')}"></div>
        <div class="alan"><label>Yıl</label><input name="yil" value="${esc(a.yil || '')}"></div>
      </div>
      <div class="satir s3" style="margin-top:10px">
        <div class="alan"><label>Güncel km</label><input name="guncelKm" inputmode="numeric" value="${esc(a.guncelKm || '')}"></div>
        <div class="alan"><label>Sonraki bakım km</label><input name="sonrakiBakimKm" inputmode="numeric" value="${esc(a.sonrakiBakimKm || '')}"></div>
        <div class="alan"><label>Sonraki bakım tarihi</label><input name="sonrakiBakimTarih" type="date" value="${esc(a.sonrakiBakimTarih || '')}"></div>
      </div>
      <div class="satir" style="margin-top:10px">
        <div class="alan"><label>Not</label><input name="not" value="${esc(a.not || '')}"></div>
      </div>
      [[HATA]]
      <div class="dugme-satiri">
        <button class="btn" type="button" data-a="modalKapat">Vazgeç</button>
        <button class="btn birincil" type="submit">Kaydet</button>
      </div>
    </form>`;
  }
};

// ---------------- Olaylar: tıklama ----------------
const AKSIYON = {
  git: (ds) => git(ds.ekran),
  isAc: (ds) => { S.ekran = 'is'; S.isId = ds.id; ekranCiz(); yanCiz(); },
  bakimdanGiris: (ds) => { S.ekran = 'giris'; S.girisPlaka = ds.plaka; girisAra(); S.odakPlaka = true; ekranCiz(); yanCiz(); },
  girisTemizle: () => { S.girisPlaka = ''; S.girisSonuc = null; S.odakPlaka = true; ekranCiz(); },

  islerFiltre: (ds) => { S.islerFiltre = ds.f; ekranCiz(); },

  isDurum: async (ds) => { await cagir('isDurum', ds.id, ds.d); await yenile(); },
  isTeslim: async (ds) => {
    const is = S.d.veri.isler.find(i => i.id === ds.id);
    if (!is) return;
    const h = S.d.hesapMap[is.id] || {};
    const ek = h.kalan > 0.004 ? `\n\nDikkat: ${tl(h.kalan)} borç açık kalacak (Borçlar listesinde görünür).` : '';
    const tamam = await onayIste('Aracı teslim et', `"${is.no}" numaralı iş teslim edildi olarak kapatılacak ve araca sonraki bakım hatırlatması yazılacak.${ek}`, 'Teslim et', false);
    if (!tamam) return;
    await cagir('isDurum', ds.id, 'teslim');
    bildir('İş teslim edildi. Sonraki bakım hatırlatması kaydedildi.');
    await yenile();
  },
  isGeriAl: async (ds) => {
    const tamam = await onayIste('Teslimi geri al', 'İş "Hazır" durumuna dönecek; teslim tarihi silinecek.', 'Geri al', false);
    if (!tamam) return;
    await cagir('isDurum', ds.id, 'hazir');
    await yenile();
  },
  isSil: async () => {
    const is = S.d.veri.isler.find(i => i.id === S.isId);
    if (!is) return;
    const tamam = await onayIste('İş emrini sil', `"${is.no}" iş emri, parça/işçilik/ödeme kayıtları ve fotoğraflarıyla birlikte silinecek. Stoktan düşülen parçalar stoğa geri eklenir. Bu işlem geri alınamaz.`, 'İşi sil');
    if (!tamam) return;
    await cagir('isSil', S.isId);
    bildir('İş emri silindi.');
    S.ekran = 'isler'; S.isId = null;
    await yenile();
  },

  fotoEkle: async (ds) => {
    const r = await window.api.fotoSec(ds.id);
    if (!r.ok) return bildir(r.hata || 'Fotoğraf eklenemedi.', 'hata');
    if (r.sonuc.eklenen > 0) { bildir(r.sonuc.eklenen + ' fotoğraf eklendi.'); await yenile(); }
  },
  fotoGoster: (ds) => modalAc('fotoGoster', '', { ad: 'fotoGoster', dosya: ds.dosya }),
  fotoSil: async (ds) => {
    const tamam = await onayIste('Fotoğrafı sil', 'Bu fotoğraf iş emrinden silinecek.', 'Sil');
    if (!tamam) return;
    await cagir('fotoSil', S.isId, ds.id);
    await yenile();
  },

  parcaEkleAc: () => modalAc('parcaEkle', 'Parça ekle'),
  parcaDuzenleAc: (ds) => modalAc('parcaDuzenle', 'Parçayı düzenle', { id: ds.id }),
  parcaSil: async (ds) => {
    const is = S.d.veri.isler.find(i => i.id === S.isId);
    const p = is && is.parcalar.find(x => x.id === ds.id);
    if (!p) return;
    const tamam = await onayIste('Parçayı sil', `"${p.ad}" (${p.adet} adet) hesaptan çıkarılacak${p.stokId ? ' ve stoğa geri eklenecek' : ''}.`, 'Sil');
    if (!tamam) return;
    await cagir('parcaSil', S.isId, ds.id);
    await yenile();
  },

  iscilikEkleAc: () => modalAc('iscilikEkle', 'İşçilik ekle'),
  iscilikDuzenleAc: (ds) => modalAc('iscilikDuzenle', 'İşçiliği düzenle', { id: ds.id }),
  iscilikSil: async (ds) => {
    const is = S.d.veri.isler.find(i => i.id === S.isId);
    const k = is && is.iscilik.find(x => x.id === ds.id);
    if (!k) return;
    const tamam = await onayIste('İşçiliği sil', `"${k.ad}" (${tl(k.tutar)}) hesaptan çıkarılacak.`, 'Sil');
    if (!tamam) return;
    await cagir('iscilikSil', S.isId, ds.id);
    await yenile();
  },

  odemeEkleAc: () => {
    const h = S.d.hesapMap[S.isId] || {};
    modalAc('odemeEkle', 'Ödeme al', { tutar: h.kalan > 0.004 ? h.kalan.toFixed(2).replace('.', ',') : '', tarih: S.d.bugun });
  },
  odemeAlKalan: () => {
    const h = S.d.hesapMap[S.isId] || {};
    modalAc('odemeEkle', 'Kalan ödemeyi al', { tutar: h.kalan > 0.004 ? h.kalan.toFixed(2).replace('.', ',') : '', tarih: S.d.bugun });
  },
  odemeSil: async (ds) => {
    const is = S.d.veri.isler.find(i => i.id === S.isId);
    const o = is && is.odemeler.find(x => x.id === ds.id);
    if (!o) return;
    const tamam = await onayIste('Ödemeyi sil', `${tl(o.tutar)} tutarındaki ödeme kaydı silinecek (yanlış girildiyse).`, 'Sil');
    if (!tamam) return;
    await cagir('odemeSil', S.isId, ds.id);
    await yenile();
  },

  fisYazdir: async () => {
    const r = await window.api.fisYazdir(S.isId, 'yazdir');
    if (!r.ok) return bildir(r.hata || 'Yazdırma başarısız.', 'hata');
    if (r.sonuc.yazdirildi) bildir('Servis fişi yazıcıya gönderildi.');
  },
  fisPdf: async () => {
    const r = await window.api.fisYazdir(S.isId, 'pdf');
    if (!r.ok) return bildir(r.hata || 'PDF oluşturulamadı.', 'hata');
    if (r.sonuc.dosya) bildir('PDF kaydedildi: ' + r.sonuc.dosya.split('\\').pop());
  },

  stokEkleAc: () => modalAc('stokEkle', 'Stoğa parça ekle'),
  stokDuzenleAc: (ds) => modalAc('stokDuzenle', 'Parçayı düzenle', { id: ds.id }),
  stokSil: async (ds) => {
    const s = S.d.veri.stok.find(x => x.id === ds.id);
    if (!s) return;
    const tamam = await onayIste('Stoktan sil', `"${s.ad}" stok listesinden silinecek. Geçmiş işlerdeki kayıtlar etkilenmez.`, 'Sil');
    if (!tamam) return;
    await cagir('stokSil', ds.id);
    await yenile();
  },

  ustaEkleAc: () => modalAc('ustaEkle', 'Usta ekle'),
  ustaDuzenleAc: (ds) => modalAc('ustaDuzenle', 'Ustayı düzenle', { id: ds.id }),
  ustaSil: async (ds) => {
    const u = S.d.veri.ustalar.find(x => x.id === ds.id);
    if (!u) return;
    const tamam = await onayIste('Ustayı sil', `"${u.ad}" listeden silinecek. Açık işi varsa önce devredilmelidir.`, 'Sil');
    if (!tamam) return;
    await cagir('ustaSil', ds.id);
    await yenile();
  },

  aracDuzenleAc: (ds) => modalAc('aracDuzenle', 'Araç bilgilerini düzenle', { id: ds.id }),
  sadeceAracKaydet: async (ds, el) => {
    const f = el.closest('form');
    const fd = new FormData(f);
    const arac = await cagir('aracKaydet', {
      plaka: f.dataset.plaka, sahipAd: fd.get('sahipAd'), telefon: fd.get('telefon'),
      marka: fd.get('marka'), model: fd.get('model'), yil: fd.get('yil'), guncelKm: fd.get('km')
    });
    bildir('Araç kaydedildi: ' + arac.plaka);
    girisAra();
    ekranCiz();
  },

  yedekAl: async () => {
    const r = await window.api.yedekAl();
    if (!r.ok) return bildir(r.hata || 'Yedek alınamadı.', 'hata');
    if (r.sonuc && r.sonuc.dosya) bildir('Yedek alındı: ' + r.sonuc.dosya.split('\\').pop());
  },
  yedekGeri: async () => {
    const r = await window.api.yedekGeri();
    if (!r.ok) return bildir(r.hata || 'Geri yüklenemedi.', 'hata');
    if (r.sonuc && !r.sonuc.iptal) {
      bildir(`Yedek geri yüklendi: ${r.sonuc.arac} araç, ${r.sonuc.is} iş, ${r.sonuc.stok} stok kalemi.`);
      S.ekran = 'bugun'; S.isId = null; S.girisSonuc = null; S.raporAyVeri = null;
      await yenile();
    }
  },
  klasorAc: async () => { await window.api.klasorAc(); },

  onayEvet: () => modalKapat(true),
  onayHayir: () => modalKapat(false),
  modalKapat: () => modalKapat(false),
  modalOrtu: (ds, el, e) => { if (e.target === el) modalKapat(false); }
};

document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-a]');
  if (!el) return;
  // İş satırı içindeki düğme (data-a="isAc") kendi işini yapsın; çakışma yok.
  const fn = AKSIYON[el.dataset.a];
  if (!fn) return;
  e.preventDefault();
  e.stopPropagation();
  try {
    await fn(el.dataset, el, e);
  } catch (err) {
    console.error(err);
    const inModal = $modal.contains(el);
    if (inModal) modalHataGoster(err.message || 'Hata'); else bildir(err.message || 'Bir hata oluştu.', 'hata');
  }
});

// ---------------- Olaylar: form gönderimi ----------------
async function formGonder(ad, form) {
  const fd = new FormData(form);
  const deger = (k) => (fd.get(k) == null ? '' : fd.get(k));

  if (ad === 'girisAra') {
    S.girisPlaka = deger('plaka');
    girisAra();
    S.odakPlaka = true;
    ekranCiz();
    return;
  }

  if (ad === 'isAc') {
    const plaka = form.dataset.plaka;
    const is = await cagir('isAcil', { plaka, sikayet: deger('sikayet'), km: deger('km'), ustaId: deger('ustaId') || null });
    bildir('İş emri açıldı: ' + is.no);
    S.girisPlaka = ''; S.girisSonuc = null;
    S.ekran = 'is'; S.isId = is.id;
    await yenile();
    return;
  }

  if (ad === 'yeniAracIs') {
    const plaka = form.dataset.plaka;
    const arac = await cagir('aracKaydet', {
      plaka, sahipAd: deger('sahipAd'), telefon: deger('telefon'),
      marka: deger('marka'), model: deger('model'), yil: deger('yil'), guncelKm: deger('km')
    });
    const is = await cagir('isAcil', { plaka: arac.plaka, sikayet: deger('sikayet'), km: deger('km'), ustaId: deger('ustaId') || null });
    bildir('Araç kaydedildi, iş emri açıldı: ' + is.no);
    S.girisPlaka = ''; S.girisSonuc = null;
    S.ekran = 'is'; S.isId = is.id;
    await yenile();
    return;
  }

  if (ad === 'isGuncelle') {
    const id = form.dataset.id;
    await cagir('isGuncelle', id, {
      sikayet: deger('sikayet'), km: deger('km'), ustaId: deger('ustaId') || null,
      notlar: deger('notlar'), indirim: deger('indirim') || 0
    });
    bildir('Değişiklikler kaydedildi.');
    await yenile();
    return;
  }

  if (ad === 'ayarlar') {
    await cagir('ayarlariGuncelle', {
      isletmeAdi: deger('isletmeAdi'), telefon: deger('telefon'), adres: deger('adres'),
      fisNotu: deger('fisNotu'), kdvOrani: deger('kdvOrani'), bakimAralikKm: deger('bakimAralikKm'),
      bakimAralikAy: deger('bakimAralikAy'), stokUyariSeviyesi: deger('stokUyariSeviyesi')
    });
    bildir('Ayarlar kaydedildi.');
    await yenile();
    return;
  }

  if (ad === 'modalParcaEkle') {
    const stokId = deger('stokId');
    if (stokId) {
      const r = await cagir('parcaEkle', S.isId, { stokId, adet: deger('adet'), birimFiyat: deger('birimFiyat') === '' ? undefined : deger('birimFiyat') });
      modalKapat();
      bildir('Parça eklendi. Stokta kalan: ' + r.stokAdedi + (r.stokAdedi <= 0 ? ' — dikkat, stok bitti!' : ''), r.stokAdedi <= 0 ? 'bilgi' : 'ok');
    } else {
      await cagir('parcaEkle', S.isId, { ad: deger('ad'), adet: deger('adet'), birimFiyat: deger('birimFiyat'), maliyet: deger('maliyet') });
      modalKapat();
      bildir('Parça eklendi.');
    }
    await yenile();
    return;
  }

  if (ad === 'modalParcaDuzenle') {
    const id = form.dataset.id;
    const is = S.d.veri.isler.find(i => i.id === S.isId);
    const p = is && is.parcalar.find(x => x.id === id);
    if (!p) { modalKapat(); return; }
    const alanlar = { adet: deger('adet'), birimFiyat: deger('birimFiyat') };
    if (!p.stokId) { alanlar.ad = deger('ad'); alanlar.maliyet = deger('maliyet'); }
    await cagir('parcaGuncelle', S.isId, id, alanlar);
    modalKapat();
    bildir('Parça güncellendi.');
    await yenile();
    return;
  }

  if (ad === 'modalIscilikEkle') {
    await cagir('iscilikEkle', S.isId, { ad: deger('ad'), tutar: deger('tutar') });
    modalKapat();
    bildir('İşçilik eklendi.');
    await yenile();
    return;
  }

  if (ad === 'modalIscilikDuzenle') {
    await cagir('iscilikGuncelle', S.isId, form.dataset.id, { ad: deger('ad'), tutar: deger('tutar') });
    modalKapat();
    bildir('İşçilik güncellendi.');
    await yenile();
    return;
  }

  if (ad === 'modalOdemeEkle') {
    await cagir('odemeEkle', S.isId, { tutar: deger('tutar'), yontem: deger('yontem'), not: deger('not'), tarih: deger('tarih') });
    modalKapat();
    bildir('Ödeme kaydedildi.');
    await yenile();
    return;
  }

  if (ad === 'modalStokEkle') {
    await cagir('stokEkle', { ad: deger('ad'), kod: deger('kod'), adet: deger('adet'), alisFiyat: deger('alisFiyat'), satisFiyat: deger('satisFiyat'), kritikSeviye: deger('kritikSeviye') });
    modalKapat();
    bildir('Parça stoğa eklendi.');
    await yenile();
    return;
  }

  if (ad === 'modalStokDuzenle') {
    await cagir('stokGuncelle', form.dataset.id, {
      ad: deger('ad'), kod: deger('kod'), adet: deger('adet'),
      alisFiyat: deger('alisFiyat'), satisFiyat: deger('satisFiyat'), kritikSeviye: deger('kritikSeviye')
    });
    modalKapat();
    bildir('Parça güncellendi.');
    await yenile();
    return;
  }

  if (ad === 'modalUstaEkle') {
    await cagir('ustaEkle', { ad: deger('ad'), rol: deger('rol') });
    modalKapat();
    bildir('Usta eklendi.');
    await yenile();
    return;
  }

  if (ad === 'modalUstaDuzenle') {
    await cagir('ustaGuncelle', form.dataset.id, { ad: deger('ad'), rol: deger('rol'), aktif: fd.get('aktif') === 'on' });
    modalKapat();
    bildir('Usta güncellendi.');
    await yenile();
    return;
  }

  if (ad === 'modalAracDuzenle') {
    const a = S.d.veri.araclar.find(x => x.id === form.dataset.id);
    if (!a) { modalKapat(); return; }
    await cagir('aracKaydet', {
      plaka: a.plaka, sahipAd: deger('sahipAd'), telefon: deger('telefon'), marka: deger('marka'),
      model: deger('model'), yil: deger('yil'), guncelKm: deger('guncelKm'), sonrakiBakimKm: deger('sonrakiBakimKm'),
      sonrakiBakimTarih: deger('sonrakiBakimTarih'), not: deger('not')
    });
    modalKapat();
    bildir('Araç bilgileri kaydedildi.');
    if (S.ekran === 'giris' && S.girisPlaka) girisAra();
    await yenile();
    return;
  }
}

document.addEventListener('submit', async (e) => {
  const f = e.target.closest('form[data-form]');
  if (!f) return;
  e.preventDefault();
  try {
    await formGonder(f.dataset.form, f);
  } catch (err) {
    console.error(err);
    if ($modal.contains(f)) modalHataGoster(err.message || 'Hata'); else bildir(err.message || 'Bir hata oluştu.', 'hata');
  }
});

// ---------------- Olaylar: input / change / klavye ----------------
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'hizliPlaka') return;
  if (t.id === 'plakaGiris') { girisCanliAra(t.value); return; }
  if (t.dataset && t.dataset.arama === 'isler') {
    S.islerArama = t.value;
    const hedef = document.getElementById('islerListe');
    if (hedef) hedef.innerHTML = islerListeHtml();
    return;
  }
  if (t.dataset && t.dataset.arama === 'stok') {
    S.stokArama = t.value;
    const hedef = document.getElementById('stokListe');
    if (hedef) hedef.innerHTML = stokListeHtml();
    return;
  }
});

document.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.matches && t.matches('[data-stok-secim]')) {
    const s = S.d.veri.stok.find(x => x.id === t.value);
    const f = t.closest('form');
    if (f) {
      if (s) {
        f.elements['birimFiyat'].value = s.satisFiyat;
        f.elements['adet'].value = f.elements['adet'].value || '1';
      }
      f.querySelectorAll('[data-stok-disi]').forEach(el => { el.style.display = s ? 'none' : ''; });
    }
    return;
  }
  if (t.matches && t.matches('[data-ay-secim]')) {
    const deger = t.value || buAyStr();
    S.raporYilAy = deger;
    const [y, m] = deger.split('-').map(Number);
    const r = await window.api.raporAy(y, m);
    if (r.ok) { S.raporAyVeri = r.sonuc; ekranCiz(); }
    else bildir(r.hata || 'Rapor alınamadı.', 'hata');
    return;
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && S.modal) modalKapat(false);
});

// Hızlı plaka araması: Enter'a basınca Yeni Giriş ekranında ara
const $hizli = document.getElementById('hizliPlaka');
$hizli.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const v = $hizli.value;
  if (!plakaNormu(v)) return;
  S.ekran = 'giris';
  S.girisPlaka = v;
  girisAra();
  S.odakPlaka = true;
  $hizli.value = '';
  ekranCiz();
  yanCiz();
});

// ---------------- Açılış ----------------
(async function basla() {
  await yenile();
})();
