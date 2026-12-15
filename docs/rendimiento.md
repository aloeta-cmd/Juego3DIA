# Rendimiento: v1.7.1 → v1.8.0

El aspecto no cambia: solo cuesta menos descargarlo y dibujarlo. Las dos compilaciones se midieron seguidas, en el mismo equipo (Mac, Chrome sin ventana, GPU real).

## Descarga (KB con gzip)

|                        | v1.7.1 | v1.8.0    |
| ---------------------- | ------ | --------- |
| **Carga inicial (JS)** | 203,7  | **186,9** |
| three.js               | 137,4  | 128,3     |
| Todo el JS             | 276,0  | 267,9     |

| Al entrar en un nivel | v1.7.1 | v1.8.0 | solo su código (antes → después) |
| --------------------- | ------ | ------ | -------------------------------- |
| Salina                | 22,2   | 23,0   | 4,7 → 4,0                        |
| Refinería             | 25,1   | 25,7   | 8,4 → 7,6                        |
| Cavernas              | 22,5   | 23,4   | 8,5 → 7,9                        |
| Núcleo                | 20,5   | 21,4   | 6,6 → 5,9                        |
| Oleadas               | 21,8   | 22,9   | 0,1 → 0,1                        |
| Arena                 | 21,5   | 22,7   | 0,7 → 0,7                        |

La primera columna incluye las piezas comunes (constructor, base de misiones…), que se descargan una vez: entrar en el primer nivel cuesta cerca de 1 KB más y los siguientes, menos.

De dónde sale: three.js se compila desde sus fuentes sin WebXR y con los shaders compactados (`scripts/three-ligero.mjs`), y la traducción al inglés (10,3 KB) es un fragmento aparte. Quien juega en inglés la necesita para el menú, así que su carga inicial es de unos 197 KB. El service worker la guarda de todos modos en segundo plano, como los niveles, para poder jugar sin conexión.

## Dibujo (4 vistas fijas por nivel, máximo)

| Nivel     | Draw calls alta | Triángulos alta   | Draw calls baja | Triángulos baja |
| --------- | --------------- | ----------------- | --------------- | --------------- |
| Salina    | 80 → 68         | 100 689 → 100 689 | 47 → 38         | 44 631 → 44 631 |
| Refinería | 66 → 63         | 118 266 → 118 266 | 41 → 38         | 48 605 → 48 605 |
| Cavernas  | 69 → 59         | 90 664 → 90 816   | 48 → 36         | 41 172 → 41 324 |
| Núcleo    | 35 → 31         | 39 542 → 39 932   | 17 → 13         | 15 123 → 15 333 |
| Arena     | 41 → 41         | 66 347 → 66 347   | 20 → 20         | 26 044 → 26 044 |

Los triángulos apenas cambian porque la geometría es la misma; los pocos que suben son anclajes del gancho fuera de cámara, que ahora van en una malla instanciada.

## Fotograma en partida (CPU frenada ×4, pantalla de 844×390 a 2×, 10 enemigos)

Mediana de trabajo del hilo principal / total esperando a la GPU, en ms. Todas las combinaciones van a 60 FPS, antes y después (16,7 ms es el límite).

| Nivel     | Alta                  | Media                 | Baja                  |
| --------- | --------------------- | --------------------- | --------------------- |
| Salina    | 2,9 / 9,2 → 2,5 / 8,0 | 2,3 / 5,4 → 1,9 / 4,5 | 1,7 / 3,4 → 1,4 / 3,0 |
| Refinería | 2,8 / 9,2 → 2,5 / 8,3 | 2,2 / 5,3 → 2,1 / 4,9 | 1,8 / 3,4 → 1,5 / 3,1 |
| Cavernas  | 2,7 / 9,1 → 2,1 / 8,1 | 2,0 / 5,3 → 1,7 / 4,7 | 1,5 / 3,2 → 1,4 / 3,1 |
| Núcleo    | 2,6 / 8,9 → 1,9 / 7,5 | 1,6 / 4,5 → 1,6 / 4,2 | 1,2 / 2,7 → 1,1 / 2,6 |
| Arena     | 2,7 / 8,9 → 1,5 / 6,9 | 1,6 / 4,4 → 1,6 / 4,1 | 1,1 / 2,6 → 0,9 / 2,4 |

La GPU no se frena y es la de un Mac; no se ha probado en un teléfono físico.

## Memoria

|                                                   | v1.7.1     | v1.8.0     |
| ------------------------------------------------- | ---------- | ---------- |
| GPU en partida, alta (pantalla de móvil)          | 189–195 MB | 123–129 MB |
| GPU en partida, media                             | 73–78 MB   | 47–52 MB   |
| GPU en partida, baja                              | 3–6 MB     | 3–6 MB     |
| Geometrías tras 1 → 5 vueltas a los cinco niveles | 139 → 399  | 61 → 61    |
| Texturas, igual                                   | 27 → 47    | 22 → 22    |
| Memoria reservada por fotograma, Salina           | 282 KB     | 110 KB     |
| Memoria reservada por fotograma, Arena            | 414 KB     | 65 KB      |

- **Fugas**: cada cambio de nivel dejaba 13 geometrías y una textura. `engine/dispose.js` libera lo que cuelga de cada objeto que sale de la escena.
- **GPU**: el compositor tenía dos búferes con MSAA y la escena solo se pinta en uno.
- **Reservas**: casi toda la basura venía de recalcular el campo de navegación. El resto se reutiliza: modelos de enemigo, cargas del lanzador y vectores. No es cero: quedan textos del HUD y lo que reserva el propio three.js.

## Cómo repetirlo

| Orden                                           | Qué mide                                                     |
| ----------------------------------------------- | ------------------------------------------------------------ |
| `npm run budget`                                | Tamaño inicial, por nivel y por fragmento                    |
| `node tools/analizar-bundle.mjs`                | Qué módulos ocupan cada fragmento                            |
| `node tools/escenario/capturar.mjs x dist`      | Draw calls y triángulos en vistas fijas                      |
| `node tools/escenario/movil.mjs dist`           | Fotograma en partida con la CPU frenada, y memoria de la GPU |
| `node tools/fugas.mjs dist`                     | Memoria tras varias vueltas a los niveles                    |
| `node tools/iguales.mjs <dist antes> <después>` | Que dos compilaciones pintan lo mismo (reloj y azar fijos)   |

`iguales.mjs` compara por nivel 4 vistas, una partida y un combate con el jefe. Entre la v1.7.1 y la v1.8.0, Salina, Refinería y Arena son idénticas píxel a píxel. En Cavernas y Núcleo cambian entre 1 y 36 píxeles de 921 600, casi todos en 1 nivel de 255: es el redondeo de la GPU al dibujar los anclajes con instancias.
