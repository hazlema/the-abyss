export const DT = 1 / 60;

export function createLoop(update: (dt: number) => void, render: () => void) {
  let acc = 0;
  let raf = 0;
  let last = 0;
  let running = false;

  function step(elapsedMs: number) {
    acc += elapsedMs / 1000;
    while (acc >= DT) {
      update(DT);
      acc -= DT;
    }
    render();
  }

  function frame(now: number) {
    if (!running) return;
    step(now - last);
    last = now;
    raf = requestAnimationFrame(frame);
  }

  return {
    step,
    start() {
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
  };
}
