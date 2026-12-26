import * as THREE from 'three';
import gsap from 'gsap';
import type {
  DoorDef,
  EscapeMapDef,
  LightDef,
  RoomDef,
  StorytellingDef,
  WalkableSurfaceDef,
} from '../types/map';
import { AssetManager } from './AssetManager';
import { addGothicDetails, brokenGlassTexture } from './GothicDetails';
import {
  buildHauntedBasementWing,
  type BasementRuntime,
  type HousePowerSnapshot,
  type PowerCircuitId,
  type PowerLightEntry,
} from './BasementBuilder';
import { buildHauntedSecondFloor, type SecondFloorRuntime } from './SecondFloorBuilder';
import { buildHauntedAttic, type AtticRuntime } from './AtticBuilder';
import type { AABB2D, InteractableTarget } from './FirstPersonController';
import type { SpatialAudio } from './SpatialAudio';

export interface AnimatedLight {
  light: THREE.Light;
  baseIntensity: number;
  flicker: NonNullable<LightDef['flicker']>;
  phase: number;
}

export interface AnimatedDoor {
  def: DoorDef;
  pivot: THREE.Group;
  collider: AABB2D;
  isOpen: boolean;
  targetAngle: number;
  currentAngle: number;
  locked: boolean;
}

export interface HidingSpot {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  exitX: number;
  exitZ: number;
}

export interface BuiltScene {
  scene: THREE.Scene;
  colliders: AABB2D[];
  walkables: WalkableSurfaceDef[];
  interactables: InteractableTarget[];
  hidingSpots: HidingSpot[];
  animatedLights: AnimatedLight[];
  animatedDoors: AnimatedDoor[];
  animatedCurtains: THREE.Object3D[];
  rainSystem: { points: THREE.Points; isSnow: boolean } | null;
  dustSystems: THREE.Points[];
  sparkSystems: Array<{ points: THREE.Points; timer: number }>;
  basementRuntime: BasementRuntime | null;
  secondFloorRuntime: SecondFloorRuntime | null;
  atticRuntime: AtticRuntime | null;
  setWireframe: (enabled: boolean) => void;
  setShowColliders: (enabled: boolean) => void;
  dispose: () => void;
}

export interface SceneCallbacks {
  onPickupItem: (itemId: string, itemName: string, description: string) => void;
  onPickupBattery?: (amount: number) => void;
  onNoiseEvent?: (x: number, z: number, radius: number, floorY?: number) => void;
  onInspect: (title: string, text: string) => void;
  onEscapeVictory: () => void;
  onStatusToast: (msg: string) => void;
  onPowerChange?: (snap: HousePowerSnapshot) => void;
  onTeleportToFloor?: (x: number, floorY: number, z: number, yaw?: number) => void;
  hasItem: (itemId: string) => boolean;
}

const WALL_THICKNESS = 0.22;
const DOOR_HALF_W = 0.56;
const DOOR_HEIGHT = 2.30;

export async function buildEscapeScene(
  map: EscapeMapDef,
  renderer: THREE.WebGLRenderer,
  assets: AssetManager,
  audio: SpatialAudio,
  callbacks: SceneCallbacks
): Promise<BuiltScene> {
  const scene = new THREE.Scene();
  // Haunted horror lighting: readable atmospheric walls with cool ambient fill + warm local pools
  const baseFog = new THREE.Color(map.fogColor).lerp(new THREE.Color('#0c1017'), 0.42);
  scene.background = baseFog;
  scene.fog = new THREE.FogExp2(baseFog.getHex(), THREE.MathUtils.clamp(map.fogDensity * 0.88, 0.028, 0.048));
  scene.environment = assets.getThemeEnvironment(renderer, map.theme);
  scene.environmentIntensity = 0.28;

  // Dark nocturnal sky dome visible through moonlit windows
  const skyGeo = new THREE.SphereGeometry(65, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color('#070a10') },
      uMid: { value: new THREE.Color('#141c2b') },
      uBot: { value: new THREE.Color('#05070b') },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uBot;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = h >= 0.0
          ? mix(uMid, uTop, smoothstep(0.0, 0.7, h))
          : mix(uMid, uBot, smoothstep(0.0, 0.7, -h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  const hemi = new THREE.HemisphereLight(
    new THREE.Color(map.ambientColor).lerp(new THREE.Color('#475870'), 0.55),
    '#1c1816',
    THREE.MathUtils.clamp(map.ambientIntensity * 0.85, 0.24, 0.42)
  );
  scene.add(hemi);

  const colliders: AABB2D[] = [];
  const walkables: WalkableSurfaceDef[] = [...(map.walkables ?? [])];
  const interactables: InteractableTarget[] = [];
  const hidingSpots: HidingSpot[] = [];
  const animatedLights: AnimatedLight[] = [];
  const animatedDoors: AnimatedDoor[] = [];
  const animatedCurtains: THREE.Object3D[] = [];
  const powerLights: PowerLightEntry[] = [];
  let rainSystem: { points: THREE.Points; isSnow: boolean } | null = null;
  const dustSystems: THREE.Points[] = [];
  const sparkSystems: Array<{ points: THREE.Points; timer: number }> = [];

  // 0. Build Exterior Grounds & Weather (if defined)
  if (map.exterior) {
    const extSize = map.exterior.size ?? 64;
    const groundMat = await assets.createPBRMaterial(map.exterior.groundTex, extSize / 4, extSize / 4);
    const groundGeo = new THREE.PlaneGeometry(extSize, extSize);
    groundGeo.setAttribute('uv2', groundGeo.attributes.uv);
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = -0.02;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // Exterior falling rain/snow particles disabled so they never clip through roofs and ceilings inside the house.
  }

  // 0b. Moonlight / Exterior Directional Key Light
  if (map.exterior) {
    const moonDir = new THREE.DirectionalLight(map.exterior.snow ? '#d8e8ff' : '#9eb8e6', 1.35);
    moonDir.position.set(-18, 24, 16);
    moonDir.castShadow = true;
    moonDir.shadow.mapSize.set(1024, 1024);
    moonDir.shadow.camera.near = 2;
    moonDir.shadow.camera.far = 75;
    moonDir.shadow.camera.left = -22;
    moonDir.shadow.camera.right = 22;
    moonDir.shadow.camera.top = 22;
    moonDir.shadow.camera.bottom = -22;
    moonDir.shadow.bias = -0.0006;
    scene.add(moonDir);
  }

  // 1. Build Rooms (floors, ceilings, baseboards, walls with doorway cutouts, windows)
  for (const room of map.rooms) {
    await buildRoom(room, map.doors, scene, assets, colliders, walkables);
  }

  addGothicDetails(scene, map, walkables);

  // 1b. Build Layered PBR Rugs
  if (map.rugs) {
    for (const rug of map.rugs) {
      const rugMat = await assets.createPBRMaterial(rug.tex, 1, 1, { roughness: 0.9 });
      const rugMesh = new THREE.Mesh(new THREE.BoxGeometry(rug.width, 0.016, rug.depth), rugMat);
      rugMesh.position.set(rug.x, 0.008, rug.z);
      rugMesh.rotation.y = rug.rotY ?? 0;
      rugMesh.receiveShadow = true;
      scene.add(rugMesh);
    }
  }

  // 1c. Build Upper-Level Walkable Mezzanine Balconies (for walkable staircases)
  const balconyMat = await assets.createPBRMaterial(
    map.theme === 'bunker' ? 'bunker_metal_floorplate' : 'mansion_wood_parquet',
    2,
    2
  );
  const railMat = await assets.createPBRMaterial(
    map.theme === 'bunker' ? 'bunker_steel_painted' : 'mansion_wainscoting',
    1,
    1
  );
  for (const w of walkables) {
    if (w.axis === 'flat' && w.yStart > 0.5) {
      const bw = w.maxX - w.minX;
      const bd = w.maxZ - w.minZ;
      const cx = (w.minX + w.maxX) / 2;
      const cz = (w.minZ + w.maxZ) / 2;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.18, bd), balconyMat);
      slab.position.set(cx, w.yStart - 0.09, cz);
      slab.castShadow = true;
      slab.receiveShadow = true;
      scene.add(slab);
      // Side balustrade along the open east edge of the balcony (leaves stair landing clear)
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, bd), railMat);
      rail.position.set(w.maxX - 0.04, w.yStart + 0.475, cz);
      rail.castShadow = true;
      scene.add(rail);
    }
  }

  // 2. Build Doors (GLB door leaves + frames + interactables)
  const frameMat = await assets.createPBRMaterial(
    map.theme === 'bunker'
      ? 'bunker_steel_painted'
      : map.theme === 'hospital'
      ? 'hospital_metal_brushed'
      : map.theme === 'hotel'
      ? 'hotel_wood_mahogany'
      : 'mansion_wainscoting',
    1,
    2
  );

  for (const door of map.doors) {
    const dFloorY = door.floorY ?? 0;
    const pivot = new THREE.Group();
    pivot.position.set(door.x, dFloorY, door.z);
    pivot.rotation.y = door.rotY;

    // Offset hinge to -DOOR_HALF_W along local X
    const hingeGroup = new THREE.Group();
    hingeGroup.position.set(-DOOR_HALF_W, 0, 0);
    pivot.add(hingeGroup);

    const doorModel = await assets.loadModel('architecture', door.model);
    hingeGroup.add(doorModel);

    // Door frame jambs & lintel
    const frameGroup = new THREE.Group();
    frameGroup.position.set(door.x, dFloorY, door.z);
    frameGroup.rotation.y = door.rotY;
    const jambGeo = new THREE.BoxGeometry(0.08, DOOR_HEIGHT + 0.06, WALL_THICKNESS + 0.06);
    const leftJamb = new THREE.Mesh(jambGeo, frameMat);
    leftJamb.position.set(-DOOR_HALF_W - 0.03, (DOOR_HEIGHT + 0.06) / 2, 0);
    leftJamb.castShadow = true;
    leftJamb.receiveShadow = true;
    const rightJamb = new THREE.Mesh(jambGeo, frameMat);
    rightJamb.position.set(DOOR_HALF_W + 0.03, (DOOR_HEIGHT + 0.06) / 2, 0);
    rightJamb.castShadow = true;
    rightJamb.receiveShadow = true;
    const lintelTrim = new THREE.Mesh(
      new THREE.BoxGeometry(DOOR_HALF_W * 2 + 0.16, 0.08, WALL_THICKNESS + 0.06),
      frameMat
    );
    lintelTrim.position.set(0, DOOR_HEIGHT + 0.04, 0);
    frameGroup.add(leftJamb, rightJamb, lintelTrim);
    scene.add(frameGroup);
    scene.add(pivot);

    const isHoriz = Math.abs(Math.sin(door.rotY)) < 0.5;
    const doorCollider: AABB2D = {
      id: `door_${door.id}`,
      minX: door.x - (isHoriz ? DOOR_HALF_W : 0.14),
      maxX: door.x + (isHoriz ? DOOR_HALF_W : 0.14),
      minZ: door.z - (isHoriz ? 0.14 : DOOR_HALF_W),
      maxZ: door.z + (isHoriz ? 0.14 : DOOR_HALF_W),
      minY: dFloorY,
      maxY: dFloorY + DOOR_HEIGHT,
      active: true,
    };
    colliders.push(doorCollider);

    const animDoor: AnimatedDoor = {
      def: door,
      pivot: hingeGroup,
      collider: doorCollider,
      isOpen: false,
      targetAngle: 0,
      currentAngle: 0,
      locked: Boolean(door.locked),
    };
    animatedDoors.push(animDoor);

    const targetObj: InteractableTarget = {
      id: `door_${door.id}`,
      kind: 'door',
      label: animDoor.locked
        ? `[E] ${door.label} (Locked${door.requiredItem ? ` — Needs ${door.requiredItem}` : ''})`
        : `[E] Open ${door.label}`,
      object: hingeGroup,
      worldPos: new THREE.Vector3(door.x, dFloorY + 1.15, door.z),
      onInteract: () => {
        if (animDoor.locked) {
          if (door.requiredItem && callbacks.hasItem(door.requiredItem)) {
            animDoor.locked = false;
            callbacks.onStatusToast(`Unlocked ${door.label} using ${door.requiredItem}`);
          } else {
            audio.playLockedRattle();
            callbacks.onStatusToast(
              door.requiredItem
                ? `${door.label} is locked. Requires: ${door.requiredItem}`
                : `${door.label} is locked.`
            );
            return;
          }
        }
        if (door.isExit && !animDoor.isOpen) {
          animDoor.isOpen = true;
          animDoor.targetAngle = Math.PI * 0.48;
          animDoor.collider.active = false;
          audio.playDoorOpen(map.theme === 'bunker');
          callbacks.onEscapeVictory();
          return;
        }
        animDoor.isOpen = !animDoor.isOpen;
        animDoor.targetAngle = animDoor.isOpen ? Math.PI * 0.48 : 0;
        animDoor.collider.active = !animDoor.isOpen;
        audio.playDoorOpen(map.theme === 'bunker');
        targetObj.label = `[E] ${animDoor.isOpen ? 'Close' : 'Open'} ${door.label}`;
      },
    };
    interactables.push(targetObj);
  }

  // 3. Build Props (GLB models with PBR + optional colliders + inspectables)
  await Promise.all(
    map.props.map(async (p, idx) => {
      const category = resolveModelCategory(p.model);
      const group = await assets.loadModel(category, p.model);
      group.position.set(p.x, p.y, p.z);
      group.rotation.set(p.rotX ?? 0, p.rotY ?? 0, p.rotZ ?? 0);
      if (p.scale && p.scale !== 1) {
        group.scale.setScalar(p.scale);
      }
      if (p.model === 'curtain_drape') {
        animatedCurtains.push(group);
      }
      scene.add(group);

      if (p.collide) {
        const hw = (p.colliderSize?.[0] ?? 0.55) * (p.scale ?? 1);
        const hd = (p.colliderSize?.[1] ?? 0.55) * (p.scale ?? 1);
        colliders.push({
          id: `prop_${idx}_${p.model}`,
          minX: p.x - hw,
          maxX: p.x + hw,
          minZ: p.z - hd,
          maxZ: p.z + hd,
          minY: p.y,
          maxY: p.y + 2.4,
          active: true,
        });
      }

      if (
        p.model === 'cabinet_antique' ||
        p.model === 'medical_cabinet' ||
        p.model === 'desk_with_drawers'
      ) {
        const rot = p.rotY ?? 0;
        hidingSpots.push({
          id: `hide_${idx}_${p.model}`,
          label: p.model.replace(/_/g, ' '),
          x: p.x,
          y: p.y,
          z: p.z,
          exitX: p.x + Math.sin(rot) * 1.15,
          exitZ: p.z + Math.cos(rot) * 1.15,
        });
      }

      if (p.inspectText) {
        interactables.push({
          id: `inspect_${idx}`,
          kind: 'inspect',
          label:
            p.model === 'desk_with_drawers' || p.model === 'cabinet_antique'
              ? `[E] Search ${p.model.replace(/_/g, ' ')}`
              : `[E] Inspect ${p.model.replace(/_/g, ' ')}`,
          object: group,
          onInteract: () => {
            if (p.model === 'desk_with_drawers' || p.model === 'cabinet_antique') {
              audio.playDrawerOpen();
              callbacks.onNoiseEvent?.(p.x, p.z, 5.5);
              gsap.to(group.position, {
                y: p.y + 0.04,
                duration: 0.14,
                yoyo: true,
                repeat: 1,
                ease: 'power2.out',
              });
            }
            callbacks.onInspect(p.model.replace(/_/g, ' ').toUpperCase(), p.inspectText!);
          },
        });
      }
    })
  );

  // 4. Build Objective Escape Items
  await Promise.all(
    map.items.map(async (item) => {
      const group = await assets.loadModel('interactive', item.model);
      group.position.set(item.x, item.y, item.z);
      group.scale.setScalar(1.35);
      scene.add(group);

      const isBattery = item.id.startsWith('battery');
      const glint = new THREE.PointLight(isBattery ? '#38bdf8' : '#ffd27d', 0.4, 2.2, 2);
      glint.position.set(item.x, item.y + 0.25, item.z);
      scene.add(glint);

      interactables.push({
        id: `item_${item.id}`,
        kind: 'item',
        label: `[E] Take ${item.name}`,
        object: group,
        onInteract: () => {
          group.visible = false;
          glint.intensity = 0;
          if (isBattery) {
            audio.playBatteryPickup();
            callbacks.onPickupBattery?.(45);
          } else {
            audio.playPickup();
            callbacks.onPickupItem(item.id, item.name, item.description);
          }
        },
      });
    })
  );

  // 5. Build Lights (haunted atmosphere with slightly boosted room visibility)
  let shadowPointCount = 0;
  for (const l of map.lights) {
    const physIntensity = l.intensity * 3.15;
    let light: THREE.Light;
    if (l.type === 'spot') {
      const sl = new THREE.SpotLight(
        l.color,
        physIntensity,
        Math.max(l.distance * 1.25, 16),
        l.angle ?? Math.PI / 4,
        0.55,
        l.decay ?? 1.28
      );
      sl.position.set(l.x, l.y, l.z);
      if (l.target) {
        sl.target.position.set(l.target[0], l.target[1], l.target[2]);
      } else {
        sl.target.position.set(l.x, 0, l.z);
      }
      scene.add(sl.target);
      light = sl;
    } else {
      const pl = new THREE.PointLight(
        l.color,
        physIntensity,
        Math.max(l.distance * 1.25, 16),
        l.decay ?? 1.28
      );
      pl.position.set(l.x, l.y, l.z);
      light = pl;
    }
    if (l.castShadow && light.shadow && shadowPointCount < 2) {
      shadowPointCount++;
      light.castShadow = true;
      light.shadow.mapSize.set(512, 512);
      light.shadow.bias = -0.001;
    }
    scene.add(light);
    const circuit = classifyLightCircuit(l.x, l.y, l.z);
    powerLights.push({
      light,
      baseIntensity: physIntensity,
      circuit,
      flicker: l.flicker ?? 'none',
      phase: Math.random() * 100,
    });
    if (l.flicker && l.flicker !== 'none') {
      animatedLights.push({
        light,
        baseIntensity: physIntensity,
        flicker: l.flicker,
        phase: Math.random() * 100,
      });
    }
  }

  // 5b. Subtle ceiling fill lights for any rooms without a dedicated map light (skip dim vaulted attic & cursed room)
  for (const room of map.rooms) {
    if (room.id === 'cursed_ritual_room' || room.skipCeiling) continue;
    const fy = room.floorY ?? 0;
    const hasNearby = map.lights.some((l) => {
      const dx = l.x - room.x;
      const dz = l.z - room.z;
      const dy = Math.abs(l.y - (fy + room.height * 0.7));
      return dy < 2.6 && Math.hypot(dx, dz) < Math.max(room.width, room.depth) * 0.65;
    });
    if (!hasNearby) {
      const fillColor =
        room.wallTex === 'hospital_wall_paint'
          ? '#c7e3e0'
          : fy < 0
          ? '#cbd5dc'
          : '#e8cba0';
      const fill = new THREE.PointLight(fillColor, 2.2, Math.max(room.width, room.depth) * 1.55, 1.3);
      fill.position.set(room.x, fy + room.height - 0.55, room.z);
      scene.add(fill);
      powerLights.push({
        light: fill,
        baseIntensity: 2.2,
        circuit: room.id === 'hospital_corridor' || room.id === 'hidden_lab' ? 'hospital' : fy < 0 ? 'basement' : 'house',
        flicker: 'none',
        phase: 0,
      });
    }
  }

  // 5c. Build modular 7-room haunted basement complex & whole-house generator/breaker system
  const basementRuntime = buildHauntedBasementWing(
    scene,
    map,
    colliders,
    interactables,
    powerLights,
    audio,
    {
      onStatusToast: callbacks.onStatusToast,
      onInspect: callbacks.onInspect,
      onPickupItem: callbacks.onPickupItem,
      onPickupBattery: callbacks.onPickupBattery,
      onNoiseEvent: callbacks.onNoiseEvent,
      onPowerChange: callbacks.onPowerChange,
      hasItem: callbacks.hasItem,
    },
    renderer.capabilities.getMaxAnisotropy()
  );

  // 5d. Build bespoke modular 6-room haunted 2nd floor, interconnected puzzles, secret room & attic stairs
  const secondFloorRuntime = buildHauntedSecondFloor(
    scene,
    map,
    colliders,
    interactables,
    powerLights,
    {
      onInspect: callbacks.onInspect,
      onPickupItem: callbacks.onPickupItem,
      onPickupBattery: callbacks.onPickupBattery,
      onStatusToast: callbacks.onStatusToast,
      onNoiseEvent: callbacks.onNoiseEvent,
      hasItem: callbacks.hasItem,
    },
    audio,
    renderer.capabilities.getMaxAnisotropy()
  );

  // 5e. Build AAA haunted 3rd floor attic with sloping wooden roof, chests, secret wardrobe & escape hatch
  const atticRuntime = buildHauntedAttic(
    scene,
    map,
    colliders,
    interactables,
    powerLights,
    audio,
    renderer.capabilities.getMaxAnisotropy(),
    {
      onPickupItem: callbacks.onPickupItem,
      onPickupBattery: callbacks.onPickupBattery,
      onInspect: callbacks.onInspect,
      onStatusToast: callbacks.onStatusToast,
      onNoiseEvent: callbacks.onNoiseEvent,
      onTeleportToFloor: callbacks.onTeleportToFloor,
      hasItem: callbacks.hasItem,
    }
  );

  // 6. Environmental Storytelling Details
  for (const st of map.storytelling) {
    buildStorytelling(st, scene, dustSystems, sparkSystems);
  }

  // 6b. Interactive Breaker / Light Switch near spawn room
  const allRoomLights: THREE.Light[] = [];
  scene.traverse((obj) => {
    if (obj instanceof THREE.PointLight || obj instanceof THREE.SpotLight) {
      allRoomLights.push(obj);
    }
  });
  const switchGroup = new THREE.Group();
  const swRoom = map.rooms[0];
  if (swRoom) {
    switchGroup.position.set(swRoom.x + swRoom.width / 2 - 0.14, (swRoom.floorY ?? 0) + 1.32, swRoom.z + 1.5);
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.16, 0.10),
      new THREE.MeshStandardMaterial({ color: '#b5924a', metalness: 0.8, roughness: 0.3 })
    );
    const toggle = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.04, 0.03),
      new THREE.MeshStandardMaterial({ color: '#222', roughness: 0.5 })
    );
    toggle.position.x = -0.02;
    switchGroup.add(plate, toggle);
    scene.add(switchGroup);
    let lightsOn = true;
    interactables.push({
      id: 'light_switch_main',
      kind: 'inspect',
      label: '[E] Toggle Circuit Lights',
      object: switchGroup,
      onInteract: () => {
        lightsOn = !lightsOn;
        gsap.to(toggle.rotation, { z: lightsOn ? 0.35 : -0.35, duration: 0.15 });
        for (const l of allRoomLights) {
          l.visible = lightsOn;
        }
        audio.playFlashlightClick();
        callbacks.onStatusToast(lightsOn ? 'Interior Lights: ON' : 'Interior Lights: OFF');
      },
    });
  }

  // 6c. Debug Collider Wireframe Group
  const colliderDebugGroup = new THREE.Group();
  colliderDebugGroup.visible = false;
  const dbgMat = new THREE.MeshBasicMaterial({ color: '#00ff88', wireframe: true });
  for (const c of colliders) {
    const cw = Math.max(0.05, c.maxX - c.minX);
    const cd = Math.max(0.05, c.maxZ - c.minZ);
    const ch = (c.maxY ?? 3.0) - (c.minY ?? 0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), dbgMat);
    m.position.set((c.minX + c.maxX) / 2, (c.minY ?? 0) + ch / 2, (c.minZ + c.maxZ) / 2);
    colliderDebugGroup.add(m);
  }
  scene.add(colliderDebugGroup);

  return {
    scene,
    colliders,
    walkables,
    interactables,
    hidingSpots,
    animatedLights,
    animatedDoors,
    animatedCurtains,
    rainSystem,
    dustSystems,
    sparkSystems,
    basementRuntime,
    secondFloorRuntime,
    atticRuntime,
    setWireframe: (enabled: boolean) => {
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.parent !== colliderDebugGroup) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m && 'wireframe' in m) (m as THREE.MeshStandardMaterial).wireframe = enabled;
          }
        }
      });
    },
    setShowColliders: (enabled: boolean) => {
      colliderDebugGroup.visible = enabled;
    },
    dispose: () => {
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
        }
      });
    },
  };
}

async function buildRoom(
  room: RoomDef,
  doors: DoorDef[],
  scene: THREE.Scene,
  assets: AssetManager,
  colliders: AABB2D[],
  walkables: WalkableSurfaceDef[]
): Promise<void> {
  const { x, z, width, depth, height } = room;
  const floorY = room.floorY ?? 0;
  const hw = width / 2;
  const hd = depth / 2;

  if (Math.abs(floorY) > 0.1) {
    walkables.push({
      minX: x - hw,
      maxX: x + hw,
      minZ: z - hd,
      maxZ: z + hd,
      yStart: floorY,
      yEnd: floorY,
      axis: 'flat',
    });
  }

  const floorMat = await assets.createPBRMaterial(
    room.floorTex,
    Math.max(1, width / 2.2),
    Math.max(1, depth / 2.2)
  );
  const ceilMat = await assets.createPBRMaterial(
    room.ceilingTex,
    Math.max(1, width / 2.5),
    Math.max(1, depth / 2.5)
  );

  // Floor (splits into 4 seamless slabs when a stairwell floorHole is defined)
  if (room.floorHole) {
    const h = room.floorHole;
    const xMin = x - hw;
    const xMax = x + hw;
    const zMin = z - hd;
    const zMax = z + hd;
    const slabs: Array<[number, number, number, number]> = [
      [xMin, h.minX, zMin, zMax], // West of stairwell
      [h.maxX, xMax, zMin, zMax], // East of stairwell
      [h.minX, h.maxX, zMin, h.minZ], // North of stairwell
      [h.minX, h.maxX, h.maxZ, zMax], // South of stairwell
    ];
    for (const [sx0, sx1, sz0, sz1] of slabs) {
      const sw = sx1 - sx0;
      const sd = sz1 - sz0;
      if (sw <= 0.02 || sd <= 0.02) continue;
      const sGeo = new THREE.PlaneGeometry(sw, sd);
      sGeo.setAttribute('uv2', sGeo.attributes.uv);
      const sMesh = new THREE.Mesh(sGeo, floorMat);
      sMesh.rotation.x = -Math.PI / 2;
      sMesh.position.set((sx0 + sx1) / 2, floorY, (sz0 + sz1) / 2);
      sMesh.receiveShadow = true;
      scene.add(sMesh);
    }
  } else {
    const floorGeo = new THREE.PlaneGeometry(width, depth);
    floorGeo.setAttribute('uv2', floorGeo.attributes.uv);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(x, floorY, z);
    floor.receiveShadow = true;
    scene.add(floor);
  }

  // Ceiling (skipped for sloping-roof attic rooms, or split around a stairwell ceilHole)
  if (!room.skipCeiling) {
    if (room.ceilHole) {
      const h = room.ceilHole;
      const xMin = x - hw;
      const xMax = x + hw;
      const zMin = z - hd;
      const zMax = z + hd;
      const slabs: Array<[number, number, number, number]> = [
        [xMin, h.minX, zMin, zMax],
        [h.maxX, xMax, zMin, zMax],
        [h.minX, h.maxX, zMin, h.minZ],
        [h.minX, h.maxX, h.maxZ, zMax],
      ];
      for (const [sx0, sx1, sz0, sz1] of slabs) {
        const sw = sx1 - sx0;
        const sd = sz1 - sz0;
        if (sw <= 0.02 || sd <= 0.02) continue;
        const cGeo = new THREE.PlaneGeometry(sw, sd);
        cGeo.setAttribute('uv2', cGeo.attributes.uv);
        const cMesh = new THREE.Mesh(cGeo, ceilMat);
        cMesh.rotation.x = Math.PI / 2;
        cMesh.position.set((sx0 + sx1) / 2, floorY + height, (sz0 + sz1) / 2);
        cMesh.receiveShadow = true;
        scene.add(cMesh);
      }
    } else {
      const ceilGeo = new THREE.PlaneGeometry(width, depth);
      ceilGeo.setAttribute('uv2', ceilGeo.attributes.uv);
      const ceil = new THREE.Mesh(ceilGeo, ceilMat);
      ceil.rotation.x = Math.PI / 2;
      ceil.position.set(x, floorY + height, z);
      ceil.receiveShadow = true;
      scene.add(ceil);
    }
  }

  // 4 Perimeter Walls with automatic doorway cutouts
  const wallDefs: Array<{
    side: 'north' | 'south' | 'east' | 'west';
    axis: 'x' | 'z';
    fixedCoord: number;
    minSpan: number;
    maxSpan: number;
  }> = [
    { side: 'north', axis: 'x', fixedCoord: z - hd, minSpan: x - hw, maxSpan: x + hw },
    { side: 'south', axis: 'x', fixedCoord: z + hd, minSpan: x - hw, maxSpan: x + hw },
    { side: 'west', axis: 'z', fixedCoord: x - hw, minSpan: z - hd, maxSpan: z + hd },
    { side: 'east', axis: 'z', fixedCoord: x + hw, minSpan: z - hd, maxSpan: z + hd },
  ];

  for (const w of wallDefs) {
    // Find doors on this wall whose vertical span overlaps this room's wall height
    const matchingDoors = doors.filter((d) => {
      const dfy = d.floorY ?? 0;
      if (dfy + DOOR_HEIGHT <= floorY + 0.1 || dfy >= floorY + height - 0.1) return false;
      const doorHoriz = Math.abs(Math.sin(d.rotY)) < 0.5;
      if (w.axis === 'x' && doorHoriz) {
        return Math.abs(d.z - w.fixedCoord) < 0.35 && d.x > w.minSpan && d.x < w.maxSpan;
      }
      if (w.axis === 'z' && !doorHoriz) {
        return Math.abs(d.x - w.fixedCoord) < 0.35 && d.z > w.minSpan && d.z < w.maxSpan;
      }
      return false;
    });

    const cutouts = matchingDoors
      .map((d) => {
        const center = w.axis === 'x' ? d.x : d.z;
        const dfy = d.floorY ?? 0;
        return { start: center - DOOR_HALF_W, end: center + DOOR_HALF_W, dfy };
      })
      .sort((a, b) => a.start - b.start);

    // Build wall segments between cutouts
    let cursor = w.minSpan;
    const segments: Array<{ start: number; end: number }> = [];
    for (const cut of cutouts) {
      if (cut.start > cursor + 0.05) {
        segments.push({ start: cursor, end: cut.start });
      }
      // Lower wall below elevated door (if door is on an upper floor)
      if (cut.dfy > floorY + 0.05) {
        await placeWallBlock(
          w.axis,
          w.fixedCoord,
          cut.start,
          cut.end,
          floorY,
          cut.dfy,
          room.wallTex,
          scene,
          assets
        );
      }
      // Lintel above doorway
      if (cut.dfy + DOOR_HEIGHT < floorY + height - 0.05) {
        await placeWallBlock(
          w.axis,
          w.fixedCoord,
          cut.start,
          cut.end,
          cut.dfy + DOOR_HEIGHT,
          floorY + height,
          room.wallTex,
          scene,
          assets
        );
      }
      cursor = Math.max(cursor, cut.end);
    }
    if (cursor < w.maxSpan - 0.05) {
      segments.push({ start: cursor, end: w.maxSpan });
    }

    for (const seg of segments) {
      await placeWallBlock(
        w.axis,
        w.fixedCoord,
        seg.start,
        seg.end,
        floorY,
        floorY + height,
        room.wallTex,
        scene,
        assets
      );

      // Wainscoting lower band (also auto-applies teal ceramic lower tile in hospital rooms like Ref #1)
      const effectiveWainscot =
        room.wainscotTex ?? (room.wallTex === 'hospital_wall_paint' ? 'hospital_tile_wainscot' : undefined);
      const wainscotHeight = room.wallTex === 'hospital_wall_paint' ? 1.25 : 1.05;
      if (effectiveWainscot) {
        await placeWallBlock(
          w.axis,
          w.fixedCoord,
          seg.start,
          seg.end,
          floorY,
          floorY + wainscotHeight,
          effectiveWainscot,
          scene,
          assets,
          WALL_THICKNESS + 0.03
        );
        // Chair rail / cap molding lip for crisp 3D relief
        await placeWallBlock(
          w.axis,
          w.fixedCoord,
          seg.start,
          seg.end,
          floorY + wainscotHeight - 0.02,
          floorY + wainscotHeight + 0.055,
          effectiveWainscot,
          scene,
          assets,
          WALL_THICKNESS + 0.07
        );
      }

      // Architectural baseboard & crown molding trim
      const trimTex = room.wainscotTex ?? room.wallTex;
      await placeWallBlock(
        w.axis,
        w.fixedCoord,
        seg.start,
        seg.end,
        floorY,
        floorY + 0.13,
        trimTex,
        scene,
        assets,
        WALL_THICKNESS + 0.055
      );
      await placeWallBlock(
        w.axis,
        w.fixedCoord,
        seg.start,
        seg.end,
        floorY + height - 0.11,
        floorY + height,
        trimTex,
        scene,
        assets,
        WALL_THICKNESS + 0.055
      );

      // Add solid collider
      if (w.axis === 'x') {
        colliders.push({
          id: `wall_${room.id}_${w.side}_${seg.start.toFixed(1)}`,
          minX: seg.start,
          maxX: seg.end,
          minZ: w.fixedCoord - WALL_THICKNESS / 2,
          maxZ: w.fixedCoord + WALL_THICKNESS / 2,
          minY: floorY,
          maxY: floorY + height,
          active: true,
        });
      } else {
        colliders.push({
          id: `wall_${room.id}_${w.side}_${seg.start.toFixed(1)}`,
          minX: w.fixedCoord - WALL_THICKNESS / 2,
          maxX: w.fixedCoord + WALL_THICKNESS / 2,
          minZ: seg.start,
          maxZ: seg.end,
          minY: floorY,
          maxY: floorY + height,
          active: true,
        });
      }
    }

    // Moonlit / atmospheric windows
    const wins = room.windows?.filter((win) => win.wall === w.side) ?? [];
    for (const win of wins) {
      const centerAlong = (w.minSpan + w.maxSpan) / 2 + win.offset;
      const winGroup = new THREE.Group();
      if (w.axis === 'x') {
        winGroup.position.set(centerAlong, floorY + win.sillHeight + win.height / 2, w.fixedCoord);
      } else {
        winGroup.position.set(w.fixedCoord, floorY + win.sillHeight + win.height / 2, centerAlong);
        winGroup.rotation.y = Math.PI / 2;
      }
      const glassTex = brokenGlassTexture();
      const glassMat = new THREE.MeshStandardMaterial({
        map: glassTex,
        emissiveMap: glassTex,
        color: win.moonlit ? '#88a8d8' : '#2a343b',
        emissive: win.moonlit ? '#3a5d94' : '#0b1014',
        emissiveIntensity: win.moonlit ? 1.15 : 0.25,
        roughness: 0.12,
        metalness: 0.2,
      });
      const pane = new THREE.Mesh(
        new THREE.BoxGeometry(win.width, win.height, WALL_THICKNESS + 0.02),
        glassMat
      );
      winGroup.add(pane);

      // 3D Window Frame, Sill & Mullions
      const wFrameMat = new THREE.MeshStandardMaterial({ color: '#1b1613', roughness: 0.45, metalness: 0.1 });
      const fw = win.width + 0.12;
      const fh = win.height + 0.12;
      const sill = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.08, 0.07, WALL_THICKNESS + 0.14), wFrameMat);
      sill.position.set(0, -win.height / 2 - 0.03, 0);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.07, WALL_THICKNESS + 0.08), wFrameMat);
      topBar.position.set(0, win.height / 2 + 0.03, 0);
      const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.05, win.height, WALL_THICKNESS + 0.06), wFrameMat);
      const mullionH = new THREE.Mesh(new THREE.BoxGeometry(win.width, 0.05, WALL_THICKNESS + 0.06), wFrameMat);
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.07, fh, WALL_THICKNESS + 0.08), wFrameMat);
      postL.position.set(-win.width / 2 - 0.03, 0, 0);
      const postR = new THREE.Mesh(new THREE.BoxGeometry(0.07, fh, WALL_THICKNESS + 0.08), wFrameMat);
      postR.position.set(win.width / 2 + 0.03, 0, 0);
      winGroup.add(sill, topBar, mullionV, mullionH, postL, postR);

      // Subtle volumetric moonbeam shaft inside room
      if (win.moonlit) {
        const beamGeo = new THREE.ConeGeometry(win.width * 0.9, 4.5, 12, 1, true);
        const beamMat = new THREE.MeshBasicMaterial({
          color: '#7da5e8',
          transparent: true,
          opacity: 0.055,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
        });
        const beam = new THREE.Mesh(beamGeo, beamMat);
        const inward = w.side === 'north' || w.side === 'west' ? 1 : -1;
        beam.position.set(0, -0.8, inward * 1.9);
        beam.rotation.x = inward * -0.95;
        winGroup.add(beam);
      }
      scene.add(winGroup);
    }
  }
}

async function placeWallBlock(
  axis: 'x' | 'z',
  fixedCoord: number,
  start: number,
  end: number,
  yMin: number,
  yMax: number,
  texName: string,
  scene: THREE.Scene,
  assets: AssetManager,
  thickness = WALL_THICKNESS
): Promise<void> {
  const span = end - start;
  const h = yMax - yMin;
  if (span <= 0.02 || h <= 0.02) return;

  const mat = await assets.createPBRMaterial(texName, Math.max(0.5, span / 2.2), Math.max(0.5, h / 2.2));
  const geo =
    axis === 'x'
      ? new THREE.BoxGeometry(span, h, thickness)
      : new THREE.BoxGeometry(thickness, h, span);
  geo.setAttribute('uv2', geo.attributes.uv);

  const mesh = new THREE.Mesh(geo, mat);
  const mid = (start + end) / 2;
  mesh.position.set(
    axis === 'x' ? mid : fixedCoord,
    yMin + h / 2,
    axis === 'x' ? fixedCoord : mid
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
}

function buildStorytelling(
  st: StorytellingDef,
  scene: THREE.Scene,
  dustSystems: THREE.Points[],
  sparkSystems: Array<{ points: THREE.Points; timer: number }>
): void {
  const scale = st.scale ?? 1;
  if (st.type === 'papers') {
    const mat = new THREE.MeshStandardMaterial({ color: '#d8cfb8', roughness: 0.9, side: THREE.DoubleSide });
    for (let i = 0; i < 7; i++) {
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.22 * scale, 0.30 * scale), mat);
      sheet.rotation.x = -Math.PI / 2;
      sheet.rotation.z = (i * 1.37) % Math.PI;
      sheet.position.set(
        st.x + Math.sin(i * 2.1) * 0.45 * scale,
        st.y + 0.006 + i * 0.001,
        st.z + Math.cos(i * 1.7) * 0.45 * scale
      );
      sheet.receiveShadow = true;
      scene.add(sheet);
    }
  } else if (st.type === 'broken_glass') {
    const mat = new THREE.MeshStandardMaterial({
      color: '#a8c8d8',
      roughness: 0.08,
      metalness: 0.3,
      transparent: true,
      opacity: 0.65,
    });
    for (let i = 0; i < 12; i++) {
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.04 * scale, 0.01, 3), mat);
      shard.position.set(
        st.x + Math.sin(i * 3.1) * 0.38 * scale,
        st.y + 0.005,
        st.z + Math.cos(i * 2.4) * 0.38 * scale
      );
      shard.rotation.y = i * 0.9;
      scene.add(shard);
    }
  } else if (st.type === 'water_puddle') {
    const mat = new THREE.MeshStandardMaterial({
      color: '#101820',
      roughness: 0.04,
      metalness: 0.75,
      envMapIntensity: 1.8,
      transparent: true,
      opacity: 0.84,
    });
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.65 * scale, 20), mat);
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set(st.x, st.y + 0.004, st.z);
    puddle.receiveShadow = true;
    scene.add(puddle);
  } else if (st.type === 'dust_motes') {
    const count = 90;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = st.x + (Math.random() - 0.5) * 4.0 * scale;
      pos[i * 3 + 1] = st.y + Math.random() * 2.6;
      pos[i * 3 + 2] = st.z + (Math.random() - 0.5) * 4.0 * scale;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: '#ffe8c2',
      size: 0.025,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    scene.add(pts);
    dustSystems.push(pts);
  } else if (st.type === 'wiring_sparks') {
    const count = 18;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = st.x + (Math.random() - 0.5) * 0.25;
      pos[i * 3 + 1] = st.y + (Math.random() - 0.5) * 0.25;
      pos[i * 3 + 2] = st.z + (Math.random() - 0.5) * 0.25;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: '#ffaa44',
      size: 0.04,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
    });
    const pts = new THREE.Points(geo, mat);
    scene.add(pts);
    sparkSystems.push({ points: pts, timer: 0 });
  }
}

function classifyLightCircuit(x: number, y: number, z: number): PowerCircuitId {
  if (y < -0.1) {
    if (x >= 5 && z <= -1) return 'hospital'; // Hidden lab shares hospital/lab circuit
    return 'basement';
  }
  if (x >= 6 && z >= -3 && z <= 11) return 'hospital';
  return 'house';
}

function resolveModelCategory(modelName: string): string {
  if (
    modelName.startsWith('door_') ||
    modelName.startsWith('staircase') ||
    modelName.startsWith('pillar') ||
    modelName.startsWith('roof_')
  ) {
    return 'architecture';
  }
  if (
    modelName.startsWith('tree_') ||
    modelName.startsWith('iron_fence') ||
    modelName.startsWith('street_lamp') ||
    modelName === 'rock_boulder'
  ) {
    return 'exterior';
  }
  if (
    [
      'armchair_victorian',
      'sofa_chesterfield',
      'chandelier_crystal',
      'fireplace_marble',
      'bookshelf_filled',
      'cabinet_antique',
      'painting_framed',
      'table_dining_ornate',
      'chair_wooden',
      'curtain_drape',
      'wine_rack_cellar',
      'display_case_museum',
      'school_desk_chair',
      'four_poster_bed',
      'grandfather_clock',
      'desk_with_drawers',
      'mirror_ornate',
      'vase_decorative',
      'cobweb_corner',
      'books_scattered',
    ].includes(modelName)
  ) {
    return 'mansion';
  }
  if (
    [
      'hospital_bed',
      'medical_monitor',
      'wheelchair',
      'medical_cabinet',
      'exam_table',
      'storage_cart',
      'ceiling_light_fluorescent',
    ].includes(modelName)
  ) {
    return 'hospital';
  }
  if (
    [
      'control_console',
      'electrical_panel',
      'pipe_assembly',
      'vent_duct',
      'barrel_hazard',
      'bunker_light_cage',
      'prison_cell_bars',
      'crate_wooden_debris',
    ].includes(modelName)
  ) {
    return 'bunker';
  }
  if (
    ['reception_counter', 'hotel_bed_queen', 'luggage_cart', 'suitcase_vintage', 'elevator_doors', 'wall_sconce'].includes(
      modelName
    )
  ) {
    return 'hotel';
  }
  return 'interactive';
}
