'use client';
import { useLayoutEffect, useReducer, useState } from 'react';

/** Resize the existing pool before paint, retaining scheduled journeys and their callbacks. */
export function useFxPool<T extends { n: number; resize: (capacity: number) => void }>(createPool: (capacity: number) => T, capacity: number): T {
  const [pool] = useState(() => createPool(capacity));
  const [, render] = useReducer((revision: number) => revision + 1, 0);
  useLayoutEffect(() => {
    if (pool.n === capacity) return;
    pool.resize(capacity);
    render();
  }, [pool, capacity]);
  return pool;
}
