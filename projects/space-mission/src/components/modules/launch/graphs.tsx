import { useEffect, useRef } from "react";
import type { Session } from "@/modules/launch/session";

type Ch = { key: "alt" | "speed" | "g" | "q" | "fuel" | "orbit"; label: string; unit: string; color: string };
export const CHANNELS: Ch[] = [
  { key: "alt", label: "Altitude", unit: "km", color: "#6fb7ff" },
  { key: "speed", label: "Speed (inertial)", unit: "km/s", color: "#e3a445" },
  { key: "g", label: "Acceleration", unit: "g", color: "#ff8a6a" },
  { key: "q", label: "Dynamic pressure q", unit: "kPa", color: "#b79bff" },
  { key: "fuel", label: "Propellant (stage)", unit: "%", color: "#6fe39a" },
  { key: "orbit", label: "Apogee / perigee", unit: "km", color: "#ffd86f" },
];

/** One canvas, six small plots, redrawn at ~6 Hz from the preallocated history buffers. */
export function Graphs({ s, cols = 2 }: { s: Session; cols?: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    let raf = 0, last = 0, W = 0, H = 0;
    const fit = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = c.clientWidth; H = c.clientHeight; c.width = Math.max(1, Math.round(W * dpr)); c.height = Math.max(1, Math.round(H * dpr));
    };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(c);
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (document.hidden || now - last < 160) return;
      last = now;
      const ctx = c.getContext("2d");
      if (!ctx) return;
      const dpr = c.width / Math.max(1, W);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const rows = Math.ceil(CHANNELS.length / cols);
      const cw = W / cols, ch = H / rows;
      const h = s.hist;
      const t0 = h.n ? h.t[0] : 0, t1 = h.n ? h.t[h.n - 1] : 1;
      const dt = Math.max(1, t1 - t0);
      CHANNELS.forEach((chn, idx) => {
        const x0 = (idx % cols) * cw + 4, y0 = Math.floor(idx / cols) * ch + 4, gw = cw - 8, gh = ch - 8;
        ctx.fillStyle = "rgba(255,255,255,.04)"; ctx.fillRect(x0, y0, gw, gh);
        ctx.strokeStyle = "rgba(255,255,255,.12)"; ctx.strokeRect(x0 + 0.5, y0 + 0.5, gw - 1, gh - 1);
        const series: Float32Array[] = chn.key === "orbit" ? [h.apo, h.peri] : [chn.key === "alt" ? h.alt : chn.key === "speed" ? h.speed : chn.key === "g" ? h.g : chn.key === "q" ? h.q : h.fuel];
        let mx = chn.key === "fuel" ? 100 : 1e-6, mn = chn.key === "orbit" ? 0 : 0;
        if (chn.key !== "fuel") for (const a of series) for (let i = 0; i < h.n; i++) { if (a[i] > mx) mx = a[i]; if (a[i] < mn) mn = a[i]; }
        mx = mx * 1.08 + 1e-6;
        series.forEach((a, si) => {
          ctx.strokeStyle = si === 1 ? "#6fe39a" : chn.color; ctx.lineWidth = 1.5; ctx.beginPath();
          for (let i = 0; i < h.n; i++) {
            const x = x0 + ((h.t[i] - t0) / dt) * gw, y = y0 + gh - ((a[i] - mn) / (mx - mn)) * (gh - 14) - 2;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.stroke();
        });
        // stage-change ticks
        ctx.strokeStyle = "rgba(255,255,255,.18)";
        for (let i = 1; i < h.n; i++) if (h.stage[i] !== h.stage[i - 1]) { const x = x0 + ((h.t[i] - t0) / dt) * gw; ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y0 + gh); ctx.stroke(); }
        ctx.fillStyle = "#cfd6dc"; ctx.font = "10px ui-sans-serif, system-ui";
        const lastV = h.n ? series.map((a) => a[h.n - 1].toFixed(chn.key === "speed" || chn.key === "g" ? 2 : chn.key === "q" ? 1 : 0)).join(" / ") : "-";
        ctx.fillText(`${chn.label} (${chn.unit})  ${lastV}`, x0 + 5, y0 + 11);
      });
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [s, cols]);
  return <canvas ref={ref} className="h-[340px] w-full rounded-lg bg-black/30" role="img" aria-label="Telemetry graphs: altitude, speed, acceleration, dynamic pressure, propellant, apogee and perigee against time" />;
}
