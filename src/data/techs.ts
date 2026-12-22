import type { AreaDef, GameContent, HeroId, TechDef, TechId } from '../types';

const line: AreaDef = { shape: 'line', length: 10, width: 1.9 };
const triangle: AreaDef = { shape: 'triangle' };
const party: AreaDef = { shape: 'all' };
const single: AreaDef = { shape: 'single' };
const circle = (radius: number): AreaDef => ({ shape: 'circle', radius });

function tech(
  id: TechId, name: string, heroes: HeroId[], unlockLevel: number, mpCost: number,
  element: TechDef['element'], stat: TechDef['stat'], power: number, area: AreaDef,
  timing: TechDef['timing'], desc: string,
  extra: Partial<Pick<TechDef, 'target' | 'heal' | 'status' | 'pull' | 'knockback'>> = {},
): TechDef {
  return { id, name, heroes, unlockLevel, mpCost, element, stat, power, area, timing, desc, target: 'enemy', ...extra };
}

export const techs: GameContent['techs'] = {
  crescentCut: tech('crescentCut', 'Crescent Cut', ['vesper'], 1, 3, 'solar', 'atk', 1.55, line, 'single',
    'Draw a blade of sunlight through a line of foes.'),
  skyBounce: tech('skyBounce', 'Sky Bounce', ['vesper'], 2, 5, 'verdant', 'atk', 1.15, single, 'bounce',
    'Tap on each landing to spring off the same foe again.'),
  dawnWard: tech('dawnWard', 'Dawn Ward', ['vesper'], 4, 5, 'solar', 'mag', 0, party, 'none',
    'Shelter everyone under the scarf. Raise guard for three turns.',
    { target: 'allAllies', status: [{ id: 'guardUp', turns: 3, chance: 1, power: 0.35 }] }),
  novaEdge: tech('novaEdge', 'Nova Edge', ['vesper'], 6, 8, 'solar', 'atk', 2.25, circle(2.7), 'double',
    'Two strokes around a sun. Scatter nearby foes.', { knockback: 1 }),
  gravityClank: tech('gravityClank', 'Gravity Clank', ['pip'], 1, 3, 'gear', 'atk', 1.15, circle(2), 'single',
    'Pull foes into a heap. Follow with a line or circle attack.', { pull: 5 }),
  overclockBeam: tech('overclockBeam', 'Overclock Beam', ['pip'], 2, 5, 'solar', 'mag', 2.15, line, 'charge',
    'Tap rapidly to wind the key, then let the beam rip.'),
  patchUp: tech('patchUp', 'Patch-Up', ['pip'], 4, 4, 'gear', 'mag', 3.5, single, 'single',
    'Mend one friend. Works on people, too.', { target: 'ally', heal: true }),
  cogStorm: tech('cogStorm', 'Cog Storm', ['pip'], 6, 7, 'gear', 'atk', 2, triangle, 'double',
    'Strip armor inside the party’s triangle.', { status: [{ id: 'guardDown', turns: 3, chance: 1, power: 0.25 }] }),
  prismRay: tech('prismRay', 'Prism Ray', ['lyra'], 1, 3, 'astral', 'mag', 1.6, line, 'single',
    'Pluck one string. Send a star through every foe in line.'),
  starmend: tech('starmend', 'Starmend', ['lyra'], 2, 7, 'verdant', 'mag', 1.85, party, 'single',
    'A lullaby from the greenhouse. Heal the whole party.', { target: 'allAllies', heal: true }),
  cometChime: tech('cometChime', 'Comet Chime', ['lyra'], 4, 6, 'astral', 'mag', 1.75, circle(2.5), 'single',
    'Drop a hot comet. Its tail burns for three turns.', { status: [{ id: 'burn', turns: 3, chance: 1, power: 0.08 }] }),
  slowWaltz: tech('slowWaltz', 'Slow Waltz', ['lyra'], 6, 7, 'verdant', 'mag', 1.65, triangle, 'single',
    'Slow foes inside the party’s triangle for three turns.', { status: [{ id: 'slow', turns: 3, chance: 1, power: 0.35 }] }),
  xNovaVault: tech('xNovaVault', 'X-Nova Vault', ['vesper', 'pip'], 3, 5, 'verdant', 'atk', 3.3, circle(2.8), 'double',
    'Vault off the wrench. Cut a great green X into the ground.'),
  prismTempest: tech('prismTempest', 'Prism Tempest', ['pip', 'lyra'], 5, 6, 'astral', 'mag', 3.6, circle(3.5), 'charge',
    'Wind the harp until it rains stars. Tap fast to charge.'),
  solarPendulum: tech('solarPendulum', 'Solar Pendulum', ['vesper', 'lyra'], 7, 7, 'solar', 'mag', 4.1,
    { ...line, width: 3.6 }, 'double', 'Swing a sun on a harp string. Strike on both passes.'),
  chronoStarfall: tech('chronoStarfall', 'Chrono Starfall', ['vesper', 'pip', 'lyra'], 8, 9, 'astral', 'mag', 5.6,
    party, 'triple', 'Three dawns. Three beats. Bring the sky down on every foe.', { target: 'allEnemies' }),
};
