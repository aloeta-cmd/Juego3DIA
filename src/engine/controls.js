// Pantalla visual de controles: teclado y ratón, mando y táctil.
function keyboard() {
  const rows = [
    [
      ['Esc', 1.2, 'pausa'],
      ['1', 1, 'arma'],
      ['2', 1, 'arma'],
      ['3', 1, 'arma'],
    ],
    [
      ['Q', 1, 'arma'],
      ['W', 1, 'mov'],
      ['E', 1, 'usar'],
      ['R', 1, 'recarga'],
      ['', 1],
      ['', 1],
      ['', 1],
    ],
    [
      ['Shift', 1.6, 'correr'],
      ['A', 1, 'mov'],
      ['S', 1, 'mov'],
      ['D', 1, 'mov'],
      ['G', 1, 'gancho'],
      ['H', 1, 'foto'],
    ],
    [
      ['C', 1, 'agachar'],
      ['', 1],
      ['Espacio', 4, 'saltar'],
    ],
  ];
  const kb = rows
    .map(
      r =>
        `<div class="krow">${r.map(([k, w, c]) => (k ? `<span class="k ${c || ''}" style="--w:${w}">${k}</span>` : `<span class="k blank" style="--w:${w}"></span>`)).join('')}</div>`,
    )
    .join('');
  return `<div class="cgrid">
    <div class="kb">${kb}
      <div class="mouse"><div class="mb l">●</div><div class="mb r">●</div><div class="wheel"></div></div>
    </div>
    <ul class="legend">
      <li><i class="mov"></i>Moverse</li><li><i class="correr"></i>Correr</li><li><i class="saltar"></i>Saltar</li><li><i class="agachar"></i>Agacharse</li>
      <li><i class="recarga"></i>Recargar</li><li><i class="usar"></i>Usar</li><li><i class="arma"></i>Cambiar de arma (también la rueda)</li>
      <li><i class="gancho"></i>Gancho (también clic derecho)</li><li><i class="pausa"></i>Pausa</li>
      <li><i class="fire"></i>Clic izquierdo: disparar · Ratón: apuntar</li><li><i class="foto"></i>Modo foto: ocultar ayuda</li>
    </ul></div>`;
}

function gamepad() {
  const lab = (x, y, t, anchor = 'start') => `<text x="${x}" y="${y}" text-anchor="${anchor}">${t}</text>`;
  return `<svg class="pad" viewBox="0 0 520 260" role="img" aria-label="Mando">
    <path d="M150 70 h220 q60 0 80 60 l25 80 q10 40 -30 40 q-25 0 -45 -40 l-15 -25 h-250 l-15 25 q-20 40 -45 40 q-40 0 -30 -40 l25 -80 q20 -60 80 -60z" class="body"/>
    <rect x="135" y="40" width="70" height="18" rx="8" class="sh"/><rect x="315" y="40" width="70" height="18" rx="8" class="sh"/>
    <rect x="140" y="18" width="60" height="18" rx="8" class="tr"/><rect x="320" y="18" width="60" height="18" rx="8" class="tr"/>
    <circle cx="165" cy="120" r="24" class="stick"/><circle cx="315" cy="175" r="24" class="stick"/>
    <rect x="200" y="165" width="40" height="14" class="dpad"/><rect x="213" y="152" width="14" height="40" class="dpad"/>
    <circle cx="370" cy="100" r="11" class="b y"/><circle cx="395" cy="122" r="11" class="b b2"/><circle cx="345" cy="122" r="11" class="b x"/><circle cx="370" cy="144" r="11" class="b a"/>
    <rect x="285" y="112" width="18" height="10" rx="4" class="dpad"/>
    ${lab(130, 14, 'LT: correr', 'end')}${lab(390, 14, 'RT: disparar')}
    ${lab(130, 52, 'LB: arma anterior', 'end')}${lab(390, 52, 'RB: gancho')}
    ${lab(165, 162, 'Stick izq.: moverse · pulsar: correr', 'middle')}
    ${lab(410, 98, 'Y: siguiente arma')}${lab(410, 126, 'B: agacharse')}${lab(390, 160, 'A: saltar')}
    ${lab(330, 214, 'Stick der.: apuntar', 'middle')}${lab(220, 214, 'Cruceta ↑: usar', 'middle')}
    ${lab(294, 104, 'Start: pausa', 'middle')}${lab(250, 245, 'X: recargar (mantener: usar)', 'middle')}
  </svg>`;
}

function touch() {
  return `<div class="phone"><div class="screen">
    <div class="stick-mock"><span>Joystick: moverse</span></div>
    <div class="drag-mock">Arrastra aquí para apuntar</div>
    <div class="tbtn fire">◎<small>Disparar</small></div><div class="tbtn jump">⤒<small>Saltar</small></div>
    <div class="tbtn reload">↻<small>Recargar</small></div><div class="tbtn sprint">»<small>Correr</small></div>
    <div class="tbtn crouch">⌄<small>Agacharse</small></div><div class="tbtn switch">⇄<small>Arma</small></div>
    <div class="tbtn hook">⤴<small>Gancho</small></div><div class="tbtn pause">❚❚<small>Pausa</small></div>
  </div></div>
  <p class="cnote">El botón «Usar» aparece junto a los objetivos. Empujar el joystick a fondo hacia delante también hace correr.</p>`;
}

export function renderControls(root, tab = 'kb', onTab) {
  const tabs = [
    ['kb', 'Teclado y ratón'],
    ['pad', 'Mando'],
    ['touch', 'Táctil'],
  ];
  root.innerHTML = `<div class="shop-head"><span>CONTROLES</span></div>
    <div class="wtabs">${tabs.map(([id, n]) => `<button class="wtab${id === tab ? ' sel' : ''}" data-ctab="${id}">${n}</button>`).join('')}</div>
    <div class="cbody">${tab === 'kb' ? keyboard() : tab === 'pad' ? gamepad() : touch()}</div>`;
  root.querySelectorAll('[data-ctab]').forEach(b => (b.onclick = () => onTab(b.dataset.ctab)));
}
