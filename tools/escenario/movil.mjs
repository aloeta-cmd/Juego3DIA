// Coste por fotograma en partida, con la CPU frenada como sustituto aproximado de un móvil.
//   node tools/escenario/movil.mjs <carpeta dist> [--cpu=4] [--solo=salina,arena] [--calidad=baja]
// Los FPS de un Chrome sin límite no sirven (los acota el navegador): se mide cuánto
// trabaja el hilo principal en cada fotograma y cuánto tarda en total esperando a la GPU.
// La GPU NO se frena: es la de este equipo. 16,7 ms por fotograma = 60 FPS.
import process from 'node:process';
import { abrirChrome, abrirJuego, contarGPU, irANivel, ocultarMenus, opcion, servir } from '../navegador.mjs';

const [dist = 'dist', ...flags] = process.argv.slice(2);
const opt = (k, d) => opcion(flags, k, d);
const PORT = 4298;
const START = { salina: [0, 0, 42], refineria: [0, 0, 44], cavernas: [0, 2, 39], nucleo: [0, 0, 28], arena: [0, 0, 38] };
const server = servir(dist, PORT);
const browser = await abrirChrome();
const medir = () => {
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
};
try {
  for (const quality of opt('calidad', 'alta,media,baja').split(','))
    for (const id of opt('solo', Object.keys(START).join()).split(',')) {
      // pantalla de móvil en horizontal
      const { ctx, page } = await abrirJuego(browser, PORT, quality, {
        pantalla: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 },
        antes: `(${contarGPU})();(${medir})()`,
      });
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(opt('cpu', 4)) });
      const t0 = performance.now();
      await irANivel(page, id);
      const load = Math.round(performance.now() - t0);
      await page.evaluate(() => document.getElementById('btn-play').click());
      await page
        .waitForFunction(() => window.salinar.started && document.getElementById('loading').classList.contains('hidden'), null, { timeout: 30000 })
        .catch(() => {});
      await page.evaluate(([x, y, z]) => {
        const g = window.salinar,
          P = g.player;
        g.state = 'playing';
        P.health = P.maxHealth = 1e6;
        g.mission.spawnT = 1e9;
        P.pos.set(x, y, z);
        P.yaw = 0;
        P.pitch = 0;
        const kinds = ['esquirla', 'prisma', 'monolito', 'espejismo'];
        for (let i = 0; i < 10; i++) g.spawnEnemy(kinds[i % 4], new P.pos.constructor(x - 8 + (i % 5) * 4, 0, z - 14 - Math.floor(i / 5) * 5), {});
      }, START[id]);
      await ocultarMenus(page);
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
              res({
                n: c.length,
                cpu: at(c, 0.5),
                cpu95: at(c, 0.95),
                all: at(g, 0.5),
                all95: at(g, 0.95),
                gpu: Object.values(window.__gpu).reduce((a, b) => a + b, 0) / 1048576,
                ...window.__perf(),
              });
            }, 16);
          }),
      );
      console.log(
        `${quality.padEnd(5)} ${id.padEnd(10)} CPU ${r.cpu} ms (p95 ${r.cpu95})  CPU+GPU ${r.all} ms (p95 ${r.all95})  ${(r.n / 4).toFixed(0)} FPS  calls ${r.calls}  tri ${r.triangles}  GPU ${r.gpu.toFixed(0)} MB  construir ${load} ms`,
      );
      await ctx.close();
    }
} finally {
  await browser.close();
  server.close();
}
