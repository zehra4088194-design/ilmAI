import type { CustomQ, Lang, Progress, ProgressExport, Snapshot } from "./types.ts";
import { scenarioById } from "./scenarios.ts";
import { lessonById, questionById } from "./lessons.ts";
import { validateCustom } from "./quiz.ts";

/* ---------- base64url (works in browsers and Node) ---------- */

const enc = new TextEncoder();
const dec = new TextDecoder();

export function toB64Url(text: string): string {
  const bytes = enc.encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromB64Url(s: string): string {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return dec.decode(bytes);
}

/* ---------- class code ---------- */

export type ClassBundle = {
  /** lesson id (with "classroom:" prefix) */
  lesson?: string;
  /** named scenario id, or an inline snapshot */
  scenario?: string;
  snapshot?: Snapshot;
  /** value of the scenario slider */
  param?: number;
  lang?: Lang;
  /** quiz question ids (bank) and inline custom questions */
  quiz?: { ids: string[]; custom?: CustomQ[]; seed?: number; title?: string };
  /** teacher's note shown on join */
  note?: string;
};

const PREFIX = "APS1.";
const NS = "classroom:";
const strip = (id?: string) => (id && id.startsWith(NS) ? id.slice(NS.length) : id);
const add = (id?: string) => (id && !id.includes(":") ? NS + id : id);

/** Short two-letter-pair check so a teacher can read a code aloud and confirm it. */
export function checksum(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36).toUpperCase().padStart(4, "0").slice(-4);
}

export function encodeClassCode(b: ClassBundle): string {
  const compact: Record<string, unknown> = {
    l: strip(b.lesson),
    s: strip(b.scenario),
    n: b.snapshot,
    p: b.param,
    g: b.lang,
    q: b.quiz ? { i: b.quiz.ids.map((i) => strip(i)), c: b.quiz.custom?.length ? b.quiz.custom : undefined, s: b.quiz.seed, t: b.quiz.title } : undefined,
    m: b.note,
  };
  for (const k of Object.keys(compact)) if (compact[k] === undefined) delete compact[k];
  const body = toB64Url(JSON.stringify(compact));
  return `${PREFIX}${body}`;
}

export function decodeClassCode(code: string): ClassBundle | null {
  try {
    let raw = code.trim();
    const hashAt = raw.indexOf("cc=");
    if (hashAt >= 0) raw = decodeURIComponent(raw.slice(hashAt + 3).split("&")[0]!);
    if (!raw.startsWith(PREFIX)) return null;
    const obj = JSON.parse(fromB64Url(raw.slice(PREFIX.length))) as Record<string, unknown>;
    if (typeof obj !== "object" || obj === null) return null;
    const out: ClassBundle = {};
    if (typeof obj.l === "string") {
      const id = add(obj.l)!;
      if (!lessonById(id)) return null;
      out.lesson = id;
    }
    if (typeof obj.s === "string") {
      const id = add(obj.s)!;
      const full = id.startsWith(NS + "sc-") ? id : NS + "sc-" + obj.s.replace(/^sc-/, "");
      if (!scenarioById(full)) return null;
      out.scenario = full;
    }
    if (obj.n && typeof obj.n === "object") {
      const n = obj.n as Snapshot;
      if (!Array.isArray(n.bodies) || n.bodies.length > 56 || !n.bodies.every((x) => x &&
        [x.x, x.y, x.vx, x.vy, x.m].every((v) => typeof v === "number" && Number.isFinite(v)) && x.m > 0 &&
        (x.k === "star" || x.k === "rock") &&
        (x.f === undefined || ["rock", "brown", "protostar", "ms", "giant", "supergiant", "wd", "neutron", "hole"].includes(x.f)) &&
        (x.c === undefined || typeof x.c === "string") && (x.col === undefined || typeof x.col === "string") &&
        (x.pl == null || ["comet", "debris", "moon", "dwarf", "rocky", "ocean", "gas", "ice"].includes(x.pl)))) return null;
      if (n.epoch !== undefined && (typeof n.epoch !== "number" || !Number.isFinite(n.epoch) || n.epoch < 0)) return null;
      if (n.viewR !== undefined && (typeof n.viewR !== "number" || !Number.isFinite(n.viewR) || n.viewR <= 0)) return null;
      out.snapshot = n;
    }
    if (typeof obj.p === "number" && Number.isFinite(obj.p)) out.param = obj.p;
    if (obj.g === "en" || obj.g === "ur") out.lang = obj.g;
    if (typeof obj.m === "string") out.note = obj.m.slice(0, 280);
    if (obj.q && typeof obj.q === "object") {
      const q = obj.q as { i?: unknown; c?: unknown; s?: unknown; t?: unknown };
      if (Array.isArray(q.i)) {
        const custom = Array.isArray(q.c) ? q.c.filter(validateCustom).slice(0, 100) : [];
        const ids = [...new Set(q.i.filter((x): x is string => typeof x === "string").map((x) => add(x)!))]
          .filter((id) => questionById(id) || custom.some((c) => c.id === id));
        if (ids.length === 0) return null;
        out.quiz = {
          ids,
          custom: custom.length ? custom : undefined,
          seed: typeof q.s === "number" && Number.isFinite(q.s) ? q.s : undefined,
          title: typeof q.t === "string" ? q.t.slice(0, 80) : undefined,
        };
      }
    }
    if (!out.lesson && !out.scenario && !out.snapshot && !out.quiz) return null;
    return out;
  } catch {
    return null;
  }
}

export function classUrl(code: string, base: { origin: string; pathname: string }): string {
  const pathname = base.pathname === "/project-experiences/space-exploration/index.html" ? "/projects/space-exploration" : base.pathname;
  return `${base.origin}${pathname}#cc=${encodeURIComponent(code)}`;
}

/* ---------- progress export / import ---------- */

export function exportProgress(student: string, progress: Progress, now = Date.now()): ProgressExport {
  return { app: "apsis-classroom", v: 1, student: student.slice(0, 60), exportedAt: now, progress };
}

const num = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : d);

/** Validates untrusted JSON. Returns null if it is not a classroom progress file. */
export function parseProgressExport(text: string): ProgressExport | null {
  try {
    const o = JSON.parse(text) as Partial<ProgressExport>;
    if (!o || o.app !== "apsis-classroom" || o.v !== 1 || typeof o.progress !== "object" || o.progress === null || Array.isArray(o.progress)) return null;
    const progress: Progress = {};
    for (const [id, p] of Object.entries(o.progress)) {
      if (!lessonById(id) || !p || typeof p !== "object") continue;
      const q = p as unknown as Record<string, unknown>;
      const total = Math.max(0, Math.floor(num(q.total)));
      progress[id] = {
        done: q.done === true,
        score: Math.min(total, Math.max(0, Math.floor(num(q.score)))),
        total,
        best: Math.min(total, Math.max(0, Math.floor(num(q.best)))),
        attempts: Math.max(0, Math.floor(num(q.attempts))),
        stepsSeen: Math.max(0, Math.floor(num(q.stepsSeen))),
        lastAt: Math.max(0, num(q.lastAt)),
      };
    }
    return { app: "apsis-classroom", v: 1, student: typeof o.student === "string" ? o.student.slice(0, 60) : "", exportedAt: num(o.exportedAt), progress };
  } catch {
    return null;
  }
}

export type StudentSummary = { name: string; done: number; lessons: number; avgPct: number | null; attempts: number; lastAt: number };

export function summarize(p: ProgressExport, totalLessons: number): StudentSummary {
  const rows = Object.values(p.progress);
  const done = rows.filter((r) => r.done).length;
  const scored = rows.filter((r) => r.total > 0);
  const avg = scored.length ? Math.round((scored.reduce((a, r) => a + r.best / r.total, 0) / scored.length) * 100) : null;
  return { name: p.student || "—", done, lessons: totalLessons, avgPct: avg, attempts: rows.reduce((a, r) => a + r.attempts, 0), lastAt: Math.max(0, ...rows.map((r) => r.lastAt)) };
}

export function summaryCsv(rows: StudentSummary[]): string {
  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
  return ["name,lessons_done,lessons_total,avg_best_percent,attempts", ...rows.map((r) => [esc(r.name), r.done, r.lessons, r.avgPct ?? "", r.attempts].join(","))].join("\n");
}
