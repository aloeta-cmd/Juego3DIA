import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildEnemyModel, modelStats, ENEMY_KINDS } from '../../src/engine/enemyModels.js';
import { ENEMIES } from '../../src/content/index.js';

describe('modelos de enemigos (v1.6)', () => {
  it('hay un modelo por cada tipo de enemigo del contenido', () => {
    expect(ENEMY_KINDS.sort()).toEqual(Object.keys(ENEMIES).sort());
  });

  for (const kind of ENEMY_KINDS) {
    it(`${kind}: respeta el presupuesto de triángulos y draw calls`, () => {
      const s = modelStats(kind);
      expect(s.triangles).toBeLessThanOrEqual(1000);
      expect(s.lowTriangles).toBeLessThanOrEqual(60);
      expect(s.drawCalls).toBeLessThanOrEqual(2);
    });

    it(`${kind}: una sola malla de cuerpo con partes animables y núcleo en su sitio`, () => {
      const cfg = ENEMIES[kind];
      const rig = buildEnemyModel(kind, cfg);
      const meshes = [];
      rig.root.traverse(o => o.isMesh && meshes.push(o));
      expect(meshes.length).toBe(3); // cuerpo fusionado, núcleo y modelo lejano
      expect(rig.body.geometry.getAttribute('aPart')).toBeTruthy();
      expect(rig.core.position.toArray()).toEqual([0, cfg.coreY, cfg.coreZ]);
      // la animación mueve alguna parte y no rompe con un enemigo mínimo
      const before = JSON.stringify(Object.values(rig.parts).map(p => p.matrix.elements));
      rig.animate({ t: 1.3, vel: new THREE.Vector3(3, 0, 1), act: null, actT: 0 }, 0.1);
      const after = JSON.stringify(Object.values(rig.parts).map(p => p.matrix.elements));
      expect(after).not.toBe(before);
      rig.setFar(true);
      expect(rig.far).toBe(true);
      rig.dispose();
    });
  }
});
