import test from "node:test";
import assert from "node:assert/strict";
import * as C from "./cosmology.ts";
import { genWeb } from "./web.ts";
import { chirpFrequency, chirpMass, makeChirp, GW150914 } from "./gw.ts";
import { MilkomedaSim, findPericentres, END_GYR } from "./merger.ts";
import { LADDER, EPOCHS, OBJECTS, PINS, EXOTICS, epochAt } from "./data.ts";
import { CODEX } from "./codex.ts";

const near = (a: number, b: number, tol: number, msg?: string) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ""} ${a} vs ${b} (±${tol})`);

test("age of the universe today is ~13.8 Gyr", () => {
  near(C.ageNowSec() / C.SEC_PER_GYR, 13.8, 0.15);
});
test("Hubble radius c/H0 ~ 14.5 Gly", () => near(C.HUBBLE_RADIUS_GLY, 14.5, 0.2));
test("recombination redshift ~1090 at ~380 kyr", () => {
  near(C.redshiftAtTime(380000 * C.SEC_PER_YR), 1090, 120);
});
test("CMB temperature at recombination ~3000 K", () => {
  const T = C.temperatureK(380000 * C.SEC_PER_YR)!;
  assert.ok(T > 2600 && T < 3400, String(T));
});
test("temperature ~1e10 K at 1 s; null during inflation", () => {
  const T = C.temperatureK(1)!;
  assert.ok(T > 5e9 && T < 3e10, String(T));
  assert.equal(C.temperatureK(1e-34), null);
});
test("scale factor is monotonic across 150 decades", () => {
  let prev = -Infinity;
  for (let l = -44; l <= 108; l += 0.5) {
    const v = C.lnScaleFactor(Math.pow(10, l));
    assert.ok(Number.isFinite(v));
    assert.ok(v >= prev - 1e-9, `non-monotonic at 10^${l}`);
    prev = v;
  }
});
test("inflation stretches space by ~60 e-folds", () => {
  const d = C.lnScaleFactor(1.0001e-32) - C.lnScaleFactor(1e-37);
  near(d, C.INFLATION_EFOLDS, 0.5);
});
test("a(today)=1", () => near(C.scaleFactor(C.ageNowSec()), 1, 1e-3));
test("observable universe was ~42 million ly in radius at recombination", () => {
  const m = Math.pow(10, C.log10ObservableRegionMetres(380000 * C.SEC_PER_YR));
  const mly = m / 9.4607e15 / 1e6;
  near(mly, 42, 8);
});
test("acceleration began ~7-8.5 Gyr after the Big Bang", () => {
  const t = C.ageAtRedshiftSec(C.Z_ACCEL) / C.SEC_PER_GYR;
  assert.ok(t > 7 && t < 8.5, String(t));
});
test("matter-radiation equality z ~3400", () => near(C.Z_MATTER_RAD_EQ, 3400, 300));
test("comoving distance: z=14.3 ~ 33 Gly; CMB ~45 Gly", () => {
  near(C.comovingDistanceGly(14.3), 33.5, 1.5);
  near(C.comovingDistanceGly(1089), 45.2, 1);
});
test("recession speed reaches c near the Hubble radius", () => near(C.recessionKmS(C.HUBBLE_RADIUS_MLY), C.C_KM_S, 500));
test("formatters", () => {
  assert.equal(C.fmtTime(1e-32), "10⁻³² s");
  assert.equal(C.fmtTime(180), "3 min");
  assert.match(C.fmtTime(380000 * C.SEC_PER_YR), /thousand yr/);
  assert.match(C.fmtTime(1e100 * C.SEC_PER_YR), /10¹⁰⁰ yr/);
  assert.equal(C.fmtDistLy(2.5e6), "2.5 Mly");
});

test("cosmic web is deterministic, bounded, and has voids", () => {
  const a = genWeb(5, 1500);
  const b = genWeb(5, 1500);
  assert.deepEqual(Array.from(a.x.slice(0, 20)), Array.from(b.x.slice(0, 20)));
  for (let i = 0; i < 1500; i++) assert.ok(Math.abs(a.x[i]) <= 1.0001 && Math.abs(a.y[i]) <= 1.0001);
  assert.ok(a.nodes.length >= 12 && a.edges.length >= a.nodes.length);
  // voids: a coarse 10x10 grid should contain several nearly-empty cells
  const cells = new Array(100).fill(0);
  for (let i = 0; i < 1500; i++) cells[Math.min(9, Math.floor((a.x[i] + 1) * 5)) + 10 * Math.min(9, Math.floor((a.y[i] + 1) * 5))]++;
  assert.ok(cells.filter((c) => c < 3).length >= 5, "expected voids");
  assert.ok(Math.max(...cells) > 40, "expected dense nodes");
});

test("GW150914 chirp: chirp mass ~28, f(0.2 s) ~35 Hz, frequency rises", () => {
  near(chirpMass(GW150914.m1, GW150914.m2), 28, 1);
  near(chirpFrequency(0.2, 28.1), 34, 5);
  assert.ok(chirpFrequency(0.01, 28.1) > chirpFrequency(0.1, 28.1));
  const c = makeChirp();
  assert.equal(c.t.length, 900);
  assert.ok(c.f[c.mergeIndex - 1] > c.f[10]);
  assert.ok(Array.from(c.h).every(Number.isFinite));
});

test("Milkomeda: first pass 3-5 Gyr, merged by 8 Gyr, deterministic, rewind works", () => {
  const p = findPericentres();
  assert.ok(p[0] > 3 && p[0] < 5, String(p[0]));
  const s = new MilkomedaSim();
  s.seek(END_GYR);
  assert.ok(s.separation() < 40, String(s.separation()));
  const x8 = s.x[10];
  s.seek(2);
  near(s.t, 2, 0.006);
  assert.ok(s.separation() > 400);
  s.seek(END_GYR);
  near(s.x[10], x8, 1e-6); // snapshot restore reproduces the same state
  const s2 = new MilkomedaSim();
  s2.seek(5);
  const s3 = new MilkomedaSim();
  s3.seek(5);
  assert.equal(s2.x[100], s3.x[100]);
  for (let i = 0; i < s.n; i++) assert.ok(Number.isFinite(s.x[i]) && Number.isFinite(s.y[i]));
});

test("Powers of Ten ladder is 10^0..10^26 and every example is within half a decade", () => {
  assert.equal(LADDER[0].exp, 0);
  assert.equal(LADDER[LADDER.length - 1].exp, 26);
  LADDER.forEach((r, i) => {
    assert.equal(r.exp, i);
    assert.ok(Math.abs(r.valueExp - r.exp) <= 0.5, `${r.name}: ${r.valueExp} vs ${r.exp}`);
  });
});

test("epochs: contiguous coverage of 10^-44 s .. 10^108 s, lookup works, speculative flagged", () => {
  assert.equal(epochAt(1e-40).id, "gut");
  assert.equal(epochAt(1e-34).id, "inflation");
  assert.equal(epochAt(100).id, "bbn");
  assert.equal(epochAt(390000 * C.SEC_PER_YR).id, "cmb");
  assert.equal(epochAt(C.ageNowSec()).id, "today");
  assert.equal(epochAt(5e10 * C.SEC_PER_YR).id, "de");
  assert.equal(epochAt(1e105 * C.SEC_PER_YR).id, "heat");
  for (const id of ["planck", "gut", "inflation", "pop3", "stelliferous", "degenerate", "bh", "heat"]) assert.ok(EPOCHS.find((e) => e.id === id)?.speculative, id);
});

test("catalog and codex integrity", () => {
  const ids = new Set(CODEX.map((c) => c.id));
  assert.equal(ids.size, CODEX.length, "duplicate codex ids");
  for (const c of CODEX) assert.ok(c.id.startsWith("cosmos:"), c.id);
  for (const o of OBJECTS) if (o.codex) assert.ok(ids.has(o.codex), `${o.id} -> ${o.codex}`);
  for (const e of EXOTICS) assert.ok(ids.has(e.codex), e.id);
  const ex = new Set(EXOTICS.map((e) => e.id));
  for (const p of PINS) assert.ok(ex.has(p.exotic), p.id);
  const oids = OBJECTS.map((o) => o.id);
  assert.equal(new Set(oids).size, oids.length);
  assert.ok(EXOTICS.length === 10);
  for (const o of OBJECTS) if (/DISPUTED/.test(o.note ?? "") === false && /Hercules|Huge/.test(o.name)) assert.fail("disputed structures must be flagged");
});
