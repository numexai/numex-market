// Ebru Teknesi — boya/su çekirdeği
// Izgara tabanlı yer değiştirme: damla mevcut boyayı dışa iter (üstüne yapışmaz),
// tarak ise geçtiği şeritteki boyayı sürükler. Fizik motoru yok; saf dizi işlemi.

export const RENKLER = [
  null,
  { ad: 'Lacivert', r: 27, g: 53, b: 102 },
  { ad: 'Kiremit', r: 194, g: 90, b: 51 },
  { ad: 'Altın', r: 217, g: 164, b: 65 },
];

export const SU = { r: 128, g: 142, b: 137 };
export const KAGIT = { r: 243, g: 233, b: 214 };

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

// Ön-çarplı (premultiplied) RGBA ızgaradan iki-doğrusal örnekleme.
function bilinear(src, w, h, fx, fy, out, o) {
  if (fx <= -1 || fy <= -1 || fx >= w || fy >= h) {
    out[o] = 0; out[o + 1] = 0; out[o + 2] = 0; out[o + 3] = 0;
    return;
  }
  const ix = Math.floor(fx), iy = Math.floor(fy);
  const tx = fx - ix, ty = fy - iy;
  const x0 = ix < 0 ? 0 : ix >= w ? w - 1 : ix;
  const x1 = ix + 1 < 0 ? 0 : ix + 1 >= w ? w - 1 : ix + 1;
  const y0 = iy < 0 ? 0 : iy >= h ? h - 1 : iy;
  const y1 = iy + 1 < 0 ? 0 : iy + 1 >= h ? h - 1 : iy + 1;
  const a = (1 - tx) * (1 - ty), b = tx * (1 - ty), c = (1 - tx) * ty, d = tx * ty;
  const i00 = (y0 * w + x0) * 4, i10 = (y0 * w + x1) * 4;
  const i01 = (y1 * w + x0) * 4, i11 = (y1 * w + x1) * 4;
  out[o] = src[i00] * a + src[i10] * b + src[i01] * c + src[i11] * d;
  out[o + 1] = src[i00 + 1] * a + src[i10 + 1] * b + src[i01 + 1] * c + src[i11 + 1] * d;
  out[o + 2] = src[i00 + 2] * a + src[i10 + 2] * b + src[i01 + 2] * c + src[i11 + 2] * d;
  out[o + 3] = src[i00 + 3] * a + src[i10 + 3] * b + src[i01 + 3] * c + src[i11 + 3] * d;
}

export class Ebru {
  constructor(w, h) {
    this.w = w | 0;
    this.h = h | 0;
    // Ön-çarplı RGB + alfa (0 = boş su)
    this.data = new Uint8ClampedArray(this.w * this.h * 4);
  }

  clear() { this.data.fill(0); }

  clone() {
    const c = new Ebru(this.w, this.h);
    c.data.set(this.data);
    return c;
  }

  // Damlanın yarıçapını rOld -> rOld+dr büyütürken mevcut boyayı dışa iter.
  // rNew içi yeni renkle dolar; dışarıda kalan bölge dr*(1-t)^2 kadar dışa kayar.
  pushStep(cx, cy, rOld, dr, spread, col) {
    if (!(dr > 0)) return;
    const w = this.w, h = this.h;
    const rNew = rOld + dr;
    const W = spread > 1e-3 ? spread : 1e-3;
    const Rmax = rNew + W;
    const src = this.data.slice();
    const dst = this.data;
    const cr = col.r, cg = col.g, cb = col.b;
    const x0 = Math.max(0, Math.floor(cx - Rmax - 1));
    const x1 = Math.min(w - 1, Math.ceil(cx + Rmax + 1));
    const y0 = Math.max(0, Math.floor(cy - Rmax - 1));
    const y1 = Math.min(h - 1, Math.ceil(cy + Rmax + 1));
    for (let y = y0; y <= y1; y++) {
      const py = y + 0.5 - cy;
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5 - cx;
        const d = Math.sqrt(px * px + py * py);
        if (d >= Rmax) continue;
        const o = (y * w + x) * 4;
        if (d <= rNew) {
          dst[o] = cr; dst[o + 1] = cg; dst[o + 2] = cb; dst[o + 3] = 255;
          continue;
        }
        const t = (d - rNew) / W;
        const f = 1 - t;
        const shift = dr * f * f;
        const sx = x - (px / d) * shift;
        const sy = y - (py / d) * shift;
        bilinear(src, w, h, sx, sy, dst, o);
      }
    }
  }

  // Tek seferde tam damla (animasyonsuz kısayol)
  drop(cx, cy, radius, col, spread) {
    this.pushStep(cx, cy, 0, radius, spread == null ? radius * 1.15 : spread, col);
  }

  // Tarak: (x0,y0)->(x1,y1) çizgisinin şeridinde boyayı hareket yönünde sürükler.
  comb(x0, y0, x1, y1, width) {
    const dx = x1 - x0, dy = y1 - y0;
    const L = Math.hypot(dx, dy);
    if (L < 1e-6) return;
    const step = Math.max(width * 0.32, 1.2);
    const n = Math.max(1, Math.ceil(L / step));
    for (let i = 1; i <= n; i++) {
      this._combStep(
        x0 + dx * (i - 1) / n, y0 + dy * (i - 1) / n,
        x0 + dx * i / n, y0 + dy * i / n,
        width
      );
    }
  }

  _combStep(ax, ay, bx, by, width) {
    const w = this.w, h = this.h;
    const vx = bx - ax, vy = by - ay;
    const len = Math.hypot(vx, vy);
    if (len < 1e-6) return;
    const ux = vx / len, uy = vy / len;
    const src = this.data.slice();
    const dst = this.data;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - width - 1));
    const x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx) + width + 1));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by) - width - 1));
    const y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by) + width + 1));
    for (let y = y0; y <= y1; y++) {
      const py = y + 0.5 - ay;
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5 - ax;
        const proj = px * ux + py * uy;
        const tc = proj < 0 ? 0 : proj > len ? len : proj;
        const nx = px - ux * tc, ny = py - uy * tc;
        const d = Math.sqrt(nx * nx + ny * ny);
        if (d >= width) continue;
        const f = 1 - d / width;
        const s = f * f * (3 - 2 * f);
        const o = (y * w + x) * 4;
        bilinear(src, w, h, x - ux * len * s, y - uy * len * s, dst, o);
      }
    }
  }

  // img: ImageData. base: {r,g,b} zemin (su ya da kâğıt) — null ise saydam zemin.
  render(img, base) {
    const d = this.data, o = img.data, n = d.length;
    if (base == null) {
      for (let i = 0; i < n; i += 4) {
        const a = d[i + 3];
        if (a === 0) { o[i] = 0; o[i + 1] = 0; o[i + 2] = 0; o[i + 3] = 0; }
        else if (a === 255) { o[i] = d[i]; o[i + 1] = d[i + 1]; o[i + 2] = d[i + 2]; o[i + 3] = 255; }
        else {
          const k = 255 / a;
          o[i] = d[i] * k; o[i + 1] = d[i + 1] * k; o[i + 2] = d[i + 2] * k; o[i + 3] = a;
        }
      }
    } else {
      const br = base.r, bg = base.g, bb = base.b;
      for (let i = 0; i < n; i += 4) {
        const a = d[i + 3];
        if (a === 255) { o[i] = d[i]; o[i + 1] = d[i + 1]; o[i + 2] = d[i + 2]; }
        else if (a === 0) { o[i] = br; o[i + 1] = bg; o[i + 2] = bb; }
        else {
          const k = (255 - a) / 255;
          o[i] = d[i] + br * k; o[i + 1] = d[i + 1] + bg * k; o[i + 2] = d[i + 2] + bb * k;
        }
        o[i + 3] = 255;
      }
    }
  }

  alphaAt(x, y) {
    x = clamp(x | 0, 0, this.w - 1); y = clamp(y | 0, 0, this.h - 1);
    return this.data[(y * this.w + x) * 4 + 3];
  }

  rgbAt(x, y) {
    x = clamp(x | 0, 0, this.w - 1); y = clamp(y | 0, 0, this.h - 1);
    const i = (y * this.w + x) * 4;
    const a = this.data[i + 3];
    if (a === 0) return null;
    const k = 255 / a;
    return [Math.round(this.data[i] * k), Math.round(this.data[i + 1] * k), Math.round(this.data[i + 2] * k)];
  }

  coverage() {
    let n = 0;
    for (let i = 3; i < this.data.length; i += 4) if (this.data[i] > 127) n++;
    return n / (this.w * this.h);
  }
}
