import { useMemo, useSyncExternalStore } from "react";
import { allCodex } from "@/modules/registry";
import { buildCatalog, type CatalogEntry } from "@/modules/codex/catalog";
import { getState, subscribe } from "@/modules/codex/events";
import { buildIndex } from "@/modules/codex/search";
import type { CodexState } from "@/modules/codex/types";

export function useCodexState(): CodexState {
  return useSyncExternalStore(subscribe, getState, getState);
}

export function useCatalog() {
  return useMemo(() => {
    const catalog: CatalogEntry[] = buildCatalog(allCodex());
    return { catalog, index: buildIndex(catalog) };
  }, []);
}
