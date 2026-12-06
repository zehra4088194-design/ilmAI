import { useEffect, useRef } from "react";

/** Shared mutable control state read by the sim loops (keyboard + touch). */
export type Pad = {
  left: boolean;
  right: boolean;
  thrust: boolean;
  up: boolean;
  down: boolean;
  sas: "prograde" | "retrograde" | null;
};
export const newPad = (): Pad => ({ left: false, right: false, thrust: false, up: false, down: false, sas: null });

/** Keyboard handlers: A/← turn left (counter-clockwise), D/→ turn right, W/↑/Space thrust, S/↓, Q prograde hold, E retrograde hold. */
export function usePadKeys(pad: React.MutableRefObject<Pad>, extra?: (k: string, down: boolean) => void) {
  useEffect(() => {
    const pressed = new Set<string>();
    const release = () => {
      pressed.clear();
      Object.assign(pad.current, { left: false, right: false, thrust: false, up: false, down: false });
    };
    const h = (down: boolean) => (e: KeyboardEvent) => {
      if (down && ((e.target as HTMLElement)?.closest("input, select, textarea, [contenteditable=true]") || e.ctrlKey || e.metaKey || e.altKey)) return;
      const k = e.key.toLowerCase();
      const code = e.code || k;
      if (down) pressed.add(code); else pressed.delete(code);
      const held = (...codes: string[]) => codes.some((key) => pressed.has(key));
      const p = pad.current;
      let used = true;
      if (["KeyA", "ArrowLeft", "a", "arrowleft"].includes(code)) p.left = held("KeyA", "ArrowLeft", "a", "arrowleft");
      else if (["KeyD", "ArrowRight", "d", "arrowright"].includes(code)) p.right = held("KeyD", "ArrowRight", "d", "arrowright");
      else if (["KeyW", "ArrowUp", "Space", "w", "arrowup", " "].includes(code)) {
        p.thrust = held("KeyW", "ArrowUp", "Space", "w", "arrowup", " ");
        p.up = p.thrust;
      } else if (["KeyS", "ArrowDown", "s", "arrowdown"].includes(code)) p.down = held("KeyS", "ArrowDown", "s", "arrowdown");
      else if (down && k === "q") p.sas = "prograde";
      else if (down && k === "e") p.sas = "retrograde";
      else used = false;
      if (extra) extra(k, down);
      if (used) e.preventDefault();
    };
    const kd = h(true),
      ku = h(false);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    window.addEventListener("blur", release);
    const visibility = () => { if (document.hidden) release(); };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      release();
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      window.removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [pad, extra]);
}

type HoldProps = { label: string; hint?: string; onChange: (down: boolean) => void; className?: string; wide?: boolean };
export function HoldButton({ label, hint, onChange, className, wide }: HoldProps) {
  const down = useRef(false);
  const change = useRef(onChange);
  change.current = onChange;
  useEffect(() => {
    const release = () => { if (down.current) { down.current = false; change.current(false); } };
    const visibility = () => { if (document.hidden) release(); };
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", visibility);
    return () => { release(); window.removeEventListener("blur", release); document.removeEventListener("visibilitychange", visibility); };
  }, []);
  const set = (v: boolean) => {
    if (down.current !== v) {
      down.current = v;
      onChange(v);
    }
  };
  return (
    <button
      type="button"
      aria-label={hint ?? label}
      title={hint}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        set(true);
      }}
      onPointerUp={() => set(false)}
      onPointerCancel={() => set(false)}
      onLostPointerCapture={() => set(false)}
      onPointerLeave={() => set(false)}
      onContextMenu={(e) => e.preventDefault()}
      className={`touch-none select-none rounded-lg border border-border bg-surface-2/90 text-lg font-semibold text-fg active:border-primary active:bg-primary active:text-primary-fg ${wide ? "h-14 w-24" : "h-14 w-14"} ${className ?? ""}`}
    >
      {label}
    </button>
  );
}
