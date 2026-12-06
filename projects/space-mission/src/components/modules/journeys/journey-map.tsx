import { useEffect, useRef } from "react";
import type { Destination } from "@/modules/journeys/data";
import { assessArrival, orbitAngles, transferPointAtAngle, transferPosition, wrapAngle, type Journey } from "@/modules/journeys/physics";

export const FLIGHT_SECONDS = 16;
export type Flight = { progress: number; elapsedSeconds: number; completed: boolean };
type MapPhase = "ready" | "flying" | "result";
type Point = { x: number; y: number };

const INK = { sky: "#07090c", white: "#e7e2d6", muted: "#8d948c", orbit: "#29343e", path: "#e3a445", earth: "#8eb6c6", good: "#91cba3" };

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
}

function orb(ctx: CanvasRenderingContext2D, p: Point, radius: number, colour: string, kind: string): void {
  if (kind === "saturn") {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(-.4);
    ctx.strokeStyle = colour; ctx.globalAlpha = .65; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 0, radius * 1.8, radius * .6, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  circle(ctx, p.x, p.y, radius); ctx.clip();
  ctx.fillStyle = colour; ctx.fillRect(p.x - radius, p.y - radius, radius * 2, radius * 2);
  if (kind === "earth") {
    ctx.fillStyle = "#6f967c";
    ctx.beginPath(); ctx.ellipse(p.x - radius * .25, p.y - radius * .3, radius * .32, radius * .6, -.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(p.x + radius * .4, p.y + radius * .4, radius * .35, radius * .23, .5, 0, Math.PI * 2); ctx.fill();
  } else if (kind === "jupiter" || kind === "saturn") {
    ctx.fillStyle = "#8b665f"; ctx.globalAlpha = .4;
    for (const offset of [-.5, 0, .5]) ctx.fillRect(p.x - radius, p.y + radius * offset, radius * 2, radius * .18);
    ctx.globalAlpha = 1;
  } else if (kind === "moon") {
    ctx.fillStyle = "#909a9c";
    for (const [x, y, r] of [[-.3, -.25, .22], [.45, .15, .16], [-.2, .5, .12]]) { circle(ctx, p.x + x! * radius, p.y + y! * radius, r! * radius); ctx.fill(); }
  }
  const shade = ctx.createLinearGradient(p.x - radius, p.y - radius, p.x + radius, p.y + radius);
  shade.addColorStop(0, "rgba(255,255,255,.2)"); shade.addColorStop(.5, "rgba(0,0,0,0)"); shade.addColorStop(1, "rgba(0,0,0,.55)");
  ctx.fillStyle = shade; ctx.fillRect(p.x - radius, p.y - radius, radius * 2, radius * 2);
  ctx.restore();
}

function rocket(ctx: CanvasRenderingContext2D, p: Point, heading: number, flying: boolean): void {
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(heading);
  if (flying) {
    ctx.fillStyle = INK.path;
    ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(-13, 0); ctx.lineTo(-6, 2); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = INK.white; ctx.strokeStyle = INK.sky; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(9, 0); ctx.quadraticCurveTo(3, -4, -5, -3); ctx.lineTo(-6, -6); ctx.lineTo(-8, -5); ctx.lineTo(-7, 0); ctx.lineTo(-8, 5); ctx.lineTo(-6, 6); ctx.lineTo(-5, 3); ctx.quadraticCurveTo(3, 4, 9, 0); ctx.closePath(); ctx.stroke(); ctx.fill();
  circle(ctx, 2, 0, 1.6); ctx.fillStyle = INK.earth; ctx.fill();
  ctx.restore();
}

export function JourneyMap({ journey, destination, departureDay, phase, flight, onProgress, onComplete }: {
  journey: Journey; destination: Destination; departureDay: number; phase: MapPhase;
  flight: Flight | null; onProgress: (value: number) => void; onComplete: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let width = 1, height = 1, frame = 0, last = 0, lastUi = 0;
    const outcome = assessArrival(journey, departureDay);
    const pathSteps = 240;
    const samples = Array.from({ length: pathSteps + 1 }, (_, index) => transferPointAtAngle(journey, departureDay, Math.PI * index / pathSteps));
    const maxRadius = Math.max(journey.r1Km, journey.r2Km);
    const lunar = journey.centre === "earth";
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const draw = () => {
      const progress = phase === "ready" ? 0 : flight?.progress ?? 1;
      const currentDay = departureDay + journey.durationDays * progress;
      const angles = orbitAngles(journey, currentDay);
      const limit = Math.min(width, height) * .365;
      const centre = { x: width / 2, y: height / 2 };
      const radiusPx = (radius: number) => limit * (radius / maxRadius) ** (lunar ? .42 : .55);
      const project = (radius: number, angle: number): Point => ({ x: centre.x + radiusPx(radius) * Math.cos(angle), y: centre.y - radiusPx(radius) * Math.sin(angle) });
      const position = transferPosition(journey, departureDay, progress);
      const craft = project(position.radiusKm, position.angle);
      const swept = progress <= 0 ? 0 : progress >= 1 ? Math.PI : wrapAngle(position.angle - outcome.departureAngle);
      const label = (text: string, p: Point, colour: string = INK.muted, offset = 18) => {
        ctx.font = "11px Outfit, ui-sans-serif, system-ui, sans-serif"; ctx.textBaseline = "middle"; ctx.textAlign = "center";
        const half = ctx.measureText(text).width / 2;
        const x = Math.max(half + 8, Math.min(width - half - 8, p.x));
        const y = Math.max(10, Math.min(height - 10, p.y + offset));
        ctx.lineWidth = 4; ctx.strokeStyle = INK.sky; ctx.strokeText(text, x, y); ctx.fillStyle = colour; ctx.fillText(text, x, y);
      };
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = INK.sky; ctx.fillRect(0, 0, width, height);
      for (let index = 0; index < 48; index++) {
        const x = ((index * 113.73 + 17) % 997) / 997 * width;
        const y = ((index * 67.37 + 41) % 683) / 683 * height;
        ctx.globalAlpha = .1 + (index % 3) * .05; ctx.fillStyle = INK.white;
        ctx.fillRect(x, y, index % 5 === 0 ? 1.5 : 1, index % 5 === 0 ? 1.5 : 1);
      }
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1;
      for (const radius of [journey.r1Km, journey.r2Km]) { circle(ctx, centre.x, centre.y, radiusPx(radius)); ctx.strokeStyle = INK.orbit; ctx.stroke(); }

      // The dashed route uses physical angles, with radial distances compressed.
      ctx.setLineDash([4, 5]); ctx.strokeStyle = INK.path; ctx.globalAlpha = .55; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < samples.length; i++) { const point = project(samples[i]!.radiusKm, samples[i]!.angle); if (i === 0) ctx.moveTo(point.x, point.y); else ctx.lineTo(point.x, point.y); }
      ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      if (progress > 0) {
        ctx.strokeStyle = INK.path; ctx.lineWidth = 2; ctx.beginPath();
        for (let i = 0; i <= Math.floor(swept / Math.PI * pathSteps); i++) { const point = project(samples[i]!.radiusKm, samples[i]!.angle); if (i === 0) ctx.moveTo(point.x, point.y); else ctx.lineTo(point.x, point.y); }
        ctx.lineTo(craft.x, craft.y);
        ctx.stroke();
      }

      // The hollow destination is its future position; colour is also explained in text.
      const future = project(journey.r2Km, outcome.targetArrivalAngle);
      const arrival = project(journey.r2Km, outcome.arrivalAngle);
      const windowColour = outcome.hit ? INK.good : INK.muted;
      ctx.strokeStyle = windowColour; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
      circle(ctx, future.x, future.y, 12); ctx.stroke(); ctx.setLineDash([]);
      circle(ctx, arrival.x, arrival.y, 4); ctx.strokeStyle = INK.path; ctx.stroke();
      if (phase === "ready") label("At arrival", future, windowColour, -22);

      if (lunar) { orb(ctx, centre, 11, INK.earth, "earth"); label("Earth", centre, INK.white, 20); }
      else {
        const glow = ctx.createRadialGradient(centre.x, centre.y, 1, centre.x, centre.y, 25);
        glow.addColorStop(0, "rgba(227,164,69,.35)"); glow.addColorStop(1, "rgba(227,164,69,0)"); ctx.fillStyle = glow; circle(ctx, centre.x, centre.y, 25); ctx.fill();
        orb(ctx, centre, 9, INK.path, "sun"); label("Sun", centre, INK.muted, 18);
        const earth = project(journey.r1Km, angles.source); orb(ctx, earth, 6, INK.earth, "earth");
        label("Earth", { x: earth.x + Math.cos(angles.source) * 18, y: earth.y - Math.sin(angles.source) * 18 }, INK.earth, 0);
      }
      const target = project(journey.r2Km, angles.target);
      const size = destination.id === "jupiter" ? 11 : destination.id === "saturn" ? 10 : 8;
      orb(ctx, target, size, destination.colour, destination.id);
      label(destination.name, target, INK.white, target.y < centre.y ? -18 : 20);

      const before = transferPosition(journey, departureDay, Math.max(0, progress - .002));
      const after = transferPosition(journey, departureDay, Math.min(1, progress + .002));
      const p1 = project(before.radiusKm, before.angle), p2 = project(after.radiusKm, after.angle);
      rocket(ctx, craft, Math.atan2(p2.y - p1.y, p2.x - p1.x), phase === "flying" && !reducedMotion);
      if (phase === "ready" && lunar) label("You", craft, INK.white, craft.y < centre.y ? -18 : 18);
    };

    const resize = () => {
      // World transforms must never shrink the drawing buffer.
      width = Math.max(1, canvas.clientWidth); height = Math.max(1, canvas.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw();
    };
    const observer = new ResizeObserver(resize); observer.observe(canvas); resize();
    // Reset on both hide and show: the first visible frame must not include any
    // time spent in a background tab, even when its RAF was suspended entirely.
    const onVisibility = () => { last = 0; };
    document.addEventListener("visibilitychange", onVisibility);
    const tick = (now: number) => {
      // This is analytic Kepler playback, not a numerical physics step. Count
      // all visible elapsed time so a slow frame rate cannot stretch the trip.
      const dt = last === 0 || document.hidden ? 0 : Math.max(0, (now - last) / 1000);
      last = now;
      if (phase === "flying" && flight) {
        flight.elapsedSeconds = Math.min(FLIGHT_SECONDS, flight.elapsedSeconds + dt);
        flight.progress = flight.elapsedSeconds / FLIGHT_SECONDS;
        if (now - lastUi >= 100 || flight.progress >= 1) { lastUi = now; onProgress(flight.progress); }
      }
      draw();
      if (phase === "flying" && flight && flight.progress >= 1) { onComplete(); return; }
      frame = requestAnimationFrame(tick);
    };
    // A planning/result picture is static; only a travelling ship needs a loop.
    if (phase === "flying") frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); document.removeEventListener("visibilitychange", onVisibility); };
  }, [journey, destination, departureDay, phase, flight, onProgress, onComplete]);

  return <div className="journeys-map"><canvas ref={canvasRef} role="img" aria-label={`${journey.centre === "earth" ? "Earth, a 300 kilometre parking orbit," : "The Sun, Earth's orbit,"} and ${destination.name}'s orbit. A dashed route shows the trip, and a hollow marker shows the destination at arrival. Distances are compressed.`} /></div>;
}
