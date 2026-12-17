// Numex Market sayılarını (toplam uygulama, kategori dağılımı) numexai.com.tr vitrininden yeniler; README'ler ve kart geride kalmasın.
// Kaynak: https://www.numexai.com.tr/api/hub/apps — yalnız sahibi olmayan (Numex'in otonom ürettiği) uygulamalar sayılır.
// Şablon (MARKET_SABLON) yoksa YALNIZ SAYILARI DEĞİŞTİRİR: metnin geri kalanına dokunulmaz. Kaynak okunamaz ya da sayı %20'den çok düşerse hiçbir şey yazılmaz.
// Aynı dosya numex-market, numex_nedir ve .github repolarında durur; hangi dosyaların yenileneceği MARKET_DOSYALAR ile verilir.
//   MARKET_SAYAC   önceki sayıların tutulduğu JSON (varsayılan scripts/market-sayac.json)
//   MARKET_DOSYALAR virgülle ayrılmış dosyalar (varsayılan README.md)
//   MARKET_SABLON  README şablonu (varsayılan scripts/README.sablon.md). Varsa README.md her koşuda bu şablondan, Market
//                  listesiyle baştan üretilir: sayılar, kategori tablosu ve uygulama açıklamaları elle yazılmaz. Yoksa eski yol
//                  (MARKET_DOSYALAR'daki metinde yalnız sayılar değiştirilir) — numex_nedir ve .github repoları bununla çalışır.
//   --kart         gorseller/kaynak/banner.html'den gorseller/banner.png çizer (yalnız numex-market; playwright gerekir)
//   --yerel        kaynağa gitmeden, sayaçtaki veriyle yalnız kartı çizer
// Yerel deneme: MARKET_KAYNAK=/yol/apps.json node scripts/market-esitle.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const KAYNAK = process.env.MARKET_KAYNAK || 'https://www.numexai.com.tr/api/hub/apps';
const SAYAC = process.env.MARKET_SAYAC || 'scripts/market-sayac.json';
const SABLON = process.env.MARKET_SABLON || 'scripts/README.sablon.md';
const DOSYALAR = (process.env.MARKET_DOSYALAR || 'README.md').split(',').map((s) => s.trim()).filter(Boolean);

// Sıra karttaki sıradır; "Diğer" hep sonda (tek kalırsa kartta tam genişlik kaplar).
export const KOVALAR = [
  { ad: 'Oyunlar', simge: '🎮', anahtar: /\b(oyun\w*|games?)\b/ },
  { ad: 'Simülasyon', simge: '🧪', anahtar: /\b(simulasyon\w*|simulations?|gorsellestirme)\b/ },
  { ad: 'Yapay Zekâ', simge: '🤖', anahtar: /\b(yapay zeka|ai|ml|llm)\b/ },
  { ad: 'Araçlar', simge: '🛠️', anahtar: /\b(arac\w*|yardimci|tools?|utilit\w*)\b/ },
  { ad: 'Üretkenlik', simge: '⚡', anahtar: /\b(uretkenlik|productivity|is araclari|business)\b/ },
  { ad: 'Web / OS', simge: '🖥️', anahtar: /\b(web|os|isletim sistemi|desktop|masaustu)\b/ },
  { ad: 'Eğitim', simge: '🎓', anahtar: /\b(egitim\w*|ogrenme|education|learning)\b/ },
  { ad: 'Diğer', simge: '📦', anahtar: null, aciklama: 'tanıtım sayfaları, ilan platformu ve daha fazlası' },
];
// README kategori tablolarındaki satır adları (yalnız bunlar güncellenir; "Oyun Bahçesi" gibi başka satırlara dokunulmaz)
const TABLO_ADLARI = ['Oyunlar', 'Simülasyon', 'Yapay Zeka', 'Yapay Zekâ', 'Araçlar', 'Araçlar / Yardımcı', 'Üretkenlik', 'Web / OS', 'Eğitim', 'Diğer'];

export const sade = (s) => String(s || '').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i').replace(/[-_]+/g, ' ');

export function kova(kategori) {
  const s = sade(kategori);
  // İlk eşleşen kova kazanır (sıra KOVALAR'daki gibi); hiçbirine uymayan "Diğer"e düşer
  return KOVALAR.find((k) => k.anahtar && k.anahtar.test(s))?.ad || 'Diğer';
}

// Market = Numex'in otonom ürettiği, herkese açık uygulamalar. Vitrinde bunlar ya sahipsiz ya da hepsi Numex hesabına
// kayıtlıdır: en çok uygulaması olan sahip Numex sayılır; kullanıcıların vitrine koydukları sayılmaz.
export function numexUygulamalari(liste) {
  const acik = liste.filter((u) => u.is_private !== true);
  const sayi = {};
  for (const u of acik) if (u.owner) sayi[String(u.owner)] = (sayi[String(u.owner)] || 0) + 1;
  const numex = Object.entries(sayi).sort((a, b) => b[1] - a[1])[0]?.[0];
  return acik.filter((u) => !u.owner || String(u.owner) === numex);
}

export function say(uygulamalar) {
  const numex = numexUygulamalari(uygulamalar);
  const sayi = Object.fromEntries(KOVALAR.map((k) => [k.ad, 0]));
  for (const u of numex) sayi[kova(u.category)]++;
  return {
    toplam: numex.length,
    kategoriler: KOVALAR.map(({ ad, simge, aciklama }) => ({ ad, simge, sayi: sayi[ad], ...(aciklama ? { aciklama } : {}) })),
  };
}

// Forge/GitHub klasör adı (uygulama-esitle.mjs de bunu kullanır)
export const kisaAd = (id) => String(id || '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
// README tablosunda HTML etiketi ya da sütun ayıracı sanılmasın, satır bozulmasın
const hucre = (s) => String(s ?? '').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\s+/g, ' ').trim().replace(/\|/g, '\\|');
const adSirasi = (a, b) => String(a.name || a.app_id).localeCompare(String(b.name || b.app_id), 'tr');

// README.md'yi şablondan üretir. Yer tutucular: {{toplam}} {{kategori_sayisi}} {{kategori_tablosu}} {{uygulama_listesi}}.
// Bilinmeyen yer tutucu kalırsa hata verir (yarım README yayımlanmasın).
export function readmeUret(sablon, veri, uygulamalar) {
  const gruplar = KOVALAR.map((k) => ({ ...k, liste: uygulamalar.filter((u) => kova(u.category) === k.ad).sort(adSirasi) })).filter((g) => g.liste.length);
  const tablo = ['| Kategori | Uygulama | Neler var? |', '|---|:---:|---|',
    ...gruplar.map((g) => {
      // Örnek olarak ilk üç uygulamanın kısa adı ("Aqua World — Okyanusun dibinde…" → "Aqua World")
      const ornek = g.liste.slice(0, 3).map((u) => hucre(String(u.name || u.app_id).split(/\s+[—–-]\s+/)[0])).join(', ');
      return `| ${g.simge} **${g.ad}** | ${g.liste.length} | ${ornek}${g.liste.length > 3 ? ` ve ${g.liste.length - 3} uygulama daha` : ''} |`;
    })].join('\n');
  const liste = gruplar.map((g) => [`<details><summary>${g.simge} <b>${g.ad}</b> (${g.liste.length})</summary>`, '',
    '| Uygulama | Ne yapar |', '|---|---|',
    ...g.liste.map((u) => `| [**${hucre(u.name || u.app_id)}**](https://market.numexai.com.tr/market/app/${encodeURIComponent(u.app_id)}) · [kod](uygulamalar/${kisaAd(u.app_id)}/) | ${hucre(u.description) || '—'} |`),
    '', '</details>'].join('\n')).join('\n\n');
  const degerler = { toplam: String(veri.toplam), kategori_sayisi: String(kategoriSayisi(veri)), kategori_tablosu: tablo, uygulama_listesi: liste };
  return sablon.replace(/\{\{(\w+)\}\}/g, (m, ad) => {
    if (!(ad in degerler)) throw new Error(`Şablonda bilinmeyen yer tutucu: ${m}`);
    return degerler[ad];
  });
}

const kategoriSayisi = (v) => v.kategoriler.filter((k) => k.sayi > 0).length;
const kacis = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Metindeki eski sayıları yenileriyle değiştirir; yalnız Market'ten söz eden satırlara bakar.
export function metniGuncelle(md, eski, yeni) {
  const eT = eski.toplam, yT = yeni.toplam, eK = kategoriSayisi(eski), yK = kategoriSayisi(yeni);
  const toplamRe = new RegExp(`(?<![\\d.v])${eT}(?![\\d.])`, 'g');
  const kategoriRe = new RegExp(`(?<![\\d.'’])${eK}(?= (kategori|categor))`, 'g');
  const statRe = new RegExp(`\\|\\s*\\*\\*${eT}\\*\\*\\s*\\|\\s*\\*\\*${eK}\\*\\*\\s*\\|\\s*\\*\\*₺0\\*\\*\\s*\\|`, 'g');
  const satirRe = new RegExp(`^(\\|\\s*\\S+\\s+\\*\\*)(${TABLO_ADLARI.map(kacis).join('|')})(\\*\\*\\s*\\|\\s*)(\\d+)(\\s*\\|)`);
  const yeniSayi = Object.fromEntries(yeni.kategoriler.map((k) => [k.ad, k.sayi]));
  return md.split('\n').map((satir) => {
    satir = satir.replace(statRe, (m) => m.replace(`**${eT}**`, `**${yT}**`).replace(`**${eK}**`, `**${yK}**`));
    satir = satir.replace(satirRe, (m, a, ad, b, n, c) => a + ad + b + yeniSayi[kova(ad)] + c);
    if (/market|uygulama|\bapps\b/i.test(satir)) satir = satir.replace(toplamRe, String(yT)).replace(kategoriRe, String(yK));
    return satir;
  }).join('\n');
}

async function oku(kaynak) {
  if (/^https?:/.test(kaynak)) {
    const r = await fetch(kaynak, { headers: { accept: 'application/json' } });
    if (!r.ok) throw new Error(`${kaynak} → HTTP ${r.status}`);
    return r.json();
  }
  return JSON.parse(readFileSync(kaynak, 'utf8'));
}

async function kartCiz(veri) {
  const { chromium } = await import('playwright');
  const tarayici = await chromium.launch();
  const sayfa = await tarayici.newPage({ viewport: { width: 1280, height: 640 } });
  await sayfa.addInitScript((v) => { window.MARKET = v; }, veri);
  await sayfa.goto(pathToFileURL(resolve('gorseller/kaynak/banner.html')).href, { waitUntil: 'networkidle' });
  await sayfa.evaluate(() => document.fonts.ready);
  await sayfa.screenshot({ path: 'gorseller/banner.png' });
  await tarayici.close();
  console.log('Kart çizildi: gorseller/banner.png');
}

if (process.argv[1]?.endsWith('market-esitle.mjs')) {
  const eski = JSON.parse(readFileSync(SAYAC, 'utf8'));
  if (process.argv.includes('--yerel')) { await kartCiz(eski); process.exit(0); }

  const liste = await oku(KAYNAK);
  if (!Array.isArray(liste)) throw new Error('Kaynak beklenmedik biçimde (dizi değil) — hiçbir şey değiştirilmedi');
  const yeni = say(liste);
  if (yeni.toplam < 1 || yeni.toplam < eski.toplam * 0.8) {
    // Teşhis — günlükler herkese açık: kimlik yazılmaz, yalnız sayılar
    const sahipler = {};
    for (const u of liste) if (u.owner) sahipler[String(u.owner)] = (sahipler[String(u.owner)] || 0) + 1;
    const kategoriler = {};
    for (const u of liste) kategoriler[u.category] = (kategoriler[u.category] || 0) + 1;
    console.log(`Teşhis: kaynakta ${liste.length} kayıt; sahipsiz ${liste.filter((u) => !u.owner).length}, özel ${liste.filter((u) => u.is_private).length}, ` +
      `farklı sahip ${Object.keys(sahipler).length} (en büyük sahip: ${Math.max(0, ...Object.values(sahipler))} kayıt)`);
    console.log(`Teşhis: alanlar ${Object.keys(liste[0] || {}).join(', ')}; kategoriler ${JSON.stringify(kategoriler)}`);
    throw new Error(`Kaynakta ${yeni.toplam} uygulama var, önceki ${eski.toplam} — beklenmedik düşüş, hiçbir şey değiştirilmedi`);
  }
  // Şablon varsa README.md her koşuda listeden baştan üretilir (sayı aynı kalsa da ad/açıklama değişmiş olabilir)
  const sablonlu = existsSync(SABLON);
  if (sablonlu) {
    const readme = readmeUret(readFileSync(SABLON, 'utf8'), yeni, numexUygulamalari(liste));
    const eskiReadme = existsSync('README.md') ? readFileSync('README.md', 'utf8') : '';
    if (readme !== eskiReadme) { writeFileSync('README.md', readme); console.log(`README.md şablondan üretildi (${yeni.toplam} uygulama)`); }
  }
  if (JSON.stringify(yeni) === JSON.stringify(eski)) { console.log(`Market — sayılar aynı (${yeni.toplam} uygulama)`); process.exit(0); }

  for (const dosya of DOSYALAR) {
    if (sablonlu && resolve(dosya) === resolve('README.md')) continue; // şablondan üretildi
    const md = readFileSync(dosya, 'utf8');
    const guncel = metniGuncelle(md, eski, yeni);
    if (guncel !== md) { writeFileSync(dosya, guncel); console.log(`${dosya} güncellendi`); }
  }
  writeFileSync(SAYAC, JSON.stringify(yeni, null, 2) + '\n');
  console.log(`Market: ${eski.toplam} → ${yeni.toplam} uygulama, ${kategoriSayisi(yeni)} kategori`);
  if (process.argv.includes('--kart')) await kartCiz(yeni);
}
