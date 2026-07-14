import { createLoop } from "./core/loop";
import { Renderer } from "./render/renderer";
import { SpriteBank } from "./render/sprites";
import { buildLevel, checkEndConditions, nextLevel } from "./systems/progression";
import { tryMove } from "./systems/movement";
import { spawnBall, updateBalls, resolveCombat } from "./systems/combat";
import { updateMonsters } from "./systems/ai";
import { collectPickups, dropCandle, emitCandleLight } from "./systems/pickups";
import type { Dir } from "./core/types";
import type { GameState } from "./state/state";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;

(async () => {
  const sprites = new SpriteBank();
  await sprites.load({
    player: "/assets/player-orb.png",
    monster: "/assets/monster.png",
    core: "/assets/core.png",
    candle: "/assets/candle.png",
    pickup: "/assets/pickup.png",
  });
  const renderer = new Renderer(ctx, sprites);

  function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
  window.addEventListener("resize", resize);
  resize();

  let seed = 12345;
  const rng = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

  let state: GameState = buildLevel(1, rng);
  let wonTimer = 0;

  const KEY_DIR: Record<string, Dir> = {
    ArrowUp: "N", KeyW: "N", ArrowRight: "E", KeyD: "E",
    ArrowDown: "S", KeyS: "S", ArrowLeft: "W", KeyA: "W",
  };

  window.addEventListener("keydown", (e) => {
    if (state.status === "dead") {
      if (e.code === "KeyR") { seed = 12345; state = buildLevel(1, rng); }
      return;
    }
    if (state.status !== "playing") return;
    if (KEY_DIR[e.code]) { tryMove(state, KEY_DIR[e.code]); collectPickups(state); checkEndConditions(state); }
    else if (e.code === "Space" && !e.repeat) spawnBall(state);
    else if (e.code === "KeyE" && !e.repeat) dropCandle(state);
  });

  const loop = createLoop(
    (dt) => {
      if (state.status === "playing") {
        // player's own light aura (flashlight upgrade widens this via revealRadius)
        state.lighting.chargeRadial(state.player.pos.x, state.player.pos.y, state.player.revealRadius, 0.5);
        // the core is a light source too — reveals its surroundings and any lurking monster
        state.lighting.chargeRadial(state.core.x, state.core.y, 2, 0.5);
        emitCandleLight(state);
        updateBalls(state, dt);
        updateMonsters(state, dt, rng);
        resolveCombat(state, dt);
        state.lighting.decay(dt, 0.33); // ~3s trail fade
        checkEndConditions(state);
      } else if (state.status === "won") {
        wonTimer += dt;
        if (wonTimer > 1) { state = nextLevel(state, rng); wonTimer = 0; }
      }
    },
    () => renderer.render(state, canvas.width, canvas.height),
  );
  loop.start();
})();
