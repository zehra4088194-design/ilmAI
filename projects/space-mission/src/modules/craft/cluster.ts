// Screen-space grid clustering with reusable buffers (no per-frame allocation once warm).
export type Item = { x: number; y: number; id: string };
export type Cluster = { x: number; y: number; n: number; first: number; ids: string[] };

export class Clusterer {
  private cells = new Map<number, number>();
  clusters: Cluster[] = [];
  count = 0;
  run(items: Item[], n: number, cell: number) {
    this.cells.clear();
    this.count = 0;
    for (let i = 0; i < n; i++) {
      const it = items[i];
      const key = Math.floor(it.x / cell) * 100003 + Math.floor(it.y / cell);
      let idx = this.cells.get(key);
      if (idx === undefined) {
        idx = this.count++;
        this.cells.set(key, idx);
        const cl = this.clusters[idx] ?? (this.clusters[idx] = { x: 0, y: 0, n: 0, first: 0, ids: [] });
        cl.x = 0; cl.y = 0; cl.n = 0; cl.first = i; cl.ids.length = 0;
      }
      const cl = this.clusters[idx];
      cl.x += it.x; cl.y += it.y; cl.n++; cl.ids.push(it.id);
    }
    for (let i = 0; i < this.count; i++) { const cl = this.clusters[i]; cl.x /= cl.n; cl.y /= cl.n; }
    return this.count;
  }
}
