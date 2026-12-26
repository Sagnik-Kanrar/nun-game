import * as THREE from 'three';
import gsap from 'gsap';
import type { InteractableTarget } from '../../engine/FirstPersonController';
import type { SpatialAudio } from '../../engine/SpatialAudio';
import {
  createGlowingCollectible,
  updateGlowingCollectibles,
  type GlowingItemHandle,
} from './itemGlowSystem';
import type { MissionManager } from './MissionManager';
import { ATTIC_CHEST_CODE, ESCAPE_ITEMS, MAIN_SECURITY_CODE } from './routes';
import type { EscapeItemDef, EscapeRouteId } from './types';

export interface EscapeWorldCallbacks {
  onToast: (title: string, msg: string) => void;
  onInspectDocument: (item: EscapeItemDef) => void;
  onOpenKeypad: (config: {
    id: 'main_security' | 'attic_chest';
    title: string;
    hint: string;
    expectedCode: string;
    onSuccess: () => void;
  }) => void;
  onTriggerEnding: (route: EscapeRouteId) => void;
  onNoiseEvent?: (x: number, z: number, radius: number, floorY: number) => void;
  onCheckpoint?: () => void;
}

export interface EscapeWorldRuntime {
  glowingItems: GlowingItemHandle[];
  update: (elapsed: number) => void;
  syncFromMission: () => void;
  dispose: () => void;
}

export function buildEscapeWorldSystems(
  scene: THREE.Scene,
  interactables: InteractableTarget[],
  mission: MissionManager,
  audio: SpatialAudio,
  cb: EscapeWorldCallbacks
): EscapeWorldRuntime {
  const createdObjects: THREE.Object3D[] = [];
  const createdMats: THREE.Material[] = [];
  const glowingItems: GlowingItemHandle[] = [];

  const trackMesh = <T extends THREE.Object3D>(obj: T): T => {
    createdObjects.push(obj);
    return obj;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    createdMats.push(m);
    return m;
  };

  // Shared dark aged materials
  const rustMetalMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#3b322e', roughness: 0.65, metalness: 0.72 })
  );
  const darkWoodMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#2c1e16', roughness: 0.78, metalness: 0.08 })
  );
  const indicatorOffMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#451212', emissive: '#6e1414', emissiveIntensity: 0.5 })
  );
  const indicatorOnMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#1b5e35', emissive: '#22c55e', emissiveIntensity: 0.65 })
  );

  // ── 1. Spawn all 16 Glowing Mission Collectibles ──
  const itemById = new Map<string, GlowingItemHandle>();
  for (const def of ESCAPE_ITEMS) {
    const handle = createGlowingCollectible(def, scene);
    itemById.set(def.id, handle);
    glowingItems.push(handle);

    const alreadyCollected = mission.hasItem(def.id);
    if (alreadyCollected) {
      handle.markCollected();
    } else if (def.requiresFlag && !mission.hasFlag(def.requiresFlag)) {
      handle.setVisible(false);
    }

    interactables.push({
      id: `escape_item_${def.id}`,
      kind: 'item',
      label: `[E] Take ${def.name}`,
      object: handle.group,
      worldPos: new THREE.Vector3(def.x, def.y, def.z),
      onInteract: () => {
        if (handle.collected || !handle.group.visible) return;
        handle.markCollected();
        audio.playPickup();
        mission.collectItem(def.id);
        mission.setRoute(def.route);
        cb.onCheckpoint?.();
        if (def.readableText) {
          cb.onInspectDocument(def);
        } else {
          cb.onToast('ITEM COLLECTED', `${def.name} added to inventory.`);
        }
      },
    });
  }

  // Helper to reveal conditional items when puzzle flags unlock
  const syncConditionalVisibility = () => {
    for (const h of glowingItems) {
      if (mission.hasItem(h.def.id)) {
        h.markCollected();
      } else if (h.def.requiresFlag) {
        h.setVisible(mission.hasFlag(h.def.requiresFlag));
      } else {
        h.setVisible(true);
      }
    }
  };

  // ── 2. ROUTE 1 MECHANISMS: Electricity Panel, Keypad, Heavy Main Entrance Door ──
  const panelGroup = trackMesh(new THREE.Group());
  panelGroup.position.set(-4.72, 1.35, 9.2);
  const panelBox = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 0.52), rustMetalMat);
  const panelLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.036, 8, 8),
    mission.hasFlag('panel_repaired') ? indicatorOnMat : indicatorOffMat
  );
  panelLed.position.set(0.1, 0.2, 0);
  panelGroup.add(panelBox, panelLed);
  scene.add(panelGroup);
  interactables.push({
    id: 'mech_main_panel',
    kind: 'inspect',
    label: '[E] Repair Electricity Panel (Needs Fuse)',
    object: panelGroup,
    worldPos: new THREE.Vector3(-4.72, 1.35, 9.2),
    onInteract: () => {
      if (mission.hasFlag('panel_repaired')) {
        cb.onToast('POWER ONLINE', 'The Main Entrance security panel is already powered.');
        return;
      }
      if (!mission.hasItem('main_fuse')) {
        audio.playLockedRattle();
        cb.onToast('MISSING FUSE', 'Find the High-Voltage Fuse in the Hospital Corridor.');
        return;
      }
      mission.setFlag('panel_repaired');
      panelLed.material = indicatorOnMat;
      audio.playBreakerSwitch(true);
      cb.onCheckpoint?.();
      cb.onToast('PANEL REPAIRED', 'Power restored to the Main Entrance security lock!');
      cb.onNoiseEvent?.(-4.72, 9.2, 10, 0);
    },
  });

  // Security Keypad beside Main Entrance
  const keypadGroup = trackMesh(new THREE.Group());
  keypadGroup.position.set(1.55, 1.35, 20.48);
  const keypadPlate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.08), rustMetalMat);
  const keypadLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.06, 0.09),
    mission.hasFlag('security_unlocked') ? indicatorOnMat : indicatorOffMat
  );
  keypadLed.position.set(0, 0.1, -0.01);
  keypadGroup.add(keypadPlate, keypadLed);
  scene.add(keypadGroup);
  interactables.push({
    id: 'mech_main_keypad',
    kind: 'inspect',
    label: '[E] Main Entrance Security Lock',
    object: keypadGroup,
    worldPos: new THREE.Vector3(1.55, 1.35, 20.48),
    onInteract: () => {
      if (mission.hasFlag('security_unlocked')) {
        cb.onToast('UNLOCKED', 'Security mechanism disarmed. Unlock the Main Door!');
        return;
      }
      if (!mission.hasFlag('panel_repaired')) {
        audio.playLockedRattle();
        cb.onToast('NO POWER', 'Repair the Grand Hall electricity panel with a fuse first.');
        return;
      }
      cb.onOpenKeypad({
        id: 'main_security',
        title: 'MAIN ENTRANCE SECURITY LOCK',
        hint: mission.hasItem('security_diary')
          ? `Diary Code: ${MAIN_SECURITY_CODE}`
          : 'Hint: Find the Warden’s Security Diary in the 2F Haunted Library.',
        expectedCode: MAIN_SECURITY_CODE,
        onSuccess: () => {
          mission.setFlag('security_unlocked');
          keypadLed.material = indicatorOnMat;
          audio.playCheckpointSave();
          cb.onCheckpoint?.();
          cb.onToast('SECURITY DISARMED', 'The Main Entrance electronic lock is open!');
        },
      });
    },
  });

  // Heavy Main Entrance Escape Door (south wall of Main Church leading to snowy forest)
  const mainDoorPivot = trackMesh(new THREE.Group());
  mainDoorPivot.position.set(-0.7, 0, 20.68);
  const mainDoorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.55, 0.14), darkWoodMat);
  mainDoorLeaf.position.set(0.7, 1.28, 0);
  const mainDoorBar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.09, 0.2), rustMetalMat);
  mainDoorBar.position.set(0.7, 1.2, -0.05);
  const mainExitLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 8, 8),
    mission.hasFlag('security_unlocked') ? indicatorOnMat : indicatorOffMat
  );
  mainExitLed.position.set(0.7, 2.65, -0.08);
  mainDoorPivot.add(mainDoorLeaf, mainDoorBar, mainExitLed);
  scene.add(mainDoorPivot);
  interactables.push({
    id: 'exit_main_door',
    kind: 'door',
    label: '[E] Escape: Main Entrance Door',
    object: mainDoorLeaf,
    worldPos: new THREE.Vector3(0, 1.35, 20.6),
    onInteract: () => {
      const missing: string[] = [];
      if (!mission.hasItem('main_door_key')) missing.push('Main Door Key');
      if (!mission.hasItem('main_door_handle')) missing.push('Missing Door Handle');
      if (!mission.hasFlag('security_unlocked')) missing.push('Security Code Lock');
      if (missing.length > 0) {
        audio.playLockedRattle();
        cb.onToast('MAIN DOOR LOCKED', `Missing: ${missing.join(', ')}`);
        return;
      }
      audio.playDoorOpen(false);
      gsap.to(mainDoorPivot.rotation, { y: -Math.PI * 0.62, duration: 1.4, ease: 'power2.inOut' });
      cb.onTriggerEnding('main_door');
    },
  });

  // ── 3. ROUTE 2 MECHANISMS: Maintenance Pipe Valve, Elevator Console, Escape Hatch ──
  const valveGroup = trackMesh(new THREE.Group());
  valveGroup.position.set(-2.1, -2.1, 6.8);
  const pipeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.9, 12), rustMetalMat);
  const valveWheel = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.036, 8, 16),
    new THREE.MeshStandardMaterial({ color: '#7a2c24', roughness: 0.6, metalness: 0.5 })
  );
  valveWheel.position.set(0.24, 0, 0);
  valveWheel.rotation.y = Math.PI / 2;
  valveGroup.add(pipeBody, valveWheel);
  scene.add(valveGroup);
  interactables.push({
    id: 'mech_pipe_valve',
    kind: 'inspect',
    label: '[E] Open Blocked Maintenance Pipe (Needs Wrench)',
    object: valveGroup,
    worldPos: new THREE.Vector3(-2.1, -2.1, 6.8),
    onInteract: () => {
      if (mission.hasFlag('pipe_opened')) {
        cb.onToast('PIPE OPEN', 'Grab the Copper Coil dropped beside the pipe.');
        return;
      }
      if (!mission.hasItem('rusty_wrench')) {
        audio.playLockedRattle();
        cb.onToast('VALVE STUCK', 'Find the Rusty Wrench on the Basement Stair Landing.');
        return;
      }
      mission.setFlag('pipe_opened');
      syncConditionalVisibility();
      audio.playDoorOpen(true);
      gsap.to(valveWheel.rotation, { x: Math.PI * 3, duration: 1.1, ease: 'power2.out' });
      cb.onCheckpoint?.();
      cb.onToast('PIPE UNBLOCKED', 'Component 1/3 (Copper Coil) slid out of the pipe!');
      cb.onNoiseEvent?.(-2.1, 6.8, 11, -3.4);
    },
  });

  // Underground Elevator Power Console
  const elevGroup = trackMesh(new THREE.Group());
  elevGroup.position.set(2.2, -2.2, 14.4);
  const elevBox = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.35, 0.42), rustMetalMat);
  const elevLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.08, 0.08),
    mission.hasFlag('elevator_powered') ? indicatorOnMat : indicatorOffMat
  );
  elevLed.position.set(0, 0.42, -0.2);
  elevGroup.add(elevBox, elevLed);
  scene.add(elevGroup);
  interactables.push({
    id: 'mech_elevator_console',
    kind: 'inspect',
    label: '[E] Restore Elevator Power (3 Components)',
    object: elevGroup,
    worldPos: new THREE.Vector3(2.2, -2.2, 14.4),
    onInteract: () => {
      if (mission.hasFlag('elevator_powered')) {
        cb.onToast('ELEVATOR ONLINE', 'Take the red Basement Exit Key from the Prison Block.');
        return;
      }
      const count = ['machine_part_1', 'machine_part_2', 'machine_part_3'].filter((id) =>
        mission.hasItem(id)
      ).length;
      if (count < 3) {
        audio.playLockedRattle();
        cb.onToast('COMPONENTS MISSING', `Installed ${count}/3 machine components.`);
        return;
      }
      mission.setFlag('elevator_powered');
      elevLed.material = indicatorOnMat;
      audio.playBreakerSwitch(true);
      cb.onCheckpoint?.();
      cb.onToast('ELEVATOR POWERED', 'Emergency Basement Exit unlatched — get the red Exit Key!');
      cb.onNoiseEvent?.(2.2, 14.4, 14, -3.4);
    },
  });

  // Basement Tunnel Exit Trigger Beacon (beside existing Basement Escape Hatch)
  const bExitBeacon = trackMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.42, 0.14),
      mission.hasFlag('elevator_powered') ? indicatorOnMat : indicatorOffMat
    )
  );
  bExitBeacon.position.set(-4.82, -2.0, -5.0);
  scene.add(bExitBeacon);
  interactables.push({
    id: 'exit_basement_tunnel',
    kind: 'door',
    label: '[E] Activate Basement Emergency Tunnel Exit',
    object: bExitBeacon,
    worldPos: new THREE.Vector3(-4.82, -2.0, -5.0),
    onInteract: () => {
      const missing: string[] = [];
      if (!mission.hasFlag('elevator_powered')) missing.push('Elevator Power');
      if (!mission.hasItem('basement_exit_key')) missing.push('Basement Exit Key');
      if (missing.length > 0) {
        audio.playLockedRattle();
        cb.onToast('TUNNEL SEALED', `Requires: ${missing.join(', ')}`);
        return;
      }
      audio.playDoorOpen(true);
      cb.onTriggerEnding('basement');
    },
  });

  // ── 4. ROUTE 3 MECHANISMS: Attic Wooden Puzzle Chest, Rope Hoist, Rooftop Hatch ──
  const chestGroup = trackMesh(new THREE.Group());
  chestGroup.position.set(-2.4, 7.2, -8.6);
  const chestBase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.56, 0.58), darkWoodMat);
  chestBase.position.y = 0.28;
  const chestLidPivot = new THREE.Group();
  chestLidPivot.position.set(0, 0.56, -0.29);
  const chestLid = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.18, 0.62), darkWoodMat);
  chestLid.position.set(0, 0.08, 0.29);
  chestLidPivot.add(chestLid);
  if (mission.hasFlag('attic_chest_solved')) {
    chestLidPivot.rotation.x = -1.25;
  }
  const chestLock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.08), rustMetalMat);
  chestLock.position.set(0, 0.5, 0.3);
  chestGroup.add(chestBase, chestLidPivot, chestLock);
  scene.add(chestGroup);
  interactables.push({
    id: 'mech_attic_chest',
    kind: 'inspect',
    label: '[E] Attic Wooden Puzzle Chest (3 Symbols)',
    object: chestGroup,
    worldPos: new THREE.Vector3(-2.4, 7.7, -8.6),
    onInteract: () => {
      if (mission.hasFlag('attic_chest_solved')) {
        cb.onToast('CHEST OPEN', 'Take the red Rooftop Exit Key inside.');
        return;
      }
      const symCount = ['symbol_moon', 'symbol_cross', 'symbol_sun'].filter((id) =>
        mission.hasItem(id)
      ).length;
      if (symCount < 3) {
        audio.playLockedRattle();
        cb.onToast('SYMBOLS MISSING', `Place all 3 symbols (${symCount}/3 found).`);
        return;
      }
      cb.onOpenKeypad({
        id: 'attic_chest',
        title: 'ATTIC SYMBOL COMBINATION LOCK',
        hint: `All 3 symbols seated! Hint: the frozen 2F Grandfather Clock reads 3:17 (${ATTIC_CHEST_CODE}).`,
        expectedCode: ATTIC_CHEST_CODE,
        onSuccess: () => {
          mission.setFlag('attic_chest_solved');
          syncConditionalVisibility();
          gsap.to(chestLidPivot.rotation, { x: -1.25, duration: 0.9, ease: 'power2.out' });
          audio.playCheckpointSave();
          cb.onCheckpoint?.();
          cb.onToast('CHEST UNLOCKED', 'The red Rooftop Exit Key is revealed inside!');
        },
      });
    },
  });

  // Attic Window Rope Hoist Mechanism
  const hoistGroup = trackMesh(new THREE.Group());
  hoistGroup.position.set(1.6, 8.2, -11.4);
  const pulley = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, 8, 16), rustMetalMat);
  const hoistLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 8, 8),
    mission.hasFlag('window_repaired') ? indicatorOnMat : indicatorOffMat
  );
  hoistLed.position.set(0, 0.25, 0.08);
  hoistGroup.add(pulley, hoistLed);
  scene.add(hoistGroup);
  interactables.push({
    id: 'mech_attic_hoist',
    kind: 'inspect',
    label: '[E] Repair Attic Window Rope Mechanism',
    object: hoistGroup,
    worldPos: new THREE.Vector3(1.6, 8.2, -11.4),
    onInteract: () => {
      if (mission.hasFlag('window_repaired')) {
        cb.onToast('MECHANISM REPAIRED', 'The rooftop escape hatch rope is rigged.');
        return;
      }
      if (!mission.hasItem('attic_rope')) {
        audio.playLockedRattle();
        cb.onToast('MISSING ROPE', 'Find the Heavy Escape Rope in the Hospital Corridor.');
        return;
      }
      mission.setFlag('window_repaired');
      hoistLed.material = indicatorOnMat;
      audio.playDoorOpen(false);
      gsap.to(pulley.rotation, { z: Math.PI * 2, duration: 1.0, ease: 'power2.out' });
      cb.onCheckpoint?.();
      cb.onToast('ROPE RIGGED', 'Attic escape hatch mechanism is ready!');
    },
  });

  // Attic Rooftop Escape Hatch Lever
  const atticExitBeacon = trackMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.34, 0.14),
      mission.hasFlag('window_repaired') ? indicatorOnMat : indicatorOffMat
    )
  );
  atticExitBeacon.position.set(-0.9, 8.2, -11.5);
  scene.add(atticExitBeacon);
  interactables.push({
    id: 'exit_attic_rooftop',
    kind: 'door',
    label: '[E] Escape: Rooftop Hatch',
    object: atticExitBeacon,
    worldPos: new THREE.Vector3(-0.9, 8.2, -11.5),
    onInteract: () => {
      const missing: string[] = [];
      if (!mission.hasFlag('window_repaired')) missing.push('Repaired Rope Hoist');
      if (!mission.hasItem('rooftop_exit_key')) missing.push('Rooftop Exit Key');
      if (missing.length > 0) {
        audio.playLockedRattle();
        cb.onToast('ROOFTOP SEALED', `Requires: ${missing.join(', ')}`);
        return;
      }
      audio.playDoorOpen(false);
      cb.onTriggerEnding('attic');
    },
  });

  return {
    glowingItems,
    update: (elapsed: number) => {
      updateGlowingCollectibles(glowingItems, elapsed);
    },
    syncFromMission: () => {
      syncConditionalVisibility();
      panelLed.material = mission.hasFlag('panel_repaired') ? indicatorOnMat : indicatorOffMat;
      keypadLed.material = mission.hasFlag('security_unlocked') ? indicatorOnMat : indicatorOffMat;
      mainExitLed.material = mission.hasFlag('security_unlocked') ? indicatorOnMat : indicatorOffMat;
      elevLed.material = mission.hasFlag('elevator_powered') ? indicatorOnMat : indicatorOffMat;
      bExitBeacon.material = mission.hasFlag('elevator_powered') ? indicatorOnMat : indicatorOffMat;
      hoistLed.material = mission.hasFlag('window_repaired') ? indicatorOnMat : indicatorOffMat;
      atticExitBeacon.material = mission.hasFlag('window_repaired') ? indicatorOnMat : indicatorOffMat;
      if (mission.hasFlag('attic_chest_solved')) {
        chestLidPivot.rotation.x = -1.25;
      }
    },
    dispose: () => {
      for (const h of glowingItems) h.dispose();
      for (const obj of createdObjects) {
        obj.traverse((child) => {
          if ((child as THREE.Mesh).geometry) (child as THREE.Mesh).geometry.dispose();
        });
        scene.remove(obj);
      }
      for (const m of createdMats) m.dispose();
    },
  };
}
