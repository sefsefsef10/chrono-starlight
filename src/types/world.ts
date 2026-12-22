import type {
  Condition, DialogueNode, Effect, EntityDef, EquipSlot, EraId, Facing, FoeId, HeroId, MapDef, Stats, TileDef, Vec2, Vec3, ZoneId,
} from './content';
import type { BattleResult, BattleSetup } from './combat';

export interface HeroProgress {
  id: HeroId; level: number; xp: number; hp: number; mp: number;
  equip: Record<EquipSlot, string | null>;
}

export interface Settings {
  atbMode: 'wait' | 'active';
  relaxedTiming: boolean;
  musicVolume: number; sfxVolume: number; muted: boolean;
  touchPad: 'auto' | 'on' | 'off';
}

/** Everything persisted. Plain JSON only. */
export interface GameState {
  version: number;
  zone: ZoneId; era: EraId;
  /** Feet position. */
  pos: Vec3;
  facing: Facing;
  heroes: Record<HeroId, HeroProgress>;
  gold: number;
  items: Record<string, number>;
  flags: Record<string, boolean>;
  /** `${zone}/${era}/${entityId}` for opened chests, fired triggers. */
  opened: Record<string, boolean>;
  /** Defeated roaming foes; cleared on rest or zone change. Bosses use flags instead. */
  defeated: Record<string, boolean>;
  bestiary: Partial<Record<FoeId, { seen: number; beaten: number }>>;
  bench: { zone: ZoneId; era: EraId; x: number; y: number };
  playMs: number; steps: number;
  rngSeed: number;
}

/** Runtime actor for a FoeEntity / NPC currently on the map. */
export interface WorldActor {
  id: string; entity: EntityDef; pos: Vec3; facing: Facing; moving: boolean;
  mode: 'idle' | 'patrol' | 'chase' | 'return';
}

export interface PlayerBody {
  pos: Vec3; vel: Vec3;
  /** Height of the ground directly under the feet: draw the shadow at (pos.x, pos.y, groundZ). */
  groundZ: number;
  grounded: boolean; facing: Facing; moving: boolean;
  /** ms since the last landing, for squash. */
  landedMs: number;
}
/** Followers trail the leader; index 0 = second party member. */
export interface Follower { heroId: HeroId; pos: Vec3; groundZ: number; facing: Facing; moving: boolean }

export interface InputState {
  /** Screen-relative direction, each -1..1 (dx right, dy down). The sim rotates it into the iso axes. */
  dx: number; dy: number;
  jumpPressed: boolean; interactPressed: boolean;
}

export interface DialogueView {
  dialogueId: string; nodeId: string; node: DialogueNode;
  /** Only the choices whose condition currently holds; pass this index to `choose`. */
  choices: { index: number; text: string }[];
}

export interface InteractHint { entityId: string; verb: string; name: string; pos: Vec3 }

export type WorldEvent =
  | { type: 'jump' } | { type: 'land'; hard: boolean } | { type: 'spring'; pos: Vec3 } | { type: 'step' }
  | { type: 'splash'; pos: Vec3 }
  | { type: 'eraShift'; from: EraId; to: EraId; pos: Vec3 }
  | { type: 'zoneChange'; zone: ZoneId; era: EraId }
  | { type: 'chest'; pos: Vec3; itemId?: string; qty?: number; gold?: number }
  | { type: 'dialogueStart' } | { type: 'dialogueEnd' }
  | { type: 'battle'; setup: BattleSetup }
  | { type: 'shop'; shopId: string } | { type: 'save' } | { type: 'dojo' }
  | { type: 'ending'; endingId: string }
  | { type: 'questUpdate'; questId: string }
  | { type: 'flag'; flag: string }
  | { type: 'toast'; text: string }
  | { type: 'healed' };

export interface LevelUp { heroId: HeroId; from: number; to: number; gains: Partial<Stats>; newTechs: string[] }

export interface QuestView { id: string; name: string; summary: string; main: boolean; done: boolean; stepIndex: number; steps: { text: string; done: boolean; eraHint?: EraId }[] }

/** Implemented by `WorldSim` in src/engine/worldSim.ts: `new WorldSim(content, state?, settings?)`. */
export interface IWorldSim {
  readonly state: GameState;
  readonly body: PlayerBody;
  readonly followers: readonly Follower[];
  readonly actors: readonly WorldActor[];
  /** The live map with flag overrides already applied. New object identity whenever geometry changes. */
  readonly map: MapDef;
  readonly dialogue: DialogueView | null;
  /** Entities of the current map whose `when` holds (opened chests stay listed). */
  visibleEntities(): readonly EntityDef[];
  hint(): InteractHint | null;
  /** Advance exploration by dt ms. A no-op while a dialogue is open. */
  tick(dtMs: number, input: InputState): void;
  drainEvents(): WorldEvent[];

  advanceDialogue(): void;
  choose(index: number): void;
  startDialogue(id: string): void;

  /** False when shifting is impossible right now (dialogue open). Always lands on safe reachable ground. */
  shiftEra(to: EraId): boolean;
  tileAt(x: number, y: number): TileDef | null;
  groundZ(x: number, y: number): number;
  test(cond: Condition | undefined): boolean;
  apply(effects: readonly Effect[]): void;

  /** Total stats including equipment. */
  heroStats(id: HeroId): Stats;
  equipPreview(id: HeroId, slot: EquipSlot, itemId: string | null): Stats;
  equip(id: HeroId, slot: EquipSlot, itemId: string | null): boolean;
  learnedTechs(id?: HeroId): string[];
  xpToNext(id: HeroId): { have: number; need: number };
  buy(itemId: string): boolean;
  sell(itemId: string): boolean;
  useItem(itemId: string, target: HeroId): boolean;
  /** Heal fully, respawn roaming foes, set the bench as respawn point. */
  rest(): void;
  quests(): QuestView[];

  encounterSetup(encounterId: string, opts?: { center?: Vec2; firstStrike?: BattleSetup['firstStrike']; foeEntityId?: string }): BattleSetup;
  applyBattleResult(setup: BattleSetup, result: BattleResult): LevelUp[];
  /** After a defeat: revive everyone at the last bench. Nothing else is lost. */
  recoverAtBench(): void;
}

/** src/engine/save.ts: `StorageLike` is injected so tests need no DOM. */
export interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
export type { Vec2, Vec3 };
