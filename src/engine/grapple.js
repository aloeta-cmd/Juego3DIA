// Gancho de cristal: se engancha a los anclajes marcados del nivel y tira del
// jugador hacia ellos. Clic derecho / G / botón táctil / RB del mando.
import * as THREE from 'three';
import { raycastWorld } from './physics.js';

const RANGE = 34,
  CONE = 0.2,
  PULL = 24,
  MAX_T = 2.2;
const _f = new THREE.Vector3();
const _d = new THREE.Vector3();
const _a = new THREE.Vector3();
const _hit = {};

export class Grapple {
  constructor(scene) {
    this.scene = scene;
    this.anchors = [];
    this.group = new THREE.Group();
    scene.add(this.group);
    this.anchorGeo = new THREE.OctahedronGeometry(0.45, 0);
    this.ringGeo = new THREE.TorusGeometry(0.7, 0.05, 4, 18);
    this.mat = new THREE.MeshStandardMaterial({ color: 0xbff8ff, emissive: 0x3fd8ff, emissiveIntensity: 0.8, flatShading: true });
    this.matOn = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe080, emissiveIntensity: 1.4, flatShading: true });
    this.rope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 1, 5, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xbff8ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.rope.visible = false;
    scene.add(this.rope);
    this.target = null;
    this.active = null;
    this.cd = 0;
  }

  /** Anclajes del nivel (vacío si la zona no tiene). */
  setAnchors(points) {
    for (const a of this.anchors) this.group.remove(a.mesh);
    this.anchors = (points || []).map(p => {
      const mesh = new THREE.Group();
      const core = new THREE.Mesh(this.anchorGeo, this.mat);
      const ring = new THREE.Mesh(this.ringGeo, this.mat);
      mesh.add(core, ring);
      mesh.position.copy(p);
      this.group.add(mesh);
      return { pos: p.clone(), mesh, core, ring };
    });
    this.cancel();
  }

  get enabled() {
    return this.anchors.length > 0;
  }

  cancel(player) {
    this.active = null;
    this.rope.visible = false;
    if (player) player.grappling = false;
  }

  update(dt, input, game) {
    const { player, camera, sound } = game;
    this.cd -= dt;
    const t = performance.now() * 0.001;
    for (const a of this.anchors) {
      a.ring.rotation.x = t * 1.5;
      a.ring.rotation.y = t;
      a.core.rotation.y = t * 2;
      const on = a === this.target || a === this.active;
      a.core.material = a.ring.material = on ? this.matOn : this.mat;
    }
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
      const from = game.weapon.muzzle.getWorldPosition(new THREE.Vector3());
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
