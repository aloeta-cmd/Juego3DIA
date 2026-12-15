// Formas orgánicas del escenario (v1.7): ruido y geometrías de torno, losas
// gastadas, masas de roca, prismas de cristal, chapa ondulada y tubos.
// Solo geometría: la colocación y la colisión están en builder.js.
import * as THREE from 'three';

// ---------- Ruido de valor (determinista, sin tablas) ----------
const hash3 = (x, y, z) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1640531527);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const fade = t => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;

/** Ruido suave en 3D, de 0 a 1. */
export function noise(x, y = 0, z = 0) {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    zi = Math.floor(z);
  const u = fade(x - xi),
    v = fade(y - yi),
    w = fade(z - zi);
  const plane = k => mix(mix(hash3(xi, yi, k), hash3(xi + 1, yi, k), u), mix(hash3(xi, yi + 1, k), hash3(xi + 1, yi + 1, k), u), v);
  return mix(plane(zi), plane(zi + 1), w);
}
/** Dos octavas, centrado en 0 (de -1 a 1 aprox.). */
export const fbm = (x, y = 0, z = 0) => (noise(x, y, z) * 0.67 + noise(x * 2.3 + 9, y * 2.3, z * 2.3) * 0.33) * 2 - 1;

const clamp = THREE.MathUtils.clamp;
const _v = new THREE.Vector3();

/** Recorre y modifica los vértices. Vértices en el mismo sitio reciben lo mismo: no se abren grietas. */
export function warp(g, fn) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    _v.fromBufferAttribute(p, i);
    fn(_v);
    p.setXYZ(i, _v.x, _v.y, _v.z);
  }
  return g;
}

/**
 * Bloque de bordes redondeados y gastados, apoyado en y = 0 y centrado en x, z.
 *  bevel: radio del borde · cell: tamaño de las subdivisiones
 *  rough: relieve de los costados · flare: cuánto se ensancha la base (talud)
 *  strata: profundidad de los estratos horizontales · seed: variación
 * La cara superior se mantiene a la altura `h` para poder caminar sobre ella.
 */
export function block(w, h, d, { bevel = 0.1, cell = 2.4, rough = 0.03, flare = 0, strata = 0, seed = 0 } = {}) {
  const b = Math.min(bevel, w * 0.35, h * 0.45, d * 0.35);
  const n = s => clamp(Math.round((s - 2 * b) / cell), 1, 24) + 2;
  const nx = n(w),
    ny = n(h),
    nz = n(d);
  const g = new THREE.BoxGeometry(w, h, d, nx, ny, nz);
  // sin la cara de abajo: nunca se ve
  const under = g.groups[3];
  const idx = Array.from(g.index.array);
  idx.splice(under.start, under.count);
  g.setIndex(idx);
  g.clearGroups();
  // el primer y el último tramo de cada eje pasan a medir lo que el bisel
  const line = (v, s, k) => {
    const i = Math.round((v / s + 0.5) * k);
    return i === 0 ? -s / 2 : i === k ? s / 2 : -s / 2 + b + ((i - 1) / (k - 2)) * (s - 2 * b);
  };
  return warp(g, p => {
    p.set(line(p.x, w, nx), line(p.y, h, ny), line(p.z, d, nz));
    const qx = clamp(p.x, -w / 2 + b, w / 2 - b),
      qy = clamp(p.y, -h, h / 2 - b), // la base no se redondea
      qz = clamp(p.z, -d / 2 + b, d / 2 - b);
    const dx = p.x - qx,
      dy = p.y - qy,
      dz = p.z - qz;
    const l = Math.hypot(dx, dy, dz);
    if (l > 1e-6) p.set(qx + (dx / l) * b, qy + (dy / l) * b, qz + (dz / l) * b);
    const y = p.y + h / 2,
      up = clamp(1 - y / h, 0, 1);
    const side = Math.min(1, Math.hypot(dx, dz) / b); // 1 en los costados, 0 en la tapa
    if (side > 0) {
      const m = Math.hypot(dx, dz);
      const r = fbm(p.x * 0.55 + seed, y * 0.7, p.z * 0.55 - seed) * rough;
      const s = strata ? (Math.abs(((y * 0.9 + fbm(p.x * 0.2, seed, p.z * 0.2) * 0.5) % 1) - 0.5) - 0.3) * strata : 0;
      const out = (r + s) * Math.min(1, (h - y) / (b + 0.01)) + flare * up * up;
      p.x += (dx / m) * out;
      p.z += (dz / m) * out;
    } else p.y -= (fbm(p.x * 0.8 + seed, 3, p.z * 0.8) * 0.5 + 0.5) * Math.min(0.06, rough * 0.4);
  }).translate(0, h / 2, 0);
}

/** Roca erosionada de tamaño unidad (cabe en [-0.5, 0.5] en x, z y [0, 1] en y): icosfera cuadrada a medias con estratos. */
export function boulder(seed, detail = 2) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('uv');
  const P = 3,
    L = 4.5; // estratos por unidad de altura
  return warp(g, p => {
    p.normalize();
    const k = 1 / Math.pow(Math.abs(p.x) ** P + Math.abs(p.y) ** P + Math.abs(p.z) ** P, 1 / P);
    // lóbulos grandes y mellas: rompe la regularidad de la icosfera
    const n = fbm(p.x * 1.3 + seed * 5.1, p.y * 0.9, p.z * 1.3 + seed),
      m = fbm(p.x * 3.7 - seed, p.y * 3.1, p.z * 3.7);
    p.multiplyScalar(k * (0.98 + n * 0.3 + m * 0.12));
    // los vértices se agrupan en repisas horizontales, comidas por el viento
    const y = p.y * 0.52 + 0.48,
      q = y * L + seed * 0.31 + n * 0.5;
    const ledge = Math.round(q);
    const s = 1 + ((ledge % 2 ? 0.5 : -0.5) + (hash3(ledge, seed, 5) - 0.5) * 0.6) * 0.16;
    const yy = mix(y, (ledge - seed * 0.31 - n * 0.5) / L, 0.5);
    p.set(clamp(p.x * s, -1.1, 1.1) * 0.52, clamp(yy, -0.04, 1.04), clamp(p.z * s, -1.1, 1.1) * 0.52);
  });
}

/** Prisma de cristal irregular con la punta descentrada. Base en y = 0. */
export function prism(r, h, rng, seg = 6) {
  const pts = [];
  const tip = [(rng() - 0.5) * r, h, (rng() - 0.5) * r];
  const a0 = rng() * 7;
  const ring = (y, k, slope) =>
    Array.from({ length: seg }, (_, i) => {
      const a = a0 + ((i + (hash3(i, seg, 3) - 0.5) * 0.5) / seg) * Math.PI * 2;
      return [Math.cos(a) * r * k, y + Math.cos(a) * r * slope, Math.sin(a) * r * k];
    });
  const rings = [ring(0, 0.8, 0), ring(h * (0.62 + rng() * 0.16), 1, 0.45 * (rng() - 0.3))];
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg;
    const [a, b, c, d] = [rings[0][i], rings[0][j], rings[1][j], rings[1][i]];
    pts.push(...a, ...d, ...b, ...b, ...d, ...c, ...d, ...tip, ...c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.computeVertexNormals();
  return g;
}

/** Superficie de revolución algo irregular; perfil [[radio, y], …] de abajo arriba. */
export function lathe(profile, seg = 12, wobble = 0, seed = 0) {
  const g = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y)),
    seg,
  );
  if (wobble)
    warp(g, p => {
      const k = 1 + fbm(p.x * 0.8 + seed, p.y * 0.5, p.z * 0.8) * wobble;
      p.x *= k;
      p.z *= k;
    });
  return g;
}

/** Tubo recto entre dos puntos. */
export function tube(a, b, r, r2 = r, seg = 7) {
  const A = new THREE.Vector3(...a),
    D = new THREE.Vector3(...b).sub(A);
  const g = new THREE.CylinderGeometry(r2, r, D.length(), seg, 1);
  g.translate(0, D.length() / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize()));
  return g.translate(A.x, A.y, A.z);
}

/** Tubo curvo que pasa por los puntos dados. */
export const bentTube = (pts, r, seg = 8, radial = 6) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, radial, false);

/** Malla de filas × columnas a partir de una función (i, j) → [x, y, z]. */
export function grid(cols, rows, fn, { flip = false, uv = null } = {}) {
  const pos = [],
    uvs = [],
    idx = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const p = fn(i, j);
      pos.push(...p);
      uvs.push(...(uv ? uv(p) : [i, j]));
      if (i < cols && j < rows) {
        const a = j * (cols + 1) + i,
          b = a + 1,
          c = a + cols + 1,
          d = c + 1;
        if (flip) idx.push(a, c, b, b, c, d);
        else idx.push(a, b, c, b, d, c);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Chapa ondulada vertical entre (x0, z0) y (x1, z1). `both`: con cara interior.
 * El perfil es trapezoidal, como el de las naves industriales, y el borde inferior está comido por la sal.
 */
export function sheet(x0, z0, x1, z1, y0, h, { pitch = 0.8, depth = 0.07, both = true, thick = 0.12, rows = 1, dent = 0.09 } = {}) {
  const L = Math.hypot(x1 - x0, z1 - z0),
    ux = (x1 - x0) / L,
    uz = (z1 - z0) / L;
  const n = Math.max(1, Math.round(L / pitch));
  const prof = [
    [0, 0],
    [0.35, 0],
    [0.5, 1],
    [0.85, 1],
  ];
  const at = i => (i >= n * 4 ? [L, 0] : [((Math.floor(i / 4) + prof[i % 4][0]) / n) * L, prof[i % 4][1] * depth]);
  const face = side =>
    grid(
      n * 4,
      rows,
      (i, j) => {
        const [s, o] = at(i);
        const x = x0 + ux * s,
          z = z0 + uz * s,
          y = y0 + (j / rows) * h;
        const free = Math.min(1, s, L - s); // los montantes no se abollan
        const k = side * thick + o - depth / 2 + fbm(x * 0.45, y * 0.5, z * 0.45) * dent * free;
        return [x - uz * k, y, z + ux * k];
      },
      { flip: side < 0 },
    );
  return both ? [face(1), face(-1)] : [face(1)];
}

/**
 * Casco de planta rectangular con esquinas redondeadas. Perfil [[entrante, y], …] de
 * abajo arriba (positivo = hacia dentro). `rib` ondula el contorno: nervaduras verticales.
 */
export function shell(w, d, profile, { r = 0.5, arc = 4, pitch = 0.6, rib = 0, crown = 0.06 } = {}) {
  const ring = []; // [x, z, nx, nz, onda]
  const side = (x0, z0, x1, z1, nx, nz) => {
    const L = Math.hypot(x1 - x0, z1 - z0),
      n = rib ? Math.max(2, Math.round(L / pitch) * 2) : 1;
    for (let i = 0; i < n; i++) {
      const t = rib ? (Math.floor(i / 2) + (i % 2 ? 0.42 : 0)) / (n / 2) : 0;
      ring.push([x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, nx, nz, i % 2 ? rib : 0]);
    }
  };
  const X = w / 2 - r,
    Z = d / 2 - r;
  const corner = (cx, cz, a0) => {
    for (let i = 0; i < arc; i++) {
      const a = a0 + (i / arc) * (Math.PI / 2);
      ring.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r, Math.cos(a), Math.sin(a), 0]);
    }
  };
  side(w / 2, -Z, w / 2, Z, 1, 0);
  corner(X, Z, 0);
  side(X, d / 2, -X, d / 2, 0, 1);
  corner(-X, Z, Math.PI / 2);
  side(-w / 2, Z, -w / 2, -Z, -1, 0);
  corner(-X, -Z, Math.PI);
  side(-X, -d / 2, X, -d / 2, 0, -1);
  corner(X, -Z, Math.PI * 1.5);
  const n = ring.length,
    last = profile[profile.length - 1];
  const rows = [...profile, [null, last[1] + crown]];
  return grid(
    n,
    rows.length - 1,
    (i, j) => {
      const [x, z, nx, nz, o] = ring[i % n];
      const [off, y] = rows[j];
      if (off === null) return [0, y, 0]; // tapa en abanico
      const k = off + (j > 0 && j < profile.length - 1 ? o : 0);
      return [x - nx * k, y, z - nz * k];
    },
    { flip: true },
  );
}

/** Cuerno: tubo curvo que se afina de r0 a r1. */
export function horn(pts, r0, r1, seg = 12, radial = 7) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, seg, 1, radial, false);
  const p = g.attributes.position;
  for (let i = 0; i <= seg; i++) {
    const o = curve.getPointAt(i / seg),
      r = mix(r0, r1, (i / seg) ** 1.3) * (i % 2 ? 1.06 : 0.97);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      _v.fromBufferAttribute(p, k).sub(o).multiplyScalar(r).add(o);
      p.setXYZ(k, _v.x, _v.y, _v.z);
    }
  }
  return g;
}

/** Columna retorcida de cristal erosionado. */
export function twisted(r, h, seed = 0, seg = 7, rows = 9) {
  const prof = Array.from({ length: rows + 1 }, (_, i) => {
    const t = i / rows;
    return [r * (1.12 - 0.5 * t + 0.16 * Math.sin(t * 9 + seed) * (1 - t * 0.4)), h * t - (i ? 0 : 0.15)];
  });
  return warp(lathe([...prof, [0, h + r * 0.2]], seg), p => {
    const a = p.y * 0.34 + fbm(p.y * 0.6, seed) * 0.5,
      c = Math.cos(a),
      s = Math.sin(a);
    const lean = Math.sin(p.y * 0.8 + seed) * r * 0.12;
    p.set(p.x * c - p.z * s + lean, p.y, p.x * s + p.z * c);
  });
}
