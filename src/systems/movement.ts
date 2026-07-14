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
