/** Behavioural regression checks: physical routes, history/context, molecular connectivity and atomic counts. */
import assert from 'node:assert/strict';
import type { LevelDefinition } from '../src/features/life-zoom/core/types';

async function main() {
  const memory = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => { memory.set(key, value); },
    removeItem: (key: string) => { memory.delete(key); },
  } });
  const { LEVEL_IDS, LEVEL_SLUGS } = await import('../src/features/life-zoom/core/ids');
  const { registerLevels, getLevel, getLevels, getNode } = await import('../src/features/life-zoom/core/registry');
  const { pathToLevel } = await import('../src/features/life-zoom/exploration/routes');
  const { useLZ } = await import('../src/features/life-zoom/core/store');
  const { useExplore, DEFAULT_CONTEXT } = await import('../src/features/life-zoom/exploration/state');
  const { ELEMENTS, MOLECULES } = await import('../src/features/life-zoom/exploration/catalog');
  const { visibleNodes, scaleForLevel } = await import('../src/features/life-zoom/exploration/selectors');
  const { moleculeGeometry } = await import('../src/features/life-zoom/levels/L12-molecules/geometry');
  const levels: LevelDefinition[] = [];
  for (const id of LEVEL_IDS) {
    const data = await import(`../src/features/life-zoom/levels/${id}-${LEVEL_SLUGS[id]}/data`);
    levels.push({ ...data.meta, nodes: data.nodes, quiz: data.quiz, Scene: () => null });
  }
  registerLevels(levels);
  for (const level of getLevels()) {
    const path = pathToLevel(getLevels(), level.id);
    assert.equal(path[0], 'L01', `${level.id} must be reachable from the world`);
    assert.equal(path.at(-1), level.id);
    for (let i = 1; i < path.length; i++) assert.ok(getLevel(path[i - 1])?.nodes.some((n) => n.zoomTo === path[i]), 'deep links use real graph edges');
  }
  const routes = {
    'L02.river': 'L11', 'L02.tree-trunk': 'L11', 'L02.herbivore': 'L11',
    'L06.nucleus': 'L11', 'L06.cell-wall': 'L12', 'L07.stroma': 'L10',
    'L09.water-molecule': 'L12', 'L10.g3p': 'L13', 'L12.oxygen': 'L13', 'L13.nucleus': 'L14',
  };
  for (const [id, to] of Object.entries(routes)) assert.equal(getNode(id)?.zoomTo, to, `physical route ${id}`);
  assert.equal(getNode('L01.photon-stream')?.zoomTo, undefined, 'photons are not made of atoms');
  assert.equal(getNode('L13.electron-cloud')?.zoomTo, undefined, 'an electron cloud does not contain a nucleus layer');
  assert.equal(getNode('L12.bond')?.zoomTo, undefined, 'a chemical bond is not a protein specimen');
  assert.equal(getNode('L11.free-electron')?.zoomTo, undefined, 'an electron is not made of atoms');
  assert.ok(getLevel('L14')!.nodes.every((n) => !n.zoomTo), 'nuclear endpoint is explicit');

  useLZ.setState({ currentLevel: 'L02', history: [], focusedNode: null, hoveredNode: null });
  useExplore.getState().seedTrail([]);
  useExplore.getState().setContext(DEFAULT_CONTEXT);
  const dive = (id: string) => useLZ.getState().zoomIntoNode(id);
  dive('L02.river');
  assert.equal(useLZ.getState().currentLevel, 'L11');
  assert.equal(useExplore.getState().material, 'water');
  dive('L11.water'); dive('L12.oxygen'); dive('L13.nucleus');
  assert.equal(useLZ.getState().currentLevel, 'L14');
  assert.equal(useExplore.getState().element, 'O');
  assert.deepEqual(useLZ.getState().history, ['L02', 'L11', 'L12', 'L13']);
  useLZ.getState().back(); useLZ.getState().back();
  assert.equal(useLZ.getState().currentLevel, 'L12');
  assert.equal(useExplore.getState().molecule, 'water');
  useLZ.getState().jumpToCrumb(0);
  assert.equal(useLZ.getState().currentLevel, 'L02');
  assert.equal(useExplore.getState().material, 'plant');
  assert.equal(useExplore.getState().contextTrail.length, 0);
  dive('L02.tree-trunk'); dive('L11.cell-wall');
  assert.equal(useExplore.getState().molecule, 'cellulose');
  useLZ.getState().jumpToCrumb(0);
  dive('L02.herbivore');
  assert.equal(useExplore.getState().material, 'animal');
  assert.ok(!visibleNodes(getLevel('L11')!, useExplore.getState()).some((n) => n.id === 'L11.cell-wall'), 'animal cells have no cellulose wall');
  assert.equal(scaleForLevel(getLevel('L11')!, { ...DEFAULT_CONTEXT, material: 'water' }).label, '≈ 5 nm');

  const expectedCounts: Record<string, Record<string, number>> = {
    water: { H: 2, O: 1 }, oxygen: { O: 2 }, nitrogen: { N: 2 }, hydrogen: { H: 2 },
    'carbon-dioxide': { C: 1, O: 2 }, glucose: { C: 6, H: 12, O: 6 },
    cellulose: { C: 6, H: 10, O: 5 }, protein: { C: 2, H: 5, N: 1, O: 2 },
    dna: { C: 10, N: 5, O: 6, P: 1 }, silica: { Si: 1, O: 4 },
  };
  for (const id of Object.keys(MOLECULES) as (keyof typeof MOLECULES)[]) {
    const model = moleculeGeometry(id);
    const counts: Record<string, number> = {};
    model.atoms.forEach((a) => {
      counts[a.el] = (counts[a.el] ?? 0) + 1;
      assert.ok(a.p.every(Number.isFinite), `${id} has finite coordinates`);
    });
    if (expectedCounts[id]) assert.deepEqual(counts, expectedCounts[id], `${id} composition`);
    const valence = model.atoms.map(() => 0);
    const connected = new Set([0]);
    for (const [a, b, order] of model.bonds) {
      assert.ok(model.atoms[a] && model.atoms[b] && a !== b, `${id} valid bond endpoints`);
      valence[a] += order; valence[b] += order;
    }
    for (let i = 0; i < model.atoms.length; i++) for (const [a, b] of model.bonds) {
      if (connected.has(a)) connected.add(b);
      if (connected.has(b)) connected.add(a);
    }
    assert.equal(connected.size, model.atoms.length, `${id} no floating unbonded atom`);
    if (['water', 'oxygen', 'nitrogen', 'hydrogen', 'carbon-dioxide', 'glucose', 'protein'].includes(id)) {
      const expectedValence: Record<string, number> = { H: 1, C: 4, N: 3, O: 2 };
      model.atoms.forEach((a, i) => assert.equal(valence[i], expectedValence[a.el], `${id} atom ${i} ${a.el} valence`));
    }
  }
  const water = moleculeGeometry('water');
  const [o, a, b] = water.atoms.map((atom) => atom.p);
  const u = a.map((v, i) => v - o[i]), v = b.map((n, i) => n - o[i]);
  const angle = Math.acos(u.reduce((sum, n, i) => sum + n * v[i], 0) / Math.hypot(...u) / Math.hypot(...v)) * 180 / Math.PI;
  assert.ok(Math.abs(angle - 104.5) < .01, 'water angle');
  for (const element of Object.values(ELEMENTS)) {
    assert.equal(element.electrons.reduce((sum, n) => sum + n, 0), element.number, `${element.symbol} neutral electron count`);
    assert.ok(element.massNumber >= element.number, `${element.symbol} neutron count nonnegative`);
  }
  assert.equal(ELEMENTS.H.massNumber - ELEMENTS.H.number, 0);
  assert.equal(ELEMENTS.O.massNumber - ELEMENTS.O.number, 8);
  assert.deepEqual(visibleNodes(getLevel('L12')!, { ...DEFAULT_CONTEXT, molecule: 'water' }).map((n) => n.id).sort(), ['L12.bond', 'L12.hydrogen', 'L12.oxygen']);
  console.log(`Exploration checks passed: ${levels.length} connected levels, physical branches + return history, 12 molecule models, 13 neutral atoms.`);
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
