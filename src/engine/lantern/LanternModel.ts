import * as THREE from 'three';

function createAgedBrassTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#734b30';
  g.fillRect(0, 0, 256, 256);

  let seed = 77;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // Scratches, tarnish patina & soot darkening
  for (let i = 0; i < 650; i++) {
    g.fillStyle = rng() > 0.55 ? 'rgba(42, 26, 16, 0.22)' : 'rgba(176, 128, 76, 0.16)';
    g.fillRect(rng() * 256, rng() * 256, 2 + rng() * 8, 1 + rng() * 3);
  }
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(16, 12, 10, 0.52)');
  grad.addColorStop(0.45, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(20, 14, 10, 0.35)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createDirtyGlassTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(235, 224, 198, 0.16)';
  g.fillRect(0, 0, 256, 256);
  // Subtle soot near top chimney rim
  const soot = g.createLinearGradient(0, 0, 0, 256);
  soot.addColorStop(0, 'rgba(18, 14, 10, 0.62)');
  soot.addColorStop(0.32, 'rgba(48, 36, 22, 0.14)');
  soot.addColorStop(1, 'rgba(255, 220, 150, 0.08)');
  g.fillStyle = soot;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Detailed vintage brass & rusted-copper kerosene hurricane lantern
 * matching reference image_b0c6de2e.png:
 * - Domed oil reservoir fount & fill cap
 * - Twin curved tubular air ducts flanking the glass enclosure
 * - Protective bent wire cage rings
 * - Transparent dirty soot-stained glass globe
 * - Vented brass chimney cap & curved carrying bail handle
 * - Animated teardrop burning flame with inner white-hot core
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

    const brassTex = createAgedBrassTexture();
    const glassTex = createDirtyGlassTexture();

    const brassMat = new THREE.MeshStandardMaterial({
      map: brassTex,
      color: '#9c6842',
      metalness: 0.78,
      roughness: 0.44,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: '#32261e',
      metalness: 0.82,
      roughness: 0.52,
    });
    this.glassMat = new THREE.MeshPhysicalMaterial({
      map: glassTex,
      color: '#ffe8bd',
      transparent: true,
      opacity: 0.42,
      roughness: 0.14,
      metalness: 0.05,
      reflectivity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    // Top curved bail carrying handle centered directly at (0, 0, 0) grip anchor!
    const bailGeo = new THREE.TorusGeometry(0.088, 0.0046, 8, 22, Math.PI);
    const bail = new THREE.Mesh(bailGeo, darkMetalMat);
    bail.position.set(0, -0.082, 0);
    this.group.add(bail);

    // Bail side hinge lugs attaching handle to top chimney hood
    for (const sx of [-0.088, 0.088]) {
      const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.02, 8), brassMat);
      lug.rotation.z = Math.PI / 2;
      lug.position.set(sx, -0.082, 0);
      this.group.add(lug);
    }

    // Offset lantern body downward beneath the bail handle so it swings like a real pendulum
    const body = new THREE.Group();
    body.position.set(0, -0.185, 0);
    this.group.add(body);

    // Domed vented chimney crown & tiered flue cap
    const capPeak = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.042, 16), brassMat);
    capPeak.position.y = 0.128;
    const capRim = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.066, 0.014, 18), darkMetalMat);
    capRim.position.y = 0.104;
    const ventCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.036, 16), brassMat);
    ventCollar.position.y = 0.082;
    const hoodSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.072, 0.034, 18), brassMat);
    hoodSkirt.position.y = 0.056;
    body.add(capPeak, capRim, ventCollar, hoodSkirt);

    // Upper & lower protective brass gallery rings
    const topRing = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.005, 8, 22), darkMetalMat);
    topRing.rotation.x = Math.PI / 2;
    topRing.position.y = 0.042;
    const botRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.005, 8, 22), darkMetalMat);
    botRing.rotation.x = Math.PI / 2;
    botRing.position.y = -0.082;
    const midWire1 = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.0026, 6, 22), darkMetalMat);
    midWire1.rotation.x = Math.PI / 2;
    midWire1.position.y = -0.02;
    body.add(topRing, botRing, midWire1);

    // Diagonal wire protective guard arches around the glass globe (matching reference!)
    for (const rotY of [0, Math.PI / 2]) {
      const guard = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.0024, 6, 18), darkMetalMat);
      guard.rotation.y = rotY + 0.4;
      guard.rotation.x = 0.25;
      guard.position.y = -0.02;
      body.add(guard);
    }

    // Twin vertical tubular air ducts flanking the glass enclosure
    for (const side of [-1, 1]) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.0095, 0.195, 10), brassMat);
      tube.position.set(side * 0.078, -0.014, 0);
      const elbowTop = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.018, 0.018), brassMat);
      elbowTop.position.set(side * 0.064, 0.078, 0);
      body.add(tube, elbowTop);
    }

    // Transparent soot-tinted glass hurricane globe
    const globePoints = [
      new THREE.Vector2(0.046, -0.082),
      new THREE.Vector2(0.056, -0.046),
      new THREE.Vector2(0.057, 0.0),
      new THREE.Vector2(0.048, 0.042),
    ];
    const globe = new THREE.Mesh(new THREE.LatheGeometry(globePoints, 20), this.glassMat);
    body.add(globe);

    // Domed oil reservoir base fount & brass filler cap
    const baseTop = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.088, 0.046, 20), brassMat);
    baseTop.position.y = -0.105;
    const baseLip = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.095, 0.018, 20), darkMetalMat);
    baseLip.position.y = -0.132;
    const fillerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.014, 10), brassMat);
    fillerCap.position.set(0.048, -0.092, 0.048);
    fillerCap.rotation.z = -0.35;
    body.add(baseTop, baseLip, fillerCap);

    // Internal brass wick burner collar
    const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.024, 12), brassMat);
    burner.position.y = -0.07;
    body.add(burner);

    // Animated two-layer teardrop oil flame inside glass globe
    this.flameAnchor = new THREE.Object3D();
    this.flameAnchor.position.set(0, -0.036, 0);
    body.add(this.flameAnchor);

    this.flameOuterMat = new THREE.MeshBasicMaterial({
      color: '#ff7e18',
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.flameOuter = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.062, 10), this.flameOuterMat);
    this.flameOuter.position.y = 0.012;
    this.flameAnchor.add(this.flameOuter);

    this.flameInnerMat = new THREE.MeshBasicMaterial({
      color: '#fff6c8',
      transparent: true,
      opacity: 0.98,
    });
    this.flameInner = new THREE.Mesh(new THREE.ConeGeometry(0.0085, 0.038, 8), this.flameInnerMat);
    this.flameInner.position.y = 0.006;
    this.flameAnchor.add(this.flameInner);
  }
}
