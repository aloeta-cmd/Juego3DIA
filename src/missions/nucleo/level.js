// Nivel 4: "El Núcleo". Cámara circular de cristal vivo en lo más hondo de la
// salina. Anillo de pilares, cuatro sellos y la Soberana flotando en el centro.
import * as THREE from 'three';
import { createBuilder } from '../../engine/builder.js';
import { fbm, grid, lathe, prism } from '../../engine/organic.js';
import { ATMOSPHERES } from '../../content/index.js';

const R = 32; // radio de la cámara
const CEIL = 26;

export function buildNucleo(scene, quality) {
  const C = { wall: 0x35213f, wallL: 0x553a68, crys: 0xff8fd8, crysB: 0x9f7fff, crysC: 0x7fe8ff, floor: 0x3a2a48, metal: 0x50485a };
  const B = createBuilder(777, {
    quality,
    salt: 0x8a5f9a,
    saltAmount: 0.4,
    ground: {
      // losas de cristal casi hexagonales con juntas que brillan
      crust: { plate: 0x4a3660, rim: 0x6a4a80, crack: 0xff8cdc, stains: 0x2f2048, jitter: 0.3, crackW: 0.03, rimW: 0.12, cells: 8 },
      uvScale: 1 / 22,
      tints: [0xc8b8d8, 0x9a86b4],
      roughness: 0.4,
      metalness: 0.2,
      emissive: 0x200818,
      relief: 0.6,
    },
  });
  const { rng } = B;

  // ---------- Muro: columnas prismáticas de cristal oscuro ----------
  const N = 24;
  const walls = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const len = (2 * Math.PI * (R + 1)) / N + 0.6;
    const ax = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a));
    walls.push(B.collider(Math.cos(a) * (R + 1), 0, Math.sin(a) * (R + 1), ax ? 2 : len, CEIL, ax ? len : 2));
  }
  // distancia real a la colisión en cada ángulo: las columnas se apoyan justo ahí
  const reach = a => {
    const ray = new THREE.Ray(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
    const hit = new THREE.Vector3();
    let best = R + 2;
    for (const w of walls) if (ray.intersectBox(w, hit)) best = Math.min(best, Math.hypot(hit.x, hit.z));
    return best;
  };
  const M = B.low ? 64 : 110;
  for (let i = 0; i < M; i++) {
    const a = (i / M) * Math.PI * 2,
      rr = ((Math.PI * 2 * (R + 1)) / M) * (0.62 + rng() * 0.16);
    const d = Math.min(reach(a - 0.02), reach(a), reach(a + 0.02)) + rr * 0.95;
    const x = Math.cos(a) * d,
      z = Math.sin(a) * d;
    const broken = rng() < 0.3;
    const h = broken ? 5 + rng() * 12 : CEIL + 2;
    B.add(lathe([[rr, -0.2], [rr, h * 0.5], [rr * 0.97, h], [0, h + (broken ? rr * 0.8 : 0)]], 6).rotateY(a + rng() * 0.5).translate(x, 0, z), i % 3 ? C.wall : C.wallL, { jitter: 0.12, bands: { color: 0x6a3f7c, size: 5, k: 0.35 }, dust: 0.5 }); // prettier-ignore
    if (broken) B.cluster(x, z, rr * 0.7, 2.4, [C.crys, C.crysB], { y0: h, count: 4 });
  }
  // fondo continuo detrás de las columnas
  B.add(grid(48, 6, (i, j) => { const a = ((i % 48) / 48) * Math.PI * 2, r = R + 3 + fbm(Math.cos(a) * 6, j, Math.sin(a) * 6) * 0.8; return [Math.cos(a) * r, (j / 6) * (CEIL + 3) - 0.2, Math.sin(a) * r]; }), C.wall, { dust: 0 }); // prettier-ignore
  // racimos que brotan del muro, por encima de la cabeza
  for (let i = 0; i < 30; i++) {
    const a = ((i + rng() * 0.8) / 30) * Math.PI * 2,
      d = reach(a) + 1.1,
      y = 3.4 + rng() * 13,
      main = i % 2 ? C.crys : C.crysB;
    // abanico con una sola raíz hundida entre las columnas
    for (let k = 0; k < 4; k++) {
      const h = (k ? 1.5 + rng() * 1.4 : 2.8 + rng() * 1.8) + 0.8;
      const g = prism((k ? 0.22 : 0.36) + rng() * 0.16, h, rng, 6).rotateZ(1.05 + (rng() - 0.5) * 0.7).rotateX(k ? (k - 2) * 0.55 : 0).rotateY(-a); // prettier-ignore
      B.add(g.translate(Math.cos(a) * d, y, Math.sin(a) * d), k === 3 ? C.crysC : main, { glow: true, top: 0xffe6f8, dust: 0, jitter: 0.1 });
    }
  }

  // ---------- Estrado central y anillo de pilares ----------
  B.turned(0, 0, 0, [[7.2, -0.1], [6.6, 0.12], [6.2, 0.16], [5.9, 0.34], [5.5, 0.38], [0, 0.42]], C.wallL, { seg: 18, wobble: 0.06 }); // prettier-ignore
  const pillars = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * 15,
      z = Math.sin(a) * 15;
    B.collider(x, 0, z, 2.34, 4.5, 2.34);
    // haz de prismas partidos a distinta altura
    B.add(lathe([[1.12, -0.1], [1.0, 2.2], [1.04, 4.1], [0, 4.5]], 6).rotateY(rng()).translate(x, 0, z), C.wallL, { jitter: 0.1, bands: { color: 0x6a3f7c, size: 2.4, k: 0.4 } }); // prettier-ignore
    for (let k = 0; k < 4; k++) {
      const b = k * 1.57 + rng() * 0.5,
        h = 1.2 + rng() * 2.4;
      B.add(lathe([[0.5, -0.1], [0.46, h], [0, h + 0.3]], 6).rotateY(rng()).translate(x + Math.cos(b) * 0.85, 0, z + Math.sin(b) * 0.85), C.wall, { jitter: 0.12 }); // prettier-ignore
    }
    B.cluster(x, z, 0.6, 2.6, [C.crysC, C.crysC, C.crysB], { y0: 4.3, count: 6 });
    pillars.push(new THREE.Vector3(x, 0, z));
  }
  // repisa de huida (alto, en el muro norte)
  B.mass(0, 12, -R + 2, 8, 0.8, 5, C.metal, { strata: 0, flare: -0.4, rough: 0.15, cell: 1.1 });
  for (const s of [-1, 1]) B.cluster(s * 4.4, -R + 1.2, 0.6, 2.2, [C.crysC, C.crys], { y0: 12.3, count: 5 });
  // cristales gigantes del techo
  for (let i = 0; i < 16; i++) {
    const a = rng() * Math.PI * 2,
      r = 6 + rng() * (R - 8),
      h = 3 + rng() * 6;
    for (let k = 0; k < 3; k++)
      B.crystal(Math.cos(a) * r + k * 0.8, Math.sin(a) * r + (k % 2), (0.6 + rng() * 0.8) * (k ? 0.6 : 1), h * (k ? 0.6 : 1) + 2.6, i % 2 ? C.crys : C.crysB, {
        y0: CEIL - h * (k ? 0.6 : 1) + 0.4,
        tiltX: Math.PI + (k ? rng() * 0.5 - 0.25 : 0),
      });
  }
  B.ceiling(R + 4, CEIL, C.wall);

  const built = B.finish(scene, {
    glowEmissive: 0x401838,
    roughness: 0.7,
    floor: { half: R + 4, wrap: 'circle', flats: [[0, 0, 7]], amp: 0.1 },
    filler: {
      half: R - 2,
      range: 40,
      stones: 120,
      shards: 95,
      stoneHex: [C.wallL, 0x5a4070],
      shardHex: [C.crys, C.crysB, C.crysC],
      shardEmissive: 0x401838,
      inside: (x, z) => Math.hypot(x, z) < R - 3 && Math.hypot(x, z) > 8,
    },
  });
  // límites invisibles por fuera del círculo (cierran posibles rendijas entre tramos)
  for (const [x0, z0, x1, z1] of [
    [-R - 8, -R - 8, R + 8, -R - 4],
    [-R - 8, R + 4, R + 8, R + 8],
    [-R - 8, -R - 8, -R - 4, R + 8],
    [R + 4, -R - 8, R + 8, R + 8],
  ])
    B.boxes.push(new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, CEIL, z1)));
  B.boxes.push(new THREE.Box3(new THREE.Vector3(-R - 5, CEIL, -R - 5), new THREE.Vector3(R + 5, CEIL + 2, R + 5)));

  const ring = (r, n) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
    });
  const spawns = ring(R - 4, 10);
  const seals = ring(22, 4).map((p, i) => {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    return new THREE.Vector3(Math.cos(a) * 22, 0, Math.sin(a) * 22);
  });
  return {
    ...built,
    boxes: B.boxes,
    spawns,
    ramps: [],
    platform: null,
    pickups: [
      ['health', 15, 0, 0],
      ['health', -15, 0, 0],
      ['ammo', 0, 0, 15],
      ['ammo', 0, 0, -15],
      ['ammo', 20, 0, 20],
      ['ammo', -20, 0, -20],
    ],
    nests: pillars.map(p => new THREE.Vector3(p.x, 5.5, p.z)),
    lamps: [],
    nestColor: 0x7fe8ff,
    anchors: [new THREE.Vector3(0, 15.5, -R + 2.5), new THREE.Vector3(-8, 7, -20), new THREE.Vector3(8, 7, -20)],
    sight: 50,
    seals,
    exit: new THREE.Vector3(0, 12.8, -R + 2),
    center: new THREE.Vector3(0, 0, 0),
    playerStart: new THREE.Vector3(0, 0, R - 4),
    atmos: ATMOSPHERES.nucleo,
  };
}
