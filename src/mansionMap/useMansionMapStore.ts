import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ALL_MAPS } from '../maps';
import { adaptEscapeMapTo3D, type AdaptedMapData } from './mapAdapter';
import type {
  FloorFilterId,
  MansionMapBridge,
  PlayerTrackingState,
} from './types';

export function getAdaptedMapById(mapId: string): AdaptedMapData {
  const def = ALL_MAPS.find((m) => m.id === mapId) ?? ALL_MAPS[0];
  return adaptEscapeMapTo3D(def);
}

export interface CameraFocusRequest {
  target: [number, number, number];
  position?: [number, number, number];
  nonce: number;
}

interface MansionMapStoreState extends PlayerTrackingState {
  activeMapId: string;
  activeFloor: FloorFilterId;
  selectedRoomId: string | null;
  hoveredRoomId: string | null;
  basementTopDown: boolean;
  showSecretPassages: boolean;
  cameraFocus: CameraFocusRequest | null;
  zoomStep: { delta: number; nonce: number } | null;

  // UI Actions
  setActiveMapId: (mapId: string) => void;
  setActiveFloor: (floor: FloorFilterId) => void;
  selectRoom: (roomId: string | null) => void;
  hoverRoom: (roomId: string | null) => void;
  setBasementTopDown: (topDown: boolean) => void;
  setShowSecretPassages: (show: boolean) => void;
  focusOnRoom: (roomId: string) => void;
  focusOnPoint: (target: [number, number, number], position?: [number, number, number]) => void;
  requestZoom: (delta: number) => void;
  setDestinationRoom: (roomId: string | null) => void;
  resetMapDiscovery: () => void;

  // Game-state bridge actions
  syncPlayerPosition: (worldX: number, worldY: number, worldZ: number, yaw: number) => void;
  discoverRoom: (roomId: string) => void;
  unlockRoom: (roomId: string) => void;
  unlockDoor: (doorId: string) => void;
  collectItem: (itemId: string) => void;
  completeCheckpoint: (checkpointId: number) => void;
}

const DEFAULT_ADAPTED = getAdaptedMapById('convent-haunted-sanctum');
const INITIAL_DISCOVERED = DEFAULT_ADAPTED.rooms.map((r) => r.id);
const INITIAL_UNLOCKED_ROOMS = DEFAULT_ADAPTED.rooms.filter((r) => !r.lockedByDefault).map((r) => r.id);

const INITIAL_TRACKING: PlayerTrackingState = {
  currentRoomId: DEFAULT_ADAPTED.spawnRoomId,
  worldPosition: [0, 0, 14.2],
  yaw: 0,
  discoveredRoomIds: INITIAL_DISCOVERED,
  unlockedRoomIds: INITIAL_UNLOCKED_ROOMS,
  unlockedDoorIds: [],
  collectedItemIds: ['item-flashlight'],
  completedCheckpointIds: [],
  activeCheckpointId: 1,
  selectedDestinationRoomId: DEFAULT_ADAPTED.rooms[DEFAULT_ADAPTED.rooms.length - 1]?.id ?? null,
};

export const useMansionMapStore = create<MansionMapStoreState>()(
  persist(
    (set, get) => ({
      ...INITIAL_TRACKING,
      activeMapId: 'convent-haunted-sanctum',
      activeFloor: 'all',
      selectedRoomId: DEFAULT_ADAPTED.spawnRoomId,
      hoveredRoomId: null,
      basementTopDown: false,
      showSecretPassages: true,
      cameraFocus: null,
      zoomStep: null,

      setActiveMapId: (mapId) => {
        const adapted = getAdaptedMapById(mapId);
        const def = ALL_MAPS.find((m) => m.id === mapId) ?? ALL_MAPS[0];
        const allRoomIds = adapted.rooms.map((r) => r.id);
        const unlockedIds = adapted.rooms.filter((r) => !r.lockedByDefault).map((r) => r.id);
        set({
          activeMapId: def.id,
          activeFloor: 'all',
          selectedRoomId: adapted.spawnRoomId,
          currentRoomId: adapted.spawnRoomId,
          worldPosition: [def.spawn.x, def.spawn.y - 1.68, def.spawn.z],
          yaw: def.spawn.yaw,
          discoveredRoomIds: allRoomIds,
          unlockedRoomIds: unlockedIds,
          activeCheckpointId: 1,
          selectedDestinationRoomId: adapted.rooms[adapted.rooms.length - 1]?.id ?? null,
        });
      },

      setActiveFloor: (floor) =>
        set((state) => ({
          activeFloor: floor,
          basementTopDown: floor === 'basement' ? state.basementTopDown : false,
        })),

      selectRoom: (roomId) => set({ selectedRoomId: roomId }),

      hoverRoom: (roomId) => set({ hoveredRoomId: roomId }),

      setBasementTopDown: (topDown) => set({ basementTopDown: topDown }),

      setShowSecretPassages: (show) => set({ showSecretPassages: show }),

      focusOnRoom: (roomId) => {
        const adapted = getAdaptedMapById(get().activeMapId);
        const room = adapted.roomById[roomId];
        if (!room) return;
        const target: [number, number, number] = [room.bounds.x, room.floorY + 1.0, room.bounds.z];
        const position: [number, number, number] = [
          room.bounds.x + Math.max(8, room.bounds.width * 0.9),
          room.floorY + 11,
          room.bounds.z + Math.max(9, room.bounds.depth * 0.95),
        ];
        set({
          activeFloor: room.floor,
          selectedRoomId: roomId,
          cameraFocus: { target, position, nonce: Date.now() + Math.random() },
        });
      },

      focusOnPoint: (target, position) =>
        set({
          cameraFocus: { target, position, nonce: Date.now() + Math.random() },
        }),

      requestZoom: (delta) =>
        set({
          zoomStep: { delta, nonce: Date.now() + Math.random() },
        }),

      setDestinationRoom: (roomId) => set({ selectedDestinationRoomId: roomId }),

      resetMapDiscovery: () => {
        const state = get();
        const adapted = getAdaptedMapById(state.activeMapId);
        const def = ALL_MAPS.find((m) => m.id === state.activeMapId) ?? ALL_MAPS[0];
        set({
          currentRoomId: adapted.spawnRoomId,
          worldPosition: [def.spawn.x, def.spawn.y - 1.68, def.spawn.z],
          yaw: def.spawn.yaw,
          discoveredRoomIds: adapted.rooms.map((r) => r.id),
          unlockedRoomIds: adapted.rooms.filter((r) => !r.lockedByDefault).map((r) => r.id),
          unlockedDoorIds: [],
          collectedItemIds: ['item-flashlight'],
          completedCheckpointIds: [],
          activeCheckpointId: 1,
          activeFloor: 'all',
          selectedRoomId: adapted.spawnRoomId,
          selectedDestinationRoomId: adapted.rooms[adapted.rooms.length - 1]?.id ?? null,
          basementTopDown: false,
        });
      },

      syncPlayerPosition: (worldX, worldY, worldZ, yaw) => {
        const adapted = getAdaptedMapById(get().activeMapId);
        let resolvedId: string | null = null;
        let bestDist = Infinity;
        for (const r of adapted.rooms) {
          const dy = Math.abs(worldY - r.floorY);
          if (dy > 3.0) continue;
          const d = Math.hypot(worldX - r.bounds.x, worldZ - r.bounds.z) + dy * 2;
          if (d < bestDist) {
            bestDist = d;
            resolvedId = r.id;
          }
        }
        set((state) => {
          const nextRoomId = resolvedId ?? state.currentRoomId;
          const alreadyDiscovered = state.discoveredRoomIds.includes(nextRoomId);
          return {
            worldPosition: [worldX, worldY, worldZ],
            yaw,
            currentRoomId: nextRoomId,
            discoveredRoomIds: alreadyDiscovered
              ? state.discoveredRoomIds
              : [...state.discoveredRoomIds, nextRoomId],
          };
        });
      },

      discoverRoom: (roomId) =>
        set((state) =>
          state.discoveredRoomIds.includes(roomId)
            ? state
            : { discoveredRoomIds: [...state.discoveredRoomIds, roomId] }
        ),

      unlockRoom: (roomId) =>
        set((state) => ({
          unlockedRoomIds: state.unlockedRoomIds.includes(roomId)
            ? state.unlockedRoomIds
            : [...state.unlockedRoomIds, roomId],
          discoveredRoomIds: state.discoveredRoomIds.includes(roomId)
            ? state.discoveredRoomIds
            : [...state.discoveredRoomIds, roomId],
        })),

      unlockDoor: (doorId) =>
        set((state) =>
          state.unlockedDoorIds.includes(doorId)
            ? state
            : { unlockedDoorIds: [...state.unlockedDoorIds, doorId] }
        ),

      collectItem: (itemId) =>
        set((state) =>
          state.collectedItemIds.includes(itemId)
            ? state
            : { collectedItemIds: [...state.collectedItemIds, itemId] }
        ),

      completeCheckpoint: (checkpointId) =>
        set((state) => {
          const adapted = getAdaptedMapById(state.activeMapId);
          const completed = state.completedCheckpointIds.includes(checkpointId)
            ? state.completedCheckpointIds
            : [...state.completedCheckpointIds, checkpointId];
          const nextCp = adapted.checkpoints.find((cp) => !completed.includes(cp.id))?.id ?? checkpointId;
          const cpDef = adapted.checkpoints.find((cp) => cp.id === checkpointId);
          const nextDest = adapted.checkpoints.find((cp) => cp.id === nextCp)?.roomId ?? state.selectedDestinationRoomId;
          return {
            completedCheckpointIds: completed,
            activeCheckpointId: nextCp,
            selectedDestinationRoomId: nextDest,
            discoveredRoomIds:
              cpDef && !state.discoveredRoomIds.includes(cpDef.roomId)
                ? [...state.discoveredRoomIds, cpDef.roomId]
                : state.discoveredRoomIds,
          };
        }),
    }),
    {
      name: 'evil-nun-mansion-map-v2',
      partialize: (state) => ({
        currentRoomId: state.currentRoomId,
        worldPosition: state.worldPosition,
        yaw: state.yaw,
        discoveredRoomIds: state.discoveredRoomIds,
        unlockedRoomIds: state.unlockedRoomIds,
        unlockedDoorIds: state.unlockedDoorIds,
        collectedItemIds: state.collectedItemIds,
        completedCheckpointIds: state.completedCheckpointIds,
        activeCheckpointId: state.activeCheckpointId,
        selectedDestinationRoomId: state.selectedDestinationRoomId,
      }),
    }
  )
);

/**
 * Singleton bridge object for external game engines or non-React scripts
 * to push live player coordinates & events into the 3D Mansion Map.
 */
export const mansionMapBridge: MansionMapBridge = {
  syncPlayerPosition: (x, y, z, yaw) => useMansionMapStore.getState().syncPlayerPosition(x, y, z, yaw),
  discoverRoom: (roomId) => useMansionMapStore.getState().discoverRoom(roomId),
  unlockRoom: (roomId) => useMansionMapStore.getState().unlockRoom(roomId),
  unlockDoor: (doorId) => useMansionMapStore.getState().unlockDoor(doorId),
  collectItem: (itemId) => useMansionMapStore.getState().collectItem(itemId),
  completeCheckpoint: (checkpointId) => useMansionMapStore.getState().completeCheckpoint(checkpointId),
  getState: () => {
    const s = useMansionMapStore.getState();
    return {
      currentRoomId: s.currentRoomId,
      worldPosition: s.worldPosition,
      yaw: s.yaw,
      discoveredRoomIds: s.discoveredRoomIds,
      unlockedRoomIds: s.unlockedRoomIds,
      unlockedDoorIds: s.unlockedDoorIds,
      collectedItemIds: s.collectedItemIds,
      completedCheckpointIds: s.completedCheckpointIds,
      activeCheckpointId: s.activeCheckpointId,
      selectedDestinationRoomId: s.selectedDestinationRoomId,
    };
  },
};
