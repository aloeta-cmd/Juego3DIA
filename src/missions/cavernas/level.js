// Nivel 3: "Cavernas de Salmuera". Subterráneo y vertical: terrazas de roca a
// distintas alturas, agua salada que frena, cristales luminiscentes y puntos
// de anclaje para el gancho de cristal.
import * as THREE from 'three';
import { createBuilder, mulberry32 } from '../../engine/builder.js';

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

export function buildCavernas(scene) {
  const B = createBuilder(9001);
  const { rng } = B;

  // ---------- Paredes de roca irregulares ----------
  const wall = (x, z, w, d) => B.box(x, 0, z, w, CEIL, d, C.rockD, { jitter: 0.12 });
  wall(0, -A - 1, 2 * A + 4, 2);
  wall(0, A + 1, 2 * A + 4, 2);
  wall(-A - 1, 0, 2, 2 * A);
  wall(A + 1, 0, 2, 2 * A);
  // salientes de roca en las paredes (relieve, sin colisión)
  for (let i = 0; i < 70; i++) {
    const side = Math.floor(rng() * 4),
      t = (rng() * 2 - 1) * A,
      y = rng() * CEIL;
    const s = 1 + rng() * 3;
    const [x, z] = [
      [t, -A + 0.2],
      [t, A - 0.2],
      [-A + 0.2, t],
      [A - 0.2, t],
    ][side];
    B.box(x, y, z, s, s * 0.8, s, rng() < 0.5 ? C.rock : C.rockD, { collide: false, jitter: 0.15 });
  }

  // ---------- Terrazas ----------
  const terrace = (x0, x1, z0, z1, h, hex = C.rock) => {
    B.box((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, h, z1 - z0, hex, { jitter: 0.1 });
    B.box((x0 + x1) / 2, h, (z0 + z1) / 2, x1 - x0 + 0.2, 0.12, z1 - z0 + 0.2, C.rockL, { collide: false, jitter: 0.08 });
  };
  const stairs = (x, z0, dir, n, w = 3, axis = 'z') => {
    // escalones de 0.5 desde el agua
    for (let i = 0; i < n; i++) {
      const h = (i + 1) * 0.5;
      const off = (n - 1 - i) * 0.8 + 0.4;
      if (axis === 'z') B.box(x, 0, z0 + dir * off, w, h, 0.8, i % 2 ? C.rock : C.rockL, { nav: false });
      else B.box(z0 + dir * off, 0, x, 0.8, h, w, i % 2 ? C.rock : C.rockL, { nav: false });
    }
  };
  terrace(-6, 6, 33, 43, 2); // inicio (sur)
  stairs(0, 33, -1, 4); // del inicio al agua
  terrace(-43, -24, -8, 22, 3); // T1 oeste
  stairs(4, -24, 1, 6, 3, 'x'); // T1 → agua (hacia el este)
  terrace(-43, -16, -43, -20, 6); // T2 noroeste
  // escalinata de T1 (altura 3) a T2 (altura 6) por el norte
  for (let i = 0; i < 6; i++) B.box(-34, 0, -9 - i * 2, 4, 3.5 + i * 0.5, 2, i % 2 ? C.rock : C.rockL);
  terrace(16, 43, -43, -24, 10); // T3 noreste (solo con gancho)
  terrace(25, 43, -8, 20, 5); // T4 este
  stairs(4, 25, -1, 10, 3, 'x'); // T4 → agua (hacia el oeste)
  // pilar central del norte (solo con gancho)
  B.box(0, 0, -30, 5, 8, 5, C.rock, { jitter: 0.1 });
  // repisa de salida, colgada en lo alto del muro norte
  B.box(0, 15, -41, 10, 1, 6, C.rockL);
  B.box(0, 16, -43.5, 10, 6, 1, C.metal, { collide: false });

  // ---------- Pozas de la Geoda (quedan con salmuera al vaciar) ----------
  const pools = [new THREE.Vector3(-11, 0, -4), new THREE.Vector3(11, 0, -4), new THREE.Vector3(0, 0, 13)];
  for (const p of pools) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      B.box(p.x + Math.cos(a) * 4.2, 0, p.z + Math.sin(a) * 4.2, 1.6, 0.4, 1.6, C.rockL, { collide: false, jitter: 0.1 });
    }
  }

  // ---------- Estalactitas, estalagmitas y cristales ----------
  const nests = [];
  const clearOf = (x, z) => {
    for (const p of pools) if (Math.hypot(x - p.x, z - p.z) < 6) return false;
    if (Math.abs(x) < 8 && z > 28) return false;
    return true;
  };
  for (let i = 0; i < 46; i++) {
    const x = (rng() * 2 - 1) * (A - 2),
      z = (rng() * 2 - 1) * (A - 2);
    const h = 2 + rng() * 6;
    const g = new THREE.ConeGeometry(0.4 + rng() * 0.9, h, 6);
    g.rotateX(Math.PI);
    g.translate(x, CEIL - h / 2, z);
    B.geos.push(paintSimple(g, rng() < 0.5 ? C.rock : C.rockD, rng));
  }
  for (let i = 0; i < 30; i++) {
    const x = (rng() * 2 - 1) * (A - 4),
      z = (rng() * 2 - 1) * (A - 4);
    if (!clearOf(x, z)) continue;
    const h = 1 + rng() * 2.5;
    B.cone(x, z, 0.4 + rng() * 0.5, h, rng() < 0.5 ? C.rock : C.wet);
  }
  // vetas de cristal luminoso (algunas sobre las terrazas)
  const veins = [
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
  ];
  for (const [x, z, y0] of veins) {
    const hex = [C.cCyan, C.cTeal, C.cViolet, C.cPink][Math.floor(rng() * 4)];
    for (let i = 0; i < 6; i++) {
      const a = rng() * Math.PI * 2,
        r = rng() * 1.5;
      B.crystal(x + Math.cos(a) * r, z + Math.sin(a) * r, 0.2 + rng() * 0.3, 1 + rng() * 2.6, hex, {
        y0,
        tiltX: (rng() - 0.5) * 0.8,
        tiltZ: (rng() - 0.5) * 0.8,
      });
    }
    nests.push(new THREE.Vector3(x, y0 + 1.2, z));
  }
  // cristales colgando del techo
  for (let i = 0; i < 14; i++) {
    const x = (rng() * 2 - 1) * (A - 6),
      z = (rng() * 2 - 1) * (A - 6);
    const h = 1.5 + rng() * 3;
    B.crystal(x, z, 0.3 + rng() * 0.3, h, rng() < 0.5 ? C.cCyan : C.cViolet, { y0: CEIL - h + 0.2, tiltX: Math.PI });
  }

  // ---------- Pasarela metálica sobre el agua (de T1 a T4 por el sur) ----------
  for (let x = -22; x <= 22; x += 4) B.box(x, 0, 24, 0.3, 1.8, 0.3, C.metal, { collide: false });
  B.box(0, 1.8, 24, 46, 0.25, 2.4, C.metal);

  const meshes = B.finish(scene, { glowEmissive: 0x1a3040, roughness: 0.8 });

  // ---------- Techo (sin sombra para que se filtre la luz) ----------
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x3a4250, roughness: 1, flatShading: true });
  const ceil = new THREE.Mesh(new THREE.BoxGeometry(2 * A + 6, 2, 2 * A + 6), ceilMat);
  ceil.position.y = CEIL + 1;
  ceil.matrixAutoUpdate = false;
  ceil.updateMatrix();
  scene.add(ceil);
  B.boxes.push(new THREE.Box3(new THREE.Vector3(-A - 3, CEIL, -A - 3), new THREE.Vector3(A + 3, CEIL + 2, A + 3)));

  // ---------- Lecho de roca y agua salada ----------
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: makeRockTexture(), color: 0x6a7480, roughness: 0.85 }),
  );
  floor.material.map.repeat.set(30, 30);
  floor.receiveShadow = true;
  floor.matrixAutoUpdate = false;
  scene.add(floor);
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x2f8a96, emissive: 0x0b3a44, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.78 });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(2 * A + 4, 2 * A + 4, 1, 1).rotateX(-Math.PI / 2), waterMat);
  water.position.y = 0.4;
  scene.add(water);
  // salmuera que queda en las pozas al vaciar
  const poolMeshes = pools.map(p => {
    const m = new THREE.Mesh(
      new THREE.CircleGeometry(4, 20).rotateX(-Math.PI / 2),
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
    mesh: meshes[0],
    floor,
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
    objects: [...meshes, floor, ceil, water, ...poolMeshes],
    playerStart: new THREE.Vector3(0, 2, 39),
    echoes: [new THREE.Vector3(-30, 6, -32), new THREE.Vector3(0, 8, -30), new THREE.Vector3(36, 5, 12)],
    sluice: new THREE.Vector3(32, 10, -38),
    exit: new THREE.Vector3(0, 16, -41),
    atmos: {
      sky: { top: [0.01, 0.02, 0.03], mid: [0.02, 0.04, 0.05], hor: [0.03, 0.06, 0.07], below: [0.02, 0.03, 0.04], sunCol: [0, 0, 0] },
      sunDir: [0.2, 1, 0.3],
      fog: 0x15323c,
      fogNear: 12,
      fogFar: 85,
      hemi: [0x8fd8e8, 0x506680, 1.4],
      sun: [0x8fe0ff, 0.9],
      exposure: 1.3,
      envIntensity: 0.35,
      grade: { bloom: 0.6, saturation: 1.12, vignette: 0.45, contrast: 1.06 },
      dust: { wind: [0.2, 0.25, 0.2], size: 0.05, color: 0x9ff0ff, opacity: 0.6, fraction: 0.5 },
    },
  };
}

function paintSimple(g, hex, rng) {
  g = g.toNonIndexed();
  g.deleteAttribute('uv');
  const c = new THREE.Color(hex),
    arr = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < arr.length; i += 9) {
    const k = 0.85 + rng() * 0.3;
    for (let j = 0; j < 9; j += 3) {
      arr[i + j] = c.r * k;
      arr[i + j + 1] = c.g * k;
      arr[i + j + 2] = c.b * k;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

function makeRockTexture() {
  const s = 256,
    c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d'),
    rng = mulberry32(31);
  g.fillStyle = '#5a606a';
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 900; i++) {
    const v = 70 + Math.floor(rng() * 60);
    g.fillStyle = `rgba(${v},${v + 6},${v + 14},0.5)`;
    const r = 2 + rng() * 10;
    g.beginPath();
    g.arc(rng() * s, rng() * s, r, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
