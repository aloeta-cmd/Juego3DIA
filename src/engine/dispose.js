// Liberación de recursos de la GPU. Quitar un objeto de la escena no libera nada:
// su geometría, sus materiales y sus texturas se quedan en memoria hasta dispose().

// Los materiales se liberan tras pintar el siguiente fotograma: así, si lo que viene
// después usa el mismo programa de sombreado, no hay que volver a compilarlo.
const trash = new Set();

/** Quita objetos de la escena y libera todo lo que cuelga de ellos. */
export function release(...roots) {
  for (const root of roots) {
    if (!root) continue;
    root.removeFromParent();
    root.traverse(o => {
      o.geometry?.dispose();
      if (o.isInstancedMesh) o.dispose();
      for (const m of [o.material, o.customDepthMaterial].flat()) if (m) trash.add(m);
    });
  }
}

/** Libera los materiales pendientes. Se llama después de pintar. */
export function flushTrash() {
  if (!trash.size) return;
  for (const m of trash) {
    for (const k of ['map', 'normalMap']) if (m[k] && !m[k].userData.shared) m[k].dispose();
    m.dispose();
  }
  trash.clear();
}
