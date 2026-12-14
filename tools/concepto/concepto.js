// Hoja de concepto «antes / después» de los Cristálidos, renderizada con el propio motor
// (misma luz, niebla y tono que la Salina). Se abre con `vite` en /tools/concepto/.
import * as THREE from 'three';
import { buildEnemyModel, modelStats } from '../../src/engine/enemyModels.js';
import { ENEMIES } from '../../src/content/index.js';
import { MODELS as OLD, buildModels } from './legacyModels.js';

const KINDS = ['esquirla', 'prisma', 'monolito', 'espejismo'];
const NAMES = { esquirla: 'Esquirla', prisma: 'Prisma', monolito: 'Monolito', espejismo: 'Espejismo' };
const ANGLES = [
  ['frente', 0.35],
  ['perfil', Math.PI / 2],
  ['espalda', Math.PI * 0.85],
];
const CW = 230,
  CH = 250,
  LABEL = 150,
  HEAD = 70;
const W = LABEL + CW * 6 + 30,
  H = HEAD + CH * 4 + 50;

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.setScissorTest(true);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xffd6c8, 0x6a5068, 0.95));
const sun = new THREE.DirectionalLight(0xffc49a, 2.6);
sun.position.set(-5.5, 3.2, -7.7).multiplyScalar(2);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
scene.add(sun);
const ground = new THREE.Mesh(new THREE.CircleGeometry(3, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe8b9b4, roughness: 0.95 }));
ground.receiveShadow = true;
scene.add(ground);

buildModels();
function oldModel(kind) {
  const cfg = ENEMIES[kind];
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    OLD[kind].body,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.3,
      metalness: 0.15,
      transparent: kind === 'espejismo',
      opacity: kind === 'espejismo' ? 0.45 : 1,
    }),
  );
  const core = new THREE.Mesh(
    OLD[kind].core,
    new THREE.MeshStandardMaterial({ color: cfg.core, emissive: cfg.core, emissiveIntensity: 1.5, flatShading: true }),
  );
  const old = { esquirla: [0.78, -0.28], prisma: [0.75, 0], monolito: [1.85, -0.45], espejismo: [1.3, 0] }[kind];
  core.position.set(0, old[0], old[1]);
  body.castShadow = true;
  g.add(body, core);
  return g;
}
function newModel(kind) {
  const rig = buildEnemyModel(kind, ENEMIES[kind], { shadows: true });
  // pose de reposo: un instante de animación para que se vea viva
  rig.animate({ t: 0.6, vel: { x: 2, z: 0 }, act: null, actT: 0 }, 0.1);
  return rig.root;
}

const cam = new THREE.PerspectiveCamera(30, CW / CH, 0.1, 50);
function cell(x, y, obj, kind, angle) {
  const h = { esquirla: 1.3, prisma: 1.6, monolito: 2.9, espejismo: 2.0 }[kind];
  const fly = kind === 'prisma' ? 0.9 : kind === 'espejismo' ? 0.5 : 0;
  obj.position.y = fly;
  scene.add(obj);
  const d = h * 2.3 + 1.2;
  const cy = fly + h * 0.5;
  // el frente del modelo mira a -z
  cam.position.set(Math.sin(angle) * -d * 0 + Math.sin(angle + Math.PI) * d, cy + h * 0.35, Math.cos(angle + Math.PI) * d);
  cam.lookAt(0, cy, 0);
  const gy = H - y - CH;
  renderer.setViewport(x, gy, CW, CH);
  renderer.setScissor(x, gy, CW, CH);
  renderer.setClearColor(0xc99aa6);
  renderer.render(scene, cam);
  scene.remove(obj);
}

renderer.setViewport(0, 0, W, H);
renderer.setScissor(0, 0, W, H);
renderer.setClearColor(0x1b1220);
renderer.clear();
const stats = {};
KINDS.forEach((kind, r) => {
  ANGLES.forEach(([, a], c) => {
    cell(LABEL + c * CW, HEAD + r * CH, oldModel(kind), kind, a);
    cell(LABEL + 30 + (3 + c) * CW, HEAD + r * CH, newModel(kind), kind, a);
  });
  stats[kind] = modelStats(kind);
});

// textos encima del lienzo WebGL (para la captura)
const ov = document.createElement('canvas');
ov.width = W;
ov.height = H;
Object.assign(ov.style, { position: 'absolute', left: 0, top: 0 });
document.body.appendChild(ov);
const c2 = ov.getContext('2d');
c2.fillStyle = '#f2a47a';
c2.font = '600 28px system-ui, sans-serif';
c2.fillText('Cristálidos · hoja de concepto v1.6', LABEL, 34);
c2.font = '15px system-ui, sans-serif';
c2.fillStyle = '#e7d6de';
c2.fillText('ANTES (v1.5) · frente · perfil · espalda', LABEL, 60);
c2.fillText('DESPUÉS (v1.6) · frente · perfil · espalda', LABEL + 30 + 3 * CW, 60);
KINDS.forEach((kind, r) => {
  const y = HEAD + r * CH;
  c2.fillStyle = '#ffffff';
  c2.font = '600 20px system-ui, sans-serif';
  c2.fillText(NAMES[kind], 16, y + 34);
  c2.font = '13px system-ui, sans-serif';
  c2.fillStyle = '#cbb6c4';
  const s = stats[kind];
  c2.fillText(`${s.triangles} tri · ${s.drawCalls} draw`, 16, y + 58);
  c2.fillText(`lejos: ${s.lowTriangles} tri · 1 draw`, 16, y + 76);
  c2.fillStyle = '#' + new THREE.Color(ENEMIES[kind].core).getHexString();
  c2.beginPath();
  c2.arc(24, y + 100, 8, 0, Math.PI * 2);
  c2.fill();
  c2.fillStyle = '#' + new THREE.Color(ENEMIES[kind].body).getHexString();
  c2.beginPath();
  c2.arc(46, y + 100, 8, 0, Math.PI * 2);
  c2.fill();
});
c2.fillStyle = '#8f7a88';
c2.font = '12px system-ui, sans-serif';
c2.fillText('Renderizado con three.js y la luz de la Salina (hemisférica + sol, ACES). Mismos colores que en el juego.', LABEL, H - 18);
window.__stats = stats;
window.__done = true;
