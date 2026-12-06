import { useEffect, useMemo, useRef, useState } from "react";
import { MARS_CO2_ACCESSIBLE_MBAR, RUNAWAY_LIMIT, YEAR, absorbedFlux, classifyClimate, equilibria, equilibriumTemp, escapeVelocity, habitableZone, jeansParameter, marsClimate, retention, solarFlux, stepClimate, sunLuminosity, surfaceTemp, tauForSurface, iceAlbedo } from "@/modules/planetsci/physics";
import { runawayWins, warmMarsWins } from "@/modules/planetsci/missions";
import { completeMission } from "./mission-store";
import { Stage, ViewShell, Chips, Slider, Stat, Note, Approx, Btn, label, circle, arrow, stars, type DrawFn } from "./ui";

type Mode = "green" | "snow" | "hz" | "air" | "terra";
const MODES: { id: Mode; label: string }[] = [{ id: "green", label: "Greenhouse" }, { id: "snow", label: "Snowball & runaway" }, { id: "hz", label: "Habitable zone" }, { id: "air", label: "Losing air" }, { id: "terra", label: "Warm Mars" }];
export function ClimateView() {
  const [mode, setMode] = useState<Mode>("green");
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 p-2"><Chips value={mode} onChange={setMode} items={MODES} /></div>
      <div className="min-h-0 flex-1">{mode === "green" ? <Greenhouse /> : mode === "snow" ? <Snowball /> : mode === "hz" ? <HabZone /> : mode === "air" ? <AirLoss /> : <Terraform />}</div>
    </div>
  );
}
const K = (T: number) => `${T.toFixed(0)} K (${(T - 273.15).toFixed(0)} °C)`;

const PL = {
  earth: { name: "Earth", d: 1, A: 0.3, ts: 288, obs: "288 K observed", tau: tauForSurface(equilibriumTemp(solarFlux(1, 1), 0.3), 288) },
  venus: { name: "Venus", d: 0.723, A: 0.77, ts: 737, obs: "737 K observed", tau: 148 },
  mars: { name: "Mars", d: 1.524, A: 0.25, ts: 210, obs: "~210 K observed", tau: 0.1 },
};
type PK = keyof typeof PL;
function Greenhouse() {
  const [pk, setPk] = useState<PK>("earth");
  const p = PL[pk];
  const [A, setA] = useState(p.A);
  const [tau, setTau] = useState(p.tau);
  useEffect(() => { setA(PL[pk].A); setTau(PL[pk].tau); }, [pk]);
  const S = solarFlux(1, p.d), abs = absorbedFlux(S, A), te = equilibriumTemp(S, A), ts = surfaceTemp(te, tau);
  const draw: DrawFn = (ctx, W, H, t) => {
    stars(ctx, W, H, 30);
    const cx = W * 0.6, cy = H / 2, R = Math.min(W, H) * 0.2;
    circle(ctx, 24, cy, 18, "#ffd27a");
    const w1 = Math.max(2, (S / 2601) * 18 + 2);
    ctx.setLineDash([8, 6]); ctx.lineDashOffset = -t * 30;
    arrow(ctx, 50, cy - 20, cx - R - 10, cy - 20, "#ffd27a", w1 * 0.6); ctx.setLineDash([]);
    label(ctx, `${S.toFixed(0)} W/m² in`, 60, cy - 36, "#ffd27a", 11);
    arrow(ctx, cx - R - 14, cy - 20, 80, cy - H * 0.22, "rgba(255,255,255,0.6)", Math.max(1, A * 6));
    label(ctx, `${(A * 100).toFixed(0)}% reflected (albedo)`, 60, cy - H * 0.22 - 10, "#e7e2d6", 10);
    // planet with atmosphere
    const atm = Math.min(0.5, tau / 50 + 0.08); circle(ctx, cx, cy, R * (1 + atm), `rgba(226,135,74,${0.15 + Math.min(0.5, tau / 60)})`);
    circle(ctx, cx, cy, R, pk === "earth" ? "#3f7fcf" : pk === "venus" ? "#e3c07a" : "#c4623a");
    const em = 1 / (1 + 0.75 * tau);
    ctx.setLineDash([6, 6]); ctx.lineDashOffset = t * 25;
    arrow(ctx, cx + R * 0.2, cy + R * 0.5, W - 20, cy + R * 0.5, "#e36a4a", Math.max(1, (abs / 400) * 10 + 1));
    if (tau > 0.02) arrow(ctx, cx + R * 1.1 + 10, cy + R * 0.2, cx + R * 0.55, cy + R * 0.7, "rgba(227,106,74,0.7)", Math.max(1, Math.min(8, (1 - em) * 6)));
    ctx.setLineDash([]);
    label(ctx, `escapes to space: ${abs.toFixed(0)} W/m²`, W - 10, cy + R * 0.5 + 16, "#e36a4a", 10, "right");
    if (tau > 0.02) label(ctx, "greenhouse layer sends heat back down", cx + R * 0.8, cy + R + 28, "#e2874a", 10, "center");
    // thermometer
    const th = H * 0.7, tx = W - 26, ty = H * 0.15;
    ctx.fillStyle = "rgba(141,148,140,0.3)"; ctx.fillRect(tx, ty, 10, th);
    const f = (T: number) => ty + th - Math.min(1, T / 800) * th;
    ctx.fillStyle = "#e36a4a"; ctx.fillRect(tx, f(ts), 10, ty + th - f(ts));
    ctx.fillStyle = "#6fa0d8"; ctx.fillRect(tx - 6, f(te), 22, 2);
    label(ctx, "surface", tx + 5, ty - 8, "#e36a4a", 9, "center"); label(ctx, "no greenhouse", tx + 5, f(te) - 8, "#6fa0d8", 9, "center");
  };
  return (
    <ViewShell stage={<Stage draw={draw} />}>
      <Chips value={pk} onChange={setPk} items={(Object.keys(PL) as PK[]).map((k) => ({ id: k, label: PL[k].name }))} />
      <div className="grid grid-cols-3 gap-1.5"><Stat k="No greenhouse" v={K(te)} /><Stat k="With greenhouse" v={K(ts)} /><Stat k="Greenhouse warming" v={`+${(ts - te).toFixed(0)} K`} /></div>
      <Slider label="Albedo (reflectivity)" value={A} min={0.05} max={0.9} step={0.01} onChange={setA} show={A.toFixed(2)} />
      <Slider label="Greenhouse strength (grey optical depth τ)" value={Math.log10(tau + 0.01)} min={-2} max={2.4} step={0.02} onChange={(v) => setTau(Math.pow(10, v) - 0.01)} show={`τ = ${tau.toFixed(tau < 1 ? 2 : 0)}`} />
      <Note>{p.name}: {p.obs}. A thin Mars barely warms, Earth gains ~33 K, and Venus's 92 bar of CO2 adds ~500 K, making its surface hotter than Mercury's even though it absorbs less sunlight.</Note>
      <Approx>One grey-atmosphere layer: Ts = Te(1 + ¾τ)^¼. τ is an effective number tuned to match each planet, not literal CO2 opacity; real greenhouse physics (spectral lines, lapse rate, clouds) is far richer. Venus albedo = Bond albedo ~0.77.</Approx>
    </ViewShell>
  );
}

function Snowball() {
  const [lumAge, setLumAge] = useState(4.57);
  const [dist, setDist] = useState(1);
  const [tau, setTau] = useState(0.85);
  const T = useRef(288);
  const [readout, setReadout] = useState({ state: "temperate", temp: 288 });
  const [runaway, setRunaway] = useState(false);
  const run = useRef(false);
  const lum = sunLuminosity(lumAge);
  const flux = solarFlux(lum, dist);
  const abs = absorbedFlux(flux, iceAlbedo(readout.temp));
  const branches = useMemo(() => { const pts: { s: number; T: number; stable: boolean }[] = []; for (let s = 0.55; s <= 1.55; s += 0.01) for (const e of equilibria({ flux: 1361 * s, tau })) pts.push({ s, T: e.T, stable: e.stable }); return pts; }, [tau]);
  useEffect(() => { run.current = false; setRunaway(false); }, [lumAge, dist]);
  const draw: DrawFn = (ctx, W, H, t, dt) => {
    // advance model: 1 sim-second = 8 years
    const eff = run.current ? 148 : tau;
    const cp = { flux, tau: eff };
    if (run.current) T.current = Math.min(900, T.current + dt * 140);
    else T.current = stepClimate(T.current, cp, dt * 8 * YEAR);
    const absNow = absorbedFlux(flux, iceAlbedo(T.current));
    if (!run.current && absNow >= RUNAWAY_LIMIT) { run.current = true; setRunaway(true); if (runawayWins(lum, dist, tau, T.current)) completeMission("planetsci:runaway"); }
    const st = run.current ? "runaway" : classifyClimate(T.current, absNow);
    if (Math.floor(t * 4) !== Math.floor((t - dt) * 4)) setReadout({ state: st, temp: T.current });
    const x0 = 46, x1 = W - 10, y0 = 14, y1 = H * 0.62;
    const X = (s: number) => x0 + ((s - 0.55) / 1) * (x1 - x0), Y = (Tk: number) => y1 - ((Tk - 200) / 160) * (y1 - y0);
    ctx.strokeStyle = "rgba(141,148,140,0.4)"; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    for (const tk of [220, 273, 320]) { ctx.fillStyle = "rgba(141,148,140,0.25)"; ctx.fillRect(x0, Y(tk), x1 - x0, 1); label(ctx, `${tk} K`, 4, Y(tk), "#8d948c", 9); }
    for (const b of branches) { if (b.T > 360) continue; ctx.fillStyle = b.stable ? (b.T < 258 ? "#6fa0d8" : "#e3a445") : "rgba(231,226,214,0.45)"; ctx.fillRect(X(b.s), Y(b.T), 2, 2); }
    label(ctx, "solar brightness vs today →", (x0 + x1) / 2, y1 + 12, "#8d948c", 10, "center");
    label(ctx, "snowball", x0 + 8, Y(235) + 12, "#6fa0d8", 10); label(ctx, "warm", x1 - 40, Y(300), "#e3a445", 10); label(ctx, "unstable (dotted)", x0 + 90, Y(262), "#8d948c", 9);
    const cs = flux / 1361; ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fillRect(X(Math.min(1.55, cs)), y0, 1, y1 - y0);
    circle(ctx, X(Math.min(1.55, cs)), Y(Math.min(359, T.current)), 5, "#fff");
    // planet below
    const cx = W / 2, cy = y1 + (H - y1) / 2 + 8, R = Math.min((H - y1) * 0.34, 38);
    const warm = Math.min(1, Math.max(0, (T.current - 250) / 40));
    circle(ctx, cx, cy, R, run.current ? "#d6a35a" : `rgb(${Math.round(210 - 160 * warm)},${Math.round(230 - 100 * warm)},${Math.round(245 - 30 * warm)})`);
    if (!run.current && warm > 0.3) { ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip(); ctx.fillStyle = "#3f7fcf"; ctx.fillRect(cx - R, cy - R * 0.4 * warm, 2 * R, R * 0.8 * warm + 2); ctx.restore(); }
    label(ctx, `${K(T.current)} · ${st}`, cx + R + 10, cy, "#e7e2d6", 12);
    label(ctx, `absorbed ${absNow.toFixed(0)} W/m² (limit ~${RUNAWAY_LIMIT})`, cx + R + 10, cy + 16, "#8d948c", 10);
  };
  return (
    <ViewShell stage={<Stage draw={draw} />}>
      <div className="grid grid-cols-3 gap-1.5"><Stat k="Sun brightness" v={`${lum.toFixed(2)} × today`} /><Stat k="Absorbed" v={`${abs.toFixed(0)} W/m²`} /><Stat k="State" v={runaway ? "RUNAWAY" : readout.state} /></div>
      <Slider label="Sun's age (today 4.57 Gyr; young Sun was faint)" value={lumAge} min={0.5} max={8} step={0.05} onChange={setLumAge} show={`${lumAge.toFixed(2)} Gyr → L = ${lum.toFixed(2)}`} />
      <Slider label="Orbital distance" value={dist} min={0.6} max={1.6} step={0.01} onChange={setDist} show={`${dist.toFixed(2)} AU`} />
      <Slider label="Greenhouse strength τ (more CO2 → higher)" value={Math.log10(tau)} min={-1} max={1.3} step={0.02} onChange={(v) => setTau(Math.pow(10, v))} show={`τ = ${tau.toFixed(2)}`} />
      <div className="flex flex-wrap gap-2"><Btn onClick={() => { T.current = 225; run.current = false; setRunaway(false); setReadout({ state: "snowball", temp: 225 }); }}>Freeze Earth (225 K)</Btn><Btn onClick={() => { T.current = 288; run.current = false; setRunaway(false); setReadout({ state: "temperate", temp: 288 }); }}>Reset to 288 K</Btn></div>
      <Note>Try: freeze the planet at today's Sun. It stays frozen (ice reflects light) until you raise τ enough to cross the unstable branch; real Earth escaped snowball states through volcanic CO2. For the mission, push absorbed sunlight past ~280 W/m² (move closer or age the Sun); then oceans can no longer cool and the greenhouse runs away.</Note>
      <Approx>0-D energy balance with ice-albedo feedback (albedo 0.62 frozen to 0.30 warm). 1 s on screen = 8 years. The ~280 W/m² limit is an approximate model value (270-300). In the real Sun the runaway is ~1+ Gyr away. Runaway is modelled as τ jumping to Venus's 148 (toy).</Approx>
    </ViewShell>
  );
}

const STARS = [{ id: "young", label: "Young Sun (0.72)", L: 0.72 }, { id: "sun", label: "Sun (1.0)", L: 1 }, { id: "future", label: "Sun in 1 Gyr (1.1)", L: 1.1 }, { id: "f", label: "F star (3)", L: 3 }, { id: "m", label: "Red dwarf (0.05)", L: 0.05 }];
function HabZone() {
  const [id, setId] = useState("sun");
  const L = STARS.find((s) => s.id === id)!.L;
  const hz = habitableZone(L);
  const bodies: [string, number][] = [["Mercury", 0.387], ["Venus", 0.723], ["Earth", 1], ["Mars", 1.524], ["Ceres", 2.77], ["Jupiter", 5.2]];
  const draw: DrawFn = (ctx, W, H) => {
    const x0 = 20, x1 = W - 20, cy = H * 0.5;
    const X = (a: number) => x0 + (Math.log10(a / 0.02) / Math.log10(8 / 0.02)) * (x1 - x0);
    ctx.fillStyle = "rgba(115,150,122,0.35)"; ctx.fillRect(X(hz.runawayInner), cy - 50, X(hz.outer) - X(hz.runawayInner), 100);
    ctx.fillStyle = "rgba(227,164,69,0.18)"; ctx.fillRect(X(hz.recentVenus), cy - 50, X(hz.runawayInner) - X(hz.recentVenus), 100); ctx.fillRect(X(hz.outer), cy - 50, X(hz.earlyMars) - X(hz.outer), 100);
    circle(ctx, x0 - 6, cy, 8 + Math.log10(L + 1) * 8, "#ffd27a");
    for (const [n, a] of bodies) {
      const x = X(a); if (x > x1) continue; const inside = a >= hz.runawayInner && a <= hz.outer;
      circle(ctx, x, cy, 6, inside ? "#7ed0a0" : "#8d948c"); label(ctx, n, x, cy + 66 + (n === "Mars" || n === "Mercury" ? 0 : 0), "#e7e2d6", 10, "center");
      ctx.fillStyle = "rgba(141,148,140,0.4)"; ctx.fillRect(x, cy + 8, 1, 46);
    }
    label(ctx, `inner edge ${hz.runawayInner.toFixed(2)} AU`, X(hz.runawayInner), cy - 62, "#7ed0a0", 10, "center");
    label(ctx, `outer edge ${hz.outer.toFixed(2)} AU`, X(hz.outer), cy - 76, "#7ed0a0", 10, "center");
    label(ctx, "log distance (AU) →", W / 2, H - 12, "#8d948c", 10, "center");
    label(ctx, "Europa & Enceladus: oceans from tides, far outside the zone", W / 2, 16, "#8d948c", 10, "center");
  };
  return (
    <ViewShell stage={<Stage draw={draw} playing={false} />}>
      <Chips value={id} onChange={setId} items={STARS.map((s) => ({ id: s.id, label: s.label }))} />
      <div className="grid grid-cols-3 gap-1.5"><Stat k="Conservative zone" v={`${hz.runawayInner.toFixed(2)}-${hz.outer.toFixed(2)} AU`} /><Stat k="Optimistic" v={`${hz.recentVenus.toFixed(2)}-${hz.earlyMars.toFixed(2)} AU`} /><Stat k="Earth gets" v={`${(1361 * L).toFixed(0)} W/m²`} /></div>
      <Note>The zone is where a planet with a suitable atmosphere could hold surface liquid water. It slides outward as a star brightens (Earth leaves it in ~1-1.5 Gyr) and is a coarse filter only: it ignores atmosphere, tides and subsurface oceans.</Note>
      <Approx>Edges are Kopparapu et al. (2013) values for the present Sun (inner = runaway greenhouse 0.97 AU, outer = maximum greenhouse 1.70 AU; "optimistic" = recent Venus 0.75 and early Mars 1.77), scaled by √L. This ignores that the spectrum of other stars changes the edges.</Approx>
    </ViewShell>
  );
}

const GASES: [string, number][] = [["H2", 2], ["He", 4], ["H2O", 18], ["N2", 28], ["CO2", 44]];
const AIR = { mars: { name: "Mars", M: 6.417e23, R: 3.3895e6, T: 200 }, earth: { name: "Earth", M: 5.972e24, R: 6.371e6, T: 1000 }, moon: { name: "Moon", M: 7.342e22, R: 1.7374e6, T: 400 }, titan: { name: "Titan", M: 1.3452e23, R: 2.5747e6, T: 150 }, venus: { name: "Venus", M: 4.867e24, R: 6.0518e6, T: 300 } };
function AirLoss() {
  const [wk, setWk] = useState<keyof typeof AIR>("mars");
  const [gi, setGi] = useState(4);
  const [Tx, setTx] = useState(AIR.mars.T);
  const [field, setField] = useState(false);
  const [ago, setAgo] = useState(4.0);
  useEffect(() => { setTx(AIR[wk].T); }, [wk]);
  const w = AIR[wk];
  const vesc = escapeVelocity(w.M, w.R);
  const lam = jeansParameter(vesc, GASES[gi][1], Tx);
  const k = field ? 0.12 : 1.24;
  const pAt = (g: number) => Math.exp(-k * (4.1 - g)); // bar, toy exponential decay since dynamo shutdown
  const draw: DrawFn = (ctx, W, H) => {
    const x0 = 44, x1 = W - 12, y0 = 14, y1 = H - 40;
    ctx.strokeStyle = "rgba(141,148,140,0.4)"; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    const X = (g: number) => x0 + ((4.1 - g) / 4.1) * (x1 - x0), Y = (p: number) => y1 - ((Math.log10(p) + 2.5) / 2.5) * (y1 - y0);
    for (const p of [0.01, 0.1, 1]) { ctx.fillStyle = "rgba(141,148,140,0.25)"; ctx.fillRect(x0, Y(p), x1 - x0, 1); label(ctx, p >= 1 ? "1 bar" : `${p * 1000} mbar`, 2, Y(p), "#8d948c", 9); }
    ctx.strokeStyle = field ? "#7ed0a0" : "#e3a445"; ctx.lineWidth = 2.5; ctx.beginPath();
    for (let g = 4.1; g >= 0; g -= 0.05) { const x = X(g), y = Y(Math.max(0.003, pAt(g))); if (g === 4.1) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.4)"; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(X(4.0), y0); ctx.lineTo(X(4.0), y1); ctx.stroke(); ctx.setLineDash([]);
    label(ctx, "dynamo stops (~4.0 Gyr ago)", X(4.0) + 4, y0 + 8, "#8d948c", 9);
    circle(ctx, X(ago), Y(Math.max(0.003, pAt(ago))), 5, "#fff");
    label(ctx, "billions of years ago →  now", x0, y1 + 14, "#8d948c", 10); label(ctx, `toy Mars surface pressure: ${(pAt(ago) * 1000).toFixed(0)} mbar`, x1, y1 + 28, "#e7e2d6", 11, "right");
  };
  const verdict = retention(lam);
  return (
    <ViewShell stage={<Stage draw={draw} playing={false} />}>
      <Chips value={wk} onChange={setWk} items={(Object.keys(AIR) as (keyof typeof AIR)[]).map((k) => ({ id: k, label: AIR[k].name }))} />
      <Chips value={String(gi)} onChange={(v) => setGi(Number(v))} items={GASES.map((g, i) => ({ id: String(i), label: g[0] }))} />
      <Slider label="Exobase temperature" value={Tx} min={100} max={2000} step={10} onChange={setTx} show={`${Tx} K`} />
      <div className="grid grid-cols-3 gap-1.5"><Stat k="Escape speed" v={`${(vesc / 1000).toFixed(1)} km/s`} /><Stat k="Jeans λ" v={lam.toFixed(0)} /><Stat k={`${GASES[gi][0]} thermally…`} v={verdict} /></div>
      <Note>λ compares escape energy with thermal energy. Hydrogen escapes from everything small and warm. But Mars's CO2 has a very high λ, so heat alone does not explain its thin air: MAVEN found that solar-wind sputtering, ion pickup and photochemical escape stripped it after the global magnetic field vanished.</Note>
      <div className="flex items-center gap-2"><Btn onClick={() => setField((v) => !v)}>{field ? "Mars keeps its magnetic field (toy)" : "Mars loses its field (toy)"}</Btn></div>
      <Slider label="Time" value={ago} min={0} max={4.1} step={0.05} onChange={setAgo} show={`${ago.toFixed(2)} Gyr ago`} />
      <Approx>Jeans λ = m·v_esc²/(2kT) at the surface radius with the exobase temperature you choose (real exobases sit higher, which lowers λ). λ&lt;10 escapes fast, 10-30 leaks over geologic time, &gt;30 is retained thermally. The pressure curve is an illustrative exponential, NOT a fit to MAVEN: it only shows that a field cuts non-thermal loss. Real losses also include impacts and carbonate/ice sequestration.</Approx>
    </ViewShell>
  );
}

function Terraform() {
  const [lp, setLp] = useState(Math.log10(6.1));
  const [gas, setGas] = useState(0);
  const [alb, setAlb] = useState(0.25);
  const co2 = Math.pow(10, lp);
  const r = marsClimate({ co2Mbar: co2, superGasPpm: gas, albedo: alb });
  useEffect(() => { if (warmMarsWins({ co2Mbar: co2, superGasPpm: gas, albedo: alb })) completeMission("planetsci:warm-mars"); }, [co2, gas, alb]);
  const import_ = Math.max(0, co2 - MARS_CO2_ACCESSIBLE_MBAR);
  const draw: DrawFn = (ctx, W, H, t) => {
    stars(ctx, W, H, 40);
    const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.34;
    const warm = Math.min(1, Math.max(0, (r.ts - 250) / 40)), wet = r.liquidWater ? 1 : 0;
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = `rgb(${Math.round(196 - 80 * wet)},${Math.round(98 + 40 * wet)},${Math.round(58 + 70 * wet)})`; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    for (let i = 0; i < 16; i++) circle(ctx, cx + (Math.sin(i * 12.9) * 0.8) * R, cy + (Math.cos(i * 7.7) * 0.8) * R, R * 0.07, "rgba(0,0,0,0.14)");
    if (wet) { ctx.fillStyle = "rgba(47,111,179,0.8)"; ctx.fillRect(cx - R, cy - R * 0.95, 2 * R, R * (0.28 + 0.4 * Math.min(1, (r.ts - 273) / 30))); }
    ctx.fillStyle = `rgba(245,250,255,${1 - warm * 0.85})`; ctx.fillRect(cx - R, cy - R, 2 * R, R * (0.17 - 0.05 * warm)); ctx.fillRect(cx - R, cy + R * 0.86, 2 * R, R * 0.2);
    const g = ctx.createRadialGradient(cx - R * 0.4, cy - R * 0.4, R * 0.2, cx, cy, R * 1.1); g.addColorStop(0, "rgba(255,255,255,0.1)"); g.addColorStop(1, "rgba(0,0,0,0.55)"); ctx.fillStyle = g; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    ctx.restore();
    circle(ctx, cx, cy, R * (1 + Math.min(0.12, r.tau / 40)), `rgba(226,135,74,${Math.min(0.35, r.tau / 12)})`);
    label(ctx, `${r.ts.toFixed(0)} K · ${(r.ts - 273.15).toFixed(0)} °C mean`, cx, cy + R + 22, "#e7e2d6", 13, "center");
    label(ctx, r.liquidWater ? "liquid water possible" : "frozen / too thin", cx, cy + R + 40, r.liquidWater ? "#7ed0a0" : "#e36a4a", 11, "center");
    void t;
  };
  return (
    <ViewShell stage={<Stage draw={draw} playing={false} />}>
      <div className="grid grid-cols-3 gap-1.5"><Stat k="Mean temp" v={K(r.ts)} /><Stat k="τ" v={r.tau.toFixed(2)} /><Stat k="Pressure" v={`${co2.toFixed(0)} mbar CO2`} /></div>
      <Slider label="CO2 atmosphere (log scale)" value={lp} min={Math.log10(6.1)} max={3} step={0.02} onChange={setLp} show={`${co2.toFixed(0)} mbar`} />
      <Slider label="Super-greenhouse gases (PFC-type, ppm)" value={gas} min={0} max={100} onChange={setGas} show={`${gas} ppm`} />
      <Slider label="Surface albedo (darkened ice/dust lowers it)" value={alb} min={0.1} max={0.3} step={0.005} onChange={setAlb} show={alb.toFixed(3)} />
      <Note>Goal: ≥273 K global mean with ≥6.1 mbar. {import_ > 0 ? `That needs roughly ${import_.toFixed(0)} mbar more CO2 than the ~${MARS_CO2_ACCESSIBLE_MBAR} mbar thought to be accessible in polar caps and soil (Jakosky & Edwards 2018), so volatiles would have to be imported.` : "This stays within the CO2 thought to be accessible, but that alone is far too little to warm Mars."} Even then the air would not be breathable (little oxygen).</Note>
      <Approx>SPECULATIVE toy model: grey-atmosphere greenhouse, a power-law fit through Mars (6 mbar → τ≈0.1) and Venus (92 bar → τ≈148), invented PFC strength (τ = 0.03 per ppm), no clouds, dust, ice-sheet feedback or ocean heat capacity. Mars gets only 43% of Earth's sunlight. This is not a plan and not a prediction.</Approx>
    </ViewShell>
  );
}
