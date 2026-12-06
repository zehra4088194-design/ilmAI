/** Epistemic status of every claim in the "extreme" module. Speculative things MUST show the SPECULATIVE_BADGE text. */
export type Status = "established" | "strong" | "hypothesis" | "speculative";

export const STATUS_LABEL: Record<Status, string> = {
  established: "Established",
  strong: "Strong evidence",
  hypothesis: "Hypothesis",
  speculative: "Speculative / unproven",
};

export const STATUS_HELP: Record<Status, string> = {
  established: "Measured or rigorously derived; textbook-level.",
  strong: "Robust theory and/or indirect observation, widely accepted, not directly confirmed.",
  hypothesis: "Serious scientific proposal with some motivation; open, contested or only partly tested.",
  speculative: "Mathematically possible or philosophically interesting, with no supporting observation.",
};

export const SPECULATIVE_BADGE = STATUS_LABEL.speculative;
export const isSpeculative = (s: Status) => s === "speculative";
