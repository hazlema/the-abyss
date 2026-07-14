import { createLoop, DT } from "./loop";

test("step runs one fixed update per DT slice and renders once", () => {
  let updates = 0, renders = 0;
  const loop = createLoop(() => updates++, () => renders++);
  loop.step(DT * 1000 * 2.5); // 2.5 slices of elapsed time
  expect(updates).toBe(2);
  expect(renders).toBe(1);
});
