import {
  ATB_MAX,
  BATTLE_ERA_ROUNDS,
  EARLY_LOCK_MS,
  ERA_ORDER,
  ERA_SHIFT_ECHO_COST,
  GOOD_MS,
  GOOD_MULT,
  GUARD_MULT,
  MAX_BOUNCES,
  MAX_STAR_ECHO,
  PARRY_ATB_BONUS,
  PERFECT_MS,
  PERFECT_MULT,
  RELAXED_MULT,
  REWIND_CHARGES,
  type ActiveAction,
  type BattleCommand,
  type BattleResult,
  type BattleSetup,
  type BattleState,
  type Beat,
  type Combatant,
  type CombatEvent,
  type Element,
  type EnemySkill,
  type EraId,
  type GameContent,
  type Grade,
  type ICombatSim,
  type ItemDef,
  type StatusSpec,
  type TechDef,
  type TimingPrompt,
  type Vec3,
} from '../types';
import { clamp, distance, Floor, matches, nextSeed, resolveMap } from './navigation';
import { facingOf } from './iso';
import { areaHits, constrain, offset, perk, status, toward } from './battleMath';

const dummy: EnemySkill = {
  id: 'practice',
  name: 'Practice Swing',
  telegraph: 'Watch the straw hand!',
  element: 'none',
  power: 0.45,
  stat: 'atk',
  area: { shape: 'single' },
  target: 'hero',
  beats: [1520],
  weight: 1,
};
type Snapshot = { state: BattleState; gap: number; attempts: number; roundProgress: number };
type Move = Exclude<BattleCommand, { type: 'rewind' | 'wait' }>;
const base = (uid: string, pos: Vec3) => ({
  uid,
  pos: { ...pos },
  home: { ...pos },
  facing: 's' as const,
  statuses: [],
  shield: 0,
  phase: 0,
  anim: 'idle' as const,
  animMs: 0,
  usedLastStand: false,
  turnsTaken: 0,
});
export class CombatSim implements ICombatSim {
  readonly state: BattleState;
  private floor: Floor;
  private events: CombatEvent[] = [];
  private previous?: Snapshot;
  private current?: Snapshot;
  private gap = 0;
  private attempts = 0;
  private roundProgress = 0;
  private delay = 420;
  private remainder = 0;
  private outcome: BattleResult | null = null;
  private skill?: EnemySkill;
  private actionCommand?: Move;
  constructor(
    private content: GameContent,
    readonly setup: BattleSetup,
  ) {
    this.floor = new Floor(
      resolveMap(content.maps[setup.zone][setup.era], (c) =>
        matches(c, setup.flags, setup.items, setup.heroes[0]?.level),
      ),
    );
    const heroes = setup.heroes.map<Combatant>((h) => ({
      ...base(h.heroId, h.pos),
      heroId: h.heroId,
      side: 'hero',
      level: h.level,
      name: content.heroes[h.heroId].name,
      hp: h.hp,
      mp: h.mp,
      ko: h.hp <= 0,
      stats: { ...h.stats },
      weak: [],
      resist: [],
      perks: structuredClone(h.perks),
      atb: setup.firstStrike === 'jump' ? ATB_MAX : setup.firstStrike === 'ambushed' ? 0 : 40,
    }));
    for (const h of heroes) h.atb = h.ko ? 0 : Math.min(ATB_MAX, h.atb + perk(h, 'startAtb'));
    const foes = setup.foes.map<Combatant>(({ foeId, pos }, i) => {
      const f = content.foes[foeId];
      return {
        ...base('foe' + i, pos),
        side: 'foe',
        foeId,
        name: setup.training ? 'Straw Dummy' : f.name,
        stats: { ...f.stats },
        level: f.level,
        ko: false,
        hp: f.stats.maxHp,
        mp: f.stats.maxMp,
        atb: setup.firstStrike === 'ambushed' ? ATB_MAX : Math.max(0, 26 - i * 10),
        perks: [],
        weak: [...f.weak],
        resist: [...f.resist],
      };
    });
    this.state = {
      phase: 'intro',
      timeMs: 0,
      rng: setup.seed,
      round: 1,
      combatants: [...heroes, ...foes],
      activeUid: null,
      ready: [],
      holding: false,
      action: null,
      starEcho: Math.min(
        MAX_STAR_ECHO,
        heroes.reduce((n, h) => n + perk(h, 'startEcho'), 0),
      ),
      rewindCharges: REWIND_CHARGES,
      canRewind: false,
      fieldEra: setup.era,
      nativeEra: setup.era,
      fieldRounds: 0,
      hitstopMs: 0,
      items: { ...setup.items },
      comboCount: 0,
      stats: { perfects: 0, goods: 0, parries: 0, damageDealt: 0, damageTaken: 0, turns: 0, maxBounce: 0 },
      options: { ...setup.options },
    };
    for (const c of this.state.combatants) {
      const other = (c.heroId ? foes : heroes)[0];
      if (other) c.facing = facingOf(other.pos.x - c.pos.x, other.pos.y - c.pos.y);
      if (c.ko) c.anim = 'ko';
    }
    for (const f of foes) {
      this.phase(f, 0);
      if (setup.firstStrike === 'jump') this.damage(f, Math.max(1, Math.round(0.12 * f.hp)), 'none', false);
    }
    this.checkEnd();
  }
  private live(side: Combatant['side']) {
    return this.state.combatants.filter((c) => c.side === side && !c.ko);
  }
  private unit(uid: string) {
    return this.state.combatants.find((c) => c.uid === uid)!;
  }
  private random() {
    this.state.rng = nextSeed(this.state.rng);
    return this.state.rng / 4294967296;
  }
  drainEvents() {
    return this.events.splice(0);
  }
  result() {
    return this.outcome;
  }
  private phase(c: Combatant, index: number) {
    const f = this.content.foes[c.foeId!],
      p = f.phases?.[index];
    if (!p) return;
    c.phase = index;
    c.stats = { ...f.stats };
    for (const [key, mult] of Object.entries(p.statMult ?? {})) {
      const k = key as keyof typeof c.stats;
      c.stats[k] = Math.round(c.stats[k] * mult);
    }
    c.hp = Math.min(c.hp, c.stats.maxHp);
    c.shield = (f.weakenFlag && this.setup.flags[f.weakenFlag] ? p.weakenedShield : undefined) ?? p.shield ?? 0;
    if (p.era) {
      this.state.nativeEra = p.era;
      this.changeEra(p.era, 0);
    }
    this.events.push({ type: 'bossPhase', uid: c.uid, phase: index, name: p.name, line: p.line });
  }
  private changeEra(to: EraId, rounds: number) {
    const s = this.state;
    if (to !== s.fieldEra || rounds)
      this.events.push({ type: 'eraShift', from: s.fieldEra, to, pos: { ...this.setup.center } });
    s.fieldEra = to;
    s.fieldRounds = rounds;
  }
  private checkEnd() {
    if (this.outcome) return true;
    const units = this.state.combatants;
    if (!units.some((c) => !c.ko && c.side === 'hero')) this.finish('defeat');
    else if (!units.some((c) => !c.ko && c.side === 'foe')) this.finish('victory');
    return !!this.outcome;
  }
  private finish(outcome: BattleResult['outcome']) {
    const s = this.state,
      won = outcome === 'victory' && !this.setup.training;
    s.phase = outcome;
    s.action = null;
    s.activeUid = null;
    s.ready = [];
    s.canRewind = false;
    const heroes = s.combatants.filter((c) => c.heroId);
    for (const c of s.combatants) {
      c.pos = { ...c.home };
      c.anim = c.ko ? 'ko' : won && c.heroId ? 'victory' : 'idle';
    }
    const foes = won ? this.setup.foes.map((f) => this.content.foes[f.foeId]) : [];
    this.outcome = {
      outcome,
      heroes: heroes.map((h) => ({ heroId: h.heroId!, hp: h.hp, mp: h.mp })),
      items: { ...(this.setup.training ? this.setup.items : s.items) },
      xp: foes.reduce((n, f) => n + f.xp, 0),
      gold: Math.round(
        foes.reduce((n, f) => n + f.gold, 0) * (1 + heroes.reduce((n, h) => n + perk(h, 'goldBoost'), 0)),
      ),
      drops: foes.flatMap((f) => f.drops.filter((d) => this.random() < d.chance).map((d) => d.itemId)),
      foesBeaten: foes.map((f) => f.id),
      stats: { ...s.stats },
    };
    this.events.push({ type: outcome });
  }
  update(dtMs: number) {
    if (!Number.isFinite(dtMs) || dtMs <= 0) return;
    this.remainder += Math.min(dtMs, 60000);
    while (this.remainder >= 5 && !this.outcome) {
      this.remainder -= 5;
      this.step(5);
    }
  }
  private step(ms: number) {
    const s = this.state;
    if (s.hitstopMs > 0) {
      s.hitstopMs = Math.max(0, s.hitstopMs - ms);
      return;
    }
    s.timeMs += ms;
    for (const c of s.combatants) {
      c.animMs += ms;
      if (c.animMs > 350 && ['hurt', 'guard', 'parry'].includes(c.anim)) c.anim = 'idle';
    }
    if (s.phase !== 'action' && this.checkEnd()) return;
    if (s.phase === 'intro' || s.phase === 'phaseShift') {
      this.delay -= ms;
      if (this.delay > 0) return;
      s.phase = 'ticking';
    }
    if (s.phase === 'command' && s.options.atbMode === 'wait') return;
    this.gap = Math.max(0, this.gap - ms);
    for (const c of s.combatants) {
      if (c.ko || s.action?.actorUids.includes(c.uid)) continue;
      const speed =
        (1 + status(c, 'haste')) * (1 - status(c, 'slow')) * (c.heroId && s.fieldEra === 'e1000' ? 1.25 : 1);
      c.atb = Math.min(ATB_MAX, c.atb + ms * (10 + c.stats.spd) * 0.001 * speed);
      if (c.atb === ATB_MAX && c.heroId && !s.ready.includes(c.uid)) {
        if (!this.turnStart(c)) continue;
        s.ready.push(c.uid);
        s.holding = false;
        this.events.push({ type: 'ready', uid: c.uid });
      }
    }
    if (this.checkEnd()) return;
    if (s.action) {
      this.advanceAction(ms);
      return;
    }
    for (const f of this.live('foe')) {
      const next = this.content.foes[f.foeId!].phases?.[f.phase + 1];
      if (next && f.hp <= next.atHpPct * f.stats.maxHp) {
        this.phase(f, f.phase + 1);
        s.phase = 'phaseShift';
        this.delay = 1100;
        return;
      }
    }
    const foe = this.live('foe').find((f) => f.atb >= ATB_MAX);
    if (foe && !this.gap) {
      if (this.turnStart(foe)) this.enemyAction(foe);
      this.checkEnd();
      return;
    }
    if (s.ready.length && !s.holding && s.phase !== 'command') {
      s.activeUid = s.ready[0]!;
      s.phase = 'command';
      s.canRewind = !!this.previous && s.rewindCharges > 0;
      // Active-mode interruptions may reopen an unspent command. Keep its original snapshot.
      if (!this.current && s.rewindCharges)
        this.current = structuredClone({
          state: s,
          gap: this.gap,
          attempts: this.attempts,
          roundProgress: this.roundProgress,
        });
    }
  }
  private turnStart(c: Combatant) {
    const burn = status(c, 'burn'),
      stun = status(c, 'stun');
    if (burn) this.damage(c, Math.round(Math.min(c.stats.maxHp, 300) * burn), 'solar', false);
    if (c.ko) return false;
    this.heal(
      c,
      'hp',
      Math.round(c.stats.maxHp * (status(c, 'regen') + (c.heroId && this.state.fieldEra === 'e600' ? 0.06 : 0))) +
        perk(c, 'hpRegen'),
    );
    this.heal(c, 'mp', perk(c, 'mpRegen'));
    c.statuses = c.statuses.filter((t) => --t.turns > 0);
    if (stun) {
      c.atb = 0;
      return false;
    }
    return true;
  }
  cycleActive() {
    const s = this.state;
    if (s.phase === 'command' && s.ready.length > 1) {
      s.ready.push(s.ready.shift()!);
      s.activeUid = s.ready[0]!;
    }
  }
  private cost(t: TechDef) {
    return Math.ceil(t.mpCost / (this.state.fieldEra === 'e2300' ? 2 : 1));
  }
  private techReason(t: TechDef, c: Combatant) {
    if (!t || !c.heroId || !t.heroes.includes(c.heroId)) return 'Wrong hero';
    for (const id of t.heroes) {
      const h = this.state.combatants.find((u) => u.heroId === id);
      if (!h || h.ko) return 'Partner down';
      if (!this.setup.heroes.find((u) => u.heroId === id)?.techs.includes(t.id)) return 'Not learned';
      if (h.atb < ATB_MAX) return h.name + ' is not ready. Try Chrono, then Wait.';
      if (h.mp < this.cost(t)) return h.name + ' needs MP';
    }
    return null;
  }
  availableTechs(uid = this.state.activeUid ?? '') {
    const c = this.unit(uid);
    if (!c?.heroId) return [];
    return (this.setup.heroes.find((h) => h.heroId === c.heroId)?.techs ?? []).map((techId) => {
      const reason = this.techReason(this.content.techs[techId], c);
      return { techId, reason, usable: !reason };
    });
  }
  private targets(cmd: Move, c: Combatant) {
    const tech = cmd.type === 'tech' ? this.content.techs[cmd.techId] : undefined;
    const use = cmd.type === 'item' ? this.content.items[cmd.itemId]?.use : undefined;
    const kind = tech?.target ?? use?.target ?? 'enemy',
      friendly = kind === 'ally' || kind === 'allAllies';
    const candidates = this.state.combatants.filter(
      (t) => t.side === (friendly ? 'hero' : 'foe') && t.ko === !!use?.revive,
    );
    const uid = 'targetUid' in cmd ? cmd.targetUid : undefined,
      selected = uid && this.unit(uid);
    const target =
      candidates.find((t) => t.uid === uid) ?? (friendly && candidates.includes(c) ? c : candidates[0]);
    return { tech, use, friendly, candidates, target, selected, kind };
  }
  whyNot(cmd: BattleCommand) {
    const s = this.state;
    if (s.phase !== 'command' || !s.activeUid) return 'Wait for a turn';
    const c = this.unit(s.activeUid);
    if (!c || c.ko || c.atb < ATB_MAX) return 'Not ready';
    if (cmd.type === 'rewind') return s.canRewind && this.previous && s.rewindCharges ? null : 'No earlier turn';
    if (cmd.type === 'flee')
      return this.setup.training || (this.setup.canFlee && !this.setup.boss) ? null : 'Cannot flee';
    if (cmd.type === 'defend') return null;
    if (cmd.type === 'wait')
      return this.live('hero').some((h) => h.atb < ATB_MAX) ? null : 'Everyone is ready';
    if (cmd.type === 'eraShift')
      return ERA_ORDER.includes(cmd.era) && s.starEcho >= ERA_SHIFT_ECHO_COST ? null : 'Need 3 Star Echoes';
    const { use, target, selected, friendly, kind } = this.targets(cmd, c);
    if (cmd.type === 'tech') {
      const reason = this.techReason(this.content.techs[cmd.techId], c);
      if (reason) return reason;
    }
    if (cmd.type === 'item' && (!use || !(s.items[cmd.itemId]! > 0))) return 'Item unavailable';
    if (!target) return 'No target';
    if (kind !== 'allAllies' && kind !== 'allEnemies') {
      if ((cmd.targetUid && !selected) || (selected && selected.side !== (friendly ? 'hero' : 'foe')))
        return 'Invalid target';
      if (use?.revive && selected && !selected.ko) return 'Already awake';
    }
    return null;
  }
  private geometry(c: Combatant, cmd: Move) {
    const { target, tech, use, candidates, friendly, kind } = this.targets(cmd, c);
    if (!target) return null;
    const area = tech?.area ?? (kind === 'allAllies' ? { shape: 'all' as const } : { shape: 'single' as const });
    const hit = areaHits(area, c, target, candidates, this.live('hero'), friendly, tech?.pull, (u, p) =>
      this.constrain(u, p),
    );
    return { ...hit, target, tech, use };
  }
  private constrain(c: Combatant, p: Vec3) {
    return constrain(this.floor, this.setup.center, this.setup.radius, c, p);
  }
  private beatPower(tech?: TechDef, index = 0) {
    switch (tech?.timing) {
      case 'bounce': return 0.55 + index * 0.09;
      case 'double': return 0.58;
      case 'triple': return 0.4;
      default: return 1;
    }
  }
  preview(cmd: BattleCommand) {
    if (!this.state.activeUid || !(cmd.type === 'attack' || cmd.type === 'tech' || cmd.type === 'item'))
      return null;
    const c = this.unit(this.state.activeUid),
      g = this.geometry(c, cmd);
    if (!g) return null;
    const { preview, tech, use } = g;
    // Estimate a neutral rhythm. Additional Sky Bounce hits depend on player input.
    const beats = tech?.timing === 'double' ? 2 : tech?.timing === 'triple' ? 3 : 1;
    preview.estimate = preview.hitUids.map((uid) => ({
      uid,
      amount: beats * Math.round(this.amount(c, this.unit(uid), tech, use) * this.beatPower(tech)),
    }));
    return preview;
  }
  command(cmd: BattleCommand) {
    if (this.whyNot(cmd)) return false;
    const s = this.state;
    if (cmd.type === 'rewind') {
      const snap = structuredClone(this.previous!);
      Object.assign(s, snap.state, { rewindCharges: 0, canRewind: false });
      this.current = this.previous = undefined;
      this.gap = snap.gap;
      this.attempts = snap.attempts;
      this.roundProgress = snap.roundProgress;
      this.remainder = 0;
      this.events = [{ type: 'rewind' }];
      return true;
    }
    if (cmd.type === 'wait') {
      // Nothing was spent. Rewind should return to the lined-up party, so snapshot afresh next time.
      this.current = undefined;
      s.holding = true;
      s.phase = 'ticking';
      s.activeUid = null;
      s.canRewind = false;
      return true;
    }
    const c = this.unit(s.activeUid!),
      g = this.geometry(c, cmd)!;
    this.previous = this.current;
    this.current = undefined;
    const { tech, use, preview, target } = g;
    this.actionCommand = { ...cmd };
    this.skill = undefined;
    const actors = [
      c,
      ...(tech?.heroes ?? [])
        .filter((id) => id !== c.heroId)
        .map((id) => this.state.combatants.find((h) => h.heroId === id)!),
    ];
    if (tech) for (const h of actors) h.mp -= this.cost(tech);
    if (cmd.type === 'item') s.items[cmd.itemId] = s.items[cmd.itemId]! - 1;
    if (cmd.type === 'eraShift') s.starEcho -= ERA_SHIFT_ECHO_COST;
    const timing = tech?.timing ?? (cmd.type === 'attack' ? 'single' : 'none');
    const times =
      timing === 'double'
        ? [505, 965]
        : timing === 'triple'
          ? [630, 1190, 1750]
          : timing === 'charge'
            ? [1440]
            : timing === 'none'
              ? []
              : [520];
    const beats = times.map<Beat>((atMs, id) => ({
      id,
      atMs,
      kind: timing === 'bounce' || timing === 'triple' ? timing : 'hit',
      targetUid: target.uid,
      grade: null,
      landed: false,
    }));
    const name =
      tech?.name ??
      (cmd.type === 'item'
        ? this.content.items[cmd.itemId]!.name
        : cmd.type === 'eraShift'
          ? 'Era Shift'
          : cmd.type[0]!.toUpperCase() + cmd.type.slice(1));
    this.start({
      kind: cmd.type,
      name,
      actorUids: actors.map((h) => h.uid),
      targetUids: preview.hitUids,
      techId: tech?.id,
      itemId: cmd.type === 'item' ? cmd.itemId : undefined,
      element: tech?.element ?? use?.element ?? 'none',
      area: preview.area,
      focus: preview.center,
      elapsedMs: 0,
      durationMs: times.length ? times.at(-1)! + 580 : 680,
      beats,
      charge: timing === 'charge' ? { fromMs: 180, toMs: 1380, presses: 0, max: 8 } : undefined,
      bounces: 0,
    });
    s.stats.turns++;
    return true;
  }
  private enemyAction(c: Combatant) {
    const f = this.content.foes[c.foeId!],
      pool = f.phases?.[c.phase]?.skills;
    const skills = f.skills.filter((k) => !pool || pool.includes(k.id));
    let roll = this.random() * skills.reduce((n, k) => n + k.weight, 0);
    const skill = (this.skill = this.setup.training
      ? dummy
      : (skills.find((k) => (roll -= k.weight) <= 0) ?? skills[0] ?? dummy));
    this.actionCommand = undefined;
    const heroes = this.live('hero'),
      target = skill.target === 'self' ? c : heroes[Math.floor(this.random() * heroes.length)]!;
    const hits =
      skill.target === 'self'
        ? [c.uid]
        : areaHits(skill.area, c, target, heroes, heroes, false, undefined, (_, p) => p).preview.hitUids;
    this.start({
      kind: 'foeSkill',
      name: skill.name,
      actorUids: [c.uid],
      targetUids: hits,
      skillId: skill.id,
      element: skill.element,
      area: skill.area,
      focus: { ...target.home },
      elapsedMs: 0,
      durationMs: (skill.beats.at(-1) ?? 440) + 530,
      bounces: 0,
      beats: skill.beats.map((atMs, id) => ({
        atMs,
        id,
        kind: 'parry',
        targetUid: target.uid,
        grade: null,
        landed: false,
      })),
    });
  }
  private start(a: ActiveAction) {
    const s = this.state;
    for (const uid of a.actorUids) {
      const c = this.unit(uid);
      c.atb = 0;
      c.turnsTaken++;
      c.anim = 'windup';
      c.animMs = 0;
      c.facing = facingOf(a.focus.x - c.pos.x, a.focus.y - c.pos.y, c.facing);
    }
    s.ready = s.ready.filter((uid) => !a.actorUids.includes(uid));
    s.activeUid = null;
    s.canRewind = false;
    s.phase = 'action';
    s.action = a;
    this.events.push({
      type: 'actionStart',
      name: a.name,
      uid: a.actorUids[0]!,
      kind: a.kind,
      techId: a.techId,
      skillId: a.skillId,
      telegraph: this.skill?.telegraph,
    });
  }
  private bounceMax(c: Combatant) {
    return MAX_BOUNCES + perk(c, 'extraBounce');
  }
  prompt(): TimingPrompt | null {
    const a = this.state.action;
    if (!a || this.state.hitstopMs || (a.charge && (a.elapsedMs < a.charge.fromMs || a.elapsedMs > a.charge.toMs)))
      return null;
    const beat = a.beats.find((b) => !b.landed);
    if (!beat || beat.grade) return null;
    const actor = this.unit(a.actorUids[0]!);
    const target = this.unit(beat.targetUid);
    const unit = beat.kind === 'parry' ? target : actor;
    const mult = this.state.options.relaxedTiming ? RELAXED_MULT : 1;
    const wider = perk(unit, 'widerTiming');
    const kind = a.charge ? 'charge' : beat.kind;
    return {
      kind,
      label:
        kind === 'charge'
          ? 'Tap rapidly'
          : kind === 'parry'
            ? 'Parry'
            : kind === 'bounce'
              ? 'Bounce'
              : kind === 'triple'
                ? 'Starfall'
                : 'Strike',
      msToBeat: beat.atMs - a.elapsedMs,
      perfectMs: (PERFECT_MS + wider) * mult,
      goodMs: (GOOD_MS + wider) * mult,
      pos: { ...target.pos },
      targetUid: target.uid,
      count: a.charge?.presses ?? (kind === 'bounce' ? a.bounces : beat.id + 1),
      max: a.charge?.max ?? (kind === 'bounce' ? this.bounceMax(actor) : a.beats.length),
      msLeft: a.charge ? Math.max(0, a.charge.toMs - a.elapsedMs) : undefined,
    };
  }
  press(): Grade | null {
    const a = this.state.action,
      p = this.prompt();
    if (!a || !p) return null;
    if (a.charge) {
      const ch = a.charge;
      if (a.elapsedMs >= ch.fromMs && a.elapsedMs <= ch.toMs && ch.presses < ch.max) {
        ch.presses++;
        this.events.push({ type: 'charge', count: ch.presses, max: ch.max });
      }
      return null;
    }
    if (p.msToBeat > EARLY_LOCK_MS || p.msToBeat < -p.goodMs) return null;
    const beat = a.beats.find((b) => !b.landed)!;
    const delta = Math.abs(p.msToBeat);
    beat.grade = delta <= p.perfectMs ? 'perfect' : delta <= p.goodMs ? 'good' : 'miss';
    if (p.msToBeat <= 0) this.land(a, beat);
    return beat.grade;
  }
  private advanceAction(ms: number) {
    const s = this.state,
      a = s.action!;
    a.elapsedMs += ms;
    const t = a.elapsedMs,
      first = a.beats[0]?.atMs ?? 340,
      last = a.beats.at(-1)?.atMs ?? 340;
    const beat = a.beats.find((b) => !b.landed);
    // Burn can knock out a target as its bar fills during another unit's windup.
    if (beat && this.unit(beat.targetUid).ko) {
      const replacement = this.live(beat.kind === 'parry' ? 'hero' : 'foe')[0]!;
      beat.targetUid = replacement.uid;
      a.focus = { ...replacement.home };
    }
    const start = (beat?.id ?? 0) > 0 ? a.beats[beat!.id - 1]!.atMs : 0;
    const arc = beat ? Math.sin(Math.PI * clamp((t - start) / (beat.atMs - start), 0, 1)) : 0;
    for (const uid of a.actorUids) {
      const c = this.unit(uid);
      if (c.ko) continue;
      const melee =
        a.kind === 'attack' ||
        (a.kind === 'foeSkill' && this.skill?.target === 'hero') ||
        (a.techId && this.content.techs[a.techId].stat === 'atk');
      const dash = melee
        ? Math.min(clamp((t - first + 320) / 290, 0, 1), clamp((a.durationMs - t) / 310, 0, 1))
        : 0;
      const dist = Math.max(0, distance(c.home, a.focus) - (a.beats[0]?.kind === 'bounce' ? 0 : 0.78));
      const q = offset(c.home, toward(c.home, a.focus), dist * dash);
      q.z = c.home.z + (a.focus.z - c.home.z) * dash + arc * (beat?.kind === 'bounce' ? 2.3 : melee ? 0.32 : 0);
      c.pos = q;
      const anim =
        t > last + 260
          ? 'idle'
          : a.charge && t < first
            ? 'charge'
            : t < first - 95
              ? 'windup'
              : melee
                ? 'strike'
                : 'cast';
      if (c.anim !== anim) {
        c.anim = anim;
        c.animMs = 0;
      }
    }
    if (beat && t >= beat.atMs) {
      if (a.charge)
        beat.grade =
          a.charge.presses === a.charge.max ? 'perfect' : a.charge.presses >= a.charge.max / 2 ? 'good' : 'ok';
      // Commit graded strikes on the beat. With no press, preserve the late half-window.
      if (beat.grade || t > beat.atMs + (this.prompt()?.goodMs ?? GOOD_MS)) this.land(a, beat);
    } else if (!a.beats.length && t >= 340 && t - ms < 340) this.resolve(a, 'ok', 0);
    if (this.outcome || t < a.durationMs) return;
    for (const uid of a.actorUids) {
      const c = this.unit(uid);
      c.pos = { ...c.home };
      c.anim = c.ko ? 'ko' : 'idle';
      c.animMs = 0;
    }
    s.holding = false;
    if (a.kind === 'foeSkill') this.gap = 490;
    else if (a.kind !== 'eraShift') {
      // A round is one paid ATB bar per surviving hero. Team techs spend several.
      this.roundProgress += a.actorUids.length;
      if (this.roundProgress >= this.live('hero').length) {
        this.roundProgress = 0;
        s.round++;
        if (s.fieldRounds > 0 && --s.fieldRounds === 0) this.changeEra(s.nativeEra, 0);
      }
    }
    s.action = null;
    s.phase = 'ticking';
  }
  private land(a: ActiveAction, b: Beat) {
    if (b.landed) return;
    b.landed = true;
    const s = this.state,
      grade = (b.grade ??= 'ok'),
      parry = b.kind === 'parry';
    const actor = this.unit(a.actorUids[0]!);
    const c = parry ? this.unit(b.targetUid) : actor;
    const perfect = grade === 'perfect',
      good = grade === 'good';
    if (perfect || good) {
      s.comboCount++;
      if (perfect) {
        s.stats.perfects++;
        if (parry) s.stats.parries++;
        s.hitstopMs = 75;
        this.events.push({ type: 'hitstop', ms: 75 }, { type: 'shake', power: 4 });
      } else s.stats.goods++;
      if (perfect || perk(c, 'echoOnGood')) this.echo(1);
    } else s.comboCount = 0;
    if (b.kind === 'bounce') {
      a.bounces++;
      s.stats.maxBounce = Math.max(s.stats.maxBounce, a.bounces);
      if ((perfect || good) && a.bounces < this.bounceMax(c)) {
        const atMs = b.atMs + Math.max(350, 570 - a.bounces * 28);
        a.beats.push({ ...b, atMs, id: b.id + 1, grade: null, landed: false });
        a.durationMs = atMs + 580;
      }
    }
    this.events.push({
      type: 'grade',
      grade: parry && perfect ? 'parry' : parry && good ? 'guard' : grade,
      uid: c.uid,
      pos: { ...c.pos },
      bounce: a.bounces || undefined,
    });
    this.resolve(a, grade, b.id);
    if (this.outcome) return;
    const next = a.beats[b.id + 1];
    if (next && this.unit(next.targetUid).ko) {
      const replacement = this.live(parry ? 'hero' : 'foe')[0]!;
      for (const beat of a.beats) if (!beat.landed) beat.targetUid = replacement.uid;
      a.focus = { ...replacement.home };
    }
  }
  private echo(amount: number) {
    const s = this.state,
      gained = Math.min(MAX_STAR_ECHO - s.starEcho, amount);
    s.starEcho += gained;
    this.events.push({ type: 'echo', total: s.starEcho, gained });
  }
  private amount(c: Combatant, target: Combatant, t?: TechDef, use?: ItemDef['use'], skill?: EnemySkill) {
    if (use) return use.damage ?? use.healHp ?? use.healMp ?? Math.round((use.revive ?? 0) * target.stats.maxHp);
    const move = t ?? skill,
      key = move?.stat ?? 'atk',
      element = move?.element ?? 'none',
      power = move?.power ?? 1;
    if (!power) return 0;
    const group = t ? t.heroes.map((id) => this.state.combatants.find((h) => h.heroId === id) ?? c) : [c];
    const stat = group.reduce((sum, h) => sum + h.stats[key] * (1 + status(h, 'atkUp')), 0) / group.length;
    const value = stat * (key === 'mag' && c.heroId && this.state.fieldEra === 'e2300' ? 1.15 : 1);
    if (t?.heal) return Math.round(value * power);
    const defense = key === 'atk' ? target.stats.def : target.stats.res;
    const raw = Math.max(1, value * power - defense * 0.47);
    const affinity =
      (target.weak.includes(element) ? 1.35 : target.resist.includes(element) ? 0.7 : 1) *
      (element === this.content.eras[this.state.fieldEra].element ? 1.3 : 1);
    const factor =
      (1 + perk(c, 'elementBoost', element)) *
      (1 - perk(target, 'elementResist', element)) *
      (1 - status(target, 'guardUp')) *
      (1 + status(target, 'guardDown')) *
      (1 - target.shield);
    return factor <= 0 ? 0 : Math.max(1, Math.round(raw * affinity * factor));
  }
  private resolve(a: ActiveAction, grade: Grade, index: number) {
    const c = this.unit(a.actorUids[0]!),
      cmd = this.actionCommand;
    if (cmd?.type === 'defend') {
      this.inflict(c, [{ id: 'guardUp', chance: 1, power: 0.6, turns: 1 }]);
      return;
    }
    if (cmd?.type === 'eraShift') {
      this.roundProgress = 0;
      this.changeEra(cmd.era, BATTLE_ERA_ROUNDS);
      return;
    }
    if (cmd?.type === 'flee') {
      if (this.setup.training || this.random() < 0.58 + 0.21 * this.attempts++) this.finish('fled');
      return;
    }
    const skill = this.skill,
      g = cmd ? this.geometry(c, cmd) : null;
    const tech = g?.tech,
      use = g?.use;
    if (g) {
      a.targetUids = g.preview.hitUids;
      if (g.moves.size) {
        for (const [unit, p] of g.moves) {
          unit.home = { ...p };
          unit.pos = { ...p };
        }
        this.events.push({ type: 'pull', uids: [...g.moves.keys()].map((u) => u.uid), to: { ...g.target.home } });
      }
    } else if (skill && skill.target !== 'self') {
      const heroes = this.live('hero'),
        target = this.unit(a.beats[index]!.targetUid);
      a.targetUids = areaHits(
        skill.area,
        c,
        target,
        heroes,
        heroes,
        false,
        undefined,
        (_, p) => p,
      ).preview.hitUids;
    }
    this.events.push({
      type: 'vfx',
      techId: a.techId,
      skillId: a.skillId,
      element: a.element,
      from: { ...c.pos },
      to: { ...a.focus },
      area: a.area,
    });
    if (use?.echo) this.echo(use.echo);
    const perfect = grade === 'perfect',
      good = grade === 'good';
    const timing = perfect ? PERFECT_MULT + perk(c, 'perfectBonus') : good ? GOOD_MULT : 1;
    const ratio = this.beatPower(tech, index);
    let counter = 0;
    for (const uid of a.targetUids) {
      const u = this.unit(uid);
      if (u.ko && !use?.revive) continue;
      if (skill?.target === 'self') {
        this.heal(u, 'hp', Math.round(u.stats.maxHp * (skill.healPct ?? 0)));
      } else if (use && !use.damage) {
        if (use.revive && u.ko) {
          u.ko = false;
          u.anim = 'idle';
          this.events.push({ type: 'revive', uid });
        }
        this.heal(u, 'hp', (use.healHp ?? 0) + Math.round((use.revive ?? 0) * u.stats.maxHp));
        this.heal(u, 'mp', use.healMp ?? 0);
        if (use.cure) u.statuses = u.statuses.filter((s) => !['burn', 'slow', 'guardDown', 'stun'].includes(s.id));
      } else if (skill && perfect) {
        u.atb = Math.min(ATB_MAX, u.atb + PARRY_ATB_BONUS);
        u.anim = 'parry';
        u.animMs = 0;
        this.heal(u, 'hp', perk(u, 'parryHeal'));
        counter = Math.max(counter, Math.ceil(u.stats.atk * 0.25 * (perk(u, 'counterBoost') || 1)));
        continue;
      } else {
        const mult = skill ? (good ? GUARD_MULT : 1) : timing * ratio;
        const amount = Math.round(this.amount(c, u, tech, use, skill) * mult);
        if (tech?.heal) this.heal(u, 'hp', amount);
        else if (amount > 0) {
          this.damage(u, amount, a.element, perfect);
          if (skill && good && !u.ko) u.anim = 'guard';
          if (tech?.knockback && !u.ko && index === a.beats.length - 1) {
            const q = this.constrain(u, offset(u.home, toward(c.home, u.home), tech.knockback));
            u.home = { ...q };
            u.pos = { ...q };
            this.events.push({ type: 'knockback', uid, to: q });
          }
        }
      }
      if (!u.ko) this.inflict(u, tech?.status ?? skill?.status ?? []);
    }
    if (counter) this.damage(c, counter, 'none', false);
    this.checkEnd();
  }
  private inflict(u: Combatant, specs: StatusSpec[]) {
    for (const s of specs) {
      if (this.random() >= s.chance) continue;
      const power = s.power ?? (s.id === 'burn' || s.id === 'regen' ? 0.06 : 0.3);
      u.statuses = u.statuses.filter((t) => t.id !== s.id);
      u.statuses.push({ id: s.id, turns: s.turns, power });
      this.events.push({ type: 'status', uid: u.uid, status: s.id, pos: { ...u.pos } });
    }
  }
  private heal(c: Combatant, stat: 'hp' | 'mp', n: number) {
    const amount = Math.min(n, c.stats[stat === 'hp' ? 'maxHp' : 'maxMp'] - c[stat]);
    if (amount <= 0 || c.ko) return;
    c[stat] += amount;
    this.events.push({ type: 'heal', uid: c.uid, amount, stat, pos: { ...c.pos } });
  }
  private damage(c: Combatant, n: number, element: Element, crit: boolean) {
    const s = this.state;
    let min = this.setup.training ? 1 : 0;
    if (!min && n >= c.hp && !c.usedLastStand && perk(c, 'lastStand')) {
      min = 1;
      c.usedLastStand = true;
    }
    const amount = Math.min(c.hp - min, n);
    c.hp -= amount;
    if (this.setup.training && c.foeId && c.hp === 1) c.hp = c.stats.maxHp;
    if (c.heroId) s.stats.damageTaken += amount;
    else s.stats.damageDealt += amount;
    this.events.push({
      type: 'damage',
      uid: c.uid,
      amount,
      pos: { ...c.pos },
      element,
      crit,
      weak: c.weak.includes(element),
      resisted: c.resist.includes(element),
      shielded: c.shield > 0,
    });
    c.animMs = 0;
    c.anim = 'hurt';
    if (!c.hp) {
      c.ko = true;
      c.anim = 'ko';
      c.atb = 0;
      c.statuses = [];
      s.ready = s.ready.filter((uid) => uid !== c.uid);
      this.events.push({ type: 'ko', uid: c.uid, pos: { ...c.pos } });
    }
  }
}
