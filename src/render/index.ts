import type {
  AnimName,
  CombatEvent,
  EraId,
  Facing,
  ICombatSim,
  IRenderer,
  RenderFrame,
  Vec2,
  Vec3,
  WorldEvent,
} from '../types';
import { isoToWorld, worldToIso } from '../engine/iso';
import { canvas, cached, random, stamp, type Ctx } from './pixel';
import { sprite } from './sprites';
import { prop } from './props';
import { Terrain } from './terrain';
import { battleFloor, battleHud, Effects, glow, star } from './effects';
export { drawHeroSprite } from './sprites';
export { drawIcon, drawPortrait } from './portraits';
export { drawPropSprite } from './props';
const tau = Math.PI * 2;
const skyColors = {
  e1000: ['#607ec0', '#ffc392', '#ffdf9e'],
  e600: ['#183b56', '#348081', '#9ac879'],
  e2300: ['#090c28', '#1d2055', '#563a82'],
};
const bosses = new Set(['kronovore', 'aethelgard', 'cinderhorn']);
function sky(era: EraId) {
  return cached('sky' + era, () => {
    const img = canvas(640, 420),
      c = img.getContext('2d')!,
      rnd = random(7383);
    const g = c.createLinearGradient(0, 0, 0, 420);
    (skyColors[era] ?? skyColors.e1000).forEach((s, i) => g.addColorStop(i * 0.5, s));
    c.fillStyle = g;
    c.fillRect(0, 0, 640, 420);
    if (era === 'e2300') {
      for (let i = 0; i < 33; i++) glow(c, rnd(640), rnd(420), 33 + rnd(120), i % 2 ? '#8953ff1e' : '#286bce25');
      for (let i = 0; i < 730; i++) {
        const x = rnd(640),
          y = rnd(420);
        c.fillStyle = i % 4 ? '#bedfff99' : '#fffbe6';
        c.fillRect(x, y, 1, 1);
        if (i % 28 === 0) star(c, x, y, 2, '#d2faff');
      }
    } else
      for (let j = 0; j < 26; j++) {
        const x = rnd(700),
          y = rnd(400);
        c.fillStyle = era === 'e600' ? '#acffe51c' : '#fff7d940';
        c.beginPath();
        for (let i = 0; i < 6; i++) c.ellipse(x - i * 21, y - 9 + rnd(12), 18 + rnd(40), 5 + rnd(15), 0, 0, tau);
        c.fill();
      }
    return img;
  });
}
// Static lighting is laid over the terrain before sprites, keeping their palette intact.
function atmosphere(era: EraId) {
  return cached('light' + era, () => {
    const img = canvas(480, 320),
      c = img.getContext('2d')!,
      night = era === 'e2300',
      forest = era === 'e600';
    const g = c.createRadialGradient(230, 149, 52, 240, 160, 285);
    g.addColorStop(0, '#170d3800');
    g.addColorStop(0.68, night ? '#1a15462e' : forest ? '#0e214d24' : '#40234312');
    g.addColorStop(1, night ? '#090733a8' : forest ? '#11183989' : '#63225a53');
    c.fillStyle = g;
    c.fillRect(0, 0, 480, 320);
    const sun = c.createLinearGradient(0, 0, 310, 270);
    sun.addColorStop(0, night ? '#518fff42' : forest ? '#c1ee8042' : '#fff39856');
    sun.addColorStop(1, '#fffad400');
    c.fillStyle = sun;
    c.fillRect(0, 0, 480, 320);
    return img;
  });
}
interface Entry {
  id: string;
  pos: Vec3;
  ground: number;
  img: HTMLCanvasElement;
  x: number;
  y: number;
  base: number;
  depth: number;
  flip: boolean;
  scale: number;
  alpha: number;
  squash: number;
  hero: boolean;
  shadow: number;
  actor: boolean;
  bright: boolean;
}
const lights: Record<string, number> = {
  timeWell: 35,
  lampPost: 50,
  treeGlow: 60,
  crystalConduit: 35,
  conduitRelay: 50,
  crystal: 25,
  campfire: 26,
  orrery: 45,
  astralGate: 80,
  relicShrine: 57,
  antenna: 52,
  seedSprout: 16,
  canopyTrunk: 78,
  starbarkTrunk: 78,
};
const warm = new Set(['lampPost', 'campfire', 'canopyTrunk']);
export class GameRenderer implements IRenderer {
  private c: Ctx;
  private w = 1;
  private h = 1;
  private d = 1;
  private zoom = 1;
  private cx = 0;
  private cy = 0;
  private tx = 0;
  private ty = 0;
  private fresh = true;
  private terrain?: Terrain;
  private old?: HTMLCanvasElement;
  private age = 0;
  private pivot?: Vec3;
  private effects = new Effects();
  private shaking = 0;
  private spring = 0;
  private entries: Entry[] = [];
  private frame!: RenderFrame;
  private lastEra?: EraId;
  private time = 0;
  constructor(private surface: HTMLCanvasElement) {
    this.c = surface.getContext('2d')!;
    this.resize(surface.clientWidth || surface.width, surface.clientHeight || surface.height, 1);
  }
  resize(w: number, h: number, dpr: number) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this.d = Math.max(1, Math.min(2, dpr || 1, Math.sqrt(2500000 / (this.w * this.h))));
    this.surface.width = Math.round(this.w * this.d);
    this.surface.height = Math.round(this.h * this.d);
    this.fresh = true;
    this.old = undefined;
  }
  reset() {
    this.fresh = true;
    this.old = undefined;
    this.lastEra = undefined;
    this.shaking = this.spring = 0;
    this.effects = new Effects();
  }
  project(p: Vec3) {
    const q = worldToIso(p.x, p.y, p.z);
    return { x: this.tx + q.x * this.zoom, y: this.ty + q.y * this.zoom };
  }
  unproject(x: number, y: number): Vec2 {
    return isoToWorld((x - this.tx) / this.zoom, (y - this.ty) / this.zoom);
  }
  private shift(pos: Vec3) {
    if (!this.lastEra) return;
    this.old = canvas(this.surface.width, this.surface.height);
    this.old.getContext('2d')!.drawImage(this.surface, 0, 0);
    this.age = 0;
    this.pivot = { ...pos };
  }
  handleWorldEvents(events: readonly WorldEvent[]) {
    for (const e of events) {
      if (e.type === 'eraShift') this.shift(e.pos);
      if (e.type === 'zoneChange') this.reset();
      if (e.type === 'spring') this.spring = 260;
      if (e.type === 'spring' || e.type === 'splash' || e.type === 'chest') this.effects.add(e);
    }
  }
  handleCombatEvents(events: readonly CombatEvent[], sim: ICombatSim) {
    for (const e of events) {
      if (e.type === 'eraShift') this.shift(e.pos);
      else if (e.type === 'shake') this.shaking = Math.min(e.power, 9);
      else if (e.type === 'rewind') this.shift(sim.setup.center);
      else this.effects.add(e);
    }
  }
  private camera(f: RenderFrame) {
    const { world, combat } = f;
    const p = world.body.pos,
      center = worldToIso(p.x, p.y, world.body.groundZ);
    const top = f.topInset || 0,
      bottom = f.bottomInset || 0,
      space = Math.max(100, this.h - top - bottom);
    let z = Math.max(1, Math.round(Math.min(3, Math.max(1.4, Math.min(this.w / 570, this.h / 325))) * this.d)) / this.d;
    let x = center.x,
      y = center.y - 18;
    if (combat) {
      let l = Infinity,
        r = -Infinity,
        t = Infinity,
        b = -Infinity;
      for (const unit of combat.state.combatants) {
        const q = worldToIso(unit.home.x, unit.home.y, unit.home.z),
          boss = bosses.has(unit.foeId ?? '');
        l = Math.min(l, q.x - (boss ? 72 : 39));
        r = Math.max(r, q.x + (boss ? 72 : 39));
        t = Math.min(t, q.y - (boss ? 140 : 84));
        b = Math.max(b, q.y + 24);
      }
      if (isFinite(l)) {
        x = (l + r) / 2;
        y = (t + b) / 2;
        const fit = Math.min((this.w - 12) / (r - l), (space - 14) / (b - t), 3);
        z = Math.max(0.45, Math.floor(fit * this.d) / this.d);
        if (z < fit * 0.8) z = fit;
      }
    }
    const ease = this.fresh || f.reducedMotion ? 1 : 1 - Math.exp(-Math.max(1, f.dtMs) / 85);
    this.cx += (x - this.cx) * ease;
    this.cy += (y - this.cy) * ease;
    this.zoom += (z - this.zoom) * ease;
    if (Math.abs(z - this.zoom) < 0.005) this.zoom = z;
    const j = f.reducedMotion ? 0 : this.shaking;
    this.tx = Math.round((this.w / 2 - this.cx * this.zoom + j * Math.sin(f.now)) * this.d) / this.d;
    this.ty = Math.round((top + space / 2 - this.cy * this.zoom + j * Math.cos(f.now * 0.31)) * this.d) / this.d;
    this.shaking *= Math.exp(-f.dtMs / 80);
    this.fresh = false;
  }
  render(f: RenderFrame) {
    this.frame = f;
    const { combat, world, reducedMotion: still } = f,
      map = world.map,
      c = this.c,
      w = this.w,
      h = this.h;
    if (!map) return;
    if (this.fresh && combat && this.terrain?.map === map) {
      const start = worldToIso(world.body.pos.x, world.body.pos.y, world.body.groundZ);
      if (Math.hypot(start.x - this.cx, start.y - this.cy) < 65) this.fresh = false;
    }
    if (this.terrain?.map !== map) this.terrain = new Terrain(map);
    const terrain = this.terrain;
    const era = combat?.state.fieldEra ?? map.era;
    if (combat && this.lastEra && era !== this.lastEra && !this.old) this.shift(combat.setup.center);
    this.lastEra = era;
    this.camera(f);
    const dt = combat?.state.hitstopMs && !still ? 0 : f.dtMs;
    this.time += dt;
    this.spring = Math.max(0, this.spring - dt);
    const t = still ? 0 : this.time;
    c.setTransform(this.d, 0, 0, this.d, 0, 0);
    c.imageSmoothingEnabled = false;
    c.drawImage(sky(era), 0, 0, w, h);
    c.save();
    c.translate(this.tx, this.ty);
    c.scale(this.zoom, this.zoom);
    c.drawImage(terrain.img, -terrain.ox, -terrain.oy);
    for (const { x, y } of terrain.water) {
      if (!this.visible(x, y, 35)) continue;
      const q = Math.sin(t * 0.003 + x + y),
        offset = (x * 31 + y * 17) % 11;
      c.fillStyle = '#64dded9e';
      c.fillRect(x - 8 + Math.floor(q * 4) + offset, y - 5, 10, 1);
      c.fillRect(x + 7 - offset, y + 3, 6, 1);
      if (q > 0.65) {
        c.fillStyle = '#eaffff';
        c.fillRect(x + 3 + offset, y - 4, 4, 1);
      }
    }
    for (const { x, y, color } of terrain.lit) {
      if (!this.visible(x, y, 60)) continue;
      const pulse = 0.5 + 0.5 * Math.sin(t * 0.0021 - y * 0.03);
      c.globalAlpha = 0.32 + 0.24 * pulse;
      glow(c, x, y, 46, color + '88');
      c.globalAlpha = 0.35 + 0.6 * pulse;
      c.fillStyle = '#fffbd0';
      const lift = Math.round(((t * 0.012 + x * 0.7) % 26) + 2);
      c.fillRect(x - 13 + (Math.abs(x * 7 + y) % 27), y - lift, 2, 2);
      c.globalAlpha = 1;
    }
    this.collect();
    for (const e of this.entries) this.shadow(e);
    c.restore();
    c.drawImage(atmosphere(era), 0, 0, w, h);
    if (combat) battleFloor(c, f, this, this.zoom, w, h, t);
    c.save();
    c.translate(this.tx, this.ty);
    c.scale(this.zoom, this.zoom);
    for (const e of this.entries) this.draw(e, t);
    if (combat) {
      // Show a party member through a large foe when the arena places them behind a wing.
      for (const e of this.entries) {
        if (!e.actor || !['vesper', 'pip', 'lyra'].includes(e.id)) continue;
        if (
          !this.entries.some(
            (b) => bosses.has(b.id) && b.depth > e.depth && Math.abs(b.x - e.x) < 68 && b.y - e.y < 118,
          )
        )
          continue;
        c.globalAlpha = 0.9;
        stamp(c, e.img, e.x, e.y, e.scale, e.flip);
        c.globalAlpha = 1;
      }
    }
    c.restore();
    const night = era === 'e2300',
      old = era === 'e600',
      aura = era !== map.era;
    c.fillStyle = night
      ? aura
        ? '#3428a459'
        : '#3424b01c'
      : old
        ? aura
          ? '#079b6250'
          : '#00645b16'
        : aura
          ? '#ffab2d45'
          : '#ffac460b';
    c.fillRect(0, 0, w, h);
    if (!still)
      for (let i = 0; i < Math.min(85, (w * h) / 11000); i++) {
        const x = (((i * 331.41 + t * (0.006 + (i % 4) * 0.004) + Math.sin(t * 0.001 + i) * 18) % w) + w) % w,
          y = (((i * 87.25 + (night || old ? -1 : 1) * t * (0.01 + (i % 5) * 0.005)) % h) + h) % h;
        c.globalAlpha = 0.54 + 0.35 * Math.sin(i * 7 + t * 0.002);
        if (old) {
          glow(c, x, y, 8, '#fff96d77');
          c.fillStyle = '#fff493';
          c.fillRect(x, y, 3, 3);
        } else if (night) star(c, x, y, 2 + (i % 3), '#7af5ff');
        else {
          c.fillStyle = i % 2 ? '#fffacc' : '#ffab89';
          c.fillRect(x, y, 4, 2);
          c.fillRect(x + 2, y - 2, 3, 2);
        }
      }
    c.globalAlpha = 1;
    this.effects.draw(c, this, dt, this.zoom, still, w, h);
    if (combat) battleHud(c, f, this, this.zoom, t);
    if (this.old && this.pivot) this.ripple(still, f.dtMs);
  }
  private visible(x: number, y: number, h: number) {
    const u = this.tx + x * this.zoom,
      v = this.ty + y * this.zoom;
    return u > -90 * this.zoom && u < this.w + 90 * this.zoom && v > -20 * this.zoom && v < this.h + h * this.zoom;
  }
  private collect() {
    const { world, combat, reducedMotion } = this.frame,
      map = world.map,
      b = world.body;
    const t = reducedMotion ? 0 : this.time;
    const list = this.entries;
    list.length = 0;
    const add = (
      id: string,
      pos: Vec3,
      ground: number,
      anim?: AnimName,
      facing: Facing = 'se',
      time = t,
      on = true,
      hero = false,
    ) => {
      const q = worldToIso(pos.x, pos.y, pos.z);
      if (!this.visible(q.x, q.y, 190)) return;
      const big = bosses.has(id),
        actor = !!anim;
      const img =
        id === 'dummy'
          ? prop('scarecrow', map.era, time)
          : anim
            ? sprite(id, anim, facing, time)
            : prop(id, map.era, time, on);
      const scale = id === 'childWren' ? 0.8 : 1;
      let alpha = 1;
      const x = Math.round(q.x),
        y = Math.round(q.y),
        base = Math.round(worldToIso(pos.x, pos.y, ground).y);
      if (!actor) {
        const blocks = (v: Vec3) => {
          const u = worldToIso(v.x, v.y, v.z);
          return (
            Math.abs(x - u.x) < (img.width === 156 ? 51 : 22) && y > u.y - 7 && y < u.y + (img.width === 156 ? 146 : 45)
          );
        };
        if (combat ? combat.state.combatants.some((u) => blocks(u.pos)) : blocks(b.pos)) alpha = 0.37;
        if (combat) alpha *= 0.68;
      }
      const squash = id === 'mushroomSpring' && this.spring > 0 ? 0.68 : hero && b.landedMs < 90 && !combat ? 0.9 : 1;
      list.push({
        id,
        pos,
        ground,
        img,
        x,
        y,
        base,
        depth: pos.x + pos.y + (pos.z - ground) * 0.22 + (hero ? 0.025 : 0),
        flip: (facing || 's').includes('w'),
        scale,
        alpha,
        squash,
        hero,
        actor,
        bright: on && !!lights[id],
        shadow: big ? 34 : actor ? 11 : img.width === 156 ? 26 : 14,
      });
    };
    for (const e of world.visibleEntities()) {
      if (e.type === 'trigger' || e.type === 'npc' || e.type === 'foe') continue;
      const z = e.z ?? world.groundZ(e.x, e.y),
        pos = { x: e.x, y: e.y, z };
      if (e.type === 'exit') {
        const q = worldToIso(e.x, e.y, z);
        for (const i of [0, 1])
          star(this.c, q.x, q.y - 5 - i * 7 + Math.sin(t * 0.003) * 2, 5, i ? '#fff7af' : '#e7b35a');
      } else if (e.type === 'prop') add(e.prop, pos, z, undefined, 's', t, !e.active || world.test(e.active));
      else if (e.type === 'spring') add('mushroomSpring', pos, z);
      else add(world.state.opened[map.zone + '/' + map.era + '/' + e.id] ? 'open' : 'chest', pos, z);
    }
    if (combat) {
      for (const u of combat.state.combatants)
        add(
          u.heroId ?? (combat.setup.training ? 'dummy' : u.foeId) ?? 'foe',
          u.pos,
          u.home.z,
          u.ko ? 'ko' : u.anim,
          u.facing,
          reducedMotion ? 0 : u.animMs,
          true,
          true,
        );
    } else {
      for (const a of world.actors) {
        const e = a.entity;
        if (e.type === 'npc' || e.type === 'foe')
          add(
            e.type === 'npc' ? e.sprite : e.foe,
            a.pos,
            a.pos.z,
            a.moving ? 'walk' : 'idle',
            a.facing,
            t + e.id.length * 115,
          );
      }
      const followers = world.followers;
      for (let i = 0; i < followers.length; i++) {
        const v = followers[i]!;
        if (
          Math.hypot(v.pos.x - b.pos.x, v.pos.y - b.pos.y) < 0.42 ||
          (i && Math.hypot(v.pos.x - followers[0]!.pos.x, v.pos.y - followers[0]!.pos.y) < 0.36)
        )
          continue;
        add(
          v.heroId,
          v.pos,
          v.groundZ,
          v.pos.z > v.groundZ + 0.1 ? 'jump' : v.moving ? 'walk' : 'idle',
          v.facing,
          t + 120 * i,
        );
      }
      add('vesper', b.pos, b.groundZ, !b.grounded ? 'jump' : b.moving ? 'walk' : 'idle', b.facing, t, true, true);
    }
    list.sort((a, b) => a.depth - b.depth);
  }
  private shadow(e: Entry) {
    const c = this.c;
    if (!e.actor) {
      const size = e.img.width === 156 ? 38 : 19;
      c.fillStyle = '#2e174427';
      c.beginPath();
      c.ellipse(e.x + size * 0.58, e.base + 1, size * 1.15, size * 0.4, 0.22, 0, tau);
      c.fill();
      if (e.bright)
        glow(c, e.x, e.base, size * 2.25, warm.has(e.id) ? '#ffe88894' : '#52ffff6b');
    }
    c.fillStyle = '#17112c50';
    c.beginPath();
    c.ellipse(e.x, e.base, e.shadow, e.shadow * 0.41, 0, 0, tau);
    c.fill();
  }
  private draw(e: Entry, t: number) {
    const c = this.c;
    c.globalAlpha = e.alpha;
    if (e.bright)
      glow(
        c,
        e.x,
        e.y - lights[e.id]!,
        34 + Math.sin(t * 0.004) * 2,
        warm.has(e.id) ? '#ffb73499' : '#47edff96',
      );
    if (e.actor && this.frame.combat && !this.frame.reducedMotion && e.pos.z > e.ground + 0.3) {
      c.globalAlpha = 0.22;
      stamp(c, e.img, e.x, e.y + 7, e.scale, e.flip);
      c.globalAlpha = 1;
    }
    stamp(c, e.img, e.x, e.y, e.scale, e.flip, e.scale * e.squash);
    c.globalAlpha = 1;
    if (this.frame.combat && e.actor) return;
    for (const wall of this.terrain!.walls) {
      if (
        wall.z <= e.pos.z ||
        wall.i + wall.j + 1 <= e.pos.x + e.pos.y ||
        Math.abs(wall.x - e.x) > 65 ||
        wall.y > e.y + 2 ||
        wall.y + wall.img.height < e.y - 75
      )
        continue;
      if (wall.i <= Math.floor(e.pos.x) && wall.j <= Math.floor(e.pos.y)) continue;
      // Only restore the covered strip. Painting the whole tile here would erase nearby props.
      const extent = e.actor ? 23 : e.img.width === 156 ? 49 : 24;
      const left = Math.max(wall.x - 32, e.x - extent),
        right = Math.min(wall.x + 32, e.x + extent);
      const top = Math.max(wall.y, e.y - e.img.height + 2),
        bottom = Math.min(wall.y + wall.img.height, e.y + 2);
      if (right <= left || bottom <= top) continue;
      c.globalAlpha = e.hero ? 0.28 : 1;
      c.drawImage(
        wall.img,
        left - wall.x + 32,
        top - wall.y,
        right - left,
        bottom - top,
        left,
        top,
        right - left,
        bottom - top,
      );
    }
    c.globalAlpha = 1;
  }
  private ripple(still: boolean, dt: number) {
    const c = this.c,
      old = this.old!,
      { x, y } = this.project(this.pivot!),
      w = this.w,
      h = this.h;
    this.age += dt;
    const q = Math.min(1, this.age / (still ? 260 : 1000));
    const radius = Math.max(1, Math.hypot(Math.max(w - x, x), Math.max(h - y, y)) * q ** 1.3);
    c.save();
    if (still) c.globalAlpha = 1 - q;
    else {
      c.beginPath();
      c.rect(0, 0, w, h);
      c.arc(x, y, radius, 0, tau);
      c.clip('evenodd');
    }
    c.drawImage(old, 0, 0, w, h);
    c.restore();
    if (!still) {
      c.save();
      c.translate(x, y);
      c.rotate(q * 1.6);
      const corona = c.createRadialGradient(0, 0, Math.max(0, radius - 42), 0, 0, radius + 20);
      corona.addColorStop(0, '#ffc15800');
      corona.addColorStop(0.66, '#ffd66a78');
      corona.addColorStop(1, '#ffc15800');
      c.fillStyle = corona;
      c.fillRect(-radius - 20, -radius - 20, radius * 2 + 40, radius * 2 + 40);
      for (const j of [-12, 0, 6]) {
        c.beginPath();
        c.arc(0, 0, Math.max(1, radius + j), 0, tau);
        c.strokeStyle = j ? '#fff4a8bb' : '#ffc141';
        c.lineWidth = j ? 2 : 6;
        c.stroke();
      }
      for (let i = 0; i < 60; i++) {
        c.rotate(tau / 60);
        c.fillStyle = '#fff3ae';
        c.fillRect(radius - 6, 0, i % 5 ? 6 : 19, i % 5 ? 2 : 4);
        if (i % 5 === 0) star(c, radius, 0, 10, '#fffce1');
        if (i === 11 || i === 34) {
          c.fillStyle = '#ffe681b0';
          c.fillRect(0, -2, radius * 0.9, 4);
          star(c, radius * 0.9, 0, 17, '#fffbd7');
        }
      }
      c.restore();
    }
    if (q >= 1) this.old = undefined;
  }
}
