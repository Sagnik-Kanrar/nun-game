import * as THREE from 'three';

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(size: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export interface EvilNunTextureSet {
  skinMap: THREE.CanvasTexture;
  skinBump: THREE.CanvasTexture;
  skinRoughness: THREE.CanvasTexture;
  habitMap: THREE.CanvasTexture;
  habitBump: THREE.CanvasTexture;
  habitRoughness: THREE.CanvasTexture;
  wimpleMap: THREE.CanvasTexture;
  wimpleBump: THREE.CanvasTexture;
  eyeMap: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates high-detail 512x512 procedural PBR maps for The Evil Nun
 * optimized for PC and Android with zero external asset requests.
 */
export function createEvilNunTextures(): EvilNunTextureSet {
  const SIZE = 512;
  const all: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    all.push(t);
    return t;
  };

  // ── 1. Extremely pale, aged, scarred, cracked skin ──
  const skinAlbedo = makeCanvas(SIZE);
  const skinBumpC = makeCanvas(SIZE);
  const skinRoughC = makeCanvas(SIZE);
  {
    const rng = createRng(9012);
    const ctx = skinAlbedo.ctx;
    const bCtx = skinBumpC.ctx;
    const rCtx = skinRoughC.ctx;

    ctx.fillStyle = '#bfb7ae';
    ctx.fillRect(0, 0, SIZE, SIZE);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, SIZE, SIZE);
    rCtx.fillStyle = '#a8a8a8';
    rCtx.fillRect(0, 0, SIZE, SIZE);

    // Sunken bruised mottling & ghostly pale pallor
    for (let i = 0; i < 420; i++) {
      const x = rng() * SIZE;
      const y = rng() * SIZE;
      const rad = 8 + rng() * 38;
      const t = rng();
      const grad = ctx.createRadialGradient(x, y, 0, x, y, rad);
      if (t < 0.4) grad.addColorStop(0, 'rgba(66, 60, 74, 0.22)'); // cadaverous grey-violet
      else if (t < 0.72) grad.addColorStop(0, 'rgba(138, 128, 118, 0.16)'); // aged parchment
      else grad.addColorStop(0, 'rgba(84, 52, 52, 0.14)'); // bruised vein area
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);

      const rv = t < 0.35 ? 118 : 198;
      rCtx.fillStyle = `rgba(${rv},${rv},${rv},0.18)`;
      rCtx.beginPath();
      rCtx.arc(x, y, rad * 0.65, 0, Math.PI * 2);
      rCtx.fill();
    }

    // Fine skin pores
    for (let i = 0; i < 6000; i++) {
      const x = rng() * SIZE;
      const y = rng() * SIZE;
      const bv = rng() > 0.5 ? 54 : 196;
      bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.24)`;
      bCtx.fillRect(x, y, 1.4, 1.4);
      if (rng() > 0.72) {
        ctx.fillStyle = 'rgba(58, 50, 48, 0.14)';
        ctx.fillRect(x, y, 1.3, 1.3);
      }
    }

    // Fine dark capillary veins
    for (let i = 0; i < 28; i++) {
      let vx = rng() * SIZE;
      let vy = rng() * SIZE;
      ctx.strokeStyle = 'rgba(68, 62, 78, 0.25)';
      ctx.lineWidth = 0.8 + rng() * 0.9;
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      for (let s = 0; s < 5; s++) {
        vx += (rng() - 0.5) * 44;
        vy += (rng() - 0.5) * 44;
        ctx.lineTo(vx, vy);
      }
      ctx.stroke();
    }

    // Deep forehead & cheek wrinkles
    for (let i = 0; i < 48; i++) {
      const y0 = 20 + rng() * (SIZE - 40);
      const x0 = rng() * (SIZE * 0.35);
      const len = 90 + rng() * 290;
      const depth = 0.24 + rng() * 0.36;
      ctx.strokeStyle = `rgba(44, 34, 34, ${depth * 0.52})`;
      ctx.lineWidth = 1.0 + rng() * 1.9;
      bCtx.strokeStyle = `rgba(18, 18, 18, ${depth})`;
      bCtx.lineWidth = 1.6 + rng() * 2.0;
      ctx.beginPath();
      bCtx.beginPath();
      ctx.moveTo(x0, y0);
      bCtx.moveTo(x0, y0);
      const cp1x = x0 + len * 0.33;
      const cp1y = y0 + (rng() - 0.5) * 18;
      const cp2x = x0 + len * 0.66;
      const cp2y = y0 + (rng() - 0.5) * 18;
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x0 + len, y0 + (rng() - 0.5) * 14);
      bCtx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x0 + len, y0 + (rng() - 0.5) * 14);
      ctx.stroke();
      bCtx.stroke();
    }

    // Cracked dry skin fissures & scars
    for (let i = 0; i < 18; i++) {
      let cx = 40 + rng() * (SIZE - 80);
      let cy = 40 + rng() * (SIZE - 80);
      ctx.strokeStyle = rng() > 0.45 ? 'rgba(54, 24, 24, 0.5)' : 'rgba(38, 32, 32, 0.46)';
      ctx.lineWidth = 1.4 + rng() * 1.2;
      bCtx.strokeStyle = 'rgba(10, 10, 10, 0.85)';
      bCtx.lineWidth = 2.4;
      ctx.beginPath();
      bCtx.beginPath();
      ctx.moveTo(cx, cy);
      bCtx.moveTo(cx, cy);
      for (let k = 0; k < 4; k++) {
        cx += (rng() - 0.5) * 36;
        cy += 16 + rng() * 26;
        ctx.lineTo(cx, cy);
        bCtx.lineTo(cx, cy);
      }
      ctx.stroke();
      bCtx.stroke();
    }
  }

  // ── 2. Torn, dirty, blood-stained heavy black wool habit ──
  const habitAlbedo = makeCanvas(SIZE);
  const habitBumpC = makeCanvas(SIZE);
  const habitRoughC = makeCanvas(SIZE);
  {
    const rng = createRng(4044);
    const ctx = habitAlbedo.ctx;
    const bCtx = habitBumpC.ctx;
    const rCtx = habitRoughC.ctx;

    ctx.fillStyle = '#0d0d11';
    ctx.fillRect(0, 0, SIZE, SIZE);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, SIZE, SIZE);
    rCtx.fillStyle = '#e0e0e0';
    rCtx.fillRect(0, 0, SIZE, SIZE);

    // Woven wool texture
    for (let y = 0; y < SIZE; y += 3) {
      bCtx.fillStyle = y % 6 === 0 ? 'rgba(205,205,205,0.12)' : 'rgba(42,42,42,0.14)';
      bCtx.fillRect(0, y, SIZE, 2);
      ctx.fillStyle = y % 6 === 0 ? 'rgba(26, 26, 32, 0.16)' : 'rgba(4, 4, 6, 0.22)';
      ctx.fillRect(0, y, SIZE, 1.5);
    }

    // Vertical cloth drape folds
    for (let i = 0; i < 22; i++) {
      const x = (i / 22) * SIZE + (rng() - 0.5) * 14;
      const g = bCtx.createLinearGradient(x - 18, 0, x + 18, 0);
      g.addColorStop(0, 'rgba(40,40,40,0)');
      g.addColorStop(0.5, 'rgba(218,218,218,0.32)');
      g.addColorStop(1, 'rgba(40,40,40,0)');
      bCtx.fillStyle = g;
      bCtx.fillRect(x - 18, 0, 36, SIZE);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x - 4, 0, 8, SIZE);
    }

    // Ash/dust grime near lower hem
    const hemGrad = ctx.createLinearGradient(0, SIZE * 0.58, 0, SIZE);
    hemGrad.addColorStop(0, 'rgba(38, 34, 30, 0)');
    hemGrad.addColorStop(1, 'rgba(54, 46, 38, 0.42)');
    ctx.fillStyle = hemGrad;
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Dried dark blood stains & tears
    for (let i = 0; i < 110; i++) {
      const x = rng() * SIZE;
      const y = rng() * SIZE;
      const rad = 10 + rng() * 44;
      const isBlood = rng() > 0.5;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, isBlood ? 'rgba(52, 8, 10, 0.48)' : 'rgba(28, 25, 22, 0.35)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      if (isBlood) {
        rCtx.fillStyle = 'rgba(98,98,98,0.3)';
        rCtx.beginPath();
        rCtx.arc(x, y, rad * 0.5, 0, Math.PI * 2);
        rCtx.fill();
      }
    }

    // Frayed slit tears
    for (let i = 0; i < 24; i++) {
      const tx = rng() * SIZE;
      const ty = SIZE * 0.45 + rng() * SIZE * 0.52;
      ctx.strokeStyle = 'rgba(4, 3, 4, 0.9)';
      ctx.lineWidth = 2.0;
      bCtx.strokeStyle = 'rgba(10, 10, 10, 0.9)';
      bCtx.lineWidth = 3.2;
      ctx.beginPath();
      bCtx.beginPath();
      ctx.moveTo(tx, ty);
      bCtx.moveTo(tx, ty);
      ctx.lineTo(tx + (rng() - 0.5) * 16, ty + 24 + rng() * 58);
      bCtx.lineTo(tx + (rng() - 0.5) * 16, ty + 24 + rng() * 58);
      ctx.stroke();
      bCtx.stroke();
    }
  }

  // ── 3. Aged dingy stained wimple & bib linen ──
  const wimpleAlbedo = makeCanvas(SIZE);
  const wimpleBumpC = makeCanvas(SIZE);
  {
    const rng = createRng(7013);
    const ctx = wimpleAlbedo.ctx;
    const bCtx = wimpleBumpC.ctx;
    ctx.fillStyle = '#aba396';
    ctx.fillRect(0, 0, SIZE, SIZE);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, SIZE, SIZE);

    // Fine linen cross-weave
    for (let i = 0; i < SIZE; i += 3) {
      bCtx.fillStyle = i % 6 === 0 ? 'rgba(190,190,190,0.16)' : 'rgba(60,60,60,0.16)';
      bCtx.fillRect(0, i, SIZE, 1.5);
      bCtx.fillRect(i, 0, 1.5, SIZE);
    }

    // Sweat yellowing, mildew & dried blood splatter
    for (let i = 0; i < 140; i++) {
      const x = rng() * SIZE;
      const y = rng() * SIZE;
      const r = 8 + rng() * 38;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const t = rng();
      if (t < 0.65) g.addColorStop(0, 'rgba(104, 92, 74, 0.28)');
      else if (t < 0.88) g.addColorStop(0, 'rgba(48, 44, 38, 0.26)');
      else g.addColorStop(0, 'rgba(72, 12, 12, 0.34)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }

  // ── 4. Realistic sunken human eye (NO neon glowing bulb!) ──
  const eyeCanvas = makeCanvas(256);
  {
    const rng = createRng(8821);
    const ctx = eyeCanvas.ctx;
    const cx = 128;
    const cy = 128;

    // Pale yellowed bloodshot sclera
    ctx.fillStyle = '#b4a99d';
    ctx.fillRect(0, 0, 256, 256);

    const vignette = ctx.createRadialGradient(cx, cy, 42, cx, cy, 128);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(20, 14, 14, 0.72)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle bloodshot capillaries
    for (let i = 0; i < 38; i++) {
      const ang = rng() * Math.PI * 2;
      ctx.strokeStyle = 'rgba(102, 24, 24, 0.38)';
      ctx.lineWidth = 0.8 + rng() * 0.9;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * 114, cy + Math.sin(ang) * 114);
      ctx.quadraticCurveTo(
        cx + Math.cos(ang + (rng() - 0.5) * 0.2) * 74,
        cy + Math.sin(ang + (rng() - 0.5) * 0.2) * 74,
        cx + Math.cos(ang) * 44,
        cy + Math.sin(ang) * 44
      );
      ctx.stroke();
    }

    // Dark smoky charcoal-hazel iris (photorealistic unsettling stare)
    const irisGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 40);
    irisGrad.addColorStop(0, '#090808');
    irisGrad.addColorStop(0.55, '#2b241e');
    irisGrad.addColorStop(0.85, '#191412');
    irisGrad.addColorStop(1, '#050505');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 40, 0, Math.PI * 2);
    ctx.fill();

    // Fine iris striations
    for (let i = 0; i < 64; i++) {
      const ang = (i / 64) * Math.PI * 2;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(92, 82, 68, 0.32)' : 'rgba(10, 8, 8, 0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * 15, cy + Math.sin(ang) * 15);
      ctx.lineTo(cx + Math.cos(ang) * 37, cy + Math.sin(ang) * 37);
      ctx.stroke();
    }

    // Pinpoint dark pupil
    ctx.fillStyle = '#020202';
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  // ── 5. Aged dark wooden ruler ──
  const woodAlbedo = makeCanvas(256);
  const woodBumpC = makeCanvas(256);
  {
    const rng = createRng(5114);
    const ctx = woodAlbedo.ctx;
    const bCtx = woodBumpC.ctx;
    ctx.fillStyle = '#3a2417';
    ctx.fillRect(0, 0, 256, 256);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 2) {
      ctx.fillStyle = `rgba(${28 + Math.floor(rng() * 34)}, ${16 + Math.floor(rng() * 20)}, 10, 0.42)`;
      ctx.fillRect(x, 0, 2, 256);
      const bv = Math.floor(80 + rng() * 90);
      bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
      bCtx.fillRect(x, 0, 2, 256);
    }
    // Worn inch ticks
    ctx.fillStyle = 'rgba(14, 10, 8, 0.65)';
    for (let y = 16; y < 248; y += 18) {
      ctx.fillRect(0, y, y % 36 === 0 ? 48 : 28, 2);
    }
  }

  return {
    skinMap: track(finalizeTexture(skinAlbedo.canvas, true, 1, 1)),
    skinBump: track(finalizeTexture(skinBumpC.canvas, false, 1, 1)),
    skinRoughness: track(finalizeTexture(skinRoughC.canvas, false, 1, 1)),
    habitMap: track(finalizeTexture(habitAlbedo.canvas, true, 2, 2)),
    habitBump: track(finalizeTexture(habitBumpC.canvas, false, 2, 2)),
    habitRoughness: track(finalizeTexture(habitRoughC.canvas, false, 2, 2)),
    wimpleMap: track(finalizeTexture(wimpleAlbedo.canvas, true, 2, 2)),
    wimpleBump: track(finalizeTexture(wimpleBumpC.canvas, false, 2, 2)),
    eyeMap: track(finalizeTexture(eyeCanvas.canvas, true, 1, 1)),
    woodMap: track(finalizeTexture(woodAlbedo.canvas, true, 1, 1)),
    woodBump: track(finalizeTexture(woodBumpC.canvas, false, 1, 1)),
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
