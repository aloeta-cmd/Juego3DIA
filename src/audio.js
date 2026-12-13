// Sonido sintetizado con WebAudio (sin archivos de audio).
export class Sound {
  constructor() {
    this.ctx = null;
    this.volume = 0.7;
    this.musicOn = true;
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    // compresor suave para que los disparos no saturen
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp).connect(this.ctx.destination);
    this.sfx = this.ctx.createGain();
    this.sfx.connect(this.master);
    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = 0.22;
    this.musicBus.connect(this.master);
    // búfer de ruido reutilizable
    const len = this.ctx.sampleRate * 1.5;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  setVolume(v) { this.volume = v; if (this.master) this.master.gain.value = v; }

  get t() { return this.ctx.currentTime; }

  _noise(dur, { type = 'bandpass', freq = 1000, q = 1, gain = 0.5, attack = 0.002, freqEnd, dest, pan = 0 } = {}) {
    const c = this.ctx, t = this.t;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter();
    f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = src.connect(f).connect(g);
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; node = node.connect(p); }
    node.connect(dest || this.sfx);
    src.start(t, Math.random() * 0.5, dur + 0.05);
  }

  _tone(dur, { type = 'sine', freq = 440, freqEnd, gain = 0.3, attack = 0.003, delay = 0, dest, pan = 0 } = {}) {
    const c = this.ctx, t = this.t + delay;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o.connect(g);
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; node = node.connect(p); }
    node.connect(dest || this.sfx);
    o.start(t); o.stop(t + dur + 0.05);
  }

  shot() {
    if (!this.ctx) return;
    this._noise(0.16, { type: 'lowpass', freq: 5200, freqEnd: 700, gain: 0.55 });
    this._noise(0.05, { type: 'highpass', freq: 3000, gain: 0.25 });
    this._tone(0.12, { type: 'sine', freq: 150, freqEnd: 45, gain: 0.7 });
    this._tone(0.06, { type: 'square', freq: 900 + Math.random() * 80, freqEnd: 300, gain: 0.06 });
  }

  empty() { if (!this.ctx) return; this._tone(0.04, { type: 'square', freq: 1800, freqEnd: 900, gain: 0.1 }); }

  reload() {
    if (!this.ctx) return;
    this._tone(0.05, { type: 'square', freq: 520, freqEnd: 260, gain: 0.12 });
    this._noise(0.08, { freq: 2200, q: 3, gain: 0.25 });
    setTimeout(() => this.ctx && this._noise(0.06, { freq: 1500, q: 4, gain: 0.3 }), 650);
    setTimeout(() => this.ctx && (this._tone(0.05, { type: 'square', freq: 700, freqEnd: 1100, gain: 0.12 }), this._noise(0.05, { freq: 3000, q: 4, gain: 0.25 })), 1250);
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

  jump() { if (!this.ctx) return; this._noise(0.08, { type: 'lowpass', freq: 600, gain: 0.12 }); }
  land(v) { if (!this.ctx) return; this._noise(0.12, { type: 'lowpass', freq: 400, gain: Math.min(0.5, v * 0.03) }); }
  step() { if (!this.ctx) return; this._noise(0.06, { type: 'bandpass', freq: 900 + Math.random() * 400, q: 1.5, gain: 0.06 }); }

  // Enemigos (pan = -1..1 según dirección)
  enemyShot(pan = 0, vol = 1) { if (!this.ctx) return; this._tone(0.18, { type: 'sine', freq: 600, freqEnd: 180, gain: 0.18 * vol, pan }); this._noise(0.12, { freq: 800, q: 3, gain: 0.12 * vol, pan }); }
  enemyAlert(pan = 0, vol = 1) { if (!this.ctx) return; this._tone(0.22, { type: 'triangle', freq: 300, freqEnd: 900, gain: 0.12 * vol, pan }); }
  enemyMelee(pan = 0, vol = 1) { if (!this.ctx) return; this._noise(0.14, { type: 'highpass', freq: 2000, freqEnd: 500, gain: 0.25 * vol, pan }); }
  enemyCharge(pan = 0, vol = 1) { if (!this.ctx) return; this._tone(0.5, { type: 'sawtooth', freq: 60, freqEnd: 140, gain: 0.18 * vol, pan }); }
  pickup() { if (!this.ctx) return; this._tone(0.08, { type: 'sine', freq: 880, gain: 0.15 }); this._tone(0.12, { type: 'sine', freq: 1320, gain: 0.15, delay: 0.07 }); }
  waveStart() {
    if (!this.ctx) return;
    [392, 523, 659].forEach((f, i) => this._tone(0.5, { type: 'triangle', freq: f, gain: 0.12, delay: i * 0.12 }));
  }
  waveClear() {
    if (!this.ctx) return;
    [523, 659, 784, 1046].forEach((f, i) => this._tone(0.4, { type: 'sine', freq: f, gain: 0.12, delay: i * 0.09 }));
  }
  death() {
    if (!this.ctx) return;
    this._tone(1.4, { type: 'sawtooth', freq: 220, freqEnd: 40, gain: 0.25 });
    this._noise(1.0, { type: 'lowpass', freq: 1200, freqEnd: 100, gain: 0.3 });
  }
}
