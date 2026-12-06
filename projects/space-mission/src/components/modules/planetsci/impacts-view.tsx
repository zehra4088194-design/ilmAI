import { useMemo, useState } from "react";
import { FAMOUS } from "@/modules/planetsci/data";
import { impact } from "@/modules/planetsci/physics";
import { ImpactCalc, DEFAULT_IMPACT } from "./impact-calc";
import { Stage, ViewShell, Btn, Note, label, circle, hash, type DrawFn } from "./ui";
import type { ImpactInput } from "@/modules/planetsci/physics";

const NE = 70;
const ex = new Float32Array(NE), ev = new Float32Array(NE), ea = new Float32Array(NE);
for (let i = 0; i < NE; i++) { ex[i] = (hash(i) * 2 - 1); ev[i] = 0.5 + hash(i + 50) * 0.7; ea[i] = 0.6 + hash(i + 90) * 0.7; }

export function ImpactsView() {
  const [v, setV] = useState<ImpactInput>(DEFAULT_IMPACT);
  const [famous, setFamous] = useState<string | null>(null);
  const res = useMemo(() => impact(v), [v]);
  const f = famous ? FAMOUS.find((x) => x.id === famous) : null;
  const D = res.craterDiameterKm ?? 0, Dtc = res.transientDiameterKm ?? 0;
  const draw: DrawFn = (ctx, W, H, t) => {
    const ground = H * 0.55, cx = W / 2, cyc = 9; // 9 s loop
    const ph = (t % cyc) / cyc;
    const sky = ctx.createLinearGradient(0, 0, 0, ground); sky.addColorStop(0, v.atmosphere === false ? "#05060a" : "#10243c"); sky.addColorStop(1, v.atmosphere === false ? "#12151c" : "#2a4a6a"); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, ground);
    ctx.fillStyle = "#6a5a48"; ctx.fillRect(0, ground, W, H - ground);
    ctx.fillStyle = "#4e4236"; ctx.fillRect(0, ground + (H - ground) * 0.45, W, (H - ground) * 0.55);
    const Rf = Math.min(W * 0.42, 190); // pixels for final crater radius (scale shown below)
    const rIn = res.outcome === "airburst" ? 0 : Math.max(8, Rf);
    const bowl = (r: number, depth: number, rim: number) => {
      ctx.beginPath(); ctx.moveTo(0, ground);
      for (let x = -W / 2; x <= W / 2; x += 6) {
        const u = Math.abs(x) / r; let y = 0;
        if (u < 1) y = depth * (1 - u * u); else y = -rim * Math.exp(-(u - 1) * 3);
        ctx.lineTo(cx + x, ground + y);
      }
      ctx.lineTo(W, ground); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fillStyle = "#6a5a48"; ctx.fill();
    };
    if (res.outcome === "airburst") {
      const bx = cx, by = ground - Math.min(ground - 40, 60 + (res.burstAltitudeKm ?? 20) * 4);
      const p = Math.min(1, ph / 0.35);
      if (ph < 0.35) { circle(ctx, cx - (1 - p) * W * 0.4, by - (1 - p) * H * 0.3, 4, "#ffd7a0"); ctx.strokeStyle = "rgba(255,200,120,0.6)"; ctx.beginPath(); ctx.moveTo(cx - (1 - p) * W * 0.4, by - (1 - p) * H * 0.3); ctx.lineTo(cx - (1 - p) * W * 0.4 - 50, by - (1 - p) * H * 0.3 - 30); ctx.stroke(); }
      else { const q = (ph - 0.35) / 0.65; circle(ctx, bx, by, 8 + q * 60, `rgba(255,200,120,${0.9 * (1 - q)})`); ctx.strokeStyle = `rgba(255,255,255,${0.6 * (1 - q)})`; ctx.beginPath(); ctx.arc(bx, by, 20 + q * W * 0.4, 0.2, Math.PI - 0.2); ctx.stroke(); }
      label(ctx, `airburst ~${(res.burstAltitudeKm ?? 0).toFixed(0)} km up: shock wave, no crater`, W / 2, 18, "#e7e2d6", 12, "center");
      return;
    }
    // stages
    let depth = 0, r = 0, rim = 0, stage = "";
    const maxDepth = Rf * (res.complex ? 0.45 : 0.9), tr = Rf * 0.75;
    if (ph < 0.15) { stage = "1 · contact"; }
    else if (ph < 0.4) { const q = (ph - 0.15) / 0.25; r = tr * Math.sqrt(q); depth = maxDepth * 1.4 * q; rim = 8 * q; stage = "2 · excavation (transient cavity)"; }
    else if (ph < 0.7) { const q = (ph - 0.4) / 0.3; r = tr + (Rf - tr) * q; depth = maxDepth * 1.4 - (maxDepth * 1.4 - maxDepth) * q; rim = 8 + 10 * q; stage = res.complex ? "3 · collapse: walls slump, peak rebounds" : "3 · collapse and settling"; }
    else { r = Rf; depth = maxDepth; rim = 18; stage = "4 · final crater"; }
    if (r > 0) bowl(r, depth, rim);
    if (res.complex && ph > 0.5) { const q = Math.min(1, (ph - 0.5) / 0.3); ctx.fillStyle = "#7a6a58"; ctx.beginPath(); ctx.moveTo(cx - Rf * 0.18, ground + depth); ctx.lineTo(cx, ground + depth - q * depth * 0.8); ctx.lineTo(cx + Rf * 0.18, ground + depth); ctx.closePath(); ctx.fill(); }
    // incoming
    if (ph < 0.15) { const q = ph / 0.15; const y = (ground - 8) * q; circle(ctx, cx, y, 6, "#ffd7a0"); ctx.fillStyle = "rgba(255,180,100,0.5)"; ctx.fillRect(cx - 2, y - 40, 4, 40); }
    // ejecta, ballistic, analytic
    if (ph >= 0.15) {
      const tt = (ph - 0.15) * cyc;
      for (let i = 0; i < NE; i++) {
        const sp = ev[i] * Rf * 1.5, x0 = ex[i] * Rf * 0.4; const vx = (ex[i] >= 0 ? 1 : -1) * sp * 0.55 * ea[i], vy = sp * 0.9 * ea[i];
        const x = x0 + vx * tt * 0.5, y = vy * tt * 0.5 - 0.5 * (Rf * 1.1) * (tt * 0.5) ** 2;
        const yy = Math.max(-1, y); const landed = y < 0;
        ctx.fillStyle = landed ? "rgba(122,106,88,0.9)" : "rgba(255,190,110,0.85)";
        ctx.fillRect(cx + x, ground - yy - (landed ? 0 : 0), 2.5, 2.5);
      }
    }
    if (ph >= 0.15 && ph < 0.3) circle(ctx, cx, ground, 10 + (ph - 0.15) * 400, `rgba(255,220,150,${0.8 - (ph - 0.15) * 5})`);
    label(ctx, stage, W / 2, 18, "#e7e2d6", 12, "center");
    // scale bar: crater diameter
    ctx.fillStyle = "#e3a445"; ctx.fillRect(cx - Rf, H - 24, 2 * Rf, 2);
    label(ctx, `final crater ≈ ${D >= 1 ? D.toFixed(1) + " km" : (D * 1000).toFixed(0) + " m"} wide (transient ${Dtc >= 1 ? Dtc.toFixed(1) + " km" : (Dtc * 1000).toFixed(0) + " m"})`, cx, H - 10, "#e3a445", 11, "center");
  };
  return (
    <ViewShell stage={<Stage draw={draw} />}>
      {f ? (<div className="space-y-1"><div className="font-medium">{f.name} <span className="text-muted">· {f.where}, {f.when}</span></div><Note>{f.outcome}. {f.note}</Note></div>) : <Note>Pick a famous impact below or drag the sliders. The animation shows the real sequence: contact → excavation → collapse → final crater (bowl-shaped below ~3 km on Earth, central-peak above).</Note>}
      <div className="flex gap-2"><Btn onClick={() => { setV(DEFAULT_IMPACT); setFamous(null); }}>Reset</Btn></div>
      <ImpactCalc value={v} onChange={(n) => { setV(n); setFamous(null); }} onFamous={(id) => setFamous(id)} />
    </ViewShell>
  );
}
