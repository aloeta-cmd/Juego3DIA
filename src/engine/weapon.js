// Arsenal: Fusil Ámbar (raycast automático), Rociadora de Sal (perdigones de
// corto alcance) y Lanzacargas Cristalino (cargas con arco que estallan en área).
import * as THREE from 'three';
import { raycastWorld } from './physics.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WEAPON_DEFS } from '../content/index.js';

export const WEAPONS = WEAPON_DEFS; // estadísticas en src/content/weapons.json

/** Aplica mejoras: +20% cargador, +10% cadencia, +10% daño y -15% dispersión por nivel. */
export function applyMods(w, m, reloadMul = 1) {
  const d = structuredClone(w);
  const L = k => m[k] || 0;
  d.mag = Math.round(w.mag * (1 + 0.2 * L('mag')));
  d.rate = w.rate * (1 + 0.1 * L('rate'));
  if (d.projectile) {
    d.projectile.damage = w.projectile.damage * (1 + 0.1 * L('damage'));
    d.projectile.radius = w.projectile.radius * (1 + 0.1 * L('spread')); // en el lanzador: más radio
  } else {
    d.damage = w.damage * (1 + 0.1 * L('damage'));
    d.spread = w.spread * (1 - 0.15 * L('spread'));
    d.moveSpread = w.moveSpread * (1 - 0.15 * L('spread'));
  }
  d.reload = w.reload * reloadMul;
  return d;
}

const _o = new THREE.Vector3();
const _d = new THREE.Vector3();
const _muzzle = new THREE.Vector3();
const _v = new THREE.Vector3();
const _end = new THREE.Vector3();
const _n = new THREE.Vector3();
const _c = new THREE.Vector3();
const _hit = {};
const _tr = { dist: 0, target: null, wall: false, normal: new THREE.Vector3() };

export class Weapon {
  constructor(camera, scene) {
    this.camera = camera;
    this.scene = scene;
    this.view = new THREE.Group();
    this.view.position.set(0.14, -0.135, -0.27);
    this.view.scale.setScalar(0.52);
    camera.add(this.view);
    this.models = { rifle: buildRifle(), shotgun: buildShotgun(), launcher: buildLauncher() };
    for (const id in this.models) {
      this.models[id].visible = false;
      this.view.add(this.models[id]);
    }

    // Fogonazo: planos cruzados aditivos + luz puntual (se reubica al cambiar de arma)
    this.flashMat = new THREE.MeshBasicMaterial({
      map: makeFlashTexture(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      color: 0xffc27a,
    });
    this.flash = new THREE.Group();
    const p1 = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), this.flashMat);
    const p2 = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.42), this.flashMat);
    p2.rotation.y = Math.PI / 2;
    p2.position.z = -0.1;
    const p3 = p2.clone();
    p3.rotation.set(0, Math.PI / 2, Math.PI / 2);
    this.flash.add(p1, p2, p3);
    this.flash.visible = false;
    this.light = new THREE.PointLight(0xffa850, 0, 9, 2);

    // Cargas cristalinas en vuelo
    this.chargeGeo = new THREE.OctahedronGeometry(0.16, 0);
    this.chargeGlowGeo = new THREE.IcosahedronGeometry(0.34, 0);
    this.chargeMat = new THREE.MeshStandardMaterial({ color: 0xc8f4ff, emissive: 0x40c8ff, emissiveIntensity: 2.2, flatShading: true });
    this.glowMat = new THREE.MeshBasicMaterial({ color: 0x7fdcff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
    this.charges = [];
    this.spare = []; // cargas ya estalladas, para reutilizarlas

    this.sway = new THREE.Vector2();
    this.kick = 0;
    this.flashT = 0;
    this.switchT = 0;
    this.reset();
  }

  /** mods: { rifle: { mag, rate, damage, spread }, ... } niveles 0-3; reloadMul: ventaja de recarga */
  reset(mods = {}, reloadMul = 1) {
    this.defs = WEAPONS.map(w => applyMods(w, mods[w.id] || {}, reloadMul));
    this.state = {};
    for (const w of this.defs) this.state[w.id] = { ammo: w.mag, reserve: w.reserve, owned: w.id !== 'launcher' };
    while (this.charges.length) this.stow(this.charges.length - 1);
    this.cooldown = 0;
    this.reloadT = 0;
    this.bloom = 0;
    this.reloading = false;
    this.prev = 'rifle';
    this.cur = null;
    this.equip('rifle', true);
  }

  get ammo() {
    return this.state[this.cur.id].ammo;
  }
  set ammo(v) {
    this.state[this.cur.id].ammo = v;
  }
  get reserve() {
    return this.state[this.cur.id].reserve;
  }
  set reserve(v) {
    this.state[this.cur.id].reserve = v;
  }
  get magSize() {
    return this.cur.mag;
  }
  get owned() {
    return this.defs.filter(w => this.state[w.id].owned).map(w => w.id);
  }

  /** Paquete de munición: rellena un poco todas las armas que se tienen. Devuelve true si algo entró. */
  addAmmoPack(scale = 1) {
    let any = false;
    for (const w of this.defs) {
      const s = this.state[w.id];
      if (!s.owned || s.reserve >= w.maxReserve) continue;
      s.reserve = Math.min(w.maxReserve, s.reserve + Math.max(1, Math.round(w.pack * scale)));
      any = true;
    }
    return any;
  }

  give(id) {
    const s = this.state[id];
    const w = this.defs.find(w => w.id === id);
    if (!s.owned) {
      s.owned = true;
      s.ammo = w.mag;
      s.reserve = w.reserve;
    } else s.reserve = Math.min(w.maxReserve, s.reserve + w.reserve);
    this.equip(id);
  }

  /** Retira una carga en vuelo y la guarda para el próximo disparo. */
  stow(i) {
    const [c] = this.charges.splice(i, 1);
    c.mesh.visible = false;
    this.spare.push(c);
  }

  equip(id, instant = false) {
    if (!this.state[id]?.owned) return false;
    if (this.cur && this.cur.id === id && !instant) return false;
    if (this.cur && this.cur.id !== id) this.prev = this.cur.id;
    this.cur = this.defs.find(w => w.id === id);
    for (const k in this.models) this.models[k].visible = k === id;
    this.model = this.models[id];
    this.rev = (this.rev || 0) + 1; // el HUD lo usa para saber cuándo repintar las ranuras
    this.mag = this.model.getObjectByName('mag');
    this.muzzle = this.model.getObjectByName('muzzle');
    this.muzzle.add(this.flash, this.light);
    this.flashMat.color.set(this.cur.flash);
    this.light.color.set(this.cur.flash);
    this.reloading = false;
    this.bloom = 0;
    this.switchT = instant ? 0 : 0.35;
    this.cooldown = Math.max(this.cooldown || 0, instant ? 0 : 0.3);
    return true;
  }

  cycle(dir) {
    const list = this.owned;
    const i = list.indexOf(this.cur.id);
    return this.equip(list[(i + dir + list.length) % list.length]);
  }

  startReload(sound) {
    const s = this.state[this.cur.id];
    if (this.reloading || s.ammo === this.cur.mag || s.reserve <= 0) return false;
    this.reloading = true;
    this.reloadT = this.cur.reload;
    sound?.reload();
    return true;
  }

  update(dt, input, game) {
    const { player, sound } = game;
    this.cooldown -= dt;
    this.switchT = Math.max(0, this.switchT - dt);
    this.bloom = Math.max(0, this.bloom - dt * 0.09);

    // cambio de arma
    if (player.alive) {
      let sw = false;
      for (const w of this.defs) if (input.pressed.has('Digit' + w.key)) sw = this.equip(w.id) || sw;
      if (input.pressed.has('KeyQ')) sw = this.equip(this.prev) || sw;
      if (input.wheel) sw = this.cycle(input.wheel > 0 ? 1 : -1) || sw;
      if (input.pressed.has('TouchSwitch') || input.pressed.has('PadNext')) sw = this.cycle(1) || sw;
      if (input.pressed.has('PadPrev')) sw = this.cycle(-1) || sw;
      if (sw) {
        sound.weaponSwitch?.();
        game.hud?.weaponChanged?.(this);
      }
    }

    if (this.reloading) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) {
        const s = this.state[this.cur.id];
        const take = Math.min(this.cur.mag - s.ammo, s.reserve);
        s.ammo += take;
        s.reserve -= take;
        this.reloading = false;
      }
    }

    if (player.alive && input.reload) this.startReload(sound);

    if (player.alive && input.fire && this.cooldown <= 0 && !this.reloading && this.switchT <= 0) {
      if (this.ammo > 0) {
        this.shoot(game);
        this.cooldown = 1 / this.cur.rate;
      } else {
        this.cooldown = 0.25;
        sound.empty();
        this.startReload(sound);
      }
    }

    this.updateCharges(dt, game);
    this.animate(dt, input, player);
  }

  shoot(game) {
    const { effects, sound, player } = game;
    const w = this.cur;
    this.ammo--;
    sound[w.sound]?.();
    if (game.stats) game.stats.shots++;
    game.onShot?.();

    this.camera.getWorldPosition(_o);
    this.muzzle.getWorldPosition(_muzzle);

    if (w.projectile) {
      this.camera.getWorldDirection(_d);
      let c = this.spare.pop();
      if (!c) {
        c = { mesh: new THREE.Mesh(this.chargeGeo, this.chargeMat), vel: new THREE.Vector3(), life: 0 };
        c.mesh.add(new THREE.Mesh(this.chargeGlowGeo, this.glowMat));
        this.scene.add(c.mesh);
      }
      c.mesh.visible = true;
      c.mesh.rotation.set(0, 0, 0);
      c.mesh.position.copy(_o).addScaledVector(_d, 0.6);
      c.mesh.position.y -= 0.12;
      c.vel.copy(_d).multiplyScalar(w.projectile.speed).addScaledVector(player.vel, 0.3);
      c.life = 5;
      this.charges.push(c);
    } else {
      const moving = Math.min(1, player.speed / 6);
      const spread = (w.spread + moving * w.moveSpread + (player.onGround ? 0 : 0.03) + this.bloom) * (player.crouching ? 0.6 : 1);
      this.bloom = Math.min(w.bloomMax, this.bloom + w.bloomAdd);
      let anyHit = false,
        anyKill = false,
        crit = false,
        hitTarget = null;
      for (let p = 0; p < w.pellets; p++) {
        this.camera.getWorldDirection(_d);
        _d.x += (Math.random() - 0.5) * 2 * spread;
        _d.y += (Math.random() - 0.5) * 2 * spread;
        _d.z += (Math.random() - 0.5) * 2 * spread;
        _d.normalize();
        const r = this.trace(game, _o, _d, w.range);
        const end = _end.copy(_o).addScaledVector(_d, r.dist);
        if (p < 3 || Math.random() < 0.3) effects.tracer(_muzzle, end);
        if (r.target) {
          // caída de daño con la distancia (escopeta)
          let dmg = w.damage;
          if (w.falloff) dmg *= THREE.MathUtils.clamp(1 - (r.dist - w.falloff[0]) / (w.falloff[1] - w.falloff[0]), 0.25, 1);
          const killed = r.target.alive ? r.target.damage(dmg, end, _d) : false;
          anyHit = true;
          anyKill = anyKill || killed;
          crit = crit || r.target.lastCrit;
          hitTarget = r.target;
          effects.burst(end, _n.copy(_d).negate(), w.pellets > 1 ? 2 : killed ? 4 : 6, r.target.shardColor ?? 0xbfe8ff, 4, 0.5, 0.8);
        } else if (r.wall) {
          effects.decal(end, r.normal);
          if (w.pellets === 1 || p % 3 === 0)
            effects.burst(end, r.normal, w.pellets > 1 ? 2 : 5, r.normal.y > 0.5 && end.y < 0.05 ? 0xeee3da : 0xd8c8bc, 3.5, 0.45, 0.6);
        }
      }
      // casquillo eyectado hacia la derecha
      const side = _n.set(1, 0, 0).applyQuaternion(this.camera.quaternion).multiplyScalar(0.8);
      side.addScaledVector(_c.set(0, 1, 0).applyQuaternion(this.camera.quaternion), 0.6).normalize();
      const cpos = _end.copy(_muzzle).addScaledVector(_d.copy(_muzzle).sub(_o).normalize(), -0.35);
      effects.burst(cpos, side, 1, w.pellets > 1 ? 0xff8fb8 : 0xffb050, 2.6, 0.9, w.pellets > 1 ? 0.9 : 0.55);
      if (anyHit) {
        if (game.stats) game.stats.hits++;
        sound.impact(true);
        game.onHit?.(hitTarget, anyKill, crit);
      } else sound.impact(false);
    }

    player.addRecoil(w.recoil + Math.random() * w.recoil * 0.5, (Math.random() - 0.5) * w.recoil);
    if (w.recoil >= 0.04) player.shake = Math.min(1, (player.shake || 0) + 0.25);
    this.kick = Math.min(1.4, this.kick + w.kick);
    this.flashT = w.pellets > 1 ? 0.07 : 0.045;
    this.flash.rotation.z = Math.random() * Math.PI;
    const s = (w.pellets > 1 ? 1.4 : 0.8) + Math.random() * 0.5;
    this.flash.scale.set(s, s, s);
  }

  /** Rayo contra el mundo y los blancos. Devuelve siempre el mismo objeto: se lee enseguida. */
  trace(game, o, d, range) {
    let best = range,
      target = null;
    const wh = raycastWorld(game.level.boxes, o, d, range, _hit);
    if (wh) best = wh.dist;
    for (const t of game.targets) {
      if (!t.alive) continue;
      const dist = t.hitTest(o, d, best);
      if (dist !== null && dist < best) {
        best = dist;
        target = t;
      }
    }
    _tr.dist = best;
    _tr.target = target;
    _tr.wall = !target && !!wh;
    if (wh) _tr.normal.copy(wh.normal);
    return _tr;
  }

  updateCharges(dt, game) {
    const grav = this.defs[2].projectile.gravity;
    for (let i = this.charges.length - 1; i >= 0; i--) {
      const c = this.charges[i];
      c.life -= dt;
      c.vel.y -= grav * dt;
      const step = c.vel.length() * dt;
      _d.copy(c.vel).normalize();
      const pos = c.mesh.position;
      // impacto contra mundo o enemigos a lo largo del paso
      let hitDist = null;
      const wh = raycastWorld(game.level.boxes, pos, _d, step, _hit);
      if (wh) hitDist = wh.dist;
      for (const t of game.targets) {
        if (!t.alive) continue;
        const td = t.hitTest(pos, _d, hitDist ?? step);
        if (td !== null) hitDist = Math.min(hitDist ?? step, td);
      }
      c.mesh.rotation.x += dt * 9;
      c.mesh.rotation.y += dt * 7;
      if (hitDist !== null || c.life <= 0) {
        const wallHit = wh && hitDist === wh.dist;
        pos.addScaledVector(_d, hitDist ?? 0);
        if (wallHit) pos.addScaledVector(wh.normal, 0.2);
        this.explode(pos.clone(), game);
        this.stow(i);
      } else pos.addScaledVector(c.vel, dt);
    }
  }

  explode(at, game) {
    const { effects, sound, player } = game;
    const pr = this.defs[2].projectile;
    sound.explosion?.();
    effects.burst(at, _v.set(0, 1, 0), 40, 0x9fe8ff, 9, 0.9, 1.6);
    effects.burst(at, _v.set(0, 1, 0), 20, 0xfff4ea, 6, 0.7, 1.2);
    effects.explosion?.(at, pr.radius);
    let hits = 0,
      kills = 0;
    for (const t of [...game.targets]) {
      if (!t.alive) continue;
      const c = t.mesh ? t.mesh.getWorldPosition(_c) : _c.copy(t.center);
      const rr = t.radius || t.cfg?.radius || 0.5;
      const dist = c.distanceTo(at);
      if (dist > pr.radius + rr) continue;
      const k = THREE.MathUtils.clamp(1 - dist / (pr.radius + 1), 0.3, 1);
      const dir = _n.copy(c).sub(at).normalize();
      if (t.damage(pr.damage * k, c, dir, true)) kills++;
      hits++;
    }
    if (hits) {
      if (game.stats) game.stats.hits++;
      game.onHit?.(null, kills > 0, false);
    }
    if (kills) game.onBlast?.(kills);
    // daño propio reducido
    const pd = player.pos.clone();
    pd.y += 1;
    const dp = pd.distanceTo(at);
    if (dp < pr.radius && player.alive) player.damage(pr.damage * 0.3 * (1 - dp / pr.radius), at);
    player.shake = Math.min(1, (player.shake || 0) + Math.max(0, 1 - dp / 25) * 0.8);
    game.onShot?.();
  }

  animate(dt, input, player) {
    this.flashT -= dt;
    const on = this.flashT > 0;
    this.flash.visible = on;
    this.light.intensity = on ? 6 : 0;
    this.kick *= Math.exp(-dt * (this.cur.pellets > 1 || this.cur.projectile ? 8 : 14));

    const bob = player.bobAmount * player.motion;
    const bt = player.bobT;
    this.sway.x += (Math.max(-60, Math.min(60, input.lastLookX)) * -0.0004 - this.sway.x) * Math.min(1, dt * 10);
    this.sway.y += (Math.max(-60, Math.min(60, input.lastLookY)) * 0.0004 - this.sway.y) * Math.min(1, dt * 10);
    const sprint = player.sprinting ? 1 : 0;
    this._sprint = (this._sprint || 0) + (sprint - (this._sprint || 0)) * Math.min(1, dt * 8);

    let rl = 0,
      magDrop = 0;
    if (this.reloading) {
      const p = 1 - this.reloadT / this.cur.reload;
      rl = Math.sin(Math.min(1, p) * Math.PI);
      magDrop = p < 0.5 ? Math.min(1, p / 0.25) : Math.max(0, 1 - (p - 0.5) / 0.3);
    }
    if (this.mag) {
      if (this.mag.userData.y === undefined) this.mag.userData.y = this.mag.position.y;
      this.mag.position.y = this.mag.userData.y - magDrop * 0.25;
      this.mag.visible = magDrop < 0.98;
    }
    const sw = this.switchT / 0.35; // al cambiar, el arma sube desde abajo
    const m = this.model;
    m.position.set(
      Math.cos(bt) * 0.012 * bob + this.sway.x + this._sprint * 0.06,
      Math.abs(Math.sin(bt)) * -0.014 * bob + this.sway.y - rl * 0.12 - this._sprint * 0.05 - player.landKick * 0.3 - sw * 0.35,
      this.kick * 0.07,
    );
    m.rotation.set(this.kick * 0.09 + rl * 0.3 - this._sprint * 0.25 - sw * 0.6, this._sprint * 0.6, rl * 0.5 + this._sprint * 0.2);
  }
}

// ---------- Modelos en primera persona ----------
const mats = () => ({
  dark: new THREE.MeshStandardMaterial({ color: 0x46424f, roughness: 0.55, metalness: 0.5, flatShading: true }),
  body: new THREE.MeshStandardMaterial({ color: 0x9a8aa0, roughness: 0.6, metalness: 0.3, flatShading: true }),
  amber: new THREE.MeshStandardMaterial({ color: 0xffa040, emissive: 0xff8a20, emissiveIntensity: 1.6, roughness: 0.3 }),
  grip: new THREE.MeshStandardMaterial({ color: 0x4a3a30, roughness: 0.9, flatShading: true }),
  salt: new THREE.MeshStandardMaterial({ color: 0xeee6e0, roughness: 0.7, flatShading: true }),
  pink: new THREE.MeshStandardMaterial({ color: 0xff9fc0, emissive: 0xff4f8f, emissiveIntensity: 1.2, roughness: 0.3 }),
  cyan: new THREE.MeshStandardMaterial({ color: 0xc8f4ff, emissive: 0x40c8ff, emissiveIntensity: 1.8, roughness: 0.2, flatShading: true }),
});

function finish(g) {
  // fusiona las piezas fijas por material (menos draw calls); el cargador y la boca
  // del cañón quedan aparte porque se animan o sirven de anclaje
  const byMat = new Map();
  for (const o of [...g.children]) {
    if (!o.isMesh) continue;
    o.updateMatrix();
    const geo = o.geometry.clone().applyMatrix4(o.matrix);
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(geo);
    g.remove(o);
  }
  for (const [mat, geos] of byMat) {
    const merged = mergeGeometries(
      geos.map(x => (x.index ? x.toNonIndexed() : x)),
      false,
    );
    geos.forEach(x => x.dispose());
    g.add(new THREE.Mesh(merged, mat));
  }
  g.traverse(o => {
    if (o.isMesh) {
      o.castShadow = false;
      o.receiveShadow = false;
    }
  });
  return g;
}

function builder() {
  const g = new THREE.Group();
  const add = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  return [g, add];
}

function buildRifle() {
  const [g, add] = builder();
  const { dark, body, amber, grip } = mats();
  add(new THREE.BoxGeometry(0.075, 0.09, 0.42), body, 0, 0, -0.05);
  add(new THREE.BoxGeometry(0.06, 0.05, 0.3), dark, 0, 0.065, -0.02);
  add(new THREE.BoxGeometry(0.03, 0.04, 0.06), dark, 0, 0.105, 0.06);
  add(new THREE.BoxGeometry(0.012, 0.035, 0.02), amber, 0, 0.1, -0.15);
  add(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 8), dark, 0, 0.01, -0.38).rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.034, 0.03, 0.16, 6), body, 0, 0.01, -0.3).rotation.x = Math.PI / 2;
  add(new THREE.BoxGeometry(0.08, 0.012, 0.22), amber, 0, -0.03, -0.1);
  add(new THREE.BoxGeometry(0.05, 0.11, 0.06), grip, 0, -0.095, 0.08).rotation.x = -0.25;
  add(new THREE.BoxGeometry(0.06, 0.08, 0.16), body, 0, -0.02, 0.22);
  const mag = new THREE.Group();
  mag.name = 'mag';
  mag.position.set(0, -0.06, -0.06);
  g.add(mag);
  const mb = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.12, 0.05), dark);
  mb.position.y = -0.04;
  mb.rotation.x = 0.15;
  mag.add(mb);
  const cell = new THREE.Mesh(new THREE.BoxGeometry(0.047, 0.03, 0.052), amber);
  cell.position.y = -0.08;
  cell.rotation.x = 0.15;
  mag.add(cell);
  const muzzle = new THREE.Object3D();
  muzzle.name = 'muzzle';
  muzzle.position.set(0, 0.01, -0.55);
  g.add(muzzle);
  return finish(g);
}

function buildShotgun() {
  // Rociadora de Sal: dos cañones cortos y anchos, tolva de sal rosada encima
  const [g, add] = builder();
  const { dark, salt, pink, grip } = mats();
  add(new THREE.BoxGeometry(0.11, 0.1, 0.3), salt, 0, 0, -0.02);
  for (const x of [-0.028, 0.028]) add(new THREE.CylinderGeometry(0.026, 0.03, 0.34, 8), dark, x, 0.01, -0.3).rotation.x = Math.PI / 2;
  add(new THREE.BoxGeometry(0.12, 0.03, 0.08), dark, 0, 0.01, -0.44);
  add(new THREE.BoxGeometry(0.03, 0.02, 0.2), dark, 0, 0.065, -0.12);
  add(new THREE.BoxGeometry(0.06, 0.12, 0.06), grip, 0, -0.1, 0.08).rotation.x = -0.3;
  add(new THREE.BoxGeometry(0.08, 0.05, 0.14), grip, 0, -0.06, -0.22);
  add(new THREE.BoxGeometry(0.07, 0.09, 0.16), salt, 0, -0.01, 0.2);
  const mag = new THREE.Group();
  mag.name = 'mag';
  mag.position.set(0, 0.1, -0.02);
  g.add(mag);
  mag.add(new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, 0.07, 6), pink)); // tolva de sal
  const muzzle = new THREE.Object3D();
  muzzle.name = 'muzzle';
  muzzle.position.set(0, 0.01, -0.5);
  g.add(muzzle);
  return finish(g);
}

function buildLauncher() {
  // Lanzacargas: cuerpo robusto, tambor y un cristal cian en la recámara
  const [g, add] = builder();
  const { dark, body, cyan, grip } = mats();
  add(new THREE.BoxGeometry(0.12, 0.12, 0.36), body, 0, 0, -0.05);
  add(new THREE.CylinderGeometry(0.055, 0.06, 0.3, 8), dark, 0, 0.02, -0.33).rotation.x = Math.PI / 2;
  add(new THREE.TorusGeometry(0.06, 0.012, 4, 10), cyan, 0, 0.02, -0.48);
  add(new THREE.CylinderGeometry(0.075, 0.075, 0.1, 6), dark, 0, -0.05, 0.02).rotation.z = Math.PI / 2;
  add(new THREE.BoxGeometry(0.05, 0.11, 0.06), grip, 0, -0.12, 0.12).rotation.x = -0.25;
  add(new THREE.BoxGeometry(0.04, 0.05, 0.12), dark, 0.07, 0.07, -0.05);
  const mag = new THREE.Group();
  mag.name = 'mag';
  mag.position.set(0, 0.085, -0.08);
  g.add(mag);
  const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), cyan);
  cr.scale.y = 1.6;
  mag.add(cr);
  const muzzle = new THREE.Object3D();
  muzzle.name = 'muzzle';
  muzzle.position.set(0, 0.02, -0.52);
  g.add(muzzle);
  return finish(g);
}

function makeFlashTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const grd = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.85)');
  grd.addColorStop(0.6, 'rgba(255,255,255,0.3)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = grd;
  x.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2,
      r = i % 2 ? 14 : 32;
    x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
  }
  x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
