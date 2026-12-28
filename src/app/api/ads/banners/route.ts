import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isPlacementEnabled, selectActiveBanners } from '@/lib/ads/queries';
import { isAdPlacement } from '@/lib/ads/constants';
import { getStoreProductBanners, type Viewer } from '@/lib/ads/storeProductsFeed';

export const runtime = 'nodejs';
const privateHeaders = { 'Cache-Control': 'private, no-store' };

// Public — <HouseAdBanner> calls this from both logged-out pages (library/past-papers/blog)
// and logged-in ones, so it must work without a session.
export async function GET(req: NextRequest) {
  const slot = req.nextUrl.searchParams.get('slot');
  if (!isAdPlacement(slot)) {
    return NextResponse.json({ error: 'Unknown ad placement.' }, { status: 400, headers: privateHeaders });
  }

  if (!(await isPlacementEnabled(slot))) {
    return NextResponse.json({ banners: [] }, { headers: privateHeaders });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let audience: string | null = null;
  const viewer: Viewer = {};
  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role, subscription_tier, gender, grade_level, education_level')
      .eq('id', user.id)
      .maybeSingle();
    // Same rule AdSense enforced: PRO/ELITE never see promotional banners — no layout shift, no
    // wasted space for a paying user. A guest (no profile at all) is treated as FREE, same as
    // every other FREE-gated feature in the app.
    if (profile?.subscription_tier === 'PRO' || profile?.subscription_tier === 'ELITE') {
      return NextResponse.json({ banners: [] }, { headers: privateHeaders });
    }
    audience = profile?.role || null;
    viewer.gender = profile?.gender ?? null;
    viewer.grade = profile?.education_level === 'university' ? 'UNIVERSITY' : profile?.grade_level ?? null;
  }

  const category = req.nextUrl.searchParams.get('category');

  // Auto-populated from ilmai.store's live catalog — no admin-uploaded banner rows involved at
  // all, so it skips selectActiveBanners entirely. Links straight to the store product page
  // (not the usual /api/ads/click/[id] proxy — there's no local banner row for that route to
  // look up); PRO/ELITE and the per-placement enable/disable toggle above still both apply, and
  // audience/category scope it exactly like a manually-created banner (see matchesViewer there).
  if (slot === 'store_products') {
    return NextResponse.json({ banners: await getStoreProductBanners(audience, category, undefined, viewer) }, { headers: privateHeaders });
  }

  const banners = await selectActiveBanners(slot, audience, category, viewer);

  // Only the fields the carousel needs to render — target_url stays server-side; the client
  // always links through /api/ads/click/[id] so a click_id can be minted before redirecting.
  return NextResponse.json({
    banners: banners.map((banner) => ({
      id: banner.id,
      title: banner.title,
      imageUrl: banner.imageUrl,
      clickHref: `/api/ads/click/${banner.id}`,
    })),
  }, { headers: privateHeaders });
}
