import type { EraId, PropId } from '../types';
import { gear } from './beasts';
import {
  Paint,
  cached,
  G,
  gold,
  ice,
  ink,
  iron,
  K,
  leaf,
  moss,
  plum,
  red,
  stamp,
  stone,
  teal,
  W,
  wood,
  blue,
  random,
  type Ramp,
  type Ctx,
} from './pixel';
const animated = new Set([
  'windmill',
  'wreckedWindmill',
  'timeWell',
  'campfire',
  'mushroomSpring',
  'runeWaterfall',
  'giantPendulum',
  'orrery',
  'chronoBarrier',
  'crystalConduit',
  'conduitRelay',
]);
export function prop(id: string, era: EraId, t: number, active = true) {
  const f = animated.has(id) && active ? Math.floor(t / (id === 'windmill' ? 95 : 125)) % 12 : 0;
  return cached('o' + id + era + f + active, () => paint(id, era, f, active));
}
function paint(id: string, era: EraId, f: number, on: boolean) {
  const tall = [
    'windmill',
    'wreckedWindmill',
    'clocktower',
    'treeOak',
    'treeGlow',
    'treePine',
    'canopyTrunk',
    'starbarkTrunk',
    'hut',
    'astralGate',
    'giantPendulum',
  ].includes(id);
  const p = tall ? new Paint(156, 188) : new Paint(108, 116),
    rnd = random(223);
  const night = era === 'e2300',
    wild = era === 'e600',
    r = night ? blue : wild ? moss : leaf,
    s = night ? iron : stone,
    m = night ? ice : wild ? leaf : gold,
    w = night ? ink : wood;
  const tick = Math.round(2 * Math.sin((f * Math.PI) / 6));
  function post(x: number, y: number, width: number, h: number, c: Ramp) {
    p.rect(x - width, y - h, width * 2 + 1, h, c[0]);
    p.rect(x - width + 1, y - h, width * 2 - 2, h - 1, c[1]);
    p.rect(x - width + 1, y - h, width, h - 2, c[2]);
    p.rect(x - width + 2, y - h, Math.max(1, width >> 2), h - 3, c[3]);
    p.oval(x, y - h, width, Math.floor(width * 0.32), c[3]);
  }
  function slab(x: number, y: number, width: number, h: number, c: Ramp, depth = width >> 1) {
    const u = y - h;
    p.poly(c[0], x - width, u, x + width, u, x + width, y, x, y + depth + 1, x - width, y);
    p.poly(c[2], x - width + 1, u, x, u, x, y + depth - 1, x - width + 1, y - 1);
    p.poly(c[1], x, u, x + width - 1, u, x + width - 1, y - 1, x, y + depth);
    p.poly(c[3], x - width, u, x, u - depth, x + width, u, x, u + depth);
    p.line(x - width, u, x, u + depth, c[4]);
    p.line(x, u + depth, x + width, u, c[2]);
  }
  function top(x: number, y: number, b: number, h: number, c: Ramp) {
    for (let j = 0; j < h; j++) {
      const a = Math.round(b * (1 - j / h));
      p.rect(x - a, y - j, 2 * a + 1, 1, c[j % 6 === 0 ? 0 : 1]);
      p.rect(x - a, y - j, a + Math.floor(a * 0.55), 1, c[j % 6 === 0 ? 1 : j % 6 === 5 ? 3 : 2]);
      if (j % 6 === 5) for (let i = -a; i < a; i += 6) p.line(x + i, y - j, x + i - 1, y - j + 4, c[1]);
    }
    p.line(x - b, y, x, y - h, c[4]);
    p.ball(x, y - h, 3, 4, gold);
  }
  function bush(x: number, y: number, a: number, b: number, c: Ramp) {
    p.oval(x, y, a, b, c[0]);
    for (let j = 0; j < 15; j++) {
      const u = x + rnd(Math.floor(a * 1.6)) - Math.floor(a * 0.8),
        v = y + Math.floor(b * 0.5) - Math.floor(j * b * 0.09);
      const k = Math.max(3, Math.floor(a * 0.42) + rnd(3)),
        l = Math.max(2, Math.floor(b * 0.45));
      p.oval(u, v, k, l, c[0]);
      p.oval(u, v - 2, k, l, c[j < 5 ? 1 : 2]);
      for (let i = 0; i < 12; i++) {
        const dx = u + rnd(k * 2) - k,
          dy = v - 1 - rnd(l + 1);
        p.line(dx, dy, dx + 2, dy - 1, c[j > 8 && i % 4 === 1 ? 4 : j < 4 ? 2 : 3], 1 + rnd(2));
      }
    }
  }
  function shard(x: number, y: number, b: number, h: number, c: Ramp) {
    p.poly(c[0], x, y, x - b, y - h * 0.52, x - 1, y - h, x + b, y - h * 0.5);
    p.poly(c[2], x, y, x - b + 1, y - h * 0.52, x - 1, y - h);
    p.poly(c[3], x, y - h, x + b, y - h * 0.5, x, y - h * 0.35, x - b, y - h * 0.52);
    p.line(x - b, y - h * 0.52, x, y - h, c[4]);
    p.line(x, y - h * 0.35, x + b, y - h * 0.5, c[2]);
  }
  function dial(x: number, y: number, b: number) {
    p.ball(x, y, b, b, gold);
    p.oval(x, y, b - 3, b - 3, ink[0]);
    for (let j = 0; j < 12; j++) p.rect(x + Math.sin(j * 0.524) * (b - 6), y + Math.cos(j * 0.524) * (b - 6), 2, 2, G);
    // Stopped at 5:59.
    p.line(x, y, x - 1, y - b + 5, G, 2);
    p.line(x, y, x, y + Math.round(b * 0.5), gold[3], 2);
    p.ball(x, y, 2, 2, red);
  }
  function arch(x: number, y: number, b: number, h: number) {
    p.rect(x - b, y - h, 2 * b + 1, h, w[0]);
    p.oval(x, y - h, b, b, w[0]);
    p.rect(x - b + 2, y - h + 1, 2 * b - 3, h - 2, m[3]);
    p.oval(x, y - h, b - 2, b - 2, m[4]);
    p.rect(x - 1, y - h - b + 1, 2, h + b, w[1]);
    p.rect(x - b, y - h + 1, b * 2, 2, w[1]);
  }
  function mill(broken: boolean, clock: boolean) {
    const h = clock ? 112 : 78;
    p.oval(0, -11, 31, 12, w[0]);
    p.poly(s[1], -30, -11, -19, -h, 19, -h, 30, -11, 4, -1);
    p.poly(s[3], -29, -11, -18, -h, 6, -h, 10, -5, 0, -2);
    for (let j = 0; j < 60; j++) p.rect(rnd(37) - 18, -rnd(h - 18) - 14, 3 + rnd(5), 2, s[2]);
    for (const j of [-1, 1]) {
      p.line(17 * j, -h, 27 * j, -14, w[0], 4);
      p.line(17 * j, -h, 27 * j, -14, w[2], 2);
    }
    for (let j = 0; j < 3; j++) {
      const v = -h + j * 6;
      p.rect(-23, v, 48, 4, w[0]);
      p.rect(-23, v + 1, 44, 2, w[2]);
    }
    arch(-6, -5, 9, 21);
    arch(14, -28, 5, 9);
    if (!broken) top(0, -h - 2, 29, clock ? 39 : 33, night ? blue : red);
    else {
      for (let j = -2; j <= 2; j++) post(j * 8, -h, 3, 5 + rnd(16), w);
      if (on) shard(1, -h, 9, 33, ice);
    }
    if (clock) {
      dial(0, -h + 26, 20);
      arch(0, -40, 7, 14);
      return;
    }
    for (let j = 0; j < (broken ? 3 : 4); j++) {
      const a = (j * Math.PI) / 2 + (f * Math.PI) / 24 + 0.27;
      const pt = (d: number, b: number): [number, number] => [
        Math.round(d * Math.cos(a) - b * Math.sin(a)),
        Math.round(-h + 8 + d * Math.sin(a) + b * Math.cos(a)),
      ];
      const len = broken ? 26 + rnd(27) : 58;
      p.poly(broken ? blue[1] : G, ...pt(15, 0), ...pt(len, 0), ...pt(len, -13), ...pt(17, -9));
      for (let k = 17; k < len; k += 7) p.line(...pt(k, 0), ...pt(k, -10), w[2], 2);
      p.line(...pt(0, 0), ...pt(len, 0), w[0], 4);
      p.line(...pt(0, 0), ...pt(len, 0), wood[3], 2);
      p.line(...pt(17, -9), ...pt(len, -13), w[1], 2);
    }
    gear(p, 0, -h + 8, 9, on ? gold : iron, f);
  }
  switch (id) {
    case 'windmill':
    case 'wreckedWindmill':
    case 'clocktower':
      mill(id === 'wreckedWindmill', id === 'clocktower');
      break;
    case 'treeOak':
    case 'treeGlow':
    case 'treePine':
    case 'deadTree':
    case 'canopyTrunk':
    case 'starbarkTrunk': {
      const big = id.endsWith('Trunk'),
        pine = id === 'treePine',
        dead = id === 'deadTree',
        glow = id === 'treeGlow' || id === 'starbarkTrunk';
      const bark = glow ? blue : w,
        leaves = glow ? teal : r;
      const b = big ? 20 : 9;
      for (let j = -2; j <= 2; j++) {
        p.poly(bark[1], j * 3, -36, j * b * 1.5, -4, j * b, -2, 0, -6);
        p.line(j * 3, -30, j * b * 1.5, -5, bark[2], 3);
      }
      post(0, -5, b, big ? 83 : 53, bark);
      for (let i = 0; i < 18; i++) {
        const x = rnd(b * 2) - b;
        p.line(x, -15 - rnd(10), x + 2, -35 - rnd(20), bark[rnd(3)]!, 1 + rnd(2));
      }
      if (!pine)
        for (const j of [-1, 1]) {
          p.line(0, -25, j * 25, -50, bark[1], 6);
          p.line(0, -28, j * 25, -52, bark[2], 2);
          p.line(j * 24, -48, j * 25, -67, bark[1], 3);
          p.line(j * 24, -48, j * 37, -55, bark[2], 2);
        }
      if (dead) break;
      if (pine) {
        for (let j = 0; j < 4; j++) {
          const y = -27 - j * 18,
            b = 33 - j * 5;
          for (let k = 0; k < 8; k++) {
            const x = k % 2 === 0 ? b - (k >> 1) * 9 : -b + (k >> 1) * 9;
            p.poly(leaves[0], 0, y - 37, x - 7, y - 3, x, y + 3, x + 7, y - 3);
            p.poly(leaves[x < 3 ? 2 : 1], 0, y - 38, x - 6, y - 5, x, y, x + 5, y - 5);
            p.line(0, y - 36, x - 6, y - 6, leaves[3]);
            for (let n = 0; n < 6; n++) {
              const u = x + rnd(7) - 4,
                v = y - rnd(7) - 3;
              p.line(u, v, u + 2, v - 2, leaves[x < 0 && n === 0 ? 4 : 3]);
            }
          }
        }
      } else {
        const y = big ? -83 : -55;
        bush(3, y + 1, big ? 47 : 32, 20, leaves);
        bush(-22, y - 10, 20, 16, leaves);
        bush(19, y - 15, 22, 19, leaves);
        bush(-3, y - 32, 26, 21, leaves);
        for (let i = 0; i < 16; i++) {
          const u = rnd(67) - 33,
            v = y + rnd(43) - 32;
          if (glow) p.star(u, v, 2, ice[3]);
          else if (!night && i % 2 === 1) {
            p.ball(u, v, 2, 3, red);
            p.dot(u, v - 3, wood[0]);
          }
        }
      }
      break;
    }
    case 'bush':
      bush(0, -9, 16, 9, r);
      break;
    case 'reeds':
    case 'flowerBed':
    case 'seedPlot':
    case 'seedSprout': {
      p.oval(0, -5, 20, 5, w[1]);
      for (let j = 0; j < 30; j++) {
        const x = rnd(36) - 18,
          y = -rnd(7) - 3;
        p.rect(x, y, 3, 1, w[3]);
        if (id.startsWith('seed')) continue;
        const h = id === 'reeds' ? rnd(16) + 9 : rnd(6) + 3;
        p.line(x, y, x + 3, y - h, r[2 + rnd(2)]!, 2);
        if (j % 2 === 0)
          p.ball(x + 3, y - h, 2, id === 'reeds' ? 3 : 2, id === 'reeds' ? wood : [red, plum, gold][j % 3]!);
      }
      if (id === 'seedSprout') {
        p.rect(-1, -21, 3, 16, r[3]);
        p.ball(-5, -20, 6, 5, leaf);
        p.ball(6, -23, 6, 5, leaf);
      } else if (id === 'seedPlot') p.star(0, -9, 3);
      break;
    }
    case 'rock':
      p.ball(-4, -10, 14, 10, s);
      p.ball(9, -7, 8, 7, s);
      p.ball(-15, -4, 6, 4, s);
      break;
    case 'mushroomSpring':
    case 'giantMushroom': {
      const small = id === 'mushroomSpring',
        b = small ? 19 : 35,
        y = small ? -12 + tick : -43;
      post(0, -1, b >> 2, -y, stone);
      p.oval(0, y, b, Math.floor(b * 0.28), wood[1]);
      p.oval(0, y - 2, b, Math.floor(b * 0.28), G);
      p.ball(0, y - 6, b, b >> 1, small ? red : plum);
      for (let j = -1; j <= 1; j++) p.oval(j * b * 0.7, y - 6 - (j === 0 ? b * 0.28 : 0), b >> 3, b >> 3, G);
      if (small) for (let j = -1; j <= 1; j += 2) p.line(j * 6, y - 5, 0, y - 9, W, 2);
      break;
    }
    case 'barrel':
    case 'well':
    case 'timeWell':
    case 'campfire': {
      const b = id === 'barrel' ? 12 : 21,
        h = id === 'barrel' ? 22 : id === 'campfire' ? 6 : 13,
        c = id === 'barrel' ? wood : s;
      p.oval(0, -7, b, 6, c[0]);
      post(0, -6, b, h, c);
      for (let j = 0; j < 2; j++) {
        const y = -5 - j * (h - 2);
        p.oval(0, y - 4, b + 1, 6, id === 'barrel' ? ink[1] : c[1]);
        p.oval(0, y - 6, b + 1, 6, id === 'barrel' ? iron[2] : c[3]);
      }
      p.oval(0, -9 - h, b - 3, 5, id === 'barrel' ? wood[2] : K);
      if (id === 'barrel') {
        for (let j = -11; j <= 11; j++) {
          const offset = Math.round(Math.sqrt(144 - j * j) * 0.45);
          p.rect(j, -25 + offset, 1, 18, j % 4 === 0 ? wood[0] : j < 0 ? wood[3] : wood[2]);
          for (const y of [-23, -11]) {
            p.rect(j, y + offset, 1, 3, iron[0]);
            p.dot(j, y + offset, j < 2 ? iron[3] : iron[2]);
          }
        }
        p.line(-7, -31, 7, -31, wood[1]);
        p.line(-7, -28, 7, -28, wood[1]);
      }
      if (id === 'well') {
        for (const j of [-15, 15]) post(j, -20, 2, 21, w);
        top(0, -39, 23, 13, red);
      }
      if (id === 'timeWell') {
        p.oval(0, -h - 8, 16, 4, blue[2]);
        p.oval(0, -h - 8, 12 + tick, 3, ice[3]);
        p.oval(0, -h - 8, 7 + tick, 2, plum[1]);
        for (let j = 0; j < 6; j++) p.star(rnd(31) - 15, -25 - ((f * 2 + j * 7) % 26), 1 + (j % 2), G);
        shard(0, -26 + tick, 6, 20, ice);
      }
      if (id === 'campfire')
        for (let j = 0; j < 8; j++) {
          const x = rnd(22) - 11;
          p.poly(j < 4 ? red[2] : gold[3], x - 6, -12, x + tick, -22 - rnd(19) - tick, x + 5, -11);
        }
      break;
    }
    case 'crate':
      slab(0, -10, 20, 20, wood);
      for (const j of [-1, 1]) {
        p.line(j * 18, -28, 0, -3, w[0], 3);
        p.line(j * 18, -28, 0, -3, w[3], 2);
        p.line(0, -20, j * 18, -11, w[3], 2);
      }
      break;
    case 'chest':
    case 'open': {
      const open = id === 'open';
      post(0, -4, 14, open ? 24 : 14, wood);
      p.rect(-13, -15, 27, 13, red[1]);
      p.rect(-13, -16, 27, 3, gold[3]);
      if (open) p.oval(0, -16, 13, 4, K);
      else {
        p.oval(0, -18, 14, 5, red[2]);
        p.rect(-13, -20, 27, 2, red[3]);
      }
      for (const x of [-11, 9]) p.rect(x, open ? -26 : -20, 3, open ? 23 : 18, gold[2]);
      p.ball(0, -12, 4, 4, gold);
      p.rect(-1, -13, 2, 4, K);
      break;
    }
    case 'hut':
      slab(0, -17, 35, 37, s);
      arch(-12, -11, 8, 18);
      arch(13, -17, 5, 9);
      top(0, -40, 41, 49, wild ? leaf : gold);
      break;
    case 'haystack':
      for (let j = 0; j < 4; j++) p.ball(0, -7 - j * 6, 22 - j * 4, 7, gold);
      for (let j = 0; j < 60; j++) {
        const x = rnd(32) - 16;
        p.line(x, -rnd(15) - 8, x * 1.3, -4, gold[2 + rnd(3)]!);
      }
      break;
    case 'log':
      p.line(-21, -18, 8, -15, w[0], 15);
      p.line(-20, -17, 8, -14, w[2], 9);
      p.line(-20, -16, 8, -13, w[3], 2);
      p.ball(15, -8, 7, 8, wood);
      break;
    case 'saveBench':
    case 'fence':
    case 'stall': {
      const stall = id === 'stall',
        bench = id === 'saveBench';
      for (const x of [-21, 21]) post(x, !stall && !bench ? -12 + Math.round(x * 0.5) : -2, 3, stall ? 46 : 22, wood);
      if (stall || bench)
        for (const y of [-20, -13]) {
          p.rect(-24, y, 49, 5, w[1]);
          p.rect(-24, y, 49, 2, w[3]);
        }
      if (bench) {
        p.rect(-24, -11, 49, 6, wood[2]);
        p.rect(-24, -11, 49, 3, wood[3]);
        p.rect(-24, -6, 49, 2, wood[0]);
        for (const x of [-21, 21]) {
          p.rect(x - 2, -16, 5, 15, wood[0]);
          p.rect(x - 2, -16, 2, 13, gold[2]);
          p.ball(x, -23, 3, 3, gold);
        }
        p.rect(-21, -22, 43, 8, wood[1]);
        p.rect(-20, -21, 41, 5, red[1]);
        p.rect(-19, -20, 39, 2, red[2]);
        p.star(0, -19, 4);
      }
      if (!bench && !stall) {
        for (let x = -25; x <= 25; x++)
          for (const y of [-20, -12]) {
            const v = y + Math.round(x * 0.5);
            p.rect(x, v, 1, 5, w[0]);
            p.rect(x, v, 1, 3, w[2]);
            p.dot(x, v, w[4]);
          }
      }
      if (stall) {
        p.rect(-26, -21, 53, 19, w[1]);
        for (let i = -3; i <= 3; i++) {
          const x = i * 8,
            c = i % 2 ? red : gold;
          p.rect(x - 4, -51, 8, 16, c[2]);
          p.rect(x - 4, -46, 8, 9, i % 2 ? red[2] : G);
          p.oval(x, -35, 4, 4, i % 2 ? red[1] : gold[3]);
          p.ball(x, -22, 4, 4, i % 3 ? leaf : red);
          p.rect(x - 4, -17, 7, 13, w[2]);
        }
      }
      break;
    }
    case 'scarecrow':
      post(0, -2, 2, 40, w);
      p.rect(-19, -30, 39, 4, w[2]);
      p.poly(red[2], -8, -31, 8, -31, 11, -12, 0, -16, -10, -12);
      p.ball(0, -37, 10, 9, wood);
      p.ball(0, -43, 15, 3, gold);
      p.ball(-1, -46, 8, 5, gold);
      p.rect(-5, -38, 2, 3, K);
      p.rect(4, -38, 2, 3, K);
      p.star(0, -23, 3);
      break;
    case 'lampPost':
    case 'antenna':
      post(0, -2, 5, 8, s);
      post(0, -8, 2, 38, w);
      p.ball(0, -50, 8, 10, id === 'antenna' ? ice : gold);
      p.rect(-5, -54, 10, 10, id === 'antenna' ? ice[3] : G);
      top(0, -56, 10, 8, ink);
      break;
    case 'signpost':
    case 'banner':
    case 'holoSign': {
      const banner = id === 'banner',
        c = banner ? red : id === 'holoSign' ? ice : wood;
      post(0, -1, 2, banner ? 54 : 26, w);
      p.rect(-14, banner ? -51 : -24, 29, banner ? 32 : 13, c[1]);
      p.rect(-14, banner ? -51 : -24, 29, 2, c[3]);
      if (banner) {
        p.poly(red[2], -14, -49, 14, -49, 14, -13, 0, -20, -14, -13);
        p.star(0, -35, 7);
      } else {
        p.rect(-8, -19, 16, 2, c[4]);
        p.poly(c[4], 4, -22, 10, -18, 4, -14);
      }
      break;
    }
    case 'runeWaterfall':
      for (let i = -38; i < 38; i += 2) {
        p.rect(i, -88, 2, 86, ice[1 + rnd(2)]!);
        p.rect(i, -86 + ((rnd(65) + f * 6) % 68), 2, 14, rnd(5) ? ice[3] : W);
      }
      for (let j = 0; j < 18; j++) p.oval(rnd(77) - 38, -6 + rnd(4), 7, 3 + rnd(3), j % 3 ? ice[3] : W);
      break;
    case 'crystal':
    case 'crystalConduit':
    case 'conduitRelay':
    case 'relicShrine': {
      const c = on || id === 'crystal' ? ice : stone;
      slab(0, -9, 18, 9, s);
      if (id === 'relicShrine') {
        post(0, -13, 10, 31, s);
        slab(0, -42, 17, 6, gold);
        shard(0, -49, 9, 27, plum);
        p.star(0, -65, 4);
      } else {
        shard(-10, -13, 7, 23, c);
        shard(10, -12, 6, 30, c);
        shard(0, -10, 9, id === 'conduitRelay' ? 57 : 40, c);
        if (on) p.star(-3, -36, 3 + tick, W);
      }
      break;
    }
    case 'chronoBarrier':
    case 'astralGate': {
      const b = id === 'astralGate' ? 46 : 30;
      for (const j of [-1, 1]) {
        post(j * b, -2, 6, 65, s);
        shard(j * b, -65, 8, 26, ice);
      }
      for (let i = -b; i <= b; i += 4) {
        const y = -Math.round(Math.sqrt(b * b - i * i)) - 62;
        p.ball(i, y, 4, 5, gold);
        if (id === 'chronoBarrier') p.line(i, y, i, -3, ice[((f + i + b) % 3) + 1]!);
      }
      dial(0, -b - 62, 13);
      break;
    }
    case 'orrery':
    case 'giantPendulum': {
      const pend = id === 'giantPendulum';
      if (pend) {
        const x = tick * 12;
        p.line(0, -142, x, -36, gold[1], 5);
        p.line(0, -142, x, -36, G, 2);
        dial(x, -30, 27);
      } else {
        post(0, -3, 8, 40, s);
        p.ball(0, -46, 15, 16, gold);
        for (let j = 0; j < 3; j++) {
          const a = j * 2 + f * 0.52;
          p.ball(Math.round(30 * Math.cos(a)), Math.round(-46 + 19 * Math.sin(a)), 7, 7, [leaf, ice, red][j]!);
        }
      }
      break;
    }
    default: {
      const h = id === 'pillar' ? 67 : id === 'brokenPillar' ? 23 : 41,
        c = id === 'totem' ? wood : s;
      slab(0, -9, 18, 8, c);
      post(0, -14, 11, h, c);
      if (id === 'statue') {
        p.ball(0, -60, 12, 13, s);
        p.line(-14, -55, -9, -19, s[3], 6);
        p.ball(12, -41, 8, 11, gold);
      }
      if (id === 'pillar') slab(0, -78, 16, 9, s);
      if (id === 'runeStone' || id === 'totem')
        for (const j of [-1, 1]) {
          p.line(0, -45, j * 7, -34, m[4], 2);
          p.line(0, -23, j * 7, -34, m[3], 2);
        }
    }
  }
  return p.bake(night ? 0xff391720 : 0xff35202a);
}
export function drawPropSprite(ctx: Ctx, id: PropId, era: EraId, x: number, y: number, scale: number, timeMs: number) {
  stamp(ctx, prop(id, era, timeMs), x, y, scale);
}
