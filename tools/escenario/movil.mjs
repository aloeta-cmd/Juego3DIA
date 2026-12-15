// Coste por fotograma en partida, con la CPU frenada como sustituto aproximado de un móvil.
//   node tools/escenario/movil.mjs <carpeta dist> [--cpu=4] [--solo=salina,arena] [--calidad=baja]
// Los FPS de un Chrome sin límite no sirven (los acota el navegador): se mide cuánto
// trabaja el hilo principal en cada fotograma y cuánto tarda en total esperando a la GPU.
// La GPU NO se frena: es la de este equipo. 16,7 ms por fotograma = 60 FPS.
import process from 'node:process';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const [dist = 'dist', ...flags] = process.argv.slice(2);
const opt = (k, d) => flags.find(f => f.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const PORT = 4298;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const START = { salina: [0, 0, 42], refineria: [0, 0, 44], cavernas: [0, 2, 39], nucleo: [0, 0, 28], arena: [0, 0, 38] };
const server = createServer((req, res) => {
  const f = join(resolve(dist), decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/Juego3DIA\//, '') || 'index.html');
  if (!f.startsWith(resolve(dist)) || !existsSync(f) || statSync(f).isDirectory()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': MIME[extname(f)] ?? 'application/octet-stream' }).end(readFileSync(f));
}).listen(PORT);
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  for (const quality of opt('calidad', 'alta,media,baja').split(','))
    for (const id of opt('solo', Object.keys(START).join()).split(',')) {
      // pantalla de móvil en horizontal
      const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
      const page = await ctx.newPage();
      page.on('pageerror', e => console.log('ERROR', e.message));
      await page.addInitScript(q => {
        localStorage.setItem('salinar.settings', JSON.stringify({ lang: 'es', quality: q, coachDone: true }));
        localStorage.setItem(
          'salinar.progress',
          JSON.stringify(Object.fromEntries(['salina', 'refineria', 'cavernas', 'nucleo'].map(k => [k, { won: true, storySeen: true }]))),
        );
        const raf = window.requestAnimationFrame.bind(window);
        window.__ms = null;
        window.requestAnimationFrame = cb =>
          raf(t => {
            const a = performance.now();
            cb(t);
            const b = performance.now();
            if (!window.__ms) return;
            const r = window.__gl;
            r.readPixels(0, 0, 1, 1, r.RGBA, r.UNSIGNED_BYTE, new Uint8Array(4)); // obliga a terminar la GPU
            window.__ms.push([b - a, performance.now() - a]);
          });
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...r) {
          const g = get.call(this, type, ...r);
          if (type === 'webgl2') window.__gl = g;
          return g;
        };
      }, quality);
      await page.goto(`http://localhost:${PORT}/Juego3DIA/?mision=1`);
      await page.waitForSelector('body.ready', { state: 'attached' });
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(opt('cpu', 4)) });
      const load = await page.evaluate(async id => {
        window.salinar.state = 'menu';
        const t = performance.now();
        if (window.salinar.missionId !== id) document.querySelector(`#missions button[data-id="${id}"]`).click();
        while (window.salinar.missionId !== id) await new Promise(r => setTimeout(r, 10));
        return Math.round(performance.now() - t);
      }, id);
      await page.evaluate(() => document.getElementById('btn-play').click());
      await page
        .waitForFunction(() => window.salinar.started && document.getElementById('loading').classList.contains('hidden'), null, { timeout: 30000 })
        .catch(() => {});
      await page.evaluate(([x, y, z]) => {
        const g = window.salinar,
          P = g.player;
        g.state = 'playing';
        for (const e of ['overlay', 'loading', 'click-start']) document.getElementById(e).classList.add('hidden');
        P.health = P.maxHealth = 1e6;
        g.mission.spawnT = 1e9;
        P.pos.set(x, y, z);
        P.yaw = 0;
        P.pitch = 0;
        const kinds = ['esquirla', 'prisma', 'monolito', 'espejismo'];
        for (let i = 0; i < 10; i++) g.spawnEnemy(kinds[i % 4], new P.pos.constructor(x - 8 + (i % 5) * 4, 0, z - 14 - Math.floor(i / 5) * 5), {});
      }, START[id]);
      await page.waitForTimeout(1500);
      const r = await page.evaluate(
        () =>
          new Promise(res => {
            window.__ms = [];
            const t0 = performance.now();
            let turn = 0;
            const it = setInterval(() => {
              window.salinar.player.yaw = Math.sin(++turn * 0.05) * 0.9; // barrido de cámara
              if (performance.now() - t0 < 4000) return;
              clearInterval(it);
              const s = k => window.__ms.map(m => m[k]).sort((a, b) => a - b);
              const at = (l, q) => +l[Math.floor(l.length * q)].toFixed(1);
              const c = s(0),
                g = s(1);
              res({ n: c.length, cpu: at(c, 0.5), cpu95: at(c, 0.95), all: at(g, 0.5), all95: at(g, 0.95), ...window.__perf() });
            }, 16);
          }),
      );
      console.log(
        `${quality.padEnd(5)} ${id.padEnd(10)} CPU ${r.cpu} ms (p95 ${r.cpu95})  CPU+GPU ${r.all} ms (p95 ${r.all95})  ${(r.n / 4).toFixed(0)} FPS  calls ${r.calls}  tri ${r.triangles}  construir ${load} ms`,
      );
      await ctx.close();
    }
} finally {
  await browser.close();
  server.close();
}
