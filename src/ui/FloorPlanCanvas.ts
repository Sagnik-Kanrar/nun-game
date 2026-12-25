import type { EscapeMapDef } from '../types/map';

export function renderFloorPlan(
  canvas: HTMLCanvasElement,
  map: EscapeMapDef,
  playerX: number,
  playerZ: number,
  playerYaw: number,
  collectedItems: Set<string>,
  detailed = false
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Compute bounding box of all rooms
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const r of map.rooms) {
    minX = Math.min(minX, r.x - r.width / 2);
    maxX = Math.max(maxX, r.x + r.width / 2);
    minZ = Math.min(minZ, r.z - r.depth / 2);
    maxZ = Math.max(maxZ, r.z + r.depth / 2);
  }
  const pad = 2.0;
  const spanX = maxX - minX + pad * 2;
  const spanZ = maxZ - minZ + pad * 2;
  const scale = Math.min(w / spanX, h / spanZ);
  const offX = (w - spanX * scale) / 2 - (minX - pad) * scale;
  const offZ = (h - spanZ * scale) / 2 - (minZ - pad) * scale;

  const toX = (wx: number) => wx * scale + offX;
  const toY = (wz: number) => wz * scale + offZ;

  // Blueprint background
  ctx.fillStyle = detailed ? 'rgba(9, 13, 18, 0.96)' : 'rgba(9, 13, 18, 0.82)';
  ctx.fillRect(0, 0, w, h);

  // Rooms
  for (const r of map.rooms) {
    const rx = toX(r.x - r.width / 2);
    const ry = toY(r.z - r.depth / 2);
    const rw = r.width * scale;
    const rh = r.depth * scale;

    ctx.fillStyle = 'rgba(28, 38, 48, 0.85)';
    ctx.fillRect(rx, ry, rw, rh);

    ctx.strokeStyle = '#7ea3c4';
    ctx.lineWidth = detailed ? 2.5 : 1.8;
    ctx.strokeRect(rx, ry, rw, rh);

    if (detailed) {
      ctx.fillStyle = 'rgba(195, 218, 238, 0.72)';
      ctx.font = '600 11px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(r.name, toX(r.x), toY(r.z) + 4);
    }
  }

  // Props (if detailed)
  if (detailed) {
    ctx.fillStyle = 'rgba(140, 160, 180, 0.35)';
    for (const p of map.props) {
      if (!p.collide) continue;
      const pw = (p.colliderSize?.[0] ?? 0.5) * 2 * scale;
      const pd = (p.colliderSize?.[1] ?? 0.5) * 2 * scale;
      ctx.fillRect(toX(p.x) - pw / 2, toY(p.z) - pd / 2, pw, pd);
    }
  }

  // Doors
  for (const d of map.doors) {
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

  // Objective Items
  for (const item of map.items) {
    if (collectedItems.has(item.name)) continue;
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
