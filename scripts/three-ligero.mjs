// three.js más ligero, solo en la compilación de producción:
//  · se compila desde sus fuentes (three/src) para que el empaquetador descarte módulos sueltos;
//  · se quita la realidad virtual (WebXR), que el juego no usa;
//  · se compactan los shaders (comentarios y sangrías), que ningún minificador toca.
// Si una versión nueva de three.js mueve estas piezas, la compilación falla con un aviso
// en vez de publicar un bundle distinto sin que nadie se entere.
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const SRC = join(dirname(createRequire(import.meta.url).resolve('three')), '..', 'src').replaceAll('\\', '/');

// Lo mínimo que WebGLRenderer pide al gestor de WebXR cuando no hay sesión.
const SIN_XR = `import { EventDispatcher } from '../../core/EventDispatcher.js';
export class WebXRManager extends EventDispatcher {
  constructor() { super(); this.enabled = false; this.isPresenting = false; }
  getEnvironmentBlendMode() {}
  setAnimationLoop() {}
  dispose() {}
}`;

/** Quita comentarios, sangrías y líneas vacías de un shader sin juntar líneas (las directivas # las necesitan). */
export const compactarGLSL = s =>
  s
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim();

export function threeLigero() {
  let xr = false,
    shaders = 0;
  return {
    name: 'three-ligero',
    apply: 'build',
    enforce: 'pre',
    resolveId: id => (id === 'three' ? `${SRC}/Three.js` : null),
    load(id) {
      if (id !== `${SRC}/renderers/webxr/WebXRManager.js`) return null;
      xr = true;
      return SIN_XR;
    },
    transform(code, id) {
      if (!id.startsWith(`${SRC}/renderers/shaders/`) || !id.endsWith('.glsl.js')) return null;
      const out = code.replace(/\/\* glsl \*\/\s*`([^`]*)`/g, (_, glsl) => (shaders++, '`\n' + compactarGLSL(glsl) + '\n`'));
      return { code: out, map: null };
    },
    buildEnd(error) {
      if (error) return;
      if (!xr || shaders < 100) this.error(`three.js cambió de estructura (WebXR: ${xr}, shaders: ${shaders}). Revisa scripts/three-ligero.mjs`);
    },
  };
}
