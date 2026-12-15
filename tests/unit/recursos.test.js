import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { release, flushTrash } from '../../src/engine/dispose.js';
import { takeEnemyModel, returnEnemyModel } from '../../src/engine/enemyModels.js';
import { ENEMIES } from '../../src/content/index.js';
import { compactarGLSL } from '../../scripts/three-ligero.mjs';

describe('liberar recursos de la GPU', () => {
  it('quita de la escena y libera geometría, materiales y texturas propias, no las compartidas', () => {
    const scene = new THREE.Scene(),
      group = new THREE.Group();
    const propia = new THREE.Texture(),
      compartida = new THREE.Texture();
    compartida.userData.shared = true;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map: propia, normalMap: compartida }));
    group.add(mesh);
    scene.add(group);
    const spies = [mesh.geometry, mesh.material, propia, compartida].map(o => vi.spyOn(o, 'dispose'));
    release(group, null);
    expect(scene.children).toHaveLength(0);
    expect(spies.map(s => s.mock.calls.length)).toEqual([1, 0, 0, 0]);
    flushTrash(); // los materiales esperan a que se pinte el siguiente fotograma
    expect(spies.map(s => s.mock.calls.length)).toEqual([1, 1, 1, 0]);
  });
});

describe('reserva de modelos de enemigo', () => {
  it.each(Object.keys(ENEMIES))('%s vuelve como recién creado', kind => {
    const cfg = ENEMIES[kind];
    const pose = r => [r.root, ...Object.values(r.parts)].map(o => [...o.position, o.rotation.x, o.rotation.y, o.rotation.z, ...o.scale]);
    const rig = takeEnemyModel(kind, cfg);
    const nuevo = { pose: pose(rig), emissive: rig.shell.emissive.getHex(), opacity: rig.shell.opacity, glow: rig.glow.emissiveIntensity };
    new THREE.Group().add(rig.root);
    const e = { vel: new THREE.Vector3(3, 0, 2), t: 4, act: 'windup', actT: 0.2 };
    for (let i = 0; i < 20; i++) rig.animate(e, 0.05);
    rig.root.scale.setScalar(0.3);
    rig.root.position.y = 2;
    rig.shell.emissive.setScalar(1);
    rig.shell.opacity = 0.1;
    rig.glow.emissiveIntensity = 9;
    rig.setFar(true);
    returnEnemyModel(rig);
    expect(rig.root.parent).toBeNull();
    const otra = takeEnemyModel(kind, cfg, { shadows: true });
    expect(otra).toBe(rig);
    expect({ pose: pose(otra), emissive: otra.shell.emissive.getHex(), opacity: otra.shell.opacity, glow: otra.glow.emissiveIntensity }).toEqual(nuevo);
    expect(otra.far).toBe(false);
    expect(otra.body.castShadow).toBe(true);
    expect(takeEnemyModel(kind, cfg)).not.toBe(rig); // la reserva no entrega el mismo dos veces
  });
});

describe('three.js aligerado', () => {
  it('compacta un shader sin juntar las directivas ni tocar el código', () => {
    const src = '\n#ifdef USE_MAP // mapa\n\t/* bloque\n de dos líneas */\n\tvec4   a = texture2D( map, vUv );\n\n#endif\n';
    expect(compactarGLSL(src)).toBe('#ifdef USE_MAP\nvec4 a = texture2D( map, vUv );\n#endif');
  });
});
