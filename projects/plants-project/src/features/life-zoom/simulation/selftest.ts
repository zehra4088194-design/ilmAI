/**
 * Sanity tests for the photosynthesis model (and, later in this file, the virtual-lab science).
 *   npx tsx src/features/life-zoom/simulation/selftest.ts
 * Exits with code 1 if any assertion fails.
 */
import type { PlantType, SimInputs } from '../core/types';
import { camPool, compensationPoint, computeSim, daylight, evaluate, limitingGains, spectral, sweep } from './model';

const BASE: SimInputs = { lightPct: 70, co2Ppm: 420, tempC: 25, waterPct: 80, hourOfDay: 12, wavelengthNm: null, plantType: 'c3', autoDayNight: false };
const mk = (p: Partial<SimInputs>): SimInputs => ({ ...BASE, ...p });
let pass = 0, fail = 0;
export function ok(cond: boolean, name: string, info = '') {
  if (cond) { pass++; } else { fail++; console.error(`  ✖ ${name} ${info}`); }
}
const f2 = (x: number) => x.toFixed(2);
const argmax = (xs: number[], ys: number[]) => xs[ys.indexOf(Math.max(...ys))];
const types: PlantType[] = ['c3', 'c4', 'cam'];

function modelTests() {
  /* purity / determinism / ranges */
  const a = computeSim(mk({ tempC: 33 })), b = computeSim(mk({ tempC: 33 }));
  ok(JSON.stringify(a) === JSON.stringify(b), 'deterministic');
  computeSim(mk({ tempC: 45, plantType: 'c4' }));
  ok(JSON.stringify(computeSim(mk({ tempC: 33 }))) === JSON.stringify(a), 'no hysteresis (history-free)');
  let n = 0;
  for (const t of types) for (const L of [0, 20, 70, 100]) for (const C of [100, 420, 1500]) for (const T of [5, 25, 40, 50]) for (const W of [0, 30, 100]) for (const H of [0, 6.5, 12, 19]) {
    const o = computeSim(mk({ plantType: t, lightPct: L, co2Ppm: C, tempC: T, waterPct: W, hourOfDay: H, wavelengthNm: n++ % 3 === 0 ? 680 : null }));
    const bad = Object.entries(o).some(([k, v]) => (typeof v === 'number' && !Number.isFinite(v)) || (['photorespirationFrac', 'stomatalOpenness', 'o2Evolution', 'lightReactionActivity', 'calvinTurnover'].includes(k) && ((v as number) < 0 || (v as number) > 1)));
    ok(!bad, 'outputs finite & in range', JSON.stringify({ t, L, C, T, W, H, o }));
    ok(o.grossRate >= -1e-9 && o.netRate <= o.grossRate + 1e-9, 'net ≤ gross, gross ≥ 0', JSON.stringify({ t, L, C, T, W, H, o }));
  }

  /* day / night clock */
  ok(daylight(5.9) === 0 && daylight(18.2) === 0 && daylight(0) === 0, 'no sun at night');
  ok(Math.abs(daylight(12) - 1) < 1e-9, 'noon = full sun');
  ok(Math.abs(daylight(9) - daylight(15)) < 1e-9, 'symmetric day');
  ok(daylight(6.1) > 0 && daylight(6.1) < 0.02, 'smooth sunrise');
  ok(computeSim(mk({ hourOfDay: 0 })).isNight && computeSim(mk({ hourOfDay: 22 })).isNight && !computeSim(mk({ hourOfDay: 12 })).isNight, 'isNight flag');
  ok(camPool(18) < 1e-9 && Math.abs(camPool(6) - 1) < 1e-9 && Math.abs(camPool(5.999) - camPool(6.001)) < 0.01, 'CAM malate pool fills at night, empties by day, continuous');

  /* light response: monotonic + saturating (non-rectangular hyperbola) */
  for (const t of ['c3', 'c4'] as PlantType[]) {
    const s = sweep(mk({ plantType: t }), 'light', 101).map((p) => p.net);
    let mono = true, concave = true;
    for (let k = 1; k < s.length; k++) if (s[k] < s[k - 1] - 1e-9) mono = false;
    for (let k = 1; k < s.length - 1; k++) if (s[k + 1] - 2 * s[k] + s[k - 1] > 1e-6) concave = false;
    ok(mono, `${t}: net rises monotonically with light`);
    ok(concave, `${t}: light response saturates (concave)`);
    ok(s[100] - s[60] < 0.25 * (s[60] - s[0]), `${t}: plateau at high light`);
    ok(s[0] < 0, `${t}: dark respiration gives negative net at 0 light`);
    const slope = (s[5] - s[0]) / (0.05 * 2000); // per µmol photon
    ok(slope > 0.035 && slope < 0.075, `${t}: apparent quantum yield plausible`, f2(slope));
  }

  /* CO₂ response and compensation points */
  const g3 = compensationPoint('c3', 25), g4 = compensationPoint('c4', 25);
  ok(g3 >= 40 && g3 <= 50, 'C3 CO₂ compensation point 40–50 ppm @25 °C', f2(g3));
  ok(g4 >= 0 && g4 <= 5, 'C4 CO₂ compensation point 0–5 ppm', f2(g4));
  const lowCo2 = (t: PlantType) => evaluate(mk({ plantType: t, lightPct: 100, co2Ppm: 100 })).netRate;
  ok(lowCo2('c4') > 3 * lowCo2('c3'), 'C4 much better than C3 at 100 ppm CO₂', `${f2(lowCo2('c4'))} vs ${f2(lowCo2('c3'))}`);
  for (const t of ['c3', 'c4'] as PlantType[]) {
    const s = sweep(mk({ plantType: t, lightPct: 100 }), 'co2', 76).map((p) => p.net);
    ok(s.every((v, k) => k === 0 || v >= s[k - 1] - 1e-9), `${t}: net rises with CO₂`);
  }
  const c3s = sweep(mk({ lightPct: 100 }), 'co2', 76), c4s = sweep(mk({ plantType: 'c4', lightPct: 100 }), 'co2', 76);
  const sat = (s: typeof c3s) => (s[s.length - 1].net - s[Math.round(0.3 * 75)].net) / s[s.length - 1].net;
  ok(sat(c4s) < 0.1 && sat(c3s) > 0.25, 'C4 saturates at low CO₂ whereas C3 keeps responding', `${f2(sat(c4s))} ${f2(sat(c3s))}`);

  /* temperature */
  const xs = sweep(mk({ lightPct: 100 }), 'temp', 91).map((p) => p.x);
  const opt = (t: PlantType, hour = 12) => argmax(xs, sweep(mk({ plantType: t, lightPct: 100, hourOfDay: hour }), 'temp', 91).map((p) => p.net));
  ok(opt('c3') >= 20 && opt('c3') <= 30, 'C3 optimum 20–30 °C', String(opt('c3')));
  ok(opt('c4') >= 30 && opt('c4') <= 40, 'C4 optimum 30–40 °C', String(opt('c4')));
  ok(opt('cam', 21) >= 25 && opt('cam', 21) <= 35, 'CAM optimum 25–35 °C (night uptake)', String(opt('cam', 21)));
  const net = (t: PlantType, T: number, extra: Partial<SimInputs> = {}) => evaluate(mk({ plantType: t, tempC: T, lightPct: 100, ...extra })).netRate;
  ok(net('c4', 38, { co2Ppm: 200 }) > net('c3', 38, { co2Ppm: 200 }) * 3, 'C4 > C3 at 38 °C and low CO₂', `${f2(net('c4', 38, { co2Ppm: 200 }))} vs ${f2(net('c3', 38, { co2Ppm: 200 }))}`);
  ok(net('c4', 35) > net('c3', 35), 'C4 > C3 at 35 °C');
  ok(net('c3', 20) > net('c4', 20), 'C3 > C4 in cool conditions (20 °C) ');
  for (const t of ['c3', 'c4'] as PlantType[]) {
    const best = Math.max(...sweep(mk({ plantType: t, lightPct: 100 }), 'temp', 91).map((p) => p.net));
    ok(net(t, 50) < 0, `${t}: net negative at 50 °C`);
    ok(net(t, 46) < 0.25 * best, `${t}: sharp decline above ≈ 45 °C`);
  }
  ok(evaluate(mk({ tempC: 38 })).photorespirationFrac > evaluate(mk({ tempC: 25 })).photorespirationFrac, 'C3 photorespiration rises with temperature');
  ok(evaluate(mk({ co2Ppm: 150 })).photorespirationFrac > evaluate(mk({ co2Ppm: 800 })).photorespirationFrac, 'C3 photorespiration rises at low CO₂');
  ok(evaluate(mk({ plantType: 'c4', tempC: 38 })).photorespirationFrac < 0.06, 'C4 photorespiration ≈ 0');
  ok(evaluate(mk({ tempC: 25 })).photorespirationFrac > 0.08, 'C3 photorespiration is substantial (≥8 %) at 25 °C');

  /* water / stomata */
  for (const t of types) {
    const s = sweep(mk({ plantType: t, hourOfDay: t === 'cam' ? 21 : 12 }), 'water', 51);
    ok(s.every((p, k) => k === 0 || p.open >= s[k - 1].open - 1e-9), `${t}: stomatal openness rises with water`);
    ok(s.every((p, k) => k === 0 || p.net >= s[k - 1].net - 1e-9), `${t}: net rises with water`);
  }
  ok(computeSim(mk({ waterPct: 8 })).stomatalOpenness < 0.08, 'drought closes stomata (ABA)');
  ok(computeSim(mk({ waterPct: 90 })).stomatalOpenness > 0.9, 'well-watered stomata open in light');
  ok(computeSim(mk({ waterPct: 8 })).netRate < 0.25 * computeSim(mk({ waterPct: 90 })).netRate, 'drought cuts CO₂ supply and photosynthesis');
  ok(computeSim(mk({ waterPct: 20, plantType: 'cam', hourOfDay: 22 })).stomatalOpenness > computeSim(mk({ waterPct: 20, plantType: 'c3' })).stomatalOpenness, 'CAM tolerates drought better than C3');

  /* CAM day/night */
  const camN = evaluate(mk({ plantType: 'cam', hourOfDay: 22 })), camD = evaluate(mk({ plantType: 'cam', hourOfDay: 12 }));
  ok(camN.stomatalOpenness > 0.85, 'CAM stomata open at night', f2(camN.stomatalOpenness));
  ok(camD.stomatalOpenness < 0.1, 'CAM stomata shut by day', f2(camD.stomatalOpenness));
  ok(camN.netRate > 3, 'CAM takes up CO₂ at night', f2(camN.netRate));
  ok(camD.netRate < 1, 'CAM has ≈ no net uptake by day', f2(camD.netRate));
  ok(camN.calvinTurnover === 0 && camN.lightReactionActivity === 0 && camN.o2Evolution === 0, 'CAM light reactions / Calvin idle at night');
  ok(camD.calvinTurnover > 0.2 && camD.o2Evolution > 0.2, 'CAM Calvin cycle + O₂ evolution run by day on stored malate');
  ok(evaluate(mk({ hourOfDay: 22 })).stomatalOpenness < 0.15, 'C3 stomata nearly shut at night');
  ok(evaluate(mk({ hourOfDay: 22 })).netRate < 0, 'C3 net negative at night (respiration)');

  /* spectrum */
  const specX = Array.from({ length: 341 }, (_, k) => 380 + k);
  const sp = specX.map(spectral);
  ok(spectral(null) === 1, 'white light = 1');
  ok(Math.abs(argmax(specX, sp) - 675) <= 20, 'strongest band is red (~680)', String(argmax(specX, sp)));
  const blue = Math.max(...specX.filter((x) => x < 500).map((x) => spectral(x)));
  ok(Math.abs(argmax(specX.filter((x) => x < 500), specX.filter((x) => x < 500).map(spectral)) - 440) <= 25 && blue > 0.5, 'blue peak ≈ 440 nm');
  ok(spectral(540) < 0.3 * spectral(440) && spectral(540) < 0.3 * spectral(670), 'green trough');
  ok(spectral(680) < 1 && spectral(450) < 1, 'single bands < white light');
  ok(spectral(740) < 0.05, 'far-red has ≈ no effect');
  ok(evaluate(mk({ wavelengthNm: 540, lightPct: 30 })).netRate < evaluate(mk({ wavelengthNm: 660, lightPct: 30 })).netRate, 'red light drives more photosynthesis than green');

  /* continuity (no jumps) */
  for (const t of types) {
    let worst = 0;
    for (let h = 0; h < 24; h += 0.05) {
      const p = evaluate(mk({ plantType: t, hourOfDay: h })), q = evaluate(mk({ plantType: t, hourOfDay: h + 0.05 }));
      worst = Math.max(worst, Math.abs(p.netRate - q.netRate), Math.abs(p.grossRate - q.grossRate), 10 * Math.abs(p.stomatalOpenness - q.stomatalOpenness));
    }
    ok(worst < 1.6, `${t}: 24 h curve is continuous`, f2(worst));
    let w2 = 0;
    for (let T = 5; T < 50; T += 0.1) w2 = Math.max(w2, Math.abs(evaluate(mk({ plantType: t, tempC: T })).netRate - evaluate(mk({ plantType: t, tempC: T + 0.1 })).netRate));
    ok(w2 < 0.8, `${t}: temperature response is continuous`, f2(w2));
  }

  /* limiting factor (Blackman) */
  ok(computeSim(mk({ hourOfDay: 0 })).limiting === 'light', 'night: light limits');
  ok(computeSim(mk({ lightPct: 12, co2Ppm: 1000 })).limiting === 'light', 'dim light with plenty of CO₂: light limits');
  ok(computeSim(mk({ waterPct: 10 })).limiting === 'water', 'drought: water limits');
  ok(computeSim(mk({ tempC: 8 })).limiting === 'temperature', 'cold: temperature limits');
  ok(computeSim(mk({ tempC: 44 })).limiting === 'temperature', 'heat: temperature limits');
  ok(computeSim(mk({ lightPct: 100, co2Ppm: 300 })).limiting === 'co2', 'bright light, low CO₂: CO₂ limits');
  ok(computeSim(mk({})).limiting === 'co2', 'default C3 at ambient CO₂ is CO₂-limited (textbook)');
  ok(computeSim(mk({ co2Ppm: 1500, lightPct: 100, tempC: 25, waterPct: 100 })).limiting === 'none', 'everything adequate: no single limiting factor');
  const gains = limitingGains(mk({ lightPct: 12, co2Ppm: 1000 }));
  ok(gains.light > gains.co2 && gains.light > gains.water && gains.light > gains.temperature, 'gain analysis consistent with label');
  /* Blackman: raising the non-limiting factor does not help, raising the limiting one does */
  const d0 = evaluate(mk({ lightPct: 12 })).netRate;
  ok(evaluate(mk({ lightPct: 12, co2Ppm: 900 })).netRate - d0 < 0.5 * (evaluate(mk({ lightPct: 24 })).netRate - d0), 'when light limits, CO₂ helps less than light');
}

modelTests();

/* ──────────────── virtual lab science (pure functions in labs/labscience.ts) ──────────────── */
import { runLabScienceTests } from './labs/labscience.selftest';
runLabScienceTests(ok);

console.log(fail === 0 ? `✔ selftest passed (${pass} assertions)` : `✖ selftest FAILED: ${fail} failed, ${pass} passed`);
process.exit(fail === 0 ? 0 : 1);
