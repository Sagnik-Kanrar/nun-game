import React, { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { Grid } from '@react-three/drei';
import * as THREE from 'three';
import { FLOOR_META } from '../mansionData';
import { getAdaptedMapById, useMansionMapStore } from '../useMansionMapStore';
import { RoomModule } from './RoomModule';
import { CameraRig } from './CameraRig';
import { CheckpointBeacons, NavigationPathLine, PlayerBeacon } from './NavigationAndMarkers';

const MansionContent: React.FC = () => {
  const activeMapId = useMansionMapStore((s) => s.activeMapId);
  const activeFloor = useMansionMapStore((s) => s.activeFloor);
  const selectedRoomId = useMansionMapStore((s) => s.selectedRoomId);
  const hoveredRoomId = useMansionMapStore((s) => s.hoveredRoomId);
  const currentRoomId = useMansionMapStore((s) => s.currentRoomId);
  const discoveredRoomIds = useMansionMapStore((s) => s.discoveredRoomIds);
  const unlockedRoomIds = useMansionMapStore((s) => s.unlockedRoomIds);
  const unlockedDoorIds = useMansionMapStore((s) => s.unlockedDoorIds);
  const completedCheckpointIds = useMansionMapStore((s) => s.completedCheckpointIds);
  const activeCheckpointId = useMansionMapStore((s) => s.activeCheckpointId);
  const showSecretPassages = useMansionMapStore((s) => s.showSecretPassages);

  const selectRoom = useMansionMapStore((s) => s.selectRoom);
  const focusOnRoom = useMansionMapStore((s) => s.focusOnRoom);
  const hoverRoom = useMansionMapStore((s) => s.hoverRoom);

  const adapted = useMemo(() => getAdaptedMapById(activeMapId), [activeMapId]);

  const visibleRooms = useMemo(() => {
    if (activeFloor === 'all') return adapted.rooms;
    return adapted.rooms.filter((r) => r.floor === activeFloor);
  }, [adapted.rooms, activeFloor]);

  const gridY = activeFloor === 'all' ? -5.35 : FLOOR_META[activeFloor].elevation - 0.25;

  return (
    <>
      <color attach="background" args={['#07090e']} />
      <fog attach="fog" args={['#07090e', 38, 92]} />

      {/* Gothic Moonlight & Ambient Illumination */}
      <ambientLight intensity={0.42} color="#8fa8c8" />
      <hemisphereLight args={['#4b6584', '#14171f', 0.48]} />
      <directionalLight
        position={[18, 34, 22]}
        intensity={1.35}
        color="#c7d8f0"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={5}
        shadow-camera-far={90}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
      />
      <directionalLight position={[-18, 16, -20]} intensity={0.45} color="#7f1d1d" />

      {/* Architectural Blueprint Grid */}
      <Grid
        position={[0, gridY, 0]}
        args={[64, 64]}
        cellSize={2}
        cellThickness={0.5}
        cellColor="#1e293b"
        sectionSize={10}
        sectionThickness={1}
        sectionColor="#334155"
        fadeDistance={70}
        fadeStrength={1.5}
      />

      {/* Rooms */}
      {visibleRooms.map((room) => {
        const cp = room.checkpointId
          ? adapted.checkpoints.find((c) => c.id === room.checkpointId)
          : undefined;
        let cpStatus: 'completed' | 'active' | 'danger' | 'undiscovered' | null = null;
        if (cp) {
          if (completedCheckpointIds.includes(cp.id)) cpStatus = 'completed';
          else if (activeCheckpointId === cp.id) cpStatus = 'active';
          else if (room.dangerZone) cpStatus = 'danger';
          else cpStatus = 'undiscovered';
        }

        return (
          <RoomModule
            key={room.id}
            room={room}
            isSelected={selectedRoomId === room.id}
            isHovered={hoveredRoomId === room.id}
            isCurrentPlayerRoom={currentRoomId === room.id}
            isDiscovered={discoveredRoomIds.includes(room.id)}
            isUnlocked={unlockedRoomIds.includes(room.id)}
            unlockedDoorIds={unlockedDoorIds}
            checkpointStatus={cpStatus}
            cutawayMode={activeFloor === 'all'}
            showSecretPassages={showSecretPassages}
            onSelect={selectRoom}
            onDoubleClick={focusOnRoom}
            onHover={hoverRoom}
          />
        );
      })}

      {/* Player Beacon, Checkpoint Beacons, and Navigation Line */}
      <PlayerBeacon />
      <CheckpointBeacons />
      <NavigationPathLine />

      <CameraRig />
    </>
  );
};

export const MansionScene3D: React.FC = () => {
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{ position: [0, 22, 24], fov: 46, near: 0.2, far: 180 }}
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.15,
      }}
      onPointerMissed={() => useMansionMapStore.getState().selectRoom(null)}
    >
      <MansionContent />
    </Canvas>
  );
};
