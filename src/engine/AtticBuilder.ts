import * as THREE from 'three';
import type { EscapeMapDef } from '../types/map';
import type { PowerLightEntry } from './BasementBuilder';
import type { AABB2D, InteractableTarget } from './FirstPersonController';
import type { SpatialAudio } from './SpatialAudio';

export interface AtticRuntime {
  update: (t: number, dt: number, playerPos: THREE.Vector3) => void;
}

export interface AtticCallbacks {
  onPickupItem: (itemId: string, itemName: string, description: string) => void;
  onPickupBattery?: (amount: number) => void;
  onInspect: (title: string, text: string) => void;
  onStatusToast: (msg: string) => void;
  onNoiseEvent?: (x: number, z: number, radius: number, floorY?: number) => void;
  onTeleportToFloor?: (x: number, floorY: number, z: number, yaw?: number) => void;
  hasItem: (itemName: string) => boolean;
}

const _tmpHead = new THREE.Vector3();

function makeCanvasTex(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  opts?: { repeat?: [number, number]; isColor?: boolean; maxAniso?: number }
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  draw(g, w, h);
  const tex = new THREE.CanvasTexture(c);
  if (opts?.repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  if (opts?.isColor !== false) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  if (opts?.maxAniso) tex.anisotropy = opts.maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createAgedTimberTex(
  baseHex: [number, number, number],
  planks: number,
  repeat: [number, number],
  maxAniso: number
): THREE.CanvasTexture {
  return makeCanvasTex(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = `rgb(${baseHex[0]}, ${baseHex[1]}, ${baseHex[2]})`;
      g.fillRect(0, 0, w, h);
      const pw = h / planks;
      let seed = 42 + planks * 17 + baseHex[0];
      const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < planks; i++) {
        const y0 = i * pw;
        const tone = 0.78 + rng() * 0.42;
        g.fillStyle = `rgb(${Math.round(baseHex[0] * tone)}, ${Math.round(baseHex[1] * tone)}, ${Math.round(
          baseHex[2] * tone
        )})`;
        g.fillRect(0, y0, w, pw - 2);
        // Wood grain streaks
        for (let s = 0; s < 14; s++) {
          const sy = y0 + rng() * (pw - 4);
          const alpha = 0.08 + rng() * 0.16;
          g.strokeStyle = rng() < 0.75 ? `rgba(14, 10, 7, ${alpha})` : `rgba(155, 138, 114, ${alpha * 0.45})`;
          g.lineWidth = 1 + rng() * 2;
          g.beginPath();
          g.moveTo(0, sy);
          g.bezierCurveTo(
            w * 0.3,
            sy + (rng() - 0.5) * 8,
            w * 0.7,
            sy + (rng() - 0.5) * 8,
            w,
            sy
          );
          g.stroke();
        }
        // Dark seam between planks
        g.fillStyle = 'rgba(8, 6, 4, 0.85)';
        g.fillRect(0, y0 + pw - 2.5, w, 2.5);
      }
      // Subtle soot / attic dust speckles
      for (let d = 0; d < 180; d++) {
        g.fillStyle = rng() < 0.5 ? 'rgba(130, 124, 110, 0.08)' : 'rgba(12, 10, 8, 0.12)';
        g.beginPath();
        g.arc(rng() * w, rng() * h, 2 + rng() * 14, 0, Math.PI * 2);
        g.fill();
      }
    },
    { repeat, isColor: true, maxAniso }
  );
}

function createCobwebSheetTex(): THREE.CanvasTexture {
  return makeCanvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const cx = 18;
    const cy = 18;
    g.strokeStyle = 'rgba(218, 222, 214, 0.52)';
    const angles = [0, 0.22, 0.46, 0.71, 0.98, 1.24, 1.54];
    for (const a of angles) {
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(a) * 245, cy + Math.sin(a) * 245);
      g.stroke();
    }
    for (let r = 24; r < 235; r += 22) {
      g.lineWidth = 1.1;
      for (let i = 1; i < angles.length; i++) {
        const a1 = angles[i - 1];
        const a2 = angles[i];
        const mid = (a1 + a2) * 0.5;
        g.beginPath();
        g.moveTo(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r);
        g.quadraticCurveTo(
          cx + Math.cos(mid) * r * 0.78,
          cy + Math.sin(mid) * r * 0.78,
          cx + Math.cos(a2) * r,
          cy + Math.sin(a2) * r
        );
        g.stroke();
      }
    }
    // Soft dusty veil trapped in corner silk
    const veil = g.createRadialGradient(cx, cy, 4, cx, cy, 170);
    veil.addColorStop(0, 'rgba(195, 198, 188, 0.28)');
    veil.addColorStop(0.55, 'rgba(180, 182, 174, 0.08)');
    veil.addColorStop(1, 'rgba(180, 182, 174, 0)');
    g.fillStyle = veil;
    g.fillRect(0, 0, w, h);
  });
}

function createSepiaPhotoTex(variant: number): THREE.CanvasTexture {
  return makeCanvasTex(256, 320, (g, w, h) => {
    // Carved dark wood frame border
    g.fillStyle = '#2a1d14';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#6c5538';
    g.lineWidth = 6;
    g.strokeRect(10, 10, w - 20, h - 20);
    // Aged sepia paper backing
    const bg = g.createRadialGradient(w / 2, h * 0.42, 10, w / 2, h * 0.5, 150);
    bg.addColorStop(0, '#9e8a6b');
    bg.addColorStop(0.65, '#594834');
    bg.addColorStop(1, '#261d14');
    g.fillStyle = bg;
    g.fillRect(22, 22, w - 44, h - 44);

    g.fillStyle = 'rgba(28, 20, 14, 0.85)';
    if (variant === 0) {
      // Three stiff Victorian silhouettes (one scratched out)
      for (const [fx, fy, sr] of [
        [w * 0.3, h * 0.48, 20],
        [w * 0.5, h * 0.41, 24],
        [w * 0.72, h * 0.5, 19],
      ]) {
        g.beginPath();
        g.ellipse(fx, fy + 62, sr * 1.45, 58, 0, Math.PI, Math.PI * 2);
        g.fill();
        g.beginPath();
        g.ellipse(fx, fy, sr * 0.85, sr * 1.05, 0, 0, Math.PI * 2);
        g.fill();
      }
      // Violent scratch marks over the center face
      g.strokeStyle = 'rgba(205, 188, 160, 0.75)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(w * 0.4, h * 0.34);
      g.lineTo(w * 0.62, h * 0.48);
      g.moveTo(w * 0.6, h * 0.33);
      g.lineTo(w * 0.4, h * 0.49);
      g.stroke();
    } else if (variant === 1) {
      // Old nun standing outside the convent attic window
      g.fillStyle = 'rgba(18, 14, 12, 0.9)';
      g.beginPath();
      g.moveTo(w * 0.5, h * 0.28);
      g.lineTo(w * 0.72, h * 0.86);
      g.lineTo(w * 0.28, h * 0.86);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(202, 184, 152, 0.62)';
      g.beginPath();
      g.ellipse(w * 0.5, h * 0.37, 20, 26, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#120d0a';
      g.fillRect(w * 0.43, h * 0.34, 5, 5);
      g.fillRect(w * 0.52, h * 0.34, 5, 5);
    } else {
      // Faded family house photograph with handwritten date
      g.fillStyle = 'rgba(30, 24, 18, 0.78)';
      g.fillRect(58, 128, 140, 96);
      g.beginPath();
      g.moveTo(42, 130);
      g.lineTo(128, 66);
      g.lineTo(214, 130);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(218, 198, 158, 0.58)';
      g.fillRect(118, 162, 20, 62);
      g.fillRect(78, 150, 24, 24);
      g.fillRect(154, 150, 24, 24);
      g.fillStyle = 'rgba(215, 200, 170, 0.75)';
      g.font = 'italic 18px serif';
      g.fillText('1897 — Attic Wing', 56, 262);
    }
    // Cracked crease across photo
    g.strokeStyle = 'rgba(220, 204, 178, 0.28)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(30, h * 0.68);
    g.lineTo(w - 30, h * 0.62);
    g.stroke();
  });
}

function createDiaryPageTex(): THREE.CanvasTexture {
  return makeCanvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#c8b896';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(72, 56, 38, 0.28)';
    g.lineWidth = 2;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = 'rgba(42, 30, 20, 0.85)';
    g.font = 'italic 17px serif';
    g.fillText('Nov 14 — The Attic', 24, 42);
    g.font = '14px serif';
    const lines = [
      'Key lies inside the',
      'footlocker under the',
      'west dormer beam.',
      'Open the locked',
      'corridor door & slide',
      'the great wardrobe',
      'before she climbs up.',
    ];
    lines.forEach((ln, idx) => {
      g.fillText(ln, 24, 76 + idx * 24);
    });
  });
}

/**
 * Builds an AAA haunted 3F attic integrated seamlessly into the existing mansion map:
 * - Sloping double-sided pitched wooden roofs, heavy ridge beam, rafters, collar ties & gable end infills
 * - Narrow wooden west corridor + hidden knee-wall compartment + sliding secret wardrobe passage
 * - Moonlit gable/dormer windows with volumetric shafts & shadow-casting cold moonlight
 * - Hanging swaying iron bird cages, broken rocking horse (animated), porcelain dolls (head-tracking),
 *   dusty crates/boxes, antique furniture, crooked sepia photos, cobwebs, scattered papers
 * - 3 interactive hinged wooden chests revealing keys/clues/batteries + Attic Diary + bidirectional escape hatch to 2F Nursery
 */
export function buildHauntedAttic(
  scene: THREE.Scene,
  map: EscapeMapDef,
  colliders: AABB2D[],
  interactables: InteractableTarget[],
  powerLights: PowerLightEntry[],
  audio: SpatialAudio,
  maxAnisotropy: number,
  callbacks: AtticCallbacks
): AtticRuntime | null {
  if (!map.rooms.some((r) => r.id === 'attic' && r.skipCeiling)) return null;

  const FY = 7.2;

  // Shared high-craft PBR materials (distinct roughness & metalness across adjacent parts)
  const roofTex = createAgedTimberTex([66, 48, 34], 6, [3, 2], maxAnisotropy);
  const beamTex = createAgedTimberTex([42, 30, 21], 3, [2, 1], maxAnisotropy);
  const darkWoodTex = createAgedTimberTex([54, 38, 26], 5, [1, 1], maxAnisotropy);
  const crateTex = createAgedTimberTex([96, 74, 52], 4, [1, 1], maxAnisotropy);
  const cobwebTex = createCobwebSheetTex();
  const diaryTex = createDiaryPageTex();
  const photoTexs = [0, 1, 2].map((i) => createSepiaPhotoTex(i));

  const roofMat = new THREE.MeshStandardMaterial({
    map: roofTex,
    roughness: 0.9,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const beamMat = new THREE.MeshStandardMaterial({
    map: beamTex,
    roughness: 0.86,
    metalness: 0.05,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    map: darkWoodTex,
    roughness: 0.72,
    metalness: 0.08,
  });
  const oldCabinetMat = new THREE.MeshStandardMaterial({
    color: '#3a281c',
    roughness: 0.58,
    metalness: 0.12,
  });
  const crateMat = new THREE.MeshStandardMaterial({
    map: crateTex,
    roughness: 0.92,
    metalness: 0.02,
  });
  const cardboardMat = new THREE.MeshStandardMaterial({
    color: '#7a6347',
    roughness: 0.96,
    metalness: 0.0,
  });
  const tapeMat = new THREE.MeshStandardMaterial({
    color: '#9c8a66',
    roughness: 0.78,
  });
  const sheetMat = new THREE.MeshStandardMaterial({
    color: '#9c9788',
    roughness: 0.95,
    side: THREE.DoubleSide,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#2b2824',
    roughness: 0.52,
    metalness: 0.78,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#b89446',
    roughness: 0.34,
    metalness: 0.88,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: '#462c1e',
    roughness: 0.62,
    metalness: 0.08,
  });
  const porcelainMat = new THREE.MeshStandardMaterial({
    color: '#d4ccc0',
    roughness: 0.24,
    metalness: 0.05,
  });
  const laceMat = new THREE.MeshStandardMaterial({
    color: '#6e645c',
    roughness: 0.94,
  });
  const cobwebMat = new THREE.MeshStandardMaterial({
    map: cobwebTex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    side: THREE.DoubleSide,
    roughness: 1,
  });
  const paperMat = new THREE.MeshStandardMaterial({
    color: '#b9aa8e',
    roughness: 0.94,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const moonGlassMat = new THREE.MeshBasicMaterial({ color: '#9fc0f5' });
  const moonBeamMat = new THREE.MeshBasicMaterial({
    color: '#7da5e8',
    transparent: true,
    opacity: 0.075,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  // Animated handles
  const swayingCages: Array<{ group: THREE.Group; phase: number; amp: number }> = [];
  const dollHeads: Array<{ head: THREE.Group; baseYaw: number; worldPos: THREE.Vector3 }> = [];
  const chestLids: Array<{ pivot: THREE.Group; targetAngle: number; currentAngle: number }> = [];
  const candleFlames: THREE.Mesh[] = [];
  const candleLights: THREE.PointLight[] = [];
  const dustSystems: THREE.Points[] = [];
  let rockingHorse: THREE.Group | null = null;

  // Slide state for hidden wall compartment & secret wardrobe
  let panelMesh: THREE.Group | null = null;
  let panelOpen = false;
  let panelProgress = 0;

  let secretWardrobe: THREE.Group | null = null;
  let secretWardrobeOpen = false;
  let wardrobeProgress = 0;
  let wardrobeCollider: AABB2D | null = null;

  let hatchPivot: THREE.Group | null = null;
  let hatchOpen = false;
  let hatchAngle = 0;

  // Helper: Grounded composite gabled roof along either 'z' (ridge runs N-S) or 'x' (ridge runs E-W)
  const buildPitchedRoof = (
    cx: number,
    cz: number,
    width: number,
    depth: number,
    eaveY: number,
    ridgeY: number,
    ridgeAlong: 'z' | 'x',
    rafterSpacing: number
  ) => {
    const halfSpan = (ridgeAlong === 'z' ? width : depth) / 2;
    const len = ridgeAlong === 'z' ? depth : width;
    const rise = ridgeY - eaveY;
    const slopeLen = Math.hypot(halfSpan, rise) + 0.14;
    const slopeAngle = Math.atan2(rise, halfSpan);

    // Two roof sheathing slopes meeting cleanly at the ridge apex
    for (const side of [-1, 1]) {
      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(ridgeAlong === 'z' ? slopeLen : len + 0.12, ridgeAlong === 'z' ? len + 0.12 : slopeLen),
        roofMat
      );
      if (ridgeAlong === 'z') {
        plane.position.set(cx + side * halfSpan * 0.5, (eaveY + ridgeY) * 0.5, cz);
        plane.rotation.set(-Math.PI / 2, side * slopeAngle, 0);
      } else {
        plane.position.set(cx, (eaveY + ridgeY) * 0.5, cz + side * halfSpan * 0.5);
        plane.rotation.set(-Math.PI / 2 + side * slopeAngle, 0, 0);
      }
      plane.receiveShadow = true;
      scene.add(plane);
    }

    // Solid gable end wall triangles sealing both ends of the pitched roof
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-halfSpan - 0.05, 0);
    gableShape.lineTo(halfSpan + 0.05, 0);
    gableShape.lineTo(0, rise + 0.06);
    gableShape.closePath();
    const gableGeo = new THREE.ShapeGeometry(gableShape);
    for (const endSide of [-1, 1]) {
      const gMesh = new THREE.Mesh(gableGeo, roofMat);
      if (ridgeAlong === 'z') {
        gMesh.position.set(cx, eaveY, cz + endSide * (len * 0.5 - 0.05));
      } else {
        gMesh.position.set(cx + endSide * (len * 0.5 - 0.05), eaveY, cz);
        gMesh.rotation.y = Math.PI / 2;
      }
      gMesh.receiveShadow = true;
      scene.add(gMesh);
    }

    // Heavy exposed central ridge beam
    const ridgeGeo =
      ridgeAlong === 'z'
        ? new THREE.BoxGeometry(0.24, 0.28, len + 0.16)
        : new THREE.BoxGeometry(len + 0.16, 0.28, 0.24);
    const ridgeBeam = new THREE.Mesh(ridgeGeo, beamMat);
    ridgeBeam.position.set(cx, ridgeY - 0.1, cz);
    ridgeBeam.castShadow = true;
    ridgeBeam.receiveShadow = true;
    scene.add(ridgeBeam);

    // Repeating exposed rafters, collar ties & angled eave knee braces
    const rafterCount = Math.max(2, Math.floor(len / rafterSpacing));
    for (let i = 0; i <= rafterCount; i++) {
      const along = -len * 0.5 + (len * i) / rafterCount;
      for (const side of [-1, 1]) {
        const rMesh = new THREE.Mesh(
          ridgeAlong === 'z'
            ? new THREE.BoxGeometry(slopeLen, 0.18, 0.15)
            : new THREE.BoxGeometry(0.15, 0.18, slopeLen),
          beamMat
        );
        if (ridgeAlong === 'z') {
          rMesh.position.set(cx + side * halfSpan * 0.5, (eaveY + ridgeY) * 0.5 - 0.06, cz + along);
          rMesh.rotation.z = -side * slopeAngle;
        } else {
          rMesh.position.set(cx + along, (eaveY + ridgeY) * 0.5 - 0.06, cz + side * halfSpan * 0.5);
          rMesh.rotation.x = side * slopeAngle;
        }
        rMesh.castShadow = true;
        scene.add(rMesh);
      }
      // Horizontal collar tie spanning mid-slope
      const tieY = eaveY + rise * 0.54;
      const tieSpan = halfSpan * (1 - 0.54) * 2 + 0.1;
      const collar = new THREE.Mesh(
        ridgeAlong === 'z'
          ? new THREE.BoxGeometry(tieSpan, 0.13, 0.14)
          : new THREE.BoxGeometry(0.14, 0.13, tieSpan),
        beamMat
      );
      collar.position.set(
        ridgeAlong === 'z' ? cx : cx + along,
        tieY,
        ridgeAlong === 'z' ? cz + along : cz
      );
      collar.castShadow = true;
      scene.add(collar);
    }

    // Wall-top beam plates to seal lower roof eaves cleanly against room walls
    for (const side of [-1, 1]) {
      const plate = new THREE.Mesh(
        ridgeAlong === 'z'
          ? new THREE.BoxGeometry(0.28, 0.22, len + 0.1)
          : new THREE.BoxGeometry(len + 0.1, 0.22, 0.28),
        beamMat
      );
      plate.position.set(
        ridgeAlong === 'z' ? cx + side * (halfSpan - 0.08) : cx,
        eaveY,
        ridgeAlong === 'z' ? cz : cz + side * (halfSpan - 0.08)
      );
      scene.add(plate);
    }
  };

  // Helper: Small moonlit gable / attic window with muntins & volumetric beam
  const addMoonWindow = (
    x: number,
    y: number,
    z: number,
    rotY: number,
    radiusOrW: number,
    height: number | null,
    beamTargetOffset: [number, number, number]
  ) => {
    const winG = new THREE.Group();
    winG.position.set(x, y, z);
    winG.rotation.y = rotY;
    if (height === null) {
      const glass = new THREE.Mesh(new THREE.CircleGeometry(radiusOrW, 18), moonGlassMat);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radiusOrW + 0.04, 0.055, 8, 20), beamMat);
      const barH = new THREE.Mesh(new THREE.BoxGeometry(radiusOrW * 2.02, 0.045, 0.06), beamMat);
      const barV = new THREE.Mesh(new THREE.BoxGeometry(0.045, radiusOrW * 2.02, 0.06), beamMat);
      winG.add(glass, ring, barH, barV);
    } else {
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(radiusOrW, height), moonGlassMat);
      const frameT = new THREE.Mesh(new THREE.BoxGeometry(radiusOrW + 0.14, 0.07, 0.09), beamMat);
      frameT.position.y = height / 2 + 0.03;
      const frameB = frameT.clone();
      frameB.position.y = -height / 2 - 0.03;
      const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.07, height + 0.12, 0.09), beamMat);
      frameL.position.x = -radiusOrW / 2 - 0.03;
      const frameR = frameL.clone();
      frameR.position.x = radiusOrW / 2 + 0.03;
      const barV = new THREE.Mesh(new THREE.BoxGeometry(0.04, height, 0.07), beamMat);
      const barH = new THREE.Mesh(new THREE.BoxGeometry(radiusOrW, 0.04, 0.07), beamMat);
      winG.add(glass, frameT, frameB, frameL, frameR, barV, barH);
    }
    scene.add(winG);

    // Volumetric cold moonlight shaft angling inward across dust
    const shaft = new THREE.Mesh(new THREE.ConeGeometry(1.15, 5.2, 12, 1, true), moonBeamMat);
    const dest = new THREE.Vector3(
      x + beamTargetOffset[0],
      y + beamTargetOffset[1],
      z + beamTargetOffset[2]
    );
    const mid = new THREE.Vector3(x, y, z).lerp(dest, 0.48);
    shaft.position.copy(mid);
    shaft.lookAt(dest);
    shaft.rotateX(-Math.PI / 2);
    scene.add(shaft);
  };

  // Helper: Composite hanging iron bird cage suspended by chain from ceiling beam
  const addHangingBirdCage = (x: number, ceilingY: number, z: number, chainLen: number, phase: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, ceilingY, z);

    // Iron chain links
    const links = Math.max(3, Math.floor(chainLen / 0.14));
    for (let i = 0; i < links; i++) {
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.008, 6, 8), ironMat);
      link.position.y = -0.08 - i * 0.14;
      link.rotation.y = (i % 2) * (Math.PI / 2);
      pivot.add(link);
    }

    const cageY = -chainLen - 0.34;
    const cage = new THREE.Group();
    cage.position.y = cageY;

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.055, 14), ironMat);
    base.position.y = -0.22;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.015, 6, 16), ironMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.08;
    const domeRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.012, 6, 12), ironMat);
    domeRing.rotation.x = Math.PI / 2;
    domeRing.position.y = 0.25;
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 10), ironMat);
    hook.position.y = 0.34;
    cage.add(base, rim, domeRing, hook);

    // Vertical iron bars + ajar cage door
    for (let b = 0; b < 8; b++) {
      const ang = (b / 8) * Math.PI * 2;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.32, 5), ironMat);
      bar.position.set(Math.cos(ang) * 0.225, -0.06, Math.sin(ang) * 0.225);
      cage.add(bar);
      const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.24, 5), ironMat);
      topBar.position.set(Math.cos(ang) * 0.16, 0.18, Math.sin(ang) * 0.16);
      topBar.rotation.z = -Math.cos(ang) * 0.56;
      topBar.rotation.x = Math.sin(ang) * 0.56;
      cage.add(topBar);
    }
    const ajarDoor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.012), ironMat);
    ajarDoor.position.set(0.27, -0.04, 0.06);
    ajarDoor.rotation.y = 0.85;
    const perch = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.38, 6), darkWoodMat);
    perch.rotation.z = Math.PI / 2;
    perch.position.y = -0.06;
    cage.add(ajarDoor, perch);

    pivot.add(cage);
    scene.add(pivot);
    swayingCages.push({ group: pivot, phase, amp: 0.055 + (phase % 0.03) });
  };

  // Helper: Composite creepy Victorian porcelain doll with head tracking
  const addCreepyDoll = (x: number, y: number, z: number, rotY: number) => {
    const doll = new THREE.Group();
    doll.position.set(x, y, z);
    doll.rotation.y = rotY;

    // Seated lace dress cone torso + arms + dangling legs
    const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 12), laceMat);
    skirt.position.y = 0.14;
    const bodice = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.088, 0.16, 10), laceMat);
    bodice.position.y = 0.28;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.016, 6, 12), porcelainMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.34;
    doll.add(skirt, bodice, collar);

    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.22, 8), porcelainMat);
      leg.position.set(s * 0.058, 0.045, 0.12);
      leg.rotation.x = Math.PI / 2 - 0.18;
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.038, 0.068), leatherMat);
      shoe.position.set(s * 0.058, 0.028, 0.23);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.18, 7), porcelainMat);
      arm.position.set(s * 0.095, 0.24, 0.05);
      arm.rotation.set(-0.6, 0, s * 0.35);
      doll.add(leg, shoe, arm);
    }

    // Trackable porcelain head with hollow glass-black eyes & cracked cheek
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.42, 0.01);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 14), porcelainMat);
    skull.scale.set(0.95, 1.06, 0.96);
    const bonnet = new THREE.Mesh(new THREE.SphereGeometry(0.098, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), laceMat);
    bonnet.position.set(0, 0.018, -0.016);
    bonnet.rotation.x = -0.35;
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#0b0909' });
    const lEye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), eyeMat);
    lEye.position.set(-0.03, 0.012, 0.078);
    const rEye = lEye.clone();
    rEye.position.x = 0.03;
    const crack = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.062, 0.008), ironMat);
    crack.position.set(0.044, -0.02, 0.076);
    crack.rotation.z = -0.32;
    headPivot.add(skull, bonnet, lEye, rEye, crack);
    doll.add(headPivot);

    scene.add(doll);
    dollHeads.push({ head: headPivot, baseYaw: rotY, worldPos: new THREE.Vector3(x, y + 0.42, z) });
  };

  // Helper: Stacked dusty crates & taped storage boxes
  const addDustyBoxStack = (
    x: number,
    y: number,
    z: number,
    variant: 'crate' | 'cardboard' | 'mixed',
    rotY = 0,
    colliderId?: string
  ) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const baseMat = variant === 'cardboard' ? cardboardMat : crateMat;
    const bottom = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.58, 0.64), baseMat);
    bottom.position.y = 0.29;
    bottom.castShadow = true;
    bottom.receiveShadow = true;
    g.add(bottom);
    if (variant === 'cardboard') {
      const tape = new THREE.Mesh(new THREE.BoxGeometry(0.77, 0.045, 0.09), tapeMat);
      tape.position.y = 0.58;
      g.add(tape);
    } else {
      for (const sy of [0.1, 0.48]) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.79, 0.07, 0.67), darkWoodMat);
        slat.position.y = sy;
        g.add(slat);
      }
    }
    // Top crooked box
    const topMat = variant === 'mixed' ? cardboardMat : baseMat;
    const topBox = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.42, 0.46), topMat);
    topBox.position.set(0.04, 0.79, -0.02);
    topBox.rotation.y = 0.22;
    topBox.castShadow = true;
    g.add(topBox);
    scene.add(g);

    if (colliderId) {
      colliders.push({
        id: colliderId,
        minX: x - 0.44,
        maxX: x + 0.44,
        minZ: z - 0.4,
        maxZ: z + 0.4,
        minY: y,
        maxY: y + 1.3,
        active: true,
      });
    }
    return g;
  };

  // Helper: Crooked sepia photograph frame
  const addPhoto = (x: number, y: number, z: number, rotY: number, tiltZ: number, variant: number, sx = 0.58, sy = 0.74) => {
    const p = new THREE.Mesh(
      new THREE.BoxGeometry(sx, sy, 0.035),
      new THREE.MeshStandardMaterial({ map: photoTexs[variant % photoTexs.length], roughness: 0.52 })
    );
    p.position.set(x, y, z);
    p.rotation.set(0, rotY, tiltZ);
    scene.add(p);
  };

  // Helper: Hinged iron-bound wooden chest with optional lock & hidden interior item
  const addInteractiveChest = (opts: {
    id: string;
    x: number;
    y: number;
    z: number;
    rotY: number;
    label: string;
    requiredItem?: string;
    rewardType: 'key' | 'battery' | 'note';
    rewardName: string;
    rewardDesc: string;
  }) => {
    const chest = new THREE.Group();
    chest.position.set(opts.x, opts.y, opts.z);
    chest.rotation.y = opts.rotY;

    // Grounded chest base
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.46, 0.56), oldCabinetMat);
    base.position.y = 0.23;
    base.castShadow = true;
    base.receiveShadow = true;
    chest.add(base);
    // Iron straps & padlock plate
    for (const bx of [-0.34, 0.34]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.48, 0.58), ironMat);
      band.position.set(bx, 0.24, 0);
      chest.add(band);
    }
    const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.03), brassMat);
    lockPlate.position.set(0, 0.32, 0.295);
    chest.add(lockPlate);

    // Hinged lid pivoting from the rear edge
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.46, -0.28);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.12, 0.58), darkWoodMat);
    lid.position.set(0, 0.06, 0.28);
    lid.castShadow = true;
    const lidDome = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.92, 10, 1, false, 0, Math.PI), darkWoodMat);
    lidDome.rotation.z = Math.PI / 2;
    lidDome.rotation.y = Math.PI / 2;
    lidDome.position.set(0, 0.11, 0.28);
    lidPivot.add(lid, lidDome);
    chest.add(lidPivot);

    // Reward object hidden inside until lid swings open
    const rewardObj = new THREE.Group();
    rewardObj.position.set(0, 0.52, 0);
    rewardObj.visible = false;
    const glowMat = new THREE.MeshStandardMaterial({
      color: opts.rewardType === 'battery' ? '#38bdf8' : '#e6be6a',
      emissive: opts.rewardType === 'battery' ? '#0284c7' : '#d99a26',
      emissiveIntensity: 1.4,
      metalness: 0.78,
      roughness: 0.25,
    });
    if (opts.rewardType === 'key') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 8), glowMat);
      shaft.rotation.z = Math.PI / 2;
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 8, 14), glowMat);
      bow.position.x = -0.15;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, 0.02), glowMat);
      tooth.position.set(0.11, -0.032, 0);
      rewardObj.add(shaft, bow, tooth);
    } else if (opts.rewardType === 'battery') {
      const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.2, 12), glowMat);
      rewardObj.add(cell);
    } else {
      const scroll = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.22), paperMat);
      rewardObj.add(scroll);
    }
    const innerGlow = new THREE.PointLight(opts.rewardType === 'battery' ? '#38bdf8' : '#ffd278', 0, 2.8, 2);
    innerGlow.position.set(0, 0.18, 0);
    rewardObj.add(innerGlow);
    chest.add(rewardObj);

    scene.add(chest);
    colliders.push({
      id: `collider_${opts.id}`,
      minX: opts.x - 0.5,
      maxX: opts.x + 0.5,
      minZ: opts.z - 0.36,
      maxZ: opts.z + 0.36,
      minY: opts.y,
      maxY: opts.y + 0.72,
      active: true,
    });

    const lidState = { pivot: lidPivot, targetAngle: 0, currentAngle: 0 };
    chestLids.push(lidState);
    let opened = false;
    let claimed = false;

    const target: InteractableTarget = {
      id: opts.id,
      kind: 'inspect',
      label: opts.requiredItem ? `[E] Unlock ${opts.label} (${opts.requiredItem})` : `[E] Open ${opts.label}`,
      object: chest,
      worldPos: new THREE.Vector3(opts.x, opts.y + 0.45, opts.z),
      onInteract: () => {
        if (!opened) {
          if (opts.requiredItem && !callbacks.hasItem(opts.requiredItem)) {
            audio.playLockedRattle();
            callbacks.onStatusToast(`${opts.label} is locked. Requires: ${opts.requiredItem}`);
            return;
          }
          opened = true;
          lidState.targetAngle = -Math.PI * 0.58;
          rewardObj.visible = true;
          innerGlow.intensity = 1.6;
          audio.playDrawerOpen();
          callbacks.onNoiseEvent?.(opts.x, opts.z, 6.0, opts.y);
          target.label = `[E] Take ${opts.rewardName}`;
          return;
        }
        if (!claimed) {
          claimed = true;
          rewardObj.visible = false;
          innerGlow.intensity = 0;
          target.label = `${opts.label} (Empty)`;
          if (opts.rewardType === 'battery') {
            audio.playBatteryPickup();
            callbacks.onPickupBattery?.(45);
          } else if (opts.rewardType === 'key') {
            audio.playPickup();
            callbacks.onPickupItem(opts.id, opts.rewardName, opts.rewardDesc);
          } else {
            audio.playPickup();
            callbacks.onInspect(opts.rewardName, opts.rewardDesc);
          }
        }
      },
    };
    interactables.push(target);
  };

  // Helper: Flickering hanging caged attic bulb
  const addCagedBulb = (x: number, ceilingY: number, z: number, cordLen: number, intensity: number, phase: number) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, cordLen, 6), ironMat);
    cord.position.set(x, ceilingY - cordLen * 0.5, z);
    const cage = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshStandardMaterial({ color: '#2b2520', wireframe: true }));
    cage.position.set(x, ceilingY - cordLen - 0.06, z);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 8, 6),
      new THREE.MeshStandardMaterial({ color: '#ffd994', emissive: '#ff9d3b', emissiveIntensity: 1.9 })
    );
    bulb.position.copy(cage.position);
    scene.add(cord, cage, bulb);
    const light = new THREE.PointLight('#ffc880', intensity, 9.5, 1.5);
    light.position.set(x, ceilingY - cordLen - 0.14, z);
    scene.add(light);
    powerLights.push({ light, baseIntensity: intensity, circuit: 'house', flicker: 'broken', phase });
  };

  // Helper: Floating dust particle volume visible in flashlight & moonlight
  const addDustVolume = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, count: number) => {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = cx + (Math.random() - 0.5) * sx;
      pos[i * 3 + 1] = cy + Math.random() * sy;
      pos[i * 3 + 2] = cz + (Math.random() - 0.5) * sz;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: '#cfdcf2',
      size: 0.028,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    scene.add(pts);
    dustSystems.push(pts);
  };

  // ==================================================================
  // 1. SLOPING WOODEN ROOFS, BEAMS, GABLES & STAIR LANDING
  // ==================================================================
  // Main Attic Loft: x: -5..5, z: -12..-4
  buildPitchedRoof(0, -8, 10, 8, FY + 2.45, FY + 4.65, 'z', 1.6);
  // Narrow West Corridor: x: -12..-5, z: -9.7..-6.3
  buildPitchedRoof(-8.5, -8, 7, 3.4, FY + 2.4, FY + 3.45, 'x', 1.4);
  // Secret Hidden Room behind Wardrobe: x: -17..-12, z: -11..-5
  buildPitchedRoof(-14.5, -8, 5, 6, FY + 2.4, FY + 3.7, 'z', 1.5);

  // Protective timber railing around attic stairwell hole — LEAVES TOP EXIT (z: -11.8..-10.2) WIDE OPEN!
  const postPositions: Array<[number, number]> = [
    [2.86, -10.0],
    [2.86, -7.45],
    [4.84, -7.45],
  ];
  for (const [px, pz] of postPositions) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.98, 0.11), beamMat);
    post.position.set(px, FY + 0.49, pz);
    post.castShadow = true;
    scene.add(post);
  }
  const railW = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.6), darkWoodMat);
  railW.position.set(2.86, FY + 0.92, -8.72);
  const railS = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.08, 0.08), darkWoodMat);
  railS.position.set(3.86, FY + 0.92, -7.45);
  scene.add(railW, railS);
  colliders.push(
    { id: 'attic_stair_guard_w', minX: 2.78, maxX: 2.94, minZ: -10.05, maxZ: -7.4, minY: FY, maxY: FY + 1.2, active: true },
    { id: 'attic_stair_guard_s', minX: 2.8, maxX: 4.92, minZ: -7.54, maxZ: -7.36, minY: FY, maxY: FY + 1.2, active: true }
  );

  // ==================================================================
  // 2. SMALL MOONLIT WINDOWS, VOLUMETRIC SHAFTS & DIM LIGHTING
  // ==================================================================
  addMoonWindow(0, FY + 3.35, -11.84, 0, 0.56, null, [-1.4, -3.2, 4.4]);
  addMoonWindow(0, FY + 3.25, -4.16, Math.PI, 0.48, null, [1.0, -3.0, -4.0]);
  addMoonWindow(-4.84, FY + 1.78, -9.8, Math.PI / 2, 0.72, 0.86, [3.8, -1.7, 1.0]);
  addMoonWindow(-16.84, FY + 1.85, -8.0, Math.PI / 2, 0.62, 0.68, [2.8, -1.75, 0.2]);

  // Soft cold moonlight SpotLight through the north gable window (1 shadow caster for gentle beam shadows)
  const atticMoonSpot = new THREE.SpotLight('#8bb8ff', 1.8, 16, Math.PI / 4.4, 0.88, 1.35);
  atticMoonSpot.position.set(0, FY + 3.35, -11.4);
  atticMoonSpot.target.position.set(-0.9, FY, -7.2);
  atticMoonSpot.castShadow = true;
  atticMoonSpot.shadow.mapSize.set(512, 512);
  atticMoonSpot.shadow.bias = -0.0008;
  scene.add(atticMoonSpot, atticMoonSpot.target);

  // Faint cold moonlight fill in the secret room
  const secretMoon = new THREE.PointLight('#7ea8e8', 0.78, 7.5, 1.55);
  secretMoon.position.set(-15.5, FY + 1.9, -8.0);
  scene.add(secretMoon);

  // Occasional flickering caged attic bulb lamps (dim, tied into whole-house generator circuit)
  addCagedBulb(0, FY + 4.45, -8.0, 0.65, 1.35, 1.4);
  addCagedBulb(-8.3, FY + 3.3, -8.0, 0.42, 0.95, 4.7);
  addCagedBulb(-14.5, FY + 3.55, -8.0, 0.48, 0.7, 7.1);

  // ==================================================================
  // 3. MAIN ATTIC LOFT PROPS & PUZZLE INTERACTIONS
  // ==================================================================
  // Broken rocking horse catching cold moonlight in the center-west loft (composite multi-part!)
  const horse = new THREE.Group();
  horse.position.set(-1.6, FY, -9.4);
  horse.rotation.y = 0.68;
  for (const rz of [-0.18, 0.18]) {
    const rocker = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.036, 7, 20, rz < 0 ? 1.18 : 1.35),
      darkWoodMat
    );
    rocker.position.set(0, 0.96, rz);
    rocker.rotation.z = -Math.PI / 2 - 0.64;
    horse.add(rocker);
  }
  const hBody = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.72, 10), crateMat);
  hBody.rotation.z = Math.PI / 2;
  hBody.position.y = 0.56;
  const hSaddle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.28), leatherMat);
  hSaddle.position.y = 0.71;
  const hNeck = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.12), crateMat);
  hNeck.position.set(0.32, 0.76, 0);
  hNeck.rotation.z = -0.52;
  const hHead = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.13, 0.12), crateMat);
  hHead.position.set(0.46, 0.92, 0);
  hHead.rotation.z = 0.35;
  const hMane = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.04), ironMat);
  hMane.position.set(0.24, 0.79, 0);
  hMane.rotation.z = -0.52;
  horse.add(hBody, hSaddle, hNeck, hHead, hMane);
  for (const [lx, lz, rz] of [
    [-0.24, -0.14, 0.22],
    [-0.24, 0.14, 0.22],
    [0.24, -0.14, -0.22],
    [0.24, 0.14, -0.22],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.48, 7), darkWoodMat);
    leg.position.set(lx, 0.3, lz);
    leg.rotation.z = rz;
    horse.add(leg);
  }
  horse.rotation.z = 0.08; // Broken tilted stance
  scene.add(horse);
  rockingHorse = horse;
  colliders.push({
    id: 'attic_rocking_horse',
    minX: -2.1,
    maxX: -1.1,
    minZ: -9.88,
    maxZ: -8.92,
    minY: FY,
    maxY: FY + 1.0,
    active: true,
  });

  // Dusty antique writing desk + oil lantern + Attic Diary (clue!)
  const desk = new THREE.Group();
  desk.position.set(1.3, FY, -5.0);
  const dTop = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.06, 0.62), oldCabinetMat);
  dTop.position.y = 0.76;
  dTop.castShadow = true;
  desk.add(dTop);
  for (const lx of [-0.52, 0.52]) {
    for (const lz of [-0.25, 0.25]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.74, 0.07), darkWoodMat);
      leg.position.set(lx, 0.37, lz);
      desk.add(leg);
    }
  }
  // Dying oil lantern on desk corner
  const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.08, 10), brassMat);
  lBase.position.set(-0.36, 0.83, -0.1);
  const lGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.062, 0.16, 10),
    new THREE.MeshBasicMaterial({ color: '#ffbe66', transparent: true, opacity: 0.72 })
  );
  lGlass.position.set(-0.36, 0.94, -0.1);
  const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.07, 10), brassMat);
  lCap.position.set(-0.36, 1.05, -0.1);
  desk.add(lBase, lGlass, lCap);
  const lanternLight = new THREE.PointLight('#ffac4d', 1.5, 5.2, 1.6);
  lanternLight.position.set(0.94, FY + 1.05, -5.1);
  scene.add(lanternLight);
  candleLights.push(lanternLight);
  // Open Attic Diary
  const diary = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.035, 0.28),
    new THREE.MeshStandardMaterial({ map: diaryTex, roughness: 0.88 })
  );
  diary.position.set(0.14, 0.8, 0.04);
  diary.rotation.y = -0.18;
  desk.add(diary);
  scene.add(desk);
  colliders.push({
    id: 'attic_diary_desk',
    minX: 0.68,
    maxX: 1.92,
    minZ: -5.36,
    maxZ: -4.64,
    minY: FY,
    maxY: FY + 1.0,
    active: true,
  });
  interactables.push({
    id: 'attic_diary',
    kind: 'inspect',
    label: '[E] Read Attic Diary',
    object: diary,
    worldPos: new THREE.Vector3(1.44, FY + 0.84, -4.96),
    onInteract: () => {
      audio.playDrawerOpen();
      callbacks.onInspect(
        "CARETAKER'S ATTIC DIARY",
        '"Nov 14 — I locked the west corridor before Sister Madeline could reach the old wing. The Attic Corridor Key is sealed inside the dusty footlocker beneath the dormer beam. Slide the great oak wardrobe at the end of the corridor—behind it waits a hidden hatch straight back down to the 2nd Floor Nursery. I also hid the Attic Chest Key behind the loose wall panel near the southeast corner."'
      );
    },
  });

  // Draped dusty armchair tucked near south-west loft
  const chair = new THREE.Group();
  chair.position.set(-0.6, FY, -4.85);
  chair.rotation.y = 2.65;
  const cBase = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.44, 0.72), sheetMat);
  cBase.position.y = 0.22;
  const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 0.22), sheetMat);
  cBack.position.set(0, 0.68, -0.25);
  chair.add(cBase, cBack);
  scene.add(chair);

  // Chest #1: Unlocked Dusty Footlocker -> yields Attic Corridor Key
  addInteractiveChest({
    id: 'attic_footlocker',
    x: -3.55,
    y: FY,
    z: -10.85,
    rotY: 0.4,
    label: 'Dusty Footlocker',
    rewardType: 'key',
    rewardName: 'Attic Corridor Key',
    rewardDesc: 'Unlocks the Locked Attic Door leading into the narrow west corridor.',
  });

  // Chest #2: Locked Iron-Bound Chest -> yields Reserve Battery + Secret Clue
  addInteractiveChest({
    id: 'attic_iron_chest',
    x: -3.65,
    y: FY,
    z: -5.25,
    rotY: 0.9,
    label: 'Iron-Bound Chest',
    requiredItem: 'Attic Chest Key',
    rewardType: 'battery',
    rewardName: 'Flashlight Battery (+45%)',
    rewardDesc: 'Restores +45% flashlight charge.',
  });

  // Hidden Knee-Wall Compartment Panel on East-South wall -> slides open to reveal Attic Chest Key
  const compRecess = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.72, 0.86),
    new THREE.MeshStandardMaterial({ color: '#140f0c', roughness: 0.98 })
  );
  compRecess.position.set(4.84, FY + 0.56, -5.6);
  scene.add(compRecess);

  const compKey = new THREE.Group();
  compKey.position.set(4.72, FY + 0.48, -5.6);
  compKey.visible = false;
  const ckMat = new THREE.MeshStandardMaterial({
    color: '#e5bc66',
    emissive: '#c48a1e',
    emissiveIntensity: 1.3,
    metalness: 0.86,
    roughness: 0.24,
  });
  const ckShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 8), ckMat);
  ckShaft.rotation.x = Math.PI / 2;
  const ckBow = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.015, 8, 12), ckMat);
  ckBow.position.z = -0.15;
  compKey.add(ckShaft, ckBow);
  const ckLight = new THREE.PointLight('#ffd278', 0, 2.2, 2);
  compKey.add(ckLight);
  scene.add(compKey);

  const panelGroup = new THREE.Group();
  panelGroup.position.set(4.68, FY + 0.56, -5.6);
  const pBoard = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 0.92), darkWoodMat);
  const pRing = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 6, 12), brassMat);
  pRing.position.set(-0.06, -0.04, 0.28);
  pRing.rotation.y = Math.PI / 2;
  panelGroup.add(pBoard, pRing);
  scene.add(panelGroup);
  panelMesh = panelGroup;

  let compKeyClaimed = false;
  const compTarget: InteractableTarget = {
    id: 'attic_hidden_panel',
    kind: 'inspect',
    label: '[E] Slide Loose Wall Panel',
    object: panelGroup,
    worldPos: new THREE.Vector3(4.65, FY + 0.56, -5.6),
    onInteract: () => {
      if (!panelOpen) {
        panelOpen = true;
        compKey.visible = true;
        ckLight.intensity = 1.4;
        audio.playDrawerOpen();
        callbacks.onStatusToast('Hidden compartment revealed behind the attic wall panel!');
        compTarget.label = '[E] Take Attic Chest Key';
        return;
      }
      if (!compKeyClaimed) {
        compKeyClaimed = true;
        compKey.visible = false;
        ckLight.intensity = 0;
        compTarget.label = 'Hidden Compartment (Empty)';
        audio.playPickup();
        callbacks.onPickupItem(
          'attic_chest_key',
          'Attic Chest Key',
          'Opens the locked iron-bound chests hidden throughout the attic.'
        );
      }
    },
  };
  interactables.push(compTarget);

  // Stacked dusty crates & Doll #1 watching the room
  addDustyBoxStack(2.85, FY, -4.95, 'mixed', -0.22, 'attic_crates_se');
  addCreepyDoll(2.88, FY + 1.0, -4.92, -0.9);
  addDustyBoxStack(-4.15, FY, -6.55, 'crate', 0.14, 'attic_crates_sw');
  addDustyBoxStack(-2.25, FY, -11.35, 'cardboard', 0.1, 'attic_crates_n');
  addDustyBoxStack(3.85, FY, -5.1, 'cardboard', -0.4);

  // Tall antique wardrobe along north wall, clear of stair landing and exit door
  const oldWardrobe = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.05, 0.58), oldCabinetMat);
  oldWardrobe.position.set(1.35, FY + 1.025, -11.45);
  oldWardrobe.castShadow = true;
  scene.add(oldWardrobe);
  colliders.push({
    id: 'attic_wardrobe_n',
    minX: 0.74,
    maxX: 1.96,
    minZ: -11.8,
    maxZ: -11.1,
    minY: FY,
    maxY: FY + 2.1,
    active: true,
  });

  // Hanging swaying bird cages from ceiling beams
  addHangingBirdCage(-1.8, FY + 3.25, -6.8, 0.88, 0.4);
  addHangingBirdCage(1.15, FY + 3.32, -9.2, 0.94, 2.6);

  // Crooked sepia family & convent photographs
  addPhoto(-4.84, FY + 1.48, -6.0, Math.PI / 2, -0.11, 0);
  addPhoto(-4.84, FY + 1.56, -11.0, Math.PI / 2, 0.09, 1);
  addPhoto(3.2, FY + 1.42, -11.84, 0, -0.07, 2);
  addPhoto(-2.0, FY + 1.55, -4.16, Math.PI, 0.12, 0);
  addPhoto(4.84, FY + 1.5, -6.8, -Math.PI / 2, -0.08, 1);

  // ==================================================================
  // 4. NARROW WOODEN CORRIDOR (x: -12..-5, z: -9.7..-6.3)
  // ==================================================================
  addHangingBirdCage(-8.5, FY + 2.6, -8.0, 0.62, 1.3);
  addPhoto(-6.8, FY + 1.38, -9.54, 0, 0.14, 1, 0.52, 0.68);
  addPhoto(-9.8, FY + 1.34, -9.54, 0, -0.09, 2, 0.5, 0.64);
  addPhoto(-7.6, FY + 1.4, -6.46, Math.PI, -0.12, 0, 0.52, 0.68);
  // Side boxes tucked strictly against narrow corridor walls (center walkway wide open!)
  addDustyBoxStack(-6.6, FY, -6.82, 'cardboard', 0.15);
  addDustyBoxStack(-10.1, FY, -9.16, 'crate', -0.12);
  addDustyBoxStack(-7.9, FY, -9.18, 'mixed', 0.08);

  // SECRET SLIDING WARDROBE blocking x = -12, z = -8 into attic_secret_room!
  const swGroup = new THREE.Group();
  swGroup.position.set(-11.62, FY, -8.0);
  const swBody = new THREE.Mesh(new THREE.BoxGeometry(0.56, 2.28, 1.14), oldCabinetMat);
  swBody.position.y = 1.14;
  swBody.castShadow = true;
  swBody.receiveShadow = true;
  const swTrim = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 1.2), darkWoodMat);
  swTrim.position.y = 2.26;
  const swDoorLine = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.98, 0.025), ironMat);
  swDoorLine.position.set(0.285, 1.12, 0);
  const swKnobL = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), brassMat);
  swKnobL.position.set(0.305, 1.08, -0.1);
  const swKnobR = swKnobL.clone();
  swKnobR.position.z = 0.1;
  swGroup.add(swBody, swTrim, swDoorLine, swKnobL, swKnobR);
  scene.add(swGroup);
  secretWardrobe = swGroup;

  wardrobeCollider = {
    id: 'attic_secret_wardrobe_col',
    minX: -12.15,
    maxX: -11.3,
    minZ: -8.65,
    maxZ: -7.35,
    minY: FY,
    maxY: FY + 2.4,
    active: true,
  };
  colliders.push(wardrobeCollider);

  const swTarget: InteractableTarget = {
    id: 'attic_secret_wardrobe',
    kind: 'inspect',
    label: '[E] Slide Heavy Wardrobe (Scratch Marks Below)',
    object: swGroup,
    worldPos: new THREE.Vector3(-11.5, FY + 1.15, -8.0),
    onInteract: () => {
      if (secretWardrobeOpen) return;
      secretWardrobeOpen = true;
      if (wardrobeCollider) wardrobeCollider.active = false;
      audio.playDrawerOpen();
      callbacks.onNoiseEvent?.(-11.6, -8.0, 9.5, FY);
      callbacks.onStatusToast('The heavy wardrobe slides aside, revealing a hidden attic chamber!');
      swTarget.label = 'Secret Wardrobe Passage (Open)';
    },
  };
  interactables.push(swTarget);

  // ==================================================================
  // 5. SECRET ROOM BEHIND WARDROBE (x: -17..-12, z: -11..-5)
  // ==================================================================
  addHangingBirdCage(-14.5, FY + 2.75, -6.4, 0.72, 3.4);
  addDustyBoxStack(-16.1, FY, -9.9, 'crate', 0.28, 'secret_crates_nw');
  addCreepyDoll(-16.06, FY + 1.0, -9.9, 0.85);

  // Chest #3 inside Secret Room
  addInteractiveChest({
    id: 'attic_secret_chest',
    x: -15.85,
    y: FY,
    z: -5.95,
    rotY: -0.45,
    label: 'Secret Relic Chest',
    requiredItem: 'Attic Chest Key',
    rewardType: 'note',
    rewardName: "CONVENT ESCAPE LEDGER",
    rewardDesc:
      '"The hidden trapdoor in this room drops directly into the 2nd Floor Nursery behind the Nun\'s patrol path. To break the main convent lock at the north attic window, take the Warden Key from the Bell Tower and forge the Sanctum Master Key in the Basement Hidden Laboratory."',
  });

  // Bidirectional Secret Floor Escape Hatch connecting 3F Attic Secret Room <-> 2F Nursery
  const hatchGroup = new THREE.Group();
  hatchGroup.position.set(-14.5, FY, -8.0);
  const hFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 1.18), beamMat);
  hFrame.position.y = 0.04;
  const hPit = new THREE.Mesh(
    new THREE.PlaneGeometry(0.96, 0.96),
    new THREE.MeshBasicMaterial({ color: '#050608' })
  );
  hPit.rotation.x = -Math.PI / 2;
  hPit.position.y = 0.045;
  const hLidPivot = new THREE.Group();
  hLidPivot.position.set(-0.48, 0.08, 0);
  const hLid = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.055, 0.98), darkWoodMat);
  hLid.position.set(0.49, 0.02, 0);
  const hRing = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 6, 12), ironMat);
  hRing.rotation.x = Math.PI / 2;
  hRing.position.set(0.84, 0.06, 0);
  hLidPivot.add(hLid, hRing);
  hatchGroup.add(hFrame, hPit, hLidPivot);
  scene.add(hatchGroup);
  hatchPivot = hLidPivot;

  const hatchTarget: InteractableTarget = {
    id: 'attic_escape_hatch',
    kind: 'inspect',
    label: '[E] Open Escape Hatch to 2F Nursery',
    object: hatchGroup,
    worldPos: new THREE.Vector3(-14.5, FY + 0.25, -8.0),
    onInteract: () => {
      if (!hatchOpen) {
        hatchOpen = true;
        audio.playDoorOpen(false);
        hatchTarget.label = '[E] Descend Secret Ladder to 2F Nursery';
        callbacks.onStatusToast('Trapdoor opened! Ladder leads straight down to 2F Children\'s Nursery.');
        return;
      }
      audio.playDoorOpen(false);
      callbacks.onTeleportToFloor?.(-10.1, 3.6, -10.8, -Math.PI / 2);
      callbacks.onStatusToast('Descended secret chute into 2F Children\'s Nursery.');
    },
  };
  interactables.push(hatchTarget);

  // Return ladder inside 2F Nursery connecting back up to the Secret Attic Chamber
  const nurseryLadder = new THREE.Group();
  nurseryLadder.position.set(-12.55, 3.6, -10.8);
  for (const lz of [-0.22, 0.22]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.4, 0.06), darkWoodMat);
    rail.position.set(0, 1.7, lz);
    nurseryLadder.add(rail);
  }
  for (let r = 0; r < 9; r++) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.44), darkWoodMat);
    rung.position.set(0, 0.35 + r * 0.36, 0);
    nurseryLadder.add(rung);
  }
  scene.add(nurseryLadder);
  interactables.push({
    id: 'nursery_secret_ladder',
    kind: 'inspect',
    label: '[E] Climb Secret Ladder to Attic Chamber',
    object: nurseryLadder,
    worldPos: new THREE.Vector3(-12.4, 4.9, -10.8),
    onInteract: () => {
      audio.playDoorOpen(false);
      callbacks.onTeleportToFloor?.(-14.0, 7.2, -8.0, Math.PI / 2);
      callbacks.onStatusToast('Climbed up into the Secret Attic Chamber.');
    },
  });

  // ==================================================================
  // 6. COBWEBS, SCATTERED PAPERS & DUST PARTICLES
  // ==================================================================
  const cobwebPlacements: Array<[number, number, number, number, number]> = [
    [-4.35, FY + 2.15, -11.35, 0.78, 1.1],
    [4.35, FY + 2.15, -11.35, -0.78, 1.1],
    [-4.35, FY + 2.15, -4.65, 2.35, 1.15],
    [4.35, FY + 2.15, -4.65, -2.35, 1.15],
    [-0.1, FY + 3.85, -9.2, 0.2, 1.25],
    [-0.1, FY + 3.85, -6.5, -0.2, 1.2],
    [-6.6, FY + 2.3, -9.2, 0.6, 0.9],
    [-9.8, FY + 2.3, -6.8, -2.4, 0.95],
    [-16.2, FY + 2.1, -10.3, 0.7, 1.0],
    [-16.2, FY + 2.1, -5.6, 2.4, 1.0],
  ];
  for (const [wx, wy, wz, wry, s] of cobwebPlacements) {
    const web = new THREE.Mesh(new THREE.PlaneGeometry(s, s), cobwebMat);
    web.position.set(wx, wy, wz);
    web.rotation.y = wry;
    scene.add(web);
  }

  // Scattered yellowed papers (polygonOffset eliminates Z-fighting!)
  const paperGeo = new THREE.PlaneGeometry(0.22, 0.3);
  const paperPts: Array<[number, number, number]> = [
    [-0.6, -7.8, 0.4],
    [0.8, -6.2, -0.8],
    [-2.1, -6.4, 1.2],
    [1.6, -8.5, 0.15],
    [-1.1, -10.4, -0.35],
    [-6.4, -8.2, 0.7],
    [-8.6, -7.8, -0.5],
    [-10.4, -8.1, 1.05],
    [-13.5, -7.6, 0.25],
    [-15.2, -6.8, -0.9],
  ];
  for (const [px, pz, ry] of paperPts) {
    const sheet = new THREE.Mesh(paperGeo, paperMat);
    sheet.rotation.x = -Math.PI / 2;
    sheet.rotation.z = ry;
    sheet.position.set(px, FY + 0.015, pz);
    sheet.receiveShadow = true;
    scene.add(sheet);
  }

  // Dense floating dust motes catching cold moonlight & player flashlight beams
  addDustVolume(0, FY + 0.2, -8, 9.2, 3.6, 7.2, 220);
  addDustVolume(-8.5, FY + 0.2, -8, 6.4, 2.4, 2.8, 90);
  addDustVolume(-14.5, FY + 0.2, -8, 4.4, 2.5, 5.2, 85);

  return {
    update: (t: number, dt: number, playerPos: THREE.Vector3) => {
      const clampedDt = Math.min(dt, 0.05);

      // Sway hanging iron bird cages gently in the draft
      for (const c of swayingCages) {
        c.group.rotation.z = Math.sin(t * 0.85 + c.phase) * c.amp;
        c.group.rotation.x = Math.cos(t * 0.62 + c.phase) * c.amp * 0.55;
      }

      // Eerie subtle rock on the broken rocking horse
      if (rockingHorse) {
        rockingHorse.rotation.z = 0.08 + Math.sin(t * 1.15) * 0.032;
      }

      // Porcelain doll heads silently turn to watch the player when on the attic floor
      if (playerPos.y > FY - 0.5) {
        for (const d of dollHeads) {
          _tmpHead.subVectors(playerPos, d.worldPos);
          const dist = _tmpHead.length();
          if (dist < 7.5) {
            const targetWorldYaw = Math.atan2(_tmpHead.x, _tmpHead.z);
            let relYaw = targetWorldYaw - d.baseYaw;
            while (relYaw > Math.PI) relYaw -= Math.PI * 2;
            while (relYaw < -Math.PI) relYaw += Math.PI * 2;
            const clampedYaw = THREE.MathUtils.clamp(relYaw, -0.78, 0.78);
            d.head.rotation.y = THREE.MathUtils.damp(d.head.rotation.y, clampedYaw, 2.6, clampedDt);
          }
        }
      }

      // Smooth lid hinges on wooden chests
      for (const l of chestLids) {
        l.currentAngle = THREE.MathUtils.damp(l.currentAngle, l.targetAngle, 6.5, clampedDt);
        l.pivot.rotation.x = l.currentAngle;
      }

      // Slide hidden knee-wall panel open along Z
      if (panelMesh && panelOpen && panelProgress < 1) {
        panelProgress = Math.min(1, panelProgress + clampedDt * 1.6);
        panelMesh.position.z = THREE.MathUtils.lerp(-5.6, -4.75, 1 - Math.pow(1 - panelProgress, 3));
      }

      // Slide secret heavy wardrobe north along X=-11.62 to clear the x=-12, z=-8 doorway
      if (secretWardrobe && secretWardrobeOpen && wardrobeProgress < 1) {
        wardrobeProgress = Math.min(1, wardrobeProgress + clampedDt * 1.15);
        secretWardrobe.position.z = THREE.MathUtils.lerp(-8.0, -9.12, 1 - Math.pow(1 - wardrobeProgress, 3));
      }

      // Flip secret trapdoor lid smoothly open
      if (hatchPivot && hatchOpen) {
        hatchAngle = THREE.MathUtils.damp(hatchAngle, Math.PI * 0.62, 5.5, clampedDt);
        hatchPivot.rotation.z = hatchAngle;
      }

      // Dying oil lantern flicker
      for (let i = 0; i < candleLights.length; i++) {
        candleLights[i].intensity = 0.58 + Math.sin(t * 9.5 + i * 2.1) * 0.12 + Math.sin(t * 23) * 0.04;
      }
      for (let i = 0; i < candleFlames.length; i++) {
        candleFlames[i].scale.y = 0.85 + Math.sin(t * 14 + i) * 0.18;
      }

      // Slow swirling attic dust motes
      for (let i = 0; i < dustSystems.length; i++) {
        dustSystems[i].rotation.y += clampedDt * (i % 2 === 0 ? 0.018 : -0.014);
      }
    },
  };
}
