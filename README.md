# Salinar

Shooter en primera persona original hecho con [three.js](https://threejs.org), publicado como web instalable (PWA).

## Probar

```bash
npm install
npm run dev        # servidor de desarrollo
npm run build      # compila en dist/
npm run preview    # sirve dist/ en http://localhost:4173/Juego3DIA/
npm test           # pruebas unitarias
npm run test:e2e   # prueba de humo (tras npm run build)
npm run lint && npm run format:check && npm run budget
```

Editor de niveles: abre el juego con `?editor`, construye, valida, prueba y exporta el nivel en JSON.

Arquitectura y cómo añadir misiones, enemigos o armas: [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md). Historial: [CHANGELOG.md](CHANGELOG.md).

## Controles

WASD moverse · Ratón apuntar · Clic disparar · Espacio saltar · Shift correr · R recargar · 1-3, rueda o Q cambiar de arma · C agacharse · E usar · Esc pausa

## Progresión: esquirlas y Taller

Cada baja da **esquirlas** (◆), la moneda del juego: 2 a 6 según el enemigo, 60 por jefe y una bonificación al completar la misión (mayor en Difícil). Se conservan aunque caigas. En el **Taller** del menú se gastan en:

- **Mejoras por arma** (3 niveles cada una): cargador, cadencia, daño y precisión (en el lanzador, radio de explosión).
- **Ventajas pasivas** (equipa hasta 2): Piel de sal (+25 de vida), Manos rápidas (recarga -30%), Buscador de botín (+50% de botín), Sed cristalina (cada baja cura 4) y Pies ligeros (+12% de velocidad).

Todo se guarda en el navegador.

## Logros, estadísticas y modo foto

17 logros (bajas, críticos, misiones, dificultad, precisión, contrarreloj, oleadas, gancho, Taller y jefes) con su pantalla de progreso y estadísticas totales (bajas por tipo, precisión, tiempo jugado, partidas, caídas, mejor oleada). En la pausa, **Modo foto**: cámara libre sin HUD (WASD/stick, ratón o arrastrar, E/Q subir y bajar, Shift rápido, H oculta la ayuda; Esc, Start o ❚❚ para salir).

## Sonido

Mezcla por buses con volúmenes propios en Ajustes (general, música, efectos e interfaz). La música es adaptativa: sus capas se suman según la intensidad del combate.

## Idioma y controles

Español o inglés (automático según el navegador; se cambia en Ajustes → Idioma). La pantalla **Controles** del menú muestra de forma visual el teclado y ratón, el mando y los controles táctiles.

## Mando

Compatible con mandos estándar (Gamepad API): stick izquierdo moverse, stick derecho apuntar (con curva de respuesta), RT disparar, A saltar, X recargar (mantener: usar), B agacharse, Y/RB/LB cambiar de arma, LT correr, Start pausa/jugar. Asistencia de apuntado opcional.

## Dificultad, récords y accesibilidad

Fácil, Normal o Difícil (daño recibido, cantidad y vida de los enemigos, regeneración y multiplicador de puntos). Los récords de puntos y tiempo se guardan por misión y dificultad. Ajustes de sensibilidad (ratón, táctil, mando), campo de visión, reducir movimiento, mira de alto contraste, tamaño del HUD y números de daño.

## Calidad gráfica

Automática según el dispositivo. Alta: sombras completas, bloom a media resolución, gradación de color y MSAA. Media: sombras más baratas y solo gradación. Baja: sin sombras ni postprocesado. La resolución baja sola si los FPS caen de ~50.

## Móvil

Se detecta solo (pantalla táctil o primer toque): joystick izquierdo para moverse, arrastrar en la mitad derecha para apuntar, botones de disparo (mantener = automático), salto, recarga, sprint (o empujar el joystick a fondo) y Usar. Asistencia de apuntado suave, pantalla completa al tocar Jugar, aviso para girar a horizontal, calidad automática con resolución dinámica y ajustes (calidad, sensibilidad, volumen, FPS).

## Campaña

Cuatro misiones que se desbloquean en orden, con una breve historia (texto e ilustración dibujada por código) antes de cada una; se puede releer con el botón **Historia**. Al terminar la última hay epílogo y créditos.

## Oleadas infinitas

Modo aparte, siempre disponible: oleadas cada vez más duras en la salina, una de élite cada 5 y un Coloso de Sal cada 10. Se guarda la mejor oleada por dificultad.

## Misiones

### 1. Operación Salmuera (la salina al atardecer)

1. Activa las 3 válvulas de bombeo de las naves (mantén E).
2. Defiende la estación de bombeo central mientras carga.
3. Destruye el Corazón de Salmuera: primero sus 4 cristales escudo, luego el núcleo.
4. Llega a la extracción del sur.

### 2. Tormenta en la Refinería (de noche, tormenta de sal)

1. Recupera 4 celdas de tormenta (poca visibilidad, relámpagos).
2. Destruye las 3 colmenas de cristal, que generan Esquirlas.
3. Sube a la torre y enciende el faro; resiste mientras parte la tormenta.
4. Derrota al **Coloso de Sal**: salta su onda de choque, esquiva sus rocas, rompe sus 3 ampollas y luego el núcleo.
5. Escapa por el portón norte.

### 3. Cavernas de Salmuera (subterránea y vertical)

Nueva mecánica: **gancho de cristal** (clic derecho o G · botón ⤴ en móvil · RB en mando) para engancharte a los anclajes brillantes y subir a terrazas altas. El agua salada frena.

1. Activa 3 cristales de eco repartidos por las terrazas (uno solo se alcanza con el gancho).
2. Abre la compuerta de la terraza más alta para vaciar la caverna.
3. Derrota a **la Geoda Madre**: emerge de una de tres pozas, solo es vulnerable abierta, barre la caverna con un rayo giratorio (salta si va bajo, agáchate si va alto) y bombardea con salmuera marcando el suelo.
4. Sube con el gancho a la repisa de salida.

### 4. El Corazón Primordial (final)

1. Rompe los 4 sellos que alimentan a la Soberana de Sal.
2. Derrota a **la Soberana de Sal** en tres fases: espiral de proyectiles; rayos giratorios dobles (saltar/agacharse) con Espejismos; y ondas de choque con ráfagas dirigidas. Solo es vulnerable cuando desciende y expone su corazón.
3. ¡Escapa del derrumbe en 45 s con el gancho!

Armas: **Fusil Ámbar** (automático), **Rociadora de Sal** (escopeta de corto alcance) y **Lanzacargas Cristalino** (cargas que estallan en área; se consigue al activar la segunda válvula). Cada una tiene su munición; los paquetes de munición rellenan todas.

Enemigos (los Cristálidos): **Esquirla** (rápida, cuerpo a cuerpo), **Prisma** (flota y dispara salmuera), **Monolito** (lento, embiste), **Espejismo** (casi invisible, se teletransporta a tu espalda y dispara un rayo anunciado). Disparar al núcleo brillante hace daño doble.

## Versión

`vite.config.js` calcula la versión con `git describe --tags --always` + commit corto + fecha UTC,
la muestra en el menú y la pausa, genera `dist/version.json` y la usa como id de la caché del service worker.

Los iconos se generan por código: `node scripts/make-icons.mjs`.
