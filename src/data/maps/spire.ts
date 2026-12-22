import type { EraId, MapDef } from '../../types';
import { district, eras, no, ref, single, yes } from './builder';

function spire(era: EraId) {
  const old = era === 'e600', ice = era === 'e2300';
  const stone = old ? 'moss' : ice ? 'metal' : 'stone';
  const trim = old ? 'rune' : ice ? 'glass' : 'gold';
  const { map, prop, rect, cluster, bench, chest, exit, patrol, boss, spring } = district('spire', era,
    old ? 'Astral Spire • The Falls of Names' : ice ? 'Astral Spire • The Hour Between' : 'Astral Spire • Solar Engine',
    stone, ice ? 'metal' : 'marble', 15, 28);
  rect(1, 1, 30, 12, 'marble', 1);
  rect(1, 13, 30, 1, stone, 0.5);
  rect(14, 2, 3, 29, trim);
  rect(4, 23, 24, 2, trim);
  rect(5, 15, 22, 2, trim);
  rect(16, 6, 13, 2, trim);
  rect(19, 3, 9, 8, stone);
  rect(21, 5, 5, 4, trim);
  rect(22, 6, 3, 2, 'marble');

  // The two side aisles are always open. Power replaces the full gap under the relay.
  rect(11, 17, 10, 5, 'void', -3);
  if (ice) {
    prop('chronoBarrier', 'chronoBarrier', 15, 22, { when: no('windmillFixed'), dialogue: single('barrier') });
    const causeway: MapDef['overrides'][number] = { when: yes('windmillFixed'), tiles: [] };
    for (let x = 14; x <= 16; x++) for (let y = 17; y <= 21; y++)
      causeway.tiles.push({ x, y, tile: { kind: 'glass', z: 0, side: 'crystal' } });
    map.overrides.push(causeway);
    for (const x of [13, 17]) for (const y of [14, 16, 22, 26])
      prop('conduit-' + x + '-' + y, 'crystalConduit', x, y, { active: yes('windmillFixed') });
    prop('relay', 'conduitRelay', 18, 24, { active: yes('windmillFixed'),
      dialogue: [ref('power', yes('windmillFixed')), ref('barrier')] });
  } else {
    cluster(old ? 'totem' : 'pillar', [13, 16], [17, 16], [13, 22], [17, 22]);
    prop('orrery', 'orrery', 15, 22, { dialogue: single(old ? 'orbits' : 'engine') });
  }

  // Water curtain hides the first landing. The runes are walk-through markers.
  rect(1, 1, 14, 13, old ? 'water' : 'void', -3);
  rect(1, 1, 10, 10, old ? 'rune' : 'marble', 4, 'cliff');
  rect(3, 3, 6, 6, stone);
  if (old) {
    prop('falls', 'runeWaterfall', 15, 8, { dialogue: single('falls') });
    for (const [i, x] of [14, 12, 10].entries()) {
      rect(x, 7, 1, 2, 'rune', 2 + i, 'cliff');
      prop('rune' + (i + 1), 'runeStone', x, 7, { dialogue: single('rune' + (i + 1)) });
    }
    boss('aethelgard', 5, 5, single('aethelgard'));
    cluster('treeGlow', [1, 1], [3, 1], [8, 1]);
  } else {
    // A broken aqueduct in later years. Leave no isolated landing on a shift.
    rect(1, 1, 10, 10, 'void', -3);
    prop('brokenFalls', ice ? 'holoSign' : 'statue', 15, 8, { dialogue: single('pastFalls') });
  }
  prop('pendulum', 'giantPendulum', 22, 1, { dialogue: single('weight') });
  if (ice) {
    prop('orrery', 'orrery', 17, 3, { dialogue: single('orbits') });
    boss('kronovore', 23, 7, [ref('kronovore', yes('windmillFixed')), ref('shield')]);
  } else {
    prop('dial', old ? 'statue' : 'orrery', 23, 7, { dialogue: single('later') });
    chest('sanctum', 26, 4, old ? 'flywheel' : 'meridian', true);
  }
  rect(1, 27, 4, 4, trim, 3);
  spring(5, 28);
  chest('balcony', 2, 29, old ? 'hush' : ice ? 'firstLight' : 'bellMetal', true);
  rect(28, 26, 3, 5, trim, 2);
  rect(27, 27, 1, 2, stone, 1);
  chest('loggia', 29, 28, 'tonic');
  bench(18, 11);
  prop('inscription', ice ? 'holoSign' : 'signpost', 13, 27, { dialogue: single('directions'), verb: 'Read' });
  exit('terrace', 'Sunseed Terrace', 15, 30, 15, 4);
  cluster(old ? 'treeGlow' : ice ? 'crystal' : 'pillar', [16, 1], [19, 2], [26, 1], [29, 3], [29, 10], [2, 15], [1, 22], [29, 20], [9, 29], [22, 29]);
  cluster(old ? 'rock' : 'brokenPillar', [18, 4], [29, 12], [2, 19], [3, 26], [10, 21], [21, 18], [30, 21], [26, 30]);
  cluster(old ? 'bush' : ice ? 'crystal' : 'banner', [16, 10], [9, 15], [21, 14], [10, 25], [20, 26], [12, 29], [18, 29]);
  patrol(old ? 'garden' : ice ? 'tide' : 'scrap', 7, 24);
  patrol(old ? 'topiary' : ice ? 'river' : 'watch', 24, 24);
  patrol(old ? 'topiary' : ice ? 'bells' : 'sentry', 6, 18);
  patrol(old ? 'sentry' : ice ? 'eclipse' : 'bells', 25, 18);
  return map;
}
export const spireMaps = eras(spire);
