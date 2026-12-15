// HUD en DOM: objetivo, marcadores en el mundo, salud, munición, daño, avisos.
import * as THREE from 'three';
import { tr } from './i18n.js';

const $ = id => document.getElementById(id);
const _p = new THREE.Vector3();
const WKEYS = { rifle: '1', shotgun: '2', launcher: '3' };

export class Hud {
  constructor() {
    this.el = {
      root: $('hud'),
      mag: $('ammo-mag'),
      res: $('ammo-res'),
      ammo: $('ammo'),
      reload: $('reload-hint'),
      hit: $('hitmarker'),
      objTitle: $('obj-title'),
      objDetail: $('obj-detail'),
      objBar: $('obj-bar'),
      score: $('score'),
      timer: $('timer'),
      bossBar: $('boss-bar'),
      bossHp: $('boss-hp'),
      banner: $('banner'),
      bannerTitle: $('banner-title'),
      bannerSub: $('banner-sub'),
      toasts: $('toasts'),
      use: $('use-prompt'),
      useBar: $('use-bar'),
      useKey: $('use-key'),
      health: $('health'),
      hpBar: $('hp-bar'),
      hpNum: $('hp-num'),
      vignette: $('vignette'),
      dirs: $('dmg-dirs'),
      markers: $('markers'),
    };
    this.cache = {};
    this.hitT = 0;
    this.bannerT = 0;
    this.vig = 0;
    this.markerEls = [];
    this.wName = document.getElementById('weapon-name');
    this.wSlots = document.getElementById('weapon-slots');
    this.dirEls = [];
  }

  show(on) {
    this.el.root.classList.toggle('hidden', !on);
  }

  set(key, el, prop, value) {
    if (this.cache[key] === value) return;
    this.cache[key] = value;
    if (prop === 'text') el.textContent = tr(value);
    else if (prop === 'width') el.style.width = value;
  }

  /** ¿Cambió este valor desde la última vez? Evita rehacer textos iguales en cada fotograma. */
  changed(key, value) {
    if (this.cache[key] === value) return false;
    this.cache[key] = value;
    return true;
  }

  /** Número de daño flotante; los impactos casi simultáneos al mismo blanco se suman (escopeta). */
  damageNumber(target, point, amount, crit) {
    if (!this.showDamage || !point) return;
    const now = performance.now();
    this.dmgNums = this.dmgNums || [];
    let n = this.dmgNums.find(d => d.target === target && now - d.born < 160 && d.life > 0);
    if (n) {
      n.value += amount;
      n.crit = n.crit || crit;
    } else {
      n = this.dmgNums.find(d => d.life <= 0);
      if (!n) {
        if (this.dmgNums.length >= 24) n = this.dmgNums.reduce((a, b) => (a.born < b.born ? a : b));
        else {
          n = { el: document.createElement('div'), pos: new THREE.Vector3() };
          n.el.className = 'dmgnum';
          this.el.markers.appendChild(n.el);
          this.dmgNums.push(n);
        }
      }
      Object.assign(n, { target, born: now, value: amount, crit, life: 0.85, dx: (Math.random() - 0.5) * 0.6 });
      n.pos.copy(point);
    }
    n.el.textContent = Math.round(n.value);
    n.el.className = 'dmgnum' + (n.crit ? ' crit' : '');
  }

  updateDamageNumbers(dt, cam) {
    if (!this.dmgNums) return;
    for (const n of this.dmgNums) {
      if (n.life <= 0) {
        if (n.el.style.display !== 'none') n.el.style.display = 'none';
        continue;
      }
      n.life -= dt;
      n.pos.y += dt * 1.1;
      n.pos.x += n.dx * dt;
      _p.copy(n.pos).applyMatrix4(cam.matrixWorldInverse);
      if (_p.z > 0) {
        n.el.style.display = 'none';
        continue;
      }
      _p.copy(n.pos).project(cam);
      n.el.style.display = '';
      n.el.style.left = `${((_p.x + 1) / 2) * innerWidth}px`;
      n.el.style.top = `${((1 - _p.y) / 2) * innerHeight}px`;
      n.el.style.opacity = Math.min(1, n.life * 2.5).toFixed(2);
    }
  }

  weaponChanged(w) {
    this.wName.classList.remove('pop');
    void this.wName.offsetWidth;
    this.wName.classList.add('pop');
  }

  hitmarker(kill, crit) {
    this.el.hit.classList.add('on');
    this.el.hit.classList.toggle('kill', !!(kill || crit));
    this.hitT = kill ? 0.25 : 0.1;
  }

  banner(title, sub, time = 3.5) {
    this.el.bannerTitle.textContent = tr(title);
    this.el.bannerSub.textContent = tr(sub || '');
    this.el.banner.classList.add('on');
    this.bannerT = time;
  }

  toast(text, kind = '', time = 1.6) {
    const now = performance.now();
    if (this.lastToast === text && now - this.lastToastT < 1200) return;
    this.lastToast = text;
    this.lastToastT = now;
    const d = document.createElement('div');
    d.className = 'toast ' + kind;
    d.textContent = tr(text);
    d.style.animationDuration = time + 's';
    this.el.toasts.appendChild(d);
    setTimeout(() => d.remove(), time * 1000);
    while (this.el.toasts.children.length > 3) this.el.toasts.firstChild.remove();
  }

  /** Indicador de dirección de daño. angle: radianes relativos a la vista (0 = delante). */
  damage(amount, angle) {
    this.vig = Math.min(1, this.vig + amount / 35);
    if (angle === null) return;
    let el = this.dirEls.find(e => e._t <= 0);
    if (!el) {
      if (this.dirEls.length >= 6) el = this.dirEls[0];
      else {
        el = document.createElement('div');
        el.className = 'dmg-dir';
        this.el.dirs.appendChild(el);
        this.dirEls.push(el);
      }
    }
    el._t = 1;
    el._a = angle;
    el.style.transform = `rotate(${angle}rad)`;
    el.style.opacity = '1';
  }

  clearDamage() {
    this.vig = 0;
    for (const e of this.dirEls) {
      e._t = 0;
      e.style.opacity = '0';
    }
  }

  update(dt, game) {
    const { weapon, player, mission, stats } = game;
    const el = this.el;
    // munición
    this.set('mag', el.mag, 'text', weapon.reloading ? '··' : String(weapon.ammo));
    this.set('res', el.res, 'text', String(weapon.reserve));
    this.set('wname', this.wName, 'text', weapon.cur.name);
    if (this.changed('wrev', weapon.rev)) this.wSlots.textContent = weapon.owned.map(id => (id === weapon.cur.id ? `[${WKEYS[id]}]` : WKEYS[id])).join(' ');
    const low = weapon.ammo <= Math.max(1, Math.floor(weapon.magSize * 0.25));
    el.ammo.classList.toggle('low', low);
    el.reload.classList.toggle('hidden', weapon.reloading || !low || weapon.reserve === 0);
    // mira: se abre con la dispersión real del arma
    const w = weapon.cur;
    if (w && !w.projectile) {
      const moving = Math.min(1, player.speed / 6);
      const sp = (w.spread + moving * w.moveSpread + (player.onGround ? 0 : 0.03) + weapon.bloom) * (player.crouching ? 0.6 : 1);
      const px = Math.min(40, sp * 520).toFixed(1);
      if (this.cache.spread !== px) {
        this.cache.spread = px;
        this.crossEl ??= document.getElementById('crosshair');
        this.crossEl.style.setProperty('--spread', px + 'px');
      }
    }
    // salud
    const hp = Math.ceil(player.health);
    this.set('hp', el.hpNum, 'text', String(hp));
    this.set('hpw', el.hpBar, 'width', `${(player.health / player.maxHealth) * 100}%`);
    el.health.classList.toggle('low', hp <= 30);
    el.vignette.classList.toggle('low', hp <= 30 && player.alive);
    this.vig = Math.max(0, this.vig - dt * 1.2);
    const vig = hp <= 30 && player.alive ? -1 : Math.round(this.vig * 100) / 100;
    if (this.changed('vig', vig)) el.vignette.style.opacity = vig < 0 ? '' : vig;
    // puntuación y tiempo
    if (this.changed('score', stats.score)) el.score.textContent = stats.score.toLocaleString('es');
    if (this.changed('shards', stats.shards)) (this.shardsEl ??= $('shards')).textContent = `◆ ${stats.shards}`;
    const s = Math.floor(stats.time);
    if (this.changed('time', s)) el.timer.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    // objetivo
    const o = mission.objectiveText();
    this.set('ot', el.objTitle, 'text', o.title);
    this.set('od', el.objDetail, 'text', o.detail);
    el.objDetail.classList.toggle('warn', !!o.warn);
    this.set('ob', el.objBar, 'width', `${Math.min(1, o.progress) * 100}%`);
    // jefe
    const boss = mission.boss;
    const showBoss = mission.phase === 'boss' && boss && boss.active;
    el.bossBar.classList.toggle('hidden', !showBoss);
    if (showBoss) {
      const shielded = boss.shieldsUp;
      el.bossBar.classList.toggle('shielded', shielded);
      const frac = shielded && boss.shields.length ? boss.shields.reduce((a, p) => a + Math.max(0, p.hp) / p.maxHp, 0) / boss.shields.length : boss.hpFrac;
      this.set('bhp', el.bossHp, 'width', `${frac * 100}%`);
    }
    // usar
    const ut = mission.useTarget;
    el.use.classList.toggle('hidden', !ut);
    if (ut) this.set('use', el.useBar, 'width', `${Math.min(1, ut.progress) * 100}%`);
    // temporizadores
    if (this.hitT > 0) {
      this.hitT -= dt;
      if (this.hitT <= 0) el.hit.classList.remove('on');
    }
    if (this.bannerT > 0) {
      this.bannerT -= dt;
      if (this.bannerT <= 0) el.banner.classList.remove('on');
    }
    for (const e of this.dirEls) {
      if (e._t <= 0) continue;
      e._t -= dt * 0.8;
      e.style.opacity = Math.max(0, e._t).toFixed(2);
    }
    this.updateMarkers(game);
    this.updateDamageNumbers(dt, game.camera);
    // anclaje del gancho apuntado
    if (!this.gHint) {
      this.gHint = document.createElement('div');
      this.gHint.id = 'grapple-hint';
      this.el.markers.appendChild(this.gHint);
    }
    const gt = game.grapple?.target;
    if (gt) {
      _p.copy(gt.pos).project(game.camera);
      this.gHint.style.display = '';
      this.gHint.style.left = `${((_p.x + 1) / 2) * innerWidth}px`;
      this.gHint.style.top = `${((1 - _p.y) / 2) * innerHeight}px`;
    } else this.gHint.style.display = 'none';
  }

  updateMarkers(game) {
    const list = game.mission.markers();
    const cam = game.camera;
    const w = innerWidth,
      h = innerHeight;
    while (this.markerEls.length < list.length) {
      const d = document.createElement('div');
      d.className = 'marker';
      d.innerHTML = '<div class="gem"></div><div class="lbl"></div>';
      this.el.markers.appendChild(d);
      this.markerEls.push(d);
    }
    this.markerEls.forEach((d, i) => {
      const m = list[i];
      if (!m) {
        d.style.display = 'none';
        return;
      }
      d.style.display = '';
      _p.copy(m.pos).applyMatrix4(cam.matrixWorldInverse);
      const behind = _p.z > 0;
      _p.copy(m.pos).project(cam);
      let x = _p.x,
        y = _p.y;
      if (behind) {
        x = -x;
        y = -y;
      }
      const margin = 0.9;
      const edge = behind || Math.abs(x) > margin || Math.abs(y) > margin;
      if (edge) {
        const k = margin / Math.max(Math.abs(x), Math.abs(y), 1e-3);
        if (behind || k < 1) {
          x *= k;
          y *= k;
        }
        if (behind && Math.abs(y) < margin * 0.98) y = -0.7; // detrás: abajo
      }
      d.style.left = `${((x + 1) / 2) * w}px`;
      d.style.top = `${((1 - y) / 2) * h}px`;
      if (d._kind !== m.kind || d._edge !== edge) {
        d._kind = m.kind;
        d._edge = edge;
        d.className = `marker ${m.kind}${edge ? ' edge' : ''}`;
      }
      const dist = Math.round(m.pos.distanceTo(game.player.pos));
      if (d._label !== m.label || d._dist !== dist) {
        d._label = m.label;
        d._dist = dist;
        d.lastChild.textContent = tr(`${m.label} · ${dist} m`);
      }
    });
  }
}
