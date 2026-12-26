import * as THREE from 'three';

function createAgedCopperTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  // Warm oxidized antique copper / burnt sienna bronze matching reference
  g.fillStyle = '#7e482f';
  g.fillRect(0, 0, 256, 256);

  let seed = 109;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // Mottled soot, oxidation & brushed copper scuffs
  for (let i = 0; i < 900; i++) {
    const r = rng();
    g.fillStyle =
      r > 0.6
        ? 'rgba(34, 18, 12, 0.28)'
        : r > 0.3
        ? 'rgba(186, 118, 74, 0.18)'
        : 'rgba(62, 54, 42, 0.14)';
    g.fillRect(rng() * 256, rng() * 256, 2 + rng() * 9, 1 + rng() * 4);
  }
  const topSoot = g.createLinearGradient(0, 0, 0, 256);
  topSoot.addColorStop(0, 'rgba(12, 8, 6, 0.56)');
  topSoot.addColorStop(0.5, 'rgba(0,0,0,0)');
  topSoot.addColorStop(1, 'rgba(18, 10, 8, 0.34)');
  g.fillStyle = topSoot;
  g.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createWaxTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, '#fff2ba');
  gr.addColorStop(0.35, '#e8d084');
  gr.addColorStop(1, '#9c864e');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  // Dripping melted wax streaks
  g.fillStyle = 'rgba(255, 248, 210, 0.55)';
  for (let x = 10; x < 120; x += 22) {
    g.fillRect(x, 0, 6, 28 + ((x * 13) % 52));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Tall antique copper hurricane candle lantern matching reference image_b0c6de2e.png:
 * - Curved wire bail handle hooked directly inside left hand grip
 * - Conical vented chimney hat cap with open rectangular soot-darkened slits
 * - Multi-ribbed tiered copper upper dome
 * - Flat vertical side frame straps descending to a wide rounded copper base fount
 * - Thin intersecting bronze wire guard rings curving closely around the candle
 * - Melted yellow-ivory dripping pillar wax candle inside a recessed saucer dish
 * - Vivid layered amber-orange/white-hot animated teardrop flame + warm inner halo
 */
export class LanternModel {
  public readonly group: THREE.Group;
  public readonly flameOuter: THREE.Mesh;
  public readonly flameInner: THREE.Mesh;
  public readonly flameAnchor: THREE.Object3D;
  public readonly glassMat: THREE.MeshPhysicalMaterial;
  public readonly flameOuterMat: THREE.MeshBasicMaterial;
  public readonly flameInnerMat: THREE.MeshBasicMaterial;

  constructor() {
    this.group = new THREE.Group();

    const copperTex = createAgedCopperTexture();
    const waxTex = createWaxTexture();

    const copperMat = new THREE.MeshStandardMaterial({
      map: copperTex,
      color: '#a86a44',
      metalness: 0.72,
      roughness: 0.44,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: '#3c2519',
      metalness: 0.78,
      roughness: 0.52,
    });
    const candleMat = new THREE.MeshStandardMaterial({
      map: waxTex,
      color: '#e5cf90',
      emissive: '#6a3c10',
      emissiveIntensity: 0.14,
      roughness: 0.68,
    });
    this.glassMat = new THREE.MeshPhysicalMaterial({
      color: '#f5d8aa',
      transparent: true,
      opacity: 0.09,
      roughness: 0.32,
      metalness: 0.03,
      reflectivity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    // Curved tall bail carrying handle loop right at grip anchor (0,0,0)
    const bailTop = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.0048, 8, 22, Math.PI * 1.15), darkMetalMat);
    bailTop.position.set(0, -0.05, 0);
    bailTop.rotation.z = -0.1;
    this.group.add(bailTop);

    // Flat side bail wire struts descending cleanly down to the lantern shoulders
    for (const side of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.255, 0.008), copperMat);
      strut.position.set(side * 0.058, -0.175, 0);
      strut.rotation.z = side * 0.065;
      this.group.add(strut);
    }

    // Offset lantern body vertically below the hand
    const body = new THREE.Group();
    body.position.set(0, -0.225, 0);
    this.group.add(body);

    // 1. Conical vented top chimney cap (iconic silhouette from reference!)
    const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.054, 0.036, 18), darkMetalMat);
    hatCone.position.y = 0.19;
    const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.064, 0.01, 20), copperMat);
    hatBrim.position.y = 0.17;
    body.add(hatCone, hatBrim);

    // Open-slit vented collar beneath the conical hat
    const ventCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.032, 12),
      new THREE.MeshBasicMaterial({ color: '#0b0806' })
    );
    ventCore.position.y = 0.15;
    body.add(ventCore);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.034, 0.009), copperMat);
      post.position.set(Math.cos(ang) * 0.038, 0.15, Math.sin(ang) * 0.038);
      body.add(post);
    }

    // 2. Multi-tiered ribbed rusted-copper upper bell dome
    const upperCap = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.062, 0.028, 20), copperMat);
    upperCap.position.y = 0.125;
    const midRib1 = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.006, 8, 24), copperMat);
    midRib1.rotation.x = Math.PI / 2;
    midRib1.position.y = 0.11;
    const bellMid = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.048, 20), copperMat);
    bellMid.position.y = 0.084;
    const midRib2 = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.007, 8, 24), darkMetalMat);
    midRib2.rotation.x = Math.PI / 2;
    midRib2.position.y = 0.058;
    const skirtRim = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.022, 20), copperMat);
    skirtRim.position.y = 0.044;
    body.add(upperCap, midRib1, bellMid, midRib2, skirtRim);

    // 3. Curved open side support straps connecting upper hood down to wide copper base
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.165, 0.018), copperMat);
      arm.position.set(side * 0.07, -0.038, 0);
      arm.rotation.z = side * -0.09;
      body.add(arm);
    }

    // 4. Intersecting curved thin bronze wire guard rings around the candle (signature look in ref!)
    const cageRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.0032, 8, 24), copperMat);
    cageRing1.rotation.set(0.55, 0.35, 0.25);
    cageRing1.position.y = -0.068;
    const cageRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.003, 8, 24), darkMetalMat);
    cageRing2.rotation.set(-0.62, -0.4, -0.2);
    cageRing2.position.y = -0.068;
    const cageRing3 = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.0034, 8, 24), copperMat);
    cageRing3.rotation.x = Math.PI / 2;
    cageRing3.position.y = -0.105;
    body.add(cageRing1, cageRing2, cageRing3);

    // Subtle open smoky glass reflection cylinder around candle
    const glassCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.058, 0.145, 18, 1, true), this.glassMat);
    glassCyl.position.y = -0.04;
    body.add(glassCyl);

    // 5. Recessed copper saucer dish + wide domed vintage copper oil base fount
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.02, 22), copperMat);
    dish.position.y = -0.12;
    const dishRim = new THREE.Mesh(new THREE.TorusGeometry(0.071, 0.0055, 8, 24), darkMetalMat);
    dishRim.rotation.x = Math.PI / 2;
    dishRim.position.y = -0.112;
    const baseDome = new THREE.Mesh(new THREE.SphereGeometry(0.098, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), copperMat);
    baseDome.scale.set(1.0, 0.58, 1.0);
    baseDome.position.y = -0.172;
    const baseFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.104, 0.024, 22), darkMetalMat);
    baseFoot.position.y = -0.184;
    body.add(dish, dishRim, baseDome, baseFoot);

    // 6. Thick melted dripping yellow-ivory wax pillar candle right inside the dish!
    const candleBase = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.023, 0.092, 14), candleMat);
    candleBase.position.set(0, -0.066, 0);
    candleBase.rotation.z = -0.07; // slight realistic melted tilt matching reference
    const drip1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.005, 0.036, 4, 8), candleMat);
    drip1.position.set(-0.015, -0.056, 0.011);
    const drip2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.004, 0.026, 4, 8), candleMat);
    drip2.position.set(0.014, -0.066, -0.008);
    body.add(candleBase, drip1, drip2);

    // 7. Animated layered teardrop flame + glowing ember core right atop the candle wick
    this.flameAnchor = new THREE.Object3D();
    this.flameAnchor.position.set(0.004, -0.008, 0);
    body.add(this.flameAnchor);

    this.flameOuterMat = new THREE.MeshBasicMaterial({
      color: '#e85b1c',
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.flameOuter = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.042, 10), this.flameOuterMat);
    this.flameOuter.position.y = 0.012;
    this.flameAnchor.add(this.flameOuter);

    this.flameInnerMat = new THREE.MeshBasicMaterial({
      color: '#ffe29c',
      transparent: true,
      opacity: 0.88,
    });
    this.flameInner = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.024, 8), this.flameInnerMat);
    this.flameInner.position.y = 0.007;
    this.flameAnchor.add(this.flameInner);
  }
}
