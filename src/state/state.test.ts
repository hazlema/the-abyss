import { createInitialPlayer, PLAYER_MAX_HEALTH } from "./state";

test("createInitialPlayer sets sane defaults", () => {
  const p = createInitialPlayer({ x: 0, y: 0 });
  expect(p.pos).toEqual({ x: 0, y: 0 });
  expect(p.health).toBe(PLAYER_MAX_HEALTH);
  expect(p.facing).toBe("S");
  expect(p.ammo).toBeGreaterThan(0);
  expect(p.candles).toBeGreaterThan(0);
  expect(p.revealRadius).toBeGreaterThan(0);
  expect(p.ballBounces).toBeGreaterThan(0);
});
