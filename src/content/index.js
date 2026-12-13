// Contenido del juego como datos. El motor nunca define estadísticas ni textos
// de misiones: los lee de aquí. En desarrollo se valida contra el esquema.
import enemiesJSON from './enemies.json';
import weaponsJSON from './weapons.json';
import missionsJSON from './missions.json';
import directorsJSON from './directors.json';
import progressionJSON from './progression.json';
import achievementsJSON from './achievements.json';
import storyJSON from './story.json';
import enJSON from './i18n/en.json';
import tipsJSON from './tips.json';
import { validateContent } from './schema.js';

export const RAW = {
  enemies: enemiesJSON,
  weapons: weaponsJSON,
  missions: missionsJSON,
  directors: directorsJSON,
  progression: progressionJSON,
  achievements: achievementsJSON,
  story: storyJSON,
  i18n: enJSON,
  tips: tipsJSON,
};

if (import.meta.env?.DEV) {
  const errors = validateContent(RAW);
  if (errors.length) console.error('Contenido inválido:\n' + errors.join('\n'));
}

const color = s => parseInt(s.slice(1), 16);

/** Enemigos con los colores convertidos a número. */
export const ENEMIES = Object.fromEntries(Object.entries(enemiesJSON).map(([k, v]) => [k, { ...v, body: color(v.body), core: color(v.core) }]));
export const WEAPON_DEFS = weaponsJSON.map(w => ({ ...w, flash: color(w.flash) }));
export const MISSION_LIST = missionsJSON;
export const DIRECTORS = directorsJSON;
export const PROGRESSION = progressionJSON;
export const ACHIEVEMENT_DEFS = achievementsJSON;
export const STORY_DATA = storyJSON;
export const I18N_EN = enJSON;
export const TIPS = tipsJSON;
