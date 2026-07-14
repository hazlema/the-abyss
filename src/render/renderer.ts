import { gridToScreen, TILE_W, TILE_H } from "../core/iso";
import type { GameState } from "../state/state";
import type { Vec2 } from "../core/types";
import { SpriteBank } from "./sprites";

const PALETTE = {
  floor: [30, 120, 140] as const,   // teal
  wall: [90, 200, 220] as const,    // cyan edge
  core: [180, 120, 255] as const,   // violet
  player: [120, 255, 230] as const,
  monster: [255, 80, 140] as const,
  ball: [140, 240, 255] as const,
  pickup: [255, 220, 120] as const,
  candle: [255, 180, 90] as const,
};

export class Renderer {
  constructor(private ctx: CanvasRenderingContext2D, private sprites = new SpriteBank()) {}

  private sprite(name: string, g: Vec2, toScreen: (g: Vec2) => Vec2, size: number) {
    const img = this.sprites.get(name);
    if (!img) return false;
    const s = toScreen(g);
    this.ctx.save();
    // "screen" blend: black pixels contribute nothing, so sprites generated on a
    // black background composite cleanly even without a real alpha channel —
    // and glowing sprites additively brighten the scene, which fits the aesthetic.
    this.ctx.globalCompositeOperation = "screen";
    this.ctx.drawImage(img, s.x - size / 2, s.y - size / 2, size, size);
    this.ctx.restore();
    return true;
  }

  private diamond(sx: number, sy: number) {
    const c = this.ctx;
    c.beginPath();
    c.moveTo(sx, sy - TILE_H / 2);
    c.lineTo(sx + TILE_W / 2, sy);
    c.lineTo(sx, sy + TILE_H / 2);
    c.lineTo(sx - TILE_W / 2, sy);
    c.closePath();
  }

  render(state: GameState, canvasW: number, canvasH: number) {
    const c = this.ctx;
    c.fillStyle = "#05070f";
    c.fillRect(0, 0, canvasW, canvasH);

    const playerScreen = gridToScreen(state.player.pos);
    const camX = canvasW / 2 - playerScreen.x;
    const camY = canvasH / 2 - playerScreen.y;
    const toScreen = (g: Vec2) => {
      const s = gridToScreen(g);
      return { x: s.x + camX, y: s.y + camY };
    };

    const tiles: { x: number; y: number }[] = [];
    for (let y = 0; y < state.maze.rows; y++)
      for (let x = 0; x < state.maze.cols; x++) tiles.push({ x, y });
    tiles.sort((a, b) => a.x + a.y - (b.x + b.y));

    // floors + walls
    for (const t of tiles) {
      const e = state.lighting.get(t.x, t.y);
      if (e < 0.05) continue;
      const s = toScreen(t);
      const [r, g, b] = PALETTE.floor;
      c.fillStyle = `rgba(${r},${g},${b},${0.15 + e * 0.5})`;
      this.diamond(s.x, s.y);
      c.fill();

      const cell = state.maze.at(t.x, t.y);
      const [wr, wg, wb] = PALETTE.wall;
      c.strokeStyle = `rgba(${wr},${wg},${wb},${e})`;
      c.lineWidth = 2;
      const drawEdge = (a: Vec2, bb: Vec2) => { c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(bb.x, bb.y); c.stroke(); };
      const top = { x: s.x, y: s.y - TILE_H / 2 };
      const right = { x: s.x + TILE_W / 2, y: s.y };
      const bottom = { x: s.x, y: s.y + TILE_H / 2 };
      const left = { x: s.x - TILE_W / 2, y: s.y };
      if (cell.walls.N) drawEdge(top, right);
      if (cell.walls.E) drawEdge(right, bottom);
      if (cell.walls.S) drawEdge(bottom, left);
      if (cell.walls.W) drawEdge(left, top);
    }

    // glow helper
    const blob = (g: Vec2, rgb: readonly number[], radius: number, alpha: number) => {
      const s = toScreen(g);
      c.save();
      c.globalCompositeOperation = "lighter";
      c.shadowBlur = radius;
      c.shadowColor = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
      c.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;
      c.beginPath();
      c.arc(s.x, s.y, radius * 0.4, 0, Math.PI * 2);
      c.fill();
      c.restore();
    };

    // core always faintly visible
    const drewCore = this.sprite("core", state.core, toScreen, TILE_W);
    blob(state.core, PALETTE.core, 40, drewCore ? 0.6 : 0.9);
    for (const p of state.pickups) if (state.lighting.isLit(p.pos.x, p.pos.y)) {
      const drewPickup = this.sprite("pickup", p.pos, toScreen, Math.round(TILE_W * 0.6));
      blob(p.pos, PALETTE.pickup, 20, drewPickup ? 0.6 : 0.9);
    }
    for (const cd of state.candles) {
      const drewCandle = this.sprite("candle", cd.pos, toScreen, Math.round(TILE_W * 0.6));
      blob(cd.pos, PALETTE.candle, 26, drewCandle ? 0.6 : 0.9);
    }
    for (const m of state.monsters) if (state.lighting.isLit(m.pos.x, m.pos.y)) {
      const drewMonster = this.sprite("monster", m.pos, toScreen, TILE_W);
      blob(m.pos, PALETTE.monster, 24, drewMonster ? 0.6 : 0.95);
    }
    for (const b of state.balls) blob(b.pos, PALETTE.ball, 18, 1);
    const drewPlayer = this.sprite("player", state.player.pos, toScreen, TILE_W);
    blob(state.player.pos, PALETTE.player, 28, drewPlayer ? 0.6 : 1);

    // HUD
    c.fillStyle = "#cfe8ff";
    c.font = "16px monospace";
    c.fillText(
      `LEVEL ${state.level}   HP ${Math.round(state.player.health)}   AMMO ${state.player.ammo}   CANDLES ${state.player.candles}`,
      16, 24,
    );
    if (state.status === "won") c.fillText("CORE REACHED — descending...", 16, 48);
    if (state.status === "dead") c.fillText(`YOU DIED at depth ${state.level}. Press R to restart.`, 16, 48);
  }
}
