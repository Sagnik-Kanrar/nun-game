export type SpecificFloorId = 'ground' | 'upper' | 'attic' | 'basement';
export type FloorFilterId = SpecificFloorId | 'all';

export type RoomCategory =
  | 'hall'
  | 'living'
  | 'dining'
  | 'kitchen'
  | 'library'
  | 'storage'
  | 'staircase'
  | 'secret'
  | 'bedroom'
  | 'bathroom'
  | 'corridor'
  | 'attic'
  | 'prison'
  | 'ritual'
  | 'boiler'
  | 'lab'
  | 'torture'
  | 'tunnel'
  | 'vault'
  | 'escape';

export type FurnitureType =
  | 'grand_stair'
  | 'spiral_stair'
  | 'chandelier'
  | 'fireplace'
  | 'sofa'
  | 'armchair'
  | 'coffee_table'
  | 'dining_table'
  | 'chair'
  | 'bookshelf'
  | 'desk'
  | 'kitchen_counter'
  | 'stove'
  | 'bed_four_poster'
  | 'bed_single'
  | 'crib'
  | 'bathtub'
  | 'crate'
  | 'barrel'
  | 'prison_bars'
  | 'ritual_circle'
  | 'altar'
  | 'boiler'
  | 'pipe_rack'
  | 'lab_table'
  | 'torture_rack'
  | 'cage'
  | 'vault_safe'
  | 'pillar'
  | 'wardrobe';

export interface FurnitureItem {
  type: FurnitureType;
  /** Local offset relative to room center [x, y, z] */
  position: [number, number, number];
  rotationY?: number;
  scale?: [number, number, number];
}

export interface DoorDef {
  id: string;
  toRoomId: string;
  /** World-space X, Z relative to room center */
  localPosition: [number, number];
  rotationY: number;
  width?: number;
  lockedByDefault?: boolean;
  requiredKey?: string;
  isSecret?: boolean;
  isIron?: boolean;
}

export interface RoomItemDef {
  id: string;
  name: string;
  kind: 'key' | 'clue' | 'tool' | 'relic';
}

export interface MansionRoomDef {
  id: string;
  name: string;
  floor: SpecificFloorId;
  category: RoomCategory;
  /** World-space center (x, z) and dimensions (width, depth) */
  bounds: {
    x: number;
    z: number;
    width: number;
    depth: number;
  };
  floorY: number;
  height: number;
  description: string;
  dangerZone?: boolean;
  isSecret?: boolean;
  lockedByDefault?: boolean;
  requiredKey?: string;
  checkpointId?: number;
  items: RoomItemDef[];
  connections: string[];
  doors: DoorDef[];
  furniture: FurnitureItem[];
  damagedWalls?: ('north' | 'south' | 'east' | 'west')[];
  hasWater?: boolean;
  /** Optional custom light tint override */
  lightColor?: string;
}

export interface CheckpointDef {
  id: number;
  name: string;
  roomId: string;
  floor: SpecificFloorId;
  objective: string;
  requiredItems: string[];
}

export type CheckpointStatus = 'completed' | 'active' | 'danger' | 'undiscovered';

export interface PlayerTrackingState {
  currentRoomId: string;
  worldPosition: [number, number, number];
  yaw: number;
  discoveredRoomIds: string[];
  unlockedRoomIds: string[];
  unlockedDoorIds: string[];
  collectedItemIds: string[];
  completedCheckpointIds: number[];
  activeCheckpointId: number;
  selectedDestinationRoomId: string | null;
}

/**
 * Public integration interface for connecting the 3D Haunted Mansion Map
 * to the live first-person horror game loop.
 */
export interface MansionMapBridge {
  /** Update player's live 3D position and facing yaw (radians). Automatically resolves current room & discovery. */
  syncPlayerPosition: (worldX: number, worldY: number, worldZ: number, yaw: number) => void;
  /** Explicitly mark a room as discovered. */
  discoverRoom: (roomId: string) => void;
  /** Unlock a locked room or door (e.g., when player uses a key). */
  unlockRoom: (roomId: string) => void;
  unlockDoor: (doorId: string) => void;
  /** Record a collected item by ID. */
  collectItem: (itemId: string) => void;
  /** Mark a checkpoint (1..8) as completed and advance the active objective. */
  completeCheckpoint: (checkpointId: number) => void;
  /** Read current snapshot of player tracking state. */
  getState: () => PlayerTrackingState;
}
