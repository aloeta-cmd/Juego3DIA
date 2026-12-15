// Colisiones simples contra cajas alineadas a los ejes (AABB) y el suelo y = 0.
import * as THREE from 'three';

const EPS = 1e-4;

/**
 * Rayo contra la lista de cajas del nivel y el suelo.
 * Devuelve { dist, point, normal } o null.
 */
export function raycastWorld(boxes, origin, dir, maxDist, out = {}) {
  let best = maxDist;
  let nx = 0,
    ny = 0,
    nz = 0;
  let hit = false;
  // Suelo
  if (dir.y < -1e-6) {
    const t = -origin.y / dir.y;
    if (t >= 0 && t < best) {
      best = t;
      nx = 0;
      ny = 1;
      nz = 0;
      hit = true;
    }
  }
  const ox = origin.x,
    oy = origin.y,
    oz = origin.z;
  const ix = 1 / dir.x,
    iy = 1 / dir.y,
    iz = 1 / dir.z;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    let t1 = (b.min.x - ox) * ix,
      t2 = (b.max.x - ox) * ix;
    let tmin = Math.min(t1, t2),
      tmax = Math.max(t1, t2);
    let ax = 0;
    t1 = (b.min.y - oy) * iy;
    t2 = (b.max.y - oy) * iy;
    let lo = Math.min(t1, t2),
      hi = Math.max(t1, t2);
    if (lo > tmin) {
      tmin = lo;
      ax = 1;
    }
    if (hi < tmax) tmax = hi;
    t1 = (b.min.z - oz) * iz;
    t2 = (b.max.z - oz) * iz;
    lo = Math.min(t1, t2);
    hi = Math.max(t1, t2);
    if (lo > tmin) {
      tmin = lo;
      ax = 2;
    }
    if (hi < tmax) tmax = hi;
    if (tmax < Math.max(tmin, 0) || tmin >= best || tmin < 0) continue;
    best = tmin;
    hit = true;
    nx = ny = nz = 0;
    if (ax === 0) nx = dir.x > 0 ? -1 : 1;
    else if (ax === 1) ny = dir.y > 0 ? -1 : 1;
    else nz = dir.z > 0 ? -1 : 1;
  }
  if (!hit) return null;
  out.dist = best;
  out.point = (out.point || new THREE.Vector3()).copy(dir).multiplyScalar(best).add(origin);
  out.normal = (out.normal || new THREE.Vector3()).set(nx, ny, nz);
  return out;
}

/** ¿Hay línea de visión libre entre a y b? */
const _d = new THREE.Vector3();
const _tmp = {};
export function lineOfSight(boxes, a, b) {
  _d.subVectors(b, a);
  const len = _d.length();
  if (len < 1e-3) return true;
  _d.divideScalar(len);
  return !raycastWorld(boxes, a, _d, len - 0.05, _tmp);
}

/**
 * Mueve un cilindro aproximado por AABB (pies en pos, radio r, alto h).
 * Modifica pos y vel. Devuelve { onGround, hitWall } (siempre el mismo objeto: se lee enseguida).
 */
const _moved = { onGround: false, hitWall: false };
const NO_OPTS = {};
export function moveBody(boxes, pos, vel, dt, r, h, opts = NO_OPTS) {
  const step = opts.step ?? 0.55;
  const wasGrounded = opts.grounded ?? false;
  let dx = vel.x * dt,
    dz = vel.z * dt;
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / (r * 0.8)));
  dx /= n;
  dz /= n;
  let hitWall = false;
  for (let s = 0; s < n; s++) {
    pos.x += dx;
    hitWall = resolveAxis(boxes, pos, r, h, 0, dx, step, wasGrounded) || hitWall;
    pos.z += dz;
    hitWall = resolveAxis(boxes, pos, r, h, 2, dz, step, wasGrounded) || hitWall;
  }
  // Eje vertical
  let onGround = false;
  pos.y += vel.y * dt;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (!overlaps(b, pos, r, h)) continue;
    if (vel.y <= 0) {
      if (b.max.y - pos.y < 0.8) {
        pos.y = b.max.y;
        vel.y = 0;
        onGround = true;
      }
    } else {
      pos.y = b.min.y - h - EPS;
      vel.y = 0;
    }
  }
  if (pos.y <= 0) {
    pos.y = 0;
    if (vel.y < 0) vel.y = 0;
    onGround = true;
  }
  _moved.onGround = onGround;
  _moved.hitWall = hitWall;
  return _moved;
}

function overlaps(b, p, r, h) {
  return p.x + r > b.min.x && p.x - r < b.max.x && p.z + r > b.min.z && p.z - r < b.max.z && p.y + h > b.min.y + EPS && p.y < b.max.y - EPS;
}

function freeAt(boxes, p, r, h) {
  for (let i = 0; i < boxes.length; i++) if (overlaps(boxes[i], p, r, h)) return false;
  return true;
}

const _probe = new THREE.Vector3();
function resolveAxis(boxes, pos, r, h, axis, d, step, grounded) {
  let hit = false;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (!overlaps(b, pos, r, h)) continue;
    const rise = b.max.y - pos.y;
    if (grounded && rise > 0 && rise <= step) {
      _probe.set(pos.x, b.max.y + EPS, pos.z);
      if (freeAt(boxes, _probe, r, h)) {
        pos.y = b.max.y;
        continue;
      }
    }
    hit = true;
    if (d === 0) d = axis === 0 ? (pos.x - (b.min.x + b.max.x) / 2) * -1 : (pos.z - (b.min.z + b.max.z) / 2) * -1;
    if (axis === 0) pos.x = d > 0 ? b.min.x - r - EPS : b.max.x + r + EPS;
    else pos.z = d > 0 ? b.min.z - r - EPS : b.max.z + r + EPS;
  }
  return hit;
}
