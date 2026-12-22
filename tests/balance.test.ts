import { it, expect } from 'vitest';
import { CONTENT as C } from '../src/data';
import {
  CombatSim,
  WorldSim,
  createNewGame,
  createTrainingSetup,
  createBossRushSetup,
  DEFAULT_SETTINGS,
} from '../src/engine';
import { HERO_IDS, type BattleCommand, type BattleSetup, type TechId } from '../src/types';
import { until } from './fixtures';
import { GEARED } from './players';

function setup(id: string, level: number) {
  const state = createNewGame(C);
  const m = Object.values(C.maps)
    .flatMap((z) => Object.values(z))
    .find((m) => m.entities.some((e) => e.type === 'foe' && e.encounterId === id));
  if (m) Object.assign(state, { zone: m.zone, era: m.era, pos: { ...m.spawn, z: 0 } });
  state.flags = { windmillFixed: true, sunSeedPlanted: true };
  for (const h of HERO_IDS) {
    state.heroes[h].level = level;
    // Late bosses assume the gear that shops and chests offer by then.
    if (level >= 9) Object.assign(state.heroes[h].equip, GEARED[h]);
  }
  const w = new WorldSim(C, state);
  w.rest();
  return w.encounterSetup(id, { center: m?.entities.find((e) => e.type === 'foe' && e.encounterId === id) });
}
function play(s: BattleSetup, skill: 'none' | 'good' | 'perfect') {
  const b = new CombatSim(C, s),
    phases = new Set<number>();
  for (let i = 0; i < 12000 && !b.result(); i++) {
    if (b.state.phase === 'command') {
      const actor = b.state.activeUid!,
        targetUid = b.state.combatants.find((u) => u.foeId && !u.ko)!.uid;
      const fallen = b.state.combatants.find((u) => u.heroId && u.ko);
      if (fallen && b.command({ type: 'item', itemId: 'revive', targetUid: fallen.uid })) continue;
      const hurt = b.state.combatants.filter((u) => u.heroId && !u.ko && u.hp < u.stats.maxHp * 0.58);
      const best: TechId =
        actor === 'lyra'
          ? hurt.length >= 1
            ? 'starmend'
            : 'prismRay'
          : actor === 'vesper'
            ? 'crescentCut'
            : 'gravityClank';
      if (!b.command({ type: 'tech', techId: best, targetUid }))
        expect(b.command({ type: 'attack', targetUid })).toBe(true);
    }
    const p = b.prompt();
    if (skill !== 'none' && p && p.msToBeat <= (skill === 'perfect' ? 20 : 125)) b.press();
    b.update(35);
    for (const e of b.drainEvents()) if (e.type === 'bossPhase') phases.add(e.phase);
  }
  const result = b.result()!;
  expect(result).toBeTruthy();
  return { result, phases: Array.from(phases) };
}
for (const [id, lvl] of [
  ['cinderhorn', 5],
  ['aethelgard', 10],
  ['kronovore', 9],
] as const) {
  it('defeats ' + id + ' at level ' + lvl + ' with GOOD timing through every phase', () => {
    const s = setup(id, lvl);
    const runs = (['none', 'good', 'perfect'] as const).map((skill) => play(s, skill));
    console.log(
      id,
      runs.map((r) => [r.result.outcome, r.result.stats.turns, r.result.stats.damageTaken]),
    );
    expect(runs[1]!.phases).toEqual(C.foes[id].phases!.map((_, i) => i));
    expect(runs[1]!.result.outcome).toBe('victory');
    expect(runs[2]!.result.outcome).toBe('victory');
    expect(play(s, 'good')).toEqual(runs[1]);
  });
}
it('beats regular encounters with no presses', () => {
  for (const e of Object.values(C.encounters).filter((e) => !e.boss)) {
    const level = Math.max(...e.foes.map((f) => C.foes[f.foe].level));
    const { result } = play(setup(e.id, level), 'none');
    expect(result.outcome, e.id).toBe('victory');
  }
});
it('requires all partners and charges each participant for every dual and triple', () => {
  for (const t of Object.values(C.techs).filter((t) => t.heroes.length >= 2)) {
    const s = setup('kronovore', 9);
    s.firstStrike = 'jump';
    const b = new CombatSim(C, s);
    b.update(450);
    if (!t.heroes.some((id) => id === b.state.activeUid)) b.cycleActive();
    const cmd = { type: 'tech', techId: t.id, targetUid: 'foe0' } as const;
    const participants = b.state.combatants.filter((u) => u.heroId && t.heroes.includes(u.heroId));
    const last = participants.at(-1)!,
      mp = participants.map((u) => u.mp);
    last.atb = 90;
    expect(b.command(cmd)).toBe(false);
    last.atb = 100;
    last.mp = 0;
    expect(b.command(cmd)).toBe(false);
    last.mp = mp.at(-1)!;
    last.ko = true;
    expect(b.command(cmd)).toBe(false);
    last.ko = false;
    expect(b.command(cmd)).toBe(true);
    for (const [i, h] of participants.entries()) {
      expect(h.mp).toBe(mp[i]! - Math.ceil(t.mpCost / 2));
      expect(h.atb).toBe(0);
    }
    until(b, () => !b.state.action);
    expect(b.state.stats.damageDealt).toBeGreaterThan(0.12 * C.foes.kronovore.stats.maxHp);
  }
});
it('rewinds across a boss phase change and a subsequent enemy action', () => {
  const s = setup('kronovore', 9);
  s.firstStrike = 'jump';
  const b = new CombatSim(C, s),
    u = b.state.combatants.at(-1)!;
  u.hp = Math.ceil(u.stats.maxHp * 0.68) + 1;
  u.atb = 99;
  b.update(420);
  const before = structuredClone(b.state);
  b.command({ type: 'attack', targetUid: u.uid });
  until(b, () => b.state.phase === 'command');
  expect(b.state.fieldEra).toBe('e600');
  expect(b.state.stats.damageTaken).toBeGreaterThan(0);
  expect(b.command({ type: 'rewind' })).toBe(true);
  expect(b.state).toEqual({ ...before, rewindCharges: 0 });
});
it('keeps dojo nonlethal and reward-free and carries wounded heroes in boss rush', () => {
  const s = createTrainingSetup(new WorldSim(C), C);
  for (const h of s.heroes) h.hp = 1;
  const b = new CombatSim(C, s);
  b.state.combatants.at(-1)!.hp = 1;
  for (let i = 0; i < 6; i++) {
    until(b, () => b.state.phase === 'command');
    b.command({ type: 'attack', targetUid: 'foe0' });
  }
  until(b, () => b.state.phase === 'command');
  expect(b.state.combatants.every((c) => c.hp > 0)).toBe(true);
  expect(b.command({ type: 'flee' })).toBe(true);
  until(b, () => !!b.result());
  const r = b.result()!;
  expect([r.outcome, r.xp, r.gold, r.drops]).toEqual(['fled', 0, 0, []]);
  const rush = createBossRushSetup(C, 1, r, DEFAULT_SETTINGS);
  expect(rush.heroes[0]!.hp).toBeGreaterThan(1);
  expect(rush.heroes[0]!.hp).toBeLessThan(rush.heroes[0]!.stats.maxHp);
});
it('fuzzes random commands and inputs over seeded battles with bounded phases', () => {
  let seed = 4532,
    commands = 0,
    presses = 0;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const pick = <T>(a: T[]) => a[Math.floor(random() * a.length)]!;
  for (let i = 0; i < 58; i++) {
    const s = setup(pick(['kronovore', 'aethelgard', 'cinderhorn', 'hill', 'river']), 8);
    s.seed = seed;
    s.options.atbMode = i % 2 ? 'wait' : 'active';
    s.options.relaxedTiming = i % 3 === 0;
    const b = new CombatSim(C, s);
    let last = '',
      duration = 0;
    for (let j = 0; j < 5500 && !b.result(); j++) {
      const state = b.state;
      if (state.phase === 'command') {
        const targetUid = pick(state.combatants.filter((c) => !c.ko && c.foeId)).uid;
        const options: BattleCommand[] = [
          { type: 'rewind' },
          { type: 'attack', targetUid },
          { type: 'defend' },
          { type: 'flee' },
          { type: 'eraShift', era: 'e600' },
          { type: 'item', itemId: 'potion', targetUid: state.activeUid! },
          ...b.availableTechs().map((t) => ({ type: 'tech' as const, techId: t.techId })),
        ];
        commands++;
        if (!b.command(pick(options))) b.command({ type: 'attack', targetUid });
      }
      if (random() < 0.25) {
        b.press();
        presses++;
      }
      const dt = 1 + random() * 213;
      b.update(dt);
      b.drainEvents();
      duration = last === state.phase ? duration + dt : 0;
      last = state.phase;
      if (duration > 9000) throw Error('phase timeout ' + last);
      for (const c of state.combatants) {
        if (!(
          c.hp >= 0 &&
          c.hp <= c.stats.maxHp &&
          c.mp >= 0 &&
          c.atb >= 0 &&
          c.atb <= 100 &&
          Number.isFinite(c.pos.x + c.pos.y + c.pos.z) &&
          c.ko === (c.hp === 0)
        ))
          throw Error(JSON.stringify(c));
      }
    }
    expect(b.result()).toBeTruthy();
  }
  expect(commands + presses).toBeGreaterThan(3000);
});
it('converts three scattered real foes into a multi-hit Crescent Cut with Gravity Clank', () => {
  const s = setup('hill', 5);
  s.firstStrike = 'jump';
  const b = new CombatSim(C, s);
  b.update(425);
  const line: BattleCommand = { type: 'tech', techId: 'crescentCut', targetUid: 'foe0' };
  expect(b.preview(line)!.hitUids.length).toBeLessThan(3);
  b.cycleActive();
  expect(b.state.activeUid).toBe('pip');
  b.command({ type: 'tech', techId: 'gravityClank', targetUid: 'foe0' });
  b.update(1105);
  b.cycleActive();
  expect(b.state.activeUid).toBe('vesper');
  expect(b.preview(line)!.hitUids.length).toBe(3);
  b.drainEvents();
  b.command(line);
  b.update(730);
  expect(b.drainEvents().filter((e) => e.type === 'damage').length).toBe(3);
});
