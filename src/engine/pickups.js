// Recompensas: celdas de munición (ámbar) y cristales de salud (rosa).
import * as THREE from 'three';

const KINDS = {
  ammo: { color: 0xffa040, emissive: 0xff8a20, amount: 30 },
  health: { color: 0xff7fa8, emissive: 0xff3f7f, amount: 30 },
  launcher: { color: 0xc8f4ff, emissive: 0x40c8ff, amount: 0 },
};

const MAX = 48;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const ONE = new THREE.Vector3(1, 1, 1);

// Cada tipo de botín se dibuja con dos mallas instanciadas (objeto + aro):
// el coste en draw calls no depende de cuántos objetos haya en el nivel.
export class Pickups {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    const geo = {
      ammo: new THREE.CylinderGeometry(0.15, 0.19, 0.42, 6),
      health: new THREE.OctahedronGeometry(0.28, 0),
      launcher: new THREE.OctahedronGeometry(0.4, 0).scale(1, 1.8, 1),
    };
    const ringGeo = new THREE.RingGeometry(0.35, 0.5, 16).rotateX(-Math.PI / 2);
    this.pools = {};
    for (const k in KINDS) {
      const mk = (g, m) => {
        const im = new THREE.InstancedMesh(g, m, MAX);
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        im.frustumCulled = false;
        for (let i = 0; i < MAX; i++) im.setMatrixAt(i, ZERO);
        im.userData.tag = 'pickups';
        im.count = 0;
        scene.add(im);
        return im;
      };
      const core = mk(
        geo[k],
        new THREE.MeshStandardMaterial({ color: KINDS[k].color, emissive: KINDS[k].emissive, emissiveIntensity: 1.2, flatShading: true }),
      );
      const ring = mk(ringGeo, new THREE.MeshBasicMaterial({ color: KINDS[k].color, transparent: true, opacity: 0.5, depthWrite: false }));
      this.pools[k] = { core, ring, free: Array.from({ length: MAX }, (_, i) => MAX - 1 - i) };
    }
  }

  spawn(kind, pos, { life = 25, fixed = false } = {}) {
    const pool = this.pools[kind];
    pool.free.sort((a, b) => b - a); // reutiliza primero los huecos más bajos
    const slot = pool.free.pop();
    if (slot === undefined) return; // límite alcanzado: se ignora el botín sobrante
    // «group» se mantiene como referencia de posición (compatibilidad con misiones y pruebas)
    const group = new THREE.Object3D();
    group.position.set(pos.x, pos.y, pos.z);
    this.items.push({ kind, slot, group, life: fixed ? Infinity : life, t: Math.random() * 6, rot: 0 });
  }

  release(it) {
    const pool = this.pools[it.kind];
    pool.core.setMatrixAt(it.slot, ZERO);
    pool.ring.setMatrixAt(it.slot, ZERO);
    pool.free.push(it.slot);
    this.dirty = true;
  }

  clear() {
    for (const it of this.items) this.release(it);
    this.items.length = 0;
    this.flush();
  }

  flush() {
    // solo se dibujan las instancias hasta el último hueco ocupado
    const top = {};
    for (const it of this.items) top[it.kind] = Math.max(top[it.kind] ?? -1, it.slot);
    for (const k in this.pools) {
      const n = (top[k] ?? -1) + 1;
      this.pools[k].core.count = this.pools[k].ring.count = n;
      this.pools[k].core.instanceMatrix.needsUpdate = true;
      this.pools[k].ring.instanceMatrix.needsUpdate = true;
    }
    this.dirty = false;
  }

  draw(it) {
    const pool = this.pools[it.kind];
    const visible = it.life > 5 || Math.sin(it.t * 20) > 0;
    if (!visible) {
      pool.core.setMatrixAt(it.slot, ZERO);
      pool.ring.setMatrixAt(it.slot, ZERO);
      return;
    }
    const p = it.group.position;
    _q.setFromEuler(_e.set(0, it.rot, 0));
    _m.compose(_s.set(p.x, p.y + 0.55 + Math.sin(it.t * 3) * 0.08, p.z), _q, ONE);
    pool.core.setMatrixAt(it.slot, _m);
    _m.makeTranslation(p.x, p.y + 0.03, p.z);
    pool.ring.setMatrixAt(it.slot, _m);
  }

  update(dt, game) {
    const P = game.player;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      it.life -= dt;
      it.rot += dt * 2;
      this.draw(it);
      const d = Math.hypot(P.pos.x - it.group.position.x, P.pos.z - it.group.position.z);
      const dy = Math.abs(P.pos.y - it.group.position.y);
      let take = false;
      if (P.alive && d < 1.2 && dy < 1.5) {
        if (it.kind === 'health' && P.health < P.maxHealth) {
          P.health = Math.min(P.maxHealth, P.health + KINDS.health.amount);
          take = true;
        } else if (it.kind === 'ammo' && game.weapon.addAmmoPack(1)) {
          take = true;
        } else if (it.kind === 'launcher') {
          game.weapon.give('launcher');
          game.hud.banner('Lanzacargas Cristalino', 'Cargas que estallan en área · tecla 3', 3);
          take = true;
        }
      }
      if (take) {
        game.sound.pickup();
        if (it.kind !== 'launcher') game.hud.toast(it.kind === 'health' ? '+30 salud' : '+ munición', it.kind);
      }
      if (take || it.life <= 0) {
        this.release(it);
        this.items.splice(i, 1);
      }
    }
    if (this.items.length || this.dirty) this.flush();
  }
}
