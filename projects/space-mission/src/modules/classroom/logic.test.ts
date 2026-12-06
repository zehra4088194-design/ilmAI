import assert from "node:assert/strict";
import { test } from "node:test";
import { LESSONS, SYLLABUS_TAGS, allQuestions, lessonById } from "./lessons.ts";
import { SCENARIOS, scenarioById } from "./scenarios.ts";
import { buildSlides } from "./slides.ts";
import { buildQuiz, grade, shuffle, shuffleOptions, toItem, validateCustom } from "./quiz.ts";
import { classUrl, decodeClassCode, encodeClassCode, exportProgress, parseProgressExport, summarize, summaryCsv, fromB64Url, toB64Url } from "./share.ts";
import { ClassroomStore, PASS_FRACTION, recordQuiz, recordStep, type KV } from "./store.ts";
import { buildWorksheetHtml, esc } from "./worksheet-html.ts";
import { digits, getLang, optionLabel, registerStrings, setLang, t, dir, onLang, pick } from "./i18n.ts";
import { CODEX } from "./codex.ts";

const mem = (): KV & { m: Map<string, string> } => {
  const m = new Map<string, string>();
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};

test("every lesson is complete in both languages and uses real scenarios", () => {
  assert.equal(LESSONS.length, 10);
  const ids = new Set<string>();
  for (const l of LESSONS) {
    assert.ok(l.id.startsWith("classroom:"));
    assert.ok(!ids.has(l.id));
    ids.add(l.id);
    assert.ok(l.levels.length > 0 && l.tags.length > 0 && l.minutes >= 5 && l.minutes <= 10);
    assert.ok(l.steps.length >= 2 && l.discussion.length >= 3 && l.misconceptions.length >= 2 && l.quiz.length >= 3 && l.short.length >= 1);
    for (const tag of l.tags) assert.ok(SYLLABUS_TAGS[tag], `${l.id} tag ${tag}`);
    const texts = [l.title, l.summary, l.objective, l.prereq, ...l.discussion, ...l.misconceptions.flatMap((m) => [m.wrong, m.right]), ...l.steps.flatMap((s) => [s.title, s.task, s.look]), ...l.quiz.flatMap((q) => [q.q, q.why, ...q.options]), ...l.short.flatMap((s) => [s.q, s.model])];
    for (const x of texts) {
      assert.ok(x.en.trim().length > 0 && x.ur.trim().length > 0, `${l.id}: empty text`);
      assert.ok(/[\u0600-\u06FF]/.test(x.ur) || !/[A-Za-z]{4,}/.test(x.ur), `${l.id}: Urdu text is untranslated English: ${x.ur}`);
    }
    for (const s of l.steps) assert.ok(scenarioById(s.scenario), `${l.id}: scenario ${s.scenario}`);
  }
});

test("all required topics and class levels are covered", () => {
  const topics = LESSONS.map((l) => l.topic);
  for (const t of ["gravity", "kepler", "newton", "circular", "escape", "solar", "stars", "galaxies", "light", "relativity"]) assert.ok(topics.includes(t), t);
  for (const lv of ["6-8", "9-10", "11-12"] as const) assert.ok(LESSONS.some((l) => l.levels.includes(lv)), lv);
  const tags = new Set(LESSONS.flatMap((l) => l.tags));
  for (const tag of ["pk:9:gravitation", "pk:11:circular-motion", "pk:9:dynamics", "pk:11:motion-and-force"]) assert.ok(tags.has(tag), tag);
});

test("quiz answers are valid and question ids unique", () => {
  const qs = allQuestions();
  assert.equal(new Set(qs.map((q) => q.id)).size, qs.length);
  for (const q of qs) {
    assert.ok(q.answer >= 0 && q.answer <= 3);
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options.map((o) => o.en)).size, 4, q.id);
  }
});

test("numerical quiz answers are right", () => {
  const ans = (id: string) => allQuestions().find((q) => q.id === id)!.options[allQuestions().find((q) => q.id === id)!.answer].en;
  assert.equal(ans("classroom:newton-q1"), "3 m/s²"); // 6/2
  assert.equal(ans("classroom:circular-q2"), "6 N"); // 2*9/3
  assert.equal(ans("classroom:kepler-q3"), "8 times longer"); // 4^1.5
  assert.equal(ans("classroom:relativity-q2"), "1.67"); // 1/0.6
  assert.ok(Math.abs(1 / Math.sqrt(1 - 0.64) - 1.667) < 0.001);
  assert.ok(Math.abs(Math.SQRT2 * 7.9 - 11.2) < 0.1);
});

test("slides cover every section and carry scenarios, in both languages", () => {
  for (const lang of ["en", "ur"] as const) {
    const l = lessonById("classroom:kepler")!;
    const s = buildSlides(l, lang);
    assert.equal(s[0]!.kind, "title");
    assert.equal(s[s.length - 1]!.kind, "summary");
    assert.equal(s.filter((x) => x.kind === "step").length, l.steps.length);
    assert.ok(s.filter((x) => x.kind === "step").every((x) => scenarioById(x.scenario!)));
    assert.equal(s.filter((x) => x.kind === "quiz").length, l.quiz.length);
    const quiz = s.find((x) => x.kind === "quiz")!;
    assert.equal(quiz.options!.length, 4);
    assert.ok(typeof quiz.answer === "number");
  }
});

test("quiz building: seeded, deterministic, option shuffle keeps the answer", () => {
  const a = buildQuiz({ count: 6, seed: 7 }, "en");
  const b = buildQuiz({ count: 6, seed: 7 }, "en");
  assert.deepEqual(a.map((x) => x.id), b.map((x) => x.id));
  assert.equal(a.length, 6);
  const it = toItem(allQuestions()[0]!, "en");
  for (let s = 1; s < 30; s++) {
    const sh = shuffleOptions(it, s);
    assert.equal(sh.options[sh.answer], it.options[it.answer]);
  }
  assert.deepEqual(shuffle([1, 2, 3, 4, 5], 3).sort(), [1, 2, 3, 4, 5]);
  const items = buildQuiz({ lessons: ["classroom:grav"] }, "ur");
  assert.equal(items.length, 3);
  const g = grade(items, { [items[0]!.id]: items[0]!.answer, [items[1]!.id]: (items[1]!.answer + 1) % 4 });
  assert.deepEqual([g.score, g.total, g.wrong.length], [1, 3, 2]);
});

test("custom questions validate", () => {
  assert.ok(validateCustom({ id: "classroom:cq-1", q: "Q?", options: ["a", "b", "c", "d"], answer: 2, lang: "en" }));
  assert.ok(!validateCustom({ id: "x", q: "", options: ["a", "b", "c", "d"], answer: 2, lang: "en" }));
  assert.ok(!validateCustom({ id: "x", q: "Q", options: ["a", "b", "c"] as never, answer: 2, lang: "en" }));
  assert.ok(!validateCustom({ id: "x", q: "Q", options: ["a", "b", "c", "d"], answer: 4 as never, lang: "en" }));
});

test("class code round trip: lesson + scenario + param + quiz + Urdu note", () => {
  const code = encodeClassCode({
    lesson: "classroom:escape",
    scenario: "classroom:sc-escape",
    param: 1.3,
    lang: "ur",
    note: "کل ٹیسٹ ہے",
    quiz: { ids: ["classroom:escape-q1", "classroom:cq-9"], custom: [{ id: "classroom:cq-9", q: "سوال؟", options: ["۱", "۲", "۳", "۴"], answer: 1, lang: "ur" }], seed: 5, title: "Quiz 1" },
  });
  assert.ok(code.startsWith("APS1."));
  assert.ok(!code.includes("classroom:"), "prefix stripped to keep codes short");
  const back = decodeClassCode(code)!;
  assert.equal(back.lesson, "classroom:escape");
  assert.equal(back.scenario, "classroom:sc-escape");
  assert.equal(back.param, 1.3);
  assert.equal(back.lang, "ur");
  assert.equal(back.note, "کل ٹیسٹ ہے");
  assert.deepEqual(back.quiz!.ids, ["classroom:escape-q1", "classroom:cq-9"]);
  assert.equal(back.quiz!.custom![0]!.q, "سوال؟");
  const url = classUrl(code, { origin: "https://x.test", pathname: "/" });
  assert.deepEqual(decodeClassCode(url.split("#")[1]!)!.lesson, "classroom:escape");
  assert.deepEqual(decodeClassCode(url)!.scenario, "classroom:sc-escape");
});

test("class code rejects garbage and hostile input", () => {
  for (const bad of ["", "hello", "APS1.", "APS1.!!!", "APS1." + toB64Url("not json"), "APS1." + toB64Url('{"l":"nope"}'), "APS1." + toB64Url('{"s":"sc-nope"}'), "APS1." + toB64Url("{}"), "APS1." + toB64Url('{"n":{"bodies":[{"x":"a"}]}}'), "APS1." + toB64Url(JSON.stringify({ n: { bodies: Array(99).fill({ x: 0, y: 0, vx: 0, vy: 0, m: 1 }) } }))]) {
    assert.equal(decodeClassCode(bad), null, bad);
  }
  assert.equal(fromB64Url(toB64Url("نمونہ ✓")), "نمونہ ✓");
  const long = decodeClassCode("APS1." + toB64Url(JSON.stringify({ l: "grav", m: "x".repeat(900) })))!;
  assert.equal(long.note!.length, 280);
});

test("snapshot class code stays a sensible size", async () => {
  const { Engine } = await import("../../lib/sim/engine.ts");
  const { applyScenario, captureSnapshot } = await import("./scenarios.ts");
  const e = new Engine();
  applyScenario(e, scenarioById("classroom:sc-solar")!);
  const code = encodeClassCode({ scenario: undefined, snapshot: captureSnapshot(e), lesson: "classroom:solar" });
  assert.ok(code.length < 2500, `len ${code.length}`);
  assert.equal(decodeClassCode(code)!.snapshot!.bodies.length, e.bodies.length);
});

test("progress: pass threshold, best score kept, attempts counted, steps monotonic", () => {
  let p = recordQuiz({}, "classroom:grav", 1, 3, 10);
  assert.equal(p["classroom:grav"]!.done, false);
  p = recordQuiz(p, "classroom:grav", 3, 3, 20);
  assert.equal(p["classroom:grav"]!.done, true);
  p = recordQuiz(p, "classroom:grav", 0, 3, 30);
  const g = p["classroom:grav"]!;
  assert.deepEqual([g.done, g.best, g.total, g.attempts, g.score], [true, 3, 3, 3, 0]);
  assert.ok(2 / 3 >= PASS_FRACTION);
  p = recordStep(p, "classroom:grav", 2, 40);
  p = recordStep(p, "classroom:grav", 1, 41);
  assert.equal(p["classroom:grav"]!.stepsSeen, 2);
});

test("progress export/import validates and summarises", () => {
  const p = recordQuiz(recordQuiz({}, "classroom:grav", 3, 3, 5), "classroom:escape", 2, 3, 6);
  const text = JSON.stringify(exportProgress("Ayesha", p, 99));
  const back = parseProgressExport(text)!;
  assert.equal(back.student, "Ayesha");
  assert.equal(Object.keys(back.progress).length, 2);
  const s = summarize(back, 10);
  assert.deepEqual([s.done, s.lessons, s.avgPct, s.attempts], [2, 10, 83, 2]);
  assert.match(summaryCsv([s]), /"Ayesha",2,10,83,2/);
  assert.equal(parseProgressExport("{}"), null);
  assert.equal(parseProgressExport("nope"), null);
  const evil = parseProgressExport(JSON.stringify({ app: "apsis-classroom", v: 1, student: "x", progress: { "classroom:grav": { done: "yes", score: -5, total: "a" }, "__proto__": { done: true }, "bad:id": {} } }))!;
  assert.deepEqual(Object.keys(evil.progress), ["classroom:grav"]);
  assert.equal(evil.progress["classroom:grav"]!.done, false);
  assert.equal(evil.progress["classroom:grav"]!.score, 0);
});

test("store persists settings, progress, roster, custom questions and survives bad data", () => {
  const kv = mem();
  const s = new ClassroomStore(kv);
  let pings = 0;
  s.subscribe(() => pings++);
  s.setSettings({ lang: "ur", mode: "teacher", largeText: true, lite: true });
  s.setProgress(recordQuiz(s.progress, "classroom:grav", 3, 3));
  s.addRoster({ app: "apsis-classroom", v: 1, student: "Ali", exportedAt: 1, progress: {} });
  s.addRoster({ app: "apsis-classroom", v: 1, student: "Ali", exportedAt: 2, progress: {} });
  s.addCustom({ id: "classroom:cq-1", q: "?", options: ["a", "b", "c", "d"], answer: 0, lang: "en" });
  assert.ok(pings >= 5);
  const s2 = new ClassroomStore(kv);
  assert.deepEqual([s2.settings.lang, s2.settings.mode, s2.settings.largeText, s2.settings.lite], ["ur", "teacher", true, true]);
  assert.equal(s2.progress["classroom:grav"]!.done, true);
  assert.equal(s2.roster.length, 1, "same student replaced");
  assert.equal(s2.roster[0]!.exportedAt, 2);
  assert.equal(s2.custom.length, 1);
  s2.removeCustom("classroom:cq-1");
  assert.equal(s2.custom.length, 0);
  const bad = mem();
  for (const k of ["apsis:classroom:settings", "apsis:classroom:progress", "apsis:classroom:roster", "apsis:classroom:customq"]) bad.setItem(k, "{{{");
  const s3 = new ClassroomStore(bad);
  assert.equal(s3.settings.lang, "en");
  assert.deepEqual(s3.progress, {});
  const s4 = new ClassroomStore(mem());
  s4.setProgress({ "classroom:grav": { done: false, score: 1, total: 3, best: 1, attempts: 1, stepsSeen: 0, lastAt: 5 } });
  s4.mergeProgress({ "classroom:grav": { done: true, score: 3, total: 3, best: 3, attempts: 2, stepsSeen: 1, lastAt: 9 }, "classroom:escape": { done: false, score: 0, total: 3, best: 0, attempts: 1, stepsSeen: 0, lastAt: 1 } });
  assert.equal(s4.progress["classroom:grav"]!.best, 3);
  assert.equal(Object.keys(s4.progress).length, 2);
});

test("worksheet html: student copy hides answers, key copy shows them, Urdu is RTL, text is escaped", () => {
  const l = lessonById("classroom:escape")!;
  const items = buildQuiz({ lessons: [l.id] }, "en");
  const base = { title: "Escape <b>velocity</b>", lang: "en" as const, lessons: [l], items, shorts: l.short, activity: true };
  const stu = buildWorksheetHtml({ ...base, keyMode: "student" });
  const key = buildWorksheetHtml({ ...base, keyMode: "with-key" });
  const only = buildWorksheetHtml({ ...base, keyMode: "key-only" });
  assert.ok(!stu.includes("Answer key"));
  assert.ok(key.includes("Answer key") && key.includes("Model answer"));
  assert.ok(only.includes("Answer key") && !only.includes("Section A"));
  assert.ok(stu.includes("Section A") && stu.includes("@page"));
  assert.ok(!stu.includes("<b>velocity"));
  assert.equal(esc(`<a href="x">&`), "&lt;a href=&quot;x&quot;&gt;&amp;");
  const ur = buildWorksheetHtml({ ...base, lang: "ur", items: buildQuiz({ lessons: [l.id] }, "ur"), keyMode: "with-key" });
  assert.ok(ur.includes('dir="rtl"') && ur.includes("الف") && ur.includes("Noto Nastaliq"));
  assert.ok(ur.includes("جوابی کلید"));
});

test("i18n: lookup, fallback, vars, digits, direction and change events", () => {
  assert.equal(t("cr.student", "en"), "Student");
  assert.equal(t("cr.student", "ur"), "طالب علم");
  assert.equal(t("nope.key", "en"), "nope.key");
  registerStrings("test", { hi: { en: "Hi {name}", ur: "" } });
  assert.equal(t("test.hi", "ur", { name: "Sana" }), "Hi Sana");
  assert.equal(digits(2026, "ur"), "۲۰۲۶");
  assert.equal(digits(7, "en"), "7");
  assert.equal(dir("ur"), "rtl");
  assert.equal(dir("en"), "ltr");
  assert.equal(optionLabel(0, "ur"), "الف");
  assert.equal(pick({ en: "a", ur: "" }, "ur"), "a");
  let seen = "";
  const off = onLang((x) => (seen = x));
  setLang("ur");
  assert.equal(seen, "ur");
  assert.equal(getLang(), "ur");
  off();
  setLang("en");
});

test("codex entries are unique, prefixed and complete", () => {
  assert.equal(new Set(CODEX.map((c) => c.id)).size, CODEX.length);
  for (const c of CODEX) {
    assert.ok(c.id.startsWith("classroom:"));
    assert.ok(c.title && c.category && c.body.length > 40);
  }
  assert.ok(SCENARIOS.every((s) => s.id.startsWith("classroom:sc-")));
});
