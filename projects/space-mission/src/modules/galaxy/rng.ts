/** Small deterministic PRNG (mulberry32) so the galaxy looks the same every run and tests are stable. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function gauss(rand: () => number): number {
  let u = 0;
  while (u === 0) u = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}
/** Laplace (double exponential) sample with scale h. */
export function laplace(rand: () => number, h: number): number {
  const u = rand() - 0.5;
  return -h * Math.sign(u) * Math.log(1 - 2 * Math.abs(u) + 1e-12);
}
