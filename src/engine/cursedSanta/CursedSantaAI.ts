import * as THREE from 'three';
import type { AABB2D } from '../FirstPersonController';
import {
  buildCursedSantaAnimations,
  type CursedSantaAnimName,
} from './CursedSantaAnimations';
import { CursedSantaAudio } from './CursedSantaAudio';
import { buildCursedSantaRig, type CursedSantaRig } from './CursedSantaRig';
import { downloadCursedSantaGLB, exportCursedSantaGLB } from './exportGLB';

export type CursedSantaState =
  | 'patrol'
  | 'investigate'
  | 'search'
  | 'look_door'
  | 'guard'
  | 'chase'
  | 'attack'
  | 'grab'
  | 'scream'
  | 'head_tilt'
  | 'return'
  | 'victory'
  | 'defeat';

export type SantaNoiseSource = 'footstep' | 'door' | 'drop' | 'generator';

export interface CursedSantaUpdateResult {
  state: CursedSantaState;
  distanceToPlayer: number;
  threatIntensity: number;
  hitPlayer: boolean;
}

export interface CursedSantaOptions {
  patrolPoints: THREE.Vector3[];
  guardPoints?: THREE.Vector3[];
  colliders?: AABB2D[];
  muted?: boolean;
}

export class CursedSantaAI {
  public readonly rig: CursedSantaRig;
  public readonly group: THREE.Group;
  public readonly mixer: THREE.AnimationMixer;
  public readonly clips: Record<CursedSantaAnimName, THREE.AnimationClip>;
  public readonly audio: CursedSantaAudio;
  public state: CursedSantaState = 'patrol';

  private actions: Record<CursedSantaAnimName, THREE.AnimationAction>;
  private activeAnim: CursedSantaAnimName = 'idle';
  private patrolPoints: THREE.Vector3[];
  private guardPoints: THREE.Vector3[];
  private colliders: AABB2D[];
  private waypointIdx = 0;

  private targetPos = new THREE.Vector3();
  private lastKnownPlayerPos = new THREE.Vector3();
  private stateTimer = 0;
  private attackCooldown = 0;
  private screamCooldown = 0;
  private elapsed = 0;
  private stepTimer = 0.5;
  private breathTimer = 1.6;
  private eyeAlert = 0;
  private aggression = 0;
  private smileFactor = 0.15;

  // Scratch vectors to avoid per-frame GC allocation
  private readonly _toTarget = new THREE.Vector3();

  constructor(scene: THREE.Scene, options: CursedSantaOptions) {
    this.rig = buildCursedSantaRig();
    this.group = this.rig.group;
    this.clips = buildCursedSantaAnimations();
    this.mixer = new THREE.AnimationMixer(this.group);
    this.audio = new CursedSantaAudio();
    if (options.muted) this.audio.setMuted(true);

    this.actions = {} as Record<CursedSantaAnimName, THREE.AnimationAction>;
    const clipList = Object.entries(this.clips) as [CursedSantaAnimName, THREE.AnimationClip][];
    for (const [name, clip] of clipList) {
      const action = this.mixer.clipAction(clip);
      if (
        name === 'attack' ||
        name === 'grab' ||
        name === 'scream' ||
        name === 'defeat' ||
        name === 'victory'
      ) {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = name === 'defeat';
      } else {
        action.setLoop(THREE.LoopRepeat, Infinity);
      }
      this.actions[name] = action;
    }

    this.playAnimation('idle', 0);

    this.patrolPoints =
      options.patrolPoints.length > 0
        ? options.patrolPoints.map((p) => p.clone())
        : [new THREE.Vector3(17.5, 0, 0), new THREE.Vector3(0, 0, 17.5), new THREE.Vector3(-17.5, 0, 0), new THREE.Vector3(0, 0, -17.5)];
    this.guardPoints = (options.guardPoints ?? []).map((p) => p.clone());
    this.colliders = options.colliders ?? [];

    this.group.position.copy(this.patrolPoints[0]);
    this.targetPos.copy(this.patrolPoints[Math.min(1, this.patrolPoints.length - 1)]);
    scene.add(this.group);
  }

  private playAnimation(name: CursedSantaAnimName, fade = 0.25): void {
    if (this.activeAnim === name) return;
    const prev = this.actions[this.activeAnim];
    const next = this.actions[name];
    if (!next) return;
    next.reset().setEffectiveWeight(1).fadeIn(fade).play();
    if (prev && prev !== next) {
      prev.fadeOut(fade);
    }
    this.activeAnim = name;
  }

  setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  /** Export the rigged Cursed Santa + all 12 AnimationClips as GLB/GLTF */
  exportGLB(binary = true) {
    return exportCursedSantaGLB(this.group, Object.values(this.clips), binary);
  }

  downloadGLB(filename = 'cursed_santa.glb') {
    return downloadCursedSantaGLB(this.group, Object.values(this.clips), filename);
  }

  resetToPatrol(): void {
    this.state = 'patrol';
    this.attackCooldown = 2.0;
    this.waypointIdx = 0;
    this.group.position.copy(this.patrolPoints[0]);
    this.targetPos.copy(this.patrolPoints[Math.min(1, this.patrolPoints.length - 1)]);
    this.playAnimation('walk', 0.25);
  }

  triggerDefeat(): void {
    this.state = 'defeat';
    this.stateTimer = 4.0;
    this.playAnimation('defeat', 0.2);
  }

  triggerVictory(): void {
    this.state = 'victory';
    this.stateTimer = 3.5;
    this.playAnimation('victory', 0.2);
  }

  /** Hearing detection: footsteps, doors, dropped objects, generator hum */
  hearNoise(
    x: number,
    z: number,
    radius: number,
    floorY: number,
    source: SantaNoiseSource = 'footstep'
  ): void {
    if (
      this.state === 'chase' ||
      this.state === 'attack' ||
      this.state === 'grab' ||
      this.state === 'defeat' ||
      this.state === 'victory'
    ) {
      return;
    }
    if (Math.abs(floorY - this.group.position.y) > 2.6) return;
    const dist = Math.hypot(x - this.group.position.x, z - this.group.position.z);
    if (dist <= radius) {
      this.targetPos.set(x, this.group.position.y, z);
      this.state = source === 'door' ? 'look_door' : 'investigate';
      this.stateTimer = source === 'generator' ? 7.5 : 5.2;
      this.eyeAlert = Math.max(this.eyeAlert, 0.55);
    }
  }

  private hasLineOfSight(playerPos: THREE.Vector3): boolean {
    const sx = this.group.position.x;
    const sz = this.group.position.z;
    const dx = playerPos.x - sx;
    const dz = playerPos.z - sz;
    const len = Math.hypot(dx, dz);
    if (len < 0.25) return true;
    const steps = Math.min(26, Math.ceil(len / 0.65));
    const eyeY = this.group.position.y + 1.85;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = sx + dx * t;
      const pz = sz + dz * t;
      for (const c of this.colliders) {
        if (!c.active) continue;
        const minY = c.minY ?? 0;
        const maxY = c.maxY ?? 4.0;
        if (eyeY < minY || eyeY > maxY) continue;
        if (px >= c.minX && px <= c.maxX && pz >= c.minZ && pz <= c.maxZ) {
          return false;
        }
      }
    }
    return true;
  }

  private isBlocked(x: number, z: number): boolean {
    const r = 0.36;
    const y = this.group.position.y + 0.6;
    for (const c of this.colliders) {
      if (!c.active) continue;
      const minY = c.minY ?? 0;
      const maxY = c.maxY ?? 4.0;
      if (y < minY || y > maxY) continue;
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  private advanceWaypoint(): void {
    // Occasionally linger to guard an important Christmas object if configured
    if (this.guardPoints.length > 0 && Math.random() < 0.28) {
      const g = this.guardPoints[Math.floor(Math.random() * this.guardPoints.length)];
      this.targetPos.copy(g);
      this.state = 'guard';
      this.stateTimer = 4.5 + Math.random() * 3.0;
      return;
    }
    this.waypointIdx = (this.waypointIdx + 1) % this.patrolPoints.length;
    this.targetPos.copy(this.patrolPoints[this.waypointIdx]);
  }

  update(
    dt: number,
    playerPos: THREE.Vector3,
    isHiding: boolean,
    isCrouching: boolean,
    flashlightOn: boolean,
    noiseLevel: number
  ): CursedSantaUpdateResult {
    const clampedDt = Math.min(dt, 0.05);
    this.elapsed += clampedDt;
    if (this.attackCooldown > 0) this.attackCooldown -= clampedDt;
    if (this.screamCooldown > 0) this.screamCooldown -= clampedDt;

    const distToPlayer = this.group.position.distanceTo(playerPos);
    const playerFloorY = playerPos.y - 1.68;
    const sameFloor = Math.abs(playerFloorY - this.group.position.y) < 1.8;

    // 1. Sound detection
    if (noiseLevel > 0.24 && !isHiding && sameFloor) {
      const hearRange = noiseLevel * 15.0;
      if (distToPlayer < hearRange) {
        this.hearNoise(playerPos.x, playerPos.z, hearRange, playerFloorY, 'footstep');
      }
    }

    // 2. Vision detection
    const sightRange = flashlightOn ? 18.0 : isCrouching ? 6.0 : 10.5;
    const canSee =
      !isHiding && sameFloor && distToPlayer < sightRange && this.hasLineOfSight(playerPos);

    if (canSee && this.state !== 'defeat' && this.state !== 'victory') {
      this.lastKnownPlayerPos.set(playerPos.x, this.group.position.y, playerPos.z);

      if (
        this.state === 'patrol' ||
        this.state === 'return' ||
        this.state === 'guard' ||
        this.state === 'search'
      ) {
        // Medium distance creepy head-tilt stare or terrifying scream before rushing!
        if (distToPlayer > 7.5 && Math.random() < 0.45) {
          this.state = 'head_tilt';
          this.stateTimer = 1.6;
        } else if (this.screamCooldown <= 0) {
          this.state = 'scream';
          this.stateTimer = 1.15;
          this.screamCooldown = 14.0;
          this.audio.playScream(distToPlayer);
        } else {
          this.state = 'chase';
          this.stateTimer = 5.5;
        }
      } else if (this.state === 'investigate' || this.state === 'look_door') {
        this.state = 'chase';
        this.stateTimer = 5.5;
      } else if (this.state === 'chase') {
        this.targetPos.copy(this.lastKnownPlayerPos);
        this.stateTimer = 5.0;
      }
    }

    // 3. State execution & movement speed
    let moveSpeed = 0;
    let hitPlayer = false;

    switch (this.state) {
      case 'patrol': {
        moveSpeed = 1.65;
        this.playAnimation('walk', 0.35);
        break;
      }
      case 'return': {
        moveSpeed = 1.85;
        this.playAnimation('walk', 0.35);
        break;
      }
      case 'investigate': {
        moveSpeed = 2.35;
        this.playAnimation('walk', 0.28);
        break;
      }
      case 'look_door': {
        moveSpeed = 0;
        this.playAnimation('look_door', 0.3);
        this.stateTimer -= clampedDt;
        if (this.stateTimer <= 0) {
          this.state = 'search';
          this.stateTimer = 3.2;
        }
        break;
      }
      case 'guard': {
        moveSpeed = 0;
        this.playAnimation('breathing', 0.35);
        this.stateTimer -= clampedDt;
        if (this.stateTimer <= 0) {
          this.state = 'patrol';
          this.advanceWaypoint();
        }
        break;
      }
      case 'head_tilt': {
        moveSpeed = 0;
        this.playAnimation('head_tilt', 0.22);
        this.stateTimer -= clampedDt;
        if (this.stateTimer <= 0) {
          if (canSee) {
            this.state = 'chase';
            this.stateTimer = 5.5;
            if (this.screamCooldown <= 0) {
              this.screamCooldown = 12.0;
              this.audio.playScream(distToPlayer);
            }
          } else {
            this.state = 'investigate';
            this.targetPos.copy(this.lastKnownPlayerPos);
            this.stateTimer = 4.0;
          }
        }
        break;
      }
      case 'scream': {
        moveSpeed = 0;
        this.playAnimation('scream', 0.16);
        this.stateTimer -= clampedDt;
        if (this.stateTimer <= 0) {
          this.state = 'chase';
          this.targetPos.copy(this.lastKnownPlayerPos);
          this.stateTimer = 6.0;
        }
        break;
      }
      case 'search': {
        moveSpeed = 1.05;
        this.playAnimation('search', 0.3);
        this.stateTimer -= clampedDt;
        if (this.stateTimer <= 0) {
          this.state = 'return';
          this.targetPos.copy(this.patrolPoints[this.waypointIdx]);
        }
        break;
      }
      case 'chase': {
        moveSpeed = 3.85;
        this.playAnimation('chase', 0.18);
        this.stateTimer -= clampedDt;
        if (sameFloor && distToPlayer < 1.95 && canSee && this.attackCooldown <= 0) {
          this.state = Math.random() < 0.35 ? 'grab' : 'attack';
          this.stateTimer = this.state === 'grab' ? 1.1 : 0.92;
          this.attackCooldown = 2.1;
          this.audio.playAxeSwing(distToPlayer);
        } else if (!canSee && this.stateTimer <= 0) {
          this.state = 'search';
          this.stateTimer = 4.2;
        }
        break;
      }
      case 'attack':
      case 'grab': {
        moveSpeed = 0.65;
        this.playAnimation(this.state, 0.12);
        this.stateTimer -= clampedDt;
        if (this.stateTimer < 0.45 && this.stateTimer > 0.25 && distToPlayer < 1.65 && sameFloor && !isHiding) {
          hitPlayer = true;
        }
        if (this.stateTimer <= 0) {
          this.state = canSee ? 'chase' : 'search';
          this.stateTimer = 3.5;
        }
        break;
      }
      case 'victory': {
        moveSpeed = 0;
        this.playAnimation('victory', 0.2);
        this.stateTimer -= clampedDt;
        if (this.stateTimer <= 0) this.resetToPatrol();
        break;
      }
      case 'defeat': {
        moveSpeed = 0;
        this.playAnimation('defeat', 0.2);
        break;
      }
    }

    // 4. Movement & X/Z collider sliding
    this._toTarget.set(
      this.targetPos.x - this.group.position.x,
      0,
      this.targetPos.z - this.group.position.z
    );
    const distToTarget = this._toTarget.length();

    if (moveSpeed > 0.05 && distToTarget > 0.55) {
      this._toTarget.divideScalar(distToTarget);
      const step = moveSpeed * clampedDt;
      const nx = this.group.position.x + this._toTarget.x * step;
      const nz = this.group.position.z + this._toTarget.z * step;

      if (!this.isBlocked(nx, nz)) {
        this.group.position.x = nx;
        this.group.position.z = nz;
      } else if (!this.isBlocked(nx, this.group.position.z)) {
        this.group.position.x = nx;
      } else if (!this.isBlocked(this.group.position.x, nz)) {
        this.group.position.z = nz;
      } else if (this.state === 'patrol' || this.state === 'return') {
        this.advanceWaypoint();
      }

      const desiredYaw = Math.atan2(this._toTarget.x, this._toTarget.z);
      let diff = desiredYaw - this.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.group.rotation.y += diff * Math.min(1, clampedDt * (this.state === 'chase' ? 8 : 4.2));
    } else if (distToTarget <= 0.55) {
      if (this.state === 'patrol' || this.state === 'return') {
        this.state = 'patrol';
        this.advanceWaypoint();
      } else if (this.state === 'investigate') {
        this.state = 'search';
        this.stateTimer = 3.8;
      }
    }

    // Face player during creepy stare / scream / attack
    if (
      this.state === 'head_tilt' ||
      this.state === 'scream' ||
      this.state === 'attack' ||
      this.state === 'grab'
    ) {
      const targetYaw = Math.atan2(
        playerPos.x - this.group.position.x,
        playerPos.z - this.group.position.z
      );
      let diff = targetYaw - this.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.group.rotation.y += diff * Math.min(1, clampedDt * 6.5);
    }

    // 5. Supernatural horror polish: eye alert glow, aggression aura, widening smile
    const isAlert =
      this.state === 'chase' ||
      this.state === 'attack' ||
      this.state === 'grab' ||
      this.state === 'scream' ||
      this.state === 'head_tilt';
    const isAggressive =
      this.state === 'chase' ||
      this.state === 'attack' ||
      this.state === 'grab' ||
      this.state === 'scream';

    this.eyeAlert = THREE.MathUtils.lerp(
      this.eyeAlert,
      isAlert ? 1.0 : this.state === 'investigate' || this.state === 'look_door' ? 0.45 : 0.0,
      Math.min(1, clampedDt * 3.5)
    );
    this.aggression = THREE.MathUtils.lerp(
      this.aggression,
      isAggressive ? 1.0 : 0.0,
      Math.min(1, clampedDt * 4.0)
    );
    this.smileFactor = THREE.MathUtils.lerp(
      this.smileFactor,
      isAlert ? 1.0 : distToPlayer < 12 ? 0.6 : 0.15,
      Math.min(1, clampedDt * 0.9)
    );

    this.rig.setEyeAlert(this.eyeAlert);
    this.rig.setAggression(this.aggression, this.elapsed);
    this.rig.setSmileFactor(this.smileFactor);

    // 6. Heavy footsteps, corrupted belt bells & raspy breathing audio
    if (moveSpeed > 0.8 && distToPlayer < 28) {
      this.stepTimer -= clampedDt * (moveSpeed / 1.65);
      if (this.stepTimer <= 0) {
        this.stepTimer = 0.78;
        this.audio.playHeavyFootstep(distToPlayer);
        this.audio.playCorruptedBell(distToPlayer);
      }
    }
    if (distToPlayer < 15 && this.state !== 'defeat') {
      this.breathTimer -= clampedDt;
      if (this.breathTimer <= 0) {
        this.breathTimer = isAggressive ? 1.35 : 2.6;
        this.audio.playHeavyBreath(distToPlayer);
      }
    }

    // 7. Update AnimationMixer + secondary procedural motion (beard, coat, bells, twitching fingers)
    this.mixer.update(clampedDt);
    const twitch = isAlert ? 1.0 : distToPlayer < 16 ? 0.55 : 0.25;
    this.rig.updateSecondaryMotion(clampedDt, this.elapsed, moveSpeed, twitch);

    const threatIntensity =
      distToPlayer < 18 ? THREE.MathUtils.clamp(1 - distToPlayer / 18, 0, 1) * (isAggressive ? 1.0 : 0.65) : 0;

    return {
      state: this.state,
      distanceToPlayer: distToPlayer,
      threatIntensity,
      hitPlayer,
    };
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.audio.dispose();
    this.rig.dispose();
  }
}
