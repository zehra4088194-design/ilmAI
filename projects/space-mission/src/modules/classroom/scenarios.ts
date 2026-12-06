import { circularSpeed, presetById, tangential, type PresetId } from "../../lib/sim/constants.ts";
import type { Engine, Body } from "../../lib/sim/engine.ts";
import type { BodySpec, L10, Scenario, Snapshot } from "./types.ts";

const L = (en: string, ur: string): L10 => ({ en, ur });
const NOT_TO_SCALE = L("Sizes, masses and times are scaled for visibility.", "سائز، کمیتیں اور وقت دکھانے کے لیے ہیں، اصل پیمانے پر نہیں۔");

const star: BodySpec = { p: "star", x: 0, y: 0, vx: 0, vy: 0 };
/** Preset states a teacher can load. Ids are prefixed with "classroom:". */
export const SCENARIOS: Scenario[] = [
  {
    id: "classroom:sc-orbit",
    name: L("One planet, one star", "ایک سیارہ، ایک ستارہ"),
    note: L(
      "Change the launch speed. Speed 1.00 is a circle. Lower makes an oval, higher stretches the orbit until the planet escapes. " + NOT_TO_SCALE.en,
      "لانچ کی رفتار بدلیں۔ 1.00 پر دائرہ بنتا ہے۔ کم رفتار پر بیضوی مدار، اور زیادہ رفتار پر مدار پھیلتا جاتا ہے یہاں تک کہ سیارہ نکل جاتا ہے۔ " + NOT_TO_SCALE.ur,
    ),
    bodies: [star, { p: "world", around: 0, r: 220, ang: 0, vf: "param", mass: 120 }],
    param: { label: L("Launch speed (× circular speed)", "لانچ کی رفتار (دائری رفتار کا ضرب)"), min: 0.3, max: 1.6, step: 0.05, def: 1, unit: "×" },
    readout: { center: 0, body: 1 },
    trails: true,
    viewR: 520,
  },
  {
    id: "classroom:sc-ellipse",
    name: L("An elliptical orbit", "بیضوی مدار"),
    note: L(
      "The planet starts at its farthest point. Watch it speed up near the star and slow down far away. The star sits at one focus, not the centre.",
      "سیارہ سب سے دور نقطے سے شروع ہوتا ہے۔ دیکھیں کہ ستارے کے قریب رفتار بڑھتی اور دور جا کر کم ہوتی ہے۔ ستارہ مرکز میں نہیں بلکہ ایکماسکہ (focus) پر ہوتا ہے۔",
    ),
    bodies: [star, { p: "world", around: 0, r: 300, ang: 0, vf: "param", mass: 120 }],
    param: { label: L("Start speed (× circular speed)", "ابتدائی رفتار (دائری رفتار کا ضرب)"), min: 0.5, max: 1, step: 0.05, def: 0.75, unit: "×" },
    readout: { center: 0, body: 1 },
    trails: true,
    viewR: 400,
  },
  {
    id: "classroom:sc-kepler",
    name: L("Three planets, three periods", "تین سیارے، تین ادوار"),
    note: L(
      "Each planet times itself. After one full orbit its period T appears. T² ÷ r³ should come out nearly the same for all three (small differences come from the planets pulling on each other). " + NOT_TO_SCALE.en,
      "ہر سیارہ اپنا وقت خود ناپتا ہے۔ ایک چکر مکمل ہونے پر اس کا دورانیہ T ظاہر ہوتا ہے۔ تینوں کے لیے T² ÷ r³ تقریباً ایک جیسا آنا چاہیے (معمولی فرق سیاروں کی باہمی کشش سے ہے)۔ " + NOT_TO_SCALE.ur,
    ),
    bodies: [
      star,
      { p: "world", around: 0, r: 110, ang: 0, vf: 1, mass: 150 },
      { p: "ocean", around: 0, r: 175, ang: 2.2, vf: 1, mass: 200 },
      { p: "ice", around: 0, r: 275, ang: 4.3, vf: 1, mass: 300 },
    ],
    measure: true,
    trails: true,
    viewR: 340,
  },
  {
    id: "classroom:sc-newton",
    name: L("A star and a giant pull on each other", "ستارہ اور دیو قامت سیارہ ایک دوسرے کو کھینچتے ہیں"),
    note: L(
      "The force between them is equal and opposite (Newton's third law), but the star is heavier so it accelerates less. Both circle their shared centre of mass: the star wobbles.",
      "ان کے درمیان قوت برابر اور مخالف ہے (نیوٹن کا تیسرا قانون)، مگر ستارہ بھاری ہے اس لیے اس کا اسراع کم ہے۔ دونوں مشترکہ مرکزِ کمیت کے گرد گھومتے ہیں: ستارہ ہلکا سا ڈولتا ہے۔",
    ),
    bodies: [star, { p: "giant", around: 0, r: 200, ang: 0, vf: 1 }],
    trails: true,
    viewR: 320,
  },
  {
    id: "classroom:sc-burn",
    name: L("Rocket burn: reach the far planet", "راکٹ برن: دور والے سیارے تک پہنچیں"),
    note: L(
      "The small probe starts in a low circular orbit. Apsis has no engine, so a burn is modelled as setting the probe's speed at the start (an instant push along its path). Find the speed that carries it out to the blue planet's orbit.",
      "چھوٹی پروب کم بلندی کے دائری مدار میں شروع ہوتی ہے۔ ایپسس میں انجن نہیں، اس لیے برن کو ابتدائی رفتار مقرر کر کے دکھایا گیا ہے (راستے کی سمت میں فوری دھکا)۔ وہ رفتار تلاش کریں جو اسے نیلے سیارے کے مدار تک لے جائے۔",
    ),
    bodies: [
      star,
      { p: "mote", around: 0, r: 170, ang: 0, vf: "param", mass: 8 },
      { p: "ocean", around: 0, r: 340, ang: Math.PI, vf: 1, mass: 300 },
    ],
    param: { label: L("Speed after the burn (× circular speed)", "برن کے بعد رفتار (دائری رفتار کا ضرب)"), min: 0.9, max: 1.5, step: 0.01, def: 1.05, unit: "×" },
    readout: { center: 0, body: 1 },
    trails: true,
    viewR: 520,
  },
  {
    id: "classroom:sc-circular",
    name: L("Speed and radius in circular motion", "دائری حرکت میں رفتار اور رداس"),
    note: L(
      "Move the orbit in or out. The pull of gravity is the centripetal force; the readout shows v, the centripetal acceleration v²/r and the period. Closer orbits are faster.",
      "مدار کو اندر یا باہر لے جائیں۔ کششِ ثقل ہی مرکز مائل قوت ہے؛ ریڈ آؤٹ میں v، مرکز مائل اسراع v²/r اور دورانیہ نظر آتا ہے۔ قریبی مدار تیز ہوتے ہیں۔",
    ),
    bodies: [star, { p: "mote", around: 0, r: "param", ang: 0, vf: 1, mass: 8 }],
    param: { label: L("Orbit radius (px)", "مدار کا رداس (px)"), min: 90, max: 330, step: 10, def: 150, unit: "px" },
    readout: { center: 0, body: 1 },
    trails: true,
    viewR: 380,
  },
  {
    id: "classroom:sc-escape",
    name: L("Escape velocity", "گریز رفتار"),
    note: L(
      "Raise the launch speed and watch the path open up. In real physics escape speed is √2 × circular speed (≈1.41). Apsis softens gravity slightly at short range, so the switch happens near 1.44 here.",
      "لانچ کی رفتار بڑھائیں اور راستہ کھلتا دیکھیں۔ اصل طبیعیات میں گریز رفتار دائری رفتار کا √2 گنا (≈1.41) ہوتی ہے۔ ایپسس قریبی فاصلے پر ثقل کو ہلکا سا نرم کرتا ہے، اس لیے یہاں تبدیلی تقریباً 1.44 پر آتی ہے۔",
    ),
    bodies: [star, { p: "mote", around: 0, r: 150, ang: 0, vf: "param", mass: 8 }],
    param: { label: L("Launch speed (× circular speed)", "لانچ کی رفتار (دائری رفتار کا ضرب)"), min: 0.8, max: 1.7, step: 0.02, def: 1.2, unit: "×" },
    readout: { center: 0, body: 1 },
    trails: true,
    viewR: 900,
  },
  {
    id: "classroom:sc-solar",
    name: L("A small solar system", "ایک چھوٹا نظامِ شمسی"),
    note: L(
      "A Sun, four rocky worlds, an asteroid belt, a gas giant and an ice giant. Inner planets finish orbits faster. This is a toy model: " + NOT_TO_SCALE.en,
      "ایک سورج، چار پتھریلے سیارے، سیارچوں کی پٹی، ایک گیسی دیو اور ایک برفیلا دیو۔ اندرونی سیارے جلد چکر مکمل کرتے ہیں۔ یہ کھلونا ماڈل ہے: " + NOT_TO_SCALE.ur,
    ),
    bodies: [
      star,
      { p: "world", around: 0, r: 95, ang: 0.4, vf: 1, mass: 150 },
      { p: "world", around: 0, r: 140, ang: 2.5, vf: 1, mass: 400 },
      { p: "ocean", around: 0, r: 190, ang: 4.6, vf: 1, mass: 620 },
      { p: "world", around: 0, r: 235, ang: 1.3, vf: 1, mass: 170 },
      { p: "giant", around: 0, r: 360, ang: 3.4, vf: 1 },
      { p: "ice", around: 0, r: 470, ang: 5.6, vf: 1 },
    ],
    belts: [{ kind: "asteroid", x: 290, y: 0 }],
    measure: true,
    trails: true,
    viewR: 540,
  },
  {
    id: "classroom:sc-sunlife",
    name: L("Life of a Sun-like star", "سورج جیسے ستارے کی زندگی"),
    note: L(
      "Time runs about 1,000 million years per second. The star swells into a red giant, swallows the inner planet, then sheds a shell and leaves a white dwarf. Real timescales: ~10 billion years on the main sequence for the Sun.",
      "وقت تقریباً 1000 ملین سال فی سیکنڈ چل رہا ہے۔ ستارہ سرخ دیو بن کر پھولتا ہے، اندرونی سیارے کو نگل لیتا ہے، پھر خول اتار کر سفید بونا چھوڑ جاتا ہے۔ اصل پیمانہ: سورج کے لیے مرکزی ترتیب پر تقریباً 10 ارب سال۔",
    ),
    bodies: [star, { p: "world", around: 0, r: 85, ang: 0, vf: 1, mass: 150 }, { p: "ocean", around: 0, r: 230, ang: 2, vf: 1, mass: 300 }],
    epoch: 1000,
    trails: false,
    viewR: 380,
  },
  {
    id: "classroom:sc-massive",
    name: L("Life of a massive star", "بھاری ستارے کی زندگی"),
    note: L(
      "An O-type star (25 solar masses) lives only a few million years. It ends in a supernova and leaves a black hole. In Apsis stars of 8–20 solar masses leave neutron stars and heavier ones black holes; the real mass limits are uncertain.",
      "O قسم کا ستارہ (25 شمسی کمیت) صرف چند ملین سال جیتا ہے۔ اس کا انجام سپرنووا اور بلیک ہول ہے۔ ایپسس میں 8 سے 20 شمسی کمیت والے ستارے نیوٹران ستارہ اور اس سے بھاری بلیک ہول چھوڑتے ہیں؛ اصل حدود غیر یقینی ہیں۔",
    ),
    bodies: [{ p: "O", x: 0, y: 0, vx: 0, vy: 0 }, { p: "world", around: 0, r: 330, ang: 0.8, vf: 1, mass: 150 }],
    epoch: 1,
    trails: false,
    viewR: 520,
  },
  {
    id: "classroom:sc-spectral",
    name: L("Stars of every colour", "ہر رنگ کے ستارے"),
    note: L(
      "Seven stars, O to M, hottest to coolest. Colour tells you surface temperature. Colours are a little more saturated than real so they read on a dark screen.",
      "سات ستارے، O سے M تک، گرم ترین سے ٹھنڈے ترین۔ رنگ سطحی درجۂ حرارت بتاتا ہے۔ رنگ اصل سے ذرا گہرے ہیں تاکہ تاریک اسکرین پر نظر آئیں۔",
    ),
    bodies: (["O", "B", "A", "F", "star", "K", "M"] as PresetId[]).map((p, i) => ({
      p,
      x: Math.cos((i / 7) * Math.PI * 2 - Math.PI / 2) * 210,
      y: Math.sin((i / 7) * Math.PI * 2 - Math.PI / 2) * 210,
      vx: 0,
      vy: 0,
    })),
    paused: true,
    trails: false,
    viewR: 330,
  },
  {
    id: "classroom:sc-cluster",
    name: L("A cluster of stars (galaxy stand-in)", "ستاروں کا جھرمٹ (کہکشاں کی جگہ)"),
    note: L(
      "Nine stars held together by gravity. A real galaxy has 100 million to a trillion stars plus dark matter; this is only a tiny stand-in for how gravity binds a crowd.",
      "نو ستارے کشش سے جڑے ہوئے ہیں۔ اصل کہکشاں میں 10 کروڑ سے ایک کھرب تک ستارے اور تاریک مادہ ہوتا ہے؛ یہ صرف اس بات کی چھوٹی سی مثال ہے کہ ثقل ہجوم کو کیسے باندھتی ہے۔",
    ),
    bodies: [{ p: "cluster", x: 0, y: 0, vx: 0, vy: 0 }],
    trails: true,
    viewR: 380,
  },
  {
    id: "classroom:sc-binary",
    name: L("Two stars around a shared centre", "مشترکہ مرکز کے گرد دو ستارے"),
    note: L(
      "Neither star stands still: both orbit their centre of mass. About half of Sun-like stars have a companion.",
      "کوئی ستارہ ساکن نہیں: دونوں مرکزِ کمیت کے گرد گھومتے ہیں۔ سورج جیسے ستاروں میں سے تقریباً نصف کا ساتھی ستارہ ہوتا ہے۔",
    ),
    bodies: [{ p: "binary", x: 0, y: 0, vx: 0, vy: 0 }],
    trails: true,
    viewR: 260,
  },
  {
    id: "classroom:sc-hole",
    name: L("Orbiting a black hole", "بلیک ہول کے گرد گردش"),
    note: L(
      "Far from a black hole, orbits follow the same rules as around any star of that mass. Apsis uses Newtonian gravity: near the horizon real orbits differ (relativity), and that is not modelled.",
      "بلیک ہول سے دور مدار اسی کمیت کے کسی بھی ستارے جیسے اصولوں پر چلتے ہیں۔ ایپسس نیوٹنی ثقل استعمال کرتا ہے: افق کے قریب اصل مدار مختلف ہوتے ہیں (اضافیت)، جو یہاں شامل نہیں۔",
    ),
    bodies: [{ p: "hole", x: 0, y: 0, vx: 0, vy: 0 }, { p: "mote", around: 0, r: 220, ang: 0, vf: 1, mass: 8 }, { p: "star", around: 0, r: 380, ang: 3.1, vf: 1 }],
    trails: true,
    viewR: 520,
  },
];

export const scenarioById = (id: string): Scenario | undefined => SCENARIOS.find((s) => s.id === id);

/* ---------- applying ---------- */

type EngineInternals = { computeAccel(): void };

export type Applied = {
  /** Index-aligned with scenario.bodies (first body of a system for systems, null for belts). */
  refs: Array<Body | null>;
  viewR: number;
};

/** Remove net momentum so the system does not drift off screen. Uses public fields only. */
export function removeDrift(engine: Engine) {
  let px = 0;
  let py = 0;
  let m = 0;
  for (const b of engine.bodies) {
    px += b.vx * b.mass;
    py += b.vy * b.mass;
    m += b.mass;
  }
  if (m <= 0) return;
  for (const b of engine.bodies) {
    b.vx -= px / m;
    b.vy -= py / m;
  }
}

function settle(engine: Engine) {
  removeDrift(engine);
  (engine as unknown as EngineInternals).computeAccel();
  for (const b of engine.bodies) {
    b.px = b.x;
    b.py = b.y;
  }
  engine.events = [];
  engine.trauma = 0;
}

/** Resolve a scenario's single slider value into the right field. */
export function applyScenario(engine: Engine, sc: Scenario, paramValue?: number): Applied {
  engine.clear();
  const raw = typeof paramValue === "number" && Number.isFinite(paramValue) ? paramValue : sc.param?.def ?? 1;
  const v = sc.param ? Math.max(sc.param.min, Math.min(sc.param.max, raw)) : raw;
  const refs: Array<Body | null> = [];
  for (const spec of sc.bodies) {
    const def = presetById(spec.p);
    const r = spec.r === "param" ? v : spec.r ?? 0;
    const vf = spec.vf === "param" ? v : spec.vf ?? 1;
    if (def.system) {
      const made = engine.spawnSystem(def.system, spec.x ?? 0, spec.y ?? 0, spec.vx ?? 0, spec.vy ?? 0);
      refs.push(made?.[0] ?? null);
      continue;
    }
    if (def.belt) {
      engine.spawnBelt(def.belt, spec.x ?? 0, spec.y ?? 0);
      refs.push(null);
      continue;
    }
    const mass = spec.mass ?? def.mass;
    let x = spec.x ?? 0;
    let y = spec.y ?? 0;
    let vx = spec.vx ?? 0;
    let vy = spec.vy ?? 0;
    if (spec.around !== undefined) {
      const parent = refs[spec.around];
      if (parent) {
        const ang = spec.ang ?? 0;
        const dx = Math.cos(ang) * r;
        const dy = Math.sin(ang) * r;
        x = parent.x + dx;
        y = parent.y + dy;
        const speed = circularSpeed(parent.mass, r, mass) * vf * (spec.dir ?? 1);
        const tan = tangential(dx, dy, speed);
        vx = parent.vx + tan.vx;
        vy = parent.vy + tan.vy;
      }
    }
    const body = engine.spawn({
      x,
      y,
      vx,
      vy,
      mass,
      color: def.color ?? engine.nextColor(def.kind),
      kind: def.kind,
      form: def.form,
      cls: def.cls,
      planet: def.planet ?? null,
    });
    refs.push(body);
  }
  for (const belt of sc.belts ?? []) engine.spawnBelt(belt.kind, belt.x, belt.y);
  settle(engine);
  return { refs, viewR: sc.viewR };
}

/* ---------- snapshots (class codes) ---------- */

const rnd = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

export function captureSnapshot(engine: Engine, epoch = 0): Snapshot {
  let extent = 120;
  const bodies = engine.bodies.map((b) => {
    extent = Math.max(extent, Math.hypot(b.x, b.y));
    return {
      x: rnd(b.x),
      y: rnd(b.y),
      vx: rnd(b.vx, 2),
      vy: rnd(b.vy, 2),
      m: Math.round(b.mass),
      k: b.kind,
      f: b.form,
      c: b.cls || undefined,
      pl: b.planet,
      col: b.color,
    };
  });
  return { bodies, epoch: epoch || undefined, viewR: Math.round(extent * 1.4) };
}

export function applySnapshot(engine: Engine, snap: Snapshot): Applied {
  engine.clear();
  const refs: Array<Body | null> = [];
  for (const s of snap.bodies.slice(0, 56)) {
    refs.push(
      engine.spawn({
        x: s.x,
        y: s.y,
        vx: s.vx,
        vy: s.vy,
        mass: s.m,
        kind: s.k,
        color: s.col ?? engine.nextColor(s.k),
        form: s.f as Body["form"] | undefined,
        cls: s.c,
        planet: (s.pl ?? null) as Body["planet"],
      }),
    );
  }
  // A snapshot already holds true velocities: do not remove drift, only refresh accelerations.
  (engine as unknown as EngineInternals).computeAccel();
  for (const b of engine.bodies) {
    b.px = b.x;
    b.py = b.y;
  }
  engine.events = [];
  return { refs, viewR: snap.viewR ?? 400 };
}

