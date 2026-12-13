// Ayudas para construir niveles low-poly fusionados en una sola malla con
// colores por vértice, más su lista de cajas de colisión.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createBuilder(seed) {
  const rng = mulberry32(seed);
  const boxes = [];
  const geos = [];
  const glowGeos = [];
  const color = new THREE.Color();

  function paint(g, hex, jitter = 0.06) {
    if (g.index) {
      const ng = g.toNonIndexed();
      g.dispose();
      g = ng;
    }
    g.deleteAttribute('uv');
    const pos = g.attributes.position,
      nrm = g.attributes.normal;
    const col = new Float32Array(pos.count * 3);
    const base = new THREE.Color(hex);
    let k = 1;
    for (let i = 0; i < pos.count; i++) {
      if (i % 3 === 0 && (i === 0 || nrm.getX(i) !== nrm.getX(i - 1) || nrm.getY(i) !== nrm.getY(i - 1) || nrm.getZ(i) !== nrm.getZ(i - 1))) {
        k = 1 + (rng() - 0.5) * 2 * jitter;
      }
      const shade = nrm.getY(i) < -0.5 ? 0.6 : 1;
      color.copy(base).multiplyScalar(k * shade);
      col[i * 3] = color.r;
      col[i * 3 + 1] = color.g;
      col[i * 3 + 2] = color.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  }

  const b = {
    rng,
    boxes,
    geos,
    box(cx, y0, cz, w, h, d, hex, { collide = true, jitter, nav = true, glow = false } = {}) {
      const g = new THREE.BoxGeometry(w, h, d).translate(cx, y0 + h / 2, cz);
      (glow ? glowGeos : geos).push(paint(g, hex, jitter));
      if (collide) {
        const bb = new THREE.Box3(new THREE.Vector3(cx - w / 2, y0, cz - d / 2), new THREE.Vector3(cx + w / 2, y0 + h, cz + d / 2));
        if (!nav) bb.nav = false;
        boxes.push(bb);
      }
    },
    cyl(cx, y0, cz, rTop, rBot, h, hex, { seg = 8, collide = true, axis = 'y', jitter, colliderScale = 0.85, glow = false } = {}) {
      const g = new THREE.CylinderGeometry(rTop, rBot, h, seg, 1);
      if (axis === 'x') g.rotateZ(Math.PI / 2);
      if (axis === 'z') g.rotateX(Math.PI / 2);
      g.translate(cx, axis === 'y' ? y0 + h / 2 : y0, cz);
      (glow ? glowGeos : geos).push(paint(g, hex, jitter));
      if (collide) {
        g.computeBoundingBox();
        const bb = g.boundingBox.clone();
        if (axis === 'y') {
          // cilindro vertical: caja inscrita aproximada
          const r = Math.max(rTop, rBot) * colliderScale;
          bb.min.x = cx - r;
          bb.max.x = cx + r;
          bb.min.z = cz - r;
          bb.max.z = cz + r;
        }
        boxes.push(bb);
      }
    },
    crystal(cx, cz, r, h, hex, { tiltX = 0, tiltZ = 0, y0 = 0, glow = true, seg = 5 } = {}) {
      const g = new THREE.ConeGeometry(r, h, seg, 1);
      g.rotateY(rng() * Math.PI);
      g.rotateX(tiltX);
      g.rotateZ(tiltZ);
      g.translate(cx, y0 + h / 2 - 0.1, cz);
      (glow ? glowGeos : geos).push(paint(g, hex, 0.05));
    },
    cone(cx, cz, r, h, hex, seg = 6) {
      const g = new THREE.ConeGeometry(r, h, seg, 1);
      g.rotateY(rng() * Math.PI);
      g.translate(cx, h / 2 - 0.05, cz);
      geos.push(paint(g, hex, 0.04));
    },
    /** Fusiona y añade a la escena. Devuelve las mallas creadas. */
    finish(scene, { roughness = 0.9, metalness = 0.05, glowEmissive = 0x3a2a50 } = {}) {
      const out = [];
      const mesh = new THREE.Mesh(
        mergeGeometries(geos, false),
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, flatShading: true }),
      );
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      scene.add(mesh);
      out.push(mesh);
      if (glowGeos.length) {
        const gm = new THREE.Mesh(
          mergeGeometries(glowGeos, false),
          new THREE.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.15,
            metalness: 0.3,
            flatShading: true,
            emissive: glowEmissive,
            emissiveIntensity: 1,
          }),
        );
        gm.castShadow = true;
        gm.matrixAutoUpdate = false;
        scene.add(gm);
        out.push(gm);
      }
      geos.forEach(g => g.dispose());
      glowGeos.forEach(g => g.dispose());
      return out;
    },
  };
  return b;
}
