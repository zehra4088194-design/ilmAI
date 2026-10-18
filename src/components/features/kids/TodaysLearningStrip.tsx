'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Lock } from 'lucide-react';
import { logKidsActivity } from '@/lib/kids/logActivity';
import type { DailyMissionStep } from '@/lib/kids/dailyMission';
import { KIDS_NAV } from './kidsNav';
import { toast } from 'sonner';

export type KidsMissionStep = DailyMissionStep;

/** Each step tile wears the same card colour as that section everywhere else in the zone. */
function accentFor(stepKey: string): string {
  return KIDS_NAV.find((item) => item.key === stepKey)?.accent || 'purple';
}

/** The "Today's steps" strip: Mission → English → Maths → Quran → Game → Reward. */
export function TodaysLearningStrip({
  steps,
  rewardDone,
  rewardUnlocked,
}: {
  steps: KidsMissionStep[];
  rewardDone: boolean;
  rewardUnlocked: boolean;
}) {
  const router = useRouter();
  const [claiming, setClaiming] = useState(false);

  const claimReward = async () => {
    if (!rewardUnlocked || rewardDone || claiming) return;
    setClaiming(true);
    const result = await logKidsActivity('reward', 'daily_reward', 20);
    setClaiming(false);
    if (result) {
      toast.success('🎉 Daily reward claimed! +20 stars');
      router.refresh();
    }
  };

  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
      {steps.map((step, index) => (
        <motion.div key={step.key} initial={{ scale: 0.94, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: index * 0.05 }}>
          <Link
            href={step.href}
            className={`kids-card kids-card--${step.done ? 'green' : accentFor(step.key)} flex flex-col items-center gap-1.5 p-3`}
          >
            <span aria-hidden="true" className="text-3xl">
              {step.emoji}
            </span>
            <span className="text-xs font-black">{step.label}</span>
            <span className="text-[10px] font-bold text-white/85">{step.done ? 'Done ✓' : 'Not yet'}</span>
          </Link>
        </motion.div>
      ))}

      <motion.div initial={{ scale: 0.94, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: steps.length * 0.05 }}>
        <button
          type="button"
          onClick={claimReward}
          disabled={!rewardUnlocked || rewardDone || claiming}
          aria-label={
            rewardDone ? 'Daily reward claimed' : rewardUnlocked ? 'Claim your daily reward of 20 stars' : 'Daily reward locked — finish today’s steps first'
          }
          className={`kids-card flex ${rewardDone ? 'kids-card--green' : rewardUnlocked ? 'kids-card--adventure' : 'kids-card--night'} w-full flex-col items-center gap-1.5 p-3`}
        >
          {rewardUnlocked || rewardDone ? (
            <span aria-hidden="true" className="text-3xl">
              🎁
            </span>
          ) : (
            <Lock aria-hidden="true" className="h-7 w-7 text-white/80" />
          )}
          <span className="text-xs font-black">Reward</span>
          <span className="text-[10px] font-bold text-white/85">
            {rewardDone ? 'Claimed ✓' : rewardUnlocked ? 'Tap to claim +20' : 'Locked'}
          </span>
        </button>
      </motion.div>
    </div>
  );
}
