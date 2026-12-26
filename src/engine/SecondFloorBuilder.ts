import * as THREE from 'three';
import type { EscapeMapDef } from '../types/map';
import type { PowerLightEntry } from './BasementBuilder';
import type { AABB2D, InteractableTarget } from './FirstPersonController';

export interface SecondFloorRuntime {
  update: (t: number, dt: number) => void;
}

function makeCanvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  draw(g, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createRunnerTexture(): THREE.CanvasTexture {
  return makeCanvasTex(256, 512, (g, w, h) => {
    // Deep aged burgundy/crimson Victorian stair runner (inspired by reference staircase)
    g.fillStyle = '#4e1d20';
    g.fillRect(0, 0, w, h);
    // Gold/cream ornate borders
    g.fillStyle = '#9c8353';
    g.fillRect(10, 0, 12, h);
    g.fillRect(w - 22, 0, 12, h);
    g.fillStyle = '#2c1012';
    g.fillRect(26, 0, 8, h);
    g.fillRect(w - 34, 0, 8, h);
    // Repeating diamond medallion pattern
    g.strokeStyle = 'rgba(182, 152, 102, 0.52)';
    g.lineWidth = 4;
    for (let y = 32; y < h; y += 64) {
      g.beginPath();
      g.moveTo(w / 2, y - 22);
      g.lineTo(w / 2 + 46, y);
      g.lineTo(w / 2, y + 22);
      g.lineTo(w / 2 - 46, y);
      g.closePath();
      g.stroke();
      g.fillStyle = 'rgba(156, 124, 72, 0.25)';
      g.beginPath();
      g.arc(w / 2, y, 10, 0, Math.PI * 2);
      g.fill();
    }
    // Dust & age vignette
    g.fillStyle = 'rgba(12, 10, 10, 0.22)';
    g.fillRect(0, 0, w, h);
  });
}

function createPortraitTexture(variant: number): THREE.CanvasTexture {
  return makeCanvasTex(256, 320, (g, w, h) => {
    // Antique dark wood frame
    g.fillStyle = '#2c1f16';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#6c5636';
    g.lineWidth = 6;
    g.strokeRect(10, 10, w - 20, h - 20);
    // Moody faded oil painting interior
    const bg = g.createRadialGradient(w / 2, h * 0.42, 10, w / 2, h * 0.48, 120);
    if (variant === 0) {
      bg.addColorStop(0, '#5a6056');
      bg.addColorStop(1, '#141512');
    } else if (variant === 1) {
      bg.addColorStop(0, '#625644');
      bg.addColorStop(1, '#16120f');
    } else {
      bg.addColorStop(0, '#4e5660');
      bg.addColorStop(1, '#111418');
    }
    g.fillStyle = bg;
    g.fillRect(20, 20, w - 40, h - 40);

    // Subtle ghostly silhouette portrait
    g.fillStyle = 'rgba(16, 15, 14, 0.85)';
    g.beginPath();
    g.ellipse(w / 2, h * 0.72, 54, 72, 0, Math.PI, Math.PI * 2);
    g.fill();
    g.fillRect(w / 2 - 54, h * 0.72, 108, 60);
    g.fillStyle = variant === 2 ? 'rgba(182, 186, 178, 0.55)' : 'rgba(168, 154, 134, 0.48)';
    g.beginPath();
    g.ellipse(w / 2, h * 0.4, 28, 36, 0, 0, Math.PI * 2);
    g.fill();
    // Hollow dark eyes
    g.fillStyle = 'rgba(10, 8, 8, 0.9)';
    g.beginPath();
    g.arc(w / 2 - 10, h * 0.38, 4, 0, Math.PI * 2);
    g.arc(w / 2 + 10, h * 0.38, 4, 0, Math.PI * 2);
    g.fill();
    if (variant === 0) {
      // Veil / wimple silhouette
      g.strokeStyle = 'rgba(20, 20, 18, 0.9)';
      g.lineWidth = 14;
      g.beginPath();
      g.arc(w / 2, h * 0.4, 34, Math.PI * 0.85, Math.PI * 2.15);
      g.stroke();
    }
  });
}

function createChildDrawingTexture(): THREE.CanvasTexture {
  return makeCanvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#c8c0ac';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(40, 36, 32, 0.82)';
    g.lineWidth = 4;
    // Creepy stick house
    g.strokeRect(30, 130, 74, 68);
    g.beginPath();
    g.moveTo(22, 132);
    g.lineTo(67, 88);
    g.lineTo(112, 132);
    g.stroke();
    // Tall dark nun figure watching from the side
    g.fillStyle = 'rgba(22, 20, 20, 0.88)';
    g.beginPath();
    g.moveTo(165, 210);
    g.lineTo(192, 92);
    g.lineTo(220, 210);
    g.closePath();
    g.fill();
    g.beginPath();
    g.arc(192, 76, 18, 0, Math.PI * 2);
    g.fill();
    // Scratched red crayon eyes
    g.fillStyle = 'rgba(155, 28, 28, 0.85)';
    g.fillRect(184, 72, 4, 4);
    g.fillRect(196, 72, 4, 4);
    // Scrawled child handwriting
    g.fillStyle = 'rgba(30, 26, 24, 0.72)';
    g.font = 'bold 20px serif';
    g.fillText('SHE WATCHES US', 38, 42);
  });
}

function createOratoryBannerTexture(): THREE.CanvasTexture {
  return makeCanvasTex(256, 384, (g, w, h) => {
    g.fillStyle = '#4e1a1c';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#a08448';
    g.lineWidth = 8;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = '#cdb482';
    g.fillRect(w * 0.44, h * 0.16, w * 0.12, h * 0.62);
    g.fillRect(w * 0.24, h * 0.31, w * 0.52, h * 0.08);
  });
}

/**
 * Builds the bespoke Haunted 2nd Floor architecture & setpieces inspired by the user's 4 reference images:
 * - Wall-hugging Grand Hall staircase runner + landing clock & moonlit window (refs #2 & #3)
 * - Portrait-lined haunted 2F gallery hallway with candle table & leaning frames (ref #1)
 * - Abandoned Haunted Children's Nursery with bunk bed, drawings, draped sheet, toy ball & dresser (ref #4)
 * - Cursed Music & Portrait Parlor
 * - Forsaken Oratory / Candle Prayer Chapel with interactive confession note
 * - Wall-hugging wooden stairs ascending from 2F Gallery Hall to the 3F Haunted Attic
 */
export function buildHauntedSecondFloor(
  scene: THREE.Scene,
  map: EscapeMapDef,
  colliders: AABB2D[],
  interactables: InteractableTarget[],
  powerLights: PowerLightEntry[],
  callbacks: { onInspect: (title: string, text: string) => void }
): SecondFloorRuntime | null {
  if (!map.rooms.some((r) => r.id === '2f_nursery' || r.id === '2f_gallery_hall')) return null;

  const FY = 3.6;
  const darkWood = new THREE.MeshStandardMaterial({ color: '#3b291c', roughness: 0.78 });
  const agedWood = new THREE.MeshStandardMaterial({ color: '#5c4632', roughness: 0.85 });
  const paleWood = new THREE.MeshStandardMaterial({ color: '#7a786e', roughness: 0.88 });
  const sheetMat = new THREE.MeshStandardMaterial({ color: '#9c9a90', roughness: 0.94, side: THREE.DoubleSide });
  const mattressMat = new THREE.MeshStandardMaterial({ color: '#6e6a60', roughness: 0.95 });
  const blanketMat = new THREE.MeshStandardMaterial({ color: '#4c5750', roughness: 0.92 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: '#b5afa0', roughness: 0.9 });
  const waxMat = new THREE.MeshStandardMaterial({ color: '#e2d6bc', roughness: 0.72 });
  const flameMat = new THREE.MeshBasicMaterial({ color: '#ffbb52' });
  const darkIron = new THREE.MeshStandardMaterial({ color: '#2b2824', metalness: 0.65, roughness: 0.5 });

  const runnerTex = createRunnerTexture();
  const runnerMat = new THREE.MeshStandardMaterial({ map: runnerTex, roughness: 0.92 });
  const portraits = [0, 1, 2].map((i) => new THREE.MeshStandardMaterial({ map: createPortraitTexture(i), roughness: 0.68 }));
  const candleFlames: THREE.Mesh[] = [];
  const candleLights: THREE.PointLight[] = [];

  const addCandleCluster = (x: number, y: number, z: number, count: number, withLight = true) => {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const dist = count === 1 ? 0 : 0.08 + (i % 2) * 0.04;
      const ch = 0.14 + (i % 3) * 0.06;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, ch, 8), waxMat);
      body.position.set(x + Math.cos(ang) * dist, y + ch / 2, z + Math.sin(ang) * dist);
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.065, 6), flameMat);
      fl.position.set(x + Math.cos(ang) * dist, y + ch + 0.035, z + Math.sin(ang) * dist);
      scene.add(body, fl);
      candleFlames.push(fl);
    }
    if (withLight) {
      const cl = new THREE.PointLight('#ffbd68', 1.85, 8.0, 1.45);
      cl.position.set(x, y + 0.34, z);
      scene.add(cl);
      candleLights.push(cl);
    }
  };

  const addPortrait = (x: number, y: number, z: number, rotY: number, tiltZ: number, variant: number, sx = 0.78, sy = 1.0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, 0.04), portraits[variant % portraits.length]);
    m.position.set(x, y, z);
    m.rotation.set(0, rotY, tiltZ);
    scene.add(m);
  };

  // ------------------------------------------------------------------
  // 1. GRAND HALL WEST-WALL STAIRCASE ACCENTS (refs #2 & #3)
  // Staircase sits at x=-3.62 (spanning x:-4.85..-2.40), z: 5.5 -> 1.0
  // ------------------------------------------------------------------
  // Crimson patterned stair runner angled along the wall-hugging steps
  const stairRunner = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 5.75),
    new THREE.MeshStandardMaterial({ map: runnerTex, roughness: 0.92, side: THREE.DoubleSide })
  );
  stairRunner.position.set(-3.62, 1.84, 3.25);
  stairRunner.rotation.set(-Math.PI / 2 + Math.atan2(3.6, 4.49), 0, 0);
  scene.add(stairRunner);

  // Open-side Victorian balustrade rail overlooking Grand Hall stair arrival (visual only)
  const balGroup = new THREE.Group();
  const balTop = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 2.0), darkWood);
  balTop.position.set(-2.36, FY + 0.92, 0.0);
  const balBot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 2.0), darkWood);
  balBot.position.set(-2.36, FY + 0.08, 0.0);
  balGroup.add(balTop, balBot);
  for (let bz = -0.9; bz <= 0.91; bz += 0.22) {
    const spindle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.84, 0.04), darkWood);
    spindle.position.set(-2.36, FY + 0.5, bz);
    balGroup.add(spindle);
  }
  scene.add(balGroup);

  // Classic runner carpet straight down the center of 2F Upper Landing & Gallery Hall
  const hallRunner1 = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 7.6), runnerMat);
  hallRunner1.rotation.x = -Math.PI / 2;
  hallRunner1.position.set(0, FY + 0.012, -3.0);
  const hallRunner2 = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 7.6), runnerMat);
  hallRunner2.rotation.x = -Math.PI / 2;
  hallRunner2.position.set(0, FY + 0.012, -11.0);
  scene.add(hallRunner1, hallRunner2);

  // Moonlit Gothic window beam shining right at the top landing opposite the west-wall stairs
  const winGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 2.2),
    new THREE.MeshBasicMaterial({ color: '#7ea6df' })
  );
  winGlow.position.set(-3.62, FY + 1.95, -6.86);
  scene.add(winGlow);
  const winMullionV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.24, 0.06), darkWood);
  winMullionV.position.set(-3.62, FY + 1.95, -6.83);
  const winMullionH = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.06, 0.06), darkWood);
  winMullionH.position.set(-3.62, FY + 1.95, -6.83);
  scene.add(winMullionV, winMullionH);
  const landingMoon = new THREE.Mesh(
    new THREE.ConeGeometry(1.5, 4.4, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#7da5e8',
      transparent: true,
      opacity: 0.058,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );
  landingMoon.position.set(-3.62, FY + 1.3, -4.9);
  landingMoon.rotation.x = -0.95;
  scene.add(landingMoon);

  // ------------------------------------------------------------------
  // 2. HAUNTED 2F PORTRAIT HALLWAY (ref #1 image_dca27234.png)
  // ------------------------------------------------------------------
  addPortrait(-4.84, FY + 1.85, -1.6, Math.PI / 2, 0.08, 0);
  addPortrait(-4.84, FY + 1.75, -5.0, Math.PI / 2, -0.14, 1);
  addPortrait(4.84, FY + 1.9, -1.5, -Math.PI / 2, -0.06, 2);
  addPortrait(4.84, FY + 1.8, -5.2, -Math.PI / 2, 0.11, 0);
  addPortrait(-4.84, FY + 1.85, -8.8, Math.PI / 2, -0.1, 2);
  addPortrait(-4.84, FY + 1.8, -13.2, Math.PI / 2, 0.12, 1);
  // Leaning unhung portrait frame against the lower wall beside the gallery door (ref #1!)
  const leanFrame = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.96, 0.05), portraits[1]);
  leanFrame.position.set(-4.68, FY + 0.48, -9.8);
  leanFrame.rotation.set(0, Math.PI / 2, -0.18);
  scene.add(leanFrame);

  // Side console table with glowing candles beside the 2F Gallery doorway (ref #1!)
  const sideTable = new THREE.Group();
  sideTable.position.set(-1.75, FY, -7.55);
  const stTop = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.48), darkWood);
  stTop.position.y = 0.78;
  sideTable.add(stTop);
  for (const lx of [-0.4, 0.4]) {
    for (const lz of [-0.18, 0.18]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.76, 0.06), darkWood);
      leg.position.set(lx, 0.38, lz);
      sideTable.add(leg);
    }
  }
  scene.add(sideTable);
  addCandleCluster(-1.75, FY + 0.81, -7.55, 4, true);

  // Dim warm hallway ceiling bulb in Gallery Hallway
  const hallBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 10, 8),
    new THREE.MeshStandardMaterial({ color: '#ffd994', emissive: '#ffab44', emissiveIntensity: 2.0 })
  );
  hallBulb.position.set(0, FY + 3.12, -11.0);
  scene.add(hallBulb);
  const hallLight = new THREE.PointLight('#ffd28c', 2.8, 12, 1.35);
  hallLight.position.set(0, FY + 2.95, -11.0);
  scene.add(hallLight);
  powerLights.push({ light: hallLight, baseIntensity: 2.8, circuit: 'house', flicker: 'broken', phase: 2.8 });

  // ------------------------------------------------------------------
  // 3. HAUNTED CHILDREN'S NURSERY (ref #4 image_15f3c852.png)
  // Room: x: -13..-5, z: -15..-7, floorY: 3.6
  // ------------------------------------------------------------------
  // Custom wooden bunk bed against the west/north wall
  const bunk = new THREE.Group();
  bunk.position.set(-10.8, FY, -13.5);
  for (const bx of [-1.02, 1.02]) {
    for (const bz of [-0.48, 0.48]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.08, 0.1), paleWood);
      post.position.set(bx, 1.04, bz);
      post.castShadow = true;
      bunk.add(post);
    }
  }
  for (const by of [0.38, 1.44]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.1, 0.98), paleWood);
    frame.position.y = by;
    const mat = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.16, 0.88), mattressMat);
    mat.position.y = by + 0.12;
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.08, 0.86), blanketMat);
    blanket.position.set(0.32, by + 0.21, 0);
    blanket.rotation.y = by > 1 ? -0.05 : 0.08;
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.56), pillowMat);
    pillow.position.set(-0.68, by + 0.24, 0);
    pillow.rotation.z = 0.08;
    bunk.add(frame, mat, blanket, pillow);
  }
  // Bunk ladder on the front edge
  for (const lx of [0.42, 0.78]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.68, 0.05), paleWood);
    rail.position.set(lx, 0.88, 0.54);
    bunk.add(rail);
  }
  for (let i = 0; i < 4; i++) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.04), paleWood);
    rung.position.set(0.6, 0.4 + i * 0.36, 0.54);
    bunk.add(rung);
  }
  scene.add(bunk);
  colliders.push({
    id: 'nursery_bunk',
    minX: -11.9,
    maxX: -9.7,
    minZ: -14.1,
    maxZ: -12.9,
    minY: FY,
    maxY: FY + 2.2,
    active: true,
  });

  // Child's eerie crayon drawings pinned to the north wall (ref #4!)
  const drawTex = createChildDrawingTexture();
  const drawMat = new THREE.MeshStandardMaterial({ map: drawTex, roughness: 0.9 });
  const d1 = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.72), drawMat);
  d1.position.set(-8.3, FY + 1.68, -14.85);
  d1.rotation.z = -0.06;
  const d2 = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.55), drawMat);
  d2.position.set(-7.55, FY + 1.45, -14.85);
  d2.rotation.z = 0.09;
  scene.add(d1, d2);

  // Round tarnished wall mirror above wooden dresser
  const mirror = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 20),
    new THREE.MeshStandardMaterial({ color: '#6b726e', metalness: 0.82, roughness: 0.25 })
  );
  mirror.position.set(-6.5, FY + 1.75, -14.84);
  const mFrame = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.04, 8, 24), darkWood);
  mFrame.position.set(-6.5, FY + 1.75, -14.83);
  scene.add(mirror, mFrame);

  // Small dresser cabinet + vintage toy ball + fallen wooden chair
  const dresser = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.82, 0.54), paleWood);
  dresser.position.set(-6.5, FY + 0.41, -14.45);
  scene.add(dresser);
  colliders.push({
    id: 'nursery_dresser',
    minX: -7.18,
    maxX: -5.82,
    minZ: -14.78,
    maxZ: -14.12,
    minY: FY,
    maxY: FY + 1.0,
    active: true,
  });

  // Vintage toy ball resting on nursery floor
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 14, 12),
    new THREE.MeshStandardMaterial({ color: '#9c4e3e', roughness: 0.65 })
  );
  ball.position.set(-9.2, FY + 0.16, -11.4);
  scene.add(ball);

  // Draped white cloth sheet covering a mysterious table in the corner (ref #4!)
  const drapeGeo = new THREE.ConeGeometry(0.76, 0.92, 12);
  const drape = new THREE.Mesh(drapeGeo, sheetMat);
  drape.position.set(-11.8, FY + 0.46, -8.5);
  scene.add(drape);
  colliders.push({
    id: 'nursery_drape',
    minX: -12.4,
    maxX: -11.2,
    minZ: -9.1,
    maxZ: -7.9,
    minY: FY,
    maxY: FY + 1.0,
    active: true,
  });

  // Tipped-over small wooden chair
  const tippedChair = new THREE.Group();
  tippedChair.position.set(-7.6, FY + 0.24, -10.5);
  tippedChair.rotation.set(1.35, 0.6, 0.25);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.42), agedWood);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.05), agedWood);
  back.position.set(0, 0.23, -0.18);
  tippedChair.add(seat, back);
  scene.add(tippedChair);

  // Interactive nursery music/note trigger
  const nurseryNote = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.04, 0.24),
    new THREE.MeshStandardMaterial({ color: '#d8ceb6', roughness: 0.85 })
  );
  nurseryNote.position.set(-6.5, FY + 0.84, -14.4);
  scene.add(nurseryNote);
  interactables.push({
    id: 'nursery_journal',
    kind: 'inspect',
    label: '[E] Read Child’s Sketchbook',
    object: nurseryNote,
    onInteract: () => {
      callbacks.onInspect(
        'NURSERY SKETCHBOOK',
        '"She walks the upstairs hall when the clock stops striking. If the lamps go out, climb the east attic steps or head down beneath the chapel to restart the basement generators."'
      );
    },
  });

  // ------------------------------------------------------------------
  // 4. 2F CURSED MUSIC & PORTRAIT PARLOR (x: -13..-5, z: -7..1)
  // ------------------------------------------------------------------
  addPortrait(-12.84, FY + 1.9, -3.0, Math.PI / 2, -0.09, 0, 0.95, 1.25);
  const parlorTable = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.78, 0.75), darkWood);
  parlorTable.position.set(-9.0, FY + 0.39, -3.0);
  scene.add(parlorTable);
  const parlorCloth = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.86), sheetMat);
  parlorCloth.rotation.x = -Math.PI / 2;
  parlorCloth.position.set(-9.0, FY + 0.79, -3.0);
  scene.add(parlorCloth);
  addCandleCluster(-9.0, FY + 0.8, -3.0, 3, true);
  colliders.push({
    id: 'parlor_table',
    minX: -9.6,
    maxX: -8.4,
    minZ: -3.45,
    maxZ: -2.55,
    minY: FY,
    maxY: FY + 1.0,
    active: true,
  });

  // ------------------------------------------------------------------
  // 5. 2F FORSAKEN ORATORY / CANDLE PRAYER CHAPEL (x: 5..13, z: -15..-7)
  // ------------------------------------------------------------------
  const bannerTex = createOratoryBannerTexture();
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(1.25, 2.3),
    new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.9, side: THREE.DoubleSide })
  );
  banner.position.set(9.0, FY + 2.15, -14.84);
  scene.add(banner);

  // Prayer altar + glowing candle row + interactive confession scroll
  const oratoryAltar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.98, 0.82), darkWood);
  oratoryAltar.position.set(9.0, FY + 0.49, -13.6);
  scene.add(oratoryAltar);
  colliders.push({
    id: 'oratory_altar',
    minX: 7.85,
    maxX: 10.15,
    minZ: -14.08,
    maxZ: -13.12,
    minY: FY,
    maxY: FY + 1.2,
    active: true,
  });
  addCandleCluster(8.2, FY + 0.99, -13.6, 3, false);
  addCandleCluster(9.8, FY + 0.99, -13.6, 3, true);

  // Two dark oak chapel pews
  for (const pz of [-11.3, -9.7]) {
    const pewSeat = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 0.48), agedWood);
    pewSeat.position.set(9.0, FY + 0.46, pz);
    const pewBack = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.56, 0.08), agedWood);
    pewBack.position.set(9.0, FY + 0.78, pz + 0.2);
    scene.add(pewSeat, pewBack);
  }
  colliders.push(
    { id: 'oratory_pew1', minX: 7.35, maxX: 10.65, minZ: -11.58, maxZ: -11.0, minY: FY, maxY: FY + 1.1, active: true },
    { id: 'oratory_pew2', minX: 7.35, maxX: 10.65, minZ: -9.98, maxZ: -9.4, minY: FY, maxY: FY + 1.1, active: true }
  );

  const confessionNote = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.04, 0.26),
    new THREE.MeshStandardMaterial({ color: '#dcd2ba', roughness: 0.85 })
  );
  confessionNote.position.set(9.0, FY + 1.0, -13.55);
  scene.add(confessionNote);
  interactables.push({
    id: 'oratory_confession',
    kind: 'inspect',
    label: '[E] Read Sister Madeline’s Confession',
    object: confessionNote,
    onInteract: () => {
      callbacks.onInspect(
        'SISTER MADELINE’S CONFESSION',
        '"The ritual seal below the prison holds what we buried in the crypt. Take the Warden Key from the Bell Tower, forge the Sanctum Master Key inside the Hidden Laboratory, and escape through the Attic above this hall."'
      );
    },
  });

  // ------------------------------------------------------------------
  // 6. WALL-HUGGING 2F -> 3F ATTIC STAIRCASE (East wall of 2F Gallery Hall)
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
      agedWood
    );
    step.position.set(ax, FY + t * aRise - 0.04, azStart - t * aRun);
    step.castShadow = true;
    step.receiveShadow = true;
    scene.add(step);
  }
  const atticRail = new THREE.Mesh(
    new THREE.BoxGeometry(0.065, 0.065, Math.hypot(aRun, aRise) + 0.2),
    darkIron
  );
  atticRail.position.set(3.16, FY + aRise / 2 + 0.88, (azStart + azEnd) / 2);
  atticRail.rotation.x = Math.atan2(aRise, aRun);
  scene.add(atticRail);

  return {
    update: (t: number, _dt: number) => {
      candleFlames.forEach((fl, idx) => {
        const s = 0.85 + Math.sin(t * 14 + idx * 2.1) * 0.2;
        fl.scale.set(1, s, 1);
      });
      candleLights.forEach((cl, idx) => {
        cl.intensity = 1.65 + Math.sin(t * 10 + idx * 2.9) * 0.3;
      });
    },
  };
}
