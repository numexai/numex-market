'use strict';

// Servis fişi HTML'i üretir (yazdırma ve PDF için ortak).

const { DURUMLAR } = require('./store');

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

function tl(n) {
  const x = Number(n) || 0;
  return x.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₺';
}

function tarihGoster(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function fisHtml(depo, isId) {
  const is = depo.isBul(isId);
  const arac = depo.veri.araclar.find(a => a.id === is.aracId) || {};
  const a = depo.veri.ayarlar;
  const h = depo.hesap(is);
  const usta = is.ustaId ? depo.ustaAdi(is.ustaId) : '';

  const parcaSatir = is.parcalar.map(p => `
      <tr>
        <td>${esc(p.ad)}${p.kod ? ' <span class="soluk">(' + esc(p.kod) + ')</span>' : ''}</td>
        <td class="sag">${esc(p.adet)}</td>
        <td class="sag">${tl(p.birimFiyat)}</td>
        <td class="sag">${tl(p.adet * p.birimFiyat)}</td>
      </tr>`).join('');

  const iscilikSatir = is.iscilik.map(i => `
      <tr>
        <td colspan="3">${esc(i.ad)}</td>
        <td class="sag">${tl(i.tutar)}</td>
      </tr>`).join('');

  const odemeSatir = is.odemeler.map(o => `
      <tr>
        <td>${esc(String(o.tarih).slice(8, 10) + '.' + String(o.tarih).slice(5, 7) + '.' + String(o.tarih).slice(0, 4))} — ${esc(o.yontem)}${o.not ? ' · ' + esc(o.not) : ''}</td>
        <td class="sag">${tl(o.tutar)}</td>
      </tr>`).join('');

  return `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<title>Servis Fişi ${esc(is.no)}</title>
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", Arial, sans-serif; color: #1a1f26; font-size: 13px; margin: 0; }
  .baslik { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #0f2a43; padding-bottom: 10px; margin-bottom: 14px; }
  .isletme { font-size: 22px; font-weight: 800; color: #0f2a43; letter-spacing: .3px; }
  .altbilgi { color: #55606d; font-size: 12px; line-height: 1.5; }
  .fisno { text-align: right; }
  .fisno .no { font-size: 18px; font-weight: 700; color: #c2410c; }
  .kutu { border: 1px solid #c9d2dc; border-radius: 6px; padding: 9px 12px; margin-bottom: 10px; }
  .kutu h3 { margin: 0 0 6px; font-size: 11px; text-transform: uppercase; letter-spacing: .8px; color: #64707d; font-weight: 700; }
  .izgara { display: grid; grid-template-columns: 1fr 1fr; gap: 2px 18px; }
  .izgara div { line-height: 1.55; }
  .etiket { color: #64707d; display: inline-block; min-width: 88px; }
  table { width: 100%; border-collapse: collapse; margin-top: 4px; }
  th, td { padding: 6px 6px; border-bottom: 1px solid #e3e8ee; text-align: left; vertical-align: top; }
  th { font-size: 11px; text-transform: uppercase; letter-spacing: .6px; color: #64707d; border-bottom: 1.5px solid #9aa7b4; }
  .sag { text-align: right; white-space: nowrap; }
  .soluk { color: #8a96a3; font-size: 11px; }
  .toplamlar { margin-left: auto; width: 280px; margin-top: 8px; }
  .toplamlar td { border: none; padding: 3px 6px; }
  .toplamlar .buyuk td { font-size: 17px; font-weight: 800; color: #0f2a43; border-top: 2px solid #0f2a43; padding-top: 6px; }
  .kalan { color: #b91c1c; font-weight: 700; }
  .odendi { color: #15803d; font-weight: 700; }
  .not { margin-top: 14px; padding-top: 8px; border-top: 1px dashed #9aa7b4; color: #55606d; font-size: 12px; display: flex; justify-content: space-between; gap: 20px; }
  .imza { margin-top: 26px; display: flex; justify-content: space-between; gap: 40px; }
  .imza div { flex: 1; border-top: 1px solid #1a1f26; padding-top: 4px; font-size: 12px; color: #55606d; }
  @media screen { body { max-width: 820px; margin: 24px auto; padding: 0 18px; } }
  @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
</style>
</head>
<body>
  <div class="baslik">
    <div>
      <div class="isletme">${esc(a.isletmeAdi || 'Oto Tamirhane')}</div>
      <div class="altbilgi">
        ${a.adres ? esc(a.adres) + '<br>' : ''}
        ${a.telefon ? 'Tel: ' + esc(a.telefon) : ''}
      </div>
    </div>
    <div class="fisno">
      <div class="altbilgi">SERVİS FİŞİ</div>
      <div class="no">No: ${esc(is.no)}</div>
      <div class="altbilgi">Giriş: ${tarihGoster(is.acilis)}</div>
      ${is.kapanis ? '<div class="altbilgi">Teslim: ' + tarihGoster(is.kapanis) + '</div>' : ''}
    </div>
  </div>

  <div class="kutu">
    <h3>Araç ve Müşteri</h3>
    <div class="izgara">
      <div><span class="etiket">Plaka</span><b>${esc(arac.plaka || '')}</b></div>
      <div><span class="etiket">Sahibi</span>${esc(arac.sahipAd || '—')}</div>
      <div><span class="etiket">Marka/Model</span>${esc([arac.marka, arac.model].filter(Boolean).join(' ') || '—')}</div>
      <div><span class="etiket">Telefon</span>${esc(arac.telefon || '—')}</div>
      <div><span class="etiket">Kilometre</span>${is.km ? Number(is.km).toLocaleString('tr-TR') + ' km' : '—'}</div>
      <div><span class="etiket">Usta</span>${esc(usta || '—')}</div>
      <div style="grid-column: 1 / -1"><span class="etiket">Şikâyet</span>${esc(is.sikayet)}</div>
      ${is.notlar ? '<div style="grid-column: 1 / -1"><span class="etiket">Not</span>' + esc(is.notlar) + '</div>' : ''}
    </div>
  </div>

  <div class="kutu">
    <h3>Yapılan İşler ve Parçalar</h3>
    <table>
      <thead>
        <tr><th>Açıklama</th><th class="sag">Adet</th><th class="sag">Birim</th><th class="sag">Tutar</th></tr>
      </thead>
      <tbody>
        ${iscilikSatir || ''}
        ${parcaSatir || ''}
        ${(!is.iscilik.length && !is.parcalar.length) ? '<tr><td colspan="4" class="soluk">Kalem girilmemiş.</td></tr>' : ''}
      </tbody>
    </table>

    <table class="toplamlar">
      <tr><td>Parçalar</td><td class="sag">${tl(h.parca)}</td></tr>
      <tr><td>İşçilik</td><td class="sag">${tl(h.iscilik)}</td></tr>
      ${h.indirim > 0 ? '<tr><td>İndirim</td><td class="sag">− ' + tl(h.indirim) + '</td></tr>' : ''}
      ${h.kdv > 0 ? `<tr><td>KDV (%${esc(a.kdvOrani)})</td><td class="sag">${tl(h.kdv)}</td></tr>` : ''}
      <tr class="buyuk"><td>TOPLAM</td><td class="sag">${tl(h.toplam)}</td></tr>
      ${h.odenen > 0 ? '<tr><td>Ödenen</td><td class="sag">' + tl(h.odenen) + '</td></tr>' : ''}
      ${h.kalan > 0.004
        ? '<tr><td class="kalan">Kalan</td><td class="sag kalan">' + tl(h.kalan) + '</td></tr>'
        : '<tr><td class="odendi">Ödendi</td><td class="sag odendi">Tamam</td></tr>'}
    </table>
    ${odemeSatir ? '<table><thead><tr><th>Ödemeler</th><th class="sag">Tutar</th></tr></thead><tbody>' + odemeSatir + '</tbody></table>' : ''}
  </div>

  ${(arac.sonrakiBakimKm || arac.sonrakiBakimTarih) ? `
  <div class="kutu">
    <h3>Sonraki Bakım Hatırlatması</h3>
    ${arac.sonrakiBakimKm ? '<div>Kilometre: <b>' + Number(arac.sonrakiBakimKm).toLocaleString('tr-TR') + ' km</b></div>' : ''}
    ${arac.sonrakiBakimTarih ? '<div>Tarih: <b>' + esc(String(arac.sonrakiBakimTarih).slice(8, 10) + '.' + String(arac.sonrakiBakimTarih).slice(5, 7) + '.' + String(arac.sonrakiBakimTarih).slice(0, 4)) + '</b></div>' : ''}
  </div>` : ''}

  <div class="not">
    <span>${esc(a.fisNotu || '')}</span>
    <span>Durum: ${esc(DURUMLAR[is.durum] || is.durum)}</span>
  </div>

  <div class="imza">
    <div>Müşteri imzası</div>
    <div>Yetkili</div>
  </div>
</body>
</html>`;
}

module.exports = { fisHtml, esc, tl };
