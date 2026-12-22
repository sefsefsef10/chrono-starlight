import { expect, it } from 'vitest';
import { attack, combat, tech, until } from './fixtures';
import { MAX_BOUNCES } from '../src/types';

it.each([
  [520, 'perfect', 64],
  [400, 'good', 50],
  [180, 'miss', 40],
  [630, 'good', 50],
  [0, null, 40],
] as const)('grades %i ms and applies the exact multiplier', (at, grade, n) => {
  const b = combat();
  expect(b.command(attack)).toBe(true);
  b.update(at);
  expect(b.press()).toBe(grade);
  if (grade === 'miss') {
    b.update(340);
    expect(b.press()).toBeNull();
  }
  b.update(750);
  expect(b.state.stats.damageDealt).toBe(n);
  expect(b.state.starEcho).toBe(grade === 'perfect' ? 1 : 0);
});
it('extends both windows and freezes on perfect', () => {
  const b = combat((s) => (s.options.relaxedTiming = true));
  b.command(attack);
  b.update(410);
  expect(b.press()).toBe('perfect');
  b.update(110);
  expect(b.state.hitstopMs).toBe(75);
  b.update(70);
  expect(b.state.action?.elapsedMs).toBe(520);
});
it('chains escalating bounces, caps the chain and drops on an ungraded beat', () => {
  for (const count of [2, MAX_BOUNCES + 2]) {
    const b = combat((s) => s.heroes[0]!.perks.push({ type: 'extraBounce', value: 2 }));
    b.command(tech('skyBounce'));
    for (let i = 0; i < count; i++) {
      until(b, () => Math.abs(b.prompt()?.msToBeat ?? 100) < 5);
      b.press();
    }
    until(b, () => !b.state.action);
    const hits = b.drainEvents().filter((e) => e.type === 'damage');
    expect(hits.length).toBe(Math.min(count + 1, 8));
    expect(hits[1]!.amount).toBeGreaterThan(hits[0]!.amount);
  }
});
it('counts charge only during its window and resolves every double and triple beat', () => {
  const b = combat();
  b.command(tech('overclockBeam'));
  b.press();
  expect(b.state.action?.charge?.presses).toBe(0);
  b.update(250);
  for (let i = 0; i < 12; i++) b.press();
  expect(b.prompt()?.count).toBe(8);
  b.update(1300);
  expect(b.state.stats.damageDealt).toBe(64);
  for (const id of ['novaEdge', 'chronoStarfall'] as const) {
    const a = combat();
    a.command(tech(id));
    const n = id === 'novaEdge' ? 2 : 3;
    for (let i = 0; i < n; i++) {
      until(a, () => a.prompt()?.msToBeat === 0);
      a.press();
    }
    expect(a.state.stats.perfects).toBe(n);
    expect(a.state.stats.damageDealt).toBe(n === 3 ? 78 : 74);
  }
});
it.each([
  [0, 0],
  [100, 20],
  [null, 40],
])('parries with lead %s', (lead, damage) => {
  const b = combat((s) => {
    s.firstStrike = 'ambushed';
    s.heroes.forEach((h) => (h.perks = []));
  });
  b.update(800 - (lead ?? 0));
  const target = b.state.combatants.find((t) => t.uid === b.prompt()?.targetUid)!;
  const atb = target.atb;
  if (lead !== null) b.press();
  if (lead === 0) {
    expect(target.atb - atb).toBeCloseTo(18);
    expect(b.state.stats.damageDealt).toBe(10);
    expect(b.state.starEcho).toBe(1);
  }
  b.update(300);
  expect(b.state.stats.damageTaken).toBe(damage);
});
it('matches Gravity Clank preview to damage and permanently groups foes', () => {
  const b = combat((s) => {
    s.foes.push({ foeId: 'cogling', pos: { x: 8, y: 6, z: 0 } }, { foeId: 'cogling', pos: { x: 3, y: 7, z: 0 } });
  });
  const cmd = tech('gravityClank'),
    expected = b.preview(cmd)!.hitUids;
  expect(expected.length).toBe(3);
  b.command(cmd);
  b.update(1300);
  expect(
    b
      .drainEvents()
      .filter((e) => e.type === 'damage')
      .map((e) => e.uid),
  ).toEqual(expected);
  for (const f of b.state.combatants.filter((c) => c.foeId))
    expect(Math.hypot(f.home.x - 5.5, f.home.y - 4.5)).toBeLessThan(1);
});
it('rewinds to the previous command with no aliases and no second charge', () => {
  const b = combat(),
    state = b.state,
    old = state.combatants;
  expect(b.command({ type: 'rewind' })).toBe(false);
  b.command(attack);
  b.update(1200);
  old[0]!.hp = 1;
  state.items.test = 1;
  expect(b.command({ type: 'rewind' })).toBe(true);
  old[0]!.hp = 2;
  expect(state.combatants[0]!.hp).toBe(5000);
  expect(state.items).toEqual({});
  expect(state.stats.turns).toBe(0);
  expect(state.activeUid).toBe('vesper');
  b.command(attack);
  b.update(1200);
  expect(b.command({ type: 'rewind' })).toBe(false);
});
it('waits on command in wait mode and advances in active mode', () => {
  for (const active of [false, true]) {
    const b = combat((s) => (s.options.atbMode = active ? 'active' : 'wait')),
      f = b.state.combatants.at(-1)!;
    const atb = f.atb;
    b.update(300);
    expect(f.atb > atb).toBe(active);
  }
});
it('uses three echoes for two rounds of cheaper astral magic', () => {
  const b = combat((s) => s.heroes[0]!.perks.push({ type: 'startEcho', value: 3 }));
  b.command({ type: 'eraShift', era: 'e2300' });
  b.update(700);
  expect(b.state.starEcho).toBe(0);
  expect(b.state.fieldRounds).toBe(2);
  b.cycleActive();
  until(b, () => b.state.phase === 'command');
  for (let i = 0; i < 6; i++) {
    until(b, () => b.state.phase === 'command');
    if (b.state.activeUid === 'vesper') {
      const u = b.state.combatants[0]!,
        mp = u.mp;
      b.command(tech('overclockBeam'));
      expect(mp - u.mp).toBe(3);
    } else b.command({ type: 'defend' });
    until(b, () => !b.state.action);
  }
  expect(b.state.fieldEra).toBe('e1000');
  expect(b.state.fieldRounds).toBe(0);
});
it('retargets a lethal first hit, then finishes immediately when one side empties', () => {
  const b = combat((s) => s.foes.push({ foeId: 'cogling', pos: { x: 7, y: 5, z: 0 } }));
  for (const c of b.state.combatants.filter((c) => c.foeId)) c.hp = 1;
  b.command(tech('novaEdge'));
  b.update(700);
  expect(b.prompt()?.targetUid).toBe('foe1');
  b.update(500);
  expect(b.result()?.outcome).toBe('victory');
  const empty = combat((s) => (s.foes = []));
  expect(empty.result()?.outcome).toBe('victory');
});
it('checks a real triangle and a directed line against the floor before striking', () => {
  for (const shape of ['triangle', 'line'] as const) {
    const b = combat((s, c) => {
      c.techs.crescentCut.area = shape === 'triangle' ? { shape } : { shape, length: 6, width: 1 };
      s.heroes[0]!.pos = { x: 3, y: 5, z: 0 };
      s.heroes[1]!.pos = { x: 8, y: 7, z: 0 };
      s.heroes[2]!.pos = { x: 8, y: 3, z: 0 };
      s.foes = [
        { x: 6, y: 5, z: 0 },
        { x: 7, y: 6, z: 0 },
        { x: 2, y: 5, z: 0 },
      ].map((pos) => ({ foeId: 'cogling', pos }));
    });
    const cmd = tech('crescentCut'),
      uids = b.preview(cmd)!.hitUids;
    expect(uids).toEqual(shape === 'triangle' ? ['foe0', 'foe1'] : ['foe0']);
    b.command(cmd);
    b.update(800);
    expect(
      b
        .drainEvents()
        .filter((e) => e.type === 'damage')
        .map((e) => e.uid),
    ).toEqual(uids);
  }
});
it('applies perk bonuses, elemental multipliers, last stand and defend', () => {
  const b = combat((s, c) => {
    const h = s.heroes[0]!;
    h.perks.push({ type: 'perfectBonus', value: 0.4 }, { type: 'elementBoost', element: 'solar', value: 0.25 });
    c.techs.crescentCut.element = 'solar';
    c.foes.cogling.weak = ['solar'];
  });
  b.command(tech('crescentCut'));
  b.update(520);
  b.press();
  expect(b.state.stats.damageDealt).toBe(176);
  const a = combat((s) => {
    s.firstStrike = 'ambushed';
    for (const h of s.heroes) {
      h.hp = 3;
      h.perks = [{ type: 'lastStand' }];
    }
  });
  a.update(1000);
  expect(a.state.combatants.some((u) => u.usedLastStand && u.hp === 1)).toBe(true);
  const guard = combat();
  guard.command({ type: 'defend' });
  guard.update(500);
  expect(guard.state.combatants[0]!.statuses[0]?.id).toBe('guardUp');
});
it('applies native auras to regeneration, speed, magic, and element matching', () => {
  const verdant = combat((s) => {
    s.era = 'e600';
    s.heroes[0]!.hp = 3000;
  });
  expect(verdant.state.combatants[0]!.hp).toBe(3300);
  const fast = combat((s) => (s.heroes[0]!.perks = [])),
    normal = combat((s) => {
      s.heroes[0]!.perks = [];
      s.era = 'e600';
    });
  fast.command(attack);
  normal.command(attack);
  fast.update(500);
  normal.update(500);
  expect((fast.state.combatants[0]!.atb - 40) / (normal.state.combatants[0]!.atb - 40)).toBeCloseTo(1.25);
  const astral = combat((s, c) => {
    s.era = 'e2300';
    c.techs.crescentCut.stat = 'mag';
    c.techs.crescentCut.element = 'astral';
  });
  astral.command(tech('crescentCut'));
  astral.update(700);
  expect(astral.state.stats.damageDealt).toBe(Math.round(40 * 1.15 * 1.3));
});
it('limits knockback to standable ground and never changes preview on an illegal command', () => {
  const b = combat((s, c) => {
    c.techs.crescentCut.knockback = 20;
    s.heroes[0]!.pos = { x: 3, y: 4.5, z: 0 };
    c.maps.sunhearth.e1000.tiles[4 * 16 + 9]!.solid = true;
  });
  const cmd = tech('crescentCut'),
    before = structuredClone(b.state);
  expect(b.command({ type: 'item', itemId: 'missing', targetUid: 'foe0' })).toBe(false);
  expect(b.state).toEqual(before);
  b.command(cmd);
  b.update(1200);
  const p = b.state.combatants.at(-1)!.home;
  expect(p.x).toBeGreaterThan(5.5);
  expect(Math.hypot(p.x - b.setup.center.x, p.y - b.setup.center.y)).toBeLessThanOrEqual(b.setup.radius);
  expect(Math.floor(p.x) === 9 && Math.floor(p.y) === 4).toBe(false);
});
