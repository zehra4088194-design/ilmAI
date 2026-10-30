'use client';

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
 * - Google AdSense for FREE tier users
 * - House ads (ilmai.store products) when no Google slot is configured
 * - Nothing for PRO/ELITE users
 */
export function SmartAdCard({
  slot,
  className = '',
  categoryContext,
  googleAdSlot,
  fluidFormat = true,
}: SmartAdCardProps) {
  const user = useAuthStore((state) => state.user);
  const isFreeTier = !user?.subscriptionTier || user.subscriptionTier === 'FREE';

  if (!isFreeTier) return null;

  if (googleAdSlot) {
    return (
      <GoogleAdCard
        adSlot={googleAdSlot}
        adFormat={fluidFormat ? 'fluid' : 'rectangle'}
        layoutKey={fluidFormat ? '-fb+5w+4e-db+86' : undefined}
        className={className}
      />
    );
  }

  return <HouseAdBanner slot={slot} className={className} categoryContext={categoryContext} />;
}
