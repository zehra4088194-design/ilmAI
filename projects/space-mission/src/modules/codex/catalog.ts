import { CATEGORY_ORDER } from "./entries.ts";
import { isLockable } from "./events.ts";
import type { CodexItem, CodexState } from "./types.ts";

export type ParsedDate = { year: number; value: number; label: string; text: string };
export type CatalogEntry = { item: CodexItem; native: boolean; date: ParsedDate | null };

const DATE_LABELS = "Launched|Discovered|Landed|Detected|Imaged|Announced|Confirmed|Published|Described|Predicted|Derived|Adopted|Recovered|Date";
const DATE_RE = new RegExp(`^(${DATE_LABELS}):\\s*(\\d{4})(?:-(\\d{2}))?(?:-(\\d{2}))?`, "i");
const ISO_RE = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function make(label: string, y: string, m?: string, d?: string): ParsedDate | null {
  const year = Number(y);
  const month = m ? Number(m) : 0;
  const day = d ? Number(d) : 0;
  if (!Number.isFinite(year) || month > 12 || day > 31) return null;
  const value = year + (month ? (month - 1) / 12 : 0.5 - 1 / 24) + (day ? (day - 1) / 365 : 0);
  const text = day ? `${day} ${MONTHS[month - 1]} ${year}` : month ? `${MONTHS[month - 1]} ${year}` : `${year}`;
  return { year, value, label, text };
}

/** Date from the `date` field, else the first "Launched: 1957-10-04"-style fact. */
export function parseDate(item: CodexItem): ParsedDate | null {
  if (item.date) {
    const m = ISO_RE.exec(item.date.trim());
    if (m) return make("Date", m[1]!, m[2], m[3]);
  }
  for (const fact of item.facts ?? []) {
    const m = DATE_RE.exec(fact.trim());
    if (m) return make(m[1]!.charAt(0).toUpperCase() + m[1]!.slice(1).toLowerCase(), m[2]!, m[3], m[4]);
  }
  return null;
}

/** De-duplicates by id (first wins) and tags each entry. */
export function buildCatalog(entries: readonly CodexItem[]): CatalogEntry[] {
  const seen = new Set<string>();
  const out: CatalogEntry[] = [];
  for (const item of entries) {
    if (!item || typeof item.id !== "string" || seen.has(item.id)) continue;
    seen.add(item.id);
    out.push({ item, native: item.id.startsWith("codex:"), date: parseDate(item) });
  }
  return out;
}

export function isEntryUnlocked(c: CatalogEntry, state: CodexState): boolean {
  if (state.revealAll) return true;
  const id = c.item.id;
  if (id in state.unlocked) return true;
  if (c.item.via?.some((v) => v in state.unlocked)) return true;
  return !c.native && !isLockable(id);
}

export function categoriesOf(catalog: readonly CatalogEntry[]): string[] {
  const set = new Set(catalog.map((c) => c.item.category));
  const known = CATEGORY_ORDER.filter((c) => set.has(c));
  const extra = [...set].filter((c) => !CATEGORY_ORDER.includes(c)).sort((a, b) => a.localeCompare(b));
  return [...known, ...extra];
}

export type Progress = { unlocked: number; total: number };

export function progressByCategory(catalog: readonly CatalogEntry[], state: CodexState): { all: Progress; byCategory: Map<string, Progress> } {
  const byCategory = new Map<string, Progress>();
  const all = { unlocked: 0, total: 0 };
  for (const c of catalog) {
    const p = byCategory.get(c.item.category) ?? { unlocked: 0, total: 0 };
    p.total += 1;
    all.total += 1;
    if (isEntryUnlocked(c, state)) {
      p.unlocked += 1;
      all.unlocked += 1;
    }
    byCategory.set(c.item.category, p);
  }
  return { all, byCategory };
}

export function shareText(item: CodexItem): string {
  const lines = [item.title, item.category, "", item.body];
  if (item.facts?.length) lines.push("", ...item.facts.map((f) => `• ${f}`));
  lines.push("", "— Apsis Codex");
  return lines.join("\n");
}
