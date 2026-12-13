import * as THREE from 'three';
import './style.css';
import { buildLevel } from './level.js';
import { Input } from './input.js';
import { Player } from './player.js';
import { Weapon } from './weapon.js';
import { Effects } from './effects.js';
import { Sound } from './audio.js';
import { setupPWA } from './pwa.js';

const VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';

// ---------- Render ----------
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
app.appendChild(renderer.domElement);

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
camera.add(sky); // sigue a la cámara

const sunDir = new THREE.Vector3(-0.55, 0.32, -0.77).normalize();
sky.material.uniforms.sunDir.value.copy(sunDir);
scene.add(new THREE.HemisphereLight(0xffd6c8, 0x6a5068, 1.25));
const sun = new THREE.DirectionalLight(0xffc49a, 2.6);
sun.position.copy(sunDir).multiplyScalar(80);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const sc = sun.shadow.camera;
sc.left = -60; sc.right = 60; sc.top = 60; sc.bottom = -60; sc.near = 1; sc.far = 200;
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);

// ---------- Juego ----------
const level = buildLevel(scene);
const input = new Input(renderer.domElement);
const player = new Player(camera, level);
const weapon = new Weapon(camera, scene);
const effects = new Effects(scene);
const sound = new Sound();

player.onJump = () => sound.jump();
player.onLand = v => sound.land(v);

const game = {
  state: 'menu', // menu | playing | paused
  level, player, weapon, effects, sound, input,
  targets: [],
  onHit: (t, killed) => showHitmarker(killed),
};

// ---------- HUD ----------
const $ = id => document.getElementById(id);
const hud = { mag: $('ammo-mag'), res: $('ammo-res'), ammo: $('ammo'), reload: $('reload-hint'), hit: $('hitmarker') };
let hitTimer = 0;
function showHitmarker(kill) {
  hud.hit.classList.add('on');
  hud.hit.classList.toggle('kill', !!kill);
  hitTimer = kill ? 0.25 : 0.1;
}
let lastHud = '';
function updateHud(dt) {
  const key = `${weapon.ammo}|${weapon.reserve}|${weapon.reloading}`;
  if (key !== lastHud) {
    lastHud = key;
    hud.mag.textContent = weapon.reloading ? '··' : weapon.ammo;
    hud.res.textContent = weapon.reserve;
    hud.ammo.classList.toggle('low', weapon.ammo <= 6);
    hud.reload.classList.toggle('hidden', weapon.reloading || weapon.ammo > 6 || weapon.reserve === 0);
  }
  if (hitTimer > 0) { hitTimer -= dt; if (hitTimer <= 0) hud.hit.classList.remove('on'); }
}

// ---------- Menú / pausa ----------
const overlay = $('overlay');
const lockMsg = $('lock-msg');
document.querySelectorAll('.version').forEach(el => (el.textContent = `v ${VERSION}`));

async function play() {
  sound.init();
  lockMsg.textContent = '';
  try {
    await input.lock();
  } catch {
    lockMsg.textContent = 'No se pudo capturar el ratón. Espera un segundo y vuelve a hacer clic.';
  }
}
$('btn-play').addEventListener('click', play);

input.onLockChange = locked => {
  if (locked) {
    game.state = 'playing';
    overlay.classList.add('hidden');
  } else if (game.state === 'playing') {
    pause();
  }
};

function pause() {
  game.state = 'paused';
  overlay.classList.remove('hidden');
  $('btn-play').textContent = 'Continuar';
  $('overlay-title').textContent = 'PAUSA';
}

// ---------- Bucle ----------
const timer = new THREE.Timer();
timer.connect(document);
function frame(time) {
  timer.update(time);
  const dt = Math.min(timer.getDelta(), 0.05);
  if (game.state === 'playing') {
    player.update(dt, input, input.sensitivity);
    weapon.update(dt, input, game);
  } else {
    input.consumeLook();
  }
  effects.update(dt);
  // la sombra sigue al jugador
  sun.position.copy(player.pos).addScaledVector(sunDir, 80);
  sun.target.position.copy(player.pos);
  updateHud(dt);
  input.endFrame();
  renderer.render(scene, camera);
}
// cámara inicial
player.update(0, input, 1);
renderer.setAnimationLoop(frame);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

setupPWA();

// para depurar desde la consola
window.salinar = game;
