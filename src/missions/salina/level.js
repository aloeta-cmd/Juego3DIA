// Nivel "La Salina": geometría low-poly generada por código.
// Toda la geometría estática se fusiona en una sola malla con colores por vértice
// (una única draw call) y se registra una lista de cajas de colisión.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const ARENA = 50; // medio lado de la arena jugable

const C = {
  salt: 0xefe7e1,
  saltB: 0xe0d4cc,
  concrete: 0x9b918d,
  concreteD: 0x6f6669,
  rust: 0x8d4b31,
  rustD: 0x5f3426,
  metal: 0x5b6470,
  metalL: 0x8b97a2,
  wood: 0x80603f,
  brine: 0xd88ea0,
  amber: 0xe39a45,
  dark: 0x3b3342,
  teal: 0x4f7f86,
  mound: 0xd9c6c0,
};

export function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildLevel(scene, quality) {
  const rng = mulberry32(7351);
  const boxes = [];
  const geos = [];
  const color = new THREE.Color();

  function paint(g, hex, jitter = 0.06) {
    const pos = g.attributes.position;
    const nrm = g.attributes.normal;
    const col = new Float32Array(pos.count * 3);
    const base = new THREE.Color(hex);
    // variación por cara (grupos de vértices consecutivos con la misma normal)
    let k = 1;
    for (let i = 0; i < pos.count; i++) {
      if (i === 0 || nrm.getX(i) !== nrm.getX(i - 1) || nrm.getY(i) !== nrm.getY(i - 1) || nrm.getZ(i) !== nrm.getZ(i - 1)) {
        k = 1 + (rng() - 0.5) * 2 * jitter;
      }
      // las caras inferiores más oscuras: oclusión barata
      const shade = nrm.getY(i) < -0.5 ? 0.6 : 1;
      color.copy(base).multiplyScalar(k * shade);
      col[i * 3] = color.r;
      col[i * 3 + 1] = color.g;
      col[i * 3 + 2] = color.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (g.index) {
      const ng = g.toNonIndexed();
      g.dispose();
      return ng;
    }
    return g;
  }

  function box(cx, y0, cz, w, h, d, hex, { collide = true, jitter, rotY = 0, nav = true } = {}) {
    let g = new THREE.BoxGeometry(w, h, d);
    if (rotY) g.rotateY(rotY);
    g.translate(cx, y0 + h / 2, cz);
    geos.push(paint(g, hex, jitter));
    if (collide) {
      const bb = new THREE.Box3();
      if (rotY) {
        g.computeBoundingBox();
        bb.copy(g.boundingBox);
      } else bb.set(new THREE.Vector3(cx - w / 2, y0, cz - d / 2), new THREE.Vector3(cx + w / 2, y0 + h, cz + d / 2));
      if (!nav) bb.nav = false;
      boxes.push(bb);
    }
  }

  function cyl(cx, y0, cz, rTop, rBot, h, hex, { seg = 8, collide = true, axis = 'y', jitter } = {}) {
    let g = new THREE.CylinderGeometry(rTop, rBot, h, seg, 1);
    if (axis === 'x') g.rotateZ(Math.PI / 2);
    if (axis === 'z') g.rotateX(Math.PI / 2);
    const cy = axis === 'y' ? y0 + h / 2 : y0;
    g.translate(cx, cy, cz);
    geos.push(paint(g, hex, jitter));
    if (collide) {
      g.computeBoundingBox();
      boxes.push(g.boundingBox.clone());
    }
  }

  function cone(cx, cz, r, h, hex, seg = 7) {
    const g = new THREE.ConeGeometry(r, h, seg, 1);
    g.rotateY(rng() * Math.PI);
    g.translate(cx, h / 2 - 0.05, cz);
    geos.push(paint(g, hex, 0.04));
  }

  // ---------- Perímetro ----------
  const A = ARENA;
  const wallH = 5;
  box(0, 0, -A - 0.5, 2 * A + 2, wallH, 1, C.concrete);
  box(0, 0, A + 0.5, 2 * A + 2, wallH, 1, C.concrete);
  box(-A - 0.5, 0, 0, 1, wallH, 2 * A, C.concrete);
  box(A + 0.5, 0, 0, 1, wallH, 2 * A, C.concrete);
  // franjas oxidadas y pilastras
  for (let i = -A; i <= A; i += 10) {
    for (const [x, z] of [
      [i, -A - 0.5],
      [i, A + 0.5],
      [-A - 0.5, i],
      [A + 0.5, i],
    ]) {
      box(x, 0, z, 1.6, wallH + 0.6, 1.6, C.concreteD, { collide: false });
    }
  }
  box(0, wallH - 0.6, -A + 0.02, 2 * A, 0.3, 0.06, C.rust, { collide: false });
  box(0, wallH - 0.6, A - 0.02, 2 * A, 0.3, 0.06, C.rust, { collide: false });

  // ---------- Estación de bombeo central ----------
  const P = 5,
    PH = 3;
  box(0, 0, 0, 2 * P, PH, 2 * P, C.concrete);
  box(0, PH, 0, 2 * P + 0.3, 0.15, 2 * P + 0.3, C.concreteD, { collide: false });
  // escaleras al sur
  for (let i = 0; i < 6; i++) {
    const h = (i + 1) * 0.5;
    box(-2.5, 0, P + (5 - i) * 0.8 + 0.4, 3, h, 0.8, i % 2 ? C.concrete : C.concreteD, { nav: false });
  }
  // escaleras al norte
  for (let i = 0; i < 6; i++) {
    const h = (i + 1) * 0.5;
    box(2.5, 0, -P - (5 - i) * 0.8 - 0.4, 3, h, 0.8, i % 2 ? C.concrete : C.concreteD, { nav: false });
  }
  // barandillas (dejando huecos de escalera)
  const rail = (x, z, w, d) => box(x, PH, z, w, 1.0, d, C.rust, { jitter: 0.02 });
  rail(-P + 0.1, 0, 0.2, 2 * P);
  rail(P - 0.1, 0, 0.2, 2 * P);
  rail(1.5, P - 0.1, 7, 0.2);
  rail(-1.5, -P + 0.1, 7, 0.2);
  // torre de bombeo
  cyl(2, PH, -1.5, 1.0, 1.3, 7, C.rust, { seg: 10 });
  cyl(2, PH + 7, -1.5, 1.4, 1.1, 0.6, C.rustD, { seg: 10, collide: false });
  cyl(2, PH + 2.5, -1.5, 1.35, 1.35, 0.25, C.amber, { seg: 10, collide: false });
  box(-2.5, PH, -2.5, 2, 1.2, 2, C.metal); // caja de válvulas
  cyl(-2.5, PH + 1.2, -2.5, 0.5, 0.5, 0.4, C.amber, { seg: 8, collide: false });

  // ---------- Piscinas de evaporación ----------
  const pools = [
    [-26, -22],
    [26, -22],
    [-26, 24],
    [26, 24],
  ];
  for (const [px, pz] of pools) {
    const w = 16,
      d = 11,
      rh = 0.4;
    box(px, 0, pz - d / 2, w, rh, 0.5, C.saltB);
    box(px, 0, pz + d / 2, w, rh, 0.5, C.saltB);
    box(px - w / 2, 0, pz, 0.5, rh, d + 0.5, C.saltB);
    box(px + w / 2, 0, pz, 0.5, rh, d + 0.5, C.saltB);
    box(px, 0, pz, w - 0.5, 0.06, d - 0.5, C.brine, { collide: false, jitter: 0.02 });
    // cristales de sal en la orilla
    for (let i = 0; i < 6; i++) {
      cone(px + (rng() - 0.5) * (w - 2), pz + (rng() - 0.5) * (d - 2), 0.25 + rng() * 0.3, 0.3 + rng() * 0.5, C.salt, 5);
    }
  }

  // ---------- Naves (cobertizos) ----------
  function shed(cx, cz, w, d, door) {
    const h = 4.2,
      t = 0.35;
    // muros con puerta en el lado indicado
    const gap = 3;
    const sideN = () => box(cx, 0, cz - d / 2, w, h, t, C.teal);
    const sideS = () => box(cx, 0, cz + d / 2, w, h, t, C.teal);
    if (door === 'n') {
      box(cx - (w + gap) / 4, 0, cz - d / 2, (w - gap) / 2, h, t, C.teal);
      box(cx + (w + gap) / 4, 0, cz - d / 2, (w - gap) / 2, h, t, C.teal);
      box(cx, 3, cz - d / 2, gap, h - 3, t, C.teal);
    } else sideN();
    if (door === 's') {
      box(cx - (w + gap) / 4, 0, cz + d / 2, (w - gap) / 2, h, t, C.teal);
      box(cx + (w + gap) / 4, 0, cz + d / 2, (w - gap) / 2, h, t, C.teal);
      box(cx, 3, cz + d / 2, gap, h - 3, t, C.teal);
    } else sideS();
    box(cx - w / 2, 0, cz, t, h, d, C.teal);
    box(cx + w / 2, 0, cz, t, h, d, C.teal);
    // ventana lateral (hueco) en el muro este: lo simulamos con un muro partido
    box(cx, h, cz, w + 0.8, 0.3, d + 0.8, C.rustD);
    box(cx, h + 0.3, cz, w * 0.5, 0.5, d + 0.8, C.rust, { collide: false });
    // interior: cajas
    for (let i = 0; i < 5; i++) {
      const s = 0.9 + rng() * 0.4;
      box(cx + (rng() - 0.5) * (w - 3), 0, cz + (rng() - 0.5) * (d - 3), s, s, s, C.wood, { rotY: 0 });
    }
  }
  shed(-32, 0, 12, 8, 'n');
  shed(32, -2, 12, 8, 's');
  shed(0, -38, 10, 7, 's');

  // ---------- Tuberías elevadas ----------
  for (const pz of [-31]) {
    cyl(0, 2.6, pz, 0.45, 0.45, 2 * A - 4, C.metalL, { axis: 'x', seg: 8 });
    for (let x = -A + 4; x <= A - 4; x += 8) {
      box(x, 0, pz, 0.35, 2.2, 0.35, C.rustD);
      box(x, 2.1, pz, 0.35, 0.1, 1.3, C.rustD, { collide: false });
    }
  }
  for (const px of [-12, 14]) {
    cyl(px, 2.6, 0, 0.35, 0.35, 2 * A - 20, C.metal, { axis: 'z', seg: 8 });
    for (let z = -A + 12; z <= A - 12; z += 9) box(px, 0, z, 0.3, 2.25, 0.3, C.rustD);
  }

  // ---------- Contenedores ----------
  const containers = [
    [-14, 16, 0],
    [12, 18, 1],
    [-6, -22, 1],
    [38, 16, 0],
    [-40, -18, 1],
    [18, -16, 0],
  ];
  for (const [x, z, rot] of containers) {
    const [w, d] = rot ? [2.4, 6] : [6, 2.4];
    box(x, 0, z, w, 2.5, d, rng() < 0.5 ? C.rust : C.teal);
  }

  // ---------- Bloques de sal (coberturas) ----------
  function clear(x, z, m) {
    if (Math.abs(x) < P + 6 && Math.abs(z) < P + 8) return false;
    for (const [px, pz] of pools) if (Math.abs(x - px) < 9 + m && Math.abs(z - pz) < 7 + m) return false;
    if (Math.abs(z - 40) < 5 && Math.abs(x) < 6) return false; // zona de aparición
    for (const b of boxes) if (x + m > b.min.x && x - m < b.max.x && z + m > b.min.z && z - m < b.max.z && b.max.y > 0.5) return false;
    return Math.abs(x) < A - 3 && Math.abs(z) < A - 3;
  }
  let placed = 0,
    tries = 0;
  while (placed < 26 && tries++ < 600) {
    const x = (rng() * 2 - 1) * (A - 4),
      z = (rng() * 2 - 1) * (A - 4);
    if (!clear(x, z, 2.5)) continue;
    placed++;
    const n = 2 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      const s = 1.1;
      const ox = x + (i % 2) * s * (rng() < 0.5 ? 1 : -1) * 0.95;
      const oz = z + Math.floor(i / 2) * s;
      const hgt = rng() < 0.35 ? 2.2 : 1.1;
      box(ox, 0, oz, s, hgt, s, rng() < 0.5 ? C.salt : C.saltB, { jitter: 0.04 });
    }
  }

  // ---------- Utilería: farolas, bidones, vallas y nidos de cristal ----------
  const lamps = [];
  const lampSpots = [
    [-8, 30],
    [8, 30],
    [-18, 0],
    [18, -8],
    [-35, -11],
    [26, 12],
    [0, -26],
    [-40, 20],
    [40, -20],
    [-10, -44],
    [10, 44],
    [40, 40],
    [-40, -40],
  ];
  for (const [x, z] of lampSpots) {
    box(x, 0, z, 0.22, 4.2, 0.22, C.metal, { jitter: 0.02 });
    box(x + 0.45, 4.1, z, 1.0, 0.14, 0.18, C.metal, { collide: false });
    box(x + 0.85, 3.86, z, 0.36, 0.24, 0.3, C.amber, { collide: false, jitter: 0 });
    lamps.push(new THREE.Vector3(x + 0.85, 3.8, z));
  }
  // bidones oxidados en grupos
  const barrelSpots = [
    [-36, 8],
    [36, -8],
    [6, -32],
    [-20, 34],
    [24, 36],
    [-44, -10],
    [44, 10],
    [-16, -29],
    [16, 20],
  ];
  for (const [x, z] of barrelSpots) {
    for (let i = 0; i < 3; i++) {
      const bx = x + (i % 2) * 0.75 - 0.35,
        bz = z + Math.floor(i / 2) * 0.75 - 0.2;
      cyl(bx, 0, bz, 0.32, 0.32, 0.95, rng() < 0.5 ? C.rust : C.teal, { seg: 8 });
      cyl(bx, 0.9, bz, 0.33, 0.33, 0.06, C.rustD, { seg: 8, collide: false });
    }
  }
  // vallas bajas junto a las piscinas (se pueden saltar)
  for (const [px, pz] of pools) {
    const side = pz < 0 ? 1 : -1;
    for (let i = -3; i <= 3; i++) box(px + i * 2.2, 0, pz + side * 7.6, 0.12, 0.9, 0.12, C.rustD, { collide: false });
    box(px, 0.75, pz + side * 7.6, 13.4, 0.08, 0.08, C.rust, { collide: false });
    box(px, 0, pz + side * 7.6, 13.4, 0.9, 0.12, C.rust, { collide: true, jitter: 0 });
    geos.pop(); // solo colisión: la valla visible son los postes y el pasamanos
  }
  // nidos de cristal (de donde brotan los Cristálidos)
  const nests = [];
  for (const [x, z] of [
    [-44, -44],
    [44, -44],
    [-44, 44],
    [44, 44],
    [0, -46],
    [-46, 0],
    [46, 0],
  ]) {
    for (let i = 0; i < 7; i++) {
      const a = rng() * Math.PI * 2,
        r = rng() * 1.6;
      const h = 0.8 + rng() * 1.8;
      const g = new THREE.ConeGeometry(0.18 + rng() * 0.2, h, 5, 1);
      g.rotateZ((rng() - 0.5) * 0.7);
      g.rotateX((rng() - 0.5) * 0.7);
      g.translate(x + Math.cos(a) * r, h / 2 - 0.1, z + Math.sin(a) * r);
      geos.push(paint(g, rng() < 0.5 ? 0xd5eef4 : 0xf4c6dc, 0.05));
    }
    nests.push(new THREE.Vector3(x, 0.6, z));
  }

  // ---------- Decorado exterior (sin colisión) ----------
  for (let i = 0; i < 60; i++) {
    const ang = rng() * Math.PI * 2,
      rad = A + 10 + rng() * 60;
    cone(Math.cos(ang) * rad, Math.sin(ang) * rad, 4 + rng() * 10, 3 + rng() * 9, rng() < 0.5 ? C.mound : C.saltB, 6);
  }
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + rng() * 0.3,
      rad = A + 30 + rng() * 30;
    cyl(Math.cos(ang) * rad, 0, Math.sin(ang) * rad, 0.8, 1.6, 14 + rng() * 10, C.dark, { seg: 6, collide: false });
  }

  // ---------- Malla fusionada ----------
  const merged = mergeGeometries(geos, false);
  geos.forEach(g => g.dispose());
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.05, flatShading: true });
  const mesh = new THREE.Mesh(merged, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  scene.add(mesh);

  // ---------- Suelo ----------
  const floorTex = makeSaltTexture();
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(90, 90);
  floorTex.anisotropy = quality?.anisotropy ?? 4;
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: floorTex, color: 0xfff4ee, roughness: 1, metalness: 0 }),
  );
  floor.receiveShadow = true;
  floor.matrixAutoUpdate = false;
  scene.add(floor);

  // Puntos de aparición para enemigos (bordes y esquinas)
  const spawns = [
    [-44, -44],
    [0, -46],
    [44, -44],
    [-46, 0],
    [46, 0],
    [-44, 44],
    [44, 44],
    [-20, -46],
    [20, -46],
    [-46, -25],
    [46, 25],
  ].map(([x, z]) => new THREE.Vector3(x, 0, z));

  // Escaleras de la estación: los enemigos las usan para subir a la plataforma
  const ramps = [
    { bottom: new THREE.Vector3(-3.1, 0, P + 5.6), top: new THREE.Vector3(-3.1, PH, P - 1.2) },
    { bottom: new THREE.Vector3(3.1, 0, -P - 5.6), top: new THREE.Vector3(3.1, PH, -P + 1.2) },
  ];
  const platform = { minX: -P, maxX: P, minZ: -P, maxZ: P, y: PH };

  const pickups = [
    ['health', -34, 0, -1],
    ['ammo', -29, 0, -2],
    ['ammo', 34, 0, -4],
    ['health', 29, 0, -5],
    ['ammo', 2, 0, -39],
    ['health', 0, PH, 2],
    ['ammo', -2, PH, 2],
    ['health', -44, 0, 44],
    ['ammo', 44, 0, -44],
    ['ammo', 20, 0, 30],
    ['health', -20, 0, -40],
  ];
  const atmos = {
    sky: { top: [0.16, 0.1, 0.26], mid: [0.62, 0.38, 0.52], hor: [0.98, 0.7, 0.58], below: [0.79, 0.6, 0.65], sunCol: [1.0, 0.62, 0.35] },
    sunDir: [-0.55, 0.32, -0.77],
    fog: 0xc99aa6,
    fogNear: 30,
    fogFar: 170,
    hemi: [0xffd6c8, 0x6a5068, 0.95],
    sun: [0xffc49a, 2.6],
    exposure: 1.05,
    envIntensity: 0.55,
    grade: { bloom: 0.28, saturation: 1.08, vignette: 0.3, contrast: 1.06 },
    dust: { wind: [1, 0, 1], size: 0.06, color: 0xfff0e6, opacity: 0.55, fraction: 0.6 },
  };

  return { mesh, floor, boxes, spawns, ramps, platform, lamps, nests, pickups, atmos, objects: [mesh, floor], playerStart: new THREE.Vector3(0, 0, 42) };
}

function makeSaltTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const rng = mulberry32(99);
  g.fillStyle = '#ece3dd';
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 1400; i++) {
    const v = 210 + Math.floor(rng() * 45);
    g.fillStyle = `rgba(${v},${v - 8},${v - 12},0.5)`;
    g.fillRect(rng() * s, rng() * s, 1 + rng() * 3, 1 + rng() * 3);
  }
  // grietas poligonales de costra salina (envolventes)
  g.strokeStyle = 'rgba(170,140,140,0.13)';
  g.lineWidth = 1;
  for (let i = 0; i < 26; i++) {
    let x = rng() * s,
      y = rng() * s;
    g.beginPath();
    g.moveTo(x, y);
    for (let j = 0; j < 6; j++) {
      x += (rng() - 0.5) * 60;
      y += (rng() - 0.5) * 60;
      g.lineTo(x, y);
    }
    for (const ox of [-s, 0, s])
      for (const oy of [-s, 0, s]) {
        if (!ox && !oy) continue;
        g.save();
        g.translate(ox, oy);
        g.stroke();
        g.restore();
      }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
