import * as THREE from 'three';

export interface GeneratedTextureBundle {
  albedo: THREE.Texture;
  normal: THREE.Texture;
  roughness: THREE.Texture;
  ao: THREE.Texture;
}

const SIZE = 512;

/** Deterministic seeded PRNG (Mulberry32) so every room looks cohesive and repeatable. */
function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tileable value noise on a periodic integer lattice. */
function makeTileableNoise(grid: number, seed: number): (u: number, v: number) => number {
  const rng = makeRng(seed);
  const vals = new Float32Array(grid * grid);
  for (let i = 0; i < vals.length; i++) vals[i] = rng();
  const sample = (ix: number, iy: number) => vals[((iy % grid + grid) % grid) * grid + ((ix % grid + grid) % grid)];
  return (u: number, v: number) => {
    const x = u * grid;
    const y = v * grid;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const n00 = sample(x0, y0);
    const n10 = sample(x0 + 1, y0);
    const n01 = sample(x0, y0 + 1);
    const n11 = sample(x0 + 1, y0 + 1);
    return (n00 * (1 - sx) + n10 * sx) * (1 - sy) + (n01 * (1 - sx) + n11 * sx) * sy;
  };
}

function fbmTile(u: number, v: number, layers: Array<(u: number, v: number) => number>): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (const fn of layers) {
    sum += fn(u, v) * amp;
    norm += amp;
    amp *= 0.5;
  }
  return sum / norm;
}

/** Converts a grayscale height canvas (0..255) into a seamless tangent-space normal map texture. */
function heightToNormalTexture(heightCanvas: HTMLCanvasElement, strength: number, maxAnisotropy: number): THREE.Texture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d')!;
  const src = hCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const img = outCtx.createImageData(w, h);
  const dst = img.data;

  const hAt = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = hAt(x - 1, y - 1);
      const t = hAt(x, y - 1);
      const tr = hAt(x + 1, y - 1);
      const l = hAt(x - 1, y);
      const r = hAt(x + 1, y);
      const bl = hAt(x - 1, y + 1);
      const b = hAt(x, y + 1);
      const br = hAt(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const nx = -dx;
      const ny = dy;
      const nz = 1.0;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);

      const i = (y * w + x) * 4;
      dst[i] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      dst[i + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      dst[i + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      dst[i + 3] = 255;
    }
  }
  outCtx.putImageData(img, 0, 0);
  return configureTexture(outCanvas, false, maxAnisotropy);
}

function configureTexture(canvas: HTMLCanvasElement, isColor: boolean, maxAnisotropy: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function makeCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = SIZE;
  c.height = SIZE;
  const g = c.getContext('2d')!;
  return [c, g];
}

function drawOgeeDiamond(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rw: number,
  rh: number,
  strokeStyle: string,
  lineWidth: number
): void {
  g.strokeStyle = strokeStyle;
  g.lineWidth = lineWidth;
  g.beginPath();
  g.moveTo(cx, cy - rh);
  g.bezierCurveTo(cx + rw * 0.15, cy - rh * 0.45, cx + rw * 0.95, cy - rh * 0.45, cx + rw, cy);
  g.bezierCurveTo(cx + rw * 0.95, cy + rh * 0.45, cx + rw * 0.15, cy + rh * 0.45, cx, cy + rh);
  g.bezierCurveTo(cx - rw * 0.15, cy + rh * 0.45, cx - rw * 0.95, cy + rh * 0.45, cx - rw, cy);
  g.bezierCurveTo(cx - rw * 0.95, cy - rh * 0.45, cx - rw * 0.15, cy - rh * 0.45, cx, cy - rh);
  g.stroke();
}

function drawDamaskMedallion(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  g.fillStyle = color;
  // Central vertical petal
  g.beginPath();
  g.moveTo(cx, cy - r * 0.82);
  g.quadraticCurveTo(cx + r * 0.28, cy - r * 0.25, cx, cy + r * 0.72);
  g.quadraticCurveTo(cx - r * 0.28, cy - r * 0.25, cx, cy - r * 0.82);
  g.fill();

  // Left & right curled leaves
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(cx, cy + r * 0.12);
    g.bezierCurveTo(
      cx + s * r * 0.65,
      cy - r * 0.05,
      cx + s * r * 0.78,
      cy - r * 0.48,
      cx + s * r * 0.26,
      cy - r * 0.42
    );
    g.bezierCurveTo(
      cx + s * r * 0.45,
      cy - r * 0.22,
      cx + s * r * 0.35,
      cy + r * 0.12,
      cx,
      cy + r * 0.28
    );
    g.fill();

    g.beginPath();
    g.moveTo(cx, cy + r * 0.46);
    g.quadraticCurveTo(cx + s * r * 0.42, cy + r * 0.48, cx + s * r * 0.56, cy + r * 0.14);
    g.quadraticCurveTo(cx + s * r * 0.24, cy + r * 0.24, cx, cy + r * 0.46);
    g.fill();
  }
}

/**
 * 1. Haunted Victorian Damask Wallpaper (NO red patches!)
 * Inspired by user references: faded slate-teal/sage-grey antique damask lattice
 * with subtle vertical cloth weave, peeling seams showing pale plaster, and damp patina.
 */
function buildMansionWallpaperDamask(maxAnisotropy: number): GeneratedTextureBundle {
  const [albedoC, ag] = makeCanvas();
  const [heightC, hg] = makeCanvas();
  const [roughC, rg] = makeCanvas();
  const [aoC, aog] = makeCanvas();

  const n1 = makeTileableNoise(6, 101);
  const n2 = makeTileableNoise(14, 202);
  const n3 = makeTileableNoise(32, 303);
  const layers = [n1, n2, n3];

  // Base faded slate-teal/dusty-sage antique wallpaper tone
  const aImg = ag.createImageData(SIZE, SIZE);
  const hImg = hg.createImageData(SIZE, SIZE);
  const rImg = rg.createImageData(SIZE, SIZE);
  const aoImg = aog.createImageData(SIZE, SIZE);

  for (let y = 0; y < SIZE; y++) {
    const v = y / SIZE;
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      const noise = fbmTile(u, v, layers);
      const weave = ((x % 2 === 0 ? 1 : -1) * 2.5 + (y % 4 === 0 ? -2 : 1)) * 0.6;
      const streak = Math.sin(u * Math.PI * 16 + n1(u, v * 0.5) * 4) * 0.5 + 0.5;
      const seam = Math.exp(-Math.pow(((u * 2) % 1) - 0.5, 2) / 0.00018);

      // Aged damp variation — dusty sage/teal-slate, zero red
      const baseShade = 0.78 + (noise - 0.5) * 0.28 - streak * 0.06 - seam * 0.14;
      const r = Math.round(THREE.MathUtils.clamp((68 + weave) * baseShade, 28, 128));
      const g = Math.round(THREE.MathUtils.clamp((84 + weave) * baseShade, 36, 146));
      const b = Math.round(THREE.MathUtils.clamp((86 + weave) * baseShade, 38, 148));

      const i = (y * SIZE + x) * 4;
      aImg.data[i] = r;
      aImg.data[i + 1] = g;
      aImg.data[i + 2] = b;
      aImg.data[i + 3] = 255;

      const hVal = Math.round(THREE.MathUtils.clamp(128 + (noise - 0.5) * 30 + weave * 3 - seam * 45, 0, 255));
      hImg.data[i] = hImg.data[i + 1] = hImg.data[i + 2] = hVal;
      hImg.data[i + 3] = 255;

      const rVal = Math.round(THREE.MathUtils.clamp(202 + (noise - 0.5) * 48 - streak * 18, 140, 248));
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rVal;
      rImg.data[i + 3] = 255;

      const aoVal = Math.round(THREE.MathUtils.clamp(235 - seam * 85 - (1 - noise) * 28, 110, 255));
      aoImg.data[i] = aoImg.data[i + 1] = aoImg.data[i + 2] = aoVal;
      aoImg.data[i + 3] = 255;
    }
  }
  ag.putImageData(aImg, 0, 0);
  hg.putImageData(hImg, 0, 0);
  rg.putImageData(rImg, 0, 0);
  aog.putImageData(aoImg, 0, 0);

  // Subtle repeating ogee diamond lattice & antique medallions (matching Reference #3 & #4)
  const cols = 4;
  const rows = 4;
  const cw = SIZE / cols;
  const ch = SIZE / rows;

  for (let row = -1; row <= rows; row++) {
    for (let col = -1; col <= cols; col++) {
      const cx = (col + (row % 2 === 0 ? 0 : 0.5)) * cw;
      const cy = row * ch;

      drawOgeeDiamond(ag, cx, cy, cw * 0.48, ch * 0.52, 'rgba(130, 148, 142, 0.30)', 2.4);
      drawOgeeDiamond(ag, cx, cy, cw * 0.42, ch * 0.45, 'rgba(32, 40, 42, 0.38)', 1.6);
      drawDamaskMedallion(ag, cx, cy, cw * 0.28, 'rgba(136, 152, 144, 0.28)');

      // Inner medallion ring highlight on normal/roughness/AO
      drawOgeeDiamond(hg, cx, cy, cw * 0.48, ch * 0.52, 'rgba(180,180,180,0.45)', 2.4);
      drawDamaskMedallion(hg, cx, cy, cw * 0.28, 'rgba(195,195,195,0.42)');

      drawOgeeDiamond(rg, cx, cy, cw * 0.48, ch * 0.52, 'rgba(155,155,155,0.5)', 2.4);
      drawDamaskMedallion(rg, cx, cy, cw * 0.28, 'rgba(148,148,148,0.5)');

      drawOgeeDiamond(aog, cx, cy, cw * 0.42, ch * 0.45, 'rgba(130,130,130,0.35)', 2.2);
    }
  }

  // Organic damp grime / subtle soot & sepia aging (NO bright blotches, NO red!)
  const rng = makeRng(7711);
  for (let i = 0; i < 45; i++) {
    const px = rng() * SIZE;
    const py = rng() * SIZE;
    const rx = 18 + rng() * 68;
    const ry = 28 + rng() * 110;
    const grad = ag.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
    const dark = rng() < 0.7;
    grad.addColorStop(0, dark ? 'rgba(20, 24, 22, 0.22)' : 'rgba(116, 118, 106, 0.10)');
    grad.addColorStop(1, 'rgba(20, 24, 22, 0)');
    ag.fillStyle = grad;
    ag.save();
    ag.translate(px, py);
    ag.scale(1, ry / rx);
    ag.beginPath();
    ag.arc(0, 0, rx, 0, Math.PI * 2);
    ag.fill();
    ag.restore();
  }

  // Fine dark vertical water drips along wallpaper seams
  for (let i = 0; i < 18; i++) {
    const sx = rng() * SIZE;
    const sy = rng() * SIZE * 0.4;
    const len = 40 + rng() * 140;
    const g = ag.createLinearGradient(sx, sy, sx, sy + len);
    g.addColorStop(0, 'rgba(18, 22, 18, 0.30)');
    g.addColorStop(1, 'rgba(18, 22, 18, 0)');
    ag.fillStyle = g;
    ag.fillRect(sx, sy, 2 + rng() * 4, len);
  }

  return {
    albedo: configureTexture(albedoC, true, maxAnisotropy),
    normal: heightToNormalTexture(heightC, 2.2, maxAnisotropy),
    roughness: configureTexture(roughC, false, maxAnisotropy),
    ao: configureTexture(aoC, false, maxAnisotropy),
  };
}

/**
 * 2. Aged Hotel Striped Sepia-Olive Damask Wallpaper (inspired by Reference #4)
 */
function buildHotelWallStriped(maxAnisotropy: number): GeneratedTextureBundle {
  const [albedoC, ag] = makeCanvas();
  const [heightC, hg] = makeCanvas();
  const [roughC, rg] = makeCanvas();
  const [aoC, aog] = makeCanvas();

  const n1 = makeTileableNoise(8, 404);
  const n2 = makeTileableNoise(24, 505);
  const aImg = ag.createImageData(SIZE, SIZE);
  const hImg = hg.createImageData(SIZE, SIZE);
  const rImg = rg.createImageData(SIZE, SIZE);
  const aoImg = aog.createImageData(SIZE, SIZE);

  for (let y = 0; y < SIZE; y++) {
    const v = y / SIZE;
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      const noise = fbmTile(u, v, [n1, n2]);
      const stripe = Math.sin(u * Math.PI * 16) > 0 ? 1 : 0;
      const edge = Math.abs(Math.sin(u * Math.PI * 16));
      const pinstripe = edge < 0.08 ? 1 : 0;

      const base = stripe ? 1.0 : 0.80;
      const shade = base * (0.82 + (noise - 0.5) * 0.28);
      const i = (y * SIZE + x) * 4;
      aImg.data[i] = Math.round(THREE.MathUtils.clamp((pinstripe ? 92 : 76) * shade, 26, 132));
      aImg.data[i + 1] = Math.round(THREE.MathUtils.clamp((pinstripe ? 84 : 72) * shade, 24, 124));
      aImg.data[i + 2] = Math.round(THREE.MathUtils.clamp((pinstripe ? 64 : 58) * shade, 20, 102));
      aImg.data[i + 3] = 255;

      const hVal = Math.round(THREE.MathUtils.clamp(128 + (stripe ? 14 : -8) + (noise - 0.5) * 28, 0, 255));
      hImg.data[i] = hImg.data[i + 1] = hImg.data[i + 2] = hVal;
      hImg.data[i + 3] = 255;

      const rVal = Math.round(THREE.MathUtils.clamp((stripe ? 185 : 225) + (noise - 0.5) * 35, 130, 250));
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rVal;
      rImg.data[i + 3] = 255;

      const aoVal = Math.round(THREE.MathUtils.clamp(240 - pinstripe * 40 - (1 - noise) * 28, 120, 255));
      aoImg.data[i] = aoImg.data[i + 1] = aoImg.data[i + 2] = aoVal;
      aoImg.data[i + 3] = 255;
    }
  }
  ag.putImageData(aImg, 0, 0);
  hg.putImageData(hImg, 0, 0);
  rg.putImageData(rImg, 0, 0);
  aog.putImageData(aoImg, 0, 0);

  // Subtle tarnished antique damask diamonds inside the lighter stripes
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const cx = (col + 0.5) * (SIZE / 4);
      const cy = (row + 0.5) * (SIZE / 4);
      drawOgeeDiamond(ag, cx, cy, 26, 46, 'rgba(138, 122, 88, 0.22)', 1.5);
      drawDamaskMedallion(ag, cx, cy, 18, 'rgba(128, 114, 82, 0.20)');
    }
  }

  return {
    albedo: configureTexture(albedoC, true, maxAnisotropy),
    normal: heightToNormalTexture(heightC, 1.8, maxAnisotropy),
    roughness: configureTexture(roughC, false, maxAnisotropy),
    ao: configureTexture(aoC, false, maxAnisotropy),
  };
}

/**
 * 3. Dark Fluted Antique Wood Wainscoting (inspired by Reference #3 & #4)
 */
function buildMansionWainscoting(maxAnisotropy: number): GeneratedTextureBundle {
  const [albedoC, ag] = makeCanvas();
  const [heightC, hg] = makeCanvas();
  const [roughC, rg] = makeCanvas();
  const [aoC, aog] = makeCanvas();

  const n1 = makeTileableNoise(10, 606);
  const n2 = makeTileableNoise(28, 707);

  const aImg = ag.createImageData(SIZE, SIZE);
  const hImg = hg.createImageData(SIZE, SIZE);
  const rImg = rg.createImageData(SIZE, SIZE);
  const aoImg = aog.createImageData(SIZE, SIZE);

  const panelCount = 4;
  for (let y = 0; y < SIZE; y++) {
    const v = y / SIZE;
    const isTopRail = v < 0.09;
    const isBottomBase = v > 0.88;
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      const noise = fbmTile(u, v, [n1, n2]);
      const woodGrain = Math.sin((u * 48 + n1(u * 0.5, v * 4) * 3.5) * Math.PI) * 0.5 + 0.5;
      const pu = (u * panelCount) % 1;
      const inRecess = !isTopRail && !isBottomBase && pu > 0.16 && pu < 0.84 && v > 0.18 && v < 0.80;
      const inBevel =
        !isTopRail &&
        !isBottomBase &&
        !inRecess &&
        pu > 0.10 &&
        pu < 0.90 &&
        v > 0.13 &&
        v < 0.85;
      const seam = pu < 0.025 || pu > 0.975;

      let height = 165;
      let ao = 235;
      let shade = 1.0;

      if (isTopRail) {
        height = 225 - Math.abs(v - 0.045) * 400;
        shade = 1.12;
        ao = 240;
      } else if (isBottomBase) {
        height = 215;
        shade = 0.85;
        ao = 210;
      } else if (inRecess) {
        height = 95;
        shade = 0.82;
        ao = 195;
      } else if (inBevel) {
        height = 135;
        shade = 0.94;
        ao = 170;
      } else if (seam) {
        height = 60;
        shade = 0.55;
        ao = 115;
      }

      // Dusty damp darkening near the floor
      const damp = 1 - Math.max(0, (v - 0.65) * 0.35);
      const tone = shade * damp * (0.82 + woodGrain * 0.18 + (noise - 0.5) * 0.16);

      const i = (y * SIZE + x) * 4;
      aImg.data[i] = Math.round(THREE.MathUtils.clamp(64 * tone, 18, 108));
      aImg.data[i + 1] = Math.round(THREE.MathUtils.clamp(53 * tone, 16, 92));
      aImg.data[i + 2] = Math.round(THREE.MathUtils.clamp(44 * tone, 14, 78));
      aImg.data[i + 3] = 255;

      const hVal = Math.round(THREE.MathUtils.clamp(height + (woodGrain - 0.5) * 14, 0, 255));
      hImg.data[i] = hImg.data[i + 1] = hImg.data[i + 2] = hVal;
      hImg.data[i + 3] = 255;

      const rVal = Math.round(THREE.MathUtils.clamp(165 + (noise - 0.5) * 45 + (inRecess ? 20 : 0), 105, 240));
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rVal;
      rImg.data[i + 3] = 255;

      aoImg.data[i] = aoImg.data[i + 1] = aoImg.data[i + 2] = Math.round(ao);
      aoImg.data[i + 3] = 255;
    }
  }
  ag.putImageData(aImg, 0, 0);
  hg.putImageData(hImg, 0, 0);
  rg.putImageData(rImg, 0, 0);
  aog.putImageData(aoImg, 0, 0);

  return {
    albedo: configureTexture(albedoC, true, maxAnisotropy),
    normal: heightToNormalTexture(heightC, 2.8, maxAnisotropy),
    roughness: configureTexture(roughC, false, maxAnisotropy),
    ao: configureTexture(aoC, false, maxAnisotropy),
  };
}

/**
 * 4. Haunted Weathered Basement Stone & Aged Masonry (replaces flat red brick_aged!)
 * Inspired by Reference #2 (image_d4e228b0.png): warm dusty taupe-grey stone/plaster
 * with damp darkening, crumbling mortar recesses, and gritty mineral weathering.
 */
function buildWeatheredBasementMasonry(maxAnisotropy: number, withMoss: boolean): GeneratedTextureBundle {
  const [albedoC, ag] = makeCanvas();
  const [heightC, hg] = makeCanvas();
  const [roughC, rg] = makeCanvas();
  const [aoC, aog] = makeCanvas();

  const n1 = makeTileableNoise(6, withMoss ? 811 : 821);
  const n2 = makeTileableNoise(16, withMoss ? 812 : 822);
  const n3 = makeTileableNoise(40, withMoss ? 813 : 823);
  const rng = makeRng(withMoss ? 9001 : 9002);

  // Subtle base plaster/mortar fill
  ag.fillStyle = withMoss ? '#3d3e38' : '#4a433b';
  ag.fillRect(0, 0, SIZE, SIZE);
  hg.fillStyle = '#383838';
  hg.fillRect(0, 0, SIZE, SIZE);
  rg.fillStyle = '#e8e8e8';
  rg.fillRect(0, 0, SIZE, SIZE);
  aog.fillStyle = '#707070';
  aog.fillRect(0, 0, SIZE, SIZE);

  const rows = withMoss ? 6 : 8;
  const cols = withMoss ? 3 : 4;
  const bh = SIZE / rows;
  const bw = SIZE / cols;
  const mortar = withMoss ? 5 : 4;

  for (let row = 0; row < rows; row++) {
    const offset = row % 2 === 0 ? 0 : bw * 0.5;
    for (let col = -1; col <= cols; col++) {
      const bx = col * bw + offset + mortar * 0.5;
      const by = row * bh + mortar * 0.5;
      const w = bw - mortar;
      const h = bh - mortar;
      const vShift = (rng() - 0.5) * 26;

      // Muted taupe-grey / weathered charcoal stone — ZERO red blocks
      const baseR = (withMoss ? 84 : 96) + vShift;
      const baseG = (withMoss ? 84 : 89) + vShift * 0.92;
      const baseB = (withMoss ? 78 : 79) + vShift * 0.85;

      ag.fillStyle = `rgb(${Math.round(baseR)}, ${Math.round(baseG)}, ${Math.round(baseB)})`;
      ag.fillRect(bx, by, w, h);

      // Subtle bevel edge highlight & shadow inside stone
      ag.strokeStyle = 'rgba(255,248,236,0.06)';
      ag.lineWidth = 2;
      ag.strokeRect(bx + 1, by + 1, w - 2, h - 2);
      ag.strokeStyle = 'rgba(0,0,0,0.22)';
      ag.strokeRect(bx, by, w, h);

      const hBlock = 158 + Math.round((rng() - 0.5) * 44);
      hg.fillStyle = `rgb(${hBlock},${hBlock},${hBlock})`;
      hg.fillRect(bx + 1, by + 1, w - 2, h - 2);

      const rBlock = 205 + Math.round((rng() - 0.5) * 32);
      rg.fillStyle = `rgb(${rBlock},${rBlock},${rBlock})`;
      rg.fillRect(bx, by, w, h);

      aog.fillStyle = '#e6e6e6';
      aog.fillRect(bx + 3, by + 3, w - 6, h - 6);
    }
  }

  // Pixel-level surface grit, mineral efflorescence, damp gradient, and optional muted moss
  const aImg = ag.getImageData(0, 0, SIZE, SIZE);
  const hImg = hg.getImageData(0, 0, SIZE, SIZE);
  const rImg = rg.getImageData(0, 0, SIZE, SIZE);
  const aoImg = aog.getImageData(0, 0, SIZE, SIZE);

  for (let y = 0; y < SIZE; y++) {
    const v = y / SIZE;
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      const noise = fbmTile(u, v, [n1, n2, n3]);
      const grit = (n3(u, v) - 0.5) * 28;
      const damp = Math.pow(v, 2.2) * 0.24;
      const patch = n1(u, v);

      const i = (y * SIZE + x) * 4;
      let r = (aImg.data[i] + grit) * (0.82 + noise * 0.36) * (1 - damp);
      let g = (aImg.data[i + 1] + grit) * (0.82 + noise * 0.36) * (1 - damp);
      let b = (aImg.data[i + 2] + grit) * (0.82 + noise * 0.36) * (1 - damp);

      if (withMoss && patch > 0.63) {
        const m = THREE.MathUtils.clamp((patch - 0.63) * 3.0, 0, 0.55);
        r = r * (1 - m) + 52 * m;
        g = g * (1 - m) + 66 * m;
        b = b * (1 - m) + 48 * m;
      }

      aImg.data[i] = Math.round(THREE.MathUtils.clamp(r, 18, 168));
      aImg.data[i + 1] = Math.round(THREE.MathUtils.clamp(g, 18, 168));
      aImg.data[i + 2] = Math.round(THREE.MathUtils.clamp(b, 16, 158));

      hImg.data[i] = hImg.data[i + 1] = hImg.data[i + 2] = Math.round(
        THREE.MathUtils.clamp(hImg.data[i] + (noise - 0.5) * 42 + grit * 0.7, 0, 255)
      );

      // Damp areas near bottom are slightly glossier
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = Math.round(
        THREE.MathUtils.clamp(rImg.data[i] - damp * 110 + (noise - 0.5) * 28, 100, 250)
      );

      aoImg.data[i] = aoImg.data[i + 1] = aoImg.data[i + 2] = Math.round(
        THREE.MathUtils.clamp(aoImg.data[i] - (1 - noise) * 42, 70, 255)
      );
    }
  }
  ag.putImageData(aImg, 0, 0);
  hg.putImageData(hImg, 0, 0);
  rg.putImageData(rImg, 0, 0);
  aog.putImageData(aoImg, 0, 0);

  return {
    albedo: configureTexture(albedoC, true, maxAnisotropy),
    normal: heightToNormalTexture(heightC, 3.0, maxAnisotropy),
    roughness: configureTexture(roughC, false, maxAnisotropy),
    ao: configureTexture(aoC, false, maxAnisotropy),
  };
}

/**
 * 5. Haunted Asylum / Hospital Ceramic Tiles (inspired directly by Reference #1 image_50980026.png!)
 * - upper mode: grimy off-white / pale grey-cream square tiles with dark grout & rust drips
 * - wainscot mode: muted dusty sage/sea-green glazed ceramic tiles with dark cap rail
 */
function buildHospitalTiles(mode: 'upper' | 'wainscot', maxAnisotropy: number): GeneratedTextureBundle {
  const [albedoC, ag] = makeCanvas();
  const [heightC, hg] = makeCanvas();
  const [roughC, rg] = makeCanvas();
  const [aoC, aog] = makeCanvas();

  const n1 = makeTileableNoise(7, mode === 'upper' ? 1101 : 1201);
  const n2 = makeTileableNoise(22, mode === 'upper' ? 1102 : 1202);
  const rng = makeRng(mode === 'upper' ? 1301 : 1302);

  // Dark aged grout base
  ag.fillStyle = '#242926';
  ag.fillRect(0, 0, SIZE, SIZE);
  hg.fillStyle = '#2a2a2a';
  hg.fillRect(0, 0, SIZE, SIZE);
  rg.fillStyle = '#ededed';
  rg.fillRect(0, 0, SIZE, SIZE);
  aog.fillStyle = '#757575';
  aog.fillRect(0, 0, SIZE, SIZE);

  const count = mode === 'upper' ? 8 : 6;
  const step = SIZE / count;
  const grout = 4;

  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      const tx = col * step + grout * 0.5;
      const ty = row * step + grout * 0.5;
      const tw = step - grout;
      const th = step - grout;

      const vary = (rng() - 0.5) * 18;
      let r: number, g: number, b: number;
      if (mode === 'upper') {
        // Grimy aged cream/bone ceramic tile from Reference #1
        r = 148 + vary;
        g = 152 + vary;
        b = 142 + vary * 0.9;
      } else {
        // Muted dusty sage/teal-green lower wainscot tile from Reference #1
        r = 68 + vary * 0.7;
        g = 98 + vary * 0.9;
        b = 92 + vary * 0.85;
      }

      ag.fillStyle = `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
      ag.fillRect(tx, ty, tw, th);

      // Subtle glazed tile bevel highlight
      ag.strokeStyle = 'rgba(255,255,250,0.14)';
      ag.lineWidth = 1.5;
      ag.strokeRect(tx + 1, ty + 1, tw - 2, th - 2);

      // Occasional hairline cracked tile
      if (rng() < 0.08) {
        ag.strokeStyle = 'rgba(24,28,25,0.65)';
        ag.lineWidth = 1.2;
        ag.beginPath();
        ag.moveTo(tx + rng() * tw, ty);
        ag.lineTo(tx + tw * 0.5 + (rng() - 0.5) * 14, ty + th * 0.5);
        ag.lineTo(tx + rng() * tw, ty + th);
        ag.stroke();
      }

      hg.fillStyle = '#d4d4d4';
      hg.fillRect(tx + 1, ty + 1, tw - 2, th - 2);

      // Ceramic tiles are satin-glossy so flashlight glides across them like Reference #1!
      const rv = 78 + Math.round((rng() - 0.5) * 28);
      rg.fillStyle = `rgb(${rv},${rv},${rv})`;
      rg.fillRect(tx, ty, tw, th);

      aog.fillStyle = '#f2f2f2';
      aog.fillRect(tx + 2, ty + 2, tw - 4, th - 4);
    }
  }

  // Dark bullnose cap rail along the top of the teal wainscot band
  if (mode === 'wainscot') {
    ag.fillStyle = '#2d3f3c';
    ag.fillRect(0, 0, SIZE, 14);
    ag.fillStyle = '#4f6964';
    ag.fillRect(0, 14, SIZE, 6);
    hg.fillStyle = '#f2f2f2';
    hg.fillRect(0, 0, SIZE, 18);
  }

  // Grime, water stains & subtle rust streaks near grout lines
  const aImg = ag.getImageData(0, 0, SIZE, SIZE);
  const rImg = rg.getImageData(0, 0, SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    const v = y / SIZE;
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      const noise = fbmTile(u, v, [n1, n2]);
      const stain = Math.pow(noise, 2.0) * 0.25;
      const i = (y * SIZE + x) * 4;
      aImg.data[i] = Math.round(THREE.MathUtils.clamp(aImg.data[i] * (0.94 - stain * 0.45), 16, 210));
      aImg.data[i + 1] = Math.round(THREE.MathUtils.clamp(aImg.data[i + 1] * (0.94 - stain * 0.48), 18, 210));
      aImg.data[i + 2] = Math.round(THREE.MathUtils.clamp(aImg.data[i + 2] * (0.92 - stain * 0.52), 16, 200));

      // Grime dulls the glossy glaze
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = Math.round(
        THREE.MathUtils.clamp(rImg.data[i] + stain * 180, 58, 240)
      );
    }
  }
  ag.putImageData(aImg, 0, 0);
  rg.putImageData(rImg, 0, 0);

  return {
    albedo: configureTexture(albedoC, true, maxAnisotropy),
    normal: heightToNormalTexture(heightC, 2.4, maxAnisotropy),
    roughness: configureTexture(roughC, false, maxAnisotropy),
    ao: configureTexture(aoC, false, maxAnisotropy),
  };
}

/**
 * 6. Raw Haunted Concrete / Cellar Plaster (inspired by Reference #2 image_d4e228b0.png)
 */
function buildBunkerConcrete(maxAnisotropy: number): GeneratedTextureBundle {
  const [albedoC, ag] = makeCanvas();
  const [heightC, hg] = makeCanvas();
  const [roughC, rg] = makeCanvas();
  const [aoC, aog] = makeCanvas();

  const n1 = makeTileableNoise(6, 1401);
  const n2 = makeTileableNoise(18, 1402);
  const n3 = makeTileableNoise(44, 1403);

  const aImg = ag.createImageData(SIZE, SIZE);
  const hImg = hg.createImageData(SIZE, SIZE);
  const rImg = rg.createImageData(SIZE, SIZE);
  const aoImg = aog.createImageData(SIZE, SIZE);

  for (let y = 0; y < SIZE; y++) {
    const v = y / SIZE;
    const hSeam = Math.min(Math.abs(v - 0.5), Math.min(v, 1 - v)) < 0.008;
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      const vSeam = Math.min(Math.abs(u - 0.5), Math.min(u, 1 - u)) < 0.008;
      const seam = hSeam || vSeam;
      const noise = fbmTile(u, v, [n1, n2, n3]);
      const damp = Math.pow(v, 2.0) * 0.22;

      const base = (0.76 + noise * 0.42) * (1 - damp) * (seam ? 0.68 : 1.0);
      const i = (y * SIZE + x) * 4;
      aImg.data[i] = Math.round(THREE.MathUtils.clamp(104 * base, 24, 165));
      aImg.data[i + 1] = Math.round(THREE.MathUtils.clamp(99 * base, 22, 158));
      aImg.data[i + 2] = Math.round(THREE.MathUtils.clamp(90 * base, 20, 148));
      aImg.data[i + 3] = 255;

      const hVal = Math.round(THREE.MathUtils.clamp(128 + (noise - 0.5) * 65 - (seam ? 60 : 0), 0, 255));
      hImg.data[i] = hImg.data[i + 1] = hImg.data[i + 2] = hVal;
      hImg.data[i + 3] = 255;

      const rVal = Math.round(THREE.MathUtils.clamp(212 - damp * 95 + (noise - 0.5) * 38, 120, 250));
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rVal;
      rImg.data[i + 3] = 255;

      const aoVal = Math.round(THREE.MathUtils.clamp(235 - (seam ? 90 : 0) - (1 - noise) * 40, 80, 255));
      aoImg.data[i] = aoImg.data[i + 1] = aoImg.data[i + 2] = aoVal;
      aoImg.data[i + 3] = 255;
    }
  }
  ag.putImageData(aImg, 0, 0);
  hg.putImageData(hImg, 0, 0);
  rg.putImageData(rImg, 0, 0);
  aog.putImageData(aoImg, 0, 0);

  // Formwork tie-rod recessed holes
  for (const hx of [0.15, 0.35, 0.65, 0.85]) {
    for (const hy of [0.22, 0.78]) {
      const cx = hx * SIZE;
      const cy = hy * SIZE;
      ag.fillStyle = 'rgba(28,26,24,0.65)';
      ag.beginPath();
      ag.arc(cx, cy, 4.5, 0, Math.PI * 2);
      ag.fill();
      hg.fillStyle = '#181818';
      hg.beginPath();
      hg.arc(cx, cy, 5, 0, Math.PI * 2);
      hg.fill();
      aog.fillStyle = '#404040';
      aog.beginPath();
      aog.arc(cx, cy, 7, 0, Math.PI * 2);
      aog.fill();
    }
  }

  return {
    albedo: configureTexture(albedoC, true, maxAnisotropy),
    normal: heightToNormalTexture(heightC, 2.5, maxAnisotropy),
    roughness: configureTexture(roughC, false, maxAnisotropy),
    ao: configureTexture(aoC, false, maxAnisotropy),
  };
}

/**
 * 7. Damp Basement Ochre-Stained Concrete (inspired by user basement reference images)
 * Grimy raw cellar concrete with yellowish ochre lower plaster stain & wet floorline darkening.
 */
function buildBasementOchreConcrete(maxAnisotropy: number): GeneratedTextureBundle {
  const [albedoC, ag] = makeCanvas();
  const [heightC, hg] = makeCanvas();
  const [roughC, rg] = makeCanvas();
  const [aoC, aog] = makeCanvas();

  const n1 = makeTileableNoise(6, 1501);
  const n2 = makeTileableNoise(16, 1502);
  const n3 = makeTileableNoise(38, 1503);

  const aImg = ag.createImageData(SIZE, SIZE);
  const hImg = hg.createImageData(SIZE, SIZE);
  const rImg = rg.createImageData(SIZE, SIZE);
  const aoImg = aog.createImageData(SIZE, SIZE);

  for (let y = 0; y < SIZE; y++) {
    const v = y / SIZE;
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      const noise = fbmTile(u, v, [n1, n2, n3]);
      const blotch = n1(u, v * 0.7);
      const damp = Math.pow(v, 1.8) * 0.34;
      const seam = Math.min(Math.abs(v - 0.48 + (blotch - 0.5) * 0.08), 1) < 0.014 ? 1 : 0;
      const isOchreBand = v > 0.48 + (blotch - 0.5) * 0.08;

      let r: number, g: number, b: number;
      if (isOchreBand) {
        const shade = (0.72 + noise * 0.45) * (1 - damp * 0.7);
        r = 142 * shade;
        g = 112 * shade;
        b = 58 * shade;
      } else {
        const shade = (0.68 + noise * 0.42) * (seam ? 0.65 : 1.0);
        r = 88 * shade;
        g = 86 * shade;
        b = 76 * shade;
      }

      const i = (y * SIZE + x) * 4;
      aImg.data[i] = Math.round(THREE.MathUtils.clamp(r, 18, 178));
      aImg.data[i + 1] = Math.round(THREE.MathUtils.clamp(g, 16, 154));
      aImg.data[i + 2] = Math.round(THREE.MathUtils.clamp(b, 12, 108));
      aImg.data[i + 3] = 255;

      hImg.data[i] = hImg.data[i + 1] = hImg.data[i + 2] = Math.round(
        THREE.MathUtils.clamp(128 + (noise - 0.5) * 85 - seam * 55 + (isOchreBand ? 18 : 0), 0, 255)
      );
      hImg.data[i + 3] = 255;

      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = Math.round(
        THREE.MathUtils.clamp(215 - damp * 115 + (noise - 0.5) * 35, 95, 250)
      );
      rImg.data[i + 3] = 255;

      aoImg.data[i] = aoImg.data[i + 1] = aoImg.data[i + 2] = Math.round(
        THREE.MathUtils.clamp(235 - seam * 85 - (1 - noise) * 46, 72, 255)
      );
      aoImg.data[i + 3] = 255;
    }
  }
  ag.putImageData(aImg, 0, 0);
  hg.putImageData(hImg, 0, 0);
  rg.putImageData(rImg, 0, 0);
  aog.putImageData(aoImg, 0, 0);

  return {
    albedo: configureTexture(albedoC, true, maxAnisotropy),
    normal: heightToNormalTexture(heightC, 2.9, maxAnisotropy),
    roughness: configureTexture(roughC, false, maxAnisotropy),
    ao: configureTexture(aoC, false, maxAnisotropy),
  };
}

/**
 * 8. Damp Moldy Green Cellar Concrete (inspired by collage basement cells & corridor)
 */
function buildBasementGreenConcrete(maxAnisotropy: number): GeneratedTextureBundle {
  const [albedoC, ag] = makeCanvas();
  const [heightC, hg] = makeCanvas();
  const [roughC, rg] = makeCanvas();
  const [aoC, aog] = makeCanvas();

  const n1 = makeTileableNoise(6, 1601);
  const n2 = makeTileableNoise(16, 1602);
  const n3 = makeTileableNoise(36, 1603);

  const aImg = ag.createImageData(SIZE, SIZE);
  const hImg = hg.createImageData(SIZE, SIZE);
  const rImg = rg.createImageData(SIZE, SIZE);
  const aoImg = aog.createImageData(SIZE, SIZE);

  for (let y = 0; y < SIZE; y++) {
    const v = y / SIZE;
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      const noise = fbmTile(u, v, [n1, n2, n3]);
      const moss = THREE.MathUtils.clamp((n1(u, v) - 0.38) * 2.1, 0, 1);
      const damp = Math.pow(v, 1.9) * 0.30;
      const band = v > 0.54 ? 1 : 0;

      const base = (0.72 + noise * 0.44) * (1 - damp * 0.72);
      const r = (band ? 54 : 84) * (1 - moss * 0.25) * base;
      const g = (band ? 76 : 94) * (1 + moss * 0.08) * base;
      const b = (band ? 60 : 78) * (1 - moss * 0.22) * base;

      const i = (y * SIZE + x) * 4;
      aImg.data[i] = Math.round(THREE.MathUtils.clamp(r, 18, 152));
      aImg.data[i + 1] = Math.round(THREE.MathUtils.clamp(g, 24, 166));
      aImg.data[i + 2] = Math.round(THREE.MathUtils.clamp(b, 18, 144));
      aImg.data[i + 3] = 255;

      hImg.data[i] = hImg.data[i + 1] = hImg.data[i + 2] = Math.round(
        THREE.MathUtils.clamp(128 + (noise - 0.5) * 90, 0, 255)
      );
      hImg.data[i + 3] = 255;

      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = Math.round(
        THREE.MathUtils.clamp(210 - damp * 110 - moss * 30, 88, 248)
      );
      rImg.data[i + 3] = 255;

      aoImg.data[i] = aoImg.data[i + 1] = aoImg.data[i + 2] = Math.round(
        THREE.MathUtils.clamp(235 - (1 - noise) * 52, 74, 255)
      );
      aoImg.data[i + 3] = 255;
    }
  }
  ag.putImageData(aImg, 0, 0);
  hg.putImageData(hImg, 0, 0);
  rg.putImageData(rImg, 0, 0);
  aog.putImageData(aoImg, 0, 0);

  return {
    albedo: configureTexture(albedoC, true, maxAnisotropy),
    normal: heightToNormalTexture(heightC, 2.8, maxAnisotropy),
    roughness: configureTexture(roughC, false, maxAnisotropy),
    ao: configureTexture(aoC, false, maxAnisotropy),
  };
}

/**
 * 9. Wet Cobblestone / Flagstone Basement Floor with Glossy Damp Patches
 */
function buildBasementWetStoneFloor(maxAnisotropy: number): GeneratedTextureBundle {
  const [albedoC, ag] = makeCanvas();
  const [heightC, hg] = makeCanvas();
  const [roughC, rg] = makeCanvas();
  const [aoC, aog] = makeCanvas();

  const n1 = makeTileableNoise(6, 1701);
  const n2 = makeTileableNoise(18, 1702);
  const rng = makeRng(1703);

  ag.fillStyle = '#1e1f1c';
  ag.fillRect(0, 0, SIZE, SIZE);
  hg.fillStyle = '#252525';
  hg.fillRect(0, 0, SIZE, SIZE);
  rg.fillStyle = '#606060';
  rg.fillRect(0, 0, SIZE, SIZE);
  aog.fillStyle = '#585858';
  aog.fillRect(0, 0, SIZE, SIZE);

  const rows = 5;
  const cols = 5;
  const sw = SIZE / cols;
  const sh = SIZE / rows;
  for (let row = 0; row < rows; row++) {
    const off = row % 2 === 0 ? 0 : sw * 0.45;
    for (let col = -1; col <= cols; col++) {
      const sx = col * sw + off + 3;
      const sy = row * sh + 3;
      const w = sw - 6;
      const h = sh - 6;
      const v = (rng() - 0.5) * 20;
      ag.fillStyle = `rgb(${Math.round(70 + v)}, ${Math.round(69 + v)}, ${Math.round(64 + v)})`;
      ag.fillRect(sx, sy, w, h);

      const hv = 150 + Math.round((rng() - 0.5) * 42);
      hg.fillStyle = `rgb(${hv},${hv},${hv})`;
      hg.fillRect(sx + 2, sy + 2, w - 4, h - 4);

      const rv = 148 + Math.round((rng() - 0.5) * 40);
      rg.fillStyle = `rgb(${rv},${rv},${rv})`;
      rg.fillRect(sx, sy, w, h);

      aog.fillStyle = '#e0e0e0';
      aog.fillRect(sx + 4, sy + 4, w - 8, h - 8);
    }
  }

  // Glossy wet puddle sheen patches across stone slabs
  const aImg = ag.getImageData(0, 0, SIZE, SIZE);
  const rImg = rg.getImageData(0, 0, SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    const v = y / SIZE;
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      const noise = fbmTile(u, v, [n1, n2]);
      const puddle = THREE.MathUtils.clamp((n1(u, v) - 0.56) * 3.8, 0, 1);
      const i = (y * SIZE + x) * 4;
      const shade = (0.78 + noise * 0.36) * (1 - puddle * 0.32);
      aImg.data[i] = Math.round(THREE.MathUtils.clamp(aImg.data[i] * shade, 14, 140));
      aImg.data[i + 1] = Math.round(THREE.MathUtils.clamp(aImg.data[i + 1] * shade, 14, 140));
      aImg.data[i + 2] = Math.round(THREE.MathUtils.clamp(aImg.data[i + 2] * shade, 12, 134));
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = Math.round(
        THREE.MathUtils.clamp(rImg.data[i] * (1 - puddle * 0.78), 22, 240)
      );
    }
  }
  ag.putImageData(aImg, 0, 0);
  rg.putImageData(rImg, 0, 0);

  return {
    albedo: configureTexture(albedoC, true, maxAnisotropy),
    normal: heightToNormalTexture(heightC, 3.1, maxAnisotropy),
    roughness: configureTexture(roughC, false, maxAnisotropy),
    ao: configureTexture(aoC, false, maxAnisotropy),
  };
}

/**
 * 10. Photorealistic Aged Attic Wood (floorboards, roof sheathing, or vertical wall planks)
 */
function buildAtticWoodTexture(
  variant: 'floor' | 'roof' | 'wall',
  maxAnisotropy: number
): GeneratedTextureBundle {
  const [albedoC, ag] = makeCanvas();
  const [heightC, hg] = makeCanvas();
  const [roughC, rg] = makeCanvas();
  const [aoC, aog] = makeCanvas();

  const seed = variant === 'floor' ? 1801 : variant === 'roof' ? 1901 : 2001;
  const n1 = makeTileableNoise(6, seed);
  const n2 = makeTileableNoise(18, seed + 1);
  const n3 = makeTileableNoise(48, seed + 2);
  const rng = makeRng(seed + 3);

  const plankCount = variant === 'floor' ? 6 : variant === 'roof' ? 7 : 8;
  const isVertical = variant === 'wall';

  const plankTone: number[] = [];
  const plankShift: number[] = [];
  for (let p = 0; p < plankCount; p++) {
    plankTone.push(0.78 + rng() * 0.44);
    plankShift.push(rng() * 10);
  }

  const aImg = ag.createImageData(SIZE, SIZE);
  const hImg = hg.createImageData(SIZE, SIZE);
  const rImg = rg.createImageData(SIZE, SIZE);
  const aoImg = aog.createImageData(SIZE, SIZE);

  for (let y = 0; y < SIZE; y++) {
    const v = y / SIZE;
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      const across = isVertical ? u : v;
      const along = isVertical ? v : u;

      const pIdx = Math.min(plankCount - 1, Math.floor(across * plankCount));
      const pFrac = (across * plankCount) % 1;
      const pTone = plankTone[pIdx];
      const pOff = plankShift[pIdx];

      // Occasional end-to-end staggered board seam
      const buttPos = ((pIdx * 0.37) % 0.8) + 0.1;
      const buttGap = Math.abs(along - buttPos) < 0.004;
      const edgeGap = pFrac < 0.028 || pFrac > 0.972 || buttGap;

      // Multi-frequency wood grain & growth ring knots
      const warp = n1(u + pOff * 0.1, v) * 0.18 + n2(u, v) * 0.06;
      const ring = Math.sin((pFrac * 18 + warp * 24 + pOff) * Math.PI) * 0.5 + 0.5;
      const fineFiber = n3(isVertical ? u * 2.5 : u * 0.35, isVertical ? v * 0.35 : v * 2.5);
      const dust = THREE.MathUtils.clamp((n1(u * 1.1, v * 1.1) - 0.54) * 2.2, 0, 0.45);
      const grime = fbmTile(u, v, [n1, n2]);

      let baseR: number;
      let baseG: number;
      let baseB: number;
      if (variant === 'floor') {
        baseR = 88;
        baseG = 66;
        baseB = 46;
      } else if (variant === 'roof') {
        baseR = 64;
        baseG = 48;
        baseB = 34;
      } else {
        baseR = 78;
        baseG = 62;
        baseB = 46;
      }

      const shade = edgeGap
        ? 0.24
        : pTone * (0.72 + ring * 0.26 + (fineFiber - 0.5) * 0.2) * (0.82 + grime * 0.26);

      // Subtle dusty pale ash veil over high rough areas
      const r = baseR * shade * (1 - dust * 0.3) + 128 * (dust * 0.3);
      const g = baseG * shade * (1 - dust * 0.3) + 124 * (dust * 0.3);
      const b = baseB * shade * (1 - dust * 0.3) + 114 * (dust * 0.3);

      const i = (y * SIZE + x) * 4;
      aImg.data[i] = Math.round(THREE.MathUtils.clamp(r, 10, 168));
      aImg.data[i + 1] = Math.round(THREE.MathUtils.clamp(g, 8, 152));
      aImg.data[i + 2] = Math.round(THREE.MathUtils.clamp(b, 6, 134));
      aImg.data[i + 3] = 255;

      const hVal = edgeGap
        ? 22
        : THREE.MathUtils.clamp(142 + (ring - 0.5) * 52 + (fineFiber - 0.5) * 44, 40, 235);
      hImg.data[i] = hImg.data[i + 1] = hImg.data[i + 2] = Math.round(hVal);
      hImg.data[i + 3] = 255;

      const rVal = edgeGap
        ? 248
        : THREE.MathUtils.clamp(192 + dust * 55 + (1 - ring) * 28 + (fineFiber - 0.5) * 25, 118, 252);
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = Math.round(rVal);
      rImg.data[i + 3] = 255;

      const aoVal = edgeGap
        ? 52
        : THREE.MathUtils.clamp(238 - (1 - grime) * 40 - (pFrac < 0.08 || pFrac > 0.92 ? 42 : 0), 70, 255);
      aoImg.data[i] = aoImg.data[i + 1] = aoImg.data[i + 2] = Math.round(aoVal);
      aoImg.data[i + 3] = 255;
    }
  }

  ag.putImageData(aImg, 0, 0);
  hg.putImageData(hImg, 0, 0);
  rg.putImageData(rImg, 0, 0);
  aog.putImageData(aoImg, 0, 0);

  // Hand-driven iron nail heads near plank joints
  for (let p = 0; p < plankCount; p++) {
    const buttPos = ((p * 0.37) % 0.8) + 0.1;
    for (const off of [-0.025, 0.025]) {
      for (const side of [0.22, 0.78]) {
        const px = isVertical ? ((p + side) / plankCount) * SIZE : (buttPos + off) * SIZE;
        const py = isVertical ? (buttPos + off) * SIZE : ((p + side) / plankCount) * SIZE;
        ag.fillStyle = '#1b1714';
        ag.beginPath();
        ag.arc(px, py, 2.2, 0, Math.PI * 2);
        ag.fill();
        hg.fillStyle = '#202020';
        hg.beginPath();
        hg.arc(px, py, 2.4, 0, Math.PI * 2);
        hg.fill();
      }
    }
  }

  return {
    albedo: configureTexture(albedoC, true, maxAnisotropy),
    normal: heightToNormalTexture(heightC, variant === 'floor' ? 3.2 : 2.8, maxAnisotropy),
    roughness: configureTexture(roughC, false, maxAnisotropy),
    ao: configureTexture(aoC, false, maxAnisotropy),
  };
}

/**
 * Factory returning procedural haunted PBR wall texture sets that replace
 * the flat/red-patched PNGs while keeping zero external dependencies.
 */
export function buildHauntedWallTextureSet(name: string, maxAnisotropy: number): GeneratedTextureBundle | null {
  switch (name) {
    case 'mansion_wallpaper_damask':
      return buildMansionWallpaperDamask(maxAnisotropy);
    case 'hotel_wall_striped':
      return buildHotelWallStriped(maxAnisotropy);
    case 'mansion_wainscoting':
      return buildMansionWainscoting(maxAnisotropy);
    case 'brick_aged':
      return buildWeatheredBasementMasonry(maxAnisotropy, false);
    case 'exterior_stone_moss':
      return buildWeatheredBasementMasonry(maxAnisotropy, true);
    case 'hospital_wall_paint':
      return buildHospitalTiles('upper', maxAnisotropy);
    case 'hospital_tile_wainscot':
      return buildHospitalTiles('wainscot', maxAnisotropy);
    case 'bunker_concrete_reinforced':
      return buildBunkerConcrete(maxAnisotropy);
    case 'basement_ochre_concrete':
      return buildBasementOchreConcrete(maxAnisotropy);
    case 'basement_green_concrete':
      return buildBasementGreenConcrete(maxAnisotropy);
    case 'basement_wet_stone_floor':
      return buildBasementWetStoneFloor(maxAnisotropy);
    case 'attic_aged_planks':
      return buildAtticWoodTexture('floor', maxAnisotropy);
    case 'attic_roof_timber':
      return buildAtticWoodTexture('roof', maxAnisotropy);
    case 'attic_wood_wall':
      return buildAtticWoodTexture('wall', maxAnisotropy);
    default:
      return null;
  }
}
