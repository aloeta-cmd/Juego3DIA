// Ajustes persistentes y presets de calidad.
const KEY = 'salinar.settings';

export const PRESETS = {
  baja: { pixelRatio: 0.85, shadows: false, shadowMap: 512, enemyShadows: false, particles: 0.4, enemyScale: 0.75, fogFar: 120 },
  media: { pixelRatio: 1.25, shadows: true, shadowMap: 1024, enemyShadows: false, particles: 0.7, enemyScale: 0.9, fogFar: 150 },
  alta: { pixelRatio: 2, shadows: true, shadowMap: 2048, enemyShadows: true, particles: 1, enemyScale: 1, fogFar: 170 },
};

export const isTouchDevice = () => matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches);

/** Calidad automática según el dispositivo. */
export function autoQuality() {
  const touch = isTouchDevice();
  const mem = navigator.deviceMemory || 4;
  const cores = navigator.hardwareConcurrency || 4;
  if (touch) return mem <= 3 || cores <= 4 ? 'baja' : 'media';
  return mem <= 2 ? 'media' : 'alta';
}

const DEFAULTS = {
  quality: 'auto',
  sens: 1,
  touchSens: 1,
  padSens: 1,
  invertY: false,
  volume: 0.7,
  aimAssist: true,
  music: true,
  showFps: false,
  difficulty: 'normal',
  fov: 75,
  reduceMotion: false,
  hudScale: 1,
  contrastCrosshair: false,
  damageNumbers: true,
  lang: '',
};

export const DIFFICULTIES = {
  facil: { name: 'Fácil', dmg: 0.6, count: 0.75, hp: 0.8, regen: 60, score: 0.75 },
  normal: { name: 'Normal', dmg: 1, count: 1, hp: 1, regen: 40, score: 1 },
  dificil: { name: 'Difícil', dmg: 1.4, count: 1.25, hp: 1.25, regen: 0, score: 1.5 },
};

export function loadSettings() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (!v || typeof v !== 'object' || Array.isArray(v)) return { ...DEFAULTS };
    const s = { ...DEFAULTS };
    for (const k in DEFAULTS) if (typeof v[k] === typeof DEFAULTS[k]) s[k] = v[k]; // solo claves conocidas y del tipo correcto
    if (!DIFFICULTIES[s.difficulty]) s.difficulty = 'normal';
    return s;
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* sin almacenamiento */
  }
}

export function resolveQuality(s) {
  const name = s.quality === 'auto' ? autoQuality() : s.quality;
  const p = PRESETS[name] || PRESETS.media;
  // en móvil, nunca por encima de 1.5
  const cap = isTouchDevice() ? 1.5 : 2;
  return { name, ...p, pixelRatio: Math.min(p.pixelRatio, cap, devicePixelRatio || 1) };
}
