# Escenario orgánico (v1.7.0 «Salina orgánica»)

Comparativa completa: [`comparativa.png`](comparativa.png). Capturas sueltas: `antes-<nivel>-<1…4>.jpg` (v1.6) y `despues-<nivel>-<1…4>.jpg` (v1.7), con la cámara en los mismos 4 puntos de cada nivel.

La paleta, el cielo, la niebla y las luces no cambian. Cambia la geometría.

## Segunda pasada (v1.7.1)

Comparativa de los niveles tocados: [`v1.7.1/comparativa.png`](v1.7.1/comparativa.png).

- **Refinería**: los contenedores son ahora depósitos horizontales y tolvas nervadas; las cajas, bobinas, bidones anchos, jaulas de bombonas y arcones con nervaduras. Naves con costillas, chimeneas y tuberías con codos; pasarelas altas con barandilla; horizonte industrial.
- **Arena**: gradas derruidas, ruinas estriadas, crestas de prismas, columnas retorcidas y corona central. La corona añade 5 cajas de colisión pequeñas, una por cuerno, y las esquinas del recinto son más redondas.
- **Cavernas**: agua con ondas, costra y charcos en las terrazas, estalagmitas bajo las estalactitas y 6 columnas con colisión que sirven de cobertura.

### Presupuesto vigente

| Calidad | Triángulos del escenario por fotograma, con sombras | Piedras, hierba y cristales | Detalle fino visible hasta |
| --- | --- | --- | --- |
| Alta | ≤ 120 000 | 100 % | 60 m |
| Media | ≤ 110 000 | 65 % | 44 m |
| Baja | ≤ 60 000 | 35 % | 32 m |

`tools/escenario/capturar.mjs` termina con error si un nivel lo supera. Los enemigos, el arma y los efectos van aparte.

### Rendimiento de la v1.7.1

Draw calls y triángulos: máximo de las 4 vistas fijas, sin enemigos. Milisegundos: mediana por fotograma en partida, con 10 enemigos, pantalla de 844×390 a 2×, y la CPU frenada ×4 (`tools/escenario/movil.mjs`). Para 60 FPS hacen falta menos de 16,7 ms.

| Calidad | Nivel | Draw calls (v1.7.0 → v1.7.1) | Triángulos con sombras | CPU ×4, ms | CPU ×4 + GPU, ms | p95 final, ms |
| --- | --- | --- | --- | --- | --- | --- |
| Alta | Salina | 67 → 80 | 157,8k → 100,7k | 5 → 4,6 | 10,6 → 10,8 | 12,4 |
| Alta | Refinería | 54 → 66 | 142,9k → 118,3k | 4,6 → 4,3 | 10,7 → 10,8 | 12,2 |
| Alta | Cavernas | 65 → 69 | 85,9k → 90,7k | 4,2 → 4,1 | 10,4 → 10,6 | 12 |
| Alta | Núcleo | 35 → 35 | 44,7k → 39,5k | 4 → 3,4 | 10,4 → 9,8 | 10,8 |
| Alta | Arena | 37 → 41 | 43,3k → 66,3k | 3,5 → 3,2 | 9,4 → 9,2 | 10,5 |
| Media | Salina | 54 → 67 | 148,9k → 89,9k | 4,4 → 4 | 7,7 → 7,2 | 8,5 |
| Media | Refinería | 41 → 52 | 136,7k → 106,3k | 4,3 → 3,8 | 7,7 → 7,2 | 8,6 |
| Media | Cavernas | 52 → 56 | 81,9k → 80,5k | 4 → 4 | 7,4 → 7,4 | 8,5 |
| Media | Núcleo | 22 → 22 | 44,5k → 35,3k | 3,2 → 3,4 | 6,3 → 6,5 | 7,6 |
| Media | Arena | 24 → 28 | 41,8k → 61,7k | 2,7 → 3 | 5,7 → 6,1 | 7,5 |
| Baja | Salina | 37 → 47 | 45,6k → 44,6k | 3,2 → 3,4 | 5 → 5 | 6 |
| Baja | Refinería | 30 → 41 | 41,3k → 48,6k | 3,2 → 3,5 | 4,9 → 5,4 | 6,4 |
| Baja | Cavernas | 42 → 48 | 30,1k → 41,2k | 3,1 → 3,3 | 4,9 → 5,2 | 6,3 |
| Baja | Núcleo | 17 → 17 | 15,8k → 15,1k | 2,7 → 2,6 | 4,4 → 4,4 | 5,3 |
| Baja | Arena | 16 → 20 | 14,2k → 26,0k | 2,2 → 2,2 | 3,8 → 3,9 | 4,8 |

- Se miden milisegundos y no FPS porque los FPS de Chrome sin límite no cambiaban ni con la CPU frenada.
- **El freno solo afecta a la CPU.** La GPU es la del Mac de prueba, mucho más rápida que la de un móvil, así que estas cifras no garantizan 60 FPS en uno real.
- Había otros procesos pesados en el equipo durante la medición. Diferencias de unas décimas de milisegundo son ruido.

## Auditoría: qué era cuadrado en la v1.6

| Nivel | Elemento | Era | Ahora |
| --- | --- | --- | --- |
| Todos | Suelo | Un plano con textura de ruido | Malla ondulada, costra poligonal con rebordes y grietas (color y normal map), sal acumulada al pie de muros y rocas |
| Todos | Horizonte | Conos y cilindros sueltos, o nada | Dunas, agujas erosionadas y tres capas de mesetas con paralaje que se pierden en la bruma |
| Todos | Farolas, bidones, barandillas, cajas | Cajas y cilindros | Cuello de cisne, aros y abolladuras, tubo vencido, aristas gastadas con flejes |
| Salina | Muro perimetral (4 cajas) | Pared recta de 5 m | Acantilado con repisas, cárcavas y esquinas redondeadas |
| Salina | Bloques de sal (71 cajas) | Prismas rectos | Rocas erosionadas con estratos: 4 variantes, giro y tono al azar |
| Salina | Estación, escaleras y torre | Cajas y cilindros | Losa biselada con contrafuertes, peldaños gastados, depósito con vientre y aros |
| Salina | Naves (3) y contenedores (6) | Cajas lisas | Chapa ondulada con óxido, bóveda con nervios, bastidor y techo hundido |
| Salina | Piscinas, vallas, tuberías | Cajas y cilindros | Brocal de costra con rocas, postes torcidos con cable, bridas, caballetes en A y codos que se entierran |
| Refinería | Muros y portón | Cajas | Acantilado oscuro; jambas en talud y portón de chapa |
| Refinería | Depósitos, cintas, pórticos, naves | Cilindros y cajas | Depósitos con cúpula, costillas y escalera en espiral; banda combada sobre rodillos; arcos; bóvedas |
| Refinería | Vetas | Cubo luminoso con conos | Racimo de prismas sobre una roca |
| Cavernas | Paredes, techo y salientes | Cajas | Galería continua con panzas y estratos, bóveda irregular |
| Cavernas | Terrazas, pilar, repisa, pasarela | Cajas | Masas estratificadas fundidas con la pared; tablones combados |
| Cavernas | Estalactitas y pozas | Conos y cubos | Conos de goteo con anillos, rocas en el borde |
| Núcleo | Muro (24 cajas), pilares, techo | Cajas y cilindros | Columnas prismáticas, haces de prismas partidos, techo irregular |
| Arena y editor | Todas las cajas del JSON | Cajas | Roca, masa estratificada o losa según el tamaño de la caja |
| Misiones | Válvulas, compuerta, bases, munición | Cajas | Piezas torneadas y biseladas |

## Detalle de relleno

Piedras, cristales pequeños y hierba seca (esta solo a cielo abierto) van instanciados. Solo se dibuja lo que está a menos de 46 m (28 m en calidad baja) y se encoge antes de desaparecer. Los charcos de salmuera reflejan el cielo del entorno.

## Colisiones

- Todas las cajas de la v1.6 siguen en su sitio. Solo se añaden las que siguen las esquinas redondeadas del mapa y, en las Cavernas, el relleno entre terrazas y pared.
- Ese relleno corrige un fallo anterior: detrás de las terrazas quedaba un foso de 1 m y, tras la escalinata noroeste, un pozo del que solo se salía con el gancho.
- `tests/unit/scenery.test.js` comprueba en los 5 niveles que no falte ninguna colisión, que el jugador pueda volver al inicio desde cualquier sitio al que llegue andando y saltando, y que la IA tenga camino desde cada punto de aparición.

## Presupuesto por nivel (v1.7.0, sustituido por el de la v1.7.1)

| Calidad | Triángulos del nivel (sin sombras) | Mallas del nivel | Triángulos dibujados por fotograma, con sombras |
| --- | --- | --- | --- |
| Alta | ≤ 100 000 | ≤ 18 | ≤ 165 000 |
| Baja | ≤ 50 000 | ≤ 18 | ≤ 50 000 |

Las dos primeras columnas las comprueban las pruebas; la tercera se mide con `tools/escenario/capturar.mjs`.

## Rendimiento medido

Máximo de las 4 vistas fijas, sin enemigos, a 1280×720 en el Mac de prueba (Chrome, GPU por Metal). Con sincronización vertical son 60 FPS en las 4 vistas de los cinco niveles, en alta y en baja.

| Calidad | Nivel | Draw calls (antes → después) | Triángulos (antes → después) | FPS mín. sin límite (antes → después) |
| --- | --- | --- | --- | --- |
| Alta | Salina | 48 → 67 | 17,5k → 157,8k | 645 → 622 |
| Alta | Refinería | 36 → 54 | 13,9k → 142,9k | 641 → 631 |
| Alta | Cavernas | 53 → 65 | 10,0k → 85,9k | 637 → 628 |
| Alta | Núcleo | 33 → 35 | 5,3k → 44,7k | 646 → 641 |
| Alta | Arena | 28 → 37 | 3,0k → 43,3k | 646 → 621 |
| Baja | Salina | 25 → 37 | 9,8k → 45,6k | 734 → 735 |
| Baja | Refinería | 18 → 30 | 7,8k → 41,3k | 651 → 700 |
| Baja | Cavernas | 35 → 42 | 6,5k → 30,1k | 739 → 734 |
| Baja | Núcleo | 15 → 17 | 3,8k → 15,8k | 671 → 704 |
| Baja | Arena | 10 → 16 | 2,4k → 14,2k | 738 → 740 |

Los FPS sin límite apenas varían entre niveles, así que probablemente los limita el navegador y no la GPU: sirven para descartar una caída, no para medir el margen exacto. No se ha medido en un móvil físico; para móviles, la referencia es el presupuesto de la calidad baja.

## Repetir las capturas

```sh
npm run build
node tools/escenario/capturar.mjs despues dist            # capturas + FPS sin límite
node tools/escenario/capturar.mjs despues dist --vsync    # FPS con sincronización vertical
node tools/escenario/comparativa.mjs docs/escenario/comparativa.png 480 antes,despues
```
