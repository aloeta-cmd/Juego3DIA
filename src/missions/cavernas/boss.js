// La Geoda Madre: emerge de una de las tres pozas, se abre y ataca; luego se
// sumerge y reaparece en otra. Solo es vulnerable mientras está abierta.
// Ataques: rayo giratorio a ras de suelo (saltar) o a media altura (agacharse)
// y bombardeo de salmuera con avisos en el suelo.
import * as THREE from 'three';
import { Part } from '../../engine/bossPart.js';

const _v = new THREE.Vector3();

export class Geode {
  constructor(game, pools, level = 1) {
    this.game = game;
    this.name = 'LA GEODA MADRE';
    this.pools = pools;
    this.poolIdx = 0;
    this.group = new THREE.Group();
    this.pos = this.group.position;
    this.active = false;
    this.dead = false;
    this.t = 0;
    this.state = 'hidden';
    this.stateT = 1.5;
    this.open = false;

    // cáscara de roca (dos mitades que se abren) y núcleo-ojo de cristal
    const rock = new THREE.MeshStandardMaterial({ color: 0x4a4e5a, roughness: 0.9, flatShading: true });
    const lining = new THREE.MeshStandardMaterial({ color: 0xc8a8ff, emissive: 0x6040c0, emissiveIntensity: 0.8, roughness: 0.2, flatShading: true });
    const half = () => {
      const g = new THREE.Group();
      const shell = new THREE.Mesh(new THREE.SphereGeometry(3.2, 9, 6, 0, Math.PI), rock);
      const inner = new THREE.Mesh(new THREE.SphereGeometry(3.0, 9, 6, 0, Math.PI), lining);
      inner.material.side = THREE.BackSide;
      shell.castShadow = true;
      g.add(shell, inner);
      // cristales del interior
      for (let i = 0; i < 7; i++) {
        const c = new THREE.Mesh(new THREE.ConeGeometry(0.25, 1 + Math.random(), 5), lining);
        const a = Math.random() * Math.PI,
          b = (Math.random() - 0.5) * 2;
        c.position.set(Math.cos(a) * 2.4, b, Math.sin(a) * 2.4);
        c.lookAt(0, 0, 0);
        c.rotateX(Math.PI / 2);
        g.add(c);
      }
      return g;
    };
    this.left = half();
    this.right = half();
    this.left.rotation.y = Math.PI / 2; // mitad que mira a -x
    this.right.rotation.y = -Math.PI / 2; // mitad que mira a +x
    this.shellPivot = new THREE.Group();
    this.shellPivot.add(this.left, this.right);
    this.shellPivot.position.y = 2.2;
    this.group.add(this.shellPivot);

    this.eyeMat = new THREE.MeshStandardMaterial({ color: 0xffe0f8, emissive: 0xff40c0, emissiveIntensity: 1.5, flatShading: true });
    const eye = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2, 1), this.eyeMat);
    eye.position.y = 2.2;
    this.group.add(eye);
    const hp = (1 + 0.1 * (level - 1)) * (game.diff?.hp ?? 1);
    this.core = new Part(this, eye, 1.4, Math.round(1500 * hp), 0xffc0f0);
    this.core.isCore = true;
    this.shields = [];
    this.parts = [this.core];

    // rayo giratorio
    this.beam = new THREE.Mesh(
      new THREE.BoxGeometry(1, 0.22, 0.22).translate(0.5, 0, 0),
      new THREE.MeshBasicMaterial({ color: 0xff70d0, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.beam.visible = false;
    this.group.add(this.beam);
    // avisos del bombardeo
    this.marks = [];
    const markGeo = new THREE.RingGeometry(2.1, 2.5, 24).rotateX(-Math.PI / 2);
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(
        markGeo,
        new THREE.MeshBasicMaterial({ color: 0xff60a0, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }),
      );
      m.visible = false;
      m.life = 0;
      game.scene.add(m);
      this.marks.push(m);
    }
  }

  get shieldsUp() {
    return !this.open;
  } // cerrada = inmune
  get shieldsLeft() {
    return 0;
  }
  get hpFrac() {
    return Math.max(0, this.core.hp / this.core.maxHp);
  }

  activate() {
    this.active = true;
    this.game.scene.add(this.group);
    this.moveToPool(0);
    this.group.position.y = -6;
  }

  dispose() {
    this.game.scene.remove(this.group);
    for (const m of this.marks) this.game.scene.remove(m);
  }

  moveToPool(i) {
    this.poolIdx = i;
    const p = this.pools[i];
    this.group.position.set(p.x, -6, p.z);
  }

  onImmune() {
    this.game.hud.toast('Está cerrada: espera a que se abra', 'warn', 1.2);
  }

  onPartDestroyed(p) {
    const g = this.game;
    const at = p.mesh.getWorldPosition(new THREE.Vector3());
    for (let i = 0; i < 3; i++) g.effects.burst(at, _v.set(0, 1, 0), 40, i ? 0xc8a8ff : 0xffc0f0, 9, 1.5, 2.6);
    g.effects.explosion?.(at, 9);
    g.sound.explosion?.(1);
    g.sound.kill();
    this.dead = true;
    this.active = false;
    this.beam.visible = false;
    this.dispose();
    g.onBossKilled?.();
    for (let i = 0; i < 3; i++) g.pickups.spawn(i ? 'ammo' : 'health', _v.set(at.x + (i - 1) * 1.5, 0, at.z + 5));
  }

  phaseMul() {
    const f = this.hpFrac;
    return f < 0.3 ? 1.6 : f < 0.6 ? 1.3 : 1;
  }

  update(dt) {
    if (!this.active) return;
    const g = this.game;
    this.t += dt;
    this.stateT -= dt;
    this.core.flash = Math.max(0, this.core.flash - dt * 6);
    this.eyeMat.emissiveIntensity = (this.open ? 2.5 : 0.6) + this.core.flash * 3 + Math.sin(this.t * 6) * 0.3;
    this.group.rotation.y += dt * 0.25;
    const k = this.phaseMul();

    switch (this.state) {
      case 'hidden':
        this.group.position.y = -6;
        if (this.stateT <= 0) {
          // reaparece en otra poza; durante la espera salen esbirros
          let i;
          do {
            i = Math.floor(Math.random() * this.pools.length);
          } while (i === this.poolIdx && this.pools.length > 1);
          this.moveToPool(i);
          this.state = 'rise';
          this.stateT = 1.2;
          g.sound.enemyCharge(0, 1);
          g.effects.burst(_v.set(this.pos.x, 0.3, this.pos.z), new THREE.Vector3(0, 1, 0), 30, 0x7fe8ff, 7, 1, 1.6);
        }
        break;
      case 'rise': {
        const p = 1 - this.stateT / 1.2;
        this.group.position.y = THREE.MathUtils.lerp(-6, -0.3, THREE.MathUtils.smoothstep(p, 0, 1));
        if (this.stateT <= 0) {
          this.state = 'attack';
          this.stateT = 9;
          this.attackPlan = ['open', Math.random() < 0.5 ? 'sweepLow' : 'sweepHigh', 'mortar', k > 1 ? 'sweepBoth' : 'mortar', 'close'];
          this.step = -1;
          this.stepT = 0;
        }
        break;
      }
      case 'attack':
        this.runPlan(dt, k);
        break;
      case 'sink': {
        const p = 1 - this.stateT / 1;
        this.group.position.y = THREE.MathUtils.lerp(-0.3, -6, p);
        if (this.stateT <= 0) {
          this.state = 'hidden';
          this.stateT = 3 / k;
          for (let i = 0; i < 2; i++) {
            const a = Math.random() * Math.PI * 2;
            g.spawnEnemy(Math.random() < 0.6 ? 'esquirla' : 'espejismo', _v.set(this.pos.x + Math.cos(a) * 7, 0, this.pos.z + Math.sin(a) * 7).clone(), {
              hunt: true,
            });
          }
        }
        break;
      }
    }
    // apertura de la cáscara
    const openK = this.open ? 1 : 0;
    this.openAnim = (this.openAnim || 0) + (openK - (this.openAnim || 0)) * Math.min(1, dt * 4);
    this.left.position.x = -this.openAnim * 1.6;
    this.right.position.x = this.openAnim * 1.6;
    this.left.rotation.z = this.openAnim * 0.5;
    this.right.rotation.z = -this.openAnim * 0.5;
    this.updateMarks(dt);
  }

  runPlan(dt, k) {
    const g = this.game;
    this.stepT -= dt;
    if (this.stepT > 0 && !this.sweep) return;
    if (this.sweep) {
      this.updateSweep(dt, k);
      return;
    }
    this.step++;
    const s = this.attackPlan[this.step];
    if (!s) return;
    if (s === 'open') {
      this.open = true;
      this.stepT = 1.2;
      g.sound.waveStart();
    } else if (s === 'close') {
      this.open = false;
      this.state = 'sink';
      this.stateT = 1;
    } else if (s.startsWith('sweep')) {
      const heights = s === 'sweepLow' ? [0.55] : s === 'sweepHigh' ? [1.45] : [0.55, 1.45];
      this.sweep = { heights, t: 0, tele: 0.9, dur: 2.6 / k, start: Math.random() * Math.PI * 2, dir: Math.random() < 0.5 ? 1 : -1, hit: false };
      g.hud.toast(heights.length > 1 ? '¡Rayo doble!' : heights[0] < 1 ? '¡Salta!' : '¡Agáchate!', 'warn', 1.2);
    } else if (s === 'mortar') {
      this.mortar(k);
      this.stepT = 2.2;
    }
  }

  updateSweep(dt, k) {
    const g = this.game,
      P = g.player,
      sw = this.sweep;
    sw.t += dt;
    const b = this.beam;
    b.visible = true;
    const len = 34;
    b.scale.set(len, 1, 1);
    if (sw.t < sw.tele) {
      // aviso: el rayo aparece fino y parpadea sin girar
      b.material.opacity = 0.15 + (Math.sin(sw.t * 40) > 0 ? 0.2 : 0);
      b.position.y = sw.heights[0];
      b.rotation.set(0, sw.start - this.group.rotation.y, 0);
      return;
    }
    const p = (sw.t - sw.tele) / sw.dur;
    const ang = sw.start + sw.dir * p * Math.PI * 2;
    b.material.opacity = 0.85;
    b.scale.set(len, 2.2, 2.2);
    // alterna entre alturas si es doble
    const h = sw.heights[Math.floor(p * 4) % sw.heights.length];
    b.position.y = h - this.group.position.y;
    b.rotation.set(0, ang - this.group.rotation.y, 0);
    // golpe: el jugador está en el ángulo del rayo y a su altura
    const dx = P.pos.x - this.pos.x,
      dz = P.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    const pa = Math.atan2(-dz, dx); // mismo sentido que la rotación Y del rayo (eje +x)
    const diff = Math.atan2(Math.sin(pa - ang), Math.cos(pa - ang));
    const yb = h; // altura absoluta del rayo (la poza está a nivel 0)
    if (!sw.hitT && dist < len && Math.abs(diff) < 0.08 && P.alive && yb > P.pos.y && yb < P.pos.y + P.height) {
      P.damage(22, this.pos);
      sw.hitT = 0.6;
    }
    if (sw.hitT) sw.hitT = Math.max(0, sw.hitT - dt);
    if (p >= 1) {
      this.sweep = null;
      b.visible = false;
      this.stepT = 0.4;
    }
  }

  mortar(k) {
    const g = this.game,
      P = g.player;
    const n = Math.round(4 * k);
    const from = new THREE.Vector3(this.pos.x, 3.5, this.pos.z);
    for (let i = 0; i < n; i++) {
      const target = P.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 8, 0, (Math.random() - 0.5) * 8));
      if (i === 0) target.copy(P.pos).addScaledVector(P.vel, 1.1);
      target.y = P.pos.y;
      const d = target.clone().sub(from);
      const t = 1.4 + Math.random() * 0.4,
        grav = 14;
      const vel = new THREE.Vector3(d.x / t, (d.y + 0.5 * grav * t * t) / t, d.z / t);
      const speed = vel.length();
      g.projectiles.fire(from, vel.normalize(), speed, 14, { gravity: grav, splash: 2.6 });
      const m = this.marks.find(m => m.life <= 0);
      if (m) {
        m.position.set(target.x, target.y + 0.06, target.z);
        m.life = t;
        m.max = t;
        m.visible = true;
      }
    }
    g.sound.launch?.();
  }

  updateMarks(dt) {
    for (const m of this.marks) {
      if (m.life <= 0) continue;
      m.life -= dt;
      const p = 1 - m.life / m.max;
      m.scale.setScalar(1.3 - p * 0.3);
      m.material.opacity = 0.4 + p * 0.5;
      if (m.life <= 0) m.visible = false;
    }
  }
}
