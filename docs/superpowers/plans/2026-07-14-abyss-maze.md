# The Abyss — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a web-based isometric invisible-maze game where the player reveals walls with an energized footstep trail, drops candles, fights light-shy monsters with a bouncing energy ball, and descends procedurally-generated levels toward a glowing core.

**Architecture:** Hand-rolled TypeScript game on HTML5 Canvas 2D. Pure-logic systems (maze gen, lighting, ball physics, combat, AI, progression) are decoupled from rendering and unit-tested headless with Vitest. A single `GameState` is the source of truth; systems mutate it each fixed timestep; the `Renderer` reads it and draws layered iso graphics with additive bloom.

**Tech Stack:** Vite, TypeScript, Vitest, HTML5 Canvas 2D. Assets via OpenArt MCP (Nano Banana Pro).

## Global Constraints

- Language: TypeScript, strict mode on.
- Grid coordinates are integer `{ x, y }` (column, row). World/screen coordinates are float.
- Tile grid is cell-based: `cols × rows` cells, each cell has 4 wall flags (N/E/S/W).
- Light energy per tile is a float `0.0–1.0`.
- Fixed timestep: `DT = 1/60` seconds. Systems receive `dt` in seconds.
- Iso tile size: `TILE_W = 64`, `TILE_H = 32` (2:1 diamond).
- No external game/physics/math libraries. Vitest is the only dev dependency beyond Vite/TS.
- All pure-logic modules must be importable without a DOM (no `window`/`canvas` at import time).

---

### Task 1: Project scaffold + game loop skeleton

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`
- Create: `src/main.ts`, `src/core/loop.ts`
- Test: `src/core/loop.test.ts`

**Interfaces:**
- Produces: `createLoop(update: (dt: number) => void, render: () => void): { start(): void; stop(): void; step(elapsedMs: number): void }` in `src/core/loop.ts`. `DT = 1/60`. `step` accumulates real elapsed ms and calls `update(DT)` once per fixed slice, then `render()` once.

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "the-abyss",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "devDependencies": {
    "typescript": "^5.5.0",
    "vite": "^5.4.0",
    "vitest": "^2.0.0"
  }
}
```

- [ ] **Step 2: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "types": ["vitest/globals"],
    "skipLibCheck": true
  },
  "include": ["src"]
}
```

- [ ] **Step 3: Create `vite.config.ts`**

```ts
// NOTE: import from "vitest/config", not "vite" — the `test` key only exists
// in vitest's config type.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { globals: true, environment: "node" },
});
```

- [ ] **Step 4: Create `index.html`**

```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>The Abyss</title>
    <style>
      html, body { margin: 0; height: 100%; background: #05070f; overflow: hidden; }
      canvas { display: block; }
    </style>
  </head>
  <body>
    <canvas id="game"></canvas>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

- [ ] **Step 5: Write the failing test**

```ts
// src/core/loop.test.ts
import { createLoop, DT } from "./loop";

test("step runs one fixed update per DT slice and renders once", () => {
  let updates = 0, renders = 0;
  const loop = createLoop(() => updates++, () => renders++);
  loop.step(DT * 1000 * 2.5); // 2.5 slices of elapsed time
  expect(updates).toBe(2);
  expect(renders).toBe(1);
});
```

- [ ] **Step 6: Run test to verify it fails**

Run: `npm install && npx vitest run src/core/loop.test.ts`
Expected: FAIL — cannot find module `./loop`.

- [ ] **Step 7: Create `src/core/loop.ts`**

```ts
export const DT = 1 / 60;

export function createLoop(update: (dt: number) => void, render: () => void) {
  let acc = 0;
  let raf = 0;
  let last = 0;
  let running = false;

  function step(elapsedMs: number) {
    acc += elapsedMs / 1000;
    while (acc >= DT) {
      update(DT);
      acc -= DT;
    }
    render();
  }

  function frame(now: number) {
    if (!running) return;
    step(now - last);
    last = now;
    raf = requestAnimationFrame(frame);
  }

  return {
    step,
    start() {
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
  };
}
```

- [ ] **Step 8: Create `src/main.ts` (minimal boot; expanded in later tasks)**

```ts
import { createLoop } from "./core/loop";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener("resize", resize);
resize();

const loop = createLoop(
  () => {},
  () => {
    ctx.fillStyle = "#05070f";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  },
);
loop.start();
```

- [ ] **Step 9: Run test to verify it passes**

Run: `npx vitest run src/core/loop.test.ts`
Expected: PASS.

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "feat: project scaffold and fixed-timestep game loop"
```

---

### Task 2: Grid types + iso projection math

**Files:**
- Create: `src/core/types.ts`, `src/core/iso.ts`
- Test: `src/core/iso.test.ts`

**Interfaces:**
- Produces (`types.ts`):
  ```ts
  export interface Vec2 { x: number; y: number }         // grid or world coords
  export type Dir = "N" | "E" | "S" | "W";
  export const DIRS: Dir[] = ["N", "E", "S", "W"];
  export const DIR_DELTA: Record<Dir, Vec2>;             // N:{0,-1} E:{1,0} S:{0,1} W:{-1,0}
  export const OPPOSITE: Record<Dir, Dir>;               // N<->S, E<->W
  ```
- Produces (`iso.ts`):
  ```ts
  export const TILE_W = 64, TILE_H = 32;
  export function gridToScreen(g: Vec2): Vec2;   // isometric: sx=(x-y)*TILE_W/2, sy=(x+y)*TILE_H/2
  ```

- [ ] **Step 1: Create `src/core/types.ts`**

```ts
export interface Vec2 { x: number; y: number }
export type Dir = "N" | "E" | "S" | "W";
export const DIRS: Dir[] = ["N", "E", "S", "W"];
export const DIR_DELTA: Record<Dir, Vec2> = {
  N: { x: 0, y: -1 },
  E: { x: 1, y: 0 },
  S: { x: 0, y: 1 },
  W: { x: -1, y: 0 },
};
export const OPPOSITE: Record<Dir, Dir> = { N: "S", S: "N", E: "W", W: "E" };
```

- [ ] **Step 2: Write the failing test**

```ts
// src/core/iso.test.ts
import { gridToScreen, TILE_W, TILE_H } from "./iso";

test("gridToScreen maps origin to (0,0)", () => {
  expect(gridToScreen({ x: 0, y: 0 })).toEqual({ x: 0, y: 0 });
});

test("gridToScreen uses 2:1 iso projection", () => {
  expect(gridToScreen({ x: 1, y: 0 })).toEqual({ x: TILE_W / 2, y: TILE_H / 2 });
  expect(gridToScreen({ x: 0, y: 1 })).toEqual({ x: -TILE_W / 2, y: TILE_H / 2 });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run src/core/iso.test.ts`
Expected: FAIL — cannot find module `./iso`.

- [ ] **Step 4: Create `src/core/iso.ts`**

```ts
import type { Vec2 } from "./types";

export const TILE_W = 64;
export const TILE_H = 32;

export function gridToScreen(g: Vec2): Vec2 {
  return {
    x: (g.x - g.y) * (TILE_W / 2),
    y: (g.x + g.y) * (TILE_H / 2),
  };
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/core/iso.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: grid types and isometric projection"
```

---

### Task 3: MazeGenerator (recursive backtracker)

**Files:**
- Create: `src/maze/maze.ts`
- Test: `src/maze/maze.test.ts`

**Interfaces:**
- Consumes: `Dir`, `DIRS`, `DIR_DELTA`, `OPPOSITE`, `Vec2` from `core/types`.
- Produces:
  ```ts
  export interface Cell { walls: Record<Dir, boolean> } // true = wall present
  export interface Maze {
    cols: number; rows: number;
    cells: Cell[];                     // row-major, index = y*cols + x
    at(x: number, y: number): Cell;
  }
  // rng: () => number in [0,1). Injected for deterministic tests.
  export function generateMaze(cols: number, rows: number, rng: () => number): Maze;
  ```
  Every cell starts with all 4 walls; the backtracker carves passages so the whole grid is one connected region (spanning tree → every cell reachable).

- [ ] **Step 1: Write the failing test**

```ts
// src/maze/maze.test.ts
import { generateMaze, type Maze } from "./maze";
import { DIRS, DIR_DELTA, OPPOSITE } from "../core/types";

// deterministic rng
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

function reachableCount(m: Maze): number {
  const seen = new Set<number>();
  const stack = [{ x: 0, y: 0 }];
  while (stack.length) {
    const c = stack.pop()!;
    const idx = c.y * m.cols + c.x;
    if (seen.has(idx)) continue;
    seen.add(idx);
    for (const d of DIRS) {
      if (m.at(c.x, c.y).walls[d]) continue; // wall blocks
      const nx = c.x + DIR_DELTA[d].x, ny = c.y + DIR_DELTA[d].y;
      if (nx >= 0 && ny >= 0 && nx < m.cols && ny < m.rows) stack.push({ x: nx, y: ny });
    }
  }
  return seen.size;
}

test("maze has correct dimensions", () => {
  const m = generateMaze(8, 6, seeded(1));
  expect(m.cols).toBe(8);
  expect(m.rows).toBe(6);
  expect(m.cells.length).toBe(48);
});

test("every cell is reachable from origin", () => {
  const m = generateMaze(10, 10, seeded(42));
  expect(reachableCount(m)).toBe(100);
});

test("walls are symmetric between neighbors", () => {
  const m = generateMaze(6, 6, seeded(7));
  for (let y = 0; y < m.rows; y++)
    for (let x = 0; x < m.cols; x++)
      for (const d of DIRS) {
        const nx = x + DIR_DELTA[d].x, ny = y + DIR_DELTA[d].y;
        if (nx < 0 || ny < 0 || nx >= m.cols || ny >= m.rows) continue;
        expect(m.at(x, y).walls[d]).toBe(m.at(nx, ny).walls[OPPOSITE[d]]);
      }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/maze/maze.test.ts`
Expected: FAIL — cannot find module `./maze`.

- [ ] **Step 3: Create `src/maze/maze.ts`**

```ts
import { DIRS, DIR_DELTA, OPPOSITE, type Dir } from "../core/types";

export interface Cell { walls: Record<Dir, boolean> }
export interface Maze {
  cols: number;
  rows: number;
  cells: Cell[];
  at(x: number, y: number): Cell;
}

export function generateMaze(cols: number, rows: number, rng: () => number): Maze {
  const cells: Cell[] = Array.from({ length: cols * rows }, () => ({
    walls: { N: true, E: true, S: true, W: true },
  }));
  const at = (x: number, y: number) => cells[y * cols + x];
  const visited = new Array(cols * rows).fill(false);

  const stack: { x: number; y: number }[] = [{ x: 0, y: 0 }];
  visited[0] = true;

  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cur.x + DIR_DELTA[d].x, ny = cur.y + DIR_DELTA[d].y;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !visited[ny * cols + nx];
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const d = options[Math.floor(rng() * options.length)];
    const nx = cur.x + DIR_DELTA[d].x, ny = cur.y + DIR_DELTA[d].y;
    at(cur.x, cur.y).walls[d] = false;
    at(nx, ny).walls[OPPOSITE[d]] = false;
    visited[ny * cols + nx] = true;
    stack.push({ x: nx, y: ny });
  }

  return { cols, rows, cells, at };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/maze/maze.test.ts`
Expected: PASS (all three tests).

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: recursive-backtracker maze generator"
```

---

### Task 4: LightingSystem (per-tile energy with decay)

**Files:**
- Create: `src/systems/lighting.ts`
- Test: `src/systems/lighting.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export class LightingSystem {
    constructor(cols: number, rows: number);
    // add light at a tile, clamped to 1.0. amount defaults to 1.0
    charge(x: number, y: number, amount?: number): void;
    // add radial light: full at center, linearly falling to 0 at radius (in tiles)
    chargeRadial(cx: number, cy: number, radius: number, intensity?: number): void;
    get(x: number, y: number): number;         // 0 if out of bounds
    // decay every tile toward 0 by rate*dt (rate in energy/sec)
    decay(dt: number, rate: number): void;
    isLit(x: number, y: number, threshold?: number): boolean; // default threshold 0.05
  }
  ```

- [ ] **Step 1: Write the failing test**

```ts
// src/systems/lighting.test.ts
import { LightingSystem } from "./lighting";

test("charge sets full light and clamps at 1", () => {
  const l = new LightingSystem(4, 4);
  l.charge(1, 1);
  expect(l.get(1, 1)).toBe(1);
  l.charge(1, 1, 5);
  expect(l.get(1, 1)).toBe(1);
});

test("get out of bounds returns 0", () => {
  const l = new LightingSystem(4, 4);
  expect(l.get(-1, 0)).toBe(0);
  expect(l.get(4, 0)).toBe(0);
});

test("decay reduces energy toward zero and never below zero", () => {
  const l = new LightingSystem(4, 4);
  l.charge(0, 0);
  l.decay(1, 0.3); // 0.3/sec for 1 sec
  expect(l.get(0, 0)).toBeCloseTo(0.7, 5);
  l.decay(10, 0.3);
  expect(l.get(0, 0)).toBe(0);
});

test("chargeRadial falls off to zero at radius", () => {
  const l = new LightingSystem(10, 10);
  l.chargeRadial(5, 5, 2);
  expect(l.get(5, 5)).toBe(1);
  expect(l.get(7, 5)).toBeCloseTo(0, 5); // exactly at radius
  expect(l.get(6, 5)).toBeGreaterThan(0);
});

test("isLit respects threshold", () => {
  const l = new LightingSystem(4, 4);
  l.charge(2, 2, 0.03);
  expect(l.isLit(2, 2)).toBe(false);
  l.charge(2, 2, 0.1);
  expect(l.isLit(2, 2)).toBe(true);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/systems/lighting.test.ts`
Expected: FAIL — cannot find module `./lighting`.

- [ ] **Step 3: Create `src/systems/lighting.ts`**

```ts
export class LightingSystem {
  private energy: Float32Array;
  constructor(public cols: number, public rows: number) {
    this.energy = new Float32Array(cols * rows);
  }

  private inBounds(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.cols && y < this.rows;
  }

  charge(x: number, y: number, amount = 1) {
    if (!this.inBounds(x, y)) return;
    const i = y * this.cols + x;
    this.energy[i] = Math.min(1, this.energy[i] + amount);
  }

  chargeRadial(cx: number, cy: number, radius: number, intensity = 1) {
    const r = Math.ceil(radius);
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const x = cx + dx, y = cy + dy;
        if (!this.inBounds(x, y)) continue;
        const dist = Math.hypot(dx, dy);
        if (dist > radius) continue;
        const falloff = (1 - dist / radius) * intensity;
        if (falloff > 0) this.charge(x, y, falloff);
      }
  }

  get(x: number, y: number) {
    if (!this.inBounds(x, y)) return 0;
    return this.energy[y * this.cols + x];
  }

  decay(dt: number, rate: number) {
    const d = rate * dt;
    for (let i = 0; i < this.energy.length; i++) {
      this.energy[i] = Math.max(0, this.energy[i] - d);
    }
  }

  isLit(x: number, y: number, threshold = 0.05) {
    return this.get(x, y) >= threshold;
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/systems/lighting.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: lighting system with per-tile energy and decay"
```

---

### Task 5: GameState + entity types

**Files:**
- Create: `src/state/state.ts`
- Test: `src/state/state.test.ts`

**Interfaces:**
- Consumes: `Maze` (`maze/maze`), `LightingSystem` (`systems/lighting`), `Vec2`/`Dir` (`core/types`).
- Produces:
  ```ts
  export interface Player { pos: Vec2; facing: Dir; health: number; ammo: number; candles: number;
    revealRadius: number; ballBounces: number }
  export interface Monster { id: number; pos: Vec2; hp: number; state: "wander" | "chase" }
  export interface Ball { pos: Vec2; vel: Vec2; energy: number; bouncesLeft: number } // world coords
  export type PickupKind = "ammo" | "candle" | "flashlight" | "health" | "bounce";
  export interface Pickup { pos: Vec2; kind: PickupKind }
  export interface Candle { pos: Vec2 }
  export interface GameState {
    maze: Maze; lighting: LightingSystem;
    player: Player; monsters: Monster[]; balls: Ball[]; pickups: Pickup[]; candles: Candle[];
    core: Vec2; level: number; status: "playing" | "won" | "dead";
  }
  export const PLAYER_MAX_HEALTH = 100;
  // Constants used across systems:
  export const MONSTER_MAX_HP = 30;      // ball does 10/hit -> 3 hits
  export const MONSTER_TOUCH_DAMAGE = 10;
  export const BALL_DAMAGE = 10;
  export function createInitialPlayer(spawn: Vec2): Player;
  ```

- [ ] **Step 1: Write the failing test**

```ts
// src/state/state.test.ts
import { createInitialPlayer, PLAYER_MAX_HEALTH } from "./state";

test("createInitialPlayer sets sane defaults", () => {
  const p = createInitialPlayer({ x: 0, y: 0 });
  expect(p.pos).toEqual({ x: 0, y: 0 });
  expect(p.health).toBe(PLAYER_MAX_HEALTH);
  expect(p.facing).toBe("S");
  expect(p.ammo).toBeGreaterThan(0);
  expect(p.candles).toBeGreaterThan(0);
  expect(p.revealRadius).toBeGreaterThan(0);
  expect(p.ballBounces).toBeGreaterThan(0);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/state/state.test.ts`
Expected: FAIL — cannot find module `./state`.

- [ ] **Step 3: Create `src/state/state.ts`**

```ts
import type { Maze } from "../maze/maze";
import type { LightingSystem } from "../systems/lighting";
import type { Vec2, Dir } from "../core/types";

export const PLAYER_MAX_HEALTH = 100;
export const MONSTER_MAX_HP = 30;
export const MONSTER_TOUCH_DAMAGE = 10;
export const BALL_DAMAGE = 10;

export interface Player {
  pos: Vec2; facing: Dir; health: number; ammo: number; candles: number;
  revealRadius: number; ballBounces: number;
}
export interface Monster { id: number; pos: Vec2; hp: number; state: "wander" | "chase" }
export interface Ball { pos: Vec2; vel: Vec2; energy: number; bouncesLeft: number }
export type PickupKind = "ammo" | "candle" | "flashlight" | "health" | "bounce";
export interface Pickup { pos: Vec2; kind: PickupKind }
export interface Candle { pos: Vec2 }

export interface GameState {
  maze: Maze; lighting: LightingSystem;
  player: Player; monsters: Monster[]; balls: Ball[]; pickups: Pickup[]; candles: Candle[];
  core: Vec2; level: number; status: "playing" | "won" | "dead";
}

export function createInitialPlayer(spawn: Vec2): Player {
  return {
    pos: { ...spawn }, facing: "S", health: PLAYER_MAX_HEALTH,
    ammo: 5, candles: 3, revealRadius: 1.5, ballBounces: 4,
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/state/state.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: game state and entity type definitions"
```

---

### Task 6: MovementSystem (grid-step + wall collision + trail charge)

**Files:**
- Create: `src/systems/movement.ts`
- Test: `src/systems/movement.test.ts`

**Interfaces:**
- Consumes: `GameState`, `Player`, `Dir`, `DIR_DELTA`, `LightingSystem`.
- Produces:
  ```ts
  // Attempt to move the player one tile in dir. If a wall blocks or the edge
  // is out of bounds, only update facing. On a successful move, charge the new
  // tile's light to full. Returns true if the player moved.
  export function tryMove(state: GameState, dir: Dir): boolean;
  ```
  Wall check: player at (x,y) moving dir D is blocked if `maze.at(x,y).walls[D]` is true.

- [ ] **Step 1: Write the failing test**

```ts
// src/systems/movement.test.ts
import { tryMove } from "./movement";
import { LightingSystem } from "./lighting";
import { createInitialPlayer, type GameState } from "../state/state";
import type { Maze } from "../maze/maze";

function stateWith(maze: Maze): GameState {
  return {
    maze, lighting: new LightingSystem(maze.cols, maze.rows),
    player: createInitialPlayer({ x: 1, y: 1 }),
    monsters: [], balls: [], pickups: [], candles: [],
    core: { x: 0, y: 0 }, level: 1, status: "playing",
  };
}

// 3x3 open maze except a wall on the E side of (1,1)
function testMaze(): Maze {
  const cells = Array.from({ length: 9 }, () => ({
    walls: { N: false, E: false, S: false, W: false },
  }));
  const at = (x: number, y: number) => cells[y * 3 + x];
  at(1, 1).walls.E = true;
  at(2, 1).walls.W = true;
  // seal outer border on the north edge of row 0 so we can test bounds too
  return { cols: 3, rows: 3, cells, at };
}

test("moving into an open direction updates position and facing", () => {
  const s = stateWith(testMaze());
  expect(tryMove(s, "S")).toBe(true);
  expect(s.player.pos).toEqual({ x: 1, y: 2 });
  expect(s.player.facing).toBe("S");
});

test("moving into a wall is blocked but still turns to face it", () => {
  const s = stateWith(testMaze());
  expect(tryMove(s, "E")).toBe(false);
  expect(s.player.pos).toEqual({ x: 1, y: 1 });
  expect(s.player.facing).toBe("E");
});

test("successful move charges the new tile's light", () => {
  const s = stateWith(testMaze());
  tryMove(s, "S");
  expect(s.lighting.get(1, 2)).toBe(1);
});

test("moving off the grid edge is blocked", () => {
  const s = stateWith(testMaze());
  s.player.pos = { x: 0, y: 0 };
  expect(tryMove(s, "W")).toBe(false);
  expect(s.player.pos).toEqual({ x: 0, y: 0 });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/systems/movement.test.ts`
Expected: FAIL — cannot find module `./movement`.

- [ ] **Step 3: Create `src/systems/movement.ts`**

```ts
import { DIR_DELTA, type Dir } from "../core/types";
import type { GameState } from "../state/state";

export function tryMove(state: GameState, dir: Dir): boolean {
  const { player, maze, lighting } = state;
  player.facing = dir;

  if (maze.at(player.pos.x, player.pos.y).walls[dir]) return false;

  const nx = player.pos.x + DIR_DELTA[dir].x;
  const ny = player.pos.y + DIR_DELTA[dir].y;
  if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) return false;

  player.pos = { x: nx, y: ny };
  lighting.charge(nx, ny, 1);
  return true;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/systems/movement.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: grid movement with wall collision and trail lighting"
```

---

### Task 7: CombatSystem — bouncing ball physics + damage

**Files:**
- Create: `src/systems/combat.ts`
- Test: `src/systems/combat.test.ts`

**Interfaces:**
- Consumes: `GameState`, `Ball`, `Monster`, `DIR_DELTA`, `LightingSystem`, `BALL_DAMAGE`, `MONSTER_TOUCH_DAMAGE`, `gridToScreen` is NOT used here (ball moves in grid-float space).
- Produces:
  ```ts
  // Ball lives in grid-float coordinates (same axes as grid cells; 1 unit = 1 tile).
  // Speed in tiles/sec. Spawn a ball from the player's tile heading in facing dir.
  export function spawnBall(state: GameState): boolean; // false if no ammo; decrements ammo
  // Advance all balls: move, reflect off walls (decrement bouncesLeft on each bounce),
  // drain energy over time, remove when energy<=0 or bouncesLeft<0. Charge light along path.
  export function updateBalls(state: GameState, dt: number): void;
  // Resolve ball<->monster hits (BALL_DAMAGE each, remove dead monsters & consumed ball)
  // and monster<->player contact (MONSTER_TOUCH_DAMAGE, with per-monster cooldown).
  export function resolveCombat(state: GameState, dt: number): void;
  export const BALL_SPEED = 6;      // tiles/sec
  export const BALL_ENERGY = 3;     // seconds of travel
  ```
  Wall reflection: a ball crossing from tile (cx,cy) toward +x is blocked when `maze.at(cx,cy).walls.E`; on block, invert `vel.x` and decrement `bouncesLeft`. Same for each axis using E/W (x) and S/N (y).

- [ ] **Step 1: Write the failing test**

```ts
// src/systems/combat.test.ts
// note: import only what the test uses — `noUnusedLocals` fails the build otherwise
import { spawnBall, updateBalls, resolveCombat } from "./combat";
import { LightingSystem } from "./lighting";
import { createInitialPlayer, MONSTER_MAX_HP, type GameState, type Monster } from "../state/state";
import type { Maze } from "../maze/maze";

function openMaze(cols: number, rows: number): Maze {
  const cells = Array.from({ length: cols * rows }, () => ({
    walls: { N: false, E: false, S: false, W: false },
  }));
  // seal the outer border
  const at = (x: number, y: number) => cells[y * cols + x];
  for (let x = 0; x < cols; x++) { at(x, 0).walls.N = true; at(x, rows - 1).walls.S = true; }
  for (let y = 0; y < rows; y++) { at(0, y).walls.W = true; at(cols - 1, y).walls.E = true; }
  return { cols, rows, cells, at };
}

function baseState(maze: Maze): GameState {
  return {
    maze, lighting: new LightingSystem(maze.cols, maze.rows),
    player: createInitialPlayer({ x: 2, y: 2 }),
    monsters: [], balls: [], pickups: [], candles: [],
    core: { x: 0, y: 0 }, level: 1, status: "playing",
  };
}

test("spawnBall consumes ammo and adds a ball; fails at zero ammo", () => {
  const s = baseState(openMaze(6, 6));
  s.player.ammo = 1;
  expect(spawnBall(s)).toBe(true);
  expect(s.player.ammo).toBe(0);
  expect(s.balls.length).toBe(1);
  expect(spawnBall(s)).toBe(false);
  expect(s.balls.length).toBe(1);
});

test("ball travels in facing direction", () => {
  const s = baseState(openMaze(10, 10));
  s.player.facing = "E";
  spawnBall(s);
  const startX = s.balls[0].pos.x;
  updateBalls(s, 0.1);
  expect(s.balls[0].pos.x).toBeGreaterThan(startX);
});

test("ball reflects off a wall (velocity x inverts at border)", () => {
  const s = baseState(openMaze(4, 4));
  s.player.pos = { x: 2, y: 1 };
  s.player.facing = "E";
  spawnBall(s);
  // Detect the FIRST reflection rather than checking final velocity — in a
  // 4-wide maze the ball bounces off the east wall and then the west wall,
  // so vel.x can be positive again by any fixed end time.
  let reflected = false;
  for (let i = 0; i < 60 && !reflected; i++) {
    updateBalls(s, 1 / 60);
    if (s.balls.length > 0 && s.balls[0].vel.x < 0) reflected = true;
  }
  expect(reflected).toBe(true);
});

test("ball charges light along its path", () => {
  const s = baseState(openMaze(10, 10));
  s.player.facing = "E";
  spawnBall(s);
  updateBalls(s, 0.2);
  expect(s.lighting.get(3, 2)).toBeGreaterThan(0);
});

test("balls kill a monster in three hits (10 damage each)", () => {
  const s = baseState(openMaze(10, 10));
  const mon: Monster = { id: 1, pos: { x: 4, y: 2 }, hp: MONSTER_MAX_HP, state: "wander" };
  s.monsters.push(mon);
  s.player.facing = "E";
  s.player.ammo = 5;
  // A ball is CONSUMED when it hits, so one kill takes three balls.
  // Re-fire whenever the previous ball is gone.
  for (let i = 0; i < 600 && s.monsters.length > 0; i++) {
    if (s.balls.length === 0) spawnBall(s);
    updateBalls(s, 1 / 60);
    resolveCombat(s, 1 / 60);
  }
  expect(s.monsters.length).toBe(0); // 30hp / 10 per hit -> 3 hits
  expect(s.player.ammo).toBe(2);     // exactly 3 of 5 balls spent
});

test("monster touching player deals damage on cooldown", () => {
  const s = baseState(openMaze(6, 6));
  s.monsters.push({ id: 1, pos: { x: 2, y: 2 }, hp: MONSTER_MAX_HP, state: "chase" });
  const before = s.player.health;
  resolveCombat(s, 1 / 60);
  expect(s.player.health).toBe(before - 10);
  // immediate re-resolve within cooldown does not stack
  resolveCombat(s, 1 / 60);
  expect(s.player.health).toBe(before - 10);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/systems/combat.test.ts`
Expected: FAIL — cannot find module `./combat`.

- [ ] **Step 3: Create `src/systems/combat.ts`**

```ts
import { DIR_DELTA } from "../core/types";
import { BALL_DAMAGE, MONSTER_TOUCH_DAMAGE, type GameState, type Ball } from "../state/state";

export const BALL_SPEED = 6;
export const BALL_ENERGY = 3;
const HIT_RADIUS = 0.5;
const TOUCH_COOLDOWN = 0.5;

// per-monster damage cooldown, keyed by monster id
const touchTimers = new Map<number, number>();

export function spawnBall(state: GameState): boolean {
  const p = state.player;
  if (p.ammo <= 0) return false;
  p.ammo--;
  const d = DIR_DELTA[p.facing];
  const ball: Ball = {
    pos: { x: p.pos.x, y: p.pos.y },
    vel: { x: d.x * BALL_SPEED, y: d.y * BALL_SPEED },
    energy: BALL_ENERGY,
    bouncesLeft: p.ballBounces,
  };
  state.balls.push(ball);
  return true;
}

export function updateBalls(state: GameState, dt: number): void {
  const { maze, lighting } = state;
  for (const b of state.balls) {
    // integrate X then handle wall reflection at tile boundary
    const cx = Math.round(b.pos.x), cy = Math.round(b.pos.y);
    b.pos.x += b.vel.x * dt;
    b.pos.y += b.vel.y * dt;

    const nx = Math.round(b.pos.x), ny = Math.round(b.pos.y);
    // X reflection
    if (nx !== cx) {
      const dir = nx > cx ? "E" : "W";
      if (maze.at(cx, cy).walls[dir] || nx < 0 || nx >= maze.cols) {
        b.pos.x = cx;
        b.vel.x = -b.vel.x;
        b.bouncesLeft--;
      }
    }
    // Y reflection
    if (ny !== cy) {
      const dir = ny > cy ? "S" : "N";
      if (maze.at(cx, cy).walls[dir] || ny < 0 || ny >= maze.rows) {
        b.pos.y = cy;
        b.vel.y = -b.vel.y;
        b.bouncesLeft--;
      }
    }

    b.energy -= dt;
    lighting.charge(Math.round(b.pos.x), Math.round(b.pos.y), 0.6);
  }
  state.balls = state.balls.filter((b) => b.energy > 0 && b.bouncesLeft >= 0);
}

export function resolveCombat(state: GameState, dt: number): void {
  // ball vs monster
  const consumed = new Set<Ball>();
  for (const b of state.balls) {
    for (const m of state.monsters) {
      if (Math.hypot(b.pos.x - m.pos.x, b.pos.y - m.pos.y) <= HIT_RADIUS) {
        m.hp -= BALL_DAMAGE;
        consumed.add(b);
        break;
      }
    }
  }
  state.balls = state.balls.filter((b) => !consumed.has(b));
  state.monsters = state.monsters.filter((m) => m.hp > 0);

  // monster vs player (with cooldown)
  for (const [id, t] of touchTimers) touchTimers.set(id, t - dt);
  for (const m of state.monsters) {
    const onTile = m.pos.x === state.player.pos.x && m.pos.y === state.player.pos.y;
    const cd = touchTimers.get(m.id) ?? 0;
    if (onTile && cd <= 0) {
      state.player.health = Math.max(0, state.player.health - MONSTER_TOUCH_DAMAGE);
      touchTimers.set(m.id, TOUCH_COOLDOWN);
    }
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/systems/combat.test.ts`
Expected: PASS.

*(Note: `touchTimers` is module-level for simplicity; in Task 11 the progression reset clears it via `resetCombatTimers()`. Add that export now:)*

```ts
export function resetCombatTimers(): void { touchTimers.clear(); }
```

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: bouncing ball physics and combat resolution"
```

---

### Task 8: MonsterAI (wander → chase state machine)

**Files:**
- Create: `src/systems/ai.ts`
- Test: `src/systems/ai.test.ts`

**Interfaces:**
- Consumes: `GameState`, `Monster`, `DIRS`, `DIR_DELTA`, `LightingSystem`.
- Produces:
  ```ts
  // Move monsters on a tile-step cadence (accumulate dt; step every MONSTER_STEP sec).
  // - state becomes "chase" when the monster's tile is lit above threshold OR the
  //   player is within CHASE_RANGE (Manhattan tiles); reverts to "wander" otherwise.
  // - wander: pick a random non-wall direction. chase: step along the axis that
  //   reduces distance to the player, respecting walls.
  export function updateMonsters(state: GameState, dt: number, rng: () => number): void;
  export const MONSTER_STEP = 0.5;   // seconds per tile
  export const CHASE_RANGE = 3;
  ```

- [ ] **Step 1: Write the failing test**

```ts
// src/systems/ai.test.ts
// note: CHASE_RANGE deliberately not imported — unused imports fail `noUnusedLocals`
import { updateMonsters, MONSTER_STEP } from "./ai";
import { LightingSystem } from "./lighting";
import { createInitialPlayer, MONSTER_MAX_HP, type GameState, type Monster } from "../state/state";
import type { Maze } from "../maze/maze";

function openMaze(n: number): Maze {
  const cells = Array.from({ length: n * n }, () => ({
    walls: { N: false, E: false, S: false, W: false },
  }));
  const at = (x: number, y: number) => cells[y * n + x];
  for (let x = 0; x < n; x++) { at(x, 0).walls.N = true; at(x, n - 1).walls.S = true; }
  for (let y = 0; y < n; y++) { at(0, y).walls.W = true; at(n - 1, y).walls.E = true; }
  return { cols: n, rows: n, cells, at };
}

function stateWith(maze: Maze, mon: Monster): GameState {
  return {
    maze, lighting: new LightingSystem(maze.cols, maze.rows),
    player: createInitialPlayer({ x: 5, y: 5 }),
    monsters: [mon], balls: [], pickups: [], candles: [],
    core: { x: 0, y: 0 }, level: 1, status: "playing",
  };
}

const one = () => 0; // deterministic rng -> always first option

test("monster enters chase when player is within range", () => {
  const m: Monster = { id: 1, pos: { x: 5, y: 3 }, hp: MONSTER_MAX_HP, state: "wander" };
  const s = stateWith(openMaze(10), m);
  updateMonsters(s, MONSTER_STEP, one);
  expect(m.state).toBe("chase");
});

test("chasing monster moves closer to the player", () => {
  const m: Monster = { id: 1, pos: { x: 5, y: 2 }, hp: MONSTER_MAX_HP, state: "chase" };
  const s = stateWith(openMaze(10), m);
  const before = Math.abs(m.pos.y - s.player.pos.y);
  updateMonsters(s, MONSTER_STEP, one);
  const after = Math.abs(m.pos.y - s.player.pos.y);
  expect(after).toBeLessThan(before);
});

test("monster on a lit tile enters chase even if far", () => {
  const m: Monster = { id: 1, pos: { x: 1, y: 1 }, hp: MONSTER_MAX_HP, state: "wander" };
  const s = stateWith(openMaze(12), m);
  s.player.pos = { x: 11, y: 11 }; // far away (> CHASE_RANGE)
  s.lighting.charge(1, 1, 1);
  updateMonsters(s, MONSTER_STEP, one);
  expect(m.state).toBe("chase");
});

test("monster does not step faster than its cadence", () => {
  const m: Monster = { id: 1, pos: { x: 5, y: 2 }, hp: MONSTER_MAX_HP, state: "chase" };
  const s = stateWith(openMaze(10), m);
  const start = { ...m.pos };
  updateMonsters(s, MONSTER_STEP / 2, one); // half a step of time
  expect(m.pos).toEqual(start); // hasn't moved yet
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/systems/ai.test.ts`
Expected: FAIL — cannot find module `./ai`.

- [ ] **Step 3: Create `src/systems/ai.ts`**

```ts
import { DIRS, DIR_DELTA, type Dir } from "../core/types";
import type { GameState, Monster } from "../state/state";

export const MONSTER_STEP = 0.5;
export const CHASE_RANGE = 3;

const timers = new WeakMap<Monster, number>();

function manhattan(a: { x: number; y: number }, b: { x: number; y: number }) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function openDirs(state: GameState, m: Monster): Dir[] {
  return DIRS.filter((d) => {
    if (state.maze.at(m.pos.x, m.pos.y).walls[d]) return false;
    const nx = m.pos.x + DIR_DELTA[d].x, ny = m.pos.y + DIR_DELTA[d].y;
    return nx >= 0 && ny >= 0 && nx < state.maze.cols && ny < state.maze.rows;
  });
}

function stepToward(state: GameState, m: Monster) {
  const opts = openDirs(state, m);
  if (opts.length === 0) return;
  let best = opts[0];
  let bestDist = Infinity;
  for (const d of opts) {
    const nx = m.pos.x + DIR_DELTA[d].x, ny = m.pos.y + DIR_DELTA[d].y;
    const dist = manhattan({ x: nx, y: ny }, state.player.pos);
    if (dist < bestDist) { bestDist = dist; best = d; }
  }
  m.pos = { x: m.pos.x + DIR_DELTA[best].x, y: m.pos.y + DIR_DELTA[best].y };
}

export function updateMonsters(state: GameState, dt: number, rng: () => number): void {
  for (const m of state.monsters) {
    // state transition
    const lit = state.lighting.isLit(m.pos.x, m.pos.y);
    const near = manhattan(m.pos, state.player.pos) <= CHASE_RANGE;
    m.state = lit || near ? "chase" : "wander";

    // cadence
    const t = (timers.get(m) ?? 0) + dt;
    if (t < MONSTER_STEP) { timers.set(m, t); continue; }
    timers.set(m, t - MONSTER_STEP);

    if (m.state === "chase") {
      stepToward(state, m);
    } else {
      const opts = openDirs(state, m);
      if (opts.length) {
        const d = opts[Math.floor(rng() * opts.length)];
        m.pos = { x: m.pos.x + DIR_DELTA[d].x, y: m.pos.y + DIR_DELTA[d].y };
      }
    }
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/systems/ai.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: monster wander/chase AI"
```

---

### Task 9: PickupSystem + candle drop

**Files:**
- Create: `src/systems/pickups.ts`
- Test: `src/systems/pickups.test.ts`

**Interfaces:**
- Consumes: `GameState`, `Pickup`, `PickupKind`, `Player`, `PLAYER_MAX_HEALTH`.
- Produces:
  ```ts
  // When the player stands on a pickup's tile, apply its effect and remove it.
  export function collectPickups(state: GameState): void;
  // Drop a candle at the player's tile if any remain; adds a Candle and returns true.
  export function dropCandle(state: GameState): boolean;
  // Each candle charges radial light every frame.
  export function emitCandleLight(state: GameState): void;
  // Effects: ammo +3, candle +2, health +30 (clamped), flashlight revealRadius +1,
  // bounce ballBounces +2.
  ```

- [ ] **Step 1: Write the failing test**

```ts
// src/systems/pickups.test.ts
import { collectPickups, dropCandle, emitCandleLight } from "./pickups";
import { LightingSystem } from "./lighting";
import { createInitialPlayer, PLAYER_MAX_HEALTH, type GameState } from "../state/state";
import type { Maze } from "../maze/maze";

function maze(n = 6): Maze {
  const cells = Array.from({ length: n * n }, () => ({
    walls: { N: false, E: false, S: false, W: false },
  }));
  // params must be explicitly typed — strict mode rejects implicit any here
  return { cols: n, rows: n, cells, at: (x: number, y: number) => cells[y * n + x] };
}

function state(): GameState {
  const m = maze();
  return {
    maze: m, lighting: new LightingSystem(m.cols, m.rows),
    player: createInitialPlayer({ x: 2, y: 2 }),
    monsters: [], balls: [], pickups: [], candles: [],
    core: { x: 0, y: 0 }, level: 1, status: "playing",
  };
}

test("collecting ammo increases ammo and removes the pickup", () => {
  const s = state();
  s.player.ammo = 0;
  s.pickups.push({ pos: { x: 2, y: 2 }, kind: "ammo" });
  collectPickups(s);
  expect(s.player.ammo).toBe(3);
  expect(s.pickups.length).toBe(0);
});

test("health pickup clamps to max", () => {
  const s = state();
  s.player.health = PLAYER_MAX_HEALTH - 10;
  s.pickups.push({ pos: { x: 2, y: 2 }, kind: "health" });
  collectPickups(s);
  expect(s.player.health).toBe(PLAYER_MAX_HEALTH);
});

test("flashlight widens reveal radius, bounce adds bounces", () => {
  const s = state();
  const r0 = s.player.revealRadius, b0 = s.player.ballBounces;
  s.pickups.push({ pos: { x: 2, y: 2 }, kind: "flashlight" });
  s.pickups.push({ pos: { x: 2, y: 2 }, kind: "bounce" });
  collectPickups(s);
  expect(s.player.revealRadius).toBeGreaterThan(r0);
  expect(s.player.ballBounces).toBe(b0 + 2);
});

test("dropCandle consumes a candle and places one; fails at zero", () => {
  const s = state();
  s.player.candles = 1;
  expect(dropCandle(s)).toBe(true);
  expect(s.candles.length).toBe(1);
  expect(s.player.candles).toBe(0);
  expect(dropCandle(s)).toBe(false);
});

test("candles emit radial light", () => {
  const s = state();
  s.candles.push({ pos: { x: 3, y: 3 } });
  emitCandleLight(s);
  expect(s.lighting.get(3, 3)).toBeGreaterThan(0);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/systems/pickups.test.ts`
Expected: FAIL — cannot find module `./pickups`.

- [ ] **Step 3: Create `src/systems/pickups.ts`**

```ts
import { PLAYER_MAX_HEALTH, type GameState } from "../state/state";

const CANDLE_RADIUS = 2.5;

export function collectPickups(state: GameState): void {
  const p = state.player;
  const remaining = [];
  for (const pk of state.pickups) {
    if (pk.pos.x === p.pos.x && pk.pos.y === p.pos.y) {
      switch (pk.kind) {
        case "ammo": p.ammo += 3; break;
        case "candle": p.candles += 2; break;
        case "health": p.health = Math.min(PLAYER_MAX_HEALTH, p.health + 30); break;
        case "flashlight": p.revealRadius += 1; break;
        case "bounce": p.ballBounces += 2; break;
      }
    } else {
      remaining.push(pk);
    }
  }
  state.pickups = remaining;
}

export function dropCandle(state: GameState): boolean {
  if (state.player.candles <= 0) return false;
  state.player.candles--;
  state.candles.push({ pos: { ...state.player.pos } });
  return true;
}

export function emitCandleLight(state: GameState): void {
  for (const c of state.candles) {
    state.lighting.chargeRadial(c.pos.x, c.pos.y, CANDLE_RADIUS, 0.8);
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/systems/pickups.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: pickups and candle dropping"
```

---

### Task 10: ProgressionSystem — level build, win/lose, scaling

**Files:**
- Create: `src/systems/progression.ts`
- Test: `src/systems/progression.test.ts`

**Interfaces:**
- Consumes: everything above — `generateMaze`, `LightingSystem`, `createInitialPlayer`, `MONSTER_MAX_HP`, `resetCombatTimers`, `GameState`.
- Produces:
  ```ts
  // Build a fresh GameState for a level. Player carries over (or fresh at level 1).
  // Difficulty scaling: cols=rows=8+level*2; monsterCount=level+1; pickupCount=4.
  // Core placed at the farthest-ish corner; player at (0,0). Monsters/pickups on
  // random non-spawn, non-core tiles. Monsters additionally spawn at Manhattan
  // distance > 3 from the player spawn so a hunter never opens the level already
  // chasing. Charges the spawn tile's light. Uses rng.
  export function buildLevel(level: number, rng: () => number, carry?: Partial<Player>): GameState;
  // Win when player reaches core -> status "won". Lose when health<=0 -> status "dead".
  export function checkEndConditions(state: GameState): void;
  // Advance to next level, carrying player upgrades/health/ammo.
  export function nextLevel(state: GameState, rng: () => number): GameState;
  ```

- [ ] **Step 1: Write the failing test**

```ts
// src/systems/progression.test.ts
import { buildLevel, checkEndConditions, nextLevel } from "./progression";

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

test("buildLevel scales size and monster count with level", () => {
  const s1 = buildLevel(1, seeded(1));
  expect(s1.maze.cols).toBe(10);
  expect(s1.monsters.length).toBe(2);
  const s3 = buildLevel(3, seeded(1));
  expect(s3.maze.cols).toBe(14);
  expect(s3.monsters.length).toBe(4);
});

test("player spawns at origin, core elsewhere, nothing overlaps spawn/core", () => {
  const s = buildLevel(2, seeded(9));
  expect(s.player.pos).toEqual({ x: 0, y: 0 });
  expect(s.core).not.toEqual({ x: 0, y: 0 });
  for (const m of s.monsters) {
    expect(m.pos).not.toEqual({ x: 0, y: 0 });
    expect(m.pos).not.toEqual(s.core);
  }
  for (const p of s.pickups) {
    expect(p.pos).not.toEqual({ x: 0, y: 0 });
    expect(p.pos).not.toEqual(s.core);
  }
});

test("monsters never spawn within chase range of the player's start", () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const s = buildLevel(1, seeded(seed));
    for (const m of s.monsters) {
      expect(m.pos.x + m.pos.y).toBeGreaterThan(3);
    }
  }
});

test("reaching the core wins; zero health dies", () => {
  const s = buildLevel(1, seeded(3));
  s.player.pos = { ...s.core };
  checkEndConditions(s);
  expect(s.status).toBe("won");

  const s2 = buildLevel(1, seeded(3));
  s2.player.health = 0;
  checkEndConditions(s2);
  expect(s2.status).toBe("dead");
});

test("nextLevel increments level and carries upgrades", () => {
  const s = buildLevel(1, seeded(5));
  s.player.ammo = 99;
  s.player.revealRadius = 4;
  const s2 = nextLevel(s, seeded(6));
  expect(s2.level).toBe(2);
  expect(s2.player.ammo).toBe(99);
  expect(s2.player.revealRadius).toBe(4);
  expect(s2.player.pos).toEqual({ x: 0, y: 0 });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/systems/progression.test.ts`
Expected: FAIL — cannot find module `./progression`.

- [ ] **Step 3: Create `src/systems/progression.ts`**

```ts
import { generateMaze } from "../maze/maze";
import { LightingSystem } from "./lighting";
import { resetCombatTimers } from "./combat";
import {
  createInitialPlayer, MONSTER_MAX_HP,
  type GameState, type Player, type Monster, type Pickup, type PickupKind,
} from "../state/state";

const PICKUP_KINDS: PickupKind[] = ["ammo", "candle", "flashlight", "health", "bounce"];

function randomFreeTile(
  cols: number, rows: number, rng: () => number,
  taken: { x: number; y: number }[],
): { x: number; y: number } {
  for (let tries = 0; tries < 500; tries++) {
    const x = Math.floor(rng() * cols), y = Math.floor(rng() * rows);
    if (taken.some((t) => t.x === x && t.y === y)) continue;
    return { x, y };
  }
  return { x: cols - 1, y: rows - 1 };
}

export function buildLevel(level: number, rng: () => number, carry?: Partial<Player>): GameState {
  resetCombatTimers();
  const size = 8 + level * 2;
  const maze = generateMaze(size, size, rng);
  const lighting = new LightingSystem(size, size);

  const spawn = { x: 0, y: 0 };
  const player = { ...createInitialPlayer(spawn), ...carry, pos: { ...spawn }, facing: "S" as const };

  const core = { x: size - 1, y: size - 1 };
  const taken = [spawn, core];

  const monsters: Monster[] = [];
  const monsterCount = level + 1;
  for (let i = 0; i < monsterCount; i++) {
    let pos = randomFreeTile(size, size, rng, taken);
    // never open the level with a hunter already in chase range of the
    // spawn (spawn is the origin, so Manhattan distance is just x+y)
    while (pos.x + pos.y <= 3) pos = randomFreeTile(size, size, rng, taken);
    taken.push(pos);
    monsters.push({ id: i + 1, pos, hp: MONSTER_MAX_HP, state: "wander" });
  }

  const pickups: Pickup[] = [];
  for (let i = 0; i < 4; i++) {
    const pos = randomFreeTile(size, size, rng, taken);
    taken.push(pos);
    pickups.push({ pos, kind: PICKUP_KINDS[Math.floor(rng() * PICKUP_KINDS.length)] });
  }

  lighting.charge(spawn.x, spawn.y, 1);
  return {
    maze, lighting, player, monsters, balls: [], pickups, candles: [],
    core, level, status: "playing",
  };
}

export function checkEndConditions(state: GameState): void {
  if (state.player.health <= 0) { state.status = "dead"; return; }
  if (state.player.pos.x === state.core.x && state.player.pos.y === state.core.y) {
    state.status = "won";
  }
}

export function nextLevel(state: GameState, rng: () => number): GameState {
  return buildLevel(state.level + 1, rng, {
    health: state.player.health, ammo: state.player.ammo, candles: state.player.candles,
    revealRadius: state.player.revealRadius, ballBounces: state.player.ballBounces,
  });
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/systems/progression.test.ts`
Expected: PASS. Then run the whole suite: `npx vitest run` — all green.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: level progression, win/lose, difficulty scaling"
```

---

### Task 11: Renderer (iso layers + bloom, placeholder shapes)

**Files:**
- Create: `src/render/renderer.ts`
- Modify: `src/main.ts` (wire full game together)
- Test: manual (browser)

**Interfaces:**
- Consumes: `GameState`, `gridToScreen`, `TILE_W`, `TILE_H`, `LightingSystem`.
- Produces:
  ```ts
  export class Renderer {
    constructor(ctx: CanvasRenderingContext2D);
    render(state: GameState, canvasW: number, canvasH: number): void;
  }
  ```
  Draw order per frame: clear to void; compute camera offset centering the player;
  for each tile in painter's order (sorted by x+y), if `lighting.isLit`, draw the
  floor diamond tinted by energy, then draw walls present on that cell as raised
  edges (alpha ∝ energy). Then draw entities that sit on lit tiles: pickups, candles,
  core (always faintly glowing so it's findable), monsters (only if their tile is lit),
  balls (always, they self-light), and the player (always). Overlay a bloom pass:
  re-draw lit elements with `ctx.globalCompositeOperation = "lighter"` and blur via
  shadowBlur. Draw HUD text (health, ammo, candles, level).

- [ ] **Step 1: Create `src/render/renderer.ts`**

```ts
import { gridToScreen, TILE_W, TILE_H } from "../core/iso";
import type { GameState } from "../state/state";
import type { Vec2 } from "../core/types";

const PALETTE = {
  floor: [30, 120, 140] as const,   // teal
  wall: [90, 200, 220] as const,    // cyan edge
  core: [180, 120, 255] as const,   // violet
  player: [120, 255, 230] as const,
  monster: [255, 80, 140] as const,
  ball: [140, 240, 255] as const,
  pickup: [255, 220, 120] as const,
  candle: [255, 180, 90] as const,
};

export class Renderer {
  constructor(private ctx: CanvasRenderingContext2D) {}

  private diamond(sx: number, sy: number) {
    const c = this.ctx;
    c.beginPath();
    c.moveTo(sx, sy - TILE_H / 2);
    c.lineTo(sx + TILE_W / 2, sy);
    c.lineTo(sx, sy + TILE_H / 2);
    c.lineTo(sx - TILE_W / 2, sy);
    c.closePath();
  }

  render(state: GameState, canvasW: number, canvasH: number) {
    const c = this.ctx;
    c.fillStyle = "#05070f";
    c.fillRect(0, 0, canvasW, canvasH);

    const playerScreen = gridToScreen(state.player.pos);
    const camX = canvasW / 2 - playerScreen.x;
    const camY = canvasH / 2 - playerScreen.y;
    const toScreen = (g: Vec2) => {
      const s = gridToScreen(g);
      return { x: s.x + camX, y: s.y + camY };
    };

    const tiles: { x: number; y: number }[] = [];
    for (let y = 0; y < state.maze.rows; y++)
      for (let x = 0; x < state.maze.cols; x++) tiles.push({ x, y });
    tiles.sort((a, b) => a.x + a.y - (b.x + b.y));

    // floors + walls
    for (const t of tiles) {
      const e = state.lighting.get(t.x, t.y);
      if (e < 0.05) continue;
      const s = toScreen(t);
      const [r, g, b] = PALETTE.floor;
      c.fillStyle = `rgba(${r},${g},${b},${0.15 + e * 0.5})`;
      this.diamond(s.x, s.y);
      c.fill();

      const cell = state.maze.at(t.x, t.y);
      const [wr, wg, wb] = PALETTE.wall;
      c.strokeStyle = `rgba(${wr},${wg},${wb},${e})`;
      c.lineWidth = 2;
      const drawEdge = (a: Vec2, bb: Vec2) => { c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(bb.x, bb.y); c.stroke(); };
      const top = { x: s.x, y: s.y - TILE_H / 2 };
      const right = { x: s.x + TILE_W / 2, y: s.y };
      const bottom = { x: s.x, y: s.y + TILE_H / 2 };
      const left = { x: s.x - TILE_W / 2, y: s.y };
      if (cell.walls.N) drawEdge(top, right);
      if (cell.walls.E) drawEdge(right, bottom);
      if (cell.walls.S) drawEdge(bottom, left);
      if (cell.walls.W) drawEdge(left, top);
    }

    // glow helper
    const blob = (g: Vec2, rgb: readonly number[], radius: number, alpha: number) => {
      const s = toScreen(g);
      c.save();
      c.globalCompositeOperation = "lighter";
      c.shadowBlur = radius;
      c.shadowColor = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
      c.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;
      c.beginPath();
      c.arc(s.x, s.y, radius * 0.4, 0, Math.PI * 2);
      c.fill();
      c.restore();
    };

    // core always faintly visible
    blob(state.core, PALETTE.core, 40, 0.9);
    for (const p of state.pickups) if (state.lighting.isLit(p.pos.x, p.pos.y)) blob(p.pos, PALETTE.pickup, 20, 0.9);
    for (const cd of state.candles) blob(cd.pos, PALETTE.candle, 26, 0.9);
    for (const m of state.monsters) if (state.lighting.isLit(m.pos.x, m.pos.y)) blob(m.pos, PALETTE.monster, 24, 0.95);
    for (const b of state.balls) blob(b.pos, PALETTE.ball, 18, 1);
    blob(state.player.pos, PALETTE.player, 28, 1);

    // HUD
    c.fillStyle = "#cfe8ff";
    c.font = "16px monospace";
    c.fillText(
      `LEVEL ${state.level}   HP ${Math.round(state.player.health)}   AMMO ${state.player.ammo}   CANDLES ${state.player.candles}`,
      16, 24,
    );
    if (state.status === "won") c.fillText("CORE REACHED — descending...", 16, 48);
    if (state.status === "dead") c.fillText(`YOU DIED at depth ${state.level}. Press R to restart.`, 16, 48);
  }
}
```

- [ ] **Step 2: Rewrite `src/main.ts` to wire everything together**

```ts
import { createLoop } from "./core/loop";
import { Renderer } from "./render/renderer";
import { buildLevel, checkEndConditions, nextLevel } from "./systems/progression";
import { tryMove } from "./systems/movement";
import { spawnBall, updateBalls, resolveCombat } from "./systems/combat";
import { updateMonsters } from "./systems/ai";
import { collectPickups, dropCandle, emitCandleLight } from "./systems/pickups";
import type { Dir } from "./core/types";
import type { GameState } from "./state/state";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
const renderer = new Renderer(ctx);

function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
window.addEventListener("resize", resize);
resize();

let seed = 12345;
const rng = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

let state: GameState = buildLevel(1, rng);
let wonTimer = 0;

const KEY_DIR: Record<string, Dir> = {
  ArrowUp: "N", KeyW: "N", ArrowRight: "E", KeyD: "E",
  ArrowDown: "S", KeyS: "S", ArrowLeft: "W", KeyA: "W",
};

window.addEventListener("keydown", (e) => {
  if (state.status === "dead") {
    if (e.code === "KeyR") { seed = 12345; state = buildLevel(1, rng); }
    return;
  }
  if (state.status !== "playing") return;
  if (KEY_DIR[e.code]) { tryMove(state, KEY_DIR[e.code]); collectPickups(state); checkEndConditions(state); }
  else if (e.code === "Space") spawnBall(state);
  else if (e.code === "KeyE") dropCandle(state);
});

const loop = createLoop(
  (dt) => {
    if (state.status === "playing") {
      // player's own light aura (flashlight upgrade widens this via revealRadius)
      state.lighting.chargeRadial(state.player.pos.x, state.player.pos.y, state.player.revealRadius, 0.5);
      emitCandleLight(state);
      updateBalls(state, dt);
      updateMonsters(state, dt, rng);
      resolveCombat(state, dt);
      state.lighting.decay(dt, 0.33); // ~3s trail fade
      checkEndConditions(state);
    } else if (state.status === "won") {
      wonTimer += dt;
      if (wonTimer > 1) { state = nextLevel(state, rng); wonTimer = 0; }
    }
  },
  () => renderer.render(state, canvas.width, canvas.height),
);
loop.start();
```

- [ ] **Step 3: Run it in the browser**

Run: `npm run dev`, open the shown URL.
Verify: dark screen; a glowing player orb centered; moving with WASD lights a fading trail and reveals nearby cyan wall edges; the violet core glows faintly in the distance; Space fires a bouncing light ball; E drops a candle that keeps an area lit; walking into a lit monster tile shows a pink glow and drains HP; reaching the core advances to a bigger level; HP 0 shows the death message and R restarts.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat: isometric renderer with bloom and full game wiring"
```

---

### Task 12: Generate and integrate OpenArt assets

**Files:**
- Create: `public/assets/` (generated PNGs), `src/render/sprites.ts`
- Modify: `src/render/renderer.ts` (draw sprites where available, keep glow blobs as light layer)
- Test: manual (browser)

**Interfaces:**
- Produces:
  ```ts
  // Loads sprite images; render code calls sprites.get(name) -> HTMLImageElement | null.
  export class SpriteBank {
    load(manifest: Record<string, string>): Promise<void>;
    get(name: string): HTMLImageElement | null;
  }
  ```
  Renderer uses a sprite when present (drawn centered on the tile's screen point, scaled to ~TILE_W), and still overlays the additive glow blob for lighting. If a sprite is missing, the existing blob-only rendering is the fallback — so the game always runs.

- [ ] **Step 1: Generate assets via OpenArt MCP**

Generate these with model `nano-banana-pro`, transparent background, top-down/iso game-asset framing, bioluminescent cyan–teal–violet palette on pure black. Save each returned image into `public/assets/` with the given filename:

  - `player-orb.png` — "glowing translucent teal energy orb, bioluminescent, soft rim light, game sprite, transparent background, centered"
  - `monster.png` — "menacing bioluminescent alien creature silhouette, magenta-pink glow, wispy tendrils, game sprite, transparent background"
  - `core.png` — "pulsing violet energy core sphere, radiant, concentric glow, game sprite, transparent background"
  - `candle.png` — "glowing orange-amber alien spore light, small, game sprite, transparent background"
  - `wall-tile.png` — "isometric organic cave wall segment, teal bioluminescent veins, dark rock, 2:1 iso game tile, transparent background"
  - `pickup.png` — "glowing golden hexagonal crystal power-up, game sprite, transparent background"

Process for each: call `openart_generate_image` (model `nano-banana-pro`, mode `text2image`, the prompt above), then `openart_creation_wait` for completion, then download the result URL into `public/assets/<name>` (use the Bash tool: `curl -L -o public/assets/<name> "<url>"`). Confirm each file is a non-empty PNG.

**Alpha caveat:** image models usually render "transparent background" as *solid black*, not true alpha. Don't fight it — our sprites are glowing objects on black, and the renderer draws them with `"screen"` composite (Step 3), which makes pure black pixels vanish for free. Prompting for a black background is therefore *good*; just verify each downloaded sprite sits on a clean near-black field with no watermark or border.

- [ ] **Step 2: Create `src/render/sprites.ts`**

```ts
export class SpriteBank {
  private imgs = new Map<string, HTMLImageElement>();

  load(manifest: Record<string, string>): Promise<void> {
    const jobs = Object.entries(manifest).map(
      ([name, url]) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => { this.imgs.set(name, img); resolve(); };
          img.onerror = () => resolve(); // missing sprite = fallback to blob
          img.src = url;
        }),
    );
    return Promise.all(jobs).then(() => undefined);
  }

  get(name: string): HTMLImageElement | null {
    return this.imgs.get(name) ?? null;
  }
}
```

- [ ] **Step 3: Draw sprites in the renderer**

Add a `SpriteBank` field to `Renderer` (constructor param, default a new empty bank), and in each entity draw, prefer the sprite:

```ts
// in Renderer constructor:
constructor(private ctx: CanvasRenderingContext2D, private sprites = new SpriteBank()) {}

// helper:
private sprite(name: string, g: Vec2, toScreen: (g: Vec2) => Vec2, size: number) {
  const img = this.sprites.get(name);
  if (!img) return false;
  const s = toScreen(g);
  this.ctx.save();
  // "screen" blend: black pixels contribute nothing, so sprites generated on a
  // black background composite cleanly even without a real alpha channel —
  // and glowing sprites additively brighten the scene, which fits the aesthetic.
  this.ctx.globalCompositeOperation = "screen";
  this.ctx.drawImage(img, s.x - size / 2, s.y - size / 2, size, size);
  this.ctx.restore();
  return true;
}
```

Then, for each entity, try the sprite first and still call `blob(...)` for the light contribution. Example for the player: `this.sprite("player", state.player.pos, toScreen, TILE_W); blob(state.player.pos, PALETTE.player, 28, 0.6);` (lower blob alpha since the sprite now carries the visual). Do the same for `monster`, `core`, `candle`, `pickup`. Import `SpriteBank` at top.

- [ ] **Step 4: Load sprites in `main.ts` before starting the loop**

```ts
import { SpriteBank } from "./render/sprites";

const sprites = new SpriteBank();
await sprites.load({
  player: "/assets/player-orb.png",
  monster: "/assets/monster.png",
  core: "/assets/core.png",
  candle: "/assets/candle.png",
  pickup: "/assets/pickup.png",
});
const renderer = new Renderer(ctx, sprites);
```

(Wrap the boot in an `async` IIFE or use top-level await — Vite supports it.)

- [ ] **Step 5: Run it in the browser**

Run: `npm run dev`.
Verify: sprites appear for player/monster/core/candle/pickup, each still haloed by its glow, and the game remains fully playable. Delete one asset file and confirm the game still runs with the blob fallback for that entity.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: OpenArt sprite assets with glow overlay and blob fallback"
```

---

## Self-Review Notes

- **Spec coverage:** trail reveal (Task 6), candles (Task 9), bouncing ball + light (Task 7), monsters wander/chase + invisible-until-lit (Task 8 + renderer gating in Task 11), health/combat math 10 vs 30hp (Tasks 5/7), procedural levels + scaling + win/lose (Tasks 3/10), pickups incl. flashlight/extra-bounce (Task 9), iso bioluminescent visuals + bloom (Task 11), assets (Task 12). All covered.
- **Type consistency:** `revealRadius`/`ballBounces`/`candles`/`ammo`/`health` names consistent across state, movement, combat, pickups, progression. `resetCombatTimers` exported in Task 7 and consumed in Task 10.
- **Note on `revealRadius`:** the main-loop update charges a radial aura around the player each frame (Task 11), so the flashlight pickup (`revealRadius += 1`) visibly widens the always-on reveal circle. The footstep trail (Task 6) additionally charges the entered tile to full for the fading-trail effect.
