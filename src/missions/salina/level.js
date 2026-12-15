// Nivel "La Salina". La malla es orgánica (sal erosionada, chapa vencida, dunas) y la
// colisión son las mismas cajas simples de siempre (tests/unit/scenery.test.js lo comprueba).
import * as THREE from 'three';
import { ATMOSPHERES } from '../../content/index.js';
import { createBuilder } from '../../engine/builder.js';
import layout from './layout.json';

const A = 50; // medio lado de la arena jugable

const C = {
  salt: 0xf1e8e2,
  saltB: 0xe3d3cc,
  concrete: 0xa3968f,
  concreteD: 0x7d7173,
  rust: 0x8d4b31,
  rustD: 0x5f3426,
  metal: 0x5b6470,
  metalL: 0x8b97a2,
  wood: 0x8a6745,
  brine: 0xd88ea0,
  amber: 0xe39a45,
  teal: 0x4f7f86,
  cliff: 0xd6b9b0,
  band: 0xb98488,
  crystal: [0xd5eef4, 0xf4c6dc, 0xbfe4f2],
};

export function buildLevel(scene, quality) {
  const atmos = ATMOSPHERES.salina;
  const B = createBuilder(7351, {
    quality,
    salt: 0xf6ece6,
    ground: {
      crust: { plate: 0xefe5de, rim: 0xfffbf6, crack: 0xc7a5a0, stains: 0xecd0ca },
      tints: [0xfff6f0, 0xf2d6d0],
    },
  });
  const { rng } = B;

  // ---------- Borde: acantilados de sal, dunas y mesetas lejanas ----------
  B.border({ half: A, hex: C.cliff, band: C.band, sky: atmos.sky, fog: atmos.fog, dark: 0.7 });

  // ---------- Estación de bombeo central ----------
  const P = 5,
    PH = 3;
  B.slab(0, 0, 0, 2 * P, PH, 2 * P, C.concrete, { bevel: 0.16, rough: 0.1, rust: 0.2, cell: 1.6, skirt: { high: 0.45, wide: 1.3 } });
  B.slab(0, PH - 0.2, 0, 2 * P + 0.4, 0.21, 2 * P + 0.4, C.concreteD, { collide: false, bevel: 0.07, rough: 0.06, cell: 1.6 });
  // contrafuertes en talud
  for (const s of [-1, 1]) {
    for (const z of [-3.4, 0, 3.4])
      B.slab(s * (P + 0.02), 0, z, 0.5, PH - 0.35, 0.9, C.concreteD, { collide: false, bevel: 0.1, flare: 0.1, rough: 0.06, cell: 0.9 });
    B.slab(s * 3.9, 0, s * (P + 0.02), 0.9, PH - 0.35, 0.5, C.concreteD, { collide: false, bevel: 0.1, flare: 0.1, rough: 0.06, cell: 0.9 });
  }
  // escaleras al sur y al norte, con peldaños gastados
  for (let i = 0; i < 6; i++) {
    const h = (i + 1) * 0.5;
    const o = { nav: false, bevel: 0.09, rough: 0.05, cell: 1.5 };
    B.slab(-2.5, 0, P + (5 - i) * 0.8 + 0.4, 3, h, 0.8, i % 2 ? C.concrete : C.concreteD, o);
    B.slab(2.5, 0, -P - (5 - i) * 0.8 - 0.4, 3, h, 0.8, i % 2 ? C.concrete : C.concreteD, o);
  }
  B.rail(-P + 0.1, PH, 0, 0.2, 2 * P, C.rust);
  B.rail(P - 0.1, PH, 0, 0.2, 2 * P, C.rust);
  B.rail(1.5, PH, P - 0.1, 7, 0.2, C.rust);
  B.rail(-1.5, PH, -P + 0.1, 7, 0.2, C.rust);
  // torre de bombeo: depósito remachado con vientre, aros y boca
  B.turned(
    2,
    PH,
    -1.5,
    [
      [1.34, 0],
      [1.36, 0.25],
      [1.24, 0.4],
      [1.28, 1.6],
      [1.24, 3.2],
      [1.12, 4.6],
      [1.02, 6],
      [1.0, 6.9],
      [1.3, 7.05],
      [1.44, 7.35],
      [1.4, 7.6],
      [1.2, 7.62],
      [1.05, 7.3],
      [0, 7.3],
    ],
    C.rust,
    { seg: 20, wobble: 0.05, rust: 0.6, dust: 0.35 },
  );
  B.collider(2, PH, -1.5, 2.473, 7, 2.6);
  const ring = (y, r, hex) =>
    B.turned(2, PH + y, -1.5, [[r - 0.1, -0.1], [r, -0.07], [r + 0.05, 0.04], [r, 0.15], [r - 0.1, 0.18]], hex, { seg: 20, dust: 0.15 }); // prettier-ignore
  ring(2.55, 1.33, C.amber);
  ring(5, 1.16, C.rustD);
  B.bent([[3.1, PH + 5.4, -1.5], [3.9, PH + 5.3, -1.5], [4.2, PH + 4.2, -1.6], [4.2, PH + 0.1, -1.6]], 0.16, C.metalL, { seg: 12, radial: 8 }); // prettier-ignore
  // caja de válvulas
  B.slab(-2.5, PH, -2.5, 2, 1.2, 2, C.metal, { bevel: 0.2, rust: 0.5, cell: 1 });
  B.turned(-2.5, PH + 1.2, -2.5, [[0.55, -0.05], [0.52, 0.2], [0.4, 0.36], [0, 0.42]], C.amber, { seg: 12 }); // prettier-ignore
  B.bent([[-2.9, PH + 0.6, -1.5], [-2.9, PH + 0.6, -1.1], [-2.9, PH, -1]], 0.12, C.metalL); // prettier-ignore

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
    // brocal de costra: lomos redondeados con esquinas de roca
    const o = { bevel: 0.2, rough: 0.16, cell: 0.9, jitter: 0.05 };
    B.slab(px, 0, pz - d / 2, w, rh, 0.5, C.saltB, o);
    B.slab(px, 0, pz + d / 2, w, rh, 0.5, C.saltB, o);
    B.slab(px - w / 2, 0, pz, 0.5, rh, d + 0.5, C.saltB, o);
    B.slab(px + w / 2, 0, pz, 0.5, rh, d + 0.5, C.saltB, o);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.rock(px + (sx * w) / 2, -0.15, pz + (sz * d) / 2, 1.3, 0.75, 1.2, C.salt, { collide: false });
    B.drift(px, pz, w + 0.4, d + 0.4, { high: 0.3, wide: 1.2 });
    B.brine(px, pz, w - 0.4, d - 0.4, 0.07);
    // islas de cristal de sal
    for (let i = 0; i < 4; i++)
      B.cluster(px + (rng() - 0.5) * (w - 4), pz + (rng() - 0.5) * (d - 4), 0.5, 0.45 + rng() * 0.6, [C.salt, C.crystal[1]], { count: 5, glow: false });
  }

  // ---------- Naves de chapa abovedada ----------
  function shed(cx, cz, w, d, door) {
    const h = 4.2,
      t = 0.35,
      gap = 3;
    const wall = (x, z, len, y0, hh, alongX, dir) => {
      B.collider(x, y0, z, alongX ? len : t, hh, alongX ? t : len);
      if (alongX) B.sheet(x - (dir * len) / 2, z, x + (dir * len) / 2, z, y0, hh, C.teal);
      else B.sheet(x, z - (dir * len) / 2, x, z + (dir * len) / 2, y0, hh, C.teal);
      if (!y0) B.drift(x, z, alongX ? len : t, alongX ? t : len, { high: 0.4, wide: 0.8 });
    };
    for (const [side, s] of [
      ['n', -1],
      ['s', 1],
    ]) {
      const z = cz + (s * d) / 2;
      if (door === side) {
        for (const k of [-1, 1]) wall(cx + (k * (w + gap)) / 4, z, (w - gap) / 2, 0, h, true, s);
        wall(cx, z, gap, 3, h - 3, true, s);
        // dintel curvo
        B.bent([[cx - 1.5, 2.2, z], [cx - 1.2, 2.85, z], [cx, 3.05, z], [cx + 1.2, 2.85, z], [cx + 1.5, 2.2, z]], 0.12, C.rustD); // prettier-ignore
      } else wall(cx, z, w, 0, h, true, s);
    }
    wall(cx - w / 2, cz, d, 0, h, false, 1);
    wall(cx + w / 2, cz, d, 0, h, false, -1);
    B.collider(cx, h, cz, w + 0.8, 0.3, d + 0.8);
    B.vault(cx, h - 0.06, cz, w + 0.8, d + 0.8, 1.5, C.rust);
    // respiradero
    B.turned(cx + w * 0.22, h + 1.3, cz, [[0.35, -0.3], [0.32, 0.5], [0.55, 0.55], [0.5, 0.75], [0, 0.95]], C.metal, { seg: 10, rust: 0.5 }); // prettier-ignore
  }
  shed(-32, 0, 12, 8, 'n');
  shed(32, -2, 12, 8, 's');
  shed(0, -38, 10, 7, 's');
  for (const [x, z, s] of layout.crates) B.crate(x, 0, z, s, C.wood);

  // ---------- Tuberías elevadas ----------
  const pipe = (alongX, at, r, L, hex, legs, legW, legH) => {
    const p = (t, y) => (alongX ? [t, y, at] : [at, y, t]);
    const y = 2.6;
    B.collider(alongX ? 0 : at, y - r, alongX ? at : 0, alongX ? L : 2 * r, 2 * r, alongX ? 2 * r : L);
    for (let i = 0; i < legs.length - 1; i++) B.tube(p(legs[i], y), p(legs[i + 1], y), r, hex, { seg: 12, rust: 0.35 });
    // extremos: codo que baja y se entierra en la sal
    for (const [t, s] of [
      [legs[0], -1],
      [legs[legs.length - 1], 1],
    ]) {
      const e = (s * L) / 2;
      B.bent([p(t, y), p(e - s * 1.6, y), p(e - s * 0.5, y - 0.4), p(e - s * 0.05, y - 1.6), p(e, -0.3)], r, hex, { seg: 14, radial: 12, rust: 0.35 });
    }
    for (const t of legs) {
      // brida y caballete en A
      B.tube(p(t - 0.12, y), p(t + 0.12, y), r * 1.25, C.rustD, { seg: 12 });
      B.collider(alongX ? t : at, 0, alongX ? at : t, legW, legH, legW);
      for (const s of [-1, 1])
        B.tube(alongX ? [t, 0, at + s * 0.3] : [at + s * 0.3, 0, t], alongX ? [t, y - r * 0.6, at + s * 0.1] : [at + s * 0.1, y - r * 0.6, t], 0.1, C.rustD, {
          r2: 0.07,
          rust: 0.3,
        });
    }
  };
  const steps = (a, b, s) => Array.from({ length: Math.floor((b - a) / s) + 1 }, (_, i) => a + i * s);
  pipe(true, -31, 0.45, 2 * A - 4, C.metalL, steps(-A + 4, A - 4, 8), 0.35, 2.2);
  for (const px of [-12, 14]) pipe(false, px, 0.35, 2 * A - 20, C.metal, steps(-A + 12, A - 12, 9), 0.3, 2.25);

  // ---------- Contenedores medio enterrados ----------
  [
    [-14, 16, 0],
    [12, 18, 1],
    [-6, -22, 1],
    [38, 16, 0],
    [-40, -18, 1],
    [18, -16, 0],
  ].forEach(([x, z, rot], i) => B.container(x, z, rot ? 2.4 : 6, 2.5, rot ? 6 : 2.4, i % 2 ? C.teal : C.rust));

  // ---------- Coberturas: sal erosionada con cristales ----------
  layout.salt.forEach(([x, z, h], i) => {
    B.rock(x, 0, z, 1.1, h, 1.1, i % 3 ? C.salt : C.saltB);
    if (h > 2 && i % 2) B.cluster(x, z, 0.4, 0.9, C.crystal, { y0: h, count: 4, glow: false });
    if (i % 3 === 0) B.drift(x, z, 1.1, 1.1, { high: 0.3, wide: 1.1, step: 0.7 });
  });

  // ---------- Utilería ----------
  const lamps = [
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
  ].map(([x, z]) => B.lamp(x, z, C.metal));
  for (const [x, z] of [
    [-36, 8],
    [36, -8],
    [6, -32],
    [-20, 34],
    [24, 36],
    [-44, -10],
    [44, 10],
    [-16, -29],
    [16, 20],
  ])
    for (let i = 0; i < 3; i++) B.barrel(x + (i % 2) * 0.75 - 0.35, 0, z + Math.floor(i / 2) * 0.75 - 0.2, 0.32, 0.95, rng() < 0.5 ? C.rust : C.teal);
  // vallas bajas junto a las piscinas (se pueden saltar): postes torcidos y cable
  for (const [px, pz] of pools) {
    const z = pz + (pz < 0 ? 1 : -1) * 7.6;
    const tops = [];
    for (let i = -3; i <= 3; i++) {
      const top = [px + i * 2.2 + (rng() - 0.5) * 0.14, 0.86 + rng() * 0.12, z + (rng() - 0.5) * 0.14];
      B.tube([px + i * 2.2, -0.1, z], top, 0.07, C.rustD, { r2: 0.05, rust: 0.4 });
      if (tops.length) tops.push([(top[0] + tops.at(-1)[0]) / 2, 0.68, z]);
      tops.push([top[0], top[1] - 0.06, top[2]]);
    }
    B.bent(tops, 0.025, C.rust, { seg: 24, radial: 4 });
    B.collider(px, 0, z, 13.4, 0.9, 0.12);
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
    B.cluster(x, z, 1.5, 2.9, C.crystal, { count: 11, glow: false });
    nests.push(new THREE.Vector3(x, 0.6, z));
  }

  // ---------- Charcos de salmuera ----------
  for (const [x, z, r] of [
    [-6, 34, 1.7],
    [5, 23, 1.3],
    [-20, 10, 1.9],
    [23, 4, 1.6],
    [-10, -13, 1.4],
    [10, -20, 1.8],
    [-42, -30, 2],
    [42, 28, 2.1],
    [34, 38, 1.5],
    [-34, 40, 1.7],
    [-20, -42, 1.4],
    [38, -38, 1.8],
  ])
    B.puddle(x, z, r);

  // ---------- Agujas de sal en el exterior ----------
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + rng() * 0.3,
      rad = A * 1.25 + 16 + rng() * 40;
    B.hoodoo(Math.cos(ang) * rad, Math.sin(ang) * rad, 2 + rng() * 2.6, 11 + rng() * 11, C.cliff, C.band);
  }

  const built = B.finish(scene, {
    roughness: 0.92,
    chunks: 2,
    wetColor: C.brine,
    filler: { stones: 480, shards: 150, grass: 260, stoneHex: [C.salt, C.saltB, 0xd9bdb5], shardHex: C.crystal, grassHex: [0xc2a06c, 0xa98556, 0xd2b98a] },
  });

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

  return { ...built, boxes: B.boxes, spawns, ramps, platform, lamps, nests, pickups, atmos, playerStart: new THREE.Vector3(0, 0, 42) };
}
