/* ============================================================
   Kor — hero kor sahnesi
   Tek kare fotoğraf, iki hâl: soğumuş kömür ve canlı kor.
   İmleç maskeye boyar; maske kendiliğinden soğur (yarı ömür 1.5 s).
   Dokunmatik ekranda kütük tümüyle yanar.
   ============================================================ */
(() => {
  'use strict';

  const canvas    = document.getElementById('gl');
  const hero      = document.querySelector('.hero');
  const body      = document.body;
  const preloader = document.getElementById('preloader');
  const preNum    = document.getElementById('preNum');
  const preBar    = document.getElementById('preBar');
  const preState  = document.getElementById('preState');
  const hint      = document.getElementById('hint');
  const pauseBtn  = document.getElementById('pauseBtn');
  const topbar    = document.getElementById('topbar');
  const menuBtn   = document.getElementById('menuBtn');
  const drawer    = document.getElementById('drawer');

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = window.matchMedia('(hover: none), (pointer: coarse)').matches;

  const IMG_SRC = 'assets/img/kutuk.jpg';
  const IMG_AR = 1024 / 684;

  /* ── shader ────────────────────────────────────────────── */
  const VERT = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const FRAG = `
    precision highp float;

    uniform vec2      uRes;
    uniform float     uTime;
    uniform float     uZoom;
    uniform float     uCells;
    uniform float     uForce;
    uniform float     uImgAR;
    uniform sampler2D uImg;
    uniform sampler2D uMask;

    varying vec2 vUv;

    float h21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float vn(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 w = f * f * (3.0 - 2.0 * f);
      float a = h21(i);
      float b = h21(i + vec2(1.0, 0.0));
      float c = h21(i + vec2(0.0, 1.0));
      float d = h21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, w.x), mix(c, d, w.x), w.y);
    }

    /* yukarı süzülen kıvılcımlar */
    float embers(vec2 p, float t) {
      float acc = 0.0;
      for (int i = 0; i < 3; i++) {
        float fi = float(i);
        float sc = 100.0 + fi * 78.0;
        vec2 g = p * sc;
        g.y += t * (20.0 + fi * 15.0);
        g.x += sin(g.y * 0.5 + t * 1.1 + fi * 2.1) * 0.55;
        vec2 id = floor(g);
        vec2 f = fract(g) - 0.5;
        float r1 = h21(id + fi * 31.7);
        float r2 = h21(id + 11.3);
        float r3 = h21(id + 5.9);
        vec2 off = (vec2(r2, r3) - 0.5) * 0.8;
        float d = length(f - off);
        float spark = smoothstep(0.055, 0.0, d);
        float tw = 0.50 + 0.50 * sin(t * 3.1 + r2 * 24.0);
        acc += spark * tw * step(0.71, r1) * (0.55 + 0.65 * r3);
      }
      return acc;
    }

    void main() {
      vec2 uv = vUv;
      float ar = uRes.x / uRes.y;

      /* ön yükleme: içeri yakınlaşma + piksel ızgarası */
      vec2 p = (uv - 0.5) * vec2(ar, 1.0) / uZoom;
      vec2 pq = floor(p * uCells + 0.5) / uCells;
      vec2 uvq = pq / vec2(ar, 1.0) + 0.5;

      /* fotoğrafı ekrana sığdır (cover) */
      vec2 k = vec2(min(1.0, ar / uImgAR), min(1.0, uImgAR / ar)) / 1.10;
      vec2 iuv = (uvq - 0.5) * k + 0.5 + vec2(0.0, -0.04);
      iuv.y = 1.0 - iuv.y;
      iuv = clamp(iuv, vec2(0.0015), vec2(0.9985));

      /* imlecin boyadığı maske */
      float m = texture2D(uMask, vec2(uv.x, 1.0 - uv.y)).a;
      m = smoothstep(0.0, 0.78, m);
      m = max(m, uForce);

      /* sönmüş ocakta kalan kor: her zaman bir miktar ısı */
      float base = 0.04 + 0.10 * smoothstep(0.45, 0.95, vn(iuv * 6.0 + 3.0));
      m = max(m, base);

      /* korun üstünde ısı titremesi */
      vec2 sh = vec2(
        vn(iuv * 16.0 + vec2(0.0, uTime * 0.45)),
        vn(iuv * 16.0 - vec2(uTime * 0.32, 1.0))
      ) - 0.5;
      vec3 srcH = texture2D(uImg, iuv + sh * 0.012 * m).rgb;

      /* hafif yumuşatma: kaynak fotoğrafın JPEG bloklarını dağıtır */
      vec2 tx = vec2(1.5 / 1024.0, 1.5 / 684.0);
      vec3 srcC = (
        texture2D(uImg, iuv + vec2(tx.x, 0.0)).rgb +
        texture2D(uImg, iuv - vec2(tx.x, 0.0)).rgb +
        texture2D(uImg, iuv + vec2(0.0, tx.y)).rgb +
        texture2D(uImg, iuv - vec2(0.0, tx.y)).rgb
      ) * 0.25;

      float lumH = dot(srcH, vec3(0.299, 0.587, 0.114));
      float lumC = dot(srcC, vec3(0.299, 0.587, 0.114));

      /* soğuk hâl: ışığı çekilmiş kömür, dibinde kızıl kalıntı */
      vec3 cold = vec3(lumC) * vec3(0.32, 0.20, 0.17) * 0.86;
      cold += srcC * vec3(0.05, 0.025, 0.018);
      cold += vec3(0.46, 0.12, 0.02) * pow(lumC, 2.8) * 0.85;
      cold = pow(cold, vec3(1.10));
      cold *= 0.90 + 0.20 * vn(iuv * 420.0);

      /* sıcak hâl: kor */
      float flick = 0.92 + 0.08 * sin(uTime * 2.6 + iuv.x * 26.0) * sin(uTime * 1.13 + iuv.y * 19.0);
      vec3 hot = pow(srcH, vec3(1.02)) * 1.34 * flick;
      hot = mix(hot, vec3(dot(hot, vec3(0.299, 0.587, 0.114))), -0.12);
      hot = hot / (1.0 + hot * 0.18);
      hot += vec3(0.12, 0.03, 0.0) * pow(lumH, 3.0);

      vec3 col = mix(cold, hot, m);

      /* kenarları sayfanın kömürüne karıştır */
      vec2 e = abs(uv - 0.5) * 2.0;
      float edge = smoothstep(0.55, 1.05, max(e.x * 0.92, e.y));
      col = mix(col, vec3(0.047, 0.027, 0.031), edge * 0.94);

      /* ateşin çevreye yaydığı ışık */
      vec2 gc = (uv - vec2(0.46, 0.52)) * vec2(1.25, 1.55);
      col += vec3(0.30, 0.09, 0.02) * exp(-length(gc) * 2.4) * (0.10 + 0.55 * m);

      /* kıvılcımlar */
      float em = embers(p, uTime);
      col += vec3(1.0, 0.42, 0.10) * em * (0.10 + 0.90 * m) * 0.9;

      /* film eğrisi + tane */
      col *= 1.02;
      col = col / (1.0 + col * 0.16);
      col += (h21(pq * vec2(1300.0, 1310.0) + floor(uTime * 24.0)) - 0.5) * 0.018;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `;

  /* ── GL kurulumu ───────────────────────────────────────── */
  let gl = null;
  let u = {};
  let maskTex = null;
  let imgTex = null;
  let glReady = false;
  let imgReady = false;
  let maxCells = 420;

  const maskCanvas = document.createElement('canvas');
  const mctx = maskCanvas.getContext('2d');

  function initGL() {
    gl = canvas.getContext('webgl', {
      alpha: false, antialias: false, depth: false, stencil: false,
      premultipliedAlpha: false, powerPreference: 'high-performance'
    }) || canvas.getContext('experimental-webgl');
    if (!gl) return false;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error('[kor] shader derlenemedi:\n' + gl.getShaderInfoLog(sh));
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return false;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('[kor] program bağlanamadı:\n' + gl.getProgramInfoLog(prog));
      return false;
    }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    ['uRes', 'uTime', 'uZoom', 'uCells', 'uForce', 'uImgAR', 'uImg', 'uMask'].forEach((n) => {
      u[n] = gl.getUniformLocation(prog, n);
    });

    /* maske dokusu */
    maskTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, maskTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.uniform1i(u.uMask, 0);
    gl.uniform1f(u.uImgAR, IMG_AR);

    /* geçici 1x1 siyah görsel doku (fotoğraf gelene kadar) */
    imgTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, imgTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([6, 4, 5]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(u.uImg, 1);

    return true;
  }

  function loadImage() {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (!glReady) return;
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, imgTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      imgReady = true;
    };
    img.onerror = () => {
      console.warn('[kor] fotoğraf yüklenemedi:', IMG_SRC);
      body.classList.add('no-webgl');
      imgReady = true;
    };
    img.src = IMG_SRC;
  }

  /* ── maske ─────────────────────────────────────────────── */
  function resizeMask(w, h) {
    maskCanvas.width = Math.max(2, Math.round(Math.min(w, 1400) * 0.38));
    maskCanvas.height = Math.max(2, Math.round(maskCanvas.width * h / Math.max(w, 1)));
    mctx.clearRect(0, 0, maskCanvas.width, maskCanvas.height);
  }

  function paintAt(x, y, rect, strength) {
    if (!mctx || maskCanvas.width < 2) return;
    const sx = maskCanvas.width / rect.width;
    const sy = maskCanvas.height / rect.height;
    const r = Math.max(26, rect.height * 0.17) * sx;
    const px = x * sx;
    const py = y * sy;
    const s = strength == null ? 1 : strength;

    const g = mctx.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(255,255,255,' + (0.16 * s) + ')');
    g.addColorStop(0.35, 'rgba(255,255,255,' + (0.10 * s) + ')');
    g.addColorStop(0.70, 'rgba(255,255,255,' + (0.035 * s) + ')');
    g.addColorStop(1, 'rgba(255,255,255,0)');

    mctx.globalCompositeOperation = 'source-over';
    mctx.fillStyle = g;
    mctx.beginPath();
    mctx.arc(px, py, r, 0, Math.PI * 2);
    mctx.fill();
  }

  function fadeMask(dt) {
    if (!mctx || maskCanvas.width < 2) return;
    const k = 1 - Math.pow(0.5, dt / 1.5);
    mctx.globalCompositeOperation = 'destination-out';
    mctx.fillStyle = 'rgba(0,0,0,' + k.toFixed(4) + ')';
    mctx.fillRect(0, 0, maskCanvas.width, maskCanvas.height);
    mctx.globalCompositeOperation = 'source-over';
  }

  function uploadMask() {
    if (!glReady) return;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, maskTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, maskCanvas);
  }

  /* ── durum ─────────────────────────────────────────────── */
  const state = {
    time: 0,
    paused: false,
    cells: 14,
    zoom: 2.35,
    force: coarse ? 1 : 0
  };

  function resize() {
    const w = hero.clientWidth || window.innerWidth;
    const h = hero.clientHeight || window.innerHeight;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const maxPix = 2.0e6;
    let scale = dpr;
    if (w * h * scale * scale > maxPix) scale = Math.sqrt(maxPix / (w * h));

    const cw = Math.max(2, Math.round(w * scale));
    const ch = Math.max(2, Math.round(h * scale));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    maxCells = Math.max(220, ch / 2.0);
    if (glReady) {
      gl.viewport(0, 0, cw, ch);
      gl.uniform2f(u.uRes, cw, ch);
    }
    resizeMask(w, h);
  }

  /* ── çizim döngüsü ─────────────────────────────────────── */
  let prev = 0;
  function frame(now) {
    if (!prev) prev = now;
    let dt = (now - prev) / 1000;
    prev = now;
    dt = Math.min(dt, 0.05);

    if (!state.paused) state.time += dt;

    if (!coarse) fadeMask(dt);
    uploadMask();

    gl.uniform1f(u.uTime, state.time);
    gl.uniform1f(u.uZoom, state.zoom);
    gl.uniform1f(u.uCells, state.cells);
    gl.uniform1f(u.uForce, state.force);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    requestAnimationFrame(frame);
  }

  /* ── ön yükleme: 000 → 100 ─────────────────────────────── */
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  let started = false;
  function finishPreloader() {
    if (started) return;
    started = true;
    state.cells = maxCells;
    state.zoom = 1;
    body.classList.remove('is-loading');
    preloader.classList.add('is-done');
    setTimeout(() => { preloader.style.display = 'none'; }, 900);
    setTimeout(() => {
      if (!coarse) hint.classList.add('is-on');
      autoStroke();
    }, 700);
    setTimeout(() => hint.classList.add('is-off'), 9000);
  }

  function runPreloader() {
    const DUR = reduce ? 550 : 2500;
    let t0 = 0;

    function tick(now) {
      if (!t0) t0 = now;
      let e = Math.min(1, (now - t0) / DUR);
      /* fotoğraf gelmeden 1'e ulaşmayalım */
      if (!imgReady) e = Math.min(e, 0.93);
      const ez = easeInOutCubic(e);

      preNum.textContent = String(Math.round(ez * 100)).padStart(3, '0');
      preBar.style.width = (ez * 100).toFixed(1) + '%';
      if (preState) {
        preState.textContent = e < 0.45 ? 'kor tutuşuyor' : e < 0.85 ? 'odun kızdı' : 'ocak hazır';
      }

      state.cells = 12 + (maxCells - 12) * Math.pow(e, 2.2);
      state.zoom = 1 + 1.35 * (1 - easeOutCubic(e));

      if (e < 1) requestAnimationFrame(tick);
      else finishPreloader();
    }
    requestAnimationFrame(tick);
  }

  /* ── ilk nefes: ateşin üstünde bir kor çizgisi ─────────── */
  function autoStroke() {
    if (reduce || coarse || !maskCanvas.width) return;
    const rect = canvas.getBoundingClientRect();
    const steps = 26;
    const dur = 1400;
    const t0 = performance.now();
    let step = 0;

    function next(now) {
      const p = Math.min(1, (now - t0) / dur);
      const target = Math.round(easeOutCubic(p) * steps);
      while (step <= target) {
        const k = step / steps;
        paintAt(
          -0.10 * rect.width + k * 1.20 * rect.width,
          rect.height * (0.52 + Math.sin(k * Math.PI) * 0.05),
          rect,
          0.55
        );
        step++;
      }
      if (p < 1) requestAnimationFrame(next);
    }
    requestAnimationFrame(next);
  }

  /* ── imleç: fırça ──────────────────────────────────────── */
  let lastPt = null;
  let hintDone = false;

  hero.addEventListener('pointermove', (ev) => {
    if (coarse || ev.pointerType === 'touch') return;
    const rect = canvas.getBoundingClientRect();
    const x = ev.clientX - rect.left;
    const y = ev.clientY - rect.top;
    if (x < -60 || y < -60 || x > rect.width + 60 || y > rect.height + 60) {
      lastPt = null;
      return;
    }

    if (lastPt) {
      const dx = x - lastPt.x;
      const dy = y - lastPt.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 4) {
        const stepLen = Math.max(9, rect.height * 0.035);
        const n = Math.min(14, Math.max(1, Math.floor(dist / stepLen)));
        for (let i = 1; i <= n; i++) {
          paintAt(lastPt.x + (dx * i) / n, lastPt.y + (dy * i) / n, rect, 1);
        }
      }
    }
    paintAt(x, y, rect, 1);
    lastPt = { x, y };

    if (!hintDone) {
      hintDone = true;
      hint.classList.remove('is-on');
      hint.classList.add('is-off');
    }
  }, { passive: true });

  hero.addEventListener('pointerleave', () => { lastPt = null; }, { passive: true });
  hero.addEventListener('pointercancel', () => { lastPt = null; }, { passive: true });

  /* ── duraklat ──────────────────────────────────────────── */
  if (pauseBtn) {
    pauseBtn.addEventListener('click', () => {
      state.paused = !state.paused;
      pauseBtn.textContent = state.paused ? 'devam' : 'duraklat';
      pauseBtn.setAttribute('aria-pressed', String(state.paused));
    });
  }

  /* ── üst bar / çekmece ─────────────────────────────────── */
  const onScroll = () => topbar.classList.toggle('is-scrolled', window.scrollY > 40);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  function closeDrawer() {
    drawer.classList.remove('is-open');
    menuBtn.setAttribute('aria-expanded', 'false');
    body.style.overflow = '';
    setTimeout(() => { if (menuBtn.getAttribute('aria-expanded') === 'false') drawer.hidden = true; }, 400);
  }

  if (menuBtn && drawer) {
    menuBtn.addEventListener('click', () => {
      const open = menuBtn.getAttribute('aria-expanded') === 'true';
      if (open) { closeDrawer(); return; }
      drawer.hidden = false;
      body.style.overflow = 'hidden';
      menuBtn.setAttribute('aria-expanded', 'true');
      requestAnimationFrame(() => drawer.classList.add('is-open'));
    });
    drawer.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeDrawer));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeDrawer();
    });
  }

  /* ── kaydırınca belirme ────────────────────────────────── */
  const reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add('is-in');
          io.unobserve(en.target);
        }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-in'));
  }

  /* menü satırları sırayla belirsin */
  document.querySelectorAll('.menu__row').forEach((row, i) => {
    row.style.transitionDelay = (i % 6) * 55 + 'ms';
  });

  /* ── başlat ────────────────────────────────────────────── */
  glReady = initGL();

  if (glReady) {
    resize();
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      glReady = false;
      body.classList.add('no-webgl');
    });
    window.addEventListener('resize', resize);
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(hero);
    loadImage();
    requestAnimationFrame(frame);
  } else {
    body.classList.add('no-webgl');
    canvas.style.display = 'none';
    imgReady = true;
  }

  runPreloader();
})();
