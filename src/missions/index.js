// Registro de misiones. Los metadatos vienen de src/content/missions.json y el
// código de cada misión se carga bajo demanda (Vite genera un fragmento por misión):
//  · misión con código: src/missions/<id>/index.js exporta { build, Mission }
//  · misión solo con datos: «levelData» apunta a src/content/levels/<nombre>.json
//    (formato del editor de niveles) y se juega con la lógica de Oleadas.
import { MISSION_LIST } from '../content/index.js';

const MODULES = import.meta.glob('./*/index.js');
const LEVELS = import.meta.glob('../content/levels/*.json');
const cache = new Map();

export const MISSIONS = MISSION_LIST.filter(m => MODULES[`./${m.id}/index.js`] || LEVELS[`../content/levels/${m.levelData}.json`]);

/** Nivel de prueba del editor (?probar): se juega en modo Oleadas. */
export function registerTestLevel(data) {
  const def = { id: 'prueba', name: data.name || 'Prueba del editor', where: 'Nivel creado en el editor', mode: 'waves', data };
  const i = MISSIONS.findIndex(m => m.id === 'prueba');
  if (i >= 0) MISSIONS[i] = def;
  else MISSIONS.push(def);
  cache.delete('prueba');
  return def;
}

async function dataMission(json) {
  const [{ buildFromData }, waves] = await Promise.all([import('../engine/levelFromData.js'), import('./oleadas/mission.js')]);
  return { build: (scene, quality) => buildFromData(json, scene, quality), Mission: waves.WavesMission };
}

/** Carga (una sola vez) el módulo de una misión: { build, Mission }. */
export function loadMissionModule(id) {
  if (!cache.has(id)) {
    const def = MISSIONS.find(m => m.id === id);
    let p;
    if (def?.data) p = dataMission(def.data);
    else if (def?.levelData) p = LEVELS[`../content/levels/${def.levelData}.json`]().then(m => dataMission(m.default));
    else if (MODULES[`./${id}/index.js`]) p = MODULES[`./${id}/index.js`]();
    else return Promise.reject(new Error(`Misión desconocida: ${id}`));
    cache.set(
      id,
      p.catch(e => {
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
