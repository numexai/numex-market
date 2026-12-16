/* Işık Atölyesi — arayüz: SVG sahneyi kurar, motor.js'ten gelen durumu çizer. */
(function () {
  'use strict';

  var M = window.IsikMotoru;
  if (!M) return;

  var NS = 'http://www.w3.org/2000/svg';
  var HUCRE = 100;
  var SUTUN = M.IZGARA.cols; // 9
  var SATIR = M.IZGARA.rows; // 7

  var depo = null;
  try { depo = window.localStorage; } catch (e) { depo = null; }
  var oyun = M.oyunYarat(M.BOLUMLER, depo);

  var svg = document.getElementById('sahne');
  var hamleEl = document.getElementById('hamle');
  var bolumAdEl = document.getElementById('bolum-ad');
  var durumEl = document.getElementById('durum');
  var geriAlBtn = document.getElementById('geri-al');
  var yenidenBtn = document.getElementById('yeniden');
  var bolumlerBtn = document.getElementById('bolum-sec-btn');
  var panelEl = document.getElementById('bolum-panel');
  var panelListeEl = document.getElementById('bolum-liste');
  var panelKapatBtn = document.getElementById('panel-kapat');

  var katman = {};
  var aynaEls = [];
  var hedefEls = [];
  var pencerePanelleri = [];
  var bolumAynalari = [];
  var isinEl = null, isinCekirdek = null, isinUcu = null, isikLekesi = null;
  var oncekiBolumId = null;

  /* ---------- küçük yardımcılar ---------- */

  function el(ad, ozellikler, ebeveyn) {
    var e = document.createElementNS(NS, ad);
    if (ozellikler) {
      for (var k in ozellikler) {
        if (Object.prototype.hasOwnProperty.call(ozellikler, k)) e.setAttribute(k, ozellikler[k]);
      }
    }
    if (ebeveyn) ebeveyn.appendChild(e);
    return e;
  }

  function bosalt(g) {
    while (g.firstChild) g.removeChild(g.firstChild);
  }

  function bolumBul(id) {
    for (var i = 0; i < M.BOLUMLER.length; i++) if (M.BOLUMLER[i].id === id) return M.BOLUMLER[i];
    return M.BOLUMLER[0];
  }

  /* ---------- sahne iskeleti ---------- */

  function sahneKur() {
    var defs = el('defs', null, svg);

    var ceviz = el('linearGradient', { id: 'ceviz', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el('stop', { offset: 0, 'stop-color': '#3b2515' }, ceviz);
    el('stop', { offset: 0.55, 'stop-color': '#2a1a0f' }, ceviz);
    el('stop', { offset: 1, 'stop-color': '#1c110a' }, ceviz);

    var piring = el('linearGradient', { id: 'piring', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el('stop', { offset: 0, 'stop-color': '#e9c87e' }, piring);
    el('stop', { offset: 0.5, 'stop-color': '#b08a3e' }, piring);
    el('stop', { offset: 1, 'stop-color': '#7a5820' }, piring);

    var leke = el('radialGradient', { id: 'isik-lekesi', cx: '50%', cy: '50%', r: '50%' }, defs);
    el('stop', { id: 'leke-0', offset: 0, 'stop-color': '#ffe9a8', 'stop-opacity': 0.85 }, leke);
    el('stop', { id: 'leke-1', offset: 0.55, 'stop-color': '#ffe9a8', 'stop-opacity': 0.3 }, leke);
    el('stop', { offset: 1, 'stop-color': '#ffe9a8', 'stop-opacity': 0 }, leke);

    var kaynakIsik = el('radialGradient', { id: 'kaynak-isik' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff7d6' }, kaynakIsik);
    el('stop', { offset: 0.5, 'stop-color': '#ffd978' }, kaynakIsik);
    el('stop', { offset: 1, 'stop-color': '#c98a2a' }, kaynakIsik);

    var isinParla = el('filter', { id: 'isin-parla', x: '-20%', y: '-20%', width: '140%', height: '140%' }, defs);
    el('feGaussianBlur', { stdDeviation: 7, result: 'b' }, isinParla);
    var m1 = el('feMerge', null, isinParla);
    el('feMergeNode', { in: 'b' }, m1);
    el('feMergeNode', { in: 'SourceGraphic' }, m1);

    var camParla = el('filter', { id: 'cam-parla', x: '-40%', y: '-40%', width: '180%', height: '180%' }, defs);
    el('feGaussianBlur', { stdDeviation: 5, result: 'b' }, camParla);
    var m2 = el('feMerge', null, camParla);
    el('feMergeNode', { in: 'b' }, m2);
    el('feMergeNode', { in: 'SourceGraphic' }, m2);

    var damar = el('pattern', { id: 'damar', width: 180, height: 34, patternUnits: 'userSpaceOnUse' }, defs);
    el('path', { d: 'M0 8 C45 2 90 14 135 8 S180 4 180 8', fill: 'none', stroke: '#000', 'stroke-opacity': 0.16, 'stroke-width': 1.4 }, damar);
    el('path', { d: 'M0 24 C50 30 100 18 180 24', fill: 'none', stroke: '#000', 'stroke-opacity': 0.12, 'stroke-width': 1.2 }, damar);

    /* zemin */
    el('rect', { x: -30, y: -96, width: 960, height: 830, fill: '#120a05' }, svg);

    /* üstteki vitray pencere şeridi (bölüm bitince renklenir) */
    var peng = el('g', { id: 'pencere' }, svg);
    el('rect', { x: 20, y: -86, width: 860, height: 58, rx: 8, fill: '#1a1109', stroke: 'url(#piring)', 'stroke-width': 3 }, peng);
    var renkler = ['#e8645a', '#f0b545', '#5ec8f2', '#72d08e', '#b78cf5', '#ff8ab0', '#f2d16b', '#5ea9f2'];
    var panelW = (860 - 16) / 8;
    for (var i = 0; i < 8; i++) {
      var px = 28 + i * panelW + 2;
      var p = el('rect', { x: px, y: -79, width: panelW - 4, height: 44, rx: 3, fill: '#1b2730', stroke: '#3a2a16', 'stroke-width': 1.5, class: 'pencere-cam' }, peng);
      p.style.setProperty('--cam', renkler[i]);
      pencerePanelleri.push(p);
    }

    /* masa tahtası: koyu ceviz */
    var tahta = el('g', { id: 'tahta' }, svg);
    el('rect', { x: 0, y: 0, width: SUTUN * HUCRE, height: SATIR * HUCRE, rx: 6, fill: 'url(#ceviz)' }, tahta);
    el('rect', { x: 0, y: 0, width: SUTUN * HUCRE, height: SATIR * HUCRE, rx: 6, fill: 'url(#damar)' }, tahta);
    isikLekesi = el('ellipse', { cx: 450, cy: 350, rx: 440, ry: 345, fill: 'url(#isik-lekesi)', class: 'masa-isigi' }, tahta);
    el('rect', { x: 0, y: 0, width: SUTUN * HUCRE, height: SATIR * HUCRE, rx: 6, fill: 'none', stroke: 'url(#piring)', 'stroke-width': 6 }, tahta);

    /* ince ızgara çizgileri */
    var iz = el('g', { id: 'izgara-cizgi', class: 'izgara-cizgi' }, svg);
    for (var c = 1; c < SUTUN; c++) el('line', { x1: c * HUCRE, y1: 0, x2: c * HUCRE, y2: SATIR * HUCRE }, iz);
    for (var r = 1; r < SATIR; r++) el('line', { x1: 0, y1: r * HUCRE, x2: SUTUN * HUCRE, y2: r * HUCRE }, iz);

    katman.engel = el('g', { id: 'kat-engel' }, svg);
    katman.hedef = el('g', { id: 'kat-hedef' }, svg);
    katman.kaynak = el('g', { id: 'kat-kaynak' }, svg);
    katman.ayna = el('g', { id: 'kat-ayna' }, svg);
    katman.isin = el('g', { id: 'kat-isin' }, svg);

    isinEl = el('polyline', {
      fill: 'none', stroke: '#ffd978', 'stroke-width': 5,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round',
      filter: 'url(#isin-parla)', class: 'isin-cizgi', points: ''
    }, katman.isin);
    isinCekirdek = el('polyline', {
      fill: 'none', stroke: '#fffbe8', 'stroke-width': 1.8,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.9, points: ''
    }, katman.isin);
    isinUcu = el('circle', { r: 4.5, fill: '#fffbe8', opacity: 0 }, katman.isin);

    /* toz zerreleri */
    var tozKat = el('g', { id: 'kat-toz' }, svg);
    var tozlar = [
      [80, 140, 2.2], [210, 420, 1.6], [330, 260, 2.6], [460, 120, 1.4],
      [590, 520, 2.2], [700, 180, 1.8], [830, 400, 2.4], [150, 600, 1.5],
      [380, 660, 2.0], [640, 640, 1.7], [760, 90, 1.5], [270, 40, 1.3]
    ];
    tozlar.forEach(function (t, i) {
      var d = el('circle', { cx: t[0], cy: t[1], r: t[2], class: 'toz' }, tozKat);
      d.style.animationDuration = (5.5 + (i % 5) * 1.3) + 's';
      d.style.animationDelay = (-i * 0.9) + 's';
    });
  }

  /* ---------- bölüm parçaları ---------- */

  function engelCiz(e) {
    var x = e.x * HUCRE, y = e.y * HUCRE;
    var g = el('g', null, katman.engel);
    el('rect', { x: x + 10, y: y + 12, width: 80, height: 80, rx: 6, fill: '#0d0704', opacity: 0.6 }, g);
    el('rect', { x: x + 10, y: y + 8, width: 80, height: 80, rx: 6, fill: '#3b2414', stroke: '#6b4a26', 'stroke-width': 2 }, g);
    el('rect', { x: x + 10, y: y + 8, width: 80, height: 80, rx: 6, fill: 'url(#damar)', opacity: 0.7 }, g);
    el('line', { x1: x + 20, y1: y + 26, x2: x + 80, y2: y + 26, stroke: '#8a6532', 'stroke-width': 2, opacity: 0.55 }, g);
  }

  function hedefCiz(h, i) {
    var cx = h.x * HUCRE + 50, cy = h.y * HUCRE + 50;
    var g = el('g', { class: 'hedef', 'data-indeks': i }, katman.hedef);
    el('rect', { x: cx - 38, y: cy - 38, width: 76, height: 76, rx: 7, fill: '#14202a', stroke: 'url(#piring)', 'stroke-width': 3, class: 'cam' }, g);
    /* kurşun çizgilerle dört üçgen cam */
    el('path', {
      d: 'M' + (cx - 38) + ' ' + (cy - 38) + ' L' + (cx + 38) + ' ' + (cy + 38) + ' M' + (cx + 38) + ' ' + (cy - 38) + ' L' + (cx - 38) + ' ' + (cy + 38),
      fill: 'none', stroke: '#0b1115', 'stroke-width': 2.4, class: 'cam-curuk'
    }, g);
    g.style.setProperty('--cam', h.renk);
    hedefEls.push(g);
  }

  function kaynakCiz(k) {
    var cx = k.x * HUCRE + 50, cy = k.y * HUCRE + 50;
    var g = el('g', { class: 'kaynak' }, katman.kaynak);
    el('circle', { cx: cx, cy: cy, r: 31, fill: '#2a1a0e', stroke: 'url(#piring)', 'stroke-width': 4 }, g);
    el('circle', { cx: cx, cy: cy, r: 21, fill: 'url(#kaynak-isik)' }, g);
    var y = { sag: [1, 0], sol: [-1, 0], yukari: [0, -1], asagi: [0, 1] }[k.yon];
    var dx = y[0], dy = y[1];
    var uc = [cx + dx * 42, cy + dy * 42];
    var a = [cx + dx * 30 - dy * 11, cy + dy * 30 + dx * 11];
    var b = [cx + dx * 30 + dy * 11, cy + dy * 30 - dx * 11];
    el('path', { d: 'M' + uc[0] + ' ' + uc[1] + ' L' + a[0] + ' ' + a[1] + ' L' + b[0] + ' ' + b[1] + ' Z', fill: '#ffe9a8' }, g);
  }

  function aynaCiz(a, i) {
    var cx = a.x * HUCRE + 50, cy = a.y * HUCRE + 50;
    var g = el('g', {
      class: 'ayna', tabindex: 0, role: 'button',
      'data-indeks': i, 'aria-label': 'Ayna ' + (i + 1) + '. Döndürmek için bas.'
    }, katman.ayna);
    /* taban (yuva) */
    el('circle', { cx: cx, cy: cy + 3, r: 43, fill: '#0d0704', opacity: 0.55 }, g);
    el('circle', { cx: cx, cy: cy, r: 42, fill: '#1c110a', opacity: 0.8 }, g);
    el('circle', { cx: cx, cy: cy, r: 40, class: 'ayna-taban' }, g);
    /* dönen kısım: pirinç çerçeveli ayna */
    var doner = el('g', { class: 'ayna-doner' }, g);
    el('rect', { x: cx - 42, y: cy - 11, width: 84, height: 22, rx: 11, fill: 'url(#piring)', stroke: '#5a3f1a', 'stroke-width': 1.5 }, doner);
    el('rect', { x: cx - 34, y: cy - 5, width: 68, height: 10, rx: 5, fill: '#d9eef5', opacity: 0.92 }, doner);
    el('rect', { x: cx - 27, y: cy - 3.5, width: 26, height: 4, rx: 2, fill: '#ffffff', opacity: 0.75 }, doner);
    /* tıklama alanı: hücrenin tamamı (parmakla rahat seçim) */
    el('rect', { x: a.x * HUCRE, y: a.y * HUCRE, width: HUCRE, height: HUCRE, class: 'ayna-hit' }, g);

    g.addEventListener('click', function () { aynaTikla(i); });
    g.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Spacebar') {
        ev.preventDefault();
        aynaTikla(i);
      }
    });
    aynaEls.push({ grup: g, doner: doner, aci: a.yon === '/' ? -45 : 45 });
  }

  function bolumCiz(bolum) {
    bosalt(katman.engel);
    bosalt(katman.hedef);
    bosalt(katman.kaynak);
    bosalt(katman.ayna);
    aynaEls = [];
    hedefEls = [];
    bolumAynalari = bolum.aynalar;

    (bolum.engeller || []).forEach(engelCiz);
    bolum.hedefler.forEach(hedefCiz);
    kaynakCiz(bolum.kaynak);
    bolum.aynalar.forEach(aynaCiz);
  }

  /* ---------- çizim ---------- */

  function lekeRengiAyarla(renk) {
    ['leke-0', 'leke-1'].forEach(function (id) {
      var s = document.getElementById(id);
      if (s) s.setAttribute('stop-color', renk);
    });
  }

  /* Aynanın açısını yönelime eşitler; değişim varsa 90 derece döner (CSS geçişi). */
  function aciEsitle(ae, yonelim) {
    var beklenen = yonelim === '/' ? -45 : 45;
    var fark = ((ae.aci - beklenen) % 180 + 180) % 180;
    if (fark !== 0) ae.aci += 90;
  }

  function ciz() {
    var d = oyun.durum();
    var b = bolumBul(d.bolumId);

    if (d.bolumId !== oncekiBolumId) {
      oncekiBolumId = d.bolumId;
      bolumCiz(b);
      lekeRengiAyarla(b.hedefler[0].renk);
    }

    hamleEl.textContent = String(d.hamle);
    bolumAdEl.textContent = 'Bölüm ' + d.bolumId + ' · ' + b.ad;
    geriAlBtn.disabled = !d.gecmisVar || d.cozuldu;
    svg.classList.toggle('cozuldu', d.cozuldu);

    for (var i = 0; i < aynaEls.length; i++) {
      var ae = aynaEls[i];
      var yon = d.yonelimler[i];
      aciEsitle(ae, yon);
      ae.doner.style.transform = 'rotate(' + ae.aci + 'deg)';
      ae.grup.setAttribute('aria-label', 'Ayna ' + (i + 1) + (yon === '/' ? ', sol alt–sağ üst eğik' : ', sol üst–sağ alt eğik') + '. Döndürmek için bas.');
    }

    for (var h = 0; h < hedefEls.length; h++) {
      hedefEls[h].classList.toggle('yanik', d.isin.aydinlanan.indexOf(h) !== -1);
    }

    var noktalar = d.isin.noktalar;
    var pts = noktalar.map(function (p) { return (p.x * HUCRE) + ',' + (p.y * HUCRE); }).join(' ');
    isinEl.setAttribute('points', pts);
    isinCekirdek.setAttribute('points', pts);
    isinEl.classList.toggle('dongu', d.isin.durum === 'dongu');
    var uc = noktalar[noktalar.length - 1];
    isinUcu.setAttribute('cx', uc.x * HUCRE);
    isinUcu.setAttribute('cy', uc.y * HUCRE);
    isinUcu.setAttribute('opacity', d.isin.durum === 'dongu' ? 0 : 1);

    durumCiz(d);
  }

  function durumCiz(d) {
    durumEl.innerHTML = '';
    if (d.cozuldu) {
      var son = d.bolumId === M.BOLUMLER[M.BOLUMLER.length - 1].id;
      var p = document.createElement('p');
      p.className = 'bitis-metin';
      p.textContent = son
        ? 'Vitray tamamlandı! Beş cam da ışıdı.'
        : 'Vitray ışıdı! Bölüm tamamlandı (' + d.hamle + ' hamle).';
      durumEl.appendChild(p);
      var btn = document.createElement('button');
      btn.type = 'button';
      if (!son) {
        btn.textContent = 'Sonraki bölüm →';
        btn.addEventListener('click', function () {
          if (oyun.sonrakiBolum()) ciz();
        });
      } else {
        btn.textContent = 'Baştan oyna';
        btn.addEventListener('click', function () {
          if (oyun.bolumSec(M.BOLUMLER[0].id)) ciz();
        });
      }
      durumEl.appendChild(btn);
    } else if (d.isin.durum === 'dongu') {
      var q = document.createElement('p');
      q.className = 'ipucu';
      q.textContent = 'Işın kapalı bir döngüde dönüyor — bir aynayı döndürüp çemberi kır.';
      durumEl.appendChild(q);
    }
    durumEl.hidden = durumEl.childNodes.length === 0;
  }

  /* ---------- hamleler ---------- */

  function aynaTikla(i) {
    if (oyun.aynaDondur(i)) ciz();
  }

  function geriAlTikla() {
    if (oyun.geriAl()) ciz();
  }

  function yenidenTikla() {
    oyun.yenidenBasla();
    ciz();
  }

  /* ---------- bölüm seçimi paneli ---------- */

  function panelAc() {
    var d = oyun.durum();
    panelListeEl.innerHTML = '';
    M.BOLUMLER.forEach(function (b) {
      var acik = b.id <= d.acilan;
      var coz = d.cozulen.indexOf(b.id) !== -1;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bolum-kart' + (acik ? '' : ' kilitli') + (coz ? ' cozuldu' : '') + (b.id === d.bolumId ? ' secili' : '');
      btn.disabled = !acik;
      var no = document.createElement('span'); no.className = 'no'; no.textContent = String(b.id);
      var ad = document.createElement('span'); ad.className = 'ad'; ad.textContent = b.ad;
      var durum = document.createElement('span'); durum.className = 'durum';
      durum.textContent = coz ? 'Çözüldü' : acik ? (b.id === d.bolumId ? 'Şimdi' : 'Açık') : 'Kilitli';
      btn.appendChild(no); btn.appendChild(ad); btn.appendChild(durum);
      btn.addEventListener('click', function () {
        if (oyun.bolumSec(b.id)) {
          panelKapat();
          ciz();
          if (aynaEls.length) aynaEls[0].grup.focus();
        }
      });
      panelListeEl.appendChild(btn);
    });
    panelEl.hidden = false;
    panelKapatBtn.focus();
  }

  function panelKapat() {
    panelEl.hidden = true;
    bolumlerBtn.focus();
  }

  /* ---------- klavye ---------- */

  function odakTasi(tus) {
    if (!aynaEls.length) return;
    var aktif = -1;
    for (var i = 0; i < aynaEls.length; i++) {
      if (document.activeElement === aynaEls[i].grup) aktif = i;
    }
    if (aktif === -1) { aynaEls[0].grup.focus(); return; }
    var yon = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[tus];
    var simdiki = bolumAynalari[aktif];
    var enIyi = -1, enIyiSkor = Infinity;
    for (var j = 0; j < aynaEls.length; j++) {
      if (j === aktif) continue;
      var a = bolumAynalari[j];
      var dx = a.x - simdiki.x, dy = a.y - simdiki.y;
      var ileri = dx * yon[0] + dy * yon[1];
      if (ileri <= 0) continue;
      var yan = Math.abs(dx * yon[1] - dy * yon[0]);
      var skor = ileri * 10 + yan * 50;
      if (skor < enIyiSkor) { enIyiSkor = skor; enIyi = j; }
    }
    if (enIyi !== -1) aynaEls[enIyi].grup.focus();
  }

  document.addEventListener('keydown', function (ev) {
    if (ev.ctrlKey || ev.altKey || ev.metaKey) return;
    if (!panelEl.hidden) {
      if (ev.key === 'Escape') { ev.preventDefault(); panelKapat(); }
      return;
    }
    var k = ev.key;
    if (k === 'u' || k === 'U' || k === 'Backspace') { ev.preventDefault(); geriAlTikla(); }
    else if (k === 'r' || k === 'R') { ev.preventDefault(); yenidenTikla(); }
    else if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight') {
      ev.preventDefault();
      odakTasi(k);
    }
  });

  /* ---------- olaylar ve başlangıç ---------- */

  geriAlBtn.addEventListener('click', geriAlTikla);
  yenidenBtn.addEventListener('click', yenidenTikla);
  bolumlerBtn.addEventListener('click', panelAc);
  panelKapatBtn.addEventListener('click', panelKapat);
  panelEl.addEventListener('click', function (ev) {
    if (ev.target === panelEl) panelKapat();
  });

  sahneKur();
  ciz();
})();
