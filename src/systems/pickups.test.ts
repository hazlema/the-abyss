import { collectPickups, dropCandle, emitCandleLight } from "./pickups";
import { LightingSystem } from "./lighting";
import { createInitialPlayer, PLAYER_MAX_HEALTH, type GameState } from "../state/state";
import type { Maze } from "../maze/maze";

function maze(n = 6): Maze {
  const cells = Array.from({ length: n * n }, () => ({
    walls: { N: false, E: false, S: false, W: false },
  }));
  // params must be explicitly typed — strict mode rejects implicit any here
  return { cols: n, rows: n, cells, at: (x: number, y: number) => cells[y * n + x] };
}

function state(): GameState {
  const m = maze();
  return {
    maze: m, lighting: new LightingSystem(m.cols, m.rows),
    player: createInitialPlayer({ x: 2, y: 2 }),
    monsters: [], balls: [], pickups: [], candles: [],
    core: { x: 0, y: 0 }, level: 1, status: "playing",
  };
}

test("collecting ammo increases ammo and removes the pickup", () => {
  const s = state();
  s.player.ammo = 0;
  s.pickups.push({ pos: { x: 2, y: 2 }, kind: "ammo" });
  collectPickups(s);
  expect(s.player.ammo).toBe(3);
  expect(s.pickups.length).toBe(0);
});

test("health pickup clamps to max", () => {
  const s = state();
  s.player.health = PLAYER_MAX_HEALTH - 10;
  s.pickups.push({ pos: { x: 2, y: 2 }, kind: "health" });
  collectPickups(s);
  expect(s.player.health).toBe(PLAYER_MAX_HEALTH);
});

test("flashlight widens reveal radius, bounce adds bounces", () => {
  const s = state();
  const r0 = s.player.revealRadius, b0 = s.player.ballBounces;
  s.pickups.push({ pos: { x: 2, y: 2 }, kind: "flashlight" });
  s.pickups.push({ pos: { x: 2, y: 2 }, kind: "bounce" });
  collectPickups(s);
  expect(s.player.revealRadius).toBeGreaterThan(r0);
  expect(s.player.ballBounces).toBe(b0 + 2);
});

test("dropCandle consumes a candle and places one; fails at zero", () => {
  const s = state();
  s.player.candles = 1;
  expect(dropCandle(s)).toBe(true);
  expect(s.candles.length).toBe(1);
  expect(s.player.candles).toBe(0);
  expect(dropCandle(s)).toBe(false);
});

test("candles emit radial light", () => {
  const s = state();
  s.candles.push({ pos: { x: 3, y: 3 } });
  emitCandleLight(s);
  expect(s.lighting.get(3, 3)).toBeGreaterThan(0);
});
