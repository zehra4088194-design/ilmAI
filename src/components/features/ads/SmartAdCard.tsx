'use client';

import { useAuthStore } from '@/store/auth.store';
import { HouseAdBanner } from './HouseAdBanner';
import type { AdPlacement } from '@/lib/ads/constants';

interface SmartAdCardProps {
  slot: AdPlacement;
  className?: string;
  categoryContext?: string | null;
  /** Disable auto-rotation in passive placements alongside active study tasks. */
  autoRotate?: boolean;
  /** Google AdSense slot ID (e.g., "1339708149") */
  googleAdSlot?: string;
  /** Use fluid format for Google Ads (default) */
  fluidFormat?: boolean;
}

/** First-party house advertisements for signed-in free users. */
export function SmartAdCard({
  slot,
  className = '',
  categoryContext,
  autoRotate,
}: SmartAdCardProps) {
  const user = useAuthStore((state) => state.user);
  const isFreeTier = user?.subscriptionTier === 'FREE';

  if (!isFreeTier) return null;

  return <HouseAdBanner slot={slot} className={className} categoryContext={categoryContext} autoRotate={autoRotate} />;
}
