import test from "node:test";
import assert from "node:assert/strict";
import { drawPhenomenon, KEY_FRAME, LOOP_SECONDS } from "./draw/phenomena-draw.ts";
import { PHENOMENA } from "./data/phenomena.ts";

/** A recording stand-in for CanvasRenderingContext2D (the real one needs a browser). */
function mockCtx() {
  const rects: Array<[number, number, number, number]> = [];
  const texts: string[] = [];
  const grad = { addColorStop() {} };
  const ctx: any = new Proxy(
    {},
    {
      get(_t, k: string) {
        if (k === "fillRect") return (x: number, y: number, w: number, h: number) => rects.push([x, y, w, h]);
        if (k === "fillText") return (t: string) => texts.push(t);
        if (k === "createRadialGradient" || k === "createLinearGradient") return () => grad;
        if (k === "measureText") return (t: string) => ({ width: t.length * 5.6 });
        return () => {};
      },
      set: () => true,
    },
  );
  return { ctx, rects, texts };
}

const frames = (id: Parameters<typeof drawPhenomenon>[0], u: number, w: number, h: number, n = 30, restart = true) => {
  const m = mockCtx();
  for (let f = 0; f < n; f++) {
    m.rects.length = 0;
    drawPhenomenon(id, { ctx: m.ctx, w, h, u, t: f / 60, dt: 1 / 60, restart: restart && f === 0 });
  }
  return m;
};
const particles = (m: ReturnType<typeof mockCtx>) => m.rects.filter((r) => r[2] === 2 && r[3] === 2);

test("every phenomenon draws without throwing, at the loop edges, key frame and on a small phone canvas", () => {
  for (const p of PHENOMENA) {
    for (const [w, h] of [[390, 300], [1000, 600]] as const) {
      for (const u of [0, 0.123, KEY_FRAME[p.id], 0.5, 0.999]) {
        assert.doesNotThrow(() => frames(p.id, u, w, h, 3), `${p.id} u=${u} ${w}x${h}`);
      }
    }
    assert.ok(KEY_FRAME[p.id] >= 0 && KEY_FRAME[p.id] < 1, p.id);
  }
  assert.ok(LOOP_SECONDS > 5);
});

test("solar cycle key frame is near sunspot maximum (reduced-motion users must see spots)", () => {
  assert.ok(KEY_FRAME.cycle > 0.15 && KEY_FRAME.cycle < 0.35, `${KEY_FRAME.cycle}`);
});

test("TDE: debris is drawn and stays on screen at every phase", () => {
  for (const u of [0.05, 0.3, 0.45, 0.62, 0.8, 0.95]) {
    const m = frames("tde", u, 560, 520, 60);
    const pts = particles(m);
    assert.ok(pts.length > 100, `u=${u}: only ${pts.length} particles drawn`);
    for (const [x, y] of pts) assert.ok(Number.isFinite(x) && Number.isFinite(y) && x > -15 && x < 575 && y > -15 && y < 520, `u=${u} particle off-screen at ${x},${y}`);
  }
});

test("TDE: paused (same u every frame) is stable, it does not keep evolving", () => {
  const a = frames("tde", 0.5, 560, 520, 10, true);
  const b = frames("tde", 0.5, 560, 520, 300, true);
  const pa = particles(a);
  const pb = particles(b);
  assert.ok(pa.length > 100, `expected debris to be drawn, got ${pa.length}`); // guard against a vacuous 0 == 0 pass
  assert.equal(pa.length, pb.length);
  for (let i = 0; i < pa.length; i++) {
    assert.ok(Math.abs(pa[i]![0] - pb[i]![0]) < 0.5 && Math.abs(pa[i]![1] - pb[i]![1]) < 0.5, `particle ${i} drifted while paused`);
  }
});

test("TDE: scrubbing backwards resets to the same picture as a fresh run", () => {
  const m = mockCtx();
  const step = (u: number, restart = false, n = 40) => {
    for (let f = 0; f < n; f++) {
      m.rects.length = 0;
      drawPhenomenon("tde", { ctx: m.ctx, w: 560, h: 520, u, t: f / 60, dt: 1 / 60, restart: restart && f === 0 });
    }
    return particles(m).map((r) => [r[0], r[1]]);
  };
  step(0.1, true);
  step(0.9);
  const back = step(0.3);
  const fresh = particles(frames("tde", 0.3, 560, 520, 40, true)).map((r) => [r[0], r[1]]);
  assert.equal(back.length, fresh.length);
  for (let i = 0; i < back.length; i++) assert.ok(Math.abs(back[i]![0]! - fresh[i]![0]!) < 0.5 && Math.abs(back[i]![1]! - fresh[i]![1]!) < 0.5, `particle ${i} differs after scrub back`);
});

test("captions wrap instead of overflowing a narrow canvas", () => {
  const m = frames("xrb", 0.3, 390, 560, 2);
  const caption = m.texts.filter((t) => t.includes("Cygnus") || t.includes("exaggerated"));
  assert.ok(caption.length >= 2, `expected a wrapped caption, got ${JSON.stringify(caption)}`);
  for (const t of m.texts) assert.ok(t.length * 5.6 <= 390 - 14, `line too wide for 390px: "${t}"`);
});
