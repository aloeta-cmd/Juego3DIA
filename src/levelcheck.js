// Comprobaciones de nivel: evita que puntos de aparición, botín u objetos
// queden dentro de la geometría (p. ej. por obstáculos colocados al azar).
import * as THREE from 'three';

export function overlapping(boxes, p, r = 0.5, h = 1.8) {
  for (const b of boxes) {
    if (p.x + r > b.min.x && p.x - r < b.max.x && p.z + r > b.min.z && p.z - r < b.max.z &&
        p.y + h > b.min.y + 1e-3 && p.y < b.max.y - 1e-3) return b;
  }
  return null;
}

/** Punto libre más cercano en espiral alrededor de p (misma altura). */
export function findFree(boxes, p, r = 0.5, h = 1.8, maxR = 10) {
  if (!overlapping(boxes, p, r, h)) return p.clone();
  const q = new THREE.Vector3();
  for (let rad = 0.5; rad <= maxR; rad += 0.5) {
    const n = Math.max(8, Math.round(rad * 6));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      q.set(p.x + Math.cos(a) * rad, p.y, p.z + Math.sin(a) * rad);
      if (Math.abs(q.x) > 48 || Math.abs(q.z) > 48) continue;
      if (!overlapping(boxes, q, r, h)) return q.clone();
    }
  }
  return p.clone();
}

/**
 * Corrige el nivel tras construirlo. Los puntos de aparición que caen dentro
 * de una terraza baja pasan a su cima; el resto se desplaza al hueco libre
 * más cercano. Devuelve la lista de correcciones (para depurar).
 */
export function sanitizeLevel(level) {
  const fixes = [];
  const B = level.boxes;
  level.spawns = level.spawns.map((s, i) => {
    const b = overlapping(B, s, 0.9, 2.8);
    if (!b) return s;
    let fixed;
    const top = new THREE.Vector3(s.x, b.max.y, s.z);
    if (b.max.y <= 10 && b.max.y - b.min.y > 2.5 && !overlapping(B, top, 0.9, 2.8)) fixed = top;
    else fixed = findFree(B, s, 0.9, 2.8);
    fixes.push(`spawn ${i} → (${fixed.x.toFixed(1)}, ${fixed.y.toFixed(1)}, ${fixed.z.toFixed(1)})`);
    return fixed;
  });
  level.pickups = level.pickups.map(([k, x, y, z], i) => {
    const p = new THREE.Vector3(x, y, z);
    if (!overlapping(B, p, 0.35, 0.9)) return [k, x, y, z];
    const f = findFree(B, p, 0.35, 0.9, 6);
    fixes.push(`pickup ${k} ${i} → (${f.x.toFixed(1)}, ${f.z.toFixed(1)})`);
    return [k, f.x, f.y, f.z];
  });
  level.fixes = fixes;
  return fixes;
}

/** Punto de aparición con algo de dispersión, siempre en hueco libre. */
export function jitterSpawn(level, c, spread = 3) {
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Vector3(c.x + (Math.random() - 0.5) * spread, c.y || 0, c.z + (Math.random() - 0.5) * spread);
    if (!overlapping(level.boxes, p, 0.9, 2.8)) return p;
  }
  return new THREE.Vector3(c.x, c.y || 0, c.z);
}
