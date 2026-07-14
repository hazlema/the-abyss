import { PLAYER_MAX_HEALTH, type GameState } from "../state/state";

const CANDLE_RADIUS = 2.5;

export function collectPickups(state: GameState): void {
  const p = state.player;
  const remaining = [];
  for (const pk of state.pickups) {
    if (pk.pos.x === p.pos.x && pk.pos.y === p.pos.y) {
      switch (pk.kind) {
        case "ammo": p.ammo += 3; break;
        case "candle": p.candles += 2; break;
        case "health": p.health = Math.min(PLAYER_MAX_HEALTH, p.health + 30); break;
        case "flashlight": p.revealRadius += 1; break;
        case "bounce": p.ballBounces += 2; break;
      }
    } else {
      remaining.push(pk);
    }
  }
  state.pickups = remaining;
}

export function dropCandle(state: GameState): boolean {
  if (state.player.candles <= 0) return false;
  state.player.candles--;
  state.candles.push({ pos: { ...state.player.pos } });
  return true;
}

export function emitCandleLight(state: GameState): void {
  for (const c of state.candles) {
    state.lighting.chargeRadial(c.pos.x, c.pos.y, CANDLE_RADIUS, 0.8);
  }
}
