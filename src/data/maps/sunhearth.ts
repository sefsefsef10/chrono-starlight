import type { DialogueRef, EraId, TileKind } from '../../types';
import { district, eras, no, ref, single, yes } from './builder';

function local(id: string): DialogueRef[] {
  return [
    ref(id + 'Restored', yes('villageRestored')), ref(id + 'Mill', yes('windmillFixed')),
    ref(id + 'Horn', yes('cinderhornDefeated')), ref(id + 'Tree', yes('sunSeedPlanted')), ref(id),
  ];
}

function village(era: EraId) {
  const old = era === 'e600', ice = era === 'e2300';
  const turf = ice ? 'ash' : old ? 'moss' : 'grass';
  const road = ice ? 'metal' : old ? 'path' : 'cobble';
  const { map, rect, prop, cluster, bench, chest, exit, npc, patrol } = district('sunhearth', era,
    old ? 'Sunhearth • Acorn Green' : ice ? 'Sunhearth • The Still Market' : 'Sunhearth • Bell Square',
    turf, ice ? 'metal' : 'earth', 15, 17);

  // High mill meadow and the wagon ramp down to the market cross.
  rect(1, 1, 30, 8, turf, 1);
  rect(1, 9, 30, 1, turf, 0.5);
  rect(12, 10, 7, 2, turf, 0.5);
  rect(13, 9, 5, 2, turf, 1);
  rect(14, 1, 3, 29, road);
  rect(5, 8, 10, 1, road);
  rect(8, 14, 13, 6, road);
  rect(3, 17, 24, 2, road);
  rect(12, 13, 7, 7, ice ? 'glass' : old ? 'rune' : 'plank');
  rect(14, 14, 3, 6, road);
  rect(24, 2, 7, 4, 'water', 0);
  rect(27, 6, 4, 2, 'water', 0);
  rect(23, 6, 4, 1, ice ? 'glass' : 'sand');
  rect(1, 25, 6, 6, 'water', -1);
  rect(6, 26, 3, 2, ice ? 'metal' : 'plank', 0);
  rect(10, 11, 4, 2, ice ? 'crystal' : 'flowers');
  rect(18, 21, 3, 2, ice ? 'crystal' : 'flowers');
  function house(x: number, y: number, roof: TileKind) {
    rect(x, y, 4, 4, ice ? 'glass' : old ? 'thatch' : roof, 3, ice ? 'metal' : roof === 'roofBlue' ? 'brick' : 'timber');
    rect(x + 4, y + 1, 1, 2, ice ? 'metal' : 'plank', 2, 'timber');
    rect(x + 5, y + 2, 1, 1, ice ? 'metal' : 'plank', 1, 'timber');
    cluster('crate', [x + 4, y + 3]);
  }
  house(3, 12, 'roofRed');
  house(20, 10, 'roofBlue');
  house(4, 20, 'roofBlue');
  chest('loft', 4, 13, ice ? 'hush' : old ? 'orchard' : 'thimble', true);
  chest('gutter', 22, 11, ice ? 'redshift' : old ? 'rainHarp' : 'receipt', true);
  chest('pier', 6, 27, ice ? 'tonic' : 'ether');
  prop('clocktower', 'clocktower', 13, 10, { radius: 0.58, dialogue: single('clock') });
  prop('timeWell', 'timeWell', 17, 15, { radius: 0.38, dialogue: single('well'), verb: 'Shift' });
  prop('terraceSign', ice ? 'holoSign' : 'signpost', 17, 5, { dialogue: single('road'), verb: 'Read' });
  bench(13, 17);
  exit('terrace', 'Sunseed Terrace', 15, 2, 15, 28);
  cluster(old ? 'treeOak' : ice ? 'deadTree' : 'treePine',
    [2, 2], [4, 3], [9, 2], [10, 4], [20, 2], [22, 3], [2, 10], [29, 12], [2, 22], [28, 28]);
  cluster(ice ? 'crystal' : 'bush', [2, 4], [11, 4], [19, 3], [2, 16], [27, 11], [29, 14], [3, 24], [20, 21], [27, 29]);
  cluster(ice ? 'brokenPillar' : 'fence', [4, 9], [5, 9], [9, 9], [10, 9], [24, 8], [25, 8], [2, 19], [3, 19]);
  cluster(ice ? 'crystalConduit' : old ? 'totem' : 'lampPost', [13, 5], [17, 9], [11, 15], [19, 18], [17, 23]);
  cluster(ice ? 'rock' : 'reeds', [23, 4], [26, 7], [2, 24], [7, 29]);
  cluster(ice ? 'antenna' : 'stall', [9, 15], [19, 14]);
  cluster(ice ? 'crate' : 'barrel', [8, 16], [10, 14], [19, 13], [5, 16]);
  if (old) {
    cluster('hut', [5, 6], [7, 5]);
    cluster('campfire', [7, 7]);
    npc('druidMoss', 'Moss', 14, 15, [ref('seedGift', no('sunSeedObtained', 'sunSeedPlanted')), ...local('moss')]);
    npc('smithEda', 'Eda', 10, 16, local('eda'));
    npc('scribeIlo', 'Ilo', 18, 11, [
      ref('measure', no('pipMeasured', 'sunSeedPlanted')), ...local('ilo'),
    ]);
    patrol('puffcap', 15, 6);
    patrol('puffcap', 24, 24);
  } else if (ice) {
    prop('windmill', 'wreckedWindmill', 6, 6, { radius: 0.55, active: yes('windmillFixed'),
      dialogue: [ref('hum', yes('windmillFixed')), ref('still')] });
    prop('pendulumSpring', 'conduitRelay', 7, 8, { when: no('pendulumSpringFound', 'springReturned'),
      dialogue: single('findSpring'), verb: 'Uncoil' });
    npc('hologramAda', 'Ada', 14, 15, [
      ref('correction', { all: ['smallPrint'], none: ['correctionRead'] }), ...local('ada'),
    ]);
    npc('droneQ', 'Q', 10, 16, local('q'));
    npc('pilgrimVey', 'Vey', 19, 16, local('vey'));
    patrol('cogling', 13, 25);
    patrol('cogling', 24, 24);
  } else {
    prop('windmill', 'windmill', 6, 6, { radius: 0.6, active: yes('windmillFixed'), verb: 'Inspect',
      dialogue: [ref('turning', yes('windmillFixed')), ref('repair', { hasItem: 'windmillGear', none: ['windmillFixed'] }), ref('missingGear')] });
    prop('dojo', 'scarecrow', 24, 18, { dialogue: single('dojo'), verb: 'Train' });
    cluster('haystack', [23, 16], [26, 17], [5, 7]);
    cluster('banner', [13, 3], [17, 3], [21, 17]);
    cluster('flowerBed', [9, 7], [10, 12], [19, 21]);
    npc('mayorOdile', 'Odile', 14, 15, [ref('restore', { all: ['windmillFixed', 'springReturned'], none: ['villageRestored'] }), ...local('odile')]);
    npc('tinkerBram', 'Bram', 10, 16, [ref('returnSpring', { hasItem: 'pendulumSpring', none: ['springReturned'] }), ...local('bram')]);
    npc('childWren', 'Wren', 19, 16, [ref('wrenRestored', yes('villageRestored')), ref('wrenSafe', yes('springReturned')),
      ref('wrenFound', yes('pendulumSpringFound')), ...local('wren')]);
    npc('bakerNoll', 'Noll', 6, 17, local('noll'));
    npc('keeperSol', 'Sol', 22, 19, local('sol'));
    npc('farmerHesk', 'Hesk', 8, 8, local('hesk'));
    npc('cat', 'Judge', 6, 22, local('cat'));
  }
  return map;
}
export const sunhearth = eras(village);
