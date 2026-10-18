'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Rocket } from 'lucide-react';
import { logKidsActivity } from '@/lib/kids/logActivity';

export function MissionCheckIn() {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const startMission = async () => {
    setLoading(true);
    const result = await logKidsActivity('mission', 'daily_checkin', 5);
    setLoading(false);
    if (result) router.refresh();
  };

  return (
    <button type="button" onClick={startMission} disabled={loading} className="kids-btn kids-btn--large kids-btn--adventure">
      <Rocket aria-hidden="true" className="h-5 w-5" /> Start today&apos;s mission! +5 stars
    </button>
  );
}
