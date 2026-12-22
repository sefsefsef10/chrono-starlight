import type {
  AreaDef, Element, EraId, Facing, FoeId, HeroId, Perk, Stats, StatusId, TechId, Vec2, Vec3, ZoneId,
} from './content';

export interface BattleOptions { atbMode: 'wait' | 'active'; relaxedTiming: boolean }

export interface BattleSetup {
  encounterId: string;
  /** World FoeEntity that triggered it, removed from the map on victory. */
  foeEntityId?: string;
  seed: number;
  zone: ZoneId; era: EraId;
  boss: boolean; canFlee: boolean;
  /** jump = heroes landed on the foe: heroes start with full ATB and foes take opening damage. */
  firstStrike: 'jump' | 'none' | 'ambushed';
  /** Arena centre on the live map. `ground` samples let the pure sim keep feet on uneven floors. */
  center: Vec3; radius: number;
  heroes: { heroId: HeroId; level: number; hp: number; mp: number; stats: Stats; perks: Perk[]; techs: TechId[]; pos: Vec3 }[];
  foes: { foeId: FoeId; pos: Vec3 }[];
  items: Record<string, number>;
  /** World flags that matter (e.g. a boss `weakenFlag`). */
  flags: Record<string, boolean>;
  options: BattleOptions;
  /** Dojo mode: the foe never dies and never attacks lethally; ends on flee. */
  training?: boolean;
}

export type AnimName =
  | 'idle' | 'walk' | 'jump' | 'windup' | 'strike' | 'cast' | 'parry' | 'guard' | 'hurt' | 'ko' | 'victory' | 'charge';

export interface StatusState { id: StatusId; turns: number; power: number }

export interface Combatant {
  uid: string; side: 'hero' | 'foe';
  heroId?: HeroId; foeId?: FoeId;
  name: string; level: number;
  /** Current (animated) and resting positions. Ground height is home.z; pos.z above it means airborne. */
  pos: Vec3; home: Vec3; facing: Facing;
  stats: Stats; hp: number; mp: number;
  /** 0..100. */
  atb: number;
  statuses: StatusState[];
  perks: Perk[];
  weak: Element[]; resist: Element[];
  /** Fraction absorbed by a Chrono Shield, 0..1. */
  shield: number;
  phase: number;
  ko: boolean;
  anim: AnimName; animMs: number;
  usedLastStand: boolean;
  turnsTaken: number;
}

export type Grade = 'perfect' | 'good' | 'ok' | 'miss';
export interface Beat {
  id: number;
  /** ms from action start. */
  atMs: number;
  kind: 'hit' | 'bounce' | 'triple' | 'parry';
  targetUid: string;
  grade: Grade | null;
  /** True once damage for this beat landed. */
  landed: boolean;
}

export interface ActiveAction {
  kind: 'attack' | 'tech' | 'item' | 'foeSkill' | 'eraShift' | 'defend' | 'flee';
  name: string;
  /** Participants; [0] is the lead. */
  actorUids: string[];
  targetUids: string[];
  techId?: TechId; itemId?: string; skillId?: string;
  element: Element;
  area: AreaDef;
  /** Focus of the area in world coords. */
  focus: Vec3;
  elapsedMs: number; durationMs: number;
  beats: Beat[];
  /** Rapid-charge techs: presses count while elapsed is within [fromMs,toMs]. */
  charge?: { fromMs: number; toMs: number; presses: number; max: number };
  bounces: number;
}

export type BattlePhase =
  | 'intro' | 'ticking' | 'command' | 'action' | 'phaseShift' | 'victory' | 'defeat' | 'fled';

/** Plain JSON so Chrono Rewind can deep-clone it. */
export interface BattleState {
  phase: BattlePhase;
  timeMs: number;
  rng: number;
  round: number;
  combatants: Combatant[];
  /** Hero uid whose command wheel is open (its ATB is full). */
  activeUid: string | null;
  /** Heroes with full ATB, in order; the first is active. */
  ready: string[];
  /** True while the ready heroes hold back (`wait`). */
  holding: boolean;
  action: ActiveAction | null;
  starEcho: number;
  rewindCharges: number;
  canRewind: boolean;
  /** Battlefield era aura; `roundsLeft` 0 = native era. */
  fieldEra: EraId; nativeEra: EraId; fieldRounds: number;
  /** While > 0 the sim is frozen for hitstop; update() burns it first. */
  hitstopMs: number;
  items: Record<string, number>;
  comboCount: number;
  stats: { perfects: number; goods: number; parries: number; damageDealt: number; damageTaken: number; turns: number; maxBounce: number };
  options: BattleOptions;
}

export type BattleCommand =
  | { type: 'attack'; targetUid: string }
  | { type: 'tech'; techId: TechId; targetUid?: string }
  | { type: 'item'; itemId: string; targetUid: string }
  | { type: 'eraShift'; era: EraId }
  | { type: 'rewind' }
  | { type: 'defend' }
  /** Keep this hero's turn and let time run until a partner is ready or a foe has acted. */
  | { type: 'wait' }
  | { type: 'flee' };

export interface AreaPreview {
  area: AreaDef;
  /** Polygon (line/triangle) or centre+radius (circle/single) in world coords, foes' pull ring included. */
  polygon?: Vec2[]; center: Vec3; radius?: number; pullRadius?: number;
  hitUids: string[];
  estimate: { uid: string; amount: number }[];
  friendly: boolean;
}

/** Everything the UI banner and the renderer's shrinking ring need. */
export interface TimingPrompt {
  kind: 'hit' | 'bounce' | 'triple' | 'charge' | 'parry';
  label: string;
  /** ms until the beat; negative just after. Unused for charge. */
  msToBeat: number;
  perfectMs: number; goodMs: number;
  targetUid: string; pos: Vec3;
  /** charge: presses/max. bounce: chain so far. triple: beat index of 3. */
  count: number; max: number;
  /** Charge only: ms left in the mash window. */
  msLeft?: number;
}

export type CombatEvent =
  | { type: 'actionStart'; name: string; uid: string; kind: ActiveAction['kind']; techId?: TechId; skillId?: string; telegraph?: string }
  | { type: 'grade'; grade: Grade | 'parry' | 'guard'; uid: string; pos: Vec3; bounce?: number }
  | { type: 'damage'; uid: string; amount: number; pos: Vec3; element: Element; crit: boolean; weak: boolean; resisted: boolean; shielded: boolean }
  | { type: 'heal'; uid: string; amount: number; stat: 'hp' | 'mp'; pos: Vec3 }
  | { type: 'status'; uid: string; status: StatusId; pos: Vec3 }
  | { type: 'vfx'; techId?: TechId; skillId?: string; element: Element; from: Vec3; to: Vec3; area: AreaDef }
  | { type: 'pull'; uids: string[]; to: Vec3 } | { type: 'knockback'; uid: string; to: Vec3 }
  | { type: 'hitstop'; ms: number } | { type: 'shake'; power: number }
  | { type: 'echo'; total: number; gained: number }
  | { type: 'ready'; uid: string }
  | { type: 'ko'; uid: string; pos: Vec3 } | { type: 'revive'; uid: string }
  | { type: 'eraShift'; from: EraId; to: EraId; pos: Vec3 }
  | { type: 'rewind' }
  | { type: 'bossPhase'; uid: string; phase: number; name: string; line: string }
  | { type: 'charge'; count: number; max: number }
  | { type: 'victory' } | { type: 'defeat' } | { type: 'fled' };

export interface BattleResult {
  outcome: 'victory' | 'defeat' | 'fled';
  heroes: { heroId: HeroId; hp: number; mp: number }[];
  items: Record<string, number>;
  xp: number; gold: number; drops: string[];
  foesBeaten: FoeId[];
  stats: BattleState['stats'];
}

/** Implemented by `CombatSim` in src/engine/combatSim.ts: `new CombatSim(content, setup)`. */
export interface ICombatSim {
  readonly setup: BattleSetup;
  readonly state: BattleState;
  /** Fixed-step internally; any dt is safe. */
  update(dtMs: number): void;
  drainEvents(): CombatEvent[];
  /** Issue a command for the active hero. Returns false (and changes nothing) when it is illegal. */
  command(cmd: BattleCommand): boolean;
  /** Why a command is unavailable, or null when it is legal. */
  whyNot(cmd: BattleCommand): string | null;
  /** Rotate to the next ready hero. */
  cycleActive(): void;
  /** Timing press (hit, bounce, charge mash, parry). Returns the grade it scored, if any. */
  press(): Grade | null;
  prompt(): TimingPrompt | null;
  preview(cmd: BattleCommand): AreaPreview | null;
  /** Techs the active hero can see: own techs plus learned duals/triples that include them. */
  availableTechs(uid?: string): { techId: TechId; usable: boolean; reason: string | null }[];
  /** Non-null once phase is victory/defeat/fled. */
  result(): BattleResult | null;
}
