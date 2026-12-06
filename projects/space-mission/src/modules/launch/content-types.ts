// Shared content contracts for the "launch" module. Pure types: no runtime code, no imports.
// All ids are prefixed "launch:".

export type StepGroup = "prep" | "countdown" | "ascent" | "orbit" | "booster" | "capsule" | "shuttle";

export type Formula = {
  label: string; // e.g. "Tsiolkovsky rocket equation"
  expr: string; // plain-text/unicode maths, e.g. "Δv = Isp · g0 · ln(m0 / mf)"
  note?: string; // what the symbols mean / typical numbers
};

export type TimelineStep = {
  id: string; // "launch:step-<name>"
  group: StepGroup;
  title: string;
  clock: string; // display clock, e.g. "T-24 h", "T+1:10", "Return"
  summary: string; // one-line callout shown on the HUD (<= 110 chars)
  explain: string; // Explain-card body: 2-5 short paragraphs of physics/procedure, plain text, \n\n between paragraphs
  formulas?: Formula[];
  facts?: string[]; // short factual bullets
  watch?: string[]; // telemetry keys worth watching: alt speed vspeed accel g q mach fuel stage twr apogee perigee thrust mass
  checklist?: { t: string; item: string }[]; // used by the countdown steps
};

export type FailureCard = {
  id: string; // "launch:fail-<name>"
  kind: "abort" | "history" | "scrub";
  title: string;
  when?: string; // "28 Jan 1986" for history cards
  summary: string; // 1-2 sentences
  what: string; // what happened / how the system works (factual, respectful)
  lesson: string; // what changed afterwards / what students should take from it
  facts?: string[];
  triggerable?: boolean; // true if the sim can trigger this (pad abort, LES, RTLS/TAL, engine-out, weather scrub)
};

export type SiteFact = {
  id: string; // "launch:site-<name>"
  name: string;
  short: string; // short label for map pins
  country: string;
  lat: number;
  lon: number;
  operator: string;
  summary: string;
  facts: string[];
  azimuthRangeDeg?: [number, number]; // typical launch azimuth range (degrees clockwise from north)
  inclinations: string; // e.g. "28.5-57 deg (typical)"
  notableLaunches: string[];
  firstLaunch?: string;
};

export type TimelineEntry = { date: string; text: string };

export type PakistanProgramme = {
  asOf: string; // e.g. "2 Dec 2026"
  intro: string;
  timeline: TimelineEntry[];
  notes: string[]; // caveats ("status unconfirmed", etc.)
  sources: { title: string; url: string }[];
};

export type CodexLite = { id: string; title: string; category: string; body: string; facts?: string[] };
