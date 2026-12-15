import { describe, it, expect, afterEach } from 'vitest';
import { tr, setLang } from '../../src/engine/i18n.js';

afterEach(() => setLang('es'));

describe('traducción', () => {
  it('en español devuelve el texto tal cual', () => {
    setLang('es');
    expect(tr('Jugar')).toBe('Jugar');
  });
  it('traduce textos fijos y con números', async () => {
    await setLang('en');
    expect(tr('Jugar')).toBe('Play');
    expect(tr('2 / 3 activadas')).toBe('2 / 3 activated');
    expect(tr('Oleada 7')).toBe('Wave 7');
    expect(tr('Válvula · 45 m')).toBe('Valve · 45 m');
    expect(tr('1. Operación Salmuera')).toBe('1. Operation Brine');
  });
  it('deja intacto lo que no conoce', async () => {
    await setLang('en');
    expect(tr('xyz sin traducir')).toBe('xyz sin traducir');
  });
});
