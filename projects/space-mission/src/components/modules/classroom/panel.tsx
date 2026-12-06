import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { ClassBundle } from "@/modules/classroom/share";
import { store } from "@/modules/classroom/store";
import type { QuizItem } from "@/modules/classroom/quiz";
import type { CustomQ, Mode } from "@/modules/classroom/types";
import { bootSettings } from "./a11y";
import { btn, card } from "./fit";
import { ClassroomStage, type StageProps } from "./stage";
import { TabLessons, type Launch } from "./tab-lessons";
import { TabProgress, TabSettings } from "./tab-progress";
import { TabQuiz, TabShare, TabWorksheets } from "./tab-teacher";
import { registerOffline } from "./offline";
import { QuizRunner, QuizResult } from "./quiz-runner";
import { buildQuiz, type Grade } from "@/modules/classroom/quiz";
import { useLang, useSettings } from "./use-store";

type Tab = "lessons" | "worksheets" | "quiz" | "share" | "progress" | "settings";

/** Full-screen overlay rendered through a portal, so the panel can open lessons without editing the dock. */
export function StageOverlay({ props }: { props: StageProps }) {
  if (typeof document === "undefined") return null;
  return createPortal(<div className="fixed inset-0 z-[75] bg-black"><ClassroomStage {...props} /></div>, document.body);
}

export function ClassQuiz({ bundle, onClose }: { bundle: NonNullable<ClassBundle["quiz"]>; onClose: () => void }) {
  const { lang, tr, dir } = useLang();
  const items = buildQuiz({ ids: bundle.ids, seed: bundle.seed, shuffleOpts: true }, lang, bundle.custom ?? []);
  const [g, setG] = useState<Grade | null>(null);
  return (
    <div dir={dir} className={card}>
      <p className="mb-2 font-medium">{bundle.title ?? tr("cr.quizBuilder")}</p>
      {g ? <QuizResult g={g} onRetry={() => setG(null)} /> : <QuizRunner items={items} onFinish={(x) => setG(x)} />}
      <button type="button" className={`${btn} mt-2`} onClick={onClose}>{tr("cr.close")}</button>
    </div>
  );
}

export function ClassroomPanel({ onClose }: { onClose: () => void }) {
  const { tr, dir, cls } = useLang();
  const s = useSettings();
  const [tab, setTab] = useState<Tab>("lessons");
  const [overlay, setOverlay] = useState<StageProps | null>(null);
  const [wsPreset, setWsPreset] = useState<{ items: QuizItem[]; title: string; lessonIds: string[] } | null>(null);
  const [shareQuiz, setShareQuiz] = useState<NonNullable<ClassBundle["quiz"]> | null>(null);
  const [playQuiz, setPlayQuiz] = useState<NonNullable<ClassBundle["quiz"]> | null>(null);

  useEffect(() => {
    bootSettings();
    registerOffline();
  }, []);

  const teacher = s.mode === "teacher";
  const tabs: Array<[Tab, string]> = teacher
    ? [["lessons", tr("cr.library")], ["worksheets", tr("cr.worksheets")], ["quiz", tr("cr.quizBuilder")], ["share", tr("cr.share")], ["progress", tr("cr.progress")], ["settings", tr("cr.settings")]]
    : [["lessons", tr("cr.lessons")], ["share", tr("cr.share")], ["progress", tr("cr.progress")], ["settings", tr("cr.settings")]];
  const active = tabs.some(([t]) => t === tab) ? tab : "lessons";

  const launch = (l: Launch) => setOverlay({ mode: l.mode, lessonId: l.lessonId, initial: l.initial, onExit: () => setOverlay(null) });
  const launchBundle = (b: ClassBundle) => {
    if (b.lang) store().setLang(b.lang);
    setPlayQuiz(b.quiz ?? null);
    if (b.quiz && !b.lesson && !b.scenario && !b.snapshot) return setPlayQuiz(b.quiz);
    if (b.lesson) return launch({ mode: s.mode === "teacher" ? "present" : "student", lessonId: b.lesson, initial: { scenario: b.scenario, param: b.param, snapshot: b.snapshot } });
    setOverlay({ mode: s.mode === "teacher" ? "present" : "student", initial: { scenario: b.scenario, param: b.param, snapshot: b.snapshot }, onExit: () => setOverlay(null) });
  };

  return (
    <div dir={dir} className={`pb-6 ${cls}`}>
      <div className="mb-2 flex items-center gap-2">
        <h2 className="text-lg font-semibold">{tr("cr.title")}</h2>
        <button type="button" className={`${btn} ms-auto`} onClick={() => store().setLang(s.lang === "en" ? "ur" : "en")} aria-label={tr("cr.language")}>{s.lang === "en" ? "اردو" : "EN"}</button>
        <button type="button" className={btn} onClick={onClose} aria-label={tr("cr.close")}>✕</button>
      </div>
      <div className="mb-2 grid grid-cols-2 gap-1 rounded-xl border border-border p-1" role="radiogroup" aria-label={tr("cr.mode")}>
        {(["student", "teacher"] as Mode[]).map((m) => (
          <button key={m} type="button" role="radio" aria-checked={s.mode === m} className={`min-h-11 rounded-lg text-sm cr-focus-ring ${s.mode === m ? "bg-primary font-medium text-primary-fg" : "hover:bg-surface-2"}`} onClick={() => store().setSettings({ mode: m })}>{tr(`cr.${m}`)}</button>
        ))}
      </div>
      <div className="chip-row mb-3 pb-1" role="tablist" aria-label={tr("cr.title")}>
        {tabs.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={active === id} className={`${btn} shrink-0 ${active === id ? "border-primary text-primary" : ""}`} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>
      <div role="tabpanel">
        {playQuiz ? <ClassQuiz bundle={playQuiz} onClose={() => setPlayQuiz(null)} /> : null}
        {active === "lessons" ? <TabLessons launch={launch} /> : null}
        {active === "worksheets" ? <TabWorksheets preset={wsPreset} /> : null}
        {active === "quiz" ? <TabQuiz openWorksheet={(p) => { setWsPreset(p); setTab("worksheets"); }} openCode={(q) => { setShareQuiz(q); setTab("share"); }} /> : null}
        {active === "share" ? <TabShare launchBundle={launchBundle} initialQuiz={shareQuiz} /> : null}
        {active === "progress" ? <TabProgress /> : null}
        {active === "settings" ? <TabSettings /> : null}
      </div>
      {overlay ? <StageOverlay props={overlay} /> : null}
    </div>
  );
}
export type { CustomQ };
