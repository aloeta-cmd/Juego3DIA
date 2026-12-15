// Ambiente: mapa de entorno del cielo, polvo de sal en suspensión y halos de luz.
import * as THREE from 'three';

let envTarget = null;
/** Mapa de entorno de la zona actual: el cielo prefiltrado, para reflejos suaves en cristales y metal. */
export function makeEnvironment(renderer, skyMaterial) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), skyMaterial));
  const ground = new THREE.Mesh(new THREE.CircleGeometry(9.5, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xd9c4c4 }));
  ground.position.y = -0.4;
  s.add(ground);
  envTarget?.dispose(); // el de la zona anterior
  envTarget = pmrem.fromScene(s, 0.02);
  pmrem.dispose();
  for (const m of s.children) m.geometry.dispose();
  ground.material.dispose();
  return envTarget.texture;
}

export class Dust {
  constructor(scene, count = 500) {
    this.count = count;
    const pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 40;
      pos[i * 3 + 1] = Math.random() * 8;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 40;
      this.vel[i * 3] = 0.4 + Math.random() * 0.6;
      this.vel[i * 3 + 1] = (Math.random() - 0.5) * 0.15;
      this.vel[i * 3 + 2] = 0.2 + Math.random() * 0.3;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: 0xfff0e6,
        size: 0.06,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        sizeAttenuation: true,
      }),
    );
    this.points.frustumCulled = false;
    this.wind = [1, 0, 1];
    scene.add(this.points);
  }

  /** Viento, tamaño y color según la misión. fraction: parte de las partículas visibles. */
  configure(cfg) {
    this.wind = cfg.wind;
    this.points.material.size = cfg.size;
    this.points.material.color.set(cfg.color);
    this.points.material.opacity = cfg.opacity;
    this.active = Math.round(this.count * (cfg.fraction ?? 1));
    this.points.geometry.setDrawRange(0, this.active);
  }

  update(dt, center) {
    const p = this.points.geometry.attributes.position;
    const a = p.array,
      v = this.vel;
    const t = performance.now() * 0.001;
    for (let i = 0; i < (this.active ?? this.count); i++) {
      const k = i * 3;
      const w = this.wind;
      a[k] += (v[k] * w[0] + Math.sin(t + i) * 0.2) * dt;
      a[k + 1] += (v[k + 1] + w[1]) * dt;
      a[k + 2] += v[k + 2] * w[2] * dt + Math.cos(t * 0.7 + i) * 0.1 * dt;
      // envolver alrededor del jugador
      let dx = a[k] - center.x,
        dz = a[k + 2] - center.z;
      if (dx > 20) a[k] -= 40;
      else if (dx < -20) a[k] += 40;
      if (dz > 20) a[k + 2] -= 40;
      else if (dz < -20) a[k + 2] += 40;
      if (a[k + 1] > 8) a[k + 1] = 0.1;
      else if (a[k + 1] < 0.05) a[k + 1] = 7.9;
    }
    p.needsUpdate = true;
  }
}

/** Halos aditivos en farolas y nidos de cristal: una sola nube de puntos (1 draw call). */
let glowTex = null;
export function addGlows(scene, points, color, size) {
  if (!glowTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.2, 'rgba(255,255,255,0.5)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    glowTex = new THREE.CanvasTexture(c);
    glowTex.userData.shared = true; // la usan todas las zonas: no se libera al salir de una
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      points.flatMap(p => [p.x, p.y, p.z]),
      3,
    ),
  );
  const mat = new THREE.PointsMaterial({
    map: glowTex,
    color,
    size,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.7,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const cloud = new THREE.Points(geo, mat);
  cloud.userData.tag = 'glows';
  scene.add(cloud);
  return cloud;
}
