// Capturas fijas y rendimiento de cada nivel (4 puntos de vista por nivel).
//   node tools/escenario/capturar.mjs <etiqueta> <carpeta dist> [--solo=salina,arena] [--sin-perf] [--calidad=baja] [--cajas=archivo.json]
// Escribe docs/escenario/<etiqueta>-<nivel>-<n>.jpg e imprime draw calls, triángulos y FPS.
import process from 'node:process';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const [tag = 'prueba', dist = 'dist', ...flags] = process.argv.slice(2);
const opt = k => flags.find(f => f.startsWith(`--${k}=`))?.split('=')[1];
const PORT = 4297;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const out = resolve(opt('salida') ?? 'docs/escenario');

// [x, y, z, giro (0 = mira al norte, -z), inclinación]
export const VISTAS = {
  salina: [
    [0, 1.7, 42, 0, 0.02],
    [-42, 1.7, 30, -0.95, 0],
    [3.5, 4.7, 3.5, -2.2, -0.12],
    [38, 1.7, -34, 1.9, 0.03],
  ],
  refineria: [
    [0, 1.7, 44, 0, 0.06],
    [-42, 1.7, -14, -2.2, 0.06],
    [3, 6.2, -3, -0.7, -0.1],
    [24, 1.7, 10, 0.9, 0.08],
  ],
  cavernas: [
    [0, 3.7, 39, 0, 0.02],
    [-30, 4.7, 10, -0.9, 0.02],
    [34, 11.7, -28, 2.2, -0.15],
    [10, 1.7, -14, 1.1, 0.12],
  ],
  nucleo: [
    [0, 1.7, 28, 0, 0.12],
    [-24, 1.7, -6, -1.4, 0.08],
    [10, 1.7, 8, 2.4, 0.2],
    [0, 14.5, -28, 3.14, -0.35],
  ],
  arena: [
    [0, 1.7, 38, 0, 0.02],
    [-28, 1.7, 20, -0.9, 0],
    [3, 4.2, -3, -0.75, -0.08],
    [40, 1.7, -20, 1.9, 0.02],
  ],
};

// triángulos por fotograma del escenario, con sombras
const LIMITE = { alta: 120000, media: 110000, baja: 60000 };

const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/Juego3DIA\//, '') || 'index.html';
  const f = join(resolve(dist), path);
  if (!f.startsWith(resolve(dist)) || !existsSync(f) || statSync(f).isDirectory()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': MIME[extname(f)] ?? 'application/octet-stream' }).end(readFileSync(f));
}).listen(PORT);

const args = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];
if (!flags.includes('--vsync')) args.push('--disable-gpu-vsync', '--disable-frame-rate-limit');
const browser = await chromium.launch({ channel: 'chrome', headless: true, args });
const boxes = {};
let failed = false;
try {
  for (const quality of opt('calidad')?.split(',') ?? ['alta', 'baja']) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    page.on('pageerror', e => ((failed = true), console.log('ERROR', e.message)));
    page.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && console.log('consola:', m.text().slice(0, 600)));
    await page.addInitScript(q => {
      localStorage.setItem('salinar.settings', JSON.stringify({ lang: 'es', quality: q, coachDone: true }));
      const p = {};
      for (const id of ['salina', 'refineria', 'cavernas', 'nucleo']) p[id] = { won: true, storySeen: true };
      localStorage.setItem('salinar.progress', JSON.stringify(p));
    }, quality);
    await page.goto(`http://localhost:${PORT}/Juego3DIA/?mision=1`);
    await page.waitForSelector('body.ready', { state: 'attached' });
    for (const id of opt('solo')?.split(',') ?? Object.keys(VISTAS)) {
      await page.evaluate(id => {
        window.salinar.state = 'menu';
        document.querySelector(`#missions button[data-id="${id}"]`).click();
      }, id);
      await page.waitForFunction(id => window.salinar.missionId === id, id);
      await page.evaluate(() => {
        window.salinar.state = 'paused';
        for (const e of ['overlay', 'loading', 'click-start', 'boot']) document.getElementById(e)?.classList.add('hidden');
      });
      boxes[id] = await page.evaluate(() =>
        window.salinar.level.boxes.map(b => [...b.min.toArray(), ...b.max.toArray(), b.nav === false ? 0 : 1].map(n => Math.round(n * 1e3) / 1e3)),
      );
      if (flags.includes('--desglose'))
        console.log(
          await page.evaluate(() =>
            window.salinar.level.objects
              .flatMap(o => (o.isGroup ? o.children : [o]))
              .map(m => `${((m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3) | 0}${m.isInstancedMesh ? '×' + m.count : ''}`)
              .join('  '),
          ),
        );
      const rows = [];
      for (const [i, v] of VISTAS[id].entries()) {
        await page.evaluate(([x, y, z, yaw, pitch]) => {
          const g = window.salinar;
          g.player.pos.set(x, y - 1.7, z);
          g.camera.position.set(x, y, z);
          g.camera.rotation.set(pitch, yaw, 0, 'YXZ');
          g.camera.fov = 75;
          g.camera.updateProjectionMatrix();
          g.weapon.view.visible = false;
        }, v);
        await page.waitForTimeout(500);
        if (quality === 'alta' || flags.includes('--fotos'))
          await page.screenshot({ path: `${out}/${tag}-${id}-${i + 1}${quality === 'alta' ? '' : '-' + quality}.jpg`, quality: 86, type: 'jpeg' });
        if (flags.includes('--sin-perf')) continue;
        rows.push(
          await page.evaluate(
            () =>
              new Promise(r => {
                let n = 0;
                const t0 = performance.now();
                const f = () => {
                  n++;
                  const d = performance.now() - t0;
                  if (d < 1500) requestAnimationFrame(f);
                  else r({ fps: Math.round((n * 1000) / d), ...window.__perf() });
                };
                requestAnimationFrame(f);
              }),
          ),
        );
      }
      if (rows.length) {
        const max = k => Math.max(...rows.map(r => r[k]));
        const excede = max('triangles') > LIMITE[quality];
        if (excede) failed = true;
        console.log(
          `${quality.padEnd(5)} ${id.padEnd(10)} calls ${max('calls')}  tri ${max('triangles')}  fps mín ${Math.min(...rows.map(r => r.fps))}  (${rows.map(r => r.fps).join(' ')})${excede ? '  EXCEDE EL PRESUPUESTO' : ''}`,
        );
      }
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  server.close();
}
if (opt('cajas')) writeFileSync(opt('cajas'), JSON.stringify(boxes));
process.exit(failed ? 1 : 0);
