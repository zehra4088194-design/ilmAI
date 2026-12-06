import { useSyncExternalStore } from "react";
import { store } from "@/modules/classroom/store";
import { dir, t } from "@/modules/classroom/i18n";
import type { Lang } from "@/modules/classroom/types";

const noop = () => () => {};
const server = () => store().settings; // never read on the server in practice

export function useSettings() {
  const s = store();
  return useSyncExternalStore(s.subscribe, () => s.settings, server);
}
export function useProgress() {
  const s = store();
  return useSyncExternalStore(s.subscribe, () => s.progress, () => s.progress);
}
export function useRoster() {
  const s = store();
  return useSyncExternalStore(s.subscribe, () => s.roster, () => s.roster);
}
export function useCustomQ() {
  const s = store();
  return useSyncExternalStore(s.subscribe, () => s.custom, () => s.custom);
}

/** Language helpers bound to the saved setting. */
export function useLang() {
  const { lang } = useSettings();
  return { lang, dir: dir(lang), cls: lang === "ur" ? "cr-ur" : "", tr: (k: string, v?: Record<string, string | number>) => t(k, lang as Lang, v) };
}

export { noop };
