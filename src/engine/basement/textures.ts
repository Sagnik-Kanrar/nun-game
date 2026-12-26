import * as THREE from 'three';

function makeCanvasTex(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  opts?: { transparent?: boolean; repeat?: [number, number]; maxAniso?: number }
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  if (!opts?.transparent) {
    g.fillStyle = '#000000';
    g.fillRect(0, 0, w, h);
  }
  draw(g, w, h);
  const tex = new THREE.CanvasTexture(c);
  if (opts?.repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  tex.colorSpace = THREE.SRGBColorSpace;
  if (opts?.maxAniso) tex.anisotropy = opts.maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export interface BasementTextures {
  pentagram: THREE.CanvasTexture;
  crossBanner: THREE.CanvasTexture;
  gauge: THREE.CanvasTexture;
  cobweb: THREE.CanvasTexture;
  oilStain: THREE.CanvasTexture;
  waterFloor: THREE.CanvasTexture;
  drainGrate: THREE.CanvasTexture;
  medicalRecord: THREE.CanvasTexture;
  makeSign: (text: string, sub?: string, danger?: boolean) => THREE.CanvasTexture;
}

export function createBasementTextures(maxAniso = 4): BasementTextures {
  const pentagram = makeCanvasTex(
    512,
    512,
    (g, s) => {
      const cx = s / 2;
      const cy = s / 2;
      const rOuter = s * 0.44;
      const rInner = s * 0.37;

      const halo = g.createRadialGradient(cx, cy, rInner * 0.35, cx, cy, rOuter * 1.12);
      halo.addColorStop(0, 'rgba(148, 18, 18, 0.32)');
      halo.addColorStop(0.7, 'rgba(95, 10, 12, 0.16)');
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = halo;
      g.fillRect(0, 0, s, s);

      g.strokeStyle = 'rgba(208, 44, 42, 0.94)';
      g.lineWidth = 7;
      g.beginPath();
      g.arc(cx, cy, rOuter, 0, Math.PI * 2);
      g.stroke();

      g.strokeStyle = 'rgba(182, 32, 34, 0.88)';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(cx, cy, rInner, 0, Math.PI * 2);
      g.stroke();

      g.strokeStyle = 'rgba(225, 78, 66, 0.82)';
      g.lineWidth = 3;
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * (rInner + 8), cy + Math.sin(a) * (rInner + 8));
        g.lineTo(cx + Math.cos(a) * (rOuter - 8), cy + Math.sin(a) * (rOuter - 8));
        g.stroke();
        if (i % 2 === 0) {
          const ma = a + Math.PI / 24;
          const mr = (rInner + rOuter) / 2;
          g.beginPath();
          g.arc(cx + Math.cos(ma) * mr, cy + Math.sin(ma) * mr, 5, 0, Math.PI * 2);
          g.stroke();
        }
      }

      const pts: Array<[number, number]> = [];
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        pts.push([cx + Math.cos(a) * (rInner - 4), cy + Math.sin(a) * (rInner - 4)]);
      }
      g.strokeStyle = 'rgba(232, 52, 46, 0.96)';
      g.lineWidth = 8;
      g.lineJoin = 'round';
      g.beginPath();
      const order = [0, 2, 4, 1, 3, 0];
      g.moveTo(pts[order[0]][0], pts[order[0]][1]);
      for (let i = 1; i < order.length; i++) g.lineTo(pts[order[i]][0], pts[order[i]][1]);
      g.stroke();

      g.strokeStyle = 'rgba(240, 92, 72, 0.78)';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(cx, cy, s * 0.135, 0, Math.PI * 2);
      g.stroke();

      g.beginPath();
      g.moveTo(cx, cy - s * 0.08);
      g.lineTo(cx, cy + s * 0.08);
      g.moveTo(cx - s * 0.05, cy - s * 0.02);
      g.lineTo(cx + s * 0.05, cy - s * 0.02);
      g.stroke();
    },
    { transparent: true, maxAniso }
  );

  const crossBanner = makeCanvasTex(
    256,
    384,
    (g, w, h) => {
      g.fillStyle = '#561517';
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 12) {
        g.fillStyle = x % 24 === 0 ? 'rgba(0,0,0,0.18)' : 'rgba(255,220,200,0.04)';
        g.fillRect(x, 0, 12, h);
      }
      g.strokeStyle = '#9c7c3e';
      g.lineWidth = 10;
      g.strokeRect(14, 14, w - 28, h - 28);
      g.fillStyle = '#c8ae7c';
      g.fillRect(w * 0.43, h * 0.18, w * 0.14, h * 0.56);
      g.fillRect(w * 0.24, h * 0.33, w * 0.52, h * 0.09);
      const fade = g.createLinearGradient(0, h * 0.65, 0, h);
      fade.addColorStop(0, 'rgba(0,0,0,0)');
      fade.addColorStop(1, 'rgba(8,6,6,0.72)');
      g.fillStyle = fade;
      g.fillRect(0, h * 0.65, w, h * 0.35);
    },
    { maxAniso }
  );

  const gauge = makeCanvasTex(256, 256, (g, s) => {
    const cx = s / 2;
    const cy = s / 2;
    g.fillStyle = '#e5e0cf';
    g.beginPath();
    g.arc(cx, cy, s * 0.46, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#242424';
    g.lineWidth = 12;
    g.stroke();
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

  const cobweb = makeCanvasTex(
    256,
    256,
    (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.strokeStyle = 'rgba(218, 224, 218, 0.5)';
      const angles = [0, 0.26, 0.52, 0.8, 1.08, 1.34, Math.PI / 2];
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
    },
    { transparent: true }
  );

  const oilStain = makeCanvasTex(
    256,
    256,
    (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const gr = g.createRadialGradient(w / 2, h / 2, 18, w / 2, h / 2, 118);
      gr.addColorStop(0, 'rgba(12, 12, 10, 0.88)');
      gr.addColorStop(0.55, 'rgba(20, 18, 14, 0.55)');
      gr.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(w / 2, h / 2, 118, 88, 0.35, 0, Math.PI * 2);
      g.fill();
    },
    { transparent: true }
  );

  const waterFloor = makeCanvasTex(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = '#0f2026';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 42; i++) {
        const y = (i * 6.3) % h;
        g.strokeStyle = i % 3 === 0 ? 'rgba(130, 185, 200, 0.22)' : 'rgba(60, 110, 128, 0.16)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(w * 0.33, y + 8, w * 0.66, y - 8, w, y);
        g.stroke();
      }
    },
    { repeat: [2, 6], maxAniso }
  );

  const drainGrate = makeCanvasTex(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = '#1c1b1a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#070809';
      for (let y = 16; y < h - 12; y += 28) {
        g.fillRect(14, y, w - 28, 14);
      }
      g.strokeStyle = '#3a342c';
      g.lineWidth = 8;
      g.strokeRect(4, 4, w - 8, h - 8);
    },
    { repeat: [1, 8], maxAniso }
  );

  const medicalRecord = makeCanvasTex(256, 320, (g, w, h) => {
    g.fillStyle = '#cbc3ae';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(40, 34, 30, 0.65)';
    g.lineWidth = 4;
    g.strokeRect(12, 12, w - 24, h - 24);
    g.fillStyle = '#4e1616';
    g.font = 'bold 20px serif';
    g.fillText('CLINICAL FILE', 42, 46);
    g.fillStyle = 'rgba(30, 28, 26, 0.52)';
    for (let y = 78; y < h - 40; y += 24) {
      g.fillRect(28, y, w - 68 - ((y * 13) % 44), 6);
    }
    g.strokeStyle = 'rgba(130, 28, 28, 0.72)';
    g.lineWidth = 4;
    g.strokeRect(138, 224, 92, 42);
    g.fillStyle = 'rgba(130, 28, 28, 0.78)';
    g.font = 'bold 16px sans-serif';
    g.fillText('SEALED', 152, 250);
  });

  const makeSign = (text: string, sub?: string, danger = false): THREE.CanvasTexture =>
    makeCanvasTex(512, 128, (g) => {
      g.fillStyle = danger ? '#2a1111' : '#1f2224';
      g.fillRect(0, 0, 512, 128);
      g.strokeStyle = danger ? '#b03830' : '#756649';
      g.lineWidth = 8;
      g.strokeRect(8, 8, 496, 112);
      g.fillStyle = danger ? '#f0c4a8' : '#d7ccb2';
      g.font = 'bold 40px Inter, system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, 256, sub ? 50 : 66);
      if (sub) {
        g.fillStyle = danger ? '#df8a7e' : '#9aa8a4';
        g.font = '600 21px Inter, system-ui, sans-serif';
        g.fillText(sub, 256, 94);
      }
    });

  return {
    pentagram,
    crossBanner,
    gauge,
    cobweb,
    oilStain,
    waterFloor,
    drainGrate,
    medicalRecord,
    makeSign,
  };
}
