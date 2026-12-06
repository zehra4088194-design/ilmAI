import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { AudioEngine, type CtxLike } from "./audio.ts";
import { MOODS, MODES, chordNotes, discoveryPhrase, midiToHz, hzToMidi, missionMotif, moodForScale, mulberry } from "./audio-theory.ts";
import { OKABE_ITO, contrast, nebulaFor, themeVars } from "./palettes.ts";
import { fbm, nebulaPixels, valueNoise } from "./nebula.ts";
import { LAYER_COUNTS, STRIDE, makeLayers, starScreen, twinkle, wrap } from "./starfield.ts";
import { BUDGETS, QualityScaler } from "./quality.ts";
import { drawTrailStyle, ringIndex, speedColor, trailStride, type TrailBody } from "./trails.ts";
import { PATTERNS, createHaptics } from "./haptics.ts";
import { padActions } from "./gamepad.ts";
import { STEPS, advance, initialTutorial, next, skip } from "./tutorial.ts";
import { ScaleHold, sandboxScale } from "./situation.ts";
import { DEFAULTS, STORAGE_KEY, __resetSettingsCache, getSettings, loadSettings, resetSettings, sanitize, saveSettings, updateSettings } from "./settings.ts";

// ---------- minimal fake WebAudio ----------
class FakeParam {
  value = 0;
  calls: string[] = [];
  setValueAtTime(v: number) { this.value = v; this.calls.push("set"); return this; }
  linearRampToValueAtTime(v: number) { this.value = v; return this; }
  exponentialRampToValueAtTime(v: number) { this.value = v; this.calls.push("exp"); return this; }
  setTargetAtTime(v: number) { this.value = v; this.calls.push("target"); return this; }
  cancelScheduledValues() { return this; }
}
class FakeNode {
  gain = new FakeParam();
  frequency = new FakeParam();
  detune = new FakeParam();
  Q = new FakeParam();
  threshold = new FakeParam();
  ratio = new FakeParam();
  type = "";
  buffer: unknown = null;
  loop = false;
  started = 0;
  stopped = 0;
  connect(n: unknown) { return n; }
  disconnect() {}
  start() { this.started++; }
  stop() { this.stopped++; }
}
class FakeCtx {
  state: "suspended" | "running" | "closed" = "suspended";
  currentTime = 0;
  sampleRate = 8000;
  destination = new FakeNode();
  nodes: FakeNode[] = [];
  resumed = 0;
  suspended = 0;
  private mk() { const n = new FakeNode(); this.nodes.push(n); return n; }
  createGain() { return this.mk(); }
  createOscillator() { return this.mk(); }
  createBiquadFilter() { return this.mk(); }
  createDynamicsCompressor() { return this.mk(); }
  createConvolver() { return this.mk(); }
  createBufferSource() { return this.mk(); }
  createBuffer(ch: number, len: number) { const d = new Float32Array(len); return { getChannelData: () => d, length: len, numberOfChannels: ch }; }
  resume() { this.state = "running"; this.resumed++; return Promise.resolve(); }
  suspend() { this.state = "suspended"; this.suspended++; return Promise.resolve(); }
  close() { this.state = "closed"; return Promise.resolve(); }
}
const asCtx = (c: FakeCtx) => c as unknown as CtxLike;

const memStore = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), map: m };
};

describe("audio theory", () => {
  it("converts midi <-> Hz (A4 = 440, octave doubles)", () => {
    assert.equal(midiToHz(69), 440);
    assert.ok(Math.abs(midiToHz(81) - 880) < 1e-9);
    assert.ok(Math.abs(hzToMidi(261.6256) - 60) < 1e-3);
  });
  it("maps scale names and aliases to moods, unknown -> calm", () => {
    assert.equal(moodForScale("sandbox"), "calm");
    assert.equal(moodForScale("Galaxy"), "galaxy");
    assert.equal(moodForScale("black hole"), "blackhole");
    assert.equal(moodForScale("Solar System"), "solar");
    assert.equal(moodForScale("universe"), "cosmic");
    assert.equal(moodForScale("zzz"), "calm");
    assert.equal(moodForScale(null), "calm");
  });
  it("every mood has valid chords inside a sane pitch range", () => {
    for (const [name, spec] of Object.entries(MOODS)) {
      assert.ok(MODES[spec.mode].length >= 5, name);
      for (let i = 0; i < spec.progression.length * 2; i++) {
        const notes = chordNotes(spec, i);
        assert.ok(notes.length >= 3, `${name} chord ${i}`);
        for (const n of notes) assert.ok(n >= 24 && n <= 100, `${name} note ${n}`);
        assert.deepEqual(notes, [...notes].sort((a, b) => a - b));
      }
      assert.ok(spec.cutoff > 100 && spec.cutoff < 5000);
    }
  });
  it("black hole is the darkest and subbiest mood", () => {
    const bh = MOODS.blackhole;
    for (const [name, spec] of Object.entries(MOODS)) {
      if (name === "blackhole") continue;
      assert.ok(bh.cutoff < spec.cutoff, name);
      assert.ok(bh.sub > spec.sub, name);
    }
    assert.ok(bh.subHz < 35);
  });
  it("PRNG is deterministic; discovery phrase ascends in time; motif is fixed", () => {
    const a = mulberry(1)();
    assert.equal(a, mulberry(1)());
    const phrase = discoveryPhrase(mulberry(9), 5);
    assert.equal(phrase.length, 5);
    for (let i = 1; i < phrase.length; i++) assert.ok(phrase[i]!.at > phrase[i - 1]!.at);
    assert.deepEqual(missionMotif(60).map((n) => n.midi), [60, 64, 67, 72, 76]);
  });
});

describe("settings", () => {
  afterEach(() => __resetSettingsCache());
  it("sanitises garbage and clamps ranges", () => {
    const s = sanitize({ volume: 9, fontScale: 0.1, palette: "nope", quality: "high", muted: "yes", theme: "light" });
    assert.equal(s.volume, 1);
    assert.equal(s.fontScale, 0.85);
    assert.equal(s.palette, DEFAULTS.palette);
    assert.equal(s.quality, "high");
    assert.equal(s.muted, false);
    assert.equal(s.theme, "light");
    assert.deepEqual(sanitize(null), DEFAULTS);
    assert.deepEqual(sanitize("x"), DEFAULTS);
  });
  it("round-trips through storage and survives broken JSON", () => {
    const store = memStore();
    saveSettings({ ...DEFAULTS, volume: 0.2, muted: true }, store);
    const loaded = loadSettings(store);
    assert.equal(loaded.volume, 0.2);
    assert.equal(loaded.muted, true);
    store.map.set(STORAGE_KEY, "{not json");
    assert.deepEqual(loadSettings(store), DEFAULTS);
  });
  it("updateSettings notifies and keeps values valid without storage", () => {
    __resetSettingsCache();
    updateSettings({ volume: 5 });
    assert.equal(getSettings().volume, 1);
  });
});

describe("AudioEngine (fake WebAudio)", () => {
  let ctx: FakeCtx;
  let engine: AudioEngine;
  beforeEach(() => {
    __resetSettingsCache();
    updateSettings({ muted: false, volume: 0.5 });
    ctx = new FakeCtx();
    engine = new AudioEngine(() => asCtx(ctx));
  });
  afterEach(() => engine.close());

  it("creates nothing until unlock (autoplay rule); setScale before unlock is remembered", () => {
    engine.setScale("galaxy");
    engine.play("discovery");
    assert.equal(ctx.nodes.length, 0);
    assert.equal(engine.getState().unlocked, false);
    assert.equal(engine.unlock(), true);
    assert.ok(ctx.nodes.length > 10);
    assert.equal(engine.getState().mood, "galaxy");
    assert.equal(ctx.resumed, 1);
  });
  it("applies mood params on setScale (black hole: low cutoff, strong sub)", () => {
    engine.unlock();
    ctx.currentTime = 1;
    engine.setScale("blackhole");
    const filters = ctx.nodes.filter((n) => n.type === "lowpass");
    assert.ok(filters.some((f) => f.frequency.value === MOODS.blackhole.cutoff));
    engine.setScale("sandbox");
    assert.ok(filters.some((f) => f.frequency.value === MOODS.calm.cutoff));
  });
  it("mood override wins over scale and can be released", () => {
    engine.unlock();
    engine.setScale("solar");
    engine.setMoodOverride("tense");
    assert.equal(engine.getState().mood, "tense");
    engine.setScale("galaxy");
    assert.equal(engine.getState().mood, "tense");
    engine.setMoodOverride(null);
    assert.equal(engine.getState().mood, "galaxy");
  });
  it("play() spawns voices, honours the per-event rate limit, and is silent when muted", () => {
    engine.unlock();
    const before = ctx.nodes.length;
    engine.play("missionComplete");
    const after = ctx.nodes.length;
    assert.ok(after > before + 5, "motif creates several oscillators");
    engine.play("missionComplete"); // same clock time -> throttled
    assert.equal(ctx.nodes.length, after);
    ctx.currentTime += 5;
    engine.setMuted(true);
    const muted = ctx.nodes.length;
    engine.play("supernova");
    assert.equal(ctx.nodes.length, muted);
  });
  it("persists volume and mute via settings; volume is clamped", () => {
    engine.unlock();
    engine.setVolume(3);
    assert.equal(getSettings().volume, 1);
    engine.setVolume(0.25);
    engine.setMuted(true);
    assert.equal(getSettings().muted, true);
    const s = engine.getState();
    assert.equal(s.volume, 0.25);
    assert.equal(s.muted, true);
    const master = ctx.nodes.find((n) => n.gain.calls.includes("target") && n.gain.value === 0);
    assert.ok(master, "master gain reaches 0 when muted");
  });
  it("unmute resumes a suspended context", async () => {
    engine.unlock();
    engine.setMuted(true);
    await new Promise((r) => setTimeout(r, 520));
    assert.equal(ctx.state, "suspended");
    engine.setMuted(false);
    assert.equal(ctx.state, "running");
  });
  it("Reset Look restores the live volume and cancels the pending mute suspension", async () => {
    engine.unlock();
    const original = ctx.nodes[0]!.gain.value;
    engine.setVolume(0.1);
    assert.ok(ctx.nodes[0]!.gain.value < original);
    engine.setMuted(true);
    assert.equal(ctx.nodes[0]!.gain.value, 0);
    resetSettings();
    assert.equal(ctx.nodes[0]!.gain.value, original);
    assert.equal(engine.snapshot().muted, false);
    await new Promise((r) => setTimeout(r, 500));
    assert.equal(ctx.state, "running");
  });
  it("a suspended context does not queue one-shot bursts for the return to the tab", () => {
    engine.unlock();
    ctx.state = "suspended";
    const before = ctx.nodes.length;
    engine.play("supernova");
    assert.equal(ctx.nodes.length, before);
  });
  it("a constructor failure leaves audio controls usable", () => {
    const unavailable = new AudioEngine(() => { throw Error("unavailable"); });
    assert.equal(unavailable.unlock(), false);
    assert.equal(unavailable.getState().unlocked, false);
    unavailable.close();
  });
  it("returns false and stays inert when WebAudio is unavailable", () => {
    const e = new AudioEngine(() => null);
    assert.equal(e.unlock(), false);
    e.play("click");
    e.setScale("galaxy");
    assert.equal(e.getState().running, false);
  });
});

describe("palettes and themes", () => {
  const pairs: Array<[string, string, string]> = [
    ["--color-fg", "--color-bg", "fg/bg"],
    ["--color-fg", "--color-surface", "fg/surface"],
    ["--color-fg", "--color-surface-2", "fg/surface-2"],
    ["--color-muted", "--color-surface", "muted/surface"],
    ["--color-muted", "--color-surface-2", "muted/surface-2"],
    ["--color-primary", "--color-surface", "primary/surface"],
    ["--color-primary", "--color-surface-2", "primary/surface-2"],
    ["--color-primary-fg", "--color-primary", "primary-fg/primary"],
  ];
  for (const theme of ["dark", "light"] as const) {
    for (const hc of [false, true]) {
      for (const cvd of [false, true]) {
        it(`${theme}${hc ? " high-contrast" : ""}${cvd ? " cvd" : ""} meets WCAG AA (4.5:1) for text pairs`, () => {
          const v = themeVars(theme, hc, cvd);
          for (const [a, b, label] of pairs) assert.ok(contrast(v[a]!, v[b]!) >= 4.5, `${label} = ${contrast(v[a]!, v[b]!).toFixed(2)}`);
          if (hc) assert.ok(contrast(v["--color-fg"]!, v["--color-bg"]!) >= 7, "AAA body text in high contrast");
        });
      }
    }
  }
  it("contrast maths: black/white = 21, same = 1", () => {
    assert.ok(Math.abs(contrast("#000000", "#ffffff") - 21) < 1e-9);
    assert.equal(contrast("#123456", "#123456"), 1);
  });
  it("Okabe-Ito has 7 distinct colours; cvd nebula avoids red/green dominance", () => {
    assert.equal(new Set(OKABE_ITO).size, 7);
    const n = nebulaFor("ember", true);
    assert.equal(n.label, "Colour-safe");
    for (const [r, g, b] of n.clouds) assert.ok(!(g > b && g > r * 1.5 && r > b), "no green/red dominant cloud");
  });
});

describe("nebula and starfield", () => {
  it("value noise / fbm are deterministic and in [0,1]", () => {
    assert.equal(valueNoise(3.3, 1.7, 5), valueNoise(3.3, 1.7, 5));
    for (let i = 0; i < 200; i++) {
      const v = fbm(i * 0.37, i * 0.11, 3);
      assert.ok(v >= 0 && v <= 1);
    }
  });
  it("nebulaPixels fills the buffer, is opaque, and differs by palette and seed", () => {
    const a = nebulaPixels(24, 18, nebulaFor("deep", false), 1);
    const b = nebulaPixels(24, 18, nebulaFor("ember", false), 1);
    const c = nebulaPixels(24, 18, nebulaFor("deep", false), 2);
    assert.equal(a.length, 24 * 18 * 4);
    for (let i = 3; i < a.length; i += 4) assert.equal(a[i], 255);
    assert.notDeepEqual(a, b);
    assert.notDeepEqual(a, c);
    assert.deepEqual(a, nebulaPixels(24, 18, nebulaFor("deep", false), 1));
  });
  it("layers: counts follow the tier budget, values in range, deeper layers move less", () => {
    for (const tier of ["low", "med", "high"] as const) {
      const layers = makeLayers(tier);
      assert.deepEqual(layers.map((l) => l.count), LAYER_COUNTS[tier]);
      assert.equal(layers.length, BUDGETS[tier].starLayers);
      for (const l of layers) {
        assert.equal(l.data.length, l.count * STRIDE);
        for (let i = 0; i < l.count; i++) {
          assert.ok(l.data[i * STRIDE]! >= 0 && l.data[i * STRIDE]! < 1);
          assert.ok(l.data[i * STRIDE + 3]! > 0 && l.data[i * STRIDE + 3]! < 1);
        }
      }
    }
    const far = starScreen(0.5, 0.5, 0.04, 100, 0, 800, 600);
    const near = starScreen(0.5, 0.5, 0.24, 100, 0, 800, 600);
    assert.ok(Math.abs(near.x - 400) > Math.abs(far.x - 400));
  });
  it("wrap handles negatives and star positions always stay inside the tile", () => {
    assert.equal(wrap(-1, 10), 9);
    assert.equal(wrap(10, 10), 0);
    for (const ox of [-5000, -1, 0, 123456]) {
      const p = starScreen(0.99, 0.01, 0.24, ox, -ox, 640, 480);
      assert.ok(p.x >= 0 && p.x < 640 && p.y >= 0 && p.y < 480);
    }
  });
  it("twinkle stays within [1-amount, 1]", () => {
    for (let t = 0; t < 20; t += 0.37) {
      const v = twinkle(1.2, 2.1, t, 0.4);
      assert.ok(v >= 0.6 - 1e-9 && v <= 1 + 1e-9);
    }
    assert.equal(twinkle(0, 1, 5, 0), 1);
  });
});

describe("QualityScaler", () => {
  const run = (s: QualityScaler, ms: number, seconds: number) => {
    const n = Math.floor((seconds * 1000) / ms);
    let changes = 0;
    for (let i = 0; i < n; i++) if (s.frame(ms)) changes++;
    return changes;
  };
  it("drops a tier when fps stays below 40, then another after the cooldown", () => {
    const s = new QualityScaler("auto");
    assert.equal(s.tier, "high");
    run(s, 16.7, 3);
    assert.equal(s.tier, "high", "60fps is fine");
    run(s, 33, 3);
    assert.equal(s.tier, "med");
    run(s, 33, 6);
    assert.equal(s.tier, "low");
    run(s, 50, 10);
    assert.equal(s.tier, "low", "cannot go below low");
  });
  it("recovers only after a long stable run, and never flaps on a single hiccup", () => {
    const s = new QualityScaler("auto", undefined, "low");
    run(s, 16.7, 4);
    assert.equal(s.tier, "low");
    run(s, 16.7, 6);
    assert.equal(s.tier, "med");
    const s2 = new QualityScaler("auto");
    run(s2, 16.7, 5);
    s2.frame(120);
    s2.frame(16.7);
    assert.equal(s2.tier, "high");
  });
  it("ignores stalls (hidden tab) and respects manual settings", () => {
    const s = new QualityScaler("auto");
    for (let i = 0; i < 100; i++) s.frame(2000);
    assert.equal(s.tier, "high");
    const m = new QualityScaler("low");
    run(m, 16.7, 30);
    assert.equal(m.tier, "low");
    m.setSetting("high");
    assert.equal(m.tier, "high");
    m.setSetting("auto");
    assert.equal(m.setting, "auto");
  });
  it("budgets shrink monotonically with tier", () => {
    assert.ok(BUDGETS.low.starLayers < BUDGETS.med.starLayers && BUDGETS.med.starLayers < BUDGETS.high.starLayers);
    assert.ok(BUDGETS.low.trailPointBudget < BUDGETS.med.trailPointBudget && BUDGETS.med.trailPointBudget < BUDGETS.high.trailPointBudget);
    assert.ok(BUDGETS.low.trailCap! < BUDGETS.med.trailCap!);
    assert.equal(BUDGETS.high.trailCap, null);
  });
  it("sustained 2 fps degrades quality and unrelated settings do not restart its clock", () => {
    const s = new QualityScaler("auto");
    for (let i = 0; i < 70; i++) {
      s.frame(500);
      s.setSetting("auto");
    }
    assert.equal(s.tier, "low");
    assert.ok(Number.isFinite(s.fps));
    s.frame(NaN);
    assert.ok(Number.isFinite(s.fps));
  });
});

describe("trails", () => {
  const mkBody = (n: number, id = 1): TrailBody => {
    const trail = new Float32Array(720);
    for (let i = 0; i < n; i++) {
      trail[i * 2] = i * 3;
      trail[i * 2 + 1] = Math.sin(i / 8) * 20;
    }
    return { id, color: "#e3a445", trail, trailHead: n % 360, trailLen: n };
  };
  const spyCtx = () => {
    const calls: Record<string, number> = {};
    const target: Record<string, unknown> = {};
    const ctx = new Proxy(target, {
      get(t, p: string) {
        if (p in t) return t[p];
        return (...a: unknown[]) => {
          calls[p] = (calls[p] ?? 0) + 1;
          void a;
        };
      },
      set(t, p: string, v) {
        t[p] = v;
        return true;
      },
    });
    return { ctx: ctx as unknown as CanvasRenderingContext2D, calls, target };
  };
  it("ring index walks oldest -> newest across the wrap", () => {
    assert.equal(ringIndex(5, 10, 0, 360), 355);
    assert.equal(ringIndex(5, 10, 9, 360), 4);
    assert.equal(ringIndex(100, 50, 0, 360), 50);
  });
  it("stride keeps point count within budget", () => {
    assert.equal(trailStride(100, 1000), 1);
    assert.equal(trailStride(10000, 1000), 10);
    for (const total of [1, 999, 50000]) assert.ok(total / trailStride(total, 1000) <= 1000 + 1);
  });
  it("classic draws nothing; other styles draw within the point budget and restore state", () => {
    const view = { ox: 100, oy: 100, zoom: 1 };
    const bodies = Array.from({ length: 20 }, (_, i) => mkBody(300, i));
    const { ctx: c0, calls: k0 } = spyCtx();
    assert.equal(drawTrailStyle(c0, bodies, view, { style: "classic", cvd: false, cap: null, pointBudget: 1000, reduced: false }), 0);
    assert.equal(Object.keys(k0).length, 0);
    for (const style of ["glow", "comet", "dotted", "speed"] as const) {
      const { ctx, target } = spyCtx();
      const drawn = drawTrailStyle(ctx, bodies, view, { style, cvd: false, cap: null, pointBudget: 1000, reduced: false });
      assert.ok(drawn > 0, style);
      assert.ok(drawn <= 1000 * (style === "glow" ? 2.4 : 1.6) + bodies.length * 8, `${style} drew ${drawn}`);
      assert.equal(target.globalAlpha, 1);
      assert.equal(target.globalCompositeOperation, "source-over");
    }
  });
  it("respects the trail cap and skips tiny trails", () => {
    const { ctx } = spyCtx();
    const view = { ox: 0, oy: 0, zoom: 1 };
    assert.equal(drawTrailStyle(ctx, [mkBody(2)], view, { style: "glow", cvd: false, cap: null, pointBudget: 1000, reduced: false }), 0);
    const full = drawTrailStyle(spyCtx().ctx, [mkBody(300)], view, { style: "dotted", cvd: false, cap: null, pointBudget: 5000, reduced: false });
    const capped = drawTrailStyle(spyCtx().ctx, [mkBody(300)], view, { style: "dotted", cvd: false, cap: 60, pointBudget: 5000, reduced: false });
    assert.ok(capped < full);
  });
  it("speed colours differ slow vs fast in both modes", () => {
    assert.notEqual(speedColor(0, false), speedColor(1, false));
    assert.notEqual(speedColor(0, true), speedColor(1, true));
    assert.equal(speedColor(-5, true), speedColor(0, true));
  });
});

describe("haptics and gamepad", () => {
  it("vibrates only when enabled, supported, not reduced-motion; throttles", () => {
    const calls: Array<number | number[]> = [];
    let t = 1000;
    const h = createHaptics(() => ({ vibrate: (p) => (calls.push(p), true) }), () => t);
    assert.equal(h.fire("tick", false), false);
    assert.equal(h.fire("tick", true, true), false);
    assert.equal(h.fire("supernova", true), true);
    assert.equal(h.fire("tick", true), false, "throttled");
    t += 100;
    assert.equal(h.fire("tick", true), true);
    assert.deepEqual(calls, [PATTERNS.supernova, PATTERNS.tick]);
    assert.equal(createHaptics(() => undefined).fire("tick", true), false);
    assert.equal(createHaptics(() => undefined).supported(), false);
  });
  it("gamepad: edge-triggered buttons map to the app's keys; X cycles presets 1-5", () => {
    const none = Array(16).fill(false) as boolean[];
    const a = [...none];
    a[0] = true;
    const r1 = padActions(a, none, 0);
    assert.deepEqual(r1.actions, [{ key: " ", code: "Space" }]);
    assert.deepEqual(padActions(a, a, 0).actions, [], "held button does not repeat");
    const x = [...none];
    x[2] = true;
    let cursor = 0;
    const keys: string[] = [];
    for (let i = 0; i < 6; i++) {
      const r = padActions(x, none, cursor);
      cursor = r.presetCursor;
      keys.push(r.actions[0]!.key);
    }
    assert.deepEqual(keys, ["2", "3", "4", "5", "1", "2"]);
  });
});

describe("tutorial", () => {
  it("has 5 steps and only the matching signal advances", () => {
    assert.equal(STEPS.length, 5);
    let s = initialTutorial();
    s = advance(s, "inspected");
    assert.equal(s.index, 0);
    for (const step of STEPS) s = advance(s, step.id);
    assert.equal(s.status, "done");
  });
  it("manual next and skip work; finished states are terminal", () => {
    let s = initialTutorial();
    s = next(s);
    assert.equal(s.index, 1);
    s = skip(s);
    assert.equal(s.status, "skipped");
    assert.deepEqual(next(s), s);
    assert.deepEqual(advance(s, "flung"), s);
    let t = initialTutorial();
    for (let i = 0; i < 5; i++) t = next(t);
    assert.equal(t.status, "done");
  });
  it("every step has touch and pointer copy", () => {
    for (const st of STEPS) assert.ok(st.title && st.body.touch.length > 10 && st.body.pointer.length > 10);
  });
});

describe("sandbox situation -> soundtrack scale", () => {
  const star = (form = "ms") => ({ kind: "star", form });
  const rock = () => ({ kind: "rock", form: "rock" });
  it("maps what is on the field to a scale", () => {
    assert.equal(sandboxScale([]), "sandbox");
    assert.equal(sandboxScale([rock(), rock()]), "sandbox");
    assert.equal(sandboxScale([star(), rock()]), "solar");
    assert.equal(sandboxScale([star(), star(), rock()]), "stellar");
    assert.equal(sandboxScale([star("giant"), rock()]), "stellar");
    assert.equal(sandboxScale([star("wd")]), "stellar");
    assert.equal(sandboxScale([star(), rock(), { kind: "star", form: "hole" }]), "blackhole");
  });
  it("ScaleHold only switches after the candidate persists", () => {
    const h = new ScaleHold("sandbox", 1000);
    assert.equal(h.update("solar", 0), null);
    assert.equal(h.update("solar", 600), null);
    assert.equal(h.update("sandbox", 700), null, "flapping back cancels the change");
    assert.equal(h.update("solar", 800), null);
    assert.equal(h.update("solar", 1700), null, "only 900 ms held");
    assert.equal(h.update("solar", 1900), "solar");
    assert.equal(h.current, "solar");
    assert.equal(h.update("solar", 5000), null);
  });
});
