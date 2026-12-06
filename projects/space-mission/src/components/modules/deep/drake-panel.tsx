import { useMemo, useState } from "react";
import { DEFAULT_RANGES, DRAKE_PRESETS, drake, drakeMonteCarlo, type DrakeParams } from "@/modules/deep/drake";
import { Chip, Note, Slider } from "./ui";

type Tab = "drake" | "fermi" | "seti";

type Spec = { key: keyof DrakeParams; label: string; log: boolean; min: number; max: number; step: number; q: string };
const SPECS: Spec[] = [
  { key: "rStar", label: "R*  Stars born per year", log: true, min: 0, max: 1.1, step: 0.02, q: "Milky Way: roughly a few per year." },
  { key: "fp", label: "fp  Stars with planets", log: false, min: 0, max: 1, step: 0.01, q: "Surveys suggest most stars have planets." },
  { key: "ne", label: "ne  Habitable planets per system", log: true, min: -2, max: 0.5, step: 0.05, q: "Estimates: ~0.1 or less to ~1 per star, depending on definition." },
  { key: "fl", label: "fl  Fraction that develop life", log: true, min: -10, max: 0, step: 0.1, q: "Unknown. We have one example." },
  { key: "fi", label: "fi  Fraction that become intelligent", log: true, min: -6, max: 0, step: 0.1, q: "Unknown. One example." },
  { key: "fc", label: "fc  Fraction that send detectable signals", log: true, min: -3, max: 0, step: 0.05, q: "Unknown." },
  { key: "lifetime", label: "L  Years a civilisation stays detectable", log: true, min: 1, max: 9, step: 0.1, q: "Unknown. We have been detectable for ~100 years." },
];

const toSlider = (s: Spec, v: number) => (s.log ? Math.log10(Math.max(v, 1e-12)) : v);
const fromSlider = (s: Spec, v: number) => (s.log ? Math.pow(10, v) : v);
const fmtVal = (v: number) => (v >= 100 ? Math.round(v).toLocaleString("en-US") : v >= 1 ? v.toFixed(1) : v >= 0.01 ? v.toFixed(3) : v.toExponential(1));

const FERMI = [
  { t: "Rare Earth", d: "Complex life needs many lucky conditions, so we may be the first or only. (Not testable yet.)" },
  { t: "The Great Filter", d: "Some step is extremely hard. If it is behind us we are lucky. If it is ahead, that is worrying. (Robin Hanson, 1998. Speculative.)" },
  { t: "They are too far or too quiet", d: "Interstellar distances are vast and our searches have covered only a tiny part of the sky, frequencies and time." },
  { t: "We are early", d: "The Universe may only recently have become friendly to life, so nobody has had time to spread. (One proposal among several.)" },
  { t: "Zoo, dark forest and others", d: "Aliens may be hiding or avoiding us. These ideas are fun but cannot currently be tested." },
  { t: "Rethinking the numbers", d: "A 2018 study (Sandberg, Drexler and Ord) argued that once you include our uncertainty honestly, a quiet galaxy is not surprising." },
];

export default function DrakePanel({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("drake");
  const [params, setParams] = useState<DrakeParams>(DRAKE_PRESETS[0]!.params);
  const [presetId, setPresetId] = useState<string>(DRAKE_PRESETS[0]!.id);
  const n = drake(params);
  const mc = useMemo(() => drakeMonteCarlo(DEFAULT_RANGES, 4000, 1961), []);
  const preset = DRAKE_PRESETS.find((p) => p.id === presetId);

  return (
    <div className="space-y-3 text-sm text-[#e7e2d6]">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">Drake, Fermi and SETI</h2>
        <button type="button" onClick={onClose} className="min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-3" aria-label="Close panel">Close</button>
      </div>
      <Note tone="warn">Speculative. This is a thinking tool, not a prediction. Most inputs are unknown by many orders of magnitude.</Note>
      <div className="flex flex-wrap gap-1.5">
        <Chip active={tab === "drake"} onClick={() => setTab("drake")}>Drake equation</Chip>
        <Chip active={tab === "fermi"} onClick={() => setTab("fermi")}>Fermi paradox</Chip>
        <Chip active={tab === "seti"} onClick={() => setTab("seti")}>SETI &amp; Wow!</Chip>
      </div>
      {tab === "drake" ? (
        <>
          <p className="text-xs leading-snug text-muted">N = R* × fp × ne × fl × fi × fc × L estimates how many civilisations in the Milky Way might be detectable right now. Frank Drake wrote it in 1961 to organise a meeting, not to give an answer.</p>
          <div className="flex flex-wrap gap-1.5">
            {DRAKE_PRESETS.map((p) => (
              <Chip key={p.id} active={presetId === p.id} onClick={() => { setPresetId(p.id); setParams(p.params); }}>{p.label}</Chip>
            ))}
          </div>
          {preset ? <p className="text-[11px] text-muted">{preset.note}</p> : null}
          {SPECS.map((s) => (
            <div key={s.key}>
              <Slider label={s.label} value={toSlider(s, params[s.key])} min={s.min} max={s.max} step={s.step} onChange={(v) => { setPresetId(""); setParams((p) => ({ ...p, [s.key]: fromSlider(s, v) })); }} format={() => fmtVal(params[s.key])} />
              <p className="text-[10px] text-muted">{s.q}</p>
            </div>
          ))}
          <div className="rounded-lg border border-border bg-surface-2 p-3 text-center">
            <div className="text-xs text-muted">Detectable civilisations in the galaxy, N</div>
            <div className="text-3xl font-semibold tabular-nums text-primary">{fmtVal(n)}</div>
            <p className="mt-1 text-[11px] text-muted">{n < 1 ? "Less than one: we would probably be alone in the galaxy." : n < 10 ? "A handful, spread across 100,000 light-years." : "Many, so the sky should not be silent."}</p>
          </div>
          <div className="rounded-lg border border-border bg-surface-2 p-3">
            <p className="text-xs font-medium">Honest uncertainty</p>
            <p className="mt-1 text-[11px] leading-snug text-muted">
              Draw each factor at random from a wide, illustrative range ({mc.samples.toLocaleString("en-US")} draws). The middle outcome is N ≈ {fmtVal(mc.median)}, but the 10th to 90th percentile spans {fmtVal(mc.p10)} to {fmtVal(mc.p90)}, and about {Math.round(mc.probBelowOne * 100)}% of draws give N below 1. The ranges are my illustrative choices, not published priors.
            </p>
          </div>
        </>
      ) : null}
      {tab === "fermi" ? (
        <>
          <Note>
            <b>The paradox:</b> the Galaxy is ~13 billion years old and a single spacefaring species could cross it in a few million years. Physicist Enrico Fermi's 1950 lunch question is usually paraphrased as "Where is everybody?"
          </Note>
          <ul className="space-y-2">
            {FERMI.map((f) => (
              <li key={f.t} className="rounded-lg border border-border bg-surface-2 p-2">
                <p className="text-xs font-medium">{f.t}</p>
                <p className="text-[11px] leading-snug text-muted">{f.d}</p>
              </li>
            ))}
          </ul>
          <p className="text-[10px] text-muted">All of these are hypotheses. None has evidence strong enough to choose between them.</p>
        </>
      ) : null}
      {tab === "seti" ? (
        <>
          <Note>
            <b>The Wow! signal:</b> on 15 August 1977 Ohio State's Big Ear radio telescope recorded a ~72-second narrow-band burst near the hydrogen line (1420 MHz) from the direction of Sagittarius. Astronomer Jerry Ehman circled the data and wrote "Wow!". It has never been heard again, and its origin is unexplained. It is not evidence of aliens.
          </Note>
          <ul className="space-y-2 text-[11px] leading-snug text-muted">
            <li className="rounded-lg border border-border bg-surface-2 p-2"><b className="text-[#e7e2d6]">Project Ozma (1960):</b> Frank Drake's first radio search, aimed at two nearby Sun-like stars.</li>
            <li className="rounded-lg border border-border bg-surface-2 p-2"><b className="text-[#e7e2d6]">Arecibo message (1974):</b> a brief binary message sent toward the cluster M13, ~25,000 light-years away.</li>
            <li className="rounded-lg border border-border bg-surface-2 p-2"><b className="text-[#e7e2d6]">Breakthrough Listen (2015-):</b> a large modern search that scans nearby stars and the Galactic plane across many frequencies.</li>
            <li className="rounded-lg border border-border bg-surface-2 p-2"><b className="text-[#e7e2d6]">BLC1 (2019-2021):</b> an intriguing signal near Proxima Centauri that turned out to be human radio interference.</li>
            <li className="rounded-lg border border-border bg-surface-2 p-2"><b className="text-[#e7e2d6]">Technosignatures:</b> besides radio, searches look for lasers, waste heat and atmospheric pollutants. None has been found.</li>
          </ul>
          <p className="text-[10px] text-muted">No confirmed extraterrestrial signal has ever been detected.</p>
        </>
      ) : null}
    </div>
  );
}
