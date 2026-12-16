// Köşe Fırın — prosedürel canvas dokuları (CDN'siz, çevrimdışı çalışır)
import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function rng(seed = 1) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function toTexture(canvas, { srgb = true, repeat = null, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = aniso;
  return t;
}

/** Aynı görüntüyü farklı tekrar/renk uzayıyla kullanmak için kopya */
export function cloneTexture(tex, { srgb = true, repeat = null } = {}) {
  const t = tex.clone();
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------- taş duvar
export function makeStoneCanvas(seed = 7, w = 1024, h = 1024) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const r = rng(seed);
  ctx.fillStyle = '#3a322b';
  ctx.fillRect(0, 0, w, h);
  // harç dokusu
  for (let i = 0; i < 3500; i++) {
    ctx.fillStyle = `rgba(${20 + r() * 40},${18 + r() * 30},${14 + r() * 24},${0.12 + r() * 0.2})`;
    ctx.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
  }
  const rows = 5, cols = 4;
  const palette = ['#84705c', '#8f7c67', '#76644f', '#9a8671', '#6f5e4c', '#8b7660'];
  const bh = h / rows;
  for (let row = 0; row < rows; row++) {
    const off = row % 2 === 0 ? 0 : bh * 0.5 + (r() - 0.5) * 12;
    for (let col = -1; col <= cols; col++) {
      const bw = w / cols;
      const x = col * bw + off + (r() - 0.5) * 10;
      const y = row * bh + (r() - 0.5) * 8;
      const ww = bw - 10 - r() * 8;
      const hh = bh - 10 - r() * 8;
      const base = palette[Math.floor(r() * palette.length)];
      ctx.save();
      rr(ctx, x, y, ww, hh, 9 + r() * 7);
      ctx.fillStyle = base;
      ctx.fill();
      ctx.clip();
      // yapı taşı içi lekeler
      for (let i = 0; i < 70; i++) {
        const px = x + r() * ww, py = y + r() * hh;
        const rad = 4 + r() * 22;
        const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
        const dark = r() > 0.5;
        g.addColorStop(0, dark ? `rgba(40,30,22,${0.05 + r() * 0.1})` : `rgba(255,240,220,${0.04 + r() * 0.08})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
      }
      // ince tanecik
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = r() > 0.5 ? `rgba(20,14,10,${0.08 + r() * 0.14})` : `rgba(255,245,225,${0.05 + r() * 0.1})`;
        ctx.fillRect(x + r() * ww, y + r() * hh, 1 + r() * 2.5, 1 + r() * 2.5);
      }
      // üst-sol ışık, alt-sağ gölge
      const lg = ctx.createLinearGradient(x, y, x + ww, y + hh);
      lg.addColorStop(0, 'rgba(255,240,215,0.10)');
      lg.addColorStop(0.5, 'rgba(0,0,0,0)');
      lg.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = lg;
      ctx.fillRect(x, y, ww, hh);
      ctx.restore();
      // kenar çizgisi
      ctx.strokeStyle = 'rgba(25,18,13,0.35)';
      ctx.lineWidth = 2;
      rr(ctx, x, y, ww, hh, 9);
      ctx.stroke();
    }
  }
  return c;
}

// ---------------------------------------------------------------- ahşap
export function makeWoodCanvas(opts = {}) {
  const {
    w = 1024, h = 1024, planks = 5, seed = 11,
    palette = ['#8a5a33', '#96653c', '#7d4f2b', '#a06d40', '#855329'],
    gap = '#2a180c'
  } = opts;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const r = rng(seed);
  const ph = h / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * ph;
    ctx.fillStyle = palette[Math.floor(r() * palette.length)];
    ctx.fillRect(0, y0, w, ph);
    // uzun yönde renk dalgası
    const g = ctx.createLinearGradient(0, y0, w, y0 + ph);
    g.addColorStop(0, `rgba(0,0,0,${0.04 + r() * 0.1})`);
    g.addColorStop(0.45, 'rgba(255,225,180,0.07)');
    g.addColorStop(1, `rgba(0,0,0,${0.08 + r() * 0.12})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, y0, w, ph);
    // damar çizgileri
    const lines = 46 + Math.floor(r() * 22);
    for (let i = 0; i < lines; i++) {
      const ly = y0 + 3 + r() * (ph - 6);
      const dark = r() > 0.35;
      ctx.strokeStyle = dark ? `rgba(46,26,12,${0.10 + r() * 0.2})` : `rgba(235,190,130,${0.05 + r() * 0.1})`;
      ctx.lineWidth = 0.6 + r() * 1.6;
      ctx.beginPath();
      let yy = ly;
      ctx.moveTo(0, yy);
      for (let x = 0; x <= w; x += 26) {
        yy += (r() - 0.5) * 5;
        yy = Math.max(y0 + 2, Math.min(y0 + ph - 2, yy));
        ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    // budaklar
    const knots = Math.floor(r() * 2.4);
    for (let k = 0; k < knots; k++) {
      const kx = 60 + r() * (w - 120), ky = y0 + ph * (0.25 + r() * 0.5);
      const kr = 8 + r() * 14;
      for (let ring = 4; ring >= 1; ring--) {
        ctx.strokeStyle = `rgba(40,22,10,${0.14 + 0.08 * (5 - ring)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(kx, ky, kr * ring * 0.42, kr * ring * 0.26, r() * 0.4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(38,20,9,0.55)';
      ctx.beginPath();
      ctx.ellipse(kx, ky, kr * 0.35, kr * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // tahta arası derz
    ctx.fillStyle = gap;
    ctx.fillRect(0, y0 - 2.5, w, 5);
    ctx.fillStyle = 'rgba(255,225,180,0.10)';
    ctx.fillRect(0, y0 + 3, w, 1.5);
  }
  return c;
}

/** Tezgâh üstü: ahşap + un serpintisi (1280x512, tezgâh oranına yakın) */
export function makeFlourCounterCanvas(seed = 23) {
  const w = 1280, h = 512;
  const wood = makeWoodCanvas({ w, h, planks: 4, seed, palette: ['#93633a', '#a06f43', '#875931', '#996a3e'] });
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.drawImage(wood, 0, 0);
  const r = rng(seed + 5);

  // genel ince toz
  for (let i = 0; i < 260; i++) {
    const x = r() * w, y = r() * h, rad = 20 + r() * 70;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(255,248,235,${0.03 + r() * 0.05})`);
    g.addColorStop(1, 'rgba(255,248,235,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // ana un bulutu — ekmeğin konacağı yer (x ~ %26) civarı
  const clouds = [
    { cx: w * 0.27, cy: h * 0.52, rx: w * 0.19, ry: h * 0.34, n: 420, a: 0.2 },
    { cx: w * 0.45, cy: h * 0.3, rx: w * 0.12, ry: h * 0.22, n: 120, a: 0.1 },
    { cx: w * 0.72, cy: h * 0.6, rx: w * 0.14, ry: h * 0.26, n: 150, a: 0.12 }
  ];
  for (const cl of clouds) {
    for (let i = 0; i < cl.n; i++) {
      const ang = r() * Math.PI * 2;
      const d = Math.pow(r(), 0.65);
      const x = cl.cx + Math.cos(ang) * cl.rx * d;
      const y = cl.cy + Math.sin(ang) * cl.ry * d;
      const rad = 4 + r() * 30;
      const alpha = (1 - d * 0.75) * (0.08 + r() * cl.a * 1.7);
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, `rgba(255,250,240,${alpha})`);
      g.addColorStop(1, 'rgba(255,250,240,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }
  // el süpürmesi izleri
  ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const x = w * (0.1 + r() * 0.45), y = h * (0.2 + r() * 0.6);
    const len = 60 + r() * 150, ang = -0.4 + r() * 0.8;
    ctx.strokeStyle = `rgba(255,250,240,${0.05 + r() * 0.09})`;
    ctx.lineWidth = 8 + r() * 22;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(ang) * len * 0.5, y + Math.sin(ang) * len * 0.5 - 8, x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  // kase halkası (x ~ %72)
  for (let ring = 0; ring < 3; ring++) {
    ctx.strokeStyle = `rgba(255,248,235,${0.2 - ring * 0.05})`;
    ctx.lineWidth = 5 - ring;
    ctx.beginPath();
    ctx.ellipse(w * 0.72, h * 0.58, 96 - ring * 6, 62 - ring * 4, 0.1, 0.2, Math.PI * 0.95);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(w * 0.72, h * 0.58, 96 - ring * 6, 62 - ring * 4, 0.1, Math.PI * 1.15, Math.PI * 1.9);
    ctx.stroke();
  }
  // ince un taneleri
  for (let i = 0; i < 1400; i++) {
    const x = r() * w, y = r() * h;
    const inCloud = Math.exp(-Math.pow((x - w * 0.27) / (w * 0.2), 2) - Math.pow((y - h * 0.52) / (h * 0.36), 2));
    if (r() > 0.25 + inCloud * 0.75) continue;
    ctx.fillStyle = `rgba(255,252,244,${0.25 + r() * 0.45})`;
    ctx.beginPath();
    ctx.arc(x, y, 0.6 + r() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

/** Kaba dokuma çuval bezi (kahverengi tonlu grayscale; renk materyalden gelir) */
export function makeBurlapTexture(size = 256) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const r = rng(51);
  ctx.fillStyle = '#c9b999';
  ctx.fillRect(0, 0, size, size);
  // çözgü/atkı
  const step = 6;
  for (let i = 0; i < size; i += step) {
    ctx.fillStyle = `rgba(90,68,44,${0.10 + r() * 0.14})`;
    ctx.fillRect(i, 0, 2.2, size);
    ctx.fillStyle = `rgba(90,68,44,${0.08 + r() * 0.12})`;
    ctx.fillRect(0, i, size, 2.2);
  }
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = r() > 0.5 ? `rgba(60,42,24,${0.06 + r() * 0.1})` : `rgba(255,240,215,${0.05 + r() * 0.08})`;
    ctx.fillRect(r() * size, r() * size, 1 + r() * 3, 1 + r() * 2);
  }
  // kıvrım gölgeleri
  for (let i = 0; i < 14; i++) {
    const x = r() * size, y = r() * size, rad = 30 + r() * 60;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(60,40,20,${0.06 + r() * 0.08})`);
    g.addColorStop(1, 'rgba(60,40,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  return t;
}

// ---------------------------------------------------------------- sıva
export function makePlasterCanvas(seed = 31, w = 512, h = 512) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const r = rng(seed);
  ctx.fillStyle = '#c7b08f';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) {
    const x = r() * w, y = r() * h, rad = 30 + r() * 110;
    const dark = r() > 0.45;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, dark ? `rgba(120,90,60,${0.04 + r() * 0.07})` : `rgba(255,240,215,${0.05 + r() * 0.07})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = r() > 0.5 ? `rgba(80,60,40,${0.04 + r() * 0.08})` : `rgba(255,245,225,${0.04 + r() * 0.07})`;
    ctx.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
  return c;
}

// ---------------------------------------------------------------- taş döşeme
export function makeFloorCanvas(seed = 41, size = 1024) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const r = rng(seed);
  ctx.fillStyle = '#2c241d';
  ctx.fillRect(0, 0, size, size);
  const n = 4, cell = size / n;
  const pal = ['#5f5346', '#6b5d4e', '#564b3f', '#716252', '#5b5044', '#645848'];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const pad = 5 + r() * 4;
      const x = i * cell + pad, y = j * cell + pad, ww = cell - pad * 2, hh = cell - pad * 2;
      ctx.save();
      rr(ctx, x, y, ww, hh, 6);
      ctx.fillStyle = pal[Math.floor(r() * pal.length)];
      ctx.fill();
      ctx.clip();
      for (let k = 0; k < 46; k++) {
        const px = x + r() * ww, py = y + r() * hh, rad = 8 + r() * 36;
        const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
        const dark = r() > 0.45;
        g.addColorStop(0, dark ? `rgba(20,14,10,${0.06 + r() * 0.12})` : `rgba(255,235,205,${0.03 + r() * 0.07})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
      }
      for (let k = 0; k < 220; k++) {
        ctx.fillStyle = r() > 0.5 ? `rgba(15,10,8,${0.1 + r() * 0.15})` : `rgba(240,225,200,${0.05 + r() * 0.09})`;
        ctx.fillRect(x + r() * ww, y + r() * hh, 1 + r() * 2.4, 1 + r() * 2.4);
      }
      // çatlak
      if (r() > 0.6) {
        ctx.strokeStyle = 'rgba(20,14,10,0.35)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        let px = x + r() * ww, py = y;
        ctx.moveTo(px, py);
        for (let s = 0; s < 6; s++) {
          px += (r() - 0.5) * 34; py += hh / 6;
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = 'rgba(14,10,7,0.5)';
      ctx.lineWidth = 2.5;
      rr(ctx, x, y, ww, hh, 6);
      ctx.stroke();
    }
  }
  return c;
}

// ---------------------------------------------------------------- şafak göğü (pencere dışı)
export function makeSkyCanvas(w = 512, h = 768) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const r = rng(77);
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.8);
  sky.addColorStop(0.0, '#17284f');
  sky.addColorStop(0.28, '#3b4a7a');
  sky.addColorStop(0.50, '#8a6482');
  sky.addColorStop(0.64, '#dd8a66');
  sky.addColorStop(0.74, '#ffbf85');
  sky.addColorStop(0.82, '#ffe2b4');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // güneş doğuşu parıltısı (ufukta)
  const horizon = h * 0.78;
  let g = ctx.createRadialGradient(w * 0.34, horizon, 0, w * 0.34, horizon, w * 0.62);
  g.addColorStop(0, 'rgba(255,238,200,0.95)');
  g.addColorStop(0.35, 'rgba(255,196,130,0.55)');
  g.addColorStop(1, 'rgba(255,170,110,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // bulut şeritleri
  for (let i = 0; i < 16; i++) {
    const y = h * (0.14 + r() * 0.5);
    const x = r() * w, rw = 60 + r() * 160, rh = 5 + r() * 12;
    ctx.fillStyle = r() > 0.5 ? `rgba(255,190,160,${0.1 + r() * 0.16})` : `rgba(60,50,90,${0.12 + r() * 0.12})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // ev siluetleri
  const dark = '#181210';
  ctx.fillStyle = dark;
  let x = -10;
  while (x < w + 20) {
    const bw = 36 + r() * 54;
    const bh = 34 + r() * 72;
    const top = horizon - bh;
    ctx.fillRect(x, top, bw, h - top);
    // çatı
    if (r() > 0.35) {
      ctx.beginPath();
      ctx.moveTo(x - 4, top);
      ctx.lineTo(x + bw / 2, top - 16 - r() * 14);
      ctx.lineTo(x + bw + 4, top);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(x + bw * 0.2, top - 9, 8, 9); // baca
    }
    // sıcak pencere ışıkları
    const wins = Math.floor(r() * 3);
    for (let k = 0; k < wins; k++) {
      ctx.fillStyle = `rgba(255,196,110,${0.55 + r() * 0.4})`;
      ctx.fillRect(x + 6 + r() * (bw - 14), top + 10 + r() * (bh - 22), 5, 7);
    }
    ctx.fillStyle = dark;
    x += bw + r() * 6;
  }
  // uzak minare
  const mx = w * 0.66, mBase = horizon, mTop = horizon - 132;
  ctx.fillRect(mx - 4, mTop, 8, 132);
  ctx.beginPath();
  ctx.moveTo(mx - 6, mTop);
  ctx.lineTo(mx, mTop - 24);
  ctx.lineTo(mx + 6, mTop);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(mx - 8, mTop + 40, 16, 5); // şerefe
  // yanına küçük kubbe
  ctx.beginPath();
  ctx.arc(mx - 44, horizon - 24, 22, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(mx - 66, horizon - 24, 44, 24);

  // ufkun altı koyu
  ctx.fillRect(0, horizon, w, h - horizon);
  return c;
}

// ---------------------------------------------------------------- kor / parıltı
export function makeEmberCanvas(w = 256, h = 128) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const r = rng(99);
  ctx.fillStyle = '#120905';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const x = r() * w, y = h * (0.35 + r() * 0.65), rad = 6 + r() * 26;
    const hot = r();
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, hot > 0.75 ? 'rgba(255,225,150,0.95)' : hot > 0.4 ? 'rgba(255,140,50,0.8)' : 'rgba(190,60,18,0.55)');
    g.addColorStop(0.5, 'rgba(150,40,10,0.35)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  return c;
}

export function makeGlowCanvas(size = 256) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,236,196,1)');
  g.addColorStop(0.25, 'rgba(255,170,86,0.75)');
  g.addColorStop(0.6, 'rgba(255,110,40,0.25)');
  g.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

export function makeDotCanvas(size = 64) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

export function makeSoftCanvas(size = 128) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

// ---------------------------------------------------------------- hazır doku paketi
export function makeTextures() {
  const stoneCanvas = makeStoneCanvas(7);
  const floorCanvas = makeFloorCanvas(41);
  const plasterCanvas = makePlasterCanvas(31);
  const skyCanvas = makeSkyCanvas();
  const emberCanvas = makeEmberCanvas();
  const glowCanvas = makeGlowCanvas();
  const dotCanvas = makeDotCanvas();
  const softCanvas = makeSoftCanvas();

  const stone = toTexture(stoneCanvas);
  const floor = toTexture(floorCanvas);
  const plaster = toTexture(plasterCanvas);
  const sky = toTexture(skyCanvas, { aniso: 4 });
  sky.wrapS = sky.wrapT = THREE.ClampToEdgeWrapping;

  const woodDarkCanvas = makeWoodCanvas({ seed: 11, planks: 5, palette: ['#5e3a20', '#6a4326', '#553319', '#714828', '#5a381f'] });
  const woodMidCanvas = makeWoodCanvas({ seed: 13, planks: 4, palette: ['#8a5a33', '#96653c', '#7d4f2b', '#a06d40'] });
  const woodLightCanvas = makeWoodCanvas({ seed: 17, planks: 3, palette: ['#c79a63', '#d3a871', '#bd8f58', '#cfa26a'], gap: '#7a5430' });
  const flourCanvas = makeFlourCounterCanvas(23);

  return {
    stone, floor, plaster, sky,
    ember: toTexture(emberCanvas),
    glow: toTexture(glowCanvas, { aniso: 1 }),
    dot: toTexture(dotCanvas, { aniso: 1 }),
    soft: toTexture(softCanvas, { aniso: 1 }),
    woodDark: toTexture(woodDarkCanvas),
    woodMid: toTexture(woodMidCanvas),
    woodLight: toTexture(woodLightCanvas),
    flour: toTexture(flourCanvas),
    canvases: { stoneCanvas, floorCanvas, plasterCanvas, skyCanvas, emberCanvas }
  };
}

/** Alev için ortak zaman üniforması taşıyan shader materyali */
export function makeFlameMaterial(sharedTime, intensity = 1) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedTime,
      uIntensity: { value: intensity }
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
        return v;
      }
      void main() {
        vec2 uv = vUv;
        float t = uTime;
        float n = fbm(vec2(uv.x * 3.2 + 4.0, uv.y * 2.6 - t * 1.9));
        float n2 = fbm(vec2(uv.x * 5.0 - 2.0, uv.y * 4.5 - t * 2.9));
        float x = uv.x - 0.5 + (n - 0.5) * 0.42 * (0.25 + uv.y);
        float width = mix(0.42, 0.03, pow(uv.y, 0.85));
        float body = smoothstep(width, width * 0.22, abs(x));
        float vert = smoothstep(0.0, 0.10, uv.y) * smoothstep(1.0, 0.30, uv.y + (n2 - 0.5) * 0.4);
        float a = body * vert * (0.72 + 0.28 * n2);
        vec3 col = mix(vec3(1.0, 0.30, 0.04), vec3(1.0, 0.80, 0.36), clamp(a * 1.35, 0.0, 1.0));
        col += vec3(1.0, 0.52, 0.14) * pow(a, 3.0) * 0.6;
        gl_FragColor = vec4(col * a * uIntensity, a);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
}

/** Pencere ışık huzmesi: additive, yumuşak kenarlı, toz zerrecikli */
export function makeShaftMaterial(sharedTime) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: sharedTime, uOpacity: { value: 0.5 } },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform float uOpacity; varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec2 uv = vUv;
        float edge = smoothstep(0.0, 0.24, uv.y) * smoothstep(1.0, 0.76, uv.y);
        float len = smoothstep(0.0, 0.08, uv.x) * pow(1.0 - uv.x, 1.35);
        float streak = 0.72 + 0.28 * noise(vec2(uv.y * 9.0, uv.x * 2.2 - uTime * 0.06));
        float dust = 0.9 + 0.1 * noise(vec2(uv.x * 14.0 + uTime * 0.12, uv.y * 22.0));
        float a = edge * len * streak * dust * uOpacity;
        vec3 col = mix(vec3(1.0, 0.78, 0.52), vec3(1.0, 0.90, 0.74), uv.x);
        gl_FragColor = vec4(col * a, a);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false
  });
}
