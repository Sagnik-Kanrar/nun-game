import * as THREE from 'three';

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
  if (opts?.isColor !== false) tex.colorSpace = THREE.SRGBColorSpace;
  if (opts?.maxAniso) tex.anisotropy = opts.maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export interface SecondFloorTextures {
  runner: THREE.CanvasTexture;
  portraits: THREE.CanvasTexture[];
  childDrawing: THREE.CanvasTexture;
  oratoryBanner: THREE.CanvasTexture;
  xrayLightbox: THREE.CanvasTexture;
  stainedGlass: THREE.CanvasTexture;
  tallyWall: THREE.CanvasTexture;
  bookSpines: THREE.CanvasTexture;
  cobweb: THREE.CanvasTexture;
  ovalRug: THREE.CanvasTexture;
  crackedMirror: THREE.CanvasTexture;
}

export function createSecondFloorTextures(maxAniso = 4): SecondFloorTextures {
  const runner = makeCanvasTex(
    256,
    512,
    (g, w, h) => {
      g.fillStyle = '#4e1d20';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#9c8353';
      g.fillRect(10, 0, 12, h);
      g.fillRect(w - 22, 0, 12, h);
      g.fillStyle = '#2c1012';
      g.fillRect(26, 0, 8, h);
      g.fillRect(w - 34, 0, 8, h);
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
      g.fillStyle = 'rgba(12, 10, 10, 0.24)';
      g.fillRect(0, 0, w, h);
    },
    { maxAniso }
  );

  const portraits = [0, 1, 2].map((variant) =>
    makeCanvasTex(
      256,
      320,
      (g, w, h) => {
        g.fillStyle = '#2c1f16';
        g.fillRect(0, 0, w, h);
        g.strokeStyle = '#6c5636';
        g.lineWidth = 6;
        g.strokeRect(10, 10, w - 20, h - 20);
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
        g.fillStyle = 'rgba(16, 15, 14, 0.88)';
        g.beginPath();
        g.ellipse(w / 2, h * 0.72, 54, 72, 0, Math.PI, Math.PI * 2);
        g.fill();
        g.fillRect(w / 2 - 54, h * 0.72, 108, 60);
        g.fillStyle = variant === 2 ? 'rgba(182, 186, 178, 0.58)' : 'rgba(168, 154, 134, 0.48)';
        g.beginPath();
        g.ellipse(w / 2, h * 0.4, 28, 36, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(10, 8, 8, 0.94)';
        g.beginPath();
        g.arc(w / 2 - 10, h * 0.38, 4.2, 0, Math.PI * 2);
        g.arc(w / 2 + 10, h * 0.38, 4.2, 0, Math.PI * 2);
        g.fill();
        if (variant === 0) {
          g.strokeStyle = 'rgba(20, 20, 18, 0.92)';
          g.lineWidth = 14;
          g.beginPath();
          g.arc(w / 2, h * 0.4, 34, Math.PI * 0.85, Math.PI * 2.15);
          g.stroke();
        }
      },
      { maxAniso }
    )
  );

  const childDrawing = makeCanvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#c8c0ac';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(40, 36, 32, 0.82)';
    g.lineWidth = 4;
    g.strokeRect(30, 130, 74, 68);
    g.beginPath();
    g.moveTo(22, 132);
    g.lineTo(67, 88);
    g.lineTo(112, 132);
    g.stroke();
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
    g.fillStyle = 'rgba(155, 28, 28, 0.85)';
    g.fillRect(184, 72, 4, 4);
    g.fillRect(196, 72, 4, 4);
    g.fillStyle = 'rgba(30, 26, 24, 0.72)';
    g.font = 'bold 20px serif';
    g.fillText('SHE WATCHES US', 38, 42);
  });

  const oratoryBanner = makeCanvasTex(256, 384, (g, w, h) => {
    g.fillStyle = '#4e1a1c';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#a08448';
    g.lineWidth = 8;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = '#cdb482';
    g.fillRect(w * 0.44, h * 0.16, w * 0.12, h * 0.62);
    g.fillRect(w * 0.24, h * 0.31, w * 0.52, h * 0.08);
  });

  const xrayLightbox = makeCanvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#8ec5d6';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#0d1820';
    g.fillRect(18, 18, 224, h - 36);
    g.fillRect(270, 18, 224, h - 36);
    // Left film: skull X-ray silhouette
    g.fillStyle = 'rgba(205, 238, 248, 0.78)';
    g.beginPath();
    g.ellipse(130, 112, 54, 68, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#0d1820';
    g.beginPath();
    g.ellipse(108, 108, 14, 16, 0, 0, Math.PI * 2);
    g.ellipse(152, 108, 14, 16, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(130, 122);
    g.lineTo(122, 144);
    g.lineTo(138, 144);
    g.closePath();
    g.fill();
    // Fracture line
    g.strokeStyle = '#0d1820';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(148, 52);
    g.lineTo(136, 86);
    g.lineTo(142, 96);
    g.stroke();
    // Right film: ribcage X-ray
    g.strokeStyle = 'rgba(200, 235, 245, 0.72)';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(382, 34);
    g.lineTo(382, 218);
    g.stroke();
    g.lineWidth = 7;
    for (let r = 0; r < 6; r++) {
      const ry = 58 + r * 24;
      g.beginPath();
      g.ellipse(382, ry, 62 - r * 4, 16, 0, 0, Math.PI);
      g.stroke();
    }
  });

  const stainedGlass = makeCanvasTex(256, 384, (g, w, h) => {
    g.fillStyle = '#141926';
    g.fillRect(0, 0, w, h);
    // Cathedral lancet lead divisions + cool sapphire/violet/amber stained panes
    const colors = ['#2b4c8c', '#4c3278', '#256078', '#8f5e24', '#314f7c', '#6e232c'];
    const cols = 4;
    const rows = 6;
    const cw = w / cols;
    const ch = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        g.fillStyle = colors[(r * 3 + c) % colors.length];
        g.fillRect(c * cw + 4, r * ch + 4, cw - 8, ch - 8);
      }
    }
    // Glowing rose medallion centerpiece
    const rose = g.createRadialGradient(w / 2, h * 0.3, 6, w / 2, h * 0.3, 64);
    rose.addColorStop(0, '#ffd485');
    rose.addColorStop(0.5, '#7294d8');
    rose.addColorStop(1, 'rgba(30, 40, 75, 0)');
    g.fillStyle = rose;
    g.beginPath();
    g.arc(w / 2, h * 0.3, 68, 0, Math.PI * 2);
    g.fill();
    // Dark lead cross mullion
    g.fillStyle = '#0e1014';
    g.fillRect(w * 0.46, 0, w * 0.08, h);
    g.fillRect(0, h * 0.28, w, h * 0.04);
  });

  const tallyWall = makeCanvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#241c18';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(182, 168, 146, 0.55)';
    g.lineWidth = 3;
    let seed = 91;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let group = 0; group < 10; group++) {
      const gx = 32 + (group % 5) * 92;
      const gy = group < 5 ? 42 : 148;
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.moveTo(gx + i * 11, gy + rng() * 6);
        g.lineTo(gx + i * 11 + (rng() - 0.5) * 4, gy + 54);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(gx - 6, gy + 44);
      g.lineTo(gx + 44, gy + 12);
      g.stroke();
    }
    g.fillStyle = 'rgba(138, 42, 36, 0.72)';
    g.font = 'italic bold 26px serif';
    g.fillText('NO ONE LEAVES THE CONVENT', 72, 232);
  });

  const bookSpines = makeCanvasTex(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = '#1b140f';
      g.fillRect(0, 0, w, h);
      const colors = ['#4a2e22', '#263a2e', '#2c3448', '#522224', '#4d412c', '#332820'];
      let x = 2;
      let seed = 313;
      const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      while (x < w - 12) {
        const bw = 12 + Math.floor(rng() * 14);
        const bh = h - 18 - Math.floor(rng() * 44);
        g.fillStyle = colors[Math.floor(rng() * colors.length)];
        g.fillRect(x, h - bh, bw - 2, bh);
        g.fillStyle = 'rgba(196, 168, 108, 0.48)';
        g.fillRect(x + 2, h - bh + 18, bw - 6, 4);
        g.fillRect(x + 2, h - 24, bw - 6, 3);
        x += bw;
      }
    },
    { maxAniso }
  );

  const cobweb = makeCanvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(218, 222, 214, 0.5)';
    const angles = [0, 0.25, 0.5, 0.78, 1.05, 1.32, Math.PI / 2];
    for (const a of angles) {
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(14, 14);
      g.lineTo(14 + Math.cos(a) * 238, 14 + Math.sin(a) * 238);
      g.stroke();
    }
    for (let r = 28; r < 228; r += 26) {
      g.lineWidth = 1.0;
      for (let i = 1; i < angles.length; i++) {
        const a1 = angles[i - 1];
        const a2 = angles[i];
        const mid = (a1 + a2) * 0.5;
        g.beginPath();
        g.moveTo(14 + Math.cos(a1) * r, 14 + Math.sin(a1) * r);
        g.quadraticCurveTo(
          14 + Math.cos(mid) * r * 0.78,
          14 + Math.sin(mid) * r * 0.78,
          14 + Math.cos(a2) * r,
          14 + Math.sin(a2) * r
        );
        g.stroke();
      }
    }
  });

  const ovalRug = makeCanvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#472226';
    g.beginPath();
    g.ellipse(w / 2, h / 2, 118, 86, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#997c4c';
    g.lineWidth = 8;
    g.stroke();
    g.strokeStyle = 'rgba(205, 178, 126, 0.35)';
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(w / 2, h / 2, 82, 54, 0, 0, Math.PI * 2);
    g.stroke();
  });

  const crackedMirror = makeCanvasTex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#727c7a');
    gr.addColorStop(0.5, '#46504e');
    gr.addColorStop(1, '#262b2a');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(220, 232, 230, 0.65)';
    g.lineWidth = 2;
    const rays = [
      [148, 86, 22, 14],
      [148, 86, 244, 28],
      [148, 86, 230, 240],
      [148, 86, 62, 236],
      [148, 86, 12, 134],
    ];
    for (const [x1, y1, x2, y2] of rays) {
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.stroke();
    }
  });

  return {
    runner,
    portraits,
    childDrawing,
    oratoryBanner,
    xrayLightbox,
    stainedGlass,
    tallyWall,
    bookSpines,
    cobweb,
    ovalRug,
    crackedMirror,
  };
}
