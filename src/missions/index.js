// Registro de misiones. Los metadatos vienen de src/content/missions.json y el
// código de cada misión (src/missions/<id>/index.js) se carga bajo demanda:
// Vite genera un fragmento (chunk) por misión. Para añadir una misión basta con
// crear su carpeta con un index.js que exporte { build, Mission } y su entrada
// en missions.json (más su tabla en directors.json).
import { MISSION_LIST } from '../content/index.js';

const MODULES = import.meta.glob('./*/index.js');
const cache = new Map();

export const MISSIONS = MISSION_LIST.filter(m => MODULES[`./${m.id}/index.js`]);

/** Carga (una sola vez) el módulo de una misión: { build, Mission }. */
export function loadMissionModule(id) {
  if (!cache.has(id)) {
    const loader = MODULES[`./${id}/index.js`];
    if (!loader) return Promise.reject(new Error(`Misión desconocida: ${id}`));
    cache.set(
      id,
      loader().catch(e => {
        cache.delete(id);
        throw e;
      }),
    );
  }
  return cache.get(id);
}

/** Precarga en segundo plano (p. ej. la siguiente misión). */
export function preloadMission(id) {
  loadMissionModule(id).catch(() => {});
}
