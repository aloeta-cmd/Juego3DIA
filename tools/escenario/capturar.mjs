// Capturas fijas y rendimiento de cada nivel (4 puntos de vista por nivel).
//   node tools/escenario/capturar.mjs <etiqueta> <carpeta dist> [--solo=salina,arena] [--sin-perf] [--calidad=baja] [--cajas=archivo.json]
// Escribe docs/escenario/<etiqueta>-<nivel>-<n>.jpg e imprime draw calls, triángulos y FPS.
import process from 'node:process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { abrirChrome, abrirJuego, irANivel, ocultarMenus, opcion, servir } from '../navegador.mjs';
import { VISTAS } from './vistas.mjs';

const [tag = 'prueba', dist = 'dist', ...flags] = process.argv.slice(2);
const opt = k => opcion(flags, k);
const PORT = 4297;
const out = resolve(opt('salida') ?? 'docs/escenario');

// triángulos por fotograma del escenario, con sombras
const LIMITE = { alta: 120000, media: 110000, baja: 60000 };

const server = servir(dist, PORT);
const browser = await abrirChrome(flags.includes('--vsync') ? [] : ['--disable-gpu-vsync', '--disable-frame-rate-limit']);
const boxes = {};
let failed = false;
try {
  for (const quality of opt('calidad')?.split(',') ?? ['alta', 'baja']) {
    const { ctx, page } = await abrirJuego(browser, PORT, quality, { alFallar: () => (failed = true) });
    for (const id of opt('solo')?.split(',') ?? Object.keys(VISTAS)) {
      await irANivel(page, id);
      await page.evaluate(() => (window.salinar.state = 'paused'));
      await ocultarMenus(page);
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
