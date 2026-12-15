// Qué módulos ocupan el bundle. Compila en memoria y lista cada fragmento con sus módulos.
//   node tools/analizar-bundle.mjs [--top=15] [--fragmento=main]
// «min» es el módulo minificado por separado: orienta, pero no suma exactamente el fragmento.
import process from 'node:process';
import { gzipSync } from 'node:zlib';
import { build, transformWithOxc } from 'vite';

const opt = k => process.argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1];
const top = +(opt('top') ?? 15);
const kb = n => (n / 1024).toFixed(1).padStart(7);
const res = await build({ logLevel: 'error', build: { write: false } });
const chunks = (Array.isArray(res) ? res[0] : res).output.filter(o => o.type === 'chunk');
chunks.sort((a, b) => b.code.length - a.code.length);
for (const c of chunks) {
  if (opt('fragmento') && c.name !== opt('fragmento')) continue;
  console.log(`\n${c.fileName}  ${kb(c.code.length)} KB · gzip ${kb(gzipSync(c.code).length)} KB`);
  const rows = [];
  for (const [id, m] of Object.entries(c.modules)) {
    if (!m.code) continue;
    const min = (await transformWithOxc(m.code, 'm.js', {}).catch(() => m)).code ?? m.code;
    rows.push([gzipSync(min).length, m.renderedLength, id.replace(/.*\/(node_modules|src)\//, '$1/')]);
  }
  for (const [g, r, id] of rows.sort((a, b) => b[1] - a[1]).slice(0, top)) console.log(`  ${kb(g)} gz ${kb(r)} KB  ${id}`);
}
