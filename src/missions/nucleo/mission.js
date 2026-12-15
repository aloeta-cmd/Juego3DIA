// Misión 4 (final) "El Corazón Primordial":
//  1. Rompe los 4 sellos de cristal
//  2. Derrota a la Soberana de Sal (3 fases)
//  3. Escapa antes del derrumbe: gancho a la repisa norte
import * as THREE from 'three';
import { lathe } from '../../engine/organic.js';
import { Sovereign } from './boss.js';
import { MissionBase, count } from '../../engine/mission.js';
import { Breakable } from '../../engine/bossPart.js';
import { release } from '../../engine/dispose.js';
import { crystalMat, glowMat, rodGeometry } from '../../engine/materials.js';
import { DIRECTORS } from '../../content/index.js';

const ESCAPE_TIME = 45;
const _v = new THREE.Vector3();

class Seal extends Breakable {
  constructor(mission, pos) {
    super(new THREE.Vector3(pos.x, 2.6, pos.z), 1.4, 260 * (mission.game.diff?.hp ?? 1), 0x7fe8ff, s => mission.onSealBroken(s));
    this.pos = pos;
    this.mat = crystalMat(0xc8f4ff, 0x40c8ff, 1, { roughness: 0.15 });
    this.group = new THREE.Group();
    this.group.position.copy(pos);
    this.mesh = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), this.mat);
    this.mesh.scale.y = 2;
    this.mesh.position.y = 2.6;
    this.mesh.castShadow = true;
    const base = new THREE.Mesh(
      lathe([[1.95, -0.4], [1.75, -0.22], [1.5, -0.16], [1.4, 0.14], [1.05, 0.24], [0.9, 0.4], [0, 0.4]], 9, 0.12, 3), // prettier-ignore
      new THREE.MeshStandardMaterial({ color: 0x48305a, flatShading: true }),
    );
    base.position.y = 0.4;
    // haz hacia la Soberana
    this.link = new THREE.Mesh(rodGeometry(0.06), glowMat(0x9fe8ff, 0.5));
    this.link.position.y = 2.6;
    this.group.add(this.mesh, base, this.link);
    this.group.updateMatrixWorld(true);
    this.link.lookAt(0, 9, 0);
    this.link.scale.set(1, 1, Math.hypot(pos.x, pos.z, 6.4));
    mission.game.scene.add(this.group);
  }
  update(dt) {
    if (!this.alive) return;
    this.fade(dt);
    this.mat.emissiveIntensity = 1 + Math.sin(performance.now() * 0.005) * 0.3 + this.flash * 3;
    this.mesh.rotation.y += dt;
  }
}

export class CoreMission extends MissionBase {
  constructor(game) {
    super(game, DIRECTORS.nucleo);
    this.makeBeam(0x7fe0c0, 30);
    this.seals = [];
  }

  get bossName() {
    return 'LA SOBERANA DE SAL';
  }
  get winText() {
    return 'El Corazón Primordial se apaga. La salina vuelve a ser solo sal.';
  }
  get sealsBroken() {
    return count(this.seals, 'alive', false);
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
    return this.phase === 'seals' ? this.seals : null;
  }

  dispose() {
    super.dispose();
    this.clearSeals();
  }
  clearSeals() {
    release(...this.seals.map(s => s.group));
    this.seals = [];
  }

  reset() {
    const g = this.game;
    this.clearSeals();
    this.seals = this.L.seals.map(p => new Seal(this, p));
    this.clearBoss();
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
    const out = this.clearMarks();
    if (this.phase === 'seals')
      for (const s of this.seals) {
        if (s.alive) this.mark(s.pos, 5, 'Sello', 'boss');
      }
    else if (this.phase === 'boss' && this.boss) this.mark(this.boss.pivot.getWorldPosition(_v), 6, 'Soberana', 'boss');
    else if (this.phase === 'escape') this.mark(this.L.exit, 2, 'Salida', 'exit');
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
    this.director(dt, { step: this.phase === 'seals' ? this.sealsBroken : 0, far: 14, jitter: 2 });
  }

  onSealBroken(s) {
    const g = this.game;
    g.effects.burst(s.pos.clone().setY(2.6), _v.set(0, 1, 0), 50, 0x9fe8ff, 8, 1.2, 2);
    g.effects.explosion?.(s.pos.clone().setY(2.6), 6);
    g.sound.explosion?.(0.8);
    g.sound.kill();
    release(s.group);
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
}
