import { useState } from "react";
import { SITES, PAKISTAN, siteBonusMps } from "@/modules/launch/sites";
import type { SiteFact } from "@/modules/launch/content-types";
import { Btn, Card, Stat, Tag, Approx, cx } from "./ui";

type Poly = number[]; // flat lon,lat pairs
const LAND: Poly[] = [
  [-168,66,-162,70,-141,70,-125,70,-110,73,-95,72,-82,69,-80,63,-93,61,-94,57,-82,55,-79,52,-78,62,-72,62,-65,60,-60,55,-56,52,-66,49,-61,46,-70,43,-70,41,-75,38,-76,35,-81,31,-80,26,-82,26,-84,30,-89,30,-94,29,-97,26,-97,22,-95,19,-91,19,-90,21,-87,21,-88,16,-84,15,-83,10,-79,9,-80,7,-85,10,-87,13,-92,15,-96,16,-105,20,-106,23,-110,27,-113,31,-115,30,-110,23,-112,25,-115,29,-117,33,-121,35,-124,40,-124,47,-128,51,-134,57,-141,60,-150,61,-152,58,-158,57,-165,55,-160,59,-165,62,-166,65],
  [-80,9,-77,8,-72,12,-65,10,-60,8,-52,5,-50,0,-45,-2,-35,-5,-35,-9,-39,-14,-41,-22,-48,-26,-53,-34,-58,-35,-57,-39,-65,-41,-65,-47,-68,-51,-69,-55,-73,-53,-75,-47,-73,-40,-71,-30,-70,-18,-76,-14,-81,-6,-80,-2,-78,2,-77,7],
  [-10,36,-9,43,-2,44,-4,48,2,51,8,54,9,57,12,56,11,59,18,60,21,65,25,66,30,70,40,68,45,68,60,70,70,73,80,73,100,77,112,74,130,72,140,72,160,70,170,70,180,68,180,65,170,60,163,58,156,51,155,57,142,59,135,55,140,48,131,43,127,40,129,35,125,38,122,40,119,37,122,31,120,26,115,22,108,21,106,17,109,12,105,9,100,13,99,8,103,2,101,4,98,12,98,16,94,17,92,22,88,22,80,15,77,8,73,17,70,21,66,25,57,25,56,27,50,30,48,29,51,25,56,24,59,22,52,16,43,13,39,21,35,28,34,31,36,36,30,36,27,37,26,41,23,40,24,37,21,37,19,42,14,45,12,45,16,40,10,44,3,43,0,39,-5,36],
  [-17,21,-16,28,-10,30,-6,36,10,37,11,33,20,31,32,31,34,28,38,22,43,12,51,12,46,4,40,-3,39,-10,41,-16,35,-24,33,-27,27,-33,20,-35,17,-30,12,-17,13,-8,9,-1,9,4,4,6,-8,4,-13,8,-17,14],
  [114,-22,122,-18,130,-12,137,-12,141,-17,146,-19,153,-26,151,-34,146,-39,140,-38,135,-35,130,-31,124,-33,115,-34,113,-26],
  [-55,60,-45,60,-20,70,-20,82,-60,82,-72,78,-58,70],
  [-180,-70,-90,-72,0,-68,90,-67,180,-70,180,-90,-180,-90],
  [130,31,135,34,140,36,142,40,141,45,145,44,140,41,139,36,133,33],
  [-5,50,1,51,0,54,-3,58,-6,56,-3,54,-5,52],
  [44,-25,47,-25,50,-15,49,-12,44,-17],
  [109,1,117,7,119,1,116,-4,110,-3],
];
const PATHS = LAND.map((p) => {
  let d = "";
  for (let i = 0; i < p.length; i += 2) d += `${i ? "L" : "M"}${(p[i] + 180).toFixed(1)} ${(90 - p[i + 1]).toFixed(1)}`;
  return d + "Z";
});

function Dial({ range, lat }: { range?: [number, number]; lat: number }) {
  const r = 38, c = 45;
  const pt = (a: number, rr = r) => [c + rr * Math.sin((a * Math.PI) / 180), c - rr * Math.cos((a * Math.PI) / 180)];
  const arc = range ? (() => { const [x1, y1] = pt(range[0]), [x2, y2] = pt(range[1]); return `M${c} ${c} L${x1} ${y1} A${r} ${r} 0 ${range[1] - range[0] > 180 ? 1 : 0} 1 ${x2} ${y2} Z`; })() : "";
  return (
    <svg viewBox="0 0 90 90" className="h-24 w-24" role="img" aria-label={range ? `Allowed launch azimuths ${range[0]} to ${range[1]} degrees from north` : "Launch azimuth dial"}>
      <circle cx={c} cy={c} r={r} fill="none" stroke="#2c353d" />
      {arc ? <path d={arc} fill="rgba(227,164,69,.35)" stroke="#e3a445" /> : null}
      <text x={c} y="8" textAnchor="middle" fontSize="7" fill="#8d948c">N</text><text x="85" y={c + 2} textAnchor="end" fontSize="7" fill="#8d948c">E</text>
      <text x={c} y="88" textAnchor="middle" fontSize="7" fill="#8d948c">S</text><text x="5" y={c + 2} fontSize="7" fill="#8d948c">W</text>
      <text x={c} y={c + 3} textAnchor="middle" fontSize="7" fill="#e3a445">{lat.toFixed(0)}°</text>
    </svg>
  );
}

export function SitesView({ onUseSite }: { onUseSite: (id: string) => void }) {
  const [sel, setSel] = useState<SiteFact>(SITES[0]);
  return (
    <div className="space-y-3">
      <Card title="Launch sites of the world">
        <svg viewBox="0 0 360 180" className="w-full rounded-lg bg-[#0d1a24]" role="group" aria-label="Schematic world map of ten launch sites">
          <title>Schematic world map with launch sites</title>
          {[-60, -30, 0, 30, 60].map((la) => <line key={la} x1="0" x2="360" y1={90 - la} y2={90 - la} stroke={la === 0 ? "#2f5870" : "#16303f"} strokeWidth="0.3" />)}
          {[-120, -60, 0, 60, 120].map((lo) => <line key={lo} y1="0" y2="180" x1={lo + 180} x2={lo + 180} stroke="#16303f" strokeWidth="0.3" />)}
          {PATHS.map((d, i) => <path key={i} d={d} fill="#27414d" stroke="#3b6073" strokeWidth="0.4" />)}
          {SITES.map((s) => {
            const x = s.lon + 180, y = 90 - s.lat, on = s.id === sel.id;
            return (
              <g key={s.id} tabIndex={0} role="button" aria-label={`${s.name}, ${s.country}`} aria-pressed={on} onClick={() => setSel(s)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel(s); } }} className="cursor-pointer outline-none">
                <circle cx={x} cy={y} r="7" fill="transparent" />
                <circle cx={x} cy={y} r={on ? 3 : 2} fill={on ? "#e3a445" : "#ff7a5a"} stroke="#fff" strokeWidth="0.4" />
                <text x={x + 3.5} y={y + 1} fontSize="4.2" fill={on ? "#e3a445" : "#cfd6dc"} style={{ pointerEvents: "none" }}>{s.short}</text>
              </g>
            );
          })}
        </svg>
        <Approx>Schematic map: coastlines simplified for drawing. Pins are tappable.</Approx>
        <div className="mt-2 flex flex-wrap gap-1.5">{SITES.map((s) => <Btn key={s.id} small active={s.id === sel.id} onClick={() => setSel(s)}>{s.short}</Btn>)}</div>
      </Card>
      <Card title={sel.name} right={<Tag>{sel.country}</Tag>}>
        <div className="flex gap-3">
          <Dial range={sel.azimuthRangeDeg} lat={sel.lat} />
          <div className="grid flex-1 grid-cols-2 gap-1.5 self-start">
            <Stat label="Latitude" value={`${sel.lat.toFixed(1)}°`} />
            <Stat label="Earth-spin bonus (east)" value={siteBonusMps(sel.lat, 90).toFixed(0)} unit="m/s" />
            <Stat label="Azimuth range" value={sel.azimuthRangeDeg ? `${sel.azimuthRangeDeg[0]}-${sel.azimuthRangeDeg[1]}°` : "varies"} />
          </div>
        </div>
        <p className="mt-2 text-xs text-muted">Typical inclinations: {sel.inclinations}</p>
        <p className="mt-1 text-sm">{sel.summary}</p>
        <p className="mt-1 text-xs text-muted">Operator: {sel.operator}{sel.firstLaunch ? ` · First launch: ${sel.firstLaunch}` : ""}</p>
        <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs text-muted">{sel.facts.map((f) => <li key={f}>{f}</li>)}</ul>
        <div className="mt-2 text-xs"><span className="text-muted">Notable launches: </span>{sel.notableLaunches.join(" · ")}</div>
        <Btn small tone="primary" className="mt-2" onClick={() => onUseSite(sel.id)}>Launch from here</Btn>
      </Card>
      <Card title="Pakistan's space programme" right={<Tag>as of {PAKISTAN.asOf}</Tag>}>
        <p className="text-sm">{PAKISTAN.intro}</p>
        <ol className="mt-2 space-y-1.5 border-l border-border pl-3">
          {PAKISTAN.timeline.map((t, i) => (
            <li key={i} className="text-xs"><span className="font-mono text-primary">{t.date}</span> <span className="text-muted">{t.text}</span></li>
          ))}
        </ol>
        <div className="mt-2 rounded-lg border border-amber-500/40 p-2 text-xs"><div className="mb-1 font-semibold text-amber-300">Notes and caveats</div><ul className="list-disc space-y-0.5 pl-4 text-muted">{PAKISTAN.notes.map((n) => <li key={n}>{n}</li>)}</ul></div>
        <div className="mt-2 text-xs"><div className="mb-0.5 text-muted">Sources (checked {PAKISTAN.asOf}; verify against current news):</div><ul className="space-y-0.5">{PAKISTAN.sources.map((s) => <li key={s.url}><a className="text-primary underline" href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a></li>)}</ul></div>
      </Card>
      <span className={cx("hidden")} />
    </div>
  );
}
