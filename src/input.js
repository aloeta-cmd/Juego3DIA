// Entrada unificada: teclado + ratón (Pointer Lock). Los controles táctiles
// escriben en los mismos campos (move, look, fire, ...).
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();      // teclas pulsadas este fotograma
    this.lookX = 0; this.lookY = 0; // delta acumulado (px)
    this.lastLookX = 0; this.lastLookY = 0;
    this.mouseFire = false;
    this.locked = false;
    this.sensitivity = 1;
    this.invertY = false;
    // canal táctil (lo rellena touch.js)
    this.touch = { active: false, moveX: 0, moveY: 0, fire: false, sprint: false, use: false, crouch: false };
    this.onLockChange = null;

    addEventListener('keydown', e => {
      if (e.repeat) return;
      this.keys.add(e.code);
      this.pressed.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.mouseFire = false; });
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
    addEventListener('mouseup', e => { if (e.button === 0) this.mouseFire = false; });
    addEventListener('contextmenu', e => e.preventDefault());
    this.wheel = 0;
    addEventListener('wheel', e => { if (this.locked) this.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (!this.locked) { this.mouseFire = false; this.keys.clear(); }
      this.onLockChange?.(this.locked);
    });
  }

  async lock() {
    try {
      await this.canvas.requestPointerLock({ unadjustedMovement: true });
    } catch {
      try { await this.canvas.requestPointerLock(); } catch (e) { throw e; }
    }
  }

  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }

  get moveX() {
    return (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) + this.touch.moveX;
  }
  get moveY() { // adelante positivo
    return (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) + this.touch.moveY;
  }
  get fire() { return this.mouseFire || this.touch.fire; }
  get sprint() { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touch.sprint; }
  get jump() { return this.pressed.has('Space') || this.pressed.has('TouchJump'); }
  get crouch() { return this.keys.has('KeyC') || this.touch.crouch; }
  get use() { return this.keys.has('KeyE') || this.keys.has('KeyF') || this.touch.use; }
  get reload() { return this.pressed.has('KeyR') || this.pressed.has('TouchReload'); }

  consumeLook() {
    const x = this.lookX, y = this.lookY;
    this.lastLookX = x; this.lastLookY = y;
    this.lookX = this.lookY = 0;
    return [x, y];
  }

  endFrame() { this.pressed.clear(); this.wheel = 0; }
}
