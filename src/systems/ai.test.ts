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
