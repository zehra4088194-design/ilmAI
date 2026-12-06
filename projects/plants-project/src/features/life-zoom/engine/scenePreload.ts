import type { LevelId } from '../core/types';

export interface PreloadCandidate { id: LevelId; priority: number; intent: boolean }
export interface PreloadConnection { saveData?: boolean; effectiveType?: string; downlink?: number; rtt?: number }
export interface PreloadPolicy { concurrency: number; speculative: boolean; limit: number }

/** Speculation must not compete with a foreground load, a hidden tab, or a constrained connection. */
export function scenePreloadPolicy(connection: PreloadConnection | undefined, visible: boolean, online: boolean, ready: boolean): PreloadPolicy {
  if (!visible || !online || !ready || connection?.saveData || /^(slow-2g|2g)$/.test(connection?.effectiveType ?? '')) {
    return { concurrency: 0, speculative: false, limit: 0 };
  }
  const constrained = connection?.effectiveType === '3g'
    || (Number.isFinite(connection?.downlink) && connection!.downlink! < 1.5)
    || (Number.isFinite(connection?.rtt) && connection!.rtt! >= 600);
  if (constrained) return { concurrency: 1, speculative: false, limit: 1 };
  return { concurrency: connection?.effectiveType === '4g' ? 2 : 1, speculative: true, limit: 4 };
}

/** Prefer the object being explored, then the actual return path and authored outgoing edges. */
export function planScenePreloads(level: { id: LevelId; nodes: readonly { id: string; zoomTo?: LevelId }[] } | undefined,
  history: readonly LevelId[], hovered: string | null, focused: string | null): PreloadCandidate[] {
  if (!level) return [];
  const found = new Map<LevelId, PreloadCandidate>();
  const add = (id: LevelId | undefined, priority: number, intent = false) => {
    if (!id || id === level.id) return;
    const old = found.get(id);
    if (!old || priority < old.priority) found.set(id, { id, priority, intent });
  };
  add(level.nodes.find(n => n.id === hovered)?.zoomTo, 0, true);
  add(level.nodes.find(n => n.id === focused)?.zoomTo, 1, true);
  add(history.at(-1), 5);
  level.nodes.forEach(node => add(node.zoomTo, 10));
  return [...found.values()].sort((a, b) => a.priority - b.priority);
}

interface PreloadOptions {
  load: (id: LevelId) => Promise<boolean>;
  loaded: (id: LevelId) => boolean;
  policy: () => PreloadPolicy;
  schedule: (run: () => void, intent: boolean) => () => void;
  now?: () => number;
}

/** Cancels obsolete queued work; JavaScript imports already in flight finish into the shared cache. */
export class ScenePreloadQueue {
  private candidates: PreloadCandidate[] = [];
  private active = new Set<LevelId>();
  private failedUntil = new Map<LevelId, number>();
  private cancel: (() => void) | null = null;
  private stopped = false;
  private scope: LevelId | null = null;
  private now: () => number;

  constructor(private options: PreloadOptions) { this.now = options.now ?? (() => performance.now()); }

  update(scope: LevelId, candidates: PreloadCandidate[]) {
    if (this.stopped) return;
    if (scope !== this.scope) this.failedUntil.clear();
    this.scope = scope;
    const unique = new Map<LevelId, PreloadCandidate>();
    for (const candidate of candidates) {
      const old = unique.get(candidate.id);
      if (!old || candidate.priority < old.priority) unique.set(candidate.id, candidate);
    }
    this.candidates = [...unique.values()].sort((a, b) => a.priority - b.priority);
    this.refresh();
  }

  refresh(retryFailures = false) {
    if (this.stopped) return;
    if (retryFailures) this.failedUntil.clear();
    this.cancel?.(); this.cancel = null;
    const policy = this.options.policy();
    const next = this.pending(policy)[0];
    if (!next || this.active.size >= policy.concurrency) return;
    this.cancel = this.options.schedule(() => { this.cancel = null; this.pump(); }, next.intent);
  }

  dispose() {
    this.stopped = true; this.cancel?.(); this.cancel = null; this.candidates = [];
  }

  private pending(policy: PreloadPolicy): PreloadCandidate[] {
    return this.candidates.filter(c => (policy.speculative || c.intent) && !this.options.loaded(c.id)
      && !this.active.has(c.id) && (this.failedUntil.get(c.id) ?? 0) <= this.now()).slice(0, policy.limit);
  }

  private pump() {
    if (this.stopped) return;
    const policy = this.options.policy();
    const pending = this.pending(policy);
    for (const candidate of pending) {
      if (this.active.size >= policy.concurrency) break;
      this.active.add(candidate.id);
      // Resolve through a microtask so a synchronous loader failure also releases its slot.
      Promise.resolve().then(() => {
        const current = this.options.policy();
        return this.stopped || !current.concurrency || (!current.speculative && !candidate.intent)
          || !this.candidates.some(c => c.id === candidate.id) ? false : this.options.load(candidate.id);
      }).catch(() => false).then(ok => {
        this.active.delete(candidate.id);
        if (!ok) this.failedUntil.set(candidate.id, this.now() + 30000);
        if (!this.stopped) this.refresh();
      });
    }
  }
}
