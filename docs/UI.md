# Interfaces de Salinar: referencias y principios (v1.6)

Mobbin es una biblioteca de pantallas de apps reales. La usamos para estudiar cómo resuelven las apps y juegos móviles premium las mismas pantallas que tiene Salinar: menú, pausa, ajustes, resultados, selector de misiones y HUD. De cada referencia tomamos **principios** (jerarquía, tipografía, botones, transiciones), no su aspecto. La identidad sigue siendo la de Salinar: ámbar y rosa sobre ciruela, cifras redondeadas y el cristal como icono.

Todas las referencias son de iOS.

## Referencias

### 1. Deezer: resultados de un juego musical

<https://mobbin.com/screens/03f4524c-58f4-43e8-8863-58b2cd9e6a97?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp>

- **Qué hace**: la puntuación ocupa el centro con una cifra enorme, debajo un chip con «tu mejor puntuación» y después el detalle. Al final hay dos acciones con jerarquía clara (una rellena y otra con contorno).
- **Qué tomamos**: en la pantalla de victoria o derrota, la puntuación es la protagonista: una cifra grande que sube de 0 a su valor (≈0,9 s, con frenada) y un chip «¡RÉCORD!» que aparece con un pequeño rebote, o «MEJOR» con la marca anterior. Tiempo, precisión y bajas pasan a ser datos de apoyo.

### 2. Peloton Strength+: entrenamiento en pausa

<https://mobbin.com/screens/c52d049e-9b0d-4bd4-a8f1-bf715f44cfec?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp>

- **Qué hace**: al pausar, el contenido se oscurece y se desenfoca, y queda una sola acción principal («Resume») muy por encima de la secundaria («End»). Se ve de un vistazo en qué punto te quedaste.
- **Qué tomamos**: la pausa ya no es una copia del menú. «Continuar» sigue siendo el único botón relleno y, a la derecha, una tarjeta dice dónde estás: el tiempo de misión en grande, el objetivo con su barra de progreso y el marcador (puntos, bajas, esquirlas). El fondo se desenfoca como antes.

### 3. Formula 1®: ajustes

<https://mobbin.com/screens/8f19e079-8cb4-481c-9864-e6d0d6d347a0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp>

- **Qué hace**: secciones con encabezados en mayúsculas y peso alto (AUDIO VOLUME, DISPLAY…) y filas de altura regular separadas por líneas finas. Cada control queda alineado a la derecha.
- **Qué tomamos**: encabezados de sección más marcados (GENERAL, SONIDO, CONTROL, ACCESIBILIDAD), filas de altura fija y controles alineados a la derecha. Además, siguiendo los ajustes de audio de **Ladder** (<https://mobbin.com/screens/18aae5d3-46cc-4c0b-bd8a-cb34b48abe2e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp>), cada deslizador muestra su valor (70 %, 1,25×, 90°) para no tener que adivinarlo.

### 4. WHOOP: actividad en directo

<https://mobbin.com/screens/78f85757-0fa6-4383-8937-f39e7757ce8b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp>

- **Qué hace**: una cifra dominante en el centro y tres métricas secundarias más pequeñas con su etiqueta en mayúsculas espaciadas. Las cifras usan ancho fijo, así que no «bailan» al cambiar cada segundo.
- **Qué tomamos**: el HUD ya seguía esta jerarquía (una cifra grande por tarjeta y etiquetas pequeñas en mayúsculas). Añadimos cifras de ancho fijo (`tabular-nums`) a vida, munición, puntos y tiempo, y el mismo estilo de etiquetas a las tarjetas de resultados y pausa.

### 5. The Atlantic Magazine: portada de juegos

<https://mobbin.com/screens/5c6e604d-2942-4a9f-92e1-e6d74a0f50bc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp>

- **Qué hace**: cada juego es una tarjeta grande con ilustración propia y el título en una tipografía con carácter. Las tarjetas se leen como objetos que se eligen.
- **Qué tomamos**: el selector de misiones ya usaba tarjetas ilustradas. Ahora entran de forma escalonada (40 ms entre una y otra) cada vez que se abre el menú, y el título de las desbloqueadas lleva una sombra suave para leerse sobre cualquier ilustración. Se respeta «reducir movimiento».

## Principios que aplicamos en todas las pantallas

1. **Una cifra o una acción protagonista por pantalla**: puntuación en resultados, tiempo en la pausa y «Jugar» o «Continuar» en el menú.
2. **Etiquetas pequeñas en mayúsculas espaciadas** sobre cifras grandes y redondeadas (`--font-display`), con cifras de ancho fijo.
3. **Una sola acción rellena**: el resto son botones de texto con icono.
4. **Transiciones cortas y con frenada** (`--ease`): entrada escalonada, cifra que sube y chip que rebota. Todas se desactivan con «reducir movimiento».

## Capturas antes y después

En `docs/ui/` (escritorio 1440×810 y móvil 844×390 con el prefijo `mob-`; en móvil no hay captura de victoria del «antes» porque la v1.5 no permitía forzarla desde el script):

| Pantalla | Antes                   | Después                   |
| -------- | ----------------------- | ------------------------- |
| Menú     | `antes-ui-menu.png`     | `despues-ui-menu.png`     |
| Ajustes  | `antes-ui-settings.png` | `despues-ui-settings.png` |
| Pausa    | `antes-ui-pause.png`    | `despues-ui-pause.png`    |
| Victoria | `antes-ui-victoria.png` | `despues-ui-victoria.png` |
| HUD      | `antes-ui-hud.png`      | `despues-ui-hud.png`      |
| Carga    | `antes-ui-loading.png`  | `despues-ui-loading.png`  |
