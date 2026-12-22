/**
 * Plays the story from New Journey to an ending using only what a player can do: hold a direction,
 * press jump, press interact, pick dialogue choices, shift eras and give battle commands.
 * Routes are planned on tiles, but every step is walked by the real physics, so an unreachable
 * quest target, a physics/graph mismatch or a softlock fails here.
 */
import { expect, it } from 'vitest';
import { CONTENT as C } from '../src/data';
import { CombatSim, WorldSim, createNewGame, loadGame, saveGame } from '../src/engine';
import { centerOf, distance, Floor, keyAt, pit, tile } from '../src/engine/navigation';
import type { BattleSetup, EntityDef, EraId, TechId, Vec2, WorldEvent } from '../src/types';

const DT = 16;

class Player {
  world = new WorldSim(C, createNewGame(C));
  log: string[] = [];
  ending: string | null = null;
  battles = 0;
  defeats = 0;
  battleMs = 0;
  private banned = new Set<string>();

  constructor() {
    this.world.startDialogue(C.start.introDialogue);
    this.events();
  }
  get level() {
    return this.world.state.heroes.vesper.level;
  }
  private where() {
    const s = this.world.state;
    return `${s.zone}/${s.era} (${s.pos.x.toFixed(1)}, ${s.pos.y.toFixed(1)}, ${s.pos.z.toFixed(1)}) lv ${this.level}`;
  }
  private fail(why: string): never {
    throw new Error(`${why} at ${this.where()}\n${this.log.slice(-12).join('\n')}`);
  }

  /** Talk through any open conversation, taking the first choice (the "go ahead" one). */
  private talk() {
    for (let i = 0; this.world.dialogue; i++) {
      if (i > 80) this.fail('conversation never ends');
      const d = this.world.dialogue;
      if (d.choices.length) this.world.choose(d.choices[0]!.index);
      else this.world.advanceDialogue();
    }
  }
  private events() {
    for (let i = 0; i < 20; i++) {
      this.talk();
      const list: WorldEvent[] = this.world.drainEvents();
      if (!list.length) return;
      for (const e of list) {
        if (e.type === 'battle') this.fight(e.setup);
        if (e.type === 'save') this.world.rest();
        if (e.type === 'ending') this.ending = e.endingId;
      }
    }
    this.fail('events never settle');
  }
  /** A competent but human player: GOOD timing, heals when hurt. */
  private fight(setup: BattleSetup) {
    this.battles++;
    const b = new CombatSim(C, setup);
    for (let i = 0; i < 20000 && !b.result(); i++) {
      if (b.state.phase === 'command') {
        const s = b.state;
        const actor = s.activeUid!;
        const target = s.combatants.find((u) => u.foeId && !u.ko)!.uid;
        const down = s.combatants.find((u) => u.heroId && u.ko);
        const hurt = s.combatants.filter((u) => u.heroId && !u.ko && u.hp < u.stats.maxHp * 0.55);
        const want: TechId = actor === 'lyra' ? (hurt.length ? 'starmend' : 'prismRay') : actor === 'vesper' ? 'crescentCut' : hurt.length ? 'patchUp' : 'gravityClank';
        const friendly = !!C.techs[want].heal;
        const done =
          (down && b.command({ type: 'item', itemId: 'revive', targetUid: down.uid })) ||
          ((setup.boss || friendly) && b.command({ type: 'tech', techId: want, targetUid: friendly ? (hurt[0]?.uid ?? actor) : target })) ||
          b.command({ type: 'attack', targetUid: target });
        if (!done) this.fail('no legal command in ' + setup.encounterId);
      }
      const p = b.prompt();
      if (p && (p.kind === 'charge' || p.msToBeat <= 110)) b.press();
      b.update(33);
      this.battleMs += 33;
      b.drainEvents();
    }
    const result = b.result() ?? this.fail('battle never ends: ' + setup.encounterId);
    this.world.applyBattleResult(setup, result);
    this.log.push(`${setup.encounterId}: ${result.outcome} in ${result.stats.turns} turns`);
    if (result.outcome === 'defeat') {
      this.defeats++;
      this.world.recoverAtBench();
    }
    this.talk();
  }

  private route(goal: (p: Vec2, z: number) => boolean): { to: Vec2; jump: boolean; key: string }[] | null {
    const map = this.world.map;
    const floor = new Floor(map);
    const era = this.world.state.zone + this.world.state.era;
    const start = floor.nearest(centerOf(map, keyAt(map, this.world.state.pos)));
    if (!start) return null;
    const springs = map.entities.filter((e) => e.type === 'spring');
    const from = new Map<number, { prev: number; jump: boolean } | null>([[keyAt(map, start), null]]);
    for (const [i] of from) {
      const a = floor.stand(centerOf(map, i))!;
      if (goal(a, a.z)) {
        const path = [];
        for (let k = i, e = from.get(k); ; k = e.prev, e = from.get(k)) {
          path.unshift({ to: centerOf(map, k), jump: !!e?.jump, key: `${era}:${e?.prev}>${k}` });
          if (!e) return path;
        }
      }
      const rise = springs.some((s) => distance(s, a) < 0.48) ? 3 : 1;
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const)
        for (let n = 1; n <= 3; n++) {
          const p = { x: a.x + dx * n, y: a.y + dy * n };
          const t = tile(map, p.x, p.y);
          if (!t || t.solid || (!pit(t) && t.z > a.z + rise)) break;
          if (pit(t)) continue;
          const k = keyAt(map, p);
          if (floor.stand(p) && !from.has(k) && !this.banned.has(`${era}:${i}>${k}`))
            from.set(k, { prev: i, jump: rise === 1 && (n > 1 || t.z - a.z > 0.5) });
          break;
        }
    }
    return null;
  }
  private step(to: Vec2 | null, jumpPressed = false, interactPressed = false) {
    const p = this.world.state.pos;
    const w = to ? { x: to.x - p.x, y: to.y - p.y } : { x: 0, y: 0 };
    const len = Math.hypot(w.x, w.y) || 1;
    const power = Math.min(1, len / 0.12);
    this.world.tick(DT, {
      dx: (((w.x - w.y) / 2 / len) * power * Math.SQRT2),
      dy: (((w.x + w.y) / 2 / len) * power * Math.SQRT2),
      jumpPressed, interactPressed,
    });
    this.events();
  }
  /** Walk until the goal holds. Interrupted by fights, splashes and falls like anyone else. */
  goTo(goal: (p: Vec2, z: number) => boolean, what: string) {
    const place = () => this.world.state.zone + this.world.state.era;
    const home = place();
    for (let tries = 0; tries < 60; tries++) {
      if (place() !== home) return false;
      const path = this.route(goal);
      if (!path) this.fail('no route to ' + what);
      let ok = true;
      for (const leg of path) {
        const fights = this.battles;
        let jump = leg.jump;
        for (let t = 0; ; t += DT) {
          const b = this.world.body;
          if (distance(b.pos, leg.to) < 0.09 && b.grounded) break;
          // On a mushroom: already flying, so steer straight for the next tile.
          if (b.vel.z > 9 && distance(b.pos, leg.to) < 0.48) break;
          if (t > 2600 || this.battles !== fights || place() !== home) {
            ok = false;
            break;
          }
          this.step(leg.to, jump);
          jump = false;
        }
        if (!ok) {
          if (this.battles === fights && place() === home) this.banned.add(leg.key);
          // Let any jump or spring finish.
          for (let t = 0; t < 2000 && !this.world.body.grounded; t += DT) this.step(null);
          break;
        }
      }
      if (ok) return true;
    }
    this.fail('gave up walking to ' + what);
  }
  private find(id: string): EntityDef {
    return this.world.visibleEntities().find((e) => e.id === id) ?? this.fail('missing entity ' + id);
  }
  /** Walk up to an entity and press interact. */
  use(id: string) {
    const e = this.find(id);
    const z = this.world.groundZ(e.x, e.y);
    const water = pit(this.world.tileAt(e.x, e.y)!);
    this.goTo((p, pz) => distance(p, e) < 1.3 && (water || Math.abs(pz - z) <= 1), id);
    const hint = this.world.hint();
    if (hint?.entityId !== id) this.fail(`hint is ${hint?.entityId ?? 'nothing'}, wanted ${id}`);
    this.log.push('use ' + id);
    this.step(null, false, true);
  }
  leave(id: string) {
    const e = this.find(id);
    const zone = this.world.state.zone;
    this.goTo((p) => distance(p, e) < 0.8, id);
    if (this.world.state.zone === zone) this.fail('exit did nothing: ' + id);
  }
  shift(era: EraId) {
    expect(this.world.shiftEra(era)).toBe(true);
    this.events();
  }
  /** Fight roaming foes, resting at the local bench between rounds, until the party is strong enough. */
  train(level: number) {
    for (let round = 0; this.level < level; round++) {
      if (round > 40) this.fail('levelling takes forever');
      const foes = this.world.actors.filter((a) => a.entity.type === 'foe' && !a.entity.dialogue);
      const foe = foes.find((a) => this.route((p) => distance(p, a.entity) < 1.2));
      if (!foe) {
        this.use('bench');
        continue;
      }
      const before = this.battles;
      this.goTo((p) => distance(p, foe.entity) < 1.2, foe.id);
      for (let t = 0; t < 12000 && this.battles === before; t += DT) {
        const live = this.world.actors.find((a) => a.id === foe.id);
        this.step(live && live.mode !== 'return' ? live.pos : null);
      }
    }
    this.use('bench');
  }
  flag(name: string) {
    expect(this.world.state.flags[name], name).toBe(true);
  }
  minutes() {
    return Math.round((this.world.state.playMs + this.battleMs) / 6000) / 10;
  }
}

function toCinderhorn(p: Player) {
  p.shift('e600');
  p.use('druidMoss');
  p.flag('sunSeedObtained');
  p.leave('to-terrace');
  p.use('seedPlot');
  p.flag('sunSeedPlanted');
  p.shift('e1000');
  p.train(5);
  p.use('cinderhorn');
  if (!p.world.state.flags.cinderhornDefeated) {
    p.train(7);
    p.use('cinderhorn');
  }
  p.flag('cinderhornDefeated');
}

it('plays the whole story to the best ending', () => {
  const p = new Player();
  p.use('mayorOdile');
  p.use('childWren');
  p.flag('wrenAsked');
  toCinderhorn(p);

  p.leave('to-sunhearth');
  p.use('windmill');
  p.flag('windmillFixed');
  p.shift('e2300');
  p.use('pendulumSpring');
  p.flag('pendulumSpringFound');
  p.shift('e1000');
  p.use('tinkerBram');
  p.flag('springReturned');
  p.use('mayorOdile');
  p.flag('villageRestored');

  // A save in the middle of the story carries everything over.
  const box = new Map<string, string>();
  const storage = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) };
  saveGame(storage, p.world.state);
  p.world = new WorldSim(C, loadGame(storage, C)!);

  p.leave('to-terrace');
  p.shift('e2300');
  p.use('relicShrine');
  p.flag('shrineClaimed');
  p.shift('e1000');
  p.leave('to-spire');
  p.shift('e600');
  p.train(10);
  p.use('aethelgard');
  p.flag('aethelgardDefeated');
  p.shift('e2300');
  p.use('bench');
  p.use('kronovore');
  p.flag('kronovoreDefeated');
  expect(p.ending).toBe('threeDawns');
  console.log(`best ending: ${p.minutes()} min of pure play without reading, ${p.battles} battles, ${p.defeats} defeats, level ${p.level}`);
}, 60000);

it('can go straight to the end and still see an ending', () => {
  const p = new Player();
  toCinderhorn(p);
  p.leave('to-spire');
  p.shift('e2300');
  p.train(9);
  for (let level = 10; p.world.state.flags.kronovoreDefeated !== true && level < 16; level++) {
    p.use('kronovore');
    if (!p.ending) p.train(level);
  }
  expect(p.ending).toBe('quietDusk');
  console.log(`direct route: ${p.minutes()} min, ${p.battles} battles, ${p.defeats} defeats, level ${p.level}`);
}, 60000);

it('opens every chest on foot', () => {
  const p = new Player();
  p.world.apply([{ type: 'setFlag', flag: 'sunSeedPlanted' }, { type: 'setFlag', flag: 'cinderhornDefeated' }, { type: 'setFlag', flag: 'windmillFixed' }]);
  for (const h of Object.values(p.world.state.heroes)) h.level = 14;
  p.world.rest();
  for (const zones of Object.values(C.maps))
    for (const m of Object.values(zones)) {
      for (const chest of m.entities.filter((e) => e.type === 'chest')) {
        p.world.apply([{ type: 'warp', zone: m.zone, era: m.era, ...m.spawn }]);
        p.world.drainEvents();
        p.use(chest.id);
        expect(p.world.state.opened[`${m.zone}/${m.era}/${chest.id}`], `${m.name} ${chest.id}`).toBe(true);
      }
    }
}, 60000);
