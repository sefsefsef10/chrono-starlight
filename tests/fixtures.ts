import { CombatSim, WorldSim } from '../src/engine';
import {
  HERO_IDS,
  type GameContent,
  type InputState,
  type MapDef,
  type BattleCommand,
  type TechId,
} from '../src/types';

export function fixture() {
  const map: MapDef = {
    zone: 'sunhearth',
    era: 'e1000',
    width: 16,
    height: 12,
    name: 'Gym',
    spawn: { x: 4.5, y: 5.5 },
    tiles: Array.from({ length: 192 }, () => ({ kind: 'grass', z: 0 })),
    entities: [],
    overrides: [],
  };
  const stats = { maxHp: 5000, maxMp: 50, atk: 40, def: 0, mag: 40, res: 0, spd: 10 };
  const techs = Object.fromEntries(
    (['single', 'bounce', 'charge', 'double', 'triple', 'single'] as const).map((timing, i) => {
      const id = ['crescentCut', 'skyBounce', 'overclockBeam', 'novaEdge', 'chronoStarfall', 'gravityClank'][i]!;
      return [
        id,
        {
          timing,
          id,
          name: id,
          heroes: i === 4 ? [...HERO_IDS] : ['vesper'],
          unlockLevel: 1,
          mpCost: 5,
          power: 1,
          stat: 'atk',
          target: 'enemy',
          element: 'none',
          area: i === 5 ? { shape: 'circle', radius: 1 } : { shape: 'single' },
          pull: i === 5 ? 5 : undefined,
        },
      ];
    }),
  );
  const heroes = Object.fromEntries(
    HERO_IDS.map((id) => [
      id,
      {
        id,
        name: id,
        base: stats,
        growth: Object.fromEntries(Object.keys(stats).map((k) => [k, 1])),
        techs: Object.keys(techs),
        startEquip: { weapon: null, armor: null, relic: null },
      },
    ]),
  );
  const content = {
    heroes,
    techs,
    maps: {
      sunhearth: {
        e1000: map,
        e600: { ...structuredClone(map), era: 'e600' },
        e2300: { ...structuredClone(map), era: 'e2300' },
      },
    },
    eras: { e1000: { element: 'solar' }, e600: { element: 'verdant' }, e2300: { element: 'astral' } },
    start: { zone: 'sunhearth', era: 'e1000', ...map.spawn, items: {}, gold: 10, flags: [] },
    items: {},
    quests: [],
    shops: {},
    dialogues: {},
    endings: [],
    foes: {
      cogling: {
        id: 'cogling',
        name: 'Dummy',
        level: 1,
        stats,
        weak: [],
        resist: [],
        xp: 30,
        gold: 10,
        drops: [],
        skills: [
          {
            id: 'test',
            name: 'jab',
            beats: [800],
            area: { shape: 'single' },
            stat: 'atk',
            power: 1,
            element: 'none',
            target: 'hero',
            weight: 1,
          },
        ],
      },
    },
    encounters: {
      spar: { id: 'spar', boss: false, canFlee: true, foes: [{ foe: 'cogling', dx: 1, dy: -1 }], onWin: [] },
    },
  } as unknown as GameContent;
  return { map, content };
}
export const idle: InputState = { dx: 0, dy: 0, jumpPressed: false, interactPressed: false };
export const right = { ...idle, dx: 1, dy: 1 };
export const jump = { ...right, jumpPressed: true };
export function combat(edit?: (s: ReturnType<WorldSim['encounterSetup']>, content: GameContent) => void) {
  const { content } = fixture(),
    setup = new WorldSim(content).encounterSetup('spar');
  for (const h of setup.heroes) h.perks = [{ type: 'startAtb', value: 100 }];
  edit?.(setup, content);
  const sim = new CombatSim(content, setup);
  sim.update(420);
  return sim;
}
export const attack: BattleCommand = { type: 'attack', targetUid: 'foe0' };
export const tech = (techId: TechId): BattleCommand => ({ type: 'tech', techId, targetUid: 'foe0' });
export function until(b: CombatSim, predicate: () => boolean) {
  for (let i = 0; i < 3000; i++) {
    if (predicate()) return;
    b.update(5);
  }
  throw Error('Phase timeout ' + JSON.stringify(b.state.action));
}
