import type { ModuleDef } from "./types";

/** Returns human-readable problems. Empty array = registry is sound. Used by registry.ts and the tests. */
export function validateModules(mods: readonly ModuleDef[]): string[] {
  const problems: string[] = [];
  const seen = new Map<string, string>();
  const claim = (kind: string, id: string, owner: string) => {
    const key = `${kind}:${id}`;
    const prev = seen.get(key);
    if (prev) problems.push(`duplicate ${kind} id "${id}" (modules ${prev} and ${owner})`);
    else seen.set(key, owner);
  };
  for (const m of mods) {
    claim("module", m.id, m.id);
    for (const c of m.codex ?? []) claim("codex", c.id, m.id);
    for (const p of m.presets ?? []) claim("preset", String(p.id), m.id);
    for (const l of m.levels ?? []) claim("level", l.id, m.id);
    for (const s of m.scenes ?? []) claim("scene", s.id, m.id);
    for (const p of m.panels ?? []) claim("panel", p.id, m.id);
  }
  return problems;
}
