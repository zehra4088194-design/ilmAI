import { useState } from "react";
import { CEPHEID_NOTE, HUBBLE_TENSION } from "@/modules/observe/data";
import {
  CANDLES, cepheidAbsMag, distanceFromModulus, distanceLowZ, fmt, fmtDistance, fracDistErrFromMag, parallaxDistanceError, parallaxToPc,
} from "@/modules/observe/physics";
import { CANVAS_COLORS, useCanvas } from "./use-canvas";
import { Card, Chip, Note, NumField, Stat, canvasCls } from "./ui";

const RUNGS: { id: string; name: string; lo: number; hi: number; color: string }[] = [
  { id: "parallax", name: "Parallax", lo: 1, hi: 1e4, color: "#e3a445" },
  { id: "rrlyrae", name: "RR Lyrae", lo: 1e2, hi: 1.5e6, color: "#8eb6c6" },
  { id: "cepheid", name: "Cepheids", lo: 1e3, hi: 4e7, color: "#73967a" },
  { id: "trgb", name: "TRGB", lo: 1e5, hi: 5e7, color: "#d08a4c" },
  { id: "sn1a", name: "Type Ia SN", lo: 2e7, hi: 2e9, color: "#e36a4a" },
  { id: "redshift", name: "Redshift (Hubble flow)", lo: 5e7, hi: 1e10, color: "#b69cf0" },
];
const MARKS: [number, string][] = [[1, "1 pc"], [1e3, "1 kpc"], [1e6, "1 Mpc"], [1e9, "1 Gpc"]];

export function DistanceTab() {
  const [rung, setRung] = useState("cepheid");
  const [pMas, setPMas] = useState(10);
  const [pErr, setPErr] = useState(0.03);
  const [m, setM] = useState(15.2);
  const [period, setPeriod] = useState(20);
  const [A, setA] = useState(0.1);
  const [z, setZ] = useState(0.05);
  const [H0, setH0] = useState(70);

  let dPc = NaN, errPc = NaN, absM: number | null = null, note = "";
  if (rung === "parallax") {
    const p = pMas / 1000;
    dPc = parallaxToPc(p);
    errPc = parallaxDistanceError(p, pErr / 1000);
    note = pMas / pErr < 5 ? "Parallax signal-to-noise below 5: 1/p is a biased distance estimate, use a Bayesian prior." : "";
  } else if (rung === "redshift") {
    dPc = distanceLowZ(z, H0) * 1e6;
    errPc = dPc * 0.05;
    note = z > 0.1 ? "z is not small: c·z/H0 over-estimates distance. Use the cosmology calculator in the Redshift tab." : "Peculiar velocities of ~300 km/s add error for nearby galaxies.";
  } else {
    const c = CANDLES.find((x) => x.id === rung)!;
    absM = rung === "cepheid" ? cepheidAbsMag(period) : c.M;
    dPc = distanceFromModulus(m, absM, A);
    errPc = dPc * fracDistErrFromMag(c.sigma);
    const [lo, hi] = c.rangeMpc;
    if (dPc / 1e6 < lo || dPc / 1e6 > hi) note = `Outside the usual range of this method (${fmt(lo)} to ${fmt(hi)} Mpc).`;
  }
  const rungDef = RUNGS.find((r) => r.id === rung)!;

  const ladder = useCanvas((ctx, w, h) => {
    const lo = 0, hi = 10.3;
    const X = (pc: number) => 6 + ((Math.log10(pc) - lo) / (hi - lo)) * (w - 12);
    ctx.font = "11px sans-serif";
    const rowH = (h - 26) / RUNGS.length;
    RUNGS.forEach((r, i) => {
      const y = 4 + i * rowH;
      ctx.fillStyle = r.color;
      ctx.globalAlpha = r.id === rung ? 1 : 0.5;
      ctx.fillRect(X(r.lo), y, X(r.hi) - X(r.lo), rowH - 5);
      ctx.globalAlpha = 1;
      ctx.fillStyle = CANVAS_COLORS.bg;
      const tx = X(r.lo) + 4;
      ctx.fillText(r.name, Math.min(tx, w - ctx.measureText(r.name).width - 4), y + rowH - 9);
    });
    ctx.fillStyle = CANVAS_COLORS.muted;
    for (const [pc, s] of MARKS) { ctx.fillRect(X(pc), h - 22, 1, 5); ctx.fillText(s, X(pc) - 4, h - 8); }
    if (isFinite(dPc) && dPc > 0) {
      const x = X(Math.min(Math.max(dPc, 1), 1e10));
      ctx.strokeStyle = CANVAS_COLORS.text;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h - 22); ctx.stroke();
    }
  });

  const tension = useCanvas((ctx, w, h) => {
    const lo = 64, hi = 77;
    const X = (v: number) => 12 + ((v - lo) / (hi - lo)) * (w - 24);
    ctx.font = "11px sans-serif";
    ctx.strokeStyle = CANVAS_COLORS.grid;
    for (let v = 65; v <= 77; v += 2) { ctx.beginPath(); ctx.moveTo(X(v), 4); ctx.lineTo(X(v), h - 18); ctx.stroke(); ctx.fillStyle = CANVAS_COLORS.muted; ctx.fillText(`${v}`, X(v) - 6, h - 5); }
    HUBBLE_TENSION.points.forEach((p, i) => {
      const y = 22 + i * ((h - 46) / 2);
      ctx.strokeStyle = p.color; ctx.fillStyle = p.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(X(p.H0 - p.err), y); ctx.lineTo(X(p.H0 + p.err), y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(X(p.H0 - p.err), y - 4); ctx.lineTo(X(p.H0 - p.err), y + 4); ctx.moveTo(X(p.H0 + p.err), y - 4); ctx.lineTo(X(p.H0 + p.err), y + 4); ctx.stroke();
      ctx.beginPath(); ctx.arc(X(p.H0), y, 4, 0, 7); ctx.fill();
      ctx.lineWidth = 1;
      ctx.fillText(`${p.label}: ${p.H0} ± ${p.err}`, Math.min(w - 190, Math.max(4, X(p.H0) - 70)), y - 8);
    });
  });

  return (
    <div className="flex flex-col gap-3">
      <Card title="The ladder">
        <canvas ref={ladder} className={canvasCls} style={{ height: 160 }} role="img" aria-label="Distance ladder: range of each method on a log scale" />
        <Note>Each rung calibrates the next. Ranges are typical and approximate; they overlap so rungs can be cross-checked.</Note>
      </Card>
      <Card title="Distance calculator">
        <div className="mb-2 flex flex-wrap gap-1.5">
          {RUNGS.map((r) => <Chip key={r.id} active={r.id === rung} color={r.color} onClick={() => setRung(r.id)}>{r.name.replace(" (Hubble flow)", "")}</Chip>)}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {rung === "parallax" ? (
            <>
              <NumField label="Parallax" unit="mas" value={pMas} onChange={setPMas} />
              <NumField label="Uncertainty" unit="mas" value={pErr} onChange={setPErr} />
            </>
          ) : rung === "redshift" ? (
            <>
              <NumField label="Redshift z" value={z} onChange={setZ} />
              <NumField label="H0" unit="km/s/Mpc" value={H0} onChange={setH0} />
            </>
          ) : (
            <>
              <NumField label="Apparent magnitude m" value={m} onChange={setM} />
              <NumField label="Extinction A" unit="mag" value={A} onChange={setA} />
              {rung === "cepheid" ? <NumField label="Period" unit="days" value={period} onChange={setPeriod} /> : null}
            </>
          )}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Stat label="Distance" value={isFinite(dPc) && dPc > 0 ? fmtDistance(dPc) : "enter valid values"} />
          <Stat label="± uncertainty" value={isFinite(errPc) && dPc > 0 ? `${fmt(errPc / dPc * 100, 2)} %` : "—"} hint={rung === "redshift" ? "5% assumed (peculiar velocities)" : rung === "parallax" ? "from the parallax error" : "from calibration scatter"} />
          {absM !== null ? <Stat label="Absolute mag M" value={(Number.isFinite(absM) ? absM.toFixed(2) : "—")} hint={rungDef.name} /> : null}
          {isFinite(dPc) && dPc > 0 ? <Stat label="Light travel" value={`${fmt(dPc * 3.26156, 3)} years`} /> : null}
        </div>
        {note ? <Note tone="warn">{note}</Note> : null}
        <Note>
          {rung === "cepheid" ? CEPHEID_NOTE + " Here M_V = −2.43 (log P − 1) − 4.05, scatter about 0.3 mag." : ""}
          {rung === "rrlyrae" ? "RR Lyrae have M_V ≈ +0.6 (approximate), good to ~0.2 mag." : ""}
          {rung === "trgb" ? "Edge in the red-giant branch at M_I ≈ −4.05 (approximate)." : ""}
          {rung === "sn1a" ? "After light-curve standardisation Type Ia peak M_B ≈ −19.25 (approximate)." : ""}
          {rung === "parallax" ? "d = 1/p with p in arcseconds and d in parsecs. Error grows as d²; Gaia reaches roughly 0.02 to 0.1 mas." : ""}
          {rung === "redshift" ? "Hubble's law: d = c z / H0, valid for z ≪ 1." : ""}
        </Note>
      </Card>
      <Card title="The Hubble tension: error bars">
        <canvas ref={tension} className={canvasCls} style={{ height: 120 }} role="img" aria-label="Three measurements of the Hubble constant with error bars" />
        <Note>{HUBBLE_TENSION.note}</Note>
        <Note>Values: {HUBBLE_TENSION.asOf}; km/s/Mpc; 1σ.</Note>
      </Card>
    </div>
  );
}
