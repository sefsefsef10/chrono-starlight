import type { EraId, QuestDef } from '../types';

const step = (flag: string, eraHint: EraId, text: string) => ({ text, eraHint, doneWhen: { all: [flag] } });
export const quests: QuestDef[] = [
  {
    id: 'dawn', name: 'The Hour Between', main: true, startWhen: {},
    summary: 'Kronovore swallowed the hour before breakfast. Get it back.',
    steps: [
      step('sunSeedObtained', 'e600', 'Shift to 600 in Sunhearth. Ask Moss in the square for a Sun Seed.'),
      step('sunSeedPlanted', 'e600', 'Follow the road up-right to the Terrace. Plant beside the gorge.'),
      step('cinderhornDefeated', 'e1000', 'Cross the canopy in 1000. Challenge Cinderhorn on the far bank.'),
      step('kronovoreDefeated', 'e2300', 'Enter the Spire beyond Cinderhorn. Face Kronovore under the great pendulum in 2300.'),
    ],
  },
  {
    id: 'spring', name: 'The Missing Pendulum Spring', main: false, startWhen: {},
    summary: 'Wren has been counting the gears again.',
    steps: [
      step('wrenAsked', 'e1000', 'Talk to Wren by the stalls in Bell Square.'),
      step('pendulumSpringFound', 'e2300', 'Uncoil the brass spring by the ruined mill, up from the square.'),
      step('springReturned', 'e1000', 'Bring the spring to Bram at the stall left of the square.'),
      step('villageRestored', 'e1000', 'Fix the mill too, then talk to Mayor Odile in the square.'),
    ],
  },
  {
    id: 'mill', name: 'Windmill Gear', main: false, startWhen: {},
    summary: 'A working mill cuts through the Chrono Shield and powers a shortcut.',
    steps: [
      step('windmillGearObtained', 'e1000', 'Take back the mill gear from Cinderhorn on the Terrace.'),
      step('windmillFixed', 'e1000', 'Fit the gear to the windmill uphill from Bell Square.'),
    ],
  },
  {
    id: 'keeper', name: 'Aethelgard', main: false, startWhen: { all: ['cinderhornDefeated'] },
    summary: 'A river of names runs under the Spire. Try level 10.',
    steps: [step('aethelgardDefeated', 'e600', 'At the Spire falls, jump up-left along three runes. Challenge the keeper.')],
  },
];
