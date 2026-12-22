import type { AnimName, DrawHeroSprite, Facing } from '../types';
import {
  Paint,
  blue,
  cached,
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
  stamp,
  teal,
  W,
  wood,
  type Ramp,
} from './pixel';
import { beast, motion } from './beasts';
export const outfits: Record<string, [Ramp, Ramp, Ramp]> = {
  vesper: [hair, blue, gold],
  lyra: [teal, plum, ice],
  mayorOdile: [iron, red, gold],
  tinkerBram: [wood, teal, gold],
  bakerNoll: [gold, iron, red],
  childWren: [hair, moss, red],
  keeperSol: [ink, plum, gold],
  farmerHesk: [gold, leaf, wood],
  druidMoss: [iron, moss, leaf],
  smithEda: [red, ink, gold],
  scribeIlo: [ink, blue, teal],
  hologramAda: [ice, blue, ice],
  pilgrimVey: [wood, plum, red],
};
function person(p: Paint, id: string, anim: AnimName, f: number, dir: string) {
  const [h, c, a] = outfits[id] ?? outfits.vesper!,
    v = id === 'vesper',
    l = id === 'lyra',
    robe = l || ['druidMoss', 'pilgrimVey', 'mayorOdile', 'hologramAda'].includes(id);
  const side = dir === 'e',
    back = dir.startsWith('n'),
    diag = dir.length > 1,
    b = side ? 3 : diag ? 2 : 0;
  const { lean, bob, hand, walk, cycle, wind, guard, hit } = motion(anim, f);
  const pants = v ? blue : ink;
  if (l) {
    p.poly(h[0], -9, -34, -13, -14, -19, -8, -9, -6, 6, -14, 8, -30);
    p.poly(h[2], -8, -34, -12, -14, -17, -9, -9, -11, 3, -24);
    p.line(-8, -29, -13, -13, h[3], 2);
  }
  for (const s of [1, -1]) {
    const d = walk ? s * cycle : 0,
      x = s * (side ? 1 : 4) + d * 4 + (hit ? s * 2 : 0),
      y = anim === 'jump' ? (s === 1 ? -6 : -1) : Math.min(0, d * 3);
    p.line(lean + s * 3 - 2, -12 + bob, x - 2, y - 4, pants[1], 5);
    p.line(x - 1, y - 8, x - 1, y - 4, pants[3], 2);
    p.rect(x - 3, y - 5, 6, 6, K);
    p.rect(x - 3, y - 4, 6, 3, wood[1]);
    p.rect(x - 3, y - 5, 6, 1, a[2]);
    p.rect(x - 3, y - 2, 7, 3, K);
    p.rect(x - 2, y - 2, 5, 2, wood[2]);
    p.rect(x - 2, y - 2, 2, 1, wood[3]);
  }
  p.x += lean;
  p.y += bob;
  if (v) {
    p.poly(red[1], -4, -24, -13, -22, -20, -25 + cycle, -17, -20 + cycle, -24, -18 + cycle, -13, -16, -4, -19);
    p.poly(gold[2], -4, -24, -14, -21, -20, -24 + cycle, -16, -20, -21, -18 + cycle, -13, -18, -4, -21);
    p.line(-13, -21, -6, -23, G);
  }
  const arm = (s: number) => {
    const x = s * (side ? 5 : 8) + (hit ? (s === 1 ? 2 : 7) : guard ? 4 : wind ? -3 : 0),
      y = -14 + (s === -1 ? hand : walk ? -hand : hit ? -6 : 0);
    p.line(s * 5 - 3, -21, x - 3, y - 3, c[0], 6);
    p.line(s * 5 - 2, -21, x - 2, y - 3, c[2], 4);
    p.ball(s * 6, -20, 3, 3, c);
    p.rect(x - 3, y - 3, 6, 2, a[3]);
    p.ball(x, y, 3, 3, v ? wood : face);
    if (s === -1 && v) {
      const u = x + (hit ? 25 : guard ? 17 : wind ? -6 : -13),
        t = y + (hit ? -2 : guard ? -17 : wind ? -23 : anim === 'victory' ? -18 : 11);
      p.line(x - 1, y - 1, u - 1, t - 1, blue[0], 4);
      p.line(x - 1, y - 1, u - 1, t - 1, ice[2], 3);
      p.line(x - 1, y - 1, u - 1, t - 1, W, 2);
      const sx = x + Math.round((u - x) * 0.18),
        sy = y + Math.round((t - y) * 0.18),
        dx = Math.round((t - y) / 4),
        dy = Math.round((x - u) / 4);
      p.line(sx - dx, sy + dy, sx + dx, sy - dy, gold[1], 3);
      p.line(sx - dx, sy + dy, sx + dx, sy - dy, gold[3], 2);
      p.ball(sx, sy, 2, 2, red);
    }
    if (s === -1 && l) {
      const j = x - 5;
      p.line(x + 1, y + 9, j, y - 12, wood[0], 3);
      p.line(x + 1, y + 9, j, y - 12, gold[3]);
      for (let i = -3; i < 4; i += 2) p.line(j + i, y - 20, j + i, y - 12, ice[3]);
      for (const s of [-1, 1]) {
        p.line(j, y - 11, j + s * 6, y - 15, gold[2], 2);
        p.line(j + s * 6, y - 15, j + s * 5, y - 22, G, 2);
      }
      p.star(j, y - 21, 3, ice[3]);
    }
  };
  arm(1);
  const skirt = robe ? -4 : -8;
  p.poly(c[0], -6, -23, 5, -23, robe ? 10 : 8, skirt, 0, skirt + 2, -10, skirt);
  p.poly(c[2], -6, -23, 2, -23, 5, skirt, -8, skirt);
  p.poly(c[3], -4, -21, -1, -21, -4, skirt, -7, skirt);
  p.line(-8, skirt, 5, skirt, a[2]);
  p.line(b, -21, b + 1, skirt, a[3]);
  p.rect(-6, -14, 13, 3, wood[0]);
  p.rect(-6, -14, 12, 1, wood[2]);
  p.rect(b - 2, -15, 4, 4, gold[3]);
  p.rect(b - 1, -14, 2, 2, c[1]);
  p.oval(0, -23, 8, 4, a[1]);
  p.oval(-1, -24, 8, 3, a[2]);
  p.line(-6, -23, 0, -22, a[3], 2);
  p.line(0, -22, 6, -24, G);
  p.x += side ? 1 : diag ? 1 : 0;
  const skin = id === 'hologramAda' ? ice : face;
  p.oval(0, -33, 10, 10, h[0]);
  p.oval(-1, -34, 9, 9, h[2]);
  if (!back) {
    p.oval(b, -31, 8, 7, skin[1]);
    p.oval(b, -31, 8, 6, skin[3]);
    p.rect(b - 4, -27, 7, 2, skin[4]);
    for (const s of [-1, 1]) {
      if (side && s < 0) continue;
      const x = b + s * 4 + (diag ? 1 : 0);
      p.rect(x - 2, -33, 4, 5, skin[4]);
      p.rect(x - 1, -33, 3, 5, K);
      p.rect(x, -31, 1, 2, l ? ice[2] : wood[2]);
      p.dot(x - 1, -33, W);
      p.line(x - 2, -34 - s, x + 1, -34 + s, h[0]);
      p.rect(x - 2, -28, 2, 1, skin[2]);
    }
    if (anim === 'hurt' || anim === 'victory') p.rect(b, -27, 3, 2, hair[1]);
    p.ball(b - 8, -30, 2, 2, skin);
    p.dot(b - 8, -28, G);
  }
  p.poly(h[1], -10, -36, -7, -41, 4, -42, 10, -36, 9, -32, 5, -35, 3, -31, 1, -35, -4, -31, -6, -27, -9, -31);
  p.poly(h[3], -10, -36, -6, -41, 3, -42, 8, -38, 3, -39, 0, -35, 0, -38, -5, -34, -6, -31, -7, -36);
  if (v) {
    p.poly(
      h[1],
      -8,
      -31,
      -14,
      -31,
      -10,
      -36,
      -14,
      -40,
      -7,
      -40,
      -10,
      -45,
      -3,
      -43,
      0,
      -47,
      2,
      -43,
      10,
      -44,
      6,
      -40,
      12,
      -37,
      7,
      -35,
      2,
      -38,
      -7,
      -35,
    );
    p.poly(h[2], -11, -38, -5, -39, -8, -43, -2, -41, 0, -45, 1, -41, 8, -43, 3, -39, 9, -37, 0, -38, -7, -33);
    p.line(-8, -38, -4, -39, h[4]);
    p.line(-4, -38, -1, -40, h[3], 2);
  }
  if (back || side) {
    if (back && diag) p.ball(8, -30, 3, 4, skin);
    p.oval(side ? -4 : 0, -33, side ? 6 : 10, 8, h[1]);
    p.oval(side ? -5 : -1, -35, side ? 5 : 9, 6, h[2]);
    p.line(-8, -36, -4, -38, h[3], 2);
    if (back && diag) {
      p.line(8, -32, 9, -28, skin[3], 2);
      p.line(7, -32, 7, -26, h[0]);
    }
    if (back && v) {
      p.line(-3, -37, 3, -39, h[3]);
      p.line(0, -31, 5, -34, h[1]);
    }
    for (let i = -8; i < (side ? 0 : 8); i += 4) p.poly(h[1], i, -33, i + 4, -31, i, -24);
  }
  if (l) {
    p.line(-10, -37, -5, -34, gold[2]);
    p.star(-8, -34, 2);
    p.line(-9, -31, -9, -26, ice[3]);
  }
  if (id === 'tinkerBram' || id === 'smithEda')
    for (const x of [-4, 4]) {
      p.ball(x, -38, 4, 3, gold);
      p.ball(x, -38, 3, 2, teal);
    }
  if (id === 'druidMoss' || id === 'keeperSol' || id === 'pilgrimVey') {
    p.poly(c[1], -12, -36, -6, -45, 5, -49, 11, -36, 1, -39);
    p.line(-11, -36, 5, -46, c[3], 2);
    p.star(3, -39, 2);
    if (!back && id === 'druidMoss') p.poly(iron[3], -7, -28, 0, -26, 7, -28, 1, -17);
  }
  if (['farmerHesk', 'mayorOdile', 'bakerNoll'].includes(id)) {
    const r = id === 'bakerNoll' ? iron : a;
    p.ball(0, -38, 13, 3, r);
    p.ball(-1, -42, 8, 5, r);
    p.rect(-9, -40, 18, 2, c[1]);
  }
  arm(-1);
}
function gearBack(p: Paint, x: number) {
  p.ball(x, -26, 5, 4, wood);
  p.rect(x - 3, -27, 7, 2, K);
}
function robot(p: Paint, anim: AnimName, f: number, dir: string, drone: boolean) {
  const { lean, bob, walk, hand, cycle, hit } = motion(anim, f),
    back = dir.startsWith('n');
  const r = drone ? iron : gold;
  if (!drone)
    for (const s of [-1, 1]) {
      const x = 5 * s + (walk ? 4 * s * cycle : 0),
        y = walk ? Math.min(0, cycle * s * 3) : 0;
      p.rect(x - 2, y - 11, 5, 10, ink[1]);
      p.ball(x, y - 3, 5, 3, r);
    }
  p.x += lean;
  p.y += bob - (drone ? 6 + cycle : 0);
  p.ball(0, -13, 8, 8, r);
  p.ball(1, -13, 5, 5, ink);
  p.ball(1, -13, 3, 3, ice);
  for (const s of [1, -1]) {
    const x = s * 10 + (hit ? 6 : 0),
      y = -13 + (s === 1 ? 0 : hand);
    p.line(s * 6, -19, x, y, ink[1], 4);
    p.ball(x, y, 4, 4, r);
    if (!drone && s < 0) {
      const u = x + (hit ? 20 : -7),
        v = y + (hit ? -5 : -15);
      p.line(x, y + 3, u, v, iron[0], 4);
      p.line(x, y + 3, u, v, iron[3], 2);
      p.ball(u, v, 6, 6, iron);
      p.rect(u - 2, v - 7, 5, 8, 0);
      p.line(u - 2, v + 1, u + 2, v + 1, W);
    }
  }
  p.ball(0, -26, 11, 9, r);
  p.rect(-11, -31, 22, 2, r[1]);
  p.rect(-10, -31, 17, 1, r[4]);
  if (!back) {
    const x = dir === 'e' ? 5 : dir === 'se' ? 2 : 0;
    p.oval(x, -25, dir === 'e' ? 5 : 9, 5, K);
    for (const i of dir === 'e' ? [2] : [-4, 4]) {
      p.rect(x + i - 1, -27, 3, 5, ice[3]);
      p.rect(x + i - 1, -27, 2, 2, W);
    }
    p.rect(x - 2, -22, 4, 1, teal[2]);
  }
  if (back) {
    gearBack(p, dir === 'ne' ? 4 : 0);
  }
  p.line(-9, -30, -12, -41, gold[1], 3);
  for (const s of [-1, 1]) {
    p.ball(-11 + s * (3 + cycle), -40, 4, 4, gold);
    p.oval(-11 + s * (3 + cycle), -40, 1, 1, 0);
  }
}
export function sprite(id: string, anim: AnimName, facing: Facing, time: number) {
  const dir = (facing || 's').replace('w', 'e'),
    f = Math.floor(time / (anim === 'idle' ? 210 : 95)) & 3;
  const boss = ['cinderhorn', 'aethelgard', 'kronovore'].includes(id),
    human = Object.hasOwn(outfits, id);
  return cached('s' + id + anim + (human || id === 'pip' ? dir : '') + f, () => {
    const p = boss ? new Paint(144, 128) : new Paint(80, 72);
    if (human) person(p, id, anim, f, dir);
    else if (id === 'pip' || id === 'droneQ') robot(p, anim, f, dir, id === 'droneQ');
    else beast(p, id, anim, f);
    if (anim === 'charge' || anim === 'cast' || anim === 'parry') {
      const high = boss ? 80 : 30,
        r = anim === 'parry' ? gold : ice;
      for (let i = 0; i < 3; i++)
        p.star((i - 1) * (boss ? 38 : 14), -high - ((i * 7 + f * 5) % 19), 1 + ((i + f) % 3), r[3]);
    }
    if (anim === 'hurt' && f % 2 === 0) {
      for (let i = 0; i < p.data.length; i++)
        if (p.data[i] && p.data[i] !== K) {
          const px = p.data[i]!;
          p.data[i] = 0xff000000 | (((px & 0xfefefe) >>> 1) + 0x554478);
        }
    }
    const img = p.bake();
    if (anim !== 'ko') return img;
    const c = document.createElement('canvas');
    c.width = p.w;
    c.height = p.h;
    const ctx = c.getContext('2d')!;
    ctx.translate(p.w / 2, p.h - 2);
    ctx.imageSmoothingEnabled = false;
    ctx.rotate(-Math.PI / 2);
    ctx.scale(0.7, 0.8 + f * 0.02);
    ctx.drawImage(img, -p.w * 0.5 + (boss ? 30 : 12), -p.h + (boss ? 53 : 23));
    return c;
  });
}
export const drawHeroSprite: DrawHeroSprite = (c, id, a, x, y, s, t) => stamp(c, sprite(id, a, 'se', t), x, y, s);
