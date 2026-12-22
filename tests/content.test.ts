import { it, expect } from 'vitest';
import { CONTENT as C } from '../src/data';
import { CombatSim, WorldSim, createNewGame, reachable } from '../src/engine';
import { ERA_ORDER, HERO_IDS, INTERACT_RANGE, type MapDef, type ZoneId, type EraId } from '../src/types';
import { idle } from './fixtures';

const open = { sunSeedPlanted: true, cinderhornDefeated: true, windmillFixed: true };
function world(m: MapDef, flags: Record<string, boolean> = {}) {
  const state = createNewGame(C);
  Object.assign(state, { zone: m.zone, era: m.era, pos: { ...m.spawn, z: 0 }, flags: { ...flags } });
  return new WorldSim(C, state);
}
for (const zone of Object.values(C.maps))
  for (const m of Object.values(zone)) {
    it(m.name + ' reaches every NPC, exit, chest, interaction and boss', () => {
      const errors: string[] = [];
      for (const flags of [{}, { sunSeedPlanted: true }, open] as Record<string, boolean>[]) {
        const w = world(m, flags),
          seen = reachable(m, m.spawn, flags);
        for (const e of w.visibleEntities()) {
          if (
            (e.type === 'spring' && !flags.sunSeedPlanted) ||
            (e.type === 'prop' && !e.dialogue) ||
            (e.type === 'foe' && !e.dialogue)
          )
            continue;
          if (
            !Array.from(seen).some((i) => {
              const x = (i % m.width) + 0.5,
                y = Math.floor(i / m.width) + 0.5;
              if (Math.hypot(x - e.x, y - e.y) > INTERACT_RANGE) return false;
              Object.assign(w.body.pos, { x, y, z: w.groundZ(x, y) });
              return e.type === 'spring' || e.type === 'trigger' || w.hint()?.entityId === e.id;
            })
          )
            errors.push(e.id + ' ' + JSON.stringify(flags));
        }
        if (m.zone === 'terrace' && !('sunSeedPlanted' in flags))
          expect(Array.from(seen).some((i) => i < 14 * m.width)).toBe(false);
      }
      expect(errors).toEqual([]);
    });
    it(m.name + ' resolves a dense grid to safe, connected landings', () => {
      for (const flags of [{}, open]) {
        const w = world(m, flags),
          allowed = reachable(m, m.spawn, flags);
        const errors: string[] = [];
        for (let y = 0.15; y < m.height; y += 0.95)
          for (let x = 0.1; x < m.width; x += 0.95) {
            Object.assign(w.body.pos, { x, y });
            if (!w.shiftEra(m.era)) {
              errors.push('failed shift');
              continue;
            }
            const p = w.body.pos,
              t = w.tileAt(p.x, p.y)!;
            if (
              !t ||
              t.solid ||
              t.kind === 'void' ||
              t.kind === 'water' ||
              p.z !== t.z ||
              !allowed.has(Math.floor(p.y) * m.width + Math.floor(p.x)) ||
              w
                .visibleEntities()
                .some(
                  (e) =>
                    ((e.type === 'prop' && e.radius) || e.type === 'foe') &&
                    Math.hypot(p.x - e.x, p.y - e.y) < (e.type === 'prop' ? e.radius! + 0.26 : 0.68),
                )
            )
              errors.push(JSON.stringify(p));
          }
        expect(errors.slice(0, 8)).toEqual([]);
      }
    });
  }
it('resolves all dialogue, item, exit, foe, phase, encounter, and tech references', () => {
  const refs: string[] = [];
  for (const zone of Object.values(C.maps))
    for (const m of Object.values(zone)) {
      for (const e of m.entities) {
        if ('dialogue' in e) e.dialogue?.forEach((r) => refs.push(r.dialogueId));
        if (e.type === 'exit') {
          expect(C.maps[e.to.zone][e.to.era ?? m.era]).toBeDefined();
          if (e.blockedDialogue) refs.push(e.blockedDialogue);
        }
        if (e.type === 'chest' && e.itemId) expect(C.items[e.itemId]).toBeDefined();
        if (e.type === 'foe') expect(C.encounters[e.encounterId]).toBeDefined();
      }
    }
  for (const e of Object.values(C.encounters)) {
    if (e.winDialogue) refs.push(e.winDialogue);
    for (const f of e.foes) expect(C.foes[f.foe]).toBeDefined();
  }
  for (const f of Object.values(C.foes))
    for (const p of f.phases ?? [])
      for (const id of p.skills) expect(f.skills.some((s) => s.id === id)).toBe(true);
  for (const id of HERO_IDS) for (const t of C.heroes[id].techs) expect(C.techs[t].heroes).toContain(id);
  expect(refs.filter((id) => !C.dialogues[id])).toEqual([]);
  for (const d of Object.values(C.dialogues)) {
    expect(d.nodes[d.start]).toBeDefined();
    for (const n of Object.values(d.nodes))
      for (const action of [n, ...(n.choices ?? [])]) {
        if (action.next) expect(d.nodes[action.next]).toBeDefined();
        for (const ef of action.effects ?? []) {
          if ('itemId' in ef) expect(C.items[ef.itemId]).toBeDefined();
          if (ef.type === 'battle') expect(C.encounters[ef.encounterId]).toBeDefined();
          if (ef.type === 'openShop') expect(C.shops[ef.shopId]).toBeDefined();
        }
      }
  }
});
function talk(w: WorldSim, id: string) {
  const e = w.visibleEntities().find((e) => e.id === id)!;
  const x = e.x + (e.type === 'prop' && e.radius ? 1 : 0);
  Object.assign(w.body.pos, { x, y: e.y, z: w.groundZ(x, e.y) });
  expect(w.hint()?.entityId).toBe(id);
  w.tick(16, { ...idle, interactPressed: true });
  expect(w.dialogue).toBeTruthy();
  finish(w);
}
function finish(w: WorldSim) {
  for (let i = 0; i < 30 && w.dialogue; i++) {
    if (w.dialogue.choices.length) w.choose(w.dialogue.choices[0]!.index);
    else w.advanceDialogue();
  }
  expect(w.dialogue).toBeNull();
}
function warp(w: WorldSim, zone: ZoneId, era: EraId) {
  w.apply([{ type: 'warp', zone, era, ...C.maps[zone][era].spawn }]);
}
it('plants the seed through dialogue, unlocks the crossing, fits the gear and weakens Kronovore', () => {
  const w = new WorldSim(C);
  w.shiftEra('e600');
  talk(w, 'druidMoss');
  expect(w.state.items.sunSeed).toBe(1);
  expect(w.sell('sunSeed')).toBe(false);
  warp(w, 'terrace', 'e600');
  talk(w, 'seedPlot');
  expect(w.state.items.sunSeed).toBeFalsy();
  for (const era of ERA_ORDER) {
    w.shiftEra(era);
    expect(w.tileAt(15, 16)?.kind).toBe({ e600: 'moss', e1000: 'canopy', e2300: 'starbark' }[era]);
  }
  w.shiftEra('e1000');
  talk(w, 'cinderhorn');
  const setup = w.drainEvents().find((e) => e.type === 'battle')!.setup;
  const sim = new CombatSim(C, setup);
  const boss = sim.state.combatants.at(-1)!;
  boss.hp = 0;
  boss.ko = true;
  sim.update(5);
  w.applyBattleResult(setup, sim.result()!);
  finish(w);
  expect(w.state.flags.cinderhornDefeated).toBe(true);
  expect(w.state.items.windmillGear).toBe(1);
  const shield = () => {
    warp(w, 'spire', 'e2300');
    talk(w, 'kronovore');
    const setup = w.drainEvents().find((e) => e.type === 'battle')!.setup;
    return new CombatSim(C, setup).state.combatants.at(-1)!.shield;
  };
  expect(shield()).toBe(C.foes.kronovore.phases![0]!.shield);
  expect(w.tileAt(15, 20)?.kind).toBe('void');
  warp(w, 'sunhearth', 'e1000');
  talk(w, 'windmill');
  expect(w.state.flags.windmillFixed).toBe(true);
  expect(shield()).toBe(C.foes.kronovore.phases![0]!.weakenedShield);
  expect(C.foes.kronovore.phases!.every((p) => p.weakenedShield! < p.shield! / 2)).toBe(true);
  expect(w.tileAt(15, 20)?.kind).toBe('glass');
  warp(w, 'sunhearth', 'e2300');
  talk(w, 'pendulumSpring');
  w.shiftEra('e1000');
  talk(w, 'tinkerBram');
  talk(w, 'mayorOdile');
  expect(w.state.flags.villageRestored).toBe(true);
  w.apply([{ type: 'setFlag', flag: 'aethelgardDefeated' }, { type: 'ending' }]);
  expect(w.drainEvents()).toContainEqual({ type: 'ending', endingId: 'threeDawns' });
});
it('equips upgrades, sells spares, uses supplies, rests and returns to the saved bench', () => {
  const w = new WorldSim(C);
  w.apply([{ type: 'gold', amount: 500 }]);
  expect(w.buy('meridian')).toBe(false);
  expect(w.buy('grasshopper')).toBe(true);
  const before = w.heroStats('vesper'),
    next = w.equipPreview('vesper', 'weapon', 'grasshopper');
  expect(next.atk - before.atk).toBe(5);
  expect(w.equip('pip', 'weapon', 'grasshopper')).toBe(false);
  expect(w.equip('vesper', 'weapon', 'grasshopper')).toBe(true);
  expect(w.heroStats('vesper')).toEqual(next);
  expect(w.sell('dawnblade')).toBe(true);
  expect(w.useItem('potion', 'lyra')).toBe(false);
  w.state.heroes.lyra.hp = 0;
  expect(w.useItem('revive', 'lyra')).toBe(true);
  expect(w.state.heroes.lyra.hp).toBe(35);
  w.rest();
  warp(w, 'terrace', 'e600');
  w.state.heroes.lyra.hp = 0;
  w.recoverAtBench();
  expect(w.state.zone).toBe('sunhearth');
  expect(w.state.heroes.lyra.hp).toBe(70);
});
it('places every encounter on valid arena ground and keeps every combatant in bounds', () => {
  for (const maps of Object.values(C.maps))
    for (const m of Object.values(maps)) {
      const w = world(m, { sunSeedPlanted: true });
      for (const e of w.visibleEntities()) {
        if (e.type !== 'foe') continue;
        const s = w.encounterSetup(e.encounterId, { center: e });
        for (const { pos: p } of [...s.foes, ...s.heroes]) {
          const tile = w.tileAt(p.x, p.y)!;
          expect(Math.hypot(p.x - s.center.x, p.y - s.center.y)).toBeLessThanOrEqual(s.radius);
          expect(tile.z).toBe(p.z);
          expect(tile.solid).toBeFalsy();
          expect(['void', 'water']).not.toContain(tile.kind);
        }
      }
    }
});
