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

WASD moverse · Ratón apuntar · Clic disparar · Espacio saltar · Shift correr · R recargar · C agacharse · E usar · Esc pausa

## Móvil

Se detecta solo (pantalla táctil o primer toque): joystick izquierdo para moverse, arrastrar en la mitad derecha para apuntar, botones de disparo (mantener = automático), salto, recarga, sprint (o empujar el joystick a fondo) y Usar. Asistencia de apuntado suave, pantalla completa al tocar Jugar, aviso para girar a horizontal, calidad automática con resolución dinámica y ajustes (calidad, sensibilidad, volumen, FPS).

## Misión: Operación Salmuera

1. Activa las 3 válvulas de bombeo de las naves (mantén E).
2. Defiende la estación de bombeo central mientras carga.
3. Destruye el Corazón de Salmuera: primero sus 4 cristales escudo, luego el núcleo.
4. Llega a la extracción del sur.

Enemigos (los Cristálidos): **Esquirla** (rápida, cuerpo a cuerpo), **Prisma** (flota y dispara salmuera), **Monolito** (lento, embiste). Disparar al núcleo brillante hace daño doble.

## Versión

`vite.config.js` calcula la versión con `git describe --tags --always` + commit corto + fecha UTC,
la muestra en el menú y la pausa, genera `dist/version.json` y la usa como id de la caché del service worker.

Los iconos se generan por código: `node scripts/make-icons.mjs`.
