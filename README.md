# Chrono Starlight: Pendulum of Three Dawnings

An isometric 2.5D time-shifting RPG for the browser. Timed hits and rooftop jumping in the spirit of *Super Mario RPG*, on-map ATB battles with Dual and Triple Techs in the spirit of *Chrono Trigger*, and one village, one terrace and one spire that you can step through in 600, 1000 and 2300 AD at any moment.

All art is pixel-painted in code and all music is synthesised at runtime. There are no asset files and no runtime dependencies.

## Play

```sh
pnpm install
pnpm dev        # or: pnpm build && pnpm preview
```

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Move | `WASD` / arrows | Virtual stick / click the ground |
| Jump | `Z` (`Space` when nothing is in reach) | Jump button |
| Talk, open, use | `F`, `Enter` or `Space` | Talk button |
| Shift era | `E` next, `Shift` previous | Era pills |
| Battle wheel | `1`-`4`, arrows, `Enter`; `Tab` next hero | Tap the wheel, then a foe |
| Timed hit / parry | `Space` or `Z` as the ring closes | Tap anywhere or the big button |
| Menu, help, mute | `Esc` / `X`, `?`, `M` | Top-right buttons |

## Develop

| Command | What it does |
|---|---|
| `pnpm typecheck` | TypeScript, strict |
| `pnpm test` | Vitest: physics, era shifts, combat maths, fuzzed battles, and a bot that walks and fights the whole story to its endings |
| `pnpm build && pnpm verify` | Plays the built game in headless Chromium and writes screenshots to `.verify-artifacts/` |

`pnpm verify` looks for Chromium under `PLAYWRIGHT_BROWSERS_PATH`, or set `CHROMIUM_PATH`.

- `src/types`: the contract between modules
- `src/data`: heroes, techs, foes, maps, dialogue, quests, endings
- `src/engine`: deterministic world and combat simulation, no DOM
- `src/render`, `src/audio`: pixel-art renderer and synthesiser
- `src/ui`: screens, HUD, input and the game loop
- `docs/DESIGN.md`: story canon, map rules and balance targets
