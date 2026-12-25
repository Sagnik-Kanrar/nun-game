import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { findRoomPath } from '../mansionData';
import { getAdaptedMapById, useMansionMapStore } from '../useMansionMapStore';

export const PlayerBeacon: React.FC = () => {
  const worldPosition = useMansionMapStore((s) => s.worldPosition);
  const yaw = useMansionMapStore((s) => s.yaw);
  const activeFloor = useMansionMapStore((s) => s.activeFloor);
  const currentRoomId = useMansionMapStore((s) => s.currentRoomId);

  const ringRef = useRef<THREE.Mesh>(null);
  const coneRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (ringRef.current) {
      const s = 1 + Math.sin(t * 4) * 0.18;
      ringRef.current.scale.set(s, s, 1);
    }
    if (coneRef.current) {
      coneRef.current.position.y = 1.45 + Math.sin(t * 3.2) * 0.14;
    }
  });

  const activeMapId = useMansionMapStore((s) => s.activeMapId);
  const adapted = useMemo(() => getAdaptedMapById(activeMapId), [activeMapId]);
  const currentRoom = adapted.roomById[currentRoomId];
  if (activeFloor !== 'all' && currentRoom && currentRoom.floor !== activeFloor) {
    return null;
  }

  return (
    <group position={[worldPosition[0], worldPosition[1] + 0.15, worldPosition[2]]}>
      {/* Pulsing ground ring */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.55, 0.78, 24]} />
        <meshBasicMaterial color="#eec068" transparent opacity={0.9} />
      </mesh>

      {/* Facing direction arrow */}
      <group rotation={[0, yaw, 0]}>
        <mesh position={[0, 0.25, -0.75]} rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.32, 0.65, 4]} />
          <meshStandardMaterial color="#eec068" emissive="#d97706" emissiveIntensity={1.2} />
        </mesh>
      </group>

      {/* Vertical player marker */}
      <mesh ref={coneRef} position={[0, 1.45, 0]}>
        <octahedronGeometry args={[0.38, 0]} />
        <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.8} />
      </mesh>

      <pointLight position={[0, 1.8, 0]} color="#fbbf24" intensity={2.4} distance={7} />
    </group>
  );
};

export const CheckpointBeacons: React.FC = () => {
  const activeMapId = useMansionMapStore((s) => s.activeMapId);
  const adapted = useMemo(() => getAdaptedMapById(activeMapId), [activeMapId]);
  const activeFloor = useMansionMapStore((s) => s.activeFloor);
  const completedCheckpointIds = useMansionMapStore((s) => s.completedCheckpointIds);
  const activeCheckpointId = useMansionMapStore((s) => s.activeCheckpointId);
  const discoveredRoomIds = useMansionMapStore((s) => s.discoveredRoomIds);
  const focusOnRoom = useMansionMapStore((s) => s.focusOnRoom);

  const groupRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.getElapsedTime();
    groupRef.current.children.forEach((child, idx) => {
      child.rotation.y = t * 1.4 + idx;
    });
  });

  return (
    <group ref={groupRef}>
      {adapted.checkpoints.map((cp) => {
        if (activeFloor !== 'all' && cp.floor !== activeFloor) return null;
        const room = adapted.roomById[cp.roomId];
        if (!room) return null;

        const isCompleted = completedCheckpointIds.includes(cp.id);
        const isActive = activeCheckpointId === cp.id;
        const isDiscovered = discoveredRoomIds.includes(cp.roomId);

        const color = isCompleted
          ? '#22c55e'
          : isActive
          ? '#eab308'
          : isDiscovered
          ? '#94a3b8'
          : '#475569';

        return (
          <mesh
            key={cp.id}
            position={[room.bounds.x, room.floorY + 2.75, room.bounds.z]}
            onClick={(e) => {
              e.stopPropagation();
              focusOnRoom(cp.roomId);
            }}
          >
            <octahedronGeometry args={[0.42, 0]} />
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={isActive || isCompleted ? 1.8 : 0.4} />
          </mesh>
        );
      })}

      {/* Red danger-zone warning crystals */}
      {adapted.rooms.filter((r) => r.dangerZone).map((room) => {
        if (activeFloor !== 'all' && room.floor !== activeFloor) return null;
        return (
          <mesh
            key={`danger-${room.id}`}
            position={[room.bounds.x, room.floorY + 2.9, room.bounds.z]}
            onClick={(e) => {
              e.stopPropagation();
              focusOnRoom(room.id);
            }}
          >
            <coneGeometry args={[0.35, 0.75, 4]} />
            <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={2.0} />
          </mesh>
        );
      })}
    </group>
  );
};

export const NavigationPathLine: React.FC = () => {
  const activeMapId = useMansionMapStore((s) => s.activeMapId);
  const adapted = useMemo(() => getAdaptedMapById(activeMapId), [activeMapId]);
  const currentRoomId = useMansionMapStore((s) => s.currentRoomId);
  const selectedDestinationRoomId = useMansionMapStore((s) => s.selectedDestinationRoomId);
  const worldPosition = useMansionMapStore((s) => s.worldPosition);
  const activeFloor = useMansionMapStore((s) => s.activeFloor);

  const lineRef = useRef<THREE.Object3D | null>(null);

  const points = useMemo(() => {
    if (!selectedDestinationRoomId || selectedDestinationRoomId === currentRoomId) return null;
    const pathIds = findRoomPath(currentRoomId, selectedDestinationRoomId, adapted.roomById);
    if (pathIds.length < 2) return null;

    const pts: [number, number, number][] = [
      [worldPosition[0], worldPosition[1] + 0.55, worldPosition[2]],
    ];

    for (let i = 1; i < pathIds.length; i++) {
      const r = adapted.roomById[pathIds[i]];
      if (!r) continue;
      if (activeFloor !== 'all' && r.floor !== activeFloor) continue;
      pts.push([r.bounds.x, r.floorY + 0.55, r.bounds.z]);
    }

    return pts.length >= 2 ? pts : null;
  }, [currentRoomId, selectedDestinationRoomId, worldPosition, activeFloor, adapted]);

  useFrame((_, delta) => {
    const mat = (lineRef.current as unknown as { material?: { dashOffset: number } })?.material;
    if (mat && typeof mat.dashOffset === 'number') {
      mat.dashOffset -= delta * 2.5;
    }
  });

  const networkEdges = useMemo(() => {
    const edges: Array<[[number, number, number], [number, number, number]]> = [];
    const seen = new Set<string>();
    for (const r of adapted.rooms) {
      if (activeFloor !== 'all' && r.floor !== activeFloor) continue;
      for (const connId of r.connections) {
        const key = r.id < connId ? `${r.id}|${connId}` : `${connId}|${r.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const other = adapted.roomById[connId];
        if (!other) continue;
        if (activeFloor !== 'all' && other.floor !== activeFloor) continue;
        edges.push([
          [r.bounds.x, r.floorY + 0.35, r.bounds.z],
          [other.bounds.x, other.floorY + 0.35, other.bounds.z],
        ]);
      }
    }
    return edges;
  }, [adapted, activeFloor]);

  if (!points && networkEdges.length === 0) return null;

  return (
    <group>
      {/* Nun Patrol Route (crimson dashed loop) */}
      {adapted.patrolRoute.length >= 2 && (activeFloor === 'all' || activeFloor === 'ground') && (
        <Line
          points={adapted.patrolRoute}
          color="#ef4444"
          lineWidth={2.2}
          dashed
          dashSize={0.5}
          gapSize={0.35}
          transparent
          opacity={0.78}
        />
      )}

      {/* Hiding Spot Markers (cyan) */}
      {adapted.hidingSpots
        .filter((h) => activeFloor === 'all' || h.floor === activeFloor)
        .map((h, i) => (
          <mesh key={`hide-${i}`} position={[h.x, h.y + 0.9, h.z]}>
            <boxGeometry args={[0.35, 0.55, 0.35]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={1.2} />
          </mesh>
        ))}

      {/* Escape Point Markers (bright green) */}
      {adapted.escapePoints
        .filter((ep) => activeFloor === 'all' || ep.floor === activeFloor)
        .map((ep, i) => (
          <mesh key={`esc-${i}`} position={[ep.x, ep.y + 1.4, ep.z]}>
            <coneGeometry args={[0.45, 0.9, 6]} />
            <meshStandardMaterial color="#4ade80" emissive="#16a34a" emissiveIntensity={1.8} />
          </mesh>
        ))}

      {/* Full connected room-to-room routing network */}
      {networkEdges.map((edge, idx) => (
        <Line
          key={`edge-${idx}`}
          points={edge}
          color="#60a5fa"
          lineWidth={1.6}
          transparent
          opacity={0.45}
        />
      ))}

      {/* Active highlighted navigation route from player to destination */}
      {points && (
        <Line
          ref={lineRef as never}
          points={points}
          color="#facc15"
          lineWidth={3.5}
          dashed
          dashSize={0.7}
          gapSize={0.4}
          transparent
          opacity={0.96}
        />
      )}
    </group>
  );
};
