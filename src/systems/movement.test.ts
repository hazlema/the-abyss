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
