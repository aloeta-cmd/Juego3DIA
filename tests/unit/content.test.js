import { describe, it, expect } from 'vitest';
import { ENEMIES, WEAPON_DEFS, MISSION_LIST } from '../../src/content/index.js';
import { RAW } from '../../src/content/raw.js';
import { validate, validateContent, SCHEMAS } from '../../src/content/schema.js';

describe('contenido del juego', () => {
  it('cumple el esquema y las reglas cruzadas', () => {
    expect(validateContent(RAW)).toEqual([]);
  });

  it('convierte los colores a número', () => {
    expect(typeof ENEMIES.esquirla.body).toBe('number');
    expect(WEAPON_DEFS.every(w => typeof w.flash === 'number')).toBe(true);
  });

  it('cada misión de campaña tiene historia y tabla de aparición', () => {
    for (const m of MISSION_LIST.filter(m => !m.mode)) {
      expect(RAW.story.scenes[m.story], m.id).toBeTruthy();
      expect(RAW.directors[m.id], m.id).toBeTruthy();
    }
  });

  it('todo texto en español de las misiones tiene traducción al inglés', () => {
    const missing = MISSION_LIST.flatMap(m => [m.name, m.where]).filter(t => !RAW.i18n[t]);
    expect(missing).toEqual([]);
    const ach = RAW.achievements.flatMap(a => [a.name, a.desc]).filter(t => !RAW.i18n[t]);
    expect(ach).toEqual([]);
  });
});

describe('validador de esquemas', () => {
  it('detecta campos que faltan, tipos erróneos y campos desconocidos', () => {
    const bad = { esquirla: { ...RAW.enemies.esquirla, hp: 'mucho', extra: 1 } };
    delete bad.esquirla.speed;
    const errs = validate(bad, SCHEMAS.enemies, 'enemies');
    expect(errs.some(e => e.includes('hp'))).toBe(true);
    expect(errs.some(e => e.includes('speed'))).toBe(true);
    expect(errs.some(e => e.includes('extra'))).toBe(true);
  });

  it('detecta mezclas de aparición que no suman 1 y enemigos desconocidos', () => {
    const c = structuredClone(RAW);
    c.directors.salina.valves.mix = { esquirla: 0.5, fantasma: 0.2 };
    const errs = validateContent(c);
    expect(errs.some(e => e.includes('fantasma'))).toBe(true);
    expect(errs.some(e => e.includes('suma'))).toBe(true);
  });

  it('valida colores y rangos', () => {
    expect(validate('#zzzzzz', 'color')).not.toEqual([]);
    expect(validate('#a0b1c2', 'color')).toEqual([]);
    expect(validate(2, { range: [0, 1] })).not.toEqual([]);
  });
});

describe('el motor no duplica contenido', () => {
  it('usa las definiciones de src/content', async () => {
    const c = await import('../../src/content/index.js');
    expect((await import('../../src/engine/enemies.js')).TYPES).toBe(c.ENEMIES);
    expect((await import('../../src/engine/weapon.js')).WEAPONS).toBe(c.WEAPON_DEFS);
    expect((await import('../../src/engine/settings.js')).DIFFICULTIES).toBe(c.PROGRESSION.difficulties);
    expect((await import('../../src/engine/story.js')).STORY).toBe(c.STORY_DATA.scenes);
    expect((await import('../../src/engine/i18n-en.js')).EN_DICT).toBe(RAW.i18n);
    expect((await import('../../src/engine/meta.js')).PERKS).toBe(c.PROGRESSION.perks);
  });
});

describe('niveles creados con datos', () => {
  it('los niveles JSON cumplen el esquema y sus misiones existen', async () => {
    const files = import.meta.glob('../../src/content/levels/*.json', { eager: true });
    const levels = Object.values(files).map(m => m.default);
    expect(levels.length).toBeGreaterThan(0);
    expect(validateContent({ ...RAW, levels })).toEqual([]);
  });
  it('detecta un nivel JSON mal formado', () => {
    const bad = { id: 'x', atmosphere: 'marte', playerStart: [0, 0], boxes: [{ x: 0, z: 0, w: 1, h: 1, d: 1, color: 'rojo' }], spawns: [] };
    const errs = validateContent({ ...RAW, levels: [bad] });
    expect(errs.some(e => e.includes('marte'))).toBe(true);
    expect(errs.some(e => e.includes('color'))).toBe(true);
    expect(errs.some(e => e.includes('spawns') || e.includes('elementos'))).toBe(true);
  });
});
