import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { NavField } from '../../src/engine/nav.js';

const level = boxes => ({ boxes });
const box = (x0, z0, x1, z1, h = 3) => new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, h, z1));

describe('campo de flujo', () => {
  it('rodea un muro para llegar al objetivo', () => {
    const nav = new NavField(level([box(-10, -1, 10, 1)]));
    nav.compute([new THREE.Vector3(0, 0, -10)]);
    const from = new THREE.Vector3(0, 0, 10);
    expect(nav.costAt(from)).toBeLessThan(1e9);
    expect(nav.costAt(from)).toBeGreaterThan(20); // más que la línea recta: rodea
    const d = { x: 0, z: 0 };
    expect(nav.dirAt(from, d)).toBe(true);
  });
  it('marca inalcanzable lo que está encerrado', () => {
    const walls = [box(-5, -5, 5, -4), box(-5, 4, 5, 5), box(-5, -5, -4, 5), box(4, -5, 5, 5)];
    const nav = new NavField(level(walls));
    nav.compute([new THREE.Vector3(20, 0, 20)]);
    expect(nav.costAt(new THREE.Vector3(0, 0, 0))).toBeGreaterThanOrEqual(1e9);
  });
  it('ignora cajas marcadas como transitables (escaleras)', () => {
    const b = box(-2, -2, 2, 2, 0.5);
    b.nav = false;
    const nav = new NavField(level([b]));
    expect(nav.blocked[nav.cellZ(0) * nav.n + nav.cellX(0)]).toBe(0);
  });
});
