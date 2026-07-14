import { DIR_DELTA } from "../core/types";
import { BALL_DAMAGE, MONSTER_TOUCH_DAMAGE, type GameState, type Ball } from "../state/state";

export const BALL_SPEED = 6;
export const BALL_ENERGY = 3;
const HIT_RADIUS = 0.5;
const TOUCH_COOLDOWN = 0.5;

// per-monster damage cooldown, keyed by monster id
const touchTimers = new Map<number, number>();

export function spawnBall(state: GameState): boolean {
  const p = state.player;
  if (p.ammo <= 0) return false;
  p.ammo--;
  const d = DIR_DELTA[p.facing];
  const ball: Ball = {
    pos: { x: p.pos.x, y: p.pos.y },
    vel: { x: d.x * BALL_SPEED, y: d.y * BALL_SPEED },
    energy: BALL_ENERGY,
    bouncesLeft: p.ballBounces,
  };
  state.balls.push(ball);
  return true;
}

export function updateBalls(state: GameState, dt: number): void {
  const { maze, lighting } = state;
  for (const b of state.balls) {
    // integrate X then handle wall reflection at tile boundary
    const cx = Math.round(b.pos.x), cy = Math.round(b.pos.y);
    b.pos.x += b.vel.x * dt;
    b.pos.y += b.vel.y * dt;

    const nx = Math.round(b.pos.x), ny = Math.round(b.pos.y);
    // X reflection
    if (nx !== cx) {
      const dir = nx > cx ? "E" : "W";
      if (maze.at(cx, cy).walls[dir] || nx < 0 || nx >= maze.cols) {
        b.pos.x = cx;
        b.vel.x = -b.vel.x;
        b.bouncesLeft--;
      }
    }
    // Y reflection
    if (ny !== cy) {
      const dir = ny > cy ? "S" : "N";
      if (maze.at(cx, cy).walls[dir] || ny < 0 || ny >= maze.rows) {
        b.pos.y = cy;
        b.vel.y = -b.vel.y;
        b.bouncesLeft--;
      }
    }

    b.energy -= dt;
    lighting.charge(Math.round(b.pos.x), Math.round(b.pos.y), 0.6);
  }
  state.balls = state.balls.filter((b) => b.energy > 0 && b.bouncesLeft >= 0);
}

export function resolveCombat(state: GameState, dt: number): void {
  // ball vs monster
  const consumed = new Set<Ball>();
  for (const b of state.balls) {
    for (const m of state.monsters) {
      if (Math.hypot(b.pos.x - m.pos.x, b.pos.y - m.pos.y) <= HIT_RADIUS) {
        m.hp -= BALL_DAMAGE;
        consumed.add(b);
        break;
      }
    }
  }
  state.balls = state.balls.filter((b) => !consumed.has(b));
  state.monsters = state.monsters.filter((m) => m.hp > 0);

  // monster vs player (with cooldown)
  for (const [id, t] of touchTimers) touchTimers.set(id, t - dt);
  for (const m of state.monsters) {
    const onTile = m.pos.x === state.player.pos.x && m.pos.y === state.player.pos.y;
    const cd = touchTimers.get(m.id) ?? 0;
    if (onTile && cd <= 0) {
      state.player.health = Math.max(0, state.player.health - MONSTER_TOUCH_DAMAGE);
      touchTimers.set(m.id, TOUCH_COOLDOWN);
    }
  }
}

export function resetCombatTimers(): void { touchTimers.clear(); }
