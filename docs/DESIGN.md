# Chrono Starlight: Pendulum of Three Dawnings (design canon)

Spiritual successor to Super Mario RPG (timed hits, isometric jumping, humour) and Chrono Trigger (seamless ATB, Dual/Triple Techs, eras that answer each other). Original names, art, music and text only.

`src/types/*` is the binding contract. This file fixes what types cannot express.

## Story
The Sunhearth Clocktower's great Pendulum stopped at dawn, and Kronovore, Sovereign of Stopped Time, is eating the hours between three dawns: **600 AD** (Verdant Dawn, druids and runes), **1000 AD** (Golden Dawn, mills and tinkers), **2300 AD** (Starlit Dawn, crystal ruins under a frozen sky). The **Pocket Astrolabe** lets the party step between eras anywhere, from minute one.

- **Vesper**: clock-warden. Dawnblade, indigo coat, amber scarf. Dry, brave, always late.
- **Pip**: palm-tall-ego brass wind-up automaton with a back key and a huge wrench. Literal-minded, funny.
- **Lyra**: star-harpist from 2300 AD. Pale silver-teal hair, long violet robe, crescent harp-staff. Has never seen a sunrise.

All three are in the party from the start (the intro dialogue unites them).

## Elements and eras
`e600` = verdant, `e1000` = solar, `e2300` = astral. Battle Era-Shift costs 3 Star Echoes, lasts 2 rounds. Field aura: matching element +30% damage, plus 600 = heroes regen 6% max HP at their turn; 1000 = hero ATB +25%; 2300 = tech MP cost halved (round up) and MAG +15%.

## Critical path (flags in **bold**; must be solvable with no softlock in any order)
1. Sunhearth 1000: intro, dojo scarecrow, shop, bench. Village talk points to the Terrace.
2. **sunSeedObtained**: given by druidMoss in Sunhearth 600 (item `sunSeed`).
3. Terrace 600: examine `seedPlot` with the seed -> **sunSeedPlanted** (item consumed).
   - Terrace 1000 then has a giant glowing canopy bridge (map `overrides`) over the gorge. Before that the gorge is visibly uncrossable by jump or spring.
   - Terrace 2300 then has a petrified star-bark bridge to a secret Relic Shrine.
4. Terrace 1000 far side: **Cinderhorn the Rust-Warden** (examine/talk -> battle) -> **cinderhornDefeated**, which opens the exit to the Astral Spire (exit `requires`). His loot is the item `windmillGear` (**windmillGearObtained**).
5. Sunhearth 1000 windmill: fit the gear -> **windmillFixed**. The windmill turns; Sunhearth 2300's wrecked windmill hums; Spire 2300 conduits light up (`active`), a `chronoBarrier` shortcut drops, and Kronovore's Chrono Shield is far weaker (`weakenFlag: windmillFixed`). OPTIONAL but loudly hinted: Kronovore is beatable without it, just harder.
6. Side-quest *The Missing Pendulum Spring*: hesitant child Wren (1000) -> the spring is in Sunhearth 2300 or Terrace 600 (item `pendulumSpring`, **pendulumSpringFound**) -> tinkerBram (1000) -> **springReturned**. When windmillFixed and springReturned both hold, mayorOdile (1000) sets **villageRestored** and rewards a relic.
7. Spire 600: hidden rune-waterfall path (a 3-runestone hint/jump route behind the falls) -> optional superboss **Aethelgard** -> **aethelgardDefeated**.
8. Spire 2300: **Kronovore**, 3 phases (2300 -> 600 -> 1000 field eras) -> **kronovoreDefeated** -> ending effect.

Endings, first match wins: `threeDawns` (villageRestored + aethelgardDefeated), `goldenNoon` (villageRestored), `quietDusk` (always). Beating the game unlocks Boss Rush (also selectable from the title at once, with a preset party).

## Map rules (data obeys, engine enforces, tests check)
- Zones are 26x26 to 32x32; the three eras of one zone share dimensions and rough topography, so shifting reads as the same place.
- Walk up <= 0.5; jump up <= 1; spring up <= 3; jump gap over water/void <= 2 tiles. You can always drop down. There is never a pit you cannot leave by walking, jumping, a spring, or an era shift.
- Houses are raised tile blocks (`roof*` kinds with `timber`/`brick` sides) so roofs are platforms. Buildings have a crate/ledge route up. A hidden chest sits on at least two roofs.
- Water/void landing = splash and respawn on the last safe tile, no damage.
- Era shift keeps x,y; if that spot is blocked (solid, water, a prop, isolated) the engine moves the player to the nearest safe tile that can still reach an exit or time well.
- Each map carries at least one interesting thing: a chest, a joke, a route or a fight. 4+ foes in every Terrace and Spire variant; Sunhearth 1000 has none; Sunhearth 600/2300 have two easy ones.
- `y` grows toward the bottom-left of the screen, `x` toward the bottom-right. Keep tall geometry toward low x/y (screen back) so it never hides the player's route.

## Balance target
Total playtime 45 to 75 min. Party starts at level 1, meets Cinderhorn near 5, Aethelgard near 10, Kronovore near 8 to 10. A regular fight takes 3 to 6 hero turns; Cinderhorn about 14; Kronovore about 25. With no timed hits, regular fights stay winnable; bosses reward parries. Solo tech unlock levels 1/2/4/6; duals 3/5/7; triple 8.

## Module exports (exact names)
- `src/data/index.ts`: `CONTENT: GameContent`
- `src/engine/index.ts`: `WorldSim`, `CombatSim`, `createNewGame(content): GameState`, `createBossRushSetup(content, index, carry: BattleResult | null, settings: Settings): BattleSetup`, `createTrainingSetup(world: IWorldSim, content): BattleSetup`, `DEFAULT_SETTINGS`, `saveGame(storage, state)`, `loadGame(storage, content): GameState | null`, `hasSave(storage)`, `clearSave(storage)`, `saveSettings(storage, s)`, `loadSettings(storage)`, `reachable(map, from, flags?): Set<number>`, and everything in `iso.ts`
- `src/render/index.ts`: `GameRenderer`, `drawPortrait`, `drawIcon`, `drawHeroSprite`, `drawPropSprite(ctx, prop: PropId, era: EraId, x, y, scale, timeMs)` (x,y = ground contact point)
- `src/audio/index.ts`: `AudioEngine`

## Look
Chrono-Indigo (`#12122e`, `#1d1b4b`, `#2f2a78`) and Brushed-Gold (`#f4d58d`, `#d9a441`, `#8a5a1c`), cream text `#fff6dc`. 1000 = warm sunlit greens and terracotta, drifting petals. 600 = deep emerald forest, amber lantern light, fireflies. 2300 = midnight blue, cyan and violet crystal glow, starlight shards. Light comes from the upper left.
