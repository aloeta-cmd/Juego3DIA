// Base común de las misiones: objetos propios y su liberación, haz y anillos de
// objetivo, marcadores del HUD, director de aparición y suministros.
import * as THREE from 'three';
import { lineOfSight } from './physics.js';
import { jitterSpawn } from './levelcheck.js';
import { release } from './dispose.js';
import { glowMat } from './materials.js';

const _eye = new THREE.Vector3();

/** Cuántos elementos tienen `key` a verdadero (o a falso con want = false). */
export function count(list, key, want = true) {
  let n = 0;
  for (const o of list) if (!!o[key] === want) n++;
  return n;
}

export class MissionBase {
  /** @param phases tabla de aparición por fase (src/content/directors.json) */
  constructor(game, phases = {}) {
    this.game = game;
    this.L = game.level;
    this.phases = phases;
    this.objects = [];
    this.marks = [];
    this.boss = null;
  }

  /** Añade a la escena objetos que viven tanto como la misión. */
  own(...objs) {
    this.game.scene.add(...objs);
    this.objects.push(...objs);
  }

  dispose() {
    release(...this.objects);
    this.objects.length = 0;
    this.clearBoss();
  }

  clearBoss() {
    this.boss?.dispose();
    this.boss = null;
  }

  get alive() {
    return count(this.game.enemies, 'alive');
  }

  /** El elemento pendiente más cercano al jugador: el que aún no tiene `key` igual a `done`. */
  nearest(list, key, done = true) {
    const P = this.game.player.pos;
    let best = null,
      bd = Infinity;
    for (const o of list) {
      if (!!o[key] === done) continue;
      const d = o.pos.distanceToSquared(P);
      if (d < bd) {
        bd = d;
        best = o;
      }
    }
    return best;
  }

  // ---------- Señales en el mundo ----------
  /** Haz de luz vertical sobre el objetivo. */
  makeBeam(color, h = 60) {
    this.beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.9, h, 12, 1, true).translate(0, h / 2, 0),
      glowMat(color, 0.25, { side: THREE.DoubleSide, fog: false }),
    );
    this.beam.visible = false;
    this.own(this.beam);
  }

  /** El haz late y se atenúa de cerca para no tapar la vista. */
  pulseBeam() {
    const P = this.game.player.pos,
      at = this.beam.position;
    this.beam.material.opacity = (0.25 + Math.sin(this.elapsed * 3) * 0.08) * Math.min(1, Math.max(0.15, (Math.hypot(P.x - at.x, P.z - at.z) - 2) / 14));
  }

  /** Anillo en el suelo; `fill` lo rellena y `ticks` le pone estacas. */
  makeRing(r, color, { seg = 48, fill = true, ticks = 0 } = {}) {
    const g = new THREE.Group();
    const mat = (opacity, extra) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, ...extra });
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.18, r, seg).rotateX(-Math.PI / 2), mat(0.7, { side: THREE.DoubleSide, forceSinglePass: true }));
    const tickGeo = ticks && new THREE.BoxGeometry(0.12, 0.6, 0.12);
    for (let i = 0; i < ticks; i++) {
      const a = (i / ticks) * Math.PI * 2;
      const tick = new THREE.Mesh(tickGeo, ring.material);
      tick.position.set(Math.cos(a) * r, 0.3, Math.sin(a) * r);
      g.add(tick);
    }
    g.add(ring);
    if (fill) g.add(new THREE.Mesh(new THREE.CircleGeometry(r, seg).rotateX(-Math.PI / 2), mat(0.12)));
    g.visible = false;
    this.own(g);
    return g;
  }

  // ---------- Marcadores del HUD: [{ pos, label, kind }] ----------
  // Se piden en cada fotograma: los objetos se reutilizan de una llamada a otra.
  clearMarks() {
    this.marks.length = 0;
    return this.marks;
  }
  mark(p, dy, label, kind) {
    const m = ((this.markPool ??= [])[this.marks.length] ??= { pos: new THREE.Vector3() });
    m.pos.set(p.x, p.y + dy, p.z);
    m.label = label;
    m.kind = kind;
    this.marks.push(m);
  }

  // ---------- Director de aparición ----------
  /**
   * Mantiene la presión de la fase actual. `step` es el progreso dentro de la fase (sube el
   * máximo de enemigos), `far` la distancia mínima al jugador y `twist` puede cambiar el tipo.
   */
  director(dt, { step = 0, far = 16, jitter = 3, twist = k => k } = {}) {
    const g = this.game;
    const ph = this.phases[this.phase];
    if (!ph) return;
    const maxAlive = ph.maxAlive[Math.min(ph.maxAlive.length - 1, step)] * g.quality.enemyScale * (g.diff?.count ?? 1);
    this.spawnT -= dt;
    if (this.spawnT > 0 || this.alive >= maxAlive) return;
    this.spawnT = ph.interval * (0.7 + Math.random() * 0.6);
    let r = Math.random(),
      kind = 'esquirla';
    for (const k in ph.mix) {
      r -= ph.mix[k];
      if (r <= 0) {
        kind = k;
        break;
      }
    }
    kind = twist(kind);
    const p = this.pickSpawn({ far, jitter });
    if (p) g.spawnEnemy(kind, p, { hunt: true });
  }

  /** Punto de aparición cercano pero lejos de la vista: prefiere los que el jugador no ve. */
  pickSpawn({ far = 16, best = 4, jitter = 3 } = {}) {
    const g = this.game;
    const cands = this.L.spawns
      .map(s => ({ s, d: s.distanceTo(g.player.pos) }))
      .filter(c => c.d > far)
      .map(c => ({ ...c, seen: lineOfSight(this.L.boxes, _eye.set(c.s.x, 1.5, c.s.z), g.camera.position) }))
      .sort((a, b) => a.seen - b.seen || a.d - b.d)
      .slice(0, best);
    return cands.length ? jitterSpawn(g.level, cands[Math.floor(Math.random() * cands.length)].s, jitter) : null;
  }

  /** Munición para todas las armas y cajas alrededor de un punto: [[dx, dz, tipo], …]. */
  supplies(center, list, packs = 2.5) {
    const g = this.game;
    g.weapon.addAmmoPack(packs);
    g.hud.toast('Suministros: munición para todas las armas', 'ammo', 2.5);
    for (const [dx, dz, k] of list) g.pickups.spawn(k, new THREE.Vector3(center.x + dx, 0, center.z + dz), { fixed: true });
  }
}
