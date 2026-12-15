// Idioma: el juego está escrito en español; aquí se traduce al inglés en los
// puntos de salida (HUD, menús, avisos y DOM). El diccionario inglés (i18n-en.js)
// es una descarga aparte: quien juega en español no la hace.
let lang = 'es';
let EN = null; // { dict, patterns }
export const getLang = () => lang;

/** Cambia el idioma; en inglés espera a tener el diccionario. Si no se puede descargar, sigue en español. */
export async function setLang(l) {
  lang = l === 'en' ? 'en' : 'es';
  document.documentElement.lang = lang;
  if (lang === 'en' && !EN) {
    try {
      EN = (await import('./i18n-en.js')).english(tr);
    } catch {
      lang = document.documentElement.lang = 'es';
    }
  }
}

/** Traduce un texto del juego al idioma actual. */
export function tr(s) {
  if (lang === 'es' || !EN || s == null || s === '') return s;
  const str = String(s);
  const key = str.trim();
  if (EN.dict[key]) return str.replace(key, EN.dict[key]);
  for (const [re, rep] of EN.patterns) {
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
