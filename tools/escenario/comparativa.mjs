// Monta capturas en una hoja: node tools/escenario/comparativa.mjs <salida> <ancho de celda> <etiquetas> <niveles>
//   p. ej. docs/escenario/comparativa.png 480 antes,despues salina,refineria,cavernas,nucleo,arena
import process from 'node:process';
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const [out, cell = '480', tags = 'antes,despues', levels = 'salina,refineria,cavernas,nucleo,arena'] = process.argv.slice(2);
const NAMES = { salina: 'La Salina', refineria: 'La Refinería', cavernas: 'Cavernas de Salmuera', nucleo: 'El Núcleo', arena: 'Arena del Cristal' };
const T = { antes: process.env.ANTES ?? 'Antes (v1.6)', despues: process.env.DESPUES ?? 'Después (v1.7)' };
const src = (t, l, n) => `data:image/jpeg;base64,${readFileSync(`${process.env.CAPTURAS ?? 'docs/escenario'}/${t}-${l}-${n}.jpg`).toString('base64')}`;
const list = tags.split(',');
const html = `<style>body{margin:0;background:#120c17;color:#f6ece6;font:600 15px system-ui;width:max-content}
  .r{display:grid;grid-template-columns:repeat(4,${cell}px);gap:4px;padding:2px 12px}img{width:100%;display:block}h2{margin:14px 12px 4px;color:#f2a47a;font-size:20px}
  p{margin:6px 12px 2px;opacity:.75;font-size:13px}</style>${levels
    .split(',')
    .map(
      l =>
        `<h2>${NAMES[l]}</h2>` +
        list.map(t => `<p>${T[t] ?? t}</p><div class="r">${[1, 2, 3, 4].map(n => `<img src="${src(t, l, n)}">`).join('')}</div>`).join(''),
    )
    .join('')}`;
const b = await chromium.launch({ channel: 'chrome', headless: true });
const p = await b.newPage({ viewport: { width: Number(cell) * 4 + 36, height: 600 } });
await p.setContent(html);
await p.screenshot({ path: out, fullPage: true });
await b.close();
