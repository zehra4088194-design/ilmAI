import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { CODEX } from "@/modules/cosmos/codex";
import { LADDER, LADDER_TOP } from "@/modules/cosmos/data";
import { pow10 } from "@/modules/cosmos/cosmology";
import { MISSIONS, countMission, missionDone, useMissionVersion } from "@/modules/cosmos/missions";
import { observeSceneActivity } from "../scene-activity";

// Structural layout uses inline styles that reference the app's design tokens, so it renders identically with or without Tailwind.
export const v = (name: string) => `var(--color-${name})`;
export const st = {
  root: { position: "absolute", inset: 0, overflow: "hidden", background: "#02030a", color: v("fg"), fontFamily: "var(--font-sans)", userSelect: "none", WebkitUserSelect: "none" } as CSSProperties,
  fill: { position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" } as CSSProperties,
  bar: { position: "absolute", left: 0, right: 0, top: 0, zIndex: 5, padding: "calc(env(safe-area-inset-top, 0px) + 8px) 10px 6px", display: "flex", flexDirection: "column", gap: 6, pointerEvents: "none", background: "linear-gradient(#02030aee, #02030a00)" } as CSSProperties,
  row: { display: "flex", alignItems: "center", gap: 6, pointerEvents: "auto", minWidth: 0 } as CSSProperties,
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 5, padding: "10px 12px calc(env(safe-area-inset-bottom, 0px) + 12px)", background: "color-mix(in srgb, var(--color-surface) 92%, transparent)", borderTop: `1px solid ${v("border")}`, backdropFilter: "blur(8px)", display: "flex", flexDirection: "column", gap: 8, maxHeight: "50%", overflowY: "auto" } as CSSProperties,
  card: { border: `1px solid ${v("border")}`, background: v("surface-2"), borderRadius: 12, padding: "8px 10px", fontSize: 13, lineHeight: 1.4 } as CSSProperties,
  muted: { color: v("muted"), fontSize: 12, lineHeight: 1.35 } as CSSProperties,
  scrollX: { display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2, scrollbarWidth: "none" } as CSSProperties,
};

export function Btn(p: { children: ReactNode; onClick?: () => void; active?: boolean; title?: string; disabled?: boolean; style?: CSSProperties }) {
  return (
    <button
      type="button"
      title={p.title}
      aria-label={typeof p.children === "string" && p.children.length > 2 ? undefined : p.title}
      aria-pressed={p.active === undefined ? undefined : p.active}
      disabled={p.disabled}
      onClick={p.onClick}
      style={{
        minHeight: 44,
        minWidth: 44,
        padding: "0 10px",
        borderRadius: 10,
        border: `1px solid ${p.active ? v("primary") : v("border")}`,
        background: p.active ? v("primary") : v("surface-2"),
        color: p.active ? v("primary-fg") : v("fg"),
        fontSize: 13,
        whiteSpace: "nowrap",
        flex: "0 0 auto",
        opacity: p.disabled ? 0.45 : 1,
        font: "inherit",
        fontWeight: 500,
        ...p.style,
      }}
    >
      {p.children}
    </button>
  );
}

export function Badge(p: { children: ReactNode; tone?: "warn" | "ok" }) {
  const c = p.tone === "ok" ? v("giant") : v("danger");
  return <span style={{ border: `1px solid ${c}`, color: c, borderRadius: 999, padding: "0 7px", fontSize: 11, lineHeight: "18px", whiteSpace: "nowrap" }}>{p.children}</span>;
}

export function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!m) return;
    setR(m.matches);
    const f = () => setR(m.matches);
    m.addEventListener?.("change", f);
    return () => m.removeEventListener?.("change", f);
  }, []);
  return r;
}

export type DrawFn = (c: CanvasRenderingContext2D, w: number, h: number, dt: number, time: number) => void;

/** DPR-aware canvas with a requestAnimationFrame loop. `draw` is read through a ref so closures stay fresh. */
export function useCanvasLoop(draw: DrawFn) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;
  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    let w = 1;
    let h = 1;
    let dpr = 1;
    let raf = 0;
    let last = performance.now();
    let time = 0;
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.max(1, cv.clientWidth); // layout size (transform-proof)
      h = Math.max(1, cv.clientHeight);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(cv);
    resize();
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawRef.current(ctx, w, h, dt, time);
      raf = requestAnimationFrame(frame);
    };
    const stopActivity = observeSceneActivity(cv, (active) => {
      cancelAnimationFrame(raf);
      raf = 0;
      last = performance.now();
      if (active) raf = requestAnimationFrame(frame);
    });
    return () => {
      stopActivity();
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);
  return ref;
}

/** Codex text for an id (collapsible). */
export function CodexBlock({ id }: { id?: string }) {
  const [open, setOpen] = useState(false);
  const e = id ? CODEX.find((c) => c.id === id) : undefined;
  if (!e) return null;
  return (
    <div style={{ marginTop: 6 }}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} style={{ minHeight: 44, minWidth: 44, background: "none", border: 0, color: v("primary"), padding: 0, fontSize: 12, font: "inherit" }}>
        {open ? "Hide" : "Codex"}: {e.title}
      </button>
      {open ? (
        <div style={{ ...st.muted, marginTop: 4, color: v("fg") }}>
          <div>{e.body}</div>
          <ul style={{ margin: "4px 0 0", paddingLeft: 16, color: v("muted") }}>
            {e.facts?.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export function MissionsPanel({ onClose }: { onClose: () => void }) {
  useMissionVersion();
  return (
    <div style={{ ...st.card, position: "absolute", right: 10, top: 92, zIndex: 8, width: "min(320px, calc(100% - 20px))", background: v("surface"), maxHeight: "60%", overflowY: "auto" }} role="dialog" aria-label="Missions">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
        <strong>Missions</strong>
        <Btn onClick={onClose} title="Close missions">✕</Btn>
      </div>
      {MISSIONS.map((m) => (
        <div key={m.id} style={{ display: "flex", gap: 8, padding: "5px 0", borderTop: `1px solid ${v("border")}` }}>
          <span aria-hidden style={{ color: missionDone(m.id) ? v("giant") : v("muted") }}>{missionDone(m.id) ? "●" : "○"}</span>
          <div>
            <div style={{ fontWeight: 600 }}>{m.title}</div>
            <div style={st.muted}>{m.brief}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function missionCount() {
  return MISSIONS.filter((m) => missionDone(m.id)).length;
}

/** Powers-of-Ten ladder. valueExp = log10(metres) of whatever the scene is currently showing. */
export function LadderPanel(p: { valueExp: number | null; caption: string; onClose: () => void; onPick?: (exp: number) => void }) {
  const [sel, setSel] = useState<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const v0 = p.valueExp;
  const near = v0 !== null && v0 >= -0.5 && v0 <= 26.5 ? Math.max(0, Math.min(26, Math.round(v0))) : null;
  useEffect(() => {
    if (near === null) return;
    const el = listRef.current?.querySelector(`[data-rung="${near}"]`);
    (el as HTMLElement | null)?.scrollIntoView?.({ block: "nearest" });
  }, [near]);
  const rungs = [...LADDER].reverse();
  return (
    <div style={{ ...st.card, position: "absolute", left: 10, top: 92, zIndex: 8, width: "min(340px, calc(100% - 20px))", background: v("surface"), maxHeight: "58%", display: "flex", flexDirection: "column" }} role="dialog" aria-label="Powers of ten scale ladder">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <div>
          <strong>Powers of Ten</strong>
          <div style={st.muted}>
            {p.caption}
            {v0 !== null ? ` · ≈ 10^${v0.toFixed(1)} m` : ""}
          </div>
        </div>
        <Btn onClick={p.onClose} title="Close scale ladder">✕</Btn>
      </div>
      <div ref={listRef} style={{ overflowY: "auto", marginTop: 6, borderTop: `1px solid ${v("border")}` }}>
        <div style={{ padding: "5px 6px", fontSize: 12, color: v("muted"), background: v0 !== null && v0 > 26.5 ? v("surface-2") : "none" }}>
          <b style={{ color: v("fg") }}>10²⁶·⁶ m</b> · {LADDER_TOP.name}: {LADDER_TOP.value}
        </div>
        {rungs.map((r) => {
          const active = near === r.exp;
          return (
            <button
              key={r.exp}
              type="button"
              data-rung={r.exp}
              onClick={() => {
                setSel(sel === r.exp ? null : r.exp);
                countMission("cosmos:m-ladder", String(r.exp), 10);
                p.onPick?.(r.exp);
              }}
              style={{ display: "block", minHeight: 44, width: "100%", textAlign: "left", padding: "6px", border: 0, borderTop: `1px solid ${v("border")}`, background: active ? "color-mix(in srgb, var(--color-primary) 22%, transparent)" : "none", color: v("fg"), font: "inherit", fontSize: 13 }}
            >
              <b style={{ color: v("primary"), display: "inline-block", minWidth: 46 }}>{pow10(r.exp)}</b>
              {r.name} <span style={{ color: v("muted") }}>· {r.value}</span>
              {sel === r.exp ? (
                <div style={{ ...st.muted, marginTop: 2 }}>
                  ≈ 10^{r.valueExp.toFixed(1)} m{r.note ? ` · ${r.note}` : ""}
                </div>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
