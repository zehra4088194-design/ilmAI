/** Behavioral checks for adaptive quality, speculative loading and frame-coalesced input. */
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { createElement, Suspense, type ComponentType } from 'react';
import { renderToPipeableStream } from 'react-dom/server';
import { Vector3 } from 'three';
import type { LevelId, QualityTier, SceneProps } from '../src/features/life-zoom/core/types';
import { AutoQualityGovernor, type QualitySample } from '../src/features/life-zoom/engine/autoQuality';
import { CameraKeyState, PinchZoomBatch } from '../src/features/life-zoom/engine/gestureState';
import { planScenePreloads, scenePreloadPolicy, ScenePreloadQueue, type PreloadCandidate, type PreloadPolicy } from '../src/features/life-zoom/engine/scenePreload';

const near = (a: number, b: number, message: string) => assert.ok(Math.abs(a - b) < 1e-8, `${message}: ${a} != ${b}`);
const settle = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

function qualityTrace(tier: QualityTier = 'high', ceiling: QualityTier = 'high') {
  const governor = new AutoQualityGovernor();
  const state: QualitySample = { now: 0, fps: 64, factor: 1, refreshRate: 64, tier, ceiling, automatic: true, eligible: true, scene: 'L08' };
  const changes: { tier: QualityTier; at: number }[] = [];
  const sample = (patch: Partial<QualitySample> = {}) => {
    Object.assign(state, patch);
    const next = governor.sample(state);
    if (next) { changes.push({ tier: next, at: state.now }); state.tier = next; }
    return next;
  };
  const run = (duration: number, patch: Partial<QualitySample> = {}) => {
    const until = state.now + duration;
    while (state.now < until) { state.now += 2400; sample(patch); }
  };
  sample();
  return { state, changes, sample, run };
}

function testQualityPolicy() {
  const q = qualityTrace();
  q.run(21600, { fps: 24, factor: 0 });
  assert.deepEqual(q.changes.map(c => c.tier), ['medium', 'low'], 'sustained load steps down one tier at a time');
  q.run(24000, { fps: 64, factor: 1 });
  assert.equal(q.state.tier, 'low', 'short recovery does not rebuild geometry');
  q.run(100000, { fps: 64, factor: 1 });
  assert.deepEqual(q.changes.map(c => c.tier), ['medium', 'low', 'medium', 'high'], 'long sessions recover through both tiers');
  q.run(100000, { fps: 144, refreshRate: 144, factor: 1 });
  assert.equal(q.changes.length, 4, 'no upgrade above the detected ceiling');

  const reducedDpr = qualityTrace('low');
  reducedDpr.run(90000, { fps: 64, factor: 0.7 });
  assert.equal(reducedDpr.state.tier, 'low', 'DPR must recover before geometry');
  reducedDpr.run(12000, { factor: 1 });
  reducedDpr.sample({ now: reducedDpr.state.now + 60000 });
  reducedDpr.run(12000);
  assert.equal(reducedDpr.state.tier, 'low', 'a background gap cannot count toward sustained recovery');
  reducedDpr.run(12000, { eligible: false });
  reducedDpr.run(12000, { eligible: true });
  assert.equal(reducedDpr.state.tier, 'low', 'transition/modal samples reset recovery evidence');
  reducedDpr.sample({ scene: 'L09' });
  reducedDpr.run(12000);
  assert.equal(reducedDpr.state.tier, 'low', 'changing scenes starts fresh evidence');

  const failed = qualityTrace('low');
  failed.run(48000);
  assert.equal(failed.state.tier, 'medium');
  failed.run(10000, { fps: 20, factor: 0.8 });
  assert.equal(failed.state.tier, 'low', 'a failed upgrade rolls back before DPR reaches its floor');
  const rollback = failed.changes.at(-1)!.at;
  failed.run(105600, { fps: 64, factor: 1 });
  assert.equal(failed.state.tier, 'low', 'failed recovery backs off for at least two minutes');
  failed.run(16800);
  assert.equal(failed.state.tier, 'medium');
  assert.ok(failed.changes.at(-1)!.at - rollback >= 120000);
  failed.run(10000, { fps: 20, factor: 0.8 });
  assert.equal(failed.state.tier, 'low');
  failed.run(180000, { fps: 64, factor: 1 });
  assert.equal(failed.state.tier, 'low', 'another failed recovery increases the backoff');

  const manual = qualityTrace('low');
  manual.run(240000, { automatic: false });
  assert.equal(manual.changes.length, 0, 'manual quality never recovers itself');
  const software = qualityTrace('low', 'low');
  software.run(240000);
  assert.equal(software.changes.length, 0, 'software/low device ceiling stays protected');
  const fastDisplay = qualityTrace('low');
  fastDisplay.run(100000, { fps: 80, refreshRate: 144 });
  assert.equal(fastDisplay.changes.length, 0, 'high-refresh recovery requires actual headroom');
  fastDisplay.run(48000, { fps: 110 });
  assert.equal(fastDisplay.state.tier, 'medium');
}

function queueHarness(initial: PreloadPolicy = { concurrency: 2, speculative: true, limit: 4 }) {
  let policy = initial, now = 0, nextJob = 0;
  const jobs = new Map<number, { run: () => void; intent: boolean }>();
  const calls: LevelId[] = [], ready = new Set<LevelId>(), loads = new Map<LevelId, ReturnType<typeof deferred<boolean>>>();
  const queue = new ScenePreloadQueue({
    policy: () => policy, now: () => now, loaded: id => ready.has(id),
    schedule: (run, intent) => { const id = ++nextJob; jobs.set(id, { run, intent }); return () => { jobs.delete(id); }; },
    load: id => { calls.push(id); const pending = deferred<boolean>(); loads.set(id, pending); return pending.promise.then(ok => { if (ok) ready.add(id); return ok; }); },
  });
  const flush = async () => { const first = jobs.entries().next().value; if (first) { jobs.delete(first[0]); first[1].run(); } await settle(); };
  const finish = async (id: LevelId, ok = true) => { loads.get(id)!.resolve(ok); await settle(); };
  return { queue, calls, ready, jobs, loads, flush, finish, policy: (value: PreloadPolicy) => { policy = value; queue.refresh(); }, time: (value: number) => { now = value; } };
}
const candidate = (id: LevelId, priority = 10, intent = false): PreloadCandidate => ({ id, priority, intent });

async function testPreloadQueue() {
  assert.deepEqual(scenePreloadPolicy({ effectiveType: '4g' }, true, true, true), { concurrency: 2, speculative: true, limit: 4 });
  for (const connection of [{ saveData: true }, { effectiveType: '2g' }, { effectiveType: 'slow-2g' }]) {
    assert.equal(scenePreloadPolicy(connection, true, true, true).concurrency, 0);
  }
  for (const flags of [[false, true, true], [true, false, true], [true, true, false]]) {
    assert.equal(scenePreloadPolicy(undefined, ...flags as [boolean, boolean, boolean]).concurrency, 0);
  }
  for (const connection of [{ effectiveType: '3g' }, { downlink: 0.8 }, { rtt: 800 }]) {
    assert.deepEqual(scenePreloadPolicy(connection, true, true, true), { concurrency: 1, speculative: false, limit: 1 });
  }
  assert.equal(scenePreloadPolicy(undefined, true, true, true).concurrency, 1, 'unknown connections are conservative');
  const plan = planScenePreloads({ id: 'L04', nodes: [{ id: 'L04.stoma', zoomTo: 'L05' }, { id: 'L04.cell', zoomTo: 'L06' }, { id: 'L04.other', zoomTo: 'L06' }] }, ['L02', 'L03'], 'L04.cell', 'L04.stoma');
  assert.deepEqual(plan.map(p => p.id), ['L06', 'L05', 'L03']);
  assert.ok(plan[0].intent && plan[1].intent);

  const h = queueHarness();
  h.queue.update('L04', [candidate('L05'), candidate('L06'), candidate('L07'), candidate('L08')]);
  h.queue.update('L04', [candidate('L07', 0, true), candidate('L05'), candidate('L06'), candidate('L08')]);
  assert.equal(h.jobs.size, 1, 'new intent cancels the old idle callback');
  assert.equal([...h.jobs.values()][0].intent, true);
  await h.flush();
  assert.deepEqual(h.calls, ['L07', 'L05'], 'highest-priority requests fill only two slots');
  h.queue.update('L12', [candidate('L13', 0, true), candidate('L14')]);
  await h.finish('L07'); await h.flush();
  assert.deepEqual(h.calls, ['L07', 'L05', 'L13'], 'obsolete queued destinations never start');
  h.policy({ concurrency: 0, speculative: false, limit: 0 });
  await h.finish('L05'); await h.finish('L13'); await h.flush();
  assert.equal(h.calls.length, 3, 'hidden/offline/foreground-load state pauses queued work');
  h.policy({ concurrency: 1, speculative: true, limit: 4 }); await h.flush();
  assert.equal(h.calls.at(-1), 'L14');
  h.queue.dispose(); await h.finish('L14'); await h.flush();
  assert.equal(h.jobs.size, 0, 'settling in-flight imports cannot revive a disposed queue');

  const cancelled = queueHarness();
  cancelled.queue.update('L02', [candidate('L03')]); cancelled.queue.dispose(); await cancelled.flush();
  assert.equal(cancelled.calls.length, 0);
  const microtask = queueHarness();
  microtask.queue.update('L02', [candidate('L03')]);
  const job = [...microtask.jobs.values()][0]; job.run(); microtask.queue.dispose(); await settle();
  assert.equal(microtask.calls.length, 0, 'dispose before the loader microtask also cancels that queued start');

  const weak = queueHarness({ concurrency: 1, speculative: false, limit: 1 });
  weak.queue.update('L02', [candidate('L03'), candidate('L11', 0, true)]); await weak.flush();
  assert.deepEqual(weak.calls, ['L11']);
  await weak.finish('L11'); await weak.flush(); assert.equal(weak.calls.length, 1);
  weak.queue.dispose();

  const retry = queueHarness();
  retry.queue.update('L02', [candidate('L03')]); await retry.flush();
  retry.loads.get('L03')!.reject(new Error('temporary background failure')); await settle();
  retry.queue.refresh(); await retry.flush(); assert.equal(retry.calls.length, 1, 'a rejected speculative load cannot spin');
  retry.time(31000); retry.queue.refresh(); await retry.flush();
  assert.equal(retry.calls.length, 2); await retry.finish('L03'); retry.queue.dispose();
}

function renderScene(Scene: ComponentType<SceneProps>): Promise<{ html: string; errors: unknown[] }> {
  return new Promise((resolve, reject) => {
    const errors: unknown[] = [], out = new PassThrough(); let html = '';
    out.setEncoding('utf8'); out.on('data', chunk => { html += chunk; }); out.on('error', reject);
    out.on('end', () => resolve({ html, errors }));
    const stream = renderToPipeableStream(createElement(Suspense, { fallback: createElement('span', null, 'loading') }, createElement(Scene, { quality: 'low' })), {
      onError(error) { errors.push(error); }, onAllReady() { stream.pipe(out); },
    });
  });
}

async function testSharedSceneLoads() {
  const { lazyScene, preloadScene, isScenePreloaded, retryScene } = await import('../src/features/life-zoom/levels/lazyScene');
  const module = { default: () => createElement('span', null, 'loaded-scene') };
  let attempts = 0;
  const loading = deferred<typeof module>();
  const Scene = lazyScene('L14', () => { attempts++; return loading.promise; });
  const first = preloadScene('L14'), second = preloadScene('L14');
  await settle(); assert.equal(attempts, 1);
  const demand = renderScene(Scene);
  loading.resolve(module);
  assert.ok(await first && await second); const rendered = await demand;
  assert.equal(rendered.errors.length, 0); assert.ok(rendered.html.includes('loaded-scene'));
  assert.equal(attempts, 1, 'prefetch and actual render share one load');
  await preloadScene('L14'); assert.equal(attempts, 1); assert.equal(isScenePreloaded('L14'), true);

  let failures = 0;
  const Retry = lazyScene('L13', async () => { if (++failures === 1) throw new Error('prefetch failed'); return module; });
  assert.equal(await preloadScene('L13'), false);
  assert.equal((await renderScene(Retry)).errors.length, 0, 'failed prefetch cannot poison later demand rendering');
  assert.equal(failures, 2);

  const old = deferred<typeof module>(), current = deferred<typeof module>(); let generation = 0;
  lazyScene('L11', () => (++generation === 1 ? old : current).promise);
  const retired = preloadScene('L11'); await settle(); retryScene('L11');
  const live = preloadScene('L11'); await settle(); old.resolve(module); await retired;
  assert.equal(isScenePreloaded('L11'), false, 'a retired load cannot mark the replacement ready');
  current.resolve(module); await live; assert.equal(isScenePreloaded('L11'), true);

  let foreground = 0;
  const Demand = lazyScene('L12', async () => { foreground++; return module; });
  assert.equal((await renderScene(Demand)).errors.length, 0);
  assert.equal(foreground, 1, 'a foreground scene needs no preload scheduler permission');
}

async function testInputAndStoreProtection() {
  const memory = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => memory.set(key, value), removeItem: (key: string) => memory.delete(key),
  } });
  const { useLZ } = await import('../src/features/life-zoom/core/store');
  const { useEngine } = await import('../src/features/life-zoom/engine/state');
  const { startQualitySync, mountedAt, chooseQuality, sampleAutoQuality } = await import('../src/features/life-zoom/engine/quality');
  const stopQuality = startQualitySync({ supported: true, tier: 'high', gpu: 'test-only' });
  mountedAt.t = performance.now() - 2000;
  for (let now = 0; now <= 21600; now += 2400) sampleAutoQuality({ now, fps: 20, factor: 0, refreshRate: 64, eligible: true });
  assert.equal(useLZ.getState().quality, 'low');
  assert.equal(useEngine.getState().qualityMode, 'auto', 'automatic writes remain automatic');
  chooseQuality('medium');
  for (let now = 24000; now <= 240000; now += 2400) sampleAutoQuality({ now, fps: 144, factor: 1, refreshRate: 144, eligible: true });
  assert.equal(useLZ.getState().quality, 'medium'); assert.equal(useEngine.getState().qualityMode, 'manual');
  chooseQuality('auto');
  useLZ.getState().setQuality('low');
  assert.equal(useEngine.getState().qualityMode, 'manual', 'an external quality choice remains authoritative');
  stopQuality();

  const keys = new CameraKeyState();
  keys.press('w', false); keys.press('ArrowUp', true); keys.release('ArrowUp', true);
  assert.equal(keys.value().nudgePanY, 1, 'releasing one pan key retains the other held key');
  keys.clear(); keys.press('a', false); keys.press('d', false);
  assert.equal(keys.value().nudgePanX, 0); keys.release('d', false);
  assert.equal(keys.value().nudgePanX, -1, 'opposite held key resumes after release');
  keys.clear(); keys.press('ArrowLeft', false); keys.press('Shift', true);
  assert.equal(keys.value().nudgePanX, -1); assert.equal(keys.value().nudgeAz, 0);
  keys.release('Shift', false); assert.equal(keys.value().nudgeAz, -1); assert.equal(keys.value().nudgePanX, 0);
  keys.clear(); assert.deepEqual(Object.values(keys.value()), [0, 0, 0, 0]);

  const pinch = new PinchZoomBatch();
  const { rig, applyZoom, tickRig, registerFrameInput, clearPointerAnchor, clearPush } = await import('../src/features/life-zoom/engine/rig');
  useLZ.setState({ currentLevel: 'L12', focusedNode: null, hoveredNode: null, openModal: null });
  rig.locked = false; rig.goalDist = 9; rig.curDist = 9; rig.maxDist = 48; rig.goalTarget.set(0, 0, 0);
  clearPointerAnchor(); clearPush(); let picks = 0;
  rig.pick = (x, y) => { picks++; return { point: new Vector3((x - 100) / 100, (100 - y) / 100, 0), nodeId: null, hit: false }; };
  const off = registerFrameInput(() => { const sample = pinch.take(); if (sample) applyZoom(sample.delta, sample.point); });
  pinch.start(100); pinch.update(110, { x: 95, y: 100 }); pinch.update(120, { x: 100, y: 100 });
  near(rig.goalDist, 9, 'events coalesce before the camera frame');
  tickRig(1 / 60);
  near(rig.goalDist, 7.5, 'pinch keeps the exact combined distance ratio');
  near(rig.goalTarget.length(), 0, 'sequential finger reports do not drift the final midpoint');
  assert.equal(picks, 1, 'one physical-anchor query per coalesced frame');
  tickRig(1 / 60); near(rig.goalDist, 7.5, 'no duplicate pinch on another frame');
  pinch.update(140, { x: 100, y: 100 }); pinch.clear(); tickRig(1 / 60);
  near(rig.goalDist, 7.5, 'cancel discards an unapplied gesture');
  pinch.start(100); pinch.update(200, { x: 100, y: 100 }); off(); tickRig(1 / 60);
  near(rig.goalDist, 7.5, 'unmounted input cannot run on a later frame');
  rig.pick = null;
}

async function main() {
  testQualityPolicy(); await testPreloadQueue(); await testSharedSceneLoads(); await testInputAndStoreProtection();
  console.log('Engine polish passed: sustained auto recovery/rollback/ceiling/manual guards; prioritized data-aware cancellable preload queue and shared demand cache; exact frame-coalesced pinch anchors and held-key continuity.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
