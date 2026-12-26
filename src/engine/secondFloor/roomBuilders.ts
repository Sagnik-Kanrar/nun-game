import * as THREE from 'three';
import type { PowerLightEntry } from '../BasementBuilder';
import type { AABB2D, InteractableTarget } from '../FirstPersonController';
import type { SpatialAudio } from '../SpatialAudio';
import type { SecondFloorMaterials } from './materials';
import type { SecondFloorPuzzleState } from './puzzleState';

export interface SecondFloorCallbacks {
  onInspect: (title: string, text: string) => void;
  onPickupItem?: (itemId: string, itemName: string, description: string) => void;
  onPickupBattery?: (amount: number) => void;
  onStatusToast?: (msg: string) => void;
  onNoiseEvent?: (x: number, z: number, radius: number, floorY?: number) => void;
  hasItem?: (itemId: string) => boolean;
}

export interface SecondFloorBuildContext {
  scene: THREE.Scene;
  FY: number;
  mats: SecondFloorMaterials;
  colliders: AABB2D[];
  interactables: InteractableTarget[];
  powerLights: PowerLightEntry[];
  audio?: SpatialAudio;
  state: SecondFloorPuzzleState;
  callbacks: SecondFloorCallbacks;
  candleFlames: THREE.Mesh[];
  candleLights: THREE.PointLight[];
  swayingObjects: Array<{ obj: THREE.Object3D; baseRotZ: number; amp: number; speed: number; phase: number }>;
  dollHeads: Array<{ head: THREE.Object3D; worldPos: THREE.Vector3 }>;
  onUpdateCallbacks: Array<(t: number, dt: number) => void>;
}

// =====================================================================
// Shared Local Helpers
// =====================================================================

function addCandleCluster(
  ctx: SecondFloorBuildContext,
  x: number,
  y: number,
  z: number,
  count: number,
  withLight = true,
  lightColor = '#ffbd68',
  lightIntensity = 1.9,
  lightDistance = 8.5
): THREE.PointLight | null {
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    const dist = count === 1 ? 0 : 0.08 + (i % 2) * 0.04;
    const ch = 0.14 + (i % 3) * 0.06;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.031, ch, 8), ctx.mats.wax);
    body.position.set(x + Math.cos(ang) * dist, y + ch / 2, z + Math.sin(ang) * dist);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.065, 6), ctx.mats.flame);
    fl.position.set(x + Math.cos(ang) * dist, y + ch + 0.035, z + Math.sin(ang) * dist);
    ctx.scene.add(body, fl);
    ctx.candleFlames.push(fl);
  }
  if (withLight) {
    const cl = new THREE.PointLight(lightColor, lightIntensity, lightDistance, 1.45);
    cl.position.set(x, y + 0.34, z);
    ctx.scene.add(cl);
    ctx.candleLights.push(cl);
    return cl;
  }
  return null;
}

function addPortrait(
  ctx: SecondFloorBuildContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  tiltZ: number,
  variant: number,
  sx = 0.78,
  sy = 1.0
): THREE.Mesh {
  const mat = ctx.mats.portraits[variant % ctx.mats.portraits.length];
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, 0.04), mat);
  m.position.set(x, y, z);
  m.rotation.set(0, rotY, tiltZ);
  ctx.scene.add(m);
  return m;
}

function addCornerCobweb(
  ctx: SecondFloorBuildContext,
  x: number,
  y: number,
  z: number,
  rotY: number,
  size = 1.15
): void {
  const web = new THREE.Mesh(new THREE.PlaneGeometry(size, size), ctx.mats.cobweb);
  web.position.set(x, y, z);
  web.rotation.set(0, rotY, 0);
  ctx.scene.add(web);
}

function addCollider(
  ctx: SecondFloorBuildContext,
  id: string,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  minY = ctx.FY,
  maxY = ctx.FY + 2.2
): AABB2D {
  const col: AABB2D = { id, minX, maxX, minZ, maxZ, minY, maxY, active: true };
  ctx.colliders.push(col);
  return col;
}

// =====================================================================
// 1. HAUNTED LIBRARY & STAIR LANDING (`upper_landing`: x: -5..5, z: -7..1)
// =====================================================================

export function buildHauntedLibrary(ctx: SecondFloorBuildContext): void {
  const { scene, FY, mats, interactables, callbacks, state, audio } = ctx;

  // Grand Hall west-wall stair runner (x: -3.62, z: 5.5 -> 1.0)
  const stairRunner = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 5.75), mats.runner);
  stairRunner.position.set(-3.62, 1.84, 3.25);
  stairRunner.rotation.set(-Math.PI / 2 + Math.atan2(3.6, 4.49), 0, 0);
  scene.add(stairRunner);

  // Open-spindle Victorian balustrade overlooking stair arrival
  const balGroup = new THREE.Group();
  const balTop = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 2.0), mats.darkWood);
  balTop.position.set(-2.36, FY + 0.92, 0.0);
  const balBot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 2.0), mats.darkWood);
  balBot.position.set(-2.36, FY + 0.08, 0.0);
  balGroup.add(balTop, balBot);
  for (let bz = -0.9; bz <= 0.91; bz += 0.22) {
    const spindle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.84, 0.04), mats.darkWood);
    spindle.position.set(-2.36, FY + 0.5, bz);
    balGroup.add(spindle);
  }
  scene.add(balGroup);

  // Center corridor crimson runner across Upper Landing & Gallery Hall
  const hallRunner1 = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 7.6), mats.runner);
  hallRunner1.rotation.x = -Math.PI / 2;
  hallRunner1.position.set(0, FY + 0.012, -3.0);
  const hallRunner2 = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 7.6), mats.runner);
  hallRunner2.rotation.x = -Math.PI / 2;
  hallRunner2.position.set(0, FY + 0.012, -11.0);
  scene.add(hallRunner1, hallRunner2);

  // Moonlit Gothic window & volumetric light shaft opposite the west-wall stairs
  const winGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 2.2),
    new THREE.MeshBasicMaterial({ color: '#7ea6df' })
  );
  winGlow.position.set(-3.62, FY + 1.95, -6.86);
  const winMullionV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.24, 0.06), mats.darkWood);
  winMullionV.position.set(-3.62, FY + 1.95, -6.83);
  const winMullionH = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.06, 0.06), mats.darkWood);
  winMullionH.position.set(-3.62, FY + 1.95, -6.83);
  const landingMoon = new THREE.Mesh(
    new THREE.ConeGeometry(1.55, 4.5, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#7da5e8',
      transparent: true,
      opacity: 0.06,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );
  landingMoon.position.set(-3.62, FY + 1.3, -4.9);
  landingMoon.rotation.x = -0.95;
  scene.add(winGlow, winMullionV, winMullionH, landingMoon);

  // Gallery/Landing wall portraits flanking west & east walls
  addPortrait(ctx, -4.84, FY + 1.85, -1.6, Math.PI / 2, 0.08, 0);
  addPortrait(ctx, -4.84, FY + 1.75, -5.0, Math.PI / 2, -0.14, 1);
  addPortrait(ctx, 4.84, FY + 1.9, -1.5, -Math.PI / 2, -0.06, 2);

  // Two tall Gothic library bookshelves along the East Wing (clear of door_2f_nun_quarters at z=-3)
  const buildBookshelf = (id: string, x: number, z: number, withSecretBook: boolean) => {
    const shelf = new THREE.Group();
    shelf.position.set(x, FY, z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 2.75, 2.1), mats.mahogany);
    body.position.y = 1.375;
    shelf.add(body);
    // Crown cornice
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 2.22), mats.darkWood);
    cornice.position.y = 2.78;
    shelf.add(cornice);
    // Recessed shelf book spine panels facing west (-X)
    for (let row = 0; row < 4; row++) {
      const sy = 0.48 + row * 0.54;
      const spineRow = new THREE.Mesh(new THREE.PlaneGeometry(1.88, 0.42), mats.bookSpines);
      spineRow.position.set(-0.236, sy, 0);
      spineRow.rotation.y = -Math.PI / 2;
      shelf.add(spineRow);
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.04, 2.02), mats.darkWood);
      ledge.position.set(-0.02, sy - 0.23, 0);
      shelf.add(ledge);
    }
    scene.add(shelf);
    addCollider(ctx, id, x - 0.3, x + 0.3, z - 1.08, z + 1.08, FY, FY + 2.8);

    if (withSecretBook) {
      // Interactive loose crimson book protruding out from row 2
      const secretBook = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.3, 0.075),
        new THREE.MeshStandardMaterial({
          color: '#8e1f24',
          emissive: '#38090b',
          emissiveIntensity: 0.45,
          roughness: 0.55,
        })
      );
      secretBook.position.set(x - 0.28, FY + 1.35, z - 0.1);
      scene.add(secretBook);

      // Hidden sliding drawer beneath shelf revealed on pull
      const secretDrawer = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.55), mats.agedWood);
      secretDrawer.position.set(x - 0.12, FY + 0.22, z - 0.1);
      scene.add(secretDrawer);

      let drawerTargetX = x - 0.12;
      ctx.onUpdateCallbacks.push((_t, dt) => {
        secretDrawer.position.x = THREE.MathUtils.lerp(secretDrawer.position.x, drawerTargetX, Math.min(1, dt * 6));
      });

      const bookTarget: InteractableTarget = {
        id: 'lib_secret_book',
        kind: 'inspect',
        label: '[E] Pull Loose Crimson Tome',
        object: secretBook,
        worldPos: new THREE.Vector3(x - 0.35, FY + 1.35, z - 0.1),
        onInteract: () => {
          if (state.libraryBookPulled) {
            callbacks.onInspect(
              'HOLLOWED BOOKSHELF',
              'The brass spring latch behind the crimson tome has already released the lower drawer.'
            );
            return;
          }
          state.libraryBookPulled = true;
          secretBook.position.x = x - 0.16;
          drawerTargetX = x - 0.52;
          audio?.playDrawerOpen();
          callbacks.onNoiseEvent?.(x, z, 6.0, FY);
          callbacks.onPickupItem?.(
            'medical_cabinet_key',
            'Medical Cabinet Key',
            'A rusted surgical key hidden inside the Library bookshelf. Unlocks the Abandoned Medical Room cabinet.'
          );
          callbacks.onStatusToast?.('Hidden drawer clicked open — Found Medical Cabinet Key!');
          bookTarget.label = '[E] Inspect Empty Hollow';
        },
      };
      interactables.push(bookTarget);
    }
  };

  // North-east & South-east library shelves leaving doorway at z = -3 completely clear
  buildBookshelf('lib_shelf_ne', 4.55, -5.3, true);
  buildBookshelf('lib_shelf_se', 4.55, -0.7, false);

  // Library reading desk + green banker's lamp + Librarian's Note (east-center clear of walkway)
  const desk = new THREE.Group();
  desk.position.set(2.45, FY, -5.35);
  const dTop = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.07, 0.85), mats.mahogany);
  dTop.position.y = 0.78;
  desk.add(dTop);
  for (const lx of [-0.62, 0.62]) {
    for (const lz of [-0.34, 0.34]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.76, 0.08), mats.darkWood);
      leg.position.set(lx, 0.38, lz);
      desk.add(leg);
    }
  }
  // Classic green banker's desk lamp
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.04, 12), mats.brass);
  lampBase.position.set(-0.42, 0.835, -0.18);
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.32, 8), mats.brass);
  lampStem.position.set(-0.42, 1.0, -0.18);
  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.16, 0.12, 8),
    new THREE.MeshStandardMaterial({
      color: '#1b6b3e',
      emissive: '#144d2d',
      emissiveIntensity: 0.75,
      roughness: 0.32,
    })
  );
  lampShade.position.set(-0.42, 1.15, -0.14);
  desk.add(lampBase, lampStem, lampShade);
  scene.add(desk);
  addCollider(ctx, 'lib_reading_desk', 1.68, 3.22, -5.82, -4.88, FY, FY + 1.1);

  const deskLight = new THREE.PointLight('#9cf0b6', 1.9, 6.8, 1.5);
  deskLight.position.set(2.05, FY + 1.12, -5.45);
  scene.add(deskLight);
  ctx.powerLights.push({ light: deskLight, baseIntensity: 1.9, circuit: 'house', flicker: 'subtle', phase: 1.2 });

  // Scattered library books & Librarian's Note
  const noteMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.03, 0.24),
    new THREE.MeshStandardMaterial({ color: '#dcd2ba', roughness: 0.88 })
  );
  noteMesh.position.set(2.6, FY + 0.83, -5.25);
  noteMesh.rotation.y = 0.18;
  scene.add(noteMesh);
  interactables.push({
    id: 'lib_librarian_note',
    kind: 'inspect',
    label: '[E] Read Librarian’s Ledger',
    object: noteMesh,
    onInteract: () => {
      callbacks.onInspect(
        'LIBRARIAN’S TORN NOTE',
        '"The crimson volume on the northeast shelf releases the spring catch beneath it. Follow the keys through the Medical Room, the Children’s Bedroom, and the Master Bedroom — return the Chapel Chalice to unseal what Sister Madeline hid behind the Gallery wall."'
      );
    },
  });

  // Reading chair tucked slightly south of desk
  const chair = new THREE.Group();
  chair.position.set(2.45, FY, -4.45);
  chair.rotation.y = Math.PI + 0.25;
  const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.44), mats.darkWood);
  cSeat.position.y = 0.46;
  const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.54, 0.06), mats.darkWood);
  cBack.position.set(0, 0.76, -0.2);
  chair.add(cSeat, cBack);
  scene.add(chair);

  // Corner cobwebs
  addCornerCobweb(ctx, 4.65, FY + 2.95, -6.65, -Math.PI / 4, 1.15);
  addCornerCobweb(ctx, -4.65, FY + 2.95, -6.65, Math.PI / 4, 1.15);
}

// =====================================================================
// 2. ABANDONED MEDICAL ROOM (`2f_parlor`: x: -13..-5, z: -7..1)
// =====================================================================

export function buildMedicalRoom(ctx: SecondFloorBuildContext): void {
  const { scene, FY, mats, interactables, callbacks, state, audio } = ctx;

  // Center antique exam / surgical table with leather restraint straps
  const table = new THREE.Group();
  table.position.set(-9.0, FY, -3.0);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 1.95), mats.chrome);
  frame.position.y = 0.78;
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(0.78, 0.1, 1.88),
    new THREE.MeshStandardMaterial({ color: '#4c5450', roughness: 0.72 })
  );
  pad.position.y = 0.87;
  table.add(frame, pad);
  for (const lx of [-0.34, 0.34]) {
    for (const lz of [-0.84, 0.84]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.76, 8), mats.chrome);
      leg.position.set(lx, 0.38, lz);
      table.add(leg);
    }
  }
  // Leather restraint straps across pad
  const strapMat = new THREE.MeshStandardMaterial({ color: '#2b1b12', roughness: 0.88 });
  for (const sz of [-0.45, 0.45]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.025, 0.1), strapMat);
    strap.position.set(0, 0.93, sz);
    table.add(strap);
  }
  scene.add(table);
  addCollider(ctx, 'med_exam_table', -9.48, -8.52, -4.02, -1.98, FY, FY + 1.15);

  // Overhead flickering cold fluorescent surgical lamp
  const fluorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 1.35), mats.chrome);
  fluorHousing.position.set(-9.0, FY + 3.22, -3.0);
  const fluorTube = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.04, 1.26),
    new THREE.MeshStandardMaterial({ color: '#d8f6f2', emissive: '#a8e6e2', emissiveIntensity: 1.8 })
  );
  fluorTube.position.set(-9.0, FY + 3.17, -3.0);
  scene.add(fluorHousing, fluorTube);
  const medLight = new THREE.PointLight('#a8d8d2', 1.05, 9.5, 1.45);
  medLight.position.set(-9.0, FY + 2.85, -3.0);
  scene.add(medLight);
  ctx.powerLights.push({ light: medLight, baseIntensity: 1.05, circuit: 'house', flicker: 'broken', phase: 4.1 });

  // IV drip stand beside exam table
  const ivPole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 1.78, 8), mats.chrome);
  ivPole.position.set(-8.1, FY + 0.89, -3.65);
  const ivBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.04, 6), mats.darkIron);
  ivBase.position.set(-8.1, FY + 0.02, -3.65);
  const ivBag = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.22, 0.06),
    new THREE.MeshStandardMaterial({ color: '#cbd8d6', transparent: true, opacity: 0.72, roughness: 0.2 })
  );
  ivBag.position.set(-8.1, FY + 1.56, -3.65);
  scene.add(ivPole, ivBase, ivBag);

  // Rolling stainless surgical cart + Patient Chart
  const cart = new THREE.Group();
  cart.position.set(-7.15, FY, -1.85);
  for (const ty of [0.32, 0.78]) {
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.04, 0.48), mats.chrome);
    tray.position.y = ty;
    cart.add(tray);
  }
  for (const lx of [-0.35, 0.35]) {
    for (const lz of [-0.21, 0.21]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.78, 8), mats.chrome);
      leg.position.set(lx, 0.39, lz);
      cart.add(leg);
    }
  }
  scene.add(cart);
  addCollider(ctx, 'med_surgical_cart', -7.58, -6.72, -2.12, -1.58, FY, FY + 0.95);

  const chart = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.03, 0.34),
    new THREE.MeshStandardMaterial({ color: '#d6d4cc', roughness: 0.85 })
  );
  chart.position.set(-7.15, FY + 0.82, -1.85);
  chart.rotation.y = -0.3;
  scene.add(chart);
  interactables.push({
    id: 'med_patient_chart',
    kind: 'inspect',
    label: '[E] Read Patient Chart #14',
    object: chart,
    onInteract: () => {
      callbacks.onInspect(
        'PATIENT CHART — CASE #14',
        '"Subject exhibits severe sleepwalking toward the Children’s Bedroom. Her brass music key has been locked inside the wall-mounted medical cabinet for safekeeping. Key filed inside the Library."'
      );
    },
  });

  // Glowing X-Ray Lightbox mounted on the South Wall (clear of window on West Wall)
  const xrayFrame = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.82, 0.09), mats.darkIron);
  xrayFrame.position.set(-9.0, FY + 1.68, 0.85);
  const xrayScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 0.7), mats.xray);
  xrayScreen.position.set(-9.0, FY + 1.68, 0.79);
  xrayScreen.rotation.y = Math.PI;
  scene.add(xrayFrame, xrayScreen);
  const xrayGlow = new THREE.PointLight('#74b8cc', 1.35, 5.2, 1.6);
  xrayGlow.position.set(-9.0, FY + 1.68, 0.35);
  scene.add(xrayGlow);

  // Locked Glass-Front Medical Cabinet on West Wall north of window (-12.45, FY, -4.9)
  const cab = new THREE.Group();
  cab.position.set(-12.45, FY, -4.9);
  const cabBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 1.92, 1.15),
    new THREE.MeshStandardMaterial({ color: '#c4ccc8', metalness: 0.35, roughness: 0.55 })
  );
  cabBody.position.y = 0.96;
  const cabGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 1.05),
    new THREE.MeshStandardMaterial({
      color: '#9ec4c8',
      transparent: true,
      opacity: 0.34,
      metalness: 0.4,
      roughness: 0.12,
    })
  );
  cabGlass.position.set(0.285, 1.24, 0);
  cabGlass.rotation.y = Math.PI / 2;
  const cabCrossV = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.34, 0.08),
    new THREE.MeshStandardMaterial({ color: '#992222', roughness: 0.6 })
  );
  cabCrossV.position.set(0.29, 0.52, 0);
  const cabCrossH = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.08, 0.34),
    new THREE.MeshStandardMaterial({ color: '#992222', roughness: 0.6 })
  );
  cabCrossH.position.set(0.29, 0.52, 0);
  cab.add(cabBody, cabGlass, cabCrossV, cabCrossH);
  scene.add(cab);
  addCollider(ctx, 'med_locked_cabinet', -12.82, -12.08, -5.55, -4.25, FY, FY + 2.0);

  const cabTarget: InteractableTarget = {
    id: 'med_cabinet_interact',
    kind: 'inspect',
    label: '[E] Unlock Medical Cabinet (Needs Medical Cabinet Key)',
    object: cab,
    worldPos: new THREE.Vector3(-12.15, FY + 1.15, -4.9),
    onInteract: () => {
      if (state.medicalCabinetUnlocked) {
        callbacks.onInspect('MEDICAL CABINET', 'Glass vials shattered inside. The brass music key is already in your possession.');
        return;
      }
      if (callbacks.hasItem?.('Medical Cabinet Key')) {
        state.medicalCabinetUnlocked = true;
        cabGlass.visible = false;
        audio?.playDoorOpen(false);
        callbacks.onPickupItem?.(
          'child_music_key',
          "Child's Brass Music Key",
          'A delicate winding key found inside the Medical Cabinet. Fits the locked music box in the Children’s Bedroom.'
        );
        callbacks.onStatusToast?.("Unlocked Medical Cabinet — Found Child's Brass Music Key!");
        cabTarget.label = '[E] Inspect Empty Medical Cabinet';
      } else {
        audio?.playLockedRattle();
        callbacks.onStatusToast?.('Locked! Search the Haunted Library bookshelf for the Medical Cabinet Key.');
      }
    },
  };
  interactables.push(cabTarget);

  addCornerCobweb(ctx, -12.68, FY + 2.95, -6.68, Math.PI / 4, 1.1);
  addCornerCobweb(ctx, -5.32, FY + 2.95, 0.68, -Math.PI * 0.75, 1.0);
}

// =====================================================================
// 3. ABANDONED CHILDREN'S BEDROOM (`2f_nursery`: x: -13..-5, z: -15..-7)
// Note: Attic secret return ladder sits at (-12.55, FY, -10.8) — keep clear!
// =====================================================================

export function buildChildrensBedroom(ctx: SecondFloorBuildContext): void {
  const { scene, FY, mats, interactables, callbacks, state, audio } = ctx;

  // Custom wooden bunk bed against the west/north wall
  const bunk = new THREE.Group();
  bunk.position.set(-10.8, FY, -13.5);
  for (const bx of [-1.02, 1.02]) {
    for (const bz of [-0.48, 0.48]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.08, 0.1), mats.paleWood);
      post.position.set(bx, 1.04, bz);
      post.castShadow = true;
      bunk.add(post);
    }
  }
  for (const by of [0.38, 1.44]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.1, 0.98), mats.paleWood);
    frame.position.y = by;
    const mat = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.16, 0.88), mats.mattress);
    mat.position.y = by + 0.12;
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.08, 0.86), mats.blanket);
    blanket.position.set(0.32, by + 0.21, 0);
    blanket.rotation.y = by > 1 ? -0.05 : 0.08;
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.56), mats.pillow);
    pillow.position.set(-0.68, by + 0.24, 0);
    pillow.rotation.z = 0.08;
    bunk.add(frame, mat, blanket, pillow);
  }
  for (const lx of [0.42, 0.78]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.68, 0.05), mats.paleWood);
    rail.position.set(lx, 0.88, 0.54);
    bunk.add(rail);
  }
  for (let i = 0; i < 4; i++) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.04), mats.paleWood);
    rung.position.set(0.6, 0.4 + i * 0.36, 0.54);
    bunk.add(rung);
  }
  scene.add(bunk);
  addCollider(ctx, 'nursery_bunk', -11.9, -9.7, -14.1, -12.9, FY, FY + 2.2);

  // Child's eerie crayon drawings pinned to the north wall
  const d1 = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.72), mats.childDrawing);
  d1.position.set(-8.3, FY + 1.68, -14.85);
  d1.rotation.z = -0.06;
  const d2 = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.55), mats.childDrawing);
  d2.position.set(-7.55, FY + 1.45, -14.85);
  d2.rotation.z = 0.09;
  scene.add(d1, d2);

  // Round tarnished wall mirror above dresser
  const mirror = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), mats.crackedMirror);
  mirror.position.set(-6.5, FY + 1.75, -14.84);
  const mFrame = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.04, 8, 24), mats.darkWood);
  mFrame.position.set(-6.5, FY + 1.75, -14.83);
  scene.add(mirror, mFrame);

  // Dresser cabinet on north-east wall
  const dresser = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.82, 0.54), mats.paleWood);
  dresser.position.set(-6.5, FY + 0.41, -14.45);
  scene.add(dresser);
  addCollider(ctx, 'nursery_dresser', -7.18, -5.82, -14.78, -14.12, FY, FY + 1.0);

  // Round faded play rug + vintage ball + alphabet blocks
  const playRug = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), mats.ovalRug);
  playRug.rotation.x = -Math.PI / 2;
  playRug.position.set(-8.8, FY + 0.015, -10.8);
  scene.add(playRug);

  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 14, 12),
    new THREE.MeshStandardMaterial({ color: '#9c4e3e', roughness: 0.65 })
  );
  ball.position.set(-9.2, FY + 0.16, -11.4);
  scene.add(ball);

  const blockColors = ['#9c3c3c', '#3c6c7c', '#b59448', '#5c7c48'];
  for (let i = 0; i < 4; i++) {
    const blk = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.14),
      new THREE.MeshStandardMaterial({ color: blockColors[i], roughness: 0.78 })
    );
    blk.position.set(-8.5 + (i % 2) * 0.18, FY + 0.07 + (i === 3 ? 0.14 : 0), -10.5 + Math.floor(i / 2) * 0.18);
    blk.rotation.y = i * 0.42;
    scene.add(blk);
  }

  // Rocking wooden cradle slowly rocking on its own (sw corner away from ladder at z=-10.8)
  const cradle = new THREE.Group();
  cradle.position.set(-10.8, FY, -8.8);
  const cBox = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 1.02), mats.agedWood);
  cBox.position.y = 0.42;
  const cBlanket = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.62), mats.blanket);
  cBlanket.position.set(0, 0.6, 0.12);
  for (const rz of [-0.42, 0.42]) {
    const rocker = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 0.08), mats.darkWood);
    rocker.position.set(0, 0.04, rz);
    cradle.add(rocker);
  }
  cradle.add(cBox, cBlanket);
  scene.add(cradle);
  ctx.swayingObjects.push({ obj: cradle, baseRotZ: 0, amp: 0.065, speed: 1.4, phase: 0.4 });
  addCollider(ctx, 'nursery_cradle', -11.2, -10.4, -9.4, -8.2, FY, FY + 0.8);

  // Creepy porcelain doll perched on the lower bunk bed edge — head tracks player!
  const dollPos = new THREE.Vector3(-9.95, FY + 0.65, -13.15);
  const dollBody = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.28, 10),
    new THREE.MeshStandardMaterial({ color: '#8a7e72', roughness: 0.9 })
  );
  dollBody.position.set(dollPos.x, dollPos.y, dollPos.z);
  const dollHead = new THREE.Group();
  dollHead.position.set(dollPos.x, dollPos.y + 0.2, dollPos.z);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), mats.porcelain);
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#141212' });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), eyeMat);
  eyeL.position.set(-0.028, 0.015, 0.078);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), eyeMat);
  eyeR.position.set(0.028, 0.015, 0.078);
  dollHead.add(skull, eyeL, eyeR);
  scene.add(dollBody, dollHead);
  ctx.dollHeads.push({ head: dollHead, worldPos: dollHead.position });

  // Draped white cloth sheet covering table (moved slightly so attic return ladder stays completely open)
  const drape = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.92, 12), mats.sheet);
  drape.position.set(-11.8, FY + 0.46, -8.5);
  scene.add(drape);
  addCollider(ctx, 'nursery_drape', -12.35, -11.25, -9.05, -7.95, FY, FY + 1.0);

  // Tipped-over small wooden chair
  const tippedChair = new THREE.Group();
  tippedChair.position.set(-7.3, FY + 0.24, -10.2);
  tippedChair.rotation.set(1.35, 0.6, 0.25);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.42), mats.agedWood);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.05), mats.agedWood);
  back.position.set(0, 0.23, -0.18);
  tippedChair.add(seat, back);
  scene.add(tippedChair);

  // Interactive Music Box on dresser (requires Child's Brass Music Key -> yields Master Bedroom Key!)
  const musicBox = new THREE.Group();
  musicBox.position.set(-6.12, FY + 0.84, -14.42);
  const mbBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.22), mats.mahogany);
  mbBase.position.y = 0.07;
  const mbLid = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.22), mats.brass);
  mbLid.position.set(0, 0.155, -0.11);
  const mbLidPivot = new THREE.Group();
  mbLidPivot.position.set(0, 0.14, -0.11);
  mbLid.position.set(0, 0.015, 0.11);
  mbLidPivot.add(mbLid);
  musicBox.add(mbBase, mbLidPivot);
  scene.add(musicBox);

  let lidTargetAngle = 0;
  ctx.onUpdateCallbacks.push((_t, dt) => {
    mbLidPivot.rotation.x = THREE.MathUtils.lerp(mbLidPivot.rotation.x, lidTargetAngle, Math.min(1, dt * 6));
  });

  const mbTarget: InteractableTarget = {
    id: 'nursery_music_box',
    kind: 'inspect',
    label: "[E] Wind Music Box (Needs Child's Brass Music Key)",
    object: musicBox,
    worldPos: new THREE.Vector3(-6.12, FY + 0.96, -14.42),
    onInteract: () => {
      if (state.musicBoxOpened) {
        callbacks.onInspect('SILENT MUSIC BOX', 'The brass gears have snapped still. Inside the velvet lining lay the Master Bedroom Key.');
        return;
      }
      if (callbacks.hasItem?.("Child's Brass Music Key")) {
        state.musicBoxOpened = true;
        lidTargetAngle = -1.65;
        audio?.playCheckpointSave();
        callbacks.onPickupItem?.(
          'master_bedroom_key',
          'Master Bedroom Key',
          'An ornate skeleton key hidden beneath the music box tray. Unlocks the jewelry box in the Haunted Master Bedroom.'
        );
        callbacks.onStatusToast?.('Music box opened — Found Master Bedroom Key!');
        mbTarget.label = '[E] Inspect Silent Music Box';
      } else {
        audio?.playLockedRattle();
        callbacks.onStatusToast?.("Needs the Child's Brass Music Key from the Medical Room cabinet.");
      }
    },
  };
  interactables.push(mbTarget);

  // Child's Sketchbook clue next to music box
  const nurseryNote = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.03, 0.24),
    new THREE.MeshStandardMaterial({ color: '#d8ceb6', roughness: 0.85 })
  );
  nurseryNote.position.set(-6.75, FY + 0.835, -14.4);
  scene.add(nurseryNote);
  interactables.push({
    id: 'nursery_journal',
    kind: 'inspect',
    label: '[E] Read Child’s Sketchbook',
    object: nurseryNote,
    onInteract: () => {
      callbacks.onInspect(
        'NURSERY SKETCHBOOK',
        '"She watches us from the lower bunk when the music box stops playing. The west hatch ladder climbs back up to the Haunted Attic, and the brass winding key is locked inside the Medical Room next door."'
      );
    },
  });

  // Soft cool moonlit fill inside bedroom
  const nurseryMoon = new THREE.PointLight('#8ab0de', 1.4, 9.0, 1.5);
  nurseryMoon.position.set(-11.4, FY + 2.1, -11.2);
  scene.add(nurseryMoon);

  addCornerCobweb(ctx, -5.32, FY + 2.95, -14.68, -Math.PI * 0.25, 1.15);
}

// =====================================================================
// 4. HAUNTED MASTER BEDROOM (`upper_nun_quarters`: x: 5..13, z: -7..1)
// Existing props: four_poster_bed at (10.6, FY, -3), cabinet_antique at (12.1, FY, -0.2)
// =====================================================================

export function buildMasterBedroom(ctx: SecondFloorBuildContext): void {
  const { scene, FY, mats, interactables, callbacks, state, audio } = ctx;

  // Tall canopy poles & tattered sheer drapes framing existing four_poster_bed at (10.6, FY, -3)
  const canopyGroup = new THREE.Group();
  canopyGroup.position.set(10.6, FY, -3.0);
  for (const cx of [-0.96, 0.96]) {
    for (const cz of [-1.14, 1.14]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 2.55, 8), mats.mahogany);
      pole.position.set(cx, 1.275, cz);
      canopyGroup.add(pole);
    }
  }
  const topFrame = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.07, 2.38), mats.mahogany);
  topFrame.position.y = 2.52;
  canopyGroup.add(topFrame);
  for (const dx of [-0.98, 0.98]) {
    const drapePanel = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.1), mats.velvet);
    drapePanel.position.set(dx, 1.45, 0);
    drapePanel.rotation.y = Math.PI / 2;
    canopyGroup.add(drapePanel);
  }
  scene.add(canopyGroup);

  // Burgundy oval Victorian rug centered inside bedroom
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.8), mats.ovalRug);
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(7.6, FY + 0.015, -3.2);
  scene.add(rug);

  // Cracked marble fireplace along south wall (8.8, FY, 0.55) with dying ember glow
  const fp = new THREE.Group();
  fp.position.set(8.8, FY, 0.55);
  const fpBack = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.32, 0.56), mats.stone);
  fpBack.position.y = 0.66;
  const fpMantel = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.12, 0.68), mats.darkWood);
  fpMantel.position.y = 1.36;
  const hearthBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.68, 0.42),
    new THREE.MeshStandardMaterial({ color: '#141210', roughness: 0.95 })
  );
  hearthBox.position.set(0, 0.36, -0.14);
  const embers = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.1, 0.24),
    new THREE.MeshStandardMaterial({ color: '#42150a', emissive: '#ff4818', emissiveIntensity: 1.45 })
  );
  embers.position.set(0, 0.12, -0.14);
  fp.add(fpBack, fpMantel, hearthBox, embers);
  scene.add(fp);
  addCollider(ctx, 'master_fireplace', 7.82, 9.78, 0.2, 0.92, FY, FY + 1.5);

  const emberLight = new THREE.PointLight('#ff6a2c', 1.65, 6.2, 1.6);
  emberLight.position.set(8.8, FY + 0.45, 0.08);
  scene.add(emberLight);
  ctx.candleLights.push(emberLight);

  // Antique dressing vanity + cracked wall mirror along west-south edge (6.2, FY, -0.45)
  const vanity = new THREE.Group();
  vanity.position.set(6.2, FY, -0.45);
  const vTop = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.06, 0.54), mats.mahogany);
  vTop.position.y = 0.78;
  vanity.add(vTop);
  for (const lx of [-0.48, 0.48]) {
    for (const lz of [-0.2, 0.2]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.76, 0.05), mats.darkWood);
      leg.position.set(lx, 0.38, lz);
      vanity.add(leg);
    }
  }
  const vMirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.86, 0.05), mats.darkWood);
  vMirrorFrame.position.set(0, 1.24, 0.2);
  const vMirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.76), mats.crackedMirror);
  vMirrorGlass.position.set(0, 1.24, 0.17);
  vMirrorGlass.rotation.y = Math.PI;
  vanity.add(vMirrorFrame, vMirrorGlass);
  scene.add(vanity);
  addCollider(ctx, 'master_vanity', 5.6, 6.8, -0.78, -0.1, FY, FY + 1.1);

  // Bedside nightstand north of four-poster bed + candle + Locked Jewelry Box
  const nightstand = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.68, 0.52), mats.mahogany);
  nightstand.position.set(10.6, FY + 0.34, -4.65);
  scene.add(nightstand);
  addCollider(ctx, 'master_nightstand', 10.28, 10.92, -4.96, -4.34, FY, FY + 0.85);
  addCandleCluster(ctx, 10.42, FY + 0.68, -4.65, 2, true, '#ffbc62', 1.45, 6.5);

  const jewelryBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.22), mats.brass);
  jewelryBox.position.set(10.72, FY + 0.75, -4.65);
  scene.add(jewelryBox);

  const jTarget: InteractableTarget = {
    id: 'master_jewelry_box',
    kind: 'inspect',
    label: '[E] Unlock Velvet Jewelry Box (Needs Master Bedroom Key)',
    object: jewelryBox,
    worldPos: new THREE.Vector3(10.72, FY + 0.84, -4.65),
    onInteract: () => {
      if (state.jewelryBoxUnlocked) {
        callbacks.onInspect('EMPTY JEWELRY BOX', 'Only torn black lace remains inside. You took the Chapel Chalice Relic.');
        return;
      }
      if (callbacks.hasItem?.('Master Bedroom Key')) {
        state.jewelryBoxUnlocked = true;
        audio?.playCheckpointSave();
        callbacks.onPickupItem?.(
          'chapel_chalice',
          'Chapel Chalice Relic',
          'A heavy tarnished silver chalice engraved with Latin verses. Return it to the Gothic Chapel Altar.'
        );
        callbacks.onStatusToast?.('Unlocked Jewelry Box — Found Chapel Chalice Relic!');
        jTarget.label = '[E] Inspect Empty Jewelry Box';
      } else {
        audio?.playLockedRattle();
        callbacks.onStatusToast?.('Locked! Open the music box in the Children’s Bedroom for the Master Bedroom Key.');
      }
    },
  };
  interactables.push(jTarget);

  // Mother's Diary on vanity table
  const diary = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.04, 0.2),
    new THREE.MeshStandardMaterial({ color: '#5c1f24', roughness: 0.75 })
  );
  diary.position.set(6.2, FY + 0.83, -0.45);
  scene.add(diary);
  interactables.push({
    id: 'master_diary',
    kind: 'inspect',
    label: '[E] Read Mother’s Diary',
    object: diary,
    onInteract: () => {
      callbacks.onInspect(
        'MOTHER SUPERIOR’S DIARY',
        '"I locked the Chapel Chalice inside the bedside jewelry box after the midnight Mass turned sour. Should anyone return it to the Altar next door, the portrait seal in the Gallery will finally slide open."'
      );
    },
  });

  addPortrait(ctx, 12.84, FY + 1.85, -3.0, -Math.PI / 2, 0.06, 1, 0.9, 1.15);
  addCornerCobweb(ctx, 12.68, FY + 2.95, -6.68, -Math.PI / 4, 1.15);
}

// =====================================================================
// 5. GOTHIC HAUNTED CHAPEL (`2f_prayer_chapel`: x: 5..13, z: -15..-7)
// =====================================================================

export function buildGothicChapel(ctx: SecondFloorBuildContext, onUnsealSecretRoom: () => void): void {
  const { scene, FY, mats, interactables, callbacks, state, audio } = ctx;

  // Crimson & gold cross altar banner
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 2.3), mats.oratoryBanner);
  banner.position.set(9.0, FY + 2.15, -14.84);
  scene.add(banner);

  // Altar table + candlesticks
  const oratoryAltar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.98, 0.82), mats.darkWood);
  oratoryAltar.position.set(9.0, FY + 0.49, -13.6);
  scene.add(oratoryAltar);
  addCollider(ctx, 'oratory_altar', 7.85, 10.15, -14.08, -13.12, FY, FY + 1.2);
  addCandleCluster(ctx, 8.2, FY + 0.99, -13.6, 3, false);
  addCandleCluster(ctx, 9.8, FY + 0.99, -13.6, 3, true);

  // Placed silver chalice mesh (initially hidden until player returns the relic)
  const placedChalice = new THREE.Group();
  placedChalice.position.set(9.0, FY + 0.99, -13.82);
  const chStem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.075, 0.16, 10), mats.chrome);
  chStem.position.y = 0.08;
  const chCup = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.035, 0.15, 12), mats.chrome);
  chCup.position.y = 0.22;
  placedChalice.add(chStem, chCup);
  placedChalice.visible = false;
  scene.add(placedChalice);

  // Pedestal ring mark indicating where to place Chapel Chalice Relic
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.09, 0.125, 20),
    new THREE.MeshBasicMaterial({ color: '#c8a258', side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(9.0, FY + 0.995, -13.82);
  scene.add(ring);

  // Two standing wrought-iron floor candelabras flanking the altar
  for (const cx of [7.15, 10.85]) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.12, 8), mats.darkIron);
    base.position.set(cx, FY + 0.06, -13.6);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 1.55, 8), mats.darkIron);
    pole.position.set(cx, FY + 0.85, -13.6);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.04, 0.08, 8), mats.darkIron);
    cup.position.set(cx, FY + 1.62, -13.6);
    scene.add(base, pole, cup);
    addCandleCluster(ctx, cx, FY + 1.66, -13.6, 3, cx > 9);
  }

  // Two aged oak chapel pews
  for (const pz of [-11.3, -9.7]) {
    const pewSeat = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 0.48), mats.agedWood);
    pewSeat.position.set(9.0, FY + 0.46, pz);
    const pewBack = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.56, 0.08), mats.agedWood);
    pewBack.position.set(9.0, FY + 0.78, pz + 0.2);
    scene.add(pewSeat, pewBack);
  }
  addCollider(ctx, 'oratory_pew1', 7.35, 10.65, -11.58, -11.0, FY, FY + 1.1);
  addCollider(ctx, 'oratory_pew2', 7.35, 10.65, -9.98, -9.4, FY, FY + 1.1);

  // Carved stone baptismal font tucked near west-south chapel corner
  const fontPed = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.82, 8), mats.stone);
  fontPed.position.set(6.25, FY + 0.41, -8.35);
  const fontBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.16, 0.28, 12), mats.stone);
  fontBowl.position.set(6.25, FY + 0.92, -8.35);
  const fontWater = new THREE.Mesh(
    new THREE.CircleGeometry(0.28, 12),
    new THREE.MeshStandardMaterial({ color: '#1b2c32', roughness: 0.06, metalness: 0.7 })
  );
  fontWater.rotation.x = -Math.PI / 2;
  fontWater.position.set(6.25, FY + 1.04, -8.35);
  scene.add(fontPed, fontBowl, fontWater);
  addCollider(ctx, 'chapel_font', 5.85, 6.65, -8.75, -7.95, FY, FY + 1.15);

  // Swaying brass incense censer suspended from ceiling above center aisle
  const censerPivot = new THREE.Group();
  censerPivot.position.set(9.0, FY + 3.45, -11.0);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.15, 6), mats.darkIron);
  chain.position.y = -0.575;
  const censerBowl = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 1), mats.brass);
  censerBowl.position.y = -1.2;
  censerPivot.add(chain, censerBowl);
  scene.add(censerPivot);
  ctx.swayingObjects.push({ obj: censerPivot, baseRotZ: 0, amp: 0.09, speed: 0.85, phase: 1.7 });

  // Luminous Gothic Stained-Glass Lancet Window on East Wall + colorful light shaft
  const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 2.02), mats.stainedGlass);
  glassPane.position.set(12.82, FY + 1.9, -11.0);
  glassPane.rotation.y = -Math.PI / 2;
  scene.add(glassPane);
  const stainedShaft = new THREE.Mesh(
    new THREE.ConeGeometry(1.3, 4.2, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#5c84d6',
      transparent: true,
      opacity: 0.075,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );
  stainedShaft.position.set(10.85, FY + 1.25, -11.0);
  stainedShaft.rotation.z = -1.05;
  scene.add(stainedShaft);
  const glassLight = new THREE.PointLight('#6a8ede', 1.65, 7.5, 1.5);
  glassLight.position.set(12.0, FY + 1.9, -11.0);
  scene.add(glassLight);

  // Interactive Altar Relic Pedestal (unseals Evil Nun's Secret Room in 2F Gallery Hall!)
  const chaliceTarget: InteractableTarget = {
    id: 'chapel_chalice_pedestal',
    kind: 'inspect',
    label: '[E] Place Chapel Chalice Relic on Altar',
    object: oratoryAltar,
    worldPos: new THREE.Vector3(9.0, FY + 1.05, -13.82),
    onInteract: () => {
      if (state.chapelChalicePlaced) {
        callbacks.onInspect(
          'SEALED ALTAR',
          'The silver chalice glows faintly. Somewhere down the Gallery Hall, a heavy stone partition slid open into the ceiling.'
        );
        return;
      }
      if (callbacks.hasItem?.('Chapel Chalice Relic')) {
        state.chapelChalicePlaced = true;
        placedChalice.visible = true;
        onUnsealSecretRoom();
        audio?.playCheckpointSave();
        callbacks.onNoiseEvent?.(0, -12.2, 10.0, FY);
        callbacks.onStatusToast?.('Stone rumbles west! Evil Nun’s Secret Room in the Gallery Hall is now OPEN!');
        callbacks.onInspect(
          'THE SECRET SEAL BROKEN',
          'As the silver chalice settles onto the engraved ring, altar flames surge upward and hidden gears groan in the west Gallery Hall. A concealed portrait wall near the northwest alcove has slid open!'
        );
        chaliceTarget.label = '[E] Inspect Restored Chalice Altar';
      } else {
        callbacks.onStatusToast?.('Bring the Chapel Chalice Relic from the Master Bedroom jewelry box.');
      }
    },
  };
  interactables.push(chaliceTarget);

  // Sister Madeline's Confession
  const confessionNote = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.03, 0.26),
    new THREE.MeshStandardMaterial({ color: '#dcd2ba', roughness: 0.85 })
  );
  confessionNote.position.set(8.5, FY + 1.0, -13.48);
  scene.add(confessionNote);
  interactables.push({
    id: 'oratory_confession',
    kind: 'inspect',
    label: '[E] Read Sister Madeline’s Confession',
    object: confessionNote,
    onInteract: () => {
      callbacks.onInspect(
        'SISTER MADELINE’S CONFESSION',
        '"The ritual seal below the prison holds what we buried in the crypt. Take the Warden Key from the Bell Tower, forge the Sanctum Master Key inside the Hidden Laboratory, or uncover my private ledger behind the northwest Gallery portrait."'
      );
    },
  });

  addCornerCobweb(ctx, 12.68, FY + 2.95, -14.68, -Math.PI * 0.25, 1.2);
}

// =====================================================================
// 6. PORTRAIT GALLERY & EVIL NUN'S SECRET ROOM (`2f_gallery_hall`: x: -5..5, z: -15..-7)
// East-wall 2F->3F Attic stairs: x: 3.1..4.85, z: -11.6..-7.6
// Secret Room Alcove: x: -4.85..-1.25, z: -14.85..-12.2 (sliding portrait partition at z = -12.18)
// =====================================================================

export function buildNunSecretRoom(ctx: SecondFloorBuildContext): { unsealSecretRoom: () => void } {
  const { scene, FY, mats, interactables, callbacks, state, audio } = ctx;

  // Leaning & wall-hung haunted portraits
  addPortrait(ctx, -4.84, FY + 1.85, -8.8, Math.PI / 2, -0.1, 2);
  addPortrait(ctx, 4.84, FY + 1.8, -5.2, -Math.PI / 2, 0.11, 0);
  const leanFrame = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.96, 0.05), mats.portraits[1]);
  leanFrame.position.set(-4.68, FY + 0.48, -9.8);
  leanFrame.rotation.set(0, Math.PI / 2, -0.18);
  scene.add(leanFrame);

  // Side console table with glowing candles beside the 2F Gallery doorway
  const sideTable = new THREE.Group();
  sideTable.position.set(-1.75, FY, -7.55);
  const stTop = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.48), mats.darkWood);
  stTop.position.y = 0.78;
  sideTable.add(stTop);
  for (const lx of [-0.4, 0.4]) {
    for (const lz of [-0.18, 0.18]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.76, 0.06), mats.darkWood);
      leg.position.set(lx, 0.38, lz);
      sideTable.add(leg);
    }
  }
  scene.add(sideTable);
  addCandleCluster(ctx, -1.75, FY + 0.81, -7.55, 4, true);

  // Dim warm hallway ceiling bulb in Gallery Hallway
  const hallBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 10, 8),
    new THREE.MeshStandardMaterial({ color: '#ffd994', emissive: '#ffab44', emissiveIntensity: 2.0 })
  );
  hallBulb.position.set(0, FY + 3.12, -11.0);
  scene.add(hallBulb);
  const hallLight = new THREE.PointLight('#e8bd7e', 1.05, 10.5, 1.45);
  hallLight.position.set(0, FY + 2.95, -11.0);
  scene.add(hallLight);
  ctx.powerLights.push({ light: hallLight, baseIntensity: 1.05, circuit: 'house', flicker: 'broken', phase: 2.8 });

  // ------------------------------------------------------------------
  // EVIL NUN'S CONCEALED SECRET ROOM ALCOVE (x: -4.85..-1.25, z: -14.85..-12.2)
  // ------------------------------------------------------------------
  // Solid east partition wall framing the secret alcove (z: -14.85..-12.18 at x = -1.25)
  const eastPartition = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.48, 2.75), mats.darkWood);
  eastPartition.position.set(-1.25, FY + 1.74, -13.52);
  scene.add(eastPartition);
  addCollider(ctx, 'nun_secret_east_wall', -1.36, -1.14, -14.9, -12.12, FY, FY + 3.48);

  // Sliding vertical secret portrait wall at z = -12.18 (slides UP into ceiling pocket when unsealed)
  const slidingWallGroup = new THREE.Group();
  slidingWallGroup.position.set(-3.05, FY, -12.18);
  const panelMesh = new THREE.Mesh(new THREE.BoxGeometry(3.62, 2.85, 0.16), mats.darkWood);
  panelMesh.position.y = 1.425;
  slidingWallGroup.add(panelMesh);
  // Large ominous portrait mounted directly onto the sliding partition's south face
  const secretPortrait = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.85, 0.05), mats.portraits[0]);
  secretPortrait.position.set(0, 1.55, 0.1);
  slidingWallGroup.add(secretPortrait);
  // Upper transom beam above sliding doorway pocket
  const transom = new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.65, 0.22), mats.mahogany);
  transom.position.set(-3.05, FY + 3.18, -12.18);
  scene.add(slidingWallGroup, transom);

  const secretDoorCol = addCollider(ctx, 'nun_secret_sliding_door', -4.86, -1.22, -12.3, -12.06, FY, FY + 2.88);

  // Scratched tally-mark & confession wall inside the secret room
  const tally = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), mats.tallyWall);
  tally.position.set(-3.05, FY + 1.68, -14.82);
  scene.add(tally);

  // Hanging wrought-iron rosary cross on the east partition wall
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.92, 0.06), mats.darkIron);
  crossV.position.set(-1.38, FY + 1.82, -13.55);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.56), mats.darkIron);
  crossH.position.set(-1.38, FY + 2.02, -13.55);
  scene.add(crossV, crossH);

  // Sinister crimson ambient glow inside the concealed room
  const secretLight = new THREE.PointLight('#c43228', 0.85, 5.8, 1.55);
  secretLight.position.set(-3.05, FY + 2.2, -13.6);
  scene.add(secretLight);

  // Secret Ritual Desk + Crimson Candles + Sister Madeline's Secret Ledger
  const ritualDesk = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.82, 0.66), mats.mahogany);
  ritualDesk.position.set(-3.0, FY + 0.41, -14.15);
  scene.add(ritualDesk);
  addCollider(ctx, 'nun_secret_desk', -3.72, -2.28, -14.52, -13.78, FY, FY + 1.0);
  addCandleCluster(ctx, -3.45, FY + 0.82, -14.15, 2, false);
  addCandleCluster(ctx, -2.55, FY + 0.82, -14.15, 2, true, '#ff6a45', 1.35, 5.2);

  const ledger = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.05, 0.28),
    new THREE.MeshStandardMaterial({ color: '#421416', roughness: 0.72 })
  );
  ledger.position.set(-3.0, FY + 0.85, -14.12);
  scene.add(ledger);
  interactables.push({
    id: 'nun_secret_ledger',
    kind: 'inspect',
    label: '[E] Read Sister Madeline’s Secret Ledger',
    object: ledger,
    onInteract: () => {
      callbacks.onInspect(
        'SISTER MADELINE’S SECRET LEDGER',
        '"Three keys bind the Convent: the Warden Key sleeps in the Bell Tower, the generators beneath the Chapel keep the ward lights lit, and the final Attic Hatch opens once you collect the Sanctum Master Key from the Hidden Laboratory."'
      );
    },
  });

  // Reliquary Chest against west wall of Secret Room (-4.25, FY, -13.4)
  const chest = new THREE.Group();
  chest.position.set(-4.25, FY, -13.4);
  const cBody = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.46, 0.92), mats.darkWood);
  cBody.position.y = 0.23;
  const cBand = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.94), mats.brass);
  cBand.position.y = 0.46;
  chest.add(cBody, cBand);
  scene.add(chest);
  addCollider(ctx, 'nun_reliquary_chest', -4.6, -3.9, -13.9, -12.9, FY, FY + 0.65);

  const chestTarget: InteractableTarget = {
    id: 'nun_secret_chest',
    kind: 'inspect',
    label: '[E] Open Reliquary Chest',
    object: chest,
    worldPos: new THREE.Vector3(-4.25, FY + 0.56, -13.4),
    onInteract: () => {
      if (state.nunChestUnlocked) {
        callbacks.onInspect('OPENED RELIQUARY', 'Nothing left inside except ash and bent rosary beads.');
        return;
      }
      state.nunChestUnlocked = true;
      audio?.playBatteryPickup();
      callbacks.onPickupBattery?.(45);
      callbacks.onStatusToast?.('Opened Reliquary Chest — Restored +45% Flashlight Battery!');
      chestTarget.label = '[E] Inspect Empty Reliquary';
    },
  };
  interactables.push(chestTarget);

  // Subtle inspect prompt on the closed secret portrait so observant players get a hint
  const doorHint: InteractableTarget = {
    id: 'nun_secret_wall_hint',
    kind: 'inspect',
    label: '[E] Examine Strange Portrait Wall',
    object: secretPortrait,
    worldPos: new THREE.Vector3(-3.05, FY + 1.55, -12.0),
    onInteract: () => {
      if (state.nunSecretOpen) return;
      callbacks.onInspect(
        'FALSE PORTRAIT PARTITION',
        'A cold draft leaks beneath this oversized portrait frame, and faint vertical grooves are carved into the molding. It looks sealed by a counterweight connected to the Gothic Chapel Altar.'
      );
    },
  };
  interactables.push(doorHint);

  let targetSlideY = FY;
  ctx.onUpdateCallbacks.push((_t, dt) => {
    slidingWallGroup.position.y = THREE.MathUtils.lerp(slidingWallGroup.position.y, targetSlideY, Math.min(1, dt * 2.2));
  });

  const unsealSecretRoom = () => {
    if (state.nunSecretOpen) return;
    state.nunSecretOpen = true;
    targetSlideY = FY + 2.75;
    secretDoorCol.active = false;
    doorHint.label = '';
    const idx = interactables.indexOf(doorHint);
    if (idx !== -1) interactables.splice(idx, 1);
  };

  // ------------------------------------------------------------------
  // WALL-HUGGING 2F -> 3F ATTIC STAIRCASE (East wall of 2F Gallery Hall)
  // Matches walkable { minX: 3.1, maxX: 4.85, minZ: -11.6, maxZ: -7.6, yStart: 3.6, yEnd: 7.2, axis: 'z', dir: -1 }
  // ------------------------------------------------------------------
  const atticSteps = 14;
  const azStart = -7.6;
  const azEnd = -11.6;
  const aRun = azStart - azEnd;
  const aRise = 3.6;
  const ax = 3.98;
  for (let i = 0; i < atticSteps; i++) {
    const t = (i + 0.5) / atticSteps;
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(1.72, aRise / atticSteps + 0.08, aRun / atticSteps + 0.06),
      mats.agedWood
    );
    step.position.set(ax, FY + t * aRise - 0.04, azStart - t * aRun);
    step.castShadow = true;
    step.receiveShadow = true;
    scene.add(step);
  }
  const atticRail = new THREE.Mesh(
    new THREE.BoxGeometry(0.065, 0.065, Math.hypot(aRun, aRise) + 0.2),
    mats.darkIron
  );
  atticRail.position.set(3.16, FY + aRise / 2 + 0.88, (azStart + azEnd) / 2);
  atticRail.rotation.x = Math.atan2(aRise, aRun);
  scene.add(atticRail);

  addCornerCobweb(ctx, -4.68, FY + 2.95, -14.68, Math.PI / 4, 1.1);

  return { unsealSecretRoom };
}
