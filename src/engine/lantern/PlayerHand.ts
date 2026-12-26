import * as THREE from 'three';

function createSkinTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#c8a082';
  g.fillRect(0, 0, 256, 256);

  let seed = 42;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // Fine pore variation & forearm hair/tendon shadowing
  for (let i = 0; i < 1600; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    g.fillStyle = rng() > 0.5 ? 'rgba(98, 62, 44, 0.14)' : 'rgba(235, 206, 178, 0.12)';
    g.fillRect(x, y, 2, 2);
  }
  // Pronounced tendon/vein contours along forearm
  g.strokeStyle = 'rgba(84, 52, 38, 0.28)';
  g.lineWidth = 6;
  for (let v = 0; v < 3; v++) {
    g.beginPath();
    g.moveTo(0, 62 + v * 58);
    g.bezierCurveTo(90, 50 + v * 62, 165, 72 + v * 54, 256, 58 + v * 58);
    g.stroke();
  }
  // Underside cool shadow gradient like reference photo
  const shadowGrad = g.createLinearGradient(0, 0, 0, 256);
  shadowGrad.addColorStop(0, 'rgba(240, 212, 184, 0.12)');
  shadowGrad.addColorStop(0.55, 'rgba(0,0,0,0)');
  shadowGrad.addColorStop(1, 'rgba(28, 22, 18, 0.42)');
  g.fillStyle = shadowGrad;
  g.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createCreamKnitTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  // Warm weathered cream/oatmeal ribbed knit cuff matching reference left edge
  g.fillStyle = '#aba188';
  g.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 8) {
    g.fillStyle = x % 16 === 0 ? 'rgba(0,0,0,0.22)' : 'rgba(245,238,218,0.18)';
    g.fillRect(x, 0, 4, 256);
  }
  for (let y = 0; y < 256; y += 6) {
    g.fillStyle = 'rgba(0,0,0,0.08)';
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
 * First-person LEFT human arm extending horizontally in from the left edge
 * of the screen, matching reference image_b0c6de2e.png:
 * - Cream ribbed knit sweater cuff at far left
 * - Sinewy bare forearm arching gently upward
 * - Brushed gold wristwatch & slim metal strap around wrist
 * - Raised hand with fingers & thumb curling over the hanging lantern bail wire
 */
export class PlayerHand {
  public readonly group: THREE.Group;
  public readonly gripAnchor: THREE.Group;

  constructor() {
    this.group = new THREE.Group();

    const skinTex = createSkinTexture();
    const knitTex = createCreamKnitTexture();

    const skinMat = new THREE.MeshStandardMaterial({
      map: skinTex,
      roughness: 0.68,
      metalness: 0.02,
    });
    const nailMat = new THREE.MeshStandardMaterial({
      color: '#d4b8a2',
      roughness: 0.34,
      metalness: 0.06,
    });
    const sleeveMat = new THREE.MeshStandardMaterial({
      map: knitTex,
      roughness: 0.94,
      metalness: 0.02,
    });
    const goldBandMat = new THREE.MeshStandardMaterial({
      color: '#9c8a5e',
      roughness: 0.34,
      metalness: 0.85,
    });

    // Cream ribbed sweater sleeve cuff anchored off the far-left edge of the viewport
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.068, 0.24, 18), sleeveMat);
    sleeve.rotation.z = -Math.PI / 2 + 0.16;
    sleeve.rotation.y = -0.1;
    sleeve.position.set(-0.37, -0.078, 0.04);
    this.group.add(sleeve);

    // Rolled ribbed cuff seam
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.008, 8, 20), sleeveMat);
    cuff.rotation.set(0, Math.PI / 2 - 0.1, 0.16);
    cuff.position.set(-0.265, -0.06, 0.032);
    this.group.add(cuff);

    // Bare muscular forearm arching upward from cuff toward wristwatch
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.049, 0.22, 18), skinMat);
    forearm.rotation.z = -Math.PI / 2 + 0.22;
    forearm.rotation.y = -0.08;
    forearm.position.set(-0.17, -0.03, 0.02);
    forearm.scale.set(1.0, 1.0, 0.78);
    this.group.add(forearm);

    // Subtle forearm extensor tendon ridge along top edge
    const tendon = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.15, 6, 10), skinMat);
    tendon.rotation.z = -Math.PI / 2 + 0.25;
    tendon.position.set(-0.175, -0.014, 0.016);
    this.group.add(tendon);

    // Distinctive brushed-gold wristwatch wrapping cleanly around wrist (matching reference!)
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.0068, 10, 26), goldBandMat);
    strap.rotation.set(0, Math.PI / 2 - 0.08, 0.16);
    strap.scale.set(0.84, 1.06, 1.0);
    strap.position.set(-0.088, 0.0, 0.012);
    this.group.add(strap);

    // Watch case resting on the top ridge of the wrist
    const watchCase = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.009, 0.028), goldBandMat);
    watchCase.position.set(-0.089, 0.038, 0.012);
    watchCase.rotation.set(0.08, -0.08, -0.14);
    const bezelTop = new THREE.Mesh(
      new THREE.PlaneGeometry(0.028, 0.02),
      new THREE.MeshStandardMaterial({ color: '#1b1d1b', roughness: 0.18, metalness: 0.45 })
    );
    bezelTop.rotation.x = -Math.PI / 2;
    bezelTop.position.y = 0.0048;
    watchCase.add(bezelTop);
    this.group.add(watchCase);

    // Arching wrist-to-hand metacarpal bridge curving downward over the lantern bail
    const palmArch = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 14), skinMat);
    palmArch.scale.set(1.38, 0.72, 0.85);
    palmArch.position.set(-0.028, 0.004, 0.004);
    palmArch.rotation.z = -0.32;
    this.group.add(palmArch);

    // Thumb heel (thenar pad) clearly visible on underside of raised hand
    const thumbPad = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), skinMat);
    thumbPad.scale.set(1.25, 0.85, 0.8);
    thumbPad.position.set(-0.032, -0.02, 0.016);
    this.group.add(thumbPad);

    // Four curled fingers gripping down over the top bail hook of the lantern
    const fingerSpecs = [
      { zOff: 0.022, xOff: 0.018, yOff: -0.01, len: 0.036, r: 0.0095 }, // Index
      { zOff: 0.005, xOff: 0.022, yOff: -0.013, len: 0.04, r: 0.0096 }, // Middle
      { zOff: -0.012, xOff: 0.016, yOff: -0.016, len: 0.035, r: 0.0088 }, // Ring
      { zOff: -0.027, xOff: 0.008, yOff: -0.018, len: 0.028, r: 0.0076 }, // Pinky
    ];

    fingerSpecs.forEach((fs) => {
      const knuck = new THREE.Mesh(new THREE.SphereGeometry(fs.r * 1.12, 10, 8), skinMat);
      knuck.position.set(fs.xOff, fs.yOff + 0.014, fs.zOff);
      this.group.add(knuck);

      const seg1 = new THREE.Mesh(new THREE.CapsuleGeometry(fs.r, fs.len * 0.56, 6, 10), skinMat);
      seg1.position.set(fs.xOff + 0.012, fs.yOff - 0.004, fs.zOff);
      seg1.rotation.z = 0.52;
      this.group.add(seg1);

      const seg2 = new THREE.Mesh(new THREE.CapsuleGeometry(fs.r * 0.86, fs.len * 0.44, 6, 10), skinMat);
      seg2.position.set(fs.xOff + 0.002, fs.yOff - 0.024, fs.zOff);
      seg2.rotation.z = -0.35;
      this.group.add(seg2);

      const nail = new THREE.Mesh(new THREE.BoxGeometry(0.003, fs.r * 0.9, fs.r * 0.85), nailMat);
      nail.position.set(fs.xOff - 0.004, fs.yOff - 0.03, fs.zOff);
      this.group.add(nail);
    });

    // Strong curved thumb pressing horizontally beneath the bail loop
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0108, 0.034, 6, 10), skinMat);
    thumb.position.set(-0.006, -0.026, 0.026);
    thumb.rotation.set(0.2, 0.25, -1.08);
    this.group.add(thumb);

    // Exact pivot right inside the gripping fingers where the lantern hangs straight down!
    this.gripAnchor = new THREE.Group();
    this.gripAnchor.position.set(0.002, -0.024, 0.0);
    this.group.add(this.gripAnchor);
  }
}
