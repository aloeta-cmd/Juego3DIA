import * as THREE from 'three';
import './style.css';
import { buildLevel } from './level.js';
import { Input } from './input.js';
import { Player } from './player.js';
import { Weapon } from './weapon.js';
import { Effects } from './effects.js';
import { Sound } from './audio.js';
import { NavField } from './nav.js';
import { Enemy, Projectiles } from './enemies.js';
import { Pickups } from './pickups.js';
import { Mission } from './mission.js';
import { Hud } from './hud.js';
import { setupPWA } from './pwa.js';

const VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';
const $ = id => document.getElementById(id);

const quality = { shadows: true, enemyScale: 1 };

// ---------- Render ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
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
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sunDir: { value: new THREE.Vector3() } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 sunDir;
      void main(){
        float h = vDir.y;
        vec3 top = vec3(0.16,0.10,0.26), mid = vec3(0.62,0.38,0.52), hor = vec3(0.98,0.70,0.58);
        vec3 c = mix(hor, mid, smoothstep(0.0, 0.18, h));
        c = mix(c, top, smoothstep(0.18, 0.7, h));
        c = mix(c, vec3(0.79,0.60,0.65), smoothstep(0.02, -0.1, h));
        float s = max(dot(normalize(vDir), sunDir), 0.0);
        c += vec3(1.0,0.62,0.35) * (pow(s, 600.0) * 4.0 + pow(s, 12.0) * 0.35);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  })
);
sky.renderOrder = -1;
sky.frustumCulled = false;
camera.add(sky);

const sunDir = new THREE.Vector3(-0.55, 0.32, -0.77).normalize();
sky.material.uniforms.sunDir.value.copy(sunDir);
scene.add(new THREE.HemisphereLight(0xffd6c8, 0x6a5068, 1.25));
const sun = new THREE.DirectionalLight(0xffc49a, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 200 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);

// ---------- Mundo ----------
const level = buildLevel(scene);
const input = new Input(renderer.domElement);
const player = new Player(camera, level);
const weapon = new Weapon(camera, scene);
const effects = new Effects(scene);
const sound = new Sound();
const hud = new Hud();
const nav = new NavField(level);
const projectiles = new Projectiles(scene);
const pickups = new Pickups(scene);

const LEVEL_PICKUPS = [
  ['health', -34, -1], ['ammo', -29, -2], ['ammo', 34, -4], ['health', 29, -5], ['ammo', 2, -39],
  ['health', 0, 2], ['ammo', -2, 2], ['health', -44, 44], ['ammo', 44, -44], ['ammo', 20, 30], ['health', -20, -40],
];

const game = {
  state: 'menu', // menu | playing | paused | dead | won
  scene, camera, level, player, weapon, effects, sound, input, hud, nav, projectiles, pickups, quality,
  enemies: [],
  difficulty: 1,
  stats: null,
  get targets() {
    const t = this.enemies;
    const b = this.mission.boss;
    return b && b.active ? t.concat(b.parts) : t;
  },
  score(n) { this.stats.score += n; },
  spawnEnemy(kind, pos, { hunt = false, patrolForever = false } = {}) {
    const lvl = this.mission.phase === 'valves' ? 1 + this.mission.valvesDone * 0.5 : { defend: 2.5, boss: 3, extract: 3.5 }[this.mission.phase] ?? 1;
    const e = new Enemy(kind, this, lvl);
    e.spawn(pos);
    if (patrolForever) e.patrolTime = Infinity;
    else if (hunt) e.patrolTime = 0.6 + Math.random() * 1.2;
    effects.burst(new THREE.Vector3(pos.x, 0.1, pos.z), new THREE.Vector3(0, 1, 0), 10, 0xe8dcd4, 4, 0.7, 1);
    this.enemies.push(e);
    return e;
  },
  onHit(target, killed, crit) {
    hud.hitmarker(killed, crit);
  },
  onShot() {
    // el disparo se oye: alerta a los Cristálidos cercanos
    for (const e of this.enemies) if (e.alive && e.state === 'patrol' && e.pos.distanceTo(player.pos) < 26) e.alert();
  },
  onEnemyKilled(e) {
    this.stats.kills++;
    this.score(e.cfg.score);
    // recompensas
    const r = Math.random();
    const needHp = player.health < 50 ? 0.25 : 0.12;
    if (r < needHp) pickups.spawn('health', e.pos.clone().setY(Math.max(0, e.cfg.flying ? 0 : e.pos.y)));
    else if (r < needHp + e.cfg.drop * 0.6) pickups.spawn('ammo', e.pos.clone().setY(Math.max(0, e.cfg.flying ? 0 : e.pos.y)));
  },
  onBossKilled() { this.mission.onBossKilled(); },
  victory() { endGame(true); },
};
const mission = new Mission(game);
game.mission = mission;
game.onBossKilled = () => mission.onBossKilled();

player.onJump = () => sound.jump();
player.onLand = v => sound.land(v);
player.onDamage = (amount, from) => {
  sound.hurt();
  game.stats.damageTaken += amount;
  let angle = null;
  if (from) {
    const dx = from.x - player.pos.x, dz = from.z - player.pos.z;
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

// ---------- Flujo de partida ----------
function newGame() {
  for (const e of game.enemies) scene.remove(e.group);
  game.enemies = [];
  projectiles.clear();
  pickups.clear();
  effects.clearDecals();
  hud.clearDamage();
  player.reset();
  weapon.reset();
  game.stats = { score: 0, kills: 0, shots: 0, hits: 0, time: 0, damageTaken: 0 };
  for (const [k, x, z] of LEVEL_PICKUPS) pickups.spawn(k, new THREE.Vector3(x, 0, z), { fixed: true });
  // el botiquín y la munición de la plataforma central están arriba
  for (const it of pickups.items) if (Math.abs(it.group.position.x) < 4 && Math.abs(it.group.position.z) < 4) it.group.position.y = 3;
  mission.reset();
  game.started = true;
}

const overlay = $('overlay');
const lockMsg = $('lock-msg');
const btnPlay = $('btn-play');
const btnRestart = $('btn-restart');
document.querySelectorAll('.version').forEach(el => (el.textContent = `v ${VERSION}`));
const BEST_KEY = 'salinar.best';
function showBest() {
  const b = JSON.parse(localStorage.getItem(BEST_KEY) || 'null');
  $('best').textContent = b ? `Mejor resultado: ${b.score.toLocaleString('es')} puntos (${b.won ? 'misión cumplida' : 'caído'})` : '';
}
showBest();

function setOverlay({ title, sub, play, restart, results, cls = '' }) {
  overlay.className = cls;
  $('overlay-title').textContent = title;
  $('overlay-sub').textContent = sub;
  btnPlay.textContent = play;
  btnRestart.classList.toggle('hidden', !restart);
  const r = $('results');
  r.classList.toggle('hidden', !results);
  if (results) r.innerHTML = results;
}

async function enterPlay() {
  sound.init();
  lockMsg.textContent = '';
  if (game.touchMode) { startPlaying(); return; }
  try { await input.lock(); }
  catch { lockMsg.textContent = 'No se pudo capturar el ratón. Espera un segundo y vuelve a hacer clic.'; }
}

function startPlaying() {
  game.state = 'playing';
  overlay.classList.add('hidden');
  hud.show(true);
}

btnPlay.addEventListener('click', () => {
  if (!game.started || game.state === 'dead' || game.state === 'won') newGame();
  enterPlay();
});
btnRestart.addEventListener('click', () => { newGame(); enterPlay(); });

input.onLockChange = locked => {
  if (locked) startPlaying();
  else if (game.state === 'playing') pause();
};

function pause() {
  game.state = 'paused';
  setOverlay({ title: 'PAUSA', sub: mission.objectiveText().title, play: 'Continuar', restart: true });
  overlay.classList.remove('hidden');
}
game.pause = pause;

function endGame(won) {
  if (game.state === 'dead' || game.state === 'won') return;
  game.state = won ? 'won' : 'dead';
  input.unlock();
  const s = game.stats;
  if (won) s.score += Math.max(0, Math.round(3000 - s.time * 5)) + Math.round(player.health * 10);
  const acc = s.shots ? Math.round((s.hits / s.shots) * 100) : 0;
  const t = Math.floor(s.time);
  const phaseName = { valves: 'Válvulas', defend: 'Defensa', boss: 'Corazón de Salmuera', extract: 'Extracción', done: 'Completa' }[mission.phase];
  const rank = won ? (s.time < 420 && acc > 45 ? 'Rango: Cristal Puro' : s.time < 600 ? 'Rango: Salinero Veterano' : 'Rango: Superviviente') : `Caíste en la fase: ${phaseName}`;
  const best = JSON.parse(localStorage.getItem(BEST_KEY) || 'null');
  const isBest = !best || s.score > best.score;
  if (isBest) localStorage.setItem(BEST_KEY, JSON.stringify({ score: s.score, won, time: t }));
  setOverlay({
    cls: won ? 'win' : 'lose',
    title: won ? 'EXTRAÍDO' : 'DISUELTO',
    sub: won ? 'La salina vuelve a bombear. Los Cristálidos se resquebrajan.' : 'La sal reclama otra silueta.',
    play: won ? 'Jugar otra vez' : 'Reintentar',
    restart: false,
    results: `
      <div class="stat"><b>${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}</b><span>TIEMPO</span></div>
      <div class="stat"><b>${acc}%</b><span>PRECISIÓN</span></div>
      <div class="stat"><b>${s.kills}</b><span>BAJAS</span></div>
      <div class="stat"><b>${s.score.toLocaleString('es')}</b><span>PUNTOS${isBest ? ' · ¡RÉCORD!' : ''}</span></div>
      <div class="rank">${rank}</div>`,
  });
  showBest();
  overlay.classList.remove('hidden');
  hud.show(false);
}

// ---------- Bucle ----------
const timer = new THREE.Timer();
timer.connect(document);
let navT = 0;
const navTargets = [];
function frame(time) {
  timer.update(time);
  const dt = Math.min(timer.getDelta(), 0.05);
  if (game.state === 'playing') {
    game.stats.time += player.alive ? dt : 0;
    player.update(dt, input, input.sensitivity);
    weapon.update(dt, input, game);
    // campo de flujo hacia el jugador (o la base de las escaleras si está en la plataforma)
    navT -= dt;
    if (navT <= 0) {
      navT = 0.25;
      const pl = level.platform, P = player.pos;
      navTargets.length = 0;
      if (P.y > pl.y - 0.6 && P.x > pl.minX - 0.3 && P.x < pl.maxX + 0.3 && P.z > pl.minZ - 0.3 && P.z < pl.maxZ + 0.3) {
        for (const r of level.ramps) navTargets.push(r.bottom);
      } else navTargets.push(P);
      nav.compute(navTargets);
    }
    for (const e of game.enemies) e.update(dt);
    game.enemies = game.enemies.filter(e => !e.removed);
    projectiles.update(dt, game);
    pickups.update(dt, game);
    mission.update(dt, input);
    hud.update(dt, game);
  } else {
    input.consumeLook();
    if (game.state === 'dead') { player.update(dt, input, 0); for (const e of game.enemies) e.update(dt); }
  }
  effects.update(dt);
  // la sombra sigue al jugador
  sun.position.copy(player.pos).addScaledVector(sunDir, 80);
  sun.target.position.copy(player.pos);
  input.endFrame();
  renderer.render(scene, camera);
}
player.update(0, input, 1);
renderer.setAnimationLoop(frame);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

setupPWA();
window.salinar = game; // depuración desde la consola
