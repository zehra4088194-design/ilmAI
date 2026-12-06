import test from "node:test";
import assert from "node:assert/strict";
import { CRAFTS, CRAFT_BY_ID } from "./crafts.ts";
import { craftPos, newPos, statusAt, distances, describePlace } from "./position.ts";
import { filterCrafts } from "./filter.ts";
import { EMPTY_FILTERS } from "./types.ts";
import { parseDate, planetPos, lightTime, AU_KM, eqToEcl } from "./ephem.ts";
import { Clusterer } from "./cluster.ts";
import { BODIES } from "./bodies.ts";

const NOW = parseDate("2026-11-30");

test("catalogue: unique prefixed ids, valid dates, required craft present", () => {
  const ids = new Set<string>();
  for (const c of CRAFTS) {
    assert.ok(c.id.startsWith("craft:"), c.id);
    assert.ok(!ids.has(c.id), "dup " + c.id);
    ids.add(c.id);
    assert.ok(!Number.isNaN(parseDate(c.launch)), c.id);
    if (c.end) assert.ok(parseDate(c.end) >= parseDate(c.launch), c.id + " end<launch");
    if (c.place.t === "surface") assert.ok(BODIES[c.place.body], c.id);
    assert.ok(c.goal && c.result && c.fact, c.id);
  }
  for (const s of ["sputnik-1", "explorer-1", "vostok-1", "apollo-8", "apollo-17", "skylab", "mir", "iss", "tiangong", "columbia", "crew-dragon", "starship",
    "luna-9", "lunokhod-1", "chang-e-6", "chandrayaan-3", "slim", "artemis-1", "artemis-2", "mariner-4", "mariner-10", "venera-13", "magellan", "messenger",
    "bepicolombo", "akatsuki", "viking-1", "pathfinder", "spirit", "opportunity", "curiosity", "perseverance", "ingenuity", "zhurong", "tianwen-1", "maven", "mro",
    "hope", "mangalyaan", "insight", "pioneer-10", "pioneer-11", "voyager-1", "voyager-2", "galileo", "juno", "cassini", "ulysses", "new-horizons", "europa-clipper",
    "juice", "lucy", "psyche", "near-shoemaker", "hayabusa-1", "hayabusa-2", "osiris-rex", "rosetta", "giotto", "deep-impact", "stardust", "dart", "dawn", "hubble",
    "jwst", "chandra", "spitzer", "kepler", "tess", "gaia", "planck", "fermi", "euclid", "parker-solar-probe", "solar-orbiter", "soho", "tesla-roadster"])
    assert.ok(CRAFT_BY_ID["craft:" + s], "missing " + s);
  assert.ok(CRAFTS.length >= 110);
});

test("planet ephemeris: Earth ~1 AU, Jupiter ~5.2 AU", () => {
  const e = planetPos("earth", NOW);
  assert.ok(Math.abs(Math.hypot(e.x, e.y) - 0.99) < 0.02);
  const j = planetPos("jupiter", NOW);
  assert.ok(Math.abs(Math.hypot(j.x, j.y, j.z) - 5.2) < 0.4);
  // Earth on 2000-01-01 is near ecliptic longitude ~100 deg
  const e0 = planetPos("earth", parseDate("2000-01-01"));
  const lon = ((Math.atan2(e0.y, e0.x) * 180) / Math.PI + 360) % 360;
  assert.ok(Math.abs(lon - 100) < 2, String(lon));
});

test("Voyager 1 is ~1 light-day from Earth on 2026-11-18 (NASA: 173.14 AU)", () => {
  const d = distances(CRAFT_BY_ID["craft:voyager-1"], parseDate("2026-11-18"))!;
  assert.ok(Math.abs(d.earthAU - 173.14) < 0.5, String(d.earthAU));
  assert.ok(/light-hours|light-days/.test(d.light));
  const d2 = distances(CRAFT_BY_ID["craft:voyager-2"], parseDate("2026-11-24"))!;
  assert.ok(Math.abs(d2.earthAU - 145.05) < 0.5, String(d2.earthAU));
});

test("far travellers are outbound and farther later; none before launch", () => {
  const v1 = CRAFT_BY_ID["craft:voyager-1"], p = newPos();
  craftPos(v1, parseDate("1977-01-01"), p);
  assert.equal(p.hidden, true);
  const r = (d: string) => { craftPos(v1, parseDate(d), p); return Math.hypot(p.x, p.y, p.z); };
  assert.ok(r("1985-01-01") < r("2000-01-01") && r("2000-01-01") < r("2026-01-01"));
  assert.ok(r("1979-03-05") > 4.5 && r("1979-03-05") < 6); // at Jupiter
});

test("status over time and descriptions", () => {
  const a11 = CRAFT_BY_ID["craft:apollo-11"];
  assert.equal(statusAt(a11, parseDate("1969-01-01")), null);
  assert.equal(statusAt(a11, parseDate("1969-07-18")), "active");
  assert.equal(statusAt(a11, NOW), "landed");
  assert.match(describePlace(a11, NOW), /Moon: 0\.67/);
  assert.match(describePlace(CRAFT_BY_ID["craft:cassini"], NOW), /Burned up over Saturn/);
  assert.match(describePlace(CRAFT_BY_ID["craft:iss"], NOW), /Low Earth orbit/);
});

test("filters: agency, destination, decade, status, crew, search, timeline", () => {
  const f = (p: Partial<typeof EMPTY_FILTERS>) => filterCrafts(CRAFTS, { ...EMPTY_FILTERS, ...p }, NOW);
  assert.ok(f({ agencies: ["ESA"] }).every((c) => c.group === "ESA"));
  assert.ok(f({ dests: ["mars"] }).every((c) => c.dest === "mars"));
  assert.ok(f({ decades: [1970] }).every((c) => c.launch.startsWith("197")));
  assert.ok(f({ statuses: ["crashed"] }).every((c) => statusAt(c, NOW) === "crashed"));
  assert.ok(f({ crew: "crewed" }).every((c) => c.crewed) && f({ crew: "uncrewed" }).every((c) => !c.crewed));
  assert.ok(f({ query: "voyager" }).length >= 2);
  assert.ok(f({ query: "webb" }).some((c) => c.id === "craft:jwst"));
  const early = filterCrafts(CRAFTS, EMPTY_FILTERS, parseDate("1958-06-01"));
  assert.deepEqual(early.map((c) => c.id).sort(), ["craft:explorer-1", "craft:sputnik-1"]);
  assert.ok(f({ statuses: ["active"] }).some((c) => c.id === "craft:voyager-1"));
});

test("light time formatting and eqToEcl", () => {
  assert.match(lightTime(384400).text, /1\.3 s/);
  assert.match(lightTime(AU_KM).text, /8\.3 min/);
  const e = eqToEcl(0, 0);
  assert.ok(Math.abs(e.lon) < 0.01 || Math.abs(e.lon - 360) < 0.01);
});

test("clusterer groups nearby points", () => {
  const cl = new Clusterer();
  const items = [{ x: 1, y: 1, id: "a" }, { x: 5, y: 4, id: "b" }, { x: 200, y: 200, id: "c" }];
  assert.equal(cl.run(items, 3, 30), 2);
  assert.equal(cl.clusters[0].n, 2);
});

test("Hera/BepiColombo/MAVEN statuses as of 2026-11-30", () => {
  assert.equal(statusAt(CRAFT_BY_ID["craft:maven"], NOW), "lost");
  assert.equal(statusAt(CRAFT_BY_ID["craft:bepicolombo"], NOW), "active");
  assert.equal(statusAt(CRAFT_BY_ID["craft:artemis-2"], NOW), "retired");
});
