// Nivel 3: "Cavernas de Salmuera". Subterráneo y vertical: terrazas de roca a
// distintas alturas, agua salada que frena, cristales luminiscentes y puntos
// de anclaje para el gancho de cristal.
import * as THREE from 'three';
import { createBuilder } from '../../engine/builder.js';
import { block, grid, noise } from '../../engine/organic.js';
import { puddle, rippleNormals } from '../../engine/terrain.js';
import { ATMOSPHERES } from '../../content/index.js';

const A = 44; // medio lado jugable
const CEIL = 22; // altura del techo
const C = {
  rock: 0x5e6878,
  rockD: 0x464c5a,
  rockL: 0x7a8494,
  salt: 0xb8c4cc,
  wet: 0x34505a,
  cCyan: 0x6fe8ff,
  cTeal: 0x4fffd0,
  cViolet: 0xa88cff,
  cPink: 0xff8fc8,
  metal: 0x50565f,
  amber: 0xffa040,
};

export function buildCavernas(scene, quality) {
  const B = createBuilder(9001, {
    quality,
    salt: 0x8d9aa6, // costra mineral que aclara lo alto de las rocas
    saltAmount: 0.55,
    ground: { crust: { plate: 0x5f6873, rim: 0x7c8894, crack: 0x343a46, stains: 0x3f6a70, cells: 7 }, tints: [0x8a949e, 0x5c7078], roughness: 0.85 },
  });
  const { rng } = B;

  // ---------- Galería: paredes con panzas, bóveda y esquinas redondeadas ----------
  B.cave({ half: A, r: 6, ceil: CEIL, hex: C.rockD, band: C.rock, ceilHex: 0x3a4250 });
  B.collider(0, 0, -A - 1, 2 * A + 4, CEIL, 2);
  B.collider(0, 0, A + 1, 2 * A + 4, CEIL, 2);
  B.collider(-A - 1, 0, 0, 2, CEIL, 2 * A);
  B.collider(A + 1, 0, 0, 2, CEIL, 2 * A);
  B.collider(0, CEIL, 0, 2 * A + 6, 2, 2 * A + 6);

  // ---------- Terrazas: masas estratificadas que se funden con la pared ----------
  const terrace = (x0, x1, z0, z1, h, hex = C.rock) => {
    B.collider((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, h, z1 - z0);
    // la roca (y la colisión) llega hasta la pared: sin el foso de 1 m que quedaba detrás
    const X0 = x0 === -43 ? -A : x0,
      X1 = x1 === 43 ? A : x1,
      Z0 = z0 === -43 ? -A : z0,
      Z1 = z1 === 43 ? A : z1;
    if (X0 !== x0) B.collider((X0 + x0) / 2, 0, (Z0 + Z1) / 2, 1, h, Z1 - Z0);
    if (X1 !== x1) B.collider((X1 + x1) / 2, 0, (Z0 + Z1) / 2, 1, h, Z1 - Z0);
    if (Z0 !== z0) B.collider((x0 + x1) / 2, 0, (Z0 + z0) / 2, x1 - x0, h, 1);
    if (Z1 !== z1) B.collider((x0 + x1) / 2, 0, (Z1 + z1) / 2, x1 - x0, h, 1);
    const g = [X0 - (X0 !== x0 ? 2 : 0), X1 + (X1 !== x1 ? 2 : 0), Z0 - (Z0 !== z0 ? 2 : 0), Z1 + (Z1 !== z1 ? 2 : 0)];
    B.mass((g[0] + g[1]) / 2, 0, (g[2] + g[3]) / 2, g[1] - g[0], h, g[3] - g[2], hex, { collide: false, rough: 0.35, strata: 0.7, cell: 1.8, jitter: 0.07 });
    B.cap(X0 + 0.2, X1 - 0.2, Z0 + 0.2, Z1 - 0.2, h);
  };
  const step = (x, z, w, h, d, i, nav) => B.slab(x, 0, z, w, h, d, i % 2 ? C.rock : C.rockL, { nav, bevel: 0.12, rough: 0.12, jitter: 0.1, cell: 1.3 });
  const stairs = (x, z0, dir, n, w = 3, axis = 'z') => {
    for (let i = 0; i < n; i++) {
      const h = (i + 1) * 0.5;
      const off = (n - 1 - i) * 0.8 + 0.4;
      if (axis === 'z') step(x, z0 + dir * off, w, h, 0.8, i, false);
      else step(z0 + dir * off, x, 0.8, h, w, i, false);
    }
  };
  terrace(-6, 6, 33, 43, 2); // inicio (sur)
  stairs(0, 33, -1, 4); // del inicio al agua
  terrace(-43, -24, -8, 22, 3); // T1 oeste
  stairs(4, -24, 1, 6, 3, 'x'); // T1 → agua (hacia el este)
  terrace(-43, -16, -43, -20, 6); // T2 noroeste
  // escalinata de T1 (altura 3) a T2 (altura 6) por el norte
  for (let i = 0; i < 6; i++) step(-34, -9 - i * 2, 4, 3.5 + i * 0.5, 2, i, true);
  terrace(16, 43, -43, -24, 10); // T3 noreste (solo con gancho)
  terrace(25, 43, -8, 20, 5); // T4 este
  stairs(4, 25, -1, 10, 3, 'x'); // T4 → agua (hacia el oeste)
  // rincón tras la escalinata: antes era un pozo sin salida, ahora prolonga T1
  B.mass(-41, 0, -14, 10, 3, 12.6, C.rockD, { collide: false });
  B.collider(-40, 0, -14, 8, 3, 12);
  B.cap(-44, -36.1, -19.9, -7.9, 3);
  // pilar central del norte (solo con gancho)
  B.mass(0, 0, -30, 5, 8, 5, C.rock, { rough: 0.35, strata: 0.9, cell: 1.2, flare: 0.45 });
  // repisa de salida, colgada en lo alto del muro norte
  B.mass(0, 15, -41, 10, 1, 6, C.rockL, { strata: 0, flare: -0.5, cell: 1.2 });
  for (const s of [-1, 1]) B.mass(s * 3, 12.2, -43, 2.6, 3, 2.6, C.rockD, { collide: false, flare: -0.9, cell: 1 });
  B.bent([[-4.6, 15.6, -43.4], [-4.4, 19.5, -43.4], [-2.4, 21.6, -43.4], [0, 22, -43.4], [2.4, 21.6, -43.4], [4.4, 19.5, -43.4], [4.6, 15.6, -43.4]], 0.45, C.metal, { seg: 18, radial: 7, rust: 0.4 }); // prettier-ignore
  B.sheet(-4.3, -43.5, 4.3, -43.5, 16, 5.2, C.metal, { posts: false, both: false, depth: 0.14 });

  // ---------- Pozas de la Geoda (quedan con salmuera al vaciar) ----------
  const pools = [new THREE.Vector3(-11, 0, -4), new THREE.Vector3(11, 0, -4), new THREE.Vector3(0, 0, 13)];
  for (const p of pools)
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + rng() * 0.2;
      const s = 1.5 + rng() * 0.8;
      B.rock(p.x + Math.cos(a) * 4.3, -0.15, p.z + Math.sin(a) * 4.3, s, 0.5 + rng() * 0.18, s, C.rockL, { collide: false });
    }

  // ---------- Estalactitas, estalagmitas y cristales ----------
  const nests = [];
  const clearOf = (x, z) => !pools.some(p => Math.hypot(x - p.x, z - p.z) < 6) && !(Math.abs(x) < 8 && z > 28);
  // altura del suelo firme en (x, z): cima de terraza o lecho
  const groundAt = (x, z) =>
    B.boxes.reduce((y, b) => (b.min.y === 0 && b.max.y < CEIL && x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z ? Math.max(y, b.max.y) : y), 0);
  // sitios que deben quedar despejados: escaleras, pasarela, botín, ecos, compuerta y anclajes
  const busy = [
    [0, 30, 5], [-21, 4, 5], [21, 4, 6], [-34, -14, 5], [0, 38, 7], [-30, -32, 3], [0, -30, 4], [36, 12, 3], [32, -38, 3], [0, -41, 6], [-36, 6, 2], [-30, 14, 2],
    [-28, -30, 2], [30, -36, 2], [24, -30, 2], [34, 0, 2], [-10, 22, 2], [10, 22, 2], [-22, -24, 3], [18, -25, 3], [26, -7, 3], [-26, 6, 3],
  ]; // prettier-ignore
  const open = (x, z, m = 0) => clearOf(x, z) && Math.abs(z - 24) > 2.2 + m && !busy.some(q => Math.hypot(x - q[0], z - q[1]) < q[2] + m);
  // columnas completas donde techo y suelo ya se han unido: sirven de cobertura
  for (const [x, z, r] of [
    [-14, -13, 1],
    [12, -18, 1.15],
    [-15, 15, 0.95],
    [17, 15, 1.1],
    [-30, 33, 1.2],
    [31, 31, 1.05],
  ]) {
    B.turned(x, -0.2, z, [[r * 2, 0], [r * 1.5, 0.5], [r * 1.1, 1.4], [r * 1.16, 1.7], [r * 0.9, 3.4], [r * 0.95, 3.8], [r * 0.7, 8], [r * 0.78, 8.4], [r * 0.66, 11], [r * 0.9, 15], [r * 1, 15.4], [r * 1.4, 19], [r * 2.4, CEIL + 3]], C.rock, { seg: 11, wobble: 0.22, bands: { color: C.rockL, size: 1.6, k: 0.4 }, cr: r, ch: CEIL }); // prettier-ignore
    for (let k = 0; k < 4; k++) {
      const a = k * 1.6 + rng();
      B.drip(x + Math.cos(a) * r * 2.1, -0.1, z + Math.sin(a) * r * 2.1, r * 0.45, 0.8 + rng() * 1.6, C.rockD, { up: true });
    }
  }
  for (let i = 0; i < 50; i++) {
    const x = (rng() * 2 - 1) * (A - 2),
      z = (rng() * 2 - 1) * (A - 2);
    const h = 2 + rng() * 6,
      r = 0.45 + rng() * 0.8;
    const hex = rng() < 0.5 ? C.rock : C.rockD;
    B.drip(x, CEIL + 3, z, r * 1.5, h + 3, hex);
    if (i % 2) B.drip(x + r * 1.4, CEIL + 3, z + r, r * 0.8, h * 0.5 + 3, C.rockD);
    // la gota cae siempre en el mismo sitio: debajo crece su estalagmita
    if (!open(x, z)) continue;
    const y = groundAt(x, z),
      up = (y ? 0.5 : 1) * (0.8 + h * 0.38);
    B.drip(x, y - 0.1, z, r * 0.75, up, hex, { up: true });
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + i,
        d = r * (1.1 + rng() * 0.6);
      B.drip(x + Math.cos(a) * d, y - 0.1, z + Math.sin(a) * d, r * 0.4, up * (0.25 + rng() * 0.35), k ? C.rockD : C.rockL, { up: true });
    }
  }
  // charcos que quedan sobre las terrazas
  for (const [x, z, r] of [
    [-38, 12, 1.5],
    [-31, 3, 1.3],
    [-39, -14, 1.2],
    [-25, -26, 1.6],
    [-37, -27, 1.8],
    [22, -38, 1.7],
    [36, -33, 1.6],
    [29, 15, 1.4],
    [39, 3, 1.5],
    [-3.5, 36, 1],
  ])
    B.puddle(x, z, r, groundAt(x, z) + 0.045);
  // vetas de cristal luminoso (algunas sobre las terrazas)
  const hues = [C.cCyan, C.cTeal, C.cViolet, C.cPink];
  [
    [-36, 0, 3],
    [-20, -36, 6],
    [30, -30, 10],
    [36, 10, 5],
    [-8, 22, 0],
    [14, 26, 0],
    [-40, 30, 0],
    [40, -14, 0],
    [-4, -36, 0],
    [22, 2, 0],
  ].forEach(([x, z, y0], i) => {
    B.cluster(x, z, 1.4, 3.2, [hues[i % 4], hues[i % 4], hues[(i + 2) % 4]], { y0, count: 9 });
    nests.push(new THREE.Vector3(x, y0 + 1.2, z));
  });
  // cristales colgando del techo, en ramilletes
  for (let i = 0; i < 14; i++) {
    const x = (rng() * 2 - 1) * (A - 6),
      z = (rng() * 2 - 1) * (A - 6);
    for (let k = 0; k < 3; k++) {
      const h = (1.8 + rng() * 3) * (k ? 0.6 : 1);
      B.crystal(x + k * 0.5, z + (k % 2) * 0.5, (0.35 + rng() * 0.3) * (k ? 0.7 : 1), h + 2.6, i % 2 ? C.cCyan : C.cViolet, {
        y0: CEIL - h + 0.4,
        tiltX: Math.PI + (k ? rng() - 0.5 : 0),
        tiltZ: k ? 0.3 : 0,
      });
    }
  }

  // ---------- Pasarela de tablones combados sobre el agua (de T1 a T4 por el sur) ----------
  B.collider(0, 1.8, 24, 46, 0.25, 2.4);
  for (let i = 0; i < 46; i++) {
    const x = -22.5 + i;
    B.add(block(0.9, 0.12, 2.3 + rng() * 0.25, { bevel: 0.05, rough: 0.02, cell: 9 }).rotateY((rng() - 0.5) * 0.05).translate(x, 1.93, 24), i % 3 ? C.metal : 0x5d5a58, { base: -9, rust: 0.5, dust: 0.2 }); // prettier-ignore
  }
  for (const s of [-1, 1]) B.bent([-23, -11, 0, 11, 23].map((x, i) => [x, 1.86 - (i % 2) * 0.05, 24 + s * 0.95]), 0.11, C.metal, { seg: 16 }); // prettier-ignore
  for (let x = -22; x <= 22; x += 4) for (const s of [-1, 1]) B.tube([x, -0.1, 24 + s * 1.3], [x, 1.85, 24 + s * 0.8], 0.12, C.metal, { r2: 0.08, rust: 0.6 });

  const built = B.finish(scene, {
    glowEmissive: 0x1a3040,
    roughness: 0.8,
    chunks: 2,
    wetColor: 0x3f95a0,
    wetEmissive: 0x08242b,
    floor: { half: A + 4 },
    filler: { tops: true, half: A - 1, range: 30, stones: 340, shards: 170, stoneHex: [C.rock, C.rockD, C.rockL], shardHex: hues, shardEmissive: 0x1a3040 },
  });

  // ---------- Agua salada ----------
  // ondas en el mapa de normales (dos desplazamientos lentos) y manchas de color por profundidad
  const ripples = rippleNormals();
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    emissive: 0x08303a,
    roughness: 0.3,
    metalness: 0.35,
    envMapIntensity: 1.3,
    normalMap: ripples,
    normalScale: new THREE.Vector2(0.3, 0.3),
    transparent: true,
    opacity: 0.74,
  });
  const span = A + 3,
    shore = new THREE.Color(0x6fc9c4),
    deep = new THREE.Color(0x1f7484),
    tone = new THREE.Color();
  const sheetOf = 36,
    waterGeo = grid(sheetOf, sheetOf, (i, j) => [(i / sheetOf - 0.5) * 2 * span, 0, (j / sheetOf - 0.5) * 2 * span], {
      flip: true,
      uv: p => [p[0] / 6, p[2] / 6],
    });
  const tones = [];
  for (let i = 0; i < waterGeo.attributes.position.count; i++) {
    const x = waterGeo.attributes.position.getX(i),
      z = waterGeo.attributes.position.getZ(i);
    // más clara junto a las orillas
    const near = B.boxes.some(b => b.min.y === 0 && b.max.y > 1 && x > b.min.x - 2.6 && x < b.max.x + 2.6 && z > b.min.z - 2.6 && z < b.max.z + 2.6);
    tone.copy(deep).lerp(shore, Math.min(1, (near ? 0.45 : 0) + noise(x * 0.13, 4, z * 0.13) * 0.5));
    tones.push(tone.r, tone.g, tone.b);
  }
  waterGeo.setAttribute('color', new THREE.Float32BufferAttribute(tones, 3));
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.onBeforeRender = () => {
    const t = performance.now() / 1000;
    ripples.offset.set(t * 0.018, t * 0.011);
  };
  water.position.y = 0.4;
  scene.add(water);
  // salmuera que queda en las pozas al vaciar, de orilla irregular
  const poolMeshes = pools.map((p, i) => {
    const m = new THREE.Mesh(
      puddle(0, 0, 3.9, 0, i * 3),
      new THREE.MeshStandardMaterial({ color: 0x3fa8b0, emissive: 0x104850, roughness: 0.1, metalness: 0.3 }),
    );
    m.position.set(p.x, 0.05, p.z);
    scene.add(m);
    return m;
  });

  const spawns = [
    [-40, -40],
    [-20, -40],
    [20, -10],
    [40, 30],
    [-40, 30],
    [-30, 0],
    [30, 0],
    [12, 34],
    [-12, 34],
    [0, -20],
  ].map(([x, z]) => new THREE.Vector3(x, 0, z));
  const anchors = [
    new THREE.Vector3(-22, 9.5, -24), // T1/agua → T2
    new THREE.Vector3(18, 13.5, -25), // → T3
    new THREE.Vector3(0, 11.5, -30), // pilar central
    new THREE.Vector3(26, 8.5, -7), // agua → T4
    new THREE.Vector3(-26, 6.5, 6), // agua → T1
    new THREE.Vector3(0, 19.5, -39), // repisa de salida
    new THREE.Vector3(-4, 5, 34), // inicio
  ];
  const ramps = [
    { bottom: new THREE.Vector3(-18.5, 0, 4), top: new THREE.Vector3(-26, 3, 4) },
    { bottom: new THREE.Vector3(16, 0, 4), top: new THREE.Vector3(27, 5, 4) },
  ];
  const pickups = [
    ['health', -36, 3, 6],
    ['ammo', -30, 3, 14],
    ['ammo', -28, 6, -30],
    ['health', 30, 10, -36],
    ['ammo', 24, 10, -30],
    ['health', 34, 5, 0],
    ['ammo', 0, 8, -30],
    ['ammo', 3, 2, 38],
    ['health', -10, 0, 22],
    ['ammo', 10, 0, 22],
  ];
  return {
    ...built,
    boxes: B.boxes,
    spawns,
    ramps,
    nests,
    lamps: [],
    pickups,
    anchors,
    platform: null,
    sight: 40,
    nestColor: 0x7fe8ff,
    water: { mesh: water, y: 0.4, mat: waterMat },
    pools,
    poolMeshes,
    objects: [...built.objects, water, ...poolMeshes],
    playerStart: new THREE.Vector3(0, 2, 39),
    echoes: [new THREE.Vector3(-30, 6, -32), new THREE.Vector3(0, 8, -30), new THREE.Vector3(36, 5, 12)],
    sluice: new THREE.Vector3(32, 10, -38),
    exit: new THREE.Vector3(0, 16, -41),
    atmos: ATMOSPHERES.cavernas,
  };
}
