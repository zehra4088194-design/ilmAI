import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Engine } from "@/lib/sim/engine";
import { drawScene, makeDust, type Fx, type Ring, type Shell, type Spark } from "@/lib/sim/draw";
import { SPECTRAL, type SpectralClass } from "@/lib/sim/stars";
import { digits, pick } from "@/modules/classroom/i18n";
import { reportLessonDone } from "@/modules/classroom/events";
import { SCENARIOS, applyScenario, applySnapshot, scenarioById, type Applied } from "@/modules/classroom/scenarios";
import { PeriodTracker, keplerConstant, keplerTheory, readout as calcReadout, type PeriodEntry, type Readout } from "@/modules/classroom/orbit";
import { lessonById, lessonsForLevel } from "@/modules/classroom/lessons";
import { buildSlides } from "@/modules/classroom/slides";
import { buildQuiz, type Grade } from "@/modules/classroom/quiz";
import { PASS_FRACTION, recordQuiz, recordStep, store } from "@/modules/classroom/store";
import { CLASS_LEVELS, type ClassLevel, type Scenario, type Snapshot } from "@/modules/classroom/types";
import { QuizResult, QuizRunner } from "./quiz-runner";
import { loadIntoSandbox } from "./sandbox";
import { btn, btnPrimary } from "./fit";
import { useLang, useSettings } from "./use-store";

export type StageProps = {
  mode: "present" | "student";
  lessonId?: string;
  initial?: { scenario?: string; snapshot?: Snapshot; param?: number };
  onExit: () => void;
};

type Stroke = { color: string; size: number; erase: boolean; pts: number[] };
const PEN_COLORS = ["#ffffff", "#ffd84a", "#ff8a70", "#6fd3ff"];
const KIND_LABEL = {
  circular: { en: "Circular orbit", ur: "دائری مدار" },
  ellipse: { en: "Elliptical orbit", ur: "بیضوی مدار" },
  escape: { en: "Escapes (unbound)", ur: "گریز (آزاد)" },
  crash: { en: "Falls into the star", ur: "ستارے میں جا گرتا ہے" },
} as const;

export function ClassroomStage({ mode, lessonId: lessonIn, initial, onExit }: StageProps) {
  const settings = useSettings();
  const { lang, tr, dir, cls } = useLang();
  const lite = settings.lite;
  const rootRef = useRef<HTMLDivElement>(null);
  const regionRef = useRef<HTMLDivElement>(null);
  const simRef = useRef<HTMLCanvasElement>(null);
  const boardRef = useRef<HTMLCanvasElement>(null);
  const laserEl = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  if (engineRef.current === null) engineRef.current = new Engine();
  const appliedRef = useRef<Applied | null>(null);
  const trackerRef = useRef(new PeriodTracker());
  const live = useRef({ paused: false, speed: 1, epoch: 0, trails: true, lite, motion: true, scenario: null as Scenario | null, snapshot: null as Snapshot | null, labels: false });
  const strokes = useRef<Stroke[]>([]);
  const current = useRef<Stroke | null>(null);
  const laser = useRef({ x: -100, y: -100, on: false });

  const [lessonId, setLessonId] = useState<string | undefined>(lessonIn);
  const lesson = lessonId ? lessonById(lessonId) : undefined;
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<"slides" | "quiz" | "done">("slides");
  const [grade, setGrade] = useState<Grade | null>(null);
  const [quizKey, setQuizKey] = useState(0);
  const [scenarioId, setScenarioId] = useState<string | null>(initial?.scenario ?? (initial?.snapshot ? null : lessonIn ? null : "classroom:sc-solar"));
  const [snapshot, setSnapshot] = useState<Snapshot | null>(initial?.snapshot ?? null);
  const [param, setParam] = useState<number | undefined>(initial?.param);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [laserOn, setLaserOn] = useState(false);
  const [board, setBoard] = useState(false);
  const [blank, setBlank] = useState(false);
  const [focus, setFocus] = useState(false);
  const [scale, setScale] = useState(1);
  const [pen, setPen] = useState({ color: PEN_COLORS[1]!, size: 4, erase: false });
  const [reveal, setReveal] = useState(false);
  const [level, setLevel] = useState<ClassLevel | "all">("all");
  const [ro, setRo] = useState<{ r: Readout | null; periods: Array<{ i: number; T: number; r: number }> }>({ r: null, periods: [] });
  const [toast, setToast] = useState("");
  const toastTimer = useRef(0);
  useEffect(() => {
    document.documentElement.dataset.apsisClassroom = "true";
    window.dispatchEvent(new CustomEvent("apsis:classroom-visibility"));
    return () => {
      delete document.documentElement.dataset.apsisClassroom;
      window.dispatchEvent(new CustomEvent("apsis:classroom-visibility"));
    };
  }, []);
  const say = (m: string) => {
    setToast(m);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2600);
  };

  const allSlides = useMemo(() => (lesson ? buildSlides(lesson, lang) : []), [lesson, lang]);
  const slides = useMemo(() => (mode === "student" ? allSlides.filter((s) => s.kind !== "quiz" && s.kind !== "summary") : allSlides), [allSlides, mode]);
  const slide = phase === "slides" ? slides[Math.min(idx, slides.length - 1)] : undefined;
  const quizItems = useMemo(() => (lesson ? buildQuiz({ ids: lesson.quiz.map((q) => q.id) }, lang) : []), [lesson, lang]);

  const scenario = scenarioId ? scenarioById(scenarioId) ?? null : null;

  /* --- apply scenario / snapshot to the private engine --- */
  const applyNow = useCallback(() => {
    const engine = engineRef.current!;
    trackerRef.current.reset();
    if (snapshot && !scenario) {
      appliedRef.current = applySnapshot(engine, snapshot);
      live.current.scenario = null;
      live.current.snapshot = snapshot;
      live.current.epoch = snapshot.epoch ?? 0;
      live.current.trails = true;
      live.current.labels = false;
      setPaused(false);
      live.current.paused = false;
    } else if (scenario) {
      appliedRef.current = applyScenario(engine, scenario, param);
      live.current.scenario = scenario;
      live.current.snapshot = null;
      live.current.epoch = scenario.epoch ?? 0;
      live.current.trails = (scenario.trails ?? true) && !live.current.lite;
      live.current.labels = scenario.id === "classroom:sc-spectral";
      const p = !!scenario.paused;
      live.current.paused = p;
      setPaused(p);
    } else {
      engine.seed();
      appliedRef.current = null;
      live.current.scenario = null;
      live.current.snapshot = null;
      live.current.epoch = 0;
      live.current.labels = false;
      live.current.trails = !live.current.lite;
      live.current.paused = false;
      setPaused(false);
    }
    setRo({ r: null, periods: [] });
  }, [scenario, snapshot, param]);

  useEffect(() => {
    applyNow();
  }, [applyNow]);

  // initial scenario for the lesson step / first slide
  useEffect(() => {
    const backdrop = slide?.scenario ?? (!scenarioId && !snapshot ? lesson?.steps[0]?.scenario : undefined);
    if (backdrop && backdrop !== scenarioId) {
      setScenarioId(backdrop);
      setSnapshot(null);
      setParam(undefined);
    }
    setReveal(false);
    if (mode === "student" && lesson && slide?.kind === "step") {
      const stepNo = slides.filter((s) => s.kind === "step").indexOf(slide) + 1;
      store().setProgress(recordStep(store().progress, lesson.id, stepNo));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, phase, lessonId]);

  useEffect(() => {
    live.current.lite = lite;
    live.current.trails = (scenario?.trails ?? true) && !lite;
  }, [lite, settings.reduceMotion, scenario]);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => { live.current.motion = !settings.reduceMotion && !query.matches; };
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, [settings.reduceMotion]);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);
  useEffect(() => { live.current.paused = paused; }, [paused]);
  useEffect(() => { live.current.speed = speed; }, [speed]);

  /* --- canvas loop --- */
  useEffect(() => {
    const canvas = simRef.current;
    const region = regionRef.current;
    if (!canvas || !region) return;
    const engine = engineRef.current!;
    let dust = makeDust(lite ? 40 : 140);
    const sparks: Spark[] = [];
    const rings: Ring[] = [];
    const shells: Shell[] = [];
    const fx: Fx = { belts: engine.belts, shells, selectedId: null, flash: 0 };
    const size = { w: 0, h: 0, dpr: 1 };
    const resize = () => {
      size.dpr = live.current.lite ? 1 : Math.min(2, window.devicePixelRatio || 1);
      size.w = Math.max(1, region.clientWidth);
      size.h = Math.max(1, region.clientHeight);
      canvas.width = Math.floor(size.w * size.dpr);
      canvas.height = Math.floor(size.h * size.dpr);
      canvas.style.width = `${size.w}px`;
      canvas.style.height = `${size.h}px`;
    };
    const ro2 = new ResizeObserver(resize);
    ro2.observe(region);
    resize();
    let wasLite = live.current.lite;
    const cam = { x: 0, y: 0, zoom: 1 };
    const entries: PeriodEntry[] = [];
    let raf = 0;
    let last = performance.now();
    let simTime = 0;
    let roClock = 0;
    let roKey = "";
    const loop = (now: number) => {
      if (document.hidden) { raf = 0; return; }
      raf = requestAnimationFrame(loop);
      const L = live.current;
      if (L.lite !== wasLite) {
        wasLite = L.lite;
        dust = makeDust(L.lite ? 40 : 140);
        resize();
      }
      if (L.lite && now - last < 32) return; // ~30 fps in lite mode
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      simTime += dt;
      const scaleT = L.paused ? 0 : L.speed;
      const events = engine.frame(dt, scaleT, L.epoch);
      for (const ev of events) {
        if (ev.type === "supernova") {
          shells.push({ kind: "shock", x: ev.x, y: ev.y, t: 0, life: 3.2, color: ev.color, radius: 700, seed: 1 });
          fx.flash = 1;
        } else if (ev.type === "stage" && ev.form === "wd") {
          shells.push({ kind: "nebula", x: ev.x, y: ev.y, t: 0, life: 7, color: ev.color, radius: 170, seed: 3 });
        }
      }
      for (const s of shells) s.t += dt;
      for (let i = shells.length - 1; i >= 0; i--) if (shells[i]!.t >= shells[i]!.life) shells.splice(i, 1);
      fx.flash *= Math.exp(-2.2 * dt);
      fx.belts = engine.belts;
      const ap = appliedRef.current;
      const sc = L.scenario;
      if (ap && sc?.measure && scaleT > 0) {
        const c = ap.refs[0];
        entries.length = 0;
        if (c) {
          for (let i = 1; i < ap.refs.length; i++) {
            const b = ap.refs[i];
            if (b && sc.bodies[i]?.around === 0) entries.push({ key: String(i), cx: c.x, cy: c.y, x: b.x, y: b.y });
          }
          trackerRef.current.update(entries, Math.min(0.28, Math.min(0.05, dt) * scaleT));
        }
      }
      roClock += dt;
      if (roClock > 0.2) {
        roClock = 0;
        let r: Readout | null = null;
        if (ap && sc?.readout) {
          const c = ap.refs[sc.readout.center];
          const b = ap.refs[sc.readout.body];
          if (c && b && engine.bodies.includes(b) && engine.bodies.includes(c)) r = calcReadout(c, b);
        }
        const periods = sc?.measure ? [...trackerRef.current.periods.entries()].map(([k, v]) => ({ i: Number(k), T: v.T, r: v.r })) : [];
        const key = r ? `${r.kind}${r.ratio.toFixed(2)}${r.r.toFixed(0)}${r.e.toFixed(2)}` : "";
        const pk = periods.map((p) => `${p.i}:${p.T.toFixed(2)}:${p.r.toFixed(1)}`).join(",");
        const nextKey = `${key}|${pk}`;
        if (nextKey !== roKey) {
          roKey = nextKey;
          setRo({ r, periods });
        }
      }
      const ctx = canvas.getContext("2d");
      if (!ctx || size.w <= 0) return;
      const viewR = (sc?.viewR ?? L.snapshot?.viewR ?? 420);
      cam.zoom = Math.max(0.12, Math.min(size.w, size.h) / (2 * viewR));
      drawScene(ctx, size.w, size.h, size.dpr, cam, engine.bodies, engine.alpha, L.trails, L.motion, simTime, L.motion ? engine.trauma : 0, dust, sparks, rings, null, fx);
      if (L.labels) {
        ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(231,226,214,0.92)";
        ctx.font = "600 13px system-ui, sans-serif";
        for (const b of engine.bodies) {
          if (!b.cls) continue;
          const sx = (b.x - cam.x) * cam.zoom + size.w / 2;
          const sy = (b.y - cam.y) * cam.zoom + size.h / 2 + b.radius * cam.zoom + 15;
          const spec = SPECTRAL[b.cls as SpectralClass];
          ctx.fillText(`${b.cls}  ${spec?.temp ?? ""}`, sx, sy);
        }
      }
    };
    const visibility = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      last = performance.now();
      if (!document.hidden) raf = requestAnimationFrame(loop);
    };
    document.addEventListener("visibilitychange", visibility);
    visibility();
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", visibility);
      ro2.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* --- whiteboard --- */
  const redrawBoard = useCallback(() => {
    const c = boardRef.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const s of [...strokes.current, ...(current.current ? [current.current] : [])]) {
      if (s.pts.length < 2) continue;
      ctx.globalCompositeOperation = s.erase ? "destination-out" : "source-over";
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.erase ? s.size * 4 : s.size;
      ctx.beginPath();
      ctx.moveTo(s.pts[0]!, s.pts[1]!);
      if (s.pts.length === 2) ctx.lineTo(s.pts[0]! + 0.1, s.pts[1]!);
      for (let i = 2; i < s.pts.length; i += 2) ctx.lineTo(s.pts[i]!, s.pts[i + 1]!);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  }, []);

  useEffect(() => {
    const c = boardRef.current;
    const root = rootRef.current;
    if (!c || !root) return;
    const fit = () => {
      const r = root.getBoundingClientRect();
      c.width = Math.max(1, Math.floor(r.width));
      c.height = Math.max(1, Math.floor(r.height));
      redrawBoard();
    };
    const o = new ResizeObserver(fit);
    o.observe(root);
    fit();
    return () => o.disconnect();
  }, [redrawBoard]);

  const boardPoint = (e: React.PointerEvent) => {
    const r = boardRef.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };
  const onBoardDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!board) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const [x, y] = boardPoint(e);
    current.current = { color: pen.color, size: pen.size, erase: pen.erase, pts: [x, y] };
    redrawBoard();
  };
  const moveLaser = (x: number, y: number) => {
    laser.current.x = x;
    laser.current.y = y;
    const el = laserEl.current;
    if (el) el.style.transform = `translate(${x - 12}px, ${y - 12}px)`;
  };
  const onBoardMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const [x, y] = boardPoint(e);
    if (laserOn) moveLaser(x, y);
    if (current.current) {
      current.current.pts.push(x, y);
      redrawBoard();
    }
  };
  const onBoardUp = () => {
    if (current.current) {
      strokes.current.push(current.current);
      current.current = null;
      redrawBoard();
    }
  };

  /* --- navigation --- */
  const lastSlide = slides.length - 1;
  const goNext = useCallback(() => {
    if (!lesson) return;
    if (phase === "slides") {
      if (idx < lastSlide) setIdx(idx + 1);
      else if (mode === "student") setPhase("quiz");
    }
  }, [lesson, phase, idx, lastSlide, mode]);
  const goPrev = useCallback(() => {
    if (phase === "quiz") setPhase("slides");
    else if (phase === "slides" && idx > 0) setIdx(idx - 1);
  }, [phase, idx]);

  const finishQuiz = (g: Grade) => {
    setGrade(g);
    setPhase("done");
    if (!lesson) return;
    const before = store().progress[lesson.id];
    store().setProgress(recordQuiz(store().progress, lesson.id, g.score, g.total));
    if (g.total > 0 && g.score / g.total >= PASS_FRACTION && !before?.done) reportLessonDone(lesson.id, g.score, g.total);
  };

  /* --- keyboard --- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || (t instanceof HTMLElement && t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key;
      // The stage is modal: keep keys away from the sandbox shortcuts underneath (Space, T, [ ] , . ...)
      e.stopPropagation();
      if (e.repeat && !k.startsWith("Arrow") && !k.startsWith("Page")) return;
      if (e.shiftKey && laserOn && k.startsWith("Arrow")) {
        e.preventDefault();
        const d = 24;
        const nx = laser.current.x + (k === "ArrowRight" ? d : k === "ArrowLeft" ? -d : 0);
        const ny = laser.current.y + (k === "ArrowDown" ? d : k === "ArrowUp" ? -d : 0);
        moveLaser(Math.max(0, nx), Math.max(0, ny));
        return;
      }
      if (k === "Escape") {
        e.preventDefault();
        if (blank) setBlank(false);
        else if (board) setBoard(false);
        else if (focus) setFocus(false);
        else onExit();
      } else if (k === "ArrowRight" || k === "PageDown") {
        if (mode === "present" || phase === "slides") { e.preventDefault(); if (lang === "ur" && k === "ArrowRight") goPrev(); else goNext(); }
      } else if (k === "ArrowLeft" || k === "PageUp") {
        if (mode === "present" || phase !== "done") { e.preventDefault(); if (lang === "ur" && k === "ArrowLeft") goNext(); else goPrev(); }
      } else if (k === " " && !(t instanceof HTMLButtonElement)) {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (mode === "present" && (k === "l" || k === "L")) {
        setLaserOn((v) => !v);
      } else if (mode === "present" && (k === "w" || k === "W")) {
        setBoard((v) => !v);
      } else if (mode === "present" && (k === "b" || k === "B")) {
        setBlank((v) => !v);
      } else if (mode === "present" && (k === "f" || k === "F")) {
        setFocus((v) => !v);
      } else if (k === "r" || k === "R") {
        applyNow();
      } else if (k === "+" || k === "=") {
        setScale((s) => Math.min(2, +(s + 0.15).toFixed(2)));
      } else if (k === "-" || k === "_") {
        setScale((s) => Math.max(0.8, +(s - 0.15).toFixed(2)));
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [applyNow, blank, board, focus, goNext, goPrev, laserOn, lang, mode, onExit, phase]);

  useEffect(() => { rootRef.current?.focus(); }, []);

  const fullscreen = () => {
    const el = rootRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => say("Fullscreen is not available here."));
    else void el.requestFullscreen?.().catch(() => say("Fullscreen is not available here."));
  };

  const sandbox = () => {
    const res = loadIntoSandbox({ scenario: scenario ?? undefined, param, snapshot: scenario ? undefined : snapshot ?? undefined });
    say(res === "ok" ? tr("cr.loadedSandbox") : tr("cr.noSandbox"));
  };

  /* --- render --- */
  const fs = `${(mode === "present" ? 1.35 : 1.05) * scale}rem`;
  const iconBtn = `${btn} min-w-11 px-2`;
  const showBars = !focus;
  const totalSteps = slides.length;
  const pct = totalSteps > 0 ? Math.round(((idx + 1) / totalSteps) * 100) : 0;
  const donePassed = grade ? grade.total > 0 && grade.score / grade.total >= PASS_FRACTION : false;
  const levels = lessonsForLevel(level);

  return (
    <div ref={rootRef} data-classroom-stage tabIndex={-1} dir={dir} className={`relative flex h-full w-full flex-col overflow-hidden bg-black text-fg outline-none ${cls}`} role="region" aria-label={mode === "present" ? tr("cr.present") : tr("cr.lessons")}>
      {showBars ? (
        <div className="relative z-30 flex flex-wrap items-center gap-1.5 border-b border-border bg-surface/90 p-2 backdrop-blur">
          <button type="button" className={iconBtn} onClick={onExit} aria-label={tr("cr.exit")}>✕<span className="ms-1 hidden sm:inline">{tr("cr.exit")}</span></button>
          <button type="button" className={iconBtn} onClick={() => setPaused((p) => !p)} aria-pressed={paused} aria-label={paused ? tr("cr.play") : tr("cr.pause")}>{paused ? "▶" : "❚❚"}</button>
          <button type="button" className={iconBtn} onClick={applyNow} aria-label={tr("cr.reset")}>↺</button>
          <button type="button" className={iconBtn} onClick={() => setSpeed((v) => (v >= 2 ? 0.25 : v * 2))} aria-label={`${tr("cr.speed")} ${speed}×`} title={`${tr("cr.speed")}`}>{speed}×</button>
          {mode === "present" ? (
            <>
              <button type="button" className={`${iconBtn} ${laserOn ? "border-primary text-primary" : ""}`} onClick={() => setLaserOn((v) => !v)} aria-label={tr("cr.laser")} aria-pressed={laserOn} aria-keyshortcuts="L" title="L">● <span className="hidden sm:inline">{tr("cr.laser")}</span></button>
              <button type="button" className={`${iconBtn} ${board ? "border-primary text-primary" : ""}`} onClick={() => setBoard((v) => !v)} aria-label={tr("cr.board")} aria-pressed={board} aria-keyshortcuts="W" title="W">✎ <span className="hidden sm:inline">{tr("cr.board")}</span></button>
              <button type="button" className={iconBtn} onClick={() => setBlank(true)} aria-label={tr("cr.blank")} aria-keyshortcuts="B" title="B">▬ <span className="hidden sm:inline">{tr("cr.blank")}</span></button>
              <button type="button" className={iconBtn} onClick={() => setFocus(true)} aria-label={tr("cr.focus")} aria-keyshortcuts="F" title="F">⤢ <span className="hidden sm:inline">{tr("cr.focus")}</span></button>
              <button type="button" className={iconBtn} onClick={fullscreen} aria-label="Fullscreen">⛶</button>
            </>
          ) : null}
          <button type="button" className={iconBtn} onClick={() => setScale((s) => Math.max(0.8, +(s - 0.15).toFixed(2)))} aria-label={`${tr("cr.textSize")} −`}>A−</button>
          <button type="button" className={iconBtn} onClick={() => setScale((s) => Math.min(2, +(s + 0.15).toFixed(2)))} aria-label={`${tr("cr.textSize")} +`}>A+</button>
          <button type="button" className={iconBtn} onClick={() => store().setLang(lang === "en" ? "ur" : "en")} aria-label={tr("cr.language")}>{lang === "en" ? "اردو" : "EN"}</button>
          <button type="button" className={iconBtn} onClick={sandbox}>{tr("cr.loadSandbox")}</button>
          {mode === "present" ? (
            <select className={`${btn} max-w-[11rem]`} aria-label={tr("cr.activity")} value={scenarioId ?? ""} onChange={(e) => { setScenarioId(e.target.value || null); setSnapshot(null); setParam(undefined); }}>
              <option value="">—</option>
              {SCENARIOS.map((s) => (<option key={s.id} value={s.id}>{pick(s.name, lang)}</option>))}
            </select>
          ) : null}
          {settings.lite ? <span className="rounded border border-border px-1.5 py-0.5 text-xs text-muted">lite</span> : null}
        </div>
      ) : null}

      <div ref={regionRef} className="relative min-h-0 flex-1">
        <canvas ref={simRef} className="absolute inset-0 block" aria-label={scenario ? pick(scenario.name, lang) : "Apsis simulation"} role="img" />
        {scenario && !focus ? (
          <div className="pointer-events-none absolute start-2 top-2 max-w-[60%] rounded-lg bg-black/55 px-2 py-1 text-xs text-muted">{pick(scenario.name, lang)}</div>
        ) : null}
        {ro.r && !focus ? (
          <div dir="ltr" className="absolute end-2 top-2 w-[min(15rem,46%)] rounded-lg border border-border bg-surface/85 p-2 text-xs backdrop-blur" aria-live="off">
            <div dir={dir} className="font-medium text-primary">{pick(KIND_LABEL[ro.r.kind], lang)}</div>
            <div>v / v<sub>circ</sub> = {digits(ro.r.ratio.toFixed(2), lang)}</div>
            <div>v / v<sub>esc</sub> = {digits((ro.r.v / ro.r.vEsc).toFixed(2), lang)}</div>
            <div>e = {digits(Math.min(ro.r.e, 9.99).toFixed(2), lang)}</div>
            <div>r = {digits(ro.r.r.toFixed(0), lang)} · v = {digits(ro.r.v.toFixed(0), lang)} · v²/r = {digits(ro.r.ac.toFixed(0), lang)}</div>
            {ro.r.period ? <div>T ≈ {digits(ro.r.period.toFixed(1), lang)} s</div> : null}
          </div>
        ) : null}
        {ro.periods.length > 0 && scenario?.measure && !focus ? (
          <div dir="ltr" className="absolute end-2 top-2 w-[min(16rem,52%)] rounded-lg border border-border bg-surface/85 p-2 text-xs backdrop-blur">
            <div className="mb-1 font-medium text-primary">T²/r³ (×10⁻⁶)</div>
            {ro.periods.map((p) => (
              <div key={p.i}>#{digits(p.i, lang)}: T = {digits(p.T.toFixed(1), lang)} s, r = {digits(p.r.toFixed(0), lang)} → {digits(keplerConstant(p.T, p.r).toFixed(1), lang)}</div>
            ))}
            <div className="mt-1 text-muted">≈ {digits(keplerTheory(18000).toFixed(1), lang)} (4π²/GM)</div>
          </div>
        ) : null}
        {scenario?.param && !focus ? (
          <label className="absolute inset-x-2 bottom-2 flex items-center gap-2 rounded-lg border border-border bg-surface/85 p-2 text-xs backdrop-blur">
            <span className="shrink-0">{pick(scenario.param.label, lang)}</span>
            <input className="h-11 min-h-11 min-w-0 flex-1" type="range" min={scenario.param.min} max={scenario.param.max} step={scenario.param.step} value={param ?? scenario.param.def} onChange={(e) => setParam(Number(e.target.value))} aria-valuetext={`${param ?? scenario.param.def}${scenario.param.unit}`} />
            <span dir="ltr" className="w-12 text-end tabular-nums">{digits((param ?? scenario.param.def).toFixed(scenario.param.step < 0.1 ? 2 : scenario.param.step < 1 ? 2 : 0), lang)}</span>
          </label>
        ) : null}
      </div>

      {/* lesson card */}
      <div className={`relative z-20 max-h-[46%] overflow-y-auto border-t border-border bg-surface/95 ${focus ? "max-h-[26%] p-2" : "p-3 sm:p-4"}`} style={{ fontSize: fs }}>
        {!lesson ? (
          <div>
            <p className="mb-2 font-medium">{tr("cr.library")}</p>
            <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label={tr("cr.level")}>
              {(["all", ...CLASS_LEVELS] as const).map((lv) => (
                <button key={lv} type="button" className={`${btn} ${level === lv ? "border-primary text-primary" : ""}`} aria-pressed={level === lv} onClick={() => setLevel(lv)}>{lv === "all" ? tr("cr.all") : `${lv}`}</button>
              ))}
            </div>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {levels.map((l) => (
                <button key={l.id} type="button" className={`${btn} text-start`} onClick={() => { setLessonId(l.id); setIdx(0); setPhase("slides"); }}>
                  {pick(l.title, lang)} <span className="text-muted">· {digits(l.minutes, lang)} {tr("cr.minutes")}</span>
                </button>
              ))}
            </div>
          </div>
        ) : phase === "slides" && slide ? (
          <div>
            <div className="mb-1 flex items-center gap-2 text-xs text-muted">
              <span>{pick(lesson.title, lang)}</span>
              <span dir="ltr" className="ms-auto tabular-nums">{digits(idx + 1, lang)} / {digits(totalSteps, lang)}</span>
            </div>
            <div className="mb-2 h-1 w-full rounded bg-border" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className="h-1 rounded bg-primary" style={{ width: `${pct}%` }} /></div>
            <h2 className="font-semibold text-primary" style={{ fontSize: "1.2em" }}>{slide.title}</h2>
            <p className="mt-1 whitespace-pre-line">{slide.kind === "step" && mode === "student" ? `${tr("cr.task")}: ` : ""}{slide.body}</p>
            {slide.kind === "quiz" && slide.options ? (
              <div className="mt-2 grid gap-1">
                {slide.options.map((o, i) => (
                  <div key={i} className={`rounded-lg border px-3 py-1.5 ${reveal && i === slide.answer ? "border-giant bg-giant/20" : "border-border"}`}>{o}</div>
                ))}
                <div className="mt-1 flex items-center gap-2">
                  <button type="button" className={btn} onClick={() => setReveal((v) => !v)}>{reveal ? tr("cr.close") : tr("cr.checkAnswer")}</button>
                  {reveal ? <span className="text-sm text-giant">{slide.why}</span> : null}
                </div>
              </div>
            ) : null}
            {slide.hint && (mode === "student" || slide.kind !== "misconception" || reveal || true) ? <p className="mt-2 text-muted" style={{ fontSize: "0.9em" }}>{slide.hint}</p> : null}
            {scenario && slide.kind === "step" ? <p className="mt-2 text-xs text-muted">{pick(scenario.note, lang)}</p> : null}
          </div>
        ) : phase === "quiz" ? (
          <QuizRunner key={quizKey} items={quizItems} onFinish={finishQuiz} big={mode === "present"} />
        ) : phase === "done" && grade ? (
          <QuizResult g={grade} onRetry={() => { setQuizKey((k) => k + 1); setPhase("quiz"); }}>
            <p className={`mt-1 ${donePassed ? "text-giant" : "text-danger"}`} role="status">{donePassed ? `✓ ${tr("cr.lessonDone")}` : tr("cr.tryAgain")}</p>
            <p className="mt-1 text-xs text-muted">{digits(Math.round(PASS_FRACTION * 100), lang)}%</p>
          </QuizResult>
        ) : null}

        {lesson && phase !== "done" ? (
          <div className="mt-3 flex items-center gap-2">
            <button type="button" className={btn} onClick={goPrev} disabled={phase === "slides" && idx === 0}>{lang === "ur" ? "→" : "←"} {tr("cr.prev")}</button>
            {phase === "slides" ? <button type="button" className={btnPrimary} onClick={goNext} disabled={mode === "present" && idx >= lastSlide}>{tr("cr.next")} {lang === "ur" ? "←" : "→"}</button> : null}
            {mode === "present" ? <button type="button" className={`${btn} ms-auto`} onClick={() => { setLessonId(undefined); setIdx(0); }}>{tr("cr.library")}</button> : null}
          </div>
        ) : null}
        {lesson && phase === "done" ? <button type="button" className={`${btn} mt-3`} onClick={onExit}>{tr("cr.exit")}</button> : null}
        {focus ? <button type="button" className={`${btn} fixed end-2 bottom-2`} onClick={() => setFocus(false)} aria-label={tr("cr.focus")}>⤡</button> : null}
      </div>

      {/* whiteboard and laser */}
      <canvas
        ref={boardRef}
        className={`absolute inset-0 z-10 ${board || laserOn ? "" : "pointer-events-none"}`}
        style={{ touchAction: board ? "none" : "auto", cursor: board ? "crosshair" : laserOn ? "none" : "default" }}
        onPointerDown={onBoardDown}
        onPointerMove={onBoardMove}
        onPointerUp={onBoardUp}
        onPointerCancel={onBoardUp}
        aria-hidden
      />
      <div ref={laserEl} className="pointer-events-none absolute left-0 top-0 z-40 size-6 rounded-full" style={{ display: laserOn ? "block" : "none", background: "radial-gradient(circle, #ff2a2a 0 35%, rgba(255,42,42,.45) 55%, transparent 72%)", boxShadow: "0 0 18px 6px rgba(255,42,42,.55)" }} aria-hidden />
      {board ? (
        <div className="absolute start-2 top-14 z-40 flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-surface/95 p-1.5" role="toolbar" aria-label={tr("cr.board")}>
          {PEN_COLORS.map((c) => (<button key={c} type="button" aria-label={`${tr("cr.pen")} ${c}`} aria-pressed={!pen.erase && pen.color === c} className="size-11 shrink-0 rounded-full border-2 cr-focus-ring" style={{ background: c, borderColor: !pen.erase && pen.color === c ? "var(--color-primary)" : "transparent" }} onClick={() => setPen({ ...pen, color: c, erase: false })} />))}
          <button type="button" className={`${btn} ${pen.erase ? "border-primary" : ""}`} aria-pressed={pen.erase} onClick={() => setPen({ ...pen, erase: !pen.erase })}>{tr("cr.eraser")}</button>
          <button type="button" className={btn} onClick={() => setPen({ ...pen, size: pen.size >= 10 ? 2 : pen.size + 2 })} aria-label="Pen size">● {pen.size}</button>
          <button type="button" className={btn} onClick={() => { strokes.current.pop(); redrawBoard(); }}>{tr("cr.undo")}</button>
          <button type="button" className={btn} onClick={() => { strokes.current = []; redrawBoard(); }}>{tr("cr.clear")}</button>
        </div>
      ) : null}
      {blank ? (
        <button type="button" className="absolute inset-0 z-50 grid cursor-pointer place-items-center bg-black text-muted" onClick={() => setBlank(false)} aria-label={tr("cr.blank")}>
          <span className="text-sm opacity-60">Esc / B / {tr("cr.close")}</span>
        </button>
      ) : null}
      {toast ? <div className="pointer-events-none absolute inset-x-0 top-16 z-50 mx-auto w-fit rounded-lg bg-surface px-3 py-1.5 text-sm shadow" role="status">{toast}</div> : null}
    </div>
  );
}
