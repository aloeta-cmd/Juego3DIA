// Recompensas: celdas de munición (ámbar) y cristales de salud (rosa).
import * as THREE from 'three';

const KINDS = {
  ammo: { color: 0xffa040, emissive: 0xff8a20, amount: 30 },
  health: { color: 0xff7fa8, emissive: 0xff3f7f, amount: 30 },
  launcher: { color: 0xc8f4ff, emissive: 0x40c8ff, amount: 0 },
};

export class Pickups {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    this.geo = {
      ammo: new THREE.BoxGeometry(0.3, 0.42, 0.3),
      health: new THREE.OctahedronGeometry(0.28, 0),
      launcher: new THREE.OctahedronGeometry(0.4, 0).scale(1, 1.8, 1),
    };
    this.mats = {};
    for (const k in KINDS)
      this.mats[k] = new THREE.MeshStandardMaterial({ color: KINDS[k].color, emissive: KINDS[k].emissive, emissiveIntensity: 1.2, flatShading: true });
    this.ringGeo = new THREE.RingGeometry(0.35, 0.5, 16).rotateX(-Math.PI / 2);
    this.ringMat = {};
    for (const k in KINDS) this.ringMat[k] = new THREE.MeshBasicMaterial({ color: KINDS[k].color, transparent: true, opacity: 0.5, depthWrite: false });
  }

  spawn(kind, pos, { life = 25, fixed = false } = {}) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(this.geo[kind], this.mats[kind]);
    m.position.y = 0.55;
    const ring = new THREE.Mesh(this.ringGeo, this.ringMat[kind]);
    ring.position.y = 0.03;
    g.add(m, ring);
    g.position.set(pos.x, pos.y, pos.z);
    this.scene.add(g);
    this.items.push({ kind, group: g, mesh: m, life: fixed ? Infinity : life, t: Math.random() * 6 });
  }

  clear() {
    for (const it of this.items) this.scene.remove(it.group);
    this.items.length = 0;
  }

  update(dt, game) {
    const P = game.player;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      it.life -= dt;
      it.mesh.rotation.y += dt * 2;
      it.mesh.position.y = 0.55 + Math.sin(it.t * 3) * 0.08;
      it.group.visible = it.life > 5 || Math.sin(it.t * 20) > 0;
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
        this.scene.remove(it.group);
        this.items.splice(i, 1);
      }
    }
  }
}
