import type {
  Condition, DialogueRef, EntityDef, EraId, ExitEntity, MapDef, NpcSpriteId, PropEntity, PropId,
  SideKind, TileDef, TileKind, ZoneId,
} from '../../types';
import { encounters } from '../encounters';

/** Collision footprints in tiles. Props not listed are floor dressing you can walk over. */
const FOOTPRINT: Partial<Record<PropId, number>> = {
  windmill: 0.6, wreckedWindmill: 0.55, clocktower: 0.58, hut: 0.7, scarecrow: 0.25, saveBench: 0.4, lampPost: 0.16,
  well: 0.42, stall: 0.45, barrel: 0.28, crate: 0.3, fence: 0.3, signpost: 0.16, holoSign: 0.16, haystack: 0.4,
  banner: 0.14, campfire: 0.28, totem: 0.28, treeOak: 0.32, treePine: 0.28, treeGlow: 0.32, deadTree: 0.26,
  rock: 0.32, giantMushroom: 0.28, canopyTrunk: 0.36, starbarkTrunk: 0.36, log: 0.34, timeWell: 0.38,
  relicShrine: 0.4, pillar: 0.3, brokenPillar: 0.3, statue: 0.32, crystal: 0.3, crystalConduit: 0.28,
  conduitRelay: 0.28, antenna: 0.22, orrery: 0.45, giantPendulum: 0.3,
};

export const at = (x: number, y: number) => ({ x: x + 0.5, y: y + 0.5 });
export const yes = (...all: string[]): Condition => ({ all });
export const no = (...none: string[]): Condition => ({ none });
export const ref = (dialogueId: string, when?: Condition): DialogueRef => ({ dialogueId, when });
export const single = (id: string) => [ref(id)];
export const eras = (build: (era: EraId) => MapDef) =>
  ({ e600: build('e600'), e1000: build('e1000'), e2300: build('e2300') });

// All design coordinates are tile indices. Only entities and travel targets use tile centres.
export function district(zone: ZoneId, era: EraId, name: string, ground: TileKind, side: SideKind, sx: number, sy: number) {
  const width = 32, height = 32;
  const tiles = Array.from({ length: width * height }, (_, i): TileDef => {
    const x = i % width, y = Math.floor(i / width);
    return x === 0 || y === 0 || x === 31 || y === 31
      ? { kind: 'void', z: -2, solid: true } : { kind: ground, z: 0, side };
  });
  const entities: EntityDef[] = [];
  const map: MapDef = { zone, era, name, width, height, tiles, entities, overrides: [], spawn: at(sx, sy) };
  function rect(x: number, y: number, w: number, h: number, kind: TileKind, z?: number, face?: SideKind) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      const tile = tiles[j * width + i]!;
      tile.kind = kind;
      if (z !== undefined) tile.z = z;
      if (face) tile.side = face;
    }
  }
  function prop(id: string, prop: PropId, x: number, y: number, options: Partial<Pick<PropEntity,
    'radius' | 'dialogue' | 'verb' | 'active' | 'when'>> = {}) {
    entities.push({ type: 'prop', id, prop, ...at(x, y), radius: FOOTPRINT[prop], ...options });
  }
  function cluster(kind: PropId, ...coords: [number, number][]) {
    for (const [x, y] of coords) prop(kind + '-' + x + '-' + y, kind, x, y);
  }
  function npc(sprite: NpcSpriteId, name: string, x: number, y: number, dialogue: DialogueRef[]) {
    entities.push({ type: 'npc', id: sprite, sprite, name, ...at(x, y), dialogue, facing: 's' });
  }
  function chest(id: string, x: number, y: number, itemId: string, hidden = false, when?: Condition) {
    entities.push({ type: 'chest', id, ...at(x, y), itemId, hidden, when });
  }
  function spring(x: number, y: number, when?: Condition) {
    entities.push({ type: 'spring', when, id: 'spring-' + x + '-' + y, ...at(x, y) });
  }
  function exit(zone: ZoneId, label: string, x: number, y: number, tx: number, ty: number,
    options: Partial<Pick<ExitEntity, 'requires' | 'blockedDialogue' | 'when'>> = {}) {
    entities.push({ type: 'exit', id: 'to-' + zone, label, ...at(x, y), radius: 1,
      to: { zone, era, ...at(tx, ty) }, ...options });
  }
  function patrol(encounterId: string, x: number, y: number, when?: Condition) {
    entities.push({ type: 'foe', id: 'patrol-' + x + '-' + y, ...at(x, y), encounterId, when,
      foe: encounters[encounterId]!.foes[0]!.foe, speed: 1.05, aggroRange: 2.7,
      patrol: [at(x - 1, y), at(x, y - 1), at(x + 1, y), at(x, y + 1)] });
  }
  function boss(id: 'cinderhorn' | 'aethelgard' | 'kronovore', x: number, y: number, dialogue: DialogueRef[], all?: string[]) {
    entities.push({ type: 'foe', id, ...at(x, y), encounterId: id, foe: id, dialogue, aggroRange: 0,
      when: { all, none: [id + 'Defeated'] } });
  }
  function bench(x: number, y: number) {
    prop('bench', 'saveBench', x, y, { verb: 'Rest', dialogue: single('bench') });
  }
  return { map, rect, prop, cluster, npc, chest, spring, exit, patrol, boss, bench };
}
