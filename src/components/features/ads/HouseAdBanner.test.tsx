import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COOKIE_CONSENT_KEY, DEFAULT_COOKIE_CONSENT } from '@/lib/utils/cookieConsent';
import { HouseAdBanner } from './HouseAdBanner';

const banners = [{ id: 'abc', title: 'Notebook', imageUrl: 'https://example.test/notebook.png', clickHref: 'https://ilmai.store/store/notebook' }];
let reportVisible: ((ratio: number) => void) | undefined;
let preloaded: string[] = [];

class TestIntersectionObserver {
  constructor(callback: IntersectionObserverCallback) {
    reportVisible = (ratio) => callback([{ isIntersecting: ratio > 0, intersectionRatio: ratio } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
  }
  observe() {}
  disconnect() {}
}

class TestImage {
  onload?: () => void;
  set src(url: string) { preloaded.push(url); queueMicrotask(() => this.onload?.()); }
}

beforeEach(() => {
  reportVisible = undefined;
  preloaded = [];
  localStorage.clear();
  vi.stubGlobal('Image', TestImage);
  vi.stubGlobal('IntersectionObserver', TestIntersectionObserver);
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ banners }) })));
});
afterEach(() => { cleanup(); localStorage.clear(); vi.useRealTimers(); vi.unstubAllGlobals(); });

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

it('preloads only neighbors, pauses offscreen and covers every eligible product at 5-second intervals', async () => {
  const list=Array.from({length:12},(_,i)=>({...banners[0],id:String(i),title:`Product ${i}`,imageUrl:`https://example.test/${i}.png`}));
  vi.stubGlobal('fetch', vi.fn(async () => ({ok:true,json:async()=>({banners:list})})));
  localStorage.setItem(COOKIE_CONSENT_KEY,JSON.stringify({...DEFAULT_COOKIE_CONSENT,marketing:true}));
  render(<HouseAdBanner slot="store_products"/>);
  await screen.findByText('Promoted');
  expect(preloaded.length).toBeLessThanOrEqual(3);
  vi.useFakeTimers();
  const current=()=>screen.getAllByRole('link').map(x=>x.getAttribute('aria-label')).filter(x=>x?.startsWith('Product'))[0];
  const first=current();
  await act(async()=>{await vi.advanceTimersByTimeAsync(10000)});
  expect(current()).toBe(first);
  await act(async()=>reportVisible?.(1));
  const seen=new Set<string|null|undefined>([first]);
  for(let i=1;i<12;i++){
    await act(async()=>{await vi.advanceTimersByTimeAsync(5000)});
    // AnimatePresence briefly retains exiting nodes; authoritative caption is current.
    const caption=document.querySelector('p.line-clamp-1')?.textContent;
    seen.add(caption);
  }
  expect(seen.size).toBe(12);
  await act(async()=>{await vi.advanceTimersByTimeAsync(5000)});
  expect(document.querySelector('p.line-clamp-1')?.textContent).toBe(first);
  await act(async()=>reportVisible?.(0));
  await act(async()=>{await vi.advanceTimersByTimeAsync(15000)});
  expect(document.querySelector('p.line-clamp-1')?.textContent).toBe(first);
});

it('keeps the current banner until a slow next image loads and never counts a failed one', async () => {
  const list=Array.from({length:4},(_,i)=>({...banners[0],id:String(i),title:`Product ${i}`,imageUrl:`https://example.test/${i}.png`}));
  vi.spyOn(Math,'random').mockReturnValue(0.9999);
  const pending=new Map<string,{onload?:()=>void;onerror?:()=>void}>();
  class DeferredImage {
    onload?:()=>void;
    onerror?:()=>void;
    set src(url:string){pending.set(url,this);}
  }
  vi.stubGlobal('Image',DeferredImage);
  vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>({banners:list})})));
  localStorage.setItem(COOKIE_CONSENT_KEY,JSON.stringify({...DEFAULT_COOKIE_CONSENT,marketing:true}));
  render(<HouseAdBanner slot="store_products"/>);
  await waitFor(()=>expect(pending.size).toBe(3));
  await act(async()=>pending.get(list[0].imageUrl)?.onload?.());
  const caption=()=>document.querySelector('p.line-clamp-1')?.textContent;
  expect(caption()).toBe('Product 0');
  vi.useFakeTimers();
  await act(async()=>reportVisible?.(1));
  await act(async()=>{await vi.advanceTimersByTimeAsync(5000)});
  expect(caption()).toBe('Product 0');
  await act(async()=>pending.get(list[1].imageUrl)?.onerror?.());
  expect(caption()).toBe('Product 0');
  expect(pending.has(list[2].imageUrl)).toBe(true);
  await act(async()=>pending.get(list[2].imageUrl)?.onload?.());
  expect(caption()).toBe('Product 2');
  const impressions=vi.mocked(fetch).mock.calls.filter(x=>x[0]==='/api/ads/impression').map(x=>JSON.parse(String(x[1]?.body)).bannerId);
  expect(impressions).toEqual(['0','2']);
  vi.restoreAllMocks();
});
