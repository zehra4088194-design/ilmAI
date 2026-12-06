import { useMemo, useState } from "react";
import { isEntryUnlocked, type CatalogEntry } from "@/modules/codex/catalog";
import { recordQuiz } from "@/modules/codex/events";
import { generateQuiz, type Question } from "@/modules/codex/quiz";
import type { CodexState } from "@/modules/codex/types";

type Phase = "idle" | "play" | "done";

export function QuizTab({ catalog, state }: { catalog: CatalogEntry[]; state: CodexState }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [useAll, setUseAll] = useState(false);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState<Question[]>([]);

  const pool = useMemo(() => catalog.filter((c) => useAll || isEntryUnlocked(c, state)).map((c) => c.item), [catalog, state, useAll]);
  const canPlay = pool.length >= 4 && generateQuiz(pool, Math.random, 1).length > 0;

  const start = () => {
    const qs = generateQuiz(pool, Math.random, 10);
    if (qs.length === 0) return;
    setQuestions(qs);
    setI(0);
    setPicked(null);
    setScore(0);
    setMissed([]);
    setPhase("play");
  };

  const answer = (k: number) => {
    if (picked !== null) return;
    const q = questions[i]!;
    setPicked(k);
    if (k === q.answer) setScore((s) => s + 1);
    else setMissed((m) => [...m, q]);
  };

  const next = () => {
    if (i + 1 >= questions.length) {
      const final = score;
      recordQuiz(final);
      setPhase("done");
    } else {
      setI(i + 1);
      setPicked(null);
    }
  };

  const btn = "min-h-11 w-full rounded-lg border px-3 py-2 text-left text-sm";

  if (phase === "idle")
    return (
      <div className="space-y-3">
        <div className="rounded-xl border border-border bg-surface-2 p-4">
          <h3 className="font-display text-lg">Quiz</h3>
          <p className="mt-1 text-sm text-muted">Ten random multiple-choice questions made from Codex facts. Best score: {state.quizBest}/10 · played {state.quizPlayed}</p>
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={useAll} onChange={(e) => setUseAll(e.target.checked)} className="size-4" />
          Include entries I have not discovered (spoilers)
        </label>
        <p className="text-xs text-muted">{pool.length} entries in the pool.</p>
        <button type="button" disabled={!canPlay} onClick={start} className="min-h-11 w-full rounded-lg bg-primary px-3 font-medium text-primary-fg disabled:opacity-40">
          Start quiz
        </button>
        {!canPlay ? <p className="text-xs text-muted">Discover a few more entries, or include undiscovered ones, to build a quiz.</p> : null}
      </div>
    );

  if (phase === "done")
    return (
      <div className="space-y-3">
        <div className="rounded-xl border border-border bg-surface-2 p-4 text-center">
          <p className="text-sm text-muted">Your score</p>
          <p className="font-display text-4xl tabular-nums">
            {score}/{questions.length}
          </p>
        </div>
        {missed.length ? (
          <div className="space-y-1.5">
            <p className="text-sm font-medium">To review</p>
            {missed.map((q) => (
              <p key={q.id} className="rounded-lg border border-border bg-surface-2 p-2.5 text-sm">
                {q.explain}
              </p>
            ))}
          </div>
        ) : (
          <p className="text-center text-sm text-primary">Perfect run.</p>
        )}
        <button type="button" onClick={start} className="min-h-11 w-full rounded-lg bg-primary px-3 font-medium text-primary-fg">
          Play again
        </button>
        <button type="button" onClick={() => setPhase("idle")} className="min-h-11 w-full rounded-lg border border-border bg-surface-2 px-3 text-sm">
          Back
        </button>
      </div>
    );

  const q = questions[i]!;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-muted">
        <span>
          Question {i + 1} of {questions.length}
        </span>
        <span>Score {score}</span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full bg-primary" style={{ width: `${((i + (picked !== null ? 1 : 0)) / questions.length) * 100}%` }} />
      </div>
      <p className="text-base font-medium leading-snug">{q.prompt}</p>
      {q.clue ? <blockquote className="rounded-lg border border-border bg-surface-2 p-3 text-sm italic">“{q.clue}”</blockquote> : null}
      <div className="space-y-1.5" role="group" aria-label="Answers">
        {q.options.map((o, k) => {
          const done = picked !== null;
          const right = k === q.answer;
          const cls = !done ? "border-border bg-surface-2 hover:border-primary/40" : right ? "border-primary bg-primary/15" : k === picked ? "border-danger bg-danger/15" : "border-border bg-surface-2 opacity-60";
          return (
            <button key={k} type="button" disabled={done} onClick={() => answer(k)} className={`${btn} ${cls}`}>
              {o}
              {done && right ? " ✓" : done && k === picked ? " ✗" : ""}
            </button>
          );
        })}
      </div>
      {picked !== null ? (
        <>
          <p className="rounded-lg border border-border bg-surface-2 p-2.5 text-sm" role="status">
            {picked === q.answer ? "Correct. " : "Not quite. "}
            {q.explain}
          </p>
          <button type="button" onClick={next} className="min-h-11 w-full rounded-lg bg-primary px-3 font-medium text-primary-fg">
            {i + 1 >= questions.length ? "Finish" : "Next"}
          </button>
        </>
      ) : null}
    </div>
  );
}
