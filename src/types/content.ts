/** Static content contract. `src/data` produces it, everything else only reads it. */

export interface Vec2 { x: number; y: number }
export interface Vec3 { x: number; y: number; z: number }

export type EraId = 'e600' | 'e1000' | 'e2300';
export type ZoneId = 'sunhearth' | 'terrace' | 'spire';
export type HeroId = 'vesper' | 'pip' | 'lyra';
/** Screen-space facing. */
export type Facing = 's' | 'sw' | 'w' | 'nw' | 'n' | 'ne' | 'e' | 'se';

export type Element = 'none' | 'solar' | 'verdant' | 'astral' | 'gear';

export type EnemyId =
  | 'cogling' | 'puffcap' | 'thornwisp' | 'mossback' | 'lampmoth'
  | 'brasshound' | 'tickingKnight' | 'shardling' | 'starEel' | 'hourWraith';
export type BossId = 'cinderhorn' | 'aethelgard' | 'kronovore';
export type FoeId = EnemyId | BossId;

export type NpcSpriteId =
  | 'mayorOdile' | 'tinkerBram' | 'bakerNoll' | 'childWren' | 'keeperSol' | 'farmerHesk'
  | 'druidMoss' | 'smithEda' | 'scribeIlo' | 'hologramAda' | 'droneQ' | 'pilgrimVey' | 'cat';

export type PropId =
  // village
  | 'windmill' | 'clocktower' | 'scarecrow' | 'saveBench' | 'lampPost' | 'well' | 'stall' | 'barrel' | 'crate'
  | 'fence' | 'signpost' | 'flowerBed' | 'haystack' | 'banner' | 'campfire' | 'totem' | 'hut'
  // nature
  | 'treeOak' | 'treePine' | 'treeGlow' | 'bush' | 'rock' | 'reeds' | 'mushroomSpring' | 'giantMushroom'
  | 'seedPlot' | 'seedSprout' | 'canopyTrunk' | 'starbarkTrunk' | 'log'
  // ruins / spire / future
  | 'timeWell' | 'relicShrine' | 'runeStone' | 'runeWaterfall' | 'pillar' | 'brokenPillar' | 'statue'
  | 'crystal' | 'crystalConduit' | 'conduitRelay' | 'holoSign' | 'deadTree' | 'wreckedWindmill' | 'antenna'
  | 'astralGate' | 'chronoBarrier' | 'giantPendulum' | 'orrery';

export type TileKind =
  | 'grass' | 'tallgrass' | 'flowers' | 'path' | 'cobble' | 'plank' | 'roofRed' | 'roofBlue' | 'thatch'
  | 'stone' | 'moss' | 'rune' | 'sand' | 'water' | 'void' | 'metal' | 'glass' | 'crystal' | 'ash'
  | 'canopy' | 'starbark' | 'marble' | 'gold';
/** Texture of the exposed vertical faces under a tile. 'timber' and 'brick' are house walls (windows/doors). */
export type SideKind = 'earth' | 'cliff' | 'stone' | 'brick' | 'timber' | 'metal' | 'crystal' | 'bark' | 'marble';

export interface TileDef {
  /** Ground height in levels; multiples of 0.5. */
  z: number;
  kind: TileKind;
  side?: SideKind;
  /** Impassable at any height (e.g. map rim). `water` and `void` can be jumped over but not stood on. */
  solid?: boolean;
}

/** True when every flag in `all` is set and none in `none` is. Empty condition is always true. */
export interface Condition { all?: string[]; none?: string[]; minLevel?: number; hasItem?: string }

export type Effect =
  | { type: 'setFlag'; flag: string; value?: boolean }
  | { type: 'giveItem'; itemId: string; qty?: number }
  | { type: 'takeItem'; itemId: string; qty?: number }
  | { type: 'gold'; amount: number }
  | { type: 'healParty' }
  | { type: 'battle'; encounterId: string }
  | { type: 'openShop'; shopId: string }
  | { type: 'openSave' }
  | { type: 'dojo' }
  | { type: 'warp'; zone: ZoneId; era?: EraId; x: number; y: number }
  | { type: 'shiftEra'; era: EraId }
  | { type: 'ending' }
  | { type: 'toast'; text: string };

export type Mood = 'neutral' | 'happy' | 'angry' | 'sad' | 'surprised' | 'determined';
export type PortraitId = HeroId | NpcSpriteId | BossId | 'narrator';

export interface DialogueChoice { text: string; next?: string; when?: Condition; effects?: Effect[] }
export interface DialogueNode {
  speaker: string;
  portrait: PortraitId;
  mood?: Mood;
  text: string;
  /** Next node id; omitted = end of dialogue (after choices, if any). */
  next?: string;
  choices?: DialogueChoice[];
  /** Applied when the node is left (advanced or chosen). */
  effects?: Effect[];
}
export interface DialogueDef { id: string; start: string; nodes: Record<string, DialogueNode> }

/** First variant whose condition holds is used; order most-specific first. */
export interface DialogueRef { when?: Condition; dialogueId: string }

interface EntityBase {
  id: string;
  x: number; y: number;
  /** Defaults to the ground height at x,y. */
  z?: number;
  when?: Condition;
}
export interface NpcEntity extends EntityBase {
  type: 'npc'; sprite: NpcSpriteId; name: string; facing?: Facing; dialogue: DialogueRef[]; wander?: number;
}
export interface PropEntity extends EntityBase {
  type: 'prop'; prop: PropId;
  /** Collision radius in tiles; 0/omitted = walk-through decoration. */
  radius?: number;
  /** Present = the prop can be examined. */
  dialogue?: DialogueRef[];
  /** Short verb for the interaction hint, e.g. "Plant", "Examine", "Rest". */
  verb?: string;
  /** Visual state hints for the renderer. */
  active?: Condition;
}
export interface ChestEntity extends EntityBase {
  type: 'chest'; itemId?: string; qty?: number; gold?: number; hidden?: boolean;
}
export interface SpringEntity extends EntityBase { type: 'spring'; power?: number }
export interface ExitEntity extends EntityBase {
  type: 'exit'; radius: number; label: string; to: { zone: ZoneId; era?: EraId; x: number; y: number };
  /** Shown when `requires` fails. */
  requires?: Condition; blockedDialogue?: string;
}
export interface FoeEntity extends EntityBase {
  type: 'foe'; foe: FoeId; encounterId: string;
  patrol?: Vec2[]; aggroRange?: number; speed?: number;
  /** Bosses stand still and use dialogue before battle. */
  dialogue?: DialogueRef[];
}
/** Fires once when the player steps inside the radius. */
export interface TriggerEntity extends EntityBase {
  type: 'trigger'; radius: number; dialogueId?: string; effects?: Effect[]; once: boolean;
}
export type EntityDef =
  | NpcEntity | PropEntity | ChestEntity | SpringEntity | ExitEntity | FoeEntity | TriggerEntity;

export interface MapDef {
  zone: ZoneId; era: EraId; name: string;
  /** All three eras of one zone share identical width/height so an era shift keeps x,y. */
  width: number; height: number;
  /** Row-major: tiles[y * width + x]. */
  tiles: TileDef[];
  /** Applied in order on top of `tiles` while their condition holds (bridges, lowered barriers...). */
  overrides: { when: Condition; tiles: { x: number; y: number; tile: TileDef }[] }[];
  entities: EntityDef[];
  spawn: Vec2;
}

export type EquipSlot = 'weapon' | 'armor' | 'relic';
export interface Stats { maxHp: number; maxMp: number; atk: number; def: number; mag: number; res: number; spd: number }
export type StatKey = keyof Stats;

/** Passive perks. The combat sim implements every one of these. */
export type Perk =
  | { type: 'perfectBonus'; value: number }      // added to the PERFECT multiplier
  | { type: 'widerTiming'; ms: number }          // added to both half-windows
  | { type: 'parryHeal'; value: number }         // HP healed on a perfect parry
  | { type: 'startEcho'; value: number }         // Star Echoes at battle start
  | { type: 'startAtb'; value: number }          // ATB at battle start
  | { type: 'elementBoost'; element: Element; value: number }   // +fraction
  | { type: 'elementResist'; element: Element; value: number }  // -fraction
  | { type: 'mpRegen'; value: number }           // MP per own turn
  | { type: 'hpRegen'; value: number }           // HP per own turn
  | { type: 'extraBounce'; value: number }       // raises the Sky Bounce cap
  | { type: 'echoOnGood' }                       // GOOD hits grant an echo too
  | { type: 'lastStand' }                        // once per battle survive a lethal hit at 1 HP
  | { type: 'goldBoost'; value: number }
  | { type: 'counterBoost'; value: number };     // multiplies parry counter-chip

export type IconId =
  | 'sword' | 'wrench' | 'harp' | 'coat' | 'plate' | 'robe' | 'relic' | 'charm' | 'potion' | 'ether'
  | 'tonic' | 'revive' | 'bomb' | 'seed' | 'gear' | 'spring' | 'rune' | 'key' | 'star' | 'coin';

export interface ItemDef {
  id: string; name: string; desc: string; icon: IconId; price: number;
  kind: 'consumable' | 'equipment' | 'key';
  use?: {
    target: 'ally' | 'allAllies' | 'enemy';
    healHp?: number; healMp?: number; revive?: number; cure?: boolean;
    damage?: number; element?: Element; echo?: number;
  };
  equip?: { slot: EquipSlot; heroes: HeroId[]; stats: Partial<Stats>; perks: Perk[]; perkText: string };
}

export type StatusId = 'slow' | 'haste' | 'burn' | 'stun' | 'guardUp' | 'guardDown' | 'atkUp' | 'regen';
export interface StatusSpec { id: StatusId; turns: number; chance: number; power?: number }

/** Spatial area on the battle floor, in tiles. */
export type AreaDef =
  | { shape: 'single' }
  | { shape: 'circle'; radius: number }                  // centred on the target
  | { shape: 'line'; length: number; width: number }     // from the caster through the target
  | { shape: 'triangle' }                                // the three heroes form it, or caster + 2 far points
  | { shape: 'all' };

export type TimingKind = 'single' | 'double' | 'bounce' | 'charge' | 'triple' | 'none';

export type TechId =
  | 'crescentCut' | 'skyBounce' | 'dawnWard' | 'novaEdge'
  | 'gravityClank' | 'overclockBeam' | 'patchUp' | 'cogStorm'
  | 'prismRay' | 'starmend' | 'cometChime' | 'slowWaltz'
  | 'xNovaVault' | 'prismTempest' | 'solarPendulum' | 'chronoStarfall';

export interface TechDef {
  id: TechId; name: string; desc: string;
  /** One hero = solo, two = Dual, three = Triple. All must be alive with a full ATB (duals/triples). */
  heroes: HeroId[];
  /** Paid by each participating hero. */
  mpCost: number;
  unlockLevel: number;
  element: Element;
  /** Multiplier on atk or mag. For heals, multiplier on mag. */
  power: number; stat: 'atk' | 'mag';
  target: 'enemy' | 'ally' | 'allAllies' | 'allEnemies';
  heal?: boolean;
  area: AreaDef;
  timing: TimingKind;
  status?: StatusSpec[];
  knockback?: number;
  /** Radius within which enemies are dragged to the target before damage lands. */
  pull?: number;
}

export interface HeroDef {
  id: HeroId; name: string; title: string; bio: string;
  base: Stats; growth: Stats;
  startEquip: Record<EquipSlot, string | null>;
  techs: TechId[];
}

export interface EnemySkill {
  id: string; name: string;
  power: number; stat: 'atk' | 'mag'; element: Element;
  area: AreaDef;
  target: 'hero' | 'allHeroes' | 'self';
  /** Parry beats in ms from the start of the action. Length > 1 = multi-hit. Must be empty for self buffs. */
  beats: number[];
  /** Telegraph name shown in the banner. */
  telegraph: string;
  status?: StatusSpec[];
  healPct?: number;
  weight: number;
}
export interface BossPhase {
  /** Entered when hp fraction drops to or below this. The first phase is 1. */
  atHpPct: number;
  name: string;
  line: string;
  skills: string[];
  era?: EraId;
  statMult?: Partial<Record<StatKey, number>>;
  /** Fraction of damage absorbed by the Chrono Shield in this phase (0..1). */
  shield?: number;
  /** Used instead of `shield` when `weakenFlag` is set in the world. */
  weakenedShield?: number;
}
export interface FoeDef {
  id: FoeId; name: string; bio: string; level: number; boss: boolean;
  stats: Stats; xp: number; gold: number;
  drops: { itemId: string; chance: number }[];
  weak: Element[]; resist: Element[];
  skills: EnemySkill[];
  phases?: BossPhase[];
  weakenFlag?: string;
  /** Visual scale relative to a hero (1). */
  scale: number;
}

export interface EncounterDef {
  id: string;
  /** `dx,dy` are offsets from the arena centre in tiles. */
  foes: { foe: FoeId; dx: number; dy: number }[];
  boss: boolean;
  canFlee: boolean;
  onWin: Effect[];
  /** Played (as a world dialogue) after victory. */
  winDialogue?: string;
}

export interface ShopDef { id: string; name: string; greeting: string; stock: { itemId: string; when?: Condition }[] }

export interface QuestDef {
  id: string; name: string; summary: string; main: boolean;
  startWhen: Condition;
  steps: { text: string; doneWhen: Condition; eraHint?: EraId }[];
}

export interface EndingDef { id: string; name: string; when: Condition; pages: { title: string; text: string; era: EraId }[] }

export interface EraDef { id: EraId; year: string; name: string; element: Element; blurb: string }

export interface GameContent {
  eras: Record<EraId, EraDef>;
  heroes: Record<HeroId, HeroDef>;
  techs: Record<TechId, TechDef>;
  items: Record<string, ItemDef>;
  foes: Record<FoeId, FoeDef>;
  encounters: Record<string, EncounterDef>;
  maps: Record<ZoneId, Record<EraId, MapDef>>;
  dialogues: Record<string, DialogueDef>;
  shops: Record<string, ShopDef>;
  quests: QuestDef[];
  /** First match wins; the last has an empty condition. */
  endings: EndingDef[];
  bossRush: { encounterIds: string[]; level: number; items: Record<string, number>; equip: Record<HeroId, Record<EquipSlot, string | null>> };
  start: { zone: ZoneId; era: EraId; x: number; y: number; gold: number; items: Record<string, number>; flags: string[]; introDialogue: string };
}

/** Story flags the engine, UI and renderer may rely on. Data may add more. */
export const FLAGS = {
  sunSeedPlanted: 'sunSeedPlanted',
  windmillFixed: 'windmillFixed',
  springReturned: 'springReturned',
  villageRestored: 'villageRestored',
  cinderhornDefeated: 'cinderhornDefeated',
  aethelgardDefeated: 'aethelgardDefeated',
  kronovoreDefeated: 'kronovoreDefeated',
} as const;

export const ERA_ORDER: readonly EraId[] = ['e600', 'e1000', 'e2300'];
export const HERO_IDS: readonly HeroId[] = ['vesper', 'pip', 'lyra'];
