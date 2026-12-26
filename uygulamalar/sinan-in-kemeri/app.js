/* Sinan'ın Kemeri — arayüz, çizim, çöküş animasyonu, ses */
(function () {
  'use strict';
  var AE = window.ArchEngine;
  var clamp = AE.clamp, TAU = Math.PI * 2;
  var $ = function (id) { return document.getElementById(id); };

  // ---------- DOM ----------
  var canvas = $('stage'), ctx = canvas.getContext('2d');
  var wrap = $('canvasWrap');
  var el = {
    objKicker: $('objKicker'), objName: $('objName'), objSub: $('objSub'),
    stoneCost: $('stoneCost'), stonePar: $('stonePar'), budgetFill: $('budgetFill'), budgetMark: $('budgetMark'),
    stoneCount: $('stoneCount'), shapeName: $('shapeName'),
    gaugeWord: $('gaugeWord'), gaugeFill: $('gaugeFill'), gaugeFoot: $('gaugeFoot'),
    banner: $('banner'), bannerStars: $('bannerStars'), bannerText: $('bannerText'),
    btnRebuild: $('btnRebuild'), btnNext: $('btnNext'), hint: $('hint'),
    shapeChips: $('shapeChips'), sRise: $('sRise'), sThick: $('sThick'), sPier: $('sPier'), sLoad: $('sLoad'),
    oRise: $('oRise'), oThick: $('oThick'), oPier: $('oPier'), oLoad: $('oLoad'),
    loadSl: $('loadSl'), btnPull: $('btnPull'), pullMain: $('pullMain'), pullSub: $('pullSub'),
    side: $('side'), backdrop: $('backdrop'), btnLevels: $('btnLevels'), levelTag: $('levelTag'),
    btnSideClose: $('btnSideClose'), levelList: $('levelList'), btnFree: $('btnFree'), btnSound: $('btnSound')
  };

  // ---------- durum ----------
  var STORE_KEY = 'sinan-kemeri-v1';
  var state = {
    mode: 'level', levelIdx: 0,
    design: null, model: null, an: null, stones: null, piers: null,
    phase: 'design',            // design | standing | collapsing | rubble
    collapse: null, scaffoldK: 1, pullT: 0, extraPad: 0,
    time: 0, dust: [], records: {}, soundOn: true,
    freeDesign: { span: 4.2, rise: 1.9, thickness: 0.42, pierWidth: 1.5, pierHeight: 1.9, load: 14 },
    hintGone: false
  };
  var cam = { s: 100, ox: 0, oy: 0, groundY: 0 }, camT = { s: 100, ox: 0, oy: 0, groundY: 0 }, camReady = false;
  var W = 0, H = 0, DPR = 1;
  var fillAlpha = 1;

  // ---------- ses ----------
  var AC = null, master = null, noiseBuf = null;
  function audio() {
    if (!state.soundOn) return null;
    if (!AC) {
      try {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        AC = new Ctx();
        master = AC.createGain(); master.gain.value = 0.55; master.connect(AC.destination);
      } catch (e) { AC = null; return null; }
    }
    if (AC.state === 'suspended') AC.resume();
    return AC;
  }
  function getNoise(ac) {
    if (!noiseBuf) {
      var len = Math.floor(ac.sampleRate * 1.2), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0), b = 0;
      for (var i = 0; i < len; i++) { var wn = Math.random() * 2 - 1; b = 0.985 * b + 0.015 * wn * 6; d[i] = (wn * 0.4 + b * 0.6); }
      noiseBuf = buf;
    }
    return noiseBuf;
  }
  function soundThud(vol) {
    var ac = audio(); if (!ac) return;
    var t = ac.currentTime, v = clamp(vol, 0.05, 0.9);
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(84 + Math.random() * 46, t);
    o.frequency.exponentialRampToValueAtTime(36, t + 0.2);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * 0.75, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.36);
    var src = ac.createBufferSource(), lp = ac.createBiquadFilter(), ng = ac.createGain();
    src.buffer = getNoise(ac); lp.type = 'lowpass'; lp.frequency.value = 420 + Math.random() * 300;
    ng.gain.setValueAtTime(v * 0.7, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    src.connect(lp); lp.connect(ng); ng.connect(master); src.start(t); src.stop(t + 0.25);
  }
  function soundCrack() {
    var ac = audio(); if (!ac) return;
    var t = ac.currentTime, src = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = getNoise(ac); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 1.2;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    src.connect(bp); bp.connect(g); g.connect(master); src.start(t); src.stop(t + 0.16);
  }
  function soundRumble(dur) {
    var ac = audio(); if (!ac) return;
    var t = ac.currentTime, src = ac.createBufferSource(), lp = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = getNoise(ac); src.loop = true; lp.type = 'lowpass'; lp.frequency.setValueAtTime(220, t); lp.frequency.exponentialRampToValueAtTime(70, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.75, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(lp); lp.connect(g); g.connect(master); src.start(t); src.stop(t + dur + 0.05);
  }
  function soundCreak() {
    var ac = audio(); if (!ac) return;
    var t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.28);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.11, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
    o.connect(lp); lp.connect(g); g.connect(master); o.start(t); o.stop(t + 0.34);
  }

  // ---------- kayıt ----------
  function loadRecords() {
    try { state.records = JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch (e) { state.records = {}; }
    if (!state.records.levels) state.records.levels = {};
    if (typeof state.records.sound === 'boolean') state.soundOn = state.records.sound;
  }
  function saveRecords() {
    state.records.sound = state.soundOn;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state.records)); } catch (e) { /* yoksay */ }
  }

  // ---------- taş verisi ----------
  function hsl(h, s, l) { return 'hsl(' + h.toFixed(0) + ' ' + clamp(s, 0, 100).toFixed(0) + '% ' + clamp(l, 0, 100).toFixed(0) + '%)'; }
  function stoneFromPoly(poly, seed, mass, isPier) {
    var cx = 0, cy = 0, i, p, n = poly.length;
    for (i = 0; i < n; i++) { cx += poly[i][0]; cy += poly[i][1]; }
    cx /= n; cy /= n;
    var local = [], x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, rad = 0;
    for (i = 0; i < n; i++) {
      var lx = poly[i][0] - cx, ly = poly[i][1] - cy;
      local.push([lx, ly]);
      x0 = Math.min(x0, lx); x1 = Math.max(x1, lx); y0 = Math.min(y0, ly); y1 = Math.max(y1, ly);
      rad = Math.max(rad, Math.sqrt(lx * lx + ly * ly));
    }
    var rnd = AE.mulberry32(seed);
    var hue = 34 + (rnd() - 0.5) * 12, sat = 19 + rnd() * 14, lig = 56 + rnd() * 11;
    if (isPier) { lig -= 4; sat += 2; }
    var cracks = [];
    if (!isPier) {
      var nc = rnd() < 0.6 ? 1 : 0; if (rnd() < 0.25) nc++;
      for (var k = 0; k < nc; k++) {
        var px = x0 + (x1 - x0) * (0.25 + 0.5 * rnd()), py = y0 + (y1 - y0) * (0.25 + 0.5 * rnd());
        var ang = rnd() * TAU, len = rad * (0.22 + 0.34 * rnd());
        cracks.push([[px, py], [px + Math.cos(ang) * len * 0.55, py + Math.sin(ang) * len * 0.55 + (rnd() - 0.5) * 0.03], [px + Math.cos(ang + 0.35) * len, py + Math.sin(ang + 0.35) * len]]);
      }
    }
    var courses = [];
    if (isPier) { var top = y1 - cy; for (var yy = y0 + 0.32; yy < y1 - 0.15; yy += 0.34) courses.push(yy); }
    return {
      local: local, cx: cx, cy: cy, bb: { x0: x0, x1: x1, y0: y0, y1: y1 }, radius: rad,
      mass: mass, I: mass * rad * rad * 0.34 + 1e-6,
      hi: hsl(hue, sat, lig + 12), base: hsl(hue, sat, lig), lo: hsl(hue, sat + 5, lig - 18),
      cracks: cracks, courses: courses, isPier: !!isPier
    };
  }
  function makeStones(m) {
    state.stones = m.blocks.map(function (b, idx) { return stoneFromPoly(b.poly, 101 + idx * 53, b.W / 9.81, false); });
    var pr = [[m.span / 2, -m.pierHeight], [m.span / 2 + m.pierWidth, -m.pierHeight], [m.span / 2 + m.pierWidth, 0], [m.span / 2, 0]];
    var pl = pr.map(function (p) { return [-p[0], p[1]]; });
    var pm = m.pierWidth * m.pierHeight * AE.GAMMA / 9.81;
    state.piers = { right: stoneFromPoly(pr, 9001, pm, true), left: stoneFromPoly(pl, 9002, pm, true) };
  }
  // Kemerin üstündeki duvar/dolguyu, çöküşte kendi başına düşecek parçalara böler (tabanı dış yaya oturur).
  function makeWallStones(m) {
    var fh = fillHeight(m.load); if (fh < 0.03) return [];
    var ex = [], i, u, P, yMax = -1e9;
    for (i = 0; i <= 200; i++) { u = i / 200; P = AE.pointAt(m.curve, u); ex.push({ x: P.ex, y: P.ey }); if (P.ey > yMax) yMax = P.ey; }
    ex.sort(function (a, b) { return a.x - b.x; });
    function exAt(x) {
      if (x <= ex[0].x) return ex[0].y;
      for (var k = 1; k < ex.length; k++) if (x <= ex[k].x) { var t = (x - ex[k - 1].x) / Math.max(1e-9, ex[k].x - ex[k - 1].x); return ex[k - 1].y + (ex[k].y - ex[k - 1].y) * t; }
      return ex[ex.length - 1].y;
    }
    var top = yMax + fh, xMin = ex[0].x, xMax = ex[ex.length - 1].x;
    var nP = Math.max(4, Math.min(10, Math.round(m.span / 0.55)));
    var out = [], j, k, rows = fh >= 0.55 ? 2 : 1, yCut = top - fh / rows;
    function addPiece(poly, seed) {
      var area = AE.polyProps(poly).area;
      var st = stoneFromPoly(poly, seed, area * AE.GAMMA / 9.81, true);
      st.hi = 'hsl(31 26% 47%)'; st.base = 'hsl(29 25% 38%)'; st.lo = 'hsl(27 26% 25%)';
      st.repR = st.radius * 0.42;
      out.push(st);
    }
    for (j = 0; j < nP; j++) {
      var xa = xMin + (xMax - xMin) * j / nP, xb = xMin + (xMax - xMin) * (j + 1) / nP;
      var poly = [], nb = 6;
      for (k = 0; k <= nb; k++) { var xx = xa + (xb - xa) * k / nb; poly.push([xx, exAt(xx)]); }
      if (rows === 1) { poly.push([xb, top]); poly.push([xa, top]); addPiece(poly, 7100 + j * 37); }
      else {
        // alt sıra: dış yaydan ara hatta; üst sıra: ara hattan tepeye
        poly.push([xb, yCut]); poly.push([xa, yCut]);
        addPiece(poly, 7100 + j * 37);
        addPiece([[xa, yCut], [xb, yCut], [xb, top], [xa, top]], 7600 + j * 53);
      }
    }
    return out;
  }

  // taş dokusu deseni (bir kez)
  var stonePattern = null;
  function makeStonePattern() {
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var g = c.getContext('2d'), rnd = AE.mulberry32(4242), i, x, y, r;
    g.fillStyle = '#d6d0c4'; g.fillRect(0, 0, 256, 256);
    for (i = 0; i < 34; i++) {
      x = rnd() * 256; y = rnd() * 256; r = 8 + rnd() * 26;
      var gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, rnd() < 0.55 ? 'rgba(92,78,56,0.16)' : 'rgba(255,252,242,0.14)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (i = 0; i < 3200; i++) {
      x = rnd() * 256; y = rnd() * 256; r = 0.4 + rnd() * 1.5;
      g.fillStyle = rnd() < 0.62 ? 'rgba(74,62,44,' + (0.05 + rnd() * 0.17).toFixed(3) + ')' : 'rgba(255,251,238,' + (0.04 + rnd() * 0.12).toFixed(3) + ')';
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    }
    for (i = 0; i < 150; i++) { // küfeki taşının gözenekleri
      x = rnd() * 256; y = rnd() * 256;
      g.fillStyle = 'rgba(46,36,22,' + (0.25 + rnd() * 0.25).toFixed(2) + ')';
      g.beginPath(); g.ellipse(x, y, 1.4 + rnd() * 1.8, 0.8 + rnd() * 0.8, rnd() * 3, 0, TAU); g.fill();
    }
    stonePattern = ctx.createPattern(c, 'repeat');
  }

  // ---------- kamera ----------
  function resize() {
    var r = wrap.getBoundingClientRect();
    W = Math.max(100, r.width); H = Math.max(100, r.height);
    DPR = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    fitCamera();
  }
  function fillHeight(load) { return clamp(load / 20, 0, 1.5); }
  function fitCamera() {
    var m = state.model; if (!m) return;
    var fh = fillHeight(m.load);
    var bx0 = m.bounds.x0 - 0.4, bx1 = m.bounds.x1 + 0.4;
    var by0 = -m.pierHeight - 0.3, by1 = m.bounds.y1 + fh + 0.75;
    var padX = Math.max(14, W * 0.035);
    var padTop = W > 720 ? Math.max(96, H * 0.18) : Math.max(86, H * 0.2);
    var padBottom = (W > 720 ? Math.max(34, H * 0.09) : Math.max(30, H * 0.08)) + state.extraPad;
    padBottom = Math.min(padBottom, H * 0.55);
    var s = Math.min((W - 2 * padX) / (bx1 - bx0), Math.max(40, H - padTop - padBottom) / (by1 - by0));
    s = Math.max(12, s);
    camT.s = s;
    camT.ox = padX + (W - 2 * padX - (bx1 - bx0) * s) / 2 - bx0 * s;
    camT.oy = padTop + (Math.max(40, H - padTop - padBottom) - (by1 - by0) * s) / 2 + by1 * s;
    camT.groundY = camT.oy + m.pierHeight * s;
    if (!camReady) { cam.s = camT.s; cam.ox = camT.ox; cam.oy = camT.oy; cam.groundY = camT.groundY; camReady = true; }
  }
  function sx(x) { return cam.ox + x * cam.s; }
  function sy(y) { return cam.oy - y * cam.s; }

  // ---------- hesaplama + arayüz eşleme ----------
  function compute() {
    var d = state.design;
    var m = AE.buildArch({ span: d.span, rise: d.rise, thickness: d.thickness, pierWidth: d.pierWidth, pierHeight: d.pierHeight, load: d.load });
    state.model = m;
    state.an = AE.analyze(m);
    makeStones(m);
    fitCamera();
    syncUI();
  }

  function qualityText(q) {
    if (q < 0) return 'Çöker';
    if (q < 0.1) return 'Kıyıda';
    if (q < 0.3) return 'Sağlam';
    return 'Çok sağlam';
  }
  // kelime bantları: Çöker (≤0) · Kıyıda (0–0,1) · Sağlam (0,1–0,3) · Çok sağlam (≥0,3)
  function qualityColor(q) {
    if (q <= 0) return 'hsl(4 82% 60%)';
    if (q < 0.1) { var t = q / 0.1; return 'hsl(' + (4 + (40 - 4) * t).toFixed(0) + ' ' + (82 + (94 - 82) * t).toFixed(0) + '% ' + (60 + (56 - 60) * t).toFixed(0) + '%)'; }
    if (q < 0.3) { var u = (q - 0.1) / 0.2; return 'hsl(' + (40 + (158 - 40) * u).toFixed(0) + ' ' + (94 + (64 - 94) * u).toFixed(0) + '% ' + (56 + (48 - 56) * u).toFixed(0) + '%)'; }
    return 'hsl(158 64% 48%)';
  }
  // çubuğun doluluğu kelimeyle uyuşsun: Kıyıda %10–34 · Sağlam %45–80 · Çok sağlam %85–100 · Çöker %4
  function gaugeFillPct(q) {
    if (q <= 0) return 4;
    if (q < 0.1) return 10 + 24 * (q / 0.1);
    if (q < 0.3) return 45 + 35 * ((q - 0.1) / 0.2);
    return 85 + 15 * clamp((q - 0.3) / 0.5, 0, 1);
  }
  function fmt(v, d) { return v.toFixed(d == null ? 1 : d).replace('.', ','); }

  function syncUI() {
    var m = state.model, an = state.an, d = state.design, L = AE.LEVELS[state.levelIdx];
    var isLevel = state.mode === 'level';
    el.objKicker.textContent = isLevel ? ('Görev ' + L.id + ' / 5') : 'Serbest Atölye';
    el.objName.textContent = isLevel ? L.name : 'Serbest Atölye';
    el.objSub.textContent = isLevel ? L.sub : 'Her şey elinde: biçimi, taşı, ayağı ve yükü dene.';
    el.stoneCost.textContent = fmt(m.cost, 1) + ' m³';
    el.stoneCount.textContent = m.n + ' taş';
    el.shapeName.textContent = ({ yuvarlak: 'Yuvarlak kemer', sivri: 'Sivri kemer', basik: 'Basık kemer' })[m.shape];
    if (isLevel) {
      var par = L.par;
      el.stonePar.textContent = 'hedef ' + fmt(par, 1) + ' m³';
      var span = par * 1.6;
      el.budgetMark.style.left = (par / span * 100) + '%';
      el.budgetFill.style.width = clamp(m.cost / span * 100, 2, 100) + '%';
      el.budgetFill.className = 'budget-fill ' + (m.cost <= par ? 'under' : (m.cost <= par * 1.12 ? '' : 'over'));
    } else {
      el.stonePar.textContent = 'serbest';
      el.budgetMark.style.left = '100%';
      el.budgetFill.style.width = clamp(m.cost / 24 * 100, 2, 100) + '%';
      el.budgetFill.className = 'budget-fill';
    }
    // gösterge
    var q = state.phase === 'design' || state.phase === 'standing' ? an.qualityRaw : -1;
    el.gaugeWord.textContent = state.phase === 'collapsing' || state.phase === 'rubble' ? 'Çöktü' : qualityText(q);
    el.gaugeWord.style.color = state.phase === 'collapsing' || state.phase === 'rubble' ? 'var(--bad)' : (q < 0 ? 'var(--bad)' : (q < 0.1 ? 'var(--warn)' : 'var(--good)'));
    el.gaugeFill.style.width = (an.stable ? gaugeFillPct(an.quality) : 4).toFixed(1) + '%';
    el.gaugeFill.style.background = qualityColor(an.stable ? an.quality : -1);
    el.gaugeFoot.textContent = (state.phase === 'standing') ? 'İskele yok: kendi başına duruyor'
      : (state.phase === 'design') ? (an.stable ? 'İskele altında' : 'Bu tasarım iskeleyi çekince çöker') : '';
    // kaydırıcılar
    var spanRise = d.span;
    el.sRise.min = (spanRise * 0.28).toFixed(2); el.sRise.max = (spanRise * 0.85).toFixed(2);
    el.sRise.value = d.rise;
    el.sThick.value = d.thickness; el.sPier.value = d.pierWidth; el.sLoad.value = d.load;
    el.oRise.textContent = fmt(d.rise, 2) + ' m';
    el.oThick.textContent = Math.round(d.thickness * 100) + ' cm';
    el.oPier.textContent = Math.round(d.pierWidth * 100) + ' cm';
    el.oLoad.textContent = isLevel ? Math.round(d.load) + ' kN/m²' : Math.round(d.load) + ' kN/m²';
    el.sLoad.disabled = isLevel; el.loadSl.classList.toggle('locked', isLevel);
    [el.sRise, el.sThick, el.sPier, el.sLoad].forEach(function (inp) {
      var p = (inp.value - inp.min) / (inp.max - inp.min) * 100;
      inp.style.setProperty('--p', clamp(p, 0, 100) + '%');
    });
    // biçim düğmeleri
    var shape = m.shape;
    Array.prototype.forEach.call(el.shapeChips.children, function (b) { b.classList.toggle('active', b.dataset.shape === shape); });
    // düğme
    if (state.phase === 'design') { el.pullMain.textContent = 'İskeleyi çek'; el.pullSub.textContent = 'Kemer kendi başına dursun'; el.btnPull.classList.remove('secondary'); }
    else { el.pullMain.textContent = 'Yeniden kur'; el.pullSub.textContent = 'İskeleyi geri koy'; el.btnPull.classList.add('secondary'); }
    el.levelTag.textContent = isLevel ? (L.id + '/5') : 'Atölye';
    // seviye listesi vurgusu
    Array.prototype.forEach.call(el.levelList.children, function (li, i) {
      li.querySelector('.level').classList.toggle('active', isLevel && i === state.levelIdx);
    });
    el.btnFree.classList.toggle('active', !isLevel);
  }

  function renderLevels() {
    el.levelList.innerHTML = '';
    AE.LEVELS.forEach(function (L, i) {
      var li = document.createElement('li');
      var rec = state.records.levels[L.id];
      var stars = rec ? rec.stars : 0;
      var starHtml = '';
      for (var k = 0; k < 3; k++) starHtml += (k < stars ? '★' : '<span class="dim">★</span>');
      var btn = document.createElement('button');
      btn.className = 'level' + (state.mode === 'level' && state.levelIdx === i ? ' active' : '');
      btn.innerHTML = '<span class="level-num">' + L.id + '</span>' +
        '<span><span class="level-name">' + L.name + '</span><span class="level-meta">Açıklık ' + fmt(L.span, 1) + ' m · Hedef ' + fmt(L.par, 1) + ' m³</span></span>' +
        '<span class="level-stars" aria-label="' + stars + ' yıldız">' + starHtml + '</span>';
      btn.addEventListener('click', function () { setLevel(i); closeSide(); });
      li.appendChild(btn); el.levelList.appendChild(li);
    });
  }

  // ---------- seviye / atölye ----------
  function levelToDesign(L) {
    return { span: L.span, rise: L.rise, thickness: L.thickness, pierWidth: L.pierWidth, pierHeight: L.pierHeight, load: L.load };
  }
  function resetPhase() {
    state.phase = 'design'; state.collapse = null; state.scaffoldK = 1; state.pullT = 0; state.dust = []; fillAlpha = 1;
    hideBanner();
  }
  function setLevel(i) {
    state.mode = 'level'; state.levelIdx = clamp(i, 0, AE.LEVELS.length - 1);
    state.design = levelToDesign(AE.LEVELS[state.levelIdx]);
    resetPhase(); compute(); renderLevels();
    showHint(state.levelIdx === 0 ? 'Kemerin biçimini ve taşını değiştir; yükün taşlardan nasıl aktığını izle. Hazır olunca iskeleyi çek.' : 'Az taşla ayakta tut: taş kalınlığı ve ayak genişliği hedefin altında kalsın.');
  }
  function setFree() {
    state.mode = 'free';
    state.design = Object.assign({}, state.freeDesign);
    resetPhase(); compute(); renderLevels();
    showHint('Serbest atölye: yükü değiştir, iskeleyi çek; itki çizgisi taştan çıkınca kemer çöker.');
  }
  function rememberDesign() {
    if (state.mode === 'free') state.freeDesign = Object.assign({}, state.design);
  }

  // ---------- ipucu / şerit ----------
  function showHint(text) { el.hint.textContent = text; el.hint.classList.remove('gone'); state.hintGone = false; }
  function hideHint() { el.hint.classList.add('gone'); state.hintGone = true; }
  function hideBanner() {
    el.banner.hidden = true;
    if (state.extraPad) { state.extraPad = 0; fitCamera(); }
  }
  function reserveBannerSpace() {
    state.extraPad = Math.min(170, el.banner.offsetHeight + 26);
    fitCamera();
  }
  function showStandBanner() {
    var sc = { stars: 0, points: 0 };
    var isLevel = state.mode === 'level';
    if (isLevel) {
      var L = AE.LEVELS[state.levelIdx];
      sc = AE.scoreOf(state.an, state.model, L.par);
      var rec = state.records.levels[L.id];
      if (!rec || sc.points > rec.points) state.records.levels[L.id] = { stars: sc.stars, points: sc.points, cost: Math.round(state.model.cost * 100) / 100 };
      else if (sc.stars > rec.stars) rec.stars = sc.stars;
      saveRecords(); renderLevels();
      el.bannerStars.innerHTML = '★★★'.split('').map(function (s, k) { return k < sc.stars ? s : '<span class="dim">' + s + '</span>'; }).join('');
      el.bannerText.innerHTML = '<b>Ayakta kaldı!</b> ' + fmt(state.model.cost, 1) + ' m³ taş · ' + sc.points + ' puan · hedef ' + fmt(L.par, 1) + ' m³';
      el.btnNext.hidden = state.levelIdx >= AE.LEVELS.length - 1;
    } else {
      el.bannerStars.innerHTML = '';
      el.bannerText.innerHTML = '<b>Ayakta kaldı!</b> Sağlamlık payı ' + Math.round(state.an.quality * 100) + '%.';
      el.btnNext.hidden = true;
    }
    el.banner.classList.add('ok'); el.banner.hidden = false;
    reserveBannerSpace();
  }
  function showFailBanner(msg) {
    el.banner.classList.remove('ok');
    el.bannerStars.innerHTML = '';
    el.bannerText.textContent = msg;
    el.btnNext.hidden = true;
    el.banner.hidden = false;
    reserveBannerSpace();
  }

  // ---------- çöküş ----------
  function poseFromMech(px, py, isTop, mirror, th1, th2, Bp, mech) {
    if (mirror) px = -px;
    var X, Y;
    if (isTop) { var dx = px - mech.B.x, dy = py - mech.B.y, cs = Math.cos(th2), sn = Math.sin(th2); X = Bp.x + dx * cs - dy * sn; Y = Bp.y + dx * sn + dy * cs; }
    else { var r = AE.rot({ x: px, y: py }, mech.C, th1); X = r.x; Y = r.y; }
    var ang = isTop ? th2 : th1;
    return mirror ? { x: -X, y: Y, a: -ang } : { x: X, y: Y, a: ang };
  }
  function ringPoses(co, kin) {
    var m = state.model, mech = co.mech, c = mech.c, n = m.n, th1 = co.dir * co.s, poses = [], i;
    for (i = 1; i <= n; i++) {
      var st = state.stones[i - 1];
      var j = (i > c) ? i : (n + 1 - i);
      poses.push(poseFromMech(st.cx, st.cy, j <= mech.jLo, i <= c, th1, kin.th2, kin.Bp, mech));
    }
    return poses;
  }
  // ayak devrilme açısı: sağ ayak dışa (saat yönü), sol ayak aynada
  function pierAngle(co) { return -co.dir * co.pierK * co.s; }
  function startCollapse() {
    var m = state.model, an = state.an;
    if (!an || !an.failure) return;
    state.phase = 'collapsing'; state.scaffoldK = 0; state.dust = [];
    hideBanner(); hideHint();
    var walk = AE.mechanism(m, an);                       // 'ring' ya da 'pier'
    var mech = walk.type === 'pier' ? AE.pickMechanism(m).mech : walk; // taşlar her iki durumda da halka mekanizmasıyla çöker
    var rd = AE.ringDirection(m, mech);
    var co = {
      t: 0, kind: walk.type, mech: mech, s: 0, sDot: 0, dir: rd.dir, sMax: rd.sMax,
      released: false, bodies: null, poses: null, shake: 1, after: 0,
      msgShown: false, settled: false, impacts: [], impactT: 0
    };
    co.releaseDrop = clamp(0.05 * m.rise + 0.02, 0.04, 0.12);
    if (walk.type === 'pier') { co.toeR = walk.toeR; co.toeL = walk.toeL; co.pierK = 6; }
    state.collapse = co;
    soundRumble(0.8);
    soundCreak();
    syncUI();
  }
  function releaseBodies() {
    var co = state.collapse, m = state.model, gy = -m.pierHeight, bodies = [], c = m.n / 2, i;
    function push(st, pose, vx, vy, w, isWall) { bodies.push({ st: st, x: pose.x, y: pose.y, a: pose.a, vx: vx, vy: vy, w: w, sleep: false, wall: !!isWall }); }
    // kemer taşları: her iki göçme türünde de halka mekanizmasıyla serbest kalır
    var mech = co.mech, kin = co.kin || AE.solveRing(mech, co.dir * co.s);
    var th1 = co.dir * co.s, th2 = kin.th2, Bp = kin.Bp, eps = 0.012;
    var kp = AE.solveRing(mech, co.dir * (co.s + eps)), km = AE.solveRing(mech, co.dir * Math.max(0.0002, co.s - eps));
    var dth2 = (kp && km) ? (kp.th2 - km.th2) / (2 * eps) * co.sDot : 0;
    var w1 = co.dir * co.sDot, w2 = dth2;
    for (i = 1; i <= m.n; i++) {
      var st = state.stones[i - 1], j = (i > c) ? i : (m.n + 1 - i), isTop = j <= mech.jLo, mirror = i <= c;
      var pose = poseFromMech(st.cx, st.cy, isTop, mirror, th1, th2, Bp, mech);
      var vx, vy, w;
      if (isTop) { var bvx = -w1 * (mech.B.y - mech.C.y), bvy = w1 * (mech.B.x - mech.C.x); vx = bvx - w2 * (st.cy - mech.B.y); vy = bvy + w2 * (st.cx - mech.B.x); w = w2; }
      else { vx = -w1 * (st.cy - mech.C.y); vy = w1 * (st.cx - mech.C.x); w = w1; }
      if (mirror) { vx = -vx; w = -w; }
      push(st, pose, vx, vy, w);
    }
    if (co.toeR) { // ayaklar dışa doğru devrilir
      var pr = state.piers.right, plft = state.piers.left;
      var ang = pierAngle(co), om = -co.dir * co.pierK * co.sDot;
      var p1 = AE.rot({ x: pr.cx, y: pr.cy }, co.toeR, ang); push(pr, { x: p1.x, y: p1.y, a: ang }, -om * (pr.cy - co.toeR.y), om * (pr.cx - co.toeR.x), om);
      var p2 = AE.rot({ x: plft.cx, y: plft.cy }, co.toeL, -ang); push(plft, { x: p2.x, y: p2.y, a: -ang }, om * (plft.cy - co.toeL.y), -om * (plft.cx - co.toeL.x), -om);
    }
    // üstündeki duvar/dolgu: tek kütle olarak silinmez, parçaları ağırlığıyla kemerin üstüne iner
    if (fillHeight(m.load) > 0.03) {
      if (!co.wall) co.wall = makeWallStones(m);
      for (i = 0; i < co.wall.length; i++) {
        var ws = co.wall[i];
        push(ws, { x: ws.cx, y: ws.cy, a: 0 }, (Math.random() - 0.5) * 0.18, 0, (Math.random() - 0.5) * 0.35, true);
        bodies[bodies.length - 1].wallIdx = i;
      }
    }
    co.bodies = bodies; co.released = true; co.after = 0; co.poses = null; co.shake = Math.max(co.shake, 0.6);
    spawnDust(bodies, gy);
    soundRumble(0.55);
  }
  function spawnDust(bodies, gy) {
    var i, k;
    for (i = 0; i < bodies.length; i += 1) {
      for (k = 0; k < 2; k++) {
        state.dust.push({ x: bodies[i].x + (Math.random() - 0.5) * 0.5, y: gy + 0.04 + Math.random() * 0.2, vx: (Math.random() - 0.5) * 0.8, vy: 0.12 + Math.random() * 0.5, life: 0.7 + Math.random() * 0.7, max: 1.4, r: 0.05 + Math.random() * 0.12 });
      }
    }
  }
  function addDust(x, y, n, power) {
    for (var k = 0; k < n; k++) state.dust.push({ x: x + (Math.random() - 0.5) * 0.35, y: y + 0.03, vx: (Math.random() - 0.5) * power * 0.7, vy: 0.08 + Math.random() * 0.45 * power, life: 0.5 + Math.random() * 0.6, max: 1.1, r: 0.045 + Math.random() * 0.1 });
  }
  function updateDust(dt) {
    for (var i = state.dust.length - 1; i >= 0; i--) {
      var d = state.dust[i]; d.life -= dt;
      if (d.life <= 0) { state.dust.splice(i, 1); continue; }
      d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= (1 - 0.8 * dt); d.vy *= (1 - 0.5 * dt); d.r += dt * 0.09;
    }
  }
  function stepBodies(dt) {
    var co = state.collapse, gy = -state.model.pierHeight, bodies = co.bodies, i, j, k;
    var g = 9.81, maxImpact = 0;
    for (i = 0; i < bodies.length; i++) {
      var b = bodies[i]; if (b.sleep) continue;
      b.vy -= g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt;
      b.vx *= (1 - 0.12 * dt); b.w *= (1 - 0.25 * dt);
      var cs = Math.cos(b.a), sn = Math.sin(b.a), deepest = 0, hit = null, L = b.st.local;
      for (k = 0; k < L.length; k++) {
        var wx = b.x + L[k][0] * cs - L[k][1] * sn, wy = b.y + L[k][0] * sn + L[k][1] * cs;
        var pen = gy - wy;
        if (pen > 0.0004) {
          var rx = wx - b.x, ry = wy - b.y, vpx = b.vx - b.w * ry, vpy = b.vy + b.w * rx;
          if (vpy < 0) {
            var e = (-vpy > 1.4) ? 0.16 : 0;
            var jn = -(1 + e) * vpy / (1 / b.st.mass + rx * rx / b.st.I);
            b.vy += jn / b.st.mass; b.w += rx * jn / b.st.I;
            var vtx = b.vx - b.w * ry;
            var jt = -vtx / (1 / b.st.mass + ry * ry / b.st.I), jm = 0.55 * jn;
            jt = clamp(jt, -jm, jm);
            b.vx += jt / b.st.mass; b.w += (-ry * jt) / b.st.I;
            if (-vpy > 1.0 && !hit) { hit = { x: wx, y: gy, sp: -vpy }; }
          }
          if (pen > deepest) deepest = pen;
        }
      }
      if (deepest > 0) {
        b.y += deepest * 0.85;
        if (hit) { if (hit.sp > maxImpact) maxImpact = hit.sp; if (hit.sp > 1.6) addDust(hit.x, gy, 2, 0.7); }
        if (Math.abs(b.vy) < 0.28 && Math.abs(b.vx) < 0.2 && Math.abs(b.w) < 0.7) {
          b.vx *= 0.55; b.w *= 0.5; if (b.vy < 0.06) b.vy = 0;
          if (Math.abs(b.vy) < 0.06 && Math.abs(b.vx) < 0.06 && Math.abs(b.w) < 0.22) { b.sleep = true; b.vx = 0; b.vy = 0; b.w = 0; }
        }
      }
    }
    // taş-taş ayrılma (daire yaklaşımı)
    for (i = 0; i < bodies.length; i++) for (j = i + 1; j < bodies.length; j++) {
      var A = bodies[i], B = bodies[j];
      if (A.sleep && B.sleep) continue;
      var dx = B.x - A.x, dy = B.y - A.y, d2 = dx * dx + dy * dy, rr = ((A.st.repR || A.st.radius) + (B.st.repR || B.st.radius)) * 0.74;
      if (d2 < rr * rr && d2 > 1e-9) {
        var d = Math.sqrt(d2), ov = rr - d, nx = dx / d, ny = dy / d, push = ov * 0.3;
        if (!A.sleep) { A.x -= nx * push; A.y -= ny * push * 0.5; }
        if (!B.sleep) { B.x += nx * push; B.y += ny * push * 0.5; }
        var vn = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny;
        if (vn < 0) { var imp = -vn * 0.45; if (!A.sleep) { A.vx -= nx * imp; A.vy -= ny * imp * 0.4; } if (!B.sleep) { B.vx += nx * imp; B.vy += ny * imp * 0.4; } }
      }
    }
    if (maxImpact > 0) co.impacts.push(maxImpact);
  }
  function updateCollapse(dt) {
    var co = state.collapse; if (!co) return;
    co.t += dt; co.shake = Math.max(0, co.shake - dt * 1.4);
    co.impactT -= dt;
    if (!co.released) {
      co.sDot += 0.85 * dt; co.s += co.sDot * dt;
      var kin = AE.solveRing(co.mech, co.dir * co.s);
      if (!kin) { releaseBodies(); return; }
      co.kin = kin; co.poses = ringPoses(co, kin);
      if (kin.drop >= co.releaseDrop || co.s >= co.sMax) releaseBodies();
      if (co.t > 0.22 && !co.cracked) { co.cracked = true; soundCrack(); }
    } else {
      stepBodies(dt); co.after += dt;
      if (co.impacts.length) {
        var mx = 0; for (var i = 0; i < co.impacts.length; i++) mx = Math.max(mx, co.impacts[i]);
        co.impacts.length = 0;
        if (co.impactT <= 0) { soundThud(clamp(mx / 9, 0.12, 0.9)); co.impactT = 0.055; }
      }
      if (!co.msgShown && co.after > 0.42) { co.msgShown = true; showFailBanner(state.an.message); syncUI(); }
      var awake = false; for (var q = 0; q < co.bodies.length; q++) if (!co.bodies[q].sleep) { awake = true; break; }
      if ((!awake || co.after > 5.0) && !co.settled) {
        co.settled = true; state.phase = 'rubble';
        if (!co.msgShown) { co.msgShown = true; showFailBanner(state.an.message); }
        syncUI();
      }
    }
    updateDust(dt);
  }

  // ---------- çizim ----------
  function drawSceneBackdrop() {
    var gy = cam.groundY, i;
    var sky = ctx.createLinearGradient(0, 0, 0, Math.max(gy, 1));
    sky.addColorStop(0, '#08101f'); sky.addColorStop(0.4, '#1a2a46'); sky.addColorStop(0.72, '#4a4a66'); sky.addColorStop(0.9, '#a86a45'); sky.addColorStop(1, '#d08a53');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, Math.max(gy, 0) + 2);
    // ufuktaki kandil sıcaklığı
    var gx = W * 0.5, gr = Math.max(W, H) * 0.6;
    var glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
    glow.addColorStop(0, 'rgba(255,186,110,0.40)'); glow.addColorStop(0.3, 'rgba(236,140,84,0.13)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, Math.max(gy, 0) + 2);
    // yıldızlar
    var rnd = AE.mulberry32(77);
    for (i = 0; i < 70; i++) {
      var x = rnd() * W, y = rnd() * gy * 0.72, r = 0.5 + rnd() * 1.3, ph = rnd() * TAU;
      var tw = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(state.time * (0.8 + rnd() * 1.6) + ph));
      ctx.fillStyle = 'rgba(255,240,214,' + (tw * (1 - y / (gy * 0.85))).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    }
    // uzak silüet: kubbeler, minareler
    var b = AE.mulberry32(7), baseY = gy + 1, hMax = Math.min(Math.max(gy * 0.42, 36), 170), xx = -30;
    ctx.fillStyle = 'rgba(9, 14, 27, 0.86)';
    var guard = 0;
    while (xx < W + 30 && guard++ < 80) {
      var kind = b(), w = 34 + b() * 90;
      if (kind < 0.3) {
        var h = hMax * (0.45 + b() * 0.5), rr = w * 0.5;
        ctx.beginPath(); ctx.moveTo(xx, baseY); ctx.lineTo(xx, baseY - h + rr); ctx.arc(xx + rr, baseY - h + rr, rr, Math.PI, 0); ctx.lineTo(xx + w, baseY); ctx.closePath(); ctx.fill();
        ctx.fillRect(xx + rr - 1.3, baseY - h - 17, 2.6, 20);
        xx += w + 4 + b() * 18;
        if (b() < 0.55) { // yanında minare
          var mh = hMax * (1.0 + b() * 0.5), mw = 6 + b() * 3, mx = xx + 4;
          ctx.fillRect(mx, baseY - mh, mw, mh);
          ctx.beginPath(); ctx.moveTo(mx - 2, baseY - mh); ctx.lineTo(mx + mw / 2, baseY - mh - 20); ctx.lineTo(mx + mw + 2, baseY - mh); ctx.closePath(); ctx.fill();
          ctx.fillRect(mx - 3, baseY - mh * 0.74, mw + 6, 4);
          xx = mx + mw + 16 + b() * 22;
        }
      } else if (kind < 0.44) {
        var mh2 = hMax * (0.95 + b() * 0.55), mw2 = 6 + b() * 4;
        ctx.fillRect(xx, baseY - mh2, mw2, mh2);
        ctx.beginPath(); ctx.moveTo(xx - 2, baseY - mh2); ctx.lineTo(xx + mw2 / 2, baseY - mh2 - 22); ctx.lineTo(xx + mw2 + 2, baseY - mh2); ctx.closePath(); ctx.fill();
        ctx.fillRect(xx - 3, baseY - mh2 * 0.72, mw2 + 6, 4);
        xx += mw2 + 16 + b() * 22;
      } else {
        var hh = hMax * (0.16 + b() * 0.3);
        ctx.fillRect(xx, baseY - hh, w, hh);
        xx += w + 2 + b() * 10;
      }
    }
  }
  function drawGround() {
    var gy = cam.groundY, m = state.model, L = state.mode === 'level' ? AE.LEVELS[state.levelIdx] : null;
    var river = !!(L && L.river);
    if (gy < H) {
      if (river) {
        var wg = ctx.createLinearGradient(0, gy, 0, H);
        wg.addColorStop(0, '#1d4a5c'); wg.addColorStop(0.25, '#133649'); wg.addColorStop(1, '#07161f');
        ctx.fillStyle = wg; ctx.fillRect(0, gy, W, H - gy);
        ctx.strokeStyle = 'rgba(255,214,160,0.16)'; ctx.lineWidth = 1;
        for (var k = 0; k < 9; k++) {
          var yy = gy + 6 + k * 9 + Math.sin(state.time * 0.7 + k) * 1.5;
          if (yy > H) break;
          var a = 0.06 + 0.09 * (0.5 + 0.5 * Math.sin(state.time * 0.5 + k * 1.7));
          ctx.strokeStyle = 'rgba(255,206,150,' + a.toFixed(3) + ')';
          ctx.beginPath();
          for (var x = -10; x <= W + 10; x += 26) { var yv = yy + Math.sin((x * 0.02) + state.time * 0.6 + k) * 1.6; if (x === -10) ctx.moveTo(x, yv); else ctx.lineTo(x, yv); }
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(255,206,150,0.10)'; ctx.fillRect(0, gy - 1, W, 2);
      } else {
        var eg = ctx.createLinearGradient(0, gy, 0, H);
        eg.addColorStop(0, '#4a3a2b'); eg.addColorStop(0.18, '#2f251c'); eg.addColorStop(1, '#15100c');
        ctx.fillStyle = eg; ctx.fillRect(0, gy, W, H - gy);
        ctx.fillStyle = 'rgba(255,210,150,0.16)'; ctx.fillRect(0, gy - 1, W, 2);
        var rnd = AE.mulberry32(19);
        for (var i = 0; i < 46; i++) {
          var px = rnd() * W, py = gy + 8 + rnd() * (H - gy), pr = 1 + rnd() * 2.6;
          ctx.fillStyle = 'rgba(255,220,170,' + (0.03 + rnd() * 0.05).toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.fill();
        }
      }
    }
  }
  function polyPath(pts, close) {
    ctx.beginPath();
    for (var i = 0; i < pts.length; i++) { var p = pts[i]; if (i === 0) ctx.moveTo(sx(p.x), sy(p.y)); else ctx.lineTo(sx(p.x), sy(p.y)); }
    if (close) ctx.closePath();
  }
  function drawFill(alpha) {
    var m = state.model, fh = fillHeight(m.load); if (fh < 0.02 || alpha < 0.02) return;
    var pts = [], i, yMax = -1e9;
    for (i = 0; i < m.joints.length; i++) { var J = m.joints[i]; pts.push({ x: J.ex, y: J.ey }); if (J.ey > yMax) yMax = J.ey; }
    var top = yMax + fh, x0 = pts[0].x, x1 = pts[pts.length - 1].x;
    ctx.save();
    ctx.globalAlpha = alpha * 0.92;
    ctx.beginPath();
    ctx.moveTo(sx(pts[0].x), sy(pts[0].y));
    for (i = 1; i < pts.length - 1; i++) { var mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2; ctx.quadraticCurveTo(sx(pts[i].x), sy(pts[i].y), sx(mx), sy(my)); }
    ctx.lineTo(sx(pts[pts.length - 1].x), sy(pts[pts.length - 1].y));
    ctx.lineTo(sx(x1), sy(top)); ctx.lineTo(sx(x0), sy(top)); ctx.closePath();
    var gr = ctx.createLinearGradient(0, sy(top), 0, sy(yMax));
    gr.addColorStop(0, 'rgba(120,98,74,0.95)'); gr.addColorStop(1, 'rgba(74,58,42,0.95)');
    ctx.fillStyle = gr; ctx.fill();
    ctx.save(); ctx.clip();
    // yatay taş sıraları izlenimi
    ctx.strokeStyle = 'rgba(30,20,10,0.22)'; ctx.lineWidth = 1;
    for (var y = top - 0.16; y > yMax - 0.6; y -= 0.2) { ctx.beginPath(); ctx.moveTo(sx(x0), sy(y)); ctx.lineTo(sx(x1), sy(y)); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = 'rgba(232,180,100,0.35)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(sx(x0), sy(top)); ctx.lineTo(sx(x1), sy(top)); ctx.stroke();
    // yük okları
    if (m.load > 0.5) {
      var nArr = Math.max(3, Math.min(7, Math.round(m.span)));
      var pulse = 0.55 + 0.3 * Math.sin(state.time * 2.4);
      ctx.strokeStyle = 'rgba(255,212,140,' + pulse.toFixed(2) + ')'; ctx.fillStyle = 'rgba(255,212,140,' + pulse.toFixed(2) + ')'; ctx.lineWidth = Math.max(1.6, cam.s * 0.022);
      for (var a = 0; a < nArr; a++) {
        var ax = x0 + (x1 - x0) * (0.12 + 0.76 * a / (nArr - 1));
        var bob = 0.05 + 0.05 * Math.sin(state.time * 2.4 + a * 0.7);
        var y1 = top + 0.5 + bob, y2 = top + 0.1;
        ctx.beginPath(); ctx.moveTo(sx(ax), sy(y1)); ctx.lineTo(sx(ax), sy(y2)); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(sx(ax), sy(y2) + 0.001); ctx.lineTo(sx(ax - 0.055), sy(y2 + 0.12)); ctx.lineTo(sx(ax + 0.055), sy(y2 + 0.12)); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  }
  function drawWoodLine(pts, width, color) {
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.5, width * cam.s); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    polyPath(pts, false); ctx.stroke();
  }
  function drawScaffold(k) {
    if (k <= 0.02) return;
    var m = state.model, hp = m.pierHeight, rib = AE.ribPoints(m.curve, 0.17, 48), i;
    var dyOff = (1 - k) * 0.5;
    ctx.save();
    ctx.globalAlpha = clamp(k * 1.15, 0, 1);
    ctx.translate(0, dyOff * cam.s);
    var wood = '#96683a', woodD = '#5d3d1e', woodL = '#c08a50';
    // dikmeler
    var us = [0.13, 0.31, 0.5, 0.69, 0.87], pw = 0.085;
    for (i = 0; i < us.length; i++) {
      var idx = Math.round(us[i] * (rib.length - 1)), P = rib[idx];
      var xL = sx(P.x - pw / 2), xR = sx(P.x + pw / 2), yT = sy(P.y - 0.02), yB = sy(-hp);
      var gr = ctx.createLinearGradient(xL, 0, xR, 0);
      gr.addColorStop(0, woodL); gr.addColorStop(0.45, wood); gr.addColorStop(1, woodD);
      ctx.fillStyle = gr; ctx.fillRect(xL, yT, xR - xL, yB - yT);
      // kama (üstte tahta kama)
      ctx.beginPath(); ctx.moveTo(xL - 2, yT); ctx.lineTo(xR + 2, yT); ctx.lineTo(xR + 2, yT + 5); ctx.lineTo(xL - 2, yT - 2); ctx.closePath(); ctx.fillStyle = woodL; ctx.fill();
    }
    // yan çaprazlar
    ctx.strokeStyle = woodD; ctx.lineCap = 'round';
    var pairs = [[0, 1], [1, 2], [2, 3], [3, 4]];
    ctx.lineWidth = Math.max(1.4, 0.055 * cam.s);
    for (i = 0; i < pairs.length; i += 2) {
      var A = rib[Math.round(us[pairs[i][0]] * (rib.length - 1))], B = rib[Math.round(us[pairs[i][1]] * (rib.length - 1))];
      ctx.beginPath(); ctx.moveTo(sx(A.x), sy(-hp * 0.45)); ctx.lineTo(sx(B.x), sy(B.y - 0.08)); ctx.stroke();
      var A2 = rib[Math.round(us[pairs[i][1]] * (rib.length - 1))], B2 = rib[Math.round(us[pairs[i + 1][1]] * (rib.length - 1))];
      ctx.beginPath(); ctx.moveTo(sx(A2.x), sy(-hp * 0.45)); ctx.lineTo(sx(B2.x), sy(B2.y - 0.08)); ctx.stroke();
    }
    // bağ kirişi
    var yTie = -hp * 0.5;
    ctx.fillStyle = wood; ctx.fillRect(sx(rib[Math.round(us[0] * (rib.length - 1))].x) - 6, sy(yTie), sx(rib[Math.round(us[4] * (rib.length - 1))].x) - sx(rib[Math.round(us[0] * (rib.length - 1))].x) + 12, Math.max(2, 0.06 * cam.s));
    // kavis (kemer kalıbı)
    drawWoodLine(rib, 0.11, wood);
    drawWoodLine(rib.map(function (p) { return { x: p.x, y: p.y + 0.015 }; }), 0.03, woodL);
    ctx.restore();
  }
  function drawStone(st, pose) {
    var g = ctx, L = st.local, i;
    g.save();
    g.translate(cam.ox + pose.x * cam.s, cam.oy - pose.y * cam.s);
    g.rotate(-pose.a);
    g.scale(cam.s, -cam.s);
    g.beginPath();
    g.moveTo(L[0][0], L[0][1]);
    for (i = 1; i < L.length; i++) g.lineTo(L[i][0], L[i][1]);
    g.closePath();
    var gr = g.createLinearGradient(st.bb.x0, st.bb.y1, st.bb.x1, st.bb.y0);
    gr.addColorStop(0, st.hi); gr.addColorStop(0.5, st.base); gr.addColorStop(1, st.lo);
    g.fillStyle = gr; g.fill();
    // doku
    if (stonePattern) {
      g.save(); g.clip();
      g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.62;
      g.fillStyle = stonePattern; g.fillRect(st.bb.x0 - 0.02, st.bb.y0 - 0.02, st.bb.x1 - st.bb.x0 + 0.04, st.bb.y1 - st.bb.y0 + 0.04);
      g.restore();
    }
    // çatlaklar
    if (st.cracks.length) {
      g.strokeStyle = 'rgba(58,44,28,0.32)'; g.lineWidth = Math.max(0.004, 1 / cam.s); g.lineJoin = 'round';
      for (i = 0; i < st.cracks.length; i++) {
        var c = st.cracks[i];
        g.beginPath(); g.moveTo(c[0][0], c[0][1]); for (var k = 1; k < c.length; k++) g.lineTo(c[k][0], c[k][1]); g.stroke();
      }
    }
    // taş sıraları (ayaklarda)
    if (st.courses.length) {
      g.strokeStyle = 'rgba(34,24,12,0.42)'; g.lineWidth = Math.max(0.006, 1.3 / cam.s);
      for (i = 0; i < st.courses.length; i++) { g.beginPath(); g.moveTo(st.bb.x0, st.courses[i]); g.lineTo(st.bb.x1, st.courses[i]); g.stroke(); }
      g.strokeStyle = 'rgba(255,244,220,0.14)'; g.lineWidth = Math.max(0.004, 1 / cam.s);
      for (i = 0; i < st.courses.length; i++) { g.beginPath(); g.moveTo(st.bb.x0, st.courses[i] + 0.012); g.lineTo(st.bb.x1, st.courses[i] + 0.012); g.stroke(); }
    }
    // iç eğim: üst-sol aydınlık, alt-sağ gölge
    g.save();
    g.beginPath(); g.moveTo(L[0][0], L[0][1]); for (i = 1; i < L.length; i++) g.lineTo(L[i][0], L[i][1]); g.closePath(); g.clip();
    var e = Math.max(0.012, 2.2 / cam.s);
    g.lineWidth = e * 1.9; g.lineJoin = 'round';
    g.save(); g.translate(e * 0.55, -e * 0.55); g.strokeStyle = 'rgba(255,246,226,0.34)'; g.stroke(); g.restore();
    g.save(); g.translate(-e * 0.55, e * 0.55); g.strokeStyle = 'rgba(28,18,8,0.30)'; g.stroke(); g.restore();
    g.restore();
    // dış çizgi
    g.beginPath(); g.moveTo(L[0][0], L[0][1]); for (i = 1; i < L.length; i++) g.lineTo(L[i][0], L[i][1]); g.closePath();
    g.strokeStyle = 'rgba(16,11,6,0.7)'; g.lineWidth = Math.max(0.006, 1.5 / cam.s); g.lineJoin = 'round'; g.stroke();
    g.restore();
  }
  function drawStones() {
    var co = state.collapse, m = state.model, i;
    if (co && co.released && co.bodies) {
      for (i = 0; i < co.bodies.length; i++) drawStone(co.bodies[i].st, co.bodies[i]);
      if (!co.toeR) { drawStone(state.piers.left, { x: state.piers.left.cx, y: state.piers.left.cy, a: 0 }); drawStone(state.piers.right, { x: state.piers.right.cx, y: state.piers.right.cy, a: 0 }); }
    } else if (co && !co.released && co.poses) {
      for (i = 0; i < m.n; i++) drawStone(state.stones[i], co.poses[i]);
      if (!co.toeR) {
        drawStone(state.piers.left, { x: state.piers.left.cx, y: state.piers.left.cy, a: 0 });
        drawStone(state.piers.right, { x: state.piers.right.cx, y: state.piers.right.cy, a: 0 });
      } else {
        var angP = pierAngle(co);
        var pr = AE.rot({ x: state.piers.right.cx, y: state.piers.right.cy }, co.toeR, angP);
        var pl = AE.rot({ x: state.piers.left.cx, y: state.piers.left.cy }, co.toeL, -angP);
        drawStone(state.piers.right, { x: pr.x, y: pr.y, a: angP });
        drawStone(state.piers.left, { x: pl.x, y: pl.y, a: -angP });
      }
    } else {
      for (i = 0; i < m.n; i++) { var st = state.stones[i]; drawStone(st, { x: st.cx, y: st.cy, a: 0 }); }
      drawStone(state.piers.left, { x: state.piers.left.cx, y: state.piers.left.cy, a: 0 });
      drawStone(state.piers.right, { x: state.piers.right.cx, y: state.piers.right.cy, a: 0 });
    }
  }
  function drawThrust() {
    var an = state.an, m = state.model; if (!an) return;
    var q = an.stable ? an.quality : -1, col = qualityColor(q), i;
    var pts = an.thrustLine.map(function (p) { return { x: sx(p.x), y: sy(p.y) }; });
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.globalAlpha = 0.2; ctx.strokeStyle = col; ctx.lineWidth = 15;
    ctx.beginPath(); pts.forEach(function (p, k) { k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }); ctx.stroke();
    ctx.globalAlpha = 0.95; ctx.lineWidth = 3.6;
    ctx.beginPath(); pts.forEach(function (p, k) { k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }); ctx.stroke();
    ctx.globalAlpha = 0.55; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); pts.forEach(function (p, k) { k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }); ctx.stroke();
    ctx.restore();

    // akış: tepeden iki ayağa doğru akan ışık noktaları (yükün yolu)
    var c = m.n / 2, NP = 9, speed = 0.42;
    function flow(a, b) { // a: tepe indeksi, b: uç indeks (a'dan b'ye)
      var seg = [], total = 0, prev = pts[a];
      for (var k = a; k !== b + (b > a ? 1 : -1); k += (b > a ? 1 : -1)) {
        var cur = pts[k], d = Math.hypot(cur.x - prev.x, cur.y - prev.y), ds = d;
        seg.push({ p0: prev, p1: cur, d0: total, d: ds }); total += ds; prev = cur;
      }
      if (total < 1) return;
      for (var n = 0; n < NP; n++) {
        var u = ((state.time * speed + n / NP) % 1 + 1) % 1, dist = u * total, s, j;
        for (j = 0; j < seg.length; j++) if (dist <= seg[j].d0 + seg[j].d) { s = seg[j]; break; }
        if (!s) continue;
        var t = s.d > 0 ? (dist - s.d0) / s.d : 0, x = s.p0.x + (s.p1.x - s.p0.x) * t, y = s.p0.y + (s.p1.y - s.p0.y) * t;
        var al = Math.sin(Math.PI * Math.min(1, Math.max(0, u))) * 0.95;
        var rr = 2.6 + 1.6 * Math.sin(Math.PI * u);
        ctx.beginPath(); ctx.fillStyle = 'rgba(255,255,255,' + (al * 0.18).toFixed(3) + ')'; ctx.arc(x, y, rr * 3.2, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.fillStyle = col; ctx.globalAlpha = al; ctx.arc(x, y, rr, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.fillStyle = 'rgba(255,255,255,' + (al * 0.8).toFixed(3) + ')'; ctx.arc(x, y, rr * 0.45, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    flow(c, m.n); flow(c, 0);

    // derz işaretleri
    var pulse = 0.5 + 0.5 * Math.sin(state.time * 6);
    for (i = 0; i < an.joints.length; i++) {
      var J = an.joints[i], x = sx(J.x), y = sy(J.y), inside = J.s >= -1e-6 && J.s <= 1 + 1e-6;
      ctx.beginPath(); ctx.fillStyle = inside ? 'rgba(255,248,232,0.92)' : 'rgba(255,110,90,0.95)';
      ctx.arc(x, y, inside ? 3.2 : 4.2, 0, TAU); ctx.fill();
      if (!inside) {
        ctx.beginPath(); ctx.strokeStyle = 'rgba(255,90,70,' + (0.45 + 0.45 * pulse).toFixed(3) + ')'; ctx.lineWidth = 2.2;
        ctx.arc(x, y, 7 + 3.5 * pulse, 0, TAU); ctx.stroke();
      }
    }
  }
  function drawDust() {
    for (var i = 0; i < state.dust.length; i++) {
      var d = state.dust[i], a = clamp(d.life / d.max, 0, 1) * 0.26, r = d.r * cam.s;
      ctx.beginPath(); ctx.fillStyle = 'rgba(214,190,156,' + a.toFixed(3) + ')';
      ctx.arc(sx(d.x), sy(d.y), Math.max(1, r), 0, TAU); ctx.fill();
    }
  }

  // duvar parçasına bağlı yük okları: parçasıyla birlikte düşer, devrilir
  function wallPoseScreen(b, lx, ly) {
    var cs = Math.cos(b.a), sn = Math.sin(b.a);
    return { x: sx(b.x + lx * cs - ly * sn), y: sy(b.y + lx * sn + ly * cs) };
  }
  function drawWallArrows(co) {
    var ws = [], i;
    for (i = 0; i < co.bodies.length; i++) if (co.bodies[i].wall) ws.push(co.bodies[i]);
    if (!ws.length) return;
    var pulse = 0.55 + 0.3 * Math.sin(state.time * 2.4);
    // duvar ayaktayken kaç ok çiziliyorsa o kadar ok, aynı aralıklarla parçalara bağlanır
    var nArr = Math.max(3, Math.min(7, Math.round(state.model.span)));
    for (var a = 0; a < nArr; a++) {
      var b = ws[clamp(Math.floor((0.12 + 0.76 * a / (nArr - 1)) * ws.length), 0, ws.length - 1)];
      if (b.sleep) continue;
      var al = pulse * clamp(1.5 - co.after * 0.55, 0, 1);
      if (al < 0.03) continue;
      var ty = b.st.bb.y1 + 0.06;
      ctx.strokeStyle = 'rgba(255,212,140,' + al.toFixed(2) + ')'; ctx.fillStyle = 'rgba(255,212,140,' + al.toFixed(2) + ')';
      ctx.lineWidth = Math.max(1.6, cam.s * 0.022);
      var p1 = wallPoseScreen(b, 0, ty + 0.42), p2 = wallPoseScreen(b, 0, ty + 0.02);
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
      var tip = wallPoseScreen(b, 0, ty), h1 = wallPoseScreen(b, -0.055, ty + 0.13), h2 = wallPoseScreen(b, 0.055, ty + 0.13);
      ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(h1.x, h1.y); ctx.lineTo(h2.x, h2.y); ctx.closePath(); ctx.fill();
    }
  }
  function render() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var sh = state.collapse ? state.collapse.shake : 0;
    ctx.save();
    if (sh > 0.01) ctx.translate((Math.random() - 0.5) * sh * 8, (Math.random() - 0.5) * sh * 8);
    drawSceneBackdrop();
    if (!state.model) { ctx.restore(); return; }
    drawGround();
    if (state.phase === 'design' && state.scaffoldK > 0.02) drawScaffold(state.scaffoldK);
    drawFill((state.collapse && state.collapse.released) ? 0 : 1);
    drawStones();
    if (state.collapse && state.collapse.released) drawWallArrows(state.collapse);
    if (state.phase === 'design' || state.phase === 'standing') drawThrust();
    drawDust();
    ctx.restore();
  }

  // ---------- olaylar ----------
  function onDesignChange(fromInput) {
    if (state.phase === 'collapsing' || state.phase === 'rubble') resetPhase();
    compute();
    rememberDesign();
    if (!state.hintGone) hideHint();
    if (state.phase === 'standing' && !state.an.stable) { startCollapse(); }
    else if (state.phase === 'standing') { /* canlı: ayakta kalmaya devam */ hideBanner(); }
    if (!fromInput) syncUI();
  }
  function pull() {
    if (state.phase === 'design') {
      hideHint();
      if (state.an.stable) {
        state.phase = 'standing'; state.pullT = 0.0001;
        soundCreak();
        showStandBanner();
        syncUI();
      } else {
        startCollapse();
      }
    } else if (state.phase === 'standing' || state.phase === 'rubble') {
      resetPhase(); compute();
    } else if (state.phase === 'collapsing') {
      /* çöküş sürerken basılırsa bekle */
    }
  }
  function onShape(shape) {
    var d = state.design, span = d.span;
    d.rise = +(span * AE.SHAPE_RISE[shape]).toFixed(2);
    onDesignChange();
  }
  function onSlider(key, input) {
    var v = parseFloat(input.value);
    if (key === 'rise') state.design.rise = v;
    else if (key === 'thickness') state.design.thickness = v;
    else if (key === 'pierWidth') state.design.pierWidth = v;
    else if (key === 'load') { if (state.mode === 'level') return; state.design.load = v; }
    onDesignChange();
  }
  function openSide() { el.side.classList.add('open'); el.backdrop.classList.add('show'); el.btnLevels.setAttribute('aria-expanded', 'true'); }
  function closeSide() { el.side.classList.remove('open'); el.backdrop.classList.remove('show'); el.btnLevels.setAttribute('aria-expanded', 'false'); }

  el.sRise.addEventListener('input', function () { onSlider('rise', el.sRise); });
  el.sThick.addEventListener('input', function () { onSlider('thickness', el.sThick); });
  el.sPier.addEventListener('input', function () { onSlider('pierWidth', el.sPier); });
  el.sLoad.addEventListener('input', function () { onSlider('load', el.sLoad); });
  Array.prototype.forEach.call(el.shapeChips.children, function (b) { b.addEventListener('click', function () { onShape(b.dataset.shape); }); });
  el.btnPull.addEventListener('click', pull);
  el.btnRebuild.addEventListener('click', function () { resetPhase(); compute(); });
  el.btnNext.addEventListener('click', function () { if (state.levelIdx < AE.LEVELS.length - 1) setLevel(state.levelIdx + 1); });
  el.btnFree.addEventListener('click', function () { setFree(); closeSide(); });
  el.btnLevels.addEventListener('click', function () { el.side.classList.contains('open') ? closeSide() : openSide(); });
  el.btnSideClose.addEventListener('click', closeSide);
  el.backdrop.addEventListener('click', closeSide);
  el.btnSound.addEventListener('click', function () {
    state.soundOn = !state.soundOn;
    el.btnSound.setAttribute('aria-pressed', String(state.soundOn));
    saveRecords();
    if (state.soundOn) soundCreak();
  });
  window.addEventListener('keydown', function (e) {
    if (e.target && /input|textarea/i.test(e.target.tagName)) return;
    if (e.code === 'Space' || e.code === 'Enter') { if (e.target && e.target.tagName === 'BUTTON') return; e.preventDefault(); pull(); }
    if (e.code === 'Escape') closeSide();
  });
  window.addEventListener('resize', resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(wrap);

  // ---------- döngü ----------
  var last = 0;
  function frame(ts) {
    var dt = Math.min(0.033, Math.max(0.001, (ts - last) / 1000 || 0.016)); last = ts;
    state.time += dt;
    // kamera hedefe yumuşakça kayar (sonuç kartı açılınca sahne yer açar)
    var kc = 1 - Math.exp(-dt * 9);
    cam.s += (camT.s - cam.s) * kc; cam.ox += (camT.ox - cam.ox) * kc; cam.oy += (camT.oy - cam.oy) * kc; cam.groundY = cam.oy + state.model.pierHeight * cam.s;
    if (state.phase === 'collapsing') updateCollapse(dt);
    else if (state.phase === 'rubble') { if (state.collapse) { state.collapse.shake = Math.max(0, state.collapse.shake - dt * 1.4); stepBodies(dt); if (state.collapse.impacts.length) { var mx = 0; for (var i = 0; i < state.collapse.impacts.length; i++) mx = Math.max(mx, state.collapse.impacts[i]); state.collapse.impacts.length = 0; state.collapse.impactT -= dt; if (state.collapse.impactT <= 0) { soundThud(clamp(mx / 9, 0.08, 0.8)); state.collapse.impactT = 0.06; } } } updateDust(dt); }
    else if (state.phase === 'standing' && state.pullT > 0) { state.pullT = Math.min(1, state.pullT + dt / 0.5); }
    if (state.phase === 'design') state.scaffoldK = 1;
    else if (state.phase === 'standing') state.scaffoldK = 1 - easeOut(clamp(state.pullT, 0, 1));
    render();
    requestAnimationFrame(frame);
  }
  function easeOut(t) { return 1 - (1 - t) * (1 - t); }

  // ---------- başlat ----------
  function init() {
    loadRecords();
    el.btnSound.setAttribute('aria-pressed', String(state.soundOn));
    makeStonePattern();
    renderLevels();
    setLevel(0);
    resize();
    requestAnimationFrame(function (ts) { last = ts; requestAnimationFrame(frame); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  // test / hata ayıklama için dışa aç
  window.__sinan = { state: state, pull: pull, setLevel: setLevel, setFree: setFree, onShape: onShape, AE: AE };
})();
