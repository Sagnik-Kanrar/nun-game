import * as THREE from 'three';
import './style.css';
import { AssetManager } from './engine/AssetManager';
import { FirstPersonController } from './engine/FirstPersonController';
import { PostProcessingPipeline, type QualityTier } from './engine/PostProcessing';
import { buildEscapeScene, type BuiltScene } from './engine/SceneBuilder';
import { SpatialAudio } from './engine/SpatialAudio';
import { ALL_MAPS } from './maps';
import type { EscapeMapDef, ThemeId } from './types/map';
import { renderFloorPlan } from './ui/FloorPlanCanvas';

const canvas = document.getElementById('viewport') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.45;

const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.08, 80);
const assets = new AssetManager(renderer);
const audio = new SpatialAudio();

const placeholderScene = new THREE.Scene();
const post = new PostProcessingPipeline(renderer, placeholderScene, camera);

const interactPromptEl = document.getElementById('interact-prompt')!;
const promptTextEl = document.getElementById('prompt-text')!;
const toastEl = document.getElementById('status-toast')!;
const toastNameEl = document.getElementById('toast-name')!;
const loadingEl = document.getElementById('loading-overlay')!;
const loadingTitleEl = document.getElementById('loading-title')!;
const loadingDetailEl = document.getElementById('loading-detail')!;
const mapTitleEl = document.getElementById('map-title')!;
const objectiveEl = document.getElementById('objective-text')!;
const objectiveCountEl = document.getElementById('objective-count')!;
const staminaBarEl = document.getElementById('stamina-bar')!;
const staminaPctEl = document.getElementById('stamina-pct')!;
const beamBarEl = document.getElementById('beam-bar')!;
const beamPctEl = document.getElementById('beam-pct')!;
const badgeCrouchEl = document.getElementById('badge-crouch')!;
const badgeRunEl = document.getElementById('badge-run')!;
const slot1El = document.getElementById('slot-1')!;
const slot2IconEl = document.getElementById('slot-2-icon')!;
const minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
const largeFpCanvas = document.getElementById('floorplan-large') as HTMLCanvasElement;
const perfStatsEl = document.getElementById('perf-stats')!;

const controller = new FirstPersonController(
  camera,
  canvas,
  (target) => {
    if (target) {
      promptTextEl.textContent = target.label.replace(/^\[E\]\s*/i, '');
      interactPromptEl.classList.remove('hidden');
    } else {
      interactPromptEl.classList.add('hidden');
    }
  },
  (on) => {
    audio.playFlashlightClick();
    (document.getElementById('chk-flashlight') as HTMLInputElement).checked = on;
    slot1El.classList.toggle('active', on);
  }
);

let currentMap: EscapeMapDef = ALL_MAPS[0];
let built: BuiltScene | null = null;
const inventory = new Set<string>();
let mapStartTime = performance.now();
let toastTimer: number | null = null;

function showToast(msg: string): void {
  toastNameEl.textContent = msg;
  toastEl.classList.remove('hidden');
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.add('hidden'), 3600);
}

function updateInventoryUI(): void {
  slot2IconEl.textContent = inventory.size > 0 ? '🗝' : '';
  objectiveCountEl.textContent = inventory.size > 0 ? '02 / 02' : '01 / 02';
}

function openInspectModal(title: string, body: string): void {
  if (document.pointerLockElement) document.exitPointerLock();
  document.getElementById('inspect-title')!.textContent = title;
  document.getElementById('inspect-body')!.textContent = body;
  document.getElementById('modal-inspect')!.classList.remove('hidden');
}

async function loadMap(map: EscapeMapDef): Promise<void> {
  currentMap = map;
  loadingTitleEl.textContent = `Loading ${map.name}...`;
  loadingDetailEl.textContent = `Streaming ${map.theme} PBR textures & GLB models`;
  loadingEl.classList.remove('hidden');

  if (built) {
    built.dispose();
    built = null;
  }
  inventory.clear();
  updateInventoryUI();
  mapStartTime = performance.now();

  mapTitleEl.textContent = `${map.name} · ${map.subtitle}`;
  objectiveEl.textContent = map.escapeObjective;

  built = await buildEscapeScene(map, renderer, assets, audio, {
    onPickupItem: (_id, name, desc) => {
      inventory.add(name);
      updateInventoryUI();
      showToast(`Acquired: ${name}`);
      objectiveEl.textContent = `Unlocked! Proceed to the Exit Door with ${name}. (${desc})`;
    },
    onInspect: (title, text) => openInspectModal(title, text),
    onEscapeVictory: () => {
      const secs = ((performance.now() - mapStartTime) / 1000).toFixed(1);
      openInspectModal(
        `ESCAPED: ${map.name}`,
        `Congratulations! You unlocked the exit and escaped ${map.name} in ${secs}s. Open the Map Library to explore 31 more environments.`
      );
    },
    onStatusToast: showToast,
    hasItem: (itemName) => inventory.has(itemName),
  });

  // Ensure camera (and attached flashlight) is in active scene
  built.scene.add(camera);
  post.setSceneAndCamera(built.scene, camera);

  controller.setSpawn(map.spawn.x, map.spawn.y, map.spawn.z, map.spawn.yaw);
  controller.setColliders(built.colliders);
  controller.setWalkableSurfaces(built.walkables);
  controller.setInteractables(built.interactables);

  audio.startAmbience(map.theme);
  loadingEl.classList.add('hidden');
  populateMapGrid();
}

// --- Modals & UI Wiring ---
function toggleModal(id: string, show?: boolean): void {
  const el = document.getElementById(id)!;
  const shouldShow = show ?? el.classList.contains('hidden');
  if (shouldShow && document.pointerLockElement) {
    document.exitPointerLock();
  }
  el.classList.toggle('hidden', !shouldShow);
}

document.querySelectorAll('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = (btn as HTMLElement).dataset.close!;
    toggleModal(id, false);
  });
});

canvas.addEventListener('click', () => {
  const anyModalOpen = Array.from(document.querySelectorAll('.modal')).some(
    (m) => !m.classList.contains('hidden')
  );
  if (!anyModalOpen && !controller.isPointerLocked()) {
    controller.requestPointerLock();
    audio.startAmbience(currentMap.theme);
  }
});

let selectedTheme: ThemeId | 'all' = 'all';

function populateMapGrid(): void {
  const grid = document.getElementById('map-grid')!;
  grid.innerHTML = '';
  const list = selectedTheme === 'all' ? ALL_MAPS : ALL_MAPS.filter((m) => m.theme === selectedTheme);
  for (const m of list) {
    const card = document.createElement('div');
    card.className = `map-card${m.id === currentMap.id ? ' active' : ''}`;
    const isFlagship = m.id === 'mansion-blackwood-manor' || m.id === 'hospital-st-jude-ward' || m.id === 'bunker-sublevel-09' || m.id === 'hotel-grand-overlook';
    card.innerHTML = `
      <div class="map-tags">
        <span class="tag">${m.theme}</span>
        ${isFlagship ? '<span class="tag flagship">Flagship</span>' : ''}
        <span class="tag">${m.lightingProfile.replace(/_/g, ' ')}</span>
        <span class="tag">${m.difficulty}</span>
      </div>
      <h3>${m.name}</h3>
      <p>${m.subtitle} · ${m.rooms.length} Rooms</p>
    `;
    card.addEventListener('click', () => {
      toggleModal('modal-maps', false);
      void loadMap(m);
    });
    grid.appendChild(card);
  }
}

document.getElementById('theme-filters')!.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('.filter-btn') as HTMLElement | null;
  if (!btn) return;
  document.querySelectorAll('.filter-btn').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  selectedTheme = (btn.dataset.theme as ThemeId | 'all') ?? 'all';
  populateMapGrid();
});

document.getElementById('btn-maps')!.addEventListener('click', () => {
  populateMapGrid();
  toggleModal('modal-maps');
});

document.getElementById('btn-floorplan')!.addEventListener('click', () => {
  document.getElementById('fp-title')!.textContent = `${currentMap.name} — 2D Architectural Floor Plan`;
  toggleModal('modal-floorplan');
});

document.getElementById('btn-settings')!.addEventListener('click', () => toggleModal('modal-settings'));

document.getElementById('btn-audio')!.addEventListener('click', (e) => {
  const next = !audio.isMuted();
  audio.setMuted(next);
  (e.target as HTMLElement).textContent = `Audio: ${next ? 'Muted' : 'On'}`;
});

document.getElementById('btn-manifest')!.addEventListener('click', async () => {
  toggleModal('modal-manifest', true);
  const manifest = await assets.getManifest();
  document.getElementById('manifest-note')!.textContent =
    `${manifest.note} (${manifest.models.length} GLB models, ${manifest.textureSets.length} PBR texture sets)`;
  const tbody = document.getElementById('manifest-tbody')!;
  tbody.innerHTML = manifest.models
    .map(
      (m) => `
      <tr>
        <td><strong>${m.name}</strong></td>
        <td>${m.category}</td>
        <td><code>${m.filePath}</code></td>
        <td>${m.textures.join(', ')}</td>
        <td>${m.lod} (${m.triangles} tris)</td>
        <td>${m.license}</td>
      </tr>`
    )
    .join('');
});

document.getElementById('select-quality')!.addEventListener('change', (e) => {
  post.setQuality((e.target as HTMLSelectElement).value as QualityTier);
});
document.getElementById('chk-bloom')!.addEventListener('change', (e) => {
  post.setBloom((e.target as HTMLInputElement).checked);
});
document.getElementById('chk-flashlight')!.addEventListener('change', (e) => {
  const on = (e.target as HTMLInputElement).checked;
  controller.flashlightOn = on;
  controller.flashlight.visible = on;
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') {
    document.getElementById('fp-title')!.textContent = `${currentMap.name} — 2D Architectural Floor Plan`;
    toggleModal('modal-floorplan');
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  post.resize(window.innerWidth, window.innerHeight);
});

// --- Main Render Loop ---
let prevTime = performance.now();
let fpsAcc = 0;
let fpsFrames = 0;

function animate(now: number): void {
  requestAnimationFrame(animate);
  const dt = (now - prevTime) / 1000;
  prevTime = now;

  if (built) {
    const { speed, sprinting } = controller.update(dt);
    audio.updateFootsteps(dt, speed, sprinting, currentMap.theme);

    // Update HUD Stamina, Beam & Key Badges
    const stam = Math.round(controller.stamina);
    staminaBarEl.style.width = `${stam}%`;
    staminaPctEl.textContent = `${stam}%`;
    const beam = Math.round(controller.beamBattery);
    beamBarEl.style.width = `${beam}%`;
    beamPctEl.textContent = `${beam}%`;
    badgeCrouchEl.classList.toggle('active', controller.isCrouching);
    badgeRunEl.classList.toggle('active', sprinting && speed > 0.5);

    // Animate doors + auto-open unlocked doors when walking right up to them
    for (const d of built.animatedDoors) {
      const dfy = d.def.floorY ?? 0;
      const dx = camera.position.x - d.def.x;
      const dz = camera.position.z - d.def.z;
      const dy = Math.abs(camera.position.y - 1.68 - dfy);
      const distSq = dx * dx + dz * dz;
      if (!d.isOpen && !d.locked && dy < 1.2 && distSq < 2.25) {
        d.isOpen = true;
        d.targetAngle = Math.PI * 0.48;
        d.collider.active = false;
        audio.playDoorOpen(currentMap.theme === 'bunker');
      } else if (!d.isOpen && d.locked && d.def.requiredItem && inventory.has(d.def.requiredItem) && dy < 1.2 && distSq < 2.25) {
        d.locked = false;
        d.isOpen = true;
        d.targetAngle = Math.PI * 0.48;
        d.collider.active = false;
        audio.playDoorOpen(currentMap.theme === 'bunker');
        showToast(`Unlocked ${d.def.label} using ${d.def.requiredItem}`);
        if (d.def.isExit) {
          const secs = ((performance.now() - mapStartTime) / 1000).toFixed(1);
          openInspectModal(
            `ESCAPED: ${currentMap.name}`,
            `Congratulations! You unlocked the exit and escaped ${currentMap.name} in ${secs}s.`
          );
        }
      }
      d.currentAngle = THREE.MathUtils.lerp(d.currentAngle, d.targetAngle, Math.min(1, dt * 8));
      d.pivot.rotation.y = d.currentAngle;
    }

    // Animate flickering / pulsing lights
    const t = now * 0.001;
    for (const al of built.animatedLights) {
      if (al.flicker === 'subtle') {
        al.light.intensity = al.baseIntensity * (0.94 + Math.sin(t * 7 + al.phase) * 0.06);
      } else if (al.flicker === 'broken') {
        const s = Math.sin(t * 23 + al.phase) * Math.sin(t * 7.3 + al.phase);
        al.light.intensity = s > 0.35 ? al.baseIntensity * 0.15 : al.baseIntensity;
      } else if (al.flicker === 'emergency_pulse') {
        al.light.intensity = al.baseIntensity * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 3.2 + al.phase)));
      }
    }

    // Dust motes drift
    for (const pts of built.dustSystems) {
      pts.rotation.y += dt * 0.03;
    }

    // Curtains swaying gently in the wind
    for (let i = 0; i < built.animatedCurtains.length; i++) {
      built.animatedCurtains[i].rotation.z = Math.sin(t * 1.4 + i) * 0.025;
    }

    // Exterior rain / snow fall
    if (built.rainSystem) {
      const attr = built.rainSystem.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const fallSpeed = built.rainSystem.isSnow ? 1.8 : 14.0;
      for (let i = 1; i < arr.length; i += 3) {
        arr[i] -= fallSpeed * dt;
        if (arr[i] < 0) arr[i] = 16;
      }
      attr.needsUpdate = true;
    }

    // Sparks jitter
    for (const sp of built.sparkSystems) {
      sp.timer += dt;
      sp.points.visible = Math.sin(t * 19) > 0.72;
    }

    // Render 2D Minimap & Large Floor Plan if open
    const yaw = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y;
    renderFloorPlan(minimapCanvas, currentMap, camera.position.x, camera.position.z, yaw, inventory, false);
    if (!document.getElementById('modal-floorplan')!.classList.contains('hidden')) {
      renderFloorPlan(largeFpCanvas, currentMap, camera.position.x, camera.position.z, yaw, inventory, true);
    }

    post.render(now * 0.001);
  }

  fpsAcc += dt;
  fpsFrames++;
  if (fpsAcc >= 0.5) {
    const fps = Math.round(fpsFrames / fpsAcc);
    perfStatsEl.textContent = `FPS: ${fps} | Tris: ${renderer.info.render.triangles.toLocaleString()} | Calls: ${renderer.info.render.calls}`;
    fpsAcc = 0;
    fpsFrames = 0;
  }
}

void loadMap(ALL_MAPS[0]);
requestAnimationFrame(animate);
