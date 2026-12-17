/* Masaüstü Tren Atölyesi — ray grafiği, kapalı hat çözümü ve hat geometrisi.
   Tarayıcıda window.TrackCore, Node testlerinde module.exports olarak çalışır.
   Koordinatlar: x sağ, z aşağı (ekranın üstünden bakış). Hücre ölçüsü 1 birim. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(); }
  else { root.TrackCore = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DIRS = { N: { dx: 0, dz: -1 }, E: { dx: 1, dz: 0 }, S: { dx: 0, dz: 1 }, W: { dx: -1, dz: 0 } };
  var CW = ['N', 'E', 'S', 'W'];               // saat yönü: N -> E -> S -> W
  var OPP = { N: 'S', S: 'N', E: 'W', W: 'E' };
  var SIDE_MID = { N: { x: 0, z: -0.5 }, S: { x: 0, z: 0.5 }, E: { x: 0.5, z: 0 }, W: { x: -0.5, z: 0 } };
  var CURVE_RADIUS = 0.5;                      // viraj yay yarıçapı (hücre köşesinde merkez)
  var CURVE_LENGTH = CURVE_RADIUS * Math.PI / 2;
  var READY_W = 9, READY_H = 7;
  var PIECE_TYPES = ['straight', 'curve', 'station', 'tunnel', 'bridge'];

  function normRot(r) { return ((r % 4) + 4) % 4; }
  function opposite(d) { return OPP[d]; }
  function rotateDir(d, k) { return CW[(CW.indexOf(d) + normRot(k)) % 4]; }

  /* Parçanın iki bağlantı yönü (dünya yönleri). Düz türevleri N-S, viraj S-E tabanlıdır. */
  function pieceDirs(type, rot) {
    var base = (type === 'curve') ? ['S', 'E'] : ['N', 'S'];
    var k = normRot(rot);
    return [rotateDir(base[0], k), rotateDir(base[1], k)];
  }

  /* (x,z) noktasını saat yönünde 90*k derece döndürür: (x,z) -> (-z, x) */
  function rotatePointXZ(x, z, k) {
    var n = normRot(k), i, t;
    for (i = 0; i < n; i++) { t = -z; z = x; x = t; }
    return { x: x, z: z };
  }

  function cellCenterXZ(x, z, W, H) { return { x: x - (W - 1) / 2, z: z - (H - 1) / 2 }; }

  function cellKey(x, z) { return x + ',' + z; }

  /* ---------- Model ---------- */

  function TrackModel(W, H, pieces) {
    this.W = W; this.H = H;
    this.cells = new Map();
    if (pieces) {
      for (var i = 0; i < pieces.length; i++) {
        var p = pieces[i];
        if (PIECE_TYPES.indexOf(p.type) === -1) continue;
        this.cells.set(cellKey(p.x, p.z), { x: p.x, z: p.z, type: p.type, rot: normRot(p.rot || 0) });
      }
    }
  }

  TrackModel.prototype.inside = function (x, z) { return x >= 0 && z >= 0 && x < this.W && z < this.H; };
  TrackModel.prototype.at = function (x, z) { return this.cells.get(cellKey(x, z)) || null; };
  TrackModel.prototype.place = function (x, z, type, rot) {
    if (!this.inside(x, z) || PIECE_TYPES.indexOf(type) === -1) return null;
    var p = { x: x, z: z, type: type, rot: normRot(rot) };
    this.cells.set(cellKey(x, z), p);
    return p;
  };
  TrackModel.prototype.remove = function (x, z) {
    var k = cellKey(x, z), had = this.cells.has(k);
    this.cells.delete(k);
    return had;
  };
  TrackModel.prototype.list = function () { return Array.from(this.cells.values()); };
  TrackModel.prototype.serialize = function () {
    return { v: 1, W: this.W, H: this.H, pieces: this.list().map(function (p) { return { x: p.x, z: p.z, type: p.type, rot: p.rot }; }) };
  };
  TrackModel.fromJSON = function (json) {
    if (!json || !Array.isArray(json.pieces)) return null;
    var W = json.W || READY_W, H = json.H || READY_H;
    return new TrackModel(W, H, json.pieces.filter(function (p) { return p && p.x >= 0 && p.z >= 0 && p.x < W && p.z < H; }));
  };

  /* Bir parçanın bir kenarının komşusuyla bağlantı durumu */
  TrackModel.prototype.sideNeighbor = function (p, dir) {
    var d = DIRS[dir];
    var nb = this.at(p.x + d.dx, p.z + d.dz);
    if (!nb) return { connected: false, neighbor: null };
    var nd = pieceDirs(nb.type, nb.rot);
    return { connected: nd.indexOf(OPP[dir]) !== -1, neighbor: nb };
  };

  /* Masadaki tüm kopuk (komşusuz) ray uçları */
  TrackModel.prototype.openEnds = function () {
    var out = [], self = this;
    this.cells.forEach(function (p) {
      pieceDirs(p.type, p.rot).forEach(function (d) {
        if (!self.sideNeighbor(p, d).connected) out.push({ x: p.x, z: p.z, dir: d });
      });
    });
    return out;
  };

  /* İstasyon parçasından çıkıp diğer ucundan istasyona dönen yürüyüş */
  TrackModel.prototype._walk = function (station, exitSide, entrySide) {
    var steps = [{ piece: station, entry: entrySide, exit: exitSide }];
    var visited = new Set([cellKey(station.x, station.z)]);
    var cur = station, curExit = exitSide, guard = 0;
    while (guard++ < 1000) {
      var d = DIRS[curExit];
      var broken = { x: cur.x, z: cur.z, dir: curExit };
      var nb = this.at(cur.x + d.dx, cur.z + d.dz);
      var needed = OPP[curExit];
      if (!nb) return { ok: false, brokenAt: broken, steps: steps, startSide: exitSide };
      var nd = pieceDirs(nb.type, nb.rot);
      if (nd.indexOf(needed) === -1) return { ok: false, brokenAt: broken, steps: steps, startSide: exitSide };
      if (nb === station) {
        if (needed === entrySide) return { ok: true, steps: steps, startSide: exitSide, endSide: entrySide };
        return { ok: false, brokenAt: broken, steps: steps, startSide: exitSide };
      }
      if (visited.has(cellKey(nb.x, nb.z))) return { ok: false, brokenAt: broken, steps: steps, startSide: exitSide };
      visited.add(cellKey(nb.x, nb.z));
      var other = (nd[0] === needed) ? nd[1] : nd[0];
      steps.push({ piece: nb, entry: needed, exit: other });
      cur = nb; curExit = other;
    }
    return { ok: false, brokenAt: null, steps: steps, startSide: exitSide };
  };

  /* Hat analizi: istasyon var mı, istasyondan başlayıp ona dönen kapalı bir hat var mı? */
  TrackModel.prototype.analyze = function () {
    var station = null;
    this.cells.forEach(function (p) { if (!station && p.type === 'station') station = p; });
    if (!station) {
      return { valid: false, reason: 'no-station', loop: null, openEnds: this.openEnds(), brokenAt: null };
    }
    var sDirs = pieceDirs('station', station.rot);
    var best = null, i, res;
    for (i = 0; i < 2; i++) {
      res = this._walk(station, sDirs[i], sDirs[1 - i]);
      if (res.ok) { best = res; break; }
      if (!best) best = res;
    }
    if (best && best.ok) {
      return {
        valid: true, reason: null, openEnds: this.openEnds(), brokenAt: null,
        loop: { steps: best.steps, startSide: best.startSide, endSide: best.endSide }
      };
    }
    return { valid: false, reason: 'open', loop: null, openEnds: this.openEnds(), brokenAt: best ? best.brokenAt : null };
  };

  /* ---------- Hat geometrisi (dünya XZ, hücre merkezleri ortalanmış) ---------- */

  function lineSeg(p0, p1) {
    var dx = p1.x - p0.x, dz = p1.z - p0.z, len = Math.sqrt(dx * dx + dz * dz) || 1e-9;
    var tx = dx / len, tz = dz / len;
    return {
      kind: 'straight', length: len,
      at: function (s, out) {
        var t = Math.max(0, Math.min(1, s / len));
        out.x = p0.x + dx * t; out.z = p0.z + dz * t; out.tx = tx; out.tz = tz;
        return out;
      }
    };
  }

  /* Tek parçanın giriş kenarından çıkış kenarına merkez çizgisi */
  function pieceSegment(step, W, H) {
    var p = step.piece, type = p.type, rot = normRot(p.rot);
    var c = cellCenterXZ(p.x, p.z, W, H);
    var localEntry = rotateDir(step.entry, 4 - rot); // giriş kenarının taban (rot=0) karşılığı

    if (type === 'curve') {
      var forward = (localEntry === 'S');            // tabanda S -> E yönü: a 180° -> 270°
      var a0 = forward ? Math.PI : 1.5 * Math.PI;
      var a1 = forward ? 1.5 * Math.PI : Math.PI;
      var sgn = a1 > a0 ? 1 : -1;
      var len = CURVE_LENGTH;
      return {
        kind: 'curve', length: len,
        at: function (s, out) {
          var t = Math.max(0, Math.min(1, s / len));
          var a = a0 + (a1 - a0) * t;
          var lx = 0.5 + CURVE_RADIUS * Math.cos(a);
          var lz = 0.5 + CURVE_RADIUS * Math.sin(a);
          var rp = rotatePointXZ(lx, lz, rot);
          out.x = c.x + rp.x; out.z = c.z + rp.z;
          var dxda = -CURVE_RADIUS * Math.sin(a) * sgn;
          var dzda = CURVE_RADIUS * Math.cos(a) * sgn;
          var rd = rotatePointXZ(dxda, dzda, rot);
          var tl = Math.sqrt(rd.x * rd.x + rd.z * rd.z) || 1e-9;
          out.tx = rd.x / tl; out.tz = rd.z / tl;
          return out;
        }
      };
    }

    // düz türevleri: N <-> S
    var a = SIDE_MID[localEntry];                    // N ya da S (rot=0)
    var b = SIDE_MID[localEntry === 'N' ? 'S' : 'N'];
    var pa = rotatePointXZ(a.x, a.z, rot), pb = rotatePointXZ(b.x, b.z, rot);
    return lineSeg({ x: c.x + pa.x, z: c.z + pa.z }, { x: c.x + pb.x, z: c.z + pb.z });
  }

  /* Kapalı hattın tamamı: istasyon merkezinden çıkış, parçalar, istasyon merkezine dönüş.
     s = 0 istasyon merkezidir. Dönen nesne: {segments, length, tunnels, stationCell, steps} */
  function buildLoopPath(model, loop) {
    if (!loop || !loop.steps || !loop.steps.length) return null;
    var W = model.W, H = model.H, steps = loop.steps, i;
    var station = steps[0].piece;
    var sc = cellCenterXZ(station.x, station.z, W, H);

    // side zaten DÜNYA yönü (pieceDirs çıktısı); kenar orta noktası hücre merkezinden o yönde 0.5 uzakta.
    function sideWorld(piece, side) {
      var c = cellCenterXZ(piece.x, piece.z, W, H);
      var m = SIDE_MID[side];
      return { x: c.x + m.x, z: c.z + m.z };
    }

    var segs = [];
    segs.push(lineSeg({ x: sc.x, z: sc.z }, sideWorld(station, steps[0].exit)));
    for (i = 1; i < steps.length; i++) segs.push(pieceSegment(steps[i], W, H));
    segs.push(lineSeg(sideWorld(station, steps[0].entry), { x: sc.x, z: sc.z }));

    var total = 0, tunnels = [];
    for (i = 0; i < segs.length; i++) { segs[i].s0 = total; total += segs[i].length; segs[i].s1 = total; }
    for (i = 1; i < steps.length; i++) {
      if (steps[i].piece.type === 'tunnel') {
        tunnels.push({ s0: segs[i].s0, s1: segs[i].s1, cell: { x: steps[i].piece.x, z: steps[i].piece.z } });
      }
    }
    return {
      segments: segs, length: total, tunnels: tunnels,
      stationCell: { x: station.x, z: station.z }, steps: steps
    };
  }

  /* Hat üzerinde s mesafesindeki nokta + teğet (kapalı: s uzunluğa göre sarılır) */
  function pathAt(path, s, out) {
    out = out || {};
    var L = path.length;
    s = ((s % L) + L) % L;
    var segs = path.segments, seg = segs[segs.length - 1], i;
    for (i = 0; i < segs.length; i++) {
      if (s < segs[i].s1 || i === segs.length - 1) { seg = segs[i]; break; }
    }
    var local = s - seg.s0;
    if (local < 0) local = 0;
    if (local > seg.length) local = seg.length;
    return seg.at(local, out);
  }

  /* Açılışta hazır parkur: küçük istasyon (alt kenar), tünel (üst kenar), köprü (sağ kenar).
     Döngü: istasyon -> doğu -> köprü -> kuzey -> tünel -> batı -> güney -> istasyon. */
  function readyPieces() {
    return [
      { x: 1, z: 1, type: 'curve', rot: 0 },     // S + E
      { x: 2, z: 1, type: 'straight', rot: 1 },
      { x: 3, z: 1, type: 'straight', rot: 1 },
      { x: 4, z: 1, type: 'tunnel', rot: 1 },
      { x: 5, z: 1, type: 'straight', rot: 1 },
      { x: 6, z: 1, type: 'straight', rot: 1 },
      { x: 7, z: 1, type: 'curve', rot: 1 },     // W + S
      { x: 7, z: 2, type: 'bridge', rot: 0 },
      { x: 7, z: 3, type: 'straight', rot: 0 },
      { x: 7, z: 4, type: 'straight', rot: 0 },
      { x: 7, z: 5, type: 'curve', rot: 2 },     // N + W
      { x: 6, z: 5, type: 'straight', rot: 1 },
      { x: 5, z: 5, type: 'straight', rot: 1 },
      { x: 4, z: 5, type: 'station', rot: 1 },
      { x: 3, z: 5, type: 'straight', rot: 1 },
      { x: 2, z: 5, type: 'straight', rot: 1 },
      { x: 1, z: 5, type: 'curve', rot: 3 },     // E + N
      { x: 1, z: 4, type: 'straight', rot: 0 },
      { x: 1, z: 3, type: 'straight', rot: 0 },
      { x: 1, z: 2, type: 'straight', rot: 0 }
    ];
  }

  return {
    DIRS: DIRS, OPP: OPP, CW: CW, SIDE_MID: SIDE_MID, PIECE_TYPES: PIECE_TYPES,
    CURVE_RADIUS: CURVE_RADIUS, CURVE_LENGTH: CURVE_LENGTH,
    READY_W: READY_W, READY_H: READY_H,
    normRot: normRot, opposite: opposite, rotateDir: rotateDir, pieceDirs: pieceDirs,
    rotatePointXZ: rotatePointXZ, cellCenterXZ: cellCenterXZ,
    TrackModel: TrackModel, buildLoopPath: buildLoopPath, pathAt: pathAt,
    readyPieces: readyPieces
  };
}));
