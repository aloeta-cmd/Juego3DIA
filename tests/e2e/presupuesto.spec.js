// Presupuestos que se comprueban sobre la compilación: tamaño de cada fragmento
// y memoria de la GPU al cambiar de nivel.
import { test, expect } from '@playwright/test';
import { comprobaciones, medirBundle } from '../../scripts/bundle.mjs';

test('cada fragmento del bundle cabe en su presupuesto', () => {
  const excede = comprobaciones(medirBundle())
    .filter(([, n, max]) => n > max)
    .map(([name, n, max]) => `${name}: ${(n / 1024).toFixed(1)} KB de ${max / 1024} KB`);
  expect(excede).toEqual([]);
});

test('cambiar de nivel no deja geometrías, texturas ni programas en la GPU', async ({ page }) => {
  test.setTimeout(process.env.CI ? 240_000 : 90_000);
  await page.addInitScript(() => {
    const won = { won: true, storySeen: true };
    localStorage.setItem('salinar.progress', JSON.stringify({ salina: won, refineria: won, cavernas: won, nucleo: won }));
    localStorage.setItem('salinar.settings', JSON.stringify({ lang: 'es', quality: 'baja', coachDone: true }));
  });
  await page.goto('./?mision=1');
  await expect(page.locator('body.ready')).toBeAttached({ timeout: 15_000 });
  const frames = n =>
    page.evaluate(n => new Promise(r => (function f(i) { i ? requestAnimationFrame(() => f(i - 1)) : r(); })(n)), n); // prettier-ignore
  const vuelta = async () => {
    for (const id of ['refineria', 'cavernas', 'nucleo', 'arena', 'salina']) {
      await page.evaluate(id => {
        window.salinar.state = 'menu';
        document.querySelector(`#missions button[data-id="${id}"]`).click();
      }, id);
      await page.waitForFunction(id => window.salinar.missionId === id, id);
      // partida corta: enemigos de los cuatro tipos que siguen vivos al salir
      await page.evaluate(() => {
        const g = window.salinar,
          P = g.player.pos;
        g.stats = { score: 0, kills: 0, shots: 0, hits: 0, time: 0, damageTaken: 0, shards: 0 };
        g.diff = { hp: 1, dmg: 1 };
        g.player.reset();
        g.weapon.reset({}, 1);
        g.mission.reset();
        g.state = 'playing';
        for (const k of ['esquirla', 'prisma', 'monolito', 'espejismo']) g.spawnEnemy(k, P.clone().setZ(P.z - 8));
      });
      await frames(12);
    }
    await page.evaluate(() => (window.salinar.state = 'menu'));
    await frames(3);
    const { geometries, textures, programs } = await page.evaluate(() => window.__perf());
    return { geometries, textures, programs, nodos: await page.evaluate(() => window.salinar.scene.children.length) };
  };
  await vuelta(); // la primera llena las reservas
  const antes = await vuelta();
  await vuelta();
  expect(await vuelta()).toEqual(antes);
});
