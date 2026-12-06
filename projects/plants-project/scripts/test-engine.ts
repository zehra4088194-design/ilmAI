/** Focused regressions for defects found during the existing-engine/scene tuning pass. */
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { createElement, Suspense, type ComponentType } from 'react';
import { renderToPipeableStream } from 'react-dom/server';
import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, Plane, Raycaster, SphereGeometry, Vector2, Vector3 } from 'three';
import type { LevelDefinition, SceneProps } from '../src/features/life-zoom/core/types';

const near = (actual: number, expected: number, label: string) => assert.ok(Math.abs(actual - expected) < 1e-5, `${label}: ${actual} != ${expected}`);
const nearVector = (actual: Vector3, expected: Vector3, label: string) => near(actual.distanceTo(expected), 0, label);

function renderLazy(Scene: ComponentType<SceneProps>): Promise<{ html: string; errors: unknown[] }> {
  return new Promise((resolve, reject) => {
    const errors: unknown[] = [];
    const out = new PassThrough();
    let html = '';
    out.setEncoding('utf8');
    out.on('data', (chunk) => { html += chunk; });
    out.on('end', () => resolve({ html, errors }));
    out.on('error', reject);
    const stream = renderToPipeableStream(createElement(Suspense, { fallback: createElement('span', null, 'loading') }, createElement(Scene, { quality: 'low' })), {
      onError(error) { errors.push(error); },
      onAllReady() { stream.pipe(out); },
    });
  });
}

async function main() {
  const memory = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => { memory.set(key, value); },
    removeItem: (key: string) => { memory.delete(key); },
  } });
  const { LEVEL_IDS, LEVEL_SLUGS } = await import('../src/features/life-zoom/core/ids');
  const { registerLevels, getLevel, getNode } = await import('../src/features/life-zoom/core/registry');
  const { useLZ } = await import('../src/features/life-zoom/core/store');
  const { useExplore, DEFAULT_CONTEXT } = await import('../src/features/life-zoom/exploration/state');
  const { resolveNodeView, visibleNodes } = await import('../src/features/life-zoom/exploration/selectors');
  const { contextForNode } = await import('../src/features/life-zoom/exploration/routes');
  const { exploreNode } = await import('../src/features/life-zoom/exploration/navigation');
  const levels: LevelDefinition[] = [];
  for (const id of LEVEL_IDS) {
    const data = await import(`../src/features/life-zoom/levels/${id}-${LEVEL_SLUGS[id]}/data`);
    levels.push({ ...data.meta, nodes: data.nodes, quiz: data.quiz, Scene: () => null });
  }
  registerLevels(levels);

  // Every named material/atom reveal must land on a scene that contains that target.
  const base = { ...DEFAULT_CONTEXT, material: 'water' as const, molecule: 'water' as const };
  for (const id of ['L10', 'L11', 'L12', 'L13', 'L14'] as const) {
    for (const node of getLevel(id)!.nodes) {
      const view = resolveNodeView(node.id, { ...base, element: 'H' });
      assert.ok(view, `${node.id} resolves`);
      if (view.focusedNode) assert.ok(visibleNodes(getLevel(view.levelId)!, { ...base, element: 'H', ...view.context }, view.plantType).some((n) => n.id === view.focusedNode), `${node.id} must be present`);
      else assert.equal(view.levelId, 'L13', `${node.id} opens its atomic reference`);
    }
  }
  assert.equal(resolveNodeView('L12.carbon', { ...base, molecule: 'chlorophyll' })?.context.molecule, undefined, 'keep an existing visible specimen');
  assert.deepEqual(resolveNodeView('L12.calcium', base)?.context.element, 'Ca');
  assert.equal(resolveNodeView('L12.calcium', base)?.focusedNode, null, 'no obsolete molecular focus in atom scene');
  assert.equal(resolveNodeView('L10.cam-vacuole', base)?.plantType, 'cam');
  assert.equal(resolveNodeView('L10.c4-bundle-sheath', base)?.plantType, 'c4');
  assert.equal(resolveNodeView('L99.missing', base), undefined);
  assert.equal(contextForNode(getNode('L11.gas')!).molecule, 'nitrogen', 'air gas target cannot retain an unrelated glucose molecule');

  const { rig, rememberView, savedView, returnVisitIndex, nodeFocusFromScene, setLevelOverview, resetView, moveToView } = await import('../src/features/life-zoom/engine/rig');
  rig.locked = false;
  useLZ.setState({ currentLevel: 'L02', history: [], focusedNode: null });
  useExplore.getState().seedTrail([]);
  useExplore.getState().setContext({ ...base, molecule: 'glucose', sourceLabel: { en: 'Old river', ur: 'دریا' } });
  exploreNode('L11.gas');
  assert.equal(useLZ.getState().currentLevel, 'L12');
  assert.equal(useExplore.getState().molecule, 'nitrogen');
  assert.equal(useExplore.getState().sourceLabel, null, 'global search clears unrelated specimen provenance');
  useLZ.getState().back();
  assert.equal(useExplore.getState().molecule, 'glucose', 'global search still preserves the outgoing visit');

  // Repeated levels are distinct visits. Back can move inward in physical scale.
  rig.cameraPosition = new Vector3(2, 3, 12);
  rig.controlsTarget = new Vector3(1, 2, 3);
  rememberView('L11', 1);
  const first = savedView('L11', 1)!;
  rig.cameraPosition.set(7, 8, 14); rig.controlsTarget.set(-1, 0, 2);
  rememberView('L11', 3);
  assert.notDeepEqual(savedView('L11', 1)?.position.toArray(), savedView('L11', 3)?.position.toArray());
  assert.equal(returnVisitIndex({ history: ['L01', 'L11', 'L12'] }, { currentLevel: 'L11', history: ['L01'] }), 1);
  assert.equal(returnVisitIndex({ history: ['L01'] }, { currentLevel: 'L12', history: ['L01', 'L11'] }), null);
  assert.equal(returnVisitIndex({ history: ['L01', 'L11', 'L12'] }, { currentLevel: 'L11', history: ['L02'] }), null);
  const { tr, beginTransition, arrive } = await import('../src/features/life-zoom/engine/transition');
  tr.phase = 'idle'; tr.camera = new PerspectiveCamera();
  beginTransition({ from: 'L12', to: 'L11', fromVisit: 4, restoreVisit: 1, dir: 'in', reduced: true, low: true, lastFocus: null });
  arrive();
  nearVector(tr.camera.position, first.position, 'Back restores the first visit even with inward direction');
  nearVector(rig.goalTarget, first.target, 'Back restores the first specimen pivot');
  rig.locked = false; tr.phase = 'idle';
  rememberView('L11', 1);
  assert.equal(savedView('L11', 3), undefined, 'a new forward branch drops abandoned future camera slots');

  // Existing wide-scene presets and reset use the same camera controller.
  const overview = setLevelOverview('L09', new Vector3(0, 3, 50));
  useLZ.setState({ currentLevel: 'L09', focusedNode: null });
  resetView();
  near(rig.goalDist, overview.distance, 'wide-scene reset distance');
  const preset = { position: new Vector3(6, 4, 12), target: new Vector3(4, 3, 1), distance: Math.sqrt(126) };
  moveToView(preset);
  nearVector(rig.goalTarget, preset.target, 'preset changes the shared target');
  nearVector(rig.goalDirection, preset.position.clone().sub(preset.target).normalize(), 'preset changes the shared direction');

  // L12's whole rendered specimen must fit above the existing hint/dock, including border atoms.
  const { moleculeGeometry } = await import('../src/features/life-zoom/levels/L12-molecules/geometry');
  const { moleculeAtomRadius, moleculeOverview, moleculeViewRect } = await import('../src/features/life-zoom/levels/L12-molecules/overview');
  const { MOLECULES } = await import('../src/features/life-zoom/exploration/catalog');
  const unitSphere = new SphereGeometry(1, 24, 16).getAttribute('position');
  const fitCamera = new PerspectiveCamera(50, 1, 0.01, 220), border = new Vector3();
  for (const [width, height] of [[1440, 900], [1200, 800], [320, 740], [390, 844], [740, 390], [844, 390]]) {
    const rect = moleculeViewRect(width, height);
    fitCamera.aspect = width / height; fitCamera.updateProjectionMatrix();
    for (const id of Object.keys(MOLECULES) as (keyof typeof MOLECULES)[]) {
      const model = moleculeGeometry(id), view = moleculeOverview(model, width, height, 50);
      fitCamera.position.copy(view.position); fitCamera.lookAt(view.target); fitCamera.updateMatrixWorld();
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const atom of model.atoms) {
        const radius = moleculeAtomRadius(atom.el, model.atoms.length > 18) * 1.12 * 1.05;
        for (const float of [-0.035, 0.035]) for (let i = 0; i < unitSphere.count; i++) {
          border.fromBufferAttribute(unitSphere, i).multiplyScalar(radius);
          border.x += atom.p[0]; border.y += atom.p[1] + float; border.z += atom.p[2];
          border.project(fitCamera);
          const x = (border.x + 1) * width / 2, y = (1 - border.y) * height / 2;
          minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
        }
      }
      assert.ok(minX >= rect.left - 0.001 && maxX <= rect.right + 0.001 && minY >= rect.top - 0.001 && maxY <= rect.bottom + 0.001,
        `${id} overview at ${width}×${height} contains every atom/glow/hover/float border: ${[minX, maxX, minY, maxY].map(n => n.toFixed(2))}`);
    }
  }
  const waterHome = moleculeOverview(moleculeGeometry('water'), 1440, 900, 50);
  assert.equal(waterHome.distance, 9, 'desktop water retains existing zoom and gesture baseline');
  nearVector(waterHome.target, new Vector3(), 'already fitting specimen keeps its original center');
  const dnaPortrait = moleculeOverview(moleculeGeometry('dna'), 320, 740, 50);
  assert.ok(dnaPortrait.distance > 9, 'portrait DNA requires a wider overview');
  const dnaLandscape = moleculeOverview(moleculeGeometry('dna'), 740, 390, 50);
  assert.ok(dnaLandscape.target.y < 0, 'short landscape keeps the molecule above the hint/dock');
  setLevelOverview('L12', dnaPortrait.position, dnaPortrait.target);
  useLZ.setState({ currentLevel: 'L12', focusedNode: null }); resetView();
  near(rig.goalDist, dnaPortrait.distance, 'Reset uses the current molecular overview');
  nearVector(rig.goalTarget, dnaPortrait.target, 'Reset uses the fitted specimen target');

  // Focus must measure actual transformed geometry, excluding nested different nodes and selection halos.
  const scene = new Group(), parent = new Group(), target = new Group();
  scene.add(parent); parent.add(target); parent.position.set(5, -2, 1); parent.scale.setScalar(0.3); parent.rotation.z = 0.5;
  target.userData.lzNodeId = 'L02.tree-trunk';
  const geometry = new BoxGeometry(2, 4, 2); geometry.translate(1, 2, 0);
  target.add(new Mesh(geometry, new MeshBasicMaterial()));
  const halo = new Mesh(new BoxGeometry(1000, 1000, 1000), new MeshBasicMaterial()); halo.userData.lzFx = true; target.add(halo);
  const child = new Group(); child.userData.lzNodeId = 'L02.river'; child.add(new Mesh(new BoxGeometry(500, 500, 500), new MeshBasicMaterial())); target.add(child);
  const located = nodeFocusFromScene(scene, 'L02.tree-trunk')!;
  nearVector(located.point, target.localToWorld(new Vector3(1, 2, 0)), 'world-space focus'); near(located.scale, 0.3, 'Fit scale');
  const positions = geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) positions.setX(i, positions.getX(i) + 4);
  nearVector(nodeFocusFromScene(scene, 'L02.tree-trunk')!.point, target.localToWorld(new Vector3(5, 2, 0)), 'morph updates cached focus bounds');
  const instancedGroup = new Group(); instancedGroup.userData.lzNodeId = 'L03.root-hairs';
  // Use an existing registered node ID independently of its authored position.
  instancedGroup.userData.lzNodeId = 'L02.river'; scene.add(instancedGroup);
  const instances = new InstancedMesh(new BoxGeometry(2, 2, 2), new MeshBasicMaterial(), 2);
  instances.setMatrixAt(0, new Matrix4().makeTranslation(20, 0, 0)); instances.setMatrixAt(1, new Matrix4().makeTranslation(24, 0, 0));
  instancedGroup.add(instances); child.visible = false;
  nearVector(nodeFocusFromScene(scene, 'L02.river')!.point, new Vector3(22, 0, 0), 'instance focus follows instance transforms');

  // A nucleon glyph must project onto its own visible sphere, including after orbit/hover transforms.
  const { NUCLEON_RADIUS, placeNucleonGlyph } = await import('../src/features/life-zoom/levels/L14-nucleus/glyph');
  const { nucleusPositions } = await import('../src/features/life-zoom/levels/deepShared');
  const glyphCamera = new PerspectiveCamera(50, 1.5, 0.01, 100);
  const glyphRay = new Raycaster(), pickRay = new Raycaster(), projectedGlyph = new Vector3(), screenGlyph = new Vector2();
  const glyphMaterial = new MeshBasicMaterial();
  for (const segments of [14, 22, 32]) {
    const glyphGeometry = new SphereGeometry(NUCLEON_RADIUS, segments, segments);
    for (const count of [1, 16, 56]) {
      const nucleus = new Group();
      const sites = nucleusPositions(count, 0.78);
      const nucleons = sites.map((point, index) => {
        const unit = new Group(), label = new Group(), mesh = new Mesh(glyphGeometry, glyphMaterial);
        unit.position.set(...point); unit.add(mesh, label); nucleus.add(unit);
        return { unit, label, mesh, labelled: count < 18 || index >= count - 2 };
      });
      let seen = 0, hidden = 0;
      // Keep the pointer checks off exact UV seams, where triangle-edge roundoff can miss a sphere.
      for (const eye of [[0, 1.5, 9], [9, 1.2, 0.5], [-9, 1.2, -0.5], [0.3, 1.5, -9], [0.3, 9, 1]]) {
        glyphCamera.position.set(...eye as [number, number, number]); glyphCamera.lookAt(0, 0, 0); glyphCamera.updateMatrixWorld();
        for (const { label, mesh, labelled } of nucleons) {
          if (!labelled) continue;
          if (!placeNucleonGlyph(label, glyphCamera, nucleus, glyphRay)) { hidden++; continue; }
          seen++;
          label.getWorldPosition(projectedGlyph).project(glyphCamera);
          pickRay.setFromCamera(screenGlyph.set(projectedGlyph.x, projectedGlyph.y), glyphCamera);
          assert.equal(pickRay.intersectObject(nucleus, true)[0]?.object.id, mesh.id, `${count}-nucleon glyph identifies its frontmost sphere at tier ${segments}`);
        }
      }
      assert.ok(seen > 0, `${count}-nucleon labels are not all suppressed`);
      if (count > 1) assert.ok(hidden > 0, 'rear nucleon labels are occluded');
      if (count === 1) {
        // Float/parent rotation and the existing hover scale must not push the glyph inside its sphere.
        nucleus.position.set(2, -1, 3); nucleus.rotation.set(0.4, 0.7, -0.2); nucleus.scale.setScalar(0.6);
        const { unit, label, mesh } = nucleons[0]; unit.scale.setScalar(1.08);
        glyphCamera.position.copy(nucleus.localToWorld(new Vector3(4, 2, -7)));
        glyphCamera.lookAt(unit.getWorldPosition(new Vector3())); glyphCamera.updateMatrixWorld();
        assert.equal(placeNucleonGlyph(label, glyphCamera, nucleus, glyphRay), true, 'rotated/scaled sphere keeps its near-surface glyph');
        near(label.position.length(), NUCLEON_RADIUS + 0.015, 'glyph local surface distance');
        label.getWorldPosition(projectedGlyph).project(glyphCamera);
        pickRay.setFromCamera(screenGlyph.set(projectedGlyph.x, projectedGlyph.y), glyphCamera);
        assert.equal(pickRay.intersectObject(nucleus, true)[0]?.object.id, mesh.id);
        glyphCamera.position.copy(unit.getWorldPosition(new Vector3())); glyphCamera.updateMatrixWorld();
        assert.equal(placeNucleonGlyph(label, glyphCamera, nucleus, glyphRay), false, 'inside-sphere camera does not put a glyph behind the eye');
      }
    }
    glyphGeometry.dispose();
  }
  // The centered point does not move on screen when a nearer sphere enters its line of sight.
  const blockedNucleus = new Group(), glyphOwner = new Group(), centeredGlyph = new Group();
  glyphOwner.add(new Mesh(new SphereGeometry(NUCLEON_RADIUS, 14, 14), glyphMaterial), centeredGlyph); blockedNucleus.add(glyphOwner);
  glyphCamera.position.set(0, 0, 9); glyphCamera.lookAt(0, 0, 0); glyphCamera.updateMatrixWorld();
  assert.equal(placeNucleonGlyph(centeredGlyph, glyphCamera, blockedNucleus, glyphRay), true);
  const blocker = new Mesh(new SphereGeometry(NUCLEON_RADIUS, 14, 14), glyphMaterial); blocker.position.z = 0.78; blockedNucleus.add(blocker);
  assert.equal(placeNucleonGlyph(centeredGlyph, glyphCamera, blockedNucleus, glyphRay), false, 'stationary projected label still updates depth');
  blockedNucleus.remove(blocker);
  assert.equal(placeNucleonGlyph(centeredGlyph, glyphCamera, blockedNucleus, glyphRay), true, 'uncovered glyph returns');
  glyphMaterial.dispose();

  const { clippedSurface } = await import('../src/features/life-zoom/engine/picking');
  const material = new MeshBasicMaterial(); material.clippingPlanes = [new Plane(new Vector3(0, 0, -1), 1)];
  const surface = new Mesh(new BoxGeometry(), material);
  assert.equal(clippedSurface(surface, new Vector3(0, 0, 2)), true, 'cut-away front surface cannot intercept a click');
  assert.equal(clippedSurface(surface, new Vector3(0, 0, 0)), false, 'remaining surface is pickable');
  material.clippingPlanes.push(new Plane(new Vector3(1, 0, 0), 0)); material.clipIntersection = true;
  assert.equal(clippedSurface(surface, new Vector3(1, 0, 2)), false, 'intersection clipping retains a point outside one clipped half-space');
  assert.equal(clippedSurface(surface, new Vector3(-1, 0, 2)), true);

  const { Fx: Fx08 } = await import('../src/features/life-zoom/levels/L08-thylakoid/fx');
  const { Fx: Fx09 } = await import('../src/features/life-zoom/levels/L09-molecular/fx');
  for (const Pool of [Fx08, Fx09]) {
    const pool = new Pool(3);
    pool.lerp([0, 0, 0], [1, 1, 1], 1, '#fff', 0.1);
    pool.lerp([2, 0, 0], [3, 1, 1], 1, '#fff', 0.1);
    pool.lerp([4, 0, 0], [5, 1, 1], 1, '#fff', 0.1, { tag: 7 });
    pool.update(0.4); pool.resize(1);
    assert.equal(pool.n, 1); assert.equal(pool.tag[0], 7, 'quality downgrade retains simulation completion');
    pool.update(0.7); assert.deepEqual(pool.finished, [7]);
    pool.resize(4);
    const slot = pool.ring([10, 20, 30], 2, 0, Math.PI, 5, 9, 2, '#fff', 0.1);
    assert.deepEqual(Array.from(pool.pos.slice(slot * 3, slot * 3 + 3)), [12, 5, 30], 'new ring starts at its path rather than stale world origin');
  }
  const l09 = await import('../src/features/life-zoom/levels/L09-molecular/sim');
  const pool = new Fx09(220);
  l09.resetLive(); l09.live.nextLaunch = Infinity; l09.live.nextProtect = Infinity; l09.useL09.setState({ paused: false });
  const random = Math.random;
  Math.random = () => 0;
  try { l09.launch(pool, 662); } finally { Math.random = random; }
  pool.resize(80);
  for (let i = 0; i < 100; i++) l09.step(0.02, { activity: 1, reduced: false, fx: pool, lambda: 662 });
  assert.ok(pool.act.some(Boolean), 'queued antenna journey still renders after a quality change');

  const { carotenoid, flavin } = await import('../src/features/life-zoom/levels/L09-molecular/chem');
  const beta = carotenoid();
  assert.equal(beta.atoms.length, 40, 'beta-carotene carbon skeleton');
  assert.equal(beta.bonds.filter((bond) => bond[2] === 2).length, 11, 'beta-carotene double bonds');
  const valence = beta.atoms.map(() => 0);
  beta.bonds.forEach(([a, b, order]) => { valence[a] += order; valence[b] += order; });
  assert.ok(valence.every((n) => n <= 4));
  assert.equal(valence.reduce((hydrogen, n) => hydrogen + 4 - n, 0), 56, 'carbon skeleton gives C40H56');
  assert.equal(flavin().atoms.filter((atom) => atom.el === 'N').length, 4, 'flavin includes N3');

  const { lazyScene, retryScene } = await import('../src/features/life-zoom/levels/lazyScene');
  let attempts = 0;
  const Scene = lazyScene('L01', async () => {
    if (++attempts === 1) throw new Error('temporary chunk failure');
    return { default: () => createElement('span', null, 'scene-recovered') };
  });
  assert.equal((await renderLazy(Scene)).errors.length, 1);
  assert.equal((await renderLazy(Scene)).errors.length, 1);
  assert.equal(attempts, 1, 'React caches rejected lazy imports before retry');
  retryScene('L01');
  const recovered = await renderLazy(Scene);
  assert.equal(recovered.errors.length, 0); assert.ok(recovered.html.includes('scene-recovered')); assert.equal(attempts, 2);
  console.log('Engine checks passed: contextual reveals/search, visit-specific camera return, overview/presets, all 12 molecular overviews at 6 viewports, transformed/morph/instance focus, nucleon glyph depth/orbits, cutaway picking, FX quality continuity, molecular skeleton corrections, actual lazy-chunk retry.');
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
