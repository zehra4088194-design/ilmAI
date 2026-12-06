import type { CatalogEntry } from "./catalog.ts";

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const tokens = (s: string) => {
  const n = normalize(s);
  return n ? n.split(" ") : [];
};

/** Levenshtein distance with a cut-off: returns max+1 when the distance exceeds `max`. */
export function editDistance(a: string, b: string, max: number): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2 = new Array<number>(b.length + 1).fill(0);
  let prev = new Array<number>(b.length + 1);
  let cur = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    cur[0] = i;
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      let v = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + cost);
      // adjacent transposition (optimal string alignment)
      if (i > 1 && j > 1 && a.charCodeAt(i - 1) === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === b.charCodeAt(j - 1)) {
        v = Math.min(v, prev2[j - 2]! + 1);
      }
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    const t = prev2;
    prev2 = prev;
    prev = cur;
    cur = t;
  }
  return prev[b.length]!;
}

const maxDist = (len: number) => (len <= 3 ? 0 : len <= 6 ? 1 : 2);

export type SearchIndexEntry = {
  c: CatalogEntry;
  title: string[];
  cat: string[];
  text: string[];
  titleNorm: string;
};

/** Title words plus the initialism for 3+ word titles (James Webb Space Telescope -> jwst). */
function titleTokens(title: string): string[] {
  const t = tokens(title);
  if (t.length >= 3) t.push(t.map((w) => w[0]).join(""));
  return t;
}

export function buildIndex(catalog: readonly CatalogEntry[]): SearchIndexEntry[] {
  return catalog.map((c) => ({
    c,
    title: titleTokens(c.item.title),
    cat: tokens(c.item.category),
    text: [...new Set(tokens(`${c.item.body} ${(c.item.facts ?? []).join(" ")}`))],
    titleNorm: normalize(c.item.title),
  }));
}

function scoreToken(q: string, e: SearchIndexEntry): number {
  let best = 0;
  const d = maxDist(q.length);
  for (const t of e.title) {
    if (t === q) best = Math.max(best, 100);
    else if (t.startsWith(q)) best = Math.max(best, 80);
    else if (q.length >= 3 && t.includes(q)) best = Math.max(best, 55);
    else if (d > 0) {
      const dist = editDistance(q, t, d);
      if (dist <= d) best = Math.max(best, 48 - dist * 10);
    }
  }
  if (best >= 80) return best;
  for (const t of e.cat) {
    if (t === q || t.startsWith(q)) best = Math.max(best, 30);
  }
  for (const t of e.text) {
    if (t === q) best = Math.max(best, 12);
    else if (t.startsWith(q)) best = Math.max(best, 9);
    else if (q.length >= 4 && t.includes(q)) best = Math.max(best, 6);
    else if (d > 0 && q.length >= 5) {
      if (editDistance(q, t, d) <= d) best = Math.max(best, 5);
    }
  }
  return best;
}

/** Fuzzy search. Every query word must match something; results sorted by score then title. */
export function search(index: readonly SearchIndexEntry[], query: string): CatalogEntry[] {
  const qs = tokens(query);
  if (qs.length === 0) return index.map((e) => e.c);
  const scored: Array<{ e: SearchIndexEntry; s: number }> = [];
  for (const e of index) {
    let total = 0;
    let ok = true;
    for (const q of qs) {
      const s = scoreToken(q, e);
      if (s === 0) {
        ok = false;
        break;
      }
      total += s;
    }
    if (!ok) continue;
    if (e.titleNorm === qs.join(" ")) total += 100;
    scored.push({ e, s: total });
  }
  scored.sort((a, b) => b.s - a.s || a.e.c.item.title.localeCompare(b.e.c.item.title));
  return scored.map((x) => x.e.c);
}
