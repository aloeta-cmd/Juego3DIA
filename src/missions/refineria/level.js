// Nivel 2: "La Refinería", de noche y en plena tormenta de sal.
// Torre del faro en el centro, depósitos gigantes, cintas transportadoras,
// naves de procesado y vetas de cristal luminoso.
import * as THREE from 'three';
import { createBuilder, mulberry32 } from '../../engine/builder.js';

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

const KEEP_CLEAR = [
  [-36, 0],
  [36, 5],
  [-22, -42],
  [43, 42],
  [-40, -36],
  [40, -32],
  [-38, 38],
];

export function buildRefineria(scene, quality) {
  const B = createBuilder(4242);
  const { rng } = B;

  // ---------- Perímetro (con portón norte de extracción) ----------
  const wallH = 6;
  B.box(-28, 0, -A - 0.5, 46, wallH, 1, C.metal);
  B.box(28, 0, -A - 0.5, 46, wallH, 1, C.metal);
  B.box(0, 4, -A - 0.5, 10, 2, 1, C.metalD); // dintel del portón
  B.box(0, 0, -A - 1.6, 10, wallH, 1, C.metalD); // portón cerrado detrás
  B.box(0, 0, A + 0.5, 2 * A + 2, wallH, 1, C.metal);
  B.box(-A - 0.5, 0, 0, 1, wallH, 2 * A, C.metal);
  B.box(A + 0.5, 0, 0, 1, wallH, 2 * A, C.metal);
  for (let i = -A; i <= A; i += 10) {
    for (const [x, z] of [
      [i, A + 0.5],
      [-A - 0.5, i],
      [A + 0.5, i],
    ])
      B.box(x, 0, z, 1.4, wallH + 0.5, 1.4, C.metalD, { collide: false });
  }
  B.box(-5.5, 0, -A + 0.3, 0.6, wallH + 1, 0.6, C.hazard, { collide: false });
  B.box(5.5, 0, -A + 0.3, 0.6, wallH + 1, 0.6, C.hazard, { collide: false });

  // ---------- Torre del faro (centro) ----------
  const P = 4,
    PH = 4.5;
  B.box(0, 0, 0, 2 * P, PH, 2 * P, C.concrete);
  B.box(0, PH, 0, 2 * P + 0.3, 0.15, 2 * P + 0.3, C.concreteD, { collide: false });
  for (let i = 0; i < 9; i++) {
    const h = (i + 1) * 0.5;
    B.box(-2, 0, P + (8 - i) * 0.8 + 0.4, 3, h, 0.8, i % 2 ? C.concrete : C.concreteD, { nav: false });
    B.box(2, 0, -P - (8 - i) * 0.8 - 0.4, 3, h, 0.8, i % 2 ? C.concrete : C.concreteD, { nav: false });
  }
  const rail = (x, z, w, d) => B.box(x, PH, z, w, 1.0, d, C.hazard, { jitter: 0.02 });
  rail(-P + 0.1, 0, 0.2, 2 * P);
  rail(P + -0.1, 0, 0.2, 2 * P);
  rail(1.75, P - 0.1, 4.5, 0.2);
  rail(-1.75, -P + 0.1, 4.5, 0.2);
  // base del faro
  B.cyl(0, PH, 0, 0.7, 0.9, 1.4, C.metal, { seg: 8 });
  // andamio decorativo alrededor de la torre
  for (const [x, z] of [
    [-P - 0.2, -P - 0.2],
    [P + 0.2, -P - 0.2],
    [-P - 0.2, P + 0.2],
    [P + 0.2, P + 0.2],
  ]) {
    B.box(x, 0, z, 0.3, PH + 3, 0.3, C.metalD, { collide: false });
  }

  // ---------- Depósitos gigantes ----------
  const tanks = [
    [-30, -28],
    [30, -28],
    [-30, 26],
    [32, 30],
  ];
  for (const [x, z] of tanks) {
    B.cyl(x, 0, z, 5, 5.2, 9, C.salt, { seg: 14 });
    B.cyl(x, 9, z, 2, 5, 1.6, C.saltD, { seg: 14, collide: false });
    B.cyl(x, 3, z, 5.25, 5.25, 0.3, C.rust, { seg: 14, collide: false });
    B.cyl(x, 6.5, z, 5.25, 5.25, 0.3, C.rust, { seg: 14, collide: false });
    // escalera exterior (decorativa)
    B.box(x + 5.2, 0, z, 0.15, 9, 0.8, C.metalD, { collide: false });
    // tubería al centro
    B.cyl(x * 0.65, 5, z, 0.35, 0.35, Math.abs(x) * 0.5, C.metalL, { axis: 'x', seg: 8, collide: false });
  }

  // ---------- Cintas transportadoras (se saltan) ----------
  for (const z of [-17, 17]) {
    for (const [x0, x1] of [
      [-42, -12],
      [12, 42],
    ]) {
      const cx = (x0 + x1) / 2,
        w = x1 - x0;
      B.box(cx, 0, z, w, 1.0, 1.6, C.belt, { jitter: 0.02 });
      B.box(cx, 1.0, z, w, 0.06, 1.2, C.metalL, { collide: false });
      for (let x = x0 + 2; x < x1; x += 4) B.box(x, 1.06, z, 0.5, 0.35, 0.5, rng() < 0.5 ? C.salt : C.saltD, { collide: false });
      // pórticos sobre la cinta
      for (let x = x0 + 5; x < x1; x += 10) {
        B.box(x, 0, z - 1.1, 0.25, 3.6, 0.25, C.metalD);
        B.box(x, 0, z + 1.1, 0.25, 3.6, 0.25, C.metalD);
        B.box(x, 3.5, z, 0.3, 0.3, 2.6, C.metalD, { collide: false });
      }
    }
  }

  // ---------- Naves de procesado ----------
  function hall(cx, cz, w, d, doorSide) {
    const h = 5,
      t = 0.4,
      gap = 4;
    const wallX = (x, open) => {
      if (!open) B.box(x, 0, cz, t, h, d, C.teal);
      else {
        B.box(x, 0, cz - (d + gap) / 4, t, h, (d - gap) / 2, C.teal);
        B.box(x, 0, cz + (d + gap) / 4, t, h, (d - gap) / 2, C.teal);
        B.box(x, 3.4, cz, t, h - 3.4, gap, C.teal);
      }
    };
    wallX(cx - w / 2, doorSide === 'w');
    wallX(cx + w / 2, doorSide === 'e');
    B.box(cx, 0, cz - d / 2, w, h, t, C.teal);
    B.box(cx, 0, cz + d / 2, w, h, t, C.teal);
    B.box(cx, h, cz, w + 1, 0.35, d + 1, C.rustD);
    // máquinas dentro
    B.box(cx - w / 4, 0, cz - d / 4, 2.4, 1.6, 1.4, C.metal);
    B.box(cx + w / 4, 0, cz + d / 4, 1.6, 2.2, 1.6, C.metal);
    B.cyl(cx + w / 4, 2.2, cz + d / 4, 0.3, 0.3, 1.2, C.amber, { collide: false, seg: 6, glow: true });
  }
  hall(-36, 4, 14, 10, 'e');
  hall(36, 2, 14, 10, 'w');

  // ---------- Vetas de cristal (luminosas, sin colisión salvo el núcleo) ----------
  const nests = [];
  const veins = [
    [-14, -32],
    [16, -36],
    [-44, -6],
    [44, -12],
    [-18, 34],
    [20, 38],
    [-6, -42],
    [42, 12],
  ];
  for (const [x, z] of veins) {
    const hex = [C.cPink, C.cCyan, C.cViolet][Math.floor(rng() * 3)];
    for (let i = 0; i < 6; i++) {
      const a = rng() * Math.PI * 2,
        r = rng() * 1.6;
      B.crystal(x + Math.cos(a) * r, z + Math.sin(a) * r, 0.25 + rng() * 0.3, 1.2 + rng() * 2.4, hex, {
        tiltX: (rng() - 0.5) * 0.7,
        tiltZ: (rng() - 0.5) * 0.7,
      });
    }
    B.box(x, 0, z, 1.6, 1.6, 1.6, hex, { collide: true, glow: true });
    nests.push(new THREE.Vector3(x, 1, z));
  }

  // ---------- Coberturas: contenedores, cajas y bidones ----------
  const clear = (x, z, m) => {
    if (Math.abs(x) < P + 7 && Math.abs(z) < P + 12) return false; // torre y escaleras
    if (Math.hypot(x, z - 27) < 11) return false; // plaza del jefe
    if (Math.abs(x) < 7 && z < -38) return false; // extracción
    if (Math.abs(x) < 6 && z > 38) return false; // inicio
    for (const [ex, ez] of KEEP_CLEAR) if (Math.hypot(x - ex, z - ez) < 5) return false; // celdas y colmenas
    for (const b of B.boxes) if (x + m > b.min.x && x - m < b.max.x && z + m > b.min.z && z - m < b.max.z && b.max.y > 0.5) return false;
    return Math.abs(x) < A - 3 && Math.abs(z) < A - 3;
  };
  let placed = 0,
    tries = 0;
  while (placed < 30 && tries++ < 800) {
    const x = (rng() * 2 - 1) * (A - 4),
      z = (rng() * 2 - 1) * (A - 4);
    if (!clear(x, z, 2.6)) continue;
    placed++;
    const r = rng();
    if (r < 0.35) {
      // contenedor
      const rot = rng() < 0.5;
      B.box(x, 0, z, rot ? 2.4 : 5, 2.5, rot ? 5 : 2.4, rng() < 0.5 ? C.rust : C.teal);
    } else if (r < 0.7) {
      // pila de cajas metálicas
      for (let i = 0; i < 3; i++) {
        const s = 1.2;
        B.box(x + (i % 2) * s, i === 2 ? 1.2 : 0, z + (i === 2 ? 0.6 : 0), s, s, s, i % 2 ? C.metal : C.metalD);
      }
    } else {
      // bidones
      for (let i = 0; i < 4; i++)
        B.cyl(x + (i % 2) * 0.75, 0, z + Math.floor(i / 2) * 0.75, 0.32, 0.32, 0.95, rng() < 0.5 ? C.rust : C.hazard, { seg: 8, colliderScale: 1 });
    }
  }

  // ---------- Farolas de sodio ----------
  const lamps = [];
  for (const [x, z] of [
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
  ]) {
    B.box(x, 0, z, 0.22, 5, 0.22, C.metalD, { jitter: 0.02 });
    B.box(x + 0.45, 4.9, z, 1.0, 0.14, 0.18, C.metalD, { collide: false });
    B.box(x + 0.85, 4.66, z, 0.36, 0.24, 0.3, C.amber, { collide: false, jitter: 0, glow: true });
    lamps.push(new THREE.Vector3(x + 0.85, 4.6, z));
  }

  // ---------- Decorado exterior ----------
  for (let i = 0; i < 40; i++) {
    const ang = rng() * Math.PI * 2,
      rad = A + 12 + rng() * 50;
    B.cone(Math.cos(ang) * rad, Math.sin(ang) * rad, 4 + rng() * 8, 4 + rng() * 10, rng() < 0.5 ? 0x4a4458 : 0x3a3648);
  }
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2 + rng() * 0.3,
      rad = A + 25 + rng() * 25;
    B.cyl(Math.cos(ang) * rad, 0, Math.sin(ang) * rad, 1.2, 2, 18 + rng() * 14, 0x242230, { seg: 6, collide: false });
  }

  const meshes = B.finish(scene, { glowEmissive: 0x2a1a40 });

  // ---------- Suelo: sal húmeda y oscura ----------
  const tex = makeWetSaltTexture();
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(80, 80);
  tex.anisotropy = 4;
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: tex, color: 0x8e8a9c, roughness: 0.55, metalness: 0.15 }),
  );
  floor.receiveShadow = true;
  floor.matrixAutoUpdate = false;
  scene.add(floor);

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
  const atmos = {
    storm: true,
    sky: { top: [0.02, 0.025, 0.05], mid: [0.06, 0.07, 0.12], hor: [0.16, 0.15, 0.22], below: [0.1, 0.1, 0.14], sunCol: [0.12, 0.14, 0.2] },
    sunDir: [0.4, 0.45, -0.6],
    fog: 0x222634,
    fogNear: 6,
    fogFar: 75,
    hemi: [0x6070a0, 0x2a2430, 0.45],
    sun: [0x9fb4ff, 0.7],
    exposure: 1.1,
    envIntensity: 0.3,
    grade: { bloom: 0.85, saturation: 1.1, vignette: 0.45, contrast: 1.08 },
    dust: { wind: [16, -0.5, 5], size: 0.09, color: 0xd8d4e8, opacity: 0.5, fraction: 1 },
  };
  return {
    mesh: meshes[0],
    floor,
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
    objects: [...meshes, floor],
    playerStart: new THREE.Vector3(0, 0, 44),
    // anclas para la misión
    beacon: new THREE.Vector3(0, PH, 0),
    bossPlaza: new THREE.Vector3(0, 0, 27),
    extract: new THREE.Vector3(0, 0, -45),
    cells: [new THREE.Vector3(-36, 0, 0), new THREE.Vector3(36, 0, 5), new THREE.Vector3(-22, 0, -42), new THREE.Vector3(43, 0, 42)],
    hives: [new THREE.Vector3(-40, 0, -36), new THREE.Vector3(40, 0, -32), new THREE.Vector3(-38, 0, 38)],
  };
}

function makeWetSaltTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const rng = mulberry32(77);
  g.fillStyle = '#9a96a6';
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 1600; i++) {
    const v = 120 + Math.floor(rng() * 70);
    g.fillStyle = `rgba(${v},${v},${v + 14},0.45)`;
    g.fillRect(rng() * s, rng() * s, 1 + rng() * 3, 1 + rng() * 3);
  }
  // charcos de salmuera
  for (let i = 0; i < 7; i++) {
    const x = rng() * s,
      y = rng() * s,
      r = 10 + rng() * 26;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(60,64,90,0.55)');
    grd.addColorStop(1, 'rgba(60,64,90,0)');
    g.fillStyle = grd;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
