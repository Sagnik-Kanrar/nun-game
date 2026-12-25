# EVIL NUN: THE HAUNTED MANSION – 3D Map Integration Guide

## 1. Architecture Overview

The 3D Haunted Mansion Map is built with **React, TypeScript, Three.js, React Three Fiber, Drei, Zustand, and Tailwind CSS** under `src/mansionMap/`:

- `src/mansionMap/types.ts` — Core TypeScript interfaces (`MansionRoomDef`, `CheckpointDef`, `PlayerTrackingState`, `MansionMapBridge`).
- `src/mansionMap/mansionData.ts` — Architectural definitions for all **4 floors** and **31 rooms**, **8 checkpoints**, `resolveRoomAtPosition()`, and `findRoomPath()` (BFS shortest-path navigation).
- `src/mansionMap/useMansionMapStore.ts` — Persistent Zustand store (`evil-nun-mansion-map-v1` in `localStorage`) and singleton `mansionMapBridge`.
- `src/mansionMap/components/FurnitureMeshes.tsx` — Modular 3D gothic furniture & basement props.
- `src/mansionMap/components/RoomModule.tsx` — Reusable 3D room component (floors, walls, damaged walls, doors, lighting, selection outlines, badges).
- `src/mansionMap/components/CameraRig.tsx` — OrbitControls + WASD/QE/RF keyboard controls + touch pinch/pan + smooth room focus + anti-clipping bounds.
- `src/mansionMap/components/NavigationAndMarkers.tsx` — Dynamic `PlayerBeacon`, `CheckpointBeacons`, and animated `NavigationPathLine`.
- `src/mansionMap/components/MansionScene3D.tsx` — R3F `<Canvas>` scene, lighting, fog, and floor filtering.
- `src/mansionMap/HauntedMansionMap.tsx` — Full-screen horror UI overlay (Floor selector, Basement Top-Down/3D toggle, Objective Tracker, Room Info Panel, Zoom Controls, Legend).

## 2. Connecting to the Live Game Loop

Import `mansionMapBridge` from `src/mansionMap/useMansionMapStore` and call its methods from your first-person controller or game event handlers:

```ts
import { mansionMapBridge } from './mansionMap/useMansionMapStore';

// Inside your frame / HUD tick (e.g., 10 Hz):
mansionMapBridge.syncPlayerPosition(player.x, player.y, player.z, playerYaw);

// When unlocking a door or room:
mansionMapBridge.unlockRoom('ground-basement-entry');
mansionMapBridge.unlockDoor('door-stair-base');

// When collecting a key or clue:
mansionMapBridge.collectItem('item-basement-key');

// When reaching a checkpoint (1..8):
mansionMapBridge.completeCheckpoint(4);
```

## 3. Adding New Rooms

Append a new `MansionRoomDef` entry to `MANSION_ROOMS` in `src/mansionMap/mansionData.ts` with its `bounds` (`x, z, width, depth`), `floorY`, `connections`, `doors`, and `furniture` array. Both the 3D scene and the BFS navigation pathfinder pick it up automatically.
