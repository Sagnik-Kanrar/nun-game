import * as THREE from 'three';
import type { WalkableSurfaceDef } from '../types/map';
import { FlashlightRig } from './FlashlightRig';
import type { HidingSpot } from './SceneBuilder';

export interface AABB2D {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
  active: boolean;
}

export interface InteractableTarget {
  id: string;
  kind: 'door' | 'item' | 'inspect';
  label: string;
  object: THREE.Object3D;
  worldPos?: THREE.Vector3;
  onInteract: () => void;
}

export class FirstPersonController {
  public camera: THREE.PerspectiveCamera;
  public flashlightRig: FlashlightRig;
  public flashlight: THREE.SpotLight;
  public flashlightOn = true;
  public emergencyLightOn = false;

  private yaw = 0;
  private pitch = 0;
  private velocity = new THREE.Vector3();
  private keys = new Set<string>();
  private mobileMove = { forward: 0, right: 0 };
  private pointerLocked = false;
  private isDragging = false;
  private dragDist = 0;
  private lastMouse = { x: 0, y: 0 };
  private touchLookId: number | null = null;
  private lastTouch = { x: 0, y: 0 };
  private bobTimer = 0;
  private baseEyeHeight = 1.68;
  private crouchOffset = 0;
  public isCrouching = false;
  public isHiding = false;
  public activeHidingSpot: HidingSpot | null = null;
  public nearbyHidingSpot: HidingSpot | null = null;
  public stamina = 100;
  public beamBattery = 100;
  private currentFloorY = 0;
  private playerRadius = 0.28;
  private colliders: AABB2D[] = [];
  private walkables: WalkableSurfaceDef[] = [];
  private interactables: InteractableTarget[] = [];
  private hidingSpots: HidingSpot[] = [];
  private raycaster = new THREE.Raycaster();
  private currentTarget: InteractableTarget | null = null;

  private onInteractCallback?: (target: InteractableTarget | null) => void;
  private onFlashlightToggle?: (on: boolean) => void;
  private onHidingChange?: (hiding: boolean, nearby: HidingSpot | null) => void;

  constructor(
    camera: THREE.PerspectiveCamera,
    private domElement: HTMLElement,
    onTargetChange?: (target: InteractableTarget | null) => void,
    onFlashlightToggle?: (on: boolean) => void,
    onHidingChange?: (hiding: boolean, nearby: HidingSpot | null) => void
  ) {
    this.camera = camera;
    this.onInteractCallback = onTargetChange;
    this.onFlashlightToggle = onFlashlightToggle;
    this.onHidingChange = onHidingChange;
    this.raycaster.far = 3.8;

    this.flashlightRig = new FlashlightRig(camera);
    this.flashlight = this.flashlightRig.spotLight;

    this.bindEvents();
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    this.domElement.addEventListener('mousemove', this.handleMouseMove);
    this.domElement.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    this.domElement.addEventListener('touchstart', this.handleTouchStart, { passive: true });
    this.domElement.addEventListener('touchmove', this.handleTouchMove, { passive: true });
    this.domElement.addEventListener('touchend', this.handleTouchEnd);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    this.domElement.removeEventListener('mousemove', this.handleMouseMove);
    this.domElement.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    this.domElement.removeEventListener('touchstart', this.handleTouchStart);
    this.domElement.removeEventListener('touchmove', this.handleTouchMove);
    this.domElement.removeEventListener('touchend', this.handleTouchEnd);
    this.flashlightRig.dispose();
  }

  private handleTouchStart = (e: TouchEvent): void => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (this.touchLookId === null) {
        this.touchLookId = t.identifier;
        this.lastTouch = { x: t.clientX, y: t.clientY };
      }
    }
  };

  private handleTouchMove = (e: TouchEvent): void => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.touchLookId) {
        const dx = t.clientX - this.lastTouch.x;
        const dy = t.clientY - this.lastTouch.y;
        this.lastTouch = { x: t.clientX, y: t.clientY };
        const sens = 0.0042;
        this.yaw -= dx * sens;
        this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens, -1.42, 1.42);
      }
    }
  };

  private handleTouchEnd = (e: TouchEvent): void => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === this.touchLookId) {
        this.touchLookId = null;
      }
    }
  };

  setMobileMove(forward: number, right: number): void {
    this.mobileMove.forward = forward;
    this.mobileMove.right = right;
  }

  private handlePointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.domElement;
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (e.button === 0) {
      if (this.pointerLocked) {
        if (this.currentTarget) {
          this.currentTarget.onInteract();
        }
      } else {
        this.isDragging = true;
        this.dragDist = 0;
        this.lastMouse = { x: e.clientX, y: e.clientY };
      }
    }
  };

  private handleMouseUp = (): void => {
    if (this.isDragging && this.dragDist < 6 && this.currentTarget) {
      this.currentTarget.onInteract();
    }
    this.isDragging = false;
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.pointerLocked) {
      const sens = 0.0021;
      this.yaw -= e.movementX * sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * sens, -1.42, 1.42);
    } else if (this.isDragging) {
      const dx = e.clientX - this.lastMouse.x;
      const dy = e.clientY - this.lastMouse.y;
      this.dragDist += Math.hypot(dx, dy);
      this.lastMouse = { x: e.clientX, y: e.clientY };
      const sens = 0.0032;
      this.yaw -= dx * sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens, -1.42, 1.42);
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    this.keys.add(code);
    if (code === 'KeyF') {
      this.flashlightOn = !this.flashlightOn;
      this.onFlashlightToggle?.(this.flashlightOn);
    } else if (code === 'KeyB') {
      this.emergencyLightOn = !this.emergencyLightOn;
    } else if (code === 'KeyC') {
      if (!this.isHiding) this.isCrouching = !this.isCrouching;
    } else if (code === 'KeyH') {
      this.toggleHide();
    } else if (code === 'KeyE') {
      if (this.currentTarget) {
        this.currentTarget.onInteract();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  requestPointerLock(): void {
    try {
      this.domElement.requestPointerLock();
    } catch {
      // Fallback drag-look remains active
    }
  }

  isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  setSpawn(x: number, y: number, z: number, yaw: number): void {
    this.baseEyeHeight = y;
    this.currentFloorY = 0;
    this.camera.position.set(x, y, z);
    this.yaw = yaw;
    this.pitch = 0;
    this.velocity.set(0, 0, 0);
    this.applyRotation();
  }

  teleportToFloor(x: number, floorY: number, z: number, yaw?: number): void {
    this.currentFloorY = floorY;
    this.camera.position.set(x, floorY + this.baseEyeHeight + this.crouchOffset, z);
    if (yaw !== undefined) this.yaw = yaw;
    this.velocity.set(0, 0, 0);
    this.applyRotation();
  }

  setColliders(colliders: AABB2D[]): void {
    this.colliders = colliders;
  }

  setWalkableSurfaces(surfaces: WalkableSurfaceDef[]): void {
    this.walkables = surfaces;
  }

  setInteractables(interactables: InteractableTarget[]): void {
    this.interactables = interactables;
  }

  setHidingSpots(spots: HidingSpot[]): void {
    this.hidingSpots = spots;
    this.isHiding = false;
    this.activeHidingSpot = null;
    this.nearbyHidingSpot = null;
  }

  addBattery(amount: number): void {
    this.beamBattery = Math.min(100, this.beamBattery + amount);
  }

  setFearLevel(level: number): void {
    this.flashlightRig.setFearLevel(level);
  }

  toggleHide(): boolean {
    if (this.isHiding && this.activeHidingSpot) {
      this.camera.position.x = this.activeHidingSpot.exitX;
      this.camera.position.z = this.activeHidingSpot.exitZ;
      this.isHiding = false;
      this.activeHidingSpot = null;
      this.onHidingChange?.(false, this.nearbyHidingSpot);
      return false;
    }
    if (this.nearbyHidingSpot) {
      this.isHiding = true;
      this.activeHidingSpot = this.nearbyHidingSpot;
      this.camera.position.x = this.activeHidingSpot.x;
      this.camera.position.z = this.activeHidingSpot.z;
      this.velocity.set(0, 0, 0);
      this.onHidingChange?.(true, this.nearbyHidingSpot);
      return true;
    }
    return false;
  }

  private applyRotation(): void {
    const euler = new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(euler);
  }

  private sampleFloorY(x: number, z: number): number {
    let bestRampY: number | null = null;
    let bestRampDiff = Infinity;
    let bestFlatY: number | null = null;
    let bestFlatDiff = Infinity;

    for (const s of this.walkables) {
      if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) {
        let y = s.yStart;
        const isRamp = s.axis === 'x' || s.axis === 'z';
        if (s.axis === 'z') {
          const t = THREE.MathUtils.clamp((z - s.minZ) / Math.max(0.01, s.maxZ - s.minZ), 0, 1);
          const frac = s.dir === -1 ? 1 - t : t;
          y = THREE.MathUtils.lerp(s.yStart, s.yEnd, frac);
        } else if (s.axis === 'x') {
          const t = THREE.MathUtils.clamp((x - s.minX) / Math.max(0.01, s.maxX - s.minX), 0, 1);
          const frac = s.dir === -1 ? 1 - t : t;
          y = THREE.MathUtils.lerp(s.yStart, s.yEnd, frac);
        }
        const diff = Math.abs(y - this.currentFloorY);
        if (diff <= 1.25) {
          if (isRamp) {
            if (diff < bestRampDiff) {
              bestRampDiff = diff;
              bestRampY = y;
            }
          } else if (diff < bestFlatDiff) {
            bestFlatDiff = diff;
            bestFlatY = y;
          }
        }
      }
    }

    // Prefer sloped stair ramps over overlapping flat basement/upper slabs so climbing never sticks
    if (bestRampY !== null) return bestRampY;
    if (bestFlatY !== null) return bestFlatY;
    // Fall back to ground floor (y=0) only when near ground level
    if (this.currentFloorY >= -0.5 && this.currentFloorY <= 1.25) return 0;
    return this.currentFloorY;
  }

  update(dt: number): { speed: number; sprinting: boolean; noiseLevel: number } {
    const clampedDt = Math.min(dt, 0.05);
    this.applyRotation();

    // Battery drain when flashlight is ON (can reach 0; collect replacement batteries to recharge)
    if (this.flashlightOn && this.beamBattery > 0) {
      this.beamBattery = Math.max(0, this.beamBattery - clampedDt * 0.52);
    }

    // Check nearby hiding spots
    let nearestSpot: HidingSpot | null = null;
    let bestSpotDist = 2.1;
    for (const s of this.hidingSpots) {
      const d = Math.hypot(s.x - this.camera.position.x, s.z - this.camera.position.z);
      if (d < bestSpotDist && Math.abs(s.y - this.currentFloorY) < 1.5) {
        bestSpotDist = d;
        nearestSpot = s;
      }
    }
    if (nearestSpot?.id !== this.nearbyHidingSpot?.id) {
      this.nearbyHidingSpot = nearestSpot;
      this.onHidingChange?.(this.isHiding, nearestSpot);
    }

    if (this.isHiding && this.activeHidingSpot) {
      this.stamina = Math.min(100, this.stamina + clampedDt * 18);
      this.crouchOffset = THREE.MathUtils.lerp(this.crouchOffset, -0.75, Math.min(1, clampedDt * 10));
      this.camera.position.y = THREE.MathUtils.lerp(
        this.camera.position.y,
        this.activeHidingSpot.y + this.baseEyeHeight + this.crouchOffset,
        clampedDt * 10
      );
      this.flashlightRig.update(
        clampedDt,
        0,
        false,
        true,
        this.beamBattery,
        this.flashlightOn,
        this.emergencyLightOn
      );
      return { speed: 0, sprinting: false, noiseLevel: 0 };
    }

    const forward = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);

    const moveDir = new THREE.Vector3();
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveDir.add(forward);
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveDir.sub(forward);
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveDir.add(right);
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveDir.sub(right);
    if (Math.abs(this.mobileMove.forward) > 0.05) moveDir.addScaledVector(forward, this.mobileMove.forward);
    if (Math.abs(this.mobileMove.right) > 0.05) moveDir.addScaledVector(right, this.mobileMove.right);

    const wantsSprint = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && !this.isCrouching;
    const sprinting = wantsSprint && this.stamina > 2;
    if (sprinting && moveDir.lengthSq() > 0) {
      this.stamina = Math.max(0, this.stamina - clampedDt * 22);
    } else {
      this.stamina = Math.min(100, this.stamina + clampedDt * 15);
    }
    const targetSpeed = this.isCrouching ? 1.8 : sprinting ? 5.2 : 3.2;

    if (moveDir.lengthSq() > 0) {
      moveDir.normalize().multiplyScalar(targetSpeed);
      this.velocity.lerp(moveDir, Math.min(1, clampedDt * 12));
    } else {
      this.velocity.lerp(new THREE.Vector3(0, 0, 0), Math.min(1, clampedDt * 10));
    }

    // Axis-separated AABB collision sliding
    const nextX = this.camera.position.x + this.velocity.x * clampedDt;
    if (!this.collidesAt(nextX, this.camera.position.z, this.currentFloorY)) {
      this.camera.position.x = nextX;
    } else {
      this.velocity.x = 0;
    }

    const nextZ = this.camera.position.z + this.velocity.z * clampedDt;
    if (!this.collidesAt(this.camera.position.x, nextZ, this.currentFloorY)) {
      this.camera.position.z = nextZ;
    } else {
      this.velocity.z = 0;
    }

    // Smoothly step up/down stairs and upper balconies
    const targetFloorY = this.sampleFloorY(this.camera.position.x, this.camera.position.z);
    this.currentFloorY = THREE.MathUtils.lerp(this.currentFloorY, targetFloorY, Math.min(1, clampedDt * 14));
    this.crouchOffset = THREE.MathUtils.lerp(this.crouchOffset, this.isCrouching ? -0.62 : 0, Math.min(1, clampedDt * 10));

    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    const targetCamY = this.currentFloorY + this.baseEyeHeight + this.crouchOffset;
    if (speed > 0.25) {
      this.bobTimer += clampedDt * (sprinting ? 13 : 9);
      this.camera.position.y = targetCamY + Math.sin(this.bobTimer) * (sprinting ? 0.042 : 0.024);
    } else {
      this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, targetCamY, clampedDt * 10);
    }

    this.flashlightRig.update(
      clampedDt,
      speed,
      sprinting,
      this.isCrouching,
      this.beamBattery,
      this.flashlightOn,
      this.emergencyLightOn
    );

    // Interaction raycast + proximity fallback
    this.updateRaycast();

    const noiseLevel =
      speed < 0.35 ? 0 : this.isCrouching ? 0.15 : sprinting ? 1.0 : 0.45;

    return { speed, sprinting, noiseLevel };
  }

  private collidesAt(x: number, z: number, floorY: number): boolean {
    const r = this.playerRadius;
    const playerMinY = floorY + 0.1;
    const playerMaxY = floorY + 1.85;
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (!c.active) continue;
      const cMinY = c.minY ?? 0;
      const cMaxY = c.maxY ?? 4.0;
      if (playerMaxY <= cMinY || playerMinY >= cMaxY) continue;
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  private updateRaycast(): void {
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const meshes: THREE.Object3D[] = [];
    for (const item of this.interactables) {
      if (item.object.visible) meshes.push(item.object);
    }
    const hits = this.raycaster.intersectObjects(meshes, true);
    let found: InteractableTarget | null = null;
    if (hits.length > 0) {
      let cur: THREE.Object3D | null = hits[0].object;
      while (cur) {
        const match = this.interactables.find((it) => it.object === cur);
        if (match) {
          found = match;
          break;
        }
        cur = cur.parent;
      }
    }

    // Proximity + facing fallback for doors & items so [E] never feels finicky
    if (!found) {
      const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      let bestDist = 2.4;
      const tmpPos = new THREE.Vector3();
      for (const item of this.interactables) {
        if (!item.object.visible) continue;
        if (item.worldPos) {
          tmpPos.copy(item.worldPos);
        } else {
          item.object.getWorldPosition(tmpPos);
        }
        const toItem = tmpPos.clone().sub(this.camera.position);
        const dist = toItem.length();
        if (dist < bestDist) {
          toItem.normalize();
          if (camDir.dot(toItem) > 0.62) {
            bestDist = dist;
            found = item;
          }
        }
      }
    }

    if (found?.id !== this.currentTarget?.id || found?.label !== this.currentTarget?.label) {
      this.currentTarget = found;
      this.onInteractCallback?.(found);
    }
  }
}
