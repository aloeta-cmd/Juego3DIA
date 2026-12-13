// Historia breve de la campaña: textos e ilustraciones dibujadas por código.
import { mulberry32 } from './builder.js';

export const STORY = {
  salina: {
    title: 'I. La salina despierta',
    text: [
      'Durante siglos, la salina de Arenal Rosa solo dio sal: blanca, quieta, obediente.',
      'Hasta la noche en que las pilas de cristal empezaron a moverse. Ahora caminan, flotan y vigilan. Los llamamos Cristálidos.',
      'Las bombas están paradas y el agua sube. Si la salmuera se desborda, el valle entero se cristalizará. Alguien tiene que volver a encenderlas.',
    ],
    art: 'sunset',
  },
  refineria: {
    title: 'II. Tormenta en la refinería',
    text: [
      'Con las bombas en marcha, los Cristálidos se retiraron hacia el norte, hacia la vieja refinería.',
      'Allí estalló una tormenta de sal que no aparece en ningún radar. Entre relámpagos se distingue una silueta enorme, hecha de bloques.',
      'El faro de la torre puede partir la tormenta. Necesita energía: las celdas siguen dentro, en algún lugar.',
    ],
    art: 'storm',
  },
  cavernas: {
    title: 'III. Bajo la sal',
    text: [
      'Cuando el faro barrió la tormenta, su luz reveló algo: grietas que respiran bajo la refinería.',
      'Las cavernas de salmuera laten como un eco. Algo grande canta ahí abajo y los Cristálidos responden.',
      'Lleva el gancho de cristal. Las paredes son altas y el agua no perdona.',
    ],
    art: 'cave',
  },
  nucleo: {
    title: 'IV. El Corazón Primordial',
    text: [
      'La Geoda era solo una guardiana. Su silencio abrió el último pasaje: una cámara de cristal vivo en lo más hondo de la salina.',
      'En el centro flota la Soberana de Sal, la que despertó a todos los demás.',
      'Rompe sus sellos. Rompe su corazón. Y después, corre: la caverna no sobrevivirá sin ella.',
    ],
    art: 'core',
  },
  epilogo: {
    title: 'Epílogo',
    text: [
      'Al amanecer, las pilas de sal vuelven a ser solo sal.',
      'Las bombas zumban, el faro gira y bajo tierra el cristal duerme otra vez.',
      'Nadie en el valle sabrá lo cerca que estuvo. Tú sí.',
    ],
    art: 'dawn',
  },
};

export const CREDITS = [
  ['SALINAR', ''],
  ['Diseño, código, arte y sonido', 'Generados por código con three.js y Web Audio'],
  ['Motor 3D', 'three.js (licencia MIT)'],
  ['PWA', 'vite-plugin-pwa y Workbox (licencia MIT)'],
  ['Herramientas', 'Vite'],
  ['Desarrollo', 'Claude (Anthropic) con la dirección del equipo de Juego3DIA'],
  ['Gracias por jugar', '♦'],
];

/** Dibuja la ilustración de una escena en un canvas 2D. */
export function drawArt(canvas, kind) {
  const w = (canvas.width = 960),
    h = (canvas.height = 400);
  const g = canvas.getContext('2d');
  const rng = mulberry32(kind.length * 977);
  const grad = (stops, y0 = 0, y1 = h) => {
    const l = g.createLinearGradient(0, y0, 0, y1);
    stops.forEach(([o, c]) => l.addColorStop(o, c));
    return l;
  };
  const poly = (pts, fill) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  };
  const crystal = (x, y, s, fill, tilt = 0) => {
    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    poly(
      [
        [0, -s * 1.8],
        [s * 0.5, 0],
        [0, s * 0.35],
        [-s * 0.5, 0],
      ],
      fill,
    );
    poly(
      [
        [0, -s * 1.8],
        [s * 0.5, 0],
        [0, s * 0.35],
      ],
      'rgba(255,255,255,0.15)',
    );
    g.restore();
  };
  const glow = (x, y, r, color) => {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };

  if (kind === 'sunset' || kind === 'dawn') {
    const dawn = kind === 'dawn';
    g.fillStyle = grad(
      dawn
        ? [
            [0, '#3a4a7a'],
            [0.55, '#e8a8a0'],
            [0.7, '#ffe0b8'],
            [1, '#f4e8e0'],
          ]
        : [
            [0, '#2c1a42'],
            [0.5, '#9e6085'],
            [0.68, '#fab394'],
            [1, '#e8d8d4'],
          ],
    );
    g.fillRect(0, 0, w, h);
    glow(dawn ? 300 : 640, h * 0.66, 160, dawn ? 'rgba(255,236,200,0.9)' : 'rgba(255,200,150,0.9)');
    g.fillStyle = dawn ? '#fff0d8' : '#ffd8a8';
    g.beginPath();
    g.arc(dawn ? 300 : 640, h * 0.66, 38, 0, Math.PI * 2);
    g.fill();
    // montañas y torres
    for (let i = 0; i < 9; i++) {
      const x = i * 120 + rng() * 60;
      poly(
        [
          [x - 90, h * 0.7],
          [x, h * 0.7 - 40 - rng() * 50],
          [x + 90, h * 0.7],
        ],
        dawn ? '#b8a0b8' : '#7a5878',
      );
    }
    for (const x of [180, 520, 820]) {
      g.fillStyle = '#3a2840';
      g.fillRect(x, h * 0.42, 14, h * 0.3);
    }
    g.fillStyle = grad(
      [
        [0, '#eee2dc'],
        [1, '#c8b0b4'],
      ],
      h * 0.7,
      h,
    );
    g.fillRect(0, h * 0.7, w, h * 0.3);
    // piscinas de evaporación en perspectiva
    g.strokeStyle = 'rgba(216,142,160,0.6)';
    g.lineWidth = 2;
    for (let i = -8; i <= 8; i++) {
      g.beginPath();
      g.moveTo(w / 2 + i * 20, h * 0.7);
      g.lineTo(w / 2 + i * 160, h);
      g.stroke();
    }
    if (!dawn) {
      // Cristálidos en silueta
      for (let i = 0; i < 6; i++) crystal(120 + i * 150 + rng() * 40, h * 0.86, 14 + rng() * 10, 'rgba(60,40,70,0.85)', (rng() - 0.5) * 0.3);
      glow(720, h * 0.8, 40, 'rgba(255,80,150,0.6)');
    } else {
      for (let i = 0; i < 8; i++)
        poly(
          [
            [80 + i * 110, h],
            [110 + i * 110, h * 0.82 - rng() * 20],
            [140 + i * 110, h],
          ],
          'rgba(255,250,245,0.9)',
        );
    }
  } else if (kind === 'storm') {
    g.fillStyle = grad([
      [0, '#0a0c18'],
      [0.6, '#262a40'],
      [1, '#141620'],
    ]);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(120,130,170,${0.05 + rng() * 0.08})`;
      g.beginPath();
      g.ellipse(rng() * w, rng() * h * 0.5, 80 + rng() * 140, 20 + rng() * 30, 0, 0, Math.PI * 2);
      g.fill();
    }
    // relámpago
    g.strokeStyle = 'rgba(220,230,255,0.95)';
    g.lineWidth = 3;
    g.beginPath();
    let x = 700,
      y = 0;
    g.moveTo(x, y);
    while (y < h * 0.62) {
      x += (rng() - 0.5) * 60;
      y += 20 + rng() * 25;
      g.lineTo(x, y);
    }
    g.stroke();
    glow(x, 60, 200, 'rgba(160,180,255,0.25)');
    // refinería: depósitos, torre del faro y Coloso
    g.fillStyle = '#1a1c28';
    for (const [cx, r] of [
      [140, 70],
      [330, 55],
      [820, 65],
    ]) {
      g.fillRect(cx - r, h * 0.42, r * 2, h * 0.3);
      g.beginPath();
      g.ellipse(cx, h * 0.42, r, 18, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.fillRect(500, h * 0.25, 40, h * 0.47);
    glow(520, h * 0.24, 60, 'rgba(255,220,150,0.6)');
    g.fillStyle = '#2a2838';
    g.fillRect(600, h * 0.38, 90, 100);
    g.fillRect(612, h * 0.38 + 100, 26, 70);
    g.fillRect(652, h * 0.38 + 100, 26, 70);
    g.fillRect(620, h * 0.3, 50, 34);
    glow(645, h * 0.47, 26, 'rgba(255,80,150,0.9)');
    g.fillStyle = '#20222c';
    g.fillRect(0, h * 0.72, w, h * 0.28);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = 'rgba(220,220,240,0.35)';
      g.fillRect(rng() * w, rng() * h, 6 + rng() * 10, 1.5);
    }
  } else if (kind === 'cave') {
    g.fillStyle = grad([
      [0, '#06121a'],
      [1, '#0c2a30'],
    ]);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const x = rng() * w,
        s = 20 + rng() * 60;
      poly(
        [
          [x - s * 0.4, 0],
          [x, s * 2],
          [x + s * 0.4, 0],
        ],
        '#14242c',
      );
    }
    poly(
      [
        [0, h],
        [0, h * 0.55],
        [200, h * 0.5],
        [260, h * 0.62],
        [420, h * 0.64],
        [420, h],
      ],
      '#1c3038',
    );
    poly(
      [
        [w, h],
        [w, h * 0.35],
        [760, h * 0.38],
        [700, h * 0.55],
        [560, h * 0.6],
        [560, h],
      ],
      '#1a2c34',
    );
    g.fillStyle = grad(
      [
        [0, 'rgba(60,170,180,0.75)'],
        [1, 'rgba(20,80,90,0.9)'],
      ],
      h * 0.66,
      h,
    );
    g.fillRect(0, h * 0.7, w, h * 0.3);
    const cols = ['#6fe8ff', '#4fffd0', '#a88cff', '#ff8fc8'];
    for (let i = 0; i < 18; i++) {
      const c = cols[i % 4],
        x = rng() * w,
        y = h * 0.45 + rng() * h * 0.3;
      glow(x, y, 40, c + '55');
      crystal(x, y, 8 + rng() * 14, c, (rng() - 0.5) * 0.6);
    }
    g.strokeStyle = 'rgba(180,250,255,0.8)';
    g.lineWidth = 2;
    g.setLineDash([6, 6]);
    g.beginPath();
    g.moveTo(300, h * 0.7);
    g.lineTo(720, h * 0.36);
    g.stroke();
    g.setLineDash([]);
    glow(720, h * 0.36, 30, 'rgba(180,250,255,0.9)');
  } else if (kind === 'core') {
    g.fillStyle = grad([
      [0, '#12061c'],
      [0.6, '#2a0c34'],
      [1, '#08040c'],
    ]);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      g.strokeStyle = `rgba(255,120,220,${0.08 + rng() * 0.1})`;
      g.lineWidth = 2 + rng() * 6;
      g.beginPath();
      g.moveTo(w / 2, h * 0.45);
      g.lineTo(w / 2 + Math.cos(a) * 700, h * 0.45 + Math.sin(a) * 400);
      g.stroke();
    }
    glow(w / 2, h * 0.45, 220, 'rgba(255,90,200,0.55)');
    crystal(w / 2, h * 0.62, 70, '#ffb0e8');
    crystal(w / 2, h * 0.62, 40, '#ffffff');
    g.strokeStyle = 'rgba(255,200,240,0.7)';
    g.lineWidth = 3;
    for (const r of [110, 150]) {
      g.beginPath();
      g.ellipse(w / 2, h * 0.45, r, r * 0.3, 0.2, 0, Math.PI * 2);
      g.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const x = w / 2 + (i - 1.5) * 220;
      crystal(x, h * 0.92, 22, '#7fe8ff');
      glow(x, h * 0.86, 50, 'rgba(127,232,255,0.4)');
    }
    g.fillStyle = '#0a0410';
    g.fillRect(0, h * 0.92, w, h * 0.08);
  }
  // viñeta
  const v = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.65);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.55)');
  g.fillStyle = v;
  g.fillRect(0, 0, w, h);
}
