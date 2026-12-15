// Misión 4 (final) "El Corazón Primordial":
//  1. Rompe los 4 sellos de cristal
//  2. Derrota a la Soberana de Sal (3 fases)
//  3. Escapa antes del derrumbe: gancho a la repisa norte
import * as THREE from 'three';
import { lathe } from '../../engine/organic.js';
import { Sovereign } from './boss.js';
import { lineOfSight } from '../../engine/physics.js';
import { jitterSpawn } from '../../engine/levelcheck.js';
import { DIRECTORS } from '../../content/index.js';

const ESCAPE_TIME = 45;
const PHASES = DIRECTORS.nucleo; // tabla de aparición en src/content/directors.json
const _v = new THREE.Vector3();

class Seal {
  constructor(mission, pos) {
    this.mission = mission;
    this.pos = pos.clone();
    this.hp = this.maxHp = 260 * (mission.game.diff?.hp ?? 1);
    this.alive = true;
    this.radius = 1.4;
    this.shardColor = 0x7fe8ff;
    this.flash = 0;
    this.mat = new THREE.MeshStandardMaterial({ color: 0xc8f4ff, emissive: 0x40c8ff, emissiveIntensity: 1, flatShading: true, roughness: 0.15 });
    this.group = new THREE.Group();
    this.group.position.copy(pos);
    this.mesh = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), this.mat);
    this.mesh.scale.y = 2;
    this.mesh.position.y = 2.6;
    this.mesh.castShadow = true;
    const base = new THREE.Mesh(
      lathe(
        [
          [1.95, -0.4],
          [1.75, -0.22],
          [1.5, -0.16],
          [1.4, 0.14],
          [1.05, 0.24],
          [0.9, 0.4],
          [0, 0.4],
        ],
        9,
        0.12,
        3,
      ),
      new THREE.MeshStandardMaterial({ color: 0x48305a, flatShading: true }),
    );
    base.position.y = 0.4;
    // haz hacia la Soberana
    this.link = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 1, 5, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.link.position.y = 2.6;
    this.group.add(this.mesh, base, this.link);
    this.group.updateMatrixWorld(true);
    this.link.lookAt(0, 9, 0);
    this.link.scale.set(1, 1, Math.hypot(pos.x, pos.z, 6.4));
    mission.game.scene.add(this.group);
  }
  hitTest(o, d, maxDist) {
    if (!this.alive) return null;
    _v.set(this.pos.x, 2.6, this.pos.z).sub(o);
    const b = _v.dot(d),
      c = _v.lengthSq() - this.radius * this.radius,
      disc = b * b - c;
    if (disc < 0) return null;
    const t = b - Math.sqrt(disc);
    return t >= 0 && t <= maxDist ? t : null;
  }
  damage(amount) {
    if (!this.alive) return false;
    this.hp -= amount;
    this.flash = 1;
    if (this.hp <= 0) {
      this.alive = false;
      this.mission.onSealBroken(this);
      return true;
    }
    return false;
  }
  update(dt) {
    if (!this.alive) return;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.mat.emissiveIntensity = 1 + Math.sin(performance.now() * 0.005) * 0.3 + this.flash * 3;
    this.mesh.rotation.y += dt;
  }
}

export class CoreMission {
  constructor(game) {
    this.game = game;
    this.L = game.level;
    this.objects = [];
    this.beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.9, 30, 12, 1, true).translate(0, 15, 0),
      new THREE.MeshBasicMaterial({
        color: 0x7fe0c0,
        transparent: true,
        opacity: 0.25,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      }),
    );
    this.beam.visible = false;
    game.scene.add(this.beam);
    this.objects.push(this.beam);
    this.seals = [];
  }

  get bossName() {
    return 'LA SOBERANA DE SAL';
  }
  get winText() {
    return 'El Corazón Primordial se apaga. La salina vuelve a ser solo sal.';
  }
  get sealsBroken() {
    return this.seals.filter(s => !s.alive).length;
  }
  enemyLevel() {
    return { seals: 4 + this.sealsBroken * 0.3, boss: 5, escape: 5 }[this.phase] ?? 5;
  }
  phaseName() {
    return { seals: 'Sellos', boss: 'Soberana de Sal', escape: 'Huida', done: 'Completa' }[this.phase];
  }
  intensity() {
    return { seals: 0.8, boss: 1, escape: 1, done: 0.3 }[this.phase] ?? 0.4;
  }
  targets() {
    return this.phase === 'seals' ? this.seals.filter(s => s.alive) : null;
  }

  dispose() {
    for (const o of this.objects) this.game.scene.remove(o);
    for (const s of this.seals) this.game.scene.remove(s.group);
    this.boss?.dispose();
  }

  reset() {
    const g = this.game;
    for (const s of this.seals) g.scene.remove(s.group);
    this.seals = this.L.seals.map(p => new Seal(this, p));
    this.boss?.dispose();
    this.boss = null;
    this.phase = 'seals';
    this.escape = 0;
    this.debrisT = 0;
    this.spawnT = 3;
    this.elapsed = 0;
    this.useTarget = null;
    this.beam.visible = false;
    // la Soberana ya flota en el centro, dormida tras sus sellos
    this.boss = new Sovereign(g, 1);
    this.boss.activate();
    this.boss.active = false; // sin atacar hasta romper los sellos
    this.announce();
  }

  announce() {
    const hook = this.game.touchMode ? 'el botón de gancho' : this.game.padMode ? 'RB' : 'clic derecho o G';
    const t = {
      seals: ['Rompe los 4 sellos', 'Alimentan a la Soberana. Mientras sigan en pie, es intocable'],
      boss: ['Derrota a la Soberana de Sal', 'Solo puedes herirla cuando desciende y expone su corazón'],
      escape: ['¡Escapa del derrumbe!', `Engánchate (${hook}) al anclaje sobre la repisa norte`],
    }[this.phase];
    if (!t) return;
    this.game.hud.banner(t[0], t[1], 4);
    this.game.sound.waveStart();
  }

  markers() {
    const out = [];
    const m = (p, dy, label, kind) => out.push({ pos: new THREE.Vector3(p.x, p.y + dy, p.z), label, kind });
    if (this.phase === 'seals')
      for (const s of this.seals) {
        if (s.alive) m(s.pos, 5, 'Sello', 'boss');
      }
    else if (this.phase === 'boss' && this.boss) m(this.boss.pivot.getWorldPosition(new THREE.Vector3()), 6, 'Soberana', 'boss');
    else if (this.phase === 'escape') m(this.L.exit, 2, 'Salida', 'exit');
    return out;
  }

  objectiveText() {
    switch (this.phase) {
      case 'seals':
        return { title: 'Rompe los sellos', detail: `${this.sealsBroken} / 4 rotos`, progress: this.sealsBroken / 4 };
      case 'boss': {
        const b = this.boss;
        return {
          title: 'Derrota a la Soberana de Sal',
          detail: b?.exposed ? '¡Corazón expuesto!' : `Fase ${b?.phase ?? 1} de 3`,
          progress: b ? 1 - b.hpFrac : 0,
          boss: true,
        };
      }
      case 'escape':
        return {
          title: '¡Escapa del derrumbe!',
          detail: `${Math.ceil(ESCAPE_TIME - this.escape)} s`,
          progress: this.escape / ESCAPE_TIME,
          warn: ESCAPE_TIME - this.escape < 15,
        };
      default:
        return { title: 'Campaña completada', detail: '', progress: 1 };
    }
  }

  update(dt) {
    const g = this.game,
      P = g.player;
    this.elapsed += dt;
    for (const s of this.seals) s.update(dt);
    if (this.boss && !this.boss.active && this.phase === 'seals') {
      // dormida: flota y gira despacio
      const b = this.boss;
      b.t += dt;
      b.pivot.position.y = THREE.MathUtils.lerp(b.pivot.position.y, 9, dt);
      b.pivot.rotation.y += dt * 0.15;
      b.rings.forEach((r, i) => (r.rotation.z += dt * 0.2 * (i % 2 ? -1 : 1)));
    }
    if (this.phase === 'boss') this.boss?.update(dt);
    if (this.phase === 'escape') {
      this.escape += dt;
      this.beam.visible = true;
      this.beam.position.copy(this.L.exit);
      // derrumbe: temblor, cristales que caen y estruendos
      P.shake = Math.min(1, (P.shake || 0) + dt * 0.8);
      this.debrisT -= dt;
      if (this.debrisT <= 0) {
        this.debrisT = 0.35;
        const a = Math.random() * Math.PI * 2,
          r = Math.random() * 28;
        const at = new THREE.Vector3(Math.cos(a) * r, 0.3, Math.sin(a) * r);
        g.effects.burst(at, _v.set(0, 1, 0), 10, Math.random() < 0.5 ? 0xffb0e8 : 0x9f7fff, 5, 0.9, 1.6);
        if (Math.random() < 0.3) g.sound.land(30);
        if (Math.hypot(P.pos.x - at.x, P.pos.z - at.z) < 2 && P.pos.y < 1) P.damage(8, at);
      }
      if (Math.abs(P.pos.y - this.L.exit.y) < 1.5 && Math.hypot(P.pos.x - this.L.exit.x, P.pos.z - this.L.exit.z) < 4.5 && P.alive) {
        this.phase = 'done';
        g.victory();
      } else if (this.escape >= ESCAPE_TIME && P.alive) {
        g.hud.toast('La caverna se derrumbó', 'warn', 3);
        P.damage(9999);
      }
    }
    this.director(dt);
  }

  onSealBroken(s) {
    const g = this.game;
    g.effects.burst(s.pos.clone().setY(2.6), _v.set(0, 1, 0), 50, 0x9fe8ff, 8, 1.2, 2);
    g.effects.explosion?.(s.pos.clone().setY(2.6), 6);
    g.sound.explosion?.(0.8);
    g.sound.kill();
    g.scene.remove(s.group);
    g.score(500);
    g.pickups.spawn('ammo', s.pos.clone());
    g.hud.toast(`Sello roto (${this.sealsBroken}/4)`, 'good', 2);
    if (this.sealsBroken === 4) {
      this.phase = 'boss';
      g.weapon.addAmmoPack(2);
      for (const p of this.L.seals) g.pickups.spawn(Math.random() < 0.5 ? 'health' : 'ammo', p.clone().multiplyScalar(0.7), { fixed: true });
      this.boss.active = true;
      this.boss.state = 'intro';
      this.boss.stateT = 2;
      this.announce();
    }
  }

  onBossKilled() {
    const g = this.game;
    g.score(5000);
    g.sound.waveClear();
    // limpia a los esbirros: la Soberana arrastra a los demás al caer
    for (const e of g.enemies) if (e.alive) e.damage(9999, e.center.clone(), new THREE.Vector3(0, -1, 0), true);
    this.phase = 'escape';
    this.announce();
  }

  director(dt) {
    const g = this.game;
    const ph = PHASES[this.phase];
    if (!ph) return;
    const alive = g.enemies.filter(e => e.alive).length;
    const idx = this.phase === 'seals' ? this.sealsBroken : 0;
    const maxAlive = ph.maxAlive[Math.min(ph.maxAlive.length - 1, idx)] * g.quality.enemyScale * (g.diff?.count ?? 1);
    this.spawnT -= dt;
    if (this.spawnT > 0 || alive >= maxAlive) return;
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
    const P = g.player.pos;
    const cands = this.L.spawns
      .map(s => ({ s, d: s.distanceTo(P) }))
      .filter(c => c.d > 14)
      .map(c => ({ ...c, seen: lineOfSight(this.L.boxes, new THREE.Vector3(c.s.x, 1.5, c.s.z), g.camera.position) }))
      .sort((a, b) => a.seen - b.seen || a.d - b.d)
      .slice(0, 4);
    if (!cands.length) return;
    const c = cands[Math.floor(Math.random() * cands.length)].s;
    g.spawnEnemy(kind, jitterSpawn(g.level, c, 2), { hunt: true });
  }
}
