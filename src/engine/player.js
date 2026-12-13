// Controlador en primera persona.
import * as THREE from 'three';
import { moveBody } from './physics.js';

const RADIUS = 0.38,
  HEIGHT = 1.75,
  EYE = 1.62,
  CROUCH_H = 1.15,
  CROUCH_EYE = 1.05,
  CROUCH_SPEED = 3.3;
const WALK = 6.2,
  SPRINT = 9.6,
  ACCEL_GROUND = 60,
  ACCEL_AIR = 12,
  GRAVITY = 24,
  JUMP = 8;

export class Player {
  constructor(camera, level) {
    this.camera = camera;
    this.level = level;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.kickPitch = 0;
    this.kickYaw = 0; // retroceso visual que se recupera
    this.onGround = false;
    this.eyeY = EYE; // altura de cámara suavizada (escalones)
    this.bobT = 0;
    this.bobAmount = 0;
    this.radius = RADIUS;
    this.height = HEIGHT;
    this.maxHealth = 100;
    this.reset();
  }

  reset() {
    if (this.level) this.pos.copy(this.level.playerStart);
    this.vel.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = 0;
    this.kickPitch = 0;
    this.kickYaw = 0;
    this.health = this.maxHealth;
    this.alive = true;
    this.camY = this.pos.y + EYE;
    this.landKick = 0;
    this.shake = 0;
    this.sinceHurt = 99;
    this.dmgTakenMul = this.dmgTakenMul ?? 1;
    this.regenCap = this.regenCap ?? 40;
    this.motion = this.motion ?? 1;
    this.sprinting = false;
    this.crouching = false;
    this.crouchK = 0;
    this.grappling = false;
    this.height = HEIGHT;
    this.speed = 0;
  }

  get eye() {
    return this.camera.position;
  }

  addRecoil(pitch, yaw) {
    // parte del retroceso se queda (hay que compensar), parte se recupera sola
    this.pitch += pitch * 0.45;
    this.yaw += yaw * 0.45;
    this.kickPitch += pitch * 0.55;
    this.kickYaw += yaw * 0.55;
  }

  update(dt, input, sens) {
    if (this.alive) {
      const [lx, ly] = input.consumeLook();
      const k = 0.0022 * sens;
      this.yaw -= lx * k;
      this.pitch -= ly * k * (input.invertY ? -1 : 1);
    } else input.consumeLook();
    this.pitch = THREE.MathUtils.clamp(this.pitch, -1.5, 1.5);

    // movimiento deseado
    let mx = this.alive ? input.moveX : 0,
      my = this.alive ? input.moveY : 0;
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }
    // agacharse: solo se levanta si hay sitio encima
    const wantCrouch = this.alive && input.crouch;
    if (wantCrouch) this.crouching = true;
    else if (this.crouching && this.canStand()) this.crouching = false;
    this.crouchK += ((this.crouching ? 1 : 0) - this.crouchK) * Math.min(1, dt * 12);
    this.height = this.crouching ? CROUCH_H : HEIGHT;
    this.sprinting = this.alive && !this.crouching && input.sprint && my > 0.3;
    // agua salada: frena
    const water = this.level.water;
    this.inWater = !!water && this.pos.y < water.y - 0.05;
    const speed = (this.crouching ? CROUCH_SPEED : this.sprinting ? SPRINT : WALK) * (this.inWater ? 0.62 : 1) * (this.speedMul ?? 1);
    const sin = Math.sin(this.yaw),
      cos = Math.cos(this.yaw);
    // adelante = -Z rotado
    const wx = (mx * cos - my * sin) * speed;
    const wz = (-mx * sin - my * cos) * speed;
    const acc = (this.onGround ? ACCEL_GROUND : ACCEL_AIR) * dt;
    if (!this.grappling) {
      // con el gancho, la velocidad la impone la cuerda
      this.vel.x += THREE.MathUtils.clamp(wx - this.vel.x, -acc, acc);
      this.vel.z += THREE.MathUtils.clamp(wz - this.vel.z, -acc, acc);
      if (this.alive && input.jump && this.onGround) {
        this.vel.y = JUMP;
        this.onGround = false;
        this.onJump?.();
      }
      this.vel.y -= GRAVITY * dt;
    }
    const fallSpeed = this.vel.y;
    const prevY = this.pos.y;
    const res = moveBody(this.level.boxes, this.pos, this.vel, dt, RADIUS, this.height, { grounded: this.onGround });
    if (res.onGround && !this.onGround && fallSpeed < -6) {
      this.landKick = Math.min(0.25, -fallSpeed * 0.018) * this.motion;
      this.onLand?.(-fallSpeed);
    }
    this.onGround = res.onGround;

    // cámara: suaviza subidas de escalón
    const target = this.pos.y + EYE + (CROUCH_EYE - EYE) * this.crouchK;
    if (this.pos.y > prevY + 0.05 && this.onGround) this.camY = Math.min(this.camY, target);
    this.camY += (target - this.camY) * Math.min(1, dt * 18);
    if (Math.abs(target - this.camY) > 1) this.camY = target;

    // balanceo al andar
    const hs = Math.hypot(this.vel.x, this.vel.z);
    this.speed = hs;
    const moving = this.onGround && hs > 0.5;
    this.bobAmount += ((moving ? Math.min(1, hs / WALK) : 0) - this.bobAmount) * Math.min(1, dt * 8);
    this.bobT += dt * hs * 1.25;
    this.landKick *= Math.exp(-dt * 8);

    // recuperación del retroceso
    const rec = Math.exp(-dt * 9);
    this.kickPitch *= rec;
    this.kickYaw *= rec;

    const bobY = Math.sin(this.bobT * 2) * 0.045 * this.bobAmount * this.motion;
    const bobX = Math.cos(this.bobT) * 0.03 * this.bobAmount * this.motion;
    const deathDrop = this.alive ? 0 : -1.2;
    this.shake = Math.max(0, this.shake - dt * 2.5);
    // regeneración lenta hasta 40 tras 6 s sin recibir daño
    this.sinceHurt += dt;
    if (this.alive && this.sinceHurt > 6 && this.health < this.regenCap) this.health = Math.min(this.regenCap, this.health + dt * 4);
    const sh = this.shake * this.shake * 0.06 * this.motion;
    const shx = (Math.random() - 0.5) * sh,
      shy = (Math.random() - 0.5) * sh;
    this.camera.position.set(this.pos.x + bobX * cos + shx, this.camY + bobY - this.landKick + deathDrop + shy, this.pos.z - bobX * sin);
    this.camera.rotation.set(this.pitch + this.kickPitch + shy * 0.5, this.yaw + this.kickYaw + shx * 0.5, (this.alive ? 0 : 0.5) + shx * 0.3, 'YXZ');
  }

  canStand() {
    const p = this.pos;
    for (const b of this.level.boxes) {
      if (
        p.x + RADIUS > b.min.x &&
        p.x - RADIUS < b.max.x &&
        p.z + RADIUS > b.min.z &&
        p.z - RADIUS < b.max.z &&
        p.y + HEIGHT > b.min.y &&
        p.y + CROUCH_H < b.max.y
      )
        return false;
    }
    return true;
  }

  damage(amount, from) {
    if (!this.alive) return;
    amount *= this.dmgTakenMul;
    const before = this.health;
    this.health = Math.max(0, this.health - amount);
    this.sinceHurt = 0;
    this.onDamage?.(before - this.health, from); // solo la vida realmente perdida
    if (this.health <= 0) {
      this.alive = false;
      this.onDeath?.();
    }
  }
}
