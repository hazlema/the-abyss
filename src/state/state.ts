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
