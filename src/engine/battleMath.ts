import {
  type AreaDef,
  type AreaPreview,
  type Combatant,
  type Element,
  type Perk,
  type StatusId,
  type Vec2,
  type Vec3,
} from '../types';
import { distance, Floor } from './navigation';

export function perk(c: Combatant, id: Perk['type'], element?: Element) {
  return c.perks.reduce(
    (sum, p) =>
      sum +
      (p.type === id && (!('element' in p) || p.element === element)
        ? 'value' in p
          ? p.value
          : 'ms' in p
            ? p.ms
            : 1
        : 0),
    0,
  );
}
export function status(c: Combatant, id: StatusId) {
  return c.statuses.find((s) => s.id === id)?.power ?? 0;
}
export function toward(a: Vec2, b: Vec2) {
  const d = distance(a, b);
  return d ? { x: (b.x - a.x) / d, y: (b.y - a.y) / d } : { x: 1, y: 0 };
}
export function offset(a: Vec3, dir: Vec2, forward: number, side = 0) {
  return { x: a.x + dir.x * forward - dir.y * side, y: a.y + dir.y * forward + dir.x * side, z: a.z };
}
function inside(vertices: Vec2[], p: Vec2) {
  const signs = vertices.map((a, i) => {
    const b = vertices[(i + 1) % vertices.length]!;
    return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
  });
  return signs.every((n) => n >= -1e-6) || signs.every((n) => n <= 1e-6);
}
export function areaHits(
  area: AreaDef,
  caster: Combatant,
  target: Combatant,
  candidates: Combatant[],
  heroes: Combatant[],
  friendly: boolean,
  pull: number | undefined,
  move: (c: Combatant, p: Vec3) => Vec3,
) {
  const from = caster.home,
    center = { ...target.home },
    dir = toward(from, center);
  const preview: AreaPreview = { area, center, friendly, pullRadius: pull, estimate: [], hitUids: [] };
  if (area.shape === 'circle') preview.radius = area.radius;
  if (area.shape === 'single') preview.radius = 0.45;
  if (area.shape === 'line') {
    const w = area.width / 2;
    preview.polygon = [
      offset(from, dir, 0, w),
      offset(from, dir, area.length, w),
      offset(from, dir, area.length, -w),
      offset(from, dir, 0, -w),
    ];
  }
  if (area.shape === 'triangle') {
    preview.polygon =
      heroes.length === 3
        ? heroes.map((h) => ({ ...h.home }))
        : [{ ...from }, offset(from, dir, 10, -6), offset(from, dir, 10, 6)];
  }
  const moves = new Map<Combatant, Vec3>();
  for (const c of candidates) {
    let p = c.home;
    if (pull && c !== target && distance(center, p) <= pull) {
      p = move(c, offset(center, toward(center, p), 0.58));
      moves.set(c, p);
    }
    if (
      area.shape === 'all' ||
      (area.shape === 'single' && c === target) ||
      (area.shape === 'circle' && distance(p, center) <= area.radius) ||
      (preview.polygon && inside(preview.polygon, p))
    )
      preview.hitUids.push(c.uid);
  }
  return { preview, moves };
}
export function constrain(floor: Floor, center: Vec3, radius: number, c: Combatant, p: Vec3) {
  const dest = distance(p, center) > radius ? offset(center, toward(center, p), radius) : p;
  return floor.nearest(dest, (q) => distance(q, center) <= radius) ?? { ...c.home };
}
