// Ebru Teknesi — Sudan Kâğıda
// Tek sahne: yukarıdan atölye tezgâhı. Panel yok; tezgâh ekranın kendisi.
import { Ebru, RENKLER, SU, KAGIT } from './ebru.js';

/* ---------------- sabitler ---------------- */
const TRAY_ASPECT = 1.42;
const FRAME = 0.042;
const WATER_ASPECT = (TRAY_ASPECT - 2 * FRAME) / (1 - 2 * FRAME);
const GRID_W = 300;
const GRID_H = Math.round(GRID_W / WATER_ASPECT);
const MAXA = 1.24;                 // kâğıdın köşesinden kalkış açısı (rad ≈ 71°)
const ANIM = { dip: 700, touch: 430, lift: 2100, hold: 520, lay: 760, home: 860 };
const DAMLA_R = 0.06;              // ızgara genişliğine oranla damla yarıçapı
const ITME = 1.55;                 // damlanın çevresini ne kadar dışa iteceği (R katı)
const TARAK_W = 0.086;             // tarak şeridinin yarı genişliği

/* ---------------- durum ---------------- */
const canvas = document.getElementById('sahne');
const ctx = canvas.getContext('2d', { alpha: false });
let vw = 0, vh = 0, DPR = 1;

const grid = new Ebru(GRID_W, GRID_H);
const patternCv = document.createElement('canvas');
patternCv.width = GRID_W; patternCv.height = GRID_H;
const patternCtx = patternCv.getContext('2d');
const patternImg = patternCtx.createImageData(GRID_W, GRID_H);
let patternDirty = true;

let printData = null, printCv = null;
let secili = 1;                    // lacivert
let mod = 'damla';                 // 'damla' | 'tarak'
let faz = 'idle';                  // idle | dip | touch | lift | hold | lay | home | done
let fazT0 = 0;
let angSabit = null;
let paused = false;
const drops = [], ripples = [];
let surukleme = null;
let imlec = { x: 0, y: 0, iceride: false, tur: 'mouse' };
let yerlesim = null;
let woodCv = null, trayCv = null, trayBox = null, paperTile = null;

/* ---------------- yardımcılar ---------------- */
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function roundRect(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function rgbStr(c) { return `rgb(${c.r},${c.g},${c.b})`; }
function shade(c, k) {
  const f = (v) => clamp(Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)), 0, 255);
  return `rgb(${f(c.r)},${f(c.g)},${f(c.b)})`;
}
function guvenliKenar() {
  try {
    const cs = getComputedStyle(document.documentElement);
    const t = parseFloat(cs.getPropertyValue('--sat'));
    const b = parseFloat(cs.getPropertyValue('--sab'));
    return { top: isFinite(t) ? t : 0, bottom: isFinite(b) ? b : 0 };
  } catch (e) { return { top: 0, bottom: 0 }; }
}

/* ---------------- yerleşim ---------------- */
function hesaplaYerlesim() {
  const W = vw, H = vh;
  const ins = guvenliKenar();
  const portrait = W / H < 1.08;
  const ledgeH = clamp(H * 0.115, 86, 118);
  const benchH = H - ledgeH - ins.bottom;
  const padX = Math.max(14, Math.min(W * 0.04, 54));
  const titleH = clamp(H * 0.04, 26, 38);
  const contentTop = ins.top + Math.max(14, H * 0.026) + titleH;
  const contentBottom = benchH - Math.max(8, H * 0.014);
  const availW = W - padX * 2;
  const availH = Math.max(120, contentBottom - contentTop);

  let tray, rest;
  if (portrait) {
    let tw = availW, th = tw / TRAY_ASPECT;
    let gap = th * 0.12;
    let pw = tw * 0.72, ph = pw / WATER_ASPECT;
    let total = th + gap + ph;
    if (total > availH) { const k = availH / total; tw *= k; th *= k; gap *= k; pw *= k; ph *= k; total = availH; }
    const y0 = contentTop + (availH - total) * 0.4;
    tray = { x: (W - tw) / 2, y: y0, w: tw, h: th };
    rest = { x: (W - pw) / 2, y: y0 + th + gap, w: pw, h: ph, rot: -0.03 };
  } else {
    const gap0 = availW * 0.035;
    let tw = (availW - gap0) / 1.62;
    let th = tw / TRAY_ASPECT;
    let pw = tw * 0.62, ph = pw / WATER_ASPECT;
    if (th > availH) { th = availH; tw = th * TRAY_ASPECT; pw = tw * 0.62; ph = pw / WATER_ASPECT; }
    const gap = Math.max(12, availW * 0.035);
    const totalW = tw + gap + pw;
    const x0 = (W - totalW) / 2;
    tray = { x: x0, y: contentTop + (availH - th) * 0.5, w: tw, h: th };
    rest = { x: x0 + tw + gap, y: contentTop + (availH - ph) * 0.5 + ph * 0.03, w: pw, h: ph, rot: 0.026 };
  }
  const f = FRAME * tray.h;
  const water = { x: tray.x + f, y: tray.y + f, w: tray.w - 2 * f, h: tray.h - 2 * f };

  // alet rafı (alt ahşap şerit)
  const ledge = { x: 0, y: benchH, w: W, h: ledgeH + ins.bottom };
  const weights = [1, 1, 1, 1.15, 1.8, 0.85];
  const gapK = 0.24;
  const totalUnits = weights.reduce((a, b) => a + b, 0) + gapK * (weights.length - 1);
  const u = Math.min(ledgeH * 0.46, availW / totalUnits);
  let cx = (W - u * totalUnits) / 2;
  const cy = ledge.y + ledgeH * 0.42;
  const tools = [];
  for (let i = 0; i < 3; i++) {
    const d = weights[i] * u;
    tools.push({ tip: 'renk', id: i + 1, cx: cx + d / 2, cy, r: d / 2, ad: RENKLER[i + 1].ad });
    cx += d + u * gapK;
  }
  {
    const d = weights[3] * u;
    tools.push({ tip: 'tarak', cx: cx + d / 2, cy, r: d / 2 });
    cx += d + u * gapK;
  }
  {
    const w = weights[4] * u, h = u * 0.8;
    tools.push({ tip: 'eylem', x: cx, y: cy - h / 2, w, h });
    cx += w + u * gapK;
  }
  {
    const d = weights[5] * u;
    tools.push({ tip: 'sifirla', cx: cx + d / 2, cy, r: d / 2 });
    cx += d;
  }
  yerlesim = { portrait, padX, titleH, ledge, tray, water, rest, tools, u, contentTop, benchH };
}

/* ---------------- ahşap tezgâh ---------------- */
function kurAhsap() {
  const c = document.createElement('canvas');
  c.width = Math.round(vw * DPR); c.height = Math.round(vh * DPR);
  const g = c.getContext('2d');
  g.scale(DPR, DPR);
  const rnd = mulberry32(20241217);
  g.fillStyle = '#2a1a0e';
  g.fillRect(0, 0, vw, vh);
  const plankH = Math.max(70, vh / 7);
  for (let y = 0; y < vh; y += plankH) {
    const h = Math.min(plankH, vh - y);
    const tone = rnd();
    g.fillStyle = `rgb(${Math.round(44 + tone * 16)},${Math.round(28 + tone * 11)},${Math.round(15 + tone * 7)})`;
    g.fillRect(0, y, vw, h + 1);
    const lines = Math.round(vw / 16);
    for (let i = 0; i < lines; i++) {
      const yy = y + rnd() * h;
      const x0 = rnd() * vw, len = vw * (0.12 + rnd() * 0.5);
      const amp = (rnd() - 0.5) * h * 0.22;
      const dark = rnd() < 0.62;
      g.strokeStyle = dark
        ? `rgba(0,0,0,${0.05 + rnd() * 0.12})`
        : `rgba(255,206,150,${0.02 + rnd() * 0.05})`;
      g.lineWidth = 0.6 + rnd() * 1.6;
      g.beginPath();
      g.moveTo(x0, yy);
      g.bezierCurveTo(x0 + len * 0.33, yy + amp, x0 + len * 0.66, yy - amp, x0 + len, yy + amp * 0.3);
      g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, y, vw, 1.6);
    g.fillStyle = 'rgba(255,200,140,0.05)'; g.fillRect(0, y + 1.6, vw, 1);
  }
  for (let i = 0; i < 5; i++) {
    const kx = rnd() * vw, ky = rnd() * vh, kr = 10 + rnd() * 22;
    const rg = g.createRadialGradient(kx, ky, 1, kx, ky, kr);
    rg.addColorStop(0, 'rgba(0,0,0,0.32)'); rg.addColorStop(0.5, 'rgba(60,36,18,0.16)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.beginPath(); g.ellipse(kx, ky, kr, kr * 0.55, rnd() * 3, 0, 7); g.fill();
  }
  const lg = g.createRadialGradient(vw * 0.3, vh * 0.15, 10, vw * 0.3, vh * 0.15, Math.max(vw, vh) * 0.9);
  lg.addColorStop(0, 'rgba(255,205,150,0.13)'); lg.addColorStop(0.45, 'rgba(255,190,130,0.03)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = lg; g.fillRect(0, 0, vw, vh);
  const vg = g.createRadialGradient(vw * 0.5, vh * 0.45, Math.min(vw, vh) * 0.25, vw * 0.5, vh * 0.45, Math.max(vw, vh) * 0.8);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)');
  g.fillStyle = vg; g.fillRect(0, 0, vw, vh);
  woodCv = c;
}

/* ---------------- bakır tekne (statik katman) ---------------- */
function kurTekne() {
  const T = yerlesim.tray, f = FRAME * T.h;
  const pad = Math.ceil(T.h * 0.2);
  const w = Math.ceil(T.w + pad * 2), h = Math.ceil(T.h + pad * 2);
  const c = document.createElement('canvas');
  c.width = Math.round(w * DPR); c.height = Math.round(h * DPR);
  const g = c.getContext('2d');
  g.scale(DPR, DPR);
  g.translate(pad, pad);
  const rr = T.h * 0.045;

  g.save();
  g.shadowColor = 'rgba(0,0,0,0.62)';
  g.shadowBlur = T.h * 0.1;
  g.shadowOffsetX = T.h * 0.02;
  g.shadowOffsetY = T.h * 0.045;
  roundRect(g, 0, 0, T.w, T.h, rr);
  const cg = g.createLinearGradient(0, 0, T.w, T.h);
  cg.addColorStop(0, '#c98b4e');
  cg.addColorStop(0.18, '#f0c48a');
  cg.addColorStop(0.4, '#a8703c');
  cg.addColorStop(0.62, '#e3b377');
  cg.addColorStop(0.82, '#9c6634');
  cg.addColorStop(1, '#7e4f26');
  g.fillStyle = cg;
  g.fill();
  g.restore();

  roundRect(g, 0.75, 0.75, T.w - 1.5, T.h - 1.5, rr);
  g.strokeStyle = 'rgba(255,236,204,0.5)'; g.lineWidth = 1.5; g.stroke();
  roundRect(g, 2.5, 2.5, T.w - 5, T.h - 5, rr * 0.9);
  g.strokeStyle = 'rgba(70,38,14,0.45)'; g.lineWidth = 2; g.stroke();

  const wi = f * 0.55;
  roundRect(g, wi, wi, T.w - wi * 2, T.h - wi * 2, rr * 0.72);
  const wg = g.createLinearGradient(0, 0, 0, T.h);
  wg.addColorStop(0, '#241608'); wg.addColorStop(0.5, '#120b05'); wg.addColorStop(1, '#2a1a0c');
  g.fillStyle = wg; g.fill();

  for (const [px, py] of [[f * 0.45, f * 0.45], [T.w - f * 0.45, f * 0.45], [f * 0.45, T.h - f * 0.45], [T.w - f * 0.45, T.h - f * 0.45]]) {
    const rg = g.createRadialGradient(px - f * 0.1, py - f * 0.1, 0.5, px, py, f * 0.28);
    rg.addColorStop(0, 'rgba(255,235,200,0.9)'); rg.addColorStop(0.6, 'rgba(190,140,84,0.9)'); rg.addColorStop(1, 'rgba(80,46,20,0.7)');
    g.fillStyle = rg; g.beginPath(); g.arc(px, py, f * 0.28, 0, 7); g.fill();
  }
  trayCv = c;
  trayBox = { x: T.x - pad, y: T.y - pad, w, h };
}

/* ---------------- kâğıt dokusu ---------------- */
function kurKagitDokusu() {
  const t = document.createElement('canvas'); t.width = t.height = 180;
  const g = t.getContext('2d');
  const rnd = mulberry32(77);
  for (let i = 0; i < 2200; i++) {
    const x = rnd() * 180, y = rnd() * 180, r = 0.4 + rnd() * 1.1;
    g.fillStyle = rnd() < 0.6
      ? `rgba(130,108,74,${0.03 + rnd() * 0.06})`
      : `rgba(255,252,240,${0.05 + rnd() * 0.09})`;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  paperTile = t;
}
function kagitDokusu(g) { return g.createPattern(paperTile, 'repeat'); }

/* ---------------- su klbi ---------------- */
function suKlibi() {
  const w = yerlesim.water;
  roundRect(ctx, w.x, w.y, w.w, w.h, Math.min(w.w, w.h) * 0.012);
  ctx.clip();
}

/* ---------------- yumuşak gölge (küçük tuvale çiz, büyüt) ---------------- */
let shCv = null;
function yumusakGolge(pts, alpha) {
  const k = 5;
  const w = Math.max(2, Math.ceil(vw / k)), h = Math.max(2, Math.ceil(vh / k));
  if (!shCv) shCv = document.createElement('canvas');
  if (shCv.width !== w || shCv.height !== h) { shCv.width = w; shCv.height = h; }
  const g = shCv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  g.setTransform(1 / k, 0, 0, 1 / k, 0, 0);
  g.fillStyle = `rgba(0,0,0,${alpha})`;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath(); g.fill();
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(shCv, 0, 0, w, h, 0, 0, vw, vh);
  ctx.restore();
}

/* ---------------- kâğıdın o anki durumu ---------------- */
function kagitDurumu(now) {
  const R = yerlesim.rest, Wa = yerlesim.water;
  if (faz === 'idle') return { x: R.x, y: R.y, w: R.w, h: R.h, rot: R.rot, ang: 0, lift: 0.22, print: null };
  if (faz === 'done') return { x: R.x, y: R.y, w: R.w, h: R.h, rot: R.rot, ang: 0, lift: 0.22, print: printCv };
  if (faz === 'dip') {
    const e = easeInOut(clamp((now - fazT0) / ANIM.dip, 0, 1));
    return {
      x: lerp(R.x, Wa.x, e), y: lerp(R.y, Wa.y, e), w: lerp(R.w, Wa.w, e), h: lerp(R.h, Wa.h, e),
      rot: lerp(R.rot, 0, e), ang: 0, lift: lerp(0.5, 0, e), print: null,
    };
  }
  if (faz === 'home') {
    const e = easeInOut(clamp((now - fazT0) / ANIM.home, 0, 1));
    return {
      x: lerp(Wa.x, R.x, e), y: lerp(Wa.y, R.y, e), w: lerp(Wa.w, R.w, e), h: lerp(Wa.h, R.h, e),
      rot: lerp(0, R.rot, e), ang: 0, lift: lerp(0.06, 0.22, e), print: printCv,
    };
  }
  let ang = 0;
  if (angSabit != null) ang = angSabit;
  else if (faz === 'lift') ang = easeInOut(clamp((now - fazT0) / ANIM.lift, 0, 1)) * MAXA;
  else if (faz === 'hold') ang = MAXA;
  else if (faz === 'lay') ang = MAXA * (1 - easeInOut(clamp((now - fazT0) / ANIM.lay, 0, 1)));
  return { x: Wa.x, y: Wa.y, w: Wa.w, h: Wa.h, rot: 0, ang, lift: 0.05, print: printCv };
}

function kagitYuzeyi(g, x, y, w, h, print) {
  g.fillStyle = rgbStr(KAGIT);
  g.fillRect(x, y, w, h);
  g.save();
  g.globalAlpha = 0.55;
  g.fillStyle = kagitDokusu(g);
  g.fillRect(x, y, w, h);
  g.restore();
  const gr = g.createLinearGradient(x, y, x + w, y + h);
  gr.addColorStop(0, 'rgba(255,255,255,0.26)');
  gr.addColorStop(0.5, 'rgba(255,255,255,0.04)');
  gr.addColorStop(1, 'rgba(120,96,64,0.16)');
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  if (print) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(print, x, y, w, h); }
  g.strokeStyle = 'rgba(150,128,96,0.45)'; g.lineWidth = 1.5;
  g.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
}

function duzKagit(s) {
  ctx.save();
  ctx.translate(s.x + s.w / 2, s.y + s.h / 2);
  ctx.rotate(s.rot);
  ctx.translate(-s.w / 2, -s.h / 2);
  ctx.save();
  const el = s.lift;
  ctx.shadowColor = `rgba(0,0,0,${0.35 + 0.35 * el})`;
  ctx.shadowBlur = s.h * (0.02 + 0.075 * el);
  ctx.shadowOffsetX = s.h * 0.05 * el;
  ctx.shadowOffsetY = s.h * 0.085 * el;
  ctx.fillStyle = rgbStr(KAGIT);
  ctx.fillRect(0, 0, s.w, s.h);
  ctx.restore();
  kagitYuzeyi(ctx, 0, 0, s.w, s.h, s.print);
  ctx.restore();
}

function kalkanKagit(s) {
  const { x, y, w, h, ang } = s;
  const TL = [x, y], TR = [x + w, y], BR = [x + w, y + h], BL = [x, y + h];
  const len = Math.hypot(w, h);
  const ux = w / len, uy = -h / len;      // menteşe yönü (sol alt -> sağ üst)
  const nx = -uy, ny = ux;                // kalkan tarafın normali (sağ alt)
  const sn = Math.sin(ang), cs = Math.cos(ang);
  const vOf = (p) => (p[0] - BL[0]) * nx + (p[1] - BL[1]) * ny;
  const maxV = vOf(BR);

  // kâğıdın suya düşen gölgesi (sol üstten ışık)
  const shPts = [BL, BR, TR].map((p) => {
    const v = vOf(p);
    return [p[0] + v * sn * 0.5, p[1] + v * sn * 0.72];
  });
  ctx.save();
  suKlibi();
  yumusakGolge(shPts, 0.42 * (0.35 + 0.65 * sn));
  ctx.restore();

  // suda kalan yarı (menteşenin üst-sol tarafı)
  ctx.save();
  ctx.beginPath(); ctx.moveTo(TL[0], TL[1]); ctx.lineTo(TR[0], TR[1]); ctx.lineTo(BL[0], BL[1]); ctx.closePath();
  ctx.clip();
  kagitYuzeyi(ctx, x, y, w, h, s.print);
  ctx.restore();

  // köşesinden kalkan yarı: menteşe etrafında dönme (dik eksende cos(ang) kısalması)
  ctx.save();
  const m00 = ux * ux + cs * nx * nx, m01 = ux * uy + cs * nx * ny;
  const m10 = uy * ux + cs * ny * nx, m11 = uy * uy + cs * ny * ny;
  const e = BL[0] - (m00 * BL[0] + m01 * BL[1]);
  const f = BL[1] - (m10 * BL[0] + m11 * BL[1]);
  ctx.transform(m00, m10, m01, m11, e, f);
  ctx.beginPath(); ctx.moveTo(BL[0], BL[1]); ctx.lineTo(BR[0], BR[1]); ctx.lineTo(TR[0], TR[1]); ctx.closePath();
  ctx.clip();
  kagitYuzeyi(ctx, x, y, w, h, s.print);
  const gr = ctx.createLinearGradient(BL[0], BL[1], BL[0] + nx * maxV, BL[1] + ny * maxV);
  gr.addColorStop(0, 'rgba(0,0,0,0)');
  gr.addColorStop(0.45, 'rgba(0,0,0,0.05)');
  gr.addColorStop(1, 'rgba(0,0,0,0.24)');
  ctx.fillStyle = gr;
  ctx.fillRect(x, y, w, h);
  ctx.restore();

  // kıvrım çizgisi
  ctx.save();
  ctx.strokeStyle = 'rgba(92,72,46,0.45)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(BL[0], BL[1]); ctx.lineTo(TR[0], TR[1]); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(BL[0] + 1.2, BL[1] - 0.8); ctx.lineTo(TR[0] + 1.2, TR[1] - 0.8); ctx.stroke();
  ctx.restore();
}

function kagitCiz(now) {
  const s = kagitDurumu(now);
  if (s.ang > 0.0005) kalkanKagit(s);
  else duzKagit(s);
}

/* ---------------- tekne + su ---------------- */
function tekneCiz(now) {
  const Wa = yerlesim.water;
  ctx.drawImage(trayCv, trayBox.x, trayBox.y, trayBox.w, trayBox.h);

  if (patternDirty) {
    grid.render(patternImg, SU);
    patternCtx.putImageData(patternImg, 0, 0);
    patternDirty = false;
  }
  ctx.save();
  suKlibi();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(patternCv, 0, 0, GRID_W, GRID_H, Wa.x, Wa.y, Wa.w, Wa.h);

  // dalgalar
  const kx = Wa.w / GRID_W, ky = Wa.h / GRID_H;
  for (const r of ripples) {
    const t = (now - r.t0) / r.dur;
    if (t < 0 || t > 1) continue;
    const rad = lerp(r.r0, r.r1, 1 - Math.pow(1 - t, 2.2)) * kx;
    const cx = Wa.x + r.x * kx, cy = Wa.y + r.y * ky;
    const a = (1 - t) * 0.34;
    ctx.beginPath(); ctx.arc(cx, cy, rad, 0, 7);
    ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = Math.max(1, rad * 0.05); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, rad * 0.86, 0, 7);
    ctx.strokeStyle = `rgba(0,0,0,${a * 0.4})`; ctx.lineWidth = Math.max(1, rad * 0.04); ctx.stroke();
  }

  // ışık parıltısı
  const sh = ctx.createLinearGradient(Wa.x, Wa.y, Wa.x + Wa.w * 0.85, Wa.y + Wa.h);
  sh.addColorStop(0, 'rgba(255,255,255,0.13)');
  sh.addColorStop(0.32, 'rgba(255,255,255,0.03)');
  sh.addColorStop(1, 'rgba(0,0,0,0.06)');
  ctx.fillStyle = sh; ctx.fillRect(Wa.x, Wa.y, Wa.w, Wa.h);
  const vg = ctx.createRadialGradient(Wa.x + Wa.w * 0.5, Wa.y + Wa.h * 0.5, Math.min(Wa.w, Wa.h) * 0.22,
    Wa.x + Wa.w * 0.5, Wa.y + Wa.h * 0.5, Math.max(Wa.w, Wa.h) * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = vg; ctx.fillRect(Wa.x, Wa.y, Wa.w, Wa.h);

  // iç kenar gölgesi
  const lw = Math.max(4, Wa.h * 0.05);
  ctx.strokeStyle = 'rgba(0,0,0,0.42)';
  ctx.lineWidth = lw;
  roundRect(ctx, Wa.x - lw / 2 + 1, Wa.y - lw / 2 + 1, Wa.w, Wa.h, Math.min(Wa.w, Wa.h) * 0.012);
  ctx.stroke();
  ctx.restore();
}

/* ---------------- başlık (tezgâha kazınmış) ---------------- */
function baslikCiz() {
  const s = clamp(vh * 0.025, 13, 21);
  const titleH = yerlesim.titleH;
  const y = yerlesim.contentTop - titleH * 0.45;
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = `italic 600 ${s}px Georgia, 'Times New Roman', serif`;
  const txt = 'Ebru Teknesi — Sudan Kâğıda';
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillText(txt, yerlesim.padX + 1.2, y + 1.6);
  ctx.fillStyle = 'rgba(240,224,196,0.66)';
  ctx.fillText(txt, yerlesim.padX, y);
  ctx.font = `italic ${Math.round(s * 0.62)}px Georgia, 'Times New Roman', serif`;
  ctx.fillStyle = 'rgba(224,208,182,0.36)';
  ctx.fillText('suya dokun: damla · tarakla sürükle: kıvrım', yerlesim.padX, y + s * 1.02);
  ctx.restore();
}

/* ---------------- alet rafı ---------------- */
function tarakSekli(cx, cy, w, alpha) {
  const barH = w * 0.2;
  const tooth = w * 0.3;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#d8a86c';
  ctx.lineWidth = Math.max(1.4, w * 0.04);
  for (let i = 0; i < 8; i++) {
    const x = cx - w * 0.42 + (w * 0.84) * (i / 7);
    ctx.beginPath(); ctx.moveTo(x, cy + barH * 0.2); ctx.lineTo(x, cy + barH * 0.2 + tooth); ctx.stroke();
  }
  const g = ctx.createLinearGradient(cx - w / 2, cy - barH, cx + w / 2, cy + barH);
  g.addColorStop(0, '#b9783d'); g.addColorStop(0.4, '#efc187'); g.addColorStop(0.65, '#a86c37'); g.addColorStop(1, '#dcae72');
  roundRect(ctx, cx - w / 2, cy - barH * 1.05, w, barH * 1.75, barH * 0.5);
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(60,34,12,0.5)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();
}

function etiketYaz(txt, x, y, px, renk, agirlik) {
  ctx.font = `${agirlik || 400} ${px}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = renk;
  ctx.fillText(txt, x, y);
}

function kaseCiz(t) {
  const r = t.r;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = r * 0.4; ctx.shadowOffsetY = r * 0.14;
  ctx.beginPath(); ctx.arc(t.cx, t.cy, r, 0, 7);
  const g1 = ctx.createRadialGradient(t.cx - r * 0.4, t.cy - r * 0.45, r * 0.05, t.cx, t.cy, r);
  g1.addColorStop(0, '#efe4cd'); g1.addColorStop(0.7, '#b7a586'); g1.addColorStop(1, '#6f5f47');
  ctx.fillStyle = g1; ctx.fill();
  ctx.restore();

  const c = RENKLER[t.id];
  const g2 = ctx.createRadialGradient(t.cx - r * 0.28, t.cy - r * 0.32, r * 0.04, t.cx, t.cy, r * 0.72);
  g2.addColorStop(0, shade(c, 0.42)); g2.addColorStop(0.55, rgbStr(c)); g2.addColorStop(1, shade(c, -0.42));
  ctx.beginPath(); ctx.arc(t.cx, t.cy, r * 0.7, 0, 7);
  ctx.fillStyle = g2; ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = Math.max(1, r * 0.06); ctx.stroke();

  if (mod === 'damla' && secili === t.id) {
    ctx.beginPath(); ctx.arc(t.cx, t.cy, r * 1.07, 0, 7);
    ctx.strokeStyle = 'rgba(244,200,136,0.95)'; ctx.lineWidth = Math.max(1.6, r * 0.095); ctx.stroke();
    ctx.beginPath(); ctx.arc(t.cx, t.cy, r * 1.2, 0, 7);
    ctx.strokeStyle = 'rgba(244,200,136,0.22)'; ctx.lineWidth = Math.max(2, r * 0.17); ctx.stroke();
  }
  etiketYaz(t.ad, t.cx, t.cy + r * 1.56, Math.round(Math.max(10, r * 0.44)), 'rgba(234,220,194,0.62)');
}

function tarakAletCiz(t) {
  const w = t.r * 1.78;
  if (mod === 'tarak') {
    ctx.save();
    ctx.shadowColor = 'rgba(244,196,128,0.85)'; ctx.shadowBlur = t.r * 0.7;
    roundRect(ctx, t.cx - w / 2 - 4, t.cy - t.r * 0.72, w + 8, t.r * 1.1, t.r * 0.3);
    ctx.strokeStyle = 'rgba(244,200,136,0.9)'; ctx.lineWidth = Math.max(1.6, t.r * 0.09);
    ctx.stroke();
    ctx.restore();
  }
  tarakSekli(t.cx, t.cy - t.r * 0.14, w, 1);
  etiketYaz('Tarak', t.cx, t.cy + t.r * 1.56, Math.round(Math.max(10, t.r * 0.44)),
    mod === 'tarak' ? 'rgba(246,220,178,0.85)' : 'rgba(234,220,194,0.62)');
}

function eylemCiz(t) {
  const { x, y, w, h } = t;
  const hazir = faz === 'done';
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = h * 0.3; ctx.shadowOffsetY = h * 0.12;
  roundRect(ctx, x, y, w, h, h * 0.3);
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#c9964f'); g.addColorStop(0.32, '#f4d398'); g.addColorStop(0.58, '#b9823f'); g.addColorStop(1, '#e2b877');
  ctx.fillStyle = g; ctx.fill();
  ctx.restore();
  roundRect(ctx, x + 1, y + 1, w - 2, h - 2, h * 0.28);
  ctx.strokeStyle = 'rgba(255,240,210,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();

  const txt = hazir ? 'PNG indir' : 'Kâğıda al';
  const px = Math.round(h * 0.42);
  ctx.font = `600 ${px}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,244,220,0.55)';
  ctx.fillText(txt, x + w / 2, y + h / 2 - 1);
  ctx.fillStyle = 'rgba(58,34,12,0.8)';
  ctx.fillText(txt, x + w / 2, y + h / 2 + 1);
  if (hazir) {
    ctx.beginPath(); ctx.arc(x + w - h * 0.24, y + h * 0.24, h * 0.08, 0, 7);
    ctx.fillStyle = 'rgba(90,180,110,0.9)'; ctx.fill();
  }
}

function sifirlaCiz(t) {
  const r = t.r;
  ctx.save();
  ctx.beginPath(); ctx.arc(t.cx, t.cy, r * 0.9, 0, 7);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fill();
  ctx.strokeStyle = 'rgba(214,176,116,0.5)'; ctx.lineWidth = Math.max(1, r * 0.07); ctx.stroke();
  ctx.beginPath(); ctx.arc(t.cx, t.cy, r * 0.45, Math.PI * 0.35, Math.PI * 1.85);
  ctx.strokeStyle = 'rgba(240,218,180,0.85)'; ctx.lineWidth = Math.max(1.6, r * 0.13); ctx.lineCap = 'round'; ctx.stroke();
  const a = Math.PI * 0.35;
  const ax = t.cx + Math.cos(a) * r * 0.45, ay = t.cy + Math.sin(a) * r * 0.45;
  ctx.beginPath();
  ctx.moveTo(ax + r * 0.2, ay - r * 0.2);
  ctx.lineTo(ax + r * 0.26, ay + r * 0.16);
  ctx.lineTo(ax - r * 0.14, ay + r * 0.12);
  ctx.closePath();
  ctx.fillStyle = 'rgba(240,218,180,0.9)'; ctx.fill();
  ctx.restore();
  etiketYaz('yeni', t.cx, t.cy + r * 1.56, Math.round(Math.max(10, r * 0.44)), 'rgba(234,220,194,0.55)');
}

function rafCiz() {
  const L = yerlesim.ledge;
  const g = ctx.createLinearGradient(0, L.y, 0, L.y + L.h);
  g.addColorStop(0, 'rgba(14,8,4,0.62)');
  g.addColorStop(0.14, 'rgba(22,14,7,0.28)');
  g.addColorStop(1, 'rgba(12,7,3,0.5)');
  ctx.fillStyle = g;
  ctx.fillRect(0, L.y, L.w, L.h);
  const cg = ctx.createLinearGradient(0, L.y, L.w, L.y);
  cg.addColorStop(0, 'rgba(150,104,58,0.45)');
  cg.addColorStop(0.5, 'rgba(230,182,118,0.78)');
  cg.addColorStop(1, 'rgba(140,96,52,0.45)');
  ctx.fillStyle = cg; ctx.fillRect(0, L.y - 1, L.w, 2);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, L.y + 1, L.w, 3);

  for (const t of yerlesim.tools) {
    if (t.tip === 'renk') kaseCiz(t);
    else if (t.tip === 'tarak') tarakAletCiz(t);
    else if (t.tip === 'eylem') eylemCiz(t);
    else if (t.tip === 'sifirla') sifirlaCiz(t);
  }
}

/* ---------------- imleç ---------------- */
function imlecCiz() {
  if (faz !== 'idle' && faz !== 'done') return;
  if (!imlec.iceride) return;
  const w = yerlesim.water;
  const icinde = imlec.x >= w.x && imlec.x <= w.x + w.w && imlec.y >= w.y && imlec.y <= w.y + w.h;
  if (!icinde) return;
  if (imlec.tur !== 'mouse' && !surukleme) return;
  ctx.save();
  suKlibi();
  if (mod === 'tarak') {
    tarakSekli(imlec.x, imlec.y - w.h * 0.02, w.w * TARAK_W * 2, 0.5);
  } else {
    const R = GRID_W * DAMLA_R / GRID_W * w.w;
    ctx.beginPath(); ctx.arc(imlec.x, imlec.y, R, 0, 7);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.restore();
}

/* ---------------- çizim ---------------- */
function ciz(now) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(woodCv, 0, 0, vw, vh);
  baslikCiz();
  tekneCiz(now);
  kagitCiz(now);
  rafCiz();
  imlecCiz();
}

/* ---------------- animasyon / güncelleme ---------------- */
function damlaEkle(g, c) {
  const R = GRID_W * DAMLA_R * (0.88 + Math.random() * 0.24);
  drops.push({ x: g.x, y: g.y, c, R, W: R * ITME, r: 0, t0: performance.now(), dur: 520 });
  ripples.push({ x: g.x, y: g.y, t0: performance.now() + 120, dur: 950, r0: R * 0.9, r1: R * 3.4 });
}

function guncelle(now) {
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    const t = clamp((now - d.t0) / d.dur, 0, 1);
    const rYeni = d.R * (1 - Math.pow(1 - t, 2));
    if (rYeni > d.r) {
      grid.pushStep(d.x, d.y, d.r, rYeni - d.r, d.W, RENKLER[d.c]);
      d.r = rYeni;
      patternDirty = true;
    }
    if (t >= 1) drops.splice(i, 1);
  }
  for (let i = ripples.length - 1; i >= 0; i--) {
    if (now - ripples[i].t0 > ripples[i].dur) ripples.splice(i, 1);
  }
  const dt = now - fazT0;
  if (faz === 'dip' && dt >= ANIM.dip) { faz = 'touch'; fazT0 = now; dokun(); }
  else if (faz === 'touch' && dt >= ANIM.touch) { faz = 'lift'; fazT0 = now; }
  else if (faz === 'lift' && dt >= ANIM.lift) { faz = 'hold'; fazT0 = now; }
  else if (faz === 'hold' && dt >= ANIM.hold) { faz = 'lay'; fazT0 = now; }
  else if (faz === 'lay' && dt >= ANIM.lay) { faz = 'home'; fazT0 = now; }
  else if (faz === 'home' && dt >= ANIM.home) { faz = 'done'; fazT0 = now; }
}

function baslaBaski() {
  if (faz !== 'idle') return;
  faz = 'dip';
  fazT0 = performance.now();
}

// Kâğıt suya değdi: teknede o an ne varsa kâğıda geçer, su temizlenir.
function dokun() {
  printData = grid.clone();
  desenCiktisi();
  grid.clear();
  drops.length = 0;
  patternDirty = true;
  ripples.push({ x: GRID_W / 2, y: GRID_H / 2, t0: performance.now(), dur: 1100, r0: GRID_W * 0.05, r1: GRID_W * 0.72 });
}

function desenCiktisi() {
  if (!printData) { printCv = null; return; }
  const c = document.createElement('canvas');
  c.width = printData.w; c.height = printData.h;
  const g = c.getContext('2d');
  const img = g.createImageData(c.width, c.height);
  printData.render(img, null);
  g.putImageData(img, 0, 0);
  printCv = c;
}

function sifirla() {
  grid.clear(); patternDirty = true;
  drops.length = 0; ripples.length = 0;
  printData = null; printCv = null;
  angSabit = null; paused = false;
  faz = 'idle'; fazT0 = performance.now();
  surukleme = null;
}

/* ---------------- arayüzsüz PNG ---------------- */
function pngTuvali() {
  if (!printData) return null;
  const W = 1500, H = Math.round(1500 / (printData.w / printData.h));
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = rgbStr(KAGIT);
  g.fillRect(0, 0, W, H);
  g.save(); g.globalAlpha = 0.5; g.fillStyle = kagitDokusu(g); g.fillRect(0, 0, W, H); g.restore();
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(printCv, 0, 0, W, H);
  return c;
}

function pngIndir() {
  const c = pngTuvali();
  if (!c) return;
  c.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ebru-teknesi.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }, 'image/png');
}

/* ---------------- giriş ---------------- */
function olayYeri(e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
function suIcinde(p) {
  const w = yerlesim.water;
  return p.x >= w.x && p.x <= w.x + w.w && p.y >= w.y && p.y <= w.y + w.h;
}
function izgaraYeri(p) {
  const w = yerlesim.water;
  return {
    x: clamp((p.x - w.x) / w.w, 0.002, 0.998) * GRID_W,
    y: clamp((p.y - w.y) / w.h, 0.002, 0.998) * GRID_H,
  };
}
function aletBul(p) {
  for (const t of yerlesim.tools) {
    if (t.tip === 'eylem') {
      if (p.x >= t.x && p.x <= t.x + t.w && p.y >= t.y && p.y <= t.y + t.h) return t;
    } else {
      const rx = t.r * 1.15, ry0 = t.r * 1.35, ry1 = t.r * 1.85;
      if (Math.abs(p.x - t.cx) <= rx && p.y >= t.cy - ry0 && p.y <= t.cy + ry1) return t;
    }
  }
  return null;
}
function aletTikla(t) {
  if (t.tip === 'renk') { secili = t.id; mod = 'damla'; return; }
  if (t.tip === 'tarak') { mod = 'tarak'; return; }
  if (t.tip === 'sifirla') { sifirla(); return; }
  if (t.tip === 'eylem') {
    if (faz === 'idle') baslaBaski();
    else if (faz === 'done') pngIndir();
  }
}

function asagi(e) {
  e.preventDefault();
  try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* yoksa geç */ }
  const p = olayYeri(e);
  imlec = { x: p.x, y: p.y, iceride: true, tur: e.pointerType || 'mouse' };
  const t = aletBul(p);
  if (t) { aletTikla(t); return; }
  if (faz !== 'idle' && faz !== 'done') return;
  if (!suIcinde(p)) return;
  if (mod === 'damla') {
    damlaEkle(izgaraYeri(p), secili);
  } else {
    surukleme = { id: e.pointerId, son: izgaraYeri(p) };
  }
}

function hareket(e) {
  const p = olayYeri(e);
  imlec = { x: p.x, y: p.y, iceride: true, tur: e.pointerType || 'mouse' };
  if (!surukleme || surukleme.id !== e.pointerId) return;
  if (mod !== 'tarak' || (faz !== 'idle' && faz !== 'done')) return;
  e.preventDefault();
  const g = izgaraYeri(p);
  const dx = g.x - surukleme.son.x, dy = g.y - surukleme.son.y;
  if (Math.hypot(dx, dy) < 0.4) return;
  grid.comb(surukleme.son.x, surukleme.son.y, g.x, g.y, GRID_W * TARAK_W);
  surukleme.son = g;
  patternDirty = true;
}

function yukari(e) {
  if (surukleme && surukleme.id === e.pointerId) surukleme = null;
  if ((e.pointerType || 'mouse') !== 'mouse') imlec.iceride = false;
}

function boyutla() {
  vw = Math.max(320, window.innerWidth);
  vh = Math.max(420, window.innerHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(vw * DPR);
  canvas.height = Math.round(vh * DPR);
  canvas.style.width = vw + 'px';
  canvas.style.height = vh + 'px';
  hesaplaYerlesim();
  kurAhsap();
  kurTekne();
  patternDirty = true;
}

/* ---------------- başlat ---------------- */
kurKagitDokusu();
boyutla();
window.addEventListener('resize', boyutla);
window.addEventListener('orientationchange', () => setTimeout(boyutla, 120));
canvas.addEventListener('pointerdown', asagi);
canvas.addEventListener('pointermove', hareket);
canvas.addEventListener('pointerup', yukari);
canvas.addEventListener('pointercancel', yukari);
canvas.addEventListener('pointerleave', (e) => { if ((e.pointerType || 'mouse') === 'mouse') imlec.iceride = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function dongu(now) {
  requestAnimationFrame(dongu);
  if (!paused) guncelle(now);
  ciz(now);
}
requestAnimationFrame(dongu);

/* ---------------- ölçüm / denetim kancası ---------------- */
window.__ebru = {
  grid,
  yerlesim: () => yerlesim,
  durum: () => ({ faz, mod, secili, print: !!printData, paused, ang: angSabit }),
  damlaIzgara: (gx, gy, c) => damlaEkle({ x: gx, y: gy }, c || secili),
  damlaAninda: (gx, gy, c, R) => {
    const r = R || GRID_W * DAMLA_R;
    grid.pushStep(gx, gy, 0, r, r * ITME, RENKLER[c || secili]);
    patternDirty = true;
    ripples.push({ x: gx, y: gy, t0: performance.now(), dur: 900, r0: r, r1: r * 3 });
  },
  tarak: (x0, y0, x1, y1) => { grid.comb(x0, y0, x1, y1, GRID_W * TARAK_W); patternDirty = true; },
  kabuk: () => printData && printCv ? { w: printData.w, h: printData.h } : null,
  kagitVerisi: () => printData,
  anlikGoruntu: () => grid.clone(),
  baskiPng: () => { const c = pngTuvali(); return c ? c.toDataURL('image/png') : null; },
  kaldir: (rad) => {
    if (!printData) { printData = grid.clone(); desenCiktisi(); grid.clear(); patternDirty = true; }
    angSabit = rad; faz = 'hold'; fazT0 = performance.now(); paused = true;
  },
  dondur: (b) => { paused = !!b; if (!b) angSabit = null; },
  sec: (m, c) => { if (m) mod = m; if (c) secili = c; },
  sifirla,
  pngIndir,
};
