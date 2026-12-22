import { expect, it } from 'vitest';
import {
  createNewGame,
  loadGame,
  saveGame,
  hasSave,
  clearSave,
  loadSettings,
  saveSettings,
  DEFAULT_SETTINGS,
  WorldSim,
  reachable,
} from '../src/engine';
import { fixture, idle, right, jump } from './fixtures';
import { SAVE_KEY } from '../src/types';
function stage(height: number, pad = false) {
  const { map, content } = fixture();
  map.tiles.forEach((t, i) => {
    if (i % 16 >= 6) t.z = height;
  });
  if (pad) map.entities.push({ type: 'spring', id: 'pad', ...map.spawn });
  return new WorldSim(content);
}
it('tracks the ballistic apex, follower delay, shadow and landing', () => {
  const w = stage(1);
  w.tick(360, jump);
  expect(w.body.pos.z).toBeCloseTo(1.454, 2);
  expect(w.body.groundZ).toBe(1);
  expect(w.followers[0]!.pos.z).toBeGreaterThan(0.7);
  w.tick(450, right);
  expect(w.body.grounded).toBe(true);
  expect(w.body.pos.z).toBe(1);
  expect(w.drainEvents().map((e) => e.type)).toContain('land');
});
it('steps up half, jumps one, rejects two and springs up three', () => {
  const stair = stage(0.5);
  stair.tick(900, right);
  expect(stair.body.pos.z).toBe(0.5);
  const wall = stage(2);
  wall.tick(1000, jump);
  expect(wall.body.pos.x).toBeLessThan(5.75);
  const spring = stage(3, true);
  spring.tick(1300, right);
  expect(spring.body.pos.z).toBe(3);
});
it('buffers jumps before landing and preserves coyote time', () => {
  const w = stage(0);
  w.tick(655, { ...idle, jumpPressed: true });
  w.tick(115, { ...idle, jumpPressed: true });
  expect(w.body.vel.z).toBeGreaterThan(6);
  const cliff = stage(-2);
  cliff.tick(390, right);
  cliff.tick(40, jump);
  expect(cliff.body.vel.z).toBeGreaterThan(6);
});
it('jumps two tiles of water, splashes and returns to safe floor on a miss', () => {
  const { map, content } = fixture();
  map.tiles.forEach((t, i) => {
    if ([5, 6].includes(i % 16)) Object.assign(t, { z: -2, kind: 'water' });
  });
  const w = new WorldSim(content);
  w.tick(920, jump);
  expect(w.body.pos.x).toBeGreaterThan(7);
  const wet = new WorldSim(content);
  wet.tick(900, right);
  expect(wet.body.pos.x).toBeLessThan(5);
  expect(wet.drainEvents().some((e) => e.type === 'splash')).toBe(true);
});
it('slides along solid walls, avoids solid props, caps diagonal speed', () => {
  const { map, content } = fixture();
  map.tiles.forEach((t, i) => {
    if (i % 16 === 6) t.solid = true;
  });
  map.entities.push({ type: 'prop', prop: 'rock', id: 'rock', x: 4.5, y: 3, radius: 0.48 });
  const w = new WorldSim(content);
  w.tick(1000, { ...idle, dy: 1 });
  expect(w.body.pos.x).toBeLessThan(5.75);
  expect(w.body.pos.y).toBeGreaterThan(8);
  const v = new WorldSim(content);
  v.tick(800, { ...idle, dx: 1, dy: -1 });
  expect(v.body.pos.y).toBeGreaterThan(3.7);
  const u = new WorldSim(content);
  u.tick(200, right);
  expect(u.body.pos.x).toBeCloseTo(5.38);
});
it('evicts isolated landings and avoids enemies during shifts', () => {
  const { content } = fixture(),
    m = content.maps.sunhearth.e600;
  m.entities.push(
    { type: 'prop', prop: 'timeWell', id: 'well', x: 12.5, y: 6.5 },
    { type: 'foe', foe: 'cogling', id: 'guard', encounterId: 'spar', x: 8.5, y: 5.5 },
  );
  m.tiles.forEach((t, i) => {
    if (i % 16 === 7) t.solid = true;
  });
  const w = new WorldSim(content);
  expect(w.shiftEra('e600')).toBe(true);
  expect(w.body.pos.x).toBeGreaterThan(8);
  expect(reachable(m, w.body.pos).has(6 * 16 + 12)).toBe(true);
  expect(Math.hypot(w.body.pos.x - 8.5, w.body.pos.y - 5.5)).toBeGreaterThan(0.85);
});
it('validates save records, clamps values and tolerates disabled storage', () => {
  const { content } = fixture(),
    s = createNewGame(content),
    data = new Map<string, string>();
  const store = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => data.set(k, v),
    removeItem: (k: string) => data.delete(k),
  };
  saveGame(store, s);
  expect(hasSave(store)).toBe(true);
  expect(loadGame(store, content)).toEqual(s);
  s.heroes.lyra.hp = 80000;
  s.gold = -10;
  saveGame(store, s);
  expect(loadGame(store, content)?.gold).toBe(0);
  expect(loadGame(store, content)?.heroes.lyra.hp).toBe(5000);
  for (const bad of [
    '',
    'null',
    '{',
    '{}',
    JSON.stringify({ ...s, version: 233 }),
    JSON.stringify({ ...s, era: 'unknown' }),
    JSON.stringify({ ...s, heroes: null }),
  ]) {
    data.set(SAVE_KEY, bad);
    expect(loadGame(store, content)).toBeNull();
  }
  clearSave(store);
  expect(hasSave(store)).toBe(false);
  saveSettings(store, { ...DEFAULT_SETTINGS, sfxVolume: 10 });
  expect(loadSettings(store).sfxVolume).toBe(1);
  const fail = (): never => {
    throw Error('blocked');
  };
  const blocked = { getItem: fail, setItem: fail, removeItem: fail };
  saveGame(blocked, s);
  clearSave(blocked);
  expect(loadGame(blocked, content)).toBeNull();
});
it('starts on descending contact, allows escape and leaves dialogue bosses alone', () => {
  const { map, content } = fixture();
  map.entities.push({ type: 'foe', id: 'visitor', foe: 'cogling', encounterId: 'spar', x: 7.5, y: 5.5, speed: 0 });
  const w = new WorldSim(content);
  w.tick(900, jump);
  const setup = w.drainEvents().find((e) => e.type === 'battle')!.setup;
  expect(setup.firstStrike).toBe('jump');
  w.applyBattleResult(setup, {
    outcome: 'fled',
    heroes: setup.heroes,
    items: {},
    xp: 0,
    gold: 0,
    drops: [],
    foesBeaten: [],
    stats: { perfects: 0, goods: 0, parries: 0, damageDealt: 0, damageTaken: 0, turns: 1, maxBounce: 0 },
  });
  w.tick(2000, idle);
  expect(w.drainEvents().some((e) => e.type === 'battle')).toBe(false);
  w.tick(2200, idle);
  expect(w.drainEvents().some((e) => e.type === 'battle')).toBe(true);
  const boss = map.entities[0]!;
  if (boss.type === 'foe') boss.dialogue = [{ dialogueId: 'talk' }];
  const b = new WorldSim(content);
  b.tick(780, right);
  expect(b.drainEvents().some((e) => e.type === 'battle')).toBe(false);
  expect(b.hint()?.entityId).toBe('visitor');
});
it('follows patrols, gives chase, returns and drops cleanly off a cliff', () => {
  const { map, content } = fixture();
  map.entities.push({
    type: 'foe',
    id: 'watch',
    foe: 'cogling',
    encounterId: 'spar',
    x: 8.5,
    y: 5.5,
    patrol: [{ x: 9, y: 5.5 }],
    aggroRange: 3,
    speed: 1,
  });
  const w = new WorldSim(content);
  w.tick(100, idle);
  expect(w.actors[0]?.mode).toBe('patrol');
  w.tick(420, right);
  expect(w.actors[0]?.mode).toBe('chase');
  w.tick(1150, { ...idle, dx: -1, dy: -1 });
  expect(w.actors[0]?.mode).toBe('return');
  const cliff = stage(-2);
  cliff.tick(1000, right);
  expect(cliff.body.pos.z).toBe(-2);
  expect(cliff.body.pos.x).toBeGreaterThan(8);
});
it('honors one-shot triggers, locked exits and chest persistence', () => {
  const { map, content } = fixture();
  content.dialogues.locked = {
    id: 'locked',
    start: 'n',
    nodes: { n: { speaker: '', portrait: 'narrator', text: 'Closed' } },
  };
  map.entities.push(
    { type: 'trigger', id: 'gold', x: 4.5, y: 5.5, once: true, radius: 1, effects: [{ type: 'gold', amount: 1 }] },
    { type: 'chest', id: 'gift', x: 4.5, y: 5.5, gold: 30 },
    {
      type: 'exit',
      id: 'gate',
      x: 7.5,
      y: 5.5,
      radius: 0.8,
      label: 'Gate',
      to: { zone: 'sunhearth', era: 'e600', x: 3, y: 3 },
      requires: { all: ['key'] },
      blockedDialogue: 'locked',
    },
  );
  const w = new WorldSim(content);
  w.tick(50, idle);
  w.tick(20, { ...idle, interactPressed: true });
  w.tick(20, { ...idle, interactPressed: true });
  expect(w.state.gold).toBe(41);
  expect(w.state.opened['sunhearth/e1000/gift']).toBe(true);
  w.tick(750, right);
  expect(w.dialogue?.dialogueId).toBe('locked');
  expect(w.shiftEra('e600')).toBe(false);
  w.advanceDialogue();
  w.apply([{ type: 'setFlag', flag: 'key' }]);
  w.tick(16, { ...idle, interactPressed: true });
  expect(w.state.era).toBe('e600');
});
