// Idioma: el juego está escrito en español; aquí se traduce al inglés en los
// puntos de salida (HUD, menús, avisos y DOM). Textos fijos por tabla y
// textos con números por patrones.
import { I18N_EN } from '../content/index.js';
let lang = 'es';
export const getLang = () => lang;
export function setLang(l) {
  lang = l === 'en' ? 'en' : 'es';
  document.documentElement.lang = lang;
}

export const EN_DICT = I18N_EN; // traducciones en src/content/i18n/en.json

// Textos con partes variables: [expresión, traducción con $1, $2...]
const PATTERNS = [
  [/^(\d+) \/ 3 activadas$/, '$1 / 3 activated'],
  [/^(\d+) \/ 3 activados$/, '$1 / 3 activated'],
  [/^(\d+) \/ 4 recuperadas$/, '$1 / 4 recovered'],
  [/^(\d+) \/ 3 destruidas$/, '$1 / 3 destroyed'],
  [/^(\d+) \/ 4 rotos$/, '$1 / 4 broken'],
  [/^Cargando… (\d+)%$/, 'Charging… $1%'],
  [/^Cristales escudo: (\d+)$/, 'Shield crystals: $1'],
  [/^Ampollas: (\d+)$/, 'Blisters: $1'],
  [/^Fase (\d) de 3$/, 'Phase $1 of 3'],
  [/^(\d+) s$/, '$1 s'],
  [/^(\d+) m$/, '$1 m'],
  [/^Oleada (\d+)$/, 'Wave $1'],
  [/^(\d+) enemigos restantes$/, '$1 enemies left'],
  [/^Empieza en (\d+) s$/, 'Starts in $1 s'],
  [/^(\d+) Cristálidos$/, '$1 Crystallids'],
  [/^Oleada (\d+) superada · \+(\d+) ◆$/, 'Wave $1 cleared · +$2 ◆'],
  [/^Celda recuperada \((\d)\/4\)$/, 'Cell recovered ($1/4)'],
  [/^Cristal de eco activado \((\d)\/3\)$/, 'Echo crystal activated ($1/3)'],
  [/^Sello roto \((\d)\/4\)$/, 'Seal broken ($1/4)'],
  [/^\+(\d+) ◆ esquirlas$/, '+$1 ◆ shards'],
  [/^★ Logro desbloqueado: (.+)$/, (m, a) => `★ Achievement unlocked: ${tr(a)}`],
  [/^Taller ◆ (\d+)$/, 'Workshop ◆ $1'],
  [/^Logros (\d+)\/(\d+)$/, 'Achievements $1/$2'],
  [/^◆ (\d+) esquirlas$/, '◆ $1 shards'],
  [
    /^Récords — (.+)$/,
    (m, a) =>
      `Records — ${a
        .replace(/Fácil/g, 'Easy')
        .replace(/Difícil/g, 'Hard')
        .replace(/oleada/g, 'wave')}`,
  ],
  [/^Mejor resultado: ([\d.]+) puntos \((misión cumplida|caído)\)$/, (m, a, b) => `Best result: ${a} points (${b === 'caído' ? 'fell' : 'mission complete'})`],
  [/^Caíste en la fase: (.+)$/, (m, a) => `You fell during: ${tr(a)}`],
  [/^Llegaste a la oleada (\d+)$/, 'You reached wave $1'],
  [/^\+(\d+) ◆ esquirlas \(incl\. (\d+) por completarla\)$/, '+$1 ◆ shards (incl. $2 for completing it)'],
  [/^Ventajas \(equipa hasta (\d)\)$/, 'Perks (equip up to $1)'],
  [/^Calidad actual: (\w+) · resolución ([\d.]+)x$/, (m, q, r) => `Current quality: ${tr(q[0].toUpperCase() + q.slice(1))} · resolution ${r}x`],
  [/^(\d+) min$/, '$1 min'],
  [/^(\d+) h (\d+) min$/, '$1 h $2 min'],
  [/^Encuentra las 3 válvulas en las naves y mantén (.+)$/, (m, k) => `Find the 3 valves in the sheds and hold ${k === 'Usar' ? 'Use' : k}`],
  [/^Sube a la torre central y mantén (.+)$/, (m, k) => `Climb the central tower and hold ${k === 'Usar' ? 'Use' : k}`],
  [/^En la terraza más alta, al noreste\. Mantén (.+)$/, (m, k) => `On the highest terrace, to the northeast. Hold ${k === 'Usar' ? 'Use' : k}`],
  [/^Usa el gancho \((.+)\) en los anclajes brillantes para subir$/, (m, k) => `Use the hook (${hookEn(k)}) on the glowing anchors to climb`],
  [/^Engánchate \((.+)\) al anclaje sobre la repisa norte$/, (m, k) => `Hook (${hookEn(k)}) onto the anchor above the north ledge`],
  [/^(\d+\.|∞|🔒) (.+)$/, (m, a, b) => `${a} ${tr(b)}`],
  [/^(.+) · (\d+) m$/, (m, a, d) => `${tr(a)} · ${d} m`],
  [/^(.+) · (.+)$/, (m, a, b) => (EN_DICT[a] || EN_DICT[b] ? `${tr(a)} · ${tr(b)}` : m)],
];
const hookEn = k => (k === 'clic derecho o G' ? 'right click or G' : k === 'el botón de gancho' ? 'the hook button' : k);

/** Traduce un texto del juego al idioma actual. */
export function tr(s) {
  if (lang === 'es' || s == null || s === '') return s;
  const str = String(s);
  const key = str.trim();
  if (EN_DICT[key]) return str.replace(key, EN_DICT[key]);
  for (const [re, rep] of PATTERNS) {
    if (re.test(key)) return str.replace(key, key.replace(re, rep));
  }
  return str;
}

// Traducción del DOM: se guarda el texto original (español) de cada nodo.
const originals = new WeakMap();
let observer = null;
/** En inglés, traduce también el texto que el código vaya escribiendo en el DOM. */
export function watchDOM(on) {
  observer?.disconnect();
  observer = null;
  if (!on) return;
  observer = new MutationObserver(muts => {
    for (const m of muts) {
      const t = m.type === 'characterData' ? m.target.parentElement : m.target;
      if (t && !t.closest('#hud, #markers')) translateDOM(t);
    }
  });
  observer.observe(document.body, { childList: true, characterData: true, subtree: true });
}

export function translateDOM(root) {
  if (!root) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) {
    if (!n.nodeValue.trim()) continue;
    const p = n.parentElement;
    if (
      p &&
      (p.tagName === 'SCRIPT' ||
        p.tagName === 'STYLE' ||
        (p.closest('#hud') && !p.closest('#objective .label, #use-prompt, #boss-bar .name, #reload-hint, #score-box small')))
    )
      continue;
    let rec = originals.get(n);
    // si el código cambió el texto (en español), ese valor pasa a ser el original
    if (!rec || (n.nodeValue !== rec.orig && n.nodeValue !== rec.set)) {
      rec = { orig: n.nodeValue, set: n.nodeValue };
      originals.set(n, rec);
    }
    const t = lang === 'es' ? rec.orig : tr(rec.orig);
    rec.set = t;
    if (n.nodeValue !== t) n.nodeValue = t;
  }
  for (const el of root.querySelectorAll ? root.querySelectorAll('[aria-label]') : []) {
    if (!el.dataset.ariaEs) el.dataset.ariaEs = el.getAttribute('aria-label');
    el.setAttribute('aria-label', tr(el.dataset.ariaEs));
  }
}
