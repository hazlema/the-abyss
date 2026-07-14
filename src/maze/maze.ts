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
