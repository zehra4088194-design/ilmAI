import { useEffect, useMemo, useRef } from "react";
import { CRAFTS } from "../../../modules/craft/crafts";
import { DECADES, isFiltered, passes } from "../../../modules/craft/filter";
import { describePlace, distances, launchMs, statusAt } from "../../../modules/craft/position";
import { drawCraft, STATUS_COLOR } from "../../../modules/craft/draw-craft";
import { isoOf, fmtAU } from "../../../modules/craft/ephem";
import { AGENCIES, DESTS, STATUSES, type Craft, type Status } from "../../../modules/craft/types";
import { BODIES, hostOf } from "../../../modules/craft/bodies";
import { START_MS, TODAY_MS, useAtlas } from "./store";

export const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const chip = (on: boolean) =>
  `min-h-11 min-w-11 shrink-0 rounded-full border px-2.5 py-1 text-xs leading-none transition-colors ${on ? "border-primary bg-primary text-primary-fg" : "border-border bg-surface-2 text-muted hover:text-fg"}`;

function toggle<T>(arr: T[], v: T): T[] { return arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]; }

export function StatusDot({ s }: { s: Status | null }) {
  return <span className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: s ? STATUS_COLOR[s] : "#444" }} />;
}

export function FilterBar({ compact = false }: { compact?: boolean }) {
  const f = useAtlas((s) => s.filters);
  const set = useAtlas((s) => s.setFilters);
  const reset = useAtlas((s) => s.resetFilters);
  const row = "flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]";
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <input
          type="search" value={f.query} onChange={(e) => set({ query: e.target.value })} placeholder="Search craft, agency, goal…" aria-label="Search spacecraft"
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-bg px-3 py-1.5 text-sm text-fg placeholder:text-muted"
        />
        {isFiltered(f) && <button onClick={reset} className="min-h-11 shrink-0 rounded-lg border border-border px-2 py-1.5 text-xs text-muted hover:text-fg">Clear</button>}
      </div>
      <div className={row} aria-label="Agency filter">{AGENCIES.map((a) => <button key={a} aria-pressed={f.agencies.includes(a)} className={chip(f.agencies.includes(a))} onClick={() => set({ agencies: toggle(f.agencies, a) })}>{a}</button>)}</div>
      <div className={row} aria-label="Destination filter">{DESTS.map((d) => <button key={d.id} aria-pressed={f.dests.includes(d.id)} className={chip(f.dests.includes(d.id))} onClick={() => set({ dests: toggle(f.dests, d.id) })}>{d.label}</button>)}</div>
      {!compact && <div className={row} aria-label="Decade filter">{DECADES.map((d) => <button key={d} aria-pressed={f.decades.includes(d)} className={chip(f.decades.includes(d))} onClick={() => set({ decades: toggle(f.decades, d) })}>{d}s</button>)}</div>}
      <div className={row} aria-label="Status and crew filter">
        {STATUSES.map((s) => <button key={s} aria-pressed={f.statuses.includes(s)} className={chip(f.statuses.includes(s))} onClick={() => set({ statuses: toggle(f.statuses, s) })}><span className="mr-1 inline-block h-1.5 w-1.5 rounded-full" style={{ background: STATUS_COLOR[s] }} />{s === "burned" ? "burned up" : s}</button>)}
        <span className="mx-1 w-px shrink-0 bg-border" />
        {(["all", "crewed", "uncrewed"] as const).map((c) => <button key={c} aria-pressed={f.crew === c} className={chip(f.crew === c)} onClick={() => set({ crew: c })}>{c}</button>)}
      </div>
    </div>
  );
}

export const dayOf = (ms: number) => Math.round((ms - START_MS) / 86400000);
export const MAX_DAY = dayOf(TODAY_MS);

export function Timeline({ playing, onPlay, speed, onSpeed }: { playing?: boolean; onPlay?: () => void; speed?: number; onSpeed?: (n: number) => void }) {
  const dateMs = useAtlas((s) => s.dateMs);
  const setDate = useAtlas((s) => s.setDate);
  const f = useAtlas((s) => s.filters);
  const n = useMemo(() => { let k = 0; for (const c of CRAFTS) if (launchMs(c) <= dateMs && passes(c, f, dateMs)) k++; return k; }, [dateMs, f]);
  const jumps: [string, string][] = [["1961", "1961-04-12"], ["1969", "1969-07-20"], ["1977", "1977-09-05"], ["1997", "1997-07-04"], ["2012", "2012-08-06"]];
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-medium text-fg">{new Date(dateMs).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}</span>
        <span className="text-muted">{n} craft shown</span>
      </div>
      <div className="flex items-center gap-2">
        {onPlay && <button onClick={onPlay} aria-label={playing ? "Pause timeline" : "Play timeline"} className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-border bg-surface-2 text-sm text-fg">{playing ? "❚❚" : "▶"}</button>}
        <input type="range" min={0} max={MAX_DAY} step={1} value={dayOf(dateMs)} aria-label="Timeline, 1957 to today" className="h-11 min-h-11 min-w-0 flex-1"
          onChange={(e) => setDate(START_MS + Number(e.target.value) * 86400000)} />
        <button onClick={() => setDate(TODAY_MS)} className="min-h-11 min-w-11 shrink-0 rounded-lg border border-border px-2 py-1 text-xs text-muted hover:text-fg">Now</button>
      </div>
      <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none]">
        {jumps.map(([l, d]) => <button key={l} className={chip(false)} onClick={() => setDate(Date.parse(d + "T12:00:00Z"))}>{l}</button>)}
        {onSpeed && [["1 mo/s", 30], ["1 yr/s", 365], ["5 yr/s", 1825]].map(([l, v]) => <button key={l as string} aria-pressed={speed === v} className={chip(speed === v)} onClick={() => onSpeed(v as number)}>{l}</button>)}
      </div>
    </div>
  );
}

export function SpritePreview({ craft, size = 76 }: { craft: Craft; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = size * dpr; cv.height = size * dpr;
    const ctx = cv.getContext("2d"); if (!ctx) return;
    let raf = 0; const anim = !reducedMotion();
    const draw = (ms: number) => {
      if (document.hidden) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, size, size);
      drawCraft(ctx, craft.id, size / 2, size / 2, size * 0.4, ms / 1000);
      if (anim && (craft.family === "ingenuity" || craft.family === "starship")) raf = requestAnimationFrame(draw);
    };
    const visible = () => { cancelAnimationFrame(raf); if (!document.hidden) draw(performance.now()); };
    document.addEventListener("visibilitychange", visible);
    visible();
    return () => { cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", visible); };
  }, [craft, size]);
  return <canvas ref={ref} style={{ width: size, height: size }} className="shrink-0 rounded-lg border border-border bg-bg" role="img" aria-label={`${craft.name} silhouette`} />;
}

const row = (k: string, v: string) => (
  <div key={k} className="flex gap-2 py-1 text-xs"><dt className="w-20 shrink-0 text-muted">{k}</dt><dd className="min-w-0 flex-1 text-fg">{v}</dd></div>
);

export function DetailCard({ craft, onClose, onShowBody }: { craft: Craft; onClose: () => void; onShowBody?: (b: string) => void }) {
  const ms = useAtlas((s) => s.dateMs);
  const status = statusAt(craft, ms);
  const d = distances(craft, ms);
  const host = craft.place.t === "surface" || craft.place.t === "orbit" ? craft.place.body : craft.place.t === "leo" || craft.place.t === "heo" ? "earth" : null;
  const showable = !!host;
  return (
    <article className="flex flex-col gap-2 rounded-xl border border-border bg-surface-2 p-3" aria-label={`${craft.name} details`}>
      <div className="flex items-start gap-3">
        <SpritePreview craft={craft} />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-base leading-tight text-fg">{craft.name}</h3>
          <p className="mt-0.5 text-xs text-muted">{craft.agency}</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-fg"><StatusDot s={status} />{status ? (status === "burned" ? "burned up" : status) : "not yet launched"}{craft.crewed ? " · crewed" : " · uncrewed"}</p>
        </div>
        <button onClick={onClose} aria-label="Close details" className="min-h-11 min-w-11 shrink-0 rounded-md px-2 py-1 text-muted hover:text-fg">✕</button>
      </div>
      <dl className="divide-y divide-border/60">
        {row("Launch", `${craft.launch}${craft.end ? ` → ended ${craft.end}` : ""}`)}
        {row("Goal", craft.goal)}
        {row("Result", craft.result)}
        {row("Where", describePlace(craft, ms))}
        {d && row("From Earth", `${d.earthText}${d.earthKm > 3e5 ? ` · light-time ${d.light}` : ""}`)}
        {d && row("From Sun", d.sunText)}
        {row("Did you know", craft.fact)}
        {craft.approx && row("Note", craft.approx)}
      </dl>
      {showable && onShowBody && host && craft.place.t !== "helio" && (
        <button onClick={() => onShowBody(host)} className="min-h-11 self-start rounded-lg border border-primary px-3 py-1.5 text-xs text-primary hover:bg-primary hover:text-primary-fg">Show on {BODIES[host as keyof typeof BODIES].name}</button>
      )}
    </article>
  );
}

export function CraftRow({ craft, active, onPick }: { craft: Craft; active: boolean; onPick: () => void }) {
  const ms = useAtlas((s) => s.dateMs);
  const s = statusAt(craft, ms);
  return (
    <button onClick={onPick} aria-pressed={active} className={`flex min-h-11 w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm ${active ? "bg-surface-2 text-fg" : "text-fg/90 hover:bg-surface-2"}`}>
      <StatusDot s={s} />
      <span className="min-w-0 flex-1 truncate">{craft.name}</span>
      <span className="shrink-0 text-xs text-muted">{craft.launch.slice(0, 4)}</span>
    </button>
  );
}
export { hostOf, isoOf, fmtAU };
