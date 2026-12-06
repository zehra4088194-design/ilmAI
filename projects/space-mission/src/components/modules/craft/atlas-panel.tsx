import { useMemo } from "react";
import { CRAFTS, CRAFT_BY_ID, DATA_AS_OF } from "../../../modules/craft/crafts";
import { filterCrafts } from "../../../modules/craft/filter";
import { useAtlas } from "./store";
import { CraftRow, DetailCard, FilterBar, Timeline } from "./parts";

export function AtlasPanel({ onClose }: { onClose: () => void }) {
  const filters = useAtlas((s) => s.filters);
  const dateMs = useAtlas((s) => s.dateMs);
  const selected = useAtlas((s) => s.selected);
  const select = useAtlas((s) => s.select);
  const list = useMemo(() => filterCrafts(CRAFTS, filters, dateMs), [filters, dateMs]);
  const craft = selected ? CRAFT_BY_ID[selected] : null;
  return (
    <div className="flex h-full flex-col gap-3 text-fg">
      <header className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-lg leading-tight">Spacecraft Atlas</h2>
          <p className="text-xs text-muted">Every craft humans sent · data as of {DATA_AS_OF}, approximate</p>
        </div>
        <button onClick={onClose} aria-label="Close atlas" className="min-h-11 min-w-11 rounded-md px-2 py-1 text-muted hover:text-fg">✕</button>
      </header>
      <FilterBar />
      <Timeline />
      {craft && <DetailCard craft={craft} onClose={() => select(null)} />}
      <p className="text-xs text-muted">{list.length} of {CRAFTS.length} craft · open <span className="text-fg">Explore → Mission Map</span> to see them in the Solar System</p>
      <ul className="-mx-1 flex-1 overflow-y-auto" aria-label="Spacecraft list">
        {list.map((c) => <li key={c.id}><CraftRow craft={c} active={c.id === selected} onPick={() => select(c.id === selected ? null : c.id)} /></li>)}
        {list.length === 0 && <li className="px-2 py-6 text-center text-sm text-muted">Nothing launched by then matches these filters.</li>}
      </ul>
    </div>
  );
}
