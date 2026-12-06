import { useState } from "react";
import { DETECT } from "@/modules/observe/data";
import { fmt, minMassFromK, mulberry32, rvSemiAmplitude } from "@/modules/observe/physics";
import { CANVAS_COLORS, useCanvas } from "./use-canvas";
import { DEFAULTS, KIND_NAMES, astroMas, drawSignal, haloContrast, rvK, timingMs, transitInfo, type Kind, type P } from "./detect-signals";
import { Btn, Card, Chip, Note, NumField, Slider, Stat, canvasCls } from "./ui";

const KINDS: Kind[] = ["transit", "rv", "astrometry", "microlensing", "imaging", "timing"];
const KEY: Record<Kind, string> = { transit: "transit", rv: "rv", astrometry: "astrometry", microlensing: "microlensing", imaging: "imaging", timing: "timing" };

function MethodSim() {
  const [kind, setKind] = useState<Kind>("transit");
  const [params, setParams] = useState<Record<Kind, P>>(DEFAULTS);
  const p = params[kind];
  const set = (k: string, v: number) => setParams((s) => ({ ...s, [kind]: { ...s[kind], [k]: v } }));
  const info = DETECT.find((d) => d.id === KEY[kind])!;
  const ref = useCanvas((ctx, w, h, t) => drawSignal(ctx, w, h, kind, p, t), true);

  let stats: { l: string; v: string; hint?: string }[] = [];
  if (kind === "transit") { const i = transitInfo(p); stats = [{ l: "Depth", v: `${(i.depth * 100).toFixed(3)} %` }, { l: "Duration", v: `${i.dur.toFixed(1)} h` }, { l: "Orbit a", v: `${fmt(i.a)} AU` }, { l: "Chance of alignment", v: `${(i.prob * 100).toFixed(2)} %` }]; }
  if (kind === "rv") { const K = rvK(p); stats = [{ l: "Semi-amplitude K", v: `${fmt(K)} m/s` }, { l: "Best instruments", v: "~0.3 to 1 m/s", hint: "approx." }, { l: "Detectable now?", v: K > 1 ? "yes" : "not yet" }]; }
  if (kind === "astrometry") { const A = astroMas(p); stats = [{ l: "Wobble radius", v: `${A.toFixed(3)} mas` }, { l: "Gaia precision", v: "~0.03 to 0.1 mas", hint: "approx." }, { l: "Detectable?", v: A > 0.15 ? "plausibly" : "too small" }]; }
  if (kind === "timing") { const A = timingMs(p); stats = [{ l: "Timing amplitude", v: `${A.toFixed(2)} ms` }, { l: "Typical precision", v: "µs and better" }, { l: "Detectable?", v: A > 0.005 ? "yes" : "no" }]; }
  if (kind === "microlensing") stats = [{ l: "Peak magnification", v: `×${fmt(rvPeak(p.u0))}` }, { l: "Event length (tE)", v: `${p.tE} days` }, { l: "Planet bump", v: p.planet ? "~1 day, schematic" : "off" }];
  if (kind === "imaging") { const h = haloContrast(p.sep, p.coro > 0); stats = [{ l: "Halo at planet", v: h.toExponential(1) }, { l: "Planet contrast", v: (10 ** p.contrast).toExponential(1) }, { l: "Visible?", v: 10 ** p.contrast > h ? "yes" : "lost in glare" }]; }

  return (
    <>
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {KINDS.map((k) => <Chip key={k} active={k === kind} onClick={() => setKind(k)}>{KIND_NAMES[k]}</Chip>)}
      </div>
      <Card title={info.name}>
        <canvas ref={ref} className={canvasCls} style={{ height: 200 }} role="img" aria-label={`${info.name} signal`} />
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {kind === "transit" ? (<><Slider label="Planet radius" value={p.rp} min={0.5} max={15} step={0.1} onChange={(v) => set("rp", v)} format={(v) => `${v.toFixed(1)} R⊕`} /><Slider label="Period" value={p.P} min={1} max={60} step={0.5} onChange={(v) => set("P", v)} format={(v) => `${v} d`} /></>) : null}
          {kind === "rv" ? (<><Slider label="Planet mass (M sin i)" value={p.mp} min={0.01} max={10} step={0.01} onChange={(v) => set("mp", v)} format={(v) => `${v.toFixed(2)} M♃`} /><Slider label="Period" value={p.P} min={1} max={300} step={1} onChange={(v) => set("P", v)} format={(v) => `${v} d`} /></>) : null}
          {kind === "astrometry" ? (<><Slider label="Planet mass" value={p.mp} min={0.5} max={20} step={0.1} onChange={(v) => set("mp", v)} format={(v) => `${v.toFixed(1)} M♃`} /><Slider label="Orbit radius" value={p.a} min={0.5} max={10} step={0.1} onChange={(v) => set("a", v)} format={(v) => `${v.toFixed(1)} AU`} /><Slider label="Distance" value={p.d} min={2} max={100} step={1} onChange={(v) => set("d", v)} format={(v) => `${v} pc`} /></>) : null}
          {kind === "microlensing" ? (<><Slider label="Closest approach u0" value={p.u0} min={0.02} max={1.2} step={0.01} onChange={(v) => set("u0", v)} format={(v) => v.toFixed(2)} /><Slider label="Event length tE" value={p.tE} min={5} max={60} step={1} onChange={(v) => set("tE", v)} format={(v) => `${v} d`} /><Chip active={p.planet > 0} onClick={() => set("planet", p.planet > 0 ? 0 : 1)}>Planet around the lens</Chip></>) : null}
          {kind === "imaging" ? (<><Slider label="Separation from star" value={p.sep} min={0.05} max={2} step={0.01} onChange={(v) => set("sep", v)} format={(v) => `${v.toFixed(2)} "`} /><Slider label="Planet brightness vs star" value={p.contrast} min={-10} max={-3} step={0.1} onChange={(v) => set("contrast", v)} format={(v) => `10^${v.toFixed(1)}`} /><Chip active={p.coro > 0} onClick={() => set("coro", p.coro > 0 ? 0 : 1)}>Coronagraph + extreme AO</Chip></>) : null}
          {kind === "timing" ? (<><Slider label="Planet mass" value={p.mp} min={0.01} max={20} step={0.01} onChange={(v) => set("mp", v)} format={(v) => `${v.toFixed(2)} M⊕`} /><Slider label="Orbit radius" value={p.a} min={0.1} max={3} step={0.01} onChange={(v) => set("a", v)} format={(v) => `${v.toFixed(2)} AU`} /></>) : null}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {stats.map((s) => <Stat key={s.l} label={s.l} value={s.v} hint={s.hint} />)}
        </div>
        <p className="mt-2 text-sm leading-relaxed">{info.signal}</p>
        <p className="mt-1 text-xs text-muted"><span className="text-fg">Best for:</span> {info.best}</p>
        <p className="text-xs text-muted"><span className="text-fg">Limits:</span> {info.limit}</p>
        <p className="text-xs text-muted"><span className="text-fg">Found:</span> {info.found}</p>
        <Note>{kind === "microlensing" ? "The planet bump is schematic. " : ""}{kind === "imaging" ? "Halo profile and coronagraph gain are schematic, not a specific instrument. " : ""}{kind === "transit" ? "Sun-like star, circular orbit, limb darkening ignored. " : ""}Simplified models; magnitudes are real-world order of magnitude.</Note>
      </Card>
    </>
  );
}
const rvPeak = (u0: number) => (u0 * u0 + 2) / (u0 * Math.sqrt(u0 * u0 + 4));

// ---------- Detective ----------
type Round = { kind: Kind; p: P; seed: number };
function makeRound(seed: number): Round {
  const r = mulberry32(seed);
  const kind = KINDS[Math.floor(r() * KINDS.length)];
  const p: P = { ...DEFAULTS[kind] };
  if (kind === "transit") { p.rp = 4 + 10 * r(); p.P = 2 + 10 * r(); }
  if (kind === "rv") { p.mp = 0.3 + 3 * r(); p.P = 3 + 40 * r(); }
  if (kind === "astrometry") { p.mp = 3 + 8 * r(); p.a = 2 + 4 * r(); p.d = 8 + 10 * r(); }
  if (kind === "microlensing") { p.u0 = 0.05 + 0.4 * r(); p.tE = 15 + 25 * r(); p.planet = r() > 0.5 ? 1 : 0; }
  if (kind === "imaging") { p.sep = 0.3 + 1 * r(); p.contrast = -6 + r(); p.coro = 1; }
  if (kind === "timing") { p.mp = 1 + 8 * r(); p.a = 0.2 + 0.5 * r(); }
  return { kind, p, seed };
}

function Detective() {
  const [seed, setSeed] = useState(101);
  const [guess, setGuess] = useState<Kind | null>(null);
  const [follow, setFollow] = useState(NaN);
  const [done, setDone] = useState(false);
  const [score, setScore] = useState({ ok: 0, total: 0 });
  const round = makeRound(seed);
  const ref = useCanvas((ctx, w, h, t) => drawSignal(ctx, w, h, round.kind, round.p, t, { labels: done, noise: round.kind === "imaging" ? 0 : 1, seed: round.seed }), true);

  let truth = NaN, followLabel = "", followUnit = "";
  if (round.kind === "transit") { truth = Math.sqrt(transitInfo(round.p).depth) * 109.1; followLabel = `Dip depth is ${(transitInfo(round.p).depth * 100).toFixed(2)} % of a Sun-like star (1 R☉). Planet radius?`; followUnit = "R⊕"; }
  if (round.kind === "rv") { const K = rvK(round.p); truth = minMassFromK(K, 1, round.p.P); followLabel = `K = ${K.toFixed(1)} m/s, P = ${round.p.P.toFixed(1)} d, star 1 M☉. Minimum planet mass?`; followUnit = "M♃"; }
  void rvSemiAmplitude;
  const hasFollow = round.kind === "transit" || round.kind === "rv";
  const methodOK = guess === round.kind;
  const followOK = hasFollow && isFinite(follow) && Math.abs(follow - truth) / truth < 0.25;

  const submit = () => {
    if (!guess || done) return;
    setDone(true);
    setScore((s) => ({ ok: s.ok + (methodOK ? 1 : 0), total: s.total + 1 }));
  };
  const next = () => { setSeed((s) => s + 1); setGuess(null); setFollow(NaN); setDone(false); };
  const info = DETECT.find((d) => d.id === KEY[round.kind])!;

  return (
    <Card title="Exoplanet detective">
      <p className="mb-2 text-xs text-muted">A telescope delivers this noisy data from an unknown star. Which method produced it? Score: {score.ok} / {score.total}</p>
      <canvas ref={ref} className={canvasCls} style={{ height: 190 }} role="img" aria-label="Mystery detection signal with noise" />
      <div className="mt-2 flex flex-wrap gap-1.5">
        {KINDS.map((k) => (
          <Chip key={k} active={guess === k} onClick={() => !done && setGuess(k)}>{KIND_NAMES[k]}</Chip>
        ))}
      </div>
      {done && hasFollow ? (
        <div className="mt-2">
          <p className="mb-1 text-sm">{followLabel}</p>
          <div className="flex items-end gap-2"><div className="w-32"><NumField label="Your estimate" unit={followUnit} value={follow} onChange={setFollow} /></div></div>
        </div>
      ) : null}
      <div className="mt-2 flex items-center gap-2">
        {!done ? <Btn kind="primary" onClick={submit} disabled={!guess}>Check method</Btn> : <Btn onClick={next}>Next star</Btn>}
        {done ? <span className={`text-sm ${methodOK ? "text-giant" : "text-danger"}`}>{methodOK ? "Correct" : `It was ${KIND_NAMES[round.kind]}`}</span> : null}
      </div>
      {done ? (
        <div className="mt-2 space-y-1">
          <p className="text-sm">{info.signal}</p>
          {hasFollow && isFinite(follow) ? <p className={`text-sm ${followOK ? "text-giant" : "text-danger"}`}>{followOK ? "Good estimate" : "Not within 25%"}: the answer is about {fmt(truth)} {followUnit}.</p> : null}
        </div>
      ) : null}
      <Note>Noise is random and the signals are simplified. {CANVAS_COLORS.bg ? "" : ""}</Note>
    </Card>
  );
}

export function DetectTab() {
  return (
    <div className="flex flex-col gap-3">
      <MethodSim />
      <Detective />
    </div>
  );
}
