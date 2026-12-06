import { useState } from "react";
import { DM_CANDIDATES, DM_OBS, dmTotal, type Score } from "@/modules/extreme/data";
import { StatusBadge } from "./status-badge";

const DOT: Record<Score, string> = { 0: "bg-danger", 1: "bg-primary", 2: "bg-giant" };
const WORD: Record<Score, string> = { 0: "Fails", 1: "Strained", 2: "Fits" };

/** Compare up to 3 dark-matter candidates against four observations. Scores are coarse, qualitative, late-2026. */
export function DarkCompare() {
  const [sel, setSel] = useState<string[]>(["wimp", "axion", "mond"]);
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 3 ? [...s.slice(1), id] : [...s, id]));
  const cands = DM_CANDIDATES.filter((c) => sel.includes(c.id));
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Choose up to three candidates">
        {DM_CANDIDATES.map((c) => (
          <button key={c.id} type="button" aria-pressed={sel.includes(c.id)} onClick={() => toggle(c.id)} className={`min-h-11 min-w-11 rounded-lg border px-2.5 text-sm ${sel.includes(c.id) ? "border-primary bg-primary/15 text-primary" : "border-border bg-surface-2"}`}>
            {c.name}
          </button>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[320px] border-collapse text-xs">
          <thead>
            <tr className="text-left text-muted">
              <th className="p-1 font-normal">Test</th>
              {cands.map((c) => (
                <th key={c.id} className="p-1 font-medium text-fg">{c.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DM_OBS.map((o) => (
              <tr key={o.id} className="border-t border-border">
                <td className="p-1 text-muted">{o.label}</td>
                {cands.map((c) => {
                  const s = c.scores[o.id];
                  return (
                    <td key={c.id} className="p-1">
                      <span className="inline-flex items-center gap-1"><span className={`inline-block size-2.5 rounded-full ${DOT[s]}`} aria-hidden />{WORD[s]}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr className="border-t border-border">
              <td className="p-1 text-muted">Score (of 8)</td>
              {cands.map((c) => (
                <td key={c.id} className="p-1 font-medium">{dmTotal(c)}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      {cands.map((c) => (
        <div key={c.id} className="rounded-lg border border-border p-2 text-xs">
          <div className="mb-1 flex items-center justify-between gap-2"><strong className="text-sm">{c.name}</strong><StatusBadge status={c.status} /></div>
          <p><span className="text-muted">Mass/scale:</span> {c.mass}</p>
          <p><span className="text-muted">How it is sought:</span> {c.search}</p>
          <p><span className="text-muted">For:</span> {c.strength}</p>
          <p><span className="text-muted">Against:</span> {c.problem}</p>
        </div>
      ))}
      <p className="text-xs text-muted">Scorecard is a coarse, qualitative summary (as of late 2026), meant for comparing ideas, not a statistical result. No candidate has been detected.</p>
    </div>
  );
}
