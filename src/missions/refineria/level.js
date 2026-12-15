// Nivel 2: "La Refinería", de noche y en plena tormenta de sal.
// Torre del faro en el centro, depósitos gigantes, cintas transportadoras,
// naves de procesado y vetas de cristal luminoso.
import * as THREE from 'three';
import { createBuilder } from '../../engine/builder.js';
import { ATMOSPHERES } from '../../content/index.js';
import layout from './layout.json';

const A = 50;
const C = {
  metal: 0x4a5060,
  metalD: 0x30343e,
  metalL: 0x7a8494,
  rust: 0x7a4030,
  rustD: 0x4e2a22,
  concrete: 0x6e6a70,
  concreteD: 0x4a4650,
  salt: 0xc8c4cc,
  saltD: 0xa8a4b0,
  amber: 0xffa040,
  belt: 0x2a2a30,
  hazard: 0xd8a030,
  cPink: 0xff7fb8,
  cCyan: 0x7fe0ff,
  cViolet: 0xb08cff,
  teal: 0x3d6a74,
};

export function buildRefineria(scene, quality) {
  const atmos = ATMOSPHERES.refineria;
  const B = createBuilder(4242, {
    quality,
    salt: 0xb9b4c2,
    saltAmount: 0.45,
    ground: {
      crust: { plate: 0x9d99aa, rim: 0xc4c0cc, crack: 0x54526a, stains: 0x6d6c88 },
      tints: [0x97929f, 0x6f6c82],
      roughness: 0.6,
      metalness: 0.15,
    },
  });
  const { rng } = B;

  // ---------- Borde: acantilado negro de sal vieja, con el portón norte ----------
  const wallH = 6;
  B.border({ half: A, hex: 0x5a5266, band: 0x3c3648, sky: atmos.sky, fog: atmos.fog, walls: false, open: [{ x: 0, z: -A, r: 6 }], height: [6.4, 10.5] });
  B.collider(0, 0, A + 0.5, 2 * A + 2, wallH, 1);
  B.collider(-A - 0.5, 0, 0, 1, wallH, 2 * A);
  B.collider(A + 0.5, 0, 0, 1, wallH, 2 * A);
  B.collider(-28, 0, -A - 0.5, 46, wallH, 1);
  B.collider(28, 0, -A - 0.5, 46, wallH, 1);
  for (const s of [-1, 1]) {
    // jambas con talud, embutidas en la roca
    B.slab(s * 8, 0, -A - 0.55, 6.2, wallH + 1.4, 1.3, C.metalD, { collide: false, bevel: 0.3, rough: 0.12, rust: 0.6, cell: 1.5 });
    B.slab(s * 6.6, 0, -A + 0.2, 1, wallH + 0.4, 0.9, C.metal, { collide: false, bevel: 0.22, flare: 0.3, rust: 0.5, cell: 1.2 });
    B.turned(s * 5.5, 0, -A + 0.3, [[0.42, 0], [0.36, 0.3], [0.3, 0.5], [0.3, wallH + 0.6], [0.4, wallH + 0.7], [0, wallH + 1]], C.hazard, { seg: 9, rust: 0.5 }); // prettier-ignore
    for (let i = 0; i < 3; i++) B.rock(s * (9.6 + i * 1.5), -0.3, -A + 0.1 - i * 0.2, 1.8, 1.9 - i * 0.3, 1.2, C.salt, { collide: false });
  }
  B.slab(0, 4, -A - 0.5, 10, 2, 1, C.metalD, { bevel: 0.25, rough: 0.08, rust: 0.6, cell: 1.5 }); // dintel
  B.collider(0, 0, -A - 1.6, 10, wallH, 1);
  B.sheet(-5, -A - 1.2, 5, -A - 1.2, 0, wallH, C.metal, { posts: false, both: false, depth: 0.2, pitch: 1.25 }); // portón cerrado

  // ---------- Torre del faro (centro) ----------
  const P = 4,
    PH = 4.5;
  B.slab(0, 0, 0, 2 * P, PH, 2 * P, C.concrete, { bevel: 0.18, rough: 0.1, rust: 0.25, cell: 1.5, skirt: { high: 0.5, wide: 1.2 } });
  B.slab(0, PH - 0.2, 0, 2 * P + 0.4, 0.21, 2 * P + 0.4, C.concreteD, { collide: false, bevel: 0.07, cell: 1.6 });
  for (let i = 0; i < 9; i++) {
    const h = (i + 1) * 0.5;
    const o = { nav: false, bevel: 0.09, rough: 0.05, cell: 1.5 };
    B.slab(-2, 0, P + (8 - i) * 0.8 + 0.4, 3, h, 0.8, i % 2 ? C.concrete : C.concreteD, o);
    B.slab(2, 0, -P - (8 - i) * 0.8 - 0.4, 3, h, 0.8, i % 2 ? C.concrete : C.concreteD, o);
  }
  B.rail(-P + 0.1, PH, 0, 0.2, 2 * P, C.hazard);
  B.rail(P - 0.1, PH, 0, 0.2, 2 * P, C.hazard);
  B.rail(1.75, PH, P - 0.1, 4.5, 0.2, C.hazard);
  B.rail(-1.75, PH, -P + 0.1, 4.5, 0.2, C.hazard);
  // base del faro
  B.turned(0, PH, 0, [[1.0, 0], [0.95, 0.15], [0.78, 0.3], [0.7, 1.1], [0.8, 1.25], [0.78, 1.4], [0, 1.4]], C.metal, { seg: 12, rust: 0.4, cr: 0.765 }); // prettier-ignore
  // contrafuertes que suben como mástiles
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const x = sx * P,
        z = sz * P;
      B.slab(x, 0, z, 0.6, PH * 0.7, 0.6, C.concreteD, { collide: false, bevel: 0.13, flare: 0.1, cell: 1.2 });
      B.tube([x, 0, z], [x - sx * 0.12, PH + 3, z - sz * 0.12], 0.17, C.metalD, { r2: 0.1, rust: 0.5 });
    }

  // ---------- Depósitos gigantes ----------
  for (const [x, z] of [
    [-30, -28],
    [30, -28],
    [-30, 26],
    [32, 30],
  ]) {
    B.turned(
      x,
      0,
      z,
      [
        [5.5, 0],
        [5.3, 0.4],
        [5.12, 0.7],
        [5.16, 2.9],
        [5.36, 3.0],
        [5.36, 3.25],
        [5.14, 3.35],
        [5.1, 6.4],
        [5.3, 6.5],
        [5.3, 6.75],
        [5.06, 6.85],
        [4.95, 8.7],
        [4.5, 9.3],
        [3.4, 9.95],
        [1.8, 10.5],
        [0.7, 10.65],
        [0.7, 11],
        [0, 11.1],
      ],
      C.salt,
      { seg: 26, wobble: 0.025, rust: 0.85, dust: 0.3, cr: 4.42, ch: 9 },
    );
    B.drift(x, z, 8.6, 8.6, { high: 0.6, wide: 2.4 });
    // escalera en espiral pegada a la chapa, a partir de lo alcanzable
    const P3 = (k, y = 0) => {
      const a = 0.4 + k * 2.6;
      return [x + Math.cos(a) * 5.65, 2.6 + k * 6.2 + y, z + Math.sin(a) * 5.65];
    };
    for (let i = 0; i <= 14; i++) {
      const [sx, sy, sz] = P3(i / 14);
      B.tube([sx, sy, sz], [x + (sx - x) * 0.9, sy, z + (sz - z) * 0.9], 0.14, C.metalD, { seg: 4 });
    }
    B.bent(Array.from({ length: 8 }, (_, i) => P3(i / 7, 0.9)), 0.05, C.hazard, { seg: 18, radial: 4 }); // prettier-ignore
    // tubería al centro, con codo que entra en el depósito
    const px = x * 0.65,
      L = Math.abs(x) * 0.25,
      s = Math.sign(x);
    const end = px - s * L;
    B.bent([[end, 5.1, z], [px - s * L * 0.4, 4.95, z], [px + s * L * 0.4, 5.03, z], [x - s * 4.6, 5, z]], 0.35, C.metalL, { seg: 10, radial: 9, rust: 0.4 }); // prettier-ignore
    // válvula ciega en la punta, bridas y tirante hasta el depósito
    B.tube([end - s * 0.2, 5.1, z], [end + s * 0.12, 5.1, z], 0.5, C.rust, { seg: 10 });
    B.tube([end - s * 0.45, 5.1, z], [end - s * 0.2, 5.1, z], 0.12, C.hazard, { r2: 0.4, seg: 8 });
    for (const dz of [-0.4, 0.4]) B.tube([x - s * 4.9, 2.9, z + dz], [px + s * 0.5, 4.8, z + dz * 0.5], 0.09, C.metalD, { seg: 5 });
  }

  // ---------- Cintas transportadoras (se saltan) ----------
  for (const z of [-17, 17]) {
    for (const [x0, x1] of [
      [-42, -12],
      [12, 42],
    ]) {
      const cx = (x0 + x1) / 2,
        w = x1 - x0;
      B.collider(cx, 0, z, w, 1, 1.6);
      B.slab(cx, 0, z, w - 0.8, 0.72, 1.3, C.belt, { collide: false, bevel: 0.14, rough: 0.05, rust: 0.4, cell: 2.4, skirt: { high: 0.35, wide: 0.9 } });
      // banda combada entre rodillos, con los extremos redondeados
      const sag = [];
      for (let i = 0; i <= 15; i++) sag.push([x0 + 0.35 + ((w - 0.7) * i) / 15, i % 2 ? 0.86 : 0.93]);
      for (const dz of [-0.62, 0.62]) B.bent(sag.map(([x, y]) => [x, y - 0.06, z + dz]), 0.14, C.metalL, { seg: 30, radial: 5, rust: 0.5 }); // prettier-ignore
      B.belt(sag, z, 1.2, C.belt);
      for (let i = 0; i <= 10; i++)
        B.tube([x0 + 0.35 + ((w - 0.7) * i) / 10, 0.78, z - 0.78], [x0 + 0.35 + ((w - 0.7) * i) / 10, 0.78, z + 0.78], 0.17, C.metal, { seg: 8 });
      for (let x = x0 + 2; x < x1; x += 4) B.rock(x, 0.86, z, 0.7 + rng() * 0.3, 0.42 + rng() * 0.15, 0.7, rng() < 0.5 ? C.salt : C.saltD, { collide: false });
      // pórticos: patas abiertas y arco
      for (let x = x0 + 5; x < x1; x += 10) {
        for (const s of [-1, 1]) B.collider(x, 0, z + s * 1.1, 0.25, 3.6, 0.25);
        B.bent([[x, -0.1, z - 1.16], [x, 1.8, z - 1.1], [x, 3.3, z - 0.95], [x, 3.75, z], [x, 3.3, z + 0.95], [x, 1.8, z + 1.1], [x, -0.1, z + 1.16]], 0.13, C.metalD, { seg: 18, radial: 6, rust: 0.6 }); // prettier-ignore
      }
    }
  }

  // ---------- Naves de procesado: chapa y bóveda ----------
  function hall(cx, cz, w, d, doorSide) {
    const h = 5,
      t = 0.4,
      gap = 4;
    const wall = (x, z, len, y0, hh, alongX, dir) => {
      B.collider(x, y0, z, alongX ? len : t, hh, alongX ? t : len);
      const k = (dir * len) / 2;
      if (alongX) B.sheet(x - k, z, x + k, z, y0, hh, C.teal);
      else B.sheet(x, z - k, x, z + k, y0, hh, C.teal);
      if (!y0) B.drift(x, z, alongX ? len : t, alongX ? t : len, { high: 0.35, wide: 0.8 });
    };
    for (const [side, s] of [
      ['w', -1],
      ['e', 1],
    ]) {
      const x = cx + (s * w) / 2;
      if (side !== doorSide) wall(x, cz, d, 0, h, false, -s);
      else {
        for (const k of [-1, 1]) wall(x, cz + (k * (d + gap)) / 4, (d - gap) / 2, 0, h, false, -s);
        wall(x, cz, gap, 3.4, h - 3.4, false, -s);
        B.bent([[x, 2.5, cz - 2], [x, 3.2, cz - 1.6], [x, 3.45, cz], [x, 3.2, cz + 1.6], [x, 2.5, cz + 2]], 0.13, C.hazard); // prettier-ignore
      }
    }
    wall(cx, cz - d / 2, w, 0, h, true, -1);
    wall(cx, cz + d / 2, w, 0, h, true, 1);
    B.collider(cx, h, cz, w + 1, 0.35, d + 1);
    B.vault(cx, h - 0.06, cz, w + 1, d + 1, 1.9, C.rustD);
    // máquinas: prensa y caldera
    const mx = cx - w / 4,
      mz = cz - d / 4;
    B.slab(mx, 0, mz, 2.4, 1.6, 1.4, C.metal, { bevel: 0.28, rust: 0.5, cell: 0.8 });
    B.tube([mx - 0.7, 1.5, mz], [mx - 0.7, 2.2, mz], 0.22, C.metalL);
    B.bent([[mx + 0.6, 1.4, mz], [mx + 0.6, 2.4, mz], [mx + 0.6, 3, mz - 0.5], [mx + 0.6, 3.1, mz - d / 4]], 0.14, C.metalL); // prettier-ignore
    const bx = cx + w / 4,
      bz = cz + d / 4;
    B.collider(bx, 0, bz, 1.6, 2.2, 1.6);
    B.turned(bx, 0, bz, [[0.95, 0], [0.88, 0.2], [0.8, 0.35], [0.86, 1.1], [0.8, 1.8], [0.5, 2.15], [0, 2.25]], C.metal, { seg: 12, rust: 0.6 }); // prettier-ignore
    B.turned(bx, 2.15, bz, [[0.2, 0], [0.32, 0.3], [0.3, 0.9], [0.12, 1.2], [0, 1.22]], C.amber, { seg: 8, glow: true, dust: 0 }); // prettier-ignore
  }
  hall(-36, 4, 14, 10, 'e');
  hall(36, 2, 14, 10, 'w');

  // ---------- Vetas de cristal (luminosas) ----------
  const nests = [];
  [
    [-14, -32],
    [16, -36],
    [-44, -6],
    [44, -12],
    [-18, 34],
    [20, 38],
    [-6, -42],
    [42, 12],
  ].forEach(([x, z], i) => {
    const hex = [C.cPink, C.cCyan, C.cViolet][i % 3];
    B.rock(x, -0.1, z, 2.1, 0.8, 2.1, C.saltD, { collide: false });
    B.collider(x, 0, z, 1.6, 1.6, 1.6);
    B.cluster(x, z, 1.2, 3.4, [hex, hex, [C.cPink, C.cCyan, C.cViolet][(i + 1) % 3]], { count: 13, thick: 1.25 });
    nests.push(new THREE.Vector3(x, 1, z));
  });

  // ---------- Coberturas (posiciones fijadas en layout.json) ----------
  layout.covers.forEach(([kind, x, y, z, w, d], i) => {
    if (kind === 'contenedor') B.container(x, z, w, 2.5, d, i % 2 ? C.rust : C.teal);
    else if (kind === 'caja') B.crate(x, y, z, 1.2, i % 3 ? C.metal : C.metalL, { band: C.hazard });
    else B.barrel(x, y, z, 0.32, 0.95, i % 2 ? C.rust : C.hazard);
  });

  // ---------- Farolas de sodio ----------
  const lamps = [
    [-8, 40],
    [8, 40],
    [-14, 20],
    [14, 20],
    [-20, -8],
    [20, -8],
    [-8, -40],
    [8, -40],
    [-44, 44],
    [44, -44],
  ].map(([x, z]) => B.lamp(x, z, C.metalD, { h: 5, lampHex: C.amber, glowing: true }));

  // ---------- Charcos y decorado exterior ----------
  for (const [x, z, r] of [
    [-4, 33, 2],
    [7, 21, 1.5],
    [-17, 8, 2.2],
    [17, -4, 1.8],
    [-24, -12, 1.6],
    [26, 11, 2],
    [-3, -24, 2.1],
    [10, -28, 1.5],
    [-41, 14, 1.4],
    [44, 24, 1.8],
    [2, 45, 1.3],
  ])
    B.puddle(x, z, r);
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2 + rng() * 0.3,
      rad = A * 1.25 + 14 + rng() * 26;
    const x = Math.cos(ang) * rad,
      z = Math.sin(ang) * rad;
    if (i % 2) B.hoodoo(x, z, 2.5 + rng() * 2.5, 12 + rng() * 12, 0x4a4458, 0x343044);
    else {
      // chimeneas lejanas de la refinería
      const h = 20 + rng() * 12;
      B.turned(x, 0, z, [[2.6, 0], [1.9, h * 0.25], [1.5, h * 0.6], [1.35, h * 0.95], [1.7, h * 0.96], [1.65, h], [0, h - 0.4]], 0x242230, { seg: 10, dust: 0 }); // prettier-ignore
    }
  }

  const built = B.finish(scene, {
    glowEmissive: 0x2a1a40,
    chunks: 2,
    wetColor: 0x5a5f86,
    filler: {
      stones: 440,
      shards: 130,
      grass: 120,
      stoneHex: [C.salt, C.saltD, 0x7c7688],
      shardHex: [C.cPink, C.cCyan, C.cViolet],
      shardEmissive: 0x2a1a40,
      grassHex: [0x6d6457, 0x857a66],
    },
  });

  const spawns = [
    [-44, -44],
    [-20, -46],
    [20, -46],
    [44, -44],
    [-46, -20],
    [46, -20],
    [-46, 20],
    [46, 20],
    [-40, 46],
    [40, 46],
  ].map(([x, z]) => new THREE.Vector3(x, 0, z));
  const ramps = [
    { bottom: new THREE.Vector3(-2.6, 0, P + 8), top: new THREE.Vector3(-2.6, PH, P - 1.2) },
    { bottom: new THREE.Vector3(2.6, 0, -P - 8), top: new THREE.Vector3(2.6, PH, -P + 1.2) },
  ];
  const pickups = [
    ['health', -38, 0, 2],
    ['ammo', -34, 0, 6],
    ['ammo', 38, 0, 0],
    ['health', 34, 0, 4],
    ['ammo', 1.5, PH, 2.5],
    ['health', -1.5, PH, -2.5],
    ['ammo', -44, 0, 40],
    ['health', 44, 0, -40],
    ['ammo', 24, 0, -2],
    ['ammo', -24, 0, -2],
  ];
  return {
    ...built,
    boxes: B.boxes,
    spawns,
    ramps,
    nests,
    lamps,
    pickups,
    atmos,
    platform: { minX: -P, maxX: P, minZ: -P, maxZ: P, y: PH },
    sight: 34,
    lampColor: 0xffa040,
    nestColor: 0xc8a0ff,
    playerStart: new THREE.Vector3(0, 0, 44),
    // anclas para la misión
    beacon: new THREE.Vector3(0, PH, 0),
    bossPlaza: new THREE.Vector3(0, 0, 27),
    extract: new THREE.Vector3(0, 0, -45),
    cells: [new THREE.Vector3(-36, 0, 0), new THREE.Vector3(36, 0, 5), new THREE.Vector3(-22, 0, -42), new THREE.Vector3(43, 0, 42)],
    hives: [new THREE.Vector3(-40, 0, -36), new THREE.Vector3(40, 0, -32), new THREE.Vector3(-38, 0, 38)],
  };
}
