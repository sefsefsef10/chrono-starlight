import type { EraId, HeroId, IconId, Mood, PortraitId, Vec2, Vec3 } from './content';
import type { AreaPreview, CombatEvent, ICombatSim } from './combat';
import type { IWorldSim, WorldEvent } from './world';

export interface RenderFrame {
  /** Monotonic ms. */
  now: number; dtMs: number;
  world: IWorldSim;
  /** When set, the battle is drawn in place on the live map. */
  combat: ICombatSim | null;
  preview: AreaPreview | null;
  /** Foe/ally uid under the target cursor. */
  targetUid: string | null;
  /** Extra screen px at the bottom covered by HUD, so the camera can recentre above it. */
  bottomInset: number; topInset: number;
  reducedMotion: boolean;
}

/** Implemented by `GameRenderer` in src/render/renderer.ts: `new GameRenderer(canvas)`. */
export interface IRenderer {
  resize(cssWidth: number, cssHeight: number, dpr: number): void;
  render(frame: RenderFrame): void;
  /** Feed every drained sim event once: spawns particles, numbers, shake, ripple, vfx. */
  handleWorldEvents(events: readonly WorldEvent[]): void;
  handleCombatEvents(events: readonly CombatEvent[], combat: ICombatSim): void;
  /** CSS px on the canvas for a world point, using the last rendered camera. */
  project(p: Vec3): Vec2;
  /** World floor point under a CSS px (at ground level). */
  unproject(cssX: number, cssY: number): Vec2;
  /** Drop transient effects (on load, new game, battle retry). */
  reset(): void;
}

/** src/render/portraits.ts */
export type DrawPortrait = (
  ctx: CanvasRenderingContext2D, id: PortraitId, mood: Mood, size: number, timeMs: number, talking: boolean,
) => void;
/** src/render/icons.ts */
export type DrawIcon = (ctx: CanvasRenderingContext2D, id: IconId, size: number) => void;
/** src/render/sprites.ts: for menus, the title screen and the victory panel. */
export type DrawHeroSprite = (
  ctx: CanvasRenderingContext2D, id: HeroId, anim: 'idle' | 'walk' | 'victory', x: number, y: number, scale: number, timeMs: number,
) => void;
export type { EraId };
