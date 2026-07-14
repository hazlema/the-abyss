// note: import only what the test uses — `noUnusedLocals` fails the build otherwise
import { spawnBall, updateBalls, resolveCombat, resetCombatTimers } from "./combat";
import { LightingSystem } from "./lighting";
import { createInitialPlayer, MONSTER_MAX_HP, type GameState, type Monster } from "../state/state";
import type { Maze } from "../maze/maze";

beforeEach(() => resetCombatTimers());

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
