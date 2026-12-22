import type { PortraitId } from './content';
import type { CombatEvent } from './combat';
import type { WorldEvent } from './world';

export type TrackId = 'title' | 'e600' | 'e1000' | 'e2300' | 'battle' | 'boss' | 'victory' | 'ending';
export type SfxId =
  | 'jump' | 'land' | 'spring' | 'step' | 'splash' | 'bounce' | 'hit' | 'good' | 'perfect' | 'miss' | 'parry' | 'guard' | 'hurt' | 'ko'
  | 'eraShift' | 'rewind' | 'chest' | 'coin' | 'heal' | 'levelUp' | 'charge' | 'beam' | 'magic' | 'bossPhase' | 'ready' | 'encounter'
  | 'uiMove' | 'uiSelect' | 'uiBack' | 'uiDeny' | 'save' | 'quest';

/** Implemented by `AudioEngine` in src/audio/synth.ts: `new AudioEngine()`. Every method is safe before unlock and without Web Audio. */
export interface IAudioEngine {
  /** Call from the first user gesture. Idempotent. */
  unlock(): void;
  /** Crossfades. Era tracks share tempo and bar position so an era shift is seamless. Same track = no-op. */
  playTrack(id: TrackId | null, fadeMs?: number): void;
  sfx(id: SfxId, opts?: { step?: number; volume?: number }): void;
  /** One typewriter blip in the speaker's voice. */
  voice(id: PortraitId): void;
  setVolumes(music: number, sfx: number): void;
  setMuted(muted: boolean): void;
  suspend(): void;
  resume(): void;
  /** Convenience mapping of sim events to sfx. */
  handleWorldEvents(events: readonly WorldEvent[]): void;
  handleCombatEvents(events: readonly CombatEvent[]): void;
}
