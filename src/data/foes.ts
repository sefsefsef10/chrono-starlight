import type { Element, EnemySkill, FoeDef, FoeId, GameContent, Stats, StatusId } from '../types';
import { stats } from './heroes';

function strike(id: string, name: string, element: Element, power: number, telegraph: string,
  beats: number[], all = false, status?: StatusId, weight = 3): EnemySkill {
  return {
    id, name, element, power, telegraph, beats, weight,
    stat: element === 'gear' || element === 'none' ? 'atk' : 'mag',
    area: all ? { shape: 'all' } : { shape: 'single' }, target: all ? 'allHeroes' : 'hero',
    status: status && [{ id: status, turns: 2, chance: 0.6 }],
  };
}

function foe(id: FoeId, name: string, bio: string, level: number, scale: number, stats: Stats,
  xp: number, gold: number, loot: string, weak: Element[], resist: Element[], skills: EnemySkill[],
  phases?: FoeDef['phases']): FoeDef {
  return { id, name, bio, level, scale, stats, xp, gold, weak, resist, skills, phases, boss: !!phases,
    drops: loot ? [{ itemId: loot, chance: phases ? 1 : 0.24 }] : [] };
}

export const foes: GameContent['foes'] = {
  cogling: foe('cogling', 'Cogling', 'Thinks a full revolution will take it somewhere. Sometimes it does.', 1, 0.72,
    stats(76, 0, 12, 4, 8, 4, 10), 15, 11, 'potion', ['verdant', 'astral'], ['gear'], [
      strike('looseTooth', 'Loose Tooth', 'gear', 1, 'One tooth sticks out!', [1120]),
      strike('twoStep', 'Two-Step', 'gear', 0.78, 'Click, clack!', [900, 1460]),
    ]),
  puffcap: foe('puffcap', 'Puffcap', 'A mushroom on its first walk. Has yet to decide which foot goes first.', 1, 0.8,
    stats(69, 0, 10, 3, 12, 5, 9), 16, 10, 'potion', ['solar', 'gear'], ['verdant'], [
      strike('sneeze', 'Spore Sneeze', 'verdant', 1.05, 'Ah... ah...', [1350], false, 'slow'),
      strike('bonnet', 'Bonnet Butt', 'none', 1.2, 'Cap tips forward!', [920]),
    ]),
  thornwisp: foe('thornwisp', 'Thornwisp', 'A stray spark in a blackberry hedge. Makes an excellent jam if you can catch it.', 2, 0.8,
    stats(84, 0, 12, 5, 15, 7, 14), 20, 14, 'ether', ['astral', 'solar'], ['verdant'], [
      strike('needle', 'Needlepoint', 'verdant', 0.82, 'Two thorns uncurl!', [880, 1280]),
      strike('tangle', 'Briar Knot', 'verdant', 1.2, 'Vines underfoot!', [1200], false, 'guardDown'),
    ]),
  mossback: foe('mossback', 'Mossback', 'A boulder with places to be. The little trees on its back get terribly seasick.', 3, 1.16,
    stats(126, 0, 19, 12, 12, 6, 8), 33, 21, 'tonic', ['gear', 'solar'], ['verdant'], [
      strike('landslip', 'Landslip', 'none', 1.5, 'Rocking back...', [1450]),
      strike('rootQuake', 'Root Quake', 'verdant', 1.05, 'All roots lift!', [1110], true),
    ]),
  lampmoth: foe('lampmoth', 'Lampmoth', 'Swallowed a porch light. Now has to shake off three smaller moths every morning.', 3, 0.85,
    stats(104, 0, 13, 5, 18, 9, 16), 25, 19, 'ether', ['verdant', 'astral'], ['solar'], [
      strike('flare', 'Porch Flare', 'solar', 1.15, 'Wick catches!', [970], false, 'burn'),
      strike('flutter', 'Hot Wings', 'solar', 0.85, 'Left wing, then right!', [850, 1560]),
    ]),
  brasshound: foe('brasshound', 'Brasshound', 'Will fetch any stick, including the hands off a clock. Bad dog. Very clever dog.', 4, 1,
    stats(165, 0, 22, 9, 15, 7, 18), 35, 24, 'bomb', ['verdant', 'astral'], ['gear'], [
      strike('pounce', 'Fetch', 'gear', 1.35, 'Tail winds up!', [970]),
      strike('houndBite', 'Catch & Release', 'gear', 0.9, 'Jaws snap twice!', [1070, 1450]),
    ]),
  tickingKnight: foe('tickingKnight', 'Ticking Knight', 'Its oath expired six centuries ago. Still waits for someone to dismiss it.', 6, 1.18,
    stats(300, 0, 32, 15, 25, 10, 17), 50, 38, 'revive', ['astral', 'verdant'], ['gear', 'solar'], [
      strike('salute', 'Royal Salute', 'gear', 1.45, 'Visor down!', [1240], false, 'guardDown'),
      strike('march', 'Drill March', 'gear', 0.8, 'Quick, quick, slow!', [910, 1310, 2030]),
    ]),
  shardling: foe('shardling', 'Shardling', 'Each splinter remembers being a whole window. Every one has a different view.', 5, 0.9,
    stats(190, 0, 21, 10, 29, 14, 17), 35, 28, 'ether', ['solar', 'gear'], ['astral'], [
      strike('glint', 'Glint', 'astral', 1.3, 'A bright point forms!', [1020]),
      strike('fracture', 'Fracture', 'astral', 0.95, 'Glass rains on all!', [1390], true),
    ]),
  starEel: foe('starEel', 'Star Eel', 'Swims upstream through the Milky Way to spawn in the village well.', 7, 1.1,
    stats(265, 0, 28, 10, 34, 14, 21), 50, 41, 'tonic', ['gear', 'verdant'], ['astral'], [
      strike('sparkFin', 'Spark Fin', 'astral', 0.86, 'Two little shocks!', [840, 1190]),
      strike('undertow', 'Undertow', 'astral', 1.1, 'The tide pulls everyone!', [1420], true, 'slow', 2),
    ]),
  hourWraith: foe('hourWraith', 'Hour Wraith', 'One of the hours Kronovore spat out. Still smells faintly of supper.', 8, 1.15,
    stats(350, 0, 30, 13, 38, 17, 19), 60, 52, 'revive', ['solar', 'verdant'], ['astral'], [
      strike('borrow', 'Borrowed Breath', 'astral', 1.45, 'Hold your breath!', [1380], false, 'slow'),
      strike('supper', 'Dinner Bell', 'astral', 0.83, 'One... then two fast!', [860, 1640, 2000]),
    ]),
  cinderhorn: foe('cinderhorn', 'Cinderhorn', 'Rust-Warden of the Terrace. Guarded the mill until the wind changed and took the smell of bread away.', 5, 1.65,
    stats(1550, 0, 33, 14, 28, 11, 21), 150, 155, 'fireproof', ['verdant', 'astral'], ['solar'], [
      strike('horn', 'Furnace Horn', 'gear', 1.5, 'Horn scrapes the ground!', [1250]),
      strike('bellows', 'Bellows', 'solar', 1.1, 'Hot wind hits all!', [1500], true, 'burn', 2),
      strike('stampede', 'Stampede', 'gear', 1.06, 'Two hooves, then horn!', [880, 1320, 2050]),
      strike('slag', 'Slag Shower', 'solar', 0.91, 'Two waves of sparks!', [1100, 1690], true),
    ], [
      { atHpPct: 1, name: 'Rust-Warden', line: 'No toll. No passage.', skills: ['horn', 'bellows'] },
      { atHpPct: 0.48, name: 'Red Heat', line: 'I can still smell the bread!', skills: ['stampede', 'slag', 'horn'] },
    ]),
  aethelgard: foe('aethelgard', 'Aethelgard', 'First keeper of the falls. Each drop was a name once. The keeper still knows them all.', 10, 1.65,
    stats(4600, 0, 50, 23, 47, 22, 27), 220, 360, 'lastLeaf', ['solar', 'gear'], ['verdant'], [
      strike('dew', 'Dewpoint', 'verdant', 1.5, 'A single drop hangs!', [1480], false, 'slow'),
      strike('lilt', 'Skipping Stones', 'none', 1.08, 'Three even skips!', [900, 1380, 1860]),
      strike('deluge', 'Deluge', 'verdant', 1.08, 'Two swells hit all!', [1060, 1820], true),
      strike('cascade', 'Cascade', 'astral', 0.98, 'Four drops speed up!', [900, 1550, 2030, 2380]),
      strike('names', 'Roll Call', 'verdant', 1.45, 'Every name at once!', [1200], true, 'guardDown'),
    ], [
      { atHpPct: 1, name: 'One Drop', line: 'Tell me your name.', skills: ['dew', 'lilt'] },
      { atHpPct: 0.7, name: 'One River', line: 'Now tell me who gave it to you.', skills: ['lilt', 'deluge'] },
      { atHpPct: 0.32, name: 'One Sea', line: 'Who will say it when you are gone?', skills: ['cascade', 'names', 'deluge'] },
    ]),
  kronovore: {
    ...foe('kronovore', 'Kronovore', 'Sovereign of Stopped Time. Began with the last minute of a good day. Could never bear to let it end.', 9, 1.85,
      stats(4900, 0, 46, 19, 46, 17, 28), 640, 500, '', ['solar', 'verdant'], ['gear'], [
        strike('bite', 'Minute Hand', 'gear', 1.55, 'The hand points at you!', [1080]),
        strike('night', 'Fixed Stars', 'astral', 0.94, 'Two stars fall on all!', [1060, 1720], true),
        strike('yesterday', 'Yesterday', 'verdant', 1.02, 'Double tap, then wait!', [960, 1330, 2180], false, 'slow'),
        strike('roots', 'Buried Years', 'verdant', 1.35, 'Roots close on all!', [1310], true),
        strike('chimes', 'Last Chimes', 'solar', 0.96, 'Three tolls for all!', [1050, 1600, 2150], true),
        strike('swallow', 'Devour Dawn', 'gear', 1.13, 'Two bites. Two more!', [930, 1290, 2020, 2380]),
      ], [
        { atHpPct: 1, name: 'Endless Night', line: 'Just one more minute.', skills: ['bite', 'night'], era: 'e2300', shield: 0.46, weakenedShield: 0.22 },
        { atHpPct: 0.68, name: 'First Hunger', line: 'You grew a bridge. I ate the years it took.', skills: ['yesterday', 'roots', 'bite'], era: 'e600', shield: 0.42, weakenedShield: 0.18 },
        { atHpPct: 0.33, name: 'The Last Good Day', line: 'If it ends, where will I live?', skills: ['chimes', 'swallow', 'bite'], era: 'e1000', shield: 0.38, weakenedShield: 0.14 },
      ]),
    weakenFlag: 'windmillFixed',
  },
};
