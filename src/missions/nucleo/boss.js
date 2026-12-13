// La Soberana de Sal (jefa final). Flota sobre el estrado y alterna ciclos de
// ataque con breves ventanas en las que desciende y expone su corazón.
//  Fase 1: espiral de proyectiles + disparos dirigidos
//  Fase 2: dos rayos giratorios (saltar / agacharse) + Espejismos
//  Fase 3: golpes con onda de choque, ráfagas dirigidas y espiral rápida
import * as THREE from 'three';
import { Part } from '../../engine/bossPart.js';

const _v = new THREE.Vector3();
const HOVER = 7.5,
  LOW = 3;

export class Sovereign {
  constructor(game, level = 1) {
    this.game = game;
    this.name = 'LA SOBERANA DE SAL';
    this.group = new THREE.Group();
    this.pos = this.group.position;
    this.active = false;
    this.dead = false;
    this.t = 0;
    this.state = 'intro';
    this.stateT = 2.5;
    this.exposed = false;
    this.phase = 1;
    this.spiralA = 0;
    this.fireT = 0;
    this.aimT = 2;
    this.slamT = 3;

    this.pivot = new THREE.Group();
    this.pivot.position.y = 20;
    this.group.add(this.pivot);
    this.bodyMat = new THREE.MeshStandardMaterial({
      color: 0xffd0f0,
      emissive: 0xff40b0,
      emissiveIntensity: 0.6,
      roughness: 0.15,
      metalness: 0.3,
      flatShading: true,
    });
    const body = new THREE.Mesh(new THREE.OctahedronGeometry(2.6, 0), this.bodyMat);
    body.scale.y = 1.6;
    body.castShadow = true;
    this.pivot.add(body);
    this.rings = [];
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xffe0f8, emissive: 0xff70d0, emissiveIntensity: 1.2, flatShading: true });
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(4 + i * 0.9, 0.14, 4, 32), ringMat);
      r.rotation.x = Math.PI / 2 + (i - 1) * 0.4;
      this.pivot.add(r);
      this.rings.push(r);
    }
    this.orbit = new THREE.Group();
    const oMat = new THREE.MeshStandardMaterial({ color: 0xc8f4ff, emissive: 0x40c8ff, emissiveIntensity: 1.4, flatShading: true });
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), oMat);
      const a = (i / 6) * Math.PI * 2;
      m.position.set(Math.cos(a) * 6.5, 0, Math.sin(a) * 6.5);
      m.scale.y = 1.8;
      this.orbit.add(m);
    }
    this.pivot.add(this.orbit);
    const hp = (1 + 0.1 * (level - 1)) * (game.diff?.hp ?? 1);
    this.core = new Part(this, body, 3, Math.round(2600 * hp), 0xffc0e8);
    this.core.isCore = true;
    this.shields = [];
    this.parts = [this.core];

    // rayos giratorios
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xff70d0, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    this.beams = [0, 1].map(() => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1, 0.25, 0.25).translate(0.5, 0, 0), beamMat.clone());
      b.visible = false;
      game.scene.add(b);
      return b;
    });
    // onda de choque
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0xffd0f0,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.ring.visible = false;
    this.ringR = 0;
    game.scene.add(this.ring);
  }

  get shieldsUp() {
    return !this.exposed;
  }
  get shieldsLeft() {
    return 0;
  }
  get hpFrac() {
    return Math.max(0, this.core.hp / this.core.maxHp);
  }

  activate() {
    this.active = true;
    this.game.scene.add(this.group);
    this.game.sound.enemyCharge(0, 1);
  }
  dispose() {
    const s = this.game.scene;
    s.remove(this.group, this.ring);
    for (const b of this.beams) s.remove(b);
  }

  onImmune() {
    this.game.hud.toast('Su coraza es impenetrable: espera a que descienda', 'warn', 1.2);
  }

  onPartDestroyed(p) {
    const g = this.game;
    const at = p.mesh.getWorldPosition(new THREE.Vector3());
    for (let i = 0; i < 4; i++) g.effects.burst(at, _v.set(0, 1, 0), 50, [0xffc0e8, 0x7fe8ff, 0xffffff, 0xa88cff][i], 10, 1.8, 3);
    g.effects.explosion?.(at, 14);
    g.sound.explosion?.(1);
    g.sound.kill();
    this.dead = true;
    this.active = false;
    this.dispose();
    g.onBossKilled?.();
  }

  update(dt) {
    if (!this.active) return;
    const g = this.game,
      P = g.player;
    this.t += dt;
    this.stateT -= dt;
    this.core.flash = Math.max(0, this.core.flash - dt * 6);
    this.bodyMat.emissiveIntensity = (this.exposed ? 2.4 : 0.6) + this.core.flash * 3 + Math.sin(this.t * 4) * 0.25;
    const spin = this.exposed ? 0.2 : 1 + this.phase * 0.4;
    this.rings.forEach((r, i) => {
      r.rotation.z += dt * spin * (i % 2 ? -1 : 1);
    });
    this.orbit.rotation.y += dt * spin;
    this.pivot.rotation.y += dt * 0.3;
    this.updateRing(dt);

    // cambio de fase según la vida
    const ph = this.hpFrac > 0.66 ? 1 : this.hpFrac > 0.33 ? 2 : 3;
    if (ph !== this.phase) {
      this.phase = ph;
      g.hud.banner('¡La Soberana se enfurece!', ph === 2 ? 'Rayos giratorios: salta o agáchate' : 'Ondas de choque: salta para esquivarlas', 3);
      g.sound.waveStart();
      g.effects.explosion?.(this.pivot.getWorldPosition(new THREE.Vector3()), 10);
      for (let i = 0; i < (ph === 2 ? 2 : 3); i++) {
        const a = Math.random() * Math.PI * 2;
        g.spawnEnemy('espejismo', new THREE.Vector3(Math.cos(a) * 20, 0, Math.sin(a) * 20), { hunt: true });
      }
    }

    switch (this.state) {
      case 'intro':
        this.pivot.position.y = THREE.MathUtils.lerp(this.pivot.position.y, HOVER, dt * 1.5);
        if (this.stateT <= 0) {
          this.state = 'attack';
          this.stateT = 9;
        }
        break;
      case 'attack':
        this.pivot.position.y = THREE.MathUtils.lerp(this.pivot.position.y, HOVER + Math.sin(this.t) * 0.6, dt * 3);
        if (P.alive) this.attack(dt);
        if (this.stateT <= 0 && !this.sweep) {
          this.state = 'descend';
          this.stateT = 1;
          this.beams.forEach(b => (b.visible = false));
        }
        break;
      case 'descend':
        this.pivot.position.y = THREE.MathUtils.lerp(this.pivot.position.y, LOW, dt * 5);
        if (this.stateT <= 0) {
          this.state = 'exposed';
          this.stateT = 5.5;
          this.exposed = true;
          g.hud.toast('¡Ahora! Dispara a su corazón', 'good', 2);
          g.sound.waveClear();
        }
        break;
      case 'exposed':
        this.pivot.position.y = LOW + Math.sin(this.t * 2) * 0.2;
        if (this.stateT <= 0) {
          this.exposed = false;
          this.state = 'ascend';
          this.stateT = 1;
        }
        break;
      case 'ascend':
        this.pivot.position.y = THREE.MathUtils.lerp(this.pivot.position.y, HOVER, dt * 4);
        if (this.stateT <= 0) {
          this.state = 'attack';
          this.stateT = 8 + this.phase;
          this.slamT = 1.5;
        }
        break;
    }
  }

  attack(dt) {
    const g = this.game,
      P = g.player;
    const from = this.pivot.getWorldPosition(new THREE.Vector3());
    // espiral de proyectiles (dos brazos), más rápida en fase 3
    this.fireT -= dt;
    const every = this.phase === 3 ? 0.07 : this.phase === 2 ? 0.14 : 0.09;
    while (this.fireT <= 0) {
      this.fireT += every;
      this.spiralA += 0.33;
      for (const off of [0, Math.PI]) {
        const a = this.spiralA + off;
        const dir = new THREE.Vector3(Math.cos(a), -0.24, Math.sin(a)).normalize();
        g.projectiles.fire(from.clone().addScaledVector(dir, 3), dir, 13, 7);
      }
    }
    // disparos dirigidos con anticipación
    this.aimT -= dt;
    if (this.aimT <= 0) {
      this.aimT = this.phase === 3 ? 1.4 : 2.2;
      const n = this.phase === 3 ? 5 : 3;
      for (let i = 0; i < n; i++) {
        const target = g.camera.position.clone().addScaledVector(P.vel, 0.5 + i * 0.1);
        target.x += (i - (n - 1) / 2) * 1.2;
        const dir = target.sub(from).normalize();
        g.projectiles.fire(from.clone().addScaledVector(dir, 3), dir, 20, 9);
      }
      g.sound.enemyShot(0, 1);
    }
    // fase 2: rayos giratorios
    if (this.phase >= 2) {
      if (!this.sweep && this.stateT > 3.5 && this.stateT < 7)
        this.sweep = { t: 0, tele: 0.9, dur: 3.2, start: Math.random() * Math.PI * 2, dir: Math.random() < 0.5 ? 1 : -1, h: Math.random() < 0.5 ? 0.55 : 1.45 };
      if (this.sweep) this.updateSweep(dt);
    }
    // fase 3: golpes con onda de choque
    if (this.phase === 3) {
      this.slamT -= dt;
      if (this.slamT <= 0 && !this.ring.visible) {
        this.slamT = 3;
        this.ring.position.set(0, 0.08, 0);
        this.ringR = 2;
        this.ring.visible = true;
        this.ringHit = false;
        g.sound.explosion?.(0.9);
        P.shake = Math.min(1, (P.shake || 0) + 0.6);
      }
    }
  }

  updateSweep(dt) {
    const g = this.game,
      P = g.player,
      sw = this.sweep;
    sw.t += dt;
    const len = 36;
    for (const [i, b] of this.beams.entries()) {
      b.visible = true;
      b.position.set(0, sw.h, 0);
      if (sw.t < sw.tele) {
        b.material.opacity = 0.15 + (Math.sin(sw.t * 40) > 0 ? 0.2 : 0);
        b.scale.set(len, 1, 1);
        b.rotation.set(0, sw.start + i * Math.PI, 0);
        continue;
      }
      b.material.opacity = 0.85;
      b.scale.set(len, 2.2, 2.2);
      b.rotation.set(0, sw.start + i * Math.PI + sw.dir * ((sw.t - sw.tele) / sw.dur) * Math.PI * 2, 0);
    }
    if (sw.t < sw.tele) {
      if (!sw.warned) {
        sw.warned = true;
        g.hud.toast(sw.h < 1 ? '¡Salta!' : '¡Agáchate!', 'warn', 1.2);
      }
      return;
    }
    const p = (sw.t - sw.tele) / sw.dur;
    const dist = Math.hypot(P.pos.x, P.pos.z);
    const pa = Math.atan2(-P.pos.z, P.pos.x);
    for (let i = 0; i < 2; i++) {
      const ang = sw.start + i * Math.PI + sw.dir * p * Math.PI * 2;
      const diff = Math.atan2(Math.sin(pa - ang), Math.cos(pa - ang));
      if (!sw.hitT && dist < len && Math.abs(diff) < 0.07 && P.alive && sw.h > P.pos.y && sw.h < P.pos.y + P.height) {
        P.damage(20, this.pos);
        sw.hitT = 0.6;
      }
    }
    if (sw.hitT) sw.hitT = Math.max(0, sw.hitT - dt);
    if (p >= 1) {
      this.sweep = null;
      this.beams.forEach(b => (b.visible = false));
    }
  }

  updateRing(dt) {
    if (!this.ring.visible) return;
    const P = this.game.player;
    this.ringR += dt * 13;
    this.ring.scale.setScalar(this.ringR);
    this.ring.material.opacity = Math.max(0, 0.9 - this.ringR / 34);
    const d = Math.hypot(P.pos.x, P.pos.z);
    if (!this.ringHit && Math.abs(d - this.ringR) < 0.9 && P.pos.y < 0.4 && P.alive) {
      this.ringHit = true;
      P.damage(18, this.pos);
      P.vel.y = 6;
    }
    if (this.ringR > 34) this.ring.visible = false;
  }
}
