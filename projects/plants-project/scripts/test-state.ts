/** Regressions for damaged/blocked storage, transient writes, startup context and host save ordering. */
import assert from 'node:assert/strict';
import type { IlmAiHost, LevelDefinition, ProgressSnapshot, SimInputs } from '../src/features/life-zoom/core/types';

async function main() {
  const memory = new Map<string, string>();
  let writes = 0;
  let blocked = false;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem(key: string) { if (blocked) throw new Error('Storage disabled'); return memory.get(key) ?? null; },
    setItem(key: string, value: string) { writes++; if (blocked) throw new Error('Quota exceeded'); memory.set(key, value); },
    removeItem(key: string) { if (blocked) throw new Error('Storage disabled'); memory.delete(key); },
  } });
  const { LEVEL_IDS, LEVEL_SLUGS } = await import('../src/features/life-zoom/core/ids');
  const { registerLevels, getLevel } = await import('../src/features/life-zoom/core/registry');
  const { useLZ, EMPTY_PROGRESS, DEFAULT_SIM, getProgressResetGeneration } = await import('../src/features/life-zoom/core/store');
  const { useExplore } = await import('../src/features/life-zoom/exploration/state');
  const { useView } = await import('../src/features/life-zoom/exploration/viewState');
  const { guardedStorage } = await import('../src/features/life-zoom/core/persistence');
  const { normalizeProgress, sanitizeSimPatch } = await import('../src/features/life-zoom/core/stateValidation');
  const { applyInitialView } = await import('../src/features/life-zoom/core/initialView');
  const { visibleNodes } = await import('../src/features/life-zoom/exploration/selectors');
  const { createProgressWriter, createHostProgressCoordinator } = await import('../src/features/life-zoom/core/hostSync');
  const levels: LevelDefinition[] = [];
  for (const id of LEVEL_IDS) {
    const data = await import(`../src/features/life-zoom/levels/${id}-${LEVEL_SLUGS[id]}/data`);
    levels.push({ ...data.meta, nodes: data.nodes, quiz: data.quiz, Scene: () => null });
  }
  registerLevels(levels);

  assert.deepEqual(normalizeProgress(null), EMPTY_PROGRESS);
  assert.deepEqual(normalizeProgress({ visitedLevels: ['L01', 'L01', 'L99', null], visitedNodes: ['L02.river', 'oops', 12], quiz: { valid: true, incorrect: false, broken: 'yes' }, badges: ['a', 'a', 3], missionsDone: null, labsDone: ['lab'] }, 'L02'), {
    visitedLevels: ['L01', 'L02'], visitedNodes: ['L02.river'], quiz: { valid: true, incorrect: false }, badges: ['a'], missionsDone: [], labsDone: ['lab'],
  });
  for (const raw of ['{bad json', 'null', '[]', '{"state":null,"version":1}']) {
    memory.set('lifezoom:v1', raw);
    await useLZ.persist.rehydrate();
    assert.equal(typeof useLZ.getState().focusNode, 'function');
    assert.ok(Array.isArray(useLZ.getState().progress.visitedLevels));
  }
  memory.set('lifezoom:v1', JSON.stringify({ version: 1, state: { lang: 'xx', depth: 'admin', quality: null, goToLevel: 'bad', currentLevel: 'L99', progress: { visitedLevels: ['L03'], quiz: { kept: true } } } }));
  await useLZ.persist.rehydrate();
  assert.equal(useLZ.getState().lang, 'en');
  assert.equal(useLZ.getState().depth, 'basic');
  assert.equal(useLZ.getState().quality, 'medium');
  assert.equal(typeof useLZ.getState().goToLevel, 'function');
  assert.equal(useLZ.getState().progress.quiz.kept, true);
  memory.set('life-zoom-view', JSON.stringify({ version: 0, state: { labels: 'bad', showControls: 'no', setLabels: 0 } }));
  await useView.persist.rehydrate();
  assert.equal(useView.getState().labels, 'context');
  assert.equal(useView.getState().showControls, true);
  assert.equal(typeof useView.getState().setLabels, 'function');

  // Establish the durable snapshot, then exercise the high-frequency non-durable paths.
  useLZ.getState().setLang('ur');
  const beforeTransient = writes;
  for (let i = 0; i < 100; i++) {
    useLZ.getState().hoverNode(i % 2 ? 'L02.river' : null);
    useLZ.getState().setSim({ hourOfDay: i % 24 });
  }
  assert.equal(writes, beforeTransient, 'hover/simulation frames never rewrite unchanged progress');
  useLZ.getState().recordQuiz('tuning-regression', true);
  assert.equal(writes, beforeTransient + 1, 'real progress is saved');
  useLZ.getState().recordQuiz('tuning-regression', true);
  assert.equal(writes, beforeTransient + 1, 'duplicate quiz state does not rewrite progress');
  useLZ.getState().awardBadge('test-badge');
  const afterBadge = writes;
  useLZ.getState().awardBadge('test-badge');
  assert.equal(writes, afterBadge);
  blocked = true;
  await useLZ.persist.rehydrate();
  assert.doesNotThrow(() => useLZ.getState().recordQuiz('works-without-storage', true));
  assert.equal(useLZ.getState().progress.quiz['works-without-storage'], true);
  const blockedWrite = writes;
  useLZ.getState().hoverNode('L02.river');
  useLZ.getState().setSim({ lightPct: 30 });
  assert.equal(writes, blockedWrite, 'blocked storage is not retried for transient changes');
  const storage = guardedStorage<{ n: number }>((a, b) => a.n === b.n);
  assert.equal(await storage.getItem('blocked'), null);
  assert.doesNotThrow(() => storage.removeItem?.('blocked'));
  blocked = false;

  const original = { ...DEFAULT_SIM };
  assert.equal(sanitizeSimPatch(original, { lightPct: NaN, tempC: Infinity, plantType: 'bad', autoDayNight: 'true' } as unknown as Partial<SimInputs>), original);
  assert.deepEqual(sanitizeSimPatch(original, { lightPct: -50, waterPct: 150, co2Ppm: 5000, tempC: -100, hourOfDay: 30, wavelengthNm: 900 }), { ...original, lightPct: 0, waterPct: 100, co2Ppm: 1500, tempC: 5, hourOfDay: 24, wavelengthNm: 720 });
  assert.deepEqual(original, DEFAULT_SIM, 'validation never mutates original input');

  useLZ.setState({ currentLevel: 'L02', progress: normalizeProgress(null) });
  applyInitialView('L02', null);
  assert.deepEqual(useLZ.getState().progress.visitedLevels, ['L02'], 'opening Earth does not claim the Sun was visited');
  useLZ.getState().focusNode('L03.leaf');
  assert.equal(useLZ.getState().focusedNode, null, 'another scene cannot select an invisible node');
  useLZ.getState().focusNode('L02.does-not-exist');
  assert.equal(useLZ.getState().focusedNode, null);
  useLZ.getState().focusNode('L02.river');
  assert.equal(useLZ.getState().focusedNode, 'L02.river');
  useLZ.getState().resetProgress();
  assert.deepEqual(useLZ.getState().progress.visitedLevels, ['L02']);

  for (const level of levels) {
    applyInitialView(level.id, null);
    assert.equal(useLZ.getState().currentLevel, level.id);
    assert.equal(useExplore.getState().contextTrail.length, useLZ.getState().history.length, `${level.id} context history aligns`);
    const route = [...useLZ.getState().history, level.id];
    for (let i = 1; i < route.length; i++) assert.ok(getLevel(route[i - 1])!.nodes.some((n) => n.zoomTo === route[i]), 'startup history follows existing links');
  }
  for (const id of ['L11.cell-wall', 'L11.gas', 'L12.phosphorus', 'L12.magnesium', 'L12.silicon', 'L13.neutron', 'L14.neutron']) {
    const focus = applyInitialView(null, id);
    assert.equal(focus, id, `${id} remains selectable`);
    assert.ok(visibleNodes(getLevel(useLZ.getState().currentLevel)!, useExplore.getState()).some((n) => n.id === focus), `${id} exists in selected specimen`);
  }
  assert.equal(applyInitialView(null, 'L12.calcium'), null, 'unsupported molecular atom redirects without phantom focus');
  assert.equal(useLZ.getState().currentLevel, 'L13');
  assert.equal(useExplore.getState().element, 'Ca');
  assert.equal(applyInitialView(null, 'L10.c4-bundle-sheath'), 'L10.c4-bundle-sheath');
  assert.equal(useLZ.getState().sim.plantType, 'c4', 'C4 deep link reveals its existing branch');
  assert.equal(applyInitialView(null, 'L10.cam-vacuole'), 'L10.cam-vacuole');
  assert.equal(useLZ.getState().sim.plantType, 'cam', 'CAM deep link reveals its existing branch');
  assert.equal(applyInitialView(null, 'L10.photorespiration'), 'L10.photorespiration');
  assert.equal(useLZ.getState().sim.plantType, 'c3', 'C3 deep link reveals its existing branch');
  assert.equal(applyInitialView('L02', 'L12.oxygen'), null, 'explicit level wins over mismatched node');
  assert.equal(useLZ.getState().currentLevel, 'L02');
  assert.equal(applyInitialView('invalid', 'also-invalid'), null);
  assert.equal(useLZ.getState().currentLevel, 'L02');

  const calls: string[] = [];
  const releases: (() => void)[] = [];
  const save = createProgressWriter((p) => new Promise<void>((resolve) => { calls.push(p.badges[0]); releases.push(resolve); }));
  const snapshot = (name: string): ProgressSnapshot => ({ ...normalizeProgress(null), badges: [name] });
  const first = save(snapshot('older'));
  const second = save(snapshot('newer'));
  await Promise.resolve();
  assert.deepEqual(calls, ['older'], 'newer write waits for slow older write');
  releases[0](); await first; await Promise.resolve();
  assert.deepEqual(calls, ['older', 'newer']);
  releases[1](); await second;
  let attempts = 0;
  const resilient = createProgressWriter(async () => { if (++attempts === 1) throw new Error('Offline'); });
  await resilient(snapshot('first'));
  await resilient(snapshot('second'));
  assert.equal(attempts, 2, 'a rejected host save does not stall later progress');

  const deferred = <T,>() => {
    let resolve!: (value: T) => void;
    let reject!: (reason: unknown) => void;
    const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
    return { promise, resolve, reject };
  };
  const source = {
    scope: useLZ,
    get: () => useLZ.getState().progress,
    apply: (progress: ProgressSnapshot) => useLZ.getState().applyProgress(progress),
    resetGeneration: getProgressResetGeneration,
    subscribe: (listener: (next: ProgressSnapshot, previous: ProgressSnapshot) => void) => useLZ.subscribe((s, p) => { if (s.progress !== p.progress) listener(s.progress, p.progress); }),
  };
  const begin = (host: IlmAiHost) => {
    useLZ.setState({ currentLevel: 'L02', progress: normalizeProgress(null, 'L02') });
    const coordinator = createHostProgressCoordinator(source, 60000);
    coordinator.setHost(host); coordinator.start();
    return coordinator;
  };

  // A delayed host read is a barrier: new local answers/labs override or extend the loaded snapshot.
  const loaded = deferred<ProgressSnapshot>();
  const loadEntered = deferred<void>();
  const mergedSaves: ProgressSnapshot[] = [];
  const delayed = begin({
    user: { id: 'delayed-reader', tier: 'free' },
    async loadProgress() { assert.equal(this.user?.id, 'delayed-reader'); loadEntered.resolve(); return loaded.promise; },
    async saveProgress(progress) { assert.equal(this.user?.id, 'delayed-reader', 'host method receiver is preserved'); mergedSaves.push(progress); },
  });
  await loadEntered.promise;
  useLZ.getState().recordQuiz('local-answer', true);
  useLZ.getState().recordQuiz('changed-answer', false);
  useLZ.getState().completeLab('ingenhousz');
  delayed.flush(); await Promise.resolve();
  assert.equal(mergedSaves.length, 0, 'incomplete local progress cannot save before the read settles');
  loaded.resolve(normalizeProgress({ visitedLevels: ['L01'], quiz: { 'remote-answer': true, 'changed-answer': true }, labsDone: ['sachs'] }));
  await delayed.whenIdle();
  assert.deepEqual(useLZ.getState().progress.quiz, { 'remote-answer': true, 'changed-answer': false, 'local-answer': true });
  assert.deepEqual(new Set(useLZ.getState().progress.labsDone), new Set(['sachs', 'ingenhousz']));
  assert.equal(mergedSaves.at(-1)?.quiz['local-answer'], true);
  delayed.stop(); await delayed.whenIdle();

  // A fresh inline callback must use the existing account queue, even while the old callback is saving.
  const oldWriteEntered = deferred<void>();
  const releaseOldWrite = deferred<void>();
  const writeOrder: string[] = [];
  let callbackRemote: ProgressSnapshot | null = null;
  const changing = begin({
    user: { id: 'changing-callback', tier: 'free' },
    async saveProgress(progress) {
      assert.equal(this.user?.id, 'changing-callback'); writeOrder.push('old-start'); oldWriteEntered.resolve();
      await releaseOldWrite.promise; callbackRemote = progress; writeOrder.push('old-end');
    },
  });
  useLZ.getState().recordQuiz('older', true); changing.flush(); await oldWriteEntered.promise;
  changing.setHost({
    user: { id: 'changing-callback', tier: 'free' },
    async saveProgress(progress) { assert.equal(this.user?.id, 'changing-callback'); writeOrder.push('new'); callbackRemote = progress; },
  });
  useLZ.getState().recordQuiz('newer', true); changing.flush(); await Promise.resolve();
  assert.deepEqual(writeOrder, ['old-start']);
  releaseOldWrite.resolve(); await changing.whenIdle();
  assert.deepEqual(writeOrder, ['old-start', 'old-end', 'new']);
  assert.equal((callbackRemote as ProgressSnapshot | null)?.quiz.newer, true);
  changing.stop(); await changing.whenIdle();

  const resetLoad = deferred<ProgressSnapshot>();
  const resetEntered = deferred<void>();
  const resetSaves: ProgressSnapshot[] = [];
  const resetting = begin({
    user: { id: 'reset-reader', tier: 'free' },
    async loadProgress() { resetEntered.resolve(); return resetLoad.promise; },
    async saveProgress(progress) { resetSaves.push(progress); },
  });
  await resetEntered.promise;
  useLZ.getState().recordQuiz('before-reset', true);
  useLZ.getState().resetProgress();
  useLZ.getState().recordQuiz('after-reset', true);
  resetLoad.resolve(normalizeProgress({ visitedLevels: ['L01', 'L14'], quiz: { historical: true }, labsDone: ['sachs'], badges: ['first-zoom'] }));
  await resetting.whenIdle();
  assert.deepEqual(useLZ.getState().progress.quiz, { 'after-reset': true }, 'late host load cannot undo an explicit reset');
  assert.deepEqual(useLZ.getState().progress.labsDone, []);
  assert.deepEqual(useLZ.getState().progress.visitedLevels, ['L02']);
  assert.deepEqual(resetSaves.at(-1)?.quiz, { 'after-reset': true });
  resetting.stop(); await resetting.whenIdle();

  // Switching users retires the old snapshot; its late completion may save only to its captured host.
  const accountALoad = deferred<ProgressSnapshot>();
  const accountAEntered = deferred<void>();
  const accountBSaved = deferred<void>();
  const accountSaves: { account: string; progress: ProgressSnapshot }[] = [];
  const switching = begin({
    user: { id: 'account-a', tier: 'free' },
    async loadProgress() { accountAEntered.resolve(); return accountALoad.promise; },
    async saveProgress(progress) { accountSaves.push({ account: this.user!.id, progress }); },
  });
  await accountAEntered.promise;
  useLZ.getState().recordQuiz('local-a', true);
  switching.setHost({
    user: { id: 'account-b', tier: 'free' },
    async loadProgress() { return normalizeProgress({ quiz: { 'remote-b': true } }); },
    async saveProgress(progress) { accountSaves.push({ account: this.user!.id, progress }); accountBSaved.resolve(); },
  });
  assert.deepEqual(useLZ.getState().progress.quiz, {}, 'previous account progress is not shown or saved for the new account');
  await accountBSaved.promise;
  accountALoad.resolve(normalizeProgress({ quiz: { 'remote-a': true } }));
  await switching.whenIdle();
  assert.deepEqual(useLZ.getState().progress.quiz, { 'remote-b': true }, 'retired account load cannot alter the visible account');
  assert.deepEqual(accountSaves.find((entry) => entry.account === 'account-a')?.progress.quiz, { 'remote-a': true, 'local-a': true });
  assert.deepEqual(accountSaves.find((entry) => entry.account === 'account-b')?.progress.quiz, { 'remote-b': true });
  switching.stop(); await switching.whenIdle();

  const exitLoad = deferred<ProgressSnapshot>();
  const exitEntered = deferred<void>();
  const exitSaves: ProgressSnapshot[] = [];
  const exiting = begin({
    user: { id: 'unmount-reader', tier: 'free' },
    async loadProgress() { exitEntered.resolve(); return exitLoad.promise; },
    async saveProgress(progress) { exitSaves.push(progress); },
  });
  await exitEntered.promise;
  useLZ.getState().recordQuiz('before-unmount', true); exiting.stop();
  useLZ.getState().recordQuiz('after-unmount', true);
  exitLoad.resolve(normalizeProgress({ quiz: { remote: true } }));
  await exiting.whenIdle();
  assert.equal(useLZ.getState().progress.quiz.remote, undefined, 'unmounted coordinator never applies a late read');
  assert.deepEqual(exitSaves.at(-1)?.quiz, { remote: true, 'before-unmount': true }, 'unmount saves the reconciled captured session only');

  const priorAccount = begin({ user: { id: 'remount-a', tier: 'free' } });
  useLZ.getState().recordQuiz('belongs-to-a', true); priorAccount.stop();
  const remounted = createHostProgressCoordinator(source, 60000);
  remounted.setHost({ user: { id: 'remount-b', tier: 'free' }, async loadProgress() { return null; } });
  remounted.start(); await remounted.whenIdle();
  assert.deepEqual(useLZ.getState().progress.quiz, {}, 'a new component for another account does not inherit the previous account fallback');
  remounted.stop();

  let failedReadWrites = 0;
  const failedRead = begin({
    user: { id: 'failed-reader', tier: 'free' },
    async loadProgress() { throw new Error('offline'); },
    async saveProgress() { failedReadWrites++; },
  });
  useLZ.getState().recordQuiz('kept-offline', true);
  await failedRead.whenIdle(); failedRead.flush(); await failedRead.whenIdle();
  assert.equal(useLZ.getState().progress.quiz['kept-offline'], true);
  assert.equal(failedReadWrites, 0, 'failed reads cannot overwrite unknown remote history with partial local data');
  failedRead.stop();

  let strictLoads = 0;
  const strict = begin({ user: { id: 'effect-replay', tier: 'free' }, async loadProgress() { strictLoads++; return null; } });
  strict.stop(); strict.start(); await strict.whenIdle();
  assert.equal(strictLoads, 1, 'effect replay skips a retired queued read');
  strict.stop();
  console.log('State checks passed: corrupted/blocked storage, 200 transient updates without writes, durable progress, finite simulation inputs, all 14 initial routes, contextual deep links; actual host coordinator delayed-load merge, callback queue stability, method binding, pending-load reset, account switch/remount, unmount, failed-read safety and effect replay.');
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
