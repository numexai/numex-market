/* Masaüstü Tren Atölyesi — 3B sahne (three.js, yerel vendor/three.min.js).
   Ahşap masa, çim karo ızgara, ray parçaları, istasyon, tünel, köprü, teneke lokomotif + vagonlar,
   gündüz/gece, gece tünel/far anı, kopuk uç işaretleri, kartpostal PNG üretimi. */
(function () {
  'use strict';
  var T = window.THREE;
  var TC = window.TrackCore;
  if (!T || !TC) { console.error('TrainScene: THREE veya TrackCore yüklenmedi'); return; }

  var TILE_Y = 0.03;       // çim karo üst kotu
  var RAIL_TOP = 0.12;     // ray üst kotu (tren buraya oturur)
  var TABLE_T = 0.3;       // masa kalınlığı

  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = clamp01(t); return t * t * (3 - 2 * t); }

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------------- prosedürel dokular ---------------- */

  function newCanvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  function makeWoodTexture() {
    var c = newCanvas(1024, 1024), g = c.getContext('2d'), rnd = mulberry32(4242), i, j;
    g.fillStyle = '#774721'; g.fillRect(0, 0, 1024, 1024);
    for (i = 0; i < 8; i++) {
      var y0 = i * 128;
      var l = 0.82 + rnd() * 0.26;
      g.fillStyle = 'rgb(' + Math.round(142 * l) + ',' + Math.round(86 * l) + ',' + Math.round(44 * l) + ')';
      g.fillRect(0, y0, 1024, 128);
      // damar çizgileri
      for (j = 0; j < 26; j++) {
        var yy = y0 + rnd() * 128, amp = 2 + rnd() * 6, wl = 0.006 + rnd() * 0.01, ph = rnd() * 6.28;
        g.strokeStyle = 'rgba(60,34,14,' + (0.05 + rnd() * 0.1) + ')';
        g.lineWidth = 0.8 + rnd() * 2.2;
        g.beginPath();
        for (var x = 0; x <= 1024; x += 16) {
          var y = yy + Math.sin(x * wl + ph) * amp;
          if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      }
      // budaklar
      if (rnd() < 0.6) {
        var kx = 80 + rnd() * 860, ky = y0 + 30 + rnd() * 68;
        for (j = 0; j < 4; j++) {
          g.strokeStyle = 'rgba(58,32,12,0.16)'; g.lineWidth = 2;
          g.beginPath(); g.ellipse(kx, ky, 8 + j * 7, 4 + j * 3.4, 0.2, 0, 6.283); g.stroke();
        }
      }
      // tahta arası çizgi
      g.fillStyle = 'rgba(40,22,8,0.45)'; g.fillRect(0, y0, 1024, 3);
    }
    var tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.encoding = T.sRGBEncoding;
    return tex;
  }

  function makeGrassTexture() {
    var c = newCanvas(512, 512), g = c.getContext('2d'), rnd = mulberry32(9090), i;
    g.fillStyle = '#5f913b'; g.fillRect(0, 0, 512, 512);
    var pal = ['#4c7d31', '#74a84a', '#6a9a3e', '#3f702c', '#86b95c', '#55883a'];
    for (i = 0; i < 5200; i++) {
      var x = rnd() * 512, y = rnd() * 512;
      g.strokeStyle = pal[Math.floor(rnd() * pal.length)];
      g.globalAlpha = 0.35 + rnd() * 0.5;
      g.lineWidth = 1 + rnd() * 1.4;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 5, y - 3 - rnd() * 7); g.stroke();
    }
    g.globalAlpha = 1;
    // birkaç minik çiçek
    var fp = ['#fff6da', '#ffe066', '#ffd1d1'];
    for (i = 0; i < 26; i++) {
      g.fillStyle = fp[Math.floor(rnd() * fp.length)];
      g.beginPath(); g.arc(rnd() * 512, rnd() * 512, 1.6 + rnd() * 1.6, 0, 6.283); g.fill();
    }
    var tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.encoding = T.sRGBEncoding;
    return tex;
  }

  function makeGravelTexture() {
    var c = newCanvas(256, 256), g = c.getContext('2d'), rnd = mulberry32(5151), i;
    g.fillStyle = '#8a7868'; g.fillRect(0, 0, 256, 256);
    for (i = 0; i < 2600; i++) {
      var v = 90 + Math.floor(rnd() * 90);
      g.fillStyle = 'rgb(' + v + ',' + (v - 12) + ',' + (v - 26) + ')';
      g.globalAlpha = 0.5 + rnd() * 0.5;
      g.beginPath(); g.arc(rnd() * 256, rnd() * 256, 1 + rnd() * 2.4, 0, 6.283); g.fill();
    }
    g.globalAlpha = 1;
    var tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.encoding = T.sRGBEncoding;
    return tex;
  }

  function makeWaterTexture() {
    var c = newCanvas(256, 256), g = c.getContext('2d'), rnd = mulberry32(3131), i;
    g.fillStyle = '#2b7fae'; g.fillRect(0, 0, 256, 256);
    for (i = 0; i < 46; i++) {
      var y = rnd() * 256, x = rnd() * 256, w = 18 + rnd() * 46;
      g.strokeStyle = 'rgba(190,232,250,' + (0.12 + rnd() * 0.3) + ')';
      g.lineWidth = 1.5 + rnd() * 1.5;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 4, x + w, y); g.stroke();
      g.beginPath(); g.moveTo(x + 10, y + 14); g.quadraticCurveTo(x + w / 2 + 10, y + 10, x + w + 10, y + 14); g.stroke();
    }
    var tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.encoding = T.sRGBEncoding;
    return tex;
  }

  function makeGlowTexture() {
    var c = newCanvas(128, 128), g = c.getContext('2d');
    var grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.25, 'rgba(255,255,255,0.75)');
    grd.addColorStop(0.55, 'rgba(255,255,255,0.22)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
  }

  /* ---------------- viraj / kemer şekilleri ---------------- */

  /* Taban (rot=0) viraj halkası: merkez (0.5,0.5) [hücre köşesi], yay S(180°) -> E(270°).
     Şekil düzleminde y = -z, extrude sonrası rotateX(-PI/2) dünya XZ düzlemine oturur. */
  function arcRingShape(rIn, rOut, segs) {
    // CCW nokta sırası (dış yay ters yönde, iç yay ileri) → yüzey normalleri yukarı/dışa bakar.
    var pts = [], i, a;
    for (i = segs; i >= 0; i--) {
      a = Math.PI + (Math.PI / 2) * (i / segs);
      pts.push([0.5 + rOut * Math.cos(a), -0.5 - rOut * Math.sin(a)]);
    }
    for (i = 0; i <= segs; i++) {
      a = Math.PI + (Math.PI / 2) * (i / segs);
      pts.push([0.5 + rIn * Math.cos(a), -0.5 - rIn * Math.sin(a)]);
    }
    var s = new T.Shape();
    s.moveTo(pts[0][0], pts[0][1]);
    for (i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
    s.closePath();
    return s;
  }
  function extrudeGround(shape, h) {
    var g = new T.ExtrudeGeometry(shape, { depth: h, steps: 1, bevelEnabled: false, curveSegments: 2 });
    g.rotateX(-Math.PI / 2);   // (sx, sy, z) -> (sx, z, -sy): extrude +y, şekil y -> -z
    return g;
  }

  /* Tünel kemeri: XY kesiti (x yanal, y yukarı), extrude z boyunca ortalanır. */
  function archRingShape(rIn, rOut, legTop, legBottom, segs) {
    // Noktalar saat yönünün tersine (CCW) verilir; extrude yüzey normalleri dışa baksın.
    var pts = [], i, a;
    pts.push([-rOut, legBottom], [-rOut, legTop]);
    for (i = 1; i <= segs; i++) { a = Math.PI - Math.PI * (i / segs); pts.push([rOut * Math.cos(a), legTop + rOut * Math.sin(a)]); }
    pts.push([rOut, legBottom], [rIn, legBottom], [rIn, legTop]);
    for (i = 1; i <= segs; i++) { pts.push([rIn * Math.cos(Math.PI * (i / segs)), legTop + rIn * Math.sin(Math.PI * (i / segs))]); }
    pts.push([-rIn, legBottom]);
    pts.reverse();
    var s = new T.Shape();
    s.moveTo(pts[0][0], pts[0][1]);
    for (i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
    s.closePath();
    return s;
  }
  function extrudeUpright(shape, depth) {
    var g = new T.ExtrudeGeometry(shape, { depth: depth, steps: 1, bevelEnabled: false, curveSegments: 2 });
    g.translate(0, 0, -depth / 2);
    return g;
  }

  /* ================= SAHNE ================= */

  function create(canvas, opts) {
    opts = opts || {};
    var W = opts.W || 9, H = opts.H || 7;
    var renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;

    var scene = new T.Scene();
    var bgColor = new T.Color(0xf1e2c4).convertSRGBToLinear();
    scene.background = bgColor;
    scene.fog = new T.Fog(bgColor, 26, 62);

    var camera = new T.PerspectiveCamera(36, 1, 0.1, 150);
    var camDir = new T.Vector3(0.44, 0.70, 0.58).normalize();
    var target = new T.Vector3(0, 0.1, 0.1);

    var gridX = (W - 1) / 2, gridZ = (H - 1) / 2;
    var tableW = W + 2.4, tableD = H + 2.4;
    function cellX(cx) { return cx - gridX; }
    function cellZ(cz) { return cz - gridZ; }

    /* ---------- dokular + malzemeler ---------- */
    var maxAniso = renderer.capabilities.getMaxAnisotropy();
    var woodTex = makeWoodTexture(); woodTex.anisotropy = Math.min(8, maxAniso);
    var grassTex = makeGrassTexture(); grassTex.anisotropy = Math.min(8, maxAniso);
    var gravelTex = makeGravelTexture(); gravelTex.anisotropy = Math.min(4, maxAniso);
    var waterTex = makeWaterTexture();
    var glowTex = makeGlowTexture();

    // Düz renkler sRGB hex olarak yazılır; three r149 eski renk modunda bunları doğrusal sanmasın diye çevrilir.
    function C(hex) { return new T.Color(hex).convertSRGBToLinear(); }

    var M = {
      woodTop: new T.MeshStandardMaterial({ map: woodTex, roughness: 0.7, metalness: 0.02 }),
      woodSide: new T.MeshStandardMaterial({ map: woodTex, roughness: 0.82, color: C(0xdcc6aa) }),
      floor: new T.MeshStandardMaterial({ color: C(0xf1e2c4), roughness: 1 }),
      ballast: new T.MeshStandardMaterial({ map: gravelTex, roughness: 0.96, color: C(0xe6d9c8) }),
      sleeper: new T.MeshStandardMaterial({ color: C(0x5a3a24), roughness: 0.86 }),
      rail: new T.MeshStandardMaterial({ color: C(0xcfd6de), roughness: 0.26, metalness: 0.92 }),
      brass: new T.MeshStandardMaterial({ color: C(0xe7aa3c), roughness: 0.3, metalness: 0.8, emissive: C(0x5a3400), emissiveIntensity: 0.4 }),
      hill: new T.MeshStandardMaterial({ color: C(0x5f9145), roughness: 0.95 }),
      stone: new T.MeshStandardMaterial({ color: C(0xa89f90), roughness: 0.9 }),
      bridgeWood: new T.MeshStandardMaterial({ color: C(0x7d4c2b), roughness: 0.8 }),
      water: new T.MeshStandardMaterial({ map: waterTex, roughness: 0.16, metalness: 0.3 }),
      stationWall: new T.MeshStandardMaterial({ color: C(0xf3e7cb), roughness: 0.8 }),
      stationRoof: new T.MeshStandardMaterial({ color: C(0xb23d2c), roughness: 0.55 }),
      stationTrim: new T.MeshStandardMaterial({ color: C(0x6b4a2e), roughness: 0.7 }),
      platform: new T.MeshStandardMaterial({ color: C(0xcdbfa6), roughness: 0.9 }),
      platformEdge: new T.MeshStandardMaterial({ color: C(0xf7f1e3), roughness: 0.8 }),
      window: new T.MeshStandardMaterial({ color: C(0xfff2cf), emissive: C(0xffb347), emissiveIntensity: 0.12, roughness: 0.4 }),
      lamp: new T.MeshStandardMaterial({ color: C(0xfff4d6), emissive: C(0xffc266), emissiveIntensity: 0.25, roughness: 0.4 }),
      flowerY: new T.MeshStandardMaterial({ color: C(0xffd84a), roughness: 0.8 }),
      flowerW: new T.MeshStandardMaterial({ color: C(0xfff6e8), roughness: 0.8 }),
      trunk: new T.MeshStandardMaterial({ color: C(0x6a4526), roughness: 0.9 }),
      pineA: new T.MeshStandardMaterial({ color: C(0x35633a), roughness: 0.95 }),
      pineB: new T.MeshStandardMaterial({ color: C(0x467a44), roughness: 0.95 }),
      rock: new T.MeshStandardMaterial({ color: C(0x9a958c), roughness: 0.95 }),
      grassTints: [
        new T.MeshStandardMaterial({ map: grassTex, roughness: 1, color: C(0xffffff) }),
        new T.MeshStandardMaterial({ map: grassTex, roughness: 1, color: C(0xf3f7ec) }),
        new T.MeshStandardMaterial({ map: grassTex, roughness: 1, color: C(0xfbfdf6) }),
        new T.MeshStandardMaterial({ map: grassTex, roughness: 1, color: C(0xeaf1df) })
      ]
    };
    var TM = {
      bodyRed: new T.MeshStandardMaterial({ color: C(0xc4322a), roughness: 0.3, metalness: 0.45 }),
      bodyDark: new T.MeshStandardMaterial({ color: C(0x24242c), roughness: 0.45, metalness: 0.55 }),
      gold: new T.MeshStandardMaterial({ color: C(0xe0a53a), roughness: 0.26, metalness: 0.85 }),
      wheel: new T.MeshStandardMaterial({ color: C(0x2b2b33), roughness: 0.5, metalness: 0.6 }),
      cabGlass: new T.MeshStandardMaterial({ color: C(0xffe2a8), emissive: C(0xffb44a), emissiveIntensity: 0.08, roughness: 0.3 }),
      lens: new T.MeshStandardMaterial({ color: C(0xfff6d8), emissive: C(0xffd27a), emissiveIntensity: 0.25, roughness: 0.2 }),
      wagonBlue: new T.MeshStandardMaterial({ color: C(0x2f6db0), roughness: 0.34, metalness: 0.4 }),
      wagonYellow: new T.MeshStandardMaterial({ color: C(0xd99a2b), roughness: 0.34, metalness: 0.4 }),
      cavity: new T.MeshStandardMaterial({ color: C(0x2b2926), roughness: 0.9 }),
      coal: new T.MeshStandardMaterial({ color: C(0x2f2f36), roughness: 0.75, metalness: 0.15 }),
      log: new T.MeshStandardMaterial({ color: C(0x8a5a33), roughness: 0.85 })
    };

    /* ---------- zemin, masa ---------- */
    var floor = new T.Mesh(new T.PlaneGeometry(160, 160), M.floor);
    floor.rotation.x = -Math.PI / 2; floor.position.y = -TABLE_T - 0.002; floor.receiveShadow = true; scene.add(floor);

    var table = new T.Mesh(
      new T.BoxGeometry(tableW, TABLE_T, tableD),
      [M.woodSide, M.woodSide, M.woodTop, M.woodSide, M.woodSide, M.woodSide]
    );
    table.position.y = -TABLE_T / 2; table.receiveShadow = true; table.castShadow = true; scene.add(table);

    /* ---------- çim karo ızgarası ---------- */
    var tilesGroup = new T.Group(); scene.add(tilesGroup);
    var tileGeo = new T.PlaneGeometry(0.94, 0.94); tileGeo.rotateX(-Math.PI / 2);
    var grassTiles = {}, waterTiles = {};
    (function () {
      var rnd = mulberry32(1337);
      for (var z = 0; z < H; z++) {
        for (var x = 0; x < W; x++) {
          var gm = new T.Mesh(tileGeo, M.grassTints[Math.floor(rnd() * M.grassTints.length)]);
          gm.position.set(cellX(x), TILE_Y, cellZ(z)); gm.receiveShadow = true; tilesGroup.add(gm);
          grassTiles[x + ',' + z] = gm;
          var wm = new T.Mesh(tileGeo, M.water);
          wm.position.set(cellX(x), 0.008, cellZ(z)); wm.receiveShadow = true; wm.visible = false; tilesGroup.add(wm);
          waterTiles[x + ',' + z] = wm;
        }
      }
    })();

    /* ---------- kenar dekoru: çamlar, taşlar ---------- */
    var decorGroup = new T.Group(); scene.add(decorGroup);
    (function () {
      var rnd = mulberry32(20261216);
      function pine(x, z, s) {
        var g = new T.Group();
        var tr = new T.Mesh(new T.CylinderGeometry(0.035 * s, 0.05 * s, 0.16 * s, 8), M.trunk); tr.position.y = TILE_Y + 0.08 * s; tr.castShadow = true; g.add(tr);
        var c1 = new T.Mesh(new T.ConeGeometry(0.17 * s, 0.26 * s, 10), M.pineA); c1.position.y = TILE_Y + 0.24 * s; c1.castShadow = true; g.add(c1);
        var c2 = new T.Mesh(new T.ConeGeometry(0.135 * s, 0.22 * s, 10), M.pineB); c2.position.y = TILE_Y + 0.38 * s; c2.castShadow = true; g.add(c2);
        var c3 = new T.Mesh(new T.ConeGeometry(0.095 * s, 0.2 * s, 10), M.pineA); c3.position.y = TILE_Y + 0.52 * s; c3.castShadow = true; g.add(c3);
        g.position.set(x, 0, z); g.rotation.y = rnd() * Math.PI * 2; decorGroup.add(g);
      }
      function rock(x, z, s) {
        var r = new T.Mesh(new T.DodecahedronGeometry(0.09 * s, 0), M.rock);
        r.position.set(x, TILE_Y + 0.035 * s, z); r.rotation.set(rnd(), rnd() * 3, rnd());
        r.scale.set(1, 0.7, 1.1); r.castShadow = true; r.receiveShadow = true; decorGroup.add(r);
      }
      var k, t;
      for (k = 0; k < 9; k++) {
        t = -W / 2 - 0.35 + k * (W + 0.7) / 8;
        if (k % 2 === 0) pine(t + (rnd() - 0.5) * 0.2, -H / 2 - 0.66 - rnd() * 0.2, 0.8 + rnd() * 0.35);
        else rock(t, -H / 2 - 0.68 - rnd() * 0.16, 0.7 + rnd() * 0.5);
      }
      for (k = 0; k < 9; k++) {
        t = -W / 2 - 0.35 + k * (W + 0.7) / 8;
        if (k % 3 !== 1) pine(t + (rnd() - 0.5) * 0.2, H / 2 + 0.66 + rnd() * 0.2, 0.75 + rnd() * 0.3);
        else rock(t, H / 2 + 0.68, 0.8);
      }
      for (k = 0; k < 6; k++) {
        t = -H / 2 + 0.4 + k * (H - 0.8) / 5;
        if (k % 2 === 0) pine(-W / 2 - 0.68 - rnd() * 0.16, t + (rnd() - 0.5) * 0.2, 0.8 + rnd() * 0.3);
        else rock(-W / 2 - 0.7, t, 0.7 + rnd() * 0.45);
      }
      for (k = 0; k < 6; k++) {
        t = -H / 2 + 0.4 + k * (H - 0.8) / 5;
        if (k % 2 === 1) pine(W / 2 + 0.68 + rnd() * 0.16, t + (rnd() - 0.5) * 0.2, 0.8 + rnd() * 0.3);
        else rock(W / 2 + 0.7, t, 0.7 + rnd() * 0.45);
      }
    })();

    /* ---------- ortak geometriler ---------- */
    var G = {
      ballastStraight: new T.BoxGeometry(0.6, 0.034, 1.0),
      sleeper: new T.BoxGeometry(0.5, 0.02, 0.075),
      railStraight: new T.BoxGeometry(0.032, 0.036, 1.0),
      brassStraight: new T.BoxGeometry(0.44, 0.026, 0.07),
      curveSleeper: new T.BoxGeometry(0.5, 0.02, 0.075),
      ballastCurve: extrudeGround(arcRingShape(0.2, 0.8, 24), 0.034),
      railCurveIn: extrudeGround(arcRingShape(0.34 - 0.017, 0.34 + 0.017, 24), 0.036),
      railCurveOut: extrudeGround(arcRingShape(0.66 - 0.017, 0.66 + 0.017, 24), 0.036),
      tunnelShell: extrudeUpright(archRingShape(0.42, 0.49, 0.10, 0.02, 24), 0.84),
      portalRing: extrudeUpright(archRingShape(0.42, 0.50, 0.10, 0.02, 24), 0.07),
      flower: new T.SphereGeometry(0.028, 10, 8),
      bridgeDeck: new T.BoxGeometry(0.56, 0.028, 1.0),
      bridgeGirder: new T.BoxGeometry(0.03, 0.07, 1.0),
      bridgePost: new T.BoxGeometry(0.022, 0.12, 0.022),
      bridgeHand: new T.BoxGeometry(0.022, 0.016, 1.0),
      bridgeAbut: new T.BoxGeometry(0.62, 0.1, 0.09),
      platform: new T.BoxGeometry(0.2, 0.11, 0.94),
      platformEdge: new T.BoxGeometry(0.022, 0.112, 0.94),
      houseBody: new T.BoxGeometry(0.19, 0.24, 0.4),
      houseRoof: extrudeUpright((function () { var s = new T.Shape(); s.moveTo(-0.115, 0); s.lineTo(0.115, 0); s.lineTo(0, 0.1); s.closePath(); return s; })(), 0.46),
      chimney: new T.BoxGeometry(0.035, 0.09, 0.035),
      windowSide: (function () { var g = new T.PlaneGeometry(0.1, 0.07); g.rotateY(Math.PI / 2); return g; })(),
      windowFront: new T.PlaneGeometry(0.09, 0.07),
      door: new T.BoxGeometry(0.07, 0.1, 0.012),
      lampPost: new T.CylinderGeometry(0.011, 0.014, 0.26, 8),
      lampBulb: new T.SphereGeometry(0.036, 12, 10)
    };

    function mesh(geo, mat, x, y, z) {
      var m = new T.Mesh(geo, mat);
      m.position.set(x || 0, y || 0, z || 0);
      m.castShadow = true; m.receiveShadow = true;
      return m;
    }

    /* ---------- ray parçası yapıcıları ---------- */
    function addStraightBase(g) {
      g.add(mesh(G.ballastStraight, M.ballast, 0, TILE_Y + 0.017, 0));
      for (var i = 0; i < 5; i++) g.add(mesh(G.sleeper, M.sleeper, 0, 0.074, -0.4 + i * 0.2));
      g.add(mesh(G.railStraight, M.rail, -0.16, 0.102, 0));
      g.add(mesh(G.railStraight, M.rail, 0.16, 0.102, 0));
      // pirinç ray uçları: iki uçta, hücre sınırından hafif dışa taşan bağlantı plakaları
      g.add(mesh(G.brassStraight, M.brass, 0, 0.119, -0.472));
      g.add(mesh(G.brassStraight, M.brass, 0, 0.119, 0.472));
    }

    function addCurveBase(g) {
      g.add(mesh(G.ballastCurve, M.ballast, 0, TILE_Y, 0));
      var k, a, s;
      for (k = 0; k < 5; k++) {
        a = Math.PI + (Math.PI / 2) * ((k + 0.5) / 5);
        s = mesh(G.curveSleeper, M.sleeper, 0.5 + 0.5 * Math.cos(a), 0.074, 0.5 + 0.5 * Math.sin(a));
        s.rotation.y = -a;
        g.add(s);
      }
      g.add(mesh(G.railCurveIn, M.rail, 0, 0.084, 0));
      g.add(mesh(G.railCurveOut, M.rail, 0, 0.084, 0));
      // pirinç uçlar: taban virajda S (0, +0.5) ve E (+0.5, 0) kenarları
      g.add(mesh(G.brassStraight, M.brass, 0, 0.119, 0.472));
      var be = mesh(G.brassStraight, M.brass, 0.472, 0.119, 0); be.rotation.y = Math.PI / 2; g.add(be);
    }

    function addTunnel(g) {
      g.add(mesh(G.tunnelShell, M.hill, 0, 0, 0));
      g.add(mesh(G.portalRing, M.stone, 0, 0, 0.465));
      g.add(mesh(G.portalRing, M.stone, 0, 0, -0.465));
      // tepenin üstünde minik çiçekler
      g.add(mesh(G.flower, M.flowerY, 0.14, 0.09 + Math.sqrt(0.49 * 0.49 - 0.14 * 0.14), -0.16));
      g.add(mesh(G.flower, M.flowerW, -0.11, 0.09 + Math.sqrt(0.49 * 0.49 - 0.11 * 0.11), 0.14));
      g.add(mesh(G.flower, M.flowerY, 0.05, 0.59, 0.26));
    }

    function addBridge(g) {
      g.add(mesh(G.bridgeDeck, M.bridgeWood, 0, 0.022, 0));
      g.add(mesh(G.bridgeGirder, M.bridgeWood, -0.285, 0.05, 0));
      g.add(mesh(G.bridgeGirder, M.bridgeWood, 0.285, 0.05, 0));
      for (var k = 0; k < 5; k++) {
        g.add(mesh(G.bridgePost, M.bridgeWood, -0.285, 0.12, -0.4 + k * 0.2));
        g.add(mesh(G.bridgePost, M.bridgeWood, 0.285, 0.12, -0.4 + k * 0.2));
      }
      g.add(mesh(G.bridgeHand, M.bridgeWood, -0.285, 0.183, 0));
      g.add(mesh(G.bridgeHand, M.bridgeWood, 0.285, 0.183, 0));
      g.add(mesh(G.bridgeAbut, M.stone, 0, 0.03, -0.455));
      g.add(mesh(G.bridgeAbut, M.stone, 0, 0.03, 0.455));
    }

    var stationLights = [];
    function addStation(g) {
      // peron rayın +x yanında (parça döndükçe döner)
      g.add(mesh(G.platform, M.platform, 0.365, 0.085, 0));
      g.add(mesh(G.platformEdge, M.platformEdge, 0.272, 0.089, 0));
      g.add(mesh(G.houseBody, M.stationWall, 0.385, 0.26, -0.14));
      g.add(mesh(G.houseRoof, M.stationRoof, 0.385, 0.38, -0.14));
      g.add(mesh(G.chimney, M.stone, 0.44, 0.47, -0.27));
      var w1 = mesh(G.windowSide, M.window, 0.481, 0.27, -0.05); w1.castShadow = false; g.add(w1);
      var w2 = mesh(G.windowSide, M.window, 0.481, 0.27, -0.22); w2.castShadow = false; g.add(w2);
      var w3 = mesh(G.windowFront, M.window, 0.385, 0.31, 0.061); w3.castShadow = false; g.add(w3);
      g.add(mesh(G.door, M.stationTrim, 0.385, 0.2, 0.062));
      g.add(mesh(G.lampPost, M.stationTrim, 0.36, 0.27, 0.36));
      var bulb = mesh(G.lampBulb, M.lamp, 0.36, 0.42, 0.36); bulb.castShadow = false; g.add(bulb);
      // sıcak istasyon ışıkları
      var pl1 = new T.PointLight(0xffb35c, 0.3, 3.0, 2); pl1.position.set(0.28, 0.52, 0.3); g.add(pl1);
      var pl2 = new T.PointLight(0xffc06a, 0.2, 3.6, 2); pl2.position.set(0.05, 0.8, -0.1); g.add(pl2);
      stationLights.push(pl1, pl2);
    }

    var piecesGroup = new T.Group(); scene.add(piecesGroup);

    function buildPieceMesh(p) {
      var g = new T.Group();
      g.position.set(cellX(p.x), 0, cellZ(p.z));
      g.rotation.y = -p.rot * Math.PI / 2;
      g.userData.cell = { x: p.x, z: p.z };
      if (p.type === 'curve') addCurveBase(g); else addStraightBase(g);
      if (p.type === 'station') addStation(g);
      else if (p.type === 'tunnel') addTunnel(g);
      else if (p.type === 'bridge') addBridge(g);
      return g;
    }

    /* ---------- ışıklar ---------- */
    var hemi = new T.HemisphereLight(0xfff3da, 0x7c8f5a, 0.62); scene.add(hemi);
    var sun = new T.DirectionalLight(0xfff0d2, 1.25);
    sun.position.set(6.5, 11, 8.5); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -8.5; sun.shadow.camera.right = 8.5;
    sun.shadow.camera.top = 8.5; sun.shadow.camera.bottom = -8.5;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 36;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
    scene.add(sun); scene.add(sun.target);
    var fill = new T.DirectionalLight(0xcfe0ff, 0.28); fill.position.set(-7, 5, -6); scene.add(fill);
    var rim = new T.DirectionalLight(0xffe6c0, 0.18); rim.position.set(-4, 3, 9); scene.add(rim);

    var COL = {
      skyDay: C(0xfff3da), skyNight: C(0x2b3c70),
      gndDay: C(0x7c8f5a), gndNight: C(0x0d1426),
      sunDay: C(0xfff0d2), sunNight: C(0x93a9e6),
      fillDay: C(0xcfe0ff), fillNight: C(0x33477a),
      rimDay: C(0xffe6c0), rimNight: C(0x3d4d7c),
      bgDay: C(0xf1e2c4), bgNight: C(0x0c1326)
    };

    /* ---------- ocak başı ateş böcekleri (gece) ---------- */
    var fireflyGroup = new T.Group(); scene.add(fireflyGroup);
    var fireflyMat = new T.SpriteMaterial({ map: glowTex, color: 0xffe9a8, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 });
    (function () {
      var rnd = mulberry32(777);
      for (var i = 0; i < 20; i++) {
        var sp = new T.Sprite(fireflyMat);
        sp.userData.base = { x: (rnd() - 0.5) * (W + 1.6), y: 0.35 + rnd() * 0.6, z: (rnd() - 0.5) * (H + 1.4), ph: rnd() * 6.283, a: 0.2 + rnd() * 0.35, w: 0.3 + rnd() * 0.5 };
        sp.scale.set(0.15, 0.15, 1);
        fireflyGroup.add(sp);
      }
      fireflyGroup.visible = false;
    })();

    /* ---------- tren ---------- */
    var trainGroup = new T.Group(); scene.add(trainGroup);
    var vehicles = [], locoRefs = null;
    var wheelGeoCache = {};
    function wheelGeo(r, w) {
      var k = r + '_' + w;
      if (!wheelGeoCache[k]) { var g = new T.CylinderGeometry(r, r, w, 20); g.rotateZ(Math.PI / 2); wheelGeoCache[k] = g; }
      return wheelGeoCache[k];
    }
    var hubGeo = (function () { var g = new T.CylinderGeometry(0.026, 0.026, 0.036, 12); g.rotateZ(Math.PI / 2); return g; })();
    var rodGeo = new T.BoxGeometry(0.012, 0.016, 0.37);
    var axleWheelR = 0.065, axleY = RAIL_TOP + axleWheelR;

    function buildLoco() {
      var g = new T.Group();
      // şasi
      g.add(mesh(new T.BoxGeometry(0.22, 0.045, 0.5), TM.bodyDark, 0, axleY + 0.05, 0));
      // kazan
      var boilerGeo = new T.CylinderGeometry(0.085, 0.085, 0.3, 24); boilerGeo.rotateX(Math.PI / 2);
      g.add(mesh(boilerGeo, TM.bodyRed, 0, 0.32, 0.075));
      var smokeGeo = new T.CylinderGeometry(0.092, 0.092, 0.045, 24); smokeGeo.rotateX(Math.PI / 2);
      g.add(mesh(smokeGeo, TM.bodyDark, 0, 0.32, 0.235));
      g.add(mesh(new T.TorusGeometry(0.087, 0.008, 8, 24), TM.gold, 0, 0.32, 0.0));
      g.add(mesh(new T.TorusGeometry(0.087, 0.008, 8, 24), TM.gold, 0, 0.32, 0.14));
      // buhar kubbesi
      g.add(mesh(new T.SphereGeometry(0.036, 14, 10), TM.gold, 0, 0.405, 0.03));
      // baca
      g.add(mesh(new T.CylinderGeometry(0.042, 0.036, 0.08, 16), TM.bodyDark, 0, 0.44, 0.165));
      g.add(mesh(new T.CylinderGeometry(0.054, 0.054, 0.018, 16), TM.bodyDark, 0, 0.486, 0.165));
      // kabin + tavan
      g.add(mesh(new T.BoxGeometry(0.24, 0.19, 0.18), TM.bodyRed, 0, 0.335, -0.165));
      g.add(mesh(new T.BoxGeometry(0.27, 0.02, 0.21), TM.bodyDark, 0, 0.442, -0.165));
      // kabin yan camları (gece sıcak)
      g.add(mesh(new T.BoxGeometry(0.006, 0.065, 0.09), TM.cabGlass, -0.122, 0.37, -0.155));
      g.add(mesh(new T.BoxGeometry(0.006, 0.065, 0.09), TM.cabGlass, 0.122, 0.37, -0.155));
      // ön tampon
      g.add(mesh(new T.BoxGeometry(0.235, 0.05, 0.03), TM.bodyRed, 0, 0.235, 0.262));
      // far (baca önünde, kazan üstünde)
      var lampGeo = new T.CylinderGeometry(0.028, 0.028, 0.04, 14); lampGeo.rotateX(Math.PI / 2);
      g.add(mesh(lampGeo, TM.gold, 0, 0.425, 0.205));
      var lens = mesh(new T.SphereGeometry(0.021, 12, 10), TM.lens, 0, 0.425, 0.228); lens.castShadow = false; g.add(lens);

      // tekerlekler
      var wheels = [], zs = [0.17, 0.03, -0.12];
      zs.forEach(function (z) {
        [-0.16, 0.16].forEach(function (x) {
          var w = new T.Mesh(wheelGeo(axleWheelR, 0.026), TM.wheel); w.position.set(x, axleY, z); w.castShadow = true; g.add(w); wheels.push(w);
          var hub = new T.Mesh(hubGeo, TM.gold); hub.position.x = x > 0 ? 0.014 : -0.014; w.add(hub);
        });
      });
      // yan krank milleri (tekerlek fazıyla hafif salınır)
      var rods = [];
      [-1, 1].forEach(function (s) {
        var rod = new T.Mesh(rodGeo, TM.gold); rod.position.set(s * 0.184, axleY, 0.025); rod.castShadow = true; g.add(rod); rods.push(rod);
      });

      // far halesi + ışık konisi
      var glowMat = new T.SpriteMaterial({ map: glowTex, color: 0xffdf9a, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 });
      var glow = new T.Sprite(glowMat); glow.scale.set(0.6, 0.6, 1); glow.position.set(0, 0.425, 0.27); g.add(glow);
      var spot = new T.SpotLight(0xffe2a8, 0, 7.5, 0.46, 0.6, 1.2);
      spot.position.set(0, 0.43, 0.25);
      var spotTarget = new T.Object3D(); spotTarget.position.set(0, 0.06, 2.5);
      g.add(spotTarget); spot.target = spotTarget; g.add(spot);

      return { group: g, wheels: wheels, rods: rods, radius: axleWheelR, glowMat: glowMat, spot: spot };
    }

    function buildWagon(bodyMat, load) {
      var g = new T.Group(), r = 0.055, ay = RAIL_TOP + r;
      g.add(mesh(new T.BoxGeometry(0.2, 0.035, 0.33), TM.bodyDark, 0, ay + 0.045, 0));
      g.add(mesh(new T.BoxGeometry(0.215, 0.125, 0.31), bodyMat, 0, 0.285, 0));
      g.add(mesh(new T.BoxGeometry(0.185, 0.012, 0.27), TM.cavity, 0, 0.348, 0));
      if (load === 'coal') {
        g.add(mesh(new T.DodecahedronGeometry(0.05, 0), TM.coal, 0.03, 0.375, 0.05));
        g.add(mesh(new T.DodecahedronGeometry(0.045, 0), TM.coal, -0.04, 0.372, -0.04));
        g.add(mesh(new T.DodecahedronGeometry(0.04, 0), TM.coal, 0.02, 0.37, -0.07));
      } else {
        [-0.062, 0, 0.062].forEach(function (x, i) {
          var log = new T.CylinderGeometry(0.032, 0.032, 0.27, 10); log.rotateX(Math.PI / 2);
          g.add(mesh(log, TM.log, x, 0.374 + (i === 1 ? 0.03 : 0), 0));
        });
      }
      g.add(mesh(new T.BoxGeometry(0.035, 0.03, 0.06), TM.bodyDark, 0, ay + 0.04, 0.17));
      g.add(mesh(new T.BoxGeometry(0.035, 0.03, 0.06), TM.bodyDark, 0, ay + 0.04, -0.17));
      var wheels = [];
      [-0.105, 0.105].forEach(function (z) {
        [-0.16, 0.16].forEach(function (x) {
          var w = new T.Mesh(wheelGeo(r, 0.026), TM.wheel); w.position.set(x, ay, z); w.castShadow = true; g.add(w); wheels.push(w);
        });
      });
      return { group: g, wheels: wheels, radius: r };
    }

    (function () {
      var loco = buildLoco(); trainGroup.add(loco.group);
      vehicles.push({ group: loco.group, wheels: loco.wheels, rods: loco.rods, radius: loco.radius, offset: 0, axleY: axleY });
      locoRefs = loco;
      var w1 = buildWagon(TM.wagonBlue, 'coal'); trainGroup.add(w1.group);
      vehicles.push({ group: w1.group, wheels: w1.wheels, rods: [], radius: w1.radius, offset: 0.48, axleY: 0 });
      var w2 = buildWagon(TM.wagonYellow, 'logs'); trainGroup.add(w2.group);
      vehicles.push({ group: w2.group, wheels: w2.wheels, rods: [], radius: w2.radius, offset: 0.86, axleY: 0 });
    })();

    /* ---------- kopuk uç işaretleri ---------- */
    var markersGroup = new T.Group(); scene.add(markersGroup);
    var markerAnims = [];
    var markerRingGeo = new T.RingGeometry(0.1, 0.155, 32); markerRingGeo.rotateX(-Math.PI / 2);
    var markerPinGeo = new T.CylinderGeometry(0.012, 0.012, 0.26, 8);
    var markerBallGeo = new T.SphereGeometry(0.042, 12, 10);

    function setMarkers(list) {
      while (markersGroup.children.length) markersGroup.remove(markersGroup.children[0]);
      markerAnims = [];
      (list || []).forEach(function (e) {
        var g = new T.Group();
        g.position.set(cellX(e.x) + TC.DIRS[e.dir].dx * 0.5, 0, cellZ(e.z) + TC.DIRS[e.dir].dz * 0.5);
        var mat = new T.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.95, depthWrite: false });
        var ring = new T.Mesh(markerRingGeo, mat); ring.position.y = 0.15; g.add(ring);
        var pinMat = new T.MeshBasicMaterial({ color: 0xff3b30 });
        var pin = new T.Mesh(markerPinGeo, pinMat); pin.position.y = 0.25; g.add(pin);
        var ball = new T.Mesh(markerBallGeo, pinMat); ball.position.y = 0.41; g.add(ball);
        var sm = new T.SpriteMaterial({ map: glowTex, color: 0xff4a35, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.8 });
        var sp = new T.Sprite(sm); sp.scale.set(0.85, 0.85, 1); sp.position.y = 0.22; g.add(sp);
        markersGroup.add(g);
        markerAnims.push({ g: g, ringMat: mat, spriteMat: sm, phase: Math.random() * 6.283 });
      });
    }

    /* ---------- seçim / imleç çerçevesi ---------- */
    function makeOutline(color, thick, opacity) {
      var g = new T.Group();
      var mat = new T.MeshBasicMaterial({ color: color, transparent: true, opacity: opacity, depthWrite: false });
      var len = 0.94, w = thick;
      var geoH = new T.BoxGeometry(len + w, 0.012, w), geoV = new T.BoxGeometry(w, 0.012, len + w);
      var p;
      p = new T.Mesh(geoH, mat); p.position.set(0, 0, -len / 2); g.add(p);
      p = new T.Mesh(geoH, mat); p.position.set(0, 0, len / 2); g.add(p);
      p = new T.Mesh(geoV, mat); p.position.set(-len / 2, 0, 0); g.add(p);
      p = new T.Mesh(geoV, mat); p.position.set(len / 2, 0, 0); g.add(p);
      g.userData.mat = mat; g.visible = false; scene.add(g);
      return g;
    }
    var selOutline = makeOutline(0xffd25e, 0.05, 0.9); selOutline.position.y = 0.064;
    var hoverOutline = makeOutline(0xffffff, 0.032, 0.5); hoverOutline.position.y = 0.058;

    function setSelected(cell) {
      if (!cell) { selOutline.visible = false; return; }
      selOutline.visible = true;
      selOutline.position.x = cellX(cell.x); selOutline.position.z = cellZ(cell.z);
    }
    function setHover(cell) {
      if (!cell) { hoverOutline.visible = false; return; }
      hoverOutline.visible = true;
      hoverOutline.position.x = cellX(cell.x); hoverOutline.position.z = cellZ(cell.z);
    }

    /* ---------- tünel çıkışı far halesi (gece) ---------- */
    var fxGroup = new T.Group(); scene.add(fxGroup);
    var tunnelFx = [];
    var coneGeo = (function () { var g = new T.ConeGeometry(0.24, 0.95, 20, 1, true); g.rotateX(-Math.PI / 2); g.translate(0, 0, 0.475); return g; })();

    function buildTunnelFx(path) {
      while (fxGroup.children.length) fxGroup.remove(fxGroup.children[0]);
      tunnelFx = [];
      if (!path || !path.tunnels.length) return;
      path.tunnels.forEach(function (t) {
        var p = TC.pathAt(path, t.s1 - 0.0001);
        var g = new T.Group();
        g.position.set(p.x, 0, p.z);
        g.rotation.y = Math.atan2(p.tx, p.tz);   // yerel +z = gidiş yönü (tünelden çıkış)
        var coneMat = new T.MeshBasicMaterial({ color: 0xffe4a0, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
        var cone = new T.Mesh(coneGeo, coneMat); cone.position.set(0, 0.25, 0.02); g.add(cone);
        var sp = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xffd98a, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
        sp.scale.set(1.1, 1.1, 1); sp.position.set(0, 0.25, 0.06); g.add(sp);
        var light = new T.SpotLight(0xffdf9c, 0, 5.5, 0.5, 0.7, 1.4);
        light.position.set(0, 0.32, 0.06);
        var lt = new T.Object3D(); lt.position.set(0, 0.05, 2.0); g.add(lt); light.target = lt; g.add(light);
        g.visible = false;
        fxGroup.add(g);
        tunnelFx.push({ group: g, coneMat: coneMat, spriteMat: sp.material, light: light, t: t });
      });
    }

    /* ---------- durum ---------- */
    var currentModel = null, currentPath = null;
    var running = false, trainS = 0, speed = 1.25;
    var nightTarget = 0, nf = 0, time = 0, lastTunnelGlow = 0;

    /* ---------- gece/gündüz uygulama ---------- */
    function applyEnvironment() {
      hemi.color.lerpColors(COL.skyDay, COL.skyNight, nf);
      hemi.groundColor.lerpColors(COL.gndDay, COL.gndNight, nf);
      hemi.intensity = lerp(0.4, 0.2, nf);
      sun.color.lerpColors(COL.sunDay, COL.sunNight, nf);
      sun.intensity = lerp(1.02, 0.32, nf);
      fill.color.lerpColors(COL.fillDay, COL.fillNight, nf);
      fill.intensity = lerp(0.2, 0.12, nf);
      rim.color.lerpColors(COL.rimDay, COL.rimNight, nf);
      rim.intensity = lerp(0.14, 0.1, nf);
      bgColor.lerpColors(COL.bgDay, COL.bgNight, nf);
      scene.fog.color.copy(bgColor);
      M.floor.color.copy(bgColor);
      renderer.toneMappingExposure = lerp(1.0, 1.1, nf);

      M.window.emissiveIntensity = lerp(0.12, 2.6, nf);
      M.lamp.emissiveIntensity = lerp(0.25, 3.0, nf);
      TM.cabGlass.emissiveIntensity = lerp(0.08, 1.6, nf);
      TM.lens.emissiveIntensity = lerp(0.25, 2.8, nf);
      for (var i = 0; i < stationLights.length; i++) {
        stationLights[i].intensity = (i % 2 === 0) ? lerp(0.35, 2.2, nf) : lerp(0.22, 1.25, nf);
      }
      if (locoRefs) { locoRefs.glowMat.opacity = 0.95 * nf; locoRefs.spot.intensity = 3.0 * nf; }
      fireflyMat.opacity = 0.9 * nf;
      fireflyGroup.visible = nf > 0.02;
    }

    /* ---------- tren görsel konumları ---------- */
    var tmpP = {};
    function wrapS(s) { var L = currentPath.length; return ((s % L) + L) % L; }

    function updateTrainVisuals() {
      lastTunnelGlow = 0;
      for (var i = 0; i < vehicles.length; i++) {
        var v = vehicles[i];
        var sV = wrapS(trainS - v.offset);
        TC.pathAt(currentPath, sV, tmpP);
        v.group.position.set(tmpP.x, 0, tmpP.z);
        v.group.rotation.y = Math.atan2(tmpP.tx, tmpP.tz);
        var k, ph = sV / v.radius;
        for (k = 0; k < v.wheels.length; k++) v.wheels[k].rotation.x = ph % (Math.PI * 2);
        for (k = 0; k < v.rods.length; k++) {
          v.rods[k].position.y = v.axleY + 0.02 * Math.sin(ph);
          v.rods[k].position.z = 0.025 + 0.016 * Math.cos(ph);
        }
        // gece tünelde tren görünmez (tünel içindeyken gizle)
        var inTun = false;
        for (k = 0; k < currentPath.tunnels.length; k++) {
          var t = currentPath.tunnels[k];
          if (sV > t.s0 && sV < t.s1) { inTun = true; break; }
        }
        v.group.visible = !(nf > 0.35 && inTun);
      }
      // tünel çıkışında önce far ışığı belirir
      for (var f = 0; f < tunnelFx.length; f++) {
        var fx = tunnelFx[f], s0 = fx.t.s0, s1 = fx.t.s1, d = s1 - trainS, glow = 0;
        if (d > 0 && d < 1.3) glow = smooth((1.3 - d) / 1.3);
        else if (trainS >= s1 && trainS < s1 + 0.45) glow = smooth(1 - (trainS - s1) / 0.45);
        var kk = nf * glow;
        fx.coneMat.opacity = 0.5 * kk;
        fx.spriteMat.opacity = 0.95 * kk;
        fx.light.intensity = 3.4 * kk;
        fx.group.visible = kk > 0.01;
        if (kk > lastTunnelGlow) lastTunnelGlow = kk;
      }
    }

    function placeParked() {
      running = false; trainS = 0; lastTunnelGlow = 0;
      for (var f = 0; f < tunnelFx.length; f++) { tunnelFx[f].group.visible = false; tunnelFx[f].light.intensity = 0; }
      if (currentPath) { updateTrainVisuals(); return; }
      // geçerli hat yok: lokomotifi istasyonun üstüne park et, vagonları gizle
      var st = null;
      if (currentModel) {
        currentModel.cells.forEach(function (p) { if (!st && p.type === 'station') st = p; });
      }
      if (!st) { for (var i = 0; i < vehicles.length; i++) vehicles[i].group.visible = false; return; }
      var dirs = TC.pieceDirs('station', st.rot), d = TC.DIRS[dirs[0]];
      vehicles[0].group.visible = true;
      vehicles[0].group.position.set(cellX(st.x), 0, cellZ(st.z));
      vehicles[0].group.rotation.y = Math.atan2(d.dx, d.dz);
      for (var j = 1; j < vehicles.length; j++) vehicles[j].group.visible = false;
    }

    /* ---------- boyut / kamera ---------- */
    function fitCamera() {
      var hw = tableW / 2, hd = tableD / 2;
      var corners = [];
      [-hw, hw].forEach(function (x) { [-hd, hd].forEach(function (z) { corners.push(new T.Vector3(x, 0, z)); corners.push(new T.Vector3(x, 0.55, z)); }); });
      var aspect = camera.aspect;
      var MX = aspect < 0.8 ? 0.97 : 0.955;      // yatayda izin verilen NDC sınırı
      var MY = aspect < 0.8 ? 0.84 : 0.84;       // dikeyde (üst çubuk + alt tepsi payı)
      target.set(0, 0.1, aspect < 0.8 ? 0.62 : 0.32);
      var d = 18, it, i, v, mx, my, ratio;
      for (it = 0; it < 20; it++) {
        camera.position.copy(target).addScaledVector(camDir, d);
        camera.lookAt(target);
        camera.updateMatrixWorld(true);
        camera.updateProjectionMatrix();
        mx = 0; my = 0;
        for (i = 0; i < corners.length; i++) {
          v = corners[i].clone().project(camera);
          mx = Math.max(mx, Math.abs(v.x)); my = Math.max(my, Math.abs(v.y));
        }
        ratio = Math.max(mx / MX, my / MY);
        if (ratio < 1e-4) break;
        if (Math.abs(ratio - 1) < 0.002) break;
        d = d * ratio;
      }
      camera.position.copy(target).addScaledVector(camDir, d);
      camera.lookAt(target);
      camera.updateMatrixWorld(true);
    }

    function resize() {
      var w = canvas.clientWidth || window.innerWidth;
      var h = canvas.clientHeight || window.innerHeight;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      fitCamera();
    }

    /* ---------- seçim / tıklama ---------- */
    var raycaster = new T.Raycaster(), ndc = new T.Vector2();
    function pickCell(clientX, clientY) {
      var rect = canvas.getBoundingClientRect();
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      var hits = raycaster.intersectObjects(piecesGroup.children, true);
      if (hits.length) {
        var o = hits[0].object;
        while (o && !o.userData.cell) o = o.parent;
        if (o && o.userData.cell) return { x: o.userData.cell.x, z: o.userData.cell.z, occupied: true };
      }
      var ray = raycaster.ray;
      if (Math.abs(ray.direction.y) < 1e-6) return null;
      var t = (TILE_Y - ray.origin.y) / ray.direction.y;
      if (t < 0) return null;
      var px = ray.origin.x + ray.direction.x * t, pz = ray.origin.z + ray.direction.z * t;
      var cx = Math.round(px + gridX), cz = Math.round(pz + gridZ);
      if (cx < 0 || cz < 0 || cx >= W || cz >= H) return null;
      return { x: cx, z: cz, occupied: false };
    }

    var tmpProj = new T.Vector3();
    function cellToScreen(cx, cz) {
      tmpProj.set(cellX(cx), 0.06, cellZ(cz)).project(camera);
      var rect = canvas.getBoundingClientRect();
      return { x: rect.left + (tmpProj.x * 0.5 + 0.5) * rect.width, y: rect.top + (-tmpProj.y * 0.5 + 0.5) * rect.height };
    }

    /* ---------- model ---------- */
    function setModel(model) {
      currentModel = model;
      while (piecesGroup.children.length) piecesGroup.remove(piecesGroup.children[0]);
      stationLights = [];
      var list = model.list(), i;
      for (i = 0; i < list.length; i++) piecesGroup.add(buildPieceMesh(list[i]));
      for (var z = 0; z < H; z++) {
        for (var x = 0; x < W; x++) {
          var p = model.at(x, z), isBridge = !!(p && p.type === 'bridge');
          grassTiles[x + ',' + z].visible = !isBridge;
          waterTiles[x + ',' + z].visible = isBridge;
        }
      }
    }

    function setPath(path) {
      currentPath = path || null;
      buildTunnelFx(currentPath);
      placeParked();
    }

    function startRun() { if (!currentPath) return false; running = true; trainS = 0; return true; }
    function stopRun() { running = false; }
    function setNight(on, instant) {
      nightTarget = on ? 1 : 0;
      if (instant) { nf = nightTarget; applyEnvironment(); }
    }

    /* ---------- kartpostal ---------- */
    function drawStamp(g, x, y) {
      var w = 124, h = 148;
      g.save(); g.translate(x, y);
      g.fillStyle = 'rgba(255,250,238,0.94)'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#7a3b2e'; g.lineWidth = 3; g.setLineDash([7, 5]); g.strokeRect(4, 4, w - 8, h - 8); g.setLineDash([]);
      g.fillStyle = '#7a3b2e';
      g.fillRect(24, 50, 54, 26); g.fillRect(68, 34, 28, 42); g.fillRect(86, 22, 12, 14);
      g.beginPath(); g.arc(38, 82, 8, 0, 6.283); g.arc(64, 82, 8, 0, 6.283); g.fill();
      g.beginPath(); g.moveTo(14, 92); g.lineTo(106, 92); g.lineWidth = 3; g.strokeStyle = '#7a3b2e'; g.stroke();
      g.font = '700 16px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.fillText('NUMEX', w / 2, 118);
      g.font = 'italic 12px Georgia, "Times New Roman", serif'; g.fillText('mini demiryolu', w / 2, 134);
      g.restore();
    }

    function renderPostcard(cap) {
      cap = cap || {};
      var imgW = 1600, imgH = 1000, pad = 22, capH = 108, outW = imgW + pad * 2, outH = imgH + pad * 2 + capH;
      var prevPR = renderer.getPixelRatio(), prevAspect = camera.aspect;
      var prevW = canvas.clientWidth, prevH = canvas.clientHeight;

      renderer.setPixelRatio(1);
      renderer.setSize(imgW, imgH, false);
      camera.aspect = imgW / imgH; camera.updateProjectionMatrix(); fitCamera();
      renderer.render(scene, camera);
      var dataUrl = canvas.toDataURL('image/png');

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(prevW, prevH, false);
      camera.aspect = prevAspect; camera.updateProjectionMatrix(); fitCamera();
      renderer.render(scene, camera);

      return new Promise(function (resolve, reject) {
        var img = new Image();
        img.onload = function () {
          var c = document.createElement('canvas'); c.width = outW; c.height = outH;
          var g = c.getContext('2d');
          g.fillStyle = '#f5ecd8'; g.fillRect(0, 0, outW, outH);
          g.drawImage(img, pad, pad, imgW, imgH);
          g.strokeStyle = 'rgba(58,42,28,0.4)'; g.lineWidth = 2; g.strokeRect(pad + 1, pad + 1, imgW - 2, imgH - 2);
          drawStamp(g, outW - pad - 152, pad + 26);
          var midY = pad + imgH + capH / 2 - 8;
          g.textBaseline = 'middle';
          g.textAlign = 'left'; g.fillStyle = '#3a2a1c';
          g.font = '600 46px Georgia, "Times New Roman", serif';
          g.fillText(cap.title || 'Masaüstü Tren Atölyesi', pad + 10, midY);
          g.textAlign = 'right'; g.fillStyle = '#8a6a48';
          g.font = 'italic 26px Georgia, "Times New Roman", serif';
          g.fillText(cap.subtitle || 'Numex Market · Minyatür Demiryolu Serisi', outW - pad - 10, midY);
          g.strokeStyle = 'rgba(58,42,28,0.25)'; g.lineWidth = 1.5;
          g.beginPath(); g.moveTo(pad, pad + imgH + 14); g.lineTo(outW - pad, pad + imgH + 14); g.stroke();
          resolve(c.toDataURL('image/png'));
        };
        img.onerror = function () { reject(new Error('Kartpostal görüntüsü oluşturulamadı')); };
        img.src = dataUrl;
      });
    }

    /* ---------- kare döngüsü ---------- */
    function update(dt) {
      time += dt;
      if (nf !== nightTarget) {
        nf += (nightTarget - nf) * Math.min(1, dt * 5);
        if (Math.abs(nightTarget - nf) < 0.001) nf = nightTarget;
      }
      applyEnvironment();

      var i, ma, pulse;
      for (i = 0; i < markerAnims.length; i++) {
        ma = markerAnims[i]; pulse = 0.5 + 0.5 * Math.sin(time * 5.5 + ma.phase);
        ma.ringMat.opacity = 0.5 + 0.45 * pulse;
        ma.spriteMat.opacity = 0.3 + 0.55 * pulse;
        ma.g.scale.setScalar(1 + 0.09 * pulse);
      }
      if (selOutline.visible) selOutline.userData.mat.opacity = 0.62 + 0.36 * Math.sin(time * 6);

      if (fireflyGroup.visible) {
        for (i = 0; i < fireflyGroup.children.length; i++) {
          var sp = fireflyGroup.children[i], b = sp.userData.base;
          sp.position.set(
            b.x + Math.sin(time * b.w + b.ph) * 0.45,
            b.y + Math.sin(time * b.w * 1.7 + b.ph * 2) * 0.14,
            b.z + Math.cos(time * b.w * 0.8 + b.ph) * 0.4
          );
          var tw = 0.55 + 0.45 * Math.sin(time * 3 + b.ph * 3);
          sp.scale.setScalar(0.1 + 0.09 * tw);
        }
      }

      if (currentPath) {
        if (running) trainS = (trainS + speed * dt) % currentPath.length;
        updateTrainVisuals();
      }
      renderer.render(scene, camera);
    }

    function getTrainInfo() {
      return {
        running: running, s: trainS, mode: running ? 'running' : 'idle',
        pos: { x: vehicles[0].group.position.x, z: vehicles[0].group.position.z },
        locoVisible: vehicles[0].group.visible,
        wagonVisible: vehicles.length > 1 ? vehicles[1].group.visible : false,
        tunnelGlow: lastTunnelGlow, pathLength: currentPath ? currentPath.length : 0
      };
    }

    resize();
    applyEnvironment();

    return {
      setModel: setModel, setPath: setPath, setMarkers: setMarkers,
      setSelected: setSelected, setHover: setHover,
      setNight: setNight, startRun: startRun, stopRun: stopRun,
      update: update, resize: resize, pickCell: pickCell, cellToScreen: cellToScreen,
      renderPostcard: renderPostcard, getTrainInfo: getTrainInfo,
      renderer: renderer, scene: scene, camera: camera
    };
  }

  window.TrainScene = { create: create };
})();
