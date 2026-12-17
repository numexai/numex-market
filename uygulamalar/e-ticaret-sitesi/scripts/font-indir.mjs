// Açık lisanslı (SIL OFL) yazı tiplerini projeye indirir: Fraunces (başlık) + Inter (metin).
// Çalıştırma: node scripts/font-indir.mjs   — dosyalar public/fonts içine yazılır.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const HEDEF = join(KOK, 'public', 'fonts');
mkdirSync(HEDEF, { recursive: true });

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

const istekler = [
  {
    ad: 'fraunces',
    css: 'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300..700;1,9..144,300..700&display=swap',
    lisans: 'https://raw.githubusercontent.com/undercasetype/Fraunces/master/OFL.txt',
  },
  {
    ad: 'inter',
    css: 'https://fonts.googleapis.com/css2?family=Inter:wght@400..600&display=swap',
    lisans: 'https://raw.githubusercontent.com/rsms/inter/master/LICENSE.txt',
  },
];

for (const istek of istekler) {
  const css = await (await fetch(istek.css, { headers: { 'User-Agent': UA } })).text();
  // css2 yanıtı: /* latin */ @font-face { ... unicode-range: U+...; src: url(...) format('woff2'); }
  // Türkçe harfler (ş ğ ı İ) latin-ext alt kümesinde: iki alt kümeyi de indir.
  // latin → <ad>-<stil>.woff2 (mevcut ad korunur), latin-ext → <ad>-<stil>-latin-ext.woff2
  const altKumeler = [
    { etiket: '/* latin */', ek: '', unicode: null },
    { etiket: '/* latin-ext */', ek: '-latin-ext', unicode: null },
  ];
  const parcalar = css.split(/(?=\/\* )/);
  let sayac = 0;
  for (const parca of parcalar) {
    const etiket = /^\/\* ([a-z-]+) \*\//.exec(parca)?.[1];
    const alt = altKumeler.find((a) => a.etiket === `/* ${etiket} */`);
    if (!alt || !parca.includes('@font-face')) continue;
    const url = parca.match(/url\((https:[^)]+\.woff2)\)/)?.[1];
    const stil = /font-style:\s*(\w+)/.exec(parca)?.[1] || 'normal';
    const unicode = /unicode-range:\s*([^;]+);/.exec(parca)?.[1]?.trim();
    if (!url) continue;
    const veri = Buffer.from(await (await fetch(url, { headers: { 'User-Agent': UA } })).arrayBuffer());
    const ad = `${istek.ad}-${stil}${alt.ek}.woff2`;
    writeFileSync(join(HEDEF, ad), veri);
    console.log('indirildi', ad, veri.length, unicode ? `\n  unicode-range: ${unicode};` : '');
    sayac++;
  }
  if (sayac === 0) console.log(istek.ad, ': latin bloğu bulunamadı');
  try {
    const l = await fetch(istek.lisans);
    if (l.ok) writeFileSync(join(HEDEF, `${istek.ad}-OFL.txt`), await l.text());
  } catch {
    /* lisans dosyası kritik değil */
  }
}
