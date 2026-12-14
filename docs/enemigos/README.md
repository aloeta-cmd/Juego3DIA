# Cristálidos v1.6: rediseño de enemigos

![Hoja de concepto](concepto.png)

`concepto.png` se genera con el propio motor y la luz de la Salina: `npx vite` y abre `/Juego3DIA/tools/concepto/`. Muestra cada tipo antes (v1.5) y después (v1.6), de frente, de perfil y de espaldas.

## Capturas en partida

| Tipo      | Antes                    | Después                    |
| --------- | ------------------------ | -------------------------- |
| Esquirla  | ![](antes-esquirla.png)  | ![](despues-esquirla.png)  |
| Prisma    | ![](antes-prisma.png)    | ![](despues-prisma.png)    |
| Monolito  | ![](antes-monolito.png)  | ![](despues-monolito.png)  |
| Espejismo | ![](antes-espejismo.png) | ![](despues-espejismo.png) |
| Grupo     | ![](antes-grupo.png)     | ![](despues-grupo.png)     |

Golpe (destello y retroceso): `golpe-esquirla.png`, `golpe-monolito.png`. Muerte (disolución y partículas): `muerte-esquirla.png`, `muerte-monolito.png`.

## Diseño

| Tipo      | Silueta                                      | Paleta                  | Detalle emisivo                | Animación                                                        |
| --------- | -------------------------------------------- | ----------------------- | ------------------------------ | ---------------------------------------------------------------- |
| Esquirla  | insecto bajo y alargado, seis patas, espinas | frambuesa sobre ciruela | tres ojos ámbar                | trípodes alternos al correr; abre las patas y se lanza al morder |
| Prisma    | medusa: campana, corona y tentáculos         | cobalto                 | núcleo naranja bajo la campana | late; al apuntar se contrae y abre los tentáculos                |
| Monolito  | gólem encorvado de brazos largos             | basalto cálido          | visor, grieta y gema de magma  | balanceo al andar; alza los brazos para embestir y golpear       |
| Espejismo | huso de vidrio con máscara                   | lila translúcido        | ojos rasgados violeta          | fragmentos en órbita que se cierran al cargar el rayo            |

## Presupuesto y rendimiento

Cada enemigo es **una malla**: cuerpo y partes se fusionan con un atributo `aPart` y el shader aplica una matriz por parte. Son 2 draw calls (caparazón y brillo) más 1 de sombra, igual que en la v1.5.

| Tipo      | Triángulos (cerca) | Triángulos (lejos, > 36 m) | Draw calls |
| --------- | -----------------: | -------------------------: | ---------: |
| Esquirla  |                872 |                         45 |          2 |
| Prisma    |                686 |                         48 |          2 |
| Monolito  |                920 |                         40 |          2 |
| Espejismo |                424 |                         30 |          2 |

Escena de prueba: Salina con 12 enemigos (3 de cada tipo) a la vista, 1280×720, Chrome en un Mac (medido con `window.__perf()`).

| Calidad | Draw calls (antes → después) | Triángulos (antes → después) | FPS (antes → después) |
| ------- | ---------------------------: | ---------------------------: | --------------------: |
| Baja    |                      63 → 62 |                11,7k → 19,2k |               60 → 60 |
| Alta    |                     100 → 94 |                20,3k → 33,7k |               60 → 60 |

La prueba de humo de la misión final (calidad baja) sigue por debajo del presupuesto: 47 draw calls, 5,2k triángulos y 61 FPS.
