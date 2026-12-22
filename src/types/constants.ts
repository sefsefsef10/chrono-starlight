/** Shared tuning constants. Every module reads these; nobody re-declares them. */

/** 2:1 dimetric tile size in unscaled world pixels. */
export const TILE_W = 64;
export const TILE_H = 32;
/** Vertical pixels per one level of z. */
export const TILE_Z = 24;

/** Physics, in tiles / levels / seconds. */
export const WALK_SPEED = 4.4;
export const GRAVITY = 22;
/** Apex = v^2 / 2g = 1.45 levels: clears a 1-level ledge, never a 2-level one. */
export const JUMP_VELOCITY = 8;
/** Apex = 3.45 levels: a spring clears a 3-level ledge. */
export const SPRING_VELOCITY = 12.32;
/** Max rise walkable without a jump (stairs and slopes are built from 0.5 steps). */
export const STEP_UP = 0.5;
export const PLAYER_RADIUS = 0.26;
export const COYOTE_MS = 90;
export const JUMP_BUFFER_MS = 110;
export const INTERACT_RANGE = 1.35;

/** Timed hits: half-windows either side of the beat. Relaxed Assist multiplies both by RELAXED_MULT. */
export const PERFECT_MS = 75;
export const GOOD_MS = 155;
export const RELAXED_MULT = 1.6;
/** A press this early (but outside GOOD) burns the beat, so mashing never wins. */
export const EARLY_LOCK_MS = 420;
export const PERFECT_MULT = 1.6;
export const GOOD_MULT = 1.25;
export const GUARD_MULT = 0.5;
export const PARRY_ATB_BONUS = 18;
export const MAX_BOUNCES = 6;

export const ATB_MAX = 100;
export const MAX_STAR_ECHO = 9;
export const ERA_SHIFT_ECHO_COST = 3;
export const BATTLE_ERA_ROUNDS = 2;
export const REWIND_CHARGES = 1;
export const MAX_LEVEL = 20;

export const SAVE_VERSION = 1;
export const SAVE_KEY = 'chrono-starlight/save';
export const SETTINGS_KEY = 'chrono-starlight/settings';
