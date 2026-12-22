import { TILE_H, TILE_W, TILE_Z, type Facing, type Vec2 } from '../types';

/** World (tiles, levels) to unscaled iso pixels. Tile (i,j) spans [i,i+1) x [j,j+1). */
export function worldToIso(x: number, y: number, z = 0): Vec2 {
  return { x: ((x - y) * TILE_W) / 2, y: ((x + y) * TILE_H) / 2 - z * TILE_Z };
}

/** Inverse of worldToIso for a known height. */
export function isoToWorld(sx: number, sy: number, z = 0): Vec2 {
  const a = sx / (TILE_W / 2);
  const b = (sy + z * TILE_Z) / (TILE_H / 2);
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

/** Screen-relative input (dx right, dy down) to a unit world direction, or zero. */
export function screenDirToWorld(dx: number, dy: number): Vec2 {
  const len = Math.hypot(dx, dy);
  if (len < 0.15) return { x: 0, y: 0 };
  const wx = dx + dy;
  const wy = dy - dx;
  const wl = Math.hypot(wx, wy);
  const mag = Math.min(1, len);
  return { x: (wx / wl) * mag, y: (wy / wl) * mag };
}

const FACINGS: readonly Facing[] = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];

/** World direction to screen-space facing. */
export function facingOf(wx: number, wy: number, fallback: Facing = 's'): Facing {
  if (Math.abs(wx) + Math.abs(wy) < 1e-6) return fallback;
  const angle = Math.atan2(wx + wy, wx - wy);
  return FACINGS[(Math.round(angle / (Math.PI / 4)) + 8) % 8] ?? fallback;
}
