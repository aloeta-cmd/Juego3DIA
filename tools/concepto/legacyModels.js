// Modelos de enemigos de la v1.5 (solo para la hoja de concepto «antes/después»; no se usan en el juego).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
function colored(geo, hex, jitter = 0.08) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  const c = new THREE.Color(hex);
  for (let i = 0; i < n; i += 3) {
    const k = 1 + (Math.random() - 0.5) * 2 * jitter;
    for (let j = 0; j < 3 && i + j < n; j++) {
      arr[(i + j) * 3] = c.r * k;
      arr[(i + j) * 3 + 1] = c.g * k;
      arr[(i + j) * 3 + 2] = c.b * k;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}
const T = (g, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) => {
  g.scale(sx, sy, sz);
  g.rotateX(rx);
  g.rotateY(ry);
  g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
};

export const MODELS = {};
export function buildModels() {
  if (MODELS.esquirla) return;
  // Esquirla: cuerpo de octaedro con patas de púa
  {
    const parts = [colored(T(new THREE.OctahedronGeometry(0.42, 0), { y: 0.78, sy: 1.25, sz: 1.3 }), 0xd5eef4)];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      parts.push(
        colored(
          T(new THREE.ConeGeometry(0.09, 0.85, 4), { rx: Math.PI, rz: Math.cos(a) * 0.6, x: Math.cos(a) * 0.38, z: Math.sin(a) * 0.38, y: 0.38 }),
          0x9fc3cf,
        ),
      );
    }
    parts.push(colored(T(new THREE.ConeGeometry(0.12, 0.6, 4), { y: 1.25, z: 0.15, rx: -0.4 }), 0xeefaff));
    parts.push(colored(T(new THREE.ConeGeometry(0.08, 0.45, 4), { y: 1.1, z: 0.38, x: 0.18, rx: -0.9, rz: -0.3 }), 0xeefaff));
    parts.push(colored(T(new THREE.ConeGeometry(0.08, 0.45, 4), { y: 1.1, z: 0.38, x: -0.18, rx: -0.9, rz: 0.3 }), 0xeefaff));
    MODELS.esquirla = { body: mergeGeometries(parts), core: new THREE.IcosahedronGeometry(0.16, 0) };
  }
  // Prisma: cristal bipiramidal con anillo
  {
    const parts = [
      colored(T(new THREE.CylinderGeometry(0.45, 0.45, 0.6, 3), { y: 0.75 }), 0xc6dcf2),
      colored(T(new THREE.ConeGeometry(0.45, 0.5, 3), { y: 1.3 }), 0xe6f2ff),
      colored(T(new THREE.ConeGeometry(0.45, 0.6, 3), { y: 0.15, rx: Math.PI }), 0xa9c0db),
      colored(T(new THREE.TorusGeometry(0.75, 0.05, 4, 10), { y: 0.75, rx: Math.PI / 2 }), 0xffd0a8, 0.02),
    ];
    MODELS.prisma = { body: mergeGeometries(parts), core: new THREE.IcosahedronGeometry(0.22, 0) };
  }
  // Monolito: losa con cristales en los hombros
  {
    const parts = [
      colored(T(new THREE.CylinderGeometry(0.62, 0.8, 2.2, 4), { y: 1.3, ry: Math.PI / 4, sz: 0.62 }), 0xb9c7d6),
      colored(T(new THREE.BoxGeometry(0.35, 1.3, 0.35), { x: -0.85, y: 1.2, rz: 0.12 }), 0x96a6b8),
      colored(T(new THREE.BoxGeometry(0.35, 1.3, 0.35), { x: 0.85, y: 1.2, rz: -0.12 }), 0x96a6b8),
      colored(T(new THREE.BoxGeometry(0.4, 0.5, 0.45), { x: -0.35, y: 0.25 }), 0x8395a8),
      colored(T(new THREE.BoxGeometry(0.4, 0.5, 0.45), { x: 0.35, y: 0.25 }), 0x8395a8),
    ];
    for (const [x, rz] of [
      [-0.55, 0.5],
      [-0.35, 0.15],
      [0.45, -0.35],
      [0.65, -0.6],
      [0.1, 0],
    ]) {
      parts.push(colored(T(new THREE.ConeGeometry(0.16, 0.9, 4), { x, y: 2.6, rz, z: 0.05 }), 0xe6f4ff));
    }
    MODELS.monolito = { body: mergeGeometries(parts), core: new THREE.OctahedronGeometry(0.28, 0) };
  }
  // Espejismo: láminas de cristal cruzadas que flotan
  {
    const parts = [
      colored(T(new THREE.OctahedronGeometry(0.5, 0), { y: 1.3, sx: 0.12, sy: 1.6 }), 0xe8e0ff),
      colored(T(new THREE.OctahedronGeometry(0.5, 0), { y: 1.3, sz: 0.12, sy: 1.6, ry: 0.3 }), 0xd8f0ff),
      colored(T(new THREE.OctahedronGeometry(0.3, 0), { y: 0.55, sy: 1.4, sx: 0.5 }), 0xf0d8ff),
    ];
    MODELS.espejismo = { body: mergeGeometries(parts), core: new THREE.OctahedronGeometry(0.2, 0) };
  }
}
