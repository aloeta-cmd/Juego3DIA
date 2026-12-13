// El Coloso de Sal: gigante de bloques de sal que camina hacia el jugador.
// Tres ampollas de cristal (hombros y nuca) protegen su núcleo del pecho.
// Ataques: pisotón con onda de choque (saltar para esquivarla) y lanzamiento de rocas.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Part } from '../../engine/bossPart.js';
import { moveBody, lineOfSight } from '../../engine/physics.js';

const _v = new THREE.Vector3();

function block(w, h, d, x, y, z, hex) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z);
  g.deleteAttribute('uv');
  const c = new THREE.Color(hex);
  const arr = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < arr.length; i += 18) {
    const k = 0.9 + Math.random() * 0.2;
    for (let j = 0; j < 18; j += 3) {
      arr[i + j] = c.r * k;
      arr[i + j + 1] = c.g * k;
      arr[i + j + 2] = c.b * k;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

export class Colossus {
  constructor(game, pos, level = 1) {
    this.game = game;
    this.name = 'COLOSO DE SAL';
    this.group = new THREE.Group();
    this.group.position.copy(pos);
    this.pos = this.group.position;
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.active = false;
    this.dead = false;
    this.t = 0;
    this.rise = 0;
    this.act = null;
    this.actT = 0;
    this.stompCd = 3;
    this.throwCd = 2;
    this.onGround = true;

    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.75, metalness: 0.05, emissive: 0x000000 });
    this.mat = mat;
    const salt = 0xd8d0d8,
      dark = 0xa89cb0;
    // torso, cabeza, piernas y brazos (piezas animadas por separado)
    this.torso = new THREE.Mesh(
      mergeGeometries([
        block(3.2, 2.6, 2, 0, 0, 0, salt),
        block(2.6, 1, 1.8, 0, -1.6, 0, dark),
        block(1.3, 1.1, 1.2, 0, 1.9, 0.1, salt),
        block(0.9, 0.25, 0.3, 0, 1.95, -0.55, 0x302838),
      ]),
      mat,
    );
    this.torso.position.y = 4.4;
    this.legL = new THREE.Mesh(mergeGeometries([block(1.1, 3, 1.2, 0, -1.5, 0, dark), block(1.3, 0.5, 1.6, 0, -3, -0.15, salt)]), mat);
    this.legR = this.legL.clone();
    this.legL.position.set(-0.9, 3.2, 0);
    this.legR.position.set(0.9, 3.2, 0);
    this.armL = new THREE.Mesh(mergeGeometries([block(1, 3.2, 1, 0, -1.6, 0, dark), block(1.3, 1, 1.3, 0, -3.3, 0, salt)]), mat);
    this.armR = this.armL.clone();
    this.armL.position.set(-2.1, 5.4, 0);
    this.armR.position.set(2.1, 5.4, 0);
    for (const m of [this.torso, this.legL, this.legR, this.armL, this.armR]) {
      m.castShadow = true;
      this.group.add(m);
    }

    // núcleo del pecho y ampollas
    const coreMat = new THREE.MeshStandardMaterial({ color: 0xffd0e0, emissive: 0xff3f7f, emissiveIntensity: 1, flatShading: true });
    this.coreMat = coreMat;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), coreMat);
    core.position.set(0, 0.2, -1.05);
    this.torso.add(core);
    const hp = (1 + 0.1 * (level - 1)) * (game.diff?.hp ?? 1);
    this.core = new Part(this, core, 1.15, Math.round(1100 * hp), 0xffc0d8);
    this.core.isCore = true;
    this.shields = [];
    for (const [x, y, z] of [
      [-1.5, 1.4, 0.2],
      [1.5, 1.4, 0.2],
      [0, 2.2, 0.7],
    ]) {
      const m2 = new THREE.MeshStandardMaterial({ color: 0xd8f0ff, emissive: 0x60a0ff, emissiveIntensity: 1, flatShading: true });
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), m2);
      m.scale.y = 1.5;
      m.position.set(x, y, z);
      this.torso.add(m);
      const p = new Part(this, m, 0.8, Math.round(170 * hp), 0xd8f0ff);
      p.mat = m2;
      this.shields.push(p);
    }
    this.parts = [this.core, ...this.shields];

    // onda de choque
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0xffe0f0,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.ring.visible = false;
    this.ringR = 0;
  }

  get shieldsUp() {
    return this.shields.some(s => s.alive);
  }
  get shieldsLeft() {
    return this.shields.filter(s => s.alive).length;
  }
  get hpFrac() {
    return Math.max(0, this.core.hp / this.core.maxHp);
  }

  activate() {
    this.active = true;
    this.game.scene.add(this.group, this.ring);
    this.group.position.y = -7;
    this.game.sound.enemyCharge(0, 1);
    this.game.effects.burst(_v.set(this.pos.x, 0.3, this.pos.z), new THREE.Vector3(0, 1, 0), 50, 0xe0d8e4, 9, 1.4, 2);
  }

  onImmune() {
    this.game.hud.toast('¡Inmune! Rompe las ampollas de cristal (hombros y nuca)', 'warn', 1.4);
  }

  onPartDestroyed(p) {
    const g = this.game;
    const at = p.mesh.getWorldPosition(new THREE.Vector3());
    g.effects.burst(at, _v.set(0, 1, 0), p.isCore ? 90 : 30, p.shardColor, p.isCore ? 11 : 6, 1.4, p.isCore ? 3 : 1.8);
    g.sound.kill();
    p.mesh.visible = false;
    if (p.isCore) {
      this.dead = true;
      this.active = false;
      // se desmorona
      for (let i = 0; i < 4; i++) g.effects.burst(_v.set(this.pos.x, 1 + i * 1.5, this.pos.z), new THREE.Vector3(0, 1, 0), 30, 0xd8d0d8, 7, 1.6, 2.4);
      g.effects.explosion?.(at, 8);
      g.sound.explosion?.(1);
      g.scene.remove(this.group, this.ring);
      g.onBossKilled?.();
      for (let i = 0; i < 3; i++) g.pickups.spawn(i ? 'ammo' : 'health', _v.set(this.pos.x + (i - 1) * 1.5, 0, this.pos.z));
    } else {
      g.score?.(250);
      g.pickups.spawn('ammo', _v.set(at.x, 0, at.z));
      this.mat.emissive.setRGB(0.3, 0.05, 0.1);
      if (!this.shieldsUp) g.hud.toast('¡Núcleo expuesto! Dispara al pecho', 'good', 2);
    }
  }

  update(dt) {
    if (!this.active) return;
    const g = this.game,
      P = g.player;
    this.t += dt;
    if (this.rise < 1) {
      this.rise = Math.min(1, this.rise + dt * 0.4);
      this.group.position.y = THREE.MathUtils.lerp(-7, 0, THREE.MathUtils.smoothstep(this.rise, 0, 1));
      this.group.rotation.z = Math.sin(this.t * 20) * 0.02 * (1 - this.rise);
      if (Math.random() < dt * 10)
        g.effects.burst(
          _v.set(this.pos.x + (Math.random() - 0.5) * 4, 0.2, this.pos.z + (Math.random() - 0.5) * 4),
          new THREE.Vector3(0, 1, 0),
          4,
          0xd8d0d8,
          5,
          0.8,
          1.2,
        );
      return;
    }
    for (const s of this.shields) {
      s.flash = Math.max(0, s.flash - dt * 6);
      s.mat.emissiveIntensity = 1 + s.flash * 3 + Math.sin(this.t * 4) * 0.3;
    }
    this.core.flash = Math.max(0, this.core.flash - dt * 6);
    this.coreMat.emissiveIntensity = (this.shieldsUp ? 0.6 : 2.2) + this.core.flash * 3 + Math.sin(this.t * 5) * 0.4;
    this.mat.emissive.multiplyScalar(Math.exp(-dt * 2));

    const rage = !this.shieldsUp;
    const dx = P.pos.x - this.pos.x,
      dz = P.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    this.updateRing(dt);
    if (!P.alive) return;

    const face = Math.atan2(-dx, -dz);
    let dyaw = Math.atan2(Math.sin(face - this.yaw), Math.cos(face - this.yaw));
    this.stompCd -= dt;
    this.throwCd -= dt;
    const arms = this.act ? 1 : 0;

    if (this.act === 'stomp') {
      this.actT -= dt;
      const p = 1 - this.actT / 0.9;
      this.legR.rotation.x = -Math.sin(Math.min(1, p) * Math.PI) * 0.8;
      this.torso.position.y = 4.4 + Math.sin(Math.min(1, p) * Math.PI) * 0.4;
      if (this.actT <= 0) {
        this.act = null;
        this.stompCd = rage ? 3 : 4.5;
        this.legR.rotation.x = 0;
        this.ring.position.set(this.pos.x, 0.08, this.pos.z);
        this.ringR = 1;
        this.ring.visible = true;
        this.ringHit = false;
        g.sound.explosion?.(0.9);
        g.effects.burst(_v.set(this.pos.x, 0.2, this.pos.z), new THREE.Vector3(0, 1, 0), 30, 0xe0d8e4, 7, 0.9, 1.6);
        P.shake = Math.min(1, (P.shake || 0) + Math.max(0, 1 - dist / 30));
      }
    } else if (this.act === 'throw') {
      this.actT -= dt;
      const p = 1 - this.actT / 0.8;
      this.armR.rotation.x = -Math.sin(Math.min(1, p) * Math.PI * 0.9) * 2.4;
      if (this.actT <= 0) {
        this.act = null;
        this.throwCd = rage ? 2.2 : 3.2;
        this.armR.rotation.x = 0;
        this.throwRock();
      }
    } else {
      // caminar
      this.yaw += dyaw * Math.min(1, dt * 1.5);
      const speed = dist > 6 ? (rage ? 2.8 : 1.9) : 0;
      this.vel.x = -Math.sin(this.yaw) * speed;
      this.vel.z = -Math.cos(this.yaw) * speed;
      this.vel.y = -1;
      moveBody(g.level.boxes, this.pos, this.vel, dt, 1.3, 6.5, { grounded: true, step: 1.2 });
      this.pos.y = Math.max(0, this.pos.y);
      const sw = Math.sin(this.t * 3) * Math.min(1, speed);
      this.legL.rotation.x = sw * 0.45;
      this.legR.rotation.x = -sw * 0.45;
      this.armL.rotation.x = -sw * 0.35;
      this.armR.rotation.x = sw * 0.35;
      this.torso.position.y = 4.4 + Math.abs(sw) * 0.15;
      if (speed > 0 && Math.abs(sw) > 0.98 && !this._stepped) {
        this._stepped = true;
        g.sound.land(25);
        P.shake = Math.min(1, (P.shake || 0) + Math.max(0, 1 - dist / 25) * 0.25);
      }
      if (Math.abs(sw) < 0.5) this._stepped = false;

      if (dist < 9 && this.stompCd <= 0) {
        this.act = 'stomp';
        this.actT = 0.9;
        g.sound.enemyCharge(0, 1);
      } else if (dist >= 9 && this.throwCd <= 0 && lineOfSight(g.level.boxes, _v.set(this.pos.x, 5.5, this.pos.z), g.camera.position)) {
        this.act = 'throw';
        this.actT = 0.8;
      }
    }
    this.group.rotation.y = this.yaw;
    void arms;
  }

  throwRock() {
    const g = this.game,
      P = g.player;
    const from = this.armR.getWorldPosition(new THREE.Vector3());
    from.y += 1;
    const target = P.pos.clone().addScaledVector(P.vel, 0.6);
    target.y += 0.5;
    // tiro parabólico: velocidad para llegar en t segundos
    const d = target.clone().sub(from);
    const horiz = Math.hypot(d.x, d.z);
    const t = THREE.MathUtils.clamp(horiz / 20, 0.6, 1.8);
    const grav = 12;
    const vel = new THREE.Vector3(d.x / t, (d.y + 0.5 * grav * t * t) / t, d.z / t);
    const speed = vel.length();
    g.projectiles.fire(from, vel.normalize(), speed, 20, { gravity: grav, splash: 3.5, rock: true });
    g.sound.launch?.();
  }

  updateRing(dt) {
    if (!this.ring.visible) return;
    const g = this.game,
      P = g.player;
    this.ringR += dt * 14;
    this.ring.scale.setScalar(this.ringR);
    this.ring.material.opacity = Math.max(0, 0.9 - this.ringR / 18);
    const d = Math.hypot(P.pos.x - this.ring.position.x, P.pos.z - this.ring.position.z);
    // se esquiva saltando: solo golpea a quien está en el suelo
    if (!this.ringHit && Math.abs(d - this.ringR) < 0.9 && P.pos.y < 0.4 && P.alive) {
      this.ringHit = true;
      P.damage(20, this.ring.position);
      P.vel.y = 6;
    }
    if (this.ringR > 18) this.ring.visible = false;
  }
}
