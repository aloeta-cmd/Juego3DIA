// Idioma: el juego está escrito en español; aquí se traduce al inglés en los
// puntos de salida (HUD, menús, avisos y DOM). Textos fijos por tabla y
// textos con números por patrones.
let lang = 'es';
export const getLang = () => lang;
export function setLang(l) { lang = l === 'en' ? 'en' : 'es'; document.documentElement.lang = lang; }

const EN = {
  // menú y overlay
  'Jugar': 'Play', 'Continuar': 'Continue', 'Reiniciar': 'Restart', 'Ajustes': 'Settings', 'Taller': 'Workshop', 'Historia': 'Story',
  'Logros': 'Achievements', 'Modo foto': 'Photo mode', 'Jugar otra vez': 'Play again', 'Reintentar': 'Retry', 'Siguiente misión': 'Next mission',
  'Cerrar': 'Close', 'Ver créditos': 'Roll credits', 'Volver al menú': 'Back to menu', 'Controles': 'Controls',
  'La salina despertó. Los Cristálidos no quieren visitas.': 'The salt flats have awoken. The Crystallids want no visitors.',
  'PAUSA': 'PAUSED', 'EXTRAÍDO': 'EXTRACTED', 'DISUELTO': 'DISSOLVED', 'VICTORIA': 'VICTORY', 'FIN DE LA RACHA': 'RUN OVER',
  'La sal reclama otra silueta.': 'The salt claims another silhouette.',
  'Dificultad': 'Difficulty', 'Fácil': 'Easy', 'Normal': 'Normal', 'Difícil': 'Hard',
  'TIEMPO': 'TIME', 'PRECISIÓN': 'ACCURACY', 'BAJAS': 'KILLS', 'PUNTOS': 'POINTS', '¡RÉCORD!': 'NEW RECORD!',
  'Rango: Cristal Puro': 'Rank: Pure Crystal', 'Rango: Salinero Veterano': 'Rank: Veteran Saltworker', 'Rango: Superviviente': 'Rank: Survivor',
  'Completa la misión anterior para desbloquearla': 'Complete the previous mission to unlock it',
  'No se pudo capturar el ratón. Espera un segundo y vuelve a hacer clic.': 'Could not capture the mouse. Wait a second and click again.',
  'Gira el teléfono a horizontal y vuelve a tocar Jugar.': 'Turn your phone to landscape and tap Play again.',
  'Gira tu teléfono para jugar en horizontal': 'Turn your phone to play in landscape',
  'Nueva versión disponible': 'New version available', 'Recargar': 'Reload',
  // misiones (tarjetas)
  'Operación Salmuera': 'Operation Brine', 'La salina al atardecer': 'The salt flats at sunset',
  'Tormenta en la Refinería': 'Storm at the Refinery', 'La refinería, de noche y en plena tormenta de sal': 'The refinery at night, in the middle of a salt storm',
  'Cavernas de Salmuera': 'Brine Caverns', 'Bajo la salina: terrazas, agua salada y el gancho de cristal': 'Beneath the salt flats: terraces, brine and the crystal hook',
  'El Corazón Primordial': 'The Primordial Heart', 'La cámara de cristal vivo. Final de la campaña': 'The living crystal chamber. Campaign finale',
  'Oleadas infinitas': 'Endless Waves', 'La salina sin fin: ¿hasta qué oleada llegas?': 'Endless salt flats: how far can you go?',
  // ayuda
  'WASD moverse · Ratón apuntar · Clic disparar · Espacio saltar · Shift correr · R recargar · 1-3/rueda/Q armas · C agacharse · E usar · Clic der./G gancho · Esc pausa':
    'WASD move · Mouse aim · Click shoot · Space jump · Shift sprint · R reload · 1-3/wheel/Q weapons · C crouch · E use · Right click/G hook · Esc pause',
  'Joystick izquierdo moverse · Arrastra a la derecha para apuntar · ◎ disparar': 'Left stick move · Drag on the right to aim · ◎ shoot',
  'Stick izq. moverse · Stick der. apuntar · RT disparar · A saltar · X recargar (mantener: usar) · B agacharse · Y/LB armas · RB gancho · LT correr · Start pausa':
    'Left stick move · Right stick aim · RT shoot · A jump · X reload (hold: use) · B crouch · Y/LB weapons · RB hook · LT sprint · Start pause',
  'MODO FOTO · WASD/stick mover · ratón/arrastrar mirar · E/Q subir/bajar · Shift rápido · H ocultar ayuda · Esc/Start/❚❚ salir':
    'PHOTO MODE · WASD/stick move · mouse/drag look · E/Q up/down · Shift fast · H hide help · Esc/Start/❚❚ exit',
  // ajustes
  'Calidad': 'Quality', 'Automática': 'Automatic', 'Baja': 'Low', 'Media': 'Medium', 'Alta': 'High', 'Idioma': 'Language',
  'Sensibilidad ratón': 'Mouse sensitivity', 'Sensibilidad táctil': 'Touch sensitivity', 'Sensibilidad mando': 'Gamepad sensitivity',
  'Campo de visión (FOV)': 'Field of view (FOV)', 'Asistencia de apuntado (táctil y mando)': 'Aim assist (touch and gamepad)',
  'Invertir eje Y': 'Invert Y axis', 'Volumen': 'Volume', 'Música': 'Music', 'Números de daño': 'Damage numbers', 'Mostrar FPS': 'Show FPS',
  'Accesibilidad': 'Accessibility', 'Reducir movimiento (sin balanceo ni temblor)': 'Reduce motion (no bobbing or shake)',
  'Mira de alto contraste': 'High-contrast crosshair', 'Tamaño del HUD': 'HUD size',
  // HUD
  'OBJETIVO': 'OBJECTIVE', 'Mantén para activar': 'Hold to activate', 'R · Recargar': 'R · Reload', 'X · Recargar': 'X · Reload', 'Recargar ↻': 'Reload ↻',
  'Fusil Ámbar': 'Amber Rifle', 'Rociadora de Sal': 'Salt Sprayer', 'Lanzacargas Cristalino': 'Crystal Charge Launcher',
  '+30 salud': '+30 health', '+ munición': '+ ammo', '¡Arma nueva junto a la válvula!': 'New weapon next to the valve!',
  'Cargas que estallan en área · tecla 3': 'Charges that burst in an area · key 3',
  'Suministros: munición para todas las armas': 'Supplies: ammo for every weapon',
  'Misión cumplida': 'Mission complete', 'Campaña completada': 'Campaign complete',
  '¡Salta!': 'Jump!', '¡Agáchate!': 'Crouch!', '¡Rayo doble!': 'Double beam!',
  // misión 1
  'Activa las válvulas de bombeo': 'Activate the pump valves', 'Defiende la estación de bombeo': 'Defend the pumping station',
  'Destruye el Corazón de Salmuera': 'Destroy the Brine Heart', 'Llega a la extracción': 'Reach the extraction point',
  'Quédate en la plataforma central mientras carga': 'Stay on the central platform while it charges',
  'Rompe sus cristales escudo y luego el núcleo': 'Break its shield crystals, then the core', 'Corre a la zona verde del sur': 'Run to the green zone in the south',
  '¡Vuelve a la plataforma!': 'Get back on the platform!', 'Núcleo expuesto': 'Core exposed',
  'Válvula': 'Valve', 'Defender': 'Defend', 'Corazón': 'Heart', 'Extracción': 'Extraction', 'Válvulas': 'Valves', 'Defensa': 'Defense',
  'Corazón de Salmuera': 'Brine Heart', 'CORAZÓN DE SALMUERA': 'BRINE HEART', 'Completa': 'Complete',
  'Válvula oeste activada': 'West valve activated', 'Válvula este activada': 'East valve activated', 'Válvula norte activada': 'North valve activated',
  '¡Inmune! Rompe primero los cristales escudo': 'Immune! Break the shield crystals first', '¡Escudos rotos! Dispara al núcleo': 'Shields down! Shoot the core',
  'La salina vuelve a bombear. Los Cristálidos se resquebrajan.': 'The salt works pump again. The Crystallids crack apart.',
  // misión 2
  'Recupera las celdas de tormenta': 'Recover the storm cells', 'Hay 4 repartidas por la refinería. La tormenta reduce la visibilidad': 'There are 4 around the refinery. The storm reduces visibility',
  'Destruye las colmenas de cristal': 'Destroy the crystal hives', 'Mientras sigan en pie, seguirán pariendo Esquirlas': 'While they stand, they keep spawning Shards',
  'Enciende el faro': 'Light the beacon', 'Resiste': 'Hold out', 'El faro necesita tiempo para partir la tormenta': 'The beacon needs time to break the storm',
  'Derrota al Coloso de Sal': 'Defeat the Salt Colossus', 'Salta su onda de choque. Rompe sus ampollas y luego el núcleo': 'Jump its shockwave. Break its blisters, then the core',
  'Escapa por el portón norte': 'Escape through the north gate', 'La salida está abierta': 'The exit is open',
  'Resiste la tormenta': 'Weather the storm', 'Sube a la torre central': 'Climb the central tower', 'Mantén pulsado junto al faro': 'Hold next to the beacon',
  'Celda': 'Cell', 'Colmena': 'Hive', 'Faro': 'Beacon', 'Resistir': 'Hold', 'Coloso': 'Colossus', 'Salida': 'Exit',
  'Celdas de tormenta': 'Storm cells', 'Colmenas': 'Hives', 'Resistencia': 'Holdout', 'Coloso de Sal': 'Salt Colossus', 'Escape': 'Escape', 'COLOSO DE SAL': 'SALT COLOSSUS',
  'Colmena destruida': 'Hive destroyed', '¡El destello del faro barre la refinería!': 'The beacon flash sweeps the refinery!',
  '¡Inmune! Rompe las ampollas de cristal (hombros y nuca)': 'Immune! Break the crystal blisters (shoulders and neck)', '¡Núcleo expuesto! Dispara al pecho': 'Core exposed! Shoot the chest',
  'El faro parte la tormenta. El Coloso es ahora un montón de sal.': 'The beacon splits the storm. The Colossus is now a pile of salt.',
  // misión 3
  'Activa los cristales de eco': 'Activate the echo crystals', 'Abre la compuerta': 'Open the sluice gate', 'Derrota a la Geoda Madre': 'Defeat the Mother Geode',
  'Sube a la repisa de salida': 'Climb to the exit ledge', 'Engánchate al anclaje sobre el muro norte': 'Hook onto the anchor above the north wall',
  'Solo es vulnerable abierta. Salta o agáchate ante su rayo': 'Only vulnerable when open. Jump or crouch under its beam',
  'Terraza alta del noreste': 'High terrace in the northeast', 'Vaciando la caverna…': 'Draining the cavern…', 'La caverna se está vaciando…': 'The cavern is draining…',
  '¡Está abierta! Dispara al ojo': "It's open! Shoot the eye", 'Espera a que se abra': 'Wait for it to open', 'Está cerrada: espera a que se abra': "It's closed: wait for it to open",
  'Eco': 'Echo', 'Compuerta': 'Sluice', 'Geoda': 'Geode', 'Cristales de eco': 'Echo crystals', 'Geoda Madre': 'Mother Geode', 'LA GEODA MADRE': 'THE MOTHER GEODE',
  'La Geoda calla. El eco de la caverna por fin se apaga.': 'The Geode falls silent. The cavern echo finally fades.',
  // misión 4
  'Rompe los 4 sellos': 'Break the 4 seals', 'Alimentan a la Soberana. Mientras sigan en pie, es intocable': 'They feed the Sovereign. While they stand, she is untouchable',
  'Derrota a la Soberana de Sal': 'Defeat the Salt Sovereign', 'Solo puedes herirla cuando desciende y expone su corazón': 'You can only hurt her when she descends and exposes her heart',
  '¡Escapa del derrumbe!': 'Escape the collapse!', 'Rompe los sellos': 'Break the seals', '¡Corazón expuesto!': 'Heart exposed!',
  'Sello': 'Seal', 'Soberana': 'Sovereign', 'Sellos': 'Seals', 'Soberana de Sal': 'Salt Sovereign', 'Huida': 'Escape', 'LA SOBERANA DE SAL': 'THE SALT SOVEREIGN',
  'La caverna se derrumbó': 'The cavern collapsed', 'Su coraza es impenetrable: espera a que descienda': 'Her shell is impenetrable: wait for her to descend',
  '¡La Soberana se enfurece!': 'The Sovereign is enraged!', 'Rayos giratorios: salta o agáchate': 'Spinning beams: jump or crouch',
  'Ondas de choque: salta para esquivarlas': 'Shockwaves: jump to dodge them', '¡Ahora! Dispara a su corazón': 'Now! Shoot her heart',
  'El Corazón Primordial se apaga. La salina vuelve a ser solo sal.': 'The Primordial Heart goes dark. The salt flats are only salt again.',
  // oleadas
  'Oleada de élite': 'Elite wave', '¡Un Coloso de Sal se alza!': 'A Salt Colossus rises!',
  // taller
  'TALLER': 'WORKSHOP', 'Cargador': 'Magazine', 'Cadencia': 'Fire rate', 'Daño': 'Damage', 'Precisión': 'Accuracy', 'MÁX': 'MAX', 'Equipar': 'Equip', 'Equipada': 'Equipped',
  '+20% de capacidad por nivel': '+20% capacity per level', '+10% de disparos por segundo': '+10% shots per second', '+10% de daño por nivel': '+10% damage per level',
  '-15% de dispersión (lanzador: +10% de radio)': '-15% spread (launcher: +10% radius)',
  'Piel de sal': 'Salt Skin', '+25 de salud máxima': '+25 max health', 'Manos rápidas': 'Quick Hands', 'Recargas un 30% más rápido': 'Reload 30% faster',
  'Buscador de botín': 'Scavenger', 'Los enemigos sueltan un 50% más de botín': 'Enemies drop 50% more loot', 'Sed cristalina': 'Crystal Thirst',
  'Cada baja te cura 4 de salud': 'Each kill heals 4 health', 'Pies ligeros': 'Light Feet', '+12% de velocidad de movimiento': '+12% movement speed',
  // logros
  'LOGROS': 'ACHIEVEMENTS', 'bajas': 'kills', 'precisión': 'accuracy', 'jugado': 'played', 'partidas': 'runs', 'caídas': 'deaths', 'mejor oleada': 'best wave',
  'Primera grieta': 'First Crack', 'Rompe tu primer Cristálido': 'Break your first Crystallid', 'Centenar': 'Century', '100 bajas en total': '100 total kills',
  'Picadora de sal': 'Salt Grinder', '1000 bajas en total': '1000 total kills', 'Al núcleo': 'Right to the Core', '100 impactos críticos': '100 critical hits',
  'Racimo': 'Cluster', 'Rompe 3 enemigos con una sola carga cristalina': 'Break 3 enemies with a single crystal charge',
  'Bombas en marcha': 'Pumps Running', 'Completa «Operación Salmuera»': 'Complete “Operation Brine”', 'Ojo de la tormenta': 'Eye of the Storm',
  'Completa «Tormenta en la Refinería»': 'Complete “Storm at the Refinery”', 'Eco apagado': 'Silenced Echo', 'Completa «Cavernas de Salmuera»': 'Complete “Brine Caverns”',
  'Corazón roto': 'Broken Heart', 'Termina la campaña': 'Finish the campaign', 'Sal gruesa': 'Coarse Salt', 'Completa una misión en Difícil': 'Complete a mission on Hard',
  'Casi sin rasguños': 'Barely a Scratch', 'Completa una misión recibiendo menos de 50 de daño': 'Complete a mission taking less than 50 damage',
  'Pulso firme': 'Steady Hand', 'Completa una misión con un 60% de precisión': 'Complete a mission with 60% accuracy',
  'Contrarreloj': 'Time Trial', 'Completa «Operación Salmuera» en menos de 6 minutos': 'Complete “Operation Brine” in under 6 minutes',
  'Marea alta': 'High Tide', 'Llega a la oleada 10 en Oleadas infinitas': 'Reach wave 10 in Endless Waves', 'Trapecista': 'Trapeze Artist',
  'Usa el gancho de cristal 25 veces': 'Use the crystal hook 25 times', 'Manitas': 'Handy', 'Compra 10 mejoras o ventajas en el Taller': 'Buy 10 upgrades or perks in the Workshop',
  'Cazajefes': 'Boss Hunter', 'Derrota a los cuatro grandes jefes': 'Defeat the four great bosses',
  // historia y créditos
  'I. La salina despierta': 'I. The Salt Flats Awaken', 'II. Tormenta en la refinería': 'II. Storm at the Refinery', 'III. Bajo la sal': 'III. Beneath the Salt',
  'IV. El Corazón Primordial': 'IV. The Primordial Heart', 'Epílogo': 'Epilogue',
  'Durante siglos, la salina de Arenal Rosa solo dio sal: blanca, quieta, obediente.': 'For centuries, the Arenal Rosa salt flats gave nothing but salt: white, still, obedient.',
  'Hasta la noche en que las pilas de cristal empezaron a moverse. Ahora caminan, flotan y vigilan. Los llamamos Cristálidos.': 'Until the night the crystal piles began to move. Now they walk, float and watch. We call them Crystallids.',
  'Las bombas están paradas y el agua sube. Si la salmuera se desborda, el valle entero se cristalizará. Alguien tiene que volver a encenderlas.': 'The pumps have stopped and the water is rising. If the brine overflows, the whole valley will crystallize. Someone has to start them again.',
  'Con las bombas en marcha, los Cristálidos se retiraron hacia el norte, hacia la vieja refinería.': 'With the pumps running, the Crystallids retreated north, to the old refinery.',
  'Allí estalló una tormenta de sal que no aparece en ningún radar. Entre relámpagos se distingue una silueta enorme, hecha de bloques.': 'A salt storm broke out there that no radar can see. Between lightning flashes, a huge silhouette made of blocks can be seen.',
  'El faro de la torre puede partir la tormenta. Necesita energía: las celdas siguen dentro, en algún lugar.': 'The tower beacon can split the storm. It needs power: the cells are still inside, somewhere.',
  'Cuando el faro barrió la tormenta, su luz reveló algo: grietas que respiran bajo la refinería.': 'When the beacon swept the storm away, its light revealed something: cracks breathing beneath the refinery.',
  'Las cavernas de salmuera laten como un eco. Algo grande canta ahí abajo y los Cristálidos responden.': 'The brine caverns pulse like an echo. Something big sings down there, and the Crystallids answer.',
  'Lleva el gancho de cristal. Las paredes son altas y el agua no perdona.': 'Bring the crystal hook. The walls are high and the water is unforgiving.',
  'La Geoda era solo una guardiana. Su silencio abrió el último pasaje: una cámara de cristal vivo en lo más hondo de la salina.': 'The Geode was only a guardian. Its silence opened the last passage: a chamber of living crystal deep beneath the salt flats.',
  'En el centro flota la Soberana de Sal, la que despertó a todos los demás.': 'In the middle floats the Salt Sovereign, the one who woke all the others.',
  'Rompe sus sellos. Rompe su corazón. Y después, corre: la caverna no sobrevivirá sin ella.': 'Break her seals. Break her heart. Then run: the cavern will not survive without her.',
  'Al amanecer, las pilas de sal vuelven a ser solo sal.': 'At dawn, the salt piles are only salt again.',
  'Las bombas zumban, el faro gira y bajo tierra el cristal duerme otra vez.': 'The pumps hum, the beacon turns, and underground the crystal sleeps once more.',
  'Nadie en el valle sabrá lo cerca que estuvo. Tú sí.': 'No one in the valley will know how close it was. You will.',
  'Diseño, código, arte y sonido': 'Design, code, art and sound', 'Generados por código con three.js y Web Audio': 'Generated in code with three.js and Web Audio',
  'Motor 3D': '3D engine', 'three.js (licencia MIT)': 'three.js (MIT license)', 'vite-plugin-pwa y Workbox (licencia MIT)': 'vite-plugin-pwa and Workbox (MIT license)',
  'Herramientas': 'Tools', 'Desarrollo': 'Development', 'Claude (Anthropic) con la dirección del equipo de Juego3DIA': 'Claude (Anthropic) directed by the Juego3DIA team',
  'Gracias por jugar': 'Thanks for playing',
  // controles
  'Teclado y ratón': 'Keyboard and mouse', 'Mando': 'Gamepad', 'Táctil': 'Touch', 'CONTROLES': 'CONTROLS', 'Espacio': 'Space',
  'Moverse': 'Move', 'Correr': 'Sprint', 'Saltar': 'Jump', 'Agacharse': 'Crouch', 'Usar': 'Use', 'Pausa': 'Pause', 'Disparar': 'Shoot',
  'Cambiar de arma (también la rueda)': 'Switch weapon (also the wheel)', 'Gancho (también clic derecho)': 'Hook (also right click)',
  'Clic izquierdo: disparar · Ratón: apuntar': 'Left click: shoot · Mouse: aim', 'Modo foto: ocultar ayuda': 'Photo mode: hide help',
  'LT: correr': 'LT: sprint', 'RT: disparar': 'RT: shoot', 'LB: arma anterior': 'LB: previous weapon', 'RB: gancho': 'RB: hook',
  'Stick izq.: moverse · pulsar: correr': 'Left stick: move · click: sprint', 'Y: siguiente arma': 'Y: next weapon', 'B: agacharse': 'B: crouch',
  'A: saltar': 'A: jump', 'Stick der.: apuntar': 'Right stick: aim', 'Cruceta ↑: usar': 'D-pad ↑: use', 'Start: pausa': 'Start: pause',
  'X: recargar (mantener: usar)': 'X: reload (hold: use)', 'Joystick: moverse': 'Joystick: move', 'Arrastra aquí para apuntar': 'Drag here to aim',
  'Arma': 'Weapon', 'Gancho': 'Hook', 'Cambiar arma': 'Switch weapon',
  'El botón «Usar» aparece junto a los objetivos. Empujar el joystick a fondo hacia delante también hace correr.': 'The “Use” button appears near objectives. Pushing the joystick fully forward also sprints.',
};

// Textos con partes variables: [expresión, traducción con $1, $2...]
const PATTERNS = [
  [/^(\d+) \/ 3 activadas$/, '$1 / 3 activated'], [/^(\d+) \/ 3 activados$/, '$1 / 3 activated'], [/^(\d+) \/ 4 recuperadas$/, '$1 / 4 recovered'],
  [/^(\d+) \/ 3 destruidas$/, '$1 / 3 destroyed'], [/^(\d+) \/ 4 rotos$/, '$1 / 4 broken'], [/^Cargando… (\d+)%$/, 'Charging… $1%'],
  [/^Cristales escudo: (\d+)$/, 'Shield crystals: $1'], [/^Ampollas: (\d+)$/, 'Blisters: $1'], [/^Fase (\d) de 3$/, 'Phase $1 of 3'],
  [/^(\d+) s$/, '$1 s'], [/^(\d+) m$/, '$1 m'], [/^Oleada (\d+)$/, 'Wave $1'], [/^(\d+) enemigos restantes$/, '$1 enemies left'],
  [/^Empieza en (\d+) s$/, 'Starts in $1 s'], [/^(\d+) Cristálidos$/, '$1 Crystallids'], [/^Oleada (\d+) superada · \+(\d+) ◆$/, 'Wave $1 cleared · +$2 ◆'],
  [/^Celda recuperada \((\d)\/4\)$/, 'Cell recovered ($1/4)'], [/^Cristal de eco activado \((\d)\/3\)$/, 'Echo crystal activated ($1/3)'], [/^Sello roto \((\d)\/4\)$/, 'Seal broken ($1/4)'],
  [/^\+(\d+) ◆ esquirlas$/, '+$1 ◆ shards'], [/^★ Logro desbloqueado: (.+)$/, (m, a) => `★ Achievement unlocked: ${tr(a)}`],
  [/^Taller ◆ (\d+)$/, 'Workshop ◆ $1'], [/^Logros (\d+)\/(\d+)$/, 'Achievements $1/$2'], [/^◆ (\d+) esquirlas$/, '◆ $1 shards'],
  [/^Récords — (.+)$/, (m, a) => `Records — ${a.replace(/Fácil/g, 'Easy').replace(/Difícil/g, 'Hard').replace(/oleada/g, 'wave')}`],
  [/^Mejor resultado: ([\d.]+) puntos \((misión cumplida|caído)\)$/, (m, a, b) => `Best result: ${a} points (${b === 'caído' ? 'fell' : 'mission complete'})`],
  [/^Caíste en la fase: (.+)$/, (m, a) => `You fell during: ${tr(a)}`], [/^Llegaste a la oleada (\d+)$/, 'You reached wave $1'],
  [/^\+(\d+) ◆ esquirlas \(incl\. (\d+) por completarla\)$/, '+$1 ◆ shards (incl. $2 for completing it)'],
  [/^Ventajas \(equipa hasta (\d)\)$/, 'Perks (equip up to $1)'], [/^Calidad actual: (\w+) · resolución ([\d.]+)x$/, (m, q, r) => `Current quality: ${tr(q[0].toUpperCase() + q.slice(1))} · resolution ${r}x`],
  [/^(\d+) min$/, '$1 min'], [/^(\d+) h (\d+) min$/, '$1 h $2 min'],
  [/^Encuentra las 3 válvulas en las naves y mantén (.+)$/, (m, k) => `Find the 3 valves in the sheds and hold ${k === 'Usar' ? 'Use' : k}`],
  [/^Sube a la torre central y mantén (.+)$/, (m, k) => `Climb the central tower and hold ${k === 'Usar' ? 'Use' : k}`],
  [/^En la terraza más alta, al noreste\. Mantén (.+)$/, (m, k) => `On the highest terrace, to the northeast. Hold ${k === 'Usar' ? 'Use' : k}`],
  [/^Usa el gancho \((.+)\) en los anclajes brillantes para subir$/, (m, k) => `Use the hook (${hookEn(k)}) on the glowing anchors to climb`],
  [/^Engánchate \((.+)\) al anclaje sobre la repisa norte$/, (m, k) => `Hook (${hookEn(k)}) onto the anchor above the north ledge`],
  [/^(\d+\.|∞|🔒) (.+)$/, (m, a, b) => `${a} ${tr(b)}`],
  [/^(.+) · (\d+) m$/, (m, a, d) => `${tr(a)} · ${d} m`],
  [/^(.+) · (.+)$/, (m, a, b) => (EN[a] || EN[b] ? `${tr(a)} · ${tr(b)}` : m)],
];
const hookEn = k => k === 'clic derecho o G' ? 'right click or G' : k === 'el botón de gancho' ? 'the hook button' : k;

/** Traduce un texto del juego al idioma actual. */
export function tr(s) {
  if (lang === 'es' || s == null || s === '') return s;
  const str = String(s);
  const key = str.trim();
  if (EN[key]) return str.replace(key, EN[key]);
  for (const [re, rep] of PATTERNS) {
    if (re.test(key)) return str.replace(key, key.replace(re, rep));
  }
  return str;
}

// Traducción del DOM: se guarda el texto original (español) de cada nodo.
const originals = new WeakMap();
let observer = null;
/** En inglés, traduce también el texto que el código vaya escribiendo en el DOM. */
export function watchDOM(on) {
  observer?.disconnect();
  observer = null;
  if (!on) return;
  observer = new MutationObserver(muts => {
    for (const m of muts) {
      const t = m.type === 'characterData' ? m.target.parentElement : m.target;
      if (t && !t.closest('#hud, #markers')) translateDOM(t);
    }
  });
  observer.observe(document.body, { childList: true, characterData: true, subtree: true });
}

export function translateDOM(root) {
  if (!root) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) {
    if (!n.nodeValue.trim()) continue;
    const p = n.parentElement;
    if (p && (p.tagName === 'SCRIPT' || p.tagName === 'STYLE' || p.closest('#hud') && !p.closest('#objective .label, #use-prompt, #boss-bar .name, #reload-hint, #score-box small'))) continue;
    let rec = originals.get(n);
    // si el código cambió el texto (en español), ese valor pasa a ser el original
    if (!rec || (n.nodeValue !== rec.orig && n.nodeValue !== rec.set)) { rec = { orig: n.nodeValue, set: n.nodeValue }; originals.set(n, rec); }
    const t = lang === 'es' ? rec.orig : tr(rec.orig);
    rec.set = t;
    if (n.nodeValue !== t) n.nodeValue = t;
  }
  for (const el of root.querySelectorAll ? root.querySelectorAll('[aria-label]') : []) {
    if (!el.dataset.ariaEs) el.dataset.ariaEs = el.getAttribute('aria-label');
    el.setAttribute('aria-label', tr(el.dataset.ariaEs));
  }
}
