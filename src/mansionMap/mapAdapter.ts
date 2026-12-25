import type { EscapeMapDef, RoomDef } from '../types/map';
import type { CheckpointDef, MansionRoomDef, SpecificFloorId } from './types';

function inferFloor(room: RoomDef): SpecificFloorId {
  const fy = room.floorY ?? 0;
  if (fy < -0.5) return 'basement';
  if (fy >= 6.0) return 'attic';
  if (fy >= 1.5) return 'upper';
  return 'ground';
}

function inferCategory(room: RoomDef): MansionRoomDef['category'] {
  const n = room.name.toLowerCase();
  if (n.includes('prison') || n.includes('cell')) return 'prison';
  if (n.includes('ritual') || n.includes('church') || n.includes('sanctum')) return 'ritual';
  if (n.includes('tunnel')) return 'tunnel';
  if (n.includes('kitchen')) return 'kitchen';
  if (n.includes('dining')) return 'dining';
  if (n.includes('attic')) return 'attic';
  if (n.includes('bedroom') || n.includes('suite')) return 'bedroom';
  if (n.includes('library') || n.includes('study')) return 'library';
  if (n.includes('escape') || n.includes('exit')) return 'escape';
  if (n.includes('lab')) return 'lab';
  if (n.includes('corridor') || n.includes('hall')) return 'corridor';
  return 'hall';
}

function roomsOverlapOrTouch(a: RoomDef, b: RoomDef): boolean {
  const ay = a.floorY ?? 0;
  const by = b.floorY ?? 0;
  if (Math.abs(ay - by) > 4.2) return false;
  const margin = 0.6;
  const axMin = a.x - a.width / 2 - margin;
  const axMax = a.x + a.width / 2 + margin;
  const azMin = a.z - a.depth / 2 - margin;
  const azMax = a.z + a.depth / 2 + margin;

  const bxMin = b.x - b.width / 2;
  const bxMax = b.x + b.width / 2;
  const bzMin = b.z - b.depth / 2;
  const bzMax = b.z + b.depth / 2;

  return axMin <= bxMax && axMax >= bxMin && azMin <= bzMax && azMax >= bzMin;
}

export interface AdaptedMapData {
  rooms: MansionRoomDef[];
  roomById: Record<string, MansionRoomDef>;
  checkpoints: CheckpointDef[];
  availableFloors: SpecificFloorId[];
  spawnRoomId: string;
  patrolRoute: [number, number, number][];
  hidingSpots: Array<{ x: number; y: number; z: number; floor: SpecificFloorId }>;
  escapePoints: Array<{ x: number; y: number; z: number; floor: SpecificFloorId; label: string }>;
}

/**
 * Converts a playable EscapeMapDef (from src/maps/) into the exact 3D Escape Map
 * representation so the map shown in the UI matches the playable 3D world 1:1.
 */
export function adaptEscapeMapTo3D(map: EscapeMapDef): AdaptedMapData {
  const floorsSet = new Set<SpecificFloorId>();

  const rooms: MansionRoomDef[] = map.rooms.map((r, idx) => {
    const floor = inferFloor(r);
    floorsSet.add(floor);
    const fy = r.floorY ?? 0;

    // Find connected rooms (touching bounds on same floor OR connected by walkable stairs)
    const connections: string[] = [];
    for (const other of map.rooms) {
      if (other.id !== r.id && roomsOverlapOrTouch(r, other)) {
        connections.push(other.id);
      }
    }

    // Also connect rooms linked vertically by walkable stair ramps
    for (const w of map.walkables ?? []) {
      const touchesThis =
        r.x + r.width / 2 >= w.minX - 1.0 &&
        r.x - r.width / 2 <= w.maxX + 1.0 &&
        r.z + r.depth / 2 >= w.minZ - 1.0 &&
        r.z - r.depth / 2 <= w.maxZ + 1.0 &&
        (Math.abs(fy - w.yStart) < 1.2 || Math.abs(fy - w.yEnd) < 1.2);
      if (!touchesThis) continue;

      for (const other of map.rooms) {
        if (other.id === r.id || connections.includes(other.id)) continue;
        const ofy = other.floorY ?? 0;
        const otherTouches =
          other.x + other.width / 2 >= w.minX - 1.0 &&
          other.x - other.width / 2 <= w.maxX + 1.0 &&
          other.z + other.depth / 2 >= w.minZ - 1.0 &&
          other.z - other.depth / 2 <= w.maxZ + 1.0 &&
          (Math.abs(ofy - w.yStart) < 1.2 || Math.abs(ofy - w.yEnd) < 1.2);
        if (otherTouches) {
          connections.push(other.id);
        }
      }
    }

    // Map doors belonging to this room's perimeter
    const roomDoors = map.doors
      .filter((d) => {
        const dfy = d.floorY ?? 0;
        if (Math.abs(dfy - fy) > 1.5) return false;
        return (
          Math.abs(d.x - r.x) <= r.width / 2 + 0.6 &&
          Math.abs(d.z - r.z) <= r.depth / 2 + 0.6
        );
      })
      .map((d) => ({
        id: d.id,
        toRoomId: connections[0] ?? r.id,
        localPosition: [d.x - r.x, d.z - r.z] as [number, number],
        rotationY: d.rotY,
        lockedByDefault: Boolean(d.locked),
        requiredKey: d.requiredItem,
        isIron: d.model.includes('bunker') || d.model.includes('blast'),
        isSecret: d.label.toLowerCase().includes('hidden') || d.label.toLowerCase().includes('secret'),
      }));

    // Map items inside this room
    const roomItems = map.items
      .filter((it) => {
        return (
          Math.abs(it.x - r.x) <= r.width / 2 + 0.5 &&
          Math.abs(it.z - r.z) <= r.depth / 2 + 0.5 &&
          Math.abs(it.y - fy) <= 3.0
        );
      })
      .map((it) => ({
        id: it.id,
        name: it.name,
        kind: (it.id.startsWith('battery') ? 'tool' : 'key') as 'key' | 'tool',
      }));

    const lockedDoor = roomDoors.find((d) => d.lockedByDefault);
    const isDanger =
      r.name.toLowerCase().includes('ritual') ||
      r.name.toLowerCase().includes('torture') ||
      r.name.toLowerCase().includes('prison');

    return {
      id: r.id,
      name: r.name,
      floor,
      category: inferCategory(r),
      bounds: {
        x: r.x,
        z: r.z,
        width: r.width,
        depth: r.depth,
      },
      floorY: fy,
      height: r.height,
      description: `${map.name} — ${r.name}. Explore for keys, spare batteries, and hiding spots.`,
      dangerZone: isDanger,
      hasWater: r.name.toLowerCase().includes('tunnel'),
      isSecret: r.name.toLowerCase().includes('hidden') || r.name.toLowerCase().includes('secret'),
      lockedByDefault: Boolean(lockedDoor),
      requiredKey: lockedDoor?.requiredKey,
      checkpointId: idx + 1,
      items: roomItems,
      connections,
      doors: roomDoors,
      furniture: [],
    };
  });

  const roomById = Object.fromEntries(rooms.map((r) => [r.id, r]));

  const checkpoints: CheckpointDef[] = rooms.map((r, i) => ({
    id: i + 1,
    name: `${r.name}`,
    roomId: r.id,
    floor: r.floor,
    objective:
      i === rooms.length - 1
        ? map.escapeObjective
        : `Explore ${r.name} for keys, clues, and batteries.`,
    requiredItems: r.items.map((it) => it.name),
  }));

  // Resolve spawn room
  let spawnRoomId = rooms[0]?.id ?? '';
  let bestDist = Infinity;
  for (const r of rooms) {
    const d = Math.hypot(r.bounds.x - map.spawn.x, r.bounds.z - map.spawn.z);
    if (d < bestDist) {
      bestDist = d;
      spawnRoomId = r.id;
    }
  }

  // Nun patrol route (closed loop across non-spawn ground/main rooms)
  const patrolRooms = rooms.filter((r) => r.id !== spawnRoomId && r.floor === 'ground').slice(0, 5);
  const patrolRoute: [number, number, number][] = patrolRooms.map((r) => [
    r.bounds.x,
    r.floorY + 0.45,
    r.bounds.z,
  ]);
  if (patrolRoute.length > 2) {
    patrolRoute.push(patrolRoute[0]);
  }

  // Hiding spots from props
  const hidingSpots = map.props
    .filter(
      (p) =>
        p.model === 'cabinet_antique' ||
        p.model === 'medical_cabinet' ||
        p.model === 'desk_with_drawers'
    )
    .map((p) => {
      const floor: SpecificFloorId =
        p.y < -0.5 ? 'basement' : p.y >= 6.0 ? 'attic' : p.y >= 1.5 ? 'upper' : 'ground';
      return { x: p.x, y: p.y, z: p.z, floor };
    });

  // Escape points from exit doors
  const escapePoints = map.doors
    .filter((d) => d.isExit)
    .map((d) => {
      const dy = d.floorY ?? 0;
      const floor: SpecificFloorId =
        dy < -0.5 ? 'basement' : dy >= 6.0 ? 'attic' : dy >= 1.5 ? 'upper' : 'ground';
      return { x: d.x, y: dy, z: d.z, floor, label: d.label };
    });

  return {
    rooms,
    roomById,
    checkpoints,
    availableFloors: Array.from(floorsSet),
    spawnRoomId,
    patrolRoute,
    hidingSpots,
    escapePoints,
  };
}
