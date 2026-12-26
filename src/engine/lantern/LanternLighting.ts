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
    // Primary omnidirectional flame radiance right inside the glass enclosure
    this.flameLight = new THREE.PointLight('#ff942e', 3.4, 10.5, 1.9);
    this.flameLight.position.set(0, 0.015, 0);
    flameAnchor.add(this.flameLight);

    // Subtle warm bounce right onto knuckles, watch bezel, and brass chimney
    this.handFillLight = new THREE.PointLight('#ff9e44', 0.42, 0.9, 2.2);
    this.handFillLight.position.set(0, 0.16, 0.08);
    flameAnchor.add(this.handFillLight);

    // Shadow-casting warm lantern spill forward along player sightline
    this.spotLight = new THREE.SpotLight('#ffa64d', 4.6, 14, Math.PI / 2.9, 0.82, 1.8);
    this.spotLight.castShadow = true;
    this.spotLight.shadow.mapSize.set(1024, 1024);
    this.spotLight.shadow.bias = -0.0005;
    this.spotLight.shadow.camera.near = 0.15;
    this.spotLight.shadow.camera.far = 14;
    this.spotLight.position.set(0, 0.0, -0.06);

    this.target = new THREE.Object3D();
    this.target.position.set(-0.08, -0.08, -5.5);
    cameraRoot.add(this.spotLight);
    cameraRoot.add(this.target);
    this.spotLight.target = this.target;

    // Backup faint ember glow when completely out of oil
    this.emergencyLight = new THREE.PointLight('#ff5a2a', 0, 3.2, 2.0);
    this.emergencyLight.position.set(0, 0.04, -0.15);
    cameraRoot.add(this.emergencyLight);
  }

  update(active: boolean, flickerMul: number, emergencyOn: boolean, lowFuel: boolean): void {
    this.flameLight.visible = active;
    this.handFillLight.visible = active;
    this.spotLight.visible = active;

    if (active) {
      const warmColor = lowFuel ? 0xff7020 : 0xff9834;
      this.flameLight.color.setHex(warmColor);
      this.flameLight.intensity = 3.4 * flickerMul;
      this.handFillLight.intensity = 0.42 * flickerMul;
      this.spotLight.color.setHex(lowFuel ? 0xff7a2a : 0xffa64d);
      this.spotLight.intensity = 4.6 * flickerMul;
    } else {
      this.flameLight.intensity = 0;
      this.handFillLight.intensity = 0;
      this.spotLight.intensity = 0;
    }

    this.emergencyLight.intensity = emergencyOn ? 0.38 : 0;
  }
}
