import * as THREE from 'three';
import type { RoomDef } from '../types/map';
import { createArticulatedHand, getCharacterMaterials } from './CharacterFactory';
import type { AABB2D } from './FirstPersonController';
import type { SpatialAudio } from './SpatialAudio';

export type NunState = 'patrol' | 'investigate' | 'chase' | 'search';

export interface NunUpdateResult {
  state: NunState;
  distanceToPlayer: number;
  heartbeatIntensity: number;
  caught: boolean;
}

export class EvilNunAI {
  public group: THREE.Group;
  public state: NunState = 'patrol';
  private waypoints: THREE.Vector3[] = [];
  private waypointIdx = 0;
  private targetPos = new THREE.Vector3();
  private lastKnownPlayerPos = new THREE.Vector3();
  private stateTimer = 0;
  private walkAnim = 0;
  private heartbeatTimer = 0;
  private headGroup: THREE.Group;
  private rightArm: THREE.Group;
  private leftArm: THREE.Group;
  private leftEyelid: THREE.Mesh;
  private rightEyelid: THREE.Mesh;
  private blinkTimer = 3.2;
  private eyeLight: THREE.PointLight;
  private colliders: AABB2D[] = [];
  private catchCooldown = 0;

  constructor(scene: THREE.Scene, rooms: RoomDef[], colliders: AABB2D[]) {
    this.colliders = colliders;
    this.group = new THREE.Group();

    const mats = getCharacterMaterials();
    const habitMat = mats.habitWool;
    const wimpleMat = mats.wimpleLinen;
    const skinMat = mats.skinPale;
    const eyeMat = mats.eyeIrisDark;
    const silverMat = mats.silver;

    // Habit skirt / lower robe (layered folds)
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, 1.16, 16), habitMat);
    skirt.position.y = 0.58;
    skirt.castShadow = true;
    this.group.add(skirt);

    const apronFold = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.36, 1.08, 12, 1, false, -0.7, 1.4), habitMat);
    apronFold.position.set(0, 0.56, 0.03);
    this.group.add(apronFold);

    // Torso (slightly hunched horror posture)
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.25, 0.56, 12), habitMat);
    torso.position.set(0, 1.38, 0.02);
    torso.rotation.x = 0.08;
    torso.castShadow = true;
    this.group.add(torso);

    // White collar / bib
    const bib = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.22, 12), wimpleMat);
    bib.position.set(0, 1.54, 0.02);
    this.group.add(bib);

    // Silver crucifix pendant & rosary beads
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.02), silverMat);
    crossV.position.set(0, 1.42, 0.25);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.03, 0.02), silverMat);
    crossH.position.set(0, 1.45, 0.25);
    this.group.add(crossV, crossH);

    // Head + Veil + Facial Anatomy
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.76, 0.04);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 18), skinMat);
    head.scale.set(0.92, 1.12, 1.0);
    head.castShadow = true;
    this.headGroup.add(head);

    // Brow ridge, nose bridge, lips & gaunt jaw silhouette
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.028, 0.06), skinMat);
    brow.position.set(0, 0.055, 0.115);
    this.headGroup.add(brow);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.065, 6), skinMat);
    nose.position.set(0, 0.005, 0.145);
    nose.rotation.x = 0.35;
    this.headGroup.add(nose);

    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.065, 0.09), skinMat);
    jaw.position.set(0, -0.09, 0.065);
    this.headGroup.add(jaw);

    const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.016, 0.02), mats.teeth);
    teeth.position.set(0, -0.058, 0.118);
    this.headGroup.add(teeth);

    const veil = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.26, 0.46, 14), habitMat);
    veil.position.set(0, -0.03, -0.04);
    this.headGroup.add(veil);

    const wimpleBand = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.024, 8, 16), wimpleMat);
    wimpleBand.position.set(0, 0.035, 0.035);
    this.headGroup.add(wimpleBand);

    // Sunken eye sockets, sclera, irises & blinking eyelids
    const socketMat = new THREE.MeshStandardMaterial({ color: '#1b1618', roughness: 0.9 });
    const leftSocket = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), socketMat);
    leftSocket.position.set(-0.048, 0.02, 0.118);
    const rightSocket = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), socketMat);
    rightSocket.position.set(0.048, 0.02, 0.118);
    this.headGroup.add(leftSocket, rightSocket);

    const leftSclera = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 10), mats.eyeSclera);
    leftSclera.position.set(-0.048, 0.02, 0.132);
    const rightSclera = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 10), mats.eyeSclera);
    rightSclera.position.set(0.048, 0.02, 0.132);
    this.headGroup.add(leftSclera, rightSclera);

    const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), eyeMat);
    leftEye.position.set(-0.048, 0.02, 0.142);
    const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), eyeMat);
    rightEye.position.set(0.048, 0.02, 0.142);
    this.headGroup.add(leftEye, rightEye);

    this.leftEyelid = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.012, 0.022), skinMat);
    this.leftEyelid.position.set(-0.048, 0.034, 0.136);
    this.rightEyelid = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.012, 0.022), skinMat);
    this.rightEyelid.position.set(0.048, 0.034, 0.136);
    this.headGroup.add(this.leftEyelid, this.rightEyelid);

    // Faint eerie red eye glow
    this.eyeLight = new THREE.PointLight('#dc2626', 0.45, 3.2, 2);
    this.eyeLight.position.set(0, 0.02, 0.25);
    this.headGroup.add(this.eyeLight);

    this.group.add(this.headGroup);

    // Arms + Articulated Hands
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.25, 1.52, 0);
    const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.52, 10), habitMat);
    lSleeve.position.y = -0.24;
    const lHand = createArticulatedHand(skinMat, -1);
    lHand.group.position.y = -0.52;
    this.leftArm.add(lSleeve, lHand.group);
    this.group.add(this.leftArm);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.25, 1.52, 0);
    const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.52, 10), habitMat);
    rSleeve.position.y = -0.24;
    const rHand = createArticulatedHand(skinMat, 1);
    rHand.group.position.y = -0.52;
    this.rightArm.add(rSleeve, rHand.group);

    // Heavy wooden/iron ruler in right hand
    const ruler = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.55, 0.015),
      new THREE.MeshStandardMaterial({ color: '#4c2e1c', roughness: 0.7 })
    );
    ruler.position.set(0, -0.52, 0.16);
    ruler.rotation.x = Math.PI / 3;
    this.rightArm.add(ruler);
    this.group.add(this.rightArm);

    // Build patrol waypoints from main rooms — never spawn inside the starting chapel, confession closet, basement stairs, or locked attic corridor/secret room!
    const excludedIds = new Set(['basement_stair_room', 'basement_vestibule', 'church_confession', 'attic_corridor', 'attic_secret_room']);
    const spawnRoomId = rooms[0]?.id;
    let patrolRooms = rooms.filter((r) => r.id !== spawnRoomId && !excludedIds.has(r.id));
    if (patrolRooms.length === 0) patrolRooms = rooms.length > 2 ? rooms.slice(1) : rooms;
    // Start patrol in Grand Hall (or a distant room) rather than right beside the basement door
    const startIdx = patrolRooms.findIndex((r) => r.id === 'grand_hall');
    if (startIdx > 0) {
      patrolRooms = [...patrolRooms.slice(startIdx), ...patrolRooms.slice(0, startIdx)];
    }
    this.waypoints = patrolRooms.map((r) => new THREE.Vector3(r.x, r.floorY ?? 0, r.z));
    if (this.waypoints.length === 0) {
      this.waypoints.push(new THREE.Vector3(0, 0, -6));
    }

    const startWp = this.waypoints[0];
    this.group.position.copy(startWp);
    this.targetPos.copy(this.waypoints[Math.min(1, this.waypoints.length - 1)]);
    scene.add(this.group);
  }

  resetToPatrol(): void {
    this.state = 'patrol';
    this.catchCooldown = 3.5;
    this.waypointIdx = 0;
    const startWp = this.waypoints[0];
    this.group.position.copy(startWp);
    this.targetPos.copy(this.waypoints[Math.min(1, this.waypoints.length - 1)]);
  }

  hearNoise(x: number, z: number, radius: number, playerY: number): void {
    if (this.state === 'chase') return;
    const dist = Math.hypot(x - this.group.position.x, z - this.group.position.z);
    if (dist <= radius && Math.abs(playerY - this.group.position.y) < 3.0) {
      this.state = 'investigate';
      this.targetPos.set(x, this.group.position.y, z);
      this.stateTimer = 5.0;
    }
  }

  private hasLineOfSight(playerPos: THREE.Vector3): boolean {
    const start = new THREE.Vector2(this.group.position.x, this.group.position.z);
    const end = new THREE.Vector2(playerPos.x, playerPos.z);
    const dir = end.clone().sub(start);
    const len = dir.length();
    if (len < 0.2) return true;
    const steps = Math.min(28, Math.ceil(len / 0.55));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = start.x + dir.x * t;
      const pz = start.y + dir.y * t;
      for (const c of this.colliders) {
        if (!c.active) continue;
        const cMinY = c.minY ?? 0;
        const cMaxY = c.maxY ?? 4.0;
        if (this.group.position.y + 1.4 < cMinY || this.group.position.y + 1.4 > cMaxY) continue;
        if (px >= c.minX && px <= c.maxX && pz >= c.minZ && pz <= c.maxZ) {
          return false;
        }
      }
    }
    return true;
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
    if (this.catchCooldown > 0) this.catchCooldown -= clampedDt;

    const distToPlayer = this.group.position.distanceTo(playerPos);
    const playerFloorY = playerPos.y - 1.68;
    const sameFloor = Math.abs(playerFloorY - this.group.position.y) < 1.35;

    // 1. Sound detection from player movement
    if (noiseLevel > 0.2 && !isHiding) {
      const hearingRange = noiseLevel * 13.0;
      if (distToPlayer < hearingRange && sameFloor) {
        this.hearNoise(playerPos.x, playerPos.z, hearingRange, playerPos.y - 1.68);
      }
    }

    // 2. Vision detection
    const sightRange = flashlightOn ? 14.5 : isCrouching ? 4.8 : 8.0;
    const canSee =
      !isHiding &&
      sameFloor &&
      distToPlayer < sightRange &&
      this.hasLineOfSight(playerPos);

    if (canSee) {
      if (this.state !== 'chase') {
        audio.playNunAlert();
      }
      this.state = 'chase';
      this.lastKnownPlayerPos.set(playerPos.x, this.group.position.y, playerPos.z);
      this.targetPos.copy(this.lastKnownPlayerPos);
      this.stateTimer = 4.5;
    } else if (this.state === 'chase') {
      this.stateTimer -= clampedDt;
      if (this.stateTimer <= 0) {
        this.state = 'search';
        this.stateTimer = 5.0;
      }
    }

    // 3. Movement by state
    let moveSpeed = 2.0;
    if (this.state === 'chase') moveSpeed = 4.15;
    else if (this.state === 'investigate') moveSpeed = 2.65;
    else if (this.state === 'search') moveSpeed = 1.4;

    const toTarget = new THREE.Vector3(
      this.targetPos.x - this.group.position.x,
      0,
      this.targetPos.z - this.group.position.z
    );
    const distToTarget = toTarget.length();

    if (distToTarget > 0.45) {
      toTarget.normalize();
      const stepX = this.group.position.x + toTarget.x * moveSpeed * clampedDt;
      const stepZ = this.group.position.z + toTarget.z * moveSpeed * clampedDt;

      // Simple collider avoidance
      let blocked = false;
      for (const c of this.colliders) {
        if (!c.active) continue;
        const cMinY = c.minY ?? 0;
        const cMaxY = c.maxY ?? 4.0;
        if (this.group.position.y + 0.5 < cMinY || this.group.position.y + 0.5 > cMaxY) continue;
        if (stepX + 0.3 > c.minX && stepX - 0.3 < c.maxX && stepZ + 0.3 > c.minZ && stepZ - 0.3 < c.maxZ) {
          blocked = true;
          break;
        }
      }

      if (!blocked) {
        this.group.position.x = stepX;
        this.group.position.z = stepZ;
      } else if (this.state === 'patrol' || this.state === 'investigate') {
        // Pick next patrol waypoint if blocked
        this.waypointIdx = (this.waypointIdx + 1) % this.waypoints.length;
        this.targetPos.copy(this.waypoints[this.waypointIdx]);
      }

      const desiredYaw = Math.atan2(toTarget.x, toTarget.z);
      this.group.rotation.y = THREE.MathUtils.lerp(this.group.rotation.y, desiredYaw, clampedDt * 8);

      // Walk animation
      this.walkAnim += clampedDt * (moveSpeed * 3.2);
      this.leftArm.rotation.x = Math.sin(this.walkAnim) * 0.45;
      this.rightArm.rotation.x = -Math.sin(this.walkAnim) * 0.45;
      this.group.position.y = THREE.MathUtils.lerp(
        this.group.position.y,
        this.targetPos.y + Math.abs(Math.sin(this.walkAnim)) * 0.03,
        clampedDt * 10
      );
    } else {
      // Arrived at target
      if (this.state === 'patrol') {
        this.waypointIdx = (this.waypointIdx + 1) % this.waypoints.length;
        this.targetPos.copy(this.waypoints[this.waypointIdx]);
      } else if (this.state === 'investigate' || this.state === 'search') {
        this.stateTimer -= clampedDt;
        this.headGroup.rotation.y = Math.sin(performance.now() * 0.003) * 0.55;
        if (this.stateTimer <= 0) {
          this.headGroup.rotation.y = 0;
          this.state = 'patrol';
          this.targetPos.copy(this.waypoints[this.waypointIdx]);
        }
      }
    }

    // 4. Head tracking toward player during chase/investigate + Eye glow & Heartbeat proximity
    if (this.state === 'chase' || this.state === 'investigate') {
      const toPlayerYaw = Math.atan2(
        playerPos.x - this.group.position.x,
        playerPos.z - this.group.position.z
      );
      let relYaw = toPlayerYaw - this.group.rotation.y;
      while (relYaw > Math.PI) relYaw -= Math.PI * 2;
      while (relYaw < -Math.PI) relYaw += Math.PI * 2;
      const clampedHeadYaw = THREE.MathUtils.clamp(relYaw, -0.85, 0.85);
      this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, clampedHeadYaw, clampedDt * 7);
    } else if (this.state === 'patrol') {
      this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, 0, clampedDt * 5);
    }

    // Natural blinking animation
    this.blinkTimer -= clampedDt;
    if (this.blinkTimer <= 0) {
      this.blinkTimer = 2.6 + Math.random() * 3.5;
    }
    const isBlinking = this.blinkTimer < 0.14;
    const lidY = isBlinking ? 0.02 : 0.034;
    this.leftEyelid.position.y = THREE.MathUtils.lerp(this.leftEyelid.position.y, lidY, clampedDt * 24);
    this.rightEyelid.position.y = THREE.MathUtils.lerp(this.rightEyelid.position.y, lidY, clampedDt * 24);

    this.eyeLight.intensity = this.state === 'chase' ? 1.4 : 0.45;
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
}
