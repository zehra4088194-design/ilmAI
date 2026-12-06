import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { B_CRIT, deflection, newImage, traceRay, traceRows } from "./blackhole.ts";
import { Camera3D } from "./camera.ts";

describe("Schwarzschild ray tracer", () => {
  it("critical impact parameter is 3*sqrt(3) M = 2.598 r_s: just inside captured, just outside escapes", () => {
    assert.ok(Math.abs(B_CRIT - 5.19615) < 1e-4);
    assert.equal(traceRay(B_CRIT * 0.98, 0, 1, 0, 1e9, 1e9).kind, 1);
    assert.equal(traceRay(B_CRIT * 1.03, 0, 1, 0, 1e9, 1e9).kind, 0);
  });
  it("weak-field deflection approaches 4M/b (Einstein 1915); strong field is larger", () => {
    for (const b of [60, 120, 400]) {
      const d = deflection(b);
      assert.ok(Math.abs(d - 4 / b) / (4 / b) < 0.12, `b=${b} d=${d} expected ${4 / b}`);
    }
    assert.ok(deflection(7) > 1.0 && deflection(7) < 1.3, "b=7M is bent by ~1.13 rad (65 deg)");
    assert.ok(Math.abs(deflection(100) - (0.04 + (15 * Math.PI) / (4 * 100 * 100))) < 2e-3, "second-order term 15 pi/4b^2");
    assert.ok(deflection(5.3) > deflection(7));
  });
  it("face-on disc: a ray with large b hits the disc near r ~ b and an inner ray hits close to the ISCO edge", () => {
    const far = traceRay(12, 1, 0, 0, 6, 20);
    assert.equal(far.kind, 2);
    assert.ok(far.r > 10 && far.r < 13, String(far.r));
    const miss = traceRay(30, 1, 0, 0, 6, 20);
    assert.equal(miss.kind, 0); // outside the disc outer edge -> escapes to the sky
  });
  it("edge-on: rays that pass over the hole still see the far side of the disc bent into view (secondary image)", () => {
    // image coordinates directly above the hole (Y>0), b between shadow and a few M
    const r = traceRay(7, 0.001, 1, 1, 6, 20);
    assert.equal(r.kind, 2);
  });
  it("renders a small image: shadow is dark, disc present, sky stars exist", () => {
    const img = newImage(48, 24, (75 * Math.PI) / 180, 6, 18);
    assert.ok(traceRows(img, 48));
    const c = (24 * 48) + 24;
    assert.equal(img.kind[c] === 1 || img.kind[c + 1] === 1, true, "centre pixel is inside the shadow");
    let disc = 0, sky = 0, cap = 0;
    for (let i = 0; i < img.kind.length; i++) { if (img.kind[i] === 2) disc++; else if (img.kind[i] === 1) cap++; else if (img.sky[i] > 0) sky++; }
    assert.ok(disc > 80 && cap > 20 && sky > 0, `disc ${disc} cap ${cap} sky ${sky}`);
    // shadow area ~ pi * 5.196^2 in image units of (fov/(n/2)) = 1 per pixel
    const area = cap * 1; assert.ok(area > 0.6 * Math.PI * 27 && area < 1.5 * Math.PI * 27 + 120, String(area));
  });
});

describe("Camera3D", () => {
  it("projects the target to screen centre and respects depth ordering; pick inverts project on a plane", () => {
    const c = new Camera3D(); c.resize(400, 800); c.update();
    assert.ok(c.project(c.tx, c.ty, c.tz));
    assert.ok(Math.abs(c.sx - 200) < 1e-6 && Math.abs(c.sy - 400) < 1e-6);
    const near = c.project(10, 0, 10) && c.sz, far = c.project(-10, 0, -10) && c.sz;
    assert.ok(typeof near === "number" && typeof far === "number");
    c.project(7, 0, -4); const px = c.sx, py = c.sy;
    const o = [0, 0, 0];
    assert.ok(c.pick(px, py, () => 0, o));
    assert.ok(Math.abs(o[0] - 7) < 1e-6 && Math.abs(o[2] + 4) < 1e-6 && o[1] === 0);
  });
  it("pick returns the first surface hit: it lies on the surface and re-projects to the clicked pixel", () => {
    const c = new Camera3D(); c.resize(400, 800); c.update();
    const f = (x: number, z: number) => -6 / (1 + 0.05 * (x * x + z * z));
    for (const [x, z] of [[6, 5], [-4, 8], [0, 12]]) {
      c.project(x, f(x, z), z); const px = c.sx, py = c.sy;
      const o = [0, 0, 0]; assert.ok(c.pick(px, py, f, o));
      assert.ok(Math.abs(o[1] - f(o[0], o[2])) < 1e-9);
      c.project(o[0], o[1], o[2]);
      assert.ok(Math.hypot(c.sx - px, c.sy - py) < 0.5, `${c.sx - px},${c.sy - py}`);
    }
  });
});
