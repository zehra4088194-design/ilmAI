import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ARM_B, GALACTIC_YEAR_MYR, LY_PER_KMS_MYR, R_SUN } from "./constants.ts";
import { Camera, formatLength, scaleBar } from "./camera.ts";
import { ClusterSim, orbitsCompleted, predictPath } from "./cluster.ts";
import { GALAXY_CODEX } from "./codex.ts";
import { MISSIONS, orbitProgress, orionProgress } from "./missions.ts";
import { OBJECTS, fromGalactic } from "./objects.ts";
import { accel, circularSpeedKms, periodMyr } from "./potential.ts";
import { S2, s2At, solveKepler } from "./s2.ts";
import { StarFormation, envelope } from "./starformation.ts";
import { ARMS, armAngle, armRadiusAt, generateGalaxy, nearestArm } from "./structure.ts";

describe("rotation curve", () => {
  it("is ~220 km/s at the Sun and roughly flat with dark matter", () => {
    const v = circularSpeedKms(R_SUN, true);
    assert.ok(v > 210 && v < 235, `v=${v}`);
    for (const r of [12000, 20000, 40000, 55000]) {
      const vr = circularSpeedKms(r, true);
      assert.ok(Math.abs(vr - v) < 30, `r=${r} v=${vr}`);
    }
  });
  it("falls off without the halo (Keplerian-like)", () => {
    assert.ok(circularSpeedKms(50000, false) < 0.65 * circularSpeedKms(50000, true));
    assert.ok(circularSpeedKms(50000, false) < circularSpeedKms(10000, false));
  });
  it("gives a galactic year close to 225 Myr", () => {
    const p = periodMyr(R_SUN, true);
    assert.ok(Math.abs(p - GALACTIC_YEAR_MYR) < 15, `p=${p}`);
  });
  it("accelerations point inward", () => {
    const a = [0, 0, 0];
    accel(20000, 0, 0, true, a);
    assert.ok(a[0] < 0 && Math.abs(a[1]) < 1e-12);
    accel(0, 0, 3000, true, a);
    assert.ok(a[2] < 0);
  });
});

describe("spiral structure", () => {
  it("has four arms 90 degrees apart and the Sun between Sagittarius and Perseus", () => {
    const sunAng = -Math.PI / 2;
    const radii = ARMS.map((a) => ({ id: a.id, r: armRadiusAt(a.j, sunAng, R_SUN) })).sort(
      (a, b) => a.r - b.r,
    );
    assert.deepEqual(
      radii.map((x) => x.id),
      ["scutum-centaurus", "sagittarius", "perseus", "outer"],
    );
    const sgr = radii.find((x) => x.id === "sagittarius")!.r;
    const per = radii.find((x) => x.id === "perseus")!.r;
    assert.ok(sgr < R_SUN && R_SUN < per);
    assert.ok(Math.abs(sgr - 22000) < 400);
    assert.ok(per - R_SUN > 4000 && per - R_SUN < 8000);
  });
  it("arms trail: angle increases outward", () => {
    assert.ok(armAngle(1, 30000) > armAngle(1, 15000));
    assert.ok(Math.abs(armAngle(1, 30000) - armAngle(1, 15000) - Math.log(2) / ARM_B) < 1e-9);
  });
  it("nearestArm returns the arm index and offset", () => {
    const u = armAngle(1, 30000) - armAngle(0, 30000);
    assert.ok(Math.abs(u + Math.PI / 2) < 1e-9);
    const r = nearestArm(armAngle(1, 30000) - armAngle(0, 30000) + 0.1);
    assert.equal(r.j, 1);
    assert.ok(Math.abs(r.d - 0.1) < 1e-9);
  });
  it("generates a deterministic galaxy with thousands of stars", () => {
    const a = generateGalaxy(3);
    const b = generateGalaxy(3);
    assert.ok(a.n > 20000);
    assert.equal(a.n, b.n);
    assert.equal(a.x[100], b.x[100]);
    assert.equal(a.segments[a.segments.length - 1].end, a.n);
    assert.ok(a.hii.length > 0 && a.open.length > 0 && a.globular.length > 0);
  });
});

describe("coordinates and objects", () => {
  it("places the Sun and the centre correctly", () => {
    const c = fromGalactic(0, 0, R_SUN);
    assert.ok(Math.hypot(c.x, c.y) < 1e-6);
    const o = fromGalactic(180, 0, 1000);
    assert.ok(Math.abs(o.y - (-R_SUN - 1000)) < 1e-6);
  });
  it("puts known objects at the right distance from the Sun", () => {
    for (const o of OBJECTS) {
      if (o.distSun === 0 || o.id === "galaxy:sgr-a-star" || o.id === "galaxy:s2-star") continue;
      const d = Math.hypot(o.x, o.y + R_SUN, o.z);
      assert.ok(Math.abs(d - o.distSun) / o.distSun < 1e-6, o.id);
    }
  });
  it("every object has a codex entry and ids are unique and prefixed", () => {
    const ids = new Set<string>();
    for (const e of GALAXY_CODEX) {
      assert.ok(e.id.startsWith("galaxy:"), e.id);
      assert.ok(!ids.has(e.id), "dup " + e.id);
      ids.add(e.id);
      assert.ok(e.body.length > 40);
    }
    for (const o of OBJECTS) assert.ok(ids.has(o.id), "missing codex for " + o.id);
    for (const m of MISSIONS) assert.ok(m.id.startsWith("galaxy:"));
  });
});

describe("camera", () => {
  it("round-trips plane points through project / unproject", () => {
    const cam = new Camera();
    cam.W = 390;
    cam.H = 844;
    cam.cx = 1234;
    cam.cy = -5678;
    cam.k = 0.01;
    cam.yaw = 0.7;
    cam.tilt = 0.9;
    const s = [0, 0];
    const w = [0, 0];
    cam.project(2000, -9000, 0, s);
    assert.ok(cam.unprojectPlane(s[0], s[1], w));
    assert.ok(Math.abs(w[0] - 2000) < 1e-6 && Math.abs(w[1] + 9000) < 1e-6);
    cam.tilt = 1.5;
    assert.equal(cam.unprojectPlane(10, 10, w), false);
  });
  it("zoomAt keeps the point under the cursor fixed and clamps", () => {
    const cam = new Camera();
    cam.W = 800;
    cam.H = 600;
    cam.k = 0.01;
    const before = [0, 0];
    cam.unprojectPlane(600, 200, before);
    cam.zoomAt(600, 200, 3);
    const after = [0, 0];
    cam.unprojectPlane(600, 200, after);
    assert.ok(Math.abs(before[0] - after[0]) < 1e-6);
    cam.zoomAt(400, 300, 1e12);
    assert.ok(cam.k <= 90000);
    cam.zoomAt(400, 300, 1e-12);
    assert.ok(cam.k >= cam.kMin() - 1e-12);
  });
  it("scale bar picks round numbers and units", () => {
    assert.equal(scaleBar(0.01, 100).ly, 10000);
    assert.equal(formatLength(26000), "26,000 ly");
    assert.equal(formatLength(0.5), "183 light-days");
    assert.equal(formatLength(0.001), "63.2 AU");
    const sb = scaleBar(0.0025, 100);
    assert.ok(sb.px > 60 && sb.px < 160);
  });
});

describe("S2", () => {
  it("matches published orbit elements", () => {
    assert.ok(Math.abs(S2.periAU - 120) < 6, `peri=${S2.periAU}`);
    assert.ok(Math.abs(S2.periSpeedKms - 7700) < 250, `v=${S2.periSpeedKms}`);
    assert.ok(S2.aAU > 1000 && S2.aAU < 1070);
    const peri = s2At(0);
    assert.ok(Math.abs(peri.rAU - S2.periAU) < 0.5);
    const apo = s2At(S2.periodYr / 2);
    assert.ok(Math.abs(apo.rAU - S2.aAU * (1 + S2.e)) < 0.5);
    const back = s2At(S2.periodYr);
    assert.ok(Math.abs(back.x - peri.x) < 1e-12);
  });
  it("solves Kepler's equation", () => {
    for (const e of [0.1, 0.5, 0.88, 0.97]) {
      for (const M of [0.1, 1, 3, 5.5]) {
        const E = solveKepler(M, e);
        assert.ok(Math.abs(E - e * Math.sin(E) - M) < 1e-9);
      }
    }
  });
});

describe("clusters", () => {
  it("a cluster launched at circular speed orbits the centre and stays bound", () => {
    const sim = new ClusterSim();
    const r = 6000;
    const v = circularSpeedKms(r, true) * LY_PER_KMS_MYR;
    const c = sim.launch(r, 0, 0, 0, v, 0, "open");
    for (let i = 0; i < 400; i++) sim.step(0.5, true);
    assert.ok(orbitsCompleted(c) > 1, `orbits=${orbitsCompleted(c)}`);
    assert.ok(c.rMax < 9000, `rMax=${c.rMax}`);
  });
  it("a fast cluster escapes the disc region", () => {
    const sim = new ClusterSim();
    const c = sim.launch(26000, 0, 0, 0, 900 * LY_PER_KMS_MYR, 0, "globular");
    for (let i = 0; i < 400; i++) sim.step(1, true);
    assert.ok(c.rMax > 60000);
  });
  it("caps live clusters and predicts a path", () => {
    const sim = new ClusterSim();
    for (let i = 0; i < 12; i++) sim.launch(20000, 0, 0, 0, 500, 0, "open");
    assert.equal(sim.clusters.length, sim.max);
    const p = predictPath(20000, 0, 0, 0, 600, 0, true);
    assert.ok(p.length > 60);
  });
  it("orbit mission needs a tight full lap", () => {
    assert.equal(orbitProgress(2 * Math.PI, 9000).done, true);
    assert.equal(orbitProgress(2 * Math.PI, 30000).done, false);
    assert.ok(orbitProgress(Math.PI, 9000).progress > 0.4);
  });
});

describe("star formation", () => {
  it("a density wave ignites regions on the arms and they fade", () => {
    const sf = new StarFormation();
    sf.trigger(8000);
    for (let i = 0; i < 300; i++) sf.step(0.5);
    assert.ok(sf.formed > 40, `formed=${sf.formed}`);
    assert.ok(sf.starsBorn > sf.formed * 10);
    assert.equal(sf.waves.length, 0); // swept off the disc
    assert.equal(envelope(100, 50), 0);
    assert.ok(envelope(10, 50) > 0.5);
  });
});

describe("missions", () => {
  it("orion visit needs zoom and position", () => {
    assert.equal(orionProgress(20, 10).done, true);
    assert.equal(orionProgress(20000, 10).done, false);
    assert.equal(orionProgress(10, 5000).done, false);
    assert.ok(orionProgress(200, 100).progress > orionProgress(20000, 5000).progress);
  });
});
