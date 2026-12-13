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
│   ├── bossPart.js      Pieza de jefe dañable (núcleo/escudo)
│   ├── builder.js       Construcción de niveles fusionados + colisiones
│   ├── levelcheck.js    Saneado de niveles (puntos dentro de la geometría)
│   ├── hud.js, touch.js, input.js, audio.js, effects.js, post.js, ambience.js…
│   ├── meta.js          Taller y progresión (lee progression.json)
│   ├── achievements.js  Logros declarativos (lee achievements.json)
│   ├── story.js         Pantallas narrativas (textos en story.json)
│   └── i18n.js          Traducción en los puntos de salida (en.json + patrones)
├── content/             Contenido como datos
│   ├── index.js         Carga, normaliza y (en desarrollo) valida
│   ├── schema.js        Esquemas + reglas cruzadas
│   ├── enemies.json, weapons.json, missions.json, directors.json,
│   ├── progression.json, achievements.json, story.json
│   └── i18n/en.json
├── ui/theme.css         Dirección de arte: variables de diseño, menú, HUD, carga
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

Devuelve un objeto con: `boxes` (Box3 de colisión), `spawns`, `pickups` (`[tipo, x, y, z]`), `playerStart`, `objects` (lo que hay que retirar de la escena al cambiar de misión), `atmos` (cielo, niebla, luces, polvo y gradación), y opcionalmente `platform` + `ramps`, `anchors` (gancho), `water`, `lamps`, `nests`, `sight` y las anclas de sus objetivos. `builder.js` ofrece cajas, cilindros, cristales y conos fusionados en una sola malla.

## Contrato de una misión (`class Mission`)

`constructor(game)`, `reset()`, `update(dt, input)`, `dispose()`, `markers()` → `[{pos, label, kind}]`, `objectiveText()` → `{title, detail, progress}`, `enemyLevel()`, `phaseName()`, `intensity()` (música), `bossName`, `winText`, y opcionalmente `boss`, `targets()` (objetivos dañables), `useTarget`, `onBossKilled()`. Para ganar llama a `game.victory()`.

## Cómo añadir contenido

### Un enemigo nuevo

1. Añade su entrada en `content/enemies.json` (vida, velocidad, colores `#rrggbb`, alturas de impacto…).
2. Si su comportamiento es nuevo, añade su rama en `Enemy.update` y su modelo en `buildModels` (`engine/enemies.js`).
3. Úsalo en la mezcla `mix` de `content/directors.json` y dale recompensa en `progression.json → shardReward`.
4. `npm test` comprueba que las mezclas suman 1 y que los nombres existen.

### Un arma nueva

Añade su definición en `content/weapons.json` (tecla libre, cargador, cadencia, daño o `projectile`…) y su modelo en `engine/weapon.js` (`models`). Las mejoras del Taller se aplican solas.

### Una misión nueva

1. Crea `src/missions/<id>/` con `level.js`, `mission.js` e `index.js` (`export { build, Mission }`).
2. Añade `{ id, name, where, story, boss }` a `content/missions.json`, su tabla a `content/directors.json` y, si quieres, su escena en `content/story.json`.
3. Añade las traducciones a `content/i18n/en.json` (la prueba de contenido avisa si faltan).
4. No hay que tocar `main.js`: el registro la descubre y Vite crea su fragmento.

### Consejos de carga
Añade frases a `content/tips.json` (y su traducción en `content/i18n/en.json`; la prueba de contenido lo comprueba).

### Textos y traducciones

El juego se escribe en español; `i18n.js` traduce al inglés en los puntos de salida con `content/i18n/en.json` (textos fijos) y patrones (textos con números).

## Calidad

| Comando                                 | Qué hace                                                                                      |
| --------------------------------------- | --------------------------------------------------------------------------------------------- |
| `npm test`                              | Pruebas unitarias (Vitest + happy-dom)                                                        |
| `npm run test:e2e`                      | Humo de extremo a extremo (Playwright; necesita `npm run build`)                              |
| `npm run lint` / `npm run format:check` | ESLint y Prettier                                                                             |
| `npm run budget`                        | Presupuesto de bundle gzip (JS inicial ≤ 215 KB, total ≤ 270 KB, misión ≤ 12 KB, CSS ≤ 10 KB) |

La CI (`.github/workflows/ci.yml`) ejecuta todo en cada PR; el despliegue (`deploy.yml`) repite lint, pruebas y presupuesto antes de publicar.

## Interfaz y audio

- `src/ui/theme.css` define la paleta, la tipografía y el movimiento (`--ease`, `--t-*`); los componentes usan esas variables.
- El estado del juego se refleja en `body[data-state]` (`menu`, `playing`, `paused`, `dead`, `won`) para que el CSS adapte el menú.
- `engine/audio.js` mezcla por buses (música con atenuación, efectos, interfaz y ambiente). La música se compone en capas cuya mezcla sigue a `setIntensity()`; `main.js` calcula la intensidad con la fase de la misión, los enemigos cercanos, el daño reciente y el jefe.
- `engine/coach.js` contiene los pasos de la guía de primera partida (texto por dispositivo y condición de avance).

## Rendimiento

- Nivel estático fusionado en una o dos mallas; proyectiles, esquirlas y marcas con mallas instanciadas.
- Calidad automática (pixelRatio ≤ 1.5 en móvil) y resolución dinámica que baja si los FPS caen de 50.
- Carga diferida: cada misión y el postprocesado se descargan solo al necesitarse; todo queda precacheado por el service worker para jugar sin conexión.
