/** User-facing search coverage: all authored targets, bilingual/chemical lookup and actual module navigation. */
import assert from 'node:assert/strict';
import type { LevelDefinition } from '../src/features/life-zoom/core/types';

async function main() {
  const memory = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => memory.set(key, value),
    removeItem: (key: string) => memory.delete(key),
  } });
  const { LEVEL_IDS, LEVEL_SLUGS } = await import('../src/features/life-zoom/core/ids');
  const { registerLevels, getLevels } = await import('../src/features/life-zoom/core/registry');
  const levels: LevelDefinition[] = [];
  for (const id of LEVEL_IDS) {
    const data = await import(`../src/features/life-zoom/levels/${id}-${LEVEL_SLUGS[id]}/data`);
    levels.push({ ...data.meta, nodes: data.nodes, quiz: data.quiz, Scene: () => null });
  }
  registerLevels(levels);
  const { buildSearchIndex, normalizeSearch, searchIndex } = await import('../src/features/life-zoom/exploration/search');
  const { openSearchTarget } = await import('../src/features/life-zoom/exploration/searchActions');
  const { useMenu } = await import('../src/features/life-zoom/exploration/menuState');
  const { useModuleNavigation } = await import('../src/features/life-zoom/exploration/moduleNavigation');
  const { useLZ } = await import('../src/features/life-zoom/core/store');
  const { useLearn } = await import('../src/features/life-zoom/learning/lib/store');
  const { useEngine } = await import('../src/features/life-zoom/engine/state');
  const { rig } = await import('../src/features/life-zoom/engine/rig');
  const { useExplore } = await import('../src/features/life-zoom/exploration/state');
  const { useExp } = await import('../src/features/life-zoom/experience/store');
  const { LABS } = await import('../src/features/life-zoom/simulation/labs/catalog');
  const { missions } = await import('../src/features/life-zoom/missions/data');
  const index = buildSearchIndex(getLevels());
  assert.equal(new Set(index.map((entry) => entry.id)).size, index.length, 'result identifiers are unique');
  assert.equal(index.filter((entry) => entry.target.kind === 'level').length, 14);
  assert.equal(index.filter((entry) => entry.target.kind === 'node').length, getLevels().reduce((count, level) => count + level.nodes.length, 0));
  assert.equal(index.filter((entry) => entry.target.kind === 'lab' && entry.target.id).length, 5);
  assert.equal(index.filter((entry) => entry.target.kind === 'mission' && entry.target.id).length, 7);
  assert.equal(searchIndex(index, 'modules', 'modules').length, 30, 'plural category names include every actual module');
  assert.equal(searchIndex(index, 'models', 'models').length, 51);
  assert.equal(searchIndex(index, 'objects', 'objects').length, 178);
  for (const entry of index) {
    assert.ok(searchIndex(index, entry.title.en).some((match) => match.id === entry.id), `${entry.id} found by English name`);
    assert.ok(searchIndex(index, entry.title.ur).some((match) => match.id === entry.id), `${entry.id} found by Urdu name`);
  }
  for (const query of ['paani', 'pani', 'H2O', 'H₂O', 'water molecule']) assert.ok(searchIndex(index, query).some((entry) => entry.id === 'molecule:water'), query);
  assert.equal(searchIndex(index, 'Quiz')[0]?.id, 'learn:quiz', 'exact module name ranks first');
  assert.equal(searchIndex(index, 'Sachs')[0]?.id, 'lab:sachs', 'practical title outranks incidental descriptions');
  assert.ok(searchIndex(index, 'patta').some((entry) => entry.id === 'level:L04'));
  assert.ok(searchIndex(index, 'l5').some((entry) => entry.id === 'level:L05'));
  assert.ok(searchIndex(index, 'lughat').some((entry) => entry.id === 'learn:glossary'));
  assert.ok(searchIndex(index, 'L12.phosphorus', 'objects').some((entry) => entry.id === 'node:L12.phosphorus'));
  assert.ok(searchIndex(index, 'tajurba', 'modules').every((entry) => entry.category === 'modules'));
  assert.equal(normalizeSearch('C₆H₁₂O₆  ۱۲ ١٢'), 'c6h12o6 12 12');
  assert.equal(normalizeSearch('ماليكیول'), normalizeSearch('مالیکیول'));
  assert.equal(searchIndex(index, 'no-such-module-zzzz').length, 0);
  assert.equal(searchIndex(index, ' ').length, 0);

  rig.locked = false;
  useEngine.setState({ transitioning: false });
  useLZ.setState({ currentLevel: 'L02', openModal: null, mission: null, history: [], focusedNode: null });
  const originalSim = { ...useLZ.getState().sim };
  for (const tab of ['quiz', 'label', 'board', 'glossary', 'progress', 'badges'] as const) {
    useMenu.getState().openSection('home');
    useMenu.getState().setSearchQuery(tab);
    assert.equal(openSearchTarget({ kind: 'learn', tab }), true);
    assert.equal(useLearn.getState().tab, tab);
    assert.equal(useLZ.getState().openModal, 'learn');
    assert.equal(useMenu.getState().open, false);
    assert.equal(useMenu.getState().searchQuery, '');
    useLZ.getState().setOpenModal(null);
  }
  for (const lab of LABS) {
    assert.equal(openSearchTarget({ kind: 'lab', id: lab.id }), true);
    assert.equal(useLZ.getState().openModal, 'labs');
    assert.equal(useModuleNavigation.getState().lab?.id, lab.id);
    const request = useModuleNavigation.getState().lab!;
    useModuleNavigation.getState().requestLab(null);
    useModuleNavigation.getState().consumeLab(request.key);
    assert.equal(useModuleNavigation.getState().lab?.id, null, 'an old acknowledgement cannot discard a newer request');
    useModuleNavigation.getState().consumeLab(useModuleNavigation.getState().lab!.key);
    useLZ.getState().setOpenModal(null);
  }
  for (const tab of ['controls', 'graphs', 'compare'] as const) {
    openSearchTarget({ kind: 'simulation', tab });
    assert.equal(useMenu.getState().section, 'scene');
    assert.equal(useModuleNavigation.getState().simulation?.tab, tab);
    assert.deepEqual(useLZ.getState().sim, originalSim, 'opening a simulation workspace never changes the experiment');
  }
  for (const mission of missions) {
    openSearchTarget({ kind: 'mission', id: mission.id });
    assert.equal(useLZ.getState().mission?.id, mission.id);
    assert.equal(useMenu.getState().open, false);
    useLZ.getState().stopMission();
  }
  openSearchTarget({ kind: 'molecule', id: 'water' });
  assert.equal(useLZ.getState().currentLevel, 'L12');
  assert.equal(useExplore.getState().molecule, 'water');
  openSearchTarget({ kind: 'node', id: 'L12.phosphorus' });
  assert.equal(useLZ.getState().currentLevel, 'L13');
  assert.equal(useExplore.getState().element, 'P', 'global object lookup resolves an appropriate specimen before entry');
  useLZ.getState().goToLevel('L14');
  openSearchTarget({ kind: 'element', symbol: 'K' });
  assert.equal(useLZ.getState().currentLevel, 'L13', 'an atom result opens the atom even when leaving a nucleus');
  assert.equal(useExplore.getState().element, 'K');
  openSearchTarget({ kind: 'tour' });
  assert.equal(useExp.getState().tourOpen, true);
  useExp.getState().set({ tourOpen: false });
  openSearchTarget({ kind: 'photo' });
  assert.equal(useLZ.getState().openModal, 'exp-photo');
  useLZ.getState().setOpenModal(null);
  useMenu.getState().openSection('home');
  useMenu.getState().setSearchQuery('water');
  useEngine.setState({ transitioning: true });
  assert.equal(openSearchTarget({ kind: 'molecule', id: 'water' }), false);
  assert.equal(useMenu.getState().searchQuery, 'water', 'a blocked 3D action does not discard the search');
  assert.equal(openSearchTarget({ kind: 'learn', tab: 'glossary' }), true, 'DOM modules can open while a scene prepares');
  useEngine.setState({ transitioning: false });
  assert.equal(openSearchTarget({ kind: 'node', id: 'L12.not-real' }), false);
  console.log(`MODULE SEARCH PASS: ${index.length} indexed targets; every English/Urdu title; Roman Urdu/formula lookup; 6 learning tabs; 5 direct labs; 7 missions; simulation/context/modal navigation.`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
