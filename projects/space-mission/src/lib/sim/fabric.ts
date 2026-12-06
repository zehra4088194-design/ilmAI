// Spacetime fabric: an optional "rubber sheet" under the sandbox. Mass bends the grid; merges and supernovae send ripples
// (a loose picture of gravitational waves). It is a teaching picture, not a field solution: depth is exaggerated and 2D.
import type { Body } from "./engine";

export type Ripple = { x: number; y: number; t: number; amp: number };
export const fabricState: { on: boolean; ripples: Ripple[] } = { on: false, ripples: [] };

export function setFabric(on: boolean): void {
  fabricState.on = on;
  if (!on) fabricState.ripples.length = 0;
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("apsis:fabric-changed", { detail: { on } }));
}
export const addRipple = (x: number, y: number, mass: number): void => {
  if (!fabricState.on) return;
  fabricState.ripples.push({ x, y, t: 0, amp: Math.min(1, 0.25 + Math.sqrt(mass) / 500) });
  if (fabricState.ripples.length > 8) fabricState.ripples.shift();
};

/** Advance ripple clocks (call once per frame with real dt). */
export function stepFabric(dt: number): void {
  for (const r of fabricState.ripples) r.t += dt;
  fabricState.ripples = fabricState.ripples.filter((r) => r.t < 5);
}

type ToScreen = (x: number, y: number) => { x: number; y: number };

export function drawFabric(ctx: CanvasRenderingContext2D, w: number, h: number, zoom: number, bodies: Body[], toScreen: ToScreen): void {
  const step = w < 600 ? 34 : 40;
  const cols = Math.ceil(w / step) + 2;
  const rows = Math.ceil(h / step) + 2;
  const wells = bodies
    .filter((b) => b.mass > 30)
    .map((b) => {
      const p = toScreen(b.x, b.y);
      return { x: p.x, y: p.y, k: 11 * Math.sqrt(b.mass) * Math.min(1.6, Math.max(0.5, zoom)), soft: 26 + Math.sqrt(b.mass) * 0.12 * zoom };
    });
  const waves = fabricState.ripples.map((r) => {
    const p = toScreen(r.x, r.y);
    return { x: p.x, y: p.y, front: r.t * 340, amp: r.amp * 16 * Math.max(0, 1 - r.t / 5) };
  });
  const px = new Float32Array(cols * rows);
  const py = new Float32Array(cols * rows);
  const depth = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      let x = (i - 1) * step;
      let y = (j - 1) * step;
      let d = 0;
      for (const m of wells) {
        const dx = m.x - x;
        const dy = m.y - y;
        const r2 = dx * dx + dy * dy;
        const r = Math.sqrt(r2) || 1;
        const pull = Math.min(r * 0.82, (m.k * r) / (r2 + m.soft * m.soft)); // never pass through the mass
        x += (dx / r) * pull;
        y += (dy / r) * pull;
        d += pull / (r + 1);
      }
      for (const wv of waves) {
        const dx = x - wv.x;
        const dy = y - wv.y;
        const r = Math.sqrt(dx * dx + dy * dy) || 1;
        const s = Math.sin((r - wv.front) * 0.045) * Math.exp(-Math.abs(r - wv.front) / 90) * wv.amp;
        x += (dx / r) * s;
        y += (dy / r) * s;
      }
      const k = j * cols + i;
      px[k] = x;
      py[k] = y;
      depth[k] = d;
    }
  }
  ctx.save();
  ctx.lineWidth = 1;
  const stroke = (a: number, b: number) => {
    const dd = Math.min(1, (depth[a]! + depth[b]!) * 0.9);
    ctx.strokeStyle = `rgba(${Math.round(90 + 150 * dd)},${Math.round(190 - 60 * dd)},${Math.round(230 - 90 * dd)},${(0.16 + 0.5 * dd).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(px[a]!, py[a]!);
    ctx.lineTo(px[b]!, py[b]!);
    ctx.stroke();
  };
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols - 1; i++) stroke(j * cols + i, j * cols + i + 1);
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols; i++) stroke(j * cols + i, (j + 1) * cols + i);
  ctx.restore();
}
