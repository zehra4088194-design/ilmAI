import { ENG_BANDS, FRONT_MOVED_CM, LIM_RELAX, LIM_RUN1, PIGMENTS, engCounts, hasStarch, ingBubbles, limAnswer, limCurve, rf, roundRf, type LimVar } from './labscience';

export function runLabScienceTests(ok: (c: boolean, n: string, i?: string) => void) {
  /* Ingenhousz */
  const d = [10, 20, 30, 40, 50] as const;
  const w = d.map((x) => ingBubbles(x, false)), n = d.map((x) => ingBubbles(x, true));
  ok(w.every((v, k) => k === 0 || v <= w[k - 1]) && n.every((v, k) => k === 0 || v <= n[k - 1]), 'Ingenhousz: bubbles fall with lamp distance', `${w} | ${n}`);
  ok(n.every((v, k) => v >= w[k]) && n[1] > w[1], 'Ingenhousz: NaHCO₃ raises the rate', `${w} | ${n}`);
  ok(ingBubbles(null, true) === 0, 'Ingenhousz: no bubbles in the dark');
  ok(n[2] / Math.max(1, n[4]) > 1.8 && n[2] / Math.max(1, n[4]) < 3.6, 'Ingenhousz: rate ∝ 1/d² in the light-limited region (30 vs 50 cm)', String(n[2] / n[4]));
  ok(Math.max(...w) < 0.75 * Math.max(...n), 'Ingenhousz: without NaHCO₃ CO₂ limits the plateau');
  ok(n.every((v) => v >= 3 && v <= 90), 'Ingenhousz: counts in a countable range', String(n));
  /* Sachs */
  ok(hasStarch({ light: true, chlorophyll: true }) && !hasStarch({ light: false, chlorophyll: true }) && !hasStarch({ light: true, chlorophyll: false }), 'Sachs: starch needs light AND chlorophyll');
  /* Engelmann */
  const c = engCounts();
  const sorted = ENG_BANDS.map((b) => b.id).sort((a, b) => c[b] - c[a]);
  ok(c.green < c.red / 3 && c.green < c.blue + c.violet && c.yellow < c.red / 3, 'Engelmann: few bacteria in green/yellow', JSON.stringify(c));
  ok(sorted.slice(0, 3).every((id) => ['red', 'violet', 'blue'].includes(id)), 'Engelmann: bacteria cluster at red and blue-violet', JSON.stringify(c));
  /* Chromatography */
  const r = PIGMENTS.map((p) => roundRf(rf(p.dist)));
  ok(r.every((v, k) => k === 0 || v < r[k - 1]) && r.every((v) => v > 0 && v < 1), 'Chromatography: Rf order carotene > xanthophyll > chl a > chl b, all < 1', String(r));
  ok(r[0] >= 0.95 && r[1] > 0.65 && r[1] < 0.8 && r[2] > 0.55 && r[2] < 0.65 && r[3] > 0.4 && r[3] < 0.5, 'Chromatography: Rf values typical for petroleum ether : acetone', String(r));
  ok(FRONT_MOVED_CM === 8, 'Chromatography: solvent front 8 cm');
  /* Limiting factors */
  for (const v of ['light', 'co2', 'temp', 'water'] as LimVar[]) {
    const run1 = limCurve(v, LIM_RUN1), rx = LIM_RELAX[v];
    const run2 = limCurve(v, { ...LIM_RUN1, [rx.key]: rx.to });
    const top1 = Math.max(...run1.map((p) => p.y)), top2 = Math.max(...run2.map((p) => p.y));
    ok(top2 > top1 * 1.05, `Limiting lab (${v}): relaxing ${rx.key} lifts the plateau (Blackman)`, `${top1.toFixed(1)} → ${top2.toFixed(1)}`);
    const ans = limAnswer(v, LIM_RUN1);
    ok(Number.isFinite(ans), `Limiting lab (${v}): marker answer exists`, String(ans));
  }
}
