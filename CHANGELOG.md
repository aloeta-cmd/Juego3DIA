# Changelog

Todas las versiones de Salinar. Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/); versionado semántico.

## [1.8.0] — 2026-12-15 · Optimización

El aspecto y la jugabilidad no cambian. Tablas completas en `docs/rendimiento.md`.

### Rendimiento

- **Descarga**: la carga inicial baja de 203,7 a 186,9 KB. three.js se compila sin WebXR y con los shaders compactados, y la traducción al inglés es una descarga aparte.
- **Memoria de la GPU**: un tercio menos en calidad alta y media.
- **Fotograma**: menos draw calls (Cavernas, de 69 a 59 en alta y de 48 a 36 en baja), modelos de enemigo reutilizados y mucha menos memoria reservada por fotograma.

### Corregido

- Cambiar de nivel dejaba geometrías, texturas y materiales en la GPU. Ahora se libera todo.

### Interno

- Base común para las misiones (`engine/mission.js`) y los jefes (`engine/bossPart.js`): haz, anillos, marcadores, director de aparición, suministros y blancos rompibles.
- Presupuesto de tamaño por fragmento y prueba de fugas al cambiar de nivel.
- Herramientas para analizar el bundle, buscar fugas y comparar dos versiones píxel a píxel.

## [1.7.1] — 2026-12-15 · Salina orgánica: segunda pasada

### Cambiado

- **La Refinería** deja de leerse cuadrada: depósitos horizontales de tapas redondas con pasarela, tolvas nervadas, bobinas de cable y jaulas de bombonas en lugar de cajas; naves con costillas, linterna, chimeneas y tuberías con codos; torre de una pieza con zócalo y cornisa; pasarelas altas de celosía con barandilla y un horizonte industrial irregular (torres de destilación, esferas, antorchas, grúas).
- **Arena del Cristal**: anfiteatro de gradas derruidas con arcos y cristales, ruinas estriadas, crestas de prismas, columnas retorcidas y una corona central de cuernos con un corazón suspendido.
- **Cavernas**: agua con ondas en movimiento y color según la orilla, costra ondulada y charcos sobre las terrazas, una estalagmita bajo cada estalactita donde hay sitio y seis columnas completas que sirven de cobertura.
- El formato de niveles admite `ring`, `crown` y `style` por caja, todos opcionales.

### Rendimiento

- Nivel de detalle según la calidad: rocas con malla de cerca y de lejos, barandillas y flejes ocultos a distancia, y menos piedras, hierba y cristales en media y baja. Las sombras de los sectores lejanos no se dibujan.
- Presupuesto del escenario por fotograma, con sombras: ≤ 120k triángulos en alta, ≤ 110k en media y ≤ 60k en baja. La Salina baja de 158k a unos 100k en alta (cifras en `docs/escenario/README.md`).
- `tools/escenario/movil.mjs` mide el coste por fotograma en partida con la CPU frenada ×4.

## [1.7.0] — 2026-12-15 · Salina orgánica

### Cambiado

- El escenario de los cinco niveles deja de ser cuadrado. La paleta, el cielo y la luz no cambian; cambia la geometría (auditoría y comparativa en `docs/escenario/`):
  - **Terreno**: suelo ondulado con costra de sal poligonal, rebordes y grietas, y sal acumulada al pie de muros y rocas.
  - **Rocas y coberturas**: sal erosionada con estratos, en cuatro variantes con giro y tono al azar.
  - **Cristales**: racimos de prismas irregulares e inclinados, a juego con los Cristálidos.
  - **Estructuras**: naves de chapa abovedada, contenedores y depósitos con óxido, contrafuertes, barandillas y tuberías con desgaste.
  - **Bordes**: acantilados con repisas y esquinas redondeadas, dunas y tres capas de mesetas en el horizonte. Las Cavernas y el Núcleo tienen paredes continuas de roca y de columnas de cristal.
  - **Relleno**: piedras, cristales pequeños, hierba seca y charcos de salmuera con reflejo.
- Los niveles del editor se visten con las mismas formas según el tamaño de cada caja. El formato no cambia.

### Corregido

- Cavernas: se podía caer en un foso detrás de las terrazas y en un pozo tras la escalinata noroeste del que solo se salía con el gancho. Ahora es roca maciza.

### Rendimiento

- La malla y la colisión van por separado: la colisión sigue siendo de cajas simples y conserva todas las de la v1.6.
- Estáticos fusionados por cuadrantes, rocas y relleno instanciados, y relleno con nivel de detalle por distancia. 60 FPS en calidad alta y baja en el equipo de prueba (cifras por nivel en `docs/escenario/README.md`).

### Añadido

- `tests/unit/scenery.test.js`: colisiones, rincones sin salida, navegación de la IA y presupuesto de cada nivel.
- `tools/escenario/`: capturas desde puntos fijos, medición y hoja comparativa.

## [1.6.0] — 2026-12-14 · Enemigos con carácter

### Cambiado

- Los cuatro Cristálidos tienen un modelo nuevo con silueta orgánica y legible, sin cajas ni cilindros básicos. Usan geometría de torno, cápsulas, tubos sobre curvas y poliedros deformados (`engine/enemyModels.js`).
  - **Esquirla**: insecto de caparazón frambuesa, seis patas que se alternan al correr, espinas de cristal y tres ojos ámbar.
  - **Prisma**: medusa cobalto con corona de cristal, tentáculos que laten y núcleo naranja colgando bajo la campana.
  - **Monolito**: gólem de basalto encorvado, brazos que alza para embestir y golpear, cristales en la espalda y visor de magma.
  - **Espejismo**: huso de vidrio lila con máscara y fragmentos que orbitan y se cierran al cargar el rayo.
- Paleta que contrasta con la Salina y un detalle emisivo (ojos, visor o núcleo) que guía la vista. El sombreado y la escena no cambian.
- Animación por partes: respiración, paso o flotación, amago antes de cada ataque, destello y retroceso al recibir daño, y disolución por celdas con borde brillante y partículas al morir.
- Interfaces pulidas a partir de referencias de Mobbin (ver `docs/UI.md`):
  - resultados con la puntuación como cifra protagonista que sube, chip de récord y tres datos de apoyo;
  - pausa con tarjeta de progreso (tiempo grande, objetivo con barra, puntos, bajas y esquirlas);
  - ajustes con encabezados claros y el valor de cada deslizador a la vista;
  - entrada escalonada de las misiones y cifras de ancho fijo en el HUD.

### Rendimiento

- Cada enemigo es una sola malla animada en el shader: 2 draw calls (y 1 de sombra), igual que antes. Presupuesto de 1000 triángulos de cerca y 60 con el modelo lejano, comprobado en las pruebas.
- Con 12 enemigos a la vista: calidad baja 63 → 62 draw calls y 11,7k → 19,2k triángulos; calidad alta 100 → 94 draw calls y 20,3k → 33,7k triángulos. 60 FPS antes y después (ver `docs/enemigos/README.md`).

### Añadido

- Hoja de concepto antes/después renderizada con el motor (`tools/concepto/`, `docs/enemigos/concepto.png`) y capturas en partida en `docs/enemigos/` y `docs/ui/`.

## [1.5.0] — 2026-12-13 · Optimización y editor de niveles

### Añadido

- Editor de niveles en el navegador (`?editor`): herramientas para cajas, escalones, cilindros, cristales, farolas, apariciones, botín, anclajes e inicio; cámara orbital, arrastrar para mover, atajos, validación en vivo, importar/exportar JSON y «Probar» al instante.
- Niveles solo con datos: `src/content/levels/*.json` + `engine/levelFromData.js`; nueva misión de ejemplo «Arena del Cristal» creada así. Esquema `level` validado en las pruebas.
- Atmósferas como datos (`src/content/atmospheres.json`).
- `window.__perf()` con métricas de render y presupuesto de draw calls/triángulos en la prueba de humo; pruebas de humo del editor y de la arena.
- Entrada `src/boot.js`: el editor no pesa en la descarga del juego.

### Cambiado

- Rendimiento: halos en una nube de puntos, botín y proyectiles instanciados que solo dibujan instancias activas, arma fusionada por material y nivel de detalle en enemigos. Entre un 40 y un 55 % menos de draw calls y hasta un 70 % menos de triángulos.

### Corregido

- En el editor, el lienzo 3D tapaba la interfaz.

## [1.4.0] — 2026-12-13 · Premium

### Añadido

- Dirección de arte con variables de diseño (paleta, tipografía, radios, sombras y ritmos de animación) en `src/ui/theme.css` e iconografía SVG propia.
- Menú en dos columnas sobre la escena 3D: cámara cinematográfica, cristal protagonista, tarjetas de misión con ilustración, entrada escalonada y microanimaciones.
- Pantalla de arranque, pantalla de carga por misión (ilustración, progreso por etapas, compilación de sombreadores y consejos), fundidos entre pantallas, «clic para empezar» si el navegador no concede el ratón y pantalla de error si no hay WebGL o falla la carga (con reintento).
- HUD rediseñado: tarjetas translúcidas, iconos, vida segmentada, mira que se abre con la dispersión real y avisos más legibles.
- Guía de primera partida adaptada a teclado, táctil o mando (repetible desde Ajustes).
- Mezcla de audio por buses (música, efectos, interfaz y ambiente) con volumen propio, sonido amortiguado en pausa, atenuación de la música en explosiones, frases musicales en objetivos, jefe, victoria y derrota, y sonidos de interfaz.
- Música adaptativa: capas (pad, bajo, arpegio y percusión) que se mezclan según la intensidad real del combate.
- Estados vacíos en el Taller y en Logros; consejos de carga como contenido (`src/content/tips.json`).

### Corregido

- Las dificultades y la historia se seguían definiendo en el código; ahora salen de `progression.json` y `story.json` (con prueba que lo vigila).

## [1.3.0] — 2026-12-13 · Escalable

### Añadido

- Contenido como datos en `src/content/` (enemigos, armas, misiones, tablas de aparición, progresión, logros, historia, créditos y traducción al inglés) con validación de esquema propia y reglas cruzadas.
- Registro de misiones con carga diferida: un fragmento por misión (`src/missions/<id>/index.js`) y postprocesado bajo demanda.
- Pruebas unitarias con Vitest (física, campo de flujo, niveles, i18n, progresión, logros, esquemas) y prueba de humo de extremo a extremo con Playwright.
- CI en cada PR (`.github/workflows/ci.yml`): lint, formato, pruebas, build, presupuesto de bundle y humo. El despliegue también ejecuta lint, pruebas y presupuesto.
- ESLint y Prettier; presupuesto de bundle (`npm run budget`); `docs/ARQUITECTURA.md`.

### Cambiado

- Código reorganizado en `src/engine/` (motor) y `src/missions/` (contenido jugable).
- La barra de objetivo de Oleadas infinitas muestra el progreso real de la oleada.

### Corregido

- Con carga asíncrona, la misión elegida al arrancar quedaba vacía y se saltaba la historia inicial.

## [1.2.0] — 2026-12-13

- Idioma español/inglés (automático según el navegador) y pantalla visual de controles (teclado, mando, táctil).

## [1.1.0] — 2026-12-13

- 17 logros, estadísticas totales y modo foto con cámara libre.

## [1.0.1] — 2026-12-13

- Correcciones de la caza de errores: puntos de aparición y botín dentro de la geometría, enemigos atascados en rendijas, guardados dañados.

## [1.0.0] — 2026-12-13

- Misión final «El Corazón Primordial» con la Soberana de Sal, historia con ilustraciones, créditos, campaña desbloqueable y modo Oleadas infinitas.

## [0.9.0]

- Esquirlas como moneda, Taller con mejoras de arma y ventajas pasivas.

## [0.8.0]

- Misión 3 «Cavernas de Salmuera», gancho de cristal y la Geoda Madre.

## [0.7.0]

- Postprocesado según calidad, muertes y golpes más vistosos, números de daño, casquillos.

## [0.6.0]

- Dificultad, récords por misión, soporte de mando y opciones de accesibilidad.

## [0.5.0]

- Misión 2 «Tormenta en la Refinería» y el Coloso de Sal; selector de misión.

## [0.4.0]

- Rociadora de Sal, Lanzacargas Cristalino y el enemigo Espejismo.

## [0.3.0]

- Agacharse, ajustes de balance y munición para el jefe.

## [0.2.0]

- Enemigos con IA, misión «Operación Salmuera», HUD, recompensas y soporte móvil.

## [0.1.0]

- Base jugable: movimiento FPS, colisiones, Fusil Ámbar, PWA instalable y despliegue en GitHub Pages.
