// Recorre los cinco niveles varias veces y comprueba que la memoria vuelve a su sitio.
//   node tools/fugas.mjs [carpeta dist] [--vueltas=4] [--calidad=alta]
import process from 'node:process';
import { NIVELES, abrirChrome, abrirJuego, contarGPU, irANivel, opcion, servir } from './navegador.mjs';

const [dist = 'dist', ...flags] = process.argv.slice(2);
const PORT = 4299;
const server = servir(dist, PORT);
const browser = await abrirChrome(['--js-flags=--expose-gc', '--enable-precise-memory-info']);
const rows = [];
try {
  const { page } = await abrirJuego(browser, PORT, opcion(flags, 'calidad', 'alta'), { antes: contarGPU });
  for (let v = 0; v <= +opcion(flags, 'vueltas', 4); v++) {
    for (const id of [...NIVELES.slice(1), 'salina']) {
      await irANivel(page, id);
      // una partida corta: crea y quita enemigos, jefe y objetos
      await page.evaluate(async () => {
        const g = window.salinar;
        g.state = 'playing';
        g.stats ??= { score: 0, kills: 0, shots: 0, hits: 0, time: 0, damageTaken: 0, shards: 0 };
        g.diff ??= { hp: 1, dmg: 1 };
        g.player.reset();
        g.mission.reset();
        g.player.health = 1e6;
        const V = g.player.pos.constructor;
        for (const [i, k] of ['esquirla', 'prisma', 'monolito', 'espejismo'].entries())
          g.spawnEnemy(k, new V(g.player.pos.x - 6 + i * 4, 0, g.player.pos.z - 12));
        await new Promise(r => setTimeout(r, 350));
        for (const e of g.enemies) e.alive && e.damage(1e6, e.pos, new V(0, 0, 1), true);
        await new Promise(r => setTimeout(r, 700));
        g.state = 'menu';
        await new Promise(r => setTimeout(r, 60));
      });
    }
    rows.push(
      await page.evaluate(async () => {
        for (let i = 0; i < 3; i++) (window.gc(), await new Promise(r => setTimeout(r, 30)));
        let nodes = 0;
        window.salinar.scene.traverse(() => nodes++);
        const { geometries, textures, programs } = window.__perf();
        const mb = n => +(n / 1048576).toFixed(1);
        return {
          geometries,
          textures,
          programs,
          nodes,
          ...Object.fromEntries(Object.entries(window.__gpu).map(([k, n]) => [k + 'MB', mb(n)])),
          heapMB: mb(performance.memory.usedJSHeapSize),
        };
      }),
    );
    console.log(`vuelta ${v}:`, JSON.stringify(rows.at(-1)));
  }
} finally {
  await browser.close();
  server.close();
}
const [a, b] = [rows[1] ?? rows[0], rows.at(-1)];
const leaks = ['geometries', 'textures', 'programs', 'nodes'].filter(k => b[k] > a[k]);
console.log(leaks.length ? `FUGA en: ${leaks.join(', ')}` : 'sin fugas');
process.exit(leaks.length ? 1 : 0);
