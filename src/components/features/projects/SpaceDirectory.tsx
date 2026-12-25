'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight, BookOpen, ChevronDown, FlaskConical, Orbit, Rocket, Satellite, Search } from 'lucide-react';
import { SPACE_DIRECTORY, SPACECRAFT_DIRECTORY, spaceEntryHref } from '@/lib/projects/space-directory';

const ICONS = { experiments: FlaskConical, explore: Orbit, missions: Rocket, spacecraft: Satellite, reference: BookOpen };
const STYLES: Record<string, string> = {
  experiments: 'bg-violet-500/10 text-violet-600 dark:text-violet-300',
  explore: 'bg-sky-500/10 text-sky-600 dark:text-sky-300',
  missions: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  spacecraft: 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-300',
  reference: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
};
const craftCount = SPACECRAFT_DIRECTORY.groups.reduce((sum, group) => sum + group.entries.length, 0);

function matches(query: string, ...values: string[]) {
  const text = values.join(' ').toLowerCase();
  return query.split(/\s+/).filter(Boolean).every((word) => text.includes(word));
}

export function SpaceDirectory() {
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const matchingCraft = SPACECRAFT_DIRECTORY.groups.map((group) => ({
    ...group,
    entries: group.entries.filter((item) => matches(query, item.name, ...item.aliases, item.agency, item.year, group.label)),
  })).filter((group) => group.entries.length);
  const sections = SPACE_DIRECTORY.map((group) => ({
    ...group,
    entries: group.entries.filter((entry) => matches(query, entry.title, entry.description, group.title)),
  })).filter((group) => group.entries.length || (group.id === 'spacecraft' && matchingCraft.length));
  const count = sections.reduce((sum, group) => sum + group.entries.length, 0)
    + matchingCraft.reduce((sum, group) => sum + group.entries.length, 0);

  return (
    <div className="space-y-7">
      <div className="bg-card border-border space-y-3 rounded-2xl border p-4 sm:p-5">
        <label className="relative block">
          <span className="sr-only">Search experiments, missions and spacecraft</span>
          <Search className="text-muted-foreground absolute top-1/2 left-3 size-5 -translate-y-1/2" aria-hidden />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search e.g. 3D fabric, Voyager, Mars…" type="search" className="bg-background border-border focus-visible:ring-primary w-full min-w-0 rounded-xl border py-3 pr-3 pl-10 text-sm outline-none focus-visible:ring-2" />
        </label>
        <nav aria-label="Space project categories" className="flex flex-wrap gap-2">
          {sections.map((group) => {
            const Icon = ICONS[group.id as keyof typeof ICONS] ?? Orbit;
            return <a key={group.id} href={'#space-' + group.id} className="border-border hover:bg-muted inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold"><Icon className="size-3.5" aria-hidden />{group.title}</a>;
          })}
        </nav>
        {query && <p role="status" className="text-muted-foreground text-xs">{count} matching options.{!count && ' Try another search.'}</p>}
      </div>
      {sections.map((group) => {
        const Icon = ICONS[group.id as keyof typeof ICONS] ?? Orbit;
        const accent = STYLES[group.id] ?? STYLES.explore;
        return (
          <section id={'space-' + group.id} key={group.id} aria-labelledby={'heading-' + group.id} className="scroll-mt-24 space-y-3">
            <div className="flex items-start gap-3">
              <div className={accent + ' grid size-11 shrink-0 place-items-center rounded-xl'}><Icon className="size-5" aria-hidden /></div>
              <div className="min-w-0 flex-1">
                <h2 id={'heading-' + group.id} className="text-xl font-semibold tracking-tight">{group.title}</h2>
                <p className="text-muted-foreground mt-0.5 text-sm">{group.description}</p>
              </div>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {group.entries.map((entry) => (
                <Link href={spaceEntryHref(entry.id)} prefetch={false} key={entry.id} className="group bg-card border-border hover:border-primary/50 hover:bg-muted/30 focus-visible:ring-primary flex min-h-24 min-w-0 items-start gap-3 rounded-xl border p-3.5 shadow-sm transition-colors outline-none focus-visible:ring-2">
                  <span className={accent + ' mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg'}><Icon className="size-4" aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm leading-snug font-semibold">{entry.title}</span>
                    <span className="text-muted-foreground mt-1 block text-xs leading-relaxed">{entry.description}</span>
                  </span>
                  <ArrowUpRight className="text-muted-foreground group-hover:text-primary mt-0.5 size-4 shrink-0" aria-hidden />
                </Link>
              ))}
            </div>
            {group.id === 'spacecraft' && matchingCraft.length > 0 && (
              <div className="bg-card border-border space-y-2 rounded-2xl border p-3 sm:p-4">
                <div className="px-1 pb-1">
                  <h3 className="text-sm font-semibold">{craftCount} spacecraft and historic missions</h3>
                  <p className="text-muted-foreground mt-1 text-xs">Expand a destination or search by mission name. Catalogue as of {SPACECRAFT_DIRECTORY.dataAsOf}; positions are estimates, not live telemetry.</p>
                </div>
                {matchingCraft.map((destination) => (
                  <details key={destination.id + (query ? ':search' : ':browse')} open={query ? true : undefined} className="group border-border rounded-xl border">
                    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                      <span>{destination.label} <span className="text-muted-foreground ml-1 text-xs font-normal">{destination.entries.length}</span></span>
                      <ChevronDown className="text-muted-foreground size-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
                    </summary>
                    <div className="border-border grid gap-2 border-t p-2 sm:grid-cols-2 lg:grid-cols-3">
                      {destination.entries.map((craft) => (
                        <Link key={craft.id} href={spaceEntryHref(craft.id)} prefetch={false} className="bg-muted/40 hover:bg-muted focus-visible:ring-primary flex min-h-14 items-center gap-2 rounded-lg px-3 py-2 text-sm outline-none focus-visible:ring-2">
                          <Satellite className="text-muted-foreground size-4 shrink-0" aria-hidden />
                          <span className="min-w-0 flex-1"><span className="block font-medium">{craft.name}</span><span className="text-muted-foreground block text-xs">{craft.agency} · {craft.year}</span></span>
                          <ArrowUpRight className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
                        </Link>
                      ))}
                    </div>
                  </details>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
