import type { CodexItem } from "./types.ts";
import { parseDate } from "./catalog.ts";
import { normalize } from "./search.ts";

export type Question = {
  id: string;
  kind: "clue" | "value" | "year";
  prompt: string;
  clue?: string;
  options: string[];
  answer: number;
  explain: string;
  entryId: string;
};

export function mulberry(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: readonly T[], rng: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

const GENERIC = new Set(["star", "stars", "class", "planet", "body", "bodies", "world", "space", "that", "with", "from", "the", "and"]);
const LABEL_RE = /^([A-Z][A-Za-z' -]{2,28}):\s+(.{2,80})$/;
const SKIP_LABELS = new Set(["In Apsis", "Example", "Examples", "Spectrum", "Why it matters", "Use", "Result", "Recognition", "Status", "Count", "Stability"]);
const DATE_LABELS = new Set(["Launched", "Discovered", "Landed", "Detected", "Imaged", "Announced", "Confirmed", "Published", "Described", "Predicted", "Derived", "Adopted", "Recovered", "Date"]);

type LabelFact = { label: string; value: string };
const labelFact = (fact: string): LabelFact | null => {
  const m = LABEL_RE.exec(fact);
  return m ? { label: m[1]!, value: m[2]! } : null;
};

const titleWords = (title: string) => normalize(title).split(" ").filter((w) => w.length >= 4 && !GENERIC.has(w));

function clueFacts(e: CodexItem): string[] {
  const banned = titleWords(e.title);
  return (e.facts ?? []).filter((f) => {
    if (f.startsWith("In Apsis")) return false;
    const n = normalize(f);
    return !banned.some((w) => n.includes(w));
  });
}

function pickDistinct<T>(pool: readonly T[], n: number, rng: () => number, key: (t: T) => string, exclude: Set<string>): T[] {
  const out: T[] = [];
  const seen = new Set(exclude);
  for (const t of shuffle(pool, rng)) {
    const k = key(t);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(t);
    if (out.length === n) break;
  }
  return out;
}

function clueQuestion(e: CodexItem, entries: readonly CodexItem[], rng: () => number): Question | null {
  const facts = clueFacts(e);
  if (facts.length === 0) return null;
  const fact = facts[Math.floor(rng() * facts.length)]!;
  const same = entries.filter((x) => x.id !== e.id && x.category === e.category);
  const others = entries.filter((x) => x.id !== e.id && x.category !== e.category);
  const ex = new Set([normalize(e.title)]);
  const picks = pickDistinct(same, 3, rng, (x) => normalize(x.title), ex);
  if (picks.length < 3) picks.push(...pickDistinct(others, 3 - picks.length, rng, (x) => normalize(x.title), new Set([...ex, ...picks.map((p) => normalize(p.title))])));
  if (picks.length < 3) return null;
  const options = shuffle([e.title, ...picks.map((p) => p.title)], rng);
  return {
    id: `${e.id}#clue`,
    kind: "clue",
    prompt: "Which Codex entry does this clue describe?",
    clue: fact,
    options,
    answer: options.indexOf(e.title),
    explain: `${e.title}: ${fact}`,
    entryId: e.id,
  };
}

function valueQuestion(e: CodexItem, entries: readonly CodexItem[], rng: () => number): Question | null {
  const cands = (e.facts ?? []).map(labelFact).filter((x): x is LabelFact => !!x && !SKIP_LABELS.has(x.label) && !DATE_LABELS.has(x.label));
  for (const lf of shuffle(cands, rng)) {
    const pool: string[] = [];
    for (const o of entries) {
      if (o.id === e.id) continue;
      for (const f of o.facts ?? []) {
        const l = labelFact(f);
        if (l && l.label === lf.label) pool.push(l.value);
      }
    }
    const wrong = pickDistinct(pool, 3, rng, (v) => normalize(v), new Set([normalize(lf.value)]));
    if (wrong.length < 3) continue;
    const options = shuffle([lf.value, ...wrong], rng);
    return {
      id: `${e.id}#value:${lf.label}`,
      kind: "value",
      prompt: `${e.title}: what is its "${lf.label.toLowerCase()}"?`,
      options,
      answer: options.indexOf(lf.value),
      explain: `${e.title} — ${lf.label}: ${lf.value}`,
      entryId: e.id,
    };
  }
  return null;
}

function yearQuestion(e: CodexItem, rng: () => number, thisYear: number): Question | null {
  const d = parseDate(e);
  if (!d || d.year < 1000) return null;
  const set = new Set<number>([d.year]);
  const deltas = shuffle([1, 2, 3, 4, 5, 7, 10, 15, 20, 30], rng);
  for (const dl of deltas) {
    const y = rng() < 0.5 ? d.year - dl : d.year + dl;
    const alt = y > thisYear ? d.year - dl : y;
    if (alt <= thisYear && alt > 0) set.add(alt);
    if (set.size === 4) break;
  }
  if (set.size < 4) return null;
  const options = shuffle([...set].map(String), rng);
  const verb = d.label.toLowerCase();
  return {
    id: `${e.id}#year`,
    kind: "year",
    prompt: `In which year was ${e.title} ${verb === "date" ? "dated" : verb}?`,
    options,
    answer: options.indexOf(String(d.year)),
    explain: `${e.title}: ${d.label} ${d.text}`,
    entryId: e.id,
  };
}

/** Builds up to `count` questions (default 10) from entries. Returns fewer when the pool is thin. */
export function generateQuiz(entries: readonly CodexItem[], rng: () => number = Math.random, count = 10, thisYear = new Date().getFullYear()): Question[] {
  if (entries.length < 4) return [];
  const order = shuffle(entries, rng);
  const out: Question[] = [];
  const usedEntries = new Set<string>();
  const kinds: Array<"clue" | "value" | "year"> = ["clue", "value", "year"];
  let turn = Math.floor(rng() * 3);
  for (const e of order) {
    if (out.length >= count) break;
    for (let k = 0; k < 3; k++) {
      const kind = kinds[(turn + k) % 3]!;
      const q = kind === "clue" ? clueQuestion(e, entries, rng) : kind === "value" ? valueQuestion(e, entries, rng) : yearQuestion(e, rng, thisYear);
      if (q && !usedEntries.has(e.id)) {
        out.push(q);
        usedEntries.add(e.id);
        turn++;
        break;
      }
    }
  }
  return out;
}
