/** Focused regressions for the existing learning/experience flows. Run with node --import tsx. */
import assert from 'node:assert/strict';
import type { LevelDefinition, ProgressSnapshot } from '../core/types';

async function main() {
  const memory = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => memory.set(key, value),
    removeItem: (key: string) => memory.delete(key),
  } });
  const { LEVEL_IDS, LEVEL_SLUGS } = await import('../core/ids');
  const { registerLevels, getLevel, getNode } = await import('../core/registry');
  const { useLZ } = await import('../core/store');
  const { DEFAULT_CONTEXT, useExplore } = await import('../exploration/state');
  const { visibleNodes } = await import('../exploration/selectors');
  const { MATERIALS, MOLECULES, ELEMENTS } = await import('../exploration/catalog');
  const { useLearn, isRight, gameContextKey, examDeadline } = await import('./lib/store');
  const { getPool, byDepth, resolveDepth, pickSmart } = await import('./lib/pool');
  const { BADGES } = await import('./data/badges');
  const { boardQA } = await import('./data/board-qa');
  const { buildStats, learningBadgeCount, newlyEarned, practicedKey } = await import('./lib/stats');
  const levels: LevelDefinition[] = [];
  for (const id of LEVEL_IDS) {
    const data = await import(`../levels/${id}-${LEVEL_SLUGS[id]}/data`);
    levels.push({ ...data.meta, nodes: data.nodes, quiz: data.quiz, Scene: () => null });
  }
  registerLevels(levels);
  const empty = (): ProgressSnapshot => ({ visitedLevels: ['L02'], visitedNodes: [], quiz: {}, missionsDone: [], labsDone: [], badges: [] });
  useLZ.setState({ currentLevel: 'L02', progress: empty() });
  const pool = getPool();
  assert.ok(pool.length > 30 && LEVEL_IDS.every((id) => pool.some((q) => q.levelId === id)));
  assert.equal(resolveDepth('auto', 'advanced'), 'all');
  assert.ok(byDepth(pool, 'basic').every((q) => q.depth === 'basic'));
  const q = pool[0]!;
  useLearn.getState().startQuiz('practice', { items: [q] });
  const practice = useLearn.getState().session!;
  const correctDisplay = practice.items[0]!.perm.indexOf(q.correct);
  assert.equal(useLearn.getState().answer(99), null, 'invalid displayed options cannot change progress');
  assert.equal(useLearn.getState().answer(correctDisplay)?.correct, true, 'shuffled answers map to the authored answer');
  assert.equal(useLearn.getState().answer((correctDisplay + 1) % 4), null, 'practice counts only the first answer');
  assert.equal(useLZ.getState().progress.quiz[q.id], true);

  useLZ.setState({ progress: empty() });
  useLearn.getState().startQuiz('exam', { items: pool.slice(0, 2) });
  const beforeExpiry = useLearn.getState().session!;
  const first = beforeExpiry.items[0]!;
  useLearn.getState().answer(first.perm.indexOf(first.q.correct));
  assert.deepEqual(useLZ.getState().progress.quiz, {}, 'exam answers are not recorded before submission');
  const expired = { ...useLearn.getState().session!, startedAt: Date.now() - 121000 };
  useLearn.setState({ session: expired });
  useLearn.getState().setIdx(1);
  useLearn.getState().answer(0);
  assert.equal(useLearn.getState().session!.picks[1], null, 'late answers are refused even while the exam tab is absent');
  const submitted = useLearn.getState().finishQuiz();
  assert.deepEqual(submitted, [{ quizId: first.q.id, correct: true }]);
  assert.equal(useLearn.getState().session!.finishedAt, examDeadline(expired), 'background expiry does not extend elapsed time');
  assert.deepEqual(useLearn.getState().finishQuiz(), [], 'finishing twice cannot emit duplicate answers');
  assert.ok(isRight(first, expired.picks[0] ?? null));
  const prioritized = pickSmart(pool.slice(0, 6), { [pool[0]!.id]: false, [pool[1]!.id]: true }, 6);
  assert.equal(prioritized[0]!.id, pool[0]!.id, 'missed questions precede new and mastered questions');
  assert.equal(prioritized.at(-1)!.id, pool[1]!.id);

  let rounds = 0;
  const contexts = [
    ...Object.keys(MATERIALS).map((material) => ({ ...DEFAULT_CONTEXT, material: material as keyof typeof MATERIALS })),
    ...Object.keys(MOLECULES).map((molecule) => ({ ...DEFAULT_CONTEXT, molecule: molecule as keyof typeof MOLECULES })),
    ...Object.keys(ELEMENTS).map((element) => ({ ...DEFAULT_CONTEXT, element: element as keyof typeof ELEMENTS })),
  ];
  for (const context of contexts) {
    useExplore.getState().setContext(context);
    for (const levelId of ['L11', 'L12', 'L13', 'L14'] as const) {
      useLZ.setState({ currentLevel: levelId });
      const level = getLevel(levelId)!;
      const visible = new Set(visibleNodes(level, context).map((n) => n.id));
      const count = level.labelTargets.filter((id) => visible.has(id)).length;
      const started = useLearn.getState().startGame(levelId);
      assert.equal(started, count >= 2, `${levelId} only starts with playable visible targets`);
      if (!started) continue;
      const game = useLearn.getState().game!;
      assert.equal(game.contextKey, gameContextKey(levelId, context));
      assert.equal(game.pins.length, count);
      for (const pin of game.pins) {
        assert.ok(visible.has(pin.nodeId));
        assert.equal(pin.options.filter((id) => id === pin.nodeId).length, 1);
        assert.equal(new Set(pin.options.map((id) => getNode(id)!.label.en)).size, pin.options.length);
      }
      rounds++;
    }
  }
  useLZ.setState({ currentLevel: 'L12', progress: empty() });
  useExplore.getState().setContext({ ...DEFAULT_CONTEXT, molecule: 'water' });
  useLearn.getState().startGame('L12');
  const pin = useLearn.getState().game!.pins[0]!;
  useLearn.getState().selectPin(pin.nodeId);
  useExplore.getState().setContext({ molecule: 'nitrogen' });
  useLearn.getState().choose(pin.nodeId);
  assert.equal(useLearn.getState().game!.score, 0, 'a stale specimen cannot award label-game points');
  assert.deepEqual(useLZ.getState().progress.quiz, {});
  useExplore.getState().setContext({ molecule: 'water' });
  const wrong = pin.options.find((id) => id !== pin.nodeId)!;
  useLearn.getState().choose(wrong);
  useLearn.getState().choose(pin.nodeId);
  assert.equal(useLZ.getState().progress.quiz[`lbl:${pin.nodeId}`], false, 'retrying a missed label does not count as first-try mastery');
  assert.equal(useLearn.getState().game!.score, 4);

  const flags = ['intro-seen', 'onboarding-seen', 'grand-tour-complete', 'photo-shared'];
  const p = empty();
  p.badges = [...BADGES.slice(0, 11).map((b) => b.id), ...flags];
  assert.equal(learningBadgeCount(p.badges), 11, 'experience flags do not inflate badge totals');
  assert.equal(buildStats(p).ctx.otherBadges, 11);
  assert.ok(!newlyEarned(p, new Date(2026, 0, 1, 12)).includes('photosynthesis-pro'), 'internal flags cannot unlock the twelfth-badge achievement');
  p.badges.push(BADGES[11]!.id);
  assert.ok(newlyEarned(p, new Date(2026, 0, 1, 12)).includes('photosynthesis-pro'));
  p.quiz = { [practicedKey(boardQA[0]!.id)]: true, 'bqa:L01-unknown': true, 'lbl:L05-unknown': true };
  const stats = buildStats(p);
  assert.equal(stats.bqaPracticed, 1, 'only authored board questions count toward readiness');
  assert.equal(stats.ctx.labelCorrectByLevel.L05, 0, 'unknown labels cannot earn diagram badges');
  for (const level of levels.slice(-4)) {
    const full = empty();
    full.visitedNodes = level.nodes.map((n) => n.id);
    pool.filter((item) => item.levelId === level.id).forEach((item) => { full.quiz[item.id] = true; });
    assert.equal(buildStats(full).byId[level.id]!.readiness, 100, `${level.id} can reach full readiness without nonexistent Board Q&A`);
  }

  const documentMock = Object.assign(new EventTarget(), { visibilityState: 'visible', hidden: false });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: documentMock });
  const { WakeLock, isFullscreen } = await import('../experience/device');
  let resolveLock: ((sentinel: WakeLockSentinel) => void) | null = null;
  let requests = 0, releases = 0;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { wakeLock: { request: () => {
    requests++; return new Promise<WakeLockSentinel>((resolve) => { resolveLock = resolve; });
  } } } });
  const lock = new WakeLock();
  lock.acquire(); lock.acquire();
  assert.equal(requests, 1, 'concurrent acquire calls request only one wake lock');
  lock.release();
  assert.ok(resolveLock);
  (resolveLock as (sentinel: WakeLockSentinel) => void)({ released: false, release: async () => { releases++; } } as WakeLockSentinel);
  await Promise.resolve(); await Promise.resolve();
  assert.equal(releases, 1, 'a wake lock resolving after exit is released immediately');
  assert.equal(isFullscreen(), false);
  Object.assign(documentMock, { webkitFullscreenElement: {} });
  assert.equal(isFullscreen(), true, 'prefixed fullscreen is detected');

  const originalClearTimeout = globalThis.clearTimeout;
  const originalClearInterval = globalThis.clearInterval;
  const callbacks = new Map<number, () => void>();
  let timerId = 1;
  const setTimer = (fn: () => void) => { const id = timerId++; callbacks.set(id, fn); return id; };
  const clearTimer = (id: number) => { callbacks.delete(id); };
  const parameter = () => ({ value: 0, setValueAtTime() {}, setTargetAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
  const node = () => ({ gain: parameter(), frequency: parameter(), Q: parameter(), delayTime: parameter(), threshold: parameter(), ratio: parameter(), connect() {}, disconnect() {}, start() {}, stop() {}, buffer: null as unknown, onended: null as unknown });
  let oscillators = 0;
  class Context {
    state = 'running'; currentTime = 0; sampleRate = 512; destination = node();
    createBuffer(_channels: number, length: number, sampleRate: number) { return { duration: length / sampleRate, getChannelData: () => new Float32Array(length) }; }
    createGain = node; createBiquadFilter = node; createDelay = node; createDynamicsCompressor = node; createBufferSource = node;
    createOscillator() { oscillators++; return node(); }
    async resume() { this.state = 'running'; }
    async suspend() { this.state = 'suspended'; }
    async close() { this.state = 'closed'; }
  }
  let context: Context;
  class TrackedContext extends Context { constructor() { super(); context = this; } }
  const windowMock = Object.assign(new EventTarget(), { AudioContext: TrackedContext, setTimeout: setTimer, clearTimeout: clearTimer, setInterval: setTimer, clearInterval: clearTimer });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: windowMock });
  Object.defineProperty(globalThis, 'clearTimeout', { configurable: true, value: clearTimer });
  Object.defineProperty(globalThis, 'clearInterval', { configurable: true, value: clearTimer });
  try {
    const { AudioEngine } = await import('../experience/audio/engine');
    const audio = new AudioEngine();
    assert.equal(audio.setMuted(false), true);
    const baseline = oscillators;
    context!.state = 'suspended';
    for (let i = 0; i < 8; i++) {
      const pending = [...callbacks]; callbacks.clear();
      pending.forEach(([, run]) => run());
    }
    assert.equal(oscillators, baseline, 'suspended audio does not queue endless one-shot oscillators');
    context!.state = 'running';
    const pending = [...callbacks]; callbacks.clear(); pending.forEach(([, run]) => run());
    assert.ok(oscillators > baseline, 'ambient scheduling resumes with a running audio clock');
    audio.dispose();
    assert.equal(callbacks.size, 0, 'audio disposal clears recurring work');
    Object.assign(windowMock, { AudioContext: class { constructor() { throw new Error('audio unavailable'); } } });
    assert.equal(new AudioEngine().setMuted(false), false, 'failed AudioContext creation cannot report sound on');
  } finally {
    Object.defineProperty(globalThis, 'clearTimeout', { configurable: true, value: originalClearTimeout });
    Object.defineProperty(globalThis, 'clearInterval', { configurable: true, value: originalClearInterval });
  }
  console.log(`learning/experience tuning: OK — quiz deadlines/scoring, ${rounds} specimen label rounds, badge/readiness isolation, wake-lock and audio lifecycles`);
}

void main().catch((error) => { console.error(error); process.exitCode = 1; });
