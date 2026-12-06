// Pure music/mood logic for the procedural soundtrack. No WebAudio here, so it is testable in node.

export type Mood = "calm" | "solar" | "stellar" | "galaxy" | "cosmic" | "blackhole" | "tense";

export type EventName =
  | "discovery"
  | "missionComplete"
  | "supernova"
  | "blackHole"
  | "launch"
  | "merge"
  | "click"
  | "tutorialStep"
  | "warning";

export const EVENT_NAMES: EventName[] = [
  "discovery",
  "missionComplete",
  "supernova",
  "blackHole",
  "launch",
  "merge",
  "click",
  "tutorialStep",
  "warning",
];

export const MIDDLE_A = 440;
/** Equal-tempered frequency of a MIDI note number (69 = A4 = 440 Hz). */
export const midiToHz = (note: number) => MIDDLE_A * Math.pow(2, (note - 69) / 12);
export const hzToMidi = (hz: number) => 69 + 12 * Math.log2(hz / MIDDLE_A);

/** Scale-name aliases other modules may pass to setScale(). Anything unknown falls back to calm. */
const ALIASES: Record<string, Mood> = {
  sandbox: "calm",
  calm: "calm",
  home: "calm",
  planet: "solar",
  planets: "solar",
  solar: "solar",
  "solar-system": "solar",
  system: "solar",
  star: "stellar",
  stars: "stellar",
  stellar: "stellar",
  nebula: "stellar",
  galaxy: "galaxy",
  galactic: "galaxy",
  cluster: "galaxy",
  universe: "cosmic",
  cosmic: "cosmic",
  cosmos: "cosmic",
  deep: "cosmic",
  blackhole: "blackhole",
  "black-hole": "blackhole",
  relativity: "blackhole",
  hole: "blackhole",
  tense: "tense",
  danger: "tense",
};

export function moodForScale(name: string | null | undefined): Mood {
  if (!name) return "calm";
  const key = name.trim().toLowerCase().replace(/[\s_]+/g, "-");
  return ALIASES[key] ?? ALIASES[key.replace(/-/g, "")] ?? "calm";
}

/** Semitone offsets of the modes we use. */
export const MODES = {
  lydian: [0, 2, 4, 6, 7, 9, 11],
  major: [0, 2, 4, 5, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  minor: [0, 2, 3, 5, 7, 8, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  pentatonic: [0, 2, 4, 7, 9],
  minorPent: [0, 3, 5, 7, 10],
  wholeTone: [0, 2, 4, 6, 8, 10],
} as const;

export type MoodSpec = {
  /** MIDI root of the pad chords. */
  root: number;
  mode: keyof typeof MODES;
  /** Chord progression as scale-degree indices (0-based); each chord = degree, +2, +4 plus an octave root. */
  progression: number[][];
  /** Pad level 0..1 and lowpass cutoff in Hz. */
  pad: number;
  cutoff: number;
  /** Sub-bass level 0..1 and its frequency in Hz. */
  sub: number;
  subHz: number;
  /** Filtered-noise "air" level 0..1 and its band centre. */
  air: number;
  airHz: number;
  /** Seconds between chord changes. */
  chordEvery: number;
  /** Oscillator detune spread in cents. */
  detune: number;
  /** Reverb send 0..1. */
  wet: number;
};

export const MOODS: Record<Mood, MoodSpec> = {
  calm: { root: 45, mode: "lydian", progression: [[0, 2, 4], [3, 5, 0], [1, 3, 5], [4, 6, 1]], pad: 0.5, cutoff: 1100, sub: 0.15, subHz: 45, air: 0.16, airHz: 1500, chordEvery: 11, detune: 7, wet: 0.5 },
  solar: { root: 48, mode: "major", progression: [[0, 2, 4], [4, 6, 1], [5, 0, 2], [3, 5, 0]], pad: 0.5, cutoff: 1500, sub: 0.1, subHz: 48, air: 0.1, airHz: 2200, chordEvery: 9, detune: 6, wet: 0.45 },
  stellar: { root: 43, mode: "dorian", progression: [[0, 2, 4], [3, 5, 0], [6, 1, 3], [4, 6, 1]], pad: 0.55, cutoff: 1800, sub: 0.28, subHz: 43, air: 0.12, airHz: 1800, chordEvery: 8, detune: 10, wet: 0.5 },
  galaxy: { root: 38, mode: "lydian", progression: [[0, 4, 6], [3, 5, 0], [1, 4, 6], [5, 0, 2]], pad: 0.6, cutoff: 1300, sub: 0.2, subHz: 38, air: 0.22, airHz: 900, chordEvery: 14, detune: 12, wet: 0.7 },
  cosmic: { root: 33, mode: "wholeTone", progression: [[0, 2, 4], [1, 3, 5], [2, 4, 0]], pad: 0.45, cutoff: 800, sub: 0.3, subHz: 33, air: 0.28, airHz: 600, chordEvery: 20, detune: 16, wet: 0.8 },
  blackhole: { root: 29, mode: "phrygian", progression: [[0, 3, 4], [1, 3, 6], [0, 2, 5]], pad: 0.3, cutoff: 360, sub: 0.7, subHz: 30, air: 0.2, airHz: 300, chordEvery: 18, detune: 22, wet: 0.75 },
  tense: { root: 40, mode: "minor", progression: [[0, 2, 4], [5, 0, 2], [3, 5, 0], [4, 6, 1]], pad: 0.5, cutoff: 700, sub: 0.35, subHz: 40, air: 0.3, airHz: 1200, chordEvery: 7, detune: 18, wet: 0.5 },
};

/** Notes (MIDI) of one chord in a mood: root triad voiced in the scale, plus the root an octave down. */
export function chordNotes(spec: MoodSpec, chordIndex: number): number[] {
  const scale = MODES[spec.mode];
  const degrees = spec.progression[((chordIndex % spec.progression.length) + spec.progression.length) % spec.progression.length]!;
  const midi = (degree: number) => spec.root + scale[degree % scale.length]! + 12 * Math.floor(degree / scale.length);
  const notes = degrees.map((d, i) => {
    const base = midi(d);
    // keep voicing within about an octave and a half above the root
    return base + (i === 0 ? 0 : base < spec.root + 2 ? 12 : 0) + 12;
  });
  notes.unshift(midi(degrees[0]!));
  return notes.sort((a, b) => a - b);
}

/** Deterministic PRNG (mulberry32) so tests and "evolving" melodies are reproducible. */
export function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type NoteStep = { midi: number; at: number; dur: number; vel: number };

/** Sparse pentatonic "discovery" chime phrase: n ascending-ish bell notes. */
export function discoveryPhrase(rand: () => number, notes = 4): NoteStep[] {
  const scale = MODES.pentatonic;
  const base = 72; // C5
  let degree = Math.floor(rand() * 3);
  const out: NoteStep[] = [];
  let at = 0;
  for (let i = 0; i < notes; i++) {
    out.push({ midi: base + scale[degree % scale.length]! + 12 * Math.floor(degree / scale.length), at, dur: 1.6, vel: 0.5 - i * 0.05 });
    degree += 1 + Math.floor(rand() * 2);
    at += 0.16 + rand() * 0.1;
  }
  return out;
}

/** Mission-complete motif: a fixed, recognisable rising figure (root, 3rd, 5th, octave, 9th held). */
export function missionMotif(rootMidi = 69): NoteStep[] {
  const steps = [0, 4, 7, 12, 16];
  return steps.map((s, i) => ({
    midi: rootMidi + s,
    at: i * 0.17,
    dur: i === steps.length - 1 ? 2.8 : 1.1,
    vel: i === steps.length - 1 ? 0.55 : 0.42,
  }));
}

/** Inharmonic bell partials (ratio, relative gain): reads as a struck metal tone. */
export const BELL_PARTIALS: Array<[number, number]> = [
  [1, 1],
  [2.01, 0.35],
  [2.76, 0.22],
  [5.4, 0.1],
];

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
