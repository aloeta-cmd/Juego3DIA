// Comprueba que dos compilaciones pintan lo mismo, píxel a píxel, con reloj y azar fijos.
//   node tools/iguales.mjs <dist antes> <dist después> [--solo=salina] [--calidad=alta,baja] [--salida=carpeta]
// Por nivel compara las 4 vistas fijas, una partida de 2,5 s con los cuatro enemigos y otra de 9 s con el jefe.
import process from 'node:process';
import { writeFileSync } from 'node:fs';
import { NIVELES, abrirChrome, abrirJuego, irANivel, ocultarMenus, opcion, servir } from './navegador.mjs';
import { VISTAS } from './escenario/vistas.mjs';

const [a, b, ...flags] = process.argv.slice(2);
const PORTS = [4301, 4302];
// Dibujar algo con instancias (o dejar de hacerlo) mueve el redondeo de la GPU en unos pocos píxeles de borde.
const TOLERANCIA = 20; // de 921 600; no cuentan los que cambian 1 nivel de 255
// three.js gasta Math.random() en el identificador de cada objeto que crea: se le da otro dado para que
// crear menos objetos no cambie las tiradas de la partida
const otroDado = js => js.replaceAll('Math.random()*0xffffffff', '__uuid()*0xffffffff');
const servers = [servir(a, PORTS[0], otroDado), servir(b, PORTS[1], otroDado)];
const browser = await abrirChrome();

/** Reloj manual y azar con semilla: los fotogramas solo avanzan con __step. */
function determinista() {
  let now = 1000,
    s = 1,
    manual = false,
    queue = [];
  window.__seed = n => (s = n);
  window.__uuid = Math.random.bind(Math);
  Math.random = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  performance.now = () => now;
  const raf = window.requestAnimationFrame.bind(window);
  const flush = () => {
    const q = queue;
    queue = [];
    for (const f of q) f(now);
  };
  window.requestAnimationFrame = f => queue.push(f);
  window.cancelAnimationFrame = () => {};
  const loop = () => (manual || flush(), raf(loop));
  raf(loop);
  window.__manual = on => (manual = on);
  window.__step = n => {
    for (let i = 0; i < n; i++) ((now += 1000 / 60), flush());
  };
}

const foto = page => page.screenshot({ type: 'png' });
let bad = 0;
try {
  const diff = await (await browser.newContext()).newPage();
  const compare = (x, y) =>
    diff.evaluate(
      async ([x, y]) => {
        const px = async s => {
          const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob());
          const c = new OffscreenCanvas(i.width, i.height).getContext('2d');
          c.drawImage(i, 0, 0);
          return c.getImageData(0, 0, i.width, i.height).data;
        };
        const [p, q] = [await px(x), await px(y)];
        let n = 0,
          big = 0,
          max = 0;
        for (let i = 0; i < p.length; i += 4) {
          const d = Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2]));
          if (d) n++;
          if (d > 1) big++;
          max = Math.max(max, d);
        }
        return { n, big, max };
      },
      [x.toString('base64'), y.toString('base64')],
    );
  for (const calidad of opcion(flags, 'calidad', 'alta,baja').split(','))
    for (const id of opcion(flags, 'solo', NIVELES.join()).split(',')) {
      const shots = [];
      for (const port of PORTS) {
        const { ctx, page } = await abrirJuego(browser, port, calidad, { antes: determinista });
        await page.evaluate(() => window.__seed(7));
        await irANivel(page, id);
        await page.evaluate(() => (window.salinar.state = 'paused'));
        await ocultarMenus(page);
        await page.waitForTimeout(700); // postprocesado y sombreadores
        // el polvo en suspensión depende de cuántos fotogramas hubo al cargar
        await page.evaluate(() => window.salinar.scene.traverse(o => o.isPoints && !o.userData.tag && (o.visible = false)));
        const list = [];
        for (const v of VISTAS[id]) {
          await page.evaluate(([x, y, z, yaw, pitch]) => {
            const g = window.salinar;
            g.player.pos.set(x, y - 1.7, z);
            g.camera.position.set(x, y, z);
            g.camera.rotation.set(pitch, yaw, 0, 'YXZ');
            g.camera.fov = 75;
            g.camera.updateProjectionMatrix();
            g.weapon.view.visible = false;
          }, v);
          await page.waitForTimeout(150);
          list.push(await foto(page));
        }
        // partida: mismos pasos de reloj y mismas tiradas de dado
        await page.evaluate(() => {
          const g = window.salinar,
            V = g.player.pos.constructor;
          window.__manual(true);
          window.__seed(11);
          g.stats = { score: 0, kills: 0, shots: 0, hits: 0, time: 0, damageTaken: 0, shards: 0 };
          g.diff = { hp: 1, dmg: 1 };
          g.player.reset();
          g.weapon.reset({}, 1);
          g.weapon.view.visible = true;
          g.mission.reset();
          g.state = 'playing';
          const P = g.player.pos;
          for (const [i, k] of ['esquirla', 'prisma', 'monolito', 'espejismo'].entries())
            g.spawnEnemy(k, new V(P.x - 4.5 + i * 3, P.y, P.z - 9), { hunt: true });
          window.__step(90);
          g.input.mouseFire = true;
          window.__step(60);
          g.input.mouseFire = false;
        });
        list.push(await foto(page));
        // jefe: colmenas o sellos rotos, escudos caídos y varios ataques
        await page.evaluate(id => {
          const g = window.salinar,
            m = g.mission;
          window.__seed(23);
          for (const e of g.enemies) if (e.alive) e.damage(1e9, e.pos.clone(), e.vel.clone().set(0, 1, 0), true);
          g.player.health = g.player.maxHealth = 1e6;
          if (id === 'salina') Object.assign(m, { phase: 'defend', defend: 99 });
          if (id === 'refineria') {
            for (const c of m.cellObjs) m.takeCell(c);
            window.__step(20);
            for (const h of m.hives) h.damage(1e9);
            Object.assign(m, { phase: 'survive', survive: 99 });
          }
          if (id === 'cavernas') Object.assign(m, { phase: 'drain', drainT: 5 });
          if (id === 'nucleo') for (const s of m.seals) s.damage(1e9);
          if (id === 'arena') ((m.wave = 9), m.startWave());
          window.__step(200);
          for (const p of m.boss.shields) p.damage(1e9);
          window.__step(340);
          const at = m.boss.core.mesh.getWorldPosition(g.player.pos.clone());
          g.player.yaw = Math.atan2(g.player.pos.x - at.x, g.player.pos.z - at.z);
          window.__step(2);
        }, id);
        list.push(await foto(page));
        shots.push(list);
        await ctx.close();
      }
      const out = [];
      for (let i = 0; i < shots[0].length; i++) {
        const r = await compare(shots[0][i], shots[1][i]);
        if (r.big > TOLERANCIA) bad++;
        out.push(r.n ? `${r.n} px (máx ${r.max})` : 'igual');
        if (opcion(flags, 'salida')) shots.forEach((s, k) => writeFileSync(`${opcion(flags, 'salida')}/${calidad}-${id}-${i + 1}-${'ab'[k]}.png`, s[i]));
      }
      console.log(`${calidad.padEnd(5)} ${id.padEnd(10)} vistas: ${out.slice(0, 4).join(', ')} · partida: ${out[4]} · jefe: ${out[5]}`);
    }
} finally {
  await browser.close();
  servers.forEach(s => s.close());
}
console.log(bad ? `${bad} imágenes distintas` : `ninguna imagen difiere en más de ${TOLERANCIA} píxeles`);
process.exit(bad ? 1 : 0);
