import * as THREE from 'three';

/**
 * Physically motivated warm oil-lantern lighting rig anchored directly inside the flame.
 * Provides:
 * - Omnidirectional warm flickering PointLight illuminating nearby walls, floors, doors & hand
 * - Focused shadow-casting warm forward SpotLight so geometry casts crisp horror shadows
 * - Low-intensity emergency ember backup glow when fuel hits zero
 */
export class LanternLighting {
  public readonly flameLight: THREE.PointLight;
  public readonly spotLight: THREE.SpotLight;
  public readonly target: THREE.Object3D;
  public readonly emergencyLight: THREE.PointLight;
  public readonly handFillLight: THREE.PointLight;

  constructor(flameAnchor: THREE.Object3D, cameraRoot: THREE.Group) {
    // Primary omnidirectional warm amber candle radiance (subtle, smooth falloff — no foreground blowout)
    this.flameLight = new THREE.PointLight('#ff9c48', 1.15, 8.5, 1.45);
    this.flameLight.position.set(0, 0.015, 0);
    flameAnchor.add(this.flameLight);

    // Extremely gentle warm bounce onto fingers, gold wristwatch, forearm & ribbed copper hood
    this.handFillLight = new THREE.PointLight('#e8a868', 0.14, 0.75, 1.8);
    this.handFillLight.position.set(0.0, 0.24, 0.12);
    flameAnchor.add(this.handFillLight);

    // Wide, feathered shadow-casting amber fill so room depth reads softly without circular hot spots
    this.spotLight = new THREE.SpotLight('#f2a862', 1.05, 10.5, Math.PI / 2.35, 1.0, 1.55);
    this.spotLight.castShadow = true;
    this.spotLight.shadow.mapSize.set(1024, 1024);
    this.spotLight.shadow.bias = -0.0005;
    this.spotLight.shadow.camera.near = 0.15;
    this.spotLight.shadow.camera.far = 11;
    this.spotLight.position.set(0, 0.0, -0.06);

    this.target = new THREE.Object3D();
    this.target.position.set(0.12, -0.14, -5.5);
    cameraRoot.add(this.spotLight);
    cameraRoot.add(this.target);
    this.spotLight.target = this.target;

    // Faint ember backup glow when completely out of oil
    this.emergencyLight = new THREE.PointLight('#cc552a', 0, 3.0, 1.7);
    this.emergencyLight.position.set(0, 0.04, -0.15);
    cameraRoot.add(this.emergencyLight);
  }

  update(active: boolean, flickerMul: number, emergencyOn: boolean, lowFuel: boolean): void {
    this.flameLight.visible = active;
    this.handFillLight.visible = active;
    this.spotLight.visible = active;

    if (active) {
      const warmColor = lowFuel ? 0xd96b26 : 0xff9c48;
      this.flameLight.color.setHex(warmColor);
      this.flameLight.intensity = 1.15 * flickerMul;
      this.handFillLight.intensity = 0.14 * flickerMul;
      this.spotLight.color.setHex(lowFuel ? 0xcf6a2e : 0xf2a862);
      this.spotLight.intensity = 1.05 * flickerMul;
    } else {
      this.flameLight.intensity = 0;
      this.handFillLight.intensity = 0;
      this.spotLight.intensity = 0;
    }

    this.emergencyLight.intensity = emergencyOn ? 0.18 : 0;
  }
}
