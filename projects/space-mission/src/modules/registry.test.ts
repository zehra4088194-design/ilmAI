// Run: node --import ./scripts/ts-loader.mjs --test src/modules/registry.test.ts
// Loads every module the same way the registry does (src/modules/*/index.ts) and checks the merged app contract.
import test from "node:test";
import assert from "node:assert/strict";
import type { ModuleDef } from "./types.ts";
import { validateModules } from "./validate.ts";
import { EXPLORE_GROUPS, GROUP_OF, HIDDEN_PANELS, SCALE_LADDER, SCALE_OF_SCENE, groupOf } from "./explore.ts";
import { LESSON_SCENES } from "./classroom/scene-links.ts";
import { PRESETS } from "../lib/sim/constants.ts";
import { LEVELS } from "../lib/sim/levels.ts";

// Enter through the registry, exactly like the app does (its import.meta.glob is emulated by scripts/ts-hooks.mjs).
const mods: ModuleDef[] = (await import("./registry.ts")).MODULES;

const scenes = mods.flatMap((m) => m.scenes ?? []);
const panels = mods.flatMap((m) => m.panels ?? []);

test("all 20 modules are present", () => {
  const ids = mods.map((m) => m.id).sort();
  for (const id of ["solar", "codex", "galaxy", "cosmos", "craft", "orbit", "relativity", "campaign", "polish", "deep", "orbmech", "astro", "observe", "extreme", "planetsci", "launch", "classroom", "settings", "local", "journeys"]) {
    assert.ok(ids.includes(id), `missing module ${id}`);
  }
});

test("no duplicate ids across modules (module, codex, preset, level, scene, panel)", () => {
  assert.deepEqual(validateModules(mods), []);
});

test("validator really fails on a duplicate", () => {
  const dup = validateModules([...mods, { id: "dup", title: "x", codex: [{ id: mods.find((m) => m.codex?.length)!.codex![0]!.id, title: "t", category: "c", body: "b" }] }]);
  assert.ok(dup.length >= 1);
});

test("every id is prefixed with its module id (launch uses launch-/launch: and polish-look is the legacy exception)", () => {
  const okPrefix = (modId: string, id: string) => id.startsWith(modId + ":") || id.startsWith(modId + "-");
  for (const m of mods) {
    for (const c of m.codex ?? []) assert.ok(okPrefix(m.id, c.id), `${m.id}: codex ${c.id}`);
    for (const l of m.levels ?? []) assert.ok(okPrefix(m.id, l.id), `${m.id}: level ${l.id}`);
    for (const p of m.presets ?? []) assert.ok(okPrefix(m.id, String(p.id)), `${m.id}: preset ${p.id}`);
    for (const s of m.scenes ?? []) assert.ok(okPrefix(m.id, s.id), `${m.id}: scene ${s.id}`);
    for (const p of m.panels ?? []) assert.ok(okPrefix(m.id, p.id), `${m.id}: panel ${p.id}`);
  }
});

test("module presets never collide with the built-in presets and the first five keep their keys", () => {
  const builtin = new Set(PRESETS.map((p) => p.id as string));
  for (const m of mods) for (const p of m.presets ?? []) assert.ok(!builtin.has(p.id as string), `${p.id} shadows a built-in`);
  assert.deepEqual(PRESETS.slice(0, 5).map((p) => p.id), ["comet", "mote", "moon", "world", "giant"]);
  const groups = new Set(["bodies", "planets", "stars", "systems"]);
  for (const m of mods) for (const p of m.presets ?? []) assert.ok(groups.has(p.group), `${p.id} group ${p.group}`);
});

test("level ids do not collide with built-in missions", () => {
  const base = new Set(LEVELS.map((l) => l.id));
  for (const m of mods) for (const l of m.levels ?? []) assert.ok(!base.has(l.id), l.id);
});

test("every scene and panel has an Explore group, and every group is known", () => {
  const groups = new Set(EXPLORE_GROUPS.map((g) => g.id));
  for (const s of scenes) assert.notEqual(groupOf(s.id), "more", `scene ${s.id} has no Explore group`);
  for (const p of panels) if (!HIDDEN_PANELS.has(p.id)) assert.notEqual(groupOf(p.id), "more", `panel ${p.id} has no Explore group`);
  for (const [id, g] of Object.entries(GROUP_OF)) {
    assert.ok(groups.has(g), `${id} -> unknown group ${g}`);
    assert.ok(scenes.some((s) => s.id === id) || panels.some((p) => p.id === id), `GROUP_OF lists ${id} but no module provides it`);
  }
});

test("Physics Lab group holds the five science modules; Rocket Launch is under Spacecraft; Classroom is its own entry", () => {
  for (const id of ["orbmech:lab", "astro:scene", "observe:how-we-know", "extreme:lab", "planetsci:scene"]) assert.equal(groupOf(id), "physics");
  assert.equal(groupOf("launch-scene"), "spacecraft");
  assert.equal(groupOf("journeys:scene"), "spacecraft");
  assert.equal(groupOf("classroom:panel"), "classroom");
  assert.equal(groupOf("classroom:present"), "classroom");
});

test("scale ladder: Earth -> Solar System -> Voyager & stars -> Milky Way -> Universe, each a real scene, strictly growing", () => {
  assert.deepEqual(SCALE_LADDER.map((r) => r.label), ["Earth", "Solar System", "Voyager & stars", "Milky Way", "Universe"]);
  for (const r of SCALE_LADDER) assert.ok(scenes.some((s) => s.id === r.scene), r.scene);
  for (let i = 1; i < SCALE_LADDER.length; i++) assert.ok(SCALE_LADDER[i]!.log10m > SCALE_LADDER[i - 1]!.log10m);
});

test("soundtrack scales only name real scenes", () => {
  for (const id of Object.keys(SCALE_OF_SCENE)) assert.ok(scenes.some((s) => s.id === id), id);
});

test("Classroom lessons link to scenes of every science module", () => {
  const linked = new Set(Object.values(LESSON_SCENES).flat());
  for (const id of linked) assert.ok(scenes.some((s) => s.id === id), `lesson links to missing scene ${id}`);
  const modsLinked = new Set([...linked].map((id) => scenes.find((s) => s.id === id)!.id.split(/[:-]/)[0]));
  for (const m of ["solar", "orbit", "launch", "craft", "galaxy", "cosmos", "relativity", "deep", "orbmech", "astro", "observe", "extreme", "planetsci"]) {
    assert.ok(modsLinked.has(m), `no lesson opens a ${m} scene`);
  }
  const lessonIds = mods.find((m) => m.id === "classroom")!.codex ? Object.keys(LESSON_SCENES) : [];
  assert.equal(lessonIds.length, 10);
});

test("Codex covers every module (entries from all content modules)", () => {
  const prefixes = new Set(mods.flatMap((m) => m.codex ?? []).map((c) => c.id.split(/[:-]/)[0]));
  for (const m of ["local", "journeys", "solar", "galaxy", "cosmos", "craft", "orbit", "relativity", "deep", "orbmech", "astro", "observe", "extreme", "planetsci", "launch", "classroom", "campaign", "polish", "codex"]) {
    assert.ok(prefixes.has(m), `no codex entries from ${m}`);
  }
});
