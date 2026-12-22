import type { EquipSlot, HeroId, IconId, ItemDef, Perk, Stats } from '../types';

const everyone: HeroId[] = ['vesper', 'pip', 'lyra'];
function gear(id: string, name: string, icon: IconId, price: number, slot: EquipSlot, heroes: HeroId[],
  stats: Partial<Stats>, perkText: string, ...perks: Perk[]): ItemDef {
  return { id, name, icon, price, kind: 'equipment', desc: perkText, equip: { slot, heroes, stats, perkText, perks } };
}
const relic = (id: string, name: string, price: number, desc: string, ...perks: Perk[]) =>
  gear(id, name, 'relic', price, 'relic', everyone, {}, desc, ...perks);
const use = (id: string, name: string, icon: IconId, price: number, desc: string, use: NonNullable<ItemDef['use']>): ItemDef =>
  ({ id, name, icon, price, desc, use, kind: 'consumable' });
const key = (id: string, name: string, icon: IconId, desc: string): ItemDef =>
  ({ id, name, icon, price: 0, kind: 'key', desc });

const catalogue = [
  gear('dawnblade', 'Dawnblade', 'sword', 40, 'weapon', ['vesper'], { atk: 3 }, 'Still warm from yesterday.'),
  gear('wrench', 'No. 1 Wrench', 'wrench', 40, 'weapon', ['pip'], { atk: 3, mag: 2 }, 'Also the only wrench.'),
  gear('harp', 'Crescent Harp', 'harp', 40, 'weapon', ['lyra'], { mag: 3 }, 'Tuned to a distant kettle.'),
  gear('grasshopper', 'Grasshopper', 'sword', 155, 'weapon', ['vesper'], { atk: 8 }, 'Two more Sky Bounces.',
    { type: 'extraBounce', value: 2 }),
  gear('ratchet', 'Lefty Loosey', 'wrench', 155, 'weapon', ['pip'], { atk: 7, mag: 6 }, 'Gear damage +25%.',
    { type: 'elementBoost', element: 'gear', value: 0.25 }),
  gear('rainHarp', 'Rain Gutters', 'harp', 155, 'weapon', ['lyra'], { mag: 8 }, 'Recover 2 MP each turn.',
    { type: 'mpRegen', value: 2 }),
  gear('meridian', 'High Noon', 'sword', 425, 'weapon', ['vesper'], { atk: 15, mag: 6 }, 'Perfect multiplier +0.35.',
    { type: 'perfectBonus', value: 0.35 }),
  gear('flywheel', 'Righty Mighty', 'wrench', 425, 'weapon', ['pip'], { atk: 14, mag: 11 }, 'Begin with 45 ATB.',
    { type: 'startAtb', value: 45 }),
  gear('redshift', 'Redshift', 'harp', 425, 'weapon', ['lyra'], { mag: 15 }, 'Astral damage +25%.',
    { type: 'elementBoost', element: 'astral', value: 0.25 }),
  gear('coat', 'Warden Coat', 'coat', 30, 'armor', everyone, { def: 2, res: 2 }, 'One pocket per month.'),
  gear('plate', 'Kettle Plate', 'plate', 30, 'armor', everyone, { def: 4 }, 'The dent adds character.'),
  gear('robe', 'Moon Robe', 'robe', 30, 'armor', everyone, { res: 3, maxMp: 3 }, 'Hand-me-down from the moon.'),
  gear('orchard', 'Orchard Coat', 'coat', 130, 'armor', everyone, { def: 6, res: 5 }, 'Recover 6 HP each turn.',
    { type: 'hpRegen', value: 6 }),
  gear('fireproof', 'Kiln Apron', 'plate', 160, 'armor', everyone, { def: 9, res: 4 }, 'Take 40% less solar damage.',
    { type: 'elementResist', element: 'solar', value: 0.4 }),
  gear('hush', 'Hush Velvet', 'robe', 320, 'armor', everyone, { def: 9, res: 12, maxMp: 10 }, 'Recover 3 MP each turn.',
    { type: 'mpRegen', value: 3 }),
  gear('bellMetal', 'Belfry Mail', 'plate', 355, 'armor', everyone, { def: 13, res: 8 }, 'Parry to recover 15 HP.',
    { type: 'parryHeal', value: 15 }),
  relic('thimble', 'Slow Thimble', 95, 'Timing windows widen by 32 ms.', { type: 'widerTiming', ms: 32 }),
  relic('receipt', 'Signed Crumb', 85, 'Earn 30% more gold.', { type: 'goldBoost', value: 0.3 }),
  relic('knuckle', 'Knock Twice', 170, 'Double parry counter damage.', { type: 'counterBoost', value: 2 }),
  relic('tuningFork', 'Dinner Fork', 220, 'Good hits earn Echoes, too.', { type: 'echoOnGood' }),
  relic('firstLight', 'First Light', 380, 'Begin with 3 Echoes. Shift at once.', { type: 'startEcho', value: 3 }),
  relic('lastLeaf', 'Last Leaf', 480, 'Survive one lethal blow at 1 HP per battle.', { type: 'lastStand' }),
  relic('houseKey', 'Key to Every Door', 0, 'Begin with 2 Echoes and 35 ATB.', { type: 'startEcho', value: 2 }, { type: 'startAtb', value: 35 }),
  use('potion', 'Pear Pop', 'potion', 12, 'Restore 65 HP.', { target: 'ally', healHp: 65 }),
  use('ether', 'Inkberry Fizz', 'ether', 24, 'Restore 24 MP.', { target: 'ally', healMp: 24 }),
  use('tonic', 'Soup for Three', 'tonic', 70, 'Restore 80 HP to everyone.', { target: 'allAllies', healHp: 80 }),
  use('revive', 'Smelling Salts', 'revive', 45, 'Revive at half health.', { target: 'ally', revive: 0.5 }),
  use('bomb', 'Thistle Bomb', 'bomb', 32, 'Deal 85 verdant damage.', { target: 'enemy', damage: 85, element: 'verdant' }),
  key('sunSeed', 'Sun Seed', 'seed', 'Warm as a sleeping mouse. Plant on the Terrace in 600.'),
  key('windmillGear', 'Windmill Gear', 'gear', 'A little flour between the teeth. Fits the mill in 1000.'),
  key('pendulumSpring', 'Pendulum Spring', 'spring', 'A curl of brass. Return to Bram in 1000.'),
  key('astrolabe', 'Pocket Astrolabe', 'key', 'Three dents for three dawns. Shift eras anywhere.'),
];
export const items: Record<string, ItemDef> = Object.fromEntries(catalogue.map(i => [i.id, i]));
