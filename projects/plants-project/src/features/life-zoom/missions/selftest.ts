/** Regression checks for scene readiness, narration cancellation, scripted simulation restoration and all authored routes. */
import assert from 'node:assert/strict';
import type { AnalyticsEvent, LevelDefinition, SimInputs } from '../core/types';

async function main() {
  const memory = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => { memory.set(key, value); },
    removeItem: (key: string) => { memory.delete(key); },
  } });
  const { LEVEL_IDS, LEVEL_SLUGS } = await import('../core/ids');
  const { registerLevels, getNode } = await import('../core/registry');
  const { DEFAULT_SIM, useLZ } = await import('../core/store');
  const { useEngine } = await import('../engine/state');
  const { missions, missionSimScripts } = await import('./data');
  const { useMissionUI } = await import('./ui');
  const { buildRecap } = await import('./util');
  const { R, beginStep, exitMission, onMissionGone, setHost, tick } = await import('./runner');
  const { computeSim } = await import('../simulation/model');
  const levels: LevelDefinition[] = [];
  for (const id of LEVEL_IDS) {
    const data = await import(`../levels/${id}-${LEVEL_SLUGS[id]}/data`);
    levels.push({ ...data.meta, nodes: data.nodes, quiz: data.quiz, Scene: () => null });
  }
  registerLevels(levels);
  const events: AnalyticsEvent[] = [];
  setHost({ onEvent: (event) => events.push(event) });
  const original: SimInputs = { ...DEFAULT_SIM, plantType: 'cam', wavelengthNm: 530, co2Ppm: 810, tempC: 31, waterPct: 47, hourOfDay: 21.5, autoDayNight: true };
  const reset = () => {
    useLZ.getState().stopMission();
    onMissionGone();
    useLZ.setState({ currentLevel: 'L01', history: [], focusedNode: null, openModal: null, sim: { ...original } });
    useEngine.setState({ renderedLevel: null, transitioning: true, levelError: null, webgl: 'ok' });
    useMissionUI.setState({ speed: 1, narrate: false, strayed: false, recap: null });
  };
  let stepsChecked = 0;
  for (const def of missions) {
    reset();
    useLZ.getState().startMission(def.id);
    for (let i = 0; i < def.steps.length; i++) {
      const step = def.steps[i];
      assert.equal(useLZ.getState().mission?.step, i, `${def.id}: sequence`);
      for (const nodeId of [step.from, step.to, ...(step.highlight ?? [])].filter(Boolean) as string[]) {
        assert.ok(getNode(nodeId), `${def.id}: existing target ${nodeId}`);
        assert.equal(nodeId.split('.')[0], step.levelId, `${def.id}: target belongs to scene`);
      }
      useEngine.setState({ renderedLevel: null, transitioning: true });
      beginStep();
      tick(5000);
      assert.equal(R.phase, 'settling', `${def.id}: cold scene must not start narration clock`);
      useEngine.setState({ renderedLevel: step.levelId });
      tick(5000);
      assert.equal(R.phase, 'settling', `${def.id}: transition must finish first`);
      useEngine.setState({ transitioning: false });
      tick(0);
      assert.equal(R.phase, 'running');
      assert.equal(useLZ.getState().focusedNode, step.to);
      const scripted = missionSimScripts[def.id]?.[step.id];
      if (scripted) {
        assert.equal(useLZ.getState().sim.autoDayNight, false, 'narration time must not race around the simulated clock');
        assert.equal(useLZ.getState().sim.plantType, 'c3');
        assert.equal(useLZ.getState().sim.wavelengthNm, null);
        assert.equal(useLZ.getState().sim.co2Ppm, 420);
        assert.equal(useLZ.getState().sim.hourOfDay, scripted.hourOfDay);
        if (scripted.hourOfDay! >= 18 || scripted.hourOfDay! < 6) {
          const output = computeSim(useLZ.getState().sim);
          assert.ok(output.isNight && output.netRate < 0, 'night narration agrees with night respiration');
        }
      }
      useLZ.getState().setMissionPlaying(false);
      tick(step.durationMs * 2);
      assert.equal(R.elapsed, 0, `${def.id}: paused clock is still`);
      useLZ.getState().setMissionPlaying(true);
      tick(step.durationMs - 1);
      assert.equal(useLZ.getState().mission?.step, i, `${def.id}: no early advance`);
      tick(1);
      assert.equal(useLZ.getState().mission?.step, i + 1, `${def.id}: one advance at duration`);
      tick(step.durationMs);
      assert.equal(useLZ.getState().mission?.step, i + 1, `${def.id}: no duplicate advance before React begins next step`);
      stepsChecked++;
    }
    beginStep(); // React's next effect observes the end sentinel.
    assert.equal(useLZ.getState().mission, null);
    assert.equal(useLZ.getState().currentLevel, 'L01', `${def.id}: completion returns to starting scene`);
    assert.deepEqual(useLZ.getState().sim, original, `${def.id}: exact simulation restored immediately`);
    assert.ok(useLZ.getState().progress.missionsDone.includes(def.id));
    assert.ok(useLZ.getState().progress.badges.includes(`mission-${def.id}`));
    assert.equal(useMissionUI.getState().recap?.missionId, def.id);
    const recap = buildRecap(def, def.depth);
    assert.equal(recap.length, 3, `${def.id}: recap can be populated`);
    assert.equal(new Set(recap.map((q) => q.id)).size, 3, `${def.id}: recap questions are distinct`);
    assert.equal(events.filter((e) => e.t === 'mission_done' && e.missionId === def.id).length, 1);
  }

  reset();
  useLZ.getState().startMission('day-in-leaf');
  beginStep();
  useLZ.getState().setMissionStep(4);
  beginStep();
  assert.equal(useLZ.getState().sim.hourOfDay, 14, 'next/previous applies the selected authored conditions');
  useLZ.getState().setMissionStep(1);
  beginStep();
  assert.equal(useLZ.getState().sim.hourOfDay, 9);
  exitMission();
  assert.deepEqual(useLZ.getState().sim, original, 'exit restores user simulation before the next React effect');

  reset();
  useLZ.getState().startMission('day-in-leaf');
  beginStep();
  useLZ.getState().startMission('follow-photon');
  beginStep();
  assert.deepEqual(useLZ.getState().sim, original, 'switching away from a scripted mission restores sliders');
  useEngine.setState({ levelError: { levelId: 'L01', message: 'test scene failure' } });
  tick(5000);
  assert.equal(useLZ.getState().mission?.playing, false, 'failed scene pauses the mission');
  useEngine.setState({ levelError: null, renderedLevel: 'L01', transitioning: false });
  useLZ.getState().setMissionPlaying(true);
  tick(5000);
  assert.equal(R.phase, 'running', 'scene retry permits resume');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { hidden: true } });
  tick(5000);
  assert.equal(R.elapsed, 0, 'a hidden tab does not advance the narration clock');
  Reflect.deleteProperty(globalThis, 'document');
  useMissionUI.getState().setStrayed(true);
  const before = R.elapsed;
  tick(5000);
  assert.equal(R.elapsed, before, 'manual stray stops narration clock');
  beginStep();
  tick(5000);
  assert.equal(useMissionUI.getState().strayed, false, 'resume clears manual stray');
  useEngine.setState({ webgl: 'lost' });
  tick(50);
  assert.equal(useLZ.getState().mission?.playing, false, 'context loss pauses the mission');
  exitMission();

  // Chrome defers speech after cancel; cancelling before that deferral must prevent the utterance entirely.
  const spoken: { onend?: () => void; onerror?: () => void }[] = [];
  const voice = { lang: 'en-GB', localService: true };
  class FakeUtterance { constructor(public text: string) {} }
  const fakeSynth = { cancel: () => {}, getVoices: () => [voice], speak: (u: typeof spoken[number]) => spoken.push(u) };
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { speechSynthesis: fakeSynth, SpeechSynthesisUtterance: FakeUtterance } });
  Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', { configurable: true, value: FakeUtterance });
  const { speak, cancelSpeech } = await import('./speech');
  const delay = () => new Promise((resolve) => setTimeout(resolve, 85));
  let oldDone = 0, currentDone = 0;
  assert.equal(speak('Cancel before start.', 'en', 1, () => oldDone++), true);
  cancelSpeech();
  await delay();
  assert.equal(spoken.length, 0, 'pause/exit before deferred start must remain silent');
  speak('First narration.', 'en', 1, () => oldDone++);
  await delay();
  const stale = spoken[0];
  speak('Replacement narration.', 'en', 1, () => currentDone++);
  stale.onend?.(); stale.onerror?.();
  assert.equal(oldDone, 0, 'cancelled utterance callbacks cannot affect replacement');
  await delay();
  const current = spoken[1];
  current.onend?.(); current.onerror?.();
  assert.equal(currentDone, 1, 'current narration completes once');
  cancelSpeech();
  console.log(`Mission regression checks passed: ${missions.length} missions, ${stepsChecked} authored steps, scene readiness/recovery, pause/resume/exit, exact sim restoration, 21 recap questions and cancelled/stale speech.`);
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
