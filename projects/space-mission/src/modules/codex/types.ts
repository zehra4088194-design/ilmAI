import type { CodexEntry } from "../types.ts";

/** Codex entry plus optional module-local metadata. Other modules can ignore it. */
export type CodexItem = CodexEntry & {
  /** ISO date (YYYY, YYYY-MM or YYYY-MM-DD). Optional: otherwise parsed from a "Launched: ..." style fact. */
  date?: string;
  /** Discovery ids that also unlock this entry (any one is enough). */
  via?: string[];
};

export type CodexState = {
  /** id -> unlock timestamp (ms) */
  unlocked: Record<string, number>;
  favourites: string[];
  revealAll: boolean;
  /** ids of entries the player has not opened yet since unlocking */
  fresh: string[];
  quizBest: number;
  quizPlayed: number;
};
