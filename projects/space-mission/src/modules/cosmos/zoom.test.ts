import test from "node:test";
import assert from "node:assert/strict";
import { InwardLimitGate } from "./zoom.ts";

test("zooming inward at the Milky Way hands over immediately", () => {
  assert.equal(new InwardLimitGate().push(-0.1, false, 0), true);
});

test("another galaxy can rest at its closest view before continued zoom hands over", () => {
  const gate = new InwardLimitGate();
  for (let i = 0; i < 3; i++) assert.equal(gate.push(-0.165, true, i * 100), false);
  assert.equal(gate.push(-0.165, true, 300), true);
});

test("one large wheel event cannot skip an Andromeda close-up", () => {
  assert.equal(new InwardLimitGate().push(-8, true, 0), false);
});

test("tiny touch moves need real continued pinch movement", () => {
  const gate = new InwardLimitGate();
  for (let i = 0; i < 20; i++) assert.equal(gate.push(-0.01, true, i * 20), false);
  assert.equal(gate.push(-0.3, true, 450), true);
});

test("a pause or a direction reversal resets the return gesture", () => {
  const gate = new InwardLimitGate();
  for (let i = 0; i < 3; i++) gate.push(-0.2, true, i * 100);
  assert.equal(gate.push(-0.2, true, 1500), false);
  gate.push(-0.2, true, 1600);
  gate.push(-0.2, true, 1700);
  assert.equal(gate.push(0.1, true, 1750), false);
  assert.equal(gate.push(-0.2, true, 1800), false);
});
