// "Fusil Ámbar": carabina de pulsos con disparo por raycast.
import * as THREE from 'three';
import { raycastWorld } from './physics.js';

const MAG = 24, RATE = 9.5, DAMAGE = 22, RELOAD_TIME = 1.55, RANGE = 160;

const _o = new THREE.Vector3();
const _d = new THREE.Vector3();
const _muzzle = new THREE.Vector3();
const _hit = {};

export class Weapon {
  constructor(camera, scene) {
    this.camera = camera;
    this.view = new THREE.Group();
    this.view.position.set(0.14, -0.135, -0.27);
    this.view.scale.setScalar(0.52);
    camera.add(this.view);
    this.model = buildModel();
    this.view.add(this.model);
    this.mag = this.model.getObjectByName('mag');
    this.muzzle = this.model.getObjectByName('muzzle');

    // Fogonazo: dos planos cruzados aditivos + luz puntual
    const flashTex = makeFlashTexture();
    const fm = new THREE.MeshBasicMaterial({ map: flashTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0xffc27a });
    this.flash = new THREE.Group();
    const p1 = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), fm);
    const p2 = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.42), fm); p2.rotation.y = Math.PI / 2; p2.position.z = -0.1;
    const p3 = p2.clone(); p3.rotation.set(0, Math.PI / 2, Math.PI / 2);
    this.flash.add(p1, p2, p3);
    this.flash.visible = false;
    this.muzzle.add(this.flash);
    this.light = new THREE.PointLight(0xffa850, 0, 9, 2);
    this.muzzle.add(this.light);

    this.reset();
    this.sway = new THREE.Vector2();
    this.kick = 0; this.kickRot = 0;
    this.flashT = 0;
  }

  reset() {
    this.ammo = MAG;
    this.reserve = 120;
    this.cooldown = 0;
    this.reloadT = 0;
    this.bloom = 0;
    this.reloading = false;
  }

  get magSize() { return MAG; }

  startReload(sound) {
    if (this.reloading || this.ammo === MAG || this.reserve <= 0) return false;
    this.reloading = true;
    this.reloadT = RELOAD_TIME;
    sound?.reload();
    return true;
  }

  /**
   * game: { level, targets, effects, sound, player, onHit(target,killed) }
   */
  update(dt, input, game) {
    const { player, sound } = game;
    this.cooldown -= dt;
    this.bloom = Math.max(0, this.bloom - dt * 0.09);

    if (this.reloading) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) {
        const need = MAG - this.ammo;
        const take = Math.min(need, this.reserve);
        this.ammo += take; this.reserve -= take;
        this.reloading = false;
      }
    }

    if (player.alive && input.reload) this.startReload(sound);

    if (player.alive && input.fire && this.cooldown <= 0 && !this.reloading) {
      if (this.ammo > 0) {
        this.shoot(game);
        this.cooldown = 1 / RATE;
      } else {
        this.cooldown = 0.25;
        sound.empty();
        if (!this.startReload(sound)) this.emptyClicked = true;
      }
    }

    this.animate(dt, input, player);
  }

  shoot(game) {
    const { level, targets, effects, sound, player } = game;
    this.ammo--;
    sound.shot();
    if (game.stats) game.stats.shots++;
    game.onShot?.();

    // dispersión: base + movimiento + bloom por ráfaga
    const moving = Math.min(1, player.speed / 6);
    const spread = (0.004 + moving * 0.018 + (player.onGround ? 0 : 0.03) + this.bloom) * (player.crouching ? 0.6 : 1);
    this.bloom = Math.min(0.03, this.bloom + 0.0045);

    this.camera.getWorldPosition(_o);
    this.camera.getWorldDirection(_d);
    _d.x += (Math.random() - 0.5) * 2 * spread;
    _d.y += (Math.random() - 0.5) * 2 * spread;
    _d.z += (Math.random() - 0.5) * 2 * spread;
    _d.normalize();

    let best = RANGE, bestTarget = null;
    const wh = raycastWorld(level.boxes, _o, _d, RANGE, _hit);
    if (wh) best = wh.dist;
    for (const t of targets) {
      if (!t.alive) continue;
      const dist = t.hitTest(_o, _d, best);
      if (dist !== null && dist < best) { best = dist; bestTarget = t; }
    }

    this.muzzle.getWorldPosition(_muzzle);
    const end = _o.clone().addScaledVector(_d, best);
    effects.tracer(_muzzle, end);

    if (bestTarget) {
      const killed = bestTarget.damage(DAMAGE, end, _d);
      if (game.stats) game.stats.hits++;
      effects.burst(end, _d.clone().negate(), killed ? 4 : 6, bestTarget.shardColor ?? 0xbfe8ff, 4, 0.5, 0.8);
      sound.impact(true);
      game.onHit?.(bestTarget, killed, bestTarget.lastCrit);
    } else if (wh) {
      effects.decal(end, wh.normal);
      effects.burst(end, wh.normal, 5, wh.normal.y > 0.5 && end.y < 0.05 ? 0xeee3da : 0xd8c8bc, 3.5, 0.45, 0.6);
      sound.impact(false);
    }

    // retroceso
    player.addRecoil(0.012 + Math.random() * 0.006, (Math.random() - 0.5) * 0.01);
    this.kick = Math.min(1, this.kick + 0.6);
    this.flashT = 0.045;
    this.flash.rotation.z = Math.random() * Math.PI;
    const s = 0.8 + Math.random() * 0.5;
    this.flash.scale.set(s, s, s);
  }

  animate(dt, input, player) {
    // fogonazo
    this.flashT -= dt;
    const on = this.flashT > 0;
    this.flash.visible = on;
    this.light.intensity = on ? 6 : 0;

    // retroceso del modelo
    this.kick *= Math.exp(-dt * 14);

    // balanceo con el movimiento y la mirada
    const bob = player.bobAmount;
    const bt = player.bobT;
    this.sway.x += (Math.max(-60, Math.min(60, input.lastLookX)) * -0.0004 - this.sway.x) * Math.min(1, dt * 10);
    this.sway.y += (Math.max(-60, Math.min(60, input.lastLookY)) * 0.0004 - this.sway.y) * Math.min(1, dt * 10);
    const sprint = player.sprinting ? 1 : 0;
    this._sprint = (this._sprint || 0) + (sprint - (this._sprint || 0)) * Math.min(1, dt * 8);

    // recarga: el arma baja e inclina, el cargador cae y vuelve
    let rl = 0, magDrop = 0;
    if (this.reloading) {
      const p = 1 - this.reloadT / RELOAD_TIME;
      rl = Math.sin(Math.min(1, p) * Math.PI);
      magDrop = p < 0.5 ? Math.min(1, p / 0.25) : Math.max(0, 1 - (p - 0.5) / 0.3);
    }
    this.mag.position.y = -0.06 - magDrop * 0.25;
    this.mag.visible = magDrop < 0.98;

    const m = this.model;
    m.position.set(
      Math.cos(bt) * 0.012 * bob + this.sway.x + this._sprint * 0.06,
      Math.abs(Math.sin(bt)) * -0.014 * bob + this.sway.y - rl * 0.12 - this._sprint * 0.05 - player.landKick * 0.3,
      this.kick * 0.07
    );
    m.rotation.set(
      this.kick * 0.09 + rl * 0.3 - this._sprint * 0.25,
      this._sprint * 0.6,
      rl * 0.5 + this._sprint * 0.2
    );
  }
}

function buildModel() {
  const g = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x46424f, roughness: 0.55, metalness: 0.5, flatShading: true });
  const body = new THREE.MeshStandardMaterial({ color: 0x9a8aa0, roughness: 0.6, metalness: 0.3, flatShading: true });
  const amber = new THREE.MeshStandardMaterial({ color: 0xffa040, emissive: 0xff8a20, emissiveIntensity: 1.6, roughness: 0.3 });
  const grip = new THREE.MeshStandardMaterial({ color: 0x4a3a30, roughness: 0.9, flatShading: true });

  const add = (geo, mat, x, y, z, name) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (name) m.name = name; g.add(m); return m; };
  add(new THREE.BoxGeometry(0.075, 0.09, 0.42), body, 0, 0, -0.05);          // cajón
  add(new THREE.BoxGeometry(0.06, 0.05, 0.3), dark, 0, 0.065, -0.02);         // riel superior
  add(new THREE.BoxGeometry(0.03, 0.04, 0.06), dark, 0, 0.105, 0.06);         // mira trasera
  add(new THREE.BoxGeometry(0.012, 0.035, 0.02), amber, 0, 0.1, -0.15);       // punto de mira
  const barrel = add(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 8), dark, 0, 0.01, -0.38); barrel.rotation.x = Math.PI / 2;
  const shroud = add(new THREE.CylinderGeometry(0.034, 0.03, 0.16, 6), body, 0, 0.01, -0.3); shroud.rotation.x = Math.PI / 2;
  add(new THREE.BoxGeometry(0.08, 0.012, 0.22), amber, 0, -0.03, -0.1);       // franja de energía
  add(new THREE.BoxGeometry(0.05, 0.11, 0.06), grip, 0, -0.095, 0.08).rotation.x = -0.25; // empuñadura
  add(new THREE.BoxGeometry(0.06, 0.08, 0.16), body, 0, -0.02, 0.22);         // culata
  const mag = new THREE.Group(); mag.name = 'mag'; mag.position.set(0, -0.06, -0.06); g.add(mag);
  const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.12, 0.05), dark); magBody.position.y = -0.04; magBody.rotation.x = 0.15; mag.add(magBody);
  const cell = new THREE.Mesh(new THREE.BoxGeometry(0.047, 0.03, 0.052), amber); cell.position.y = -0.08; cell.rotation.x = 0.15; mag.add(cell);
  const muzzle = new THREE.Object3D(); muzzle.name = 'muzzle'; muzzle.position.set(0, 0.01, -0.55); g.add(muzzle);
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return g;
}

function makeFlashTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const grd = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,240,1)');
  grd.addColorStop(0.25, 'rgba(255,200,120,0.9)');
  grd.addColorStop(0.6, 'rgba(255,120,40,0.35)');
  grd.addColorStop(1, 'rgba(255,80,0,0)');
  x.fillStyle = grd;
  x.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, r = i % 2 ? 14 : 32;
    x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
  }
  x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
