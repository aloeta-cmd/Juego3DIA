// Efectos con pools e instancias: esquirlas, marcas de impacto y trazadoras.
import * as THREE from 'three';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _v = new THREE.Vector3();
const _c = new THREE.Color();
const _col = new THREE.Color();
const Z = new THREE.Vector3(0, 0, 1);
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export class Effects {
  constructor(scene) {
    this.scene = scene;

    // Esquirlas de cristal / chispas
    this.maxShards = 220;
    const shardGeo = new THREE.TetrahedronGeometry(0.08, 0);
    const shardMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.shards = new THREE.InstancedMesh(shardGeo, shardMat, this.maxShards);
    this.shards.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shards.frustumCulled = false;
    this.shardData = [];
    for (let i = 0; i < this.maxShards; i++) {
      this.shards.setMatrixAt(i, ZERO);
      this.shards.setColorAt(i, new THREE.Color(1, 1, 1));
      this.shardData.push({ life: 0, max: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: 1 });
    }
    this.shardIdx = 0;
    scene.add(this.shards);

    // Marcas de impacto
    this.maxDecals = 90;
    const decalMat = new THREE.MeshBasicMaterial({
      map: makeDecalTexture(),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    this.decals = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 0.22), decalMat, this.maxDecals);
    this.decals.frustumCulled = false;
    for (let i = 0; i < this.maxDecals; i++) this.decals.setMatrixAt(i, ZERO);
    this.decalIdx = 0;
    scene.add(this.decals);

    // Trazadoras
    const trGeo = new THREE.BoxGeometry(0.025, 0.025, 1).translate(0, 0, 0.5);
    this.tracers = [];
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(
        trGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffc070,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      m.visible = false;
      m.life = 0;
      scene.add(m);
      this.tracers.push(m);
    }
    this.tracerIdx = 0;
    this.initBlasts();
  }

  /** Lluvia de esquirlas en un punto. */
  burst(point, normal, count, color, speed = 4, life = 0.7, size = 1) {
    count = Math.max(1, Math.round(count * (this.scale ?? 1)));
    const col = _col.set(color);
    for (let i = 0; i < count; i++) {
      const idx = this.shardIdx;
      this.shardIdx = (this.shardIdx + 1) % this.maxShards;
      const d = this.shardData[idx];
      d.p.copy(point).addScaledVector(normal, 0.05);
      d.v
        .set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
        .multiplyScalar(1.4)
        .add(normal)
        .normalize()
        .multiplyScalar(speed * (0.4 + Math.random() * 0.8));
      d.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      d.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(20);
      d.life = d.max = life * (0.6 + Math.random() * 0.6);
      d.s = size * (0.5 + Math.random() * 0.9);
      this.shards.setColorAt(idx, _c.copy(col).multiplyScalar(0.8 + Math.random() * 0.4));
    }
    this.shards.instanceColor.needsUpdate = true;
  }

  decal(point, normal) {
    const idx = this.decalIdx;
    this.decalIdx = (this.decalIdx + 1) % this.maxDecals;
    _q.setFromUnitVectors(Z, normal);
    _q2.setFromAxisAngle(Z, Math.random() * Math.PI * 2);
    _q.multiply(_q2);
    const s = 0.7 + Math.random() * 0.6;
    _s.set(s, s, s);
    _v.copy(point).addScaledVector(normal, 0.005);
    _m.compose(_v, _q, _s);
    this.decals.setMatrixAt(idx, _m);
    this.decals.instanceMatrix.needsUpdate = true;
  }

  tracer(from, to) {
    const t = this.tracers[this.tracerIdx];
    this.tracerIdx = (this.tracerIdx + 1) % this.tracers.length;
    const len = from.distanceTo(to);
    if (len < 0.5) return;
    t.position.copy(from);
    t.lookAt(to);
    t.scale.set(1, 1, len);
    t.visible = true;
    t.life = 0.06;
    t.material.opacity = 0.9;
  }

  /** Onda expansiva: esfera aditiva que crece y se desvanece, con un destello de luz. */
  explosion(at, radius) {
    this.initBlasts();
    const b = this.blasts.find(m => m.life <= 0) || this.blasts[0];
    b.material.color.set(0xbff0ff);
    b.position.copy(at);
    b.life = 0.45;
    b.radius = radius;
    b.visible = true;
    this.blastLight.position.copy(at);
    this.blastLight.intensity = 40;
  }

  /** Destello pequeño de color en una muerte. */
  flash(at, color, radius) {
    this.initBlasts();
    const b = this.blasts.find(m => m.life <= 0) || this.blasts[0];
    b.material.color.set(color);
    b.position.copy(at);
    b.life = 0.45;
    b.radius = radius;
    b.visible = true;
  }

  // La luz se crea al inicio (intensidad 0) para no recompilar shaders en la primera explosión.
  initBlasts() {
    if (!this.blasts) {
      this.blasts = [];
      const geo = new THREE.IcosahedronGeometry(1, 2);
      for (let i = 0; i < 6; i++) {
        const m = new THREE.Mesh(
          geo,
          new THREE.MeshBasicMaterial({ color: 0xbff0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
        );
        m.visible = false;
        m.life = 0;
        this.scene.add(m);
        this.blasts.push(m);
      }
      this.blastLight = new THREE.PointLight(0x9fe8ff, 0, 18, 2);
      this.scene.add(this.blastLight);
    }
  }

  clearDecals() {
    for (let i = 0; i < this.maxDecals; i++) this.decals.setMatrixAt(i, ZERO);
    this.decals.instanceMatrix.needsUpdate = true;
  }

  update(dt) {
    let any = false;
    for (let i = 0; i < this.maxShards; i++) {
      const d = this.shardData[i];
      if (d.life <= 0) continue;
      any = true;
      d.life -= dt;
      if (d.life <= 0) {
        this.shards.setMatrixAt(i, ZERO);
        continue;
      }
      d.v.y -= 14 * dt;
      d.p.addScaledVector(d.v, dt);
      if (d.p.y < 0.03) {
        d.p.y = 0.03;
        d.v.y *= -0.35;
        d.v.x *= 0.6;
        d.v.z *= 0.6;
      }
      d.r.x += d.w.x * dt;
      d.r.y += d.w.y * dt;
      d.r.z += d.w.z * dt;
      const s = d.s * Math.min(1, (d.life / d.max) * 2.5);
      _q.setFromEuler(d.r);
      _s.set(s, s, s);
      _m.compose(d.p, _q, _s);
      this.shards.setMatrixAt(i, _m);
    }
    if (any || this._hadShards) this.shards.instanceMatrix.needsUpdate = true;
    this._hadShards = any;

    if (this.blasts) {
      for (const b of this.blasts) {
        if (b.life <= 0) continue;
        b.life -= dt;
        const p = 1 - b.life / 0.45;
        b.scale.setScalar(0.3 + p * b.radius);
        b.material.opacity = (1 - p) * 0.6;
        if (b.life <= 0) b.visible = false;
      }
      this.blastLight.intensity *= Math.exp(-dt * 12);
    }
    for (const t of this.tracers) {
      if (!t.visible) continue;
      t.life -= dt;
      t.material.opacity = Math.max(0, t.life / 0.06) * 0.9;
      if (t.life <= 0) t.visible = false;
    }
  }
}

function makeDecalTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grd.addColorStop(0, 'rgba(20,12,16,0.95)');
  grd.addColorStop(0.35, 'rgba(50,30,30,0.7)');
  grd.addColorStop(1, 'rgba(60,40,40,0)');
  g.fillStyle = grd;
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2,
      r = 18 + Math.random() * 12;
    g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
  }
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
