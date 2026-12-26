/* Sinan'ın Kemeri — kemer motoru (saf hesap, arayüzden bağımsız)
 * Yöntem: taş kemerler için limit analizi (statik teorem).
 *  - Kemer halkası, ağırlıkların etkidiği noktalardan geçen bir itki çizgisi (funicular) ile taşınır.
 *  - Yatay itki H (k = 1/H) ile kemerin tepesindeki itki yüksekliği y_c bilinmeyendir.
 *  - Her derzde itki çizgisinin o derzin taş kesiti içinden geçmesi gerekir: e_I ve e_E ters işaretli.
 *  - Sabit k için her derz y_c'de bir aralık verir; aralıkların kesişimi boş değilse halka ayaktadır.
 *  - Ayaklar: H itkisi ayağı devirmemeli / kaydırmamalı.
 *  - Çökme: sınır durumdaki derzler mafsal olur (tepe içbükey, omuz dışbükey, başlangıç içbükey) ve
 *    dört mafsallı gerçek göçme mekanizması kinematiği ile hareket eder.
 * Birimler: metre, kN/m³ (derinlik 1 m alınır).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ArchEngine = factory();
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  var GAMMA = 24;            // taş birim ağırlığı (kN/m³)
  var MU_BASE = 0.62;        // ayak tabanı sürtünme katsayısı
  var VOUSSOIR_LEN = 0.2;    // hedef taş boyu (m) — taş sayısı bundan türer
  var MAX_STONES = 44;
  var MIN_STONES = 8;

  // ---------- küçük yardımcılar ----------
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rot(p, o, ang) {
    var dx = p.x - o.x, dy = p.y - o.y, cs = Math.cos(ang), sn = Math.sin(ang);
    return { x: o.x + dx * cs - dy * sn, y: o.y + dx * sn + dy * cs };
  }
  function polyProps(poly) {
    var A = 0, cx = 0, cy = 0, i, x0, y0, x1, y1, cr;
    for (i = 0; i < poly.length; i++) {
      x0 = poly[i][0]; y0 = poly[i][1]; x1 = poly[(i + 1) % poly.length][0]; y1 = poly[(i + 1) % poly.length][1];
      cr = x0 * y1 - x1 * y0; A += cr; cx += (x0 + x1) * cr; cy += (y0 + y1) * cr;
    }
    A *= 0.5;
    if (Math.abs(A) < 1e-12) return { area: 0, cx: poly[0][0], cy: poly[0][1] };
    return { area: Math.abs(A), cx: cx / (6 * A), cy: cy / (6 * A) };
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // ---------- biçim: yuvarlak (yarım daire), sivri (Sinan kemeri), basık (segit) ----------
  // Yükselme oranı rise/span: 0.5 tam yuvarlak; >0.5 sivri (iki yay); <0.5 basık (tek yay).
  function makeCurve(span, rise, t) {
    var a = span / 2, R, cx, cy, a0, a1;
    if (rise >= a - 1e-9) {
      // sivri / yarım daire: iki yay, merkezler başlangıç doğrusu üzerinde dışarıda (c = R - a ≥ 0)
      R = (a * a + rise * rise) / (2 * a); cx = R - a; cy = 0;
      a0 = Math.PI; a1 = Math.atan2(rise, -cx);
    } else {
      R = (a * a + rise * rise) / (2 * rise); cx = 0; cy = rise - R;
      a0 = Math.atan2(-cy, -a); a1 = Math.PI / 2;
    }
    var halfLen = R * (a0 - a1);
    return { span: span, rise: rise, t: t, cx: cx, cy: cy, R: R, a0: a0, a1: a1, halfLen: halfLen, arcLen: 2 * halfLen };
  }
  function halfPoint(c, tt) {
    var ang = c.a0 + tt * (c.a1 - c.a0), cs = Math.cos(ang), sn = Math.sin(ang);
    return { ix: c.cx + c.R * cs, iy: c.cy + c.R * sn, ex: c.cx + (c.R + c.t) * cs, ey: c.cy + (c.R + c.t) * sn };
  }
  // u: 0 = sol başlangıç derzi, 1 = sağ başlangıç derzi (yay boyunca eşit)
  function pointAt(c, u) {
    var left = u <= 0.5;
    var tt = left ? u / 0.5 : (1 - u) / 0.5;
    var p = halfPoint(c, tt);
    if (left) return { ix: p.ix, iy: p.iy, ex: p.ex, ey: p.ey };
    return { ix: -p.ix, iy: p.iy, ex: -p.ex, ey: p.ey };
  }
  // İç yaydan d kadar içeride (iskele kavisi için) noktalar: u=0 sol başlangıç ... 1 sağ başlangıç
  function ribPoints(curve, d, steps) {
    var pts = [], k, u, left, tt, ang, r, x, y;
    for (k = 0; k <= steps; k++) {
      u = k / steps; left = u <= 0.5; tt = left ? u / 0.5 : (1 - u) / 0.5;
      ang = curve.a0 + tt * (curve.a1 - curve.a0); r = curve.R - d;
      x = curve.cx + r * Math.cos(ang); y = curve.cy + r * Math.sin(ang);
      pts.push({ x: left ? x : -x, y: y });
    }
    return pts;
  }
  function autoStones(curve) {
    var n = Math.round(curve.arcLen / (2 * VOUSSOIR_LEN));
    n = clamp(n, MIN_STONES, MAX_STONES);
    if (n % 2) n++;
    return n;
  }
  function shapeName(span, rise) {
    var r = rise / span;
    if (r > 0.54) return 'sivri';
    if (r < 0.46) return 'basik';
    return 'yuvarlak';
  }
  var SHAPE_RISE = { yuvarlak: 0.5, sivri: 0.72, basik: 0.32 };

  // ---------- geometri: taşlar, derzler, ayaklar ----------
  function buildArch(p) {
    var span = p.span, rise = p.rise, t = p.thickness, q = p.load || 0;
    var curve = makeCurve(span, rise, t);
    var n = p.n || autoStones(curve);
    if (n % 2) n++;
    var joints = [], k, u, P;
    for (k = 0; k <= n; k++) { P = pointAt(curve, k / n); joints.push({ ix: P.ix, iy: P.iy, ex: P.ex, ey: P.ey }); }
    var SUB = 5, blocks = [], i, s, poly, exMax, exMin, eyMax;
    for (i = 1; i <= n; i++) {
      poly = []; exMax = -1e9; exMin = 1e9; eyMax = -1e9;
      for (s = 0; s <= SUB; s++) { u = (i - 1 + s / SUB) / n; P = pointAt(curve, u); poly.push([P.ix, P.iy]); exMax = Math.max(exMax, P.ex); exMin = Math.min(exMin, P.ex); eyMax = Math.max(eyMax, P.ey); }
      for (s = SUB; s >= 0; s--) { u = (i - 1 + s / SUB) / n; P = pointAt(curve, u); poly.push([P.ex, P.ey]); }
      var pr = polyProps(poly);
      var dx = Math.max(1e-4, exMax - exMin);
      var wStone = pr.area * GAMMA, wLoad = q * dx, W = wStone + wLoad;
      var xc = W > 1e-9 ? (wStone * pr.cx + wLoad * (exMax + exMin) / 2) / W : pr.cx;
      blocks.push({ i: i, poly: poly, area: pr.area, cx: pr.cx, cy: pr.cy, dx: dx, wStone: wStone, wLoad: wLoad, W: W, xc: xc, yTop: eyMax, exMin: exMin, exMax: exMax });
    }
    // ayaklar: iç yüzü başlangıç iç noktasından dışa doğru pierWidth
    var hs = span / 2, wp = p.pierWidth, hp = p.pierHeight;
    var pierR = [[hs, -hp], [hs + wp, -hp], [hs + wp, 0], [hs, 0]];
    var pierL = [[-hs - wp, -hp], [-hs, -hp], [-hs, 0], [-hs - wp, 0]];
    var ringArea = 0; for (i = 0; i < blocks.length; i++) ringArea += blocks[i].area;
    var cost = ringArea + 2 * wp * hp;
    var yTop = 0; for (i = 0; i < blocks.length; i++) yTop = Math.max(yTop, blocks[i].yTop);
    return {
      params: { span: span, rise: rise, thickness: t, load: q, pierWidth: wp, pierHeight: hp },
      span: span, rise: rise, thickness: t, load: q, pierWidth: wp, pierHeight: hp,
      curve: curve, n: n, joints: joints, blocks: blocks,
      pierR: pierR, pierL: pierL, ringArea: ringArea, cost: cost,
      bounds: { x0: -(hs + wp), x1: hs + wp, y0: -hp, y1: yTop },
      shape: shapeName(span, rise)
    };
  }

  // ---------- analiz ----------
  function analyze(model) {
    var n = model.n, c = n / 2, t = model.thickness, span = model.span;
    var m = n - c + 1; // sağ yarı: tepe derzi (i=0) ... sağ başlangıç derzi (i=m-1)
    var JI = [], JE = [], V = [], Sx = [], j, v = 0, sx = 0, J, b;
    for (j = c; j <= n; j++) {
      if (j > c) { b = model.blocks[j - 1]; v += b.W; sx += b.W * b.xc; }
      J = model.joints[j];
      JI.push({ x: J.ix, y: J.iy }); JE.push({ x: J.ex, y: J.ey }); V.push(v); Sx.push(sx);
    }
    var Ws = v;
    var wp = model.pierWidth, hp = model.pierHeight, xToe = span / 2 + wp, Wp = wp * hp * GAMMA;

    function ringAt(k) {
      var lo = -Infinity, hi = Infinity, al = new Array(m), be = new Array(m), i, a, bb, l, h;
      for (i = 0; i < m; i++) {
        a = JI[i].y - k * (Sx[i] - JI[i].x * V[i]);
        bb = JE[i].y - k * (Sx[i] - JE[i].x * V[i]);
        al[i] = a; be[i] = bb;
        l = Math.min(a, bb); h = Math.max(a, bb);
        if (l > lo) lo = l;
        if (h < hi) hi = h;
      }
      var feas = lo <= hi, yc, margin;
      if (feas) {
        yc = (lo + hi) / 2; margin = 1e9;
        for (i = 0; i < m; i++) {
          var d = be[i] - al[i];
          var s = Math.abs(d) < 1e-9 ? 0.5 : (yc - al[i]) / d;
          margin = Math.min(margin, 2 * Math.min(s, 1 - s));
        }
        margin = clamp(margin, 0, 1);
      } else {
        yc = (lo + hi) / 2;
        margin = -Math.min(4, (lo - hi) / Math.max(t, 1e-6));
      }
      return { k: k, feas: feas, lo: lo, hi: hi, yc: yc, margin: margin, al: al, be: be };
    }
    // Ayak denetimi: ringAt sonucundan devrilme + kayma güvenlik katsayısı
    function pierOf(r) {
      var i = m - 1, dS = r.be[i] - r.al[i];
      var sS = Math.abs(dS) < 1e-9 ? 0.5 : clamp((r.yc - r.al[i]) / dS, 0, 1);
      var Ps = { x: JI[i].x + sS * (JE[i].x - JI[i].x), y: JI[i].y + sS * (JE[i].y - JI[i].y) };
      var H = 1 / r.k;
      var dem = H * (hp + Ps.y);
      var res = V[i] * (xToe - Ps.x) + Wp * (wp / 2);
      var over = dem > 1e-9 ? res / dem : 1e9;
      var slide = H > 1e-9 ? MU_BASE * (V[i] + Wp) / H : 1e9;
      return { H: H, sS: sS, Ps: Ps, over: over, slide: slide, pierSafety: Math.min(over, slide) };
    }

    // H taraması: 0.10 Ws ... 40 Ws (logaritmik ızgara)
    var NS = 260, grid = [], s, Hv;
    for (s = 0; s < NS; s++) {
      Hv = 0.10 * Ws * Math.pow(40 / 0.10, s / (NS - 1));
      grid.push(ringAt(1 / Hv));
    }
    // Halkanın ayakta durabildiği k aralığı (k = 1/H): [kLo, kHi]
    var feasIdx = [];
    for (s = 0; s < NS; s++) if (grid[s].feas) feasIdx.push(s);

    function refineEdge(kIn, kOut) { // kIn ayakta, kOut değil → sınırı ikiye bölerek daralt
      var a = kIn, b = kOut;
      for (var it = 0; it < 40; it++) { var mid = (a + b) / 2; if (ringAt(mid).feas) a = mid; else b = mid; }
      return a;
    }
    function refineBest(k0) {
      var bestR = ringAt(k0), step = k0 * 0.07, i, kk, rr;
      for (i = 1; i <= 14; i++) {
        kk = k0 * Math.pow(1.03, i); rr = ringAt(kk); if (rr.feas && rr.margin > bestR.margin) bestR = rr;
        kk = k0 * Math.pow(1.03, -i); rr = ringAt(kk); if (rr.feas && rr.margin > bestR.margin) bestR = rr;
      }
      return bestR;
    }

    var ringMode = feasIdx.length === 0, chosen, kFeasMax = null;
    if (!ringMode) {
      // en iyi marjlı k (çizim ve halka puanı için)
      var bi = feasIdx[0];
      for (s = 0; s < feasIdx.length; s++) if (grid[feasIdx[s]].margin > grid[bi].margin) bi = feasIdx[s];
      chosen = refineBest(grid[bi].k);
      // halkanın izin verdiği en küçük itki (en büyük k): ayak için en elverişli durum
      var hiIdx = feasIdx[feasIdx.length - 1];
      if (hiIdx === NS - 1) kFeasMax = grid[hiIdx].k;
      else kFeasMax = refineEdge(grid[hiIdx].k, grid[hiIdx + 1].k);
    } else {
      // hiçbir H'de sığmıyor: en az kusurlu k
      var worst = grid[0];
      for (s = 1; s < NS; s++) if (grid[s].margin > worst.margin) worst = grid[s];
      // yerel ince tarama
      var kk, rr;
      for (s = -20; s <= 20; s++) { kk = worst.k * Math.pow(1.025, s); rr = ringAt(kk); if (rr.margin > worst.margin) worst = rr; }
      chosen = worst;
    }

    // --- ayak değerlendirmesi ---
    var pierState;
    if (ringMode) {
      pierState = pierOf(ringAt(chosen.k)); // bilgi amaçlı
    } else {
      var rEdge = ringAt(kFeasMax);
      rEdge.yc = rEdge.lo; // en içteki (ayağa en az yük bindiren) geçerli konum
      pierState = pierOf(rEdge);
    }

    var stable, qualityRaw, failure = null, message = null;
    if (ringMode) {
      stable = false; qualityRaw = chosen.margin;
      // omuzdaki içbükey çıkış (en küçük s) = gerçek omuz mafsalı
      var iMin = 1, sMin = Infinity, q, sQ;
      for (q = 1; q < m - 1; q++) {
        sQ = Math.abs(chosen.be[q] - chosen.al[q]) < 1e-9 ? 0.5 : (chosen.yc - chosen.al[q]) / (chosen.be[q] - chosen.al[q]);
        if (sQ < sMin) { sMin = sQ; iMin = q; }
      }
      var slope = model.rise / span, sub;
      if (slope < 0.42) { sub = 'flat'; message = 'Kemer çok basık kalmış: yükü yanlara aktaracak eğimi bulamayınca taşlar ayakların üstünden kayıp ortadan düştü.'; }
      else if (sMin < 0) { sub = 'crown'; message = 'Kemerin sırtı ince kalmış: taşlar tepede birbirine yaslanamayınca halka omuzlarından kırılıp çöktü.'; }
      else { sub = 'spring'; message = 'Kemer başlangıçlarından zayıf: itki ayakların üstünde taşları dışa itti, halka ayakların ucundan kırılıp çöktü.'; }
      failure = { mode: 'ring', sub: sub };
      chosen.hingeLo = c + iMin; chosen.hingeHi = c + iMin;
    } else if (pierState.pierSafety < 1) {
      stable = false; qualityRaw = pierState.pierSafety - 1;
      var subP = pierState.slide <= pierState.over ? 'slide' : 'overturn';
      failure = { mode: 'pier', sub: subP };
      message = subP === 'slide'
        ? 'Ayaklar zemininde kaydı: kemer onları dışa itince yerinde duramayıp gitti, kemer de arkalarından çöktü.'
        : 'Ayaklar ince kalmış: kemerin dışa ittiği yük ayakları devirdi, kemer de onların peşinden çöktü.';
    } else {
      stable = true;
      qualityRaw = Math.min(chosen.margin, pierState.pierSafety - 1);
    }

    // --- tüm derzler için itki noktaları (çizim) ---
    var jointsInfo = [], i, pts = [];
    for (i = m - 1; i >= 0; i--) { // sol yarı, tepeye doğru
      var dL = chosen.be[i] - chosen.al[i], sL = Math.abs(dL) < 1e-9 ? 0.5 : (chosen.yc - chosen.al[i]) / dL;
      jointsInfo.push({ j: c - i, side: -1, x: -(JI[i].x + sL * (JE[i].x - JI[i].x)), y: JI[i].y + sL * (JE[i].y - JI[i].y), s: sL, margin: 2 * Math.min(sL, 1 - sL), I: { x: -JI[i].x, y: JI[i].y }, E: { x: -JE[i].x, y: JE[i].y } });
    }
    for (i = 1; i < m; i++) { // sağ yarı (tepe hariç)
      var dR = chosen.be[i] - chosen.al[i], sR = Math.abs(dR) < 1e-9 ? 0.5 : (chosen.yc - chosen.al[i]) / dR;
      jointsInfo.push({ j: c + i, side: 1, x: JI[i].x + sR * (JE[i].x - JI[i].x), y: JI[i].y + sR * (JE[i].y - JI[i].y), s: sR, margin: 2 * Math.min(sR, 1 - sR), I: JI[i], E: JE[i] });
    }
    jointsInfo.sort(function (a, b) { return a.j - b.j; });
    for (i = 0; i < jointsInfo.length; i++) pts.push({ x: jointsInfo[i].x, y: jointsInfo[i].y });

    return {
      stable: stable, quality: Math.max(0, Math.min(1, qualityRaw)), qualityRaw: qualityRaw,
      ringFeas: !ringMode, ringMargin: chosen.margin,
      pierSafety: pierState.pierSafety, pierOverturn: pierState.over, pierSlide: pierState.slide,
      H: pierState.H, Hmin: ringMode ? 1 / chosen.k : 1 / kFeasMax,
      yc: chosen.yc, k: chosen.k, kMax: kFeasMax,
      joints: jointsInfo, thrustLine: pts
    , springPoint: pierState.Ps
    , hingeLo: chosen.hingeLo != null ? chosen.hingeLo : null
    , hingeHi: chosen.hingeHi != null ? chosen.hingeHi : null
    , failure: failure, message: message };
  }


  // ---------- göçme mekanizması ----------
  // Klasik dört mafsallı yarım-kemer mekanizması (sağ yarı):
  //   C = başlangıç iç ucu (kemer başlangıçta iç kenardan döner),
  //   B = omuz dış ucu (omuzda üstten çatlak açılır),
  //   A = tepe iç ucu (tepede alttan çatlak açılır, tepe taşı aşağı düşer).
  // jh: omuz mafsalının derz numarası (tepe ile başlangıç arasında).
  function makeMechanism(model, jh) {
    var n = model.n, c = n / 2;
    jh = clamp(jh, c + 1, n - 1);
    return {
      type: 'ring', n: n, c: c, jLo: jh, jHi: jh,
      C: { x: model.joints[n].ix, y: model.joints[n].iy },
      B: { x: model.joints[jh].ex, y: model.joints[jh].ey },
      A: { x: model.joints[c].ix, y: model.joints[c].iy }
    };
  }
  // Bu mekanizmanın birim hızla yaptığı iş (kinematik teorem): >0 ise yükler mekanizmayı kendiliğinden yürütür = çökme.
  function mechanismWork(model, m) {
    var c = m.c, n = m.n, jh = m.jLo, eps = 0.004;
    var sp = solveRing(m, eps), sm = solveRing(m, -eps);
    if (!sp && !sm) return null;
    var dir = 1;
    if (sp && sm) dir = sp.drop >= sm.drop ? 1 : -1; else if (!sp) dir = -1;
    var sP = dir > 0 ? sp : sm, sM = dir > 0 ? sm : sp;
    var w1 = dir, w2 = 0;
    if (sP && sM) w2 = dir * (sP.th2 - sM.th2) / (2 * eps);
    var vBx = -w1 * (m.B.y - m.C.y), vBy = w1 * (m.B.x - m.C.x);
    var work = 0, i, b, vx, vy;
    for (i = c + 1; i <= n; i++) {
      b = model.blocks[i - 1];
      if (i <= jh) { vx = vBx - w2 * (b.cy - m.B.y); vy = vBy + w2 * (b.cx - m.B.x); }
      else { vx = -w1 * (b.cy - m.C.y); vy = w1 * (b.cx - m.C.x); }
      work += b.W * (-vy);
    }
    return { work: 2 * work, dir: dir, w1: w1, w2: w2, drop: sP ? sP.drop : 0 };
  }
  // Bütün omuz mafsalı adaylarını dene, yükün en çok iş yaptığı (en kolay çöken) mekanizmayı seç.
  function collapseMechanism(model) {
    var n = model.n, c = n / 2, best = null, jh, m, w;
    for (jh = c + 1; jh <= n; jh++) {
      m = makeMechanism(model, jh); w = mechanismWork(model, m);
      if (w && (!best || w.work > best.work)) { best = w; best.jh = jh; best.m = m; }
    }
    return best;
  }
  // Çöküş animasyonu için mekanizmayı seç: yarım kemer içe doğru dönmeli (dir = +1),
  // tepe taşı aşağı inmeli ve dönüş oranı aşırı (neredeyse tekil) olmamalı.
  function pickMechanism(model) {
    var n = model.n, c = n / 2, best = null, fallback = null, jh, mech, sp, sm, dir, s0, ratio, drop;
    for (jh = c + 1; jh <= n - 1; jh++) {
      mech = makeMechanism(model, jh);
      sp = solveRing(mech, 0.05); sm = solveRing(mech, -0.05);
      if (!sp && !sm) continue;
      dir = 1; if (sp && sm) dir = sp.drop >= sm.drop ? 1 : -1; else if (!sp) dir = -1;
      s0 = dir > 0 ? sp : sm;
      drop = s0.drop; ratio = s0.th2 / (dir * 0.05);
      if (!(drop > 0.005)) continue;
      if (dir === 1 && Math.abs(ratio) <= 12) { if (!best || drop > best.drop) best = { jh: jh, mech: mech, drop: drop, ratio: ratio, dir: dir }; }
      if (!fallback || drop > fallback.drop) fallback = { jh: jh, mech: mech, drop: drop, ratio: ratio, dir: dir };
    }
    return best || fallback || { jh: c + 1, mech: makeMechanism(model, c + 1), drop: 0, ratio: 0, dir: 1 };
  }
  function mechanism(model, an) {
    if (an && an.failure && an.failure.mode === 'pier') {
      var toe = { x: model.span / 2 + model.pierWidth, y: -model.pierHeight };
      return { type: 'pier', toeR: toe, toeL: { x: -toe.x, y: toe.y } };
    }
    return pickMechanism(model).mech;
  }
  // verilen th1 (mafsal C etrafında dönüş) için: B' ve tepe noktasının x=0'da kalmasını sağlayan th2
  function solveRing(m, th1) {
    var Bp = rot(m.B, m.C, th1);
    var ax = m.A.x - m.B.x, ay = m.A.y - m.B.y;
    function f(t2) { var cs = Math.cos(t2), sn = Math.sin(t2); return Bp.x + ax * cs - ay * sn; }
    // [-1.1, 1.1] içinde sıfıra en yakın kök
    var N = 220, prev = f(-1.1), root = null, i, t0, t1, fm, a, b;
    for (i = 1; i <= N; i++) {
      t0 = -1.1 + 2.2 * (i - 1) / N; t1 = -1.1 + 2.2 * i / N;
      var fv = f(t1);
      if (prev === 0) { root = t0; break; }
      if (prev * fv <= 0) {
        a = t0; b = t1; var fa = prev;
        for (var it = 0; it < 50; it++) { fm = (a + b) / 2; var ff = f(fm); if (fa * ff <= 0) b = fm; else { a = fm; fa = ff; } }
        var cand = (a + b) / 2;
        if (root === null || Math.abs(cand) < Math.abs(root)) root = cand;
      }
      prev = fv;
    }
    if (root === null) return null;
    var cs = Math.cos(root), sn = Math.sin(root);
    var Awy = Bp.y + ax * sn + ay * cs;
    return { th2: root, Bp: Bp, drop: m.A.y - Awy };
  }
  // mekanizmanın hangi yönde çöktüğünü bul (tepe aşağı insin) ve sMax hesapla
  function ringDirection(model, m) {
    var s1 = solveRing(m, 0.02), s2 = solveRing(m, -0.02);
    var dir = 1;
    if (s1 && s2) dir = s1.drop >= s2.drop ? 1 : -1;
    else if (!s1 && s2) dir = -1;
    // tepe en çok rise*0.5 aşağı inene kadar (görsel mekanizma) açı aralığı
    var lo = 0, hi = 0.5, mid, k, dropTarget = Math.max(0.08, model.rise * 0.5), best = 0;
    for (k = 1; k <= 60; k++) {
      mid = 0.5 * k / 60; var r = solveRing(m, dir * mid);
      if (!r) break;
      if (r.drop > dropTarget) { best = mid; break; }
      best = mid;
    }
    return { dir: dir, sMax: best, dropTarget: dropTarget };
  }

  // ---------- puanlama ----------
  function scoreOf(an, model, par) {
    if (!an.stable) return { stars: 0, points: 0 };
    var ratio = par / Math.max(1e-6, model.cost);
    var points = Math.round(Math.min(100, 100 * ratio));
    var stars = model.cost <= par * 1.0001 ? 3 : (model.cost <= par * 1.12 ? 2 : 1);
    return { stars: stars, points: points };
  }

  // ---------- görevler ----------
  // par = iyi bir çözümün taş hacmi (m³). Aşağıda motor ayarından sonra güncellenir.
  // Başlangıç tasarımları ayakta durur ama taş israf eder (1 yıldız); oyuncu az taşla (par) ayakta tutmaya çalışır.
  var LEVELS = [
    { id: 1, name: 'Çeşme Kemeri', sub: 'Mahalle çeşmesinin kemeri. İlk ders: taş, yükü nasıl taşır?', span: 2.4, load: 6, pierHeight: 1.1, rise: 1.2, thickness: 0.40, pierWidth: 1.05, par: 2.0 },
    { id: 2, name: 'Cami Kapısı', sub: 'Üstünde duvar var: yük üçe katlandı, taş bütçesi aynı.', span: 3.2, load: 16, pierHeight: 1.7, rise: 1.6, thickness: 0.45, pierWidth: 1.30, par: 4.4 },
    { id: 3, name: 'Medrese Revakı', sub: 'Dört metrelik açıklık; ayak genişliği pahalıya gelir.', span: 4.0, load: 20, pierHeight: 2.0, rise: 2.0, thickness: 0.50, pierWidth: 1.50, par: 6.3 },
    { id: 4, name: 'Kervan Köprüsü', sub: 'Su üstünde bir göz: ağır dolgu, her taş değerli.', span: 5.2, load: 26, pierHeight: 2.3, rise: 2.6, thickness: 0.55, pierWidth: 1.75, par: 9.3, river: true },
    { id: 5, name: 'Büyük Köprü', sub: 'Yedi metrelik açıklık: Sinan’ın ustalığı burada belli olur.', span: 7.0, load: 32, pierHeight: 2.8, rise: 3.5, thickness: 0.60, pierWidth: 2.00, par: 14.1, river: true }
  ];

  return {
    GAMMA: GAMMA, MU_BASE: MU_BASE, VOUSSOIR_LEN: VOUSSOIR_LEN, SHAPE_RISE: SHAPE_RISE, LEVELS: LEVELS,
    clamp: clamp, rot: rot, polyProps: polyProps, mulberry32: mulberry32,
    makeCurve: makeCurve, pointAt: pointAt, autoStones: autoStones, shapeName: shapeName, ribPoints: ribPoints,
    buildArch: buildArch, analyze: analyze, mechanism: mechanism, solveRing: solveRing,
    makeMechanism: makeMechanism, mechanismWork: mechanismWork, collapseMechanism: collapseMechanism, pickMechanism: pickMechanism,
    ringDirection: ringDirection, scoreOf: scoreOf
  };
});
