import type { CodexEntry } from "../types.ts";
import { ENTRIES, type Group } from "./entries.ts";
import { STATUS_LABEL } from "./status.ts";

const CATEGORY: Record<Group, string> = {
  established: "Extreme physics · Established",
  dark: "Extreme physics · Dark sector",
  speculative: "Extreme physics · Speculative (unproven)",
};

/** Every entry opens with a 'Status:' fact. Speculative ones read "Speculative / unproven". */
export const codex: CodexEntry[] = ENTRIES.map((e) => ({
  id: e.id,
  title: e.status === "speculative" ? `${e.title} (speculative)` : e.title,
  category: CATEGORY[e.group],
  body: e.body,
  facts: [`Status: ${STATUS_LABEL[e.status]}`, ...e.facts, "Values approximate, as of late 2026."],
}));
