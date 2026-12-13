import { describe, it, expect, beforeEach } from 'vitest';
import { applyMods, WEAPONS } from '../../src/engine/weapon.js';
import { loadMeta } from '../../src/engine/meta.js';
import { Achievements, statValue, ACHIEVEMENTS } from '../../src/engine/achievements.js';
import { loadSettings } from '../../src/engine/settings.js';

beforeEach(() => localStorage.clear());

describe('mejoras de arma', () => {
  const rifle = WEAPONS.find(w => w.id === 'rifle');
  it('aplican cargador, cadencia, daño y precisión por nivel', () => {
    const m = applyMods(rifle, { mag: 2, rate: 1, damage: 3, spread: 2 }, 0.7);
    expect(m.mag).toBe(Math.round(rifle.mag * 1.4));
    expect(m.rate).toBeCloseTo(rifle.rate * 1.1);
    expect(m.damage).toBeCloseTo(rifle.damage * 1.3);
    expect(m.spread).toBeCloseTo(rifle.spread * 0.7);
    expect(m.reload).toBeCloseTo(rifle.reload * 0.7);
  });
  it('en el lanzador, precisión aumenta el radio', () => {
    const l = WEAPONS.find(w => w.projectile);
    expect(applyMods(l, { spread: 1 }).projectile.radius).toBeCloseTo(l.projectile.radius * 1.1);
  });
  it('no modifica la definición original', () => {
    const before = JSON.stringify(rifle);
    applyMods(rifle, { mag: 3 });
    expect(JSON.stringify(rifle)).toBe(before);
  });
});

describe('guardado del Taller', () => {
  it('ignora datos dañados sin romperse', () => {
    for (const junk of ['{roto', '"texto"', '[1,2]', '{"shards":-5,"upgrades":{"rifle":{"mag":99}}}']) {
      localStorage.setItem('salinar.meta', junk);
      const m = loadMeta();
      expect(m.shards).toBeGreaterThanOrEqual(0);
      expect(m.upgrades.rifle.mag).toBeLessThanOrEqual(3);
    }
  });
  it('ajustes: solo claves conocidas y del tipo correcto', () => {
    localStorage.setItem('salinar.settings', JSON.stringify({ sens: 'mucho', fov: 90, difficulty: 'imposible', hack: 1 }));
    const s = loadSettings();
    expect(s.fov).toBe(90);
    expect(s.sens).toBe(1);
    expect(s.difficulty).toBe('normal');
    expect(s.hack).toBeUndefined();
  });
});

describe('logros', () => {
  it('statValue resuelve rutas y conteos', () => {
    const s = { kills: 5, won: { salina: true }, bosses: { a: 1, b: 1 } };
    expect(statValue(s, 'kills')).toBe(5);
    expect(statValue(s, 'won.salina')).toBe(1);
    expect(statValue(s, 'won.nucleo')).toBe(0);
    expect(statValue(s, 'bosses#')).toBe(2);
  });
  it('desbloquea y guarda', () => {
    const got = [];
    const a = new Achievements(x => got.push(x.id));
    a.kill('esquirla');
    a.endRun({ missionId: 'salina', won: true, diffId: 'dificil', stats: { time: 300, shots: 100, hits: 70, damageTaken: 10 }, wave: 0 });
    expect(got).toEqual(expect.arrayContaining(['primera', 'salina', 'dificil', 'intacto', 'pulso', 'veloz']));
    expect(new Achievements().count).toBe(got.length);
  });
  it('hay al menos 15 logros con objetivo positivo', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(15);
  });
});
