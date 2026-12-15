// Misión 3 "Cavernas de Salmuera":
//  1. Activa los 3 cristales de eco (uno solo se alcanza con el gancho)
//  2. Abre la compuerta de la terraza alta para vaciar la caverna
//  3. Derrota a la Geoda Madre
//  4. Sube con el gancho a la repisa de salida
import * as THREE from 'three';
import { boulder, lathe } from '../../engine/organic.js';
import { Geode } from './boss.js';
import { lineOfSight } from '../../engine/physics.js';
import { jitterSpawn } from '../../engine/levelcheck.js';
import { DIRECTORS } from '../../content/index.js';

const USE_TIME = 1.8,
  SLUICE_TIME = 2.5;
const PHASES = DIRECTORS.cavernas; // tabla de aparición en src/content/directors.json

export class CavernMission {
  constructor(game) {
    this.game = game;
    const L = (this.L = game.level);
    this.objects = [];
    this.echoObjs = L.echoes.map(p => {
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: 0xa0b0c0, emissive: 0x203040, emissiveIntensity: 1, flatShading: true });
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0), mat);
      c.scale.y = 2.2;
      c.position.y = 1.4;
      const base = new THREE.Mesh(boulder(5, 1).scale(1.9, 0.42, 1.9), new THREE.MeshStandardMaterial({ color: 0x40464f, flatShading: true }));
      g.add(c, base);
      g.position.copy(p);
      game.scene.add(g);
      this.objects.push(g);
      return { pos: p, group: g, crystal: c, mat, done: false, progress: 0, name: 'Cristal de eco' };
    });
    // compuerta: rueda en la terraza alta
    const sg = new THREE.Group();
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.09, 7, 22), new THREE.MeshStandardMaterial({ color: 0xe39a45, flatShading: true }));
    wheel.position.y = 1.4;
    const post = new THREE.Mesh(
      lathe(
        [
          [0.55, 0],
          [0.48, 0.14],
          [0.26, 0.24],
          [0.2, 1.0],
          [0.3, 1.1],
          [0.28, 1.4],
          [0, 1.46],
        ],
        12,
      ),
      new THREE.MeshStandardMaterial({ color: 0x50565f, flatShading: true }),
    );
    sg.add(wheel, post);
    sg.position.copy(L.sluice);
    game.scene.add(sg);
    this.objects.push(sg);
    this.sluiceWheel = wheel;
    this.beam = makeBeam(0x7fe8ff);
    this.exitRing = makeRing(3, 0x7fe0c0);
    game.scene.add(this.beam, this.exitRing);
    this.objects.push(this.beam, this.exitRing);
  }

  get bossName() {
    return 'LA GEODA MADRE';
  }
  get winText() {
    return 'La Geoda calla. El eco de la caverna por fin se apaga.';
  }
  get echoesDone() {
    return this.echoObjs.filter(e => e.done).length;
  }
  enemyLevel() {
    return { echoes: 3 + this.echoesDone * 0.3, drain: 4, boss: 4.5, extract: 5 }[this.phase] ?? 4;
  }
  phaseName() {
    return { echoes: 'Cristales de eco', drain: 'Compuerta', boss: 'Geoda Madre', extract: 'Salida', done: 'Completa' }[this.phase];
  }
  intensity() {
    return { echoes: 0.55, drain: 0.75, boss: 1, extract: 0.95, done: 0.3 }[this.phase] ?? 0.3;
  }

  dispose() {
    for (const o of this.objects) this.game.scene.remove(o);
    this.boss?.dispose();
  }

  reset() {
    const g = this.game,
      L = this.L;
    for (const e of this.echoObjs) {
      e.done = false;
      e.progress = 0;
      e.mat.emissive.set(0x203040);
    }
    this.boss?.dispose();
    this.boss = null;
    this.phase = 'echoes';
    this.sluice = 0;
    this.drainT = -1;
    L.water.y = 0.4;
    L.water.mesh.position.y = 0.4;
    L.water.mesh.visible = true;
    this.spawnT = 3;
    this.elapsed = 0;
    this.useTarget = null;
    this.exitRing.visible = false;
    this.beam.visible = false;
    this.announce();
    for (const [x, y, z] of [
      [-30, 3, 10],
      [32, 5, 4],
      [-10, 0, 8],
      [12, 0, -14],
      [-28, 6, -26],
      [28, 10, -32],
      [0, 0, 26],
      [-20, 0, -10],
    ]) {
      g.spawnEnemy(Math.random() < 0.55 ? 'esquirla' : 'prisma', new THREE.Vector3(x, y, z), { patrolForever: true });
    }
  }

  announce() {
    const use = this.game.touchMode ? 'Usar' : this.game.padMode ? 'X' : 'E';
    const hook = this.game.touchMode ? 'el botón de gancho' : this.game.padMode ? 'RB' : 'clic derecho o G';
    const t = {
      echoes: ['Activa los cristales de eco', `Usa el gancho (${hook}) en los anclajes brillantes para subir`],
      drain: ['Abre la compuerta', `En la terraza más alta, al noreste. Mantén ${use}`],
      boss: ['Derrota a la Geoda Madre', 'Solo es vulnerable abierta. Salta o agáchate ante su rayo'],
      extract: ['Sube a la repisa de salida', 'Engánchate al anclaje sobre el muro norte'],
    }[this.phase];
    if (!t) return;
    this.game.hud.banner(t[0], t[1], 4);
    this.game.sound.waveStart();
  }

  markers() {
    const out = [];
    const m = (p, dy, label, kind) => out.push({ pos: new THREE.Vector3(p.x, p.y + dy, p.z), label, kind });
    if (this.phase === 'echoes')
      for (const e of this.echoObjs) {
        if (!e.done) m(e.pos, 3, 'Eco', 'obj');
      }
    else if (this.phase === 'drain') m(this.L.sluice, 2.5, 'Compuerta', 'obj');
    else if (this.phase === 'boss' && this.boss) m(this.boss.pos, 6, 'Geoda', 'boss');
    else if (this.phase === 'extract') m(this.L.exit, 2, 'Salida', 'exit');
    return out;
  }

  objectiveText() {
    switch (this.phase) {
      case 'echoes':
        return { title: 'Activa los cristales de eco', detail: `${this.echoesDone} / 3 activados`, progress: this.echoesDone / 3 };
      case 'drain':
        return {
          title: 'Abre la compuerta',
          detail: this.drainT >= 0 ? 'Vaciando la caverna…' : 'Terraza alta del noreste',
          progress: this.sluice / SLUICE_TIME,
        };
      case 'boss': {
        const b = this.boss;
        return {
          title: 'Derrota a la Geoda Madre',
          detail: b?.open ? '¡Está abierta! Dispara al ojo' : 'Espera a que se abra',
          progress: b ? 1 - b.hpFrac : 0,
          boss: true,
        };
      }
      case 'extract':
        return { title: 'Sube a la repisa de salida', detail: `${Math.round(this.game.player.pos.distanceTo(this.L.exit))} m`, progress: 0 };
      default:
        return { title: 'Misión cumplida', detail: '', progress: 1 };
    }
  }

  near(p, r = 2.3) {
    const P = this.game.player.pos;
    return Math.hypot(P.x - p.x, P.z - p.z) < r && Math.abs(P.y - p.y) < 1.6;
  }

  update(dt, input) {
    const g = this.game,
      P = g.player,
      L = this.L;
    this.elapsed += dt;
    this.useTarget = null;
    // agua con oleaje suave
    L.water.mesh.position.y = L.water.y + Math.sin(this.elapsed * 0.8) * 0.03;
    for (const e of this.echoObjs) {
      e.crystal.rotation.y += dt * (e.done ? 2 : 0.5);
    }
    this.beam.material.opacity =
      (0.25 + Math.sin(this.elapsed * 3) * 0.08) *
      Math.min(1, Math.max(0.15, (Math.hypot(P.pos.x - this.beam.position.x, P.pos.z - this.beam.position.z) - 2) / 14));

    if (this.phase === 'echoes') {
      let nearest = null,
        nd = 1e9;
      for (const e of this.echoObjs) {
        if (e.done) continue;
        const d = e.pos.distanceTo(P.pos);
        if (d < nd) {
          nd = d;
          nearest = e;
        }
        if (this.near(e.pos) && P.alive) {
          this.useTarget = e;
          if (input.use) {
            e.progress += dt / USE_TIME;
            e.mat.emissive.setRGB(0.2 + e.progress * 0.3, 0.5 * e.progress + 0.2, e.progress);
            if (e.progress >= 1) this.completeEcho(e);
          } else e.progress = Math.max(0, e.progress - dt);
        }
      }
      if (nearest) {
        this.beam.visible = true;
        this.beam.position.set(nearest.pos.x, nearest.pos.y, nearest.pos.z);
      }
    } else if (this.phase === 'drain') {
      this.beam.position.copy(L.sluice);
      if (this.drainT < 0 && this.near(L.sluice) && P.alive) {
        this.useTarget = { progress: this.sluice / SLUICE_TIME };
        if (input.use) {
          this.sluice += dt;
          this.sluiceWheel.rotation.z -= dt * 5;
          if (this.sluice >= SLUICE_TIME) {
            this.drainT = 0;
            g.sound.waveClear();
            g.sound.thunder?.(0.6);
            g.hud.toast('La caverna se está vaciando…', 'good', 3);
          }
        } else this.sluice = Math.max(0, this.sluice - dt);
      }
      if (this.drainT >= 0) {
        this.drainT += dt;
        L.water.y = Math.max(-0.6, 0.4 - this.drainT * 0.25);
        if (this.drainT > 4) {
          L.water.mesh.visible = false;
          this.startBoss();
        }
      }
    } else if (this.phase === 'boss') {
      this.boss?.update(dt);
      if (this.boss) this.beam.position.set(this.boss.pos.x, 0, this.boss.pos.z);
    } else if (this.phase === 'extract') {
      this.exitRing.visible = true;
      this.exitRing.position.copy(L.exit).setY(L.exit.y + 0.05);
      this.exitRing.rotation.y += dt;
      this.beam.position.copy(L.exit);
      this.beam.material.color.set(0x7fe0c0);
      if (this.near(L.exit, 4) && P.alive) {
        this.phase = 'done';
        g.victory();
      }
    }
    this.director(dt);
  }

  completeEcho(e) {
    const g = this.game;
    e.done = true;
    e.mat.emissive.set(0x40e0ff);
    g.sound.waveClear();
    g.score(350);
    g.hud.toast(`Cristal de eco activado (${this.echoesDone}/3)`, 'good', 2);
    g.effects.burst(e.pos.clone().setY(e.pos.y + 1.5), new THREE.Vector3(0, 1, 0), 24, 0x7fe8ff, 5, 0.9, 1.2);
    for (const x of g.enemies) if (x.alive && x.pos.distanceTo(e.pos) < 30) x.alert();
    if (this.echoesDone === 3) {
      this.phase = 'drain';
      this.announce();
    }
  }

  startBoss() {
    const g = this.game;
    g.score(800);
    g.weapon.addAmmoPack(2.5);
    g.hud.toast('Suministros: munición para todas las armas', 'ammo', 2.5);
    for (const [x, z, k] of [
      [-18, 6, 'ammo'],
      [18, 6, 'ammo'],
      [0, -12, 'health'],
      [-6, 22, 'ammo'],
      [6, 22, 'health'],
    ])
      g.pickups.spawn(k, new THREE.Vector3(x, 0, z), { fixed: true });
    this.phase = 'boss';
    this.boss = new Geode(g, this.L.pools, 1);
    this.boss.activate();
    this.announce();
  }

  onBossKilled() {
    const g = this.game;
    g.score(3200);
    g.sound.waveClear();
    this.phase = 'extract';
    this.announce();
  }

  director(dt) {
    const g = this.game;
    const ph = PHASES[this.phase];
    if (!ph) return;
    const alive = g.enemies.filter(e => e.alive).length;
    const idx = this.phase === 'echoes' ? this.echoesDone : 0;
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
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.9, 30, 12, 1, true).translate(0, 15, 0),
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
  g.add(
    new THREE.Mesh(
      new THREE.RingGeometry(r - 0.18, r, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide }),
    ),
  );
  g.visible = false;
  return g;
}
