// Powers the 'store_products' ad placement — <HouseAdBanner slot="store_products"> shows live
// ilmai.store products with zero manual setup: no admin has to create/upload a banner for a new
// product, it just starts rotating in automatically the moment it's published on the store, and
// stops the moment it's unpublished. No sync job, no local copy of the image — this fetches the
// store's own public catalog fresh (briefly cached) on every request, so the image URL (a signed
// B2 URL that itself expires after 24h — see the store's StorageService.getProductMediaUrl) is
// always resolved live rather than ever going stale in a local table.

export type Viewer = { gender?: string | null; grade?: string | null };
type AdFilters = { roles: string[]; grades: string[]; subjects: string[]; gender: 'boy' | 'girl' | 'both' };
type StoreAdTargeting = { filters?: AdFilters; audience?: 'student' | 'parent' | 'teacher' | 'principal'; category?: string; gradeLevel?: string };

type StoreProduct = {
  productType?: string;
  createdAt?: string;
  id: string;
  slug: string;
  title: string;
  media: { url: string; isPrimary: boolean; mediaType: string }[];
  adTargeting?: StoreAdTargeting;
};

export type StoreProductBanner = { id: string; title: string; imageUrl: string; clickHref: string };

function gradeCode(label: string) {
  return label.trim().toUpperCase().replace(/^(CLASS|GRADE)[ _-]*/, '').replace(/[ _-]/g, '');
}

function matchesViewer(product: StoreProduct, audience: string | null, category: string | null, viewer: Viewer): boolean {
  const targeting = product.adTargeting;
  const filters = targeting?.filters;
  if (filters) {
    if (![filters.roles, filters.grades, filters.subjects].every(Array.isArray)) return false;
    if (filters.roles.length && (!audience || !filters.roles.includes(audience))) return false;
    if (filters.gender !== 'both' && (!viewer.gender || viewer.gender !== filters.gender)) return false;
    if (filters.grades.length && (!viewer.grade || !filters.grades.includes(viewer.grade))) return false;
    return !filters.subjects.length || (!!category && filters.subjects.some(s => s.trim().toLowerCase() === category.trim().toLowerCase()));
  }
  if (!targeting) return true;
  if (targeting.audience && targeting.audience !== audience) return false;
  if (targeting.gradeLevel && (!viewer.grade || gradeCode(targeting.gradeLevel) !== gradeCode(viewer.grade))) return false;
  return !targeting.category || targeting.category.trim().toLowerCase() === category?.trim().toLowerCase();
}

export async function getStoreProductBanners(
  audience: string | null,
  category: string | null,
  limit = 8,
  viewer: Viewer = {}
): Promise<StoreProductBanner[]> {
  const storeUrl = (process.env.STORE_URL || 'https://ilmai.store').replace(/\/+$/, '');
  try {
    const load = async (type: 'physical' | 'book'): Promise<StoreProduct[]> => {
      try {
        const response = await fetch(`${storeUrl}/api/products?sort=newest&pageSize=20&productType=${type}`, {
          next: { revalidate: 300 },
        });
        if (!response.ok) return [];
        const json = await response.json();
        return Array.isArray(json.items) ? json.items : [];
      } catch {
        return [];
      }
    };
    const [goods, books] = await Promise.all([load('physical'), load('book')]);
    // Validate the payload even when the upstream ignores the type filter.
    return [...goods, ...books]
      .filter((product) => isShippable(product) && Array.isArray(product.media))
      .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
      .filter((product) => matchesViewer(product, audience, category, viewer))
      .map((product) => {
        const image = product.media.find((m) => m?.mediaType === 'image' && m.isPrimary && m.url) ||
          product.media.find((m) => m?.mediaType === 'image' && m.url);
        if (!image?.url) return null;
        return {
          id: product.id,
          title: product.title,
          imageUrl: image.url,
          clickHref: `${storeUrl}/store/${product.slug}?from=study-ad`,
        };
      })
      .filter((banner): banner is StoreProductBanner => Boolean(banner))
      .filter((banner, index, all) => all.findIndex((b) => b.id === banner.id) === index)
      .slice(0, Math.min(20, Math.max(1, limit)));
  } catch {
    // The store being briefly unreachable should never break a page that just wanted to show an
    // ad slot — <HouseAdBanner> already renders nothing when the banner list comes back empty.
    return [];
  }
}


function isShippable(product: StoreProduct | null): boolean {
  // Personalised print orders have direct links, but must never rotate as public ads.
  return (product?.productType === 'physical' || product?.productType === 'book')
    && typeof product.slug === 'string' && /^[a-z0-9-]{1,160}$/.test(product.slug)
    && !product.slug.startsWith('notes-');
}

// Hand-authored banners also link to store items. Resolve only against our
// configured catalogue, never against an arbitrary advertiser-supplied URL.
export async function allowStoreTarget(target: string, audience: string | null = null, category: string | null = null, viewer: Viewer = {}): Promise<boolean> {
  try {
    const store = new URL(process.env.STORE_URL || 'https://ilmai.store');
    const url = new URL(target, 'https://ilmai.study');
    if (![store.hostname, 'ilmai.store', 'www.ilmai.store'].includes(url.hostname)) return true;
    const path = decodeURIComponent(url.pathname).replace(/\/+$/, '');
    if (path === '' || path === '/store') {
      const type = url.searchParams.get('type') ?? url.searchParams.get('productType');
      return !type || type === 'physical' || type === 'book';
    }
    const match = /^\/store\/([a-z0-9-]+)$/i.exec(path);
    if (!match) return false;
    const res = await fetch(`${store.origin}/api/products/${match[1]}`, {
      next: { revalidate: 300 }, redirect: 'error',
    });
    if (!res.ok) return false;
    const product = await res.json();
    return product?.slug === match[1] && isShippable(product) && matchesViewer(product, audience, category, viewer);
  } catch {
    return false;
  }
}
