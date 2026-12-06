import { useMemo, useState, type ReactNode } from "react";
import { WORLDS, worldEscapeKms, worldGravity } from "@/modules/planetsci/data";
import { nextEclipses } from "@/modules/planetsci/eclipses";
import { drake, fmtSci, torino, probAlone } from "@/modules/planetsci/physics";
import { ImpactCalc } from "./impact-calc";
import { Slider, Note } from "./ui";

const Sec = ({ title, children, open }: { title: string; children: ReactNode; open?: boolean }) => (
  <details open={open} className="rounded-xl border border-border bg-surface-2 p-2"><summary className="min-h-11 min-w-11 cursor-pointer py-1 text-sm font-medium">{title}</summary><div className="mt-2 space-y-2">{children}</div></details>
);

/** Side drawer with the calculators: impact energy, Torino, Drake, gravity table, upcoming eclipses. */
export function PlanetSciPanel({ onClose }: { onClose: () => void }) {
  return (
    <div className="space-y-2 text-sm">
      <div className="flex items-center justify-between"><div className="font-medium">Planetary science tools</div><button type="button" onClick={onClose} className="min-h-11 min-w-11 rounded-lg border border-border px-3 text-xs" aria-label="Close panel">Close</button></div>
      <Sec title="Impact-energy calculator" open><ImpactCalc /></Sec>
      <Sec title="Torino scale"><TorinoTool /></Sec>
      <Sec title="Drake equation"><DrakeTool /></Sec>
      <Sec title="Gravity and escape velocity"><GravityTable /></Sec>
      <Sec title="Upcoming eclipses"><EclipseList /></Sec>
      <Note>Open Explore → Planet Lab for the animated views and missions.</Note>
    </div>
  );
}
function TorinoTool() {
  const [e, setE] = useState(2); const [p, setP] = useState(-2);
  const mt = Math.pow(10, e), pr = Math.pow(10, p);
  return (<><Slider label="Energy" value={e} min={-1} max={7} step={0.1} onChange={setE} show={`${fmtSci(mt)} Mt`} /><Slider label="Impact probability" value={p} min={-8} max={0} step={0.1} onChange={setP} show={pr >= 0.01 ? `${(pr * 100).toFixed(0)}%` : fmtSci(pr)} /><div className="rounded-lg border border-border px-2 py-1">Torino rating: <b>{torino(mt, pr)}</b></div><Note>Simplified reading of the official chart (0 = no hazard, 1 = routine watch, 3-4 = close encounter ≥1% chance of local/regional damage, 8-10 = certain collision). Approximate bands.</Note></>);
}
function DrakeTool() {
  const [v, setV] = useState({ R: 1.5, fp: 1, ne: 0.2, fl: 0.1, fi: 0.1, fc: 0.1, L: 1000 });
  const n = drake(v);
  const sl = (k: keyof typeof v, name: string, lo: number, hi: number) => <Slider label={name} value={Math.log10(v[k])} min={lo} max={hi} step={0.05} onChange={(x) => setV({ ...v, [k]: Math.pow(10, x) })} show={fmtSci(v[k])} />;
  return (<>{sl("R", "R*", -0.3, 1.5)}{sl("fp", "fp", -1, 0)}{sl("ne", "nₑ", -2, 1)}{sl("fl", "fl", -10, 0)}{sl("fi", "fi", -6, 0)}{sl("fc", "fc", -3, 0)}{sl("L", "L (years)", 1, 9)}<div className="rounded-lg border border-border px-2 py-1">N ≈ <b>{fmtSci(n)}</b> · chance alone {(probAlone(n) * 100).toFixed(2)}%</div><Note>Only the first factors are measured; the rest are guesses.</Note></>);
}
function GravityTable() {
  const rows = useMemo(() => WORLDS.map((w) => ({ n: w.name, g: worldGravity(w), v: worldEscapeKms(w) })), []);
  return (<div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr className="text-left text-muted"><th>World</th><th>g (m/s²)</th><th>v_esc (km/s)</th></tr></thead><tbody>{rows.map((r) => <tr key={r.n}><td>{r.n}</td><td>{r.g.toFixed(2)}</td><td>{r.v.toFixed(1)}</td></tr>)}</tbody></table><p className="mt-1 text-[11px] text-muted">Gas/ice giants at the 1-bar level. Rounded fact-sheet values (2024).</p></div>);
}
function EclipseList() {
  const list = useMemo(() => nextEclipses(new Date(), 8), []);
  return (<><ul className="space-y-0.5 text-xs">{list.map((e) => <li key={e.jd} className="flex justify-between"><span>{e.date.toISOString().slice(0, 10)}</span><span className="capitalize">{e.kind}</span></li>)}</ul><Note>Mean-element calculation (Meeus), ±~10 min; verify with NASA for visibility.</Note></>);
}
