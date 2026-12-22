import type { BossId, Effect, EncounterDef, FoeId } from '../types';

// Screen x follows dx - dy, so every slot gets its own column and no foe stands on another's face.
function pack(id: string, first: FoeId, second?: FoeId, third?: FoeId): EncounterDef {
  const foes = [{ foe: first, ...(second ? { dx: -0.4, dy: -0.4 } : { dx: 1.1, dy: -1.1 }) }];
  if (second) foes.push({ foe: second, dx: 2.5, dy: 0.1 });
  if (third) foes.push({ foe: third, dx: -0.4, dy: -3.2 });
  return { id, foes, boss: false, canFlee: true, onWin: [] };
}
function boss(id: BossId, winDialogue?: string, ...effects: Effect[]): EncounterDef {
  return { ...pack(id, id), boss: true, canFlee: false, winDialogue,
    onWin: [{ type: 'setFlag', flag: id + 'Defeated' }, ...effects] };
}

const groups = [
  pack('training', 'cogling'), pack('cogling', 'cogling'), pack('puffcap', 'puffcap'),
  pack('spores', 'puffcap', 'puffcap'), pack('hedge', 'thornwisp', 'puffcap'),
  pack('garden', 'mossback', 'thornwisp'), pack('hill', 'mossback', 'puffcap', 'puffcap'),
  pack('cogs', 'cogling', 'cogling'), pack('wick', 'lampmoth', 'cogling'),
  pack('kennel', 'brasshound', 'lampmoth'), pack('scrap', 'brasshound', 'cogling', 'cogling'),
  pack('mirror', 'shardling', 'cogling'), pack('glass', 'shardling', 'shardling'),
  pack('tide', 'starEel', 'shardling'), pack('watch', 'tickingKnight', 'brasshound'),
  pack('topiary', 'tickingKnight', 'mossback', 'thornwisp'), pack('sentry', 'tickingKnight', 'tickingKnight'),
  pack('bells', 'hourWraith', 'tickingKnight'), pack('river', 'starEel', 'starEel'),
  pack('eclipse', 'hourWraith', 'shardling', 'shardling'),
  boss('cinderhorn', 'hornDown', { type: 'giveItem', itemId: 'windmillGear' }, { type: 'setFlag', flag: 'windmillGearObtained' }),
  boss('aethelgard', 'riverDown'),
  boss('kronovore', undefined, { type: 'ending' }),
];
export const encounters: Record<string, EncounterDef> = Object.fromEntries(groups.map(g => [g.id, g]));
