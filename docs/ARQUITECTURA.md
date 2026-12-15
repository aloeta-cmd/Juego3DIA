# Arquitectura de Salinar

Salinar separa el **motor** (código genérico y reutilizable) del **contenido** (datos y código propio de cada misión). Añadir contenido no requiere tocar el motor.

```
src/
├── main.js              Arranque: crea motor, menús y bucle; orquesta las misiones
├── engine/              Motor (no conoce ninguna misión concreta)
│   ├── physics.js       Colisiones AABB, raycast y línea de visión
│   ├── nav.js           Campo de flujo 2D para la IA
│   ├── player.js        Controlador en primera persona
│   ├── weapon.js        Arsenal (lee src/content/weapons.json)
│   ├── enemies.js       IA de los Cristálidos y proyectiles (lee enemies.json)
│   ├── enemyModels.js   modelos y animación por partes de los Cristálidos
│   ├── mission.js       Base de las misiones: haz, anillos, marcadores, director y suministros
│   ├── bossPart.js      Base de los jefes y blancos rompibles (núcleo, escudo, colmena, sello)
│   ├── materials.js     Materiales repetidos: cristal emisivo y brillo aditivo
│   ├── dispose.js       Liberación de recursos de la GPU
│   ├── builder.js       Construcción de niveles: malla orgánica fusionada + cajas de colisión
│   ├── organic.js       Formas orgánicas: ruido, losas gastadas, rocas, prismas, chapa, tubos
│   ├── terrain.js       Costra de sal, suelo ondulado, acantilados, horizonte, charcos y detalle disperso
│   ├── levelcheck.js    Saneado de niveles (puntos dentro de la geometría)
│   ├── hud.js, touch.js, input.js, audio.js, effects.js, post.js, ambience.js…
│   ├── meta.js          Taller y progresión (lee progression.json)
│   ├── achievements.js  Logros declarativos (lee achievements.json)
│   ├── story.js         Pantallas narrativas (textos en story.json)
│   ├── i18n.js          Traducción en los puntos de salida
│   └── i18n-en.js       Inglés: en.json + patrones (no forma parte de la carga inicial)
├── content/             Contenido como datos
│   ├── index.js         Carga y normaliza
│   ├── raw.js           Contenido sin procesar, para validarlo (solo desarrollo y pruebas)
│   ├── schema.js        Esquemas + reglas cruzadas
│   ├── enemies.json, weapons.json, missions.json, directors.json,
│   ├── progression.json, achievements.json, story.json
│   └── i18n/en.json
├── ui/theme.css         Dirección de arte: variables de diseño, menú, HUD, carga
├── editor/              Editor de niveles (solo se descarga con ?editor)
├── boot.js              Entrada: carga el juego (main.js) o el editor
└── missions/            Código propio de cada misión, cargado bajo demanda
    ├── index.js         Registro (import.meta.glob → un fragmento por misión)
    └── <id>/
        ├── index.js     export { build, Mission }
        ├── level.js     Geometría del nivel
        ├── mission.js   Objetivos y director de aparición
        └── boss.js      Jefe (opcional)
```

## Flujo de una misión

1. El menú muestra las misiones de `content/missions.json`.
2. Al elegir una, `missions/index.js` descarga su fragmento (`import()`), y `main.js` llama a `build(scene, quality)`, sanea el nivel (`levelcheck.js`), crea el campo de flujo y la instancia de `Mission`.
3. Cada fotograma, `main.js` actualiza jugador, armas, enemigos, proyectiles, botín, `mission.update()` y el HUD.

## Contrato de un nivel (`build(scene, quality)`)

Devuelve un objeto con: `boxes` (Box3 de colisión), `spawns`, `pickups` (`[tipo, x, y, z]`), `playerStart`, `objects` (lo que hay que retirar de la escena al cambiar de misión), `atmos` (cielo, niebla, luces, polvo y gradación), y opcionalmente `platform` + `ramps`, `anchors` (gancho), `water`, `lamps`, `nests`, `sight` y las anclas de sus objetivos. `finish()` de `builder.js` añade `mesh`, `casters` (mallas que proyectan sombra), `floor`, `objects` y `scatter` (detalle con LOD que `main.js` actualiza con la cámara).

#### Escenario orgánico (v1.7)

- **La malla y la colisión van por separado.** Cada pieza de `builder.js` (`slab`, `mass`, `rock`, `container`, `crate`, `barrel`, `turned`, `sheet`, `vault`, `rail`, `lamp`, `cluster`, `border`, `cave`…) dibuja una forma irregular; la colisión es una caja simple, que añade ella misma o `collider()`. La cara superior siempre coincide con la de la caja para poder caminar encima.
- **No uses `rng()` para decidir colisiones.** Las posiciones aleatorias de la v1.6 están fijadas en `missions/<id>/layout.json`; el azar solo afecta al aspecto. Así la colisión es la misma en todas las calidades.
- Los estáticos se fusionan en 9 sectores (`chunks: 2`) para descartar lo que no se ve; las rocas y el detalle van instanciados.
- El suelo nunca sube de y = 0: los pies, el botín y las marcas de bala se apoyan ahí. El relieve se acentúa con las normales.
- `tests/unit/scenery.test.js` comprueba colisiones, rincones sin salida, navegación de la IA y presupuesto de cada nivel.

## Contrato de una misión (`class Mission`)

`constructor(game)`, `reset()`, `update(dt, input)`, `dispose()`, `markers()` → `[{pos, label, kind}]`, `objectiveText()` → `{title, detail, progress}`, `enemyLevel()`, `phaseName()`, `intensity()` (música), `bossName`, `winText`, y opcionalmente `boss`, `targets()` (objetivos dañables), `useTarget`, `onBossKilled()`. Para ganar llama a `game.victory()`.

Extiende `MissionBase` (`engine/mission.js`), que ya trae `dispose()`, `own(...objetos)` (los añade a la escena y los libera al salir), `makeBeam()`, `makeRing()`, `mark()`, `nearest()`, `director()` y `supplies()`. Los jefes extienden `BossBase`, y lo que se rompe a tiros, `Breakable`.

**Regla de memoria:** lo que entra en la escena sale con `release()` (`engine/dispose.js`); `scene.remove()` solo lo oculta y deja su geometría en la GPU. Una textura que usan varias zonas se marca con `userData.shared = true`.

## Cómo añadir contenido

### Un enemigo nuevo

1. Añade su entrada en `content/enemies.json` (vida, velocidad, colores `#rrggbb`, alturas de impacto…).
2. Si su comportamiento es nuevo, añade su rama en `Enemy.update` (`engine/enemies.js`) y su modelo en `BUILDERS` y `ANIMATE` (`engine/enemyModels.js`): cuerpo, partes con pivote, ojos o núcleo emisivo y modelo lejano. La prueba `enemyModels.test.js` comprueba el presupuesto (≤ 1000 triángulos, 2 draw calls).
3. Revisa el aspecto con la hoja de concepto: `npx vite` y abre `/Juego3DIA/tools/concepto/`.
4. Úsalo en la mezcla `mix` de `content/directors.json` y dale recompensa en `progression.json → shardReward`.
5. `npm test` comprueba que las mezclas suman 1 y que los nombres existen.

### Un arma nueva

Añade su definición en `content/weapons.json` (tecla libre, cargador, cadencia, daño o `projectile`…) y su modelo en `engine/weapon.js` (`models`). Las mejoras del Taller se aplican solas.

### Una misión nueva

1. Crea `src/missions/<id>/` con `level.js`, `mission.js` e `index.js` (`export { build, Mission }`).
2. Añade `{ id, name, where, story, boss }` a `content/missions.json`, su tabla a `content/directors.json` y, si quieres, su escena en `content/story.json`.
3. Añade las traducciones a `content/i18n/en.json` (la prueba de contenido avisa si faltan).
4. No hay que tocar `main.js`: el registro la descubre y Vite crea su fragmento.

### Consejos de carga

Añade frases a `content/tips.json` (y su traducción en `content/i18n/en.json`; la prueba de contenido lo comprueba).

### Un nivel nuevo sin código (editor)

1. Abre el juego con `?editor` (por ejemplo `http://localhost:4173/Juego3DIA/?editor`).
2. Coloca cajas, escalones (no bloquean la navegación), cilindros, cristales, farolas, puntos de aparición, botín, anclajes del gancho y el inicio. Elige el ambiente (salina, refinería, cavernas o núcleo).
3. El panel «Validación» avisa de objetos dentro de la geometría, falta de apariciones o elementos fuera de la arena. «Probar ▶» lo juega al momento en modo Oleadas.
4. «Exportar JSON» descarga el nivel. Guárdalo en `src/content/levels/<id>.json` y añade a `content/missions.json` una entrada con `"mode": "waves"` y `"levelData": "<id>"` (ver «Arena del Cristal»).
5. `npm test` valida el nivel contra `SCHEMAS.level` y comprueba que la misión lo encuentra.

Formato (`SCHEMAS.level`): `id`, `name`, `atmosphere`, `walls`, `ring` (`acantilado` o `gradas`), `crown {x,y,z,r,h,color}` (escultura central), `playerStart [x,y,z]`, `boxes [{x,y,z,w,h,d,color,nav,glow,style}]` (`style`: `losa`, `masa`, `roca`, `ruina` o `cresta`), `cylinders [{x,y,z,r,h,color,solid}]`, `crystals [{x,y,z,r,h,color}]`, `lamps [[x,y,z]]`, `spawns [[x,y,z]]`, `pickups [{kind,x,y,z}]`, `anchors [[x,y,z]]`. Lo construye `engine/levelFromData.js`, que viste cada caja con una forma orgánica según su tamaño (`boxStyle`) y conserva la caja como colisión; las atmósferas están en `content/atmospheres.json`.

### Textos y traducciones

El juego se escribe en español; `i18n.js` traduce al inglés en los puntos de salida con `content/i18n/en.json` (textos fijos) y patrones (textos con números).

## Calidad

| Comando                                 | Qué hace                                                                                                                                                  |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test`                              | Pruebas unitarias (Vitest + happy-dom)                                                                                                                    |
| `npm run test:e2e`                      | Humo de extremo a extremo (Playwright; necesita `npm run build`)                                                                                          |
| `npm run lint` / `npm run format:check` | ESLint y Prettier                                                                                                                                         |
| `npm run budget`                        | Presupuesto de bundle gzip: JS inicial ≤ 200 KB, total ≤ 280 KB, entrar en un nivel ≤ 32 KB, CSS ≤ 10 KB y un máximo por fragmento (`scripts/bundle.mjs`) |

La CI (`.github/workflows/ci.yml`) ejecuta todo en cada PR; el despliegue (`deploy.yml`) repite lint, pruebas y presupuesto antes de publicar.

## Interfaz y audio

- `src/ui/theme.css` define la paleta, la tipografía y el movimiento (`--ease`, `--t-*`); los componentes usan esas variables.
- El estado del juego se refleja en `body[data-state]` (`menu`, `playing`, `paused`, `dead`, `won`) para que el CSS adapte el menú.
- `engine/audio.js` mezcla por buses (música con atenuación, efectos, interfaz y ambiente). La música se compone en capas cuya mezcla sigue a `setIntensity()`; `main.js` calcula la intensidad con la fase de la misión, los enemigos cercanos, el daño reciente y el jefe.
- `engine/coach.js` contiene los pasos de la guía de primera partida (texto por dispositivo y condición de avance).

## Rendimiento

Las cifras actuales y cómo repetirlas están en [rendimiento.md](rendimiento.md). La tabla siguiente es la de la v1.5.

Medido con `window.__perf()` (draw calls, triángulos, geometrías, texturas, programas) en partida, calidad baja:

| Zona      | Draw calls antes → después (v1.5) | Triángulos antes → después |
| --------- | --------------------------------- | -------------------------- |
| Salina    | 84 → 43                           | 22 200 → 10 600            |
| Refinería | 64 → 31                           | 19 700 → 8 500             |
| Cavernas  | 76 → 45                           | 18 300 → 7 100             |
| Núcleo    | 55 → 25                           | 15 600 → 4 400             |

- Halos de farolas y nidos en una sola nube de puntos; botín y proyectiles con mallas instanciadas que solo dibujan las instancias activas; modelo del arma fusionado por material.
- Nivel de detalle en enemigos: a partir de 36 m se usa un modelo simple, sin núcleo ni sombra.
- Cada enemigo es una sola malla: cuerpo y partes fusionados con un atributo `aPart`; el shader de vértices aplica una matriz por parte (patas, brazos, tentáculos, fragmentos). La sombra usa la misma pose (`customDepthMaterial`). La muerte es una disolución por celdas en el shader de fragmentos.
- Texturas: todas se generan por código al cargar (lienzo 2D, potencias de dos, con mipmaps). No hay imágenes en archivo, así que la compresión KTX2/Basis no aportaría nada hoy; si se añaden texturas en archivo, la vía prevista es `KTX2Loader` con el transcodificador Basis en `public/`.
- La prueba de humo falla si la misión final supera 60 draw calls o 40 000 triángulos en calidad baja.

- Nivel estático fusionado en una o dos mallas; proyectiles, esquirlas y marcas con mallas instanciadas.
- Calidad automática (pixelRatio ≤ 1.5 en móvil) y resolución dinámica que baja si los FPS caen de 50.
- Carga diferida: cada misión y el postprocesado se descargan solo al necesitarse; todo queda precacheado por el service worker para jugar sin conexión.
