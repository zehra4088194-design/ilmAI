import { useState } from "react";
import { allScenes } from "@/modules/registry";
import { LESSON_SCENES, openSceneFromLesson } from "@/modules/classroom/scene-links";
import { digits, pick } from "@/modules/classroom/i18n";
import { SYLLABUS_TAGS, lessonsForLevel } from "@/modules/classroom/lessons";
import { scenarioById } from "@/modules/classroom/scenarios";
import { percent } from "@/modules/classroom/store";
import { CLASS_LEVELS, type ClassLevel, type Lesson, type Snapshot } from "@/modules/classroom/types";
import { btn, btnPrimary, card } from "./fit";
import { loadIntoSandbox } from "./sandbox";
import { useLang, useProgress, useSettings } from "./use-store";

export type Launch = { mode: "present" | "student"; lessonId?: string; initial?: { scenario?: string; param?: number; snapshot?: Snapshot } };

export function TabLessons({ launch }: { launch: (l: Launch) => void }) {
  const { lang, tr, dir } = useLang();
  const { mode } = useSettings();
  const progress = useProgress();
  const [level, setLevel] = useState<ClassLevel | "all">("all");
  const [open, setOpen] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const list = lessonsForLevel(level);

  const loadStep = (scenario: string) => {
    const sc = scenarioById(scenario);
    setMsg(sc && loadIntoSandbox({ scenario: sc }) === "ok" ? tr("cr.loadedSandbox") : tr("cr.noSandbox"));
  };

  return (
    <div dir={dir} className="space-y-3">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={tr("cr.level")}>
        {(["all", ...CLASS_LEVELS] as const).map((lv) => (
          <button key={lv} type="button" className={`${btn} ${level === lv ? "border-primary text-primary" : ""}`} aria-pressed={level === lv} onClick={() => setLevel(lv)}>
            {lv === "all" ? tr("cr.all") : lang === "ur" ? `جماعت ${digits(lv, lang)}` : `Class ${lv}`}
          </button>
        ))}
      </div>
      {mode === "teacher" ? (
        <button type="button" className={btnPrimary} onClick={() => launch({ mode: "present" })}>▶ {tr("cr.present")}</button>
      ) : null}
      <p className="text-xs text-muted" role="status">{msg}</p>
      <ul className="space-y-2">
        {list.map((l) => {
          const p = progress[l.id];
          const pc = percent(p);
          const expanded = open === l.id;
          return (
            <li key={l.id} className={card}>
              <div className="flex items-start gap-2">
                <button type="button" className="min-w-0 flex-1 text-start cr-focus-ring" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : l.id)}>
                  <span className="font-medium">{pick(l.title, lang)}</span>
                  <span className="block text-xs text-muted">{pick(l.summary, lang)}</span>
                  <span className="mt-1 block text-xs text-muted">{l.levels.map((x) => digits(x, lang)).join(" · ")} · {digits(l.minutes, lang)} {tr("cr.minutes")}{p?.done ? " · ✓" : pc !== null ? ` · ${digits(pc, lang)}%` : ""}</span>
                </button>
                <button type="button" className={btnPrimary} onClick={() => launch({ mode: mode === "teacher" ? "present" : "student", lessonId: l.id })}>{mode === "teacher" ? tr("cr.present") : p && !p.done && p.attempts + p.stepsSeen > 0 ? tr("cr.resume") : tr("cr.start")}</button>
              </div>
              {expanded ? <Plan lesson={l} teacher={mode === "teacher"} onStep={loadStep} onStudent={() => launch({ mode: "student", lessonId: l.id })} /> : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Plan({ lesson: l, teacher, onStep, onStudent }: { lesson: Lesson; teacher: boolean; onStep: (s: string) => void; onStudent: () => void }) {
  const { lang, tr } = useLang();
  const h = "mt-3 text-xs font-semibold uppercase tracking-wide text-primary";
  return (
    <div className="mt-2 border-t border-border pt-2 text-sm">
      <div className="flex flex-wrap gap-1">
        {l.tags.map((t) => (<span key={t} className="rounded border border-border px-1.5 py-0.5 text-[11px] text-muted" title={t}>{SYLLABUS_TAGS[t] ? pick(SYLLABUS_TAGS[t]!, lang) : t}</span>))}
      </div>
      <h4 className={h}>{tr("cr.objective")}</h4>
      <p>{pick(l.objective, lang)}</p>
      <h4 className={h}>{tr("cr.prereq")}</h4>
      <p>{pick(l.prereq, lang)}</p>
      {LESSON_SCENES[l.id]?.length ? (
        <div className="mt-3 flex flex-wrap gap-1" aria-label="Open in a full scene">
          {LESSON_SCENES[l.id]!.map((id) => {
            const sc = allScenes().find((x) => x.id === id);
            return sc ? (<button key={id} type="button" className={btn} onClick={() => openSceneFromLesson(id)}>🔭 {sc.title}</button>) : null;
          })}
        </div>
      ) : null}
      <h4 className={h}>{tr("cr.activity")} ({digits(l.minutes, lang)} {tr("cr.minutes")})</h4>
      <ol className="list-decimal space-y-2 ps-5">
        {l.steps.map((s, i) => (
          <li key={i}>
            <strong>{pick(s.title, lang)}.</strong> {pick(s.task, lang)}
            <span className="block text-muted">{tr("cr.lookFor")}: {pick(s.look, lang)}</span>
            {teacher ? <button type="button" className={`${btn} mt-1`} onClick={() => onStep(s.scenario)}>{tr("cr.loadSandbox")}</button> : null}
          </li>
        ))}
      </ol>
      {teacher ? (
        <>
          <h4 className={h}>{tr("cr.discussion")}</h4>
          <ul className="list-disc space-y-1 ps-5">{l.discussion.map((d, i) => (<li key={i}>{pick(d, lang)}</li>))}</ul>
          <h4 className={h}>{tr("cr.misconceptions")}</h4>
          <ul className="space-y-2">{l.misconceptions.map((m, i) => (<li key={i}><span className="text-danger">✗ {pick(m.wrong, lang)}</span><br /><span className="text-giant">✓ {pick(m.right, lang)}</span></li>))}</ul>
          <h4 className={h}>{tr("cr.assessment")}</h4>
          <ul className="list-disc space-y-1 ps-5">{[...l.quiz.map((q) => pick(q.q, lang)), ...l.short.map((q) => pick(q.q, lang))].map((q, i) => (<li key={i}>{q}</li>))}</ul>
        </>
      ) : null}
      {!teacher ? <button type="button" className={`${btn} mt-3`} onClick={onStudent}>{tr("cr.start")}</button> : null}
    </div>
  );
}
