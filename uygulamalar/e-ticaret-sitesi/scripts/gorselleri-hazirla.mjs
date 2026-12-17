// Atölye'de üretilen PNG görselleri web için optimize JPG'ye çevirir.
// Kaynak PNG'ler assets/kaynak/atolye/ altına taşınır (siteye servis edilmez),
// yayına giden dosyalar public/img/atolye/<ad>.jpg olur.
// Kullanım: node scripts/gorselleri-hazirla.mjs   (ffmpeg gerekir)
import { readdirSync, mkdirSync, renameSync, existsSync, statSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname, basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const KAYNAK_PUBLIC = join(KOK, 'public', 'img', 'atolye');
const ARSIV = join(KOK, 'assets', 'kaynak', 'atolye');
mkdirSync(ARSIV, { recursive: true });
mkdirSync(KAYNAK_PUBLIC, { recursive: true });

const genislik = (ad) => (ad.startsWith('hero-') ? 1600 : 1200); // hero yatay, ürünler dikey (4:5)
const dosyalar = readdirSync(KAYNAK_PUBLIC).filter((f) => f.toLowerCase().endsWith('.png'));
let donusturulen = 0;
let atlanan = 0;

for (const dosya of dosyalar) {
  const ad = basename(dosya, extname(dosya));
  const jpgAd = `${ad}.jpg`;
  const pngYol = join(KAYNAK_PUBLIC, dosya);
  const jpgYol = join(KAYNAK_PUBLIC, jpgAd);
  const arsivYol = join(ARSIV, dosya);

  const jpgGuncel = existsSync(jpgYol) && statSync(jpgYol).mtimeMs >= statSync(pngYol).mtimeMs;
  if (!jpgGuncel) {
    const w = genislik(ad);
    execFileSync(
      'ffmpeg',
      ['-y', '-loglevel', 'error', '-i', pngYol, '-vf', `scale='min(iw,${w})':-2:flags=lanczos`, '-q:v', '3', '-map_metadata', '-1', jpgYol],
      { stdio: 'inherit' }
    );
    donusturulen++;
  } else {
    atlanan++;
  }
  // kaynağı arşive taşı (gerekiyorsa kopyala-kaldır)
  if (existsSync(arsivYol)) rmSync(pngYol);
  else renameSync(pngYol, arsivYol);
}

console.log(`Atölye görselleri hazır: ${donusturulen} dönüştürüldü, ${atlanan} zaten güncel.`);
