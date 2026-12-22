import {
  COYOTE_MS,
  GRAVITY,
  HERO_IDS,
  INTERACT_RANGE,
  JUMP_BUFFER_MS,
  JUMP_VELOCITY,
  MAX_LEVEL,
  PLAYER_RADIUS,
  SPRING_VELOCITY,
  STEP_UP,
  WALK_SPEED,
  type BattleResult,
  type BattleSetup,
  type Condition,
  type DialogueView,
  type Effect,
  type EntityDef,
  type EquipSlot,
  type EraId,
  type Follower,
  type GameContent,
  type GameState,
  type HeroId,
  type InputState,
  type InteractHint,
  type IWorldSim,
  type LevelUp,
  type MapDef,
  type PlayerBody,
  type Settings,
  type StatKey,
  type Vec2,
  type Vec3,
  type WorldActor,
  type WorldEvent,
  type ZoneId,
} from '../types';
import { distance, Floor, keyAt, landings, matches, nextSeed, pit, resolveMap, tile } from './navigation';
import { facingOf, screenDirToWorld } from './iso';
import { createNewGame, DEFAULT_SETTINGS, stats } from './save';

type Spot = readonly [number, number];
/** Where the others stand after a warp or era shift, best first. */
const PARTY_SPOTS: readonly (readonly ['pip' | 'lyra', readonly Spot[]])[] = [
  ['pip', [[-0.8, 0.15], [-0.6, 0.6], [0.15, -0.8], [0, 0.8]]],
  ['lyra', [[0.15, -0.8], [0.6, -0.6], [0.8, 0], [0, 0.8], [-0.6, -0.6]]],
];
type TrailPoint = Omit<Follower, 'heroId'> & { at: number };
export class WorldSim implements IWorldSim {
  readonly body: PlayerBody;
  readonly followers: Follower[] = [];
  actors: WorldActor[] = [];
  dialogue: DialogueView | null = null;
  private floor!: Floor;
  private events: WorldEvent[] = [];
  private safe: Vec3;
  private coyote = 0;
  private buffer = 0;
  private grace = 0;
  private stride = 0;
  private trail: TrailPoint[] = [];
  private trailMs = 0;
  private patrol = new Map<string, number>();
  private entered = new Set<string>();
  private landingCache = new WeakMap<MapDef, Map<string, { floor: Floor; safe: Set<number> }>>();
  private pause = false;
  constructor(
    private content: GameContent,
    readonly state: GameState = createNewGame(content),
    private settings: Settings = DEFAULT_SETTINGS,
  ) {
    this.body = {
      pos: state.pos,
      vel: { x: 0, y: 0, z: 0 },
      groundZ: 0,
      grounded: true,
      facing: state.facing,
      moving: false,
      landedMs: 500,
    };
    this.safe = { ...state.pos };
    this.refresh();
    this.place(this.floor.nearest(state.pos) ?? state.pos);
  }
  get map() {
    return this.floor.map;
  }
  visibleEntities() {
    return this.map.entities;
  }
  tileAt(x: number, y: number) {
    return tile(this.map, x, y);
  }
  groundZ(x: number, y: number) {
    return this.tileAt(x, y)?.z ?? 0;
  }
  test(c?: Condition) {
    return matches(c, this.state.flags, this.state.items, this.state.heroes.vesper.level);
  }
  drainEvents() {
    return this.events.splice(0);
  }
  private key(id: string) {
    return [this.state.zone, this.state.era, id].join('/');
  }
  private refresh(reset = false, floor?: Floor) {
    const s = this.state;
    this.floor = floor ?? new Floor(resolveMap(this.content.maps[s.zone][s.era], (c) => this.test(c)));
    if (reset) {
      this.actors = [];
      this.patrol.clear();
      this.entered.clear();
    }
    this.actors = this.map.entities.flatMap((e) => {
      if ((e.type !== 'npc' && e.type !== 'foe') || s.defeated[this.key(e.id)]) return [];
      const old = this.actors.find((a) => a.id === e.id);
      return [
        old ?? {
          id: e.id,
          entity: e,
          pos: { x: e.x, y: e.y, z: e.z ?? this.groundZ(e.x, e.y) },
          facing: e.type === 'npc' ? (e.facing ?? 's') : 's',
          moving: false,
          mode: 'idle',
        },
      ];
    });
    const p = this.body.pos;
    this.body.groundZ = this.groundZ(p.x, p.y);
    if (this.body.grounded) p.z = this.body.groundZ;
  }
  private place(q: Vec3) {
    const b = this.body;
    Object.assign(b.pos, q);
    this.safe = { ...q };
    b.groundZ = q.z;
    b.grounded = true;
    b.moving = false;
    b.vel = { x: 0, y: 0, z: 0 };
    this.buffer = this.coyote = 0;
    // Gather the party around the leader, then lay a trail through them so they fall in line.
    const taken: Vec3[] = [];
    this.followers.length = 0;
    for (const [heroId, spots] of PARTY_SPOTS) {
      const spot = spots
        .map(([dx, dy]) => this.floor.stand({ x: q.x + dx, y: q.y + dy }))
        .find((p) => p && Math.abs(p.z - q.z) <= STEP_UP && taken.every((o) => distance(o, p) > 0.6));
      const pos = { ...(spot ?? q) };
      taken.push(pos);
      this.followers.push({ heroId, pos, groundZ: pos.z, facing: b.facing, moving: false });
    }
    this.trailMs = 430;
    this.trail = [];
    const path = [taken[1]!, taken[0]!, q];
    for (let at = 0; at <= 430; at += 43) {
      const leg = at < 215 ? 0 : 1,
        k = at / 215 - leg,
        from = path[leg]!,
        to = path[leg + 1]!;
      const pos = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, z: 0 };
      pos.z = this.groundZ(pos.x, pos.y);
      this.trail.push({ at, pos, groundZ: pos.z, moving: true, facing: b.facing });
    }
  }
  shiftEra(to: EraId) {
    if (this.dialogue) return false;
    const s = this.state,
      base = this.content.maps[s.zone][to],
      from = s.era;
    if (!base) return false;
    const key = JSON.stringify([s.flags, s.items, s.heroes.vesper.level]);
    let cache = this.landingCache.get(base);
    if (!cache) {
      cache = new Map();
      this.landingCache.set(base, cache);
    }
    let entry = cache.get(key);
    if (!entry) {
      const floor = new Floor(resolveMap(base, (c) => this.test(c)));
      entry = { floor, safe: landings(floor, (c) => this.test(c)) };
      cache.clear();
      cache.set(key, entry);
    }
    const { floor, safe } = entry;
    const foes = floor.map.entities.filter((e) => e.type === 'foe' && !s.defeated[[s.zone, to, e.id].join('/')]);
    const q = floor.nearest(s.pos, (p) => safe.has(keyAt(base, p)) && foes.every((f) => distance(f, p) > 0.85));
    if (!q) return false;
    s.era = to;
    this.refresh(true, floor);
    this.place(q);
    this.grace = 1100;
    this.events.push({ type: 'eraShift', from, to, pos: { ...q } });
    return true;
  }
  private warp(zone: ZoneId, era: EraId, p: Vec2) {
    if (zone !== this.state.zone) this.state.defeated = {};
    Object.assign(this.state, { zone, era });
    this.refresh(true);
    this.place(this.floor.nearest(p) ?? { ...this.map.spawn, z: 0 });
    this.grace = 1300;
    this.pause = true;
    for (const e of this.map.entities)
      if (e.type === 'exit' && distance(e, this.body.pos) <= e.radius) this.entered.add(e.id);
    this.events.push({ type: 'zoneChange', zone, era });
  }
  tick(dtMs: number, input: InputState) {
    if (this.dialogue || !Number.isFinite(dtMs) || dtMs < 0) return;
    this.pause = false;
    if (input.interactPressed && this.body.grounded) {
      const hint = this.hint();
      if (hint) {
        this.interact(this.map.entities.find((e) => e.id === hint.entityId)!);
        return;
      }
    }
    if (input.jumpPressed) this.buffer = JUMP_BUFFER_MS;
    const dir = screenDirToWorld(input.dx, input.dy);
    for (let left = Math.min(dtMs, 5000); left > 0 && !this.dialogue && !this.pause; left -= 8) {
      const ms = Math.min(left, 8);
      this.state.playMs += ms;
      this.grace = Math.max(0, this.grace - ms);
      this.move(ms, dir);
      this.moveActors(ms);
      if (this.body.grounded && !this.pause) this.checkTriggers();
    }
  }
  private move(ms: number, dir: Vec2) {
    const b = this.body,
      p = b.pos,
      v = b.vel,
      dt = ms / 1000;
    b.landedMs += ms;
    if (b.grounded) this.coyote = COYOTE_MS;
    if (this.buffer > 0 && this.coyote > 0) {
      v.z = JUMP_VELOCITY;
      b.grounded = false;
      this.buffer = this.coyote = 0;
      this.events.push({ type: 'jump' });
    }
    this.buffer -= ms;
    this.coyote -= ms;
    const old = { ...p };
    // An immediate take-off with softer changes of direction in the air.
    const blend = b.grounded || v.z === JUMP_VELOCITY ? 1 : 1 - Math.exp(-24 * dt);
    for (const axis of ['x', 'y'] as const) {
      v[axis] += (dir[axis] * WALK_SPEED - v[axis]) * blend;
      const q = { ...p, [axis]: p[axis] + v[axis] * dt };
      const t = this.tileAt(q.x, q.y);
      if (
        t &&
        this.floor.clear(q, p.z + (b.grounded ? STEP_UP : 0), PLAYER_RADIUS, p) &&
        (pit(t) || !pit(this.tileAt(p.x, p.y)!) || distance(q, this.safe) < 3)
      ) {
        p[axis] = q[axis];
      } else v[axis] = 0;
    }
    const d = distance(p, old);
    b.moving = d > 0.00001;
    b.facing = this.state.facing = facingOf(dir.x, dir.y, b.facing);
    const t = this.tileAt(p.x, p.y)!;
    b.groundZ = t.z;
    if (b.grounded && (pit(t) || p.z - t.z > STEP_UP)) b.grounded = false;
    if (!b.grounded) {
      p.z += v.z * dt - (GRAVITY * dt * dt) / 2;
      v.z -= GRAVITY * dt;
      if (v.z <= 0 && pit(t) && p.z <= Math.min(this.safe.z - 0.14, t.z)) {
        this.events.push({ type: 'splash', pos: { ...p } });
        this.place(this.safe);
        this.grace = 900;
        this.pause = true;
        return;
      }
      if (!pit(t) && v.z <= 0 && p.z <= t.z) {
        b.grounded = true;
        b.landedMs = 0;
        this.events.push({ type: 'land', hard: v.z < -9 });
      }
    }
    if (b.grounded) {
      p.z = t.z;
      v.z = 0;
      if (this.floor.stand(p)) this.safe = { ...p };
      this.stride += d;
      if (this.stride > 0.64) {
        this.stride -= 0.64;
        this.state.steps++;
        this.events.push({ type: 'step' });
      }
      const pad = this.map.entities.find((e) => e.type === 'spring' && distance(e, p) < 0.48);
      if (pad?.type === 'spring') {
        b.grounded = false;
        v.z = pad.power ?? SPRING_VELOCITY;
        this.coyote = 0;
        this.events.push({ type: 'spring', pos: { ...p } });
      }
    }
    // The trail grows with distance walked, not time, so the party keeps its spacing at rest.
    // Anyone caught over water still finishes the path to solid ground.
    const stranded = this.followers.some((f) => pit(this.tileAt(f.pos.x, f.pos.y)!));
    const travelling = stranded || d > WALK_SPEED * dt * 0.2;
    this.trailMs += stranded ? ms : Math.min(ms, (d / WALK_SPEED) * 1000);
    const at = this.trailMs;
    this.trail.push({ at, pos: { ...p }, groundZ: b.groundZ, moving: b.moving, facing: b.facing });
    while (this.trail.length > 1 && this.trail[1]!.at <= at - 430) this.trail.shift();
    this.followers.forEach((f, i) => {
      const sample = this.trail.findLast((s) => s.at <= at - 215 * (i + 1));
      if (!sample) return;
      // Caught mid-jump when the leader stopped: drop straight down.
      if (!travelling) sample.pos.z = Math.max(sample.groundZ, sample.pos.z - 9 * dt);
      Object.assign(f, { ...sample, pos: { ...sample.pos }, moving: sample.moving && travelling });
    });
  }
  private moveActors(ms: number) {
    const b = this.body;
    for (const a of this.actors) {
      const e = a.entity;
      if (e.type !== 'foe' || e.dialogue) continue;
      const p = a.pos,
        d = distance(p, b.pos),
        range = e.aggroRange ?? 3;
      if (!this.grace && d < 0.68 && b.pos.z >= p.z - 0.1 && b.pos.z - p.z < 0.85 && (b.grounded || b.vel.z < 0)) {
        const jump = !b.grounded || b.landedMs < 65;
        this.begin(e.encounterId, e.id, jump ? 'jump' : 'none');
        return;
      }
      if (!this.grace && d < (a.mode === 'chase' ? range + 2 : range) && distance(p, e) < range + 4)
        a.mode = 'chase';
      else if (a.mode === 'chase') a.mode = 'return';
      else if (a.mode !== 'return') a.mode = e.patrol?.length ? 'patrol' : 'idle';
      const idx = this.patrol.get(e.id) ?? 0;
      const target = a.mode === 'chase' ? b.pos : a.mode === 'patrol' ? (e.patrol?.[idx] ?? e) : e;
      const len = distance(p, target);
      a.moving = false;
      if (len < 0.06) {
        if (a.mode === 'patrol') this.patrol.set(e.id, (idx + 1) % e.patrol!.length);
        if (a.mode === 'return') a.mode = 'idle';
        continue;
      }
      const speed = (e.speed ?? 2.15) * (a.mode === 'patrol' ? 0.42 : 1);
      for (const axis of ['x', 'y'] as const) {
        const q = this.floor.stand({
          ...p,
          [axis]: p[axis] + (target[axis] - p[axis]) * Math.min(1, (speed * ms) / 1000 / len),
        });
        if (q && Math.abs(p.z - q.z) <= STEP_UP && q[axis] !== p[axis]) {
          Object.assign(p, q);
          a.moving = true;
        }
      }
      a.facing = facingOf(target.x - p.x, target.y - p.y, a.facing);
      if (!a.moving && a.mode === 'patrol') this.patrol.set(e.id, (idx + 1) % e.patrol!.length);
    }
  }
  private checkTriggers() {
    for (const e of this.map.entities) {
      if (e.type !== 'trigger' && e.type !== 'exit') continue;
      if (distance(e, this.body.pos) > e.radius) {
        this.entered.delete(e.id);
        continue;
      }
      if (this.entered.has(e.id)) continue;
      this.entered.add(e.id);
      if (e.type === 'exit') {
        this.interact(e);
        return;
      }
      if (e.once && this.state.opened[this.key(e.id)]) continue;
      if (e.once) this.state.opened[this.key(e.id)] = true;
      if (e.effects) this.apply(e.effects);
      if (e.dialogueId && !this.pause) this.startDialogue(e.dialogueId);
      return;
    }
  }
  hint(): InteractHint | null {
    let best: InteractHint | null = null,
      dist = Infinity;
    for (const e of this.map.entities) {
      const p = { x: e.x, y: e.y, z: e.z ?? this.groundZ(e.x, e.y) },
        d = distance(p, this.body.pos);
      const ground = this.tileAt(e.x, e.y);
      // Waterfalls and other waterfront props can be examined from their bank.
      const onWater = e.type === 'prop' && ground && pit(ground);
      if (d >= dist || d > INTERACT_RANGE || (!onWater && Math.abs(p.z - this.body.pos.z) > 1.1)) continue;
      let name = '',
        verb = 'Examine';
      switch (e.type) {
        case 'prop':
          if (!e.dialogue) continue;
          name = e.prop.replace(/([A-Z])/g, ' $1');
          name = name[0]!.toUpperCase() + name.slice(1);
          verb = e.verb ?? verb;
          break;
        case 'chest':
          if (this.state.opened[this.key(e.id)]) continue;
          name = 'Chest';
          verb = 'Open';
          break;
        case 'npc':
          name = e.name;
          verb = 'Talk';
          break;
        case 'foe':
          if (!e.dialogue) continue;
          name = this.content.foes[e.foe].name;
          verb = 'Challenge';
          break;
        case 'exit':
          name = e.label;
          verb = 'Travel';
          break;
        default:
          continue;
      }
      best = { name, verb, pos: p, entityId: e.id };
      dist = d;
    }
    return best;
  }
  private interact(e: EntityDef) {
    if (e.type === 'exit') {
      if (this.test(e.requires)) this.warp(e.to.zone, e.to.era ?? this.state.era, e.to);
      else if (e.blockedDialogue) this.startDialogue(e.blockedDialogue);
    } else if (e.type === 'chest') {
      this.state.opened[this.key(e.id)] = true;
      if (e.itemId) this.add(e.itemId, e.qty ?? 1);
      this.state.gold += e.gold ?? 0;
      this.events.push({
        type: 'chest',
        itemId: e.itemId,
        qty: e.qty,
        gold: e.gold,
        pos: { x: e.x, y: e.y, z: e.z ?? this.groundZ(e.x, e.y) },
      });
      this.refresh();
    } else if ('dialogue' in e) {
      const ref = e.dialogue?.find((r) => this.test(r.when));
      if (ref) this.startDialogue(ref.dialogueId);
    }
  }
  startDialogue(id: string) {
    const d = this.content.dialogues[id];
    if (!d) return;
    this.events.push({ type: 'dialogueStart' });
    this.node(id, d.start);
  }
  private node(dialogueId: string, nodeId: string) {
    const node = this.content.dialogues[dialogueId]!.nodes[nodeId]!;
    this.dialogue = {
      dialogueId,
      nodeId,
      node,
      choices: (node.choices ?? [])
        .map((c, index) => ({ ...c, index }))
        .filter((c) => this.test(c.when))
        .map(({ text, index }) => ({ text, index })),
    };
  }
  advanceDialogue() {
    if (!this.dialogue?.choices.length) this.leave();
  }
  choose(index: number) {
    if (this.dialogue?.choices.some((c) => c.index === index)) this.leave(index);
  }
  private leave(index?: number) {
    const d = this.dialogue;
    if (!d) return;
    const choice = index === undefined ? undefined : d.node.choices?.[index];
    const effects = [...(d.node.effects ?? []), ...(choice?.effects ?? [])];
    const next = choice ? choice.next : d.node.next;
    this.dialogue = null;
    const ends =
      !next ||
      effects.some((e) =>
        ['battle', 'warp', 'shiftEra', 'openShop', 'openSave', 'dojo', 'ending'].includes(e.type),
      );
    if (ends) this.events.push({ type: 'dialogueEnd' });
    this.apply(effects);
    if (!ends) this.node(d.dialogueId, next);
  }
  apply(effects: readonly Effect[]) {
    if (!effects.length) return;
    const before = this.quests(),
      s = this.state;
    const deferred: Effect[] = [];
    for (const e of effects) {
      switch (e.type) {
        case 'setFlag':
          s.flags[e.flag] = e.value ?? true;
          this.events.push({ type: 'flag', flag: e.flag });
          break;
        case 'gold':
          s.gold = Math.max(0, s.gold + e.amount);
          break;
        case 'giveItem':
          this.add(e.itemId, e.qty ?? 1);
          break;
        case 'takeItem':
          this.add(e.itemId, -(e.qty ?? 1));
          break;
        case 'healParty':
          this.heal();
          break;
        case 'toast':
          this.events.push(e);
          break;
        default:
          deferred.push(e);
      }
    }
    this.refresh();
    for (const q of this.quests())
      if (before.find((old) => old.id === q.id)?.stepIndex !== q.stepIndex)
        this.events.push({ type: 'questUpdate', questId: q.id });
    for (const e of deferred) {
      if (e.type === 'warp') this.warp(e.zone, e.era ?? s.era, e);
      if (e.type === 'shiftEra') this.shiftEra(e.era);
    }
    for (const e of deferred)
      switch (e.type) {
        case 'battle':
          this.begin(e.encounterId);
          break;
        case 'openShop':
          this.events.push({ type: 'shop', shopId: e.shopId });
          break;
        case 'openSave':
          this.events.push({ type: 'save' });
          break;
        case 'dojo':
          this.events.push(e);
          break;
        case 'ending': {
          const ending = this.content.endings.find((a) => this.test(a.when));
          if (ending) this.events.push({ type: 'ending', endingId: ending.id });
        }
      }
  }
  quests() {
    return this.content.quests
      .filter((q) => this.test(q.startWhen))
      .map((q) => {
        const steps = q.steps.map((s) => ({ text: s.text, done: this.test(s.doneWhen), eraHint: s.eraHint }));
        const i = steps.findIndex((s) => !s.done);
        return {
          id: q.id,
          name: q.name,
          summary: q.summary,
          main: q.main,
          steps,
          done: i < 0,
          stepIndex: i < 0 ? steps.length : i,
        };
      });
  }
  private add(id: string, n: number) {
    const items = this.state.items;
    items[id] = Math.max(0, (items[id] ?? 0) + n);
    if (!items[id]) delete items[id];
  }
  buy(id: string) {
    const item = this.content.items[id];
    if (
      !item ||
      this.state.gold < item.price ||
      !Object.values(this.content.shops).some((s) => s.stock.some((t) => t.itemId === id && this.test(t.when)))
    )
      return false;
    this.state.gold -= item.price;
    this.add(id, 1);
    this.refresh();
    return true;
  }
  sell(id: string) {
    const item = this.content.items[id];
    if (!item || item.kind === 'key' || !this.state.items[id]) return false;
    this.state.gold += Math.floor(item.price / 2);
    this.add(id, -1);
    this.refresh();
    return true;
  }
  useItem(id: string, target: HeroId) {
    const use = this.content.items[id]?.use;
    if (!this.state.items[id] || !use || use.target === 'enemy') return false;
    let changed = false;
    for (const hero of use.target === 'allAllies' ? HERO_IDS : [target]) {
      const h = this.state.heroes[hero],
        st = this.heroStats(hero);
      if ((!h.hp && !use.revive) || (h.hp && use.revive)) continue;
      const hp = Math.min(
        st.maxHp,
        h.hp + (use.healHp ?? 0) + (use.revive ? Math.max(1, Math.round(st.maxHp * use.revive)) : 0),
      );
      const mp = Math.min(st.maxMp, h.mp + (use.healMp ?? 0));
      changed ||= hp !== h.hp || mp !== h.mp;
      h.hp = hp;
      h.mp = mp;
    }
    if (changed) {
      this.add(id, -1);
      this.refresh();
      this.events.push({ type: 'healed' });
    }
    return changed;
  }
  heroStats(id: HeroId) {
    return stats(this.content, this.state.heroes[id]);
  }
  equipPreview(id: HeroId, slot: EquipSlot, itemId: string | null) {
    const h = this.state.heroes[id];
    return stats(this.content, { ...h, equip: { ...h.equip, [slot]: itemId } });
  }
  equip(id: HeroId, slot: EquipSlot, itemId: string | null) {
    const h = this.state.heroes[id],
      old = h.equip[slot],
      e = itemId && this.content.items[itemId]?.equip;
    if (itemId !== null && (!this.state.items[itemId] || !e || e.slot !== slot || !e.heroes.includes(id)))
      return false;
    h.equip[slot] = itemId;
    if (old) this.add(old, 1);
    if (itemId) this.add(itemId, -1);
    const st = this.heroStats(id);
    h.hp = Math.min(h.hp, st.maxHp);
    h.mp = Math.min(h.mp, st.maxMp);
    this.refresh();
    return true;
  }
  learnedTechs(id?: HeroId) {
    return Object.values(this.content.techs)
      .filter(
        (t) =>
          (!id || t.heroes.includes(id)) && t.heroes.every((h) => this.state.heroes[h].level >= t.unlockLevel),
      )
      .map((t) => t.id);
  }
  xpToNext(id: HeroId) {
    const h = this.state.heroes[id];
    return { have: h.xp, need: h.level === MAX_LEVEL ? 0 : 15 + h.level * 15 };
  }
  private heal() {
    for (const id of HERO_IDS) {
      const st = this.heroStats(id);
      Object.assign(this.state.heroes[id], { hp: st.maxHp, mp: st.maxMp });
    }
    this.events.push({ type: 'healed' });
  }
  rest() {
    const { zone, era } = this.state;
    this.state.bench = { zone, era, x: this.safe.x, y: this.safe.y };
    this.state.defeated = {};
    this.heal();
    this.refresh(true);
    this.grace = 2500;
  }
  recoverAtBench() {
    const b = this.state.bench;
    this.warp(b.zone, b.era, b);
    this.heal();
  }
  private begin(id: string, foeEntityId?: string, firstStrike: BattleSetup['firstStrike'] = 'none') {
    const actor = this.actors.find(
      (a) => a.entity.type === 'foe' && (foeEntityId ? a.id === foeEntityId : a.entity.encounterId === id),
    );
    const setup = this.encounterSetup(id, { foeEntityId: actor?.id, center: actor?.pos, firstStrike });
    this.pause = true;
    this.events.push({ type: 'battle', setup });
  }
  encounterSetup(
    encounterId: string,
    opts: { center?: Vec2; firstStrike?: BattleSetup['firstStrike']; foeEntityId?: string } = {},
  ): BattleSetup {
    const s = this.state,
      enc = this.content.encounters[encounterId]!;
    const center = this.floor.nearest(opts.center ?? s.pos) ?? this.safe,
      radius = 5;
    const occupied: Vec3[] = [];
    function inRange(p: Vec3) {
      return distance(center, p) <= radius && occupied.every((q) => distance(q, p) > 0.8);
    }
    const put = (dx: number, dy: number) => {
      const v = this.floor.nearest({ x: center.x + dx, y: center.y + dy }, inRange) ?? { ...center };
      occupied.push(v);
      return v;
    };
    const foes = enc.foes.map((f) => ({ foeId: f.foe, pos: put(f.dx, f.dy) }));
    const heroes = HERO_IDS.map((heroId, i) => {
      const h = s.heroes[heroId],
        angle = ((i * 2) / 3 + 0.75) * Math.PI;
      const perks = Object.values(h.equip).flatMap((id) =>
        id ? (this.content.items[id]?.equip?.perks ?? []) : [],
      );
      return {
        heroId,
        level: h.level,
        hp: h.hp,
        mp: h.mp,
        stats: this.heroStats(heroId),
        perks,
        techs: this.learnedTechs(heroId),
        // Pip flanks from the side: straight behind a tall foe, the sprite would hide him.
        pos:
          heroId === 'pip'
            ? put(1.4, -4.7)
            : put(Math.cos(angle) * 3.9 + 0.55, Math.sin(angle) * 3.9 - 0.55),
      };
    });
    s.rngSeed = nextSeed(s.rngSeed);
    return {
      encounterId,
      seed: s.rngSeed,
      foeEntityId: opts.foeEntityId,
      zone: s.zone,
      era: s.era,
      boss: enc.boss,
      canFlee: enc.canFlee,
      firstStrike: opts.firstStrike ?? 'none',
      center,
      radius,
      heroes,
      foes,
      items: { ...s.items },
      flags: { ...s.flags },
      options: { atbMode: this.settings.atbMode, relaxedTiming: this.settings.relaxedTiming },
    };
  }
  applyBattleResult(setup: BattleSetup, result: BattleResult) {
    const ups: LevelUp[] = [],
      s = this.state;
    this.grace = 3500;
    if (setup.training || result.outcome === 'defeat') return ups;
    for (const { heroId, hp, mp } of result.heroes) Object.assign(s.heroes[heroId], { hp, mp });
    s.items = { ...result.items };
    for (const { foeId } of setup.foes) {
      const entry = (s.bestiary[foeId] ??= { seen: 0, beaten: 0 });
      entry.seen++;
      if (result.outcome === 'victory') entry.beaten++;
    }
    if (result.outcome !== 'victory') {
      this.refresh();
      return ups;
    }
    if (setup.foeEntityId && !setup.boss) s.defeated[this.key(setup.foeEntityId)] = true;
    s.gold += result.gold;
    for (const id of result.drops) this.add(id, 1);
    const previous = this.learnedTechs();
    for (const id of HERO_IDS) {
      const h = s.heroes[id],
        from = h.level,
        base = this.heroStats(id);
      h.xp += result.xp;
      while (h.level < MAX_LEVEL && h.xp >= this.xpToNext(id).need) {
        h.xp -= this.xpToNext(id).need;
        h.level++;
      }
      if (h.level === MAX_LEVEL) h.xp = 0;
      if (h.level !== from) {
        const st = this.heroStats(id),
          gains: Partial<typeof st> = {};
        for (const k of Object.keys(base) as StatKey[]) gains[k] = st[k] - base[k];
        h.hp = st.maxHp;
        h.mp = st.maxMp;
        ups.push({ heroId: id, from, to: h.level, gains, newTechs: [] });
      } else h.hp = Math.max(1, h.hp);
    }
    for (const u of ups) u.newTechs = this.learnedTechs(u.heroId).filter((id) => !previous.includes(id));
    const enc = this.content.encounters[setup.encounterId]!;
    this.refresh();
    this.apply(enc.onWin);
    if (enc.winDialogue) this.startDialogue(enc.winDialogue);
    return ups;
  }
}

export function createBossRushSetup(
  content: GameContent,
  index: number,
  carry: BattleResult | null,
  settings: Settings,
) {
  const rush = content.bossRush,
    state = createNewGame(content);
  const encounterId = rush.encounterIds[index]!;
  const location = Object.values(content.maps)
    .flatMap((zone) => Object.values(zone))
    .find((m) => m.entities.some((e) => e.type === 'foe' && e.encounterId === encounterId));
  if (location) {
    state.zone = location.zone;
    state.era = location.era;
    state.pos = { ...location.spawn, z: 0 };
  }
  state.items = { ...(carry?.items ?? rush.items) };
  for (const id of HERO_IDS) {
    const h = state.heroes[id];
    h.level = rush.level;
    h.equip = { ...rush.equip[id] };
    const st = stats(content, h),
      last = carry?.heroes.find((a) => a.heroId === id);
    h.hp = last ? Math.min(st.maxHp, last.hp + Math.ceil(0.25 * st.maxHp)) : st.maxHp;
    h.mp = last ? Math.min(st.maxMp, last.mp + Math.ceil(0.25 * st.maxMp)) : st.maxMp;
  }
  const center = location?.entities.find((e) => e.type === 'foe' && e.encounterId === encounterId);
  return new WorldSim(content, state, settings).encounterSetup(encounterId, { center });
}
export function createTrainingSetup(world: IWorldSim, content: GameContent) {
  const encounter = content.encounters.training ?? Object.values(content.encounters).find((e) => !e.boss)!;
  const setup = world.encounterSetup(encounter.id);
  setup.foes = setup.foes.slice(0, 1);
  setup.canFlee = true;
  setup.training = true;
  for (const h of setup.heroes) {
    h.hp = h.stats.maxHp;
    h.mp = h.stats.maxMp;
  }
  return setup;
}
