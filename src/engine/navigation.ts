import {
  PLAYER_RADIUS,
  STEP_UP,
  INTERACT_RANGE,
  type Condition,
  type MapDef,
  type Vec2,
  type Vec3,
  type TileDef,
} from '../types';

export const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
export const nextSeed = (seed: number) => (Math.imul(seed, 1664525) + 1013904223) >>> 0;
export const keyAt = (map: MapDef, p: Vec2) => Math.floor(p.y) * map.width + Math.floor(p.x);
export const centerOf = (map: MapDef, i: number) => ({
  x: (i % map.width) + 0.5,
  y: Math.floor(i / map.width) + 0.5,
});
export function tile(map: MapDef, x: number, y: number) {
  return x >= 0 && y >= 0 && x < map.width && y < map.height
    ? (map.tiles[Math.floor(y) * map.width + Math.floor(x)] ?? null)
    : null;
}
export function pit(t: TileDef) {
  return t.kind === 'water' || t.kind === 'void';
}
type Flags = Record<string, boolean>;
export function matches(c: Condition | undefined, flags: Flags, items: Record<string, number> = {}, level = 1) {
  return (
    !c ||
    ((!c.all || c.all.every((k) => flags[k] === true)) &&
      (!c.none || c.none.every((k) => flags[k] !== true)) &&
      (!c.minLevel || level >= c.minLevel) &&
      (!c.hasItem || (items[c.hasItem] ?? 0) > 0))
  );
}
export function resolveMap(base: MapDef, test: (c?: Condition) => boolean) {
  const tiles = base.tiles.slice();
  for (const o of base.overrides)
    if (test(o.when)) for (const t of o.tiles) tiles[t.y * base.width + t.x] = t.tile;
  return { ...base, tiles, entities: base.entities.filter((e) => test(e.when)) };
}
export class Floor {
  private obstacles: (Vec2 & { radius: number })[];
  constructor(readonly map: MapDef) {
    this.obstacles = map.entities.flatMap((e) => {
      const radius =
        e.type === 'prop' ? e.radius : e.type === 'npc' ? 0.24 : e.type === 'foe' && e.dialogue ? 0.45 : 0;
      return radius ? [{ x: e.x, y: e.y, radius }] : [];
    });
  }
  clear(p: Vec2, maxZ: number, r = PLAYER_RADIUS, previous?: Vec2) {
    const { x, y } = p;
    for (let j = Math.floor(y - r); j <= Math.floor(y + r); j++)
      for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) {
        const t = tile(this.map, i, j);
        if (!t || t.solid || (!pit(t) && t.z > maxZ)) {
          const overlap = (x - clamp(x, i, i + 1)) ** 2 + (y - clamp(y, j, j + 1)) ** 2;
          if (overlap >= r * r) continue;
          // Moving off a cliff can leave the back of the circle touching the upper face.
          if (
            previous &&
            t &&
            !t.solid &&
            overlap > 0 &&
            overlap >=
              (previous.x - clamp(previous.x, i, i + 1)) ** 2 + (previous.y - clamp(previous.y, j, j + 1)) ** 2
          )
            continue;
          return false;
        }
      }
    return !this.obstacles.some((o) => (x - o.x) ** 2 + (y - o.y) ** 2 < (r + o.radius) ** 2);
  }
  stand(p: Vec2): Vec3 | null {
    const t = tile(this.map, p.x, p.y);
    return t && !pit(t) && this.clear(p, t.z + STEP_UP) ? { x: p.x, y: p.y, z: t.z } : null;
  }
  nearest(p: Vec2, accept: (v: Vec3) => boolean = () => true) {
    const exact = this.stand(p);
    if (exact && accept(exact)) return exact;
    let best: Vec3 | null = null,
      dist = Infinity;
    const { width, height } = this.map;
    const cx = clamp(Math.floor(p.x), 0, width - 1),
      cy = clamp(Math.floor(p.y), 0, height - 1);
    // Search expanding square perimeters. Beyond this ring every tile centre
    // is at least r + 0.5 units away along one axis.
    for (let r = 0; r < Math.max(width, height) && r - 0.5 < dist; r++) {
      for (let y = Math.max(0, cy - r); y <= Math.min(height - 1, cy + r); y++) {
        const edge = Math.abs(y - cy) === r;
        for (
          let x = edge ? Math.max(0, cx - r) : cx - r;
          x <= Math.min(width - 1, cx + r);
          x += edge ? 1 : 2 * r
        ) {
          if (x < 0) continue;
          const q = { x: x + 0.5, y: y + 0.5 },
            d = distance(p, q);
          if (d >= dist) continue;
          const v = this.stand(q);
          if (v && accept(v)) {
            best = v;
            dist = d;
          }
        }
      }
    }
    return best;
  }
}

// Directed because a drop can be one way. Build the transpose too so every
// candidate landing can share a single search back from all safe exits.
function graph(floor: Floor) {
  const map = floor.map;
  const pts = map.tiles.map((_, i) => floor.stand(centerOf(map, i)));
  const forward = pts.map(() => [] as number[]),
    reverse = pts.map(() => [] as number[]);
  const springs = map.entities.filter((e) => e.type === 'spring');
  pts.forEach((p, i) => {
    if (!p) return;
    const rise = springs.some((s) => distance(s, p) < 0.75) ? 3 : 1;
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        if (!dx && !dy) continue;
        const step = Math.hypot(dx, dy);
        for (let n = 1; n * step <= 3.2; n++) {
          const x = p.x + dx * n,
            y = p.y + dy * n,
            t = tile(map, x, y);
          if (!t || t.solid || (t.z > p.z + rise && !pit(t))) break;
          const j = keyAt(map, { x, y });
          if (!floor.clear({ x: x - dx * 0.5, y: y - dy * 0.5 }, p.z + rise)) break;
          if (pit(t)) continue;
          if (pts[j]) {
            forward[i]!.push(j);
            reverse[j]!.push(i);
          }
          break;
        }
      }
  });
  return { pts, forward, reverse };
}
function flood(edges: number[][], start: number[]) {
  const seen = new Set(start);
  for (const i of seen) for (const j of edges[i] ?? []) seen.add(j);
  return seen;
}
export function reachable(map: MapDef, from: Vec2, flags: Flags = {}) {
  const floor = new Floor(resolveMap(map, (c) => matches(c, flags)));
  const { forward } = graph(floor);
  const p = floor.nearest(centerOf(map, keyAt(map, from)));
  return flood(forward, p ? [keyAt(map, p)] : []);
}
export function landings(floor: Floor, test: (c?: Condition) => boolean) {
  const { map } = floor,
    { pts, forward, reverse } = graph(floor);
  const exits = map.entities.filter(
    (e) => (e.type === 'exit' && test(e.requires)) || (e.type === 'prop' && e.prop === 'timeWell'),
  );
  const roots: number[] = [];
  pts.forEach((p, i) => {
    if (p && exits.some((e) => distance(p, e) <= Math.max(INTERACT_RANGE, e.type === 'exit' ? e.radius : 0)))
      roots.push(i);
  });
  const spawn = floor.nearest(centerOf(map, keyAt(map, map.spawn)));
  const origin = spawn ? [keyAt(map, spawn)] : [];
  const safe = flood(reverse, roots.length ? roots : origin);
  // A well on the far bank must never unlock the pre-seed gorge.
  if (map.zone === 'terrace' && !test({ all: ['sunSeedPlanted'] })) {
    const near = flood(forward, origin);
    for (const i of safe) if (!near.has(i)) safe.delete(i);
  }
  return safe;
}
