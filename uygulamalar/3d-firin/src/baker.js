// Köşe Fırın — fırıncı ustası: gövde, kürek, kol IK'sı, fırından ekmek çıkarma zaman çizelgesi
import * as THREE from 'three';

// ---------------------------------------------------------------- zaman çizelgesi (saniye)
export const TIMELINE = {
  lidOpen: [0.0, 0.9],
  raise: [0.45, 1.45],
  insert: [1.45, 2.45],
  scoop: [2.45, 2.95],
  pick: 2.8,
  withdraw: [2.95, 3.95],
  hold: [3.95, 4.35],
  walk1: [4.35, 6.35],
  lower: [6.35, 7.15],
  drop: 7.0,
  settle: 7.45,
  lift: [7.15, 7.6],
  walk2: [7.6, 9.6],
  rest: [9.6, 10.1],
  lidClose: [10.1, 10.85],
  end: 11.15
};

const EVENTS = [
  [0.0, 'start'],
  [TIMELINE.lidOpen[1], 'lidOpen'],
  [TIMELINE.insert[1], 'inserted'],
  [TIMELINE.pick, 'picked'],
  [TIMELINE.withdraw[1], 'withdrawn'],
  [TIMELINE.walk1[0], 'toCounter'],
  [TIMELINE.drop, 'deposit'],
  [TIMELINE.settle, 'placed'],
  [TIMELINE.walk2[0], 'toOven'],
  [TIMELINE.lidClose[1], 'lidClosed'],
  [TIMELINE.end, 'done']
];

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const seg = (t, a, b) => clamp01((t - a) / (b - a));
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOut = (x) => 1 - Math.pow(1 - x, 3);
const easeIn = (x) => x * x * x;
const lerp = (a, b, k) => a + (b - a) * k;
const lerpAngle = (a, b, k) => {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
};

const _up = new THREE.Vector3(0, 1, 0);
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _q = new THREE.Quaternion();

function placeSegment(mesh, a, b) {
  _v3.subVectors(b, a);
  const len = _v3.length();
  mesh.position.copy(a);
  if (len > 1e-5) {
    _q.setFromUnitVectors(_up, _v3.divideScalar(len));
    mesh.quaternion.copy(_q);
  }
  mesh.scale.set(1, len, 1);
}

function solveTwoBone(S, T, L1, L2, pole, outE, outH) {
  _v1.subVectors(T, S);
  let dist = _v1.length();
  if (dist < 1e-4) { _v1.set(0, -1, 0); dist = 1e-4; }
  _v1.divideScalar(dist);
  const d = Math.min(Math.max(dist, Math.abs(L1 - L2) + 0.005), L1 + L2 - 0.005);
  const x = (d * d + L1 * L1 - L2 * L2) / (2 * d);
  const h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
  _v2.copy(pole).addScaledVector(_v1, -pole.dot(_v1));
  if (_v2.lengthSq() < 1e-6) _v2.set(0, -1, 0).addScaledVector(_v1, _v1.y);
  _v2.normalize();
  outE.copy(S).addScaledVector(_v1, x).addScaledVector(_v2, h);
  outH.copy(S).addScaledVector(_v1, d);
}

export function createBaker(scene, { oven, landing, low = false }) {
  const A = new THREE.Vector3(-0.74, 0, -1.52);
  const B = new THREE.Vector3(1.05, 0, -0.95);
  const yawA = Math.atan2(oven.mouth.x - A.x, oven.mouth.z - 0.28 - A.z);
  const yawB = 0;
  const yawWalk1 = Math.atan2(B.x - A.x, B.z - A.z);
  const yawWalk2 = Math.atan2(A.x - B.x, A.z - B.z);

  const M = {
    skin: new THREE.MeshStandardMaterial({ color: 0xd6a17b, roughness: 0.72 }),
    shirt: new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.88 }),
    apron: new THREE.MeshStandardMaterial({ color: 0xf1e9da, roughness: 0.9 }),
    apronTie: new THREE.MeshStandardMaterial({ color: 0xd9c8aa, roughness: 0.9 }),
    trousers: new THREE.MeshStandardMaterial({ color: 0x30323b, roughness: 0.9 }),
    shoe: new THREE.MeshStandardMaterial({ color: 0x2c1d13, roughness: 0.7 }),
    cap: new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.86 }),
    hair: new THREE.MeshStandardMaterial({ color: 0x4a403a, roughness: 0.9 }),
    eye: new THREE.MeshStandardMaterial({ color: 0x1a120e, roughness: 0.4 }),
    peelWood: new THREE.MeshStandardMaterial({ color: 0xc9a26c, roughness: 0.7 })
  };

  // ------------------------------------------------------------ gövde
  const group = new THREE.Group();
  group.name = 'firinci';
  scene.add(group);

  const mesh = (geo, mat, x = 0, y = 0, z = 0, parent = group) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // bacaklar (kalça pivotlu)
  const makeLeg = (sx) => {
    const leg = new THREE.Group();
    leg.position.set(sx, 0.95, 0);
    group.add(leg);
    const capsule = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.70, 6, 12), M.trousers);
    capsule.position.y = -0.43;
    capsule.castShadow = true;
    leg.add(capsule);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.075, 0.27), M.shoe);
    shoe.position.set(0, -0.905, 0.055);
    shoe.castShadow = true;
    leg.add(shoe);
    return leg;
  };
  const legL = makeLeg(0.105);
  const legR = makeLeg(-0.105);

  // gövde (bel pivotlu — öne eğilme)
  const torso = new THREE.Group();
  torso.position.set(0, 0.92, 0);
  group.add(torso);

  const hip = mesh(new THREE.CylinderGeometry(0.20, 0.205, 0.16, 16), M.trousers, 0, 0.02, 0, torso);
  hip.scale.z = 0.74;

  const chest = mesh(new THREE.CapsuleGeometry(0.185, 0.30, 8, 18), M.shirt, 0, 0.34, 0, torso);
  chest.scale.set(1.07, 1, 0.74);

  // önlük (önden sarılı açık silindir)
  const apron = mesh(new THREE.CylinderGeometry(0.197, 0.218, 0.76, 20, 1, true, -0.95, 1.9), M.apron, 0, 0.21, 0, torso);
  apron.scale.z = 0.8;
  apron.material.side = THREE.DoubleSide;
  mesh(new THREE.BoxGeometry(0.16, 0.12, 0.014), M.apronTie, 0, 0.14, 0.166, torso);
  const belt = mesh(new THREE.TorusGeometry(0.203, 0.014, 6, 24), M.apronTie, 0, 0.055, 0, torso);
  belt.rotation.x = Math.PI / 2;
  belt.scale.z = 0.78;
  // askılar
  for (const sx of [-0.085, 0.085]) {
    const strap = mesh(new THREE.BoxGeometry(0.03, 0.18, 0.014), M.apron, sx, 0.64, 0.1, torso);
    strap.rotation.x = -0.42;
  }

  // baş
  const head = new THREE.Group();
  head.position.set(0, 0.68, 0.01);
  torso.add(head);
  mesh(new THREE.CylinderGeometry(0.05, 0.056, 0.11, 12), M.skin, 0, -0.03, 0, head);
  const skull = mesh(new THREE.SphereGeometry(0.115, 22, 18), M.skin, 0, 0.075, 0, head);
  skull.scale.set(0.95, 1.1, 0.98);
  mesh(new THREE.SphereGeometry(0.021, 10, 8), M.skin, 0, 0.062, 0.113, head); // burun
  for (const sx of [-0.11, 0.11]) mesh(new THREE.SphereGeometry(0.026, 10, 8), M.skin, sx, 0.075, 0, head); // kulaklar
  for (const sx of [-0.042, 0.042]) {
    mesh(new THREE.SphereGeometry(0.012, 8, 8), M.eye, sx, 0.098, 0.099, head);
    const brow = mesh(new THREE.BoxGeometry(0.05, 0.013, 0.012), M.hair, sx, 0.128, 0.1, head);
    brow.rotation.z = sx > 0 ? 0.1 : -0.1;
  }
  // bıyık
  const moustache = mesh(new THREE.BoxGeometry(0.088, 0.022, 0.02), M.hair, 0, 0.026, 0.106, head);
  moustache.rotation.x = 0.15;
  // kep
  const capBand = mesh(new THREE.CylinderGeometry(0.128, 0.134, 0.085, 20), M.cap, 0, 0.2, -0.005, head);
  capBand.scale.z = 1.02;
  const capTop = mesh(new THREE.SphereGeometry(0.129, 18, 12), M.cap, 0, 0.236, -0.005, head);
  capTop.scale.set(1, 0.5, 1.02);
  // ense saçı (yalnız arka yarım — yüzü sarmaz)
  const hairBack = mesh(new THREE.SphereGeometry(0.114, 14, 10, Math.PI, Math.PI, Math.PI * 0.46, Math.PI * 0.3), M.hair, 0, 0.07, -0.004, head);
  hairBack.scale.set(0.96, 1.1, 0.98);

  // ------------------------------------------------------------ kol parçaları (dünya uzayında, IK ile)
  const armGeoUpper = new THREE.CylinderGeometry(0.05, 0.06, 1, 10);
  armGeoUpper.translate(0, 0.5, 0);
  const armGeoFore = new THREE.CylinderGeometry(0.038, 0.047, 1, 10);
  armGeoFore.translate(0, 0.5, 0);
  const mkArm = (geo, mat) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.frustumCulled = false;
    scene.add(m);
    return m;
  };
  const upperR = mkArm(armGeoUpper, M.shirt), upperL = mkArm(armGeoUpper, M.shirt);
  const foreR = mkArm(armGeoFore, M.skin), foreL = mkArm(armGeoFore, M.skin);
  const handR = mkArm(new THREE.SphereGeometry(0.05, 10, 8), M.skin), handL = mkArm(new THREE.SphereGeometry(0.05, 10, 8), M.skin);
  handR.scale.set(1, 0.9, 1.15); handL.scale.set(1, 0.9, 1.15);

  // ------------------------------------------------------------ kürek (fırıncı küreği)
  const peel = new THREE.Group();
  peel.name = 'kurek';
  scene.add(peel);
  {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.021, 1.34, 10), M.peelWood);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.03; // -0.64 .. 0.70
    shaft.castShadow = true;
    peel.add(shaft);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), M.peelWood);
    knob.position.z = -0.64;
    knob.castShadow = true;
    peel.add(knob);
    // kürek tablası: öne doğru daralan yuvarlak uçlu
    const s = new THREE.Shape();
    s.moveTo(-0.17, -0.25);
    s.lineTo(0.17, -0.25);
    s.lineTo(0.17, 0.07);
    s.quadraticCurveTo(0.165, 0.17, 0.11, 0.25);
    s.lineTo(-0.11, 0.25);
    s.quadraticCurveTo(-0.165, 0.17, -0.17, 0.07);
    s.closePath();
    const pg = new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 10 });
    pg.rotateX(Math.PI / 2);       // şekil düzlemi XZ'ye
    pg.translate(0, 0.011, 0.86);  // kalınlık ortalanır, tabla merkezi z=0.86
    const paddle = new THREE.Mesh(pg, M.peelWood);
    paddle.castShadow = true;
    peel.add(paddle);
  }
  const GRIP_R = new THREE.Vector3(0, 0, -0.34);
  const GRIP_L = new THREE.Vector3(0, 0, 0.02);
  const LOAF_SEAT = new THREE.Vector3(0, 0.016, 0.86);

  // ------------------------------------------------------------ buhar
  const steamGroup = new THREE.Group();
  scene.add(steamGroup);
  const steamSprites = [];
  {
    const tex = makeSteamTexture();
    for (let i = 0; i < (low ? 8 : 12); i++) {
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, color: 0xfff6e8, fog: false }));
      spr.visible = false;
      steamGroup.add(spr);
      steamSprites.push({ spr, phase: i / 12 + Math.random() * 0.08, ox: (Math.random() - 0.5) * 0.12, oz: (Math.random() - 0.5) * 0.12, sp: 0.55 + Math.random() * 0.35 });
    }
  }
  function makeSteamTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.22)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // ------------------------------------------------------------ kürek pozları
  // Fırın ağzına nişan hattı
  const P_OUT = new THREE.Vector3(-1.36, 1.09, -2.03);
  const P_IN = new THREE.Vector3(-1.56, 0.955, -2.96);
  const aimDir = new THREE.Vector3().subVectors(P_IN, P_OUT).normalize();
  const AIM = {
    yaw: Math.atan2(aimDir.x, aimDir.z),
    pitch: Math.asin(-aimDir.y)
  };
  const originOut = new THREE.Vector3().copy(P_OUT).addScaledVector(aimDir, -0.86);
  const originIn = new THREE.Vector3().copy(P_IN).addScaledVector(aimDir, -0.86);
  const originInScoop = new THREE.Vector3().copy(originIn).addScaledVector(aimDir, -0.05);
  originInScoop.y += 0.02;

  // Tezgâh üstü pozları (istasyon B, yaw = 0)
  const OVER_POS = new THREE.Vector3(1.05, 1.50, -0.70);
  const OVER = { pitch: 0.40 };
  const DEPOSIT_POS = new THREE.Vector3(1.05, 1.50, -0.655);
  const DEPOSIT = { pitch: 0.42 };

  function carryPose(rootPos, yaw, target) {
    // kürek gövdenin önünde, yatay taşınıyor
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    target.pos.set(rootPos.x + fx * 0.30, 1.16, rootPos.z + fz * 0.30 - 0.04);
    target.yaw = yaw;
    target.pitch = -0.03;
    return target;
  }
  function restPose(rootPos, yaw, target) {
    // kürek omuz hizasında dimdik, usta bekliyor
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    target.pos.set(rootPos.x + fx * 0.24 + rx * 0.27, 1.07, rootPos.z + fz * 0.24 + rz * 0.27);
    target.yaw = yaw + 0.15;
    target.pitch = -1.2;
    return target;
  }

  // ------------------------------------------------------------ durum
  const state = {
    playing: false,
    t: 0,
    evIdx: 0,
    onEvent: null,
    resolve: null,
    idleT: 0
  };
  let loaf = null;         // taze ekmek (main'den verilir)
  let loafRy = 0.4;
  let loafDetached = false;
  let loafFrom = new THREE.Vector3();
  let loafFinal = landing.clone();
  let placed = false;      // tezgâhta duruyor mu
  let steamUntil = -1;

  function attachLoafToPeel() {
    if (!loaf) return;
    peel.add(loaf);
    loaf.position.copy(LOAF_SEAT);
    loaf.rotation.set(0, loafRy, 0);
    loaf.visible = true;
  }

  function play(onEvent) {
    if (state.playing) return null;
    state.playing = true;
    state.t = 0;
    state.evIdx = 0;
    state.onEvent = onEvent;
    loafDetached = false;
    placed = false;
    steamUntil = -1;
    // önceki ekmek tezgâhtaysa kaldır (yeni ekmek gelecek)
    if (loaf && loaf.parent !== peel) loaf.visible = false;
    return new Promise((resolve) => { state.resolve = resolve; });
  }

  function setLoaf(obj) {
    loaf = obj;
    if (loaf) {
      loaf.visible = false;
      scene.add(loaf);
    }
  }

  // ------------------------------------------------------------ poz hesabı
  const rootPos = new THREE.Vector3();
  const pose = { pos: new THREE.Vector3(), yaw: 0, pitch: 0 };
  const poseFrom = { pos: new THREE.Vector3(), yaw: 0, pitch: 0 };
  const poseTo = { pos: new THREE.Vector3(), yaw: 0, pitch: 0 };
  const tmpCarry = { pos: new THREE.Vector3(), yaw: 0, pitch: 0 };

  function blendPose(k, from, to, out) {
    out.pos.lerpVectors(from.pos, to.pos, k);
    out.yaw = lerpAngle(from.yaw, to.yaw, k);
    out.pitch = lerp(from.pitch, to.pitch, k);
    return out;
  }

  function computePose(t) {
    // Varsayılan: A istasyonunda bekleme
    rootPos.copy(A);
    let yaw = yawA;
    let lean = 0;
    let walkPhase = 0;
    let walking = 0;
    let bob = 0;

    const T = TIMELINE;
    const after = (a, b) => t >= a && t < b;
    void after;

    if (t < T.raise[0]) {
      // kapak açılırken usta hazır bekliyor
      restPose(A, yawA, pose);
      lean = 0.02;
    } else if (t < T.raise[1]) {
      const k = easeInOut(seg(t, T.raise[0], T.raise[1]));
      restPose(A, yawA, poseFrom);
      poseTo.pos.copy(originOut); poseTo.yaw = AIM.yaw; poseTo.pitch = AIM.pitch;
      blendPose(k, poseFrom, poseTo, pose);
      lean = lerp(0.02, 0.06, k);
    } else if (t < T.insert[0]) {
      pose.pos.copy(originOut); pose.yaw = AIM.yaw; pose.pitch = AIM.pitch;
      lean = 0.06 + Math.sin((t - T.raise[1]) * 4) * 0.01;
    } else if (t < T.insert[1]) {
      const k = easeInOut(seg(t, T.insert[0], T.insert[1]));
      pose.pos.lerpVectors(originOut, originIn, k);
      pose.yaw = AIM.yaw;
      pose.pitch = AIM.pitch;
      lean = lerp(0.06, 0.15, k);
    } else if (t < T.scoop[0]) {
      pose.pos.copy(originIn); pose.yaw = AIM.yaw; pose.pitch = AIM.pitch; lean = 0.15;
    } else if (t < T.scoop[1]) {
      const k = easeInOut(seg(t, T.scoop[0], T.scoop[1]));
      pose.pos.lerpVectors(originIn, originInScoop, k);
      pose.yaw = AIM.yaw;
      pose.pitch = lerp(AIM.pitch, AIM.pitch - 0.10, k); // tablayı hafif yukarı kaldır
      lean = 0.15 - 0.02 * k;
    } else if (t < T.withdraw[0]) {
      pose.pos.copy(originInScoop); pose.yaw = AIM.yaw; pose.pitch = AIM.pitch - 0.10; lean = 0.13;
    } else if (t < T.withdraw[1]) {
      const k = easeInOut(seg(t, T.withdraw[0], T.withdraw[1]));
      poseFrom.pos.copy(originInScoop); poseFrom.yaw = AIM.yaw; poseFrom.pitch = AIM.pitch - 0.10;
      poseTo.pos.copy(originOut); poseTo.yaw = AIM.yaw; poseTo.pitch = 0.05;
      blendPose(k, poseFrom, poseTo, pose);
      lean = lerp(0.13, 0.05, k);
    } else if (t < T.hold[0]) {
      pose.pos.copy(originOut); pose.yaw = AIM.yaw; pose.pitch = 0.05; lean = 0.05;
    } else if (t < T.hold[1]) {
      const k = easeOut(seg(t, T.hold[0], T.hold[1]));
      poseFrom.pos.copy(originOut); poseFrom.yaw = AIM.yaw; poseFrom.pitch = 0.05;
      carryPose(A, yawA, poseTo);
      blendPose(k, poseFrom, poseTo, pose);
      lean = lerp(0.05, 0.0, k);
    } else if (t < T.walk1[0]) {
      carryPose(A, yawA, pose); lean = 0;
    } else if (t < T.walk1[1]) {
      // A → B yürüyüş
      const lt = t - T.walk1[0], dur = T.walk1[1] - T.walk1[0];
      const u = easeInOut(lt / dur);
      rootPos.lerpVectors(A, B, u);
      yaw = yawDuringWalk(lt, dur, yawA, yawB, yawWalk1);
      walkPhase = (u * A.distanceTo(B)) / 0.6 * Math.PI;
      walking = 1; bob = Math.abs(Math.sin(walkPhase)) * 0.028;
      carryPose(rootPos, yaw, pose);
      lean = 0.03;
    } else if (t < T.lower[0]) {
      rootPos.copy(B); yaw = yawB;
      carryPose(B, yawB, pose); lean = 0.02;
    } else if (t < T.lower[1]) {
      rootPos.copy(B); yaw = yawB;
      const k = easeInOut(seg(t, T.lower[0], T.lower[1]));
      carryPose(B, yawB, poseFrom);
      poseTo.pos.copy(DEPOSIT_POS); poseTo.yaw = 0; poseTo.pitch = DEPOSIT.pitch;
      blendPose(k, poseFrom, poseTo, pose);
      lean = lerp(0.02, 0.11, k);
    } else if (t < T.lift[0]) {
      rootPos.copy(B); yaw = yawB;
      pose.pos.copy(DEPOSIT_POS); pose.yaw = 0; pose.pitch = DEPOSIT.pitch; lean = 0.11;
    } else if (t < T.lift[1]) {
      rootPos.copy(B); yaw = yawB;
      const k = easeInOut(seg(t, T.lift[0], T.lift[1]));
      poseFrom.pos.copy(DEPOSIT_POS); poseFrom.yaw = 0; poseFrom.pitch = DEPOSIT.pitch;
      carryPose(B, yawB, poseTo);
      blendPose(k, poseFrom, poseTo, pose);
      lean = lerp(0.11, 0.0, k);
    } else if (t < T.walk2[0]) {
      rootPos.copy(B); yaw = yawB;
      carryPose(B, yawB, pose); lean = 0;
    } else if (t < T.walk2[1]) {
      // B → A dönüş
      const lt = t - T.walk2[0], dur = T.walk2[1] - T.walk2[0];
      const u = easeInOut(lt / dur);
      rootPos.lerpVectors(B, A, u);
      yaw = yawDuringWalk(lt, dur, yawB, yawA, yawWalk2);
      walkPhase = (u * A.distanceTo(B)) / 0.6 * Math.PI;
      walking = 1; bob = Math.abs(Math.sin(walkPhase)) * 0.028;
      carryPose(rootPos, yaw, pose);
      lean = 0.03;
    } else if (t < T.rest[0]) {
      rootPos.copy(A); yaw = yawA;
      carryPose(A, yawA, pose); lean = 0;
    } else if (t < T.rest[1]) {
      rootPos.copy(A); yaw = yawA;
      const k = easeInOut(seg(t, T.rest[0], T.rest[1]));
      carryPose(A, yawA, poseFrom);
      restPose(A, yawA, poseTo);
      blendPose(k, poseFrom, poseTo, pose);
      lean = 0;
    } else {
      rootPos.copy(A); yaw = yawA;
      restPose(A, yawA, pose); lean = 0.015;
    }

    return { yaw, lean, walkPhase, walking, bob };
  }

  function yawDuringWalk(lt, dur, yawStart, yawEnd, yawWalk) {
    const turn = Math.min(0.5, dur * 0.3);
    if (lt < turn) return lerpAngle(yawStart, yawWalk, easeInOut(lt / turn));
    if (lt > dur - turn) return lerpAngle(yawWalk, yawEnd, easeInOut((lt - (dur - turn)) / turn));
    return yawWalk;
  }

  // ------------------------------------------------------------ güncelleme
  let lastT = 0;

  function update(dt, t) {
    state.idleT += dt;
    let ev = null;

    if (state.playing) {
      state.t += dt;
      const st = state.t;
      // olaylar
      while (state.evIdx < EVENTS.length && st >= EVENTS[state.evIdx][0]) {
        ev = EVENTS[state.evIdx][1];
        state.evIdx++;
        if (state.onEvent) state.onEvent(ev);
      }
      // ekmek tablaya alındı
      if (st >= TIMELINE.pick && !loafDetached && !placed) {
        if (loaf && loaf.parent !== peel) attachLoafToPeel();
      }
      // tezgâha bırakılıyor
      if (st >= TIMELINE.drop && !loafDetached && loaf && loaf.parent === peel) {
        peel.updateMatrixWorld(true);
        loaf.updateMatrixWorld(true);
        loaf.matrixWorld.decompose(loafFrom, _q, _v1);
        scene.add(loaf);
        loaf.position.copy(loafFrom);
        loaf.quaternion.copy(_q);
        loafDetached = true;
        loaf.visible = true;
      }
      if (loafDetached && !placed) {
        const u = clamp01((st - TIMELINE.drop) / (TIMELINE.settle - TIMELINE.drop));
        const e = easeOut(u);
        loaf.position.set(
          lerp(loafFrom.x, loafFinal.x, e),
          lerp(loafFrom.y, loafFinal.y, e) + Math.sin(u * Math.PI) * 0.035,
          lerp(loafFrom.z, loafFinal.z, e)
        );
        loaf.rotation.set((1 - e) * 0.25, loafRy, (1 - e) * 0.12);
        if (u >= 1) {
          placed = true;
          loaf.position.copy(loafFinal);
          loaf.rotation.set(0, loafRy, 0);
          steamUntil = st + 7.5;
        }
      }
      if (st >= TIMELINE.end) {
        state.playing = false;
        state.t = TIMELINE.end;
        const r = state.resolve;
        state.resolve = null;
        if (r) r();
      }
    }

    // --- poz
    let res;
    if (state.playing) {
      res = computePose(state.t);
    } else {
      // bekleme: nefes gibi hafif salınım
      res = computePose(TIMELINE.end);
      pose.pos.y += Math.sin(t * 1.1) * 0.004;
    }

    // gövde
    group.position.set(rootPos.x, res.bob, rootPos.z);
    group.rotation.y = res.yaw;
    torso.rotation.x = res.lean + Math.sin(t * 1.3) * 0.008;
    head.rotation.y = state.playing ? Math.sin(state.t * 0.9) * 0.05 : Math.sin(t * 0.35) * 0.12;
    head.rotation.x = state.playing ? 0.06 : Math.sin(t * 0.5) * 0.03;

    // bacaklar
    const sw = res.walking ? Math.sin(res.walkPhase) * 0.5 : 0;
    legL.rotation.x = lerp(legL.rotation.x, sw, res.walking ? 1 : Math.min(1, dt * 8));
    legR.rotation.x = lerp(legR.rotation.x, -sw, res.walking ? 1 : Math.min(1, dt * 8));

    // kürek
    peel.position.copy(pose.pos);
    peel.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ');

    // kapak & ateş
    let lidK = 0;
    if (state.playing) {
      const st = state.t;
      if (st < TIMELINE.lidOpen[1]) lidK = easeOut(seg(st, TIMELINE.lidOpen[0], TIMELINE.lidOpen[1]));
      else if (st < TIMELINE.lidClose[0]) lidK = 1;
      else lidK = 1 - easeIn(seg(st, TIMELINE.lidClose[0], TIMELINE.lidClose[1]));
    }
    oven.setLidOpen(lidK);
    oven.setFireBoost(lidK);

    // --- kollar (IK)
    group.updateMatrixWorld(true);
    peel.updateMatrixWorld(true);

    const sR = torso.localToWorld(_v1.set(-0.215, 0.50, 0.01)).clone();
    const sL = torso.localToWorld(_v1.set(0.215, 0.50, 0.01)).clone();
    const tR = peel.localToWorld(_v1.copy(GRIP_R)).clone();
    const tL = peel.localToWorld(_v1.copy(GRIP_L)).clone();

    const cy = Math.cos(res.yaw), sy = Math.sin(res.yaw);
    const rightW = new THREE.Vector3(cy, 0, -sy); // modelin sol yönü (+X)
    const down = new THREE.Vector3(0, -1, 0);
    const poleR = new THREE.Vector3().addScaledVector(rightW, -0.5).addScaledVector(down, 0.8).setY(-0.8);
    const poleL = new THREE.Vector3().addScaledVector(rightW, 0.5).addScaledVector(down, 0.8).setY(-0.8);

    const L1 = 0.32, L2 = 0.33;
    const eR = new THREE.Vector3(), hR = new THREE.Vector3();
    const eL = new THREE.Vector3(), hL = new THREE.Vector3();
    solveTwoBone(sR, tR, L1, L2, poleR, eR, hR);
    solveTwoBone(sL, tL, L1, L2, poleL, eL, hL);

    placeSegment(upperR, sR, eR);
    placeSegment(foreR, eR, hR);
    handR.position.copy(hR);
    placeSegment(upperL, sL, eL);
    placeSegment(foreL, eL, hL);
    handL.position.copy(hL);

    // --- buhar
    const steamOn = state.playing && state.t >= TIMELINE.withdraw[1] && (steamUntil < 0 || state.t < steamUntil);
    const steamAfter = !state.playing && steamUntil > 0 && steamUntil > 0 && performance.now() / 1000 < 0 && false;
    void steamAfter;
    if (steamOn) {
      // grup ekmeğin olduğu yerde
      if (loaf && loaf.visible) {
        loaf.getWorldPosition(_v2);
        steamGroup.position.copy(_v2);
      }
      const fade = steamUntil > 0 ? clamp01((steamUntil - state.t) / 2.2) : 1;
      for (const s of steamSprites) {
        const life = ((t * s.sp + s.phase * 3) % 1 + 1) % 1;
        s.spr.visible = true;
        s.spr.position.set(s.ox + Math.sin(t * 0.9 + s.phase * 20) * 0.045 * life, 0.1 + life * 0.52, s.oz + Math.cos(t * 0.7 + s.phase * 17) * 0.035 * life);
        const sc = 0.14 + life * 0.26;
        s.spr.scale.set(sc, sc, 1);
        s.spr.material.opacity = Math.min(1, life * 5) * (1 - life) * 0.34 * fade;
      }
    } else if (placed && state.playing && steamUntil > state.t) {
      // yerleştikten sonra tezgâh başında tüter
      steamGroup.position.copy(loafFinal);
      const fade = clamp01((steamUntil - state.t) / 2.2);
      for (const s of steamSprites) {
        const life = ((t * s.sp + s.phase * 3) % 1 + 1) % 1;
        s.spr.visible = true;
        s.spr.position.set(s.ox + Math.sin(t * 0.9 + s.phase * 20) * 0.045 * life, 0.1 + life * 0.52, s.oz + Math.cos(t * 0.7 + s.phase * 17) * 0.035 * life);
        const sc = 0.14 + life * 0.26;
        s.spr.scale.set(sc, sc, 1);
        s.spr.material.opacity = Math.min(1, life * 5) * (1 - life) * 0.34 * fade;
      }
    } else {
      for (const s of steamSprites) s.spr.visible = false;
    }

    lastT = t;
  }

  // ------------------------------------------------------------ ilk yerleşim
  group.position.copy(A);
  group.rotation.y = yawA;
  restPose(A, yawA, pose);
  peel.position.copy(pose.pos);
  peel.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ');
  update(0.016, 0);

  return {
    group,
    peel,
    setLoaf,
    play,
    update,
    isPlaying: () => state.playing,
    landing: landing.clone(),
    getLoaf() { return loaf; },
    placed: () => placed
  };
}
