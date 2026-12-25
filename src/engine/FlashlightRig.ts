import * as THREE from 'three';

function createFlashlightCookie(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const cx = size / 2;

  g.fillStyle = '#000000';
  g.fillRect(0, 0, size, size);

  // Outer soft spill + concentric reflector ring + bright center hotspot
  const outer = g.createRadialGradient(cx, cx, 8, cx, cx, cx);
  outer.addColorStop(0.0, 'rgba(255, 248, 232, 1.0)');
  outer.addColorStop(0.32, 'rgba(255, 238, 205, 0.72)');
  outer.addColorStop(0.58, 'rgba(220, 205, 175, 0.25)');
  outer.addColorStop(0.68, 'rgba(255, 242, 215, 0.42)');
  outer.addColorStop(0.76, 'rgba(180, 170, 150, 0.14)');
  outer.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  g.fillStyle = outer;
  g.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class FlashlightRig {
  public root: THREE.Group;
  public spotLight: THREE.SpotLight;
  public target: THREE.Object3D;
  public emergencyLight: THREE.PointLight;
  private lensMat: THREE.MeshStandardMaterial;
  private beamMat: THREE.ShaderMaterial;
  private beamMesh: THREE.Mesh;
  private swayTime = 0;
  private flickerPhase = 0;

  constructor(camera: THREE.PerspectiveCamera) {
    this.root = new THREE.Group();
    this.root.position.set(0.24, -0.22, -0.34);

    // Forearm / sleeve silhouette
    const sleeveMat = new THREE.MeshStandardMaterial({
      color: '#1b1f28',
      roughness: 0.9,
      metalness: 0.05,
    });
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.28, 10), sleeveMat);
    sleeve.rotation.x = Math.PI / 2 - 0.18;
    sleeve.rotation.z = 0.15;
    sleeve.position.set(0.04, -0.05, 0.16);
    this.root.add(sleeve);

    // Hand & fingers gripping the flashlight (matching FP reference)
    const handMat = new THREE.MeshStandardMaterial({
      color: '#4a3a32',
      roughness: 0.78,
      metalness: 0.02,
    });
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.062, 0.095), handMat);
    hand.position.set(0.005, -0.005, 0.025);
    this.root.add(hand);

    for (let f = 0; f < 4; f++) {
      const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0075, 0.048, 8), handMat);
      finger.rotation.z = Math.PI / 2 - 0.2;
      finger.position.set(-0.018, 0.018 - f * 0.009, 0.005 - f * 0.021);
      this.root.add(finger);
    }
    const thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.008, 0.045, 8), handMat);
    thumb.rotation.x = Math.PI / 2 - 0.35;
    thumb.position.set(0.022, 0.028, -0.01);
    this.root.add(thumb);

    // Metallic flashlight body
    const metalMat = new THREE.MeshStandardMaterial({
      color: '#222730',
      roughness: 0.38,
      metalness: 0.82,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.21, 12), metalMat);
    body.rotation.x = Math.PI / 2;
    body.position.set(0, 0.01, -0.02);
    this.root.add(body);

    // Flared bezel head
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.025, 0.055, 14), metalMat);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 0.01, -0.145);
    this.root.add(head);

    // Brass accent ring
    const ringMat = new THREE.MeshStandardMaterial({
      color: '#a3803c',
      roughness: 0.3,
      metalness: 0.88,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.004, 6, 16), ringMat);
    ring.position.set(0, 0.01, -0.118);
    this.root.add(ring);

    // Glowing glass lens
    this.lensMat = new THREE.MeshStandardMaterial({
      color: '#fff4dc',
      emissive: '#ffdf9e',
      emissiveIntensity: 2.0,
      roughness: 0.15,
    });
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.031, 14), this.lensMat);
    lens.rotation.y = Math.PI;
    lens.position.set(0, 0.01, -0.174);
    this.root.add(lens);

    // Physically realistic SpotLight with concentric reflector cookie & dynamic shadows
    this.spotLight = new THREE.SpotLight(0xfff1d6, 28.0, 30, Math.PI / 4.9, 0.48, 1.4);
    this.spotLight.map = createFlashlightCookie();
    this.spotLight.castShadow = true;
    this.spotLight.shadow.mapSize.set(1024, 1024);
    this.spotLight.shadow.bias = -0.0004;
    this.spotLight.shadow.camera.near = 0.12;
    this.spotLight.shadow.camera.far = 28;
    this.spotLight.position.set(0, 0.01, -0.18);

    this.target = new THREE.Object3D();
    this.target.position.set(0, -0.05, -6);
    this.root.add(this.spotLight);
    this.root.add(this.target);
    this.spotLight.target = this.target;

    // Volumetric light cone shader
    this.beamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color('#ffebc2') },
        uOpacity: { value: 0.12 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPos.xyz;
          vNormalView = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        void main() {
          float distFade = pow(vUv.y, 1.7);
          vec3 viewDir = normalize(vViewPos);
          float fresnel = pow(abs(dot(vNormalView, viewDir)), 1.6);
          float alpha = distFade * fresnel * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });

    const beamLen = 7.5;
    const beamGeo = new THREE.ConeGeometry(2.15, beamLen, 20, 1, true);
    beamGeo.translate(0, -beamLen / 2, 0);
    beamGeo.rotateX(Math.PI / 2);
    this.beamMesh = new THREE.Mesh(beamGeo, this.beamMat);
    this.beamMesh.position.set(0, 0.01, -0.18);
    this.root.add(this.beamMesh);

    // Optional Emergency Backup Light (dim amber/red close-range glow when battery dies)
    this.emergencyLight = new THREE.PointLight('#ff5a36', 0, 5.0, 1.8);
    this.emergencyLight.position.set(0, 0.05, -0.2);
    this.root.add(this.emergencyLight);

    camera.add(this.root);
  }

  update(
    dt: number,
    speed: number,
    sprinting: boolean,
    isCrouching: boolean,
    battery: number,
    flashlightOn: boolean,
    emergencyOn: boolean
  ): void {
    // Smooth hand sway while walking / running / breathing
    const moveFactor = Math.min(1, speed / 3.5);
    this.swayTime += dt * (sprinting ? 11.5 : speed > 0.3 ? 7.2 : 1.6);

    const swayX = Math.sin(this.swayTime * 0.5) * (0.012 * moveFactor + 0.002);
    const swayY = Math.abs(Math.cos(this.swayTime)) * (0.014 * moveFactor) + Math.sin(this.swayTime) * 0.002;
    const targetX = 0.24 + swayX;
    const targetY = (isCrouching ? -0.24 : -0.21) - swayY;
    const targetRotZ = sprinting ? -0.16 : 0;
    const targetRotX = sprinting ? -0.12 : 0;

    this.root.position.x = THREE.MathUtils.lerp(this.root.position.x, targetX, Math.min(1, dt * 12));
    this.root.position.y = THREE.MathUtils.lerp(this.root.position.y, targetY, Math.min(1, dt * 12));
    this.root.rotation.z = THREE.MathUtils.lerp(this.root.rotation.z, targetRotZ, Math.min(1, dt * 10));
    this.root.rotation.x = THREE.MathUtils.lerp(this.root.rotation.x, targetRotX, Math.min(1, dt * 10));

    // Battery & Low-battery flickering
    const active = flashlightOn && battery > 0.2;
    let flickerMul = 1.0;

    if (active && battery < 22) {
      this.flickerPhase += dt * 28;
      const noise = Math.sin(this.flickerPhase) * Math.sin(this.flickerPhase * 0.37) * Math.cos(this.flickerPhase * 0.13);
      flickerMul = noise > 0.25 ? 0.12 : 0.65 + 0.35 * (battery / 22);
    } else if (active) {
      flickerMul = 0.55 + 0.45 * Math.min(1, battery / 45);
    }

    this.spotLight.visible = active;
    this.beamMesh.visible = active;
    this.spotLight.intensity = active ? 26.0 * flickerMul : 0;
    this.beamMat.uniforms.uOpacity.value = active ? 0.11 * flickerMul : 0;
    this.lensMat.emissiveIntensity = active ? 2.2 * flickerMul : 0.04;

    // Emergency backup light (activates if battery depleted or manually toggled)
    const showEmergency = emergencyOn || (!active && battery <= 0.2);
    this.emergencyLight.intensity = showEmergency ? 0.95 : 0;
  }

  dispose(): void {
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }
}
