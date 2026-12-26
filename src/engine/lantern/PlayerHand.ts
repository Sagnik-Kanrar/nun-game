import * as THREE from 'three';

function createSkinTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  // Natural weathered pale-tan skin tone with subtle warm/cool grime variation
  g.fillStyle = '#b98f74';
  g.fillRect(0, 0, 256, 256);

  let seed = 42;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // Subtle pore stipple & dirt smudge patches
  for (let i = 0; i < 1800; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    g.fillStyle = rng() > 0.5 ? 'rgba(92, 60, 44, 0.14)' : 'rgba(224, 190, 162, 0.11)';
    g.fillRect(x, y, 2, 2);
  }
  // Faint knuckle crease & vein lines
  g.strokeStyle = 'rgba(72, 92, 96, 0.14)';
  g.lineWidth = 3;
  for (let v = 0; v < 4; v++) {
    g.beginPath();
    g.moveTo(40 + v * 48, 0);
    g.bezierCurveTo(30 + v * 48, 90, 60 + v * 48, 170, 42 + v * 48, 256);
    g.stroke();
  }
  // Slight dirt grime near fingers/wrist
  const grime = g.createLinearGradient(0, 0, 0, 256);
  grime.addColorStop(0, 'rgba(38, 28, 22, 0.28)');
  grime.addColorStop(0.5, 'rgba(0,0,0,0)');
  grime.addColorStop(1, 'rgba(42, 30, 22, 0.22)');
  g.fillStyle = grime;
  g.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createKnitSleeveTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#3c3832';
  g.fillRect(0, 0, 256, 256);
  // Subtle ribbed knit sweater weave inspired by reference image
  for (let x = 0; x < 256; x += 6) {
    g.fillStyle = x % 12 === 0 ? 'rgba(0,0,0,0.22)' : 'rgba(210,198,176,0.08)';
    g.fillRect(x, 0, 3, 256);
  }
  for (let y = 0; y < 256; y += 8) {
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(0, y, 256, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Anatomically sculpted first-person right forearm, wristwatch, worn sleeve,
 * palm, knuckles, fingernails, thumb and 4 curved fingers gripping the antique
 * lantern bail handle.
 */
export class PlayerHand {
  public readonly group: THREE.Group;
  public readonly gripAnchor: THREE.Group;

  constructor() {
    this.group = new THREE.Group();

    const skinTex = createSkinTexture();
    const sleeveTex = createKnitSleeveTexture();

    const skinMat = new THREE.MeshStandardMaterial({
      map: skinTex,
      roughness: 0.72,
      metalness: 0.02,
    });
    const nailMat = new THREE.MeshStandardMaterial({
      color: '#cbb29f',
      roughness: 0.32,
      metalness: 0.08,
    });
    const sleeveMat = new THREE.MeshStandardMaterial({
      map: sleeveTex,
      roughness: 0.94,
      metalness: 0.02,
    });
    const watchStrapMat = new THREE.MeshStandardMaterial({
      color: '#3a3428',
      roughness: 0.65,
      metalness: 0.15,
    });
    const watchCaseMat = new THREE.MeshStandardMaterial({
      color: '#a89668',
      roughness: 0.28,
      metalness: 0.88,
    });

    // Sleeve cuff extending naturally from lower-right edge of screen toward wrist
    const sleeveGeo = new THREE.CylinderGeometry(0.044, 0.058, 0.28, 16);
    const sleeve = new THREE.Mesh(sleeveGeo, sleeveMat);
    sleeve.rotation.set(Math.PI / 2 - 0.16, 0.08, 0.24);
    sleeve.position.set(0.085, -0.028, 0.21);
    this.group.add(sleeve);

    // Rolled ribbed cuff lip
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.009, 8, 18), sleeveMat);
    cuff.rotation.set(0.18, 0.26, 0);
    cuff.position.set(0.053, -0.005, 0.092);
    this.group.add(cuff);

    // Tapered human forearm skin connecting sleeve cuff to wrist
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.041, 0.155, 16), skinMat);
    forearm.rotation.set(Math.PI / 2 - 0.15, 0.08, 0.25);
    forearm.position.set(0.036, 0.002, 0.055);
    this.group.add(forearm);

    // Subtle vintage wristwatch around wrist (inspired by reference image_b0c6de2e.png!)
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.0345, 0.0052, 8, 22), watchStrapMat);
    strap.rotation.set(0.16, 0.24, 0);
    strap.position.set(0.029, 0.006, 0.032);
    this.group.add(strap);

    const watchCase = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.018, 0.007, 16), watchCaseMat);
    watchCase.position.set(0.026, 0.038, 0.028);
    watchCase.rotation.set(0.12, 0.22, 0.08);
    const watchFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.0135, 16),
      new THREE.MeshStandardMaterial({ color: '#1b1d1c', roughness: 0.2, metalness: 0.35 })
    );
    watchFace.rotation.x = -Math.PI / 2;
    watchFace.position.y = 0.0038;
    watchCase.add(watchFace);
    this.group.add(watchCase);

    // Sculpted palm/metacarpal arch (rounded via scaled sphere/box blend)
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.044, 0.078), skinMat);
    palm.position.set(0.004, 0.005, -0.028);
    palm.rotation.set(0.12, 0.16, 0.1);
    this.group.add(palm);

    const palmBack = new THREE.Mesh(new THREE.SphereGeometry(0.034, 14, 12), skinMat);
    palmBack.scale.set(0.88, 0.68, 1.18);
    palmBack.position.set(0.01, 0.014, -0.026);
    this.group.add(palmBack);

    // Four articulated curved fingers wrapping over the top bail wire of the lantern
    const fingerSpecs = [
      { zOff: -0.01, len1: 0.034, len2: 0.026, r: 0.0092 }, // Index
      { zOff: -0.027, len1: 0.038, len2: 0.028, r: 0.0094 }, // Middle
      { zOff: -0.044, len1: 0.035, len2: 0.025, r: 0.0088 }, // Ring
      { zOff: -0.059, len1: 0.028, len2: 0.021, r: 0.0076 }, // Pinky
    ];

    fingerSpecs.forEach((fs) => {
      // Knuckle bump
      const knuckle = new THREE.Mesh(new THREE.SphereGeometry(fs.r * 1.12, 10, 8), skinMat);
      knuckle.position.set(-0.018, 0.014, fs.zOff);
      this.group.add(knuckle);

      // Proximal phalanx extending across handle
      const seg1 = new THREE.Mesh(new THREE.CapsuleGeometry(fs.r, fs.len1 * 0.68, 6, 10), skinMat);
      seg1.position.set(-0.029, 0.002, fs.zOff);
      seg1.rotation.z = Math.PI / 2 - 0.85;
      this.group.add(seg1);

      // Distal phalanx curled tightly under bail handle
      const seg2 = new THREE.Mesh(new THREE.CapsuleGeometry(fs.r * 0.88, fs.len2 * 0.65, 6, 10), skinMat);
      seg2.position.set(-0.022, -0.019, fs.zOff);
      seg2.rotation.z = -0.35;
      this.group.add(seg2);

      // Subtle fingernail tip
      const nail = new THREE.Mesh(new THREE.BoxGeometry(0.003, fs.r * 0.95, fs.r * 0.9), nailMat);
      nail.position.set(-0.028, -0.027, fs.zOff);
      this.group.add(nail);
    });

    // Opposable thumb bracing the side of the bail grip
    const thumbBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.0102, 0.028, 6, 10), skinMat);
    thumbBase.position.set(-0.008, -0.01, 0.006);
    thumbBase.rotation.set(0.85, 0.25, 0.55);
    const thumbTip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0088, 0.02, 6, 10), skinMat);
    thumbTip.position.set(-0.022, -0.016, -0.004);
    thumbTip.rotation.set(0.35, 0, 1.15);
    this.group.add(thumbBase, thumbTip);

    // Exact pivot point where the lantern's curved bail wire hangs cleanly inside the closed fingers
    this.gripAnchor = new THREE.Group();
    this.gripAnchor.position.set(-0.022, -0.008, -0.032);
    this.group.add(this.gripAnchor);
  }
}
