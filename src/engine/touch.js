// Controles táctiles: joystick izquierdo, arrastre a la derecha para apuntar
// y botones de disparo, salto, recarga, sprint y usar.
export class TouchControls {
  constructor(input, root, { onPause } = {}) {
    this.input = input;
    this.root = root;
    this.sens = 1;
    this.enabled = false;
    this.stick = null; // { id, x0, y0 }
    this.look = null; // { id, x, y }
    this.sprintToggle = false;

    root.innerHTML = `
      <div id="t-layer"></div>
      <div id="t-stick"><div id="t-knob"></div></div>
      <button class="t-btn" id="t-fire" aria-label="Disparar"><span>◎</span></button>
      <button class="t-btn" id="t-jump" aria-label="Saltar"><span>⤒</span></button>
      <button class="t-btn" id="t-reload" aria-label="Recargar"><span>↻</span></button>
      <button class="t-btn" id="t-sprint" aria-label="Correr"><span>»</span></button>
      <button class="t-btn" id="t-crouch" aria-label="Agacharse"><span>⌄</span></button>
      <button class="t-btn" id="t-switch" aria-label="Cambiar arma"><span>⇄</span></button>
      <button class="t-btn hidden" id="t-grapple" aria-label="Gancho"><span>⤴</span></button>
      <button class="t-btn hidden" id="t-use" aria-label="Usar"><span>Usar</span></button>
      <button class="t-btn" id="t-pause" aria-label="Pausa"><span>❚❚</span></button>`;
    this.$ = id => root.querySelector('#' + id);
    this.stickEl = this.$('t-stick');
    this.knob = this.$('t-knob');

    const layer = this.$('t-layer');
    layer.addEventListener('pointerdown', e => this.down(e));
    layer.addEventListener('pointermove', e => this.move(e));
    layer.addEventListener('pointerup', e => this.up(e));
    layer.addEventListener('pointercancel', e => this.up(e));

    // botón de disparo: mantener = automático; arrastrarlo también apunta
    const fire = this.$('t-fire');
    let fireId = null,
      fx = 0,
      fy = 0;
    fire.addEventListener('pointerdown', e => {
      e.preventDefault();
      fire.setPointerCapture(e.pointerId);
      fireId = e.pointerId;
      fx = e.clientX;
      fy = e.clientY;
      input.touch.fire = true;
      fire.classList.add('on');
    });
    fire.addEventListener('pointermove', e => {
      if (e.pointerId !== fireId) return;
      this.addLook(e.clientX - fx, e.clientY - fy);
      fx = e.clientX;
      fy = e.clientY;
    });
    const fireUp = e => {
      if (e.pointerId !== fireId) return;
      fireId = null;
      input.touch.fire = false;
      fire.classList.remove('on');
    };
    fire.addEventListener('pointerup', fireUp);
    fire.addEventListener('pointercancel', fireUp);

    this.tap('t-jump', () => input.pressed.add('TouchJump'));
    this.tap('t-reload', () => input.pressed.add('TouchReload'));
    this.tap('t-switch', () => input.pressed.add('TouchSwitch'));
    this.tap('t-grapple', () => input.pressed.add('TouchGrapple'));
    this.tap('t-sprint', () => {
      this.sprintToggle = !this.sprintToggle;
      this.$('t-sprint').classList.toggle('on', this.sprintToggle);
      if (this.sprintToggle) {
        input.touch.crouch = false;
        this.$('t-crouch').classList.remove('on');
      }
    });
    this.tap('t-crouch', () => {
      input.touch.crouch = !input.touch.crouch;
      if (input.touch.crouch) {
        this.sprintToggle = false;
        this.$('t-sprint').classList.remove('on');
      }
    });
    this.tap('t-pause', () => onPause?.());
    const use = this.$('t-use');
    use.addEventListener('pointerdown', e => {
      e.preventDefault();
      use.setPointerCapture(e.pointerId);
      input.touch.use = true;
      use.classList.add('on');
    });
    const useUp = () => {
      input.touch.use = false;
      use.classList.remove('on');
    };
    use.addEventListener('pointerup', useUp);
    use.addEventListener('pointercancel', useUp);
  }

  tap(id, fn) {
    const b = this.$(id);
    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      fn();
      b.classList.add('on');
      setTimeout(() => b.classList.toggle('on', (id === 't-sprint' && this.sprintToggle) || (id === 't-crouch' && this.input.touch.crouch)), 120);
    });
  }

  enable(on) {
    this.enabled = on;
    this.root.classList.toggle('hidden', !on);
    document.body.classList.toggle('touch', on);
    if (!on) this.reset();
  }

  reset() {
    this.stick = this.look = null;
    const t = this.input.touch;
    t.moveX = t.moveY = 0;
    t.fire = false;
    t.use = false;
    t.sprint = false;
    t.crouch = false;
    this.$('t-crouch').classList.remove('on');
    this.sprintToggle = false;
    this.$('t-sprint').classList.remove('on');
    this.stickEl.classList.remove('active');
    this.stickEl.style.left = this.stickEl.style.top = this.stickEl.style.bottom = '';
    this.knob.style.transform = '';
  }

  addLook(dx, dy) {
    // los dedos recorren menos distancia que un ratón: factor mayor
    this.input.lookX += dx * 1.5 * this.sens;
    this.input.lookY += dy * 1.5 * this.sens;
  }

  down(e) {
    e.preventDefault();
    const left = e.clientX < innerWidth * 0.42;
    if (left && !this.stick) {
      this.stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY };
      e.target.setPointerCapture(e.pointerId);
      this.stickEl.classList.add('active');
      // el joystick aparece donde se toca
      const s = this.stickEl.offsetWidth;
      this.stickEl.style.left = `${e.clientX - s / 2}px`;
      this.stickEl.style.top = `${e.clientY - s / 2}px`;
      this.stickEl.style.bottom = 'auto';
    } else if (!left && !this.look) {
      this.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
      e.target.setPointerCapture(e.pointerId);
    }
  }

  move(e) {
    if (this.stick && e.pointerId === this.stick.id) {
      const R = 52;
      let dx = e.clientX - this.stick.x0,
        dy = e.clientY - this.stick.y0;
      const l = Math.hypot(dx, dy);
      if (l > R) {
        dx *= R / l;
        dy *= R / l;
      }
      this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const t = this.input.touch;
      // zona muerta pequeña y respuesta progresiva
      const mag = Math.min(1, l / R);
      const k = mag < 0.12 ? 0 : (mag - 0.12) / 0.88 / Math.max(mag, 1e-3);
      t.moveX = (dx / R) * k;
      t.moveY = (-dy / R) * k;
      // sprint automático al empujar a fondo hacia delante
      t.sprint = this.sprintToggle || (mag > 0.97 && -dy > Math.abs(dx) * 1.5);
    } else if (this.look && e.pointerId === this.look.id) {
      this.addLook(e.clientX - this.look.x, e.clientY - this.look.y);
      this.look.x = e.clientX;
      this.look.y = e.clientY;
    }
  }

  up(e) {
    if (this.stick && e.pointerId === this.stick.id) {
      this.stick = null;
      const t = this.input.touch;
      t.moveX = t.moveY = 0;
      t.sprint = this.sprintToggle;
      this.knob.style.transform = '';
      this.stickEl.classList.remove('active');
      this.stickEl.style.left = this.stickEl.style.top = this.stickEl.style.bottom = '';
    } else if (this.look && e.pointerId === this.look.id) this.look = null;
  }

  setGrapple(on) {
    this.$('t-grapple').classList.toggle('hidden', !on);
  }

  /** Estado contextual: botón "Usar" visible cerca de una válvula. */
  update(canUse) {
    this.$('t-use').classList.toggle('hidden', !canUse);
    if (!canUse) this.input.touch.use = false;
    this.input.touch.sprint = this.sprintToggle || this.input.touch.sprint;
  }
}
