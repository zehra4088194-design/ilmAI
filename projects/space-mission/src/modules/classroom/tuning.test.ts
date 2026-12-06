import assert from "node:assert/strict";
import test from "node:test";
import { Engine } from "../../lib/sim/engine.ts";
import { ClassroomStore, recordQuiz, recordStep, sanitizeSettings, type KV } from "./store.ts";
import { DEFAULT_SETTINGS, type CustomQ } from "./types.ts";
import { buildQuiz, localizeItems, validateCustom } from "./quiz.ts";
import { decodeClassCode, encodeClassCode, parseProgressExport, toB64Url } from "./share.ts";
import { applyScenario, captureSnapshot, scenarioById } from "./scenarios.ts";
import { buildWorksheetHtml } from "./worksheet-html.ts";

const custom: CustomQ = { id: "classroom:cq-test", q: "Which one?", options: ["A", "B", "C", "D"], answer: 2, lang: "en" };
const memory = (): KV => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};

test("settings reject wrong field types while preserving valid language and mode", () => {
  assert.deepEqual(sanitizeSettings(null), DEFAULT_SETTINGS);
  assert.deepEqual(sanitizeSettings([]), DEFAULT_SETTINGS);
  const s = sanitizeSettings({ lang: "ur", mode: "teacher", student: 42, lite: "false", largeText: 1, highContrast: [], reduceMotion: true });
  assert.equal(s.lang, "ur");
  assert.equal(s.mode, "teacher");
  assert.equal(s.student, "");
  assert.equal(s.lite, false);
  assert.equal(s.largeText, false);
  assert.equal(s.highContrast, false);
  assert.equal(s.reduceMotion, true);
});

test("mixed malformed stored custom questions retain the valid questions", () => {
  const kv = memory();
  kv.setItem("apsis:classroom:customq", JSON.stringify([null, false, {}, custom, { ...custom, id: "bad", answer: 0.5 }]));
  const s = new ClassroomStore(kv);
  assert.deepEqual(s.custom, [custom]);
  s.addCustom(null as never);
  assert.equal(s.custom.length, 1);
  assert.equal(validateCustom({ ...custom, why: {} }), false);
});

test("blocked storage keeps settings, lesson progress and custom questions usable", () => {
  const s = new ClassroomStore({ getItem() { throw Error("blocked"); }, setItem() { throw Error("quota"); } });
  s.setSettings({ lang: "ur", student: "Ali" });
  s.setProgress(recordQuiz(s.progress, "classroom:grav", 3, 3, 10));
  s.addCustom(custom);
  assert.equal(s.settings.lang, "ur");
  assert.equal(s.progress["classroom:grav"]!.best, 3);
  assert.equal(s.custom.length, 1);
  s.resetProgress();
  assert.deepEqual(s.progress, {});
  assert.equal(s.settings.student, "Ali");
});

test("progress imports preserve best result and completion regardless of file age", () => {
  const s = new ClassroomStore(memory());
  s.setProgress(recordStep(recordQuiz({}, "classroom:grav", 3, 3, 100), "classroom:grav", 3, 100));
  s.mergeProgress(recordQuiz({}, "classroom:grav", 1, 3, 200));
  const p = s.progress["classroom:grav"]!;
  assert.equal(p.score, 1, "latest attempt is retained");
  assert.equal(p.best, 3);
  assert.equal(p.done, true);
  assert.equal(p.stepsSeen, 3);
  const second = new ClassroomStore(memory());
  second.setProgress(recordQuiz({}, "classroom:grav", 0, 3, 300));
  second.mergeProgress(s.progress);
  assert.equal(second.progress["classroom:grav"]!.best, 3);
  assert.equal(second.progress["classroom:grav"]!.done, true);
  assert.equal(second.progress["classroom:grav"]!.score, 0);
});

test("progress parser clamps impossible imported scores and rejects array maps", () => {
  const base = { app: "apsis-classroom", v: 1, progress: { "classroom:grav": { score: 99, best: 1000, total: 3.9 } } };
  const p = parseProgressExport(JSON.stringify(base))!.progress["classroom:grav"]!;
  assert.deepEqual([p.score, p.best, p.total], [3, 3, 3]);
  assert.equal(parseProgressExport(JSON.stringify({ ...base, progress: [] })), null);
});

test("an explicit empty quiz stays empty and duplicate selected ids are counted once", () => {
  assert.deepEqual(buildQuiz({ ids: [] }, "en"), []);
  assert.equal(buildQuiz({ ids: [custom.id, custom.id] }, "en", [custom]).length, 1);
  assert.equal(buildQuiz({ ids: [custom.id] }, "en", [{ ...custom, options: null } as never]).length, 0);
});

test("class-code quizzes validate custom data instead of crashing on join", () => {
  const raw = "APS1." + toB64Url(JSON.stringify({ q: { i: ["cq-test", "cq-broken", "grav-q1", "grav-q1"], c: [null, custom, { ...custom, id: "classroom:cq-broken", answer: 1.5 }] } }));
  const decoded = decodeClassCode(raw)!;
  assert.deepEqual(decoded.quiz!.ids, [custom.id, "classroom:grav-q1"]);
  assert.equal(buildQuiz({ ids: decoded.quiz!.ids }, "en", decoded.quiz!.custom).length, 2);
  assert.equal(decodeClassCode(encodeClassCode({ quiz: { ids: [] } })), null);
});

test("snapshot class codes reject invalid body kinds, masses and camera bounds", () => {
  const e = new Engine();
  applyScenario(e, scenarioById("classroom:sc-solar")!);
  const snapshot = captureSnapshot(e);
  assert.ok(decodeClassCode(encodeClassCode({ snapshot })));
  for (const patch of [{ k: "bad" }, { m: -1 }, { f: "unknown" }, { col: {} }]) {
    const broken = { ...snapshot, bodies: [{ ...snapshot.bodies[0]!, ...patch }] };
    assert.equal(decodeClassCode(encodeClassCode({ snapshot: broken as never })), null);
  }
  assert.equal(decodeClassCode(encodeClassCode({ snapshot: { ...snapshot, viewR: -1 } })), null);
});

test("scenario solar includes its declared belt and slider values stay within the shown limits", () => {
  const e = new Engine();
  const solar = scenarioById("classroom:sc-solar")!;
  applyScenario(e, solar);
  assert.equal(e.belts.length, solar.belts!.length);
  const escape = scenarioById("classroom:sc-escape")!;
  const extreme = new Engine();
  const limit = new Engine();
  applyScenario(extreme, escape, 1e8);
  applyScenario(limit, escape, escape.param!.max);
  assert.deepEqual(extreme.bodies.map((b) => [b.x, b.y, b.vx, b.vy]), limit.bodies.map((b) => [b.x, b.y, b.vx, b.vy]));
});

test("custom-only worksheets contain their questions without an empty activity section", () => {
  const html = buildWorksheetHtml({ title: "Custom quiz", lang: "en", lessons: [], items: buildQuiz({ ids: [custom.id] }, "en", [custom]), shorts: [], keyMode: "with-key", activity: true });
  assert.ok(html.includes("Which one?"));
  assert.ok(html.includes("Answer key"));
  assert.ok(!html.includes("<h2>Activity in Apsis</h2>"));
});

test("worksheet language changes translate bank questions while retaining answer order", () => {
  const english = buildQuiz({ ids: ["classroom:grav-q1"], seed: 8, shuffleOpts: true }, "en");
  const urdu = localizeItems(english, "ur");
  assert.ok(/[\u0600-\u06FF]/.test(urdu[0]!.q));
  assert.equal(urdu[0]!.answer, english[0]!.answer);
  assert.deepEqual(localizeItems(urdu, "en"), english);
  const customItems = buildQuiz({ ids: [custom.id] }, "en", [custom]);
  assert.deepEqual(localizeItems(customItems, "ur"), customItems);
});
