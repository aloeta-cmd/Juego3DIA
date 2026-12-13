// Construye un nivel jugable a partir de datos JSON (formato del editor,
// validado con SCHEMAS.level). Así se crean zonas nuevas sin escribir código.
import * as THREE from 'three';
import { createBuilder, mulberry32 } from './builder.js';
import { ATMOSPHERES } from '../content/index.js';

const A = 50;
const hex = s => parseInt(String(s).slice(1), 16);
const v3 = a => new THREE.Vector3(a[0], a[1] ?? 0, a[2]);

export function buildFromData(data, scene) {
  const B = createBuilder(1234);
  const atmos = ATMOSPHERES[data.atmosphere] || ATMOSPHERES.salina;
  const wallColor = data.atmosphere === 'cavernas' ? 0x464c5a : data.atmosphere === 'nucleo' ? 0x2a1a34 : 0x6e6a70;

  if (data.walls !== false) {
    const h = 6;
    B.box(0, 0, -A - 0.5, 2 * A + 2, h, 1, wallColor);
    B.box(0, 0, A + 0.5, 2 * A + 2, h, 1, wallColor);
    B.box(-A - 0.5, 0, 0, 1, h, 2 * A, wallColor);
    B.box(A + 0.5, 0, 0, 1, h, 2 * A, wallColor);
  }
  for (const b of data.boxes || []) B.box(b.x, b.y || 0, b.z, b.w, b.h, b.d, hex(b.color), { nav: b.nav !== false, glow: !!b.glow });
  for (const c of data.cylinders || []) B.cyl(c.x, c.y || 0, c.z, c.r, c.r, c.h, hex(c.color), { seg: 10, collide: c.solid !== false });
  const nests = [];
  for (const c of data.crystals || []) {
    B.crystal(c.x, c.z, c.r, c.h, hex(c.color), { y0: c.y || 0 });
    nests.push(new THREE.Vector3(c.x, (c.y || 0) + c.h * 0.6, c.z));
  }
  const lamps = [];
  for (const [x, y = 0, z] of (data.lamps || []).map(l => [l[0], l[1], l[2]])) {
    B.box(x, y, z, 0.22, 4.2, 0.22, 0x50565f, { jitter: 0.02 });
    B.box(x + 0.45, y + 4.1, z, 1.0, 0.14, 0.18, 0x50565f, { collide: false });
    B.box(x + 0.85, y + 3.86, z, 0.36, 0.24, 0.3, 0xffa040, { collide: false, glow: true });
    lamps.push(new THREE.Vector3(x + 0.85, y + 3.8, z));
  }
  const meshes = B.finish(scene);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: floorTexture(atmos), roughness: 0.9 }),
  );
  floor.receiveShadow = true;
  floor.matrixAutoUpdate = false;
  scene.add(floor);

  return {
    mesh: meshes[0],
    floor,
    boxes: B.boxes,
    spawns: data.spawns.map(v3),
    pickups: (data.pickups || []).map(p => [p.kind, p.x, p.y || 0, p.z]),
    anchors: (data.anchors || []).map(v3),
    playerStart: v3(data.playerStart),
    ramps: [],
    platform: null,
    lamps,
    nests,
    atmos,
    objects: [...meshes, floor],
  };
}

function floorTexture(atmos) {
  const s = 256,
    c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d'),
    rng = mulberry32(7);
  const base = new THREE.Color(atmos.fog).lerp(new THREE.Color(0xffffff), 0.35);
  g.fillStyle = `#${base.getHexString()}`;
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 1400; i++) {
    const k = 0.85 + rng() * 0.3;
    g.fillStyle = `rgba(${(base.r * 255 * k) | 0},${(base.g * 255 * k) | 0},${(base.b * 255 * k) | 0},0.6)`;
    g.fillRect(rng() * s, rng() * s, 1 + rng() * 3, 1 + rng() * 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(80, 80);
  return t;
}
