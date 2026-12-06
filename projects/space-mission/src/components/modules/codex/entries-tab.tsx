import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, Copy, Lock, Search, Share2, Star } from "lucide-react";
import { categoriesOf, isEntryUnlocked, progressByCategory, shareText, type CatalogEntry } from "@/modules/codex/catalog";
import { markSeen, toggleFavourite } from "@/modules/codex/events";
import { search, type SearchIndexEntry } from "@/modules/codex/search";
import type { CodexState } from "@/modules/codex/types";
import { report } from "@/modules/campaign/events";
import { copyText, shareOrCopy } from "./clipboard";

type Status = "all" | "unlocked" | "locked" | "favourites";
type Sort = "category" | "az" | "newest";
const chip = (on: boolean) => `min-h-11 min-w-11 shrink-0 rounded-full border px-2.5 text-xs ${on ? "border-primary bg-primary/15 text-fg" : "border-border bg-surface-2 text-muted hover:text-fg"}`;

export function EntriesTab({ catalog, index, state, openId, setOpenId }: { catalog: CatalogEntry[]; index: SearchIndexEntry[]; state: CodexState; openId: string | null; setOpenId: (id: string | null) => void }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status>("all");
  const [category, setCategory] = useState<string>("all");
  const [sort, setSort] = useState<Sort>("category");

  const categories = useMemo(() => categoriesOf(catalog), [catalog]);
  const { byCategory } = useMemo(() => progressByCategory(catalog, state), [catalog, state]);

  const open = openId ? catalog.find((c) => c.item.id === openId) : null;
  if (open) return <Detail c={open} state={state} onBack={() => setOpenId(null)} />;

  const q = query.trim();
  let list = q ? search(index, q) : catalog.slice();
  let hiddenLocked = 0;
  if (q) {
    const before = list.length;
    list = list.filter((c) => isEntryUnlocked(c, state));
    hiddenLocked = before - list.length;
  }
  list = list.filter((c) => {
    const un = isEntryUnlocked(c, state);
    if (category !== "all" && c.item.category !== category) return false;
    if (status === "unlocked") return un;
    if (status === "locked") return !un;
    if (status === "favourites") return state.favourites.includes(c.item.id);
    return true;
  });
  if (!q) {
    if (sort === "az") list.sort((a, b) => a.item.title.localeCompare(b.item.title));
    else if (sort === "newest") list.sort((a, b) => (state.unlocked[b.item.id] ?? 0) - (state.unlocked[a.item.id] ?? 0));
  }
  const grouped = !q && sort === "category";

  const rows: Array<{ header?: string; c?: CatalogEntry }> = [];
  if (grouped) {
    for (const cat of categories) {
      const items = list.filter((c) => c.item.category === cat);
      if (!items.length) continue;
      rows.push({ header: cat });
      for (const c of items) rows.push({ c });
    }
  } else for (const c of list) rows.push({ c });

  return (
    <div className="space-y-3">
      <label className="relative block">
        <span className="sr-only">Search the Codex</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search stars, missions, facts…"
          className="min-h-11 w-full rounded-lg border border-border bg-surface-2 pl-9 pr-3 text-sm outline-none placeholder:text-muted focus:border-primary"
        />
      </label>
      <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1" aria-label="Status filter">
        {(["all", "unlocked", "locked", "favourites"] as const).map((s) => (
          <button key={s} type="button" className={chip(status === s)} onClick={() => setStatus(s)} aria-pressed={status === s}>
            {s === "favourites" ? "★ Favourites" : s[0]!.toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>
      <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1" aria-label="Category filter">
        <button type="button" className={chip(category === "all")} onClick={() => setCategory("all")} aria-pressed={category === "all"}>
          All categories
        </button>
        {categories.map((cat) => {
          const p = byCategory.get(cat);
          return (
            <button key={cat} type="button" className={chip(category === cat)} onClick={() => setCategory(cat)} aria-pressed={category === cat}>
              {cat} <span className="text-muted">{p ? `${p.unlocked}/${p.total}` : ""}</span>
            </button>
          );
        })}
      </div>
      {!q ? (
        <div className="flex items-center justify-between text-xs text-muted">
          <span>{list.length} entries</span>
          <label className="flex items-center gap-1.5">
            Sort
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="min-h-11 rounded-md border border-border bg-surface-2 px-1.5 text-fg">
              <option value="category">Category</option>
              <option value="az">A–Z</option>
              <option value="newest">Newest unlocked</option>
            </select>
          </label>
        </div>
      ) : (
        <p className="text-xs text-muted">
          {list.length} result{list.length === 1 ? "" : "s"}
          {hiddenLocked ? ` · ${hiddenLocked} locked hidden` : ""}
        </p>
      )}
      {rows.length === 0 ? <p className="rounded-lg border border-border bg-surface-2 p-4 text-sm text-muted">{catalog.length === 0 ? "No Codex entries are installed." : "Nothing matches. Try another word or filter."}</p> : null}
      <ul className="space-y-1.5">
        {rows.map((r, i) =>
          r.header ? (
            <li key={`h-${r.header}`} className="pt-2 text-xs font-medium uppercase tracking-wide text-muted">
              {r.header} <span className="normal-case">{byCategory.get(r.header)?.unlocked}/{byCategory.get(r.header)?.total}</span>
            </li>
          ) : (
            <li key={r.c!.item.id + i}>
              <Row c={r.c!} state={state} onOpen={() => setOpenId(r.c!.item.id)} />
            </li>
          ),
        )}
      </ul>
    </div>
  );
}

function Row({ c, state, onOpen }: { c: CatalogEntry; state: CodexState; onOpen: () => void }) {
  const un = isEntryUnlocked(c, state);
  const fav = state.favourites.includes(c.item.id);
  const fresh = state.fresh.includes(c.item.id);
  if (!un) {
    const w = 40 + (c.item.title.length % 5) * 10;
    return (
      <button type="button" onClick={onOpen} aria-label={`Locked entry in ${c.item.category}`} className="flex min-h-12 w-full items-center gap-3 rounded-lg border border-dashed border-border bg-bg/50 px-3 py-2 text-left">
        <Lock className="size-4 shrink-0 text-muted" />
        <span className="min-w-0 flex-1">
          <span className="block h-3 rounded bg-surface-2" style={{ width: `${w}%` }} />
          <span className="mt-1.5 block h-2 w-1/3 rounded bg-surface-2/70" />
        </span>
        <span className="text-xs text-muted">Locked</span>
      </button>
    );
  }
  return (
    <button type="button" onClick={onOpen} className="flex min-h-12 w-full items-center gap-3 rounded-lg border border-border bg-surface-2 px-3 py-2 text-left hover:border-primary/40">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{c.item.title}</span>
        <span className="block truncate text-xs text-muted">
          {c.item.category}
          {c.date ? ` · ${c.date.text}` : ""}
        </span>
      </span>
      {fresh ? <span className="rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-fg">NEW</span> : null}
      {fav ? <Star className="size-4 shrink-0 fill-primary text-primary" aria-label="Favourite" /> : null}
    </button>
  );
}

function Detail({ c, state, onBack }: { c: CatalogEntry; state: CodexState; onBack: () => void }) {
  const un = isEntryUnlocked(c, state);
  const fav = state.favourites.includes(c.item.id);
  const [note, setNote] = useState("");
  useEffect(() => {
    if (un) {
      markSeen(c.item.id);
      report("codex-open", { id: c.item.id });
    }
  }, [un, c.item.id]);
  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(""), 2000);
    return () => window.clearTimeout(t);
  }, [note]);
  const btn = "inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-3 text-sm hover:border-primary/40";
  return (
    <article className="space-y-3">
      <button type="button" onClick={onBack} className="inline-flex min-h-11 items-center gap-1 text-sm text-muted hover:text-fg">
        <ChevronLeft className="size-4" /> All entries
      </button>
      {!un ? (
        <div className="space-y-3 rounded-xl border border-dashed border-border p-4 text-center">
          <Lock className="mx-auto size-8 text-muted" />
          <p className="text-sm font-medium">Undiscovered · {c.item.category}</p>
          <p className="text-sm text-muted">Spawn or meet this in the sandbox to unlock it. Related discoveries can unlock it too. You can also use Reveal all in Settings.</p>
          {c.date ? <p className="text-xs text-muted">Dated {c.date.year}</p> : null}
        </div>
      ) : (
        <>
          <div>
            <p className="text-xs uppercase tracking-wide text-muted">{c.item.category}{c.date ? ` · ${c.date.label} ${c.date.text}` : ""}</p>
            <h3 className="font-display text-xl leading-tight">{c.item.title}</h3>
          </div>
          <p className="text-sm leading-relaxed">{c.item.body}</p>
          {c.item.facts?.length ? (
            <ul className="space-y-1.5 rounded-lg border border-border bg-surface-2 p-3 text-sm">
              {c.item.facts.map((f) => (
                <li key={f} className="flex gap-2">
                  <span className="text-primary" aria-hidden>
                    •
                  </span>
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn} onClick={() => toggleFavourite(c.item.id)} aria-pressed={fav}>
              <Star className={`size-4 ${fav ? "fill-primary text-primary" : ""}`} /> {fav ? "Favourited" : "Favourite"}
            </button>
            <button
              type="button"
              className={btn}
              onClick={async () => setNote((await copyText(shareText(c.item))) ? "Copied to clipboard" : "Copy failed")}
            >
              <Copy className="size-4" /> Copy
            </button>
            <button
              type="button"
              className={btn}
              onClick={async () => {
                const r = await shareOrCopy(c.item.title, shareText(c.item));
                setNote(r === "copied" ? "Copied to clipboard" : r === "shared" ? "Shared" : r === "failed" ? "Share failed" : "");
              }}
            >
              <Share2 className="size-4" /> Share
            </button>
          </div>
          <p className="min-h-4 text-xs text-primary" role="status">
            {note}
          </p>
        </>
      )}
    </article>
  );
}
