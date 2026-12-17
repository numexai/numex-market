/* Masaüstü Tren Atölyesi — durum, arayüz, etkileşim, kayıt, kartpostal indirme. */
(function () {
  'use strict';
  var TC = window.TrackCore;
  var KEY = 'masaustu-tren-atolyesi-v1';
  var W = TC.READY_W, H = TC.READY_H;
  var DOWNLOAD_NAME = 'masaustu-tren-atolyesi-kartpostal.png';
  var TOOL_LABEL = { straight: 'Düz ray', curve: 'Viraj', station: 'İstasyon', tunnel: 'Tünel', bridge: 'Köprü', remove: 'Kaldır' };

  function $(id) { return document.getElementById(id); }
  var canvas = $('scene');
  var elStatus = $('status'), elHint = $('hint');
  var btnNight = $('btnNight'), nightLabel = $('nightLabel');
  var btnPostcard = $('btnPostcard'), btnRun = $('btnRun'), runLabel = $('runLabel');
  var btnRotate = $('btnRotate'), btnReady = $('btnReady'), btnBlank = $('btnBlank');
  var palette = document.querySelector('.palette');

  var scene3d = window.TrainScene.create(canvas, { W: W, H: H });

  var state = { model: null, tool: null, rot: 0, sel: null, night: false, running: false, path: null, analysis: null };
  var toastMsg = null, toastTimer = null;

  function readyModel() { return new TC.TrackModel(W, H, TC.readyPieces()); }
  function blankModel() { return new TC.TrackModel(W, H, []); }

  /* ---------- kayıt (tarayıcı içi, localStorage) ---------- */
  function save() {
    try {
      var s = state.model.serialize();
      s.night = state.night;
      s.savedAt = Date.now();
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch (e) { /* depolama kapalıysa sessizce geç */ }
  }
  function loadSaved() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return null;
      var j = JSON.parse(raw);
      if (!j || !Array.isArray(j.pieces)) return null;
      j.W = W; j.H = H;
      var m = TC.TrackModel.fromJSON(j);
      if (!m) return null;
      if (j.night) state.night = true;
      return m;
    } catch (e) { return null; }
  }

  /* ---------- durum yazısı / ipucu ---------- */
  function baseStatus() {
    if (state.running) return { text: 'Tren istasyon turunda — raya oturmuş gidiyor.', kind: 'ok' };
    var a = state.analysis;
    if (!a) return { text: '', kind: '' };
    if (a.valid) {
      var extra = a.openEnds.length ? ' (hat dışında ' + a.openEnds.length + ' kopuk uç kalmış)' : '';
      return { text: 'Hat kapalı ve istasyona bağlı — tren hazır.' + extra, kind: 'ok' };
    }
    if (a.reason === 'no-station') return { text: 'Geçersiz: istasyon yok. Bir istasyon parçası koy.', kind: 'bad' };
    return { text: 'Geçersiz hat — ' + a.openEnds.length + ' kopuk uç masada kırmızı işaretli.', kind: 'bad' };
  }
  function renderStatus() {
    var s = toastMsg ? { text: toastMsg.text, kind: toastMsg.kind || '' } : baseStatus();
    elStatus.textContent = s.text;
    elStatus.className = 'status' + (s.kind ? ' ' + s.kind : '') + (toastMsg ? ' toast' : '');
  }
  function toast(text, kind, ms) {
    toastMsg = { text: text, kind: kind || '' };
    renderStatus();
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastMsg = null; renderStatus(); }, ms || 2600);
  }

  function updateHint() {
    var t;
    if (state.tool === 'remove') t = 'Kaldır seçili: masada sökmek istediğin parçaya dokun.';
    else if (state.tool) t = '“' + TOOL_LABEL[state.tool] + '” seçili — boş hücreye dokun: parça yerleşir, komşu uca göre döner. Aynı parçaya tekrar dokunmak onu çevirir.';
    else if (state.sel) t = 'Parça seçili — Döndür ile çevir; sökmek için Kaldır aracını seçip parçaya dokun.';
    else t = 'Katalogdan parça seç, masadaki hücreye dokun. Ray uçları pirinç plakalarla görünür; kopuk uçlar kırmızı işaretlenir.';
    elHint.textContent = t;
  }

  function updatePalette() {
    var btns = palette.querySelectorAll('[data-tool]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute('aria-pressed', state.tool === btns[i].getAttribute('data-tool') ? 'true' : 'false');
    }
  }
  function updateRunButton() {
    btnRun.setAttribute('aria-pressed', state.running ? 'true' : 'false');
    runLabel.textContent = state.running ? 'Durdur' : 'Treni çalıştır';
    btnRun.querySelector('.run-ico').textContent = state.running ? '■' : '▶';
  }

  /* ---------- model değişince sahneyi tazele ---------- */
  function refresh() {
    if (state.running) { state.running = false; scene3d.stopRun(); updateRunButton(); }
    scene3d.setModel(state.model);
    state.analysis = state.model.analyze();
    state.path = state.analysis.valid ? TC.buildLoopPath(state.model, state.analysis.loop) : null;
    scene3d.setPath(state.path);
    scene3d.setMarkers(state.analysis.valid ? [] : state.analysis.openEnds);
    if (state.sel && !state.model.at(state.sel.x, state.sel.z)) state.sel = null;
    scene3d.setSelected(state.sel);
    renderStatus(); updateHint(); updatePalette(); save();
  }

  /* ---------- akıllı yön: boş hücreye koyarken komşu açık uçlara bağlanan rotasyon ---------- */
  function bestRotation(x, z, type) {
    var best = state.rot, bestScore = -Infinity;
    var D = TC.DIRS, OPP = TC.OPP;
    for (var r = 0; r < 4; r++) {
      var dirs = TC.pieceDirs(type, r), score = 0;
      for (var i = 0; i < 2; i++) {
        var d = dirs[i], nx = x + D[d].dx, nz = z + D[d].dz;
        if (nx < 0 || nz < 0 || nx >= W || nz >= H) { score -= 0.6; continue; }
        var nb = state.model.at(nx, nz);
        if (!nb) continue;
        if (TC.pieceDirs(nb.type, nb.rot).indexOf(OPP[d]) !== -1) score += 1;
        else score -= 0.3;
      }
      // eşitlikte mevcut yöne yakın olanı seç
      var diff = Math.min((r - state.rot + 4) % 4, (state.rot - r + 4) % 4) * 0.01;
      if (score - diff > bestScore) { bestScore = score - diff; best = r; }
    }
    return bestScore <= 0 ? state.rot : best;
  }

  function selectCell(cell) {
    state.sel = cell ? { x: cell.x, z: cell.z } : null;
    scene3d.setSelected(state.sel);
    updateHint();
  }

  /* ---------- hücreye dokunma ---------- */
  function handleTap(clientX, clientY) {
    var cell = scene3d.pickCell(clientX, clientY);
    if (!cell) { if (state.sel) selectCell(null); return; }
    var existing = state.model.at(cell.x, cell.z);

    if (state.tool === 'remove') {
      if (existing) {
        state.model.remove(cell.x, cell.z);
        state.sel = null;
        refresh();
        if (state.analysis.valid) toast('Parça kaldırıldı.', '', 1600);
        else if (state.analysis.reason === 'no-station') toast('Geçersiz: istasyon kaldırıldı — tren çalışamaz.', 'bad', 3400);
        else toast('Geçersiz hat — ' + state.analysis.openEnds.length + ' kopuk uç masada kırmızı işaretli.', 'bad', 3400);
      } else {
        toast('Bu hücrede parça yok.', '', 1400);
      }
      return;
    }

    if (state.tool) {
      if (existing && existing.type === state.tool) {
        state.model.place(cell.x, cell.z, existing.type, (existing.rot + 1) % 4);
        state.sel = { x: cell.x, z: cell.z };
        refresh();
        toast('Parça döndürüldü.', '', 1400);
        return;
      }
      var rot = bestRotation(cell.x, cell.z, state.tool);
      state.model.place(cell.x, cell.z, state.tool, rot);
      state.rot = rot;
      state.sel = { x: cell.x, z: cell.z };
      refresh();
      return;
    }

    if (existing) {
      if (state.sel && state.sel.x === cell.x && state.sel.z === cell.z) selectCell(null);
      else selectCell(cell);
    } else if (state.sel) {
      selectCell(null);
    }
  }

  /* ---------- tren ---------- */
  function onRun() {
    if (state.running) {
      state.running = false;
      scene3d.stopRun();
      updateRunButton(); renderStatus();
      toast('Tren durdu; istasyon turunda bekliyor.', '', 1800);
      return;
    }
    var a = state.model.analyze();
    state.analysis = a;
    if (!a.valid) {
      state.running = false;
      state.path = null;
      scene3d.setPath(null);
      scene3d.setMarkers(a.openEnds);
      updateRunButton();
      if (a.reason === 'no-station') toast('Tren çalışamaz: masada istasyon yok.', 'bad', 3200);
      else toast('Tren çalışamaz: hat kapalı değil — kopuk uçlar kırmızı işaretli.', 'bad', 3200);
      renderStatus();
      return;
    }
    if (!state.path) {
      state.path = TC.buildLoopPath(state.model, a.loop);
      scene3d.setPath(state.path);
      scene3d.setMarkers([]);
    }
    scene3d.startRun();
    state.running = true;
    updateRunButton(); renderStatus();
    toast('Tren yola çıktı — istasyon turunda.', 'ok', 2000);
  }

  /* ---------- döndür ---------- */
  function onRotate() {
    if (state.sel) {
      var p = state.model.at(state.sel.x, state.sel.z);
      if (p) {
        var nr = (p.rot + 1) % 4;
        state.model.place(p.x, p.z, p.type, nr);
        state.rot = nr;
        refresh();
        toast('Parça döndürüldü (' + nr * 90 + '°).', '', 1400);
        return;
      }
    }
    state.rot = (state.rot + 1) % 4;
    toast('Sıradaki parçanın yönü değişti (' + state.rot * 90 + '°).', '', 1400);
  }

  /* ---------- gece / gündüz ---------- */
  function applyNight(instant) {
    scene3d.setNight(state.night, instant);
    document.body.classList.toggle('night', state.night);
    nightLabel.textContent = state.night ? 'Gündüz' : 'Gece';
    btnNight.setAttribute('aria-pressed', state.night ? 'true' : 'false');
    btnNight.setAttribute('aria-label', state.night ? 'Gündüz moduna geç' : 'Gece moduna geç');
  }
  function onNight() {
    state.night = !state.night;
    applyNight(false);
    save();
    if (state.night) toast('Gece oldu — tünelde tren görünmez; çıkışta önce far ışığı belirir.', '', 3200);
    else toast('Gündüz oldu.', '', 1500);
  }

  /* ---------- kartpostal ---------- */
  function downloadDataUrl(dataUrl, name) {
    var a = document.createElement('a');
    a.href = dataUrl; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
  }
  var postcardBusy = false;
  function onPostcard() {
    if (postcardBusy) return;
    postcardBusy = true; btnPostcard.disabled = true;
    scene3d.renderPostcard({ title: 'Masaüstü Tren Atölyesi', subtitle: 'Numex Market · Minyatür Demiryolu Serisi' })
      .then(function (url) {
        window.__postcardLast = url;      // inceleme/test kancası
        downloadDataUrl(url, DOWNLOAD_NAME);
        toast('Kartpostal indirildi: ' + DOWNLOAD_NAME, 'ok', 3200);
      })
      .catch(function (err) {
        console.error(err);
        toast('Kartpostal oluşturulamadı.', 'bad', 2800);
      })
      .then(function () { postcardBusy = false; btnPostcard.disabled = false; });
  }

  /* ---------- boş masa / hazır parkur ---------- */
  function onBlank() {
    if (!state.model.list().length) { toast('Masa zaten boş.', '', 1400); return; }
    state.model = blankModel(); state.sel = null; state.tool = null; state.rot = 0;
    refresh();
    toast('Boş masa hazır — katalogdan parça seçip hücrelere yerleştir.', '', 2800);
  }
  function onReady() {
    state.model = readyModel(); state.sel = null; state.tool = null; state.rot = 0;
    refresh();
    toast('Hazır parkur yüklendi: istasyon, tünel ve köprü.', '', 2400);
  }

  /* ---------- olaylar ---------- */
  palette.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('[data-tool]') : null;
    if (!btn) return;
    var tool = btn.getAttribute('data-tool');
    state.tool = (state.tool === tool) ? null : tool;
    if (state.sel) { state.sel = null; scene3d.setSelected(null); }
    updatePalette(); updateHint();
  });

  var down = null;
  canvas.addEventListener('pointerdown', function (e) {
    down = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  canvas.addEventListener('pointercancel', function () { down = null; });
  canvas.addEventListener('pointerup', function (e) {
    if (!down || down.id !== e.pointerId) return;
    var dx = e.clientX - down.x, dy = e.clientY - down.y;
    down = null;
    if (dx * dx + dy * dy > 144) return;      // sürükleme sayılır, dokunma değil
    handleTap(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointermove', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    var cell = scene3d.pickCell(e.clientX, e.clientY);
    scene3d.setHover(cell ? { x: cell.x, z: cell.z } : null);
    canvas.style.cursor = cell ? 'pointer' : 'default';
  });
  canvas.addEventListener('pointerleave', function () { scene3d.setHover(null); });

  btnRun.addEventListener('click', onRun);
  btnRotate.addEventListener('click', onRotate);
  btnNight.addEventListener('click', onNight);
  btnPostcard.addEventListener('click', onPostcard);
  btnBlank.addEventListener('click', onBlank);
  btnReady.addEventListener('click', onReady);

  window.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key;
    if (k === 'r' || k === 'R') { onRotate(); }
    else if (k === 'Escape') { if (state.tool || state.sel) { state.tool = null; state.sel = null; scene3d.setSelected(null); updatePalette(); updateHint(); } }
  });

  window.addEventListener('resize', function () { scene3d.resize(); });

  /* ---------- kare döngüsü ---------- */
  var last = 0;
  function tick(now) {
    if (!last) last = now;
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    scene3d.update(dt);
    requestAnimationFrame(tick);
  }

  /* ---------- başlat ---------- */
  var hadSaved = null;
  (function init() {
    var saved = loadSaved();
    hadSaved = saved;
    state.model = saved || readyModel();
    applyNight(true);
    refresh();
    updateRunButton();
    scene3d.resize();
    requestAnimationFrame(function (t) { last = t; scene3d.update(0); requestAnimationFrame(tick); });
    toast(saved ? 'Kayıtlı düzenin geri yüklendi.' : 'Hazır parkur yüklendi — “Treni çalıştır”a bas ya da parkuru değiştir.', 'ok', 4200);
  })();

  /* ---------- inceleme / test kancası ---------- */
  window.__atolye = {
    scene3d: scene3d,
    getInfo: function () {
      var t = scene3d.getTrainInfo();
      return {
        valid: !!(state.analysis && state.analysis.valid),
        reason: state.analysis ? state.analysis.reason : null,
        openEnds: state.analysis ? state.analysis.openEnds.map(function (e) { return e.x + ',' + e.z + e.dir; }) : [],
        pieces: state.model.list().length,
        tool: state.tool, selected: state.sel, night: state.night,
        running: state.running, train: t,
        status: elStatus.textContent
      };
    },
    cellToScreen: function (x, z) { return scene3d.cellToScreen(x, z); },
    rotate: onRotate,
    postcardDataUrl: function () {
      return scene3d.renderPostcard({ title: 'Masaüstü Tren Atölyesi', subtitle: 'Numex Market · Minyatür Demiryolu Serisi' });
    }
  };
})();
