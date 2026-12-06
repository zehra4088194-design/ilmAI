import test from "node:test";
import assert from "node:assert/strict";
import { EARTH_FAR_KM, EARTH_NEAR_KM, EARTH_START_KM, earthToScreen, zoomEarthAt } from "./view-camera.ts";

test("Earth zoom holds an off-centre projected point under the cursor at desktop and mobile sizes", () => {
  for (const [w, h] of [[1280, 800], [390, 844]]) {
    const camera = { viewKm: EARTH_START_KM, offsetX: 14, offsetY: -21 };
    const anchor = earthToScreen(camera, w, h, 4200, -1800);
    for (const delta of [-0.3, 0.8, -0.5, 0.2]) {
      assert.equal(zoomEarthAt(camera, w, h, anchor.x, anchor.y, delta), true);
      const after = earthToScreen(camera, w, h, 4200, -1800);
      assert.ok(Math.hypot(after.x - anchor.x, after.y - anchor.y) < 1e-8);
    }
  }
});

test("Earth hands off only after the far limit and still allows an immediate reversal", () => {
  const camera = { viewKm: EARTH_FAR_KM / 2, offsetX: 0, offsetY: 0 };
  assert.equal(zoomEarthAt(camera, 390, 844, 230, 300, 2), true);
  assert.equal(camera.viewKm, EARTH_FAR_KM);
  assert.equal(zoomEarthAt(camera, 390, 844, 230, 300, 0.1), false);
  assert.equal(zoomEarthAt(camera, 390, 844, 230, 300, -0.2), true);
  assert.ok(camera.viewKm < EARTH_FAR_KM);
});

test("Earth close limit stays finite and preserves the anchor when clamped", () => {
  const camera = { viewKm: EARTH_START_KM, offsetX: 0, offsetY: 0 };
  const anchor = earthToScreen(camera, 1280, 800, 1700, 2000);
  zoomEarthAt(camera, 1280, 800, anchor.x, anchor.y, -100);
  assert.equal(camera.viewKm, EARTH_NEAR_KM);
  const after = earthToScreen(camera, 1280, 800, 1700, 2000);
  assert.ok(Math.hypot(after.x - anchor.x, after.y - anchor.y) < 1e-8);
  assert.equal(zoomEarthAt(camera, 1280, 800, anchor.x, anchor.y, -0.5), true);
  assert.equal(camera.viewKm, EARTH_NEAR_KM);
});
