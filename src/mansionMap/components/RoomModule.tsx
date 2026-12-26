import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { MansionRoomDef } from '../types';
import { FurnitureMesh } from './FurnitureMeshes';

interface RoomModuleProps {
  room: MansionRoomDef;
  isSelected: boolean;
  isHovered: boolean;
  isCurrentPlayerRoom: boolean;
  isDiscovered: boolean;
  isUnlocked: boolean;
  unlockedDoorIds: string[];
  checkpointStatus: 'completed' | 'active' | 'danger' | 'undiscovered' | null;
  cutawayMode: boolean;
  showSecretPassages: boolean;
  onSelect: (roomId: string) => void;
  onDoubleClick: (roomId: string) => void;
  onHover: (roomId: string | null) => void;
}

const SHARED_MATERIALS = {
  woodFloor: new THREE.MeshStandardMaterial({ color: '#2b1b12', roughness: 0.82, metalness: 0.05 }),
  woodFloorUndiscovered: new THREE.MeshStandardMaterial({ color: '#181c24', roughness: 0.9, metalness: 0.04 }),
  stoneFloor: new THREE.MeshStandardMaterial({ color: '#1d2229', roughness: 0.9, metalness: 0.1 }),
  stoneFloorUndiscovered: new THREE.MeshStandardMaterial({ color: '#12161d', roughness: 0.95, metalness: 0.05 }),
  mansionWall: new THREE.MeshStandardMaterial({ color: '#332924', roughness: 0.86, metalness: 0.05 }),
  basementWall: new THREE.MeshStandardMaterial({ color: '#262b33', roughness: 0.9, metalness: 0.12 }),
  secretWall: new THREE.MeshStandardMaterial({
    color: '#3c2d4a',
    roughness: 0.7,
    transparent: true,
    opacity: 0.55,
  }),
  waterSurface: new THREE.MeshStandardMaterial({
    color: '#1d4ed8',
    emissive: '#1e3a8a',
    emissiveIntensity: 0.55,
    roughness: 0.18,
    metalness: 0.35,
    transparent: true,
    opacity: 0.72,
  }),
  doorWood: new THREE.MeshStandardMaterial({ color: '#4c2e1c', roughness: 0.72 }),
  doorIron: new THREE.MeshStandardMaterial({ color: '#2e3440', roughness: 0.45, metalness: 0.8 }),
  doorLocked: new THREE.MeshStandardMaterial({
    color: '#7f1d1d',
    emissive: '#dc2626',
    emissiveIntensity: 0.45,
    roughness: 0.5,
  }),
  doorSecret: new THREE.MeshStandardMaterial({
    color: '#5b21b6',
    emissive: '#7c3aed',
    emissiveIntensity: 0.4,
    transparent: true,
    opacity: 0.75,
  }),
  gothicBeam: new THREE.MeshStandardMaterial({ color: '#241710', roughness: 0.85 }),
  gothicLamp: new THREE.MeshStandardMaterial({ color: '#c99a55', emissive: '#ff9a3c', emissiveIntensity: 1.4 }),
  gothicFrame: new THREE.MeshStandardMaterial({ color: '#3b2a12', roughness: 0.6 }),
  gothicCanvas: new THREE.MeshStandardMaterial({ color: '#15100d', roughness: 0.8 }),
  gothicChain: new THREE.MeshStandardMaterial({ color: '#4a2c1c', roughness: 0.7, metalness: 0.6 }),
};

interface RoomBadgeSpriteProps {
  label: string;
  position: [number, number, number];
  isLocked: boolean;
  isDanger: boolean;
  checkpointStatus: 'completed' | 'active' | 'danger' | 'undiscovered' | null;
}

const RoomBadgeSprite: React.FC<RoomBadgeSpriteProps> = ({
  label,
  position,
  isLocked,
  isDanger,
  checkpointStatus,
}) => {
  const { texture, aspect } = useMemo(() => {
    const prefix = [
      isLocked ? '🔒' : '',
      isDanger ? '☠' : '',
      checkpointStatus === 'completed' ? '✓' : '',
      checkpointStatus === 'active' ? '◎' : '',
    ]
      .filter(Boolean)
      .join(' ');
    const text = prefix ? `${prefix}  ${label}` : label;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    const font = '600 26px Georgia, "Times New Roman", serif';
    ctx.font = font;
    const textW = Math.ceil(ctx.measureText(text).width);
    const padX = 28;
    const w = Math.max(120, textW + padX * 2);
    const h = 56;
    canvas.width = w;
    canvas.height = h;

    // Rounded dark card
    ctx.fillStyle = 'rgba(9, 12, 18, 0.92)';
    ctx.strokeStyle = isDanger
      ? 'rgba(239, 68, 68, 0.85)'
      : isLocked
      ? 'rgba(248, 113, 113, 0.7)'
      : checkpointStatus === 'completed'
      ? 'rgba(74, 222, 128, 0.75)'
      : checkpointStatus === 'active'
      ? 'rgba(250, 204, 21, 0.85)'
      : 'rgba(100, 116, 139, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(2, 2, w - 4, h - 4, 8);
    } else {
      ctx.rect(2, 2, w - 4, h - 4);
    }
    ctx.fill();
    ctx.stroke();

    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e5e7eb';
    ctx.fillText(text, w / 2, h / 2 + 1);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return { texture: tex, aspect: w / h };
  }, [label, isLocked, isDanger, checkpointStatus]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  const height = 0.92;
  return (
    <sprite position={position} scale={[height * aspect, height, 1]} renderOrder={10}>
      <spriteMaterial map={texture} transparent depthTest={false} sizeAttenuation />
    </sprite>
  );
};

export const RoomModule: React.FC<RoomModuleProps> = React.memo(
  ({
    room,
    isSelected,
    isHovered,
    isCurrentPlayerRoom,
    isDiscovered,
    isUnlocked,
    unlockedDoorIds,
    checkpointStatus,
    cutawayMode,
    showSecretPassages,
    onSelect,
    onDoubleClick,
    onHover,
  }) => {
    // Determine ambient/accent light color for this room (hooks MUST run unconditionally before early return)
    const accentLightColor = useMemo(() => {
      if (room.lightColor) return room.lightColor;
      if (room.dangerZone) return '#ef4444';
      if (checkpointStatus === 'completed') return '#22c55e';
      if (checkpointStatus === 'active') return '#eab308';
      if (!isDiscovered) return '#3b82f6';
      return '#f59e0b';
    }, [room.lightColor, room.dangerZone, checkpointStatus, isDiscovered]);

    const accentIntensity = useMemo(() => {
      if (room.dangerZone || room.hasWater) return 2.2;
      if (checkpointStatus === 'completed' || checkpointStatus === 'active') return 1.8;
      if (!isDiscovered) return 0.95;
      return 1.1;
    }, [room.dangerZone, room.hasWater, checkpointStatus, isDiscovered]);

    useEffect(() => {
      return () => {
        if (document.body.style.cursor === 'pointer') {
          document.body.style.cursor = 'auto';
        }
      };
    }, []);

    if (room.isSecret && !showSecretPassages && !isDiscovered) {
      return null;
    }

    const { width, depth, x, z } = room.bounds;
    const wallHeight = cutawayMode ? room.height * 0.42 : room.height * 0.64;
    const wallThickness = 0.22;

    const isBasement = room.floor === 'basement';
    const floorMat = isBasement
      ? isDiscovered
        ? SHARED_MATERIALS.stoneFloor
        : SHARED_MATERIALS.stoneFloorUndiscovered
      : isDiscovered
      ? SHARED_MATERIALS.woodFloor
      : SHARED_MATERIALS.woodFloorUndiscovered;

    const wallMat = room.isSecret
      ? SHARED_MATERIALS.secretWall
      : isBasement
      ? SHARED_MATERIALS.basementWall
      : SHARED_MATERIALS.mansionWall;

    const damaged = new Set(room.damagedWalls ?? []);
    const northH = damaged.has('north') ? wallHeight * 0.42 : wallHeight;
    const southH = damaged.has('south') ? wallHeight * 0.42 : wallHeight;
    const eastH = damaged.has('east') ? wallHeight * 0.42 : wallHeight;
    const westH = damaged.has('west') ? wallHeight * 0.42 : wallHeight;

    const outlineColor = isSelected
      ? '#ef4444'
      : isCurrentPlayerRoom
      ? '#eec068'
      : isHovered
      ? '#93c5fd'
      : null;

    return (
      <group
        position={[x, room.floorY, z]}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(room.id);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onDoubleClick(room.id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(room.id);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          onHover(null);
          document.body.style.cursor = 'auto';
        }}
      >
        {/* Floor Slab */}
        <mesh position={[0, -0.1, 0]} material={floorMat} receiveShadow castShadow>
          <boxGeometry args={[width, 0.2, depth]} />
        </mesh>

        {/* Flooded Water Layer (Basement Tunnel) */}
        {room.hasWater && (
          <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]} material={SHARED_MATERIALS.waterSurface}>
            <planeGeometry args={[width - 0.3, depth - 0.3]} />
          </mesh>
        )}

        {/* 4 Perimeter Architectural Walls */}
        {/* North Wall (+z) */}
        <mesh position={[0, northH / 2, depth / 2 - wallThickness / 2]} material={wallMat} castShadow receiveShadow>
          <boxGeometry args={[width, northH, wallThickness]} />
        </mesh>
        {/* South Wall (-z) */}
        <mesh position={[0, southH / 2, -depth / 2 + wallThickness / 2]} material={wallMat} castShadow receiveShadow>
          <boxGeometry args={[width, southH, wallThickness]} />
        </mesh>
        {/* East Wall (+x) */}
        <mesh position={[width / 2 - wallThickness / 2, eastH / 2, 0]} material={wallMat} castShadow receiveShadow>
          <boxGeometry args={[wallThickness, eastH, depth]} />
        </mesh>
        {/* West Wall (-x) */}
        <mesh position={[-width / 2 + wallThickness / 2, westH / 2, 0]} material={wallMat} castShadow receiveShadow>
          <boxGeometry args={[wallThickness, westH, depth]} />
        </mesh>

        {/* Gothic Architectural Details (matching GothicDetails.ts: ceiling beams, sconces, paintings / basement chains) */}
        {!isBasement && (
          <group>
            {Array.from({ length: Math.max(1, Math.floor(Math.max(width, depth) / 3.5)) }, (_, idx) => {
              const alongX = width <= depth;
              const run = alongX ? depth : width;
              const count = Math.max(1, Math.floor(run / 3.5));
              const off = -run / 2 + (run * (idx + 1)) / (count + 1);
              return (
                <mesh
                  key={`beam-${idx}`}
                  position={[alongX ? 0 : off, wallHeight - 0.1, alongX ? off : 0]}
                  material={SHARED_MATERIALS.gothicBeam}
                >
                  <boxGeometry args={[alongX ? width - 0.3 : 0.16, 0.18, alongX ? 0.16 : depth - 0.3]} />
                </mesh>
              );
            })}
            {/* Wall Sconce Lamp */}
            <mesh position={[0, wallHeight * 0.68, -depth / 2 + wallThickness + 0.08]} material={SHARED_MATERIALS.gothicLamp}>
              <sphereGeometry args={[0.09, 8, 6]} />
            </mesh>
            {/* Framed Gothic Painting */}
            <group position={[-width / 2 + wallThickness + 0.03, wallHeight * 0.6, 0]} rotation={[0, Math.PI / 2, 0]}>
              <mesh material={SHARED_MATERIALS.gothicFrame}>
                <boxGeometry args={[0.85, 1.05, 0.04]} />
              </mesh>
              <mesh position={[0, 0, 0.025]} material={SHARED_MATERIALS.gothicCanvas}>
                <planeGeometry args={[0.68, 0.88]} />
              </mesh>
            </group>
          </group>
        )}

        {isBasement && (
          <group>
            {/* Hanging Rusted Basement Chains */}
            {[-width * 0.25, width * 0.25].map((cx, ci) => (
              <mesh key={`chain-${ci}`} position={[cx, wallHeight * 0.58, -depth / 2 + wallThickness + 0.06]} material={SHARED_MATERIALS.gothicChain}>
                <cylinderGeometry args={[0.025, 0.025, wallHeight * 0.55, 6]} />
              </mesh>
            ))}
          </group>
        )}

        {/* Doors */}
        {room.doors.map((door) => {
          const isDoorLocked = Boolean(door.lockedByDefault && !unlockedDoorIds.includes(door.id));
          const doorMat = door.isSecret
            ? SHARED_MATERIALS.doorSecret
            : isDoorLocked
            ? SHARED_MATERIALS.doorLocked
            : door.isIron
            ? SHARED_MATERIALS.doorIron
            : SHARED_MATERIALS.doorWood;
          const doorW = door.width ?? 1.4;
          const doorH = Math.min(wallHeight - 0.1, 2.1);

          return (
            <group
              key={door.id}
              position={[door.localPosition[0], doorH / 2, door.localPosition[1]]}
              rotation={[0, door.rotationY, 0]}
            >
              <mesh material={doorMat} castShadow>
                <boxGeometry args={[doorW, doorH, 0.3]} />
              </mesh>
            </group>
          );
        })}

        {/* Furniture & Props */}
        {room.furniture.map((item, idx) => (
          <FurnitureMesh key={`${room.id}-f-${idx}`} item={item} />
        ))}

        {/* Room Point Light */}
        {(isSelected || isCurrentPlayerRoom || room.dangerZone || room.hasWater || checkpointStatus) && (
          <pointLight
            position={[0, wallHeight + 0.5, 0]}
            color={accentLightColor}
            intensity={accentIntensity}
            distance={Math.max(width, depth) * 1.35}
            decay={1.8}
          />
        )}

        {/* Glowing Selection / Hover / Current Room Perimeter Outline */}
        {outlineColor && (
          <group position={[0, 0.06, 0]}>
            <mesh position={[0, 0, depth / 2]}>
              <boxGeometry args={[width + 0.25, 0.12, 0.16]} />
              <meshBasicMaterial color={outlineColor} />
            </mesh>
            <mesh position={[0, 0, -depth / 2]}>
              <boxGeometry args={[width + 0.25, 0.12, 0.16]} />
              <meshBasicMaterial color={outlineColor} />
            </mesh>
            <mesh position={[width / 2, 0, 0]}>
              <boxGeometry args={[0.16, 0.12, depth + 0.25]} />
              <meshBasicMaterial color={outlineColor} />
            </mesh>
            <mesh position={[-width / 2, 0, 0]}>
              <boxGeometry args={[0.16, 0.12, depth + 0.25]} />
              <meshBasicMaterial color={outlineColor} />
            </mesh>
          </group>
        )}

        {/* Floating Room Badge (WebGL Sprite — avoids nested React root unmount errors) */}
        {(!isUnlocked || isSelected || isHovered || checkpointStatus || room.dangerZone) && (
          <RoomBadgeSprite
            label={isDiscovered || isSelected ? room.name : 'Undiscovered'}
            position={[0, wallHeight + 1.05, 0]}
            isLocked={!isUnlocked}
            isDanger={Boolean(room.dangerZone)}
            checkpointStatus={checkpointStatus}
          />
        )}
      </group>
    );
  }
);

RoomModule.displayName = 'RoomModule';
