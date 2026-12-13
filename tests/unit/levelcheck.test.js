import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { overlapping, findFree, sanitizeLevel } from '../../src/engine/levelcheck.js';

const box = (x0, y0, z0, x1, y1, z1) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));

describe('comprobación de niveles', () => {
  const boxes = [box(-1, 0, -1, 1, 2, 1), box(10, 0, 10, 20, 3, 20)];
  it('detecta solapes', () => {
    expect(overlapping(boxes, new THREE.Vector3(0, 0, 0))).toBeTruthy();
    expect(overlapping(boxes, new THREE.Vector3(5, 0, 5))).toBeNull();
  });
  it('encuentra el hueco libre más cercano', () => {
    const p = findFree(boxes, new THREE.Vector3(0, 0, 0), 0.5, 1.8);
    expect(overlapping(boxes, p, 0.5, 1.8)).toBeNull();
    expect(p.length()).toBeLessThan(3);
  });
  it('sube a la cima de una terraza los puntos de aparición enterrados', () => {
    const level = { boxes, spawns: [new THREE.Vector3(15, 0, 15)], pickups: [['ammo', 0, 0, 0]] };
    const fixes = sanitizeLevel(level);
    expect(level.spawns[0].y).toBe(3);
    expect(overlapping(boxes, new THREE.Vector3(level.pickups[0][1], 0, level.pickups[0][3]), 0.35, 0.9)).toBeNull();
    expect(fixes.length).toBe(2);
  });
});
