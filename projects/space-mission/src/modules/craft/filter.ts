import { DESTS, type Craft, type Filters } from "./types.ts";
import { launchMs, statusAt } from "./position.ts";

export const decadeOf = (iso: string) => Math.floor(Number(iso.slice(0, 4)) / 10) * 10;
export const DECADES = [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020];
const destLabel: Record<string, string> = Object.fromEntries(DESTS.map((d) => [d.id, d.label.toLowerCase()]));

export const isFiltered = (f: Filters) =>
  f.agencies.length + f.dests.length + f.decades.length + f.statuses.length > 0 || f.crew !== "all" || f.query.trim() !== "";

/** Does the craft pass the facet filters (everything except the timeline)? */
export function passes(c: Craft, f: Filters, ms: number): boolean {
  if (f.agencies.length && !f.agencies.includes(c.group)) return false;
  if (f.dests.length && !f.dests.includes(c.dest)) return false;
  if (f.decades.length && !f.decades.includes(decadeOf(c.launch))) return false;
  if (f.crew === "crewed" && !c.crewed) return false;
  if (f.crew === "uncrewed" && c.crewed) return false;
  if (f.statuses.length) {
    const s = statusAt(c, ms);
    if (!s || !f.statuses.includes(s)) return false;
  }
  const q = f.query.trim().toLowerCase();
  if (q) {
    const hay = `${c.name} ${c.aliases.join(" ")} ${c.agency} ${c.group} ${destLabel[c.dest]} ${c.goal} ${c.id}`.toLowerCase();
    for (const term of q.split(/\s+/)) if (!hay.includes(term)) return false;
  }
  return true;
}

/** Craft visible at date `ms` (launched by then) that pass the filters, in launch order. */
export function filterCrafts(list: Craft[], f: Filters, ms: number): Craft[] {
  const out: Craft[] = [];
  for (const c of list) if (launchMs(c) <= ms && passes(c, f, ms)) out.push(c);
  return out;
}
