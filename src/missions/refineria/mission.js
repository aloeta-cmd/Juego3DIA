// Misión 2 "Tormenta en la Refinería":
//  1. Recupera 4 celdas de tormenta
//  2. Destruye las 3 colmenas de cristal (generan enemigos)
//  3. Sube a la torre y enciende el faro (mantener E)
//  4. Resiste hasta que el faro despeje la tormenta
//  5. Derrota al Coloso de Sal
//  6. Escapa por el portón norte
import * as THREE from 'three';
import { Colossus } from './boss.js';
import { lineOfSight } from '../../engine/physics.js';
import { jitterSpawn } from '../../engine/levelcheck.js';
import { DIRECTORS } from '../../content/index.js';

const SURVIVE_TIME = 40,
  BEACON_TIME = 3;

const PHASES = DIRECTORS.refineria; // tabla de aparición en src/content/directors.json

const _v = new THREE.Vector3();

// Colmena: cúmulo de cristal destructible que pare Esquirlas
class Hive {
  constructor(mission, pos) {
    this.mission = mission;
    this.pos = pos.clone();
    this.maxHp = this.hp = 320;
    this.alive = true;
    this.radius = 1.6;
    this.shardColor = 0xffa0d0;
    this.spawnT = 4 + Math.random() * 4;
    this.mat = new THREE.MeshStandardMaterial({ color: 0xffb0d8, emissive: 0xff3f9f, emissiveIntensity: 0.8, flatShading: true, roughness: 0.2 });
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
    this.flash = 0;
  }
  hitTest(o, d, maxDist) {
    if (!this.alive) return null;
    _v.set(this.pos.x, this.pos.y + 1.3, this.pos.z).sub(o);
    const b = _v.dot(d);
    const c = _v.lengthSq() - this.radius * this.radius;
    const disc = b * b - c;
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
      this.mission.onHiveDestroyed(this);
      return true;
    }
    return false;
  }
  update(dt) {
    if (!this.alive) return;
    const g = this.mission.game;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.mat.emissiveIntensity = 0.8 + Math.sin(performance.now() * 0.004) * 0.3 + this.flash * 3;
    this.mesh.rotation.y += dt;
    this.spawnT -= dt;
    if (this.spawnT <= 0 && this.mission.phase === 'hives' && g.enemies.filter(e => e.alive).length < 14) {
      this.spawnT = 9 + Math.random() * 4;
      const a = Math.random() * Math.PI * 2;
      g.spawnEnemy('esquirla', _v.set(this.pos.x + Math.cos(a) * 2.5, 0, this.pos.z + Math.sin(a) * 2.5).clone(), { hunt: true });
    }
  }
}

export class StormMission {
  constructor(game) {
    this.game = game;
    const L = game.level;
    this.L = L;
    this.objects = [];
    // celdas de tormenta
    this.cellObjs = L.cells.map(p => {
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: 0xc8f4ff, emissive: 0x40c8ff, emissiveIntensity: 2, flatShading: true });
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.7, 6), mat);
      core.position.y = 0.8;
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.1, 6),
        new THREE.MeshStandardMaterial({ color: 0x40444e, metalness: 0.6, roughness: 0.4 }),
      );
      cap.position.y = 1.2;
      const cap2 = cap.clone();
      cap2.position.y = 0.42;
      g.add(core, cap, cap2);
      g.position.copy(p);
      game.scene.add(g);
      this.objects.push(g);
      return { pos: p, group: g, core, taken: false };
    });
    // faro
    this.beaconLight = new THREE.Group();
    const lampMat = new THREE.MeshStandardMaterial({ color: 0x404450, emissive: 0x000000, flatShading: true });
    this.lampMat = lampMat;
    const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0), lampMat);
    lamp.position.y = 2;
    this.beamCone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 4, 40, 12, 1, true).translate(0, 20, 0).rotateZ(Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0xfff2c8,
        transparent: true,
        opacity: 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      }),
    );
    this.beamCone.position.y = 2;
    this.beamCone.visible = false;
    this.beaconLight.add(lamp, this.beamCone);
    this.beaconLight.position.copy(L.beacon);
    game.scene.add(this.beaconLight);
    this.objects.push(this.beaconLight);
    // marcadores en el mundo: haz vertical y anillo de extracción
    this.beam = makeBeam(0x7fe0ff);
    this.extractRing = makeRing(3.5, 0x7fe0c0);
    game.scene.add(this.beam, this.extractRing);
    this.objects.push(this.beam, this.extractRing);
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
    return this.cellObjs.filter(c => c.taken).length;
  }
  targets() {
    return this.phase === 'hives' ? this.hives.filter(h => h.alive) : null;
  }

  dispose() {
    const s = this.game.scene;
    for (const o of this.objects) s.remove(o);
    for (const h of this.hives) s.remove(h.group);
    if (this.boss) s.remove(this.boss.group, this.boss.ring);
  }

  reset() {
    const g = this.game;
    for (const c of this.cellObjs) {
      c.taken = false;
      c.group.visible = true;
    }
    for (const h of this.hives) g.scene.remove(h.group);
    this.hives = [];
    if (this.boss) {
      g.scene.remove(this.boss.group, this.boss.ring);
      this.boss = null;
    }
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
    const out = [];
    const m = (p, dy, label, kind) => out.push({ pos: new THREE.Vector3(p.x, p.y + dy, p.z), label, kind });
    if (this.phase === 'cells')
      for (const c of this.cellObjs) {
        if (!c.taken) m(c.pos, 1.8, 'Celda', 'obj');
      }
    else if (this.phase === 'hives')
      for (const h of this.hives) {
        if (h.alive) m(h.pos, 4, 'Colmena', 'boss');
      }
    else if (this.phase === 'beacon' || this.phase === 'survive') m(this.L.beacon, 3, this.phase === 'beacon' ? 'Faro' : 'Resistir', 'obj');
    else if (this.phase === 'boss' && this.boss) m(this.boss.pos, 9, 'Coloso', 'boss');
    else if (this.phase === 'extract') m(this.L.extract, 2, 'Salida', 'exit');
    return out;
  }

  objectiveText() {
    switch (this.phase) {
      case 'cells':
        return { title: 'Recupera las celdas de tormenta', detail: `${this.cellsTaken} / 4 recuperadas`, progress: this.cellsTaken / 4 };
      case 'hives': {
        const n = this.hives.filter(h => !h.alive).length;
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
    this.beam.material.opacity =
      (0.25 + Math.sin(this.elapsed * 3) * 0.08) *
      Math.min(1, Math.max(0.15, (Math.hypot(P.pos.x - this.beam.position.x, P.pos.z - this.beam.position.z) - 2) / 14));

    if (this.phase === 'cells') {
      let near = null,
        nd = 1e9;
      for (const c of this.cellObjs) {
        if (c.taken) continue;
        const d = Math.hypot(P.pos.x - c.pos.x, P.pos.z - c.pos.z);
        if (d < nd) {
          nd = d;
          near = c;
        }
        if (d < 1.4 && Math.abs(P.pos.y - c.pos.y) < 1.5 && P.alive) this.takeCell(c);
      }
      if (near) {
        this.beam.visible = true;
        this.beam.position.set(near.pos.x, 0, near.pos.z);
      }
    } else if (this.phase === 'hives') {
      const h = this.hives.filter(h => h.alive).sort((a, b) => a.pos.distanceToSquared(P.pos) - b.pos.distanceToSquared(P.pos))[0];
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
    this.director(dt);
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
    g.scene.remove(h.group);
    g.score(400);
    g.pickups.spawn('ammo', h.pos.clone());
    g.hud.toast('Colmena destruida', 'good', 2);
    if (this.hives.every(x => !x.alive)) {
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
    g.weapon.addAmmoPack(2.5);
    g.hud.toast('Suministros: munición para todas las armas', 'ammo', 2.5);
    for (const [dx, dz, k] of [
      [-9, 0, 'ammo'],
      [9, 0, 'ammo'],
      [0, 9, 'health'],
      [-7, -7, 'ammo'],
      [7, -7, 'health'],
    ]) {
      g.pickups.spawn(k, new THREE.Vector3(this.L.bossPlaza.x + dx, 0, this.L.bossPlaza.z + dz), { fixed: true });
    }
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

  director(dt) {
    const g = this.game;
    const ph = PHASES[this.phase];
    if (!ph) return;
    const alive = g.enemies.filter(e => e.alive).length;
    const idx = this.phase === 'cells' ? this.cellsTaken : 0;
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
      .filter(c => c.d > 16)
      .map(c => ({ ...c, seen: lineOfSight(this.L.boxes, new THREE.Vector3(c.s.x, 1.5, c.s.z), g.camera.position) }))
      .sort((a, b) => a.seen - b.seen || a.d - b.d)
      .slice(0, 4);
    if (!cands.length) return;
    const c = cands[Math.floor(Math.random() * cands.length)].s;
    g.spawnEnemy(kind, jitterSpawn(g.level, c), { hunt: true });
  }
}

function makeBeam(color) {
  const geo = new THREE.CylinderGeometry(0.5, 0.9, 60, 12, 1, true).translate(0, 30, 0);
  const m = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );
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
  g.add(ring, fill);
  g.visible = false;
  return g;
}
