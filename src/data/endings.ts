import type { EndingDef } from '../types';

export const endings: EndingDef[] = [
  {
    id: 'threeDawns', name: 'Three Dawns', when: { all: ['villageRestored', 'aethelgardDefeated'] },
    pages: [
      { era: 'e600', title: 'The first note', text: 'A drop hangs at the lip of the falls. Aethelgard speaks into it. By the time it hits the pool, every name the river knows is singing.' },
      { era: 'e1000', title: 'The second note', text: 'The mill turns. The spring lets go. On the first stroke of six, a little girl with both hands over her ears starts laughing.' },
      { era: 'e2300', title: 'The third note', text: 'Light pours through the market roof. Lyra opens her mouth to sing her part. Out comes a great, undignified hiccup.' },
      { era: 'e2300', title: 'All together now', text: 'The river takes up the hiccup. So does the clock. For the rest of time, at the start of every day, all three dawns get the giggles.' },
      { era: 'e1000', title: 'Seven past six', text: 'Vesper puts three plates on the step. Pip makes room for a fourth. You never know who might come in out of the dark.' },
    ],
  },
  {
    id: 'goldenNoon', name: 'Golden Noon', when: { all: ['villageRestored'] },
    pages: [
      { era: 'e1000', title: 'Opening time', text: 'The tower rings six. Bram lets Wren wind it on to seven. Then eight. Then nine. The mayor gently removes the key.' },
      { era: 'e1000', title: 'A short morning', text: 'By noon, the mill has made enough flour for a loaf as long as the bridge. Pip requests the heel. It takes four people to carry it.' },
      { era: 'e2300', title: 'One warm window', text: 'In the ruins, a pane of glass catches the sun. Lyra presses her face against it. So this is what a cat knows.' },
      { era: 'e1000', title: 'Office hours', text: 'Vesper takes the sign off the tower door. In its place, in Wren’s best letters, a new one reads “Back when the butter melts.”' },
    ],
  },
  {
    id: 'quietDusk', name: 'Quiet Dusk', when: {},
    pages: [
      { era: 'e1000', title: 'No bell', text: 'The sun comes up without a sound. People sleep through it. Eventually a hungry cat goes door to door announcing the news.' },
      { era: 'e2300', title: 'Field notes', text: 'Lyra watches until the light slips off the last roof. On the back of a seed packet she writes, “It goes away again.”' },
      { era: 'e600', title: 'One more thing', text: 'Moss turns the packet over. Under the planting instructions, in a small, familiar hand, someone has added, “Come back tomorrow.”' },
      { era: 'e2300', title: 'The early shift', text: 'Long before dawn, Lyra climbs the roof. Vesper is already there, scarf spread out for two. For once, early.' },
    ],
  },
];
