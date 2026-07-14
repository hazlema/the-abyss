import { gridToScreen, TILE_W, TILE_H } from "./iso";

test("gridToScreen maps origin to (0,0)", () => {
  expect(gridToScreen({ x: 0, y: 0 })).toEqual({ x: 0, y: 0 });
});

test("gridToScreen uses 2:1 iso projection", () => {
  expect(gridToScreen({ x: 1, y: 0 })).toEqual({ x: TILE_W / 2, y: TILE_H / 2 });
  expect(gridToScreen({ x: 0, y: 1 })).toEqual({ x: -TILE_W / 2, y: TILE_H / 2 });
});
