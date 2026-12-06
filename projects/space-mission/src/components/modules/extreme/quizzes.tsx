import { useState } from "react";
import { CLAIMS, DM_CANDIDATES, DM_SCENARIOS } from "@/modules/extreme/data";
import { gradeDmScenario, gradeSpot } from "@/modules/extreme/missions";
import { StatusBadge } from "./status-badge";

const btn = "min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-2.5 text-sm hover:border-primary/40";

/** Mission: "Pick the right dark-matter candidate". */
export function DmQuiz() {
  const [i, setI] = useState(0);
  const [picks, setPicks] = useState<Record<string, string>>({});
  const s = DM_SCENARIOS[i];
  const pick = picks[s?.id ?? ""];
  const score = DM_SCENARIOS.filter((x) => picks[x.id] && gradeDmScenario(x.id, picks[x.id])).length;
  if (!s) return null;
  const finished = i >= DM_SCENARIOS.length - 1 && pick !== undefined;
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-xs text-muted"><span>Scenario {i + 1} / {DM_SCENARIOS.length}</span><span>Score {score}</span></div>
      <p className="text-sm">{s.prompt}</p>
      <div className="flex flex-wrap gap-1.5">
        {DM_CANDIDATES.map((c) => {
          const chosen = pick === c.id;
          const right = pick !== undefined && c.id === s.answer;
          return (
            <button key={c.id} type="button" disabled={pick !== undefined} onClick={() => setPicks((p) => ({ ...p, [s.id]: c.id }))} className={`${btn} ${right ? "border-giant text-giant" : chosen ? "border-danger text-danger" : ""}`}>
              {c.name}
            </button>
          );
        })}
      </div>
      {pick !== undefined ? <p className="text-xs"><strong className={gradeDmScenario(s.id, pick) ? "text-giant" : "text-danger"}>{gradeDmScenario(s.id, pick) ? "Correct. " : "Not quite. "}</strong>{s.why}</p> : null}
      {finished ? (
        <p className="rounded-lg border border-border p-2 text-sm">Mission done: {score}/{DM_SCENARIOS.length}. {score === DM_SCENARIOS.length ? "Perfect. Remember: every one of these is still undetected." : "Check the Dark sector tab and try again."}</p>
      ) : null}
      <div className="flex gap-1.5">
        <button type="button" className={btn} disabled={pick === undefined || i >= DM_SCENARIOS.length - 1} onClick={() => setI(i + 1)}>Next</button>
        <button type="button" className={btn} onClick={() => (setI(0), setPicks({}))}>Restart</button>
      </div>
    </div>
  );
}

/** Mission: "Spot the speculation". true = player says "speculative / unproven". */
export function SpotQuiz() {
  const [ans, setAns] = useState<Record<string, boolean>>({});
  const [checked, setChecked] = useState(false);
  const answered = Object.keys(ans).length;
  const g = gradeSpot(ans);
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted">For each statement, decide: backed by evidence, or speculative / unproven? A claim that something has been observed counts as unproven if it has not been.</p>
      {CLAIMS.map((c) => {
        const a = ans[c.id];
        const ok = checked && a === c.speculative;
        return (
          <div key={c.id} className={`rounded-lg border p-2 ${checked ? (ok ? "border-giant/60" : "border-danger/60") : "border-border"}`}>
            <p className="text-sm">{c.text}</p>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <button type="button" aria-pressed={a === false} disabled={checked} onClick={() => setAns((x) => ({ ...x, [c.id]: false }))} className={`${btn} ${a === false ? "border-giant text-giant" : ""}`}>Evidence-backed</button>
              <button type="button" aria-pressed={a === true} disabled={checked} onClick={() => setAns((x) => ({ ...x, [c.id]: true }))} className={`${btn} ${a === true ? "border-danger text-danger" : ""}`}>Speculative / unproven</button>
            </div>
            {checked ? (
              <p className="mt-1 text-xs"><StatusBadge status={c.status} className="mr-1" />{c.why}</p>
            ) : null}
          </div>
        );
      })}
      <div className="flex items-center gap-2">
        <button type="button" className={btn} disabled={answered < CLAIMS.length || checked} onClick={() => setChecked(true)}>Check answers ({answered}/{CLAIMS.length})</button>
        <button type="button" className={btn} onClick={() => (setAns({}), setChecked(false))}>Reset</button>
        {checked ? <span className="text-sm">Score {g.correct}/{g.total}</span> : null}
      </div>
    </div>
  );
}
