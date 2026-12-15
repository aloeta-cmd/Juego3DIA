// El escenario orgánico (v1.7) no puede cambiar la jugabilidad: mismas colisiones que
// en la v1.6, sin trampas para el jugador, sin rincones incomunicados para la IA y
// dentro del presupuesto de triángulos y draw calls.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import before from './fixtures/colisiones-v16.json';
import arena from '../../src/content/levels/arena.json';
import { buildFromData } from '../../src/engine/levelFromData.js';
import { sanitizeLevel } from '../../src/engine/levelcheck.js';
import { NavField } from '../../src/engine/nav.js';
import { buildLevel } from '../../src/missions/salina/level.js';
import { buildRefineria } from '../../src/missions/refineria/level.js';
import { buildCavernas } from '../../src/missions/cavernas/level.js';
import { buildNucleo } from '../../src/missions/nucleo/level.js';

const LEVELS = {
  salina: buildLevel,
  refineria: buildRefineria,
  cavernas: buildCavernas,
  nucleo: buildNucleo,
  arena: (scene, q) => buildFromData(arena, scene, q),
};
// triángulos estáticos del nivel completo (sin contar la pasada de sombras) y mallas
const BUDGET = { alta: { tris: 110000, meshes: 32 }, baja: { tris: 60000, meshes: 30 } };
const R = 0.4,
  H = 1.8;

const build = (id, name) => {
  const scene = new THREE.Scene();
  return { scene, level: LEVELS[id](scene, { name, anisotropy: 1 }) };
};
const meshes = level => level.objects.flatMap(o => (o.isGroup ? o.children : [o]));
const tris = m => ((m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3) * (m.isInstancedMesh ? m.count : 1);

/** Grafo de sitios donde puede estar de pie el jugador (rejilla de 0,5 m) y pasos entre ellos. */
function walkGraph(level, rise) {
  const S = 0.5,
    N = 200;
  const cell = Array.from({ length: N * N }, () => []);
  const at = i => (i + 0.5) * S - 50;
  const ids = v => Math.max(0, Math.min(N - 1, Math.floor((v + 50) / S)));
  for (const b of level.boxes)
    for (let j = ids(b.min.z - R); j <= ids(b.max.z + R); j++)
      for (let i = ids(b.min.x - R); i <= ids(b.max.x + R); i++)
        if (at(i) + R > b.min.x && at(i) - R < b.max.x && at(j) + R > b.min.z && at(j) - R < b.max.z) cell[j * N + i].push(b);
  const free = (k, y) => !cell[k].some(b => y + H > b.min.y + 1e-3 && y < b.max.y - 1e-3);
  const nodes = [],
    by = new Map();
  for (let k = 0; k < N * N; k++)
    for (const y of new Set([0, ...cell[k].map(b => b.max.y)]))
      if (free(k, y)) {
        by.set(`${k}|${y.toFixed(2)}`, nodes.length);
        nodes.push({ k, y });
      }
  const standing = k => [...new Set([0, ...cell[k].map(b => b.max.y)])].filter(y => by.has(`${k}|${y.toFixed(2)}`));
  const next = nodes.map(({ k, y }) => {
    const out = [],
      i = k % N,
      j = (k / N) | 0;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      if (i + dx < 0 || j + dz < 0 || i + dx >= N || j + dz >= N) continue;
      const q = (j + dz) * N + i + dx;
      // sube hasta `rise` (con hueco sobre la cabeza) o cae sobre el primer apoyo
      const ups = standing(q).filter(h => h >= y && h - y <= rise && free(k, h));
      for (const h of ups) out.push(by.get(`${q}|${h.toFixed(2)}`));
      if (free(q, y)) {
        const down = standing(q).filter(h => h <= y);
        if (down.length) out.push(by.get(`${q}|${Math.max(...down).toFixed(2)}`));
      }
    }
    return out;
  });
  const start = p => {
    const k = ids(p.z) * N + ids(p.x);
    return by.get(`${k}|${Math.max(...standing(k).filter(h => h <= p.y + 0.1)).toFixed(2)}`);
  };
  return { nodes, next, start, at, N };
}
function flood(next, from) {
  const seen = new Uint8Array(next.length),
    todo = [from];
  seen[from] = 1;
  while (todo.length) for (const q of next[todo.pop()]) if (!seen[q]) (todo.push(q), (seen[q] = 1));
  return seen;
}

describe.each(Object.keys(LEVELS))('escenario: %s', id => {
  const { level } = build(id, 'alta');
  const boxes = level.boxes.map(b => [...b.min.toArray(), ...b.max.toArray(), b.nav === false ? 0 : 1]);

  it('conserva todas las colisiones de la v1.6', () => {
    const missing = before[id].filter(o => !boxes.some(b => b.every((v, i) => Math.abs(v - o[i]) < 0.02)));
    expect(missing).toEqual([]);
  });

  it('da la misma colisión en todas las calidades', () => {
    const low = build(id, 'baja').level.boxes.map(b => [...b.min.toArray(), ...b.max.toArray()]);
    expect(low).toEqual(boxes.map(b => b.slice(0, 6)));
  });

  it.each(['alta', 'baja'])('respeta el presupuesto en %s', name => {
    const list = meshes(build(id, name).level);
    const total = list.reduce((a, m) => a + tris(m), 0);
    expect(list.length).toBeLessThanOrEqual(BUDGET[name].meshes);
    expect(total).toBeLessThanOrEqual(BUDGET[name].tris);
    for (const m of list) expect(m.geometry.attributes.position.array.every(Number.isFinite)).toBe(true);
  });

  it('no deja al jugador atrapado en ningún rincón', () => {
    const g = walkGraph(level, 1.3);
    const from = g.start(level.playerStart);
    const go = flood(g.next, from);
    const back = g.next.map(() => []);
    g.next.forEach((l, i) => l.forEach(q => back[q].push(i)));
    const home = flood(back, from);
    const stuck = g.nodes.filter((n, i) => go[i] && !home[i]).map(n => [g.at(n.k % g.N), n.y, g.at((n.k / g.N) | 0)]);
    expect(go.reduce((a, b) => a + b)).toBeGreaterThan(4000);
    expect(stuck).toEqual([]);
  });

  it.runIf(id === 'cavernas')('cierra el pozo sin salida que había tras la escalinata en la v1.6', () => {
    const old = before[id].map(b => new THREE.Box3(new THREE.Vector3(...b.slice(0, 3)), new THREE.Vector3(...b.slice(3, 6))));
    const pit = new THREE.Vector3(-40, 0, -14);
    const reach = l => flood(walkGraph(l, 1.3).next, walkGraph(l, 1.3).start(pit)).reduce((a, b) => a + b);
    expect(reach({ boxes: old })).toBeLessThan(1000);
    expect(level.boxes.some(b => b.containsPoint(pit))).toBe(true);
  });

  it('la IA llega hasta el jugador desde cada punto de aparición a ras de suelo', () => {
    const l = { ...level, spawns: level.spawns, pickups: level.pickups };
    sanitizeLevel(l);
    const nav = new NavField(l);
    const ground = level.playerStart.y > 0.5 ? new THREE.Vector3(0, 0, 28) : level.playerStart;
    nav.compute([ground]);
    const lost = l.spawns.filter(s => s.y < 0.5 && !(nav.costAt(s) < 1e8) && !nav.dirAt(s, {}));
    expect(lost).toEqual([]);
  });
});
