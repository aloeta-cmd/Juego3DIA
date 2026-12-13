// Nivel 4: "El Núcleo". Cámara circular de cristal vivo en lo más hondo de la
// salina. Anillo de pilares, cuatro sellos y la Soberana flotando en el centro.
import * as THREE from 'three';
import { createBuilder, mulberry32 } from '../../engine/builder.js';

const R = 32; // radio de la cámara
const CEIL = 26;

export function buildNucleo(scene) {
  const B = createBuilder(777);
  const { rng } = B;
  const C = { wall: 0x2a1a34, wallL: 0x48305a, crys: 0xff8fd8, crysB: 0x9f7fff, crysC: 0x7fe8ff, floor: 0x3a2a48, metal: 0x50485a };

  // muro circular (24 tramos) con vetas de cristal
  const N = 24;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const x = Math.cos(a) * (R + 1),
      z = Math.sin(a) * (R + 1);
    const len = (2 * Math.PI * (R + 1)) / N + 0.6;
    // tramos alineados aproximando con cajas (alternando orientación para cerrar huecos)
    const ax = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a));
    B.box(x, 0, z, ax ? 2 : len, CEIL, ax ? len : 2, i % 2 ? C.wall : C.wallL, { jitter: 0.1 });
    for (let k = 0; k < 3; k++) {
      const h = 2 + rng() * 5;
      B.crystal(x * 0.95 + (rng() - 0.5) * 3, z * 0.95 + (rng() - 0.5) * 3, 0.4 + rng() * 0.5, h, rng() < 0.5 ? C.crys : C.crysB, {
        y0: rng() * 10,
        tiltX: rng() - 0.5,
        tiltZ: rng() - 0.5,
      });
    }
  }
  // esquinas exteriores (cierran la caja de colisión fuera del círculo)
  for (const [x, z] of [
    [-R - 6, -R - 6],
    [R + 6, -R - 6],
    [-R - 6, R + 6],
    [R + 6, R + 6],
  ])
    B.box(x, 0, z, 14, CEIL, 14, C.wall, { collide: false });

  // estrado central y anillo de pilares de cobertura
  B.cyl(0, 0, 0, 6, 6.5, 0.5, C.wallL, { seg: 16, collide: false });
  const pillars = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * 15,
      z = Math.sin(a) * 15;
    B.cyl(x, 0, z, 1.1, 1.3, 4.5, C.wallL, { seg: 6, colliderScale: 0.9 });
    B.crystal(x, z, 0.5, 2.5, C.crysC, { y0: 4.3 });
    pillars.push(new THREE.Vector3(x, 0, z));
  }
  // repisa de huida (alto, en el muro norte) con escalera de cristal colgante
  B.box(0, 12, -R + 2, 8, 0.8, 5, C.metal);
  // cristales gigantes del techo
  for (let i = 0; i < 16; i++) {
    const a = rng() * Math.PI * 2,
      r = 6 + rng() * (R - 8),
      h = 3 + rng() * 6;
    B.crystal(Math.cos(a) * r, Math.sin(a) * r, 0.6 + rng() * 0.8, h, rng() < 0.5 ? C.crys : C.crysB, { y0: CEIL - h + 0.3, tiltX: Math.PI });
  }

  const meshes = B.finish(scene, { glowEmissive: 0x401838, roughness: 0.7 });
  // límites invisibles por fuera del círculo (cierran posibles rendijas entre tramos)
  for (const [x0, z0, x1, z1] of [
    [-R - 8, -R - 8, R + 8, -R - 4],
    [-R - 8, R + 4, R + 8, R + 8],
    [-R - 8, -R - 8, -R - 4, R + 8],
    [R + 4, -R - 8, R + 8, R + 8],
  ]) {
    B.boxes.push(new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, CEIL, z1)));
  }

  const ceil = new THREE.Mesh(
    new THREE.CylinderGeometry(R + 4, R + 4, 2, 24),
    new THREE.MeshStandardMaterial({ color: 0x2a1a34, roughness: 1, flatShading: true }),
  );
  ceil.position.y = CEIL + 1;
  scene.add(ceil);
  B.boxes.push(new THREE.Box3(new THREE.Vector3(-R - 5, CEIL, -R - 5), new THREE.Vector3(R + 5, CEIL + 2, R + 5)));

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(R + 4, 48).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: makeFloorTexture(), color: 0xb8a8c8, roughness: 0.4, metalness: 0.2, emissive: 0x200818 }),
  );
  floor.receiveShadow = true;
  scene.add(floor);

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
    mesh: meshes[0],
    floor,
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
    objects: [...meshes, ceil, floor],
    playerStart: new THREE.Vector3(0, 0, R - 4),
    atmos: {
      sky: { top: [0.02, 0.0, 0.03], mid: [0.04, 0.01, 0.05], hor: [0.06, 0.02, 0.07], below: [0.03, 0.01, 0.04], sunCol: [0, 0, 0] },
      sunDir: [0.1, 1, 0.2],
      fog: 0x1a0a22,
      fogNear: 14,
      fogFar: 80,
      hemi: [0xd8a0e8, 0x402850, 1.3],
      sun: [0xff9fe0, 0.7],
      exposure: 1.25,
      envIntensity: 0.4,
      grade: { bloom: 0.75, saturation: 1.15, vignette: 0.45, contrast: 1.08 },
      dust: { wind: [0.3, 0.4, 0.3], size: 0.06, color: 0xffb0e8, opacity: 0.6, fraction: 0.6 },
    },
  };
}

function makeFloorTexture() {
  const s = 512,
    c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d'),
    rng = mulberry32(5);
  g.fillStyle = '#3a2a48';
  g.fillRect(0, 0, s, s);
  // losas hexagonales con juntas luminosas
  g.strokeStyle = 'rgba(255,140,220,0.55)';
  g.lineWidth = 2;
  const r = 28;
  for (let y = -r; y < s + r; y += r * 1.5)
    for (let x = -r; x < s + r; x += r * Math.sqrt(3)) {
      const ox = ((Math.round(y / (r * 1.5)) % 2) * r * Math.sqrt(3)) / 2;
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 6 + (i / 6) * Math.PI * 2;
        g.lineTo(x + ox + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      g.closePath();
      g.fillStyle = `rgba(${60 + rng() * 30},${40 + rng() * 20},${80 + rng() * 30},0.6)`;
      g.fill();
      g.stroke();
    }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
