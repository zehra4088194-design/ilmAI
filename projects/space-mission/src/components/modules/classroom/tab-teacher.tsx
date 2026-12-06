import { useMemo, useState } from "react";
import { digits, pick } from "@/modules/classroom/i18n";
import { LESSONS, allQuestions, allShort, lessonById } from "@/modules/classroom/lessons";
import { SCENARIOS, captureSnapshot, scenarioById } from "@/modules/classroom/scenarios";
import { buildQuiz, localizeItems, shuffle, type Grade, type QuizItem } from "@/modules/classroom/quiz";
import { buildWorksheetHtml, type KeyMode } from "@/modules/classroom/worksheet-html";
import { classUrl, decodeClassCode, encodeClassCode, checksum, type ClassBundle } from "@/modules/classroom/share";
import { store } from "@/modules/classroom/store";
import type { CustomQ, Snapshot } from "@/modules/classroom/types";
import { btn, btnPrimary, card, copyText, download, printHtml } from "./fit";
import { QuizResult, QuizRunner } from "./quiz-runner";
import { useCustomQ, useLang } from "./use-store";

const field = "min-h-11 w-full min-w-0 rounded-lg border border-border bg-surface px-2 text-sm cr-focus-ring";

/* ---------------- worksheets ---------------- */

export function TabWorksheets({ preset }: { preset?: { items: QuizItem[]; title: string; lessonIds: string[] } | null }) {
  const { lang: uiLang, tr, dir } = useLang();
  const [ids, setIds] = useState<string[]>(preset?.lessonIds ?? ["classroom:grav"]);
  const [wl, setWl] = useState(uiLang);
  const [keyMode, setKeyMode] = useState<KeyMode>("student");
  const [activity, setActivity] = useState(true);
  const [shorts, setShorts] = useState(true);
  const lessons = ids.map((i) => lessonById(i)!).filter(Boolean);
  const html = useMemo(() => {
    if (!lessons.length && !preset?.items.length) return "";
    const items = preset ? localizeItems(preset.items, wl) : buildQuiz({ lessons: ids }, wl);
    return buildWorksheetHtml({
      title: preset?.title ?? lessons.map((l) => pick(l.title, wl)).join(" · "),
      lang: wl,
      lessons,
      items,
      shorts: shorts ? allShort().filter((s) => ids.includes(s.lesson)) : [],
      keyMode,
      activity,
      levelLabel: undefined,
    });
  }, [ids, wl, keyMode, activity, shorts, preset]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (id: string) => setIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  return (
    <div dir={dir} className="space-y-3">
      {preset ? <p className="text-xs text-muted">{preset.title}</p> : (
        <fieldset className="space-y-1">
          <legend className="mb-1 text-sm font-medium">{tr("cr.lessons")}</legend>
          {LESSONS.map((l) => (
            <label key={l.id} className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={ids.includes(l.id)} onChange={() => toggle(l.id)} /> {pick(l.title, uiLang)}</label>
          ))}
        </fieldset>
      )}
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs">{tr("cr.language")}<select className={field} value={wl} onChange={(e) => setWl(e.target.value as "en" | "ur")}><option value="en">English</option><option value="ur">اردو</option></select></label>
        <label className="text-xs">&nbsp;<select className={field} value={keyMode} onChange={(e) => setKeyMode(e.target.value as KeyMode)} aria-label="key"><option value="student">{tr("cr.noKey")}</option><option value="with-key">{tr("cr.withKey")}</option><option value="key-only">{tr("cr.keyOnly")}</option></select></label>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={activity} onChange={(e) => setActivity(e.target.checked)} /> {tr("cr.activity")}</label>
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={shorts} onChange={(e) => setShorts(e.target.checked)} /> {tr("cr.shortQs")}</label>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btnPrimary} disabled={!html} onClick={() => printHtml(html)}>{tr("cr.print")}</button>
        <button type="button" className={btn} disabled={!html} onClick={() => download("apsis-worksheet.html", html, "text/html")}>{tr("cr.download")}</button>
      </div>
      {html ? <iframe title="worksheet preview" className="h-80 w-full rounded-lg border border-border bg-white" srcDoc={html} sandbox="" /> : null}
    </div>
  );
}

/* ---------------- quiz builder ---------------- */

export function TabQuiz({ openWorksheet, openCode }: { openWorksheet: (p: { items: QuizItem[]; title: string; lessonIds: string[] }) => void; openCode: (q: { ids: string[]; custom: CustomQ[]; seed: number; title: string }) => void }) {
  const { lang, tr, dir } = useLang();
  const custom = useCustomQ();
  const [sel, setSel] = useState<string[]>([]);
  const [lessonF, setLessonF] = useState<string>(LESSONS[0]!.id);
  const [title, setTitle] = useState("");
  const [seed, setSeed] = useState(1);
  const [play, setPlay] = useState<QuizItem[] | null>(null);
  const [res, setRes] = useState<Grade | null>(null);
  const [form, setForm] = useState({ q: "", o: ["", "", "", ""], a: 0 });
  const bank = allQuestions();
  const shown = bank.filter((q) => q.lesson === lessonF);
  const ids = [...sel];
  const toggle = (id: string) => setSel((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const random = (n: number) => setSel(shuffle(bank.map((q) => q.id), seed + n).slice(0, n));
  const items = () => buildQuiz({ ids, seed, shuffleOpts: true }, lang, custom);
  const qTitle = title.trim() || (lang === "ur" ? "کوئز" : "Quiz");
  const addCustom = () => {
    const opts = form.o.map((x) => x.trim());
    const q: CustomQ = { id: `classroom:cq-${Date.now().toString(36)}`, q: form.q.trim(), options: opts as CustomQ["options"], answer: form.a as 0 | 1 | 2 | 3, lang };
    if (!form.q.trim() || opts.some((x) => !x)) return;
    store().addCustom(q);
    setSel((c) => [...c, q.id]);
    setForm({ q: "", o: ["", "", "", ""], a: 0 });
  };

  if (play) {
    return (
      <div dir={dir}>
        {res ? <QuizResult g={res} onRetry={() => setRes(null)}><button type="button" className={`${btn} ms-2`} onClick={() => { setPlay(null); setRes(null); }}>{tr("cr.close")}</button></QuizResult> : <QuizRunner items={play} onFinish={(g) => setRes(g)} />}
      </div>
    );
  }
  return (
    <div dir={dir} className="space-y-3">
      <label className="block text-xs">{tr("cr.quizTitle")}<input className={field} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} /></label>
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-xs">{tr("cr.lessons")}<select className={field} value={lessonF} onChange={(e) => setLessonF(e.target.value)}>{LESSONS.map((l) => (<option key={l.id} value={l.id}>{pick(l.title, lang)}</option>))}</select></label>
        {[5, 10].map((n) => (<button key={n} type="button" className={btn} onClick={() => random(n)}>🎲 {digits(n, lang)}</button>))}
        <button type="button" className={btn} onClick={() => setSeed((s) => s + 1)} aria-label="new seed">↻ {digits(seed, lang)}</button>
      </div>
      <ul className="space-y-1">
        {shown.map((q) => (
          <li key={q.id}><label className="flex min-h-11 items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={sel.includes(q.id)} onChange={() => toggle(q.id)} /> <span>{pick(q.q, lang)}</span></label></li>
        ))}
        {custom.map((c) => (
          <li key={c.id}><label className="flex min-h-11 items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={sel.includes(c.id)} onChange={() => toggle(c.id)} /> <span>★ {c.q}</span></label><button type="button" className="ms-6 min-h-11 min-w-11 text-xs text-muted underline" onClick={() => { store().removeCustom(c.id); setSel((s) => s.filter((x) => x !== c.id)); }}>{tr("cr.clear")}</button></li>
        ))}
      </ul>
      <details className={card}>
        <summary className="min-h-11 cursor-pointer text-sm font-medium">＋ {tr("cr.quizBuilder")}</summary>
        <div className="mt-2 space-y-2">
          <input className={field} placeholder="?" value={form.q} onChange={(e) => setForm({ ...form, q: e.target.value })} aria-label="Question" />
          {form.o.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <label className="grid size-11 shrink-0 place-items-center"><input type="radio" name="cr-ans" checked={form.a === i} onChange={() => setForm({ ...form, a: i })} aria-label={`correct ${i + 1}`} /></label>
              <input className={field} value={o} onChange={(e) => setForm({ ...form, o: form.o.map((x, j) => (j === i ? e.target.value : x)) })} aria-label={`Option ${i + 1}`} />
            </div>
          ))}
          <button type="button" className={btn} onClick={addCustom}>＋</button>
        </div>
      </details>
      <p className="text-xs text-muted">{digits(ids.length, lang)} ✓</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btnPrimary} disabled={!ids.length} onClick={() => setPlay(items())}>{tr("cr.start")}</button>
        <button type="button" className={btn} disabled={!ids.length} onClick={() => openWorksheet({ items: items(), title: qTitle, lessonIds: [...new Set(ids.map((i) => bank.find((b) => b.id === i)?.lesson).filter((x): x is string => !!x))] })}>{tr("cr.worksheets")}</button>
        <button type="button" className={btn} disabled={!ids.length} onClick={() => openCode({ ids, custom: custom.filter((c) => ids.includes(c.id)), seed, title: qTitle })}>{tr("cr.classCode")}</button>
      </div>
    </div>
  );
}

/* ---------------- share / class code ---------------- */

export function TabShare({ launchBundle, initialQuiz }: { launchBundle: (b: ClassBundle) => void; initialQuiz?: ClassBundle["quiz"] | null }) {
  const { lang, tr, dir } = useLang();
  const [lesson, setLesson] = useState<string>(LESSONS[0]!.id);
  const [scenario, setScenario] = useState<string>("lesson");
  const [param, setParam] = useState<number | undefined>(undefined);
  const [note, setNote] = useState("");
  const [bundleLang, setBundleLang] = useState(lang);
  const [withLesson, setWithLesson] = useState(!initialQuiz);
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [copied, setCopied] = useState("");
  const [join, setJoin] = useState("");
  const [err, setErr] = useState("");
  const sc = scenario !== "lesson" && scenario !== "snapshot" ? scenarioById(scenario) : undefined;

  const bundle: ClassBundle = {
    lesson: withLesson ? lesson : undefined,
    scenario: sc?.id,
    snapshot: scenario === "snapshot" && snap ? snap : undefined,
    param: sc?.param ? param ?? sc.param.def : undefined,
    lang: bundleLang,
    note: note.trim() || undefined,
    quiz: initialQuiz ?? undefined,
  };
  const empty = !bundle.lesson && !bundle.scenario && !bundle.snapshot && !bundle.quiz;
  const code = empty ? "" : encodeClassCode(bundle);
  const url = code ? classUrl(code, { origin: location.origin, pathname: location.pathname }) : "";
  const doCopy = async (what: string, text: string) => {
    setCopied((await copyText(text)) ? what : "");
    setTimeout(() => setCopied(""), 1800);
  };
  const capture = () => {
    const api = window.__apsis;
    if (!api) return setErr(tr("cr.noSandbox"));
    setErr("");
    setSnap(captureSnapshot(api.engine));
    setScenario("snapshot");
  };
  const doJoin = () => {
    const b = decodeClassCode(join);
    if (!b) return setErr(tr("cr.badCode"));
    setErr("");
    launchBundle(b);
  };
  return (
    <div dir={dir} className="space-y-3">
      <div className={card + " space-y-2"}>
        {initialQuiz ? <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={withLesson} onChange={(e) => setWithLesson(e.target.checked)} /> {tr("cr.lessons")}</label> : null}
        {withLesson ? <select className={field} value={lesson} onChange={(e) => setLesson(e.target.value)} aria-label={tr("cr.lessons")}>{LESSONS.map((l) => (<option key={l.id} value={l.id}>{pick(l.title, lang)}</option>))}</select> : null}
        <select className={field} value={scenario} onChange={(e) => { setScenario(e.target.value); setParam(undefined); }} aria-label={tr("cr.activity")}>
          <option value="lesson">— {tr("cr.activity")}: lesson —</option>
          {SCENARIOS.map((s) => (<option key={s.id} value={s.id}>{pick(s.name, lang)}</option>))}
          {snap ? <option value="snapshot">Sandbox snapshot ({snap.bodies.length})</option> : null}
        </select>
        <button type="button" className={btn} onClick={capture}>📷 {tr("cr.snapshot")}</button>
        {sc?.param ? (
          <label className="block text-xs">{pick(sc.param.label, lang)}: {digits((param ?? sc.param.def).toFixed(2), lang)}
            <input className="h-11 min-h-11 w-full" type="range" min={sc.param.min} max={sc.param.max} step={sc.param.step} value={param ?? sc.param.def} onChange={(e) => setParam(Number(e.target.value))} />
          </label>
        ) : null}
        <select className={field} value={bundleLang} onChange={(e) => setBundleLang(e.target.value as "en" | "ur")} aria-label={tr("cr.language")}><option value="en">English</option><option value="ur">اردو</option></select>
        <input className={field} value={note} onChange={(e) => setNote(e.target.value)} maxLength={280} placeholder={tr("cr.note")} aria-label={tr("cr.note")} />
      </div>
      {code ? (
        <div className={card + " space-y-2"}>
          <p className="text-xs text-muted">{tr("cr.classCode")} · {checksum(code)}</p>
          <textarea readOnly className={`${field} h-20 py-1 font-mono text-xs`} value={code} aria-label={tr("cr.classCode")} onFocus={(e) => e.currentTarget.select()} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn} onClick={() => doCopy("code", code)}>{copied === "code" ? tr("cr.copied") : `${tr("cr.copy")} code`}</button>
            <button type="button" className={btn} onClick={() => doCopy("url", url)}>{copied === "url" ? tr("cr.copied") : `${tr("cr.copy")} link`}</button>
          </div>
        </div>
      ) : null}
      <div className={card + " space-y-2"}>
        <label className="block text-sm font-medium" htmlFor="cr-join">{tr("cr.join")}</label>
        <textarea id="cr-join" className={`${field} h-16 py-1 font-mono text-xs`} value={join} onChange={(e) => setJoin(e.target.value)} placeholder={tr("cr.pasteCode")} />
        <button type="button" className={btnPrimary} onClick={doJoin} disabled={!join.trim()}>{tr("cr.join")}</button>
      </div>
      {err ? <p className="text-sm text-danger" role="alert">{err}</p> : null}
    </div>
  );
}
