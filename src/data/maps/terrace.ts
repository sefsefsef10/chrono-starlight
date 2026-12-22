import type { EraId, MapDef } from '../../types';
import { district, eras, no, ref, single, yes } from './builder';

function terrace(era: EraId) {
  const old = era === 'e600', ice = era === 'e2300';
  const turf = old ? 'moss' : ice ? 'ash' : 'grass';
  const trail = old ? 'path' : ice ? 'glass' : 'cobble';
  const { map, rect, cluster, prop, chest, spring, patrol, boss, bench, exit } = district('terrace', era,
    old ? 'Terrace • The Seedbed' : ice ? 'Terrace • Fossil Orchard' : 'Terrace • Rust Gate',
    turf, ice ? 'crystal' : 'cliff', 15, 28);
  const planted = yes('sunSeedPlanted');
  rect(1, 1, 30, 13, turf, 1);
  rect(1, 14, 30, 5, ice ? 'void' : 'water', -3);
  rect(14, 1, 3, 13, trail);
  rect(14, 19, 3, 12, trail);
  rect(2, 24, 27, 2, trail);
  rect(3, 7, 26, 2, trail);
  rect(12, 5, 7, 6, ice ? 'metal' : old ? 'rune' : 'stone');
  rect(14, 6, 3, 4, ice ? 'rune' : old ? 'flowers' : 'ash');
  rect(11, 19, 3, 3, ice ? 'crystal' : 'flowers');
  rect(17, 20, 3, 2, ice ? 'crystal' : 'tallgrass');
  // Five tiles of uninterrupted water or sky, even at the rims. After planting,
  // young roots require hops. Mature branches form a continuous stair.
  const bridge: MapDef['overrides'][number] = { when: planted, tiles: [] };
  for (let y = 14; y <= 18; y++) {
    if (old && (y === 15 || y === 17)) continue;
    for (let x = 14; x <= 16; x++) bridge.tiles.push({ x, y, tile: {
      kind: ice ? 'starbark' : old ? 'moss' : 'canopy', z: y < 16 ? 1 : y === 16 ? 0.5 : 0, side: 'bark',
    } });
  }
  map.overrides.push(bridge);
  if (old) {
    prop('seedPlot', 'seedPlot', 13, 20, { when: no('sunSeedPlanted'), verb: 'Plant',
      dialogue: [ref('plant', { hasItem: 'sunSeed', none: ['sunSeedPlanted'] }), ref('bare')] });
    prop('seedSprout', 'seedSprout', 13, 19, { when: planted, dialogue: single('sprout') });
  } else {
    prop('bridgeTree', ice ? 'starbarkTrunk' : 'canopyTrunk', 13, 19, { when: planted, dialogue: single(ice ? 'bark' : 'tree') });
  }
  prop('gorgeSign', ice ? 'holoSign' : 'signpost', 17, 22, { verb: 'Read',
    dialogue: [ref('passed', yes('cinderhornDefeated')), ref('cross', planted), ref('plantHint')] });
  prop('spireGate', 'astralGate', 17, 2, { active: yes('cinderhornDefeated') });
  exit('sunhearth', 'Sunhearth', 15, 30, 15, 4);
  exit('spire', 'Astral Spire', 15, 2, 15, 28, { requires: yes('cinderhornDefeated'), blockedDialogue: 'rustLock', when: planted });
  // Mushroom launch shelves on both banks. Neither can launch across the gorge.
  rect(1, 20, 3, 4, ice ? 'crystal' : 'tallgrass', 3);
  rect(1, 24, 2, 2, trail, 2);
  spring(4, 22);
  chest('highNest', 2, 21, ice ? 'tuningFork' : old ? 'grasshopper' : 'ratchet', true);
  rect(27, 2, 4, 4, ice ? 'marble' : 'rune', 4);
  spring(26, 4, planted);
  if (ice) {
    prop('relicShrine', 'relicShrine', 29, 3, { when: { all: ['sunSeedPlanted'], none: ['shrineClaimed'] },
      dialogue: single('shrine'), verb: 'Offer a minute' });
  } else chest('stoneNest', 29, 3, old ? 'lastLeaf' : 'bellMetal', true, planted);
  rect(26, 28, 5, 3, trail, 1.5);
  for (let i = 0; i < 2; i++) rect(26, 26 + i, 2, 1, trail, (i + 1) / 2);
  chest('lookout', 28, 29, 'revive');
  bench(18, 26);
  cluster(ice ? 'deadTree' : old ? 'treeGlow' : 'treeOak', [1, 2], [3, 3], [9, 2], [21, 2], [23, 3], [2, 12], [29, 11],
    [1, 19], [9, 19], [24, 19], [29, 21], [2, 29], [10, 30]);
  cluster(ice ? 'crystal' : 'giantMushroom', [3, 20], [5, 20], [28, 5], [26, 2], [7, 29]);
  cluster(ice ? 'brokenPillar' : 'log', [6, 2], [21, 12], [28, 22], [4, 28]);
  cluster(ice ? 'crystal' : 'reeds', [2, 13], [5, 13], [10, 13], [20, 13], [28, 13], [5, 19], [11, 19], [26, 19]);
  cluster(ice ? 'statue' : 'totem', [13, 3], [11, 12], [19, 12], [13, 29]);
  patrol(old ? 'spores' : ice ? 'mirror' : 'cogs', 12, 25);
  patrol(old ? 'hedge' : ice ? 'glass' : 'wick', 22, 24);
  patrol(old ? 'garden' : ice ? 'tide' : 'kennel', 6, 8, planted);
  patrol(old ? 'hill' : ice ? 'watch' : 'scrap', 23, 9, planted);
  if (!ice && !old) boss('cinderhorn', 15, 7, [
    ref('cinderhorn', { minLevel: 5 }), ref('youngHorn'),
  ], ['sunSeedPlanted']);
  return map;
}
export const terraceMaps = eras(terrace);
