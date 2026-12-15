// Gancho de cristal: se engancha a los anclajes marcados del nivel y tira del
// jugador hacia ellos. Clic derecho / G / botón táctil / RB del mando.
import * as THREE from 'three';
import { raycastWorld } from './physics.js';
import { crystalMat, glowMat, rodGeometry } from './materials.js';

const RANGE = 34,
  CONE = 0.2,
  PULL = 24,
  MAX_T = 2.2;
const _f = new THREE.Vector3();
const _d = new THREE.Vector3();
const _a = new THREE.Vector3();
const _from = new THREE.Vector3();
const _hit = {};
const _m = new THREE.Matrix4();
const _e = new THREE.Euler();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const MAX_ANCHORS = 32;

export class Grapple {
  constructor(scene) {
    this.scene = scene;
    this.anchors = [];
    // Todos los anclajes se dibujan con dos mallas instanciadas (cristal y aro);
    // el que está apuntado sale de ellas y se dibuja aparte, encendido.
    const core = new THREE.OctahedronGeometry(0.45, 0),
      ring = new THREE.TorusGeometry(0.7, 0.05, 4, 18);
    const off = crystalMat(0xbff8ff, 0x3fd8ff, 0.8),
      on = crystalMat(0xffffff, 0xffe080, 1.4);
    this.sets = [core, ring].map(geo => {
      const many = new THREE.InstancedMesh(geo, off, MAX_ANCHORS);
      many.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      many.frustumCulled = false;
      many.count = 0;
      const lit = new THREE.Mesh(geo, on);
      lit.visible = false;
      scene.add(many, lit);
      return { many, lit };
    });
    this.rope = new THREE.Mesh(rodGeometry(0.025), glowMat(0xbff8ff, 0.85));
    this.rope.visible = false;
    scene.add(this.rope);
    this.target = null;
    this.active = null;
    this.cd = 0;
  }

  /** Anclajes del nivel (vacío si la zona no tiene). */
  setAnchors(points) {
    this.cancel();
    this.target = null;
    this.anchors = (points || []).slice(0, MAX_ANCHORS).map(p => ({ pos: p.clone() }));
    for (const { many, lit } of this.sets) {
      many.count = this.anchors.length;
      lit.visible = false;
    }
    if (this.enabled) this.draw(0);
  }

  get enabled() {
    return this.anchors.length > 0;
  }

  cancel(player) {
    this.active = null;
    this.rope.visible = false;
    if (player) player.grappling = false;
  }

  draw(t) {
    const on = this.active || this.target;
    this.sets.forEach(({ many, lit }, i) => {
      if (i) _e.set(t * 1.5, t, 0);
      else _e.set(0, t * 2, 0);
      _m.makeRotationFromEuler(_e);
      this.anchors.forEach((a, k) => many.setMatrixAt(k, a === on ? ZERO : _m.setPosition(a.pos)));
      many.instanceMatrix.needsUpdate = true;
      lit.visible = !!on;
      if (on) {
        lit.rotation.copy(_e);
        lit.position.copy(on.pos);
      }
    });
  }

  update(dt, input, game) {
    const { player, camera, sound } = game;
    this.cd -= dt;
    if (this.enabled) this.draw(performance.now() * 0.001);
    if (!this.enabled) {
      this.target = null;
      return;
    }

    // anclaje apuntado: dentro del cono de la mira y con línea de visión
    this.target = null;
    if (player.alive && !this.active) {
      camera.getWorldDirection(_f);
      let best = CONE;
      for (const a of this.anchors) {
        _d.subVectors(a.pos, camera.position);
        const dist = _d.length();
        if (dist > RANGE || dist < 2) continue;
        _d.divideScalar(dist);
        const ang = Math.acos(THREE.MathUtils.clamp(_d.dot(_f), -1, 1));
        if (ang > best) continue;
        if (raycastWorld(game.level.boxes, camera.position, _d, dist - 0.8, _hit)) continue;
        best = ang;
        this.target = a;
      }
    }

    const fire = input.pressed.has('Mouse2') || input.pressed.has('KeyG') || input.pressed.has('TouchGrapple') || input.pressed.has('PadRB');
    if (fire && this.target && this.cd <= 0 && !this.active) {
      this.active = this.target;
      this.activeT = 0;
      player.grappling = true;
      sound.grapple?.();
      game.onGrapple?.();
    } else if (fire && this.active) {
      this.release(player); // segundo toque: soltar
    }

    if (this.active) {
      this.activeT += dt;
      _a.copy(this.active.pos);
      _d.subVectors(_a, player.pos);
      _d.y -= 1.2; // el anclaje queda a la altura del pecho
      const dist = _d.length();
      _d.divideScalar(Math.max(dist, 1e-3));
      player.vel.copy(_d).multiplyScalar(PULL * Math.min(1, 0.4 + this.activeT * 3));
      // cuerda desde el arma al anclaje
      const from = game.weapon.muzzle.getWorldPosition(_from);
      this.rope.position.copy(from);
      this.rope.lookAt(_a);
      this.rope.scale.set(1, 1, from.distanceTo(_a));
      this.rope.visible = true;
      if (dist < 1.4 || this.activeT > MAX_T || !player.alive) this.release(player, true);
    }
  }

  release(player, arrived = false) {
    this.active = null;
    this.rope.visible = false;
    player.grappling = false;
    this.cd = 0.35;
    // al llegar, impulso hacia arriba para subir al borde
    player.vel.multiplyScalar(0.35);
    if (arrived) player.vel.y = Math.max(player.vel.y, 7.5);
  }
}
