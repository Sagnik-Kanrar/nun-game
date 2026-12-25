import * as THREE from 'three';

/**
 * Generates procedural PBR skin & fabric CanvasTextures (albedo, bump, roughness)
 * so characters never look flat or plastic under the first-person flashlight.
 */
function createNoiseTexture(
  size: number,
  baseHex: string,
  variation: number,
  streakY = false
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const base = new THREE.Color(baseHex);
  const r0 = Math.round(base.r * 255);
  const g0 = Math.round(base.g * 255);
  const b0 = Math.round(base.b * 255);

  const img = ctx.createImageData(size, size);
  const data = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const n = (Math.random() - 0.5) * variation;
      const weave = streakY
        ? Math.sin(x * 0.8) * 6 + Math.cos(y * 0.8) * 6
        : Math.sin(x * 0.35 + y * 0.15) * 4;
      data[idx] = THREE.MathUtils.clamp(r0 + n + weave, 0, 255);
      data[idx + 1] = THREE.MathUtils.clamp(g0 + n + weave, 0, 255);
      data[idx + 2] = THREE.MathUtils.clamp(b0 + n + weave, 0, 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export interface CharacterMaterialSet {
  skinPale: THREE.MeshStandardMaterial;
  skinFrostbitten: THREE.MeshStandardMaterial;
  skinGhost: THREE.MeshStandardMaterial;
  habitWool: THREE.MeshStandardMaterial;
  wimpleLinen: THREE.MeshStandardMaterial;
  santaCoat: THREE.MeshStandardMaterial;
  santaFur: THREE.MeshStandardMaterial;
  ghostDress: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  silver: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  eyeSclera: THREE.MeshStandardMaterial;
  eyeIrisDark: THREE.MeshStandardMaterial;
  teeth: THREE.MeshStandardMaterial;
}

let cachedMats: CharacterMaterialSet | null = null;

export function getCharacterMaterials(): CharacterMaterialSet {
  if (cachedMats) return cachedMats;

  const skinBump = createNoiseTexture(256, '#808080', 42, false);
  const woolBump = createNoiseTexture(256, '#808080', 36, true);
  woolBump.repeat.set(6, 6);

  const paleAlbedo = createNoiseTexture(256, '#b8b0a6', 18, false);
  const frostAlbedo = createNoiseTexture(256, '#9ba2ab', 22, false);
  const woolAlbedo = createNoiseTexture(256, '#121318', 12, true);
  woolAlbedo.repeat.set(4, 4);
  const wimpleAlbedo = createNoiseTexture(256, '#c6c1b7', 14, true);
  wimpleAlbedo.repeat.set(3, 3);
  const coatAlbedo = createNoiseTexture(256, '#5c1418', 20, true);
  coatAlbedo.repeat.set(4, 4);

  cachedMats = {
    skinPale: new THREE.MeshStandardMaterial({
      map: paleAlbedo,
      bumpMap: skinBump,
      bumpScale: 0.012,
      roughness: 0.56,
      metalness: 0.02,
    }),
    skinFrostbitten: new THREE.MeshStandardMaterial({
      map: frostAlbedo,
      bumpMap: skinBump,
      bumpScale: 0.016,
      roughness: 0.62,
      metalness: 0.02,
    }),
    skinGhost: new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      emissive: '#334155',
      emissiveIntensity: 0.35,
      roughness: 0.48,
      transparent: true,
      opacity: 0.88,
    }),
    habitWool: new THREE.MeshStandardMaterial({
      map: woolAlbedo,
      bumpMap: woolBump,
      bumpScale: 0.022,
      roughness: 0.88,
      metalness: 0.03,
    }),
    wimpleLinen: new THREE.MeshStandardMaterial({
      map: wimpleAlbedo,
      bumpMap: woolBump,
      bumpScale: 0.015,
      roughness: 0.82,
      metalness: 0.02,
    }),
    santaCoat: new THREE.MeshStandardMaterial({
      map: coatAlbedo,
      bumpMap: woolBump,
      bumpScale: 0.024,
      roughness: 0.84,
      metalness: 0.04,
    }),
    santaFur: new THREE.MeshStandardMaterial({
      color: '#b8b4ac',
      bumpMap: skinBump,
      bumpScale: 0.03,
      roughness: 0.94,
    }),
    ghostDress: new THREE.MeshStandardMaterial({
      color: '#64748b',
      roughness: 0.85,
      transparent: true,
      opacity: 0.82,
    }),
    leather: new THREE.MeshStandardMaterial({ color: '#241812', roughness: 0.52, metalness: 0.12 }),
    silver: new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.9 }),
    brass: new THREE.MeshStandardMaterial({ color: '#b48a3e', roughness: 0.32, metalness: 0.85 }),
    eyeSclera: new THREE.MeshStandardMaterial({ color: '#c4b8b4', roughness: 0.14, metalness: 0.05 }),
    eyeIrisDark: new THREE.MeshStandardMaterial({
      color: '#7f1d1d',
      emissive: '#991b1b',
      emissiveIntensity: 0.9,
      roughness: 0.1,
    }),
    teeth: new THREE.MeshStandardMaterial({ color: '#cfc4ad', roughness: 0.38, metalness: 0.04 }),
  };

  return cachedMats;
}

export interface ArticulatedHand {
  group: THREE.Group;
}

export function createArticulatedHand(skinMat: THREE.Material, side: -1 | 1): ArticulatedHand {
  const group = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.075, 0.028), skinMat);
  group.add(palm);

  // 4 fingers + thumb
  for (let i = 0; i < 4; i++) {
    const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.006, 0.055, 6), skinMat);
    finger.position.set((-0.021 + i * 0.014) * side, -0.06, 0.004);
    finger.rotation.x = 0.18;
    group.add(finger);
  }
  const thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.007, 0.042, 6), skinMat);
  thumb.position.set(0.032 * side, -0.025, 0.014);
  thumb.rotation.z = -0.55 * side;
  group.add(thumb);

  return { group };
}

export function buildCursedSantaMesh(): {
  group: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  lanternLight: THREE.PointLight;
} {
  const mats = getCharacterMaterials();
  const group = new THREE.Group();

  // Heavy boots & legs
  [-0.14, 0.14].forEach((x) => {
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.45, 10), mats.leather);
    boot.position.set(x, 0.225, 0);
    boot.castShadow = true;
    group.add(boot);
  });

  // Heavy crimson wool coat
  const coatLower = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.92, 14), mats.santaCoat);
  coatLower.position.y = 0.86;
  coatLower.castShadow = true;
  group.add(coatLower);

  const furHem = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.045, 8, 18), mats.santaFur);
  furHem.rotation.x = Math.PI / 2;
  furHem.position.y = 0.42;
  group.add(furHem);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.34, 0.62, 14), mats.santaCoat);
  torso.position.set(0, 1.48, 0.02);
  torso.rotation.x = 0.06;
  torso.castShadow = true;
  group.add(torso);

  // Leather belt & brass buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.335, 0.1, 14), mats.leather);
  belt.position.y = 1.24;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.04), mats.brass);
  buckle.position.set(0, 1.24, 0.33);
  group.add(belt, buckle);

  // Head + Frostbitten Face + Matted Beard + Hood
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.92, 0.04);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 16), mats.skinFrostbitten);
  head.scale.set(0.95, 1.08, 1.0);
  head.castShadow = true;
  headGroup.add(head);

  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 10), mats.santaFur);
  beard.rotation.x = Math.PI;
  beard.position.set(0, -0.14, 0.08);
  headGroup.add(beard);

  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.38, 12), mats.santaCoat);
  hood.position.set(0, 0.18, -0.05);
  hood.rotation.x = -0.32;
  headGroup.add(hood);

  [-0.048, 0.048].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), mats.eyeIrisDark);
    eye.position.set(ex, 0.025, 0.14);
    headGroup.add(eye);
  });

  group.add(headGroup);

  // Arms + Iron Lantern
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34, 1.66, 0);
  const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.56, 10), mats.santaCoat);
  lSleeve.position.y = -0.26;
  const lHand = createArticulatedHand(mats.skinFrostbitten, -1);
  lHand.group.position.y = -0.56;
  leftArm.add(lSleeve, lHand.group);
  group.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.34, 1.66, 0);
  const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.56, 10), mats.santaCoat);
  rSleeve.position.y = -0.26;
  const rHand = createArticulatedHand(mats.skinFrostbitten, 1);
  rHand.group.position.y = -0.56;
  rightArm.add(rSleeve, rHand.group);

  // Iron Lantern in right hand
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.22, 6), mats.leather);
  lantern.position.set(0, -0.68, 0.12);
  const lanternGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 8, 8),
    new THREE.MeshBasicMaterial({ color: '#ff9d3b' })
  );
  lanternGlow.position.set(0, -0.68, 0.12);
  const lanternLight = new THREE.PointLight('#ff8c2b', 2.2, 8.5, 1.6);
  lanternLight.position.set(0, -0.68, 0.18);
  rightArm.add(lantern, lanternGlow, lanternLight);
  group.add(rightArm);

  return { group, headGroup, leftArm, rightArm, lanternLight };
}

export function buildClaraGhostMesh(): {
  group: THREE.Group;
  ornamentLight: THREE.PointLight;
} {
  const mats = getCharacterMaterials();
  const group = new THREE.Group();

  const dress = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.30, 0.92, 12), mats.ghostDress);
  dress.position.y = 0.52;
  group.add(dress);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.36, 10), mats.ghostDress);
  torso.position.y = 1.12;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 14), mats.skinGhost);
  head.position.y = 1.42;
  group.add(head);

  // Golden ornament clue beacon
  const ornament = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 10, 10),
    new THREE.MeshStandardMaterial({ color: '#eec068', emissive: '#d97706', emissiveIntensity: 1.8 })
  );
  ornament.position.set(0.22, 1.05, 0.18);
  const ornamentLight = new THREE.PointLight('#eec068', 1.4, 5.5, 1.8);
  ornamentLight.position.set(0.22, 1.05, 0.22);
  group.add(ornament, ornamentLight);

  return { group, ornamentLight };
}
