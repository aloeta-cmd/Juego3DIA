// Prueba de humo de extremo a extremo: el juego carga, se puede empezar una
// partida, las misiones se cargan bajo demanda y no hay errores en consola.
import { test, expect } from '@playwright/test';

const SEEN = { salina: { storySeen: true }, refineria: { storySeen: true }, cavernas: { storySeen: true }, nucleo: { storySeen: true } };

function watchErrors(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' && !/WebGL|GPU|context/i.test(m.text())) errors.push(m.text());
  });
  return errors;
}

test('carga el menú dentro del presupuesto de tiempo', async ({ page }) => {
  const errors = watchErrors(page);
  const t0 = Date.now();
  await page.goto('./');
  await expect(page.locator('body.ready')).toBeAttached({ timeout: 15_000 });
  const loadMs = Date.now() - t0;
  console.log(`tiempo hasta listo: ${loadMs} ms`);
  expect(loadMs).toBeLessThan(process.env.CI ? 15_000 : 6_000);
  await expect(page.locator('#btn-play')).toBeVisible();
  await expect(page.locator('#missions button.mission')).toHaveCount(5);
  await expect(page.locator('.version').first()).toContainText('v');
  expect(errors).toEqual([]);
});

test('primera partida: historia, inicio y HUD', async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => localStorage.setItem('salinar.settings', JSON.stringify({ lang: 'es', quality: 'baja' })));
  await page.goto('./');
  await expect(page.locator('body.ready')).toBeAttached({ timeout: 15_000 });
  await page.click('#btn-play');
  await expect(page.locator('#story')).toBeVisible();
  await expect(page.locator('#story-title')).toContainText('salina');
  await page.click('#story-go');
  // sin captura de ratón en modo headless: se fuerza el estado de juego
  await page.waitForFunction(() => window.salinar?.started);
  await page.evaluate(() => {
    const g = window.salinar;
    g.state = 'playing';
    document.getElementById('overlay').classList.add('hidden');
    g.hud.show(true);
  });
  await page.waitForTimeout(1500);
  await expect(page.locator('#obj-title')).toHaveText('Activa las válvulas de bombeo');
  const info = await page.evaluate(() => ({ enemies: window.salinar.enemies.length, hp: window.salinar.player.health }));
  expect(info.enemies).toBeGreaterThan(0);
  expect(info.hp).toBeGreaterThan(0);
  // disparo: gasta munición
  await page.evaluate(() => {
    window.salinar.input.mouseFire = true;
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    window.salinar.input.mouseFire = false;
  });
  expect(await page.evaluate(() => window.salinar.stats.shots)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('la misión final se carga bajo demanda y corre', async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(s => {
    localStorage.setItem('salinar.progress', JSON.stringify(s));
    localStorage.setItem('salinar.settings', JSON.stringify({ quality: 'baja' }));
  }, SEEN);
  const chunks = [];
  page.on('response', r => {
    if (/\/assets\/nucleo-.*\.js$/.test(r.url())) chunks.push(r.url());
  });
  await page.goto('./?mision=1');
  await expect(page.locator('body.ready')).toBeAttached({ timeout: 15_000 });
  expect(chunks).toHaveLength(0); // aún no descargada
  await page.click('#missions button[data-id="nucleo"]');
  await page.waitForFunction(() => window.salinar.missionId === 'nucleo');
  expect(chunks.length).toBe(1);
  await page.click('#btn-play');
  await page.waitForFunction(() => window.salinar?.started);
  await page.evaluate(() => {
    const g = window.salinar;
    g.state = 'playing';
    document.getElementById('overlay').classList.add('hidden');
    g.hud.show(true);
  });
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.salinar.mission.phase)).toBe('seals');
  // rendimiento mínimo (en CI hay render por software: umbral bajo)
  const fps = await page.evaluate(
    () =>
      new Promise(r => {
        let n = 0;
        const t0 = performance.now();
        const f = () => {
          n++;
          if (performance.now() - t0 < 1000) requestAnimationFrame(f);
          else r(n);
        };
        requestAnimationFrame(f);
      }),
  );
  console.log(`FPS (misión final, calidad baja): ${fps}`);
  expect(fps).toBeGreaterThan(process.env.CI ? 5 : 30);
  expect(errors).toEqual([]);
});

test('en inglés no quedan textos del menú en español', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('salinar.settings', JSON.stringify({ lang: 'en' })));
  await page.goto('./');
  await expect(page.locator('body.ready')).toBeAttached({ timeout: 15_000 });
  await expect(page.locator('#btn-play')).toHaveText('Play');
  await expect(page.locator('#missions button.mission').first()).toContainText('Operation Brine');
});
