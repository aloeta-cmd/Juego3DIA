// Piezas comunes de las herramientas de medida: servidor estático, Chrome y arranque del juego.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
export const NIVELES = ['salina', 'refineria', 'cavernas', 'nucleo', 'arena'];

/** Lee `--clave=valor` de la línea de órdenes. */
export const opcion = (flags, k, d) => flags.find(f => f.startsWith(`--${k}=`))?.split('=')[1] ?? d;

/** Sirve una compilación bajo /Juego3DIA/ en un puerto propio; `cambiar(js)` puede retocar los .js al vuelo. */
export function servir(dist, port, cambiar = null) {
  const root = resolve(dist);
  return createServer((req, res) => {
    const f = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/Juego3DIA\//, '') || 'index.html');
    if (!f.startsWith(root) || !existsSync(f) || statSync(f).isDirectory()) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': MIME[extname(f)] ?? 'application/octet-stream' });
    res.end(cambiar && extname(f) === '.js' ? cambiar(readFileSync(f, 'utf8')) : readFileSync(f));
  }).listen(port);
}

export const abrirChrome = (args = []) =>
  chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', ...args] });

/** Página con la campaña desbloqueada y la calidad fijada; `antes` corre antes que el juego. */
export async function abrirJuego(browser, port, calidad, { pantalla = { viewport: { width: 1280, height: 720 } }, antes = null, alFallar = () => {} } = {}) {
  const ctx = await browser.newContext({ ...pantalla, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', e => (alFallar(e), console.log('ERROR', e.message)));
  page.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && console.log('consola:', m.text().slice(0, 600)));
  await page.addInitScript(q => {
    localStorage.setItem('salinar.settings', JSON.stringify({ lang: 'es', quality: q, coachDone: true }));
    const visto = ['salina', 'refineria', 'cavernas', 'nucleo'].map(k => [k, { won: true, storySeen: true }]);
    localStorage.setItem('salinar.progress', JSON.stringify(Object.fromEntries(visto)));
  }, calidad);
  if (antes) await page.addInitScript(antes);
  await page.goto(`http://localhost:${port}/Juego3DIA/?mision=1`);
  await page.waitForSelector('body.ready', { state: 'attached' });
  return { ctx, page };
}

/** Carga un nivel desde el menú (vista previa) y espera a que esté montado. */
export async function irANivel(page, id) {
  await page.evaluate(id => {
    window.salinar.state = 'menu';
    if (window.salinar.missionId !== id) document.querySelector(`#missions button[data-id="${id}"]`).click();
  }, id);
  await page.waitForFunction(id => window.salinar.missionId === id, id);
}

/** Esconde los menús para ver solo la escena. */
export const ocultarMenus = page =>
  page.evaluate(() => {
    for (const e of ['overlay', 'loading', 'click-start', 'boot']) document.getElementById(e)?.classList.add('hidden');
  });

/** Script de página: lleva la cuenta de los bytes vivos en la GPU (búferes, texturas y render buffers). */
export function contarGPU() {
  const live = { buffers: 0, textures: 0, renderbuffers: 0 };
  window.__gpu = live;
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...r) {
    const gl = get.call(this, type, ...r);
    if (type !== 'webgl2' || !gl || gl.__contado) return gl;
    gl.__contado = true;
    window.__gl = gl;
    const size = new Map(); // objeto → bytes
    const set = (kind, o, n) => {
      if (!o) return;
      live[kind] += n - (size.get(o) ?? 0);
      size.set(o, n);
    };
    const drop = (kind, o) => {
      live[kind] -= size.get(o) ?? 0;
      size.delete(o);
    };
    const bpp = f =>
      ({ [gl.RGBA16F]: 8, [gl.RGBA32F]: 16, [gl.RG16F]: 4, [gl.R8]: 1, [gl.RG8]: 2, [gl.DEPTH_COMPONENT16]: 2, [gl.R32F]: 4, [gl.R16F]: 2 })[f] ?? 4;
    const wrap = (name, fn) => {
      const orig = gl[name];
      gl[name] = function (...a) {
        fn(...a);
        return orig.apply(gl, a);
      };
    };
    const BIND = {
      [gl.ARRAY_BUFFER]: gl.ARRAY_BUFFER_BINDING,
      [gl.ELEMENT_ARRAY_BUFFER]: gl.ELEMENT_ARRAY_BUFFER_BINDING,
      [gl.UNIFORM_BUFFER]: gl.UNIFORM_BUFFER_BINDING,
    };
    const tex = t =>
      gl.getParameter(
        t === gl.TEXTURE_2D
          ? gl.TEXTURE_BINDING_2D
          : t === gl.TEXTURE_3D
            ? gl.TEXTURE_BINDING_3D
            : t === gl.TEXTURE_2D_ARRAY
              ? gl.TEXTURE_BINDING_2D_ARRAY
              : gl.TEXTURE_BINDING_CUBE_MAP,
      );
    wrap('bufferData', (t, d) => BIND[t] && set('buffers', gl.getParameter(BIND[t]), typeof d === 'number' ? d : (d?.byteLength ?? 0)));
    wrap('deleteBuffer', b => drop('buffers', b));
    wrap('texStorage2D', (t, levels, f, w, h) => set('textures', tex(t), w * h * bpp(f) * (levels > 1 ? 4 / 3 : 1) * (t === gl.TEXTURE_CUBE_MAP ? 6 : 1)));
    wrap('texImage2D', (t, level, f, w, h) => typeof h === 'number' && level === 0 && w * h > 1 && set('textures', tex(t), w * h * bpp(f)));
    wrap('deleteTexture', x => drop('textures', x));
    const rb = (n, f, w, h) => set('renderbuffers', gl.getParameter(gl.RENDERBUFFER_BINDING), w * h * bpp(f) * Math.max(1, n));
    wrap('renderbufferStorageMultisample', (t, n, f, w, h) => rb(n, f, w, h));
    wrap('renderbufferStorage', (t, f, w, h) => rb(1, f, w, h));
    wrap('deleteRenderbuffer', b => drop('renderbuffers', b));
    return gl;
  };
}
