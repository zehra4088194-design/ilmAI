/**
 * Codex / Campaign hook. Does not import other modules: it announces events on window as
 * CustomEvent("apsis:event", { detail: { type, ... } }). If a global helper `report` (or `apsisReport`) exists it is also called.
 */
export type ApsisEventDetail = { type: string; source: "classroom"; ts: number; [k: string]: unknown };

export function report(type: string, data: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  const detail: ApsisEventDetail = { type, source: "classroom", ts: Date.now(), ...data };
  try {
    window.dispatchEvent(new CustomEvent("apsis:event", { detail }));
    const w = window as unknown as { report?: (t: string, d?: unknown) => void; apsisReport?: (t: string, d?: unknown) => void };
    const helper = typeof w.apsisReport === "function" ? w.apsisReport : typeof w.report === "function" ? w.report : null;
    helper?.(type, detail);
  } catch {
    /* never break the lesson */
  }
}

export const reportLessonDone = (lesson: string, score: number, total: number) => report("lesson_done", { lesson, score, total });
