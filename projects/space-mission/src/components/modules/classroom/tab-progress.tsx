import { useRef, useState } from "react";
import { digits, pick } from "@/modules/classroom/i18n";
import { LESSONS } from "@/modules/classroom/lessons";
import { exportProgress, parseProgressExport, summarize, summaryCsv } from "@/modules/classroom/share";
import { percent, store } from "@/modules/classroom/store";
import { btn, btnPrimary, card, copyText, download } from "./fit";
import { useLang, useProgress, useRoster, useSettings } from "./use-store";

const field = "min-h-11 w-full min-w-0 rounded-lg border border-border bg-surface px-2 text-sm cr-focus-ring";

function readFiles(files: FileList | null): Promise<string[]> {
  return Promise.all(Array.from(files ?? []).map((f) => f.text().catch(() => "")));
}

export function TabProgress() {
  const { lang, tr, dir } = useLang();
  const s = useSettings();
  const progress = useProgress();
  const roster = useRoster();
  const own = useRef<HTMLInputElement>(null);
  const many = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  const teacher = s.mode === "teacher";
  const done = LESSONS.filter((l) => progress[l.id]?.done).length;
  const rows = roster.map((r) => summarize(r, LESSONS.length));

  const exportOwn = () => download(`apsis-progress${s.student ? `-${s.student.replace(/[^\w\u0600-\u06FF-]+/g, "_")}` : ""}.json`, JSON.stringify(exportProgress(s.student, progress), null, 2), "application/json");
  const copyOwn = async () => setMsg((await copyText(JSON.stringify(exportProgress(s.student, progress)))) ? tr("cr.copied") : "");
  const importOwn = async (files: FileList | null) => {
    const texts = await readFiles(files);
    const p = texts.map(parseProgressExport).find((x) => x);
    if (!p) return setMsg(tr("cr.badCode"));
    store().mergeProgress(p.progress);
    if (!s.student && p.student) store().setSettings({ student: p.student });
    setMsg("✓");
  };
  const importRoster = async (files: FileList | null) => {
    const texts = await readFiles(files);
    let ok = 0;
    for (const t of texts) {
      const p = parseProgressExport(t);
      if (p) {
        store().addRoster(p);
        ok++;
      }
    }
    setMsg(ok ? `✓ ${digits(ok, lang)}` : tr("cr.badCode"));
  };

  return (
    <div dir={dir} className="space-y-3">
      <div className={card}>
        <p className="mb-2 text-sm font-medium">{tr("cr.progress")}: {digits(done, lang)} / {digits(LESSONS.length, lang)}</p>
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <tbody>
              {LESSONS.map((l) => {
                const p = progress[l.id];
                const pc = percent(p);
                return (
                  <tr key={l.id} className="border-t border-border">
                    <td className="py-1.5 pe-2">{pick(l.title, lang)}</td>
                    <td className="whitespace-nowrap py-1.5 text-end tabular-nums">{p?.done ? "✓ " : ""}{pc !== null ? `${digits(pc, lang)}%` : "—"}{p ? ` · ${digits(p.attempts, lang)}×` : ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className={btnPrimary} onClick={exportOwn}>{tr("cr.exportProgress")}</button>
          <button type="button" className={btn} onClick={copyOwn}>{tr("cr.copy")} JSON</button>
          <button type="button" className={btn} onClick={() => own.current?.click()}>{tr("cr.importProgress")}</button>
          <input ref={own} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { void importOwn(e.target.files); e.target.value = ""; }} />
        </div>
      </div>
      {teacher ? (
        <div className={card}>
          <p className="mb-2 text-sm font-medium">{tr("cr.roster")}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnPrimary} onClick={() => many.current?.click()}>{tr("cr.importProgress")} (JSON ×N)</button>
            <input ref={many} type="file" multiple accept="application/json,.json" className="hidden" onChange={(e) => { void importRoster(e.target.files); e.target.value = ""; }} />
            {rows.length ? <button type="button" className={btn} onClick={() => download("apsis-class-summary.csv", summaryCsv(rows), "text/csv")}>CSV</button> : null}
            {rows.length ? <button type="button" className={btn} onClick={() => store().clearRoster()}>{tr("cr.clear")}</button> : null}
          </div>
          {rows.length ? (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead><tr className="text-muted"><th className="text-start font-normal">{tr("cr.studentName")}</th><th className="font-normal">✓</th><th className="font-normal">%</th></tr></thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i} className="border-t border-border"><td className="py-1.5">{r.name}</td><td className="text-center tabular-nums">{digits(r.done, lang)}/{digits(r.lessons, lang)}</td><td className="text-center tabular-nums">{r.avgPct === null ? "—" : digits(r.avgPct, lang)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      ) : null}
      <p className="text-xs text-muted" role="status">{msg}</p>
    </div>
  );
}

export function TabSettings() {
  const { tr, dir } = useLang();
  const s = useSettings();
  const row = "flex min-h-11 items-center gap-3 text-sm";
  const set = store().setSettings.bind(store());
  return (
    <div dir={dir} className="space-y-1">
      <label className="block text-xs">{tr("cr.studentName")}<input className={field} value={s.student} maxLength={60} onChange={(e) => set({ student: e.target.value })} /></label>
      <label className="mt-2 block text-xs">{tr("cr.language")}
        <select className={field} value={s.lang} onChange={(e) => store().setLang(e.target.value as "en" | "ur")}><option value="en">English</option><option value="ur">اردو</option></select>
      </label>
      <label className={row}><input type="checkbox" checked={s.largeText} onChange={(e) => set({ largeText: e.target.checked })} /> {tr("cr.largeText")}</label>
      <label className={row}><input type="checkbox" checked={s.highContrast} onChange={(e) => set({ highContrast: e.target.checked })} /> {tr("cr.highContrast")}</label>
      <label className={row}><input type="checkbox" checked={s.reduceMotion} onChange={(e) => set({ reduceMotion: e.target.checked })} /> {tr("cr.reduceMotion")}</label>
      <label className={row}><input type="checkbox" checked={s.lite} onChange={(e) => set({ lite: e.target.checked })} /> {tr("cr.lite")}</label>
      <p className="pt-2 text-xs text-muted">{tr("cr.offline")}</p>
      <p className="text-xs text-muted">{tr("cr.approx")}</p>
      <button type="button" className={`${btn} mt-2`} onClick={() => { if (confirm("Reset progress?")) store().resetProgress(); }}>{tr("cr.reset")} {tr("cr.progress")}</button>
    </div>
  );
}
