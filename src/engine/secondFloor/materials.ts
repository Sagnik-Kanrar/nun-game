import * as THREE from 'three';
import type { SecondFloorTextures } from './textures';

export interface SecondFloorMaterials {
  darkWood: THREE.MeshStandardMaterial;
  agedWood: THREE.MeshStandardMaterial;
  paleWood: THREE.MeshStandardMaterial;
  mahogany: THREE.MeshStandardMaterial;
  sheet: THREE.MeshStandardMaterial;
  mattress: THREE.MeshStandardMaterial;
  blanket: THREE.MeshStandardMaterial;
  pillow: THREE.MeshStandardMaterial;
  velvet: THREE.MeshStandardMaterial;
  wax: THREE.MeshStandardMaterial;
  flame: THREE.MeshBasicMaterial;
  darkIron: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  porcelain: THREE.MeshStandardMaterial;
  lace: THREE.MeshStandardMaterial;
  runner: THREE.MeshStandardMaterial;
  portraits: THREE.MeshStandardMaterial[];
  cobweb: THREE.MeshStandardMaterial;
  bookSpines: THREE.MeshStandardMaterial;
  ovalRug: THREE.MeshStandardMaterial;
  crackedMirror: THREE.MeshStandardMaterial;
  xray: THREE.MeshBasicMaterial;
  stainedGlass: THREE.MeshBasicMaterial;
  tallyWall: THREE.MeshStandardMaterial;
  childDrawing: THREE.MeshStandardMaterial;
  oratoryBanner: THREE.MeshStandardMaterial;
}

export function createSecondFloorMaterials(tex: SecondFloorTextures): SecondFloorMaterials {
  return {
    darkWood: new THREE.MeshStandardMaterial({ color: '#3b291c', roughness: 0.78, metalness: 0.06 }),
    agedWood: new THREE.MeshStandardMaterial({ color: '#5c4632', roughness: 0.86, metalness: 0.04 }),
    paleWood: new THREE.MeshStandardMaterial({ color: '#7a786e', roughness: 0.88, metalness: 0.02 }),
    mahogany: new THREE.MeshStandardMaterial({ color: '#381e18', roughness: 0.56, metalness: 0.1 }),
    sheet: new THREE.MeshStandardMaterial({ color: '#9c9a90', roughness: 0.94, side: THREE.DoubleSide }),
    mattress: new THREE.MeshStandardMaterial({ color: '#6e6a60', roughness: 0.95 }),
    blanket: new THREE.MeshStandardMaterial({ color: '#4c5750', roughness: 0.92 }),
    pillow: new THREE.MeshStandardMaterial({ color: '#b5afa0', roughness: 0.9 }),
    velvet: new THREE.MeshStandardMaterial({ color: '#4a1b22', roughness: 0.84, side: THREE.DoubleSide }),
    wax: new THREE.MeshStandardMaterial({ color: '#e2d6bc', roughness: 0.72 }),
    flame: new THREE.MeshBasicMaterial({ color: '#ffbb52' }),
    darkIron: new THREE.MeshStandardMaterial({ color: '#2b2824', metalness: 0.76, roughness: 0.48 }),
    chrome: new THREE.MeshStandardMaterial({ color: '#8fa0a4', metalness: 0.88, roughness: 0.28 }),
    brass: new THREE.MeshStandardMaterial({ color: '#b89248', metalness: 0.88, roughness: 0.3 }),
    stone: new THREE.MeshStandardMaterial({ color: '#5e5c56', roughness: 0.9, metalness: 0.05 }),
    porcelain: new THREE.MeshStandardMaterial({ color: '#d4ccc0', roughness: 0.24, metalness: 0.05 }),
    lace: new THREE.MeshStandardMaterial({ color: '#6e645c', roughness: 0.94 }),
    runner: new THREE.MeshStandardMaterial({ map: tex.runner, roughness: 0.92, side: THREE.DoubleSide }),
    portraits: tex.portraits.map((p) => new THREE.MeshStandardMaterial({ map: p, roughness: 0.68 })),
    cobweb: new THREE.MeshStandardMaterial({
      map: tex.cobweb,
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
      side: THREE.DoubleSide,
      roughness: 1,
    }),
    bookSpines: new THREE.MeshStandardMaterial({ map: tex.bookSpines, roughness: 0.82 }),
    ovalRug: new THREE.MeshStandardMaterial({
      map: tex.ovalRug,
      transparent: true,
      roughness: 0.94,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    crackedMirror: new THREE.MeshStandardMaterial({
      map: tex.crackedMirror,
      metalness: 0.82,
      roughness: 0.18,
    }),
    xray: new THREE.MeshBasicMaterial({ map: tex.xrayLightbox }),
    stainedGlass: new THREE.MeshBasicMaterial({ map: tex.stainedGlass }),
    tallyWall: new THREE.MeshStandardMaterial({ map: tex.tallyWall, roughness: 0.9 }),
    childDrawing: new THREE.MeshStandardMaterial({ map: tex.childDrawing, roughness: 0.9 }),
    oratoryBanner: new THREE.MeshStandardMaterial({
      map: tex.oratoryBanner,
      roughness: 0.9,
      side: THREE.DoubleSide,
    }),
  };
}
