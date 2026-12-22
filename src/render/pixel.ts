export type Ctx = CanvasRenderingContext2D;
export function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
export type Ramp = [number, number, number, number, number];
export function ramp(hex: string): Ramp {
  return hex.split(' ').map((s) => parseInt(s.slice(4) + s.slice(2, 4) + s.slice(0, 2), 16) + 0xff000000) as Ramp;
}
export const ink = ramp('18132c 312340 493552 645177 947aa2'),
  gold = ramp('683040 ab5228 e99430 ffd362 fff8bc'),
  iron = ramp('30294c 48507a 798db2 c2def0 f8ffff'),
  hair = ramp('281632 53223f 87314a c55046 ff9561'),
  face = ramp('753452 bd5751 ed9364 ffca88 fff0bb'),
  teal = ramp('223961 246684 36a6ac 8ce4dc ebffea'),
  ice = ramp('33357a 3865b7 3aa5ee 79ffff eeffff'),
  blue = ramp('211b49 333077 4653bd 748be8 bddaff'),
  plum = ramp('331d54 593090 9754c2 e893f2 ffe0fa'),
  red = ramp('551e43 9a2843 e44840 ff873a fff497'),
  wood = ramp('432038 773737 b56037 e59551 ffd48b'),
  leaf = ramp('133542 14604b 40934c 95c94a e6f780'),
  moss = ramp('143046 1b544c 268759 57bc62 bbf06b'),
  stone = ramp('32233d 53445a 826c70 b39d88 f2d6a3');
export const K = ink[0],
  W = iron[4],
  G = gold[4];
export function random(seed: number) {
  return (max: number) => (((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296) * max) | 0;
}
// Integer raster primitives. The final pass only inks the outside contour.
export class Paint {
  data: Uint32Array;
  constructor(
    public w: number,
    public h: number,
    public x = Math.floor(w / 2),
    public y = h - 2,
  ) {
    this.data = new Uint32Array(w * h);
  }
  dot(x: number, y: number, c: number) {
    x = Math.round(x) + this.x;
    y = Math.round(y) + this.y;
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.data[y * this.w + x] = c;
  }
  rect(x: number, y: number, w: number, h: number, c: number) {
    for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) this.dot(x + j, y + i, c);
  }
  line(x: number, y: number, u: number, v: number, c: number, d = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x - u), Math.abs(y - v))));
    for (let i = 0; i <= n; i++) this.rect(x + ((u - x) * i) / n, y + ((v - y) * i) / n, d, d, c);
  }
  oval(x: number, y: number, a: number, b: number, c: number) {
    for (let i = -b; i <= b; i++) {
      const l = Math.floor((a + 0.35) * Math.sqrt(1 - (i * i) / (b + 0.35) ** 2));
      this.rect(x - l, y + i, l * 2 + 1, 1, c);
    }
  }
  ball(x: number, y: number, a: number, b: number, r: Ramp) {
    this.oval(x, y, a, b, r[0]);
    this.oval(x, y - 1, a, b - 1, r[1]);
    this.oval(x - 1, y - 1, Math.floor(0.85 * a), Math.floor(0.77 * b), r[2]);
    this.oval(x - Math.ceil(0.24 * a), y - Math.ceil(0.33 * b), a >> 1, b >> 1, r[3]);
    this.line(x - (a >> 1), y - (b >> 1), x - (a >> 2), y - (b >> 1) - 1, r[4]);
  }
  poly(c: number, ...v: number[]) {
    let top = Infinity,
      bot = -Infinity;
    for (let i = 1; i < v.length; i += 2) {
      top = Math.min(top, v[i]!);
      bot = Math.max(bot, v[i]!);
    }
    const hits: number[] = [];
    for (let y = Math.ceil(top); y <= bot; y++) {
      hits.length = 0;
      for (let i = 0, j = v.length - 2; i < v.length; j = i, i += 2) {
        const a = v[i + 1]!,
          b = v[j + 1]!;
        if (a <= y !== b <= y) hits.push(v[i]! + ((v[j]! - v[i]!) * (y - a)) / (b - a));
      }
      hits.sort((a, b) => a - b);
      for (let i = 1; i < hits.length; i += 2) {
        const left = Math.round(hits[i - 1]!);
        this.rect(left, y, Math.round(hits[i]!) - left + 1, 1, c);
      }
    }
  }
  star(x: number, y: number, r: number, c = G) {
    this.line(x - r, y, x + r, y, c);
    this.line(x, y - r - 1, x, y + r + 1, c);
    this.oval(x, y, r >> 1, r >> 1, c);
    this.dot(x, y, W);
  }
  bake(edge = K) {
    const c = canvas(this.w, this.h),
      ctx = c.getContext('2d')!,
      img = ctx.createImageData(this.w, this.h);
    const pixels = new Uint32Array(img.data.buffer),
      d = this.data;
    pixels.set(d);
    if (edge)
      for (let i = 0; i < d.length; i++)
        if (!d[i] && (d[i - 1] || d[i + 1] || d[i - this.w] || d[i + this.w])) pixels[i] = edge;
    ctx.putImageData(img, 0, 0);
    return c;
  }
}
const atlas = new Map<string, HTMLCanvasElement>();
let area = 0;
export function cached(key: string, fn: () => HTMLCanvasElement) {
  let img = atlas.get(key);
  if (!img) {
    img = fn();
    while (area > 3500000) {
      const k = atlas.keys().next().value!,
        old = atlas.get(k)!;
      area -= old.width * old.height;
      atlas.delete(k);
    }
    atlas.set(key, img);
    area += img.width * img.height;
  }
  return img;
}
export function stamp(c: Ctx, img: HTMLCanvasElement, x: number, y: number, scale: number, flip = false, sy = scale) {
  c.save();
  c.imageSmoothingEnabled = false;
  c.translate(Math.round(x), Math.round(y));
  c.scale(flip ? -scale : scale, sy);
  c.drawImage(img, -(img.width >> 1), 2 - img.height);
  c.restore();
}
