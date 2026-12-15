// Campo de flujo sobre una rejilla 2D: cada celda sabe hacia dónde ir para
// acercarse al objetivo (el jugador o la base de una escalera).
// medio lado del área navegable (todas las zonas caben en ±50 m)
export const ARENA = 50;

const CELL = 1;
const N = Math.ceil((ARENA * 2) / CELL);
const INF = 1e9;
// vecinos (dx, dz y coste de cada paso) en arrays planos: el campo se recalcula 4 veces por
// segundo sobre 10 000 celdas y recorrer listas de listas generaba mucha basura
const NX = [1, -1, 0, 0, 1, 1, -1, -1];
const NZ = [0, 0, 1, -1, 1, -1, 1, -1];
const NW = [1, 1, 1, 1, 1.414, 1.414, 1.414, 1.414];

export class NavField {
  constructor(level) {
    this.n = N;
    this.blocked = new Uint8Array(N * N);
    this.cost = new Float32Array(N * N);
    this.dirX = new Float32Array(N * N);
    this.dirZ = new Float32Array(N * N);
    const pad = 0.45;
    for (const b of level.boxes) {
      if (b.nav === false) continue;
      if (b.min.y > 1.4 || b.max.y < 0.6) continue; // no estorba a ras de suelo
      const x0 = this.cellX(b.min.x - pad),
        x1 = this.cellX(b.max.x + pad);
      const z0 = this.cellZ(b.min.z - pad),
        z1 = this.cellZ(b.max.z + pad);
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          const cx = (x + 0.5) * CELL - ARENA,
            cz = (z + 0.5) * CELL - ARENA;
          if (cx > b.min.x - pad && cx < b.max.x + pad && cz > b.min.z - pad && cz < b.max.z + pad) this.blocked[z * N + x] = 1;
        }
    }
    this.heap = new MinHeap(N * N * 4);
    this.last = []; // celdas objetivo del último cálculo
  }

  cellX(x) {
    return Math.max(0, Math.min(N - 1, Math.floor((x + ARENA) / CELL)));
  }
  cellZ(z) {
    return Math.max(0, Math.min(N - 1, Math.floor((z + ARENA) / CELL)));
  }

  /** Recalcula el campo hacia las posiciones objetivo (array de Vector3). */
  compute(targets) {
    const last = this.last;
    let same = last.length === targets.length;
    last.length = targets.length;
    for (let i = 0; i < targets.length; i++) {
      const cell = this.cellZ(targets[i].z) * N + this.cellX(targets[i].x);
      if (last[i] !== cell) same = false;
      last[i] = cell;
    }
    if (same) return;
    const { cost, blocked, heap } = this;
    cost.fill(INF);
    heap.clear();
    for (let idx of last) {
      if (blocked[idx]) idx = this.nearestFree(idx);
      if (idx < 0) continue;
      cost[idx] = 0;
      heap.push(idx, 0);
    }
    while (heap.size) {
      const idx = heap.pop(),
        c = heap.top;
      if (c > cost[idx]) continue;
      const x = idx % N,
        z = (idx / N) | 0;
      for (let k = 0; k < 8; k++) {
        const dx = NX[k],
          dz = NZ[k];
        const nx = x + dx,
          nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
        const ni = nz * N + nx;
        if (blocked[ni]) continue;
        if (dx && dz && (blocked[z * N + nx] || blocked[nz * N + x])) continue; // sin cortar esquinas
        const nc = c + NW[k];
        if (nc < cost[ni]) {
          cost[ni] = nc;
          heap.push(ni, nc);
        }
      }
    }
    // dirección: hacia el vecino de menor coste
    for (let z = 0; z < N; z++)
      for (let x = 0; x < N; x++) {
        const i = z * N + x;
        let best = cost[i],
          bx = 0,
          bz = 0;
        for (let k = 0; k < 8; k++) {
          const dx = NX[k],
            dz = NZ[k];
          const nx = x + dx,
            nz = z + dz;
          if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
          const ni = nz * N + nx;
          if (dx && dz && (blocked[z * N + nx] || blocked[nz * N + x])) continue;
          if (cost[ni] < best) {
            best = cost[ni];
            bx = dx;
            bz = dz;
          }
        }
        const l = Math.hypot(bx, bz) || 1;
        this.dirX[i] = bx / l;
        this.dirZ[i] = bz / l;
      }
  }

  nearestFree(idx) {
    const x0 = idx % N,
      z0 = (idx / N) | 0;
    for (let r = 1; r < 12; r++) {
      let best = -1,
        bd = INF;
      for (let z = z0 - r; z <= z0 + r; z++)
        for (let x = x0 - r; x <= x0 + r; x++) {
          if (x < 0 || z < 0 || x >= N || z >= N) continue;
          if (Math.max(Math.abs(x - x0), Math.abs(z - z0)) !== r) continue;
          const i = z * N + x;
          if (this.blocked[i]) continue;
          const d = (x - x0) ** 2 + (z - z0) ** 2;
          if (d < bd) {
            bd = d;
            best = i;
          }
        }
      if (best >= 0) return best;
    }
    return -1;
  }

  /** Dirección (x, z) en la posición dada. Devuelve false si no hay camino. */
  dirAt(pos, out) {
    let i = this.cellZ(pos.z) * N + this.cellX(pos.x);
    if (this.blocked[i]) {
      // dentro de una celda bloqueada (por el margen): sal hacia la libre más cercana
      const f = this.nearestFree(i);
      if (f < 0) return false;
      out.x = ((f % N) + 0.5) * CELL - ARENA - pos.x;
      out.z = (((f / N) | 0) + 0.5) * CELL - ARENA - pos.z;
      const l = Math.hypot(out.x, out.z) || 1;
      out.x /= l;
      out.z /= l;
      return true;
    }
    if (this.cost[i] >= INF) return false;
    out.x = this.dirX[i];
    out.z = this.dirZ[i];
    return this.cost[i] > 0;
  }

  costAt(pos) {
    return this.cost[this.cellZ(pos.z) * N + this.cellX(pos.x)];
  }
}

class MinHeap {
  constructor(cap) {
    this.idx = new Int32Array(cap);
    this.pri = new Float32Array(cap);
    this.size = 0;
    this.top = 0; // prioridad del último elemento sacado
  }
  clear() {
    this.size = 0;
  }
  push(i, p) {
    if (this.size >= this.idx.length) return;
    let k = this.size++;
    while (k > 0) {
      const parent = (k - 1) >> 1;
      if (this.pri[parent] <= p) break;
      this.idx[k] = this.idx[parent];
      this.pri[k] = this.pri[parent];
      k = parent;
    }
    this.idx[k] = i;
    this.pri[k] = p;
  }
  pop() {
    const ri = this.idx[0],
      rp = this.pri[0];
    const li = this.idx[--this.size],
      lp = this.pri[this.size];
    let k = 0;
    for (;;) {
      let c = 2 * k + 1;
      if (c >= this.size) break;
      if (c + 1 < this.size && this.pri[c + 1] < this.pri[c]) c++;
      if (this.pri[c] >= lp) break;
      this.idx[k] = this.idx[c];
      this.pri[k] = this.pri[c];
      k = c;
    }
    this.idx[k] = li;
    this.pri[k] = lp;
    this.top = rp;
    return ri;
  }
}
