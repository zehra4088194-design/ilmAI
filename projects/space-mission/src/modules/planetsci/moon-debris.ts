/** Numerical state for the existing schematic giant-impact illustration. */
export const DEBRIS_COUNT = 260;
const TICK = 1 / 180;
const hash = (i: number) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
export function createMoonDebris() {
  const x = new Float32Array(DEBRIS_COUNT), y = new Float32Array(DEBRIS_COUNT);
  const vx = new Float32Array(DEBRIS_COUNT), vy = new Float32Array(DEBRIS_COUNT);
  for (let i = 0; i < DEBRIS_COUNT; i++) {
    const a = hash(i) * Math.PI * 2, r = 1.2 + hash(i + 70) * 3.2;
    const v = 0.9 * Math.sqrt(1 / r) * (0.6 + hash(i + 140) * 0.9);
    x[i] = Math.cos(a) * r; y[i] = Math.sin(a) * r;
    vx[i] = -Math.sin(a) * v; vy[i] = Math.cos(a) * v;
  }
  return { x, y, vx, vy, time: 3, carry: 0 };
}
export type MoonDebris = ReturnType<typeof createMoonDebris>;
export function stepMoonDebris(s: MoonDebris, dt: number) {
  if (!(dt > 0) || !Number.isFinite(dt)) return;
  s.carry += dt;
  const steps = Math.floor(s.carry / TICK + 1e-10);
  s.carry = Math.max(0, s.carry - steps * TICK);
  for (let k = 0; k < steps; k++) {
    s.time += TICK;
    const ma = (s.time - 6) * 0.3 + 1, mx = Math.cos(ma) * 3.8, my = Math.sin(ma) * 3.8;
    for (let i = 0; i < DEBRIS_COUNT; i++) {
      const r2 = s.x[i] ** 2 + s.y[i] ** 2;
      if (r2 < 1) continue;
      const inv = 1 / (r2 * Math.sqrt(r2));
      s.vx[i] -= s.x[i] * inv * 0.03; s.vy[i] -= s.y[i] * inv * 0.03;
      // Existing artificial gathering force; this is a labelled toy, not SPH.
      if (s.time > 6 && r2 > 7) {
        const dx = mx - s.x[i], dy = my - s.y[i], d2 = dx * dx + dy * dy + 0.05;
        s.vx[i] = (s.vx[i] + dx / d2 * 0.0055) * 0.9995;
        s.vy[i] = (s.vy[i] + dy / d2 * 0.0055) * 0.9995;
      }
      s.x[i] += s.vx[i] * 0.03; s.y[i] += s.vy[i] * 0.03;
    }
  }
}
