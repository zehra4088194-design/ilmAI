import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as P from "./physics.ts";
import { ENTRIES } from "./entries.ts";
import { codex } from "./codex.ts";
import { CLAIMS, DM_CANDIDATES, DM_SCENARIOS } from "./data.ts";
import { HAWKING_STAGES, gradeDmScenario, gradeSpot, hawkingMission } from "./missions.ts";
import { SPECULATIVE_BADGE, STATUS_LABEL } from "./status.ts";

const near = (a: number, b: number, rel = 0.02) => assert.ok(Math.abs(a - b) <= Math.abs(b) * rel, `${a} not within ${rel * 100}% of ${b}`);

describe("black-hole thermodynamics", () => {
  it("solar-mass hole: T ≈ 6.17e-8 K, lifetime ≈ 2e67 yr, entropy ≈ 1.05e77 k_B, r_s ≈ 2.95 km", () => {
    near(P.hawkingTemperature(P.M_SUN), 6.17e-8, 0.01);
    near(P.evaporationTime(P.M_SUN) / P.YEAR, 2.1e67, 0.05);
    near(P.bhEntropyOverKB(P.M_SUN), 1.05e77, 0.02);
    near(P.schwarzschildRadius(P.M_SUN), 2953, 0.01);
  });
  it("T ∝ 1/M and tau ∝ M^3", () => {
    near(P.hawkingTemperature(1e10) / P.hawkingTemperature(2e10), 2, 1e-9);
    near(P.evaporationTime(2e10) / P.evaporationTime(1e10), 8, 1e-9);
  });
  it("~1.7e11 kg lives about the age of the universe; inverse is consistent", () => {
    const m = P.maxMassForLifetime(P.AGE_UNIVERSE_S);
    near(m, 1.7e11, 0.05);
    near(P.evaporationTime(m), P.AGE_UNIVERSE_S, 1e-9);
  });
  it("CMB crossover mass ≈ 4.5e22 kg", () => near(P.cmbCrossoverMass(), 4.5e22, 0.02));
  it("M(t) shrinks monotonically to 0 and the last 1% sheds ~78% of mass", () => {
    const m0 = 1e11;
    const tau = P.evaporationTime(m0);
    assert.equal(P.massAtTime(m0, 0), m0);
    assert.equal(P.massAtTime(m0, tau), 0);
    near(P.massAtTime(m0, 0.99 * tau) / m0, 0.2154, 0.01);
    assert.ok(P.massAtTime(m0, 0.5 * tau) < m0);
  });
  it("power ~ 1/M^2", () => near(P.hawkingPower(1e11), 3.56e10, 0.02));
});

describe("Kerr / Penrose", () => {
  it("extremal spin gives 29.3% rotational energy; Schwarzschild gives 0", () => {
    near(P.extractableFraction(1), 0.2929, 0.001);
    assert.equal(P.extractableFraction(0), 0);
    near(P.PENROSE_SINGLE_SPLIT_MAX, 0.2071, 0.001);
  });
  it("ergosphere touches the horizon at the pole and is 2 GM/c² at the equator", () => {
    near(P.kerrErgosphere(0.7, 0), P.kerrHorizon(0.7), 1e-9);
    near(P.kerrErgosphere(0.7, Math.PI / 2), 2, 1e-9);
  });
});

describe("Kardashev / Dyson / probes", () => {
  it("Sagan indices", () => {
    near(P.kardashevIndex(1e16), 1, 1e-9);
    near(P.kardashevIndex(1e26), 2, 1e-9);
    near(P.kardashevIndex(1e36), 3, 1e-9);
    near(P.kardashevIndex(2e13), 0.73, 0.01);
    near(P.powerForKardashev(1.5), 1e21, 1e-6);
  });
  it("2.5%/yr growth reaches Type I in ~250 yr", () => near(P.yearsToGrow(2e13, 1e16, 0.025), 252, 0.02));
  it("Dyson shell at 1 AU ≈ 394 K; mass for 1 m at 1000 kg/m³ is ~0.15 Jupiter", () => {
    near(P.dysonShellTemperature(P.AU), 394, 0.02);
    near(P.dysonShellMass(P.AU, 1, 1000) / P.M_JUP, 0.148, 0.05);
  });
  it("probe example: 10% c, 10 ly hops, 500 yr pauses -> ~6 Myr", () => {
    near(P.probeFrontierSpeed(0.1, 10, 500), 0.01667, 0.01);
    near(P.probeGalaxyCrossingYears(0.1, 10, 500), 6e6, 0.01);
  });
});

describe("wormholes, warp, big rip", () => {
  it("embedding profiles have throat radius b at z=0 and grow outward", () => {
    near(P.ellisRadius(0, 3), 3, 1e-12);
    near(P.flammRadius(0, 3), 3, 1e-12);
    assert.ok(P.ellisRadius(2, 1) > P.ellisRadius(1, 1));
    assert.ok(P.flammRadius(2, 1) > P.flammRadius(1, 1));
  });
  it("exotic mass scale ~1.35e27 kg per metre", () => near(P.exoticMassScale(1), 1.35e27, 0.01));
  it("Alcubierre shape: 1 at centre, 0 far away; expansion negative ahead, positive behind", () => {
    near(P.alcubierreShape(0, 1.5, 3), 1, 1e-9);
    assert.ok(P.alcubierreShape(10, 1.5, 3) < 1e-6);
    assert.ok(P.alcubierreExpansion(1.5, 0, 1.5, 3, 1) < 0);
    assert.ok(P.alcubierreExpansion(-1.5, 0, 1.5, 3, 1) > 0);
    // analytic derivative matches finite difference
    const h = 1e-5;
    const fd = (P.alcubierreShape(1.5 + h, 1.5, 3) - P.alcubierreShape(1.5 - h, 1.5, 3)) / (2 * h);
    near(P.alcubierreShapeDeriv(1.5, 1.5, 3), fd, 1e-4);
  });
  it("Big Rip: w=-1.5 -> ~22 Gyr; w>=-1 -> never", () => {
    near(P.bigRipSeconds(-1.5) / P.YEAR / 1e9, 22.3, 0.03);
    assert.equal(P.bigRipSeconds(-1), Infinity);
  });
  it("formatters", () => {
    assert.equal(P.fmtDuration(Infinity), "never");
    assert.match(P.fmtDuration(2.1e67 * P.YEAR), /×10⁶⁷ yr/);
    assert.match(P.sci(1.5e-27), /10⁻²⁷/);
  });
});

describe("missions", () => {
  it("each Hawking stage has a solvable mass window and rejects too heavy / too light / CMB-cold", () => {
    for (const st of HAWKING_STAGES) {
      const heavy = P.maxMassForLifetime(st.target) * 2;
      const light = P.maxMassForLifetime(st.target / st.window) / 2;
      const good = P.maxMassForLifetime(st.target) * 0.9;
      assert.equal(hawkingMission(st, heavy).ok, false);
      assert.equal(hawkingMission(st, light).ok, false);
      assert.equal(hawkingMission(st, good).ok, true);
      assert.equal(hawkingMission(st, P.M_SUN).ok, false);
      assert.match(hawkingMission(st, P.M_SUN).reason, /CMB/);
    }
  });
  it("stage ids are prefixed", () => assert.ok(HAWKING_STAGES.every((s) => s.id.startsWith("extreme:"))));
  it("dark-matter scenarios have valid answers", () => {
    const ids = new Set(DM_CANDIDATES.map((c) => c.id));
    for (const s of DM_SCENARIOS) {
      assert.ok(ids.has(s.answer));
      assert.equal(gradeDmScenario(s.id, s.answer), true);
      assert.equal(gradeDmScenario(s.id, "nope"), false);
    }
  });
  it("spot-the-speculation grading", () => {
    const perfect = Object.fromEntries(CLAIMS.map((c) => [c.id, c.speculative]));
    assert.deepEqual(gradeSpot(perfect), { correct: CLAIMS.length, total: CLAIMS.length });
    assert.equal(gradeSpot({}).correct, 0);
    assert.ok(CLAIMS.some((c) => c.speculative) && CLAIMS.some((c) => !c.speculative));
  });
});

describe("codex", () => {
  it("ids unique and prefixed, every entry has a Status fact", () => {
    const ids = new Set<string>();
    for (const e of codex) {
      assert.ok(e.id.startsWith("extreme:"), e.id);
      assert.ok(!ids.has(e.id), `duplicate ${e.id}`);
      ids.add(e.id);
      assert.ok(e.facts?.[0]?.startsWith("Status: "), e.id);
      assert.ok(e.body.length > 40);
    }
    assert.equal(codex.length, ENTRIES.length);
  });
  it("speculative entries carry the visible badge text and live in the speculative category", () => {
    for (const e of ENTRIES.filter((x) => x.status === "speculative")) {
      const c = codex.find((x) => x.id === e.id)!;
      assert.ok(c.facts![0].includes(SPECULATIVE_BADGE));
      assert.ok(c.category.includes("Speculative"));
    }
    assert.equal(SPECULATIVE_BADGE, STATUS_LABEL.speculative);
  });
  it("established group never contains a speculative entry; speculative group contains no 'established' status", () => {
    assert.ok(ENTRIES.filter((e) => e.group === "established").every((e) => e.status !== "speculative"));
    assert.ok(ENTRIES.filter((e) => e.group === "speculative").every((e) => e.status !== "established" && e.status !== "strong"));
  });
  it("covers the required topics", () => {
    const need = ["hawking", "info-paradox", "penrose", "ergosphere", "bh-stellar", "bh-intermediate", "bh-supermassive", "bh-primordial", "antimatter", "baryogenesis", "qgp", "electroweak", "inflation", "vacuum-energy", "seeds",
      "dm-rotation", "dm-lensing", "dm-bullet", "dm-cmb", "wimp", "axion", "macho", "pbh-dm", "mond", "wormhole", "alcubierre", "ctc", "white-hole", "multiverse", "string", "simulation", "dyson", "kardashev", "von-neumann", "cyclic", "big-rip", "big-crunch", "vacuum-decay"];
    for (const n of need) assert.ok(ENTRIES.some((e) => e.id.includes(n)), `missing ${n}`);
  });
});
