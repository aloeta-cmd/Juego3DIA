// Mide una compilación (gzip) a partir del manifiesto de Vite y la compara con el presupuesto.
// Lo usan `npm run budget` y la prueba de tests/e2e/presupuesto.spec.js.
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const KB = 1024;
export const PRESUPUESTO = {
  inicial: 200 * KB, // lo que se descarga para ver el menú: arranque + juego + three.js
  total: 280 * KB, // todo el JS (misiones, postprocesado, inglés y editor incluidos)
  css: 10 * KB,
  nivel: 32 * KB, // lo que añade entrar en un nivel (su código y las piezas que comparte con otros)
  // cada fragmento por separado; el que no esté en la lista usa `otro`
  fragmentos: { three: 135 * KB, main: 58 * KB, builder: 15 * KB, 'i18n-en': 14 * KB, editor: 13 * KB, otro: 10 * KB },
};
export const NIVELES = ['salina', 'refineria', 'cavernas', 'nucleo', 'oleadas', 'arena'];

export function medirBundle(dist = 'dist') {
  const manifest = JSON.parse(readFileSync(join(dist, '.vite/manifest.json'), 'utf8'));
  const cache = new Map();
  const gz = f => {
    if (!cache.has(f)) cache.set(f, gzipSync(readFileSync(join(dist, f))).length);
    return cache.get(f);
  };
  const sum = files => [...files].reduce((s, f) => s + gz(f), 0);
  /** Archivos .js que arrastra un módulo por importaciones estáticas. */
  const closure = (key, out = new Set()) => {
    const c = manifest[key];
    if (!c || out.has(c.file)) return out;
    if (c.file.endsWith('.js')) out.add(c.file);
    for (const k of c.imports ?? []) closure(k, out);
    return out;
  };
  if (!manifest['src/main.js']) throw new Error('el manifiesto no contiene src/main.js');
  const inicial = closure('src/main.js', closure(Object.keys(manifest).find(k => manifest[k].isEntry)));
  const niveles = {};
  for (const id of NIVELES) {
    const keys =
      id === 'arena' ? ['src/content/levels/arena.json', 'src/engine/levelFromData.js', 'src/missions/oleadas/mission.js'] : [`src/missions/${id}/index.js`];
    const files = new Set(keys.flatMap(k => [...closure(k)]));
    if (!manifest[keys[0]] || inicial.has(manifest[keys[0]].file)) throw new Error(`el nivel ${id} no se carga por separado`);
    for (const f of inicial) files.delete(f);
    niveles[id] = sum(files);
  }
  const assets = readdirSync(join(dist, 'assets')).map(f => `assets/${f}`);
  const js = assets.filter(f => f.endsWith('.js'));
  const fragmentos = js.map(f => ({ nombre: f.replace(/^assets\/(.+)-[\w-]{8}\.js$/, '$1'), bytes: gz(f) }));
  return {
    inicial: sum(inicial),
    archivosIniciales: [...inicial],
    total: sum(js),
    css: sum(assets.filter(f => f.endsWith('.css') && !f.includes('/editor'))),
    niveles,
    fragmentos: fragmentos.sort((a, b) => b.bytes - a.bytes),
  };
}

/** Lista de comprobaciones [nombre, medida, máximo]. */
export function comprobaciones(m, P = PRESUPUESTO) {
  return [
    ['JS inicial', m.inicial, P.inicial],
    ['JS total', m.total, P.total],
    ['CSS', m.css, P.css],
    ...Object.entries(m.niveles).map(([id, n]) => [`entrar en ${id}`, n, P.nivel]),
    ...m.fragmentos.map(({ nombre, bytes }) => [`fragmento ${nombre}`, bytes, P.fragmentos[nombre] ?? P.fragmentos.otro]),
  ];
}
