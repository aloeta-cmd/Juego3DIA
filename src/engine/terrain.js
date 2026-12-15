// Terreno orgánico (v1.7): costra de sal con polígonos y grietas, suelo ondulado,
// acantilados en el borde, horizonte por capas, salmuera y detalle disperso.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm, noise, grid } from './organic.js';
import { mulberry32 } from './rng.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;

// ---------- Textura: costra de sal ----------
/**
 * Costra poligonal repetible: celdas irregulares (hexágonos deformados) con un
 * reborde levantado y una grieta en medio, como en los salares. Devuelve color y relieve.
 */
export function crustTextures({ plate, rim, crack, cells = 9, size = 256, jitter = 0.95, seed = 3, normal = true, crackW = 0.03, rimW = 0.2, stains = null }) {
  const rng = mulberry32(seed);
  const rows = Math.max(2, Math.round((cells * 2) / Math.sqrt(3) / 2) * 2); // par: se repite sin costura
  const px = [],
    tone = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cells; i++) {
      px.push([(i + (j % 2) * 0.5 + 0.5 + (rng() - 0.5) * jitter) / cells, (j + 0.5 + (rng() - 0.5) * jitter) / rows]);
      tone.push(rng() - 0.5);
    }
  const A = new THREE.Color(plate),
    R = new THREE.Color(rim),
    K = new THREE.Color(crack),
    S = stains && new THREE.Color(stains),
    c = new THREE.Color();
  // los colores se escriben en sRGB
  for (const q of [A, R, K, S]) q?.convertLinearToSRGB();
  const height = new Float32Array(size * size);
  const data = new Uint8Array(size * size * 4);
  const grain = mulberry32(seed + 1);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = y / size;
      const cj = Math.floor(v * rows),
        ci = Math.floor(u * cells);
      let f1 = 9,
        f2 = 9,
        id = 0;
      for (let dj = -2; dj <= 2; dj++)
        for (let di = -2; di <= 2; di++) {
          const jj = (cj + dj + rows) % rows,
            ii = (ci + di + cells) % cells;
          const k = jj * cells + ii;
          let dx = Math.abs(px[k][0] - u),
            dy = Math.abs(px[k][1] - v);
          if (dx > 0.5) dx = 1 - dx;
          if (dy > 0.5) dy = 1 - dy;
          const d = Math.hypot(dx * cells, (dy * rows * Math.sqrt(3)) / 2);
          if (d < f1) {
            f2 = f1;
            f1 = d;
            id = k;
          } else if (d < f2) f2 = d;
        }
      const e = f2 - f1;
      const ridge = smoothstep(e, crackW, crackW * 2.2) * (1 - smoothstep(e, rimW * 0.5, rimW * 1.6));
      const cut = 1 - smoothstep(e, crackW * 0.4, crackW * 1.6);
      const g = grain() - 0.5;
      height[y * size + x] = ridge * 0.8 - cut * 0.5 + g * 0.16 + tone[id] * 0.1;
      c.copy(A).multiplyScalar(1 + tone[id] * 0.09 + g * 0.07);
      if (S) c.lerp(S, clamp(tone[id] * 1.2, 0, 0.5) * (1 - smoothstep(f1, 0.1, 0.6)));
      const worn = 0.35 + noise(u * 5, 7, v * 5) * 0.65; // unas juntas casi borradas y otras abiertas
      c.lerp(R, ridge * 0.7 * worn).lerp(K, cut * 0.9 * worn);
      const o = (y * size + x) * 4;
      data[o] = clamp(c.r * 255, 0, 255);
      data[o + 1] = clamp(c.g * 255, 0, 255);
      data[o + 2] = clamp(c.b * 255, 0, 255);
      data[o + 3] = 255;
    }
  const make = (d, srgb) => {
    const t = new THREE.DataTexture(d, size, size);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  const out = { map: make(data, true) };
  if (normal) {
    const nd = new Uint8Array(size * size * 4);
    const H = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const dx = (H(x - 1, y) - H(x + 1, y)) * 1.1,
          dy = (H(x, y - 1) - H(x, y + 1)) * 1.1;
        const l = 1 / Math.hypot(dx, dy, 1);
        const o = (y * size + x) * 4;
        nd[o] = (dx * l * 0.5 + 0.5) * 255;
        nd[o + 1] = (dy * l * 0.5 + 0.5) * 255;
        nd[o + 2] = (l * 0.5 + 0.5) * 255;
        nd[o + 3] = 255;
      }
    out.normalMap = make(nd, false);
  }
  return out;
}

// ---------- Contorno del mapa ----------
/** Cuadrado de medio lado `half` con esquinas de radio `r`; t de 0 a 1 → { x, z, nx, nz } (normal hacia fuera). */
export function roundedSquare(t, half, r) {
  const s = half - r,
    side = 2 * s,
    arc = (Math.PI / 2) * r,
    total = 4 * (side + arc);
  let d = (((t % 1) + 1) % 1) * total;
  const k = Math.floor(d / (side + arc));
  d -= k * (side + arc);
  let x, z, nx, nz;
  if (d < side) [x, z, nx, nz] = [half, -s + d, 1, 0];
  else {
    const a = (d - side) / r;
    nx = Math.cos(a);
    nz = Math.sin(a);
    x = s + nx * r;
    z = s + nz * r;
  }
  for (let i = 0; i < k; i++) [x, z, nx, nz] = [-z, x, -nz, nx];
  return { x, z, nx, nz };
}

/** Cajas que rellenan las esquinas redondeadas para que la colisión siga a la malla. */
export function cornerBoxes(half, r, h) {
  const out = [],
    s = half - r;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      for (const a of r > 10 ? [0.12, 0.28, 0.44, 0.6, 0.76, 0.92, 1.08, 1.24, 1.4] : [0.3, 0.62, 0.95, 1.27]) {
        const x = s + Math.cos(a) * r,
          z = s + Math.sin(a) * r;
        out.push(
          new THREE.Box3(
            new THREE.Vector3(Math.min(sx * x, sx * half), 0, Math.min(sz * z, sz * half)),
            new THREE.Vector3(Math.max(sx * x, sx * half), h, Math.max(sz * z, sz * half)),
          ),
        );
      }
  return out;
}

/** Gradas de anfiteatro: cinco bancos de roca. */
const TIERS = [
  [-0.1, -0.02],
  [0.05, 0.16],
  [1.5, 0.18],
  [1.65, 0.36],
  [3.2, 0.38],
  [3.35, 0.56],
  [5, 0.58],
  [5.15, 0.77],
  [6.9, 0.79],
  [7.05, 0.98],
  [9.5, 1],
];

/** Acantilado erosionado con repisas. `open`: huecos [{ x, z, r }] donde la pared se retira (portones). */
export function cliffs({ half = 50, r = 8, height = [5.6, 9.5], cols = 150, seed = 1, open = [], tiers = false } = {}) {
  // [retirada, altura relativa] de cada estrato, de abajo arriba
  const prof = tiers
    ? TIERS
    : [
        [-0.1, -0.02],
        [0.1, 0.13],
        [0.45, 0.16],
        [0.35, 0.34],
        [1.0, 0.37],
        [0.85, 0.6],
        [1.6, 0.64],
        [1.7, 0.9],
        [2.6, 1],
        [5.5, 1.03],
      ];
  return grid(cols, prof.length - 1, (i, j) => {
    const u = (i % cols) / cols;
    const p = roundedSquare(u, half, r);
    const ang = u * Math.PI * 2,
      cx = Math.cos(ang) * 9,
      cz = Math.sin(ang) * 9;
    const H = lerp(height[0], height[1], tiers ? 0.45 : noise(cx * 0.8 + seed, 1, cz * 0.8));
    const [d, y] = prof[j];
    const gully = Math.max(0, fbm(cx * 2.6, j * 0.25 + seed, cz * 2.6)) * (tiers ? 0.35 : 1.7) * Math.min(1, j / 3);
    // gradas: tramos derrumbados y pasillos que las cortan
    const ruin = tiers && j > 1 ? Math.max(0, noise(cx * 1.4 + 20, 3, cz * 1.4) - 0.6) * 1.2 + (Math.floor(i / 2) % 9 === 0 ? 0.22 : 0) : 0;
    let off = d + gully + (j ? fbm(cx * 5, j * 1.7, cz * 5) * 0.28 : 0);
    for (const o of open) off += 5 * (1 - smoothstep(Math.hypot(p.x - o.x, p.z - o.z), o.r, o.r + 1.6));
    return [p.x + p.nx * off, H * y * (1 - ruin) + (j > 1 ? fbm(cx * 4, j, cz * 4 + seed) * (tiers ? 0.1 : 0.3) : 0), p.z + p.nz * off];
  });
}

/** Dunas que siguen por detrás del acantilado. Comparten malla y material con el suelo. */
export function outerDunes({ half = 50, r = 8, seed = 1, uvScale = 1 / 11, top = 6, cols = 72 } = {}) {
  const ds = [2.4, 9, 20, 36, 62, 100];
  return grid(
    cols,
    ds.length - 1,
    (i, j) => {
      const p = roundedSquare((i % cols) / cols, half, r + ds[j] * 0.8);
      const x = p.x + p.nx * ds[j],
        z = p.z + p.nz * ds[j];
      const y = j === 0 ? top - 1.4 : top * 0.75 + fbm(x * 0.035 + seed, 2, z * 0.035) * (3 + j * 1.2);
      return [x, y, z];
    },
    { uv: p => [p[0] * uvScale, p[2] * uvScale] },
  );
}

// ---------- Suelo ----------
/**
 * Suelo ondulado. El hundimiento es pequeño (0 a −0,14 m) para que los pies, el
 * botín y las marcas de bala sigan apoyados en y = 0; la luz exagera el relieve.
 * flats: círculos [x, z, radio] sin hundimiento (charcos, piscinas).
 */
export function groundSurface({
  half = 56,
  seg = 60,
  seed = 1,
  uvScale = 1 / 11,
  flats = [],
  amp = 0.14,
  relief = 5,
  tints = [0xffffff, 0xffffff],
  wrap = null,
} = {}) {
  const h = (x, z) => {
    let k = 1;
    for (const f of flats) k = Math.min(k, smoothstep(Math.hypot(x - f[0], z - f[1]), f[2], f[2] + 2.5));
    return -amp * k * (noise(x * 0.16 + seed, 0, z * 0.16) * 0.7 + noise(x * 0.45, seed, z * 0.45) * 0.3);
  };
  const at = (i, j) => {
    let x = (i / seg - 0.5) * 2 * half,
      z = (j / seg - 0.5) * 2 * half;
    if (wrap === 'circle') {
      // cuadrícula → disco
      const a = x / half,
        b = z / half;
      [x, z] = [x * Math.sqrt(1 - (b * b) / 2), z * Math.sqrt(1 - (a * a) / 2)];
    }
    return [x, h(x, z), z];
  };
  const g = grid(seg, seg, at, { flip: true, uv: p => [p[0] * uvScale, p[2] * uvScale] });
  // normales del mismo relieve, exagerado; y manchas amplias de color
  const p = g.attributes.position,
    n = g.attributes.normal,
    col = new Float32Array(p.count * 3);
  const v = new THREE.Vector3(),
    A = new THREE.Color(tints[0]),
    B = new THREE.Color(tints[1]),
    c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      e = 0.6;
    v.set(((h(x - e, z) - h(x + e, z)) / (2 * e)) * relief, 1, ((h(x, z - e) - h(x, z + e)) / (2 * e)) * relief).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    c.copy(A).lerp(B, smoothstep(noise(x * 0.07 + 40, seed, z * 0.07), 0.3, 0.75));
    c.multiplyScalar(0.94 + noise(x * 0.4, 5, z * 0.4) * 0.1);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** Cuña de sal acumulada alrededor de una huella rectangular: suaviza el encuentro con el suelo. */
export function drift(x0, z0, x1, z1, { high = 0.28, wide = 0.9, seed = 0, uvScale = 1 / 11, step = 1.3 } = {}) {
  const w = x1 - x0,
    d = z1 - z0,
    per = 2 * (w + d);
  const n = Math.max(8, Math.round(per / step));
  const edge = t => {
    let s = (t % 1) * per;
    if (s < w) return [x0 + s, z0, 0, -1];
    s -= w;
    if (s < d) return [x1, z0 + s, 1, 0];
    s -= d;
    if (s < w) return [x1 - s, z1, 0, 1];
    return [x0, z1 - (s - w), -1, 0];
  };
  const cx = (x0 + x1) / 2,
    cz = (z0 + z1) / 2;
  return grid(
    n,
    2,
    (i, j) => {
      const [x, z] = edge((i % n) / n);
      const l = Math.hypot(x - cx, z - cz) || 1,
        nx = (x - cx) / l,
        nz = (z - cz) / l;
      const k = 0.25 + noise(x * 0.7 + seed, 1, z * 0.7) * 0.95;
      const o = [-0.12, wide * 0.35 * k, wide * k][j];
      return [x + nx * o, [high * k, high * 0.38 * k, -0.15][j], z + nz * o];
    },
    { uv: p => [p[0] * uvScale, p[2] * uvScale] },
  );
}

/** Mancha de salmuera de contorno irregular: oscura en el centro, orilla clara de sal. */
export function puddle(x, z, r, y = 0.014, seed = 0, n = 18) {
  const RINGS = [
    [0.5, 0.55],
    [0.86, 0.95],
    [1, 1.7],
  ]; // prettier-ignore — [radio, claridad]
  const pos = [x, y, z],
    col = [0.45, 0.45, 0.45],
    idx = [];
  RINGS.forEach(([q, k], j) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = q * r * (0.72 + noise(Math.cos(a) * 1.3 + seed + 5, x, Math.sin(a) * 1.3 + 5) * 0.56);
      pos.push(x + Math.cos(a) * rr * 1.25, y, z + Math.sin(a) * rr);
      col.push(k, k, k);
      const p = 1 + j * n + i,
        m = 1 + j * n + ((i + 1) % n);
      if (!j) idx.push(0, m, p);
      else idx.push(p - n, m, p, p - n, m - n, m);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.flatMap((_, i) => (i % 3 ? [] : [pos[i] / 3, pos[i + 2] / 3])), 2)); // prettier-ignore
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Capa de costra ondulada sobre una superficie plana a la altura y (terrazas): suaviza y da textura. */
export function capSurface(x0, x1, z0, z1, y, { seed = 0, uvScale = 1 / 11, step = 1.6, tints = [0xffffff, 0xffffff], relief = 6, light = 1 } = {}) {
  const cols = Math.max(3, Math.round((x1 - x0) / step)),
    rows = Math.max(3, Math.round((z1 - z0) / step));
  const h = (x, z) => fbm(x * 0.3 + seed, 1, z * 0.3) * 0.5 + fbm(x * 0.75, seed, z * 0.75) * 0.25;
  const g = grid(cols, rows, (i, j) => {
    const x = x0 + ((x1 - x0) * i) / cols,
      z = z0 + ((z1 - z0) * j) / rows;
    const edge = i === 0 || j === 0 || i === cols || j === rows;
    return [x, edge ? y - 0.01 : y + 0.03 + h(x, z) * 0.025, z];
  }, { flip: true, uv: p => [p[0] * uvScale, p[2] * uvScale] }); // prettier-ignore
  const p = g.attributes.position,
    n = g.attributes.normal,
    col = new Float32Array(p.count * 3);
  const A = new THREE.Color(tints[0]),
    B = new THREE.Color(tints[1]),
    c = new THREE.Color(),
    v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      e = 0.5;
    v.set((h(x - e, z) - h(x + e, z)) * 0.06 * relief, 1, (h(x, z - e) - h(x, z + e)) * 0.06 * relief).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    c.copy(A).lerp(B, smoothstep(noise(x * 0.16 + 7, seed, z * 0.16), 0.25, 0.75));
    c.multiplyScalar((0.8 + noise(x * 0.6, 5, z * 0.6) * 0.35) * light);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** Mapa de normales de ondas, repetible: suma de senos con periodos enteros. */
export function rippleNormals(size = 128) {
  const W = [[3, 1, 1], [-2, 4, 0.8], [5, -3, 0.5], [1, -6, 0.45], [-7, -4, 0.3], [9, 5, 0.2]]; // prettier-ignore
  const d = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let dx = 0,
        dy = 0;
      W.forEach(([a, b, k], i) => {
        const s = Math.cos(((a * x + b * y) / size) * Math.PI * 2 + i * 1.7) * k;
        dx += (s * a) / Math.hypot(a, b);
        dy += (s * b) / Math.hypot(a, b);
      });
      const l = 1 / Math.hypot(dx * 0.3, dy * 0.3, 1),
        o = (y * size + x) * 4;
      d[o] = (dx * 0.3 * l * 0.5 + 0.5) * 255;
      d[o + 1] = (dy * 0.3 * l * 0.5 + 0.5) * 255;
      d[o + 2] = (l * 0.5 + 0.5) * 255;
      d[o + 3] = 255;
    }
  const t = new THREE.DataTexture(d, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// ---------- Horizonte ----------
/** Tres capas de mesetas en silueta: son mallas lejanas reales, así que tienen paralaje al moverse. */
export function horizon(sky, { seed = 1, dark = 0.5, fog = null } = {}) {
  const hor = fog ? new THREE.Color(fog) : new THREE.Color().setRGB(...sky.hor),
    mid = new THREE.Color().setRGB(...sky.mid).multiplyScalar(dark);
  const cols = 140,
    list = [];
  [
    [330, 34, 0.22],
    [230, 24, 0.42],
    [150, 15, 0.62],
  ].forEach(([rad, high, k], layer) => {
    const g = grid(
      cols,
      2,
      (i, j) => {
        const a = ((i % cols) / cols) * Math.PI * 2;
        const x = Math.cos(a),
          z = Math.sin(a);
        const n = noise(x * 2.6 + seed + layer * 7, layer, z * 2.6) + noise(x * 9, seed, z * 9 + layer) * 0.2;
        // meseta: ladera empinada y cima plana
        const m = smoothstep(n, 0.52, 0.64) * 0.6 + smoothstep(n, 0.72, 0.8) * 0.4;
        return [x * rad, [-12, 0, high * (0.16 + m * 0.84)][j], z * rad];
      },
      { flip: true },
    );
    const p = g.attributes.position,
      col = new Float32Array(p.count * 3),
      c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      c.copy(hor).lerp(mid, k * smoothstep(p.getY(i), -high * 0.15, high * 0.9)); // la base se pierde en la bruma
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    list.push(g);
  });
  const mesh = new THREE.Mesh(
    mergeGeometries(list, false),
    new THREE.ShaderMaterial({
      depthWrite: false,
      vertexColors: true,
      side: THREE.DoubleSide,
      // z = w: siempre detrás de todo y nunca la recorta el plano lejano
      vertexShader:
        'varying vec3 vC; void main(){ vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w; }',
      fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.);\n#include <colorspace_fragment>\n}',
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = -0.5;
  return mesh;
}

// ---------- Detalle disperso ----------
const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3();

/**
 * Nivel de detalle por distancia. Reúne tres cosas que se actualizan al moverse:
 * instancias cercanas (piedras, hierba), rocas con malla de cerca y de lejos, y
 * mallas de detalle fino (barandillas, flejes) que se ocultan a partir de `cut`.
 */
export class Scatter {
  constructor(range, cut = 60) {
    this.range = range;
    this.cut = cut;
    this.group = new THREE.Group();
    this.kinds = [];
    this.fine = [];
    this.last = new THREE.Vector3(1e9, 0, 0);
  }

  /**
   * items: [{ x, y, z, s, sy, ry, tilt, color }] o [{ x, z, m, rgb }] con la matriz ya hecha.
   * min/max: distancias entre las que se dibuja; con `fade` se encoge antes de desaparecer.
   */
  add(geometry, material, items, { min = 0, max = this.range, fade = true } = {}) {
    if (!items.length) return null;
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    const c = new THREE.Color();
    for (const it of items) it.rgb ??= c.set(it.color).toArray();
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(items.length * 3), 3);
    this.kinds.push({ mesh, items, min, max, fade });
    this.group.add(mesh);
    return mesh;
  }

  /** Malla de detalle fino: solo visible cerca. */
  addFine(mesh) {
    mesh.geometry.computeBoundingBox();
    this.fine.push({ mesh, box: mesh.geometry.boundingBox });
    this.group.add(mesh);
  }

  /** Sector que deja de proyectar sombra cuando queda lejos. */
  addCaster(mesh) {
    mesh.geometry.computeBoundingBox();
    (this.casters ??= []).push({ mesh, box: mesh.geometry.boundingBox });
  }

  update(cam) {
    if (cam.distanceToSquared(this.last) < 2.25) return;
    this.last.copy(cam);
    for (const { mesh, box } of this.fine) mesh.visible = box.distanceToPoint(cam) < this.cut;
    if (this.shadows !== false) for (const { mesh, box } of this.casters ?? []) mesh.castShadow = box.distanceToPoint(cam) < this.cut * 0.2;
    for (const { mesh, items, min, max, fade } of this.kinds) {
      let n = 0;
      for (const it of items) {
        const d = Math.hypot(it.x - cam.x, it.z - cam.z);
        if (d >= max || d < min) continue;
        if (it.m) mesh.setMatrixAt(n, it.m);
        else {
          const k = it.s * (fade ? Math.min(1, (max - d) / (max * 0.2)) : 1);
          _q.setFromEuler(_e.set(it.tilt || 0, it.ry, 0));
          _m.compose(_p.set(it.x, it.y, it.z), _q, _s.set(k, k * (it.sy || 1), k));
          mesh.setMatrixAt(n, _m);
        }
        mesh.instanceColor.setXYZ(n, it.rgb[0], it.rgb[1], it.rgb[2]);
        n++;
      }
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
  }
}

/** Mata de hierba seca: hojas curvas de dos tramos. */
export function grassTuft(rng) {
  const pos = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rng(),
      c = Math.cos(a),
      s = Math.sin(a);
    const h = 0.3 + rng() * 0.4,
      o = 0.1 + rng() * 0.22,
      w = 0.018;
    const L = [c * 0.03 - s * w, 0, s * 0.03 + c * w],
      R = [c * 0.03 + s * w, 0, s * 0.03 - c * w],
      M = [c * (0.03 + o * 0.4), h * 0.65, s * (0.03 + o * 0.4)],
      M2 = [M[0] + s * w, M[1], M[2] - c * w],
      T = [c * (0.03 + o), h, s * (0.03 + o)];
    pos.push(...L, ...R, ...M, ...R, ...M2, ...M, ...M, ...M2, ...T);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  // normales hacia arriba: se iluminan como el suelo del que brotan
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length / 3).fill([0, 1, 0]).flat(), 3));
  return g;
}
