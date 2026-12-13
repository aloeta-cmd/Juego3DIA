// Guía de primera partida: indicaciones breves que avanzan cuando el jugador
// hace lo que se le pide (o pasado un tiempo). Se adapta al dispositivo.
import { tr } from './i18n.js';

const STEPS = [
  {
    id: 'move',
    key: { kb: 'WASD', touch: '', pad: 'L' },
    text: { kb: 'Muévete por la salina', touch: 'Usa el joystick izquierdo para moverte', pad: 'Muévete con el stick izquierdo' },
    done: (g, s) => s.moved > 4,
  },
  {
    id: 'look',
    key: { kb: '', touch: '', pad: 'R' },
    text: { kb: 'Mira alrededor con el ratón', touch: 'Arrastra a la derecha para mirar', pad: 'Mira con el stick derecho' },
    done: (g, s) => s.looked > 600,
  },
  {
    id: 'shoot',
    key: { kb: 'Clic', touch: '◎', pad: 'RT' },
    text: { kb: 'Dispara', touch: 'Toca para disparar', pad: 'Dispara' },
    done: g => g.stats.shots > 2,
  },
  {
    id: 'reload',
    key: { kb: 'R', touch: '↻', pad: 'X' },
    text: { kb: 'Recarga cuando quieras', touch: 'Recarga cuando quieras', pad: 'Recarga cuando quieras' },
    done: (g, s) => g.weapon.reloading || s.t > 6,
  },
  {
    id: 'marker',
    key: { kb: '', touch: '', pad: '' },
    text: { kb: 'Sigue los rombos: marcan los objetivos', touch: 'Sigue los rombos: marcan los objetivos', pad: 'Sigue los rombos: marcan los objetivos' },
    done: (g, s) => s.t > 7 || !!g.mission.useTarget,
  },
  {
    id: 'use',
    key: { kb: 'E', touch: 'Usar', pad: 'X' },
    text: { kb: 'Mantén pulsado para activar la válvula', touch: 'Mantén «Usar» para activar la válvula', pad: 'Mantén X para activar la válvula' },
    done: g => g.mission.valvesDone > 0,
    when: g => !!g.mission.useTarget,
  },
];

export class Coach {
  constructor(el, keyEl, textEl) {
    this.el = el;
    this.keyEl = keyEl;
    this.textEl = textEl;
    this.active = false;
  }

  start() {
    this.active = true;
    this.i = 0;
    this.s = { t: 0, moved: 0, looked: 0 };
    this.doneT = 0;
    this.show();
  }

  stop() {
    this.active = false;
    this.el.classList.add('hidden');
  }

  device(g) {
    return g.touchMode ? 'touch' : g.padMode ? 'pad' : 'kb';
  }

  show() {
    this.shownFor = null;
  }

  update(dt, g) {
    if (!this.active) return;
    const step = STEPS[this.i];
    if (!step) {
      this.stop();
      this.onFinish?.();
      return;
    }
    const s = this.s;
    s.t += dt;
    s.moved += g.player.speed * dt;
    s.looked += Math.abs(g.input.lastLookX) + Math.abs(g.input.lastLookY);
    const dev = this.device(g);
    const visible = !step.when || step.when(g);
    this.el.classList.toggle('hidden', !visible);
    if (this.shownFor !== step.id + dev) {
      this.shownFor = step.id + dev;
      this.keyEl.textContent = step.key[dev];
      this.textEl.textContent = tr(step.text[dev]);
      this.el.classList.remove('done');
      this.el.style.animation = 'none';
      void this.el.offsetWidth;
      this.el.style.animation = '';
    }
    if (this.doneT > 0) {
      this.doneT -= dt;
      if (this.doneT <= 0) {
        this.i++;
        this.s = { t: 0, moved: 0, looked: 0 };
      }
      return;
    }
    if (step.done(g, s)) {
      this.el.classList.add('done');
      this.doneT = 0.6;
      this.onStep?.();
    }
  }
}
