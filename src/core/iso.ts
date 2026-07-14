import type { Vec2 } from "./types";

export const TILE_W = 64;
export const TILE_H = 32;

export function gridToScreen(g: Vec2): Vec2 {
  return {
    x: (g.x - g.y) * (TILE_W / 2),
    y: (g.x + g.y) * (TILE_H / 2),
  };
}
