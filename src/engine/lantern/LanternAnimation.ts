import * as THREE from 'three';

/**
 * Spring-damped procedural first-person animation controller for the rigged
 * 3D left arm and hanging antique copper candle lantern:
 * - Idle breathing bob (accelerates with fear)
 * - Gentle walking swing & faster running sway
 * - Fine high-frequency hand trembling when the Evil Nun is nearby
 * - Pendulum inertia lagging behind camera rotation & trembling impulses
 */
export class LanternAnimation {
  private swayTime = 0;
  private tremorTime = 0;
  private pendAngleZ = 0;
  private pendVelZ = 0;
  private pendAngleX = 0;
  private pendVelX = 0;
  private lastCamQuat = new THREE.Quaternion();
  private hasLastQuat = false;
  private basePos = new THREE.Vector3(-0.11, 0.14, -0.42);

  update(
    dt: number,
    root: THREE.Group,
    lanternPivot: THREE.Group,
    camera: THREE.Camera,
    speed: number,
    sprinting: boolean,
    isCrouching: boolean,
    fearLevel = 0
  ): void {
    const clampedDt = Math.min(dt, 0.05);
    const fear = Math.max(0, Math.min(1, fearLevel));
    const moveFactor = Math.min(1, speed / 3.4);

    // Breathing & arm bob speed up noticeably under fear
    this.swayTime += clampedDt * (sprinting ? 11.2 : speed > 0.3 ? 6.8 : 1.55 + fear * 2.6);
    this.tremorTime += clampedDt * (28 + fear * 22);

    // 3D hand trembling scaling smoothly with Evil Nun proximity
    const tremorAmp = fear * fear * 0.0085;
    const trembleX = Math.sin(this.tremorTime * 1.13) * tremorAmp;
    const trembleY = Math.cos(this.tremorTime * 1.47) * tremorAmp;
    const trembleRotZ = Math.sin(this.tremorTime * 0.91) * fear * fear * 0.045;

    const breathAmp = 0.003 + fear * 0.008;
    const swayX = Math.sin(this.swayTime * 0.5) * (0.015 * moveFactor + 0.0025) + trembleX;
    const swayY =
      Math.abs(Math.cos(this.swayTime)) * (0.018 * moveFactor) +
      Math.sin(this.swayTime) * breathAmp +
      trembleY;
    const targetX = this.basePos.x + swayX;
    const targetY = (isCrouching ? this.basePos.y - 0.035 : this.basePos.y) - swayY;
    const targetRotZ = (sprinting ? -0.11 : 0) + trembleRotZ;
    const targetRotX = sprinting ? -0.09 : 0;

    root.position.x = THREE.MathUtils.lerp(root.position.x, targetX, Math.min(1, clampedDt * (12 + fear * 8)));
    root.position.y = THREE.MathUtils.lerp(root.position.y, targetY, Math.min(1, clampedDt * (12 + fear * 8)));
    root.rotation.z = THREE.MathUtils.lerp(root.rotation.z, targetRotZ, Math.min(1, clampedDt * 12));
    root.rotation.x = THREE.MathUtils.lerp(root.rotation.x, targetRotX, Math.min(1, clampedDt * 9));

    // Camera look turn inertia so the lantern lags smoothly behind turning
    let yawImpulse = 0;
    if (this.hasLastQuat) {
      const qDelta = camera.quaternion.clone().multiply(this.lastCamQuat.clone().invert());
      const e = new THREE.Euler().setFromQuaternion(qDelta, 'YXZ');
      yawImpulse = THREE.MathUtils.clamp(e.y * 2.2, -0.35, 0.35);
    }
    this.lastCamQuat.copy(camera.quaternion);
    this.hasLastQuat = true;

    // Damped pendulum spring on the bail handle pivot (with nervous jitter under fear!)
    const rattleZ = Math.sin(this.tremorTime * 0.65) * fear * 0.065;
    const rattleX = Math.cos(this.tremorTime * 0.52) * fear * 0.04;
    const targetSwingZ = -Math.sin(this.swayTime * 0.5) * (0.08 * moveFactor) + yawImpulse * 0.45 + rattleZ;
    const targetSwingX = (sprinting ? 0.22 : moveFactor * 0.09) + Math.sin(this.swayTime) * (0.025 * moveFactor) + rattleX;

    const k = 32;
    const damp = 5.8;
    this.pendVelZ += ((targetSwingZ - this.pendAngleZ) * k - this.pendVelZ * damp) * clampedDt;
    this.pendAngleZ += this.pendVelZ * clampedDt;
    this.pendVelX += ((targetSwingX - this.pendAngleX) * k - this.pendVelX * damp) * clampedDt;
    this.pendAngleX += this.pendVelX * clampedDt;

    lanternPivot.rotation.z = THREE.MathUtils.clamp(this.pendAngleZ, -0.45, 0.45);
    lanternPivot.rotation.x = THREE.MathUtils.clamp(this.pendAngleX, -0.3, 0.48);
  }
}
