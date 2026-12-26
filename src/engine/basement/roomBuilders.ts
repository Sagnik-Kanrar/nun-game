import * as THREE from 'three';
import gsap from 'gsap';
import type { AABB2D, InteractableTarget } from '../FirstPersonController';
import type { SpatialAudio } from '../SpatialAudio';
import type { PowerCircuitId, PowerLightEntry } from '../BasementBuilder';
import type { BasementMaterials } from './materials';
import type { BasementPuzzleState } from './puzzleState';
import type { BasementTextures } from './textures';

export interface BasementBuildCallbacks {
  onStatusToast: (msg: string) => void;
  onInspect: (title: string, text: string) => void;
  onPickupItem?: (itemId: string, itemName: string, description: string) => void;
  onPickupBattery?: (amount: number) => void;
  onNoiseEvent?: (x: number, z: number, radius: number, floorY?: number) => void;
  onPowerChange?: (snap: {
    gen1On: boolean;
    gen2On: boolean;
    circuits: Record<PowerCircuitId, boolean>;
    powerPercent: number;
  }) => void;
  hasItem?: (itemId: string) => boolean;
}

export interface BasementBuildContext {
  scene: THREE.Scene;
  FY: number;
  tex: BasementTextures;
  mats: BasementMaterials;
  colliders: AABB2D[];
  interactables: InteractableTarget[];
  powerLights: PowerLightEntry[];
  audio: SpatialAudio;
  state: BasementPuzzleState;
  callbacks: BasementBuildCallbacks;
  flywheels: THREE.Object3D[];
  ventFans: THREE.Object3D[];
  gaugeNeedles: Array<{ mesh: THREE.Object3D; targetAngle: number }>;
  swayingChains: THREE.Object3D[];
  candleFlames: THREE.Mesh[];
  candleLights: THREE.PointLight[];
  dripDrops: Array<{ mesh: THREE.Mesh; startY: number; endY: number; speed: number; phase: number }>;
  statusBulbs: Record<string, THREE.MeshStandardMaterial>;
  genLightGroups: Array<{ light: THREE.PointLight; base: number; isMain: boolean }>;
  onUpdateCallbacks: Array<(t: number, dt: number) => void>;
}

// Shared local helpers
function buildCageLantern(
  ctx: BasementBuildContext,
  x: number,
  y: number,
  z: number,
  bulbColor: string,
  emissiveColor: string,
  intensity: number,
  distance: number,
  hangHeight = 0.45
): THREE.PointLight {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, hangHeight, 6), ctx.mats.darkIron);
  rod.position.y = hangHeight / 2 + 0.14;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.1, 8), ctx.mats.darkIron);
  cap.position.y = 0.15;
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 10, 8),
    new THREE.MeshStandardMaterial({
      color: bulbColor,
      emissive: emissiveColor,
      emissiveIntensity: 2.0,
      roughness: 0.25,
    })
  );
  const cage = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.22, 8, 1, true),
    new THREE.MeshStandardMaterial({ color: '#2d2b28', wireframe: true })
  );
  group.add(rod, cap, bulb, cage);
  ctx.scene.add(group);

  const light = new THREE.PointLight(bulbColor, intensity, distance, 1.35);
  light.position.set(x, y - 0.06, z);
  ctx.scene.add(light);
  return light;
}

function addWallSign(
  ctx: BasementBuildContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  text: string,
  sub?: string,
  width = 1.65,
  danger = false
): void {
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, width * 0.25),
    new THREE.MeshStandardMaterial({ map: ctx.tex.makeSign(text, sub, danger), roughness: 0.72 })
  );
  signMesh.position.set(x, y, z);
  signMesh.rotation.y = rotY;
  ctx.scene.add(signMesh);
}

function addCobweb(
  ctx: BasementBuildContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  size = 1.15
): void {
  const web = new THREE.Mesh(new THREE.PlaneGeometry(size, size), ctx.mats.cobweb);
  web.position.set(x, y, z);
  web.rotation.set(0, rotY, 0);
  ctx.scene.add(web);
}

function addWaterDrip(ctx: BasementBuildContext, x: number, startY: number, endY: number, z: number, phase = 0): void {
  const drop = new THREE.Mesh(
    new THREE.SphereGeometry(0.025, 6, 6),
    new THREE.MeshBasicMaterial({ color: '#9cd2e6', transparent: true, opacity: 0.72 })
  );
  drop.position.set(x, startY, z);
  ctx.scene.add(drop);
  ctx.dripDrops.push({ mesh: drop, startY, endY, speed: 2.8 + (phase % 1.4), phase });
}

function addCollider(
  ctx: BasementBuildContext,
  id: string,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  minY = ctx.FY,
  maxY = ctx.FY + 2.2
): AABB2D {
  const c: AABB2D = { id, minX, maxX, minZ, maxZ, minY, maxY, active: true };
  ctx.colliders.push(c);
  return c;
}

// =====================================================================
// ROOM 1 — MAIN BASEMENT ENTRANCE (basement_stair_room + basement_vestibule + church_crypt)
// Wide unobstructed stone staircase descending West (-X): x=-6.6 (y=0) -> x=-12.6 (y=-3.4)
// =====================================================================
export function buildEntranceRoom(ctx: BasementBuildContext): void {
  const { scene, FY, mats, interactables, powerLights, callbacks, state, audio } = ctx;

  const stairCount = 16;
  const xTop = -6.6;
  const xBot = -12.6;
  const stairRun = xTop - xBot;
  const stairCenterZ = 13.0;
  const stairWidth = 3.74;
  const stepDepth = stairRun / stairCount;
  const stepHeight = Math.abs(FY) / stairCount;
  for (let i = 0; i < stairCount; i++) {
    const sy = -stepHeight * (i + 0.5);
    const sx = xTop - stepDepth * (i + 0.5);
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(stepDepth + 0.08, stepHeight + 0.12, stairWidth),
      mats.dampStone
    );
    step.position.set(sx, sy - 0.06, stairCenterZ);
    step.receiveShadow = true;
    step.castShadow = true;
    scene.add(step);
  }
  const stairLen = Math.hypot(stairRun, Math.abs(FY));
  const stairSlope = Math.atan2(Math.abs(FY), stairRun);
  for (const sz of [11.24, 14.76]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(stairLen + 0.25, 0.075, 0.075), mats.rustedIron);
    rail.position.set((xTop + xBot) / 2, FY / 2 + 0.9, sz);
    rail.rotation.z = stairSlope;
    scene.add(rail);
  }

  // Overhead leaking water pipe across stairwell landing
  const leakPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.2, 8), mats.rustedIron);
  leakPipe.rotation.x = Math.PI / 2;
  leakPipe.position.set(-13.8, FY + 3.05, 12.0);
  scene.add(leakPipe);
  addWaterDrip(ctx, -13.8, FY + 2.98, FY + 0.05, 11.4, 0.2);
  addWaterDrip(ctx, -13.8, FY + 2.98, FY + 0.05, 13.6, 1.3);

  // Old broken wooden barrel & searchable crate holding hidden Drainage Valve Key
  const boxGroup = new THREE.Group();
  boxGroup.position.set(-14.0, FY, 14.05);
  const bBody = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.62, 0.68), mats.agedWood);
  bBody.position.y = 0.31;
  const bBand = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.06, 0.71), mats.rustedIron);
  bBand.position.y = 0.45;
  boxGroup.add(bBody, bBand);
  scene.add(boxGroup);
  addCollider(ctx, 'ent_storage_box', -14.42, -13.58, 13.68, 14.42, FY, FY + 0.75);

  const boxTarget: InteractableTarget = {
    id: 'ent_hidden_box',
    kind: 'inspect',
    label: '[E] Search Old Storage Box',
    object: boxGroup,
    worldPos: new THREE.Vector3(-14.0, FY + 0.5, 14.05),
    onInteract: () => {
      if (state.entranceBoxSearched) {
        callbacks.onInspect('EMPTY CRATE', 'Only damp straw and rusted nails remain inside.');
        return;
      }
      state.entranceBoxSearched = true;
      audio.playDrawerOpen();
      callbacks.onPickupItem?.(
        'drainage_valve_key',
        'Drainage Valve Key',
        'A heavy iron wrench-key tagged "TUNNEL DRAIN". Turns the water level valve in the Underground Water Tunnel.'
      );
      callbacks.onStatusToast('Found Drainage Valve Key inside the entrance crate!');
      boxTarget.label = '[E] Inspect Empty Storage Box';
    },
  };
  interactables.push(boxTarget);

  // First Basement Checkpoint Wall Log inside Entrance Crypt
  const cpBoard = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.68, 0.05), mats.agedWood);
  cpBoard.position.set(-2.6, FY + 1.48, 19.82);
  scene.add(cpBoard);
  interactables.push({
    id: 'ent_checkpoint_log',
    kind: 'inspect',
    label: '[E] Read Basement Warning Log',
    object: cpBoard,
    worldPos: new THREE.Vector3(-2.6, FY + 1.48, 19.7),
    onInteract: () => {
      state.checkpointLogged = true;
      audio.playCheckpointSave();
      callbacks.onStatusToast('Basement Checkpoint Logged!');
      callbacks.onInspect(
        'CARETAKER’S ENTRANCE LOG',
        '"CHECKPOINT 01 — If you descended below the church, do not stop moving. Three blown fuses shut down the Generator overdrive. Search Storage, the Experiment Lab, and the Prison Cell to restore full power."'
      );
    },
  });

  // Hanging lanterns & directional warning signs
  const topStairLantern = buildCageLantern(ctx, -5.85, 2.55, 13.0, '#ffd48c', '#ffaa44', 3.2, 12, 0.6);
  powerLights.push({ light: topStairLantern, baseIntensity: 3.2, circuit: 'basement', flicker: 'subtle', phase: 0.4 });
  const botStairLantern = buildCageLantern(ctx, -13.3, FY + 2.75, 12.2, '#ffca78', '#ff9d3b', 3.6, 14, 0.5);
  powerLights.push({ light: botStairLantern, baseIntensity: 3.6, circuit: 'basement', flicker: 'broken', phase: 1.2 });

  addWallSign(ctx, -4.85, 2.72, 13.0, Math.PI / 2, 'BASEMENT', 'OPEN DOOR FOR STAIRS', 1.6, true);
  addWallSign(ctx, -10.5, FY + 2.72, 9.14, 0, 'STORAGE ROOM', 'WEST CELLAR WING', 1.65);
  addWallSign(ctx, -4.14, FY + 2.72, 13.0, -Math.PI / 2, 'CRYPT & POWER', 'TUNNEL & GENERATORS', 1.55);
  addWallSign(ctx, 0, FY + 2.75, 12.14, 0, 'WATER TUNNEL', '<- STORAGE  |  GENERATORS ->', 1.75);
  addWallSign(ctx, 3.86, FY + 2.75, 14.5, -Math.PI / 2, 'GENERATOR B', 'BREAKER & FUSES', 1.45, true);
  addCobweb(ctx, -14.6, FY + 2.95, 14.6, Math.PI / 4, 1.15);
}

// =====================================================================
// ROOM 2 — ABANDONED STORAGE ROOM (x: -13..-3, z: 0..9)
// =====================================================================
export function buildStorageRoom(ctx: BasementBuildContext): void {
  const { scene, FY, mats, interactables, powerLights, callbacks, state, audio } = ctx;

  // Crumpled blue waterproof tarp mound
  const tarpGeo = new THREE.PlaneGeometry(2.5, 2.0, 14, 12);
  const tPos = tarpGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < tPos.count; i++) {
    const u = tPos.getX(i);
    const v = tPos.getY(i);
    const mound = Math.exp(-(u * u * 0.9 + v * v * 1.1)) * 0.36;
    const ripple = Math.sin(u * 6.5) * Math.cos(v * 5.2) * 0.045;
    tPos.setZ(i, Math.max(0.01, mound + ripple));
  }
  tarpGeo.computeVertexNormals();
  const tarp = new THREE.Mesh(
    tarpGeo,
    new THREE.MeshStandardMaterial({ color: '#2c4c6b', roughness: 0.42, metalness: 0.08, side: THREE.DoubleSide })
  );
  tarp.rotation.x = -Math.PI / 2;
  tarp.position.set(-8.6, FY + 0.015, 2.5);
  tarp.receiveShadow = true;
  scene.add(tarp);

  // Tall wooden/iron shelving racks packed with crates & glass bottles
  const jarColors = ['#7c8a6c', '#9c6e44', '#5c7c82', '#7a3f3a'];
  for (const [rx, rz, rRot] of [
    [-11.8, 2.5, Math.PI / 2],
    [-11.8, 6.2, Math.PI / 2],
    [-5.4, 8.2, 0],
  ]) {
    const rack = new THREE.Group();
    rack.position.set(rx, FY, rz);
    rack.rotation.y = rRot;
    for (const sx of [-1.05, 1.05]) {
      for (const sz of [-0.28, 0.28]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.1, 0.05), mats.darkIron);
        post.position.set(sx, 1.05, sz);
        rack.add(post);
      }
    }
    for (const sy of [0.35, 1.05, 1.72]) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.045, 0.62), mats.agedWood);
      shelf.position.y = sy;
      rack.add(shelf);
      for (let j = -2; j <= 2; j++) {
        if ((j + Math.round(sy * 3)) % 2 === 0) {
          const box = new THREE.Mesh(
            new THREE.BoxGeometry(0.32, 0.28, 0.34),
            new THREE.MeshStandardMaterial({ color: j < 0 ? '#6e583f' : '#58442f', roughness: 0.9 })
          );
          box.position.set(j * 0.4, sy + 0.16, 0);
          rack.add(box);
        } else {
          const jar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.085, 0.085, 0.24, 10),
            new THREE.MeshStandardMaterial({
              color: jarColors[Math.abs(j) % jarColors.length],
              roughness: 0.18,
              transparent: true,
              opacity: 0.85,
            })
          );
          jar.position.set(j * 0.4, sy + 0.14, 0.05);
          rack.add(jar);
        }
      }
    }
    scene.add(rack);
  }
  addCollider(ctx, 'stor_rack_w1', -12.2, -11.4, 1.4, 3.6);
  addCollider(ctx, 'stor_rack_w2', -12.2, -11.4, 5.1, 7.3);
  addCollider(ctx, 'stor_rack_s', -6.5, -4.3, 7.8, 8.6);

  // Leaning steel ladder
  const ladder = new THREE.Group();
  ladder.position.set(-9.4, FY + 1.0, 0.52);
  ladder.rotation.set(0.28, 0, 0);
  for (const lx of [-0.22, 0.22]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.1, 0.05), mats.steelCab);
    rail.position.x = lx;
    ladder.add(rail);
  }
  for (let i = -3; i <= 3; i++) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.04), mats.steelCab);
    rung.position.y = i * 0.27;
    ladder.add(rung);
  }
  scene.add(ladder);

  // Hanging rusty chain over storage center
  const chain = new THREE.Group();
  chain.position.set(-7.8, FY + 3.35, 6.2);
  for (let k = 0; k < 11; k++) {
    const link = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.012, 6, 10), mats.darkIron);
    link.position.y = -k * 0.13;
    link.rotation.y = (k % 2) * (Math.PI / 2);
    chain.add(link);
  }
  scene.add(chain);
  ctx.swayingChains.push(chain);

  // Interactive Searchable Metal Cabinet holding Hidden Fuse #1 (Storage Fuse)
  const fuseCab = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.55, 0.54), mats.steelCab);
  fuseCab.position.set(-8.1, FY + 0.775, 0.42);
  scene.add(fuseCab);
  addCollider(ctx, 'stor_fuse_cabinet', -8.55, -7.65, 0.12, 0.72, FY, FY + 1.65);

  const fuseTarget: InteractableTarget = {
    id: 'stor_fuse_drawer',
    kind: 'inspect',
    label: '[E] Search Rusty Cabinet Drawers',
    object: fuseCab,
    worldPos: new THREE.Vector3(-8.1, FY + 1.0, 0.7),
    onInteract: () => {
      if (state.storageFuseCollected) {
        callbacks.onInspect('RUSTY CABINET', 'Empty rusted drawers smelling of oil and damp wool.');
        return;
      }
      state.storageFuseCollected = true;
      audio.playDrawerOpen();
      callbacks.onPickupItem?.(
        'basement_fuse_storage',
        'Basement Fuse #1 (Storage)',
        'A heavy-duty ceramic power fuse recovered from Storage. Install inside Generator Room B.'
      );
      callbacks.onStatusToast('Found Basement Fuse #1 in the Storage Cabinet!');
      fuseTarget.label = '[E] Inspect Empty Cabinet';
    },
  };
  interactables.push(fuseTarget);

  // Locked Storage Chest with +45% reserve battery cell
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.54, 0.56), mats.agedWood);
  chest.position.set(-10.2, FY + 0.27, 7.6);
  scene.add(chest);
  addCollider(ctx, 'stor_chest', -10.7, -9.7, 7.28, 7.92, FY, FY + 0.65);
  const chestTarget: InteractableTarget = {
    id: 'stor_locked_chest',
    kind: 'inspect',
    label: '[E] Pry Open Storage Chest',
    object: chest,
    worldPos: new THREE.Vector3(-10.2, FY + 0.55, 7.6),
    onInteract: () => {
      if (state.storageChestUnlocked) {
        callbacks.onInspect('OPENED STORAGE CHEST', 'Scratched inside: "Look behind the south-west shelf for the hidden Prison Key."');
        return;
      }
      state.storageChestUnlocked = true;
      audio.playBatteryPickup();
      callbacks.onPickupBattery?.(45);
      callbacks.onStatusToast('Opened Storage Chest — +45% Battery & note found!');
      chestTarget.label = '[E] Inspect Empty Storage Chest';
    },
  };
  interactables.push(chestTarget);

  // Secret Compartment behind West Shelving holding Prison Cell Key!
  const secretPanel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 0.95), mats.dampStone);
  secretPanel.position.set(-12.78, FY + 0.95, 4.5);
  scene.add(secretPanel);
  const secretTarget: InteractableTarget = {
    id: 'stor_secret_compartment',
    kind: 'inspect',
    label: '[E] Push Loose Wall Stone Behind Shelf',
    object: secretPanel,
    worldPos: new THREE.Vector3(-12.5, FY + 0.95, 4.5),
    onInteract: () => {
      if (state.storageSecretOpen) {
        callbacks.onInspect('HOLLOW MASONRY', 'The damp recess behind the stone once concealed the Prison Cell Key.');
        return;
      }
      state.storageSecretOpen = true;
      secretPanel.position.x = -12.9;
      audio.playDoorOpen(true);
      callbacks.onPickupItem?.(
        'prison_cell_key',
        'Prison Cell Key',
        'A tarnished iron skeleton key hidden behind the storage wall. Unlocks the locked iron cell inside the Prison Chamber.'
      );
      callbacks.onStatusToast('Secret compartment opened — Found Prison Cell Key!');
      secretTarget.label = '[E] Inspect Secret Recess';
    },
  };
  interactables.push(secretTarget);

  const storageBulb = buildCageLantern(ctx, -7.8, FY + 2.95, 4.5, '#ffd082', '#ffa63b', 2.8, 13, 0.45);
  powerLights.push({ light: storageBulb, baseIntensity: 2.8, circuit: 'basement', flicker: 'broken', phase: 3.7 });

  // Moonlit grated cellar window
  const stWinGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshBasicMaterial({ color: '#7ea8e8' }));
  stWinGlow.position.set(-12.87, FY + 2.7, 4.5);
  stWinGlow.rotation.y = Math.PI / 2;
  scene.add(stWinGlow);
  const stBeam = new THREE.Mesh(
    new THREE.ConeGeometry(1.25, 3.8, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#7da5e8',
      transparent: true,
      opacity: 0.058,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );
  stBeam.position.set(-11.2, FY + 1.6, 4.5);
  stBeam.rotation.z = -1.0;
  scene.add(stBeam);
  addCobweb(ctx, -12.6, FY + 2.95, 0.4, Math.PI / 4, 1.2);
}

// =====================================================================
// ROOM 3 — HAUNTED EXPERIMENT ROOM (`hidden_lab`: x: 5..15, z: -11..-1)
// =====================================================================
export function buildExperimentRoom(ctx: BasementBuildContext): void {
  const { scene, FY, mats, interactables, powerLights, callbacks, state, audio } = ctx;

  // Rusty examination table + restraint straps
  const exam = new THREE.Group();
  exam.position.set(8.6, FY, -6.2);
  const eTop = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.08, 2.0), mats.chrome);
  eTop.position.y = 0.8;
  const ePad = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.1, 1.92),
    new THREE.MeshStandardMaterial({ color: '#4c5450', roughness: 0.72 })
  );
  ePad.position.y = 0.89;
  exam.add(eTop, ePad);
  for (const lx of [-0.35, 0.35]) {
    for (const lz of [-0.85, 0.85]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.78, 8), mats.rustedIron);
      leg.position.set(lx, 0.39, lz);
      exam.add(leg);
    }
  }
  scene.add(exam);
  addCollider(ctx, 'lab_exam_table', 8.1, 9.1, -7.25, -5.15, FY, FY + 1.15);

  // Stained hanging privacy curtain dividing east corner
  const curt = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.3), mats.curtain);
  curt.position.set(11.6, FY + 1.35, -8.5);
  curt.rotation.y = Math.PI / 2;
  scene.add(curt);

  // Rusty stainless surgical sink along north wall
  const sink = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.86, 0.62), mats.steelCab);
  sink.position.set(12.2, FY + 0.43, -10.55);
  scene.add(sink);
  addCollider(ctx, 'lab_sink', 11.6, 12.8, -10.9, -10.2, FY, FY + 0.95);
  addWaterDrip(ctx, 12.2, FY + 1.05, FY + 0.86, -10.55, 0.7);

  // Damaged flickering fluorescent overhead tube
  const fTube = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.04, 1.55),
    new THREE.MeshStandardMaterial({ color: '#d4f6f0', emissive: '#96e4d8', emissiveIntensity: 1.9 })
  );
  fTube.position.set(9.4, FY + 3.22, -6.0);
  scene.add(fTube);
  const labLight = new THREE.PointLight('#a6e6de', 1.15, 11, 1.45);
  labLight.position.set(9.4, FY + 2.9, -6.0);
  scene.add(labLight);
  powerLights.push({ light: labLight, baseIntensity: 1.15, circuit: 'hospital', flicker: 'broken', phase: 5.2 });

  // 3 Medical Records puzzle scattered around Experiment Room
  const recordCoords: Array<[number, number, number, string]> = [
    [8.6, FY + 0.95, -6.4, 'RECORD #1 — "Subject 03 showed sudden memory loss after the basement generator blackouts."'],
    [12.2, FY + 0.88, -10.55, 'RECORD #2 — "Only three heavy ceramic fuses keep the underground cages illuminated."'],
    [13.4, FY + 0.03, -3.2, 'RECORD #3 — "The Sanctum Altar hides a brass gear release tied to the Experiment Diary."'],
  ];
  recordCoords.forEach(([rx, ry, rz, text], idx) => {
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.34), mats.medicalRecord);
    rec.position.set(rx, ry, rz);
    rec.rotation.y = idx * 0.45;
    scene.add(rec);
    let picked = false;
    const t: InteractableTarget = {
      id: `lab_record_${idx}`,
      kind: 'inspect',
      label: `[E] Collect Medical Record #${idx + 1}`,
      object: rec,
      worldPos: new THREE.Vector3(rx, ry + 0.1, rz),
      onInteract: () => {
        if (picked) return;
        picked = true;
        rec.visible = false;
        state.medicalRecordsCollected++;
        audio.playPickup();
        callbacks.onStatusToast(`Medical Records: ${state.medicalRecordsCollected} / 3 collected`);
        callbacks.onInspect(`MEDICAL RECORD #${idx + 1}`, text);
        if (state.medicalRecordsCollected >= 3) {
          callbacks.onStatusToast('All 3 Medical Records found! The Locked Medical Cabinet is now unlocked!');
        }
        t.label = '';
      },
    };
    interactables.push(t);
  });

  // Locked Glass Medicine Cabinet holding Hidden Fuse #2 (Lab Fuse) + Diary
  const medCab = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.88, 0.52), mats.steelCab);
  medCab.position.set(7.4, FY + 0.94, -10.62);
  scene.add(medCab);
  addCollider(ctx, 'lab_med_cabinet', 6.78, 8.02, -10.92, -10.32, FY, FY + 2.0);
  const cabTarget: InteractableTarget = {
    id: 'lab_fuse_cabinet',
    kind: 'inspect',
    label: '[E] Unlock Medical Cabinet (Find 3 Records)',
    object: medCab,
    worldPos: new THREE.Vector3(7.4, FY + 1.15, -10.3),
    onInteract: () => {
      if (state.experimentCabinetUnlocked) {
        callbacks.onInspect('EXPERIMENT DIARY', 'Inside the cabinet sits the final note: "Now that you know the truth, restore the generators and touch the Cursed Altar clasp."');
        return;
      }
      if (state.medicalRecordsCollected >= 3) {
        state.experimentCabinetUnlocked = true;
        state.experimentDiaryRead = true;
        audio.playDoorOpen(false);
        callbacks.onPickupItem?.(
          'basement_fuse_lab',
          'Basement Fuse #2 (Experiment Lab)',
          'A clean high-amp fuse recovered alongside the Experiment Diary. Install inside Generator Room B.'
        );
        callbacks.onStatusToast('Unlocked Medical Cabinet — Found Basement Fuse #2 & Experiment Diary!');
        cabTarget.label = '[E] Read Experiment Diary';
      } else {
        audio.playLockedRattle();
        callbacks.onStatusToast(`Find all 3 Medical Records first (${state.medicalRecordsCollected}/3).`);
      }
    },
  };
  interactables.push(cabTarget);

  addWallSign(ctx, 5.14, FY + 2.65, -6.0, Math.PI / 2, 'EXPERIMENT LAB', 'BIO-CONTAINMENT', 1.5, true);
  addCobweb(ctx, 14.6, FY + 2.95, -10.6, -Math.PI / 4, 1.15);
}

// =====================================================================
// ROOM 4 — UNDERGROUND PRISON & CAGE AREA (`basement_prison`: x: -5..5, z: -11..-1)
// =====================================================================
export function buildPrisonRoom(ctx: BasementBuildContext): void {
  const { scene, FY, mats, interactables, powerLights, callbacks, state, audio } = ctx;

  // Heavy restraint examination table in prison center
  const tableGroup = new THREE.Group();
  tableGroup.position.set(0, FY, -5.8);
  const topSlab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.96), mats.agedWood);
  topSlab.position.y = 0.88;
  topSlab.castShadow = true;
  tableGroup.add(topSlab);
  for (const tx of [-0.92, 0.92]) {
    for (const tz of [-0.36, 0.36]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.86, 0.11), mats.agedWood);
      leg.position.set(tx, 0.43, tz);
      tableGroup.add(leg);
    }
  }
  for (const sx of [-0.75, 0.75]) {
    for (const sz of [-0.32, 0.32]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.015, 6, 12), mats.darkIron);
      ring.position.set(sx, 0.96, sz);
      ring.rotation.x = Math.PI / 2;
      tableGroup.add(ring);
    }
  }
  scene.add(tableGroup);
  addCollider(ctx, 'torture_table', -1.15, 1.15, -6.35, -5.25, FY, FY + 1.1);

  // Broken wooden prisoner bench along east wall
  const bench = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 2.2), mats.agedWood);
  bench.position.set(4.15, FY + 0.24, -3.2);
  bench.rotation.z = 0.06;
  scene.add(bench);
  addCollider(ctx, 'prison_bench', 3.85, 4.45, -4.35, -2.05, FY, FY + 0.6);

  // Hanging swaying iron chains descending from ceiling
  for (const [cx, cz, len] of [
    [-1.4, -5.4, 1.8],
    [1.45, -6.2, 2.0],
    [-0.9, -4.6, 1.5],
    [1.1, -4.8, 1.65],
  ]) {
    const chain = new THREE.Group();
    chain.position.set(cx, FY + 3.55, cz);
    const links = Math.floor(len / 0.14);
    for (let k = 0; k < links; k++) {
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.013, 6, 10), mats.darkIron);
      link.position.y = -k * 0.14;
      link.rotation.y = (k % 2) * (Math.PI / 2);
      chain.add(link);
    }
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 6, 12, Math.PI * 1.4), mats.rustedIron);
    hook.position.y = -links * 0.14 - 0.05;
    chain.add(hook);
    scene.add(chain);
    ctx.swayingChains.push(chain);
  }

  // Interactive Locked Prison Cell Padlock (uses Prison Cell Key from Storage Secret Compartment!)
  const padlock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.12), mats.brass);
  padlock.position.set(-2.2, FY + 1.15, -9.55);
  scene.add(padlock);

  const cellTarget: InteractableTarget = {
    id: 'prison_locked_cell',
    kind: 'inspect',
    label: '[E] Unlock Cell Padlock (Needs Prison Cell Key)',
    object: padlock,
    worldPos: new THREE.Vector3(-2.2, FY + 1.15, -9.35),
    onInteract: () => {
      if (state.prisonCellOpen) {
        callbacks.onInspect('OPENED CELL', 'Scratched into the iron floor: "RESCUE OBJECTIVE: Escape through the drained tunnel or the Sanctum hatch."');
        return;
      }
      if (callbacks.hasItem?.('Prison Cell Key')) {
        state.prisonCellOpen = true;
        state.prisonFuseCollected = true;
        padlock.visible = false;
        audio.playDoorOpen(true);
        callbacks.onPickupItem?.(
          'basement_fuse_prison',
          'Basement Fuse #3 (Prison Cell)',
          'The third high-voltage fuse hidden inside the locked iron cell. Install inside Generator Room B.'
        );
        callbacks.onStatusToast('Cell Unlocked! Found Basement Fuse #3 & rescue clue!');
        cellTarget.label = '[E] Inspect Unlocked Cell';
      } else {
        audio.playLockedRattle();
        callbacks.onStatusToast('Locked! Check behind the loose stone behind the Storage Room shelves.');
      }
    },
  };
  interactables.push(cellTarget);

  // Secret Sliding Stone Passage marker behind west cage
  const secretStone = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.85, 1.1), mats.dampStone);
  secretStone.position.set(-4.84, FY + 0.92, -8.3);
  scene.add(secretStone);
  const passTarget: InteractableTarget = {
    id: 'prison_secret_passage',
    kind: 'inspect',
    label: '[E] Inspect Hollow Stone Behind Cage',
    object: secretStone,
    worldPos: new THREE.Vector3(-4.65, FY + 1.0, -8.3),
    onInteract: () => {
      state.secretPassageOpen = true;
      secretStone.position.y = FY + 2.35;
      audio.playDoorOpen(true);
      callbacks.onInspect(
        'SECRET TUNNEL SHORTCUT',
        'A narrow service crawlspace links the western cage directly to the Basement Escape Passage wall.'
      );
      passTarget.label = '[E] Inspect Opened Crawlspace';
    },
  };
  interactables.push(passTarget);

  const prisonOverhead = buildCageLantern(ctx, 0, FY + 2.38, -5.8, '#ffe0a8', '#ffbb66', 3.2, 13, 1.15);
  powerLights.push({ light: prisonOverhead, baseIntensity: 3.2, circuit: 'basement', flicker: 'subtle', phase: 0.7 });
  const cellRedLamp = buildCageLantern(ctx, -3.5, FY + 2.45, -9.2, '#e8413a', '#ff2d26', 2.4, 9, 0.6);
  powerLights.push({ light: cellRedLamp, baseIntensity: 2.4, circuit: 'emergency', flicker: 'emergency_pulse', phase: 2.1 });
  const cursedDoorGlow = buildCageLantern(ctx, 0, FY + 2.6, -10.5, '#ff4838', '#ff2d26', 1.8, 7, 0.25);
  powerLights.push({ light: cursedDoorGlow, baseIntensity: 1.8, circuit: 'cursed', flicker: 'emergency_pulse', phase: 4.4 });
  addWallSign(ctx, 0, FY + 2.75, -10.86, 0, 'CURSED SANCTUM', 'FINAL PUZZLE CHAMBER', 1.85, true);
}

// =====================================================================
// ROOM 5 — GENERATOR & ELECTRICITY ROOM (generator_room_a + generator_room_b)
// =====================================================================
export function buildGeneratorRooms(
  ctx: BasementBuildContext,
  getGen1: () => boolean,
  setGen1: (v: boolean) => void,
  getGen2: () => boolean,
  setGen2: (v: boolean) => void,
  circuits: Record<PowerCircuitId, boolean>,
  syncPowerVisuals: () => void,
  onOverdriveReady: () => void
): void {
  const { scene, FY, mats, interactables, callbacks, state, audio } = ctx;

  // Generator #1 (Main Diesel Unit)
  const gen1Group = new THREE.Group();
  gen1Group.position.set(8.2, FY, 3.2);
  const g1Plinth = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.32, 2.0), mats.darkPlinth);
  g1Plinth.position.y = 0.16;
  const g1Body = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.25, 1.28), mats.yellowPaint);
  g1Body.position.set(-0.15, 0.94, 0);
  g1Body.castShadow = true;
  const g1Head = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 1.18, 18), mats.steelCab);
  g1Head.rotation.z = Math.PI / 2;
  g1Head.position.set(1.38, 0.96, 0);
  const g1ExV = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.4, 12), mats.rustedIron);
  g1ExV.position.set(-0.9, 2.55, 0);
  const fw1 = new THREE.Group();
  fw1.position.set(-0.2, 0.96, 0.7);
  fw1.add(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.055, 8, 20), mats.darkIron));
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.06, 0.04), mats.steelCab);
    sp.rotation.z = (i * Math.PI) / 4;
    fw1.add(sp);
  }
  ctx.flywheels.push(fw1);
  gen1Group.add(g1Plinth, g1Body, g1Head, g1ExV, fw1);
  scene.add(gen1Group);
  addCollider(ctx, 'gen1_body', 6.25, 10.2, 2.15, 4.25, FY, FY + 2.2);

  // Oil stain puddles beneath heavy machinery
  const oil1 = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.8), mats.oilStain);
  oil1.rotation.x = -Math.PI / 2;
  oil1.position.set(8.2, FY + 0.014, 4.55);
  const oil2 = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.6), mats.oilStain);
  oil2.rotation.x = -Math.PI / 2;
  oil2.position.set(8.6, FY + 0.014, 10.85);
  scene.add(oil1, oil2);

  // Heavy floor power cable snaking to switchboard
  const cable1 = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.8, 8), mats.cable);
  cable1.rotation.z = Math.PI / 2;
  cable1.position.set(10.6, FY + 0.045, 3.5);
  scene.add(cable1);

  // Spinning industrial ventilation fan on north wall of Generator Room A
  const fanHousing = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 8, 20), mats.darkIron);
  fanHousing.position.set(5.4, FY + 2.65, -0.82);
  const fanHub = new THREE.Group();
  fanHub.position.set(5.4, FY + 2.65, -0.82);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.16, 0.03), mats.steelCab);
    blade.rotation.z = (i * Math.PI) / 4;
    fanHub.add(blade);
  }
  scene.add(fanHousing, fanHub);
  ctx.ventFans.push(fanHub);

  // Reusable Analog Gauge Breaker Cabinet Builder
  const buildBreakerCabinet = (
    x: number,
    z: number,
    rotY: number,
    title: string,
    sub: string,
    levers: Array<{ id: string; key: string; label: () => string; isOn: () => boolean; toggle: () => void }>
  ) => {
    const cab = new THREE.Group();
    cab.position.set(x, FY, z);
    cab.rotation.y = rotY;
    const housing = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.05, 0.56), mats.steelCab);
    housing.position.y = 1.025;
    cab.add(housing);
    for (let i = -1; i <= 1; i++) {
      const dial = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20), mats.gauge);
      dial.position.set(i * 0.52, 1.62, 0.286);
      const needlePivot = new THREE.Group();
      needlePivot.position.set(i * 0.52, 1.62, 0.292);
      const needle = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.13, 0.01), new THREE.MeshBasicMaterial({ color: '#b91c1c' }));
      needle.position.y = 0.05;
      needlePivot.add(needle);
      cab.add(dial, needlePivot);
      ctx.gaugeNeedles.push({ mesh: needlePivot, targetAngle: -0.65 });
    }
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 0.42),
      new THREE.MeshStandardMaterial({ map: ctx.tex.makeSign(title, sub), roughness: 0.65 })
    );
    sign.position.set(0, 2.38, 0.05);
    cab.add(sign);

    levers.forEach((lv, idx) => {
      const lx = levers.length === 1 ? 0 : (idx / (levers.length - 1) - 0.5) * 1.25;
      const bulbMat = new THREE.MeshStandardMaterial({ color: '#38e882', emissive: '#38e882', emissiveIntensity: 2.0 });
      ctx.statusBulbs[lv.key] = bulbMat;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), bulbMat);
      bulb.position.set(lx, 1.22, 0.295);
      cab.add(bulb);

      const handlePivot = new THREE.Group();
      handlePivot.position.set(lx, 0.92, 0.295);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.26, 8), mats.darkIron);
      stem.position.y = 0.12;
      const knob = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.07), mats.valveRed);
      knob.position.set(0, 0.24, 0.03);
      handlePivot.add(stem, knob);
      handlePivot.rotation.x = lv.isOn() ? 0.42 : -0.42;
      cab.add(handlePivot);

      const worldPos = new THREE.Vector3(lx, 1.0, 0.35).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY).add(new THREE.Vector3(x, FY, z));
      const target: InteractableTarget = {
        id: lv.id,
        kind: 'inspect',
        label: `[E] ${lv.label()}`,
        object: handlePivot,
        worldPos,
        onInteract: () => {
          lv.toggle();
          gsap.to(handlePivot.rotation, { x: lv.isOn() ? 0.42 : -0.42, duration: 0.16 });
          audio.playBreakerSwitch?.(lv.isOn());
          callbacks.onNoiseEvent?.(worldPos.x, worldPos.z, 9.5, FY);
          target.label = `[E] ${lv.label()}`;
          syncPowerVisuals();
        },
      };
      interactables.push(target);
    });
    scene.add(cab);
    const isHoriz = Math.abs(Math.sin(rotY)) < 0.5;
    addCollider(
      ctx,
      `cab_${title.replace(/\s+/g, '_')}`,
      x - (isHoriz ? 0.98 : 0.34),
      x + (isHoriz ? 0.98 : 0.34),
      z - (isHoriz ? 0.34 : 0.98),
      z + (isHoriz ? 0.34 : 0.98)
    );
  };

  buildBreakerCabinet(12.55, 3.2, -Math.PI / 2, 'GENERATOR #1', 'MAIN HOUSE DIESEL UNIT', [
    {
      id: 'switch_gen_1',
      key: 'gen1',
      label: () => (getGen1() ? 'Shut Down Main Generator #1' : 'Start Main Generator #1'),
      isOn: getGen1,
      toggle: () => {
        setGen1(!getGen1());
        callbacks.onStatusToast(getGen1() ? 'Main Generator #1 STARTED' : 'Main Generator #1 STOPPED');
      },
    },
  ]);

  const genALamp = buildCageLantern(ctx, 8.2, FY + 3.05, 3.2, '#ffe0a2', '#ffae42', 3.6, 15, 0.4);
  ctx.genLightGroups.push({ light: genALamp, base: 3.6, isMain: true });

  // Generator #2 (Auxiliary Copper-Coil Turbine)
  const gen2Group = new THREE.Group();
  gen2Group.position.set(8.6, FY, 12.2);
  const g2Plinth = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.28, 1.8), mats.darkPlinth);
  g2Plinth.position.y = 0.14;
  const g2Drum = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 2.3, 20), mats.rustedIron);
  g2Drum.rotation.z = Math.PI / 2;
  g2Drum.position.set(0, 0.96, 0);
  for (const cx of [-0.65, 0, 0.65]) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.055, 8, 24), mats.copper);
    coil.rotation.y = Math.PI / 2;
    coil.position.set(cx, 0.96, 0);
    gen2Group.add(coil);
  }
  const fw2 = new THREE.Group();
  fw2.position.set(1.22, 0.96, 0);
  fw2.rotation.y = Math.PI / 2;
  fw2.add(new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 8, 20), mats.yellowPaint));
  for (let i = 0; i < 3; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.04), mats.steelCab);
    sp.rotation.z = (i * Math.PI) / 3;
    fw2.add(sp);
  }
  ctx.flywheels.push(fw2);
  gen2Group.add(g2Plinth, g2Drum, fw2);
  scene.add(gen2Group);
  addCollider(ctx, 'gen2_body', 6.95, 10.25, 11.25, 13.15, FY, FY + 2.0);

  buildBreakerCabinet(12.55, 12.2, -Math.PI / 2, 'GENERATOR #2', 'AUXILIARY TURBINE', [
    {
      id: 'switch_gen_2',
      key: 'gen2',
      label: () => (getGen2() ? 'Shut Down Aux Generator #2' : 'Start Aux Generator #2'),
      isOn: getGen2,
      toggle: () => {
        setGen2(!getGen2());
        callbacks.onStatusToast(getGen2() ? 'Auxiliary Generator #2 ONLINE' : 'Auxiliary Generator #2 OFFLINE');
      },
    },
  ]);

  buildBreakerCabinet(8.6, 16.55, Math.PI, 'HOUSE BREAKERS', 'MANSION · HOSPITAL · BASEMENT', [
    {
      id: 'breaker_house',
      key: 'house',
      label: () => (circuits.house ? 'Cut Mansion & Church Power' : 'Restore Mansion & Church Power'),
      isOn: () => circuits.house,
      toggle: () => {
        circuits.house = !circuits.house;
        callbacks.onStatusToast(circuits.house ? 'Mansion Circuit: ENERGIZED' : 'Mansion Circuit: OFF');
      },
    },
    {
      id: 'breaker_hospital',
      key: 'hospital',
      label: () => (circuits.hospital ? 'Cut Hospital & Lab Power' : 'Restore Hospital & Lab Power'),
      isOn: () => circuits.hospital,
      toggle: () => {
        circuits.hospital = !circuits.hospital;
        callbacks.onStatusToast(circuits.hospital ? 'Hospital & Lab Circuit: ENERGIZED' : 'Hospital & Lab Circuit: OFF');
      },
    },
    {
      id: 'breaker_basement',
      key: 'basement',
      label: () => (circuits.basement ? 'Cut Basement Lights' : 'Restore Basement Lights'),
      isOn: () => circuits.basement,
      toggle: () => {
        circuits.basement = !circuits.basement;
        callbacks.onStatusToast(circuits.basement ? 'Basement Circuit: ENERGIZED' : 'Basement Circuit: OFF');
      },
    },
  ]);

  // Interactive 3-Fuse Overdrive Box in Generator Room B (west side at x=5.0, z=11.0)
  const fuseBox = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.88, 0.96), mats.yellowPaint);
  fuseBox.position.set(4.32, FY + 1.45, 11.2);
  scene.add(fuseBox);
  const slotMats = [0, 1, 2].map(() => new THREE.MeshStandardMaterial({ color: '#a82222', emissive: '#6e1111', emissiveIntensity: 1.5 }));
  slotMats.forEach((sm, idx) => {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.14), sm);
    slot.position.set(4.56, FY + 1.45, 10.92 + idx * 0.28);
    scene.add(slot);
  });

  const fuseNames = [
    'Basement Fuse #1 (Storage)',
    'Basement Fuse #2 (Experiment Lab)',
    'Basement Fuse #3 (Prison Cell)',
  ];
  const installedFlags = [false, false, false];
  const fuseBoxTarget: InteractableTarget = {
    id: 'gen_fuse_box',
    kind: 'inspect',
    label: '[E] Install Basement Fuses (0/3)',
    object: fuseBox,
    worldPos: new THREE.Vector3(4.65, FY + 1.45, 11.2),
    onInteract: () => {
      if (state.overdriveActive) {
        callbacks.onInspect('OVERDRIVE ACTIVE', 'All 3 high-voltage fuses are energized. The drainage gate and altar seal are now powered!');
        return;
      }
      let added = 0;
      fuseNames.forEach((name, idx) => {
        if (!installedFlags[idx] && callbacks.hasItem?.(name)) {
          installedFlags[idx] = true;
          slotMats[idx].color.set('#38e882');
          slotMats[idx].emissive.set('#22b562');
          slotMats[idx].emissiveIntensity = 2.2;
          state.fusesInstalled++;
          added++;
        }
      });
      if (added > 0) {
        audio.playBreakerSwitch?.(true);
        callbacks.onStatusToast(`Installed ${added} fuse(s)! (${state.fusesInstalled}/3)`);
        fuseBoxTarget.label = `[E] Install Basement Fuses (${state.fusesInstalled}/3)`;
        if (state.fusesInstalled >= 3) {
          state.overdriveActive = true;
          onOverdriveReady();
          callbacks.onStatusToast('OVERDRIVE RESTORED! Drainage Gate & Sanctum Altar mechanism powered!');
          fuseBoxTarget.label = '[E] Inspect Active Fuse Array (3/3)';
        }
      } else {
        callbacks.onStatusToast(`Missing fuses (${state.fusesInstalled}/3). Check Storage, Experiment Lab & Prison Cell.`);
      }
    },
  };
  interactables.push(fuseBoxTarget);

  const genBLamp = buildCageLantern(ctx, 8.6, FY + 2.95, 12.2, '#ffd894', '#ffaa40', 3.4, 15, 0.4);
  ctx.genLightGroups.push({ light: genBLamp, base: 3.4, isMain: false });
}

// =====================================================================
// ROOM 6 — UNDERGROUND WATER TUNNEL (`underground_tunnel`: x: -3..3, z: -1..12)
// =====================================================================
export function buildWaterTunnel(ctx: BasementBuildContext): { unlockDrainGate: () => void } {
  const { scene, FY, mats, interactables, powerLights, callbacks, state, audio } = ctx;

  // Vaulted stone tunnel ribs & arched haunches
  for (const rz of [0.8, 3.4, 6.2, 8.8, 10.8]) {
    const leftPil = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.3, 0.36), mats.dampStone);
    leftPil.position.set(-2.82, FY + 1.65, rz);
    const rightPil = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.3, 0.36), mats.dampStone);
    rightPil.position.set(2.82, FY + 1.65, rz);
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(5.96, 0.32, 0.38), mats.dampStone);
    topBeam.position.set(0, FY + 3.22, rz);
    for (const side of [-1, 1]) {
      const haunch = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.28, 0.34), mats.dampStone);
      haunch.position.set(side * 2.38, FY + 2.86, rz);
      haunch.rotation.z = side * -0.58;
      scene.add(haunch);
    }
    scene.add(leftPil, rightPil, topBeam);
  }

  // Central drainage grate strip + standing water surface (drains down on valve turn!)
  const grate = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 11.8), mats.drainGrate);
  grate.rotation.x = -Math.PI / 2;
  grate.position.set(0, FY + 0.015, 5.5);
  scene.add(grate);

  const waterPlane = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 12.2), mats.water);
  waterPlane.rotation.x = -Math.PI / 2;
  waterPlane.position.set(0, FY + 0.14, 5.5);
  scene.add(waterPlane);

  let targetWaterY = FY + 0.14;
  ctx.onUpdateCallbacks.push((t, dt) => {
    waterPlane.position.y = THREE.MathUtils.lerp(waterPlane.position.y, targetWaterY, Math.min(1, dt * 1.4));
    ctx.tex.waterFloor.offset.y = (t * 0.04) % 1;
  });

  // Thick rusted industrial pipes + animated ceiling water drips
  for (const [py, r] of [
    [FY + 2.35, 0.13],
    [FY + 1.98, 0.08],
    [FY + 0.55, 0.1],
  ]) {
    const pipeW = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 11.8, 10), mats.rustedIron);
    pipeW.rotation.x = Math.PI / 2;
    pipeW.position.set(-2.74, py, 5.5);
    const pipeE = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 11.8, 10), mats.rustedIron);
    pipeE.rotation.x = Math.PI / 2;
    pipeE.position.set(2.74, py, 5.5);
    scene.add(pipeW, pipeE);
  }
  addWaterDrip(ctx, -1.2, FY + 3.15, FY + 0.08, 4.4, 0.1);
  addWaterDrip(ctx, 1.3, FY + 3.15, FY + 0.08, 7.2, 0.9);
  addWaterDrip(ctx, 0.2, FY + 3.15, FY + 0.08, 9.5, 1.6);

  // Interactive Drainage Valve Wheel (requires Drainage Valve Key from Entrance crate!)
  const valve = new THREE.Group();
  valve.position.set(-2.58, FY + 1.25, 7.6);
  valve.rotation.y = Math.PI / 2;
  valve.add(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.028, 8, 16), mats.valveRed));
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.46, 6), mats.valveRed);
    spoke.rotation.z = (i * Math.PI) / 3;
    valve.add(spoke);
  }
  scene.add(valve);

  const valveTarget: InteractableTarget = {
    id: 'tunnel_drain_valve',
    kind: 'inspect',
    label: '[E] Turn Drainage Valve (Needs Drainage Valve Key)',
    object: valve,
    worldPos: new THREE.Vector3(-2.35, FY + 1.25, 7.6),
    onInteract: () => {
      if (state.drainValveTurned) {
        callbacks.onInspect('OPENED DRAIN VALVE', 'The tunnel floor has drained down into the storm cistern beneath the mansion.');
        return;
      }
      if (callbacks.hasItem?.('Drainage Valve Key')) {
        state.drainValveTurned = true;
        targetWaterY = FY + 0.008;
        gsap.to(valve.rotation, { z: Math.PI * 2, duration: 1.4, ease: 'power2.out' });
        audio.playDoorOpen(true);
        callbacks.onStatusToast('Water level receding into the drainage grate!');
        valveTarget.label = '[E] Inspect Open Drainage Valve';
      } else {
        audio.playLockedRattle();
        callbacks.onStatusToast('Locked tight! Search the old storage crate at the Basement Entrance.');
      }
    },
  };
  interactables.push(valveTarget);

  // Broken iron ladder resting against tunnel wall
  const bLad = new THREE.Group();
  bLad.position.set(2.45, FY + 1.0, 9.6);
  bLad.rotation.z = 0.14;
  for (const lz of [-0.22, 0.22]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.0, 0.04), mats.rustedIron);
    rail.position.z = lz;
    bLad.add(rail);
  }
  for (let i = -3; i <= 2; i++) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.44), mats.rustedIron);
    rung.position.y = i * 0.28;
    bLad.add(rung);
  }
  scene.add(bLad);

  // Drainage Gate Sign & indicator bulb (turns green once 3 fuses restore Overdrive)
  const gateBulbMat = new THREE.MeshStandardMaterial({ color: '#e03e3e', emissive: '#b52222', emissiveIntensity: 1.8 });
  const gateBulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), gateBulbMat);
  gateBulb.position.set(0, FY + 2.45, -0.78);
  scene.add(gateBulb);

  for (const [sx, sz] of [
    [-2.55, 2.2],
    [2.55, 6.8],
    [-2.55, 9.8],
  ]) {
    const sconce = buildCageLantern(ctx, sx, FY + 2.2, sz, '#ffbd69', '#ff9234', 2.2, 11, 0.08);
    powerLights.push({ light: sconce, baseIntensity: 2.2, circuit: 'basement', flicker: 'subtle', phase: sz });
  }
  addWallSign(ctx, -2.86, FY + 2.65, 4.5, Math.PI / 2, 'STORAGE', undefined, 1.15);
  addWallSign(ctx, 2.86, FY + 2.65, 3.5, -Math.PI / 2, 'GENERATOR A', 'MAIN POWER', 1.35);
  addWallSign(ctx, 0, FY + 2.68, -0.86, 0, 'CELL BLOCK', 'PRISON & FINAL CHAMBER', 1.55);

  return {
    unlockDrainGate: () => {
      state.drainGateOpen = true;
      gateBulbMat.color.set('#38e882');
      gateBulbMat.emissive.set('#22b562');
    },
  };
}

// =====================================================================
// ROOM 7 — FINAL HAUNTED PUZZLE CHAMBER (`cursed_ritual_room`: x: -5..5, z: -22..-11, h: 4.6)
// =====================================================================
export function buildFinalChamber(
  ctx: BasementBuildContext,
  triggerCurseSurge: () => void
): { pentagramMat: THREE.MeshBasicMaterial; cursedEmbers: THREE.Points } {
  const { scene, FY, tex, mats, interactables, powerLights, callbacks, state, audio } = ctx;

  // Vaulted gothic stone pillars & ribs
  for (const rz of [-13.0, -16.5, -19.8]) {
    for (const side of [-1, 1]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.62, 4.45, 0.62), mats.dampStone);
      pil.position.set(side * 4.58, FY + 2.225, rz);
      pil.castShadow = true;
      const archKnee = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 0.56), mats.dampStone);
      archKnee.position.set(side * 3.7, FY + 3.95, rz);
      archKnee.rotation.z = side * -0.52;
      scene.add(pil, archKnee);
    }
    const keystoneBeam = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.42, 0.52), mats.dampStone);
    keystoneBeam.position.set(0, FY + 4.36, rz);
    scene.add(keystoneBeam);
  }

  // Hanging crimson cross banners flanking altar
  for (const bx of [-3.45, 3.45]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.35, 8), mats.darkIron);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(bx, FY + 3.55, -21.65);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 2.35), mats.banner);
    banner.position.set(bx, FY + 2.35, -21.65);
    scene.add(rod, banner);
  }

  // Massive glowing pentagram ritual circle
  const pentagramMat = new THREE.MeshBasicMaterial({
    map: tex.pentagram,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const pentMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), pentagramMat);
  pentMesh.rotation.x = -Math.PI / 2;
  pentMesh.position.set(0, FY + 0.014, -16.4);
  scene.add(pentMesh);

  const ritualGlow = new THREE.PointLight('#c9362c', 1.0, 9.5, 1.5);
  ritualGlow.position.set(0, FY + 0.55, -16.4);
  scene.add(ritualGlow);
  powerLights.push({ light: ritualGlow, baseIntensity: 1.0, circuit: 'cursed', flicker: 'subtle', phase: 0 });

  // Ancient Stone Altar + Open Grimoire + Hidden Compartment Mechanism
  const altar = new THREE.Group();
  altar.position.set(0, FY, -19.8);
  const altarBase = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.24, 1.0), mats.dampStone);
  altarBase.position.y = 0.12;
  const altarCol = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.92, 0.72), mats.dampStone);
  altarCol.position.y = 0.68;
  const altarTop = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 0.94), mats.dampStone);
  altarTop.position.y = 1.18;

  const bookGroup = new THREE.Group();
  bookGroup.position.set(0, 1.32, 0.02);
  bookGroup.rotation.x = 0.28;
  const cover = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.035, 0.38),
    new THREE.MeshStandardMaterial({ color: '#3b1c18', roughness: 0.75 })
  );
  const pageMat = new THREE.MeshStandardMaterial({ color: '#d8cbb0', roughness: 0.9 });
  const pageL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.33), pageMat);
  pageL.position.set(-0.125, 0.025, 0);
  pageL.rotation.z = 0.09;
  const pageR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.33), pageMat);
  pageR.position.set(0.125, 0.025, 0);
  pageR.rotation.z = -0.09;
  bookGroup.add(cover, pageL, pageR);

  // Brass sliding clasp revealing hidden compartment inside altar
  const altarDrawer = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.24, 0.42), mats.brass);
  altarDrawer.position.set(0, 0.72, 0.25);
  altar.add(altarBase, altarCol, altarTop, bookGroup, altarDrawer);
  scene.add(altar);
  addCollider(ctx, 'cursed_altar', -0.82, 0.82, -20.32, -19.28, FY, FY + 1.5);

  let drawerTargetZ = 0.25;
  ctx.onUpdateCallbacks.push((_t, dt) => {
    altarDrawer.position.z = THREE.MathUtils.lerp(altarDrawer.position.z, drawerTargetZ, Math.min(1, dt * 4.5));
  });

  interactables.push({
    id: 'cursed_grimoire',
    kind: 'inspect',
    label: '[E] Read Cursed Grimoire',
    object: bookGroup,
    worldPos: new THREE.Vector3(0, FY + 1.4, -19.8),
    onInteract: () => {
      triggerCurseSurge();
      callbacks.onInspect(
        'CURSED SANCTUM GRIMOIRE',
        '"Two engines feed the light that binds her. Restore all three basement fuses in Generator Room B, read the Experiment Diary, and release the brass clasp beneath this altar."'
      );
    },
  });

  const mechTarget: InteractableTarget = {
    id: 'altar_secret_mechanism',
    kind: 'inspect',
    label: '[E] Press Brass Altar Clasp',
    object: altarDrawer,
    worldPos: new THREE.Vector3(0, FY + 0.72, -19.35),
    onInteract: () => {
      if (state.altarMechanismUnlocked) {
        callbacks.onInspect('OPENED ALTAR COMPARTMENT', 'Inside rests the carved cipher: "Take the Sanctum Master Key from the Lab to escape through the Basement Escape Hatch or Attic Window."');
        return;
      }
      if (state.overdriveActive && state.experimentDiaryRead) {
        state.altarMechanismUnlocked = true;
        drawerTargetZ = 0.65;
        audio.playCheckpointSave();
        callbacks.onPickupBattery?.(60);
        callbacks.onStatusToast('Secret Altar Compartment opened! +60% Battery & Final Cipher!');
        mechTarget.label = '[E] Inspect Opened Altar Compartment';
      } else {
        callbacks.onStatusToast('Sealed! Restore the 3-Fuse Overdrive in Generator Room B and read the Experiment Diary first.');
      }
    },
  };
  interactables.push(mechTarget);

  // 12 clusters of flickering ritual wax candles
  const candlePts: Array<[number, number, number]> = [
    [0, -13.9, 0.24],
    [-2.4, -15.6, 0.28],
    [2.4, -15.6, 0.26],
    [-1.65, -18.55, 0.3],
    [1.65, -18.55, 0.24],
    [-1.2, -19.9, 0.34],
    [1.2, -19.9, 0.32],
    [-3.1, -17.6, 0.22],
    [3.1, -17.6, 0.25],
    [-0.95, -14.7, 0.18],
    [0.95, -14.7, 0.2],
    [0, -18.9, 0.22],
  ];
  candlePts.forEach(([cx, cz, ch], idx) => {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, ch, 8), mats.wax);
    body.position.set(cx, FY + ch / 2, cz);
    const body2 = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, ch * 0.62, 7), mats.wax);
    body2.position.set(cx + 0.08, FY + ch * 0.31, cz + 0.05);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.085, 6), mats.flame);
    fl.position.set(cx, FY + ch + 0.04, cz);
    scene.add(body, body2, fl);
    ctx.candleFlames.push(fl);
    if (idx % 3 === 0) {
      const cl = new THREE.PointLight('#e8a85a', 0.85, 6.8, 1.6);
      cl.position.set(cx, FY + ch + 0.16, cz);
      scene.add(cl);
      ctx.candleLights.push(cl);
    }
  });

  // Dramatic skylight ceiling grate pouring cold moonlight onto pentagram & altar
  const skylight = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), new THREE.MeshBasicMaterial({ color: '#9ab9e8' }));
  skylight.rotation.x = Math.PI / 2;
  skylight.position.set(0, FY + 4.56, -16.8);
  scene.add(skylight);
  const gridBarMat = new THREE.MeshBasicMaterial({ color: '#1b1d20' });
  for (let i = -2; i <= 2; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 2.12), gridBarMat);
    bar.position.set(i * 0.44, FY + 4.52, -16.8);
    scene.add(bar);
  }
  const moonCone = new THREE.Mesh(
    new THREE.ConeGeometry(2.8, 4.9, 18, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#7da5e8',
      transparent: true,
      opacity: 0.085,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );
  moonCone.position.set(0, FY + 2.25, -16.8);
  scene.add(moonCone);

  const cursedSpot = new THREE.SpotLight('#8fb4ea', 1.8, 15, Math.PI / 3.6, 0.9, 1.3);
  cursedSpot.position.set(0, FY + 4.4, -16.8);
  cursedSpot.target.position.set(0, FY, -17.2);
  scene.add(cursedSpot, cursedSpot.target);

  // Floating eerie crimson-ash embers inside Cursed Sanctum
  const eCount = 75;
  const ePos = new Float32Array(eCount * 3);
  for (let i = 0; i < eCount; i++) {
    ePos[i * 3] = (Math.random() - 0.5) * 7.8;
    ePos[i * 3 + 1] = FY + Math.random() * 3.8;
    ePos[i * 3 + 2] = -16.5 + (Math.random() - 0.5) * 8.6;
  }
  const eGeo = new THREE.BufferGeometry();
  eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  const cursedEmbers = new THREE.Points(
    eGeo,
    new THREE.PointsMaterial({
      color: '#ff6f56',
      size: 0.04,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  scene.add(cursedEmbers);

  // Bound ornate iron relic chest against east wall
  const chest = new THREE.Group();
  chest.position.set(3.85, FY, -16.4);
  chest.rotation.y = -Math.PI / 2;
  const cBody = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.58, 0.62), mats.agedWood);
  cBody.position.y = 0.29;
  const cLid = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 1.1, 12, 1, false, 0, Math.PI), mats.agedWood);
  cLid.rotation.z = Math.PI / 2;
  cLid.position.y = 0.58;
  for (const bx of [-0.36, 0.36]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.66), mats.darkIron);
    band.position.set(bx, 0.31, 0);
    chest.add(band);
  }
  chest.add(cBody, cLid);
  scene.add(chest);
  interactables.push({
    id: 'cursed_chest',
    kind: 'inspect',
    label: '[E] Inspect Sealed Relic Chest',
    object: chest,
    onInteract: () => {
      callbacks.onInspect(
        'SEALED RELIC CHEST',
        'Scratched inside the lid: "Before the convent burned, Sister Madeline locked our keys behind steel and darkness. Keep both generators running and install all three fuses."'
      );
    },
  });

  return { pentagramMat, cursedEmbers };
}
