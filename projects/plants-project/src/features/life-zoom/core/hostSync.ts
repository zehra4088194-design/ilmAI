import type { IlmAiHost, LevelId, ProgressSnapshot } from './types';
import { normalizeProgress } from './stateValidation';

/** Keep slower older saves from completing after newer ones and replacing their progress. */
export function createProgressWriter(save: (progress: ProgressSnapshot) => Promise<void>) {
  let tail: Promise<void> = Promise.resolve();
  return (progress: ProgressSnapshot) => {
    tail = tail.then(() => save(progress)).catch(() => undefined);
    return tail;
  };
}

interface ProgressSource {
  /** Stable store identity, so account association survives a component remount. */
  scope: object;
  get: () => ProgressSnapshot;
  apply: (progress: ProgressSnapshot) => void;
  subscribe: (listener: (next: ProgressSnapshot, previous: ProgressSnapshot) => void) => () => void;
  resetGeneration: () => number;
}
type Account = string | null;
type Delta = {
  visitedLevels: Set<LevelId>;
  visitedNodes: Set<string>;
  badges: Set<string>;
  missionsDone: Set<string>;
  labsDone: Set<string>;
  quiz: Record<string, boolean>;
};
const stringLists = ['visitedNodes', 'badges', 'missionsDone', 'labsDone'] as const;
const emptyDelta = (): Delta => ({ visitedLevels: new Set(), visitedNodes: new Set(), badges: new Set(), missionsDone: new Set(), labsDone: new Set(), quiz: {} });

/** Reads share the write queue, including across a real unmount/remount of the same account. */
const accountTails = new Map<Account, Promise<void>>();
const sourceAccounts = new WeakMap<object, Account>();
function enqueue(account: Account, job: () => Promise<void>): Promise<void> {
  const next = (accountTails.get(account) ?? Promise.resolve()).then(job).catch(() => undefined);
  accountTails.set(account, next);
  void next.then(() => { if (accountTails.get(account) === next) accountTails.delete(account); });
  return next;
}

function remember(delta: Delta, next: ProgressSnapshot, previous: ProgressSnapshot) {
  next.visitedLevels.forEach((id) => { if (!previous.visitedLevels.includes(id)) delta.visitedLevels.add(id); });
  for (const key of stringLists) next[key].forEach((id) => { if (!previous[key].includes(id)) delta[key].add(id); });
  for (const [id, value] of Object.entries(next.quiz)) if (previous.quiz[id] !== value) delta.quiz[id] = value;
}
function reconcile(remote: ProgressSnapshot, delta: Delta): ProgressSnapshot {
  return {
    visitedLevels: [...new Set([...remote.visitedLevels, ...delta.visitedLevels])],
    visitedNodes: [...new Set([...remote.visitedNodes, ...delta.visitedNodes])],
    badges: [...new Set([...remote.badges, ...delta.badges])],
    missionsDone: [...new Set([...remote.missionsDone, ...delta.missionsDone])],
    labsDone: [...new Set([...remote.labsDone, ...delta.labsDone])],
    quiz: { ...remote.quiz, ...delta.quiz },
  };
}
function equalProgress(a: ProgressSnapshot, b: ProgressSnapshot): boolean {
  const lists = ['visitedLevels', ...stringLists] as const;
  return lists.every((key) => a[key].length === b[key].length && a[key].every((id) => (b[key] as readonly string[]).includes(id)))
    && Object.keys(a.quiz).length === Object.keys(b.quiz).length
    && Object.entries(a.quiz).every(([key, value]) => b.quiz[key] === value);
}
interface Session {
  account: Account;
  host: IlmAiHost;
  local: ProgressSnapshot;
  delta: Delta;
  resetGeneration: number;
  reset: boolean;
  dirty: boolean;
  ready: boolean;
  loading: boolean;
  loadStarted: boolean;
  loadFailed: boolean;
  retired: boolean;
}

/** One lifecycle for host loading, reconciliation and saving; callback identity is not a new account. */
export function createHostProgressCoordinator(source: ProgressSource, debounceMs = 1500) {
  let host: IlmAiHost = {};
  let session: Session | null = null;
  let running = false;
  let unsubscribe: (() => void) | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let applying = false;
  const pending = new Set<Promise<void>>();

  const track = (job: Promise<void>) => {
    pending.add(job);
    void job.then(() => pending.delete(job));
    return job;
  };
  const cancelTimer = () => { clearTimeout(timer); timer = undefined; };
  const apply = (s: Session, progress: ProgressSnapshot) => {
    if (!running || session !== s || s.retired) { s.local = progress; return; }
    applying = true;
    try { source.apply(progress); s.local = source.get(); }
    finally { applying = false; }
  };
  const saveCaptured = async (capturedHost: IlmAiHost, progress: ProgressSnapshot) => {
    const save = capturedHost.saveProgress;
    if (!save) return;
    try { await save.call(capturedHost, progress); } catch { /* Local progress remains available if the host is offline. */ }
  };
  const flushSession = (s: Session) => {
    if (!s.ready || s.loading || !s.dirty || !s.host.saveProgress) return;
    const capturedHost = s.host;
    const snapshot = normalizeProgress(s.local);
    s.dirty = false;
    track(enqueue(s.account, () => saveCaptured(capturedHost, snapshot)));
  };
  const schedule = (s: Session, restart = true) => {
    if (!running || session !== s || !s.ready || s.loading || !s.dirty || !s.host.saveProgress) return;
    if (!restart && timer !== undefined) return;
    cancelTimer();
    timer = setTimeout(() => { timer = undefined; flushSession(s); }, debounceMs);
  };
  const beginLoad = (s: Session) => {
    if (!s.host.loadProgress || s.loading) return;
    const capturedHost = s.host;
    const load = capturedHost.loadProgress!;
    s.loading = true; s.ready = false; s.loadStarted = true; s.loadFailed = false;
    if (session === s) cancelTimer();
    track(enqueue(s.account, async () => {
      // StrictMode may retire the first setup before this queued request starts.
      if (s.retired && !s.dirty) { s.loading = false; return; }
      let remote: ProgressSnapshot | null;
      try {
        const loaded = await load.call(capturedHost);
        remote = loaded == null ? null : normalizeProgress(loaded);
      } catch {
        s.loading = false; s.loadFailed = true;
        // A failed read cannot authorize replacing unknown remote progress with a partial snapshot.
        // An explicit Reset is different: the learner intentionally discarded that earlier history.
        if (!s.reset) return;
        remote = null;
      }
      const next = s.reset ? normalizeProgress(s.local) : remote ? reconcile(remote, s.delta) : normalizeProgress(s.local);
      apply(s, next);
      s.loading = false; s.ready = true;
      s.dirty = s.dirty || !equalProgress(s.local, remote ?? normalizeProgress(null));
      if (s.dirty && s.host.saveProgress) {
        const saveHost = s.host;
        const snapshot = normalizeProgress(s.local);
        s.dirty = false;
        // This save belongs to the same serial job as its read, before another mount can load it.
        await saveCaptured(saveHost, snapshot);
      }
    }));
  };
  const newSession = () => {
    const account = host.user?.id ?? null;
    const lastAccount = sourceAccounts.get(source.scope);
    if (lastAccount !== undefined && lastAccount !== account) {
      applying = true;
      try { source.apply(normalizeProgress(null)); } finally { applying = false; }
    }
    sourceAccounts.set(source.scope, account);
    const s: Session = {
      account, host, local: source.get(), delta: emptyDelta(), resetGeneration: source.resetGeneration(),
      reset: false, dirty: false, ready: !host.loadProgress, loading: false,
      loadStarted: false, loadFailed: false, retired: false,
    };
    session = s;
    if (host.loadProgress) beginLoad(s);
  };
  const retire = () => {
    cancelTimer();
    if (session) { session.retired = true; flushSession(session); }
    session = null;
  };

  return {
    setHost(next: IlmAiHost) {
      host = next;
      if (!running) return;
      const account = next.user?.id ?? null;
      if (!session || session.account !== account) { retire(); newSession(); return; }
      const previousLoad = session.host.loadProgress;
      session.host = next;
      if (next.loadProgress && (!session.loadStarted || (session.loadFailed && next.loadProgress !== previousLoad))) beginLoad(session);
      else schedule(session, false);
    },
    start() {
      if (running) return;
      running = true;
      newSession();
      unsubscribe = source.subscribe((next, previous) => {
        const s = session;
        if (applying || !s) return;
        const generation = source.resetGeneration();
        if (generation !== s.resetGeneration) { s.reset = true; s.delta = emptyDelta(); s.resetGeneration = generation; }
        remember(s.delta, next, previous);
        s.local = next; s.dirty = true;
        schedule(s);
      });
    },
    flush() { cancelTimer(); if (session) flushSession(session); },
    stop() {
      if (!running) return;
      unsubscribe?.(); unsubscribe = null;
      retire(); running = false;
    },
    /** Also used by regression tests to await pending reads and serialized writes. */
    async whenIdle() { while (pending.size) await Promise.all([...pending]); },
  };
}
