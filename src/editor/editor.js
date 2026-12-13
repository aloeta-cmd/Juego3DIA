// Editor de niveles en el navegador (?editor). Coloca cajas, escalones,
// cilindros, cristales, farolas, puntos de aparición, botín, anclajes e inicio
// sobre una rejilla; valida y exporta JSON con el formato de
// src/content/levels/*.json, que el juego carga sin tocar el motor.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { validate, SCHEMAS } from '../content/schema.js';
import { ATMOSPHERES } from '../content/index.js';
import { overlapping } from '../engine/levelcheck.js';
import './editor.css';

const KEY = 'salinar.editor';
const TEST_KEY = 'salinar.editorLevel';
const SNAP = 0.5;
const A = 50;

const TOOLS = [
  { id: 'select', label: 'Seleccionar', key: 'V' },
  { id: 'box', label: 'Caja', key: 'B' },
  { id: 'step', label: 'Escalón', key: 'S' },
  { id: 'cyl', label: 'Cilindro', key: 'C' },
  { id: 'crystal', label: 'Cristal', key: 'K' },
  { id: 'lamp', label: 'Farola', key: 'L' },
  { id: 'spawn', label: 'Aparición', key: 'P' },
  { id: 'ammo', label: 'Munición', key: 'M' },
  { id: 'health', label: 'Botiquín', key: 'H' },
  { id: 'anchor', label: 'Anclaje', key: 'G' },
  { id: 'start', label: 'Inicio', key: 'I' },
];

const snap = v => Math.round(v / SNAP) * SNAP;
const blank = () => ({
  id: 'mi-nivel',
  name: 'Mi nivel',
  atmosphere: 'salina',
  walls: true,
  playerStart: [0, 0, 40],
  boxes: [],
  cylinders: [],
  crystals: [],
  lamps: [],
  spawns: [
    [-40, 0, -40],
    [40, 0, -40],
  ],
  pickups: [],
  anchors: [],
});

export function startEditor() {
  document.body.classList.add('editor', 'ready');
  document.title = 'Salinar · Editor de niveles';
  let data;
  try {
    data = JSON.parse(localStorage.getItem(KEY) || 'null') || blank();
  } catch {
    data = blank();
  }

  // ---------- Interfaz ----------
  const root = document.createElement('div');
  root.id = 'ed';
  root.innerHTML = `
    <header class="ed-top">
      <b class="ed-brand">◆ SALINAR <span>Editor de niveles</span></b>
      <input id="ed-name" aria-label="Nombre del nivel" />
      <label>Ambiente <select id="ed-atmos">${Object.keys(ATMOSPHERES)
        .map(k => `<option value="${k}">${k}</option>`)
        .join('')}</select></label>
      <label><input type="checkbox" id="ed-walls" /> Muros</label>
      <span class="ed-sp"></span>
      <button id="ed-new">Nuevo</button>
      <button id="ed-import">Importar</button>
      <button id="ed-export">Exportar JSON</button>
      <button id="ed-test" class="primary">Probar ▶</button>
      <a href="./" class="ed-back">Volver al juego</a>
      <input type="file" id="ed-file" accept=".json,application/json" hidden />
    </header>
    <nav class="ed-tools">${TOOLS.map(t => `<button data-tool="${t.id}" title="${t.label} (${t.key})"><span>${t.label}</span><kbd>${t.key}</kbd></button>`).join('')}</nav>
    <aside class="ed-side">
      <section><h3>Selección</h3><div id="ed-props"><p class="ed-hint">Elige una herramienta y haz clic en el suelo para colocar. Con «Seleccionar», haz clic en un objeto para editarlo y arrástralo para moverlo.</p></div></section>
      <section><h3>Validación</h3><ul id="ed-issues"></ul></section>
      <section><h3>Atajos</h3><p class="ed-hint">Supr: borrar · Ctrl/⌘+D: duplicar · flechas: mover (Mayús: ×4) · RePág/AvPág: altura · rueda: zoom · arrastre derecho: girar la cámara</p></section>
    </aside>
    <div id="ed-toast"></div>`;
  document.body.appendChild(root);
  const $ = s => root.querySelector(s);

  // ---------- Escena ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.domElement.className = 'ed-canvas';
  document.body.insertBefore(renderer.domElement, root); // el lienzo debajo de la interfaz
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a1220);
  scene.fog = new THREE.Fog(0x1a1220, 120, 260);
  const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 500);
  camera.position.set(0, 70, 70);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.target.set(0, 0, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.4));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(30, 60, 20);
  scene.add(sun);
  const grid = new THREE.GridHelper(2 * A, (2 * A) / 5, 0x8a7a90, 0x4a3f52);
  scene.add(grid);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2 * A, 2 * A).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a3040 }));
  ground.position.y = -0.01;
  scene.add(ground);
  const entities = new THREE.Group();
  scene.add(entities);
  const selBox = new THREE.BoxHelper(new THREE.Object3D(), 0xffcf8a);
  selBox.visible = false;
  scene.add(selBox);

  let tool = 'select';
  let sel = null; // { list, index }
  const ray = new THREE.Raycaster();
  const mouse = new THREE.Vector2();

  // ---------- Representación de cada entidad ----------
  const mat = c => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.6 });
  function meshFor(kind, e) {
    let m;
    if (kind === 'boxes') {
      m = new THREE.Mesh(new THREE.BoxGeometry(e.w, e.h, e.d), mat(e.color));
      m.position.set(e.x, (e.y || 0) + e.h / 2, e.z);
      if (e.nav === false) m.material.emissive = new THREE.Color(0x203030);
    } else if (kind === 'cylinders') {
      m = new THREE.Mesh(new THREE.CylinderGeometry(e.r, e.r, e.h, 12), mat(e.color));
      m.position.set(e.x, (e.y || 0) + e.h / 2, e.z);
    } else if (kind === 'crystals') {
      m = new THREE.Mesh(
        new THREE.ConeGeometry(e.r, e.h, 5),
        new THREE.MeshStandardMaterial({ color: e.color, emissive: e.color, emissiveIntensity: 0.5, flatShading: true }),
      );
      m.position.set(e.x, (e.y || 0) + e.h / 2, e.z);
    } else if (kind === 'lamps') {
      m = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 4.2, 6), mat(0xffa040));
      m.position.set(e[0], (e[1] || 0) + 2.1, e[2]);
    } else if (kind === 'spawns') {
      m = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2, 6), mat(0xff5f7a));
      m.position.set(e[0], (e[1] || 0) + 1, e[2]);
    } else if (kind === 'pickups') {
      m = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), mat(e.kind === 'health' ? 0xff7fa8 : 0xffa040));
      m.position.set(e.x, (e.y || 0) + 0.6, e.z);
    } else if (kind === 'anchors') {
      m = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.12, 6, 16), mat(0x7fe8ff));
      m.position.set(e[0], e[1], e[2]);
    } else if (kind === 'start') {
      m = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2.2, 3).rotateX(-Math.PI / 2), mat(0x7fe0c0));
      m.position.set(e[0], (e[1] || 0) + 1, e[2]);
    }
    m.userData = { kind, entity: e };
    return m;
  }

  function rebuild() {
    entities.clear();
    for (const kind of ['boxes', 'cylinders', 'crystals', 'lamps', 'spawns', 'pickups', 'anchors']) {
      (data[kind] || []).forEach((e, i) => {
        const m = meshFor(kind, e);
        m.userData.index = i;
        entities.add(m);
      });
    }
    entities.add(meshFor('start', data.playerStart));
    updateSelection();
    validateLevel();
    localStorage.setItem(KEY, JSON.stringify(data));
  }

  function updateSelection() {
    const m = sel && entities.children.find(c => c.userData.kind === sel.kind && (sel.kind === 'start' || c.userData.index === sel.index));
    selBox.visible = !!m;
    if (m) selBox.setFromObject(m);
    renderProps(m?.userData.entity);
  }

  // ---------- Propiedades ----------
  const FIELDS = {
    boxes: [['x'], ['y'], ['z'], ['w', 'ancho'], ['h', 'alto'], ['d', 'fondo'], ['color'], ['nav', 'bloquea el paso', 'bool'], ['glow', 'brilla', 'bool']],
    cylinders: [['x'], ['y'], ['z'], ['r', 'radio'], ['h', 'alto'], ['color'], ['solid', 'sólido', 'bool']],
    crystals: [['x'], ['y'], ['z'], ['r', 'radio'], ['h', 'alto'], ['color']],
    pickups: [['x'], ['y'], ['z']],
  };
  function renderProps(e) {
    const box = $('#ed-props');
    if (!e) {
      box.innerHTML = '<p class="ed-hint">Nada seleccionado.</p>';
      return;
    }
    const kind = sel.kind;
    const arr = Array.isArray(e);
    const fields = arr
      ? [
          ['0', 'x'],
          ['1', 'y'],
          ['2', 'z'],
        ]
      : FIELDS[kind];
    box.innerHTML =
      `<p class="ed-kind">${TOOLS.find(t => kindOf(t.id) === kind)?.label || kind}</p>` +
      fields
        .map(([k, label = k, type]) => {
          const v = e[k] ?? (k === 'nav' || k === 'solid' ? true : k === 'glow' ? false : 0);
          if (k === 'color') return `<label>color <input type="color" data-k="${k}" value="${v}" /></label>`;
          if (type === 'bool') return `<label>${label} <input type="checkbox" data-k="${k}" ${v ? 'checked' : ''} /></label>`;
          return `<label>${label} <input type="number" step="0.5" data-k="${k}" value="${v}" /></label>`;
        })
        .join('') +
      (kind !== 'start' ? '<div class="ed-row"><button id="ed-dup">Duplicar</button><button id="ed-del" class="danger">Borrar</button></div>' : '');
    box.querySelectorAll('input').forEach(inp =>
      inp.addEventListener('input', () => {
        const k = inp.dataset.k;
        const val = inp.type === 'checkbox' ? inp.checked : inp.type === 'color' ? inp.value : +inp.value;
        if (arr) e[+k] = val;
        else e[k] = val;
        rebuild();
      }),
    );
    $('#ed-dup')?.addEventListener('click', duplicate);
    $('#ed-del')?.addEventListener('click', remove);
  }

  const kindOf = t =>
    ({
      box: 'boxes',
      step: 'boxes',
      cyl: 'cylinders',
      crystal: 'crystals',
      lamp: 'lamps',
      spawn: 'spawns',
      ammo: 'pickups',
      health: 'pickups',
      anchor: 'anchors',
      start: 'start',
    })[t];

  function place(p) {
    const x = snap(p.x),
      z = snap(p.z);
    let e;
    switch (tool) {
      case 'box':
        e = { x, y: 0, z, w: 4, h: 2.5, d: 4, color: '#6e6a70' };
        break;
      case 'step':
        e = { x, y: 0, z, w: 3, h: 0.5, d: 0.8, color: '#7a8494', nav: false };
        break;
      case 'cyl':
        e = { x, y: 0, z, r: 1, h: 4, color: '#5b6470', solid: true };
        break;
      case 'crystal':
        e = { x, y: 0, z, r: 0.5, h: 2.5, color: '#7fe8ff' };
        break;
      case 'lamp':
        e = [x, 0, z];
        break;
      case 'spawn':
        e = [x, 0, z];
        break;
      case 'ammo':
      case 'health':
        e = { kind: tool, x, y: 0, z };
        break;
      case 'anchor':
        e = [x, 6, z];
        break;
      case 'start':
        data.playerStart = [x, 0, z];
        sel = { kind: 'start' };
        rebuild();
        return;
      default:
        return;
    }
    const kind = kindOf(tool);
    (data[kind] ||= []).push(e);
    sel = { kind, index: data[kind].length - 1 };
    rebuild();
  }

  function remove() {
    if (!sel || sel.kind === 'start') return;
    data[sel.kind].splice(sel.index, 1);
    sel = null;
    rebuild();
  }
  function duplicate() {
    if (!sel || sel.kind === 'start') return;
    const copy = structuredClone(data[sel.kind][sel.index]);
    if (Array.isArray(copy)) copy[0] += 2;
    else copy.x += 2;
    data[sel.kind].push(copy);
    sel = { kind: sel.kind, index: data[sel.kind].length - 1 };
    rebuild();
  }
  function moveSel(dx, dy, dz) {
    if (!sel) return;
    const e = sel.kind === 'start' ? data.playerStart : data[sel.kind][sel.index];
    if (Array.isArray(e)) {
      e[0] += dx;
      e[1] = Math.max(0, (e[1] || 0) + dy);
      e[2] += dz;
    } else {
      e.x += dx;
      e.y = Math.max(0, (e.y || 0) + dy);
      e.z += dz;
    }
    rebuild();
  }

  // ---------- Validación ----------
  function validateLevel() {
    const issues = validate(data, SCHEMAS.level, 'nivel').map(t => ({ t, bad: true }));
    const boxes = (data.boxes || []).map(
      b => new THREE.Box3(new THREE.Vector3(b.x - b.w / 2, b.y || 0, b.z - b.d / 2), new THREE.Vector3(b.x + b.w / 2, (b.y || 0) + b.h, b.z + b.d / 2)),
    );
    (data.spawns || []).forEach((s, i) => {
      if (overlapping(boxes, new THREE.Vector3(s[0], s[1] || 0, s[2]), 0.9, 2.8))
        issues.push({ t: `Aparición ${i + 1} dentro de una caja (se moverá al cargar)` });
    });
    (data.pickups || []).forEach((p, i) => {
      if (overlapping(boxes, new THREE.Vector3(p.x, p.y || 0, p.z), 0.35, 0.9)) issues.push({ t: `Botín ${i + 1} dentro de una caja` });
    });
    if (overlapping(boxes, new THREE.Vector3(...data.playerStart), 0.4, 1.7)) issues.push({ t: 'El inicio está dentro de una caja', bad: true });
    if ((data.spawns || []).length < 2) issues.push({ t: 'Pon al menos 2 puntos de aparición' });
    const all = [...(data.spawns || []), data.playerStart, ...(data.boxes || []).map(b => [b.x, 0, b.z])];
    if (all.some(p => Math.abs(p[0]) > A || Math.abs(p[2]) > A)) issues.push({ t: 'Hay objetos fuera de la arena (±50 m)', bad: true });
    $('#ed-issues').innerHTML = issues.length
      ? issues.map(i => `<li class="${i.bad ? 'bad' : 'warn'}">${i.t}</li>`).join('')
      : '<li class="ok">Todo correcto</li>';
    return issues.filter(i => i.bad).length === 0;
  }

  // ---------- Ratón: colocar, seleccionar y arrastrar ----------
  let drag = null;
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hitPlane = (ev, y = 0) => {
    mouse.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    plane.constant = -y;
    return ray.ray.intersectPlane(plane, new THREE.Vector3());
  };
  renderer.domElement.addEventListener('pointerdown', ev => {
    if (ev.button !== 0) return;
    mouse.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    if (tool === 'select') {
      const hit = ray.intersectObjects(entities.children)[0];
      if (hit) {
        const u = hit.object.userData;
        sel = { kind: u.kind, index: u.index };
        const e = u.kind === 'start' ? data.playerStart : data[u.kind][u.index];
        const y = Array.isArray(e) ? e[1] || 0 : e.y || 0;
        const p = hitPlane(ev, y);
        drag = { e, y, off: p ? [p.x - (Array.isArray(e) ? e[0] : e.x), p.z - (Array.isArray(e) ? e[2] : e.z)] : [0, 0] };
        renderer.domElement.setPointerCapture(ev.pointerId);
      } else sel = null;
      updateSelection();
    } else {
      const p = hitPlane(ev);
      if (p && Math.abs(p.x) <= A && Math.abs(p.z) <= A) place(p);
    }
  });
  renderer.domElement.addEventListener('pointermove', ev => {
    if (!drag) return;
    const p = hitPlane(ev, drag.y);
    if (!p) return;
    const x = snap(p.x - drag.off[0]),
      z = snap(p.z - drag.off[1]);
    if (Array.isArray(drag.e)) {
      drag.e[0] = x;
      drag.e[2] = z;
    } else {
      drag.e.x = x;
      drag.e.z = z;
    }
    drag.moved = true;
    const m = entities.children.find(c => c.userData.entity === drag.e);
    if (m) {
      m.position.x = x;
      m.position.z = z;
      selBox.setFromObject(m);
    }
  });
  renderer.domElement.addEventListener('pointerup', () => {
    if (drag?.moved) rebuild();
    drag = null;
  });

  addEventListener('keydown', ev => {
    if (ev.target.closest('input, select')) return;
    const k = ev.key;
    const t = TOOLS.find(t => t.key.toLowerCase() === k.toLowerCase());
    if ((ev.metaKey || ev.ctrlKey) && k.toLowerCase() === 'd') {
      ev.preventDefault();
      duplicate();
      return;
    }
    if (t && !ev.metaKey && !ev.ctrlKey) {
      setTool(t.id);
      return;
    }
    const step = ev.shiftKey ? 2 : SNAP;
    if (k === 'Delete' || k === 'Backspace') remove();
    else if (k === 'ArrowLeft') moveSel(-step, 0, 0);
    else if (k === 'ArrowRight') moveSel(step, 0, 0);
    else if (k === 'ArrowUp') moveSel(0, 0, -step);
    else if (k === 'ArrowDown') moveSel(0, 0, step);
    else if (k === 'PageUp') moveSel(0, step, 0);
    else if (k === 'PageDown') moveSel(0, -step, 0);
    else return;
    ev.preventDefault();
  });

  function setTool(id) {
    tool = id;
    root.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === id));
    renderer.domElement.style.cursor = id === 'select' ? 'default' : 'crosshair';
  }
  root.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', () => setTool(b.dataset.tool)));

  // ---------- Cabecera ----------
  const toast = t => {
    const el = $('#ed-toast');
    el.textContent = t;
    el.classList.add('on');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => el.classList.remove('on'), 2200);
  };
  const syncHeader = () => {
    $('#ed-name').value = data.name || '';
    $('#ed-atmos').value = data.atmosphere;
    $('#ed-walls').checked = data.walls !== false;
  };
  $('#ed-name').addEventListener('input', e => {
    data.name = e.target.value;
    data.id =
      (e.target.value || 'nivel')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'nivel';
    rebuild();
  });
  $('#ed-atmos').addEventListener('input', e => {
    data.atmosphere = e.target.value;
    rebuild();
  });
  $('#ed-walls').addEventListener('input', e => {
    data.walls = e.target.checked;
    rebuild();
  });
  $('#ed-new').addEventListener('click', () => {
    if (confirm('¿Empezar un nivel nuevo? Se perderá el actual si no lo exportaste.')) {
      data = blank();
      sel = null;
      syncHeader();
      rebuild();
    }
  });
  $('#ed-export').addEventListener('click', async () => {
    const json = JSON.stringify(data, null, 2) + '\n';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    a.download = `${data.id || 'nivel'}.json`;
    a.click();
    try {
      await navigator.clipboard.writeText(json);
      toast('JSON descargado y copiado al portapapeles');
    } catch {
      toast('JSON descargado');
    }
  });
  $('#ed-import').addEventListener('click', () => $('#ed-file').click());
  $('#ed-file').addEventListener('change', async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      const errs = validate(d, SCHEMAS.level, 'nivel');
      if (errs.length) throw new Error(errs.slice(0, 3).join('\n'));
      data = d;
      sel = null;
      syncHeader();
      rebuild();
      toast('Nivel importado');
    } catch (err) {
      toast('No se pudo importar: ' + err.message);
    }
    e.target.value = '';
  });
  $('#ed-test').addEventListener('click', () => {
    if (!validateLevel()) {
      toast('Corrige los errores marcados en rojo antes de probar');
      return;
    }
    localStorage.setItem(TEST_KEY, JSON.stringify(data));
    location.href = './?probar';
  });

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });
  syncHeader();
  setTool('select');
  rebuild();
  renderer.setAnimationLoop(() => {
    controls.update();
    renderer.render(scene, camera);
  });
  window.salinarEditor = {
    get data() {
      return data;
    },
    place: (t, x, z) => {
      setTool(t);
      place(new THREE.Vector3(x, 0, z));
    },
    validateLevel,
  };
}
