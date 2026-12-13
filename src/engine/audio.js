// Sonido sintetizado con WebAudio (sin archivos de audio).
// Mezcla por buses:  efectos ─┐
//                    música ──┼─ (atenuación) ─┐
//                    interfaz ┤                ├─ máster → filtro (pausa) → compresor → salida
//                    ambiente ┘────────────────┘
// La música se compone en capas (pad, bajo, arpegio, percusión) cuya mezcla
// sigue a la intensidad del combate con fundidos suaves.
const smooth = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a)));

export class Sound {
  constructor() {
    this.ctx = null;
    this.volume = 0.7;
    this.musicOn = true;
    this.levels = { music: 0.6, sfx: 1, ui: 0.6 };
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = this.volume;
    // filtro para amortiguar todo en la pausa
    this.muffle = c.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = 20000;
    // compresor suave para que los disparos no saturen
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.master.connect(this.muffle).connect(comp).connect(c.destination);
    const bus = v => {
      const g = c.createGain();
      g.gain.value = v;
      g.connect(this.master);
      return g;
    };
    this.sfx = bus(this.levels.sfx);
    this.uiBus = bus(this.levels.ui * 0.5);
    this.ambBus = bus(0.8);
    // música: capas → bus de música → atenuación (ducking) → máster
    this.duckNode = bus(1);
    this.musicBus = c.createGain();
    this.musicBus.gain.value = this.musicOn ? 0.37 * this.levels.music : 0;
    this.musicBus.connect(this.duckNode);
    this.layers = {};
    for (const k of ['pad', 'bass', 'arp', 'drums']) {
      const g = c.createGain();
      g.gain.value = k === 'pad' ? 1 : 0;
      g.connect(this.musicBus);
      this.layers[k] = g;
    }
    // búfer de ruido reutilizable
    const len = this.ctx.sampleRate * 1.5;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  }

  /** Volúmenes por bus (0..1): música, efectos e interfaz. */
  setLevels(l) {
    Object.assign(this.levels, l);
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfx.gain.setTargetAtTime(this.levels.sfx, t, 0.05);
    this.uiBus.gain.setTargetAtTime(this.levels.ui * 0.5, t, 0.05);
    this.musicBus.gain.setTargetAtTime(this.musicOn ? 0.37 * this.levels.music : 0, t, 0.1);
  }

  /** Baja la música un momento para dejar sitio a un sonido fuerte. */
  duck(depth = 0.45, hold = 0.6) {
    if (!this.ctx) return;
    const g = this.duckNode.gain,
      t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(1 - depth, t, 0.03);
    g.setTargetAtTime(1, t + hold, 0.5);
  }

  /** Sonido amortiguado (pausa, menús sobre la partida). */
  setMuffled(on) {
    if (!this.ctx) return;
    this.muffle.frequency.setTargetAtTime(on ? 650 : 20000, this.ctx.currentTime, on ? 0.08 : 0.2);
  }

  // ---------- Interfaz ----------
  uiHover() {
    if (this.ctx) this._tone(0.05, { type: 'sine', freq: 1500, freqEnd: 1800, gain: 0.05, dest: this.uiBus });
  }
  uiClick() {
    if (!this.ctx) return;
    this._tone(0.07, { type: 'triangle', freq: 880, freqEnd: 1320, gain: 0.12, dest: this.uiBus });
    this._noise(0.03, { type: 'highpass', freq: 4000, gain: 0.05, dest: this.uiBus });
  }
  uiBack() {
    if (this.ctx) this._tone(0.08, { type: 'triangle', freq: 990, freqEnd: 660, gain: 0.1, dest: this.uiBus });
  }

  /** Frases musicales cortas para momentos clave. */
  stinger(kind) {
    if (!this.ctx) return;
    const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
    const seq = { objective: [62, 69, 74], boss: [38, 41, 37], victory: [62, 66, 69, 74, 78], defeat: [57, 53, 50, 45] }[kind] || [62];
    const step = kind === 'boss' ? 0.28 : kind === 'defeat' ? 0.22 : 0.11;
    seq.forEach((n, i) => {
      const type = kind === 'boss' ? 'sawtooth' : 'triangle';
      this._tone(kind === 'boss' ? 0.9 : 0.5, { type, freq: mtof(n), gain: kind === 'boss' ? 0.16 : 0.11, delay: i * step, dest: this.musicBus });
    });
    if (kind === 'boss') this._noise(1.2, { type: 'lowpass', freq: 300, gain: 0.3, dest: this.musicBus });
  }

  get t() {
    return this.ctx.currentTime;
  }

  _noise(dur, { type = 'bandpass', freq = 1000, q = 1, gain = 0.5, attack = 0.002, freqEnd, dest, pan = 0 } = {}) {
    const c = this.ctx,
      t = this.t;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    f.Q.value = q;
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = src.connect(f).connect(g);
    if (pan && c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = pan;
      node = node.connect(p);
    }
    node.connect(dest || this.sfx);
    src.start(t, Math.random() * 0.5, dur + 0.05);
  }

  _tone(dur, { type = 'sine', freq = 440, freqEnd, gain = 0.3, attack = 0.003, delay = 0, dest, pan = 0 } = {}) {
    const c = this.ctx,
      t = this.t + delay;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o.connect(g);
    if (pan && c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = pan;
      node = node.connect(p);
    }
    node.connect(dest || this.sfx);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  shot() {
    if (!this.ctx) return;
    this._noise(0.16, { type: 'lowpass', freq: 5200, freqEnd: 700, gain: 0.55 });
    this._noise(0.05, { type: 'highpass', freq: 3000, gain: 0.25 });
    this._tone(0.12, { type: 'sine', freq: 150, freqEnd: 45, gain: 0.7 });
    this._tone(0.06, { type: 'square', freq: 900 + Math.random() * 80, freqEnd: 300, gain: 0.06 });
  }

  shotgun() {
    if (!this.ctx) return;
    this._noise(0.35, { type: 'lowpass', freq: 3800, freqEnd: 300, gain: 0.8 });
    this._noise(0.08, { type: 'highpass', freq: 2500, gain: 0.3 });
    this._tone(0.22, { type: 'sine', freq: 110, freqEnd: 35, gain: 0.9 });
    setTimeout(
      () => this.ctx && (this._noise(0.05, { freq: 1400, q: 4, gain: 0.25 }), this._tone(0.04, { type: 'square', freq: 400, freqEnd: 250, gain: 0.08 })),
      380,
    );
  }

  launch() {
    if (!this.ctx) return;
    this._tone(0.25, { type: 'sine', freq: 180, freqEnd: 60, gain: 0.7 });
    this._noise(0.3, { type: 'bandpass', freq: 900, freqEnd: 2600, q: 1.5, gain: 0.3 });
    this._tone(0.3, { type: 'triangle', freq: 1200, freqEnd: 2400, gain: 0.06 });
  }

  explosion(vol = 1) {
    if (!this.ctx) return;
    this.duck(0.5 * vol, 0.5);
    this._noise(0.9, { type: 'lowpass', freq: 2400, freqEnd: 120, gain: 0.9 * vol, attack: 0.004 });
    this._tone(0.6, { type: 'sine', freq: 90, freqEnd: 28, gain: 1 * vol });
    for (let i = 0; i < 5; i++)
      this._tone(0.4, { type: 'triangle', freq: 2200 + i * 500 + Math.random() * 300, freqEnd: 900, gain: 0.05 * vol, delay: 0.05 + i * 0.03 });
  }

  thunder(vol = 1) {
    if (!this.ctx) return;
    this._noise(2.2, { type: 'lowpass', freq: 600, freqEnd: 60, gain: 0.5 * vol, attack: 0.05 });
    this._noise(0.4, { type: 'lowpass', freq: 2000, freqEnd: 300, gain: 0.25 * vol });
    this._tone(1.5, { type: 'sine', freq: 50, freqEnd: 25, gain: 0.4 * vol, delay: 0.1 });
  }

  grapple() {
    if (!this.ctx) return;
    this._noise(0.25, { type: 'bandpass', freq: 1200, freqEnd: 3500, q: 2, gain: 0.3 });
    this._tone(0.08, { type: 'triangle', freq: 1800, freqEnd: 2600, gain: 0.12, delay: 0.18 });
  }

  splash() {
    if (!this.ctx) return;
    this._noise(0.18, { type: 'bandpass', freq: 700 + Math.random() * 300, freqEnd: 300, q: 1, gain: 0.12 });
  }

  weaponSwitch() {
    if (!this.ctx) return;
    this._noise(0.05, { freq: 2600, q: 5, gain: 0.2 });
    this._tone(0.05, { type: 'square', freq: 600, freqEnd: 900, gain: 0.06, delay: 0.08 });
  }

  beamCharge(pan = 0, vol = 1) {
    if (!this.ctx) return;
    this._tone(0.8, { type: 'sawtooth', freq: 300, freqEnd: 1400, gain: 0.08 * vol, pan });
  }
  beam(pan = 0, vol = 1) {
    if (!this.ctx) return;
    this._tone(0.25, { type: 'square', freq: 1800, freqEnd: 500, gain: 0.12 * vol, pan });
    this._noise(0.2, { type: 'highpass', freq: 3000, gain: 0.15 * vol, pan });
  }
  blink(pan = 0, vol = 1) {
    if (!this.ctx) return;
    this._tone(0.18, { type: 'sine', freq: 2400, freqEnd: 600, gain: 0.1 * vol, pan });
    this._tone(0.18, { type: 'sine', freq: 600, freqEnd: 2400, gain: 0.06 * vol, pan, delay: 0.05 });
  }

  empty() {
    if (!this.ctx) return;
    this._tone(0.04, { type: 'square', freq: 1800, freqEnd: 900, gain: 0.1 });
  }

  reload() {
    if (!this.ctx) return;
    this._tone(0.05, { type: 'square', freq: 520, freqEnd: 260, gain: 0.12 });
    this._noise(0.08, { freq: 2200, q: 3, gain: 0.25 });
    setTimeout(() => this.ctx && this._noise(0.06, { freq: 1500, q: 4, gain: 0.3 }), 650);
    setTimeout(
      () => this.ctx && (this._tone(0.05, { type: 'square', freq: 700, freqEnd: 1100, gain: 0.12 }), this._noise(0.05, { freq: 3000, q: 4, gain: 0.25 })),
      1250,
    );
  }

  impact(onEnemy) {
    if (!this.ctx) return;
    if (onEnemy) {
      this._tone(0.09, { type: 'triangle', freq: 2400 + Math.random() * 600, freqEnd: 1400, gain: 0.18 });
      this._noise(0.06, { type: 'highpass', freq: 4000, gain: 0.15 });
    } else {
      this._noise(0.07, { freq: 1800 + Math.random() * 800, q: 2, gain: 0.12 });
    }
  }

  kill() {
    if (!this.ctx) return;
    for (let i = 0; i < 4; i++) this._tone(0.25, { type: 'triangle', freq: 1800 + i * 450 + Math.random() * 200, freqEnd: 600, gain: 0.08, delay: i * 0.025 });
    this._noise(0.35, { type: 'highpass', freq: 2500, freqEnd: 6000, gain: 0.25 });
  }

  hurt() {
    if (!this.ctx) return;
    this._tone(0.2, { type: 'sawtooth', freq: 140, freqEnd: 70, gain: 0.25 });
    this._noise(0.15, { type: 'lowpass', freq: 900, gain: 0.35 });
  }

  jump() {
    if (!this.ctx) return;
    this._noise(0.08, { type: 'lowpass', freq: 600, gain: 0.12 });
  }
  land(v) {
    if (!this.ctx) return;
    this._noise(0.12, { type: 'lowpass', freq: 400, gain: Math.min(0.5, v * 0.03) });
  }
  step() {
    if (!this.ctx) return;
    this._noise(0.06, { type: 'bandpass', freq: 900 + Math.random() * 400, q: 1.5, gain: 0.06 });
  }

  // Enemigos (pan = -1..1 según dirección)
  enemyShot(pan = 0, vol = 1) {
    if (!this.ctx) return;
    this._tone(0.18, { type: 'sine', freq: 600, freqEnd: 180, gain: 0.18 * vol, pan });
    this._noise(0.12, { freq: 800, q: 3, gain: 0.12 * vol, pan });
  }
  enemyAlert(pan = 0, vol = 1) {
    if (!this.ctx) return;
    this._tone(0.22, { type: 'triangle', freq: 300, freqEnd: 900, gain: 0.12 * vol, pan });
  }
  enemyMelee(pan = 0, vol = 1) {
    if (!this.ctx) return;
    this._noise(0.14, { type: 'highpass', freq: 2000, freqEnd: 500, gain: 0.25 * vol, pan });
  }
  enemyCharge(pan = 0, vol = 1) {
    if (!this.ctx) return;
    this._tone(0.5, { type: 'sawtooth', freq: 60, freqEnd: 140, gain: 0.18 * vol, pan });
  }
  pickup() {
    if (!this.ctx) return;
    this._tone(0.08, { type: 'sine', freq: 880, gain: 0.15 });
    this._tone(0.12, { type: 'sine', freq: 1320, gain: 0.15, delay: 0.07 });
  }
  waveStart() {
    if (!this.ctx) return;
    [392, 523, 659].forEach((f, i) => this._tone(0.5, { type: 'triangle', freq: f, gain: 0.12, delay: i * 0.12 }));
  }
  waveClear() {
    if (!this.ctx) return;
    [523, 659, 784, 1046].forEach((f, i) => this._tone(0.4, { type: 'sine', freq: f, gain: 0.12, delay: i * 0.09 }));
  }
  // ---------- Ambiente y música ----------
  startAmbience() {
    if (!this.ctx || this.wind) return;
    const c = this.ctx;
    // viento: ruido filtrado con barrido lento
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 400;
    f.Q.value = 0.6;
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoG = c.createGain();
    lfoG.gain.value = 220;
    lfo.connect(lfoG).connect(f.frequency);
    const g = c.createGain();
    g.gain.value = 0.05;
    src.connect(f).connect(g).connect(this.ambBus);
    src.start();
    lfo.start();
    this.wind = g;
    this.startMusic();
  }

  startMusic() {
    const c = this.ctx;
    this.intensity = 0.2;
    this.targetIntensity = 0.2;
    this.step16 = 0;
    this.nextNote = c.currentTime + 0.1;
    // progresión original en re menor dórico (re, do, sib, la sus)
    this.chords = [
      [50, 57, 60, 65],
      [48, 55, 60, 64],
      [46, 53, 58, 62],
      [45, 52, 57, 64],
    ];
    this.arp = [0, 2, 1, 3, 2, 1, 3, 1];
    const tick = () => {
      if (!this.ctx) return;
      const spb = 60 / 92 / 4; // semicorcheas a 92 ppm
      while (this.nextNote < this.ctx.currentTime + 0.15) {
        this.scheduleStep(this.step16, this.nextNote, spb);
        this.nextNote += spb;
        this.step16 = (this.step16 + 1) % 256;
      }
      this.intensity += (this.targetIntensity - this.intensity) * 0.05;
      // mezcla de capas según la intensidad (fundidos suaves)
      const I = this.intensity,
        t = this.ctx.currentTime;
      const mix = { pad: 1 - smooth(0.85, 1, I) * 0.3, bass: smooth(0.2, 0.45, I), arp: smooth(0.45, 0.7, I), drums: smooth(0.68, 0.88, I) };
      for (const k in mix) this.layers[k].gain.setTargetAtTime(mix[k], t, 0.6);
    };
    this.musicTimer = setInterval(tick, 50);
  }

  setIntensity(x) {
    this.targetIntensity = x;
  }

  setMusic(on) {
    this.musicOn = on;
    this.setLevels({});
  }

  scheduleStep(s, t, spb) {
    const I = this.intensity;
    const bar = Math.floor(s / 16) % 4;
    const ch = this.chords[bar];
    const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
    const L = this.layers;
    // pad al inicio de cada compás
    if (s % 16 === 0) {
      for (const n of ch) {
        for (const det of [-6, 6]) {
          const o = this.ctx.createOscillator();
          o.type = 'sawtooth';
          o.frequency.value = mtof(n);
          o.detune.value = det;
          const f = this.ctx.createBiquadFilter();
          f.type = 'lowpass';
          f.frequency.value = 500 + I * 900;
          f.Q.value = 0.7;
          const g = this.ctx.createGain();
          const dur = spb * 16;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.035, t + dur * 0.3);
          g.gain.linearRampToValueAtTime(0.0001, t + dur * 1.05);
          o.connect(f).connect(g).connect(L.pad);
          o.start(t);
          o.stop(t + dur * 1.1);
        }
      }
    }
    // bajo pulsante
    if (I > 0.15 && s % 4 === 0) this.note(mtof(ch[0] - 12), t, spb * 3, I > 0.8 ? 0.22 : 0.16, 'triangle', L.bass);
    // arpegio
    if (I > 0.4 && s % 2 === 0) {
      const n = ch[this.arp[(s / 2) % 8]] + 12;
      this.note(mtof(n), t, spb * 1.6, 0.045, 'square', L.arp, 1800);
    }
    // percusión en tensión alta
    if (I > 0.62) {
      if (s % 8 === 0) this.kick(t, L.drums);
      if (s % 4 === 2) this.hat(t, L.drums, 0.05);
      if (s % 16 === 12) this.hat(t, L.drums, 0.09, 0.12);
    }
  }

  note(freq, t, dur, gain, type, dest, cutoff) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let n = o.connect(g);
    if (cutoff) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = cutoff;
      n = n.connect(f);
    }
    n.connect(dest);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  kick(t, dest) {
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.15);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + 0.25);
  }

  hat(t, dest, gain, dur = 0.04) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7000;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(t, Math.random(), dur + 0.02);
  }

  heartbeat() {
    if (!this.ctx) return;
    this._tone(0.12, { type: 'sine', freq: 60, freqEnd: 40, gain: 0.35 });
    this._tone(0.1, { type: 'sine', freq: 55, freqEnd: 38, gain: 0.25, delay: 0.18 });
  }

  death() {
    if (!this.ctx) return;
    this._tone(1.4, { type: 'sawtooth', freq: 220, freqEnd: 40, gain: 0.25 });
    this._noise(1.0, { type: 'lowpass', freq: 1200, freqEnd: 100, gain: 0.3 });
  }
}
