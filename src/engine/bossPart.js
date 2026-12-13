// Pieza de jefe dañable (núcleo o escudo): esfera de impacto ligada a una malla.
// Si es el núcleo y el jefe tiene escudos activos, es inmune.
import * as THREE from 'three';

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
    this.boss = boss;
    this.mesh = mesh;
    this.radius = radius;
    this.hp = this.maxHp = hp;
    this.alive = true;
    this.shardColor = color;
    this.flash = 0;
  }
  hitTest(o, d, maxDist) {
    if (!this.alive || !this.boss.active) return null;
    return raySphere(o, d, this.mesh.getWorldPosition(_w), this.radius, maxDist);
  }
  damage(amount) {
    if (!this.alive) return false;
    if (this.isCore && this.boss.shieldsUp) {
      this.boss.onImmune();
      return false;
    }
    this.hp -= amount;
    this.flash = 1;
    if (this.hp <= 0) {
      this.alive = false;
      this.boss.onPartDestroyed(this);
      return true;
    }
    return false;
  }
}

export { raySphere };
