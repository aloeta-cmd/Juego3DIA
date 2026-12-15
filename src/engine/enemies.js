// Los Cristálidos: constructos de sal animados.
//  Esquirla: rápida, cuerpo a cuerpo, salta.
//  Prisma: flota, mantiene distancia y dispara gotas de salmuera.
//  Monolito: lento y duro, embiste.
import * as THREE from 'three';
import { takeEnemyModel, returnEnemyModel } from './enemyModels.js';
import { glowMat, rodGeometry } from './materials.js';
import { moveBody, lineOfSight, raycastWorld } from './physics.js';
import { ENEMIES } from '../content/index.js';

export const TYPES = ENEMIES; // estadísticas en src/content/enemies.json

// ---------- Modelos (ver enemyModels.js) ----------
const LOD_FAR = 36; // a partir de esta distancia se usa el modelo simple

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _dir = { x: 0, z: 0 };
const _eye = new THREE.Vector3();
const _pe = new THREE.Vector3();
const _from = new THREE.Vector3();
const _aim = new THREE.Vector3();
const _hit = {};
const BEAM_GEO = rodGeometry(0.03);

const onPlatform = (f, p) => !!f && p.x > f.minX - 0.2 && p.x < f.maxX + 0.2 && p.z > f.minZ - 0.2 && p.z < f.maxZ + 0.2 && p.y > f.y - 0.6;

export class Enemy {
  constructor(kind, game, level = 1) {
    this.kind = kind;
    this.cfg = TYPES[kind];
    this.game = game;
    this.rig = takeEnemyModel(kind, this.cfg, { shadows: !!game.quality?.enemyShadows });
    this.bodyMat = this.rig.shell;
    this.coreMat = this.rig.glow;
    if (kind === 'espejismo') {
      this.beamMesh = this.rig.beam ??= new THREE.Mesh(BEAM_GEO, glowMat(0xc0a0ff, 0.5)); // se recicla con el modelo
      this.beamMesh.visible = false;
      this.blinkT = 2 + Math.random() * 2;
    }
    this.group = new THREE.Group();
    this.group.rotation.order = 'YXZ';
    this.model = this.rig.root;
    this.body = this.rig.body;
    this.core = this.rig.core;
    this.far = false;
    this.group.add(this.model);
    this.shardColor = this.cfg.body;

    const scale = 1 + 0.07 * (level - 1);
    this.maxHp = Math.round(this.cfg.hp * scale * (game.diff?.hp ?? 1));
    this.hp = this.maxHp;
    this.dmgScale = 1 + 0.05 * (level - 1);
    this.pos = this.group.position;
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.alive = true;
    this.dying = 0;
    this.spawnT = 0.7;
    this.state = 'patrol';
    this.patrolTime = 2 + Math.random() * 4;
    this.wander = new THREE.Vector3();
    this.wanderT = 0;
    this.home = new THREE.Vector3();
    this.thinkT = Math.random() * 0.25;
    this.sees = false;
    this.onGround = false;
    this.flash = 0;
    this.t = Math.random() * 10;
    this.cd = 1 + Math.random(); // enfriamiento de ataque
    this.act = null;
    this.actT = 0; // acción en curso (ataque)
    this.stuckT = 0;
    this.sideT = 0;
    this.sideSign = 1;
    this.strafe = Math.random() < 0.5 ? 1 : -1;
    this.weave = Math.random() * 10;
  }

  spawn(p) {
    this.pos.copy(p);
    this.home.copy(p);
    if (this.cfg.flying) this.pos.y = 3.4;
    this.model.scale.setScalar(0.01);
    this.game.scene.add(this.group);
  }

  /** Sale de la escena y devuelve su modelo a la reserva. */
  remove() {
    if (this.removed) return;
    this.removed = true;
    this.beamMesh?.removeFromParent();
    this.group.removeFromParent();
    returnEnemyModel(this.rig);
  }

  get center() {
    return _v2.set(this.pos.x, this.pos.y + (this.cfg.hitMin + this.cfg.hitMax) / 2, this.pos.z);
  }

  coreWorld(out) {
    return this.core.getWorldPosition(out);
  }

  // Rayo contra la caja del enemigo; devuelve la distancia o null.
  hitTest(o, d, maxDist) {
    if (!this.alive || this.spawnT > 0.5) return null;
    const r = this.cfg.radius;
    const minX = this.pos.x - r,
      maxX = this.pos.x + r;
    const minY = this.pos.y + this.cfg.hitMin,
      maxY = this.pos.y + this.cfg.hitMax;
    const minZ = this.pos.z - r,
      maxZ = this.pos.z + r;
    let t1 = (minX - o.x) / d.x,
      t2 = (maxX - o.x) / d.x;
    let tmin = Math.min(t1, t2),
      tmax = Math.max(t1, t2);
    t1 = (minY - o.y) / d.y;
    t2 = (maxY - o.y) / d.y;
    tmin = Math.max(tmin, Math.min(t1, t2));
    tmax = Math.min(tmax, Math.max(t1, t2));
    t1 = (minZ - o.z) / d.z;
    t2 = (maxZ - o.z) / d.z;
    tmin = Math.max(tmin, Math.min(t1, t2));
    tmax = Math.min(tmax, Math.max(t1, t2));
    if (tmax < Math.max(0, tmin) || tmin > maxDist) return null;
    return Math.max(0, tmin);
  }

  /** Recibe daño. Devuelve true si muere. */
  damage(amount, point, dir, noCrit = false) {
    if (!this.alive) return false;
    // impacto crítico en el núcleo: distancia del núcleo a la línea del disparo
    this.coreWorld(_v);
    _v.sub(point);
    const along = _v.dot(dir);
    const perp = Math.sqrt(Math.max(0, _v.lengthSq() - along * along));
    this.lastCrit = !noCrit && perp < this.cfg.coreR * 1.9;
    let dmg = amount * (this.lastCrit ? 2 : 1);
    if (this.act === 'stun') dmg *= 1.5;
    this.hp -= dmg;
    this.flash = 1;
    this.hitKick = Math.min(1.5, (this.hitKick || 0) + (this.kind === 'monolito' ? 0.3 : 1));
    this.pop = 1;
    this.game.hud?.damageNumber?.(this, point, dmg, this.lastCrit);
    // cobertura básica: herido, busca un sitio fuera de la vista del jugador
    if (this.kind !== 'monolito' && !this.coverUsed && this.hp > 0 && this.hp < this.maxHp * 0.45 && Math.random() < 0.65) this.seekCover();
    this.alert();
    // pequeño empujón
    if (this.kind !== 'monolito') {
      this.vel.x += dir.x * 1.5;
      this.vel.z += dir.z * 1.5;
    }
    if (this.hp <= 0) {
      this.die();
      return true;
    }
    return false;
  }

  seekCover() {
    const g = this.game;
    this.coverUsed = true;
    const eyeY = this.cfg.flying ? this.pos.y + 0.7 : this.cfg.eyeY;
    let best = null,
      bd = Infinity;
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2,
        r = 4 + Math.random() * 8;
      const p = new THREE.Vector3(this.pos.x + Math.cos(a) * r, 0, this.pos.z + Math.sin(a) * r);
      if (Math.abs(p.x) > 46 || Math.abs(p.z) > 46 || g.nav.costAt(p) >= 1e9) continue;
      _eye.set(p.x, this.cfg.flying ? eyeY : eyeY, p.z);
      if (lineOfSight(g.level.boxes, _eye, g.camera.position)) continue;
      const d = p.distanceTo(this.pos);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    if (best) {
      this.coverPos = best;
      this.coverT = 2.5 + Math.random() * 1.5;
      this.act = null;
    }
  }

  alert() {
    if (this.state === 'patrol') {
      this.state = 'chase';
      this.game.sound.enemyAlert(...this.panVol());
    }
  }

  die() {
    this.alive = false;
    if (this.beamMesh) this.beamMesh.visible = false;
    // muerte en dos tiempos: destello e hinchazón, luego estalla en cristales
    this.dying = 0.3;
    this.shattered = false;
    const g = this.game;
    g.sound.kill();
    g.onEnemyKilled?.(this);
  }

  panVol() {
    const P = this.game.player;
    const dx = this.pos.x - P.pos.x,
      dz = this.pos.z - P.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    const pan = (dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw)) / d;
    return [pan * 0.8, Math.max(0.1, 1 - d / 55)];
  }

  // Dirección de navegación hacia el jugador (campo de flujo + escaleras).
  pathDir(out) {
    const g = this.game,
      P = g.player.pos;
    const dx = P.x - this.pos.x,
      dz = P.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    const dy = P.y - this.pos.y;
    const plat = g.level.platform;
    const playerUp = onPlatform(plat, P),
      meUp = this.cfg.flying ? false : onPlatform(plat, this.pos);

    if (this.sees && dist < 9 && !(this.noDirectT > 0) && (this.cfg.flying || Math.abs(dy) < 1.2)) {
      out.x = dx / dist;
      out.z = dz / dist;
      return;
    }
    if (!this.cfg.flying && playerUp !== meUp) {
      // buscar la escalera más cercana
      let best = null,
        bd = Infinity;
      for (const r of g.level.ramps) {
        const p = meUp ? r.top : r.bottom;
        const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
        if (d < bd) {
          bd = d;
          best = r;
        }
      }
      const onStairs =
        Math.abs(this.pos.x - best.bottom.x) < 1.8 &&
        Math.min(best.bottom.z, best.top.z) - 0.5 < this.pos.z &&
        this.pos.z < Math.max(best.bottom.z, best.top.z) + 0.5;
      if (!meUp && (bd < 1.6 || onStairs)) {
        this.toward(best.top, out);
        return;
      }
      if (meUp) {
        this.toward(bd < 1.5 ? best.bottom : best.top, out);
        return;
      }
    }
    if (g.nav.dirAt(this.pos, out)) return;
    if (dist > 0.01) {
      out.x = dx / dist;
      out.z = dz / dist;
    } else {
      out.x = out.z = 0;
    }
  }

  toward(p, out) {
    const dx = p.x - this.pos.x,
      dz = p.z - this.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    out.x = dx / d;
    out.z = dz / d;
  }

  steer(dx, dz, speed, dt, accel = 18) {
    // atasco: paso lateral
    if (this.sideT > 0) {
      this.sideT -= dt;
      const sx = -dz * this.sideSign,
        sz = dx * this.sideSign;
      dx = dx * 0.3 + sx;
      dz = dz * 0.3 + sz;
      const l = Math.hypot(dx, dz) || 1;
      dx /= l;
      dz /= l;
    }
    const k = Math.min(1, (accel * dt) / Math.max(speed, 0.1));
    this.vel.x += (dx * speed - this.vel.x) * k;
    this.vel.z += (dz * speed - this.vel.z) * k;
  }

  faceTo(x, z, dt, rate = 8) {
    const target = Math.atan2(-(x - this.pos.x), -(z - this.pos.z));
    let d = target - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * Math.min(1, dt * rate);
  }

  update(dt) {
    const g = this.game;
    this.t += dt;
    if (!this.alive) {
      this.dying -= dt;
      if (this.dying > 0.14) {
        const k = 1 - (this.dying - 0.14) / 0.16;
        // se carga de luz y tiembla antes de romperse
        this.bodyMat.emissive.setScalar(0.25 + k * 0.6);
        this.coreMat.emissiveIntensity = 3 + k * 8;
        this.model.scale.setScalar(1 + k * 0.12);
        this.model.rotation.y += dt * 4;
        this.model.position.x = (Math.random() - 0.5) * 0.06;
        this.rig.setDissolve(k * 0.25);
      } else {
        if (!this.shattered) {
          this.shattered = true;
          const big = this.kind === 'monolito';
          const c = this.center.clone();
          g.effects.burst(c, _v.set(0, 1, 0), big ? 46 : 28, this.cfg.body, big ? 7 : 6, 1.3, big ? 2.4 : 1.6);
          g.effects.burst(c, _v.set(0, 1, 0), 10, 0xffffff, 8, 0.5, 0.8);
          g.effects.burst(this.coreWorld(_v2), _v.set(0, 1, 0), 10, this.cfg.core, 5, 1.0, 1.2);
          g.effects.flash?.(c, this.cfg.core, big ? 3 : 1.8);
        }
        // disolución por celdas con borde brillante mientras se esparcen las partículas
        const d = 1 - this.dying / 0.14;
        this.rig.setDissolve(0.25 + d * 0.8);
        this.model.position.y += dt * (this.cfg.flying ? -2 : 0.6);
        if (this.rig.far) this.model.scale.setScalar(Math.max(0.01, 1 - d));
      }
      if (this.dying <= 0) {
        this.remove();
      }
      return;
    }
    if (this.spawnT > 0) {
      this.spawnT -= dt;
      this.model.scale.setScalar(THREE.MathUtils.smoothstep(1 - this.spawnT / 0.7, 0, 1) * 0.99 + 0.01);
    } else if (this.pop > 0) {
      // rebote al recibir un impacto
      this.pop = Math.max(0, this.pop - dt * 8);
      this.model.scale.set(1 + this.pop * 0.1, 1 - this.pop * 0.06, 1 + this.pop * 0.1);
    }

    const P = g.player;
    const dx = P.pos.x - this.pos.x,
      dz = P.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    _pe.copy(P.pos);
    _pe.y += 1.2;
    const dist3 = this.center.distanceTo(_pe);
    // nivel de detalle: lejos, modelo simple sin núcleo ni sombra
    const far = dist > LOD_FAR && this.spawnT <= 0;
    if (far !== this.far) {
      this.far = far;
      this.rig.setFar(far);
    }

    // Percepción (escalonada)
    this.thinkT -= dt;
    if (this.thinkT <= 0) {
      this.thinkT = 0.2 + Math.random() * 0.1;
      _eye.set(this.pos.x, this.pos.y + this.cfg.eyeY, this.pos.z);
      this.sees = P.alive && dist < (g.level.sight ?? 55) && lineOfSight(g.level.boxes, _eye, g.camera.position);
      if (this.state === 'patrol' && this.sees) {
        const fx = -Math.sin(this.yaw),
          fz = -Math.cos(this.yaw);
        const facing = (fx * dx + fz * dz) / (dist || 1);
        if (dist < 9 || (facing > 0.35 && dist < 40)) this.alert();
      }
    }
    if (this.state === 'patrol') {
      this.patrolTime -= dt;
      if (this.patrolTime <= 0) this.alert(); // la oleada los empuja a cazar
    }
    if (!P.alive && this.state === 'chase') this.state = 'patrol';

    this.cd -= dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.bodyMat.emissive.copy(this.rig.baseEmissive).addScalar(this.flash * 0.7);

    if (this.coverT > 0) {
      // retirada a cubierto
      this.coverT -= dt;
      this.toward(this.coverPos, _dir);
      const dc = Math.hypot(this.coverPos.x - this.pos.x, this.coverPos.z - this.pos.z);
      this.steer(_dir.x, _dir.z, dc > 0.8 ? this.cfg.speed : 0, dt);
      this.faceTo(this.coverPos.x, this.coverPos.z, dt, 8);
      if (this.cfg.flying) this.vel.y = (Math.max(3.4, P.pos.y + 2.4) - this.pos.y) * 2.5;
      this.coreMat.emissiveIntensity = 0.8;
    } else if (this.kind === 'espejismo') this.updateEspejismo(dt, dist, dist3, dx, dz);
    else if (this.cfg.flying) this.updatePrisma(dt, dist, dist3, dx, dz);
    else if (this.kind === 'monolito') this.updateMonolito(dt, dist, dist3, dx, dz);
    else this.updateEsquirla(dt, dist, dist3, dx, dz);
    if (!this.far) this.rig.animate(this, dt); // patas, brazos, campana y fragmentos
    this.hitKick = Math.max(0, (this.hitKick || 0) - dt * 6);
    this.group.rotation.x = -this.hitKick * 0.22;

    // separación entre enemigos
    for (const o of g.enemies) {
      if (o === this || !o.alive) continue;
      const sx = this.pos.x - o.pos.x,
        sz = this.pos.z - o.pos.z;
      const min = this.cfg.radius + o.cfg.radius + 0.15;
      const d2 = sx * sx + sz * sz;
      if (d2 < min * min && d2 > 1e-6 && Math.abs(this.pos.y - o.pos.y) < 1.5) {
        const d = Math.sqrt(d2),
          push = (min - d) * 0.5;
        this.pos.x += (sx / d) * push;
        this.pos.z += (sz / d) * push;
      }
    }
    // separación con el jugador (no atravesarlo)
    const pr = this.cfg.radius + P.radius;
    if (dist < pr && Math.abs(P.pos.y - this.pos.y) < 1.6 && dist > 1e-4) {
      this.pos.x -= (dx / dist) * (pr - dist);
      this.pos.z -= (dz / dist) * (pr - dist);
    }

    const prevX = this.pos.x,
      prevZ = this.pos.z;
    if (!this.cfg.flying) this.vel.y -= 24 * dt;
    const res = moveBody(g.level.boxes, this.pos, this.vel, dt, this.cfg.radius, this.cfg.height, { grounded: this.onGround });
    if (!this.cfg.flying) this.onGround = res.onGround;
    this.hitWall = res.hitWall;
    // detección de atasco
    const want = Math.hypot(this.vel.x, this.vel.z);
    const moved = Math.hypot(this.pos.x - prevX, this.pos.z - prevZ) / Math.max(dt, 1e-4);
    if (this.state === 'chase' && res.hitWall && moved < want * 0.4 && this.act !== 'charge') {
      this.stuckT += dt;
      if (this.stuckT > 0.4) {
        this.sideT = 0.6 + Math.random() * 0.5;
        this.sideSign = Math.random() < 0.5 ? 1 : -1;
        this.stuckT = 0;
        // si se repite, deja de ir en línea recta (rendijas por las que ve pero no cabe)
        this.stuckCount = (this.stuckCount || 0) + 1;
        if (this.stuckCount >= 2) {
          this.noDirectT = 4;
          this.stuckCount = 0;
        }
      }
    } else {
      this.stuckT = Math.max(0, this.stuckT - dt);
      if (moved > want * 0.7) this.stuckCount = 0;
    }
    if (this.noDirectT > 0) this.noDirectT -= dt;

    this.group.rotation.y = this.yaw;
  }

  // ---------- Esquirla ----------
  updateEsquirla(dt, dist, dist3, dx, dz) {
    const g = this.game,
      P = g.player;
    const m = this.model;
    if (this.state === 'patrol') {
      this.patrol(dt, 0.4);
    } else if (this.act === 'lunge') {
      this.actT -= dt;
      this.faceTo(P.pos.x, P.pos.z, dt, 12);
      if (this.actT <= 0) {
        this.act = null;
        this.cd = 0.85;
        if (dist3 < 2.0 && P.alive) {
          P.damage(this.cfg.melee * this.dmgScale, this.pos);
          g.sound.enemyMelee(...this.panVol());
        }
      }
      this.steer(dx / (dist || 1), dz / (dist || 1), 3, dt);
    } else {
      this.pathDir(_dir);
      // zigzag al acercarse en campo abierto
      let wx = _dir.x,
        wz = _dir.z;
      if (this.sees && dist > 5) {
        const w = Math.sin(this.t * 3 + this.weave) * 0.55;
        wx += -_dir.z * w;
        wz += _dir.x * w;
        const l = Math.hypot(wx, wz) || 1;
        wx /= l;
        wz /= l;
      }
      this.steer(wx, wz, this.cfg.speed, dt);
      this.faceTo(this.pos.x + wx, this.pos.z + wz, dt, 10);
      if (dist3 < 1.7 && this.cd <= 0 && P.alive) {
        this.act = 'lunge';
        this.actT = 0.28;
      }
      // saltar hacia el jugador si está más alto y cerca
      if (this.onGround && P.pos.y - this.pos.y > 0.7 && dist < 3.2 && this.sees) {
        this.vel.y = 9.6;
        this.onGround = false;
      }
    }
    // animación: correteo
    const sp = Math.hypot(this.vel.x, this.vel.z);
    m.position.y = Math.abs(Math.sin(this.t * 14)) * 0.08 * Math.min(1, sp / 4);
    m.rotation.x = this.act === 'lunge' ? -0.5 : -Math.min(0.25, sp * 0.03);
    m.rotation.z = Math.sin(this.t * 14) * 0.06 * Math.min(1, sp / 4);
    this.coreMat.emissiveIntensity = this.act === 'lunge' ? 5 : 1.4 + Math.sin(this.t * 6) * 0.4;
  }

  // ---------- Espejismo ----------
  updateEspejismo(dt, dist, dist3, dx, dz) {
    const g = this.game,
      P = g.player;
    const m = this.model;
    m.position.y = 0.15 + Math.sin(this.t * 2) * 0.12;
    this.bodyMat.opacity = 0.62 + Math.sin(this.t * 3) * 0.12 + this.flash * 0.3;
    if (this.state === 'patrol') {
      this.patrol(dt, 0.5);
      return;
    }

    if (this.act === 'beam') {
      // anuncio: línea fina hacia el punto fijado; luego descarga
      this.actT -= dt;
      this.vel.x *= 0.8;
      this.vel.z *= 0.8;
      const from = this.coreWorld(_from);
      this.showBeam(from, this.aimPoint, this.actT > 0 ? 0.25 + (1 - this.actT / 0.85) * 0.35 : 1);
      this.coreMat.emissiveIntensity = 2 + (1 - this.actT / 0.85) * 6;
      if (this.actT <= 0) {
        this.act = 'beamFire';
        this.actT = 0.12;
        g.sound.beam(...this.panVol());
        // ¿el jugador sigue en la línea?
        const dir = this.aimPoint.clone().sub(from);
        const len = dir.length();
        dir.normalize();
        const wall = raycastWorld(g.level.boxes, from, dir, len + 30, _hit);
        const reach = wall ? wall.dist : len + 30;
        const pc = P.pos.clone();
        pc.y += P.height * 0.6;
        const t = THREE.MathUtils.clamp(pc.clone().sub(from).dot(dir), 0, reach);
        const closest = from.clone().addScaledVector(dir, t);
        if (P.alive && closest.distanceTo(pc) < 0.55) P.damage(this.cfg.beam * this.dmgScale, this.pos);
        const end = from.clone().addScaledVector(dir, reach);
        this.beamEnd = end;
        if (wall) g.effects.burst(end, wall.normal, 6, 0xc0a0ff, 3, 0.4, 0.7);
      }
      return;
    }
    if (this.act === 'beamFire') {
      this.actT -= dt;
      this.showBeam(this.coreWorld(_from), this.beamEnd, 2.5);
      if (this.actT <= 0) {
        this.act = null;
        this.beamMesh.visible = false;
        this.cd = 1.2 + Math.random();
      }
      return;
    }

    this.blinkT -= dt;
    if (this.blinkT <= 0 && P.alive && dist < 40) {
      this.blinkT = 4.5 + Math.random() * 2.5;
      if (this.blink()) {
        // tras aparecer, apunta enseguida
        this.act = 'beam';
        this.actT = 0.85;
        this.aimPoint = g.camera.position.clone().add(new THREE.Vector3(P.vel.x, 0, P.vel.z).multiplyScalar(0.2));
        this.aimPoint.y -= 0.3;
        g.sound.beamCharge(...this.panVol());
        return;
      }
    }
    // entre saltos, se acerca con cautela y dispara si te ve
    this.pathDir(_dir);
    const keep = dist < 9 ? -0.6 : 1;
    this.steer(_dir.x * keep, _dir.z * keep, this.cfg.speed, dt, 10);
    this.faceTo(P.pos.x, P.pos.z, dt, 6);
    if (this.sees && dist < 28 && this.cd <= 0 && P.alive) {
      this.act = 'beam';
      this.actT = 0.85;
      this.aimPoint = g.camera.position.clone();
      this.aimPoint.y -= 0.3;
      g.sound.beamCharge(...this.panVol());
    }
  }

  /** Teletransporte a un punto a la espalda o al costado del jugador, con línea de visión. */
  blink() {
    const g = this.game,
      P = g.player;
    for (let i = 0; i < 10; i++) {
      const a = P.yaw + Math.PI + (Math.random() - 0.5) * 2.4; // detrás, ±70°
      const r = 7 + Math.random() * 7;
      const p = new THREE.Vector3(P.pos.x - Math.sin(a) * r, 0, P.pos.z - Math.cos(a) * r);
      if (Math.abs(p.x) > 46 || Math.abs(p.z) > 46) continue;
      if (g.nav.costAt(p) >= 1e9) continue;
      let blocked = false;
      for (const b of g.level.boxes) {
        if (p.x + 0.5 > b.min.x && p.x - 0.5 < b.max.x && p.z + 0.5 > b.min.z && p.z - 0.5 < b.max.z && b.max.y > 0.3 && b.min.y < 2) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      _eye.set(p.x, 1.3, p.z);
      if (!lineOfSight(g.level.boxes, _eye, g.camera.position)) continue;
      g.effects.burst(this.center.clone(), _v.set(0, 1, 0), 10, 0xd8c8ff, 4, 0.5, 0.9);
      this.pos.copy(p);
      this.vel.set(0, 0, 0);
      g.effects.burst(this.center.clone(), _v.set(0, 1, 0), 10, 0xd8c8ff, 4, 0.5, 0.9);
      g.sound.blink(...this.panVol());
      return true;
    }
    return false;
  }

  showBeam(from, to, width) {
    const b = this.beamMesh;
    if (!b.parent) this.game.scene.add(b);
    b.visible = true;
    b.position.copy(from);
    b.lookAt(to);
    b.scale.set(width, width, from.distanceTo(to));
    b.material.color.set(width > 2 ? 0xffffff : 0xc0a0ff);
  }

  // ---------- Prisma ----------
  updatePrisma(dt, dist, dist3, dx, dz) {
    const g = this.game,
      P = g.player;
    const hover = Math.max(3.4, P.pos.y + 2.4) + Math.sin(this.t * 1.7) * 0.25;
    this.vel.y = (hover - this.pos.y) * 2.5;
    if (this.state === 'patrol') {
      this.patrol(dt, 0.5);
    } else {
      let wx, wz;
      if (this.sees && dist < 24) {
        // orbitar manteniendo distancia
        const nx = dx / (dist || 1),
          nz = dz / (dist || 1);
        const radial = THREE.MathUtils.clamp((dist - 13) * 0.25, -1, 1);
        wx = -nz * this.strafe + nx * radial;
        wz = nx * this.strafe + nz * radial;
        if (this.hitWall && Math.random() < dt * 3) this.strafe *= -1;
        if (Math.random() < dt * 0.15) this.strafe *= -1;
        const l = Math.hypot(wx, wz) || 1;
        wx /= l;
        wz /= l;
      } else {
        this.pathDir(_dir);
        wx = _dir.x;
        wz = _dir.z;
      }
      this.steer(wx, wz, this.cfg.speed, dt, 8);
      this.faceTo(P.pos.x, P.pos.z, dt, 5);

      if (this.act === 'aim') {
        this.actT -= dt;
        this.coreMat.emissiveIntensity = 1.5 + (1 - this.actT / 0.55) * 5;
        if (this.actT <= 0) {
          this.act = null;
          this.cd = 1.4 + Math.random() * 0.9;
          if (this.sees) this.fire();
        }
      } else {
        this.coreMat.emissiveIntensity = 1.5 + Math.sin(this.t * 4) * 0.3;
        if (this.sees && dist < 30 && this.cd <= 0 && P.alive) {
          this.act = 'aim';
          this.actT = 0.55;
        }
      }
    }
    this.model.rotation.z = Math.sin(this.t * 1.3) * 0.08;
  }

  fire() {
    const g = this.game,
      P = g.player;
    const from = this.coreWorld(_from);
    const target = _aim.copy(g.camera.position);
    target.y -= 0.35;
    const speed = 19;
    const t = from.distanceTo(target) / speed;
    target.x += P.vel.x * t * 0.55;
    target.z += P.vel.z * t * 0.55;
    const dir = target.sub(from).normalize();
    g.projectiles.fire(from, dir, speed, this.cfg.shot * this.dmgScale);
    g.sound.enemyShot(...this.panVol());
  }

  // ---------- Monolito ----------
  updateMonolito(dt, dist, dist3, dx, dz) {
    const g = this.game,
      P = g.player;
    const m = this.model;
    m.position.x = 0;
    m.position.z = 0;
    if (this.state === 'patrol') {
      this.patrol(dt, 0.6);
      this.walkAnim(dt);
      return;
    }

    if (this.act === 'windup') {
      this.actT -= dt;
      this.faceTo(P.pos.x, P.pos.z, dt, 6);
      this.vel.x *= 0.85;
      this.vel.z *= 0.85;
      m.position.x = (Math.random() - 0.5) * 0.08;
      this.coreMat.emissiveIntensity = 2 + (1 - this.actT / 0.9) * 6;
      if (this.actT <= 0) {
        this.act = 'charge';
        this.actT = 1.25;
        this.hitPlayer = false;
        const l = dist || 1;
        this.chargeX = dx / l;
        this.chargeZ = dz / l;
      }
      return;
    }
    if (this.act === 'charge') {
      this.actT -= dt;
      this.vel.x = this.chargeX * 15;
      this.vel.z = this.chargeZ * 15;
      m.rotation.x = -0.3;
      if (!this.hitPlayer && dist3 < this.cfg.radius + 1.0 && P.alive) {
        this.hitPlayer = true;
        P.damage(this.cfg.charge * this.dmgScale, this.pos);
        P.vel.x += this.chargeX * 14;
        P.vel.z += this.chargeZ * 14;
        P.vel.y = 6;
        g.sound.enemyMelee(...this.panVol());
      }
      if (this.hitWall && this.actT < 1.15) {
        this.act = 'stun';
        this.actT = 1.5;
        this.vel.set(0, 0, 0);
        g.effects.burst(this.center, _v.set(-this.chargeX, 0.5, -this.chargeZ).normalize(), 14, 0xe0d2c8, 5, 0.8, 1.2);
        g.sound.land(30);
      } else if (this.actT <= 0) {
        this.act = null;
        this.cd = 4 + Math.random() * 2;
      }
      return;
    }
    if (this.act === 'stun') {
      this.actT -= dt;
      m.rotation.z = Math.sin(this.t * 20) * 0.05;
      m.rotation.x = 0.15;
      this.coreMat.emissiveIntensity = 0.4 + Math.random() * 0.4;
      if (this.actT <= 0) {
        this.act = null;
        this.cd = 3;
      }
      return;
    }
    if (this.act === 'slam') {
      this.actT -= dt;
      m.rotation.x = this.actT > 0.2 ? 0.25 : -0.35;
      if (this.actT <= 0) {
        this.act = null;
        this.cd = 1.6;
        if (dist3 < 3.0 && P.alive) {
          P.damage(this.cfg.slam * this.dmgScale, this.pos);
          g.sound.enemyMelee(...this.panVol());
        }
        g.effects.burst(_v.set(this.pos.x - Math.sin(this.yaw) * 1.2, 0.05, this.pos.z - Math.cos(this.yaw) * 1.2), _v2.set(0, 1, 0), 12, 0xeee3da, 4, 0.6, 1);
      }
      return;
    }

    this.pathDir(_dir);
    this.steer(_dir.x, _dir.z, this.cfg.speed, dt, 10);
    this.faceTo(this.pos.x + _dir.x, this.pos.z + _dir.z, dt, 4);
    this.coreMat.emissiveIntensity = 1.5 + Math.sin(this.t * 3) * 0.3;
    if (dist3 < 2.6 && this.cd <= 0 && P.alive) {
      this.act = 'slam';
      this.actT = 0.6;
    } else if (this.sees && dist > 5 && dist < 18 && this.cd <= 0 && Math.abs(P.pos.y - this.pos.y) < 1.2 && P.alive) {
      this.act = 'windup';
      this.actT = 0.9;
      g.sound.enemyCharge(...this.panVol());
    }
    this.walkAnim(dt);
  }

  walkAnim() {
    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.model.rotation.z = Math.sin(this.t * 5) * 0.05 * Math.min(1, sp);
    this.model.rotation.x = 0;
    this.model.position.y = Math.abs(Math.sin(this.t * 5)) * 0.06 * Math.min(1, sp);
  }

  patrol(dt, speedK) {
    this.wanderT -= dt;
    const d = Math.hypot(this.wander.x - this.pos.x, this.wander.z - this.pos.z);
    if (this.wanderT <= 0 || d < 1) {
      this.wanderT = 3 + Math.random() * 3;
      const a = Math.random() * Math.PI * 2,
        r = 3 + Math.random() * 9;
      this.wander.set(THREE.MathUtils.clamp(this.home.x + Math.cos(a) * r, -46, 46), 0, THREE.MathUtils.clamp(this.home.z + Math.sin(a) * r, -46, 46));
    }
    this.toward(this.wander, _dir);
    this.steer(_dir.x, _dir.z, this.cfg.speed * speedK, dt, 8);
    this.faceTo(this.wander.x, this.wander.z, dt, 4);
  }
}

// ---------- Proyectiles enemigos ----------
// Proyectiles enemigos con mallas instanciadas (3 draw calls en total).
const _pm = new THREE.Matrix4();
const _pq = new THREE.Quaternion();
const _ps = new THREE.Vector3();
const _peul = new THREE.Euler();
const ZERO_M = new THREE.Matrix4().makeScale(0, 0, 0);

export class Projectiles {
  constructor(scene, max = 110, maxRocks = 12) {
    this.list = [];
    const mk = (geo, mat, n) => {
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      for (let i = 0; i < n; i++) m.setMatrixAt(i, ZERO_M);
      scene.add(m);
      return m;
    };
    this.core = mk(new THREE.IcosahedronGeometry(0.16, 0), new THREE.MeshBasicMaterial({ color: 0xff8ab0 }), max);
    this.glow = mk(
      new THREE.IcosahedronGeometry(0.32, 1),
      new THREE.MeshBasicMaterial({ color: 0xff5f8f, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }),
      max,
    );
    this.rocks = mk(
      new THREE.IcosahedronGeometry(0.72, 0),
      new THREE.MeshStandardMaterial({ color: 0xd8d0dc, emissive: 0x402838, flatShading: true, roughness: 0.8 }),
      maxRocks,
    );
    this.core.count = this.glow.count = this.rocks.count = 0;
    for (let i = 0; i < max; i++)
      this.list.push({ rock: false, slot: i, pos: new THREE.Vector3(), vel: new THREE.Vector3(), rot: 0, life: 0, dmg: 0, gravity: 0, splash: 0 });
    for (let i = 0; i < maxRocks; i++)
      this.list.push({ rock: true, slot: i, pos: new THREE.Vector3(), vel: new THREE.Vector3(), rot: 0, life: 0, dmg: 0, gravity: 0, splash: 0 });
  }

  /** opts: gravity (m/s²), splash (radio de daño en área), rock (roca grande del Coloso) */
  fire(from, dir, speed, dmg, { gravity = 0, splash = 0, rock = false } = {}) {
    const p = this.list.find(p => p.life <= 0 && p.rock === rock);
    if (!p) return;
    p.pos.copy(from);
    p.vel.copy(dir).multiplyScalar(speed);
    p.life = 5;
    p.dmg = dmg;
    p.gravity = gravity;
    p.splash = splash;
    p.rot = Math.random() * 6;
  }

  hide(p) {
    if (p.rock) this.rocks.setMatrixAt(p.slot, ZERO_M);
    else {
      this.core.setMatrixAt(p.slot, ZERO_M);
      this.glow.setMatrixAt(p.slot, ZERO_M);
    }
  }

  clear() {
    for (const p of this.list) {
      p.life = 0;
      this.hide(p);
    }
    this.core.count = this.glow.count = this.rocks.count = 0;
    this.flush();
  }

  flush() {
    this.core.instanceMatrix.needsUpdate = true;
    this.glow.instanceMatrix.needsUpdate = true;
    this.rocks.instanceMatrix.needsUpdate = true;
  }

  update(dt, game) {
    const P = game.player;
    let any = false;
    for (const p of this.list) {
      if (p.life <= 0) continue;
      any = true;
      p.life -= dt;
      p.vel.y -= p.gravity * dt;
      const pos = p.pos;
      const step = p.vel.length() * dt;
      _v.copy(p.vel).normalize();
      const hit = raycastWorld(game.level.boxes, pos, _v, step, _hit);
      pos.addScaledVector(p.vel, dt);
      p.rot += dt * 8;
      // impacto con el jugador (segmento vertical del cuerpo)
      const py = THREE.MathUtils.clamp(pos.y, P.pos.y + 0.3, P.pos.y + P.height - 0.2);
      const dd = Math.hypot(pos.x - P.pos.x, pos.y - py, pos.z - P.pos.z);
      const color = p.rock ? 0xe0d8e4 : 0xff8ab0;
      let boom = null;
      if (P.alive && dd < (p.rock ? 1.0 : 0.6)) {
        P.damage(p.dmg, pos);
        game.effects.burst(pos, _v.negate(), 8, color, 3, 0.4, 0.8);
        boom = pos;
        p.life = 0;
      } else if (hit) {
        game.effects.burst(hit.point, hit.normal, p.rock ? 24 : 5, color, p.rock ? 6 : 3, 0.5, p.rock ? 1.6 : 0.8);
        boom = hit.point;
        p.life = 0;
      } else if (pos.y < -1) p.life = 0;
      if (boom && p.splash) {
        const d = Math.hypot(P.pos.x - boom.x, P.pos.y + 1 - boom.y, P.pos.z - boom.z);
        if (dd >= 1.0 && d < p.splash && P.alive) P.damage(p.dmg * (1 - d / p.splash) * 0.8, boom);
        game.effects.explosion?.(boom, p.splash);
        game.sound.explosion?.(0.6);
        P.shake = Math.min(1, (P.shake || 0) + Math.max(0, 1 - d / 20) * 0.6);
      }
      if (p.life <= 0) {
        this.hide(p);
        continue;
      }
      _pq.setFromEuler(_peul.set(p.rot, p.rot * 0.7, 0));
      _ps.setScalar(1);
      _pm.compose(pos, _pq, _ps);
      if (p.rock) this.rocks.setMatrixAt(p.slot, _pm);
      else {
        this.core.setMatrixAt(p.slot, _pm);
        this.glow.setMatrixAt(p.slot, _pm);
      }
    }
    if (any || this._any) {
      // solo se dibujan las instancias hasta el último proyectil vivo
      let topP = -1,
        topR = -1;
      for (const p of this.list)
        if (p.life > 0) {
          if (p.rock) topR = Math.max(topR, p.slot);
          else topP = Math.max(topP, p.slot);
        }
      this.core.count = this.glow.count = topP + 1;
      this.rocks.count = topR + 1;
      this.flush();
    }
    this._any = any;
  }
}
