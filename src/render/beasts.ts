import type { AnimName } from '../types';
import {
  Paint,
  blue,
  face,
  G,
  gold,
  hair,
  ice,
  ink,
  iron,
  K,
  leaf,
  moss,
  plum,
  red,
  teal,
  W,
  wood,
  type Ramp,
} from './pixel';
export function motion(anim: AnimName, f: number) {
  const cycle = [0, 1, 0, -1][f] ?? 0,
    walk = anim === 'walk',
    lift = anim === 'cast' || anim === 'victory',
    hit = anim === 'strike',
    guard = anim === 'guard' || anim === 'parry',
    wind = anim === 'windup' || anim === 'charge';
  return {
    cycle,
    walk,
    lift,
    hit,
    guard,
    wind,
    lean: hit ? 4 + cycle : wind ? -3 : anim === 'hurt' ? -4 + cycle : guard ? 2 : 0,
    bob: walk
      ? -Math.abs(cycle)
      : anim === 'jump'
        ? -2
        : lift
          ? -2 + cycle * 2
          : guard || wind
            ? 2 + (f % 2)
            : anim === 'hurt'
              ? f % 2
              : hit
                ? 1 + cycle
                : f < 2
                  ? 0
                  : -1,
    hand: lift
      ? -15 + cycle
      : hit
        ? -6 + cycle
        : guard
          ? -7
          : wind
            ? -3 + cycle
            : anim === 'jump'
              ? -9
              : walk
                ? cycle * 3
                : 0,
  };
}
export function gear(p: Paint, x: number, y: number, r: number, c: Ramp, f = 0) {
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 + f * 0.157;
    p.line(
      x - 2 + Math.cos(a) * r * 0.75,
      y - 2 + Math.sin(a) * r * 0.75,
      x - 2 + Math.cos(a) * r,
      y - 2 + Math.sin(a) * r,
      c[1],
      5,
    );
    p.line(
      x - 1 + Math.cos(a) * r * 0.75,
      y - 2 + Math.sin(a) * r * 0.75,
      x - 1 + Math.cos(a) * r,
      y - 2 + Math.sin(a) * r,
      c[3],
      3,
    );
  }
  p.ball(x, y, Math.floor(r * 0.84), Math.floor(r * 0.84), c);
  p.oval(x, y, r >> 1, r >> 1, c[0]);
  p.ball(x, y, r >> 2, r >> 2, c);
}
function gem(p: Paint, x: number, y: number, w: number, h: number, r: Ramp) {
  p.poly(r[1], x, y - h, x + w, y, x, y + h, x - w, y);
  p.poly(r[3], x, y - h, x, y + h, x - w, y);
  p.poly(r[4], x, y - h, x + 1, y - 2, x - w, y);
  p.line(x, y - h, x + w, y, r[2]);
}
function monarch(p: Paint, id: string, f: number, y: number, claw: number) {
  const bull = id === 'cinderhorn',
    stag = id === 'aethelgard',
    r = bull ? hair : stag ? moss : blue,
    fire = bull ? red : stag ? leaf : ice;
  if (!bull) {
    p.oval(0, -70, 42, 42, gold[1]);
    p.oval(0, -71, 41, 41, gold[3]);
    p.oval(0, -71, 39, 39, 0);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6 + f * 0.02;
      gem(p, Math.round(Math.cos(a) * 40), Math.round(-71 + Math.sin(a) * 40), 3, 5, gold);
    }
  }
  for (const s of [-1, 1]) {
    const x = s * 19;
    if (bull) {
      p.ball(x, -21, 16, 21, ink);
      p.ball(x, -9, 17, 9, iron);
      p.ball(x, -12, 16, 6, gold);
      p.line(x, -6, x, -1, K, 3);
    } else
      for (let j = 0; j < 4; j++) {
        const a = (stag ? 39 - j * 4 : 57 - 7 * j) * s;
        p.poly(r[0], 0, -65, a, -99 + j * 10 + y, a + s * 6, -40 + j * 12, 0, -18);
        p.poly(r[2], s * 10, -59, a, -96 + j * 10 + y, a, -54 + j * 12);
        p.line(s * 10, -59, a, -96 + j * 10 + y, fire[2], 2);
        if (stag) {
          p.ball(a, -71 + j * 14 + y, 10, 11, moss);
          p.ball(a + s * 4, -75 + j * 14 + y, 6, 7, leaf);
        } else gem(p, a, -68 + j * 11 + y, 3, 9, fire);
      }
  }
  p.y += y;
  p.poly(r[0], -25, -65, 25, -65, 20, -30, 33, -9, 12, -14, 0, -3, -14, -15, -34, -9, -20, -35);
  p.ball(0, -47, 30, 26, r);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const v = -48 + i * 8;
      p.poly(r[1], 0, v, s * 19, v - 11, s * (22 + i), v - 2, 0, v + 8);
      p.line(0, v, s * 19, v - 11, gold[2], 2);
      p.line(0, v, s * 15, v - 9, G);
    }
    const x = s * (40 + claw),
      v = -32 - claw * 2;
    p.line(s * 25 - 9, -59, x - 9, v, ink[0], 19);
    p.ball(s * 33, -56, 15, 16, gold);
    p.ball(s * 33, -55, 13, 13, r);
    if (bull) gear(p, s * 34, -55, 10, gold, f);
    else gem(p, s * 34, -55, 7, 10, fire);
    if (stag) {
      p.line(x, -58, x, v + 24, wood[2], 4);
      gem(p, x, -62, 10, 23, leaf);
    } else {
      p.ball(x, v, 13, 14, r);
      p.ball(x, v - 5, 14, 7, gold);
      for (let j = -1; j <= 1; j++) {
        const u = x + j * 7;
        p.ball(u, v + 6, 5, 6, r);
        p.poly(iron[1], u - 4, v + 7, u + 4, v + 7, u - s * 4, v + 19);
        p.line(u - 3, v + 7, u - s * 4, v + 17, iron[3], 2);
      }
    }
    if (stag) {
      for (let i = 0; i < 4; i++) {
        const u = s * (19 + i * 7),
          v = -83 - i * 6;
        p.line(u, v, u + 6 * s, v - 9, gold[2], 4);
        p.line(u, v, u - 2 * s, v - 12, G, 2);
        p.ball(u + 6 * s, v - 10, 4, 3, leaf);
      }
    } else {
      const h = bull ? -108 : -117;
      p.poly(gold[1], s * 10, -87, s * 30, -84, s * 39, h, s * 39, -84, s * 27, -68, s * 11, -66);
      p.poly(gold[3], s * 15, -85, s * 30, -83, s * 39, h, s * 33, -79, s * 17, -73);
      p.line(s * 30, -83, s * 39, h, G, 2);
    }
  }
  gear(p, 0, -36, 15, gold, f);
  p.oval(0, -36, 10, 10, K);
  gem(p, 0, -36, 6, 9, fire);
  p.star(0, -38, 2 + f);
  p.ball(0, -73, 23, 19, r);
  p.poly(K, -20, -76, 0, -69, 20, -76, 14, -59, 0, -50, -14, -59);
  for (const s of [-1, 1]) {
    p.poly(gold[2], s * 22, -86, s * 3, -75, s * 8, -68, s * 16, -72);
    p.line(s * 4, -66, s * 14, -70, fire[2], 4);
    p.line(s * 5, -66, s * 13, -69, G, 2);
    p.poly(gold[2], s * 18, -69, s * 21, -57, s * 11, -45);
    p.line(s * 18, -69, s * 11, -46, G);
  }
  if (bull) {
    p.ball(0, -57, 13, 8, wood);
    for (const s of [-1, 1]) {
      p.oval(s * 5, -58, 3, 2, K);
      p.line(s * 5, -56, s * 4, -51, gold[3], 2);
    }
    p.line(-4, -50, 5, -50, G, 2);
  } else {
    if (stag) {
      p.poly(iron[3], -10, -61, 0, -57, 10, -61, 0, -42);
      p.line(-9, -60, 0, -44, W, 2);
      p.ball(0, -85, 13, 10, moss);
    } else p.poly(gold[2], -16, -85, -19, -104, -7, -93, 0, -113, 8, -93, 19, -103, 15, -85, 0, -74);
    gem(p, 0, -90, 7, 12, fire);
    gem(p, 0, -59, 4, 8, gold);
  }
}
export function beast(p: Paint, id: string, a: AnimName, f: number) {
  const { lean, bob, cycle, hand, walk } = motion(a, f);
  const strike = a === 'strike',
    float = ['hourWraith', 'lampmoth', 'starEel', 'thornwisp', 'shardling'].includes(id);
  p.x += lean;
  if (['cinderhorn', 'aethelgard', 'kronovore'].includes(id)) {
    monarch(p, id, f, bob * 2, Math.min(9, -hand + cycle));
    return;
  }
  p.y += bob + (float ? cycle * 2 - 6 : 0);
  const eyes = (x: number, y: number, w = 4, c = G) => {
    for (const s of [-1, 1]) {
      p.oval(x + w * s, y, 2, 3, K);
      p.rect(x + w * s - 1, y - 1, 2, 3, c);
      p.line(x + w * s - 3 * s, y - 1, x + w * s + 3 * s, y - 4, K);
    }
  };
  const feet = (x: number, r: Ramp) => {
    for (const s of [-1, 1])
      p.ball(s * x + (walk ? cycle * s * 3 : 0), -3 + (walk ? Math.min(0, s * cycle * 3) : 0), 5, 3, r);
  };
  switch (id) {
    case 'cat':
      p.line(-6, -6, -14, -11, wood[2], 3);
      p.line(-14, -11, -12, -17 - cycle, G, 2);
      feet(4, wood);
      p.ball(0, -7, 7, 5, wood);
      for (const s of [-1, 1]) p.poly(wood[2], 3 + s * 8, -24, 3 + s * 2, -17, 3 + s * 7, -14);
      p.ball(3, -14, 8, 6, wood);
      p.oval(3, -12, 5, 3, G);
      eyes(3, -14, 3, leaf[3]);
      p.dot(3, -11, K);
      break;
    case 'tickingKnight':
    case 'cogling': {
      const knight = id === 'tickingKnight',
        r = knight ? iron : gold;
      feet(6, r);
      if (knight) {
        p.ball(0, -15, 9, 10, blue);
        p.line(9, -40, 1, -48, red[1], 5);
        p.line(2, -47, -11, -43, red[2], 4);
        p.ball(0, -31, 12, 11, r);
        p.rect(-10, -32, 22, 7, K);
        eyes(1, -29, 5, red[3]);
        p.line(-14, -22, -14, -3, wood[2], 3);
        gem(p, -13, -30 + hand, 5, 12, ice);
      } else gear(p, 0, -17, 15, r, f);
      gear(p, knight ? 9 : 0, knight ? -13 : -17, knight ? 9 : 11, gold, f);
      p.ball(knight ? 9 : 0, knight ? -13 : -17, 6, 6, red);
      p.oval(knight ? 10 : 1, knight ? -13 : -17, 2, 4, K);
      break;
    }
    case 'puffcap':
      feet(5, red);
      p.ball(0, -10, 9, 10, face);
      eyes(1, -10, 4, G);
      p.oval(0, -19, 17, 5, wood[0]);
      p.ball(0, -23, 17, 11, red);
      p.oval(-6, -29, 5, 3, G);
      p.oval(8, -24, 4, 4, G);
      p.oval(-13, -22, 2, 3, G);
      p.line(-11, -15, -14, -8 + hand, face[3], 3);
      break;
    case 'mossback':
    case 'brasshound': {
      const dog = id === 'brasshound',
        r = dog ? gold : moss;
      feet(11, dog ? iron : leaf);
      p.line(-11, -12, -23, -27 + cycle, r[2], 4);
      p.ball(-5, -15, 16, 13, r);
      if (dog) gear(p, -7, -15, 10, iron, f);
      else for (let i = -2; i <= 1; i++) p.ball(-4 + i * 6, -25 - (i % 2) * 3, 6, 7, leaf);
      p.poly(r[2], 7, -21, 5, -35, 16, -24, 24, -31, 19, -15);
      p.ball(12, -15 - hand / 2, 11, 10, r);
      eyes(15, -16 - hand / 2, 4, red[3]);
      p.ball(19, -10 - hand / 2, 6, 4, dog ? ink : leaf);
      break;
    }
    case 'lampmoth':
    case 'thornwisp':
    case 'shardling': {
      const r = id === 'lampmoth' ? gold : id === 'thornwisp' ? leaf : ice;
      for (const s of [-1, 1])
        for (let j = 0; j < 3; j++) {
          const x = s * (19 - 4 * j + cycle * 3),
            y = -38 + j * 15 + hand;
          if (r === leaf) {
            p.poly(moss[1], 0, -19, x, y, x / 2, -22);
            p.ball(x, y, 4, 4, red);
            continue;
          }
          if (r === ice) {
            gem(p, x, -26 + j * 10 + cycle, 4, 8 + j, ice);
            continue;
          }
          p.poly(r[1], 0, -21, x, y, x, -20 + j * 9, 0, -14);
          p.line(0, -19, x, y, r[3], 2);
          gem(p, x, -28 + j * 11, 4, 7, r);
        }
      if (r === ice) gem(p, 0, -21, 10, 20, r);
      else p.ball(0, -17, 9, 12, r);
      if (r === gold) for (const s of [-1, 1]) p.line(0, -23, 7 * s, -39 + cycle, gold[3], 2);
      p.oval(1, -19, 8, 6, K);
      eyes(1, -19, 4, r[4]);
      p.star(1, -9, 3);
      break;
    }
    case 'starEel':
      for (let j = 10; j >= 0; j--) {
        const x = 15 - j * 4,
          y = -23 + Math.round(Math.sin(j * 0.6 + f * 1.57) * 6);
        if (j % 2 === 0) gem(p, x, y - 6, 4, 9, ice);
        p.ball(x, y, 8 - (j >> 1), 8 - (j >> 1), blue);
        p.dot(x, y, ice[3]);
        if (!j) {
          eyes(x + 3, y);
          p.line(x + 4, y + 6, x + 13, y + 8 + hand, plum[3], 2);
        }
      }
      break;
    default:
      for (const s of [-1, 1]) {
        p.poly(plum[1], 0, -39, s * 14, -26, s * 10, -13, s * 17, 0, 0, -8);
        p.line(s * 6, -24, s * 18, -16 + hand + cycle, plum[2], 4);
        p.ball(s * 18, -16 + hand + cycle, 4, 6, ice);
      }
      p.ball(0, -30, 13, 14, plum);
      p.oval(1, -28, 10, 10, K);
      eyes(2, -28, 4, ice[3]);
      gear(p, 0, -13, 6, gold, f);
  }
  if (strike || a === 'cast' || a === 'charge') p.star(20, -25 + cycle * 2, 4 + f, ice[3]);
}
