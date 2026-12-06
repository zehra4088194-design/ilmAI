import assert from 'node:assert/strict';
import { runLabScienceTests } from '../src/features/life-zoom/simulation/labs/labscience.selftest';

let count = 0;
runLabScienceTests((condition, name, detail) => {
  assert.ok(condition, `${name}${detail ? `: ${detail}` : ''}`);
  count++;
});
console.log(`Lab science checks passed: ${count} assertions across all five experiments.`);
