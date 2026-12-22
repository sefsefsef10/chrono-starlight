import type { GameContent, HeroId, Stats } from '../types';
import { techs } from './techs';

export function stats(maxHp: number, maxMp: number, atk: number, def: number, mag: number, res: number, spd: number): Stats {
  return { maxHp, maxMp, atk, def, mag, res, spd };
}

const repertoire = (hero: HeroId) => Object.values(techs).filter(t => t.heroes.includes(hero)).map(t => t.id);

export const heroes: GameContent['heroes'] = {
  vesper: {
    id: 'vesper', name: 'Vesper', title: 'Clock-warden',
    bio: 'Late to every bell since the age of six. Once spent a whole alarm getting a bat out of the clapper.',
    base: stats(85, 18, 14, 9, 9, 8, 15), growth: stats(14, 3, 3, 2, 2, 2, 1),
    startEquip: { weapon: 'dawnblade', armor: 'coat', relic: null }, techs: repertoire('vesper'),
  },
  pip: {
    id: 'pip', name: 'Pip', title: 'Self-appointed foreman',
    bio: 'Brass from a kettle. Key from a diary. Has all the confidence of a machine built without an off switch.',
    base: stats(96, 20, 12, 12, 12, 7, 11), growth: stats(17, 4, 3, 3, 2, 1, 1),
    startEquip: { weapon: 'wrench', armor: 'plate', relic: null }, techs: repertoire('pip'),
  },
  lyra: {
    id: 'lyra', name: 'Lyra', title: 'Star-harpist',
    bio: 'Learned the word sunrise from a seed packet. Has a song ready for it, just in case.',
    base: stats(70, 28, 9, 6, 16, 12, 13), growth: stats(12, 5, 2, 1, 4, 3, 1),
    startEquip: { weapon: 'harp', armor: 'robe', relic: null }, techs: repertoire('lyra'),
  },
};
