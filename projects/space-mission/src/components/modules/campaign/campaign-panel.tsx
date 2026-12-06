import { useMemo, useRef, useState } from "react";
import { ACHIEVEMENTS, GROUPS, progressOf, type Achievement, type AchievementGroup } from "@/modules/campaign/achievements";
import { chapterLocks, chapterProgress, missionLocks, nextMission } from "@/modules/campaign/chapters";
import { dateKey, makeDaily, streakOf, addDays } from "@/modules/campaign/daily";
import { report } from "@/modules/campaign/events";
import { previewPar } from "@/modules/campaign/par-cache";
import { formatDuration, formatTime } from "@/modules/campaign/ratings";
import { getTracker } from "@/modules/campaign/runtime";
import { SPECTRAL } from "@/lib/sim/stars";
import { Bar, Stars, btn, btnPrimary } from "./bits";
import { useSave, useView } from "./hooks";

type Tab = "missions" | "trophies" | "daily" | "stats" | "save";
const TABS: Array<{ id: Tab; label: string }> = [
  { id: "missions", label: "Missions" },
  { id: "trophies", label: "Trophies" },
  { id: "daily", label: "Daily" },
  { id: "stats", label: "Stats" },
  { id: "save", label: "Save" },
];

export function CampaignPanel({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("missions");
  const save = useSave();
  const view = useView();
  const tracker = getTracker();
  const map = tracker.getMap();
  const stars = useMemo(() => map.all.reduce((n, m) => n + (save.missions[m.level.id]?.stars ?? 0), 0), [map, save]);
  const unlocked = Object.keys(save.achievements).length;

  return (
    <div className="flex min-h-full flex-col gap-3 pb-6">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-xl font-semibold tracking-tight">Campaign</h2>
          <p className="text-sm text-muted">
            <span className="text-primary">★ {stars}</span> / {map.all.length * 3} · 🏆 {unlocked} / {ACHIEVEMENTS.length}
          </p>
        </div>
        <button type="button" className={btn} onClick={onClose} aria-label="Close campaign">
          Close
        </button>
      </div>
      <div className="chip-row" role="tablist" aria-label="Campaign sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`shrink-0 ${btn} ${tab === t.id ? "border-primary text-primary" : ""}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {!view.ready ? <p className="rounded-lg border border-border bg-surface-2 p-2 text-xs text-muted">The simulation is still starting. Missions can be played in a moment.</p> : null}
      {tab === "missions" ? <Missions onClose={onClose} /> : null}
      {tab === "trophies" ? <Trophies /> : null}
      {tab === "daily" ? <Daily onClose={onClose} /> : null}
      {tab === "stats" ? <StatsTab /> : null}
      {tab === "save" ? <SaveTab /> : null}
    </div>
  );
}

// ---------------------------------------------------------------- missions
function Missions({ onClose }: { onClose: () => void }) {
  const save = useSave();
  const view = useView();
  const tracker = getTracker();
  const map = tracker.getMap();
  const locks = useMemo(() => missionLocks(map, save.missions), [map, save.missions]);
  const chapters = useMemo(() => chapterLocks(map, save.missions), [map, save.missions]);
  const next = useMemo(() => nextMission(map, save.missions), [map, save.missions]);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [msg, setMsg] = useState<string | null>(null);

  const play = (id: string) => {
    const entry = map.byId.get(id);
    if (!entry) return;
    if (tracker.launch(entry.level)) onClose();
    else setMsg("The simulation is not ready yet. Try again in a second.");
  };

  if (map.all.length === 0) {
    return <p className="rounded-xl border border-border bg-surface-2 p-3 text-sm text-muted">No missions are installed yet.</p>;
  }
  const defaultOpen = (id: string) => (next ? next.chapter === id : id === map.chapters[0]?.def.id);

  return (
    <div className="flex flex-col gap-3">
      {next ? (
        <div className="rounded-xl border border-primary/40 bg-surface-2 p-3">
          <p className="text-xs uppercase tracking-wider text-muted">{Object.keys(save.missions).length === 0 ? "Start here" : "Up next"}</p>
          <p className="font-display text-base font-semibold">{next.level.title}</p>
          <p className="mb-2 text-sm text-muted">{next.level.brief}</p>
          <button type="button" className={btnPrimary} disabled={!view.ready} onClick={() => play(next.level.id)}>
            Play
          </button>
        </div>
      ) : (
        <p className="rounded-xl border border-border bg-surface-2 p-3 text-sm text-muted">Every unlocked mission is finished. Replay one for a better time, or try the daily challenge.</p>
      )}
      {msg ? <p className="text-sm text-danger">{msg}</p> : null}
      {map.chapters.map((chapter) => {
        const lock = chapters.get(chapter.def.id);
        const prog = chapterProgress(chapter, save.missions);
        const expanded = open[chapter.def.id] ?? defaultOpen(chapter.def.id);
        const unlocked = lock?.unlocked !== false;
        return (
          <section key={chapter.def.id} className={`rounded-xl border bg-surface-2 ${unlocked ? "border-border" : "border-border opacity-70"}`}>
            <button
              type="button"
              className="flex w-full items-center gap-2 p-3 text-left"
              aria-expanded={expanded}
              onClick={() => setOpen((o) => ({ ...o, [chapter.def.id]: !expanded }))}
            >
              <span className="text-xl" aria-hidden>
                {unlocked ? chapter.def.icon : "🔒"}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-base font-semibold leading-tight">{chapter.def.title}</span>
                <span className="block truncate text-xs text-muted">{unlocked ? chapter.def.blurb : lock?.reason}</span>
              </span>
              <span className="shrink-0 text-right text-xs text-muted">
                <span className="block">
                  {prog.done}/{prog.total}
                </span>
                <span className="block text-primary">
                  ★ {prog.stars}/{prog.maxStars}
                </span>
              </span>
            </button>
            {expanded ? (
              <ul className="flex flex-col gap-1.5 border-t border-border p-2">
                {chapter.missions.map((m) => {
                  const rec = save.missions[m.level.id];
                  const lk = locks.get(m.level.id);
                  const ok = lk?.unlocked !== false;
                  const par = previewPar(m.level);
                  return (
                    <li key={m.level.id} className={`rounded-lg border border-border bg-surface p-2 ${ok ? "" : "opacity-60"}`}>
                      <div className="flex items-start gap-2">
                        <span className="mt-0.5 w-5 shrink-0 text-center text-xs text-muted">{ok ? m.indexInChapter + 1 : "🔒"}</span>
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-x-2 text-sm font-medium">
                            {m.level.title}
                            <Stars count={rec?.stars ?? 0} size="text-sm" />
                          </p>
                          <p className="text-xs text-muted">{ok ? m.level.brief : lk?.reason}</p>
                          {ok ? (
                            <p className="mt-1 text-xs text-muted">
                              {rec && rec.stars > 0 ? `Best ${formatTime(rec.bestTime)}${rec.bestSpawns !== null ? ` · ${rec.bestSpawns} added` : ""} · ` : ""}
                              ★★ under {formatTime(par.time)} · ★★★ also {par.spawns} or fewer bodies
                              {rec && rec.plays > 0 ? ` · played ${rec.plays}×` : ""}
                            </p>
                          ) : null}
                        </div>
                        <button type="button" className={btn} disabled={!ok || !view.ready} onClick={() => play(m.level.id)}>
                          {rec && rec.stars > 0 ? "Replay" : "Play"}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </section>
        );
      })}
      <p className="text-xs text-muted">
        Stars: ★ finish · ★ fast (simulated seconds, so Time speed helps) · ★ efficient (bodies and belts you add). Par values are tuned guesses. Locked after 3 tries? The next mission opens anyway.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- trophies
function fmt(n: number) {
  return n >= 1000 ? Math.round(n).toLocaleString() : Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function Trophies() {
  const save = useSave();
  const tracker = getTracker();
  const [group, setGroup] = useState<AchievementGroup | "All">("All");
  const ctx = tracker.achievementContext();
  const list = ACHIEVEMENTS.filter((a) => group === "All" || a.group === group);
  const unlocked = Object.keys(save.achievements).length;
  const row = (a: Achievement) => {
    const at = save.achievements[a.id];
    const have = at !== undefined;
    const hidden = a.secret && !have;
    const value = a.value(ctx);
    return (
      <li key={a.id} className={`flex items-start gap-3 rounded-xl border p-2.5 ${have ? "border-primary/40 bg-surface-2" : "border-border bg-surface opacity-80"}`}>
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg border text-xl ${have ? "border-primary/50 bg-surface" : "border-border bg-surface-2 grayscale"}`} aria-hidden>
          {hidden ? "❔" : a.icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{hidden ? "Secret achievement" : a.title}</p>
          <p className="text-xs text-muted">{hidden ? "Keep exploring to find out." : a.desc}</p>
          {have ? (
            <p className="mt-1 text-xs text-primary">Unlocked {new Date(at).toLocaleDateString()}</p>
          ) : !a.flag && !hidden ? (
            <div className="mt-1.5 flex items-center gap-2">
              <Bar value={progressOf(a, ctx)} className="flex-1" />
              <span className="text-xs tabular-nums text-muted">
                {fmt(Math.min(value, a.target))} / {fmt(a.target)}
              </span>
            </div>
          ) : null}
        </div>
      </li>
    );
  };
  return (
    <div className="flex flex-col gap-3">
      <div>
        <div className="mb-1 flex justify-between text-sm">
          <span>
            {unlocked} of {ACHIEVEMENTS.length} unlocked
          </span>
        </div>
        <Bar value={unlocked / ACHIEVEMENTS.length} />
      </div>
      <div className="chip-row" role="tablist" aria-label="Trophy groups">
        {(["All", ...GROUPS] as const).map((g) => (
          <button key={g} type="button" role="tab" aria-selected={group === g} onClick={() => setGroup(g)} className={`shrink-0 ${btn} ${group === g ? "border-primary text-primary" : ""}`}>
            {g}
          </button>
        ))}
      </div>
      <ul className="flex flex-col gap-2">{list.map(row)}</ul>
      <p className="text-xs text-muted">Orbit, escape and binary trophies only count bodies you add, so the starting scene cannot earn them for you.</p>
    </div>
  );
}

// ---------------------------------------------------------------- daily
function Daily({ onClose }: { onClose: () => void }) {
  const save = useSave();
  const view = useView();
  const tracker = getTracker();
  const key = dateKey(new Date());
  const spec = useMemo(() => makeDaily(key), [key]);
  const rec = save.daily[key];
  const streak = streakOf(save.daily, key);
  const days = Array.from({ length: 7 }, (_, i) => addDays(key, i - 6));
  const star = SPECTRAL[spec.star];
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl border border-primary/40 bg-surface-2 p-3">
        <p className="text-xs uppercase tracking-wider text-muted">Today · {key}</p>
        <p className="font-display text-lg font-semibold">{spec.title}</p>
        <p className="mb-2 text-sm text-muted">{spec.brief}</p>
        <p className="mb-3 text-xs text-muted">
          System: {spec.star}-class star ({star.solar} M☉), {spec.planets.length} {spec.planets.length === 1 ? "world" : "worlds"}. Same challenge for everyone on the same date.
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            className={btnPrimary}
            disabled={!view.ready}
            onClick={() => {
              if (tracker.launchDaily(key)) onClose();
            }}
          >
            {rec?.done ? "Play again" : "Play"}
          </button>
          {rec?.done ? (
            <span className="text-sm">
              <Stars count={rec.stars} /> <span className="text-muted">best {formatTime(rec.bestTime)}</span>
            </span>
          ) : rec ? (
            <span className="text-xs text-muted">{rec.plays} attempt{rec.plays === 1 ? "" : "s"} so far</span>
          ) : null}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-border bg-surface-2 p-3">
          <p className="text-xs text-muted">Current streak</p>
          <p className="font-display text-2xl font-semibold">🔥 {streak.current}</p>
        </div>
        <div className="rounded-xl border border-border bg-surface-2 p-3">
          <p className="text-xs text-muted">Best streak</p>
          <p className="font-display text-2xl font-semibold">{streak.best}</p>
        </div>
      </div>
      <div>
        <p className="mb-1 text-xs uppercase tracking-wider text-muted">Last 7 days</p>
        <div className="grid grid-cols-7 gap-1">
          {days.map((d) => {
            const r = save.daily[d];
            return (
              <div key={d} className={`rounded-lg border p-1.5 text-center text-xs ${r?.done ? "border-primary/50 text-primary" : "border-border text-muted"}`} title={d}>
                <div>{d.slice(8)}</div>
                <div aria-label={r?.done ? "done" : "not done"}>{r?.done ? "★" : "·"}</div>
              </div>
            );
          })}
        </div>
      </div>
      <p className="text-xs text-muted">A new challenge appears at your local midnight. Skip a whole day and the streak resets.</p>
    </div>
  );
}

// ---------------------------------------------------------------- stats
function StatsTab() {
  const save = useSave();
  const map = getTracker().getMap();
  const s = save.stats;
  const completed = map.all.filter((m) => (save.missions[m.level.id]?.stars ?? 0) > 0).length;
  const stars = map.all.reduce((n, m) => n + (save.missions[m.level.id]?.stars ?? 0), 0);
  const streak = streakOf(save.daily, dateKey(new Date()));
  const tiles: Array<[string, string]> = [
    ["Time played", formatDuration(s.playSeconds)],
    ["Bodies spawned", fmt(s.spawned)],
    ["Collisions", fmt(s.collisions)],
    ["Supernovae", fmt(s.supernovae)],
    ["White dwarfs made", fmt(s.novae)],
    ["Black holes born", fmt(s.holes)],
    ["Neutron stars born", fmt(s.neutrons)],
    ["Missions done", `${completed} / ${map.all.length}`],
    ["Stars earned", `${stars} / ${map.all.length * 3}`],
    ["Trophies", `${Object.keys(save.achievements).length} / ${ACHIEVEMENTS.length}`],
    ["Daily streak", `${streak.current} (best ${streak.best})`],
    ["Sessions", fmt(s.sessions)],
    ["Most bodies at once", fmt(s.maxBodies)],
    ["Most in orbit", fmt(s.maxBound)],
    ["Farthest escape", fmt(s.maxEscape)],
  ];
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        {tiles.map(([label, value]) => (
          <div key={label} className="rounded-xl border border-border bg-surface-2 p-3">
            <p className="text-xs text-muted">{label}</p>
            <p className="font-display text-lg font-semibold tabular-nums">{value}</p>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted">
        Time played counts only while the simulation runs (not paused). Bodies spawned includes system presets such as binaries, and belts. Collisions are merges. Distances are in simulation units, not kilometres.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- save
function SaveTab() {
  const tracker = getTracker();
  const store = tracker.store;
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const exportSave = () => {
    const json = store.exportJSON();
    try {
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `apsis-campaign-${dateKey()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      setMsg({ ok: true, text: "Save exported." });
      report("save-export");
    } catch {
      setMsg({ ok: false, text: "Could not start the download. Use Copy instead." });
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(store.exportJSON());
      setMsg({ ok: true, text: "Save copied to the clipboard." });
      report("save-export");
    } catch {
      setMsg({ ok: false, text: "The browser blocked clipboard access. Use Export file." });
    }
  };
  const doImport = (raw: string) => {
    const res = store.importJSON(raw);
    if (res.ok) {
      setText("");
      setMsg({ ok: true, text: "Save imported." });
    } else setMsg({ ok: false, text: res.error });
  };
  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2_000_000) return setMsg({ ok: false, text: "That file is too large to be a campaign save." });
    try {
      doImport(await file.text());
    } catch {
      setMsg({ ok: false, text: "Could not read that file. Try choosing it again." });
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-2">
        <h3 className="font-display text-base font-semibold">Back up</h3>
        <p className="text-sm text-muted">Progress lives in this browser. Export it as JSON to move it to another device or keep a copy.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btnPrimary} onClick={exportSave}>
            Export file
          </button>
          <button type="button" className={btn} onClick={copy}>
            Copy to clipboard
          </button>
        </div>
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="font-display text-base font-semibold">Restore</h3>
        <p className="text-sm text-muted">Importing replaces your current progress.</p>
        <input ref={fileRef} type="file" accept="application/json,.json" className="text-sm text-muted file:mr-2 file:min-h-11 file:rounded-lg file:border file:border-border file:bg-surface-2 file:px-2.5 file:text-fg" onChange={(e) => void onFile(e.target.files?.[0])} aria-label="Choose a save file" />
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder="…or paste the JSON here" className="w-full rounded-lg border border-border bg-surface-2 p-2 text-xs" aria-label="Paste save JSON" />
        <div>
          <button type="button" className={btn} disabled={text.trim().length === 0} onClick={() => doImport(text)}>
            Import pasted save
          </button>
        </div>
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="font-display text-base font-semibold">Reset</h3>
        <p className="text-sm text-muted">Deletes every star, trophy and stat. This cannot be undone, so export first.</p>
        {confirm ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="min-h-11 rounded-lg border border-danger bg-danger px-3 text-sm font-medium text-fg"
              onClick={() => {
                store.reset();
                setConfirm(false);
                setMsg({ ok: true, text: "Progress reset." });
              }}
            >
              Yes, delete everything
            </button>
            <button type="button" className={btn} onClick={() => setConfirm(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <div>
            <button type="button" className={btn} onClick={() => setConfirm(true)}>
              Reset progress…
            </button>
          </div>
        )}
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="font-display text-base font-semibold">Welcome screen</h3>
        <div>
          <button type="button" className={btn} onClick={() => tracker.openWelcome(true)}>
            Show welcome screen
          </button>
        </div>
      </section>
      {msg ? (
        <p role="status" className={`text-sm ${msg.ok ? "text-primary" : "text-danger"}`}>
          {msg.text}
        </p>
      ) : null}
    </div>
  );
}
