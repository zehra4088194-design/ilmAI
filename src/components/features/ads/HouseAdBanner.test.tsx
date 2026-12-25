import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COOKIE_CONSENT_KEY, DEFAULT_COOKIE_CONSENT } from '@/lib/utils/cookieConsent';
import { HouseAdBanner } from './HouseAdBanner';

const banners = [{ id: 'abc', title: 'Notebook', imageUrl: 'https://example.test/notebook.png', clickHref: 'https://ilmai.store/store/notebook' }];
let reportVisible: ((ratio: number) => void) | undefined;

class TestIntersectionObserver {
  constructor(callback: IntersectionObserverCallback) {
    reportVisible = (ratio) => callback([{ isIntersecting: ratio > 0, intersectionRatio: ratio } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
  }
  observe() {}
  disconnect() {}
}

class TestImage {
  onload?: () => void;
  set src(_url: string) { queueMicrotask(() => this.onload?.()); }
}

beforeEach(() => {
  reportVisible = undefined;
  localStorage.clear();
  vi.stubGlobal('Image', TestImage);
  vi.stubGlobal('IntersectionObserver', TestIntersectionObserver);
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ banners }) })));
});
afterEach(() => { cleanup(); localStorage.clear(); vi.unstubAllGlobals(); });

describe('first-party store banner', () => {
  it('does not fetch a store banner without advertising consent', async () => {
    render(<HouseAdBanner slot="store_products" autoRotate={false} />);
    await act(async () => { await Promise.resolve(); });
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.queryByText('Promoted')).toBeNull();
  });

  it('uses only the first-party store endpoint and counts an impression only after visibility', async () => {
    localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify({ ...DEFAULT_COOKIE_CONSENT, marketing: true }));
    render(<HouseAdBanner slot="store_products" autoRotate={false} />);
    const ad = await screen.findByRole('link', { name: 'Notebook' });
    expect(ad).toHaveAttribute('href', banners[0].clickHref);
    expect(fetch).toHaveBeenCalledWith('/api/ads/banners?slot=store_products');
    expect(fetch).toHaveBeenCalledTimes(1);
    await act(async () => reportVisible?.(0.1));
    expect(fetch).toHaveBeenCalledTimes(1);
    await act(async () => reportVisible?.(0.5));
    await waitFor(() => expect(fetch).toHaveBeenCalledWith('/api/ads/impression', expect.objectContaining({ method: 'POST' })));
    await act(async () => { reportVisible?.(0); reportVisible?.(1); });
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
