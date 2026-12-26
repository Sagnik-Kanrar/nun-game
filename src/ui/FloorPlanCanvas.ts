import type { EscapeMapDef } from '../types/map';

export function renderFloorPlan(
  canvas: HTMLCanvasElement,
  map: EscapeMapDef,
  playerX: number,
  playerZ: number,
  playerYaw: number,
  collectedItems: Set<string>,
  detailed = false,
  playerY = 0
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const isBasement = playerY < -1.5;
  const isAttic = playerY > 5.8;
  const isUpper = playerY > 2.2 && !isAttic;
  const visibleRooms = map.rooms.filter((r) => {
    const fy = r.floorY ?? 0;
    if (isBasement) return fy < -1.5;
    if (isAttic) return fy > 5.8;
    if (isUpper) return fy > 2.2 && fy <= 5.8;
    return fy >= -1.5 && fy <= 2.2;
  });
  const roomList = visibleRooms.length > 0 ? visibleRooms : map.rooms;
  if (roomList.length === 0) return;

  // Compute bounding box of visible floor rooms
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const r of roomList) {
    minX = Math.min(minX, r.x - r.width / 2);
    maxX = Math.max(maxX, r.x + r.width / 2);
    minZ = Math.min(minZ, r.z - r.depth / 2);
    maxZ = Math.max(maxZ, r.z + r.depth / 2);
  }
  const pad = 2.0;
  const spanX = Math.max(1, maxX - minX + pad * 2);
  const spanZ = Math.max(1, maxZ - minZ + pad * 2);
  const scale = Math.min(w / spanX, h / spanZ);
  const offX = (w - spanX * scale) / 2 - (minX - pad) * scale;
  const offZ = (h - spanZ * scale) / 2 - (minZ - pad) * scale;

  const toX = (wx: number) => wx * scale + offX;
  const toY = (wz: number) => wz * scale + offZ;

  // Blueprint background
  ctx.fillStyle = detailed ? 'rgba(9, 13, 18, 0.96)' : 'rgba(9, 13, 18, 0.82)';
  ctx.fillRect(0, 0, w, h);

  // Rooms
  for (const r of roomList) {
    const rx = toX(r.x - r.width / 2);
    const ry = toY(r.z - r.depth / 2);
    const rw = r.width * scale;
    const rh = r.depth * scale;

    if (r.id === 'cursed_ritual_room') {
      ctx.fillStyle = 'rgba(72, 20, 24, 0.88)';
      ctx.strokeStyle = '#d96b64';
    } else if (r.id.startsWith('generator_room')) {
      ctx.fillStyle = 'rgba(58, 48, 22, 0.88)';
      ctx.strokeStyle = '#e0b85a';
    } else if (r.id === 'attic_secret_room') {
      ctx.fillStyle = 'rgba(42, 32, 54, 0.88)';
      ctx.strokeStyle = '#a78bfa';
    } else {
      ctx.fillStyle = isBasement
        ? 'rgba(24, 34, 32, 0.88)'
        : isAttic
        ? 'rgba(38, 30, 24, 0.9)'
        : 'rgba(28, 38, 48, 0.85)';
      ctx.strokeStyle = isBasement ? '#7ba89c' : isAttic ? '#c49a6c' : '#7ea3c4';
    }
    ctx.fillRect(rx, ry, rw, rh);

    ctx.lineWidth = detailed ? 2.5 : 1.8;
    ctx.strokeRect(rx, ry, rw, rh);

    if (detailed) {
      ctx.fillStyle = 'rgba(215, 226, 238, 0.82)';
      ctx.font = '600 10px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(r.name, toX(r.x), toY(r.z) + 4);
    }
  }

  // Floor badge
  ctx.fillStyle = isBasement ? '#e0b85a' : isAttic ? '#c49a6c' : '#8cb4d8';
  ctx.font = 'bold 10px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    isBasement ? 'B1 BASEMENT' : isAttic ? '3F ATTIC' : isUpper ? '2F UPPER' : '1F GROUND',
    8,
    15
  );

  // Props (if detailed)
  if (detailed) {
    ctx.fillStyle = 'rgba(140, 160, 180, 0.35)';
    for (const p of map.props) {
      if (!p.collide) continue;
      if (isBasement && p.y >= -1.5) continue;
      if (isAttic && p.y <= 5.8) continue;
      if (isUpper && (p.y <= 2.2 || p.y > 5.8)) continue;
      if (!isBasement && !isUpper && !isAttic && (p.y < -1.5 || p.y > 2.2)) continue;
      const pw = (p.colliderSize?.[0] ?? 0.5) * 2 * scale;
      const pd = (p.colliderSize?.[1] ?? 0.5) * 2 * scale;
      ctx.fillRect(toX(p.x) - pw / 2, toY(p.z) - pd / 2, pw, pd);
    }
  }

  // Doors on active floor
  for (const d of map.doors) {
    const dfy = d.floorY ?? 0;
    if (isBasement && dfy >= -1.5) continue;
    if (isAttic && dfy <= 5.8) continue;
    if (isUpper && (dfy <= 2.2 || dfy > 5.8)) continue;
    if (!isBasement && !isUpper && !isAttic && (dfy < -1.5 || dfy > 2.2)) continue;
    const dx = toX(d.x);
    const dy = toY(d.z);
    const isHoriz = Math.abs(Math.sin(d.rotY)) < 0.5;
    ctx.strokeStyle = d.isExit ? '#ff4d4d' : d.locked ? '#ffb84d' : '#5ce08a';
    ctx.lineWidth = detailed ? 4 : 3;
    ctx.beginPath();
    if (isHoriz) {
      ctx.moveTo(dx - 0.55 * scale, dy);
      ctx.lineTo(dx + 0.55 * scale, dy);
    } else {
      ctx.moveTo(dx, dy - 0.55 * scale);
      ctx.lineTo(dx, dy + 0.55 * scale);
    }
    ctx.stroke();
  }

  // Objective Items on active floor
  for (const item of map.items) {
    if (collectedItems.has(item.name)) continue;
    if (isBasement && item.y >= -1.5) continue;
    if (isAttic && item.y <= 5.8) continue;
    if (isUpper && (item.y <= 2.2 || item.y > 5.8)) continue;
    if (!isBasement && !isUpper && !isAttic && (item.y < -1.5 || item.y > 2.2)) continue;
    ctx.fillStyle = '#ffd24d';
    ctx.beginPath();
    ctx.arc(toX(item.x), toY(item.z), detailed ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player position & view cone
  const px = toX(playerX);
  const py = toY(playerZ);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-playerYaw);
  ctx.fillStyle = 'rgba(255, 232, 165, 0.25)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-14, -28);
  ctx.lineTo(14, -28);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px, py, detailed ? 4.5 : 3.5, 0, Math.PI * 2);
  ctx.fill();
}
