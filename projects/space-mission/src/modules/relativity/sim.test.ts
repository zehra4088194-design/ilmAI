import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GMU, RelSim, FAR } from "./sim.ts";

const run = (s: RelSim, t: number, frame = 1 / 60) => { for (let x = 0; x < t; x += frame) s.step(frame); };

describe("RelSim dynamics", () => {
  it("circular orbit in the weak field stays circular and matches Kepler period", () => {
    const s = new RelSim(); s.rs1 = 0.002; s.reset("sun");
    const p = s.spawnCircular("planet", 12, 0)!;
    const T = 2 * Math.PI * Math.sqrt(12 ** 3 / GMU);
    run(s, T);
    assert.ok(Math.abs(Math.hypot(p.x, p.z) - 12) < 0.05, `r=${Math.hypot(p.x, p.z)}`);
    assert.ok(Math.abs(p.revs - 1) < 0.02, `revs=${p.revs}`);
  });
  it("perihelion precession per orbit matches 6 pi mu/(c^2 a (1-e^2)) (weak field, within 4%)", () => {
    const s = new RelSim(); s.rs1 = 0.02; s.reset("sun");
    const a = 14, e = 0.2056;
    const m = s.spawnMercury(a, e)!;
    run(s, 4.2 * 2 * Math.PI * Math.sqrt(a ** 3 / GMU));
    assert.ok(m.precN >= 3, `periapses ${m.precN}`);
    const meas = m.precSum / m.precN;
    const sim = (6 * Math.PI * GMU) / (s.c2 * a * (1 - e * e));
    assert.ok(Math.abs(meas - sim) / sim < 0.04, `measured ${meas} predicted ${sim}`);
    assert.ok(meas > 0, "prograde advance");
  });
  it("precession grows when relativity is exaggerated more", () => {
    const f = (rs1: number) => { const s = new RelSim(); s.rs1 = rs1; s.reset("sun"); const m = s.spawnMercury(14, 0.2056)!; run(s, 3.3 * 2 * Math.PI * Math.sqrt(14 ** 3 / GMU)); return m.precSum / Math.max(1, m.precN); };
    assert.ok(f(0.2) > 2.5 * f(0.05));
  });
  it("GR circular speed formula: circular orbit stays circular at 4 r_s around a hole, plunges inside 3 r_s", () => {
    const s = new RelSim(); s.rs1 = 0.2; s.reset("bh");
    const rs = s.rs1 * 6;
    const ok = s.spawnCircular("probe", 4 * rs, 0)!;
    const bad = s.spawnCircular("probe", 2 * rs, 0)!;
    run(s, 8);
    assert.ok(ok.alive && Math.abs(Math.hypot(ok.x, ok.z) - 4 * rs) < 0.1 * rs, `ok r=${Math.hypot(ok.x, ok.z) / rs}`);
    assert.ok(!bad.alive || Math.hypot(bad.x, bad.z) > 5 * rs, "unstable below ISCO: captured or flung out");
  });
  it("a body dropped at rest falls in and is captured by a hole / crashes into a star", () => {
    const s = new RelSim(); s.reset("bh");
    s.spawn("probe", 10, 0, 0, 0);
    run(s, 15);
    assert.equal(s.stats.captured, 1);
    const t = new RelSim(); t.reset("sun"); t.spawn("probe", 10, 0, 0, 0); run(t, 15);
    assert.equal(t.stats.crashed, 1);
  });
  it("energy: weak-field bound ellipse conserves Newtonian energy within 1%", () => {
    const s = new RelSim(); s.rs1 = 0.002; s.reset("sun");
    const m = s.spawnMercury(14, 0.3)!;
    const E = () => 0.5 * (m.vx ** 2 + m.vz ** 2) - GMU / Math.hypot(m.x, m.z);
    const e0 = E(); run(s, 40);
    assert.ok(Math.abs((E() - e0) / e0) < 0.01);
  });
  it("tidal disruption: a debris cloud falling into a hole is stretched along the radial direction", () => {
    const s = new RelSim(); s.rs1 = 0.2; s.reset("bh");
    s.spawnCloud(12, 0, 0, 1.0, 26, 0.5);
    const spread = () => { const c = s.bodies.filter((b) => b.kind === "cloud"); if (c.length < 5) return null; const rs = c.map((b) => Math.hypot(b.x, b.z)); return Math.max(...rs) - Math.min(...rs); };
    const before = spread()!;
    run(s, 3.5);
    const after = spread();
    assert.ok(after === null || after > 3 * before, `before ${before} after ${after}`);
  });
  it("clock rate: slower near a mass, ~1 far away; probe clock lags the far clock", () => {
    const s = new RelSim(); s.rs1 = 0.5; s.reset("bh");
    const near = s.spawnCircular("probe", 6 * s.rs1 * 6, 0)!;
    run(s, 2);
    assert.ok(near.rate < 1 && near.rate > 0.5, String(near.rate));
    assert.ok(near.tau < s.time);
  });
});

describe("fabric geometry", () => {
  it("dent is deepest at the body, zero at/after FAR, deeper for heavier masses, additive", () => {
    const s = new RelSim(); s.reset("sun");
    const y0 = s.surfaceY(0, 0), y5 = s.surfaceY(5, 0), y30 = s.surfaceY(30, 0);
    assert.ok(y0 < y5 && y5 < y30 && y30 < 0 && s.surfaceY(FAR + 1, 0) === 0);
    const h = new RelSim(); h.reset("bh");
    assert.ok(h.surfaceY(0, 0) < s.surfaceY(0, 0), "black hole funnel deeper than a star");
    const two = new RelSim(); two.reset("sun"); two.spawn("star", 10, 0, 0, 0, 1);
    assert.ok(two.surfaceY(5, 0) < s.surfaceY(5, 0));
  });
  it("Flamm paraboloid: depth difference between r1 and r2 equals 2 sqrt(rs)(sqrt(r2-rs)-sqrt(r1-rs)) * exaggeration", () => {
    const s = new RelSim(); s.rs1 = 0.5; s.dentExag = 1; s.reset("bh");
    const rs = 3, b = s.bodies[0];
    const d = s.dentDepth(b, 6) - s.dentDepth(b, 12);
    const expect = 2 * Math.sqrt(rs) * (Math.sqrt(12 - rs) - Math.sqrt(6 - rs));
    assert.ok(Math.abs(d - expect) < 1e-9, `${d} vs ${expect}`);
  });
  it("exaggeration readout is huge and scales with rs1", () => {
    const s = new RelSim(); s.rs1 = 0.2; const e1 = s.exaggeration; s.rs1 = 0.4;
    assert.ok(e1 > 1e4 && Math.abs(s.exaggeration / e1 - 2) < 1e-9);
  });
});

describe("gravitational-wave merger", () => {
  it("two holes inspiral, merge once, leave one remnant with ~5% less mass, and the fabric ripples", () => {
    const s = new RelSim(); s.startMerger(8, 6, 12);
    let maxRipple = 0;
    for (let i = 0; i < 60 * 14; i++) { s.step(1 / 60); maxRipple = Math.max(maxRipple, Math.abs(s.gwHeight(10, 0)), Math.abs(s.gwHeight(0, 10))); }
    assert.ok(s.stats.mergerDone && s.merger!.merged);
    const holes = s.bodies.filter((b) => b.kind === "hole");
    assert.equal(holes.length, 1);
    assert.ok(Math.abs(holes[0].m - 14 * 0.952) < 1e-9);
    assert.ok(maxRipple > 0.05, `ripple ${maxRipple}`);
    assert.equal(s.stats.merges, 1);
  });
  it("separation shrinks monotonically and the orbital frequency rises (chirp)", () => {
    const s = new RelSim(); s.startMerger(8, 6, 14);
    let last = s.merger!.a, lastPh = s.merger!.phase, lastW = 0, ok = true;
    for (let i = 0; i < 600 && !s.merger!.merged; i++) {
      s.step(1 / 60);
      const m = s.merger!;
      if (m.a > last + 1e-9) ok = false;
      const w = m.phase - lastPh;
      if (i > 5 && w < lastW - 1e-6 && !m.merged) ok = false;
      lastW = w; lastPh = m.phase; last = m.a;
    }
    assert.ok(ok);
  });
});
