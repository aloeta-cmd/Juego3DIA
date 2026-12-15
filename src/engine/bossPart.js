// Blancos rompibles (colmenas, sellos, piezas de jefe) y base común de los jefes.
import * as THREE from 'three';
import { release } from './dispose.js';

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();

/** Rayo contra esfera: distancia al primer corte o null. */
export function raySphere(o, d, c, r, maxDist) {
  _v.subVectors(o, c);
  const b = _v.dot(d);
  const disc = b * b - (_v.lengthSq() - r * r);
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t < 0 || t > maxDist ? null : t;
}

/** Esfera de impacto con vida. `onBreak` se llama al romperse. */
export class Breakable {
  constructor(center, radius, hp, color, onBreak) {
    this.hitCenter = center;
    this.radius = radius;
    this.hp = this.maxHp = hp;
    this.shardColor = color;
    this.onBreak = onBreak;
    this.alive = true;
    this.flash = 0;
  }
  hitTest(o, d, maxDist) {
    return this.alive ? raySphere(o, d, this.hitCenter, this.radius, maxDist) : null;
  }
  damage(amount) {
    if (!this.alive) return false;
    this.hp -= amount;
    this.flash = 1;
    if (this.hp > 0) return false;
    this.alive = false;
    this.onBreak(this);
    return true;
  }
  fade(dt) {
    this.flash = Math.max(0, this.flash - dt * 6);
  }
}

/** Pieza de jefe ligada a una malla. El núcleo es inmune mientras haya escudos. */
export class Part extends Breakable {
  constructor(boss, mesh, radius, hp, color) {
    super(_w, radius, hp, color, p => boss.onPartDestroyed(p));
    this.boss = boss;
    this.mesh = mesh;
  }
  hitTest(o, d, maxDist) {
    if (!this.boss.active) return null;
    this.mesh.getWorldPosition(this.hitCenter);
    return super.hitTest(o, d, maxDist);
  }
  damage(amount) {
    if (this.alive && this.isCore && this.boss.shieldsUp) {
      this.boss.onImmune();
      return false;
    }
    return super.damage(amount);
  }
}

/** Estado común de los jefes: núcleo, escudos y objetos que hay que liberar. */
export class BossBase {
  constructor(game) {
    this.game = game;
    this.group = new THREE.Group();
    this.nodes = [this.group]; // todo lo que el jefe pone en la escena
    this.active = false;
    this.dead = false;
    this.t = 0;
    this.shields = [];
  }
  get shieldsLeft() {
    let n = 0;
    for (const s of this.shields) if (s.alive) n++;
    return n;
  }
  get shieldsUp() {
    return this.shieldsLeft > 0;
  }
  get hpFrac() {
    return Math.max(0, this.core.hp / this.core.maxHp);
  }
  dispose() {
    this.active = false;
    release(...this.nodes);
  }
}

/** Onda de choque que se expande por el suelo. */
export const shockRing = color =>
  Object.assign(
    new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    ),
    { visible: false },
  );
