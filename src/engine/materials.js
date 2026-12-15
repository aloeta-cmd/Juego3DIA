// Los dos materiales que más se repiten en misiones, jefes, objetos y efectos.
import * as THREE from 'three';

/** Cristal facetado que emite luz propia. */
export const crystalMat = (color, emissive, emissiveIntensity = 1, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity, flatShading: true, ...extra });

/**
 * Brillo translúcido que se suma a lo que hay detrás (rayos, halos, ondas). Al sumarse, el orden
 * de las caras no importa: una sola pasada ahorra un draw call y el recálculo del programa.
 */
export const glowMat = (color, opacity, extra = {}) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, forceSinglePass: true, ...extra });

/** Cilindro de un metro a lo largo de z: se estira entre dos puntos con lookAt y scale.z. */
export const rodGeometry = r => new THREE.CylinderGeometry(r, r, 1, 5, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
