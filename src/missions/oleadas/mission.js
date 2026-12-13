// Modo "Oleadas infinitas" en la salina: oleadas cada vez más duras, una
// oleada de élite cada 5 y un Coloso de Sal cada 10. Se guarda la mejor oleada.
import * as THREE from 'three';
import { Colossus } from '../refineria/boss.js';
import { lineOfSight } from '../../engine/physics.js';
import { jitterSpawn } from '../../engine/levelcheck.js';

const BREAK = 7;

export class WavesMission {
  constructor(game) {
    this.game = game;
    this.L = game.level;
    this.isWaves = true;
  }

  get bossName() {
    return 'COLOSO DE SAL';
  }
  get winText() {
    return '';
  }
  enemyLevel() {
    return 1 + this.wave * 0.22 + (this.wave % 5 === 0 ? 0.6 : 0);
  }
  phaseName() {
    return `Oleada ${this.wave}`;
  }
  intensity() {
    return this.phase === 'break' ? 0.45 : this.wave % 5 === 0 ? 1 : 0.85;
  }

  dispose() {
    if (this.boss) this.game.scene.remove(this.boss.group, this.boss.ring);
  }

  reset() {
    this.dispose();
    this.boss = null;
    this.wave = 0;
    this.useTarget = null;
    this.queue = [];
    this.startBreak(3);
  }

  startBreak(t = BREAK) {
    this.phase = 'break';
    this.breakT = t;
  }

  startWave() {
    const g = this.game;
    this.wave++;
    const n = this.wave;
    const elite = n % 5 === 0;
    this.queue = [];
    const count = Math.min(44, 4 + Math.round(n * 2.2));
    for (let i = 0; i < count; i++) {
      const r = Math.random();
      let kind = 'esquirla';
      if (n >= 2 && r < 0.25) kind = 'prisma';
      else if (n >= 3 && r < 0.38) kind = 'monolito';
      else if (n >= 4 && r < 0.52) kind = 'espejismo';
      this.queue.push(kind);
    }
    if (elite) this.queue.push('monolito', 'monolito', 'espejismo', 'espejismo');
    this.maxAlive = Math.min(16, 5 + Math.floor(n * 0.8)) * g.quality.enemyScale * (g.diff?.count ?? 1);
    this.spawnT = 1;
    this.phase = 'wave';
    this.queueTotal = this.queue.length;
    if (n % 10 === 0) {
      const p = this.L.spawns[Math.floor(Math.random() * this.L.spawns.length)];
      this.boss = new Colossus(g, new THREE.Vector3(p.x * 0.8, 0, p.z * 0.8), 1 + n / 10);
      this.boss.activate();
      this.phase = 'boss';
      this.queueTotal++;
    }
    g.hud.banner(`Oleada ${n}`, n % 10 === 0 ? '¡Un Coloso de Sal se alza!' : elite ? 'Oleada de élite' : `${this.queue.length} Cristálidos`, 2.5);
    g.sound.waveStart();
  }

  get remaining() {
    return this.queue.length + this.game.enemies.filter(e => e.alive).length + (this.boss?.active ? 1 : 0);
  }

  markers() {
    return this.boss?.active ? [{ pos: new THREE.Vector3(this.boss.pos.x, 9, this.boss.pos.z), label: 'Coloso', kind: 'boss' }] : [];
  }

  objectiveText() {
    if (this.phase === 'break')
      return { title: `Oleada ${this.wave + 1}`, detail: `Empieza en ${Math.ceil(this.breakT)} s`, progress: 1 - this.breakT / BREAK };
    const total = this.queueTotal || 1;
    return { title: `Oleada ${this.wave}`, detail: `${this.remaining} enemigos restantes`, progress: 1 - this.remaining / total, boss: this.phase === 'boss' };
  }

  update(dt) {
    const g = this.game;
    if (this.phase === 'break') {
      this.breakT -= dt;
      if (this.breakT <= 0) this.startWave();
      return;
    }
    this.boss?.update(dt);
    // aparición escalonada
    this.spawnT -= dt;
    const alive = g.enemies.filter(e => e.alive).length;
    if (this.queue.length && this.spawnT <= 0 && alive < this.maxAlive) {
      this.spawnT = Math.max(0.35, 1.6 - this.wave * 0.06);
      const kind = this.queue.shift();
      const p = this.pickSpawn();
      if (p) g.spawnEnemy(kind, p, { hunt: true });
    }
    if (!this.queue.length && alive === 0 && !(this.boss && this.boss.active)) {
      // oleada superada
      g.score(250 * this.wave);
      g.stats.shards += 5 + this.wave;
      g.sound.waveClear();
      g.weapon.addAmmoPack(1);
      g.hud.toast(`Oleada ${this.wave} superada · +${5 + this.wave} ◆`, 'good', 2.5);
      for (let i = 0; i < 2; i++) {
        const a = Math.random() * Math.PI * 2,
          r = 6 + Math.random() * 20;
        g.pickups.spawn(i ? 'ammo' : 'health', new THREE.Vector3(Math.cos(a) * r, 0, 30 + Math.sin(a) * 8 - 10));
      }
      if (this.boss) {
        g.scene.remove(this.boss.group, this.boss.ring);
        this.boss = null;
      }
      this.startBreak();
    }
  }

  onBossKilled() {
    this.game.score(2000);
    this.game.sound.waveClear();
  }

  pickSpawn() {
    const g = this.game,
      P = g.player.pos;
    const cands = this.L.spawns
      .map(s => ({ s, d: s.distanceTo(P) }))
      .filter(c => c.d > 16)
      .map(c => ({ ...c, seen: lineOfSight(this.L.boxes, new THREE.Vector3(c.s.x, 1.5, c.s.z), g.camera.position) }))
      .sort((a, b) => a.seen - b.seen || a.d - b.d)
      .slice(0, 5);
    if (!cands.length) return null;
    const c = cands[Math.floor(Math.random() * cands.length)].s;
    return jitterSpawn(g.level, c);
  }
}
