'use client';
/**
 * Session 7 — the cinematic director's engine (no React). A single module-level run state drives one mission at a time:
 *
 *   beginStep()  → jump level if needed (goToLevel is allowed to jump), apply the sim script, enter the SETTLING phase
 *   tick(dt)     → settling pause → RUNNING phase (focusNode, tracer restarts, narration clock) → advance / finish
 *
 * Navigation and progress use useLZ actions; engine readiness confirms that the requested scene is actually visible.
 * Host events remain optional. Voice narration never blocks: after a step's clock ends it waits at most
 * SPEECH_GRACE_MS for a sentence that is still being spoken.
 */
import { getLevel, getNode } from '../core/registry';
import { useLZ } from '../core/store';
import { useEngine } from '../engine/state';
import type { IlmAiHost, LevelId, MissionDef, MissionStep, SimInputs } from '../core/types';
import { missionSimScripts } from './data';
import { cancelSpeech, speak } from './speech';
import { useMissionUI } from './ui';
import { SETTLE_LEVEL_MS, SETTLE_REDUCED_MS, SETTLE_SAME_MS, getMission } from './util';

export const RECAP_MODAL_ID = 'mission-recap';
const SPEECH_GRACE_MS = 4000;
const PUBLISH_EVERY_MS = 90;

interface RunState {
  phase: 'idle' | 'settling' | 'running';
  elapsed: number;
  need: number;
  grace: number;
  lastPublish: number;
  /** The level the director itself navigated to; any other level change while a mission runs is a manual navigation. */
  expectedLevel: LevelId | null;
  speechBusy: boolean;
  startedMission: string | null;
  savedSim: SimInputs | null;
  /** Where the learner was when the mission began, so finishing can put them back (breadcrumb stays tidy). */
  startCrumb: number;
  startLevel: LevelId | null;
}
export const R: RunState = {
  phase: 'idle', elapsed: 0, need: 0, grace: 0, lastPublish: 0,
  expectedLevel: null, speechBusy: false, startedMission: null, savedSim: null, startCrumb: -1, startLevel: null,
};

let host: IlmAiHost = {};
export const setHost = (h: IlmAiHost) => { host = h; };

export function currentStep(): { def: MissionDef; step: MissionStep; index: number } | null {
  const m = useLZ.getState().mission;
  if (!m) return null;
  const def = getMission(m.id);
  const step = def?.steps[m.step];
  return def && step ? { def, step, index: m.step } : null;
}

function restoreSim() {
  if (R.savedSim) {
    useLZ.getState().setSim(R.savedSim);
    R.savedSim = null;
  }
}

/** Called when `useLZ.mission` becomes null (finished, exited, or stopped by another module). */
export function onMissionGone() {
  cancelSpeech();
  R.speechBusy = false;
  restoreSim();
  R.startedMission = null;
  R.expectedLevel = null;
  R.phase = 'idle';
  const ui = useMissionUI.getState();
  ui.setPhase('idle');
  ui.setProgress(0);
  ui.setStrayed(false);
}

function startRun(def: MissionDef) {
  const lz = useLZ.getState();
  if (R.startedMission) restoreSim(); // switching missions: put the learner's sliders back before scripting again
  else { R.startCrumb = lz.history.length; R.startLevel = lz.currentLevel; } // remember the original position once
  R.startedMission = def.id;
  R.savedSim = missionSimScripts[def.id] ? { ...useLZ.getState().sim } : null;
  host.onEvent?.({ t: 'mission_start', missionId: def.id });
  const ui = useMissionUI.getState();
  ui.setPickerOpen(false);
  ui.closeRecap();
  if (lz.openModal === RECAP_MODAL_ID) lz.setOpenModal(null);
}

/** (Re)starts the current step. Safe to call repeatedly (React strict-mode double effects, "Resume", prev/next). */
export function beginStep() {
  const lz = useLZ.getState();
  const m = lz.mission;
  if (!m) return;
  const def = getMission(m.id);
  if (!def) { lz.stopMission(); return; }
  const step = def.steps[m.step];
  if (!step) { finishMission(def); return; }
  if (R.startedMission !== def.id) startRun(def);

  const ui = useMissionUI.getState();
  cancelSpeech();
  R.speechBusy = false;
  R.grace = 0;
  if (ui.strayed) { ui.setStrayed(false); if (!m.playing) lz.setMissionPlaying(true); }

  let settle = lz.reducedMotion ? SETTLE_REDUCED_MS : SETTLE_SAME_MS;
  R.expectedLevel = step.levelId;
  if (lz.currentLevel !== step.levelId && getLevel(step.levelId)) {
    lz.goToLevel(step.levelId); // direct jump — missions may visit levels the learner has not reached yet
    settle = lz.reducedMotion ? SETTLE_REDUCED_MS : SETTLE_LEVEL_MS;
  }
  const patch = missionSimScripts[def.id]?.[step.id];
  if (patch) lz.setSim(patch); // scenes react while the camera settles

  R.phase = 'settling';
  R.elapsed = 0;
  R.need = settle;
  ui.setPhase('settling');
  ui.setProgress(0);
}

function enterRunning() {
  const cur = currentStep();
  if (!cur) return;
  const { step } = cur;
  if (!getLevel(step.levelId)) { advance(); return; } // unknown level in this build: skip silently
  const lz = useLZ.getState();
  lz.focusNode(getNode(step.to) ? step.to : null);
  R.phase = 'running';
  R.elapsed = 0;
  R.need = step.durationMs;
  R.grace = 0;
  const ui = useMissionUI.getState();
  ui.setPhase('running');
  ui.setProgress(0);
  ui.bumpStep(); // tracer restarts its path; Director re-syncs speech
}

function advance() {
  const lz = useLZ.getState();
  const m = lz.mission;
  if (!m) return;
  const def = getMission(m.id);
  if (!def) return;
  R.phase = 'idle'; // guards against a second advance before React re-runs the begin effect
  lz.setMissionStep(m.step + 1); // past the end → beginStep() sees no step and finishes
}

export function finishMission(def: MissionDef) {
  const lz = useLZ.getState();
  const badgeId = `mission-${def.id}`;
  const firstBadge = !lz.progress.badges.includes(badgeId);
  lz.completeMission(def.id);
  lz.awardBadge(badgeId);
  host.onEvent?.({ t: 'mission_done', missionId: def.id });
  if (firstBadge) host.onEvent?.({ t: 'badge', badgeId });
  R.phase = 'idle';
  lz.focusNode(null);
  lz.stopMission();
  // The tour is over: return to where the learner started (the director's jumps stacked up the breadcrumb). Only if that
  // position is still intact — if they navigated around manually the crumb index may no longer match, so do nothing.
  const after = useLZ.getState();
  const crumbs = [...after.history, after.currentLevel];
  if (R.startLevel && R.startCrumb >= 0 && R.startCrumb < crumbs.length - 1 && crumbs[R.startCrumb] === R.startLevel) after.jumpToCrumb(R.startCrumb);
  onMissionGone();
  useMissionUI.getState().openRecap(def.id);
  lz.setOpenModal(RECAP_MODAL_ID);
}

export function exitMission() {
  const lz = useLZ.getState();
  R.phase = 'idle';
  lz.focusNode(null);
  lz.stopMission();
  onMissionGone();
}

/** Advance the clock by `dtMs` of wall time. Called once per animation frame by the Director. */
export function tick(dtMs: number) {
  const lz = useLZ.getState();
  const m = lz.mission;
  if (!m || !m.playing || R.phase === 'idle') return;
  if (typeof document !== 'undefined' && document.hidden) return;
  const ui = useMissionUI.getState();
  if (ui.strayed) return;
  const scene = useEngine.getState();
  if (scene.webgl === 'lost' || scene.levelError?.levelId === currentStep()?.step.levelId) {
    lz.setMissionPlaying(false);
    cancelSpeech();
    R.speechBusy = false;
    return;
  }
  if (R.phase === 'settling') {
    R.elapsed += dtMs;
    // A cold scene chunk or a slow transition can outlast the minimum settling delay.
    // Start its focus, narration and clock only after that actual scene is committed.
    if (R.elapsed >= R.need && !scene.transitioning && scene.renderedLevel === R.expectedLevel) enterRunning();
    return;
  }
  R.elapsed += dtMs * ui.speed;
  const now = performance.now();
  if (now - R.lastPublish >= PUBLISH_EVERY_MS || R.elapsed >= R.need) {
    R.lastPublish = now;
    ui.setProgress(Math.min(1, R.elapsed / Math.max(1, R.need)));
  }
  if (R.elapsed >= R.need) {
    if (R.speechBusy && R.grace < SPEECH_GRACE_MS) { R.grace += dtMs; return; } // let the sentence finish, but never forever
    advance();
  }
}

/** (Re)start or stop voice narration so it matches the current state (on/off, language, speed, pause, step). */
export function syncSpeech() {
  cancelSpeech();
  R.speechBusy = false;
  const lz = useLZ.getState();
  const ui = useMissionUI.getState();
  const cur = currentStep();
  if (!cur || !lz.mission?.playing || !ui.narrate || R.phase !== 'running' || ui.strayed || (typeof document !== 'undefined' && document.hidden)) return;
  const lang = lz.lang;
  const text = cur.step.narration[lang] || cur.step.narration.en;
  R.speechBusy = speak(text, lang, ui.speed, () => { R.speechBusy = false; });
}
