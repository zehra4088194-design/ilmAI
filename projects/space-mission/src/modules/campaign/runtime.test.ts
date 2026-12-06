import assert from "node:assert/strict";
import test from "node:test";
import { getTracker, openSandbox, startRuntime } from "./runtime.ts";

test("runtime: sandbox navigation runs after Welcome's synchronous exit", async (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
  const target = new EventTarget();
  Object.defineProperty(globalThis, "window", { configurable: true, value: target });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "window", previous);
    else Reflect.deleteProperty(globalThis, "window");
  });
  let scene = "campaign:welcome";
  const destinations: string[] = [];
  target.addEventListener("apsis:open-scene", (event) => {
    scene = (event as CustomEvent<{ id: string }>).detail.id;
    destinations.push(scene);
  });

  openSandbox(); // Tracker's successful launch callback.
  target.dispatchEvent(new CustomEvent("apsis:open-scene", { detail: { id: "world" } })); // Welcome.onExit.
  assert.equal(scene, "world", "the caller finishes closing Welcome first");
  await Promise.resolve();
  assert.equal(scene, "sandbox", "the prepared mission becomes the final destination");
  assert.deepEqual(destinations, ["world", "sandbox"], "navigation is requested once");
});

test("runtime: Reset does not reimport old base completions, but new completions still sync", (t) => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const data = new Map<string, string>([["apsis-missions-v1", '["first-light"]']]);
  const polls: Array<() => void> = [];
  const target = Object.assign(new EventTarget(), {
    localStorage: { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v), removeItem: (k: string) => data.delete(k) },
    setInterval: (fn: () => void) => { polls.push(fn); return 1; },
  });
  Object.defineProperty(globalThis, "window", { configurable: true, value: target });
  Object.defineProperty(globalThis, "document", { configurable: true, value: new EventTarget() });
  t.after(() => {
    getTracker().store.flush();
    if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow); else Reflect.deleteProperty(globalThis, "window");
    if (previousDocument) Object.defineProperty(globalThis, "document", previousDocument); else Reflect.deleteProperty(globalThis, "document");
  });
  startRuntime();
  const tracker = getTracker();
  assert.equal(tracker.store.state.missions["first-light"]?.stars, 1);
  tracker.store.reset();
  for (let i = 0; i < 4; i++) polls[0]!();
  assert.equal(tracker.store.state.missions["first-light"], undefined);
  data.set("apsis-missions-v1", '["first-light","pile-up"]');
  for (let i = 0; i < 4; i++) polls[0]!();
  assert.equal(tracker.store.state.missions["pile-up"]?.stars, 1);
  assert.equal(tracker.store.state.missions["first-light"], undefined);
});
