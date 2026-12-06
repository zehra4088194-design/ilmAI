import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { GalaxyEngine } from "./engine.ts";
import { GALACTIC_YEAR_MYR, R_SUN } from "./constants.ts";
import { omega } from "./potential.ts";

// A small canvas adapter lets these tests exercise the actual engine state and
// its expensive raster boundary without depending on a GPU or screenshot pixels.
let rasterWrites = 0;
let ellipseCalls: { rx: number; from: number; to: number }[] = [];
const oldDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
const oldCancel = Object.getOwnPropertyDescriptor(globalThis, "cancelAnimationFrame");
class Canvas extends EventTarget {
  width = 320;
  height = 240;
  context = new Proxy({
    createRadialGradient: () => ({ addColorStop() {} }),
    createLinearGradient: () => ({ addColorStop() {} }),
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: () => { rasterWrites++; },
    ellipse: (_x: number, _y: number, rx: number, _ry: number, _angle: number, from: number, to: number) => { ellipseCalls.push({ rx, from, to }); },
    measureText: (s: string) => ({ width: s.length * 6 }),
  } as Record<string, unknown>, { get: (target, key) => target[key as string] ?? (() => {}) });
  getContext() { return this.context; }
  getBoundingClientRect() { return { left: 0, top: 0, width: this.width, height: this.height }; }
}
before(() => {
  Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement: () => new Canvas() } });
  Object.defineProperty(globalThis, "cancelAnimationFrame", { configurable: true, value: () => {} });
});
after(() => {
  if (oldDocument) Object.defineProperty(globalThis, "document", oldDocument);
  else Reflect.deleteProperty(globalThis, "document");
  if (oldCancel) Object.defineProperty(globalThis, "cancelAnimationFrame", oldCancel);
  else Reflect.deleteProperty(globalThis, "cancelAnimationFrame");
});
function engine() {
  const e = new GalaxyEngine(new Canvas() as unknown as HTMLCanvasElement, {
    select() {}, toast() {}, hud() {}, mission() {},
  });
  e.resize(320, 240, 1);
  e.setRate(0);
  return e;
}

describe("galaxy tuning regressions", () => {
  it("reuses the dense raster at rest and invalidates it for camera, time, layer and reset changes", () => {
    const e = engine();
    rasterWrites = 0;
    e.render(0);
    assert.equal(rasterWrites, 1);
    for (let i = 0; i < 8; i++) { e.update(0.016); e.render(0.016); }
    assert.equal(rasterWrites, 1, "paused markers must not rebuild the star image");
    e.select("galaxy:sun"); e.render(0);
    assert.equal(rasterWrites, 1, "selection is a foreground change");
    e.zoomBy(1.4); e.render(0);
    assert.equal(rasterWrites, 2);
    e.setLayers({ dust: false }); e.render(0);
    assert.equal(rasterWrites, 3);
    e.setLayers({ clusters: false }); e.render(0);
    assert.equal(rasterWrites, 4);
    e.setRate(5); e.update(0.02); e.render(0);
    assert.equal(rasterWrites, 5);
    e.resetTime(); e.render(0);
    assert.equal(rasterWrites, 6);
    e.resize(390, 844, 2); e.render(0);
    assert.equal(rasterWrites, 7, "resizing rebuilds the image at the new dimensions");
    e.dispose();
  });

  it("ends the galactic-year demo at the same physical state even when its last frame overshoots", () => {
    const e = engine();
    e.playGalacticYear(11);
    e.update(11.7);
    assert.equal(e.t, GALACTIC_YEAR_MYR);
    assert.equal(e.rate, 0);
    assert.ok(Math.abs(e.patternAngle + omega(R_SUN, true) * GALACTIC_YEAR_MYR) < 1e-12);
    const angle = e.patternAngle;
    e.update(0.5);
    assert.equal(e.patternAngle, angle);
    e.dispose();
  });

  it("refreshes a paused backdrop when a new cluster replaces one at the eight-cluster limit", () => {
    const e = engine();
    for (let i = 0; i < 8; i++) e.clusters.launch(10000 + i * 1000, 0, 0, 0, 100, 0);
    rasterWrites = 0;
    e.render(0);
    assert.equal(rasterWrites, 1);
    const first = e.clusters.clusters[0].id;
    e.clusters.launch(-12000, 0, 0, 0, 100, 0);
    assert.equal(e.clusters.clusters.length, 8);
    assert.notEqual(e.clusters.clusters[0].id, first);
    e.render(0);
    assert.equal(rasterWrites, 2, "replacing a cluster changes the image even before time advances");
    e.render(0);
    assert.equal(rasterWrites, 2);
    e.dispose();
  });

  it("reset cancels a stale demo endpoint and restores S2's observation clock", () => {
    const e = engine();
    e.playGalacticYear();
    e.update(1);
    e.s2Clock = 12; e.s2Watched = 11;
    e.resetTime();
    assert.equal(e.s2Clock, 0.3);
    assert.equal(e.s2Watched, 0);
    e.update(12);
    assert.ok(e.t > GALACTIC_YEAR_MYR, "ordinary playback must not stop at the cancelled endpoint");
    e.dispose();
  });

  it("rejects invalid clocks and demo durations without poisoning the camera or simulation", () => {
    const e = engine();
    e.setRate(20);
    e.update(Number.NaN); e.update(-1); e.setRate(Infinity);
    e.playGalacticYear(0); e.playGalacticYear(Number.NaN);
    assert.equal(e.t, 0);
    assert.equal(e.rate, 20);
    e.update(0.5);
    assert.equal(e.t, 10);
    e.dispose();
  });

  it("the same time controls pause S2 and an explicit Watch action can resume it with reduced motion", () => {
    const e = engine();
    e.reduced = true;
    e.cam.cx = 0; e.cam.cy = 0; e.cam.k = 3000;
    e.update(0.4);
    assert.equal(e.s2Clock, 0.3);
    assert.equal(e.s2Watched, 0);
    e.flyTo("galaxy:s2-star");
    e.update(0.4);
    assert.ok(e.s2Clock > 0.3);
    const clock = e.s2Clock;
    e.setRate(0); e.update(0.5);
    assert.equal(e.s2Clock, clock);
    e.dispose();
  });

  it("deep zoom omits off-screen distance rings while keeping bounded arcs where a ring crosses the view", () => {
    const e = engine();
    e.setLayers({ rings: true, objects: false, labels: false, clusters: false });
    e.cam.k = .003; e.cam.cx = 0; e.cam.cy = 0;
    ellipseCalls = [];
    e.render(0);
    assert.equal(ellipseCalls.filter(p => p.rx >= 30 && p.rx <= 150).length, 5, "the overview retains all five distance rings");
    e.cam.k = 3000;
    ellipseCalls = [];
    e.render(0);
    assert.equal(ellipseCalls.filter(p => p.rx > 1e6).length, 0, "S2's viewport must not submit giant invisible dashed circles");
    e.cam.cx = 10000;
    ellipseCalls = [];
    e.render(0);
    const visibleRing = ellipseCalls.filter(p => p.rx > 1e6);
    assert.ok(visibleRing.length > 0, "a ring crossing the viewport remains visible");
    assert.ok(visibleRing.every(p => p.to - p.from < .01), "the submitted arc length stays bounded by the viewport");
    e.cam.k = 90000; e.cam.cx = 50000; e.cam.tilt = 1.2;
    ellipseCalls = [];
    e.render(0);
    const maximumZoomEdge = ellipseCalls.filter(p => p.rx > 1e6);
    assert.ok(maximumZoomEdge.length > 0, "very small angular intervals remain visible at maximum zoom and tilt");
    assert.ok(maximumZoomEdge.every(p => p.to > p.from && p.to - p.from < 1e-5));
    e.dispose();
  });
});
