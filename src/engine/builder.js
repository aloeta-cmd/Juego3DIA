// Constructor de niveles: une malla visual orgánica (organic.js, terrain.js) con
// colisionadores simples. La regla: la malla puede ser irregular, pero la colisión
// siempre es una caja, y ambas ocupan el mismo sitio.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from './rng.js';
import { bentTube, block, boulder, fbm, grid, lathe, noise, prism, sheet, shell, tube } from './organic.js';
import {
  Scatter,
  capSurface,
  cliffs,
  cornerBoxes,
  crustTextures,
  drift,
  grassTuft,
  groundSurface,
  horizon,
  outerDunes,
  puddle,
  rippleNormals,
  roundedSquare,
} from './terrain.js';

const { smoothstep } = THREE.MathUtils;
const ROCKS = 4; // variantes de roca instanciadas: dos para las altas (más detalle) y dos para las bajas
const c = new THREE.Color();
const hashy = (i, j) => noise(i * 7.31 + 0.5, j * 3.17 + 0.5);

/** Lista de [x, z] a ras de suelo como vectores (puntos de aparición). */
export const points = list => list.map(([x, z]) => new THREE.Vector3(x, 0, z));

/**
 * @param seed semilla del decorado
 * @param opts.quality ajustes de calidad: en «baja» hay menos subdivisiones y menos detalle
 * @param opts.salt color de la sal que se posa en lo alto y en la base de todo
 * @param opts.ground { plate, rim, crack, tints, … } costra del suelo
 */
export function createBuilder(seed, { quality = null, salt = 0xefe7e1, saltAmount = 0.5, ground = {} } = {}) {
  const rng = mulberry32(seed);
  const low = quality?.name === 'baja';
  const mid = quality?.name === 'media';
  const cellK = low ? 1.8 : mid ? 1.3 : 1;
  const segs = k => (low ? Math.max(6, Math.round(k * 0.6)) : mid ? Math.max(6, Math.round(k * 0.8)) : k);
  const boxes = [];
  const solid = [];
  const fine = []; // detalle fino: sin sombra y visible solo de cerca
  const airy = []; // sólidos que no proyectan sombra (techos de cueva)
  const glow = [];
  const soft = []; // suelo, dunas y cuñas de sal: un solo material
  const wet = [];
  const rocks = Array.from({ length: ROCKS }, () => []);
  const flats = [];
  const keepOut = [];
  const SALT = new THREE.Color(salt);
  const uvScale = ground.uvScale ?? 1 / 11;
  let n = seed; // semilla de ruido por pieza

  /** Color por cara: variación, sal acumulada arriba y en la base, y vetas de óxido. */
  function paint(g, hex, { jitter = 0.06, dust = saltAmount, rust = 0, top = null, bands = null, base = 0 } = {}) {
    if (g.index) {
      const ng = g.toNonIndexed();
      g.dispose();
      g = ng;
    }
    g.deleteAttribute('uv');
    g.computeVertexNormals();
    const p = g.attributes.position,
      nr = g.attributes.normal,
      col = new Float32Array(p.count * 3);
    const A = new THREE.Color(hex),
      T = top !== null ? new THREE.Color(top) : null,
      R = new THREE.Color(0x7a3c26);
    if (T) g.computeBoundingBox();
    for (let i = 0; i < p.count; i += 3) {
      const k = 1 + (rng() - 0.5) * 2 * jitter;
      const ny = nr.getY(i);
      for (let j = i; j < i + 3; j++) {
        const x = p.getX(j),
          y = p.getY(j),
          z = p.getZ(j);
        c.copy(A);
        if (T) c.lerp(T, (y - g.boundingBox.min.y) / Math.max(0.01, g.boundingBox.max.y - g.boundingBox.min.y));
        if (bands)
          c.lerp(
            (bands.c ??= new THREE.Color(bands.color)),
            smoothstep(Math.abs((((y + fbm(x * 0.12, 1, z * 0.12)) / bands.size) % 1) - 0.5), 0.26, 0.36) * bands.k,
          );
        if (rust) c.lerp(R, smoothstep(noise(x * 1.3 + z * 1.3, y * 0.35, x - z), 0.52, 0.8) * rust);
        if (dust) {
          const foot = (1 - smoothstep(y - base, 0.05, 0.75)) * (0.35 + noise(x * 1.1, 2, z * 1.1) * 0.65);
          const cap = smoothstep(ny, 0.55, 0.95) * (0.3 + noise(x * 0.7, 9, z * 0.7) * 0.5);
          c.lerp(SALT, Math.min(0.85, Math.max(foot, cap)) * dust);
        }
        c.multiplyScalar(ny < -0.5 ? k * 0.6 : k);
        col.set([c.r, c.g, c.b], j * 3);
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  }

  let far = false; // piezas del horizonte: fuera de la sombra
  const b = {
    rng,
    boxes,
    low,
    /** Añade una geometría ya colocada. */
    add(g, hex, opts = {}) {
      (opts.glow ? glow : opts.fine ? fine : opts.shadow === false || far ? airy : solid).push(paint(g, hex, opts));
    },
    /** Colisionador invisible. */
    collider(cx, y0, cz, w, h, d, nav = true) {
      const bb = new THREE.Box3(new THREE.Vector3(cx - w / 2, y0, cz - d / 2), new THREE.Vector3(cx + w / 2, y0 + h, cz + d / 2));
      if (!nav) bb.nav = false;
      boxes.push(bb);
      return bb;
    },
    /** Losa o muro: bordes gastados. Con `skirt` la sal se acumula en la base. */
    slab(cx, y0, cz, w, h, d, hex, { collide = true, nav = true, skirt = false, cell = 2.6, ...o } = {}) {
      n += 1.37;
      b.add(block(w, h, d, { bevel: 0.1, rough: 0.05, seed: n, cell: cell * cellK, ...o }).translate(cx, y0, cz), hex, { base: y0, ...o });
      if (collide) b.collider(cx, y0, cz, w, h, d, nav);
      if (skirt) b.drift(cx, cz, w, d, skirt === true ? {} : skirt);
    },
    /** Masa de roca estratificada: terrazas, mesetas y bloques grandes. */
    mass(cx, y0, cz, w, h, d, hex, o = {}) {
      b.slab(cx, y0, cz, w, h, d, hex, { bevel: 0.35, rough: 0.28, strata: 0.5, flare: Math.min(0.3, h * 0.08), cell: 1.7, jitter: 0.1, ...o });
    },
    /** Roca erosionada que llena una caja: instanciada, con una de 4 variantes y giro al azar. */
    rock(cx, y0, cz, w, h, d, hex, { collide = true, nav = true } = {}) {
      rocks[(h > 1.3 ? 0 : 2) + Math.floor(rng() * 2)].push({ cx, y0, cz, w, h, d, hex });
      if (collide) b.collider(cx, y0, cz, w, h, d, nav);
    },
    /** Cilindro vertical de revolución con perfil [[r, y], …] y caja de colisión de radio `cr`. */
    turned(cx, y0, cz, profile, hex, { seg = 12, wobble = 0.02, cr = 0, ch = 0, ...o } = {}) {
      n += 1.37;
      b.add(lathe(profile, segs(seg), wobble, n).translate(cx, y0, cz), hex, { base: y0, ...o });
      if (cr) b.collider(cx, y0, cz, cr * 2, ch || profile[profile.length - 1][1], cr * 2);
    },
    tube(p0, p1, r, hex, { r2, seg = 7, ...o } = {}) {
      b.add(tube(p0, p1, r, r2, low ? 4 : seg), hex, { fine: r <= 0.07, dust: 0.2, jitter: 0.04, base: -9, ...o });
    },
    bent(pts, r, hex, { seg = 8, radial = 6, ...o } = {}) {
      b.add(bentTube(pts, r, low ? Math.ceil(seg * 0.6) : seg, low ? 4 : Math.min(radial, segs(radial))), hex, {
        fine: r <= 0.07,
        dust: 0.2,
        jitter: 0.04,
        base: -9,
        ...o,
      });
    },
    /** Barandilla de tubo algo vencida (la colisión es un panel de 1 m). */
    rail(x, y0, z, w, d, hex) {
      b.collider(x, y0, z, w, 1, d);
      const along = w > d,
        L = along ? w : d,
        k = Math.round(L / 1.7);
      const at = (t, y) => (along ? [x + t, y0 + y, z] : [x, y0 + y, z + t]);
      for (let i = 0; i <= k; i++) {
        const t = -L / 2 + 0.1 + ((L - 0.2) * i) / k;
        b.tube(at(t, 0), at(t + (rng() - 0.5) * 0.07, 1), 0.05, hex, { seg: 6 });
      }
      for (const y of [0.52, 1])
        b.bent(
          [0, 1, 2, 3, 4].map(i => at(-L / 2 + (L * i) / 4, y - (i % 2) * 0.03)),
          0.055,
          hex,
          { seg: 10 },
        );
    },
    /** Banda transportadora combada: perfil [[x, y], …] a lo largo de x. */
    belt(profile, z, w, hex) {
      b.add(
        grid(profile.length - 1, 2, (i, j) => [profile[i][0], profile[i][1] - (j === 1 ? 0.07 : 0), z + (j / 2 - 0.5) * w], { flip: true }),
        hex,
        { jitter: 0.08, base: -9 },
      );
    },
    /** Pared de chapa ondulada con montantes y zócalo de sal; la colisión la pone quien llama. */
    sheet(x0, z0, x1, z1, y0, h, hex, { posts = true, ...o } = {}) {
      for (const g of sheet(x0, z0, x1, z1, y0, h, { pitch: low ? 1.6 : 1.1, rows: low ? 1 : 2, ...o }))
        b.add(g, hex, { rust: 0.75, jitter: 0.05, base: y0, ...o });
      if (posts)
        for (const [x, z] of [
          [x0, z0],
          [x1, z1],
        ])
          b.tube([x, y0, z], [x, y0 + h, z], 0.16, 0x4e3a38, { rust: 0.5 });
    },
    /** Techo abovedado de chapa, con nervios y tímpanos. El eje va a lo largo de x. */
    vault(cx, y0, cz, w, d, rise, hex) {
      const arc = low ? 7 : 12,
        bays = Math.max(2, Math.round(w / (low ? 4 : 1.6)));
      const P = (k, x, off = 0) => {
        const a = (k / arc) * Math.PI;
        return [x, y0 + Math.sin(a) * (rise + off), cz - Math.cos(a) * (d / 2 + off)];
      };
      const bow = x => fbm(x * 0.5 + cx, cz) * 0.06;
      // cara exterior e interior: la nave se ve cerrada también desde dentro
      for (const inner of [false, true]) {
        const off = inner ? -0.12 : 0;
        b.add(
          grid(bays, arc, (i, k) => P(k, cx - w / 2 + (i / bays) * w, off + (i % 2) * 0.07 + bow(i)), { flip: !inner }),
          hex,
          { rust: 0.6, base: -9 },
        );
        for (const s of [-1, 1]) {
          const x = cx + s * (w / 2 + off);
          b.add(
            grid(arc, 1, (k, j) => (j ? P(k, x) : [x, y0, P(k, x)[2]]), { flip: s > 0 !== inner }),
            hex,
            { rust: 0.6, base: -9 },
          );
        }
      }
      for (const s of [-1, 1]) {
        const x = cx + (s * w) / 2;
        b.bent(
          Array.from({ length: 7 }, (_, k) => P((k / 6) * arc, x, 0.05)),
          0.1,
          0x4e3a38,
          { seg: 12 },
        );
      }
    },
    /** Contenedor de chapa con bastidor, medio enterrado en sal. */
    container(cx, cz, w, h, d, hex) {
      const x0 = cx - w / 2 + 0.06,
        x1 = cx + w / 2 - 0.06,
        z0 = cz - d / 2 + 0.06,
        z1 = cz + d / 2 - 0.06;
      const s = { both: false, posts: false, pitch: low ? 1.1 : 0.65, depth: 0.09, thick: 0 };
      b.sheet(x0, z1, x1, z1, 0.05, h - 0.12, hex, s);
      b.sheet(x1, z1, x1, z0, 0.05, h - 0.12, hex, s);
      b.sheet(x1, z0, x0, z0, 0.05, h - 0.12, hex, s);
      b.sheet(x0, z0, x0, z1, 0.05, h - 0.12, hex, s);
      // techo algo hundido por el peso de la sal
      b.add(
        grid(
          4,
          4,
          (i, j) => [x0 + ((x1 - x0) * i) / 4, h - 0.02 - Math.sin((i / 4) * Math.PI) * Math.sin((j / 4) * Math.PI) * 0.12, z0 + ((z1 - z0) * j) / 4],
          { flip: true },
        ),
        hex,
        { rust: 0.5, base: -9 },
      );
      const frame = c.set(hex).multiplyScalar(0.62).getHex();
      for (const y of [0.08, h - 0.07])
        for (const [a, e] of [
          [x0, z0, x1, z0],
          [x1, z0, x1, z1],
          [x1, z1, x0, z1],
          [x0, z1, x0, z0],
        ].map(q => [
          [q[0], y, q[1]],
          [q[2], y, q[3]],
        ]))
          b.tube(a, e, 0.09, frame, { seg: 4, fine: true });
      for (const x of [x0, x1]) for (const z of [z0, z1]) b.tube([x, 0, z], [x, h, z], 0.11, frame, { seg: 5 });
      b.collider(cx, 0, cz, w, h, d);
      b.drift(cx, cz, w, d, { high: 0.4, wide: 1 });
    },
    /** Caja de transporte con aristas gastadas y flejes. */
    crate(cx, y0, cz, s, hex, { collide = true, band = 0x5f3426 } = {}) {
      n += 1.37;
      b.add(block(s, s, s, { bevel: 0.09 * s, rough: 0.03, seed: n, cell: 9 }).translate(cx, y0, cz), hex, { base: y0, rust: 0.25 });
      for (const k of [-0.28, 0.28])
        b.add(new THREE.BoxGeometry(s * 0.1, s + 0.02, s + 0.04).translate(cx + k * s, y0 + s / 2 + 0.01, cz), band, { fine: true, dust: 0.2, base: -9 });
      if (!low) b.add(new THREE.BoxGeometry(s + 0.03, s * 0.1, s + 0.03).translate(cx, y0 + s * 0.52, cz), band, { fine: true, dust: 0.2, base: -9 });
      if (collide) b.collider(cx, y0, cz, s, s, s);
    },
    /** Bidón con aros y abolladuras. */
    barrel(cx, y0, cz, r, h, hex, cr = r) {
      const ring = k => [[r * 0.96, h * (k - 0.04)], [r * 1.05, h * k], [r * 0.96, h * (k + 0.04)]]; // prettier-ignore
      b.turned(
        cx,
        y0,
        cz,
        low
          ? [[r, 0], [r, h], [0, h - 0.04]] // prettier-ignore
          : [[r, 0], ...ring(0.34), ...ring(0.67), [r, h - 0.03], [r * 0.86, h - 0.05], [0, h - 0.05]], // prettier-ignore
        hex,
        { seg: mid || low ? 10 : 8, wobble: 0.07, rust: 0.6, cr, ch: h },
      );
    },
    /** Farola de cuello de cisne. Devuelve el punto de luz. */
    lamp(x, z, hex, { h = 4.2, y = 0, lampHex = 0xe39a45, glowing = false } = {}) {
      b.turned(
        x,
        y,
        z,
        [
          [0.24, 0],
          [0.2, 0.16],
          [0.1, 0.26],
          [0.075, h - 0.7],
        ],
        hex,
        { seg: 7, wobble: 0.05, rust: 0.4 },
      );
      b.bent(
        [
          [x, y + h - 0.75, z],
          [x + 0.08, y + h - 0.2, z],
          [x + 0.42, y + h + 0.06, z],
          [x + 0.78, y + h - 0.05, z],
          [x + 0.85, y + h - 0.2, z],
        ],
        0.06,
        hex,
        { fine: false },
      );
      b.turned(
        x + 0.85,
        y + h - 0.42,
        z,
        [
          [0.27, 0],
          [0.2, 0.12],
          [0.08, 0.26],
          [0, 0.28],
        ],
        hex,
        { seg: 9 },
      );
      b.add(lathe([[0, -0.1], [0.13, -0.04], [0.17, 0.06]], 8).translate(x + 0.85, y + h - 0.42, z), lampHex, { dust: 0, jitter: 0, glow: glowing }); // prettier-ignore
      b.collider(x, y, z, 0.22, h, 0.22);
      return new THREE.Vector3(x + 0.85, y + h - 0.4, z);
    },
    /** Cristal suelto: prisma irregular inclinado. */
    crystal(cx, cz, r, h, hex, { tiltX = 0, tiltZ = 0, y0 = 0, glow: g = true } = {}) {
      const tipHex = c.set(hex).lerp(new THREE.Color(0xffffff), 0.55).getHex();
      b.add(
        prism(r, h, rng, 5 + Math.floor(rng() * 2))
          .translate(0, -h / 2, 0)
          .rotateX(tiltX)
          .rotateZ(tiltZ)
          .translate(cx, y0 + h / 2 - 0.1, cz),
        hex,
        { top: tipHex, dust: 0, jitter: 0.1, glow: g },
      );
    },
    /** Racimo de prismas que se abren hacia fuera desde la misma base. */
    cluster(cx, cz, r, h, hexes, { y0 = 0, count = 8, lean = 0.55, glow: g = true, thick = 1 } = {}) {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + rng() * 0.9,
          k = i === 0 ? 0 : 0.35 + rng() * 0.65;
        const hh = h * (1 - k * 0.6) * (0.75 + rng() * 0.4),
          rr = (0.16 + hh * 0.085) * (0.8 + rng() * 0.5) * thick;
        const hex = hexes[Math.floor(rng() * hexes.length)];
        const tipHex = c.set(hex).lerp(new THREE.Color(0xffffff), 0.5).getHex();
        b.add(
          prism(rr, hh, rng, 6)
            .rotateZ(-k * lean)
            .rotateY(-a)
            .translate(cx + Math.cos(a) * k * r, y0 - 0.12, cz + Math.sin(a) * k * r),
          hex,
          { top: tipHex, dust: 0, jitter: 0.1, glow: g },
        );
      }
    },
    /** Sal acumulada alrededor de una huella. */
    drift(cx, cz, w, d, o = {}) {
      if (low) return;
      n += 1.37;
      soft.push(tint(drift(cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2, { seed: n, uvScale, ...o }), 1.02));
    },
    /** Varios charcos [x, z, radio]; `at(x, z)` da la altura si no están en el suelo. */
    puddles(list, at = null) {
      for (const [x, z, r] of list) b.puddle(x, z, r, at?.(x, z));
    },
    puddle(x, z, r, y = 0) {
      wet.push(puddle(x, z, r, y + 0.014, rng() * 9, low ? 12 : 18));
      if (!y) flats.push([x, z, r * 1.4]);
      keepOut.push([x, z, r * 1.2]);
    },
    /** Costra ondulada sobre una terraza; oculta las facetas de la tapa. */
    cap(x0, x1, z0, z1, y, light = 2.6) {
      n += 1.37;
      soft.push(capSurface(x0, x1, z0, z1, y, { seed: n, uvScale, step: low ? 3 : mid ? 2 : 1.6, tints: ground.tints, light }));
    },
    /** Casco de esquinas redondeadas con nervaduras. Colisión: la caja completa. */
    hull(cx, y0, cz, w, h, d, hex, { profile, collide = true, skirt = false, r = 0.45, pitch = 0.6, rib = 0.07, crown, ...o } = {}) {
      const prof = profile ?? [[0, 0], [0.03, 0.1], [0.03, h - 0.5], [0.1, h - 0.2], [0.34, h - 0.05]]; // prettier-ignore
      b.add(shell(w, d, prof, { r, rib, pitch: low ? pitch * 1.8 : pitch, arc: low ? 2 : 3, crown: crown ?? h - prof.at(-1)[1] }).translate(cx, y0, cz), hex, {
        base: y0,
        rust: 0.5,
        jitter: 0.05,
        ...o,
      });
      if (collide) b.collider(cx, y0, cz, w, h, d);
      if (skirt) b.drift(cx, cz, w, d, { high: 0.4, wide: 1 });
    },
    /** Depósito horizontal de tapas redondas sobre cunas, con pasarela encima para poder caminar. */
    tankH(cx, cz, w, h, d, hex, band) {
      const alongX = w > d,
        L = Math.max(w, d),
        R = Math.min(w, d) / 2 - 0.04,
        cy = h - R - 0.08;
      const e = L / 2,
        c1 = R * 0.75; // profundidad de las tapas
      const lay = g => (alongX ? g.rotateZ(-Math.PI / 2) : g.rotateX(Math.PI / 2)).translate(cx, cy, cz);
      const prof = [[0, -e], [R * 0.5, -e + c1 * 0.14], [R * 0.86, -e + c1 * 0.5], [R, -e + c1]]; // prettier-ignore
      b.add(lay(lathe([...prof, ...prof.map(([r, y]) => [r, -y]).reverse()], segs(14), 0.015, cx)), hex, { rust: 0.6, dust: 0.3 });
      for (const k of [-0.5, 0, 0.5]) b.add(lay(lathe([[R, -0.07], [R + 0.05, -0.04], [R + 0.05, 0.04], [R, 0.07]], segs(14)).translate(0, k * (L - c1 * 2), 0)), band, { fine: true, dust: 0.2 }); // prettier-ignore
      const P = (t, u, y) => (alongX ? [cx + t, y, cz + u] : [cx + u, y, cz + t]);
      for (const t of [-L * 0.28, L * 0.28]) b.add(block(alongX ? 0.4 : R * 1.7, cy - R * 0.55, alongX ? R * 1.7 : 0.4, { bevel: 0.08, flare: 0.12, cell: 9 }).translate(...P(t, 0, 0)), 0x4a4650); // prettier-ignore
      // pasarela, registro y tubería con codo
      b.add(block(alongX ? L * 0.74 : 1.1, 0.09, alongX ? 1.1 : L * 0.74, { bevel: 0.03, rough: 0.01, cell: 3 }).translate(cx, h - 0.09, cz), band, {
        base: -9,
        rust: 0.5,
      });
      b.bent([P(L * 0.2, R * 0.6, cy + R * 0.7), P(L * 0.2, R + 0.02, cy + R * 0.45), P(L * 0.2, R + 0.06, cy - 0.4), P(L * 0.2, R - 0.05, 0)], 0.1, band, { seg: 9 }); // prettier-ignore
      b.collider(cx, 0, cz, w, h, d);
      b.drift(cx, cz, w, d, { high: 0.35, wide: 0.9 });
    },
    /** Equipo del tamaño de una caja: bobina de cable, bidón ancho, jaula de bombonas o caja nervada. */
    gear(cx, y0, cz, s, kind, hex, band) {
      const r = s * 0.5;
      if (kind === 0) b.turned(cx, y0, cz, [[r, 0], [r * 1.03, 0.13], [r * 0.64, 0.18], [r * 0.64, s - 0.18], [r * 1.03, s - 0.13], [r, s], [0, s]], band, { seg: 11, rust: 0.4 }); // prettier-ignore
      else if (kind === 1) b.turned(cx, y0, cz, [[r * 0.9, 0], [r * 1.02, 0.12], [r * 0.97, s * 0.32], [r * 1.04, s * 0.36], [r * 0.97, s * 0.4], [r * 0.97, s * 0.66], [r * 1.04, s * 0.7], [r * 0.97, s * 0.74], [r * 0.98, s - 0.14], [r * 0.82, s - 0.02], [0, s]], hex, { seg: 10, rust: 0.7 }); // prettier-ignore
      else if (kind === 2) {
        for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.turned(cx + x * r * 0.5, y0, cz + z * r * 0.5, [[r * 0.46, 0], [r * 0.46, s * 0.78], [r * 0.3, s * 0.92], [r * 0.14, s * 0.94], [r * 0.14, s], [0, s]], (x + z) % 4 ? hex : band, { seg: 8, rust: 0.5 }); // prettier-ignore
        for (const y of [0.22, 0.66]) b.add(shell(s, s, [[0, 0], [0, 0.07]], { r: r * 0.5, arc: 2, crown: -0.02 }).translate(cx, y0 + y * s, cz), 0x30343e, { fine: true, base: -9, dust: 0.1 }); // prettier-ignore
      } else b.hull(cx, y0, cz, s, s, s, hex, { collide: false, r: 0.2, pitch: 0.42, rib: 0.05, profile: [[0.06, 0], [0, 0.08], [0, s - 0.16], [0.12, s - 0.01]] }); // prettier-ignore
      b.collider(cx, y0, cz, s, s, s);
    },
    /** Lámina de salmuera rectangular de orilla irregular (piscinas). */
    brine(cx, cz, w, d, y) {
      const g = grid(12, 8, (i, j) => [cx + (i / 12 - 0.5) * w, y, cz + (j / 8 - 0.5) * d], { flip: true, uv: p => [p[0] / 3, p[2] / 3] });
      const p = g.attributes.position,
        col = [];
      for (let i = 0; i < p.count; i++) {
        const shore = Math.max(Math.abs(p.getX(i) - cx) / (w / 2), Math.abs(p.getZ(i) - cz) / (d / 2));
        const k = 0.8 + smoothstep(shore, 0.6, 1) * 0.45 + (noise(p.getX(i) * 0.4, 3, p.getZ(i) * 0.4) - 0.5) * 0.25;
        col.push(k, k, k);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      wet.push(g);
      flats.push([cx, cz, Math.max(w, d) / 2]);
      keepOut.push([cx, cz, Math.max(w, d) / 2]);
    },
    keepOut,
    /** Acantilados con repisas, esquinas redondeadas, dunas detrás y horizonte. */
    border({ half = 50, r = 8, height = [5.6, 9.5], wallH = 5, hex, band, sky = null, fog = null, open = [], dark = 0.5, walls = true, tiers = false }) {
      if (walls)
        for (const [x, z, w, d] of [
          [0, -half - 0.5, 2 * half + 2, 1],
          [0, half + 0.5, 2 * half + 2, 1],
          [-half - 0.5, 0, 1, 2 * half],
          [half + 0.5, 0, 1, 2 * half],
        ])
          b.collider(x, 0, z, w, wallH, d);
      boxes.push(...cornerBoxes(half, r, wallH));
      b.add(cliffs({ half, r, height, seed: n, cols: low ? 96 : 168, open, tiers }), hex, {
        jitter: 0.1,
        bands: { color: band, size: 2.3, k: 0.55 },
        dust: 0.8,
      });
      soft.push(tint(outerDunes({ half: half + (tiers ? 6 : 0), r, seed: n, uvScale, top: height[0], cols: low ? 40 : 72 }), 0.96));
      if (sky) b.sky = horizon(sky, { seed: n, dark, fog });
    },
    /** Galería: pared de roca con panzas y grietas hasta el techo, esquinas redondeadas y bóveda irregular. */
    cave({ half, r = 6, ceil, hex, band, ceilHex }) {
      const cols = low ? 80 : 152,
        rows = low ? 7 : 11,
        sd = (n += 1.37);
      b.add(
        grid(cols, rows, (i, j) => {
          const p = roundedSquare((i % cols) / cols, half, r),
            y = (j / rows) * (ceil + 2.5) - 0.2;
          // a la altura del jugador la roca queda justo detrás de la colisión; arriba sobresale
          const belly = smoothstep(y, 4, 8) * 1.7;
          const off =
            0.25 + (fbm(p.x * 0.16 + sd, y * 0.2, p.z * 0.16) * 0.5 + 0.5) * 1.9 - belly * noise(p.x * 0.11, y * 0.16 + sd, p.z * 0.11) + (j % 2 ? 0.25 : 0);
          return [p.x + p.nx * off, y, p.z + p.nz * off];
        }),
        hex,
        { jitter: 0.12, bands: { color: band, size: 2.8, k: 0.5 }, dust: 0.4 },
      );
      boxes.push(...cornerBoxes(half, r, ceil));
      b.ceiling(half + 3, ceil, ceilHex);
    },
    /** Bóveda irregular: nunca baja de `ceil`, donde está la colisión. */
    ceiling(half, ceil, hex) {
      const k = low ? 14 : 26;
      b.add(grid(k, k, (i, j) => {
        const x = (i / k - 0.5) * 2 * half,
          z = (j / k - 0.5) * 2 * half;
        return [x, ceil + 0.1 + (fbm(x * 0.12, 3, z * 0.12) * 0.5 + 0.5) * 2.6 + (hashy(i, j) - 0.5) * 0.5, z];
      }), hex, { jitter: 0.1, dust: 0, shadow: false }); // prettier-ignore
    },
    /** Estalactita (o estalagmita con `up`): cono de goteo con anillos. */
    drip(x, y, z, r, h, hex, { up = false } = {}) {
      n += 1.37;
      const g = lathe([[r * 1.3, 0], [r * 0.9, h * 0.12], [r * 0.62, h * 0.36], [r * 0.5, h * 0.42], [r * 0.2, h * 0.8], [0, h]], low ? 5 : 7, 0.25, n + x); // prettier-ignore
      if (!up) g.rotateX(Math.PI);
      b.add(g.translate(x, y, z), hex, { dust: 0, jitter: 0.12 });
    },
    /** Silueta industrial lejana: 0 torre de destilación, 1 esfera, 2 torre de refrigeración, 3 antorcha, 4 grúa. */
    skyline(...args) {
      far = true;
      b.machine(...args);
      far = false;
    },
    machine(x, z, kind, k, hex, light) {
      const o = { seg: 10, dust: 0, jitter: 0.03 };
      const lamp = (dx, y, dz) => b.add(new THREE.OctahedronGeometry(0.35, 0).translate(x + dx, y, z + dz), light, { glow: true, dust: 0, jitter: 0 });
      if (kind === 0) {
        [
          [0, 24, 1.7],
          [4.2, 17, 1.3],
          [-3.6, 20, 1.1],
        ].forEach(([dx, h, r]) => {
          h *= k;
          b.turned(x + dx, 0, z + dx * 0.4, [[r * 1.4, 0], [r, 1.5], [r, h * 0.55], [r * 1.25, h * 0.56], [r * 1.25, h * 0.6], [r * 0.72, h * 0.62], [r * 0.72, h * 0.93], [r * 0.4, h], [0, h + 0.4]], hex, o); // prettier-ignore
        });
        b.bent([[x, 23 * k, z], [x + 2, 24.5 * k, z + 0.8], [x + 4.4, 22 * k, z + 1.7], [x + 4.4, 16 * k, z + 1.7]], 0.35, hex, { radial: 5, dust: 0 }); // prettier-ignore
        for (const y of [8, 13]) b.tube([x - 3.6, y * k, z - 1.4], [x + 4.2, (y + 1) * k, z + 1.7], 0.3, hex, { dust: 0 });
        lamp(0, 24.8 * k, 0);
      } else if (kind === 1) {
        for (const dx of [-4.4, 4.4]) {
          const R = 4 * k;
          b.turned(x + dx * k, 0, z, [[0.5, R * 0.8], [R * 0.6, R * 0.95], [R * 0.95, R * 1.4], [R, R * 1.75], [R * 0.95, R * 2.1], [R * 0.6, R * 2.55], [0, R * 2.75]], hex, o); // prettier-ignore
          for (let i = 0; i < 5; i++) b.tube([x + dx * k + Math.cos(i * 1.26) * R, 0, z + Math.sin(i * 1.26) * R], [x + dx * k + Math.cos(i * 1.26) * R * 0.9, R * 1.6, z + Math.sin(i * 1.26) * R * 0.9], 0.3, hex, { dust: 0, seg: 4 }); // prettier-ignore
        }
      } else if (kind === 2)
        b.turned(x, 0, z, [[7.5 * k, 0], [6 * k, 5 * k], [4.9 * k, 11 * k], [4.6 * k, 15 * k], [5 * k, 19 * k], [4.5 * k, 19 * k], [0, 14 * k]], hex, { ...o, seg: 14 }); // prettier-ignore
      else if (kind === 3) {
        const h = 27 * k;
        b.tube([x, 0, z], [x, h, z], 0.75, hex, { r2: 0.45, dust: 0 });
        for (const a of [0, 2.1, 4.2]) b.tube([x + Math.cos(a) * 5, 0, z + Math.sin(a) * 5], [x, h * 0.7, z], 0.2, hex, { dust: 0, seg: 4 });
        b.turned(x, h, z, [[0.5, 0], [1.2, 1], [0.8, 2.4], [0, 4.2]], light, { seg: 6, glow: true, dust: 0, wobble: 0.3 }); // prettier-ignore
      } else {
        const h = 19 * k;
        for (const s of [-1, 1]) b.tube([x + s * 2, 0, z], [x + s * 0.7, h, z], 0.35, hex, { dust: 0, seg: 4 });
        for (let i = 0; i < 4; i++) b.tube([x - 1.9 + i * 0.3, (h * i) / 4, z], [x + 1.6 - i * 0.3, (h * (i + 1)) / 4, z], 0.2, hex, { dust: 0, seg: 4 }); // prettier-ignore
        b.tube([x - 6 * k, h * 0.96, z], [x + 13 * k, h * 1.12, z], 0.5, hex, { r2: 0.25, dust: 0, seg: 4 });
        b.tube([x, h * 1.28, z], [x + 11 * k, h * 1.1, z], 0.12, hex, { dust: 0, seg: 4, fine: false });
        b.tube([x, h, z], [x, h * 1.28, z], 0.35, hex, { dust: 0, seg: 4 });
        lamp(0, h * 1.32, 0);
      }
    },
    /** Pasarela elevada de celosía entre dos puntos (fuera del alcance del jugador). */
    gantry(x0, z0, x1, z1, y, hex, railHex) {
      const L = Math.hypot(x1 - x0, z1 - z0),
        ux = (x1 - x0) / L,
        uz = (z1 - z0) / L;
      const P = (t, s, yy) => [x0 + ux * t - uz * s, yy, z0 + uz * t + ux * s];
      const k = Math.round(L / 2.4);
      b.add(block(0.1 + Math.abs(ux) * L + Math.abs(uz) * 1.3, 0.12, 0.1 + Math.abs(uz) * L + Math.abs(ux) * 1.3, { bevel: 0.04, cell: 5 }).translate((x0 + x1) / 2, y, (z0 + z1) / 2), hex, { rust: 0.6, base: -9 }); // prettier-ignore
      for (const s of [-0.65, 0.65]) {
        b.tube(P(0, s, y - 0.9), P(L, s, y - 0.9), 0.1, hex, { seg: 5 });
        for (let i = 0; i < k; i++)
          b.tube(P((i / k) * L, s, y - (i % 2 ? 0 : 0.9)), P(((i + 1) / k) * L, s, y - (i % 2 ? 0.9 : 0)), 0.07, hex, { seg: 4, fine: true });
        for (const h of [0.55, 1.05]) b.bent([0, 1, 2, 3, 4].map(i => P((L * i) / 4, s, y + h - (i % 2) * 0.05)), 0.05, railHex, { seg: 10, radial: 4 }); // prettier-ignore
        for (let i = 0; i <= k; i += 2) b.tube(P((i / k) * L, s, y), P((i / k) * L, s, y + 1.05), 0.05, railHex, { seg: 4 });
      }
    },
    /** Aguja de sal erosionada, fuera del mapa. */
    hoodoo(x, z, r, h, hex, band) {
      const p = [];
      for (let i = 0; i <= 8; i++) {
        const k = i / 8; // pie ancho, cintura y cabeza redondeada
        const w = 1.9 - 2.4 * k + 1.5 * k * k + (i % 2 ? 0.14 : -0.1) + (rng() - 0.5) * 0.2;
        p.push([r * w, h * k - 1]);
      }
      p.push([r * 0.55, h - 0.5], [0, h - 0.1]);
      b.turned(x, 0, z, p, hex, { shadow: false, seg: 9, wobble: 0.3, bands: { color: band, size: h / 6, k: 0.5 }, dust: 0.6 });
    },

    /** Fusiona, instancia y añade todo a la escena. */
    finish(
      scene,
      { roughness = 0.9, metalness = 0.05, glowEmissive = 0x3a2a50, chunks = 1, floor = {}, wetColor = 0xd88ea0, wetEmissive = 0x000000, filler = null } = {},
    ) {
      const objects = [];
      const put = (mesh, still = true) => {
        if (still) mesh.matrixAutoUpdate = false;
        scene.add(mesh);
        objects.push(mesh);
        return mesh;
      };
      // --- estáticos, por sectores para que la cámara descarte lo que no ve ---
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, flatShading: true });
      const parts = new Map();
      for (const g of solid) {
        g.computeBoundingBox();
        const k = v => (chunks === 1 ? 0 : Math.max(-1, Math.min(1, Math.round(v / 2 / 30))));
        const bb = g.boundingBox,
          key = `${k(bb.min.x + bb.max.x)},${k(bb.min.z + bb.max.z)}`;
        parts.set(key, [...(parts.get(key) ?? []), g]);
      }
      const casters = [],
        sectors = [];
      for (const list of parts.values()) {
        const m = put(new THREE.Mesh(mergeGeometries(list, false), mat));
        m.castShadow = m.receiveShadow = true;
        casters.push(m);
        sectors.push(m);
      }
      if (glow.length) {
        const m = put(
          new THREE.Mesh(
            mergeGeometries(glow, false),
            new THREE.MeshStandardMaterial({
              vertexColors: true,
              roughness: 0.15,
              metalness: 0.3,
              flatShading: true,
              emissive: glowEmissive,
              emissiveIntensity: 1,
            }),
          ),
        );
        m.castShadow = true;
        casters.push(m);
      }
      if (airy.length) put(new THREE.Mesh(mergeGeometries(airy, false), mat));
      const lod = new Scatter(...(low ? [26, 32] : mid ? [36, 44] : [46, 60]));
      if (chunks > 1) for (const m of sectors) lod.addCaster(m);
      // --- detalle fino, en una cuadrícula de 34 m ---
      const cells = new Map();
      for (const g of fine) {
        g.computeBoundingBox();
        const bb = g.boundingBox,
          k = v => Math.round(v / 2 / 34);
        const key = `${k(bb.min.x + bb.max.x)},${k(bb.min.z + bb.max.z)}`;
        cells.set(key, [...(cells.get(key) ?? []), g]);
      }
      for (const list of cells.values()) {
        const m = new THREE.Mesh(mergeGeometries(list, false), mat);
        m.receiveShadow = true;
        lod.addFine(m);
      }
      // --- rocas instanciadas: malla detallada de cerca y simple de lejos ---
      const rockMat = new THREE.MeshStandardMaterial({ roughness, metalness, flatShading: true, vertexColors: true });
      // material de sombra propio: compartir el de las mallas sueltas obliga a three.js a
      // cambiar de programa en cada una y en cada fotograma
      const rockShadow = new THREE.MeshDepthMaterial();
      const near = low ? 0 : mid ? 14 : 22;
      rocks.forEach((list, v) => {
        const q = new THREE.Quaternion(),
          up = new THREE.Vector3(0, 1, 0);
        const items = list.map(r => {
          const turn = Math.floor(rng() * 4); // cuartos de vuelta: la huella no cambia
          const [sx, sz] = turn % 2 ? [r.d, r.w] : [r.w, r.d];
          q.setFromAxisAngle(up, (turn * Math.PI) / 2 + (rng() - 0.5) * 0.35);
          const m = new THREE.Matrix4().compose(new THREE.Vector3(r.cx, r.y0, r.cz), q, new THREE.Vector3(sx * 1.08, r.h * 1.01, sz * 1.08));
          return { x: r.cx, z: r.cz, m, rgb: c.set(r.hex).multiplyScalar(0.94 + rng() * 0.12).toArray() }; // prettier-ignore
        });
        const geo = detail => paint(boulder(v + 1, detail), 0xffffff, { dust: 0, jitter: 0.07, base: -9 });
        const tall = v < 2 && near;
        for (const m of [tall && lod.add(geo(2), rockMat, items, { max: near }), lod.add(geo(1), rockMat, items, { min: tall ? near : 0, max: 1e9 })]) {
          if (!m) continue;
          m.castShadow = true;
          m.customDepthMaterial = rockShadow;
          casters.push(m);
        }
      });
      // --- suelo, dunas y cuñas ---
      const tex = crustTextures({ size: low ? 256 : 512, normal: !low, ...ground.crust });
      for (const t of Object.values(tex)) t.anisotropy = quality?.anisotropy ?? 4;
      soft.push(groundSurface({ seg: low ? 30 : mid ? 42 : 50, seed, uvScale, flats, tints: ground.tints, ...floor }));
      const floorMesh = put(
        new THREE.Mesh(
          mergeGeometries(soft, false),
          new THREE.MeshStandardMaterial({
            ...tex,
            vertexColors: true,
            color: ground.color ?? 0xffffff,
            roughness: ground.roughness ?? 1,
            metalness: ground.metalness ?? 0,
            emissive: ground.emissive ?? 0,
          }),
        ),
      );
      if (tex.normalMap) floorMesh.material.normalScale.setScalar(ground.relief ?? 0.9);
      floorMesh.receiveShadow = true;
      // --- salmuera: muy lisa, refleja el cielo del entorno ---
      if (wet.length) {
        const waves = low ? null : rippleNormals();
        const m = new THREE.MeshStandardMaterial({
          color: wetColor,
          emissive: wetEmissive,
          vertexColors: true,
          roughness: 0.08,
          metalness: 0.45,
          envMapIntensity: 1.8,
        });
        if (waves) {
          m.normalMap = waves;
          m.normalScale.setScalar(0.16);
        }
        put(new THREE.Mesh(mergeGeometries(wet, false), m)).receiveShadow = true;
      }
      if (b.sky) put(b.sky);
      if (filler) b.fill(lod, filler);
      put(lod.group);
      for (const g of [...solid, ...fine, ...airy, ...glow, ...soft, ...wet]) g.dispose();
      return { boxes, mesh: casters[0], casters, floor: floorMesh, scatter: lod, objects };
    },

    /** Siembra detalle pequeño en manchas, lejos de obstáculos y charcos. */
    fill(
      s,
      {
        half = 48,
        stones = 420,
        shards = 130,
        grass = 0,
        stoneHex = [0xe8dcd6],
        shardHex = [0xd5eef4],
        grassHex = [0xb59a68],
        shardEmissive = 0x000000,
        inside = null,
        tops = false,
      },
    ) {
      const spots = (count, bias) => {
        const out = [];
        const total = Math.round(count * (low ? 0.35 : mid ? 0.65 : 1));
        for (let t = 0; out.length < total && t < total * 12; t++) {
          const x = (rng() * 2 - 1) * half,
            z = (rng() * 2 - 1) * half;
          if (noise(x * 0.13 + bias, bias, z * 0.13) < 0.47) continue; // en manchas, no uniforme
          if (inside && !inside(x, z)) continue;
          if (keepOut.some(k => Math.hypot(x - k[0], z - k[1]) < k[2])) continue;
          const under = boxes.filter(q => x > q.min.x - 0.12 && x < q.max.x + 0.12 && z > q.min.z - 0.12 && z < q.max.z + 0.12 && q.min.y < 12);
          // sobre terrazas amplias también hay detalle, si no tienen nada encima
          const wide = tops && under.length === 1 && Math.min(under[0].max.x - under[0].min.x, under[0].max.z - under[0].min.z) > 7;
          if (wide && under[0].max.y < 12) out.push([x, z, under[0].max.y + 0.06]);
          else if (!under.some(q => q.min.y < 0.5)) out.push([x, z, 0]);
        }
        return out;
      };
      const pick = l => l[Math.floor(rng() * l.length)];
      const stone = paint(boulder(7, 0), 0xffffff, { dust: 0, base: -9 });
      s.add(
        stone,
        new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }),
        spots(stones, 3).map(([x, z, y]) => ({ x, y: y - 0.1, z, s: 0.1 + rng() ** 3 * 0.42, sy: 0.5 + rng() * 0.4, ry: rng() * 6.3, color: pick(stoneHex) })),
      );
      s.add(
        paint(
          mergeGeometries([
            prism(0.07, 0.42, rng, 5),
            prism(0.05, 0.27, rng, 5).rotateZ(-0.6).translate(0.05, 0, 0.02),
            prism(0.04, 0.2, rng, 5).rotateX(0.7).translate(-0.02, 0, 0.05),
          ]),
          0xffffff,
          { dust: 0, top: 0xffffff, base: -9 },
        ),
        new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.2, metalness: 0.2, emissive: shardEmissive }),
        spots(shards, 17).map(([x, z, y]) => ({ x, y: y - 0.12, z, s: 0.6 + rng() * 0.9, ry: rng() * 6.3, tilt: (rng() - 0.5) * 0.5, color: pick(shardHex) })),
      );
      if (grass)
        s.add(
          grassTuft(rng),
          new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide }),
          spots(grass, 29).map(([x, z, y]) => ({ x, y: y - 0.1, z, s: 0.7 + rng() * 0.7, ry: rng() * 6.3, color: pick(grassHex) })),
        );
      return s;
    },
  };

  /** Color uniforme para piezas del material del suelo. */
  function tint(g, k) {
    const a = new THREE.Color(ground.tints?.[0] ?? 0xffffff).multiplyScalar(k);
    const col = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < col.length; i += 3) col.set([a.r, a.g, a.b], i);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  }
  return b;
}
