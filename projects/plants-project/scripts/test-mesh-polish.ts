import assert from 'node:assert/strict';
import { Box3, BoxGeometry, Color, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, Raycaster, Vector3 } from 'three';
import { ELEMENTS, MOLECULES, type MoleculeId } from '../src/features/life-zoom/exploration/catalog';
import { moleculeGeometry } from '../src/features/life-zoom/levels/L12-molecules/geometry';
import { makeBondGeometry, makeCutawayRim } from '../src/features/life-zoom/levels/specimenGeometry';
import { materialOverview, specimenBounds } from '../src/features/life-zoom/levels/L11-material/overview';

// A colour change must not alter bond endpoints, add draw groups, or leave a
// mismatched element at either end. Cover the actual twelve molecular models.
let bondCount = 0;
for (const id of Object.keys(MOLECULES) as MoleculeId[]) {
  const model = moleculeGeometry(id);
  for (const [a, b] of model.bonds) {
    const length = new Vector3(...model.atoms[a].p).distanceTo(new Vector3(...model.atoms[b].p));
    assert.ok(length > 0);
    const colorA = new Color(ELEMENTS[model.atoms[a].el].color), colorB = new Color(ELEMENTS[model.atoms[b].el].color);
    const geometry = makeBondGeometry(.075, length, ELEMENTS[model.atoms[a].el].color, ELEMENTS[model.atoms[b].el].color);
    const position = geometry.getAttribute('position'), colors = geometry.getAttribute('color');
    geometry.computeBoundingBox();
    assert.ok(Math.abs(geometry.boundingBox!.min.y + length / 2) < 1e-6);
    assert.ok(Math.abs(geometry.boundingBox!.max.y - length / 2) < 1e-6);
    for (let i = 0; i < position.count; i += 3) {
      const expected = position.getY(i) + position.getY(i + 1) + position.getY(i + 2) > 0 ? colorB : colorA;
      for (let j = 0; j < 3; j++) {
        assert.ok(Number.isFinite(position.getX(i + j)) && Number.isFinite(position.getY(i + j)) && Number.isFinite(position.getZ(i + j)));
        assert.ok(Math.abs(colors.getX(i + j) - expected.r) < 1e-6 && Math.abs(colors.getY(i + j) - expected.g) < 1e-6 && Math.abs(colors.getZ(i + j) - expected.b) < 1e-6);
      }
    }
    // No separate half-material groups: the mesh uses one vertex-colour material.
    assert.equal(geometry.getAttribute('color').count, position.count);
    geometry.dispose(); bondCount++;
  }
}

const material = new MeshBasicMaterial({ side: DoubleSide });
for (const [width, height, radius, thickness] of [[4.2, 3.5, .36, .105], [3.95, 3.25, .33, .035]]) {
  const geometry = makeCutawayRim(width, height, radius, thickness);
  const mesh = new Mesh(geometry, material);
  mesh.updateMatrixWorld();
  const ray = new Raycaster(new Vector3(0, 0, 2), new Vector3(0, 0, -1));
  assert.equal(ray.intersectObject(mesh).length, 0, 'open cutaway centre cannot intercept an organelle tap');
  for (const [x, y] of [[0, height / 2 - thickness / 2], [width / 2 - thickness / 2, 0], [0, -height / 2 + thickness / 2], [-width / 2 + thickness / 2, 0]]) {
    ray.set(new Vector3(x, y, 2), new Vector3(0, 0, -1));
    assert.ok(ray.intersectObject(mesh).length > 0, 'each physical rim side remains pickable');
  }
  ray.set(new Vector3(width / 2 + .01, 0, 2), new Vector3(0, 0, -1));
  assert.equal(ray.intersectObject(mesh).length, 0, 'rim keeps the authored cell footprint');
  geometry.dispose();
}
material.dispose();

// Bounds must use live transformed geometry, exclude selection FX, and ignore
// the enclosing transition scale. Instanced lipid tails must be included too.
const group = new Group(), solidGeometry = new BoxGeometry(2, 3, 1), solidMaterial = new MeshBasicMaterial();
const solid = new Mesh(solidGeometry, solidMaterial); solid.position.set(1, .2, -.3); group.add(solid);
const instances = new InstancedMesh(new BoxGeometry(.2, .4, .2), solidMaterial, 2);
instances.setMatrixAt(0, new Matrix4().makeTranslation(-2, -1, -.5));
instances.setMatrixAt(1, new Matrix4().makeTranslation(2.5, 1.5, .8)); group.add(instances);
const baseBounds = specimenBounds(group);
const fx = new Mesh(new BoxGeometry(50, 50, 50), solidMaterial); fx.userData.lzFx = true; group.add(fx);
group.scale.setScalar(.65); group.rotation.set(.2, .3, .1); group.position.set(9, -4, 3);
const transformedBounds = specimenBounds(group);
assert.ok(transformedBounds.min.distanceTo(baseBounds.min) < 1e-6 && transformedBounds.max.distanceTo(baseBounds.max) < 1e-6);
assert.ok(baseBounds.min.x < -2 && baseBounds.max.x > 2.5, 'both lipid instances contribute their bounds');
for (const [width, height] of [[1200, 800], [390, 844], [320, 740], [740, 390]]) {
  for (const bounds of [baseBounds, new Box3(new Vector3(-2.3, -1.95, -1.2), new Vector3(2.3, 1.95, 1.2)), new Box3(new Vector3(-3.6, -3.1, -2.4), new Vector3(3.6, 3.1, 2.4))]) {
    const view = materialOverview(bounds, width, height, 50), camera = new PerspectiveCamera(50, width / height, .01, 200);
    camera.position.copy(view.position); camera.lookAt(view.target); camera.updateMatrixWorld();
    for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y]) for (const z of [bounds.min.z, bounds.max.z]) {
      const ndc = new Vector3(x, y, z).project(camera), px = (ndc.x + 1) * width / 2, py = (1 - ndc.y) * height / 2;
      assert.ok(px >= 12 - 1e-5 && px <= width - 12 + 1e-5 && py >= 70 - 1e-5 && py <= height - 160 + 1e-5, `specimen stays inside usable ${width}×${height} overview`);
    }
  }
}
solidGeometry.dispose(); instances.geometry.dispose(); fx.geometry.dispose(); solidMaterial.dispose();
console.log(`Mesh polish passed: ${bondCount} bonds across 12 specimens; two open cutaway rims; transformed/instanced bounds; 12 portrait/landscape overview projections.`);
