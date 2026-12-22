import type { TrackId } from '../types';
export const bpm: Record<TrackId, number> = {
  title: 88,
  e600: 104,
  e1000: 104,
  e2300: 104,
  battle: 146,
  boss: 130,
  victory: 132,
  ending: 82,
};
export type Voice = 'bass' | 'flute' | 'pulse' | 'bell' | 'harp' | 'pad' | 'kick' | 'snare' | 'hat';
type Song = { harmony: string; voice: Voice; bars: string[] };
// One column per eighth note. A dash holds the preceding pitch, a dot breathes.
// Degrees are relative to D. The opening D-A-B (three dawns) is answered by F#-E.
const dawn = '1-56--32';
const verse = 'D A b G D e G A b F G D e b G A';
const songs: Record<TrackId, Song> = {
  title: {
    harmony: verse,
    voice: 'bell',
    bars: [
      dawn,
      '5---.321',
      '6-53--21',
      '4---3-2-',
      '1-56-58-',
      '9--8642-',
      '3-4-6-8-',
      '7---5---',
      '8-9-a-98',
      '7-5-3---',
      '6-8-9-86',
      '5---3-2-',
      '2-46--89',
      'a--8653-',
      '4-36-42-',
      '5---.532',
    ],
  },
  e600: {
    harmony: verse,
    voice: 'flute',
    bars: [
      dawn,
      '2--352--',
      '3-65-32-',
      '1---.461',
      '3--21568',
      '9--86421',
      '4-68-64-',
      '5---2---',
      '6-8-a-86',
      '5-73--5-',
      '6---.486',
      '5--321--',
      '4-26-42-',
      '3---6-53',
      '4-68--96',
      '7---.532',
    ],
  },
  e1000: {
    harmony: verse,
    voice: 'pulse',
    bars: [
      dawn,
      '5-2-.235',
      '6--8563-',
      '4-31--.4',
      '5-38--53',
      '42-4-6-8',
      '6-43-214',
      '5---.535',
      '6-68a--9',
      '7-53--75',
      '8-69--86',
      '5--35321',
      '2-46-89-',
      'a-86--53',
      '4-68-694',
      '5--275--',
    ],
  },
  e2300: {
    harmony: verse,
    voice: 'bell',
    bars: [
      dawn,
      '.2--5-7-',
      '8---6--5',
      '4--3.21-',
      '5---.3-5',
      '9-8--64-',
      '6---.8-6',
      '7---5---',
      'a---9-86',
      '7--53---',
      '8-6--4-6',
      '5---.321',
      '2--4-689',
      'a---.653',
      '8-69--86',
      '7--5.32-',
    ],
  },
  battle: {
    harmony: 'b G D A b G e F b A G F e G A F',
    voice: 'pulse',
    bars: [
      '6.68-536',
      '4.46-814',
      '5-853.21',
      '2.25-757',
      '6.68-9-a',
      '8-646.43',
      '24-68-64',
      '5--37.35',
      'a-98-653',
      '9-75-2-5',
      '8-64-168',
      '7-53-753',
      '24689-86',
      '4.68-9-6',
      '7-59--75',
      '3-537-53',
    ],
  },
  boss: {
    harmony: 'd B C a d B g A d C B a g d B A',
    voice: 'pulse',
    bars: [
      dawn,
      '4-1-4-68',
      '7-575-32',
      '5---.235',
      '1.156--8',
      'a-89-64-',
      '4-64-214',
      '5---7-5-',
      '8--5a-98',
      '7.79-752',
      '6--48641',
      '5-3-5---',
      '4-1-4864',
      '3-5-8-53',
      '6-48-9-a',
      '7---5-2-',
    ],
  },
  victory: {
    harmony: 'D G A D D b G A D G e A b G A D',
    voice: 'pulse',
    bars: [
      '1.135.58',
      '6.68-a-8',
      '9-759--7',
      '8-------',
      '5-35-853',
      '6---.365',
      '4-68-643',
      '5---.235',
      '8-53-235',
      '6---8-96',
      '4--2642-',
      '5---7-5-',
      '6-8-a-98',
      '6-4-3-1-',
      '2--3579-',
      '8---.535',
    ],
  },
  ending: {
    harmony: 'D A b G D e G A G A b D G e A D',
    voice: 'flute',
    bars: [
      dawn,
      '5---.352',
      '6--8-653',
      '4---3-2-',
      '1-58--53',
      '4-26--89',
      '8---6-4-',
      '5-------',
      '6--89-86',
      '7-59--75',
      'a---9-86',
      '8---5-32',
      '4-68---6',
      '9--8642-',
      '5-7-9-75',
      '8-------',
    ],
  },
};
const chords: Record<string, number[]> = {
  D: [0, 4, 7, 11],
  d: [0, 3, 7, 10],
  A: [-5, -1, 2, 7],
  a: [-5, -2, 2, 5],
  b: [-3, 0, 4, 7],
  G: [-7, -3, 0, 4],
  g: [-7, -4, 0, 3],
  F: [-8, -5, -1, 2],
  e: [2, 5, 9, 12],
  B: [-4, 0, 3, 7],
  C: [-2, 2, 5, 9],
};
interface Note {
  pitch: number;
  voice: Voice;
  beats: number;
  vol: number;
}
export function arrange(id: TrackId): Note[][] {
  const song = songs[id],
    changes = song.harmony.split(' '),
    result: Note[][] = [];
  const drive = id === 'battle' || id === 'boss',
    dark = id === 'boss',
    sky = id === 'e2300';
  const degrees = dark ? [0, 2, 3, 5, 7, 8, 10, 12, 14, 15] : [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
  for (let bar = 0; bar < 16; bar++) {
    const theme = song.bars[bar]!,
      chord = chords[changes[bar]!]!,
      root = chord[0]!;
    for (let i = 0; i < 8; i++) {
      const notes: Note[] = [];
      result.push(notes);
      const add = (voice: Voice, pitch: number, beats: number, vol: number) => notes.push({ voice, pitch, beats, vol });
      const degree = parseInt(theme[i]!, 11) - 1;
      if (degree >= 0) {
        let len = 1;
        while (theme[i + len] === '-') len++;
        const pitch = 62 + degrees[degree]! - (dark ? 12 : 0);
        add(song.voice, pitch, len * 0.93, song.voice === 'pulse' ? 0.086 : 0.13);
        if (((bar >= 8 && i === 0) || (id === 'victory' && bar < 4)) && !sky) add('bell', pitch + 12, 1.6, 0.046);
      }
      if (i === 0) for (const z of chord.slice(0, 3)) add('pad', 50 + z, 8.5, sky ? 0.048 : 0.032);
      if (i === 0 || i === 4 || (drive && i % 2 === 0) || (drive && i === 7))
        add('bass', 38 + root + (i === 4 ? 7 : i === 7 ? 12 : 0), drive ? 1.55 : sky ? 3.7 : 2.7, 0.155);
      if (!drive || i % 2) {
        const index = (bar >= 8 ? [0, 2, 1, 3, 2, 1, 3, 2] : [0, 1, 2, 1, 3, 2, 1, 2])[i]!;
        if (!(sky && i % 3 === 1)) add('harp', chord[index]! + (sky ? 74 : 62), 1.65, i % 2 ? 0.053 : 0.038);
      }
      if (drive || id === 'victory' || id === 'e1000' || id === 'e600') {
        const power = drive ? 1 : id === 'victory' ? 0.78 : id === 'e1000' ? 0.52 : 0.32;
        if (i === 0 || i === 4 || (drive && (i === 3 || (i === 7 && bar % 2)))) add('kick', 0, 0.7, 0.21 * power);
        if (i === 2 || i === 6 || (drive && bar % 4 === 3 && i === 7)) add('snare', 0, 0.52, 0.13 * power);
        if (i % 2 === 1 || drive) add('hat', 0, 0.23, (i % 2 ? 0.049 : 0.027) * power);
      }
    }
  }
  return result;
}
