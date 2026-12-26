import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  BookOpen,
  Compass,
  Flashlight,
  Heart,
  KeyRound,
  Layers,
  Map as MapIcon,
  Pause,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AssetManager } from '../engine/AssetManager';
import { buildClaraGhostMesh } from '../engine/CharacterFactory';
import { CursedSantaAI } from '../engine/cursedSanta';
import { EvilNunAI, type NunState } from '../engine/EvilNunAI';
import { FirstPersonController } from '../engine/FirstPersonController';
import { PostProcessingPipeline, type QualityTier } from '../engine/PostProcessing';
import { buildEscapeScene, type BuiltScene } from '../engine/SceneBuilder';
import {
  DIFFICULTY_MULTIPLIERS,
  MissionManager,
  buildEscapeWorldSystems,
  type EscapeRouteId,
  type EscapeWorldRuntime,
  type MissionSnapshot,
} from '../game/escape';
import { MissionHUD } from './MissionHUD';
import gsap from 'gsap';
import type { HousePowerSnapshot } from '../engine/BasementBuilder';
import { SpatialAudio } from '../engine/SpatialAudio';
import { ALL_MAPS } from '../maps';
import type { AssetManifest, EscapeMapDef } from '../types/map';
import type { GameSettings } from '../types/game';
import { renderFloorPlan } from '../ui/FloorPlanCanvas';
import { useGameStore } from '../store/useGameStore';
import { mansionMapBridge } from '../mansionMap/useMansionMapStore';

interface EscapeForgeViewportProps {
  initialMapId?: string;
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onOpenParishMap: () => void;
  onOpenCodex: () => void;
  onLevelComplete?: () => void;
  onQuitToMenu: () => void;
}

export function EscapeForgeViewport({
  initialMapId,
  settings,
  onUpdateSettings,
  onOpenParishMap,
  onOpenCodex,
  onLevelComplete,
  onQuitToMenu,
}: EscapeForgeViewportProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const largeFpRef = useRef<HTMLCanvasElement | null>(null);

  const [currentMap, setCurrentMap] = useState<EscapeMapDef>(
    () => ALL_MAPS.find((m) => m.id === initialMapId) ?? ALL_MAPS[0]
  );
  const [loading, setLoading] = useState(true);
  const [promptLabel, setPromptLabel] = useState<string | null>(null);
  const [toast, setToast] = useState<{ title: string; subtitle: string } | null>(null);
  const [inventory, setInventory] = useState<string[]>([]);
  const [objectiveText, setObjectiveText] = useState(currentMap.escapeObjective);

  // Live HUD meters
  const [stamina, setStamina] = useState(100);
  const [beam, setBeam] = useState(100);
  const [crouching, setCrouching] = useState(false);
  const [sprinting, setSprinting] = useState(false);
  const [flashlightOn, setFlashlightOn] = useState(true);
  const [hiding, setHiding] = useState(false);
  const [nearbyHideLabel, setNearbyHideLabel] = useState<string | null>(null);
  const [heartbeat, setHeartbeat] = useState(0);
  const [nunState, setNunState] = useState<NunState>('patrol');
  const [caught, setCaught] = useState(false);
  const [fpsText, setFpsText] = useState('FPS: --');
  const [housePower, setHousePower] = useState<HousePowerSnapshot | null>(null);

  // Modals
  const [showMaps, setShowMaps] = useState(false);
  const [showFloorPlan, setShowFloorPlan] = useState(false);
  const [showManifest, setShowManifest] = useState(false);
  const [manifest, setManifest] = useState<AssetManifest | null>(null);
  const [showGraphics, setShowGraphics] = useState(false);
  const {
    quality,
    bloomEnabled,
    ssaoEnabled,
    wireframe,
    showColliders,
    setQuality,
    setBloomEnabled,
    setSsaoEnabled,
    setWireframe,
    setShowColliders,
  } = useGameStore();
  const [inspectModal, setInspectModal] = useState<{ title: string; body: string; isVictory?: boolean } | null>(null);
  const [showInventory, setShowInventory] = useState(false);
  const [keypadModal, setKeypadModal] = useState<{
    id: 'main_security' | 'attic_chest';
    title: string;
    hint: string;
    expectedCode: string;
    onSuccess: () => void;
  } | null>(null);
  const missionRef = useRef<MissionManager | null>(null);
  if (!missionRef.current) {
    missionRef.current = new MissionManager(currentMap.id);
  }
  const [missionSnap, setMissionSnap] = useState<MissionSnapshot>(() => missionRef.current!.getSnapshot());
  useEffect(() => {
    const m = missionRef.current!;
    return m.subscribe((snap) => setMissionSnap(snap));
  }, []);

  // Engine refs
  const engineRef = useRef<{
    renderer: THREE.WebGLRenderer;
    camera: THREE.PerspectiveCamera;
    assets: AssetManager;
    audio: SpatialAudio;
    post: PostProcessingPipeline;
    controller: FirstPersonController;
    built: BuiltScene | null;
    nunAI: EvilNunAI | null;
    claraMesh: THREE.Group | null;
    santaAI: CursedSantaAI | null;
    escapeRuntime: EscapeWorldRuntime | null;
    inventorySet: Set<string>;
    mapStartTime: number;
    lastCheckpoint: { x: number; y: number; z: number; yaw: number };
  } | null>(null);

  const caughtRef = useRef(caught);
  caughtRef.current = caught;

  const showFloorPlanRef = useRef(showFloorPlan);
  showFloorPlanRef.current = showFloorPlan;

  const currentMapRef = useRef(currentMap);
  currentMapRef.current = currentMap;

  const toastTimerRef = useRef<number | null>(null);
  const showToast = (title: string, subtitle: string, ms = 3500) => {
    setToast({ title, subtitle });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToast(null);
    }, ms);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;

    const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.08, 90);
    const assets = new AssetManager(renderer);
    const audio = new SpatialAudio();
    audio.setMuted(!settings.audioEnabled);

    const post = new PostProcessingPipeline(renderer, new THREE.Scene(), camera);
    const controller = new FirstPersonController(
      camera,
      canvas,
      (target) => {
        setPromptLabel(target ? target.label.replace(/^\[E\]\s*/i, '') : null);
      },
      (on) => {
        audio.playFlashlightClick();
        setFlashlightOn(on);
      },
      (isHiding, nearby) => {
        setHiding(isHiding);
        setNearbyHideLabel(nearby ? nearby.label : null);
      }
    );

    engineRef.current = {
      renderer,
      camera,
      assets,
      audio,
      post,
      controller,
      built: null,
      nunAI: null,
      claraMesh: null,
      santaAI: null,
      escapeRuntime: null,
      inventorySet: new Set<string>(),
      mapStartTime: performance.now(),
      lastCheckpoint: { x: 0, y: 1.68, z: 10.5, yaw: 0 },
    };

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      post.resize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', onResize);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyM') {
        if (document.pointerLockElement) document.exitPointerLock();
        setShowFloorPlan((v) => !v);
      } else if (e.code === 'KeyI' || e.code === 'Tab') {
        e.preventDefault();
        if (document.pointerLockElement) document.exitPointerLock();
        setShowInventory((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    let rafId = 0;
    let prev = performance.now();
    let fpsAcc = 0;
    let fpsFrames = 0;
    let hudTimer = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = (now - prev) / 1000;
      prev = now;

      const eng = engineRef.current;
      if (!eng || !eng.built || caughtRef.current) return;

      const activeMap = currentMapRef.current;
      const { speed, sprinting: isSprint, noiseLevel } = eng.controller.update(dt);
      eng.audio.updateFootsteps(dt, speed, isSprint, activeMap.theme);

      let combinedFear = 0;
      if (eng.nunAI) {
        const nunRes = eng.nunAI.update(
          dt,
          eng.camera.position,
          eng.controller.isHiding,
          eng.controller.isCrouching,
          eng.controller.flashlightOn && eng.controller.beamBattery > 0.2,
          noiseLevel,
          eng.audio
        );
        combinedFear = nunRes.heartbeatIntensity;
        if (nunRes.caught) {
          eng.audio.playJumpscare();
          if (document.pointerLockElement) document.exitPointerLock();
          setCaught(true);
        }
        if (hudTimer === 0) {
          setHeartbeat(nunRes.heartbeatIntensity);
          setNunState(nunRes.state);
        }
      }

      if (eng.claraMesh) {
        const gt = now * 0.0015;
        eng.claraMesh.position.y = eng.claraMesh.userData.baseY + Math.sin(gt * 1.8) * 0.08;
        eng.claraMesh.rotation.y = Math.sin(gt * 0.6) * 0.35;
      }
      if (eng.santaAI) {
        const santaRes = eng.santaAI.update(
          dt,
          eng.camera.position,
          eng.controller.isHiding,
          eng.controller.isCrouching,
          eng.controller.flashlightOn && eng.controller.beamBattery > 0.2,
          noiseLevel
        );
        combinedFear = Math.max(combinedFear, santaRes.threatIntensity);
        if (santaRes.hitPlayer && !caughtRef.current) {
          eng.audio.playJumpscare();
          eng.santaAI.triggerVictory();
          if (document.pointerLockElement) document.exitPointerLock();
          setCaught(true);
        }
      }
      eng.controller.setFearLevel(combinedFear);
      eng.escapeRuntime?.update(now * 0.001);

      hudTimer += dt;
      if (hudTimer >= 0.1) {
        hudTimer = 0;
        setStamina(Math.round(eng.controller.stamina));
        setBeam(Math.round(eng.controller.beamBattery));
        setCrouching(eng.controller.isCrouching);
        setSprinting(isSprint && speed > 0.5);

        const yaw = new THREE.Euler().setFromQuaternion(eng.camera.quaternion, 'YXZ').y;
        mansionMapBridge.syncPlayerPosition(
          eng.camera.position.x,
          eng.camera.position.y - 1.68,
          eng.camera.position.z,
          yaw
        );
        if (minimapRef.current) {
          renderFloorPlan(
            minimapRef.current,
            activeMap,
            eng.camera.position.x,
            eng.camera.position.z,
            yaw,
            eng.inventorySet,
            false,
            eng.camera.position.y - 1.68
          );
        }
        if (showFloorPlanRef.current && largeFpRef.current) {
          renderFloorPlan(
            largeFpRef.current,
            activeMap,
            eng.camera.position.x,
            eng.camera.position.z,
            yaw,
            eng.inventorySet,
            true,
            eng.camera.position.y - 1.68
          );
        }
      }

      const t = now * 0.001;
      for (const d of eng.built.animatedDoors) {
        const dfy = d.def.floorY ?? 0;
        const dx = eng.camera.position.x - d.def.x;
        const dz = eng.camera.position.z - d.def.z;
        const dy = Math.abs(eng.camera.position.y - 1.68 - dfy);
        const distSq = dx * dx + dz * dz;

        if (!d.isOpen && !d.locked && dy < 1.2 && distSq < 2.25) {
          d.isOpen = true;
          d.targetAngle = Math.PI * 0.48;
          d.collider.active = false;
          eng.audio.playDoorOpen(activeMap.theme === 'bunker');
          eng.nunAI?.hearNoise(d.def.x, d.def.z, 8.5, dfy, 'door');
          eng.santaAI?.hearNoise(d.def.x, d.def.z, 12.0, dfy, 'door');
        } else if (
          !d.isOpen &&
          d.locked &&
          d.def.requiredItem &&
          eng.inventorySet.has(d.def.requiredItem) &&
          dy < 1.2 &&
          distSq < 2.25
        ) {
          d.locked = false;
          d.isOpen = true;
          d.targetAngle = Math.PI * 0.48;
          d.collider.active = false;
          eng.audio.playDoorOpen(activeMap.theme === 'bunker');
          showToast('DOOR UNLOCKED', `${d.def.label} (${d.def.requiredItem})`, 4000);
          if (d.def.isExit) {
            const secs = ((performance.now() - eng.mapStartTime) / 1000).toFixed(1);
            if (document.pointerLockElement) document.exitPointerLock();
            onLevelComplete?.();
            setInspectModal({
              title: `ESCAPED: ${activeMap.name}`,
              body: `You unlocked the exit and escaped ${activeMap.name} in ${secs}s. The next connected level is now unlocked on the Escape Map!`,
              isVictory: true,
            });
          }
        }
        d.currentAngle = THREE.MathUtils.lerp(d.currentAngle, d.targetAngle, Math.min(1, dt * 8));
        d.pivot.rotation.y = d.currentAngle;
      }

      if (eng.built.basementRuntime) {
        eng.built.basementRuntime.update(t, dt);
      } else {
        for (const al of eng.built.animatedLights) {
          if (al.flicker === 'subtle') {
            al.light.intensity = al.baseIntensity * (0.94 + Math.sin(t * 7 + al.phase) * 0.06);
          } else if (al.flicker === 'broken') {
            const s = Math.sin(t * 23 + al.phase) * Math.sin(t * 7.3 + al.phase);
            al.light.intensity = s > 0.35 ? al.baseIntensity * 0.15 : al.baseIntensity;
          } else if (al.flicker === 'emergency_pulse') {
            al.light.intensity = al.baseIntensity * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 3.2 + al.phase)));
          }
        }
      }
      eng.built.secondFloorRuntime?.update(t, dt, eng.camera.position);
      eng.built.atticRuntime?.update(t, dt, eng.camera.position);

      for (const pts of eng.built.dustSystems) {
        pts.rotation.y += dt * 0.03;
      }

      for (let i = 0; i < eng.built.animatedCurtains.length; i++) {
        eng.built.animatedCurtains[i].rotation.z = Math.sin(t * 1.4 + i) * 0.025;
      }

      if (eng.built.rainSystem) {
        const attr = eng.built.rainSystem.points.geometry.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        const fallSpeed = eng.built.rainSystem.isSnow ? 1.8 : 14.0;
        for (let i = 1; i < arr.length; i += 3) {
          arr[i] -= fallSpeed * dt;
          if (arr[i] < 0) arr[i] = 16;
        }
        attr.needsUpdate = true;
      }

      for (const sp of eng.built.sparkSystems) {
        sp.timer += dt;
        sp.points.visible = Math.sin(t * 19) > 0.72;
      }

      eng.post.render(t);

      fpsAcc += dt;
      fpsFrames++;
      if (fpsAcc >= 0.5) {
        setFpsText(`FPS: ${Math.round(fpsFrames / fpsAcc)} · Tris: ${eng.renderer.info.render.triangles.toLocaleString()}`);
        fpsAcc = 0;
        fpsFrames = 0;
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      if (document.pointerLockElement) document.exitPointerLock();
      audio.stopAmbience();
      controller.dispose();
      post.dispose();
      engineRef.current?.escapeRuntime?.dispose();
      engineRef.current?.nunAI?.dispose();
      engineRef.current?.santaAI?.dispose();
      engineRef.current?.built?.dispose();
      renderer.dispose();
    };
  }, []);

  // Load selected map into the active 3D engine
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setObjectiveText(currentMap.escapeObjective);
      setInventory([]);
      eng.inventorySet.clear();
      eng.mapStartTime = performance.now();

      if (eng.escapeRuntime) {
        eng.escapeRuntime.dispose();
        eng.escapeRuntime = null;
      }
      if (eng.nunAI) {
        eng.nunAI.dispose();
        eng.nunAI = null;
      }
      if (eng.santaAI) {
        eng.santaAI.dispose();
        eng.santaAI = null;
      }
      if (eng.built) {
        eng.built.dispose();
        eng.built = null;
      }

      try {
        const built = await buildEscapeScene(currentMap, eng.renderer, eng.assets, eng.audio, {
          onPickupItem: (_id, name, desc) => {
            eng.inventorySet.add(name);
            setInventory(Array.from(eng.inventorySet));
            eng.lastCheckpoint = {
              x: eng.camera.position.x,
              y: eng.camera.position.y,
              z: eng.camera.position.z,
              yaw: 0,
            };
            eng.audio.playCheckpointSave();
            showToast('CHECKPOINT SAVED', `Collected: ${name}`, 4000);
            setObjectiveText(`Recovered ${name}. ${desc}`);
          },
          onPickupBattery: (amount) => {
            eng.controller.addBattery(amount);
            setBeam(Math.round(eng.controller.beamBattery));
            showToast('BATTERY RESTORED', `+${amount}% Flashlight Charge`, 3000);
          },
          onNoiseEvent: (nx, nz, radius, floorY) => {
            const fy = floorY ?? eng.camera.position.y - 1.68;
            eng.nunAI?.hearNoise(nx, nz, radius, fy, 'drop');
            eng.santaAI?.hearNoise(nx, nz, radius * 1.15, fy, 'drop');
          },
          onInspect: (title, body) => {
            if (document.pointerLockElement) document.exitPointerLock();
            setInspectModal({ title, body });
          },
          onEscapeVictory: () => {
            const secs = ((performance.now() - eng.mapStartTime) / 1000).toFixed(1);
            if (document.pointerLockElement) document.exitPointerLock();
            onLevelComplete?.();
            setInspectModal({
              title: `ESCAPED: ${currentMap.name}`,
              body: `You unlocked the exit and escaped ${currentMap.name} in ${secs}s. The next connected level is now unlocked on the Escape Map!`,
              isVictory: true,
            });
          },
          onStatusToast: (msg) => {
            showToast('NOTICE', msg, 3500);
          },
          onPowerChange: (snap) => {
            setHousePower(snap);
          },
          onTeleportToFloor: (tx, tFloorY, tz, tYaw) => {
            eng.controller.teleportToFloor(tx, tFloorY, tz, tYaw);
          },
          hasItem: (itemName) => eng.inventorySet.has(itemName),
        });

        if (cancelled) {
          built.dispose();
          return;
        }

        eng.built = built;
        eng.nunAI = new EvilNunAI(built.scene, currentMap.rooms, built.colliders);
        const mission = missionRef.current!;
        mission.loadFromStorage(currentMap.id);
        const diff = DIFFICULTY_MULTIPLIERS[mission.getDifficulty()];
        eng.nunAI.setDifficultyScale(diff.nunSpeed, diff.nunHearing, diff.nunSight);

        // Build all 3 independent escape routes, glowing collectibles & puzzle mechanisms
        eng.escapeRuntime = buildEscapeWorldSystems(
          built.scene,
          built.interactables,
          mission,
          eng.audio,
          {
            onToast: (title, msg) => showToast(title, msg, 4200),
            onInspectDocument: (item) => {
              if (document.pointerLockElement) document.exitPointerLock();
              setInspectModal({ title: item.name.toUpperCase(), body: item.readableText ?? item.description });
            },
            onOpenKeypad: (cfg) => {
              if (document.pointerLockElement) document.exitPointerLock();
              setKeypadModal(cfg);
            },
            onNoiseEvent: (nx, nz, radius, floorY) => {
              eng.nunAI?.hearNoise(nx, nz, radius, floorY, 'door');
              eng.santaAI?.hearNoise(nx, nz, radius * 1.15, floorY, 'door');
            },
            onCheckpoint: () => {
              const cp = {
                x: eng.camera.position.x,
                y: eng.camera.position.y,
                z: eng.camera.position.z,
                yaw: new THREE.Euler().setFromQuaternion(eng.camera.quaternion, 'YXZ').y,
              };
              eng.lastCheckpoint = cp;
              mission.setCheckpoint(cp);
            },
            onTriggerEnding: (route: EscapeRouteId) => {
              if (document.pointerLockElement) document.exitPointerLock();
              onLevelComplete?.();
              // Short cinematic camera push toward the unlocked escape opening
              const targetZ = route === 'main_door' ? eng.camera.position.z + 2.2 : eng.camera.position.z - 2.0;
              gsap.to(eng.camera.position, {
                z: targetZ,
                y: eng.camera.position.y + (route === 'attic' ? 0.65 : 0.08),
                duration: 1.5,
                ease: 'power2.inOut',
                onComplete: () => {
                  mission.triggerEscape(route);
                },
              });
            },
          }
        );

        // Spawn Clara (helpful spirit) near the 2nd room
        const claraRoom = currentMap.rooms[Math.min(2, currentMap.rooms.length - 1)];
        if (claraRoom) {
          const { group: claraGroup } = buildClaraGhostMesh();
          const cy = claraRoom.floorY ?? 0;
          claraGroup.position.set(claraRoom.x + 1.4, cy, claraRoom.z - 1.2);
          claraGroup.userData.baseY = cy;
          built.scene.add(claraGroup);
          eng.claraMesh = claraGroup;
        } else {
          eng.claraMesh = null;
        }

        // Spawn modular Cursed Santa patrolling exterior grounds if exterior exists
        if (currentMap.exterior) {
          const guardPoints = currentMap.items
            .filter((it) => it.y >= -0.5 && it.y < 2.5)
            .slice(0, 3)
            .map((it) => new THREE.Vector3(it.x, 0, it.z));
          const patrolPoints = [
            new THREE.Vector3(17.5, 0, 0),
            new THREE.Vector3(12.5, 0, 12.5),
            new THREE.Vector3(0, 0, 17.5),
            new THREE.Vector3(-12.5, 0, 12.5),
            new THREE.Vector3(-17.5, 0, 0),
            new THREE.Vector3(-12.5, 0, -12.5),
            new THREE.Vector3(0, 0, -17.5),
            new THREE.Vector3(12.5, 0, -12.5),
          ];
          eng.santaAI = new CursedSantaAI(built.scene, {
            patrolPoints,
            guardPoints,
            colliders: built.colliders,
            muted: eng.audio.isMuted(),
          });
        } else {
          eng.santaAI = null;
        }
        const savedCp = mission.getCheckpoint();
        eng.lastCheckpoint = savedCp ?? { ...currentMap.spawn };
        setCaught(false);
        setHiding(false);
        setHeartbeat(0);
        built.scene.add(eng.camera);
        eng.post.setSceneAndCamera(built.scene, eng.camera);
        eng.controller.setSpawn(
          eng.lastCheckpoint.x,
          eng.lastCheckpoint.y,
          eng.lastCheckpoint.z,
          eng.lastCheckpoint.yaw
        );
        eng.controller.setColliders(built.colliders);
        eng.controller.setWalkableSurfaces(built.walkables);
        eng.controller.setInteractables(built.interactables);
        eng.controller.setHidingSpots(built.hidingSpots);
        eng.audio.startAmbience(currentMap.theme);
        setHousePower(built.basementRuntime ? built.basementRuntime.getPowerSnapshot() : null);
      } catch (err) {
        console.error('[EscapeForge] Failed to load map:', currentMap.id, err);
        if (!cancelled) {
          showToast('MAP LOAD ERROR', `Could not load ${currentMap.name}. Try another map.`, 5000);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [currentMap]);

  const handleOpenManifest = async () => {
    if (document.pointerLockElement) document.exitPointerLock();
    setShowManifest(true);
    if (!manifest && engineRef.current) {
      try {
        const m = await engineRef.current.assets.getManifest();
        setManifest(m);
      } catch (err) {
        console.error('[EscapeForge] Failed to load manifest:', err);
        showToast('MANIFEST UNAVAILABLE', 'Could not load asset manifest right now.', 4000);
      }
    }
  };

  const filteredMaps = ALL_MAPS;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#464c56] text-[#eef2f6] select-none">
      <canvas
        ref={canvasRef}
        onClick={() => {
          if (!showMaps && !showFloorPlan && !showManifest && !showGraphics && !inspectModal && !caught) {
            engineRef.current?.controller.requestPointerLock();
          }
        }}
        className="block w-full h-full cursor-crosshair"
      />

      {/* Heartbeat / Nun Proximity Danger Vignette */}
      {heartbeat > 0.15 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-10 transition-opacity duration-200"
          style={{
            opacity: Math.min(0.85, heartbeat * 0.9),
            background:
              'radial-gradient(circle at center, transparent 48%, rgba(147, 0, 10, 0.55) 100%)',
          }}
        />
      )}

      {/* Hiding Overlay */}
      {hiding && (
        <div className="fixed inset-x-0 top-20 flex justify-center pointer-events-none z-25">
          <div className="px-4 py-1.5 rounded-sm bg-[#0a0e14]/90 border border-[#60a5fa]/60 text-xs font-bold tracking-widest text-[#93c5fd]">
            HIDING — PRESS [H] TO EXIT
          </div>
        </div>
      )}

      {/* Nun Alert Status when chasing, attacking, screaming, staring or investigating nearby */}
      {heartbeat > 0.25 &&
        (nunState === 'chase' ||
          nunState === 'attack' ||
          nunState === 'scream' ||
          nunState === 'stare' ||
          nunState === 'investigate') && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 pointer-events-none z-25">
          <div
            className={`px-3.5 py-1 rounded-sm text-[11px] font-extrabold tracking-widest border ${
              nunState === 'chase' || nunState === 'attack' || nunState === 'scream'
                ? 'bg-[#7f1d1d]/90 border-[#ef4444] text-white animate-pulse'
                : 'bg-[#755400]/85 border-[#eab308] text-[#fef08a]'
            }`}
          >
            {nunState === 'chase' || nunState === 'attack' || nunState === 'scream'
              ? 'SISTER MADELINE SPOTTED YOU!'
              : nunState === 'stare'
              ? 'SHE IS STARING AT YOU...'
              : 'SHE HEARD SOMETHING...'}
          </div>
        </div>
      )}

      {/* Caught by Evil Nun Modal */}
      {caught && (
        <div className="fixed inset-0 z-50 bg-[#050204]/90 backdrop-blur-md flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#120b0e] border border-[#dc2626] rounded-md p-6 text-center shadow-2xl">
            <h2 className="font-display text-3xl font-bold text-[#ef4444] tracking-wider mb-2">
              CAUGHT BY THE EVIL NUN
            </h2>
            <p className="text-sm text-[#cbd5e1] mb-6">
              Sister Madeline found you in the dark. Respawn at your last saved checkpoint or restart the map.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                type="button"
                onClick={() => {
                  const eng = engineRef.current;
                  if (!eng) return;
                  const cp = eng.lastCheckpoint;
                  eng.controller.setSpawn(cp.x, cp.y, cp.z, cp.yaw);
                  eng.nunAI?.resetToPatrol();
                  eng.santaAI?.resetToPatrol();
                  setCaught(false);
                }}
                className="px-4 py-2.5 rounded-sm bg-[#93000a] hover:bg-[#b91c1c] text-white text-xs font-bold tracking-wider"
              >
                RESPAWN AT CHECKPOINT
              </button>
              <button
                type="button"
                onClick={() => {
                  setCaught(false);
                  setCurrentMap({ ...currentMap });
                }}
                className="px-4 py-2.5 rounded-sm bg-[#1f2430] hover:bg-[#2d3444] border border-[#374151] text-xs font-bold tracking-wider"
              >
                RESTART MAP
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top-Left: Health + Objective Card */}
      <div className="fixed top-5 left-5 flex flex-col gap-2 z-20 pointer-events-none">
        <div className="flex items-center gap-2.5 bg-[#141820]/90 border border-white/15 rounded-md px-3 py-1.5 w-52">
          <Heart className="w-3.5 h-3.5 text-[#e87a7a]" />
          <div className="flex-1 h-1.5 bg-white/15 rounded overflow-hidden">
            <div className="h-full bg-gradient-to-r from-[#e07a7a] to-[#f29b9b] w-[82%]" />
          </div>
          <span className="text-[11px] font-bold">82%</span>
        </div>
        <div className="bg-[#141820]/90 border border-white/15 border-l-4 border-l-[#eab94e] rounded-md px-3.5 py-2.5 w-72">
          <div className="flex justify-between items-center mb-1">
            <span className="text-[10px] font-extrabold tracking-widest text-[#eab94e]">OBJECTIVE</span>
            <span className="text-[11px] font-mono text-[#98a2b3]">{inventory.length > 0 ? '02 / 02' : '01 / 02'}</span>
          </div>
          <p className="text-xs font-semibold leading-snug">{objectiveText}</p>
          <div className="mt-1 flex items-center justify-between text-[11px] text-[#98a2b3]">
            <span>{currentMap.name}</span>
            {housePower && (
              <span
                className={`font-mono font-bold ${
                  housePower.powerPercent === 0
                    ? 'text-[#f87171]'
                    : housePower.powerPercent < 90
                    ? 'text-[#facc15]'
                    : 'text-[#4ade80]'
                }`}
              >
                {housePower.powerPercent === 0 ? 'BLACKOUT' : `PWR ${housePower.powerPercent}%`}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Top-Right: Menu & Controls + Item Collected Toast */}
      <div className="fixed top-5 right-5 flex flex-col items-end gap-2.5 z-20">
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => {
              if (document.pointerLockElement) document.exitPointerLock();
              setShowMaps(true);
            }}
            className="flex items-center gap-1.5 bg-[#141820]/90 border border-[#eab94e]/60 text-[#eab94e] rounded-md px-2.5 py-1.5 text-[11px] font-bold cursor-pointer hover:bg-[#1e2532]"
          >
            <Layers className="w-3.5 h-3.5" /> Maps ({ALL_MAPS.length})
          </button>
          <button
            onClick={() => {
              if (document.pointerLockElement) document.exitPointerLock();
              setShowFloorPlan(true);
            }}
            className="flex items-center gap-1.5 bg-[#141820]/90 border border-white/15 rounded-md px-2.5 py-1.5 text-[11px] font-bold cursor-pointer hover:border-[#eab94e]"
          >
            <MapIcon className="w-3.5 h-3.5" /> Floor Plan [M]
          </button>
          <button
            onClick={() => {
              if (document.pointerLockElement) document.exitPointerLock();
              onOpenParishMap();
            }}
            className="flex items-center gap-1.5 bg-[#141820]/90 border border-white/15 rounded-md px-2.5 py-1.5 text-[11px] font-bold cursor-pointer hover:border-[#eab94e]"
          >
            <Compass className="w-3.5 h-3.5" /> Parish Map
          </button>
          <button
            onClick={() => {
              if (document.pointerLockElement) document.exitPointerLock();
              onOpenCodex();
            }}
            className="flex items-center gap-1.5 bg-[#141820]/90 border border-white/15 rounded-md px-2.5 py-1.5 text-[11px] font-bold cursor-pointer hover:border-[#eab94e]"
          >
            <BookOpen className="w-3.5 h-3.5" /> Codex
          </button>
          <button
            onClick={handleOpenManifest}
            className="bg-[#141820]/90 border border-white/15 rounded-md px-2.5 py-1.5 text-[11px] font-bold cursor-pointer hover:border-[#eab94e]"
          >
            Manifest
          </button>
          <button
            onClick={() => {
              if (document.pointerLockElement) document.exitPointerLock();
              setShowGraphics(true);
            }}
            className="flex items-center gap-1 bg-[#141820]/90 border border-white/15 rounded-md px-2.5 py-1.5 text-[11px] font-bold cursor-pointer hover:border-[#eab94e]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              const next = !settings.audioEnabled;
              onUpdateSettings({ ...settings, audioEnabled: next });
              engineRef.current?.audio.setMuted(!next);
            }}
            className="bg-[#141820]/90 border border-white/15 rounded-md px-2.5 py-1.5 text-[11px] font-bold cursor-pointer hover:border-[#eab94e]"
          >
            {settings.audioEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => {
              if (document.pointerLockElement) document.exitPointerLock();
              onQuitToMenu();
            }}
            title="Main Menu"
            className="bg-[#141820]/90 border border-white/15 rounded-md px-2.5 py-1.5 text-[11px] font-bold cursor-pointer hover:border-[#eab94e]"
          >
            <Pause className="w-3.5 h-3.5" />
          </button>
        </div>

        {toast && (
          <div className="flex items-center gap-2.5 bg-[#141820]/95 border border-[#eab94e]/70 rounded-md px-3.5 py-2">
            <KeyRound className="w-4 h-4 text-[#eab94e]" />
            <div>
              <div className="text-[9px] font-extrabold tracking-widest text-[#eab94e]">{toast.title}</div>
              <div className="text-xs font-semibold">{toast.subtitle}</div>
            </div>
          </div>
        )}
      </div>

      {/* Center Crosshair & [E] / [H] Prompts */}
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white/90 shadow pointer-events-none z-10" />
      {(promptLabel || (nearbyHideLabel && !hiding)) && (
        <div className="fixed top-[calc(50%+28px)] left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-none z-20">
          {promptLabel && (
            <div className="flex items-center gap-2.5 bg-[#12161d]/95 border border-white/20 rounded-md px-4 py-2 text-xs font-bold tracking-wider uppercase">
              <span className="inline-flex items-center justify-center w-5 h-5 bg-[#eab94e] text-[#141820] rounded font-black">E</span>
              <span>{promptLabel}</span>
            </div>
          )}
          {nearbyHideLabel && !hiding && (
            <div className="flex items-center gap-2 bg-[#12161d]/95 border border-[#60a5fa]/40 rounded-md px-3.5 py-1.5 text-[11px] font-bold tracking-wider uppercase text-[#93c5fd]">
              <span className="inline-flex items-center justify-center w-5 h-5 bg-[#1d3557] text-white rounded font-black">H</span>
              <span>Hide in {nearbyHideLabel}</span>
            </div>
          )}
        </div>
      )}

      {/* Bottom-Left: Stamina + [C] CROUCH / [SHIFT] RUN */}
      <div className="fixed bottom-5 left-5 flex flex-col gap-2 z-15 pointer-events-none">
        <div className="flex items-center gap-2.5 bg-[#141820]/90 border border-white/15 rounded-md px-3 py-1.5 w-52">
          <span className="text-xs">🏃</span>
          <div className="flex-1 h-1.5 bg-white/15 rounded overflow-hidden">
            <div className="h-full bg-gradient-to-r from-[#7ea8e8] to-[#b5d0ff]" style={{ width: `${stamina}%` }} />
          </div>
          <span className="text-[11px] font-bold">{stamina}%</span>
        </div>
        <div className="flex gap-2">
          <span
            className={`bg-[#141820]/90 border rounded px-2.5 py-1 text-[11px] font-bold ${
              crouching ? 'border-[#eab94e] text-[#eab94e]' : 'border-white/15 text-[#98a2b3]'
            }`}
          >
            [C] CROUCH
          </span>
          <span
            className={`bg-[#141820]/90 border rounded px-2.5 py-1 text-[11px] font-bold ${
              sprinting ? 'border-[#eab94e] text-[#eab94e]' : 'border-white/15 text-[#98a2b3]'
            }`}
          >
            [SHIFT] RUN
          </span>
        </div>
        <div className="text-[10px] text-white/60">{fpsText}</div>
      </div>

      {/* Bottom-Center: 4-Slot Hotbar */}
      <div className="fixed bottom-5 left-1/2 -translate-x-1/2 flex gap-2 z-15 pointer-events-none">
        <div
          className={`relative w-14 h-14 bg-[#141820]/90 rounded-md flex items-center justify-center ${
            flashlightOn ? 'border-2 border-[#eab94e]' : 'border border-white/15'
          }`}
        >
          <Flashlight className="w-5 h-5 text-[#eab94e]" />
          <span className="absolute bottom-0.5 right-1.5 text-[10px] font-bold text-[#98a2b3]">1</span>
        </div>
        <div className="relative w-14 h-14 bg-[#141820]/90 border border-white/15 rounded-md flex items-center justify-center">
          {inventory.length > 0 && <KeyRound className="w-5 h-5 text-[#eab94e]" />}
          <span className="absolute bottom-0.5 right-1.5 text-[10px] font-bold text-[#98a2b3]">2</span>
        </div>
        <div className="relative w-14 h-14 bg-[#141820]/90 border border-white/15 rounded-md flex items-center justify-center">
          <span className="absolute bottom-0.5 right-1.5 text-[10px] font-bold text-[#98a2b3]">3</span>
        </div>
        <div className="relative w-14 h-14 bg-[#141820]/90 border border-white/15 rounded-md flex items-center justify-center">
          <span className="absolute bottom-0.5 right-1.5 text-[10px] font-bold text-[#98a2b3]">4</span>
        </div>
      </div>

      {/* Bottom-Right: Minimap + [F] Beam */}
      <div className="fixed bottom-5 right-5 flex flex-col items-end gap-2.5 z-15">
        <div className="p-1.5 bg-[#141820]/90 border border-white/15 rounded-lg text-center">
          <canvas ref={minimapRef} width={148} height={148} className="block rounded" />
          <div className="text-[9px] tracking-wider text-[#98a2b3] mt-1">2D FLOOR PLAN [M]</div>
        </div>
        <div className="flex items-center gap-2.5 bg-[#141820]/90 border border-white/15 rounded-md px-3 py-2 w-44">
          <Flashlight className="w-4 h-4 text-[#eab94e]" />
          <div className="flex-1 flex flex-col gap-1">
            <div className="flex justify-between text-[10px] font-bold">
              <span>[F] LANTERN</span>
              <span>{beam}%</span>
            </div>
            <div className="h-1 bg-white/15 rounded overflow-hidden">
              <div className="h-full bg-[#eab94e]" style={{ width: `${beam}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* Loading Overlay */}
      {loading && (
        <div className="fixed inset-0 bg-[#121720]/92 flex items-center justify-center z-50">
          <div className="text-center">
            <div className="w-9 h-9 border-3 border-white/15 border-t-[#eab94e] rounded-full animate-spin mx-auto mb-3" />
            <h2 className="text-lg font-bold">Loading {currentMap.name}...</h2>
            <p className="text-xs text-[#98a2b3] mt-1">Streaming PBR textures & GLB 3D architecture</p>
          </div>
        </div>
      )}

      {/* Map Library Modal */}
      {showMaps && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-40 p-5">
          <div className="bg-[#121720] border border-white/15 rounded-xl p-5 w-[520px] max-w-[96vw] flex flex-col gap-3">
            <div className="flex justify-between items-start">
              <div>
                <h2 className="text-lg font-bold">EscapeForge 3D Map ({ALL_MAPS.length})</h2>
                <p className="text-xs text-[#98a2b3]">Main interconnected haunted parish complex</p>
              </div>
              <button onClick={() => setShowMaps(false)} className="p-1.5 rounded bg-white/10 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-1 gap-3">
              {filteredMaps.map((m) => (
                <div
                  key={m.id}
                  onClick={() => {
                    setShowMaps(false);
                    setCurrentMap(m);
                  }}
                  className={`p-3 rounded-lg border cursor-pointer transition ${
                    m.id === currentMap.id ? 'border-[#5ce08a] bg-white/5' : 'border-white/10 bg-white/[0.03] hover:border-[#eab94e]'
                  }`}
                >
                  <div className="flex gap-1.5 flex-wrap mb-1.5">
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-white/10">{m.theme}</span>
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-white/10">{m.difficulty}</span>
                  </div>
                  <h3 className="text-sm font-bold">{m.name}</h3>
                  <p className="text-xs text-[#98a2b3] mt-1">{m.subtitle}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Detailed Floor Plan Modal */}
      {showFloorPlan && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-40 p-5">
          <div className="bg-[#121720] border border-white/15 rounded-xl p-5 w-[720px] max-w-[96vw] flex flex-col gap-3">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-bold">{currentMap.name} — 2D Floor Plan</h2>
              <button onClick={() => setShowFloorPlan(false)} className="p-1.5 rounded bg-white/10 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <canvas ref={largeFpRef} width={680} height={460} className="w-full rounded-lg border border-white/10" />
          </div>
        </div>
      )}

      {/* Asset Manifest Modal */}
      {showManifest && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-40 p-5">
          <div className="bg-[#121720] border border-white/15 rounded-xl p-5 w-[980px] max-w-[96vw] max-h-[85vh] flex flex-col gap-3">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-lg font-bold">Verified Asset & Texture Manifest</h2>
                <p className="text-xs text-[#98a2b3]">{manifest ? `${manifest.models.length} GLB models · ${manifest.textureSets.length} PBR texture sets` : 'Loading...'}</p>
              </div>
              <button onClick={() => setShowManifest(false)} className="p-1.5 rounded bg-white/10 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="overflow-auto border border-white/10 rounded-lg">
              <table className="w-full text-xs text-left">
                <thead className="bg-white/5 text-[#eab94e]">
                  <tr>
                    <th className="p-2">Asset</th>
                    <th className="p-2">Category</th>
                    <th className="p-2">Path</th>
                    <th className="p-2">Tris</th>
                    <th className="p-2">License</th>
                  </tr>
                </thead>
                <tbody>
                  {manifest?.models.map((m) => (
                    <tr key={m.name} className="border-t border-white/5">
                      <td className="p-2 font-semibold">{m.name}</td>
                      <td className="p-2">{m.category}</td>
                      <td className="p-2 font-mono">{m.filePath}</td>
                      <td className="p-2">{m.triangles}</td>
                      <td className="p-2">{m.license}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Graphics Settings Modal */}
      {showGraphics && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-40 p-5">
          <div className="bg-[#121720] border border-white/15 rounded-xl p-5 w-96 flex flex-col gap-4">
            <div className="flex justify-between items-center">
              <h2 className="text-base font-bold">Graphics & Post-Processing</h2>
              <button onClick={() => setShowGraphics(false)} className="p-1.5 rounded bg-white/10 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <label className="text-xs flex flex-col gap-1.5">
              Quality Tier
              <select
                value={quality}
                onChange={(e) => {
                  const q = e.target.value as QualityTier;
                  setQuality(q);
                  engineRef.current?.post.setQuality(q);
                }}
                className="bg-[#1a2230] border border-white/15 rounded p-2 text-xs"
              >
                <option value="high">High (2x DPR, Shadows, Bloom)</option>
                <option value="medium">Medium (1.5x DPR, Shadows, Bloom)</option>
                <option value="performance">Performance (1x DPR, Fast)</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={ssaoEnabled}
                onChange={(e) => {
                  setSsaoEnabled(e.target.checked);
                  engineRef.current?.post.setSSAO(e.target.checked);
                }}
              />
              Screen-Space Ambient Occlusion (SSAO)
            </label>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={bloomEnabled}
                onChange={(e) => {
                  setBloomEnabled(e.target.checked);
                  engineRef.current?.post.setBloom(e.target.checked);
                }}
              />
              UnrealBloom Post-Processing
            </label>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={wireframe}
                onChange={(e) => {
                  setWireframe(e.target.checked);
                  engineRef.current?.built?.setWireframe(e.target.checked);
                }}
              />
              Wireframe Debug Mode
            </label>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={showColliders}
                onChange={(e) => {
                  setShowColliders(e.target.checked);
                  engineRef.current?.built?.setShowColliders(e.target.checked);
                }}
              />
              Show Collision Boundaries
            </label>
          </div>
        </div>
      )}

      {/* Inspect / Victory Modal */}
      {inspectModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-40 p-5">
          <div className="bg-[#121720] border border-[#eab94e]/50 rounded-xl p-5 w-[440px] flex flex-col gap-3">
            <div className="flex justify-between items-center">
              <h2 className="text-base font-bold text-[#eab94e]">{inspectModal.title}</h2>
              <button onClick={() => setInspectModal(null)} className="p-1.5 rounded bg-white/10 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-sm text-[#dce4ec] leading-relaxed">{inspectModal.body}</p>
            {inspectModal.isVictory && (
              <button
                type="button"
                onClick={() => {
                  setInspectModal(null);
                  onOpenParishMap();
                }}
                className="mt-1 w-full py-2.5 rounded-sm bg-[#93000a] hover:bg-[#b91c1c] text-white text-xs font-bold tracking-wider uppercase cursor-pointer"
              >
                Open Escape Map (Next Level Unlocked)
              </button>
            )}
          </div>
        </div>
      )}
      {/* Three-Route Survival Mission Tracker, Inventory, Keypad & Endings */}
      <MissionHUD
        snapshot={missionSnap}
        showInventory={showInventory}
        onToggleInventory={() => {
          if (!showInventory && document.pointerLockElement) document.exitPointerLock();
          setShowInventory((v) => !v);
        }}
        onSelectRoute={(route) => missionRef.current?.setRoute(route)}
        onSelectItem={(id) => {
          missionRef.current?.selectItem(id);
          showToast('ITEM SELECTED', 'Approach the matching lock or mechanism and press [E].', 2800);
        }}
        onInspectDocument={(item) => {
          setShowInventory(false);
          setInspectModal({ title: item.name.toUpperCase(), body: item.readableText ?? item.description });
        }}
        onSetDifficulty={(d) => {
          missionRef.current?.setDifficulty(d);
          const mult = DIFFICULTY_MULTIPLIERS[d];
          engineRef.current?.nunAI?.setDifficultyScale(mult.nunSpeed, mult.nunHearing, mult.nunSight);
          showToast('DIFFICULTY UPDATED', `${mult.label} mode active.`, 2600);
        }}
        onResetProgress={() => {
          missionRef.current?.reset(currentMap.id);
          engineRef.current?.escapeRuntime?.syncFromMission();
          engineRef.current?.controller.setSpawn(
            currentMap.spawn.x,
            currentMap.spawn.y,
            currentMap.spawn.z,
            currentMap.spawn.yaw
          );
          engineRef.current?.nunAI?.resetToPatrol();
          setShowInventory(false);
          showToast('MISSION RESET', 'All escape routes reset for a fresh run.', 3000);
        }}
        keypad={keypadModal}
        onCloseKeypad={() => setKeypadModal(null)}
        onQuitToMenu={onQuitToMenu}
      />
    </div>
  );
}
