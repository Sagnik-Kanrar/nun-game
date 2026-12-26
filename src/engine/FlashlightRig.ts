import * as THREE from 'three';
import { LanternAnimation } from './lantern/LanternAnimation';
import { LanternAudio } from './lantern/LanternAudio';
import { LanternFuelSystem } from './lantern/LanternFuelSystem';
import { LanternLighting } from './lantern/LanternLighting';
import { LanternModel } from './lantern/LanternModel';
import { PlayerHand } from './lantern/PlayerHand';

/**
 * First-person realistic left human hand physically holding an antique copper
 * candle lantern. Replaces the old flashlight tube while preserving the
 * exact FlashlightRig public API used by FirstPersonController.
 */
export class FlashlightRig {
  public readonly root: THREE.Group;
  public readonly spotLight: THREE.SpotLight;
  public readonly target: THREE.Object3D;
  public readonly emergencyLight: THREE.PointLight;

  private readonly camera: THREE.PerspectiveCamera;
  private readonly hand: PlayerHand;
  private readonly lanternPivot: THREE.Group;
  private readonly lantern: LanternModel;
  private readonly lighting: LanternLighting;
  private readonly animation: LanternAnimation;
  private readonly fuelSystem: LanternFuelSystem;
  private readonly audio: LanternAudio;
  private targetFearLevel = 0;
  private fearLevel = 0;

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
    this.root = new THREE.Group();
    this.root.position.set(-0.11, 0.14, -0.42);

    // 1. Anatomically sculpted human left arm, gold wristwatch, cream knit cuff & gripping fingers
    this.hand = new PlayerHand();
    this.root.add(this.hand.group);

    // 2. Pendulum bail pivot anchored strictly inside the curled fingers
    this.lanternPivot = new THREE.Group();
    this.hand.gripAnchor.add(this.lanternPivot);

    // 3. Tall antique copper hurricane candle lantern with dripping wax candle & wire guards
    this.lantern = new LanternModel();
    this.lanternPivot.add(this.lantern.group);

    // 4. Physically motivated warm lantern lighting (flame PointLight + hand fill + shadow SpotLight)
    this.lighting = new LanternLighting(this.lantern.flameAnchor, this.root);
    this.spotLight = this.lighting.spotLight;
    this.target = this.lighting.target;
    this.emergencyLight = this.lighting.emergencyLight;

    // 5. Spring-damped animation, fuel flicker & crackling audio subsystems
    this.animation = new LanternAnimation();
    this.fuelSystem = new LanternFuelSystem();
    this.audio = new LanternAudio();

    camera.add(this.root);
  }

  setFearLevel(level: number): void {
    this.targetFearLevel = THREE.MathUtils.clamp(level, 0, 1);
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
    const clampedDt = Math.min(dt, 0.05);
    this.fearLevel = THREE.MathUtils.lerp(this.fearLevel, this.targetFearLevel, Math.min(1, clampedDt * 4.5));

    // Animate arm sway, idle breathing, run bob, hand trembling & pendulum swing
    this.animation.update(
      clampedDt,
      this.root,
      this.lanternPivot,
      this.camera,
      speed,
      sprinting,
      isCrouching,
      this.fearLevel
    );

    // Evaluate remaining oil fuel, fear instability & brief close-range flame weakening
    const fuel = this.fuelSystem.evaluate(clampedDt, battery, flashlightOn, this.fearLevel);

    // Animate teardrop burning flame & glass warm tint
    this.lantern.flameOuter.visible = fuel.active;
    this.lantern.flameInner.visible = fuel.active;
    if (fuel.active) {
      this.lantern.flameOuter.scale.set(1, fuel.flameScaleY, 1);
      this.lantern.flameOuter.rotation.z = fuel.flameSwayX;
      this.lantern.flameInner.scale.set(1, fuel.flameScaleY * 0.96, 1);
      this.lantern.flameInner.rotation.z = fuel.flameSwayX * 0.6;
      this.lantern.glassMat.emissive.set(fuel.lowFuel ? '#3d1605' : '#452208');
      this.lantern.glassMat.emissiveIntensity = 0.065 * fuel.flickerMul;
    } else {
      this.lantern.glassMat.emissive.set('#000000');
      this.lantern.glassMat.emissiveIntensity = 0;
    }

    // Update omni flame glow + shadow-casting forward spill
    const showEmergency = emergencyOn || (!fuel.active && battery <= 0.2);
    this.lighting.update(fuel.active, fuel.flickerMul, showEmergency, fuel.lowFuel || this.fearLevel > 0.72);

    // Subtle spatial crackling oil flame, faster breathing & metallic handle rattle
    this.audio.update(clampedDt, fuel.active, speed, sprinting, battery / 100, this.fearLevel);
  }

  dispose(): void {
    this.audio.dispose();
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }
}
