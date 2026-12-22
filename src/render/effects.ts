import type { CombatEvent, IRenderer, RenderFrame, WorldEvent } from '../types';
import type { Ctx } from './pixel';
const tau = Math.PI * 2,
  white = '#fffbe0',
  gold = '#ffcf57',
  red = '#ff685b',
  cyan = '#68faff',
  ink = '#14112e';
const elements = { solar: gold, astral: '#be92ff', gear: '#ff9665', none: white, verdant: '#7aff98' };
export function star(c: Ctx, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8,
      b = i % 2 ? r * 0.28 : r;
    c.lineTo(x + Math.cos(a) * b, y + Math.sin(a) * b * 1.28);
  }
  c.fill();
}
export function glow(c: Ctx, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
function ring(c: Ctx, x: number, y: number, r: number, color: string, width = 2, s = 1, start = 0, end = tau) {
  c.beginPath();
  c.ellipse(x, y, r, r * s, 0, start, end);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}
function label(c: Ctx, x: number, y: number, str: string, size: number, color: string) {
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.font = '900 ' + Math.round(size) + 'px system-ui,sans-serif';
  c.lineWidth = Math.max(3, size * 0.21);
  c.strokeStyle = ink;
  c.strokeText(str, x, y);
  c.fillStyle = color;
  c.fillText(str, x, y);
}
export function battleFloor(c: Ctx, f: RenderFrame, r: IRenderer, s: number, w: number, h: number, t: number) {
  const sim = f.combat!,
    center = r.project(sim.setup.center),
    rad = Math.max(70, sim.setup.radius * 45 * s);
  c.save();
  c.translate(center.x, center.y);
  c.scale(1, 0.64);
  const g = c.createRadialGradient(0, 0, rad * 0.5, 0, 0, rad * 1.28);
  g.addColorStop(0, '#16133910');
  g.addColorStop(1, '#100c2dbb');
  c.fillStyle = g;
  c.fillRect(-center.x, -center.y / 0.64, w, h / 0.64);
  c.restore();
  const st = sim.state,
    p = f.preview,
    action = st.action;
  for (const u of st.combatants) {
    if (u.ko) continue;
    const { x, y } = r.project({ ...u.pos, z: u.home.z });
    const warning = action?.kind === 'foeSkill' && action.targetUids.includes(u.uid);
    const color = warning ? red : u.uid === st.activeUid ? gold : p?.hitUids.includes(u.uid) ? cyan : null;
    if (!color) continue;
    ring(c, x, y, 19 * s, color, 3, 0.5);
    c.fillStyle = color + '44';
    c.fill();
    if (warning)
      for (const j of [-1, 1]) {
        c.fillStyle = red;
        c.fillRect(x + j * 16 * s - 3, y - 3, 6, 6);
      }
  }
  if (!p) return;
  const col = p.friendly ? '#6affac' : '#76eeff',
    q = r.project(p.center);
  c.save();
  c.shadowColor = col;
  c.shadowBlur = 7;
  if (p.polygon?.length) {
    c.beginPath();
    for (const pt of p.polygon) {
      const v = r.project({ ...pt, z: p.center.z });
      c.lineTo(v.x, v.y);
    }
    c.closePath();
    c.lineWidth = 2;
    c.strokeStyle = col;
    c.stroke();
  } else ring(c, q.x, q.y, (p.radius || 0.5) * 45.25 * s, col, 2, 0.5);
  c.fillStyle = col + '42';
  c.fill();
  if (p.pullRadius) {
    c.setLineDash([8, 6]);
    c.lineDashOffset = -t / 40;
    ring(c, q.x, q.y, p.pullRadius * 45.25 * s, gold, 2, 0.5);
  }
  c.restore();
}
export function battleHud(c: Ctx, f: RenderFrame, r: IRenderer, s: number, t: number) {
  const sim = f.combat!,
    p = sim.prompt();
  c.save();
  // The aimed-at foe is drawn last, so its bar and arrow are never under a neighbour's.
  const order = [...sim.state.combatants].sort(
    (a, b) => Number(a.uid === f.targetUid) - Number(b.uid === f.targetUid),
  );
  for (const u of order) {
    if (u.ko) continue;
    const q = r.project(u.pos),
      big = ['aethelgard', 'kronovore', 'cinderhorn'].includes(u.foeId ?? '');
    const y = q.y - (big ? 125 : 52) * s,
      x = q.x;
    if (u.side === 'foe') {
      const w = Math.round((big ? 55 : 29) * s);
      c.fillStyle = ink;
      c.fillRect(x - w / 2 - 2, y - 2, w + 4, 8);
      c.fillStyle = '#613151';
      c.fillRect(x - w / 2, y, w, 4);
      c.fillStyle = u.shield ? cyan : red;
      c.fillRect(x - w / 2, y, Math.max(0, (u.hp / u.stats.maxHp) * w), 4);
    }
    u.statuses.forEach((status, i) => {
      const icon =
        { burn: '♨', stun: '★', slow: '↓', haste: '↑', guardUp: '◆', guardDown: '◇', atkUp: '▲', regen: '+' }[
          status.id
        ] ?? '•';
      label(
        c,
        x + (i - (u.statuses.length - 1) / 2) * 18,
        y - 11,
        icon,
        16,
        ['burn', 'slow', 'stun', 'guardDown'].includes(status.id) ? red : cyan,
      );
    });
    if (u.uid === f.targetUid && !p) {
      const v = Math.max(f.topInset + 16, y - 11 - Math.sin(t * 0.007) * 4 - (u.statuses.length ? 19 : 0));
      c.beginPath();
      c.moveTo(x, v);
      c.lineTo(x - 11, v - 15);
      c.lineTo(x + 11, v - 15);
      c.closePath();
      c.strokeStyle = ink;
      c.lineWidth = 5;
      c.stroke();
      c.fillStyle = gold;
      c.fill();
    }
  }
  if (p) {
    const q = r.project(p.pos),
      x = q.x,
      y = q.y - 20 * s,
      d = p.msToBeat,
      charge = p.kind === 'charge';
    const col = charge
      ? cyan
      : Math.abs(d) <= p.perfectMs
        ? gold
        : Math.abs(d) <= p.goodMs
          ? cyan
          : p.kind === 'parry'
            ? red
            : white;
    const radius = Math.max(22, 14 * s),
      moving = charge ? radius + 6 : Math.max(7, radius + Math.min(640, d) * 0.105);
    ring(c, x, y, radius, ink, 7);
    ring(c, x, y, radius, gold, 3);
    const end = charge ? (tau * p.count) / Math.max(1, p.max) : tau;
    ring(c, x, y, moving, ink, 8, 1, -tau / 4, end - tau / 4);
    ring(c, x, y, moving, col, 4, 1, -tau / 4, end - tau / 4);
    for (let i = 0; i < 4; i++)
      star(c, x + radius * Math.sin((i * tau) / 4), y + radius * Math.cos((i * tau) / 4), 4, white);
    if (charge) label(c, x, y, p.count + '/' + p.max, 16, white);
  }
  c.restore();
}
type Event = WorldEvent | CombatEvent;
export class Effects {
  private events: { e: Event; age: number; life: number }[] = [];
  add(e: Event) {
    if (!('pos' in e || e.type === 'vfx' || e.type === 'pull')) return;
    this.events.push({
      e,
      age: 0,
      life: e.type === 'vfx' ? (e.techId === 'chronoStarfall' ? 1200 : 550) : e.type === 'grade' ? 790 : 960,
    });
    if (this.events.length > 72) this.events.shift();
  }
  draw(c: Ctx, r: IRenderer, dt: number, s: number, still: boolean, w: number, h: number) {
    for (let i = this.events.length - 1; i >= 0; i--) {
      const ev = this.events[i]!,
        e = ev.e;
      ev.age += dt;
      const a = ev.age / ev.life;
      if (a >= 1) {
        this.events.splice(i, 1);
        continue;
      }
      const pos = 'pos' in e ? e.pos : 'to' in e ? e.to : null;
      if (!pos) continue;
      const q = r.project(pos),
        x = q.x,
        y = q.y - 21 * s;
      c.save();
      c.globalAlpha = Math.min(1, (1 - a) * 3);
      const jump = still ? 0 : Math.abs(Math.sin(a * 5)) * 26;
      if (e.type === 'damage' || e.type === 'heal') {
        const heal = e.type === 'heal',
          color = heal ? '#89ff98' : e.weak || e.crit ? gold : e.shielded ? cyan : white;
        label(
          c,
          x,
          y - 19 - jump,
          (heal ? '+' : '') + e.amount + (!heal && e.crit ? '!' : ''),
          Math.max(22, 14 * s) * (1 + 0.28 * (1 - a)),
          color,
        );
        if (!heal && e.weak) label(c, x, y - jump + 5, 'WEAK', 13, gold);
      } else if (e.type === 'grade') {
        label(
          c,
          x,
          y - 60 - jump,
          e.grade.toUpperCase() + (e.grade === 'parry' || e.grade === 'perfect' ? '!' : ''),
          Math.max(19, s * 11),
          e.grade === 'miss' ? red : e.grade === 'good' || e.grade === 'guard' ? cyan : gold,
        );
      } else if (e.type === 'vfx') {
        const src = r.project(e.from);
        c.translate(x, y);
        c.scale(s, s);
        this.burst(
          c,
          e.techId ?? e.skillId ?? 'hit',
          elements[e.element] ?? white,
          a,
          (src.x - x) / s,
          (src.y - y) / s,
          still,
          w / s,
          h / s,
        );
      } else if (e.type !== 'eraShift') {
        const col = e.type === 'splash' ? cyan : e.type === 'chest' ? gold : white;
        ring(c, x, q.y, (6 + 30 * a) * s, col, 2, 0.5);
        for (let j = 0; j < 8; j++) star(c, x + Math.sin(j * 4) * a * 32 * s, q.y - a * (24 + j * 3) * s, 4, col);
      }
      c.restore();
    }
  }
  private burst(
    c: Ctx,
    id: string,
    col: string,
    t: number,
    dx: number,
    dy: number,
    still: boolean,
    w: number,
    h: number,
  ) {
    const triple = id === 'chronoStarfall',
      dual = ['prismTempest', 'xNovaVault', 'solarPendulum'].includes(id);
    const a = still ? 0.48 : t,
      r = (triple ? 120 : dual ? 77 : 40) * (0.28 + a),
      n = triple ? 32 : dual ? 18 : 8;
    glow(c, 0, 0, r * 1.5, col + '88');
    c.lineCap = 'round';
    const beam = (x: number, y: number, u: number, v: number, color: string, b: number) => {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(u, v);
      c.strokeStyle = color;
      c.lineWidth = b;
      c.stroke();
    };
    switch (id) {
      case 'chronoStarfall':
      case 'solarPendulum':
        if (triple) {
          c.fillStyle = '#24195566';
          c.fillRect(-w, -h, w * 2, h * 2);
          for (let j = 0; j < 20; j++) {
            const x = Math.sin(j * 67) * w * 0.52,
              y = (((j * 0.391 + a) % 1) - 0.6) * h;
            beam(x + 37, y - 75, x, y, j % 2 ? cyan : gold, 2);
            star(c, x, y, 7, white);
          }
        }
        ring(c, 0, 0, r, gold, 3);
        ring(c, 0, 0, r * 0.88, white, 1);
        for (let j = 0; j < 12; j++) {
          const b = (j * tau) / 12 + a;
          star(c, Math.sin(b) * r, Math.cos(b) * r, 5, gold);
        }
        beam(0, 0, Math.cos(a * 7) * r, Math.sin(a * 7) * r, white, 3);
        beam(0, 0, Math.cos(a * 20) * r * 0.7, Math.sin(a * 20) * r * 0.7, gold, 2);
        break;
      case 'prismRay':
      case 'overclockBeam':
      case 'prismTempest':
        for (let j = 0; j < (dual ? 8 : id === 'prismRay' ? 3 : 1); j++) {
          const color = [col, cyan, gold, red][j % 4]!;
          beam(dual ? Math.sin(j * 7) * 140 : dx, dual ? -140 : dy + j * 6, 0, 0, color, 9);
          beam(dual ? Math.sin(j * 7) * 140 : dx, dual ? -140 : dy + j * 6, 0, 0, white, 2);
        }
        break;
      case 'skyBounce':
      case 'cometChime':
        beam(id === 'skyBounce' ? 0 : 55, -100, 0, 0, col, 6);
        star(c, 0, 0, r, white);
        break;
      case 'cogStorm':
      case 'gravityClank':
      case 'slowWaltz':
        for (let j = 0; j < 3; j++) {
          const radius = id === 'gravityClank' ? 60 - r : r * 0.65;
          const x = Math.cos(a * 6 + j * 2) * radius,
            y = Math.sin(a * 6 + j * 2) * radius;
          ring(c, x, y, 12, col, 4);
          for (let i = 0; i < 8; i++)
            star(c, x + 13 * Math.cos(i * 0.785 + a), y + 13 * Math.sin(i * 0.785 + a), 3, gold);
          if (id === 'slowWaltz') beam(x, y, x + 9, y - 6, cyan, 2);
        }
        break;
      case 'dawnWard':
      case 'patchUp':
      case 'starmend':
        ring(c, 0, 0, r, col, 3, id === 'dawnWard' ? 1 : 0.5);
        for (let i = 0; i < 6; i++) {
          const x = Math.sin(i * 7) * 21,
            y = 15 - 55 * a + Math.sin(i) * 10;
          if (id === 'patchUp') {
            beam(x - 4, y, x + 4, y, cyan, 3);
            beam(x, y - 4, x, y + 4, cyan, 3);
          } else star(c, x, y, 5, col);
        }
        break;
      default:
        c.rotate(a * 2);
        ring(c, 0, 0, r, col, 6, 0.76, -2, 1.5);
        if (id === 'novaEdge' || dual) ring(c, 0, 0, r, white, 5, 0.76, 1, 5);
        if (dual) {
          beam(-r, -r, r, r, white, 5);
          beam(r, -r, -r, r, col, 5);
        }
    }
    for (let j = 0; j < n; j++) star(c, r * Math.cos(j * 7), r * Math.sin(j * 7), (j % 3) + 2, j % 2 ? white : col);
  }
}
