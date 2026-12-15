// Construye un nivel jugable a partir de datos JSON (formato del editor,
// validado con SCHEMAS.level). Así se crean zonas nuevas sin escribir código.
// El editor sigue trabajando con cajas: aquí cada caja se viste con la forma
// orgánica que le toca por tamaño, y la colisión es la caja tal cual.
import * as THREE from 'three';
import { createBuilder } from './builder.js';
import { horn, lathe, prism, twisted } from './organic.js';
import { roundedSquare } from './terrain.js';
import { ATMOSPHERES } from '../content/index.js';

const A = 50;
const hex = s => parseInt(String(s).slice(1), 16);
const v3 = a => new THREE.Vector3(a[0], a[1] ?? 0, a[2]);

/** Forma visual de una caja del editor. */
export function boxStyle({ y = 0, w, h, d, nav, glow, style }) {
  if (style) return style;
  if (glow) return 'losa';
  if (nav === false || y > 0.01 || Math.min(w, d) < 0.7 || h < 0.35) return 'losa'; // escalones, techos, paneles
  if (Math.max(w, h, d) <= 2.6 && Math.max(w, d) / Math.min(w, d) < 1.6) return 'roca';
  return 'masa';
}

export function buildFromData(data, scene, quality = null) {
  const atmos = ATMOSPHERES[data.atmosphere] || ATMOSPHERES.salina;
  const dark = data.atmosphere === 'cavernas' || data.atmosphere === 'nucleo';
  const wallColor = data.atmosphere === 'cavernas' ? 0x464c5a : data.atmosphere === 'nucleo' ? (data.ring === 'gradas' ? 0x7a5592 : 0x4a3158) : 0x8a7f86;
  const base = new THREE.Color(atmos.fog).lerp(new THREE.Color(0xffffff), 0.35);
  const shade = (k, to = 0xffffff) => base.clone().lerp(new THREE.Color(to), k).getHex();
  const B = createBuilder(1234, {
    quality,
    salt: shade(0.3),
    saltAmount: 0.4,
    ground: {
      crust: { plate: base.getHex(), rim: shade(0.35), crack: data.atmosphere === 'nucleo' ? 0xd070b0 : shade(0.55, 0x000000), stains: shade(0.25, 0x000000) },
      tints: [0xffffff, 0xc8c0cc],
      roughness: dark ? 0.6 : 0.95,
    },
  });

  const tints = (data.crystals || []).length ? [...new Set(data.crystals.map(q => hex(q.color)))] : [0xff8fd8, 0x9f7fff, 0x7fe8ff];
  const hue = i => tints[Math.abs(Math.round(i)) % tints.length];
  const lighten = (a, k, to) => new THREE.Color(a).lerp(new THREE.Color(to), k).getHex();

  /** Ruina: casco estriado de esquinas redondas con zócalo y cornisa; las altas llevan columnas rotas. */
  function ruin({ x, y = 0, z, w, h, d, nav }, color) {
    const f = h / 2.5;
    B.hull(x, y, z, w, h, d, color, {
      r: Math.min(w, d) * 0.22,
      pitch: 0.95,
      rib: 0.17,
      crown: 0,
      rust: 0,
      jitter: 0.1,
      top: lighten(color, 0.18, hue(x + z)),
      profile: [[-0.2, 0], [-0.18, 0.22 * f], [0.02, 0.34 * f], [0.16, 0.5 * f], [0.2, h - 0.62], [0.04, h - 0.5], [-0.08, h - 0.34], [-0.06, h - 0.08], [0.05, h]], // prettier-ignore
      collide: false,
    });
    B.collider(x, y, z, w, h, d, nav !== false);
    B.drift(x, z, w, d, { high: 0.45, wide: 1.3 });
    // cristal que revienta las esquinas
    B.cluster(x + w * 0.46, z + d * 0.46, 0.45, Math.min(h * 0.9, 2), [hue(x)], { y0: y, count: 5, lean: 0.9 });
    B.cluster(x - w * 0.46, z - d * 0.46, 0.4, Math.min(h * 0.7, 1.6), [hue(x + 1)], { y0: y, count: 4, lean: 0.9 });
    if (h < 3.5) return;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3,
        hh = 0.7 + B.rng() * 3.2;
      const cx = x + Math.cos(a) * w * 0.38,
        cz = z + Math.sin(a) * d * 0.38;
      B.add(lathe([[0.5, -0.05], [0.42, 0.16], [0.33, 0.28], [0.3, hh * 0.7], [0.33, hh], [0, hh + 0.12]], 8, 0.08, i).rotateZ((B.rng() - 0.5) * 0.14).translate(cx, y + h, cz), color, { jitter: 0.12, top: lighten(color, 0.25, 0xffffff) }); // prettier-ignore
    }
  }

  /** Cresta: muro bajo de prismas inclinados que brotan en fila. */
  function ridge({ x, y = 0, z, w, h, d, nav }, color) {
    const alongX = w > d,
      L = Math.max(w, d),
      T = Math.min(w, d);
    B.hull(x, y, z, alongX ? L - 0.5 : T * 0.62, h - 0.14, alongX ? T * 0.62 : L - 0.5, color, { r: 0.3, rib: 0.1, pitch: 0.7, rust: 0, collide: false });
    const k = Math.round(L / (B.low ? 0.62 : 0.4));
    for (let i = 0; i < k; i++) {
      const t = ((i + 0.5) / k - 0.5) * (L - 0.5),
        s = (i % 2 ? 1 : -1) * T * (0.16 + B.rng() * 0.14);
      const glow = i % 5 === 2,
        c = glow ? hue(i) : lighten(color, B.rng() * 0.3, hue(i + 1));
      const g = prism(0.2 + B.rng() * 0.16, h * (0.74 + B.rng() * 0.36), B.rng, 6).rotateX((alongX ? 1 : 0) * Math.sign(s) * 0.24).rotateZ((alongX ? (B.rng() - 0.5) * 0.5 : -Math.sign(s) * 0.24)); // prettier-ignore
      B.add(g.translate(x + (alongX ? t : s), y - 0.05, z + (alongX ? s : t)), c, {
        glow,
        jitter: 0.12,
        dust: glow ? 0 : 0.25,
        top: lighten(c, 0.35, 0xffffff),
      });
    }
    B.collider(x, y, z, w, h, d, nav !== false);
    B.drift(x, z, w, d, { high: 0.3, wide: 1 });
  }

  /** Corona: cuernos de cristal que abrazan un corazón suspendido. */
  function crown({ x, y, z, r, h, color }) {
    const col = hex(color);
    for (const deg of [0, 85, 180, -90, -45]) {
      const a = (deg * Math.PI) / 180,
        k = 0.82 + B.rng() * 0.3;
      const P = (q, yy, twist = 0) => [x + Math.cos(a + twist) * r * q, y + yy, z + Math.sin(a + twist) * r * q];
      B.add(horn([P(1, -0.3), P(1.06, h * 0.14 * k), P(1.02, h * 0.34 * k, 0.1), P(0.72, h * 0.58 * k, 0.28), P(0.34, h * 0.78 * k, 0.55), P(0.16, h * 0.9 * k, 0.9)], 0.72, 0.05, B.low ? 9 : 16, B.low ? 5 : 8), col, { jitter: 0.12, top: 0xf4e6ff, dust: 0 }); // prettier-ignore
      B.cluster(...[P(1.02, 0)[0], P(1.02, 0)[2]], 0.4, 1.1, [hue(deg)], { y0: y, count: 5, lean: 0.9 });
      B.collider(P(1, 0)[0], y, P(1, 0)[2], 0.7, 3, 0.7);
    }
    // corazón suspendido y fragmentos en órbita
    const cy = y + h * 0.56;
    B.add(prism(1.15, 2.9, B.rng, 7).translate(x, cy, z), hue(0), { glow: true, top: 0xffffff, dust: 0 });
    B.add(prism(1.15, 2.2, B.rng, 7).rotateX(Math.PI).translate(x, cy, z), hue(0), { glow: true, dust: 0 });
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2,
        q = 2 + B.rng() * 0.5;
      B.add(prism(0.12 + B.rng() * 0.1, 0.5 + B.rng() * 0.5, B.rng, 5).rotateZ(-0.6).rotateY(-a).translate(x + Math.cos(a) * q, cy + Math.sin(a * 2) * 0.35, z + Math.sin(a) * q), hue(i), { glow: true, top: 0xffffff, dust: 0 }); // prettier-ignore
    }
  }

  if (data.walls !== false)
    B.border({
      half: A,
      r: data.ring === 'gradas' ? 14 : 8,
      tiers: data.ring === 'gradas',
      wallH: 6,
      hex: wallColor,
      band: new THREE.Color(wallColor).multiplyScalar(0.7).getHex(),
      sky: atmos.sky,
      fog: atmos.fog,
      height: [6.4, 10],
    });
  for (const b of data.boxes || []) {
    const { x, y = 0, z, w, h, d } = b,
      color = hex(b.color),
      nav = b.nav !== false;
    const style = boxStyle(b);
    if (style === 'roca') B.rock(x, y, z, w, h, d, color, { nav });
    else if (style === 'ruina') ruin(b, color);
    else if (style === 'cresta') ridge(b, color);
    else if (style === 'masa') B.mass(x, y, z, w, h, d, color, { nav, skirt: { high: 0.35, wide: 1 }, cell: h < 1.5 ? 0.8 : 1.5 });
    else B.slab(x, y, z, w, h, d, color, { nav, glow: !!b.glow, bevel: 0.08, cell: 1.6 });
  }
  for (const c of data.cylinders || []) {
    // columna retorcida de cristal erosionado, con brotes en la punta y esquirlas al pie
    const y = c.y || 0,
      r = c.r,
      color = hex(c.color),
      tip = hue(c.x + c.z);
    B.add(twisted(r * 0.9, c.h, c.x * 1.3 + c.z, B.low ? 6 : 8, B.low ? 6 : 11).translate(c.x, y, c.z), color, {
      jitter: 0.12,
      top: lighten(color, 0.35, tip),
      base: y,
      dust: 0.2,
    });
    B.cluster(c.x, c.z, r * 0.55, r * 2.2, [tip], { y0: y + c.h - 0.25, count: 7, lean: 0.8 });
    for (let k = 0; k < 4; k++) {
      const a = k * 1.6 + B.rng();
      B.crystal(c.x + Math.cos(a) * r * 0.85, c.z + Math.sin(a) * r * 0.85, r * 0.26, c.h * (0.2 + B.rng() * 0.25), k % 2 ? tip : color, { y0: y, tiltZ: -Math.cos(a) * 0.35, tiltX: Math.sin(a) * 0.35, glow: k % 2 === 1 }); // prettier-ignore
    }
    if (c.solid !== false) B.collider(c.x, y, c.z, r * 1.7, c.h, r * 1.7);
  }
  if (data.crown) crown(data.crown);
  if (data.ring === 'gradas') {
    // remate del anfiteatro: cristales, columnas rotas y arcos sobre el banco más alto
    const N = B.low ? 22 : 34;
    for (let i = 0; i < N; i++) {
      const p = roundedSquare((i + B.rng() * 0.5) / N, A, 14),
        off = 8 + B.rng() * 2,
        y = 5.4;
      const x = p.x + p.nx * off,
        z = p.z + p.nz * off;
      if (i % 3 === 0) B.cluster(x, z, 1.5, 4 + B.rng() * 5, [hue(i), hue(i), hue(i + 1)], { y0: y, count: B.low ? 6 : 10, thick: 1.4 });
      else {
        const hh = 3 + B.rng() * 5;
        B.add(twisted(0.75, hh, i, 7, 6).translate(x, y, z), wallColor, { jitter: 0.12, top: lighten(wallColor, 0.3, hue(i)) });
        if (i % 3 === 1) {
          // arco roto hacia el vecino
          const tx = -p.nz,
            tz = p.nx;
          B.add(horn([[x, y + hh - 0.4, z], [x + tx * 1.2, y + hh + 1.6, z + tz * 1.2], [x + tx * 3.4, y + hh + 2.4, z + tz * 3.4], [x + tx * 5.4, y + hh + 1.5, z + tz * 5.4]], 0.6, 0.12, 8, 6), wallColor, { jitter: 0.12 }); // prettier-ignore
        }
      }
    }
  }
  const nests = [];
  for (const c of data.crystals || []) {
    B.cluster(c.x, c.z, c.r * 1.5, c.h, [hex(c.color)], { y0: c.y || 0, count: 8, thick: 1.2 });
    nests.push(new THREE.Vector3(c.x, (c.y || 0) + c.h * 0.6, c.z));
  }
  const lamps = (data.lamps || []).map(([x, y = 0, z]) => B.lamp(x, z, 0x50565f, { y, lampHex: 0xffa040, glowing: true }));
  const built = B.finish(scene, {
    chunks: 2,
    filler: {
      tops: true,
      stones: 320,
      shards: 130,
      grass: dark ? 0 : 160,
      stoneHex: [shade(0.2), shade(0.2, 0x000000)],
      shardHex: tints,
      shardEmissive: dark ? 0x2a1a40 : 0,
    },
  });

  return {
    ...built,
    boxes: B.boxes,
    spawns: data.spawns.map(v3),
    pickups: (data.pickups || []).map(p => [p.kind, p.x, p.y || 0, p.z]),
    anchors: (data.anchors || []).map(v3),
    playerStart: v3(data.playerStart),
    ramps: [],
    platform: null,
    lamps,
    nests,
    atmos,
  };
}
