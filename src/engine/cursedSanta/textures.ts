import * as THREE from 'three';

/**
 * Deterministic PRNG so procedural PBR textures look identical across reloads
 * and generate cleanly with zero external network requests.
 */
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

export interface CursedSantaTextureSet {
  skinMap: THREE.CanvasTexture;
  skinBump: THREE.CanvasTexture;
  skinRoughness: THREE.CanvasTexture;
  coatMap: THREE.CanvasTexture;
  coatBump: THREE.CanvasTexture;
  coatRoughness: THREE.CanvasTexture;
  furMap: THREE.CanvasTexture;
  furBump: THREE.CanvasTexture;
  beardMap: THREE.CanvasTexture;
  beardBump: THREE.CanvasTexture;
  leatherMap: THREE.CanvasTexture;
  leatherBump: THREE.CanvasTexture;
  rustMetalMap: THREE.CanvasTexture;
  rustMetalBump: THREE.CanvasTexture;
  sackMap: THREE.CanvasTexture;
  sackBump: THREE.CanvasTexture;
  candyIronMap: THREE.CanvasTexture;
  eyeMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates high-detail 512x512 procedural PBR maps balanced for PC & Android.
 */
export function createCursedSantaTextures(): CursedSantaTextureSet {
  const SIZE = 512;
  const allTextures: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    allTextures.push(t);
    return t;
  };

  // ── 1. Pale damaged aged skin (wrinkles, pores, scars, frostbite, eye hollows) ──
  const skinAlbedo = makeCanvas(SIZE);
  const skinBumpC = makeCanvas(SIZE);
  const skinRoughC = makeCanvas(SIZE);
  {
    const rng = createRng(1337);
    const ctx = skinAlbedo.ctx;
    const bCtx = skinBumpC.ctx;
    const rCtx = skinRoughC.ctx;

    // Base cold corpse-pale aged skin
    ctx.fillStyle = '#a99d95';
    ctx.fillRect(0, 0, SIZE, SIZE);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, SIZE, SIZE);
    rCtx.fillStyle = '#a6a6a6';
    rCtx.fillRect(0, 0, SIZE, SIZE);

    // Mottled frostbite & aged liver spots
    for (let i = 0; i < 420; i++) {
      const x = rng() * SIZE;
      const y = rng() * SIZE;
      const rad = 6 + rng() * 34;
      const tone = rng();
      const grad = ctx.createRadialGradient(x, y, 0, x, y, rad);
      if (tone < 0.35) {
        grad.addColorStop(0, 'rgba(72, 64, 78, 0.22)'); // bruised purple-grey
      } else if (tone < 0.65) {
        grad.addColorStop(0, 'rgba(138, 126, 114, 0.18)'); // aged tan
      } else {
        grad.addColorStop(0, 'rgba(92, 54, 52, 0.16)'); // frostbitten capillaries
      }
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);

      // Roughness patch (slightly clammy / oily in patches)
      const rVal = tone < 0.4 ? 128 : 196;
      rCtx.fillStyle = `rgba(${rVal},${rVal},${rVal},0.16)`;
      rCtx.beginPath();
      rCtx.arc(x, y, rad * 0.7, 0, Math.PI * 2);
      rCtx.fill();
    }

    // Fine skin pores
    for (let i = 0; i < 5500; i++) {
      const x = rng() * SIZE;
      const y = rng() * SIZE;
      const dark = rng() > 0.5 ? 58 : 195;
      bCtx.fillStyle = `rgba(${dark},${dark},${dark},0.22)`;
      bCtx.fillRect(x, y, 1.5, 1.5);
      if (rng() > 0.65) {
        ctx.fillStyle = 'rgba(56, 44, 42, 0.14)';
        ctx.fillRect(x, y, 1.4, 1.4);
      }
    }

    // Deep facial/age wrinkles
    for (let i = 0; i < 42; i++) {
      const y0 = 28 + rng() * (SIZE - 56);
      const x0 = rng() * (SIZE * 0.35);
      const len = 100 + rng() * 280;
      const depth = 0.25 + rng() * 0.4;
      ctx.strokeStyle = `rgba(42, 30, 28, ${depth * 0.55})`;
      ctx.lineWidth = 1.2 + rng() * 2.1;
      bCtx.strokeStyle = `rgba(22, 22, 22, ${depth})`;
      bCtx.lineWidth = 1.8 + rng() * 2.2;
      ctx.beginPath();
      bCtx.beginPath();
      ctx.moveTo(x0, y0);
      bCtx.moveTo(x0, y0);
      const cp1x = x0 + len * 0.33;
      const cp1y = y0 + (rng() - 0.5) * 20;
      const cp2x = x0 + len * 0.66;
      const cp2y = y0 + (rng() - 0.5) * 20;
      const x1 = x0 + len;
      const y1 = y0 + (rng() - 0.5) * 14;
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x1, y1);
      bCtx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x1, y1);
      ctx.stroke();
      bCtx.stroke();
    }

    // Dried vertical scars & cracked skin fissures
    for (let i = 0; i < 12; i++) {
      const sx = 60 + rng() * (SIZE - 120);
      const sy = 40 + rng() * (SIZE - 180);
      const slen = 55 + rng() * 110;
      ctx.strokeStyle = 'rgba(72, 24, 24, 0.55)';
      ctx.lineWidth = 2.0;
      bCtx.strokeStyle = 'rgba(12, 12, 12, 0.85)';
      bCtx.lineWidth = 2.6;
      ctx.beginPath();
      bCtx.beginPath();
      ctx.moveTo(sx, sy);
      bCtx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + (rng() - 0.5) * 24, sy + slen * 0.5, sx + (rng() - 0.5) * 14, sy + slen);
      bCtx.quadraticCurveTo(sx + (rng() - 0.5) * 24, sy + slen * 0.5, sx + (rng() - 0.5) * 14, sy + slen);
      ctx.stroke();
      bCtx.stroke();
    }

    // Soot & dried blood flecks
    for (let i = 0; i < 140; i++) {
      const x = rng() * SIZE;
      const y = rng() * SIZE;
      const r = 1 + rng() * 4.5;
      ctx.fillStyle = rng() > 0.45 ? 'rgba(32, 26, 24, 0.25)' : 'rgba(68, 12, 12, 0.28)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ── 2. Worn torn dirty red Santa wool coat ──
  const coatAlbedo = makeCanvas(SIZE);
  const coatBumpC = makeCanvas(SIZE);
  const coatRoughC = makeCanvas(SIZE);
  {
    const rng = createRng(2024);
    const ctx = coatAlbedo.ctx;
    const bCtx = coatBumpC.ctx;
    const rCtx = coatRoughC.ctx;

    ctx.fillStyle = '#4e1114';
    ctx.fillRect(0, 0, SIZE, SIZE);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, SIZE, SIZE);
    rCtx.fillStyle = '#dcdcdc';
    rCtx.fillRect(0, 0, SIZE, SIZE);

    // Heavy woven wool fabric fibers
    for (let y = 0; y < SIZE; y += 3) {
      const alpha = 0.08 + rng() * 0.09;
      bCtx.fillStyle = y % 6 === 0 ? `rgba(220,220,220,${alpha})` : `rgba(40,40,40,${alpha})`;
      bCtx.fillRect(0, y, SIZE, 2);
      ctx.fillStyle = y % 6 === 0 ? `rgba(110, 26, 26, 0.08)` : `rgba(22, 6, 6, 0.1)`;
      ctx.fillRect(0, y, SIZE, 1.5);
    }
    for (let x = 0; x < SIZE; x += 4) {
      bCtx.fillStyle = `rgba(180,180,180,${0.05 + rng() * 0.05})`;
      bCtx.fillRect(x, 0, 1.5, SIZE);
    }

    // Soot, ash, mud & dried blood grime darkening bottom half
    const hemGrad = ctx.createLinearGradient(0, SIZE * 0.45, 0, SIZE);
    hemGrad.addColorStop(0, 'rgba(12, 8, 8, 0)');
    hemGrad.addColorStop(0.75, 'rgba(18, 12, 10, 0.55)');
    hemGrad.addColorStop(1, 'rgba(10, 7, 7, 0.85)');
    ctx.fillStyle = hemGrad;
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Patches of dark stains (oil, dried blood, chimney soot)
    for (let i = 0; i < 160; i++) {
      const x = rng() * SIZE;
      const y = rng() * SIZE;
      const rad = 10 + rng() * 48;
      const isBlood = rng() > 0.55;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, isBlood ? 'rgba(38, 4, 6, 0.42)' : 'rgba(18, 16, 15, 0.36)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      // Wet/caked blood slightly glossier
      if (isBlood) {
        rCtx.fillStyle = 'rgba(110,110,110,0.28)';
        rCtx.beginPath();
        rCtx.arc(x, y, rad * 0.55, 0, Math.PI * 2);
        rCtx.fill();
      }
    }

    // Frayed tears & vertical cloth folds
    for (let i = 0; i < 24; i++) {
      const x = rng() * SIZE;
      const g = bCtx.createLinearGradient(x - 16, 0, x + 16, 0);
      g.addColorStop(0, 'rgba(40,40,40,0)');
      g.addColorStop(0.5, 'rgba(200,200,200,0.25)');
      g.addColorStop(1, 'rgba(40,40,40,0)');
      bCtx.fillStyle = g;
      bCtx.fillRect(x - 16, 0, 32, SIZE);

      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(x - 4, 0, 8, SIZE);
    }
    for (let i = 0; i < 28; i++) {
      const tx = rng() * SIZE;
      const ty = SIZE * 0.35 + rng() * SIZE * 0.6;
      const tlen = 22 + rng() * 68;
      ctx.strokeStyle = 'rgba(12, 5, 5, 0.85)';
      ctx.lineWidth = 1.6 + rng() * 2.4;
      bCtx.strokeStyle = 'rgba(10, 10, 10, 0.9)';
      bCtx.lineWidth = 3;
      ctx.beginPath();
      bCtx.beginPath();
      ctx.moveTo(tx, ty);
      bCtx.moveTo(tx, ty);
      ctx.lineTo(tx + (rng() - 0.5) * 18, ty + tlen);
      bCtx.lineTo(tx + (rng() - 0.5) * 18, ty + tlen);
      ctx.stroke();
      bCtx.stroke();
    }
  }

  // ── 3. Dirty matted yellowed fur trim ──
  const furAlbedo = makeCanvas(SIZE);
  const furBumpC = makeCanvas(SIZE);
  {
    const rng = createRng(4096);
    const ctx = furAlbedo.ctx;
    const bCtx = furBumpC.ctx;
    ctx.fillStyle = '#8b8375';
    ctx.fillRect(0, 0, SIZE, SIZE);
    bCtx.fillStyle = '#606060';
    bCtx.fillRect(0, 0, SIZE, SIZE);

    for (let i = 0; i < 4800; i++) {
      const x = rng() * SIZE;
      const y = rng() * SIZE;
      const len = 10 + rng() * 26;
      const ang = (rng() - 0.5) * 0.65 + Math.PI * 0.5;
      const shade = rng();
      if (shade < 0.25) ctx.strokeStyle = 'rgba(52, 46, 38, 0.55)'; // soot clump
      else if (shade < 0.55) ctx.strokeStyle = 'rgba(122, 114, 98, 0.45)'; // yellowed
      else if (shade < 0.92) ctx.strokeStyle = 'rgba(182, 176, 165, 0.4)'; // dirty white
      else ctx.strokeStyle = 'rgba(72, 24, 22, 0.35)'; // blood smear

      ctx.lineWidth = 1.2 + rng() * 2.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();

      const bv = Math.round(70 + shade * 165);
      bCtx.strokeStyle = `rgba(${bv},${bv},${bv},0.45)`;
      bCtx.lineWidth = 1.6 + rng() * 1.8;
      bCtx.beginPath();
      bCtx.moveTo(x, y);
      bCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      bCtx.stroke();
    }
  }

  // ── 4. Long dirty tangled white beard & hair ──
  const beardAlbedo = makeCanvas(SIZE);
  const beardBumpC = makeCanvas(SIZE);
  {
    const rng = createRng(6661);
    const ctx = beardAlbedo.ctx;
    const bCtx = beardBumpC.ctx;
    ctx.fillStyle = '#9c968d';
    ctx.fillRect(0, 0, SIZE, SIZE);
    bCtx.fillStyle = '#555555';
    bCtx.fillRect(0, 0, SIZE, SIZE);

    // Long vertical tangled hair strands
    for (let i = 0; i < 2400; i++) {
      const x = rng() * SIZE;
      const y = rng() * (SIZE * 0.6);
      const len = 90 + rng() * 260;
      const wave = (rng() - 0.5) * 28;
      const s = rng();
      if (s < 0.18) ctx.strokeStyle = 'rgba(64, 58, 50, 0.52)';
      else if (s < 0.45) ctx.strokeStyle = 'rgba(138, 128, 110, 0.48)';
      else if (s < 0.94) ctx.strokeStyle = 'rgba(204, 199, 190, 0.46)';
      else ctx.strokeStyle = 'rgba(68, 22, 18, 0.32)'; // stained tip

      ctx.lineWidth = 1.0 + rng() * 1.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + wave, y + len * 0.33, x - wave, y + len * 0.66, x + wave * 0.4, y + len);
      ctx.stroke();

      const bv = Math.round(80 + s * 170);
      bCtx.strokeStyle = `rgba(${bv},${bv},${bv},0.55)`;
      bCtx.lineWidth = 1.2 + rng() * 1.6;
      bCtx.beginPath();
      bCtx.moveTo(x, y);
      bCtx.bezierCurveTo(x + wave, y + len * 0.33, x - wave, y + len * 0.66, x + wave * 0.4, y + len);
      bCtx.stroke();
    }

    // Yellowed/soot-darkened lower tips
    const grad = ctx.createLinearGradient(0, SIZE * 0.62, 0, SIZE);
    grad.addColorStop(0, 'rgba(35, 30, 22, 0)');
    grad.addColorStop(1, 'rgba(35, 30, 22, 0.52)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, SIZE, SIZE);
  }

  // ── 5. Scuffed dark cracked leather (boots & belt) ──
  const leatherAlbedo = makeCanvas(SIZE);
  const leatherBumpC = makeCanvas(SIZE);
  {
    const rng = createRng(8842);
    const ctx = leatherAlbedo.ctx;
    const bCtx = leatherBumpC.ctx;
    ctx.fillStyle = '#1b1410';
    ctx.fillRect(0, 0, SIZE, SIZE);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, SIZE, SIZE);

    for (let i = 0; i < 1600; i++) {
      const x = rng() * SIZE;
      const y = rng() * SIZE;
      const r = 1 + rng() * 5;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(54, 40, 30, 0.18)' : 'rgba(10, 8, 7, 0.25)';
      ctx.fillRect(x, y, r, r);
      const bv = rng() > 0.5 ? 160 : 88;
      bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.22)`;
      bCtx.fillRect(x, y, r, r);
    }
    // Scuffs & creases
    for (let i = 0; i < 90; i++) {
      const x = rng() * SIZE;
      const y = rng() * SIZE;
      ctx.strokeStyle = 'rgba(72, 54, 40, 0.35)';
      ctx.lineWidth = 1.2 + rng() * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rng() - 0.5) * 65, y + (rng() - 0.5) * 28);
      ctx.stroke();

      bCtx.strokeStyle = 'rgba(25,25,25,0.5)';
      bCtx.lineWidth = 2;
      bCtx.beginPath();
      bCtx.moveTo(x, y);
      bCtx.lineTo(x + (rng() - 0.5) * 65, y + (rng() - 0.5) * 28);
      bCtx.stroke();
    }
  }

  // ── 6. Pitted rusty dark iron (axe blade, buckle, bells) ──
  const rustAlbedo = makeCanvas(SIZE);
  const rustBumpC = makeCanvas(SIZE);
  {
    const rng = createRng(9911);
    const ctx = rustAlbedo.ctx;
    const bCtx = rustBumpC.ctx;
    ctx.fillStyle = '#333638';
    ctx.fillRect(0, 0, SIZE, SIZE);
    bCtx.fillStyle = '#888888';
    bCtx.fillRect(0, 0, SIZE, SIZE);

    for (let i = 0; i < 420; i++) {
      const x = rng() * SIZE;
      const y = rng() * SIZE;
      const rad = 5 + rng() * 34;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      const t = rng();
      if (t < 0.55) g.addColorStop(0, 'rgba(96, 42, 18, 0.42)'); // rust orange-brown
      else if (t < 0.85) g.addColorStop(0, 'rgba(46, 22, 14, 0.46)'); // deep scale rust
      else g.addColorStop(0, 'rgba(62, 10, 10, 0.35)'); // dried blood patina
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);

      bCtx.fillStyle = t < 0.5 ? 'rgba(40,40,40,0.35)' : 'rgba(200,200,200,0.22)';
      bCtx.beginPath();
      bCtx.arc(x, y, rad * 0.45, 0, Math.PI * 2);
      bCtx.fill();
    }
    // Edge scratches
    for (let i = 0; i < 120; i++) {
      const x = rng() * SIZE;
      const y = rng() * SIZE;
      ctx.strokeStyle = 'rgba(130, 136, 142, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rng() - 0.5) * 48, y + (rng() - 0.5) * 16);
      ctx.stroke();
    }
  }

  // ── 7. Worn stained burlap gift sack ──
  const sackAlbedo = makeCanvas(SIZE);
  const sackBumpC = makeCanvas(SIZE);
  {
    const rng = createRng(5521);
    const ctx = sackAlbedo.ctx;
    const bCtx = sackBumpC.ctx;
    ctx.fillStyle = '#4f4030';
    ctx.fillRect(0, 0, SIZE, SIZE);
    bCtx.fillStyle = '#787878';
    bCtx.fillRect(0, 0, SIZE, SIZE);

    // Coarse burlap cross-hatch weave
    for (let i = 0; i < SIZE; i += 6) {
      ctx.fillStyle = i % 12 === 0 ? 'rgba(98, 82, 60, 0.34)' : 'rgba(30, 22, 16, 0.35)';
      ctx.fillRect(0, i, SIZE, 3);
      ctx.fillRect(i, 0, 3, SIZE);

      bCtx.fillStyle = i % 12 === 0 ? 'rgba(195,195,195,0.4)' : 'rgba(42,42,42,0.4)';
      bCtx.fillRect(0, i, SIZE, 3);
      bCtx.fillRect(i, 0, 3, SIZE);
    }

    // Grime & mysterious dark crimson stains seeping through
    for (let i = 0; i < 85; i++) {
      const x = rng() * SIZE;
      const y = rng() * SIZE;
      const rad = 16 + rng() * 58;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, rng() > 0.5 ? 'rgba(42, 8, 8, 0.45)' : 'rgba(20, 16, 12, 0.42)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }

    // Patch stitches
    ctx.strokeStyle = 'rgba(28, 22, 16, 0.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 8]);
    ctx.strokeRect(120, 140, 140, 120);
    ctx.setLineDash([]);
  }

  // ── 8. Rusted iron candy-cane shaft striping ──
  const candyAlbedo = makeCanvas(SIZE);
  {
    const rng = createRng(7712);
    const ctx = candyAlbedo.ctx;
    ctx.fillStyle = '#8b8378';
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Diagonal aged crimson stripes
    ctx.save();
    ctx.fillStyle = '#521014';
    for (let i = -SIZE; i < SIZE * 2; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 30, 0);
      ctx.lineTo(i + 30 - SIZE * 0.45, SIZE);
      ctx.lineTo(i - SIZE * 0.45, SIZE);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Heavy chipping, rust, and grime over stripes
    for (let i = 0; i < 320; i++) {
      const x = rng() * SIZE;
      const y = rng() * SIZE;
      const r = 4 + rng() * 24;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rng() > 0.35 ? 'rgba(66, 30, 16, 0.55)' : 'rgba(26, 20, 18, 0.45)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }

  // ── 9. Realistic bloodshot eye texture (pale sclera, dark radial iris, black pupil) ──
  const eyeCanvas = makeCanvas(256);
  {
    const rng = createRng(31415);
    const ctx = eyeCanvas.ctx;
    const cx = 128;
    const cy = 128;

    // Yellowed pale sclera
    ctx.fillStyle = '#b9ad9e';
    ctx.fillRect(0, 0, 256, 256);

    // Dark socket shadow around outer sclera
    const edgeGrad = ctx.createRadialGradient(cx, cy, 38, cx, cy, 128);
    edgeGrad.addColorStop(0, 'rgba(0,0,0,0)');
    edgeGrad.addColorStop(1, 'rgba(26, 16, 16, 0.65)');
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(0, 0, 256, 256);

    // Bloodshot fine red capillaries
    for (let i = 0; i < 42; i++) {
      const ang = rng() * Math.PI * 2;
      ctx.strokeStyle = 'rgba(110, 22, 20, 0.42)';
      ctx.lineWidth = 0.8 + rng() * 1.1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * 116, cy + Math.sin(ang) * 116);
      ctx.quadraticCurveTo(
        cx + Math.cos(ang + (rng() - 0.5) * 0.25) * 76,
        cy + Math.sin(ang + (rng() - 0.5) * 0.25) * 76,
        cx + Math.cos(ang) * 44,
        cy + Math.sin(ang) * 44
      );
      ctx.stroke();
    }

    // Dark charcoal-brown iris with subtle cloudy amber/crimson ring
    const irisGrad = ctx.createRadialGradient(cx, cy, 14, cx, cy, 42);
    irisGrad.addColorStop(0, '#120d0c');
    irisGrad.addColorStop(0.55, '#3b2418');
    irisGrad.addColorStop(0.85, '#4b1a14');
    irisGrad.addColorStop(1, '#090707');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.fill();

    // Radial iris fibers
    for (let i = 0; i < 72; i++) {
      const ang = (i / 72) * Math.PI * 2;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(120, 74, 48, 0.35)' : 'rgba(20, 12, 10, 0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * 16, cy + Math.sin(ang) * 16);
      ctx.lineTo(cx + Math.cos(ang) * 39, cy + Math.sin(ang) * 39);
      ctx.stroke();
    }

    // Pupil
    ctx.fillStyle = '#050404';
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    skinMap: track(finalizeTexture(skinAlbedo.canvas, true, 1, 1)),
    skinBump: track(finalizeTexture(skinBumpC.canvas, false, 1, 1)),
    skinRoughness: track(finalizeTexture(skinRoughC.canvas, false, 1, 1)),
    coatMap: track(finalizeTexture(coatAlbedo.canvas, true, 2, 2)),
    coatBump: track(finalizeTexture(coatBumpC.canvas, false, 2, 2)),
    coatRoughness: track(finalizeTexture(coatRoughC.canvas, false, 2, 2)),
    furMap: track(finalizeTexture(furAlbedo.canvas, true, 2, 1)),
    furBump: track(finalizeTexture(furBumpC.canvas, false, 2, 1)),
    beardMap: track(finalizeTexture(beardAlbedo.canvas, true, 1, 1)),
    beardBump: track(finalizeTexture(beardBumpC.canvas, false, 1, 1)),
    leatherMap: track(finalizeTexture(leatherAlbedo.canvas, true, 2, 2)),
    leatherBump: track(finalizeTexture(leatherBumpC.canvas, false, 2, 2)),
    rustMetalMap: track(finalizeTexture(rustAlbedo.canvas, true, 1, 1)),
    rustMetalBump: track(finalizeTexture(rustBumpC.canvas, false, 1, 1)),
    sackMap: track(finalizeTexture(sackAlbedo.canvas, true, 2, 2)),
    sackBump: track(finalizeTexture(sackBumpC.canvas, false, 2, 2)),
    candyIronMap: track(finalizeTexture(candyAlbedo.canvas, true, 1, 4)),
    eyeMap: track(finalizeTexture(eyeCanvas.canvas, true, 1, 1)),
    dispose: () => {
      for (const t of allTextures) t.dispose();
    },
  };
}
