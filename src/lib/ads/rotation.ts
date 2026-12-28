// A fresh Fisher–Yates permutation; no tracking, cookie or user profile involved.
export function shuffleBanners<T>(list: readonly T[], random = Math.random): T[] {
  const shuffled = list.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

// Walk the chosen direction once, skipping failed images without counting them.
export function adjacentBannerIndex<T extends { id: string }>(
  list: readonly T[],
  index: number,
  direction: 1 | -1,
  failed: ReadonlySet<string>
): number | null {
  for (let step = 1; step < list.length; step++) {
    const candidate = (index + list.length + direction * step) % list.length;
    if (!failed.has(list[candidate].id)) return candidate;
  }
  return null;
}
