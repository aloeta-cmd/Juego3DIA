// Logros y estadísticas totales (guardados en localStorage).
import { ACHIEVEMENT_DEFS } from '../content/index.js';
const KEY = 'salinar.achievements';

/** Valor actual de una estadística: «won.salina» (ruta), «bosses#» (n.º de claves). */
export function statValue(s, stat) {
  if (stat.endsWith('#')) return Object.keys(s[stat.slice(0, -1)] || {}).length;
  const v = stat.split('.').reduce((o, k) => (o == null ? undefined : o[k]), s);
  return typeof v === 'boolean' ? +v : Number.isFinite(v) ? v : 0;
}
export const ACHIEVEMENTS = ACHIEVEMENT_DEFS.map(a => ({ ...a, goal: s => [statValue(s, a.stat), a.goal] })); // en src/content/achievements.json

const blank = () => ({
  kills: 0,
  byKind: {},
  shots: 0,
  hits: 0,
  crits: 0,
  deaths: 0,
  time: 0,
  runs: 0,
  damage: 0,
  won: {},
  bosses: {},
  hardWins: 0,
  cleanWins: 0,
  sharpWins: 0,
  fastSalina: 0,
  bestWave: 0,
  bestBlast: 0,
  grapples: 0,
  purchases: 0,
  unlocked: {},
});

export class Achievements {
  constructor(onUnlock) {
    this.onUnlock = onUnlock;
    let s;
    try {
      s = JSON.parse(localStorage.getItem(KEY) || 'null');
    } catch {
      s = null;
    }
    const b = blank();
    if (!s || typeof s !== 'object' || Array.isArray(s)) s = {};
    for (const k in b) {
      if (typeof b[k] === 'number') b[k] = Number.isFinite(s[k]) ? s[k] : 0;
      else if (s[k] && typeof s[k] === 'object' && !Array.isArray(s[k])) b[k] = s[k];
    }
    this.s = b;
    this.dirty = false;
  }

  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.s));
    } catch {
      /* sin almacenamiento */
    }
    this.dirty = false;
  }

  /** Revisa y desbloquea; guarda si hubo cambios. */
  check(save = true) {
    for (const a of ACHIEVEMENTS) {
      if (this.s.unlocked[a.id]) continue;
      const [v, goal] = a.goal(this.s);
      if (v >= goal) {
        this.s.unlocked[a.id] = Date.now();
        this.dirty = true;
        this.onUnlock?.(a);
      }
    }
    if (save && this.dirty) this.save();
  }

  // ---------- eventos de juego ----------
  kill(kind) {
    this.s.kills++;
    this.s.byKind[kind] = (this.s.byKind[kind] || 0) + 1;
    this.dirty = true;
    this.check(false);
  }
  crit() {
    this.s.crits++;
    this.dirty = true;
    if (this.s.crits % 10 === 0) this.check(false);
  }
  blast(kills) {
    if (kills > this.s.bestBlast) {
      this.s.bestBlast = kills;
      this.check(false);
    }
  }
  grapple() {
    this.s.grapples++;
    this.check(false);
  }
  purchase() {
    this.s.purchases++;
    this.check();
  }
  boss(name) {
    this.s.bosses[name] = true;
    this.check(false);
  }

  endRun({ missionId, won, diffId, stats, wave }) {
    const s = this.s;
    s.runs++;
    s.time += stats.time;
    s.shots += stats.shots;
    s.hits += stats.hits;
    s.damage += stats.damageTaken;
    if (!won && !wave) s.deaths++;
    if (wave) s.bestWave = Math.max(s.bestWave, wave);
    if (won) {
      s.won[missionId] = true;
      if (diffId === 'dificil') s.hardWins++;
      if (stats.damageTaken < 50) s.cleanWins++;
      if (stats.shots > 30 && stats.hits / stats.shots >= 0.6) s.sharpWins++;
      if (missionId === 'salina' && stats.time < 360) s.fastSalina++;
    }
    this.check(false);
    this.save();
  }

  get count() {
    return Object.keys(this.s.unlocked).length;
  }
}

const fmt = n => Math.round(n).toLocaleString('es');
const fmtTime = t => {
  const h = Math.floor(t / 3600),
    m = Math.floor((t % 3600) / 60);
  return h ? `${h} h ${m} min` : `${m} min`;
};
const KIND = { esquirla: 'Esquirlas', prisma: 'Prismas', monolito: 'Monolitos', espejismo: 'Espejismos' };

export function renderAchievements(root, ach) {
  const s = ach.s;
  const list = ACHIEVEMENTS.map(a => {
    const [v, goal] = a.goal(s);
    const done = !!s.unlocked[a.id];
    const pct = Math.min(1, v / goal);
    return `<div class="ach${done ? ' done' : ''}"><div class="medal">${done ? '★' : '☆'}</div>
      <div class="info"><b>${a.name}</b><small>${a.desc}</small>${!done && goal > 1 ? `<div class="bar"><i style="width:${pct * 100}%"></i></div><small>${fmt(Math.min(v, goal))} / ${fmt(goal)}</small>` : ''}</div></div>`;
  }).join('');
  const acc = s.shots ? Math.round((s.hits / s.shots) * 100) : 0;
  const kinds = Object.entries(KIND)
    .map(([k, n]) => `${n}: ${fmt(s.byKind[k] || 0)}`)
    .join(' · ');
  root.innerHTML = `
    <div class="shop-head"><span>LOGROS</span><span class="bank">${ach.count} / ${ACHIEVEMENTS.length}</span></div>
    <div class="stats-grid">
      <div><b>${fmt(s.kills)}</b><span>bajas</span></div><div><b>${acc}%</b><span>precisión</span></div>
      <div><b>${fmtTime(s.time)}</b><span>jugado</span></div><div><b>${fmt(s.runs)}</b><span>partidas</span></div>
      <div><b>${fmt(s.deaths)}</b><span>caídas</span></div><div><b>${fmt(s.bestWave)}</b><span>mejor oleada</span></div>
    </div>
    <p class="kinds">${kinds} · Críticos: ${fmt(s.crits)} · Ganchos: ${fmt(s.grapples)}</p>
    ${ach.count === 0 ? '<p class="empty">Aún no tienes logros. Juega tu primera misión para empezar a desbloquearlos.</p>' : ''}
    <div class="achs">${list}</div>`;
}
