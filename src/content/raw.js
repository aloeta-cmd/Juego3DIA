// Todo el contenido sin procesar, para validarlo (en desarrollo y en las pruebas).
// No forma parte de la descarga del juego.
import enemies from './enemies.json';
import weapons from './weapons.json';
import missions from './missions.json';
import directors from './directors.json';
import progression from './progression.json';
import achievements from './achievements.json';
import story from './story.json';
import i18n from './i18n/en.json';
import tips from './tips.json';
import atmospheres from './atmospheres.json';
import { validateContent } from './schema.js';

export const RAW = { enemies, weapons, missions, directors, progression, achievements, story, i18n, tips, atmospheres };

export function reportContentErrors() {
  const errors = validateContent(RAW);
  if (errors.length) console.error('Contenido inválido:\n' + errors.join('\n'));
}
