import { rng } from "./rng.ts";

export type Web = {
  /** Galaxy positions in a unit box [-1,1]^2 (periodic-ish, cosmic-web-like). */
  x: Float32Array;
  y: Float32Array;
  /** 0..1 brightness / mass weight. */
  w: Float32Array;
  nodes: { x: number; y: number; m: number }[];
  edges: [number, number][];
};

/**
 * Schematic 2D "cosmic web": massive nodes (clusters) joined by filaments, with voids left empty.
 * This is a procedural cartoon of the real structure, not an N-body result.
 */
export function genWeb(seed: number, count: number, nodeCount = 24): Web {
  const r = rng(seed);
  const nodes: { x: number; y: number; m: number }[] = [];
  const minD = 1.6 / Math.sqrt(nodeCount);
  let guard = 0;
  while (nodes.length < nodeCount && guard++ < 4000) {
    const x = r.next() * 2 - 1;
    const y = r.next() * 2 - 1;
    if (nodes.every((n) => Math.hypot(n.x - x, n.y - y) > minD)) nodes.push({ x, y, m: 0.35 + r.next() * 0.65 });
  }
  const edgeSet = new Set<string>();
  const edges: [number, number][] = [];
  nodes.forEach((a, i) => {
    const order = nodes
      .map((b, j) => ({ j, d: Math.hypot(a.x - b.x, a.y - b.y) }))
      .filter((o) => o.j !== i)
      .sort((p, q) => p.d - q.d)
      .slice(0, 2 + (r.next() < 0.35 ? 1 : 0));
    for (const o of order) {
      const key = i < o.j ? `${i}-${o.j}` : `${o.j}-${i}`;
      if (!edgeSet.has(key) && o.d < 0.62) {
        edgeSet.add(key);
        edges.push([i, o.j]);
      }
    }
  });
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  const w = new Float32Array(count);
  const wrap = (v: number) => (v > 1 ? v - 2 : v < -1 ? v + 2 : v);
  for (let i = 0; i < count; i++) {
    const roll = r.next();
    if (roll < 0.34 || edges.length === 0) {
      const n = nodes[Math.floor(r.next() * nodes.length)];
      const s = 0.035 * (0.6 + n.m);
      x[i] = wrap(n.x + r.gauss() * s);
      y[i] = wrap(n.y + r.gauss() * s);
      w[i] = 0.5 + r.next() * 0.5;
    } else if (roll < 0.9) {
      const [ia, ib] = edges[Math.floor(r.next() * edges.length)];
      const a = nodes[ia];
      const b = nodes[ib];
      const u = r.next();
      x[i] = wrap(a.x + (b.x - a.x) * u + r.gauss() * 0.012);
      y[i] = wrap(a.y + (b.y - a.y) * u + r.gauss() * 0.012);
      w[i] = 0.25 + r.next() * 0.5;
    } else {
      x[i] = r.next() * 2 - 1;
      y[i] = r.next() * 2 - 1;
      w[i] = 0.1 + r.next() * 0.25;
    }
  }
  return { x, y, w, nodes, edges };
}
