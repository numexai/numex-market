/* PERDE ARKASI — Karagöz ile Hacivat · etkileşimli gölge oyunu
   Kandil · sürükleme · ayrı kol (iki eklemli IK) · dokunma kipi · Kısa oyun
   Dış bağımlılık yoktur. */
(() => {
'use strict';

const $ = (s, k = document) => k.querySelector(s);
const az = (v, a, b) => Math.max(a, Math.min(b, v));
const yumusak = (k, dt) => 1 - Math.exp(-k * dt);
const gecis = u => (u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

const perde = $('#perde');
const sahne = $('#sahne');
const kontrol = $('#kontrol');
const halka = $('#halka');
const ipucuEl = $('#ipucu');
const balonEl = $('#balon');
const balonKim = $('#balonKim');
const balonSoz = $('#balonSoz');
const baslikEl = $('#oyunBaslik');
const duyuruEl = $('#duyuru');
const btnKaragoz = $('#btnKaragoz');
const btnHacivat = $('#btnHacivat');
const btnKol = $('#btnKol');
const btnOyun = $('#btnOyun');
const btnSes = $('#btnSes');

const KAPAK = new URLSearchParams(location.search).has('kapak');
const DOKUNMATIK = matchMedia('(pointer: coarse)').matches;

const durum = {
  yanik: false,
  secili: 'k',
  kolModu: false,
  oyun: null,
  dokunuldu: false,
  w: 1, h: 1, kuklaH: 300,
  balon: { kim: null, acik: false, w: 0, hgt: 0 },
};

/* ============================== SES (WebAudio, dosyasız) ============================== */
const Ses = (() => {
  let ac = null, acik = true;
  function acmak() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) { ac = null; } }
    if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  }
  function ton(f, t0, sure, kazanc, tip, f2) {
    if (!ac || !acik) return;
    try {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = tip || 'sine';
      o.frequency.setValueAtTime(f, t0);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + sure);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(kazanc, 0.0002), t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + sure);
      o.connect(g).connect(ac.destination);
      o.start(t0); o.stop(t0 + sure + 0.05);
    } catch (_) {}
  }
  function gurultu(t0, sure, kazanc, frek, q) {
    if (!ac || !acik) return;
    try {
      const n = Math.max(1, Math.floor(ac.sampleRate * sure));
      const buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const s = ac.createBufferSource(); s.buffer = buf;
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = frek; f.Q.value = q || 1;
      const g = ac.createGain(); g.gain.value = kazanc;
      s.connect(f).connect(g).connect(ac.destination); s.start(t0);
    } catch (_) {}
  }
  return {
    acmak,
    get acik() { return acik; },
    set acik(v) { acik = v; },
    fitil() { if (!ac) return; const t = ac.currentTime; gurultu(t, 0.95, 0.2, 850, 0.7); ton(84, t, 0.6, 0.12, 'sine', 190); ton(1250, t + 0.08, 0.1, 0.05, 'triangle', 2600); },
    calpara(g = 0.14) { if (!ac) return; const t = ac.currentTime; ton(2380, t, 0.09, g, 'triangle', 1760); gurultu(t, 0.04, g * 0.5, 5200, 2); },
    tef(g = 0.16) { if (!ac) return; const t = ac.currentTime; ton(118, t, 0.24, g, 'sine', 68); gurultu(t, 0.12, g * 0.45, 380, 0.8); },
    seslendir(kim) { if (!ac) return; const t = ac.currentTime; const f = kim === 'k' ? 168 : 248; ton(f, t, 0.11, 0.06, 'triangle', f * 1.45); ton(f * 1.18, t + 0.085, 0.1, 0.045, 'triangle', f * 1.7); },
  };
})();

/* ============================== KUKLA POZLARI (SVG yerel birimleri) ============================== */
/* Kol noktaları elin ulaşacağı yerdir; IK omuz (S) ve dirsek (E = S + L1 aşağı) buradan hesaplanır. */
const POZ = {
  k: { din: [104, 326], selam: [274, 222], yukari: [30, 130], bir: [272, 240], asagi: [238, 292], kalp: [204, 246] },
  h: { din: [216, 326], selam: [46, 220], yukari: [290, 130], bir: [48, 240], asagi: [84, 292], kalp: [116, 244] },
};
/* Omuz sırtta: dirsek gövdenin arkasına kırılır (yon = dirseğin yönü). */
const AYAR = {
  k: { id: 'k', S: [140, 196], L1: 70, L2: 66, yon: 'sol', ev: [0.27, 0.87] },
  h: { id: 'h', S: [180, 196], L1: 70, L2: 66, yon: 'sag', ev: [0.73, 0.87] },
};
const ANCHOR_Y = 420 / 460;

function ik(ayar, el) {
  const sx = ayar.S[0], sy = ayar.S[1], L1 = ayar.L1, L2 = ayar.L2;
  let dx = el.x - sx, dy = el.y - sy;
  let r = Math.hypot(dx, dy) || 1;
  const rmax = L1 + L2 - 1, rmin = Math.abs(L1 - L2) + 6;
  if (r > rmax) { dx *= rmax / r; dy *= rmax / r; r = rmax; }
  if (r < rmin) { dx *= rmin / r; dy *= rmin / r; r = rmin; }
  const tx = sx + dx, ty = sy + dy;
  const phi = Math.atan2(dy, dx);
  const al = Math.acos(az((L1 * L1 + r * r - L2 * L2) / (2 * L1 * r), -1, 1));
  const a1 = phi - al, a2 = phi + al;
  const e1x = sx + L1 * Math.cos(a1), e2x = sx + L1 * Math.cos(a2);
  /* dirsek gövdenin dışına kıvrılsın: sağ kol → büyük x, sol kol → küçük x */
  const th1 = ayar.yon === 'sag' ? (e1x > e2x ? a1 : a2) : (e1x < e2x ? a1 : a2);
  const ex = sx + L1 * Math.cos(th1), ey = sy + L1 * Math.sin(th1);
  const th2 = Math.atan2(ty - ey, tx - ex);
  const D = 180 / Math.PI;
  return [(th1 - Math.PI / 2) * D, (th2 - th1) * D];
}

/* ============================== KUKLA ============================== */
class Kukla {
  constructor(el, ayar) {
    this.el = el;
    this.ayar = ayar;
    this.id = ayar.id;
    this.kolUst = el.querySelector('.kol-ust');
    this.kolAlt = el.querySelector('.kol-alt');
    this.kolCubuk = el.querySelector('.kol-alt .rod');
    this.x = ayar.ev[0]; this.y = ayar.ev[1];
    this.hx = this.x; this.hy = this.y;
    this.rot = 0; this.hrot = 0;
    // NUMEX-DÜZELTME (2026-12-16): Dinlenme pozu AYAR'da değil POZ tablosunda; yanlış yerden okununca açılışta TypeError veriyordu.
    this.din = POZ[ayar.id].din;
    this.elNokta = { x: this.din[0], y: this.din[1] };
    this.elHedef = { x: this.din[0], y: this.din[1] };
    this.serbest = false; this.elTut = null;
    this.a1 = 0; this.a2 = 0;
    this.gorunurluk = 0; this.girisT = null; this.girisGecikme = 0;
    this.yurume = 0; this.bobAmp = 0; this.tilt = 0;
    this.faz = ayar.id === 'k' ? 0.4 : 2.1;
    this.konusuyor = false; this.otomatik = false;
  }
  gir(t0) { if (this.girisT == null) this.girisT = t0; }
  hemenGoster() { this.girisT = -1e9; this.gorunurluk = 1; }
  surukle(fx, fy) {
    this.hx = az(fx, 0.015, 0.985);
    this.hy = az(fy, 0.50, 0.95);
  }
  guncelle(now, dt) {
    const W = durum.w, Hh = durum.h, h = durum.kuklaH, w = h * 320 / 460, D = 1000;

    /* kandil yandıktan sonra perdenin altından doğuş */
    if (this.girisT != null) {
      const u = az((now - this.girisT - this.girisGecikme) / 1400, 0, 1);
      this.gorunurluk = 1 - Math.pow(1 - u, 3);
    }

    /* gövde: hedefe yumuşak yaklaşım */
    const kp = yumusak(6.5, dt);
    const ox = this.x, oy = this.y;
    this.x += (this.hx - this.x) * kp;
    this.y += (this.hy - this.y) * kp;
    this.rot += (this.hrot - this.rot) * yumusak(7, dt);
    const vx = (this.x - ox) * W / dt, vy = (this.y - oy) * Hh / dt;
    const hiz = Math.hypot(vx, vy);
    this.bobAmp += (az(hiz / 520, 0, 1) - this.bobAmp) * yumusak(8, dt);
    this.yurume += hiz * dt * 0.036;
    this.tilt += (az(vx * 0.014, -7, 7) - this.tilt) * yumusak(8, dt);

    /* kol: kullanıcı kipinde dinlenme pozu + sallanma; kolda kısa tutuş */
    if (!this.otomatik) {
      if (!this.serbest) {
        if (this.elTut) {
          if (now < this.elTut.bitis) { this.elHedef.x = this.elTut.x; this.elHedef.y = this.elTut.y; }
          else this.elTut = null;
        }
        if (!this.elTut) {
          const r = this.din, s = now / D;
          this.elHedef.x = r[0] - this.tilt * 2.2 + Math.sin(s * 1.25 + this.faz) * 3;
          this.elHedef.y = r[1] + Math.sin(s * 1.8 + this.faz * 1.3) * 3 + this.bobAmp * Math.sin(this.yurume * 2) * 6;
        }
      }
    }
    const ke = yumusak(this.serbest ? 34 : 16, dt);
    this.elNokta.x += (this.elHedef.x - this.elNokta.x) * ke;
    this.elNokta.y += (this.elHedef.y - this.elNokta.y) * ke;

    const aci = ik(this.ayar, this.elNokta);
    const ka = yumusak(26, dt);
    this.a1 += (aci[0] - this.a1) * ka;
    this.a2 += (aci[1] - this.a2) * ka;
    const S = this.ayar.S, E = [S[0], S[1] + this.ayar.L1];
    this.kolUst.setAttribute('transform', `rotate(${this.a1.toFixed(2)} ${S[0]} ${S[1]})`);
    this.kolAlt.setAttribute('transform', `rotate(${this.a2.toFixed(2)} ${E[0]} ${E[1]})`);
    /* hayalî kuklayı aşağıdan tutar: kol nereye kalkarsa kalksın çubuk elden aşağı iner */
    this.kolCubuk.setAttribute('transform', `rotate(${(-this.a1 - this.a2).toFixed(2)} ${E[0]} ${E[1] + this.ayar.L2})`);

    /* perde üstündeki yer */
    const px = this.x * W, py = this.y * Hh;
    const yurumeAdim = this.yurume * 2;
    const bob = Math.sin(yurumeAdim) * 7 * this.bobAmp;
    const konus = this.konusuyor ? Math.sin(now * 0.011 + this.faz) * 4 : 0;
    const egim = this.rot + this.tilt + Math.sin(yurumeAdim) * 1.6 * this.bobAmp + (this.konusuyor ? Math.sin(now * 0.012 + this.faz) * 1.1 : 0);
    const g = this.gorunurluk;
    const kalk = (1 - g) * (1 - g) * h * 0.32;
    const nefes = Math.sin(now * 0.0016 + this.faz) * 1.8 * (1 - this.bobAmp);
    this.el.style.opacity = g.toFixed(3);
    this.el.style.transform = `translate(${(px - w * 0.5).toFixed(1)}px, ${(py - h * ANCHOR_Y - bob + kalk + konus + nefes).toFixed(1)}px) rotate(${egim.toFixed(2)}deg)`;
  }
}

const K = new Kukla($('#kukla-k'), AYAR.k);
const H = new Kukla($('#kukla-h'), AYAR.h);
const kuklalar = { k: K, h: H };

function olc() {
  const r = perde.getBoundingClientRect();
  durum.w = Math.max(1, r.width);
  durum.h = Math.max(1, r.height);
  durum.kuklaH = Math.round(az(Math.min(durum.h * 0.70, durum.w * 0.80), 150, 560));
  const w = durum.kuklaH * 320 / 460;
  for (const k of [K, H]) {
    k.el.style.width = w.toFixed(1) + 'px';
    k.el.style.height = durum.kuklaH + 'px';
  }
  if (durum.balon.acik) { durum.balon.w = balonEl.offsetWidth; durum.balon.hgt = balonEl.offsetHeight; }
}

/* ============================== YAZILAR ============================== */
let ipucuZaman = null;
function ipucuGoster(metin, sure = 8000) {
  clearTimeout(ipucuZaman);
  ipucuEl.textContent = metin;
  ipucuEl.classList.add('gorunur');
  if (sure > 0) ipucuZaman = setTimeout(ipucuKapat, sure);
}
function ipucuKapat() { clearTimeout(ipucuZaman); ipucuEl.classList.remove('gorunur'); }

/* söz: konuşanın başı üstünde baloncuk; başlık perdenin tepesinde yazı */
function sozGoster(c) {
  const b = durum.balon;
  if (c.baslik) {
    balonEl.classList.remove('gorunur'); b.acik = false; b.kim = null;
    baslikEl.textContent = '— ' + c.soz + ' —';
    baslikEl.classList.add('gorunur');
    duyuruEl.textContent = c.soz;
    return;
  }
  baslikEl.classList.remove('gorunur');
  if (c.kim === 'b') { balonKim.textContent = 'İKİSİ'; balonKim.className = 'b'; duyuruEl.textContent = 'İkisi birlikte: ' + c.soz; }
  else { balonKim.textContent = c.kim === 'k' ? 'KARAGÖZ' : 'HACİVAT'; balonKim.className = c.kim; duyuruEl.textContent = (c.kim === 'k' ? 'Karagöz: ' : 'Hacivat: ') + c.soz; }
  balonSoz.textContent = c.soz;
  b.kim = c.kim; b.acik = true;
  /* balon her replikte yeniden açılsın (küçük bir "pop") */
  balonEl.classList.remove('gorunur');
  void balonEl.offsetWidth;
  b.w = balonEl.offsetWidth; b.hgt = balonEl.offsetHeight;
  balonEl.classList.add('gorunur');
  balonYerlestir();
}
function sozKapat() {
  balonEl.classList.remove('gorunur');
  baslikEl.classList.remove('gorunur');
  durum.balon.acik = false; durum.balon.kim = null;
}

/* balonu konuşan kuklanın başının üstünde tut; perde kenarına taşmasın */
function balonYerlestir() {
  const b = durum.balon;
  if (!b.acik || b.kim == null) return;
  const W = durum.w, Hh = durum.h, h = durum.kuklaH;
  let merkezX, tepeY;
  if (b.kim === 'b') { merkezX = (K.x + H.x) * 0.5 * W; tepeY = Math.min(K.y, H.y) * Hh - h * 0.845; }
  else { const k = kuklalar[b.kim]; merkezX = k.x * W; tepeY = k.y * Hh - h * 0.845; }
  const bw = b.w || 200, bh = b.hgt || 60;
  const x = az(merkezX, bw / 2 + 8, W - bw / 2 - 8);
  let y = tepeY - 12;
  if (y - bh < 6) y = bh + 6;
  balonEl.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
  balonEl.style.setProperty('--kuyruk', az(merkezX - (x - bw / 2), 22, bw - 22).toFixed(1) + 'px');
}

/* ============================== KANDİL ============================== */
const IPUCU = DOKUNMATIK
  ? 'Kuklaya dokun, seç · sonra perdeye dokunduğun yere yürüsün'
  : 'Kuklaları sürükleyin · kolları ayrıca çekin';

function kandilYak(aninda) {
  if (durum.yanik) return;
  durum.yanik = true;
  sahne.classList.add('yanik');
  kontrol.classList.remove('kapali');
  for (const b of [btnKaragoz, btnHacivat, btnKol, btnOyun, btnSes]) b.disabled = false;
  if (aninda) { K.hemenGoster(); H.hemenGoster(); return; }
  Ses.acmak();
  Ses.fitil();
  const t0 = performance.now();
  K.gir(t0 + 700);
  H.gir(t0 + 1080);
  ipucuGoster(IPUCU, 9000);
}

/* ilk dokunuş: kandil yanar (menü değil, ışık) */
document.addEventListener('pointerdown', e => {
  if (durum.yanik) return;
  e.preventDefault();
  e.stopPropagation();
  kandilYak(false);
}, true);

/* ============================== SEÇİM ============================== */
function sec(id) {
  if (durum.oyun) return;
  durum.secili = id;
  K.el.classList.toggle('secili', id === 'k');
  H.el.classList.toggle('secili', id === 'h');
  btnKaragoz.setAttribute('aria-pressed', String(id === 'k'));
  btnHacivat.setAttribute('aria-pressed', String(id === 'h'));
}
const secili = () => kuklalar[durum.secili];

function halkaGuncelle() {
  if (!durum.yanik) return;
  const k = secili();
  halka.style.setProperty('--halka-t', `translate(${(k.x * durum.w).toFixed(1)}px, ${(k.y * durum.h - 6).toFixed(1)}px)`);
  halka.classList.toggle('gorunur', !durum.oyun && k.gorunurluk > 0.85);
}

/* ============================== İŞARETÇİ: SÜRÜKLEME / DOKUNMA ============================== */
let bas = null;

function yerelNokta(k, px, py) {
  const W = durum.w, Hh = durum.h, h = durum.kuklaH, w = h * 320 / 460;
  const sol = k.x * W - w * 0.5, ust = k.y * Hh - h * ANCHOR_Y;
  return { x: az((px - sol) / w * 320, -6, 340), y: az((py - ust) / h * 460, 10, 448) };
}

function kolHedef(k, px, py) {
  const p = yerelNokta(k, px, py);
  k.elHedef.x = p.x; k.elHedef.y = p.y;
  k.elTut = null;
}

perde.addEventListener('pointerdown', e => {
  if (!durum.yanik || durum.oyun || bas) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  const r = perde.getBoundingClientRect();
  const px = e.clientX - r.left, py = e.clientY - r.top;
  const parcaEl = e.target && e.target.closest ? e.target.closest('[data-parca]') : null;
  if (parcaEl) {
    const kap = parcaEl.closest('.kukla');
    const k = kap && kap.id === 'kukla-k' ? K : H;
    sec(k.id);
    if (parcaEl.getAttribute('data-parca') === 'kol') {
      bas = { tur: 'kol', k, id: e.pointerId, px0: px, py0: py, tasindi: false };
      k.serbest = true; k.elTut = null;
      kolHedef(k, px, py);
    } else {
      bas = { tur: 'govde', k, id: e.pointerId, x0: px, y0: py, kx: k.hx, ky: k.hy, tasindi: false };
    }
  } else {
    const k = secili();
    bas = { tur: 'bos', k, id: e.pointerId, x0: px, y0: py, kx: k.hx, ky: k.hy, tasindi: false };
  }
  durum.dokunuldu = true;
  ipucuKapat();
  try { perde.setPointerCapture(e.pointerId); } catch (_) {}
  e.preventDefault();
});

perde.addEventListener('pointermove', e => {
  if (!bas || e.pointerId !== bas.id) return;
  const r = perde.getBoundingClientRect();
  const px = e.clientX - r.left, py = e.clientY - r.top;
  const k = bas.k;
  if (bas.tur === 'govde') {
    const dx = px - bas.x0, dy = py - bas.y0;
    if (!bas.tasindi && Math.hypot(dx, dy) > 5) { bas.tasindi = true; perde.classList.add('surukluyor'); }
    if (bas.tasindi) k.surukle(bas.kx + dx / r.width, bas.ky + dy / r.height);
  } else if (bas.tur === 'kol') {
    if (Math.hypot(px - bas.px0, py - bas.py0) > 3) { bas.tasindi = true; perde.classList.add('surukluyor'); }
    kolHedef(k, px, py);
  } else {
    const dx = px - bas.x0, dy = py - bas.y0;
    if (!bas.tasindi && Math.hypot(dx, dy) > 7) { bas.tasindi = true; perde.classList.add('surukluyor'); }
    if (bas.tasindi) {
      if (durum.kolModu) { k.serbest = true; kolHedef(k, px, py); }
      else k.surukle(bas.kx + dx / r.width, bas.ky + dy / r.height);
    }
  }
});

function birak(e) {
  if (!bas || (e && e.pointerId !== undefined && e.pointerId !== bas.id)) return;
  const b = bas; bas = null;
  perde.classList.remove('surukluyor');
  const k = b.k;
  const r = perde.getBoundingClientRect();
  const px = e ? e.clientX - r.left : 0, py = e ? e.clientY - r.top : 0;
  const kolTut = b.tur === 'kol' || (b.tur === 'bos' && b.tasindi && durum.kolModu);
  if (kolTut) {
    k.serbest = false;
    k.elTut = { x: k.elHedef.x, y: k.elHedef.y, bitis: performance.now() + 650 };
  }
  if (b.tur === 'bos' && !b.tasindi && e && e.type === 'pointerup') {
    /* sürüklemeden oynatma: perdeye dokun → seçili kukla oraya yürür (Kol açıksa kolu uzanır) */
    if (durum.kolModu) {
      k.serbest = false;
      const p = yerelNokta(k, px, py);
      k.elHedef.x = p.x; k.elHedef.y = p.y;
      k.elTut = { x: p.x, y: p.y, bitis: performance.now() + 1600 };
    } else {
      k.surukle(px / r.width, py / r.height);
    }
  }
}
perde.addEventListener('pointerup', birak);
perde.addEventListener('pointercancel', birak);

/* klavye: oklar seçili kuklayı yürütür; Shift + oklar kolu oynatır */
document.addEventListener('keydown', e => {
  if (!durum.yanik) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); kandilYak(false); }
    return;
  }
  if (durum.oyun || e.ctrlKey || e.altKey || e.metaKey) return;
  const k = secili();
  const ok = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!ok) return;
  if (e.target && e.target.tagName === 'BUTTON' && !e.shiftKey) return;
  e.preventDefault();
  if (e.shiftKey) {
    k.serbest = false;
    const nx = az(k.elHedef.x + ok[0] * 16, 0, 330), ny = az(k.elHedef.y + ok[1] * 16, 40, 430);
    k.elHedef.x = nx; k.elHedef.y = ny;
    k.elTut = { x: nx, y: ny, bitis: performance.now() + 1600 };
  } else {
    ipucuKapat();
    k.surukle(k.hx + ok[0] * 0.025, k.hy + ok[1] * 0.03);
  }
});

/* ============================== KISA OYUN: "KANDİL KİMİN?" ============================== */
const SENARYO = [
  { t: 0,     sure: 2000, kim: null, soz: 'Kandil Kimin?', baslik: true },
  { t: 2000,  sure: 2500, kim: 'h', soz: 'Perde açıldı, kandil yandı; hoş sefalar getirdin, ey nur!', el: 'selam' },
  { t: 4500,  sure: 2500, kim: 'k', soz: 'Nur dediğin benim parlak zekâm. Kandil sadece ödünç duruyor.', el: 'yukari' },
  { t: 7000,  sure: 2400, kim: 'h', soz: 'Aman efendim, söz anlamazsınız; sizce bu ışık nedir?', el: 'bir' },
  { t: 9400,  sure: 2500, kim: 'k', soz: 'Işık mı? Ben esnerken ağzımdan kaçmış olabilir.', el: 'asagi' },
  { t: 11900, sure: 2300, kim: 'h', soz: 'Peki şu kocaman gölgen de mi sizin?', el: 'bir' },
  { t: 14200, sure: 2800, kim: 'k', soz: 'O benim ikinci şahsiyetim. Hesabı ona sor, ben karışmam.', el: 'yukari' },
  { t: 17000, sure: 2400, kim: 'h', soz: 'Peki hiç susmaz mısınız, ey gölgeler sultanı?', el: 'kalp' },
  { t: 19400, sure: 2900, kim: 'k', soz: 'Susarım elbet! Yeter ki söyleyin: perde sizin mi, benim mi?', el: 'kalp' },
  { t: 22300, sure: 2600, kim: 'h', soz: 'Perde hepimizin; ışığı yakan da, seyreden de ortak.', el: 'selam' },
  { t: 24900, sure: 2800, kim: 'k', soz: 'O zaman gölgemi kiraya veririm; kirası da kandile sayılır!', el: 'yukari' },
  { t: 27700, sure: 2300, kim: 'h', soz: 'Aman efendim, gölgenin kirası kaç akçe?', el: 'bir' },
  { t: 30000, sure: 2800, kim: 'k', soz: 'Bir kahkaha! Ödemeyen, perdenin ardında kalır.', el: 'bir' },
  { t: 32800, sure: 2700, kim: 'h', soz: 'Ya şu kol? Durmadan omzuma dürtüyor!', el: 'bir', ek: 'durt' },
  { t: 35500, sure: 2900, kim: 'k', soz: 'Kusura bakma, kolun kendi aklı var; ben yalnız gövdeyi oynatıyorum.', el: 'kalp', ek: 'kendi' },
  { t: 38400, sure: 2500, kim: 'h', soz: 'Öyleyse perdeyi ondan sor; halk kendi oynatsın!', el: 'selam' },
  { t: 40900, sure: 2500, kim: 'k', soz: 'Haklısın! Sahne bizim değil, seyircinin.', el: 'bir' },
  { t: 43400, sure: 3700, kim: 'b', soz: 'Perde sizin! Kuklaları sürükleyin, kolları da unutmayın.', el: 'selam' },
];
const OYUN_SURESI = 47200;

function nokta(kim, ad) {
  const p = POZ[kim][ad] || POZ[kim].din;
  return { x: p[0], y: p[1] };
}

function replik(c) {
  K.hx = AYAR.k.ev[0]; H.hx = AYAR.h.ev[0];
  K.hy = H.hy = AYAR.k.ev[1];
  K.hrot = 2.5; H.hrot = -2.5;
  if (c.baslik) {
    K.konusuyor = H.konusuyor = false;
    K.elHedef = nokta('k', 'din'); H.elHedef = nokta('h', 'din');
    sozGoster(c); Ses.tef(0.2);
    return;
  }
  K.konusuyor = c.kim === 'k' || c.kim === 'b';
  H.konusuyor = c.kim === 'h' || c.kim === 'b';
  K.elHedef = nokta('k', c.kim === 'k' || c.kim === 'b' ? (c.el || 'bir') : 'din');
  H.elHedef = nokta('h', c.kim === 'h' || c.kim === 'b' ? (c.el || 'bir') : 'din');
  if (c.kim === 'k') { K.hx = AYAR.k.ev[0] + 0.02; H.hrot = -3.5; }
  if (c.kim === 'h') { H.hx = AYAR.h.ev[0] - 0.02; K.hrot = 3.5; }
  if (c.ek === 'durt') { K.hx = 0.40; H.hx = 0.60; K.hrot = 4; H.hrot = -4; }
  if (c.ek === 'kendi') { K.hx = AYAR.k.ev[0] + 0.01; K.hrot = 3; H.hrot = -4; }
  if (c.kim === 'b') { K.hx = AYAR.k.ev[0] + 0.05; H.hx = AYAR.h.ev[0] - 0.05; }
  sozGoster(c);
  if (c.kim === 'k' || c.kim === 'h') Ses.seslendir(c.kim);
  if (c.kim === 'b') Ses.calpara(0.17);
}

function oyunKare(now) {
  const o = durum.oyun;
  const t = now - o.t0;
  if (t >= OYUN_SURESI) { oyunBitir(true); return; }
  K.otomatik = H.otomatik = true;
  let i = 0;
  for (let j = 0; j < SENARYO.length; j++) if (t >= SENARYO[j].t) i = j;
  if (i !== o.cue) { o.cue = i; replik(SENARYO[i]); }
  const c = SENARYO[i], lt = t - c.t;

  /* giriş: iki kukla perdenin iki yanından yürür */
  if (t < 2200) {
    const u = gecis(az(t / 2000, 0, 1));
    K.hx = -0.16 + (AYAR.k.ev[0] + 0.16) * u;
    H.hx = 1.16 - (1.16 - AYAR.h.ev[0]) * u;
    K.hy = H.hy = AYAR.k.ev[1];
    return;
  }

  if (c.ek === 'durt') {
    /* Karagöz'ün kolu Hacivat'ı dürtükler; Hacivat yana kaçar */
    const periyot = 460;
    const ileri = 0.5 - 0.5 * Math.cos((lt / periyot) * Math.PI * 2);
    const gecikme = 0.5 - 0.5 * Math.cos(((lt - 230) / periyot) * Math.PI * 2);
    K.elHedef.x = 250 + 92 * ileri;
    K.elHedef.y = 300 - 64 * ileri;
    H.hx = 0.60 + 0.032 * gecikme;
    H.hrot = -4 - 5 * gecikme;
    H.elHedef.x = 96 - 26 * gecikme;
    H.elHedef.y = 349 - 26 * gecikme;
    return;
  }
  if (c.ek === 'kendi') {
    /* Karagöz "ben yalnız gövdeyi oynatıyorum" derken kolu kendi kendine el sallar */
    const s = lt * 0.012;
    K.elHedef.x = 284 + 17 * Math.sin(s);
    K.elHedef.y = 160 + 30 * Math.sin(s * 1.05 + 1.2);
    H.hrot = -5 + Math.sin(lt * 0.007) * 5;
    H.elHedef.x = 86; H.elHedef.y = 330;
    return;
  }
  if (c.kim === 'b') {
    /* final: iki kukla el sallar, sonra birlikte eğilir */
    const s = lt * 0.009;
    K.elHedef.x = 284 + 14 * Math.sin(s);
    K.elHedef.y = 152 + 22 * Math.sin(s * 1.3);
    H.elHedef.x = 36 + 14 * Math.sin(s + 1.5);
    H.elHedef.y = 146 + 22 * Math.sin(s * 1.3 + 1.5);
    const eg = gecis(az((lt - 2400) / 700, 0, 1));
    K.hrot = 3 + eg * 9;
    H.hrot = -3 - eg * 9;
    return;
  }
}

function oyunBasla() {
  if (!durum.yanik || durum.oyun) return;
  ipucuKapat();
  durum.oyun = { t0: performance.now(), cue: -1 };
  perde.classList.add('oynuyor');
  halka.classList.remove('gorunur');
  K.otomatik = H.otomatik = true;
  K.x = K.hx = -0.16; H.x = H.hx = 1.16;
  K.y = K.hy = H.y = H.hy = AYAR.k.ev[1];
  K.rot = K.hrot = 0; H.rot = H.hrot = 0;
  K.serbest = H.serbest = false; K.elTut = H.elTut = null;
  K.elNokta = nokta('k', 'din'); H.elNokta = nokta('h', 'din');
  K.elHedef = nokta('k', 'din'); H.elHedef = nokta('h', 'din');
  btnOyun.textContent = 'Durdur';
  btnOyun.classList.add('caliyor');
  Ses.acmak(); Ses.tef(0.18);
}

function oyunBitir(tamamlandi) {
  if (!durum.oyun) return;
  durum.oyun = null;
  perde.classList.remove('oynuyor');
  K.otomatik = H.otomatik = false;
  K.konusuyor = H.konusuyor = false;
  K.hx = AYAR.k.ev[0]; H.hx = AYAR.h.ev[0];
  K.hy = H.hy = AYAR.k.ev[1];
  K.hrot = 0; H.hrot = 0;
  K.elTut = H.elTut = null;
  K.serbest = H.serbest = false;
  sozKapat();
  btnOyun.textContent = 'Kısa oyun';
  btnOyun.classList.remove('caliyor');
  if (tamamlandi) {
    Ses.calpara(0.12);
    ipucuGoster(DOKUNMATIK ? 'Sıra sizde: kuklaya dokun, perdeye dokunarak oynat' : 'Sıra sizde: kuklaları sürükleyin, kolları çekin', 6000);
  }
}

/* ============================== DÜĞMELER ============================== */
btnKaragoz.addEventListener('click', () => { sec('k'); });
btnHacivat.addEventListener('click', () => { sec('h'); });
btnKol.addEventListener('click', () => {
  if (durum.oyun) return;
  durum.kolModu = !durum.kolModu;
  btnKol.setAttribute('aria-pressed', String(durum.kolModu));
  const ad = durum.secili === 'k' ? 'Karagöz' : 'Hacivat';
  if (durum.kolModu) ipucuGoster(DOKUNMATIK ? `Kol kipi: ${ad}'ın kolunun uzanacağı yere dokun` : `Kol kipi: perdeyi sürükleyince ${ad}'ın kolu uzanır`, 4500);
  else ipucuGoster(DOKUNMATIK ? `Gövde kipi: perdeye dokunduğun yere ${ad} yürür` : `Gövde kipi: perdeyi sürükleyince ${ad} yürür`, 4500);
});
btnOyun.addEventListener('click', () => { if (durum.oyun) oyunBitir(false); else oyunBasla(); });
btnSes.addEventListener('click', () => {
  Ses.acmak();
  Ses.acik = !Ses.acik;
  btnSes.setAttribute('aria-pressed', String(Ses.acik));
  btnSes.title = Ses.acik ? 'Ses açık' : 'Ses kapalı';
  if (Ses.acik) Ses.calpara(0.1);
});

/* ============================== ANA DÖNGÜ ============================== */
let sonZaman = performance.now();
function dongu(now) {
  const dt = az((now - sonZaman) / 1000, 0.001, 0.05);
  sonZaman = now;
  if (durum.yanik) {
    /* kandil alevi: alçak frekanslı titreme */
    const f = 0.935 + 0.045 * Math.sin(now * 0.0071) + 0.03 * Math.sin(now * 0.0137 + 1.3) + 0.018 * Math.sin(now * 0.029 + 0.4);
    perde.style.setProperty('--isik', f.toFixed(3));
    perde.style.setProperty('--kor', (0.86 + (f - 0.935) * 3).toFixed(3));
  }
  if (durum.oyun) oyunKare(now);
  K.guncelle(now, dt);
  H.guncelle(now, dt);
  halkaGuncelle();
  balonYerlestir();
  requestAnimationFrame(dongu);
}

/* ============================== AÇILIŞ ============================== */
function baslat() {
  olc();
  sec('k');
  if (KAPAK) {
    document.body.classList.add('kapak');
    kandilYak(true);
    K.x = K.hx = 0.30; H.x = H.hx = 0.70;
    K.y = K.hy = H.y = H.hy = 0.87;
    K.hrot = 3; H.hrot = -3;
    K.elNokta = { x: POZ.k.yukari[0], y: POZ.k.yukari[1] };
    H.elNokta = { x: POZ.h.selam[0], y: POZ.h.selam[1] };
    K.elTut = { x: POZ.k.yukari[0], y: POZ.k.yukari[1], bitis: 1e15 };
    H.elTut = { x: POZ.h.selam[0], y: POZ.h.selam[1], bitis: 1e15 };
    sozGoster({ baslik: true, soz: 'Kandil Kimin?' });
    halka.classList.remove('gorunur');
  }
  if ('ResizeObserver' in window) new ResizeObserver(olc).observe(perde);
  window.addEventListener('resize', olc);
  requestAnimationFrame(dongu);
}

/* yalnız okunabilir durum kancası (test ve meraklı seyirci için) */
window.perdeArkasi = {
  durum: () => ({ yanik: durum.yanik, oyun: !!durum.oyun, secili: durum.secili, kolModu: durum.kolModu, ses: Ses.acik }),
  kukla: id => {
    const k = kuklalar[id];
    return { x: k.x, y: k.y, gorunurluk: k.gorunurluk, a1: k.a1, a2: k.a2, el: { x: k.elNokta.x, y: k.elNokta.y }, elHedef: { x: k.elHedef.x, y: k.elHedef.y } };
  },
};

baslat();
})();
