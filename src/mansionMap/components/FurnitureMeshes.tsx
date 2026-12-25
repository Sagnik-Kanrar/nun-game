import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { FurnitureItem } from '../types';

const MATS = {
  darkWood: new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.78, metalness: 0.08 }),
  oak: new THREE.MeshStandardMaterial({ color: '#523421', roughness: 0.72, metalness: 0.05 }),
  crimsonFabric: new THREE.MeshStandardMaterial({ color: '#5a1419', roughness: 0.88, metalness: 0.02 }),
  dustyFabric: new THREE.MeshStandardMaterial({ color: '#454852', roughness: 0.9, metalness: 0.02 }),
  stone: new THREE.MeshStandardMaterial({ color: '#3d4148', roughness: 0.88, metalness: 0.08 }),
  marble: new THREE.MeshStandardMaterial({ color: '#6b6f76', roughness: 0.45, metalness: 0.12 }),
  iron: new THREE.MeshStandardMaterial({ color: '#272b33', roughness: 0.48, metalness: 0.78 }),
  ironWireframe: new THREE.MeshStandardMaterial({ color: '#272b33', roughness: 0.48, metalness: 0.78, wireframe: true }),
  brass: new THREE.MeshStandardMaterial({ color: '#a8843c', roughness: 0.35, metalness: 0.82 }),
  rust: new THREE.MeshStandardMaterial({ color: '#5b3022', roughness: 0.72, metalness: 0.52 }),
  porcelain: new THREE.MeshStandardMaterial({ color: '#b7bcc4', roughness: 0.3, metalness: 0.08 }),
  candleGlow: new THREE.MeshStandardMaterial({
    color: '#ffbe6b',
    emissive: '#ff8c2b',
    emissiveIntensity: 1.8,
    roughness: 0.3,
  }),
  emberGlow: new THREE.MeshStandardMaterial({
    color: '#ff5232',
    emissive: '#dc2626',
    emissiveIntensity: 2.2,
    roughness: 0.4,
  }),
  ritualGlow: new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#dc2626',
    emissiveIntensity: 2.4,
    roughness: 0.25,
  }),
  labGlow: new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0284c7',
    emissiveIntensity: 1.9,
    roughness: 0.2,
    transparent: true,
    opacity: 0.85,
  }),
};

function GrandStairMesh() {
  const steps = useMemo(() => Array.from({ length: 8 }, (_, i) => i), []);
  return (
    <group>
      {steps.map((i) => (
        <mesh
          key={i}
          position={[0, 0.2 + i * 0.42, -1.5 + i * 0.42]}
          material={MATS.darkWood}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[2.4, 0.22, 0.48]} />
        </mesh>
      ))}
      <mesh position={[-1.25, 1.9, 0]} rotation={[Math.PI / 4, 0, 0]} material={MATS.oak}>
        <boxGeometry args={[0.1, 0.12, 4.4]} />
      </mesh>
      <mesh position={[1.25, 1.9, 0]} rotation={[Math.PI / 4, 0, 0]} material={MATS.oak}>
        <boxGeometry args={[0.1, 0.12, 4.4]} />
      </mesh>
    </group>
  );
}

function SpiralStairMesh() {
  const steps = useMemo(() => Array.from({ length: 10 }, (_, i) => i), []);
  return (
    <group>
      <mesh position={[0, 1.7, 0]} material={MATS.iron} castShadow>
        <cylinderGeometry args={[0.12, 0.12, 3.4, 10]} />
      </mesh>
      {steps.map((i) => {
        const angle = i * 0.55;
        return (
          <group key={i} position={[0, 0.22 + i * 0.32, 0]} rotation={[0, angle, 0]}>
            <mesh position={[0.55, 0, 0]} material={MATS.darkWood} castShadow>
              <boxGeometry args={[1.0, 0.1, 0.38]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function ChandelierMesh() {
  return (
    <group>
      <mesh position={[0, 0.35, 0]} material={MATS.iron}>
        <cylinderGeometry args={[0.03, 0.03, 0.7, 6]} />
      </mesh>
      <mesh material={MATS.brass} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.55, 0.04, 6, 16]} />
      </mesh>
      {[0, 1, 2, 3].map((i) => {
        const a = (i * Math.PI) / 2;
        return (
          <mesh
            key={i}
            position={[Math.cos(a) * 0.55, 0.1, Math.sin(a) * 0.55]}
            material={MATS.candleGlow}
          >
            <cylinderGeometry args={[0.04, 0.05, 0.16, 6]} />
          </mesh>
        );
      })}
    </group>
  );
}

function PrisonBarsMesh() {
  const bars = useMemo(() => Array.from({ length: 7 }, (_, i) => -0.9 + i * 0.3), []);
  return (
    <group>
      <mesh position={[0, 2.4, 0]} material={MATS.iron}>
        <boxGeometry args={[2.1, 0.12, 0.12]} />
      </mesh>
      <mesh position={[0, 0.06, 0]} material={MATS.iron}>
        <boxGeometry args={[2.1, 0.12, 0.12]} />
      </mesh>
      {bars.map((x, idx) => (
        <mesh key={idx} position={[x, 1.25, 0]} material={MATS.iron} castShadow>
          <cylinderGeometry args={[0.03, 0.03, 2.35, 6]} />
        </mesh>
      ))}
    </group>
  );
}

function RitualCircleMesh() {
  return (
    <group position={[0, 0.04, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={MATS.ritualGlow}>
        <ringGeometry args={[2.1, 2.3, 32]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={MATS.ritualGlow}>
        <ringGeometry args={[1.15, 1.28, 5]} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i * Math.PI * 2) / 5;
        return (
          <mesh
            key={i}
            position={[Math.cos(a) * 2.2, 0.15, Math.sin(a) * 2.2]}
            material={MATS.candleGlow}
          >
            <cylinderGeometry args={[0.05, 0.06, 0.25, 6]} />
          </mesh>
        );
      })}
    </group>
  );
}

export const FurnitureMesh: React.FC<{ item: FurnitureItem }> = React.memo(({ item }) => {
  const rot = item.rotationY ?? 0;
  const scale = item.scale ?? [1, 1, 1];

  const renderBody = () => {
    switch (item.type) {
      case 'grand_stair':
        return <GrandStairMesh />;
      case 'spiral_stair':
        return <SpiralStairMesh />;
      case 'chandelier':
        return <ChandelierMesh />;
      case 'prison_bars':
        return <PrisonBarsMesh />;
      case 'ritual_circle':
        return <RitualCircleMesh />;

      case 'fireplace':
        return (
          <group>
            <mesh position={[0, 0.9, 0]} material={MATS.marble} castShadow>
              <boxGeometry args={[1.9, 1.8, 0.7]} />
            </mesh>
            <mesh position={[0, 0.45, 0.18]} material={MATS.emberGlow}>
              <boxGeometry args={[1.0, 0.7, 0.4]} />
            </mesh>
          </group>
        );

      case 'sofa':
        return (
          <group>
            <mesh position={[0, 0.35, 0]} material={MATS.crimsonFabric} castShadow>
              <boxGeometry args={[2.1, 0.5, 0.95]} />
            </mesh>
            <mesh position={[0, 0.75, -0.35]} material={MATS.crimsonFabric} castShadow>
              <boxGeometry args={[2.1, 0.65, 0.25]} />
            </mesh>
          </group>
        );

      case 'armchair':
        return (
          <group>
            <mesh position={[0, 0.32, 0]} material={MATS.dustyFabric} castShadow>
              <boxGeometry args={[0.9, 0.45, 0.9]} />
            </mesh>
            <mesh position={[0, 0.68, -0.32]} material={MATS.dustyFabric} castShadow>
              <boxGeometry args={[0.9, 0.6, 0.22]} />
            </mesh>
          </group>
        );

      case 'coffee_table':
        return (
          <mesh position={[0, 0.3, 0]} material={MATS.darkWood} castShadow>
            <boxGeometry args={[1.3, 0.45, 0.8]} />
          </mesh>
        );

      case 'dining_table':
        return (
          <group>
            <mesh position={[0, 0.78, 0]} material={MATS.darkWood} castShadow>
              <boxGeometry args={[1.8, 0.14, 3.4]} />
            </mesh>
            {[
              [-0.7, -1.4],
              [0.7, -1.4],
              [-0.7, 1.4],
              [0.7, 1.4],
            ].map(([lx, lz], i) => (
              <mesh key={i} position={[lx, 0.38, lz]} material={MATS.darkWood}>
                <boxGeometry args={[0.12, 0.76, 0.12]} />
              </mesh>
            ))}
          </group>
        );

      case 'chair':
        return (
          <group>
            <mesh position={[0, 0.42, 0]} material={MATS.oak} castShadow>
              <boxGeometry args={[0.5, 0.08, 0.5]} />
            </mesh>
            <mesh position={[0, 0.75, -0.21]} material={MATS.oak} castShadow>
              <boxGeometry args={[0.5, 0.65, 0.08]} />
            </mesh>
          </group>
        );

      case 'bookshelf':
        return (
          <group>
            <mesh position={[0, 1.25, 0]} material={MATS.darkWood} castShadow>
              <boxGeometry args={[2.0, 2.5, 0.5]} />
            </mesh>
            <mesh position={[0, 1.3, 0.22]} material={MATS.crimsonFabric}>
              <boxGeometry args={[1.75, 1.9, 0.1]} />
            </mesh>
          </group>
        );

      case 'desk':
        return (
          <group>
            <mesh position={[0, 0.74, 0]} material={MATS.darkWood} castShadow>
              <boxGeometry args={[1.6, 0.12, 0.85]} />
            </mesh>
            <mesh position={[-0.65, 0.36, 0]} material={MATS.oak}>
              <boxGeometry args={[0.25, 0.72, 0.75]} />
            </mesh>
            <mesh position={[0.65, 0.36, 0]} material={MATS.oak}>
              <boxGeometry args={[0.25, 0.72, 0.75]} />
            </mesh>
          </group>
        );

      case 'kitchen_counter':
        return (
          <mesh position={[0, 0.48, 0]} material={MATS.stone} castShadow>
            <boxGeometry args={[2.4, 0.96, 0.85]} />
          </mesh>
        );

      case 'stove':
        return (
          <group>
            <mesh position={[0, 0.5, 0]} material={MATS.iron} castShadow>
              <boxGeometry args={[1.2, 1.0, 0.9]} />
            </mesh>
            <mesh position={[0, 1.02, 0]} material={MATS.rust}>
              <boxGeometry args={[1.1, 0.06, 0.8]} />
            </mesh>
          </group>
        );

      case 'bed_four_poster':
        return (
          <group>
            <mesh position={[0, 0.35, 0]} material={MATS.crimsonFabric} castShadow>
              <boxGeometry args={[1.9, 0.5, 2.3]} />
            </mesh>
            {[
              [-0.88, -1.08],
              [0.88, -1.08],
              [-0.88, 1.08],
              [0.88, 1.08],
            ].map(([px, pz], i) => (
              <mesh key={i} position={[px, 1.15, pz]} material={MATS.darkWood} castShadow>
                <cylinderGeometry args={[0.06, 0.06, 2.3, 6]} />
              </mesh>
            ))}
          </group>
        );

      case 'bed_single':
        return (
          <mesh position={[0, 0.32, 0]} material={MATS.dustyFabric} castShadow>
            <boxGeometry args={[1.1, 0.48, 2.0]} />
          </mesh>
        );

      case 'crib':
        return (
          <mesh position={[0, 0.45, 0]} material={MATS.oak} castShadow>
            <boxGeometry args={[1.0, 0.85, 1.4]} />
          </mesh>
        );

      case 'bathtub':
        return (
          <mesh position={[0, 0.38, 0]} material={MATS.porcelain} castShadow>
            <boxGeometry args={[1.0, 0.72, 1.9]} />
          </mesh>
        );

      case 'wardrobe':
        return (
          <mesh position={[0, 1.15, 0]} material={MATS.darkWood} castShadow>
            <boxGeometry args={[1.4, 2.3, 0.7]} />
          </mesh>
        );

      case 'crate':
        return (
          <mesh position={[0, 0.45, 0]} material={MATS.oak} castShadow>
            <boxGeometry args={[0.9, 0.9, 0.9]} />
          </mesh>
        );

      case 'barrel':
        return (
          <mesh position={[0, 0.5, 0]} material={MATS.oak} castShadow>
            <cylinderGeometry args={[0.38, 0.38, 1.0, 10]} />
          </mesh>
        );

      case 'altar':
        return (
          <group>
            <mesh position={[0, 0.55, 0]} material={MATS.stone} castShadow>
              <boxGeometry args={[2.0, 1.1, 1.0]} />
            </mesh>
            <mesh position={[-0.6, 1.2, 0]} material={MATS.candleGlow}>
              <cylinderGeometry args={[0.05, 0.06, 0.25, 6]} />
            </mesh>
            <mesh position={[0.6, 1.2, 0]} material={MATS.candleGlow}>
              <cylinderGeometry args={[0.05, 0.06, 0.25, 6]} />
            </mesh>
          </group>
        );

      case 'boiler':
        return (
          <group>
            <mesh position={[0, 1.2, 0]} material={MATS.rust} castShadow>
              <cylinderGeometry args={[0.9, 0.9, 2.4, 12]} />
            </mesh>
            <mesh position={[0, 0.9, 0.85]} material={MATS.emberGlow}>
              <boxGeometry args={[0.5, 0.45, 0.15]} />
            </mesh>
          </group>
        );

      case 'pipe_rack':
        return (
          <group>
            <mesh position={[0, 2.4, 0]} rotation={[0, 0, Math.PI / 2]} material={MATS.rust}>
              <cylinderGeometry args={[0.14, 0.14, 3.2, 8]} />
            </mesh>
            <mesh position={[0, 2.0, 0.35]} rotation={[0, 0, Math.PI / 2]} material={MATS.iron}>
              <cylinderGeometry args={[0.1, 0.1, 3.2, 8]} />
            </mesh>
          </group>
        );

      case 'lab_table':
        return (
          <group>
            <mesh position={[0, 0.5, 0]} material={MATS.iron} castShadow>
              <boxGeometry args={[2.2, 0.95, 1.0]} />
            </mesh>
            <mesh position={[-0.5, 1.15, 0]} material={MATS.labGlow}>
              <cylinderGeometry args={[0.12, 0.16, 0.38, 8]} />
            </mesh>
            <mesh position={[0.3, 1.12, 0.1]} material={MATS.labGlow}>
              <cylinderGeometry args={[0.1, 0.12, 0.3, 8]} />
            </mesh>
          </group>
        );

      case 'torture_rack':
        return (
          <group>
            <mesh position={[0, 0.48, 0]} material={MATS.darkWood} castShadow>
              <boxGeometry args={[1.3, 0.2, 2.5]} />
            </mesh>
            <mesh position={[0, 0.24, -1.0]} material={MATS.iron}>
              <boxGeometry args={[1.1, 0.48, 0.2]} />
            </mesh>
            <mesh position={[0, 0.24, 1.0]} material={MATS.iron}>
              <boxGeometry args={[1.1, 0.48, 0.2]} />
            </mesh>
          </group>
        );

      case 'cage':
        return (
          <group>
            <mesh position={[0, 1.1, 0]} material={MATS.ironWireframe}>
              <boxGeometry args={[1.4, 2.2, 1.4]} />
            </mesh>
          </group>
        );

      case 'vault_safe':
        return (
          <group>
            <mesh position={[0, 1.1, 0]} material={MATS.iron} castShadow>
              <boxGeometry args={[1.8, 2.2, 1.3]} />
            </mesh>
            <mesh position={[0, 1.1, 0.68]} rotation={[Math.PI / 2, 0, 0]} material={MATS.brass}>
              <torusGeometry args={[0.28, 0.05, 6, 12]} />
            </mesh>
          </group>
        );

      case 'pillar':
        return (
          <mesh position={[0, 1.65, 0]} material={MATS.stone} castShadow>
            <cylinderGeometry args={[0.24, 0.28, 3.3, 8]} />
          </mesh>
        );

      default:
        return null;
    }
  };

  return (
    <group position={item.position} rotation={[0, rot, 0]} scale={scale}>
      {renderBody()}
    </group>
  );
});

FurnitureMesh.displayName = 'FurnitureMesh';
