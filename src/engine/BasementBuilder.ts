import * as THREE from 'three';
import gsap from 'gsap';
import type { EscapeMapDef } from '../types/map';
import type { AABB2D, InteractableTarget } from './FirstPersonController';
import type { SpatialAudio } from './SpatialAudio';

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

export interface BasementBuildCallbacks {
  onStatusToast: (msg: string) => void;
  onInspect: (title: string, text: string) => void;
  onNoiseEvent?: (x: number, z: number, radius: number, floorY?: number) => void;
  onPowerChange?: (snap: HousePowerSnapshot) => void;
}

export interface BasementRuntime {
  getPowerSnapshot: () => HousePowerSnapshot;
  triggerCurseSurge: () => void;
  update: (t: number, dt: number) => void;
}

function makeCanvasTexture(
  size: number,
  draw: (g: CanvasRenderingContext2D, s: number) => void,
  transparent = false
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;
  if (!transparent) {
    g.fillStyle = '#000000';
    g.fillRect(0, 0, size, size);
  }
  draw(g, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPentagramTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(
    512,
    (g, s) => {
      const cx = s / 2;
      const cy = s / 2;
      const rOuter = s * 0.44;
      const rInner = s * 0.37;

      // Subtle dark scorch halo
      const halo = g.createRadialGradient(cx, cy, rInner * 0.4, cx, cy, rOuter * 1.1);
      halo.addColorStop(0, 'rgba(135, 16, 18, 0.28)');
      halo.addColorStop(0.75, 'rgba(90, 10, 12, 0.14)');
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = halo;
      g.fillRect(0, 0, s, s);

      // Outer & inner ritual rings
      g.strokeStyle = 'rgba(205, 42, 42, 0.92)';
      g.lineWidth = 7;
      g.beginPath();
      g.arc(cx, cy, rOuter, 0, Math.PI * 2);
      g.stroke();

      g.strokeStyle = 'rgba(176, 30, 34, 0.85)';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(cx, cy, rInner, 0, Math.PI * 2);
      g.stroke();

      // Arcane rune ticks between rings
      g.strokeStyle = 'rgba(220, 74, 62, 0.78)';
      g.lineWidth = 3;
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const r1 = rInner + 8;
        const r2 = rOuter - 8;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        g.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
        g.stroke();
        if (i % 2 === 0) {
          const ma = a + Math.PI / 24;
          const mr = (rInner + rOuter) / 2;
          g.beginPath();
          g.arc(cx + Math.cos(ma) * mr, cy + Math.sin(ma) * mr, 5, 0, Math.PI * 2);
          g.stroke();
        }
      }

      // 5-point ritual pentagram
      const pts: Array<[number, number]> = [];
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        pts.push([cx + Math.cos(a) * (rInner - 4), cy + Math.sin(a) * (rInner - 4)]);
      }
      g.strokeStyle = 'rgba(225, 48, 44, 0.96)';
      g.lineWidth = 8;
      g.lineJoin = 'round';
      g.beginPath();
      const order = [0, 2, 4, 1, 3, 0];
      g.moveTo(pts[order[0]][0], pts[order[0]][1]);
      for (let i = 1; i < order.length; i++) {
        g.lineTo(pts[order[i]][0], pts[order[i]][1]);
      }
      g.stroke();

      // Inner glyph circle
      g.strokeStyle = 'rgba(235, 86, 68, 0.72)';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(cx, cy, s * 0.135, 0, Math.PI * 2);
      g.stroke();

      // Central cross sigil
      g.beginPath();
      g.moveTo(cx, cy - s * 0.08);
      g.lineTo(cx, cy + s * 0.08);
      g.moveTo(cx - s * 0.05, cy - s * 0.02);
      g.lineTo(cx + s * 0.05, cy - s * 0.02);
      g.stroke();
    },
    true
  );
}

function createCrossBannerTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(256, (g, s) => {
    g.fillStyle = '#5a1618';
    g.fillRect(0, 0, s, s);
    // Subtle woven aging & dark vertical folds
    for (let x = 0; x < s; x += 12) {
      g.fillStyle = x % 24 === 0 ? 'rgba(0,0,0,0.16)' : 'rgba(255,220,200,0.04)';
      g.fillRect(x, 0, 12, s);
    }
    // Gold frayed border
    g.strokeStyle = '#9c7c3e';
    g.lineWidth = 10;
    g.strokeRect(14, 10, s - 28, s - 20);
    // Aged cream cross emblem
    g.fillStyle = '#c4a978';
    g.fillRect(s * 0.43, s * 0.18, s * 0.14, s * 0.58);
    g.fillRect(s * 0.25, s * 0.34, s * 0.50, s * 0.11);
    // Bottom grime fade
    const fade = g.createLinearGradient(0, s * 0.65, 0, s);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(1, 'rgba(8,6,6,0.68)');
    g.fillStyle = fade;
    g.fillRect(0, s * 0.65, s, s * 0.35);
  });
}

function createGaugeTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(256, (g, s) => {
    const cx = s / 2;
    const cy = s / 2;
    g.fillStyle = '#e5e0cf';
    g.beginPath();
    g.arc(cx, cy, s * 0.46, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#262626';
    g.lineWidth = 12;
    g.stroke();
    // Safe / warning / danger arc
    g.lineWidth = 10;
    g.strokeStyle = '#2e7d47';
    g.beginPath();
    g.arc(cx, cy, s * 0.34, Math.PI * 0.85, Math.PI * 1.45);
    g.stroke();
    g.strokeStyle = '#c88a22';
    g.beginPath();
    g.arc(cx, cy, s * 0.34, Math.PI * 1.45, Math.PI * 1.82);
    g.stroke();
    g.strokeStyle = '#a82222';
    g.beginPath();
    g.arc(cx, cy, s * 0.34, Math.PI * 1.82, Math.PI * 2.15);
    g.stroke();
    // Tick marks
    g.strokeStyle = '#181818';
    g.lineWidth = 4;
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.85 + (i / 10) * Math.PI * 1.3;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * s * 0.25, cy + Math.sin(a) * s * 0.25);
      g.lineTo(cx + Math.cos(a) * s * 0.39, cy + Math.sin(a) * s * 0.39);
      g.stroke();
    }
  });
}

function createSignTexture(text: string, sub?: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1f2224';
  g.fillRect(0, 0, 512, 128);
  g.strokeStyle = '#756649';
  g.lineWidth = 8;
  g.strokeRect(8, 8, 496, 112);
  g.fillStyle = '#d7ccb2';
  g.font = 'bold 42px Inter, system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, sub ? 52 : 66);
  if (sub) {
    g.fillStyle = '#9aa8a4';
    g.font = '600 22px Inter, system-ui, sans-serif';
    g.fillText(sub, 256, 94);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCageLantern(
  scene: THREE.Scene,
  x: number,
  y: number,
  z: number,
  bulbColor: string,
  emissiveColor: string,
  intensity: number,
  distance: number,
  hangHeight = 0.45
): THREE.PointLight {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const ironMat = new THREE.MeshStandardMaterial({ color: '#272624', metalness: 0.72, roughness: 0.48 });
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, hangHeight, 6), ironMat);
  rod.position.y = hangHeight / 2 + 0.14;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.1, 8), ironMat);
  cap.position.y = 0.15;
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 10, 8),
    new THREE.MeshStandardMaterial({
      color: bulbColor,
      emissive: emissiveColor,
      emissiveIntensity: 2.0,
      roughness: 0.25,
    })
  );
  const cage = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.22, 8, 1, true),
    new THREE.MeshStandardMaterial({ color: '#2d2b28', wireframe: true })
  );
  group.add(rod, cap, bulb, cage);
  scene.add(group);

  const light = new THREE.PointLight(bulbColor, intensity, distance, 1.35);
  light.position.set(x, y - 0.06, z);
  scene.add(light);
  return light;
}

/**
 * Builds the bespoke 3D haunted basement wing matching the user's references:
 * - Stone stairwell descending from Church Chapel into Basement Entrance
 * - Storage room (pallets, blue tarp, metal shelving with jars, draped crate, ladder, moonlit grate)
 * - Torture/Prison room (wooden table under enamel lamp, swaying chains, red corner lantern, apothecary shelf)
 * - Underground pipe tunnel (vaulted stone arches, rusted pipes, red valve wheel, warm sconces)
 * - Two functional Generator Rooms controlling electricity for the ENTIRE house
 * - Separate Cursed Ritual Room (arched stone crypt, glowing pentagram, candles, crimson banners, altar grimoire, skylight beam)
 */
export function buildHauntedBasementWing(
  scene: THREE.Scene,
  map: EscapeMapDef,
  colliders: AABB2D[],
  interactables: InteractableTarget[],
  powerLights: PowerLightEntry[],
  audio: SpatialAudio,
  callbacks: BasementBuildCallbacks
): BasementRuntime | null {
  const hasBasement = map.rooms.some((r) => r.id === 'generator_room_a' || r.id === 'cursed_ritual_room');
  if (!hasBasement) return null;

  const FY = -3.4;
  const darkIron = new THREE.MeshStandardMaterial({ color: '#2b2926', metalness: 0.72, roughness: 0.5 });
  const rustedIron = new THREE.MeshStandardMaterial({ color: '#5b3d2d', metalness: 0.55, roughness: 0.76 });
  const agedWood = new THREE.MeshStandardMaterial({ color: '#5a4330', roughness: 0.88 });
  const dampStone = new THREE.MeshStandardMaterial({ color: '#57534a', roughness: 0.84 });
  const darkPlinth = new THREE.MeshStandardMaterial({ color: '#393835', roughness: 0.88 });
  const yellowPaint = new THREE.MeshStandardMaterial({ color: '#a8832c', roughness: 0.62, metalness: 0.15 });
  const steelCab = new THREE.MeshStandardMaterial({ color: '#4c5452', roughness: 0.55, metalness: 0.45 });
  const gaugeTex = createGaugeTexture();
  const gaugeMat = new THREE.MeshBasicMaterial({ map: gaugeTex });

  const flywheels: THREE.Object3D[] = [];
  const gaugeNeedles: Array<{ mesh: THREE.Object3D; targetAngle: number }> = [];
  const swayingChains: THREE.Object3D[] = [];
  const candleFlames: THREE.Mesh[] = [];
  const candleLights: THREE.PointLight[] = [];
  const statusBulbs: Record<string, THREE.MeshStandardMaterial> = {};
  const genLightGroups: Array<{ light: THREE.PointLight; base: number; isMain: boolean }> = [];
  let cursedEmbers: THREE.Points | null = null;
  let pentagramMat: THREE.MeshBasicMaterial | null = null;
  let curseSurgeTimer = 0;

  // ------------------------------------------------------------------
  // POWER SYSTEM STATE (controls electricity across the entire house)
  // ------------------------------------------------------------------
  let gen1On = true;
  let gen2On = true;
  const circuits: Record<PowerCircuitId, boolean> = {
    house: true,
    hospital: true,
    basement: true,
  };

  const getPowerSnapshot = (): HousePowerSnapshot => {
    const activeGens = (gen1On ? 1 : 0) + (gen2On ? 1 : 0);
    const activeCircuits = Object.values(circuits).filter(Boolean).length;
    const rawPct = activeGens === 0 ? 0 : activeGens === 1 ? 65 : 100;
    const powerPercent = activeGens === 0 ? 0 : Math.round((rawPct * activeCircuits) / 3);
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
      const m = statusBulbs[key];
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

    gaugeNeedles.forEach((gn, idx) => {
      const active = idx % 2 === 0 ? gen1On : gen2On;
      gn.targetAngle = active ? (gen1On && gen2On ? -0.65 : 0.15) : 1.25;
    });

    for (const gl of genLightGroups) {
      const active = gl.isMain ? gen1On : gen2On;
      gl.light.color.set(active ? '#ffe2a6' : '#d94538');
      gl.light.intensity = active ? gl.base : gl.base * 0.45;
    }

    // Update ambient generator hum volume in SpatialAudio
    const activeGens = (gen1On ? 1 : 0) + (gen2On ? 1 : 0);
    audio.setGeneratorState?.(activeGens > 0, activeGens === 2 ? 1.0 : 0.6);

    callbacks.onPowerChange?.(snap);
  };

  // Register interactive wall signs helper
  const addWallSign = (x: number, y: number, z: number, rotY: number, text: string, sub?: string, width = 1.65) => {
    const signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, width * 0.25),
      new THREE.MeshStandardMaterial({ map: createSignTexture(text, sub), roughness: 0.72 })
    );
    signMesh.position.set(x, y, z);
    signMesh.rotation.y = rotY;
    scene.add(signMesh);
  };

  // ------------------------------------------------------------------
  // 1. DEDICATED BASEMENT STAIRWELL ROOM (behind door_chapel_basement at x=-5, z=13)
  // Wide unobstructed stone staircase descending West (-X): x=-6.6 (y=0) -> x=-12.6 (y=-3.4)
  // Matches walkable { minX: -12.6, maxX: -6.6, minZ: 11.15, maxZ: 14.85, yStart: -3.4, yEnd: 0, axis: 'x', dir: 1 }
  // ------------------------------------------------------------------
  const stairCount = 16;
  const xTop = -6.6;
  const xBot = -12.6;
  const stairRun = xTop - xBot; // 6.0m gentle run
  const stairCenterZ = 13.0;
  const stairWidth = 3.74; // Spans cleanly between north (z=11) & south (z=15) walls — zero floor gaps or blocking curbs!
  const stepDepth = stairRun / stairCount;
  const stepHeight = Math.abs(FY) / stairCount;
  for (let i = 0; i < stairCount; i++) {
    const sy = -stepHeight * (i + 0.5);
    const sx = xTop - stepDepth * (i + 0.5);
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(stepDepth + 0.08, stepHeight + 0.12, stairWidth),
      dampStone
    );
    step.position.set(sx, sy - 0.06, stairCenterZ);
    step.receiveShadow = true;
    step.castShadow = true;
    scene.add(step);
  }
  // Wall-hugging iron/wood handrails (visual only, ZERO colliders so movement is 100% open!)
  const stairLen = Math.hypot(stairRun, Math.abs(FY));
  const stairSlope = Math.atan2(Math.abs(FY), stairRun);
  for (const sz of [11.24, 14.76]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(stairLen + 0.25, 0.075, 0.075), agedWood);
    rail.position.set((xTop + xBot) / 2, FY / 2 + 0.9, sz);
    rail.rotation.z = stairSlope;
    scene.add(rail);
  }

  // Warm lanterns illuminating the top entry landing & bottom stairwell vestibule
  const topStairLantern = buildCageLantern(scene, -5.85, 2.55, 13.0, '#ffd48c', '#ffaa44', 3.4, 12, 0.6);
  powerLights.push({ light: topStairLantern, baseIntensity: 3.4, circuit: 'basement', flicker: 'subtle', phase: 0.4 });
  const botStairLantern = buildCageLantern(scene, -13.3, FY + 2.75, 12.2, '#ffca78', '#ff9d3b', 3.8, 15, 0.5);
  powerLights.push({ light: botStairLantern, baseIntensity: 3.8, circuit: 'basement', flicker: 'subtle', phase: 1.2 });

  // Clear wall signage inside Church Chapel pointing to the Cellar Door, and at bottom landing
  addWallSign(-4.85, 2.72, 13.0, Math.PI / 2, 'BASEMENT', 'OPEN DOOR FOR STAIRS', 1.6);
  addWallSign(-10.5, FY + 2.72, 9.14, 0, 'STORAGE ROOM', 'TUNNELS & CURSED WING', 1.65);
  addWallSign(-4.14, FY + 2.72, 13.0, -Math.PI / 2, 'CRYPT & POWER', 'GENERATORS EAST', 1.55);
  addWallSign(0, FY + 2.75, 12.14, 0, 'TUNNELS & CELLAR', '<- STORAGE  |  GENERATORS ->', 1.75);
  addWallSign(3.86, FY + 2.75, 14.5, -Math.PI / 2, 'GENERATOR B', 'BREAKER PANEL', 1.45);

  // ------------------------------------------------------------------
  // 2. UNDERGROUND PIPE TUNNEL (x: -3..3, z: -1..12, floorY: -3.4)
  // ------------------------------------------------------------------
  for (const rz of [0.8, 3.4, 6.2, 8.8, 10.8]) {
    const leftPil = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.3, 0.36), dampStone);
    leftPil.position.set(-2.82, FY + 1.65, rz);
    const rightPil = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.3, 0.36), dampStone);
    rightPil.position.set(2.82, FY + 1.65, rz);
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(5.96, 0.32, 0.38), dampStone);
    topBeam.position.set(0, FY + 3.22, rz);
    // Angled stone vault haunches for arched tunnel silhouette
    for (const side of [-1, 1]) {
      const haunch = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.28, 0.34), dampStone);
      haunch.position.set(side * 2.38, FY + 2.86, rz);
      haunch.rotation.z = side * -0.58;
      scene.add(haunch);
    }
    scene.add(leftPil, rightPil, topBeam);
  }
  // Thick rusted industrial pipes running along tunnel walls (clear of doorways)
  for (const [py, r] of [
    [FY + 2.35, 0.13],
    [FY + 1.98, 0.08],
    [FY + 0.55, 0.10],
  ]) {
    const pipeW = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 11.8, 10), rustedIron);
    pipeW.rotation.x = Math.PI / 2;
    pipeW.position.set(-2.74, py, 5.5);
    const pipeE = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 11.8, 10), rustedIron);
    pipeE.rotation.x = Math.PI / 2;
    pipeE.position.set(2.74, py, 5.5);
    scene.add(pipeW, pipeE);
  }
  // Red spoked valve wheel on west tunnel wall
  const valveMat = new THREE.MeshStandardMaterial({ color: '#8f2c24', roughness: 0.58, metalness: 0.45 });
  const valve = new THREE.Group();
  valve.position.set(-2.58, FY + 1.25, 7.6);
  valve.rotation.y = Math.PI / 2;
  valve.add(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.028, 8, 16), valveMat));
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.46, 6), valveMat);
    spoke.rotation.z = (i * Math.PI) / 3;
    valve.add(spoke);
  }
  scene.add(valve);

  // Warm wall sconces inside the pipe tunnel
  for (const [sx, sz] of [
    [-2.55, 2.2],
    [2.55, 6.8],
    [-2.55, 9.8],
  ]) {
    const sconce = buildCageLantern(scene, sx, FY + 2.2, sz, '#ffbd69', '#ff9234', 2.4, 11, 0.08);
    powerLights.push({ light: sconce, baseIntensity: 2.4, circuit: 'basement', flicker: 'subtle', phase: sz });
  }
  addWallSign(-2.86, FY + 2.65, 4.5, Math.PI / 2, 'STORAGE', undefined, 1.15);
  addWallSign(2.86, FY + 2.65, 3.5, -Math.PI / 2, 'GENERATOR A', 'MAIN POWER', 1.35);
  addWallSign(0, FY + 2.68, -0.86, 0, 'CELL BLOCK', 'CURSED WING NORTH', 1.55);

  // ------------------------------------------------------------------
  // 3. DAMP BASEMENT STORAGE ROOM (x: -13..-3, z: 0..9, floorY: -3.4)
  // Matches user references (blue tarp, barrels, shelves) with clear floor walkways
  // ------------------------------------------------------------------
  // Crumpled dusty blue waterproof tarp on storage floor (from image_343231da.png)
  const tarpGeo = new THREE.PlaneGeometry(2.5, 2.0, 14, 12);
  const tPos = tarpGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < tPos.count; i++) {
    const u = tPos.getX(i);
    const v = tPos.getY(i);
    const mound = Math.exp(-(u * u * 0.9 + v * v * 1.1)) * 0.36;
    const ripple = Math.sin(u * 6.5) * Math.cos(v * 5.2) * 0.045;
    tPos.setZ(i, Math.max(0.01, mound + ripple));
  }
  tarpGeo.computeVertexNormals();
  const tarpMat = new THREE.MeshStandardMaterial({
    color: '#2c4c6b',
    roughness: 0.42,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const tarp = new THREE.Mesh(tarpGeo, tarpMat);
  tarp.rotation.x = -Math.PI / 2;
  tarp.position.set(-8.6, FY + 0.015, 2.5);
  tarp.receiveShadow = true;
  scene.add(tarp);

  // Storage racks packed with dusty jars, crates & jugs
  const jarColors = ['#7c8a6c', '#9c6e44', '#5c7c82', '#7a3f3a'];
  for (const [rx, rz, rRot] of [
    [-11.8, 2.5, Math.PI / 2],
    [-11.8, 6.2, Math.PI / 2],
    [-5.4, 8.2, 0],
  ]) {
    const rack = new THREE.Group();
    rack.position.set(rx, FY, rz);
    rack.rotation.y = rRot;
    for (const sx of [-1.05, 1.05]) {
      for (const sz of [-0.28, 0.28]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.1, 0.05), darkIron);
        post.position.set(sx, 1.05, sz);
        rack.add(post);
      }
    }
    for (const sy of [0.35, 1.05, 1.72]) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.045, 0.62), agedWood);
      shelf.position.y = sy;
      rack.add(shelf);
      for (let j = -2; j <= 2; j++) {
        if ((j + Math.round(sy * 3)) % 2 === 0) {
          const box = new THREE.Mesh(
            new THREE.BoxGeometry(0.32, 0.28, 0.34),
            new THREE.MeshStandardMaterial({ color: j < 0 ? '#6e583f' : '#58442f', roughness: 0.9 })
          );
          box.position.set(j * 0.4, sy + 0.16, 0);
          rack.add(box);
        } else {
          const jar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.085, 0.085, 0.24, 10),
            new THREE.MeshStandardMaterial({
              color: jarColors[Math.abs(j) % jarColors.length],
              roughness: 0.18,
              transparent: true,
              opacity: 0.85,
            })
          );
          jar.position.set(j * 0.4, sy + 0.14, 0.05);
          rack.add(jar);
        }
      }
    }
    scene.add(rack);
  }
  colliders.push(
    { id: 'stor_rack_w1', minX: -12.2, maxX: -11.4, minZ: 1.4, maxZ: 3.6, minY: FY, maxY: FY + 2.2, active: true },
    { id: 'stor_rack_w2', minX: -12.2, maxX: -11.4, minZ: 5.1, maxZ: 7.3, minY: FY, maxY: FY + 2.2, active: true },
    { id: 'stor_rack_s', minX: -6.5, maxX: -4.3, minZ: 7.8, maxZ: 8.6, minY: FY, maxY: FY + 2.2, active: true }
  );

  // Leaning stepladder & draped cargo mound
  const ladder = new THREE.Group();
  ladder.position.set(-9.4, FY + 1.0, 0.52);
  ladder.rotation.set(0.28, 0, 0);
  for (const lx of [-0.22, 0.22]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.1, 0.05), steelCab);
    rail.position.x = lx;
    ladder.add(rail);
  }
  for (let i = -3; i <= 3; i++) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.04), steelCab);
    rung.position.y = i * 0.27;
    ladder.add(rung);
  }
  scene.add(ladder);

  const storageBulb = buildCageLantern(scene, -7.8, FY + 2.95, 4.5, '#ffd082', '#ffa63b', 3.0, 14, 0.45);
  powerLights.push({ light: storageBulb, baseIntensity: 3.0, circuit: 'basement', flicker: 'broken', phase: 3.7 });

  // Grated cellar window moonlight shaft in storage room
  const stWinGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 0.55),
    new THREE.MeshBasicMaterial({ color: '#7ea8e8' })
  );
  stWinGlow.position.set(-12.87, FY + 2.7, 4.5);
  stWinGlow.rotation.y = Math.PI / 2;
  scene.add(stWinGlow);
  const stBeam = new THREE.Mesh(
    new THREE.ConeGeometry(1.25, 3.8, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#7da5e8',
      transparent: true,
      opacity: 0.06,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );
  stBeam.position.set(-11.2, FY + 1.6, 4.5);
  stBeam.rotation.z = -1.0;
  scene.add(stBeam);

  // ------------------------------------------------------------------
  // 4. TORTURE / PRISON CHAMBER (x: -5..5, z: -11..-1, floorY: -3.4)
  // Matches Panel 3 of image_12f72556.png
  // ------------------------------------------------------------------
  const tableGroup = new THREE.Group();
  tableGroup.position.set(0, FY, -5.8);
  const topSlab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.96), agedWood);
  topSlab.position.y = 0.88;
  topSlab.castShadow = true;
  topSlab.receiveShadow = true;
  tableGroup.add(topSlab);
  for (const tx of [-0.92, 0.92]) {
    for (const tz of [-0.36, 0.36]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.86, 0.11), agedWood);
      leg.position.set(tx, 0.43, tz);
      tableGroup.add(leg);
    }
  }
  // Iron wrist/ankle shackles bolted onto the wooden table
  for (const sx of [-0.75, 0.75]) {
    for (const sz of [-0.32, 0.32]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.015, 6, 12), darkIron);
      ring.position.set(sx, 0.96, sz);
      ring.rotation.x = Math.PI / 2;
      tableGroup.add(ring);
    }
  }
  scene.add(tableGroup);
  colliders.push({
    id: 'torture_table',
    minX: -1.15,
    maxX: 1.15,
    minZ: -6.35,
    maxZ: -5.25,
    minY: FY,
    maxY: FY + 1.1,
    active: true,
  });

  // Hanging swaying iron chains descending from ceiling around the exam table
  for (const [cx, cz, len] of [
    [-1.4, -5.4, 1.8],
    [1.45, -6.2, 2.0],
    [-0.9, -4.6, 1.5],
    [1.1, -4.8, 1.65],
  ]) {
    const chain = new THREE.Group();
    chain.position.set(cx, FY + 3.55, cz);
    const links = Math.floor(len / 0.14);
    for (let k = 0; k < links; k++) {
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.013, 6, 10), darkIron);
      link.position.y = -k * 0.14;
      link.rotation.y = (k % 2) * (Math.PI / 2);
      chain.add(link);
    }
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 6, 12, Math.PI * 1.4), rustedIron);
    hook.position.y = -links * 0.14 - 0.05;
    chain.add(hook);
    scene.add(chain);
    swayingChains.push(chain);
  }

  // Enamel dome lamp right over the experiment table + eerie red cage warning lamp near cells
  const prisonOverhead = buildCageLantern(scene, 0, FY + 2.38, -5.8, '#ffe0a8', '#ffbb66', 3.4, 13, 1.15);
  powerLights.push({ light: prisonOverhead, baseIntensity: 3.4, circuit: 'basement', flicker: 'subtle', phase: 0.7 });
  const cellRedLamp = buildCageLantern(scene, -3.5, FY + 2.45, -9.2, '#e8413a', '#ff2d26', 2.6, 9, 0.6);
  powerLights.push({ light: cellRedLamp, baseIntensity: 2.6, circuit: 'emergency', flicker: 'emergency_pulse', phase: 2.1 });

  // Warning placard above the Cursed Room door on the north wall of Prison Chamber
  addWallSign(0, FY + 2.75, -10.86, 0, 'CURSED SANCTUM', 'DO NOT DISTURB THE ALTAR', 1.85);
  const cursedDoorGlow = buildCageLantern(scene, 0, FY + 2.6, -10.5, '#ff4838', '#ff2d26', 2.0, 7, 0.25);
  powerLights.push({ light: cursedDoorGlow, baseIntensity: 2.0, circuit: 'cursed', flicker: 'emergency_pulse', phase: 4.4 });

  // ------------------------------------------------------------------
  // 5. GENERATOR ROOM A — Main Diesel Generator (x: 3..13, z: -1..8)
  // Matches Panel 4 of image_12f72556.png
  // ------------------------------------------------------------------
  const gen1Group = new THREE.Group();
  gen1Group.position.set(8.2, FY, 3.2);
  const g1Plinth = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.32, 2.0), darkPlinth);
  g1Plinth.position.y = 0.16;
  const g1Body = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.25, 1.28), yellowPaint);
  g1Body.position.set(-0.15, 0.94, 0);
  g1Body.castShadow = true;
  const g1Head = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 1.18, 18), steelCab);
  g1Head.rotation.z = Math.PI / 2;
  g1Head.position.set(1.38, 0.96, 0);
  const g1Grille = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.5, 0.1, 16),
    new THREE.MeshStandardMaterial({ color: '#1b1d1c', roughness: 0.55, metalness: 0.7 })
  );
  g1Grille.rotation.z = Math.PI / 2;
  g1Grille.position.set(1.98, 0.96, 0);
  // Exhaust pipe climbing straight to ceiling
  const g1ExV = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.4, 12), rustedIron);
  g1ExV.position.set(-0.9, 2.55, 0);
  const g1ExTop = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.25, 12), darkIron);
  g1ExTop.position.set(-0.9, 3.45, 0);
  // Spinning flywheel on side
  const fw1 = new THREE.Group();
  fw1.position.set(-0.2, 0.96, 0.7);
  fw1.add(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.055, 8, 20), darkIron));
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.06, 0.04), steelCab);
    sp.rotation.z = (i * Math.PI) / 4;
    fw1.add(sp);
  }
  flywheels.push(fw1);
  gen1Group.add(g1Plinth, g1Body, g1Head, g1Grille, g1ExV, g1ExTop, fw1);
  scene.add(gen1Group);
  colliders.push({
    id: 'gen1_body',
    minX: 6.25,
    maxX: 10.2,
    minZ: 2.15,
    maxZ: 4.25,
    minY: FY,
    maxY: FY + 2.2,
    active: true,
  });

  // Heavy floor power cables snaking from Generator #1 to Switchboard A
  const cableMat = new THREE.MeshStandardMaterial({ color: '#1a1a1c', roughness: 0.75 });
  const cable1 = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.8, 8), cableMat);
  cable1.rotation.z = Math.PI / 2;
  cable1.position.set(10.6, FY + 0.045, 3.5);
  scene.add(cable1);

  // Build Control Cabinet helper with analog gauges, pilot LEDs & interactive levers
  const buildBreakerCabinet = (
    x: number,
    z: number,
    rotY: number,
    title: string,
    sub: string,
    levers: Array<{
      id: string;
      key: string;
      label: () => string;
      isOn: () => boolean;
      toggle: () => void;
    }>
  ) => {
    const cab = new THREE.Group();
    cab.position.set(x, FY, z);
    cab.rotation.y = rotY;
    const housing = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.05, 0.56), steelCab);
    housing.position.y = 1.025;
    housing.castShadow = true;
    cab.add(housing);

    // 3 Analog circular gauges along top front face
    for (let i = -1; i <= 1; i++) {
      const dial = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20), gaugeMat);
      dial.position.set(i * 0.52, 1.62, 0.286);
      const needlePivot = new THREE.Group();
      needlePivot.position.set(i * 0.52, 1.62, 0.292);
      const needle = new THREE.Mesh(
        new THREE.BoxGeometry(0.018, 0.13, 0.01),
        new THREE.MeshBasicMaterial({ color: '#b91c1c' })
      );
      needle.position.y = 0.05;
      needlePivot.add(needle);
      cab.add(dial, needlePivot);
      gaugeNeedles.push({ mesh: needlePivot, targetAngle: -0.65 });
    }

    // Placard above cabinet
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 0.42),
      new THREE.MeshStandardMaterial({ map: createSignTexture(title, sub), roughness: 0.65 })
    );
    sign.position.set(0, 2.38, 0.05);
    cab.add(sign);

    // Tactile toggle levers & glowing LED indicator bulbs
    levers.forEach((lv, idx) => {
      const lx = levers.length === 1 ? 0 : (idx / (levers.length - 1) - 0.5) * 1.25;
      const bulbMat = new THREE.MeshStandardMaterial({
        color: '#38e882',
        emissive: '#38e882',
        emissiveIntensity: 2.0,
      });
      statusBulbs[lv.key] = bulbMat;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), bulbMat);
      bulb.position.set(lx, 1.22, 0.295);
      cab.add(bulb);

      const handlePivot = new THREE.Group();
      handlePivot.position.set(lx, 0.92, 0.295);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.26, 8), darkIron);
      stem.position.y = 0.12;
      const knob = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.07), valveMat);
      knob.position.set(0, 0.24, 0.03);
      handlePivot.add(stem, knob);
      handlePivot.rotation.x = lv.isOn() ? 0.42 : -0.42;
      cab.add(handlePivot);

      const worldPos = new THREE.Vector3(lx, 1.0, 0.35).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY).add(new THREE.Vector3(x, FY, z));
      const target: InteractableTarget = {
        id: lv.id,
        kind: 'inspect',
        label: `[E] ${lv.label()}`,
        object: handlePivot,
        worldPos,
        onInteract: () => {
          lv.toggle();
          gsap.to(handlePivot.rotation, { x: lv.isOn() ? 0.42 : -0.42, duration: 0.16, ease: 'power2.out' });
          audio.playBreakerSwitch?.(lv.isOn());
          callbacks.onNoiseEvent?.(worldPos.x, worldPos.z, 9.5, FY);
          target.label = `[E] ${lv.label()}`;
          syncPowerVisuals();
        },
      };
      interactables.push(target);
    });

    scene.add(cab);
    const isHoriz = Math.abs(Math.sin(rotY)) < 0.5;
    colliders.push({
      id: `cab_${title.replace(/\s+/g, '_')}`,
      minX: x - (isHoriz ? 0.98 : 0.34),
      maxX: x + (isHoriz ? 0.98 : 0.34),
      minZ: z - (isHoriz ? 0.34 : 0.98),
      maxZ: z + (isHoriz ? 0.34 : 0.98),
      minY: FY,
      maxY: FY + 2.2,
      active: true,
    });
  };

  buildBreakerCabinet(12.55, 3.2, -Math.PI / 2, 'GENERATOR #1', 'MAIN HOUSE DIESEL UNIT', [
    {
      id: 'switch_gen_1',
      key: 'gen1',
      label: () => (gen1On ? 'Shut Down Main Generator #1' : 'Start Main Generator #1'),
      isOn: () => gen1On,
      toggle: () => {
        gen1On = !gen1On;
        callbacks.onStatusToast(
          gen1On ? 'Main Generator #1 STARTED — Primary Power Online' : 'Main Generator #1 STOPPED — Load Shifted!'
        );
      },
    },
  ]);

  const genALamp = buildCageLantern(scene, 8.2, FY + 3.05, 3.2, '#ffe0a2', '#ffae42', 3.8, 16, 0.4);
  genLightGroups.push({ light: genALamp, base: 3.8, isMain: true });

  // High barred vent window in Generator Room A
  const genWin = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 0.55),
    new THREE.MeshBasicMaterial({ color: '#6b92c9' })
  );
  genWin.position.set(12.87, FY + 2.6, 5.8);
  genWin.rotation.y = -Math.PI / 2;
  scene.add(genWin);

  // ------------------------------------------------------------------
  // 6. GENERATOR ROOM B — Auxiliary Turbine & Master Breakers (x: 4..13, z: 8..17)
  // Controls electricity for Upper House, Hospital/Lab & Basement wings!
  // ------------------------------------------------------------------
  const gen2Group = new THREE.Group();
  gen2Group.position.set(8.6, FY, 12.2);
  const g2Plinth = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.28, 1.8), darkPlinth);
  g2Plinth.position.y = 0.14;
  const g2Drum = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 2.3, 20), rustedIron);
  g2Drum.rotation.z = Math.PI / 2;
  g2Drum.position.set(0, 0.96, 0);
  const copperMat = new THREE.MeshStandardMaterial({ color: '#a86438', metalness: 0.78, roughness: 0.35 });
  for (const cx of [-0.65, 0, 0.65]) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.055, 8, 24), copperMat);
    coil.rotation.y = Math.PI / 2;
    coil.position.set(cx, 0.96, 0);
    gen2Group.add(coil);
  }
  const fw2 = new THREE.Group();
  fw2.position.set(1.22, 0.96, 0);
  fw2.rotation.y = Math.PI / 2;
  fw2.add(new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 8, 20), yellowPaint));
  for (let i = 0; i < 3; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.04), steelCab);
    sp.rotation.z = (i * Math.PI) / 3;
    fw2.add(sp);
  }
  flywheels.push(fw2);
  gen2Group.add(g2Plinth, g2Drum, fw2);
  scene.add(gen2Group);
  colliders.push({
    id: 'gen2_body',
    minX: 6.95,
    maxX: 10.25,
    minZ: 11.25,
    maxZ: 13.15,
    minY: FY,
    maxY: FY + 2.0,
    active: true,
  });

  // Auxiliary Generator #2 Cabinet (East Wall)
  buildBreakerCabinet(12.55, 12.2, -Math.PI / 2, 'GENERATOR #2', 'AUXILIARY TURBINE', [
    {
      id: 'switch_gen_2',
      key: 'gen2',
      label: () => (gen2On ? 'Shut Down Aux Generator #2' : 'Start Aux Generator #2'),
      isOn: () => gen2On,
      toggle: () => {
        gen2On = !gen2On;
        callbacks.onStatusToast(
          gen2On ? 'Auxiliary Generator #2 ONLINE — Full House Output' : 'Auxiliary Generator #2 OFFLINE — Brownout Risk!'
        );
      },
    },
  ]);

  // Whole-House Distribution Breaker Panel (South Wall — controls ALL wings!)
  buildBreakerCabinet(8.6, 16.55, Math.PI, 'HOUSE BREAKERS', 'MANSION · HOSPITAL · BASEMENT', [
    {
      id: 'breaker_house',
      key: 'house',
      label: () => (circuits.house ? 'Cut Mansion & Church Power' : 'Restore Mansion & Church Power'),
      isOn: () => circuits.house,
      toggle: () => {
        circuits.house = !circuits.house;
        callbacks.onStatusToast(
          circuits.house ? 'Mansion & Church Circuit: ENERGIZED' : 'Mansion & Church Circuit: SHUT OFF'
        );
      },
    },
    {
      id: 'breaker_hospital',
      key: 'hospital',
      label: () => (circuits.hospital ? 'Cut Hospital & Lab Power' : 'Restore Hospital & Lab Power'),
      isOn: () => circuits.hospital,
      toggle: () => {
        circuits.hospital = !circuits.hospital;
        callbacks.onStatusToast(
          circuits.hospital ? 'Hospital & Lab Circuit: ENERGIZED' : 'Hospital & Lab Circuit: SHUT OFF'
        );
      },
    },
    {
      id: 'breaker_basement',
      key: 'basement',
      label: () => (circuits.basement ? 'Cut Basement Lights' : 'Restore Basement Lights'),
      isOn: () => circuits.basement,
      toggle: () => {
        circuits.basement = !circuits.basement;
        callbacks.onStatusToast(
          circuits.basement ? 'Basement Wing Circuit: ENERGIZED' : 'Basement Wing Circuit: SHUT OFF'
        );
      },
    },
  ]);

  const genBLamp = buildCageLantern(scene, 8.6, FY + 2.95, 12.2, '#ffd894', '#ffaa40', 3.6, 15, 0.4);
  genLightGroups.push({ light: genBLamp, base: 3.6, isMain: false });

  // ------------------------------------------------------------------
  // 7. SEPARATE CURSED RITUAL ROOM (x: -5..5, z: -22..-11, floorY: -3.4, height: 4.6)
  // Matches Panel 6 of image_12f72556.png (arched stone vault, glowing pentagram,
  // flickering candles, crimson cross banners, open grimoire altar, moonlight skylight!)
  // ------------------------------------------------------------------
  const bannerTex = createCrossBannerTexture();
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    roughness: 0.92,
    side: THREE.DoubleSide,
  });

  // Arched stone vault ribs & pillars along the Cursed Sanctum
  for (const rz of [-13.0, -16.5, -19.8]) {
    for (const side of [-1, 1]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.62, 4.45, 0.62), dampStone);
      pil.position.set(side * 4.58, FY + 2.225, rz);
      pil.castShadow = true;
      pil.receiveShadow = true;
      const archKnee = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 0.56), dampStone);
      archKnee.position.set(side * 3.7, FY + 3.95, rz);
      archKnee.rotation.z = side * -0.52;
      scene.add(pil, archKnee);
    }
    const keystoneBeam = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.42, 0.52), dampStone);
    keystoneBeam.position.set(0, FY + 4.36, rz);
    scene.add(keystoneBeam);
  }

  // Hanging crimson cross banners flanking the ritual altar
  for (const bx of [-3.45, 3.45]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.35, 8), darkIron);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(bx, FY + 3.55, -21.65);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 2.35), bannerMat);
    banner.position.set(bx, FY + 2.35, -21.65);
    scene.add(rod, banner);
  }

  // Massive glowing pentagram ritual circle on the floor
  const pentTex = createPentagramTexture();
  pentagramMat = new THREE.MeshBasicMaterial({
    map: pentTex,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const pentMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), pentagramMat);
  pentMesh.rotation.x = -Math.PI / 2;
  pentMesh.position.set(0, FY + 0.014, -16.4);
  scene.add(pentMesh);

  // Subtle blood-crimson ambient glow radiating from the ritual circle (immune to blackout!)
  const ritualGlow = new THREE.PointLight('#c9362c', 2.4, 11, 1.4);
  ritualGlow.position.set(0, FY + 0.55, -16.4);
  scene.add(ritualGlow);
  powerLights.push({ light: ritualGlow, baseIntensity: 2.4, circuit: 'cursed', flicker: 'subtle', phase: 0 });

  // Stone Altar Pedestal + Open Cursed Grimoire
  const altar = new THREE.Group();
  altar.position.set(0, FY, -19.8);
  const altarBase = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.24, 1.0), dampStone);
  altarBase.position.y = 0.12;
  const altarCol = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.92, 0.72), dampStone);
  altarCol.position.y = 0.68;
  const altarTop = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 0.94), dampStone);
  altarTop.position.y = 1.18;
  // Open cursed grimoire resting on altar
  const bookGroup = new THREE.Group();
  bookGroup.position.set(0, 1.32, 0.02);
  bookGroup.rotation.x = 0.28;
  const cover = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.035, 0.38),
    new THREE.MeshStandardMaterial({ color: '#3b1c18', roughness: 0.75 })
  );
  const pageMat = new THREE.MeshStandardMaterial({ color: '#d8cbb0', roughness: 0.9 });
  const pageL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.33), pageMat);
  pageL.position.set(-0.125, 0.025, 0);
  pageL.rotation.z = 0.09;
  const pageR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.33), pageMat);
  pageR.position.set(0.125, 0.025, 0);
  pageR.rotation.z = -0.09;
  bookGroup.add(cover, pageL, pageR);
  altar.add(altarBase, altarCol, altarTop, bookGroup);
  scene.add(altar);
  colliders.push({
    id: 'cursed_altar',
    minX: -0.82,
    maxX: 0.82,
    minZ: -20.32,
    maxZ: -19.28,
    minY: FY,
    maxY: FY + 1.5,
    active: true,
  });

  // Triggering a curse surge flickers lights, trips a breaker, and alerts the nun
  const triggerCurseSurge = () => {
    curseSurgeTimer = 3.2;
    circuits.house = false;
    syncPowerVisuals();
    audio.playNunAlert();
    callbacks.onNoiseEvent?.(0, -19.5, 22, FY);
    callbacks.onStatusToast('CURSE SURGE! Mansion circuit tripped — restore power in Generator Room B!');
  };

  interactables.push({
    id: 'cursed_grimoire',
    kind: 'inspect',
    label: '[E] Read Cursed Grimoire',
    object: bookGroup,
    onInteract: () => {
      triggerCurseSurge();
      callbacks.onInspect(
        'CURSED SANCTUM GRIMOIRE',
        '"Two engines feed the light that binds her. Should the Mansion circuit fall into darkness, return to Generator Room B beneath the Chapel to throw the breakers. The Sanctum Master Key lies sealed inside the Hidden Laboratory."'
      );
    },
  });

  // 12 Clusters of flickering ritual wax candles framing the pentagram & altar
  const waxMat = new THREE.MeshStandardMaterial({ color: '#e2d4b5', roughness: 0.72 });
  const flameMat = new THREE.MeshBasicMaterial({ color: '#ffbd54' });
  const candlePts: Array<[number, number, number]> = [
    [0, -13.9, 0.24],
    [-2.4, -15.6, 0.28],
    [2.4, -15.6, 0.26],
    [-1.65, -18.55, 0.30],
    [1.65, -18.55, 0.24],
    [-1.2, -19.9, 0.34],
    [1.2, -19.9, 0.32],
    [-3.1, -17.6, 0.22],
    [3.1, -17.6, 0.25],
    [-0.95, -14.7, 0.18],
    [0.95, -14.7, 0.20],
    [0, -18.9, 0.22],
  ];
  candlePts.forEach(([cx, cz, ch], idx) => {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, ch, 8), waxMat);
    body.position.set(cx, FY + ch / 2, cz);
    const body2 = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, ch * 0.62, 7), waxMat);
    body2.position.set(cx + 0.08, FY + ch * 0.31, cz + 0.05);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.085, 6), flameMat);
    fl.position.set(cx, FY + ch + 0.04, cz);
    scene.add(body, body2, fl);
    candleFlames.push(fl);
    if (idx % 3 === 0) {
      const cl = new THREE.PointLight('#ffbb62', 1.8, 7.5, 1.5);
      cl.position.set(cx, FY + ch + 0.16, cz);
      scene.add(cl);
      candleLights.push(cl);
    }
  });

  // Dramatic skylight ceiling grate pouring cool moonlight onto the altar & pentagram
  const skylight = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 2.1),
    new THREE.MeshBasicMaterial({ color: '#9ab9e8' })
  );
  skylight.rotation.x = Math.PI / 2;
  skylight.position.set(0, FY + 4.56, -16.8);
  scene.add(skylight);
  const gridBarMat = new THREE.MeshBasicMaterial({ color: '#1b1d20' });
  for (let i = -2; i <= 2; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 2.12), gridBarMat);
    bar.position.set(i * 0.44, FY + 4.52, -16.8);
    scene.add(bar);
  }
  const moonCone = new THREE.Mesh(
    new THREE.ConeGeometry(2.8, 4.9, 18, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#7da5e8',
      transparent: true,
      opacity: 0.085,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );
  moonCone.position.set(0, FY + 2.25, -16.8);
  scene.add(moonCone);

  const cursedSpot = new THREE.SpotLight('#8fb4ea', 5.2, 16, Math.PI / 4, 0.6, 1.2);
  cursedSpot.position.set(0, FY + 4.4, -16.8);
  cursedSpot.target.position.set(0, FY, -17.2);
  scene.add(cursedSpot, cursedSpot.target);

  // Floating eerie crimson-ash embers inside the Cursed Sanctum
  const eCount = 75;
  const ePos = new Float32Array(eCount * 3);
  for (let i = 0; i < eCount; i++) {
    ePos[i * 3] = (Math.random() - 0.5) * 7.8;
    ePos[i * 3 + 1] = FY + Math.random() * 3.8;
    ePos[i * 3 + 2] = -16.5 + (Math.random() - 0.5) * 8.6;
  }
  const eGeo = new THREE.BufferGeometry();
  eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  cursedEmbers = new THREE.Points(
    eGeo,
    new THREE.PointsMaterial({
      color: '#ff6f56',
      size: 0.04,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  scene.add(cursedEmbers);

  // Bound ornate iron chest against east wall
  const chest = new THREE.Group();
  chest.position.set(3.85, FY, -16.4);
  chest.rotation.y = -Math.PI / 2;
  const cBody = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.58, 0.62), agedWood);
  cBody.position.y = 0.29;
  const cLid = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 1.1, 12, 1, false, 0, Math.PI), agedWood);
  cLid.rotation.z = Math.PI / 2;
  cLid.position.y = 0.58;
  for (const bx of [-0.36, 0.36]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.66), darkIron);
    band.position.set(bx, 0.31, 0);
    chest.add(band);
  }
  chest.add(cBody, cLid);
  scene.add(chest);
  interactables.push({
    id: 'cursed_chest',
    kind: 'inspect',
    label: '[E] Inspect Sealed Relic Chest',
    object: chest,
    onInteract: () => {
      callbacks.onInspect(
        'SEALED RELIC CHEST',
        'Scratched inside the lid: "Before the convent burned, Sister Madeline locked our keys behind steel and darkness. Keep both generators running or the hallways will swallow you."'
      );
    },
  });

  // Initial sync of bulbs, gauges, and audio hum
  syncPowerVisuals();

  return {
    getPowerSnapshot,
    triggerCurseSurge,
    update: (t: number, dt: number) => {
      const clampedDt = Math.min(dt, 0.05);
      // Spin generator flywheels when running
      if (gen1On && flywheels[0]) flywheels[0].rotation.z += clampedDt * 8.5;
      if (gen2On && flywheels[1]) flywheels[1].rotation.z += clampedDt * 11.2;

      // Smooth analog gauge needles
      for (const gn of gaugeNeedles) {
        const wobble = gn.targetAngle < 0.8 ? Math.sin(t * 9.5) * 0.05 : 0;
        gn.mesh.rotation.z = THREE.MathUtils.lerp(gn.mesh.rotation.z, gn.targetAngle + wobble, clampedDt * 5);
      }

      // Gently sway iron chains in prison/torture chamber
      swayingChains.forEach((ch, idx) => {
        ch.rotation.z = Math.sin(t * 1.15 + idx * 1.4) * 0.045;
      });

      // Flicker cursed ritual candles
      candleFlames.forEach((fl, idx) => {
        const s = 0.85 + Math.sin(t * 14 + idx * 2.1) * 0.22;
        fl.scale.set(1, s, 1);
      });
      candleLights.forEach((cl, idx) => {
        cl.intensity = 1.65 + Math.sin(t * 11 + idx * 3.1) * 0.35;
      });

      // Pulse pentagram ritual circle
      if (pentagramMat) {
        pentagramMat.opacity = curseSurgeTimer > 0 ? 1.0 : 0.72 + Math.sin(t * 2.4) * 0.18;
      }
      if (curseSurgeTimer > 0) {
        curseSurgeTimer = Math.max(0, curseSurgeTimer - clampedDt);
      }

      // Drift crimson-ash embers upward
      if (cursedEmbers) {
        const attr = cursedEmbers.geometry.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 1; i < arr.length; i += 3) {
          arr[i] += clampedDt * 0.32;
          if (arr[i] > FY + 4.1) arr[i] = FY + 0.15;
        }
        attr.needsUpdate = true;
      }

      // Apply live house-wide electricity state to all tagged powerLights
      const activeGens = (gen1On ? 1 : 0) + (gen2On ? 1 : 0);
      const brownoutFactor = activeGens === 2 ? 1.0 : activeGens === 1 ? 0.62 : 0.0;

      for (const pl of powerLights) {
        let factor = 1.0;
        if (pl.circuit === 'cursed') {
          factor = curseSurgeTimer > 0 ? 1.45 + Math.sin(t * 28) * 0.35 : 0.92 + Math.sin(t * 2.2) * 0.12;
        } else if (pl.circuit === 'emergency') {
          // Emergency lamps run on backup battery even during full blackout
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
