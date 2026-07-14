export class LightingSystem {
  private energy: Float32Array;
  constructor(public cols: number, public rows: number) {
    this.energy = new Float32Array(cols * rows);
  }

  private inBounds(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.cols && y < this.rows;
  }

  charge(x: number, y: number, amount = 1) {
    if (!this.inBounds(x, y)) return;
    const i = y * this.cols + x;
    this.energy[i] = Math.min(1, this.energy[i] + amount);
  }

  chargeRadial(cx: number, cy: number, radius: number, intensity = 1) {
    const r = Math.ceil(radius);
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const x = cx + dx, y = cy + dy;
        if (!this.inBounds(x, y)) continue;
        const dist = Math.hypot(dx, dy);
        if (dist > radius) continue;
        const falloff = (1 - dist / radius) * intensity;
        if (falloff > 0) this.charge(x, y, falloff);
      }
  }

  get(x: number, y: number) {
    if (!this.inBounds(x, y)) return 0;
    return this.energy[y * this.cols + x];
  }

  decay(dt: number, rate: number) {
    const d = rate * dt;
    for (let i = 0; i < this.energy.length; i++) {
      this.energy[i] = Math.max(0, this.energy[i] - d);
    }
  }

  isLit(x: number, y: number, threshold = 0.05) {
    return this.get(x, y) >= threshold;
  }
}
