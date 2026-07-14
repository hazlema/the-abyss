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
