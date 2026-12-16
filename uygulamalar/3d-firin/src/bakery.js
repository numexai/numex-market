// Köşe Fırın — taş fırın içi: oda, fırın, ateş, pencere, tezgâh, raflar
import * as THREE from 'three';
import { makeTextures, cloneTexture, rng, makeFlameMaterial, makeShaftMaterial, makeBurlapTexture } from './textures.js';

export const ROOM = { halfW: 4.2, zBack: -3.4, zFront: 5.2, wallH: 2.7, vaultRise: 1.55 };
export const OVEN = { x: -1.55, w: 2.62, depth: 1.18, frontZ: ROOM.zBack + 1.18, bodyTop: 2.27 };
export const MOUTH = { radius: 0.41, bottom: 0.80, spring: 1.12, top: 1.53 };
export const COUNTER = { cx: 1.72, cz: 0.22, w: 2.7, d: 1.08, topY: 0.96 };
export const LANDING = new THREE.Vector3(1.05, 0.963, 0.20);
export const SHELF_Y = [1.06, 1.60, 2.14];
export const SHELF = { x0: 0.80, x1: 3.98, z: -3.19 };

/** Raflardaki tıklanabilir ürün bölgeleri (id, kutu, odak noktası, kamera) */
export const PRODUCT_ZONES = [
  { id: 'peynirli-pogaca', center: [1.47, 1.205, -3.12], size: [1.04, 0.34, 0.46], focus: [1.47, 1.12, -3.12], cam: [1.12, 1.38, -1.66] },
  { id: 'zeytinli-pogaca', center: [2.53, 1.205, -3.12], size: [1.04, 0.34, 0.46], focus: [2.53, 1.12, -3.12], cam: [2.28, 1.38, -1.64] },
  { id: 'simit', center: [3.46, 1.26, -3.12], size: [0.84, 0.52, 0.46], focus: [3.46, 1.20, -3.12], cam: [3.16, 1.44, -1.60] },
  { id: 'koy-ekmegi', center: [1.70, 1.745, -3.12], size: [1.50, 0.42, 0.46], focus: [1.70, 1.66, -3.12], cam: [1.40, 1.92, -1.58] },
  { id: 'somun', center: [3.10, 1.745, -3.12], size: [1.20, 0.42, 0.46], focus: [3.10, 1.66, -3.12], cam: [2.85, 1.92, -1.56] },
  { id: 'koy-ekmegi', center: [1.60, 2.285, -3.12], size: [1.40, 0.42, 0.46], focus: [1.60, 2.20, -3.12], cam: [1.42, 2.50, -1.64] },
  { id: 'somun', center: [2.82, 2.285, -3.12], size: [0.96, 0.42, 0.46], focus: [2.82, 2.20, -3.12], cam: [2.62, 2.50, -1.60] },
  { id: 'simit', center: [3.62, 2.34, -3.12], size: [0.60, 0.52, 0.46], focus: [3.62, 2.28, -3.12], cam: [3.38, 2.58, -1.64] }
];

/** Taze ekmeğin tezgâha konduğu noktanın kameradan görünümü */
export const LANDING_VIEW = { focus: [1.05, 1.02, 0.20], cam: [0.62, 1.56, 1.66] };

/** Raf ve tezgâhtaki statik ürün yerleşimi: m=model anahtarı, v=çeşni, y=oturduğu yüzey, r=Y dönüşü, rx=eğim */
export const PRODUCT_PLACEMENTS = [
  // 1. raf (y = 1.06): poğaçalar tepsilerde, simitler sağda
  { m: 'pogaca', v: 'peynirli', x: 1.08, y: 1.082, z: -3.17, r: 0.30 },
  { m: 'pogaca', v: 'peynirli', x: 1.28, y: 1.082, z: -3.09, r: -0.20 },
  { m: 'pogaca', v: 'peynirli', x: 1.50, y: 1.082, z: -3.17, r: 0.10 },
  { m: 'pogaca', v: 'peynirli', x: 1.70, y: 1.082, z: -3.08, r: -0.40 },
  { m: 'pogaca', v: 'peynirli', x: 1.88, y: 1.082, z: -3.16, r: 0.25 },
  { m: 'pogaca', v: 'zeytinli', x: 2.14, y: 1.082, z: -3.17, r: 0.20 },
  { m: 'pogaca', v: 'zeytinli', x: 2.35, y: 1.082, z: -3.09, r: -0.25 },
  { m: 'pogaca', v: 'zeytinli', x: 2.56, y: 1.082, z: -3.17, r: 0.15 },
  { m: 'pogaca', v: 'zeytinli', x: 2.76, y: 1.082, z: -3.08, r: -0.35 },
  { m: 'pogaca', v: 'zeytinli', x: 2.93, y: 1.082, z: -3.15, r: 0.30 },
  { m: 'simit', x: 3.20, y: 1.063, z: -3.16, r: 0.0 },
  { m: 'simit', x: 3.21, y: 1.105, z: -3.15, r: 0.55 },
  { m: 'simit', x: 3.19, y: 1.147, z: -3.16, r: 1.10 },
  { m: 'simit', x: 3.45, y: 1.063, z: -3.07, r: 0.40 },
  { m: 'simit', x: 3.62, y: 1.132, z: -3.30, r: 0.15, rx: -1.18 },
  // 2. raf (y = 1.60): köy ekmeği ve somun
  { m: 'koy', x: 1.02, y: 1.602, z: -3.20, r: 0.18 },
  { m: 'koy', x: 1.34, y: 1.602, z: -3.14, r: -0.22 },
  { m: 'koy', x: 1.66, y: 1.602, z: -3.20, r: 0.10 },
  { m: 'koy', x: 1.98, y: 1.602, z: -3.14, r: -0.30 },
  { m: 'koy', x: 2.30, y: 1.602, z: -3.20, r: 0.16 },
  { m: 'somun', x: 2.72, y: 1.602, z: -3.16, r: 0.12 },
  { m: 'somun', x: 3.05, y: 1.602, z: -3.20, r: -0.20 },
  { m: 'somun', x: 3.38, y: 1.602, z: -3.14, r: 0.24 },
  { m: 'somun', x: 3.72, y: 1.602, z: -3.19, r: 0.05 },
  // 3. raf (y = 2.14)
  { m: 'koy', x: 1.02, y: 2.142, z: -3.20, r: 0.22 },
  { m: 'koy', x: 1.36, y: 2.142, z: -3.14, r: -0.18 },
  { m: 'koy', x: 1.70, y: 2.142, z: -3.20, r: 0.12 },
  { m: 'koy', x: 2.04, y: 2.142, z: -3.15, r: -0.26 },
  { m: 'somun', x: 2.50, y: 2.142, z: -3.16, r: 0.20 },
  { m: 'somun', x: 2.82, y: 2.142, z: -3.20, r: -0.20 },
  { m: 'somun', x: 3.12, y: 2.142, z: -3.14, r: 0.25 },
  { m: 'simit', x: 3.42, y: 2.143, z: -3.15, r: 0.0 },
  { m: 'simit', x: 3.43, y: 2.185, z: -3.15, r: 0.6 },
  { m: 'simit', x: 3.68, y: 2.212, z: -3.30, r: 0.10, rx: -1.18 },
  // Tezgâhüstü (y = 0.96)
  { m: 'koy', x: 2.60, y: 0.962, z: -0.10, r: 0.50 },
  { m: 'simit', x: 2.58, y: 0.968, z: 0.31, r: 0.30 },
  { m: 'simit', x: 2.76, y: 0.968, z: 0.22, r: -0.40 }
];

function std(o) {
  return new THREE.MeshStandardMaterial(o);
}

function makeSignCanvas(line1, line2) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 288;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 512, 288);
  g.addColorStop(0, '#6f4a29');
  g.addColorStop(0.5, '#855c35');
  g.addColorStop(1, '#5d3c20');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 288);
  const r = rng(5);
  for (let i = 0; i < 90; i++) {
    ctx.strokeStyle = `rgba(30,16,8,${0.06 + r() * 0.12})`;
    ctx.lineWidth = 1 + r() * 2;
    ctx.beginPath();
    const y = r() * 288;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(170, y + (r() - 0.5) * 14, 340, y + (r() - 0.5) * 14, 512, y + (r() - 0.5) * 8);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(28,14,6,0.7)';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 488, 264);
  ctx.fillStyle = '#f3e2c2';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 96px Georgia, "Times New Roman", serif';
  ctx.fillText(line1, 256, 104);
  ctx.font = '600 58px Georgia, "Times New Roman", serif';
  ctx.fillStyle = '#f0b060';
  ctx.fillText(line2, 256, 204);
  return c;
}

export function buildBakery(scene, { quality = 'high' } = {}) {
  const low = quality === 'low';
  const tex = makeTextures();
  const fireTime = { value: 0 };
  const hits = [];
  const dyn = []; // update(dt,t) işleri

  // ------------------------------------------------------------ materyaller
  const stoneWallTex = cloneTexture(tex.stone, { repeat: [3.2, 1.06] });
  const stoneMat = std({ map: stoneWallTex, roughness: 0.94, metalness: 0.0, color: 0xc4b6a6 });

  const plasterVaultTex = cloneTexture(tex.plaster, { repeat: [3.2, 3.2] });
  const plasterVaultMat = std({ map: plasterVaultTex, roughness: 0.96, color: 0xd2c6b2, side: THREE.DoubleSide });
  plasterVaultMat.shadowSide = THREE.DoubleSide;

  const plasterRightTex = cloneTexture(tex.plaster, { repeat: [3.0, 0.95] });
  const plasterRightMat = std({ map: plasterRightTex, roughness: 0.96, color: 0xcabda8 });

  const plasterHoleTex = cloneTexture(tex.plaster, { repeat: [0.42, 0.42] });
  const plasterHoleMat = std({ map: plasterHoleTex, roughness: 0.96, color: 0xd0c3ae, side: THREE.DoubleSide });
  plasterHoleMat.shadowSide = THREE.DoubleSide;

  const floorTex = cloneTexture(tex.floor, { repeat: [2.6, 2.7] });
  const floorMat = std({ map: floorTex, roughness: 0.8, metalness: 0.03, color: 0xb9ab9a });

  const stoneOvenTex = cloneTexture(tex.stone, { repeat: [0.40, 0.40] });
  const stoneOvenMat = std({ map: stoneOvenTex, roughness: 0.93, color: 0xd2c3b0 });

  const stoneTrimMat = std({ color: 0xb29d85, roughness: 0.9 });

  const woodDarkTex = cloneTexture(tex.woodDark, { repeat: [1, 1] });
  const woodDarkMat = std({ map: woodDarkTex, roughness: 0.82, color: 0xb8a28c });
  const woodMidTex = cloneTexture(tex.woodMid, { repeat: [1, 1] });
  const woodMidMat = std({ map: woodMidTex, roughness: 0.76, color: 0xc8b299 });
  const woodLightTex = cloneTexture(tex.woodLight, { repeat: [1, 1] });
  const woodLightMat = std({ map: woodLightTex, roughness: 0.7, color: 0xd8c3a4 });

  const ironMat = std({ color: 0x2b2724, metalness: 0.75, roughness: 0.48 });
  const ironDarkMat = std({ color: 0x1d1a18, metalness: 0.65, roughness: 0.55 });

  const addBox = (w, h, d, mat, x, y, z, parent = scene, shadow = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // ------------------------------------------------------------ oda kabuğu
  const { halfW, zBack, zFront, wallH, vaultRise } = ROOM;
  const roomDepth = zFront - zBack;
  const roomMidZ = (zFront + zBack) / 2;

  // zemin
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 2 + 0.4, roomDepth + 0.5), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, roomMidZ);
  floor.receiveShadow = true;
  scene.add(floor);

  // arka duvar (fırının duvarı)
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 2 + 0.2, wallH + 0.1), stoneMat);
  backWall.position.set(0, wallH / 2, zBack);
  backWall.receiveShadow = true;
  scene.add(backWall);

  // sağ duvar (sıva + taş subasman)
  const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(roomDepth + 0.2, wallH + 0.1), plasterRightMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(halfW, wallH / 2, roomMidZ);
  rightWall.receiveShadow = true;
  scene.add(rightWall);
  const wainscotTex = cloneTexture(tex.stone, { repeat: [4, 0.5] });
  const wainscot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, roomDepth + 0.1), std({ map: wainscotTex, roughness: 0.94, color: 0xb3a494 }));
  wainscot.position.set(halfW - 0.035, 0.5, roomMidZ);
  wainscot.receiveShadow = true;
  scene.add(wainscot);

  // sol duvar — pencere boşluklu (u = -z, v = y)
  const WIN = { z0: -1.25, z1: 0.45, sill: 1.15, spring: 1.80, radius: 0.85 };
  {
    const shape = new THREE.Shape();
    shape.moveTo(-zFront, 0);
    shape.lineTo(-zBack, 0);
    shape.lineTo(-zBack, wallH);
    shape.lineTo(-zFront, wallH);
    shape.closePath();
    const hole = new THREE.Path();
    const uL = -WIN.z1, uR = -WIN.z0; // u = -z  → z1 (küçük) daha solda
    // dikkat: u = -z olduğundan z0 → u=-z0 (büyük), z1 → u=-z1 (küçük)
    const uLeft = -WIN.z1, uRight = -WIN.z0;
    void uL; void uR;
    const cx = (uLeft + uRight) / 2; // = 0.40
    hole.moveTo(uRight, WIN.sill);
    hole.lineTo(uRight, WIN.spring);
    hole.absarc(cx, WIN.spring, WIN.radius, 0, Math.PI, false);
    hole.lineTo(uLeft, WIN.sill);
    hole.closePath();
    shape.holes.push(hole);
    const geo = new THREE.ShapeGeometry(shape, 20);
    const leftWall = new THREE.Mesh(geo, plasterHoleMat);
    leftWall.rotation.y = Math.PI / 2; // yerel (u,v,0) → dünya (0, v, -u) = (0, y, z)
    leftWall.position.set(-halfW, 0, 0);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    scene.add(leftWall);
  }

  // beşik tonoz tavan
  {
    const segX = low ? 18 : 30, segZ = low ? 6 : 10;
    const pos = [], uv = [], idx = [];
    for (let iz = 0; iz <= segZ; iz++) {
      const z = zBack + (roomDepth * iz) / segZ;
      for (let ix = 0; ix <= segX; ix++) {
        const th = (Math.PI * ix) / segX;
        const x = Math.cos(th) * halfW;
        const y = wallH + Math.sin(th) * vaultRise;
        pos.push(x, y, z);
        uv.push(ix / segX, iz / segZ);
      }
    }
    for (let iz = 0; iz < segZ; iz++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = iz * (segX + 1) + ix;
        const b = a + 1;
        const c = a + (segX + 1);
        const d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const vault = new THREE.Mesh(geo, plasterVaultMat);
    vault.castShadow = true;
    vault.receiveShadow = true;
    scene.add(vault);
  }

  // tavan kirişleri
  for (const bz of [-2.1, -0.1, 1.9, 3.7]) {
    addBox(halfW * 2 + 0.1, 0.2, 0.18, woodDarkMat, 0, wallH + 0.06, bz);
  }

  // ------------------------------------------------------------ fırın
  const oven = new THREE.Group();
  oven.name = 'tas-firin';
  scene.add(oven);

  // kaide
  const plinth = addBox(OVEN.w + 0.12, 0.72, OVEN.depth + 0.06, stoneOvenMat, OVEN.x, 0.36, zBack + (OVEN.depth + 0.06) / 2, oven);

  // gövdeli ön kütle — ağız kemeri oyulmuş
  {
    const W = OVEN.w / 2;
    const bodyH = OVEN.bodyTop - 0.72;
    const shape = new THREE.Shape();
    shape.moveTo(-W, 0);
    shape.lineTo(W, 0);
    shape.lineTo(W, bodyH);
    shape.lineTo(-W, bodyH);
    shape.closePath();
    const R = MOUTH.radius;
    const yb = MOUTH.bottom - 0.72;   // 0.08
    const ys = MOUTH.spring - 0.72;   // 0.40
    const hole = new THREE.Path();
    hole.moveTo(R, yb);
    hole.lineTo(R, ys);
    hole.absarc(0, ys, R, 0, Math.PI, false);
    hole.lineTo(-R, yb);
    hole.closePath();
    shape.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: OVEN.depth, bevelEnabled: false, curveSegments: 22 });
    const body = new THREE.Mesh(geo, stoneOvenMat);
    body.position.set(OVEN.x, 0.72, zBack);
    body.castShadow = true;
    body.receiveShadow = true;
    oven.add(body);
  }

  // ağız sövesi: taş kemer + dikmeler + denizlik
  {
    const F = OVEN.frontZ + 0.035;
    const arch = new THREE.Mesh(new THREE.TorusGeometry(MOUTH.radius + 0.05, 0.06, 10, 26, Math.PI), stoneTrimMat);
    arch.position.set(OVEN.x, MOUTH.spring, F);
    arch.castShadow = true;
    oven.add(arch);
    addBox(0.12, 0.37, 0.11, stoneTrimMat, OVEN.x - MOUTH.radius - 0.05, 0.985, F, oven);
    addBox(0.12, 0.37, 0.11, stoneTrimMat, OVEN.x + MOUTH.radius + 0.05, 0.985, F, oven);
    addBox(1.08, 0.075, 0.16, stoneTrimMat, OVEN.x, 0.775, F, oven);
    // ocak taşı (denizlik önü)
    addBox(1.12, 0.05, 0.30, stoneTrimMat, OVEN.x, 0.735, F + 0.12, oven);
  }

  // iç ocak boşluğu
  const cavityFront = OVEN.frontZ - 0.17;
  const cavityBack = zBack + 0.075;
  const cavityDepth = cavityFront - cavityBack;
  const cavityMidZ = (cavityFront + cavityBack) / 2;
  {
    const darkMat = std({ color: 0x140d09, roughness: 0.98, metalness: 0.0, side: THREE.BackSide });
    const cav = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.80, cavityDepth), darkMat);
    cav.position.set(OVEN.x, 1.165, cavityMidZ);
    oven.add(cav);

    // kor yatağı (zemin)
    const emberTexA = cloneTexture(tex.ember, { srgb: true });
    const hearth = new THREE.Mesh(
      new THREE.BoxGeometry(0.88, 0.035, cavityDepth - 0.02),
      std({ map: emberTexA, emissiveMap: emberTexA, emissive: 0xff6a22, emissiveIntensity: 1.5, color: 0x4a2f20, roughness: 0.95 })
    );
    hearth.position.set(OVEN.x, 0.79, cavityMidZ);
    oven.add(hearth);

    // arka duvar kor parıltısı
    const backGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 0.76),
      new THREE.MeshBasicMaterial({ map: cloneTexture(tex.ember), color: 0xff7c38, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    );
    backGlow.position.set(OVEN.x, 1.16, cavityBack + 0.02);
    oven.add(backGlow);
    dyn.push((dt, t) => { backGlow.material.opacity = 0.78 + 0.18 * Math.sin(t * 5.3) + 0.08 * Math.sin(t * 13.7); });

    // yanan odunlar
    const logMat = std({ color: 0x1d130d, roughness: 0.95, emissive: 0x6b2306, emissiveIntensity: 0.55 });
    const logGeo = new THREE.CylinderGeometry(0.05, 0.058, 0.62, 10);
    const logSpecs = [
      [0, 0.865, -0.02, 0.10],
      [0.06, 0.865, 0.12, -0.12],
      [-0.05, 0.94, -0.05, 0.34]
    ];
    for (const [dx, y, dz, ry] of logSpecs) {
      const log = new THREE.Mesh(logGeo, logMat);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = ry;
      log.position.set(OVEN.x + dx, y, cavityMidZ + dz - 0.06);
      log.castShadow = false;
      oven.add(log);
    }

    // alevler
    const flameSpecs = [
      [0.0, 0.0, -0.14, 0.48, 0.74, 0.0, 1.0],
      [-0.19, 0.0, 0.04, 0.36, 0.60, 0.55, 0.9],
      [0.19, 0.0, 0.02, 0.36, 0.60, -0.55, 0.9],
      [0.04, 0.0, 0.16, 0.30, 0.50, 0.18, 0.85],
      [-0.11, 0.0, 0.20, 0.26, 0.42, -0.3, 0.8]
    ];
    for (const [dx, dy, dz, w, h, ry, k] of flameSpecs) {
      const geo = new THREE.PlaneGeometry(w, h);
      geo.translate(0, h / 2, 0);
      const flame = new THREE.Mesh(geo, makeFlameMaterial(fireTime, k));
      flame.position.set(OVEN.x + dx, 0.82 + dy, cavityMidZ + dz);
      flame.rotation.y = ry;
      flame.renderOrder = 3;
      oven.add(flame);
    }
  }

  // ateş ışıkları + parıltı
  const fireLight = new THREE.PointLight(0xff9a5c, 11, 7.5, 2);
  fireLight.position.set(OVEN.x, 1.08, OVEN.frontZ + 0.12);
  scene.add(fireLight);
  const innerLight = new THREE.PointLight(0xff6a26, 5, 3.2, 2);
  innerLight.position.set(OVEN.x, 1.0, cavityMidZ);
  scene.add(innerLight);

  const glowMat = new THREE.SpriteMaterial({ map: tex.glow, color: 0xff9a4a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const glow = new THREE.Sprite(glowMat);
  glow.position.set(OVEN.x, 1.0, OVEN.frontZ + 0.02);
  glow.scale.set(1.35, 1.15, 1);
  oven.add(glow);

  // davlumbaz + baca
  {
    const hoodMat = std({ map: cloneTexture(tex.stone, { repeat: [1.4, 0.9] }), color: 0xa79884, roughness: 0.95, side: THREE.DoubleSide });
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 1.95, 1.5, 4, 1, true), hoodMat);
    hood.rotation.y = Math.PI / 4;
    hood.position.set(OVEN.x, OVEN.bodyTop + 0.75, zBack + 0.62);
    hood.castShadow = true;
    oven.add(hood);
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.44, 0.9, 14, 1, true), hoodMat);
    chimney.position.set(OVEN.x, OVEN.bodyTop + 1.5 + 0.45, zBack + 0.62);
    oven.add(chimney);
    // ocak üstü ahşap raf (ocaklık)
    addBox(OVEN.w + 0.2, 0.1, 0.16, woodDarkMat, OVEN.x, OVEN.bodyTop + 0.03, OVEN.frontZ + 0.02, oven);
  }

  // kapak (menteşe üstte)
  const lidPivot = new THREE.Group();
  lidPivot.position.set(OVEN.x, 1.60, OVEN.frontZ + 0.055);
  oven.add(lidPivot);
  {
    const doorMat = std({ color: 0x2c2825, metalness: 0.72, roughness: 0.5 });
    const panelMat = std({ color: 0x3b3530, metalness: 0.6, roughness: 0.55 });
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.86, 0.05), doorMat);
    door.position.set(0, -0.43, 0);
    door.castShadow = true;
    lidPivot.add(door);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.70, 0.025), panelMat);
    panel.position.set(0, -0.43, 0.036);
    panel.castShadow = true;
    lidPivot.add(panel);
    for (const sy of [-0.17, -0.69]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.055, 0.02), ironDarkMat);
      strap.position.set(0, sy, 0.056);
      lidPivot.add(strap);
    }
    // tutamak
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.34, 10), woodDarkMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, -0.74, 0.105);
    handle.castShadow = true;
    lidPivot.add(handle);
    for (const sx of [-0.14, 0.14]) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.07, 8), ironDarkMat);
      stem.rotation.x = Math.PI / 2;
      stem.position.set(sx, -0.74, 0.075);
      lidPivot.add(stem);
    }
    // menteşeler
    for (const sx of [-0.3, 0.3]) {
      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.13, 10), ironDarkMat);
      hinge.rotation.z = Math.PI / 2;
      hinge.position.set(sx, 0.015, 0.01);
      lidPivot.add(hinge);
    }
  }

  // fırın üstünde tıklanabilir bölge
  {
    const hitGeo = new THREE.BoxGeometry(OVEN.w + 0.1, 2.5, OVEN.depth + 0.5);
    const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
    const hit = new THREE.Mesh(hitGeo, hitMat);
    hit.position.set(OVEN.x, 1.32, zBack + (OVEN.depth + 0.5) / 2);
    hit.userData = { kind: 'oven' };
    scene.add(hit);
    hits.push(hit);
  }

  // fırın yanı odun yığını (ocak ile raflar arası)
  {
    const pile = new THREE.Group();
    pile.position.set(0.22, 0, zBack + 0.42);
    scene.add(pile);
    addBox(0.62, 0.04, 0.5, woodDarkMat, 0, 0.02, 0, pile);
    const logMat = std({ map: cloneTexture(tex.woodDark, { repeat: [0.5, 0.5] }), color: 0xb29a82, roughness: 0.9 });
    const logGeo = new THREE.CylinderGeometry(0.058, 0.064, 0.6, 9);
    const rows = [[0.075, 3], [0.185, 2], [0.285, 1]];
    let k = 0;
    for (const [y, n] of rows) {
      for (let i = 0; i < n; i++) {
        const log = new THREE.Mesh(logGeo, logMat);
        log.rotation.z = Math.PI / 2;
        log.rotation.x = (k % 2 ? 0.06 : -0.04);
        log.position.set(0, y, (i - (n - 1) / 2) * 0.125);
        log.castShadow = true;
        pile.add(log);
        k++;
      }
    }
    // sepet kenarı
    addBox(0.64, 0.30, 0.03, woodDarkMat, 0, 0.17, 0.26, pile);
    addBox(0.64, 0.30, 0.03, woodDarkMat, 0, 0.17, -0.26, pile);
  }

  // ------------------------------------------------------------ pencere, gökyüzü, ışık
  {
    const sky = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 4.4),
      new THREE.MeshBasicMaterial({ map: tex.sky, toneMapped: false, fog: false })
    );
    sky.rotation.y = Math.PI / 2;
    sky.position.set(-5.1, 1.9, -0.40);
    scene.add(sky);

    // pencere çerçevesi
    const fx = -halfW + 0.075;
    addBox(0.26, 0.075, 1.88, woodDarkMat, fx - 0.02, WIN.sill - 0.035, -0.40, scene, false);
    addBox(0.13, 0.70, 0.11, woodDarkMat, fx, (WIN.sill + WIN.spring) / 2, WIN.z0, scene, false);
    addBox(0.13, 0.70, 0.11, woodDarkMat, fx, (WIN.sill + WIN.spring) / 2, WIN.z1, scene, false);
    const wArch = new THREE.Mesh(new THREE.TorusGeometry(WIN.radius, 0.055, 8, 30, Math.PI), woodDarkMat);
    wArch.rotation.y = Math.PI / 2;
    wArch.position.set(fx, WIN.spring, -0.40);
    scene.add(wArch);
    // kayıtlar (orta dikme + yatay)
    addBox(0.055, 1.52, 0.05, woodDarkMat, fx, 1.90, -0.40, scene, false);
    addBox(0.055, 0.05, 1.70, woodDarkMat, fx, WIN.spring, -0.40, scene, false);
  }

  // güneş (pencereden sızan şafak ışığı)
  const sun = new THREE.DirectionalLight(0xffe4c2, 5.0);
  sun.position.set(-7.6, 5.6, 2.4);
  sun.target.position.set(2.8, 0.4, -1.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048);
  sun.shadow.camera.left = -7;
  sun.shadow.camera.right = 7;
  sun.shadow.camera.top = 7;
  sun.shadow.camera.bottom = -7;
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 26;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  // pencere önü havuz ışığı
  const windowSpot = new THREE.SpotLight(0xffe0bd, 95, 15, 0.52, 0.8, 1.9);
  windowSpot.position.set(-3.95, 1.9, -0.40);
  windowSpot.target.position.set(1.9, 0.85, 0.25);
  scene.add(windowSpot, windowSpot.target);

  // şafak dolgusu (soğuk gök tonu) + hemispheric
  const dawnFill = new THREE.DirectionalLight(0xa8bdea, 0.8);
  dawnFill.position.set(-6, 3.2, 1.5);
  dawnFill.target.position.set(1.2, 1.2, -1.0);
  scene.add(dawnFill, dawnFill.target);
  scene.add(new THREE.HemisphereLight(0xa3b4d8, 0x2e2018, 1.0));
  scene.add(new THREE.AmbientLight(0x2e2e38, 0.6));

  // ışık huzmeleri (additive)
  const shaftMat = makeShaftMaterial(fireTime);
  shaftMat.uniforms.uOpacity.value = low ? 0.55 : 0.72;
  {
    const dir = new THREE.Vector3(5.6, -1.15, 0.62).normalize();
    const group = new THREE.Group();
    group.position.set(-halfW + 0.06, 1.9, -0.4);
    group.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
    scene.add(group);
    const len = 5.8;
    for (const roll of [0, Math.PI / 3, (2 * Math.PI) / 3]) {
      const g = new THREE.PlaneGeometry(len, 1.72);
      g.translate(len / 2, 0, 0);
      const m = new THREE.Mesh(g, shaftMat);
      m.rotation.x = roll;
      m.renderOrder = 2;
      group.add(m);
    }
  }

  // toz zerreleri (huzme içinde)
  {
    const N = low ? 110 : 230;
    const r = rng(303);
    const base = new Float32Array(N * 3);
    const phase = new Float32Array(N);
    const dir = new THREE.Vector3(5.6, -1.15, 0.62).normalize();
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const t = 0.15 + r() * 5.2;
      const side = (r() - 0.5) * 1.9;
      const up = (r() - 0.5) * 1.5;
      // yan eksenler: yukarı ve z
      const x = -halfW + 0.2 + dir.x * t + (r() - 0.5) * 0.4;
      const y = 1.9 + dir.y * t + up * 0.8;
      const z = -0.4 + dir.z * t + side;
      base[i * 3] = x; base[i * 3 + 1] = Math.max(0.25, y); base[i * 3 + 2] = z;
      phase[i] = r() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      map: tex.dot, size: 0.028, sizeAttenuation: true, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false, color: 0xffe0b0, fog: false
    });
    const dust = new THREE.Points(geo, mat);
    dust.frustumCulled = false;
    scene.add(dust);
    dyn.push((dt, t) => {
      const arr = geo.attributes.position.array;
      for (let i = 0; i < N; i++) {
        const p = phase[i];
        arr[i * 3] = base[i * 3] + Math.sin(t * 0.22 + p) * 0.14;
        arr[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.17 + p * 1.7) * 0.11 + ((t * 0.02 + p) % 0.3) * 0.12;
        arr[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.19 + p * 1.3) * 0.13;
      }
      geo.attributes.position.needsUpdate = true;
    });
  }

  // ------------------------------------------------------------ tezgâh
  {
    const topMats = [
      woodMidMat, woodMidMat,
      std({ map: tex.flour, roughness: 0.72, color: 0xffffff }),
      woodMidMat, woodMidMat, woodMidMat
    ];
    const top = new THREE.Mesh(new THREE.BoxGeometry(COUNTER.w, 0.07, COUNTER.d), topMats);
    top.position.set(COUNTER.cx, COUNTER.topY - 0.035, COUNTER.cz);
    top.castShadow = true;
    top.receiveShadow = true;
    scene.add(top);

    const baseY = COUNTER.topY - 0.07;
    // kuşaklar
    addBox(COUNTER.w - 0.16, 0.1, 0.06, woodMidMat, COUNTER.cx, baseY - 0.05, COUNTER.cz - COUNTER.d / 2 + 0.09);
    addBox(COUNTER.w - 0.16, 0.1, 0.06, woodMidMat, COUNTER.cx, baseY - 0.05, COUNTER.cz + COUNTER.d / 2 - 0.09);
    addBox(0.06, 0.1, COUNTER.d - 0.16, woodMidMat, COUNTER.cx - COUNTER.w / 2 + 0.09, baseY - 0.05, COUNTER.cz);
    addBox(0.06, 0.1, COUNTER.d - 0.16, woodMidMat, COUNTER.cx + COUNTER.w / 2 - 0.09, baseY - 0.05, COUNTER.cz);
    // bacaklar
    const legH = baseY - 0.1;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBox(0.11, legH, 0.11, woodMidMat, COUNTER.cx + sx * (COUNTER.w / 2 - 0.14), legH / 2, COUNTER.cz + sz * (COUNTER.d / 2 - 0.12));
      }
    }
    // alt raf
    addBox(COUNTER.w - 0.28, 0.045, COUNTER.d - 0.24, woodMidMat, COUNTER.cx, 0.27, COUNTER.cz);

    // un çuvalı (alt raf) — kasnaklı, bez dokulu
    const sackMat = std({ map: makeBurlapTexture(), color: 0xb29a78, roughness: 0.98 });
    const makeSack = (x, y, z, ry, k) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), sackMat);
      body.scale.set(1.35, 0.62, 0.82);
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.06, 0.07, 8), sackMat);
      neck.position.set(0.2, 0.075, 0);
      neck.rotation.z = -0.5;
      neck.castShadow = true;
      g.add(neck);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 12), std({ color: 0x6b5236, roughness: 0.9 }));
      tie.position.set(0.185, 0.06, 0);
      tie.rotation.x = Math.PI / 2;
      tie.rotation.z = -0.5;
      g.add(tie);
      g.position.set(x, y, z);
      g.rotation.y = ry;
      g.scale.setScalar(k);
      scene.add(g);
      return g;
    };
    makeSack(COUNTER.cx - 0.55, 0.375, COUNTER.cz + 0.02, 0.25, 1);
    makeSack(COUNTER.cx + 0.62, 0.37, COUNTER.cz - 0.06, -0.35, 0.94);

    // hamur teknesi (alt raf)
    const troughMat = woodDarkMat;
    const trough = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.20, 0.62, 14, 1, true), troughMat);
    trough.material = std({ map: woodDarkTex, roughness: 0.85, color: 0xb09a84, side: THREE.DoubleSide });
    trough.rotation.z = Math.PI / 2;
    trough.scale.set(1, 1, 0.8);
    trough.position.set(COUNTER.cx + 0.02, 0.43, COUNTER.cz + 0.12);
    trough.castShadow = true;
    scene.add(trough);

    // tezgâh üstü: oklava
    const pin = new THREE.Group();
    pin.position.set(1.62, 0.985, -0.10);
    pin.rotation.y = 0.08;
    const pinBody = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.56, 12), woodLightMat);
    pinBody.rotation.z = Math.PI / 2;
    pinBody.castShadow = true;
    pin.add(pinBody);
    for (const sx of [-0.34, 0.34]) {
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.14, 8), woodLightMat);
      h.rotation.z = Math.PI / 2;
      h.position.x = sx;
      h.castShadow = true;
      pin.add(h);
    }
    scene.add(pin);

    // tezgâh üstü: un yığını
    const flourMat = std({ color: 0xf4efe4, roughness: 1 });
    const mound = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.06, 18), flourMat);
    mound.position.set(1.52, 0.985, 0.46);
    scene.add(mound);
    const mound2 = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), flourMat);
    mound2.scale.y = 0.4;
    mound2.position.set(1.72, 0.97, 0.52);
    scene.add(mound2);

    // hamur kasesi
    {
      const pts = [];
      pts.push(new THREE.Vector2(0.0, 0));
      pts.push(new THREE.Vector2(0.15, 0));
      pts.push(new THREE.Vector2(0.23, 0.05));
      pts.push(new THREE.Vector2(0.27, 0.14));
      pts.push(new THREE.Vector2(0.275, 0.17));
      pts.push(new THREE.Vector2(0.25, 0.165));
      pts.push(new THREE.Vector2(0.21, 0.08));
      pts.push(new THREE.Vector2(0.12, 0.035));
      pts.push(new THREE.Vector2(0.0, 0.03));
      const bowl = new THREE.Mesh(new THREE.LatheGeometry(pts, 26), std({ map: cloneTexture(tex.woodMid, { repeat: [1, 1] }), color: 0xcbb096, roughness: 0.8, side: THREE.DoubleSide }));
      bowl.position.set(2.22, 0.962, 0.46);
      bowl.castShadow = true;
      bowl.receiveShadow = true;
      scene.add(bowl);
      const dough = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 10), std({ color: 0xf1e6cf, roughness: 0.95 }));
      dough.scale.y = 0.5;
      dough.position.set(2.22, 1.03, 0.46);
      scene.add(dough);
    }

    // keten örtü + üstünde simitler
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.46), std({ color: 0xe9dcc4, roughness: 1 }));
    cloth.rotation.x = -Math.PI / 2;
    cloth.rotation.z = -0.18;
    cloth.position.set(2.66, 0.9635, 0.26);
    cloth.receiveShadow = true;
    scene.add(cloth);
  }

  // ------------------------------------------------------------ raflar (arka duvar sağ)
  {
    const sw = SHELF.x1 - SHELF.x0;
    const scx = (SHELF.x0 + SHELF.x1) / 2;
    for (const y of SHELF_Y) {
      addBox(sw, 0.045, 0.34, woodMidMat, scx, y - 0.0225, SHELF.z);
      // demir dirsekler
      for (const bx of [0.98, 1.98, 2.98, 3.86]) {
        addBox(0.035, 0.16, 0.05, ironMat, bx, y - 0.12, SHELF.z - 0.125);
        addBox(0.035, 0.04, 0.28, ironMat, bx, y - 0.065, SHELF.z - 0.01);
      }
    }
    // yan dikmeler
    addBox(0.055, 1.30, 0.3, woodDarkMat, SHELF.x0 - 0.02, 1.44, SHELF.z - 0.01);
    addBox(0.055, 1.30, 0.3, woodDarkMat, SHELF.x1 + 0.02, 1.44, SHELF.z - 0.01);
    // 1. raf tepsileri
    addBox(1.0, 0.022, 0.3, woodDarkMat, 1.47, 1.071, -3.13);
    addBox(1.0, 0.022, 0.3, woodDarkMat, 2.53, 1.071, -3.13);
  }

  // duvar levhası "Köşe Fırın" (ocak ile raf arası)
  {
    const signTex = new THREE.CanvasTexture(makeSignCanvas('KÖŞE', 'FIRIN'));
    signTex.colorSpace = THREE.SRGBColorSpace;
    signTex.anisotropy = 8;
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.35, 0.03), [
      woodDarkMat, woodDarkMat, woodDarkMat, woodDarkMat,
      std({ map: signTex, roughness: 0.85 }), woodDarkMat
    ]);
    sign.position.set(0.29, 1.98, zBack + 0.03);
    sign.castShadow = true;
    scene.add(sign);
  }

  // ------------------------------------------------------------ ürün tıklama bölgeleri
  for (const z of PRODUCT_ZONES) {
    const geo = new THREE.BoxGeometry(z.size[0], z.size[1], z.size[2]);
    const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(z.center[0], z.center[1], z.center[2]);
    m.userData = {
      kind: 'product',
      id: z.id,
      focus: new THREE.Vector3(...z.focus),
      cam: new THREE.Vector3(...z.cam)
    };
    scene.add(m);
    hits.push(m);
  }

  // ------------------------------------------------------------ sarkıt lambalar
  const pendantLights = [];
  for (const [lx, lz, li] of [[0.15, 0.9, 8], [2.55, -1.25, 7]]) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.5, 6), ironDarkMat);
    cord.position.set(lx, 3.15, lz);
    scene.add(cord);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.17, 20, 1, true), std({ color: 0x3a2f26, metalness: 0.55, roughness: 0.55, side: THREE.DoubleSide }));
    shade.position.set(lx, 2.38, lz);
    scene.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false, fog: false }));
    bulb.position.set(lx, 2.31, lz);
    scene.add(bulb);
    const pl = new THREE.PointLight(0xffd2a0, li, 6, 2);
    pl.position.set(lx, 2.25, lz);
    scene.add(pl);
    pendantLights.push(pl);
  }

  // ------------------------------------------------------------ dekor: çuvallar, tabure, sepet
  {
    // un çuvalları (pencere altı, yerde)
    const sackMat = std({ map: makeBurlapTexture(), color: 0xa58d6b, roughness: 0.98 });
    const sackGeo = new THREE.SphereGeometry(0.21, 16, 12);
    const s1 = new THREE.Mesh(sackGeo, sackMat);
    s1.scale.set(1.25, 0.66, 0.86);
    s1.position.set(-3.45, 0.14, -2.55);
    s1.rotation.y = 0.35;
    s1.castShadow = true;
    s1.receiveShadow = true;
    scene.add(s1);
    const s2 = s1.clone();
    s2.position.set(-3.52, 0.14, -1.86);
    s2.rotation.y = -0.2;
    scene.add(s2);
    const s3 = s1.clone();
    s3.position.set(-3.42, 0.42, -2.25);
    s3.rotation.y = 0.9;
    s3.scale.set(1.1, 0.6, 0.78);
    scene.add(s3);

    // tabure
    const stool = new THREE.Group();
    stool.position.set(-0.75, 0, 1.45);
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.05, 18), woodMidMat);
    seat.position.y = 0.46;
    seat.castShadow = true;
    stool.add(seat);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.47, 8), woodDarkMat);
      leg.position.set(Math.cos(a) * 0.13, 0.23, Math.sin(a) * 0.13);
      leg.rotation.z = Math.cos(a) * 0.14;
      leg.rotation.x = -Math.sin(a) * 0.14;
      leg.castShadow = true;
      stool.add(leg);
    }
    scene.add(stool);

    // hasır sepet (ocak solunda)
    const basket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.2, 0.34, 16, 1, true),
      std({ color: 0xa9814b, roughness: 0.95, side: THREE.DoubleSide })
    );
    basket.position.set(-3.35, 0.17, -0.55);
    basket.castShadow = true;
    basket.receiveShadow = true;
    scene.add(basket);
    const basketFloor = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16), std({ color: 0x6e522c, roughness: 0.95 }));
    basketFloor.rotation.x = -Math.PI / 2;
    basketFloor.position.set(-3.35, 0.03, -0.55);
    scene.add(basketFloor);

    // demir maşa (ocak yanında)
    const poker = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.05, 6), ironDarkMat);
    poker.position.set(OVEN.x + OVEN.w / 2 + 0.06, 0.53, OVEN.frontZ + 0.12);
    poker.rotation.z = -0.14;
    poker.rotation.x = 0.1;
    scene.add(poker);
  }

  // ------------------------------------------------------------ fırın kapağı / ateş kontrolü
  let fireBoost = 0;
  const ovenApi = {
    lidPivot,
    mouth: new THREE.Vector3(OVEN.x, 1.04, OVEN.frontZ),
    cavityCenter: new THREE.Vector3(OVEN.x, 1.0, cavityMidZ),
    setLidOpen(k) {
      lidPivot.rotation.x = -1.95 * Math.max(0, Math.min(1, k));
    },
    setFireBoost(k) { fireBoost = k; }
  };

  function update(dt, t) {
    fireTime.value = t;
    const n = Math.sin(t * 9.1) * 0.5 + Math.sin(t * 15.7 + 1.3) * 0.3 + Math.sin(t * 23.3 + 0.7) * 0.2;
    fireLight.intensity = 11 + n * 2.6 + fireBoost * 8 + Math.sin(t * 2.1) * 1.1;
    innerLight.intensity = 5 + n * 1.2 + fireBoost * 2.4;
    glow.material.opacity = 0.66 + n * 0.07 + fireBoost * 0.2;
    const s = 1.3 + n * 0.05 + fireBoost * 0.25;
    glow.scale.set(s * 1.08, s, 1);
    pendantLights[0].intensity = 8 + Math.sin(t * 1.7) * 0.4;
    pendantLights[1].intensity = 7 + Math.sin(t * 2.3 + 1.0) * 0.4;
    for (const f of dyn) f(dt, t);
  }

  return { hits, oven: ovenApi, update, textures: tex, sun, windowSpot, fireLight };
}
