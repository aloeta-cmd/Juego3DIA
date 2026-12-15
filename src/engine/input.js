// Entrada unificada: teclado + ratón (Pointer Lock). Los controles táctiles
// escriben en los mismos campos (move, look, fire, ...).
const _look = [0, 0];

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set(); // teclas pulsadas este fotograma
    this.lookX = 0;
    this.lookY = 0; // delta acumulado (px)
    this.lastLookX = 0;
    this.lastLookY = 0;
    this.mouseFire = false;
    this.locked = false;
    this.sensitivity = 1;
    this.invertY = false;
    // canal táctil (lo rellena touch.js)
    this.touch = { active: false, moveX: 0, moveY: 0, fire: false, sprint: false, use: false, crouch: false };
    this.pad = { connected: false, moveX: 0, moveY: 0, fire: false, sprint: false, use: false, crouch: false };
    this.padSens = 1;
    this.onLockChange = null;

    addEventListener('keydown', e => {
      if (e.repeat) return;
      this.keys.add(e.code);
      this.pressed.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => {
      this.keys.clear();
      this.mouseFire = false;
    });
    addEventListener('mousemove', e => {
      if (!this.locked) return;
      // filtra saltos espurios de algunos navegadores al bloquear el puntero
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      this.lookX += e.movementX;
      this.lookY += e.movementY;
    });
    addEventListener('mousedown', e => {
      if (!this.locked) return;
      if (e.button === 0) this.mouseFire = true;
      if (e.button === 2) this.pressed.add('Mouse2');
    });
    addEventListener('mouseup', e => {
      if (e.button === 0) this.mouseFire = false;
    });
    addEventListener('contextmenu', e => e.preventDefault());
    this.wheel = 0;
    addEventListener(
      'wheel',
      e => {
        if (this.locked) this.wheel += Math.sign(e.deltaY);
      },
      { passive: true },
    );
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (!this.locked) {
        this.mouseFire = false;
        this.keys.clear();
      }
      this.onLockChange?.(this.locked);
    });
  }

  async lock() {
    try {
      await this.canvas.requestPointerLock({ unadjustedMovement: true });
    } catch {
      await this.canvas.requestPointerLock();
    }
  }

  unlock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  get moveX() {
    return (
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) +
      this.touch.moveX +
      this.pad.moveX
    );
  }
  get moveY() {
    // adelante positivo
    return (
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) +
      this.touch.moveY +
      this.pad.moveY
    );
  }
  get fire() {
    return this.mouseFire || this.touch.fire || this.pad.fire;
  }
  get sprint() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touch.sprint || this.pad.sprint;
  }
  get jump() {
    return this.pressed.has('Space') || this.pressed.has('TouchJump') || this.pressed.has('PadA');
  }
  get crouch() {
    return this.keys.has('KeyC') || this.touch.crouch || this.pad.crouch;
  }
  get use() {
    return this.keys.has('KeyE') || this.keys.has('KeyF') || this.touch.use || this.pad.use;
  }
  get reload() {
    return this.pressed.has('KeyR') || this.pressed.has('TouchReload') || this.pressed.has('PadX');
  }

  /**
   * Mando (Gamepad API, distribución estándar). Se consulta cada fotograma.
   * Stick izq. mover · stick der. mirar · RT disparar · A saltar · X recargar · B agacharse (alterna)
   * Y siguiente arma · LB arma anterior · RB gancho · LT o pulsar stick izq. correr · mantener X usar · Start pausa
   */
  pollGamepad(dt) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let gp = null;
    for (const p of pads)
      if (p && p.connected && p.mapping === 'standard') {
        gp = p;
        break;
      }
    if (!gp)
      for (const p of pads)
        if (p && p.connected) {
          gp = p;
          break;
        }
    const pad = this.pad;
    if (!gp) {
      if (pad.connected) {
        Object.assign(pad, { connected: false, moveX: 0, moveY: 0, fire: false, sprint: false, use: false });
      }
      return false;
    }
    pad.connected = true;
    const dz = (v, d = 0.15) => (Math.abs(v) < d ? 0 : (Math.sign(v) * (Math.abs(v) - d)) / (1 - d));
    const ax = gp.axes;
    pad.moveX = dz(ax[0] || 0);
    pad.moveY = -dz(ax[1] || 0);
    // mirada con curva de respuesta (precisión en el centro, giro rápido al fondo)
    const rx = dz(ax[2] || 0, 0.12),
      ry = dz(ax[3] || 0, 0.12);
    const curve = v => Math.sign(v) * Math.pow(Math.abs(v), 1.8);
    const speed = 900 * this.padSens * dt; // equivalente en píxeles de ratón por fotograma
    this.lookX += curve(rx) * speed;
    this.lookY += curve(ry) * speed * 0.75;
    const b = i => !!gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.4);
    const prev = this.padPrev || [];
    const edge = i => b(i) && !prev[i];
    pad.fire = b(7);
    pad.sprint = b(6) || b(10);
    pad.use = b(2) || b(12); // mantener X (o cruceta arriba) para usar
    if (edge(0)) this.pressed.add('PadA');
    if (edge(2)) this.pressed.add('PadX');
    if (edge(1)) pad.crouch = !pad.crouch;
    if (edge(3)) this.pressed.add('PadNext');
    if (edge(5)) this.pressed.add('PadRB');
    if (edge(4)) this.pressed.add('PadPrev');
    if (edge(9)) this.pressed.add('PadStart');
    if (pad.sprint) pad.crouch = false;
    this.padPrev = gp.buttons.map((_, i) => b(i));
    // cualquier actividad marca el mando como dispositivo activo
    const active = gp.buttons.some(x => x.pressed) || ax.some(v => Math.abs(v) > 0.3);
    if (active) this.onPadActive?.();
    return true;
  }

  consumeLook() {
    const x = this.lookX,
      y = this.lookY;
    this.lastLookX = x;
    this.lastLookY = y;
    this.lookX = this.lookY = 0;
    _look[0] = x;
    _look[1] = y;
    return _look;
  }

  endFrame() {
    this.pressed.clear();
    this.wheel = 0;
  }
}
