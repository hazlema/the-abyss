# The Abyss — Design Spec

*Working title. An isometric invisible-maze game. Date: 2026-07-14.*

## Concept

You descend, level by level, through a bioluminescent alien cave drowned in darkness. The maze is invisible until light touches it. You paint temporary light with your footsteps, drop glowing spores as stationary candles, and fight light-shy monsters with a bouncing energy ball. Each level, you hunt a pulsing energy core; touching it opens the way down to a bigger, harder maze. Health hits zero → game over, showing how deep you got.

## Platform & Tech

- **Web.** Vite + TypeScript + HTML5 Canvas 2D.
- **No game engine** — the game is simple enough that hand-rolled systems stay small and give total control over the glow/lighting look, which is the point.
- **Additive blending** on the canvas for the neon/bioluminescent bloom.
- **Assets** generated via the OpenArt MCP (Nano Banana Pro primary; GPT Image 2 for crisp icons). Confirmed reachable from CLI: Advanced plan, ~12k credits.

## View & Feel

- **Isometric** projection (2:1 diamond tiles).
- Dark navy/black void. Cyan–teal–violet bioluminescent palette. Everything that emits light glows with an additive bloom pass. Pulse/flicker driven in code.

## Core Mechanics

### Movement
- **Grid-step**, 4-directional in iso space (WASD / arrows). Movement snaps tile-to-tile.
- **Facing** = last direction moved. Shooting always fires forward along the facing direction.

### Trail Reveal (the signature mechanic)
- Each tile the player enters charges to full light (energy = 1.0), then **fades over ~3 seconds** back to black.
- The **LightingSystem** holds a per-tile light-energy map (0–1). Multiple sources add into it.
- The **Renderer** draws a tile's floor and its adjacent walls only when that tile has light energy above a threshold. Unlit tiles are black.

### Candles (droppable lights)
- Droppable glowing spores that emit a **steady radial glow** at a fixed spot for the rest of the level.
- **Limited resource** — you carry a finite count, replenished by pickups.

### Shooting — bouncing energy ball
- Fire a ball forward along facing. It **ricochets off walls**, **emits light as it travels** (a free scouting tool + reveals walls), and drains "energy" per bounce and over time. Despawns when energy hits zero.
- **Finite ammo**, replenished by pickups.
- **Extra-bounce** pickup increases how many ricochets before despawn.

### Monsters
- **Wandering hunters.** Drift the maze semi-randomly. **Invisible in darkness** — only rendered when light (trail, candle, ball, or core) touches their tile.
- When lit or when the player is near, they **lock on and chase**.
- **Contact with player** drains ~10% of player health per hit.
- **Ball hit** drains monster HP **3× faster** than a monster drains the player → roughly 3–4 hits to kill.

### Health & Combat Math
- Player health ~100%. Each monster contact: −~10%. Health pickups restore.
- Monster HP tuned so the player's ball kills in ~3–4 hits.

### Progression
- **Procedurally generated** levels (recursive backtracker maze).
- Reach the core → **descend** to the next level: larger maze, more monsters, tighter ammo.
- Health reaches 0 → **game over**, display depth (level) reached.

## Pickups (revealed when light reaches them)
- **Ammo** — more balls.
- **Candles** — more droppable spores.
- **Flashlight** — widens & extends the player's reveal radius.
- **Health pack** — restores health.
- **Extra-bounce** — ball ricochets longer before despawning.

## Architecture (modular — any piece editable in isolation)

- **`MazeGenerator`** — recursive backtracker. Returns a grid of cells + walls, core placement, player spawn, monster/pickup spawn points.
- **`GameState`** — single source of truth: player, monsters, projectiles, pickups, lit-tile map, health, ammo, candle count, level number.
- **`LightingSystem`** — per-tile light-energy map (0–1) with time decay. Trail, candles, ball, and core all *add* light. Everyone else reads it.
- **`Renderer`** — iso projection + layered draw: dark base → lit floor tiles → walls near light → entities → additive glow/bloom pass. Isolated so visuals can change freely.
- **`InputController`** — grid-step movement, shoot forward, drop candle.
- **Systems:**
  - `MovementSystem` — grid stepping + wall collision.
  - `CombatSystem` — bouncing-ball physics, ball/monster/player HP resolution.
  - `MonsterAI` — wander → chase (triggered by proximity or being lit) state machine.
  - `PickupSystem` — spawn, reveal, collect, apply effect.
  - `ProgressionSystem` — win detection, level scaling, game over.
- **`Game`** — fixed-timestep update loop + render.

## Data Flow

1. `InputController` produces intents (move dir, shoot, drop candle).
2. `MovementSystem`/`CombatSystem` mutate `GameState`; movement + ball + candles push light into `LightingSystem`.
3. `MonsterAI` reads player position + light map, updates monster states/positions.
4. `PickupSystem` and `ProgressionSystem` check collisions/win.
5. `LightingSystem` decays over the timestep.
6. `Renderer` reads `GameState` + light map, draws layers, applies bloom.

## Error / Edge Handling
- Maze generator guarantees the core is reachable from spawn (backtracker property).
- Monsters and pickups never spawn on the core or player spawn tile; monsters additionally spawn outside chase range of the player spawn (Manhattan distance > 3) so a level never opens with a hunter already chasing.
- Ball despawns on energy exhaustion; cap max simultaneous balls to bound work.
- Clamp health/ammo/candles to valid ranges.

## Testing
- **Unit-tested headless (pure logic):** maze generation (connectivity, no orphan cells), lighting decay curve, ball bounce/reflection math, combat HP resolution, monster state transitions, pickup effects, progression scaling.
- **Rendering** verified by running the game in the browser.

## Out of Scope (v1)
- Sound/music, save/load, multiplayer, mobile touch controls, a title/menu beyond a start + game-over screen. Revisit later.
