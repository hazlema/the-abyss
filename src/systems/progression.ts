import { generateMaze } from "../maze/maze";
import { LightingSystem } from "./lighting";
import { resetCombatTimers } from "./combat";
import type { Vec2 } from "../core/types";
import {
  createInitialPlayer, MONSTER_MAX_HP,
  type GameState, type Player, type Monster, type Pickup, type PickupKind,
} from "../state/state";

const PICKUP_KINDS: PickupKind[] = ["ammo", "candle", "flashlight", "health", "bounce"];

function pickFreeTile(
  cols: number, rows: number, rng: () => number,
  taken: Vec2[], valid: (p: Vec2) => boolean = () => true,
): Vec2 {
  const candidates: Vec2[] = [];
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      if (taken.some((t) => t.x === x && t.y === y)) continue;
      const p = { x, y };
      if (!valid(p)) continue;
      candidates.push(p);
    }
  if (candidates.length === 0) throw new Error("no free tile available");
  return candidates[Math.floor(rng() * candidates.length)];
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
    // exhaustive candidate pick: terminates by construction, never lands on a
    // taken tile, and keeps hunters out of chase range of the origin spawn
    const pos = pickFreeTile(size, size, rng, taken, (p) => p.x + p.y > 3);
    taken.push(pos);
    monsters.push({ id: i + 1, pos, hp: MONSTER_MAX_HP, state: "wander" });
  }

  const pickups: Pickup[] = [];
  for (let i = 0; i < 4; i++) {
    const pos = pickFreeTile(size, size, rng, taken);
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
