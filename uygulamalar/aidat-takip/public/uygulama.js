'use strict';

/* ---------- yardımcılar ---------- */
const $ = (sec) => document.querySelector(sec);
const el = (etiket, sinif, metin) => {
  const d = document.createElement(etiket);
  if (sinif) d.className = sinif;
  if (metin !== undefined) d.textContent = metin;
  return d;
};
const para = (n) =>
  new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number(n) || 0) + ' TL';
const AY_ADLARI = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const ayAdi = (ay) => AY_ADLARI[ay - 1] || String(ay);
const bugunAy = new Date().getMonth() + 1;
const bugunYil = new Date().getFullYear();
const iki = (n) => String(n).padStart(2, '0');

function tarihGirdiDegeri(d = new Date()) {
  return `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}`;
}

let bildirimZaman;
function bildir(mesaj, tur = 'ok') {
  const b = $('#bildirim');
  b.textContent = mesaj;
  b.className = 'bildirim' + (tur === 'hata' ? ' hata' : '');
  b.hidden = false;
  clearTimeout(bildirimZaman);
  bildirimZaman = setTimeout(() => { b.hidden = true; }, 3200);
}

async function istek(yol, secenekler = {}) {
  const yanit = await fetch(yol, {
    headers: { 'Content-Type': 'application/json' },
    ...secenekler
  });
  let veri = null;
  try { veri = await yanit.json(); } catch (e) { veri = null; }
  if (!yanit.ok) throw new Error((veri && veri.hata) || 'İşlem tamamlanamadı.');
  return veri;
}

/* ---------- ekran yönetimi ---------- */
function ekranGoster(ad) {
  for (const s of ['giris', 'daireEkrani', 'yoneticiEkrani']) {
    $('#' + s).hidden = s !== ad;
  }
}

/* ---------- giriş ---------- */
let seciliRol = 'daire';

document.querySelectorAll('.sekme').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.sekme').forEach((b) => b.classList.remove('aktif'));
    btn.classList.add('aktif');
    seciliRol = btn.dataset.rol;
    $('#daireAlani').hidden = seciliRol !== 'daire';
    $('#girisHata').hidden = true;
  });
});

$('#girisForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const hata = $('#girisHata');
  hata.hidden = true;
  try {
    await istek('/api/giris', {
      method: 'POST',
      body: JSON.stringify({ rol: seciliRol, daireNo: $('#daireNo').value.trim(), sifre: $('#sifre').value })
    });
    $('#sifre').value = '';
    await basla();
  } catch (err) {
    hata.textContent = err.message;
    hata.hidden = false;
  }
});

async function cikis() {
  await istek('/api/cikis', { method: 'POST' });
  ekranGoster('giris');
}

$('#cikisBtn').addEventListener('click', cikis);
$('#cikisBtnY').addEventListener('click', cikis);

/* ---------- açılış ---------- */
async function basla() {
  const ben = await istek('/api/ben');
  if (!ben.giris) return ekranGoster('giris');
  if (ben.rol === 'yonetici') {
    ekranGoster('yoneticiEkrani');
    await yoneticiBaslat();
  } else {
    ekranGoster('daireEkrani');
    await daireYukle();
  }
}

/* ================= DAİRE EKRANI ================= */
let daireAidat = 750;

async function daireYukle() {
  const veri = await istek('/api/daire/ozet');
  daireAidat = veri.aylikAidat;

  $('#daireBaslik').textContent =
    `Daire ${veri.daire.no}` + (veri.daire.sakin ? ` · ${veri.daire.sakin}` : '');
  $('#yilSeciciAlan').textContent = veri.yil;

  const kart = $('.borc-karti');
  const d = veri.durum;
  kart.classList.toggle('borclu', d.borc > 0);
  kart.classList.toggle('temiz', d.borc === 0);

  $('#dbBorc').textContent = para(d.borc);
  $('#dbOdenen').textContent = para(d.odenen);
  $('#dbAidat').textContent = para(veri.aylikAidat);

  const gecikmeBilgi = $('#dbGecikmeBilgi');
  if (d.gecikmisAySayisi > 0) {
    gecikmeBilgi.textContent = `${d.gecikmisAySayisi} ay ödenmemiş · gecikme farkı ${para(d.gecikme)}`;
  } else if (d.aylar.length === 0) {
    gecikmeBilgi.textContent = 'Bu yıl için henüz borç işlemedi.';
  } else {
    gecikmeBilgi.textContent = 'Tüm aylar ödenmiş, gecikme yok.';
  }

  // Aylar
  const liste = $('#dbAylar');
  liste.innerHTML = '';
  if (d.aylar.length === 0) {
    liste.append(el('div', 'bos-durum', 'Bu yıl için henüz tahakkuk yok.'));
  }
  for (const a of d.aylar) {
    const satir = el('div', 'ay-satir ' + (a.odendi ? 'odendi' : 'gecikmis'));
    satir.append(el('span', 'ay-adi', a.ayAdi));
    const durum = el('span', 'ay-durum');
    if (a.odendi) {
      durum.append(el('span', 'rozet ok', 'Ödendi'));
    } else {
      durum.append(el('span', 'rozet eksik', 'Gecikmiş'));
      durum.append(document.createTextNode(`  +${para(a.gecikme)} gecikme farkı`));
    }
    satir.append(durum);
    satir.append(el('span', 'ay-tutar', para(a.toplam)));
    liste.append(satir);
  }

  // Apartman giderleri
  const tbody = $('#dbGiderler tbody');
  tbody.innerHTML = '';
  if (veri.giderler.length === 0) {
    const tr = el('tr');
    const td = el('td', null, 'Bu yıl için gider girilmemiş.');
    td.colSpan = 3;
    td.style.color = 'var(--soluk)';
    tr.append(td);
    tbody.append(tr);
  }
  for (const g of veri.giderler) {
    const tr = el('tr');
    tr.append(el('td', null, ayAdi(g.ay)));
    tr.append(el('td', null, g.kategori + (g.aciklama ? ' — ' + g.aciklama : '')));
    tr.append(el('td', 'sag', para(g.tutar)));
    tbody.append(tr);
  }
  $('#dbGiderToplam').textContent = para(veri.giderToplam);
}

$('#daireSifreForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await istek('/api/daire/sifre', {
      method: 'POST',
      body: JSON.stringify({ mevcut: $('#dMevcut').value, yeni: $('#dYeni').value })
    });
    $('#dMevcut').value = '';
    $('#dYeni').value = '';
    bildir('Şifreniz değiştirildi.');
  } catch (err) {
    bildir(err.message, 'hata');
  }
});

/* ================= YÖNETİCİ PANELİ ================= */
let yil = bugunYil;
let daireListesi = [];

function yilSecimiDoldur(secim) {
  secim.innerHTML = '';
  for (let y = bugunYil; y >= bugunYil - 4; y--) {
    const o = el('option', null, String(y));
    o.value = y;
    if (y === yil) o.selected = true;
    secim.append(o);
  }
}

$('#yilSecimY').addEventListener('change', (e) => {
  yil = Number(e.target.value);
  yoneticiYukle();
});

document.querySelectorAll('.ust-sekme').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.ust-sekme').forEach((b) => b.classList.remove('aktif'));
    btn.classList.add('aktif');
    document.querySelectorAll('.gorunum').forEach((g) => (g.hidden = true));
    $('#g-' + btn.dataset.gorunum).hidden = false;
  });
});

function aySecimiDoldur(secim, varsayilan) {
  secim.innerHTML = '';
  for (let a = 1; a <= 12; a++) {
    const o = el('option', null, ayAdi(a));
    o.value = a;
    if (a === varsayilan) o.selected = true;
    secim.append(o);
  }
}

async function yoneticiBaslat() {
  yilSecimiDoldur($('#yilSecimY'));
  aySecimiDoldur($('#oAy'), bugunAy);
  aySecimiDoldur($('#gAy'), bugunAy);
  $('#oTarih').value = tarihGirdiDegeri();
  $('#gTarih').value = tarihGirdiDegeri();
  await yoneticiYukle();
}

async function yoneticiYukle() {
  await Promise.all([ozetYukle(), dairelerYukle(), odemelerYukle(), giderlerYukle(), ayarlariYukle()]);
}

/* --- yıl özeti --- */
async function ozetYukle() {
  const veri = await istek(`/api/yonetici/ozet?yil=${yil}`);
  const k = $('#ozetKutular');
  k.innerHTML = '';

  const kutu = (etiket, deger, sinif = '', not = '') => {
    const d = el('div', 'ozet-kutu ' + sinif);
    d.append(el('span', 'etiket', etiket));
    d.append(el('strong', null, deger));
    if (not) d.append(el('div', 'not', not));
    k.append(d);
  };

  kutu(`Kasada (${yil})`, para(veri.ozet.kasa), 'kasa', 'Toplanan − harcanan');
  kutu('Toplanan aidat', para(veri.ozet.toplanan), '', `${veri.yil} yılı ödemeleri`);
  kutu('Harcanan', para(veri.ozet.harcanan), '', 'asansör, temizlik, elektrik…');
  kutu('Bekleyen borç', para(veri.ozet.bekleyen), veri.ozet.bekleyen > 0 ? 'eksi' : '', 'gecikme farkı dahil');
  kutu('Gecikme farkı', para(veri.ozet.gecikmeFarki), '', 'ödenmemiş aylardan');

  // aylık tablo
  const tbody = $('#aylikTablo tbody');
  tbody.innerHTML = '';
  for (const a of veri.aylik) {
    if (a.toplanan === 0 && a.harcanan === 0) continue;
    const tr = el('tr');
    tr.append(el('td', null, a.ayAdi));
    tr.append(el('td', 'sag', para(a.toplanan)));
    tr.append(el('td', 'sag', para(a.harcanan)));
    const fark = el('td', 'sag', para(a.net));
    if (a.net < 0) fark.style.color = 'var(--kirmizi)';
    tr.append(fark);
    tbody.append(tr);
  }
  if (!tbody.children.length) {
    const tr = el('tr');
    const td = el('td', null, 'Bu yıl için henüz hareket yok.');
    td.colSpan = 4;
    td.style.color = 'var(--soluk)';
    tr.append(td);
    tbody.append(tr);
  }

  // gider dağılımı
  const dagilim = $('#kategoriListe');
  dagilim.innerHTML = '';
  const enBuyuk = Math.max(1, ...veri.kategoriler.map((x) => x.tutar));
  if (!veri.kategoriler.length) dagilim.append(el('div', 'bos-durum', 'Gider girilmemiş.'));
  for (const kat of veri.kategoriler) {
    const satir = el('div', 'dagilim-satir');
    satir.append(el('span', 'ad', kat.kategori));
    const cubuk = el('span', 'cubuk');
    const i = el('i');
    i.style.width = Math.round((kat.tutar / enBuyuk) * 100) + '%';
    cubuk.append(i);
    satir.append(cubuk);
    satir.append(el('span', 'tutar', para(kat.tutar)));
    dagilim.append(satir);
  }

  // gecikenler
  const gec = $('#gecikenListe');
  gec.innerHTML = '';
  if (!veri.gecikenler.length) {
    gec.append(el('div', 'bos-durum', 'Geciken daire yok.'));
  }
  for (const d of veri.gecikenler) {
    const satir = el('div', 'geciken-satir');
    const sol = el('div');
    sol.append(el('span', 'no', `Daire ${d.no}`));
    sol.append(el('span', null, d.sakin || ''));
    sol.append(el('div', 'kucuk-bilgi', `${d.gecikmisAySayisi} ay gecikmiş · gecikme ${para(d.gecikme)}`));
    satir.append(sol);
    satir.append(el('span', 'tutar', para(d.borc)));
    gec.append(satir);
  }
}

/* --- daireler --- */
async function dairelerYukle() {
  const veri = await istek(`/api/yonetici/daireler?yil=${yil}`);
  daireListesi = veri.daireler;

  const tbody = $('#daireTablo tbody');
  tbody.innerHTML = '';
  for (const d of daireListesi) {
    const tr = el('tr', 'tiklanir');
    tr.dataset.id = d.id;
    tr.append(el('td', null, d.no));
    tr.append(el('td', null, d.sakin || '—'));
    tr.append(el('td', 'sag', `${d.aylar.filter((a) => a.odendi).length} / ${d.aylar.length}`));
    const borc = el('td', 'sag', para(d.borc));
    if (d.borc > 0) borc.style.color = 'var(--kirmizi)';
    else borc.style.color = 'var(--ana)';
    tr.append(borc);
    tr.addEventListener('click', () => daireDuzenleAc(d));
    tbody.append(tr);
  }

  // ödeme formundaki daire listesi
  const sel = $('#oDaire');
  const secili = sel.value;
  sel.innerHTML = '';
  for (const d of daireListesi) {
    const o = el('option', null, `Daire ${d.no}${d.sakin ? ' — ' + d.sakin : ''}`);
    o.value = d.id;
    if (String(d.id) === secili) o.selected = true;
    sel.append(o);
  }
}

function daireDuzenleAc(d) {
  const kart = $('#daireDuzenleKart');
  kart.hidden = false;
  $('#ddBaslik').textContent = `Daire ${d.no} düzenle`;
  $('#ddNo').value = d.no;
  $('#ddSakin').value = d.sakin || '';
  $('#ddSifre').value = '';
  kart.dataset.id = d.id;
  kart.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

$('#daireDuzenleForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = $('#daireDuzenleKart').dataset.id;
  try {
    await istek(`/api/yonetici/daire/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ sakin: $('#ddSakin').value, sifre: $('#ddSifre').value || undefined })
    });
    $('#daireDuzenleKart').hidden = true;
    bildir('Daire bilgisi güncellendi.');
    await yoneticiYukle();
  } catch (err) {
    bildir(err.message, 'hata');
  }
});

/* --- ödemeler --- */
$('#odemeForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await istek('/api/yonetici/odeme', {
      method: 'POST',
      body: JSON.stringify({
        daireId: Number($('#oDaire').value),
        ay: Number($('#oAy').value),
        yil,
        tutar: Number($('#oTutar').value),
        tarih: $('#oTarih').value || null,
        not: $('#oNot').value
      })
    });
    $('#oNot').value = '';
    bildir('Ödeme kaydedildi.');
    await yoneticiYukle();
  } catch (err) {
    bildir(err.message, 'hata');
  }
});

async function odemelerYukle() {
  const veri = await istek(`/api/yonetici/odemeler?yil=${yil}`);
  const tbody = $('#odemeTablo tbody');
  tbody.innerHTML = '';
  if (!veri.odemeler.length) {
    const tr = el('tr');
    const td = el('td', null, 'Bu yıl için ödeme girilmemiş.');
    td.colSpan = 5;
    td.style.color = 'var(--soluk)';
    tr.append(td);
    tbody.append(tr);
    return;
  }
  for (const o of veri.odemeler) {
    const tr = el('tr');
    tr.append(el('td', null, `Daire ${o.daire_no}` + (o.sakin ? ` — ${o.sakin}` : '')));
    tr.append(el('td', null, ayAdi(o.ay)));
    tr.append(el('td', 'sag', para(o.tutar)));
    tr.append(el('td', null, (o.tarih || '').slice(0, 10)));
    const td = el('td');
    const btn = el('button', 'btn tehlike kucuk', 'Sil');
    btn.addEventListener('click', async () => {
      if (!confirm(`Daire ${o.daire_no} — ${ayAdi(o.ay)} ${yil} ödemesi silinsin mi?`)) return;
      try {
        await istek(`/api/yonetici/odeme/${o.id}`, { method: 'DELETE' });
        bildir('Ödeme silindi.');
        await yoneticiYukle();
      } catch (err) {
        bildir(err.message, 'hata');
      }
    });
    td.append(btn);
    tr.append(td);
    tbody.append(tr);
  }
}

/* --- giderler --- */
$('#giderForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await istek('/api/yonetici/gider', {
      method: 'POST',
      body: JSON.stringify({
        ay: Number($('#gAy').value),
        yil,
        kategori: $('#gKategori').value,
        aciklama: $('#gAciklama').value,
        tutar: Number($('#gTutar').value),
        tarih: $('#gTarih').value || null
      })
    });
    $('#gTutar').value = '';
    $('#gAciklama').value = '';
    bildir('Gider kaydedildi.');
    await yoneticiYukle();
  } catch (err) {
    bildir(err.message, 'hata');
  }
});

async function giderlerYukle() {
  const veri = await istek(`/api/yonetici/giderler?yil=${yil}`);
  const tbody = $('#giderTablo tbody');
  tbody.innerHTML = '';
  let toplam = 0;
  if (!veri.giderler.length) {
    const tr = el('tr');
    const td = el('td', null, 'Bu yıl için gider girilmemiş.');
    td.colSpan = 5;
    td.style.color = 'var(--soluk)';
    tr.append(td);
    tbody.append(tr);
  }
  for (const g of veri.giderler) {
    toplam += g.tutar;
    const tr = el('tr');
    tr.append(el('td', null, ayAdi(g.ay)));
    tr.append(el('td', null, g.kategori));
    tr.append(el('td', null, g.aciklama || '—'));
    tr.append(el('td', 'sag', para(g.tutar)));
    const td = el('td');
    const btn = el('button', 'btn tehlike kucuk', 'Sil');
    btn.addEventListener('click', async () => {
      if (!confirm(`${ayAdi(g.ay)} ${yil} — ${g.kategori} gideri silinsin mi?`)) return;
      try {
        await istek(`/api/yonetici/gider/${g.id}`, { method: 'DELETE' });
        bildir('Gider silindi.');
        await yoneticiYukle();
      } catch (err) {
        bildir(err.message, 'hata');
      }
    });
    td.append(btn);
    tr.append(td);
    tbody.append(tr);
  }
  $('#giderToplamT').textContent = para(toplam);
}

/* --- ayarlar --- */
let gecerliAyarlar = { aylikAidat: 750, gecikmeOrani: 0.05 };

async function ayarlariYukle() {
  gecerliAyarlar = await istek('/api/ayarlar');
  $('#aAidat').value = gecerliAyarlar.aylikAidat;
  $('#aOran').value = Math.round(gecerliAyarlar.gecikmeOrani * 1000) / 10;
  $('#oTutar').value = gecerliAyarlar.aylikAidat;
}

$('#ayarForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await istek('/api/yonetici/ayarlar', {
      method: 'PATCH',
      body: JSON.stringify({
        aylikAidat: Number($('#aAidat').value),
        gecikmeOrani: Number($('#aOran').value) / 100
      })
    });
    bildir('Ayarlar kaydedildi.');
    await yoneticiYukle();
  } catch (err) {
    bildir(err.message, 'hata');
  }
});

$('#yoneticiSifreForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await istek('/api/yonetici/ayarlar', {
      method: 'PATCH',
      body: JSON.stringify({ mevcutSifre: $('#yMevcut').value, yeniSifre: $('#yYeni').value })
    });
    $('#yMevcut').value = '';
    $('#yYeni').value = '';
    bildir('Yönetici şifresi değiştirildi.');
  } catch (err) {
    bildir(err.message, 'hata');
  }
});

/* ---------- başlat ---------- */
basla().catch((err) => {
  ekranGoster('giris');
  const hata = $('#girisHata');
  hata.textContent = 'Sunucuya ulaşılamadı: ' + err.message;
  hata.hidden = false;
});
