# Salinar

Shooter en primera persona original hecho con [three.js](https://threejs.org), publicado como web instalable (PWA).

## Probar

```bash
npm install
npm run dev        # servidor de desarrollo
npm run build      # compila en dist/
npm run preview    # sirve dist/ en http://localhost:4173/Juego3DIA/
```

## Controles

WASD moverse · Ratón apuntar · Clic disparar · Espacio saltar · Shift correr · R recargar · Esc pausa

## Versión

`vite.config.js` calcula la versión con `git describe --tags --always` + commit corto + fecha UTC,
la muestra en el menú y la pausa, genera `dist/version.json` y la usa como id de la caché del service worker.

Los iconos se generan por código: `node scripts/make-icons.mjs`.
