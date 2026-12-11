/* ============================================================
   KOR ATEŞ — köz motoru (v2)
   Fotoğraftaki közler TEK TEK bulunur (piksel analizi), her köz
   parçasının kendi alev dili vardır. İmleç bir közün üstüne
   gelince o köz kızarır, alevi uzar; komşu parçalar sırayla
   tutuşur. Tek parça hâlinde sarı bir leke yoktur.
   ============================================================ */
(() => {
  'use strict';

  const canvas = document.getElementById('fireCanvas');
  if (!canvas) return;

  const hero = canvas.closest('.hero');
  const ctx = canvas.getContext('2d');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const heatOut = document.getElementById('heatValue');
  const heatBar = document.getElementById('heatBar');

  const IMG_SRC = 'assets/korates.jpg';
  const AW = 1100;                      // analiz genişliği (piksel)
  let AH = 405;

  let cw = 0, ch = 0, dpr = 1, scale = 1, offX = 0, offY = 0;
  let coals = [];
  let emberSharp = null, emberBloom = null;
  let ready = false;

  let heat = 0;                          // imleç ısısı (0–1)
  let pointer = { x: -9999, y: -9999, active: false };
  let time = 0, last = 0;

  const parts = [];
  const MAX_PARTS = 420;

  /* ---------- kıvılcım dokusu ---------- */
  const spark = document.createElement('canvas');
  spark.width = spark.height = 64;
  (() => {
    const s = spark.getContext('2d');
    const g = s.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,252,240,1)');
    g.addColorStop(0.2, 'rgba(255,214,140,0.92)');
    g.addColorStop(0.55, 'rgba(255,132,44,0.32)');
    g.addColorStop(1, 'rgba(255,90,20,0)');
    s.fillStyle = g;
    s.fillRect(0, 0, 64, 64);
  })();

  /* ---------- alev fırçası: ince, sivri, damla biçiminde dil ---------- */
  const FR = 124, FH = 168;                       // fırça tuvali: geniş taban, kısa sivri uç
  const flameSprite = document.createElement('canvas');
  const flameCore = document.createElement('canvas');
  (() => {
    flameSprite.width = FR; flameSprite.height = FH;
    flameCore.width = FR; flameCore.height = FH;

    /* damla silueti: tabanda dar, ortada en geniş, tepede sivri */
    const shape = (c, from, to, amp, slim) => {
      c.beginPath();
      c.moveTo(FR * 0.5, FH - 2);
      c.bezierCurveTo(
        FR * 0.5 - FR * amp, FH - FH * 0.30,
        FR * 0.5 - FR * amp * slim, FH * (1 - to * 0.55),
        FR * 0.5, FH * (1 - to)
      );
      c.bezierCurveTo(
        FR * 0.5 + FR * amp * slim, FH * (1 - to * 0.55),
        FR * 0.5 + FR * amp, FH - FH * 0.30,
        FR * 0.5, FH - 2
      );
      c.closePath();

      const g = c.createLinearGradient(0, FH, 0, FH * (1 - to));
      g.addColorStop(0, 'rgba(255,126,28,' + from + ')');
      g.addColorStop(0.42, 'rgba(255,162,62,' + (from * 0.92).toFixed(3) + ')');
      g.addColorStop(0.78, 'rgba(255,204,124,' + (from * 0.62).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255,232,180,0)');
      c.fillStyle = g;
      c.fill();
    };

    const s = flameSprite.getContext('2d');
    s.filter = 'blur(4px)';
    shape(s, 0.60, 0.99, 0.44, 0.34);
    s.filter = 'none';

    /* iç çekirdek: sarı-sıcak, daha ince */
    const k = flameCore.getContext('2d');
    k.filter = 'blur(2px)';
    shape(k, 0.86, 0.58, 0.24, 0.24);
    k.filter = 'none';
  })();


  /* ============================================================
     1) FOTOĞRAFTAN KÖZLERİ ÇIKAR
     ============================================================ */
  function analyze(img) {
    AH = Math.round(AW * img.height / img.width);

    const off = document.createElement('canvas');
    off.width = AW; off.height = AH;
    const octx = off.getContext('2d', { willReadFrequently: true });
    octx.drawImage(img, 0, 0, AW, AH);

    let data;
    try {
      data = octx.getImageData(0, 0, AW, AH);
    } catch (e) {
      return;                            // tuval kirlenmişse sessizce çık
    }

    const px = data.data;
    const ember = octx.createImageData(AW, AH);
    const ep = ember.data;

    /* ızgara: her hücre bir kömür parçasının tohumu */
    const CS = 13;                                   // hücre boyu (analiz px)
    const cols = Math.ceil(AW / CS);
    const rows = Math.ceil(AH / CS);
    const grid = new Map();

    const yStart = Math.floor(AH * 0.50);           // köz yatağının bulunduğu bant

    for (let y = yStart; y < AH; y++) {
      for (let x = 0; x < AW; x++) {
        const i = (y * AW + x) * 4;
        const r = px[i], g = px[i + 1], b = px[i + 2];

        if (r < 88) continue;
        const score = r / 255 - 0.62 * (g / 255) - 0.92 * (b / 255);
        if (score < 0.26) continue;

        /* közün KENDİ dokusu korunur; yalnız parlaklığı yükseltilir.
           Böylece kömürün çatlağı, külü ve rengi fotoğraftaki gibi kalır. */
        const k = Math.min(1, (score - 0.26) / 0.40);
        const o = (y * AW + x) * 4;
        ep[o] = Math.min(255, r * 0.78);
        ep[o + 1] = Math.min(255, g * 0.72 + 26);
        ep[o + 2] = Math.min(255, b * 0.55 + 10);
        ep[o + 3] = Math.round((30 + 150 * k) * (0.55 + 0.45 * (r / 255)));

        /* hücre birikimi */
        const cx = (x / CS) | 0, cy = (y / CS) | 0;
        const key = cy * cols + cx;
        let cell = grid.get(key);
        if (!cell) { cell = { n: 0, w: 0, sx: 0, sy: 0, cx, cy, x0: x, x1: x, y0: y, y1: y }; grid.set(key, cell); }
        cell.n++;
        cell.w += k;
        cell.sx += x;
        cell.sy += y;
        if (x < cell.x0) cell.x0 = x;
        if (x > cell.x1) cell.x1 = x;
        if (y < cell.y0) cell.y0 = y;
        if (y > cell.y1) cell.y1 = y;
      }
    }

    emberSharp = document.createElement('canvas');
    emberSharp.width = AW; emberSharp.height = AH;
    emberSharp.getContext('2d').putImageData(ember, 0, 0);

    /* yumuşak ışık halesi: bulanık kopya bir kez üretilir */
    emberBloom = document.createElement('canvas');
    emberBloom.width = AW; emberBloom.height = AH;
    const bctx = emberBloom.getContext('2d');
    bctx.filter = 'blur(5px)';
    bctx.globalAlpha = 0.85;
    bctx.drawImage(emberSharp, 0, 0);
    bctx.filter = 'none';

    /* ---- her hücre tek bir kömür tanesi: parçalar birbirine karışmaz ---- */
    coals = [];
    grid.forEach((cell) => {
      if (cell.n < 34) return;                       // zayıf hücre köz değil
      const mean = cell.w / cell.n;
      if (mean < 0.18) return;
      const ax = cell.sx / cell.n;
      const ay = cell.sy / cell.n;
      if (ay < AH * 0.50) return;                    // köz yatağının dışı

      const fill = cell.n / (CS * CS);               // hücrenin doluluk oranı
      coals.push({
        ax, ay,
        r: Math.min(19, Math.max(6.5, 4 + Math.sqrt(cell.n) * 0.85)),
        w: Math.min(1, 0.22 + mean * 1.5),
        heat: 0,
        phase: Math.random() * Math.PI * 2,
        acc: Math.random(),
        /* her tanenin kendi karakteri: ne kadar iri, ne kadar ince, ne hızda nefes alır */
        sizeK: 0.6 + fill * 0.9 + Math.random() * 0.35,
        thinK: 0.75 + Math.random() * 0.5,
        rateK: 0.8 + Math.random() * 0.5,
        active: false
      });
    });


    /* her parçanın kendi köz dokusu fotoğraftan kesilir: parça parça kızarır */
    for (const c of coals) {
      const halfW = c.r * 1.5;
      const halfH = c.r * 1.1;
      const tx = Math.max(0, Math.floor(c.ax - halfW));
      const ty = Math.max(0, Math.floor(c.ay - halfH));
      const tw = Math.min(AW - tx, Math.ceil(halfW * 2));
      const th = Math.min(AH - ty, Math.ceil(halfH * 2));
      if (tw < 4 || th < 4) continue;

      const tile = document.createElement('canvas');
      tile.width = tw; tile.height = th;
      tile.getContext('2d').drawImage(emberSharp, tx, ty, tw, th, 0, 0, tw, th);

      c.tile = tile;
      c.tx = tx; c.ty = ty; c.tw = tw; c.th = th;
    }

    ready = true;
    layout();
  }

  /* ============================================================
     2) YERLEŞİM — object-fit: cover eşlemesi
     ============================================================ */
  function layout() {
    const r = hero.getBoundingClientRect();
    cw = Math.max(1, r.width);
    ch = Math.max(1, r.height);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingQuality = 'high';

    scale = Math.max(cw / AW, ch / AH);
    offX = (cw - AW * scale) / 2;
    offY = (ch - AH * scale) / 2;

    for (const c of coals) {
      c.sx = offX + c.ax * scale;
      c.sy = offY + c.ay * scale;
      c.sr = Math.max(2.5, c.r * scale);
    }
  }

  /* ============================================================
     3) ISI — imlece en yakın köz parçaları tutuşur
     ============================================================ */
  function update(dt, t) {
    let best = 0;

    for (const c of coals) {
      /* kendi kendine hafif nefes: köz yatağı hiç soğuk durmaz */
      const base = 0.10 + 0.07 * Math.sin(t * 0.7 + c.phase) + 0.04 * Math.sin(t * 1.9 + c.phase * 2);

      let target = base;
      if (pointer.active) {
        const dx = pointer.x - c.sx;
        const dy = (pointer.y - c.sy) / 0.62;        // köz yatağı yatay
        const d = Math.hypot(dx, dy);
        const R = c.sr * 9 + 62;
        if (d < R) {
          const k = Math.pow(1 - d / R, 1.6);
          target = Math.max(target, base + k * (0.75 + 0.25 * c.w));
        }
      }

      c.heat += (target - c.heat) * Math.min(1, (target > c.heat ? 0.16 : 0.10) * dt);
      c.active = c.heat > 0.12;
      if (c.heat > best) best = c.heat;

      /* kıvılcım: yalnız gerçekten kızarmış parçalardan, tek tük */
      if (c.heat > 0.30) {
        c.acc += dt * (c.heat - 0.28) * 1.0 * c.w;
        while (c.acc >= 1) {
          c.acc -= 1;
          spawnSpark(c);
        }
      } else {
        c.acc = Math.min(c.acc, 0.9);
      }
    }

    heat += (Math.max(0, (best - 0.12) / 0.88) - heat) * Math.min(1, 0.10 * dt);

    hero.style.setProperty('--heat', heat.toFixed(3));
    if (heatOut) heatOut.textContent = Math.round(320 + heat * 580) + ' °C';
    if (heatBar) heatBar.style.width = (22 + heat * 74).toFixed(1) + '%';
  }

  /* ============================================================
     4) ÇİZİM
     ============================================================ */
  function drawEmberBed() {
    if (!ready || !emberSharp) return;
    const w = AW * scale, h = AH * scale;

    ctx.globalCompositeOperation = 'lighter';

    /* 1) yatağın genel sıcaklığı — çok hafif bir taban, ayrıntıyı yutmasın */
    ctx.globalAlpha = 0.06 + heat * 0.16;
    ctx.drawImage(emberBloom, offX, offY, w, h);
    ctx.globalAlpha = 0.10 + heat * 0.20;
    ctx.drawImage(emberSharp, offX, offY, w, h);

    /* 2) PARÇA PARÇA: her kömür kendi dokusuyla, kendi ısısıyla kızarır */
    for (const c of coals) {
      if (!c.tile || c.heat < 0.04) continue;
      ctx.globalAlpha = Math.min(0.92, 0.08 + c.heat * 0.9);
      ctx.drawImage(
        c.tile,
        offX + c.tx * scale, offY + c.ty * scale,
        c.tw * scale, c.th * scale
      );
    }

    ctx.globalAlpha = 1;
  }

  /* tek alev dili: tabanı közün üstünde, ucu kendi yönüne eğik */
  function tongue(x, baseY, w, h, a, sway) {
    if (h < 3 || w < 2 || a <= 0.004) return;
    /* kısa dilde bile uç belirgin kaçsın: salınımı tavana göre sınırla */
    const lean = Math.max(-0.5, Math.min(0.5, sway / Math.max(10, h * 1.5)));
    ctx.save();
    ctx.globalAlpha = Math.min(1, a);
    ctx.translate(x, baseY);
    ctx.rotate(lean);
    ctx.scale(w / FR, h / FH);
    ctx.drawImage(flameSprite, -FR / 2, -FH);
    /* iç çekirdek yalnız iri dillerde değil; ölçü aynı tabanda kalır */
    if (a > 0.34) {
      ctx.globalAlpha = Math.min(1, (a - 0.34) * 1.7);
      ctx.drawImage(flameCore, -FR / 2, -FH);
    }
    ctx.restore();
  }

  function drawFlames(t) {
    ctx.globalCompositeOperation = 'lighter';

    for (const c of coals) {
      const h = c.heat;
      if (h < 0.05) continue;

      const strength = Math.min(1, (h - 0.05) / 0.72);

      /* alevin boyu közün iriliğine bağlı: küçük kırıntı kısa dil, büyük
         parça uzun dil çıkarır */
      const baseH = c.sr * (0.62 + strength * 1.75) * c.sizeK;
      const baseW = c.sr * (0.80 + strength * 0.60) * c.thinK;

      /* dış dil (turuncu, geniş) */
      const p1 = t * 1.9 * c.rateK + c.phase;
      tongue(
        c.sx + Math.sin(p1 * 0.8) * c.sr * 0.12,
        c.sy + c.sr * 0.7,
        baseW * (0.92 + 0.26 * Math.sin(p1 * 1.3)),
        baseH * (0.82 + 0.26 * Math.sin(p1 * 1.07 + 0.6)),
        (        0.13 + strength * 0.46) * (0.86 + 0.14 * Math.sin(p1 * 2.3 + 0.4)),
        Math.sin(p1) * c.sr * 0.55 + Math.sin(p1 * 0.47 + 2.1) * c.sr * 0.42
      );

      /* iç dil (sarı-sıcak, dar, daha kısa) — yalnız iyi kızarmışta */
      if (strength > 0.42) {
        const p2 = t * 2.6 * c.rateK + c.phase + 1.7;
        tongue(
          c.sx + Math.sin(p2 * 0.9) * c.sr * 0.10,
          c.sy + c.sr * 0.55,
          baseW * (0.52 + 0.12 * Math.sin(p2 * 1.4)),
          baseH * (0.52 + 0.18 * Math.sin(p2 * 1.17)),
          (strength - 0.38) * 0.80,
          Math.sin(p2) * c.sr * 0.42 + Math.sin(p2 * 0.61 + 1.1) * c.sr * 0.30
        );
      }
    }
  }

  function spawnSpark(c) {
    if (parts.length >= MAX_PARTS) return;
    parts.push({
      x: c.sx + (Math.random() - 0.5) * c.sr * 1.2,
      y: c.sy - Math.random() * c.sr * 0.5,
      vx: (Math.random() - 0.5) * 0.18,
      vy: -(0.75 + Math.random() * 1.5) * (1 + c.heat * 0.55),
      life: 0,
      max: 1300 + Math.random() * 2200,
      size: 0.45 + Math.random() * 1.15,
      seed: Math.random() * 1000
    });
  }

  function drawSparks(dt) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += dt * 16.67;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }

      const k = p.life / p.max;
      p.vy += 0.0032 * dt;                        // yükseldikçe yavaşlar
      p.vx += (Math.sin((p.life + p.seed) * 0.0022) * 0.02 + 0.008) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      const a = Math.sin(Math.PI * Math.min(1, k * 1.15)) * 0.8;
      const s = (p.size * (1 - 0.55 * k) + 0.6) * 3.0;
      ctx.globalAlpha = Math.max(0, a);
      ctx.drawImage(spark, p.x - s / 2, p.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
  }

  /* ============================================================
     5) DÖNGÜ
     ============================================================ */
  function frame(now) {
    const dt = Math.min(2.2, (now - last) / 16.67 || 1);
    last = now;
    time = now / 1000;

    if (ready) {
      update(dt, time);
      ctx.clearRect(0, 0, cw, ch);
      drawEmberBed();
      drawFlames(time);
      drawSparks(dt);
    }
    requestAnimationFrame(frame);
  }

  /* ============================================================
     6) GİRDİ
     ============================================================ */
  function setPointer(e) {
    const r = canvas.getBoundingClientRect();
    pointer.x = e.clientX - r.left;
    pointer.y = e.clientY - r.top;
    pointer.active = true;
  }

  function clearPointer() { pointer.active = false; }

  window.addEventListener('pointermove', setPointer, { passive: true });
  hero.addEventListener('pointerleave', clearPointer);
  hero.addEventListener('pointercancel', clearPointer);
  window.addEventListener('blur', clearPointer);

  let rz;
  window.addEventListener('resize', () => {
    clearTimeout(rz);
    rz = setTimeout(() => { if (ready) layout(); }, 120);
  });

  /* ---------- yükleme ---------- */
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => { analyze(img); };
  img.onerror = () => {
    /* fotoğraf yoksa sayfa yine de ayakta kalsın */
    hero.style.setProperty('--heat', '0');
  };
  img.src = IMG_SRC;

  if (reduceMotion) {
    /* hareket azaltma: sabit, hafif ısı — alev salınımı yok */
    img.onload = () => {
      analyze(img);
      if (!ready) return;
      for (const c of coals) c.heat = 0.22;
      heat = 0.2;
      ctx.clearRect(0, 0, cw, ch);
      drawEmberBed();
    };
  } else {
    requestAnimationFrame((t) => { last = t; frame(t); });
  }

  /* tanı penceresi */
  window.korAtes = {
    heat: () => heat,
    count: () => coals.length,
    coals: () => coals,
    hottest: () => coals.reduce((m, c) => Math.max(m, c.heat), 0),
    layout
  };
})();
