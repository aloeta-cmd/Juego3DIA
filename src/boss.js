// El Corazón de Salmuera: núcleo de cristal gigante que emerge de una piscina.
// Cuatro cristales escudo lo protegen; mientras quede alguno, el núcleo es inmune.
import * as THREE from 'three';
import { lineOfSight } from './physics.js';

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();

function raySphere(o, d, c, r, maxDist) {
  _v.subVectors(o, c);
  const b = _v.dot(d);
  const cc = _v.lengthSq() - r * r;
  const disc = b * b - cc;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  if (t < 0 || t > maxDist) return null;
  return t;
}

export class Part {
  constructor(boss, mesh, radius, hp, color) {
    this.boss = boss; this.mesh = mesh; this.radius = radius;
    this.hp = this.maxHp = hp; this.alive = true; this.shardColor = color; this.flash = 0;
  }
  hitTest(o, d, maxDist) {
    if (!this.alive || !this.boss.active) return null;
    return raySphere(o, d, this.mesh.getWorldPosition(_w), this.radius, maxDist);
  }
  damage(amount) {
    if (!this.alive) return false;
    if (this.isCore && this.boss.shieldsUp) { this.boss.onImmune(); return false; }
    this.hp -= amount;
    this.flash = 1;
    if (this.hp <= 0) { this.alive = false; this.boss.onPartDestroyed(this); return true; }
    return false;
  }
}

export class Boss {
  constructor(game, pos, level = 1) {
    this.game = game;
    this.home = pos.clone();
    this.group = new THREE.Group();
    this.group.position.copy(pos);
    this.active = false;
    this.dead = false;
    this.t = 0;
    this.rise = 0;
    this.fireT = 3;
    this.summonT = 10;

    const coreMat = new THREE.MeshStandardMaterial({ color: 0xffd0e0, emissive: 0xff3f7f, emissiveIntensity: 1.2, flatShading: true, roughness: 0.2 });
    const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(1.6, 0), coreMat);
    coreMesh.scale.y = 1.4;
    coreMesh.castShadow = true;
    this.coreMat = coreMat;
    this.shieldMat = new THREE.MeshBasicMaterial({ color: 0xffa0c0, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, wireframe: true });
    this.bubble = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6, 1), this.shieldMat);
    this.pivot = new THREE.Group();
    this.pivot.add(coreMesh, this.bubble);
    this.group.add(this.pivot);

    const hpScale = (1 + 0.1 * (level - 1)) * (game.diff?.hp ?? 1);
    this.core = new Part(this, coreMesh, 2.0, Math.round(800 * hpScale), 0xffc0d8);
    this.core.isCore = true;
    this.shields = [];
    this.orbit = new THREE.Group();
    this.group.add(this.orbit);
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshStandardMaterial({ color: 0xd8f0ff, emissive: 0x60a0ff, emissiveIntensity: 0.8, flatShading: true });
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), mat);
      m.scale.y = 1.8;
      const a = (i / 4) * Math.PI * 2;
      m.position.set(Math.cos(a) * 4.5, 0, Math.sin(a) * 4.5);
      m.castShadow = true;
      this.orbit.add(m);
      const p = new Part(this, m, 0.85, Math.round(110 * hpScale), 0xd8f0ff);
      p.mat = mat;
      this.shields.push(p);
    }
    this.parts = [this.core, ...this.shields];
    this.group.visible = false;
  }

  get shieldsUp() { return this.shields.some(s => s.alive); }
  get hpFrac() { return Math.max(0, this.core.hp / this.core.maxHp); }
  get shieldsLeft() { return this.shields.filter(s => s.alive).length; }

  activate() {
    this.active = true;
    this.group.visible = true;
    this.game.scene.add(this.group);
    this.game.sound.enemyCharge(0, 1);
    this.game.effects.burst(_v.copy(this.home).setY(0.2), _w.set(0, 1, 0), 40, 0xffc0d8, 8, 1.2, 1.5);
  }

  onImmune() {
    this.shieldMat.opacity = 0.6;
    this.game.hud.toast('¡Inmune! Rompe primero los cristales escudo', 'warn', 1.2);
  }

  onPartDestroyed(p) {
    const g = this.game;
    const pos = p.mesh.getWorldPosition(new THREE.Vector3());
    g.effects.burst(pos, _v.set(0, 1, 0), p.isCore ? 80 : 26, p.shardColor, p.isCore ? 10 : 6, 1.4, p.isCore ? 3 : 1.6);
    g.sound.kill();
    p.mesh.visible = false;
    if (p.isCore) {
      this.dead = true;
      this.active = false;
      g.scene.remove(this.group);
      g.onBossKilled?.();
      for (let i = 0; i < 3; i++) g.pickups.spawn(i ? 'ammo' : 'health', _v.set(this.home.x + (i - 1) * 1.5, 0, this.home.z + 3));
    } else {
      g.score?.(200);
      g.pickups.spawn('ammo', _w.set(pos.x, 0, pos.z));
      if (!this.shieldsUp) { this.bubble.visible = false; g.hud.toast('¡Escudos rotos! Dispara al núcleo', 'good', 2); }
    }
  }

  update(dt) {
    if (!this.active) return;
    const g = this.game, P = g.player;
    this.t += dt;
    this.rise = Math.min(1, this.rise + dt * 0.5);
    this.pivot.position.y = THREE.MathUtils.lerp(-3, 3.4, THREE.MathUtils.smoothstep(this.rise, 0, 1)) + Math.sin(this.t * 1.2) * 0.25;
    this.pivot.rotation.y += dt * 0.5;
    this.orbit.position.y = this.pivot.position.y - 0.6;
    this.orbit.rotation.y -= dt * (0.6 + (4 - this.shieldsLeft) * 0.15);
    for (const s of this.shields) {
      s.flash = Math.max(0, s.flash - dt * 6);
      s.mat.emissiveIntensity = 0.8 + s.flash * 3;
      s.mesh.rotation.y += dt * 2;
    }
    this.core.flash = Math.max(0, this.core.flash - dt * 6);
    this.coreMat.emissiveIntensity = 1.2 + this.core.flash * 3 + Math.sin(this.t * 3) * 0.3 + (this.shieldsUp ? 0 : 0.8);
    this.shieldMat.opacity += (0.18 - this.shieldMat.opacity) * Math.min(1, dt * 4);
    if (this.rise < 1 || !P.alive) return;

    const corePos = this.core.mesh.getWorldPosition(new THREE.Vector3());
    const target = g.camera.position;
    const sees = lineOfSight(g.level.boxes, corePos, target);
    this.fireT -= dt;
    if (this.fireT <= 0 && sees) {
      const rage = this.shieldsUp ? 0 : 1;
      this.fireT = rage ? 1.7 : 2.6;
      const n = rage ? 7 : 5;
      const base = _v.subVectors(target, corePos);
      base.y -= 0.4;
      base.normalize();
      const yaw = Math.atan2(base.x, base.z);
      const pitch = Math.asin(base.y);
      for (let i = 0; i < n; i++) {
        const a = yaw + (i - (n - 1) / 2) * 0.09;
        const dir = new THREE.Vector3(Math.sin(a) * Math.cos(pitch), Math.sin(pitch), Math.cos(a) * Math.cos(pitch));
        g.projectiles.fire(corePos, dir, 16, 8);
      }
      g.sound.enemyShot(0, 1);
    }
    this.summonT -= dt;
    if (this.summonT <= 0) {
      this.summonT = this.shieldsUp ? 14 : 10;
      for (let i = 0; i < 2; i++) {
        const a = Math.random() * Math.PI * 2;
        g.spawnEnemy('esquirla', _w.set(this.home.x + Math.cos(a) * 7, 0, this.home.z + Math.sin(a) * 6), { hunt: true });
      }
    }
  }
}
