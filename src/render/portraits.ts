import type { DrawPortrait, DrawIcon } from '../types';
import {
  Paint,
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
  teal,
  W,
  wood,
  blue,
  type Ramp,
} from './pixel';
import { outfits } from './sprites';
import { gear } from './beasts';
export const drawPortrait: DrawPortrait = (ctx, id, mood, size, t, talking) => {
  const blink = t % 3600 > 3450,
    open = talking && Math.floor(t / 96) % 2 === 0;
  const img = cached('p' + id + mood + blink + open, () => {
    const p = new Paint(64, 64, 31, 0);
    const happy = mood === 'happy',
      angry = mood === 'angry',
      sad = mood === 'sad',
      sur = mood === 'surprised',
      det = mood === 'determined';
    const [h, c, a] = Object.hasOwn(outfits, id) ? outfits[id]! : outfits.vesper!,
      skin = id === 'hologramAda' ? ice : face;
    const boss = ['kronovore', 'aethelgard', 'cinderhorn'].includes(id),
      cat = id === 'cat',
      machine = id === 'pip' || id === 'droneQ';
    if (id === 'narrator') {
      gear(p, 0, 31, 26, gold);
      p.oval(0, 31, 18, 18, blue[0]);
      const light = angry ? red : sad ? blue : happy ? gold : det ? teal : sur ? plum : ice;
      p.star(0, 31, sur ? 16 : happy ? 15 : 13, light[3]);
      p.oval(0, 31, 11, 11, light[2]);
      p.oval(0, 31, 10, 10, light[4]);
      p.oval(0, 31, 9, 9, blue[0]);
      if (blink) p.line(-4, 30, 4, 30, G);
      else for (const x of [-3, 3]) p.rect(x, 28, 2, sur ? 5 : 3, G);
      p.oval(0, 34, 2, open ? 2 : 0, light[4]);
      p.star(-15, 13, 4);
      return p.bake();
    }
    if (boss || machine || cat) {
      const r = cat
        ? wood
        : id === 'pip'
          ? gold
          : id === 'kronovore'
            ? blue
            : id === 'cinderhorn'
              ? red
              : id === 'aethelgard'
                ? moss
                : iron;
      if (machine) {
        p.line(-9, 20, -13, 8, gold[2], 4);
        for (const i of [-18, -7]) {
          p.ball(i, 8, 7, 7, gold);
          p.oval(i, 8, 3, 3, 0);
        }
      }
      p.ball(0, 66, 29, 17, r);
      p.ball(0, 54, 22, 8, gold);
      for (const s of [-1, 1]) {
        if (!machine) {
          p.poly(r[1], s * 9, 22, s * 29, 2, s * 26, 33, s * 14, 39);
          p.poly(cat ? face[2] : gold[3], s * 15, 22, s * 28, 5, s * 21, 29);
        }
        p.ball(s * 24, 35, 6, 9, iron);
      }
      p.ball(0, 34, 25, 22, r);
      if (!cat) {
        p.oval(1, 36, 21, 14, K);
        p.line(-22, 28, -12, 23, r[4], 2);
      }
      if (id === 'aethelgard') {
        for (const s of [-1, 1]) {
          p.line(15 * s, 28, 28 * s, 3, gold[2], 3);
          p.ball(22 * s, 14, 7, 6, leaf);
          p.ball(28 * s, 22, 5, 4, moss);
        }
      }
      if (boss) {
        if (id !== 'cinderhorn') p.poly(gold[2], -18, 20, -18, 6, -6, 14, 0, 0, 6, 14, 18, 6, 17, 21, 0, 33);
        if (id === 'cinderhorn') {
          for (const s of [-1, 1]) {
            p.poly(gold[3], s * 9, 26, s * 25, 20, s * 30, 1, s * 29, 26, s * 16, 32);
          }
        } else {
          p.ball(0, 17, 6, 8, r);
          p.star(-2, 14, 3);
        }
      }
      for (const s of [-1, 1]) {
        const x = 1 + s * 10,
          col = cat ? K : angry || id === 'cinderhorn' ? red[3] : ice[3];
        if (blink || happy) p.line(x - 4, 36, x + 4, 35, col, 2);
        else {
          p.oval(x, 35, 4, sur ? 7 : 5, col);
          p.rect(x - 2, 31, 2, 3, W);
        }
        const dy = sad ? 3 : angry || boss || det ? -4 : 0;
        p.line(x - 6 * s, 29 - dy, x + 7 * s, 29 + dy, cat ? wood[0] : r[2], 3);
        if (cat) {
          p.oval(1 + s * 4, 44, 5, 4, G);
          p.line(s * 14, 43, s * 30, 40, G);
        }
      }
      if (sad || det) p.line(-4, 43, 5, det ? 43 : 46, r[1], 2);
      p.oval(1, 44, sur ? 2 : 4, open || sur ? 3 : 1, cat ? hair[0] : r[3]);
      if (id === 'cinderhorn') {
        p.oval(0, 49, 12, 6, wood[1]);
        for (const s of [-1, 1]) p.oval(s * 5, 49, 2, open ? 3 : 2, K);
      }
      return p.bake();
    }
    const long = ['lyra', 'mayorOdile', 'hologramAda', 'smithEda'].includes(id);
    p.oval(-2, 28, 24, 25, h[0]);
    if (long) {
      p.rect(-26, 26, 46, 36, h[1]);
      p.line(-22, 25, -26, 56, h[3], 4);
    }
    p.poly(c[0], -31, 64, -26, 54, -8, 46, 10, 46, 27, 54, 32, 64);
    p.poly(c[2], -30, 64, -24, 54, -12, 51, -2, 64);
    p.poly(c[3], -27, 63, -24, 56, -16, 54);
    p.line(20, 54, 27, 62, c[2], 4);
    p.rect(-6, 40, 17, 16, skin[1]);
    p.poly(skin[2], -5, 46, 10, 47, 5, 57);
    p.poly(a[1], -21, 44, -5, 48, 9, 54, 21, 48, 18, 58, 4, 65, -18, 56);
    p.poly(a[2], -19, 46, -4, 50, 11, 56, 19, 51, 16, 56, 4, 62, -17, 54);
    p.line(-15, 50, 4, 56, a[3], 3);
    p.line(-16, 49, -8, 51, a[4]);
    p.ball(5, 58, 5, 5, gold);
    p.ball(5, 58, 3, 3, c);
    p.oval(3, 30, 18, 19, skin[1]);
    p.poly(skin[2], -15, 19, 20, 18, 21, 37, 16, 45, 7, 51, -10, 42);
    p.poly(skin[3], -10, 23, 18, 19, 20, 36, 16, 44, 8, 49, -6, 41);
    p.poly(skin[4], -5, 27, 11, 26, 8, 39, 3, 44, -6, 39);
    p.ball(-14, 35, 4, 5, skin);
    p.line(-16, 34, -14, 37, skin[1], 2);
    for (const s of [-1, 1]) {
      const x = s === 1 ? 15 : 0,
        w = s === 1 ? 3 : 5,
        y = 32 + (sur ? -1 : 0);
      if (happy || blink) {
        p.line(x - w, 34, x, 32, K, 2);
        p.line(x, 32, x + w, 34, K, 2);
      } else {
        const iris = long ? teal : wood;
        p.oval(x, y, w, sur ? 6 : 4, W);
        p.oval(x + 1, y, sur ? 2 : 3, sur ? 4 : 5, K);
        p.rect(x, y + 1, 4, 3, iris[2]);
        p.rect(x + 1, y + 3, 2, 1, iris[4]);
        p.rect(x - 1, y - 3, 2, 2, W);
        p.line(x - w - 1, y - 4, x + w, y - 4, K, 2);
        p.line(x + 4 * s, y - 3, x + 6 * s, y - 6, K);
      }
      p.rect(x - 3, 38, 5, 1, skin[2]);
      const sl = sad ? 3 : angry ? -4 : det ? -3 : -1;
      p.line(x - 4 * s, 25 - sl - (sur ? 3 : 0), x + 5 * s, 25 + sl - (sur ? 3 : 0), h[0], 2);
    }
    p.line(9, 35, 10, 38, skin[2]);
    p.dot(9, 39, skin[1]);
    if (open || sur) {
      p.oval(8, 43, sur ? 2 : 4, 3, hair[0]);
      p.rect(6, 44, 5, 2, hair[3]);
      if (!sur) p.rect(5, 41, 7, 2, W);
    } else {
      const dy = happy ? -2 : sad || angry ? 1 : 0;
      p.line(4, 43 + dy, 8, 43, hair[0]);
      p.line(8, 43, 12, 43 + dy, hair[0]);
      p.rect(7, 45, 3, 1, skin[2]);
    }
    if (id === 'druidMoss' || id === 'tinkerBram') {
      p.poly(h[2], -10, 38, -1, 44, 7, 47, 17, 42, 14, 52, 4, 59, -7, 50);
      p.poly(h[3], -6, 44, 6, 49, 4, 55);
    }
    // Swept bangs, lit ridges and two loose temple locks
    p.poly(
      h[0],
      -23,
      35,
      -24,
      13,
      -11,
      6,
      12,
      7,
      24,
      18,
      23,
      30,
      14,
      20,
      7,
      28,
      8,
      20,
      -4,
      27,
      -2,
      22,
      -11,
      35,
      -12,
      41,
      -19,
      28,
    );
    p.poly(
      h[2],
      -22,
      32,
      -23,
      15,
      -10,
      6,
      12,
      7,
      23,
      17,
      22,
      26,
      14,
      17,
      9,
      24,
      10,
      16,
      -1,
      24,
      0,
      19,
      -12,
      31,
      -12,
      37,
      -17,
      24,
    );
    p.poly(h[3], -23, 24, -20, 12, -8, 6, 13, 10, 19, 19, 12, 15, 4, 20, 7, 13, -11, 24, -7, 16, -17, 22, -15, 17);
    if (!long) {
      p.poly(
        h[1],
        -21,
        34,
        -30,
        35,
        -24,
        26,
        -30,
        23,
        -23,
        17,
        -29,
        9,
        -14,
        10,
        -17,
        1,
        -3,
        5,
        6,
        0,
        8,
        7,
        24,
        4,
        19,
        12,
        29,
        17,
        20,
        21,
        10,
        14,
        -7,
        20,
      );
      p.poly(
        h[2],
        -27,
        32,
        -21,
        22,
        -26,
        21,
        -18,
        16,
        -25,
        11,
        -10,
        12,
        -14,
        4,
        -1,
        9,
        5,
        3,
        6,
        9,
        21,
        6,
        15,
        13,
        26,
        17,
        13,
        16,
        6,
        12,
        -4,
        17,
        -5,
        14,
        -18,
        25,
      );
    }
    p.line(-17, 16, -9, 12, h[3], 3);
    p.line(-16, 16, -12, 14, h[4]);
    p.line(-6, 11, 2, 10, h[3], 2);
    p.line(-9, 20, -3, 16, h[3], 2);
    p.line(12, 11, 17, 14, h[3]);
    if (long) {
      p.line(-23, 16, -16, 26, gold[2], 2);
      p.star(-18, 23, 4);
      p.line(-15, 39, -15, 45, gold[3]);
      p.ball(-15, 46, 2, 3, ice);
    }
    if (['mayorOdile', 'farmerHesk', 'bakerNoll', 'keeperSol', 'pilgrimVey'].includes(id)) {
      const hat = id === 'bakerNoll' ? iron : a;
      p.ball(-2, 13, 28, 6, hat);
      p.ball(-4, 6, 18, 8, hat);
      p.line(-21, 11, 12, 11, c[1], 3);
      p.star(-18, 11, 3);
    }
    if (id === 'druidMoss' || id === 'pilgrimVey') {
      const r = id === 'druidMoss' ? moss : plum;
      p.poly(r[1], -28, 38, -29, 16, -14, 4, 6, 1, 24, 14, 25, 25, 12, 15, -6, 14, -21, 23);
      p.poly(r[2], -28, 26, -26, 12, -6, 3, 8, 3, 21, 12, -3, 10, -20, 16);
      p.line(-22, 21, -5, 13, r[3], 2);
      p.star(-16, 13, 4);
    }
    if (id === 'childWren') {
      p.ball(-19, 10, 6, 6, red);
      p.ball(-9, 6, 6, 5, red);
      p.ball(-14, 10, 3, 3, gold);
    }
    if (id === 'scribeIlo')
      for (const x of [0, 15]) {
        p.line(x - 6, 29, x - 6, 35, gold[2]);
        p.line(x - 5, 36, x + 5, 36, gold[3]);
        p.line(x - 6, 28, x + 6, 28, G);
      }
    if (id === 'smithEda' || id === 'tinkerBram')
      for (const x of [-7, 9]) {
        p.ball(x, 12, 8, 7, gold);
        p.ball(x, 12, 6, 5, teal);
      }
    return p.bake();
  });
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, size, size);
  ctx.restore();
};
export const drawIcon: DrawIcon = (ctx, id, size) => {
  const img = cached('i' + id, () => {
    const p = new Paint(24, 24, 11, 11);
    const potion = (r: Ramp) => {
      p.rect(-3, -9, 7, 9, iron[3]);
      p.rect(-4, -9, 9, 3, wood[2]);
      p.ball(0, 3, 8, 7, iron);
      p.ball(0, 4, 7, 5, r);
      p.star(-4, 1, 2);
    };
    switch (id) {
      case 'potion':
        potion(red);
        break;
      case 'ether':
        potion(ice);
        break;
      case 'tonic':
        potion(leaf);
        break;
      case 'coat':
      case 'plate':
      case 'robe': {
        const r = id === 'coat' ? blue : id === 'plate' ? iron : plum;
        p.poly(r[2], -10, -3, -5, -8, 0, -6, 6, -8, 10, -2, 6, -1, 8, 9, -7, 9, -5, -1);
        p.line(-5, -8, 0, -3, G, 2);
        p.line(0, -3, 6, -8, G, 2);
        p.line(0, -3, 0, 9, gold[3]);
        p.rect(-6, 2, 13, 2, r[0]);
        break;
      }
      case 'gear':
        gear(p, 0, 0, 8, gold);
        break;
      case 'coin':
        p.ball(0, 0, 8, 9, gold);
        p.oval(0, 0, 5, 6, gold[1]);
        p.star(0, 0, 4);
        break;
      case 'bomb':
        p.ball(-1, 2, 8, 8, ink);
        p.line(0, -6, 5, -8, wood[3], 2);
        p.star(6, -7, 2);
        break;
      case 'key':
        p.line(-8, 7, 4, -5, gold[3], 3);
        p.ball(5, -5, 5, 5, gold);
        p.oval(5, -5, 2, 2, 0);
        p.line(-5, 6, -2, 9, G, 2);
        break;
      case 'wrench':
        p.line(-8, 7, 5, -5, iron[2], 4);
        p.ball(4, -4, 6, 6, iron);
        p.line(4, -6, 9, -10, 0, 4);
        break;
      case 'sword':
        p.line(-8, 7, 6, -7, iron[2], 3);
        p.line(-6, 5, 9, -10, W);
        p.line(-9, 0, -1, 8, gold[3], 2);
        p.ball(-4, 4, 2, 2, red);
        break;
      case 'harp':
        for (let i = -6; i < 7; i += 3) p.line(i, -6, i, 5, ice[3]);
        for (const s of [-1, 1]) {
          p.line(0, 8, s * 7, 3, gold[2], 3);
          p.line(s * 7, 3, s * 7, -9, G, 2);
        }
        break;
      case 'spring':
        for (let i = -7; i <= 7; i += 5) {
          p.oval(0, i, 8, 3, gold[3]);
          p.oval(0, i, 6, 1, 0);
        }
        break;
      case 'seed':
        p.ball(0, 4, 6, 6, wood);
        p.ball(-4, -5, 5, 3, leaf);
        p.ball(5, -6, 4, 4, moss);
        break;
      case 'revive':
        p.ball(0, 0, 9, 9, leaf);
        p.rect(-2, -6, 5, 13, W);
        p.rect(-6, -2, 13, 5, W);
        break;
      case 'rune':
      case 'relic':
      case 'charm':
        p.ball(0, 0, 8, 10, id === 'rune' ? ice : id === 'relic' ? plum : red);
        p.star(0, 0, 5);
        break;
      default:
        p.poly(gold[2], 0, -10, 3, -4, 10, -3, 5, 2, 7, 10, 0, 6, -7, 10, -5, 2, -10, -3, -3, -4);
        p.star(0, 0, 6);
    }
    return p.bake();
  });
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, size, size);
  ctx.restore();
};
