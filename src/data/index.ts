import type { GameContent } from '../types';
import { heroes } from './heroes';
import { techs } from './techs';
import { items } from './items';
import { foes } from './foes';
import { encounters } from './encounters';
import { dialogues } from './dialogues';
import { sunhearth } from './maps/sunhearth';
import { terraceMaps } from './maps/terrace';
import { spireMaps } from './maps/spire';
import { shops } from './shops';
import { quests } from './quests';
import { endings } from './endings';

export const CONTENT: GameContent = {
  eras: {
    e600: { id: 'e600', year: '600 AD', name: 'Verdant Dawn', element: 'verdant', blurb: 'Verdant +30%. Recover 6% HP each turn.' },
    e1000: { id: 'e1000', year: '1000 AD', name: 'Golden Dawn', element: 'solar', blurb: 'Solar +30%. ATB fills 25% faster.' },
    e2300: { id: 'e2300', year: '2300 AD', name: 'Starlit Dawn', element: 'astral', blurb: 'Astral +30%. Half MP costs and +15% magic.' },
  },
  heroes, techs, items, foes, encounters, dialogues, shops, quests, endings,
  maps: { sunhearth, terrace: terraceMaps, spire: spireMaps },
  start: { zone: 'sunhearth', era: 'e1000', ...sunhearth.e1000.spawn, gold: 85,
    items: { potion: 5, ether: 3, revive: 2, astrolabe: 1 }, flags: [], introDialogue: 'intro' },
  bossRush: {
    encounterIds: ['cinderhorn', 'aethelgard', 'kronovore'], level: 10,
    items: { potion: 6, ether: 7, tonic: 6, revive: 5, bomb: 3 },
    equip: {
      vesper: { weapon: 'meridian', armor: 'bellMetal', relic: 'knuckle' },
      pip: { weapon: 'flywheel', armor: 'bellMetal', relic: 'firstLight' },
      lyra: { weapon: 'redshift', armor: 'hush', relic: 'lastLeaf' },
    },
  },
};
