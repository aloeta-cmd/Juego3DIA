// Construye un nivel jugable a partir de datos JSON (formato del editor,
// validado con SCHEMAS.level). Así se crean zonas nuevas sin escribir código.
// El editor sigue trabajando con cajas: aquí cada caja se viste con la forma
// orgánica que le toca por tamaño, y la colisión es la caja tal cual.
import * as THREE from 'three';
import { createBuilder } from './builder.js';
import { lathe } from './organic.js';
import { ATMOSPHERES } from '../content/index.js';

const A = 50;
const hex = s => parseInt(String(s).slice(1), 16);
const v3 = a => new THREE.Vector3(a[0], a[1] ?? 0, a[2]);

/** Forma visual de una caja del editor. */
export function boxStyle({ y = 0, w, h, d, nav, glow }) {
  if (glow) return 'losa';
  if (nav === false || y > 0.01 || Math.min(w, d) < 0.7 || h < 0.35) return 'losa'; // escalones, techos, paneles
  if (Math.max(w, h, d) <= 2.6 && Math.max(w, d) / Math.min(w, d) < 1.6) return 'roca';
  return 'masa';
}

export function buildFromData(data, scene, quality = null) {
  const atmos = ATMOSPHERES[data.atmosphere] || ATMOSPHERES.salina;
  const dark = data.atmosphere === 'cavernas' || data.atmosphere === 'nucleo';
  const wallColor = data.atmosphere === 'cavernas' ? 0x464c5a : data.atmosphere === 'nucleo' ? 0x4a3158 : 0x8a7f86;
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

  if (data.walls !== false)
    B.border({
      half: A,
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
    else if (style === 'masa') B.mass(x, y, z, w, h, d, color, { nav, skirt: { high: 0.35, wide: 1 }, cell: h < 1.5 ? 0.8 : 1.5 });
    else B.slab(x, y, z, w, h, d, color, { nav, glow: !!b.glow, bevel: 0.08, cell: 1.6 });
  }
  for (const c of data.cylinders || []) {
    // haz de prismas: uno principal y tres partidos alrededor
    const y = c.y || 0,
      r = c.r,
      color = hex(c.color);
    const col = (dx, dz, rr, h) => B.add(lathe([[rr, -0.1], [rr * 0.92, h * 0.5], [rr * 0.96, h * 0.93], [0, h]], 6).rotateY(B.rng()).translate(c.x + dx, y, c.z + dz), color, { jitter: 0.1, base: y }); // prettier-ignore
    col(0, 0, r * 0.95, c.h);
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + B.rng();
      col(Math.cos(a) * r * 0.65, Math.sin(a) * r * 0.65, r * 0.42, c.h * (0.3 + B.rng() * 0.45));
    }
    if (c.solid !== false) B.collider(c.x, y, c.z, r * 1.7, c.h, r * 1.7);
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
      shardHex: (data.crystals || []).length ? [...new Set(data.crystals.map(c => hex(c.color)))] : undefined,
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
