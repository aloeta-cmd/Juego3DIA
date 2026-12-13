// Presupuesto de tamaño del bundle (gzip). Se ejecuta tras `npm run build`.
// El JS inicial se calcula con el manifiesto de Vite: el arranque (boot.js) más
// el juego (main.js) y todo lo que importan de forma estática.
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const BUDGET = {
  initialJs: 215 * 1024, // arranque + juego + three.js
  totalJs: 280 * 1024, // todo el JS (misiones, postprocesado y editor incluidos)
  missionChunk: 12 * 1024, // cada misión cargada bajo demanda
  editor: 20 * 1024, // solo se descarga con ?editor
  css: 10 * 1024,
};
const gz = f => gzipSync(readFileSync(join('dist', f))).length;
const manifest = JSON.parse(readFileSync('dist/.vite/manifest.json', 'utf8'));
const entry = Object.values(manifest).find(c => c.isEntry);
const main = manifest['src/main.js'];
const initial = new Set();
const walk = key => {
  const c = manifest[key];
  if (!c || initial.has(c.file)) return;
  initial.add(c.file);
  (c.imports || []).forEach(walk);
};
walk(Object.keys(manifest).find(k => manifest[k] === entry));
walk('src/main.js');
const assets = readdirSync('dist/assets');
const js = assets.filter(f => f.endsWith('.js')).map(f => 'assets/' + f);
const css = assets.filter(f => f.endsWith('.css') && !f.startsWith('editor')).map(f => 'assets/' + f);
const sum = list => list.reduce((s, f) => s + gz(f), 0);
const missionFiles = js.filter(f => /assets\/(salina|refineria|cavernas|nucleo|oleadas|arena)-/.test(f));
const kb = n => (n / 1024).toFixed(1) + ' KB';
const checks = [
  ['JS inicial', sum([...initial].filter(f => f.endsWith('.js'))), BUDGET.initialJs],
  ['JS total', sum(js), BUDGET.totalJs],
  ['CSS', sum(css), BUDGET.css],
  ['editor de niveles', sum(js.filter(f => /editor-/.test(f))), BUDGET.editor],
  ...missionFiles.map(f => [`misión ${f.split('/')[1].split('-')[0]}`, gz(f), BUDGET.missionChunk]),
];
let fail = !main;
for (const [name, size, max] of checks) {
  const ok = size <= max;
  fail ||= !ok;
  console.log(`${ok ? '✓' : '✗'} ${name.padEnd(20)} ${kb(size).padStart(10)} / ${kb(max)}`);
}
console.log(`  (inicial: ${[...initial].map(f => f.split('/')[1]).join(', ')})`);
if (missionFiles.length < 5) {
  console.log('✗ faltan fragmentos de misión: la carga diferida no está activa');
  fail = true;
}
process.exit(fail ? 1 : 0);
