# Escenario orgánico (v1.7.0 «Salina orgánica»)

Comparativa completa: [`comparativa.png`](comparativa.png). Capturas sueltas: `antes-<nivel>-<1…4>.jpg` (v1.6) y `despues-<nivel>-<1…4>.jpg` (v1.7), con la cámara en los mismos 4 puntos de cada nivel.

La paleta, el cielo, la niebla y las luces no cambian. Cambia la geometría.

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

## Presupuesto por nivel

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
