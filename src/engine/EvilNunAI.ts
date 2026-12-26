import * as THREE from 'three';
import type { RoomDef } from '../types/map';
import {
  buildEvilNunAnimations,
  buildEvilNunRig,
  downloadEvilNunGLB,
  exportEvilNunGLB,
  type EvilNunAnimName,
  type EvilNunRig,
} from './evilNun';
import type { AABB2D } from './FirstPersonController';
import type { SpatialAudio } from './SpatialAudio';

export type NunState =
  | 'patrol'
  | 'investigate'
  | 'search'
  | 'stare'
  | 'open_door'
  | 'scream'
  | 'chase'
  | 'attack'
  | 'return';

export type NunNoiseSource = 'footstep' | 'door' | 'drop' | 'generator';

export interface NunUpdateResult {
  state: NunState;
  distanceToPlayer: number;
  heartbeatIntensity: number;
  caught: boolean;
}

export class EvilNunAI {
  public readonly rig: EvilNunRig;
  public readonly group: THREE.Group;
  public readonly mixer: THREE.AnimationMixer;
  public readonly clips: Record<EvilNunAnimName, THREE.AnimationClip>;
  public state: NunState = 'patrol';

  private actions: Record<EvilNunAnimName, THREE.AnimationAction>;
  private activeAnim: EvilNunAnimName = 'idle';
  private waypoints: THREE.Vector3[] = [];
  private waypointIdx = 0;
  private targetPos = new THREE.Vector3();
  private lastKnownPlayerPos = new THREE.Vector3();
  private stateTimer = 0;
  private heartbeatTimer = 0;
  private blinkTimer = 9.5; // Very rare unblinking stare
  private snapHeadTimer = 6.0;
  private screamCooldown = 0;
  private elapsed = 0;
  private aggression = 0;
  private colliders: AABB2D[] = [];
  private catchCooldown = 0;
  private speedScale = 1.0;
  private hearScale = 1.0;
  private sightScale = 1.0;

  setDifficultyScale(speed: number, hearing: number, sight: number): void {
    this.speedScale = speed;
    this.hearScale = hearing;
    this.sightScale = sight;
  }

  // Scratch vectors to avoid per-frame allocations
  private readonly _toTarget = new THREE.Vector3();

  constructor(scene: THREE.Scene, rooms: RoomDef[], colliders: AABB2D[]) {
    this.colliders = colliders;
    this.rig = buildEvilNunRig();
    this.group = this.rig.group;
    this.clips = buildEvilNunAnimations();
    this.mixer = new THREE.AnimationMixer(this.group);

    this.actions = {} as Record<EvilNunAnimName, THREE.AnimationAction>;
    const clipList = Object.entries(this.clips) as [EvilNunAnimName, THREE.AnimationClip][];
    for (const [name, clip] of clipList) {
      const action = this.mixer.clipAction(clip);
      if (name === 'attack' || name === 'scream' || name === 'disappear') {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = name === 'disappear';
      } else {
        action.setLoop(THREE.LoopRepeat, Infinity);
      }
      this.actions[name] = action;
    }

    this.playAnimation('walk', 0);

    // Build patrol waypoints — exclude starting chapel, confession closet, basement stairs & attic secret room
    const excludedIds = new Set([
      'basement_stair_room',
      'basement_vestibule',
      'church_confession',
      'attic_corridor',
      'attic_secret_room',
    ]);
    const spawnRoomId = rooms[0]?.id;
    let patrolRooms = rooms.filter((r) => r.id !== spawnRoomId && !excludedIds.has(r.id));
    if (patrolRooms.length === 0) patrolRooms = rooms.length > 2 ? rooms.slice(1) : rooms;
    const startIdx = patrolRooms.findIndex((r) => r.id === 'grand_hall');
    if (startIdx > 0) {
      patrolRooms = [...patrolRooms.slice(startIdx), ...patrolRooms.slice(0, startIdx)];
    }
    this.waypoints = patrolRooms.map((r) => new THREE.Vector3(r.x, r.floorY ?? 0, r.z));
    if (this.waypoints.length === 0) {
      this.waypoints.push(new THREE.Vector3(0, 0, -6));
    }

    this.group.position.copy(this.waypoints[0]);
    this.targetPos.copy(this.waypoints[Math.min(1, this.waypoints.length - 1)]);
    scene.add(this.group);
  }

  private playAnimation(name: EvilNunAnimName, fade = 0.25): void {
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

  /** Export The Evil Nun rig + all 10 AnimationClips as GLB/GLTF */
  exportGLB(binary = true) {
    return exportEvilNunGLB(this.group, Object.values(this.clips), binary);
  }

  downloadGLB(filename = 'evil_nun.glb') {
    return downloadEvilNunGLB(this.group, Object.values(this.clips), filename);
  }

  resetToPatrol(): void {
    this.state = 'patrol';
    this.catchCooldown = 3.5;
    this.waypointIdx = 0;
    this.group.position.copy(this.waypoints[0]);
    this.targetPos.copy(this.waypoints[Math.min(1, this.waypoints.length - 1)]);
    this.playAnimation('walk', 0.25);
  }

  hearNoise(
    x: number,
    z: number,
    radius: number,
    playerY: number,
    source: NunNoiseSource = 'footstep'
  ): void {
    if (this.state === 'chase' || this.state === 'attack' || this.state === 'scream') return;
    const dist = Math.hypot(x - this.group.position.x, z - this.group.position.z);
    if (dist <= radius && Math.abs(playerY - this.group.position.y) < 3.0) {
      this.targetPos.set(x, this.group.position.y, z);
      this.state = source === 'door' ? 'open_door' : 'investigate';
      this.stateTimer = source === 'generator' ? 7.0 : 5.0;
    }
  }

  private hasLineOfSight(playerPos: THREE.Vector3): boolean {
    const sx = this.group.position.x;
    const sz = this.group.position.z;
    const dx = playerPos.x - sx;
    const dz = playerPos.z - sz;
    const len = Math.hypot(dx, dz);
    if (len < 0.2) return true;
    const steps = Math.min(28, Math.ceil(len / 0.55));
    const eyeY = this.group.position.y + 1.72;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = sx + dx * t;
      const pz = sz + dz * t;
      for (const c of this.colliders) {
        if (!c.active) continue;
        const cMinY = c.minY ?? 0;
        const cMaxY = c.maxY ?? 4.0;
        if (eyeY < cMinY || eyeY > cMaxY) continue;
        if (px >= c.minX && px <= c.maxX && pz >= c.minZ && pz <= c.maxZ) {
          return false;
        }
      }
    }
    return true;
  }

  private isBlocked(x: number, z: number): boolean {
    const r = 0.28;
    const y = this.group.position.y + 0.5;
    for (const c of this.colliders) {
      if (!c.active) continue;
      const cMinY = c.minY ?? 0;
      const cMaxY = c.maxY ?? 4.0;
      if (y < cMinY || y > cMaxY) continue;
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  update(
    dt: number,
    playerPos: THREE.Vector3,
    isHiding: boolean,
    isCrouching: boolean,
    flashlightOn: boolean,
    noiseLevel: number,
    audio: SpatialAudio
  ): NunUpdateResult {
    const clampedDt = Math.min(dt, 0.05);
    this.elapsed += clampedDt;
    if (this.catchCooldown > 0) this.catchCooldown -= clampedDt;
    if (this.screamCooldown > 0) this.screamCooldown -= clampedDt;

    const distToPlayer = this.group.position.distanceTo(playerPos);
    const playerFloorY = playerPos.y - 1.68;
    const sameFloor = Math.abs(playerFloorY - this.group.position.y) < 1.35;

    // 1. Sound detection from player footsteps
    if (noiseLevel > 0.2 && !isHiding && sameFloor) {
      const hearingRange = noiseLevel * 13.5 * this.hearScale;
      if (distToPlayer < hearingRange) {
        this.hearNoise(playerPos.x, playerPos.z, hearingRange, playerFloorY, 'footstep');
      }
    }

    // 2. Vision detection
    const sightRange = (flashlightOn ? 14.5 : isCrouching ? 4.8 : 8.2) * this.sightScale;
    const canSee =
      !isHiding && sameFloor && distToPlayer < sightRange && this.hasLineOfSight(playerPos);

    if (canSee) {
      this.lastKnownPlayerPos.set(playerPos.x, this.group.position.y, playerPos.z);

      if (this.state === 'patrol' || this.state === 'return' || this.state === 'search') {
        if (distToPlayer > 7.0 && Math.random() < 0.42) {
          // Chilling motionless unblinking stare at the end of a dark corridor
          this.state = 'stare';
          this.stateTimer = 1.4;
          audio.playNunAlert();
        } else if (this.screamCooldown <= 0) {
          this.state = 'scream';
          this.stateTimer = 1.0;
          this.screamCooldown = 14.0;
          audio.playNunScream?.();
        } else {
          this.state = 'chase';
          this.stateTimer = 4.8;
          audio.playNunAlert();
        }
      } else if (this.state === 'investigate' || this.state === 'open_door') {
        this.state = 'chase';
        this.stateTimer = 4.8;
        audio.playNunAlert();
      } else if (this.state === 'chase') {
        this.targetPos.copy(this.lastKnownPlayerPos);
        this.stateTimer = 4.5;
      }
    }

    // 3. State execution
    let moveSpeed = 0;
    switch (this.state) {
      case 'patrol': {
        moveSpeed = 1.9;
        this.playAnimation('walk', 0.35);
        break;
      }
      case 'return': {
        moveSpeed = 2.0;
        this.playAnimation('walk', 0.35);
        break;
      }
      case 'investigate': {
        moveSpeed = 2.6;
        this.playAnimation('walk', 0.25);
        break;
      }
      case 'open_door': {
        moveSpeed = 0;
        this.playAnimation('open_door', 0.25);
        this.stateTimer -= clampedDt;
        if (this.stateTimer <= 0) {
          this.state = 'search';
          this.stateTimer = 3.5;
        }
        break;
      }
      case 'stare': {
        moveSpeed = 0;
        this.playAnimation('stare', 0.2);
        this.stateTimer -= clampedDt;
        if (this.stateTimer <= 0) {
          this.state = canSee ? 'chase' : 'investigate';
          this.targetPos.copy(this.lastKnownPlayerPos);
          this.stateTimer = 4.8;
        }
        break;
      }
      case 'scream': {
        moveSpeed = 0;
        this.playAnimation('scream', 0.14);
        this.stateTimer -= clampedDt;
        if (this.stateTimer <= 0) {
          this.state = 'chase';
          this.targetPos.copy(this.lastKnownPlayerPos);
          this.stateTimer = 5.0;
        }
        break;
      }
      case 'search': {
        moveSpeed = 1.25;
        this.playAnimation('search', 0.3);
        this.stateTimer -= clampedDt;
        if (this.stateTimer <= 0) {
          this.state = 'return';
          this.targetPos.copy(this.waypoints[this.waypointIdx]);
        }
        break;
      }
      case 'chase': {
        moveSpeed = 4.15;
        this.playAnimation('chase', 0.18);
        this.stateTimer -= clampedDt;
        if (sameFloor && distToPlayer < 1.55 && canSee) {
          this.state = 'attack';
          this.stateTimer = 0.85;
        } else if (!canSee && this.stateTimer <= 0) {
          this.state = 'search';
          this.stateTimer = 4.5;
        }
        break;
      }
      case 'attack': {
        moveSpeed = 0.8;
        this.playAnimation('attack', 0.1);
        this.stateTimer -= clampedDt;
        if (this.stateTimer <= 0) {
          this.state = canSee ? 'chase' : 'search';
          this.stateTimer = 3.2;
        }
        break;
      }
    }

    // 4. Smooth movement with X/Z sliding collision avoidance
    moveSpeed *= this.speedScale;
    this._toTarget.set(
      this.targetPos.x - this.group.position.x,
      0,
      this.targetPos.z - this.group.position.z
    );
    const distToTarget = this._toTarget.length();

    if (moveSpeed > 0.05 && distToTarget > 0.45) {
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
        this.waypointIdx = (this.waypointIdx + 1) % this.waypoints.length;
        this.targetPos.copy(this.waypoints[this.waypointIdx]);
      }

      const desiredYaw = Math.atan2(this._toTarget.x, this._toTarget.z);
      let diff = desiredYaw - this.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.group.rotation.y += diff * Math.min(1, clampedDt * (this.state === 'chase' ? 9 : 6));
      this.group.position.y = THREE.MathUtils.lerp(
        this.group.position.y,
        this.targetPos.y,
        clampedDt * 8
      );
    } else if (distToTarget <= 0.45) {
      if (this.state === 'patrol' || this.state === 'return') {
        this.state = 'patrol';
        this.waypointIdx = (this.waypointIdx + 1) % this.waypoints.length;
        this.targetPos.copy(this.waypoints[this.waypointIdx]);
      } else if (this.state === 'investigate') {
        this.state = 'search';
        this.stateTimer = 4.0;
      }
    }

    // Face player during stare / scream / attack
    if (this.state === 'stare' || this.state === 'scream' || this.state === 'attack') {
      const targetYaw = Math.atan2(
        playerPos.x - this.group.position.x,
        playerPos.z - this.group.position.z
      );
      let diff = targetYaw - this.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.group.rotation.y += diff * Math.min(1, clampedDt * 8);
    }

    // 5. AnimationMixer update + layered horror head snap, unblinking stare & finger twitching
    this.mixer.update(clampedDt);

    const isAggressive =
      this.state === 'chase' || this.state === 'attack' || this.state === 'scream';
    this.aggression = THREE.MathUtils.lerp(
      this.aggression,
      isAggressive ? 1.0 : 0.0,
      Math.min(1, clampedDt * 4.5)
    );
    this.rig.setAggression(this.aggression, this.elapsed);

    // Very rare unblinking eye blink
    this.blinkTimer -= clampedDt;
    if (this.blinkTimer <= 0) {
      this.blinkTimer = 8.5 + Math.random() * 6.0;
    }
    this.rig.setUnblinkingBlink(this.blinkTimer < 0.11 ? 1.0 : 0.0);

    // Occasional sudden unnatural head rotation when stalking or staring
    if (this.state === 'patrol' || this.state === 'stare' || this.state === 'investigate') {
      this.snapHeadTimer -= clampedDt;
      if (this.snapHeadTimer <= 0) {
        this.snapHeadTimer = 4.5 + Math.random() * 5.0;
        this.rig.joints.head.rotation.z = (Math.random() > 0.5 ? 1 : -1) * 0.34;
      }
    }

    const twitch = isAggressive ? 1.0 : distToPlayer < 12 ? 0.65 : 0.25;
    this.rig.updateSecondaryMotion(clampedDt, this.elapsed, moveSpeed, twitch);

    // Heartbeat proximity feedback
    const heartbeatIntensity =
      distToPlayer < 14 ? THREE.MathUtils.clamp(1 - distToPlayer / 14, 0, 1) : 0;
    if (heartbeatIntensity > 0.15) {
      this.heartbeatTimer -= clampedDt;
      if (this.heartbeatTimer <= 0) {
        this.heartbeatTimer = THREE.MathUtils.lerp(1.05, 0.42, heartbeatIntensity);
        audio.playHeartbeat(heartbeatIntensity);
      }
    }

    const caught =
      this.catchCooldown <= 0 &&
      !isHiding &&
      sameFloor &&
      distToPlayer < 1.1 &&
      canSee;

    return {
      state: this.state,
      distanceToPlayer: distToPlayer,
      heartbeatIntensity,
      caught,
    };
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.rig.dispose();
  }
}
