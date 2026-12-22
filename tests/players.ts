/**
 * Human-like battle players for balance work. They use everything the menus offer (team techs, healing,
 * items) and their timing is noisy, so results track what people get rather than what a perfect bot gets.
 */
import { CONTENT as C } from '../src/data';
import { CombatSim, WorldSim, createNewGame } from '../src/engine';
import { HERO_IDS, type BattleSetup, type EquipSlot, type HeroId, type TechId } from '../src/types';

export interface Skill { spreadMs: number; missRate: number; mashPerSec: number }
export const AVERAGE: Skill = { spreadMs: 75, missRate: 0.15, mashPerSec: 7 };
export const NOVICE: Skill = { spreadMs: 110, missRate: 0.35, mashPerSec: 5 };

export type Gear = Partial<Record<HeroId, Partial<Record<EquipSlot, string>>>>;
/** What the shops and chests offer someone who looks around before the Spire. */
export const GEARED: Gear = {
  vesper: { weapon: 'meridian', armor: 'fireproof', relic: 'thimble' },
  pip: { weapon: 'flywheel', armor: 'orchard' },
  lyra: { weapon: 'redshift', armor: 'orchard' },
};
const PACK = { potion: 5, ether: 3, revive: 3, tonic: 2 };

export function bossSetup(id: string, level: number, gear: Gear = {}, flags: Record<string, boolean> = {}, items: Record<string, number> = PACK): BattleSetup {
  const map = Object.values(C.maps).flatMap((z) => Object.values(z)).find((m) => m.entities.some((e) => e.type === 'foe' && e.encounterId === id))!;
  const at = map.entities.find((e) => e.type === 'foe' && e.encounterId === id)!;
  const state = createNewGame(C);
  Object.assign(state, { zone: map.zone, era: map.era, pos: { ...map.spawn, z: 0 }, items: { ...items }, flags: { sunSeedPlanted: true, ...flags } });
  for (const h of HERO_IDS) {
    state.heroes[h].level = level;
    Object.assign(state.heroes[h].equip, gear[h]);
  }
  const w = new WorldSim(C, state);
  w.rest();
  return w.encounterSetup(id, { center: at });
}

function noise(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const uniform = () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
  return { uniform, normal: () => Math.sqrt(-2 * Math.log(uniform() || 1e-9)) * Math.cos(2 * Math.PI * uniform()) };
}

function decide(b: CombatSim) {
  const s = b.state;
  const heroes = s.combatants.filter((u) => u.heroId);
  const me = s.activeUid!;
  const down = heroes.find((h) => h.ko);
  if (down && b.command({ type: 'item', itemId: 'revive', targetUid: down.uid })) return;
  const hurt = heroes.filter((h) => !h.ko && h.hp < h.stats.maxHp * 0.45).sort((x, y) => x.hp - y.hp);
  if (hurt[0]) {
    const uid = hurt[0].uid;
    if (me === 'lyra' && b.command({ type: 'tech', techId: 'starmend', targetUid: uid })) return;
    if (me === 'pip' && b.command({ type: 'tech', techId: 'patchUp', targetUid: uid })) return;
    if (hurt.length > 1 && b.command({ type: 'item', itemId: 'tonic', targetUid: uid })) return;
    if (b.command({ type: 'item', itemId: 'potion', targetUid: uid })) return;
  }
  const foe = s.combatants.find((u) => u.foeId && !u.ko)!.uid;
  let best: TechId | null = null;
  let value = 0;
  for (const { techId, usable } of b.availableTechs()) {
    const t = C.techs[techId];
    if (!usable || t.heal || !t.power) continue;
    const sum = b.preview({ type: 'tech', techId, targetUid: foe })?.estimate.reduce((n, e) => n + e.amount, 0) ?? 0;
    const each = (sum * (t.timing === 'bounce' ? 2.4 : 1)) / t.heroes.length ** 0.8;
    if (each > value) [value, best] = [each, techId];
  }
  if (best && b.command({ type: 'tech', techId: best, targetUid: foe })) return;
  if (s.combatants.find((u) => u.uid === me)!.mp < 6 && b.command({ type: 'item', itemId: 'ether', targetUid: me })) return;
  b.command({ type: 'attack', targetUid: foe });
}

export function fight(setup: BattleSetup, skill: Skill | null, seed: number) {
  const b = new CombatSim(C, { ...setup, seed });
  const rnd = noise(seed + 17);
  let beat = '';
  let pressAt = 0;
  let foeActions = 0;
  let heroTurns = 0;
  let nextMash = 0;
  const phases = new Set<number>();
  for (let i = 0; i < 60000 && !b.result(); i++) {
    if (b.state.phase === 'command') decide(b);
    const p = b.prompt();
    if (p && skill) {
      if (p.kind === 'charge') {
        if (b.state.timeMs >= nextMash) {
          b.press();
          nextMash = b.state.timeMs + 1000 / skill.mashPerSec;
        }
      } else {
        const key = `${b.state.stats.turns}/${foeActions}/${p.kind}/${p.kind === 'bounce' ? p.count : p.count}`;
        if (key !== beat) {
          beat = key;
          pressAt = rnd.uniform() < skill.missRate ? NaN : -rnd.normal() * skill.spreadMs;
        }
        if (p.msToBeat <= pressAt) {
          b.press();
          pressAt = NaN;
        }
      }
    }
    b.update(10);
    for (const e of b.drainEvents()) {
      if (e.type === 'actionStart') {
        if (e.kind === 'foeSkill') foeActions++;
        else heroTurns += b.state.action?.actorUids.length ?? 1;
      }
      if (e.type === 'bossPhase') phases.add(e.phase);
    }
  }
  const result = b.result();
  return { won: result?.outcome === 'victory', heroTurns, commands: b.state.stats.turns, foeActions, seconds: b.state.timeMs / 1000, phases: phases.size, taken: b.state.stats.damageTaken };
}

export function sample(setup: BattleSetup, skill: Skill | null, runs = 40) {
  const all = Array.from({ length: runs }, (_, i) => fight(setup, skill, 1000 + i * 7919));
  const mean = (k: 'heroTurns' | 'commands' | 'foeActions' | 'seconds' | 'taken') => Math.round((all.reduce((n, r) => n + r[k], 0) / runs) * 10) / 10;
  return { winRate: all.filter((r) => r.won).length / runs, heroTurns: mean('heroTurns'), commands: mean('commands'), foeActions: mean('foeActions'), seconds: mean('seconds'), taken: mean('taken') };
}
