import type { Engine, SimEvent } from "../../lib/sim/engine.ts";
import { LEVELS, evaluate, freshMission, type Level, type MissionState } from "../../lib/sim/levels.ts";
import { ACHIEVEMENT_BY_ID, emptyHolds, newlyUnlocked, type AchievementContext, type Holds } from "./achievements.ts";
import { buildCampaign, chapterProgress, type CampaignMap } from "./chapters.ts";
import { dailyLevel, dateKey, makeDaily, streakOf } from "./daily.ts";
import { countKeys, type CampaignPayload } from "./events.ts";
import { emptyLive, liveSnapshot, type Live } from "./live.ts";
import { levelPar, rate, type Par } from "./ratings.ts";
import { emptyMission, type Store } from "./store.ts";

/** `until` is a wall-clock deadline in ms, or 0 while the toast waits in the queue. */
export type Toast = { id: number; kind: "achievement" | "mission" | "info"; icon: string; title: string; body: string; until: number };

export type MissionResult = { stars: 1 | 2 | 3; fast: boolean; efficient: boolean; time: number; spawns: number; newBest: boolean; firstClear: boolean };

export type MissionView = {
  id: string;
  title: string;
  brief: string;
  kind: "mission" | "daily";
  progress: number;
  elapsed: number;
  spawns: number;
  par: Par;
  done: boolean;
  result: MissionResult | null;
};

export type TrackerView = {
  version: number;
  ready: boolean;
  paused: boolean;
  mission: MissionView | null;
  toasts: Toast[];
  panelOpen: boolean;
  welcomeOpen: boolean;
};

type ActiveMission = {
  level: Level;
  kind: "mission" | "daily";
  dailyKey: string;
  state: MissionState;
  elapsed: number;
  spawns: number;
  par: Par;
  result: MissionResult | null;
};

/** What the sim exposes (window.__apsis in the browser). */
export type SimHandle = { engine: Engine; setEpoch: (value: number) => void };

export type TrackerOptions = {
  store: Store;
  getSim: () => SimHandle | null;
  /** Extra levels beyond the base LEVELS (modules). */
  getLevels?: () => Level[];
  now?: () => number;
  /** Show the live simulation after a mission has been prepared successfully. */
  onLaunch?: () => void;
};

const POLL = 0.25; // seconds between live scans
const COMMIT = 1; // seconds between store snapshots for React
const TOAST_SECONDS = 6;
const TOAST_SECONDS_BUSY = 3.5; // when more than a screenful is waiting, move along faster
const MAX_TOASTS = 3; // visible at once; the rest wait their turn
const MAX_QUEUE = 16;

const maxId = (engine: Engine): number => {
  let m = 0;
  for (const b of engine.bodies) if (b.id > m) m = b.id;
  return m;
};

const patched = new WeakSet<Engine>();

export class Tracker {
  readonly store: Store;
  private opts: TrackerOptions;
  private engine: Engine | null = null;
  private setEpoch: (v: number) => void = () => {};
  private baseline = 0;
  private maxSeen = 0;
  private lastStats: unknown = null;
  private lastBelts = 0;
  private holds: Holds = emptyHolds();
  private live: Live = emptyLive();
  private clock = 0;
  private pollAcc = 0;
  private simAcc = 0;
  private commitAcc = 0;
  private collisionTimes: number[] = [];
  private mission: ActiveMission | null = null;
  private toasts: Toast[] = [];
  private toastId = 1;
  private panelOpen = false;
  private welcomeOpen = false;
  private paused = false;
  private view: TrackerView;
  private version = 0;
  private subs = new Set<() => void>();
  private map: CampaignMap | null = null;
  private mapSig = "";
  private sessionStarted = false;

  constructor(opts: TrackerOptions) {
    this.opts = opts;
    this.store = opts.store;
    this.view = this.makeView();
    let savedState = this.store.state;
    this.store.subscribe(() => {
      if (this.store.state === savedState) return;
      savedState = this.store.state;
      // Import/reset replaces the save. Do not finish an old in-flight mission
      // into the replacement or carry its achievement counters/toasts over.
      this.mission = null;
      this.toasts = [];
      this.live = emptyLive();
      this.pollAcc = this.simAcc = this.commitAcc = 0;
      if (this.engine) this.resetBaseline(this.engine);
      this.changed();
    });
  }

  private now() {
    return this.opts.now ? this.opts.now() : Date.now();
  }

  // ---------- React plumbing ----------
  subscribe = (fn: () => void) => {
    this.subs.add(fn);
    return () => {
      this.subs.delete(fn);
    };
  };
  getView = (): TrackerView => this.view;

  private changed() {
    this.view = this.makeView();
    for (const fn of [...this.subs]) fn();
  }

  private makeView(): TrackerView {
    const m = this.mission;
    return {
      version: ++this.version,
      ready: this.engine !== null,
      paused: this.paused,
      panelOpen: this.panelOpen,
      welcomeOpen: this.welcomeOpen,
      toasts: this.toasts.slice(0, MAX_TOASTS),
      mission: m
        ? {
            id: m.level.id,
            title: m.level.title,
            brief: m.level.brief,
            kind: m.kind,
            progress: Number.isFinite(m.state.progress) ? m.state.progress : 0,
            elapsed: m.elapsed,
            spawns: m.spawns,
            par: m.par,
            done: m.state.done,
            result: m.result,
          }
        : null,
    };
  }

  // ---------- campaign map ----------
  getMap(): CampaignMap {
    const extra = this.opts.getLevels?.() ?? [];
    const sig = `${LEVELS.length}:${extra.map((l) => l.id).join(",")}`;
    if (!this.map || sig !== this.mapSig) {
      this.map = buildCampaign(LEVELS, extra);
      this.mapSig = sig;
    }
    return this.map;
  }

  // ---------- attach / session ----------
  startSession() {
    if (this.sessionStarted) return;
    this.sessionStarted = true;
    this.store.mutate((s) => {
      s.stats.sessions += 1;
    });
    this.store.commit();
  }

  /** Hook the engine (idempotent). Called by the runtime whenever window.__apsis changes. */
  attach(sim: SimHandle) {
    const engine = sim.engine;
    this.setEpoch = sim.setEpoch;
    if (this.engine === engine && patched.has(engine)) return;
    if (this.engine !== engine) this.mission = null;
    this.engine = engine;
    this.resetBaseline(engine);
    if (!patched.has(engine)) {
      patched.add(engine);
      const original = engine.frame.bind(engine);
      engine.frame = (realDt: number, timeScale: number, epoch?: number): SimEvent[] => {
        const events = original(realDt, timeScale, epoch);
        try {
          this.processFrame(engine, realDt, timeScale, events);
        } catch {
          /* the campaign must never break the simulation */
        }
        return events;
      };
    }
    this.changed();
  }

  private resetBaseline(engine: Engine) {
    this.baseline = maxId(engine);
    this.maxSeen = this.baseline;
    this.lastStats = engine.stats;
    this.lastBelts = engine.belts.length;
    this.holds = emptyHolds();
    this.collisionTimes.length = 0;
  }

  // ---------- per frame ----------
  processFrame(engine: Engine, realDt: number, timeScale: number, events: SimEvent[]) {
    if (engine.stats !== this.lastStats) {
      // Something cleared the field (reseed, a base mission chip, or us). Its bodies are not the player's.
      const hadMission = this.mission !== null && !this.mission.state.done;
      this.resetBaseline(engine);
      if (hadMission) {
        this.mission = null;
        this.pushToast("info", "↩️", "Mission stopped", "The field was reset, so the campaign mission was cancelled.");
        this.changed();
      }
    }
    const dt = Math.min(0.1, Math.max(0, realDt));
    const running = timeScale > 0;
    const sim = running ? Math.min(0.28, Math.min(0.05, realDt) * timeScale) : 0;
    this.clock += dt;
    this.pollAcc += dt;
    this.commitAcc += dt;
    this.simAcc += sim;
    const stats = this.store.state.stats;
    if (running) stats.playSeconds += dt;

    // new bodies / belts = things the player added
    let added = 0;
    for (const b of engine.bodies) {
      if (b.id > this.maxSeen) {
        this.maxSeen = b.id;
        added += 1;
      }
    }
    if (engine.belts.length > this.lastBelts) added += engine.belts.length - this.lastBelts;
    this.lastBelts = engine.belts.length;
    if (added > 0) {
      stats.spawned += added;
      if (this.mission && !this.mission.state.done) this.mission.spawns += added;
    }

    for (const ev of events) this.onSimEvent(ev);

    const m = this.mission;
    if (m && !m.state.done && sim > 0) {
      try {
        evaluate(engine, m.level, m.state, sim);
      } catch {
        m.state.progress = 0;
      }
      m.elapsed += sim;
      if (m.state.done) this.finishMission();
    }

    if (this.paused === running) {
      this.paused = !running;
      this.changed();
    }

    if (this.pollAcc >= POLL) this.poll(engine);
    if (this.commitAcc >= COMMIT) {
      this.commitAcc = 0;
      this.store.commit();
    }
  }

  private onSimEvent(ev: SimEvent) {
    const stats = this.store.state.stats;
    switch (ev.type) {
      case "merge":
        stats.collisions += 1;
        this.collisionTimes.push(this.clock);
        if (this.collisionTimes.length > 64) this.collisionTimes.shift();
        this.bump("collision");
        break;
      case "nova":
        stats.novae += 1;
        this.bump("nova");
        break;
      case "supernova":
        stats.supernovae += 1;
        if (ev.remnant === "hole") stats.holes += 1;
        else stats.neutrons += 1;
        this.bump("supernova", { kind: ev.remnant });
        break;
      case "stage":
        this.bump("stage", { kind: ev.form });
        break;
    }
  }

  private bump(event: string, payload?: CampaignPayload) {
    const counts = this.store.state.counts;
    for (const key of countKeys(event, payload)) counts[key] = (counts[key] ?? 0) + 1;
  }

  /** Called for every event other modules report. */
  onReport(event: string, payload?: CampaignPayload) {
    this.store.mutate(() => this.bump(event, payload));
    this.evaluateAchievements();
    this.store.commit();
  }

  // ---------- achievements ----------
  private context(live: Live): AchievementContext {
    const s = this.store.state;
    const map = this.getMap();
    let completed = 0;
    let stars = 0;
    let threeStars = 0;
    let maxPlays = 0;
    const done: Record<string, boolean> = {};
    for (const [id, r] of Object.entries(s.missions)) {
      if (r.stars > 0) {
        completed += 1;
        stars += r.stars;
        done[id] = true;
      }
      if (r.stars === 3) threeStars += 1;
      if (r.plays > maxPlays) maxPlays = r.plays;
    }
    const chaptersDone: Record<string, boolean> = {};
    for (const view of map.chapters) {
      const p = chapterProgress(view, s.missions);
      chaptersDone[view.def.id] = p.total > 0 && p.done === p.total;
    }
    const cutoff = this.clock - 15;
    let recent = 0;
    for (const t of this.collisionTimes) if (t >= cutoff) recent += 1;
    return {
      stats: s.stats,
      counts: s.counts,
      live,
      holds: this.holds,
      collisionsRecent: recent,
      missions: { completed, stars, threeStars, maxPlays, done },
      chaptersDone,
      streak: streakOf(s.daily, dateKey(new Date(this.now()))),
      unlockedCount: Object.keys(s.achievements).length,
    };
  }

  private evaluateAchievements() {
    const fresh = newlyUnlocked(this.context(this.live), this.store.state.achievements);
    if (fresh.length === 0) return;
    const at = this.now();
    this.store.mutate((s) => {
      for (const id of fresh) s.achievements[id] = at;
    });
    for (const id of fresh) {
      const a = ACHIEVEMENT_BY_ID.get(id);
      if (a) this.pushToast("achievement", a.icon, a.title, a.desc);
    }
    this.store.commit();
    this.changed();
  }

  // ---------- polling ----------
  private poll(engine: Engine) {
    const dtSim = this.simAcc;
    this.pollAcc = 0;
    this.simAcc = 0;
    const live = liveSnapshot(engine, this.baseline);
    this.live = live;
    const stats = this.store.state.stats;
    if (live.bodies > stats.maxBodies) stats.maxBodies = live.bodies;
    if (live.bound > stats.maxBound) stats.maxBound = live.bound;
    if (live.escapeDist > stats.maxEscape) stats.maxEscape = live.escapeDist;
    if (dtSim > 0) {
      const h = this.holds;
      h.bound1 = live.bound >= 1 ? h.bound1 + dtSim : 0;
      h.bound3 = live.bound >= 3 ? h.bound3 + dtSim : 0;
      h.bound5 = live.bound >= 5 ? h.bound5 + dtSim : 0;
      h.bound10 = live.bound >= 10 ? h.bound10 + dtSim : 0;
      h.binary = live.binary ? h.binary + dtSim : 0;
    }
    this.store.mutate(() => {});
    this.evaluateAchievements();
    const expired = this.expireToasts();
    if (this.mission && !expired) this.changed();
  }

  // ---------- toasts ----------
  /** UI time is independent of engine frames: the hidden sandbox may have no RAF. */
  expireToasts(): boolean {
    const now = this.now();
    const next = this.toasts.filter((toast) => toast.until === 0 || toast.until > now);
    if (next.length === this.toasts.length) return false;
    this.toasts = next;
    this.promoteToasts(now);
    this.changed();
    return true;
  }

  /** Toasts queue up. The first few are visible; a toast's clock starts when it becomes visible. */
  private pushToast(kind: Toast["kind"], icon: string, title: string, body: string) {
    this.toasts.push({ id: this.toastId++, kind, icon, title, body, until: 0 });
    while (this.toasts.length > MAX_QUEUE) this.toasts.shift();
    this.promoteToasts();
    this.changed();
  }

  private promoteToasts(now = this.now()) {
    for (let i = 0; i < this.toasts.length && i < MAX_TOASTS; i++) {
      const t = this.toasts[i]!;
      if (t.until === 0) t.until = now + 1000 * (this.toasts.length > MAX_TOASTS ? TOAST_SECONDS_BUSY : TOAST_SECONDS);
    }
  }

  dismissToast(id: number) {
    const next = this.toasts.filter((t) => t.id !== id);
    if (next.length !== this.toasts.length) {
      this.toasts = next;
      this.promoteToasts();
      this.changed();
    }
  }

  // ---------- missions ----------
  /** Start a mission or a daily on the live engine. Returns false when the sim is not ready. */
  launch(level: Level, kind: "mission" | "daily" = "mission", dailyKey = ""): boolean {
    const sim = this.opts.getSim();
    if (sim) this.attach(sim);
    const engine = this.engine;
    if (!engine) return false;
    engine.clear();
    level.setup(engine);
    this.setEpoch(level.epoch ?? 0);
    this.resetBaseline(engine);
    const rocks = engine.bodies.reduce((n, b) => (b.kind === "rock" ? n + 1 : n), 0);
    const par = levelPar(level, { rocks });
    this.store.mutate((s) => {
      if (kind === "daily") {
        const rec = s.daily[dailyKey] ?? { done: false, stars: 0, bestTime: null, plays: 0 };
        rec.plays += 1;
        s.daily[dailyKey] = rec;
      } else {
        const rec = s.missions[level.id] ?? emptyMission();
        rec.plays += 1;
        s.missions[level.id] = rec;
      }
    });
    this.mission = { level, kind, dailyKey, state: freshMission(), elapsed: 0, spawns: 0, par, result: null };
    this.panelOpen = false;
    this.evaluateAchievements();
    this.store.commit();
    this.changed();
    this.opts.onLaunch?.();
    return true;
  }

  launchDaily(key = dateKey(new Date(this.now()))): boolean {
    return this.launch(dailyLevel(makeDaily(key)), "daily", key);
  }

  retry(): boolean {
    const m = this.mission;
    if (!m) return false;
    return this.launch(m.level, m.kind, m.dailyKey);
  }

  /** Leave the mission HUD (and the result card). The field stays as it is. */
  quitMission() {
    if (!this.mission) return;
    this.mission = null;
    this.changed();
  }

  private finishMission() {
    const m = this.mission;
    if (!m) return;
    const time = m.elapsed;
    const spawns = m.spawns;
    const rating = rate(m.par, time, spawns);
    let newBest = false;
    let firstClear = false;
    this.store.mutate((s) => {
      if (m.kind === "daily") {
        const rec = s.daily[m.dailyKey] ?? { done: false, stars: 0, bestTime: null, plays: 1 };
        firstClear = !rec.done;
        newBest = rec.bestTime === null || time < rec.bestTime;
        rec.done = true;
        rec.stars = Math.max(rec.stars, rating.stars);
        if (newBest) rec.bestTime = time;
        s.daily[m.dailyKey] = rec;
      } else {
        const rec = s.missions[m.level.id] ?? emptyMission();
        firstClear = rec.stars === 0;
        newBest = rec.bestTime === null || time < rec.bestTime;
        rec.completions += 1;
        rec.stars = Math.max(rec.stars, rating.stars);
        if (newBest) rec.bestTime = time;
        rec.bestSpawns = rec.bestSpawns === null ? spawns : Math.min(rec.bestSpawns, spawns);
        rec.firstAt = rec.firstAt || this.now();
        s.missions[m.level.id] = rec;
      }
    });
    m.result = { stars: rating.stars, fast: rating.fast, efficient: rating.efficient, time, spawns, newBest, firstClear };
    this.store.mutate(() => this.bump("mission-complete", { id: m.level.id }));
    this.evaluateAchievements();
    this.store.commit();
    this.changed();
  }

  /** Mark missions the base sim finished on its own (via its mission chips) as done. */
  syncBase(ids: string[]) {
    if (this.store.syncBase(ids) > 0) {
      this.evaluateAchievements();
      this.store.commit();
      this.changed();
    }
  }

  // ---------- UI state ----------
  openPanel(open: boolean) {
    if (this.panelOpen === open) return;
    this.panelOpen = open;
    this.changed();
  }

  openWelcome(open: boolean) {
    if (this.welcomeOpen === open) return;
    this.welcomeOpen = open;
    if (!open) this.markWelcomeSeen();
    this.changed();
  }

  /** Current achievement context (for progress bars in the trophy page). */
  achievementContext(): AchievementContext {
    return this.context(this.live);
  }

  markWelcomeSeen() {
    if (this.store.state.settings.welcomeSeen) return;
    this.store.mutate((s) => {
      s.settings.welcomeSeen = true;
    });
    this.store.commit();
  }

  /** Test/debug helper. */
  get liveState() {
    return this.live;
  }
}
