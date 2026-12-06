import { useEffect, useMemo, useState } from "react";
import { digits, optionLabel } from "@/modules/classroom/i18n";
import { grade, type Grade, type QuizItem } from "@/modules/classroom/quiz";
import { btn, btnPrimary } from "./fit";
import { useLang } from "./use-store";

/** One question at a time with instant feedback; keys 1-4 pick, Enter checks/continues. */
export function QuizRunner({ items, onFinish, big = false }: { items: QuizItem[]; onFinish: (g: Grade, answers: Record<string, number>) => void; big?: boolean }) {
  const { lang, tr, dir, cls } = useLang();
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const item = items[i];
  const result = useMemo(() => grade(items, answers), [items, answers]);

  const pick = (n: number) => {
    if (!checked && item && n >= 0 && n < item.options.length) setPicked(n);
  };
  const check = () => {
    if (!item || picked === null) return;
    setAnswers((a) => ({ ...a, [item.id]: picked }));
    setChecked(true);
  };
  const next = () => {
    if (i + 1 >= items.length) {
      onFinish(grade(items, answers), answers);
      return;
    }
    setI(i + 1);
    setPicked(null);
    setChecked(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement || (e.target instanceof HTMLElement && e.target.isContentEditable) || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (["1", "2", "3", "4"].includes(e.key)) {
        e.stopPropagation();
        pick(Number(e.key) - 1);
      }
      else if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        e.stopPropagation();
        if (checked) next();
        else check();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  if (!item) return <p role="status" className="text-sm text-muted">{lang === "ur" ? "اس کوئز میں کوئی سوال دستیاب نہیں۔" : "No questions are available in this quiz."}</p>;
  const correct = checked && picked === item.answer;
  return (
    <div dir={dir} className={cls} aria-live="polite">
      <p className="mb-1 text-xs text-muted">{digits(i + 1, lang)} / {digits(items.length, lang)} · {tr("cr.score")}: {digits(result.score, lang)}</p>
      <p className={`mb-3 font-medium ${big ? "text-xl" : "text-base"}`}>{item.q}</p>
      <div role="radiogroup" aria-label={item.q} className="grid gap-2">
        {item.options.map((o, n) => {
          const isAns = checked && n === item.answer;
          const isWrong = checked && picked === n && n !== item.answer;
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={picked === n}
              onClick={() => pick(n)}
              className={`flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-start cr-focus-ring ${isAns ? "border-giant bg-giant/20" : isWrong ? "border-danger bg-danger/15" : picked === n ? "border-primary bg-primary/10" : "border-border bg-surface-2"} ${big ? "text-lg" : "text-sm"}`}
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-full border border-current text-xs">{optionLabel(n, lang)}</span>
              <span>{o}</span>
              {isAns ? <span className="ms-auto" aria-hidden>✓</span> : null}
            </button>
          );
        })}
      </div>
      {checked ? (
        <p className={`mt-3 text-sm ${correct ? "text-giant" : "text-danger"}`} role="status">
          <strong>{correct ? tr("cr.correct") : tr("cr.incorrect")}</strong> {item.why}
        </p>
      ) : null}
      <div className="mt-3 flex gap-2">
        {checked ? (
          <button type="button" className={btnPrimary} onClick={next}>{i + 1 >= items.length ? tr("cr.finish") : tr("cr.next")}</button>
        ) : (
          <button type="button" className={btnPrimary} disabled={picked === null} onClick={check}>{tr("cr.checkAnswer")}</button>
        )}
      </div>
    </div>
  );
}

export function QuizResult({ g, onRetry, children }: { g: Grade; onRetry?: () => void; children?: React.ReactNode }) {
  const { lang, tr, dir, cls } = useLang();
  return (
    <div dir={dir} className={cls}>
      <p className="text-2xl font-semibold">{tr("cr.score")}: {digits(g.score, lang)} / {digits(g.total, lang)}</p>
      {children}
      {onRetry ? <button type="button" className={`${btn} mt-3`} onClick={onRetry}>{tr("cr.tryAgain")}</button> : null}
    </div>
  );
}
