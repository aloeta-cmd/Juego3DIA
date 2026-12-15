// Misión 2 "Tormenta en la Refinería":
//  1. Recupera 4 celdas de tormenta
//  2. Destruye las 3 colmenas de cristal (generan enemigos)
//  3. Sube a la torre y enciende el faro (mantener E)
//  4. Resiste hasta que el faro despeje la tormenta
//  5. Derrota al Coloso de Sal
//  6. Escapa por el portón norte
import * as THREE from 'three';
import { Colossus } from './boss.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MissionBase, count } from '../../engine/mission.js';
import { Breakable } from '../../engine/bossPart.js';
import { release } from '../../engine/dispose.js';
import { crystalMat, glowMat } from '../../engine/materials.js';
import { DIRECTORS } from '../../content/index.js';

const SURVIVE_TIME = 40,
  BEACON_TIME = 3;

const _v = new THREE.Vector3();

// Colmena: cúmulo de cristal destructible que pare Esquirlas
class Hive extends Breakable {
  constructor(mission, pos) {
    super(new THREE.Vector3(pos.x, pos.y + 1.3, pos.z), 1.6, 320, 0xffa0d0, h => mission.onHiveDestroyed(h));
    this.mission = mission;
    this.pos = pos;
    this.spawnT = 4 + Math.random() * 4;
    this.mat = crystalMat(0xffb0d8, 0xff3f9f, 0.8, { roughness: 0.2 });
    this.group = new THREE.Group();
    this.group.position.copy(pos);
    for (let i = 0; i < 9; i++) {
      const h = 1.4 + Math.random() * 2.4;
      const m = new THREE.Mesh(new THREE.ConeGeometry(0.3 + Math.random() * 0.3, h, 5), this.mat);
      const a = Math.random() * Math.PI * 2,
        r = Math.random() * 1.1;
      m.position.set(Math.cos(a) * r, h / 2 - 0.1, Math.sin(a) * r);
      m.rotation.set((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6);
      m.castShadow = true;
      this.group.add(m);
    }
    this.mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 0), this.mat);
    this.mesh.position.y = 1.3;
    this.group.add(this.mesh);
    mission.game.scene.add(this.group);
  }
  update(dt) {
    if (!this.alive) return;
    const g = this.mission.game;
    this.fade(dt);
    this.mat.emissiveIntensity = 0.8 + Math.sin(performance.now() * 0.004) * 0.3 + this.flash * 3;
    this.mesh.rotation.y += dt;
    this.spawnT -= dt;
    if (this.spawnT <= 0 && this.mission.phase === 'hives' && this.mission.alive < 14) {
      this.spawnT = 9 + Math.random() * 4;
      const a = Math.random() * Math.PI * 2;
      g.spawnEnemy('esquirla', _v.set(this.pos.x + Math.cos(a) * 2.5, 0, this.pos.z + Math.sin(a) * 2.5), { hunt: true });
    }
  }
}

export class StormMission extends MissionBase {
  constructor(game) {
    super(game, DIRECTORS.refineria);
    const L = this.L;
    // celdas de tormenta: un cristal que gira entre dos tapas
    const coreGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.7, 6),
      coreMat = crystalMat(0xc8f4ff, 0x40c8ff, 2);
    const capGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.1, 6),
      capMat = new THREE.MeshStandardMaterial({ color: 0x40444e, metalness: 0.6, roughness: 0.4 });
    const caps = mergeGeometries([capGeo.clone().translate(0, 1.2, 0), capGeo.translate(0, 0.42, 0)]);
    this.cellObjs = L.cells.map(pos => {
      const group = new THREE.Group();
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.y = 0.8;
      group.add(core, new THREE.Mesh(caps, capMat));
      group.position.copy(pos);
      this.own(group);
      return { pos, group, core, taken: false };
    });
    // faro
    this.beaconLight = new THREE.Group();
    this.lampMat = new THREE.MeshStandardMaterial({ color: 0x404450, emissive: 0x000000, flatShading: true });
    const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0), this.lampMat);
    this.beamCone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 4, 40, 12, 1, true).translate(0, 20, 0).rotateZ(Math.PI / 2),
      glowMat(0xfff2c8, 0.12, { side: THREE.DoubleSide, fog: false }),
    );
    lamp.position.y = this.beamCone.position.y = 2;
    this.beamCone.visible = false;
    this.beaconLight.add(lamp, this.beamCone);
    this.beaconLight.position.copy(L.beacon);
    this.own(this.beaconLight);
    this.makeBeam(0x7fe0ff);
    this.extractRing = this.makeRing(3.5, 0x7fe0c0);
    this.hives = [];
  }

  get bossName() {
    return 'COLOSO DE SAL';
  }
  get winText() {
    return 'El faro parte la tormenta. El Coloso es ahora un montón de sal.';
  }

  enemyLevel() {
    return { cells: 2 + this.cellsTaken * 0.3, hives: 3, beacon: 3.2, survive: 3.5, boss: 4, extract: 4.5 }[this.phase] ?? 3;
  }
  phaseName() {
    return {
      cells: 'Celdas de tormenta',
      hives: 'Colmenas',
      beacon: 'Faro',
      survive: 'Resistencia',
      boss: 'Coloso de Sal',
      extract: 'Escape',
      done: 'Completa',
    }[this.phase];
  }
  intensity() {
    return { cells: 0.6, hives: 0.7, beacon: 0.8, survive: 1, boss: 1, extract: 0.95, done: 0.3 }[this.phase] ?? 0.3;
  }
  get cellsTaken() {
    return count(this.cellObjs, 'taken');
  }
  targets() {
    return this.phase === 'hives' ? this.hives : null;
  }

  dispose() {
    super.dispose();
    this.clearHives();
  }
  clearHives() {
    release(...this.hives.map(h => h.group));
    this.hives = [];
  }

  reset() {
    const g = this.game;
    for (const c of this.cellObjs) {
      c.taken = false;
      c.group.visible = true;
    }
    this.clearHives();
    this.clearBoss();
    this.phase = 'cells';
    this.beaconProg = 0;
    this.survive = 0;
    this.spawnT = 3;
    this.elapsed = 0;
    this.useTarget = null;
    this.lampMat.emissive.set(0x000000);
    this.beamCone.visible = false;
    this.extractRing.visible = false;
    this.beam.visible = false;
    this.announce();
    // patrullas iniciales en la tormenta
    for (const [x, z] of [
      [-16, 30],
      [18, 26],
      [-24, -10],
      [26, -14],
      [0, -26],
      [-40, 20],
      [40, -2],
      [10, -44],
    ]) {
      const r = Math.random();
      g.spawnEnemy(r < 0.6 ? 'esquirla' : r < 0.8 ? 'prisma' : 'espejismo', new THREE.Vector3(x, 0, z), { patrolForever: true });
    }
  }

  announce() {
    const use = this.game.touchMode ? 'Usar' : 'E';
    const t = {
      cells: ['Recupera las celdas de tormenta', 'Hay 4 repartidas por la refinería. La tormenta reduce la visibilidad'],
      hives: ['Destruye las colmenas de cristal', 'Mientras sigan en pie, seguirán pariendo Esquirlas'],
      beacon: ['Enciende el faro', `Sube a la torre central y mantén ${use}`],
      survive: ['Resiste', 'El faro necesita tiempo para partir la tormenta'],
      boss: ['Derrota al Coloso de Sal', 'Salta su onda de choque. Rompe sus ampollas y luego el núcleo'],
      extract: ['Escapa por el portón norte', 'La salida está abierta'],
    }[this.phase];
    if (!t) return;
    this.game.hud.banner(t[0], t[1]);
    this.game.sound.waveStart();
  }

  markers() {
    const out = this.clearMarks();
    if (this.phase === 'cells')
      for (const c of this.cellObjs) {
        if (!c.taken) this.mark(c.pos, 1.8, 'Celda', 'obj');
      }
    else if (this.phase === 'hives')
      for (const h of this.hives) {
        if (h.alive) this.mark(h.pos, 4, 'Colmena', 'boss');
      }
    else if (this.phase === 'beacon' || this.phase === 'survive') this.mark(this.L.beacon, 3, this.phase === 'beacon' ? 'Faro' : 'Resistir', 'obj');
    else if (this.phase === 'boss' && this.boss) this.mark(this.boss.pos, 9, 'Coloso', 'boss');
    else if (this.phase === 'extract') this.mark(this.L.extract, 2, 'Salida', 'exit');
    return out;
  }

  objectiveText() {
    switch (this.phase) {
      case 'cells':
        return { title: 'Recupera las celdas de tormenta', detail: `${this.cellsTaken} / 4 recuperadas`, progress: this.cellsTaken / 4 };
      case 'hives': {
        const n = count(this.hives, 'alive', false);
        return { title: 'Destruye las colmenas de cristal', detail: `${n} / 3 destruidas`, progress: n / 3 };
      }
      case 'beacon':
        return {
          title: 'Enciende el faro',
          detail: this.onTower() ? 'Mantén pulsado junto al faro' : 'Sube a la torre central',
          progress: this.beaconProg / BEACON_TIME,
        };
      case 'survive':
        return { title: 'Resiste la tormenta', detail: `${Math.ceil(SURVIVE_TIME - this.survive)} s`, progress: this.survive / SURVIVE_TIME };
      case 'boss': {
        const b = this.boss;
        return {
          title: 'Derrota al Coloso de Sal',
          detail: b?.shieldsUp ? `Ampollas: ${b.shieldsLeft}` : 'Núcleo expuesto',
          progress: b ? 1 - b.hpFrac : 0,
          boss: true,
        };
      }
      case 'extract':
        return { title: 'Escapa por el portón norte', detail: `${Math.round(this.game.player.pos.distanceTo(this.L.extract))} m`, progress: 0 };
      default:
        return { title: 'Misión cumplida', detail: '', progress: 1 };
    }
  }

  onTower() {
    const P = this.game.player.pos;
    return P.y > this.L.beacon.y - 0.5 && Math.hypot(P.x - this.L.beacon.x, P.z - this.L.beacon.z) < 4.5;
  }

  update(dt, input) {
    const g = this.game,
      P = g.player;
    this.elapsed += dt;
    this.useTarget = null;
    for (const c of this.cellObjs)
      if (!c.taken) {
        c.core.rotation.y += dt * 2;
        c.group.position.y = c.pos.y + Math.sin(this.elapsed * 2 + c.pos.x) * 0.1;
      }
    for (const h of this.hives) h.update(dt);
    this.pulseBeam();

    if (this.phase === 'cells') {
      const near = this.nearest(this.cellObjs, 'taken');
      for (const c of this.cellObjs)
        if (!c.taken && Math.hypot(P.pos.x - c.pos.x, P.pos.z - c.pos.z) < 1.4 && Math.abs(P.pos.y - c.pos.y) < 1.5 && P.alive) this.takeCell(c);
      if (near) {
        this.beam.visible = true;
        this.beam.position.set(near.pos.x, 0, near.pos.z);
      }
    } else if (this.phase === 'hives') {
      const h = this.nearest(this.hives, 'alive', false);
      if (h) {
        this.beam.visible = true;
        this.beam.position.set(h.pos.x, 0, h.pos.z);
      }
    } else if (this.phase === 'beacon') {
      this.beam.position.copy(this.L.beacon);
      const close = this.onTower() && Math.hypot(P.pos.x - this.L.beacon.x, P.pos.z - this.L.beacon.z) < 2.6;
      if (close && P.alive) {
        this.useTarget = { progress: this.beaconProg / BEACON_TIME };
        if (input.use) {
          this.beaconProg += dt;
          this.lampMat.emissive.setRGB(this.beaconProg / BEACON_TIME, (this.beaconProg / BEACON_TIME) * 0.9, (0.5 * this.beaconProg) / BEACON_TIME);
          if (this.beaconProg >= BEACON_TIME) this.lightBeacon();
        } else this.beaconProg = Math.max(0, this.beaconProg - dt);
      }
    } else if (this.phase === 'survive') {
      this.beaconLight.rotation.y += dt * 1.4;
      this.survive += dt;
      if (this.survive >= SURVIVE_TIME) this.startBoss();
    } else if (this.phase === 'boss') {
      this.beaconLight.rotation.y += dt * 1.4;
      this.boss?.update(dt);
      if (this.boss) this.beam.position.set(this.boss.pos.x, 0, this.boss.pos.z);
    } else if (this.phase === 'extract') {
      this.beaconLight.rotation.y += dt * 1.4;
      this.extractRing.visible = true;
      this.extractRing.position.copy(this.L.extract).setY(0.05);
      this.extractRing.rotation.y += dt;
      this.beam.position.copy(this.L.extract);
      this.beam.material.color.set(0x7fe0c0);
      if (Math.hypot(P.pos.x - this.L.extract.x, P.pos.z - this.L.extract.z) < 3.5 && P.alive) {
        this.phase = 'done';
        g.victory();
      }
    }
    this.director(dt, { step: this.phase === 'cells' ? this.cellsTaken : 0 });
  }

  takeCell(c) {
    const g = this.game;
    c.taken = true;
    c.group.visible = false;
    g.sound.pickup();
    g.sound.waveClear();
    g.score(250);
    g.hud.toast(`Celda recuperada (${this.cellsTaken}/4)`, 'good', 2);
    g.effects.burst(c.pos.clone().setY(1), _v.set(0, 1, 0), 20, 0x7fe0ff, 5, 0.8, 1.2);
    // un relámpago cae cerca y atrae Cristálidos
    for (const e of g.enemies) if (e.alive && e.pos.distanceTo(c.pos) < 30) e.alert();
    if (this.cellsTaken === 4) {
      this.phase = 'hives';
      this.hives = this.L.hives.map(p => new Hive(this, p));
      this.announce();
    }
  }

  onHiveDestroyed(h) {
    const g = this.game;
    g.effects.burst(h.pos.clone().setY(1.5), _v.set(0, 1, 0), 60, 0xffa0d0, 8, 1.3, 2.2);
    g.effects.explosion?.(h.pos.clone().setY(1.2), 5);
    g.sound.kill();
    g.sound.explosion?.(0.8);
    release(h.group);
    g.score(400);
    g.pickups.spawn('ammo', h.pos.clone());
    g.hud.toast('Colmena destruida', 'good', 2);
    if (!count(this.hives, 'alive')) {
      this.phase = 'beacon';
      this.announce();
    }
  }

  lightBeacon() {
    const g = this.game;
    this.phase = 'survive';
    this.lampMat.emissive.set(0xfff0c0);
    this.beamCone.visible = true;
    g.score(600);
    g.sound.waveClear();
    g.weapon.addAmmoPack(1.5);
    this.announce();
  }

  startBoss() {
    const g = this.game;
    g.score(1000);
    g.sound.waveClear();
    this.supplies(this.L.bossPlaza, [[-9, 0, 'ammo'], [9, 0, 'ammo'], [0, 9, 'health'], [-7, -7, 'ammo'], [7, -7, 'health']]); // prettier-ignore
    // el faro lanza un destello que aturde y daña a los Cristálidos cercanos
    for (const e of g.enemies) if (e.alive) e.damage(70, e.center.clone(), new THREE.Vector3(0, -1, 0), true);
    g.hud.toast('¡El destello del faro barre la refinería!', 'good', 2.5);
    this.phase = 'boss';
    this.boss = new Colossus(g, this.L.bossPlaza, 1);
    this.boss.activate();
    this.announce();
  }

  onBossKilled() {
    const g = this.game;
    g.score(3000);
    g.sound.waveClear();
    this.phase = 'extract';
    this.announce();
  }
}
