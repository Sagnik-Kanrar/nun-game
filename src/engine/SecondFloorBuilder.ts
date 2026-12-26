import * as THREE from 'three';
import type { EscapeMapDef } from '../types/map';
import type { PowerLightEntry } from './BasementBuilder';
import type { AABB2D, InteractableTarget } from './FirstPersonController';
import type { SpatialAudio } from './SpatialAudio';
import { createSecondFloorMaterials } from './secondFloor/materials';
import { createSecondFloorPuzzleState } from './secondFloor/puzzleState';
import {
  buildChildrensBedroom,
  buildGothicChapel,
  buildHauntedLibrary,
  buildMasterBedroom,
  buildMedicalRoom,
  buildNunSecretRoom,
  type SecondFloorBuildContext,
  type SecondFloorCallbacks,
} from './secondFloor/roomBuilders';
import { createSecondFloorTextures } from './secondFloor/textures';

export type { SecondFloorCallbacks } from './secondFloor/roomBuilders';

export interface SecondFloorRuntime {
  update: (t: number, dt: number, playerPos?: THREE.Vector3) => void;
}

/**
 * Orchestrates the modular 6-room Haunted 2nd Floor architecture, PBR materials,
 * flickering lighting, environmental effects, secret sliding portrait partition,
 * and interconnected 6-room puzzle progression.
 */
export function buildHauntedSecondFloor(
  scene: THREE.Scene,
  map: EscapeMapDef,
  colliders: AABB2D[],
  interactables: InteractableTarget[],
  powerLights: PowerLightEntry[],
  callbacks: SecondFloorCallbacks,
  audio?: SpatialAudio,
  maxAnisotropy = 4
): SecondFloorRuntime | null {
  if (!map.rooms.some((r) => r.id === '2f_nursery' || r.id === '2f_gallery_hall')) return null;

  const textures = createSecondFloorTextures(maxAnisotropy);
  const mats = createSecondFloorMaterials(textures);
  const state = createSecondFloorPuzzleState();

  const ctx: SecondFloorBuildContext = {
    scene,
    FY: 3.6,
    mats,
    colliders,
    interactables,
    powerLights,
    audio,
    state,
    callbacks,
    candleFlames: [],
    candleLights: [],
    swayingObjects: [],
    dollHeads: [],
    onUpdateCallbacks: [],
  };

  // Build all 6 redesigned interconnected rooms
  buildHauntedLibrary(ctx);
  buildMedicalRoom(ctx);
  buildChildrensBedroom(ctx);
  buildMasterBedroom(ctx);
  const { unsealSecretRoom } = buildNunSecretRoom(ctx);
  buildGothicChapel(ctx, unsealSecretRoom);

  return {
    update: (t: number, dt: number, playerPos?: THREE.Vector3) => {
      // Animate flickering candle flames
      ctx.candleFlames.forEach((fl, idx) => {
        const s = 0.85 + Math.sin(t * 14 + idx * 2.1) * 0.2;
        fl.scale.set(1, s, 1);
      });
      ctx.candleLights.forEach((cl, idx) => {
        cl.intensity = 0.68 + Math.sin(t * 10 + idx * 2.9) * 0.12;
      });

      // Animate rocking cradle & swaying chapel incense censer
      for (const sw of ctx.swayingObjects) {
        sw.obj.rotation.z = sw.baseRotZ + Math.sin(t * sw.speed + sw.phase) * sw.amp;
      }

      // Eerie nursery porcelain doll head tracking when player is on 2F nearby
      if (playerPos) {
        for (const d of ctx.dollHeads) {
          const dist = playerPos.distanceTo(d.worldPos);
          if (dist < 6.5 && Math.abs(playerPos.y - 1.68 - ctx.FY) < 1.8) {
            d.head.lookAt(playerPos.x, d.worldPos.y, playerPos.z);
          }
        }
      }

      // Per-room interactive animations (secret drawer, music box lid, sliding portrait wall)
      for (const fn of ctx.onUpdateCallbacks) {
        fn(t, dt);
      }
    },
  };
}
