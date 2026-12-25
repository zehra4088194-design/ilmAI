import { afterEach, expect, it, vi } from 'vitest';
import { getStoreProductBanners, allowStoreTarget } from './storeProductsFeed';

const item = (productType: string) => ({
  id: productType, slug: productType, productType, title: productType,
  media: [{ mediaType: 'image', isPrimary: true, url: 'cover.jpg' }],
});

afterEach(() => { vi.unstubAllGlobals(); });

it('hides digital and unknown products for every viewer even if the store ignores filters', async () => {
  const items = ['digital','course','notes','app','service','test_series','bundle','unknown','physical','book'].map(item);
  vi.stubGlobal('fetch', async () => Response.json({ items: [...items, { ...item('missing'), productType: undefined }] }));
  for (const audience of [null, 'student', 'teacher', 'principal', 'parent', 'admin']) {
    const result = await getStoreProductBanners(audience, null);
    expect(result.map(b => b.id)).toEqual(['physical','book']);
  }
});

it('keeps viewer targeting and checks manual store banners', async () => {
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.includes('?')) return Response.json({ items: [
      { ...item('book'), adTargeting: { audience: 'student', category: 'biology' } },
    ] });
    return Response.json(item(url.split('/').pop()!));
  });
  expect(await getStoreProductBanners('parent','biology')).toEqual([]);
  expect(await getStoreProductBanners('student','math')).toEqual([]);
  expect(await getStoreProductBanners('student','biology')).toHaveLength(1);
  expect(await allowStoreTarget('https://ilmai.store/store/digital?ref=ad')).toBe(false);
  expect(await allowStoreTarget('https://ilmai.store/store/book')).toBe(true);
  expect(await allowStoreTarget('https://ilmai.study/library')).toBe(true);
});

it('hides unverified store ads if the store is unavailable', async () => {
  vi.stubGlobal('fetch', async () => { throw new Error('offline'); });
  expect(await getStoreProductBanners(null,null)).toEqual([]);
  expect(await allowStoreTarget('https://ilmai.store/store/item')).toBe(false);
});
