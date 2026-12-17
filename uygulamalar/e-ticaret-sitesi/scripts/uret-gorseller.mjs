// MIRA Studio — özgün SVG görsel üreticisi.
// Her ürün için 3 farklı kompozisyon (sahne / detay / atmosfer), koleksiyon kapakları,
// ana sayfa hero sahneleri ve favicon üretir. Çalıştırma: node scripts/uret-gorseller.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { URUNLER, KOLEKSIYONLAR } from '../src/data.js';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const CIKTI = join(KOK, 'public', 'img');

const P = {
  krem: '#F4EDE3',
  kremKoyu: '#E8DCCB',
  kum: '#D9CBB3',
  sampanya: '#CBB389',
  pirinc: '#B89658',
  terracotta: '#C0603A',
  terracottaKoyu: '#9E4A2C',
  kahve: '#3F2A1E',
  kahveKoyu: '#2A1B13',
  toprak: '#A98A5B',
  gece: '#1E1611',
  beyaz: '#FBF7F0',
};

const slugla = (s) =>
  s
    .toLowerCase()
    .replace(/ı/g, 'i').replace(/İ/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
    .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ---------- ortak SVG parçaları ----------
function defs({ globe = '#F4EDE3', zemin1 = '#EDE2D2', zemin2 = '#DCCBB5' } = {}) {
  return `
  <defs>
    <linearGradient id="zemin" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${zemin1}"/><stop offset="1" stop-color="${zemin2}"/>
    </linearGradient>
    <linearGradient id="zeminKoyu" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#4a3527"/><stop offset="1" stop-color="#2a1b13"/>
    </linearGradient>
    <radialGradient id="isik" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#fff3d6" stop-opacity="0.95"/>
      <stop offset="0.45" stop-color="#ffd9a0" stop-opacity="0.35"/>
      <stop offset="1" stop-color="#ffd9a0" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="kure" cx="0.36" cy="0.3" r="0.75">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="0.35" stop-color="${globe}"/>
      <stop offset="0.85" stop-color="${karart(globe, 0.18)}"/>
      <stop offset="1" stop-color="${karart(globe, 0.34)}"/>
    </radialGradient>
    <linearGradient id="pirinc" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#e6cfa2"/><stop offset="0.45" stop-color="#c2a36b"/><stop offset="1" stop-color="#8d6f3f"/>
    </linearGradient>
    <linearGradient id="tas" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f1ebe0"/><stop offset="0.5" stop-color="#ddd2c0"/><stop offset="1" stop-color="#b9ab95"/>
    </linearGradient>
    <linearGradient id="ayna" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f6f1e8"/><stop offset="0.35" stop-color="#cfc5b4"/><stop offset="0.55" stop-color="#f2ece1"/><stop offset="1" stop-color="#9d9384"/>
    </linearGradient>
    <radialGradient id="vinyet" cx="0.5" cy="0.46" r="0.72">
      <stop offset="0.55" stop-color="#1e1611" stop-opacity="0"/>
      <stop offset="1" stop-color="#1e1611" stop-opacity="0.42"/>
    </radialGradient>
    <filter id="grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0"/>
    </filter>
    <filter id="yumusak" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="18"/>
    </filter>
    <filter id="yumusakAz" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="6"/>
    </filter>
  </defs>`;
}

function karart(hex, oran) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * (1 - oran));
  const g = Math.round(((n >> 8) & 255) * (1 - oran));
  const b = Math.round((n & 255) * (1 - oran));
  return '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

function acik(hex, oran) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.round(c + (255 - c) * oran);
  return '#' + [f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

function cerceve(genislik, yukseklik, icerik, arka) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${genislik} ${yukseklik}" width="${genislik}" height="${yukseklik}" role="img" preserveAspectRatio="xMidYMid slice">
  ${arka}
  ${icerik}
  <rect width="${genislik}" height="${yukseklik}" filter="url(#grain)" opacity="0.09" style="mix-blend-mode:multiply"/>
  <rect width="${genislik}" height="${yukseklik}" fill="url(#vinyet)"/>
</svg>`;
}

// Kemerli niş — editoryal sahnelerin imzası
function kemer(cx, taban, genislik, yukseklik, renk = '#fff8ee', opaklik = 0.55) {
  const r = genislik / 2;
  const omuz = taban - yukseklik + r;
  return `<path d="M${cx - r} ${taban} L${cx - r} ${omuz} A${r} ${r} 0 0 1 ${cx + r} ${omuz} L${cx + r} ${taban} Z" fill="${renk}" opacity="${opaklik}"/>`;
}

function gunes(cx, cy, r, renk = '#f3c58a', opaklik = 0.75) {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${renk}" opacity="${opaklik}" filter="url(#yumusakAz)"/>`;
}

// ---------- ürün siluetleri (yerel tuval 800×1000, zemin çizgisi y=760) ----------
const CIZIM = {
  'lamp-pendant': (renk) => `
    <circle cx="400" cy="430" r="250" fill="url(#isik)"/>
    <line x1="400" y1="0" x2="400" y2="300" stroke="${P.kahve}" stroke-width="3"/>
    <rect x="378" y="288" width="44" height="26" rx="8" fill="url(#pirinc)"/>
    <circle cx="400" cy="430" r="124" fill="url(#kure)"/>
    <circle cx="400" cy="430" r="124" fill="none" stroke="#ffffff" stroke-opacity="0.4" stroke-width="1.5"/>
    <ellipse cx="356" cy="388" rx="46" ry="30" fill="#ffffff" opacity="0.5" transform="rotate(-28 356 388)"/>`,
  'lamp-table': (renk) => `
    <circle cx="400" cy="520" r="240" fill="url(#isik)"/>
    <ellipse cx="400" cy="764" rx="150" ry="16" fill="#3f2a1e" opacity="0.28"/>
    <path d="M352 762 C336 700 344 640 400 630 C456 640 464 700 448 762 Z" fill="${renk}"/>
    <path d="M352 762 C336 700 344 640 400 630 C456 640 464 700 448 762 Z" fill="url(#vinyet)" opacity="0.25"/>
    <rect x="392" y="596" width="16" height="40" fill="url(#pirinc)"/>
    <path d="M362 466 L438 466 L478 606 L322 606 Z" fill="${acik(P.krem, 0.25)}"/>
    <path d="M362 466 L438 466 L478 606 L322 606 Z" fill="#3f2a1e" opacity="0.06"/>
    <ellipse cx="400" cy="608" rx="78" ry="16" fill="#fff1cf" opacity="0.85"/>
    <line x1="322" y1="606" x2="478" y2="606" stroke="${P.pirinc}" stroke-width="2" opacity="0.6"/>`,
  'lamp-floor': (renk) => `
    <circle cx="400" cy="330" r="270" fill="url(#isik)"/>
    <ellipse cx="400" cy="766" rx="140" ry="16" fill="#3f2a1e" opacity="0.28"/>
    <ellipse cx="400" cy="760" rx="104" ry="20" fill="${P.kahve}"/>
    <ellipse cx="400" cy="754" rx="104" ry="20" fill="${acik(P.kahve, 0.18)}"/>
    <rect x="395" y="330" width="10" height="426" fill="url(#pirinc)"/>
    <path d="M306 330 A94 94 0 0 1 494 330 Z" fill="${renk}"/>
    <path d="M306 330 A94 94 0 0 1 494 330" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="2"/>
    <path d="M320 330 A80 80 0 0 1 480 330 Z" fill="#fff1cf" opacity="0.55"/>
    <ellipse cx="400" cy="330" rx="94" ry="12" fill="#fff1cf" opacity="0.9"/>`,
  sconce: (renk) => `
    <ellipse cx="400" cy="470" rx="210" ry="260" fill="url(#isik)"/>
    <circle cx="400" cy="566" r="46" fill="url(#pirinc)"/>
    <circle cx="400" cy="566" r="30" fill="${karart(P.pirinc, 0.25)}"/>
    <rect x="392" y="524" width="16" height="48" fill="url(#pirinc)"/>
    <rect x="364" y="360" width="72" height="172" rx="36" fill="url(#kure)"/>
    <rect x="364" y="360" width="72" height="172" rx="36" fill="none" stroke="#fff" stroke-opacity="0.4"/>
    <ellipse cx="380" cy="420" rx="12" ry="46" fill="#fff" opacity="0.4"/>`,
  armchair: (renk) => `
    <ellipse cx="400" cy="772" rx="200" ry="20" fill="#3f2a1e" opacity="0.26"/>
    <path d="M286 742 l14 40 h18 l-8 -40 z" fill="${P.kahve}"/>
    <path d="M514 742 l-14 40 h-18 l8 -40 z" fill="${P.kahve}"/>
    <path d="M262 738 L262 548 C262 420 326 368 400 368 C474 368 538 420 538 548 L538 738 Z" fill="${renk}"/>
    <path d="M262 738 L262 548 C262 420 326 368 400 368 C474 368 538 420 538 548 L538 738 Z" fill="url(#vinyet)" opacity="0.22"/>
    <path d="M300 600 C320 520 480 520 500 600" fill="none" stroke="${karart(renk, 0.12)}" stroke-width="3" opacity="0.6"/>
    <rect x="236" y="560" width="84" height="186" rx="38" fill="${acik(renk, 0.12)}"/>
    <rect x="480" y="560" width="84" height="186" rx="38" fill="${acik(renk, 0.12)}"/>
    <rect x="296" y="612" width="208" height="116" rx="30" fill="${acik(renk, 0.22)}"/>
    <rect x="296" y="612" width="208" height="116" rx="30" fill="none" stroke="${karart(renk, 0.15)}" stroke-opacity="0.4"/>`,
  berjer: (renk) => `
    <ellipse cx="400" cy="772" rx="180" ry="18" fill="#3f2a1e" opacity="0.26"/>
    <path d="M298 742 l12 38 h16 l-6 -38 z" fill="${P.kahve}"/>
    <path d="M502 742 l-12 38 h-16 l6 -38 z" fill="${P.kahve}"/>
    <path d="M276 742 L276 512 C276 412 330 344 400 344 C470 344 524 412 524 512 L524 742 Z" fill="${renk}"/>
    <path d="M276 742 L276 512 C276 412 330 344 400 344 C470 344 524 412 524 512 L524 742 Z" fill="url(#vinyet)" opacity="0.24"/>
    <path d="M280 448 C244 462 232 512 242 574 L284 584 Z" fill="${karart(renk, 0.08)}"/>
    <path d="M520 448 C556 462 568 512 558 574 L516 584 Z" fill="${karart(renk, 0.08)}"/>
    <rect x="300" y="626" width="200" height="108" rx="28" fill="${acik(renk, 0.2)}"/>
    <path d="M300 690 H500" stroke="${karart(renk, 0.12)}" stroke-width="2" opacity="0.5"/>
    <rect x="254" y="606" width="52" height="136" rx="24" fill="${acik(renk, 0.1)}"/>
    <rect x="494" y="606" width="52" height="136" rx="24" fill="${acik(renk, 0.1)}"/>`,
  'coffee-table': (renk) => `
    <ellipse cx="400" cy="778" rx="260" ry="22" fill="#3f2a1e" opacity="0.24"/>
    <rect x="212" y="588" width="22" height="176" fill="${P.kahve}"/>
    <rect x="566" y="588" width="22" height="176" fill="${P.kahve}"/>
    <ellipse cx="400" cy="596" rx="256" ry="66" fill="${karart(renk, 0.22)}"/>
    <ellipse cx="400" cy="576" rx="256" ry="66" fill="${acik(renk, 0.08)}"/>
    <ellipse cx="400" cy="576" rx="256" ry="66" fill="none" stroke="#fff" stroke-opacity="0.25"/>
    <ellipse cx="330" cy="552" rx="120" ry="24" fill="#fff" opacity="0.14"/>
    <ellipse cx="400" cy="560" rx="140" ry="34" fill="#3f2a1e" opacity="0.1"/>`,
  'side-table': (renk) => `
    <ellipse cx="400" cy="774" rx="130" ry="14" fill="#3f2a1e" opacity="0.26"/>
    <ellipse cx="400" cy="760" rx="76" ry="14" fill="${P.kahve}"/>
    <rect x="391" y="548" width="18" height="214" fill="url(#pirinc)"/>
    <ellipse cx="400" cy="548" rx="176" ry="44" fill="${karart(renk, 0.2)}"/>
    <ellipse cx="400" cy="530" rx="176" ry="44" fill="${acik(renk, 0.06)}"/>
    <ellipse cx="400" cy="530" rx="176" ry="44" fill="none" stroke="#fff" stroke-opacity="0.3"/>
    <ellipse cx="340" cy="516" rx="80" ry="12" fill="#fff" opacity="0.18"/>`,
  vase: (renk) => `
    <ellipse cx="400" cy="768" rx="130" ry="16" fill="#3f2a1e" opacity="0.28"/>
    <path d="M336 762 C304 704 330 650 356 612 C334 570 344 524 374 506 L374 470 L426 470 L426 506 C456 524 466 570 444 612 C470 650 496 704 464 762 Z" fill="${renk}"/>
    <path d="M336 762 C304 704 330 650 356 612 C334 570 344 524 374 506 L374 470 L426 470 L426 506 C456 524 466 570 444 612 C470 650 496 704 464 762 Z" fill="url(#vinyet)" opacity="0.28"/>
    <ellipse cx="400" cy="470" rx="26" ry="8" fill="${karart(renk, 0.35)}"/>
    <ellipse cx="368" cy="668" rx="14" ry="60" fill="#fff" opacity="0.16"/>`,
  mirror: (renk) => `
    <circle cx="400" cy="470" r="268" fill="url(#isik)" opacity="0.7"/>
    <circle cx="400" cy="470" r="216" fill="${renk}"/>
    <circle cx="400" cy="470" r="216" fill="url(#pirinc)" opacity="0.35"/>
    <circle cx="400" cy="470" r="190" fill="url(#ayna)"/>
    <path d="M262 610 L540 330 L590 380 L310 660 Z" fill="#ffffff" opacity="0.28"/>
    <path d="M430 660 L600 480 L616 498 L446 678 Z" fill="#ffffff" opacity="0.18"/>
    <circle cx="400" cy="470" r="190" fill="none" stroke="${karart(renk, 0.3)}" stroke-opacity="0.5"/>`,
  bowl: (renk) => `
    <ellipse cx="400" cy="768" rx="200" ry="18" fill="#3f2a1e" opacity="0.26"/>
    <path d="M214 560 C214 694 312 764 400 764 C488 764 586 694 586 560 Z" fill="${renk}"/>
    <path d="M214 560 C214 694 312 764 400 764 C488 764 586 694 586 560 Z" fill="url(#vinyet)" opacity="0.25"/>
    <ellipse cx="400" cy="560" rx="186" ry="30" fill="${acik(renk, 0.35)}"/>
    <ellipse cx="400" cy="560" rx="160" ry="22" fill="${karart(renk, 0.2)}"/>
    <ellipse cx="400" cy="564" rx="140" ry="14" fill="${karart(renk, 0.35)}" opacity="0.7"/>
    <ellipse cx="330" cy="640" rx="26" ry="56" fill="#fff" opacity="0.14"/>`,
  candleholder: (renk) => `
    <ellipse cx="400" cy="768" rx="190" ry="16" fill="#3f2a1e" opacity="0.26"/>
    <ellipse cx="330" cy="758" rx="74" ry="14" fill="${karart(renk, 0.2)}"/>
    <rect x="322" y="560" width="16" height="196" fill="${renk}"/>
    <ellipse cx="330" cy="560" rx="40" ry="10" fill="${acik(renk, 0.15)}"/>
    <rect x="316" y="474" width="28" height="86" fill="${P.beyaz}"/>
    <ellipse cx="330" cy="470" rx="22" ry="8" fill="${renk}"/>
    <path d="M330 424 C346 446 342 462 330 466 C318 462 314 446 330 424 Z" fill="#ffd18a"/>
    <circle cx="330" cy="448" r="44" fill="url(#isik)" opacity="0.8"/>
    <ellipse cx="476" cy="758" rx="74" ry="14" fill="${karart(renk, 0.2)}"/>
    <rect x="468" y="470" width="16" height="286" fill="${renk}"/>
    <ellipse cx="476" cy="470" rx="40" ry="10" fill="${acik(renk, 0.15)}"/>
    <rect x="462" y="384" width="28" height="86" fill="${P.beyaz}"/>
    <ellipse cx="476" cy="380" rx="22" ry="8" fill="${renk}"/>
    <path d="M476 334 C492 356 488 372 476 376 C464 372 460 356 476 334 Z" fill="#ffd18a"/>
    <circle cx="476" cy="358" r="44" fill="url(#isik)" opacity="0.8"/>`,
};

// ---------- ürün görseli (800×1000) ----------
function urunGorseli(urun, varyant) {
  const renk = urun.varyantlar[0].renk;
  const ciz = CIZIM[urun.gorselTur];
  const temas = {
    isik: { a: '#f6e7d3', b: '#e6c9a8', kemer: '#fffaf1' },
    oturma: { a: '#efe3d3', b: '#d8c2a8', kemer: '#fdf8f0' },
    objeler: { a: '#f3eadc', b: '#dfccb1', kemer: '#fffaf2' },
  }[urun.koleksiyon];

  let arka = '';
  let govde = '';
  let kadraj = '';

  if (varyant === 0) {
    // Sahne: kemerli niş, ürün ortada
    arka = `<rect width="800" height="1000" fill="url(#zemin)"/>
      <rect y="760" width="800" height="240" fill="${karart(temas.b, 0.12)}"/>
      ${kemer(400, 760, 520, 600, temas.kemer, 0.6)}
      <line x1="0" y1="760" x2="800" y2="760" stroke="${P.kahve}" stroke-opacity="0.12" stroke-width="2"/>`;
    govde = `<g transform="translate(0,0)">${ciz(renk)}</g>`;
  } else if (varyant === 1) {
    // Detay: yakın plan, düz zemin ve büyük disk
    arka = `<rect width="800" height="1000" fill="${temas.a}"/>
      <circle cx="620" cy="240" r="300" fill="${temas.b}" opacity="0.55"/>`;
    kadraj = `<g transform="translate(-140,-210) scale(1.45)">${ciz(renk)}</g>`;
    govde = kadraj;
  } else {
    // Atmosfer: güneş diski, ürün sağa yaslı, derin gölge
    arka = `<rect width="800" height="1000" fill="url(#zeminKoyu)"/>
      ${gunes(560, 320, 200, '#e9a56a', 0.55)}
      <rect y="770" width="800" height="230" fill="#20140e" opacity="0.75"/>
      ${kemer(220, 770, 360, 520, '#f7ead8', 0.1)}`;
    govde = `<g transform="translate(150,30) scale(0.86)">${ciz(renk)}</g>`;
  }

  const d = defs({ globe: renk === '#2a2522' ? '#e9e2d6' : acik(renk, 0.25), zemin1: temas.a, zemin2: temas.b });
  return cerceve(800, 1000, `${d}${arka}${govde}`, '');
}

// ---------- hero sahneleri (1600×1000) ----------
function heroSahnesi(tur) {
  const taban = 880;
  const yerlestir = (cizimFn, renk, x, olcek) => {
    const ty = taban - 770 * olcek;
    return `<g transform="translate(${x},${ty}) scale(${olcek})">${cizimFn(renk)}</g>`;
  };
  let arka = '';
  let on = '';
  let d;

  if (tur === 'genel') {
    d = defs({ zemin1: '#f2e7d7', zemin2: '#dcc6a9' });
    arka = `<rect width="1600" height="1000" fill="url(#zemin)"/>
      ${gunes(1240, 300, 230, '#f0b478', 0.6)}
      ${kemer(560, 880, 580, 760, '#fffaf2', 0.62)}
      ${kemer(1180, 880, 380, 560, '#fffaf2', 0.34)}
      <rect y="880" width="1600" height="120" fill="${karart('#dcc6a9', 0.16)}"/>
      <line x1="0" y1="880" x2="1600" y2="880" stroke="${P.kahve}" stroke-opacity="0.14" stroke-width="2"/>`;
    on =
      yerlestir(CIZIM['side-table'], '#d8c9b2', 120, 0.62) +
      yerlestir(CIZIM.armchair, '#b5583a', 470, 0.86) +
      yerlestir(CIZIM['lamp-floor'], '#cbb389', 1050, 0.84);
  } else if (tur === 'isik') {
    d = defs({ zemin1: '#3a281d', zemin2: '#20140e', globe: '#f7e6c8' });
    arka = `<rect width="1600" height="1000" fill="url(#zemin)"/>
      ${kemer(800, 1000, 620, 760, '#f6dfbe', 0.08)}
      ${gunes(800, 470, 380, '#ffcf90', 0.22)}`;
    on =
      `<g transform="translate(120,-40) scale(0.72)">${CIZIM['lamp-pendant']('#f7e6c8')}</g>` +
      `<g transform="translate(760,-20) scale(0.92)">${CIZIM['lamp-pendant']('#f7e6c8')}</g>` +
      `<g transform="translate(1000,-50) scale(0.72)">${CIZIM['lamp-pendant']('#f7e6c8')}</g>` +
      yerlestir(CIZIM['lamp-floor'], '#cbb389', 120, 0.78) +
      yerlestir(CIZIM['lamp-table'], '#c0603a', 1020, 0.7);
  } else if (tur === 'oturma') {
    d = defs({ zemin1: '#efe3d3', zemin2: '#d3b998' });
    arka = `<rect width="1600" height="1000" fill="url(#zemin)"/>
      ${gunes(1300, 260, 200, '#eab27c', 0.6)}
      ${kemer(720, 880, 660, 800, '#fffaf2', 0.58)}
      <rect y="880" width="1600" height="120" fill="${karart('#d3b998', 0.16)}"/>
      <line x1="0" y1="880" x2="1600" y2="880" stroke="${P.kahve}" stroke-opacity="0.14" stroke-width="2"/>`;
    on =
      yerlestir(CIZIM['coffee-table'], '#d8c9b2', 860, 0.82) +
      yerlestir(CIZIM.berjer, '#d9cbb3', 160, 0.78) +
      yerlestir(CIZIM.armchair, '#e8dfd0', 470, 0.84);
  } else {
    d = defs({ zemin1: '#f1e9dc', zemin2: '#d9c3a4' });
    arka = `<rect width="1600" height="1000" fill="url(#zemin)"/>
      ${kemer(1180, 880, 520, 720, '#fffaf2', 0.6)}
      <rect x="0" y="700" width="1600" height="26" fill="${P.kahve}" opacity="0.85"/>
      <rect x="60" y="726" width="1480" height="174" fill="${karart('#d9c3a4', 0.1)}"/>
      <rect x="120" y="726" width="40" height="174" fill="${P.kahve}" opacity="0.6"/>
      <rect x="1440" y="726" width="40" height="174" fill="${P.kahve}" opacity="0.6"/>`;
    on =
      `<g transform="translate(700,140) scale(0.62)">${CIZIM.mirror('#c2a36b')}</g>` +
      `<g transform="translate(60,110) scale(0.72)">${CIZIM.vase('#c98a62')}</g>` +
      `<g transform="translate(250,250) scale(0.58)">${CIZIM.bowl('#efe7d8')}</g>` +
      `<g transform="translate(1030,180) scale(0.66)">${CIZIM.candleholder('#cbb389')}</g>`;
  }
  return cerceve(1600, 1000, `${d}${arka}${on}`, '');
}

// ---------- koleksiyon kapakları (800×1000) ----------
function koleksiyonKapagi(slug) {
  const eslesme = {
    isik: () => {
      const d = defs({ zemin1: '#3a281d', zemin2: '#20140e', globe: '#f7e6c8' });
      return cerceve(
        800, 1000,
        `${d}<rect width="800" height="1000" fill="url(#zemin)"/>
         ${gunes(400, 430, 300, '#ffcf90', 0.26)}
         <g transform="translate(40,-50) scale(0.9)">${CIZIM['lamp-pendant']('#f7e6c8')}</g>
         <g transform="translate(420,300) scale(0.62)">${CIZIM['lamp-table']('#c0603a')}</g>`,
        ''
      );
    },
    oturma: () => {
      const d = defs({ zemin1: '#4b3627', zemin2: '#2a1b13' });
      return cerceve(
        800, 1000,
        `${d}<rect width="800" height="1000" fill="url(#zemin)"/>
         ${kemer(400, 1000, 520, 700, '#f7ead8', 0.14)}
         <g transform="translate(0,-6)">${CIZIM.berjer('#e2d5c0')}</g>`,
        ''
      );
    },
    objeler: () => {
      const d = defs({ zemin1: '#efe5d4', zemin2: '#d5bd9c' });
      return cerceve(
        800, 1000,
        `${d}<rect width="800" height="1000" fill="url(#zemin)"/>
         <rect y="770" width="800" height="230" fill="${karart('#d5bd9c', 0.14)}"/>
         ${kemer(400, 770, 460, 560, '#fffaf2', 0.66)}
         <g transform="translate(-90,60) scale(0.8)">${CIZIM.vase('#c98a62')}</g>
         <g transform="translate(120,180) scale(0.62)">${CIZIM.bowl('#efe7d8')}</g>`,
        ''
      );
    },
  };
  return eslesme[slug]();
}

// ---------- yazma ----------
function yaz(yol, icerik) {
  mkdirSync(dirname(yol), { recursive: true });
  writeFileSync(yol, icerik, 'utf8');
}

let sayac = 0;
for (const u of URUNLER) {
  for (let v = 0; v < 3; v++) {
    yaz(join(CIKTI, 'urun', `${slugla(u.slug)}-${v + 1}.svg`), urunGorseli(u, v));
    sayac++;
  }
}
for (const k of Object.keys(KOLEKSIYONLAR)) {
  yaz(join(CIKTI, 'koleksiyon', `${k}.svg`), koleksiyonKapagi(k));
  yaz(join(CIKTI, `hero-${k}.svg`), heroSahnesi(k));
  sayac += 2;
}
yaz(join(CIKTI, 'hero-genel.svg'), heroSahnesi('genel'));
sayac++;

// favicon: terracotta disk üzerinde M
yaz(
  join(KOK, 'public', 'favicon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#3F2A1E"/><path d="M16 46 V20 L32 38 L48 20 V46" fill="none" stroke="#E8CFA6" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="48" cy="46" r="4" fill="#C0603A"/></svg>`
);

console.log(`MIRA görselleri üretildi: ${sayac} SVG → public/img`);
