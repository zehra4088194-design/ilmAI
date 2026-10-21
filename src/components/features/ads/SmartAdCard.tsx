'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/auth.store';
import { HouseAdBanner } from './HouseAdBanner';
import { GoogleAdCard } from './GoogleAdCard';
import type { AdPlacement } from '@/lib/ads/constants';

interface SmartAdCardProps {
  slot: AdPlacement;
  className?: string;
  categoryContext?: string | null;
  /** Google AdSense slot ID (e.g., "1339708149") */
  googleAdSlot?: string;
  /** Use fluid format for Google Ads (default) */
  fluidFormat?: boolean;
}

/**
 * Smart ad card that automatically chooses between:
 * - Google AdSense for FREE tier users (with marketing consent)
 * - House ads (ilmai.store products) as fallback when Google Ads aren't available
 * - Nothing for PRO/ELITE users
 *
 * This ensures free users see ads while premium users get an ad-free experience.
 */
export function SmartAdCard({
  slot,
  className = '',
  categoryContext,
  googleAdSlot,
  fluidFormat = true,
}: SmartAdCardProps) {
  const { profile } = useAuthStore();
  const [showGoogleAds, setShowGoogleAds] = useState(false);
  const [hasHouseAds, setHasHouseAds] = useState<boolean | null>(null);

  // Determine if user is FREE tier (not PRO/ELITE)
  const isFreeTier = !profile?.subscription_tier || profile.subscription_tier === 'FREE';

  // Check if house ads are available for this slot
  useEffect(() => {
    if (!isFreeTier) return;

    const params = new URLSearchParams({ slot });
    if (categoryContext) params.set('category', categoryContext);

    fetch(`/api/ads/banners?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : { banners: [] }))
      .then((json) => {
        setHasHouseAds(Array.isArray(json.banners) && json.banners.length > 0);
      })
      .catch(() => setHasHouseAds(false));
  }, [slot, categoryContext, isFreeTier]);

  // Decide whether to show Google Ads
  useEffect(() => {
    // Only show Google Ads for FREE tier users who have them configured
    setShowGoogleAds(isFreeTier && !!googleAdSlot);
  }, [isFreeTier, googleAdSlot]);

  // PRO/ELITE users see nothing
  if (!isFreeTier) return null;

  // For FREE users: prefer Google Ads if configured, fall back to house ads
  if (showGoogleAds && googleAdSlot) {
    return (
      <GoogleAdCard
        adSlot={googleAdSlot}
        adFormat={fluidFormat ? 'fluid' : 'rectangle'}
        layoutKey={fluidFormat ? '-fb+5w+4e-db+86' : undefined}
        className={className}
      />
    );
  }

  // Fall back to house ads (ilmai.store products)
  return <HouseAdBanner slot={slot} className={className} categoryContext={categoryContext} />;
}
