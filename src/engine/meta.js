// Progresión entre misiones: esquirlas (moneda), mejoras de arma y ventajas.
// Se guarda en localStorage.
import { WEAPONS } from './weapon.js';
import { PROGRESSION } from '../content/index.js';

const KEY = 'salinar.meta';

export const UPGRADES = PROGRESSION.upgrades;
export const UPGRADE_COST = PROGRESSION.upgradeCost; // coste de los niveles 1, 2 y 3
export const MAX_PERKS = PROGRESSION.maxPerks;

export const PERKS = PROGRESSION.perks;

// Esquirlas por baja según el tipo de enemigo
export const SHARD_REWARD = PROGRESSION.shardReward;

export function loadMeta() {
  let m;
  try {
    m = JSON.parse(localStorage.getItem(KEY) || 'null');
  } catch {
    m = null;
  }
  if (!m || typeof m !== 'object' || Array.isArray(m)) m = {}; // datos dañados: empezar de cero
  const num = (v, max = 1e9) => (Number.isFinite(v) && v >= 0 ? Math.min(max, Math.floor(v)) : 0);
  m.shards = num(m.shards);
  m.total = num(m.total);
  if (!m.upgrades || typeof m.upgrades !== 'object') m.upgrades = {};
  for (const w of WEAPONS) {
    const u = m.upgrades[w.id] && typeof m.upgrades[w.id] === 'object' ? m.upgrades[w.id] : {};
    m.upgrades[w.id] = { mag: num(u.mag, 3), rate: num(u.rate, 3), damage: num(u.damage, 3), spread: num(u.spread, 3) };
  }
  m.perksOwned = Array.isArray(m.perksOwned) ? m.perksOwned.filter(id => PERKS.some(p => p.id === id)) : [];
  if (!Array.isArray(m.perksOn)) m.perksOn = [];
  m.perksOn = (m.perksOn || []).filter(p => m.perksOwned.includes(p)).slice(0, MAX_PERKS);
  return m;
}

export function saveMeta(m) {
  try {
    localStorage.setItem(KEY, JSON.stringify(m));
  } catch {
    /* sin almacenamiento */
  }
}

export const hasPerk = (m, id) => m.perksOn.includes(id);

/** Panel del Taller dentro del menú. onChange se llama tras cada compra. */
export function renderShop(root, meta, onChange) {
  const wTabs = WEAPONS.map(w => `<button class="wtab${root._tab === w.id ? ' sel' : ''}" data-tab="${w.id}">${w.name}</button>`).join('');
  const tab = root._tab || WEAPONS[0].id;
  const ups = UPGRADES.map(u => {
    const lvl = meta.upgrades[tab][u.id];
    const cost = UPGRADE_COST[lvl];
    const pips = [0, 1, 2].map(i => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('');
    return `<div class="up"><div><b>${u.name}</b><small>${u.desc}</small></div><span class="pips">${pips}</span>
      ${cost ? `<button data-up="${u.id}" ${meta.shards < cost ? 'disabled' : ''}>◆ ${cost}</button>` : '<span class="max">MÁX</span>'}</div>`;
  }).join('');
  const perks = PERKS.map(p => {
    const owned = meta.perksOwned.includes(p.id),
      on = meta.perksOn.includes(p.id);
    const btn = !owned
      ? `<button data-buy="${p.id}" ${meta.shards < p.cost ? 'disabled' : ''}>◆ ${p.cost}</button>`
      : `<button data-equip="${p.id}" class="${on ? 'on' : ''}">${on ? 'Equipada' : 'Equipar'}</button>`;
    return `<div class="up perk${on ? ' active' : ''}"><div><b>${p.name}</b><small>${p.desc}</small></div>${btn}</div>`;
  }).join('');
  root.innerHTML = `
    <div class="shop-head"><span>TALLER</span><span class="bank">◆ ${meta.shards} esquirlas</span></div>
    ${meta.shards === 0 && !meta.perksOwned.length ? '<p class="empty">Aún no tienes esquirlas. Las ganas con cada baja y al completar misiones.</p>' : ''}
    <div class="wtabs">${wTabs}</div>
    <div class="ups">${ups}</div>
    <div class="shop-sub">Ventajas (equipa hasta ${MAX_PERKS})</div>
    <div class="ups">${perks}</div>`;
  root.querySelectorAll('[data-tab]').forEach(
    b =>
      (b.onclick = () => {
        root._tab = b.dataset.tab;
        renderShop(root, meta, onChange);
      }),
  );
  root.querySelectorAll('[data-up]').forEach(
    b =>
      (b.onclick = () => {
        const u = meta.upgrades[tab],
          lvl = u[b.dataset.up],
          cost = UPGRADE_COST[lvl];
        if (cost && meta.shards >= cost) {
          meta.shards -= cost;
          u[b.dataset.up]++;
          saveMeta(meta);
          onChange?.('buy');
          renderShop(root, meta, onChange);
        }
      }),
  );
  root.querySelectorAll('[data-buy]').forEach(
    b =>
      (b.onclick = () => {
        const p = PERKS.find(p => p.id === b.dataset.buy);
        if (meta.shards >= p.cost) {
          meta.shards -= p.cost;
          meta.perksOwned.push(p.id);
          if (meta.perksOn.length < MAX_PERKS) meta.perksOn.push(p.id);
          saveMeta(meta);
          onChange?.('buy');
          renderShop(root, meta, onChange);
        }
      }),
  );
  root.querySelectorAll('[data-equip]').forEach(
    b =>
      (b.onclick = () => {
        const id = b.dataset.equip;
        if (meta.perksOn.includes(id)) meta.perksOn = meta.perksOn.filter(x => x !== id);
        else {
          meta.perksOn.push(id);
          if (meta.perksOn.length > MAX_PERKS) meta.perksOn.shift();
        }
        saveMeta(meta);
        onChange?.('equip');
        renderShop(root, meta, onChange);
      }),
  );
}
