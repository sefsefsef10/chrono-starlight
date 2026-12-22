import {
  HERO_IDS,
  MAX_LEVEL,
  SAVE_KEY,
  SETTINGS_KEY,
  SAVE_VERSION,
  type GameContent,
  type GameState,
  type HeroProgress,
  type Settings,
  type StorageLike,
  type Stats,
  type StatKey,
} from '../types';
import { clamp, Floor, matches, resolveMap, tile } from './navigation';

export const DEFAULT_SETTINGS: Settings = {
  atbMode: 'wait',
  relaxedTiming: false,
  musicVolume: 0.6,
  sfxVolume: 0.8,
  muted: false,
  touchPad: 'auto',
};
export function stats(content: GameContent, h: HeroProgress) {
  const def = content.heroes[h.id],
    out: Stats = { ...def.base };
  for (const k of Object.keys(out) as StatKey[]) {
    out[k] += def.growth[k] * (h.level - 1);
    for (const id of Object.values(h.equip)) if (id) out[k] += content.items[id]?.equip?.stats[k] ?? 0;
    out[k] = Math.max(0, Math.round(out[k]));
  }
  return out;
}
export function createNewGame(c: GameContent): GameState {
  const { zone, era, x, y, gold, flags, items } = c.start;
  const heroes = {} as GameState['heroes'];
  for (const id of HERO_IDS) {
    const h = (heroes[id] = { id, xp: 0, level: 1, hp: 0, mp: 0, equip: { ...c.heroes[id].startEquip } });
    const s = stats(c, h);
    h.hp = s.maxHp;
    h.mp = s.maxMp;
  }
  return {
    version: SAVE_VERSION,
    zone,
    era,
    pos: { x, y, z: tile(c.maps[zone][era], x, y)?.z ?? 0 },
    facing: 's',
    heroes,
    gold,
    items: { ...items },
    flags: Object.fromEntries(flags.map((f) => [f, true])),
    opened: {},
    defeated: {},
    bestiary: {},
    bench: { zone, era, x, y },
    playMs: 0,
    steps: 0,
    rngSeed: 0xda7a2026,
  };
}
function read(storage: StorageLike, key: string) {
  try {
    return JSON.parse(storage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}
function write(storage: StorageLike, key: string, value: unknown) {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    /* Storage can be disabled. */
  }
}
export function saveGame(storage: StorageLike, state: GameState) {
  write(storage, SAVE_KEY, state);
}
export function clearSave(storage: StorageLike) {
  try {
    storage.removeItem(SAVE_KEY);
  } catch {
    /* private browsing */
  }
}
export function hasSave(storage: StorageLike) {
  const s = read(storage, SAVE_KEY);
  return s?.version === SAVE_VERSION && !!s.heroes?.vesper && !!s.pos && !!s.bench;
}
export function saveSettings(storage: StorageLike, s: Settings) {
  write(storage, SETTINGS_KEY, s);
}
export function loadSettings(storage: StorageLike): Settings {
  const raw = read(storage, SETTINGS_KEY),
    s = { ...DEFAULT_SETTINGS };
  if (!raw) return s;
  for (const k of ['musicVolume', 'sfxVolume'] as const) if (Number.isFinite(raw[k])) s[k] = clamp(raw[k], 0, 1);
  for (const k of ['muted', 'relaxedTiming'] as const) if (typeof raw[k] === 'boolean') s[k] = raw[k];
  if (raw.atbMode === 'active') s.atbMode = 'active';
  if (['on', 'off'].includes(raw.touchPad)) s.touchPad = raw.touchPad;
  return s;
}
const record = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v);
function count(n: number, max = 99999999) {
  if (!Number.isFinite(n)) throw Error('Invalid number');
  return clamp(Math.floor(n), 0, max);
}
export function loadGame(storage: StorageLike, c: GameContent): GameState | null {
  try {
    const s: GameState = read(storage, SAVE_KEY);
    if (s.version !== SAVE_VERSION || !['s', 'sw', 'w', 'nw', 'n', 'ne', 'e', 'se'].includes(s.facing))
      return null;
    for (const obj of [s.flags, s.opened, s.defeated]) {
      if (!record(obj) || Object.entries(obj).some(([k, v]) => k in Object.prototype || typeof v !== 'boolean'))
        return null;
    }
    if (
      !record(s.items) ||
      !record(s.bestiary) ||
      !record(s.heroes) ||
      Object.keys(s.heroes).length !== HERO_IDS.length
    )
      return null;
    for (const [id, n] of Object.entries(s.items)) {
      if (!Object.hasOwn(c.items, id)) return null;
      s.items[id] = count(n);
    }
    for (const [id, v] of Object.entries(s.bestiary)) {
      if (!Object.hasOwn(c.foes, id)) return null;
      v.seen = count(v.seen);
      v.beaten = count(v.beaten);
    }
    for (const id of HERO_IDS) {
      const h = s.heroes[id];
      if (h.id !== id || !record(h.equip) || Object.keys(h.equip).length !== 3) return null;
      for (const slot of ['weapon', 'armor', 'relic'] as const) {
        const item = h.equip[slot],
          e = item && c.items[item]?.equip;
        if (item !== null && (!e || e.slot !== slot || !e.heroes.includes(id))) return null;
      }
      h.level = Math.max(1, count(h.level, MAX_LEVEL));
      h.xp = count(h.xp);
      const st = stats(c, h);
      h.hp = count(h.hp, st.maxHp);
      h.mp = count(h.mp, st.maxMp);
    }
    s.gold = count(s.gold);
    if (!Number.isFinite(s.playMs)) return null;
    s.playMs = clamp(s.playMs, 0, Number.MAX_SAFE_INTEGER);
    s.steps = count(s.steps);
    s.rngSeed = count(s.rngSeed, 0xffffffff);
    for (const [loc, p] of [
      [s, s.pos],
      [s.bench, s.bench],
    ] as const) {
      const m = c.maps[loc.zone]?.[loc.era];
      if (!m || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
      const floor = new Floor(resolveMap(m, (cond) => matches(cond, s.flags, s.items, s.heroes.vesper.level)));
      const q = floor.nearest({ x: clamp(p.x, 0.5, m.width - 0.5), y: clamp(p.y, 0.5, m.height - 0.5) });
      if (!q) return null;
      p.x = q.x;
      p.y = q.y;
      if (p === s.pos) {
        if (!Number.isFinite(s.pos.z)) return null;
        s.pos.z = q.z;
      }
    }
    return s;
  } catch {
    return null;
  }
}
