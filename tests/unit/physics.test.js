import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { raycastWorld, lineOfSight, moveBody } from '../../src/engine/physics.js';

const box = (x0, y0, z0, x1, y1, z1) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));

describe('raycastWorld', () => {
  const boxes = [box(4, 0, -1, 5, 2, 1)];
  it('golpea la cara de una caja con la normal correcta', () => {
    const h = raycastWorld(boxes, new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), 100);
    expect(h.dist).toBeCloseTo(4);
    expect(h.normal.toArray()).toEqual([-1, 0, 0]);
  });
  it('golpea el suelo hacia abajo', () => {
    const h = raycastWorld([], new THREE.Vector3(0, 3, 0), new THREE.Vector3(0, -1, 0), 100);
    expect(h.dist).toBeCloseTo(3);
    expect(h.normal.y).toBe(1);
  });
  it('respeta la distancia máxima', () => {
    expect(raycastWorld(boxes, new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), 3)).toBeNull();
  });
  it('línea de visión bloqueada por una caja', () => {
    expect(lineOfSight(boxes, new THREE.Vector3(0, 1, 0), new THREE.Vector3(10, 1, 0))).toBe(false);
    expect(lineOfSight(boxes, new THREE.Vector3(0, 3, 0), new THREE.Vector3(10, 3, 0))).toBe(true);
  });
});

describe('moveBody', () => {
  it('se detiene contra una pared', () => {
    const pos = new THREE.Vector3(0, 0, 0),
      vel = new THREE.Vector3(10, 0, 0);
    const res = moveBody([box(2, 0, -5, 3, 3, 5)], pos, vel, 1, 0.4, 1.7, { grounded: true });
    expect(pos.x).toBeLessThanOrEqual(2 - 0.4);
    expect(res.hitWall).toBe(true);
  });
  it('sube un escalón bajo y no uno alto', () => {
    const p1 = new THREE.Vector3(0, 0, 0);
    moveBody([box(1, 0, -2, 4, 0.5, 2)], p1, new THREE.Vector3(3, 0, 0), 1, 0.4, 1.7, { grounded: true });
    expect(p1.y).toBeCloseTo(0.5);
    const p2 = new THREE.Vector3(0, 0, 0);
    moveBody([box(1, 0, -2, 4, 1.2, 2)], p2, new THREE.Vector3(3, 0, 0), 1, 0.4, 1.7, { grounded: true });
    expect(p2.y).toBe(0);
  });
  it('aterriza sobre una caja al caer', () => {
    const pos = new THREE.Vector3(0, 2.2, 0),
      vel = new THREE.Vector3(0, -5, 0);
    const res = moveBody([box(-1, 0, -1, 1, 2, 1)], pos, vel, 0.1, 0.4, 1.7, {});
    expect(res.onGround).toBe(true);
    expect(pos.y).toBeCloseTo(2);
  });
});
