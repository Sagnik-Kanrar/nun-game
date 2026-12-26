import * as THREE from 'three';
import type { EscapeMapDef } from '../types/map';
import type { AABB2D, InteractableTarget } from './FirstPersonController';
import type { SpatialAudio } from './SpatialAudio';
import { createBasementMaterials } from './basement/materials';
import { createBasementPuzzleState } from './basement/puzzleState';
import {
  buildEntranceRoom,
  buildExperimentRoom,
  buildFinalChamber,
  buildGeneratorRooms,
  buildPrisonRoom,
  buildStorageRoom,
  buildWaterTunnel,
  type BasementBuildCallbacks,
  type BasementBuildContext,
} from './basement/roomBuilders';
import { createBasementTextures } from './basement/textures';

export type PowerCircuitId = 'house' | 'hospital' | 'basement';

export interface PowerLightEntry {
  light: THREE.Light;
  baseIntensity: number;
  circuit: PowerCircuitId | 'cursed' | 'emergency';
  flicker?: 'none' | 'subtle' | 'broken' | 'emergency_pulse';
  phase: number;
}

export interface HousePowerSnapshot {
  gen1On: boolean;
  gen2On: boolean;
  circuits: Record<PowerCircuitId, boolean>;
  powerPercent: number;
}

export type { BasementBuildCallbacks } from './basement/roomBuilders';

export interface BasementRuntime {
  getPowerSnapshot: () => HousePowerSnapshot;
  triggerCurseSurge: () => void;
  update: (t: number, dt: number) => void;
}

/**
 * Orchestrates the modular 7-room underground haunted basement complex:
 * 1. Main Basement Entrance (wide iron-railed stone staircase, checkpoint log, drainage valve key crate)
 * 2. Abandoned Storage Room (tarp, racks, jars, cabinet fuse #1, chest, secret shelf -> prison key)
 * 3. Haunted Experiment Room (exam table, curtains, sink, 3 medical records puzzle -> fuse #2 & diary)
 * 4. Underground Prison & Cage Area (chains, bench, locked cell -> fuse #3, secret crawlspace)
 * 5. Generator & Electricity Room (dual generators, ventilation fans, oil stains, 3-fuse overdrive box, house breakers)
 * 6. Underground Water Tunnel (vaulted arches, standing water, drain valve puzzle, dripping ceiling pipes)
 * 7. Final Haunted Puzzle Chamber (gothic pillars, glowing pentagram, banners, candles, altar secret mechanism)
 */
export function buildHauntedBasementWing(
  scene: THREE.Scene,
  map: EscapeMapDef,
  colliders: AABB2D[],
  interactables: InteractableTarget[],
  powerLights: PowerLightEntry[],
  audio: SpatialAudio,
  callbacks: BasementBuildCallbacks,
  maxAnisotropy = 4
): BasementRuntime | null {
  const hasBasement = map.rooms.some((r) => r.id === 'generator_room_a' || r.id === 'cursed_ritual_room');
  if (!hasBasement) return null;

  const FY = -3.4;
  const tex = createBasementTextures(maxAnisotropy);
  const mats = createBasementMaterials(tex);
  const state = createBasementPuzzleState();

  const ctx: BasementBuildContext = {
    scene,
    FY,
    tex,
    mats,
    colliders,
    interactables,
    powerLights,
    audio,
    state,
    callbacks,
    flywheels: [],
    ventFans: [],
    gaugeNeedles: [],
    swayingChains: [],
    candleFlames: [],
    candleLights: [],
    dripDrops: [],
    statusBulbs: {},
    genLightGroups: [],
    onUpdateCallbacks: [],
  };

  // Whole-house electricity state
  let gen1On = true;
  let gen2On = true;
  let curseSurgeTimer = 0;
  const circuits: Record<PowerCircuitId, boolean> = {
    house: true,
    hospital: true,
    basement: true,
  };

  const getPowerSnapshot = (): HousePowerSnapshot => {
    const activeGens = (gen1On ? 1 : 0) + (gen2On ? 1 : 0);
    const activeCircuits = Object.values(circuits).filter(Boolean).length;
    const basePct = activeGens === 0 ? 0 : activeGens === 1 ? 65 : 100;
    const overdriveBonus = state.overdriveActive && activeGens === 2 ? 15 : 0;
    const powerPercent =
      activeGens === 0 ? 0 : Math.min(100, Math.round(((basePct + overdriveBonus) * activeCircuits) / 3));
    return {
      gen1On,
      gen2On,
      circuits: { ...circuits },
      powerPercent,
    };
  };

  const syncPowerVisuals = () => {
    const snap = getPowerSnapshot();
    const setBulb = (key: string, on: boolean, colorOn = '#38e882', colorOff = '#e03e3e') => {
      const m = ctx.statusBulbs[key];
      if (!m) return;
      m.color.set(on ? colorOn : colorOff);
      m.emissive.set(on ? colorOn : colorOff);
      m.emissiveIntensity = on ? 2.1 : 1.1;
    };

    setBulb('gen1', gen1On, '#38e882', '#e03e3e');
    setBulb('gen2', gen2On, '#38e882', '#e03e3e');
    setBulb('house', gen1On || gen2On ? circuits.house : false, gen1On && gen2On ? '#38e882' : '#f2b84b', '#e03e3e');
    setBulb(
      'hospital',
      gen1On || gen2On ? circuits.hospital : false,
      gen1On && gen2On ? '#38e882' : '#f2b84b',
      '#e03e3e'
    );
    setBulb(
      'basement',
      gen1On || gen2On ? circuits.basement : false,
      gen1On && gen2On ? '#38e882' : '#f2b84b',
      '#e03e3e'
    );

    ctx.gaugeNeedles.forEach((gn, idx) => {
      const active = idx % 2 === 0 ? gen1On : gen2On;
      gn.targetAngle = active ? (gen1On && gen2On ? -0.65 : 0.15) : 1.25;
    });

    for (const gl of ctx.genLightGroups) {
      const active = gl.isMain ? gen1On : gen2On;
      gl.light.color.set(active ? '#ffe2a6' : '#d94538');
      gl.light.intensity = active ? gl.base : gl.base * 0.45;
    }

    const activeGens = (gen1On ? 1 : 0) + (gen2On ? 1 : 0);
    audio.setGeneratorState?.(activeGens > 0, activeGens === 2 ? 1.0 : 0.6);
    callbacks.onPowerChange?.(snap);
  };

  const triggerCurseSurge = () => {
    curseSurgeTimer = 3.2;
    circuits.house = false;
    syncPowerVisuals();
    audio.playNunAlert();
    callbacks.onNoiseEvent?.(0, -19.5, 22, FY);
    callbacks.onStatusToast('CURSE SURGE! Mansion circuit tripped — restore power in Generator Room B!');
  };

  // Build all 7 interconnected rooms
  buildEntranceRoom(ctx);
  buildStorageRoom(ctx);
  buildExperimentRoom(ctx);
  buildPrisonRoom(ctx);
  const { unlockDrainGate } = buildWaterTunnel(ctx);
  buildGeneratorRooms(
    ctx,
    () => gen1On,
    (v) => {
      gen1On = v;
    },
    () => gen2On,
    (v) => {
      gen2On = v;
    },
    circuits,
    syncPowerVisuals,
    () => {
      unlockDrainGate();
      syncPowerVisuals();
    }
  );
  const { pentagramMat, cursedEmbers } = buildFinalChamber(ctx, triggerCurseSurge);

  syncPowerVisuals();

  return {
    getPowerSnapshot,
    triggerCurseSurge,
    update: (t: number, dt: number) => {
      const clampedDt = Math.min(dt, 0.05);

      // Spin generator flywheels & industrial ventilation fans when powered
      if (gen1On && ctx.flywheels[0]) ctx.flywheels[0].rotation.z += clampedDt * 8.5;
      if (gen2On && ctx.flywheels[1]) ctx.flywheels[1].rotation.z += clampedDt * 11.2;
      if (gen1On || gen2On) {
        for (const fan of ctx.ventFans) fan.rotation.z += clampedDt * (state.overdriveActive ? 10 : 5.2);
      }

      // Smooth analog gauge needles
      for (const gn of ctx.gaugeNeedles) {
        const wobble = gn.targetAngle < 0.8 ? Math.sin(t * 9.5) * 0.05 : 0;
        gn.mesh.rotation.z = THREE.MathUtils.lerp(gn.mesh.rotation.z, gn.targetAngle + wobble, clampedDt * 5);
      }

      // Sway hanging iron chains
      ctx.swayingChains.forEach((ch, idx) => {
        ch.rotation.z = Math.sin(t * 1.15 + idx * 1.4) * 0.045;
      });

      // Animate ceiling water drips
      for (const d of ctx.dripDrops) {
        const span = Math.max(0.2, d.startY - d.endY);
        const progress = ((t * d.speed * 0.55 + d.phase) % 1);
        d.mesh.position.y = d.startY - progress * progress * span;
      }

      // Flicker cursed ritual candles
      ctx.candleFlames.forEach((fl, idx) => {
        const s = 0.85 + Math.sin(t * 14 + idx * 2.1) * 0.22;
        fl.scale.set(1, s, 1);
      });
      ctx.candleLights.forEach((cl, idx) => {
        cl.intensity = 1.65 + Math.sin(t * 11 + idx * 3.1) * 0.35;
      });

      // Pulse pentagram ritual circle
      pentagramMat.opacity = curseSurgeTimer > 0 ? 1.0 : 0.72 + Math.sin(t * 2.4) * 0.18;
      if (curseSurgeTimer > 0) curseSurgeTimer = Math.max(0, curseSurgeTimer - clampedDt);

      // Drift crimson-ash embers upward
      const attr = cursedEmbers.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 1; i < arr.length; i += 3) {
        arr[i] += clampedDt * 0.32;
        if (arr[i] > FY + 4.1) arr[i] = FY + 0.15;
      }
      attr.needsUpdate = true;

      // Room-specific animations (water drainage, altar drawer)
      for (const fn of ctx.onUpdateCallbacks) fn(t, clampedDt);

      // Apply live house-wide electricity state to all tagged powerLights
      const activeGens = (gen1On ? 1 : 0) + (gen2On ? 1 : 0);
      const brownoutFactor = activeGens === 2 ? (state.overdriveActive ? 1.15 : 1.0) : activeGens === 1 ? 0.62 : 0.0;

      for (const pl of powerLights) {
        let factor = 1.0;
        if (pl.circuit === 'cursed') {
          factor = curseSurgeTimer > 0 ? 1.45 + Math.sin(t * 28) * 0.35 : 0.92 + Math.sin(t * 2.2) * 0.12;
        } else if (pl.circuit === 'emergency') {
          factor = activeGens === 0 ? 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 4.2 + pl.phase)) : 0.75;
        } else {
          const circuitOn = circuits[pl.circuit];
          if (!circuitOn || activeGens === 0) {
            factor = 0;
          } else {
            factor = brownoutFactor;
            if (pl.flicker === 'subtle') {
              const wob = activeGens === 1 ? 0.18 : 0.06;
              factor *= 1 - wob / 2 + Math.sin(t * 7 + pl.phase) * wob;
            } else if (pl.flicker === 'broken') {
              const s = Math.sin(t * 23 + pl.phase) * Math.sin(t * 7.3 + pl.phase);
              factor *= s > 0.3 ? 0.14 : 1.0;
            } else if (pl.flicker === 'emergency_pulse') {
              factor *= 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 3.2 + pl.phase));
            }
          }
        }
        pl.light.intensity = pl.baseIntensity * factor;
        pl.light.visible = factor > 0.01;
      }
    },
  };
}
