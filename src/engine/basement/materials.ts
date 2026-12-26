import * as THREE from 'three';
import type { BasementTextures } from './textures';

export interface BasementMaterials {
  darkIron: THREE.MeshStandardMaterial;
  rustedIron: THREE.MeshStandardMaterial;
  agedWood: THREE.MeshStandardMaterial;
  dampStone: THREE.MeshStandardMaterial;
  darkPlinth: THREE.MeshStandardMaterial;
  yellowPaint: THREE.MeshStandardMaterial;
  steelCab: THREE.MeshStandardMaterial;
  copper: THREE.MeshStandardMaterial;
  valveRed: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  curtain: THREE.MeshStandardMaterial;
  cable: THREE.MeshStandardMaterial;
  wax: THREE.MeshStandardMaterial;
  flame: THREE.MeshBasicMaterial;
  banner: THREE.MeshStandardMaterial;
  gauge: THREE.MeshBasicMaterial;
  cobweb: THREE.MeshStandardMaterial;
  oilStain: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  drainGrate: THREE.MeshStandardMaterial;
  medicalRecord: THREE.MeshStandardMaterial;
}

export function createBasementMaterials(tex: BasementTextures): BasementMaterials {
  return {
    darkIron: new THREE.MeshStandardMaterial({ color: '#2b2926', metalness: 0.76, roughness: 0.46 }),
    rustedIron: new THREE.MeshStandardMaterial({ color: '#5c3c2b', metalness: 0.58, roughness: 0.74 }),
    agedWood: new THREE.MeshStandardMaterial({ color: '#5a4330', roughness: 0.88, metalness: 0.03 }),
    dampStone: new THREE.MeshStandardMaterial({ color: '#57534a', roughness: 0.82, metalness: 0.06 }),
    darkPlinth: new THREE.MeshStandardMaterial({ color: '#393835', roughness: 0.88 }),
    yellowPaint: new THREE.MeshStandardMaterial({ color: '#a8832c', roughness: 0.62, metalness: 0.16 }),
    steelCab: new THREE.MeshStandardMaterial({ color: '#4c5452', roughness: 0.52, metalness: 0.48 }),
    copper: new THREE.MeshStandardMaterial({ color: '#a86438', metalness: 0.8, roughness: 0.32 }),
    valveRed: new THREE.MeshStandardMaterial({ color: '#8f2c24', roughness: 0.56, metalness: 0.45 }),
    chrome: new THREE.MeshStandardMaterial({ color: '#8fa2a6', metalness: 0.86, roughness: 0.28 }),
    brass: new THREE.MeshStandardMaterial({ color: '#b89248', metalness: 0.88, roughness: 0.28 }),
    curtain: new THREE.MeshStandardMaterial({
      color: '#6e766e',
      roughness: 0.94,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    }),
    cable: new THREE.MeshStandardMaterial({ color: '#1a1a1c', roughness: 0.76 }),
    wax: new THREE.MeshStandardMaterial({ color: '#e2d4b5', roughness: 0.72 }),
    flame: new THREE.MeshBasicMaterial({ color: '#ffbd54' }),
    banner: new THREE.MeshStandardMaterial({ map: tex.crossBanner, roughness: 0.92, side: THREE.DoubleSide }),
    gauge: new THREE.MeshBasicMaterial({ map: tex.gauge }),
    cobweb: new THREE.MeshStandardMaterial({
      map: tex.cobweb,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
      roughness: 1,
    }),
    oilStain: new THREE.MeshStandardMaterial({
      map: tex.oilStain,
      transparent: true,
      roughness: 0.18,
      metalness: 0.35,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    water: new THREE.MeshStandardMaterial({
      map: tex.waterFloor,
      color: '#3c6e7a',
      roughness: 0.08,
      metalness: 0.72,
      transparent: true,
      opacity: 0.76,
    }),
    drainGrate: new THREE.MeshStandardMaterial({
      map: tex.drainGrate,
      metalness: 0.65,
      roughness: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    medicalRecord: new THREE.MeshStandardMaterial({ map: tex.medicalRecord, roughness: 0.86 }),
  };
}
