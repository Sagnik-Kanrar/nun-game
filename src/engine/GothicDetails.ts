import * as THREE from 'three';
import type { EscapeMapDef, RoomDef, WalkableSurfaceDef } from '../types/map';

/** Visual-only architecture layer: ceiling beams, plaster cracks, corner cobwebs. Adds no colliders. */
export function addGothicDetails(scene: THREE.Scene, map: EscapeMapDef, walkables: WalkableSurfaceDef[]): void {
  if (map.theme !== 'mansion' && map.theme !== 'bunker' && map.theme !== 'hospital') return;

  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const canvasTexture = (draw: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    draw(c.getContext('2d')!);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const line = (g: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number) => {
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  };

  const crackTex = canvasTexture((g) => {
    g.strokeStyle = 'rgba(12,8,6,0.85)';
    const branch = (x: number, y: number, a: number, w: number) => {
      for (let i = 0; i < 9 && w > 0.4; i++) {
        const nx = x + Math.cos(a) * 14, ny = y + Math.sin(a) * 14;
        g.lineWidth = w; line(g, x, y, nx, ny);
        x = nx; y = ny; a += (rand() - 0.5) * 1.1; w *= 0.86;
        if (rand() < 0.2) branch(x, y, a + (rand() < 0.5 ? 1 : -1), w * 0.7);
      }
    };
    branch(128, 8, Math.PI / 2, 4);
  });

  const webTex = canvasTexture((g) => {
    g.strokeStyle = 'rgba(205,205,200,0.55)';
    const spokes = [0, 0.3, 0.62, 0.95, 1.27, Math.PI / 2];
    spokes.forEach((a) => line(g, 0, 0, Math.cos(a) * 250, Math.sin(a) * 250));
    for (let r = 40; r < 240; r += 28) {
      for (let i = 1; i < spokes.length; i++) {
        const [a, b] = [spokes[i - 1], spokes[i]];
        g.beginPath();
        g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        g.quadraticCurveTo(Math.cos((a + b) / 2) * r * 0.82, Math.sin((a + b) / 2) * r * 0.82, Math.cos(b) * r, Math.sin(b) * r);
        g.stroke();
      }
    }
  });

  const paintTex = canvasTexture((g) => {
    g.fillStyle = '#3b2a12'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#15100d'; g.fillRect(22, 22, 212, 212);
    const glow = g.createRadialGradient(128, 90, 8, 128, 90, 100);
    glow.addColorStop(0, '#8a6a32'); glow.addColorStop(1, 'rgba(20,14,10,0)');
    g.fillStyle = glow; g.fillRect(22, 22, 212, 212);
    g.fillStyle = '#070504'; g.fillRect(120, 48, 16, 160); g.fillRect(84, 88, 88, 14);
    g.strokeStyle = 'rgba(190,170,130,0.25)';
    for (let i = 0; i < 60; i++) { const px = 24 + rand() * 200, py = 24 + rand() * 200; line(g, px, py, px + rand() * 10, py + rand() * 14); }
  });

  const curtainTex = canvasTexture((g) => {
    for (let px = 0; px < 256; px += 4) {
      const shade = 22 + Math.sin(px / 14) * 12;
      g.fillStyle = `rgb(${shade + 22},${shade * 0.4},${shade * 0.4})`;
      g.fillRect(px, 0, 4, 200 + rand() * 56);
    }
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 14; i++) { g.beginPath(); g.ellipse(rand() * 256, 90 + rand() * 160, 2 + rand() * 7, 6 + rand() * 20, rand(), 0, 7); g.fill(); }
  });

  const decal = (map_: THREE.Texture) =>
    new THREE.MeshStandardMaterial({ map: map_, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 1 });
  const crackMat = decal(crackTex);
  const webMat = decal(webTex);
  const plane = new THREE.PlaneGeometry(1, 1);
  const paintMat = new THREE.MeshStandardMaterial({ map: paintTex, roughness: 0.6 });
  const curtainMat = new THREE.MeshStandardMaterial({ map: curtainTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 });
  const lampMat = new THREE.MeshStandardMaterial({ color: '#c99a55', emissive: '#ff9a3c', emissiveIntensity: 1.4 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#4a2c1c', roughness: 0.7, metalness: 0.6 });
  const lampGeo = new THREE.SphereGeometry(0.07, 8, 6);
  const armGeo = new THREE.BoxGeometry(0.06, 0.22, 0.12);
  const beams: THREE.Matrix4[] = [];
  const papers: THREE.Matrix4[] = [];
  const rubble: THREE.Matrix4[] = [];
  const links: THREE.Matrix4[] = [];
  const planks: THREE.Matrix4[] = [];
  const peelMat = new THREE.MeshStandardMaterial({ color: '#1b1d22', roughness: 0.96, side: THREE.DoubleSide });
  const candleWaxMat = new THREE.MeshStandardMaterial({ color: '#d9ceb8', roughness: 0.7 });
  const candleFlameMat = new THREE.MeshBasicMaterial({ color: '#ffae42' });
  const candleGeo = new THREE.CylinderGeometry(0.025, 0.03, 0.14, 8);
  const flameGeo = new THREE.SphereGeometry(0.018, 6, 6);
  const place = (list: THREE.Matrix4[], px: number, py: number, pz: number, rx: number, ry: number, sx: number, sy: number, sz: number) => {
    dummy.position.set(px, py, pz);
    dummy.rotation.set(rx, ry, 0, 'YXZ');
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    list.push(dummy.matrix.clone());
  };
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, px: number, py: number, pz: number, ry: number, sx = 1, sy = 1) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(px, py, pz);
    mesh.rotation.y = ry;
    mesh.scale.set(sx, sy, 1);
    scene.add(mesh);
  };
  const dummy = new THREE.Object3D();

  const nearOpening = (room: RoomDef, side: 'north' | 'south' | 'east' | 'west', px: number, pz: number) => {
    const alongX = side === 'north' || side === 'south';
    const pos = alongX ? px : pz;
    const hitsDoor = map.doors.some((d) => Math.hypot(d.x - px, d.z - pz) < 1.4);
    const hitsWindow = room.windows?.some(
      (w) => w.wall === side && Math.abs((alongX ? room.x : room.z) + w.offset - pos) < w.width / 2 + 0.7
    );
    return hitsDoor || Boolean(hitsWindow);
  };

  for (const room of map.rooms) {
    const { x, z, width, depth, height } = room;
    const floorY = room.floorY ?? 0;
    const top = floorY + height;

    // Beams run across the shorter span; skipped where stairs or balconies need headroom
    const alongX = width <= depth;
    const length = alongX ? width : depth;
    const run = alongX ? depth : width;
    const count = Math.floor(run / 2);
    for (let i = 1; i <= count; i++) {
      const off = -run / 2 + (run * i) / (count + 1);
      const bx = alongX ? x : x + off;
      const bz = alongX ? z + off : z;
      const hx = (alongX ? length : 0.18) / 2;
      const hz = (alongX ? 0.18 : length) / 2;
      const blocked = walkables.some((w) => {
        const high = Math.max(w.yStart, w.yEnd);
        return high > top - 2.1 && high <= top + 0.3 && high > floorY + 0.1 &&
          w.minX < bx + hx && w.maxX > bx - hx && w.minZ < bz + hz && w.maxZ > bz - hz;
      });
      if (blocked) continue;
      place(beams, bx, top - 0.11, bz, 0, 0, hx * 2, 0.22, hz * 2);
    }

    // One crack per wall, kept above the wainscot and clear of doors and windows
    const walls = [
      { side: 'north' as const, px: x + (rand() - 0.5) * (width - 2), pz: z - depth / 2 + 0.135, rot: 0 },
      { side: 'south' as const, px: x + (rand() - 0.5) * (width - 2), pz: z + depth / 2 - 0.135, rot: Math.PI },
      { side: 'west' as const, px: x - width / 2 + 0.135, pz: z + (rand() - 0.5) * (depth - 2), rot: Math.PI / 2 },
      { side: 'east' as const, px: x + width / 2 - 0.135, pz: z + (rand() - 0.5) * (depth - 2), rot: -Math.PI / 2 },
    ];
    for (const w of walls) {
      if (nearOpening(room, w.side, w.px, w.pz)) continue;
      const size = 1 + rand() * 0.7;
      const crack = new THREE.Mesh(plane, crackMat);
      crack.position.set(w.px, top - size / 2 - 0.15, w.pz);
      crack.rotation.y = w.rot;
      crack.scale.set(size, size, 1);
      scene.add(crack);
    }

    // Paintings (above ground) or rusted chains (basement), plus a wall lamp, on clear wall space
    walls.forEach((w, i) => {
      const alongX = w.side === 'north' || w.side === 'south';
      const span = alongX ? width : depth;
      const at = (f: number) => ({ px: alongX ? x + span * f : w.px, pz: alongX ? w.pz : z + span * f });
      const a = at(-0.27);
      if (!nearOpening(room, w.side, a.px, a.pz)) {
        if (floorY >= 0) {
          const pMesh = new THREE.Mesh(plane, paintMat);
          pMesh.position.set(a.px, floorY + 1.9, a.pz);
          pMesh.rotation.y = w.rot;
          pMesh.rotation.z = (rand() - 0.5) * 0.18; // Slightly crooked horror frames
          pMesh.scale.set(0.7, 0.95, 1);
          scene.add(pMesh);

          // Peeling plaster patch nearby (like Image 2)
          if (i % 2 === 1) {
            const patch = new THREE.Mesh(plane, peelMat);
            patch.position.set(a.px + Math.cos(w.rot) * 0.9, floorY + 1.55, a.pz - Math.sin(w.rot) * 0.9);
            patch.rotation.y = w.rot;
            patch.scale.set(0.55 + rand() * 0.4, 0.8 + rand() * 0.5, 1);
            scene.add(patch);
          }
        } else {
          for (let k = 0; k < 9; k++) {
            place(links, a.px + Math.sin(w.rot) * 0.04, floorY + 2.1 - k * 0.09, a.pz + Math.cos(w.rot) * 0.04, 0, w.rot + (k % 2) * 1.2, 1, 1.4, 1);
          }
        }
      }
      const b = at(0.27);
      if (i % 2 === 0 && !nearOpening(room, w.side, b.px, b.pz)) {
        const ox = Math.sin(w.rot) * 0.09, oz = Math.cos(w.rot) * 0.09;
        add(armGeo, ironMat, b.px, floorY + 1.85, b.pz, w.rot);
        add(lampGeo, lampMat, b.px + ox, floorY + 2.02, b.pz + oz, 0);
        if (i === 0) {
          const sconceGlow = new THREE.PointLight('#ff9a3c', 0.45, 5.5, 2);
          sconceGlow.position.set(b.px + ox * 2, floorY + 2.02, b.pz + oz * 2);
          scene.add(sconceGlow);
        }
      }
    });

    // Torn curtains on both sides of each window
    for (const win of room.windows ?? []) {
      const w = walls.find((q) => q.side === win.wall)!;
      const alongX = w.side === 'north' || w.side === 'south';
      const h = win.sillHeight + win.height + 0.1;
      for (const s of [-1, 1]) {
        const along = (alongX ? x : z) + win.offset + s * (win.width / 2 + 0.12);
        const px = alongX ? along : w.px + Math.sin(w.rot) * 0.08;
        const pz = alongX ? w.pz + Math.cos(w.rot) * 0.08 : along;
        add(plane, curtainMat, px, floorY + h / 2 + 0.05, pz, w.rot, 0.55, h);
      }
    }

    // Scattered papers, fallen wooden planks (Image 4), and rubble hugging the walls
    for (let i = 0; i < 4; i++) {
      place(
        planks,
        x + (rand() - 0.5) * (width - 2.2),
        floorY + 0.018 + i * 0.004,
        z + (rand() - 0.5) * (depth - 2.2),
        0,
        rand() * Math.PI,
        1.4 + rand() * 0.8,
        0.032,
        0.18
      );
    }
    // Single flickering wax candle on a room corner (Image 3)
    const cx = x - width / 2 + 0.55;
    const cz = z - depth / 2 + 0.55;
    const candle = new THREE.Mesh(candleGeo, candleWaxMat);
    candle.position.set(cx, floorY + 0.07, cz);
    const flame = new THREE.Mesh(flameGeo, candleFlameMat);
    flame.position.set(cx, floorY + 0.16, cz);
    const candleLight = new THREE.PointLight('#ff9f3a', 0.55, 4.2, 2);
    candleLight.position.set(cx, floorY + 0.24, cz);
    scene.add(candle, flame, candleLight);

    for (let i = 0; i < 10; i++) {
      place(papers, x + (rand() - 0.5) * (width - 1), floorY + 0.022 + i * 0.0005, z + (rand() - 0.5) * (depth - 1), -Math.PI / 2, rand() * 6.3, 0.21, 0.3, 1);
    }
    for (let i = 0; i < 24; i++) {
      const sx = rand() < 0.5 ? -1 : 1, size = 0.03 + rand() * 0.05;
      const onX = i % 2 === 0;
      const px = onX ? x + (rand() - 0.5) * (width - 0.6) : x + sx * (width / 2 - 0.25 - rand() * 0.2);
      const pz = onX ? z + sx * (depth / 2 - 0.25 - rand() * 0.2) : z + (rand() - 0.5) * (depth - 0.6);
      place(rubble, px, floorY + size * 0.5, pz, rand() * 3, rand() * 3, size, size * 0.6, size);
    }

    // Cobwebs spanning two upper corners, diagonally
    for (const [sx, sz] of [[-1, -1], [1, 1]]) {
      const web = new THREE.Mesh(plane, webMat);
      web.position.set(x + sx * (width / 2 - 0.42), top - 0.55, z + sz * (depth / 2 - 0.42));
      // Texture hub is top-left, so point local -X into the corner
      web.rotation.y = Math.atan2(-sz, sx) + Math.PI;
      web.scale.set(0.9, 0.9, 1);
      scene.add(web);
    }
  }

  const instanced = (geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[]) => {
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((m, k) => mesh.setMatrixAt(k, m));
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    scene.add(mesh);
  };
  instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#241710', roughness: 0.85 }), beams);
  instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#3b281a', roughness: 0.88 }), planks);
  instanced(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#a89c82', roughness: 1 }), papers);
  instanced(new THREE.DodecahedronGeometry(1), new THREE.MeshStandardMaterial({ color: '#4b443d', roughness: 1 }), rubble);
  instanced(new THREE.TorusGeometry(0.045, 0.012, 6, 10), ironMat, links);
}

/** Moonlit glass with a jagged hole and radiating fractures. */
export function brokenGlassTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#8fa9d0';
  g.fillRect(0, 0, 256, 256);
  const pts = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2, r = i % 2 ? 24 : 58;
    return [160 + Math.cos(a) * r, 100 + Math.sin(a) * r];
  });
  g.strokeStyle = '#e8f1ff';
  g.lineWidth = 2;
  pts.forEach(([px, py]) => { g.beginPath(); g.moveTo(160, 100); g.lineTo(160 + (px - 160) * 3, 100 + (py - 100) * 3); g.stroke(); });
  g.fillStyle = '#05070b';
  g.beginPath();
  pts.forEach(([px, py]) => g.lineTo(px, py));
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
