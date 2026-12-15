import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { threeLigero } from './scripts/three-ligero.mjs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// Se publica en GitHub Pages bajo https://aloeta-cmd.github.io/Juego3DIA/
const BASE = '/Juego3DIA/';

function git(cmd) {
  try {
    return execSync(`git ${cmd}`, { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return '';
  }
}

// Versión: git describe (tag) + commit corto + fecha UTC. Sin git: "dev".
const describe = git('describe --tags --always');
const commit = git('rev-parse --short HEAD');
const date = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
// sin tags todavía, git describe devuelve solo el hash: usamos la versión de package.json
const tag = describe && describe !== commit ? describe : `v${pkg.version}`;
const VERSION = commit ? `${tag}+${commit}.${date.slice(0, 10).replaceAll('-', '')}` : 'dev';
const INFO = { version: VERSION, commit: commit || 'dev', fecha: date };

export default defineConfig({
  base: BASE,
  define: {
    __APP_VERSION__: JSON.stringify(VERSION),
    __APP_INFO__: JSON.stringify(INFO),
  },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 900,
    manifest: true,
    rollupOptions: {
      output: {
        // three.js en su propio fragmento (cacheable entre versiones del juego)
        manualChunks: id => (id.includes('node_modules/three/') && !id.includes('/examples/') ? 'three' : undefined),
      },
    },
  },
  plugins: [
    threeLigero(),
    {
      name: 'version-json',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify(INFO, null, 2) + '\n' });
      },
    },
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/*.png', 'icons/*.svg'],
      manifest: {
        id: BASE,
        name: 'Salinar',
        short_name: 'Salinar',
        description: 'Shooter en primera persona en una salina abandonada.',
        lang: 'es',
        start_url: BASE,
        scope: BASE,
        display: 'fullscreen',
        display_override: ['fullscreen', 'standalone'],
        orientation: 'landscape',
        background_color: '#140f19',
        theme_color: '#2a1d33',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // La caché lleva la versión: al desplegar otra versión se invalida la vieja.
        cacheId: `salinar-${VERSION}`,
        globPatterns: ['**/*.{js,css,html,png,svg,webmanifest}'],
        globIgnores: ['version.json'],
        cleanupOutdatedCaches: true,
        navigateFallback: 'index.html',
      },
    }),
  ],
});
