import { useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { pick } from "@/modules/classroom/i18n";
import { lessonById } from "@/modules/classroom/lessons";
import { scenarioById } from "@/modules/classroom/scenarios";
import { decodeClassCode, type ClassBundle } from "@/modules/classroom/share";
import { store } from "@/modules/classroom/store";
import { btn, btnPrimary } from "./fit";
import { loadIntoSandbox } from "./sandbox";
import { ClassQuiz, StageOverlay } from "./panel";
import type { StageProps } from "./stage";
import { useLang } from "./use-store";
import { bootSettings } from "./a11y";

function Join({ bundle, onDone }: { bundle: ClassBundle; onDone: () => void }) {
  const { lang, tr, dir, cls } = useLang();
  const [overlay, setOverlay] = useState<StageProps | null>(null);
  const [quiz, setQuiz] = useState(false);
  const [msg, setMsg] = useState("");
  const lesson = bundle.lesson ? lessonById(bundle.lesson) : undefined;
  const sc = bundle.scenario ? scenarioById(bundle.scenario) : undefined;
  const mode = store().settings.mode === "teacher" ? "present" : "student";
  const start = () => setOverlay({ mode, lessonId: bundle.lesson, initial: { scenario: bundle.scenario, param: bundle.param, snapshot: bundle.snapshot }, onExit: () => { setOverlay(null); onDone(); } });
  const sandbox = () => setMsg(loadIntoSandbox({ scenario: sc, param: bundle.param, snapshot: bundle.snapshot }) === "ok" ? tr("cr.loadedSandbox") : tr("cr.noSandbox"));
  if (quiz && bundle.quiz) return <div className="fixed inset-x-2 bottom-2 z-[70] mx-auto max-w-md rounded-xl border border-border bg-surface p-3 shadow-xl"><ClassQuiz bundle={bundle.quiz} onClose={() => { setQuiz(false); onDone(); }} /></div>;
  if (overlay) return <StageOverlay props={overlay} />;
  return (
    <>
      <div dir={dir} className={`fixed inset-x-2 bottom-2 z-[70] mx-auto max-w-md rounded-xl border border-primary/50 bg-surface p-3 shadow-xl ${cls}`} role="dialog" aria-label={tr("cr.classCode")}>
        <p className="text-sm font-medium">{tr("cr.classCode")}: {lesson ? pick(lesson.title, lang) : sc ? pick(sc.name, lang) : bundle.quiz?.title ?? "Apsis"}</p>
        {bundle.note ? <p className="mt-1 text-sm text-muted">{bundle.note}</p> : null}
        <div className="mt-2 flex flex-wrap gap-2">
          {lesson || sc || bundle.snapshot ? <button type="button" className={btnPrimary} onClick={start}>{tr("cr.start")}</button> : null}
          {sc || bundle.snapshot ? <button type="button" className={btn} onClick={sandbox}>{tr("cr.loadSandbox")}</button> : null}
          {bundle.quiz ? <button type="button" className={btn} onClick={() => setQuiz(true)}>{tr("cr.quizBuilder")}</button> : null}
          <button type="button" className={btn} onClick={onDone} aria-label={tr("cr.close")}>✕</button>
        </div>
        {msg ? <p className="mt-1 text-xs text-muted" role="status">{msg}</p> : null}
      </div>
      {overlay ? <StageOverlay props={overlay} /> : null}
    </>
  );
}

let root: Root | null = null;
let host: HTMLDivElement | null = null;

function clearHash() {
  try {
    history.replaceState(null, "", location.pathname + location.search);
  } catch {
    /* ignore */
  }
}

function check() {
  if (!location.hash.includes("cc=")) return;
  const bundle = decodeClassCode(location.hash.slice(1));
  if (!bundle) return;
  if (bundle.lang) store().setLang(bundle.lang);
  if (!host) {
    host = document.createElement("div");
    host.id = "classroom-join-root";
    document.body.appendChild(host);
    root = createRoot(host);
  }
  root!.render(<Join key={location.hash} bundle={bundle} onDone={() => { clearHash(); root?.render(null); }} />);
}

/** Client boot: restore a11y settings, and show the join prompt if the URL carries a class code. */
export function bootClassroom() {
  if (typeof window === "undefined") return;
  bootSettings();
  check();
  window.addEventListener("hashchange", check);
}
