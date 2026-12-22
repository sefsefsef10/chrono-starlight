import { TILE_Z, type EraId, type MapDef, type SideKind, type TileKind } from '../types';
import { worldToIso } from '../engine/iso';
import {
  canvas,
  Paint,
  ramp,
  random,
  ink,
  plum,
  ice,
  teal,
  wood,
  stone,
  red,
  blue,
  gold,
  G,
  W,
  type Ramp,
} from './pixel';
const clay = ramp('472441 813340 b14a41 d56a4a f89c63'),
  lawn = ramp('215451 55864c 84b852 9fcb56 cfe86d'),
  forest = ramp('133744 155042 216951 33845c 71b964'),
  dust = ramp('534057 99654c c89361 e4b875 ffdf95'),
  pave = ramp('654553 9c7061 c39576 dbaf84 f5d19b'),
  slate = ramp('242042 30325f 414580 545896 7d85bc'),
  sea = ramp('122f58 19507b 217798 38a9b8 8bebd4'),
  alabaster = ramp('54496a 84788e b2a1a4 d3c5bc fff3d4'),
  steel = ramp('1d1d49 293161 364b78 50699c 79bcdd'),
  timber = ramp('48283b 84423c b66c42 d78d51 fbb866'),
  tileRed = ramp('622035 8d2c38 bc3d36 df5b37 ff9c51'),
  tileBlue = ramp('1b203f 263560 305687 447fb4 8ddade');
const colors: Record<TileKind, Ramp> = {
  grass: lawn,
  tallgrass: lawn,
  flowers: lawn,
  path: dust,
  cobble: pave,
  plank: timber,
  roofRed: tileRed,
  roofBlue: tileBlue,
  thatch: dust,
  stone: stone,
  moss: forest,
  rune: teal,
  sand: dust,
  water: sea,
  void: ink,
  metal: steel,
  glass: slate,
  crystal: blue,
  ash: slate,
  canopy: forest,
  starbark: plum,
  marble: alabaster,
  gold: gold,
};
const sides: Record<SideKind, Ramp> = {
  earth: wood,
  cliff: stone,
  stone,
  brick: clay,
  timber: dust,
  metal: steel,
  crystal: blue,
  bark: wood,
  marble: alabaster,
};
export interface Column {
  x: number;
  y: number;
  i: number;
  j: number;
  z: number;
  img: HTMLCanvasElement;
}
export class Terrain {
  img: HTMLCanvasElement;
  walls: Column[] = [];
  water: { x: number; y: number }[] = [];
  /** Glowing living bridges. */
  lit: { x: number; y: number; color: string }[] = [];
  ox: number;
  oy = 200;
  constructor(public map: MapDef) {
    this.ox = map.height * 32;
    this.img = canvas(32 * (map.width + map.height), 16 * (map.width + map.height) + 420);
    const c = this.img.getContext('2d')!;
    const at = (i: number, j: number) =>
      i < 0 || j < 0 || i >= map.width || j >= map.height ? undefined : map.tiles[j * map.width + i];
    const height = (i: number, j: number) => {
      const v = at(i, j);
      return !v || v.kind === 'void' ? -5 : v.z;
    };
    const cache = new Map<string, HTMLCanvasElement>();
    for (let d = 0; d < map.width + map.height; d++)
      for (let i = 0; i < map.width; i++) {
        const j = d - i,
          t = at(i, j);
        if (!t || t.kind === 'void') continue;
        const { x, y } = worldToIso(i, j, t.z);
        const left = Math.max(0, Math.round((t.z - height(i, j + 1)) * TILE_Z)),
          right = Math.max(0, Math.round((t.z - height(i + 1, j)) * TILE_Z));
        const a = Math.max(0, height(i - 1, j) - t.z),
          b = Math.max(0, height(i, j - 1) - t.z);
        const seed = (Math.imul(i + 7, 91) ^ Math.imul(j + 3, 43) ^ (i * j)) % 13;
        const key = [t.kind, t.side, seed, left, right, a, b].join('/');
        let img = cache.get(key);
        if (!img) {
          img = column(t.kind, t.side ?? 'earth', map.era, seed, left, right, a, b);
          cache.set(key, img);
        }
        c.drawImage(img, x - 32 + this.ox, y + this.oy);
        if (left || right) this.walls.push({ x, y, i, j, z: t.z, img });
        if ((t.kind === 'grass' || t.kind === 'moss' || t.kind === 'ash') && seed % 3 === 1) {
          c.fillStyle = map.era === 'e600' ? '#11343528' : '#2f195014';
          c.beginPath();
          c.ellipse(x + this.ox, y + 16 + this.oy, 17 + seed, 7, 0, 0, Math.PI * 2);
          c.fill();
        }
        if (t.kind === 'canopy') this.lit.push({ x, y: y + 16, color: '#d8ff6b' });
        if (t.kind === 'starbark') this.lit.push({ x, y: y + 16, color: '#6fe9ff' });
        // Skip ripples on water hidden behind taller ground nearer the camera.
        const hidden = [1, 2, 3, 4, 5].some((k) => (height(i + k, j + k) - t.z) * TILE_Z > k * 32 - 20);
        if (t.kind === 'water' && !hidden) this.water.push({ x, y: y + 16 });
      }
  }
}
export function column(
  kind: TileKind,
  side: SideKind,
  era: EraId,
  seed: number,
  left: number,
  right: number,
  a = 0,
  b = 0,
) {
  const p = new Paint(64, 32 + Math.max(left, right), 0, 0);
  const wild = era === 'e600',
    night = era === 'e2300',
    rnd = random(87391 + seed * 2911);
  const c =
    (night && kind === 'marble'
      ? steel
      : wild && (kind === 'grass' || kind === 'flowers' || kind === 'tallgrass')
        ? forest
        : colors[kind]) ?? lawn;
  const grass = ['grass', 'moss', 'flowers', 'tallgrass', 'canopy'].includes(kind),
    roof = kind.startsWith('roof') || kind === 'thatch';
  const wall = sides[side] ?? stone,
    house = side === 'timber' || side === 'brick';
  for (let x = 0; x < 64; x++) {
    const l = x < 32,
      u = l ? x : 63 - x,
      y = 16 + (u >> 1),
      h = l ? left : right;
    const rag = grass ? rnd(5) : 0;
    for (let z = 0; z < h; z++) {
      let col = wall[l ? 2 : 1];
      const k = (u + (Math.floor(z / 9) % 2) * 8) % 16;
      if (side === 'bark' || side === 'earth' || side === 'cliff') {
        const n = (u + Math.floor(z / 18) * 5) % 11;
        col = wall[n === 0 || z > h - 3 ? 0 : n < 4 && l ? 3 : n > 8 ? 1 : l ? 2 : 1];
        if ((z + rnd(3)) % 19 < 2) col = wall[1];
      } else if (k === 0 || z % 9 === 0) col = wall[l ? 1 : 0];
      else if (z % 9 === 1) col = wall[l ? 3 : 2];
      if (house && h > 21) {
        if (side === 'timber') col = wall[l ? 3 : 2];
        if (u < 3 || u > 29 || z < 8 || z > h - 6 || z === 11 || z === h - 12) col = wood[u === 1 || z === 4 ? 2 : 0];
        const door = h >= 65 && seed % 4 === 1 && l,
          dx = Math.abs(u - 16),
          dy = h - z;
        if (h >= 58 && dx <= 9 && dy <= (door ? 37 : 39) - Math.floor((dx * dx) / 15) && dy > (door ? 0 : 14)) {
          col = wood[0];
          if (dx < 7 && dy <= (door ? 34 : 36) - Math.floor((dx * dx) / 15) && dy > (door ? 0 : 17))
            col = door ? wood[u % 4 === 1 ? 1 : 2] : dx === 0 || dy === 26 ? wood[1] : dy > 27 ? G : gold[3];
          if (door && u === 12 && dy === 14) col = G;
        }
      }
      if (house && z > 9 && h > 47 && z < h - 12 && (u < 4 || u > 28 || z === 13))
        col = wood[u === 2 || z === 13 ? 2 : 0];
      if (house && h > 58 && h - z === 13 && u > 4 && u < 27 && !(seed % 4 === 1 && l)) col = wood[0];
      if (house && h > 58 && h - z === 12 && u > 4 && u < 27 && !(seed % 4 === 1 && l)) col = wood[2];
      if (z < 3) col = wall[0];
      if (roof && z < 5) col = c[z === 0 ? 3 : z === 1 ? 2 : 0];
      if (grass && z <= rag + 2) col = c[z < rag ? 2 : z === rag ? 1 : 0];
      if (!house && z > 46 && rnd(110) < z - 46) col = wall[0];
      if (z > 70 && z % 26 > rnd(12) + 9) col = wall[0];
      if (z > 95) col = ink[z > 110 ? 0 : 1];
      p.dot(x, y + z, col);
    }
  }
  // Subtile coordinates give continuous mortar joints across the diamonds.
  for (let y = 0; y < 32; y++) {
    const half = 2 * Math.min(y + 1, 32 - y);
    for (let x = 32 - half; x < 32 + half; x++) {
      const u = Math.floor((x - 32) * 0.5 + y + 0.75),
        v = Math.floor((31 - x) * 0.5 + y + 0.75);
      let col = c[2];
      if (grass || kind === 'ash' || kind === 'path' || kind === 'sand') {
        const island = (x - 15 - seed * 3) ** 2 + 4 * (y - 10 - (seed % 8)) ** 2;
        col =
          c[
            island < (kind === 'path' ? 32 : 75) + rnd(kind === 'path' ? 75 : 185) && kind !== 'ash' && seed % 3 !== 2
              ? 3
              : 2
          ];
        if (rnd(41) === 0) col = c[3];
      } else if (kind === 'water') {
        col = c[2];
        const dx = x - 20 - ((seed * 17) % 22),
          dy = y - 10 - seed;
        if (seed % 3 && (dx * dx) / 9 + 9 * dy * dy < 12 + seed * 2) col = c[1];
        if (dy === 0 && Math.abs(dx) < 4 + seed / 2) col = c[3];
      } else {
        const board = kind === 'plank' || kind === 'starbark',
          paved = kind === 'cobble';
        const row = board ? 8 : roof ? 8 : paved ? 8 : 16,
          len = board ? 32 : roof ? 8 : paved ? 16 : 32;
        const m = (u + Math.floor(v / row) * (len / 2)) % len,
          n = v % row;
        const idx = (seed + Math.floor((u + Math.floor(v / row) * (len / 2)) / len) * 3 + Math.floor(v / row) * 5) % 7;
        col = c[idx === 0 ? 3 : 2];
        if (paved && idx === 1 && n > 3 && m > 4 && m < 11 && rnd(7) === 0) col = c[3];
        if (m === 0 || n === 0) col = c[1];
        else if (n === 1 || (m === 1 && !board)) col = c[3];
        if ((board || kind === 'thatch') && rnd(11) === 0) col = c[3];
        if (roof) {
          if (n === 7) col = c[4];
          if (m === 0 || n === 0) col = c[0];
        }
        if (paved && m === 2 && n === 2) col = c[4];
        if (paved && (m === 1 || m === len - 1) && (n === 1 || n === row - 1)) col = c[1];
        if ((kind === 'glass' || kind === 'crystal') && (x + y) % 31 < 2) col = c[3];
      }
      if ((u < a * 4 + 1 && a > 0) || (v < b * 4 + 1 && b > 0)) col = c[(u < 2 && a) || (v < 2 && b) ? 0 : 1];
      if (((left && v === 31) || (right && u === 31)) && !roof) col = c[4];
      p.dot(x, y, col);
    }
  }
  const point = () => {
    const i = rnd(26),
      j = rnd(26);
    return [32 + i - j, 3 + ((i + j) >> 1)] as const;
  };
  if (grass)
    for (let j = 0; j < (kind === 'tallgrass' ? 45 : kind === 'flowers' ? 23 : 8); j++) {
      const [x, y] = point(),
        h = kind === 'tallgrass' ? 6 : 2;
      p.line(x - 1, y, x + 3, y, c[1]);
      p.line(x, y, x - 1, y - h, c[3]);
      p.line(x + 1, y, x + 3, y - h - 1, c[4]);
      if (kind === 'flowers' || (seed === 2 && j < 3)) {
        p.rect(x, y - 3, 3, 2, [red[3], G, plum[3]][j % 3]!);
        p.dot(x + 1, y - 4, W);
      }
    }
  if (['ash', 'stone', 'path', 'sand', 'plank', 'cobble', 'marble'].includes(kind))
    for (let j = 0; j < 6; j++) {
      const [x, y] = point();
      p.rect(x, y, rnd(3) + 1, 1, c[j % 2 ? 3 : 1]);
    }
  if (kind === 'rune' || kind === 'crystal' || kind === 'glass' || kind === 'gold') {
    const hue = kind === 'gold' ? G : ice[3];
    for (const j of [-1, 1]) {
      p.line(32, 8, 32 + j * 16, 16, hue);
      p.line(32, 24, 32 + j * 16, 16, hue);
    }
    p.star(32, 16, 3, hue);
  }
  if (kind === 'canopy' || kind === 'starbark')
    for (let j = 0; j < 4; j++) {
      const [x, y] = point();
      if (kind === 'canopy') p.rect(x, y, 3, 2, j % 2 ? G : W);
      else p.star(x, y, 2, ice[3]);
    }
  if (kind === 'metal')
    for (const x of [8, 55]) {
      p.rect(x, 15, 3, 2, steel[0]);
      p.dot(x, 15, steel[4]);
    }
  return p.bake(0);
}
