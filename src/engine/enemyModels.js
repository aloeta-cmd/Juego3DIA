// Modelos de los Cristálidos (v1.6): siluetas orgánicas y legibles hechas con
// geometría de torno, cápsulas, tubos sobre curvas y poliedros deformados. Cada
// tipo tiene partes animadas (patas, brazos, campana, fragmentos), un detalle
// emisivo que guía la vista (ojos, visor o núcleo) y disolución al morir.
//
// Rendimiento: cada enemigo es UNA malla (cuerpo y partes fusionados); las partes se
// animan en el shader de vértices con una matriz por parte (atributo `aPart`), así
// que cuesta 2 draw calls (caparazón + brillo) y 1 en la sombra, igual que en la v1.5.
// Presupuesto: ≤ 1000 triángulos de cerca; modelo lejano (LOD) ≤ 60 triángulos y 1 draw call.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V2 = (x, y) => new THREE.Vector2(x, y);
const V3 = a => new THREE.Vector3(a[0], a[1], a[2]);

/** Colorea por vértice con un degradado vertical (oscuro abajo, claro arriba) y algo de variación. */
function paint(geo, top, bottom, jitter = 0.05) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const pos = g.attributes.position;
  const ct = new THREE.Color(top),
    cb = new THREE.Color(bottom),
    c = new THREE.Color();
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 3) {
    const k = 1 + ((Math.sin(i * 12.9898) * 43758.5453) % 1) * jitter;
    for (let j = 0; j < 3; j++) {
      const t = (pos.getY(i + j) - min.y) / Math.max(1e-4, max.y - min.y);
      c.copy(cb).lerp(ct, t).multiplyScalar(k);
      col.set([c.r, c.g, c.b], (i + j) * 3);
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
  return g;
}

/** Desplaza los vértices según su posición (deformación orgánica sin romper caras). */
function roughen(geo, amount, seed = 1) {
  const p = geo.attributes.position,
    v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 7.1 + seed) * Math.cos(v.y * 5.3 - seed) * Math.sin(v.z * 6.7 + seed * 2);
    v.multiplyScalar(1 + n * amount);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

const lathe = (profile, seg) =>
  new THREE.LatheGeometry(
    profile.map(([x, y]) => V2(x, y)),
    seg,
  );
const tube = (pts, r, seg = 10, radial = 5) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V3)), seg, r, radial, false);
const at = (g, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) => {
  g.scale(sx, sy, sz);
  g.rotateX(rx);
  g.rotateY(ry);
  g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
};
const merge = list => mergeGeometries(list, false);

// ---------- Geometrías por tipo (se construyen una vez) ----------
const CACHE = {};

function esquirla() {
  const shellTop = 0xc05a7c,
    shellBot = 0x50223a,
    spike = 0xffe0ec;
  const body = merge([
    // tórax en forma de gota, alargado hacia delante (-z)
    paint(
      at(
        lathe(
          [
            [0, -0.5],
            [0.16, -0.42],
            [0.27, -0.2],
            [0.3, 0.05],
            [0.25, 0.28],
            [0.13, 0.45],
            [0, 0.5],
          ],
          8,
        ),
        { rx: -Math.PI / 2, sx: 1.15, sz: 0.85, y: 0.72, z: -0.05 },
      ),
      shellTop,
      shellBot,
    ),
    // abdomen abultado y algo elevado
    paint(
      at(
        lathe(
          [
            [0, -0.45],
            [0.2, -0.38],
            [0.34, -0.1],
            [0.36, 0.12],
            [0.28, 0.32],
            [0.12, 0.44],
            [0, 0.46],
          ],
          8,
        ),
        { rx: -Math.PI / 2 + 0.25, y: 0.86, z: 0.58 },
      ),
      0xd06a8a,
      shellBot,
    ),
    // cabeza y mandíbulas curvas
    paint(at(new THREE.SphereGeometry(0.19, 8, 6), { y: 0.76, z: -0.58, sz: 1.15 }), shellTop, shellBot),
    paint(
      tube(
        [
          [0.08, 0.68, -0.7],
          [0.16, 0.62, -0.86],
          [0.05, 0.58, -0.96],
        ],
        0.026,
        5,
        3,
      ),
      spike,
      0xb06a88,
    ),
    paint(
      tube(
        [
          [-0.08, 0.68, -0.7],
          [-0.16, 0.62, -0.86],
          [-0.05, 0.58, -0.96],
        ],
        0.026,
        5,
        3,
      ),
      spike,
      0xb06a88,
    ),
    // espinas dorsales de cristal, inclinadas hacia atrás
    ...[-0.15, 0.15, 0.45, 0.75].map((z, i) =>
      paint(at(new THREE.ConeGeometry(0.075 - i * 0.008, 0.46 - i * 0.04, 6), { rx: 0.65, y: 1.08 + (i === 3 ? -0.06 : 0), z }), spike, 0xd08aa8),
    ),
  ]);
  // patas: dos trípodes que se alternan al caminar (pivote en el centro del cuerpo)
  const pivot = [0, 0.72, 0];
  const leg = (s, i) => {
    const z = -0.3 + i * 0.3;
    return paint(
      tube(
        [
          [s * 0.22, 0.72, z],
          [s * 0.5, 0.98, z + (i - 1) * 0.1],
          [s * 0.64, 0.5, z + (i - 1) * 0.24],
          [s * 0.7, 0.02, z + (i - 1) * 0.3],
        ],
        0.04,
        8,
        4,
      ),
      0xd27896,
      0x3a1828,
    );
  };
  const legsA = at(merge([leg(-1, 0), leg(1, 1), leg(-1, 2)]), { x: -pivot[0], y: -pivot[1], z: -pivot[2] });
  const legsB = at(merge([leg(1, 0), leg(-1, 1), leg(1, 2)]), { x: -pivot[0], y: -pivot[1], z: -pivot[2] });
  // tres ojos ardientes (relativos al punto del núcleo)
  const eyes = merge([
    paint(at(new THREE.SphereGeometry(0.06, 6, 4), { x: 0, y: 0.03, z: -0.02 }), 0xffffff, 0xffffff),
    paint(at(new THREE.SphereGeometry(0.045, 6, 4), { x: 0.09, y: -0.01, z: 0.03 }), 0xffffff, 0xffffff),
    paint(at(new THREE.SphereGeometry(0.045, 6, 4), { x: -0.09, y: -0.01, z: 0.03 }), 0xffffff, 0xffffff),
  ]);
  const low = merge([
    paint(
      at(
        lathe(
          [
            [0, -0.6],
            [0.3, -0.3],
            [0.36, 0.2],
            [0.2, 0.5],
            [0, 0.6],
          ],
          5,
        ),
        { rx: -Math.PI / 2, y: 0.75, z: 0.05 },
      ),
      shellTop,
      shellBot,
    ),
    paint(at(new THREE.ConeGeometry(0.7, 0.7, 5, 1, true), { y: 0.35, rx: Math.PI }), 0xd27896, 0x3a1828),
  ]);
  return { body, parts: { legsA: { geo: legsA, pivot }, legsB: { geo: legsB, pivot } }, eyes, low };
}

function prisma() {
  const top = 0x6f9cff,
    bot = 0x2b3c94;
  const bell = merge([
    // campana de medusa con faldón que se curva hacia dentro
    paint(
      lathe(
        [
          [0.4, 0.62],
          [0.52, 0.7],
          [0.64, 0.66],
          [0.72, 0.78],
          [0.66, 0.96],
          [0.5, 1.16],
          [0.28, 1.28],
          [0.0, 1.32],
        ],
        12,
      ),
      top,
      bot,
    ),
    // aletas de cristal en la corona
    ...Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2;
      return paint(at(new THREE.ConeGeometry(0.08, 0.5, 5), { rz: -0.55, ry: -a, x: Math.cos(a) * 0.42, z: Math.sin(a) * 0.42, y: 1.32 }), 0xf2fdff, 0xa8e4ff);
    }),
    // halo
    paint(at(new THREE.TorusGeometry(0.9, 0.022, 3, 24), { rx: Math.PI / 2, y: 0.78 }), 0xbfe8ff, 0x8fc8ff),
  ]);
  const pivot = [0, 0.66, 0];
  const tendrils = at(
    merge(
      Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * Math.PI * 2,
          r = 0.3 + (i % 2) * 0.08;
        const x = Math.cos(a) * r,
          z = Math.sin(a) * r;
        return paint(
          tube(
            [
              [x, 0.66, z],
              [x * 1.25, 0.25, z * 1.25],
              [x * 0.8, -0.1, z * 0.8],
              [x * 1.1, -0.55 - (i % 3) * 0.1, z * 1.1],
            ],
            0.03,
            7,
            3,
          ),
          0xb0c8ff,
          0x4a5cc0,
        );
      }),
    ),
    { x: -pivot[0], y: -pivot[1], z: -pivot[2] },
  );
  const core = paint(new THREE.IcosahedronGeometry(0.2, 0), 0xffffff, 0xffffff);
  const low = paint(
    lathe(
      [
        [0, -0.4],
        [0.3, 0.3],
        [0.7, 0.75],
        [0.6, 1.0],
        [0, 1.3],
      ],
      6,
    ),
    top,
    bot,
  );
  return { body: bell, parts: { tendrils: { geo: tendrils, pivot } }, eyes: core, low };
}

function monolito() {
  const top = 0xa88c76,
    bot = 0x4a3c32,
    crystal = 0xffd0a0;
  const body = merge([
    // torso de basalto, encorvado y con relieve irregular
    paint(at(roughen(new THREE.IcosahedronGeometry(0.9, 1), 0.09, 3), { sx: 1.25, sy: 1.05, sz: 0.85, rx: 0.18, y: 1.75, z: 0.05 }), top, bot),
    paint(at(new THREE.SphereGeometry(0.55, 8, 5), { sx: 1.1, sy: 0.7, sz: 0.9, y: 1.02 }), 0x5a4c42, bot),
    // cabeza hundida entre los hombros
    paint(at(roughen(new THREE.DodecahedronGeometry(0.31, 0), 0.06, 7), { y: 2.48, z: -0.42 }), top, 0x3a312b),
    // piernas cortas y pies
    ...[-1, 1].flatMap(s => [
      paint(at(new THREE.CapsuleGeometry(0.26, 0.5, 2, 7), { x: s * 0.42, y: 0.5 }), 0x5a4c42, bot),
      paint(at(new THREE.SphereGeometry(0.3, 7, 4), { x: s * 0.44, y: 0.1, z: -0.08, sy: 0.45, sz: 1.3 }), 0x4a3f37, bot),
    ]),
    // cristales que le crecen en la espalda y los hombros
    ...[
      [-0.7, 2.45, 0.2, 0.5],
      [-0.35, 2.6, 0.35, 0.15],
      [0.05, 2.5, 0.45, -0.1],
      [0.45, 2.55, 0.3, -0.35],
      [0.75, 2.4, 0.15, -0.55],
      [0.15, 2.15, 0.62, 0],
    ].map(([x, y, z, rz]) => paint(at(new THREE.ConeGeometry(0.13, 0.62, 6), { rz, rx: -0.35, x, y, z }), crystal, 0xc88a58)),
  ]);
  // brazo (cuelga desde el hombro): húmero, antebrazo y puño con nudillos de cristal
  const arm = s =>
    merge([
      paint(at(new THREE.CapsuleGeometry(0.21, 0.55, 2, 6), { y: -0.45 }), 0x6a5a4e, bot),
      paint(at(new THREE.CapsuleGeometry(0.27, 0.42, 2, 6), { y: -1.05, z: -0.08 }), 0x5e5046, bot),
      paint(at(roughen(new THREE.IcosahedronGeometry(0.34, 0), 0.06, s + 4), { y: -1.52, z: -0.12 }), 0x6e5e52, bot),
      ...[-0.13, 0, 0.13].map(x => paint(at(new THREE.ConeGeometry(0.06, 0.24, 5), { rx: -Math.PI / 2 - 0.3, x, y: -1.48, z: -0.44 }), crystal, 0xc88a58)),
    ]);
  const shoulder = s => [s * 1.05, 2.15, 0];
  // visor y grietas de magma (relativos al punto del núcleo: el visor)
  const c = [0, 2.52, -0.7];
  const glow = merge([
    paint(at(new THREE.CapsuleGeometry(0.055, 0.32, 2, 6), { rz: Math.PI / 2 }), 0xffffff, 0xffffff),
    paint(
      tube(
        [
          [-0.32, 2.18 - c[1], -0.74 - c[2]],
          [-0.12, 1.95 - c[1], -0.79 - c[2]],
          [-0.2, 1.7 - c[1], -0.8 - c[2]],
          [0.05, 1.45 - c[1], -0.76 - c[2]],
        ],
        0.032,
        6,
        3,
      ),
      0xffffff,
      0xffffff,
    ),
    paint(at(new THREE.OctahedronGeometry(0.15, 0), { sy: 1.4, x: 0.3 - c[0], y: 1.95 - c[1], z: -0.74 - c[2] }), 0xffffff, 0xffffff),
  ]);
  const low = merge([
    paint(at(new THREE.IcosahedronGeometry(1, 0), { sx: 1.3, sy: 1.35, sz: 0.85, y: 1.6 }), top, bot),
    paint(at(new THREE.CylinderGeometry(0.3, 0.3, 1.0, 5), { y: 0.5 }), 0x5a4c42, bot),
  ]);
  return {
    body,
    parts: { armL: { geo: arm(-1), pivot: shoulder(-1), local: true }, armR: { geo: arm(1), pivot: shoulder(1), local: true } },
    eyes: glow,
    low,
  };
}

function espejismo() {
  const top = 0xfbf6ff,
    bot = 0xb8a8f4;
  const body = merge([
    // huso alto y estilizado, acabado en punta (flota)
    paint(
      lathe(
        [
          [0, 0.25],
          [0.1, 0.42],
          [0.2, 0.75],
          [0.25, 1.1],
          [0.22, 1.38],
          [0.15, 1.56],
          [0.17, 1.7],
          [0.1, 1.86],
          [0, 1.92],
        ],
        10,
      ),
      top,
      bot,
    ),
    // máscara pálida
    paint(at(new THREE.SphereGeometry(0.17, 8, 6), { y: 1.63, z: -0.12, sz: 0.55 }), 0xffffff, 0xd8d0f0),
  ]);
  const shards = merge(
    Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2,
        r = 0.55 + (i % 2) * 0.15,
        y = 0.55 + ((i * 0.37) % 1) * 1.0;
      return paint(
        at(new THREE.OctahedronGeometry(0.5, 0), { sx: 0.14, sy: 0.8, sz: 0.36, rz: 0.3 * ((i % 3) - 1), ry: -a, x: Math.cos(a) * r, y, z: Math.sin(a) * r }),
        top,
        0xa898e8,
      );
    }),
  );
  const eyes = merge([
    paint(at(new THREE.CapsuleGeometry(0.032, 0.11, 2, 6), { rz: Math.PI / 2 - 0.25, x: 0.075 }), 0xffffff, 0xffffff),
    paint(at(new THREE.CapsuleGeometry(0.032, 0.11, 2, 6), { rz: Math.PI / 2 + 0.25, x: -0.075 }), 0xffffff, 0xffffff),
  ]);
  const low = paint(
    lathe(
      [
        [0, 0.25],
        [0.3, 0.9],
        [0.25, 1.5],
        [0, 1.92],
      ],
      5,
    ),
    top,
    bot,
  );
  return { body, parts: { shards: { geo: shards, pivot: [0, 0, 0] } }, eyes, low };
}

const BUILDERS = { esquirla, prisma, monolito, espejismo };

// ---------- Malla fusionada, animación por partes en el shader y disolución ----------
/** Une cuerpo y partes en una sola geometría con el atributo `aPart` (0 = cuerpo). */
function fused(kind) {
  const G = (CACHE[kind] ??= BUILDERS[kind]());
  if (G.fused) return G;
  const names = Object.keys(G.parts);
  const tag = (geo, id) => {
    const g = geo.clone();
    g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(id), 1));
    return g;
  };
  const list = [tag(G.body, 0)];
  names.forEach((n, i) => {
    const p = G.parts[n];
    list.push(tag(p.geo.clone().translate(...p.pivot), i + 1));
  });
  G.fused = merge(list);
  G.names = names;
  return G;
}

/** Inserta en un material la animación por partes (y opcionalmente la disolución). */
function addParts(mat, mats, dissolve = null, edge = null) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uPart = { value: mats };
    let head = `uniform mat4 uPart[${mats.length}];\nattribute float aPart;\n`;
    let body = '#include <begin_vertex>\n  transformed = (uPart[int(aPart + 0.5)] * vec4(transformed, 1.0)).xyz;';
    if (dissolve) {
      sh.uniforms.uDissolve = dissolve;
      sh.uniforms.uEdge = edge;
      head += 'varying vec3 vDisPos;\n';
      body = '#include <begin_vertex>\n  vDisPos = position;\n  transformed = (uPart[int(aPart + 0.5)] * vec4(transformed, 1.0)).xyz;';
      sh.fragmentShader =
        'uniform float uDissolve;\nuniform vec3 uEdge;\nvarying vec3 vDisPos;\n' +
        sh.fragmentShader.replace(
          '#include <dithering_fragment>',
          `#include <dithering_fragment>
  float dn = fract(sin(dot(floor(vDisPos * 9.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  if (dn < uDissolve) discard;
  if (uDissolve > 0.0 && dn < uDissolve + 0.12) gl_FragColor.rgb += uEdge * 2.2;`,
        );
    }
    sh.vertexShader = head + sh.vertexShader.replace('#include <begin_vertex>', body);
  };
  mat.customProgramCacheKey = () => `cristalido-${mats.length}-${dissolve ? 1 : 0}`;
}

/** Disolución simple (sin partes) para el brillo y el modelo lejano. */
function addDissolve(mat, dissolve, edge) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uDissolve = dissolve;
    sh.uniforms.uEdge = edge;
    sh.vertexShader = 'varying vec3 vDisPos;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vDisPos = position;');
    sh.fragmentShader =
      'uniform float uDissolve;\nuniform vec3 uEdge;\nvarying vec3 vDisPos;\n' +
      sh.fragmentShader.replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
  float dn = fract(sin(dot(floor(vDisPos * 9.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  if (dn < uDissolve) discard;
  if (uDissolve > 0.0 && dn < uDissolve + 0.12) gl_FragColor.rgb += uEdge * 2.2;`,
      );
  };
  mat.customProgramCacheKey = () => 'cristalido-disolucion';
}

const _inv = new THREE.Matrix4();

// Reserva de modelos por tipo: al morir, el modelo vuelve aquí y lo usa el siguiente enemigo.
// Así aparecer no crea materiales ni matrices, y la memoria no crece con las oleadas.
const POOL = {};

/** Modelo listo para usar: uno de la reserva o, si no queda, uno nuevo. */
export function takeEnemyModel(kind, cfg, opts = {}) {
  const rig = POOL[kind]?.pop();
  if (!rig) return buildEnemyModel(kind, cfg, opts);
  rig.reset();
  rig.setShadows(!!opts.shadows);
  return rig;
}

/** Devuelve el modelo a la reserva. */
export function returnEnemyModel(rig) {
  rig.root.removeFromParent();
  (POOL[rig.kind] ??= []).push(rig);
}

/**
 * Crea el modelo de un enemigo: { root, body, core, shell, glow, parts, animate(e, dt), sync(), setFar(), setShadows(), setDissolve(), dispose() }.
 * `parts` son nodos (Object3D, no mallas) cuya transformación se lleva al shader con sync().
 * El núcleo (ojos/visor) se coloca en (0, cfg.coreY, cfg.coreZ): ahí cuentan los críticos.
 */
export function buildEnemyModel(kind, cfg, { shadows = false } = {}) {
  const G = fused(kind);
  const glass = kind === 'espejismo';
  const dissolve = { value: 0 };
  const shell = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: glass ? 0.2 : 0.42,
    metalness: glass ? 0.25 : 0.16,
    transparent: glass,
    opacity: glass ? 0.8 : 1,
    emissive: glass ? 0x3a2a78 : 0x000000,
  });
  const baseEmissive = shell.emissive.clone();
  const glow = new THREE.MeshStandardMaterial({ color: cfg.core, emissive: cfg.core, emissiveIntensity: 1.6, roughness: 0.3, flatShading: true });
  const lowMat = shell.clone();
  const mats = [new THREE.Matrix4(), ...G.names.map(() => new THREE.Matrix4())];
  addParts(shell, mats, dissolve, { value: new THREE.Color(cfg.core) });
  addDissolve(glow, dissolve, { value: new THREE.Color(0xffffff) });
  addDissolve(lowMat, dissolve, { value: new THREE.Color(cfg.core) });
  // sombra con la misma pose animada
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  addParts(depth, mats);

  const root = new THREE.Group();
  const full = new THREE.Group();
  root.add(full);
  const body = new THREE.Mesh(G.fused, shell);
  body.customDepthMaterial = depth;
  body.castShadow = shadows;
  full.add(body);
  const parts = { body: new THREE.Object3D() };
  const pivots = [[0, 0, 0]];
  for (const n of G.names) {
    const o = new THREE.Object3D();
    o.position.set(...G.parts[n].pivot);
    parts[n] = o;
    pivots.push(G.parts[n].pivot);
  }
  const nodes = Object.values(parts);
  const core = new THREE.Mesh(G.eyes, glow);
  core.position.set(0, cfg.coreY, cfg.coreZ);
  full.add(core);
  const low = new THREE.Mesh(G.low, lowMat);
  low.visible = false;
  root.add(low);

  return {
    kind,
    root,
    body,
    core,
    shell,
    glow,
    parts,
    baseEmissive,
    far: false,
    phase: Math.random() * 6,
    sync() {
      for (let i = 0; i < nodes.length; i++) {
        const o = nodes[i];
        o.updateMatrix();
        const p = pivots[i];
        mats[i].multiplyMatrices(o.matrix, _inv.makeTranslation(-p[0], -p[1], -p[2]));
      }
    },
    /** Deja el modelo como recién creado. */
    reset() {
      for (const o of [root, ...nodes]) {
        o.position.set(0, 0, 0);
        o.rotation.set(0, 0, 0);
        o.scale.set(1, 1, 1);
      }
      for (let i = 1; i < nodes.length; i++) nodes[i].position.set(...pivots[i]);
      for (const m of mats) m.identity();
      dissolve.value = 0;
      shell.emissive.copy(baseEmissive);
      shell.opacity = glass ? 0.8 : 1;
      glow.emissiveIntensity = 1.6;
      this.setFar(false);
      this.phase = Math.random() * 6;
    },
    setFar(far) {
      if (far === this.far) return;
      this.far = far;
      full.visible = !far;
      low.visible = far;
    },
    setShadows(on) {
      body.castShadow = on;
    },
    setDissolve(x) {
      dissolve.value = x;
    },
    dispose() {
      shell.dispose();
      glow.dispose();
      lowMat.dispose();
      depth.dispose();
    },
    animate(e, dt) {
      ANIMATE[kind].call(this, e, dt);
      this.sync();
    },
  };
}

// ---------- Animación por partes ----------
const lerp = THREE.MathUtils.lerp;
const ANIMATE = {
  esquirla(e, dt) {
    const sp = Math.hypot(e.vel.x, e.vel.z);
    const k = Math.min(1, sp / 4);
    this.phase += dt * (4 + sp * 2.2);
    const s = Math.sin(this.phase);
    const { legsA, legsB } = this.parts;
    // trípodes alternos: uno se levanta y adelanta mientras el otro apoya
    legsA.rotation.x = s * 0.32 * k;
    legsB.rotation.x = -s * 0.32 * k;
    legsA.position.y = 0.72 + Math.max(0, s) * 0.07 * k;
    legsB.position.y = 0.72 + Math.max(0, -s) * 0.07 * k;
    // respiración y amenaza: al preparar el mordisco, abre las patas delanteras
    const lunge = e.act === 'lunge' ? 1 : 0;
    legsA.rotation.z = lerp(legsA.rotation.z, lunge * 0.25, dt * 10);
    legsB.rotation.z = lerp(legsB.rotation.z, -lunge * 0.25, dt * 10);
    this.parts.body.scale.y = 1 + Math.sin(e.t * 3.2) * 0.03;
  },
  prisma(e, dt) {
    const pulse = Math.sin(e.t * 2.3);
    const aim = e.act === 'aim' ? 1 - e.actT / 0.55 : 0;
    // la campana late; al apuntar se contrae y los tentáculos se abren
    const sxz = 1 + pulse * 0.05 - aim * 0.14;
    this.parts.body.scale.set(sxz, 1 - pulse * 0.06 + aim * 0.08, sxz);
    const t = this.parts.tendrils;
    t.scale.set(1 + aim * 0.35, 1 + Math.sin(e.t * 2.3 - 0.9) * 0.12 - aim * 0.2, 1 + aim * 0.35);
    t.rotation.y += dt * (0.4 + aim * 3);
    t.rotation.x = Math.sin(e.t * 1.1) * 0.12;
  },
  monolito(e, dt) {
    const sp = Math.hypot(e.vel.x, e.vel.z);
    const sw = Math.sin(e.t * 5) * Math.min(1, sp);
    const { armL, armR } = this.parts;
    let ax = sw * 0.5,
      bx = -sw * 0.5,
      z = 0;
    if (e.act === 'windup') {
      const p = 1 - e.actT / 0.9;
      ax = bx = -2.3 * p;
      z = 0.15 * p;
    } // los alza para embestir
    else if (e.act === 'charge') {
      ax = bx = -1.25;
    } else if (e.act === 'slam') {
      ax = bx = e.actT > 0.2 ? -2.6 : 0.5;
    } else if (e.act === 'stun') {
      ax = bx = 0.35;
      z = 0.25;
    }
    armL.rotation.x = lerp(armL.rotation.x, ax, dt * 9);
    armR.rotation.x = lerp(armR.rotation.x, bx, dt * 9);
    armL.rotation.z = lerp(armL.rotation.z, -z, dt * 8);
    armR.rotation.z = lerp(armR.rotation.z, z, dt * 8);
    this.parts.body.scale.setScalar(1 + Math.sin(e.t * 1.6) * 0.012);
  },
  espejismo(e, dt) {
    const s = this.parts.shards;
    const charging = e.act === 'beam' ? 1 : 0;
    // los fragmentos orbitan; al cargar el rayo se frenan y se cierran hacia delante
    s.rotation.y += dt * (1.3 - charging * 1.1);
    const sc = lerp(s.scale.x, 1 - charging * 0.35, dt * 6);
    s.scale.set(sc, 1, sc);
    s.position.y = Math.sin(e.t * 1.7) * 0.06;
    this.parts.body.rotation.z = Math.sin(e.t * 1.3) * 0.05;
  },
};

/** Estadísticas de un modelo (para pruebas y presupuesto). */
export function modelStats(kind) {
  const G = (CACHE[kind] ??= BUILDERS[kind]());
  const tris = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
  const full = tris(G.body) + Object.values(G.parts).reduce((s, p) => s + tris(p.geo), 0) + tris(G.eyes);
  return { triangles: Math.round(full), lowTriangles: Math.round(tris(G.low)), drawCalls: 2, lowDrawCalls: 1 };
}

export const ENEMY_KINDS = Object.keys(BUILDERS);
