// Misión "Operación Salmuera": objetivos encadenados + director de aparición.
//  1. Activar 3 válvulas de bombeo (mantener E)
//  2. Defender la estación de bombeo mientras carga
//  3. Destruir el Corazón de Salmuera (jefe)
//  4. Llegar a la extracción
import * as THREE from 'three';
import { block, lathe } from '../../engine/organic.js';
import { Boss } from './boss.js';
import { lineOfSight } from '../../engine/physics.js';
import { jitterSpawn } from '../../engine/levelcheck.js';
import { DIRECTORS } from '../../content/index.js';

const VALVES = [
  { pos: new THREE.Vector3(-32, 0, 3.4), name: 'Válvula oeste', face: 0 },
  { pos: new THREE.Vector3(32, 0, -5.4), name: 'Válvula este', face: Math.PI },
  { pos: new THREE.Vector3(0, 0, -40.9), name: 'Válvula norte', face: Math.PI },
];
const DEFEND = { pos: new THREE.Vector3(0, 3, 0), radius: 4.6, time: 40 };
const BOSS_POS = new THREE.Vector3(-26, 0, -22);
const EXTRACT = { pos: new THREE.Vector3(0, 0, 43), radius: 3.2 };
const USE_TIME = 1.4;

// Parámetros del director por fase
const PHASES = DIRECTORS.salina; // tabla de aparición en src/content/directors.json

export class Mission {
  constructor(game) {
    this.game = game;
    this.valveObjs = VALVES.map(v => this.buildValve(v));
    this.beam = makeBeam(0xffb060);
    this.zoneRing = makeRing(DEFEND.radius, 0xffb060);
    this.extractRing = makeRing(EXTRACT.radius, 0x7fe0c0);
    game.scene.add(this.beam, this.zoneRing, this.extractRing);
  }

  get bossName() {
    return 'CORAZÓN DE SALMUERA';
  }
  get winText() {
    return 'La salina vuelve a bombear. Los Cristálidos se resquebrajan.';
  }

  enemyLevel() {
    return this.phase === 'valves' ? 1 + this.valvesDone * 0.5 : ({ defend: 2.5, boss: 3, extract: 3.5 }[this.phase] ?? 1);
  }

  phaseName() {
    return { valves: 'Válvulas', defend: 'Defensa', boss: 'Corazón de Salmuera', extract: 'Extracción', done: 'Completa' }[this.phase];
  }

  intensity() {
    return { valves: 0.5, defend: 1, boss: 1, extract: 0.9, done: 0.3 }[this.phase] ?? 0.2;
  }

  dispose() {
    const s = this.game.scene;
    for (const v of this.valveObjs) s.remove(v.group);
    s.remove(this.beam, this.zoneRing, this.extractRing);
    if (this.boss) s.remove(this.boss.group);
  }

  buildValve(v) {
    const g = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0x5d6470, roughness: 0.6, metalness: 0.4, flatShading: true });
    const lamp = new THREE.MeshStandardMaterial({ color: 0xff6a3a, emissive: 0xff4a1a, emissiveIntensity: 2 });
    const pipe = new THREE.Mesh(lathe([[0.34, 0], [0.3, 0.1], [0.17, 0.16], [0.16, 0.7], [0.24, 0.74], [0.24, 0.82], [0.16, 0.86], [0.15, 1.9], [0.23, 1.94], [0.23, 2.04], [0.14, 2.2], [0, 2.24]], 12), metal); // prettier-ignore
    const box = new THREE.Mesh(block(0.72, 0.74, 0.44, { bevel: 0.16, rough: 0.03, cell: 0.4 }), metal);
    box.position.y = 0.84;
    const wheel = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.05, 7, 20),
      new THREE.MeshStandardMaterial({ color: 0xe39a45, roughness: 0.5, flatShading: true }),
    );
    wheel.position.set(0, 1.25, -0.3);
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.74, 6).rotateZ(Math.PI / 2), wheel.material);
    const spoke2 = spoke.clone();
    spoke2.rotation.z = Math.PI / 2;
    wheel.add(spoke, spoke2);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), lamp);
    bulb.position.set(0, 1.7, -0.2);
    g.add(pipe, box, wheel, bulb);
    g.position.copy(v.pos);
    g.rotation.y = v.face;
    g.traverse(o => {
      if (o.isMesh) o.castShadow = true;
    });
    this.game.scene.add(g);
    return { ...v, group: g, wheel, lamp, done: false, progress: 0 };
  }

  reset() {
    const g = this.game;
    for (const v of this.valveObjs) {
      v.done = false;
      v.progress = 0;
      v.lamp.color.set(0xff6a3a);
      v.lamp.emissive.set(0xff4a1a);
      v.wheel.rotation.z = 0;
    }
    if (this.boss) {
      g.scene.remove(this.boss.group);
      this.boss = null;
    }
    this.phase = 'valves';
    this.defend = 0;
    this.spawnT = 2;
    this.elapsed = 0;
    this.useTarget = null;
    this.zoneRing.visible = false;
    this.extractRing.visible = false;
    this.beam.visible = false;
    this.announce();
    // patrullas iniciales: vigilan sin cazar hasta detectarte
    const patrols = [
      [-20, 10],
      [18, 6],
      [-8, -14],
      [24, -30],
      [-38, 30],
      [36, 34],
      [0, -26],
      [-40, -36],
    ];
    for (const [x, z] of patrols) g.spawnEnemy(Math.random() < 0.75 ? 'esquirla' : 'prisma', new THREE.Vector3(x, 0, z), { patrolForever: true });
  }

  get valvesDone() {
    return this.valveObjs.filter(v => v.done).length;
  }

  announce() {
    const h = this.game.hud;
    const t = {
      valves: ['Activa las válvulas de bombeo', `Encuentra las 3 válvulas en las naves y mantén ${this.game.touchMode ? 'Usar' : 'E'}`],
      defend: ['Defiende la estación de bombeo', 'Quédate en la plataforma central mientras carga'],
      boss: ['Destruye el Corazón de Salmuera', 'Rompe sus cristales escudo y luego el núcleo'],
      extract: ['Llega a la extracción', 'Corre a la zona verde del sur'],
    }[this.phase];
    h.banner(t[0], t[1]);
    this.game.sound.waveStart();
  }

  /** Marcadores para el HUD: [{pos, label, kind}] */
  markers() {
    const out = [];
    if (this.phase === 'valves') {
      for (const v of this.valveObjs) if (!v.done) out.push({ pos: _m(v.pos, 2.2), label: 'Válvula', kind: 'obj' });
    } else if (this.phase === 'defend') out.push({ pos: _m(DEFEND.pos, 2), label: 'Defender', kind: 'obj' });
    else if (this.phase === 'boss' && this.boss) out.push({ pos: _m(BOSS_POS, 6), label: 'Corazón', kind: 'boss' });
    else if (this.phase === 'extract') out.push({ pos: _m(EXTRACT.pos, 2), label: 'Extracción', kind: 'exit' });
    return out;
  }

  objectiveText() {
    switch (this.phase) {
      case 'valves':
        return { title: 'Activa las válvulas de bombeo', detail: `${this.valvesDone} / 3 activadas`, progress: this.valvesDone / 3 };
      case 'defend': {
        const inside = this.playerInZone();
        return {
          title: 'Defiende la estación de bombeo',
          detail: inside ? `Cargando… ${Math.floor((this.defend / DEFEND.time) * 100)}%` : '¡Vuelve a la plataforma!',
          progress: this.defend / DEFEND.time,
          warn: !inside,
        };
      }
      case 'boss': {
        const b = this.boss;
        return {
          title: 'Destruye el Corazón de Salmuera',
          detail: b?.shieldsUp ? `Cristales escudo: ${b.shieldsLeft}` : 'Núcleo expuesto',
          progress: b ? 1 - b.hpFrac : 0,
          boss: true,
        };
      }
      case 'extract':
        return { title: 'Llega a la extracción', detail: `${Math.round(this.game.player.pos.distanceTo(EXTRACT.pos))} m`, progress: 0 };
      default:
        return { title: 'Misión cumplida', detail: '', progress: 1 };
    }
  }

  playerInZone() {
    const P = this.game.player.pos;
    return Math.hypot(P.x - DEFEND.pos.x, P.z - DEFEND.pos.z) < DEFEND.radius + 0.4 && P.y > 2.5;
  }

  update(dt, input) {
    const g = this.game,
      P = g.player;
    this.elapsed += dt;
    this.beam.material.opacity =
      (0.25 + Math.sin(this.elapsed * 3) * 0.08) *
      Math.min(1, Math.max(0.15, (Math.hypot(P.pos.x - this.beam.position.x, P.pos.z - this.beam.position.z) - 2) / 14));

    // Interacción (válvulas)
    this.useTarget = null;
    if (this.phase === 'valves') {
      let near = null;
      for (const v of this.valveObjs) {
        if (v.done) continue;
        const d = Math.hypot(P.pos.x - v.pos.x, P.pos.z - v.pos.z);
        if (d < 2.3) near = v;
      }
      if (near && P.alive) {
        this.useTarget = near;
        if (input.use) {
          near.progress += dt / USE_TIME;
          near.wheel.rotation.z -= dt * 6;
          if (near.progress >= 1) this.completeValve(near);
        } else near.progress = Math.max(0, near.progress - dt);
      }
      // haz de luz en la válvula pendiente más cercana
      const pend = this.valveObjs.filter(v => !v.done);
      if (pend.length) {
        pend.sort((a, b) => a.pos.distanceToSquared(P.pos) - b.pos.distanceToSquared(P.pos));
        this.beam.position.set(pend[0].pos.x, 0, pend[0].pos.z);
        this.beam.visible = true;
      }
    } else if (this.phase === 'defend') {
      this.zoneRing.visible = true;
      this.zoneRing.position.copy(DEFEND.pos).setY(DEFEND.pos.y + 0.05);
      this.zoneRing.rotation.y += dt * 0.5;
      this.beam.position.copy(DEFEND.pos).setY(DEFEND.pos.y);
      if (this.playerInZone() && P.alive) this.defend += dt;
      if (this.defend >= DEFEND.time) {
        this.zoneRing.visible = false;
        g.score(1000);
        g.sound.waveClear();
        g.weapon.addAmmoPack(2.4);
        g.hud.toast('Suministros: munición para todas las armas', 'ammo', 2.5);
        // cajas de munición y un botiquín alrededor de la piscina del jefe
        for (const [dx, dz, k] of [
          [-10, 8, 'ammo'],
          [10, 8, 'ammo'],
          [-10, -8, 'ammo'],
          [10, -8, 'ammo'],
          [0, 9, 'health'],
        ]) {
          g.pickups.spawn(k, new THREE.Vector3(BOSS_POS.x + dx, 0, BOSS_POS.z + dz), { fixed: true });
        }
        this.phase = 'boss';
        this.boss = new Boss(g, BOSS_POS, g.difficulty);
        this.boss.activate();
        this.beam.position.copy(BOSS_POS);
        this.announce();
      }
    } else if (this.phase === 'boss') {
      this.boss?.update(dt);
    } else if (this.phase === 'extract') {
      this.extractRing.visible = true;
      this.extractRing.position.copy(EXTRACT.pos).setY(0.05);
      this.extractRing.rotation.y += dt;
      this.beam.position.copy(EXTRACT.pos);
      this.beam.material.color.set(0x7fe0c0);
      if (Math.hypot(P.pos.x - EXTRACT.pos.x, P.pos.z - EXTRACT.pos.z) < EXTRACT.radius && P.alive) {
        this.phase = 'done';
        g.victory();
      }
    }

    this.director(dt);
  }

  completeValve(v) {
    const g = this.game;
    v.done = true;
    v.lamp.color.set(0x7fe0c0);
    v.lamp.emissive.set(0x40d0a0);
    g.sound.waveClear();
    g.score(300);
    g.hud.toast(`${v.name} activada`, 'good', 2);
    // la actividad atrae a los Cristálidos cercanos
    for (const e of g.enemies) if (e.alive && e.pos.distanceTo(v.pos) < 30) e.alert();
    if (this.valvesDone === 2 && !g.weapon.state.launcher.owned) {
      // recompensa: el Lanzacargas aparece junto a la válvula
      g.pickups.spawn('launcher', new THREE.Vector3(v.pos.x, v.pos.y, v.pos.z + (v.face ? 1.2 : -1.2)), { fixed: true });
      g.hud.toast('¡Arma nueva junto a la válvula!', 'good', 3);
    }
    if (this.valvesDone === 3) {
      this.phase = 'defend';
      this.announce();
    }
  }

  onBossKilled() {
    const g = this.game;
    g.score(2500);
    g.sound.waveClear();
    this.phase = 'extract';
    this.announce();
  }

  director(dt) {
    const g = this.game;
    const ph = PHASES[this.phase];
    if (!ph) return;
    const alive = g.enemies.filter(e => e.alive).length;
    const maxAlive = ph.maxAlive[Math.min(ph.maxAlive.length - 1, this.phase === 'valves' ? this.valvesDone : 0)] * g.quality.enemyScale * (g.diff?.count ?? 1);
    this.spawnT -= dt;
    if (this.spawnT > 0 || alive >= maxAlive) return;
    this.spawnT = ph.interval * (0.7 + Math.random() * 0.6);
    // tipo según mezcla
    let r = Math.random(),
      kind = 'esquirla';
    for (const k in ph.mix) {
      r -= ph.mix[k];
      if (r <= 0) {
        kind = k;
        break;
      }
    }
    if (this.phase === 'valves' && this.valvesDone >= 1 && Math.random() < 0.12) kind = 'monolito';
    else if (this.phase === 'valves' && this.valvesDone >= 2 && Math.random() < 0.15) kind = 'espejismo';
    const p = this.pickSpawn();
    if (p) g.spawnEnemy(kind, p, { hunt: true });
  }

  pickSpawn() {
    const g = this.game,
      P = g.player.pos;
    const cands = g.level.spawns
      .map(s => ({ s, d: s.distanceTo(P) }))
      .filter(c => c.d > 18)
      .map(c => ({ ...c, seen: lineOfSight(g.level.boxes, _m(c.s, 1.5), g.camera.position) }));
    cands.sort((a, b) => a.seen - b.seen || a.d - b.d);
    const pool = cands.slice(0, 4);
    if (!pool.length) return null;
    const c = pool[Math.floor(Math.random() * pool.length)].s;
    return jitterSpawn(g.level, c);
  }
}

const _tmp = [];
let _ti = 0;
function _m(p, dy) {
  const v = _tmp[_ti] || (_tmp[_ti] = new THREE.Vector3());
  _ti = (_ti + 1) % 16;
  return v.set(p.x, p.y + dy, p.z);
}

function makeBeam(color) {
  const geo = new THREE.CylinderGeometry(0.5, 0.9, 60, 12, 1, true).translate(0, 30, 0);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.25,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.visible = false;
  return m;
}

function makeRing(r, color) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(r - 0.18, r, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide }),
  );
  const fill = new THREE.Mesh(
    new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.12, depthWrite: false }),
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 0.12), ring.material);
    tick.position.set(Math.cos(a) * r, 0.3, Math.sin(a) * r);
    g.add(tick);
  }
  g.add(ring, fill);
  g.visible = false;
  return g;
}
