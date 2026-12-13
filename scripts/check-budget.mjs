// Presupuesto de tamaño del bundle (gzip). Se ejecuta tras `npm run build`.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const BUDGET = {
  entryJs: 215 * 1024, // JS inicial (three.js incluido)
  totalJs: 270 * 1024, // todo el JS, con misiones y postprocesado
  missionChunk: 12 * 1024, // cada misión cargada bajo demanda
  css: 10 * 1024,
};
const dir = 'dist/assets';
const files = readdirSync(dir).map(f => ({ f, gz: gzipSync(readFileSync(join(dir, f))).length, raw: statSync(join(dir, f)).size }));
const js = files.filter(x => x.f.endsWith('.js'));
const entry = js.filter(x => /^index-/.test(x.f));
const missions = js.filter(x => /^(salina|refineria|cavernas|nucleo|oleadas)-/.test(x.f));
const css = files.filter(x => x.f.endsWith('.css'));
const kb = n => (n / 1024).toFixed(1) + ' KB';
const sum = a => a.reduce((s, x) => s + x.gz, 0);
const checks = [
  ['JS inicial', sum(entry), BUDGET.entryJs],
  ['JS total', sum(js), BUDGET.totalJs],
  ['CSS', sum(css), BUDGET.css],
  ...missions.map(m => [`misión ${m.f.split('-')[0]}`, m.gz, BUDGET.missionChunk]),
];
let fail = false;
for (const [name, size, max] of checks) {
  const ok = size <= max;
  fail ||= !ok;
  console.log(`${ok ? '✓' : '✗'} ${name.padEnd(20)} ${kb(size).padStart(10)} / ${kb(max)}`);
}
if (missions.length < 4) {
  console.log('✗ faltan fragmentos de misión: la carga diferida no está activa');
  fail = true;
}
process.exit(fail ? 1 : 0);
