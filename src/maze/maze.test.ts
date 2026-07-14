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
