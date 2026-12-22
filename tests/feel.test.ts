/** Balance and staging as people experience them, measured with noisy human-like players. */
import { describe, expect, it } from 'vitest';
import { CONTENT as C } from '../src/data';
import { CombatSim, WorldSim, createNewGame } from '../src/engine';
import { distance } from '../src/engine/navigation';
import { worldToIso } from '../src/engine/iso';
import { AVERAGE, GEARED, NOVICE, bossSetup, fight, sample } from './players';
import { idle } from './fixtures';

const mill = { windmillFixed: true };

describe('boss length and fairness', () => {
  it('Cinderhorn at level 5 is a real first boss that newcomers can beat', () => {
    const avg = sample(bossSetup('cinderhorn', 5), AVERAGE);
    expect(avg.winRate).toBeGreaterThan(0.95);
    expect(avg.heroTurns).toBeGreaterThan(11);
    expect(avg.heroTurns).toBeLessThan(19);
    expect(avg.foeActions).toBeGreaterThan(3.5);
    expect(sample(bossSetup('cinderhorn', 5), NOVICE).winRate).toBeGreaterThan(0.8);
  });
  it('Kronovore stays a climax for a prepared party', () => {
    const setup = bossSetup('kronovore', 10, GEARED, mill);
    const avg = sample(setup, AVERAGE);
    expect(avg.winRate).toBeGreaterThan(0.95);
    expect(avg.heroTurns).toBeGreaterThan(19);
    expect(avg.heroTurns).toBeLessThan(32);
    expect(avg.foeActions).toBeGreaterThan(6);
    expect(sample(setup, NOVICE).winRate).toBeGreaterThan(0.8);
    expect(fight(setup, AVERAGE, 5).phases).toBe(3);
  });
  it('mending the mill makes Kronovore clearly easier', () => {
    const without = sample(bossSetup('kronovore', 10, GEARED), AVERAGE);
    expect(without.winRate).toBeGreaterThan(0.9);
    expect(without.heroTurns).toBeGreaterThan(sample(bossSetup('kronovore', 10, GEARED, mill), AVERAGE).heroTurns * 1.3);
  });
  it('Aethelgard punishes a party that never presses', () => {
    expect(sample(bossSetup('aethelgard', 10, {}, mill), AVERAGE).winRate).toBeGreaterThan(0.9);
    expect(sample(bossSetup('aethelgard', 10, {}, mill), null, 10).winRate).toBeLessThan(0.3);
  });
});

it('gives every foe in a pack its own place on screen', () => {
  for (const e of Object.values(C.encounters)) {
    const w = new WorldSim(C, createNewGame(C));
    const { foes, heroes } = w.encounterSetup(e.id, { center: { x: 15.5, y: 21.5 } });
    const spots = foes.map((f) => worldToIso(f.pos.x, f.pos.y, f.pos.z));
    for (const [i, a] of spots.entries())
      for (const b of spots.slice(i + 1))
        // Side by side, or far enough apart that a health bar never crosses a neighbour.
        expect(Math.abs(a.x - b.x) >= 54 || Math.abs(a.y - b.y) >= 88, `${e.id}: ${JSON.stringify(spots)}`).toBe(true);
    for (const f of foes) for (const h of heroes) expect(distance(f.pos, h.pos)).toBeGreaterThan(1.2);
  }
});

describe('Wait', () => {
  it('lets the whole party line up for the Triple Tech without spending a turn', () => {
    const b = new CombatSim(C, { ...bossSetup('kronovore', 10, {}, mill), seed: 9 });
    const until = (ok: () => boolean) => {
      for (let i = 0; i < 4000 && !ok(); i++) b.update(10);
      expect(ok()).toBe(true);
    };
    until(() => b.state.phase === 'command');
    expect(b.availableTechs().find((t) => t.techId === 'chronoStarfall')?.usable).toBe(false);
    for (let i = 0; i < 12 && b.whyNot({ type: 'wait' }) === null; i++) {
      expect(b.command({ type: 'wait' })).toBe(true);
      expect(b.command({ type: 'defend' })).toBe(false);
      until(() => b.state.phase === 'command');
    }
    expect(b.state.stats.turns).toBe(0);
    expect(b.whyNot({ type: 'wait' })).toBe('Everyone is ready');
    expect(b.command({ type: 'tech', techId: 'chronoStarfall', targetUid: 'foe0' })).toBe(true);
    until(() => b.state.phase === 'command');
    expect(b.command({ type: 'rewind' })).toBe(true);
    expect(b.state.ready.length).toBe(3);
    expect(b.state.combatants.find((u) => u.foeId)!.hp).toBe(C.foes.kronovore.stats.maxHp);
  });
});

it('keeps the party beside the leader at rest, on solid ground', () => {
  const w = new WorldSim(C, createNewGame(C));
  const apart = () => {
    const [pip, lyra] = w.followers;
    expect(distance(pip!.pos, w.body.pos)).toBeGreaterThan(0.42);
    expect(distance(lyra!.pos, w.body.pos)).toBeGreaterThan(0.42);
    for (const f of w.followers) {
      expect(f.pos.z).toBeCloseTo(w.groundZ(f.pos.x, f.pos.y), 1);
      expect(f.moving).toBe(false);
    }
  };
  apart();
  w.tick(700, { ...idle, dy: 1 });
  w.tick(1500, idle);
  apart();
  // Jump on the spot, then again on the move.
  w.tick(16, { ...idle, jumpPressed: true });
  w.tick(1500, idle);
  apart();
  w.tick(200, { ...idle, dx: -1, jumpPressed: true });
  w.tick(1500, idle);
  apart();
  expect(w.shiftEra('e600')).toBe(true);
  apart();
});
