// Köşe Fırın — sahne kurulumu, kamera, etkileşim ve akış orkestrasyonu
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PRODUCTS, getProduct } from './data.js';
import { createCart } from './cart.js';
import { buildBakery, LANDING, LANDING_VIEW, PRODUCT_PLACEMENTS } from './bakery.js';
import { createBaker } from './baker.js';
import { createUI } from './ui.js';

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

const canvas = $('scene');
const isCoarse = window.matchMedia('(pointer: coarse)').matches;
const lowQ = isCoarse || (navigator.hardwareConcurrency || 8) <= 4;

// ---------------------------------------------------------------- model dosyaları
const MODEL_URLS = {
  koy: 'assets/atolye/ekmek-koy/web.glb',
  somun: 'assets/atolye/ekmek-somun/web.glb',
  simit: 'assets/atolye/simit/web.glb',
  pogaca: 'assets/atolye/pogaca/web.glb'
};
// hedef genişlik (m): ekmeğin en uzun yatay kenarı
const MODEL_SPAN = { koy: 0.27, somun: 0.30, simit: 0.15, pogaca: 0.155 };
const POGACA_VARIANT = { peynirli: 'peynirli-pogaca', zeytinli: 'zeytinli-pogaca' };

// ---------------------------------------------------------------- renderer / sahne
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (err) {
  $('loader-sub').textContent = 'Bu tarayıcı 3B görüntüyü desteklemiyor. Güncel bir tarayıcıyla açabilirsiniz.';
  throw err;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowQ ? 1.5 : 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = lowQ ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x140d08);
scene.fog = new THREE.FogExp2(0x14141a, 0.010);

const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.08, 60);

function applyCameraForAspect() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.aspect = aspect;
  camera.fov = aspect < 1 ? clamp(52 + (1 - aspect) * 80, 52, 90) : 52;
  camera.updateProjectionMatrix();
}

const HOME_TARGET = new THREE.Vector3(-0.42, 1.2, -1.5);
const HOME_DIR = new THREE.Vector3(1.15, 0.46, 5.05).normalize();
// Portre (telefon): pencere, ocak, usta ve rafın bir kısmı tek kadrajda
const HOME_TARGET_P = new THREE.Vector3(-1.25, 1.12, -1.5);
const HOME_POS_P = new THREE.Vector3(0.42, 1.62, 4.15);

// ---------------------------------------------------------------- sepet + arayüz
const storage = (() => {
  try { const k = '__kf_test'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; } catch { return null; }
})();
const cart = createCart(storage, 'kose-firin:cart');

let ui = null;
ui = createUI({
  products: PRODUCTS,
  cart,
  onAdd: (p) => { cart.add(p.id, 1); },
  onOrder: (order) => { ui.toast(`Siparişin alındı: ${order.code}`); },
  onCloseProduct: () => closeProduct(),
  onCartOpen: () => { hideHint(); },
  onCartClose: () => {}
});

// ---------------------------------------------------------------- sahne öğeleri
const bakery = buildBakery(scene, { quality: lowQ ? 'low' : 'high' });
const hits = bakery.hits;
const baker = createBaker(scene, { oven: bakery.oven, landing: LANDING, low: lowQ });

// kontroller
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.rotateSpeed = 0.55;
controls.zoomSpeed = 0.7;
controls.minDistance = 1.35;
controls.maxDistance = 6.9;
controls.minPolarAngle = 1.0;
controls.maxPolarAngle = 1.62;
controls.minAzimuthAngle = -0.62;
controls.maxAzimuthAngle = 0.85;

function setHome(immediate = true) {
  void immediate;
  if (camera.aspect < 0.85) {
    controls.target.copy(HOME_TARGET_P);
    camera.position.copy(HOME_POS_P);
  } else {
    controls.target.copy(HOME_TARGET);
    camera.position.copy(HOME_TARGET).addScaledVector(HOME_DIR, 5.25);
  }
  camera.lookAt(controls.target);
  controls.update();
}

function clampCamera() {
  const p = camera.position;
  p.x = clamp(p.x, -3.7, 3.7);
  p.y = clamp(p.y, 0.62, 3.4);
  p.z = clamp(p.z, -2.3, 4.85);
}

// ---------------------------------------------------------------- model yükleme
const gltfLoader = new GLTFLoader();

function makeFallback(kind) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x9c5a2a, roughness: 0.72 });
  if (kind === 'simit') {
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.14, 14, 28), mat);
    m.rotation.x = Math.PI / 2;
    g.add(m);
    return g;
  }
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 14), mat);
  if (kind === 'koy') m.scale.set(1, 0.52, 0.96);
  else if (kind === 'somun') m.scale.set(0.72, 0.42, 1);
  else m.scale.set(0.82, 0.42, 0.62);
  g.add(m);
  return g;
}

/** Her kaynağı ortalar, tabanını y=0'a oturtur, en uzun yatay kenarını `span` yapar */
function prepareModel(source, span) {
  source.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(source);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const s = span / Math.max(size.x, size.z, 1e-6);
  const wrap = new THREE.Group();
  const inner = new THREE.Group();
  source.position.set(-center.x, -box.min.y, -center.z);
  inner.add(source);
  inner.scale.setScalar(s);
  wrap.add(inner);
  source.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      if (o.material) {
        const list = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of list) {
          if ('envMapIntensity' in m) m.envMapIntensity = 0.5;
          if (m.map) m.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        }
      }
    }
  });
  wrap.userData.height = size.y * s;
  return wrap;
}

function loadGLB(url, onProgress) {
  return new Promise((resolve, reject) => {
    gltfLoader.load(url, resolve, (ev) => { if (ev && ev.total) onProgress?.(ev.loaded / ev.total); }, reject);
  });
}

async function loadTemplate(kind, report) {
  try {
    const gltf = await loadGLB(MODEL_URLS[kind], (p) => report(kind, p));
    return prepareModel(gltf.scene, MODEL_SPAN[kind]);
  } catch (err) {
    console.warn(`[Köşe Fırın] ${kind} modeli yüklenemedi, yedek şekil kullanılıyor.`, err);
    report(kind, 1);
    return prepareModel(makeFallback(kind), MODEL_SPAN[kind]);
  }
}

// ---------------------------------------------------------------- ürün örnekleri & vurgu
const templates = {};
const instances = new Map(); // productId → [ [{m,e,ei}...], ... ]

function instantiate(template, productId, variant, { x = 0, y = 0, z = 0, r = 0, rx = 0 }) {
  const inst = template.clone(true);
  const mats = [];
  inst.traverse((o) => {
    if (o.isMesh) {
      const src = Array.isArray(o.material) ? o.material : [o.material];
      const cloned = src.map((m) => m.clone());
      o.material = Array.isArray(o.material) ? cloned : cloned[0];
      for (const m of cloned) {
        if (variant === 'zeytinli') m.color.multiply(new THREE.Color(0.78, 0.68, 0.55));
        mats.push({ m, e: m.emissive ? m.emissive.getHex() : 0, ei: m.emissiveIntensity ?? 1 });
      }
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  inst.position.set(x, y, z);
  inst.rotation.set(rx, r, 0);
  scene.add(inst);
  if (productId) {
    if (!instances.has(productId)) instances.set(productId, []);
    instances.get(productId).push(mats);
  }
  return inst;
}

let hoverId = null;
let selectedId = null;
let highlighted = null;
function applyHighlight() {
  const target = hoverId || selectedId;
  if (highlighted === target) return;
  if (highlighted && instances.has(highlighted)) {
    for (const mats of instances.get(highlighted)) {
      for (const it of mats) { it.m.emissive.setHex(it.e); it.m.emissiveIntensity = it.ei; }
    }
  }
  highlighted = target;
  if (highlighted && instances.has(highlighted)) {
    for (const mats of instances.get(highlighted)) {
      for (const it of mats) {
        if (it.m.emissive) { it.m.emissive.setHex(0xff9436); it.m.emissiveIntensity = 0.3; }
      }
    }
  }
}

// taze ekmeğin tezgâhtaki tıklama bölgesi (başta kapalı)
const landingHit = new THREE.Mesh(
  new THREE.BoxGeometry(0.38, 0.5, 0.38),
  new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
);
landingHit.position.set(LANDING.x, LANDING.y + 0.16, LANDING.z);
landingHit.userData = {
  kind: 'product',
  id: 'koy-ekmegi',
  focus: new THREE.Vector3(...LANDING_VIEW.focus),
  cam: new THREE.Vector3(...LANDING_VIEW.cam),
  enabled: false
};
scene.add(landingHit);
hits.push(landingHit);

// ---------------------------------------------------------------- kamera yönetimi
let camTween = null;
function flyTo(pos, target, dur = 1.0, onDone = null) {
  camTween = {
    t: 0, dur,
    fromPos: camera.position.clone(), toPos: pos.clone(),
    fromTarget: controls.target.clone(), toTarget: target.clone(),
    onDone
  };
  controls.enabled = false;
}
function updateCamTween(dt) {
  if (!camTween) return;
  camTween.t = Math.min(camTween.dur, camTween.t + dt);
  const k = easeInOut(camTween.t / camTween.dur);
  camera.position.lerpVectors(camTween.fromPos, camTween.toPos, k);
  controls.target.lerpVectors(camTween.fromTarget, camTween.toTarget, k);
  camera.lookAt(controls.target);
  if (camTween.t >= camTween.dur) {
    const done = camTween.onDone;
    camTween = null;
    controls.update();
    if (done) done();
  }
}

function shotFor(kind) {
  const portrait = camera.aspect < 0.85;
  if (kind === 'oven') {
    return portrait
      ? { pos: new THREE.Vector3(0.35, 1.78, 1.45), target: new THREE.Vector3(-1.2, 1.12, -2.42) }
      : { pos: new THREE.Vector3(0.05, 1.62, 0.6), target: new THREE.Vector3(-1.25, 1.12, -2.42) };
  }
  // 'counter'
  return portrait
    ? { pos: new THREE.Vector3(0.3, 1.9, 2.95), target: new THREE.Vector3(1.12, 1.02, 0.0) }
    : { pos: new THREE.Vector3(0.32, 1.74, 2.32), target: new THREE.Vector3(1.14, 1.0, 0.02) };
}

let hintHidden = false;
function hideHint() {
  if (hintHidden) return;
  hintHidden = true;
  ui.hideHint();
}

// ---------------------------------------------------------------- ürün açma / kapatma
let productView = null;

function openProduct(data) {
  const p = getProduct(data.id);
  if (!p) return;
  hideHint();
  if (!productView) productView = { pos: camera.position.clone(), target: controls.target.clone() };
  const focus = data.focus.clone();
  let cam = data.cam.clone();
  if (camera.aspect < 0.85) cam = focus.clone().add(cam.clone().sub(focus).multiplyScalar(1.42));
  cam.x = clamp(cam.x, -3.75, 3.75);
  cam.y = clamp(cam.y, 0.7, 3.35);
  cam.z = clamp(cam.z, -3.05, 4.8);
  selectedId = data.id;
  applyHighlight();
  controls.enabled = false;
  flyTo(cam, focus, 0.95, () => { controls.enabled = true; });
  ui.showProduct(p);
}

function closeProduct() {
  const wasOpen = ui.isProductOpen();
  ui.hideProduct();
  selectedId = null;
  applyHighlight();
  if (productView) {
    const v = productView;
    productView = null;
    flyTo(v.pos, v.target, 0.85, () => { controls.enabled = true; });
  } else if (wasOpen) {
    controls.enabled = true;
  }
}

// ---------------------------------------------------------------- fırın animasyonu
let sequenceActive = false;
let savedView = null;

async function startBake() {
  if (sequenceActive || baker.isPlaying()) {
    ui.toast('Usta şimdi ekmeği fırından çıkarıyor, az sabır…');
    return;
  }
  sequenceActive = true;
  hideHint();
  // açık ürün kartı varsa kapat (kamera eski görünüme döner)
  ui.hideProduct();
  selectedId = null;
  hoverId = null;
  applyHighlight();
  savedView = productView ? productView : { pos: camera.position.clone(), target: controls.target.clone() };
  productView = null;
  controls.enabled = false;

  const s = shotFor('oven');
  flyTo(s.pos, s.target, 1.15);

  const done = baker.play((ev) => {
    if (ev === 'start') {
      landingHit.userData.enabled = false;
    } else if (ev === 'inserted') {
      // ufak sarsıntı yok; sadece ışık artışı (ateş zaten kapakla güçleniyor)
    } else if (ev === 'toCounter') {
      const c = shotFor('counter');
      flyTo(c.pos, c.target, 1.7);
    } else if (ev === 'placed') {
      landingHit.userData.enabled = true;
      ui.toast('Taze köy ekmeği tezgâhta — afiyet olsun!');
    } else if (ev === 'toOven') {
      const o = shotFor('oven');
      flyTo(o.pos, o.target, 1.5);
    }
  });

  await done;
  await new Promise((resolve) => {
    flyTo(savedView.pos, savedView.target, 1.05, () => {
      controls.enabled = true;
      resolve();
    });
  });
  sequenceActive = false;
}

// ---------------------------------------------------------------- işaretçi / dokunma
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let pointerDown = null;
let hoverPos = null;
let hoverReq = 0;

function pick(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  const active = hits.filter((h) => h.userData.enabled !== false);
  const inter = raycaster.intersectObjects(active, false);
  if (inter.length) return inter[0].object;
  // küçük ekranda parmakla isabet: ekran uzayında en yakın ürün bölgesi
  const tol = rect.width < 700 ? 38 : 18;
  let best = null;
  let bestD = tol * tol;
  for (const h of active) {
    h.getWorldPosition(_hitV);
    _hitV.project(camera);
    if (_hitV.z > 1) continue;
    const sx = (_hitV.x * 0.5 + 0.5) * rect.width + rect.left;
    const sy = (-_hitV.y * 0.5 + 0.5) * rect.height + rect.top;
    const d = (sx - clientX) ** 2 + (sy - clientY) ** 2;
    if (d < bestD) { bestD = d; best = h; }
  }
  return best;
}
const _hitV = new THREE.Vector3();

function scheduleHover(x, y) {
  hoverPos = { x, y };
  if (hoverReq) return;
  hoverReq = requestAnimationFrame(() => {
    hoverReq = 0;
    if (!hoverPos) return;
    if (sequenceActive || pointerDown) { hoverId = null; applyHighlight(); canvas.classList.remove('is-hover'); return; }
    const hit = pick(hoverPos.x, hoverPos.y);
    hoverId = hit && hit.userData.kind === 'product' ? hit.userData.id : null;
    applyHighlight();
    canvas.classList.toggle('is-hover', !!hit);
  });
}

canvas.addEventListener('pointerdown', (e) => {
  pointerDown = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
  canvas.classList.add('is-dragging');
});

canvas.addEventListener('pointermove', (e) => {
  if (pointerDown) {
    if (!pointerDown.moved && Math.hypot(e.clientX - pointerDown.x, e.clientY - pointerDown.y) > 8) pointerDown.moved = true;
    return;
  }
  if (e.pointerType === 'mouse') scheduleHover(e.clientX, e.clientY);
});

function endPointer(e, cancelled) {
  canvas.classList.remove('is-dragging');
  const d = pointerDown;
  pointerDown = null;
  if (!d || cancelled) return;
  const moved = d.moved || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8;
  const dur = performance.now() - d.t;
  if (!moved && dur < 700) handleTap(e.clientX, e.clientY);
}
canvas.addEventListener('pointerup', (e) => endPointer(e, false));
canvas.addEventListener('pointercancel', (e) => endPointer(e, true));
canvas.addEventListener('pointerleave', () => {
  if (pointerDown) return;
  hoverPos = null;
  hoverId = null;
  applyHighlight();
  canvas.classList.remove('is-hover');
});

function handleTap(x, y) {
  if (sequenceActive || camTween) {
    if (sequenceActive) return;
  }
  const hit = pick(x, y);
  hoverId = null;
  canvas.classList.remove('is-hover');
  if (!hit) {
    if (ui.isProductOpen()) closeProduct();
    else applyHighlight();
    return;
  }
  if (hit.userData.kind === 'oven') {
    startBake();
    return;
  }
  if (hit.userData.kind === 'product') {
    openProduct(hit.userData);
  }
}

window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (ui.isCartOpen()) ui.closeCart();
  else if (ui.isProductOpen()) closeProduct();
});

// ---------------------------------------------------------------- boyutlandırma
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  applyCameraForAspect();
}
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 120));

// ---------------------------------------------------------------- açılış akışı
const loaderFill = $('loader-fill');
const loaderSub = $('loader-sub');
function setProgress(p, text) {
  if (loaderFill) loaderFill.style.width = `${Math.round(clamp(p, 0, 1) * 100)}%`;
  if (text && loaderSub) loaderSub.textContent = text;
}

const clock = new THREE.Clock();
let elapsed = 0;
let running = false;

function frame() {
  requestAnimationFrame(frame);
  if (!running) return;
  const dt = Math.min(0.05, clock.getDelta());
  elapsed += dt;
  bakery.update(dt, elapsed);
  baker.update(dt, elapsed);
  if (camTween) {
    updateCamTween(dt);
  } else {
    if (controls.enabled) {
      controls.update();
      clampCamera();
    }
  }
  renderer.render(scene, camera);
}

async function boot() {
  onResize();
  applyCameraForAspect();
  setHome(true);
  setProgress(0.08, 'Fırın ısınıyor…');
  window.scrollTo(0, 0);

  // modeller (paralel)
  const prog = { koy: 0, somun: 0, simit: 0, pogaca: 0 };
  const report = (kind, p) => {
    prog[kind] = Math.max(prog[kind], p);
    const total = Object.values(prog).reduce((a, b) => a + b, 0) / 4;
    setProgress(0.1 + total * 0.78, 'Ekmekler raflara diziliyor…');
  };
  const keys = Object.keys(MODEL_URLS);
  const loaded = await Promise.all(keys.map((k) => loadTemplate(k, report)));
  keys.forEach((k, i) => { templates[k] = loaded[i]; });

  // statik ürünler
  for (const pl of PRODUCT_PLACEMENTS) {
    const tpl = templates[pl.m];
    if (!tpl) continue;
    const id = pl.m === 'pogaca' ? POGACA_VARIANT[pl.v] : ({ koy: 'koy-ekmegi', somun: 'somun', simit: 'simit' }[pl.m]);
    instantiate(tpl, id, pl.v, { x: pl.x, y: pl.y, z: pl.z, r: pl.r || 0, rx: pl.rx || 0 });
  }

  // taze ekmek (fırıncının çıkaracağı)
  if (templates.koy) {
    const loaf = instantiate(templates.koy, null, null, { x: 0, y: 0, z: 0 });
    loaf.visible = false;
    baker.setLoaf(loaf);
  }

  // ilk kareyi ısıt
  setProgress(0.94, 'Tezgâh hazırlanıyor…');
  renderer.compile(scene, camera);
  renderer.render(scene, camera);
  await wait(60);

  // ipucu metni
  ui.setHint(isCoarse
    ? 'Fırına dokun — ekmeğin fırından çıkışını gör · Raflardaki ürünlere dokun'
    : 'Fırına tıkla — ustanın ekmeği nasıl çıkardığını gör · Raflardaki ürünlere tıkla');

  setProgress(1, 'Afiyet olsun!');
  running = true;
  clock.getDelta();
  frame();

  await wait(350);
  const loader = $('loader');
  if (loader) {
    loader.classList.add('is-done');
    setTimeout(() => loader.remove(), 1000);
  }
}

// test / hata ayıklama kancası
window.koseFirin = {
  get state() {
    return {
      busy: sequenceActive, cart: cart.lines(PRODUCTS), total: cart.total(PRODUCTS),
      cam: camera.position.toArray().map((n) => +n.toFixed(2)),
      target: controls.target.toArray().map((n) => +n.toFixed(2)),
      productOpen: ui.isProductOpen(), cartOpen: ui.isCartOpen(),
      baking: baker.isPlaying(), placed: baker.placed()
    };
  },
  startBake, openProduct: (id) => {
    const z = hits.find((h) => h.userData.kind === 'product' && h.userData.id === id && h.userData.enabled !== false);
    if (z) openProduct(z.userData);
  },
  closeProduct, ui, camera, controls, baker, cart, scene, bakery
};

boot().catch((err) => {
  console.error('[Köşe Fırın] açılış hatası', err);
  setProgress(1, 'Bir aksilik oldu — sayfayı yenileyip tekrar dener misin?');
});
