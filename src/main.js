import * as THREE from 'three';
import { Input } from './engine/input.js';
import { MISSIONS, loadMissionModule, preloadMission, registerTestLevel } from './missions/index.js';
import { Player } from './engine/player.js';
import { Weapon } from './engine/weapon.js';
import { Effects } from './engine/effects.js';
import { Sound } from './engine/audio.js';
import { NavField } from './engine/nav.js';
import { Enemy, Projectiles, TYPES } from './engine/enemies.js';
import { Pickups } from './engine/pickups.js';
import { Grapple } from './engine/grapple.js';
import { release, flushTrash } from './engine/dispose.js';
import { STORY, CREDITS, drawArt } from './engine/story.js';
import { sanitizeLevel, overlapping, findFree } from './engine/levelcheck.js';
import { Achievements, renderAchievements, ACHIEVEMENTS } from './engine/achievements.js';
import { setLang, getLang, translateDOM, watchDOM } from './engine/i18n.js';
import { renderControls } from './engine/controls.js';
import { Coach } from './engine/coach.js';
import { TIPS } from './content/index.js';

/** Lee JSON del almacenamiento sin romper el juego si está corrupto o bloqueado. */
function readJSON(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : fallback;
  } catch {
    return fallback;
  }
}
function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* almacenamiento lleno o bloqueado */
  }
}
import { loadMeta, saveMeta, hasPerk, renderShop, SHARD_REWARD } from './engine/meta.js';
import { Hud } from './engine/hud.js';
import { setupPWA } from './engine/pwa.js';
import { TouchControls } from './engine/touch.js';
import { makeEnvironment, Dust, addGlows } from './engine/ambience.js';
import { Post } from './engine/post.js';
import { loadSettings, saveSettings, resolveQuality, isTouchDevice, DIFFICULTIES } from './engine/settings.js';

const VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';
const $ = id => document.getElementById(id);

const settings = loadSettings();
const quality = resolveQuality(settings);

// ---------- Render ----------
function fatal(title, text, action = 'Reintentar') {
  $('fatal-title').textContent = title;
  $('fatal-text').textContent = text;
  $('fatal-retry').textContent = action;
  $('fatal-retry').onclick = () => location.reload();
  $('fatal').classList.remove('hidden');
  document.body.classList.add('ready');
}
function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}
if (!hasWebGL()) {
  fatal(
    'Tu navegador no puede mostrar gráficos 3D',
    'Salinar necesita WebGL. Activa la aceleración por hardware o prueba con un navegador actualizado (Chrome, Edge, Firefox o Safari).',
  );
  throw new Error('WebGL no disponible');
}
const renderer = new THREE.WebGLRenderer({ antialias: !isTouchDevice(), powerPreference: 'high-performance' });
renderer.info.autoReset = false; // se reinicia por fotograma (el postprocesado hace varias pasadas)
const perfStats = { calls: 0, triangles: 0 };
let renderScale = quality.pixelRatio;
renderer.setPixelRatio(renderScale);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
$('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const FOG = new THREE.Color(0xc99aa6);
scene.fog = new THREE.Fog(FOG, 30, 170);
scene.background = FOG;

const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.03, 400);
scene.add(camera);

// Cielo de atardecer violeta
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(300, 24, 12),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      sunDir: { value: new THREE.Vector3() },
      top: { value: new THREE.Color() },
      mid: { value: new THREE.Color() },
      hor: { value: new THREE.Color() },
      below: { value: new THREE.Color() },
      sunCol: { value: new THREE.Color() },
      flash: { value: 0 },
      time: { value: 0 },
      storm: { value: 0 },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 sunDir, top, mid, hor, below, sunCol; uniform float flash, time, storm;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
      void main(){
        float h = vDir.y;
        vec3 c = mix(hor, mid, smoothstep(0.0, 0.18, h));
        c = mix(c, top, smoothstep(0.18, 0.7, h));
        c = mix(c, below, smoothstep(0.02, -0.1, h));
        if (storm > 0.0) {
          // nubes de tormenta que corren con el viento
          vec2 uv = vDir.xz / max(h + 0.25, 0.05) * 1.5 + vec2(time * 0.08, time * 0.02);
          float n = noise(uv) * 0.6 + noise(uv * 2.3) * 0.3 + noise(uv * 5.1) * 0.1;
          c = mix(c, c * 1.6 + vec3(0.05), smoothstep(0.45, 0.8, n) * storm * smoothstep(-0.05, 0.3, h));
        }
        float s = max(dot(normalize(vDir), sunDir), 0.0);
        c += sunCol * (pow(s, 600.0) * 4.0 + pow(s, 12.0) * 0.35);
        c += vec3(0.75, 0.8, 1.0) * flash;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }),
);
sky.renderOrder = -1;
sky.frustumCulled = false;
camera.add(sky);

const sunDir = new THREE.Vector3(-0.55, 0.32, -0.77).normalize();
const post = new Post(renderer, scene, camera, { msaa: isTouchDevice() ? 0 : 4 });
const hemi = new THREE.HemisphereLight(0xffd6c8, 0x6a5068, 0.95);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffc49a, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 200 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);

// ---------- Mundo ----------
const input = new Input(renderer.domElement);
const player = new Player(camera, null);
const weapon = new Weapon(camera, scene);
const effects = new Effects(scene);
const touch = new TouchControls(input, $('touch-ui'), { onPause: () => (game.state === 'photo' ? exitPhoto() : game.state === 'playing' && pause()) });
// logros: aviso al desbloquear (en partida, como aviso del HUD; fuera, en el menú)
const ach = new Achievements(a => {
  sound.init?.();
  hud.toast(`★ Logro desbloqueado: ${a.name}`, 'good', 3.5);
  const m = document.getElementById('lock-msg');
  if (m && game.state !== 'playing') m.textContent = `★ Logro desbloqueado: ${a.name}`;
});
const sound = new Sound();
const hud = new Hud();
const projectiles = new Projectiles(scene);
const grapple = new Grapple(scene);
const pickups = new Pickups(scene);

const dust = quality.name === 'baja' ? null : new Dust(scene, quality.name === 'alta' ? 700 : 360);

// Cristal protagonista del menú
const hero = new THREE.Group();
{
  const m = new THREE.MeshStandardMaterial({
    color: 0xffd8c8,
    emissive: 0xff7a5a,
    emissiveIntensity: 0.9,
    roughness: 0.15,
    metalness: 0.35,
    flatShading: true,
  });
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.4, 0), m);
  core.scale.y = 1.7;
  hero.add(core);
  const rm = new THREE.MeshBasicMaterial({ color: 0xffc8a8, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  for (let i = 0; i < 2; i++) hero.add(new THREE.Mesh(new THREE.TorusGeometry(2.4 + i * 0.6, 0.03, 4, 48), rm));
  scene.add(hero);
}
const heroRings = hero.children.slice(1);

// ---------- Misiones ----------
// Metadatos en src/content/missions.json; código cargado bajo demanda (src/missions/index.js).

const targets = [];
/** Retira a todos los enemigos y devuelve sus modelos a la reserva. */
function clearEnemies() {
  for (const e of game.enemies) e.remove();
  game.enemies.length = 0;
}

const game = {
  state: 'menu', // menu | playing | paused | dead | won
  touchMode: null,
  scene,
  camera,
  level: null,
  player,
  weapon,
  grapple,
  effects,
  sound,
  input,
  hud,
  nav: null,
  projectiles,
  pickups,
  quality,
  missionId: null,
  enemies: [],
  difficulty: 1,
  stats: null,
  /** Todo lo que puede recibir un disparo (el array se reutiliza de una llamada a otra). */
  get targets() {
    targets.length = 0;
    for (const e of this.enemies) targets.push(e);
    const b = this.mission.boss;
    if (b?.active) for (const p of b.parts) targets.push(p);
    for (const t of this.mission.targets?.() ?? []) targets.push(t);
    return targets;
  },
  score(n) {
    this.stats.score += n;
  },
  spawnEnemy(kind, pos, { hunt = false, patrolForever = false } = {}) {
    const e = new Enemy(kind, this, this.mission.enemyLevel());
    // nunca dentro de la geometría
    if (!TYPES[kind].flying && overlapping(this.level.boxes, pos, TYPES[kind].radius, TYPES[kind].height))
      pos = findFree(this.level.boxes, pos, TYPES[kind].radius, TYPES[kind].height);
    e.spawn(pos);
    if (patrolForever) e.patrolTime = Infinity;
    else if (hunt) e.patrolTime = 0.6 + Math.random() * 1.2;
    effects.burst(new THREE.Vector3(pos.x, 0.1, pos.z), new THREE.Vector3(0, 1, 0), 10, 0xe8dcd4, 4, 0.7, 1);
    this.enemies.push(e);
    return e;
  },
  onHit(target, killed, crit) {
    hud.hitmarker(killed, crit);
    if (crit) ach.crit();
  },
  onBlast(kills) {
    ach.blast(kills);
  },
  onGrapple() {
    ach.grapple();
  },
  onShot() {
    // el disparo se oye: alerta a los Cristálidos cercanos
    for (const e of this.enemies) if (e.alive && e.state === 'patrol' && e.pos.distanceTo(player.pos) < 26) e.alert();
  },
  onEnemyKilled(e) {
    this.stats.kills++;
    this.score(e.cfg.score);
    this.stats.shards += SHARD_REWARD[e.kind] ?? 2;
    ach.kill(e.kind);
    if (hasPerk(meta, 'vampiro') && player.alive) player.health = Math.min(player.maxHealth, player.health + 4);
    // recompensas
    const loot = hasPerk(meta, 'botin') ? 1.5 : 1;
    const r = Math.random();
    const needHp = (player.health < 50 ? 0.25 : 0.12) * loot;
    if (r < needHp) pickups.spawn('health', e.pos.clone().setY(Math.max(0, e.cfg.flying ? 0 : e.pos.y)));
    else if (r < needHp + e.cfg.drop * 0.6 * loot) pickups.spawn('ammo', e.pos.clone().setY(Math.max(0, e.cfg.flying ? 0 : e.pos.y)));
  },
  onBossKilled() {
    this.stats.shards += 60;
    hud.toast('+60 ◆ esquirlas', 'good', 2);
    ach.boss(this.mission.bossName);
    this.mission.onBossKilled();
  },
  victory() {
    endGame(true);
  },
};

// Atmósfera: cielo, niebla, luces, entorno y polvo según la misión
let atmos = null;
function applyAtmosphere(a) {
  atmos = a;
  const u = sky.material.uniforms;
  for (const k of ['top', 'mid', 'hor', 'below', 'sunCol']) u[k].value.setRGB(...a.sky[k]); // valores lineales
  u.storm.value = a.storm ? 1 : 0;
  sunDir.set(...a.sunDir).normalize();
  u.sunDir.value.copy(sunDir);
  scene.fog.color.set(a.fog);
  scene.fog.near = a.fogNear;
  scene.background = scene.fog.color;
  hemi.color.set(a.hemi[0]);
  hemi.groundColor.set(a.hemi[1]);
  hemi.intensity = a.hemi[2];
  sun.color.set(a.sun[0]);
  sun.intensity = a.sun[1];
  renderer.toneMappingExposure = a.exposure ?? 1.05;
  scene.environment = makeEnvironment(renderer, sky.material);
  scene.environmentIntensity = a.envIntensity ?? 0.55;
  dust?.configure(a.dust);
  applyQuality();
  post.setGrade(a.grade || {});
}

// ---------- Guía de primera partida ----------
const coach = new Coach($('coach'), $('coach-key'), $('coach-text'));
coach.onStep = () => sound.uiClick();
coach.onFinish = () => {
  settings.coachDone = true;
  saveSettings(settings);
};

// miniaturas de las tarjetas de misión (se dibujan una vez por ilustración)
function missionThumb(def) {
  const art = missionArt(def);
  if (!artCache[art]) {
    const c = document.createElement('canvas');
    drawArt(c, art);
    const t = document.createElement('canvas');
    t.width = 480;
    t.height = 200;
    t.getContext('2d').drawImage(c, 0, 0, 480, 200);
    artCache[art] = t.toDataURL('image/jpeg', 0.8);
  }
  return artCache[art];
}

// ---------- Pantalla de carga ----------
const loadingEl = $('loading');
let tipTimer = 0;
const artCache = {};
function missionArt(def) {
  return def.mode ? 'dawn' : STORY[def.story]?.art || 'sunset';
}
function showLoading(def) {
  drawArt($('loading-art'), missionArt(def));
  $('loading-kicker').textContent = def.mode ? 'MODO' : 'MISIÓN';
  $('loading-title').textContent = def.name;
  $('loading-error').classList.add('hidden');
  setLoading(0, '');
  let i = Math.floor(Math.random() * TIPS.length);
  const tip = () => {
    $('loading-tip').textContent = TIPS[i++ % TIPS.length];
  };
  tip();
  clearInterval(tipTimer);
  tipTimer = setInterval(tip, 3500);
  loadingEl.classList.remove('hidden');
}
function setLoading(pct, stage) {
  $('loading-bar').style.width = `${pct * 100}%`;
  $('loading-stage').textContent = stage;
}
function hideLoading() {
  clearInterval(tipTimer);
  loadingEl.classList.add('hidden');
}
const frameWait = () => new Promise(r => requestAnimationFrame(() => r()));

let loadToken = 0;
async function loadMission(id, { screen = false } = {}) {
  if (game.missionId === id) return;
  const def = MISSIONS.find(m => m.id === id) || MISSIONS[0];
  const token = ++loadToken;
  const t0 = performance.now();
  if (screen) {
    showLoading(def);
    setLoading(0.1, 'Descargando la zona…');
  }
  let mod;
  try {
    mod = await loadMissionModule(def.id);
  } catch (e) {
    // sin conexión y sin caché: error diseñado con reintento
    if (!screen) showLoading(def);
    $('loading-error').classList.remove('hidden');
    $('loading-error-text').textContent = 'No se pudo cargar la misión. Comprueba la conexión y vuelve a intentarlo.';
    return new Promise((resolve, reject) => {
      $('loading-retry').onclick = () => {
        loadToken++;
        loadMission(id, { screen: true }).then(resolve, reject);
      };
    });
  }
  if (token !== loadToken || game.missionId === def.id) return; // otra carga más reciente ganó
  if (screen) {
    setLoading(0.4, 'Construyendo el nivel…');
    await frameWait();
  }
  // limpiar la misión anterior
  game.mission?.dispose?.();
  clearEnemies();
  if (game.level) release(...game.level.objects);
  const level = mod.build(scene, quality);
  sanitizeLevel(level);
  level.objects.push(addGlows(scene, level.lamps, level.lampColor ?? 0xffb060, 1.8));
  level.objects.push(addGlows(scene, level.nests, level.nestColor ?? 0xff8ac0, 3.2));
  game.level = level;
  player.level = level;
  if (screen) {
    setLoading(0.65, 'Trazando rutas…');
    await frameWait();
  }
  game.nav = new NavField(level);
  game.missionId = def.id;
  game.missionDef = def;
  grapple.setAnchors(level.anchors);
  touch.setGrapple?.(grapple.enabled);
  game.mission = new mod.Mission(game);
  applyAtmosphere(level.atmos);
  $('boss-name').textContent = game.mission.bossName || '';
  if (screen) {
    setLoading(0.85, 'Preparando sombreadores…');
    try {
      await renderer.compileAsync(scene, camera);
    } catch {
      /* opcional */
    }
    // tiempo mínimo para que la pantalla no parpadee y se pueda leer el consejo
    const wait = 1100 - (performance.now() - t0);
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    setLoading(1, 'Listo');
  }
}

player.onJump = () => sound.jump();
player.onLand = v => sound.land(v);
player.onDamage = (amount, from) => {
  sound.hurt();
  recentHurt = Math.min(0.6, recentHurt + amount * 0.02);
  player.shake = Math.min(1, player.shake + amount * 0.03);
  game.stats.damageTaken += amount;
  let angle = null;
  if (from) {
    const dx = from.x - player.pos.x,
      dz = from.z - player.pos.z;
    // ángulo relativo a la vista: 0 = delante, positivo = derecha
    angle = Math.atan2(dx, -dz) + player.yaw;
    angle = Math.atan2(Math.sin(angle), Math.cos(angle));
  }
  hud.damage(amount, angle);
};
player.onDeath = () => {
  sound.death();
  setTimeout(() => endGame(false), 1600);
};

// ---------- Calidad ----------
function applyQuality() {
  Object.assign(quality, resolveQuality(settings));
  renderScale = quality.pixelRatio;
  renderer.setPixelRatio(renderScale);
  renderer.setSize(innerWidth, innerHeight);
  sun.castShadow = quality.shadows;
  if (sun.shadow.map && sun.shadow.mapSize.x !== quality.shadowMap) {
    sun.shadow.map.dispose();
    sun.shadow.map = null;
  }
  sun.shadow.mapSize.set(quality.shadowMap, quality.shadowMap);
  if (game.level?.scatter) game.level.scatter.shadows = quality.shadows;
  if (game.level) for (const m of game.level.casters ?? [game.level.mesh]) m.castShadow = quality.shadows;
  for (const e of game.enemies) e.body.castShadow = quality.enemyShadows;
  effects.scale = quality.particles;
  post.setMode(quality.name);
  if (atmos?.grade) post.setGrade(atmos.grade);
  scene.fog.far = Math.min(quality.fogFar, atmos?.fogFar ?? 999);
  camera.far = scene.fog.far + 40;
  camera.updateProjectionMatrix();
  $('set-note').textContent = `Calidad actual: ${quality.name} · resolución ${renderScale.toFixed(2)}x`;
}
// ?probar: juega el nivel que el editor dejó en localStorage
const testData = new URLSearchParams(location.search).has('probar') ? readJSON('salinar.editorLevel', null) : null;
if (testData?.spawns) {
  registerTestLevel(testData);
  // botón para volver al editor
  const b = document.createElement('button');
  b.className = 'secondary';
  b.innerHTML = '<svg class="ic"><use href="#i-gear" /></svg><span>Volver al editor</span>';
  b.onclick = () => (location.href = './?editor');
  $('btn-play').after(b);
}
const INITIAL_MISSION = testData?.spawns
  ? 'prueba'
  : MISSIONS[Math.max(0, Math.min(MISSIONS.length - 1, (+new URLSearchParams(location.search).get('mision') || 1) - 1))].id;
const firstLoad = loadMission(INITIAL_MISSION);

// ---------- Ajustes ----------
let langReady = Promise.resolve();
function applySettings() {
  input.sensitivity = settings.sens;
  input.padSens = settings.padSens;
  camera.fov = settings.fov;
  camera.updateProjectionMatrix();
  player.motion = settings.reduceMotion ? 0 : 1;
  hud.showDamage = settings.damageNumbers;
  applyLanguage();
  document.body.classList.toggle('hc', settings.contrastCrosshair);
  document.documentElement.style.setProperty('--hud-scale', settings.hudScale);
  input.invertY = settings.invertY;
  touch.sens = settings.touchSens;
  sound.setVolume(settings.volume);
  sound.setLevels({ music: settings.vMusic, sfx: settings.vSfx, ui: settings.vUi });
  $('set-coach').checked = !settings.coachDone;
  $('fps').classList.toggle('hidden', !settings.showFps);
  sound.setMusic(settings.music);
}
// valor visible a la derecha de cada deslizador (como en los ajustes de audio de apps premium)
const rangeText = el => {
  const v = Number(el.value);
  if (el.id === 'set-fov') return `${Math.round(v)}°`;
  if (el.id === 'set-hud' || Number(el.max) === 1) return `${Math.round(v * 100)}%`;
  return `${v.toFixed(2).replace(/0$/, '')}×`;
};
const showRange = el => {
  let out = el.nextElementSibling;
  if (!out || out.tagName !== 'OUTPUT') {
    out = document.createElement('output');
    out.className = 'range-val';
    el.after(out);
  }
  out.textContent = rangeText(el);
};
const bindSetting = (id, key, prop = 'value', parse = Number) => {
  const el = $(id);
  el[prop] = settings[key];
  if (el.type === 'range') {
    showRange(el);
    el.addEventListener('input', () => showRange(el));
  }
  el.addEventListener('input', () => {
    settings[key] = prop === 'checked' ? el.checked : parse(el.value);
    saveSettings(settings);
    applySettings();
    if (key === 'quality') applyQuality();
  });
};
bindSetting('set-quality', 'quality', 'value', String);
bindSetting('set-sens', 'sens');
bindSetting('set-touch', 'touchSens');
bindSetting('set-assist', 'aimAssist', 'checked');
bindSetting('set-invert', 'invertY', 'checked');
bindSetting('set-volume', 'volume');
bindSetting('set-fps', 'showFps', 'checked');
bindSetting('set-music', 'music', 'checked');
bindSetting('set-vmusic', 'vMusic');
bindSetting('set-vsfx', 'vSfx');
bindSetting('set-vui', 'vUi');
$('set-coach').addEventListener('input', () => {
  settings.coachDone = !$('set-coach').checked;
  saveSettings(settings);
});
// sonidos de interfaz: al pasar por encima y al pulsar cualquier botón
let lastHover = null;
document.addEventListener('mouseover', e => {
  const b = e.target.closest?.('button, .mission');
  if (b && b !== lastHover && !b.disabled) {
    lastHover = b;
    sound.uiHover();
  }
  if (!b) lastHover = null;
});
document.addEventListener(
  'click',
  e => {
    if (e.target.closest?.('button')) {
      sound.init();
      sound.uiClick();
    }
  },
  true,
);
bindSetting('set-pad', 'padSens');
bindSetting('set-fov', 'fov');
bindSetting('set-motion', 'reduceMotion', 'checked');
bindSetting('set-cross', 'contrastCrosshair', 'checked');
bindSetting('set-hud', 'hudScale');
bindSetting('set-dmgnum', 'damageNumbers', 'checked');
bindSetting('set-lang', 'lang', 'value', String);
$('btn-settings').addEventListener('click', () => {
  $('settings').classList.toggle('hidden');
  $('shop').classList.add('hidden');
});
applySettings();

// ---------- Idioma ----------
function applyLanguage() {
  const want = settings.lang || ((navigator.language || 'es').toLowerCase().startsWith('es') ? 'es' : 'en');
  $('set-lang').value = want;
  if (want === applyLanguage.last) return;
  applyLanguage.last = want;
  langReady = setLang(want).then(() => {
    if (applyLanguage.last !== want) return; // se volvió a cambiar mientras se descargaba
    hud.cache = {};
    watchDOM(getLang() === 'en');
    translateDOM(document.body);
  });
}

// ---------- Táctil / móvil ----------
const HELP_PAD =
  'Stick izq. moverse · Stick der. apuntar · RT disparar · A saltar · X recargar (mantener: usar) · B agacharse · Y/LB armas · RB gancho · LT correr · Start pausa';
function setPadMode(on) {
  if (game.padMode === on) return;
  game.padMode = on;
  if (on) {
    setTouchMode(false);
    $('help').textContent = HELP_PAD;
    $('reload-hint').textContent = 'X · Recargar';
  }
}
input.onPadActive = () => setPadMode(true);

function setTouchMode(on) {
  if (game.touchMode === on) return;
  game.touchMode = on;
  touch.enable(on);
  $('reload-hint').textContent = on ? 'Recargar ↻' : 'R · Recargar';
  $('help').textContent = on
    ? 'Joystick izquierdo moverse · Arrastra a la derecha para apuntar · ◎ disparar'
    : 'WASD moverse · Ratón apuntar · Clic disparar · Espacio saltar · Shift correr · R recargar · 1-3/rueda/Q armas · C agacharse · E usar · Clic der./G gancho · Esc pausa';
  checkOrientation();
}
setTouchMode(isTouchDevice());
addEventListener('touchstart', () => setTouchMode(true), { passive: true });
addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse') {
    setTouchMode(false);
    setPadMode(false);
  }
});
addEventListener('keydown', e => {
  if (/^(Key[WASD]|Space|Arrow)/.test(e.code)) {
    setTouchMode(false);
    setPadMode(false);
  }
});
// iOS: sin zoom por gestos ni doble toque, sin desplazamiento
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());
document.addEventListener(
  'touchmove',
  e => {
    if (!e.target.closest('#overlay')) e.preventDefault();
  },
  { passive: false },
);

function checkOrientation() {
  const portrait = innerHeight > innerWidth;
  document.body.classList.toggle('portrait', game.touchMode && portrait);
  if (game.touchMode && portrait && game.state === 'playing') pause();
}

async function goFullscreen() {
  const el = document.documentElement;
  try {
    if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
  } catch {
    /* no disponible (iPhone): seguimos igual */
  }
  try {
    await screen.orientation?.lock?.('landscape');
  } catch {
    /* no soportado */
  }
}

// Asistencia de apuntado táctil: frena y atrae suavemente la mira hacia un enemigo cercano al centro.
const _fwd = new THREE.Vector3(),
  _to = new THREE.Vector3(),
  _c = new THREE.Vector3(),
  _best = new THREE.Vector3();
function aimAssist(dt) {
  camera.getWorldDirection(_fwd);
  let best = null,
    bestScore = Infinity;
  for (const t of game.targets) {
    if (!t.alive) continue;
    if (t.mesh) t.mesh.getWorldPosition(_c);
    else if (t.coreWorld) _c.copy(t.center);
    else continue;
    _to.subVectors(_c, camera.position);
    const dist = _to.length();
    if (dist > 45) continue;
    const ang = _fwd.angleTo(_to);
    const cone = 0.06 + 0.9 / Math.max(dist, 1); // más ancho de cerca
    if (ang > cone) continue;
    if (ang < bestScore) {
      bestScore = ang;
      best = _best.copy(_c);
    }
  }
  if (!best) return;
  // frena el giro sobre el objetivo
  input.lookX *= 0.55;
  input.lookY *= 0.55;
  _to.subVectors(best, camera.position);
  const wantYaw = Math.atan2(-_to.x, -_to.z);
  const wantPitch = Math.atan2(_to.y, Math.hypot(_to.x, _to.z));
  let dy = wantYaw - player.yaw;
  dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  const k = Math.min(1, dt * 2.5);
  player.yaw += dy * k;
  player.pitch += (wantPitch - player.pitch) * k * 0.6;
}

// Resolución dinámica: si baja de ~50 FPS, reduce el render; si sobra, sube.
let fpsAcc = 0,
  fpsN = 0,
  fpsT = 0,
  slowT = 0,
  fastT = 0;
function dynamicResolution(dt) {
  fpsAcc += dt;
  fpsN++;
  fpsT += dt;
  if (fpsT < 0.5) return;
  const fps = fpsN / fpsAcc;
  fpsAcc = fpsN = fpsT = 0;
  if (settings.showFps) $('fps').textContent = `${Math.round(fps)} FPS · ${renderScale.toFixed(2)}x`;
  if (game.state !== 'playing') return;
  if (fps < 50) {
    slowT += 0.5;
    fastT = 0;
  } else if (fps > 58) {
    fastT += 0.5;
    slowT = 0;
  } else {
    slowT = fastT = 0;
  }
  const min = game.touchMode ? 0.6 : 0.75;
  if (slowT >= 2 && renderScale > min) {
    renderScale = Math.max(min, renderScale - 0.1);
    renderer.setPixelRatio(renderScale);
    post.resize();
    slowT = 0;
  }
  if (fastT >= 6 && renderScale < quality.pixelRatio) {
    renderScale = Math.min(quality.pixelRatio, renderScale + 0.05);
    renderer.setPixelRatio(renderScale);
    post.resize();
    fastT = 0;
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.state === 'playing') pause();
});

// ---------- Flujo de partida ----------
async function newGame(missionId = game.missionId) {
  const changing = missionId !== game.missionId;
  if (changing) await loadMission(missionId, { screen: true });
  else {
    // la zona ya estaba cargada (vista previa): breve pantalla para leer el consejo
    showLoading(game.missionDef);
    setLoading(0.55, 'Preparando la partida…');
    await new Promise(r => setTimeout(r, 750));
    setLoading(1, 'Listo');
  }
  game.diffId = settings.difficulty;
  game.diff = DIFFICULTIES[game.diffId];
  player.dmgTakenMul = game.diff.dmg;
  player.regenCap = game.diff.regen;
  clearEnemies();
  projectiles.clear();
  pickups.clear();
  effects.clearDecals();
  hud.clearDamage();
  // progresión: ventajas y mejoras compradas en el Taller
  player.maxHealth = hasPerk(meta, 'piel') ? 125 : 100;
  player.speedMul = hasPerk(meta, 'pies') ? 1.12 : 1;
  player.reset();
  grapple.cancel(player);
  weapon.reset(meta.upgrades, hasPerk(meta, 'recarga') ? 0.7 : 1);
  game.stats = { score: 0, kills: 0, shots: 0, hits: 0, time: 0, damageTaken: 0, shards: 0 };
  for (const [k, x, y, z] of game.level.pickups) pickups.spawn(k, new THREE.Vector3(x, y, z), { fixed: true });
  game.mission.reset();
  game.started = true;
  coach.stop();
  game.coachPending = game.missionId === 'salina' && !settings.coachDone;
}

const overlay = $('overlay');
const lockMsg = $('lock-msg');
const btnPlay = $('btn-play');
const btnRestart = $('btn-restart');
document.querySelectorAll('.version').forEach(el => (el.textContent = `v ${VERSION}`));
const BEST_KEY = 'salinar.best';
function showBest() {
  const b = readJSON(BEST_KEY, null);
  $('best').textContent =
    b && Number.isFinite(b.score) ? `Mejor resultado: ${b.score.toLocaleString('es')} puntos (${b.won ? 'misión cumplida' : 'caído'})` : '';
}
showBest();

const setBtn = (btn, text) => {
  (btn.querySelector('span') || btn).textContent = text;
};

/** La cifra sube de 0 a su valor (≈0,9 s, con frenada); sin animación si se pidió reducir movimiento. */
function countUp(el) {
  const to = Number(el?.dataset.count);
  if (!el || !Number.isFinite(to) || settings.reduceMotion) return;
  const t0 = performance.now();
  const step = now => {
    const k = Math.min(1, (now - t0) / 900);
    el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))).toLocaleString('es');
    if (k < 1 && el.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Tarjeta de la pausa: tiempo grande, objetivo con su progreso y el marcador de la partida. */
function pauseCard() {
  const s = game.stats;
  const o = game.mission.objectiveText();
  const prog = Number.isFinite(o.progress) ? Math.round(Math.min(1, Math.max(0, o.progress)) * 100) : null;
  return `
    <div class="pause-card">
      <div class="pc-time"><span>TIEMPO</span><b>${fmtTime(s.time)}</b></div>
      <div class="pc-obj">
        <span>OBJETIVO</span>
        <b>${o.title}</b>
        ${o.detail ? `<small>${o.detail}</small>` : ''}
        ${prog !== null ? `<div class="pc-bar"><i style="width:${prog}%"></i></div>` : ''}
      </div>
      <div class="pc-row">
        <div><b>${s.score.toLocaleString('es')}</b><span>PUNTOS</span></div>
        <div><b>${s.kills}</b><span>BAJAS</span></div>
        <div><b>◆ ${s.shards}</b><span>ESQUIRLAS</span></div>
      </div>
    </div>`;
}

function setOverlay({ title, sub, play, restart, results, cls = '' }) {
  overlay.className = cls;
  $('overlay-title').textContent = title;
  $('overlay-sub').textContent = sub;
  setBtn(btnPlay, play);
  btnRestart.classList.toggle('hidden', !restart);
  const r = $('results');
  r.classList.toggle('hidden', !results);
  if (results) r.innerHTML = results;
}

async function enterPlay() {
  sound.init();
  sound.startAmbience();
  sound.setMusic(settings.music);
  lockMsg.textContent = '';
  $('settings').classList.add('hidden');
  if (game.padMode) {
    startPlaying();
    return;
  }
  if (game.touchMode) {
    await goFullscreen();
    checkOrientation();
    if (innerHeight > innerWidth) {
      lockMsg.textContent = 'Gira el teléfono a horizontal y vuelve a tocar Jugar.';
      return;
    }
    startPlaying();
    return;
  }
  try {
    await input.lock();
  } catch {
    // el navegador no concedió el ratón (p. ej. tras una espera larga): pedir un clic
    hideLoading();
    overlay.classList.add('hidden');
    $('click-start').classList.remove('hidden');
  }
}
$('click-start').addEventListener('click', async () => {
  try {
    await input.lock();
    $('click-start').classList.add('hidden');
  } catch {
    /* se reintenta con otro clic */
  }
});

function startPlaying() {
  $('click-start').classList.add('hidden');
  if (!loadingEl.classList.contains('hidden')) {
    // de la pantalla de carga al juego con un fundido
    $('fade').classList.add('on');
    setTimeout(() => {
      hideLoading();
      $('fade').classList.remove('on');
    }, 280);
  }
  sound.setMuffled(false);
  if (game.coachPending) {
    game.coachPending = false;
    coach.start();
  }
  game.state = 'playing';
  $('missions').classList.add('hidden');
  $('difficulty').classList.add('hidden');
  renderShopButton();
  weapon.view.visible = true;
  overlay.classList.add('hidden');
  hud.show(true);
}

// Selector de misión (en el menú y en la pantalla de resultados)
const PROGRESS_KEY = 'salinar.progress';
const progress = readJSON(PROGRESS_KEY, {});
for (const k of Object.keys(progress)) if (!progress[k] || typeof progress[k] !== 'object') delete progress[k]; // datos dañados
let selectedMission = INITIAL_MISSION;
function renderMissions() {
  const box = $('missions');
  const show = game.state === 'menu' || game.state === 'dead' || game.state === 'won';
  box.classList.toggle('hidden', !show);
  if (!show) return;
  box.innerHTML = MISSIONS.map((m, i) => {
    const locked = !isUnlocked(m.id);
    const num = m.mode === 'waves' ? '∞' : `${i + 1}.`;
    return `<button class="mission${m.id === selectedMission ? ' sel' : ''}${locked ? ' locked' : ''}${m.mode ? ' mode' : ''}" data-id="${m.id}" ${locked ? 'aria-disabled="true"' : ''}>
    <b>${locked ? '🔒' : num} ${m.name}${progress[m.id]?.won ? ' <span class="done">✓</span>' : ''}</b><small>${locked ? 'Completa la misión anterior para desbloquearla' : m.where}</small>${locked ? '' : recordText(m.id)}</button>`;
  }).join('');
  box.querySelectorAll('button.mission').forEach(b => b.style.setProperty('--art', `url(${missionThumb(MISSIONS.find(m => m.id === b.dataset.id))})`));
  box.querySelectorAll('button').forEach(b =>
    b.addEventListener('click', () => {
      if (!isUnlocked(b.dataset.id)) {
        sound.empty();
        return;
      }
      selectedMission = b.dataset.id;
      if (game.state === 'menu') loadMission(selectedMission); // vista previa de la zona
      renderMissions();
    }),
  );
}
// la campaña se desbloquea en orden; las oleadas siempre están abiertas
const DEV_UNLOCK = new URLSearchParams(location.search).has('mision');
function isUnlocked(id) {
  const i = MISSIONS.findIndex(m => m.id === id);
  const m = MISSIONS[i];
  if (DEV_UNLOCK || m.mode || i === 0) return true;
  return !!progress[MISSIONS[i - 1].id]?.won;
}
function recordText(id) {
  const r = progress[id]?.records;
  if (!r) return '';
  if (typeof r !== 'object') return '';
  const parts = Object.entries(r)
    .filter(([d, v]) => DIFFICULTIES[d] && Number.isFinite(v?.best))
    .map(
      ([d, v]) => `${DIFFICULTIES[d].name}: ${v.best.toLocaleString('es')} pts${v.wave ? ` · oleada ${v.wave}` : ''}${v.time ? ` · ${fmtTime(v.time)}` : ''}`,
    );
  return `<span class="rec">Récords — ${parts.join(' | ')}</span>`;
}
const fmtTime = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function renderDifficulty() {
  document.querySelectorAll('#difficulty button').forEach(b => b.classList.toggle('sel', b.dataset.d === settings.difficulty));
  const show = game.state === 'menu' || game.state === 'dead' || game.state === 'won';
  $('difficulty').classList.toggle('hidden', !show);
}
document.querySelectorAll('#difficulty button').forEach(b =>
  b.addEventListener('click', () => {
    settings.difficulty = b.dataset.d;
    saveSettings(settings);
    renderDifficulty();
  }),
);
// Taller (mejoras y ventajas)
const meta = loadMeta();
game.meta = meta;
const shopEl = $('shop');
$('btn-shop').addEventListener('click', () => {
  shopEl.classList.toggle('hidden');
  $('settings').classList.add('hidden');
  $('ach').classList.add('hidden');
  if (!shopEl.classList.contains('hidden'))
    renderShop(shopEl, meta, kind => {
      sound.pickup();
      renderShopButton();
      if (kind === 'buy') ach.purchase();
    });
});
let ctab = 'kb';
function showControlsTab(t) {
  ctab = t;
  renderControls($('controls'), ctab, showControlsTab);
  translateDOM($('controls'));
}
$('btn-controls').addEventListener('click', () => {
  const el = $('controls');
  el.classList.toggle('hidden');
  shopEl.classList.add('hidden');
  $('settings').classList.add('hidden');
  $('ach').classList.add('hidden');
  if (!el.classList.contains('hidden')) showControlsTab(game.padMode ? 'pad' : game.touchMode ? 'touch' : ctab);
});
$('btn-ach').addEventListener('click', () => {
  const el = $('ach');
  el.classList.toggle('hidden');
  shopEl.classList.add('hidden');
  $('settings').classList.add('hidden');
  $('controls').classList.add('hidden');
  if (!el.classList.contains('hidden')) renderAchievements(el, ach);
});
function renderShopButton() {
  const show = game.state === 'menu' || game.state === 'dead' || game.state === 'won';
  $('btn-ach').classList.toggle('hidden', !show);
  setBtn($('btn-ach'), `Logros ${ach.count}/${ACHIEVEMENTS.length}`);
  if (!show) $('ach').classList.add('hidden');
  $('btn-photo').classList.toggle('hidden', game.state !== 'paused');
  $('btn-shop').classList.toggle('hidden', !show);
  setBtn($('btn-shop'), `Taller ◆ ${meta.shards}`);
  if (!show) shopEl.classList.add('hidden');
}
renderMissions();
renderDifficulty();
renderShopButton();

btnPlay.addEventListener('click', () => {
  const fresh = !game.started || game.state === 'dead' || game.state === 'won' || selectedMission !== game.missionId;
  const story = STORY[MISSIONS.find(m => m.id === selectedMission)?.story];
  if (fresh && story && !progress[selectedMission]?.storySeen && game.state !== 'paused') {
    showStory(MISSIONS.find(m => m.id === selectedMission).story, async () => {
      (progress[selectedMission] = progress[selectedMission] || {}).storySeen = true;
      writeJSON(PROGRESS_KEY, progress);
      await newGame(selectedMission);
      enterPlay();
    });
    return;
  }
  (fresh ? newGame(selectedMission) : Promise.resolve()).then(enterPlay);
});

// ---------- Pantallas de historia y créditos ----------
function showStory(key, onDone, btnText = 'Continuar') {
  const s = STORY[key];
  const el = $('story');
  drawArt($('story-art'), s.art);
  $('story-title').textContent = s.title;
  $('story-text').innerHTML = s.text.map(p => `<p>${p}</p>`).join('');
  const btn = $('story-go');
  btn.textContent = btnText;
  el.classList.remove('hidden');
  el.classList.remove('in');
  void el.offsetWidth;
  el.classList.add('in');
  btn.onclick = () => {
    el.classList.add('hidden');
    onDone?.();
  };
  game.storyOpen = true;
  btn.focus();
}
function showCredits() {
  const el = $('credits');
  $('credits-roll').innerHTML = CREDITS.map(([a, b]) => `<div class="cr"><b>${a}</b>${b ? `<span>${b}</span>` : ''}</div>`).join('');
  el.classList.remove('hidden');
  el.classList.remove('roll');
  void el.offsetWidth;
  el.classList.add('roll');
  $('credits-close').onclick = () => el.classList.add('hidden');
}
$('btn-story').addEventListener('click', () => {
  const key = MISSIONS.find(m => m.id === selectedMission)?.story || 'salina';
  showStory(key, null, 'Cerrar');
});
btnRestart.addEventListener('click', () => {
  newGame().then(enterPlay);
});

input.onLockChange = locked => {
  if (locked) {
    if (game.state !== 'photo') startPlaying();
  } else if (game.state === 'playing') pause();
  else if (game.state === 'photo') exitPhoto();
};

// ---------- Modo foto: pausa con cámara libre y sin HUD ----------
const photo = { yaw: 0, pitch: 0 };
$('btn-photo').addEventListener('click', async () => {
  game.state = 'photo';
  overlay.classList.add('hidden');
  hud.show(false);
  weapon.view.visible = false;
  photo.yaw = player.yaw + player.kickYaw;
  photo.pitch = player.pitch + player.kickPitch;
  $('photo-hint').classList.remove('hidden');
  if (game.touchMode) {
    touch.enable(true);
    $('hud').classList.remove('hidden');
    document.body.classList.add('photo');
  } else if (!game.padMode) {
    try {
      await input.lock();
    } catch {
      /* sin captura: se puede salir con Esc */
    }
  }
});
function exitPhoto() {
  if (game.state !== 'photo') return;
  $('photo-hint').classList.add('hidden');
  document.body.classList.remove('photo');
  weapon.view.visible = true;
  game.state = 'paused';
  pause();
}
function updatePhoto(dt) {
  const [lx, ly] = input.consumeLook();
  const k = 0.0022 * input.sensitivity;
  photo.yaw -= lx * k;
  photo.pitch = THREE.MathUtils.clamp(photo.pitch - ly * k, -1.5, 1.5);
  camera.rotation.set(photo.pitch, photo.yaw, 0, 'YXZ');
  const fast = input.keys.has('ShiftLeft') || input.pad.sprint ? 14 : 5;
  const mx = input.moveX,
    my = input.moveY;
  const up = (input.keys.has('KeyE') || input.keys.has('Space') ? 1 : 0) - (input.keys.has('KeyQ') || input.keys.has('KeyC') ? 1 : 0);
  const fwd = new THREE.Vector3();
  camera.getWorldDirection(fwd);
  const right = new THREE.Vector3().crossVectors(fwd, camera.up).normalize();
  camera.position.addScaledVector(fwd, my * fast * dt).addScaledVector(right, mx * fast * dt);
  camera.position.y += up * fast * dt;
  camera.position.x = THREE.MathUtils.clamp(camera.position.x, -60, 60);
  camera.position.z = THREE.MathUtils.clamp(camera.position.z, -60, 60);
  camera.position.y = THREE.MathUtils.clamp(camera.position.y, 0.3, 30);
  if (input.pressed.has('KeyH')) $('photo-hint').classList.toggle('hidden');
  if (input.pressed.has('PadStart') || input.pressed.has('Escape')) exitPhoto();
}

function pause() {
  game.state = 'paused';
  sound.setMuffled(true);
  renderShopButton();
  hud.show(false);
  touch.reset();
  if (!game.touchMode) input.unlock();
  setOverlay({ title: 'PAUSA', sub: game.missionDef.name, play: 'Continuar', restart: true, results: pauseCard(), cls: 'paused' });
  overlay.classList.remove('hidden');
}
game.pause = pause;
game.endGame = won => endGame(won); // para las capturas automáticas

function endGame(won) {
  if (game.state === 'dead' || game.state === 'won') return;
  game.state = won ? 'won' : 'dead';
  coach.stop();
  lastPhase = null;
  sound.stinger(won ? 'victory' : 'defeat');
  sound.setMuffled(true);
  input.unlock();
  touch.reset();
  const s = game.stats;
  if (won) s.score += Math.max(0, Math.round(3000 - s.time * 5)) + Math.round(player.health * 10);
  s.score = Math.round(s.score * game.diff.score);
  ach.endRun({ missionId: game.missionId, won, diffId: game.diffId, stats: s, wave: game.mission.isWaves ? game.mission.wave : 0 });
  // esquirlas: se conservan siempre; bonificación al completar la misión
  const bonus = won ? Math.round(80 * game.diff.score) : 0;
  const earned = s.shards + bonus;
  meta.shards += earned;
  meta.total += earned;
  saveMeta(meta);
  const acc = s.shots ? Math.round((s.hits / s.shots) * 100) : 0;
  const t = Math.floor(s.time);
  const phaseName = game.mission.phaseName();
  const waves = game.mission.isWaves;
  const rank = waves
    ? `Llegaste a la oleada ${game.mission.wave}`
    : won
      ? s.time < 420 && acc > 45
        ? 'Rango: Cristal Puro'
        : s.time < 600
          ? 'Rango: Salinero Veterano'
          : 'Rango: Superviviente'
      : `Caíste en la fase: ${phaseName}`;
  const best = readJSON(BEST_KEY, null);
  const isBest = !best || !Number.isFinite(best.score) || s.score > best.score;
  if (isBest) writeJSON(BEST_KEY, { score: s.score, won, time: t });
  setOverlay({
    cls: won ? 'win' : 'lose',
    title: waves ? 'FIN DE LA RACHA' : won ? (game.missionId === 'nucleo' ? 'VICTORIA' : 'EXTRAÍDO') : 'DISUELTO',
    sub: won ? game.mission.winText : 'La sal reclama otra silueta.',
    play: won ? 'Jugar otra vez' : 'Reintentar',
    restart: false,
    // la puntuación es la protagonista (cifra grande que sube), luego tres datos y el botín
    results: `
      <div class="res-hero">
        <span class="res-label">PUNTOS</span>
        <b class="res-score" data-count="${s.score}">${s.score.toLocaleString('es')}</b>
        ${isBest ? '<span class="res-chip best">¡RÉCORD!</span>' : `<span class="res-chip"><span>MEJOR</span> <i>${best.score.toLocaleString('es')}</i></span>`}
      </div>
      <div class="stat"><b>${fmtTime(t)}</b><span>TIEMPO</span></div>
      <div class="stat"><b>${acc}%</b><span>PRECISIÓN</span></div>
      <div class="stat"><b>${s.kills}</b><span>BAJAS</span></div>
      <div class="rank">${rank} · <span class="shards-earned">+${earned} ◆ esquirlas${bonus ? ` (incl. ${bonus} por completarla)` : ''}</span></div>`,
  });
  countUp($('results').querySelector('.res-score'));
  showBest();
  // récords por misión y dificultad (se guardan también las derrotas con su puntuación)
  const pm = (progress[game.missionId] = progress[game.missionId] || {});
  pm.records = pm.records || {};
  if (typeof pm.records !== 'object' || Array.isArray(pm.records)) pm.records = {};
  const rec = pm.records[game.diffId] && Number.isFinite(pm.records[game.diffId].best) ? pm.records[game.diffId] : { best: 0 };
  if (s.score > rec.best) rec.best = s.score;
  if (won && (!rec.time || s.time < rec.time)) rec.time = Math.floor(s.time);
  if (waves) rec.wave = Math.max(rec.wave || 0, game.mission.wave);
  pm.records[game.diffId] = rec;
  if (won) pm.won = true;
  writeJSON(PROGRESS_KEY, progress);
  if (won) {
    const i = MISSIONS.findIndex(m => m.id === game.missionId);
    if (MISSIONS[i + 1] && !MISSIONS[i + 1].mode) {
      selectedMission = MISSIONS[i + 1].id;
      setBtn(btnPlay, 'Siguiente misión');
      preloadMission(selectedMission);
    }
    // final de la campaña: epílogo y créditos
    if (game.missionId === 'nucleo') setTimeout(() => showStory('epilogo', showCredits, 'Ver créditos'), 1200);
  }
  renderMissions();
  renderDifficulty();
  renderShopButton();
  overlay.classList.remove('hidden');
  hud.show(false);
}

// ---------- Bucle ----------
const timer = new THREE.Timer();
timer.connect(document);
let navT = 0;
const navTargets = [];
let lastPhase = null;
function frame(time) {
  if (document.body.dataset.state !== game.state) document.body.dataset.state = game.state;
  timer.update(time);
  const dt = Math.min(timer.getDelta(), 0.05);
  input.pollGamepad(dt);
  if (input.pressed.has('PadStart') || (game.state !== 'playing' && input.pressed.has('PadA'))) {
    if (!$('story').classList.contains('hidden')) $('story-go').click();
    else if (!$('credits').classList.contains('hidden')) $('credits-close').click();
    else if (game.state === 'playing') pause();
    else if (game.state === 'photo') {
      /* lo gestiona updatePhoto */
    } else if (!overlay.classList.contains('hidden')) btnPlay.click();
  }
  if (game.state === 'playing' && game.stats) {
    game.stats.time += player.alive ? dt : 0;
    if ((game.touchMode || game.padMode) && settings.aimAssist && player.alive) aimAssist(dt);
    grapple.update(dt, input, game);
    player.update(dt, input, input.sensitivity);
    weapon.update(dt, input, game);
    // campo de flujo hacia el jugador (o la base de las escaleras si está en la plataforma)
    navT -= dt;
    if (navT <= 0) {
      navT = 0.25;
      const pl = game.level.platform,
        P = player.pos;
      navTargets.length = 0;
      if (pl && P.y > pl.y - 0.6 && P.x > pl.minX - 0.3 && P.x < pl.maxX + 0.3 && P.z > pl.minZ - 0.3 && P.z < pl.maxZ + 0.3) {
        for (const r of game.level.ramps) navTargets.push(r.bottom);
      } else navTargets.push(P);
      game.nav.compute(navTargets);
    }
    for (const e of game.enemies) e.update(dt);
    for (let i = game.enemies.length - 1; i >= 0; i--) if (game.enemies[i].removed) game.enemies.splice(i, 1);
    projectiles.update(dt, game);
    pickups.update(dt, game);
    game.mission.update(dt, input);
    coach.update(dt, game);
    if (game.mission.phase !== lastPhase) {
      if (lastPhase) sound.stinger(game.mission.phase === 'boss' ? 'boss' : 'objective');
      lastPhase = game.mission.phase;
    }
    hud.update(dt, game);
    if (game.touchMode) touch.update(!!game.mission.useTarget);
  } else if (game.state === 'photo') {
    updatePhoto(dt);
  } else {
    input.consumeLook();
    if (game.state === 'dead') {
      player.update(dt, input, 0);
      for (const e of game.enemies) e.update(dt);
    }
  }
  effects.update(dt);
  dynamicResolution(dt);
  ambience(dt, time);
  game.level.scatter?.update(camera.position); // detalle del suelo según la distancia
  // la sombra sigue al jugador
  sun.position.copy(player.pos).addScaledVector(sunDir, 80);
  sun.target.position.copy(player.pos);
  input.endFrame();
  post.setHurt(game.state === 'playing' && player.alive ? Math.max(0, (35 - player.health) / 35) : game.state === 'dead' ? 0.8 : 0);
  renderer.info.reset();
  post.render();
  flushTrash();
  perfStats.calls = renderer.info.render.calls;
  perfStats.triangles = renderer.info.render.triangles;
}
// Relámpagos de la tormenta: destello del cielo y la luz ambiente, trueno con retraso
let boltT = 4,
  boltFlash = 0;
function updateStorm(dt) {
  const u = sky.material.uniforms;
  if (!atmos?.storm) {
    u.flash.value = 0;
    return;
  }
  boltT -= dt;
  if (boltT <= 0) {
    boltT = 5 + Math.random() * 9;
    boltFlash = 1;
    const dist = Math.random();
    setTimeout(() => sound.thunder?.(1 - dist * 0.6), 300 + dist * 1800);
  }
  boltFlash = Math.max(0, boltFlash - dt * 4);
  const f = boltFlash > 0.5 ? boltFlash : boltFlash * (Math.sin(performance.now() * 0.05) > 0 ? 1 : 0.3);
  u.flash.value = f * 0.9;
  hemi.intensity = atmos.hemi[2] + f * 2.2;
}

// Ambiente: polvo, música según la fase, pasos, latido y cámara del menú
let lastStep = 0,
  beatT = 0,
  recentHurt = 0;
function ambience(dt, time) {
  dust?.update(dt, player.pos);
  const phaseI = game.mission.intensity();
  sky.material.uniforms.time.value = (time || 0) * 0.001;
  updateStorm(dt);
  // intensidad musical: base de la fase + combate cercano + daño reciente + jefe
  recentHurt = Math.max(0, recentHurt - dt * 0.25);
  let near = 0;
  for (const e of game.enemies) if (e.alive && e.state === 'chase' && e.pos.distanceToSquared(player.pos) < 625) near++;
  const bossOn = game.mission.boss?.active ? 0.35 : 0;
  const combat = Math.min(1, near * 0.11 + recentHurt + bossOn);
  const target = game.state === 'playing' ? Math.min(1, phaseI * 0.5 + combat * 0.6 + 0.05) : game.state === 'dead' ? 0 : 0.2;
  sound.setIntensity(target);
  if (game.state === 'playing' && player.alive) {
    const stepIdx = Math.floor(player.bobT / Math.PI);
    if (stepIdx !== lastStep) {
      lastStep = stepIdx;
      if (player.onGround && player.speed > 1.5) player.inWater ? sound.splash() : sound.step();
    }
    if (player.health <= 30) {
      beatT -= dt;
      if (beatT <= 0) {
        beatT = 0.9;
        sound.heartbeat();
      }
    }
  }
  hero.visible = game.state === 'menu';
  if (game.state === 'menu') {
    // cámara cinematográfica: órbita lenta con grúa y el cristal protagonista a la derecha
    const T = (time || 0) * 0.001;
    const a = T * 0.045 + 0.6;
    const r = 30 + Math.sin(T * 0.07) * 4;
    camera.position.set(Math.sin(a) * r, 9 + Math.sin(T * 0.11) * 2.5, Math.cos(a) * r);
    camera.lookAt(Math.sin(a + 1.9) * 9, 7.5, Math.cos(a + 1.9) * 9);
    // el cristal flota siempre en el tercio derecho del encuadre
    camera.updateMatrixWorld();
    camera.getWorldDirection(_fwd);
    _to.crossVectors(_fwd, camera.up).normalize();
    hero.position.copy(camera.position).addScaledVector(_fwd, 16).addScaledVector(_to, 5.5);
    hero.position.y += 0.6 + Math.sin(T * 0.8) * 0.35;
    hero.rotation.y = T * 0.4;
    heroRings.forEach((g, i) => {
      g.rotation.x = Math.PI / 2 + Math.sin(T * 0.5 + i) * 0.3;
      g.rotation.z = T * (0.3 + i * 0.15) * (i % 2 ? -1 : 1);
    });
    weapon.view.visible = false;
  }
}

// el bucle arranca cuando la primera misión está cargada
Promise.all([firstLoad, langReady]).then(() => {
  player.update(0, input, 1);
  renderer.setAnimationLoop(frame);
  document.body.classList.add('ready');
});

addEventListener('resize', () => {
  checkOrientation();
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  post.resize();
});

setupPWA();
window.salinar = game; // depuración desde la consola
// métricas de rendimiento (pruebas y presupuesto): draw calls, triángulos, memoria y FPS
window.__perf = () => ({
  ...perfStats,
  geometries: renderer.info.memory.geometries,
  textures: renderer.info.memory.textures,
  programs: renderer.info.programs?.length ?? 0,
  pixelRatio: +renderScale.toFixed(2),
  quality: quality.name,
});
