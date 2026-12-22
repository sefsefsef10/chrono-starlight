import { drawHeroSprite } from '../render';
import { HERO_IDS, type EraId } from '../types';

type Paint = string | CanvasGradient;
const cycle: EraId[] = ['e1000', 'e2300', 'e600'];
const gold = '#ffd985',
  ink = '#25193c',
  ivory = '#fff6cc';
const tau = 2 * Math.PI;

// Coordinates are relative to the centre of the dial. The landscape and the
// stonework stay in a cached layer while the brasswork and sky animate.
export class TitleScene {
  private layers = new Map<EraId, HTMLCanvasElement>();
  private size = '';

  draw(canvas: HTMLCanvasElement, time: number, fixed?: EraId) {
    const ctx = canvas.getContext('2d')!;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    const phone = w < h * 0.93;
    const x = w * (phone ? 0.5 : fixed ? 0.66 : 0.717);
    const y = h * (phone ? (fixed ? 0.27 : 0.414) : 0.397);
    const s = phone ? Math.min(w / 555, h / 1180) : Math.min(w / 1080, h / 710);
    const size = [canvas.width, canvas.height, w, h, !!fixed].join();
    if (size !== this.size) {
      this.clear();
      this.size = size;
    }
    const step = time / 9600;
    const era = fixed ?? cycle[Math.floor(step) % 3]!;
    const mix = fixed ? 0 : Math.max(0, ((step % 1) - 0.83) / 0.17);
    const layer = (id: EraId) => {
      if (!this.layers.has(id)) {
        const bg = document.createElement('canvas');
        const d = Math.min(1.5, canvas.width / w);
        bg.width = w * d;
        bg.height = h * d;
        const c = bg.getContext('2d')!;
        c.scale(d, d);
        c.translate(x, y);
        c.scale(s, s);
        this.landscape(c, id, -x / s, -y / s, w / s, h / s, phone);
        this.layers.set(id, bg);
      }
      return this.layers.get(id)!;
    };
    ctx.save();
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    ctx.drawImage(layer(era), 0, 0, w, h);
    if (mix) {
      ctx.globalAlpha = mix;
      ctx.drawImage(layer(cycle[(Math.floor(step) + 1) % 3]!), 0, 0, w, h);
      ctx.globalAlpha = 1;
    }
    ctx.translate(x, y);
    ctx.scale(s, s);
    const { star, circle, poly, beam, glow } = brushes(ctx);
    ctx.save();
    ctx.translate(0, 55);
    ctx.rotate(Math.sin(time * 0.0022) * 0.197);
    beam(0, 0, 0, 135, ink, 11);
    beam(0, 0, 0, 135, gold, 6);
    beam(1, 0, 1, 135, '#995332', 2);
    glow(0, 135, 60, '#ffab4266');
    for (const [i, color] of [ink, gold, '#a75929', '#ffe18a', '#c87a32', ink].entries())
      circle(0, 135, 31 - i * 3, color);
    star(0, 135, 17, ivory);
    ctx.restore();
    for (const angle of [-0.89, 1.08 + time * 0.00003]) {
      ctx.save();
      ctx.rotate(angle);
      poly(ink, 0, -49, 5, -18, 2, 12, -2, 12, -5, -18);
      beam(0, 0, 0, -35, '#b97637', 1.5);
      ctx.restore();
    }
    circle(0, 0, 8, ink);
    circle(0, 0, 5, gold);
    HERO_IDS.forEach((id, i) =>
      drawHeroSprite(ctx, id, 'idle', (i - 1) * 63, 287 - Math.abs(i - 1) * 12, 1.25, time),
    );
    for (let i = 0; i < 100; i++) {
      const sx = ((Math.sin(i * 312.87) * w) / s) * 0.79;
      const sy = ((i * 173.3 + time * 0.009) % 660) - 300;
      if (Math.abs(sx) < 83 && sy > -195 && sy < 290) continue;
      ctx.globalAlpha = 0.54 + 0.44 * Math.sin(time * 0.002 + i);
      star(sx, sy, i % 5 === 0 ? 6 : 2.3, ivory);
    }
    ctx.restore();
  }

  clear() {
    this.layers.clear();
  }

  private landscape(
    c: CanvasRenderingContext2D,
    era: EraId,
    x: number,
    y: number,
    w: number,
    h: number,
    phone: boolean,
  ) {
    const { circle, star, poly, beam, rect, fade, glow, oval } = brushes(c);
    const night = era === 'e2300',
      forest = era === 'e600';
    let seed = 78;
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const dawn = night ? '#87deff' : forest ? '#f6ec9b' : '#ffcb81';
    const stone = night ? '#90b5e6' : forest ? '#dcd496' : '#ffd7a3';
    const roof = night ? '#3474b6' : forest ? '#247674' : '#b6444c';
    const leaf = night ? '#578cdb' : forest ? '#60ab56' : '#e47740';
    const base = night ? '#353d82' : forest ? '#125957' : '#873a48';
    rect(
      x,
      y,
      w,
      h,
      fade(
        -360,
        178,
        '#080e30',
        night ? '#153172' : forest ? '#20566a' : '#373681',
        night ? '#4856aa' : forest ? '#47968e' : '#b85e96',
        dawn,
      ),
    );
    glow(0, 70, 350, night ? '#5eddf7aa' : '#ffb760aa');
    // Celestial chart
    for (const radius of [197, 204, 230, 267]) {
      c.strokeStyle = '#ffedb384';
      c.lineWidth = radius === 204 ? 2 : 1;
      c.beginPath();
      c.arc(0, 20, radius, 0, tau);
      c.stroke();
    }
    for (let i = 0; i < 120; i++) {
      c.save();
      c.translate(0, 20);
      c.rotate((i * tau) / 120);
      beam(0, -204, 0, i % 5 ? -210 : -223, '#ffdf8caa', i % 5 ? 1 : 3);
      if (i % 10 === 0) {
        circle(0, -230, 9, ink);
        circle(0, -230, 7, gold);
        star(0, -230, 6, ink);
      }
      c.restore();
    }
    for (let i = 0; i < 490; i++) {
      const a = x + w * rand(),
        b = y + rand() * (90 - y);
      c.globalAlpha = 0.2 + rand() * 0.8;
      if (i % 14) circle(a, b, rand() * 1.4, ivory);
      else star(a, b, 3 + rand() * 5, ivory);
    }
    c.globalAlpha = 1;
    circle(0, 30, 166, fade(-140, 180, ivory, dawn, '#ffdaa018'));
    for (let i = 0; i < 46; i++) {
      const a = x + rand() * w,
        b = rand() * 197 - 65;
      for (let j = 0; j < 8; j++)
        oval(
          a + rand() * 97,
          b - rand() * 16,
          15 + rand() * 72,
          2 + rand() * 9,
          night ? '#a7eaff19' : '#ffebba24',
        );
    }
    for (let row = 0; row < 4; row++) {
      const color = ['#5d448388', '#423568', '#282654', '#141838'][row]!;
      for (let a = x - 140; a < x + w; a += 45 + rand() * 54) {
        const b = rand() * 125 + row * 51 - 14;
        poly(color, a - 162, 330, a - 45, b + 46, a, b, a + 64, b + 77, a + 161, 330);
        poly('#ffd6af1c', a - 45, b + 46, a, b, a - 19, b + 46, a - 36, b + 53, a - 57, b + 105, a - 143, 300);
        if (rand() < 0.52) {
          rect(a - 10, b - 48, 20, 80, color);
          poly(color, a - 16, b - 45, a, b - 93, a + 15, b - 45);
          for (let j = 0; j < 3; j++) rect(a - 6, b - 34 + 15 * j, 3, 7, gold);
        }
      }
    }
    rect(x, 289, w, h, fade(289, 420, '#181d43', '#080c23'));
    for (let i = 0; i < 135; i++) rect(x + rand() * w, 290 + rand() * 92, rand() * 46, 1, '#fcb79b38');
    if (!phone) {
      const a = c.createLinearGradient(x, 0, -220, 0);
      a.addColorStop(0, '#080c29ed');
      a.addColorStop(0.56, '#121337dc');
      a.addColorStop(1, '#10103300');
      rect(x, y, w, h, a);
    }
    // Broken isometric basalt columns below the garden.
    for (let i = -10; i <= 10; i++) {
      const a = i * 25,
        b = 295 - Math.abs(i) * 9;
      const len = 35 + rand() * 62;
      poly(ink, a - 17, b - 24, a + 17, b - 24, a + 14, b + len, a - 4, b + len + 12, a - 17, b + len);
      poly('#4b3756', a - 17, b - 24, a - 3, b - 21, a - 4, b + len + 12, a - 17, b + len);
      rect(a - 14, b + 13, 4, rand() * 42, base);
    }
    const garden = (z: number, r: number, color: Paint) =>
      poly(
        color,
        -r,
        z,
        -0.43 * r,
        z - 93,
        0.42 * r,
        z - 93,
        r,
        z,
        0.46 * r,
        z + 86,
        0,
        z + 111,
        -0.48 * r,
        z + 87,
      );
    garden(227, 280, ink);
    garden(219, 279, '#8e5556');
    garden(214, 280, '#ffbf68');
    garden(210, 279, '#315346');
    garden(204, 277, fade(138, 310, '#496f65', '#acc05f', '#648348'));
    for (let j = 0; j < 190; j++) {
      const a = rand() * 440 - 220,
        b = rand() * (148 - 0.47 * Math.abs(a)) + 139 + 0.25 * Math.abs(a);
      rect(a, b, rand() * 7, 2, j % 3 ? '#43565785' : ivory);
    }
    for (let j = 0; j < 7; j++) {
      const a = 102 - j * 5,
        b = 215 + j * 13;
      poly('#604359', -a, b, a, b, a + 3, b + 12, -a - 3, b + 12);
      poly(stone, -a, b, a, b, a + 3, b + 8, -a - 3, b + 8);
      beam(0, b, 0, b + 8, '#a96955', 2);
    }
    const tree = (a: number, b: number, s: number) => {
      c.save();
      c.translate(a, b);
      c.scale(s, s);
      oval(0, 0, 29, 10, '#14223888');
      rect(-5, -48, 10, 48, ink);
      for (let j = 0; j < 12; j++) {
        const u = rand() * 49 - 25,
          v = rand() * 44 - 84;
        circle(u, v, 26, base);
        circle(u - 4, v - 9, 19, leaf);
        circle(u - 8, v - 16, 11, night ? '#89dfec' : forest ? '#bbdd65' : '#ffb147');
      }
      c.restore();
    };
    for (const sign of [-1, 1]) {
      tree(sign * 183, 175, 1.3);
      c.save();
      c.scale(sign, 1);
      // Side turrets, with tiled roofs and pennants
      for (const i of [1, 0]) {
        c.save();
        c.translate(93 + i * 44, 205);
        c.scale(i ? 0.75 : 1, i ? 0.69 : 1);
        rect(-31, -144, 62, 147, ink);
        rect(-24, -140, 49, 139, stone);
        rect(9, -140, 17, 140, '#96605d');
        for (let j = 0; j < 3; j++) {
          rect(-13, -125 + j * 41, 15, 27, ink);
          rect(-11, -120 + j * 41, 7, 18, gold);
          rect(-29, -91 + j * 41, 58, 5, '#ae6655');
        }
        beam(0, -261, 0, -201, ink, 4);
        poly(roof, 0, -261, 50, -254, 36, -246, 43, -239, 0, -242);
        circle(0, -261, 4, gold);
        poly(ink, -44, -130, 0, -232, 44, -130);
        poly(roof, -40, -137, 0, -227, 29, -137);
        poly('#ffb371', -35, -143, 0, -227, -14, -143);
        for (let j = 0; j < 6; j++) beam(-11 - j * 6, -208 + j * 14, 11 + j * 5, -208 + j * 14, '#57274a', 3);
        rect(-44, -139, 88, 6, gold);
        c.restore();
      }
      c.restore();
      tree(sign * 213, 221, 0.91);
      tree(sign * 158, 252, 1.13);
      tree(sign * 116, 279, 0.52);
    }
    rect(-77, -42, 154, 260, ink);
    rect(-62, 50, 124, 164, fade(57, 213, '#181532', '#593653'));
    for (const sign of [-1, 1]) {
      c.save();
      c.scale(sign, 1);
      rect(48, 33, 25, 178, stone);
      rect(63, 33, 11, 178, '#965056');
      for (let j = 0; j < 8; j++) rect(48, 53 + j * 20, 25, 2, '#ad7259');
      for (const y of [71, 78, 189, 201]) {
        rect(43, y, 36, 10, ink);
        rect(43, y, 36, 5, gold);
      }
      c.restore();
    }
    beam(0, -237, 0, -140, ink, 6);
    star(0, -232, 23, ivory);
    star(0, -232, 16, gold);
    for (let i = 0; i < 5; i++) {
      const a = 40 + i * 13,
        b = -161 + 29 * i;
      poly(ink, -a - 6, b + 14, 0, -211, a + 6, b + 14);
      poly(roof, -a, b + 6, 0, -211, a, b + 6);
      poly('#ffbe6e', -a, b + 6, 0, -211, -a * 0.47, b + 6);
      poly('#612443', a * 0.3, b + 6, 0, -211, a, b + 6);
      rect(-a, b + 3, a * 2, 5, gold);
    }
    for (const [i, color] of [ink, '#db853e', ivory, '#7d443b', ink, gold, '#ad5837', ivory].entries())
      circle(0, 0, 92 - i * 4, color);
    for (let i = 0; i < 60; i++) {
      c.save();
      c.rotate((i * tau) / 60);
      beam(0, -62, 0, i % 5 ? -58 : -49, ink, i % 5 ? 1.5 : 5);
      if (i % 5 === 0) star(0, -74, 5, ivory);
      c.restore();
    }
    if (phone) rect(x, 252, w, h, fade(252, 369, '#0c0d2700', '#0c0d27'));
  }
}

function brushes(c: CanvasRenderingContext2D) {
  function poly(color: Paint, ...xy: number[]) {
    c.beginPath();
    for (let i = 0; i < xy.length; i += 2) c.lineTo(xy[i]!, xy[i + 1]!);
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }
  function rect(x: number, y: number, w: number, h: number, p: Paint) {
    c.fillStyle = p;
    c.fillRect(x, y, w, h);
  }
  function oval(x: number, y: number, w: number, h: number, p: Paint) {
    c.fillStyle = p;
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, tau);
    c.fill();
  }
  function circle(x: number, y: number, r: number, p: Paint) {
    oval(x, y, r, r, p);
  }
  function star(x: number, y: number, r: number, p: Paint) {
    const d = r * 0.22;
    poly(
      p,
      x,
      y - r,
      x + d,
      y - d,
      x + r * 0.8,
      y,
      x + d,
      y + d,
      x,
      y + r,
      x - d,
      y + d,
      x - r * 0.8,
      y,
      x - d,
      y - d,
    );
  }
  function beam(x: number, y: number, a: number, b: number, p: Paint, width: number) {
    c.strokeStyle = p;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(a, b);
    c.stroke();
  }
  function fade(y: number, b: number, ...colors: string[]) {
    const gradient = c.createLinearGradient(0, y, 0, b);
    colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
    return gradient;
  }
  function glow(x: number, y: number, r: number, color: string) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    circle(x, y, r, g);
  }
  return { circle, rect, poly, star, beam, fade, glow, oval };
}
