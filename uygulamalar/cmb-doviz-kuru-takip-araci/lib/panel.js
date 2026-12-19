'use strict';

// Web paneli: http://localhost:4600
// Üstte bugünün kurları, altta son 30 günün USD + EUR satış kuru SVG çizgi grafiği.
// Hiçbir dış kütüphane / CDN / yazı tipi kullanılmaz.

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { bugunGetir, gunGetir } = require('./tcmb');
const { gunEkle, gunAdi, kisaTarih } = require('./tarih');
const { ANA_KODLAR, kurBul, sayiYaz } = require('./rapor');

// Paket kökündeki giriş sayfası (API'den veriyi çekip kendi çizer).
const GIRIS_DOSYASI = path.join(__dirname, '..', 'index.html');

const SERILER = [
  { kod: 'USD', ad: 'USD satış', renk: '#1a5fb4' },
  { kod: 'EUR', ad: 'EUR satış', renk: '#c64700' },
];

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Sınırlı eşzamanlılıkla sırayı koruyan harita. */
async function eszamanli(isler, sinir = 5) {
  const sonuclar = new Array(isler.length);
  let sira = 0;
  async function isci() {
    while (sira < isler.length) {
      const benim = sira++;
      sonuclar[benim] = await isler[benim]();
    }
  }
  await Promise.all(Array.from({ length: Math.min(sinir, isler.length) }, isci));
  return sonuclar;
}

/** Panel için tüm veriyi toplar (önbellek üzerinden; her gün en fazla bir kez çekilir). */
async function panelVerisi(ctx, pencereGun = 30) {
  const bugun = await bugunGetir(ctx);
  const gunler = [];
  for (let i = pencereGun - 1; i >= 0; i--) gunler.push(gunEkle(ctx.bugun, -i));

  const sonuclar = await eszamanli(gunler.map((t) => () => gunGetir(t, ctx)), 5);

  const seriler = SERILER.map((s) => ({
    ...s,
    noktalar: gunler
      .map((t, i) => {
        const r = sonuclar[i];
        if (!r || r.durum !== 'veri') return null;
        const kur = kurBul(r.kurlar, s.kod);
        return kur && kur.satis != null ? { tarih: t, deger: kur.satis } : null;
      })
      .filter(Boolean),
  }));

  return { bugun, gunler, seriler, sonuclar, cevrimdisi: ctx.agHatasi };
}

/** Kütüphanesiz SVG çizgi grafiği. Dönen metin panel içine gömülür. */
function svgGrafik(seriler, gunler, genislik = 920, yukseklik = 360) {
  const sol = 76;
  const sag = 62;
  const ust = 20;
  const alt = 44;
  const icW = genislik - sol - sag;
  const icH = yukseklik - ust - alt;

  const degerler = seriler.flatMap((s) => s.noktalar.map((n) => n.deger));
  if (degerler.length === 0) return '';

  let enAz = Math.min(...degerler);
  let enCok = Math.max(...degerler);
  const fark = enCok - enAz || Math.max(Math.abs(enAz) * 0.02, 0.01);
  enAz -= fark * 0.1;
  enCok += fark * 0.1;

  const indis = new Map(gunler.map((t, i) => [t, i]));
  const x = (t) => sol + (gunler.length <= 1 ? icW / 2 : (indis.get(t) / (gunler.length - 1)) * icW);
  const y = (d) => ust + (1 - (d - enAz) / (enCok - enAz)) * icH;

  const p = [];
  p.push(
    `<svg viewBox="0 0 ${genislik} ${yukseklik}" role="img" aria-label="Son ${gunler.length} günün USD ve EUR satış kuru çizgi grafiği" xmlns="http://www.w3.org/2000/svg" class="grafik">`
  );

  // Yatay ızgara + y ekseni etiketleri
  const adim = 4;
  for (let i = 0; i <= adim; i++) {
    const deger = enAz + ((enCok - enAz) * i) / adim;
    const py = y(deger);
    p.push(`<line x1="${sol}" y1="${py.toFixed(1)}" x2="${genislik - sag}" y2="${py.toFixed(1)}" stroke="#dfe4ea" stroke-width="1"/>`);
    p.push(`<text x="${sol - 8}" y="${(py + 4).toFixed(1)}" text-anchor="end" font-size="12" fill="#5b6776">${sayiYaz(deger, 2)}</text>`);
  }

  // X ekseni: her 5 günde bir tarih + son gün
  gunler.forEach((t, i) => {
    const sonuncu = i === gunler.length - 1;
    if (i % 5 !== 0 && !sonuncu) return;
    const px = x(t);
    p.push(`<line x1="${px.toFixed(1)}" y1="${ust}" x2="${px.toFixed(1)}" y2="${ust + icH}" stroke="#eef1f4" stroke-width="1"/>`);
    p.push(`<text x="${px.toFixed(1)}" y="${yukseklik - 18}" text-anchor="${sonuncu ? 'end' : 'middle'}" font-size="12" fill="#5b6776">${kisaTarih(t)}</text>`);
  });
  p.push(`<line x1="${sol}" y1="${ust + icH}" x2="${genislik - sag}" y2="${ust + icH}" stroke="#9aa5b1" stroke-width="1"/>`);

  // Seriler
  for (const s of seriler) {
    if (!s.noktalar.length) continue;
    const yol = s.noktalar
      .map((n, i) => `${i === 0 ? 'M' : 'L'}${x(n.tarih).toFixed(1)} ${y(n.deger).toFixed(1)}`)
      .join(' ');
    p.push(`<path d="${yol}" fill="none" stroke="${s.renk}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`);
    for (const n of s.noktalar) {
      p.push(
        `<circle cx="${x(n.tarih).toFixed(1)}" cy="${y(n.deger).toFixed(1)}" r="3" fill="#ffffff" stroke="${s.renk}" stroke-width="2"><title>${n.tarih} ${esc(s.ad)}: ${sayiYaz(n.deger)}</title></circle>`
      );
    }
    const son = s.noktalar[s.noktalar.length - 1];
    p.push(
      `<text x="${(x(son.tarih) + 8).toFixed(1)}" y="${(y(son.deger) + 4).toFixed(1)}" font-size="12" font-weight="600" fill="${s.renk}">${sayiYaz(son.deger, 2)}</text>`
    );
  }

  p.push('</svg>');
  return p.join('\n');
}

function panelHtml(veri) {
  const { bugun, gunler, seriler, sonuclar, cevrimdisi } = veri;
  const b = bugun && bugun.durum === 'veri' ? bugun : null;
  const grafik = svgGrafik(seriler, gunler);
  const notlar = [];

  if (!b) {
    notlar.push(`<div class="uyari">${esc(bugun?.mesaj || 'Bugünün kurları alınamadı.')}</div>`);
  } else {
    if (bugun.cevrimdisi || cevrimdisi) {
      notlar.push(
        `<div class="uyari">${esc(bugun.cevrimdisi || cevrimdisi)} Saklanan yerel veri gösteriliyor (son bülten: ${esc(bugun.tarih)}).</div>`
      );
    }
    if (bugun.bugun && bugun.tarih !== bugun.bugun) {
      notlar.push(
        `<div class="bilgi">Bugün (${esc(bugun.bugun)}) TCMB bülteni yayınlamıyor; gösterilen son bülten ${esc(bugun.tarih)} tarihli.</div>`
      );
    }
  }

  const kartlar = b
    ? ANA_KODLAR.map((kod) => {
        const k = kurBul(b.kurlar, kod);
        if (!k) return '';
        return `<div class="kart">
          <div class="kart-ust"><span class="kart-kod">${esc(k.kod)}</span><span class="kart-ad">${esc(k.isim)}</span></div>
          <div class="kart-satir"><span>Alış</span><b>${sayiYaz(k.alis)}</b></div>
          <div class="kart-satir"><span>Satış</span><b>${sayiYaz(k.satis)}</b></div>
        </div>`;
      }).join('\n')
    : '';

  const lejant = seriler
    .map(
      (s) =>
        `<span class="lejant-oge"><span class="cizgi" style="background:${s.renk}"></span>${esc(s.ad)}</span>`
    )
    .join('');

  // Erişilebilirlik + ayrıntı için günlük değer tablosu
  const tabloSatir = gunler
    .map((t, i) => {
      const r = sonuclar[i];
      const usd = r && r.durum === 'veri' ? kurBul(r.kurlar, 'USD') : null;
      const eur = r && r.durum === 'veri' ? kurBul(r.kurlar, 'EUR') : null;
      const bosMu = !usd && !eur;
      return `<tr><td>${esc(t)}</td><td>${esc(gunAdi(t))}</td>${
        bosMu
          ? `<td colspan="2" class="yok">${esc(r?.durum === 'hata' ? 'alınamadı' : 'yayın yok')}</td>`
          : `<td class="sayi">${usd ? sayiYaz(usd.satis) : '-'}</td><td class="sayi">${eur ? sayiYaz(eur.satis) : '-'}</td>`
      }</tr>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>TCMB Döviz Kuru Paneli</title>
<link rel="icon" href="data:,">
<style>
  :root { --zemin:#f4f6f8; --kart:#ffffff; --yazi:#1c2430; --soluk:#5b6776; --cizgi:#dfe4ea; }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--zemin); color:var(--yazi); font-family: "Segoe UI", system-ui, -apple-system, Roboto, Arial, sans-serif; line-height:1.45; }
  .kap { max-width: 1040px; margin: 0 auto; padding: 28px 20px 48px; }
  header h1 { margin: 0 0 4px; font-size: 26px; letter-spacing: -0.01em; }
  header p { margin: 0; color: var(--soluk); font-size: 14px; }
  .uyari { margin-top: 16px; padding: 12px 14px; border-radius: 10px; background: #fff4e5; border: 1px solid #f0c48a; color: #7a4700; font-size: 14px; }
  .bilgi { margin-top: 16px; padding: 12px 14px; border-radius: 10px; background: #eaf2fd; border: 1px solid #b9d3f5; color: #1c4c8a; font-size: 14px; }
  h2 { font-size: 16px; margin: 28px 0 10px; color: var(--yazi); }
  .kartlar { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; }
  .kart { background: var(--kart); border: 1px solid var(--cizgi); border-radius: 12px; padding: 16px 18px; box-shadow: 0 1px 2px rgba(16,24,40,0.04); }
  .kart-ust { display: flex; align-items: baseline; gap: 8px; margin-bottom: 10px; }
  .kart-kod { font-size: 20px; font-weight: 700; }
  .kart-ad { font-size: 13px; color: var(--soluk); }
  .kart-satir { display: flex; justify-content: space-between; padding: 4px 0; border-top: 1px dashed var(--cizgi); font-size: 15px; }
  .kart-satir span { color: var(--soluk); }
  .panel { background: var(--kart); border: 1px solid var(--cizgi); border-radius: 12px; padding: 18px 18px 10px; box-shadow: 0 1px 2px rgba(16,24,40,0.04); }
  .lejant { display: flex; gap: 18px; flex-wrap: wrap; font-size: 14px; color: var(--soluk); margin-bottom: 6px; }
  .lejant-oge { display: inline-flex; align-items: center; gap: 7px; }
  .cizgi { display: inline-block; width: 22px; height: 3px; border-radius: 2px; }
  .grafik { width: 100%; height: auto; display: block; }
  .bos { color: var(--soluk); font-size: 14px; padding: 24px 0; }
  details { margin-top: 22px; background: var(--kart); border: 1px solid var(--cizgi); border-radius: 12px; padding: 12px 16px; }
  summary { cursor: pointer; font-size: 14px; color: var(--soluk); }
  table { width: 100%; border-collapse: collapse; font-size: 14px; margin-top: 10px; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--cizgi); }
  th { color: var(--soluk); font-weight: 600; }
  td.sayi, th.sayi { text-align: right; font-variant-numeric: tabular-nums; }
  td.yok { color: var(--soluk); font-style: italic; }
  footer { margin-top: 22px; font-size: 12px; color: var(--soluk); }
</style>
</head>
<body>
<div class="kap">
  <header>
    <h1>TCMB Döviz Kuru Paneli</h1>
    <p>Kaynak: Türkiye Cumhuriyet Merkez Bankası açık kur verisi (tcmb.gov.tr)${
      b ? ` &middot; Bülten: ${esc(b.tarih)} (${esc(gunAdi(b.tarih))})` : ''
    }${b && b.kaynak === 'onbellek' ? ' &middot; yerel önbellek' : ''}</p>
  </header>
  ${notlar.join('\n  ')}
  <h2>Bugünün kurları${b ? ` — ${esc(b.tarih)}` : ''}</h2>
  ${kartlar ? `<div class="kartlar">\n${kartlar}\n</div>` : '<p class="bos">Bugünün kurları gösterilemiyor.</p>'}

  <h2>Son ${gunler.length} günün USD ve EUR satış kuru</h2>
  <div class="panel">
    <div class="lejant">${lejant}</div>
    ${grafik || '<p class="bos">Grafik için yeterli kur verisi yok.</p>'}
  </div>

  <details>
    <summary>Günlük değerler tablosu</summary>
    <table>
      <thead><tr><th>Tarih</th><th>Gün</th><th class="sayi">USD satış</th><th class="sayi">EUR satış</th></tr></thead>
      <tbody>
${tabloSatir}
      </tbody>
    </table>
  </details>

  <footer>Veriler TCMB bültenlerinden alınır; hafta sonu ve resmi tatillerde bülten yayınlanmaz. Grafik kütüphanesiz, saf SVG ile çizilir.</footer>
</div>
</body>
</html>`;
}

function sunucuBaslat(ctx, port = 4600, host = '0.0.0.0') {
  const server = http.createServer(async (req, res) => {
    try {
      const adres = new URL(req.url, 'http://localhost');
      if (adres.pathname === '/' || adres.pathname === '/index.html') {
        // ?ssr=1: JavaScript'siz istemciler için sunucu tarafında çizilmiş sürüm.
        if (adres.searchParams.get('ssr') === '1') {
          const veri = await panelVerisi(ctx);
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
          res.end(panelHtml(veri));
          return;
        }
        const html = fs.readFileSync(GIRIS_DOSYASI, 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(html);
        return;
      }
      if (adres.pathname === '/api/kurlar') {
        const veri = await panelVerisi(ctx);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(veri));
        return;
      }
      if (adres.pathname === '/saglik') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ durum: 'tamam', bugun: ctx.bugun }));
        return;
      }
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Sayfa bulunamadı.');
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`Panel hatası: ${e.message}`);
    }
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve(server));
  });
}

module.exports = { panelVerisi, svgGrafik, panelHtml, sunucuBaslat, GIRIS_DOSYASI };
