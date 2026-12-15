// Misión "Operación Salmuera": objetivos encadenados + director de aparición.
//  1. Activar 3 válvulas de bombeo (mantener E)
//  2. Defender la estación de bombeo mientras carga
//  3. Destruir el Corazón de Salmuera (jefe)
//  4. Llegar a la extracción
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { block, lathe } from '../../engine/organic.js';
import { Boss } from './boss.js';
import { MissionBase, count } from '../../engine/mission.js';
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

export class Mission extends MissionBase {
  constructor(game) {
    super(game, DIRECTORS.salina);
    this.buildValves();
    this.makeBeam(0xffb060);
    this.zoneRing = this.makeRing(DEFEND.radius, 0xffb060, { ticks: 8 });
    this.extractRing = this.makeRing(EXTRACT.radius, 0x7fe0c0, { ticks: 8 });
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

  /** Las tres válvulas comparten geometría y materiales; solo el piloto es propio de cada una. */
  buildValves() {
    const plain = g => {
      if (g.index) g = g.toNonIndexed();
      for (const k in g.attributes) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      return g;
    };
    const metal = new THREE.MeshStandardMaterial({ color: 0x5d6470, roughness: 0.6, metalness: 0.4, flatShading: true });
    const amber = new THREE.MeshStandardMaterial({ color: 0xe39a45, roughness: 0.5, flatShading: true });
    const post = lathe([[0.34, 0], [0.3, 0.1], [0.17, 0.16], [0.16, 0.7], [0.24, 0.74], [0.24, 0.82], [0.16, 0.86], [0.15, 1.9], [0.23, 1.94], [0.23, 2.04], [0.14, 2.2], [0, 2.24]], 12); // prettier-ignore
    const box = block(0.72, 0.74, 0.44, { bevel: 0.16, rough: 0.03, cell: 0.4 }).translate(0, 0.84, 0);
    const spoke = new THREE.CylinderGeometry(0.03, 0.03, 0.74, 6).rotateZ(Math.PI / 2);
    const body = mergeGeometries([plain(post), plain(box)]);
    const rim = mergeGeometries([plain(new THREE.TorusGeometry(0.38, 0.05, 7, 20)), plain(spoke.clone()), plain(spoke.rotateZ(Math.PI / 2))]);
    const bulbGeo = new THREE.SphereGeometry(0.09, 8, 6);
    this.valveObjs = VALVES.map(v => {
      const group = new THREE.Group();
      const lamp = new THREE.MeshStandardMaterial({ color: 0xff6a3a, emissive: 0xff4a1a, emissiveIntensity: 2 });
      const wheel = new THREE.Mesh(rim, amber);
      wheel.position.set(0, 1.25, -0.3);
      const bulb = new THREE.Mesh(bulbGeo, lamp);
      bulb.position.set(0, 1.7, -0.2);
      group.add(new THREE.Mesh(body, metal), wheel, bulb);
      for (const m of group.children) m.castShadow = true;
      group.position.copy(v.pos);
      group.rotation.y = v.face;
      this.own(group);
      return { ...v, group, wheel, lamp, done: false, progress: 0 };
    });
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
    this.clearBoss();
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
    return count(this.valveObjs, 'done');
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

  markers() {
    const out = this.clearMarks();
    if (this.phase === 'valves') {
      for (const v of this.valveObjs) if (!v.done) this.mark(v.pos, 2.2, 'Válvula', 'obj');
    } else if (this.phase === 'defend') this.mark(DEFEND.pos, 2, 'Defender', 'obj');
    else if (this.phase === 'boss' && this.boss) this.mark(BOSS_POS, 6, 'Corazón', 'boss');
    else if (this.phase === 'extract') this.mark(EXTRACT.pos, 2, 'Extracción', 'exit');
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
    this.pulseBeam();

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
      const next = this.nearest(this.valveObjs, 'done');
      if (next) {
        this.beam.position.set(next.pos.x, 0, next.pos.z);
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
        // cajas de munición y un botiquín alrededor de la piscina del jefe
        this.supplies(BOSS_POS, [[-10, 8, 'ammo'], [10, 8, 'ammo'], [-10, -8, 'ammo'], [10, -8, 'ammo'], [0, 9, 'health']], 2.4); // prettier-ignore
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

    this.director(dt, { step: this.phase === 'valves' ? this.valvesDone : 0, far: 18, twist: k => this.twist(k) });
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

  /** Al avanzar con las válvulas se cuelan Monolitos y Espejismos que la tabla no trae. */
  twist(kind) {
    if (this.phase !== 'valves') return kind;
    if (this.valvesDone >= 1 && Math.random() < 0.12) return 'monolito';
    if (this.valvesDone >= 2 && Math.random() < 0.15) return 'espejismo';
    return kind;
  }
}
