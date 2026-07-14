import { buildLevel, checkEndConditions, nextLevel } from "./progression";

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

test("buildLevel scales size and monster count with level", () => {
  const s1 = buildLevel(1, seeded(1));
  expect(s1.maze.cols).toBe(10);
  expect(s1.monsters.length).toBe(2);
  const s3 = buildLevel(3, seeded(1));
  expect(s3.maze.cols).toBe(14);
  expect(s3.monsters.length).toBe(4);
});

test("player spawns at origin, core elsewhere, nothing overlaps spawn/core", () => {
  const s = buildLevel(2, seeded(9));
  expect(s.player.pos).toEqual({ x: 0, y: 0 });
  expect(s.core).not.toEqual({ x: 0, y: 0 });
  for (const m of s.monsters) {
    expect(m.pos).not.toEqual({ x: 0, y: 0 });
    expect(m.pos).not.toEqual(s.core);
  }
  for (const p of s.pickups) {
    expect(p.pos).not.toEqual({ x: 0, y: 0 });
    expect(p.pos).not.toEqual(s.core);
  }
});

test("monsters never spawn within chase range of the player's start", () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const s = buildLevel(1, seeded(seed));
    for (const m of s.monsters) {
      expect(m.pos.x + m.pos.y).toBeGreaterThan(3);
    }
  }
});

test("reaching the core wins; zero health dies", () => {
  const s = buildLevel(1, seeded(3));
  s.player.pos = { ...s.core };
  checkEndConditions(s);
  expect(s.status).toBe("won");

  const s2 = buildLevel(1, seeded(3));
  s2.player.health = 0;
  checkEndConditions(s2);
  expect(s2.status).toBe("dead");
});

test("nextLevel increments level and carries upgrades", () => {
  const s = buildLevel(1, seeded(5));
  s.player.ammo = 99;
  s.player.revealRadius = 4;
  const s2 = nextLevel(s, seeded(6));
  expect(s2.level).toBe(2);
  expect(s2.player.ammo).toBe(99);
  expect(s2.player.revealRadius).toBe(4);
  expect(s2.player.pos).toEqual({ x: 0, y: 0 });
});
