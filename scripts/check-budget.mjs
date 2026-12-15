// Presupuesto de tamaño del bundle (gzip). Se ejecuta tras `npm run build`.
//   node scripts/check-budget.mjs [carpeta dist]
import { comprobaciones, medirBundle } from './bundle.mjs';

const kb = n => (n / 1024).toFixed(1) + ' KB';
const m = medirBundle(process.argv[2]);
let fail = false;
for (const [name, size, max] of comprobaciones(m)) {
  const ok = size <= max;
  fail ||= !ok;
  console.log(`${ok ? '✓' : '✗'} ${name.padEnd(32)} ${kb(size).padStart(10)} / ${kb(max)}`);
}
console.log(`  (inicial: ${m.archivosIniciales.map(f => f.split('/')[1]).join(', ')})`);
process.exit(fail ? 1 : 0);
